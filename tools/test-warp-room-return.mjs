import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import ts from "typescript";
import { createServer } from "vite";
import { runInNewContext } from "node:vm";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const noop = () => {};

function installHeadlessDom() {
  const storage = new Map();
  const classList = {
    add: noop,
    remove: noop,
    toggle: noop,
    contains: () => false,
  };
  const makeElement = (tag = "div") => ({
    tagName: String(tag).toUpperCase(),
    style: {},
    classList,
    children: [],
    addEventListener: noop,
    removeEventListener: noop,
    setAttribute: noop,
    toggleAttribute: noop,
    appendChild(child) {
      this.children.push(child);
      return child;
    },
    append(...children) {
      this.children.push(...children);
    },
    remove: noop,
    click: noop,
  });
  const context = new Proxy(
    {
      canvas: null,
      createImageData(width, height) {
        return {
          width,
          height,
          data: new Uint8ClampedArray(width * height * 4),
        };
      },
      createLinearGradient: () => ({ addColorStop: noop }),
      createPattern: () => ({}),
      createRadialGradient: () => ({ addColorStop: noop }),
      getImageData(_x, _y, width, height) {
        return {
          width,
          height,
          data: new Uint8ClampedArray(width * height * 4),
        };
      },
      measureText: (text) => ({ width: String(text).length * 8 }),
    },
    { get: (target, key) => (key in target ? target[key] : noop) },
  );
  const makeCanvas = () => ({
    ...makeElement("canvas"),
    width: 1,
    height: 1,
    getContext() {
      context.canvas = this;
      return context;
    },
  });

  globalThis.localStorage = {
    get length() {
      return storage.size;
    },
    clear() {
      storage.clear();
    },
    getItem(key) {
      return storage.get(String(key)) ?? null;
    },
    key(index) {
      return [...storage.keys()][index] ?? null;
    },
    removeItem(key) {
      storage.delete(String(key));
    },
    setItem(key, value) {
      storage.set(String(key), String(value));
    },
  };
  globalThis.document = {
    body: makeElement("body"),
    fonts: null,
    createElement(tag) {
      return tag === "canvas" ? makeCanvas() : makeElement(tag);
    },
    createElementNS(_namespace, tag) {
      return this.createElement(tag);
    },
  };
  globalThis.window = {
    location: { search: "?lite", href: "http://headless.invalid/?lite" },
    addEventListener: noop,
    removeEventListener: noop,
    devicePixelRatio: 1,
  };
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: { getGamepads: () => [] },
  });
  globalThis.Image = class HeadlessImage {
    addEventListener(type, callback) {
      if (type === "error") queueMicrotask(callback);
    }
    removeEventListener() {}
    set src(_value) {
      queueMicrotask(() => this.onerror?.(new Error("headless image")));
    }
  };
  const NativeRequest = globalThis.Request;
  globalThis.Request = class HeadlessRequest extends NativeRequest {
    constructor(input, init) {
      super(
        typeof input === "string" && input.startsWith("/")
          ? `http://headless.invalid${input}`
          : input,
        init,
      );
    }
  };
  globalThis.fetch = async () => new Response("", { status: 404 });
}

function functionNamed(sourceFile, name) {
  let match = null;
  sourceFile.forEachChild((node) => {
    if (ts.isFunctionDeclaration(node) && node.name?.text === name) match = node;
  });
  assert.ok(match?.body, `missing function ${name}`);
  return match;
}

function methodNamed(sourceFile, className, name) {
  let match = null;
  sourceFile.forEachChild((node) => {
    if (!ts.isClassDeclaration(node) || node.name?.text !== className) return;
    match = node.members.find(
      (member) => ts.isMethodDeclaration(member) && member.name.getText(sourceFile) === name,
    ) ?? null;
  });
  assert.ok(match?.body, `missing ${className}.${name}`);
  return match;
}

function callsNamed(node, name) {
  const calls = [];
  const visit = (child) => {
    if (
      ts.isCallExpression(child) &&
      ts.isIdentifier(child.expression) &&
      child.expression.text === name
    )
      calls.push(child);
    ts.forEachChild(child, visit);
  };
  visit(node);
  return calls;
}

function callsProperty(node, owner, property) {
  const calls = [];
  const visit = (child) => {
    if (
      ts.isCallExpression(child) &&
      ts.isPropertyAccessExpression(child.expression) &&
      child.expression.expression.getText() === owner &&
      child.expression.name.text === property
    )
      calls.push(child);
    ts.forEachChild(child, visit);
  };
  visit(node);
  return calls;
}

function topLevelVariable(fn, name) {
  for (const statement of fn.body.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (ts.isIdentifier(declaration.name) && declaration.name.text === name)
        return { declaration, statement };
    }
  }
  assert.fail(`${fn.name.text} does not capture ${name}`);
}

function bodyBoxAt(position, half) {
  return new THREE.Box3(
    new THREE.Vector3(
      position.x - half.x,
      position.y,
      position.z - half.z,
    ),
    new THREE.Vector3(
      position.x + half.x,
      position.y + half.y * 2,
      position.z + half.z,
    ),
  );
}

function boxCorners(box) {
  const corners = [];
  for (const x of [box.min.x, box.max.x])
    for (const y of [box.min.y, box.max.y])
      for (const z of [box.min.z, box.max.z])
        corners.push(new THREE.Vector3(x, y, z));
  return corners;
}

function worldBoxInLocalSpace(worldBox, owner) {
  owner.updateWorldMatrix(true, false);
  return new THREE.Box3().setFromPoints(
    boxCorners(worldBox).map((corner) => owner.worldToLocal(corner)),
  );
}

function assertSupported(level, pose, label) {
  const ray = new THREE.Raycaster(
    pose.position.clone().add(new THREE.Vector3(0, 3, 0)),
    new THREE.Vector3(0, -1, 0),
    0,
    6,
  );
  const support = ray.intersectObjects(level.groundMeshes, false)[0];
  assert.ok(support, `${label} return point has no floor support`);
  assert.ok(
    Math.abs(pose.position.y - support.point.y - 0.1) < 1e-5,
    `${label} return feet are not seated just above their live support`,
  );
  return support;
}

installHeadlessDom();

const [mainSource, playerSource] = await Promise.all([
  readFile(path.join(ROOT, "src", "main.ts"), "utf8"),
  readFile(path.join(ROOT, "src", "player.ts"), "utf8"),
]);
const mainAst = ts.createSourceFile(
  "main.ts",
  mainSource,
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TS,
);

const returningFunctions = [
  ["quitCurrentLevel", "bonusSession?.parentEntry.id??current.id"],
  ["quitAfterGameOver", "current.id"],
  ["continueFromResults", "current.id"],
];
for (const [name, expectedOrigin] of returningFunctions) {
  const fn = functionNamed(mainAst, name);
  const origin = topLevelVariable(fn, "originLevelId");
  const transitions = callsProperty(fn, "gameFlow", "transition");
  assert.equal(transitions.length, 1, `${name} does not own one transition`);
  assert.ok(
    origin.statement.pos < transitions[0].pos,
    `${name} captures its origin after starting the transition`,
  );
  assert.equal(
    origin.declaration.initializer.getText(mainAst).replaceAll(/\s/g, ""),
    expectedOrigin,
    `${name} captures the wrong campaign origin`,
  );
  const returnCalls = callsNamed(transitions[0], "returnToWarpRoom");
  assert.equal(returnCalls.length, 1, `${name} does not use the shared return helper once`);
  assert.equal(returnCalls[0].arguments[0]?.getText(mainAst), "originLevelId");
}
// The destination is already live when its presentation fails. That fourth
// return must go back through the same helper using the selected level ID.
const failedEntry = callsNamed(functionNamed(mainAst, "enterCampaignLevel"), "returnToWarpRoom");
assert.equal(failedEntry.length, 1);
assert.equal(failedEntry[0].arguments[0]?.getText(mainAst), "targetId");
assert.equal(
  callsNamed(mainAst, "returnToWarpRoom").length,
  returningFunctions.length + failedEntry.length,
  "a Warp Room exit bypassed or duplicated the shared return paths",
);

const returnHelper = functionNamed(mainAst, "returnToWarpRoom");
const returnHelperText = returnHelper.getText(mainAst).replaceAll(/\s/g, "");
assert.match(
  returnHelperText,
  // A direct room link can still resolve its course when there is no campaign entry for the room.
  /campaignLevelById\(originLevelId\)\?\.progressKey\?\?greyboxParentKey\(originLevelId\)/,
  "the return helper does not canonicalize fallback level ids through progressKey",
);
const helperSwitches = callsNamed(returnHelper, "switchLevel");
assert.equal(helperSwitches.length, 1);
const returnHelperCode = ts.transpileModule(returnHelper.getText(mainAst), {
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext },
}).outputText;
for (const [mapId, available, origin, expectedTarget, expectedKey] of [
  ["warproom", true, "jungle-ruins-greybox", "warproom", "jungle"],
  ["u-edited-map", true, "flats", "u-edited-map", "test-course"],
  ["deleted-map", false, "sky", "warproom", "sky-bridge"],
  ["u-edited-map", true, "u-level", "u-edited-map", null],
  // The standalone bonus link returns to its parent pad.
  ["u-edited-map", true, "bonus-jungle-ruins-greybox", "u-edited-map", "jungle"],
]) {
  const events = [];
  const context = {
    campaignMapOriginId: mapId,
    findLevel: id => id === mapId && available ? { id } : null,
    campaignLevelById: id => ({ "jungle-ruins-greybox": { progressKey: "jungle" },
      flats: { progressKey: "test-course" }, sky: { progressKey: "sky-bridge" } })[id],
    greyboxParentKey: id => id === "bonus-jungle-ruins-greybox" ? "jungle" : null,
    switchLevel: (...args) => events.push(args),
  };
  runInNewContext(returnHelperCode, context);
  context.returnToWarpRoom(origin);
  assert.deepEqual(events, [[expectedTarget, false, true, expectedKey]],
    `return from ${origin} must restore ${expectedTarget} at its canonical gate`);
}
const enterHelper = functionNamed(mainAst, "enterCampaignLevel");
const enterHelperCode = ts.transpileModule(enterHelper.getText(mainAst), {
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext },
}).outputText;
for (const [id, isCampaignMap, unlocked, expected] of [
  ["u-edited-map", true, true, "u-edited-map"],
  ["warproom", true, true, "warproom"],
  ["jungle", false, true, "prior-map"],
  ["u-locked-map", true, false, "prior-map"],
]) {
  const context = {
    current: { id }, level: { isCampaignMap }, campaignMapOriginId: "prior-map",
    campaignLevelById: () => ({ progressKey: "jungle" }),
    campaign: { levelPlayable: () => unlocked, updateInventory() {} },
    player: { lives: 4, fruit: 0 },
    gameFlow: { async transition() {} },
  };
  runInNewContext(enterHelperCode, context);
  context.enterCampaignLevel("jungle-ruins-greybox");
  assert.equal(context.campaignMapOriginId, expected,
    `entering a campaign level from ${id} recorded the wrong map origin`);
}
// Opening an on-demand course uses the normal campaign transition. A failed
// download must leave the previous level live and the map focus untouched.
for (const fail of [false, true]) {
  const events = [];
  let transition;
  const context = {
    current: { id: "warproom" }, level: { isCampaignMap: true }, paused: true,
    campaignLevelById: () => ({ progressKey: "jungle" }),
    campaign: { levelPlayable: () => true, updateInventory() {}, setMapFocus: key => events.push(key) },
    player: { lives: 4, fruit: 0 },
    gameFlow: { transition: next => transition = next(), hide: () => events.push("hide") },
    isGreyboxLevel: () => true, console: { error: () => events.push("error") },
    downloadGreyboxLevel: async id => { events.push(id); if (fail) throw Error("offline"); },
    switchLevel: id => { events.push("build " + id); return true; },
    prepareActivePresentationAssets: async () => events.push("prepare"),
  };
  runInNewContext(enterHelperCode, context);
  context.enterCampaignLevel("jungle-ruins-greybox");
  await transition;
  assert.deepEqual(events, fail ? ["jungle-ruins-greybox", "error"] :
    ["jungle-ruins-greybox", "build jungle-ruins-greybox", "jungle", "prepare", "hide"]);
}
assert.equal(helperSwitches[0].arguments[3]?.getText(mainAst), "returnFromKey");

for (const name of ["startNewCampaign", "loadCampaign"]) {
  const fn = functionNamed(mainAst, name);
  assert.equal(
    callsNamed(fn, "returnToWarpRoom").length,
    0,
    `${name} incorrectly inherited an old level's gate`,
  );
  const switches = callsNamed(fn, "switchLevel");
  assert.equal(switches.length, 1, `${name} does not enter one generic Warp Room`);
  assert.equal(switches[0].arguments[0]?.text, "warproom");
  const resetAt = fn.getText(mainAst).indexOf('campaignMapOriginId = "warproom"');
  const switchAt = fn.getText(mainAst).indexOf('switchLevel("warproom"');
  assert.ok(resetAt >= 0 && resetAt < switchAt, `${name} retained a prior custom map origin`);
  assert.equal(
    switches[0].arguments.length,
    3,
    `${name} passes a return gate instead of using the generic hub spawn`,
  );
}

// Position is selected before settle consumes the heading; settle authors the
// visual body facing before its semantic teleport snap reaches the camera.
const playerAst = ts.createSourceFile(
  "player.ts",
  playerSource,
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TS,
);
const respawnText = methodNamed(playerAst, "Player", "respawn").getText(playerAst);
assert.ok(
  respawnText.indexOf("this.pos.copy(placement?.position") <
    respawnText.indexOf("this.settle(level, placement?.heading)"),
  "Player settles facing before applying the Warp Room return position",
);
const settleText = methodNamed(playerAst, "Player", "settle").getText(playerAst);
const facingAt = settleText.indexOf("this.visualYaw = facing");
const bodyAt = settleText.indexOf("this.bodyGroup.rotation.y = this.visualYaw");
const snapAt = settleText.indexOf("this.snapRenderInterpolation()", bodyAt);
assert.ok(facingAt >= 0 && facingAt < bodyAt && bodyAt < snapAt);

const server = await createServer({
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
});
const originalWarn = console.warn;
const originalError = console.error;
const expectedAssetLog = (value) =>
  /GLB|skateboard trucks|spin model failed/.test(
    String(value ?? ""),
  );
console.warn = (...args) => {
  if (!expectedAssetLog(args[0])) originalWarn(...args);
};
console.error = (...args) => {
  if (!expectedAssetLog(args[0])) originalError(...args);
};

let warpLevel = null;
try {
  const { BUILTIN_LEVELS, Level, normalizeCustomLevelData, worldMapComponentPoints } = await server.ssrLoadModule("/src/level.ts");
  const { Player } = await server.ssrLoadModule("/src/player.ts");
  const {
    CAMPAIGN_ISLANDS,
    CAMPAIGN_LEVELS,
    CAMPAIGN_MAP_EDGES,
    CAMPAIGN_MAP_ROUTES,
    CampaignStore,
    campaignLevelById,
  } = await server.ssrLoadModule(
    "/src/campaign.ts",
  );
  const { WorldMapController } = await server.ssrLoadModule(
    "/src/worldMapController.ts",
  );
  const { swirls } = await server.ssrLoadModule("/src/swirls.ts");

  assert.equal(CAMPAIGN_LEVELS.length, CAMPAIGN_ISLANDS.flatMap(island=>island.levelKeys).length);
  const previousMapPoints = [[-151,22,0,1.35],[-111,22,0,4],[-71,22,0,6],[-47,22,0,3],[-111,-1,0,9],
    [48,16,0,1.35],[67,14,0,1.75],[86,14,0,2.4],[104,14,0,3.1],[-71,-1,0,11],[67,26,0,2.3],[-31,22,0,3.8],[-175,22,0,1.35]];
  const previousMap = {v:1,name:'Previous default map',spawn:[0,1,0],killY:-20,hudMode:'hub',
    components:[{t:'worldmap',p:[0,0,0],pts:previousMapPoints}]};
  const upgradedMap = normalizeCustomLevelData(previousMap);
  assert.deepEqual(upgradedMap.components[0].pts, worldMapComponentPoints(), 'default editor map must move Blockworks before the finale');
  assert.deepEqual(normalizeCustomLevelData(upgradedMap), upgradedMap, 'map move must be idempotent');
  const previousTwelveHubMap = structuredClone(previousMap); previousTwelveHubMap.components[0].pts.pop();
  assert.deepEqual(normalizeCustomLevelData(previousTwelveHubMap).components[0].pts, worldMapComponentPoints(), 'pre-Treehouse default must move Blockworks while appending the new opening hub');
  const oldSwapMap = structuredClone(previousMap);
  [oldSwapMap.components[0].pts[3],oldSwapMap.components[0].pts[4]] = [oldSwapMap.components[0].pts[4],oldSwapMap.components[0].pts[3]];
  assert.deepEqual(normalizeCustomLevelData(oldSwapMap).components[0].pts, worldMapComponentPoints(), 'earlier source map must migrate through both reorders');
  const outsideMap = structuredClone(upgradedMap); outsideMap.components[0].pts[0][0] = 1537;
  assert.equal(normalizeCustomLevelData(outsideMap),null,'expanded map lost its editing bound');
  const authoredMap = structuredClone(previousMap); authoredMap.components[0].pts[9][0] += 2;
  assert.deepEqual(normalizeCustomLevelData(authoredMap).components[0].pts, authoredMap.components[0].pts, 'map move must preserve authored hub positions');
  assert.equal(
    new Set(CAMPAIGN_LEVELS.map(({ progressKey }) => progressKey)).size,
    CAMPAIGN_LEVELS.length,
    "campaign progress keys are not unique",
  );
  const directionSlots = new Set();
  for (const edge of CAMPAIGN_MAP_EDGES) {
    for (const [key, direction] of [
      [edge.from, edge.fromDirection],
      [edge.to, edge.toDirection],
    ]) {
      const slot = `${key}:${direction}`;
      assert.ok(!directionSlots.has(slot), `duplicate map direction slot ${slot}`);
      directionSlots.add(slot);
    }
  }

  const warpEntry = BUILTIN_LEVELS.find(({ id }) => id === "warproom");
  assert.ok(warpEntry, "Warp Room entry is missing");
  const scene = new THREE.Scene();
  swirls.attach(scene);
  warpLevel = new Level(scene, warpEntry);
  warpLevel.root.updateMatrixWorld(true);
  assert.equal(warpLevel.isCampaignMap, true, "legacy hub did not build the world map");
  assert.equal(warpLevel.campaignPortals.length, 0, "legacy portal gallery still constructed");
  assert.equal(
    warpLevel.groundMeshes.filter(({ name }) => name === "world map level hub").length,
    CAMPAIGN_LEVELS.length,
    "every campaign destination needs one supported map hub",
  );
  assert.ok(warpLevel.water, "world map did not reuse the campaign ocean shader");
  assert.ok(warpLevel.water.params.causticsFade >= 120);
  assert.equal(warpLevel.water.params.causticsStrength,0.18);
  assert.equal(warpLevel.water.params.causticsScale,0.64,"map must use the updated authored caustic size");
  assert.ok(warpLevel.water.params.depthDistance >= 0.7);
  assert.equal(warpLevel.water.params.reflectionFresnel,5.32);
  assert.ok(warpLevel.water.reflectionScale >= 0.4);

  const mapNames = [];
  warpLevel.root.traverse(({ name }) => mapNames.push(name));
  const whiteOutline=warpLevel.root.getObjectByName('world map white shoreline');
  assert.ok(whiteOutline.material.depthTest && !whiteOutline.material.depthWrite);
  warpLevel.root.traverse(object=>{
    if(['world map boardslide rail','world map boardslide supports'].includes(object.name)
      || (object.name==='world map route bed' && object.geometry?.type==='TubeGeometry')) {
      assert.ok(object.renderOrder>whiteOutline.renderOrder,'shoreline must render behind inter-island rail/supports');
      assert.equal(object.material.depthTest,true,'rail must still respect solid island depth');
    }
  });
  assert.equal(
    mapNames.filter((name) => name === "world map shallow caustic shelf").length,
    CAMPAIGN_ISLANDS.filter(island => island.centre[1] === 0).length + 4,
    "the archipelago does not expose broad opaque seabeds to the ocean prepass",
  );
  assert.equal(
    mapNames.filter((name) => name === "world map hub foundation").length,
    CAMPAIGN_LEVELS.length,
    "elevated hubs are missing visual terrain support",
  );
  assert.equal(
    mapNames.filter((name) => name === "world map route bed").length,
    CAMPAIGN_MAP_EDGES.filter(edge => CAMPAIGN_LEVELS.find(l => l.progressKey === edge.from).islandId === CAMPAIGN_LEVELS.find(l => l.progressKey === edge.to).islandId).length,
    "an island path is missing its supported trail/rail bed",
  );
  const campaignIslands = [];
  const markerRims = [];
  const routeDashes = [];
  let reefHeads = null;
  let coralFingers = null;
  warpLevel.root.traverse((object) => {
    if (object.name.startsWith("world map campaign island ")) campaignIslands.push(object);
    else if (object.name === "world map luminous marker rim") markerRims.push(object);
    else if (object.name === "world map glowing route") routeDashes.push(object);
    else if (object.name === "world map shallow reef heads") reefHeads = object;
    else if (object.name === "world map shallow coral fingers") coralFingers = object;
  });
  assert.equal(campaignIslands.length, CAMPAIGN_ISLANDS.length);
  for(const island of campaignIslands){
    const box=new THREE.Box3().setFromObject(island);
    const minimumPeak={'island-1':13,'island-2':12,'island-3':10,'island-4':7,'island-5':16,'hidden-shores':11};
    const definition=CAMPAIGN_ISLANDS.find(def=>island.name.endsWith(def.id)),id=definition.id;
    const relativePeak=box.max.y-definition.centre[1];
    assert.ok(relativePeak>minimumPeak[id]&&relativePeak<30,'island lost its low, readable authored relief');
    assert.ok(island.geometry.attributes.position.count>20000,'highland sculpt lost its mesh resolution');
    assert.ok(island.geometry.hasAttribute('aRockBlend'));
  }
  for (const island of CAMPAIGN_ISLANDS) {
    const mesh = campaignIslands.find(({ name }) => name.endsWith(island.id));
    assert.ok(mesh, `${island.id} has no cohesive campaign island mass`);
    const bounds = new THREE.Box3().setFromObject(mesh);
    for (const key of island.levelKeys) {
      const definition = CAMPAIGN_LEVELS.find((level) => level.progressKey === key);
      assert.ok(definition);
      assert.ok(
        bounds.min.x < definition.mapPosition[0] &&
          bounds.max.x > definition.mapPosition[0] &&
          bounds.min.z < definition.mapPosition[2] &&
          bounds.max.z > definition.mapPosition[2],
        `${key} lies outside its cohesive ${island.id} silhouette`,
      );
    }
  }
  assert.equal(markerRims.length, CAMPAIGN_LEVELS.length);
  for(const definition of CAMPAIGN_LEVELS){
    const hub=warpLevel.root.getObjectByName(`world map hub ${definition.progressKey}`);
    assert.equal(hub.children.length,6,"map hubs must contain only their base/rim/pad/ring/beacon geometry");
    assert.ok(hub.children.every(child=>child.isMesh && child.userData.rewardKind===undefined),"padlock or miniature reward returned to a map hub");
    const node=warpLevel.campaignWorldMap.nodeByKey.get(definition.progressKey);
    assert.equal('lock' in node,false);assert.equal('rewards' in node,false);
  }
  assert.ok(warpLevel.campaignWorldMap.scenery.diagnostics.placements>100,'map lost its solid foliage dressing');
  assert.ok(!mapNames.some(name=>name.startsWith('world map waterfall')),'removed waterfalls returned');
  assert.ok(!mapNames.includes('jungle canopy tree'),'perforated imported trees returned');
  assert.equal(routeDashes.length, CAMPAIGN_MAP_EDGES.filter(edge =>
    CAMPAIGN_LEVELS.find(level => level.progressKey === edge.from).islandId ===
    CAMPAIGN_LEVELS.find(level => level.progressKey === edge.to).islandId).length);
  for (const route of routeDashes) {
    route.geometry.computeBoundingBox();
    const size = route.geometry.boundingBox.getSize(new THREE.Vector3());
    assert.ok(size.x > 0.6 && size.z > 1.1, "route dashes lost their chunky Crash 4 read");
  }
  assert.equal(reefHeads,null,"colourful reef heads returned to the map");
  assert.equal(coralFingers,null,"colourful reef fingers returned to the map");

  const directionVector = {
    up: [0, 1],
    down: [0, -1],
    left: [-1, 0],
    right: [1, 0],
  };
  for (const edge of CAMPAIGN_MAP_ROUTES) {
    assert.equal(
      warpLevel.campaignMapNeighbor(
        edge.from,
        ...directionVector[edge.fromDirection],
        () => true,
      ),
      edge.to,
      `${edge.from} cannot traverse ${edge.fromDirection} to ${edge.to}`,
    );
    assert.equal(
      warpLevel.campaignMapNeighbor(
        edge.to,
        ...directionVector[edge.toDirection],
        () => true,
      ),
      edge.from,
      `${edge.to} cannot traverse ${edge.toDirection} to ${edge.from}`,
    );
  }

  // Native Three shorelines use FrontSide. The map's -Z ocean must author its
  // first triangle upward, or only the flat DoubleSide horizon remains visible.
  const ribbonGeometry = warpLevel.water.ribbon.geometry;
  const ribbonPosition = ribbonGeometry.getAttribute("position");
  const ribbonIndex = ribbonGeometry.getIndex();
  assert.ok(ribbonIndex);
  const a = new THREE.Vector3().fromBufferAttribute(ribbonPosition, ribbonIndex.getX(0));
  const b = new THREE.Vector3().fromBufferAttribute(ribbonPosition, ribbonIndex.getX(1));
  const c = new THREE.Vector3().fromBufferAttribute(ribbonPosition, ribbonIndex.getX(2));
  const facing = b.clone().sub(a).cross(c.clone().sub(a));
  assert.ok(facing.y > 0, "MatrixRex map ribbon is backface-culled from above");

  const shelves = [];
  warpLevel.root.traverse((object) => {
    if (object.name === "world map shallow caustic shelf") shelves.push(object);
  });
  for (const shelf of shelves) {
    shelf.geometry.computeBoundingBox();
    assert.ok(
      shelf.position.y + shelf.geometry.boundingBox.max.y < warpLevel.water.seaLevel,
      "a caustic shelf rises above the water instead of feeding opaque depth",
    );
  }
  for(const island of campaignIslands){
    const shelf=shelves.find((mesh)=>mesh.position.x===island.position.x&&mesh.position.z===island.position.z);
    const drySize=new THREE.Box3().setFromObject(island).getSize(new THREE.Vector3());
    if (island.position.y < warpLevel.water.seaLevel + 2) {
      assert.ok(shelf, 'sea-level island lost its caustic shelf');
      const wetSize=new THREE.Box3().setFromObject(shelf).getSize(new THREE.Vector3());
      assert.ok(wetSize.x>drySize.x*1.75&&wetSize.z>drySize.z*1.75,"caustic shelf no longer broadly surrounds the island");
    } else assert.equal(shelf, undefined, 'elevated secret island gained an underwater shelf');
    assert.ok(island.geometry.hasAttribute("aSandBlend")&&island.geometry.hasAttribute("uv1"));
    assert.equal(island.material.map.name,"MatrixRex sand-color.png");
  }
  assert.equal(warpLevel.campaignWorldMap.shoreline.diagnostics.ovalCount,CAMPAIGN_ISLANDS.filter(island=>island.centre[1]===0).length+4);
  const coastLand=[];
  warpLevel.root.traverse(object=>{
    if(object.name.startsWith("world map campaign island ")||object.name==="world map offshore islet")coastLand.push(object);
  });
  const foamPositions=warpLevel.campaignWorldMap.shoreline.geometry.getAttribute("position");
  const coastRay=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
  for(let i=1;i<foamPositions.count;i+=2){
    const width=Math.hypot(foamPositions.getX(i)-foamPositions.getX(i-1),foamPositions.getZ(i)-foamPositions.getZ(i-1));
    // Float32 positions beyond x=1000 need sub-millimetre, not 0.1 mm, tolerance.
    assert.ok(Math.abs(width-0.8*2.9)<5e-4,'map islets and main islands must share the same world-space outline width');
    coastRay.ray.origin.set((foamPositions.getX(i)+foamPositions.getX(i-1))*.5,50,(foamPositions.getZ(i)+foamPositions.getZ(i-1))*.5);
    const peakGround=coastRay.intersectObjects(coastLand,false)[0];
    assert.ok(!peakGround||peakGround.point.y<foamPositions.getY(i),`outline brightness peak ${i} at ${coastRay.ray.origin.x},${coastRay.ray.origin.z} is buried by ${peakGround?.object.name}`);
    coastRay.ray.origin.set(foamPositions.getX(i),50,foamPositions.getZ(i));
    const ground=coastRay.intersectObjects(coastLand,false)[0];
    assert.ok(!ground||ground.point.y<foamPositions.getY(i),`shoreline sample ${i} at ${foamPositions.getX(i)},${foamPositions.getZ(i)} is hidden under ${ground?.object.name}`);
  }
  assert.equal(warpLevel.root.getObjectByName("world map lush shrubs"),undefined,"removed round bushes reappeared");
  for(const island of coastLand){
    const beach=island.geometry.getAttribute("aMapBeach");
    assert.ok(beach,"shoreline-relative wetness coordinates are missing");
    let wet=false,dry=false;
    for(let i=0;i<beach.count;i++){
      wet ||= beach.getX(i)>0&&beach.getX(i)<2;
      dry ||= beach.getX(i)>4;
    }
    assert.ok(wet&&(dry||island.name==="world map offshore islet"));
  }
  const beachClock=warpLevel.campaignWorldMap.beachTime;
  const beachTimeBefore=beachClock.value;
  warpLevel.update(0.25);
  assert.equal(beachClock.value,beachTimeBefore+0.25,"lapping sand clock did not advance with the map");
  warpLevel.update(0);
  assert.equal(beachClock.value,beachTimeBefore+0.25,"paused sand animation advanced");

  const mountains = [];
  warpLevel.root.traverse((object) => {
    if (object.name === "world map mountain") mountains.push(object);
  });
  for (const definition of CAMPAIGN_LEVELS.filter(({ boss }) => boss)) {
    const [x, , z] = definition.mapPosition;
    for (const mountain of mountains) {
      const bounds = new THREE.Box3().setFromObject(mountain);
      assert.ok(
        x < bounds.min.x || x > bounds.max.x || z < bounds.min.z || z > bounds.max.z,
        `${definition.name} boss hub is embedded inside a mountain`,
      );
    }
  }

  const positionKeys = new Set();
  for(const edge of CAMPAIGN_MAP_EDGES){
    const from=CAMPAIGN_LEVELS.find(l=>l.progressKey===edge.from);
    if(from.islandId!==CAMPAIGN_LEVELS.find(l=>l.progressKey===edge.to).islandId)continue;
    for(let i=1;i<20;i++){
      const pose=warpLevel.campaignMapTravel(edge.from,edge.to,i/20).position;
      const ray=new THREE.Raycaster(pose.clone().add(new THREE.Vector3(0,60,0)),new THREE.Vector3(0,-1,0));
      const hit=ray.intersectObjects(campaignIslands,false)[0];
      // The sky sanctuary has a compact temple clearing inside a cloud
      // volume. Its hub pads and routes do not require a solid island below.
      assert.ok(hit ? hit.point.y<pose.y-.1 : from.islandId==='hidden-shores',
        `terrain buries or leaves an unintended gap below ${edge.from} → ${edge.to} at ${i}/20`);
    }
  }

  for (const definition of CAMPAIGN_LEVELS) {
    const pose = warpLevel.campaignPortalReturnPose(definition.progressKey);
    assert.ok(pose, `${definition.name} has no return pose`);
    positionKeys.add(pose.position.toArray().map((value) => value.toFixed(6)).join(","));

    assert.ok(
      Math.abs(pose.heading.length() - 1) < 1e-10,
      `${definition.name} return heading is not normalized`,
    );
    assert.ok(
      pose.heading.distanceTo(new THREE.Vector3(0, 0, -1)) < 1e-10,
      `${definition.name} map pose does not use the canonical map heading`,
    );

    const support = assertSupported(warpLevel, pose, definition.name);
    assert.equal(support.object.name, "world map level hub");
    const terrainRay = new THREE.Raycaster(
      pose.position.clone().add(new THREE.Vector3(0, 10, 0)),
      new THREE.Vector3(0, -1, 0),
    );
    const terrain = terrainRay.intersectObjects(campaignIslands, false)[0];
    assert.ok(terrain ? terrain.point.y < pose.position.y - 0.18 : definition.islandId === 'hidden-shores',
      `${definition.name} marker is buried in the island sculpt`);
    assert.deepEqual(
      pose.position.toArray(),
      [...definition.mapPosition],
      `${definition.name} return did not focus its authored hub`,
    );

    const baselinePosition = pose.position.toArray();
    const baselineHeading = pose.heading.toArray();
    const second = warpLevel.campaignPortalReturnPose(definition.progressKey);
    assert.notEqual(second.position, pose.position, `${definition.name} reused its position vector`);
    assert.notEqual(second.heading, pose.heading, `${definition.name} reused its heading vector`);
    pose.position.set(999, 999, 999);
    pose.heading.set(9, 9, 9);
    const pristine = warpLevel.campaignPortalReturnPose(definition.progressKey);
    assert.deepEqual(pristine.position.toArray(), baselinePosition);
    assert.deepEqual(pristine.heading.toArray(), baselineHeading);
  }
  assert.equal(
    positionKeys.size,
    CAMPAIGN_LEVELS.length,
    "two campaign progress keys share one return pose",
  );

  const testCourse = campaignLevelById("test");
  assert.ok(testCourse);assert.equal(testCourse.name,"Uga Ambush");
  assert.equal(campaignLevelById("flats"),null,"an unrelated skate lab still substitutes for Uga Ambush");

  const onlyStart=new Set(["shore-thing"]);
  assert.equal(warpLevel.campaignMapNeighbor("shore-thing",1,0,key=>onlyStart.has(key)),null,"locked destination accepted map navigation");
  for(const edge of CAMPAIGN_MAP_ROUTES){
    const pair=new Set([edge.from,edge.to]);
    for(const [direction,vector] of Object.entries(directionVector)) {
      assert.equal(warpLevel.campaignMapNeighbor(edge.from,...vector,key=>pair.has(key)),direction===edge.fromDirection?edge.to:null);
      assert.equal(warpLevel.campaignMapNeighbor(edge.to,...vector,key=>pair.has(key)),direction===edge.toDirection?edge.from:null);
    }
  }
  const trailStart=warpLevel.campaignMapTravel("treehouse-trail","beachside-run",0);
  const trailEnd=warpLevel.campaignMapTravel("treehouse-trail","beachside-run",1);
  assert.ok(trailStart&&trailEnd);assert.equal(trailStart.style,"trail");assert.ok(trailStart.duration>0);
  assert.ok(trailStart.position.distanceTo(warpLevel.campaignMapPose("treehouse-trail").position)<1e-10);
  assert.ok(trailEnd.position.distanceTo(warpLevel.campaignMapPose("beachside-run").position)<1e-10);
  const boardSample=warpLevel.campaignMapTravel("crab-chief","custard-creek",.5);
  assert.ok(boardSample);assert.equal(boardSample.style,"boardslide");assert.ok(boardSample.position.y>5);
  const steepBoardSample=Array.from({length:101},(_,index)=>warpLevel.campaignMapTravel("crab-chief","custard-creek",index/100))
    .reduce((steepest,sample)=>Math.abs(sample.tangent.y)>Math.abs(steepest.tangent.y)?sample:steepest);
  assert.ok(Math.abs(steepBoardSample.tangent.y)>.15,"authored map rail lost its vertical tangent");

  // Returning from a course still uses the semantic respawn snap, then the map
  // controller can author a canned rail pose without invoking gameplay input.
  const player = new Player(scene);
  const placement = warpLevel.campaignPortalReturnPose(testCourse.progressKey);
  const originalSnap = player.snapRenderInterpolation.bind(player);
  let stateAtSnap = null;
  player.snapRenderInterpolation = function snapWithAssertionPoint() {
    stateAtSnap = {
      position: this.pos.clone(),
      visualYaw: this.visualYaw,
      bodyYaw: this.bodyGroup.rotation.y,
    };
    originalSnap();
  };
  const snapVersion = player.renderSnapVersion;
  player.respawn(warpLevel, true, false, placement);
  assert.ok(stateAtSnap, "return placement never issued a semantic snap");
  assert.ok(stateAtSnap.position.distanceTo(placement.position) < 1e-10);
  const facingAtSnap = new THREE.Vector3(
    Math.sin(stateAtSnap.visualYaw + Math.PI),
    0,
    Math.cos(stateAtSnap.visualYaw + Math.PI),
  );
  assert.ok(facingAtSnap.distanceTo(placement.heading) < 1e-10);
  assert.ok(Math.abs(stateAtSnap.bodyYaw - stateAtSnap.visualYaw) < 1e-10);
  assert.equal(player.renderSnapVersion, snapVersion + 1);
  assert.ok(player.renderPosition.distanceTo(placement.position) < 1e-10);
  player.stepWorldMapPresentation(
    steepBoardSample.position,
    steepBoardSample.tangent,
    1 / 60,
    "boardslide",
  );
  assert.equal(player.state, "grind");
  assert.equal(player.surfaceName, "map boardslide rail");
  assert.ok(
    Math.abs(player.bodyGroup.rotation.x) > 0.03,
    "map boardslide deck and rider stayed horizontal on a steep rail",
  );
  const removeScaleOverlay = player.setAuthoredPoseOverlay(() => {});
  const originalScale = player.group.scale.clone();
  player.setWorldMapPresentationScale(3);
  player.stepWorldMapPresentation(placement.position, placement.heading, 1 / 60, "idle");
  player.commitRenderStep(warpLevel);
  player.applyRenderInterpolation(0.5);
  player.setWorldMapPresentationScale(null);
  player.stepWorldMapPresentation(placement.position, placement.heading, 1 / 60, "idle");
  assert.deepEqual(player.group.scale.toArray(), originalScale.toArray(),
    "an authored animation snapshot reapplied map scale after leaving the menu");
  removeScaleOverlay();

  const controllerStore = new CampaignStore();
  controllerStore.startEphemeral();
  const controllerModes = [];
  const selections = [];
  const entered = [];
  const sections = [];
  const fakePlayer = {
    group: new THREE.Group(),
    riderRef: new THREE.Group(),
    async preparePresentationAssets() {},
    setWorldMapPresentationScale(scale) {
      this.group.scale.setScalar(scale ?? 1);
    },
    renderPosition: new THREE.Vector3(),
    stepWorldMapPresentation(position, _tangent, _dt, mode) {
      this.renderPosition.copy(position);
      controllerModes.push(mode);
    },
    snapRenderInterpolation() {},
  };
  fakePlayer.group.add(fakePlayer.riderRef);
  scene.add(fakePlayer.group);
  const controller = new WorldMapController(controllerStore, fakePlayer, {
    onSelection: (key, moving, directions) => selections.push({ key, moving, directions }),
    onEnterLevel: (id) => entered.push(id),
    onOpenSection: (section) => sections.push(section),
  });
  const neutralInput = {
    moveX: 0,
    moveY: 0,
    mapDirectionX: 0,
    mapDirectionY: 0,
    confirmPressed: false,
    jumpPressed: false,
    mapProgressPressed: false,
    grindPressed: false,
    mapSaveLoadPressed: false,
    spinPressed: false,
    mapQuitPressed: false,
    grabPressed: false,
  };
  controller.activate(warpLevel, null);
  assert.deepEqual(fakePlayer.group.scale.toArray(), [4.6, 4.6, 4.6]);
  assert.equal(controller.selectedKey, "shore-thing");
  assert.equal(controller.travelTo("nightworks"), false, "touch must not bypass locked progression");
  assert.deepEqual(selections.at(-1).directions, {
    up: false,
    down: false,
    left: false,
    right: false,
  });
  let hiddenTravelFrames=0;
  const settle=()=>{for(let frame=0;frame<2400&&controller.moving;frame++){controller.step(1/60,neutralInput);if(!fakePlayer.group.visible)hiddenTravelFrames++;}assert.equal(controller.moving,false);};
  const directionTo=key=>{
    const slot=Object.entries(controller.directionSlots()).find(([,value])=>value===key)?.[0];
    assert.ok(slot, `No displayed direction to ${key}`);return slot;
  };
  const navigateTo=key=>controller.navigate(...directionVector[directionTo(key)]);
  controllerStore.commitClear("shore-thing",{});controller.refresh();assert.equal(navigateTo("treehouse-trail"),true);settle();
  controllerStore.commitClear('treehouse-trail-greybox',{});controller.refresh();
  assert.equal(selections.at(-1).directions.right,true);assert.equal(controller.navigate(1,0),true);settle();
  assert.equal(controller.selectedKey,"beachside-run");
  controllerStore.commitClear('banana-bay-greybox',{});controller.refresh();assert.equal(controller.navigate(1,0),true);settle();
  assert.equal(controller.selectedKey,"hollowwake-descent");assert.equal(controllerStore.recommendedMapLevelKey(),"hollowwake-descent");
  controllerStore.commitClear('tunnelbore-tracks-greybox',{});controller.refresh();assert.equal(navigateTo("jungle-cup"),true);settle();
  controllerStore.commitCompetitionWin('motu-beach-invitational-greybox');controller.refresh();assert.equal(navigateTo("jungle"),true);settle();
  assert.equal(controller.selectedKey,"jungle");assert.equal(controllerStore.recommendedMapLevelKey(),"jungle");
  assert.ok(controllerModes.includes("walk"));
  for(const id of ['jungle-ruins-greybox','beach-street-greybox'])controllerStore.commitClear(id,{});
  controllerStore.commitClear("caldera-vert",{});controller.activate(warpLevel,"crab-chief");
  await controller.preparePresentation();
  assert.equal(controller.diagnostics.skaters.length,6,'island relocation needs its resident skaters ready');
  controllerModes.length=0;
  assert.equal(navigateTo('custard-creek'),true);settle();assert.equal(controller.selectedKey,"custard-creek");
  assert.ok(hiddenTravelFrames>0,'island change lost its relocation transition');
  assert.ok(controllerModes.every(mode=>mode==='idle'),'cross-island relocation started an unsupported sea grind');
  controller.refresh();assert.equal(controller.travelTo('tribal-run'),false,"uncleared Current Affair opened later Uga slots");
  controller.revealUnlocks(["custard-creek"]);
  const revealedNode=warpLevel.campaignWorldMap.nodeByKey.get("custard-creek");
  assert.ok(revealedNode.unlockReveal>2);const revealBeforeTick=revealedNode.unlockReveal;warpLevel.update(.25);assert.ok(revealedNode.unlockReveal<revealBeforeTick);
  controller.enterSelected();controller.openSection("progress");assert.deepEqual(entered,["sunset-safari-greybox"]);assert.deepEqual(sections,["progress"]);
  controllerStore.commitClear('sunset-safari-greybox',{crystal:true});controller.refresh();
  for(const key of ["tribal-run","waterfall-climb","test-course"]){
    const edge=CAMPAIGN_MAP_ROUTES.find(edge=>edge.from===controller.selectedKey&&edge.to===key);
    assert.equal(navigateTo(key),true);settle();assert.equal(controller.selectedKey,key);
    if(key!=="test-course"){
      assert.equal(controllerStore.levelPlayable("test"),false,`${key} must be cleared before Uga Ambush`);
      assert.equal(controller.enterSelected(),true,`authored ${key} failed to launch`);
      const id=CAMPAIGN_LEVELS.find(level=>level.progressKey===key).levelId;
      assert.equal(entered.at(-1),id);
      controllerStore.commitClear(id,{crystal:true});controller.refresh();
    }
  }
  controller.activate(warpLevel,"treehouse-trail");assert.equal(controller.travelTo("test-course"),true);
  assert.equal(controller.enterSelected(),false,"queued touch travel entered a course mid-route");settle();
  assert.equal(controller.selectedKey,"test-course");assert.equal(controllerStore.recommendedMapLevelKey(),"test-course");
  assert.equal(controller.travelTo("drowned-crown"),false,"uncleared Uga Ambush opened the next course");
  controllerStore.commitClear("test",{});controller.refresh();
  const touchCamera=new THREE.PerspectiveCamera(42,844/390,.1,900);
  controller.frameCamera(touchCamera,1/60);touchCamera.updateMatrixWorld();
  const projected=warpLevel.campaignMapPose("drowned-crown").position.clone().project(touchCamera);
  assert.equal(controller.touchMap((projected.x+1)*422,(1-projected.y)*195,844,390,touchCamera),true);settle();
  assert.equal(controller.selectedKey,"drowned-crown","projected picking selected the wrong course");
  controller.activate(warpLevel,"crab-chief");controller.frameCamera(touchCamera,1/60);touchCamera.updateMatrixWorld();
  // Off-screen travel follows the same horizontal progression as keys and
  // hints. A remote island projected behind the lens is not a tap direction.
  touchCamera.aspect = 390 / 844;
  for (let frame = 0; frame < 240; frame++) controller.frameCamera(touchCamera, 1 / 60);
  touchCamera.updateMatrixWorld();
  const origin = warpLevel.campaignMapPose("crab-chief").position.clone().project(touchCamera);
  const destination = warpLevel.campaignMapPose("custard-creek").position.clone().project(touchCamera);
  assert.ok(Math.abs(destination.x)>1||Math.abs(destination.y)>1||Math.abs(destination.z)>1,
    'fixture must keep the destination off-screen');
  assert.equal(directionTo('custard-creek'),'right');
  const oy = THREE.MathUtils.clamp((1 - origin.y) * 422, 24, 820);
  assert.equal(controller.touchMap(382, oy, 390, 844, touchCamera), true, "off-screen island direction was ignored");
  for (let frame = 0; frame < 600 && controller.moving; frame++) controller.step(1 / 60, neutralInput);
  assert.equal(controller.selectedKey, "custard-creek");
  assert.equal(controller.travelTo("jungle"), true);
  controller.deactivate();
  assert.equal(controller.pendingRoute.length, 0, "leaving the map retained a queued route");
  assert.deepEqual(fakePlayer.group.scale.toArray(), [1, 1, 1], "map scale leaked into gameplay");
  controller.activate(warpLevel, "jungle");
  controller.activate(warpLevel, "jungle");
  assert.deepEqual(fakePlayer.group.scale.toArray(), [4.6, 4.6, 4.6], "repeated map activation compounded scale");
  controller.deactivate();

  // Each authored axis must match its screen-space layout at both endpoints.
  for(const definition of CAMPAIGN_LEVELS)Object.assign(controllerStore.active.levels[definition.progressKey],{cleared:true,cup:true,timeMedal:'gold'});
  for(const edge of CAMPAIGN_MAP_ROUTES) for(const key of [edge.from,edge.to]) {
    controller.activate(warpLevel,key);
    touchCamera.aspect=16/9;controller.frameCamera(touchCamera,1/60);touchCamera.updateMatrixWorld();
    // A far island may lie behind the lens. Test the visible departing leg,
    // not the inverted perspective projection of an off-screen endpoint.
    const next=key===edge.from?edge.to:edge.from;
    const direction=directionTo(next);
    if(CAMPAIGN_LEVELS.find(l=>l.progressKey===key).islandId!==CAMPAIGN_LEVELS.find(l=>l.progressKey===next).islandId)continue;
    const from=warpLevel.campaignMapPose(key).position.clone().project(touchCamera);
    const to=warpLevel.campaignMapTravel(key,next,.04).position.clone().project(touchCamera);
    if(direction==='right'||direction==='left')assert.ok((to.x-from.x)*(direction==='right'?1:-1)>0,`${key} has the wrong horizontal screen direction`);
    else assert.ok((to.y-from.y)*(direction==='up'?1:-1)>0,`${key} junction has the wrong screen direction`);
  }
  controller.activate(warpLevel,'rumblewater-run');touchCamera.aspect=844/390;
  controller.frameCamera(touchCamera,1/60);touchCamera.updateMatrixWorld();
  const sideTarget=warpLevel.campaignMapPose('jungle-cup').position.clone().project(touchCamera);
  assert.ok((1-sideTarget.y)/2<0.74,'adjacent hub touch target overlaps the short-landscape utility hit area');
  controller.activate(warpLevel,'codex-switchback');touchCamera.aspect=390/844;
  controller.frameCamera(touchCamera,1/60);touchCamera.updateMatrixWorld();
  const head=warpLevel.campaignMapPose('codex-switchback').position.clone().add(new THREE.Vector3(0,5.8,0)).project(touchCamera);
  assert.ok((1-head.y)/2>0.42,'portrait rider is hidden behind the trial card');
  controller.deactivate();
  await controller.preparePresentation();

  const plantKinds=["fanpalm","bananatree","seagrape","monstera","birdofparadise"];
  const plantData={
    v:1,name:"Tropical props roundtrip",spawn:[0,0.2,0],killY:-20,
    components:[
      {t:"platform",p:[0,-0.5,0],s:[50,1,30]},
      {t:"gate",p:[0,0,-12]},
      ...plantKinds.map((dkind,index)=>({t:"decor",dkind,p:[index*7-14,0,-3],w:0.8+index*0.1,yaw:index*21,amp:index-2})),
    ],
  };
  const plantLevel=new Level(new THREE.Scene(),{id:"tropical-props-test",name:plantData.name,data:plantData});
  const placed=[];
  plantLevel.root.traverse((object)=>{if(object.userData.plantKind)placed.push(object.userData.plantKind);});
  assert.deepEqual(placed,plantKinds,"new tropical props did not build through level data");
  assert.deepEqual(plantLevel.captureData().components.filter(c=>c.t==="decor"),plantData.components.filter(c=>c.t==="decor"),"tropical palette data changed during capture");
  plantLevel.update(0.25);
  assert.ok(plantLevel.tropicalPlants.time.value>0,"level-authored plants never animate");
  plantLevel.dispose();

  console.log(
    "Validated cohesive island masses, Crash-style marker routes, visible MatrixRex shelves, supported hubs, reciprocal routes, controller travel, boardslide staging, persistent focus, exit routing, and snap-facing order.",
  );
  swirls.clear();
} finally {
  await new Promise((resolve) => setTimeout(resolve, 250));
  console.warn = originalWarn;
  console.error = originalError;
  warpLevel?.dispose();
  await server.close();
}

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import ts from "typescript";
import { createServer } from "vite";

const root = fileURLToPath(new URL("../", import.meta.url));
function installHeadlessDom() {
  const noop = () => {};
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
  globalThis.localStorage = {
    get length() {
      return storage.size;
    },
    clear() {
      storage.clear();
    },
    getItem(key) {
      return storage.has(String(key)) ? storage.get(String(key)) : null;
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
      createLinearGradient() {
        return { addColorStop: noop };
      },
      createPattern() {
        return {};
      },
      createRadialGradient() {
        return { addColorStop: noop };
      },
      getImageData(_x, _y, width, height) {
        return {
          width,
          height,
          data: new Uint8ClampedArray(width * height * 4),
        };
      },
      measureText(text) {
        return { width: String(text).length * 8 };
      },
    },
    { get(target, key) { return key in target ? target[key] : noop; } },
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
    devicePixelRatio: 1,
    addEventListener: noop,
    removeEventListener: noop,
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

const channels = [
  "jumpHeld",
  "grindHeld",
  "spinHeld",
  "grabHeld",
  "jumpPressed",
  "jumpReleased",
  "grindPressed",
  "spinPressed",
  "grabPressed",
  "restartPressed",
  "transferHeld",
  "transferPressed",
];
const edgeChannels = [
  "jumpPressed",
  "jumpReleased",
  "grindPressed",
  "spinPressed",
  "grabPressed",
  "restartPressed",
  "transferPressed",
];
const makeInput = () => {
  const input = { moveX: 0, moveY: 0 };
  for (const key of channels) input[key] = false;
  input.consumeEdges = () => {
    for (const key of edgeChannels) input[key] = false;
  };
  return input;
};

installHeadlessDom();
const server = await createServer({
  logLevel: "silent",
  server: { middlewareMode: true },
});
const originalWarn = console.warn;
const originalError = console.error;
const expectedAssetLog = (value) =>
  /GLB|procedural skateboard trucks|spin model failed/.test(
    String(value ?? ""),
  );
console.warn = (...args) => {
  if (!expectedAssetLog(args[0])) originalWarn(...args);
};
console.error = (...args) => {
  if (!expectedAssetLog(args[0])) originalError(...args);
};

try {
  const { Level, findLevel } = await server.ssrLoadModule("/src/level.ts");
  const { Player } = await server.ssrLoadModule("/src/player.ts");
  const { CONST } = await server.ssrLoadModule("/src/tuning.ts");
  const entry = findLevel("dark");
  assert.ok(entry);
  const scene = new THREE.Scene();
  const level = new Level(scene, entry);
  const player = new Player(scene);
  player.enterLevel(entry.id);
  const input = makeInput();
  const mover = level.movers[3];
  assert.ok(mover, "Nightworks landing lift is missing");
  assert.ok(Math.abs(mover.axisV.y) > 0.99 && mover.amp > 0 && mover.speed > 0,
    "the landing fixture must use the authored vertical lift");
  mover.mesh.geometry.computeBoundingBox();
  const localTop = mover.mesh.geometry.boundingBox.max.y;
  const liftTop = () => mover.mesh.position.y + localTop;

  // Exercise the actual lift and Player directly. The old 147-second input
  // lead-in now reaches a death after deliberate course/controller changes;
  // it no longer reaches the landing-marker regression it was meant to test.
  // Both motion directions must publish the X at the post-update transform,
  // while gameplay contact still uses the transform sampled by Player.step.
  for (const [direction, phase, sign] of [["rising", 0, 1], ["falling", Math.PI, -1]]) {
    level.time = 0;
    mover.phase = mover.axisV.y > 0 ? phase : phase + Math.PI;
    level.update(CONST.fixedStep);
    player.respawn(level, true);
    player.pos.set(mover.mesh.position.x, liftTop() + 2, mover.mesh.position.z);
    player.prevPos.copy(player.pos);
    player.state = "air";
    player.grounded = false;
    player.groundHit = null;
    player.freeSkate = false;
    player.airFromSkate = false;
    player.speed = 0;
    player.vVel = -2;
    player.snapRenderInterpolation();
    let airborneFrames = 0;
    let touchdown = false;
    for (let frame = 0; frame < 120; frame++) {
      const sampledTop = liftTop();
      player.step(CONST.fixedStep, input, level);
      level.update(CONST.fixedStep);
      player.commitRenderStep(level);
      const renderedTop = liftTop();
      const label = `${direction} lift, frame ${frame}`;
      assert.ok((renderedTop - sampledTop) * sign > 1e-5,
        `${label}: fixture must distinguish the old and rendered transforms`);
      if (player.grounded) {
        assert.equal(player.state, "ride", `${label}: expected a supported landing`);
        assert.ok(Math.abs(player.pos.y - sampledTop) < 1e-6,
          `${label}: gameplay contact changed from the sampled lift top`);
        assert.equal(player.groundHit?.mesh, mover.mesh,
          `${label}: landed on another surface`);
        const supportRay = new THREE.Raycaster(
          new THREE.Vector3(player.pos.x, renderedTop + 1, player.pos.z),
          new THREE.Vector3(0, -1, 0), 0, 2,
        );
        assert.ok(supportRay.intersectObject(mover.mesh, false).length > 0,
          `${label}: feet must remain above the rendered lift`);
        touchdown = true;
        break;
      }
      assert.equal(player.state, "air", `${label}: approach left the airborne state`);
      assert.equal(player.floorX.visible, true, `${label}: X is hidden`);
      assert.ok(Math.abs(player.shadowGroundY - renderedTop) < 1e-6,
        `${label}: ground probe is stale`);
      assert.ok(Math.abs(player.floorX.position.y - (renderedTop + 0.05)) < 1e-6,
        `${label}: X is not on the rendered lift`);
      assert.ok(Math.abs(player.floorX.position.x - player.pos.x) < 1e-6);
      assert.ok(Math.abs(player.floorX.position.z - player.pos.z) < 1e-6);
      airborneFrames++;
      input.consumeEdges();
    }
    assert.ok(airborneFrames >= 4, `${direction}: insufficient airborne coverage`);
    assert.equal(touchdown, true, `${direction}: never landed on the lift`);
  }

  // A board gap, a high landing with another deck below, a drop that
  // passes under an overhead deck, and a bank. Use the real fixed-step
  // controller for the expected point, independently of the marker.
  const platform = (x, y, z, length) => ({
    t: "platform", p: [x, y - .5, z], s: [8, 1, length], edgeGrinding: false,
  });
  const id = "landing-flight";
  const course = new Level(scene, { id, name: id, data: {
    v: 1, name: id, spawn: [0, .1, 0], killY: -50,
    components: [
      platform(0, 0, 1, 4), platform(0, 0, -23, 12),
      platform(16, 2, -20, 12), platform(16, -18, -20, 40),
      platform(32, 9, -26, 20), platform(32, -7, -28, 12),
      { t: "ramp", p: [48, -2, -23], w: 8, len: 14, rise: 4, edgeGrinding: false },
      platform(64, -21, -8, 24), platform(80, 0, -20, 40), { t: "gate", p: [0, 0, -28] },
    ],
  } });
  course.update(0);
  scene.updateMatrixWorld(true);
  player.enterLevel(id);
  const launch = (x, board = true, speed = 24) => {
    player.respawn(course, true);
    player.pos.set(x, 1.5, 0);
    player.prevPos.copy(player.pos);
    player.axisF.set(0, 0, -1);
    player.axisL.set(1, 0, 0);
    player.grounded = false;
    player.groundHit = null;
    player.state = "air";
    player.freeSkate = player.skateOn = player.airFromSkate = player.airMomentum = board;
    player.airGrav = board ? "board" : "foot";
    player.floatAir = board;
    player.speed = board ? speed : 0;
    player.vVel = 14;
    player.airPeakY = player.pos.y;
    player.snapRenderInterpolation();
    input.moveY = 1;
    input.moveX = 0;
  };
  const tick = () => {
    player.step(CONST.fixedStep, input, course);
    course.update(CONST.fixedStep);
    player.commitRenderStep(course);
    input.consumeEdges();
  };
  for (const [x, name, targetY] of [[0, "16 m gap", 0], [16, "upper deck", 2],
    [32, "underpass", -7], [48, "bank", null], [64, "drop on foot", -21]]) {
    launch(x, x !== 64);
    const samples = [];
    for (let i = 0; i < 140; i++) {
      tick();
      if (player.grounded) break;
      assert.equal(player.state, "air", name);
      assert.ok(player.floorX.visible, `${name}: X missing at step ${i}`);
      if (x === 0 && i === 20) assert.equal(player.groundBelowY, null, "camera probe must stay over the gap");
      if (x === 48) {
        const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(player.floorX.quaternion);
        assert.ok(normal.distanceTo(new THREE.Vector3(0, 14, 4).normalize()) < 1e-5, "bank normal");
      }
      samples.push(player.floorX.position.clone().sub(new THREE.Vector3(0, .05, 0)));
    }
    assert.ok(player.grounded && samples.length > 20, `${name}: missed landing`);
    if (targetY !== null) assert.ok(Math.abs(player.pos.y - targetY) < .001, `${name}: wrong deck`);
    for (const [i, sample] of samples.entries()) {
      const error = sample.distanceTo(player.pos);
      assert.ok(error < .001, `${name}: error ${error} m at step ${i}`);
    }
    assert.equal(player.floorX.visible, false, `${name}: X still visible after contact`);
  }
  launch(0, true, 8);
  for (let i = 0; i < 55; i++) {
    tick();
    assert.equal(player.floorX.visible, false, "short jump must not mark empty space or the launch ledge");
  }
  launch(64, false);
  tick();
  const ahead = player.floorX.position.clone();
  input.moveY = 0;
  tick();
  assert.ok(player.floorX.visible && player.floorX.position.z > ahead.z + 1, "braking must retarget immediately");
  assert.ok(Math.abs(player.floorX.position.z - player.pos.z) < 1e-6, "neutral foot input stops drift");
  player.applyRenderInterpolation(.5);
  assert.ok(Math.abs(player.floorX.position.z - player.pos.z) < 1e-6, "render interpolation dragged the X across the gap");
  player.restoreRenderPose();

  launch(80);
  player.boardOllieAir = true;
  player.floatAir = false;
  player.launchVy = player.vVel = 11;
  for (let i = 0; i < 14; i++) tick();
  const firstTarget = player.floorX.position.clone();
  input.jumpPressed = input.jumpHeld = true;
  tick();
  input.jumpHeld = false;
  input.jumpReleased = true;
  tick();
  assert.equal(player.lastJumpType, "Board Double Jump");
  const secondTarget = player.floorX.position.clone();
  assert.ok(player.floorX.visible && secondTarget.z < firstTarget.z - 1, "second pop must extend the forecast");
  for (let i = 0; i < 100 && !player.grounded; i++) tick();
  secondTarget.y -= .05;
  assert.ok(player.grounded && secondTarget.distanceTo(player.pos) < .001, "double jump missed forecast");

  launch(0);
  tick();
  const lower = course.groundMeshes.find(mesh => Math.abs(mesh.position.z + 23) < .01 && mesh.position.x === 0);
  assert.ok(lower);
  for (const property of ["lethal", "outOfBounds"]) {
    lower.userData[property] = true;
    player.commitRenderStep(course);
    assert.equal(player.floorX.visible, false, property);
    delete lower.userData[property];
  }
  for (const blockers of [course.pitBoxes, course.walls]) {
    blockers.push(new THREE.Box3(new THREE.Vector3(-2, -1, -10), new THREE.Vector3(2, 6, -9)));
    player.commitRenderStep(course);
    assert.equal(player.floorX.visible, false, "blocked flight");
    blockers.pop();
  }
  player.commitRenderStep(course);
  assert.ok(player.floorX.visible, "restored support must be detected");
  course.dispose();
  console.log("Validated landing X against actual board and foot contacts across gaps, decks, a bank and a deep drop.");

  const main = await readFile(`${root}src/main.ts`, "utf8");
  // Check statement order inside the actual fixed-step loop. A character
  // count between calls makes an unrelated comment break this invariant.
  const ast = ts.createSourceFile('main.ts', main, ts.ScriptTarget.Latest, true);
  let fixedLoopChecked = false;
  const inspect = node => {
    if (ts.isWhileStatement(node) && ts.isBlock(node.statement)) {
      const calls = [], statements = [];
      const collect = n => {
        if (ts.isCallExpression(n)) { calls.push(n.expression.getText(ast)); statements.push(n.getText(ast)); }
        if (!ts.isFunctionLike(n)) ts.forEachChild(n, collect);
      };
      node.statement.statements.forEach(collect);
      const update = calls.indexOf('level.update');
      if (update >= 0) {
        const commit = calls.indexOf('player.commitRenderStep');
        assert.ok(commit > update, 'publish the render pose after updating the level');
        assert.ok(calls.indexOf('input.consumeEdges') > commit, 'publish before consuming the tick');
        // The commit takes the level: that is what re-probes the landing X.
        assert.equal(statements[commit], 'player.commitRenderStep(level)');
        fixedLoopChecked = true;
      }
    }
    ts.forEachChild(node, inspect);
  };
  inspect(ast);
  assert.equal(fixedLoopChecked, true, 'fixed simulation loop was not inspected');
  const playerSource = await readFile(`${root}src/player.ts`, "utf8");
  assert.doesNotMatch(
    playerSource,
    /if \(this\.floorX\.visible\) this\.floorX\.position\.add/,
  );

  console.log(
    "Validated post-mover landing-X refresh and sampled gameplay contact on the rising and falling Nightworks lift.",
  );
  level.dispose();
} finally {
  await new Promise((resolve) => setTimeout(resolve, 250));
  await server.close();
  console.warn = originalWarn;
  console.error = originalError;
}

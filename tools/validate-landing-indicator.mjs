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
  const mover = level.movers.find(m => Math.abs(m.axisV.y) > 0.99 && m.amp > 0 && m.speed > 0);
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
    player.respawn(level, true);
    // Reset also poses the lift at the current level clock. Advance that
    // clock once afterwards so the next step actually moves its surface.
    level.update(CONST.fixedStep);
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
        assert.equal(player.floorX.visible, false, `${label}: X must disappear at touchdown`);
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
      player.applyRenderInterpolation(.5);
      assert.ok(player.floorX.visible && Math.abs(player.floorX.position.y - (renderedTop + .05)) < 1e-6,
        `${label}: interpolated X left the rendered lift`);
      player.restoreRenderPose();
      airborneFrames++;
      input.consumeEdges();
    }
    assert.ok(airborneFrames >= 4, `${direction}: insufficient airborne coverage`);
    assert.equal(touchdown, true, `${direction}: never landed on the lift`);
  }

  // A board gap, a high landing with another deck below, a drop that
  // passes under an overhead deck, and a bank. Test both fixed and rendered positions.
  const platform = (x, y, z, length) => ({
    t: "platform", p: [x, y - .5, z], s: [8, 1, length], edgeGrinding: false,
  });
  const id = "landing-flight";
  const course = new Level(scene, { id, name: id, data: {
    v: 1, name: id, spawn: [0, .1, 0], killY: -160,
    components: [
      platform(0, 0, 1, 4), platform(0, 0, -23, 12),
      platform(16, 2, -20, 12), platform(16, -18, -20, 40),
      platform(32, 9, -26, 20), platform(32, -7, -28, 12),
      { t: "ramp", p: [48, -2, -23], w: 8, len: 14, rise: 4, edgeGrinding: false },
      platform(64, -21, -8, 24), platform(80, 0, -20, 40),
      platform(96, 0, -5, 12), { t: "crate", p: [96, 0, -5], kind: "wood" }, { t: "gate", p: [0, 0, -28] },
      platform(112, 1.4, 1, 4), platform(112, 0, -23, 12),
      platform(128, -125, -5, 12), { t: "crumble", p: [128, 1, -5], s: [5, 1, 5] },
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
  const up = new THREE.Vector3(0, 1, 0);
  const bank = new THREE.Vector3(0, 14, 4).normalize();
  // The ramp mesh stores its diagonal length in Float32. Its actual near
  // edge sits a few nanometres inside the authored -16 m boundary.
  const ramp = course.groundMeshes.find(m => m.name === "ramp" && m.position.x === 48);
  ramp.geometry.computeBoundingBox();
  const bankEdge = ramp.localToWorld(ramp.geometry.boundingBox.max.clone()).z;
  let projections = 0;
  const check = (feet, floor, label, normal = up) => {
    const x = player.floorX;
    projections++;
    assert.equal(x.visible, floor !== null, label + " visibility at " + feet.toArray());
    if (floor === null) return;
    const expected = new THREE.Vector3(feet.x, floor + .05, feet.z);
    assert.ok(x.position.distanceTo(expected) < 1e-5,
      label + ": expected " + expected.toArray() + ", got " + x.position.toArray());
    assert.ok(new THREE.Vector3(0, 0, 1).applyQuaternion(x.quaternion).distanceTo(normal) < 1e-5,
      label + " surface angle");
    assert.ok(x.scale.x <= 1.6, label + " oversized X");
  };

  // The oracle uses the authored spans, independently of the player's probes.
  // At the same horizontal point a high or overhead deck can change the result.
  const column = (x, at, label) => {
    const { y, z } = at;
    if (x === 0) check(at, y >= 0 ? 0 : null, label);
    if (x === 16) check(at, z <= -14 && z >= -26 && y >= 2 ? 2 : -18, label);
    if (x === 32) check(at, z <= -22 ? -7 : null, label);
    if (x === 48) check(at, z <= bankEdge ? (-23 - z) * 4 / 14 : null, label, bank);
    if (x === 64) check(at, -21, label);
    if (x === 80) check(at, 0, label);
  };
  for (const [x, name, targetY] of [[0, "16 m gap", 0], [16, "upper deck", 2],
    [32, "underpass", -7], [48, "bank", null], [64, "drop on foot", -21]]) {
    launch(x, x !== 64);
    player.commitRenderStep(course);
    let steps = 0;
    for (; steps < 140; steps++) {
      tick();
      if (player.grounded) break;
      assert.equal(player.state, "air", name);
      if (x === 0 && steps === 20) assert.equal(player.groundBelowY, null, "gap reference leaked into the camera");
      column(x, player.pos, name);
      for (const alpha of [.25, .5, .75]) {
        player.applyRenderInterpolation(alpha);
        column(x, player.group.position, name + " between ticks");
        player.restoreRenderPose();
        column(x, player.pos, name + " restored");
      }
    }
    assert.ok(player.grounded && steps > 20, name + ": missed landing");
    if (targetY !== null) assert.ok(Math.abs(player.pos.y - targetY) < .001, name + ": wrong deck");
    assert.equal(player.floorX.visible, false, name + ": X still visible after contact");
  }

  // A short jump gets the same live reference until the rider falls below it.
  launch(0, true, 8);
  for (let i = 0; i < 75; i++) {
    tick();
    column(0, player.pos, "short jump");
  }
  assert.ok(player.pos.y < 0 && !player.floorX.visible);
  launch(64, false);
  for (const move of [1, 0, -1, 0, 1]) {
    input.moveY = move;
    tick();
    column(64, player.pos, "on-foot reversal");
  }
  launch(80);
  player.boardOllieAir = true;
  player.floatAir = false;
  player.launchVy = player.vVel = 11;
  for (let i = 0; i < 14; i++) tick();
  const beforePop = player.floorX.position.clone();
  input.jumpPressed = input.jumpHeld = true;
  tick();
  input.jumpHeld = false;
  input.jumpReleased = true;
  tick();
  assert.equal(player.lastJumpType, "Board Double Jump");
  column(80, player.pos, "second pop");
  assert.ok(Math.abs(player.floorX.position.z - beforePop.z) < 1, "second jump moved the X ahead");
  for (let i = 0; i < 100 && !player.grounded; i++) tick();
  assert.ok(player.grounded && !player.floorX.visible);

  const place = (x, y, z) => {
    player.pos.set(x, y, z);
    player.commitRenderStep(course);
  };
  launch(0);
  place(0, 2, 0);
  const receiver = course.groundMeshes.find(m => Math.abs(m.position.z + 23) < .01 && m.position.x === 0);
  assert.ok(receiver);
  receiver.userData.lethal = true;
  place(0, 4, -8);
  check(player.pos, 0, "danger ahead cannot change the gap reference");
  for (const property of ["lethal", "outOfBounds"]) {
    receiver.userData[property] = true;
    place(0, 4, -23);
    check(player.pos, null, property);
    delete receiver.userData[property];
  }
  course.pitBoxes.push(new THREE.Box3(new THREE.Vector3(-2, -1, -24), new THREE.Vector3(2, .2, -22)));
  place(0, 4, -23);
  check(player.pos, null, "floor in a pit");
  course.pitBoxes.pop();
  place(0, 4, -23);
  check(player.pos, 0, "restored floor");
  player.snapRenderInterpolation();
  place(0, 4, -8);
  check(player.pos, null, "warp must forget the previous gap height");
  place(32, 8, -25);
  check(player.pos, -7, "deck one metre overhead");
  place(32, 10, -25);
  check(player.pos, 9, "above both decks");

  // The lower landing beyond a void must not change the height of the X
  // until the rider actually crosses its front edge on screen.
  place(112, 2, 0);
  place(112, 4, -16.8);
  check(player.pos, 1.4, "last height over empty space");
  place(112, 4, -17.2);
  for (const alpha of [.25, .75, .25]) {
    player.applyRenderInterpolation(alpha);
    check(player.group.position, alpha < .5 ? 1.4 : 0, "lip after a gap");
    player.restoreRenderPose();
    check(player.pos, 0, "restored landing after a gap");
  }
  place(128, 4, -5);
  check(player.pos, 1, "intact crumble");
  for (const state of ["fall", "gone"]) {
    course.crumbles[0].state = state;
    place(128, 4, -5);
    check(player.pos, -125, state + " exposes a deep floor");
  }
  place(131, 4, -5);
  check(player.pos, -125, "floor beyond the camera probe");
  assert.equal(player.groundBelowY, null, "extended X range changed the camera");

  // The tilted box under a kicker projects past the top at its high end.
  // Its narrow end cap is visible to a downward ray for a fraction of a tick.
  const takeoffY = (29.95 - 23) * 4 / 14;
  place(48, 4, -29.95);
  check(player.pos, takeoffY, "last point on the kicker", bank);
  place(48, 4, -30.15);
  check(player.pos, takeoffY, "past the kicker lip");
  player.applyRenderInterpolation(.5);
  check(player.group.position, takeoffY, "over the kicker end cap");
  player.restoreRenderPose();
  place(48, 4, -30.4);
  check(player.pos, takeoffY, "clear of the kicker");

  // On a height boundary the X must switch planes with the rendered centre,
  // even if the next fixed tick is already on the receiving deck.
  place(16, 5, -13.8);
  place(16, 5, -14.2);
  for (const alpha of [.2, .8, .2]) {
    player.applyRenderInterpolation(alpha);
    column(16, player.group.position, "stepped edge");
    player.restoreRenderPose();
    check(player.pos, 2, "restored upper deck");
  }
  const crate = course.crates.find(c => c.box.min.x > 90);
  assert.ok(crate);
  const lid = crate.box.max.y;
  place(96, 4, -5);
  check(player.pos, lid, "crate lid");
  place(crate.box.max.x + .02, 4, -5);
  assert.equal(player.groundBelowY, lid, "camera should still allow sole overlap");
  check(player.pos, 0, "centre past the lid");
  player.grounded = true;
  player.state = "ride";
  place(crate.box.max.x + .02, lid, -5);
  check(player.pos, null, "still supported by the edge of the crate");
  player.grounded = false;
  player.state = "air";
  for (const flag of ["pending", "nitro"]) {
    crate[flag] = true;
    place(96, 4, -5);
    check(player.pos, flag === "nitro" ? null : 0, flag + " crate");
    crate[flag] = false;
  }
  crate.alive = false;
  place(96, 4, -5);
  check(player.pos, 0, "broken crate");
  course.dispose();
  console.log("Validated", projections, "vertical X samples on fixed and interpolated frames.");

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

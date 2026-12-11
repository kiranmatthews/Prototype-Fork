import assert from "node:assert/strict";
import * as THREE from "three";
import { createServer } from "vite";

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
    // Non-DOM gameplay tests still let presentation owners query their empty
    // semantic subtree (the competition running HUD has no menu card).
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: noop,
    removeEventListener: noop,
    setAttribute: noop,
    removeAttribute: noop,
    appendChild(child) {
      this.children.push(child);
      return child;
    },
    append(...children) {
      this.children.push(...children);
    },
    remove: noop,
  });
  const context = new Proxy(
    {
      canvas: null,
      createImageData: (width, height) => ({
        width,
        height,
        data: new Uint8ClampedArray(width * height * 4),
      }),
      createLinearGradient: () => ({ addColorStop: noop }),
      createPattern: () => ({}),
      createRadialGradient: () => ({ addColorStop: noop }),
      getImageData: (_x, _y, width, height) => ({
        width,
        height,
        data: new Uint8ClampedArray(width * height * 4),
      }),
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
    documentElement: { ...makeElement("html"), hasAttribute: () => false },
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

const inputChannels = [
  "jumpHeld",
  "grindHeld",
  "spinHeld",
  "grabHeld",
  "transferHeld",
  "jumpPressed",
  "jumpReleased",
  "grindPressed",
  "spinPressed",
  "grabPressed",
  "transferPressed",
  "restartPressed",
];

function makeInput() {
  const input = { moveX: 0, moveY: 0 };
  for (const channel of inputChannels) input[channel] = false;
  input.consumeEdges = noop;
  return input;
}

function deathLevelData() {
  return {
    v: 1,
    name: "Campaign death flow fixture",
    secretComboGem: true,
    spawn: [0, 0.05, 0],
    killY: -30,
    components: [
      { t: "platform", p: [0, -0.5, 0], s: [20, 1, 20] },
      { t: "gate", p: [0, 0, -8] },
      { t: "clock", p: [6, 0, 0] },
      { t: "crystal", p: [-6, 1, 0] },
      { t: "comboorb", p: [6, 0, 6] },
      { t: "wumpa", p: [-6, 1, 6] },
    ],
    groups: [],
  };
}

installHeadlessDom();
const server = await createServer({
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
});
const originalWarn = console.warn;
const originalError = console.error;
const expectedAssetLog = (value) =>
  /GLB|skull mask failed|crossbones failed|skateboard trucks|spin model failed/.test(
    String(value ?? ""),
  );
console.warn = (...args) => {
  if (!expectedAssetLog(args[0])) originalWarn(...args);
};
console.error = (...args) => {
  if (!expectedAssetLog(args[0])) originalError(...args);
};

const fixtures = [];
try {
  const { Level } = await server.ssrLoadModule("/src/level.ts");
  const { Player } = await server.ssrLoadModule("/src/player.ts");
  const { CONST } = await server.ssrLoadModule("/src/tuning.ts");

  function createPlayer(options = {}) {
    const scene = new THREE.Scene();
    const data = deathLevelData();
    const level = new Level(scene, {
      id: `death-flow-${fixtures.length}`,
      name: data.name,
      data,
    });
    fixtures.push(level);
    const player = new Player(scene);
    player.respawn(level, true);
    player.rawInput = makeInput();
    player.lives = options.lives ?? 4;
    player.fruit = options.fruit ?? 27;
    player.points = options.points ?? 101;
    player.totalDeaths = options.totalDeaths ?? 0;
    player.bonusMode = options.bonusMode === true;
    player.endlessDeaths = options.endlessDeaths === true;

    const events = [];
    let respawnCalls = 0;
    const respawn = player.respawn.bind(player);
    player.respawn = (...args) => {
      respawnCalls++;
      return respawn(...args);
    };
    player.onDeath = () => events.push("death");
    player.onGameOver = () => events.push("gameover");
    player.onBonusDeath = () => events.push("bonus-return");
    player.onRespawn = () => events.push("respawn");
    return {
      level,
      player,
      events,
      respawnCalls: () => respawnCalls,
    };
  }

  function resolveDeath(fixture) {
    const { player, level } = fixture;
    const input = makeInput();
    const maxSteps = Math.ceil((CONST.respawnDelay + CONST.deathWatchTime) / CONST.fixedStep) + 3;
    for (let step = 0; step < maxSteps; step++) {
      player.step(CONST.fixedStep, input, level);
      if (player.state !== "dead") return step + 1;
    }
    assert.fail("death never resolved after the authored respawn delay");
  }

  const watch = createPlayer({ lives: 2 });
  watch.player.pos.set(0, 5, 0);
  watch.player.vVel = -2;
  watch.player.die();
  assert.equal(watch.player.deathPresentationDelay, 1.5);
  assert.equal(watch.player.respawnTimer, CONST.respawnDelay + 1.5);
  const deathY = watch.player.pos.y;
  for (let i = 0; i < Math.floor(1.5 / CONST.fixedStep); i++)
    watch.player.step(CONST.fixedStep, makeInput(), watch.level);
  assert.equal(watch.player.state, "dead", "respawn cut short the visible death beat");
  assert.equal(watch.respawnCalls(), 0);
  assert.ok(watch.player.pos.y < deathY, "corpse froze instead of falling");
  assert.equal(watch.player.group.visible, true, "corpse was hidden during the watch interval");
  resolveDeath(watch);
  assert.equal(watch.player.deathPresentationDelay, 0);

  const rebound = createPlayer({ lives: 2 });
  rebound.player.pos.set(-0.6, 3, 0);
  rebound.player.axisF.set(1, 0, 0);
  rebound.player.speed = 12;
  rebound.player.walkVelocity.set(0, 0, 0);
  rebound.player.die();
  rebound.level.walls.push(new THREE.Box3(new THREE.Vector3(0, -10, -2), new THREE.Vector3(0.2, 10, 2)));
  for (let i = 0; i < 5; i++) rebound.player.step(CONST.fixedStep, makeInput(), rebound.level);
  assert.ok(rebound.player.axisF.x < 0, "dead body did not rebound from the pit wall");
  assert.ok(rebound.player.speed > 0, "wall contact erased corpse momentum");
  assert.equal(rebound.player.lives, 1, "corpse contact charged another life");

  // Zero is the final playable campaign life. A death from one spends it and
  // still respawns; only the following death, begun at zero, latches Game Over.
  const boundary = createPlayer({ lives: 1 });
  boundary.player.die();
  assert.equal(boundary.player.lives, 0, "one-life death did not reach zero");
  assert.deepEqual(boundary.events, ["death"]);
  resolveDeath(boundary);
  assert.equal(boundary.player.state, "ride");
  assert.equal(boundary.respawnCalls(), 1);
  assert.deepEqual(boundary.events, ["death", "respawn"]);

  boundary.player.die();
  assert.equal(boundary.player.lives, 0, "zero-life death made lives negative");
  resolveDeath(boundary);
  assert.equal(boundary.player.state, "gameover");
  assert.equal(boundary.respawnCalls(), 1, "death begun at zero respawned");
  assert.deepEqual(boundary.events, [
    "death",
    "respawn",
    "death",
    "gameover",
  ]);

  // With a life remaining, the same timer resolves to the checkpoint path and
  // must never invoke either terminal callback.
  const surviving = createPlayer({ lives: 2 });
  surviving.player.die();
  assert.equal(surviving.player.lives, 1);
  resolveDeath(surviving);
  assert.equal(surviving.player.state, "ride");
  assert.equal(surviving.respawnCalls(), 1);
  assert.deepEqual(surviving.events, ["death", "respawn"]);

  // An already-earned wumpa may finish its HUD flight during the death delay.
  // It can roll 99 fruit into a life, but it must not change the terminal
  // outcome latched when this death began at zero lives.
  const flyingBoundary = createPlayer({ lives: 0, fruit: 99 });
  const flyingFruit = flyingBoundary.player.fruits[0];
  flyingFruit.phase = "fly";
  flyingFruit.t = 2.01; // updateFruit settles timed-out flights this step
  flyingFruit.sx = 0.5;
  flyingFruit.sy = 0.5;
  const fruitRevision = flyingBoundary.player.fruitCollectionRevision;
  flyingBoundary.player.die();
  assert.equal(flyingBoundary.player.lives, 0, "zero-life impact went negative");
  flyingBoundary.player.step(
    CONST.fixedStep,
    makeInput(),
    flyingBoundary.level,
  );
  assert.equal(flyingFruit.phase, "off", "in-flight fruit did not reach the HUD");
  assert.equal(
    flyingBoundary.player.fruitCollectionRevision,
    fruitRevision + 1,
    "settled flight did not credit its earned fruit",
  );
  resolveDeath(flyingBoundary);
  assert.equal(flyingBoundary.player.state, "gameover");
  assert.deepEqual(flyingBoundary.events, ["death", "gameover"]);
  assert.equal(
    flyingBoundary.respawnCalls(),
    0,
    "late wumpa life overrode the Game Over outcome latched at impact",
  );

  // Bonus stages own a temporary zero-life purse. Death is free and resolves
  // through the parent-return callback before the standard zero-life branch.
  const bonus = createPlayer({ lives: 0, bonusMode: true, fruit: 8 });
  bonus.player.die();
  assert.equal(bonus.player.lives, 0, "bonus death changed its temporary life purse");
  assert.equal(bonus.player.fruit, 8, "bonus death mutated rewards before parent return");
  resolveDeath(bonus);
  assert.equal(bonus.player.state, "gameover");
  assert.deepEqual(bonus.events, ["death", "bonus-return"]);
  assert.equal(bonus.respawnCalls(), 0, "bonus death locally respawned instead of returning parent");

  // Endless mode keeps its score/death penalty and ordinary respawn contract;
  // the campaign lives/game-over branch must remain completely bypassed.
  const endless = createPlayer({
    lives: 0,
    endlessDeaths: true,
    fruit: 63,
    points: 101,
    totalDeaths: 7,
  });
  endless.player.die();
  assert.equal(endless.player.lives, 0, "endless death changed campaign lives");
  assert.equal(endless.player.totalDeaths, 8);
  assert.equal(endless.player.points, 51, "endless death penalty changed");
  resolveDeath(endless);
  assert.equal(endless.player.state, "ride");
  assert.equal(endless.player.fruit, 63, "Modern respawn lost fruit progress toward death recovery");
  assert.equal(endless.respawnCalls(), 1);
  assert.deepEqual(endless.events, ["death", "respawn"]);

  // Trial eligibility belongs to the playthrough, independently of inventory
  // (which may already contain rewards earned in an earlier level).
  function clockState(fixture, available) {
    assert.equal(fixture.level.clockLocked, !available);
    assert.equal(fixture.level.clockPickup.group.visible, available);
  }
  function touchClock(fixture) {
    const { player, level } = fixture;
    level.clockPickup.box.getCenter(player.pos);
    player.pos.y = .05;
    player.prevPos.copy(player.pos);
    player.speed = player.vVel = 0;
    player.step(CONST.fixedStep, makeInput(), level);
  }
  const eligibility = createPlayer({ fruit: 99 });
  clockState(eligibility, true);
  eligibility.player.die();
  clockState(eligibility, false); // immediate: before the death fade or respawn
  resolveDeath(eligibility);
  clockState(eligibility, false);
  eligibility.level.setRunModesEnabled(false);
  eligibility.level.setRunModesEnabled(true);
  clockState(eligibility, false);
  touchClock(eligibility);
  assert.equal(eligibility.player.ttActive, false, "hidden clock still started a trial");

  for (const reward of ["world milk", "loose milk", "mask", "life", "crystal", "box gem", "combo orb"]) {
    const { player, level } = eligibility;
    player.respawn(level, true, true);
    clockState(eligibility, true);
    const fruit = player.fruit;
    if (reward === "world milk") {
      player.pos.set(-6, .05, 6);
      player.prevPos.copy(player.pos);
      player.step(CONST.fixedStep, makeInput(), level);
      assert.equal(level.pickups[0].alive, false);
      assert.ok(player.fruits.some(f => f.phase === "fly"));
      assert.equal(player.fruit, fruit, "fixture must catch pickup before HUD credit");
    } else if (reward === "loose milk") {
      player.spawnFruit(new THREE.Box3(new THREE.Vector3(-.1, .8, -.1), new THREE.Vector3(.1, 1, .1)), 1);
      clockState(eligibility, true); // a dropped reward is not yet collected
      player.step(CONST.fixedStep, makeInput(), level);
      assert.ok(player.fruits.some(f => f.phase === "fly"));
      assert.equal(player.fruit, fruit);
    } else if (reward === "mask") player.gainMask();
    else if (reward === "life") player.gainLife();
    else if (reward === "crystal") level.collectCrystal();
    else if (reward === "box gem") { level.awardGem(player.pos); level.collectGem(); }
    else level.collectComboOrb();
    assert.equal(level.clockLocked, true, reward);
    clockState(eligibility, false);
    level.setRunModesEnabled(false);
    level.setRunModesEnabled(true);
    level.collectClock();
    assert.equal(level.clockPickup.collected, false, `${reward} allowed direct clock collection`);
    touchClock(eligibility);
    assert.equal(player.ttActive, false, `${reward} allowed clock collision`);
    player.respawn(level);
    clockState(eligibility, false);
  }

  for (const mode of ["trial", "combo"]) {
    const { player, level } = eligibility;
    player.respawn(level, true, true);
    if (mode === "trial") {
      touchClock(eligibility);
      assert.equal(player.ttActive, true, "fresh clock cannot start a trial");
    } else {
      level.collectComboOrb(); level.setComboRun(true); player.comboRun = true;
    }
    player.die();
    resolveDeath(eligibility);
    clockState(eligibility, mode === "trial"); // trials restore the clock; combo retries keep the lock
    assert.equal(player.ttActive, false);
    player.respawn(level, true, true); // same fresh-run path as pause Restart
    clockState(eligibility, true);
  }
  // Repeated failed trials always offer another attempt, including at zero
  // reserve lives and after taking a mask during the trial.
  for (const endlessDeaths of [false, true]) {
    const retry = createPlayer({ lives: 0, fruit: 58, endlessDeaths });
    for (let attempt = 0; attempt < 3; attempt++) {
      clockState(retry, true);
      touchClock(retry);
      assert.equal(retry.player.ttActive, true);
      retry.player.gainMask();
      retry.player.die();
      resolveDeath(retry);
      clockState(retry, true);
      assert.equal(retry.player.state, "ride");
      assert.equal(retry.player.ttActive, false);
      assert.equal(retry.level.timeTrial, false);
      assert.equal(retry.player.lives, 0);
      assert.equal(retry.player.fruit, 58);
      retry.level.setRunModesEnabled(false);
      retry.level.setRunModesEnabled(true);
      clockState(retry, true);
    }
    retry.player.die(); // a subsequent ordinary death still disqualifies the run
    clockState(retry, false);
  }

  // A second rider shares the same lock; a fresh level has its own eligibility.
  const partner = new Player(new THREE.Scene());
  partner.respawn(eligibility.level);
  partner.gainMask();
  clockState(eligibility, false);
  const fresh = createPlayer();
  eligibility.player.respawn(fresh.level, true, true);
  eligibility.player.gainLife();
  clockState(fresh, false);
  fresh.player.respawn(fresh.level, true, true);
  clockState(fresh, true);

  console.log(
    "Validated death/game-over/bonus flow and trial-clock lockout for deaths, seven pickup types, shared riders, mode toggles, repeatable time-trial retries, combo lockout and fresh restarts.",
  );
} finally {
  await new Promise((resolve) => setTimeout(resolve, 250));
  console.warn = originalWarn;
  console.error = originalError;
  for (const level of fixtures) level.dispose();
  await server.close();
}

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { createServer } from 'vite';

const noop = () => {};
const storage = new Map();
globalThis.localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) };
const context = new Proxy({
  createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
  getImageData: (_x, _y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
  createLinearGradient: () => ({ addColorStop: noop }),
  createRadialGradient: () => ({ addColorStop: noop }),
  createPattern: () => ({}), measureText: text => ({ width: String(text).length * 8 }),
}, { get: (target, key) => key in target ? target[key] : noop });
const element = () => ({
  style: {}, classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
  addEventListener: noop, removeEventListener: noop, setAttribute: noop,
  append: noop, appendChild: child => child, remove: noop, getContext: () => context,
});
globalThis.document = { body: element(), fonts: null, createElement: element, createElementNS: element };
globalThis.window = { location: { search: '?lite', href: 'http://headless.invalid/?lite' }, addEventListener: noop, removeEventListener: noop, devicePixelRatio: 1 };
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent: 'headless', getGamepads: () => [] } });
globalThis.Image = class {
  addEventListener(type, callback) { if (type === 'error') queueMicrotask(callback); }
  removeEventListener() {}
  set src(_value) { queueMicrotask(() => this.onerror?.(new Error('headless image'))); }
};
const NativeRequest = globalThis.Request;
globalThis.Request = class extends NativeRequest {
  constructor(input, init) { super(typeof input === 'string' && input.startsWith('/') ? `http://headless.invalid${input}` : input, init); }
};
// Load both real stone meshes locally. Only the browser's JPEG decoding is stubbed.
const nativeFetch = globalThis.fetch;
globalThis.self = globalThis;
globalThis.ProgressEvent ??= class { constructor(type, data) { this.type = type; Object.assign(this, data); } };
globalThis.createImageBitmap = async () => ({ width: 1024, height: 1024, close: noop });
globalThis.fetch = async request => {
  const url = String(request?.url ?? request);
  if (url.startsWith('blob:')) return nativeFetch(request);
  const stone = url.match(/\/props\/bonus-platform\/(question-masonry|stone-circle)\.glb$/);
  if (stone) return new Response(await readFile(new URL(`../public/props/bonus-platform/${stone[1]}.glb`, import.meta.url)));
  return new Response('', { status: 404 });
};
const originalWarn = console.warn, originalError = console.error;
const assetLog = value => !String(value).startsWith('[bonus]') && /GLB|skateboard trucks|spin model failed/.test(String(value ?? ''));
console.warn = (...args) => { if (!assetLog(args[0])) originalWarn(...args); };
console.error = (...args) => { if (!assetLog(args[0])) originalError(...args); };

const server = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true, watch: null, hmr: false } });


try {
  const { Level, findLevel } = await server.ssrLoadModule('/src/level.ts');
  const { CUSTARD_BONUS_LEVEL: data } = await server.ssrLoadModule('/src/levels/custard-bonus.ts');
  const parentLevel = new Level(new THREE.Scene(), { id:'jungle', name:'Trial bonus sentinel', data:{
    v:1, name:'Trial bonus sentinel', spawn:[0,.1,0], killY:-20,
    components:[{t:'platform',p:[0,-.5,-40],s:[40,1,120]},{t:'gate',p:[0,.5,-80]}],
  }});
  try {
    const platform = parentLevel.bonusPlatform;
    assert.ok(platform, 'fixture did not place a bonus entrance');
    const artwork = async () => {
      for (let i = 0; i < 200 && !parentLevel.bonusPlatformDiagnostics.modelReady; i++)
        await new Promise(resolve => setTimeout(resolve, 10));
      assert.ok(parentLevel.bonusPlatformDiagnostics.modelReady, 'bonus stone model failed to load');
      const meshes = platform.group.children.filter(o => o.isMesh && o.visible && o !== platform.ground);
      assert.equal(meshes.length, 1, 'expected one visible bonus stone');
      return meshes[0];
    };
    const { geometry: marked, material: { map: question } } = await artwork();
    assert.match(question.name, /question-masonry/);
    const trigger = platform.box.getCenter(new THREE.Vector3()), ground = [...parentLevel.groundMeshes];
    assert.equal(parentLevel.bonusPlatformAt(trigger), true);
    assert.equal(parentLevel.bonusPlatformAt(new THREE.Vector3(trigger.x,trigger.y-1,trigger.z)),false,'running underneath the raised deck must not trigger entry');
    const standing={enabled:true,grounded:true,jump:false,rising:false};
    assert.equal(parentLevel.consumeBonusLanding(trigger,standing),true,'walk onto the deck to enter');
    assert.equal(parentLevel.consumeBonusLanding(trigger,standing),false,'standing on the deck must not repeat entry');
    assert.equal(parentLevel.consumeBonusLanding(trigger,{...standing,grounded:false,rising:true}),false);
    assert.equal(parentLevel.consumeBonusLanding(trigger,standing),true,'touching down on the deck should enter');
    assert.equal(parentLevel.consumeBonusLanding(trigger,{...standing,grounded:false,jump:true,rising:true}),false);
    assert.equal(parentLevel.consumeBonusLanding(trigger,standing),true,'a deliberate jump landing on top should enter');
    assert.equal(parentLevel.consumeBonusLanding(trigger,standing),false,'one jump must only enter once');
    parentLevel.consumeBonusLanding(trigger,{...standing,grounded:false,jump:true,rising:true});
    parentLevel.consumeBonusLanding(trigger.clone().add(new THREE.Vector3(5,0,0)),standing);
    assert.equal(parentLevel.consumeBonusLanding(trigger,standing),true,'a missed jump must not block a later walk-on');
    const previous=new THREE.Vector3(trigger.x+3,trigger.y-1.05,trigger.z),contact=previous.clone().add(new THREE.Vector3(-2,0,0)),normal=new THREE.Vector3();
    assert.equal(parentLevel.resolveBonusPlatformContact(previous,contact,new THREE.Vector3(.3,1,.3),normal),true,'stone sides should block a running approach');
    assert.ok(contact.x-trigger.x>=1.9);
    assert.equal(parentLevel.resolveBonusPlatformContact(previous,trigger.clone(),new THREE.Vector3(.3,1,.3),normal),false,'jumped feet above the top must clear the sides');
    parentLevel.setTimeTrial(true); parentLevel.setTimeTrial(true);
    assert.equal(parentLevel.bonusPlatformAt(trigger), false, 'trial still accepts bonus entry');
    assert.equal(platform.group.visible, false, 'trial still advertises the bonus');
    assert.equal(parentLevel.groundMeshes.includes(platform.ground), false, 'disabled bonus left invisible collision');
    parentLevel.reset(true);
    assert.equal(parentLevel.bonusPlatformAt(trigger), false, 'trial reset reenabled the bonus');
    parentLevel.setBonusPlatformLocked(true);
    parentLevel.setTimeTrial(false); parentLevel.setTimeTrial(false);
    const spent = await artwork();
    assert.notEqual(spent.geometry, marked, 'the gold question mark is built into the open mesh');
    assert.match(spent.material.map.name, /stone-circle/);
    assert.equal(platform.group.visible, true);
    assert.deepEqual(parentLevel.groundMeshes, ground, 'mode changes lost/reordered/duplicated ground');
    assert.equal(parentLevel.bonusPlatformAt(trigger), false, 'mode change cleared the completed-bonus lock');
    parentLevel.setBonusPlatformLocked(false);
    const fresh = await artwork();
    assert.equal(fresh.geometry, marked, 'a fresh run needs its question mark back');
    assert.equal(fresh.material.map, question);
    assert.equal(parentLevel.bonusPlatformAt(trigger), true);
  } finally { parentLevel.dispose(); }
  const { Player } = await server.ssrLoadModule('/src/player.ts');
  const { BonusPayout } = await server.ssrLoadModule('/src/bonusPayout.ts');
  const { mergeCompletedBonusInventory } = await server.ssrLoadModule('/src/campaign.ts');
  assert.equal(findLevel('bonus-custard-creek').data, data);
  assert.equal(data.hudMode, 'bonus');
  assert.equal(data.components.filter(c => c.t === 'gate').length, 1);
  assert.ok(data.components.some(c => c.t === 'zone' && c.dir === 'E'));
  assert.ok(data.components.every(c => !['mover', 'rail', 'crusher', 'enemy', 'crumble'].includes(c.t)));
  assert.ok(data.components.every(c => !['nitro', 'tnt'].includes(c.kind)));
  const level = new Level(new THREE.Scene(), { id: 'bonus-custard-creek', name: data.name, data });
  assert.equal(level.totalCrates, 27);
  const supports = level.groundMeshes.filter(mesh => !mesh.userData.finishPad);
  for (const crate of data.components.filter(c => c.t === 'crate' && c.kind !== 'life')) {
    const ray = new THREE.Raycaster(new THREE.Vector3(crate.p[0], crate.p[1] + 0.1, 0), new THREE.Vector3(0, -1, 0), 0, 4);
    assert.ok(ray.intersectObjects(supports, false).length, 'a reward depends on a destructible bridge');
  }
  const player = new Player(level.scene);
  player.respawn(level, true);
  for (const hard of [false, true]) {
    assert.ok(level.discardedBoards.spawn(player.boardG));
    assert.equal(level.discardedBoards.diagnostics.active, 1);
    player.respawn(level, hard, true);
    assert.equal(level.discardedBoards.diagnostics.active, 0, 'respawn retained an awake discard');
    assert.equal(level.discardedBoards.root.children.length, 0, 'respawn retained board art');
  }
  player.shadowGroundY = 900;
  const spawnBefore = player.pos.toArray();
  player.prepareStartPresentation(level);
  assert.equal(player.groundBelowY, 0, 'bonus first-frame camera retained the parent floor');
  assert.deepEqual(player.pos.toArray(), spawnBefore, 'camera preparation changed physics');
  player.uberTimer = 4; player.totalDeaths = 3;
  const state = player.captureRunState();
  assert.equal(state.uberTimer, 4);
  // Returning must not rewind the live timer to the parent snapshot.
  for (const uberTimer of [0, 2]) {
    player.totalDeaths = 0; player.uberTimer = uberTimer;
    player.resumeSuspendedLevel(level, level.spawnPos, state);
    assert.equal(player.uberTimer, uberTimer, 'bonus return restored stale invincibility');
    assert.equal(player.totalDeaths, 3, 'bonus return lost parent deaths');
  }
  const unprotectedParent = { ...state, uberTimer: 0 };
  player.uberTimer = 5;
  player.resumeSuspendedLevel(level, level.spawnPos, unprotectedParent);
  assert.equal(player.uberTimer, 5, 'settling erased earned invincibility');
  const inventoryBeforeFlight = [player.fruit, player.lives, player.points, player.fruitCollectionRevision];
  player.showBonusFruitPayout(5);
  assert.equal(player.fruits.filter(f => f.payoutFlight).length, 5);
  player.bankFlyingFruit();
  assert.deepEqual([player.fruit, player.lives, player.points, player.fruitCollectionRevision], inventoryBeforeFlight, 'cosmetic payout credited inventory twice');
  assert.equal(player.fruits.filter(f => f.payoutFlight).length, 0);
  player.showBonusFruitPayout(5);
  player.updateFruit(BonusPayout.flightDuration);
  assert.equal(player.fruits.filter(f => f.payoutFlight).length, 0, 'payout flights did not arrive');
  assert.deepEqual([player.fruit, player.lives, player.points, player.fruitCollectionRevision], inventoryBeforeFlight, 'arriving payout fruit credited inventory twice');
  const input = patch => Object.assign({ moveX: 0, moveY: 0, lookX: 0, lookY: 0, jumpHeld: false, jumpPressed: false, jumpReleased: false, spinHeld: false, spinPressed: false, grindHeld: false, grindPressed: false, grabHeld: false, grabPressed: false, transferHeld: false, transferPressed: false, restartPressed: false, consumeEdges: noop }, patch);
  for (const [x, y, landingX] of [[0.25, 0.04, 4.6], [18.7, 0.39, 22.6]]) {
    player.respawn(level, true);
    for (const crate of level.crates) { crate.alive = false; crate.mesh.visible = false; }
    player.pos.set(x, y, 0); player.settle(level);
    let airborne = false, landed = false;
    for (let frame = 0; frame < 180; frame++) {
      player.step(1 / 60, input({ moveX: 1, jumpPressed: frame === 0, jumpHeld: frame < 7, jumpReleased: frame === 7 }), level);
      level.update(1 / 60);
      airborne ||= !player.grounded;
      if (airborne && player.grounded && player.pos.x >= landingX) { landed = true; break; }
      if (player.state === 'dead') break;
    }
    assert.ok(landed, `ordinary short jump cannot cross easy gap from ${x}: ${player.pos.toArray()}, ${player.state}`);
  }
  level.dispose();
  const parent = { lives: 4, fruit: 90 }, bonus = { lives: 1, fruit: 25 };
  const actual = mergeCompletedBonusInventory(parent, bonus);
  assert.deepEqual(actual, { lives: 6, fruit: 15 });
  const payout = new BonusPayout(bonus.lives, bonus.fruit);
  assert.deepEqual(payout.update(actual, 0), parent, 'revealed totals did not begin at parent inventory');
  const middle = payout.update(actual, 1.4);
  assert.ok(middle.fruit !== 90 && middle.fruit !== 15);
  assert.equal(middle.lives, 5, '100-fruit rollover is not visible during payout');
  assert.deepEqual(payout.update(actual, 10), actual);
  assert.equal(payout.complete, true);
  const modernPayout = new BonusPayout(1, 25, 2);
  modernPayout.update({ lives: 4, fruit: 15 }, 0.2);
  assert.ok(modernPayout.fruitLaunched > 0);
  assert.equal(modernPayout.fruitPaid, 0, 'fruit counted before arriving');
  assert.equal(modernPayout.displayDeaths(1), 3);
  modernPayout.update({ lives: 4, fruit: 15 }, 1.2);
  assert.equal(modernPayout.displayDeaths(1), 2);
  modernPayout.update({ lives: 4, fruit: 15 }, 10);
  assert.equal(modernPayout.displayDeaths(1), 1);
  assert.equal(modernPayout.lifeAwardsShown, 2);
  assert.equal(modernPayout.fruitPaid, 25);
  const concurrent = new BonusPayout(1, 25);
  assert.deepEqual(concurrent.update({ lives: 5, fruit: 17 }, 0), { lives: 3, fruit: 92 }, 'live pickup/life loss was overwritten by payout');
  const main = await readFile(new URL('../src/main.ts', import.meta.url), 'utf8');
  for (const [name, next] of [['presentCampaignResults', 'showCampaignResults'], ['enterBonusRound', 'returnFromBonus'], ['returnFromBonus', 'checkCampaignEntrances']]) {
    const functionBody = main.slice(main.indexOf('function ' + name + '('), main.indexOf('function ' + next + '('));
    assert.match(functionBody, /vortex: false/, name + ' still has a loading vortex');
  }
  assert.match(main, /startBonusDeparture\('exit'/);
  assert.doesNotMatch(main, /startBonusPayout\(bonusLives/, 'parent gameplay must not pay a second time');
  const ui = await readFile(new URL('../src/ui.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(ui, /BONUS BANKED|bonusPayoutAnnounced/);
  console.log('PASS Willowmill Cache: terrace reward support, 2 real-Player short jumps, invincibility carry, visible rollover-safe payout and black-only routing');
} finally {
  await server.close();
  console.warn = originalWarn; console.error = originalError;
}

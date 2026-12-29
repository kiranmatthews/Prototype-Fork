// Lava he can be caught by from below (a lethal mesh with `burns`): it burns him at the moment its surface passes his feet, wherever a cue
// carries it and whatever he holds on to; a sheet that is out of sight burns nobody, and water in the same place still drowns him. Small rooms in the real player and level code.
// Usage: node tools/test-rising-lava.mjs
import assert from 'node:assert/strict';
import { withGame } from './guptus-eruptus-greybox/game.mjs';

const deck = { t: 'platform', p: [0, -.5, 0], s: [30, 1, 30], tex: 'solid', color: '#8a8f99' }, quad = { vertices: [-12, 0, 12, 12, 0, 12, 12, 0, -12, -12, 0, -12], indices: [0, 1, 2, 0, 2, 3], tex: 'solid', solid: false, lethal: true };
const zone = [0, 3, 0, 20, 10, 20], lava = more => ({ t: 'mesh', nm: 'Lava', p: [0, 4, 0], ...quad, color: '#000000', emissive: '#e8430c', burns: true, castShadow: false, ...more });
const room = parts => ({ v: 1, name: 'Lava bench', spawn: [0, .1, 0], killY: -60, startWarpPad: false, components: [deck, ...parts, { t: 'camnode', p: [0, 0, 14], radius: 0 }, { t: 'camnode', p: [0, 0, -14], radius: 0 }, { t: 'gate', p: [0, 0, -13], yaw: 0 }] });
/** Stands still for `seconds`, or does what `start` and `drive` say: the moment of his death, how high the surface stood then, and what killed him. */
const stand = async (parts, seconds = 8, { at, start, drive } = {}) => {
  let out = null;
  await withGame(room(parts), ({ level, player: p, CONST, THREE }) => {
    p.competitionMode = p.endlessDeaths = false; p.respawn(level, true); p.lives = 9; if (at) p.resetPosition(level, new THREE.Vector3(...at), new THREE.Vector3(0, 0, -1), true); start?.(p); const die = p.die; let cause = null; p.die = function (c = 'contact', ...rest) { cause ??= c; return die.call(this, c, ...rest); };
    const input = () => ({ moveX: 0, moveY: 0, lookX: 0, lookY: 0, jumpHeld: false, jumpPressed: false, jumpReleased: false, spinHeld: false, spinPressed: false, grindHeld: false, grindPressed: false, grabHeld: false, grabPressed: false, grabReleased: false, restartPressed: false, pausePressed: false, consume() {} });
    let feet = 0; for (let i = 0; i < seconds * 60 && !cause; i++) { feet = p.pos.y; const held = p.state; p.step(CONST.fixedStep, { ...input(), ...drive?.(i, p) }, level); level.update(CONST.fixedStep); out = { t: i / 60, held, cause, feet, surface: level.lethalWaterSurfaceAt(p.pos.x, p.pos.z), drowning: p.waterDeathSurface !== null, state: p.state }; }
    out.cause = cause; out.drowning = p.waterDeathSurface !== null;
    if (cause) { for (let i = 0; i < 400 && p.state === 'dead'; i++) { p.step(CONST.fixedStep, input(), level); level.update(CONST.fixedStep); } out.back = `${p.state}${p.ropeObj ? ', still on the rope' : ''}`; }
  }); return out;
};

const rising = await stand([lava({ cue: { by: 'runner', zone, delay: .5, from: { move: [0, -14, 0] }, seconds: 7, ease: 'linear' } })]);
assert.equal(rising.cause, 'contact'); assert.equal(rising.drowning, false); // from 10 m under the floor at 2 m/s: 5 s and a little
assert.ok(rising.t > 5.4 && rising.t < 5.8, `the sheet reached him after ${rising.t.toFixed(2)} s`); assert.ok(rising.surface - rising.feet > .1 && rising.surface - rising.feet < .25, `${(rising.surface - rising.feet).toFixed(2)} m over his feet`);
const swung = await stand([lava({ p: [0, .4, 0], cue: { by: 'runner', zone, delay: .5, from: { turn: 120, axis: [0, 1, 0], pivot: [60, 0, 0], move: [0, -9, 0] }, seconds: 3, ease: 'linear' } })]);
assert.equal(swung.cause, 'contact'); assert.ok(swung.t > 2.5 && swung.t < 3.7, `the front came round after ${swung.t.toFixed(2)} s`);
const water = await stand([{ t: 'mesh', nm: 'Water', p: [0, 1, 0], ...quad, color: '#6fb3cf', materialStyle: 'water' }], 1);
assert.equal(water.cause, 'water'); assert.equal(water.drowning, true);
const low = await stand([lava({ p: [0, -3, 0] })], 1); assert.equal(low.cause, null); assert.notEqual(low.state, 'dead');

// Hanging, climbing and swimming go their own ways through a step of play, and it burns him there as well.
const rise = lava({ p: [0, 9, 0], cue: { by: 'runner', zone, delay: 1.5, from: { move: [0, -14, 0] }, seconds: 3, ease: 'linear' } }), hang = (x, y, z, vy) => p => { p.pos.set(x, y, z); p.state = 'air'; p.grounded = false; p.vVel = vy; p.freeSkate = false; };
const holds = {
  rope: [[{ t: 'ropeswing', p: [0, 8, 0], len: 6, amp: .1, speed: 1 }], { start: hang(0, 2.2, .3, 0) }],
  rope_ladder: [[{ t: 'ladder', p: [0, 9, -3], len: 9, yaw: 0 }, { t: 'platform', p: [0, 4.4, -6.2], s: [6, 9.2, 6], tex: 'solid' }], { drive: (i, p) => ({ moveY: p.pos.y < 2.5 ? 1 : 0 }) }],
  hang: [[{ t: 'platform', p: [0, 5.7, -6], s: [6, .6, 6], tex: 'solid' }], { start: hang(0, 4.1, -2.7, -2), drive: (i, p) => ({ moveY: i < 12 && p.state !== 'hang' ? 1 : 0 }) }],
  swim: [[{ t: 'mesh', nm: 'Pool', p: [0, 3.5, 0], ...quad, lethal: undefined, color: '#6fb3cf', materialStyle: 'water', swimDepth: 6 }], { start: p => p.pos.set(0, 2.2, 0) }],
};
for (const [state, [parts, how]] of Object.entries(holds)) {
  const held = await stand([rise, ...parts], 9, how); assert.equal(held.cause, 'contact', `${state}: he burns`); assert.equal(held.held, state.split('_')[0], `${state}: he was ${held.held}`);
  assert.ok(held.surface - held.feet > .1 && held.surface - held.feet < .3, `${state}: ${(held.surface - held.feet).toFixed(2)} m over his feet`); assert.equal(held.back, 'ride', `${state}: he comes back ${held.back}`);
}
// Before a `hidden` cue, once it is `gone` and after it has `burst` there is nothing over him. One that turns burns wherever it comes by.
const far = [0, 3, -25, 10, 10, 2], side = [20, 3, 0, 6, 10, 6], walk = { at: [14, .02, 0], drive: i => i > 90 ? { moveX: -1 } : {} }, near = [14, 3, 0, 6, 10, 6];
const waits = hidden => stand([lava({ p: [0, -3, 0], cue: { by: 'runner', zone: far, ...(hidden ? { hidden } : {}), from: { move: [0, 6, 0] }, seconds: 1 } })], 1.5);
assert.equal((await waits(true)).cause, null); assert.equal((await waits(false)).cause, 'contact');
for (const cue of [{ gone: true, to: { move: [0, -2, 0] }, seconds: 1 }, { burst: 6 }]) assert.equal((await stand([lava({ cue: { by: 'runner', zone: near, ...cue } })], 5, walk)).cause, null);
const bar = await stand([lava({ p: [0, 1, 0], vertices: [-12, 0, 2, 12, 0, 2, 12, 0, -2, -12, 0, -2], turning: { axis: [0, 1, 0], speed: 60 } })], 4, { at: [0, .02, 8] }); assert.equal(bar.cause, 'contact'); assert.ok(bar.t > 1 && bar.t < 1.6, `the bar came by after ${bar.t.toFixed(2)} s`);
// A skip back to a checkpoint below the lava puts the lava back as it was when he took that one.
await withGame(room([lava({ p: [0, 4, 0], cue: { by: 'runner', zone: [0, 3, 0, 4, 10, 4], from: { move: [0, -14, 0] }, seconds: 1 } }), { t: 'checkpoint', p: [-8, 0, 8] }, { t: 'platform', p: [8, 5.5, -8], s: [5, 1, 5], tex: 'solid' }, { t: 'checkpoint', p: [8, 6, -8] }]), ({ level, player: p, CONST, THREE }) => {
  p.competitionMode = p.endlessDeaths = false; p.respawn(level, true); p.lives = 9; const [low, high] = level.checkpoints, blank = { moveX: 0, moveY: 0, consume() {} }, go = (n, more) => { for (let i = 0; i < n; i++) { p.step(CONST.fixedStep, { ...blank, ...(i ? {} : more) }, level); level.update(CONST.fixedStep); } }, to = at => p.resetPosition(level, new THREE.Vector3(...at), new THREE.Vector3(0, 0, -1), true);
  to(low.spawnPos.toArray()); level.activateCheckpoint(low, 0); go(5); to([0, .05, 0]); go(3); to(high.spawnPos.toArray()); level.activateCheckpoint(high, 0); go(90); assert.ok(level.lethalWaterSurfaceAt(-8, 8) > 3.9);
  go(120, { warpBackPressed: true }); assert.equal(p.state, 'ride'); assert.equal(p.lives, 9); assert.ok(p.pos.distanceTo(low.spawnPos) < 1); assert.ok((level.lethalWaterSurfaceAt(-8, 8) ?? -99) < 0); assert.equal(level.activeCheckpoint, high);
});

await withGame(room([]), ({ game }) => { const check = parts => game.level.normalizeCustomLevelData(structuredClone(room(parts))) !== null; assert.ok(check([lava()])); assert.ok(!check([lava({ lethal: undefined })])); assert.ok(!check([lava({ solid: true })])); assert.ok(!check([lava({ burns: undefined })])); });
console.log(`Rising lava: burnt at ${rising.t.toFixed(2)} s with the surface ${(rising.surface - rising.feet).toFixed(2)} m over his feet, by a front swung round to him at ${swung.t.toFixed(2)} s, on a rope, a ladder, a ledge and in a pool; a sheet out of sight burns nobody; water still drowns him.`);

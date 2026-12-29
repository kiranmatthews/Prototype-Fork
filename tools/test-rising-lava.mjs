// Lava he can be caught by from below (a lethal mesh with `burns`): it burns him at the moment its surface passes his feet, wherever a cue
// carries it, and water in the same place still drowns him. Four small rooms in the real player and level code.
// Usage: node tools/test-rising-lava.mjs
import assert from 'node:assert/strict';
import { withGame } from './guptus-eruptus-greybox/game.mjs';

const deck = { t: 'platform', p: [0, -.5, 0], s: [30, 1, 30], tex: 'solid', color: '#8a8f99' }, quad = { vertices: [-12, 0, 12, 12, 0, 12, 12, 0, -12, -12, 0, -12], indices: [0, 1, 2, 0, 2, 3], tex: 'solid', solid: false, lethal: true };
const zone = [0, 3, 0, 20, 10, 20], lava = more => ({ t: 'mesh', nm: 'Lava', p: [0, 4, 0], ...quad, color: '#000000', emissive: '#e8430c', burns: true, castShadow: false, ...more });
const room = parts => ({ v: 1, name: 'Lava bench', spawn: [0, .1, 0], killY: -60, startWarpPad: false, components: [deck, ...parts, { t: 'camnode', p: [0, 0, 14], radius: 0 }, { t: 'camnode', p: [0, 0, -14], radius: 0 }, { t: 'gate', p: [0, 0, -13], yaw: 0 }] });
/** Stands still for `seconds`: the moment of his death, how high the surface stood then, and what killed him. */
const stand = async (parts, seconds = 8) => {
  let out = null;
  await withGame(room(parts), ({ level, player: p, CONST, THREE }) => {
    p.competitionMode = p.endlessDeaths = false; p.respawn(level, true); p.lives = 9; const die = p.die; let cause = null; p.die = function (c = 'contact', ...rest) { cause ??= c; return die.call(this, c, ...rest); };
    const input = () => ({ moveX: 0, moveY: 0, lookX: 0, lookY: 0, jumpHeld: false, jumpPressed: false, jumpReleased: false, spinHeld: false, spinPressed: false, grindHeld: false, grindPressed: false, grabHeld: false, grabPressed: false, grabReleased: false, restartPressed: false, pausePressed: false, consume() {} });
    let feet = 0; for (let i = 0; i < seconds * 60 && !cause; i++) { feet = p.pos.y; p.step(CONST.fixedStep, input(), level); level.update(CONST.fixedStep); out = { t: i / 60, cause, feet, surface: level.lethalWaterSurfaceAt(p.pos.x, p.pos.z), drowning: p.waterDeathSurface !== null, state: p.state }; }
    out.cause = cause; out.drowning = p.waterDeathSurface !== null;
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

await withGame(room([]), ({ game }) => { const check = parts => game.level.normalizeCustomLevelData(structuredClone(room(parts))) !== null; assert.ok(check([lava()])); assert.ok(!check([lava({ lethal: undefined })])); assert.ok(!check([lava({ solid: true })])); assert.ok(!check([lava({ burns: undefined })])); });
console.log(`Rising lava: burnt at ${rising.t.toFixed(2)} s with the surface ${(rising.surface - rising.feet).toFixed(2)} m over his feet, by a front swung round to him at ${swung.t.toFixed(2)} s; water still drowns him.`);

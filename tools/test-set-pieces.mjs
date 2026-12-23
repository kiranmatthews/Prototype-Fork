// Set pieces and directed chases as level data: what is accepted, what it does, and what a retry puts back.
import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

const zone = (z, w = 40) => [0, 5, z, w, 20, 4];
/** Two separate blocks side by side, one mesh: 2 m wide, 2 m high, 1 m deep, standing on its own point. */
const blocks = (nm, p, extra = {}) => {
  const vertices = [], indices = [];
  for (const x of [-1, 0]) { const at = vertices.length / 3; for (const [i, y, z] of [[0, 0, -.5], [1, 0, -.5], [1, 2, -.5], [0, 2, -.5], [0, 0, .5], [1, 0, .5], [1, 2, .5], [0, 2, .5]]) vertices.push(x + i, y, z); indices.push(...[0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5].map(i => i + at)); }
  return { t: 'mesh', nm, p, vertices, indices, tex: 'solid', color: '#888888', solid: true, ...extra };
};
const chase = {
  path: Array.from({ length: 41 }, (_, i) => [0, 0, 20 - i * 10]), radius: 3, speed: 12, headStart: 20, paces: [12, 14],
  shelters: [{ entry: [0, 0, -120], exit: [0, 0, -300] }], brink: [0, 0, -370], look: { color: '#334455', band: '#ffeecc' },
  releases: [{ from: [0, 0, 10], at: [0, 0, -4], drop: 0, rolling: true, quake: .2 }, null],
  shots: [{ at: [0, 0, 0], distance: 30 }, { at: [0, 0, -120], distance: 20, orbit: 180 }], courseCamera: [{ from: [0, 0, -140], to: [0, 0, -280] }],
};
const level = {
  v: 1, name: 'Set pieces', spawn: [0, .1, 6], killY: -40, jungleStyle: 'greybox', boulderChase: chase,
  components: [
    { t: 'platform', p: [0, -.5, -190], s: [24, 1, 440], tex: 'solid', color: '#cccccc', nm: 'Road' }, { t: 'gate', p: [0, 0, -385] },
    blocks('arrives', [4, 0, -20], { cue: { by: 'runner', zone: zone(-10), delay: .5, seconds: 1, from: { move: [0, 30, 0] } } }),
    blocks('leaves', [-4, 0, -20], { cue: { by: 'runner', zone: zone(-10), seconds: .5, gone: true, to: { move: [0, -20, 0] } } }),
    blocks('bursts', [0, 0, -40], { cue: { by: 'boulder', burst: 10 } }),
    blocks('lands, then bursts', [6, 0, -60], { cue: { by: 'runner', zone: zone(-10), seconds: .5, burst: 10, from: { turn: 90, axis: [0, 0, 1], pivot: [7, 0, -60] } } }),
    blocks('thrown ahead', [0, 0, -100], { cue: { by: 'boulder', zone: zone(-30), hidden: true, seconds: .5, from: { move: [0, 20, 30] } } }),
    blocks('turns', [9, 3, -20], { solid: false, turning: { axis: [1, 0, 0], speed: 90 } }),
    { t: 'stone', p: [0, 2, -70], radius: 2, speed: 20, pts: [[-10, 0, -70], [10, 0, -70], [10, -30, -90]], cue: { by: 'runner', zone: zone(-10), delay: .2 }, nm: 'second boulder' },
  ],
};

await withSkateRuntime(async ({ server, scene, player, level: stock }) => {
  const { Level, normalizeCustomLevelData: normal } = await server.ssrLoadModule('/src/level.ts'), { validBoulderChase, MAX_REFUGE_LENGTH } = await server.ssrLoadModule('/src/boulderChase.ts');
  const { validCue, validTurning } = await server.ssrLoadModule('/src/setPieces.ts'), { TurnedInputFrame } = await server.ssrLoadModule('/src/cameraViews.ts');

  // --- what is accepted ---
  assert.ok(validBoulderChase(chase), 'a directed chase is valid');
  for (const [why, patch] of Object.entries({
    'one release per chase': { releases: [null] }, 'released before its refuge': { releases: [null, { from: [0, 0, 0], at: [0, 0, -310] }] }, 'waits beyond its own trigger': { releases: [{ from: [0, 0, -30], at: [0, 0, -4] }, null] },
    'unknown release field': { releases: [{ from: [0, 0, 10], at: [0, 0, -4], spin: 1 }, null] }, 'shots out of order': { shots: [...chase.shots].reverse() }, 'lens too wide': { shots: [{ at: [0, 0, 0], fov: 120 }] }, 'no shots': { shots: [] },
    'camera stretch backwards': { courseCamera: [{ from: [0, 0, -280], to: [0, 0, -140] }] }, 'colour by name': { look: { color: 'red' } }, 'shelter beyond the brink': { brink: [0, 0, -310] },
    'shelter too long': { path: [[0, 0, 20], [0, 0, -900]], brink: undefined, shelters: [{ entry: [0, 0, -120], exit: [0, 0, -121 - MAX_REFUGE_LENGTH] }], releases: undefined, courseCamera: undefined },
  })) assert.ok(!validBoulderChase({ ...chase, ...patch }), why);
  const runner = { by: 'runner', zone: zone(0) }, move = { move: [0, 1, 0] };
  for (const cue of [{ ...runner, from: move }, { ...runner, to: { turn: 720 } }, { by: 'boulder', burst: 0 }, { ...runner, from: move, burst: 4 }]) assert.ok(validCue(cue), JSON.stringify(cue));
  for (const cue of [{ by: 'runner', from: move }, { by: 'boulder', from: move }, runner, { ...runner, from: move, to: move }, { ...runner, to: move, burst: 4 }, { ...runner, from: {} }, { ...runner, from: move, shake: 1 }, { ...runner, from: move, ease: 'bounce' }, { ...runner, from: move, run: '1' }, { by: 'boulder', burst: 90 }, { ...runner, zone: [0, 0, 0, 0, 1, 1], from: move }]) assert.ok(!validCue(cue), `refused: ${JSON.stringify(cue)}`);
  assert.ok(validCue(runner, true) && !validCue({ ...runner, from: move }, true) && !validCue({ by: 'boulder' }, true), 'the cue of a stone is only its trigger');
  assert.ok(validTurning({ axis: [0, 1, 0], speed: -90 }) && !validTurning({ axis: [0, 0, 0], speed: 90 }) && !validTurning({ axis: [0, 1, 0], speed: 5000 }));
  const accepted = extra => normal({ ...level, components: [...level.components, extra] }) !== null; assert.ok(accepted(blocks('plain', [0, 0, -200])));
  for (const [why, extra] of Object.entries({ 'turning and solid': { turning: { axis: [1, 0, 0], speed: 9 } }, 'cue on glass that breaks': { breakable: 'glass', cue: { by: 'boulder', burst: 5 } }, 'cue on what cannot be seen': { invisible: true, cue: { by: 'boulder', burst: 5 } } })) assert.ok(!accepted(blocks(why, [0, 0, -200], extra)), why);
  assert.ok(!accepted({ t: 'stone', p: [0, 2, -70], radius: 2, pts: [[0, 0, -70], [5, 0, -70]] }) && !accepted({ t: 'stone', p: [0, 2, -70], radius: 2, cue: runner }), 'a route and a cue belong together');

  // --- what it does ---
  stock.dispose(); player.endlessDeaths = true; player.die = () => {}; /* he is a marker here, moved by hand */ const l = new Level(scene, { id: 'set-pieces', name: level.name, data: level }), S = l.setPieces; player.respawn(l, true); scene.updateMatrixWorld(true);
  const body = nm => S.bodies.find(b => b.mesh.name === nm || b.mesh.userData.nm === nm) ?? S.bodies[level.components.filter(k => k.cue && k.t === 'mesh').findIndex(k => k.nm === nm)];
  let z = 6; const tick = (seconds, to = z) => { z = to; for (let i = 0; i < Math.round(seconds * 60); i++) { player.pos.set(0, 0, z); player.step(1 / 60, makeInput(), l); player.pos.set(0, 0, z); l.update(1 / 60); } };
  const drop = body('arrives'), leave = body('leaves'), wall = body('bursts'), slab = body('lands, then bursts'), thrown = body('thrown ahead'), second = S.stones[0]; assert.ok(drop && leave && wall && slab && thrown && second);
  tick(.2); assert.deepEqual([drop.solid, leave.solid, wall.solid, slab.solid, thrown.solid, thrown.mesh.visible, second.stone.mesh.visible], [false, true, true, false, false, false, false], 'before anything: what will arrive is not there yet');
  assert.ok(drop.mesh.position.y > 25, 'it hangs where it will come from');
  const before = S.wheels[0].mesh.quaternion.clone(); tick(1); assert.ok(Math.abs(before.angleTo(S.wheels[0].mesh.quaternion) - Math.PI / 2) < .06, 'a quarter turn in a second at 90 degrees a second');
  tick(.3, -10); assert.equal(drop.solid, false); assert.equal(leave.solid, false, 'what leaves stops being solid at once'); tick(.5); assert.equal(second.phase, 'rolling');
  tick(2); assert.ok(drop.solid && Math.abs(drop.mesh.position.y) < .01, 'landed where it was authored, and solid'); assert.equal(leave.mesh.visible, false); assert.ok(slab.solid); tick(3); assert.equal(second.phase, 'done'); assert.equal(second.stone.mesh.visible, false);
  const course = l.boulder.course; assert.equal(course.actors[0].phase, 'chasing', 'the rider passed `at`');
  for (let i = 0; i < 60 && wall.phase !== 'broken'; i++) tick(.25, -80); assert.equal(wall.phase, 'broken', 'the boulder went through it'); assert.equal(wall.solid, false); assert.ok(thrown.solid, 'thrown by the boulder, and down before the rider gets there');

  // --- what a retry puts back ---
  const behind = z => point => point.z > z; S.reset(behind(-30), []);
  assert.deepEqual([drop.phase, leave.phase], ['done', 'done'], 'what the rider set off behind the restart stays as it fell'); assert.deepEqual([wall.phase, wall.solid, wall.mesh.visible], ['ready', true, true], 'what lies ahead is whole again');
  S.reset(null, []); assert.deepEqual([drop.solid, leave.solid, wall.solid, slab.solid, thrown.mesh.visible], [false, true, true, false, false], 'from the start, everything is as it was');

  // --- a held stick keeps its meaning ---
  const frame = new TurnedInputFrame(), north = { x: 0, z: -1 }, east = { x: 1, z: 0 }, bend = { x: .5, z: -.866 };
  assert.deepEqual(frame.sample(0, -1, north), north); assert.deepEqual(frame.sample(0, -1, bend), bend, 'an ordinary bend stays with the course'); frame.reset(); frame.sample(1, 0, north);
  assert.deepEqual(frame.sample(1, 0, east), north, 'held through a quarter turn'); assert.deepEqual(frame.sample(1, 0, east), north); assert.deepEqual(frame.sample(0, 0, east), east, 'let go'); assert.deepEqual(frame.sample(1, 0, east), east); frame.reset(); frame.sample(1, 0, north); frame.sample(1, 0, east); assert.deepEqual(frame.sample(0, 1, east), east, 'or pushed another way');
  l.dispose(); console.log('set pieces: data rules, arrivals, departures, bursts, a second boulder, machinery, retries and the held stick hold');
});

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
    { t: 'platform', p: [0, -.5, -190], s: [24, 1, 440], tex: 'solid', color: '#cccccc', nm: 'Road' }, { t: 'gate', p: [0, 0, -385] }, { t: 'checkpoint', p: [10, 0, -250] },
    { t: 'platform', p: [-8, .75, -58], s: [5, 1.5, 34], tex: 'solid', color: '#999999', nm: 'Step beside the road' },
    blocks('bursts over the step', [-8, 3, -45], { cue: { by: 'boulder', zone: zone(-45), burst: .5 } }), blocks('bursts over the edge', [13.4, 1, -45], { cue: { by: 'boulder', zone: zone(-45), burst: .5 } }),
    blocks('leaves later', [-3, 0, -52], { cue: { by: 'runner', zone: zone(-170), seconds: .3, gone: true, to: { move: [0, -20, 0] } } }), blocks('stands on it', [-3, 2, -52], { cue: { by: 'runner', zone: zone(-80), burst: .1 } }),
    blocks('arrives', [4, 0, -20], { cue: { by: 'runner', zone: zone(-10), delay: .5, seconds: 1, from: { move: [0, 30, 0] } } }),
    blocks('leaves', [-4, 0, -20], { cue: { by: 'runner', zone: zone(-10), seconds: .5, gone: true, to: { move: [0, -20, 0] } } }),
    blocks('bursts', [0, 0, -40], { cue: { by: 'boulder', burst: 10 } }),
    blocks('lands, then bursts', [6, 0, -60], { cue: { by: 'runner', zone: zone(-10), seconds: .5, burst: 10, from: { turn: 90, axis: [0, 0, 1], pivot: [7, 0, -60] } } }),
    blocks('thrown ahead', [0, 0, -100], { cue: { by: 'boulder', zone: zone(-30), hidden: true, seconds: .5, from: { move: [0, 20, 30] } } }),
    blocks('turns', [9, 3, -20], { solid: false, turning: { axis: [1, 0, 0], speed: 90 } }),
    blocks('wheel that breaks loose', [9, 3, -70], { solid: false, turning: { axis: [1, 0, 0], speed: 90 }, cue: { by: 'runner', zone: zone(-60), delay: 1, shake: 1, seconds: .5, to: { move: [0, 0, 5] } } }),
    blocks('sign that lands', [9, 0, -90], { solid: false, cue: { by: 'runner', zone: zone(-10), seconds: .3, from: { move: [0, 20, 0] } } }), blocks('sign that falls', [9, 0, -100], { solid: false, cue: { by: 'runner', zone: zone(-10), seconds: .3, to: { move: [0, 0, 5] } } }),
    { t: 'stone', p: [0, 2, -70], radius: 2, speed: 20, pts: [[-10, 0, -70], [10, 0, -70], [10, -30, -90]], cue: { by: 'runner', zone: zone(-10), delay: .2 }, nm: 'second boulder' },
    { t: 'stone', p: [65, 14, -30], radius: 3, speed: 18, pts: [[65, 14, -30], [65, 0, -50], [65, -24, -70]],
      cue: { by: 'runner', zone: zone(-10), delay: .55, hidden: false }, nm: 'perched' },
  ],
};

await withSkateRuntime(async ({ server, scene, player, level: stock }) => {
  const { Level, normalizeCustomLevelData: normal } = await server.ssrLoadModule('/src/level.ts'), { validBoulderChase, MAX_REFUGE_LENGTH } = await server.ssrLoadModule('/src/boulderChase.ts');
  const { validCue, validTurning, moveSetPiece } = await server.ssrLoadModule('/src/setPieces.ts'), { TurnedInputFrame } = await server.ssrLoadModule('/src/cameraViews.ts');

  // --- what is accepted ---
  assert.ok(validBoulderChase(chase), 'a directed chase is valid');
  for (const [why, patch] of Object.entries({
    'one release per chase': { releases: [null] }, 'released before its refuge': { releases: [null, { from: [0, 0, 0], at: [0, 0, -310] }] }, 'waits beyond its own trigger': { releases: [{ from: [0, 0, -30], at: [0, 0, -4] }, null] },
    'unknown release field': { releases: [{ from: [0, 0, 10], at: [0, 0, -4], spin: 1 }, null] }, 'shots out of order': { shots: [...chase.shots].reverse() }, 'lens too wide': { shots: [{ at: [0, 0, 0], fov: 120 }] }, 'no shots': { shots: [] },
    'camera stretch backwards': { courseCamera: [{ from: [0, 0, -280], to: [0, 0, -140] }] }, 'colour by name': { look: { color: 'red' } }, 'shelter beyond the brink': { brink: [0, 0, -310] },
    'shelter too long': { path: [[0, 0, 20], [0, 0, -900]], brink: undefined, shelters: [{ entry: [0, 0, -120], exit: [0, 0, -121 - MAX_REFUGE_LENGTH] }], releases: undefined, courseCamera: undefined },
  })) assert.ok(!validBoulderChase({ ...chase, ...patch }), why);
  const runner = { by: 'runner', zone: zone(0) }, move = { move: [0, 1, 0] };
  for (const cue of [{ ...runner, from: move }, { ...runner, to: { turn: 720 } }, { by: 'boulder', burst: 0 }, { ...runner, from: move, burst: 4 }, { ...runner, from: move, burst: 4, lasts: 2 }, { ...runner, from: move, to: move }, { ...runner, from: move, to: move, gone: true, lasts: 1, back: .4, leaves: 'launch' }, { ...runner, to: move, sound: 'bell' }]) assert.ok(validCue(cue), JSON.stringify(cue));
  for (const cue of [{ by: 'runner', from: move }, { by: 'boulder', from: move }, runner, { ...runner, from: move, to: move, burst: 4 }, { ...runner, from: move, lasts: 1 }, { ...runner, to: move, lasts: 1 }, { ...runner, to: move, back: 1 }, { ...runner, to: move, sound: 'trumpet' }, { ...runner, from: move, gone: true }, { ...runner, to: move, burst: 4 }, { ...runner, from: {} }, { ...runner, from: move, shake: 1 }, { ...runner, from: move, ease: 'bounce' }, { ...runner, from: move, run: '1' }, { by: 'boulder', burst: 90 }, { ...runner, zone: [0, 0, 0, 0, 1, 1], from: move }]) assert.ok(!validCue(cue), `refused: ${JSON.stringify(cue)}`);
  assert.ok(validCue(runner, true) && !validCue({ ...runner, from: move }, true) && !validCue({ by: 'boulder' }, true), 'the cue of a stone is only its trigger');
  assert.ok(validCue({ ...runner, hidden: false }, true) && !validCue({ ...runner, hidden: 0 }, true) &&
    !validCue({ ...runner, delay: 1, shake: 1 }, true), 'a stone can wait in sight, but cannot tremble');
  assert.ok(validTurning({ axis: [0, 1, 0], speed: -90 }) && !validTurning({ axis: [0, 0, 0], speed: 90 }) && !validTurning({ axis: [0, 1, 0], speed: 5000 }));
  const accepted = extra => normal({ ...level, components: [...level.components, extra] }) !== null; assert.ok(accepted(blocks('plain', [0, 0, -200])));
  for (const [why, extra] of Object.entries({ 'turning and solid': { turning: { axis: [1, 0, 0], speed: 9 } }, 'cue on glass that breaks': { breakable: 'glass', cue: { by: 'boulder', burst: 5 } }, 'cue on what cannot be seen': { invisible: true, cue: { by: 'boulder', burst: 5 } },
    'a wall that is out of sight until its cue': { cue: { by: 'boulder', burst: 5, hidden: true } }, 'cue on a rope bridge': { bridgeSpan: [[0, 0, -195], [0, 0, -205]], cue: { by: 'boulder', burst: 5 } } })) assert.ok(!accepted(blocks(why, [0, 0, -200], extra)), why);
  assert.ok(accepted(blocks('scenery may be out of sight', [0, 0, -200], { solid: false, cue: { by: 'boulder', burst: 5, hidden: true } })));
  assert.ok(!accepted({ t: 'stone', p: [0, 2, -70], radius: 2, pts: [[0, 0, -70], [5, 0, -70]] }) && !accepted({ t: 'stone', p: [0, 2, -70], radius: 2, cue: runner }), 'a route and a cue belong together');

  const mover = { t: 'mover', p: [0, 5, -200], s: [2, .5, 2], speed: -.4 }; assert.ok(accepted({ ...mover, orbit: [4, 4] }) && !accepted(mover), 'only an ellipse has another way round');
  assert.ok(validBoulderChase({ ...chase, paceKeys: [{ at: [0, 0, -40], pace: 12 }, { at: [0, 0, -80], pace: 20 }] }));
  for (const paceKeys of [[], [{ at: [0, 0, -80], pace: 12 }, { at: [0, 0, -40], pace: 20 }], [{ at: [0, 0, -40], pace: 60 }], [{ at: [0, 0, -40] }]]) assert.ok(!validBoulderChase({ ...chase, paceKeys }));

  // --- what it does ---
  stock.dispose(); player.endlessDeaths = true; player.die = () => {}; /* he is a marker here, moved by hand */ const l = new Level(scene, { id: 'set-pieces', name: level.name, data: level }), S = l.setPieces; player.respawn(l, true); scene.updateMatrixWorld(true);
  const body = nm => S.bodies.find(b => b.mesh.name === nm || b.mesh.userData.nm === nm) ?? S.bodies[level.components.filter(k => k.cue && k.t === 'mesh').findIndex(k => k.nm === nm)];
  let z = 6; const tick = (seconds, to = z) => { z = to; for (let i = 0; i < Math.round(seconds * 60); i++) { player.pos.set(0, 0, z); player.step(1 / 60, makeInput(), l); player.pos.set(0, 0, z); l.update(1 / 60); } };
  const drop = body('arrives'), leave = body('leaves'), wall = body('bursts'), slab = body('lands, then bursts'), thrown = body('thrown ahead'), second = S.stones[0]; assert.ok(drop && leave && wall && slab && thrown && second);
  // What a splinter or a fallen rider's arm meets at a place, as it flies through it along the road.
  const { solidContact } = await server.ssrLoadModule('/src/worldSolids.ts'), touch = solidContact(), through = (x, at) => { const w = l.worldSolids; w.beginStep(); return w.cast(player.pos.clone().set(x, 1, at + 3), player.pos.clone().set(x, 1, at - 3), { low: 0, high: 0, radius: .2 }, touch, false); };
  tick(.2); assert.deepEqual([...l.worldSolids.moving].map(s => s.name).sort(), ['turns', 'wheel that breaks loose'], 'only the wheels are looked at in every sweep: a piece with a cue stands still until it is no obstacle any more');
  assert.deepEqual([through(4, -20), through(-4, -20), through(9, -90), through(9, -100)], [false, true, false, true], 'what will arrive stops nothing yet, what has not left yet does');
  assert.deepEqual([drop.solid, leave.solid, wall.solid, slab.solid, thrown.solid, thrown.mesh.visible, second.stone.mesh.visible], [false, true, true, false, false, false, false], 'before anything: what will arrive is not there yet');
  assert.ok(drop.mesh.position.y > 25, 'it hangs where it will come from');
  const perch = S.stones[1], warning = perch.stone.mesh;
  const waiting = () => warning.visible && warning.position.x === 65 && warning.position.y === 17 && warning.position.z === -30 &&
    perch.stone.box.isEmpty() && !perch.stone.speed;
  assert.ok(waiting(), 'visible and harmless at the first floor point plus radius');
  const before = S.wheels[0].mesh.quaternion.clone(); tick(1); assert.ok(Math.abs(before.angleTo(S.wheels[0].mesh.quaternion) - Math.PI / 2) < .06, 'a quarter turn in a second at 90 degrees a second');
  tick(.3, -10); assert.equal(drop.solid, false); assert.equal(leave.solid, false, 'what leaves stops being solid at once'); assert.ok(waiting() && perch.phase === 'waiting', 'still perched during the delay');
  tick(.5); assert.equal(second.phase, 'rolling');
  assert.ok(perch.phase === 'rolling' && warning.position.y < 17 && !perch.stone.box.isEmpty(), 'the warning stone itself is rolling');
  tick(2); assert.ok(drop.solid && Math.abs(drop.mesh.position.y) < .01, 'landed where it was authored, and solid'); assert.equal(leave.mesh.visible, false);
  assert.deepEqual([through(4, -20), through(-4, -20), through(9, -90), through(9, -100), through(9, -95)], [true, false, true, false, false], 'what has landed stops them, what has left stops them nowhere'); assert.ok(slab.solid); tick(3); assert.equal(second.phase, 'done'); assert.equal(second.stone.mesh.visible, false);
  const course = l.boulder.course; assert.equal(course.actors[0].phase, 'chasing', 'the rider passed `at`');
  for (let i = 0; i < 60 && wall.phase !== 'broken'; i++) tick(.25, -80); assert.equal(wall.phase, 'broken', 'the boulder went through it'); assert.equal(wall.solid, false); assert.ok(thrown.solid, 'thrown by the boulder, and down before the rider gets there');

  // Rubble comes to rest on what is there: a step beside the road, nothing over the edge. It falls on when its support leaves.
  const over = body('bursts over the step'), edge = body('bursts over the edge'), upper = body('stands on it'), lower = body('leaves later'), feet = b => b.blocks.map(k => +(k.position.y - k.size * .45).toFixed(2));
  tick(.1, -80); assert.deepEqual([over, edge, upper].map(b => b.phase), ['broken', 'broken', 'broken']); for (const b of [over, edge, upper]) b.time = 0; tick(1.6);
  assert.ok(feet(over).every(y => Math.abs(y - 1.5) < .1), `on the step: ${feet(over)}`); assert.ok(feet(edge).every(y => y < -8), `past the edge: ${feet(edge)}`); assert.ok(feet(upper).every(y => Math.abs(y - 2) < .1), `on the lower block: ${feet(upper)}`);
  tick(.1, -170); assert.equal(lower.solid, false); tick(1.2); assert.ok(feet(upper).every(y => Math.abs(y) < .1), `down on the road: ${feet(upper)}`);

  // --- what a retry puts back ---
  const behind = z => point => point.z > z, fresh = () => player.respawn(l, true); S.reset(behind(-30), []);
  assert.deepEqual([drop.phase, leave.phase], ['done', 'done'], 'what the rider set off behind the restart stays as it fell'); assert.deepEqual([wall.phase, wall.solid, wall.mesh.visible], ['ready', true, true], 'what lies ahead is whole again');
  z = -250; player.pos.set(0, 0, z); player.competitionMode = false; assert.ok(player.warpCheckpoint(l, -1)); assert.deepEqual([...new Set(S.bodies.map(b => b.phase))], ['ready'], 'a warp back to the start puts everything back'); assert.equal(l.takeCameraQuake(), 0, 'no jolt is left over');
  // The skip keys: whoever is put beyond a trigger of the rider's own finds what it would have done; whoever is put back at the start finds nothing done.
  fresh(); assert.ok(player.warpCheckpoint(l, 1));
  assert.deepEqual([drop.phase, drop.solid, leave.phase, leave.solid, S.bodies.find(b => b.cue.by === 'boulder' && b.phase !== 'ready')], ['done', true, 'done', false, undefined], 'skipped on: as if he had come by');
  tick(.1, l.checkpoints[0].spawnPos.z); assert.ok(player.warpCheckpoint(l, -1)); assert.deepEqual([...new Set(S.bodies.map(b => b.phase))], ['ready'], 'and back at the start, though a checkpoint is active');
  player.respawn(l, false); assert.deepEqual([drop.phase, leave.phase, wall.phase], ['ready', 'ready', 'ready'], 'skipped to, his checkpoint had seen nothing happen');
  fresh(); tick(3, -10); tick(.1, l.checkpoints[0].spawnPos.z); l.activateCheckpoint(l.checkpoints[0], 0); assert.ok(player.warpCheckpoint(l, -1)); assert.equal(drop.phase, 'ready'); player.respawn(l, false);
  assert.deepEqual([drop.phase, drop.solid, leave.phase, leave.solid, wall.phase], ['done', true, 'done', false, 'ready'], 'he goes back to the start and dies there: at his checkpoint it is as it was when he took it');
  // What has begun to count when he dies comes all the same: he is behind its trigger afterwards.
  fresh(); const loose = body('wheel that breaks loose'); tick(.2, -60); assert.equal(loose.phase, 'waiting'); const stood = loose.home.position; let shaken = 0; for (let i = 0; i < 30; i++) { tick(1 / 60, -60); shaken = Math.max(shaken, loose.mesh.position.distanceTo(stood)); }
  assert.ok(shaken > .02, `a wheel trembles too before it goes (${shaken.toFixed(3)} m)`); S.reset(behind(-65), []); assert.equal(loose.phase, 'done', 'its delay had begun'); assert.ok(loose.mesh.position.distanceTo(stood) > 4.9);
  S.reset(null, []); assert.deepEqual([drop.solid, leave.solid, wall.solid, slab.solid, thrown.mesh.visible], [false, true, true, false, false], 'from the start, everything is as it was');

  // Without a chase there is no road to go by: what had happened when he took his checkpoint stays.
  const open = new Level(scene, { id: 'no-chase', name: 'No chase', data: { v: 1, name: 'No chase', spawn: [0, .1, 6], killY: -40, components: [level.components[0], level.components[1], { t: 'checkpoint', p: [0, 0, -30] },
    blocks('bridge', [0, 0, -40], { cue: { by: 'runner', zone: zone(-10), seconds: .3, from: { move: [0, 30, 0] } } }), blocks('gate', [0, 0, -60], { cue: { by: 'runner', zone: zone(-50), seconds: .3, from: { move: [0, 30, 0] } } })] } });
  const [bridge, bar] = open.setPieces.bodies, go = to => { for (let i = 0; i < 90; i++) { player.pos.set(0, 0, to); open.playerPos.copy(player.pos); open.update(1 / 60); } };
  go(-10); assert.equal(bridge.phase, 'done'); open.activateCheckpoint(open.checkpoints[0], 0); go(-50); assert.equal(bar.phase, 'done');
  open.reset(false); assert.deepEqual([bridge.phase, bridge.solid, bar.phase, bar.solid], ['done', true, 'ready', false], 'back at the checkpoint the bridge he let down is still down, and the gate beyond it is open again');
  open.resetSetPieces(true); assert.equal(bridge.phase, 'ready'); open.reset(false); assert.deepEqual([bridge.phase, bar.phase], ['done', 'ready'], 'and also after a skip back to the start');
  open.reset(true); assert.deepEqual([bridge.phase, bar.phase], ['ready', 'ready']); open.dispose();
  // Two laps, one over the other. The skip keys go by his own way, not by which box lies nearest as the crow flies; and at a box he
  // ran past without taking it the scenery is that of the last one he did take before it.
  const laps = new Level(scene, { id: 'laps', name: 'Laps', data: { v: 1, name: 'Laps', spawn: [0, .1, 6], killY: -40, components: [level.components[0], level.components[1], ...[[0, 0, -30], [0, 12, -60], [0, 12, 40], [0, 24, 60]].map(p => ({ t: 'checkpoint', p })),
    blocks('bridge', [4, 0, -40], { cue: { by: 'runner', zone: zone(-40), seconds: .3, from: { move: [0, 30, 0] } } }), blocks('gate', [4, 12, 10], { cue: { by: 'runner', zone: [0, 12, 0, 20, 8, 2], seconds: .3, from: { move: [0, 30, 0] } } }),
    { t: 'crate', kind: 'tnt', p: [9, 0, -36] }, blocks('toll bar', [9, 0, -38], { cue: { by: 'blast', seconds: .3, to: { move: [0, 9, 0] } } })] } });
  const stops = laps.checkpoints, [low, high, toll] = laps.setPieces.bodies, be = (x, y, z) => { for (let i = 0; i < 60; i++) { player.pos.set(x, y, z); laps.playerPos.copy(player.pos); laps.update(1 / 60); } }, at = () => stops.findIndex(s => s.spawnPos.distanceTo(player.pos) < .01);
  player.respawn(laps, true); be(0, 0, -30); laps.activateCheckpoint(stops[0], 0); be(0, 0, -40); assert.equal(low.phase, 'done'); laps.activateCheckpoint(stops[1], 0); be(0, 12, 0); assert.equal(high.phase, 'done'); be(0, 12, -20);
  assert.ok(player.warpCheckpoint(laps, 1)); assert.equal(at(), 2, 'on: the next box of this lap, though the start lies right under him'); assert.ok(player.warpCheckpoint(laps, -1)); assert.equal(at(), 1, 'back: the last one'); assert.deepEqual([low.phase, high.phase], ['done', 'ready'], 'as he left it when he took it');
  player.respawn(laps, true); be(0, 0, -30); laps.activateCheckpoint(stops[0], 0); be(0, 0, -40); be(0, 12, 0); be(0, 12, 34); assert.ok(player.warpCheckpoint(laps, -1)); assert.equal(at(), 1, 'past two boxes he never took: back to the nearer of them on his way'); assert.deepEqual([low.phase, high.phase], ['ready', 'ready'], 'and there it is as at the last one he did take');
  assert.ok(player.warpCheckpoint(laps, -1)); assert.ok(player.warpCheckpoint(laps, -1)); assert.ok(player.pos.distanceTo(laps.spawnPos) < .01, 'and on back to the start'); assert.ok(!player.warpCheckpoint(laps, -1)); assert.ok(player.warpCheckpoint(laps, 1)); assert.equal(at(), 0, 'from the start to the first box, whichever he took last');
  // A run from the top forgets the last skip: taking the first box again, on the lap over the start, he goes on from there.
  const first = () => { player.respawn(laps, true); be(0, 0, -30); laps.activateCheckpoint(stops[0], 0); }; first(); assert.ok(player.warpCheckpoint(laps, -1)); first(); be(0, 12, 2); assert.ok(player.warpCheckpoint(laps, 1)); assert.equal(at(), 1, 'the box after the one he holds');
  // What a blast has opened goes with its boxes, and those are banked as they are now: skipped back to the box before it, with a death there, it is open still.
  for (const took of [true, false]) { player.respawn(laps, true); if (took) { be(0, 0, -30); laps.activateCheckpoint(stops[0], 0); } laps.detonate(laps.crates[0]); be(0, 0, -44); assert.equal(toll.phase, 'done'); if (took) laps.activateCheckpoint(stops[1], 0); else be(0, 12, -58);
    assert.ok(player.warpCheckpoint(laps, -1)); assert.equal(at(), 0); assert.equal(toll.phase, 'done'); laps.reset(false); assert.deepEqual([toll.phase, laps.crates[0].alive], ['done', false], took ? 'taken' : 'never taken'); }
  laps.dispose();
  // A cue may belong to a checkpoint box: it goes off when that box is taken, not when somebody runs past it, and stands again at once after a death.
  const lamp = { by: 'checkpoint', zone: [1.4, 1, -30, 2, 4, 2], hidden: true, seconds: .15, from: { move: [0, -1, 0] } }, { zone: _where, ...nowhere } = lamp;
  assert.ok(accepted(blocks('a lamp round a box', [0, 0, -200], { solid: false, cue: lamp }))); assert.ok(!accepted(blocks('a lamp round no box', [0, 0, -200], { solid: false, cue: nowhere })) && !accepted({ t: 'stone', p: [0, 2, -70], radius: 2, pts: [[0, 0, -70], [5, 0, -70]], cue: { by: 'checkpoint', zone: lamp.zone } }), 'it needs the place of its box, and no boulder waits for one');
  const road = new Level(scene, { id: 'lamps', name: 'Lamps', data: { v: 1, name: 'Lamps', spawn: [0, .1, 6], killY: -40, components: [level.components[0], level.components[1], { t: 'checkpoint', p: [1.4, 0, -30] }, blocks('lamp', [1.4, 0, -30], { solid: false, cue: lamp })] } });
  const [light] = road.setPieces.bodies, pass = to => { for (let i = 0; i < 40; i++) { player.pos.set(1, 0, to); road.playerPos.copy(player.pos); road.update(1 / 60); } };
  pass(-29); pass(-30); pass(-31); assert.deepEqual([light.phase, light.mesh.visible], ['ready', false], 'he only ran past the box');
  road.activateCheckpoint(road.checkpoints[0], 0); pass(-31); assert.deepEqual([light.phase, light.mesh.visible], ['done', true], 'he took it');
  road.reset(false); pass(-31); assert.deepEqual([light.phase, light.mesh.visible], ['done', true], 'and it is lit when he stands there again'); road.reset(true); pass(-31); assert.deepEqual([light.phase, light.mesh.visible], ['ready', false], 'from the start it is dark'); road.dispose();
  // A jolt that came while he was down belongs to the picture before the retry, in a level with no set pieces as well.
  const bare = new Level(scene, { id: 'bare', name: 'Bare', data: { v: 1, name: 'Bare', spawn: [0, .1, 6], killY: -40, components: level.components.slice(0, 2) } }); bare.cameraQuake = .8; bare.reset(false); assert.equal(bare.takeCameraQuake(), 0); bare.dispose();

  // --- in the editor ---
  l.stageSetPieces(true); assert.ok(S.bodies.every(b => b.mesh.visible && b.mesh.position.distanceTo(b.home.position) < 1e-6) && S.stones[0].stone.mesh.visible, 'all in sight, where they are authored');
  l.stageSetPieces(false); assert.deepEqual([thrown.mesh.visible, drop.mesh.position.y > 25, S.stones[0].stone.mesh.visible], [false, true, false], 'back in play they wait');
  assert.ok(waiting(), 'restore the perched warning after editor reset');
  const piece = { t: 'stone', pts: [[1, 2, 3], [4, 5, 6]], cue: { by: 'runner', zone: [1, 2, 3, 4, 5, 6, 90] } }; moveSetPiece(piece, ([x, y, z]) => [x + 10, y, z - 10]);
  assert.deepEqual([piece.pts, piece.cue.zone], [[[11, 2, -7], [14, 5, -4]], [11, 2, -7, 4, 5, 6, 90]], 'trigger and route move with it');
  const hinged = { t: 'mesh', cue: { by: 'boulder', zone: [1, 0, 0, 4, 5, 6], to: { turn: 90, move: [2, 1, 0], pivot: [1, 0, 0] } } }, quarter = ([x, y, z]) => [z, y, -x || 0];
  moveSetPiece(hinged, quarter, quarter, 90); assert.deepEqual(hinged.cue, { by: 'boulder', zone: [0, 0, -1, 4, 5, 6, 90], to: { turn: 90, move: [0, 1, -2], pivot: [0, 0, -1], axis: [0, 0, -1] } }, 'and turn with it');

  // --- the stone's reach and pace ---
  const slope = Math.SQRT1_2, diagonal = { ...chase, path: Array.from({ length: 41 }, (_, i) => [(i * 10 - 20) * slope, 0, (20 - i * 10) * slope]), shelters: undefined, paces: undefined, releases: [{ from: [0, 0, 0], at: [10, 0, -10], rolling: true }], brink: undefined, shots: undefined, courseCamera: undefined,
    paceKeys: [{ at: [60, 0, -60], pace: 12 }, { at: [100, 0, -100], pace: 24 }] };
  const { BoulderChase } = await server.ssrLoadModule('/src/boulderChase.ts'), { Box3, Vector3 } = await server.ssrLoadModule('/node_modules/three/build/three.module.js');
  const ball = { ...S.stones[0].stone, r: 3, mesh: S.stones[0].stone.mesh.clone(), box: new Box3() }, run = new BoulderChase(diagonal, [ball], new Vector3(6, 0, -6)), actor = run.actors[0], ahead = new Vector3(140, 0, -140);
  assert.equal(actor.hang, 0, 'a rolling release starts on the ground'); for (let i = 0; i < 300; i++) run.update(1 / 60, ahead); assert.equal(actor.phase, 'chasing'); assert.equal(actor.speed, 12);
  const here = actor.stone.mesh.position, beside = d => new Box3().setFromCenterAndSize(new Vector3(here.x + d * slope, 3, here.z + d * slope), new Vector3(.2, 1, .2)); assert.ok(run.crushes(actor, beside(2.9)) && run.crushes(actor, beside(-2.9)) && !run.crushes(actor, beside(3.6)), 'as wide as the stone on a diagonal road too');
  let pace = 0; for (let i = 0; i < 900 && actor.phase === 'chasing'; i++) { run.update(1 / 60, ahead); if (actor.progress > 132.6 && actor.progress < 133.6) pace = actor.speed; } assert.ok(pace > 16 && pace < 20, `half-way between two keys: ${pace}`); assert.equal(actor.pace, 24);

  // After a retry beyond its cue a rock that was to burst out of somewhere stands on the open road: in sight, and it starts like any other.
  const again = new BoulderChase({ ...diagonal, paceKeys: undefined, shelters: undefined }, [ball], new Vector3(6, 0, -6)), late = again.actors[0]; again.update(1 / 60, new Vector3(6, 0, -6)); assert.ok(!late.stone.mesh.visible && late.trigger === late.cue, 'unseen in its hiding place');
  again.reset(new Vector3(90, 0, -90)); again.update(1 / 60, new Vector3(90, 0, -90)); assert.ok(late.trigger > late.cue && late.phase === 'waiting' && late.stone.mesh.visible, 'after the retry it is seen waiting'); for (let i = 0; i < 300 && late.phase === 'waiting'; i++) again.update(1 / 60, new Vector3(96, 0, -96)); assert.ok(late.phase === 'chasing' && late.speed < 4, `and gathers pace (${late.speed.toFixed(1)} m/s)`);
  const outburst = new Level(scene, { id: 'bursts-out', name: 'Bursts out', data: { v: 1, name: 'Bursts out', spawn: [0, .1, 6], killY: -40, components: level.components.slice(0, 2), boulderChase: { ...chase, releases: [{ from: [0, 0, 10], at: [0, 0, -4], drop: 0, rolling: true, quake: .7 }, null] } } });
  const jolt = (start, to) => { outburst.boulder.course.reset(new Vector3(0, 0, start)); outburst.takeCameraQuake(); let most = 0; for (let i = 0; i < 120; i++) { outburst.playerPos.set(0, 0, to); outburst.update(1 / 60); most = Math.max(most, outburst.takeCameraQuake()); } assert.notEqual(outburst.boulder.course.actors[0].phase, 'waiting'); return most; };
  assert.deepEqual([jolt(6, -10), jolt(-60, -70)], [.7, 0], 'the ground shakes when it bursts out, not when it starts from the open road'); outburst.dispose();
  // It cannot wait inside the mouth of the next refuge, where its own run ends.
  const mouth = { ...chase, releases: [{ from: [0, 0, -117], at: [0, 0, -118] }, null] }; assert.ok(validBoulderChase({ ...mouth, releases: [{ from: [0, 0, -90], at: [0, 0, -118] }, null] }) && !validBoulderChase(mouth));
  // Without `shots` the picture eases towards a staged release as it does towards an ordinary one: no jump of the lens from one step to the next.
  const bareChase = { ...chase, shots: undefined, courseCamera: undefined, brink: undefined, releases: [{ from: [0, 0, 0], at: [0, 0, -40], drop: 13 }, { from: [0, 0, -270], at: [0, 0, -304], drop: 13 }] }; assert.ok(validBoulderChase(bareChase));
  const pair = [0, 1].map(() => ({ ...S.stones[0].stone, r: 3, mesh: S.stones[0].stone.mesh.clone(), box: new Box3() })), staged = new BoulderChase(bareChase, pair, new Vector3(0, 0, 6)); let jump = 0, last = staged.releaseCameraWeight, most = 0;
  for (let at = 6; at > -360; at -= 14 / 60) { staged.update(1 / 60, new Vector3(0, 0, at)); const now = staged.releaseCameraWeight; if (staged.stage === 0 || at < -300) { jump = Math.max(jump, Math.abs(now - last)); most = Math.max(most, now); } last = now; } assert.ok(most > .9 && jump < .2, `at most ${jump.toFixed(2)} of the way in one step`);

  // --- a held stick keeps its meaning ---
  const frame = new TurnedInputFrame(), north = { x: 0, z: -1 }, east = { x: 1, z: 0 }, bend = { x: .5, z: -.866 };
  assert.deepEqual(frame.sample(0, -1, north), north); assert.deepEqual(frame.sample(0, -1, bend), bend, 'an ordinary bend stays with the course'); frame.reset(); frame.sample(1, 0, north);
  assert.deepEqual(frame.sample(1, 0, east), north, 'held through a quarter turn'); assert.deepEqual(frame.sample(1, 0, east), north); assert.deepEqual(frame.sample(0, 0, east), east, 'let go'); assert.deepEqual(frame.sample(1, 0, east), east); frame.reset(); frame.sample(1, 0, north); frame.sample(1, 0, east); assert.deepEqual(frame.sample(0, 1, east), east, 'or pushed another way');
  // The same with the real rider: in the refuge the picture turns about, and Down still leads on until he lets go.
  l.dispose(); const turned = new Level(scene, { id: 'turned', name: 'Turned', data: { ...level, spawn: [0, .1, -126], components: [level.components[0], level.components[1], { t: 'zone', p: [0, 0, -210], s: [24, 20, 140], dir: 'S' }, ...Array.from({ length: 41 }, (_, i) => ({ t: 'camnode', p: [0, 0, -380 + i * 10], radius: 0 }))] } });
  for (const [how, extra] of [['on foot', {}], ['on the board', { jumpHeld: true }]]) {
    player.respawn(turned, true); const ride = (seconds, input) => { for (let i = 0; i < seconds * 60; i++) { player.step(1 / 60, makeInput({ ...input, ...extra }), turned); turned.update(1 / 60, player.pos); } return player.pos.z; };
    const inside = ride(3.4, { moveY: -1 }); assert.ok(inside < -148, `${how}: held through the turn he goes on (${inside.toFixed(1)})`); ride(.3, {}); const pushed = ride(.2, { moveY: -1 }), later = ride(2.2, { moveY: -1 });
    assert.ok(later > pushed + (how === 'on foot' ? 5 : -14), `${how}: pushed again, Down means what the picture shows (${pushed.toFixed(1)} to ${later.toFixed(1)})`);
  }
  turned.dispose(); console.log('set pieces: data rules, arrivals, departures, bursts, a second boulder, machinery, retries, skips, the editor, the stone\'s reach and pace and the held stick hold');
});

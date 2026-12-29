// In a boulder chase a slow bump can stop the rider and turn him round. With the stick still pointing ahead and Jump held
// his board has to pivot under him and go: standing there, he would only wait for the boulder. Old recordings keep the old rule.
import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';
await withSkateRuntime(async ({ server, scene, player, level: stock }) => {
  const { Level } = await server.ssrLoadModule('/src/level.ts'), { setGeometryReplayPolicy, GEOMETRY_POLICY } = await server.ssrLoadModule('/src/footMovementPolicy.ts'); stock.dispose(); player.endlessDeaths = true;
  const box = (nm, [x, y, z], [w, h, d]) => { const v = []; for (const [i, j, k] of [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]) v.push(i * w / 2, j * h / 2, k * d / 2);
    return { t: 'mesh', p: [x, y, z], vertices: v, indices: [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 3, 7, 6, 3, 6, 2, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 0, 4, 7, 0, 7, 3], solidSides: true, edgeGrinding: false, invisible: true, castShadow: false, tex: 'solid', color: '#ffffff', nm, cue: { by: 'runner', zone: [0, 3, 0, 20, 10, 12], delay: 3, seconds: .1, quake: 0, dust: 0, to: { move: [0, -60, 0] }, gone: true } }; };
  const at = z => [0, 0, z], path = Array.from({ length: 61 }, (_, i) => at(20 - i * 10)), data = { v: 1, name: 'About turn', spawn: [0, .1, 0], killY: -40, boulderChase: { path, radius: 6, speed: 20, headStart: 27, shelters: [{ entry: at(-300), exit: at(-330) }], releases: [{ from: at(5), at: at(-280), drop: 0 }, null], shots: [{ at: at(0), distance: 30, height: 8 }] },
    components: [{ t: 'platform', p: [0, -.5, -240], s: [24, 1, 560] }, { t: 'gate', p: at(-500) }, ...Array.from({ length: 52 }, (_, i) => ({ t: 'camnode', p: at(-500 + i * 10), radius: 0 })), // (the lens looks back at him: up on the stick is the way he came)
      box('Ahead', [0, 2.5, -3.1], [6.4, 5, .8]), box('Left', [-2.9, 2.5, -.2], [.8, 5, 6.6]), box('Right', [2.9, 2.5, -.2], [.8, 5, 6.6])] };
  const ride = policy => { setGeometryReplayPolicy(policy); const level = new Level(scene, { id: 'about-turn', name: 'About turn', data }); player.respawn(level, true, false); let was = null; for (let i = 0; i < 420; i++) { const input = makeInput({ moveX: .02, moveY: -1, jumpHeld: true, jumpPressed: i === 0 }); const f = player.inputBasis(level), q = Math.hypot(f.x, f.z) || 1; player.camDir.set(f.x / q, 0, f.z / q); player.step(1 / 60, input, level); level.update(1 / 60); if (i === 170) was = [player.speed, player.axisF.z]; } const z = player.pos.z; level.dispose(); setGeometryReplayPolicy(GEOMETRY_POLICY); return { z, was }; };
  const old = ride(GEOMETRY_POLICY - 1), now = ride(GEOMETRY_POLICY);
  assert.ok(Math.abs(old.was[0]) < 1 && old.was[1] > 0, `the bump has turned him round and he stands (${old.was})`);
  assert.ok(old.z > -6, `by the old rule he goes on standing there (${old.z})`); assert.ok(now.z < -25, `now he turns on the spot and is off (${now.z})`);
  console.log('about turn: a rider whom a bump had turned round goes on ahead');
});

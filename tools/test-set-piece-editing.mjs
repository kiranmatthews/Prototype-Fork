// A set piece turned, scaled or given a yaw in the level editor stays one thing with its trigger, its hinge and its route,
// and a wheel with its buckets. Uses the editor's own methods, on parts of Ripcord River (Grey Box).
//
//   node tools/test-set-piece-editing.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { withSkateRuntime } from './jungle-cup-harness.mjs';

const parts = JSON.parse(readFileSync(new URL('../src/levels/ripcord-river-greybox.json', import.meta.url), 'utf8')).components, clone = value => JSON.parse(JSON.stringify(value));
const road = [{ t: 'platform', p: [0, -.5, 0], s: [60, 1, 60] }, { t: 'gate', p: [0, 0, -8] }], level = pieces => ({ v: 1, name: 'Editing', spawn: [0, .1, 0], killY: -300, components: [...road, ...pieces] });

await withSkateRuntime(async ({ server, scene, level: stock }) => {
  const { Editor } = await server.ssrLoadModule('/src/editor.ts'), { Level, normalizeCustomLevelData: normal } = await server.ssrLoadModule('/src/level.ts'), { Vector3 } = await server.ssrLoadModule('/node_modules/three/build/three.module.js'); stock.dispose();
  /** The pieces after `edit`, with all of them selected; the level they are in must still be accepted. */
  const edited = (pieces, edit) => { const editor = Object.assign(Object.create(Editor.prototype), { data: level(clone(pieces)), sel: pieces.map((_, i) => i + road.length), commit: () => true, renderProps() {} });
    edit(editor); assert.ok(normal(clone(editor.data)), 'the level is refused afterwards'); return editor.data.components.slice(road.length); };
  const near = (a, b, why, by = .011) => { assert.equal(a.length, b.length, why); a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= by, `${why}: ${a} is not ${b}`)); };

  // --- a boulder's route ---
  const stone = parts.find(c => c.t === 'stone' && c.pts.length > 4), quarter = ([x, y, z]) => [stone.p[0] + z - stone.p[2], y, stone.p[2] - (x - stone.p[0])];
  const [turned] = edited([stone], e => e.rotateSelection(90)); turned.pts.forEach((point, i) => near(point, quarter(stone.pts[i]), 'the route turns about the stone')); near(turned.cue.zone.slice(0, 3), quarter(stone.cue.zone), 'and so does its trigger');
  assert.deepEqual(edited([stone], e => { e.rotateSelection(90); e.rotateSelection(-90); })[0].pts, stone.pts, 'there and back is where it was');
  const [grown] = edited([stone], e => e.applyScaleNoCommit(1.1, 1.1, 1.1, new Vector3(...stone.p))); grown.pts.forEach((point, i) => near(point, stone.pts[i].map((v, k) => stone.p[k] + (v - stone.p[k]) * 1.1), 'the route grows from the same point'));
  const { radius: _, ...plain } = stone; assert.ok(Math.abs(edited([plain], e => e.applyScaleNoCommit(1.01, 1.01, 1.01, new Vector3(...stone.p)))[0].radius - 4.04) < .01, 'a boulder with no radius given is 4 m, in play and in the editor');

  // --- a hinge: the yaw field does what the button does ---
  const hinged = parts.find(c => c.t === 'mesh' && c.cue?.from?.pivot && c.cue.from.turn && c.cue.zone); assert.ok(hinged);
  const [button] = edited([hinged], e => e.rotateSelection(90)), [typed] = edited([hinged], e => e.setYaw(e.data.components[road.length], (hinged.yaw ?? 0) + 90));
  near(typed.cue.zone, button.cue.zone, 'trigger'); near(typed.cue.from.pivot, button.cue.from.pivot, 'hinge'); near(typed.cue.from.axis, button.cue.from.axis, 'axis', 1e-9); near([typed.yaw, ...typed.p], [button.yaw, ...button.p], 'and the piece itself');
  const slanted = edited([hinged], e => { e.setYaw(e.data.components[road.length], 30); e.setYaw(e.data.components[road.length], hinged.yaw ?? 0); })[0]; near(slanted.cue.from.pivot, hinged.cue.from.pivot, 'back again', .03);

  // --- a wheel carries its buckets, whichever way it is turned ---
  const wheel = parts.find(c => c.turning && c.nm === 'Great wheel'), buckets = parts.filter(c => c.t === 'mover' && c.orbit); assert.ok(wheel && buckets.length === 8);
  const here = [wheel, ...buckets].map(c => ({ ...c, p: [c.p[0] - wheel.p[0], c.p[1] - wheel.p[1] + 40, c.p[2] - wheel.p[2] - 30] }));
  /** Where the buckets hang (`base`: the middle of a deck's top) in the wheel's own turning frame, at several moments. Together they go round only if that never changes. */
  const seen = pieces => { const l = new Level(scene, { id: 'wheel', name: 'Wheel', data: level(clone(pieces)) }), hub = l.setPieces.wheels[0].mesh, decks = pieces.filter(c => c.t === 'mover'), out = [];
    for (const t of [1, 3, 7, 12]) { while (l.time < t) l.update(1 / 60); const back = hub.quaternion.clone().invert(); out.push(l.movers.map((m, i) => m.mesh.position.clone().add(new Vector3(0, decks[i].s[1] / 2, 0)).sub(hub.position).applyQuaternion(back).toArray())); } l.dispose(); return out; };
  const steady = (what, pieces, rim) => { const [first, ...later] = seen(pieces); for (const moment of later) moment.forEach((at, i) => near(at, first[i], `${what}: bucket ${i} leaves its place on the wheel`, .12)); for (const at of first) assert.ok(Math.abs(Math.hypot(...at) - rim) < .3, `${what}: ${Math.hypot(...at).toFixed(1)} m from the axle, not ${rim}`); };
  const reach = Math.hypot(...seen(here)[0][0]); steady('as authored', here, reach);
  for (const turns of [[90], [-90], [90, 90], [-90, -90, -90]]) steady(`turned by ${turns.join(' and ')}`, edited(here, e => turns.forEach(deg => e.rotateSelection(deg))), reach);
  steady('grown by half', edited(here, e => e.applyScaleNoCommit(1.5, 1.5, 1.5, new Vector3(0, 40, -30))), reach * 1.5);

  // --- a ferry on a slant: it swings along both directions at once ---
  const { kineticPose } = await server.ssrLoadModule('/src/kineticPlatforms.ts'), at = (c, time) => { const axis = new Vector3(+(c.axis === 'x'), +(c.axis === 'y'), +(c.axis === 'z')).multiplyScalar(c.travelSign ?? 1), out = new Vector3(); kineticPose(new Vector3(), axis, c.amp, c.speed, c.phase, time, c.orbit, out); return out.toArray(); };
  for (const ferry of [{ axis: 'x', amp: 8.9, orbit: [0, 1.4], phase: -Math.PI / 2, travelSign: -1 }, { axis: 'x', amp: 1.1, orbit: [0, 8.9], phase: -Math.PI / 2 }, { axis: 'x', amp: 5, orbit: [2, 3], phase: .7 }, { axis: 'y', amp: 0, orbit: [6, 2.4], phase: .4 }, { axis: 'z', amp: 0, orbit: [6, 2.4], phase: .4 }])
    for (const turns of [[90], [-90], [90, 90], [90, 90, 90], [90, -90]]) { const before = { t: 'mover', p: [0, 6, 0], s: [4, 1, 4], speed: .62, ...ferry }, [after] = edited([before], e => turns.forEach(deg => e.rotateSelection(deg)));
      for (const time of [0, 1.3, 4, 7.7]) near(at(after, time), turns.reduce(([x, y, z], deg) => deg === 90 ? [z, y, -x] : [-z, y, x], at(before, time)), `${JSON.stringify(ferry)} turned by ${turns.join(' and ')} at ${time} s`, 1e-6); }
  console.log('PASS a boulder\'s route, a hinge, a wheel with its buckets and a ferry on a slant hold together when they are turned, scaled and given a yaw');
});

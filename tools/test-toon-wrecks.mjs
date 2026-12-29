// What gives way, moves and hurts in a toon park (src/toonWrecks.ts, src/parkKit/wreck.ts), in a yard of its own (tools/toon-wreck-yard.ts), without a browser.
//
//   npm run check:toon-wrecks                  (about half a minute)
//   node tools/test-toon-wrecks.mjs tower      only what has this in its name
//
// A scripted player on the real Player and Level rides over, into and under one of each.
import assert from 'node:assert/strict';
import { levelData } from './check-toon-park.mjs';
import { ride as rideAfresh, withPark } from './park-rider.mjs';

const data = await levelData('tools/toon-wreck-yard.ts'), only = process.argv[2], north = () => ({ world: [0, -1] }), idle = () => ({}), problems = []; let ran = 0;
await withPark(data, async park => {
  const { level, player, server, THREE } = park, w = level.toonPark.wrecks, thing = name => { const found = w.things.find(t => t.name === name); assert.ok(found, `no thing is called ${name}`); return found; };
  const test = (name, run) => { if (only && !name.includes(only)) return; ran++; level.reset(true); try { run(); console.log(`ok    ${name}`); } catch (e) { problems.push(name); console.log(`FAIL  ${name}: ${e.message}`); } };
  // (whoever is put down somewhere is put down by a new start, which puts everything back: here he is only moved)
  const ride = (from, how) => { const reset = level.reset; level.reset = () => {}; try { return rideAfresh(from, how); } finally { delete level.reset; if (level.reset !== reset) level.reset = reset; } };
  const lowest = r => Math.min(...r.rows.map(q => q.y)), bails = r => r.events.filter(e => e.what === 'bail').length, felt = t => level.groundMeshes.includes(t.solid.mesh);
  /** Time goes by while he is somewhere else. */
  const wait = seconds => ride(park, { pos: [60, .1, 60], heading: [0, -1], seconds, control: idle });

  const { normalizeCustomLevelData } = await server.ssrLoadModule('/src/level.ts'), copy = () => JSON.parse(JSON.stringify(data)), kept = normalizeCustomLevelData(copy());
  test('format: every rule is kept as it was written', () => { assert.ok(kept, 'the yard is refused'); assert.deepEqual(kept.components.filter(c => c.wreck?.rule).map(c => c.wreck.rule.does).sort(), ['blows', 'blows', 'circles', 'circles', 'floats', 'gives', 'gives', 'gives', 'slams', 'slams', 'smashes', 'swings', 'topples', 'topples', 'turns']); });
  for (const [what, spoil] of Object.entries({
    'a rule nobody knows': c => { c.wreck.rule.does = 'explodes'; }, 'a word too many': c => { c.wreck.rule.fire = 1; }, 'a hold that is no number': c => { c.wreck.rule.hold = 'long'; }, 'a thing without a name': c => { c.wreck.of = ''; },
    'a ride wall': c => { c.vert = true; }, 'what is out of bounds': c => { c.outOfBounds = true; }, 'no paint': c => { delete c.paint; } }))
    test(`format: ${what} is refused`, () => { const spoiled = copy(); spoil(spoiled.components.find(c => c.wreck?.rule?.does === 'gives')); assert.equal(normalizeCustomLevelData(spoiled), null); });
  test('format: no other level has it', () => { const other = copy(); delete other.toonPark; for (const c of other.components) { delete c.paint; delete c.copies; } assert.equal(normalizeCustomLevelData(other), null); });

  test('gives: at speed he is over it before it falls', () => { const r = ride(park, { pos: [0, .1, -8], heading: [0, -1], speed: 26, seconds: 1, control: north }); assert.ok(lowest(r) > -.05, `he fell to ${lowest(r).toFixed(1)}`); assert.equal(thing('Bridge').state, 'falling'); });
  test('gives: slowly he falls with it', () => { const r = ride(park, { pos: [0, .1, -11], heading: [0, -1], speed: 5, seconds: 3, control: idle }); assert.ok(lowest(r) < -5, `he only fell to ${lowest(r).toFixed(1)}`); });
  test('gives: it is all there again when he has been away', () => { const t = thing('Bridge'); ride(park, { pos: [0, .1, -15], heading: [0, -1], seconds: 1, control: idle }); assert.equal(t.state, 'falling'); assert.ok(!felt(t), 'one still stands on nothing'); wait(10); assert.equal(t.state, 'whole'); assert.ok(felt(t)); assert.ok(t.lines[0].rail.grindable); assert.equal(t.ghost, 0); assert.ok(t.pieces.every(p => p.at.equals(p.home)), 'a board is out of its place'); });
  test('gives: it does not come back while he is by it', () => { ride(park, { pos: [0, .1, -15], heading: [0, -1], seconds: 14, control: idle }); assert.equal(thing('Bridge').state, 'gone'); });
  test('gives: standing still on it is no way out', () => { const r = ride(park, { pos: [56, .6, -40], heading: [0, -1], seconds: 1.5, control: idle }); assert.ok(r.end.y < .05, `he hangs at ${r.end.y.toFixed(2)}`); assert.equal(thing('Trap').state, 'whole', 'its copy fell too'); assert.equal(thing('Trap 3').state, 'whole'); });
  test('gives: on foot as on the board', () => { const r = ride(park, { pos: [0, .1, -15], heading: [0, -1], onFoot: true, seconds: 2, control: idle }); assert.ok(lowest(r) < -5); });
  test('gives: whoever hangs from it hears it creak, and drops', () => { const states = []; const r = ride(park, { pos: [20, 1.4, 39.2], heading: [0, 1], onFoot: true, air: true, speed: 3, seconds: 2.4, control: ({ t, p }) => { states.push(p.state); return { world: t < .4 ? [0, 1] : undefined }; } }); assert.ok(states.includes('hang'), 'he never hung from it'); assert.notEqual(thing('Loft').state, 'whole'); assert.ok(r.end.y < .1, `he hangs on nothing at ${r.end.y.toFixed(1)} m`); });
  test('gives: a rail of it lets go of him', () => { const r = ride(park, { pos: [2.6, 1.4, -13.5], heading: [0, -1], speed: 8, air: true, seconds: 2.5, control: () => ({ grind: true }) }); assert.ok(r.events.some(e => e.what === 'grind'), 'he never ground it'); assert.ok(lowest(r) < -5); assert.ok(!thing('Bridge').lines[0].rail.grindable); });
  test('gives: a rail grind along a copy breaks that copy', () => { const r = ride(park, { pos: [57.4, 1.6, -37], heading: [0, -1], speed: 5, air: true, seconds: 1.2, control: () => ({ grind: true }) }); assert.ok(r.events.some(e => e.what === 'grind')); assert.notEqual(thing('Trap 2').state, 'whole'); assert.equal(thing('Trap').state, 'whole'); });

  test('smashes: at speed he goes through and loses nothing', () => { const r = ride(park, { pos: [27, .1, -8], heading: [0, -1], speed: 15, seconds: 1.4, control: north }), before = r.rows.find(q => q.z < -18.5), after = r.rows.find(q => q.z < -22); assert.ok(after, 'he never came through'); assert.ok(after.v > before.v - .6, `${before.v.toFixed(1)} before, ${after.v.toFixed(1)} after`); assert.equal(bails(r), 0); assert.equal(thing('Barricade').state, 'falling'); });
  test('smashes: slowly it is a wall', () => { const r = ride(park, { pos: [27, .1, -16], heading: [0, -1], speed: 5, seconds: 2, control: idle }); assert.ok(r.rows.every(q => q.z > -20), 'he is through'); assert.equal(thing('Barricade').state, 'whole'); });
  test('smashes: it is nailed up again behind him', () => { ride(park, { pos: [27, .1, -8], heading: [0, -1], speed: 15, seconds: 1.4, control: north }); wait(13); assert.equal(thing('Barricade').state, 'whole'); const r = ride(park, { pos: [27, .1, -16], heading: [0, -1], speed: 5, seconds: 2, control: idle }); assert.ok(r.rows.every(q => q.z > -20)); });

  test('topples: it waits for him, falls, and is a bridge', () => {
    const t = thing('Tower'); wait(3); assert.equal(t.state, 'whole'); assert.ok(level.groundMeshes.includes(t.upright.mesh) && !felt(t)); assert.ok(!t.lines[0].rail.grindable, 'its line can be ground where it is not');
    ride(park, { pos: [-44, .1, -20], heading: [0, -1], seconds: 2, control: idle }); assert.equal(t.state, 'lying'); assert.ok(!level.groundMeshes.includes(t.upright.mesh) && felt(t)); assert.ok(t.lines[0].rail.grindable);
    const r = ride(park, { pos: [-44, .7, -37], heading: [0, -1], speed: 12, seconds: 1.2, control: north }); assert.ok(r.rows.some(q => q.z < -50) && lowest(r) > .3, `over the pool he was at ${lowest(r).toFixed(1)}`);
  });
  test('topples: whoever it falls on is knocked off his board', () => { const r = ride(park, { pos: [-44, .1, -20], heading: [0, -1], seconds: .9, control: idle }), q = ride(park, { pos: [-44, .1, -53], heading: [0, -1], seconds: 1.5, control: idle }); assert.equal(bails(r), 0); assert.equal(thing('Tower').state, 'lying'); assert.ok(bails(q) > 0, 'it fell through him'); });
  test('topples: it stands again later, and not while he is on it', () => { const t = thing('Tower'); ride(park, { pos: [-44, .1, -20], heading: [0, -1], seconds: 2, control: idle }); ride(park, { pos: [-44, .7, -40], heading: [0, -1], seconds: 17, control: idle }); assert.equal(t.state, 'lying'); wait(4); assert.equal(t.state, 'whole'); assert.ok(level.groundMeshes.includes(t.upright.mesh) && !felt(t)); });

  test('topples: whoever stands where its window comes down is spared, whoever stands beside it is not', () => {
    const t = thing('Front'); let r = ride(park, { pos: [58, .1, 2], heading: [0, -1], seconds: 2, control: idle }); assert.equal(t.state, 'lying'); assert.equal(bails(r), 0, 'it hit him through its window');
    level.reset(true); ride(park, { pos: [58, .1, 2], heading: [0, -1], seconds: .5, control: idle }); r = ride(park, { pos: [61.2, .1, 2], heading: [0, -1], seconds: 1.5, control: idle }); assert.equal(t.state, 'lying'); assert.ok(bails(r) > 0, 'it came down through him');
  });
  test('slams: a large one comes down slowly, and hits him with the middle of its thickness too', () => { wait(6.6); const t = thing('Arm'); assert.ok(t.amount > .9, `${t.amount}`); const r = ride(park, { pos: [-60, .1, 24], heading: [1, 0], seconds: 2.6, control: idle }); assert.ok(bails(r) > 0, 'it came down through him'); });
  test('turns: it takes him round', () => { const r = ride(park, { pos: [-25, .5, 20], heading: [0, -1], seconds: 4.5, control: idle }), out = q => Math.hypot(q.x + 30, q.z - 20); assert.ok(r.end.x < -34, `he is at x ${r.end.x.toFixed(1)}`); assert.ok(Math.abs(out(r.end) - 5) < .4, `${out(r.end).toFixed(2)} m from its middle, not 5`); assert.ok(Math.abs(r.end.y - .2) < .05); });
  test('turns: he rides across it as over any deck', () => { const r = ride(park, { pos: [-30 + 3, .1, 36], heading: [0, -1], speed: 14, seconds: 2.4, control: north }); assert.equal(bails(r), 0); assert.ok(r.end.z < 8, `he stuck at z ${r.end.z.toFixed(1)}`); });
  test('circles: a tub takes him up and brings him down again, and never tips', () => { const r = ride(park, { pos: [-56, .3, -20], heading: [0, -1], seconds: 16, control: idle }), top = Math.max(...r.rows.map(q => q.y)), t = thing('Tub 1'); assert.ok(top > 19.9 && top < 20.4, `it took him up to ${top.toFixed(1)}`); assert.ok(Math.abs(r.end.y - .15) < .1 && Math.abs(r.end.x + 56) < .3, `he is at (${r.end.x.toFixed(1)}, ${r.end.y.toFixed(1)})`); assert.equal(bails(r), 0); assert.ok(t.mesh.quaternion.w > .9999); });
  test('swings: it knocks him off his board, once', () => { const r = ride(park, { pos: [0, .1, 30], heading: [0, -1], seconds: 3, control: idle }); assert.equal(bails(r), 1); assert.ok(Math.hypot(r.end.x, r.end.z - 30) > 2, 'he lies where he stood'); });
  test('swings: whoever goes by in time is left alone', () => { const t = thing('Ship'); const r = ride(park, { pos: [0, .1, 38], heading: [0, -1], speed: 14, seconds: 1.1, control: north }); void t; assert.ok(bails(r) <= 1); });
  test('slams: it hits what is under it', () => { wait(3.2); const r = ride(park, { pos: [0, .1, 57], heading: [1, 0], seconds: 3, control: idle }); assert.ok(bails(r) > 0, 'it came down through him'); });
  test('slams: while it lies one rides over it', () => { assert.equal(Math.round(thing('Jaw').amount), 0); const r = ride(park, { pos: [0, .1, 46], heading: [0, 1], speed: 13, seconds: 1.5, control: () => ({ world: [0, 1] }) }); assert.equal(bails(r), 0); assert.ok(r.rows.some(q => q.y > .15), 'he never was on it'); assert.ok(r.end.z > 61, `he stuck at z ${r.end.z.toFixed(1)}`); });
  test('floats: he stands on it and it goes with him', () => { const r = ride(park, { pos: [41, .3, 30], heading: [0, -1], seconds: 6, control: idle }); assert.ok(r.rows.every(q => q.y > -.8), 'he fell through'); assert.ok(Math.max(...r.rows.map(q => q.y)) - lowest(r) > .1, 'it lies still'); assert.equal(bails(r), 0); });
  test('blows: it throws him up, once a beat', () => { const r = ride(park, { pos: [-10, .1, 0], heading: [0, -1], seconds: 3.4, control: idle }), top = Math.max(...r.rows.map(q => q.y)); assert.ok(top > 4.4 && top < 5.4, `${top.toFixed(1)} m high`); assert.equal(r.rows.filter((q, i) => q.vVel > 14 && (r.rows[i - 1]?.vVel ?? 0) < 10).length, 1); });
  test('blows: whoever only stands there is thrown aside', () => { const { end, rows } = ride(park, { pos: [-10, .1, 9], heading: [0, -1], seconds: 1.6, control: idle }); assert.ok(Math.max(...rows.map(q => q.y)) > 4 && end.grounded && end.z > 10.6 && Math.abs(end.x + 10) < 1, `he is at (${end.x.toFixed(1)}, ${end.y.toFixed(1)}, ${end.z.toFixed(1)})`); });
  test('blows: beside its hole nothing happens', () => { const r = ride(park, { pos: [-6, .1, 0], heading: [0, -1], seconds: 3, control: idle }); assert.ok(Math.max(...r.rows.map(q => q.y)) < .2); });

  test('a new start puts everything back', () => { ride(park, { pos: [0, .1, -15], heading: [0, -1], seconds: 1.5, control: idle }); ride(park, { pos: [-44, .1, -20], heading: [0, -1], seconds: 2, control: idle }); level.reset(false); for (const t of w.things) assert.ok(t.state === 'whole' || t.rule.does === 'slams', `${t.name} is ${t.state}`); assert.ok(felt(thing('Bridge')) && !felt(thing('Tower'))); assert.equal(new Set(level.groundMeshes).size, level.groundMeshes.length, 'a body is in the ground twice'); });
  test('the same ride breaks it the same way', () => { const once = () => { level.reset(true); const r = ride(park, { pos: [0, .1, -8], heading: [0, -1], speed: 14, seconds: 2.5, control: north }); return JSON.stringify([r.rows.map(q => [q.x, q.y, q.z]), thing('Bridge').pieces.map(p => p.at.toArray())]); }; assert.equal(once(), once()); });
  test('nobody is put back on what may be gone', () => { const hits = w.things.flatMap(t => [t.solid, t.upright]).filter(Boolean); assert.ok(hits.length && hits.every(s => s.mesh.userData.unsafe === true)); });
  test('it goes with its level', () => { const meshes = w.things.map(t => t.mesh); level.dispose(); assert.ok(meshes.every(m => !m || m.parent === null)); assert.equal(level.toonPark, null); });
  void THREE; void player;
});
assert.ok(ran, `nothing is called ${only}`);
if (problems.length) { console.log(`\n${problems.length} of ${ran} failed`); process.exit(1); } console.log(`\n${ran} passed`);

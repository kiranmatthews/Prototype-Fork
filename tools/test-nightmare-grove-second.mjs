// Nightmare Grove behind the bridge, played: nine fields, and in each of them who does what the paper says gets across, who does not is dead,
// and nobody dies of what he could not know. Real Level and Player, stick and buttons only. (The first ten: test-nightmare-grove.mjs.)
//   node tools/test-nightmare-grove-second.mjs            everything (for a focused check, select just the parts below)
//   node tools/test-nightmare-grove-second.mjs 12 15      only these fields; `yard`: the pipes to practise on; `end`: from the ravine to the gate, and the bounds;
//                                                         `crossings`: side routes and pit retries; `whole`: from spawn to gate
import assert from 'node:assert/strict';
import { asker, withGrove } from './nightmare-grove-pilot.mjs';
import { crossSpan, rideAll } from './nightmare-grove-ride.mjs';

const asked = asker(process.argv.slice(2));
await withGrove(async g => {
  const { p, l, m, data, buried, fields, land, FIELDS, px, at, cx, across, near, dead, idle, step, start, anew, toward, go, hop, balance, hopAside, spent } = g, F = id => FIELDS[id - 1], V = f => at() - f.from;
  assert.equal(FIELDS.length, 19);
  const solid = f => data.components.filter(c => c.grp === 100 + f.id && c.t === 'mesh' && c.solid !== false && c.tex === 'solid').map(c => ({ x: across(c), v: -c.p[2] - f.from }));
  /** Nobody gets over it who does not know where to put his feet: runs, plain jumps, two jumps and a spin, from the logs, on every line. */
  const nobody = (f, lines) => { for (const x of lines) for (const how of ['run', 'jump', 'two']) { anew(x, f.from - 7); let air = 0, tap = 0, press = 0; for (let i = 0; i < 700 && !dead() && at() < f.to + 1; i++) { if (p.grounded) { air = tap = 0; if (how !== 'run' && V(f) > -1.1 && press <= 0) press = 14; } else air++; const second = how === 'two' && air > 22 && tap++ < 3; press--; step({ moveX: Math.max(-1, Math.min(1, (x - px()) * 1.5)), moveY: 1, jumpHeld: press > 0 || second, spinHeld: how === 'two' && air > 44 }); } assert.ok(dead(), `${f.name}: nobody gets across by a ${how} at x ${x}`); } };

  // ---- the pipes to practise on
  if (asked('yard')) {
    const y = l.rails.filter(q => -q.points[0].z > m.FOOT && -q.points[0].z < m.FOOT + 30); assert.equal(y.length, 2);
    anew(-1.7, m.FOOT + 2); for (let i = 0; i < 200 && !p.grindRail; i++) step({ ...toward(-1.7, at() + 3), grindHeld: at() > m.FOOT + 5 }); assert.equal(p.grindRail, y[0]); while (at() < m.FOOT + 17) step({ moveX: balance(), moveY: 0, grindHeld: true }); assert.ok(hopAside(1)); assert.equal(p.grindRail, y[1], 'from the one on to the other');
    anew(3.6, m.DESCENT + 44); let ridden = false; for (let i = 0; i < 400 && !dead(); i++) { step({ ...toward(3.6, at() + 3), grindHeld: at() > m.DESCENT + 50 }); ridden ||= !!p.grindRail; } assert.ok(ridden && !dead(), 'and one beside the way down');
    console.log('the pipes to practise on: ridden');
  }

  // ---- 11: the right rail
  if (asked(11)) {
    const f = F(11), pipes = f.plan.rails, rails = data.components.filter(c => c.t === 'rail' && c.grp === 111);
    assert.equal(rails.length, pipes.length); for (const q of pipes) { const c = rails.find(c => Math.abs(across(c) - q.x) < .01 && Math.abs(-c.p[2] - f.from - q.from) < .01); assert.equal(c.minefieldTrap === undefined, q.right, `the pipe at ${q.x}, ${q.from} is wired just when there is a cross on it`); }
    for (const runUp of [6, 40]) { anew(0, f.from - runUp); const turns = [[10.5, -1], [21.5, 1], [32.5, 1]]; for (let i = 0; i < 1500 && !dead() && V(f) < 48; i++) { if (p.grindRail) { if (turns.length && V(f) > turns[0][0]) { hopAside(turns.shift()[1]); continue; } step({ moveX: balance(), moveY: 0, grindHeld: true }); } else step({ ...toward(0, at() + 3), grindHeld: V(f) > -4, jumpHeld: runUp > 20 && V(f) < -26 }); }
      assert.ok(!dead() && V(f) > 47, `${f.name}: along the arrows he gets across, from ${runUp} m`); assert.equal(turns.length, 0); assert.deepEqual(spent(11), [], 'and nothing clicks'); }
    // Approach on foot without pressing Grind. The wire answers only when his feet catch a marked pipe.
    for (const { x, right } of pipes.filter(q => q.from < 0)) {
      anew(x, f.from - 8);
      for (let i = 0; i < 130 && !p.tightropeWalking; i++) {
        assert.equal(spent(f.id).length, 0, 'no click in the air');
        step({ ...toward(x, at() + 3), jumpHeld: V(f) > -5.4 && V(f) < -4.9 });
      }
      assert.ok(p.tightropeWalking && !p.grindRail, 'caught the pipe on foot');
      assert.equal(spent(f.id).some(c => c.state === 'lit'), !right, 'the same wires answer a walk and a grind');
      const escape = !right && x < 0;
      for (let i = 0; i < 120 && !dead(); i++) {
        if (escape && i >= 18) step({ moveX: Math.abs(px()) > .18 ? -Math.sign(px()) : 0, moveY: .45, jumpHeld: i < 23 });
        else step({ moveX: 0, moveY: 1 });
      }
      if (right) assert.equal(spent(f.id).length, 0, 'a walk down the safe pipe stays quiet');
      if (escape) assert.ok(p.tightropeWalking && Math.abs(px()) < .2, 'a sideways hop beats the fuse');
      assert.equal(dead(), !right && !escape, 'the wire reaches a walker who stays on the wrong pipe');
    }
    // On foot, leave each pipe earlier than a grind would. A double jump
    // carries him to the next one even on a short balance window.
    anew(0, f.from - 8);
    for (let i = 0; i < 130 && !p.tightropeWalking; i++)
      step({ ...toward(0, at() + 3), jumpHeld: V(f) > -3.8 && V(f) < -2.9 });
    for (const [v, x, side, landing] of [[5.5, 0, -1.7, 14.1], [16.5, -1.7, 0, 25.1], [27.5, 0, 1.7, 36.1], [38.5, 1.7, 0, 48.5]]) {
      assert.ok(p.tightropeWalking && Math.abs(px() - x) < .12, 'on the safe pipe');
      for (let i = 0; i < 160 && V(f) < v; i++) step({ moveX: 0, moveY: 1 });
      const to = f.from + landing;
      for (let i = 0; i < 94 && !dead(); i++) {
        step({ ...toward(side, to, Math.min(1, near(side, to) / .9)), jumpHeld: i < 11 || i >= 34 && i < 37 });
        if (i > 12 && (p.tightropeWalking || p.grounded)) break;
      }
    }
    assert.ok(p.grounded && !dead() && !p.isBailing && V(f) > 47, 'on the far bank without Grind');
    assert.deepEqual(spent(11), [], 'the whole path is quiet on foot');
    // A wrong one: it clicks when he is on it. Whoever hops off it on to his neighbour lives; whoever stays on it does not.
    for (const late of [14, 24, 32, 999]) { anew(3.4, f.from - 6); let on = -1, late_ = null; for (let i = 0; i < 400 && !dead() && V(f) < 13; i++) { if (p.grindRail && on < 0) on = i; if (on >= 0 && i === on + late) { hopAside(-1); late_ = 0; break; } step(p.grindRail ? { moveX: balance(), moveY: 0, grindHeld: true } : { ...toward(3.4, at() + 3), grindHeld: V(f) > -4 }); } assert.ok(spent(11).length > 3, 'it is heard'); for (let i = 0; i < 120 && !dead() && V(f) < 23; i++) { if (p.grindRail && late_ === 0 && V(f) > 10.6) { late_ = 1; hopAside(-1); continue; } step({ moveX: p.grindRail ? balance() : 0, moveY: 0, grindHeld: true }); } assert.equal(dead(), late > 100, late > 100 ? 'who stays on a wired pipe goes up with it' : `hopping off it ${(late / 60).toFixed(2)} s after the catch is in time`); }
    // Whoever comes off a pipe has a second to get up again, and does it with Jump and Grind.
    anew(0, f.from - 6); for (let i = 0; i < 300 && !p.grindRail; i++) step({ ...toward(0, at() + 3), grindHeld: V(f) > -4 }); for (let i = 0; i < 300 && !p.grounded && !dead(); i++) step({ moveX: 0, moveY: 0 , grindHeld: true }); assert.ok(p.grounded && !dead() && spent(11).length); for (let i = 0; i < 18; i++) step({ moveX: 0, moveY: .4 }); for (let i = 0; i < 40 && !p.grindRail && !dead(); i++) step({ moveX: 0, moveY: .6, jumpHeld: i < 3, grindHeld: i > 6 }); assert.ok(p.grindRail && !dead(), 'back up in time');
    for (const x of [-5, -4.2, -1.7, -.9, .9, 1.7, 4.2, 5]) for (const jumps of [false, true]) { if (jumps && Math.abs(x) === 1.7) continue; /* (there he comes down on a pipe) */ anew(x, f.from - 7); for (let i = 0; i < 500 && !dead() && V(f) < 47; i++) step({ moveX: Math.max(-1, Math.min(1, (x - px()) * 1.5)), moveY: 1, jumpHeld: jumps && i % 40 < 12 }); assert.ok(dead() && V(f) < 20, `on foot at x ${x} nobody gets far (${V(f).toFixed(1)})`); }
    console.log('11 the right rail: played');
  }

  // ---- 12 and 15: stumps
  for (const id of [12, 15]) if (asked(id)) {
    const f = F(id), all = f.plan.stones, way = all.filter(q => q.right), bodies = solid(f);
    for (const q of all) assert.equal(bodies.some(b => Math.hypot(b.x - q.x, b.v - q.v) < .01), q.right, `${f.name}: the stump at ${q.x}, ${q.v} bears him just when his boots are on it`);
    // They are alike: the same thing, of the same size, and nothing shines out of either.
    const seen = buried.list.filter(c => c.field === id && c.data.cover); assert.equal(seen.length, all.length); assert.ok(seen.every(c => c.data.cover === 'stump' && !c.nitro && c.data.show === undefined));
    // From where he stands a plain hop with the stick held (5.1 m) comes down well inside of the next one, and of the wrong one just as well.
    [[way[0].x * .5, -.4], ...way.map(q => [q.x, q.v])].forEach(([x, v], i) => { for (const q of [way[i], ...all.filter(q => !q.right && q.v > v + 1 && Math.hypot(q.x - x, q.v - v) < 6)]) if (q) { const far = Math.hypot(q.x - x, q.v - v); assert.ok(far > 4.3 && far < 6.3, `${f.name}: ${far.toFixed(2)} m to ${q.x}, ${q.v}`); } });
    anew(way[0].x * .4, f.from - .5); for (const q of way) { assert.ok(hop(q.x, f.from + q.v), `${f.name}: on to the stump at ${q.x}, ${q.v}`); assert.ok(p.pos.y > f.floor + .6); for (let i = 0; i < 20; i++) step(idle); } assert.ok(hop(way[way.length - 1].x * .8, f.to + 1.3)); assert.equal(buried.list.filter(c => c.field === id && c.dud && !c.rotten && c.state === 'spent').length, way.length, 'each knocks once'); assert.deepEqual(spent(id), []);
    // Letting go of the stick as late as when he is down keeps him on it, and all of its face is good to stand on.
    { const q = way[1]; for (const [dx, dv] of [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) { anew(q.x + dx, f.from + q.v + dv, f.floor + .8); for (let i = 0; i < 40; i++) step(idle); assert.ok(!dead() && p.pos.y > f.floor + .6, `${f.name}: he stands ${dx}, ${dv} off its middle`); } anew(way[0].x, f.from + way[0].v, f.floor + .8); let air = 0; for (let i = 0; i < 90; i++) { step({ ...(air && p.grounded ? idle : toward(q.x, f.from + q.v)), jumpHeld: i < 3 }); if (!p.grounded) air++; } assert.ok(!dead() && p.pos.y > f.floor + .6, `${f.name}: he does not slide off it`); }
    // A rotten one: he goes through it, it is dead certain, and it stays broken. It takes nothing else with it.
    for (const q of all.filter(q => !q.right)) { const from = way.filter(w => q.v > w.v + 1 && Math.hypot(w.x - q.x, w.v - q.v) < 5.9)[0]; if (from) { anew(from.x, f.from + from.v, f.floor + .8); hop(q.x, f.from + q.v); } else anew(q.x, f.from + q.v, f.floor + 1.5); for (let i = 0; i < 30 && !dead(); i++) step(idle); assert.ok(dead(), `${f.name}: the stump at ${q.x}, ${q.v} breaks`); const it = seen.find(c => Math.hypot(cx(c) - q.x, -c.pos.z - f.from - q.v) < .1); assert.equal(it.state, 'spent'); l.reset(false); assert.ok(it.found && it.state === 'set'); }
    nobody(f, [-5, -3.6, -2.2, -.9, 0, .9, 2.2, 3.6, 5]);
    // The first sound stump is a normal surface for a standing mount.
    anew(way[0].x, f.from + way[0].v, f.floor + .8);
    for (let i = 0; i < 90 && !p.freeSkate && !dead(); i++) step({ moveX: 0, moveY: 1, jumpHeld: true });
    assert.ok(p.freeSkate, `${f.name}: can push off on a stump`);
    console.log(`${id} ${f.name}: played`);
  }
  if (asked(15)) { // Lightning over that page: the first one falls as he gets to the logs, on every try, and then it goes on.
    const f = F(15), bolt = l.storm.bolts.find(b => b.data.every === 4.2); assert.ok(bolt);
    for (let k = 0; k < 3; k++) { anew(0, f.hall - 6); let first = null; const strikes = []; let known = bolt.strikes; for (let i = 0; i < 1100; i++) { if (at() < f.from - 1) step(toward(0, f.from)); else step(idle); if (bolt.strikes > known) { known = bolt.strikes; strikes.push(i / 60); first ??= at(); } } assert.ok(first > f.hall - 6.5 && first < f.from, 'the first one is his to see'); assert.ok(strikes.length >= 4); for (let i = 1; i < strikes.length; i++) assert.ok(Math.abs(strikes[i] - strikes[i - 1] - 4.2) < .05); }
    const others = l.storm.bolts.filter(b => b !== bolt && !b.cue && [f.from - 12, f.from, f.from + 18, f.to].some(s => Math.hypot(b.at.x - g.bend(s), b.at.z + s) < (b.data.reach ?? 600))); assert.equal(others.length, 0, 'no other lightning over it'); console.log('15 its page is lit every 4.2 seconds');
  }

  // ---- 13: the torn page
  if (asked(13)) {
    const f = F(13); anew(f.plan.route[0][0], f.hall - 1); for (const [x, v] of f.plan.route) assert.ok(go(x, f.from + v), `${f.name}: the way`); assert.deepEqual(spent(13), []);
    // What is gone can be worked out: in every row one of the three is right, and where both that are left are wrong it must be the one that is not there.
    for (let row = 0; row < 9; row++) { const beds = f.plan.beds.filter(b => Math.abs(b.v - (row + .5) * fields.TORN_DEEP) < .01).sort((a, b) => a.x - b.x), gone = row < 5 ? 2 : 0; assert.equal(beds.length, 3); assert.ok(beds.some((b, i) => b.right && i !== gone) || beds[gone].right, `row ${row + 1}`); }
    nobody(f, [-5, -3.5, -1.75, 0, 1.75, 3.5, 5].filter(() => true)); console.log('13 the torn page: played');
  }

  // ---- 14: red is right
  if (asked(14)) {
    const f = F(14), way = f.plan.crates, bodies = solid(f); assert.equal(way.length, 8);
    for (const b of f.plan.beds) { assert.equal(bodies.some(q => Math.hypot(q.x - b.x, q.v - b.v) < .01), b.right); assert.equal(l.crates.some(c => c.tnt && Math.hypot(c.mesh.position.x - g.bend(f.from + b.v) - b.x, -c.mesh.position.z - f.from - b.v) < .1), b.right, 'a red box stands on each that holds, and on no other'); }
    // From box to box, without setting foot on anything else: they throw him just as far as the next one is.
    anew(0, f.from - 3.4); let bounced = 0, before = 0, held = 0; for (let i = 0; i < 1200 && !dead() && !(p.grounded && at() > f.to); i++) { const next = way[bounced] ?? { x: 1.6, v: f.to - f.from + 1.4 }, d = near(next.x, f.from + next.v); step({ ...(d < .12 ? idle : toward(next.x, f.from + next.v, Math.min(1, d / .3))), jumpHeld: V(f) > -.55 && held++ < 3 }); if (before < -3 && p.vVel > 5) bounced++; before = p.grounded ? 0 : p.vVel; } assert.ok(!dead() && at() > f.to, `${f.name}: across by bouncing`); assert.equal(bounced, 8);
    // Or with care: on to the wood beside a box, round it, and on. On all of the wood he is safe, to its very edge.
    for (const q of way) for (const [dx, dv] of [[1.3, 1.3], [-1.3, 1.3], [1.3, -1.3], [-1.3, -1.3], [0, 1.35], [0, -1.35], [1.35, 0], [-1.35, 0]]) { anew(q.x + dx, f.from + q.v + dv, f.floor + .35); for (let i = 0; i < 30; i++) step(idle); assert.ok(!dead(), `${f.name}: at the edge of good wood he lives (${q.x}, ${q.v}; ${dx}, ${dv})`); }
    anew(0, f.from - .5); for (const q of way) { const s = f.from + q.v, side = q.x > 1 ? -1 : 1; for (let i = 0; i < 8; i++) step(idle); assert.ok(hop(q.x, s - 1.05, 4), `${f.name}: on to the wood at ${q.v}`); for (let i = 0; i < 6; i++) step(idle); assert.ok(go(q.x + side * 1.2, s - 1.1, { stay: true, max: 300 }) && go(q.x + side * 1.2, s + 1.1, { stay: true, max: 300 }) && go(q.x, s + 1.16, { stay: true, max: 300 }), `${f.name}: round the box at ${q.v}`); } for (let i = 0; i < 8; i++) step(idle); assert.ok(hop(1.6, f.to + 1.3, 4), `${f.name}: across with care`); assert.ok(l.crates.filter(c => c.tnt && c.mesh.position.z < -f.from && c.mesh.position.z > -f.to).every(c => c.alive && c.fuse === undefined));
    for (const b of f.plan.beds.filter(b => !b.right).slice(0, 6)) { anew(b.x, f.from + b.v, f.floor + 1.2); for (let i = 0; i < 40 && !dead(); i++) step(idle); assert.ok(dead(), `${f.name}: an empty one is no ground (${b.x}, ${b.v})`); }
    // A straight series of short hops used to land on bare earth between every pair of pallets.
    for (const x of [-1, 1].map(side => side * fields.PALLET.across / 2)) {
      anew(x, f.from - .45);
      hop(x, f.from + way[0].v, 4);
      assert.ok(dead(), `the seam at x ${x} is green`);
    }
    nobody(f, [-5.2, -1.65, 1.65, 5.2]); console.log('14 red is right: played');
  }

  // ---- 16: the long line, and the giant
  if (asked(16)) {
    const f = F(16), { lines, trunk } = f.plan, rails = data.components.filter(c => c.t === 'rail' && c.grp === 116); assert.equal(rails.length, 2);
    // Test both banks all the way around the bends, including landings between the visible bundles.
    const beds = buried.list.filter(c => c.field === f.id && c.nitro && c.data.plate && c.data.drawn === false);
    for (let v = 1.5; v < fields.LINE.bare[0] - .5; v += .25) for (const side of [-1, 1]) {
      const s = f.from + v, x = g.bend(s) + side * (land.halfAt(s) - .5);
      assert.ok(beds.some(({ pos, live: [left, right, front, back] }) =>
        x >= pos.x - left && x <= pos.x + right && -s >= pos.z - front && -s <= pos.z + back), `green to the bank at ${x}, ${v}`);
    }
    const body = l.setPieces.bodies.find(b => Math.abs(b.mesh.position.x - g.bend(f.from + trunk.to) - trunk.side) < .5 && Math.abs(b.mesh.position.z + f.from + trunk.to) < 25), own = buried.list.filter(c => c.field === 16 && c.data.patch === 1); assert.ok(body && own.length > 20);
    const ride = (runUp, { box = true, change = true, slip = false } = {}) => { anew(lines[0].side, f.from - runUp); const log = {}; let changed = false, over = false; const look = () => { if (!log.struck && own.some(c => c.state !== 'set')) log.struck = V(f); if (!log.cleared && own.every(c => c.state === 'spent')) log.cleared = V(f); if (!log.lies && (body.phase === 'settling' || body.phase === 'done')) log.lies = V(f); };
      for (let i = 0; i < 1800 && !dead() && at() < f.to + 4; i++) { look(); if (p.grindRail) { if (change && !changed && V(f) > 16.5) { changed = true; hopAside(1, 4, 6); continue; } if (box && changed && !over && V(f) > 39.6) { over = true; hopAside(0, 9, 6); continue; } step({ moveX: balance(), moveY: 0, grindHeld: V(f) < 58 }); } else { if (V(f) > 59 && !log.on && p.grounded) log.on = p.pos.y - f.floor; step(slip && V(f) > 66 ? { moveX: 1, moveY: 0 } : V(f) > 50 ? toward(trunk.side, at() + 3) : { ...toward(lines[0].side, at() + 3), grindHeld: V(f) > -4 && V(f) < 20, jumpHeld: runUp > 20 && V(f) < -26 }); } } look(); return log; };
    for (const runUp of [6, 40]) { const log = ride(runUp); assert.ok(!dead() && at() > f.to, `${f.name}: across, from ${runUp} m (${V(f).toFixed(1)})`); assert.ok(log.struck > 5 && log.struck < 13, `it strikes as he sets out (${log.struck})`); assert.ok(log.cleared < 16 && log.lies < 34, `and lies long before he is there (${log.lies})`); assert.ok(log.on > .6 && log.on < 1, `the giant bears him (${log.on})`); }
    // Back at the checkpoint all of it is as it was: the giant stands, and what is under him is green.
    l.reset(false); start(0, f.hall - 6); for (let i = 0; i < 240; i++) step(idle); assert.equal(body.phase, 'ready'); assert.ok(own.every(c => c.state === 'set'), 'who waits waits for nothing'); assert.ok(!dead());
    // Neither the broken end of the first line nor the box on the second is to be ridden through; and before he has fallen there is no way on.
    ride(6, { change: false }); assert.ok(dead() && V(f) > 22 && V(f) < 40, `the first line is broken (${V(f).toFixed(1)})`); ride(6, { box: false }); assert.ok(dead() && V(f) > 40 && V(f) < 50, `the box is in his way (${V(f).toFixed(1)})`);
    // Whoever slips off the giant stands among craters.
    { ride(6, { slip: true }); assert.ok(!dead() && p.pos.y < f.floor + .3, `${f.name}: beside the giant there is nothing left that bites (${px().toFixed(1)}, ${V(f).toFixed(1)}, ${p.pos.y.toFixed(1)})`); }
    console.log('16 the long line: played');
  }

  // ---- 17: put out the light
  if (asked(17)) {
    const f = F(17), { BuriedCharges } = await g.server.ssrLoadModule('/src/buriedCharges.ts'), green = buried.list.filter(c => c.field === 17 && c.nitro), lamps = buried.lamps.filter(q => q.field === 17); assert.equal(lamps.length, 2); assert.ok(green.length > 25 && green.every(c => c.lamp && c.data.cover === 'hatch'));
    // All the lids are alike, and as long as the lamps burn nothing tells them apart but a breath of green that he has to know of.
    assert.ok(buried.list.filter(c => c.field === 17).every(c => c.data.cover === 'hatch' && c.data.show === undefined)); anew(-1.3, f.from - 8); for (let i = 0; i < 60; i++) step(idle); assert.ok(green.every(c => BuriedCharges.seen(c) > 0 && BuriedCharges.seen(c) < .08), 'while they burn it is all but hidden');
    // He comes past the first one, and it goes out, wherever he comes past it; the second waits for him.
    for (const x of [-1.3]) { anew(x, f.from - 5); assert.ok(go(x, f.from - .6)); for (let i = 0; i < 45; i++) step(idle); assert.ok(lamps[0].out > .5 && lamps[1].out < 0); for (const c of green) assert.equal(BuriedCharges.seen(c) > .95, c.lamp === lamps[0]); }
    const jump = (x, v) => { for (let i = 0; i < 90 && !dead(); i++) { step({ ...toward(x, f.from + v), jumpHeld: i < 5 }); if (i > 8 && p.grounded && near(x, f.from + v) < .6) return true; } return !dead(); };
    anew(-1.3, f.from - 5); for (const [x, v, how] of [[-1.3, -2.4], [-1.3, 4.6], [1.2, 5], [1.31, 8.6], [1.5, 14, jump], [3.8, 14.6], [3.8, 20.2], [1.6, 20.6], [1.31, 24.4], [-1.2, 27.4], [-1.6, 31], [-3.3, 36.4, jump], [-3.4, 42.6]]) assert.ok(how ? how(x, v) : go(x, f.from + v), `${f.name}: the way (${x}, ${v})`); assert.ok(lamps.every(q => q.out > 0)); assert.deepEqual(spent(17), []);
    // A wrong lid kills at the touch; and when he is back the lamps burn again.
    for (const b of f.plan.beds.filter(b => !b.right).slice(0, 12)) { anew(b.x, f.from + b.v, f.floor + .8); for (let i = 0; i < 40 && !dead(); i++) step(idle); assert.ok(dead(), `${f.name}: ${b.x}, ${b.v}`); } l.reset(false); assert.ok(lamps.every(q => q.out < 0));
    for (const x of [-5, -3.9, -1.31, 0, 1.31, 3.9, 5]) for (const jumps of [false, true]) { anew(x, f.from - .4); let press = jumps ? 14 : 0, air = 0, tap = 0; for (let i = 0; i < 700 && !dead() && at() < f.to + 1; i++) { if (p.grounded) { air = tap = 0; if (jumps && press <= -6) press = 14; } else air++; press--; step({ moveX: Math.max(-1, Math.min(1, (x - px()) * 1.5)), moveY: 1, jumpHeld: press > 0 || jumps && air > 22 && tap++ < 3 }); } assert.ok(dead(), `${f.name}: nobody gets over it blind at x ${x}`); }
    console.log('17 put out the light: played');
  }

  // ---- 18: the doors
  if (asked(18)) {
    const f = F(18), { lanes } = fields.DOORS, walls = f.plan.walls, row = buried.list.filter(c => c.data.deep && Math.abs(cx(c)) < .1 && -c.pos.z > f.from - 8 && -c.pos.z < f.to);
    const boxes = l.crates.filter(c => -c.mesh.position.z > f.from && -c.mesh.position.z < f.to);
    const ride = (runUp, held, { wrong, collect = false } = {}) => {
      anew(-1.5, f.from - runUp);
      const route = walls.map((w, i) => ({ v: w.v, x: lanes[i === 0 && wrong !== undefined ? wrong : w.right] }));
      if (collect) {
        for (const { mesh: { position: { x, z } } } of boxes) route.push({ v: -z - f.from, x: x - g.bend(-z) });
        route.sort((a, b) => a.v - b.v);
      }
      let nearest = 99;
      for (let i = 0; i < 1500 && !dead() && V(f) < f.to - f.from + 4; i++) {
        const v = V(f), target = route.find(q => q.v + 1 > v), ahead = Math.min(target?.v ?? 220, v + Math.max(6, p.speed * .55));
        const steer = ((target?.x ?? 0) + g.bend(f.from + ahead) - p.pos.x) / Math.max(3, ahead - v) * 1.6;
        step({ moveX: Math.max(-1, Math.min(1, steer)), moveY: 1, jumpHeld: held(v) });
        const gone = row.filter(c => c.state === 'spent').map(c => -c.pos.z - f.from);
        if (gone.length) nearest = Math.min(nearest, v - Math.max(...gone));
      }
      return { nearest };
    };
    // At a cruise and at full speed, whichever he dares: through the doors under the rings, and what comes behind him does not reach him.
    for (const [name, runUp, held] of [['at a cruise', 34, v => v < -20], ['at full speed', 36, () => true]]) { const { nearest } = ride(runUp, held); assert.ok(!dead() && V(f) > f.to - f.from, `${f.name}: ${name} (${V(f).toFixed(0)})`); assert.ok(nearest > 6, `${name} it comes no nearer than ${nearest.toFixed(1)} m`); }
    // Brake at the checkpoint and let the wave finish. It must leave all six missed boxes alone.
    const cp = l.checkpoints.find(c => Math.abs(-c.spawnPos.z - F(19).from - 5) < .1);
    const brake = past => {
      for (let i = 0; i < 60 && at() < -cp.spawnPos.z + past; i++) step({ moveX: 0, moveY: 1, jumpHeld: true });
      assert.ok(cp.active, 'banked the checkpoint before the ravine');
      for (let i = 0; i < 420 && !dead(); i++) step({ moveX: 0, moveY: p.freeSkate ? -1 : 0, grabHeld: p.freeSkate });
    };
    assert.equal(boxes.length, 6);
    brake(0);
    assert.ok(!dead() && p.grounded && p.speed < .1, 'stopped before the ravine');
    assert.ok(row.every(c => c.state === 'spent'), 'the wave reached the last wall');
    assert.ok(boxes.every(c => c.alive), 'the wave cannot collect missed boxes');
    // Five metres later he coasts over the lip. The last blasts may still be travelling when he falls.
    ride(36, () => true);
    brake(5);
    assert.ok(dead() && at() > F(19).from + 44, 'braking late carries the rider into the ravine');
    p.respawn(l, false);
    assert.ok(p.pos.distanceTo(cp.spawnPos) < 1 && boxes.every(c => c.alive), 'the retry preserves the missed boxes');
    assert.equal(p.cratesBroken, cp.savedCratesBroken);
    // A collector can take all three pairs and still beat the blast on a single ride.
    const { nearest } = ride(36, v => v < -16, { collect: true });
    assert.ok(!dead() && at() > f.to && nearest > 6 && boxes.every(c => !c.alive && !c.lostToBlast), 'all six boxes through all three doors');
    for (const wrong of [0, 2, 3]) { ride(36, () => true, { wrong }); assert.ok(dead() && V(f) > 38 && V(f) < 46, `behind door ${wrong + 1} of the first wall there is green (${V(f).toFixed(1)})`); }
    for (const lead of [2, 6]) {
      ride(36, v => v < walls[0].v - lead, { wrong: 2 });
      assert.ok(dead() && V(f) > 40 && V(f) < 43, `an ollie from ${lead} m out meets the stack behind the wrong door`);
    }
    for (const edge of [-1, 1]) {
      anew(edge * 5.7, f.from + 30);
      for (let i = 0; i < 240 && !dead() && V(f) < 45; i++) step({ moveX: edge * .25, moveY: 1, jumpHeld: true });
      assert.ok(dead() && V(f) > 40 && V(f) < 43 && Math.abs(px()) > 5.6, 'no riding a wrong lane against the outside wall');
    }
    ride(6, () => false); assert.ok(dead() && V(f) < 60, 'on foot it catches him');
    // It begins behind him, and goes up the road from end to end at one pace.
    { anew(-1.5, f.from - 34); let began = null, t0 = 0; const times = new Map(); for (let i = 0; i < 1200 && times.size < row.length; i++) { if (!dead()) step({ ...toward(-1.5, at() + 4), jumpHeld: V(f) < -20 }); else { l.update(1 / 60); } for (const c of row) if (c.state === 'spent' && !times.has(c)) { times.set(c, i / 60); if (began === null) { began = V(f) + (-(-c.pos.z - f.from)); t0 = i / 60; } } } assert.ok(began > 5, `it begins ${began.toFixed(1)} m behind him`); const last = Math.max(...times.values()) - t0, far = Math.max(...row.map(c => -c.pos.z)) - Math.min(...row.map(c => -c.pos.z)), pace = far / last; assert.ok(times.size === row.length && pace > 10 && pace < 11.7, `it runs at ${pace.toFixed(1)} m/s: faster than he, slower than his board`); }
    // Who waits before it sets nothing off, and comes back to doors that are shut.
    anew(-1.5, f.from - 36); for (let i = 0; i < 300; i++) step(idle); assert.ok(row.every(c => c.state === 'set')); console.log('18 the doors: played');
  }

  // ---- 19: the jump
  if (asked(19)) {
    const f = F(19), lip = f.from + 44, leap = (from, { twice = false, spin = false, onFoot = false } = {}) => { anew(0, lip - from); let air = 0, tap = 0; for (let i = 0; i < 900 && !dead(); i++) { let held = onFoot ? at() > lip - 3 && at() < lip - .4 : at() < lip - 1.6; if (!p.grounded && at() > lip - 1) { air++; held = twice && air > 22 && tap++ < 3; } step({ moveX: Math.max(-1, Math.min(1, -px() * .5)), moveY: 1, jumpHeld: held, spinHeld: spin && air > 44 }); if (at() > f.to + .3 && p.grounded) break; } return at() - lip; };
    for (const from of [39, 36, 33]) { leap(from); assert.ok(!dead(), `with ${from} m to get up speed he is over it`); } leap(26, { twice: true }); assert.ok(!dead(), 'and a second jump helps whoever is late');
    leap(14); assert.ok(dead(), 'too slow is too slow'); for (const from of [20, 12]) { leap(from, { onFoot: true, twice: true, spin: true }); assert.ok(dead(), 'nobody does it on foot'); }
    // At the bottom of the hole there is no place where he could stand: it is deep, and he could not get out of it.
    for (let w = 44.6; w < 65; w += 1.7) for (const x of [-5.4, -2.7, 0, 2.7, 5.4]) { anew(x, f.from + w, f.floor - 2.5); for (let i = 0; i < 60 && !dead(); i++) step(idle); assert.ok(dead(), `he does not stand in the hole at ${x}, ${w.toFixed(1)}`); }
    // Whoever comes a hand short of the far side goes down the front of it, not behind the road.
    for (const from of [31, 30, 29, 28, 27]) { leap(from); for (let i = 0; i < 120 && !dead(); i++) step(p.state === 'hang' ? { moveX: 0, moveY: 1 } : idle); assert.ok(dead() ? p.pos.y > f.floor - 6 : p.pos.y > m.floorAt(at()) - .1, `from ${from} m: over it, or up on its edge, or into it (${p.pos.y.toFixed(1)}, ${p.state})`); }
    // Bank it, fall in on foot, then clip the far wall on a board and retry. An impact used to leave him alive at the bottom.
    anew(0, f.from);
    const cp = l.checkpoints.find(q => Math.abs(-q.spawnPos.z - f.from - 5) < .1);
    for (let i = 0; i < 100 && !cp.active; i++) step({ moveX: 0, moveY: 1, spinHeld: near(0, -cp.spawnPos.z) < 1.8 });
    assert.ok(cp.active);
    for (const release of [null, 6, 2]) {
      for (let i = 0; i < 650 && !dead() && !(at() > f.to + .4 && p.grounded); i++)
        step({ moveX: 0, moveY: 1, jumpHeld: release !== null && at() < lip - release });
      if (release === 2) {
        assert.ok(!dead() && at() > f.to && p.grounded, 'the checkpoint gives enough run-up to clear the ravine');
        break;
      }
      assert.ok(dead() && (release === null || at() > f.to - 2), 'a near miss costs one attempt');
      for (let i = 0; i < 390 && dead(); i++) step(idle);
      for (let i = 0; i < 12; i++) step(idle);
      assert.ok(!dead() && p.grounded && near(0, -cp.spawnPos.z) < .2 && cp.active, 'back on the bank, ready to retry');
    }
    console.log('19 the jump: played');
  }

  // The full run takes the first pole at a fork. Play the other routes too.
  if (asked('crossings')) {
    const retried = new Set();
    for (const path of fields.PATHS) {
      const first = path.spans[0];
      if (!retried.has(first.run.kind)) {
        const cp = l.checkpoints.find(c => -c.spawnPos.z >= path.start && -c.spawnPos.z < path.start + first.from);
        assert.ok(cp, `a restart before ${path.name}`);
        const x = cp.spawnPos.x - g.bend(-cp.spawnPos.z), lip = path.start + first.from;
        anew(x, path.start - 6);
        for (let i = 0; i < 240 && at() < lip - 4 && !dead(); i++)
          step({ ...toward(x, at() + 3), spinHeld: near(x, -cp.spawnPos.z) < 2.5 });
        assert.ok(cp.active && cp.spawnPos.distanceTo(l.currentSpawn) < .1, path.name);
        const side = first.run.kind === 'bamboo' ? 1 : -Math.sign(first.run.decks[0].x || 1);
        const miss = side * (land.edgeAt(side, lip) - 2);
        for (let i = 0; i < 180 && !dead(); i++) step(toward(miss, at() + 2.6));
        assert.ok(dead() && at() > lip && p.pos.y < m.floorAt(lip) - 1, `fell through ${path.name}`);
        for (let i = 0; i < 460 && (dead() || !p.grounded); i++) step(idle);
        assert.ok(!dead() && p.grounded && cp.active && near(x, -cp.spawnPos.z) < .2, `retry ${path.name}`);
        assert.ok(!buried.falls.has(path.after + 1), 'a missed jump cannot reveal the next puzzle');
        retried.add(first.run.kind);
      }
      for (const span of path.spans) {
        if (span.run.kind !== 'bamboo') continue;
        const start = path.start + span.from;
        for (let line = 1; line < span.run.lines.length; line++) {
          anew(span.run.lines[line][0], start - 8);
          crossSpan(g, path, span, line);
          assert.ok(!dead() && p.grounded && at() > path.start + span.to, path.name);
        }
        if (span.run.footbridge) {
          anew(0, start - 9);
          crossSpan({ ...g, step(input) {
            step(input);
            assert.ok(!p.grindRail && !p.tightropeWalking, 'an independent route on foot');
          } }, path, { ...span, run: span.run.footbridge });
          assert.ok(!dead() && p.grounded && at() > path.start + span.to, path.name);
        }
      }
    }
    console.log('alternate crossings and checkpoint retries played');
  }

  // ---- all of it, in one go: nobody is put anywhere, nothing is reset
  if (asked('whole')) {
    // A fork's optional walkway has its own test above. This route should
    // land on every deck of the jump runs as well as the old camp steps.
    const jumps = fields.PATHS.flatMap(path => path.spans.filter(s => s.run.kind === 'jumps')
      .map(s => [path.start + s.from, path.start + s.to]));
    const decks = data.components.filter(c => c.t === 'platform' && (c.nm === 'Duckboards · wood' ||
      jumps.some(([a, b]) => -c.p[2] > a && -c.p[2] < b)));
    const landed = new Set(), defeated = new Set();
    const { seconds } = rideAll({ ...g, step(sample) {
      const wasGrounded = p.grounded;
      step(sample);
      if (!wasGrounded && p.grounded) {
        const deck = decks.find(({ p: [x, y, z], s: [w, h, d], yaw = 0 }) => {
          const a = yaw * Math.PI / 180, dx = p.pos.x - x, dz = p.pos.z - z;
          return Math.abs(p.pos.y - y - h / 2) < .05 &&
            Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) < w / 2 + .3 &&
            Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) < d / 2 + .3;
        });
        if (deck) landed.add(deck);
      }
      for (const enemy of l.enemies) if (!enemy.alive) defeated.add(enemy);
    } });
    assert.ok(decks.length && landed.size === decks.length, 'touch down on every raised boardwalk');
    assert.ok(l.enemies.length && defeated.size === l.enemies.length, 'the patrols can all be beaten on the way');
    assert.ok(seconds < data.medalTimes.gold && seconds > data.medalTimes.gold * .85, `gold is within reach of him who makes no mistake, and of nobody else (${seconds.toFixed(1)} s)`);
    console.log(`all of it in one go: ${seconds.toFixed(1)} s, ${landed.size} decks, ${defeated.size} patrols`);
  }

  // ---- and out
  if (asked('end')) {
    const switches = l.crates.filter(c => c.nitroBang), nitros = l.crates.filter(c => c.nitro);
    assert.equal(switches.length, 1);
    assert.equal(nitros.length, 1);
    const clear = switches[0], s = -clear.mesh.position.z, x = clear.mesh.position.x - g.bend(s);
    anew(0, m.MOUTH - 8);
    assert.ok(s > m.MOUTH && s < m.GATE && nitros[0].alive && !clear.bangUsed);
    assert.ok(go(0, m.MOUTH));
    const before = p.cratesBroken;
    for (let i = 0; i < 180 && !dead() && !clear.bangUsed; i++) step({ ...toward(x, s), spinHeld: near(x, s) < 1.8 });
    assert.ok(clear.bangUsed && !nitros[0].alive, 'a spin in the tunnel clears the Nitro on the second pipe');
    assert.equal(p.cratesBroken, before + 1, 'only the Nitro enters the tally');
    for (let i = 0; i < 240 && !dead() && p.state !== 'finished'; i++) step(toward(0, m.GATE + 2));
    assert.equal(p.state, 'finished', 'a collector can still leave');
    for (const ride of [true, false]) { anew(0, m.LAST + 6); for (let i = 0; i < 2000 && !dead() && p.state !== 'finished'; i++) step({ ...toward(0, at() + 4), jumpHeld: ride && i < 60 }); assert.equal(p.state, 'finished', `into the mountain ${ride ? 'on the board' : 'on foot'}`); }
    for (const x of [-3, -1.5, 1.5, 3]) { anew(x, m.MOUTH - 14); for (let i = 0; i < 900 && !dead() && p.state !== 'finished'; i++) step({ moveX: 0, moveY: 1 }); assert.equal(p.state, 'finished', `and from ${x} m beside the middle, straight on`); }
    // The banks contain a jump on firm ground. Over a cut there is no
    // shoulder between the hole and the wall that would let him walk round.
    const cuts = fields.PATHS.flatMap(path => path.spans.map(span => [path.start + span.from, path.start + span.to]));
    for (const side of [-1, 1]) for (let s = m.DESCENT + 6; s < m.MOUTH + 16; s += 11) {
      if (FIELDS.some(f => s > f.from - 2 && s < f.to + 1.5)) continue;
      if (cuts.some(([a, b]) => Math.abs(s - a) < 1 || Math.abs(s - b) < 1)) continue;
      const pit = cuts.some(([a, b]) => s > a && s < b);
      anew(side * (land.edgeAt(side, s) - (pit ? .6 : 2)), s);
      for (let i = 0; i < 80 && !dead(); i++) step({ moveX: side, moveY: 0, jumpHeld: !pit && i % 38 < 14 });
      if (pit) assert.ok(dead(), `no dirt shoulder at ${s.toFixed(1)}, side ${side}`);
      else assert.ok(!dead() && Math.abs(px()) < land.edgeAt(side, at()) + .6 && p.pos.y > m.floorAt(at()) - .6,
        `he stays on the road at ${s.toFixed(0)}, side ${side} (${px().toFixed(1)}, ${p.pos.y.toFixed(1)})`);
    }
    console.log('and into the mountain');
  }
  console.log(`PASS Nightmare Grove, second half${process.argv.length > 2 ? `: ${process.argv.slice(2).join(', ')}` : ''}.`);
});

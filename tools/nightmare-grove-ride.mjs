// Nightmare Grove from the first step to the gate in one go, by input alone: nobody is put anywhere, nothing is reset. It answers whether the
// course hangs together, and how long it takes (the medals are laid to it).
//   node tools/nightmare-grove-ride.mjs            what the test runs: test-nightmare-grove-second.mjs whole
import { withGrove } from './nightmare-grove-pilot.mjs';

/** Rides all of it. Returns the seconds on the way and where each field was left behind; throws where he is lost. */
export function rideAll(g) {
  const { p, l, m, data, buried, fields, FIELDS, bend, px, at, near, dead, idle, toward, balance } = g, F = id => FIELDS[id - 1]; let n = 0; const splits = [];
  const step = sample => { n++; g.step(sample); }, lost = what => { throw new Error(`lost ${what}: ${p.state} at ${px().toFixed(2)}, ${at().toFixed(1)} (height ${(p.pos.y - m.floorAt(at())).toFixed(2)})`); };
  const go = (x, s, what, { stay = false, max = 1200, board = false } = {}) => { for (let i = 0; i < max; i++) { if (dead()) lost(what); const d = near(x, s); if (d < (stay ? .25 : board ? 1.4 : .5)) return; step({ ...toward(x, s, stay ? Math.min(1, Math.max(.3, d / 2.2)) : 1), jumpHeld: board }); } lost(`${what}, he does not get there`); };
  /** Take the raised route through the camps. Hop onto turtles, spin at the other patrols. */
  const road = (to, what, x = 0, board = false) => {
    const ahead = z => -z > at() && -z < to;
    const jumps = data.components.filter(c => ahead(c.p[2]) && (c.t === 'platform' || c.foe === 'turtle')).sort((a, b) => b.p[2] - a.p[2]);
    const guards = l.enemies.filter(e => e.kind !== 'turtle' && ahead(e.group.position.z));
    if (!board && (jumps.length || guards.length)) {
      let hold = 0;
      for (let i = 0; i < 600 && at() < to - 1; i++) {
        if (dead()) lost(what);
        const next = jumps[0];
        if (next && p.grounded && -next.p[2] - at() < (next.s?.[2] > 2 ? 5 : 3.8)) {
          hold = next.p[1] + (next.s?.[1] ?? 0) / 2 > p.pos.y + 1.7 ? 8 : 3;
          jumps.shift();
        }
        step({ ...toward(x, at() + 3.4), jumpHeld: hold-- > 0, spinHeld: guards.some(e => e.alive && e.group.position.distanceTo(p.pos) < 2.6) });
      }
    }
    while (at() < to - (board ? 1.6 : .6)) go(x, Math.min(to, at() + (board ? 7 : 3.4)), what, { board });
  };
  const wait = (steps, what) => { for (let i = 0; i < steps; i++) { step(idle); if (dead()) lost(what); } };
  const hop = (x, s, what, hold = 3) => { let air = 0; for (let i = 0; i < 170; i++) { const d = near(x, s); step({ ...(d < .15 ? idle : toward(x, s, Math.min(1, d / .6))), jumpHeld: i < hold }); if (dead()) lost(what); if (!p.grounded) air++; else if (air > 5) break; } if (near(x, s) > 1.4) lost(what); };
  const aside = (side, hold = 3, after = 8) => { for (let i = 0; i < hold; i++) step({ moveX: side || balance(), moveY: 0, jumpHeld: true }); for (let i = 0; i < 60 && !dead(); i++) { step({ moveX: side, moveY: 0, grindHeld: i >= after }); if (i > after && (p.grindRail || p.grounded)) break; } };
  /** The board under his arm: Circle held until it is. */
  const dismount = () => { for (let i = 0; i < 240 && p.freeSkate; i++) step({ moveX: 0, moveY: 0, grabHeld: true }); wait(4, 'getting off the board'); };
  const route = f => { for (const [x, v] of f.plan.route) go(x, f.from + v, f.name); }, done = f => { splits.push([f.id, +(n / 60).toFixed(1)]); if (process.env.TRACE) console.log('at', f.id, (n / 60).toFixed(1)); };

  g.anew(0, 0); n = 0;
  road(56, 'in the dig'); road(F(1).from - 3, 'on the way to the first field');
  route(F(1)); done(F(1));
  road(F(2).hall, 'camp 1'); route(F(2)); done(F(2)); road(F(3).from - 1.4, 'camp 2');
  // A red box, and back behind the bags until it is over.
  const light = (f, x, v) => { hop(x, f.from + v, `${f.name}: on to the box`); go(x * .4, f.from - 1, f.name); go(0, f.hall + 1, f.name); go(0, f.hall - 1.4, f.name, { stay: true }); for (let i = 0; i < 500 && buried.list.some(c => c.field === f.id && c.nitro && c.state !== 'spent'); i++) { step(idle); if (dead()) lost(`${f.name}, waiting`); } wait(16, f.name); };
  light(F(3), 0, fields.BELT_TNT); road(F(3).to + 1, F(3).name, 1.8); done(F(3));
  road(F(4).hall, 'camp 3'); route(F(4)); done(F(4)); road(F(5).hall, 'camp 4'); route(F(5)); done(F(5));
  { const f = F(6), [a, b, c] = f.plan.rafts; road(f.hall, 'camp 5'); go(a.x, f.from - 2, f.name); go(a.x, f.from + 16, f.name); hop(b.x, f.from + 17.6, f.name); go(b.x, f.from + 31, f.name); hop(c.x, f.from + 32.6, f.name); go(c.x, f.from + 47, f.name); go(c.x, f.to + 1, f.name); done(f); }
  { const f = F(7); road(f.from - 1, 'camp 6'); for (const [x, v] of [[0, 2], [2.2, 18], [2.6, 25], [-1.4, 32.5], [-2.6, 38.5], [1.6, 46], [2.6, 52.5], [0, 65]]) go(x, f.from + v, f.name); done(f); }
  road(F(8).hall, 'camp 7'); route(F(8)); done(F(8));
  { const f = F(9), { x, v } = fields.CORD_CRATES.find(q => q.right); road(f.from - 1.2, 'the street'); go(x, f.from - .9, f.name, { stay: true }); light(f, x, v); road(f.to + 1, f.name, 1.8); done(f); }
  { const f = F(10); road(f.from - 1, 'the ramp'); for (const [x, v] of [[0, 2], [-1.8, 8], [-2, 14], [1.8, 20], [2, 26], [0, 33]]) go(x, f.from + v, f.name); done(f); }
  // From the bridge on he rides wherever the earth bears a board.
  road(m.DESCENT, 'the bridge', 0, true); road(m.FOOT - 2, 'the way down', 0, true); splits.push(['foot of the hill', +(n / 60).toFixed(1)]); dismount(); road(F(11).from - 6, 'the yard');
  { const f = F(11), turns = [[10.5, -1], [21.5, 1], [32.5, 1]]; for (let i = 0; i < 1500 && at() < f.to + 2; i++) { if (dead()) lost(f.name); if (p.grindRail) { if (turns.length && at() - f.from > turns[0][0]) { aside(turns.shift()[1]); continue; } step({ moveX: balance(), moveY: 0, grindHeld: true }); } else step({ ...toward(at() > f.to ? 1.7 : 0, at() + 3), grindHeld: at() > f.from - 4 && at() < f.to }); } dismount(); done(f); }
  const stumps = f => { const way = f.plan.stones.filter(q => q.right); road(f.hall, `on the way to ${f.name}`); go(way[0].x * .4, f.from - .7, f.name); wait(8, f.name); for (const q of way) { hop(q.x, f.from + q.v, f.name); wait(7, f.name); if (p.pos.y < f.floor + .5) lost(f.name); } hop(way[way.length - 1].x * .8, f.to + 1.3, f.name); done(f); };
  stumps(F(12)); road(F(13).hall, 'camp 12'); route(F(13)); done(F(13));
  { const f = F(14), way = f.plan.crates; road(f.from - 4, 'camp 13'); wait(12, f.name); let bounced = 0, before = 0, held = 0; for (let i = 0; i < 1200 && !(p.grounded && at() > f.to); i++) { if (dead()) lost(f.name); const next = way[bounced] ?? { x: 1.6, v: f.to - f.from + 1.4 }, d = near(next.x, f.from + next.v); step({ ...(d < .12 ? idle : toward(next.x, f.from + next.v, Math.min(1, d / .3))), jumpHeld: at() > f.from - .55 && held++ < 3 }); if (before < -3 && p.vVel > 5) bounced++; before = p.grounded ? 0 : p.vVel; } done(f); }
  stumps(F(15));
  { const f = F(16), { lines, trunk } = f.plan; let changed = false, over = false; road(f.hall - 2, 'camp 15'); go(lines[0].side, f.from - 5, f.name); for (let i = 0; i < 1800 && at() < f.to + 4; i++) { if (dead()) lost(f.name); const v = at() - f.from; if (p.grindRail) { if (!changed && v > 16.5) { changed = true; aside(1, 4, 6); continue; } if (changed && !over && v > 39.6) { over = true; aside(0, 9, 6); continue; } step({ moveX: balance(), moveY: 0, grindHeld: v < 58 }); } else step({ ...toward(v > 50 ? trunk.side : lines[0].side, at() + 3), grindHeld: v > -4 && v < 20 }); } dismount(); done(f); }
  { const f = F(17); road(f.hall, 'camp 16'); const leap = (x, v) => { for (let i = 0; i < 90; i++) { step({ ...toward(x, f.from + v), jumpHeld: i < 5 }); if (dead()) lost(f.name); if (i > 8 && p.grounded && near(x, f.from + v) < .6) break; } }; for (const [x, v, jump] of [[-1.3, -2.4], [-1.3, 4.6], [1.2, 5], [1.31, 8.6], [1.5, 14, true], [3.8, 14.6], [3.8, 20.2], [1.6, 20.6], [1.31, 24.4], [-1.2, 27.4], [-1.6, 31], [-3.3, 36.4, true], [-3.4, 42.6]]) if (jump) leap(x, v); else go(x, f.from + v, f.name); done(f); }
  { const f = F(18), { lanes } = fields.DOORS, walls = f.plan.walls, last = F(19), lip = last.from + 44; road(f.from - 34, 'camp 17', 0); for (let i = 0; i < 2400 && !(at() > last.to + .5 && p.grounded); i++) { if (dead()) lost(at() < f.to ? f.name : last.name); const v = at() - f.from, w = walls.find(q => q.v + 1 > v), x = w ? lanes[w.right] : 0, ahead = Math.min(w ? w.v : 1e9, v + Math.max(6, p.speed * .55)); step({ moveX: Math.max(-1, Math.min(1, (x + bend(f.from + ahead) - p.pos.x) / Math.max(3, ahead - v) * 1.6)), moveY: 1, jumpHeld: at() < lip - 1.6 }); } done(last); }
  for (let i = 0; i < 1500 && p.state !== 'finished'; i++) { if (dead()) lost('on the last of the road'); step({ ...toward(0, at() + 5) }); } if (p.state !== 'finished') lost('before the gate');
  return { seconds: n / 60, splits };
}
if (process.argv[1]?.endsWith('nightmare-grove-ride.mjs')) await withGrove(async g => { const { seconds, splits } = rideAll(g); console.log(`from the first step to the gate in ${seconds.toFixed(1)} s: ${splits.map(([id, t]) => `${id} ${t}`).join(' | ')}`); });

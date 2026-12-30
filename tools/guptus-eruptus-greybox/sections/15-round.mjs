// The round. The crater is awake, and the lava climbs the wall one bar behind him, step for step the way he went, while everything he has learned comes once more:
// the keys, the stair, two hammers, the rope and the roll. It comes in two halves, and each forgives exactly one lost bar; whoever leaps past the rope instead of
// waiting for it wins one back. Between the halves, before the hammers, it halts a step below his feet: the only place where he may stand as long as he likes.
import { hash, n2, range, shade } from '../kit.mjs';
import { PAINT, crust as drift, pool, shine } from '../look.mjs';
import { BRINK, DECK, FLUE, HAMMERS, HIGH, LEDGE, LOW, STEPS, asleep, band, bowl, columns, drum, glow, hold, middle, shore, wallOfRound } from './crater.mjs';
import { BEATS } from './tune.mjs';
export const title = 'The round';
export function lay(line) {
  line.bend(7, -7.43).mark('dry').bend(3.6, -3.82).mark('kerb').bend(14.4, -15.28, { rise: 2.6 }).bend(3.6, -3.82).mark('stair').bend(39.2, -41.59, { rise: 7 }).mark('hammers').bend(28.8, 7.42).mark('rope').go(11.5, { rise: 2 }).mark('flue').go(8).step(10.2);
}

const KEY = 3.6, SLOPE = .2, FOOT = 2.77, STROKE = 1.5;                       // the keys of scene 2: length, metres up per metre, the first one's middle height over the drum, metres up and down
const STEP = 3.4;                                                              // length of a sliding step here: shorter than on the first stair, for this is the harder peak
const STAIR = i => LOW + 1.2 * (i + 1);                                       // tops of the five sliding steps over the drum
const CREST = 1.04, PACE = 9, when = d => CREST + (d - 3) / PACE;              // the moment of the bar at which the crest passes the kerb; when somebody in step is d metres past it
// The lava: seconds after he has passed the kerb, and how high it then stands over the first key. His own heights, one bar later and .8 m lower. The first five sheets
// start as he passes the kerb, the last four as he comes out from under the first hammer; that is REST metres farther on, and their seconds are counted from there.
const LAVA = [[3.45, -1.1], [5.05, 2.2], [6.65, 5.5], [8.25, 7.9], [9.85, 9.4], [15.45, 10.6], [17.05, 11.6], [18.65, 15], [20.25, 20.4]], FIRST = 5, REST = 66, BOX = 58.6; // (BOX: where the checkpoint before the hammers stands)
const LONG = [3, 4];                                                          // the first hammer is shorter: in front of it he comes to rest from full speed
const TORN = [66.4, 72.8];                                                     // between the hammers the ledge is torn: out from under the first, two presses, and down in front of the second
export function draw(c) {
  const kerb = c.m('kerb'), flue = c.m('flue'), at = d => kerb + d, up = y => y - LEDGE, solid = { tex: 'solid', edgeGrinding: false }, y0 = drum(c); // (heights are given over the drum; this section begins on the ledge)
  // what he runs on
  for (let i = -1; i < 4; i++) { const d = (i + .5) * KEY; c.mover(i < 0 ? 'Dry key' : `Key ${i + 1}`, at(d), { w: 6, l: KEY - .04, thick: 12, y: up(FOOT + SLOPE * d), amp: STROKE, at: CREST + d / PACE, ...BEATS }); }
  c.block('Kerb', at(-.15), { w: 6, deep: .3, y: up(FOOT - 5), h: 5.6, edgeGrinding: false });
  // The keys stand in a dry case of rock. Whoever leaps in among them out of step is not hurt: he waits in the trough until the crest comes for him, and that is his bar gone.
  c.draw('Case of the keys', b => { const S = range(-3.6, 14.4, 2.4), q = (d, u, y) => c.p(at(d), u, { y: up(y) }), bed = d => FOOT + SLOPE * d - STROKE - .12, rim = d => bed(d) + .5;
    for (let i = 1; i < S.length; i++) { const [m, n] = [S[i - 1], S[i]]; b.quad(q(n, -3.75, -5), q(m, -3.75, -5), q(m, -3.75, rim(m)), q(n, -3.75, rim(n)), PAINT.rock).quad(q(m, -3.75, rim(m)), q(m, -3.3, rim(m)), q(n, -3.3, rim(n)), q(n, -3.75, rim(n)), shade(PAINT.rock, .12)).quad(q(m, -3.3, bed(m)), q(n, -3.3, bed(n)), q(n, -3.3, rim(n)), q(m, -3.3, rim(m)), PAINT.rockLow).quad(q(m, 3.5, bed(m)), q(n, 3.5, bed(n)), q(n, -3.3, bed(n)), q(m, -3.3, bed(m)), PAINT.shelf); } }, { castShadow: false });
  c.floor('Ledge behind the keys', at(14.4), at(18), { w: 7, y: up(LOW), thick: 3, edgeGrinding: false });
  STEPS.forEach((d, i) => c.slot(`Stair ${i + 1}`, at(d), { w: 4, l: STEP, y: up(STAIR(i)), hill: 1, at: when(17.6) - .6 + .8 * i, tex: 'solid', color: PAINT.step }));
  for (const [a, b] of [[57.2, TORN[0]], [TORN[1], BRINK]]) c.floor('Ledge under the hammers', at(a), at(b), { w: 6.4, y: up(HIGH), thick: 3, edgeGrinding: false });
  c.checkpoint(at(BOX), { u: 1.4, y: up(HIGH), nm: 'Checkpoint · before the hammers' });
  HAMMERS.forEach((d, i) => c.crusher(`Hammer ${i + 1}`, at(d), { w: 6.6, l: LONG[i], y: up(HIGH), at: when(d) - 1.8, tex: 'solid', color: PAINT.hurt }));
  c.rope('Rope', at(BRINK + 5), { foot: up(HIGH + 2), len: 6, at: when(BRINK - .6) + 1.6 });
  c.floor('Floor of the flue', flue, flue + 8, { w: 4.1, y: up(DECK), color: PAINT.step, edgeGrinding: false });
  for (const side of [-1, 1]) c.add('wall', `Wall of the flue, ${side < 0 ? 'left' : 'right'}`, flue + 4, side * 2.55, { y: up(DECK - 1), s: [1, 15, 8], yaw: c.yaw(flue + 4), ...solid, color: PAINT.rock });
  c.add('wall', 'Back of the flue', flue + 8.27, 0, { y: up(DECK - 1), s: [6.1, 10.9, .6], yaw: c.yaw(flue + 4), ...solid, color: PAINT.rock });
  // Where he is to look: a lit frame round every mouth of the stair, a lit edge where he leaves the ledges, and the flue: pale rock, its mouth lit.
  const lit = (nm, quads) => c.draw(nm, b => { for (const q of quads) b.quad(...q, PAINT.edge); }, { ...shine(PAINT.edge), doubleSided: true }), P = (d, u, y) => { const [x, , z] = c.p(at(d), u); return [x, y0 + y, z]; };
  const upright = (d0, d1, u, lo, hi) => [P(d0, u, lo), P(d1, u, lo), P(d1, u, hi), P(d0, u, hi)], flat = (d0, d1, u0, u1, y) => [P(d0, u0, y), P(d0, u1, y), P(d1, u1, y), P(d1, u0, y)];
  lit('Lit frames of the stair', STEPS.flatMap((d, i) => { const y = STAIR(i), [a, b, lo, hi, w] = [d - STEP / 2 - .36, d + STEP / 2 + .36, y - .94, y + .34, .12]; return [upright(a, b, 1.86, hi - w, hi), upright(a, b, 1.86, lo, lo + w), upright(a, a + w, 1.86, lo, hi), upright(b - w, b, 1.86, lo, hi)]; }));
  lit('Edges he leaves', [flat(17.6, 17.9, -3.4, 3.4, LOW + .04), ...[TORN[0], BRINK].map(d => flat(d - .4, d - .1, -3.1, 3.1, HIGH + .04))]);
  lit('Mouth of the flue', [flat(FLUE + .1, FLUE + .4, -2, 2, DECK + .04), ...[-1, 1].map(s => [P(FLUE - .03, s * 2.06, DECK), P(FLUE - .03, s * 2.3, DECK), P(FLUE - .03, s * 2.3, DECK + 13.9), P(FLUE - .03, s * 2.06, DECK + 13.9)])]);
  c.draw('Pale rock in the flue', b => { for (const s of [-1, 1]) b.quad(...upright(FLUE + .05, FLUE + 7.95, s * 2.035, DECK, DECK + 13.95), PAINT.step2); }, { doubleSided: true, castShadow: false });
  c.draw('Where a hammer comes down', b => { for (const [i, d] of HAMMERS.entries()) { const [x, , z] = c.p(at(d)), y = y0 + HIGH + .035, r = .28, h = LONG[i] / 2 + .2, piece = (u0, u1, v0, v1, colour) => b.quad([x + u0, y, z + v1], [x + u1, y, z + v1], [x + u1, y, z + v0], [x + u0, y, z + v0], colour); piece(-2.9, 2.9, -h + r, h - r, PAINT.step); for (const e of [-1, 1]) { piece(...[e * 2.9, e * (2.9 + r)].sort((m, n) => m - n), -h, h, PAINT.hurt); piece(-2.9, 2.9, ...[e * h, e * (h - r)].sort((m, n) => m - n), PAINT.hurt); } } }, { castShadow: false }); // (square to the world, as the stones are)
  // The lava comes in nine sheets, one bar behind him. Half a beat before each of them a hot line runs round the crater at the height where it will stand; black floes drift on it.
  const from = [3.4, 3.4 + REST].map(d => ({ by: 'runner', zone: c.zone(at(d), { w: 8, l: 5, h: 8, lift: 2 }) })), plan = bowl(c), edge = shore(c), [x, z] = middle(c);
  LAVA.forEach(([after, h], i) => {
    const half = i < FIRST ? 0 : 1, passes = from[half], t = after - half * REST / PACE, top = FOOT + h, y = Math.round((y0 + top) * 100) / 100, nm = `The lava, ${i + 1} of ${LAVA.length}`, comes = { ...passes, delay: Math.round((t - .4) * 100) / 100, from: { move: [0, Math.round((128 - y) * 100) / 100, 0] }, seconds: .4, ease: 'launch' };
    c.put({ ...pool(nm, plan, y), lethal: true, burns: true, doubleSided: true, cue: { ...comes, hidden: true, quake: .12 } }, { ...drift(`${nm} · floes`, [x, y + .06, z], 4, i < 8 ? 46 : 54, { plates: i < 8 ? 64 : 150, degrees: 1, size: [1, 3.2], seed: 20 + i })[0], cue: { ...comes, hidden: true } });
    band(c, `${nm} · its line`, edge, top - .05, top + .3, { extra: { doubleSided: true, cue: { ...passes, delay: Math.max(0, Math.round((t - 1.2) * 100) / 100), hidden: true, from: { move: [0, -.35, 0] }, seconds: .2, ease: 'launch' } } });
    glow(c, `${nm} · its light`, edge, top, { ...comes, seconds: .4 }, { high: 6, opacity: .6 });
  });
  // And the way back falls shut behind him, before the lava starts. Whoever turned round for a checkpoint he had missed, with the lava on its way, would come back to life under it.
  [['The road falls shut behind him', -12.8, LEDGE, 8.4, 4, 3.4], ['The ledge falls shut behind him', BOX + .4, HIGH, 6.6, 3, 3.4 + REST]].forEach(([nm, d, y, w, n, passed]) => c.draw(nm, b => { for (let k = 0; k < n; k++) {
    const h = 2.4 + hash(nm, k); b.box(c.p(at(d + 1.2 * (k - (n - 1) / 2)), 0, { y: up(y) + h / 2 }), [w + .4 * hash(nm, k, 'w'), h, 1.2], c.yaw(at(d)), shade(PAINT.rock, (hash(nm, k, 'tint') - .3) * .3)); } },
  { solid: true, solidSides: true, edgeGrinding: false, cue: { by: 'runner', zone: c.zone(at(passed), { w: 8, l: 5, h: 8, lift: 2 }), from: { move: [0, 15, 0] }, seconds: .45, ease: 'fall', hidden: true, quake: .35, dust: 3 } }));
  hold(c, 'Wall of the round, for his body', wallOfRound(c));
  { const P = [[61.4, -3.4], [79.4, -3.4], [84.4, -1], [95.4, -1]].map(([d, u]) => c.p(at(d), u, { y: up(HIGH - 3) })), o = P[0]; c.put({ t: 'wallpath', nm: 'Lake side of the ledge, unseen', p: o, pts: P.map(q => [n2(q[0] - o[0]), n2(q[2] - o[2])]), w: .4, rise: 12, invisible: true, containment: true }); } // (the picture stands askew to the ledge here: the fence leads him along it, and to the rope)
  columns(c, 'Wall of the round', wallOfRound(c), t => 14 + 9 * t, { foot: -8, holes: STEPS.map((_, i) => [13 + 4 * i, STAIR(i) - .84, STAIR(i) + .24, .9]) });
  // What holds the hammers and the rope: shelves of rock that jut out of the wall. On the lake's side nothing stands, so that the lens there sees him all the way.
  const jut = (b, d, u0, u1, lo, hi, l) => { const [x, , z] = c.p(at(d)); b.box([x - (u0 + u1) / 2, y0 + (lo + hi) / 2, z], [u1 - u0, hi - lo, l], 0, PAINT.rock); }; // (he runs south here: his right is west)
  c.draw('Shelves over the hammers', b => { for (const d of HAMMERS) jut(b, d, -3.5, 4, HIGH + 7.4, HIGH + 9, 4.6); }, { castShadow: false });
  c.draw('Nose of rock over the rope', b => jut(b, BRINK + 5, -.7, 4, HIGH + 7.9, HIGH + 9.2, 1.6), { castShadow: false });
  // Fruit shows the two ways in: past the rope, for whoever has nerve (a full jump, a second one, and a spin to glide on), and up from wall to wall, as he learned it under the kite.
  const over = (s, y) => HIGH + y - LEDGE - c.h(s); c.fruit([[87.4, 2.9], [89.2, 4], [91, 5.2], [92.8, 5.7], [94.6, 5.5], [96.4, 5]].map(([d, y]) => [at(d), 1.65, over(at(d), y)]), 'Past the rope');
  c.fruit([[1.2, 3.3], [-1.2, 5.5], [1.2, 7.8], [-1.2, 10]].map(([u, y]) => [flue + 7, u, y]), 'From wall to wall');
  // All of it asleep: the keys and the stair slide down into the lake as he comes over the drawers, the two gates of the hammers topple into it as he lands on the ledge.
  const husk = (d, u, y, size, n) => { const [x, , z] = c.p(at(d), u); return [[x, y0 + y, z], size, c.yaw(at(d)), n]; };
  asleep(c, 'the keys', 0, range(-.5, 3.5, 1).map(i => { const d = i * KEY, top = FOOT + SLOPE * d + STROKE + .12; return husk(d, -.1, (top - 2.6) / 2, [7.6, top + 2.6, KEY + .02], [2, 3, 1]); }), { move: [0, -9.5, 0] });
  asleep(c, 'the stair', 1.6, STEPS.map((d, i) => husk(d, -.1, STAIR(i) - .3, [4.5, 1.6, 5], [2, 1, 2])), { move: [0, -17, 0] });
  HAMMERS.forEach((d, i) => { const [x, , z] = c.p(at(d)); asleep(c, `hammer ${i + 1}`, .8 * i, [[[x, y0 + HIGH + 3.72, z], [6.9, 7.4, 4.2], 0, [3, 3, 1]]], { turn: -115, axis: [0, 0, 1], pivot: [x + 3.45, y0 + HIGH, z], move: [3, -17, 0] }, [120, 125.4 + kerb + BOX + 4]); });
  // From over the lake: hammers, rope and flue in one picture, and the lava under them. It leaves him to the ordinary lens in the flue, whose left wall would stand between them.
  const [X, Y, Z] = c.around(at(56), at(105.6), { side: 0, low: 18, high: 24 }); c.lens('The hammers, from over the lake', [[X[0] - 10.6, X[1] + 16], Y, Z], 13, { from: 40, back: 15, tilt: 16, aim: 2.4, fov: 58 }); // (nearer to 33 the first hammer hangs between it and him in the leap over the hole; beyond 45 the stick no longer goes the way the ledge does in the picture)
}
export const legs = [
  { name: 'Keys and stair', from: -2.2, flow: true, grid: .8, *go(r) {
    const at = d => r.m('kerb') + d; yield* r.run(at(16)); for (let i = 0; i < 6; i++) { yield* r.jump(at(18 + 7.2 * i) - .4, { hold: 3 }); if (r.on === 'hang') yield* r.pull(); } yield* r.bank(at(BOX + 1.6), { u: .2 });
  } },
  { name: 'Hammers, rope and flue', from: 10.6 + BOX, flow: true, grid: .8, *go(r) {
    const at = d => r.m('kerb') + d, flue = r.m('flue'), late = d => (r.since(when(d)) + 1.6) % 3.2 - 1.6, soon = (d, run, stand) => { const t = late(d) + (r.speed > 7 ? run : stand); return t > -.45 && t < .25; }; // (as if he stood still or ran at that moment: would he be in step?)
    yield* r.until(() => soon(BOX, 0, .5), { by: 3.4, what: 'the hammer' }); yield* r.jump(at(TORN[0] - .4), { hold: 8, double: 22 }); yield* r.run(at(82.4)); yield* r.until(() => soon(85.4, .3, .8), { by: 3.4, what: 'the rope' });
    yield* r.jump(at(85.4), { hold: 3, land: false }); yield* r.grab('rope'); yield* r.swing({ far: .93, hold: 4, want: 'ground' });
    yield* r.run(flue + 6.8, { by: 3 }); yield* r.jump(undefined, { hold: 24, still: true, land: false }); yield* r.kick(4, { side: 1 }); yield* r.land({ want: 'ground' }); yield* r.run(flue + 10);
  } },
];

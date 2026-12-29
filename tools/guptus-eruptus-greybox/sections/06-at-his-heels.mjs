// The same feet, now behind him. He runs toward the lens along a gallery in the west cliff, 62 m over the sea, and its roof comes down slab by slab on the road he has just left.
// Nothing here runs on the clock: every stone is tied to him and strikes a moment after his leap, so he hears the tune at his heels.
import { FIRM, SEEN, box, lying, standing } from './gallery.mjs';
import { hash, n2, rad, range, shade } from '../kit.mjs';
import { cracks } from '../look.mjs';
export const title = 'At his heels';
export function lay(line) {
  line.go(21).bend(14.1, -90).bend(10, 6).go(5).mark('first').bend(72, -4).bend(61, -18);
}

const NOTES = [14.4, 14.4, 7.2, 7.2, 28.8, 14.4, 14.4, 7.2, 7.2, 14.4]; // from leap to leap, in metres
const GAPS = [3.4, 3.8, 3, 3, 6.8, 3.4, 3.4, 3, 3, 6.8], CORNER = 3.4; // in front of each slab, and of the corner behind the last one: short before a short note; before a held one it takes him two presses
const HELD = [4, 9], PACE = 9;
const HEELS = .42, SPARE = 1.6;                        // a stone strikes that many seconds after he should have left its slab; where a column lies across he may lose a beat
const ROOF = 8.5, FALL = [36, 1.1];                    // the underside of the roof; a stone falls that far in that time and is gone
const REACH = FALL[1] * (ROOF / FALL[0]) ** (1 / 2.2); // from the roof to the road (the engine's "fall" goes with the power of 2.2)
const ACROSS = [45.9, 132.4], THICK = .9;              // two columns lie across the road, waist-high: he slides under them and leaps out of the slide over the gap behind
const OUT = 2, CLIFF = -3.5;                           // how far the roof reaches toward the drop; the face of the cliff beside the road

export function draw(c) {
  const { step, crumble, hurt, edge } = c.C, first = c.m('first'), zone = { w: 12, l: 1 }, holes = [];
  c.floor('North-west shoulder', 0, first, { w: 12.4, thick: 9 }).lip(first, { w: 12, color: edge });
  { const P = range(1, 47, 2).map(s => c.p(s, 6.4, { y: -2 })), o = P[0]; c.put({ t: 'wallpath', nm: 'Outer edge of the shoulder, unseen', p: o, pts: P.map(q => [n2(q[0] - o[0]), n2(q[2] - o[2])]), w: .6, rise: 9, invisible: true, containment: true }); }
  { const P = [...range(0, first - 5, 3), first - 3.6].map(s => c.p(s, -6.2, { lift: -3 })).concat([c.p(first - 2.4, -3.8, { lift: -3 })]), o = P[0]; c.put({ t: 'wallpath', nm: 'Holds him on the shoulder', p: o, pts: P.map(q => [n2(q[0] - o[0]), n2(q[2] - o[2])]), w: .6, rise: 15, invisible: true, containment: true }); }

  let d = first; for (const [i, L] of NOTES.entries()) {
    const a = d + GAPS[i], b = d + L, l = b - a, s = (a + b) / 2, n = i + 1, last = d; d = b;
    if (HELD.includes(i)) { // the note is held. Its stone comes down one long note after his last leap, and shuts the way back
      c.floor(`Slab ${n}, holds`, a, b, { w: 6.4, thick: 2, color: step }).lip(b, { w: 6.2, color: edge }); holes.push([a - .1, a + 3.1]);
      box(c, `Stone ${n}, shuts the way back`, a + 1.5, 0, 1.6, [6.3, 3.2, 3], { top: crumble, side: hurt, sea: crumble, marks: standing(cracks(3, 3.2), 3.17) }, { ...FIRM, cue: c.cue(last + 9.7, { zone, delay: HEELS + 4.7 / PACE - .5, from: { move: [0, ROOF - .3, 0] }, seconds: .5, ease: 'fall', dust: 3 }) });
      continue;
    }
    const long = l > 8, life = (l + .05) / PACE + HEELS + (ACROSS.some(q => q > a && q < b) ? SPARE : 0), k = long ? 6.4 : l + .4, m = long ? a + 2.9 : s, w = OUT + 3.3, h = rad(c.heading(s)); holes.push([m - k / 2, m + k / 2]);
    const goes = (lean, extra) => ({ cue: c.cue(a, { zone, to: { move: [0, -FALL[0], 0], turn: lean, axis: [Math.sin(h), 0, -Math.cos(h)].map(v => Math.round(v * 1e3) / 1e3) }, seconds: FALL[1], gone: true, ...extra }) }); // (it feels him half a metre before the slab, and leans toward the drop as it falls)
    box(c, `Slab ${n}, goes down`, s, 0, -.4, [6.4, .8, l], { top: crumble, side: shade(crumble, -.35), marks: lying([...cracks(6.4, l), [edge, [-3.2, -l / 2 + .3], [3.2, -l / 2 + .3], [3.2, -l / 2], [-3.2, -l / 2]]], .42) }, { ...FIRM, ...goes(35, { delay: life, shake: Math.min(.5, life), ease: 'linear', dust: 3 }) });
    box(c, `Stone ${n}, comes down behind him`, m, OUT - w / 2, ROOF + 1.3, [w, 2.6, k - .05], { top: crumble, side: hurt, sea: crumble, marks: standing(cracks(k, 2.6), w / 2 + .02) }, { ...SEEN, ...goes(40, { delay: life - REACH, ease: 'fall' }) });
  }
  cliff(c, first, d + CORNER, holes);
  for (const s of ACROSS) across(c, s, s < first);

  c.checkpoint(37.6, { u: 1.4 }).lamp(37.6, { u: 1.4 }).checkpoint(105.7, { u: 1.4, nm: 'Checkpoint · the slab that holds' }).lamp(105.7, { u: 1.4 });
  c.boxes(25.4, 'wwww', { u: 3.3, along: true, nm: 'Round the shoulder' }).boxes(111.7, ['w.w', 'www'], { u: -2.3, along: true, nm: 'Behind the shut door' });
  // How he steers: with the road, by Up or by Left, while the lens swings round; then down the picture, toward the lens, and still so round the next corner.
  const [x, y, z] = c.p(20.3, 0, { y: 0 }); // (the lens has swung round here, just before the bend)
  const [near, , wide] = c.around(-1, 20.3, { side: 14 }), turn = n2(x + 6.1); // (where the lens has come halfway round: from there on the stick means what the picture shows)
  c.steer('Into the gallery', [[turn, near[1]], , wide], 'W', 'lane'); c.steer('Round the corner, by the compass', [[near[0], turn], , wide], 'S'); c.steer('The gallery', [[x - 29.4, x], , [z - 16.4, z + 193.6]], 'S'); c.steer('South-west bend', [[x, x + 20.6], , [z + 141.6, z + 193.6]], 'S');
  c.lens('The gallery, running at the lens', [[x - 39.4, x + 22.6], [y - 53.9, y + 56.1], [z - 26.4, z + 171.6]], 22, { from: 208, tilt: 21, back: 24, aim: 0, fov: 52 }); // (so far over the sea that no column lies across the slab he is about to leap to, and no farther, or Down would no longer look like down the road)
}

/** The cliff beside the road, and the roof: rock that stays between the stones that come down (`holes`). */
function cliff(c, first, end, holes) {
  const { rock } = c.C, tone = (k, s, by = .16) => shade(rock, (hash(k, s) - .5) * by), pieces = (a, b) => { const S = range(a, b, 4); return S.slice(1).map((s, i) => [(s + S[i]) / 2, s - S[i]]); };
  c.draw('Cliff of the gallery', B => { for (const s of range(first - 3, end + 1, 1.7).slice(0, -1)) { const q = CLIFF + .35 * hash('pipe', s), P = [[s, CLIFF], [s + .4, q], [s + 1.3, q], [s + 1.7, CLIFF]]; for (let k = 1; k < 4; k++) B.quad(...[[k - 1, -14], [k, -14], [k, ROOF + 3], [k - 1, ROOF + 3]].map(([j, y]) => c.p(...P[j], { y })), tone('pipe', s)); } }, SEEN);
  c.wall('Cliff beside the road', first - 3, end, { u: CLIFF + .1, side: -1, base: -3, h: ROOF, thick: .8, invisible: true });
  const cuts = [first - 1, ...holes.flat(), end - 1];
  c.draw('Roof of the gallery', B => {
    for (let i = 0; i < cuts.length; i += 2) for (const [s, l] of pieces(cuts[i], cuts[i + 1])) { const r = hash('roof', s) - .5, w = OUT + .9 + r * .8 - CLIFF; B.box(c.p(s, CLIFF - .5 + w / 2, { y: ROOF + 1.4 + r * .3 }), [w, 2.9 + r * .5, l], c.yaw(s), tone('roof', s)); }
    for (const [s, l] of pieces(first - 1, end - 1)) B.box(c.p(s, CLIFF - 3.1, { y: ROOF + 2.6 + hash('over', s) }), [6, 2.4, l + .05], c.yaw(s), tone('over', s));
  }, SEEN);
}

/** A fallen column from the cliff to a stump, or to a needle that stands beside the road over the drop. Its underside is 1.9 m up, so he has to slide; whoever does not know how climbs over it. */
function across(c, s, stump) {
  const { step, rock } = c.C, [l, r] = [-5.4, 6.9], y = 1.9 + THICK / 2, [x, h, z] = c.p(s, 0, { y }), west = u => x - u; // (it lies due west, square to the world: only there does the game look for headroom)
  const R = THICK / 2 / Math.cos(Math.PI / 6), at = (u, k) => { const a = (k + .5) * Math.PI / 3; return [west(u), h + Math.sin(a) * R, z + Math.cos(a) * R]; }, post = (B, u, low, high, r0, r1, hex) => B.drum([west(u), h - y + low, z], r0, r1, high - low, 6, hex);
  c.block('Under it he slides', s - THICK / 2, { u: (l + r) / 2, w: r - l, h: THICK, deep: THICK, y: 1.9, yaw: 0, crawlUnder: true, invisible: true, edgeGrinding: false });
  c.draw('Fallen column', B => { for (let k = 0; k < 6; k++) B.quad(at(l, k), at(l, k + 1), at(r, k + 1), at(r, k), shade(step, (k % 2 - .5) * .06)); B.add(range(0, 5, 1).map(k => at(r, k)), [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5], shade(step, -.1)); }, SEEN);
  if (stump) for (const u of [-5.6, 5.7]) c.draw('Stump under the column', B => post(B, u, -1, 1.9, 1.15, 1, shade(rock, .1)), u > 0 ? { solid: true } : SEEN); // (on the cliff's side only a picture: there he would take hold of it and shuffle round it into the mountain)
  else c.draw('Needle beside the gallery', B => { post(B, 5.7, -9, 1.9, 1.15, 1, shade(rock, .1)); post(B, 5.7, -46, -9, 3, 1.15, shade(rock, -.2)); }, SEEN);
  c.fruit([-1.2, 0, 1.2].map(k => [s + k, 0, .7]), 'Under the column');
}

/** Under a column, and out of the slide with a leap over the gap behind it. His hands may slip here too; a press that comes too soon or too late is only pressed again. */
function* under(r, s) {
  const slip = () => r.run_.slip(), on = extra => r.hold(r.forward(s + 20, 0, extra));
  yield* r.run(s - 2.4 + slip() * r.speed / 60); yield* r.slide(s + 1.3); for (let n = 6 + slip(); n > 0; n--) yield* on({ jump: false });
  for (let n = 0; r.on === 'ground'; n++) { if (n > 90) r.fail('could not leap out of the slide'); yield* on({ jump: n % 12 < 3 }); } yield* r.land();
}
/** From slab to slab, leaving each half a step before its edge; from the edge of one that holds he may pull himself up. */
function* leaps(r, from, to) { let s = r.m('first'); for (const [i, L] of [0, ...NOTES].entries()) { s += L; if (i >= from && i < to) { yield* r.jump(s - .45, HELD.includes(i) ? { hold: 8, double: 22 } : { hold: 3 }); if (r.on === 'hang') yield* r.pull(); } } }
export const legs = [
  { name: 'Round the shoulder', from: 0, flow: true, *go(r) { if (r.all) { yield* r.run(24, { u: 1.6 }); yield* r.spin({ boxes: 4, to: 40, u: 2.4, by: 4 }); } yield* r.run(34); yield* r.bank(37.6, { u: 1.4 }); } },
  { name: 'The roof comes down', from: 37.6, flow: true, *go(r) { yield* under(r, ACROSS[0]); yield* leaps(r, 1, 5); yield* r.bank(105.7, { u: 1.4 }); } },
  { name: 'And once more', from: 105.7, flow: true, *go(r) { if (r.all) { yield* r.run(110, { u: -.8 }); yield* r.spin({ boxes: 5, by: 4 }); } yield* leaps(r, 5, 6); yield* under(r, ACROSS[1]); yield* leaps(r, 7, 11); yield* r.bank(194.4, { u: 1.4 }); } }, // (that box stands at the foot of the next scene)
];

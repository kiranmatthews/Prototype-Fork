// 5. The spillway: the dam goes, and the boulder comes with it. Verb: carve. The pipes pay in boxes that only a hang reaches;
// between them the floor asks for something about every two seconds: round the cork, left, right, off the kicker, past the fins, round the block, over the sill.
import { Body, PAL, loc, lbox, cliff, rubble, falling, crates, gateZone, axisForward, axisRight, lip, chevrons, hopBars, parapet, pipe, pipeEnds, boxLine, cascade, LENS } from '../parts.mjs';
import { shade, hash, lerp, smooth, n2, range } from '../kit.mjs';
import { CISTERN_END } from './cistern.mjs';

const A = CISTERN_END, P1 = A + 28, P1e = P1 + 104, W = P1e, DROP = W + 88, P2 = DROP + 14, P2e = P2 + 102, TURN = P2e + 6, OUT = TURN + 126, END = OUT + 22;
const CORK = P1 + 78, PEN = W + 18, ROW1 = W + 30, ROW2 = W + 68, FIN1 = P2 + 36, FIN2 = TURN + 4, BLOCK = TURN + 78, SILL = TURN + 110;
export const GATE_B = END;
const swell = (s, a, b, k = 7) => smooth((s - a) / k) * smooth((b - s) / k);
/** A round pipe lying across the course from u0 to u1, closed at both ends. */
const tube = (b, c, s, u0, u1, y, r, color, n = 10) => {
  const P = (u, k) => { const a = (k + .5) / n * 2 * Math.PI; return loc(c, s, u, y + Math.sin(a) * r, Math.cos(a) * r); }, v = [], i = []; for (const u of [u0, u1]) for (let k = 0; k < n; k++) v.push(P(u, k));
  for (let k = 0; k < n; k++) { const m = (k + 1) % n; i.push(k, m, n + m, k, n + m, n + k); } for (let k = 1; k < n - 1; k++) i.push(0, k + 1, k, n, n + k, n + k + 1); return b.add(v, i, color);
};
/** A pier with a bow like a ship's, as they stand on real spillways: who does not steer is shown off to one side and loses speed, nobody is stopped.
 *  Its edge stands `tip` metres off the middle, so that a rider in the middle meets the long side of it and not the edge, and leaves on the side of the first door. The boulder smashes it. */
const pier = (c, name, s, w, h, { bow = 8, tail = 2.4, tip = 1.25, n = 4 } = {}) => {
  const b = new Body(name, { color: PAL.teal }), sink = .5, cuts = [...range(0, bow, bow / n), bow + tail], side = (e, f) => f > bow ? e * w * .38 : lerp(tip + e * .08, e * w / 2, f / bow), mid = f => (side(-1, f) + side(1, f)) / 2;
  for (let i = 0; i < cuts.length - 1; i++) { const [f0, f1] = [cuts[i], cuts[i + 1]], top = lerp(h * .7, h, Math.min(1, f1 / bow)), y = Math.min(c.y(s - bow + f0), c.y(s - bow + f1)) - sink;
    for (const e of [-1, 1]) for (let j = 0; j < 2; j++) { const ring = [[f0, mid(f0)], [f1, mid(f1)], [f1, side(e, f1)], [f0, side(e, f0)]].map(([f, u]) => c.plan.world(s - bow + f, u)); b.prism(ring, y + j * (top + sink) / 2, y + (j + 1) * (top + sink) / 2, shade(PAL.teal, (hash(name, i, j, e) - .5) * .14 + j * .05), { capBottom: true }); } }
  return c.put(b.emit({ solid: true, cue: { by: 'boulder', burst: 15, quake: .1, dust: 1.2 } }));
};
/** The rounded post at the open end of a row: from `u0` on the row to its end `u1`, `len` metres long. Who comes a metre or two too short slides along it and through the door instead of being thrown. */
const post = (c, name, s, u0, u1, h, { len = 5.5, n = 3 } = {}) => {
  const b = new Body(name, { color: PAL.teal }), at = k => [s - len + (len + .6) * k / n, lerp(u0, u1, k / n)]; for (let k = 0; k < n; k++) { const [f0, a] = at(k), [f1, d] = at(k + 1), y = Math.min(c.y(f0, a), c.y(f1, d)) - .5, ring = [[f0, u0], [f1, u0], [f1, d], ...(k ? [[f0, a]] : [])]; b.prism(ring.map(([q, u]) => c.plan.world(q, u)), y, y + .5 + h * lerp(.7, .94, (k + 1) / n), shade(PAL.teal, .03 * k), { capBottom: true }); }
  return c.put(b.emit({ solid: true, cue: { by: 'boulder', burst: 15, quake: .05, dust: 1 } }));
};
/** The wing in front of a row, from the wall `u2` to the post's tip: its face leans towards the door, so that a man on foot who comes to it slides along it to the way out and is never caught in the corner behind the post. */
const wing = (c, name, s, u0, u2, h, { len = 5.5, more = 4, n = 4 } = {}) => {
  const b = new Body(name, { color: PAL.teal }); for (let k = 0; k < n; k++) { const a = lerp(u0, u2, k / n), d = lerp(u0, u2, (k + 1) / n), f = t => s - len - more * t, ring = [[f(k / n), a], [f((k + 1) / n), d], [s - .9, d], [s - .9, a]], y = Math.min(...ring.map(([q, u]) => c.y(q, u))) - .5; b.prism((Math.sign(u2 - u0) > 0 ? ring : ring.reverse()).map(([q, u]) => c.plan.world(q, u)), y, c.y(s - len - more * (k + .5) / n, (a + d) / 2) + h * (.8 + .14 * ((k + 1) % 2)), shade(PAL.teal, (hash(name, k, s) - .5) * .12), { capBottom: true }); }
  return c.put(b.emit({ solid: true, cue: { by: 'boulder', burst: 15, quake: .1, dust: 1.5 } }));
};
export const spillway = {
  key: 'spillway', name: 'The spillway',
  layout({ plan, relief }) {
    plan.go(P1e - plan.length); plan.go(DROP + 8 - plan.length, -12); plan.go(P2e + 4 - plan.length); plan.go(OUT - plan.length, 102); plan.go(END - plan.length);
    relief.to(P1, -1.2); relief.to(P1e, -5.2);
    relief.to(DROP - 9, -2.8, (s, u) => .42 * Math.sin((s - W) / 12.5 * 2 * Math.PI) * swell(s, W + 4, DROP - 11)); relief.to(DROP, 1.05); relief.drop(4.6);
    relief.to(P2, -.4); relief.to(P2e, -5.1); relief.to(TURN + 10, -.8);
    // The bend leans in, with a double wave on it until the block; the last stretch before the sill is only the bank.
    relief.to(OUT, -8, (s, u) => -.17 * u * swell(s, TURN + 10, OUT, 22) + .42 * Math.sin((s - TURN - 12) / 17 * 2 * Math.PI) * swell(s, TURN + 12, BLOCK - 8)); relief.to(END, -.6);
  },
  build(ctx) {
    const { c, shots, paces, releases, guide, act } = ctx, col = PAL.tealPale, y0 = c.y(A), low = c.y(END) - 26;
    // Fruit lies on the line itself. The test rider aims half a second ahead of his board, so he gets the same line that much later.
    const way = (P, { from = P[0][0], to = P[P.length - 1][0], step = 11, skip = () => false } = {}) => { const f = guide(P.map(([s, u]) => [s + 10, u]), { fruit: false }); if (step) c.fruit(range(from, to, step).filter(s => !skip(s)).map(s => c.p(s, f(s + 10), .9))); };
    c.ground('Apron', A, P1, { edge: s => { const g = lerp(7, 9.6, smooth((s - A) / 10)); return [-g, g]; }, rims: [0, 0], color: col, depth: 12, cols: 3 }); for (const e of [-1, 1]) parapet(c, 'Apron wall', A + .6, P1 - 8.1, e, { u: s => lerp(7, 9.6, smooth((s - A) / 10)) - .7, color: shade(col, -.16) });
    pipe(c, 'Pipe 1', P1, P1e, { color: shade(col, .12) }); pipeEnds(c, 'Pipe 1', P1, P1e, { color: shade(col, .12) }); boxLine(ctx, 'Pipe 1 box line', P1 + 18, 1, { boxes: [[35.4, 7.5], 38.4, 41.4, 44.4, [47.3, 7.2], [50, 5.9]], lead: true, run: 17 }); // the boxes draw the arc of a hang
    // A pier on the floor: the pipe's walls are the way round it, for everybody.
    pier(c, 'Pipe pier', CORK - 1.2, 5, 2.1, { bow: 7 }); for (const e of [-1, 1]) chevrons(c, 'Round the pier', [CORK - 35, CORK - 30.5, CORK - 26], s => e * lerp(1.3, 3.1, (s - CORK + 35) / 9), { size: 1.4, side: e });
    way([[A + 8, 0], [CORK - 30, 0], [CORK - 8, -4.3], [CORK + 4, -4.3], [P1e - 4, -2.4]], { from: CORK - 38 });

    // Baffle field: a row from the right, a row from the left. The training walls start as high as the pipe and slope down: they hold in a rider who comes off the end of its wall sideways.
    const training = (a, b, u, more = () => 0) => { for (const e of [-1, 1]) c.wall('Training wall', a, b, { u: s => e * u(s), side: e, thick: 1.5, h: s => Math.max(lerp(5.4, .7, smooth((s - a) / 26)), lerp(.7, 2.3, smooth(Math.min(s - a, b - s) / 9)) + more(s, e)), color: shade(col, -.16), ds: 4 }); };
    const chute = s => lerp(12, 9.6, smooth((s - DROP + 18) / 16)); training(W - 1.5, DROP - .1, chute, (s, e) => (e > 0 ? 2 * swell(s, W + 14, ROW1 + 16, 6) : 0) + .5 * smooth((s - DROP + 9) / 8)); // higher beside the ramp; before the drop they close in to the width of the next pipe
    c.ground('Baffle field', W, DROP - 9, { rims: [0, 0], w: 24, color: shade(col, -.06), depth: 13, cols: 5, ds: 1.6 }); c.ground('Baffle kicker', DROP - 9, DROP, { rims: [0, 0], edge: s => [-chute(s) - .4, chute(s) + .4], color: PAL.line, sideColor: shade(col, -.3), depth: 13 }); lip(c, 'Baffle brink', DROP, -9.6, 9.6, PAL.white);
    const row = (s, u0, u1) => rubble(c, 'Baffle row', s, (u0 + u1) / 2, [u1 - u0, 2.1, 2.1], { color: PAL.teal, split: [Math.round((u1 - u0) / 2.1), 2, 1] }); // it runs into the training wall, so there is no corner to be caught in
    row(ROW1, -1.8, 12.3); row(ROW2, -12.3, 1.8); post(c, 'Baffle post', ROW1, .8, -1.8, 2.1); post(c, 'Baffle post', ROW2, -.5, 1.8, 2.1); wing(c, 'Baffle wing', ROW1, .8, 3.5, 2.1, { more: 1.6, n: 1 }); wing(c, 'Baffle wing', ROW2, -.5, -11.9, 2.1, { n: 5 });
    chevrons(c, 'Baffle way', [ROW1 - 26, ROW1 - 21.5, ROW1 - 17], s => lerp(-.4, -3.4, (s - ROW1 + 26) / 9), { size: 1.5, side: -1 }); chevrons(c, 'Baffle way', [ROW2 - 25, ROW2 - 20.5, ROW2 - 16], s => lerp(-1.8, 1.8, (s - ROW2 + 25) / 9), { size: 1.5, side: 1 });
    // The other way past the first row is over it: up the ramp, through the boxes and down in line with the second door. It fills the lane up to the wall, so nobody ends up beside it, and its open side is a bank, not an edge to be caught on.
    { const a = W + 15.6, b = ROW1 - 1.07, u = 6.6, h = 2.5, ya = c.y(a, u), yb = c.y(b, u) + h; c.ground('Baffle ramp', a, b, { edge: () => [u - 3.4, 12.2], cols: 9, y: (s, q) => lerp(c.y(s, q) - .02, lerp(ya, yb, (s - a) / (b - a)), smooth((q - u + 3.4) / 1.9)), color: PAL.line, sideColor: PAL.stoneDark, depth: h + 1.8, ds: 2, front: false, extra: { cue: { by: 'boulder', burst: 13, dust: 1 } } });
      for (const k of [u - .4, u + 2]) for (const [d, up] of [[4.6, 2.7], [8, 1.7]]) c.crate(b + d, k, { y: c.y(b, k) + up }); } // two pairs: one for the way from the middle, one for a rider who comes off the pipe's wall
    way([[P1e, -2], [ROW1 - 4, -3.8], [ROW1 + 2, -3.8], [ROW2 - 3, 3.9], [ROW2 + 2, 3.9], [DROP - 3, .6], [P2 + 4, 0]], { from: P1e + 5, to: DROP - 16 });
    crates(c, W + 49, -9.6, [[0, 0], [1, 0], [0, 0, 1]]);
    c.fruit([1, 5, 9, 13].map((d, i) => c.p(DROP + d, 0, 0, c.y(DROP - .5) + [1.6, 2, 1.2, -1][i])));

    // The penstock: it crosses over the field as high as the boulder is tall. The boulder takes the middle of it along, and its water stands where it was.
    { const r = 2.3, y = c.y(PEN) + 13.5 + r, reach = 15.4, iron = PAL.brickDark, ring = PAL.cream, whole = new Body('Penstock', { color: iron }), mid = new Body('Penstock, middle', { color: iron });
      const run = (b, u0, u1, n, k0 = 0) => { for (let i = 0; i < n; i++) { const p = lerp(u0, u1, i / n), q = lerp(u0, u1, (i + 1) / n); tube(b, c, PEN, p + .03, q - .03, y, r, shade(iron, (hash('pn', k0, i) - .5) * .14)); tube(b, c, PEN, q - .5, q + .02, y, r + .3, shade(ring, -.06)); } };
      run(mid, -reach, reach, 8); run(whole, -88, -reach - .6, 6, 1); run(whole, reach + .1, 36, 2, 2);
      for (const e of [-1, 1]) for (let j = 0; j < 7; j++) { const h = (y - r - low + 4) / 7; lbox(whole, c, PEN, [e * 17.4, low - 4 + (j + .5) * h, 0], [3.4 + (6 - j) * .22, h - .1, 3.6 + (6 - j) * .22], shade(PAL.stone, (hash('pp', e, j) - .5) * .12 - .1)); }
      c.put(whole.emit({ doubleSided: true })); const zone = gateZone(c, PEN - 3, 26, 26, 2, c.y(PEN) + 9); c.put(mid.emit({ doubleSided: true, cue: { by: 'boulder', zone, burst: 13, quake: .55, dust: 4 } }));
      const spray = new Body('Penstock water', { color: PAL.water }), sheet = (u0, u1, y1) => { const n = Math.round((u1 - u0) / 1.5); for (let i = 0; i < n; i++) { const h = hash('pw', i, u0), f = k => 1.6 * (hash('pf', k, u0) - .5), p = (k, q) => loc(c, PEN, lerp(u0, u1, k / n), q ? y1 : y + .6, f(k) * (1 + q)); spray.quad(p(i, 0), p(i, 1), p(i + 1, 1), p(i + 1, 0), h < .4 ? shade(PAL.water, .16) : h < .75 ? shade(PAL.water, .42) : PAL.foam); } };
      sheet(-12.6, 12.6, c.y(PEN)); for (const e of [-1, 1]) sheet(Math.min(e * 12.6, e * 15.8), Math.max(e * 12.6, e * 15.8), low - .4); // blue against the white of the dam, from one broken end to the other
      c.put(spray.emit({ doubleSided: true, castShadow: false, cue: { by: 'boulder', zone, delay: .36, seconds: .55, hidden: true, from: { turn: -86, axis: axisRight(c, PEN), pivot: loc(c, PEN, 0, y).map(n2) }, dust: 2 } })); } // it swings down out of the broken pipe, so nothing of it shows above

    // Pipe 2, the other wall. A fin closes the right half of its floor and runs up into the wall, so there is one way past; the line up the left wall is free. The second fin closes the left half,
    // far enough behind the pipe that whoever comes down from the boxes has time to see it. Between it and the wall a lane stays open for a rider who comes off the pipe's wall.
    // Here the line has two storeys: a row for a rider who keeps Jump held, and above it one for a rider who lets go at the red bars under the lip.
    // The walls beside the landing are as high as the road he comes from, and go down with his flight.
    c.ground('Landing', DROP, P2, { rims: [0, 0], w: 21, color: col, depth: 12 }); for (const e of [-1, 1]) c.wall('Chute wall', DROP, P2 + .6, { u: () => e * 10, side: e, thick: 1.5, h: s => 1.1 + 4.4 * (1 - smooth((s - DROP) / (P2 - DROP))), color: shade(col, -.16), ds: 2 }); pipe(c, 'Pipe 2', P2, P2e, { color: shade(col, .12) }); pipeEnds(c, 'Pipe 2', P2, P2e, { color: shade(col, .12) }); boxLine(ctx, 'Pipe 2 box line', P2 + 5, -1, { boxes: [[38.4, 11.4], [41.4, 11], [44.4, 10.4], [47.5, 9.1], [50.3, 7.4], [38.4, 7.5], [41.4, 7.6], [44.4, 7.6]], kinds: ['wood', 'life'], pop: true, lead: true });
    for (const [s, e, u, w] of [[FIN1, 1, 3.6, 9.4], [FIN2, -1, -3.1, 8.2]]) { rubble(c, 'Pipe fin', s, u, [w, 1.5, 1.6], { color: PAL.teal }); chevrons(c, 'Past the fin', [s - 26, s - 21.5, s - 17], q => e * lerp(2.6, .6, (q - s + 26) / 9), { size: 1.4, side: -e }); }
    way([[P2 + 6, 0], [FIN1 - 6, -3.8], [FIN1 + 6, -3.8], [FIN1 + 34, -1], [FIN2 - 7, 3.8], [FIN2 + 4, 3.8], [TURN + 20, 2.4]], { from: P2 + 20 });

    // Banked bend round to the east, walled on both sides all the way to the mill.
    const bendEdge = s => { const g = lerp(10.8, 11.2, smooth((s - P2e) / 16)); return [-g, g]; }; c.ground('Bend, run-in', P2e, TURN + 10, { rims: [0, 0], edge: bendEdge, color: shade(col, -.04), depth: 14, cols: 5, ds: 2 }); c.ground('Banked bend', TURN + 10, OUT, { rims: [0, 0], edge: bendEdge, color: shade(col, -.04), depth: 14, cols: 5, ds: 2, front: false }); c.ground('Mill apron', OUT, END, { rims: [0, 0], w: 21, color: shade(col, .06), depth: 12 });
    training(P2e - 1.5, END - 16.5, s => lerp(10.5, 11, smooth((s - P2e) / 16)) - .5 * smooth((s - OUT + 12) / 11), (s, e) => e > 0 ? 1.7 * swell(s, TURN + 4, OUT - 6, 10) : 0); // the inner one is higher: the road leans that way, and a hop must not carry him over it
    // Pipe rings drop over the bend, one after the other, and the road runs through them. They stand on the walls: nothing of them is in his way.
    for (const [s, at] of [[TURN + 40, TURN + 10], [TURN + 58, TURN + 28]]) { const b = new Body('Culvert ring', { color: PAL.cream }), y = c.y(s), n = 14, r = 12.3; for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; lbox(b, c, s, [Math.cos(a) * r, y + .4 + Math.sin(a) * r, 0], [1.8, 2.8, 4.6], i % 2 ? PAL.cream : shade(PAL.brick, .1), { roll: a * 180 / Math.PI }); }
      for (const e of [-1, 1]) lbox(b, c, s, [e * 12.3, y + .7, 0], [2, 3.2, 4.9], shade(PAL.cream, -.08)); b.turn(9.6, axisForward(c, s), loc(c, s, 0, y)); falling(c, b, { at, delay: 0, seconds: .75, move: [0, 12, 0], quake: .6, dust: 5 }); }
    // An arc of fruit over the second wave and through the first ring: a hop that costs nothing, eighty metres before one that counts.
    act(TURN + 29.5, 'ollie'); c.fruit([[32, 1.5], [35.5, 2.2], [39, 2.2], [42.5, 1.4]].map(([d, y]) => c.p(TURN + d, .6, y)));
    rubble(c, 'Bend block', BLOCK, 5.6, [13.6, 2.4, 2.6], { color: PAL.teal, split: [6, 2, 1] }); chevrons(c, 'Past the block', [BLOCK - 27, BLOCK - 22.5, BLOCK - 18], s => lerp(0, -3.6, (s - BLOCK + 27) / 9), { size: 1.5, side: -1 });
    // The first thing in the course that he must hop: the same height all the way across, marked, with the boulder well behind him.
    // Who runs into it stops dead, and that stretch of bricks gives way: its zone is so low that only a board on the road touches it.
    for (let i = -2; i <= 2; i++) { const u = i * 4.52; rubble(c, 'Bend sill', SILL, u, [4.52, .7, 1.8], { color: PAL.brick, split: [3, 1, 1], nose: false, extra: { cue: { by: 'runner', zone: [...loc(c, SILL - 1.2, u, c.y(SILL - 1.2, u) - .1).map(n2), 5.5, 1, 1.5, c.yaw(SILL)], delay: .16, burst: 7, quake: .25, dust: 1.5 } } }); }
    hopBars(c, 'Bend sill bars', SILL, -9.6, 9.6); act(SILL - 6.5, 'ollie');
    way([[TURN + 18, 2.4], [TURN + 34, .6], [TURN + 50, 0], [BLOCK - 24, 0], [BLOCK - 5, -4.9], [BLOCK + 4, -4.9], [SILL - 10, -1.5], [SILL + 10, 0], [END - 10, 0]], { from: TURN + 20, skip: s => s > TURN + 26 && s < TURN + 46 || s > SILL - 16 && s < SILL + 14 }); c.fruit([-4, 0, 4, 8].map((d, i) => c.p(SILL + d, -.8, [2.1, 2.7, 2.5, 1.6][i])));
    crates(c, SILL + 12, 7.4, [[0, 0], [1, 0], [2, 0]]); crates(c, TURN + 30, 9, [[0, 0], [1, 0]]);

    // --- the dam behind it all ---
    const DAM = '#a7bdb8', FOOT = -57, SHELF = 24, CREST = 45.4, dam = new Body('Dam', { color: DAM }), slab = (b, r, y, w, h, f, d, t = 0) => lbox(b, c, A, [r, y0 + y + h / 2, f - d / 2], [w, h, d], shade(DAM, t));
    // It breaks from the middle outward: each bay trembles, its upper half bursts, and the lake comes down over what is left.
    const crown = (() => { const p = loc(c, A + 12, 0, y0 + 54).map(n2); return [...p, 18, 18, 18]; })(), GIVES = { '-1': .35, 1: .6, '-2': 1.4, 2: 1.7, '-3': 2.4, '-4': 3.4, '-5': 4.6 }, right = axisRight(c, A);
    const pour = (name, r0, r1, top, bottom, f, lean, cue, o = {}) => { const b = new Body(name, { color: PAL.foam }); cascade(b, c, A, r0, r1, y0 + top, y0 + bottom, { f, out: 3, step: 2.1, seed: `${name}${r0}`, ...o }); // it starts leaning back into the dam and swings out, so its front runs down the face
      c.put(b.emit({ doubleSided: true, castShadow: false, cue: { hidden: true, seconds: 2.1, from: { turn: -lean, axis: right, pivot: loc(c, A, (r0 + r1) / 2, y0 + top, f).map(n2) }, dust: 0, ...cue } })); };
    for (let i = -6; i <= 6; i++) { if (!i) continue; const n = Math.abs(i), e = Math.sign(i), r = i * 12.4, f = -.6 - n * .5, tone = (hash('dm', i) - .5) * .08, gives = GIVES[i];
      if (n === 1) { slab(dam, r, FOOT, 12.2, -9.2 - FOOT, f, 14, tone); slab(dam, r, 22.2, 12.2, SHELF - 22.2, f, 14, tone); } else slab(dam, r, FOOT, 12.2, SHELF - FOOT, f, 14, tone); // the hall runs out between the first two
      slab(dam, r - e * 5.4, FOOT, 2.4, SHELF - FOOT, 2.6 - n * .5, 4.4, -.1);
      if (gives === undefined) { slab(dam, r, SHELF, 12.2, 52 - SHELF, f, 14, tone); slab(dam, r - e * 5.4, SHELF, 2.4, 24, 2.6 - n * .5, 4.4, -.1); slab(dam, r, 51, 12.6, 3, f + 2, 16, .1); continue; }
      const b = new Body(`Dam, bay ${i}`, { color: DAM }); for (let k = -1; k <= 1; k++) { const notch = n === 1 && k === -e; for (let j = 0; j < 4; j++) if (!notch || j < 3) slab(b, r + k * 4.07, SHELF + j * 7, 4.04, 6.96, f - .2 * hash('db', i, k, j), 12, tone + (hash('dt', i, k, j) - .5) * .06); if (!notch) slab(b, r + k * 4.2, 52, 4.16, 2.6, f + 2, 15, .1); }
      for (let j = 0; j < 2; j++) slab(b, r - e * 5.4, SHELF + j * 10.4, 2.4, 10.3, 2.6 - n * .5, 4.2, -.1);
      c.put(b.emit({ cue: { by: 'boulder', zone: crown, delay: gives, shake: Math.min(gives, .6), burst: 11, quake: .4, dust: 5 } })); pour(`Dam fall ${i}`, r - 5.6, r + 5.6, 45, -53, f + .3, 6.5, { by: 'boulder', zone: crown, delay: n2(gives + .1) }); }
    // The middle: a notch in the crest, the overflow, and a spout over the road with the boulder on its end.
    slab(dam, 0, 22.2, 12.4, 7.8, -1, 14, -.04); c.put(dam.emit({}));
    { const b = new Body('Dam, spout', { color: DAM }); for (let k = -1; k <= 1; k++) for (let j = 0; j < 2; j++) slab(b, k * 4.12, 30 + j * 7.7, 4.08, 7.66, -1, 12, -.04 + (hash('dc', k, j) - .5) * .06);
      for (const e of [-1, 1]) { for (let j = 0; j < 4; j++) slab(b, e * 1.95, CREST - 2.5, 3.8, 2.4, 3.4 + j * 4.05, 4, .04 + (hash('dl', e, j) - .5) * .08); for (const [j, [len, y]] of [[9.6, 39.6], [6, 36.4], [2.8, 33.2]].entries()) slab(b, e * 1.7, y, 3.2, 3.1, len - .6, len, -.12 - j * .03); }
      c.put(b.emit({ cue: { by: 'boulder', zone: crown, burst: 9, quake: .8, dust: 6 } })); }
    { const spill = new Body('Dam overflow', { color: PAL.foam }); for (const e of [-1, 1]) cascade(spill, c, A, e * 5.2 - 1.2, e * 5.2 + 1.2, y0 + CREST, y0 + 22.3, { f: -.8, out: 1.7, step: 1.2, seed: `do${e}`, foam: false }); c.put(spill.emit({ doubleSided: true, castShadow: false })); }
    // While he is still in the doorway: the overflow swells, cracks run out from the spout.
    for (const e of [-1, 1]) pour(`Dam overflow swells ${e}`, e > 0 ? 6.2 : -10.2, e > 0 ? 10.2 : -6.2, CREST - 1.4, 22.3, -.7, 16, { by: 'runner', zone: gateZone(c, A + 1, 16, 12, 2), delay: .1, seconds: .6 }, { out: 2.2, step: 1.3, foam: false });
    { const b = new Body('Dam cracks', { color: PAL.dark }); for (const [k, pts] of [[[-2, 44], [-5.4, 38], [-4.6, 33], [-9, 28]], [[2, 44], [6, 39], [5, 34], [10.4, 30], [11.4, 25]], [[-6.6, 43], [-11, 40.6], [-12.4, 36], [-17, 33.4]], [[6.6, 42], [12, 43.6], [15, 38], [18, 37]]].entries()) for (let i = 0; i < pts.length - 1; i++) { const [p, q] = [pts[i], pts[i + 1]], w = .42 - .08 * i, f = -.5 - (Math.abs(p[0]) > 6 ? .1 : 0) + .04 * (k % 2); b.quad(loc(c, A, p[0], y0 + p[1] - w, f), loc(c, A, q[0], y0 + q[1] - w * .7, f), loc(c, A, q[0], y0 + q[1] + w * .7, f), loc(c, A, p[0], y0 + p[1] + w, f), PAL.dark); }
      c.put(b.emit({ doubleSided: true, castShadow: false, solid: false, cue: { by: 'runner', zone: gateZone(c, A + 2, 16, 12, 2), hidden: true, gone: true, to: { move: [0, .02, 0] }, seconds: 1.35, ease: 'linear', dust: 0 } })); }
    pour('Dam fall, middle', -6.4, 6.4, CREST - .6, .2, -.4, 12, { by: 'boulder', zone: crown, delay: .25, seconds: 1.5 }, { out: 4.2 });

    cliff(c, 'Spillway wall', A + 4, P2e, 1, { u: s => 26 + 8 * Math.sin(s / 27), y0: () => low - 4, h: s => 70 + 10 * Math.sin(s / 19), lean: .1, rows: 6, step: 11, color: '#a3b3ac', rough: 2.4, tint: .2 });
    cliff(c, 'Spillway wall, outer', TURN - 60, END - 30, -1, { u: s => 40 + 8 * Math.sin(s / 21), y0: () => low - 4, h: s => 62 + 12 * Math.sin(s / 17), lean: .12, rows: 5, step: 14, color: '#8fa09a', rough: 3 });
    cliff(c, 'Spillway valley, far side', A + 14, TURN - 44, -1, { u: s => 78 + 10 * Math.sin(s / 23), y0: () => low - 4, h: s => 74 + 14 * Math.sin(s / 29), lean: .18, rows: 5, step: 17, color: '#a3b3ac', rough: 3.4 });
    const pool = new Body('Spillway pool', { color: PAL.water }), [px, pz] = c.plan.world((A + END) / 2 + 20, -30); pool.box([px + 20, low - .5, pz], [460, 1, 520]); c.put(pool.emit({ castShadow: false })); c.put({ t: 'pit', p: [n2(px + 20), n2(low + 1), n2(pz)], s: [460, 1, 520], invisible: true, nm: 'Spillway pool' });
    releases[2] = { from: A + 12, at: A + 17, drop: 46, quake: .8 }; paces[2] = 25;
    // It hangs back while the road asks for most, so that a mistake is not the end, and closes up again on the bend, where he is fast.
    ctx.paceKeys.push({ s: A + 14, pace: 22.6 }, { s: W + 46, pace: 22.6 }, { s: W + 72, pace: 23.6 }, { s: P2 + 26, pace: 29.4 }, { s: P2e + 20, pace: 27.4 }, { s: TURN + 72, pace: 22 });
    c.bound(A + .6, END + .3, { early: 1.2, late: 2.4 });
    // The lens looks up at the dam until the boulder is down, then goes long; it stays low under the penstock and rises again for the baffles. In the bend it swings out a little, or the boulder would be out of the picture.
    shots.push({ s: A + 3, distance: 27, height: 5.4, fov: 62, lead: 0, lift: 7.4 }, { s: A + 16, distance: 42, height: 9, fov: 66, lead: 0, lift: 14.4 }, { s: A + 32, distance: 46, height: 9.5, fov: 62, lead: 0, lift: 11.5 }, { s: A + 54, distance: 48, height: 9, fov: 56, lead: 0, lift: 11.5 }, { s: P1 + 50, distance: 51, height: 7.6, fov: 40, lead: 5.5, lift: 3 }, { s: P1 + 90, ...LENS.road, height: 7.6, lift: 3 }, { s: W + 8, ...LENS.road, height: 10, lift: 2.6 }, { s: ROW2 - 2, ...LENS.road, height: 9.6, lift: 2.4 }, { s: DROP - 4, ...LENS.low, height: 7.4, lift: 2.4 }, { s: P2 + 24, ...LENS.road, height: 11, fov: 38, lift: 3.4 }, { s: TURN + 2, ...LENS.bend, height: 8.6 }, { s: TURN + 40, ...LENS.bend, height: 7.8, lift: 2.6, orbit: 9 }, { s: TURN + 74, ...LENS.bend, orbit: 10 }, { s: OUT - 10, ...LENS.gate, orbit: 6 });
  },
};

// A lava tube. Something heavy walks in it, one step ahead of him: stones as wide as the tube come down where he will be, and are up again when he is there.
// The mountain plays the tune and he plays it 2 s later: each foot comes down as he lands. In the second half only its footprints are left to run on.
import { BEATS } from './tune.mjs';
import { FIRM, SEEN, box, face, rock } from './gallery.mjs';
import { clamp, hash, n2, range, shade } from '../kit.mjs';
import { facets, rgb, river } from '../look.mjs';
export const title = 'The footsteps';
export function lay(line) {
  line.bend(14, 15).bend(28.8, -30).bend(14.8, 15).bend(14, -15).bend(28.8, 30).bend(17.6, -15).go(2.5).step(5.6).go(2.5);
}

const FIRST = 1.01, PACE = 9, AHEAD = 2.06;                              // the first runner is in the mouth at that moment of the bar; every foot comes down that long before him
const BLOWS = [0, 14.4, 28.8, 36, 43.2, 57.6, 72, 86.4, 93.6, 100.8];   // where the feet come down: long, long, short, short, long, twice
const PRINTS = [[68.1, 78], [82.1, 88.2], [91.9, 95.4], [99.1, 106.2]]; // what they have left of the floor over the river
const EDGES = [64, ...PRINTS.map(p => p[1])];                            // where he leaps
const HALF = 4.5, RISE = 4.8, DEEP = 3;                                  // half a doorway; how high a sill comes out of the road, and its length
const SILLS = [{ a: -6.9, flush: FIRST - .51 }, { a: 52.3, flush: FIRST - .41 }];          // the near edge of each, and the moment it lies flush: whoever is let in then passes the next foot in the clear
const DRY = [[30.6, 34], [37.8, 41.2]], TOLL = [[7.2, -2.2], [21.6, 2.2]]; // two gaps under the short notes, over a dry floor: here he learns the pair that lies over the river later. And two boxes between the long ones, left and right
const SKY = [43.4, 56.2], ROOF = 106.5, LIFT = 118, END = 122.9;         // the hall under the open sky; the end of the roof; the lifting stone and what lies behind it
const when = s => FIRST + s / PACE;

export function draw(c) {
  const { floor, step, hurt, edge } = c.C;
  // --- the feet. A sill in front of each phrase lets him in only in step, and holds him without harm: without it six of sixteen who simply run are under the first foot as it falls
  mouth(c, SILLS[0], [[-6.1, .4, 7.6], [-6, 2.7, 9.4], [-8.3, 1.4, 10.6], [-10.6, .6, 13], [-8.4, 3.9, 12.2], [6.1, .4, 7], [6, 2.7, 8.6], [8.3, 1.6, 7.4], [8.1, 3.9, 9.6]]);
  BLOWS.forEach((s, i) => c.crusher(`Footstep ${i + 1}`, s, { w: 8, l: 3.4, at: when(s) - AHEAD, tex: 'solid', color: hurt }));
  mouth(c, SILLS[1], [[-6.1, .4, 5.6], [-6, 2.7, 7.2], [6.1, .4, 6.4], [6, 2.7, 8]]);
  marks(c);

  // --- what he runs on
  [0, ...DRY.flat(), SKY[0]].forEach((s, i, S) => { if (i % 2) c.floor('Floor of the tube', S[i - 1], s, { w: 10.6, thick: 3, groundSpeedLimit: PACE }); }); // (at a runner's pace on the board too: it is the pace of the feet)
  for (const [, far] of DRY) c.plank('Ramp out of the gap', far - 2.7, far + .05, { w: 10.4, y: -.9, to: .02, thick: 1.4, color: '#6a6f8c', edgeGrinding: false });
  c.floor('Dry floor under the gaps', DRY[0][0] - .4, DRY[1][1] + .4, { w: 10.5, y: -.9, thick: 1.4, color: '#6a6f8c', edgeGrinding: false });
  for (const [s] of DRY) c.lip(s, { w: 9.4, color: edge }); for (const [s, u] of TOLL) c.boxes(s, ['w', 'w'], { u, nm: 'Between the feet' });
  c.floor('Floor under the skylight', ...SKY, { w: 17, thick: 3, groundSpeedLimit: PACE }).floor('Floor of the tube', SKY[1], EDGES[0], { w: 11, thick: 5, groundSpeedLimit: PACE }).floor('Last hall', 110.2, LIFT, { w: 12, thick: 5 });
  PRINTS.forEach(([a, b], i) => c.floor(`Footprint ${i + 1} over the river`, a, b, { w: 6.4, thick: 5, color: step }));
  for (const s of EDGES) c.lip(s, { w: s === EDGES[0] ? 10 : 6.2, color: edge });
  c.put(...river('Lava under the tube', range(62, 112, 2.5).map(s => [...c.p(s, 0, { y: -3 }), 13.4]), { kills: true, thread: .16, rim: 1 }));
  c.mover('Lifting stone', LIFT + 2.5, { w: 6.4, l: 4.96, thick: 9, y: 2.8, amp: 2.8, at: FIRST + 2.43, ...BEATS });
  for (const side of [-1, 1]) box(c, 'Rock beside the lifting stone', LIFT + 2.6, side * 4.76, .8, [3, 9.6, 4.8], { top: floor, side: c.C.rock }, FIRM); // (a double jump and a pull-up take him over it: quicker than the stone, for whoever dares)

  ridge(c);
  c.lens('In the tube', c.around(-14, 120.7, { side: 19, low: 16, high: 22 }), 10, { course: true, tilt: 12, back: 4, aim: 2, fov: 60 }); // (so near that it stands inside the foot or the sill he has just passed, whose sides are drawn from outside only: whoever stops behind one still sees himself)
  c.checkpoint(51.2, { u: 1.4 }).lamp(51.2, { u: 1.4 }).checkpoint(113, { u: 1.4, nm: 'Checkpoint · before the lifting stone' }).lamp(113, { u: 1.4 });
  c.boxes(50.9, ['w.w', 'www'], { u: -3.2, nm: 'Under the skylight' }).boxes(76.4, ['w', 'w'], { u: 2.2, nm: 'End of the first footprint' }).boxes(104.8, ['w', 'w'], { u: -2.2, nm: 'End of the last footprint' });
  c.boxes(115, ['w.', 'ww'], { u: -3.4, along: true, nm: 'While the stone comes down' });
}

/**
 * A doorway of broken organ pipes, [metres to the right, metres on, height], with one fallen across it, and between them the sill: a stone that rises out of the road once a bar.
 * Over the doorway an unseen wall goes on, from as high as his head: whoever climbs onto the sill rides up and down on it and gets in no sooner than the others.
 */
function mouth(c, { a, flush }, pipes) {
  const door = a + DEEP, tint = i => shade(c.C.rock, (hash('pipe', a, i) - .5) * .14);
  c.mover('Sill, rises once a bar', a + DEEP / 2, { w: 2 * HALF + .5, l: DEEP, thick: RISE + 3, y: RISE / 2 + .02, amp: RISE / 2, at: flush + 1.6, ...BEATS });
  c.draw('Broken pipes round the mouth', B => { pipes.forEach(([u, d, h], i) => B.drum(c.p(a + d, u, { y: -8 }), 1.5, 1.42, 8 + h, 6, tint(i), { turn: hash('turn', i) })); B.box(c.p(door + .9, 0, { y: 5.9 }), [11.6, 2.9, 1.9], c.yaw(door), shade(c.C.rock, .05)); }, SEEN);
  for (const e of [-1, 1]) c.wall('Beside the sill', a - .8, door + 1, { u: e * HALF, side: e, h: 14, thick: 3.2, invisible: true });
  c.wall('Over the doorway', door, door + 1, { u: HALF, side: -1, thick: 2 * HALF, base: 3, h: 14, invisible: true });
}

/** Where the feet come down: a magenta rim round pale stone, square to the world as the stones are. In the second half these places are all that is left of the floor. */
function marks(c) {
  const { step, hurt } = c.C, T = [], r = .28;
  for (const s of BLOWS) { const [x, y, z] = c.p(s, 0, { y: .06 }), X = 1.7, Z = s > EDGES[0] ? 3.2 : 4;
    for (const [x0, x1, z0, z1, hex] of [[r - X, X - r, r - Z, Z - r, step], [-X, X, Z - r, Z, hurt], [-X, X, -Z, r - Z, hurt], [-X, r - X, r - Z, Z - r, hurt], [X - r, X, r - Z, Z - r, hurt]]) { const [p, q, m, n] = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]].map(([a, b]) => [x + a, y, z + b]); T.push([p, q, m, rgb(hex)], [p, m, n, rgb(hex)]); } }
  c.put({ nm: 'Where the feet come down', ...facets(T, SEEN) });
}

// --- the rock -------------------------------------------------------------------------------------------------------------
/** Half the way from wall to wall. The hall under the sky is a round chamber, and over the river there is fire on both sides of him. */
const wide = s => s > SKY[0] && s < SKY[1] ? 5 + 2.8 * Math.sin((s - SKY[0]) / (SKY[1] - SKY[0]) * Math.PI) : 5 + 1.3 * clamp((s - SKY[1]) / 8, 0, 1) * clamp((LIFT - s) / 8, 0, 1);
const rough = (s, k, by) => by * (hash(Math.round(s * 10), k) - .5), across = (points, half, by, seed) => s => points.map(([k, y], i) => [k * half(s) + rough(s, i + seed, by), y < 0 ? y : y + rough(s, i + seed + 9, by)]);
/** The tube as the lens in it sees it, and the ridge as it looks from the sea and from the kite: nine points across for both. */
const tube = low => across([[-1, -low], [-1.02, 2.2], [-.93, 4.7], [-.6, 6.5], [0, 7.3], [.6, 6.5], [.93, 4.7], [1.02, 2.2], [1, -low]], wide, .3, 0);
const crown = across([[-1.2, -8], [-1, 1], [-.86, 6], [-.5, 8.8], [0, 9.8], [.5, 9], [.86, 6.2], [1, 1], [1.2, -8]], s => wide(s) + 3.6, 1, 40);
/** Without a roof, on one side of the hall: up the wall to its brim, and from the brim down the flank of the ridge. */
const order = (side, q) => side < 0 ? q : q.reverse(), brim = (s, side) => [side * wide(s) * 1.16, 8.2 + rough(s, side, 1.4)];
const wall = (side, low) => s => order(side, [...[[1, -low], [1.02, 2.6], [1.08, 5.6]].map(([k, y]) => [side * k * wide(s), y]), brim(s, side)]);
const flank = side => s => { const q = crown(s); return order(side, [brim(s, side), ...(side < 0 ? [q[2], q[1], q[0]] : q.slice(6))]); };

function ridge(c) {
  const warm = { paint: y => y < 2.5 ? c.C.glow : c.C.rock }, out = { outside: true }, front = SILLS[0].a + DEEP + .4, opening = (s, low, ahead) => face(c, 'Rock round the opening', s, tube(low)(s), crown(s), ahead);
  rock(c, 'Tube', front, SKY[0], tube(1)); rock(c, 'Ridge over the tube', front, SKY[0], crown, out); opening(front, 1); opening(SKY[0] - .1, 1, true);
  rock(c, 'Tube over the river', SKY[1], ROOF, tube(5), warm); rock(c, 'Ridge over the tube', SKY[1], ROOF, crown, out); opening(SKY[1], 1); opening(ROOF, 5, true);
  for (const side of [-1, 1]) { // (the walls of the halls begin inside the tube, so that no light comes in between)
    rock(c, 'Wall of the skylight hall', SKY[0] - .6, SKY[1] + .6, wall(side, 1)); rock(c, 'Wall of the last hall', ROOF - .6, END, wall(side, 5), warm); rock(c, 'Flank of the ridge', ...SKY, flank(side)); rock(c, 'Flank of the ridge', ROOF, END, flank(side));
    face(c, 'End of the ridge', END, wall(side, 5)(END), flank(side)(END).reverse(), true);
    // One unseen wall along each side, from the sill to the shoulder, without a joint: nobody can take hold of it, and its top is out of his reach.
    const half = [[front, HALF], [SKY[0] - .4, HALF], [SKY[0] + 1.4, 6.4], [SILLS[1].a - 1.4, 6.4], [SILLS[1].a - .6, HALF], [SKY[1], HALF], [SKY[1] + 1, HALF + .6], [LIFT, HALF + .6], [LIFT + .4, 6.1], [END, 6.1]], P = [];
    for (let i = 1; i < half.length; i++) { const [a, u] = half[i - 1], [b, v] = half[i]; for (const s of range(a, b, 2).slice(0, -1)) P.push(c.p(s, side * (u + (v - u) * (s - a) / (b - a) + .3), { y: -3 })); } P.push(c.p(END, side * 6.4, { y: -3 }));
    c.put({ t: 'wallpath', nm: 'Wall of the tube, unseen', p: P[0], pts: P.map(q => [n2(q[0] - P[0][0]), n2(q[2] - P[0][2])]), w: .6, rise: 17, invisible: true, containment: true });
  }
}

export const legs = [
  { name: 'Under the footsteps', from: -17.6, flow: true, *go(r) { if (r.all) for (const [s, u] of TOLL) { yield* r.run(s - 4.5, { u: u / 2.2, by: 9 }); yield* r.spin({ boxes: 2, to: s + 6, u: u / 2.2, by: 1.1 }); } yield* r.run(DRY[0][0] - 3, { by: 9 }); for (const [s] of DRY) yield* r.jump(s - .45, { hold: 3 }); yield* r.run(47); if (r.all) { yield* r.run(49.7, { u: -3.2 }); yield* r.spin({ boxes: 5, by: 4 }); } yield* r.bank(51.2, { u: 1.4 }); } },
  { name: 'On its footprints', from: 51.2, flow: true, *go(r) { yield* r.run(60, { by: 6 });
    for (const [i, s] of EDGES.entries()) { const side = r.all && [0, 1, 0, 0, -1][i]; if (side) { yield* r.run(s - 5, { u: side }); yield* r.spin({ boxes: 2, to: s, u: side, by: .6 }); } yield* r.jump(s - .45, { hold: 3 }); if (r.on === 'hang') yield* r.pull(); } // (the boxes at the end of a print fall to one spin in passing)
    yield* r.bank(113, { u: 1.4 }); } },
  { name: 'Up on the lifting stone', from: 113, flow: true, *go(r) { if (r.all) yield* r.spin({ boxes: 3, to: 115.6, u: -3, by: 4 });
    for (let n = 0; r.y < 5.5 || r.on !== 'ground'; n++) { if (n > 480) r.fail('did not come up with the lifting stone'); yield* r.hold(r.forward(r.s + 9, 0)); } } }, // (he leans on the rock as it carries him up, and pulls himself over the edge at the top)
];

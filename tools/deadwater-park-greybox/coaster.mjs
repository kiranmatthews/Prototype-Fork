// Keep the hand-built coaster and dress each ring in its own frame.
import { dropSurface, joinCoping, landing, loopPoint, ring, turnSupport } from './track.mjs';
import { Body, n2, range } from '../ripcord-river-greybox/kit.mjs';
import { P } from './course.mjs';
import { summit, gate, hoops, lower } from './path.mjs';
import { dress, flood, frame, sign } from './structures.mjs';

const first = 'First loop gravity drop';
const names = [
  first,
  'Second loop gravity drop',
  'Gap approach descent',
  'Third loop gravity drop',
  'Coaster runout',
  'Ravine jump kicker',
  'Loop base recovery crossing',
];

export function coaster(c) {
  c.scene('Triple Death Loop · the old coaster');
  const datum = c.parts.find(k => k.nm === first).p;
  const translation = c.p(summit).map((v, i) => v - datum[i]);
  const parts = c.parts.filter(k => names.includes(k.nm) || /^Deathloop [123] of 3$/.test(k.nm));
  if (parts.length !== 19) throw Error('Expected the original 19 pieces of the splash coaster');
  for (const k of parts) {
    const p = k.p.map((n, i) => n2(n + translation[i]));
    const color = k.loopRadius
      ? k.nm.includes('2 of')
        ? P.orange
        : P.tile
      : k.nm === 'Ravine jump kicker'
        ? P.orange
        : k.nm === 'Loop base recovery crossing'
          ? P.deep
          : k.nm === 'Coaster runout'
            ? P.foam
            : P.tile;
    const relative = summit + Math.round(datum[2] - k.p[2]);
    const deck = k.loopRadius
      ? ring(k)
      : k.nm.endsWith('drop') || k.nm.endsWith('descent')
        ? dropSurface(k)
        : landing(k, relative, hoops);
    c.put({ ...deck, grp: c.group, p, color });
  }
  steelwork(c, translation);
  sign(c, 'TRIPLE DEATH LOOP', 2305, 0, -13, { width: 26, feet: -30 });
  for (const [i, s] of hoops.entries()) {
    const u = i * 20,
      y = c.y(s);
    sign(c, 'I'.repeat(i + 1), s - 3, u - 13.4, y + 7.6, { feet: y - 5, width: 3 + 2 * i, bg: P.rust });
    const points = range(0.04, 0.96, 0.064).map(t => {
      const [x, h, z] = loopPoint(t, 0.89);
      return c.p(s - z, u + x, h, y);
    });
    c.fruit(points, 'Stay inside ring ' + (i + 1));
    // Leave a tangent before each rim. Start gathering riders while
    // they're still high on the hill, where the board can afford a turn.
    guides(c, 'Into the ring', [2310, 2404, 2652][i], s - 4, u, 9.7, 5.95);
    const a = [2311, 2412, 2652][i];
    c.trail('Stay centred for ring ' + (i + 1), a, s - 6, u, { ds: 8 });
  }
  c.pack('First ring payout', 2407, 20, [1, 2]);
  c.trail('Spot the launch', 2473, 2524, 40, { base: s => (s < 2508 ? c.y(s) : -132 + (s - 2508) * 0.1), ds: 7 });
  c.jump(2528, 17.8, { u: 40, y: s => -132 + (s - 2508) * 0.1 });
  flood(c, 'The burst main', 2544, -149, 53, 49, 40);
  // A roll-off reaches the runout. The familiar red-stripe ollie
  // buys enough height for the four boxes hanging over the ravine.
  c.trail('Over the burst main', 2531, 2599, 40, {
    ds: 6,
    base: s => -130.1 + 0.272 * (s - 2525) - 0.00432 * (s - 2525) ** 2,
  });
  for (const u of [39.424, 40.576])
    c.stack('High water mark', 2555, u, 2, { y: -125.98, top: u > 40 ? 'life' : 'wood' });
  c.pack('Land in the right lane', 2636, 42.9, [1, 2, 1]);
  c.trail('Settle the landing', 2603, 2646, s => 40 + Math.min(2.9, (s - 2603) * 0.12), { ds: 6 });
  c.trackView('Along the splash coaster', summit - 29, gate + 37, {
    anchor: -100,
    width: 210,
    height: 340,
    feather: 23,
  });
  c.scene('Out of service · exit pool');
  const foundation = new Body('Finish promenade foundation');
  frame(c, 2768.5, 60, -201).box(foundation, 0, -4.1, 0, 28, 6.8, 73, P.concrete);
  dress(c, foundation);
  c.thing('coastwall', 'Enclosed finish court safety boundary', 2732, 48, -201, {
    pts: [
      [0, 0],
      [0, -72],
      [24, -72],
      [24, 0],
    ],
    w: 0.65,
    rise: 10,
  });
  for (const e of [-1, 1]) c.slab('Pool curb', 2739, 2804, 1, -199.68, P.deep, { u: 60 + 11.5 * e, d: 2.6 });
  promenade(c);
  guides(c, 'Finish chute', 2741, 2783, 60, 7.3, 2.04);
  c.trail('Slide home', 2742, 2782, 60);
  // The stone is round. Face its prize socket up the approach so a
  // clean last loop takes the box gem before the pad ends the run.
  c.thing('gate', 'The last way out', gate, 60, -201, { yaw: -90 });
}

// Low swept curbs. Ease to parallel so an off-centre board leaves
// on the same heading as a centred one. Keep the exit pad open.
function guides(c, nm, a, b, lane, wide, narrow) {
  const y = c.y(a);
  for (const e of [-1, 1]) {
    const pts = range(a, b, 1.25).map(s => {
      const t = (b - s) / (b - a);
      const blend = t < 0.15 ? (t * t) / 0.3 : t - 0.075;
      return [n2(e * (narrow + ((wide - narrow) * blend) / 0.925)), n2(a - s), 0, n2(c.y(s) - y)];
    });
    c.put({
      t: 'wallpath',
      nm,
      p: c.p(a, lane, -0.24, y),
      pts,
      w: 0.44,
      rise: 0.55,
      collisionHeight: 3,
      tex: 'solid',
      color: P.gold,
      containment: true,
    });
  }
}

// Keep the original truss and rolled edges with their own rides. These
// were dressed against a sloping hill. The new footings run all the way
// down to the stepped courts. Nothing in this group can catch a board.
function steelwork(c, translation) {
  const colours = {
    'Loop outboard lattice chord': P.porcelain,
    'Loop lattice diagonal': P.rust,
    'Gravity ramp rolled edge': P.porcelain,
    'Coaster deck rolled edge': P.gold,
    'Coaster splayed steel support': P.deep,
    'Coaster support brace': P.rust,
    'Coaster deck support pier': P.metal,
    'Gravity ramp support': P.metal,
  };
  const legs = new Body('Ravine foundations');
  const coping = [],
    feet = [];
  const onRing = new Map([
    ['Loop outboard lattice chord', 4],
    ['Loop lattice diagonal', 32],
    ['Coaster splayed steel support', 4],
    ['Coaster support brace', 4],
  ]);
  const counts = new Map();
  for (const k of c.parts) {
    if (!Object.hasOwn(colours, k.nm)) continue;
    const p = k.p.map((n, i) => Math.round((n + translation[i]) * 1e5) / 1e5);
    let piece = { ...k, p, grp: c.group, color: colours[k.nm], scenerySolid: false };
    if (onRing.has(k.nm)) {
      const count = counts.get(k.nm) ?? 0;
      const i = Math.floor(count / onRing.get(k.nm));
      piece = turnSupport(piece, p, c.p(hoops[i], 20 * i));
      counts.set(k.nm, count + 1);
    }
    c.put(piece);
    if (k.nm.endsWith('rolled edge')) coping.push(piece);
    if (!/support$|pier$/.test(k.nm)) continue;
    const v = k.vertices;
    let i = 1;
    for (let j = 4; j < v.length; j += 3) if (v[j] < v[i]) i = j;
    const a = ((piece.yaw ?? 0) * Math.PI) / 180;
    const x = piece.p[0] + v[i - 1] * Math.cos(a) + v[i + 1] * Math.sin(a),
      y = piece.p[1] + v[i],
      z = piece.p[2] - v[i - 1] * Math.sin(a) + v[i + 1] * Math.cos(a);
    const z0 = z - lower[2];
    const bottom = z0 > -760 ? -97 : z0 > -844 ? -128 : z0 > -922 ? -150 : z0 > -1066 ? -160 : z0 > -1110 ? -196 : -227;
    if (y <= bottom) continue;
    legs.box([x, (y + bottom + 0.14) / 2, z], [2, y - bottom + 0.14, 2], 0, P.deep);
    legs.box([x, y, z], [3.8, 2, 3.8], 0, P.concrete);
    feet.push({ x, z, bottom });
  }
  joinCoping(coping);
  // The splayed pairs sit less than one footing apart. Carry both
  // posts on one plinth without doubling its top surface.
  while (feet.length) {
    const { x, z, bottom } = feet.pop();
    const i = feet.findIndex(f => f.bottom === bottom && Math.abs(x - f.x) < 5.4 && Math.abs(z - f.z) < 5.4);
    const b = i < 0 ? { x, z } : feet.splice(i, 1)[0];
    legs.box(
      [(x + b.x) / 2, bottom + 1, (z + b.z) / 2],
      [5.4 + Math.abs(x - b.x), 4, 5.4 + Math.abs(z - b.z)],
      0,
      P.rust
    );
  }
  dress(c, legs);
  const b = new Body('Overflow at the third ride');
  for (const e of [-1, 1]) {
    const { box } = frame(c, 2544, 40, -149);
    box(b, e * 26, 1, 0, 3, 22, 47, P.deep);
    box(b, e * 26, 12, 0, 3.5, 0.8, 48, P.concrete);
    for (const d of [-19, -12, -5, 2, 9, 16]) {
      box(b, e * 22, 1, d, 8, 5, 5, P.metal);
      box(b, e * 18, 1, d, 1, 6, 6, P.rust);
      box(b, e * 17.4, 1, d, 0.42, 4.6, 4.6, P.black);
    }
  }
  dress(c, b);
}

function promenade(c) {
  const b = new Body('Out of service · boarded-up pool exit');
  const { box } = frame(c, 2790, 60, -201);
  for (const e of [-1, 1]) {
    box(b, e * 20, -11, 3, 14, 38, 38, P.concrete);
    box(b, e * 20, 8, 3, 15, 1.2, 39, P.deep);
    box(b, e * 20, 3, -16, 11, 6, 1, P.rust);
    for (let i = 0; i < 8; i++) box(b, e * 20, 0.6 + i * 0.62, -16.6, 10, 0.48, 0.3, P.blue);
    for (const k of [-1, 1]) box(b, e * 20, 3, -17.22 + k * 0.22, 0.6, 9, 0.42, P.metal, { roll: k * 54 });
    for (let i = 0; i < 6; i++) {
      const d = -40 + i * 9;
      box(b, e * 10, -15, d, 4, 20, 2, P.rust);
      box(b, e * 11.6, 2, d, 0.62, 2, 0.62, P.rust);
    }
    box(b, e * 11.6, 3, -17.5, 0.83, 0.45, 54.2, P.gold);
    box(b, e * 13, 1, 14, 20, 19, 4, P.blue);
    box(b, e * 9, 1, 11, 1.1, 24, 2, P.metal);
  }
  box(b, 0, 11, 11, 47.6, 2, 2.6, P.rust);
  box(b, 0, 9.75, 11, 47.6, 0.5, 2.6, P.orange);
  for (let i = -5; i <= 5; i++) box(b, i * 1.34, 3.5, 14, 1.14, 9, 1, P.deep);
  dress(c, b);
}

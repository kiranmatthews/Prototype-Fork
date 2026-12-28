// Keep the three rings, their approach meshes and their little recovery
// crossings as built in this greybox. Move the whole structure once, using
// the top of its first drop as a datum.
import { Body, n2, range } from '../ripcord-river-greybox/kit.mjs';
import { P } from './course.mjs';
import { summit, gate, hoops } from './path.mjs';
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
    c.put({ ...k, grp: c.group, p, color });
  }
  steelwork(c, translation);
  sign(c, 'TRIPLE DEATH LOOP', 2167, 0, -13, { width: 26, feet: -30 });
  for (const [i, s] of hoops.entries()) {
    const u = i * 20,
      y = c.y(s);
    sign(c, 'I'.repeat(i + 1), s - 3, u - 13.4, y + 7.6, { feet: y - 5, width: 3 + 2 * i, bg: P.rust });
    const points = range(0.04, 0.96, 0.064).map(t => {
      const angle = t * 2 * Math.PI,
        r = 25.11;
      return c.p(s + r * Math.sin(angle), u + 20 * t, 0, y + 26 - r * Math.cos(angle));
    });
    c.fruit(points, 'Stay inside ring ' + (i + 1));
    const a = [2173, 2274, 2514][i];
    c.trail('Stay centred for ring ' + (i + 1), a, s - 6, u, { ds: 8 });
  }
  c.pack('First ring payout', 2269, 20, [1, 2]);
  c.trail('Spot the launch', 2335, 2386, 40, { base: s => (s < 2370 ? c.y(s) : -132 + (s - 2370) * 0.1), ds: 7 });
  c.jump(2390, 17.8, { u: 40, y: s => -132 + (s - 2370) * 0.1 });
  flood(c, 'The burst main', 2406, -149, 53, 49, 40);
  // A roll-off reaches the runout. The familiar red-stripe ollie
  // buys enough height for the four boxes hanging over the ravine.
  c.trail('Over the burst main', 2393, 2461, 40, {
    ds: 6,
    base: s => -130.1 + 0.272 * (s - 2387) - 0.00432 * (s - 2387) ** 2,
  });
  for (const u of [39.424, 40.576]) c.stack('High water mark', 2417, u, 2, { y: -125.98, top: u > 40 ? 'life' : 'wood' });
  c.pack('Land in the right lane', 2498, 42.9, [1, 2, 1]);
  c.trail('Settle the landing', 2465, 2508, s => 40 + Math.min(2.9, (s - 2465) * 0.12), { ds: 6 });
  c.view('Over the burst main', 2362, 2479, {
    heading: -26,
    pitch: 18,
    distance: 18,
    anchor: -129,
    width: 148,
    height: 76,
    fov: 57,
    feather: 25,
  });
  c.scene('Out of service · exit pool');
  c.slab('Finish promenade foundation', 2594, 2667, 28, -201.04, P.concrete, { u: 60, d: 7, edgeGrinding: false });
  c.thing('coastwall', 'Enclosed finish court safety boundary', 2594, 48, -201, {
    pts: [
      [0, 0],
      [0, -72],
      [24, -72],
      [24, 0],
    ],
    w: 0.65,
    rise: 10,
  });
  for (const e of [-1, 1]) c.slab('Pool curb', 2601, 2666, 1, -199.68, P.deep, { u: 60 + 11.5 * e, d: 2.6 });
  promenade(c);
  c.trail('Slide home', 2604, 2644, 60);
  // The stone is round. Face its prize socket up the approach so a
  // clean last loop takes the box gem before the pad ends the run.
  c.thing('gate', 'The last way out', gate, 60, -201, { yaw: -90 });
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
  for (const k of c.parts) {
    if (!Object.hasOwn(colours, k.nm)) continue;
    const p = k.p.map((n, i) => n2(n + translation[i]));
    c.put({ ...k, p, grp: c.group, color: colours[k.nm], scenerySolid: false });
    if (!/support$|pier$/.test(k.nm)) continue;
    const v = k.vertices;
    let i = 1;
    for (let j = 4; j < v.length; j += 3) if (v[j] < v[i]) i = j;
    const x = p[0] + v[i - 1],
      y = p[1] + v[i],
      z = p[2] + v[i + 1];
    const bottom = z > -760 ? -97 : z > -844 ? -128 : z > -922 ? -150 : z > -1066 ? -160 : z > -1110 ? -196 : -227;
    if (y <= bottom) continue;
    legs.box([x, (y + bottom) / 2, z], [2, y - bottom, 2], 0, P.deep);
    legs.box([x, y, z], [3.8, 2, 3.8], 0, P.concrete);
    legs.box([x, bottom + 1, z], [5.4, 4, 5.4], 0, P.rust);
  }
  dress(c, legs);
  const b = new Body('Overflow at the third ride');
  for (const e of [-1, 1]) {
    const { box } = frame(c, 2406, 40, -149);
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
  const { box } = frame(c, 2652, 60, -201);
  for (const e of [-1, 1]) {
    box(b, e * 20, -11, 3, 14, 38, 38, P.concrete);
    box(b, e * 20, 8, 3, 15, 1.2, 39, P.deep);
    box(b, e * 20, 3, -16, 11, 6, 1, P.rust);
    for (let i = 0; i < 8; i++) box(b, e * 20, 0.6 + i * 0.62, -16.6, 10, 0.48, 0.3, P.blue);
    for (const k of [-1, 1]) box(b, e * 20, 3, -17, 0.6, 9, 0.42, P.metal, { roll: k * 54 });
    for (let i = 0; i < 6; i++) {
      const d = -40 + i * 9;
      box(b, e * 10, -15, d, 4, 20, 2, P.rust);
      box(b, e * 11.6, 2, d, 0.62, 2, 0.62, P.rust);
      box(b, e * 11.6, 3, d, 0.83, 0.45, 9.2, P.gold);
    }
    box(b, e * 13, 1, 14, 20, 19, 4, P.blue);
    box(b, e * 9, 1, 11, 1.1, 24, 2, P.metal);
  }
  box(b, 0, 11, 11, 46, 2, 2.6, P.rust);
  box(b, 0, 9.75, 11, 46, 0.5, 2.6, P.orange);
  for (let i = -5; i <= 5; i++) box(b, i * 1.34, 3.5, 14, 1.14, 9, 1, P.deep);
  dress(c, b);
}

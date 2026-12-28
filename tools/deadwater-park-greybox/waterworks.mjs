import { Body, rad } from '../ripcord-river-greybox/kit.mjs';
import { P } from './course.mjs';
import { dress, frame, ribs, stilts } from './structures.mjs';

// What is left of two enclosed waterslides. The ribs frame the bucket
// and the jump beyond them. Open both sides at the bottoms of the drops.
function barrel(c, s, r, y, colour, { twist = 0, partial = false } = {}) {
  const b = new Body('Flume · exposed hoops');
  const { box, p } = frame(c, s, 0, y);
  const n = 16;
  for (let i = 0; i < n; i++) {
    const angle = (i * 360) / n;
    if (partial && i > 8) continue;
    const x = r * Math.cos(rad(angle)),
      h = r * Math.sin(rad(angle));
    box(b, x, h, 0, 2 * r * Math.tan(Math.PI / n) + 0.09, 1, 1.8, i % 4 ? colour : P.porcelain, { roll: angle - 90 });
    if (!partial && i % 2 === 0) box(b, x * 1.06, h * 1.06, 0, 1.2, 2.8, 2.2, P.rust, { roll: angle - 90 });
  }
  if (twist) b.turn(twist, [0, 1, 0], p());
  dress(c, b);
}

function raceway(c) {
  stilts(c, 1516, 1628, 14, s => (s < 1586 ? 15 : -54), { step: 18, height: s => c.y(s) - 1 });
  stilts(c, 1633, 1690, 15, s => (s < 1683 ? 7 : -54), { step: 12 });
  for (const s of [1631, 1645, 1659, 1673]) barrel(c, s, 13, c.y(s) + 1.5, P.blue, { partial: true });
  // Outside rails on the raised part of the turn. Beneath the crest the
  // final slalom and its high wire run diagonally through the same footprint.
  const b = new Body('Typhoon bridge · one side open');
  for (const s of [1721, 1735, 1748, 1764]) {
    const f = frame(c, s),
      e = s < 1742 ? 1 : -1,
      // The camera swings out over the right bank on the lower route.
      extension = e > 0 ? 9 : 0;
    f.box(b, e * 10 + extension, -41, 0, 1.65, 79, 2, P.deep);
    f.box(b, extension / 2, -2.1, 0, 24 + extension, 2.3, 2, P.deep);
    f.box(b, extension / 2, -3.3, 0, 24 + extension, 0.43, 2.2, P.gold);
    f.box(b, e * 6 + extension, -6.2, 0, 1.32, 11, 1.6, P.rust, { roll: 42 * e });
  }
  frame(c, 1719).box(b, 0, -2.6, 0, 26, 1.1, 3, P.deep);
  for (const e of [-1, 1])
    for (const s of [1685, 1691, 1719]) {
      const { box } = frame(c, s, e * 11.92);
      // The runout hangs over the lower channel. Both edge markers
      // sit on the bridge beam instead of passing through the road below.
      if (s === 1719) box(b, 0, 0.15, 0, 2.1, 6.8, 2.1, P.blue);
      else box(b, 0, -13, 0, 2.1, 33, 2.1, P.blue);
      box(b, 0, 3.3, 0, 2.6, 0.68, 2.6, s === 1719 ? P.foam : P.red);
    }
  dress(c, b);
  stilts(c, 1778, 1834, 15, -54, { step: 17 });
  stilts(c, 1839, 1948, 14, -54, { step: 19 });
  stilts(c, 1952, 2153, 13, -54, { step: 21 });
}

function generator(c) {
  // Rusted turbine housings, with the maintenance shutters facing into
  // the pipe. They give the two sprinkler lanes a fixed point to aim by.
  const b = new Body('Turbine bank');
  for (const [s, e] of [
    [1853, 1],
    [1878, 1],
    [1912, -1],
    [1939, 1],
    [2009, 1],
    [2106, 1],
  ]) {
    const f = frame(c, s, 20 * e),
      y = c.y(s),
      p = f.p();
    b.drum([p[0], -54, p[2]], 8, 8, y + 66, 12, P.deep);
    for (const h of [-6, 3, 11]) b.drum(f.p(0, h), 8.3, 8.3, 1.1, 12, P.rust);
    b.drum(f.p(0, 12), 8.6, 8.6, 0.6, 12, P.concrete);
    b.drum(f.p(0, 12.6), 6, 6, 1.35, 12, P.metal);
    for (let k = 0; k < 5; k++) f.box(b, -e * 7.8, k * 0.86 + 2, 0, 0.39, 0.43, 4.94, P.blue);
    for (const d of [-3, 3]) f.box(b, -e * 7.5, 4, d, 1, 6, 0.51, P.metal);
  }
  dress(c, b);
  ribs(c, 2016, 2028, 22, { step: 12, h: 15 });
  ribs(c, 2122, 2137, 22, { step: 15, h: 15 });
}

function funnel(c) {
  stilts(c, 2157, 2217, 13, -54, { step: 10 });
  stilts(c, 2252, 2306, 17, -54, { step: 18 });
  for (let i = 0; i <= 4; i++) {
    const s = 2157 + i * 11;
    barrel(c, s, 15 - i * 0.88, c.y(s) + 3, i % 2 ? P.blue : P.orange, { partial: true, twist: (i - 2) * 7 });
  }
  for (const [s, r, t, col] of [
    [2223, 15, -9, P.orange],
    [2235, 14, 0, P.rust],
    [2247, 13, 10, P.orange],
  ]) {
    barrel(c, s, r, -14.8, col, { twist: t });
  }
  const b = new Body('Tornado · the last three rings');
  for (const e of [-1, 1])
    for (const [s, r] of [
      [2223, 15],
      [2235, 14],
      [2247, 13],
    ]) {
      const { box } = frame(c, s, r * e, -14.8);
      box(b, 0, -13.6, 0, 1.55, 27.2, 5, P.deep);
      box(b, 0, -2, 0, 2.6, 1.2, 5.6, P.rust);
      box(b, 0, -16, 0, 1.88, 14, 5.6, P.blue);
    }
  dress(c, b);
  c.trail('Fly through the funnel', 2212, 2267, 0, {
    ds: 5,
    base: s => (s < 2215 ? c.y(s) : Math.max(-24, -21.6 + 0.88 * (s - 2215) - 0.019 * (s - 2215) ** 2)),
  });
  c.view('Through the funnel', 2183, 2269, {
    heading: -13,
    anchor: -18,
    height: 65,
    pitch: 15,
    distance: 16.6,
    lift: 2,
    fov: 58,
    feather: 22,
  });
  c.trail('The last live box', 2269, 2285, s => (-2.4 * (s - 2269)) / 16, { ds: 3.8 });
  c.arrow(2282, -2.4, { color: P.mint });
  c.stripe(2293, 23, P.orange);
}

export function waterworks(c) {
  c.scene('Grounds · the Typhoon');
  raceway(c);
  generator(c);
  c.scene('Grounds · the Tornado');
  funnel(c);
}

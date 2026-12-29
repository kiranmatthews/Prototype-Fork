import { Plan, rad } from '../ripcord-river-greybox/kit.mjs';

// Station, unwrapped heading, share of the bend spent easing at EACH end.
// Keep the heading unwrapped. Between the two lips of the well it makes a
// complete revolution, emerging below the approach at a different bearing.
export const bearings = [
  // A shallow S points down the broken roof, back at the face, then into a cheek.
  [0, 0], [8, 0], [25, 17], [55, -14, 0.25], [83, -14], [115, 0], [165, 0], [210, -49], [249, 10, 0.2], [304, 10],
  // Look into the well, descend round the inside, pass below the rider's own
  // approach and break away. The middle of this bend is a constant-radius bank.
  [545, 405, 0.048], [607, 348, 0.22], [708, 476, 0.15], [735, 434, 0.22],
  // The three keys have their own departure headings. Flatten the tangent
  // through each flight, with the reverse sweeps on the receiving platforms.
  [757, 434], [773, 428], [792, 395], [805, 391], [822, 360], [837, 360],
  // The last key points north, directly into the picture. The first bank
  // takes the rider all the way round to the right. The long way out of
  // the bass drum turns them back into depth on the very same shot.
  [877, 450, 0.16], [1163, 450], [1210, 360, 0.16], [1224, 360],
  // Hold a different diagonal over each of the two hammers. The second
  // recatch curls into a horseshoe with a fork down the outside wall.
  [1254, 416, 0.27], [1269, 416], [1313, 482, 0.16], [1332, 482], [1374, 566, 0.2], [1404, 598],
  [1514, 437, 0.2], [1571, 535.4731, 0.22], [1614, 535.4731], [1660, 598, 0.21], [1724, 499, 0.2],
  [1773, 529, 0.22], [1800, 560], [1818, 560], [1858, 593, 0.23], [1906, 593], [1926, 620, 0.22], [1956, 620],
  // The angular flights give way to a long S up the spillway. Bring the
  // brow back over the mouth exactly 32 m above the first drum.
  [2055, 706, 0.15], [2070, 706], [2134, 606.722, 0.18], [2202, 606.722], [2247, 545, 0.17],
  [2298, 576.715, 0.18], [2378, 576.715], [2451, 693], [2529, 672], [2595, 630], [2672, 630],
  [2710, 562, 0.2], [2720, 562],
];

function trace() {
  const p = new Plan();
  // Integrate a trapezoid of curvature. Sample the midpoint of each half metre
  // to keep the seams and the ordered camera lane on precisely the same curve.
  for (let i = 1; i < bearings.length; i++) {
    const [a, from] = bearings[i - 1],
      [b, to, r = 0.28] = bearings[i];
    const heading = t =>
      from + ((to - from) * (t < r ? (t * t) / (2 * r) : t > 1 - r ? 1 - r - (1 - t) ** 2 / (2 * r) : t - r * 0.5)) / (1 - r);
    for (let s = a; s < b; s += p.step) {
      const h = rad(heading((s + p.step / 2 - a) / (b - a)));
      p.x.push(p.x.at(-1) + p.step * Math.sin(h));
      p.z.push(p.z.at(-1) - p.step * Math.cos(h));
      p.h.push(heading((s + p.step - a) / (b - a)));
    }
  }
  return p;
}

export const plan = trace();
// Put the two changes of control on the flat, eastbound tangent.
export const INLET = [837, 877];
export const OUTLET = [1163, 1210];
export const SIDE = [INLET[1] + 2, OUTLET[0] - 2];

export function straight(a, b) {
  return (
    Math.abs(plan.at(a).h - plan.at(b).h) < 0.002 &&
    !bearings.some(([s, h]) => s > a && s < b && Math.abs(plan.at(a).h - h) > 0.002)
  );
}

import { Plan, rad } from '../ripcord-river-greybox/kit.mjs';

// Station, unwrapped heading, share of the bend spent easing at EACH end.
// Keep the heading unwrapped. Between the two lips of the well it makes a
// complete revolution, emerging below the approach at a different bearing.
export const bearings = [
  // A shallow S points down the broken roof, back at the face, then into a cheek.
  [0, 0], [8, 0], [25, 17], [55, -14, 0.25], [83, -14], [115, 0], [165, 0], [210, -49], [249, 10, 0.2], [304, 10],
  // Look into the well, descend round the inside, pass below the rider's own
  // approach and break away. The middle of this bend is a constant-radius bank.
  [545, 405, 0.048], [607, 348, 0.22], [708, 476, 0.15], [736, 507],
  // The three keys have their own departure headings. Flatten the tangent
  // through each flight, with the reverse sweeps on the receiving platforms.
  [757, 507], [773, 501], [792, 468], [805, 464], [822, 432], [837, 433],
  // Only the pair of pipes and the loop play in profile.
  [850, 450], [1120, 450], [1154, 485, 0.25], [1169, 485], [1213, 547, 0.16], [1232, 547], [1270, 613, 0.2],
  [1304, 621],
  // A long reverse bank reveals a fork behind the waterfall, then two root turns.
  [1414, 460, 0.2], [1471, 514], [1514, 514], [1560, 582], [1624, 480], [1673, 505], [1700, 536], [1718, 536],
  [1758, 608], [1806, 608], [1826, 635], [1856, 635], [1955, 724.2966, 0.15], [1970, 724.2966],
  // Tangent over the cut. The last two sweeps close on the brow of the sun,
  // 32 m above the mouth. Station 2570 is directly over station 139.
  [2034, 695, 0.18], [2102, 695], [2198, 576.715], [2278, 576.715], [2351, 693], [2429, 672], [2495, 630], [2572, 630],
  [2610, 562, 0.2], [2620, 562],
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
// Start on the solid runway beyond the last hinge. A change in the
// air would leave the stick turning the board until it touches down.
export const SIDE = [839, 1110];

export function straight(a, b) {
  return (
    Math.abs(plan.at(a).h - plan.at(b).h) < 0.002 &&
    !bearings.some(([s, h]) => s > a && s < b && Math.abs(plan.at(a).h - h) > 0.002)
  );
}

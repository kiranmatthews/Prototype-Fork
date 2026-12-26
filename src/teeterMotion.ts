import { characterElasticityAmplitudes, ELASTIC_LENGTH_CONTROLS } from './animation/elasticity';
import { curve } from './animation/pancakeSlam';

export type FootTeeter = 'peek' | 'catch' | 'reach';

// Grounded balance, in seconds, radians and fractions of leg length.
// A glance starts with the head. A checked stride starts with a knee and
// the hands follow the shoulders. Both settle without repeating the save.
const look = {
  pitch: curve([[0, .015], [.16, .115], [.43, .43], [.75, .23], [1.18, .337], [1.55, .29]]),
  gaze: curve([[0, 0], [.15, .45], [.39, .38], [.68, .43], [1.24, .32]]),
  drop: curve([[0, .03], [.19, .066], [.33, .046], [.54, .082], [.85, .042], [1.26, .055]]),
  hips: curve([[0, .01], [.2, .104], [.46, .012], [.73, .083], [1.22, .064]]),
  load: curve([[0, 0], [.145, .072], [.44, -.018], [.74, .04], [1.16, .022]]),
  open: curve([[0, .02], [.19, .29], [.385, .85], [.66, .36], [1.05, .57], [1.46, .40]]),
  sweep: curve([[0, 0], [.17, -.22], [.415, .42], [.72, .02], [1.23, .16]]),
  recoil: curve([[0, 0], [.15, -.38], [.33, .44], [.55, -.36], [.82, .17], [1.21, 0]]),
};
const save = {
  pitch: curve([[0, .12], [.17, .635], [.385, .115], [.64, .42], [.905, .22], [1.24, .31]]),
  gaze: curve([[0, .13], [.12, .365], [.245, .185], [.46, .4], [.86, .335]]),
  drop: curve([[0, .056], [.12, .145], [.27, .071], [.46, .106], [.74, .054], [1.15, .071]]),
  hips: curve([[0, .09], [.105, .151], [.31, -.015], [.53, .104], [.87, .043], [1.19, .079]]),
  load: curve([[0, 0], [.11, .09], [.315, -.064], [.52, .033], [.84, -.018], [1.2, .022]]),
  open: curve([[0, .22], [.143, 1.27], [.34, .66], [.54, .98], [.86, .44], [1.28, .58]]),
  sweep: curve([[0, -.18], [.185, .73], [.395, -.42], [.67, .37], [1.15, .135]]),
  recoil: curve([[0, 0], [.11, -.82], [.245, .91], [.45, -.56], [.685, .33], [1.05, 0]]),
};
const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** Original curves informed by the CMU lean, stop, ledge and stumble
 * studies in docs/FOOT_TEETER.md. Lead is the planted leg. The opposite
 * arm reaches out. Small adjustments move the hips over fixed footprints. */
export function sampleTeeterMotion(time: number, weight: number, forward: number, side: number,
  kind: FootTeeter = 'peek', lead = 1) {
  const w = smooth(weight), t = Math.max(0, time);
  const reach = kind === 'reach', catchStep = kind === 'catch';
  const pose = catchStep ? save : look;
  const hold = reach ? 0 : smooth((t - .85) / .6);
  const breath = hold * Math.sin(2.85 * t), sway = hold * Math.sin(3.9 * t + .3);
  const check = hold * Math.pow(.5 + .5 * Math.cos(1.54 * t + 1.47), 10);
  const pitch = reach ? .14 : pose.pitch(t) + .029 * breath + .14 * check;
  const load = pose.load(t) + .023 * sway + .015 * check;
  const roll = lead * (reach ? .075 : -.96 * load + .032 * hold);
  const step = smooth(catchStep ? (t - .012) / .15 : (t - .045) / .235);
  const amplitudes = characterElasticityAmplitudes('teeter');
  const deformations: Record<string, number> = {};
  for (const [target, part] of ELASTIC_LENGTH_CONTROLS) {
    if (!amplitudes[part]) continue;
    const sign = target.includes('.right.') ? -1 : 1;
    const lag = part === 0 ? 0 : (sign === lead ? .075 : 0) + (part === 2 ? .054 : 0);
    const pulse = reach ? Math.sin(t * 12 - part * .4)
      : pose.recoil(t - lag) + (part === 0 ? .18 * breath - .22 * check
        : .11 * hold * Math.sin(4.3 * (t - lag) + sign) + .21 * check);
    deformations[target] = 1 + amplitudes[part] * w * pulse;
  }
  return {
    weight: w,
    chestPitch: forward * pitch * w,
    chestRoll: (roll - side * pitch) * w,
    chestTurn: (lead * (.08 + .18 * pose.sweep(t)) + .21 * side) * w,
    headPitch: (reach ? .115 : pose.gaze(t) + .07 * check - .023 * breath) * w,
    headTurn: (-lead * (.073 + .16 * check) + .42 * side + .85 * roll) * w,
    headRoll: (side * pitch * .4 - .6 * roll) * w,
    drop: pose.drop(t) + .005 * breath + .017 * check,
    hipForward: pose.hips(t) - .013 * breath - .034 * check,
    hipAside: lead * load,
    stagger: (catchStep ? .37 : .285) * (.28 + .72 * step),
    rearLift: (catchStep ? .083 : .058) * 4 * step * (1 - step),
    // The trailing arm checks the turn. The elbow softens after the
    // shoulder and the wrist settles last. There is no windmill loop.
    arms: [-1, 1].map(sign => {
      const back = sign === lead;
      const a = t - (back ? .073 : 0);
      const arc = pose.sweep(a);
      const float = hold * Math.sin(3.42 * t + (back ? .2 : 2.15));
      return {
        swing: reach ? (back ? .28 : -1.07)
          : (back ? .095 + .83 * arc : -.485 - .81 * arc) + .095 * float - .14 * check,
        spread: sign * (reach ? (back ? 1.36 : .93)
          : (back ? .41 : .31) + pose.open(a) * (back ? 1 : .76) + .083 * float + .12 * check),
        elbow: reach ? -.28 : (back ? -.49 : -.73) + .29 * pose.open(a - .04) + .063 * float,
        wrist: reach ? .1 : -.28 * pose.sweep(a - .09) + .124 * float,
        twist: sign * ((back ? .22 : -.12) + .28 * arc),
      };
    }),
    deformations,
  };
}

/** The mounted pose is additive over the existing riding stance. Earlier
 * recordings also used it on foot, including for the coyote window. */
export function sampleBoardTeeterMotion(time: number, weight: number, forward: number, side: number) {
  const w = Math.max(0, Math.min(1, weight));
  const cycle = time * Math.PI * 2 * .9;
  const catchBeat = Math.sin(Math.min(1, time / .6) * Math.PI) * Math.max(0, 1 - time / .6);
  const sway = Math.sin(cycle);
  const correction = .34 + .10 * sway + .16 * catchBeat;
  const amplitudes = characterElasticityAmplitudes('teeter');
  const deformations: Record<string, number> = {};
  for (const [target, part] of ELASTIC_LENGTH_CONTROLS) {
    if (!amplitudes[part]) continue; // legs stay planted
    const lag = part === 2 ? .7 : part === 1 ? .3 : 0;
    const opposite = target.includes('.right.') ? 1.7 : 0;
    deformations[target] = 1 + amplitudes[part] * w *
      (.55 * Math.sin(cycle - lag + opposite) - 1.2 * catchBeat);
  }
  return {
    chestPitch: forward * correction * w,
    chestRoll: -side * correction * w,
    headPitch: (.44 - forward * correction * .25) * w,
    headRoll: (side * correction * .35 + .035 * Math.sin(cycle - .6)) * w,
    arms: [-1, 1].map(sign => {
      const phase = cycle + (sign === 1 ? 1.7 : 0);
      return {
        swing: (.2 + .95 * Math.sin(phase) - .5 * catchBeat) * w,
        spread: sign * (.62 + .42 * Math.cos(phase) + .3 * catchBeat) * w,
        elbow: -(.38 + .28 * Math.sin(phase - .5)) * w,
        wrist: .30 * Math.sin(phase - .85) * w,
      };
    }),
    deformations,
  };
}

/** How much standing room is there between this lip and another
 * behind the rider? A normal platform only needs one extra sample. */
export function teeterDepth({ x, z }: { x: number; z: number }, span: number, supported: Support) {
  if (supported(-x * span, -z * span)) return Infinity;
  const extent = (direction: number) => {
    let lo = 0, hi = span;
    for (let i = 0; i < 9; i++) {
      const mid = (lo + hi) / 2;
      if (supported(direction * x * mid, direction * z * mid)) lo = mid; else hi = mid;
    }
    return lo;
  };
  return extent(-1) + extent(1);
}

/** Fit the front of a pair of shoes in the local frame of the lip.
 * At an offset corner the nearest edge can point straight ahead with a
 * second face just outside the first probe ring. Sliding away from that
 * face keeps both feet on top without changing the direction of input. */
export function teeterFooting(edge: { x: number; z: number }, halfWidth: number, supported: Support, shoeDepth = 0) {
  const { x, z } = edge;
  const floor = (ahead: number, side: number) => supported(x * ahead + z * side, z * ahead - x * side);
  // Leave 15 mm beside the actual widest part of the pair. A 45°
  // corner can use the full half-width behind the contact point.
  const width = halfWidth + .015;
  let lo = -width, hi = .35, side = 0;
  // On a beam the far side can be closer than one shoe span.
  if (!floor(lo, 0)) lo = 0;
  const plus = floor(lo, width), minus = floor(lo, -width);
  if (plus !== minus) {
    const sign = plus ? 1 : -1;
    let a = 0, b = width;
    for (let i = 0; i < 7; i++) {
      const mid = (a + b) / 2;
      if (floor(lo, sign * (mid - width))) b = mid; else a = mid;
    }
    side = sign * (b + .005);
  }
  // On a very small or narrow top the full rectangle may not fit.
  // Keep the pair centred and the lead shoe over the point of support.
  if (!plus && !minus) return { ahead: -.025, side: 0 };
  for (let i = 0; i < 8; i++) {
    const mid = (lo + hi) / 2;
    if (floor(mid, side - width) && floor(mid, side + width)) lo = mid;
    else hi = mid;
  }
  let inset = .025;
  if (shoeDepth > 0 && !floor(lo - shoeDepth - inset, side)) {
    // On a strip barely wider than a turned shoe share the remaining
    // space between the heels and toes, even if only a few mm remain.
    let a = 0, b = shoeDepth + inset;
    for (let i = 0; i < 8; i++) {
      const mid = (a + b) / 2;
      if (floor(lo - mid, side)) a = mid; else b = mid;
    }
    inset = (a - shoeDepth) / 2;
  }
  return { ahead: lo - inset, side };
}

/** Fit the two ends of each exposed arc, including one around angle zero. */
export const TEETER_PROBE_DIRECTIONS = Array.from({ length: 8 }, (_, i) =>
  [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)] as const);
type Support = (x: number, z: number) => boolean;
const sector = Math.PI / 4;
const innerRadius = Math.cos(sector / 2);
const refinements = 8;

function exposedArcs(radius: number, supported: Support, steps: number) {
  const missing = TEETER_PROBE_DIRECTIONS.map(([x, z]) => !supported(x * radius, z * radius));
  if (!missing.some(Boolean)) return null;
  const ends: number[] = [];
  for (let i = 0; i < missing.length; i++) {
    if (missing[i] === missing[(i + 1) % missing.length]) continue;
    let low = i * sector, high = (i + 1) * sector;
    for (let j = 0; j < steps; j++) {
      const mid = (low + high) / 2;
      if (!supported(Math.cos(mid) * radius, Math.sin(mid) * radius) === missing[i]) low = mid;
      else high = mid;
    }
    ends.push((low + high) / 2);
  }
  return { ends, startsOutside: missing[0] };
}

/** Keep the original rolling and recorded probe, including the zero
 * vector that retains the previous heading on a very small top. */
export function probeBoardTeeterEdge(distance: number, supported: Support) {
  const ring = exposedArcs(distance, supported, 5);
  if (!ring) return null;
  let x = 0, z = 0, sign = ring.startsOutside ? 1 : -1;
  for (const angle of ring.ends) {
    x += sign * Math.sin(angle);
    z -= sign * Math.cos(angle);
    sign = -sign;
  }
  return { x, z };
}

/** Find the outward normal of a standing edge. Circumscribe the requested
 * circle so a face halfway between two probes is found at the same distance.
 * Look outwards in steps no wider than a walkable crack, so a real hole
 * with a far bank inside the warning radius cannot disappear between rays. */
export function probeTeeterEdge(distance: number, supported: Support, crack = 0) {
  if (!(distance > 0)) return null;
  const limit = distance / innerRadius;
  // The full tuner range plus release margin needs six crack widths.
  // Bound the spacing from below for out-of-range custom probes.
  const step = crack > 0 ? Math.max(crack, limit / 6) : limit;
  let radius = Math.min(step, limit);
  for (;;) {
    const ring = exposedArcs(radius, supported, refinements);
    if (ring) {
      const { ends, startsOutside } = ring;
      if (!ends.length) return null; // isolated point, no reliable outward direction
      if (startsOutside) ends.push(ends.shift()! + 2 * Math.PI);
      let x = 0, z = 0, total = 0;
      for (let i = 0; i < ends.length; i += 2) {
        const width = ends[i+1] - ends[i];
        const angle = ends[i] + width / 2;
        const nx = Math.cos(angle), nz = Math.sin(angle);
        const d = Math.min(distance, radius);
        if (supported(nx * d, nz * d)) {
          // The bisector of a square corner can still be over the top
          // while both perpendicular faces are already in range.
          if (width < Math.PI / 2 || !supported(nx * d / 2, nz * d / 2) ||
              supported((nx+nz) * d, (nz-nx) * d) || supported((nx-nz) * d, (nz+nx) * d)) continue;
        } else if (crack > 0 && width <= Math.PI) {
          // The midpoint of the chord lies on the lip. A hole there on
          // the near side, or solid ground a step across it, is a seam.
          const depth = radius * Math.cos(width / 2);
          const error = radius * sector / (2 << refinements) + 1e-5;
          const near = Math.max(0, depth - error), far = depth + crack + error;
          if (!supported(nx * near, nz * near)) continue;
          // At an offset corner one arc can span two faces. Its chord
          // cuts across solid ground, leaving even "far" on the top.
          // If the actual gap starts later, check across it from d.
          if (supported(nx * far, nz * far) &&
              (far >= d || supported(nx * (d + crack), nz * (d + crack)))) continue;
        }
        x += nx * width; z += nz * width; total += width;
      }
      // Adjacent faces share a bisector. Opposite, nearly equal sides
      // of a narrow beam give no stable direction to turn towards.
      const size = Math.hypot(x, z);
      if (total > 0) return size > total * .025 ? { x: x / size, z: z / size } : null;
    }
    if (radius === limit) return null;
    radius = Math.min(limit, radius * innerRadius + step);
  }
}

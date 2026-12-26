import { characterElasticityAmplitudes, ELASTIC_LENGTH_CONTROLS } from './animation/elasticity';
import { curve } from './animation/pancakeSlam';

export type FootTeeter = 'peek' | 'catch' | 'reach';

// Seconds, radians and fractions of leg length. The gaze finds the drop
// first. Only then does the chest follow. A checked step compresses into
// the front knee, checks back over the heels and settles into a lower guard.
const look = {
  pitch: curve([[0, .04], [.18, .13], [.54, .54], [.71, .51], [1.06, .28], [1.54, .4], [1.96, .365]]),
  gaze: curve([[0, .08], [.17, .56], [.51, .35], [.76, .37], [1.04, .44], [1.66, .37]]),
  drop: curve([[0, .033], [.15, .083], [.32, .058], [.58, .12], [.96, .055], [1.52, .085]]),
  hips: curve([[0, .04], [.21, .124], [.57, .035], [.97, .11], [1.55, .078]]),
  load: curve([[0, .01], [.155, .091], [.34, .052], [.6, -.025], [1.02, .058], [1.61, .036]]),
  turn: curve([[0, .03], [.22, .21], [.58, .4], [1.04, .14], [1.56, .29]]),
  // Shoulder heights and sweep are independent. Carry a bent near arm
  // out over the edge and leave a clear silhouette behind the ribcage.
  reach: curve([[0, .42], [.17, .63], [.42, 1.12], [.62, 1.03], [1.09, .61], [1.59, .69]]),
  counter: curve([[0, .35], [.19, .45], [.6, 1.44], [.74, 1.42], [1.16, .91], [1.68, 1.02]]),
  sweep: curve([[0, .04], [.25, -.15], [.59, .61], [1.07, -.24], [1.68, .12]]),
  recoil: curve([[0, 0], [.15, -.41], [.33, .4], [.57, -.47], [.91, .22], [1.54, 0]]),
};
const save = {
  pitch: curve([[0, .14], [.21, .71], [.285, .675], [.56, .105], [.86, .465], [1.19, .295], [1.68, .389]]),
  gaze: curve([[0, .14], [.117, .443], [.26, .186], [.53, .51], [.88, .364], [1.45, .419]]),
  drop: curve([[0, .05], [.18, .19], [.39, .064], [.565, .107], [.82, .073], [1.27, .107], [1.63, .092]]),
  hips: curve([[0, .069], [.18, .19], [.445, -.049], [.72, .125], [1.13, .034], [1.52, .082]]),
  load: curve([[0, .038], [.17, .128], [.44, -.102], [.69, .072], [1.08, -.016], [1.56, .045]]),
  turn: curve([[0, .14], [.24, .52], [.565, -.155], [.89, .338], [1.38, .2], [1.72, .29]]),
  reach: curve([[0, .63], [.175, 1.44], [.3, 1.19], [.51, 1.62], [.8, .816], [1.12, 1.092], [1.58, .93]]),
  counter: curve([[0, .44], [.105, .81], [.275, 1.93], [.37, 1.79], [.62, .96], [.905, 1.54], [1.45, 1.19]]),
  sweep: curve([[0, -.125], [.27, .98], [.55, -.68], [.945, .55], [1.46, .16]]),
  recoil: curve([[0, 0], [.17, -.92], [.365, .88], [.57, -.55], [.8, .37], [1.25, 0]]),
};
const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

function openingTurn(entry: number) {
  const amount = smooth((Math.abs(entry) - .32) / 1.13);
  return { amount, delay: amount * (.067 + .036 * Math.abs(entry)) };
}

/** The fingers spread just behind the shoulder, then soften again. */
export function teeterHandOpen(time: number, weight: number, kind: FootTeeter, back: boolean, entry: number) {
  if (kind === 'reach') return smooth(weight);
  const pose = kind === 'catch' ? save : look;
  const swing = back ? pose.counter : pose.reach;
  const t = time - (kind === 'peek' ? openingTurn(entry).delay : 0);
  return smooth(weight) * smooth((swing(t - .06) - .59) / 1.05);
}

/** Absolute joint targets and one blend weight. Lead is the planted leg.
 * See docs/FOOT_TEETER.md for the balance and stop studies. */
export function sampleTeeterMotion(time: number, weight: number, forward: number, side: number,
  kind: FootTeeter = 'peek', lead = 1, entryTurn = 0) {
  const w = smooth(weight);
  // A side or rear approach needs a separate footfall to face the lip.
  // The near foot opens first. Delay the check step until it can take
  // the weight. Leave the balance clock itself running across the turn.
  const { amount: turnIn, delay } = openingTurn(kind === 'peek' ? entryTurn : 0);
  const open = smooth(time / (.037 + delay));
  const t = Math.max(0, time - delay);
  const reach = kind === 'reach', catchStep = kind === 'catch';
  const pose = catchStep ? save : look;
  const hold = reach ? 0 : smooth((t - 1.28) / .7);
  const breath = hold * Math.sin(2.85 * t), sway = hold * Math.sin(3.47 * t + .3);
  // On the second look, spot a point below, follow it with the sternum,
  // then draw the head back. Leave a quiet interval between looks.
  const glance = (lag: number) => hold * Math.pow(.5 + .5 * Math.cos(1.36 * (t - 3.1 - lag)), 12);
  const check = glance(.18);
  const flight = smooth((t - .038) / .133);
  const pitch = reach ? .36 - .21 * flight : pose.pitch(t) + .022 * breath + .146 * check;
  const load = pose.load(t) + .02 * sway - .043 * check;
  const roll = lead * (reach ? .09 : .105 - .84 * load + .09 * pose.sweep(t));
  const step = smooth(catchStep ? (t - .015) / .202 : (t - .037) / .242);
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
  const turn = lead * (reach ? .18 : pose.turn(t) + .07 * check);
  return {
    weight: w,
    frontLift: turnIn * .14 * 4 * open * (1 - open),
    point: Math.sign(entryTurn) * turnIn * .59 * 4 * open * (1 - open),
    chestPitch: Math.max(0, forward) * pitch,
    chestRoll: roll - side * pitch * .48,
    chestTurn: turn + .26 * side,
    headPitch: reach ? .27 - .1 * flight : pose.gaze(t) + .125 * glance(0) - .035 * check - .022 * breath,
    headTurn: -turn + lead * (.066 - .237 * glance(-.035)) + .49 * side +
      .47 * Math.sign(entryTurn) * turnIn * (1 - open),
    headRoll: side * pitch * .24 - .82 * roll,
    drop: pose.drop(t) + .005 * breath + .028 * check + .07 * turnIn * 4 * open * (1 - open),
    hipForward: pose.hips(t) - .012 * breath - .033 * check,
    hipAside: lead * (load - .079 * turnIn * 4 * open * (1 - open)),
    stagger: (catchStep ? .37 : .285) * (.36 + .64 * step),
    rearLift: (catchStep ? .082 : .064) * 4 * step * (1 - step),
    // A missed step keeps the leading leg out. Fold the trailing
    // knee, then release both legs back to the authored fall.
    airStep: reach ? {
      weight: w * (1 - smooth((t - .12) / .11)),
      legs: [-1, 1].map(sign => sign === lead
        ? { hip: -.79 + .34 * flight, knee: .81 - .4 * flight, ankle: .11 + .08 * flight }
        : { hip: -.21 + .29 * flight, knee: .91 - .19 * flight, ankle: -.49 + .13 * flight }),
    } : null,
    // Elevation from the hanging arm, azimuth from straight ahead.
    // Roll the upper arm so the elbow can fold in a different plane on
    // each side. The palm levels a fraction after the elbow extends.
    arms: [-1, 1].map(sign => {
      const back = sign === lead;
      const height = back ? pose.counter : pose.reach;
      const arc = pose.sweep(t - (back ? .032 : 0));
      const float = hold * Math.sin(3.42 * t + (back ? .2 : 2.15));
      const extension = height(t - .062);
      const lag = height(t - .106) - height(t - .032);
      return {
        swing: reach ? (back ? 1.89 - .43 * flight : 1.22 + .44 * flight) : height(t) + .059 * float + (back ? .27 : .16) * glance(.28),
        spread: sign * (reach ? (back ? 2.37 - .42 * flight : .73 - .24 * flight)
          : (back ? 2.33 + .105 * arc : 1.2 - .38 * arc) + .037 * float),
        roll: -sign * (back ? .83 : .84 + .23 * arc),
        elbow: reach ? -.59 + .22 * flight : (back ? -.98 + .35 * extension : -1.42 + .54 * extension) - .044 * float,
        wrist: reach ? .23 : .12 + .34 * lag + .07 * float,
        twist: -sign * (back ? .63 : .67),
        bank: sign * (reach ? .2 : (back ? -.255 : -.17) - .27 * lag + .19 * arc),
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

/** Refine a known change of support along a unit direction. */
export function teeterExtent(x: number, z: number, hi: number, supported: Support) {
  let lo = 0;
  for (let i = 0; i < 9; i++) {
    const mid = (lo + hi) / 2;
    if (supported(x * mid, z * mid)) lo = mid; else hi = mid;
  }
  return lo;
}

/** How much standing room is there between this lip and another
 * behind the rider? A normal platform only needs one extra sample. */
export function teeterDepth({ x, z }: { x: number; z: number }, span: number, supported: Support) {
  if (supported(-x * span, -z * span)) return Infinity;
  return teeterExtent(-x, -z, span, supported) + teeterExtent(x, z, span, supported);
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

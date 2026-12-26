import { characterElasticityAmplitudes, ELASTIC_LENGTH_CONTROLS } from './animation/elasticity';
import { curve } from './animation/pancakeSlam';

export type FootTeeter = 'peek' | 'catch' | 'reach';

// Seconds, radians and fractions of the live leg length. The knees fold
// before the heels come up. The head looks down first, then the hips go
// too far forward, the arms sweep back and the knees catch the weight.
const dip = curve([[0, 0], [.105, .12], [.29, .018], [.49, .083], [.71, .027], [.98, .056], [1.3, .04]]);
const toes = curve([[0, 0], [.09, .11], [.295, .79], [.52, .48], [.78, .69], [1.18, .59]]);
const lean = curve([[0, .08], [.12, .22], [.32, .53], [.55, .13], [.81, .41], [1.08, .25], [1.42, .32]]);
const rock = curve([[0, 0], [.15, -.07], [.33, .135], [.56, -.105], [.82, .065], [1.13, -.036], [1.4, 0]]);
const glance = curve([[0, .14], [.13, .53], [.35, .28], [.5, .36], [.76, .4], [1.18, .38]]);
const chest = curve([[0, 0], [.11, -1], [.28, .95], [.495, -.64], [.74, .34], [1, -.17], [1.26, 0]]);
// Each arm describes its own arc. Lead with the outside hand on a turn.
// Wrists and forearms finish each sweep after the shoulder changes course.
const sweep = curve([[0, 0], [.12, -.85], [.32, .9], [.57, -.47], [.87, .6], [1.25, .1]]);
const spread = curve([[0, .4], [.15, 1.07], [.27, 1.92], [.455, 1.24], [.68, 1.69], [1.04, 1.17], [1.34, 1.31]]);
const elbow = curve([[0, -.43], [.12, -.94], [.32, -.14], [.49, -.58], [.72, -.24], [1.2, -.38]]);
const stretch = curve([[0, 0], [.095, -.7], [.265, 1], [.48, -.58], [.68, .48], [.93, -.18], [1.3, 0]]);
const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** The slow look over the lip, its faster last-step save, and a short
 * airborne reach. Only a grounded pose asks for toe contacts. The entry
 * plays once. A long hold has small corrections and an occasional second
 * look, with no reseeding on a new triangle or a zero-time redraw. */
export function sampleTeeterMotion(time: number, weight: number, forward: number, side: number,
  kind: FootTeeter = 'peek', lead = 1) {
  const w = smooth(weight);
  const reach = kind === 'reach';
  const save = kind === 'catch' ? 1 : 0;
  const t = Math.max(0, time) * (1 + .42 * save);
  const hold = smooth((t - .78) / .55);
  const breath = Math.sin(3.7 * time), sway = Math.sin(4.6 * time + .3);
  const check = hold * Math.pow(.5 + .5 * Math.cos(1.83 * time + 1.34), 8);
  const accent = save * (1 - smooth((t - .35) / .7));
  const pitch = reach ? .14 : lean(t) + .12 * accent + .044 * breath * hold + .116 * check;
  const roll = lead * (reach ? .075 : rock(t) * (1 + .42 * accent) + .063 * sway * hold);
  const amplitudes = characterElasticityAmplitudes('teeter');
  const deformations: Record<string, number> = {};
  for (const [target, part] of ELASTIC_LENGTH_CONTROLS) {
    if (!amplitudes[part]) continue;
    const sign = target.includes('.right.') ? -1 : 1;
    const lag = (sign === lead ? 0 : .073) + (part === 2 ? .054 : 0);
    const pulse = reach ? Math.sin(time * 12 - part * .4)
      : part === 0 ? chest(t) + hold * .24 * breath - .34 * check
      : stretch(t - lag) + hold * .3 * Math.sin(5.8 * (time - lag) + sign) + .42 * check;
    deformations[target] = 1 + amplitudes[part] * w * pulse * (.86 + .28 * accent);
  }
  return {
    weight: w,
    chestPitch: forward * pitch * w,
    chestRoll: (roll - side * pitch) * w,
    chestTurn: (-1.16 * roll + .22 * side) * w,
    headPitch: (reach ? .1 : glance(t) + .048 * check - .038 * hold * breath) * w,
    headTurn: (.95 * roll + .42 * side - .18 * lead * check) * w,
    headRoll: (side * pitch * .4 - .65 * roll) * w,
    dip: dip(t) * (1 + .36 * accent) + .015 * hold * breath + .024 * check,
    toePitch: toes(t) + .065 * accent + .041 * hold * Math.sin(3.7 * time - .6) + .075 * check,
    shift: .18 * (pitch - .25) + .024 * check,
    // Absolute joint targets. Slerp off the live pose so idle and gait
    // shoulder offsets cannot fold a circling hand through the skull.
    arms: [-1, 1].map(sign => {
      const first = sign === lead;
      const a = t - (first ? 0 : .085);
      const cycle = 5.8 * time + (first ? 0 : 2.35);
      const arc = sweep(a) * (first ? 1 : -.8);
      return {
        swing: reach ? (first ? -.96 : -.32) : arc * (1 + .22 * accent) + .42 * hold * Math.sin(cycle) + .35 * check,
        spread: sign * (reach ? (first ? 1.05 : 1.48) :
          spread(a) + .18 * accent + .24 * hold * Math.cos(cycle) + .23 * check),
        elbow: reach ? -.26 : elbow(a - .025) + .135 * hold * Math.sin(cycle - .6),
        wrist: reach ? .16 : -.38 * sweep(a - .075) + .28 * hold * Math.sin(cycle - .95),
        twist: sign * (.29 + .23 * arc),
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
          if (!supported(nx * near, nz * near) || supported(nx * far, nz * far)) continue;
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

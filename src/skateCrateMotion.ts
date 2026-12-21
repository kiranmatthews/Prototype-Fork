import { MathUtils } from 'three';
import { characterElasticityAmplitudes, ELASTIC_LENGTH_CONTROLS } from './animation/elasticity';
import { sampleSkateRebound, type SkateLidLoad } from './skateCrateRebound';

/** The collision owns the clock. These poses only move the visible rider and deck. */
export interface SkateCrateMotion {
  kind: 'bounce' | 'jump' | 'step' | 'bump' | 'smash';
  t: number;
  duration: number;
  side: number;
  rollSpeed?: number;
  rebound?: SkateLidLoad;
}

export type SkateCratePose = NonNullable<ReturnType<typeof sampleSkateCrate>>;

/** A side hit stays in the current ride, including its arms and footwork.
 * Use the speed leaving the contact once, so accelerating away from a
 * slow smash cannot introduce a late dip. */
export function skateWoodCompression(m: SkateCrateMotion) {
  if (!m.rollSpeed) return null;
  const strength = m.kind === 'bump' ? .62 * MathUtils.smoothstep(m.rollSpeed, 0, 1.8)
    : MathUtils.smoothstep(m.rollSpeed, 8.5, 14);
  if (!strength) return null;
  const u = m.t / m.duration;
  const ease = (a: number, b: number) => MathUtils.smoothstep(u, a, b);
  const load = strength * (ease(0, .28) - 1.24 * ease(.28, .65) + .24 * ease(.65, 1));
  return { knee: .33 * load, drop: .078 * load,
    torso: 1 - .42 * characterElasticityAmplitudes('skate-crate')[0] * load };
}

/** Knee and deck angles in radians. Hip travel is along the deck. The arms
 * reach out from the shoulders, measured in lengths of the rider's own arms. */
export function sampleSkateCrate(m: SkateCrateMotion) {
  if (m.kind === 'bump' || m.kind === 'smash') return null;
  const u = MathUtils.clamp(m.t / m.duration, 0, 1);
  const ramp = (a: number, b: number) => MathUtils.smoothstep(u, a, b);
  const pulse = (a: number, b: number, c: number, d: number) => ramp(a, b) * (1 - ramp(c, d));
  // Suppress the ordinary ollie's rise from the very first impact tick.
  // The gameplay handover supplies entry easing from the previous pose.
  const weight = 1 - ramp(.69, 1);
  const settle = pulse(.60, .77, .78, 1);
  const common = {kind: m.kind, weight, side: m.side, rebound: undefined};

  if (m.kind === 'step') {
    // Step the front truck up first, drive the leading knee forward, then
    // draw up the tail and push the nose over the far edge. Arms run opposite.
    const high = pulse(-.04, .17, .23, .51);
    const through = pulse(.18, .48, .52, .81);
    const cross = high - through;
    return {...common,
      knee: 1.01 + .46 * high + .87 * through - .28 * settle,
      splay: .43 * high + .22 * through, hip: -.072 * high + .086 * through,
      nose: .72 * high - .17 * through, lift: .27 * high + .24 * through,
      lean: -.22 * high + .37 * through, fold: .35 * high + .26 * through,
      twist: -.41 * cross, stretch: -.64 * high + .62 * through - .23 * settle,
      front: -.82 * cross, back: .98 * cross, reach: .81,
    };
  }
  return sampleSkateRebound(m);
}

/** Replace only the share of the ordinary ollie this action owns. A second
 * stretch on top of the ollie's ascent would lift him out of the compression. */
export function skateCrateElasticity(m: SkateCratePose, ollie: Record<string, number>, stance: number) {
  const spring = characterElasticityAmplitudes('skate-crate');
  const lengths: Record<string, number> = {};
  for (const [id, part] of ELASTIC_LENGTH_CONTROLS) {
    const arm = id.includes(stance > 0 ? '.right.' : '.left.') ? m.front : m.back;
    const stretch = part === 1 || part === 2 ? .51 * m.stretch + .42 * arm
      : part >= 3 && m.rebound ? m.rebound.legs : m.stretch;
    lengths[id] = MathUtils.lerp(ollie[id] ?? 1, 1 + spring[part] * stretch, m.weight);
  }
  return lengths;
}

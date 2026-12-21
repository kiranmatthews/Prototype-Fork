import { MathUtils } from 'three';
import { characterElasticityAmplitudes, ELASTIC_LENGTH_CONTROLS } from './animation/elasticity';

/** The collision owns the clock. These poses only move the visible rider and deck. */
export interface SkateCrateMotion {
  kind: 'bounce' | 'jump' | 'step' | 'bump' | 'smash';
  t: number;
  duration: number;
  side: number;
}

export type SkateCratePose = ReturnType<typeof sampleSkateCrate>;

/** Knee and deck angles in radians. Hip travel is along the deck. The arms
 * reach out from the shoulders, measured in lengths of the rider's own arms. */
export function sampleSkateCrate(m: SkateCrateMotion) {
  const u = MathUtils.clamp(m.t / m.duration, 0, 1);
  const ramp = (a: number, b: number) => MathUtils.smoothstep(u, a, b);
  const pulse = (a: number, b: number, c: number, d: number) => ramp(a, b) * (1 - ramp(c, d));
  // Suppress the ordinary ollie's rise from the very first impact tick.
  // The gameplay handover supplies entry easing from the previous pose.
  const weight = 1 - ramp(.69, 1);
  const settle = pulse(.60, .77, .78, 1);
  const common = {kind: m.kind, weight, side: m.side};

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
  if (m.kind === 'bump' || m.kind === 'smash') {
    // A slow hit rocks back onto the trailing wheels. At speed his leading
    // shoulder goes through the wood and the arms stream behind it.
    const bump = m.kind === 'bump';
    const hit = pulse(0, .20, .23, .50), recoil = pulse(.2, .50, .56, .81);
    return {...common,
      knee: .79 + (bump ? .79 : .53) * hit - .16 * recoil + .16 * settle,
      splay: .16 * hit, hip: (bump ? -.09 : .12) * hit,
      nose: bump ? .19 * hit + .04 * settle : 0, lift: 0,
      lean: (bump ? -.41 : .46) * hit + (bump ? .22 : -.19) * recoil,
      fold: .32 * hit, twist: (bump ? .47 : -.35) * hit - .22 * recoil,
      stretch: -.78 * hit + .54 * recoil - .18 * settle,
      front: bump ? .98 * hit - .43 * recoil : -.72 * hit + .55 * recoil,
      back: bump ? -.47 * hit + .83 * recoil : .25 * hit - .26 * recoil,
      reach: bump ? .87 : .73,
    };
  }
  // The lid loads both legs before the throw. The jump off that rebound
  // punches up with the front arm, then banks back across the other knee.
  const jump = m.kind === 'jump';
  const load = pulse(-.07, .13, .15, .39);
  const drive = pulse(.14, .41, .43, .67);
  const gather = pulse(.37, .63, .68, .94);
  return {...common,
    knee: .91 + (jump ? .55 : .90) * load - .26 * drive + (jump ? .88 : .60) * gather,
    splay: .29 * load + .31 * gather, hip: -.065 * drive + .05 * gather,
    nose: (jump ? .55 : .28) * drive + (jump ? -.13 : .08) * gather,
    lift: (jump ? .20 : .14) * gather,
    lean: .13 * load - (jump ? .32 : .14) * drive + .19 * gather,
    fold: .44 * load - .17 * drive + .22 * gather,
    twist: (jump ? .36 : -.24) * (drive - gather),
    stretch: -.95 * load + drive - .41 * gather + .14 * settle,
    front: -.77 * load + (jump ? 1.68 : .78) * drive - .59 * gather,
    back: -.64 * load + (jump ? -.55 : 1.14) * drive + .71 * gather,
    reach: .87 + .10 * drive - .14 * load,
  };
}

/** Replace only the share of the ordinary ollie this action owns. A second
 * stretch on top of the ollie's ascent would lift him out of the compression. */
export function skateCrateElasticity(m: SkateCratePose, ollie: Record<string, number>, stance: number) {
  const spring = characterElasticityAmplitudes('skate-crate');
  const lengths: Record<string, number> = {};
  for (const [id, part] of ELASTIC_LENGTH_CONTROLS) {
    const arm = id.includes(stance > 0 ? '.right.' : '.left.') ? m.front : m.back;
    const stretch = part === 1 || part === 2 ? .51 * m.stretch + .42 * arm : m.stretch;
    lengths[id] = MathUtils.lerp(ollie[id] ?? 1, 1 + spring[part] * stretch, m.weight);
  }
  return lengths;
}

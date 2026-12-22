import { MathUtils } from 'three';
import type { PlayerAnimationRig } from './animation/bridge';
import { characterElasticityAmplitudes, ELASTIC_LENGTH_CONTROLS } from './animation/elasticity';

const ease = MathUtils.smoothstep;

/** Out over an unpaired lip. Draw the back truck up as the board clears
 * the coping, then put both feet out and open the arms for the catch.
 * A late exit on the descent goes straight to that reach. */
export function flatTransferAir(age: number, vy: number) {
  const out = ease(age, 0, .17);
  // A low pop can touch down at just 3 m/s. Send the feet out as soon
  // as he crests, allowing a longer extension if he clears the lip high.
  const extendAt = 3 + 4 * ease(age, .17, .42);
  const gather = out * (1 - ease(vy, 3, 14)) * (1 - ease(-vy, 0, extendAt));
  const brace = out * ease(-vy, 0, 9);
  return { gather, brace, load: 0, fold: 0, sweep: 0, drop: 0 };
}
export type FlatTransferPose = ReturnType<typeof flatTransferAir>;

/** The trucks stop first. Keep the hips moving down on contact, then
 * let the knees spring back a little while the shoulders follow through.
 * Everything here is relative to the rolling deck. */
export function flatTransferLanding(age: number, speed: number, brace: number): FlatTransferPose | null {
  if (speed <= 0 || age >= .40) return null;
  const force = .33 + .44 * ease(speed, 2, 17) + .23 * ease(speed, 14, 34);
  const pulse = (t: number, start: number, peak: number, end: number) =>
    force * ease(t, start, peak) * (1 - ease(t, peak, end));
  const give = (t: number) => pulse(t, -.018, .10, .235) - .22 * pulse(t, .10, .235, .34)
    + .07 * pulse(t, .235, .32, .36);
  // The source skate landing already has the deep crouch. Lead it into
  // the hit and add a small recoil during its low hold (metres).
  const drop = .116 * pulse(age, -.021, .046, .19) - .052 * pulse(age, .14, .223, .32);
  return { gather: 0, brace: brace * (1 - ease(age, 0, .105)),
    load: give(age), fold: give(age - .018), sweep: give(age - .04), drop };
}

/** Keep the source's keyed limb lengths. In the native ollie, trade
 * part of the ordinary landing's leg shrink for actual knee flexion.
 * Both rigs still solve the shoes against the final grip surface. */
export function flatTransferLengths(m: FlatTransferPose, values: Record<string, number>, native: boolean): void {
  const spring = characterElasticityAmplitudes('spine-transfer');
  for (const [id, part] of ELASTIC_LENGTH_CONTROLS) {
    const stretch = part === 0 ? -.65 * m.fold - .24 * m.gather : .32 * m.brace - .75 * m.sweep;
    const base = values[id] ?? 1;
    values[id] = (native && part >= 3 ? 1 + (base - 1) * (1 - .68 * Math.max(0, m.load)) : base)
      * (1 + spring[part] * stretch);
  }
}

/** Fold over the toes, eyes still on the run-out. The leading glove
 * checks the nose first, the trailing elbow and both wrists follow. */
export function poseFlatTransfer(rig: PlayerAnimationRig, stance: number, m: FlatTransferPose, native: boolean): void {
  const joint = (id: string) => rig.jointsById.get(id)!.node;
  const fold = (native ? .26 : .106) * m.fold + .08 * m.brace + (native ? .24 : .07) * m.gather;
  joint('torsoRoot').rotateX(fold);
  joint('chest').rotateY(stance * (.09 * m.brace - .11 * m.fold));
  joint('head').rotateX(-.69 * fold);
  for (const side of ['Left','Right'] as const) {
    const sign = side === 'Left' ? -1 : 1, lead = sign === stance;
    const open = (lead ? 1 : .78) * (native ? .58 : .15) * (m.brace + .44 * m.gather);
    const sweep = (lead ? m.fold : m.sweep) * (native ? .31 : .16);
    joint('shoulder' + side).rotateZ(-sign * (open + .09 * m.load));
    joint('shoulder' + side).rotateX((lead ? 1 : -.7) * (sweep - .12 * m.brace));
    joint('elbow' + side).rotateX(-.21 * m.sweep - .10 * m.gather);
    joint('wrist' + side).rotateX(.19 * (m.sweep - .5 * m.load));
  }
}

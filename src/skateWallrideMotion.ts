import { MathUtils } from 'three';
import { characterElasticityAmplitudes, ELASTIC_LENGTH_CONTROLS } from './animation/elasticity';
import type { SkateOlliePose } from './skateOllieMotion';

// A wallride loads the same planted chains as a board wallplant. The
// wheels take the hit first. The waist follows, then the forearms catch up.
const lengths = characterElasticityAmplitudes('wall-plant-board');
const ease = MathUtils.smoothstep;
function pressure(age: number, charge: number): number {
  const catchBeat = ease(age, .05, .18) - 1.55 * ease(age, .18, .31) + .55 * ease(age, .31, .48);
  // Once the impact settles, keep a little give under a long ride.
  const balance = .12 * ease(age, .27, .58) * Math.sin(7.5 * (age - .38));
  return catchBeat + (.9 - .35 * catchBeat) * charge + balance;
}

/** Crossfade the ollie into a finite wall compression and recoil. Leave
 * the free flight running underneath so a short wallie can peel away
 * anywhere on the curve. Both soles are solved after the length change. */
export function shapeWallride(ollie: SkateOlliePose, age: number, charge: number, weight: number): number {
  const load = pressure(age, charge);
  const follow = pressure(age - .035, charge);
  for (const [id, part] of ELASTIC_LENGTH_CONTROLS) {
    const target = 1 - lengths[part] * (part === 2 ? follow : load);
    ollie.deformations[id] = MathUtils.lerp(ollie.deformations[id], target, weight);
  }
  ollie.spine = MathUtils.lerp(ollie.spine, .15 * load, weight);
  ollie.arms = MathUtils.lerp(ollie.arms, -.14 * follow, weight);
  ollie.flare = MathUtils.lerp(ollie.flare, -.26 * load, weight);
  ollie.jangle = MathUtils.lerp(ollie.jangle, follow, weight);
  return weight * load;
}

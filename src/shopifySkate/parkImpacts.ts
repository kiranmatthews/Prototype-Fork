import {TUNING} from '../tuning';
import {RIDER_SCALE} from './riderScale';

/** Speed into a wall, in park metres a second, at which a near head-on smack
 * on the board still wipes BoneMan out. */
export const PARK_SMACK_SPEED = 13.5;
/** Shopify's skater turns away along a wall at half its speed, between 2 and
 * 8 m/s, scaled by how square the hit was. */
const TURN_AWAY = {share: .5, least: 2, most: 8};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Bumping into the park on the board no longer stops BoneMan dead.
 *
 * The engine glances a grounded rider off a wall only below 12.5 of his metres
 * a second (7.8 park m/s). Faster, a glancing hit stopped him dead and a
 * square one bailed him; in a board air anything over 8.1 of his metres a
 * second into the wall bailed him, and a slower one dropped him with no speed.
 * Shopify's skater keeps its travel along the wall, turns away from a square
 * hit, and never bails. Here a hit glances him off along the wall, on the
 * ground and in the air, at any speed; only a near head-on smack at
 * `PARK_SMACK_SPEED` or more still wipes him out. Rails, falls and his
 * contacts on foot keep the engine's own rules. */
export function installParkImpacts(player: unknown): void {
  const p = player as any, smackSpeed = PARK_SMACK_SPEED / RIDER_SCALE;
  const soft = p.softSkateImpact.bind(p), smack = p.wallSmack.bind(p), airHit = p.resolveBailWallImpact.bind(p);
  // Walls call this with the engine's wall threshold; rails pass their own.
  p.softSkateImpact = (nx: number, nz: number, entry: number, threshold?: number): boolean => {
    if (threshold !== undefined) return soft(nx, nz, entry, threshold);
    const length = Math.hypot(nx, nz) || 1, side = Math.sign(entry || 1);
    const frontal = -(p.axisF.x * nx + p.axisF.z * nz) / length * side;
    if (frontal >= TUNING.wallBailFrontal && Math.abs(entry) >= smackSpeed) return false;
    return soft(nx, nz, entry, Infinity);
  };
  p.wallSmack = (beforeX: number, beforeZ: number, entry: number, box?: unknown): void => {
    if (Math.abs(entry) >= smackSpeed) smack(beforeX, beforeZ, entry, box);
  };
  p.resolveBailWallImpact = (nx: number, nz: number, box?: unknown): boolean => {
    const length = Math.hypot(nx, nz);
    if (p.isBailing || p.state !== 'air' || p.grounded || !p.freeSkate || length < 1e-6) return airHit(nx, nz, box);
    const ux = nx / length, uz = nz / length;
    const vx = p.axisF.x * p.speed, vz = p.axisF.z * p.speed, into = -(vx * ux + vz * uz);
    if (into <= .75 || into >= smackSpeed) return airHit(nx, nz, box);
    // Keep the travel along the wall; a square hit turns away along it.
    let tx = vx + into * ux, tz = vz + into * uz;
    const along = Math.hypot(tx, tz), speed = Math.abs(p.speed), square = into / Math.max(speed, 1e-6);
    const away = clamp(TURN_AWAY.share * speed, TURN_AWAY.least / RIDER_SCALE, TURN_AWAY.most / RIDER_SCALE) * square * square;
    if (along < .3 / RIDER_SCALE) {
      // Head on: turn to the side the stick asks for, or the side he leans to.
      const pick = Math.sign(p.rawInput?.moveX || (vx * uz - vz * ux) || 1);
      tx = -uz * pick; tz = ux * pick;
    }
    const l = Math.hypot(tx, tz) || 1, out = Math.max(along, away) * Math.sign(p.speed || 1);
    p.axisF.set(tx / l * Math.sign(p.speed || 1), 0, tz / l * Math.sign(p.speed || 1));
    p.axisL.set(p.axisF.z, 0, -p.axisF.x);
    p.speed = out;
    return true;
  };
}

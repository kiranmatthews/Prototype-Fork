import {Vector3} from 'three';
import {CONST, TUNING} from '../tuning';
import type {Input} from '../input';
import type {Level} from '../level';

/** How far ahead, in seconds of travel, a press in a board air looks for a wall. */
export const BOARD_PLANT_REACH = .6;
/** The arc is followed in steps this long. */
const SEGMENT = 1 / 30;

const from = new Vector3(), to = new Vector3();

/** Cross plants BoneMan on a wall from the board, as it does on foot.
 *
 * The engine claims a press for the wall only when the wall is within a fifth
 * of a second of travel. Earlier than that, a press in an ollie's air is the
 * board's double jump (and was once the emergency eject, which threw the
 * board); later, at a skater's speeds, the wall has already bailed him. At
 * 12 m/s that left about 0.15 s, and at 8 m/s none. A press in a board air
 * claims a wall the engine would plant on anywhere along the next
 * `BOARD_PLANT_REACH` seconds of his arc, and holds the claim until he
 * reaches it. The engine's own look ahead is one
 * straight chord, which over that long passes under the wall, so the arc is
 * followed in short steps with the engine's sweep of the park's walls. Run
 * before the engine's step reads the press. */
export function claimBoardPlant(player: unknown, level: Level, input: Input): boolean {
  const p = player as any, park = level.parkSurfaces;
  if (p.grounded && p.freeSkate && p.wallPlantBufferT > 0) p.wallPlantBufferT = 0;
  if (!input.jumpPressed || !p.freeSkate || p.charging || p.coyoteTimer > 0 || p.coyoteReleaseT > 0 ||
      TUNING.wallPlantBuffer <= 0 || p.wallPlantBufferT > 0 || p.wallPlantContactT > 0 ||
      p.wallPlantStickT > 0 || !p.wallPlantAllowed(level)) return false;
  const vx = p.lastVelX as number, vz = p.lastVelZ as number;
  if (Math.hypot(vx, vz) < Math.max(.5, TUNING.wallPlantMinSpeed)) return false;
  const gravity = p.airGravityAt() as number;
  let vy = p.vVel as number, t = 0;
  from.copy(p.pos);
  if (!park) {
    // The main game's own walls stand upright: the engine's look ahead reads
    // one along the flat line of his travel, at the height his arc has him
    // when he gets there, so it is asked the whole reach at once.
    if (!p.wallPlantAhead(level, BOARD_PLANT_REACH)) return false;
    const meets = (p.constructor.WALL_PLANT_FACE?.t ?? 1) * (BOARD_PLANT_REACH + CONST.fixedStep);
    // He lands before the wall: the press stays the engine's.
    while (t < meets) {
      const dt = Math.min(SEGMENT, meets - t);
      to.set(from.x + vx * dt, from.y + vy * dt - .5 * gravity * dt * dt, from.z + vz * dt);
      const ground = p.queryGround(level, to.x - p.pos.x, to.z - p.pos.z, to.y + .4);
      if (ground && ground.y >= to.y) return false;
      vy -= gravity * dt; from.copy(to); t += dt;
    }
    p.wallPlantBufferT = meets + SEGMENT * 2;
    return true;
  }
  while (t < BOARD_PLANT_REACH) {
    const dt = Math.min(SEGMENT, BOARD_PLANT_REACH - t);
    to.set(from.x + vx * dt, from.y + vy * dt - .5 * gravity * dt * dt, from.z + vz * dt);
    const face = park.sweepWall(from, to, p.hitboxHalf);
    if (face) {
      const n = face.normal;
      if (-(vx * n.x + vz * n.z) < TUNING.wallPlantMinSpeed || p.wallPlantSameFace(n.x, n.z)) return false;
      // As the engine's own look ahead: his reach goes to the spot on the way in.
      p.wallPlantLeanNormal.set(n.x, 0, n.z);
      p.wallPlantAheadSpot.set(face.x, from.y + (to.y - from.y) * face.t, face.z);
      p.chooseWallPlantSide(n.x, n.z, vx, vz);
      p.wallPlantBufferT = t + face.t * dt + SEGMENT * 2;
      return true;
    }
    // He lands before any wall: the press stays the engine's.
    const ground = p.queryGround(level, to.x - p.pos.x, to.z - p.pos.z, to.y + .4);
    if (ground && ground.y >= to.y) return false;
    vy -= gravity * dt; from.copy(to); t += dt;
  }
  return false;
}

import {TUNING} from '../tuning';
import type {Input} from '../input';
import type {Level} from '../level';

/** Seconds before a board landing in which a grab is let go and a spin is
 * released. A grab takes TUNING.grabRelease (0.15 s) to come back. */
export const LANDING_SETTLE = .25;

/** The board comes back under BoneMan for the landing, as Shopify's does.
 *
 * Shopify's skater turns its board to the surface it is coming down on in the
 * last 0.6 s of an air and always lands on its wheels. BoneMan's touchdown
 * bails a landing made with a grab still held, or more than 55 degrees off his
 * line. In the last `LANDING_SETTLE` seconds before a board landing his grab
 * is let go and a held spin released, so the engine's own grab release and
 * its snap to the nearest half turn put the board back under him. Off vert the
 * landing is his return to the lip he left; any other air reads the engine's
 * own landing forecast. Run before the engine's step reads the stick. */
export function settleBoardLanding(player: unknown, level: Level, input: Input): boolean {
  const p = player as any;
  if (!input.grabHeld && Math.abs(input.moveX) <= .3) return false;
  // A vert release due this tick reads the stick over the lip, which on the
  // screen is often mostly sideways: it is left alone for it.
  const release = p.vertBoardRelease;
  if (input.jumpReleased && release?.stage === 1 && (release.pressArmed || input.jumpPressed)) return false;
  if (!p.freeSkate || p.grounded || p.state !== 'air' || p.isBailing || p.vVel > 0) return false;
  const vert = p.vertAir || p.pipeHang;
  const floor: number | null = vert ? p.vertAnchor.y : p.cameraLandingAhead(level);
  if (floor === null) return false;
  const gravity = vert ? TUNING.pipeAirGravity : p.airGravityAt() as number;
  const drop = p.pos.y - floor, discriminant = p.vVel * p.vVel + 2 * gravity * drop;
  if (gravity <= 0 || discriminant < 0) return false;
  if ((p.vVel + Math.sqrt(discriminant)) / gravity > LANDING_SETTLE) return false;
  input.grabHeld = false;
  if (Math.abs(input.moveX) > .3) input.moveX = 0;
  return true;
}

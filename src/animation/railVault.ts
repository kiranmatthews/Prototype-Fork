import type { AnimationClip } from './types';
import { arm, buildBeatClip, leg, pose, trunk, type Beat, type Pose } from './vertRunUp';

// On foot, a bar that lies across his run is gone over without breaking stride: one hand to it,
// both legs swung over beside that hand, and on (the player's rail clamber, RAIL_VAULT in
// src/player.ts). Gameplay carries him across at his own pace and draws him up over the bar; this
// is the POSE only, scrubbed by how far across he is, and his hand is solved onto the bar itself
// afterwards.
export const RAIL_VAULT_CLIP_ID = 'player.rail-vault';
/** Where in the clip he is over the bar. Gameplay maps its run-up onto the first part and its run-out onto the rest. */
export const RAIL_VAULT_OVER = 0.48;

/**
 * The trunk as the vault turns it: the whole of him tipped forward (`pitch`), onto his left side
 * (`side`, 0..1.2 or so: his left shoulder goes down over the hand) and turned a little toward the
 * hand (`turn`); his back and chest follow the lean and do not stand back up out of it, and his
 * head is carried level (`level` rolls it back the other way), eyes ahead.
 */
const tipped = (pitch: number, side: number, turn: number, spine: number, chest: number, neck: number, head: number, level: number): Pose => ({
  root: [pitch, turn, -side], hips: [0, 0, 0], spine: [spine, turn * 0.2, -side * 0.12], chest: [chest, turn * 0.25, -side * 0.08],
  neck: [neck, 0, level * 0.4], head: [head, -turn * 0.4, level * 0.6], tail: [-(spine + chest) * 0.6, 0, side * 0.3],
});

/**
 * A side vault. The left hand is the one on the bar: he goes over it on his left side, his weight
 * on that arm, with both legs swung out level on his right and passing over the bar beside the
 * hand. Gameplay puts his pelvis over the bar, so what is authored here is how he is turned about
 * it. Nothing is done by both sides at once: the right leg is thrown over first and is the first
 * down, the left follows it drawn up under him.
 */
const BEATS: Beat[] = [
  // A stride of the run, left knee up.
  { p: 0, pose: pose(trunk(.20, .10, .06, -.06, -.10),
    leg('Left', -1.05, 1.25, -.25), leg('Right', .30, .55, .20),
    arm('Left', .55, .16, .95), arm('Right', -.42, .20, 1.30)) },
  // He sees it: the left hand goes out and down for the bar, and he sinks onto the left leg to go off it.
  { p: .11, pose: pose(tipped(.34, .22, .06, .16, .10, -.18, -.20, .14),
    leg('Left', -.50, .96, -.30), leg('Right', -.90, 1.30, -.10, .16),
    arm('Left', -1.00, .40, .30, .30), arm('Right', .50, .40, .86)) },
  // Off the left foot with the hand on the bar: he goes onto his side over it, the right leg thrown up and out.
  { p: .24, pose: pose(tipped(.44, .82, .18, .16, .08, -.22, -.24, .62),
    leg('Left', -.80, 1.50, .20, -.20, .20), leg('Right', -1.36, .66, -.20, .70),
    arm('Left', -.44, .90, .12, .70), arm('Right', -.30, 1.00, .70)) },
  // Over it: on his side on a straight left arm, both legs out level on his right, the left drawn up under the right.
  { p: RAIL_VAULT_OVER, pose: pose(tipped(.36, 1.02, .22, .12, .06, -.20, -.22, .84),
    leg('Left', -2.10, 2.40, -.40, -.30), leg('Right', -1.00, .60, -.24, .66),
    arm('Left', -.25, 1.00, .08, .60), arm('Right', -.60, 1.24, .50)) },
  // The hand pushes him on and lets go behind him; he comes upright, the right leg reaching down for the ground.
  { p: .68, pose: pose(tipped(.40, .56, .14, .14, .08, -.20, -.22, .44),
    leg('Left', -1.90, 2.20, -.12, -.24), leg('Right', -.86, .50, .10, .34),
    arm('Left', .50, .60, .40, .30), arm('Right', -.96, .70, .86)) },
  // Down on the right foot, which gives under him; the left knee is coming through for the next stride.
  { p: .86, pose: pose(tipped(.30, .08, .04, .16, .08, -.10, -.14, .04),
    leg('Left', -1.12, 1.48, -.20), leg('Right', .02, .70, .24, .06),
    arm('Left', .70, .22, .72), arm('Right', -.62, .26, 1.10)) },
  // ...and it is the run again.
  { p: 1, pose: pose(trunk(.20, .10, .06, -.06, -.10),
    leg('Left', -1.05, 1.25, -.25), leg('Right', .30, .55, .20),
    arm('Left', .55, .16, .95), arm('Right', -.42, .20, 1.30)) },
];

export function buildRailVaultClip(rigId: string): AnimationClip {
  return buildBeatClip(RAIL_VAULT_CLIP_ID, 'Rail Vault', rigId, .36, BEATS,
    [['reach', .11], ['plant', .24], ['over', RAIL_VAULT_OVER], ['release', .68], ['down', .86]],
    ['player', 'rail', 'vault', 'on-foot', 'squash-stretch'], {
      motionDesign: 'a stride / the hand out for the bar and a sink onto the take-off leg / onto his side over the planted hand, the far leg thrown over / on his side on a straight arm, both legs level beside it / pushed on and coming upright / the landing foot gives / the run',
      rootMotion: 'none: gameplay carries him across the bar and places his pelvis over it',
      contactPolicy: 'the left hand to the bar, solved after segment lengths',
    });
}

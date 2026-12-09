import type { AnimationClip } from './types';
import { arm, buildBeatClip, leg, pose, trunk, type Beat } from './vertRunUp';

// Clambering up a low-to-waist block, box or platform on foot (0.53..1.12 m):
// a smooth, fluid extended step-up onto the top — natural running stride arm
// swing on low heights, with a subtle optional hip-height palm brush on taller
// waist-high edges. Gameplay owns the smooth pelvis arc and pins planted feet
// (and optional waist-high brush) to the real edge and top.
export const BOX_CLAMBER_CLIP_ID = 'player.box-clamber';
export const BOX_CLAMBER_SECONDS = 0.50;

const ARRIVE = pose(
  trunk(.16, .08, .04, -.04, -.06),
  leg('Left', -.82, 1.02, -.16),
  leg('Right', .24, .52, .16),
  arm('Left', .32, .15, .92),
  arm('Right', -.32, .16, .98),
);

const BEATS: Beat[] = [
  { p: 0, pose: ARRIVE },
  // Smooth knee lift to clear the lip while gliding forward; arms cycle naturally
  // in stride opposition with no sudden snap.
  {
    p: .22,
    pose: pose(
      trunk(.22, .10, .05, -.06, -.08, .02, .03),
      leg('Left', -1.22, 1.48, -.20, .05),
      leg('Right', .28, .48, .22, 0, .14),
      arm('Left', -.12, .18, .90, .06),
      arm('Right', .16, .18, .92, .04),
    ),
  },
  // Leading foot plants softly on the top; torso leans smoothly over the front foot
  // to carry weight up without hunching or braking.
  {
    p: .44,
    pose: pose(
      trunk(.26, .12, .05, -.08, -.10, -.01, .04),
      leg('Left', -1.04, 1.18, -.16, .05),
      leg('Right', .34, .34, .30, 0, .20),
      arm('Left', -.34, .20, .86, .14),
      arm('Right', .28, .18, .90, .08),
    ),
  },
  // Fluid drive up over the planted front foot; trailing knee glides cleanly over the edge.
  {
    p: .66,
    pose: pose(
      trunk(.22, .10, .04, -.06, -.08, .01, .02),
      leg('Left', -.42, .46, -.08, .02),
      leg('Right', -.94, 1.24, -.12, .04),
      arm('Left', .14, .16, .90, .04),
      arm('Right', -.28, .18, .94, .04),
    ),
  },
  // Trailing foot lands softly on top with subtle athletic knee give, already in stride.
  {
    p: .84,
    pose: pose(
      trunk(.16, .08, .04, -.05, -.06, -.01, 0),
      leg('Left', .22, .52, .18, 0, .10),
      leg('Right', -.48, .56, -.12, .02),
      arm('Left', -.38, .15, .95),
      arm('Right', .34, .16, .90),
    ),
  },
  // Seamless running stride exit so the hand-over back to run or idle is invisible.
  {
    p: 1,
    pose: pose(
      trunk(.18, .08, .04, -.05, -.08),
      leg('Left', .28, .76, .14),
      leg('Right', -.56, .44, -.14),
      arm('Left', -.46, .15, .98),
      arm('Right', .42, .15, .92),
    ),
  },
];

export function buildBoxClamberClip(rigId: string): AnimationClip {
  return buildBeatClip(
    BOX_CLAMBER_CLIP_ID,
    'Box Clamber — Extended Step Up',
    rigId,
    BOX_CLAMBER_SECONDS,
    BEATS,
    [['gather', .22], ['plant', .44], ['drive', .66], ['step', .84]],
    ['player', 'box', 'clamber', 'on-foot', 'squash-stretch'],
    {
      motionDesign: 'fluid stride lift / leading foot plants smoothly on top / continuous upward drive over planted foot / trailing leg steps cleanly into the next stride',
      rootMotion: 'none: gameplay places the pelvis and pins planted feet and optional waist-height edge brush after the pose',
      contactPolicy: 'leading foot planted onto top edge, optional light waist-height edge brush above 0.84 m, trailing foot planted on top',
    },
  );
}

/** Subtle segment-independent squash, stretch and rebound beats for the smooth extended step-up. */
export const BOX_CLAMBER_ELASTIC_BEATS: readonly (readonly [number, number])[] = [
  [0, 0],
  [.18, -.35],
  [.44, .42],
  [.72, -.28],
  [.88, .18],
  [1, 0],
];

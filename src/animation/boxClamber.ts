import type { AnimationClip } from './types';
import { arm, buildBeatClip, leg, pose, trunk, type Beat } from './vertRunUp';

// Clambering up a low-to-waist block, box or platform on foot (0.25..1.05 m):
// an athletic step-up onto the top with an optional hip-height palm brace on the
// edge for waist-high boxes — never reaching overhead into empty air as a high
// quarterpipe run-up does. Gameplay owns the pelvis arc and pins the planted
// feet (and waist-height hand brace when needed) to the real edge and top.
export const BOX_CLAMBER_CLIP_ID = 'player.box-clamber';
export const BOX_CLAMBER_SECONDS = 0.44;

const ARRIVE = pose(
  trunk(.20, .10, .06, -.06, -.10),
  leg('Left', -1.05, 1.25, -.25),
  leg('Right', .30, .55, .20),
  arm('Left', .55, .16, .95),
  arm('Right', -.42, .20, 1.30),
);

const BEATS: Beat[] = [
  { p: 0, pose: ARRIVE },
  // Gather onto the trailing foot, leading knee driving high to clear the box edge;
  // arms stay low and athletic (leading hand reaching down-forward for a waist brace).
  {
    p: .14,
    pose: pose(
      trunk(.26, .14, .06, -.10, -.12, .03, .06),
      leg('Left', -1.52, 1.82, -.28, .08),
      leg('Right', .24, .64, .22, 0, .18),
      arm('Left', -.62, .26, .84, .24),
      arm('Right', .48, .22, .96, .08),
    ),
  },
  // Leading foot plants decisively onto the top; chest leans over the knee to shift weight up.
  {
    p: .30,
    pose: pose(
      trunk(.38, .20, .10, -.16, -.22, -.02, .08),
      leg('Left', -1.26, 1.54, -.22, .08),
      leg('Right', .38, .28, .44, 0, .28),
      arm('Left', -.70, .30, .72, .52),
      arm('Right', -.38, .28, .92, .38),
    ),
  },
  // Drive up over the planted front foot: leading leg opens, trailing knee swings through cleanly.
  {
    p: .52,
    pose: pose(
      trunk(.34, .16, .08, -.14, -.20, .02, .04),
      leg('Left', -.62, .68, -.12, .04),
      leg('Right', -1.24, 1.68, -.16, .06),
      arm('Left', .22, .20, .88, .10),
      arm('Right', -.58, .22, .96, .10),
    ),
  },
  // Trailing foot plants on the top and absorbs the step with athletic knee give.
  {
    p: .72,
    pose: pose(
      trunk(.28, .13, .06, -.10, -.14, -.02, 0),
      leg('Left', .28, .42, .34, 0, .18),
      leg('Right', -.82, .96, -.20, .02),
      arm('Left', -.72, .18, .98),
      arm('Right', .52, .18, .86),
    ),
  },
  // Springy rebound upright into the next stride (or a clean stop if the stick is released).
  {
    p: .88,
    pose: pose(
      trunk(.16, .07, .03, -.04, -.06),
      leg('Left', .34, .76, .20),
      leg('Right', -.66, .42, -.14),
      arm('Left', -.64, .15, 1.02),
      arm('Right', .52, .16, .92),
    ),
  },
  {
    p: 1,
    pose: pose(
      trunk(.20, .10, .05, -.06, -.10),
      leg('Left', .30, 1.08, .12),
      leg('Right', -.62, .38, -.16),
      arm('Left', -.60, .15, 1.05),
      arm('Right', .50, .16, .95),
    ),
  },
];

export function buildBoxClamberClip(rigId: string): AnimationClip {
  return buildBeatClip(
    BOX_CLAMBER_CLIP_ID,
    'Box Clamber — Step Up',
    rigId,
    BOX_CLAMBER_SECONDS,
    BEATS,
    [['gather', .14], ['plant', .30], ['drive', .52], ['step', .72], ['rebound', .88]],
    ['player', 'box', 'clamber', 'on-foot', 'squash-stretch'],
    {
      motionDesign: 'gather / leading knee up and onto the top / athletic lean and optional waist palm brace / drive up over planted foot / trailing leg steps through and rebounds',
      rootMotion: 'none: gameplay places the pelvis and pins planted feet and optional edge brace after the pose',
      contactPolicy: 'leading foot planted onto top edge, optional hip-height edge palm brace above 0.56 m, trailing foot planted on top',
    },
  );
}

/** Segment-independent squash, stretch and rebound beats for the low-to-waist box clamber. */
export const BOX_CLAMBER_ELASTIC_BEATS: readonly (readonly [number, number])[] = [
  [0, 0],
  [.14, -.85],
  [.34, .80],
  [.62, -.70],
  [.82, .45],
  [1, 0],
];

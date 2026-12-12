import type { AnimationClip } from './types';
import { arm, buildBeatClip, leg, pose, type Beat, type Pose } from './vertRunUp';

// A ledge too high to roll onto, met ON THE BOARD, is gone up with the board (BOARD_LEDGE in
// src/player.ts). Two performances, and he is skating before and after both:
//  - THE CLAMBER, for a top between his shins and his chest: a hand to the top, the deck taken up
//    in the other, up and over that hand with his knees under him, and the deck back under his feet.
//  - THE LEDGE GRAB, for a lip over his chest that an ollie has brought within reach: one hand
//    catches the lip, his feet are carried in to the face and kick up it, he pulls and presses over,
//    and the deck is back under his feet as he tops out.
// Gameplay keeps the clock, carries him up the face and over the lip and places his pelvis; these
// are the POSES, scrubbed by that clock, with his hand solved onto the lip and the deck held in his
// other hand afterwards. His left hand is the one on the ledge, as it is on a bar (railVault.ts).
export const BOARD_CLAMBER_CLIP_ID = 'player.board-clamber';
export const BOARD_LEDGE_GRAB_CLIP_ID = 'player.board-ledge-grab';
export type BoardLedgeClipId = typeof BOARD_CLAMBER_CLIP_ID | typeof BOARD_LEDGE_GRAB_CLIP_ID;
export const isBoardLedgeClip = (id: string | null | undefined): id is BoardLedgeClipId =>
  id === BOARD_CLAMBER_CLIP_ID || id === BOARD_LEDGE_GRAB_CLIP_ID;

/** How long each is when it is played by itself (s). In play its length is the ledge's: a higher top takes longer. */
export const BOARD_CLAMBER_SECONDS = 0.46;
export const BOARD_LEDGE_GRAB_SECONDS = 0.68;

/**
 * The moments gameplay shares with each clip, as progress through it (0..1). `off`: he starts the scoop
 * from under his feet. `plant` / `catch`: his hand is on the ledge and takes his weight.
 * `kick`: (the grab) gathered against the face, his feet on it. `pull`: his chest is at the lip.
 * `over`: his hips are over the lip, on his arm. At 1 the deck is back under his folded legs.
 */
export const BOARD_CLAMBER_MOMENTS = { off: 0.12, plant: 0.27, over: 0.64 } as const;
export const BOARD_LEDGE_GRAB_MOMENTS = { off: 0.07, catch: 0.17, kick: 0.38, pull: 0.62, over: 0.82 } as const;

/** The shoulders wind over the supporting hand while the belt turns the
 * other way to make room for the leading knee. The eyes can pick the
 * landing out before either catches up. Angles in radians. */
const lean = (pitch: number, bank: number, wind: number, fold: number, chin: number, look: number): Pose => ({
  root: [pitch, wind * .35, -bank],
  hips: [0, -wind * .8, bank * .15],
  spine: [fold * .65, wind * .6, -bank * .23],
  chest: [fold * .35, wind * .85, bank * .12],
  neck: [chin * .42, look * .4, bank * .33],
  head: [chin * .58, look * .6 - wind, bank * .58 - look * .24],
  tail: [-fold * .68, -wind * .55, bank * .42],
});

// Low vault. Wind down to the board, then punch the right knee past
// the supporting arm. His heel and the board chase each other up.
const CLAMBER: Beat[] = [
  { p: 0, pose: pose(lean(.18, 0, -.06, .12, -.19, .08),
    leg('Left', -.78, 1.18, -.30), leg('Right', -.62, 1.02, -.26),
    arm('Left', -.30, .34, .70), arm('Right', .12, .36, .62)) },
  { p: BOARD_CLAMBER_MOMENTS.off, pose: pose(lean(.43, -.10, -.21, .32, -.41, .20),
    leg('Left', -1.10, 1.70, -.42, .15), leg('Right', -.98, 1.60, -.42),
    arm('Left', -1.16, .45, .72, .26, .18), arm('Right', -.46, .14, .22, -.24, -.15)) },
  { p: BOARD_CLAMBER_MOMENTS.plant, pose: pose(lean(.48, .28, .14, .13, -.53, .12),
    leg('Left', .06, .24, .50, .04, .30), leg('Right', -1.55, 2.08, -.28, .25),
    arm('Left', -1.42, .52, .56, .56, .24), arm('Right', .34, .36, .40, -.24, -.20)) },
  // Long diagonal from the planted toes to the eyes. Leave the
  // trailing leg out for a beat so the tuck has somewhere to come from.
  { p: .41, pose: pose(lean(.55, .52, .16, .15, -.42, -.06),
    leg('Left', .08, .88, .48, .18, .32), leg('Right', -1.92, 2.06, -.29, .38),
    arm('Left', -.96, .72, .18, .66, .26), arm('Right', .48, .63, .69, -.12, -.26)) },
  { p: .54, pose: pose(lean(.56, .64, .19, .30, -.46, -.26),
    leg('Left', -1.12, 2.09, .14, .20), leg('Right', -2.02, 2.27, -.38, .30),
    arm('Left', -.54, .84, .12, .68), arm('Right', .18, .69, .76, .10, -.14)) },
  // He looks down the nose as the board comes forward. The left arm
  // pushes behind, the right wrist rolls through and the chest opens.
  { p: BOARD_CLAMBER_MOMENTS.over, pose: pose(lean(.47, .57, .11, .32, -.43, -.34),
    leg('Left', -1.74, 2.36, -.22, .13), leg('Right', -1.92, 2.18, -.28, .18),
    arm('Left', -.07, .92, .08, .60, -.08), arm('Right', -.32, .50, .61, .24, .22)) },
  { p: .78, pose: pose(lean(.24, .25, -.24, .10, -.25, -.04),
    leg('Left', -1.58, 2.20, .06, .10), leg('Right', -1.22, 1.44, -.16, .18),
    arm('Left', .69, .84, .30, .34, -.32), arm('Right', -.88, .32, .24, .38, .24)) },
  { p: .90, pose: pose(lean(.11, -.06, -.31, .04, -.19, .23),
    leg('Left', -1.20, 1.76, -.25), leg('Right', -.82, 1.20, -.21, .14),
    arm('Left', .79, .98, .65, -.08, -.37), arm('Right', -.97, .57, .54, .16, .10)) },
  { p: 1, pose: pose(lean(.24, -.10, -.14, .17, -.27, .18),
    leg('Left', -1.24, 1.72, -.34), leg('Right', -1.05, 1.52, -.32),
    arm('Left', .42, .84, .75, -.16), arm('Right', -.52, .69, .58, -.04)) },
];

// High catch. Lead with the fingertips, swing under a long arm, gather
// tight against the wall. The board hangs low until the legs fire.
const GRAB: Beat[] = [
  { p: 0, pose: pose(lean(.15, -.04, -.08, .10, -.41, .22),
    leg('Left', -.86, 1.30, -.30), leg('Right', -.70, 1.12, -.26),
    arm('Left', -1.98, .41, .62, .22), arm('Right', -.36, .25, .52, -.14)) },
  { p: BOARD_LEDGE_GRAB_MOMENTS.off, pose: pose(lean(.08, .07, .12, -.04, -.53, .26),
    leg('Left', -.45, .99, -.14), leg('Right', -.75, 1.10, .02, .12),
    arm('Left', -2.76, .30, .26, .48, .18), arm('Right', -.20, .26, .32, -.25)) },
  { p: BOARD_LEDGE_GRAB_MOMENTS.catch, pose: pose(lean(-.04, .13, .19, -.12, -.37, .16),
    leg('Left', .24, .24, .58, .11, .30), leg('Right', -.26, 1.00, .32, .20, .22),
    arm('Left', -3.05, .17, .07, .56, .18), arm('Right', .36, .38, .45, -.27, -.14)) },
  { p: .26, pose: pose(lean(-.15, .20, .09, .01, -.32, .04),
    leg('Left', -1.16, 1.32, -.26, .06), leg('Right', -.13, .74, .39, .15),
    arm('Left', -3.04, .19, .11, .58, .09), arm('Right', .56, .44, .70, -.16, -.24)) },
  { p: BOARD_LEDGE_GRAB_MOMENTS.kick, pose: pose(lean(-.13, .13, -.15, .32, -.53, .22),
    leg('Left', -1.80, 2.12, -.46, .18), leg('Right', -1.49, 1.94, -.40, .23),
    arm('Left', -2.86, .29, .39, .52), arm('Right', .41, .44, .87, -.21, -.36)) },
  // Toe drive, right knee through, then pull the shoulder past the
  // planted glove. Chin clears the lip well before the hips do.
  { p: .52, pose: pose(lean(.16, .27, .20, .04, -.37, .13),
    leg('Left', -.48, .68, .35, .06, .32), leg('Right', -1.67, 2.01, -.34, .26),
    arm('Left', -2.06, .55, 1.22, .52, .28), arm('Right', .29, .67, .94, -.08, -.23)) },
  { p: BOARD_LEDGE_GRAB_MOMENTS.pull, pose: pose(lean(.32, .42, .36, .07, -.43, -.16),
    leg('Left', .10, .33, .56, .09, .40), leg('Right', -1.92, 2.14, -.28, .33),
    arm('Left', -1.19, .81, 1.61, .70, .31), arm('Right', .08, .74, .83, .17, -.14)) },
  { p: .72, pose: pose(lean(.54, .61, .27, .24, -.53, -.32),
    leg('Left', -.66, 1.73, .28, .22), leg('Right', -2.02, 2.30, -.34, .26),
    arm('Left', -.70, .90, .64, .66, .16), arm('Right', -.35, .57, .70, .32, .17)) },
  { p: BOARD_LEDGE_GRAB_MOMENTS.over, pose: pose(lean(.47, .55, -.02, .32, -.42, -.34),
    leg('Left', -1.82, 2.40, -.14, .16), leg('Right', -1.76, 2.02, -.24, .20),
    arm('Left', .11, 1.06, .12, .58, -.16), arm('Right', -.86, .34, .32, .41, .27)) },
  // A bigger throw of the free arm than on the low vault. As the deck
  // levels, the leading leg opens first and the rear foot tucks in.
  { p: .92, pose: pose(lean(.12, .11, -.29, .04, -.21, .15),
    leg('Left', -1.46, 2.07, -.10), leg('Right', -.89, 1.24, -.16, .16),
    arm('Left', .86, 1.18, .46, .14, -.46), arm('Right', -1.04, .55, .37, .08, .18)) },
  { p: 1, pose: pose(lean(.28, -.14, -.20, .23, -.34, .23),
    leg('Left', -1.29, 1.78, -.33), leg('Right', -1.10, 1.56, -.32),
    arm('Left', .42, 1.00, .82, -.24), arm('Right', -.43, .79, .66, -.16)) },
];

const TAGS = ['player', 'board', 'ledge', 'skate', 'squash-stretch'];
const SHARED = {
  rootMotion: 'none: gameplay carries him up the face and over the lip and places his pelvis',
  contactPolicy: 'the left hand to the ledge, the feet to the face (the grab), the deck in the right hand: solved after segment lengths',
};

export function buildBoardClamberClip(rigId: string): AnimationClip {
  const M = BOARD_CLAMBER_MOMENTS;
  return buildBeatClip(BOARD_CLAMBER_CLIP_ID, 'Board Clamber', rigId, BOARD_CLAMBER_SECONDS, CLAMBER,
    [['off', M.off], ['plant', M.plant], ['over', M.over], ['put', 1]], [...TAGS, 'clamber'], {
      motionDesign: 'over the deck / the sink, one hand to the deck and one out for the top / the plant, long off one leg, the far knee through / up onto the arm / over it on a straight arm, knees under his chest / the arm pushes and trails, legs opening / folded over the deck again',
      ...SHARED });
}

export function buildBoardLedgeGrabClip(rigId: string): AnimationClip {
  const M = BOARD_LEDGE_GRAB_MOMENTS;
  return buildBeatClip(BOARD_LEDGE_GRAB_CLIP_ID, 'Board Ledge Grab', rigId, BOARD_LEDGE_GRAB_SECONDS, GRAB,
    [['off', M.off], ['catch', M.catch], ['kick', M.kick], ['pull', M.pull], ['over', M.over], ['put', 1]], [...TAGS, 'ledge-grab'], {
      motionDesign: 'in the air over the deck, one arm up / the deck in his hand / the catch at full length, legs trailing / the legs swing in / gathered on the face off a long arm / the drive up it off one leg / chest at the lip, the pull becoming a press / over it on a straight arm / the arm pushes and trails / folded over the deck again',
      ...SHARED });
}

/**
 * How much of the segment squash and stretch he is in through each (phase, amount): -1 the full
 * squash, +1 the full stretch. The clips' own length tracks are keyed to these (elasticity.ts).
 * The clamber: the sink on the deck, fullest as he steps off it; all but his own length again as the
 * foot he stepped onto is loaded (his pelvis is lowest then, and a leg keyed short there would be
 * a straight one: its knee is what gives); long going up off it onto his arm; folded over the hand;
 * opening down for the deck, and his own length again as it is under his feet. The grab: at his full
 * length at the catch (it is his whole weight on one arm), squashed against the face, long again up
 * it, and over as the clamber is. Each ends as it began, at his own length: gameplay keys the
 * landing's give and rebound on the deck after it itself, from there.
 */
export const BOARD_CLAMBER_ELASTIC_BEATS: readonly (readonly [number, number])[] = [
  [0, 0], [BOARD_CLAMBER_MOMENTS.off, -.92], [BOARD_CLAMBER_MOMENTS.plant, -.10], [.415, 1],
  [.59, -.84], [BOARD_CLAMBER_MOMENTS.over, -.72], [.85, .8], [1, 0],
];
export const BOARD_LEDGE_GRAB_ELASTIC_BEATS: readonly (readonly [number, number])[] = [
  [0, 0], [BOARD_LEDGE_GRAB_MOMENTS.off, .24], [BOARD_LEDGE_GRAB_MOMENTS.catch, 1], [.24, .75], [BOARD_LEDGE_GRAB_MOMENTS.kick, -1],
  [.54, 1], [BOARD_LEDGE_GRAB_MOMENTS.pull, .7], [.775, -.85], [BOARD_LEDGE_GRAB_MOMENTS.over, -.63], [.93, .83], [1, 0],
];

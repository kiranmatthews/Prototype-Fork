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
 * The moments gameplay shares with each clip, as progress through it (0..1). `off`: his feet leave
 * the deck and it is in his hand. `plant` / `catch`: his hand is on the ledge and takes his weight.
 * `kick`: (the grab) gathered against the face, his feet on it. `pull`: his chest is at the lip.
 * `over`: his hips are over the lip, on his arm. At 1 the deck is back under his folded legs.
 */
export const BOARD_CLAMBER_MOMENTS = { off: 0.12, plant: 0.27, over: 0.64 } as const;
export const BOARD_LEDGE_GRAB_MOMENTS = { off: 0.07, catch: 0.17, kick: 0.38, pull: 0.62, over: 0.82 } as const;

/**
 * The trunk as these turn it: the whole of him tipped forward (`pitch`), onto his left side over
 * the planted hand (`side`) and turned a little toward it (`turn`); his back and chest follow, and
 * his head is carried level (`level` rolls it back the other way), eyes on where he is going.
 */
const leaned = (pitch: number, side: number, turn: number, spine: number, chest: number, neck: number, head: number, level: number): Pose => ({
  root: [pitch, turn, -side], hips: [0, 0, 0], spine: [spine, turn * 0.2, -side * 0.12], chest: [chest, turn * 0.25, -side * 0.08],
  neck: [neck, 0, level * 0.4], head: [head, -turn * 0.4, level * 0.6], tail: [-(spine + chest) * 0.6, 0, side * 0.3],
});

/** Square to his way over the deck, knees bent: what both begin from and end in (the skate pose has him either side of it). */
const ON_DECK = pose(leaned(.20, 0, 0, .10, .05, -.08, -.10, 0),
  leg('Left', -.78, 1.18, -.30), leg('Right', -.62, 1.02, -.26),
  arm('Left', -.30, .34, .70), arm('Right', .12, .36, .62));
/** ...and the last of it: folded over the deck that has come back under him, arms wide for it. */
const OVER_DECK = pose(leaned(.26, 0, 0, .14, .06, -.12, -.12, 0),
  leg('Left', -1.22, 1.72, -.34), leg('Right', -1.06, 1.56, -.30),
  arm('Left', .24, .62, .58, .10), arm('Right', -.20, .56, .52));

/**
 * The clamber. Nothing is done by both sides at once: the left hand goes out while the right goes
 * down for the deck; the right knee leads the left over the lip; the hand that pushed trails as
 * the chest comes up; and his arms are still opening as his feet find the deck.
 */
const CLAMBER: Beat[] = [
  { p: 0, pose: ON_DECK },
  // THE SINK: down over the deck, the right hand to its edge by his shin, the left already going out for the top.
  { p: BOARD_CLAMBER_MOMENTS.off, pose: pose(leaned(.36, .06, .04, .20, .10, -.20, -.22, .04),
    leg('Left', -1.02, 1.62, -.44), leg('Right', -.94, 1.52, -.40),
    arm('Left', -1.02, .34, .52, .20), arm('Right', -.34, .22, .22, -.10)) },
  // THE PLANT: the hand is on the top and he is going up off his left leg, long; the right knee comes up and through,
  // and the deck comes up in his right hand.
  { p: BOARD_CLAMBER_MOMENTS.plant, pose: pose(leaned(.42, .30, .10, .08, .03, -.18, -.20, .24),
    leg('Left', .04, .14, .48, 0, .30), leg('Right', -1.42, 1.96, -.24, .16),
    arm('Left', -1.30, .46, .30, .50), arm('Right', .06, .34, .46)) },
  // Up onto the arm: his shoulder is over the hand and his hips are coming up beside it; the right knee is over the
  // lip and the left leg is drawn up after it, folding.
  { p: .46, pose: pose(leaned(.46, .52, .14, .14, .06, -.22, -.24, .42),
    leg('Left', -.92, 1.86, .06, .14), leg('Right', -1.78, 2.14, -.30, .34),
    arm('Left', -.78, .70, .16, .62), arm('Right', .16, .52, .50)) },
  // OVER IT: on a straight arm, hips over the lip and both knees under his chest; the deck is level at his hip.
  { p: BOARD_CLAMBER_MOMENTS.over, pose: pose(leaned(.44, .58, .16, .16, .06, -.22, -.22, .48),
    leg('Left', -1.72, 2.30, -.30, .06), leg('Right', -1.88, 2.20, -.26, .26),
    arm('Left', -.30, .86, .08, .60), arm('Right', .10, .58, .44)) },
  // The arm gives and pushes him on: he comes upright off it and the hand trails; his legs open down for the deck,
  // which the right hand is putting under them.
  { p: .84, pose: pose(leaned(.32, .22, .06, .12, .05, -.16, -.16, .18),
    leg('Left', -1.42, 1.80, -.20), leg('Right', -1.30, 1.62, -.12, .10),
    arm('Left', .34, .58, .26, .34), arm('Right', -.42, .40, .36)) },
  { p: 1, pose: OVER_DECK },
];

/**
 * The ledge grab. He arrives long, is gathered against the face by his own way, and leaves it
 * long again: the catching arm leads everything, his legs swing in after it, the kick comes off
 * one foot and then the other, and his chest is over the lip before his knees are.
 */
const GRAB: Beat[] = [
  // In the air over the deck, the left arm already thrown up for the lip.
  { p: 0, pose: pose(leaned(.12, 0, 0, .06, .02, -.14, -.20, 0),
    leg('Left', -.86, 1.30, -.30), leg('Right', -.70, 1.12, -.26),
    arm('Left', -2.10, .30, .50, .20), arm('Right', -.16, .32, .40)) },
  // The deck is in his right hand and his feet are off it.
  { p: BOARD_LEDGE_GRAB_MOMENTS.off, pose: pose(leaned(.06, .04, .02, .00, -.02, -.18, -.26, .02),
    leg('Left', -.52, .96, -.10), leg('Right', -.40, .84, -.06),
    arm('Left', -2.72, .22, .24, .36), arm('Right', -.10, .36, .52)) },
  // THE CATCH: his fingers are over the lip and he is at his full length under it; his legs are still going the way
  // he came, trailing, one knee bent.
  { p: BOARD_LEDGE_GRAB_MOMENTS.catch, pose: pose(leaned(-.04, .10, .04, -.08, -.06, -.24, -.40, .08),
    leg('Left', .16, .26, .50, 0, .24), leg('Right', -.20, .62, .40),
    arm('Left', -3.06, .16, .06, .50), arm('Right', .10, .40, .66)) },
  // His weight comes onto the arm and his legs swing in under him to the face: the left foot first.
  { p: .27, pose: pose(leaned(-.10, .14, .06, -.02, .00, -.22, -.36, .12),
    leg('Left', -1.02, 1.30, -.20), leg('Right', -.50, .86, .16),
    arm('Left', -3.02, .18, .16, .52), arm('Right', .14, .44, .70)) },
  // GATHERED against the face: both feet on it, knees up under him, hanging off a long arm. He is looking up at the lip.
  { p: BOARD_LEDGE_GRAB_MOMENTS.kick, pose: pose(leaned(-.14, .18, .08, .10, .06, -.26, -.38, .16),
    leg('Left', -1.64, 2.02, -.40), leg('Right', -1.36, 1.80, -.34),
    arm('Left', -2.92, .22, .28, .50), arm('Right', .18, .48, .74)) },
  // THE DRIVE: the left leg opens and throws him up the face, the right knee is coming up for the top, and the arm
  // bends hard as his chest comes up to his hand.
  { p: .50, pose: pose(leaned(.10, .26, .10, .04, .00, -.22, -.30, .22),
    leg('Left', -.64, .78, .30, 0, .26), leg('Right', -1.52, 1.96, -.28, .12),
    arm('Left', -2.20, .44, 1.10, .44), arm('Right', .20, .52, .80)) },
  // His chest is at the lip, his elbow high over his hand: the pull is turning into a press. The left leg is long
  // under him off its toes.
  { p: BOARD_LEDGE_GRAB_MOMENTS.pull, pose: pose(leaned(.34, .36, .12, .12, .04, -.22, -.26, .30),
    leg('Left', -.10, .22, .56, 0, .36), leg('Right', -1.74, 2.10, -.30, .22),
    arm('Left', -1.26, .62, 1.62, .66), arm('Right', .18, .56, .70)) },
  // OVER IT: on a straight arm, hips over the lip, both knees drawn up under his chest; the deck is level at his hip.
  { p: BOARD_LEDGE_GRAB_MOMENTS.over, pose: pose(leaned(.46, .56, .16, .16, .06, -.22, -.22, .46),
    leg('Left', -1.70, 2.28, -.30, .06), leg('Right', -1.88, 2.20, -.26, .26),
    arm('Left', -.30, .86, .10, .60), arm('Right', .10, .58, .44)) },
  // The arm pushes him on and trails; his legs open down for the deck going under them.
  { p: .92, pose: pose(leaned(.32, .22, .06, .12, .05, -.16, -.16, .18),
    leg('Left', -1.42, 1.80, -.20), leg('Right', -1.30, 1.62, -.12, .10),
    arm('Left', .34, .58, .26, .34), arm('Right', -.42, .40, .36)) },
  { p: 1, pose: OVER_DECK },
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
  [0, 0], [BOARD_CLAMBER_MOMENTS.off, -.8], [BOARD_CLAMBER_MOMENTS.plant, -.25], [.44, .9], [BOARD_CLAMBER_MOMENTS.over, -.55],
  [.84, .7], [1, 0],
];
export const BOARD_LEDGE_GRAB_ELASTIC_BEATS: readonly (readonly [number, number])[] = [
  [0, 0], [BOARD_LEDGE_GRAB_MOMENTS.off, .3], [BOARD_LEDGE_GRAB_MOMENTS.catch, 1], [.27, .35], [BOARD_LEDGE_GRAB_MOMENTS.kick, -1],
  [.50, .85], [BOARD_LEDGE_GRAB_MOMENTS.pull, .4], [BOARD_LEDGE_GRAB_MOMENTS.over, -.55], [.92, .7], [1, 0],
];

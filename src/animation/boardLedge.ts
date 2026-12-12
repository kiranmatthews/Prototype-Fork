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
export const BOARD_CLAMBER_SECONDS = .84;
export const BOARD_LEDGE_GRAB_SECONDS = 1.26;

/** The preview ledges rise 1 m and 2.25 m respectively. The high catch
 * starts airborne, so the skater joins it at the off marker. */
export function boardClimbSeconds(kind: 'clamber' | 'grab', rise: number): number {
  return kind === 'clamber' ? BOARD_CLAMBER_SECONDS + .18 * (rise - 1)
    : BOARD_LEDGE_GRAB_SECONDS + .16 * (rise - 2.25);
}

/**
 * The moments gameplay shares with each clip, as progress through it (0..1). `off`: he starts the scoop
 * from under his feet. `plant` / `catch`: his hand is on the ledge and takes his weight.
 * `kick`: (the grab) gathered against the face, his feet on it. `pull`: his chest is at the lip.
 * `over`: his hips are over the lip, on his arm. During hang he sinks below the catch. At float his hips crest. At 1 the deck is back under his folded legs.
 */
export const BOARD_CLAMBER_MOMENTS = { off: 0.12, plant: 0.27, over: 0.64, float: .835 } as const;
export const BOARD_LEDGE_GRAB_MOMENTS = { off: 0.07, catch: 0.17, hang: .29, kick: 0.38, pull: 0.62, over: 0.82, float: .91 } as const;

/** The belt leads the turn. Counter it in the ribs, then let the head
 * pick a separate target. Keep the curve in the actual spine so it reads
 * when the ride takes control of the root in and out of the move. */
function line(pitch: number, curl: number, bank: number, twist: number, chin: number, gaze: number): Pose {
  return {
    root: [pitch, twist * .23, -bank * .42],
    hips: [0, -twist * .74, bank * .13],
    spine: [curl * .56, twist * .63, -bank * .46],
    chest: [curl * .44, twist * .52, -bank * .41],
    neck: [chin * .34, gaze * .4, bank * .39],
    head: [chin * .66, gaze * .6 - twist * .45, bank * .42 - gaze * .22],
    tail: [-curl * .65, -twist * .55, bank * .42],
  };
}

type Leg = [hip: number, knee: number, ankle: number, out?: number, toe?: number];
type Arm = [swing: number, out: number, elbow: number, wrist: number, twist?: number];
function beat(p: number, trunk: Pose, left: Leg, right: Leg, brace: Arm, carry: Arm): Beat {
  return { p, pose: pose(trunk, leg('Left', ...left), leg('Right', ...right), arm('Left', ...brace), arm('Right', ...carry)) };
}

const C = BOARD_CLAMBER_MOMENTS, G = BOARD_LEDGE_GRAB_MOMENTS;
const CLAMBER: Beat[] = [
  // Sink over the front truck. The eyes leave the deck first. Wind the
  // left arm back before throwing the hand forward to slap the top.
  beat(0, line(.13, .14, -.08, -.16, -.19, .22),
    [-.72, 1.08, -.24], [-.59, .98, -.28], [.26, .72, .77, -.21], [-.14, .37, .58, .12]),
  beat(.08, line(.25, .43, -.27, -.38, -.33, -.23),
    [-1.09, 1.61, -.30, .19], [-1.06, 1.53, -.34], [.58, .93, .99, -.37, -.27], [-.44, .19, .34, -.12]),
  beat(C.off, line(.36, .61, -.29, -.41, -.61, .07),
    [-1.12, 1.64, -.37, .24], [-1.28, 1.88, -.48], [.21, .81, 1.20, -.31], [-.62, .15, .11, -.24, -.12]),
  beat(.20, line(.42, .52, -.08, -.14, -.68, .32),
    [-.37, .61, .08, .17], [-1.68, 2.12, -.44, .22], [-1.42, .63, .61, .43, .22], [-.33, .23, .12, -.33, -.32]),
  // Heel down, shoulder gives. Open through the sternum as the right
  // knee cuts past the wrist. Leave the long leg behind for a full beat.
  beat(C.plant, line(.47, .35, .19, .03, -.47, .24),
    [-.13, .48, .24, .09, .28], [-1.79, 2.30, -.39, .32], [-1.57, .72, .43, .82, .32], [.26, .32, .42, -.28, -.35]),
  beat(.325, line(.48, .47, .28, .28, -.51, .04),
    [.05, .38, .42, .1, .4], [-1.94, 2.25, -.32, .38], [-1.07, .91, 1.02, .96, .37], [.58, .54, .73, -.14, -.27]),
  beat(.445, line(.48, .25, .44, .04, -.32, -.08),
    [.19, .45, .02, .24, .36], [-2.08, 1.87, -.15, .43], [-.56, .88, .24, 1, .16], [.74, .71, .93, .06, -.23]),
  // The heel folds up behind him, then passes under the other knee.
  // Tuck the chin to see the board as he threads it through.
  beat(.54, line(.51, .38, .46, .06, -.23, -.46),
    [-.84, 1.94, -.41, .28, .13], [-2.15, 2.16, -.19, .37], [-.21, .81, .11, 1, -.07], [.37, .78, 1.09, .18, -.15]),
  beat(C.over, line(.48, .58, .36, -.08, -.43, -.49),
    [-1.88, 2.51, .12, .27], [-2.11, 2.26, -.37, .16], [.12, .77, .08, .91, -.25], [-.47, .55, .89, .42, .16]),
  beat(.72, line(.29, .53, .06, -.25, -.5, -.26),
    [-1.97, 2.43, -.21, .1], [-1.59, 1.63, -.29, .25], [.75, 1.04, .33, .61, -.34], [-1.02, .28, .27, .5, .42]),
  // Flick the wrist down. Left arm sails high, the chest unfolds and
  // the leading foot stamps for the nose ahead of the other foot.
  beat(C.float, line(.15, .25, -.16, -.38, -.04, .49),
    [-1.39, 2.01, -.07, .14], [-.73, .84, -.02, .21], [1.06, 1.35, .44, -.23, -.52], [-1.2, .52, .21, .17, .34]),
  beat(.93, line(.08, .06, -.14, -.21, .02, .61),
    [-.81, 1.23, -.18], [-.58, .86, -.13], [.52, 1.47, .84, -.4, -.39], [-.64, .91, .69, -.26, .18]),
  beat(1, line(.17, .21, -.09, -.11, -.11, .66),
    [-1.09, 1.55, -.31], [-.96, 1.38, -.3], [.06, 1.06, .93, -.33], [-.28, .9, .76, -.16]),
];

const GRAB: Beat[] = [
  // Lead with the fingertips, the board still under him. The shoulder
  // catches up only as the toes fall away and the wrist takes his weight.
  beat(0, line(.22, .3, -.24, -.3, -.58, .31),
    [-1.04, 1.52, -.42], [-1.24, 1.84, -.37], [-1.58, .84, .87, -.13], [-.82, .21, .29, -.38]),
  beat(G.off, line(.16, .17, -.09, -.08, -.36, .26),
    [-.62, 1.16, -.11], [-1.08, 1.45, -.3, .15], [-2.46, .54, .38, .24, .16], [-.55, .19, .14, -.26, -.22]),
  beat(.125, line(.03, .08, .07, .13, -.25, .19),
    [-.08, .74, .46, .09, .2], [-.54, 1.23, .04, .2], [-2.98, .32, .06, .58, .3], [-.03, .24, .19, -.3, -.23]),
  beat(G.catch, line(-.03, .13, .1, -.15, -.19, .11),
    [.24, .58, .63, .12, .41], [-.16, 1.12, .41, .2, .28], [-3.08, .16, .14, .91, .36], [.38, .45, .44, -.33, -.36]),
  // Pendulum. The first boot swings up, the second stays loose below
  // him. Let the deck swing past the hip before he gathers to drive.
  beat(.222, line(-.12, .21, .08, -.22, .07, .03),
    [-.34, .62, .21, .07], [.21, .42, .61, .16, .38], [-3.1, .12, .04, .88, .23], [.73, .45, .76, -.16, -.28]),
  beat(G.hang, line(-.18, .23, -.05, -.16, .16, -.23),
    [-1.58, 1.65, -.42, .08], [-.56, .64, .13, .13], [-3, .14, .09, .81, .15], [.33, .32, .69, -.09, -.23]),
  beat(.347, line(-.12, .39, -.16, -.21, -.2, -.04),
    [-1.83, 2.16, -.38, .2], [-1.66, 1.86, -.28, .24], [-2.94, .23, .33, .83], [.04, .41, .76, .16, -.34]),
  beat(G.kick, line(-.02, .45, -.16, -.12, -.49, .22),
    [-1.95, 2.23, -.54, .24], [-1.84, 2.09, -.48, .34], [-2.69, .41, .59, .91], [.12, .56, .97, .24, -.34]),
  // Drive through the lower boot. Two efforts, separated by the instant
  // the shoulder rolls over the wrist and the pull becomes a press.
  beat(.46, line(.08, .03, .1, .17, -.42, .21),
    [-1.08, 1.37, -.14, .09, .31], [-1.85, 2.17, -.37, .31], [-2.38, .61, .98, .85, .12], [.55, .62, 1.14, .06, -.22]),
  beat(.555, line(.19, .01, .18, .21, -.22, .09),
    [-.12, .41, .42, .12, .41], [-1.67, 1.95, -.22, .34], [-1.79, .83, 1.63, .74, .28], [.72, .74, 1.21, -.14, -.33]),
  beat(G.pull, line(.31, .25, .29, .45, -.31, -.22),
    [.16, .21, .71, .2, .46], [-2.03, 2.06, -.41, .38], [-1.06, .97, 1.82, .97, .43], [.42, .77, 1.13, -.03, -.16]),
  beat(.665, line(.43, .53, .34, .41, -.42, -.4),
    [.07, .74, .18, .22, .36], [-2.17, 2.35, -.29, .4], [-.76, 1.12, 1.49, 1.05, .29], [.06, .75, 1.28, .17, -.13]),
  beat(.747, line(.47, .39, .34, .14, -.43, -.28),
    [-.89, 2.04, -.32, .29], [-2.16, 2.27, -.23, .34], [-.43, .91, .51, 1.04, .08], [-.42, .62, 1.05, .35, .12]),
  // Push clear and tuck. The board leads the turn back to skating,
  // chased by the front foot, then the back foot and finally the chest.
  beat(G.over, line(.41, .53, .24, -.14, -.38, -.44),
    [-2.07, 2.55, -.13, .2], [-1.91, 2.04, -.28, .24], [.17, .85, .11, .91, -.28], [-.94, .34, .38, .49, .32]),
  beat(.87, line(.22, .39, -.16, -.38, -.45, -.15),
    [-1.89, 2.51, -.11, .21], [-1.27, 1.35, -.24, .3], [.83, 1.17, .17, .56, -.46], [-1.28, .34, .14, .4, .41]),
  beat(G.float, line(.13, .18, -.19, -.45, -.01, .46),
    [-1.28, 1.82, -.07, .12], [-.65, .82, -.06, .23], [1.04, 1.52, .5, -.14, -.57], [-.99, .73, .41, -.03, .24]),
  beat(.965, line(.06, .03, -.13, -.27, .05, .63),
    [-.75, 1.04, -.16], [-.52, .85, -.23], [.47, 1.53, .78, -.45, -.42], [-.4, 1.08, .64, -.24, .08]),
  beat(1, line(.18, .25, -.12, -.11, -.12, .68),
    [-1.12, 1.61, -.28], [-1.03, 1.44, -.32], [.16, 1.21, .97, -.38], [-.18, 1, .79, -.25]),
];

const TAGS = ['player', 'board', 'ledge', 'skate', 'squash-stretch'];
const SHARED = {
  rootMotion: 'none: gameplay carries him up the face and over the lip and places his pelvis',
  contactPolicy: 'the left hand to the ledge, the feet to the face (the grab), the deck in the right hand: solved after segment lengths',
};

export function buildBoardClamberClip(rigId: string): AnimationClip {
  const M = BOARD_CLAMBER_MOMENTS;
  return buildBeatClip(BOARD_CLAMBER_CLIP_ID, 'Board Clamber', rigId, BOARD_CLAMBER_SECONDS, CLAMBER,
    [['off', M.off], ['plant', M.plant], ['over', M.over], ['float', M.float], ['put', 1]], [...TAGS, 'clamber'], {
      motionDesign: 'dip over the truck / slap the top / scissor off the planted boot / fold over the wrist / cast under the leading foot / open and drop',
      ...SHARED });
}

export function buildBoardLedgeGrabClip(rigId: string): AnimationClip {
  const M = BOARD_LEDGE_GRAB_MOMENTS;
  return buildBeatClip(BOARD_LEDGE_GRAB_CLIP_ID, 'Board Ledge Grab', rigId, BOARD_LEDGE_GRAB_SECONDS, GRAB,
    [['off', M.off], ['catch', M.catch], ['hang', M.hang], ['kick', M.kick], ['pull', M.pull], ['over', M.over], ['float', M.float], ['put', 1]], [...TAGS, 'ledge-grab'], {
      motionDesign: 'snatch the lip / swing under the shoulder / walk both boots onto the face / kick and pull / roll over the wrist / press clear / throw the board through / fall into stance',
      ...SHARED });
}

/**
 * How much of the segment squash and stretch he is in through each (phase, amount): -1 the full
 * squash, +1 the full stretch. The clips' own length tracks are keyed to these (elasticity.ts).
 * Give the bracing leg its length at the plant. The catch stretches
 * after contact, then coils against the wall. Both drop into the ride
 * at neutral length, ready for the landing's own compression.
 */
export const BOARD_CLAMBER_ELASTIC_BEATS: readonly (readonly [number, number])[] = [
  [0, 0], [C.off, -.93], [C.plant, -.08], [.31, -.14], [.44, 1],
  [.51, .64], [C.over, -.92], [.72, -.38], [.87, .92], [.94, .65], [1, 0],
];
export const BOARD_LEDGE_GRAB_ELASTIC_BEATS: readonly (readonly [number, number])[] = [
  [0, 0], [G.off, -.18], [G.catch, .69], [.235, 1], [G.hang, .67], [G.kick, -.9],
  [.51, 1], [.57, .72], [.66, -.63], [.744, .79], [G.over, -.78], [.935, .95], [1, 0],
];

// The arms have their own tension. Don't shorten the reach to the rail
// or the lip just because the torso is coiling up underneath the hand.
export const CLAMBER_REACH = [
  [0, 0], [.1, .24], [.235, 1], [.32, .71], [.445, .96], [.525, .38],
  [.62, .95], [.73, .59], [.83, .88], [.94, -.27], [1, 0],
] as const;
export const GRAB_REACH = [
  [0, 0], [.115, .63], [.19, .95], [.29, 1], [.38, .58], [.52, .8], [.645, -.08],
  [.725, .51], [.808, 1], [.91, .76], [.975, -.19], [1, 0],
] as const;

import type { AnimationClip } from './types';
import { arm, buildBeatClip, leg, pose, trunk, type Beat, type Pose } from './vertRunUp';

// A bar that lies across his way is gone over: one hand to it, both legs swung over beside that
// hand, and on (the player's rail clamber, RAIL_VAULT in src/player.ts). On the board he does the
// same with the deck taken up in his other hand, and comes down on it. Gameplay keeps the clock,
// sets his pace across the bar to it and places his pelvis; this is the POSE, scrubbed by that
// clock, and his planted hand and feet are solved onto the bar and the ground afterwards.
export const RAIL_VAULT_CLIP_ID = 'player.rail-vault';

/**
 * The vault's time budget (s). It is a move with weight in it: he GATHERS onto his take-off foot
 * as his hand goes out for the bar, goes UP onto that hand and over, comes DOWN off it, and on
 * LANDing his leg gives under him, brings him back up past his height and settles into his stride.
 * The gather and the landing are the long ends of it: that is where the weight is seen.
 */
export const RAIL_VAULT_PHASES = { gather: 0.18, up: 0.22, down: 0.20, land: 0.32 } as const;
export const RAIL_VAULT_SECONDS = RAIL_VAULT_PHASES.gather + RAIL_VAULT_PHASES.up + RAIL_VAULT_PHASES.down + RAIL_VAULT_PHASES.land;
/** When he is over the bar, and when his landing foot comes down (s into it). */
export const RAIL_VAULT_OVER_AT = RAIL_VAULT_PHASES.gather + RAIL_VAULT_PHASES.up;
export const RAIL_VAULT_DOWN_AT = RAIL_VAULT_OVER_AT + RAIL_VAULT_PHASES.down;
/**
 * The moments inside it that gameplay's drawing shares with the clip (s into it): the low point of
 * the gather, the take-off foot leaving the ground, the low point of the landing and the top of
 * the rebound out of it.
 */
export const RAIL_VAULT_MOMENTS = {
  gatherLow: RAIL_VAULT_PHASES.gather * 0.78, off: RAIL_VAULT_PHASES.gather + 0.02,
  landLow: RAIL_VAULT_DOWN_AT + RAIL_VAULT_PHASES.land * 0.31, rebound: RAIL_VAULT_DOWN_AT + RAIL_VAULT_PHASES.land * 0.69,
} as const;
/**
 * On the board it is the same vault with the deck in his hand. He sinks on the deck, and from `off` his
 * feet are off it: his take-off foot is on the ground beside it and the deck is coming up in his hand.
 * It is back under them once the whole of it is past the bar (gameplay's to say when), and `down` after
 * that he is down on it; the give, the rebound and the settle follow as on foot (`give`, `rebound`,
 * `settle`: seconds after he is down).
 */
export const RAIL_VAULT_BOARD = { off: RAIL_VAULT_PHASES.gather * 0.44, down: 0.14, give: 0.1, rebound: 0.22, settle: 0.32 } as const;
const at = (seconds: number) => seconds / RAIL_VAULT_SECONDS;
/** The beats between those moments (s into it). */
const BEAT = {
  footDown: RAIL_VAULT_PHASES.gather * 0.39,
  long: RAIL_VAULT_PHASES.gather + RAIL_VAULT_PHASES.up * 0.18,
  onSide: RAIL_VAULT_PHASES.gather + RAIL_VAULT_PHASES.up * 0.59,
  past: RAIL_VAULT_OVER_AT + RAIL_VAULT_PHASES.down * 0.4,
  reach: RAIL_VAULT_OVER_AT + RAIL_VAULT_PHASES.down * 0.75,
  settle: RAIL_VAULT_DOWN_AT + RAIL_VAULT_PHASES.land * 0.86,
};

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

const STRIDE = pose(trunk(.20, .10, .06, -.06, -.10),
  leg('Left', -1.05, 1.25, -.25), leg('Right', .30, .55, .20),
  arm('Left', .55, .16, .95), arm('Right', -.42, .20, 1.30));

/**
 * A side vault. The left hand is the one on the bar: he goes over it on his left side, his weight
 * on that arm, with both legs swung out level on his right and passing over the bar beside the
 * hand. Nothing is done by both sides at once, and nothing arrives together: the hand leads the
 * chest, the right leg leads the left, the free arm is thrown through and then trails the turn of
 * his body (it is carried up and round by it, and comes down behind him), the head follows the
 * chest down into the landing, and the arms are still swinging through as he comes back up.
 */
const BEATS: Beat[] = [
  // A stride of the run, left knee up.
  { p: 0, pose: STRIDE },
  // The left foot is down ahead of him and taking his weight. The left hand is already going out; the right swings back to throw.
  { p: at(BEAT.footDown), pose: pose(tipped(.30, .08, .02, .14, .08, -.14, -.16, .05),
    leg('Left', -.62, .70, -.10), leg('Right', .20, 1.10, .30),
    arm('Left', -.70, .30, .50, .20), arm('Right', .40, .26, .70)) },
  // THE GATHER, its low point: folded over the bent left leg, the right knee coming through, the right arm back as far as it goes.
  { p: at(RAIL_VAULT_MOMENTS.gatherLow), pose: pose(tipped(.50, .16, .04, .26, .13, -.26, -.26, .10),
    leg('Left', -.86, 1.30, -.34), leg('Right', -.70, 1.60, -.10, .10),
    arm('Left', -1.05, .40, .32, .30), arm('Right', .62, .30, .50)) },
  // OFF THE FOOT: the left leg is long under and behind him (it stays over its own foot as he tips: that is the leg he
  // leaves the ground from) and all of him lengthens; the hand is on the bar; the right knee is up and folded, its foot
  // still behind the bar, and the right arm is thrown through low.
  { p: at(BEAT.long), pose: pose(tipped(.42, .50, .12, .06, .02, -.18, -.20, .40),
    leg('Left', 0, .10, .50, .45, .30), leg('Right', -1.45, 2.05, -.20, .30),
    arm('Left', -.60, .70, .14, .60), arm('Right', -.30, .20, .40)) },
  // Going up onto the hand and onto his side: the right leg opens out level on his right, and its foot goes over the
  // bar; the left trails, folding. The thrown arm is left behind by the turn of his body and stands out from it.
  { p: at(BEAT.onSide), pose: pose(tipped(.42, .86, .18, .14, .06, -.22, -.24, .68),
    leg('Left', -.35, 1.60, .10, .30, .16), leg('Right', -1.65, 1.90, -.22, 1.15),
    arm('Left', -.38, .92, .10, .66), arm('Right', .15, .70, .30)) },
  // OVER IT: on his side on a straight left arm, the right leg out level and ahead, the left drawn up under it and
  // going over in its turn; the right arm is high over him.
  { p: at(RAIL_VAULT_OVER_AT), pose: pose(tipped(.36, 1.02, .22, .12, .06, -.20, -.22, .84),
    leg('Left', -1.50, 2.40, -.40, -.45), leg('Right', -1.30, 1.00, -.24, .70),
    arm('Left', -.25, 1.00, .08, .60), arm('Right', .85, .75, .20)) },
  // Past it: the arm gives and pushes him on; the right leg starts down and the right arm starts to fall behind him.
  { p: at(BEAT.past), pose: pose(tipped(.38, .80, .18, .12, .06, -.20, -.22, .64),
    leg('Left', -1.85, 2.20, -.30, -.35), leg('Right', -1.25, .90, -.06, .30),
    arm('Left', .05, .75, .15, .50), arm('Right', .80, .50, .20)) },
  // Off the hand, which trails behind him; he is coming upright and the right leg is long, reaching for the ground under him.
  { p: at(BEAT.reach), pose: pose(tipped(.34, .30, .08, .10, .04, -.14, -.16, .22),
    leg('Left', -1.65, 2.05, -.16, -.25), leg('Right', -.95, .65, .16, 0),
    arm('Left', .40, .40, .25, .30), arm('Right', .65, .35, .30)) },
  // DOWN on the right foot, still tall and upright again; both arms are behind him and on their way down.
  { p: at(RAIL_VAULT_DOWN_AT), pose: pose(tipped(.30, .06, .03, .10, .04, -.10, -.12, .04),
    leg('Left', -1.40, 1.90, -.20, -.10), leg('Right', -.50, .25, .10, -.05),
    arm('Left', .20, .26, .35, .20), arm('Right', .40, .32, .40)) },
  // THE LANDING GIVES: he folds over the bent right leg, lower than the gather; the left arm swings through ahead of
  // him and the right stays behind, and his eyes stay on where he is going.
  { p: at(RAIL_VAULT_MOMENTS.landLow), pose: pose(tipped(.52, 0, 0, .26, .12, -.22, -.14, 0),
    leg('Left', -1.00, 1.70, -.10), leg('Right', -.90, 1.40, -.36),
    arm('Left', -.60, .16, .45, .10), arm('Right', .45, .30, .45)) },
  // THE REBOUND: up out of it and a little past his height; the chest opens, the left leg strides through and the
  // arms change over into the run.
  { p: at(RAIL_VAULT_MOMENTS.rebound), pose: pose(tipped(.14, 0, 0, .02, .01, .04, -.04, 0),
    leg('Left', -1.10, 1.00, -.20), leg('Right', .20, .30, .40, 0, .20),
    arm('Left', .20, .16, .70), arm('Right', -.30, .22, 1.10)) },
  // ...settling: a little under his height again as the rebound is spent...
  { p: at(BEAT.settle), pose: pose(tipped(.22, 0, 0, .10, .06, -.05, -.10, 0),
    leg('Left', -1.08, 1.15, -.24), leg('Right', .28, .46, .28, 0, .10),
    arm('Left', .42, .16, .86), arm('Right', -.38, .20, 1.22)) },
  // ...and it is the run again.
  { p: 1, pose: STRIDE },
];

export function buildRailVaultClip(rigId: string): AnimationClip {
  return buildBeatClip(RAIL_VAULT_CLIP_ID, 'Rail Vault', rigId, RAIL_VAULT_SECONDS, BEATS,
    [['gather', at(RAIL_VAULT_MOMENTS.gatherLow)], ['off', at(RAIL_VAULT_MOMENTS.off)], ['over', at(RAIL_VAULT_OVER_AT)],
      ['down', at(RAIL_VAULT_DOWN_AT)], ['give', at(RAIL_VAULT_MOMENTS.landLow)], ['rebound', at(RAIL_VAULT_MOMENTS.rebound)]],
    ['player', 'rail', 'vault', 'on-foot', 'squash-stretch'], {
      motionDesign: 'a stride / the take-off foot down, the hand out, the other arm back / the gather over a bent leg / off the foot, long, hand on the bar, the free arm thrown through / up onto his side / over it on a straight arm, legs level beside it, the free arm high / the arm gives and pushes / the far leg reaching down / down / the landing leg gives, one arm through and one behind / the rebound past his height, the arms changing over / the settle / the run',
      rootMotion: 'none: gameplay sets his pace across the bar and places his pelvis',
      contactPolicy: 'the take-off foot and the landing foot to the ground and the left hand to the bar, solved after segment lengths',
    });
}

/**
 * How much of the segment squash and stretch he is in through the vault (phase, amount): -1 the full
 * squash (the gather, and the landing's give), +1 the full stretch (off the foot, and reaching down
 * for the ground), and a rebound past neutral out of the landing that is spent before it settles. The
 * clip's own length tracks are keyed to these beats (elasticity.ts); gameplay samples the same curve
 * for the layers that are not the clip (the crouch on the deck before and after, on the board).
 */
export const RAIL_VAULT_ELASTIC_BEATS: readonly (readonly [number, number])[] = [
  [0, 0], [at(RAIL_VAULT_MOMENTS.gatherLow), -1], [at(BEAT.long), .9], [at(BEAT.onSide), .4], [at(RAIL_VAULT_OVER_AT), .25],
  [at(BEAT.reach), 1], [at(RAIL_VAULT_DOWN_AT), .2], [at(RAIL_VAULT_MOMENTS.landLow), -1], [at(RAIL_VAULT_MOMENTS.rebound), .5],
  [at(BEAT.settle), -.15], [1, 0],
];

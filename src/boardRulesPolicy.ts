/**
 * The main game rides by the board rules BoneMan learned in the Shopify skate
 * park: a board that stops stays under him, he stands on it with a foot down,
 * turns it on the spot and pushes off again; Circle held at rest puts it away;
 * L2 brakes without stepping off; walls glance him along instead of stopping
 * him dead; and parks let him off the board.
 *
 * Takes recorded before these rules replay without them. Their stops stepped
 * him off the board, and every frame after that depends on it.
 */
let legacyReplay = false;
export function setLegacyBoardRulesReplay(value: boolean): void { legacyReplay = value; }
export function legacyBoardRulesReplay(): boolean { return legacyReplay; }

// Before boardRulesPolicy 2, charging a jump on a bank bypassed the
// hold-and-direction requirement on the second tick.
let legacySlopeMount = false;
export function setLegacySlopeMountReplay(value: boolean): void { legacySlopeMount = value; }
export function legacySlopeMountReplay(): boolean { return legacySlopeMount; }

// V3 keeps the hang in the wall frame, clears low coping and judges
// catches on the board. Old takes also need the pose that fed their falls.
let legacySkateMotion = false;
export function setLegacySkateMotionReplay(value: boolean): void { legacySkateMotion = value; }
export function legacySkateMotionReplay(): boolean { return legacySkateMotion; }

// Before V4 the board could carve through a direct reversal across or down the screen.
let legacySkateBrake = false;
export function setLegacySkateBrakeReplay(value: boolean): void { legacySkateBrake = value; }
export function legacySkateBrakeReplay(): boolean { return legacySkateBrake; }

// Before V5 a held push stopped working above the board's standing angle.
let legacyHillRide = false;
export function setLegacyHillRideReplay(value: boolean): void { legacyHillRide = value; }
export function legacyHillRideReplay(): boolean { return legacyHillRide; }

// Before V6 a roll under 17 m/s was put straight onto the wall under a vert
// lip, and a pipe's ground snap could take a faster one.
let legacyLipRoll = false;
export function setLegacyLipRollReplay(value: boolean): void { legacyLipRoll = value; }
export function legacyLipRollReplay(): boolean { return legacyLipRoll; }
// ...and a crossed pipe held him to one line from behind as well as from the side.
export function legacyPipeCarveReplay(): boolean { return legacyLipRoll; }
// ...and a TNT that was burning as he banked a checkpoint stood there whole again after his next fall.
export function legacyCheckpointFuseReplay(): boolean { return legacyLipRoll; }
// ...and a ramp that rose faster than he did let a rider through its face, into the wedge.
export function legacyRampCatchReplay(): boolean { return legacyLipRoll; }
// ...and a cargo net he had leapt off let him fly past all the rest of it.
export function legacyNetCatchReplay(): boolean { return legacyLipRoll; }

// Shore Thing's marked floors date to V5. Automatic mounts on some
// speed pads came later, in V6. Neither overrides a live push-off.
let recordedMountPolicy: number | undefined;
export function setRecordedMountPolicy(version?: number): void { recordedMountPolicy = version; }
export function legacyFeetOnlyReplay(): boolean { return recordedMountPolicy === 5 || recordedMountPolicy === 6; }
export function legacyPadMountReplay(): boolean { return recordedMountPolicy === 6; }

// A held direction on the first tick of an older park take rolled the board
// before the controller had found the ground for a standing pivot or push.
let legacyParkStart = false;
export function setLegacyParkStartReplay(value: boolean): void { legacyParkStart = value; }
export function legacyParkStartReplay(): boolean { return legacyParkStart; }

// Earlier takes used left/right for spins even while travelling across the screen.
let legacySideSpin = false;
export function setLegacySideSpinReplay(value: boolean): void { legacySideSpin = value; }
export function legacySideSpinReplay(): boolean { return legacySideSpin; }

// A board climb owns the simulation clock through release. Old recordings
// need the shorter traverse to reach the next input on the original tick.
let legacyBoardClimb = false;
export function setLegacyBoardClimbReplay(value: boolean): void { legacyBoardClimb = value; }
export function legacyBoardClimbReplay(): boolean { return legacyBoardClimb; }

// The tick of the next input after a crate, climb or pit is part of a
// recording. Keep the earlier interaction clocks for existing takes.
let legacyContact = false;
export function setLegacyContactReplay(value: boolean): void { legacyContact = value; }
export function legacyContactReplay(): boolean { return legacyContact || legacySkateMotion; }

// A missed ladder in an old take must stay a miss. Air catches, carrying
// a board and moving sideways all change where the next input is read.
export const LADDER_POLICY = 5;
export type LadderPolicy = 1 | 2 | 3 | 4 | 5;
let ladders: 0 | LadderPolicy = LADDER_POLICY;
export function setLadderReplayPolicy(version: 0 | LadderPolicy): void { ladders = version; }
export function setLegacyLadderReplay(value: boolean): void { ladders = value ? 0 : LADDER_POLICY; }
export function legacyLadderReplay(): boolean { return ladders === 0 || legacyContactReplay(); }
// First-generation air catches still allowed Up to start a bare board
// spin. That changes the landing if the rider steers away from the bar.
export function ladderReachEnabled(): boolean { return ladders >= 2 && !legacyLadderReplay(); }
export function ladderHopEnabled(): boolean { return ladders >= 3 && ladderReachEnabled(); }
// Through V3, Up held a foot jump against the web and kicked a rider away from it.
export function netVaultEnabled(): boolean { return ladders >= 4 && ladderReachEnabled(); }
export function screenNetVaultEnabled(): boolean { return ladders >= 5 && netVaultEnabled(); }

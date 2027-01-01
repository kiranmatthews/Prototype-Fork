// Older takes depend on the old diagonal air speed, steep step-up and
// single-wall response. Changing any one of them changes later contacts.
let legacyReplay = false;
export function setLegacyFootMovementReplay(value: boolean): void { legacyReplay = value; }
export function legacyFootMovementReplay(): boolean { return legacyReplay; }

// Earlier runs used the gait ramp itself as the fraction of top speed.
let linearStride = false;
export function setLinearStrideReplay(value: boolean): void { linearStride = value; }
export function linearStrideReplay(): boolean { return linearStride; }

// Earlier rail walks changed speed instantly and could fold across very low bars.
let legacyTightrope = false;
export function setLegacyTightropeReplay(value: boolean): void { legacyTightrope = value; }
export function legacyTightropeReplay(): boolean { return legacyTightrope; }

// A rope caught from a skateboard used to keep the deck's heading for the leap.
let legacyRopeLeap = false;
export function setLegacyRopeLeapReplay(value: boolean): void { legacyRopeLeap = value; }
export function legacyRopeLeapReplay(): boolean { return legacyRopeLeap; }

// Preserve the contact decisions of recordings made before rounded wall
// slides, stair following, passive roll-off steering and the crack step.
// Version 1 also treated the hedge guide meshes as solid park geometry.
export const GEOMETRY_POLICY = 22;
export type GeometryPolicy = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 | 21 | typeof GEOMETRY_POLICY;
let geometry: GeometryPolicy | undefined = GEOMETRY_POLICY;
export function setGeometryReplayPolicy(value: GeometryPolicy | undefined): void { geometry = value; }
export function legacyGeometryReplay(): boolean { return geometry === undefined; }
export function solidHedgeReplay(): boolean { return geometry === 1; }
export function legacyGrabReleaseReplay(): boolean { return (geometry ?? 0) < 2; }
export function legacyLedgeReplay(): boolean { return (geometry ?? 0) < 3; }
export function legacyStepReplay(): boolean { return (geometry ?? 0) < 4; }
export function legacyBoardSeamReplay(): boolean { return (geometry ?? 0) < 5; }
export function legacyBoardSupportReplay(): boolean { return (geometry ?? 0) < 6; }
export function legacyBonusLandingReplay(): boolean { return (geometry ?? 0) < 7; }
export function legacyParkTransitionReplay(): boolean { return (geometry ?? 0) < 8; }
// Earlier takes fell through a crack narrower than a foot onto a floor below it.
export function legacyCrackReplay(): boolean { return (geometry ?? 0) < 9; }
// Earlier runs can miss the bank on a fast vert return, or the floor
// under a moving deck. Their later jumps depend on those airtimes.
export function legacySupportReplay(): boolean { return (geometry ?? 0) < 10; }
// Earlier runs slid along a slanted or rounded lip met a hand's breadth short, and fell past it.
export function legacySlantedLipReplay(): boolean { return (geometry ?? 0) < 11; }
// Earlier runs could fall through a bank that rises under him faster than one step of the fall lets him land on it,
// and walk or slide through the upper part of a pipe's wall, in under its deck.
export function legacyRisingBankReplay(): boolean { return (geometry ?? 0) < 12; }
// Earlier runs sank through the water of a pit in a crash, and died only at the floor of the world. A fallen body
// wedged off the floor, where nothing carries it from below, never got up again.
export function legacyBailReplay(): boolean { return (geometry ?? 0) < 12; }
// Earlier runs could take hold of a face metres from where he met it: a wallride on the far side of a thick block or across a
// side view's line, and a hang on the side of a slab beyond an unseen boundary.
export function legacyFarFaceReplay(): boolean { return (geometry ?? 0) < 12; }
// Earlier foot saves rolled back to the previous world point, kept walking
// velocity and counted any stick direction towards stepping off the edge.
export function legacyTeeterReplay(): boolean { return (geometry ?? 0) < 13; }
// Earlier walks followed the ground down ledges and the steep backs of low obstacles.
export function legacyFootDropReplay(): boolean { return (geometry ?? 0) < 14; }
// A slow step off a platform could be pushed forward by its own wall.
export function legacyDropWallReplay(): boolean { return (geometry ?? 0) < 15; }
// A rising lift could pass through a vertical drop or overtake an airborne rider.
export function legacyRisingLiftReplay(): boolean { return (geometry ?? 0) < 16; }
// A grip on a rope bypassed Nitro, and a pit could win the same tick as a reachable lip.
export function legacyGripReplay(): boolean { return (geometry ?? 0) < 17; }
// Earlier assisted jumps checked the extra reach only when the feet hit the pit.
export function legacyBankReachReplay(): boolean { return (geometry ?? 0) < 18; }
// In a boulder chase a rider whom a bump had stopped and turned round stood there for as long as the stick pointed ahead.
export function legacyStoodBoardReplay(): boolean { return (geometry ?? 0) < 19; }
// A tumble over the edge used to fall past the lip even when the rider turned feet down.
export function legacyBailLedgeReplay(): boolean { return (geometry ?? 0) < 20; }
// The first ragdoll catches accepted recovery inputs and held directions during the catch.
export function legacyBailGripReplay(): boolean { return (geometry ?? 0) < 21; }
// Earlier crate grinds lost the sideways component of an on-foot approach.
export function legacyCrateGrindReplay(): boolean { return (geometry ?? 0) < 22; }

import type { CustomComponent, CustomGroup, CustomLevelData } from '../level';

/**
 * MONKEY LUKE — a side-on boss fight on a single moving temple platform.
 *
 * The stage is a side-on halfpipe with a deck either side (docs/SIDE_ON_PIPES.md): it is walked,
 * mounted at a coping, dropped into, ridden, popped out of and braked off like any pipe of Side Pipe
 * Lab. Behind it Luke stands in the lagoon (src/boss/titanEncounter.ts). He knocks the stage
 * about on its pillar, tears it off and tilts it in one hand, then throws and catches it. None of
 * that moves anything here: these components are the stage's own frame, and the encounter moves the
 * world, the titan and the lens round them and hands the rider the pull the motion would have given
 * him. The rider always walks and rides static ground.
 *
 * Each round starts at its own stop: the spawn for the first, then the checkpoints in order, and the
 * finale at the last. The encounter owns those checkpoints (no box is drawn or broken): a death goes
 * back to the start of the round (or of the finale), and K / L step between the rounds and the finale.
 */

/** The stage, in its own frame. The pipe's cross section is centred on x = 0. */
export const TITAN_STAGE = {
  /** Half the width of the pipe's flat, and the radius of each wall (the lips stand this high). */
  flatHalf: 2.5,
  wall: 4.5,
  /** Deck depth behind each coping. */
  deck: 7,
  /** Depth of the stage's own slab under the pipe's floor. */
  keel: 3,
  /** The play plane's half width. */
  plane: 0.83,
} as const;
const S = TITAN_STAGE;
/** World x of a coping, and of the end of its deck. */
export const TITAN_LIP_X = S.flatHalf + S.wall;
export const TITAN_END_X = TITAN_LIP_X + S.deck;
export const TITAN_DECK_Y = S.wall;

const r = (v: number): number => Math.round(v * 100) / 100;
const GR = { stage: 1, rounds: 2, frame: 3 } as const;
const DEPTH = 6; // the pipe and its slab are this deep; the play plane is z = 0

const components: CustomComponent[] = [
  // The stage's slab, seated a few centimetres under the pipe's floor across its whole footprint.
  { t: 'platform', p: [0, r((-0.06 - S.keel) / 2), 0], s: [r(2 * TITAN_END_X), r(S.keel - 0.06), DEPTH],
    tex: 'solid', color: '#9e9e9e', grp: GR.stage, nm: 'Stage: slab under the pipe' },
  { t: 'vertramp', vkind: 'half', sideOn: true, p: [0, 0, 0], len: DEPTH, yaw: 0, w: S.flatHalf, rise: S.wall,
    wallRise: [S.wall, S.wall], wallDeck: [S.deck, S.deck], tex: 'solid', color: '#c4c4c4', grp: GR.stage,
    nm: 'Stage: the pipe and its decks' },
  // A kerb at each deck end: a board popped out of a high air, or rolled off a kick, stops at the end of
  // the stage instead of leaving it. They are walls, not platforms, so they have no top to catch: a kerb a
  // metre high is no ledge to hang from with the feet on the deck.
  { t: 'wall', p: [r(-TITAN_END_X + 0.25), TITAN_DECK_Y, 0], s: [0.5, 1, DEPTH], tex: 'solid', color: '#8a8a8a',
    grp: GR.stage, nm: 'Stage: west deck kerb' },
  { t: 'wall', p: [r(TITAN_END_X - 0.25), TITAN_DECK_Y, 0], s: [0.5, 1, DEPTH], tex: 'solid', color: '#8a8a8a',
    grp: GR.stage, nm: 'Stage: east deck kerb' },
  // Round 2 begins by the west coping (his grip takes the far end of that deck), round 3 by the east one.
  { t: 'checkpoint', p: [r(-TITAN_LIP_X - 1.6), TITAN_DECK_Y, 0], grp: GR.rounds, nm: 'Round 2: the grip' },
  { t: 'checkpoint', p: [r(TITAN_LIP_X + 1.6), TITAN_DECK_Y, 0], grp: GR.rounds, nm: 'Round 3: the toss' },
  // The finale (his rocks, spun back at him) begins on the pipe's floor.
  { t: 'checkpoint', p: [-1.2, 0, 0], grp: GR.rounds, nm: 'Finale: the eruption' },
  // Victory completes on the titan's defeat, not here: the gate only says where the results stand the rider.
  { t: 'gate', p: [0, 0, 0], yaw: 90, invisible: true, grp: GR.rounds, nm: 'Logical exit · the fight ends on the final blow' },
  // One line, read left to right.
  { t: 'wall', p: [0, -20, -S.plane - 0.3], s: [120, 90, 0.6], invisible: true, grp: GR.frame, nm: 'Play plane (back)' },
  { t: 'wall', p: [0, -20, S.plane + 0.3], s: [120, 90, 0.6], invisible: true, grp: GR.frame, nm: 'Play plane (front)' },
  // The stage's ends, over the decks: a pop-out thrown from a pumped hang carries further than a deck is
  // long, and stops at its end instead of sailing off it. (Every death in this fight is one of his blows.)
  { t: 'wall', p: [r(-TITAN_END_X - 0.25), TITAN_DECK_Y, 0], s: [0.5, 30, DEPTH], invisible: true, grp: GR.frame, nm: 'Stage end (west)' },
  { t: 'wall', p: [r(TITAN_END_X + 0.25), TITAN_DECK_Y, 0], s: [0.5, 30, DEPTH], invisible: true, grp: GR.frame, nm: 'Stage end (east)' },
  { t: 'zone', p: [0, 0, 0], s: [160, 1, 18], dir: 'E', sideOn: true, grp: GR.frame, nm: 'The stage reads left to right, on one line' },
];

const groups: CustomGroup[] = [
  { id: GR.stage, nm: 'The stage', editorOnly: true },
  { id: GR.rounds, nm: 'Round starts and the logical exit', editorOnly: true },
  { id: GR.frame, nm: 'Play plane and travel zone', editorOnly: true },
];

export const CALDERA_VERT_LEVEL: CustomLevelData = {
  v: 1, name: 'Monkey Luke', encounter: 'titan',
  spawn: [r(-TITAN_END_X + 3.5), r(TITAN_DECK_Y + 0.12), 0], startWarpPad: false, killY: -40,
  hugeDropBail: false, keepPlayFog: true,
  // A portrait lens can back out to 361 m to see the whole pipe. Keep
  // the skater clear of the haze and the far shore inside the frustum.
  atmosphere: { backdrop: 'fog', fogEnabled: true, fogColor: '#a5e0e8', fogNear: 382, fogFar: 720, drawDistance: 1530,
    ambientSky: '#fff4de', ambientGround: '#b48580', ambientIntensity: 2.21,
    sunColor: '#fff1d3', sunIntensity: 3.14, sunDirection: [-.67, .86, .55],
    fillColor: '#c6eaff', fillIntensity: .76, shadowStrength: .69 },
  components,
  groups,
};

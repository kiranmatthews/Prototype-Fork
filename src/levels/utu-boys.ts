import type { CustomComponent, CustomGroup, CustomLevelData } from '../level';

/**
 * THE UTU BOYS — three koalas on motorbikes, and a boss fight on a slab of skatepark they have hooked to a tow chain.
 *
 * The slab is the whole stage: side-on, flat, twenty-four metres long, dragged down a desert highway by one of the
 * gang and chased by another, with the biggest of them riding alongside. It never moves here. The encounter
 * (src/boss/utuEncounter.ts) runs the road past it, and draws the slab, the bikes and the chain that everything in
 * the fight is done with. These components are the ground he stands on and the frame round it.
 *
 * Each round starts at its own stop: the spawn for the first, then the checkpoints in order, and the finale at the
 * last. The encounter owns those checkpoints (no box is drawn or broken): a death goes back to the start of the round,
 * and K / L step between them.
 */

/** Half the slab's length and depth, how thick it is, and the road's height under it. */
export const UTU_SLAB = { half: 12, deep: 2.4, thick: 1.1, road: -1.7, plane: .83 } as const;
const S = UTU_SLAB;
const GR = { slab: 1, rounds: 2, frame: 3 } as const;

const components: CustomComponent[] = [
  { t: 'platform', p: [0, -S.thick / 2, 0], s: [S.half * 2, S.thick, S.deep * 2], tex: 'solid', color: '#8f8a84',
    edgeGrinding: false, grp: GR.slab, nm: 'The slab' },
  // Its broken ends stand up a little: a slide or a roll stops there.
  { t: 'wall', p: [-S.half - .3, -.2, 0], s: [.6, 60, S.deep * 2], invisible: true, grp: GR.frame, nm: 'Slab end (west)' },
  { t: 'wall', p: [S.half + .3, -.2, 0], s: [.6, 60, S.deep * 2], invisible: true, grp: GR.frame, nm: 'Slab end (east)' },
  { t: 'checkpoint', p: [-3, 0, 0], grp: GR.rounds, nm: 'Round 2: the string' },
  { t: 'checkpoint', p: [3, 0, 0], grp: GR.rounds, nm: 'Round 3: the Hog' },
  { t: 'checkpoint', p: [1, 0, 0], grp: GR.rounds, nm: 'Finale: the haul' },
  // Victory completes on the gang's defeat, not here: the gate only says where the results stand the rider.
  { t: 'gate', p: [0, 0, 0], yaw: 90, invisible: true, grp: GR.rounds, nm: 'Logical exit · the fight ends on the final throw' },
  { t: 'wall', p: [0, -20, -S.plane - .3], s: [120, 90, .6], invisible: true, grp: GR.frame, nm: 'Play plane (back)' },
  { t: 'wall', p: [0, -20, S.plane + .3], s: [120, 90, .6], invisible: true, grp: GR.frame, nm: 'Play plane (front)' },
  { t: 'zone', p: [0, 0, 0], s: [160, 1, 18], dir: 'E', sideOn: true, grp: GR.frame, nm: 'The slab reads left to right, on one line' },
];

const groups: CustomGroup[] = [
  { id: GR.slab, nm: 'The slab', editorOnly: true },
  { id: GR.rounds, nm: 'Round starts and the logical exit', editorOnly: true },
  { id: GR.frame, nm: 'Play plane, ends and travel zone', editorOnly: true },
];

export const UTU_BOYS_LEVEL: CustomLevelData = {
  v: 1, name: 'The Utu Boys', encounter: 'utu-boys',
  spawn: [0, .12, 0], startWarpPad: false, killY: -40, hugeDropBail: false, keepPlayFog: true,
  atmosphere: { backdrop: 'fog', fogEnabled: true, fogColor: '#e0925c', fogNear: 90, fogFar: 420, drawDistance: 900,
    ambientSky: '#f2c9a0', ambientGround: '#8a4b34', ambientIntensity: 1.15,
    sunColor: '#ffd9a0', sunIntensity: 1.9, sunDirection: [-.55, .62, .56],
    fillColor: '#ff9a5c', fillIntensity: .5, shadowStrength: .7 },
  components,
  groups,
};

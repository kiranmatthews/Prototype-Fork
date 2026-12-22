import type { CustomComponent, CustomGroup, CustomLevelData } from '../level';

/**
 * RUSTY RAILS · MADAME PETRA FYE — a chase down a ruined sea viaduct after a gorgon's private train, in grey box.
 *
 * The viaduct, its rails, the train and everything thrown from it belong to the encounter
 * (src/boss/gorgonEncounter.ts), which lays the line ahead of the rider for as long as the chase lasts. What is here
 * is what stands still: a halt at the start of the line for each round, the round starts themselves, and the gate
 * the results stand the rider at. Each round runs its own line, far enough from the others to be out of sight.
 *
 * The first halt is the spawn; the checkpoints are the second round, the third and the finale, in order. The
 * encounter owns them (no box is drawn or broken): a death goes back to the start of the round, and K / L step
 * between them.
 */
export const GORGON_LINE_X = [0, 400, 800, 1200] as const;
const GR = { halts: 1, rounds: 2, frame: 3 } as const;
const NAMES = ['Round 1: the strike', 'Round 2: the gaze', 'Round 3: hair down', 'Finale: the mirror'] as const;

const components: CustomComponent[] = [
  ...GORGON_LINE_X.map((x, i): CustomComponent => ({ t: 'platform', p: [x, -0.62, 22], s: [10.8, 1.2, 60], tex: 'solid', color: '#4b5269',
    edgeGrinding: false, grp: GR.halts, nm: `Halt ${i + 1}: the end of the line` })),
  ...GORGON_LINE_X.slice(1).map((x, i): CustomComponent => ({ t: 'checkpoint', p: [x, 0, 0], grp: GR.rounds, nm: NAMES[i + 1] })),
  // Victory completes on her defeat, not here: the encounter carries this gate to wherever the last ride ends.
  { t: 'gate', p: [0, 0, 6], yaw: 0, invisible: true, grp: GR.rounds, nm: 'Logical exit · the fight ends when she sees herself' },
  // The sides of the trough and the back end of the line, for whoever would go over the top of them. The encounter puts it
  // wherever he is on whole track, and takes it away where there is none. It holds the middle of him half a metre and a bit
  // off (6.86 out): past the lip, so that a grind on that is let be, and short of the shelf's edge, so that he has stone under him.
  { t: 'wallpath', p: [0, -1, 40], pts: [[-7.63, -240], [-7.63, .25], [7.63, .25], [7.63, -240]], w: .5, rise: 40, containment: true, invisible: true,
    edgeGrinding: false, grp: GR.frame, nm: 'What nobody goes over the sides of' },
  { t: 'zone', p: [600, 0, -3000], s: [2000, 1, 6400], dir: 'S', grp: GR.frame, nm: 'The line runs down the course' },
];

const groups: CustomGroup[] = [
  { id: GR.halts, nm: 'The halts each round starts from', editorOnly: true },
  { id: GR.rounds, nm: 'Round starts and the logical exit', editorOnly: true },
  { id: GR.frame, nm: 'Travel zone, and the fence that goes with him', editorOnly: true },
];

export const RUSTY_RAILS_LEVEL: CustomLevelData = {
  v: 1, name: 'Rusty Rails · Madame Petra Fye', encounter: 'gorgon',
  spawn: [0, 0.12, 0], startWarpPad: false, killY: -24, hugeDropBail: false, keepPlayFog: true,
  atmosphere: { backdrop: 'fog', fogEnabled: true, fogColor: '#2b5a68', fogNear: 60, fogFar: 330, drawDistance: 900,
    ambientSky: '#8fb6d8', ambientGround: '#3a4560', ambientIntensity: 1.25,
    sunColor: '#dcf4e4', sunIntensity: 1.5, sunDirection: [.42, .72, -.25],
    fillColor: '#ff9ad0', fillIntensity: .5, shadowStrength: .55 },
  components, groups,
};

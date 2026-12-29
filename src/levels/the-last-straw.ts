import type { CustomComponent, CustomGroup, CustomLevelData } from '../level';

/**
 * THE LAST STRAW · HANK HAYWIRE: a fight between two kites over the wheat at Mayfield, in grey box.
 *
 * A farm road runs dead straight through the fields for as long as the fight lasts. He rides it under the tow of his kite, and is
 * thrown up off it to swing over the wheat; the wheat, what stands in it, the sky, Hank and everything he throws belong to the
 * encounter (src/boss/hankEncounter.ts). What is here is what stands still: the ground, the line the kite follows, and where each
 * round starts.
 *
 * The spawn is the first round; the checkpoints are the second, the third and the last act, in order. The encounter owns them (no
 * box is drawn or broken): a death goes back to the start of the round, and K / L step between them. Each starts far enough down
 * the road from the last not to be seen from it.
 */
export const HANK_STOP_Z = [0, -900, -1800, -2700] as const;
/** As long as anyone can take over it, and some to spare (half an hour of it): at the end of it the kite lets go. */
const LONG = 34000;
const GR = { ground: 1, rounds: 2 } as const;
const NAMES = ['Round 1: the reap', 'Round 2: the patch', 'Round 3: the live wire', 'The last act: two sticks and a rag'] as const;

const components: CustomComponent[] = [
  { t: 'platform', p: [0, -.5, 60 - LONG / 2], s: [120, 1, LONG + 200], tex: 'solid', color: '#8d8a80', invisible: true, edgeGrinding: false, grp: GR.ground, nm: 'The road, and the ground under the wheat' },
  ...HANK_STOP_Z.slice(1).map((z, i): CustomComponent => ({ t: 'checkpoint', p: [0, 0, z], grp: GR.rounds, nm: NAMES[i + 1] })),
  // Victory completes when he is back on his pole, not here: the encounter carries this gate to wherever the rider is by then.
  { t: 'gate', p: [0, 0, 20], yaw: 0, invisible: true, grp: GR.rounds, nm: 'Logical exit · the fight ends when Hank is back on his pole' },
];
const groups: CustomGroup[] = [
  { id: GR.ground, nm: 'The ground the fight runs over', editorOnly: true },
  { id: GR.rounds, nm: 'Round starts and the logical exit', editorOnly: true },
];

export const LAST_STRAW_LEVEL: CustomLevelData = {
  v: 1, name: 'The Last Straw · Hank Haywire', encounter: 'hank',
  spawn: [0, .12, 0], startWarpPad: false, killY: -24, hugeDropBail: false, keepPlayFog: true, kiteTow: true,
  kiteRoute: { path: [[0, 0, 0], [0, 0, -LONG]], release: LONG - 10, wind: 0, fall: 60 },
  atmosphere: { backdrop: 'fog', fogEnabled: true, fogColor: '#cfe0ea', fogNear: 110, fogFar: 460, drawDistance: 900,
    ambientSky: '#dcebf6', ambientGround: '#a38f5c', ambientIntensity: 1.15,
    sunColor: '#fff0cf', sunIntensity: 1.85, sunDirection: [.45, .6, -.3],
    fillColor: '#bcd2ff', fillIntensity: .45, shadowStrength: .6 },
  components, groups,
};

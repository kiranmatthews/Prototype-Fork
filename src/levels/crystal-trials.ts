import type { CustomComponent, CustomLevelData } from '../level';
import { addExitNitroSwitch, deck, type CrystalTrial } from './crystal-trials/types';
import { HISTORICAL_ATTEMPTS } from './crystal-trials/rejects';
import { REJECTED_STREETS } from './crystal-trials/rejected-streets';
export { REJECTED_STREETS };
export { REJECTED_GRID } from './crystal-trials/rejected-grid';
export { trialLevel } from './crystal-trials/types';

// This is the selected encounter order, including the two distinct number 1s.
const selectedAttempts = [
  '01-a', '02-a', '03-a', '06-p', '07-p', '08-p',
  '04-p', '16-p', '20-p', '13-p', '05-p', '01-s',
];
export const CRYSTAL_TRIALS: CrystalTrial[] = selectedAttempts.map(key => {
  const source = HISTORICAL_ATTEMPTS.find(trial => trial.attempt === key);
  if (!source) throw new Error(`Missing crystal challenge ${key}`);
  const { attempt, reason, ...layout } = source;
  return layout;
});

const numberAndName = (trial: CrystalTrial) => `${trial.id}/${trial.name}`;
const listed = new Set(CRYSTAL_TRIALS.map(numberAndName));
export const REJECTED_CRYSTAL_TRIALS = [...HISTORICAL_ATTEMPTS, ...REJECTED_STREETS].filter(trial => {
  const key = numberAndName(trial);
  if (listed.has(key)) return false;
  listed.add(key);
  return true;
});

const stationSpan = (trial: CrystalTrial) => trial.skateLine
  ? Math.max(512, 224 - (trial.exit?.[2] ?? -288)) : 256;
export const trialOrigins = (trials: CrystalTrial[]) => {
  let z = 0;
  return trials.map(trial => { const origin: [number, number, number] = [0, 0, z]; z -= stationSpan(trial); return origin; });
};
const origins = trialOrigins(CRYSTAL_TRIALS);
export const trialOrigin = (index: number): [number, number, number] => [...origins[index]];

function placed(trial: CrystalTrial, index: number, offset: [number, number, number]): CustomComponent[] {
  return structuredClone(trial.components)
    // The shared flat floor replaces coplanar local recovery slabs. The source
    // trial keeps them, so it remains independently playable when separated.
    .filter(c => !(c.t === 'platform' && c.s && Math.abs(c.p[1] + c.s[1] / 2 + 8) < .001))
    .map(c => {
    c.p = c.p.map((v, axis) => v + offset[axis]) as [number, number, number];
    if (c.to) c.to = c.to.map((v, axis) => v + offset[axis]) as [number, number, number];
    if (c.cameraPosition) c.cameraPosition = c.cameraPosition.map((v, axis) => v + offset[axis]) as [number, number, number];
    if (c.cameraTarget) c.cameraTarget = c.cameraTarget.map((v, axis) => v + offset[axis]) as [number, number, number];
    // Every station owns its switch/outline wiring in the assembled course.
    c.grp = index * 100 + (c.grp ?? 1);
    return c;
  });
}

export function assembleTrialCourse(name: string, trials: CrystalTrial[], archive = false): CustomLevelData {
  const placements = trialOrigins(trials);
  const last = Math.max(0, trials.length - 1);
  const finishZ = placements[last][2] + (trials[last].exit?.[2] ?? -168) - 24;
  const back = finishZ - 32, front = trials[0].line ? 160 : 96;
  const components: CustomComponent[] = [
    deck('Continuous flat recovery floor', 0, -8, (front + back) / 2, 104, front - back, '#929e94'),
    { t: 'gate', nm: 'Exit after the final challenge', p: [0, -8, finishZ] },
  ];
  for (let i = 0; i < trials.length; i++) {
    const z = placements[i][2];
    if (trials[i].line) continue; // These sites include a street-level entrance.
    if (trials[i].skateLine) {
      components.push(
        { t: 'ramp', nm: `${trials[i].id} / Wide rolling approach`, p: [0, -8, z + 102], len: 48, rise: 8, w: 24 },
        deck(`${trials[i].id} / Approach joins the run-up`, 0, 0, z + 74, 24, 8),
      );
      continue;
    }
    if (trials[i].spawn[1] < 0) continue; // Preserved entrance experiments own their ramp.
    const bankFront = Math.max(...trials[i].components.filter(c => c.t === 'platform' && c.s
      && Math.abs(c.p[1] + c.s[1] / 2) < .001 && Math.abs(c.p[0]) < c.s[0] / 2)
      .map(c => c.p[2] + c.s![2] / 2));
    components.push(
      { t: 'ramp', nm: `${trials[i].id} / Approach from the flat floor`, p: [0, -8, z + 44], len: 40, rise: 8, w: 8 },
      deck(`${trials[i].id} / Approach landing`, 0, 0, z + (24 + bankFront) / 2, 18, 24 - bankFront),
      { t: 'camnode', nm: `${trials[i].id} / Corridor approach`, p: [0, -3, z + 42], s: [42, 24, 64], radius: 4,
        cameraView: true, cameraPresentationOnly: true, cameraPosition: [0, 4, z + 68], cameraTarget: [0, -2, z + 35],
        cameraFollowDistance: 18, cameraKeepDistance: true, cameraFollowTargetHeight: 3.5, cameraFov: 62 },
    );
  }
  components.push(...trials.flatMap((trial, index) => placed(trial, index, placements[index])));
  if (!archive) addExitNitroSwitch(components, [0, -8, finishZ]);
  return { v: 1, name, spawn: [0, -7.85, front - 16], killY: -24, skatepark: false,
    alwaysSkate: false, crystalTrials: archive ? 'archive' : 'challenge',
    startWarpPad: false, hugeDropBail: false, sky: 'sunset',
    groups: trials.flatMap((trial, i) => [...new Set(trial.components.map(c => c.grp ?? 1))]
      .map(group => ({ id: i * 100 + group, nm: trial.name }))),
    components };
}

export const CRYSTAL_TRIALS_LEVEL = assembleTrialCourse('Numbered crystal challenges', CRYSTAL_TRIALS);
export const CRYSTAL_REJECTS_LEVEL = assembleTrialCourse('Rejected challenge layouts', REJECTED_CRYSTAL_TRIALS, true);

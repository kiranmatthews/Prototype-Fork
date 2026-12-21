import { throughKeys } from '../vertRunUp';
import { arm, buildBeatClip, leg, pose, trunk, type Beat, type Pose } from './vertRunUp';
import type { AnimationClip } from './types';

export const PIT_FALL_CLIP_ID = 'player.pit-fall';
export const PIT_FALL_SECONDS = 1.13;
export const PIT_FALL_ENTRY_SECONDS = .08;
export const PIT_FALL_STRETCH = .86;
const phase = (seconds: number) => seconds / PIT_FALL_SECONDS;
const FREEZE = .595, SQUASH = .72, RELEASE = .79;

// Catch the incoming fall on an invisible spring. The feet tread at one
// height until the split, then load the spring for the plunge.
export function pitFallLift(seconds: number): number {
  if (seconds <= RELEASE) return throughKeys(
    [0, .055, .18, .29, .42, .54, .63, SQUASH, RELEASE],
    [0, -.08, .74, .57, .64, .64, .61, .49, .94], seconds);
  // A very fast pull from the ankles. The hands get left behind for a beat.
  return .94 - 194 * Math.min(PIT_FALL_SECONDS - RELEASE, seconds - RELEASE) ** 2;
}

type Leg = [hip: number, knee: number, ankle: number, out: number];
type Arm = [swing: number, spread: number, elbow: number, wrist: number, twist?: number];
function beat(seconds: number, body: Pose, l: Leg, r: Leg, a: Arm, b: Arm): Beat {
  // The shoulders and gaze counter the kicks. The pelvis keeps the incoming heading.
  body.root[1] = 0;
  return {p: phase(seconds), pose: pose(body, leg('Left', ...l), leg('Right', ...r), arm('Left', ...a), arm('Right', ...b))};
}

// Each foot gets a long reaching kick, a straight sweep and a folded heel
// before its next kick. The windmilling hands chase the opposite knees.
const KICKS = [.335, .445, .54];
function scramble(): Beat[] {
  const beats: Beat[] = [];
  for (const [i, time] of KICKS.entries()) {
    const left = i % 2 === 0, sign = left ? 1 : -1;
    const front: Leg = [-1.56 - .18 * Math.sin(i * 2), .38, -.4, .86];
    // Splay the raised heel clear of the shorts in the high course shot.
    const back: Leg = [.34, .95, .21, 1.14];
    const reach: Arm = [-2.76 + .44 * Math.sin(i * 2), .93, .28, .51, .32];
    const pull: Arm = [.64, .99, .69, -.54, .18];
    beats.push(beat(time, trunk(-.18, .08, -.18, -.08, -.19, -.12 * sign, -.24 * sign, .2 * sign, .14 * sign),
      left ? front : back, left ? back : front, left ? pull : reach, left ? reach : pull));
    if (i === KICKS.length - 1) break;
    const down: Leg = [-.18, .23, .5, .34], fold: Leg = [-1.17, 2.14, .16, .58];
    const scoop: Arm = [-1.36, .93, .57, -.66, .24], high: Arm = [-.33, 1.87, .54, .34, -.23];
    beats.push(beat((time + KICKS[i + 1]) / 2, trunk(-.03, .08, .04, -.18, -.27, -.06 * sign, .11 * sign, -.12 * sign),
      left ? down : fold, left ? fold : down, left ? high : scoop, left ? scoop : high));
  }
  return beats;
}

export function buildPitFallClip(rigId: string): AnimationClip {
  const beats = [
    // Check the shoes, then snap the chin up.
    beat(0, trunk(.05, .09, .17, .13, .19), [-.24,.42,.17,.21], [-.15,.55,.24,.34], [-.37,1.24,.2,.07], [.18,1.49,.23,.18]),
    beat(.075, trunk(.08,.32,.23,.18,.35,-.12,-.17,.22), [-1.21,1.8,-.4,.33], [-.81,1.41,-.2,.39], [.36,1.09,1.06,-.42], [-.41,1.33,.34,.44]),
    beat(.19, trunk(-.2,0,-.11,.19,.37,.1,.14,-.28,.17), [-.1,.25,.65,.58], [.05,.14,.43,.31], [-.4,1.83,.33,.62], [.29,1.53,.16,-.4]),
    beat(.265, trunk(-.19,0,-.13,-.15,-.24,-.05,.22,-.22,.09), [-.34,.68,.32,.27], [.18,.39,.56,.47], [-.2,1.61,.25,.28], [-.71,1.71,.49,.37]),
    ...scramble(),
    // The scramble stops dead. Hold one last impossible split before the
    // whole pose concertinas into the pelvis, then whips up past the ears.
    beat(FREEZE, trunk(-.09,.03,-.11,-.15,-.22,.04,.23,-.27,.23), [-1.28,.41,-.42,1.08], [-.92,.25,.11,.89], [.23,1.83,.1,.22], [-.19,1.55,.22,-.65]),
    beat(.655, trunk(-.09,.04,-.09,-.19,-.23,.06,.19,-.21,.26), [-1.29,.43,-.42,1.1], [-.9,.29,.11,.9], [.24,1.8,.08,.21], [-.19,1.56,.24,-.64]),
    beat(SQUASH, trunk(.08,.26,.27,-.29,-.41,.03,-.08,.1,-.12), [-1.82,2.17,-.29,.84], [-1.64,2.41,-.27,.78], [.42,1.16,1.65,-.57], [.18,1.23,1.71,-.65]),
    beat(RELEASE, trunk(-.16,.02,-.16,-.19,-.34), [-.55,.68,.23,.36], [-.78,.9,.19,.48], [.27,1.76,.19,.52], [.22,1.93,.17,.48]),
    beat(PIT_FALL_STRETCH, trunk(-.08,0,-.11,-.19,-.32), [.01,.04,.78,.12], [-.11,.19,.73,.18], [-2.98,.27,.15,.53], [-2.88,.44,.08,.79]),
    beat(.95, trunk(.01,0,-.07,-.19,-.31), [.01,.03,.88,.08], [-.01,.08,.79,.09], [-3.09,.12,.05,.72], [-3.02,.18,.09,.62]),
    beat(PIT_FALL_SECONDS, trunk(0,0,0,-.11,-.16), [0,.04,.65,.12], [-.03,.09,.6,.16], [-2.99,.25,.16,.36], [-2.92,.19,.23,.32]),
  ];
  return buildBeatClip(PIT_FALL_CLIP_ID, 'Pit Fall — Running on Air', rigId, PIT_FALL_SECONDS, beats,
    [['Look down', phase(.075)], ['Scramble', phase(KICKS[0])], ['Freeze', phase(FREEZE)], ['Squash', phase(SQUASH)], ['Plunge', phase(PIT_FALL_STRETCH)]],
    ['player', 'death', 'squash-stretch'], { motionDesign: 'Double take, three quick kicks, held split, recoil and plunge' });
}

// Independent timing on each segment. The foot shoots down first and the
// forearms stretch last. Return to neutral out of shot for the blackout.
export function pitFallElasticity(part: number): number[][] {
  const drag = [0, .014, .029, -.012, -.019][part];
  return [[0,0], [.075,-.46], [.19,.36], [.28,-.13],
    ...KICKS.flatMap(time => [[time,.28], [time + .037,-.14]]),
    [FREEZE + .018,.23], [SQUASH,-.83], [PIT_FALL_STRETCH + drag,1], [.945 + drag,.84], [1.065,-.14], [PIT_FALL_SECONDS,0]]
    .map(([time, amount]) => [phase(time), amount]);
}

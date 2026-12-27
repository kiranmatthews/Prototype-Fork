import { Euler, MathUtils, Quaternion } from 'three';
import { characterElasticityAmplitudes, ELASTIC_LENGTH_CONTROLS } from './elasticity';
import { curve } from './pancakeSlam';
import { blendPoses } from './sampling';
import type { PoseBuffer, QuaternionTuple } from './types';

const { smoothstep, degToRad } = MathUtils;
const sides = [['Left', 1], ['Right', -1]] as const;
const angles = new Euler(), rotation = new Quaternion();
function turn(pose: PoseBuffer, joint: string, x: number, y = 0, z = 0): void {
  const q = rotation.setFromEuler(angles.set(degToRad(x), degToRad(y), degToRad(z)));
  pose.joints[joint] = { ...pose.joints[joint], quaternion: q.toArray() as QuaternionTuple };
}

function bend(pose: PoseBuffer, joint: string, x: number, y = 0, z = 0): void {
  const bone = pose.joints[joint];
  if (!bone?.quaternion) return;
  const q = rotation.setFromEuler(angles.set(x, y, z));
  bone.quaternion = new Quaternion().fromArray(bone.quaternion).multiply(q).toArray() as QuaternionTuple;
}

function strain(pose: PoseBuffer, profile: string, torso: number, arms: number, legs: number): void {
  const amplitudes = characterElasticityAmplitudes(profile);
  for (const [id, part] of ELASTIC_LENGTH_CONTROLS) {
    const load = part === 0 ? torso : part <= 2 ? arms : legs;
    pose.scalars[id] = (pose.scalars[id] ?? 1) * (1 + amplitudes[part] * load);
  }
}

// The sole takes the impact first. The chest follows it down, then overshoots
// once while the support leg is straightening into the next stride.
const landingBend = curve([[0, 0], [.018, .38], [.062, 1], [.12, .32], [.163, 0]]);
const landingChest = curve([[0, 0], [.024, -.28], [.071, -.76], [.144, .38], [.215, 0]]);

/** The last stride folds up to sit on the high rim. Keep both heels out
 * in front of the wall as the knees open, then take the weight on one
 * foot. The normal running landing supplies the next step and arm swing. */
export function stepOffPose(base: PoseBuffer, weight: number, fall: number, landed: number, hipsY: number, push: number): PoseBuffer {
  // The shoulders rise while the hands are still behind the hips.
  // Let the arms trail after release before resuming the running swing.
  const brace = 1 - smoothstep(push, .04, .68);
  const open = smoothstep(fall, 0, .95);
  const reachBack = 1 - .7 * smoothstep(push, .04, 1.08) - .3 * open;
  const drive = (1 - brace) * (1 - smoothstep(fall, .31, 1));
  const load = landingBend(landed);
  const chest = landingChest(landed);
  const pitch = -19 + 24 * open + 8 * load;
  const pelvis = .13 + .38 * fall - .09 * load;
  const pose: PoseBuffer = { joints: { root: { position: [0, pelvis - hipsY, 0] } }, scalars: { ...base.scalars } };
  for (const [id] of ELASTIC_LENGTH_CONTROLS) pose.scalars[id] = 1;
  turn(pose, 'hips', pitch);
  turn(pose, 'torsoRoot', 0);
  turn(pose, 'spine', 17 - 12 * open + 10 * brace - 4 * drive + 5 * load);
  turn(pose, 'chest', 12 - 6 * open + 3 * brace + 4 * load, -5 * open);
  turn(pose, 'neck', 3 - 10 * open - 9 * load);
  turn(pose, 'head', 3 * brace - 5 * drive - 5 * chest);
  for (const [side, sign] of sides) {
    const lead = side === 'Left';
    const reach = lead ? -92 + 72 * open - 24 * load : -101 + 59 * open - 20 * load;
    const knee = lead ? 74 - 59 * open + 47 * load : 94 - 26 * open + 32 * load;
    turn(pose, 'hip' + side, reach - pitch, 0, sign * (9 - 5 * open));
    turn(pose, 'knee' + side, knee);
    turn(pose, 'ankle' + side, -reach - knee);
    turn(pose, 'toe' + side, 0);
    turn(pose, 'clavicle' + side, 0, 0, -sign * 21 * brace);
    const swing = -28 + 24 * open + sign * (8 + 29 * open);
    turn(pose, 'shoulder' + side, MathUtils.lerp(swing, 33, reachBack), 0, sign * (43 - 24 * open - 16 * reachBack + 16 * brace));
    turn(pose, 'elbow' + side, MathUtils.lerp(-37 - 23 * open, -36 - 9 * brace, reachBack));
    turn(pose, 'wrist' + side, 0);
  }
  const stretch = Math.sin(Math.PI * open);
  strain(pose, 'step-off', -brace + .48 * drive + chest,
    1 - smoothstep(push, .08, 1) + .08 * stretch - .13 * load,
    -.25 * (1 - open) + .54 * stretch - .48 * load);
  return blendPoses(base, pose, weight);
}

// Seconds from splash. The pelvis follows the swimmer's actual buoyancy.
// Lead with the chin, draw the heels in as the hips come over, then sweep
// down past the shoulders and kick to meet the live surface stroke.
const pitch = curve([[0, 94], [.12, 100], [.25, 132], [.46, 232], [.68, 330], [.87, 365], [1.08, 354], [1.25, 360]]);
const sink = curve([[0, -.205], [.17, -.27], [.38, -.135], [.57, -.09], [.73, -.16], [.96, .012], [1.24, -.035]]);
const curl = curve([[0, 0], [.14, .13], [.34, 1], [.52, .94], [.78, 0], [.95, -.09], [1.16, 0]]);
const sweep = curve([[0, 118], [.13, 104], [.36, 28], [.51, 32], [.76, 148], [.87, 134], [1.08, 38], [1.23, 69]]);
const kick = curve([[0, 0], [.46, 0], [.69, .54], [.82, -.28], [1.01, .18], [1.2, 0]]);

export function plungePose(swim: PoseBuffer, t: number): PoseBuffer {
  const weight = smoothstep(t, 0, .105) * (1 - smoothstep(t, .92, 1.24));
  if (!weight) return swim;
  const tuck = curl(t), turnOver = Math.sin(Math.PI * smoothstep(t, .12, .79));
  const pose: PoseBuffer = { joints: { root: { position: [0, sink(t), -.14 * turnOver] } }, scalars: { ...swim.scalars } };
  for (const [id] of ELASTIC_LENGTH_CONTROLS) pose.scalars[id] = 1;
  turn(pose, 'hips', pitch(t), 0, 8 * turnOver);
  turn(pose, 'torsoRoot', 0);
  turn(pose, 'spine', 22 * tuck);
  turn(pose, 'chest', -5 + 34 * curl(t + .028), -10 * kick(t));
  turn(pose, 'neck', -36 + 29 * smoothstep(t, .04, .23) + 44 * curl(t + .065));
  turn(pose, 'head', -7 * turnOver);
  for (const [side, sign] of sides) {
    const arm = t + sign * .014, leg = t - sign * .026;
    const fold = curl(leg - .04), stroke = kick(leg);
    turn(pose, 'shoulder' + side, -6 - 49 * curl(arm) - 12 * kick(arm),
      sign * (26 - 32 * smoothstep(arm, .06, .31)), sign * sweep(arm));
    turn(pose, 'elbow' + side, -19 - 68 * curl(arm - .045) - 28 * kick(arm - .12));
    turn(pose, 'wrist' + side, 16 * curl(arm), sign * 34 * (1 - tuck));
    turn(pose, 'hip' + side, 13 - 123 * fold - 28 * sign * stroke - 22 * smoothstep(t, .55, .84), 0,
      sign * (24 - 15 * fold - 14 * smoothstep(t, .51, .92)));
    turn(pose, 'knee' + side, 21 + 108 * curl(leg - .075) + 45 * Math.max(0, sign * kick(leg - .05)));
    turn(pose, 'ankle' + side, 67 - 48 * fold - 38 * smoothstep(leg, .54, 1.05));
  }
  const drive = Math.sin(Math.PI * smoothstep(t, .6, 1.04));
  strain(pose, 'slam-plunge', drive - tuck, .75 * drive - .6 * tuck, drive - .8 * tuck);
  // Unspecified lengths are unity in both poses, including custom rigs.
  const source = { ...swim, scalars: { ...swim.scalars } };
  for (const [id] of ELASTIC_LENGTH_CONTROLS) source.scalars[id] ??= 1;
  return blendPoses(source, pose, weight);
}

/** Moving after the last plummet key. Ram pressure lifts the trailing limbs
 * out of phase. Return to the authored spread just before the floor. */
export function plummet(pose: PoseBuffer, age: number, lead: number): void {
  const w = smoothstep(age, .115, .23) * smoothstep(lead, 0, .115);
  if (!w) return;
  const wave = age * 14, load = Math.sin(wave);
  bend(pose, 'hips', .065 * w * load, 0, .066 * w * Math.sin(wave * .7));
  bend(pose, 'chest', -.11 * w * Math.sin(wave - .5));
  bend(pose, 'neck', .14 * w * Math.sin(wave - 1.15));
  for (const [side, sign] of sides) {
    const trail = w * Math.sin(wave + sign * 1.3);
    bend(pose, 'shoulder' + side, .16 * trail, .08 * sign * trail, .13 * sign * trail);
    bend(pose, 'elbow' + side, -.24 * (w + trail));
    bend(pose, 'hip' + side, -.14 * trail, 0, .10 * trail);
    bend(pose, 'knee' + side, .27 * (w - trail));
  }
  strain(pose, 'slam', .44 * w * load, -.45 * w * load, .4 * w * Math.cos(wave));
}

const flare = curve([[0, 0], [.14, .52], [.29, 1], [.45, .83], [.6, 0]]);
/** The crouch jump has no running flip clock. Carry its own gather, star
 * and release all the way across the apex, under the normal landing blend. */
export function starJump(pose: PoseBuffer, t: number): void {
  const open = flare(t), trail = Math.sin(Math.PI * t / .6) * Math.cos(9 * t);
  bend(pose, 'chest', -.15 * open, .14 * trail, .11 * open);
  bend(pose, 'neck', .12 * open);
  for (const [side, sign] of sides) {
    const reach = flare(t + sign * .017);
    bend(pose, 'shoulder' + side, -.42 * reach, 0, sign * (1.93 * reach + .22 * sign * trail));
    bend(pose, 'elbow' + side, -.34 * trail);
    bend(pose, 'hip' + side, -.22 * open + sign * .31 * trail, 0, sign * .68 * open);
    bend(pose, 'knee' + side, .36 * (open - sign * trail));
    bend(pose, 'ankle' + side, .42 * open);
  }
  strain(pose, 'jump', .46 * open, .67 * open, .52 * open);
}

/** The short jump and launch clips can run out well before a deep landing.
 * Keep the limbs searching for balance even after fall speed has capped. */
export function fallThrough(pose: PoseBuffer, age: number, speed: number): void {
  const w = smoothstep(speed, 2, 12) * smoothstep(age, 0, .15);
  if (!w) return;
  const phase = 10 * age, rock = w * Math.sin(phase);
  bend(pose, 'chest', .095 * rock, .11 * w * Math.cos(.7 * phase));
  bend(pose, 'neck', -.088 * w * Math.sin(phase - .65));
  for (const [side, sign] of sides) {
    const sweep = w * Math.sin(phase + sign * 1.34);
    bend(pose, 'shoulder' + side, .26 * sweep, 0, sign * (.14 * w + .19 * sweep));
    bend(pose, 'elbow' + side, -.17 * (w + rock * sign));
    bend(pose, 'hip' + side, -.13 * w - .18 * sweep, 0, .06 * sign * rock);
    bend(pose, 'knee' + side, .22 * (w + sweep));
    bend(pose, 'ankle' + side, -.12 * rock);
  }
  strain(pose, 'fall', .4 * rock, -.47 * rock, .36 * w * Math.cos(phase));
}

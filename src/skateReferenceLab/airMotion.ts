import * as THREE from 'three';
import {characterElasticityAmplitudes} from '../animation/elasticity';
import {solveTwoBoneIk} from '../animation/ik';
import {skateboardSettings} from '../skateboard/settings';
import {evaluateSkateboardSurfaceHeight} from '../skateboard/model';
import {relativeRotation, type SkateRetargeter} from './retarget';

const smooth = THREE.MathUtils.smoothstep;
const across = new THREE.Vector3(1, 0, 0);

/** The authored ollie goes from nose up to level. Run it through the
 * current rise, even after a trick briefly takes over. The catch starts
 * near the apex and opens the knees before the landing compression. */
export function skateAirMotion(age: number, vy: number, launch: number, second: boolean) {
  const rise = THREE.MathUtils.clamp(1 - vy / Math.max(1, launch), 0, 1);
  const progress = Math.min(1, .76 * rise + .24 * age / .38);
  const catchWeight = smooth(-vy, -1, 13);
  const open = smooth(age, 0, .12) * (1 - smooth(progress, .36, .91));
  // The front knee is already up in OLLIE_LOW_A. Gather the trailing leg
  // as the nose levels, then release both before the wheels come down.
  const tuck = smooth(progress, .29, .92) * (1 - catchWeight);
  // Arms and weight continue to shift even after the source runs out,
  // including the level part of a long float and a terminal-speed fall.
  const balance = smooth(age, .15, .41);
  // A quarter cycle apart so the wrists are still travelling when the
  // shoulders change direction, even on an unusually long descent.
  const sway = -balance * Math.cos(7.2 * age);
  const reach = balance * Math.sin(7.2 * age);
  const lift = (second ? .15 : .13) * tuck;
  const bend = (second ? .10 : .085) * tuck + .017 * reach;
  return {progress, catchWeight, open, tuck, sway, reach, lift, bend, second};
}

/** Pose each stance before the spin blends them. The forward arm drives
 * up on the pop, then sweeps down past the leading knee as the rear arm
 * opens. Keep the gaze ahead of the shoulders and let the wrists trail. */
export function poseSkateAir(rt: SkateRetargeter, stance: number, air: ReturnType<typeof skateAirMotion>,
    lengths: Record<string, number>): void {
  const {open, tuck, sway, reach, second} = air;
  const drive = second ? 1 : .62;
  const joint = (id: string) => rt.rig.jointsById.get(id)!.node;
  const twist = drive * (.18 * open - .27 * tuck) + .055 * sway;
  const fold = .25 * tuck - drive * .13 * open + .04 * reach;
  joint('torsoRoot').rotateX(fold);
  joint('chest').rotateY(stance * twist);
  joint('head').rotateY(-stance * twist * .78);
  joint('head').rotateX(-.62 * fold + .045 * sway);
  const spring = characterElasticityAmplitudes('skate-air');
  lengths['deform.torso.length'] = 1 + spring[0] * (drive * (open - tuck) + .22 * reach);
  for (const side of ['Left','Right'] as const) {
    const lead = (side === 'Left' ? -1 : 1) * stance;
    const arm = joint('shoulder' + side);
    // Turn about the deck's transverse axis in the rider's frame. The
    // retargeted shoulder axes themselves turn substantially in this shot.
    const axis = across.clone().applyQuaternion(relativeRotation(arm.parent, rt.rig.root).invert());
    const sweep = drive * (lead > 0 ? 1.04 * open - .28 * tuck : -.26 * open + 1.24 * tuck)
      + .16 * sway * lead + .09 * reach;
    arm.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, -lead * sweep));
    joint('elbow' + side).rotateX(-drive * (lead > 0 ? .38 * tuck : .29 * open) + .11 * reach);
    joint('wrist' + side).rotateX(.21 * sweep - .13 * sway);
    lengths[`deform.arm.upper.${side.toLowerCase()}.length`] *= 1 + spring[1] * sweep;
    lengths[`deform.arm.lower.${side.toLowerCase()}.length`] *= 1 + spring[2] * sweep;
  }
}

/** The source's ankle height misses both the tilted nose and the rounded
 * shoes. Fit the displayed soles after blending and Character Lab sizing,
 * keeping the fore/aft slide and using the source knees as bend guides. */
export function fitAirFeet(rt: SkateRetargeter, weight: number, tuck: number, vertExit = false): void {
  const {rig, board} = rt;
  const settings = skateboardSettings.value, scale = settings.overallScale;
  const rebound = board.userData.cratePose?.rebound;
  const inverse = board.matrixWorld.clone().invert();
  const along = new THREE.Vector3(0,0,1).transformDirection(board.matrixWorld);
  const normal = new THREE.Vector3(0,1,0).applyQuaternion(relativeRotation(board, rig.root));
  const point = new THREE.Vector3();
  for (const side of ['Left','Right'] as const) {
    const root = rig.jointsById.get('hip' + side)!.node, mid = rig.jointsById.get('knee' + side)!.node;
    const ankle = rig.jointsById.get('ankle' + side)!.node;
    const sole = ankle.getObjectByName('sole-' + side.toLowerCase()) as THREE.Mesh | undefined;
    if (!sole) continue;
    const orientation = relativeRotation(ankle, rig.root);
    const up = new THREE.Vector3(0,1,0).applyQuaternion(orientation);
    const flat = new THREE.Quaternion().setFromUnitVectors(up, normal).multiply(orientation);
    orientation.slerp(flat, weight);
    const align = () => ankle.quaternion.copy(relativeRotation(ankle.parent, rig.root).invert()).multiply(orientation);
    align();
    sole.updateWorldMatrix(true, false);
    const toDeck = new THREE.Matrix4().multiplyMatrices(inverse, sole.matrixWorld);
    const vertices = sole.geometry.attributes.position;
    let gap = Infinity;
    for (let i = 0; i < vertices.count; i++) {
      point.fromBufferAttribute(vertices, i).applyMatrix4(toDeck);
      // A bank off a lid or over the coping can leave a toe over empty
      // space. Only the sole over the grip supports it.
      if ((rebound || vertExit) && (Math.abs(point.x) > settings.deckHalfWidth * scale ||
          point.z < -settings.deckTailLength * scale || point.z > settings.deckNoseLength * scale)) continue;
      const surface = settings.boardToGroundDistance + evaluateSkateboardSurfaceHeight(settings, point.x/scale, point.z/scale);
      gap = Math.min(gap, point.y - scale * surface);
    }
    if (!Number.isFinite(gap)) continue;
    const target = ankle.getWorldPosition(new THREE.Vector3()).applyMatrix4(inverse);
    target.y += (.004 - gap) * weight;
    // Open the knees over their respective shoes as the board draws up.
    const pole = mid.getWorldPosition(new THREE.Vector3()).addScaledVector(along, .65 * target.z * tuck);
    target.applyMatrix4(board.matrixWorld);
    solveTwoBoneIk({root, mid, end:ankle, target, pole, solveSpace:root.parent!, chainOnly:true, tolerance:.0005});
    align();
  }
}

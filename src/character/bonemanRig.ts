import * as THREE from 'three';
import { SKATE_ARM_REACH_LIMIT } from '../animation/elasticity';
import { PROCEDURAL_SHIN_LENGTH, PROCEDURAL_THIGH_LENGTH } from '../legRig';
import { Tail } from '../tail';
import { createCartoonGlove, type CartoonGloveRig, type CartoonGloveSide } from './cartoonGlove';
import { createMeshyHead, MESHY_HEAD_DEFAULT_GAP, MESHY_HEAD_EYE_CENTER_Y, MESHY_HEAD_VISUAL_CENTER_Y } from './meshyHead';
import { createMeshyShorts } from './meshyShorts';
import { createMeshyTorso, MESHY_TORSO_BOTTOM_Y, MESHY_TORSO_CHEST_Y, MESHY_TORSO_NECK_Y, MESHY_TORSO_SPINE_Y } from './meshyTorso';
import { createProceduralFootwear, type ProceduralFootwearComponent } from './proceduralFootwear';
import { createRivalHead, createRivalShirt, attachRivalShorts } from './rival';
import { createStretchableBone, type StretchableBoneComponent } from './stretchableBone';

interface Leg {
  hip: THREE.Bone;
  knee: THREE.Bone;
  ankle: THREE.Bone;
  toe: THREE.Bone;
  thigh: StretchableBoneComponent;
  shin: StretchableBoneComponent;
}

interface Arm {
  clavicle: THREE.Bone;
  shoulder: THREE.Bone;
  elbow: THREE.Bone;
  wrist: THREE.Bone;
  handRestOrientation: THREE.Group;
  glove: CartoonGloveRig;
  upperArm: StretchableBoneComponent;
  forearm: StretchableBoneComponent;
}

/** A complete shoulder-to-fingertip chain, also used for close-ups of
 * a grip that stays on scenery through a cut to another shot. */
export function createBonemanArm(anatomicalSide: CartoonGloveSide, boneClay: THREE.Material,
  white: THREE.Material, ink: THREE.Material) {
  const side = anatomicalSide === 'left' ? 1 : -1;
  const arm = new THREE.Bone();
  arm.name = `shoulder-${anatomicalSide}`;
  arm.userData.anatomicalSide = anatomicalSide;
  arm.position.set(side * 0.2, 0, 0); // world rest remains (±0.3, 1.22, 0)
  const elbowJoint = new THREE.Bone();
  elbowJoint.name = `elbow-${anatomicalSide}`;
  elbowJoint.userData.anatomicalSide = anatomicalSide;
  elbowJoint.position.y = -0.22;
  arm.add(elbowJoint);
  const upperArmBone = createStretchableBone({
    id: `upper-arm-${anatomicalSide}`,
    maxScale: 1.58 * SKATE_ARM_REACH_LIMIT,
    length: 0.22,
    knobRadius: 0.043,
    knobTwist: side * 0.08,
    material: boneClay,
    surface: 'ivory-bone',
    mirrorX: anatomicalSide === 'right',
  });
  arm.add(upperArmBone.root);
  const wrist = new THREE.Bone();
  wrist.name = `wrist-${anatomicalSide}`;
  wrist.userData.anatomicalSide = anatomicalSide;
  wrist.position.y = -0.195;
  elbowJoint.add(wrist);
  const lowerArmBone = createStretchableBone({
    id: `lower-arm-${anatomicalSide}`,
    maxScale: 1.58 * SKATE_ARM_REACH_LIMIT,
    length: 0.195,
    knobRadius: 0.039,
    knobTwist: -side * 0.06,
    material: boneClay,
    surface: 'ivory-rattle',
    mirrorX: anatomicalSide === 'right',
  });
  elbowJoint.add(lowerArmBone.root);
  const glove = createCartoonGlove(anatomicalSide, {
    glove: white,
    stitch: ink,
  });
  // Persistent Character Lab wrist orientation lives on a non-bone mount.
  // Authored wrist tracks still own the conventional wrist bone, while
  // this presentation-only layer composes afterward and mirrors yaw/roll.
  const handRestOrientation = new THREE.Group();
  handRestOrientation.name = `hand-rest-orientation-${anatomicalSide}`;
  handRestOrientation.userData.anatomicalSide = anatomicalSide;
  // Palms face medially at rest while both thumbs point rider-forward.
  // Character Lab yaw/roll are offsets composed over this authored base.
  handRestOrientation.rotation.y = -side * Math.PI / 2;
  wrist.add(handRestOrientation);
  handRestOrientation.add(glove.root);
  return { shoulder: arm, upperArm: upperArmBone, elbow: elbowJoint, wrist, handRestOrientation, glove, forearm: lowerArmBone };
}

export type BonemanRig = ReturnType<typeof createBonemanRig>;

/** The rider's actual bind hierarchy and surfaces. No board, player state, effects,
 * input or settings subscriptions. Each cast member owns its bones and skins. */
export function createBonemanRig(rivalColor: string | null = null) {
  const lower = {} as Record<CartoonGloveSide, Leg>;
  const arms = {} as Record<CartoonGloveSide, Arm>;
  const stretchableBones: StretchableBoneComponent[] = [];
  const proceduralFootwear: ProceduralFootwearComponent[] = [];
  const riderG = new THREE.Group();
  riderG.name = 'procedural-rider';

  // Boneman uses a conventional humanoid rig.
  // Hip pivots sit at ±0.115 under hips@0.71, with pelvis-rooted spine,
  // clavicle/arm chains, neck/head, foot/toe chains, and stable sockets.
  // Flat-shaded solid materials
  // give the PS2 facet look; canvases only where cloth needs a print.
  const INK = new THREE.MeshLambertMaterial({ color: 0x17181c }); // glove stitches
  const BONE_CLAY = rivalColor ? new THREE.MeshLambertMaterial({name:'rival-bone',color:0xe8dcc7,flatShading:true}) : new THREE.MeshPhysicalMaterial({
    name: 'character-bone-clay',
    color: 0xe8dcc7,
    roughness: 0.7,
    metalness: 0,
    clearcoat: 0.2,
    clearcoatRoughness: 0.75,
    // The Meshy sources carry face normals. GPU derivative normals follow
    // the shaft-thickness morph without stale highlights.
    flatShading: true,
  });

  // Legs: hip, knee, and ankle pivots. The foot is a rigid child of the
  // ankle, so future clips can plant and roll it without breaking the shin.
  const legs = new THREE.Bone();
  legs.name = 'hips';
  legs.position.y = MESHY_TORSO_BOTTOM_Y;
  for (const side of [-1, 1]) {
    // Rider-local forward is +Z, so +X is his anatomical left. The outer
    // Player group turns the finished rig toward world -Z at spawn.
    const anatomicalSide = side === 1 ? 'left' : 'right';
    const leg = new THREE.Bone(); // upper-leg bone — syncVisual writes rot + pos
    leg.name = `hip-${anatomicalSide}`;
    leg.userData.anatomicalSide = anatomicalSide;
    leg.position.x = side * 0.115;
    legs.add(leg);
    const upperLegBone = createStretchableBone({
      id: `upper-leg-${anatomicalSide}`,
      length: PROCEDURAL_THIGH_LENGTH,
      knobRadius: 0.057,
      knobTwist: side * 0.06,
      material: BONE_CLAY,
      surface: 'ivory-rattle',
      mirrorX: anatomicalSide === 'right',
    });
    leg.add(upperLegBone.root);
    // The thigh surface clips through the fitted shorts during deep poses.
    // Keep the complete stretch component alive for authored length,
    // diagnostics and future surface swaps; hide only its render subtree.
    upperLegBone.root.visible = !!rivalColor;
    upperLegBone.root.userData.presentationHidden = !rivalColor;
    stretchableBones.push(upperLegBone);
    // Knee group pivots where the thigh ends; the lower leg keeps its full
    // length through every pose and swings conventionally from this hinge.
    const knee = new THREE.Bone();
    knee.name = `knee-${anatomicalSide}`;
    knee.userData.anatomicalSide = anatomicalSide;
    knee.position.y = -PROCEDURAL_THIGH_LENGTH;
    leg.add(knee);
    const lowerLegBone = createStretchableBone({
      id: `lower-leg-${anatomicalSide}`,
      length: PROCEDURAL_SHIN_LENGTH,
      knobRadius: 0.052,
      knobTwist: -side * 0.04,
      material: BONE_CLAY,
      surface: 'ivory-bone-rattle-hybrid',
      mirrorX: anatomicalSide === 'right',
    });
    knee.add(lowerLegBone.root);
    stretchableBones.push(lowerLegBone);
    // Ankle at the shoe collar. The contact children retain their original
    // authored coordinates, so replacing the visible footwear cannot move
    // the sole plane or its heel/foot/toe animation targets.
    const ankle = new THREE.Bone();
    ankle.name = `ankle-${anatomicalSide}`;
    ankle.userData.anatomicalSide = anatomicalSide;
    ankle.position.y = -PROCEDURAL_SHIN_LENGTH;
    knee.add(ankle);
    const footSocket = new THREE.Object3D();
    footSocket.name = `socket-foot-${anatomicalSide}`;
    footSocket.position.set(0, -0.05, 0.065); // centre of the sole's contact plane
    footSocket.userData.contactNormal = [0, 1, 0];
    ankle.add(footSocket);
    const heelSocket = new THREE.Object3D();
    heelSocket.name = `socket-heel-${anatomicalSide}`;
    heelSocket.position.set(0, -0.05, -0.07);
    heelSocket.userData.contactNormal = [0, 1, 0];
    ankle.add(heelSocket);
    // A real toe bone finishes the conventional leg chain. The rigid shoe
    // remains on the foot/ankle bone, so adding articulation is silhouette
    // neutral until a clip deliberately rolls the toes.
    const toe = new THREE.Bone();
    toe.name = `toe-${anatomicalSide}`;
    toe.userData.anatomicalSide = anatomicalSide;
    toe.position.set(0, -0.05, 0.16);
    ankle.add(toe);
    const toeSocket = new THREE.Object3D();
    toeSocket.name = `socket-toe-${anatomicalSide}`;
    toeSocket.position.set(0, 0, 0.04);
    toeSocket.userData.contactNormal = [0, 1, 0];
    toe.add(toeSocket);
    lower[anatomicalSide] = { hip: leg, knee, ankle, toe, thigh: upperLegBone, shin: lowerLegBone };
  }
  riderG.add(legs);
  for (const side of ['left', 'right'] as const) {
    const { knee, ankle } = lower[side];
    proceduralFootwear.push(createProceduralFootwear({ knee, ankle, side }));
  }
  const shortsHipLeft = lower.left.hip, shortsHipRight = lower.right.hip;
  if (rivalColor) attachRivalShorts(legs, shortsHipLeft, shortsHipRight);
  const meshyShorts = rivalColor ? null : createMeshyShorts({
    mount: riderG,
    hips: legs,
    hipLeft: shortsHipLeft,
    hipRight: shortsHipRight,
  });

  // Tail: the kangaroo signature. ONE skinned tube on a simulated chain
  // (src/tail.ts) — it chases the pose the animation asks for, but arrives
  // late, under gravity, and stops short of her own body. Parented to the
  // pelvis bone (NOT either upper leg) so leg articulation never drags it.
  const tail = new Tail();
  tail.root.name = 'tail-root';
  // Attach point placed by hand in the studio. It sits FORWARD of the hip
  // pivot, inside him rather than off his back. With bury at 0 this point is
  // where the tube actually starts, so it has to be under the skin on its
  // own — which it is, and the neck pinch (see restRadius) makes the opening
  // small enough that nothing shows through from any angle.
  // Rebased from rider-local y=0.65 after moving the branch under hips@0.71.
  tail.root.position.set(0, -0.06, 0.075);
  legs.add(tail.root);

  // The conventional torso starts at the pelvis. Child offsets are rebased
  // from the old rider-space positions, so the neutral rendered silhouette
  // is unchanged while bends now pivot from an anatomical waist.
  const upper = new THREE.Bone();
  upper.name = 'torso-root';
  upper.position.y = 0;
  const spine = new THREE.Bone();
  spine.name = 'spine';
  spine.position.y = MESHY_TORSO_SPINE_Y - legs.position.y;
  upper.add(spine);
  const CLAVICLE_Y = 1.22;
  const chest = new THREE.Bone();
  chest.name = 'chest';
  chest.position.y = MESHY_TORSO_CHEST_Y - MESHY_TORSO_SPINE_Y;
  spine.add(chest);
  const neck = new THREE.Bone();
  neck.name = 'neck';
  neck.position.y = MESHY_TORSO_NECK_Y - MESHY_TORSO_CHEST_Y;
  chest.add(neck);

  // The semantic head pivot remains conventional and owns all authored
  // look/impact motion. The imported surface is rebased with its lowest
  // point at this pivot, so the local head offset is a literal air gap.
  const head = new THREE.Bone();
  head.name = 'head';
  head.position.y = MESHY_HEAD_DEFAULT_GAP;
  neck.add(head);
  // Profile scale, gap/forward placement and neutral pitch live below the
  // semantic bone. Animation Studio therefore edits a pristine `head`
  // transform while this non-rig mount composes the selected surface's
  // baseline afterward across every animation.
  const headPresentation = new THREE.Group(); // profile-only child; never an animation joint
  headPresentation.name = 'head-presentation';
  head.add(headPresentation);
  const lookSocket = new THREE.Object3D();
  lookSocket.name = 'socket-look';
  lookSocket.position.set(0, MESHY_HEAD_EYE_CENTER_Y, 0.19);
  lookSocket.userData.forward = [0, 0, 1];
  headPresentation.add(lookSocket);
  const visualCenter = new THREE.Object3D();
  visualCenter.name = 'socket-head-visual-center';
  visualCenter.position.y = MESHY_HEAD_VISUAL_CENTER_Y;
  headPresentation.add(visualCenter);
  const meshyHead = rivalColor ? null : createMeshyHead();
  headPresentation.add(meshyHead ? meshyHead.mesh : createRivalHead(rivalColor!));

  // Retain empty auxiliary nodes so saved clips and procedural driver IDs
  // remain migratable even though the monolithic skull owns the silhouette.
  for (const e of [-1, 1]) {
    const anatomicalSide = e === 1 ? 'left' : 'right';
    const ear = new THREE.Group();
    ear.name = `ear-${anatomicalSide}`;
    ear.position.set(e * 0.095, 0.135, -0.02);
    ear.rotation.set(-0.15, 0, -e * 0.42);
    headPresentation.add(ear);
  }
  const ponyA = new THREE.Group();
  ponyA.name = 'ponytail-base';
  ponyA.position.set(0, 0.175, -0.145);
  ponyA.rotation.x = 1.2;
  headPresentation.add(ponyA);
  const ponyB = new THREE.Group();
  ponyB.name = 'ponytail-tip';
  ponyB.position.y = -0.21;
  ponyB.rotation.x = 0.5;
  ponyA.add(ponyB);

  // Arms: clavicle → upper arm → lower arm → hand, with a named grip socket
  // below each hand. The arm geometry still hangs down in the bind pose; a
  // separate canonical T-pose is published below for retargeting.
  const GLOVE_WHITE = new THREE.MeshLambertMaterial({ color: 0xeee8dc, flatShading: true });
  for (const side of [-1, 1]) {
    // Rider-local forward is +Z, so +X is his anatomical left. The outer
    // Player group turns the finished rig toward world -Z at spawn.
    const anatomicalSide = side === 1 ? 'left' : 'right';
    const clavicle = new THREE.Bone();
    clavicle.name = `clavicle-${anatomicalSide}`;
    clavicle.userData.anatomicalSide = anatomicalSide;
    clavicle.position.set(side * 0.1, CLAVICLE_Y - MESHY_TORSO_CHEST_Y, 0);
    chest.add(clavicle);
    const arm = createBonemanArm(anatomicalSide, BONE_CLAY, GLOVE_WHITE, INK);
    clavicle.add(arm.shoulder);
    stretchableBones.push(arm.upperArm, arm.forearm);
    arms[anatomicalSide] = { clavicle, ...arm };
  }
  legs.add(upper);
  const clavicleLeft = arms.left.clavicle, clavicleRight = arms.right.clavicle;
  const rivalShirt = rivalColor ? createRivalShirt({ mount: riderG, torsoRoot: upper, spine, chest, neck }, rivalColor) : null;
  const meshyTorso = rivalColor ? null : createMeshyTorso({
    mount: riderG,
    torsoRoot: upper,
    spine,
    chest,
    neck,
    clavicleLeft,
    clavicleRight,
  });
  return {
    riderG, legs, upper, spine, chest, neck, head, headPresentation, lookSocket, visualCenter,
    ponyA, ponyB, tail, lower, arms, stretchableBones, proceduralFootwear,
    meshyHead, meshyShorts, meshyTorso, rivalShirt,
  };
}

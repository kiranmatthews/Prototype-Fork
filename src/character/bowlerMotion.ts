import * as THREE from 'three';
import { characterElasticityAmplitudes } from '../animation/elasticity';
import type { Arm, BowlerPose, InsertArm, Point } from './bowlerClips';
import { createBonemanArm, createBonemanRig } from './bonemanRig';
import { BowlerSkull, lightBowler } from './bowlerSkull';
import {
  blendCartoonGlovePose, CARTOON_GLOVE_POSES, removeProceduralCartoonGloveSurface,
  setCartoonGlovePose, type CartoonGloveSide,
} from './cartoonGlove';
import { CharacterProportionLayer } from './proportionLayer';
import {
  attachAndSyncRiggedCartoonHandPair, loadRiggedCartoonHandPair, type RiggedCartoonHandPair,
} from './riggedCartoonHand';
import { DEFAULT_CHARACTER_PROPORTIONS as profile } from './settings';
import { setStretchableBoneLength, type StretchableBoneComponent } from './stretchableBone';

const { degToRad: rad, smoothstep: ease } = THREE.MathUtils;
const V = THREE.Vector3, Q = THREE.Quaternion;
const sides = ['left', 'right'] as const;
const up = new V(0, 1, 0), across = new V(1, 0, 0);
const [trunk, upperArm, forearm, thigh, shin] = characterElasticityAmplitudes('bowler');
// The keys have a 4.2 m ankle-to-sole drop. Scale once at bind time.
// Every subsequent change of reach is solved inside the skeleton.
const SIZE = 4.2 / (.05 * profile.footSize);

function rotation([x, y, z]: Point): THREE.Quaternion {
  return new Q().setFromEuler(new THREE.Euler(rad(x), rad(y), rad(z), 'YXZ'));
}

// Two-bone IK. Keep the contact fixed if the root moves, let the joint
// open towards its pole and share the remaining reach between the shafts.
// Blend through straight extension to avoid a one-frame elbow/knee pop.
function bend(a: THREE.Vector3, b: THREE.Vector3, pole: THREE.Vector3, length: number,
  split: number, near: number, far = near): THREE.Vector3 {
  const line = b.clone().sub(a);
  const reach = line.length();
  const ratio = THREE.MathUtils.clamp(split + .24 * (near - far), .4, .6);
  const mid = a.clone().addScaledVector(line, ratio);
  line.normalize();
  pole.sub(mid).addScaledVector(line, -pole.dot(line));
  const wanted = length * (1 + .52 * (near + far));
  const spare = Math.max(0, wanted - reach);
  const amount = Math.sqrt(spare * (spare + 2 * reach) + 64) * .5;
  return mid.addScaledVector(pole, amount / Math.sqrt(pole.lengthSq() + 9));
}

function frame(y: THREE.Vector3, z: THREE.Vector3): THREE.Quaternion {
  y.normalize();
  const x = new V().crossVectors(y, z);
  if (x.lengthSq() < 1e-6) x.crossVectors(y, Math.abs(y.x) < .9 ? across : up);
  x.normalize();
  return new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new V().crossVectors(x, y)));
}

// The limb's -Y axis meets the next pivot. In particular the cuff, foot
// sockets and tips are children of the solved joints, never scaled shafts.
function segment(from: THREE.Vector3, to: THREE.Vector3, parent: THREE.Quaternion,
  joint: THREE.Bone, next: THREE.Bone, surface: StretchableBoneComponent): THREE.Quaternion {
  const y = from.clone().sub(to);
  const length = setStretchableBoneLength(surface, y.length() / SIZE);
  const q = frame(y, new V().crossVectors(across, y));
  joint.quaternion.copy(parent).invert().multiply(q);
  next.position.set(0, -length, 0);
  return q;
}

/** Load as the sky lights, extend into the echo, then come to rest. The
 * absolute time within a stroke makes pauses and checkpoint replay exact. */
function spring(t: number): number {
  return -.75 - .25 * ease(t, 0, .1) + 1.45 * ease(t, .1, .36)
    - .56 * ease(t, .36, .55) + .11 * ease(t, .55, .74);
}

function palm(direction: THREE.Vector3, facing: THREE.Vector3): THREE.Quaternion {
  // -Y along the fingers, -Z out of the palm. +Z carries Boneman's X.
  return frame(direction.clone().negate(), facing.clone().negate());
}

// Independent grips carry scenery through a cut. They only need the
// existing shoulder-to-fingertip chains, never a second body.
function propArm(side: CartoonGloveSide, clay: THREE.Material) {
  const arm = createBonemanArm(side, clay, new THREE.MeshLambertMaterial({ color: 0xeee8dc }),
    new THREE.MeshLambertMaterial({ color: 0x17181c }));
  arm.handRestOrientation.quaternion.identity();
  const root = new THREE.Group();
  root.name = 'Bowler grip • ' + side;
  root.scale.setScalar(SIZE);
  root.userData.visualOnly = root.userData.noShadow = true;
  root.add(arm.shoulder);
  return { ...arm, root };
}

/** One performer's own skeleton. Positions are solved in the metre frame of
 * the shot, then converted to parent-relative rotations down the bind chain. */
export class BowlerMotion {
  readonly rig = createBonemanRig();
  readonly light = new THREE.Uniform(.8);
  readonly skull = new BowlerSkull(this.rig.meshyHead!.mesh, this.light);
  readonly ready: Promise<void>;
  private hands?: RiggedCartoonHandPair;
  private readonly ring = new THREE.Mesh(new THREE.TorusGeometry(.0255, .006, 10, 32),
    new THREE.MeshStandardMaterial({ color: 0x9545df, emissive: 0x320853, roughness: .35 }));
  private readonly propRing = this.ring.clone();
  private readonly props = {
    left: propArm('left', this.rig.arms.left.forearm.shaft.material as THREE.Material),
    right: propArm('right', this.rig.arms.right.forearm.shaft.material as THREE.Material),
  };
  private propHands?: RiggedCartoonHandPair;
  private readonly skins = new Set<THREE.Skeleton>();
  private readonly materials = new Map<THREE.Material, THREE.Material>();
  private readonly surfaces = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  // The imported surfaces use face normals. Use derivative normals for
  // the silhouette as well, even on the meshes with no normal attribute.
  private readonly shade = new THREE.MeshLambertMaterial({
    color: 0x0b091a, emissive: 0x100d21, fog: false, flatShading: true,
  });
  private shadow = false;
  private disposed = false;

  constructor() {
    const r = this.rig;
    r.tail.dispose();
    new CharacterProportionLayer(r.riderG).apply({ ...profile, handSize: 1.1 }, { upperArmRestAngleWeight: 0 });
    r.riderG.scale.setScalar(SIZE);
    r.headPresentation.position.setScalar(0);
    r.headPresentation.quaternion.identity();
    r.headPresentation.scale.setScalar(1);
    r.visualCenter.position.setScalar(0);
    for (const side of sides) {
      r.arms[side].handRestOrientation.quaternion.identity();
      // Seat the shoulder knobs in the armholes at full extension. In long
      // strides the knee can clear the hem, so show the thigh under it too.
      r.arms[side].shoulder.position.x = (side === 'left' ? 1 : -1) * .092;
      r.lower[side].thigh.root.visible = true;
    }
    this.ring.name = 'The bowler’s ring';
    r.arms.right.glove.root.add(this.ring);
    this.props.right.glove.root.add(this.propRing);
    lightBowler(this.shade, this.light, true);
    this.prepare(r.riderG);
    for (const side of sides) this.prepare(this.props[side].root, true);
    this.ready = Promise.all([this.installHands(false), this.installHands(true)]).then(() => {});
  }

  // All player surface caches stay untouched, including fog and shadow flags.
  private prepare(root: THREE.Object3D, prop = false): void {
    const isolate = (source: THREE.Material) => {
      if (source === this.skull.mesh.material) return source;
      let m = this.materials.get(source);
      if (!m) {
        m = source.clone();
        if ('fog' in m) m.fog = false;
        lightBowler(m, this.light);
        this.materials.set(source, m);
      }
      return m;
    };
    root.traverse(o => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.userData.visualOnly = mesh.userData.noShadow = true;
      mesh.userData.authoredFog = false;
      mesh.castShadow = mesh.receiveShadow = false;
      mesh.raycast = () => {};
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(isolate) : isolate(mesh.material);
      if (mesh instanceof THREE.SkinnedMesh) this.skins.add(mesh.skeleton);
      if (!prop) this.surfaces.set(mesh, mesh.material);
    });
  }

  private async installHands(prop: boolean): Promise<void> {
    if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') return;
    try {
      const pair = await loadRiggedCartoonHandPair();
      if (this.disposed) return;
      const arms = prop ? this.props : this.rig.arms;
      attachAndSyncRiggedCartoonHandPair(pair, arms.left.glove, arms.right.glove);
      for (const side of sides) {
        removeProceduralCartoonGloveSurface(arms[side].glove);
        this.prepare(pair[side].root, prop);
        // A stationary grip (in particular the room on the other side
        // of the course) must not submit both skins in every frame. The
        // whole finger sweep lives within a palm's length of the bind pose.
        for (const mesh of pair[side].meshes) {
          mesh.geometry.computeBoundingSphere();
          mesh.boundingSphere = mesh.geometry.boundingSphere!.clone();
          mesh.boundingSphere.radius *= 3;
          mesh.frustumCulled = true;
        }
      }
      if (prop) this.propHands = pair;
      else this.hands = pair;
      this.fitRing(prop);
    } catch (error) {
      // The same articulated glove fallback as the player.
      console.warn('Bowler hand surfaces unavailable', error);
    }
  }

  pose(shot: BowlerPose, time: number): void {
    const { body: b, face } = shot, r = this.rig;
    const dark = !!shot.shadow;
    if (this.shadow !== dark) {
      for (const [mesh, material] of this.surfaces) mesh.material = dark ? this.shade : material;
      this.shadow = dark;
    }
    r.meshyShorts!.mesh.visible = r.meshyTorso!.mesh.visible = !!b;
    r.head.visible = !!face;
    r.upper.visible = true;
    const accent = shot.accent ?? .18;
    const weight = shot.carryThrough ? ease(time, 0, .18) : 1;
    const springAt = (delay: number) => weight * spring(time - delay - (accent - .18) * .45);
    const load = springAt(0), trail = springAt(.07), burst = shot.scatter ?? 0;
    const hips = new V().fromArray(b?.hips ?? [0, 0, 0]);
    const neck = new V().fromArray(b?.neck ?? [0, 0, 0]);
    const hipsQ = new Q(), chestQ = new Q();
    if (b) {
      const axis = neck.clone().sub(hips);
      hips.y += 28 * thigh * load;
      neck.addScaledVector(axis, trunk * springAt(.03));
      // Counter-rotate the pelvis, bend from the lumbar spine and carry
      // the shoulder line with the chest. The last link meets the collar.
      const twist = rad(b.twist), y = axis.clone().normalize();
      const side = across.clone().applyAxisAngle(up, twist);
      const upperQ = frame(up.clone().lerp(y, .65), new V().crossVectors(side, y));
      hipsQ.setFromAxisAngle(up, -.33 * twist).slerp(upperQ, .26);
      const spineQ = frame(y, new V().crossVectors(side, y));
      const length = neck.distanceTo(hips) / SIZE;
      const chestLength = (length - .11) * (.24 / .505);
      const last = neck.clone().sub(hips).divideScalar(SIZE)
        .addScaledVector(up.clone().applyQuaternion(upperQ), -.11)
        .addScaledVector(y, -chestLength);
      r.chest.position.y = chestLength;
      r.neck.position.y = last.length();
      chestQ.copy(frame(last, new V().crossVectors(side, last)));
      r.upper.quaternion.copy(hipsQ).invert().multiply(upperQ);
      r.spine.quaternion.copy(upperQ).invert().multiply(spineQ);
      r.chest.quaternion.copy(spineQ).invert().multiply(chestQ);
      for (const side of sides) r.arms[side].clavicle.position.y = r.neck.position.y * (.16 / .265);
    } else {
      r.upper.quaternion.identity();
      r.spine.quaternion.identity();
      r.chest.quaternion.identity();
      hips.y = -(r.spine.position.y + r.chest.position.y + r.neck.position.y) * SIZE;
    }
    r.legs.position.copy(hips).divideScalar(SIZE);
    r.legs.quaternion.copy(hipsQ);
    r.upper.position.setScalar(0);

    if (face) {
      const radius = shot.radius ?? 15.5;
      const look = rotation(face);
      const center = shot.head ? new V(...shot.head)
        : new V(0, radius * .66, 2).applyQuaternion(look).add(neck);
      r.head.position.copy(center).sub(neck).applyQuaternion(chestQ.clone().invert()).divideScalar(SIZE);
      r.head.quaternion.copy(chestQ).invert().multiply(look);
      this.skull.fit(radius / SIZE);
      r.lookSocket.position.set(0, -.09, .72).multiplyScalar(radius / SIZE);
      this.skull.pose((shot.jaw ?? 0) + 3 * trail, shot.wink ?? 0, shot.heat ?? 1.75);
    }

    for (const side of sides) {
      const leg = r.lower[side], arm = r.arms[side];
      const sign = side === 'left' ? 1 : -1, step = sign > 0 ? b?.legL : b?.legR;
      leg.hip.visible = !!step;
      leg.thigh.root.visible = true;
      arm.shoulder.visible = !!b;
      arm.upperArm.root.visible = true;
      if (!b) continue;
      if (step) {
        const origin = leg.hip.position.clone().multiplyScalar(SIZE).applyQuaternion(hipsQ).add(hips);
        const ankle = new V(...step.ankle);
        const pole = step.pole ? new V(...step.pole) : hips.clone().add(new V(sign * 15, -12, 31));
        const knee = step.knee ? new V(...step.knee) : bend(origin, ankle, pole, 39, .49, shin * load);
        const thighQ = segment(origin, knee, hipsQ, leg.hip, leg.knee, leg.thigh);
        // The upper half of the thigh is inside the shorts. Keep the
        // exposed stretch surface seated at the knee in a deep lunge.
        leg.thigh.root.position.y = leg.knee.position.y * .45;
        leg.thigh.root.scale.y = .55;
        const shinQ = segment(knee, ankle, thighQ, leg.knee, leg.ankle, leg.shin);
        leg.ankle.quaternion.copy(shinQ).invert().multiply(rotation(step.angles));
        const shoe = r.proceduralFootwear[sign > 0 ? 0 : 1];
        shoe.sock.position.y = leg.ankle.position.y + .035;
        shoe.cuff.position.y = leg.ankle.position.y + .063;
      }
      arm.shoulder.position.set(sign * .092, 0, 0);
      const shoulder = arm.clavicle.position.clone().add(arm.shoulder.position);
      shoulder.y -= r.neck.position.y;
      shoulder.multiplyScalar(SIZE).applyQuaternion(chestQ).add(neck);
      const control = b[side];
      const wrist = new V(...control.wrist);
      const elbow = control.elbow ? new V(...control.elbow) : control.gesture === 'pinch' ? new V(...control.pole)
        : bend(shoulder, wrist, new V(...control.pole), 35, .51, upperArm * load, forearm * trail);
      const armQ = segment(shoulder, elbow, chestQ, arm.shoulder, arm.elbow, arm.upperArm);
      const foreQ = segment(elbow, wrist, armQ, arm.elbow, arm.wrist, arm.forearm);
      this.orientHand(side, control, foreQ, wrist.sub(elbow));
    }
    const stretch = (side: CartoonGloveSide) => -r.lower[side].knee.position.y / (r.lower[side].thigh.baseLength * profile.thighLength);
    r.meshyShorts!.setLegStretch(b?.legL ? stretch('left') : 1, b?.legR ? stretch('right') : 1);
    if (burst > 0) this.breakApart(burst);
  }

  /** The impact travels down from the collar. Sample every piece before
   * moving its parent, then solve back from independent ballistic paths.
   * Otherwise a spinning elbow slings the hand through a second arc. */
  private breakApart(time: number): void {
    const r = this.rig, root = r.riderG;
    root.updateWorldMatrix(true, true);
    const inverse = root.matrixWorld.clone().invert();
    const pieces = new Map<THREE.Bone, THREE.Matrix4>();
    const scatter = (bone: THREE.Bone, delay: number, velocity: Point, spin: Point) => {
      const t = Math.max(0, time - delay);
      const matrix = new THREE.Matrix4().multiplyMatrices(inverse, bone.matrixWorld);
      const p = new V().setFromMatrixPosition(matrix).addScaledVector(new V(...velocity), t / SIZE);
      p.y -= 48 * t * t / SIZE;
      const [x, y, z] = spin;
      matrix.premultiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x * t, y * t, z * t)));
      pieces.set(bone, matrix.setPosition(p));
    };
    scatter(r.upper, 0, [-4, 60, -6], [-.4, -.8, .53]);
    for (const side of sides) {
      const k = side === 'left' ? 1 : -1;
      const arm = r.arms[side], leg = r.lower[side];
      scatter(arm.shoulder, .06, [k * 22, 47 + k * 7, -8], [1.6, k, k * -1.4]);
      scatter(arm.elbow, .02, [k * 41, 56 - k * 8, 9], [-2.8, k * 1.2, k * -3]);
      scatter(arm.wrist, 0, [k * 47, 68 - k * 12, k * 17], [4, -1.1, k * 2.4]);
      scatter(leg.knee, .28, [k * 24, 38, k * 9], [k * -2, .3, k * -2.4]);
      scatter(leg.ankle, .41, [k * 35, 36 - k * 6, 17], [3, 0, k * 2]);
    }
    // Parent before child. Keep each segment's own bind scale intact.
    for (const [bone, matrix] of pieces) {
      const parent = bone.parent!;
      parent.updateWorldMatrix(true, false);
      matrix.premultiply(root.matrixWorld).premultiply(parent.matrixWorld.clone().invert());
      matrix.decompose(bone.position, bone.quaternion, new V());
    }
  }

  private orientHand(side: CartoonGloveSide, key: Arm, parent: THREE.Quaternion,
    axis: THREE.Vector3, prop = false): void {
    const { glove, wrist } = (prop ? this.props : this.rig.arms)[side];
    const sign = side === 'left' ? 1 : -1;
    const direction = key.fingers ? new V(...key.fingers) : axis;
    const facing = key.palm ? new V(...key.palm) : new V(-sign, .23, .22);
    wrist.quaternion.copy(parent).invert().multiply(palm(direction, facing));
    wrist.scale.setScalar(key.size ?? (key.gesture === 'pinch' ? 1.2245 : 1.1));
    let pose = blendCartoonGlovePose(CARTOON_GLOVE_POSES.open, CARTOON_GLOVE_POSES.fist, key.curl);
    switch (key.gesture) {
      case 'thumb': pose.thumbCurl = 0; pose.thumbOpposition = 0; break;
      case 'splay': pose.spread = .8; pose.thumbOpposition = .07; break;
      case 'pinch': Object.assign(pose, { middleCurl: .16, outerCurl: .25, spread: .74 }); break;
    }
    if (key.grip) {
      const { weight, curls: [thumbCurl, indexCurl, middleCurl, outerCurl] } = key.grip;
      pose = blendCartoonGlovePose(pose, {
        thumbCurl, indexCurl, middleCurl, outerCurl, thumbOpposition: .05, spread: .28, cup: .15,
      }, weight);
    }
    if (key.gesture === 'point' || key.point) {
      const extend = key.point ?? 1;
      pose.indexCurl += (.02 - pose.indexCurl) * extend;
      pose.middleCurl += (.75 - pose.middleCurl) * extend;
      pose.outerCurl += (.86 - pose.outerCurl) * extend;
    }
    if (key.taps) {
      // The table runs from the little finger to the thumb in +X.
      // Each arc ends on the same plane despite the unequal digit lengths.
      const [outer, middle, index] = key.taps;
      pose.indexCurl = .12 + .318 * index;
      pose.middleCurl = .11 + .237 * middle;
      pose.outerCurl = .14 + .435 * outer;
      pose.spread = .1;
    }
    setCartoonGlovePose(glove, pose);
    if (key.taps) {
      const tap = key.taps[3];
      glove.thumb.metacarpal.rotation.set(-.74 + .21 * tap, 0, .69);
      glove.thumb.proximal.rotation.x = .15 + .26 * tap;
      glove.thumb.distal.rotation.x = .18;
    }
    if (key.support) {
      // Fan the thumb out beside the fingers before a palm takes weight.
      const thumb = glove.thumb, load = key.support;
      thumb.metacarpal.rotation.x = -1.04 * load;
      thumb.metacarpal.rotation.z += (-sign * .83 - thumb.metacarpal.rotation.z) * load;
      thumb.proximal.rotation.x += (.1 - thumb.proximal.rotation.x) * load;
      thumb.distal.rotation.x += (.15 - thumb.distal.rotation.x) * load;
    }
    if (key.gesture === 'thumb') glove.thumb.metacarpal.rotation.z = -sign * 1.42;
    if (key.gesture === 'pinch') {
      // In the opening viewpoint the rider fills the space between these
      // fingertips. Oppose the thumb and uncurl the index before lifting.
      const free = key.release ?? 0, index = glove.fingers.index;
      index.proximal.rotation.set(.387 - .417 * free, 0, -.255 - .415 * free);
      index.middle.rotation.x = 1.049 - .827 * free;
      index.distal.rotation.x = .758 - .584 * free;
      glove.thumb.metacarpal.rotation.set(-.468 + .106 * free, .439 - .055 * free, .57 + .734 * free);
      glove.thumb.proximal.rotation.x = .286 - .136 * free;
      glove.thumb.distal.rotation.x = .623 - .404 * free;
    }
    (prop ? this.propHands : this.hands)?.[side].syncFrom(glove);
    if (side === 'right') this.fitRing(prop);
  }

  /** Follow the actual skinned knuckle, whose bind offsets differ from
   * the semantic sockets even though the fingers share a pose. */
  private fitRing(prop: boolean): void {
    const { root, fingers } = (prop ? this.props : this.rig.arms).right.glove;
    const bones = (prop ? this.propHands : this.hands)?.right.bonesByName;
    const ring = prop ? this.propRing : this.ring;
    const base = bones?.get('finger-index-proximal-right') ?? fingers.index.proximal;
    const mid = bones?.get('finger-index-middle-right') ?? fingers.index.middle;
    const a = root.worldToLocal(base.getWorldPosition(new V()));
    const b = root.worldToLocal(mid.getWorldPosition(new V()));
    ring.position.lerpVectors(a, b, .6);
    ring.quaternion.setFromUnitVectors(new V(0, 0, 1), b.sub(a).normalize());
  }

  grip(parent: THREE.Object3D, side: CartoonGloveSide, key: InsertArm): void {
    const { root } = this.props[side];
    if (root.parent !== parent) parent.add(root);
    this.hand(key, side, true);
  }

  /** Between the lightning and the physical release, only the gripping
   * hand and its arm are lit by the lantern. */
  cropToHand(): void {
    const r = this.rig;
    r.meshyShorts!.mesh.visible = r.meshyTorso!.mesh.visible = r.head.visible = false;
    r.lower.left.hip.visible = r.lower.right.hip.visible = false;
    r.arms.left.shoulder.visible = r.arms.right.upperArm.root.visible = false;
  }

  /** A close-up gives the exact elbow and shoulder. The main rig is
   * placed relative to its neutral neck. A prop arm is in prop space. */
  hand(key: InsertArm, side: CartoonGloveSide = 'right', prop = false): void {
    const r = this.rig, a = (prop ? this.props : r.arms)[side];
    const origin = new V(...key.shoulder), elbow = new V(...key.pole), wrist = new V(...key.wrist);
    a.shoulder.visible = true;
    a.shoulder.position.copy(origin).divideScalar(SIZE);
    if (!prop) {
      a.shoulder.position.sub(r.arms[side].clavicle.position);
      a.shoulder.position.y += r.neck.position.y;
    }
    a.upperArm.root.visible = true;
    const upper = segment(origin, elbow, new Q(), a.shoulder, a.elbow, a.upperArm);
    const q = segment(elbow, wrist, upper, a.elbow, a.wrist, a.forearm);
    this.orientHand(side, key, q, wrist.sub(elbow), prop);
  }

  shoe(ankle: Point, knee: Point, angles: Point, thigh = false): void {
    const r = this.rig, leg = r.lower.left, from = new V(...knee);
    leg.hip.visible = true;
    leg.thigh.root.visible = thigh;
    const origin = from.clone().add(new V(-4, 27, -10));
    r.legs.position.copy(origin).divideScalar(SIZE).sub(leg.hip.position);
    const q = segment(origin, from, new Q(), leg.hip, leg.knee, leg.thigh);
    leg.thigh.root.position.y = 0;
    leg.thigh.root.scale.y = 1;
    const shinQ = segment(from, new V(...ankle), q, leg.knee, leg.ankle, leg.shin);
    leg.ankle.quaternion.copy(shinQ).invert().multiply(rotation(angles));
    const shoe = r.proceduralFootwear[0];
    shoe.sock.position.y = leg.ankle.position.y + .035;
    shoe.cuff.position.y = leg.ankle.position.y + .063;
  }

  dispose(): void {
    this.disposed = true;
    this.rig.riderG.removeFromParent();
    this.skull.dispose();
    this.ring.geometry.dispose();
    this.shade.dispose();
    for (const material of this.materials.values()) material.dispose();
    for (const side of sides) this.props[side].root.removeFromParent();
    for (const skin of this.skins) skin.dispose();
  }
}

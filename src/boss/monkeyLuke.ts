import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { TITAN_END_X, TITAN_STAGE } from '../levels/caldera-vert';
import { legShader, SEA, SPLASH_AT, washShader } from './lukeLagoon';
import { biteShader, enamelShader, LukeTeeth } from './lukeTeeth';
import type { LukePose } from './lukeActing';
import { DROP_LETGO, DROP_SLIP, stroke } from './lukeRecoil';
import type { Side, TitanRig } from './titanRig';

// These pieces were fitted to the rig in tools/monkey-luke. All share one live palette.
// A joint's stretch corrects just its own skin in joint space, never the transform the next
// joint sees. In particular a fist can be compressed without moving its target or its fingers.
const PIECES = ['face', 'mane', 'crown', 'torso', 'coat', 'wrap', 'hand-l', 'hand-r', 'cuff-l', 'cuff-r'] as const;
// The piercing takes the first impulse with the cheek. The bottom of
// the hoop swings past it twice before gravity takes over again.
const swing = stroke([-.041,0],[.009,.087],[.104,.893],[.166,.976],
  [.354,-.714],[.557,.396],[.779,-.186],[.993,.064],[1.232,0]);
const swingTilt = new THREE.Euler();
const scaled = new THREE.Matrix4();
const gaze = new THREE.Vector3();
const chin = new THREE.Vector3(), slide = new THREE.Vector3();
const rotation = new THREE.Quaternion();
// Reused in each synchronous fitting pass. The forearm solve runs inside
// both hand fits, so keep its working points separate from their inputs.
const handFit = {
  invHead: new THREE.Matrix4(), original: new THREE.Matrix4(), correction: new THREE.Matrix4(),
  wrist: new THREE.Vector3(), contact: new THREE.Vector3(), aim: new THREE.Vector3(),
  up: new THREE.Vector3(), across: new THREE.Vector3(), q: new THREE.Quaternion(),
};
const armFit = {
  aim: new THREE.Vector3(), up: new THREE.Vector3(), wrist: new THREE.Vector3(),
  shoulder: new THREE.Vector3(), elbow: new THREE.Vector3(), bend: new THREE.Vector3(),
  local: new THREE.Matrix4(), q: new THREE.Quaternion(),
};

// The outer pads follow the bevel on the lower corners. In deck space, seat
// is the adjustment at the root in metres. The pairs of angles (degrees)
// turn the finger up and in, then fold it back against the face of the slab.
const GRIP = [
  { digit: 'index',  seat: [-.05, .50,-.555], root: [  2.6,15.9], curl: [ 7.9,58.1], tip: .81, roll: 23, give: .23 },
  { digit: 'middle', seat: [-.06, .15,-.934], root: [  1.3,12.3], curl: [15.8,61.7], tip: .74, roll: 24, give: .24 },
  { digit: 'ring',   seat: [-.10, .12,-.34], root: [ -2.1, 8.7], curl: [21.2,60.4], tip: .83, roll: 27, give: .21 },
  { digit: 'pinky',  seat: [-.36,1.26,-.12], root: [-10.9, 5.2], curl: [17.5,49.5], tip: .72, roll: 31, give: .09 },
] as const;

// Seconds from the loss of each grip. Roll the pads out over the bevel
// before lifting the hand. The wrist sinks briefly under the last load.
const slipOut = stroke([-.097,0],[-.066,.037],[-.031,.283],[0,1.17],[.04,3.435],
  [.078,5.21],[.108,5.59],[.165,3.882],[.232,1.31],[.312,.134],[.39,0]);
const rollFree = stroke([-.101,0],[-.04,.026],[-.004,.125],[.015,.274],[.049,.441],
  [.083,.54],[.121,.43],[.175,.16],[.28,0]);
const dipWrist = stroke([-.022,0],[.045,-.51],[.091,-.79],[.159,-.25],[.203,.21],[.276,0]);

export class MonkeyLuke {
  readonly ready: Promise<void>;
  readonly meshes: THREE.SkinnedMesh[] = [];
  private shock = 0;
  readonly palms = { l: new THREE.Vector3(), r: new THREE.Vector3(), fingers: [] as THREE.Vector3[], press: 0 };
  private readonly pads: { index: number; rest: THREE.Vector3 }[] = [];
  private readonly palette: THREE.Skeleton;
  private readonly jaw: number;
  private readonly jawRest: THREE.Quaternion;
  private readonly chinRest = new THREE.Vector3();
  private readonly eyes: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>[] = [];
  private readonly fingerShade = { value: [] as THREE.Vector3[] };
  private readonly sunshade = { value: new THREE.Vector3() };
  private readonly left = { value: new THREE.Vector3() };
  private readonly right = { value: new THREE.Vector3() };
  private readonly palmInRig = new THREE.Matrix4();
  private readonly toDeck = new THREE.Matrix4();
  private readonly joint = new THREE.Matrix4();
  private readonly grain = brushing();
  private readonly heat = { value: new THREE.Vector4() };
  private readonly lastHeat = new THREE.Vector4();
  private readonly nextHeat = new THREE.Vector4();
  private readonly sight = { value: new THREE.Vector4() };
  private readonly lastSight = new THREE.Vector4();
  private readonly nextSight = new THREE.Vector4();
  private readonly attention = { value: new THREE.Vector4(0,0,0,0) };
  private readonly hair = { value: new THREE.Vector3() };
  private readonly rider = { value: new THREE.Vector4(0, 0, 0, 0) };
  private readonly cool = { value: 0 };
  private readonly splash = { value: new THREE.Vector4(-SPLASH_AT, 0, 0, 0) };
  private loose?: LukeTeeth;
  private pose?: LukePose;
  private readonly damage = { value: new THREE.Vector4(0,0,0,0) };
  private readonly mood = { value: new THREE.Vector4(0,0,0,0) };
  private readonly glance = { value: new THREE.Vector3() };
  private readonly wince = { value: new THREE.Vector3() };
  private readonly tissue = { value: new THREE.Vector4() };
  private readonly brows = { value: new THREE.Vector2() };
  private readonly lids = { value: new THREE.Vector4() };
  private readonly dizzy = { value: new THREE.Vector3() };
  private readonly cuff = { value: new THREE.Vector4(0,0,0,0) };
  private readonly cuffAxis = { value: new THREE.Vector3() };
  private readonly cuffNormal = { value: new THREE.Vector3() };
  private readonly sleeve = { value: new THREE.Vector2() };
  private readonly skin = new THREE.ShaderMaterial({
    name: 'Luke · island sunlight',
    uniforms: {
      dilation: { value: new THREE.Vector2() }, pressure: { value: 0 }, tonguePose: { value: new THREE.Vector4() }, restHead: { value: new THREE.Matrix4() },
      hoop: { value: new THREE.Matrix3() },
      landing: { value: new THREE.Vector4() }, stoneFromRig: { value: new THREE.Matrix4() },
      palmL: { value: new THREE.Matrix4() }, palmR: { value: new THREE.Matrix4() },
      damage: this.damage, tissue: this.tissue, heel: { value: 0 }, brows: this.brows, hair: this.hair, headFromRig: { value: new THREE.Matrix4() }, jawShape: { value: new THREE.Vector2() },
      grain: { value: this.grain }, heat: this.heat, cool: this.cool,
      rider: this.rider, wince: this.wince, mood: this.mood, splash: this.splash,
      cuff: this.cuff, sleeve: this.sleeve, cuffAxis: this.cuffAxis, cuffNormal: this.cuffNormal,
      muzzle: this.sunshade, leftHand: this.left, rightHand: this.right, pads: this.fingerShade, rigScale: { value: 1 }, aboveSea: { value: new THREE.Vector3() },
    },
    vertexColors: true, vertexShader: skinVertex, fragmentShader: skinFragment,
  });
  private readonly hands = new THREE.ShaderMaterial({
    name: 'Luke · palms', uniforms: this.skin.uniforms, defines: { PALMS: 1 },
    vertexShader: skinVertex, fragmentShader: skinFragment, vertexColors: true,
  });
  private readonly fringe = new THREE.ShaderMaterial({
    name: 'Luke · guard hairs', uniforms: this.skin.uniforms, defines: { FRINGE: 1 },
    vertexShader: skinVertex, fragmentShader: skinFragment, vertexColors: true,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  private dead = false;

  constructor(private readonly rig: TitanRig) {
    this.skin.uniforms.rigScale.value = rig.size;
    this.fringe.forceSinglePass = true;
    const { bones, boneInverses } = rig.skeleton;
    this.palette = new THREE.Skeleton(bones, boneInverses.map(bind => bind.clone()));
    this.skin.uniforms.restHead.value.copy(boneInverses[bones.indexOf(rig.bone('head'))]).invert();
    for (const side of ['l','r'] as const) {
      const index = bones.indexOf(rig.bone('hand_'+side));
      this.skin.uniforms[side === 'l' ? 'palmL' : 'palmR'].value.copy(boneInverses[index]);
    }
    this.skin.uniforms.stride = { value: rig.stride };
    this.skin.uniforms.pelvis = { value: bones.indexOf(rig.bone('pelvis')) };
    this.jaw = bones.indexOf(rig.bone('jaw'));
    this.jawRest = bones[this.jaw].quaternion.clone();
    this.chinRest.set(0, -.64, 3.26).multiplyScalar(rig.size)
      .applyMatrix4(rig.bone('head').matrixWorld).applyMatrix4(boneInverses[this.jaw]);
    for (const side of ['l', 'r'] as const) {
      // Three centres along each curl, from the large knuckle to the nail.
      // Evaluate them with the skin palette used for drawing, including the
      // way the thumb folds behind the stone. The hit capsules stay untouched.
      for (const finger of ['thumb', 'index', 'middle', 'ring', 'pinky']) {
        for (const [i, y] of [.06, .37, .81].entries()) {
          const index = bones.indexOf(rig.bone(`${finger}_0${i+1}_${side}`));
          const rest = new THREE.Vector3(0, y*rig.size, 0).applyMatrix4(scaled.copy(boneInverses[index]).invert());
          this.pads.push({ index, rest });
          this.palms.fingers.push(new THREE.Vector3(0,-100,0));
          this.fingerShade.value.push(new THREE.Vector3(0,-100,0));
        }
      }
    }
    if (typeof WebGL2RenderingContext === 'undefined') {
      // Simulation, input replay and the offline rest-pose exporter have no renderer.
      this.ready = Promise.resolve();
      return;
    }
    for (const side of ['l','r'] as const) this.makeEye(side);
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    this.ready = Promise.all(PIECES.map(async piece => {
      // Keep a cached pre-fight face (without detachable teeth) or the
      // slimmer palms from being paired with the new performance.
      const revision = piece === 'face' || piece.startsWith('hand-') ? '?v=2' : '';
      const url = `${import.meta.env.BASE_URL}enemies/monkey-luke/${piece}.glb${revision}`;
      const model = (await loader.loadAsync(url)).scene;
      const mesh = model.getObjectByName(piece) as THREE.SkinnedMesh;
      if (!mesh?.isSkinnedMesh || mesh.skeleton.bones.length !== bones.length ||
          mesh.skeleton.bones.some((b, i) => bones[i]?.name !== b.name)) {
        throw new Error(`Monkey Luke: incompatible bind pose in ${piece}`);
      }
      mesh.skeleton.dispose();
      (mesh.material as THREE.Material).dispose();
      if (this.dead) { mesh.geometry.dispose(); return; }
      mesh.removeFromParent();
      mesh.geometry.scale(rig.size, rig.size, rig.size);
      const start = mesh.userData.fringeStart;
      if (start) {
        mesh.geometry.addGroup(0,start,0);
        mesh.geometry.addGroup(start,mesh.geometry.index!.count-start,1);
      }
      const main = piece.startsWith('hand-') ? this.hands : this.skin;
      mesh.material = start ? [main,this.fringe] : main;
      mesh.bind(this.palette, new THREE.Matrix4());
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      if (piece === 'face' && mesh.userData.teeth) this.loose = new LukeTeeth(mesh, rig.object, rig.bone('head'), this.skin);
      if (piece === 'crown') {
        const tags = mesh.geometry.attributes.uv1;
        for (let i=0; i<tags.count; ++i) tags.setY(i,1.75);
      }
      rig.object.add(mesh);
      this.meshes.push(mesh);
    })).then(() => undefined);
  }

  private makeEye(side: Side): void {
    const sign = side === 'l' ? 1 : -1;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 24), new THREE.ShaderMaterial({
      name: 'Luke · amber eyes', vertexShader: eyeVertex, fragmentShader: eyeFragment,
      uniforms: { expression: this.sight, signX: { value: sign }, peek: { value: 0 }, crosses: { value: 0 }, damage: this.damage,
        eyeInRig: { value: new THREE.Matrix4() }, rigScale: this.skin.uniforms.rigScale,
        leftHand: this.left, rightHand: this.right, pads: this.fingerShade,
        mood: this.mood, glance: this.glance, attention: this.attention, dizzy: this.dizzy, lids: this.lids },
    }));
    // +Y comes out of the eye socket, +Z is up. Keep a little cornea above the eyelid.
    eye.name = `Luke · eye ${side}`;
    eye.position.set(.11 * sign, -.32, -.035).multiplyScalar(this.rig.size);
    eye.rotation.set(Math.PI / 2, Math.PI, 0, 'XYZ');
    eye.scale.set(.654, .577, .563).multiplyScalar(this.rig.size);
    this.rig.bone(`eye_${side}`).add(eye);
    this.eyes.push(eye);
  }

  /** Add to this frame's interpolated look. Leave the fixed-step hit volumes,
   * rock socket and original jaw spring alone. */
  act(pose: LukePose | undefined, alpha: number, spring: number): void {
    this.pose = pose;
    this.heat.value.lerpVectors(this.lastHeat,this.nextHeat,alpha);
    this.sight.value.lerpVectors(this.lastSight,this.nextSight,alpha);
    for (const eye of this.eyes) {
      eye.material.uniforms.peek.value = pose?.peek ?? 0;
      eye.material.uniforms.crosses.value = pose?.gesture.crosses ?? 0;
    }
    this.palms.press = pose?.press ?? 0;
    this.shock = Math.min(1.43,20*spring)*(pose?.gesture.knuckles.y ?? 0);
    this.skin.uniforms.dilation.value.set(pose?.flare ?? 0,pose?.gesture.nostril ?? 0);
    this.skin.uniforms.pressure.value = pose?.gesture.pressure ?? 0;
    this.skin.uniforms.heel.value = pose?.recoil.heel ?? 0;
    if (!pose) {
      this.tissue.value.set(0,0,0,0);
      this.lids.value.set(0,0,0,0);
      this.brows.value.set(0,0);
      this.damage.value.set(0,0,0,0);
      this.mood.value.set(0,0,0,0);
      this.dizzy.value.set(0,0,0);
      this.glance.value.z = 0;
      this.attention.value.set(0,0,0,0);
      this.hair.value.set(0,0,0);
      return;
    }
    const { recoil, gesture } = pose;
    this.attention.value.copy(gesture.eyes);
    this.hair.value.copy(gesture.hair);
    this.tissue.value.copy(recoil.tissue);
    this.lids.value.copy(recoil.lids);
    this.brows.value.copy(recoil.brows);
    this.dizzy.value.copy(pose.dizzy);
    // The pupils catch the rider while the rest of the face is still slack.
    this.dizzy.value.x *= 1-recoil.focus;
    this.mood.value.copy(pose.face);
    this.damage.value.copy(pose.damage);
    const head = this.rig.bone('head'), jaw = this.rig.bone('jaw');
    // Eyes lead the nod. Follow the first falling drop, then pick up
    // the skater again before the last one touches down.
    const smooth = THREE.MathUtils.smoothstep, t = pose.wipe;
    const follow = smooth(t,-.371,-.194)*(1-smooth(t-pose.lastDrop,.126,.571));
    const fall = smooth(t,-.083,.311);
    const down = pose.drops.length === 3 ? .117 : .057;
    this.glance.value.copy(gesture.glance);
    // The near end catches his eye before the free end snaps back.
    const strand = smooth(t,-.336,-.274)*(1-smooth(t,-.233,-.118));
    this.focus(.414-.379*fall-.262*strand,-down-.316*fall-.398*strand,follow*.945);
    if (pose.slap < 0 && pose.slap > -.475) {
      const spot = smooth(pose.slap,-.45,-.22);
      this.focus(pose.hand === 'l' ? .43 : -.43,-.35+.425*spot,
        smooth(pose.slap,-.475,-.286)*(1-smooth(pose.slap,-.143,-.012)));
    }
    head.rotateX(pose.pitch+.106*smooth(t,.033,.413)*follow);
    head.rotateY(pose.yaw+(.051-.072*fall)*follow);
    head.rotateZ(pose.roll);
    const open = jaw.quaternion.angleTo(this.jawRest);
    const bite = .356-.268*pose.face.z;
    const spoken = THREE.MathUtils.lerp(Math.max(open, pose.gape*.8), bite, pose.snort);
    jaw.rotateX(open - THREE.MathUtils.lerp(spoken,recoil.bite,recoil.jawWeight));
    // The jaw slides on its hinge before the chin swings back below
    // the skull. Rotate about its long axis to crook the line of teeth.
    jaw.position.x += .161*recoil.chin*this.rig.size;
    jaw.rotateY(-.081*recoil.chin);
    jaw.rotateZ(.052*recoil.chin);
  }

  present(stretches: ReadonlyMap<string, { shown: number }>, deckFromWorld?: THREE.Matrix4, defeat = 0,
    rider?: THREE.Vector3): void {
    const size = this.rig.size;
    this.skin.uniforms.aboveSea.value.copy(this.rig.object.position).y -= SEA;
    this.skin.uniforms.headFromRig.value.copy(this.rig.bone('head').matrixWorld).invert()
      .multiply(this.rig.object.matrixWorld);
    // Express gravity in skull space, independent of the deck's roll.
    // The hoop is rigid and swings around the pierced part of the lobe.
    // Use the display clock through a hit hold, including its release.
    const up = this.skin.uniforms.headFromRig.value.elements;
    const { x, y, z } = this.hair.value;
    const hit = this.pose?.recoil;
    const slap = (this.pose?.hand === 'l' ? 1 : -1)*swing(this.pose?.slap ?? 10);
    const blast = hit ? hit.blast*swing(hit.blastAge) : 0;
    const lag = .209*z+.148*y+.197*this.tissue.value.w;
    swingTilt.set(.745*up[6]-lag+.44*blast, .29*slap-.153*x+.094*lag,
      -.856*up[4]+.67*slap+.192*blast+.28*x+.126*y);
    this.skin.uniforms.hoop.value.setFromMatrix4(scaled.makeRotationFromEuler(swingTilt));
    this.joint.copy(this.rig.object.matrixWorld).invert();
    this.sunshade.value.set(0,.61,1.73).multiplyScalar(size).applyMatrix4(this.rig.bone('head').matrixWorld)
      .applyMatrix4(this.joint).divideScalar(size);
    const inv = this.rig.skeleton.boneInverses;
    for (let i = 0; i < inv.length; i++) {
      const joint = stretches.get(this.palette.bones[i].name);
      if (!joint) continue;
      const y = joint.shown, x = 1 / Math.sqrt(y);
      this.palette.boneInverses[i].multiplyMatrices(scaled.makeScale(x, y, x), inv[i]);
    }
    const pads = this.skin.uniforms.landing.value;
    // xy for the striking hand, zw for the pressure of each grip.
    pads.set(0,0,0,0);
    if (deckFromWorld) {
      pads.x = this.pose?.gesture.landing ?? 0;
      pads.y = this.palms.press;
      this.contact(deckFromWorld);
      const focus = this.pose && Math.max(this.pose.recoil.focus, this.pose.gesture.track);
      if (focus && rider) this.track(rider,focus,1.38);
    }
    if (pads.x || pads.y)
      this.skin.uniforms.stoneFromRig.value.multiplyMatrices(this.toDeck,this.rig.object.matrixWorld);
    this.cool.value = THREE.MathUtils.smoothstep(defeat, 3.61, 4.39);
    // Follow the same clock as the spray, including a replay of the finish.
    // Bunch the muzzle on impact, then let it settle over the open jaw.
    const age = defeat - SPLASH_AT;
    const smooth = THREE.MathUtils.smoothstep;
    const settle = Math.max(0,age-.104);
    const tip = this.pose?.gesture.tip;
    this.skin.uniforms.tonguePose.value.set(this.pose?.gesture.loll ?? 0,
      (tip?.x ?? 0)+.31*Math.sin(16*settle)*Math.exp(-2.71*settle),
      (tip?.y ?? 0), this.pose?.curl ?? 0);
    this.splash.value.set(age, smooth(age,.012,.204)*(1-smooth(age,.207,.578)),
      smooth(age,.284,1.163), this.rig.root.position.z);
    const slump = THREE.MathUtils.smoothstep(defeat, 1.46, 2.62);
    if (defeat > 0) {
      this.shieldEyes();
      if (deckFromWorld) this.letGo(defeat);
    } else this.clearFace();
    // Follow the fitted surface, including the palm's stretch and the pressure
    // against his brow. The deck and the pelt see the same shadow caster.
    this.joint.copy(this.rig.object.matrixWorld).invert();
    this.cuff.value.w = 0;
    for (const side of ['l', 'r'] as const) {
      const hand = this.rig.bone(`hand_${side}`);
      const i = this.palette.bones.indexOf(hand);
      const p = this.palms[side].set(0,1.683*size,0).applyMatrix4(scaled.copy(inv[i]).invert())
        .applyMatrix4(this.palette.boneInverses[i]).applyMatrix4(hand.matrixWorld);
      (side === 'l' ? this.left : this.right).value.copy(p).applyMatrix4(this.joint).divideScalar(size);
      if (this.pose?.hand === side && this.pose.slap > -.21 && this.pose.slap < .56) {
        // Let the long locks on the shoulder fold under the wrist.
        // Keep the brushed sleeve itself out of the compression.
        const t = this.pose.slap;
        const weight = smooth(t,-.21,-.115)*(1-smooth(t,.354,.56));
        const lower = this.rig.bone(`lowerarm_${side}`);
        gaze.setFromMatrixPosition(hand.matrixWorld).applyMatrix4(this.joint).divideScalar(size);
        this.cuff.value.set(gaze.x,gaze.y,gaze.z,weight);
        const axis = this.cuffAxis.value.setFromMatrixPosition(lower.matrixWorld)
          .applyMatrix4(this.joint).divideScalar(size).sub(gaze).normalize();
        const outward = this.cuffNormal.value.set(side === 'l' ? .489 : -.489,-.05,1);
        outward.addScaledVector(axis,-axis.dot(outward)).normalize();
        this.sleeve.value.set(this.palette.bones.indexOf(lower),i);
      }
      if (deckFromWorld) p.applyMatrix4(this.toDeck);
    }
    for (const eye of this.eyes)
      eye.material.uniforms.eyeInRig.value.multiplyMatrices(this.joint,eye.matrixWorld);
    for (let i=0; i<this.pads.length; i++) {
      const { index, rest } = this.pads[i];
      const point = this.palms.fingers[i].copy(rest).applyMatrix4(this.palette.boneInverses[index])
        .applyMatrix4(this.palette.bones[index].matrixWorld);
      this.fingerShade.value[i].copy(point).applyMatrix4(this.joint).divideScalar(size);
      if (deckFromWorld) point.applyMatrix4(this.toDeck);
    }
    if (rider) this.rider.value.set(rider.x, rider.y, rider.z, 1);
    else this.rider.value.w = 0;
    // The long muzzle rides over the breast when the open jaw meets it on a downward
    // look. Slide the weighted lower lip along the sternum, in the palette only. Evaluate
    // the contact on the displayed pose, including fractional steps during hit-stop.
    const jaw = this.palette.bones[this.jaw], chest = this.rig.bone('spine_03');
    const open = jaw.quaternion.angleTo(this.jawRest);
    // Let the fixed recoil, roar and jaw motion carry into the soft tissue.
    // Keep the inner brows down during an attack, release them on a hit.
    const strike = this.heat.value.z;
    const flinch = strike * (1 - THREE.MathUtils.smoothstep(strike,.862,1.068)) * (1-this.lids.value.w);
    const shout = THREE.MathUtils.smoothstep(open,.14,.668);
    this.skin.uniforms.jawShape.value.set(this.jaw, THREE.MathUtils.smoothstep(open,.054,.549));
    const tension = THREE.MathUtils.smoothstep(this.sight.value.w-strike*.8,.58,.986);
    const nod = -this.skin.uniforms.headFromRig.value.elements[6];
    const fold = THREE.MathUtils.smoothstep(open,.216,.802) * THREE.MathUtils.smoothstep(nod,.027,.361);
    const { x: anger, y: laugh, z: sniff, w: effort } = this.mood.value;
    const dazed = this.dizzy.value.x;
    this.wince.value.set(Math.max(slump,.82*flinch,.46*shout,.204*tension,1.363*dazed)*(1-laugh),
      Math.max(slump,.23*flinch)-.119*(1.-slump)*Math.max(tension,shout)
        -.59*anger + (.46+.29*effort)*laugh + .35*sniff + .21*dazed, fold);
    const target = this.palette.boneInverses[this.jaw];
    target.copy(inv[this.jaw]);
    if (open > 0) {
      chin.copy(this.chinRest).applyMatrix4(jaw.matrixWorld);
      chest.worldToLocal(chin);
      const depth = 3.115 * this.rig.size - chin.z;
      if (depth > 0) {
        const amount = depth * THREE.MathUtils.smoothstep(open, 0, .31);
        slide.set(0, -.342 * amount, amount).applyQuaternion(chest.getWorldQuaternion(rotation))
          .applyQuaternion(jaw.getWorldQuaternion(rotation).invert());
        target.premultiply(scaled.makeTranslation(slide.x, slide.y, slide.z));
      }
    }
    if (deckFromWorld && this.pose)
      this.loose?.present(this.pose,this.toDeck);
  }

  /** On the way to his temples the fists have to clear the stops at
   * both ends of the pipe. Slide around the corner in the deck's moving
   * frame, sharing the new wrist path with the elbow and sleeve. */
  private letGo(defeat: number): void {
    const { correction, wrist, original } = handFit;
    for (const side of ['l','r'] as const) {
      const sign = side === 'l' ? 1 : -1;
      const t = defeat - DROP_SLIP - (side === 'l' ? 0 : DROP_LETGO);
      if (t <= -.101 || t >= .39) continue;
      const hand = this.rig.bone(`hand_${side}`);
      const x = (TITAN_END_X+1)*sign, z = -1.67, roll = rollFree(t);
      correction.makeRotationY(sign*roll).setPosition(x+sign*slipOut(t),dipWrist(t),z+.74*roll)
        .multiply(scaled.makeTranslation(-x,0,-z));
      correction.premultiply(original.copy(this.toDeck).invert()).multiply(this.toDeck);
      wrist.setFromMatrixPosition(hand.matrixWorld).applyMatrix4(correction);
      this.fitArm(side,correction,wrist,.486);
    }
  }

  /** The original fists close around the small brow of the bare skeleton.
   * Let the pads meet the larger eye sockets of the ape, retaining each digit's
   * curl. Fit the wrist as one surface so a knuckle can't push through a brow.
   * The corrections stay entirely in this skin's inverse bind matrices. */
  private shieldEyes(): void {
    const size = this.rig.size, head = this.rig.bone('head').matrixWorld;
    const { invHead, wrist, contact, original, correction, aim, up, across, q } = handFit;
    invHead.copy(head).invert();
    for (const side of ['l','r'] as const) {
      const hand = this.rig.bone(`hand_${side}`), sign = side === 'l' ? 1 : -1;
      original.multiplyMatrices(invHead, hand.matrixWorld);
      contact.set(0,2*size,0).applyMatrix4(original).divideScalar(size);
      contact.x -= sign;
      contact.y -= 2.1;
      contact.z -= 2.35;
      const distance = contact.length();
      const pressure = 1 - THREE.MathUtils.smoothstep(distance, 1.76, 7.3);
      if (distance >= 10.3) continue;
      wrist.setFromMatrixPosition(original).divideScalar(size);
      // The palm lies across the brow, with the distal pads on the eyelids.
      contact.set(sign*5.35, .653+.52*(wrist.y-1.783), 3.934+.149*(wrist.z-3.26));
      contact.lerpVectors(wrist,contact,pressure).multiplyScalar(size);
      aim.set(-sign*.804,.4,.44).normalize();
      across.crossVectors(aim,up.set(sign*.476,-.01,.879)).normalize();
      up.crossVectors(across,aim);
      rotation.setFromRotationMatrix(scaled.makeBasis(across,aim,up));
      q.setFromRotationMatrix(original).slerp(rotation,pressure);
      // The fingers unfurl before the wrists rebound. Leave room for the
      // two opposing sets of pads as they separate at the bridge of his nose.
      const palmFromWorld = original.copy(hand.matrixWorld).invert();
      let clearance = 0;
      for (const name of ['middle','ring','pinky']) {
        const end = this.rig.bone(`${name}_03_${side}`);
        slide.set(0,.934*size,0).applyMatrix4(end.matrixWorld).applyMatrix4(palmFromWorld)
          .applyQuaternion(q).add(contact);
        clearance = Math.max(clearance,.483*size - sign*slide.x);
      }
      contact.x += sign*clearance*(1-THREE.MathUtils.smoothstep(distance,5.37,10.3));
      contact.applyMatrix4(head);
      correction.makeRotationFromQuaternion(q).premultiply(head).setPosition(contact)
        .multiply(palmFromWorld);
      this.fitArm(side,correction,contact,.74);
    }
  }

  /** The much broader cheekbones leave less room for a recoiling hand. When the
   * wrist tucks behind the zygomatic arch, let the skin follow the outside of the
   * pelt. A descending fist only needs depth clearance for its tucked thumb. All
   * tests use the displayed pose, independent of the clock and camera. */
  private clearFace(): void {
    const size = this.rig.size, world = this.rig.object.matrixWorld;
    const face = chin.set(0,1.3*size,2*size).applyMatrix4(this.rig.bone('head').matrixWorld);
    const parent = this.joint.copy(world).invert();
    face.applyMatrix4(parent).divideScalar(size);
    const smooth = THREE.MathUtils.smoothstep;
    for (const side of ['l','r'] as const) {
      const sign = side === 'l' ? 1 : -1;
      const hand = this.rig.bone(`hand_${side}`);
      const palm = this.palmInRig.multiplyMatrices(parent,hand.matrixWorld);
      gaze.setFromMatrixPosition(palm).divideScalar(size).sub(face);
      const { x,y,z } = gaze;
      // This fist deliberately meets the muzzle. Fade the usual clearance
      // correction out as the elbow lifts into its contact pose.
      const clearance = (1-this.rig.cheekContact[side])*(side === 'l' ?
        1-Math.max(this.rig.wipe.reach,this.pose?.gesture.flickWeight ?? 0) : 1);
      const reach = (1-smooth(y,1.33,3.13)) * (1-smooth(sign*x,4.06,5.87))*clearance;
      const back = (1-smooth(z,-1.38,1.62)) * smooth(y,-3.82,-2.28) * reach;
      const inward = (1-smooth(sign*palm.elements[4],-.39,.05)) * (1-smooth(palm.elements[6],.63,1.));
      const raised = Math.max(back, smooth(y,-1.97,-.72) * (1-smooth(z,.42,2.74)) *
        Math.max(inward,1-smooth(z,.13,1.73))*reach);
      // A fist points down, a grip reaches forward. Ignore hands resting around
      // the play surface and the planted palm during a stomp window.
      const fist = clearance*(1-smooth(palm.elements[5],-.74,-.21)) * smooth(z,.72,2.54) *
         (1-smooth(Math.abs(x),2.88,4.86)) * smooth(y,-2.87,-.54) * (1-smooth(y,7.,9.));
      if (back+raised+fist < .0001) continue;
      let depth = 0;
      if (fist > 0) {
        for (const digit of ['thumb','index','middle','ring','pinky']) {
          slide.set(0,.813*size,0).applyMatrix4(this.rig.bone(`${digit}_03_${side}`).matrixWorld)
            .applyMatrix4(parent).divideScalar(size).sub(face);
          depth = Math.max(depth,2.382-.25*slide.x*slide.x-.14*(slide.y-.43)**2-slide.z);
        }
      }
      const wrist = handFit.wrist.setFromMatrixPosition(palm);
      wrist.x += size * sign * back * Math.max(0,6.63 - sign*x);
      wrist.z += size * (back*Math.max(0,-z-1.01) + fist*depth + .841*raised);
      const target = handFit.q.setFromRotationMatrix(palm);
      if (raised>0) {
        // Let the gauntlet take the torsion as he draws his fingers back
        // past the ear. Preserve the articulation of all five digits.
        const drawn = 1-smooth(z,-4.57,-1.95);
        const forward = slide.set(sign*(-.174-1.031*drawn),.127-.546*drawn,1.).normalize();
        const sideAxis = gaze.set(-.206*sign,1.,0).cross(forward).negate().normalize();
        const dorsal = handFit.across.crossVectors(sideAxis,forward);
        rotation.setFromRotationMatrix(scaled.makeBasis(sideAxis,forward,dorsal));
        // The forearm can turn all the way over in one recoil. At a half
        // turn the two possible interpolation arcs must give the same pose.
        const fold = 1-smooth(Math.abs(target.dot(rotation)),.271,.968);
        target.slerp(rotation,raised+(1-raised)*fold*smooth(raised,0,.098));
      }
      const correction = handFit.correction.makeRotationFromQuaternion(target)
        .setPosition(wrist).premultiply(world).multiply(scaled.copy(hand.matrixWorld).invert());
      this.fitArm(side,correction,wrist.applyMatrix4(world),.38,back);
    }
  }

  /** Move a connected area of the pelt with the contact plaster. The bind
   * adjustment belongs only to the rendered skin, including the cuffs. */
  private fitArm(side: Side, correction: THREE.Matrix4, contact: THREE.Vector3, share: number, fold = 0): void {
    const { bones, boneInverses } = this.palette;
    const hand = this.rig.bone(`hand_${side}`);
    const { aim, up, wrist, local, q, shoulder, elbow, bend } = armFit;
    const correct = (bone: THREE.Bone) => {
      local.copy(bone.matrixWorld).invert().multiply(correction).multiply(bone.matrixWorld);
      boneInverses[bones.indexOf(bone)].premultiply(local);
    };
    hand.traverse(child => { if (child instanceof THREE.Bone) correct(child); });

    // Share the pressure down the sleeve so both edges of the cuff stay
    // seated. Keep the shoulder fixed and let the elbow give with the wrist.
    const upper = this.rig.bone(`upperarm_${side}`), lower = this.rig.bone(`lowerarm_${side}`);
    wrist.setFromMatrixPosition(hand.matrixWorld);
    shoulder.setFromMatrixPosition(upper.matrixWorld);
    elbow.setFromMatrixPosition(lower.matrixWorld);
    bend.copy(elbow).addScaledVector(slide.subVectors(contact,wrist), share);
    if (fold > 0) {
      // The folded sleeve must stay outside the upper arm as the palm
      // passes the cheek, including when the IK elbow changes sides.
      const sideX = side === 'l' ? 1 : -1;
      const guard = up.copy(contact).applyMatrix4(this.joint).divideScalar(this.rig.size);
      const high = THREE.MathUtils.smoothstep(guard.y,7.15,10.39);
      guard.set(sideX*(7.69+.883*high),4.57+3.36*high,-.748+2.17*high);
      bend.lerp(guard.multiplyScalar(this.rig.size).applyMatrix4(this.rig.object.matrixWorld),fold);
    }
    const sleeve = (bone: THREE.Bone, from: THREE.Vector3, to: THREE.Vector3,
                    start: THREE.Vector3, end: THREE.Vector3) => {
      const length = aim.subVectors(to,from).length(), ratio = up.subVectors(end,start).length()/length;
      q.setFromUnitVectors(aim.normalize(),up.normalize());
      correction.makeRotationFromQuaternion(q).setPosition(start)
        .multiply(scaled.makeTranslation(-from.x,-from.y,-from.z));
      boneInverses[bones.indexOf(bone)].premultiply(scaled.makeScale(1,ratio,1));
      correct(bone);
    };
    sleeve(upper,shoulder,elbow,shoulder,bend);
    sleeve(lower,elbow,wrist,bend,contact);
  }

  /** Close the skin around the stone on the existing grip. Follow the distance
   * to the corner and the direction of the reaching hand. This also works in
   * reverse at release, on a paused frame and when entering at a checkpoint. */
  private cradle(side: Side, sign: number, palm: THREE.Vector3, index: THREE.Vector3): void {
    const smooth = THREE.MathUtils.smoothstep;
    const height = palm.y + TITAN_STAGE.keel + .9;
    const distance = Math.hypot((sign*palm.x - TITAN_END_X - 1)/5.31, height/7.93, (palm.z+.65)/3.71);
    // Ease the fingers off the sill before turning the wrist up for
    // the wipe, then hook them back around it in the reverse order.
    // Distance alone would unroll all four by 110 degrees in five frames.
    const pose = this.pose;
    const wipe = side === 'l' && pose?.drops.length === 4 && pose.wipe >= -1.459 &&
      pose.wipe <= pose.lastDrop+.862;
    const seat = pose?.gesture.lifting.grip[side] ?? -1;
    const hold = seat >= 0 ? seat : wipe ? 1-smooth(pose.wipe,-1.459,-1.184)+smooth(pose.wipe-pose.lastDrop,.562,.862) :
      (1-smooth(distance,.093,1)) * smooth(index.z-palm.z,3.87,7.45);
    if (hold <= 0) return;
    // As the deck drops into his hands the wrist springs past the resting
    // point. Take up that travel in the pads, then let the fingers relax.
    const pressure = wipe ? 0 : smooth(height,.024,.864)*hold;
    this.skin.uniforms.landing.value[side === 'l' ? 'z' : 'w'] = hold*(.427+.573*(pose?.gesture.lifting.strain ?? 0));
    const lift = -Math.min(.91, Math.max(height,0))*.962;
    const { original, correction, contact, aim } = handFit;
    const { bones, boneInverses } = this.palette;
    let pad = hold;
    const shift = (x: number, y: number, z: number) =>
      correction.makeTranslation(sign*x*pad,(y+lift)*pad,z*pad);
    const fit = (id: string, up = 0, inward = 0, roll = 0) => {
      const bone = this.rig.bone(id);
      original.multiplyMatrices(this.toDeck,bone.matrixWorld);
      if (up || inward) {
        contact.setFromMatrixPosition(original);
        aim.set(-up,-sign*inward,0);
        const angle = aim.length() * THREE.MathUtils.DEG2RAD * pad * (1+.053*pressure);
        correction.multiply(scaled.makeTranslation(contact))
          .multiply(scaled.makeRotationAxis(aim.normalize(),angle));
        if (roll) {
          // Turn the nail with the pad as the last knuckle hooks in.
          aim.setFromMatrixColumn(original,1).normalize();
          correction.multiply(scaled.makeRotationAxis(aim,roll*sign*pad*THREE.MathUtils.DEG2RAD));
        }
        correction.multiply(scaled.makeTranslation(contact.negate()));
      }
      // Accumulate parent turns down the finger in deck space. Only the
      // render palette gets this change of basis, never the joint itself.
      this.joint.copy(original).invert().multiply(correction).multiply(original);
      boneInverses[bones.indexOf(bone)].premultiply(this.joint);
    };
    shift(0,0,0);
    fit(`hand_${side}`);
    const pinch = pose?.gesture.clasp(sign,0) ?? 0;
    for (let i=1; i<=3; i++) {
      const w = i/3;
      shift(-(.563+.052*pressure)*(.24+.76*w),-.339*pinch*w,-(1.887+.49*pinch)*w);
      fit(`thumb_0${i}_${side}`);
    }
    // Unhook from the index out to the pinky. On the catch the
    // little finger feels the stone first. All meet the full grip.
    const wave = seat >= 0 && pose ? pose.gesture.lifting.peel*hold*(1-hold) : 0;
    let order = 0;
    for (const { digit, seat, root, curl, tip, roll, give } of GRIP) {
      pad = hold+wave*(.164*order++-.25);
      // Roll around a seated tip. The proximal joint opens as the
      // last two curl, keeping the pad against the carved face.
      const tuck = (pose?.gesture.clasp(sign,order) ?? 0) *
        (digit === 'index' ? 1 : digit === 'middle' ? .45 : digit === 'ring' ? .61 : .755);
      const [x,y,z] = seat;
      shift(.6*x,.71*y,.65*z);
      fit(`${digit}_metacarpal_${side}`);
      shift(x-.021*pressure,y-.112*tuck,z+give*pressure-.142*tuck);
      fit(`${digit}_01_${side}`,root[0]-4*tuck,root[1]-5*tuck);
      fit(`${digit}_02_${side}`,curl[0]+1.5*tuck,curl[1]+7*tuck,.13*roll+2*tuck);
      fit(`${digit}_03_${side}`,curl[0]*tip,curl[1]*tip+5*tuck,.87*roll);
    }
  }

  /** Pressure from the moving deck is visual only. Use the same interpolated stage
   * as the rider. Ease the index pad around the outer stop, and fold the thumb behind
   * the slab while the palm is planted. Never write the IK bones or the hit volumes. */
  private contact(deckFromWorld: THREE.Matrix4): void {
    const root = this.rig.object.parent;
    if (!root) return;
    this.toDeck.copy(root.matrixWorld).invert().premultiply(deckFromWorld);
    const read = (id: string, dest: THREE.Vector3, y = 0) => {
      dest.set(0, this.rig.size * y, 0).applyMatrix4(this.rig.bone(id).matrixWorld).applyMatrix4(this.toDeck);
    };
    const displace = (id: string, x: number, z: number) => {
      const bone = this.rig.bone(id), inv = this.palette.boneInverses[this.palette.bones.indexOf(bone)];
      rotation.setFromRotationMatrix(this.joint.multiplyMatrices(this.toDeck,bone.matrixWorld)).invert();
      slide.set(x,0,z).applyQuaternion(rotation);
      inv.premultiply(scaled.makeTranslation(slide.x,slide.y,slide.z));
    };
    for (const side of ['l','r'] as const) {
      const sign = side === 'l' ? 1 : -1;
      read(`hand_${side}`,gaze,1.5);
      read(`index_02_${side}`,chin,.564);
      // The widest part of the arc clears the coping. Only the downward
      // stroke rolls the pads onto the centre of the moss. Share the
      // compression with the sleeve, keeping the collision pose intact.
      const press = sign*this.palms.press;
      if (press > 0) {
        const { correction, original, wrist } = handFit;
        original.copy(this.toDeck).invert();
        const bank = sign*press*(this.pose?.gesture.knuckles.x ?? 0);
        const shock = press*this.shock;
        const depth = 1-.046*press-.118*shock;
        const spread = 1/Math.sqrt(depth);
        // Tip the knuckles together around the centre pad. Let the
        // soft heel drift further with the elbow, behind the coping.
        correction.makeScale(spread,depth,spread);
        correction.elements[1] = -.59*bank;
        correction.elements[4] = bank;
        correction.elements[6] = -.18*press;
        correction.setPosition(-.47*bank,-.34*press+.116*shock,2.62*press)
          .premultiply(original).multiply(this.toDeck);
        wrist.setFromMatrixPosition(this.rig.bone(`hand_${side}`).matrixWorld).applyMatrix4(correction);
        this.fitArm(side,correction,wrist,.178);
        continue;
      }
      const lift = this.pose?.gesture.lifting;
      if (lift && (lift.clap || lift.spread || lift.homeWeight)) {
        const { correction, original, wrist, contact } = handFit;
        contact.set(sign*lift.spread,lift.clap,0);
        if (lift.homeWeight > 0) {
          read(`hand_${side}`,wrist);
          slide.copy(lift.home); slide.x *= sign;
          contact.lerp(slide.sub(wrist),lift.homeWeight);
        }
        correction.makeTranslation(contact)
          .premultiply(original.copy(this.toDeck).invert()).multiply(this.toDeck);
        wrist.setFromMatrixPosition(this.rig.bone(`hand_${side}`).matrixWorld).applyMatrix4(correction);
        this.fitArm(side,correction,wrist,.344);
      }
      this.cradle(side,sign,gaze,chin);
      const out = THREE.MathUtils.smoothstep(sign*gaze.x,16,18.83) *
        (1-THREE.MathUtils.smoothstep(Math.abs(chin.y-1.2),4.11,6.13)) *
        (1-THREE.MathUtils.smoothstep(Math.abs(chin.z),3.06,4.86));
      // Carry his free wrist around the stop when he cocks the other
      // arm. The thumb passes behind the kerb, the nails in front.
      const loose = THREE.MathUtils.smoothstep(sign*gaze.x,17.11,19.18) *
        (1-THREE.MathUtils.smoothstep(Math.abs(gaze.z+3.53),.535,2.274)) *
        (1-THREE.MathUtils.smoothstep(Math.abs(gaze.y-5.55),5.904,9.42));
      const draw = Math.max(0,sign*(this.pose?.gesture.draw ?? 0));
      if (loose || draw) {
        const { correction, original, wrist } = handFit;
        correction.makeTranslation(sign*(1.277*loose+2.081*draw),0,.137*loose-.593*draw)
          .premultiply(original.copy(this.toDeck).invert()).multiply(this.toDeck);
        wrist.setFromMatrixPosition(this.rig.bone(`hand_${side}`).matrixWorld).applyMatrix4(correction);
        this.fitArm(side,correction,wrist,.43);
      }
      if (out > 0) {
        const k = out * (1 - THREE.MathUtils.smoothstep(sign*chin.x,13.33,15.59));
        for (const [digit,weight] of [['index',1],['middle',.48],['ring',.16]] as const) {
          for (const joint of ['01','02','03']) {
            const a = k * weight * (joint === '01' ? .72 : 1);
            displace(`${digit}_${joint}_${side}`,sign*.83*a,.753*a);
          }
        }
      }
      const hold = (1 - THREE.MathUtils.smoothstep(Math.abs(gaze.x)-11.89,.239,2.68)) *
        (1 - THREE.MathUtils.smoothstep(Math.abs(gaze.y-5.25),.32,2.67)) *
        (1 - THREE.MathUtils.smoothstep(Math.abs(gaze.z),.65,3.18)) *
        THREE.MathUtils.smoothstep(chin.z,2.24,4.13);
      const plant = Math.max(0,sign*(this.pose?.gesture.landing ?? 0));
      if (hold || plant) {
        const flat = Math.max(hold,plant);
        displace(`thumb_01_${side}`,0,-1.72*flat-.912*plant);
        displace(`thumb_02_${side}`,0,-3.25*flat-1.525*plant);
        displace(`thumb_03_${side}`,0,-3.03*flat-1.124*plant);
      }
    }
  }

  /** Blend each new look over the one already in progress. This keeps
   * the previous aim as a target fades out, even when the next one
   * only has a fraction of a percent of influence. The remaining
   * weight still goes to the underlying look from the skeleton. */
  private focus(x: number, y: number, strength: number): void {
    if (strength <= 0) return;
    const aim = this.glance.value;
    const total = strength + (1-strength)*aim.z;
    const blend = strength/total;
    aim.x += (x-aim.x)*blend;
    aim.y += (y-aim.y)*blend;
    aim.z = total;
  }

  /** The neck follows the slower physical arc. Let the eyes lead it,
   * especially as the bouncing glob comes back towards his open mouth. */
  track(point: THREE.Vector3, strength: number, height = 0): void {
    this.joint.multiplyMatrices(this.toDeck,this.rig.bone('head').matrixWorld).invert();
    gaze.set(point.x,point.y+height,point.z).applyMatrix4(this.joint).divideScalar(this.rig.size);
    gaze.y -= 2.18;
    gaze.z -= 2.48;
    gaze.normalize();
    const clamp = THREE.MathUtils.clamp;
    this.focus(clamp(gaze.x*.884,-.427,.427),clamp(.774*gaze.y-.18,-.54,.33),strength);
  }

  /** Store the physical gaze with the two animation samples. Even when
   * several simulation steps pass between draws, the eyes and face share
   * a clock. A checkpoint cut replaces both ends of the interval. */
  expression(time: number, look: THREE.Vector3, eyeHeat: number, rage: number, maw: number, blend: boolean): void {
    const glow = this.rig.glow;
    this.lastSight.copy(this.nextSight);
    this.lastHeat.copy(this.nextHeat);
    this.nextHeat.set(rage, maw, glow.flash, time);
    // The eye bones keep their authored pose. Offset the pupils inside them as Luke tracks
    // the skater and narrow the eyelids on the same pulse as the impact flinch.
    gaze.copy(look);
    this.rig.bone('head').worldToLocal(gaze);
    // Sight from between the corneas, not the pivot at the base of the skull.
    // Keep the upward glance over the raised pipe clear of the heavy brow.
    const offset = this.rig.size * (1-THREE.MathUtils.smoothstep(gaze.y/Math.max(.001,gaze.length()),-.06,.137));
    gaze.y -= 2.18*offset;
    gaze.z -= 2.48*offset;
    gaze.normalize();
    this.nextSight.set(
      THREE.MathUtils.clamp(gaze.x * .798, -.418, .418),
      THREE.MathUtils.clamp(gaze.y * .619, -.313, .331),
      Math.max(Math.min(1,glow.flash * 1.16), 1 - THREE.MathUtils.smoothstep(glow.eyes, .05, .22)), eyeHeat);
    if (!blend) {
      this.lastSight.copy(this.nextSight);
      this.lastHeat.copy(this.nextHeat);
    }
  }

  dispose(): void {
    this.dead = true;
    for (const eye of this.eyes) { eye.geometry.dispose(); eye.material.dispose(); }
    for (const mesh of this.meshes) mesh.geometry.dispose();
    this.loose?.dispose();
    this.grain.dispose();
    this.palette.dispose();
    this.skin.dispose();
    this.hands.dispose();
    this.fringe.dispose();
  }
}

/** A small periodic brush, painted along each lock's UVs. Mips average the very fine
 * strands away below a pixel, leaving the sculpted locks and their silhouette intact. */
function brushing(): THREE.DataTexture {
  const size = 256, pixels = new Uint8Array(size * size * 4);
  let seed = 343;
  function sample(): number {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  // Stagger the roots of the short hairs, so the grain does not turn into
  // long unbroken lines across the breast. Two independent scales share the UVs.
  function fibres(nx: number, ny: number) {
    const line = Array.from({ length: nx*ny }, sample);
    const rise = Array.from({ length: nx }, sample);
    return (s: number, t: number) => {
      const x = (s * nx / size + nx) % nx;
      const left = Math.floor(x), right = (left+1) % nx;
      const along = (i: number): number => {
        const y = t*ny/size + rise[i];
        const j = Math.floor(y);
        return THREE.MathUtils.lerp(line[i+nx*(j%ny)],line[i+nx*((j+1)%ny)],y-j);
      };
      return THREE.MathUtils.lerp(along(left),along(right),x-left);
    };
  }
  const fine = fibres(256,15), broad = fibres(91,6);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const y = 2 * Math.PI * j / size, x = 2 * Math.PI * i / size;
    const a = i + 1.738*Math.sin(y + 2*x) + .846*Math.sin(y*3 + 5*x);
    const t = (j * size + i) * 4;
    pixels[t] = 255*fine(a,j);
    pixels[t + 1] = 255*sample();
    pixels[t + 2] = 255*broad(a+1.4*Math.sin(2*y-x),j);
  }
  // Alpha carries a tapered clump for the curved outer fins. Paint it once.
  for (let i=0; i<56; i++) {
    const root = .107+.662*sample(), tip = root+.176*(sample()-.31);
    const end = .52+.477*sample(), width = .79+sample()*3.42;
    const phase = sample()*6.28, wave = sample()*.038, arc = sample()*.263;
    const density = .62+.376*sample();
    for (let j=1; j<end*size; j++) {
      const t = j/(size*end), h = width*(1.-.851*t);
      const x = size*(root+(tip-root)*t + arc*t*(1-t) + wave*Math.sin(phase+t*6.8));
      const ink = density*THREE.MathUtils.smoothstep(t,0,.234)*(1-THREE.MathUtils.smoothstep(t,.675,1));
      for (let k=Math.max(1,Math.floor(x-h)); k<=Math.min(size-2,x+h); k++) {
        const px = 4*(j*size+k)+3;
        pixels[px] = Math.max(pixels[px],255*ink*THREE.MathUtils.smoothstep(h-Math.abs(k-x),0,.976));
      }
    }
  }
  const tex = new THREE.DataTexture(pixels, size, size);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

// Evaluate contact in rig space. A moving hand can be almost edge-on to
// the cheek. Test both phalanges, so a curled fingertip and an open
// palm cast different shapes. The same shade crosses the brow and eye.
const fingersShader = /* glsl */`
  uniform vec3 leftHand, rightHand, pads[30];
  float fingerShade(vec3 a, vec3 b) {
    vec3 ab = b-a;
    vec3 d = a + ab*clamp(-dot(a,ab)/max(.0001,dot(ab,ab)),0.,1.);
    float contact = 1.-smoothstep(.122,1.829,dot(d,d));
    vec3 sun = normalize(vec3(-.6,.784,.42));
    float h = dot(d,sun);
    float penumbra = .549+.321*max(h,0.);
    vec3 offset = d - h*sun;
    float projected = 1.-smoothstep(.027,penumbra*penumbra,dot(offset,offset));
    float beam = projected*smoothstep(-.021,.394,h)*(1.-smoothstep(.481,2.826,h));
    return max(.667*contact,.774*beam);
  }
  float underFingers(vec3 p) {
    float shade = 0.;
    for (int hand=0;hand<2;hand++) {
      vec3 palm = hand==0 ? leftHand : rightHand;
      float range = dot(p-palm,p-palm);
      if (range > 57.) continue;
      float falloff = 1.-smoothstep(36.,57.,range);
      for (int i=0;i<5;i++) {
        int j = hand*15+i*3;
        vec3 a = pads[j]-p, b = pads[j+1]-p, c = pads[j+2]-p;
        shade = max(shade,falloff*max(fingerShade(a,b),fingerShade(b,c)));
      }
    }
    return shade;
  }
`;

const skinVertex = /* glsl */`
  #include <common>
  #include <skinning_pars_vertex>
  attribute vec2 uv1;
  uniform float rigScale, pressure, pelvis;
  uniform vec2 dilation;
  uniform vec3 aboveSea;
  ${legShader}
  uniform vec3 wince;
  uniform vec4 splash, mood, damage, tissue;
  uniform vec3 hair;
  uniform vec2 jawShape, brows;
  uniform mat4 headFromRig, restHead;
  uniform mat3 hoop;
  #ifdef PALMS
    uniform mat4 palmL, palmR, stoneFromRig;
    uniform vec4 landing;
    varying vec3 palmPoint;
  #endif
  uniform vec4 tonguePose;
  uniform vec3 muzzle;
  ${fingersShader}
  uniform vec4 cuff;
  uniform vec3 cuffAxis, cuffNormal;
  uniform vec2 sleeve;
  ${biteShader}
  float shadow(vec3 d, float radius) {
    vec3 sun = normalize(vec3(-.6,.784,.42));
    float height = dot(d,sun);
    float distance = length(d-sun*clamp(height,0.,4.));
    float core = 1.-smoothstep(radius*.61,radius*1.16+.13*max(.0,height),distance);
    return core * smoothstep(-.68*radius,.36*radius,height) * (1.-smoothstep(2.,6.,height));
  }
  varying float dry, sky, seam;
  varying vec2 seaPoint;
  varying vec2 brush, style;
  varying vec3 shade;
  varying vec3 pigment, surface, toEye, cheekPoint;
  void main() {
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <begin_vertex>
    vec4 tip = vec4(0.);
    // As the open chin approaches the chest, the tuft bends forward from
    // its roots. Roll the outside of the lower lip over the teeth. Work in
    // the bind pose so both deformations follow the entire jaw swing.
    style = uv1;
    #ifdef PALMS
      palmPoint = ((style.y > 0. ? palmL : palmR)*vec4(position,1.)).xyz/rigScale;
      palmPoint.x *= sign(style.y);
    #endif
    if (uv1.y == -6.) {
      // An unbroken ring around the tongue. The jaw carries the root,
      // the elastic tip bends over the lip and nods on landing.
      float t = tonguePose.x;
      float cap = clamp((uv.y*18.-13.)*.2,0.,1.)*1.5707963;
      // Feed the blade over the curve from inside the mouth. On the
      // way out its end is already round and at full width when it
      // crests the lower teeth. The root never travels with the tip.
      float station = .883*min(uv.y*18./13.,1.)+.117*sin(cap);
      float u = station*t;
      float a = 1.-u;
      // At first the tip is flat against the part inside his mouth.
      // Bring it up just as the whole width rolls over the lip.
      float unfurl = smoothstep(.196,.503,t);
      vec3 base = vec3(-.014,-.6,1.646);
      vec3 stem = vec3(-.182,.192+.309*unfurl,2.809);
      vec3 bend = vec3(-.792+.326*tonguePose.z,1.291+.269*tonguePose.y,4.403);
      vec3 end = vec3(-1.28+tonguePose.z,-.671+tonguePose.y,5.023+.194*tonguePose.y);
      vec3 centre = a*a*a*base + 3.*a*a*u*stem + 3.*a*u*u*bend + u*u*u*end;
      // Follow the tangent along the flexing blade. Keep the furrow,
      // rolled rim and wet highlight on the same side of the tongue.
      vec3 tangent = normalize(a*a*(stem-base)+2.*a*u*(bend-stem)+u*u*(end-bend));
      vec3 up = normalize(vec3(0.,tangent.z,-tangent.y));
      vec3 side = cross(up,tangent);
      float polar = uv.x*6.2831853;
      vec2 q = vec2(cos(polar),sin(polar))*cos(cap);
      float line = q.x+.093-.143*u;
      float crease = exp(-25.*line*line)*(1.-smoothstep(.72,.96,station));
      float swell = 1.-.331*crease;
      float width = .905-.191*smoothstep(.329,.714,u)-.112*sin(5.39*u);
      float thickness = .212+.175*unfurl;
      centre += (side*(width*q.x)+up*(thickness*q.y*swell))*smoothstep(.002,.135,t);
      vec3 facing = normalize(side*(q.x-5.1*crease*line*max(q.y,0.))+up*(1.65*q.y)+tangent*sin(cap));
      transformed = (restHead*vec4(centre*rigScale,1.)).xyz;
      objectNormal = mat3(restHead)*facing;
      style.y = -3.; // Inherit the same lip curl as the root, below.
      float reach = smoothstep(.082,.721,u);
      vec3 gloss = mix(vec3(.218,.019,.022),vec3(.816,.114,.103),reach);
      tip = vec4(gloss*(.729+.245*q.y+.27*u)*(1.-.49*crease),1.);
    } else if (uv1.x == 6.) {
      // Lift and cup the free part of the blade. Pin the gum to
      // the roots, including when he laughs with his jaw crooked.
      float s = uv.x-.515;
      float blade = (1.-smoothstep(.153,.338,abs(s)))*smoothstep(.08,.418,uv.y)
                  * (1.-smoothstep(.491,.699,uv.y))*jawShape.y;
      // Flatten the in-mouth arch as its tip unrolls past the teeth.
      transformed.y -= .324*blade*tonguePose.x*rigScale;
      blade *= 1.-tonguePose.x;
      float curl = tonguePose.w;
      vec3 flex = vec3(-.038-.293*curl*s,.077+.319*curl+.278*s*curl,.058+.121*curl);
      transformed += flex*(blade*rigScale);
      objectNormal.yz += vec2(-.265,.36)*(blade*curl);
      float root = smoothstep(.63,.761,uv.y)*(1.-smoothstep(.857,.987,uv.y));
      transformed.yz += vec2(.078,.028)*root*max(mood.x,mood.y)*rigScale;
    } else if (uv1.y == 1.5) {
      float end = smoothstep(.012,1.066,7.431-position.y/rigScale);
      transformed.yz += vec2(-.071,.896) * (end*wince.z*rigScale);
    } else if (uv1.x > 1. && uv1.x < 2.) {
      float lip = 2.*(uv1.x-1.);
      transformed.yz += vec2(-.035,.146) * (lip*wince.z*rigScale);
      style.x = 1.;
    }
    #include <skinnormal_vertex>
    #include <skinning_vertex>
    pigment = mix(color.rgb,tip.rgb,tip.w);
    #ifdef PALMS
      vec2 press = max(vec2(0.),sign(style.y)*landing.xy);
      if (press.x > 0. || press.y > 0.) {
        vec3 d = (stoneFromRig*vec4(transformed,1.)).xyz;
        float end = abs(d.x);
        float stop = smoothstep(12.644,13.548,end);
        // Unroll the skin around the edge on continuous rays from
        // inside the slab. A nearest-plane push tears the webbing as
        // it switches from top to front under a fully loaded palm.
        float land = press.x*(1.-smoothstep(14.,17.18,end));
        vec2 ray = vec2(max(0.,d.y+.815-stop), d.z);
        vec2 ext = abs(ray) / vec2(5.315,3.);
        float bevel = max(0.,.059-abs(ext.x-ext.y));
        float dist = max(ext.x,ext.y)+4.237*bevel*bevel;
        float rim = max(0.,.089-abs(1.-dist));
        vec2 push = ray*(land*(.972*max(0.,1.-dist)+2.729*rim*rim)/max(.316,dist));
        // Below the lip the fingers run along the relief. The pads
        // flatten against the gold without stretching towards the deck.
        float reach = smoothstep(3.15,4.185,palmPoint.y)*(1.-smoothstep(1.619,2.822,d.y));
        float ridge = max(0.,.427-abs(3.-d.z));
        float pad = .954*max(0.,3.-d.z)+.558*ridge*ridge;
        push = mix(push,vec2(0.,pad*land),reach);
        // On a centre punch only the knuckles touch. Flatten the
        // leading pad where it meets the moss, then roll onto its neighbour.
        float squash = max(0.,.474-abs(d.y));
        push.x += (.88*max(0.,-d.y)+.464*squash*squash)*press.y;
        transformed += vec3(0.,push)*mat3(stoneFromRig);
        vec3 axis = mat3(stoneFromRig)*objectNormal;
        axis.yz *= vec2(1.)+3.105*min(vec2(1.),abs(push));
        objectNormal = normalize(axis)*mat3(stoneFromRig);
      }
      // At full flex the heel unrolls out from under the forearm.
      // Lift the tiny patch of baked occlusion at the bind joint.
      float pad = 1.-smoothstep(-.578,.133,palmPoint.y);
      vec3 heel = mix(vec3(.279,.05,.019),vec3(.498,.13,.056),
                      1.-smoothstep(-.361,.315,palmPoint.z));
      pigment = mix(pigment,max(pigment,heel),pad);
    #endif
    #ifdef USE_COLOR_ALPHA
      sky = color.a;
    #else
      sky = 1.;
    #endif
    // The bruise and tape stay on the skin through the jaw and brow
    // animation. The diadem slides askew as the impacts accumulate.
    cheekPoint = (headFromRig*vec4(transformed,1.)).xyz / rigScale;
    if (style.y == 1.75 && cheekPoint.y > 2.51) {
      float skew = .032*damage.x + .087*damage.y + .062*damage.z + .046*damage.w - .046*tissue.z;
      vec2 delta = vec2(3.31-cheekPoint.y,cheekPoint.x)*skew;
      delta += vec2(.129,-.023)*damage.y;
      transformed += vec3(delta,0.)*mat3(headFromRig)*rigScale;
    }
    #ifndef PALMS
    // Roll the lobe with the cheek on a hard turn. The ear channel
    // leaves both the jaw below it and the brow in front untouched.
    if ((style.y == 1.75 || (style.x == 1. && style.y == 0.)) && abs(cheekPoint.x) > 2.42) {
      vec3 q = cheekPoint;
      vec3 drag = vec3(.102*tissue.z+.073*hair.x,.084*hair.y-.064*q.x*tissue.z,.083*hair.z-.13*tissue.w);
      if (style.y == 1.75 && q.y < 2.51) {
        vec3 axle = vec3(2.885,1.918,.679);
        mat3 fromRig = mat3(headFromRig);
        vec3 free = q-axle;
        transformed += (drag + hoop*free-free)*fromRig*rigScale;
        objectNormal = (hoop*(fromRig*objectNormal))*fromRig;
      } else if (style.x == 1.) {
        float ear = smoothstep(2.42,2.786,abs(q.x))*(1.-smoothstep(2.02,2.94,q.y))
                  * (1.-smoothstep(1.24,1.65,q.z));
        transformed += drag*mat3(headFromRig)*(ear*rigScale);
      }
    }
    // Comb each lock from its root. Its guard hairs share the same
    // displacement so the silhouette stays together on a head snap.
    if (style.x == 0. && style.y >= 0. && style.y < 1.7) {
      vec3 q = cheekPoint;
      float tipWeight = smoothstep(.21,1.,uv.y);
      float crest = smoothstep(3.48,5.52,q.y)*(.42+.58*tipWeight);
      float beard = style.y == 1.5 ? tipWeight : 0.;
      float ruff = smoothstep(1.82,2.99,abs(q.x))*(1.-smoothstep(1.03,2.16,q.y))*tipWeight;
      vec3 d = vec3(.451*hair.x,.303*hair.y-.142*q.x*hair.x,.441*hair.z)*crest;
      d += vec3(-.29*hair.x,.223*hair.y,-.209*hair.z)*beard;
      d += vec3(-.148*hair.x+.107*sign(q.x)*hair.y,.169*hair.y,-.15*hair.z)*ruff;
      transformed += d*mat3(headFromRig)*rigScale;
    }
    // Trapped air pushes out the muzzle just before the jaw snaps
    // shut. Pin the corners to the hinge and leave the hard bite alone.
    if (pressure != 0. && (style.x == 1. || style.x == 0.) && style.y < 1.7) {
      vec3 q = cheekPoint;
      float side = abs(q.x);
      float pad = smoothstep(1.62,2.48,q.z)*(1.-smoothstep(.28,1.303,abs(q.y-.319)));
      if (style.x == 0.) pad *= smoothstep(1.83,2.418,side)*.51;
      vec3 swell = vec3(.174*q.x,.086*(q.y-.35),.217+.083*side);
      transformed += swell*mat3(headFromRig)*(pressure*pad*rigScale);
    }
    // Carry the skin over the underlying bite in head space. Keep
    // cheekPoint in the material's original coordinates so the plaster,
    // bruise and skin grain all travel with the compressed cheek.
    if (style.y < 1.7 && any(notEqual(tissue,vec4(0.)))) {
      vec3 q = cheekPoint;
      float side = sign(tissue.x);
      float press = cheekLoad(q);
      vec3 d = vec3(0.);
      if (style.y < -3.5) {
        // The near brow bunches against the bridge.
        float close = smoothstep(-.11,.83,side*q.x);
        d = vec3(-tissue.x*.136,-.117*abs(tissue.x),.043)*close*abs(tissue.x);
      } else if (style.y < -1.9 || style.x == 7.) {
        // Teeth, gum and skin move together. Fold the fleshy corner
        // up over the canine, rolling the opposite lip out on release.
        d = squashBite(q,press,style.x < 2. ? 1. : 0.);
      } else if (style.x == 0.) {
        // The long cheek locks fold under the palm. Let the ends of
        // the crest and beard trail the skull, with their roots pinned.
        float crest = smoothstep(3.41,5.63,q.y);
        float whisker = smoothstep(1.71,3.18,abs(q.x))*(1.-smoothstep(1.18,2.32,q.y));
        float beard = style.y == 1.5 ? smoothstep(.31,.99,uv.y) : 0.;
        d.x = tissue.z*(.337*crest-.193*beard-.132*whisker)-.431*side*press;
        d.y = -.124*tissue.z*q.x*(crest+.62*whisker)-.17*press;
        d.z = -.453*press+.18*crest*tissue.w+.136*beard*abs(tissue.z);
      }
      transformed += d*mat3(headFromRig)*rigScale;
    }
    #endif
    // Separate emission before interpolation across the lip. Otherwise the
    // transition from throat to muzzle passes through the tooth and metal styles.
    shade.y = uv1.x == 5. ? 1. : 0.;
    if (shade.y > 0.) style.x = 1.;
    // Pack the collar under the lower jaw as Luke tips his head back. In
    // head space the cheek and larynx make a continuous cushion for the fur.
    if (style.y >= 2.) {
      vec3 q = (headFromRig*vec4(transformed,1.)).xyz / rigScale;
      float inside = (1.-smoothstep(1.705,2.769,abs(q.x)))*smoothstep(-3.12,-1.992,q.y);
      // Leave space between neighbouring fibres even at full compression.
      inside *= .74*smoothstep(-.182,.147,headFromRig[1].z);
      // On the turn away from a blow the raised shoulder can cross the
      // outside of the folded cheek. Spread the compression across
      // several rows so the shorter fibres don't poke through a lock
      // as he winks and turns away.
      float cheek = (1.-smoothstep(1.741,3.426,abs(q.x)))*smoothstep(-1.12,.037,q.y);
      inside = max(inside,.81*cheek);
      float depth = 1.024-.418*clamp(-q.y+.42,0.,2.07);
      float press = inside*max(0.,q.z-depth);
      // On the first intake the throat comes right down onto the
      // breast. Keep the tips of the coat behind the open mouth.
      float throat = (1.-smoothstep(.79,1.62,abs(q.x)))*smoothstep(-1.74,-.732,q.y);
      press = max(press,throat*max(0.,q.z-.72));
      // When he leans forward to spit, the open jaw meets the breast
      // below the collar. Let the fur give as the lip rolls over it.
      float jaw = (1.-smoothstep(1.44,2.364,abs(q.x)))*smoothstep(-3.38,-1.74,q.y);
      press += jaw*.815*max(0.,q.z-press-1.027);
      // Only the collar and breast can meet the underside of the chin.
      // On a low nod the cuff can project inside the same silhouette, a
      // full forearm in front of him. Bind the falloff to the coat.
      vec2 rest = position.xy/rigScale;
      float collar = smoothstep(2.28,5.09,rest.y)*(1.-smoothstep(4.43,5.45,abs(rest.x)));
      // When he bends over the wipe, the coarse collar folds under
      // the chin before the short nap of the breast does.
      if (style.y < 2.5) press += .113*jaw*smoothstep(.17,.853,press);
      press *= collar;
      transformed -= vec3(headFromRig[0].z,headFromRig[1].z,headFromRig[2].z)
                     * (rigScale*press);
      // The cheek strike folds his arm right across the deltoid. Comb
      // the shoulder fur behind the moving cuff in the rig's own space,
      // so it also stays behind it in reflections and on oblique shots.
      if (cuff.w > 0.) {
        vec4 gap = min(abs(skinIndex-sleeve.x),abs(skinIndex-sleeve.y));
        float layer = dot(skinWeight,step(.5,gap));
        vec3 d = transformed/rigScale-cuff.xyz;
        float along = clamp(dot(d,cuffAxis),-1.08,2.687);
        d -= along*cuffAxis;
        float height = dot(d,cuffNormal);
        float edge = length(d-height*cuffNormal);
        float give = layer*cuff.w*(1.-smoothstep(1.22,2.83,edge));
        float taper = 1.552+.146*along-.16*edge*edge;
        // Compress the locks asymptotically. Flattening them to a
        // common radius makes their layered tips fight for depth.
        float under = max(0.,height+taper+.63);
        transformed -= cuffNormal*(give*rigScale*under*under/(under+.63));
      }
    }
    // The bridge crinkles as he bares his teeth. Flare the nostrils, letting
    // the nose flatten and ride up over the knuckles on a wipe.
    if (style.x == 7.) {
      vec3 q = (headFromRig*vec4(transformed,1.)).xyz / rigScale;
      if (q.y > .64 && q.y < 2. && q.z > 2.3) {
        float snarl = mood.x*(.65+.35*mood.w);
        float flare = dilation.x+dilation.y*(2.*smoothstep(-.426,.426,q.x)-1.);
        vec3 d = vec3(q.x*(.124*snarl+.12*mood.z+.168*flare),
          snarl*(.051+.14*abs(q.x)) + mood.z*(.14-.41*(q.y-1.22))+flare*(.066+.364*(q.y-1.22)),
          .068*snarl-.151*mood.z+.142*flare);
        transformed += d * mat3(headFromRig) * rigScale;
      }
    }
    // Move both rows of teeth, the wet lip and their corners together. A
    // wince releases the smile. Anger inverts its arc and lifts the centre.
    if (style.y < -2.) {
      vec3 q = (headFromRig*vec4(transformed,1.)).xyz / rigScale;
      float k = smileArc(q.x), ripple = 0.;
      float brow = .442-.657*smoothstep(.264,1.621,abs(q.x));
      if (splash.x > 0.) {
        float brace = splash.y, settle = splash.z;
        if (style.y < -3.5) {
          brow *= 1.-1.013*brace+.051*settle;
          brow -= .169*brace+(.16-.123*k)*settle;
        } else if (uv1.x >= 1. && uv1.x <= 1.5) {
          // Only the fleshy part of the lip. Teeth stay on their hinges.
          float rim = smoothstep(1.594,3.14,q.z)*(-2.-style.y);
          float corner = smoothstep(.26,1.754,abs(q.x));
          float width = mix(.209*brace+.148*settle,.062*brace+.031*settle,corner);
          ripple = rim*(width*(1.-2.*smoothstep(-1.18,-.31,q.y))+.068*settle*k-.103*brace*corner);
        }
      }
      // The lower jaw remains round as the upper lip curls. Use
      // the actual hinge weight all the way to the fangs.
      float lower = dot(skinWeight, 1.-step(vec4(.5),abs(skinIndex-vec4(jawShape.x))));
      float lips = biteHeight(q,k,-style.y-2.,lower,ripple);
      if (style.y >= -3.5) {
        // Let the plaster follow the cheek without stretching like the lip.
        cheekPoint.y += .74*damage.y*(lips+.147);
      }
      float arch = q.x > 0. ? brows.x : brows.y;
      float raised = wince.y*brow + arch*(.194+.632*brow);
      // The slack brow still rides down with the splash. Let the
      // outer edge clear the last stroke of the painted cross.
      raised += tonguePose.x*(q.x < 0. ? .219 : .127);
      transformed += vec3(headFromRig[0].y,headFromRig[1].y,headFromRig[2].y)
          * (rigScale*(style.y < -3.5 ? raised : lips));
    }
    if (skinIndex.x == pelvis && position.y < -2.28*rigScale) {
      // The wrap, guard hairs and fur share the same longitudinal
      // coordinate. Bend the normals along with the weighted calf.
      float len = 10.34*rigScale;
      float t = (-position.y-.974*rigScale)/len;
      float side = sign(position.x);
      transformed += legOffset(t,side);
      vec3 slope = (legOffset(t+.005,side)-legOffset(t-.005,side))/(.01*len);
      objectNormal.y = (objectNormal.y+dot(slope.xz,objectNormal.xz))/(1.-slope.y);
    }
    dry = transformed.y + aboveSea.y;
    seaPoint = transformed.xz + aboveSea.xz;
    seam = transformed.x+.26*(transformed.z-splash.w);
    vec3 p = transformed/rigScale;
    shade.z = 0.;
    shade.x = style.y >= 2. ? shadow(muzzle-p,2.42) : 0.;
    bool hand = abs(abs(style.y)-1.125) < .14;
    if (!hand) {
      shade.x = max(shade.x,.88*max(shadow(leftHand-p,2.28),shadow(rightHand-p,2.28)));
      if (style.y < 1.9) shade.x = max(shade.x,underFingers(p));
      // The pads block the soft light as they sink into the muzzle.
      // Use the same pressure patch as the squash so the occlusion
      // moves up to the brow or down to the jaw with the strike.
      if (tissue.x != 0. && (style.y < -1.9 || style.x == 7. || (style.y == 0. && style.x <= 1.))) {
        float load = cheekLoad(cheekPoint);
        float cover = smoothstep(.0,.627,shade.x);
        shade.z = .77*load + (.578-.37*load)*cover*abs(tissue.x);
      }
    }
    if (tip.w > 0.) style.y = -6.;
    brush = uv;
    surface = normalize(normalMatrix * objectNormal);
    vec4 mv = modelViewMatrix * vec4(transformed, 1.);
    toEye = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

const skinFragment = /* glsl */`
  uniform sampler2D grain;
  uniform vec4 heat, mood, damage, tonguePose;
  ${enamelShader}
  ${washShader}
  #ifdef PALMS
    varying vec3 palmPoint;
    uniform vec4 rider, landing;
    // The broad back of the hand has triangles larger than a wheel.
    // Evaluate the shadow where the light meets the skin, after both
    // have been interpolated. Keep it visible through the strike flash.
    float boardShadow(vec3 toFeet) {
      vec3 d = toFeet * mat3(viewMatrix);
      float lift = max(0.,d.y);
      vec2 projected = d.xz + vec2(.467,-.274)*lift;
      float spot = length(projected*vec2(.79,1.19));
      float core = 1.-smoothstep(.216,1.32+.52*lift,spot);
      float sun = core*(1.-smoothstep(.16,1.96,abs(d.y)))/(1.+.57*lift*lift);
      // Near contact, the board also blocks sky light on the curved
      // knuckle. Let this fall away quickly when the wheels lift off.
      float gap = length(d*vec3(.76,1.65,.524));
      return max(sun, .70*(1.-smoothstep(.33,1.92,gap)));
    }
  #endif
  uniform float cool;
  uniform vec4 splash;
  varying float dry, sky, seam;
  varying vec2 seaPoint;
  varying vec2 brush, style;
  varying vec3 shade;
  varying vec3 pigment, surface, toEye, cheekPoint;
  float kind(float i) { return 1. - smoothstep(.1, .9, abs(style.x - i)); }
  float sat(float x) { return clamp(x, 0., 1.); }
  void main() {
    vec3 n = normalize(surface), v = normalize(toEye);
    vec3 key = normalize(vec3(-.6, .68, .62));
    float fur = kind(0.), skin = kind(1.), gold = kind(2.), teal = kind(3.), teeth = kind(4.);
    float tongue = kind(6.), snout = kind(7.), gem = kind(8.), nail = kind(9.);
    float metal = gold + gem;
    vec4 fibres = texture2D(grain,brush);
    vec3 stroke = fibres.rgb - .5;
    // A single UV unit spans a whole eyelid, but only half a knuckle.
    // Keep the dry skin grain in proportion on the two different charts.
    bool hand = abs(abs(style.y)-1.125) < .14;
    vec3 hide = texture2D(grain, brush * (hand ? vec2(.112,.172) : vec2(.641))).rgb - .5;
    float chest = step(2.5,style.y);
    vec3 nap = texture2D(grain,brush*vec2(.264,1.073)+.003*stroke.gb).rgb - .5;
    float locks = stroke.r*.94+stroke.b*.372+nap.r*.268+nap.b*.093;
    vec3 base = pigment * (1. + locks * fur * (1. - .58 * chest)
                    + (hide.g * .146 + stroke.g * .094) * (skin + snout + gold));
    // Purple swelling on his right socket. The plaster uses a rounded
    // signed distance in cheek space, so its weave and perforations follow
    // the moving cheek even through a grimace and in the water reflection.
    if (damage.y > 0. && skin > .94 && !hand && cheekPoint.z > 1.1 && cheekPoint.x < -.14) {
      vec2 eye = (cheekPoint.xy-vec2(-.974,2.175))*vec2(1.16,1.32);
      float lump = length(eye+.048*hide.gb);
      float plum = (1.-smoothstep(.727,1.29,lump))*damage.y;
      base = mix(base,vec3(.295,.063,.184)*(1.+.37*hide.g+.274*eye.y),plum*.89);
      vec2 q = cheekPoint.xy-vec2(-1.432,.91);
      q = mat2(.887,-.461,.461,.887)*q;
      float bandage = length(max(abs(q)-vec2(.354,.095),vec2(0.)))-.113;
      float aa = clamp(fwidth(bandage)*.636,.003,.056);
      float tape = (1.-smoothstep(-aa,aa,bandage))*damage.y;
      float seam = smoothstep(.02,.046,abs(abs(q.x)-.174));
      float edge = smoothstep(-.045,-.019,bandage);
      float dist = length((fract(q*vec2(9.3,8.4)+vec2(0.,.5))-.5)*vec2(.108,.119));
      float holes = (1.-smoothstep(.017-aa,.022+aa,dist))*smoothstep(.153,.241,abs(q.x));
      vec3 plaster = mix(vec3(1.,.69,.325),vec3(.827,.413,.172),smoothstep(.154,.217,abs(q.x)));
      plaster *= (1.+hide.r*.214-.54*holes-.193*(1.-seam))*(1.-edge*.381);
      base *= 1.-.56*(1.-smoothstep(-.016,.066,bandage))*damage.y;
      base = mix(base,plaster,tape);
    }
    // A pair of short, tapered folds at each bend. The UVs count individual
    // finger segments so the strokes follow the pads as they curl.
    float squeeze = 0.;
    #ifdef PALMS
      squeeze = max(style.y > 0. ? landing.z : landing.w,
                    max(.57*sign(style.y)*landing.x,.81*sign(style.y)*landing.y));
    #endif
    float handRidge = 0.;
    if (hand && skin > .9) {
      float x = brush.x;
      float joint = clamp(floor(brush.y+.5),0.,2.);
      float arc = brush.y - joint + (.094-.027*joint)*x*x - .026*x;
      float aa = max(.007,.51*fwidth(arc));
      float dorsal = smoothstep(1.067,1.235,abs(style.y));
      float span = (1.-smoothstep(.235,.796,abs(x+.074*joint-.069)))*
                   (.432*smoothstep(-.115,-.032,brush.y)+.568*smoothstep(.38,.75,brush.y));
      float crease = 1.-smoothstep(.009-aa,.016+aa,abs(arc-.061));
      float fold = 1.-smoothstep(.006-aa,.013+aa,abs(arc+.034+.025*x));
      float lip = 1.-smoothstep(.008-aa,.023+aa,abs(arc-.088));
      float worn = .48+.52*smoothstep(-.42,.13,hide.g+.24*stroke.g);
      handRidge = (.161*lip-.354*crease-.229*fold*span)*span*(.51+.49*dorsal)*worn;
      base *= (1.+handRidge+.051*hide.b)*vec3(.965,.972,.998);
      #ifdef PALMS
      // Follow the row of knuckles in the open palm, before any
      // finger curls. The pinky sits lower and turns in a little.
      vec3 p = palmPoint;
      float knuckle = floor(clamp((p.x+1.58)/.795,0.,3.));
      vec2 centre = knuckle < .5 ? vec2(-1.14,2.66) :
                    knuckle < 1.5 ? vec2(-.4,3.) :
                    knuckle < 2.5 ? vec2(.42,3.12) : vec2(1.22,2.95);
      vec2 d = p.xy-centre;
      float dorsalFace = smoothstep(.28,.62,p.z);
      float square = d.x*d.x;
      float drag = .04-.013*knuckle+.056*abs(knuckle-1.218);
      float ridge = (d.y+drag)+(.192-.117*knuckle)*d.x-.78*square+.021*stroke.g;
      float pad = (1.-smoothstep(.063,.124,square))*(1.-smoothstep(.217,.563,abs(ridge)));
      float width = clamp(.69*fwidth(ridge),.012,.114);
      float crinkle = 1.-smoothstep(.013-width,.029+width,abs(ridge+.101));
      float crease2 = 1.-smoothstep(.009-width,.023+width,abs(ridge-.016-.091*d.x));
      float scuff = 1.-smoothstep(.013-width,.027+width,abs(ridge+.149));
      float lines = (1.-smoothstep(.089,.351,abs(d.x+.027*(1.-knuckle))))*(.844+.482*hide.g);
      base *= 1.+dorsalFace*lines*(.163*scuff-.321*crinkle-.188*crease2);
      base += (vec3(.067,.016,.005)+squeeze*vec3(.193,.093,.057))*dorsalFace*pad;
      base += vec3(.127,.061,.028)*squeeze*dorsal*span*(1.-smoothstep(.079,.301,abs(arc)));
      // Two soft folds over the palm pad. Keep both ends tapered.
      float heel = (1.-smoothstep(.87,1.461,abs(p.x)))*smoothstep(.114,.384,-p.z);
      float curl = p.y+.125*(p.x-.183)*(p.x-.183)-.071*p.x;
      float palmLine = abs(curl-2.298-.02*hide.g);
      float palmFold = abs(curl-1.672+.136*p.x);
      float foldWidth = clamp(.56*fwidth(curl),.017,.096);
      base *= 1.-heel*(.33*(1.-smoothstep(.018-foldWidth,.05+foldWidth,palmLine))
                    +.201*(1.-smoothstep(.015-foldWidth,.058+foldWidth,palmFold)));
      #endif
    }
    if (nail > .94) {
      // A pale free edge catches the light above the knuckle. Use
      // the nail's own chart so the crescent stays put in a fist.
      vec2 q = brush*vec2(.974,1.);
      float aa = max(.026,.47*fwidth(q.y));
      float arc = q.y+.187*q.x*q.x+.045*q.x;
      float edge = smoothstep(.633-aa,.75+aa,arc)*(1.-smoothstep(.83,1.,abs(q.x)));
      // Keep a warm, translucent strip where the plate meets the pad.
      // The pale half moon spreads forward under load, then recedes.
      float bed = q.y+.723-.343*q.x*q.x;
      float soft = 1.-smoothstep(.011,.218+aa,abs(bed));
      float core = (1.-smoothstep(.536,1.039,abs(q.x)))*smoothstep(-.114-aa,.147+aa,bed);
      float moon = core*(1.-smoothstep(.228-aa,.394+aa,bed-.433*squeeze));
      float satin = core*(.38+.443*hide.g+.32*smoothstep(.22,.74,q.y));
      base = base*vec3(.912,.851,.878)+vec3(.172,.126,.097)*satin;
      base += vec3(.155,.118,.089)*moon+.022*stroke.g;
      base += vec3(.247,.174,.102)*edge+vec3(.137,.041,.017)*soft;
    }
    // A narrow, woven island border around the hems and the sash. The two
    // patterns use local garment coordinates and soften below pixel size.
    if (style.y < -1.4 && style.y > -1.9) {
      bool belt = style.y < -1.7;
      vec2 st = belt ? brush : brush*vec2(1.28,1.);
      float phase = abs(fract(st.x)-.5);
      float band = st.y + (belt ? .0 : .074) + .014*nap.b;
      float aa = max(.009,.63*fwidth(band)+.056*fwidth(st.x));
      float selvage = abs(band-(belt ? .0 : .271*(phase-.26)));
      float bend = abs(abs(band)+phase*.4-.187);
      float wire = abs(abs(band)-.249);
      float ring = 1.-smoothstep(.018-aa,.025+aa,wire);
      float stitch = 1.-smoothstep(.022-aa,.033+aa,belt ? bend : abs(selvage-.094));
      vec3 silk = belt ? vec3(.942,.173,.028) : vec3(.014,.552,.363);
      float inlay = 1.-smoothstep(.203,.307,abs(band));
      base = mix(base,base*.34,inlay*.81);
      base = mix(base,silk,stitch*inlay*.859);
      base = mix(base,vec3(.968,.427,.049),ring*.985);
      base *= 1.+.231*stroke.g+.106*nap.b;
    }
    vec3 hemi = mix(vec3(.286, .184, .223), vec3(.392, .457, .563), .5 + .5 * n.y);
    float front = dot(n, key);
    float light = smoothstep(-.44, .93, front);
    float edge = pow(1. - sat(dot(v, n)), 2.15);
    float kicker = sat(dot(n, normalize(vec3(-.93, .54, -.51))));
    float fill = sat(dot(n, normalize(vec3(1., .41, -.58))));
    vec3 result = base * (hemi + vec3(.829, .74, .607) * light + .077);
    // Keep the fur at the roots in the same shadow as the coat underneath.
    // Only the tips are translucent enough to catch the full backlight.
    float pelt = fur * (1.-smoothstep(.04,.19,abs(style.y-2.25)));
    float tips = smoothstep(.21,.92,brush.y+.062*nap.b);
    float roots = pelt*(1.-tips);
    result *= 1.-.178*roots;
    float exposure = mix(1.,.088+.912*sky*sky,fur)*(1.-.54*roots);
    // On the narrow tips, a whole lock can turn away from the light
    // within one pixel. Soften the cool glints there to avoid a dotted
    // line moving across the shoulder. Keep the warm rim on its silhouette.
    vec3 nx = dFdx(n), ny = dFdy(n);
    float spread = dot(nx,nx)+dot(ny,ny);
    fill *= 1.-.944*pelt*spread/(.014+spread);
    #ifdef PALMS
      // The bases of the fingers touch. Keep the skylight on the
      // outside of the hand without tracing each joint in white.
      float web = smoothstep(-.11,.24,palmPoint.z)
                * (1.-smoothstep(.317,1.075,abs(palmPoint.y-2.996)))
                * (1.-smoothstep(1.315,1.743,abs(palmPoint.x)));
      fill *= 1.-.745*web;
      kicker *= 1.-.38*web;
    #endif
    vec3 sun = vec3(1., .491, .173);
    result += exposure * (base * 1.8 + sun * (.129 + .204 * fur)) * pow(kicker, 3.) * 1.65;
    vec3 skyTint = hand ? vec3(.129,.119,.184) : vec3(.082,.116,.221);
    result += (skyTint + base * .84) * fill * fill * mix(1.,.21+.79*sky,fur);
    result += sun * exposure * pelt * tips * (.43+.26*stroke.r) * pow(kicker,4.);
    vec3 rim = hand ? vec3(.321,.313,.382) : vec3(.192,.282,.471);
    result += exposure * (sun * kicker * 1.32 + rim * fill) * edge * (.62 + .94 * fur - .46 * nail);
    float gloss = .036 * skin + .07 * teeth + .19 * snout + .095 * tongue + (style.y < -1.4 ? .019 : .17) * teal + .046 * nail;
    float halfway = sat(dot(n, normalize(key + v)));
    result += gloss * pow(halfway, 26.) * vec3(1., .769, .561);
    result += exposure * fur * (.036 + .043 * stroke.r + .051*nap.b) * pow(halfway, 9.) * vec3(1., .589, .358);
    // A scroll on the diadem can turn through several normals in a
    // pixel. Broaden its glint by that spread, keeping the facets of
    // the jewel sharp. Evaluate derivatives before the material branch.
    if (metal > .01) {
      vec3 refl = reflect(-v, n);
      float polish = 1./(1.+7.77*spread);
      float band = mix(smoothstep(-.14,.2,refl.y),.46,.58*(1.-polish));
      float bounce = mix(light,.68,.371*(1.-polish));
      float shine = (.181+.819*polish)*pow(sat(dot(refl,key)),2.+20.*polish)
                  + (.147+.313*polish)*pow(1.-abs(refl.y-.23)*.55,3.+15.*polish);
      result = mix(result, base * (.275 + .533 * bounce + .45 * band + .35 * edge)
                 + mix(vec3(.943, .627, .27), vec3(.54, 1.4, 1.66), gem) * shine, metal);
    }
    float throat = shade.y;
    float glow = (1.-cool)*heat.y;
    if (throat > 0.) {
      // Bowl the dark palate behind the bite. During a charge, licks
      // of lime rise from the throat and light the underside of the arch.
      vec2 p = brush*vec2(1.,1.23);
      float radius = length(p);
      float rim = smoothstep(.226,.557,radius);
      vec3 deep = base*vec3(.65,.382,.51)+vec3(.003,.0001,.003);
      vec3 folds = base*vec3(.93,.576,.713)+vec3(.014,.002,.006);
      vec3 bowl = mix(deep,folds,rim)*(.9+.13*stroke.g);
      if (glow > 0.) {
        float b = heat.w;
        float jet = .49+.106*sin(6.14*b)+.058*sin(10.7*b);
        float lift = smoothstep(-.24,.147,p.y);
        float bend = p.x+.073*lift*sin(11.6*p.y-6.36*b)+.019*sin(8.9*p.y+3.73*b);
        float wisp = sin(28.*bend+1.69*b)+.31*sin(32.*p.x+4.28*b);
        float wave = .918*p.y+.117-(.057+.064*lift)*wisp;
        float front = length(vec2(bend,wave))+.017*stroke.g;
        float coal = 1.-smoothstep(.034,.541,radius);
        float flame = 1.-smoothstep(.213*jet,.281+.233*jet,front);
        float spark = 1.-smoothstep(.067,.297*jet+.094,front+.067*wisp);
        vec3 source = vec3(.007,.281,.059)*coal + vec3(.157,.798,.015)*flame
                    + vec3(.972,1.324,.137)*spark*jet;
        bowl += glow*source;
      }
      result = mix(result,bowl,throat);
    }
    if (tongue > .5) {
      // Split the reflection across the furrow. The light dies
      // against the roots and rolls over onto the knockout tongue.
      float roll = smoothstep(1.52,3.43,cheekPoint.z)*damage.w;
      float s = abs(brush.x-.515);
      float tip = (1.-smoothstep(.172,.325,s))*smoothstep(.183,.449,brush.y)
                * (1.-smoothstep(.569,.713,brush.y));
      float arch = .486+1.876*(s-.079)*(s-.079)+.018*sin(15.*brush.x);
      float crest = 1.-smoothstep(.006,.064,abs(brush.y-arch));
      float groove = smoothstep(.004,.064,s);
      float polish = tip*groove*crest*(.237+.64*halfway);
      float gum = smoothstep(.64,.748,brush.y);
      vec3 flesh = base*(.589+.453*light+.27*tip-.107*gum);
      float ridge = cos((brush.x-.5)*42.57);
      float root = gum*(.45+.224*ridge)*(1.-smoothstep(.821,.942,brush.y));
      flesh *= 1.+.146*stroke.g+.082*hide.g-.354*root*(1.-roll);
      flesh += vec3(.028,.007,.003)*gum*(1.-roll)*(.669+.361*ridge);
      flesh += vec3(.131,.034,.024)*polish*(1.-roll);
      flesh += vec3(.254,.094,.068)*pow(halfway,14.)*mix(.66*tip+.31*gum,1.,roll);
      flesh += .072*edge*roll;
      float beam = (1.-smoothstep(.261,.694,brush.y))*(1.-smoothstep(.121,.455,s));
      flesh += glow*(vec3(.028,.048,.001)+vec3(.372,.687,.038)*beam*beam);
      if (style.y < -5.) {
        // On the fold the chart wraps all the way round. Run two
        // highlights down the wet ridges and lose them at the round tip.
        float lit = smoothstep(.063,.629,brush.y);
        float wide = sin(6.2831853*brush.x);
        float rollLight = smoothstep(.071,.603,wide);
        float strip = pow(max(0.,1.-abs(.745-wide)),11.);
        float glaze = strip * smoothstep(.194,.367,brush.y)
          * (1.-smoothstep(.49,.884,brush.y)) * rollLight;
        flesh = base*(.589+.554*light+.048*stroke.g);
        flesh += vec3(.238,.116,.102)*pow(halfway,17.)*lit;
        flesh += vec3(.106,.033,.022)*glaze*(.51+light);
        flesh *= .69+.31*lit;
      } else {
        float shadow = tonguePose.x*tip;
        flesh *= vec3(1.)-shadow*vec3(.738,.821,.863);
      }
      result = mix(result,flesh,tongue*.954);
    }
    float gum = skin*step(style.y,-2.91)*smoothstep(.27,.524,.78-pigment.g);
    result = mix(result,base*(.733+.265*light),gum*(1.-throat)*.56);
    result = mix(result,enamel(base,light,halfway),teeth);
    result = mix(result, base * .56, snout * (1. - smoothstep(.007, .061, pigment.r)));
    result *= mix(vec3(1.),vec3(.309,.366,.518),shade.x*.91);
    result *= 1.-vec3(.521,.773,.727)*shade.z;
    result += teeth*glow*backlight(n,v);
    float reflected = (1.-smoothstep(.39,2.014,length(cheekPoint-vec3(0.,.85,3.45))))*max(snout,skin);
    // The upper lip shields the dark nose from the glow. Catch just
    // a thin bounce on its underside and leave the nostrils black.
    float underside = smoothstep(.19,.93,-n.y)*smoothstep(.009,.046,pigment.r);
    float spill = (1.-cool)*mix(1.,.185*underside,snout);
    result += spill*heat.y*reflected*vec3(.073,.254,.019);
    result += spill*heat.x*(base*vec3(.343,.153,.042)+(.04+.287*edge)*vec3(.372,.741,.034));
    result *= vec3(1.) + mood.x*skin*step(style.y,-1.5)*vec3(.187,-.283,-.321);
    // Catch the hit on the hand and on edges facing the light. Preserve the
    // dark eyebrows, nose and fur values all the way through the impact.
    float strike = .138;
    #ifdef PALMS
      vec3 toFeet = toEye+(viewMatrix*vec4(rider.xyz,1.)).xyz;
      strike += .99*rider.w*(1.-smoothstep(1.5,12.,length(toFeet)));
    #endif
    result += heat.z*strike*(vec3(1.,.397,.106)*(.083+edge*1.32)+result*.621);
    #ifdef PALMS
      result *= mix(vec3(1.),vec3(.135,.097,.177),rider.w*boardShadow(toFeet));
    #endif
    // Let broken patches of foam climb the wet coat at splashdown. 'dry' is
    // measured after skinning, before the tilted deck transforms the island.
    if (splash.x > 0. && style.y >= 2.) {
      // Runoff breaks into narrow rivulets. The shine retreats with the
      // water, leaving damp, darker fur on the shoulders and chest.
      float age = splash.x;
      vec2 channel = vec2(.077,.226)*vec2(seam,dry+.112*sin(1.328*seam));
      vec4 sheet = texture2D(grain,channel+vec2(0.,.796*age));
      vec4 drip = texture2D(grain,vec2(.416,.57)*channel+vec2(0.,.419*age)+.0017*sheet.rb);
      float run = .44*sheet.b+.37*drip.b+.19*drip.r;
      float height = 9.29+.178*abs(seam)+3.7*(run-.48)+1.13*nap.b+.41*stroke.b;
      float surge = smoothstep(.041,.386,age)*height;
      float reach = (1.-smoothstep(surge-2.71,surge+.73,dry))*smoothstep(.01,.23,age);
      float crest = surge - 5.19*smoothstep(.362,1.215,age);
      float film = 1.-smoothstep(crest-2.32,crest+.13,dry);
      float fizz = .23+.77*smoothstep(.227,.796,run+.162*stroke.r);
      float shine = .046+.482*edge+.072*light+.214*pow(halfway,16.);
      vec3 sheen = vec3(.023,.083,.131)*fizz*(.284+shine);
      float pool = .514*run+.203*sheet.r+.283*drip.b;
      float trail = smoothstep(.672,.821,pool)*(.374+.626*film);
      float bead = smoothstep(.68,.806,run+.066*stroke.r+.13*nap.b);
      sheen += vec3(.156,.324,.419)*trail*(.527+shine);
      sheen += vec3(.215,.382,.479)*bead*(.68+shine);
      result *= mix(vec3(1.),vec3(.442,.518,.605),reach*(.758+.242*fizz));
      result += reach*sheen*(.124+.876*film)*(.314+.58*pelt);
    }
    // Keep the salt rim irregular as it climbs the flexing calf.
    // A thinner wet band trails each receding wave.
    if (dry < 3.64) {
      float lap = washHeight(seaPoint,heat.w);
      float edge = dry - lap - .33*(stroke.b-.43);
      float wet = 1.-smoothstep(-.24,2.637,edge+.448*nap.r+.342*stroke.b);
      float foam = 1.-smoothstep(-.36,.443,edge+.493*(nap.g-.28)+.416*(stroke.g-.31));
      float bubbles = smoothstep(.432,.728,.52*stroke.b+.48*nap.g);
      result = mix(result,result*vec3(.261,.445,.581)+vec3(.006,.06,.118),wet);
      result += vec3(.047,.133,.164)*bubbles*wet*(.38+.052*light);
      result = mix(result,vec3(.776,1.,.985),foam*(.422+.423*bubbles));
    }
    #ifdef FRINGE
      gl_FragColor = vec4(result, .71*fibres.a);
    #else
      gl_FragColor = vec4(result, 1.);
    #endif
    #include <colorspace_fragment>
  }
`;

const eyeVertex = /* glsl */`
  ${fingersShader}
  uniform mat4 eyeInRig;
  uniform float rigScale;
  varying float shadow;
  varying vec3 ball, viewer;
  varying vec2 axis;
  void main() {
    ball = position;
    shadow = underFingers((eyeInRig*vec4(position,1.)).xyz/rigScale);
    vec3 scale = vec3(length(modelViewMatrix[0].xyz),length(modelViewMatrix[1].xyz),length(modelViewMatrix[2].xyz));
    vec2 right = modelViewMatrix[0].xy / scale.x;
    axis = normalize(vec2(.38+.62*max(0.,right.x),.62*right.y));
    viewer = normalize((-modelViewMatrix[3].xyz * mat3(modelViewMatrix)) / scale);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;
const eyeFragment = /* glsl */`
  varying vec3 ball, viewer;
  varying vec2 axis;
  uniform vec4 expression, mood, damage, lids, attention;
  uniform vec3 glance, dizzy;
  uniform float signX, peek, crosses;
  varying float shadow;
  float disc(float d, float r, float aa) { return 1. - smoothstep(r - aa, r + aa, d); }
  void main() {
    vec2 aim = mix(expression.xy,glance.xy,glance.z);
    aim = mix(aim,vec2(dizzy.y*signX,dizzy.z+.119*lids.z*signX),dizzy.x);
    // Between laughs he cracks one eye open straight at the lens.
    aim = mix(aim,clamp(viewer.xy*.83,vec2(-.44,-.39),vec2(.44,.23)),peek);
    vec2 p = ball.xy, offset = aim - vec2(signX * .116, .024);
    float aa = max(.007, fwidth(p.y) * .68);
    // Keep a round core in each iris when his head pitches all the way down.
    // Ease between the cornea and its image plane, leaving the gaze and eyelids
    // attached to the skull, including in the water's reverse view.
    float steep = smoothstep(.283,.948,length(viewer.xy-offset));
    offset = mix(offset, viewer.xy, steep*vec2(.118,.208));
    vec3 along = vec3(1.,0.,0.) - viewer * viewer.x;
    along *= inversesqrt(max(.0001,dot(along,along)));
    vec3 across = cross(viewer,along);
    vec3 rel = ball - vec3(offset,sqrt(max(.0001,1.-dot(offset,offset))));
    vec2 q = mix(p-offset,vec2(dot(rel,along),dot(rel,across)),.686*steep);
    float bruise = signX < 0. ? damage.y : 0.;
    float d = length(q)*(1.+.507*dizzy.x+.143*damage.z+attention.z);
    float heat = max(mood.x, smoothstep(.55, 1.1, expression.w));
    vec3 white = mix(vec3(1., .922, .764), vec3(.53, .284, .157), smoothstep(.43, 1., length(p)));
    vec3 iris = mix(vec3(.23, .053, .009), vec3(1., .398, .026), smoothstep(-.3, .4, -q.y));
    // Draw the spokes under a honey-coloured lower rim. Pixel
    // coverage removes them before they can strobe on a small iris.
    float polar = atan(q.y,q.x);
    float rays = .5 + .27*cos(23.*polar) + .14*cos(39.*polar+.64) + .09*cos(44.*polar-1.7);
    float detail = 1.-smoothstep(.017,.055,aa);
    float edgeLight = smoothstep(-.079,.241,-q.y)*(1.-smoothstep(.413,.47,d));
    float illuminate = 1. + detail*(rays-.5)*.429 - .238*smoothstep(.383,.487,d);
    iris *= illuminate;
    iris += heat*vec3(.809,.184,.001) + edgeLight*vec3(.31,.212,.073);
    vec3 c = mix(white, vec3(.049, .014, .006), disc(d, .529, aa));
    c = mix(c, iris, disc(d, .472, aa));
    float pupil = .302 - heat * .063;
    vec3 black = mix(vec3(.021,.009,.012),vec3(.009,.002,.003),smoothstep(-.27,.195,q.y));
    c = mix(c, black, disc(d, pupil, aa));
    float top = .257 + .158*smoothstep(-.31,.11,aim.y) + .414 * signX * p.x - .136 * p.x * p.x;
    top += attention.x + attention.y*signX;
    top += mood.x*(.264*signX*p.x-.187) + .284*mood.y;
    // A bruised lid still angles inward. The pupils spin up for an
    // instant, then the good eye locks back onto the skater.
    top = mix(top, .805+.159*signX*p.x-.21*p.x*p.x,dizzy.x);
    top -= bruise*(.25+.105*dizzy.x)*(1.-mood.y);
    float squeeze = max(max(expression.z,attention.w), max(mood.z, mood.y*(.97+.09*mood.w)));
    squeeze = mix(squeeze,signX > 0. ? lids.x : lids.y,lids.w);
    squeeze = mix(squeeze,signX > 0. ? .278 : .978,peek);
    // When his cheek bunches up the line of the blink rolls up
    // with it. The lower lash is thicker under the centre of the lid.
    float squint = max(mood.z,smoothstep(.18,.764,mood.y));
    float curve = p.x*p.x;
    float crease = mix(-.414+.33*curve+.037*signX*p.x,.083-.622*curve-.077*signX*p.x,squint);
    float shut = min(1.,1.071*squeeze);
    float lid = mix(top, crease, shut);
    float cheek = -.911+.131*p.x*p.x+.136*mood.x+.294*bruise;
    float bottom = mix(cheek,crease,smoothstep(.16,1.,shut));
    // Lower lashes hide the sky before the lids meet. Cut the
    // corneal glint progressively as he cracks one eye to peek.
    float open = smoothstep(.08,.58,lid-bottom);
    float h = q.y-.045-.37*q.x*q.x;
    float glass = smoothstep(.016,.088,h)*(1.-smoothstep(.107,.374,h));
    c += vec3(.022,.031,.037) * open * glass * disc(d,.493,aa);
    c *= mix(vec3(.197,.097,.069),vec3(1.),smoothstep(-.089,.593,lid - p.y));
    c += vec3(1.27)*open * disc(length(q - vec2(-.162,.185)), .094, aa);
    c += vec3(.74,.44,.23)*open * disc(length(q - vec2(.232,-.191)), .047, aa);
    // Round out the closed lid and roll it into the shadow under the brow.
    // A glancing amber catch on its bottom edge follows the crease.
    float taper = 1.-smoothstep(.286,.964,abs(p.x));
    float arch = smoothstep(-.651,.127,p.y-.15*curve)*(1.-smoothstep(.11,.538,p.y-.369*signX*p.x));
    vec3 skin = mix(vec3(.168,.04,.019), vec3(.544,.164,.067), arch);
    skin = mix(skin,mix(vec3(.077,.011,.049),vec3(.49,.119,.211),arch),bruise);
    skin *= 1.-.461*smoothstep(.24,.901,length(p));
    float fold = p.y-lid-.17;
    skin *= 1.-.165*taper*disc(abs(fold-.198+.088*curve),.037,.033+aa);
    skin += vec3(.151,.046,.012)*disc(abs(fold),.043,aa+.029)*taper;
    // Warm rim of the cheek gathers beneath the eye as it closes.
    vec3 lower = mix(vec3(.13,.027,.017),vec3(.398,.113,.048),1.-smoothstep(.063,.323,bottom-p.y));
    lower = mix(lower,vec3(.31,.064,.184)*(1.-.47*smoothstep(.05,.38,bottom-p.y)),bruise);
    float lift = disc(abs(bottom-p.y-.047),.009,aa+.011);
    lower += vec3(.131,.047,.017)*lift*taper*shut;
    c = mix(c, lower, 1.-smoothstep(bottom-aa,bottom+aa,p.y));
    c = mix(c, vec3(.047,.011,.007), smoothstep(lid - aa, lid + aa, p.y));
    float thickness = mix(.044,.073,taper)+.064*taper*smoothstep(.776,.98,squeeze);
    c = mix(c, skin, smoothstep(lid + thickness - aa, lid + thickness + aa, p.y));
    // Let each cross roll with the socket, but lag the head tilt so
    // the diagonals stay legible when his head falls to one side.
    vec2 mark = p+vec2(.045*signX,.076+.024*bruise);
    mark = mat2(axis.x,axis.y,-axis.y,axis.x)*mark;
    float x = max(abs(abs(mark.x)-abs(.962*mark.y))*.722-.116,length(mark)-.607);
    c = mix(c,white,smoothstep(.0,.433,crosses));
    c = mix(c,vec3(.081,.021,.009),smoothstep(.42,.891,crosses)*(1.-smoothstep(-aa,aa,x)));
    c *= mix(vec3(1.),vec3(.354,.394,.531),shadow*.834);
    gl_FragColor = vec4(c, 1.);
    #include <colorspace_fragment>
  }
`;

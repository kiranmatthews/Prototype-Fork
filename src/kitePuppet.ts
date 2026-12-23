import * as THREE from 'three';
import { solveTwoBoneIk } from './animation/ik';
import { CharacterInteractionBounds } from './character/interactionBounds';
import { meshyTorsoLengthRatio } from './character/meshyTorso';
import { applyResolvedStretchableBoneLength, directStretchableBones, stretchableBoneLengthScale,
  stretchableBoneShaftLengthRatio, stretchableBoneVolumeMorphInfluence } from './character/stretchableBone';

const UP = new THREE.Vector3(0, 1, 0);

/** A sprung value that comes to a dead stop: at rest it is exactly nothing, so what is over leaves no trace. */
export class KiteSpring {
  x = 0; v = 0;
  constructor(private readonly rate: number, private readonly damping: number) {}
  to(goal: number, dt: number): number {
    for (let i = 0; i < 2; i++) {
      const h = dt / 2;
      this.v += (this.rate * this.rate * (goal - this.x) - 2 * this.damping * this.rate * this.v) * h;
      this.x += this.v * h;
    }
    if (goal === 0 && Math.abs(this.x) < 4e-4 && Math.abs(this.v) < 6e-3) this.x = this.v = 0;
    return this.x;
  }
  stop(): void { this.x = this.v = 0; }
}

export interface KiteLimb { root: THREE.Object3D; mid: THREE.Object3D; end: THREE.Object3D; tip: THREE.Object3D }

/** Joint angles (radians) of a whole figure standing square, his front to +Z: forward, about its own length, out.
 * `arms`, `legs` and the like are for his right side, with + outward, and mirrored; a named side overrides them. */
export interface KiteFigure {
  torso?: Turn; spine?: Turn; chest?: Turn; neck?: Turn; head?: Turn;
  arms?: Turn; elbows?: Turn; wrists?: Turn; legs?: Turn; knees?: Turn; feet?: Turn;
  rArm?: Turn; rElbow?: Turn; rWrist?: Turn; lArm?: Turn; lElbow?: Turn; lWrist?: Turn;
  rLeg?: Turn; rKnee?: Turn; rFoot?: Turn; lLeg?: Turn; lKnee?: Turn; lFoot?: Turn;
}
type Turn = readonly [number, number, number];

export const KITE_JOINTS = ['hips', 'torso-root', 'spine', 'chest', 'neck', 'head', 'clavicle-right', 'clavicle-left',
  'shoulder-right', 'elbow-right', 'wrist-right', 'shoulder-left', 'elbow-left', 'wrist-left',
  'hip-right', 'knee-right', 'ankle-right', 'hip-left', 'knee-left', 'ankle-left'] as const;
const PARTS: readonly (readonly [string, keyof KiteFigure, keyof KiteFigure | null, number])[] = [
  ['torso-root', 'torso', null, 1], ['spine', 'spine', null, 1], ['chest', 'chest', null, 1], ['neck', 'neck', null, 1], ['head', 'head', null, 1],
  ['shoulder-right', 'rArm', 'arms', -1], ['elbow-right', 'rElbow', 'elbows', -1], ['wrist-right', 'rWrist', 'wrists', -1],
  ['shoulder-left', 'lArm', 'arms', 1], ['elbow-left', 'lElbow', 'elbows', 1], ['wrist-left', 'lWrist', 'wrists', 1],
  ['hip-right', 'rLeg', 'legs', -1], ['knee-right', 'rKnee', 'knees', -1], ['ankle-right', 'rFoot', 'feet', -1],
  ['hip-left', 'lLeg', 'legs', 1], ['knee-left', 'lKnee', 'knees', 1], ['ankle-left', 'lFoot', 'feet', 1],
];
/** A figure as the joints take it: one turn for each of KITE_JOINTS. */
export type KiteStance = readonly THREE.Quaternion[];
export function kiteStance(figure: KiteFigure): KiteStance {
  const euler = new THREE.Euler();
  return KITE_JOINTS.map(name => {
    const part = PARTS.find(p => p[0] === name), out = new THREE.Quaternion();
    if (!part) return out;
    const own = figure[part[1]], pair = part[2] ? figure[part[2]] : undefined;
    // (outward is -Z at his right joints and +Z at his left ones)
    const turn: Turn = own ? [own[0], own[1], own[2]] : pair ? [pair[0], pair[1] * -part[3], pair[2] * part[3]] : [0, 0, 0];
    return out.setFromEuler(euler.set(turn[0], turn[1], turn[2], part[2] ? 'XZY' : 'XYZ'));
  });
}

interface Slot {
  node: THREE.Object3D; position: THREE.Vector3; turn: THREE.Quaternion; euler: [number, number, number]; order: THREE.EulerOrder;
  scale: THREE.Vector3; visible: boolean; local: THREE.Matrix4; world: THREE.Matrix4; stale: boolean;
  bind: THREE.Matrix4 | null; morphs: number[] | null;
}

/**
 * The rider and his board as something a picture can move, after the game has finished with them.
 *
 * `save` keeps everything about him exactly as the step left it and `restore` puts it back before the next one, so
 * nothing written in between is ever read by movement, contacts or the ordinary pose.
 */
export class KitePuppet {
  readonly joints: readonly THREE.Object3D[];
  readonly hips: THREE.Object3D; readonly spine: THREE.Object3D; readonly chest: THREE.Object3D; readonly head: THREE.Object3D;
  readonly rider: THREE.Object3D;
  /** The middle of his skull, and what the whole of it hangs from. */
  readonly skull: THREE.Object3D; readonly skullRoot: THREE.Object3D;
  readonly board: THREE.Object3D | null;
  /** His right and his left, the order the kite's bar takes them in. */
  readonly arms: readonly [KiteLimb, KiteLimb];
  readonly legs: readonly [KiteLimb, KiteLimb];
  /** Where the rider's root stands in his body with nothing done to him. */
  readonly riderHome = new THREE.Vector3(0, -.185, -.29);
  private readonly slots: Slot[] = [];
  private count = 0;
  private saved = false;
  private readonly measure = new CharacterInteractionBounds();
  private readonly q = new THREE.Quaternion();
  private readonly q2 = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly v2 = new THREE.Vector3();

  constructor(readonly body: THREE.Object3D) {
    const get = (name: string): THREE.Object3D => {
      const node = body.getObjectByName(name);
      if (!node) throw new Error(`The rider has no ${name}`);
      return node;
    };
    this.joints = KITE_JOINTS.map(get);
    this.rider = get('procedural-rider');
    this.hips = get('hips'); this.spine = get('spine'); this.chest = get('chest'); this.head = get('head');
    this.skull = body.getObjectByName('socket-head-visual-center') ?? this.head;
    this.skullRoot = body.getObjectByName('head-presentation') ?? this.head;
    this.board = body.getObjectByName('board') ?? null;
    const arm = (side: string): KiteLimb => ({ root: get(`shoulder-${side}`), mid: get(`elbow-${side}`), end: get(`wrist-${side}`), tip: get(`socket-grip-${side}`) });
    const leg = (side: string): KiteLimb => ({ root: get(`hip-${side}`), mid: get(`knee-${side}`), end: get(`ankle-${side}`), tip: get(`socket-foot-${side}`) });
    this.arms = [arm('right'), arm('left')]; this.legs = [leg('right'), leg('left')];
  }

  private readonly keep = (node: THREE.Object3D): void => {
    let s = this.slots[this.count];
    if (!s) this.slots.push(s = { node, position: new THREE.Vector3(), turn: new THREE.Quaternion(), euler: [0, 0, 0], order: 'XYZ',
      scale: new THREE.Vector3(), visible: true, local: new THREE.Matrix4(), world: new THREE.Matrix4(), stale: false, bind: null, morphs: null });
    this.count++;
    s.node = node; s.position.copy(node.position); s.turn.copy(node.quaternion); s.scale.copy(node.scale);
    s.euler[0] = node.rotation.x; s.euler[1] = node.rotation.y; s.euler[2] = node.rotation.z; s.order = node.rotation.order;
    s.visible = node.visible; s.local.copy(node.matrix); s.world.copy(node.matrixWorld); s.stale = node.matrixWorldNeedsUpdate;
    const skin = node as THREE.SkinnedMesh, morphs = skin.morphTargetInfluences;
    s.bind = skin.isSkinnedMesh ? (s.bind ?? new THREE.Matrix4()).copy(skin.bindMatrixInverse) : null;
    if (morphs) { s.morphs ??= []; s.morphs.length = morphs.length; for (let i = 0; i < morphs.length; i++) s.morphs[i] = morphs[i]; }
    else s.morphs = null;
  };

  save(): void { this.count = 0; this.body.traverse(this.keep); this.saved = true; }

  restore(): void {
    if (!this.saved) return;
    this.saved = false;
    for (let i = 0; i < this.count; i++) {
      const s = this.slots[i], node = s.node;
      node.position.copy(s.position); node.scale.copy(s.scale); node.visible = s.visible;
      node.quaternion.copy(s.turn);
      // The angles too, in the winding they were written in: a turn read back out of the quaternion can name another.
      const r = node.rotation as unknown as { _x: number; _y: number; _z: number; _order: THREE.EulerOrder };
      r._x = s.euler[0]; r._y = s.euler[1]; r._z = s.euler[2]; r._order = s.order;
      node.matrix.copy(s.local); node.matrixWorld.copy(s.world); node.matrixWorldNeedsUpdate = s.stale;
      const skin = node as THREE.SkinnedMesh;
      if (s.bind) skin.bindMatrixInverse.copy(s.bind);
      if (s.morphs && skin.morphTargetInfluences) for (let k = 0; k < s.morphs.length; k++) skin.morphTargetInfluences[k] = s.morphs[k];
    }
  }

  /** His turn in the world as his joints give it. Never read out of a matrix: his proportions shear those. */
  turnOf(node: THREE.Object3D, out = new THREE.Quaternion()): THREE.Quaternion {
    out.copy(node.quaternion);
    for (let parent = node.parent; parent; parent = parent.parent) out.premultiply(parent.quaternion);
    return out;
  }
  setTurn(node: THREE.Object3D, world: THREE.Quaternion): void {
    this.turnOf(node.parent!, this.q).invert();
    node.quaternion.copy(this.q).multiply(world).normalize();
  }
  /** Turn a joint, and what hangs from it, by a turn given in the world. */
  turn(node: THREE.Object3D, by: THREE.Quaternion): void {
    this.turnOf(node.parent!, this.q);
    this.q2.copy(this.q).invert().multiply(by).multiply(this.q);
    node.quaternion.premultiply(this.q2).normalize();
  }
  /** Turn the whole of him, board and all, about `pivot` and then move him by `shift`. */
  carry(by: THREE.Quaternion, pivot: THREE.Vector3, shift: THREE.Vector3): void {
    this.body.parent!.updateWorldMatrix(true, false);
    this.v.setFromMatrixPosition(this.body.matrixWorld).sub(pivot).applyQuaternion(by).add(pivot).add(shift);
    this.body.position.copy(this.body.parent!.worldToLocal(this.v));
    this.turn(this.body, by);
    this.body.updateMatrixWorld(true);
  }
  /** Put his hips somewhere in the world, the rest of him with them. */
  standHips(at: THREE.Vector3): void {
    this.body.updateWorldMatrix(true, true);
    this.v2.copy(at).sub(this.hips.getWorldPosition(this.v));
    this.lift(this.v2);
  }
  lift(by: THREE.Vector3): void {
    this.v.setFromMatrixPosition(this.body.matrixWorld).add(by);
    this.body.position.copy(this.body.parent!.worldToLocal(this.v));
    this.body.updateMatrixWorld(true);
  }
  putBoard(at: THREE.Vector3, turn: THREE.Quaternion): void {
    const board = this.board;
    if (!board?.parent) return;
    board.parent.updateWorldMatrix(true, false);
    board.position.copy(board.parent.worldToLocal(this.v.copy(at)));
    this.setTurn(board, turn);
    board.updateMatrixWorld(true);
  }
  reach(limb: KiteLimb, target: THREE.Vector3, pole: THREE.Vector3, tip: THREE.Object3D = limb.end): void {
    for (let pass = 0; pass < 2; pass++) solveTwoBoneIk({ root: limb.root, mid: limb.mid, end: limb.end, effector: tip,
      target, pole, tolerance: .002 });
  }
  /** Shoulder to grip, or hip to ankle, drawn straight. */
  length(limb: KiteLimb, tip: THREE.Object3D = limb.end): number {
    const a = limb.root.getWorldPosition(this.v), b = limb.mid.getWorldPosition(this.v2), first = a.distanceTo(b);
    return first + b.distanceTo(tip.getWorldPosition(this.v));
  }

  /** Make each segment this many times as long, thinner or fuller to match (see animation/elasticity). */
  stretch(lengths: Readonly<Record<string, number>>): void {
    for (const side of ['right', 'left'] as const) for (const [control, root, mid] of
      [['arm.upper', 'shoulder', 'elbow'], ['arm.lower', 'elbow', 'wrist'], ['leg.upper', 'hip', 'knee'], ['leg.lower', 'knee', 'ankle']]) {
      const k = lengths[`deform.${control}.${side}.length`] ?? 1;
      if (Math.abs(k - 1) < 1e-4) continue;
      let used = k;
      for (const bone of directStretchableBones(this.joint(`${root}-${side}`))) {
        const from = stretchableBoneLengthScale(bone), to = THREE.MathUtils.clamp(from * k, bone.metadata.minScale, bone.metadata.maxScale);
        const morphs = (bone.shaft as THREE.Mesh).morphTargetInfluences;
        applyResolvedStretchableBoneLength(bone, to); used = to / from;
        if (morphs?.length) morphs[0] = stretchableBoneVolumeMorphInfluence(bone, stretchableBoneShaftLengthRatio(bone, from, to), morphs[0]);
      }
      this.joint(`${mid}-${side}`).position.y *= used;
      // (what he wears on it goes with it, or it comes away at the ankle: the sock, and the hem of his shorts)
      for (const worn of this.joint(`${root}-${side}`).children) if ((worn as THREE.Mesh).isMesh) {
        worn.position.y *= used; worn.scale.multiply(this.v.set(1 / Math.sqrt(used), used, 1 / Math.sqrt(used)));
      }
      if (root === 'hip') this.hem(side, (this.body.getObjectByName(`shorts-leg-length-${side}`)?.scale.y ?? 1) * used);
    }
    const k = THREE.MathUtils.clamp(lengths['deform.torso.length'] ?? 1, .55, 1.5);
    if (Math.abs(k - 1) < 1e-4) return;
    for (const name of ['chest', 'neck', 'clavicle-right', 'clavicle-left']) this.joint(name).position.y *= k;
    const morphs = (this.body.getObjectByName('meshy-torso-surface') as THREE.Mesh | undefined)?.morphTargetInfluences;
    if (morphs && morphs.length >= 2) for (const i of [0, 1]) morphs[i] = (1 + morphs[i]) / Math.sqrt(meshyTorsoLengthRatio(k)) - 1;
  }
  /** (as MeshyShortsComponent.setLegStretch: cloth lengthens with a thigh and folds over a short one) */
  private hem(side: string, k: number): void {
    const leg = this.body.getObjectByName(`shorts-leg-length-${side}`);
    if (leg) leg.scale.y = THREE.MathUtils.clamp(k, 1, 1.75);
  }
  /** Every joint of him at once: turned so, set where it is his own (`homes`), its segments this many times that
   * length. Nothing is left of the pose the game drew. */
  pose(turns: readonly THREE.Quaternion[], homes: readonly THREE.Vector3[], lengths: Readonly<Record<string, number>>): void {
    // (his own lengths first, whatever they were drawn at, and then these. A bone is as long as its joints are apart
    // on him, which is not how long it was modelled: any less and his shins stop short of his shoes)
    const own: Record<string, number> = {}, LIMBS = [['arm.upper', 'shoulder', 'elbow'], ['arm.lower', 'elbow', 'wrist'], ['leg.upper', 'hip', 'knee'], ['leg.lower', 'knee', 'ankle']];
    const far = (name: string): number => homes[(KITE_JOINTS as readonly string[]).indexOf(name)].y;
    for (const side of ['right', 'left'] as const) for (const [control, root, mid] of LIMBS) {
      const bone = directStretchableBones(this.joint(`${root}-${side}`))[0], id = `deform.${control}.${side}.length`;
      own[id] = (lengths[id] ?? 1) * (bone ? Math.abs(far(`${mid}-${side}`)) / (bone.metadata.baseLength * stretchableBoneLengthScale(bone)) : 1);
    }
    const chest = this.joint('chest').position.y, home = homes[3].y;
    own['deform.torso.length'] = (lengths['deform.torso.length'] ?? 1) * (Math.abs(chest) > .02 ? home / chest : 1);
    this.stretch(own);
    this.joints.forEach((node, i) => { node.position.copy(homes[i]); node.quaternion.copy(turns[i]); });
    const torso = THREE.MathUtils.clamp(lengths['deform.torso.length'] ?? 1, .55, 1.5);
    for (const name of ['chest', 'neck', 'clavicle-right', 'clavicle-left']) this.joint(name).position.y *= torso;
    for (const side of ['right', 'left'] as const) for (const [control, root, mid] of LIMBS) {
      const bone = directStretchableBones(this.joint(`${root}-${side}`))[0], end = this.joint(`${mid}-${side}`);
      end.position.y = bone ? Math.sign(end.position.y) * bone.metadata.baseLength * stretchableBoneLengthScale(bone) : end.position.y * (lengths[`deform.${control}.${side}.length`] ?? 1);
      if (root === 'hip') this.hem(side, lengths[`deform.${control}.${side}.length`] ?? 1);
    }
  }
  /** Squash the skull alone: across, up and out of the face. */
  squashHead(x: number, y: number, z: number): void {
    this.skullRoot.scale.multiply(this.v.set(x, y, z));
  }
  /** Press his skull to this much of its height as he holds it, whichever way up that is, and out to the sides. */
  pressHead(height: number): void {
    const root = this.skullRoot, turn = this.turnOf(root, this.q), up = this.v.set(0, 1, 0).applyQuaternion(turn.invert());
    const wide = 1 + .38 * (1 - height), along = (part: number): number => THREE.MathUtils.lerp(wide, height, part * part);
    root.scale.multiply(this.v2.set(along(up.x), along(up.y), along(up.z)));
    root.updateMatrixWorld(true);
  }
  /** Get his skull in below this height: his chin in, and what still sticks up of it pressed down. It has `height` of
   * its own left as he comes to it; how much it has after is given back. */
  headUnder(y: number, height = 1, least = .46): number {
    const down = new THREE.Vector3(0, -1, 0), under = this.skull.getWorldPosition(new THREE.Vector3()).setY(y);
    this.headOut(down, under, .7);
    for (let pass = 0; pass < 3 && height > least + .01; pass++) {
      const deep = -this.clearance(down, under, this.head);
      if (deep < .015) break;
      const more = THREE.MathUtils.clamp(1 - deep / Math.max(.2, y + deep - this.skullRoot.getWorldPosition(this.v).y), least / height, 1);
      this.pressHead(more); height *= more;
    }
    return height;
  }
  /** Open a gloved hand from its grip: 0 closed on the bar, 1 flat. */
  openHand(hand: number, amount: number): void {
    if (amount <= 0) return;
    const side = hand === 0 ? 'right' : 'left';
    for (const finger of ['finger-index', 'finger-middle', 'finger-outer', 'thumb'])
      for (const part of finger === 'thumb' ? ['proximal', 'distal'] : ['proximal', 'middle', 'distal']) {
        const node = this.body.getObjectByName(`${finger}-${part}-${side}`);
        if (node) node.rotation.x *= 1 - .88 * amount;
      }
  }
  joint(name: string): THREE.Object3D {
    const i = (KITE_JOINTS as readonly string[]).indexOf(name);
    return i >= 0 ? this.joints[i] : this.body.getObjectByName(name)!;
  }

  /** How far the nearest of his skin is above a plane (below it: negative). His matrices must be current. */
  clearance(normal: THREE.Vector3, point: THREE.Vector3, part: THREE.Object3D = this.rider): number {
    const d = this.measure.sampledPlaneDistance(part, normal, point);
    return Number.isFinite(d) ? d : 0;
  }

  /** Keep a hand, or a foot to its toes, out of the surface facing `n` that goes through `on`: laid along it, or just moved. */
  keepOut(limb: KiteLimb, n: THREE.Vector3, on: THREE.Vector3, lay = true): void {
    const foot = limb === this.legs[0] || limb === this.legs[1], tip = foot ? limb.end : limb.tip;
    const push = (by: number): void => {
      const to = tip.getWorldPosition(new THREE.Vector3()).addScaledVector(n, by);
      this.reach(limb, to, limb.mid.getWorldPosition(new THREE.Vector3()).addScaledVector(n, .3), tip);
      limb.root.updateMatrixWorld(true);
    };
    const near = (foot ? .10 : .06) - tip.getWorldPosition(this.v).sub(on).dot(n);
    if (near > 0) push(near);
    for (let pass = 0; pass < 3; pass++) {
      const deep = -this.clearance(n, on, limb.end);
      if (deep < .012) return;
      const toe = limb.tip.getWorldPosition(new THREE.Vector3()).sub(limb.end.getWorldPosition(this.v));
      if (!lay || toe.dot(n) > 0 || !foot && pass > 1) { push(deep); continue; }
      // (his shoes are long, and so are his fingers: one that points into it is laid along it)
      const axis = toe.cross(n);
      if (axis.lengthSq() < 1e-6) axis.set(1, 0, 0).applyQuaternion(this.turnOf(limb.end));
      this.turn(limb.end, new THREE.Quaternion().setFromAxisAngle(axis.normalize(), Math.min(.8, deep / (foot ? .32 : .24))));
      limb.end.updateMatrixWorld(true);
    }
  }
  /** His skull is bigger than he is: tucked in, at most so far, until it lies on that surface and not in it. */
  headOut(n: THREE.Vector3, on: THREE.Vector3, most = 1): void {
    const neck = this.joint('neck');
    for (let pass = 0; pass < 4 && most > .01; pass++) {
      const deep = -this.clearance(n, on, this.head);
      if (deep < .02) return;
      const axis = this.skull.getWorldPosition(new THREE.Vector3()).sub(neck.getWorldPosition(this.v)).cross(n);
      if (axis.lengthSq() < 1e-6) return;
      const by = Math.min(most, .45, deep / .42), turn = new THREE.Quaternion().setFromAxisAngle(axis.normalize(), by / 2);
      this.turn(neck, turn); this.turn(this.head, turn); neck.updateMatrixWorld(true);
      most -= by;
    }
  }

  /** Turn his front to `front`, his crown to `crown`. */
  static facing(front: THREE.Vector3, crown: THREE.Vector3, out = new THREE.Quaternion()): THREE.Quaternion {
    const z = front.clone().normalize(), x = new THREE.Vector3().crossVectors(crown, z);
    if (x.lengthSq() < 1e-6) x.crossVectors(Math.abs(z.y) < .9 ? UP : new THREE.Vector3(1, 0, 0), z);
    x.normalize();
    return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z));
  }
}

/** Where the wheels of his deck are: this far fore and aft of the middle of it, and to either side. */
export const WHEELS = .476, TRACK = .15;
/** How far below the middle of it, turned so, the lowest of them is. */
export function deckDip(turn: THREE.Quaternion): number {
  const across = new THREE.Vector3(1, 0, 0).applyQuaternion(turn).y, along = new THREE.Vector3(0, 0, 1).applyQuaternion(turn).y;
  return Math.abs(across) * TRACK + Math.abs(along) * WHEELS;
}

/** The whole of him at one moment, in the world, so that a fall can start from exactly what was last on the screen. */
export class KitePicture {
  ready = false;
  readonly bodyAt = new THREE.Vector3(); readonly bodyTurn = new THREE.Quaternion();
  readonly boardAt = new THREE.Vector3(); readonly boardTurn = new THREE.Quaternion();
  readonly hipsAt = new THREE.Vector3();
  readonly turns = KITE_JOINTS.map(() => new THREE.Quaternion());
  readonly places = KITE_JOINTS.map(() => new THREE.Vector3());
  readonly riderAt = new THREE.Vector3(); readonly riderTurn = new THREE.Quaternion();
  readonly forward = new THREE.Vector3(0, 0, -1); readonly right = new THREE.Vector3(1, 0, 0);
  /** The bar as it was drawn, and how far each hand (right, left) was off it. */
  readonly barAt = new THREE.Vector3(); readonly barTurn = new THREE.Quaternion(); readonly off: [number, number] = [0, 0];
  take(p: KitePuppet, forward: THREE.Vector3, right: THREE.Vector3, kite: { root: THREE.Object3D; bar: THREE.Object3D } | null): void {
    if (kite) { kite.bar.updateWorldMatrix(true, false); this.barAt.setFromMatrixPosition(kite.bar.matrixWorld); this.barTurn.copy(kite.root.quaternion).multiply(kite.bar.quaternion); }
    this.forward.copy(forward); this.right.copy(right);
    this.bodyAt.setFromMatrixPosition(p.body.matrixWorld); p.turnOf(p.body, this.bodyTurn);
    this.hipsAt.setFromMatrixPosition(p.hips.matrixWorld);
    this.riderAt.copy(p.rider.position); this.riderTurn.copy(p.rider.quaternion);
    p.joints.forEach((node, i) => { this.turns[i].copy(node.quaternion); this.places[i].copy(node.position); });
    if (p.board) { this.boardAt.setFromMatrixPosition(p.board.matrixWorld); p.turnOf(p.board, this.boardTurn); }
    this.ready = true;
  }
}

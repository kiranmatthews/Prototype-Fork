import * as THREE from 'three';
import { clamp, Dice, disposeTree, follow, glowTexture, Kit, lerp, smooth } from './gorgonKit';
import { livingMaterial, smoothNormals } from './gorgonSnake';

// MADAME PETRA FYE and her wagon. A gorgon of the stage, at her dressing table: the table is the last wagon
// of her own train, its mirror blacked out these three thousand years for a very good reason. She sits with her
// back to it and her face to the rider. Greybox in the way the last titan was: jointed parts, each a mesh of
// its own on its own pivot, posed by a handful of targets, so a modelled skin can take their place.
//
// The rig's own space: the wagon's rear edge is z = 0 at the height of the rails, +z runs back to the rider.

/** Her nine locks, where each grows on her head: across, up, back (head space), the middle ones last to go. */
export const LOCKS: readonly (readonly [number, number, number])[] = [
  [-1.12, .55, .1], [1.12, .55, .1], [-.95, 1.2, .28], [.95, 1.2, .28], [-.5, 1.62, .1], [.5, 1.62, .1], [-.72, 1.25, -.75], [.72, 1.25, -.75], [0, 1.74, .34],
];
export const MIRROR = { y: 8.1, z: -6.4, radius: 5.7, bulbs: 18 } as const;
export const SEAT = { x: 0, y: 2.7, z: -3.3 } as const;

const MINT = 0x8fdcb4, MINT_DARK = 0x4fa58b, LIP = 0xd01f6d, SHADOW = 0x7a3fb0, PLUM = 0x6d1b63, PLUM_DARK = 0x420f45, GOLD = 0xf0b64a, GOLD_DARK = 0xa86f24, FUR = 0xf3e6ee, INK = 0x17122b;

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0), FORWARD = new THREE.Vector3(0, 0, 1);

/** A value that follows its target, drawn between two steps. */
class Eased {
  value: number; prev: number; want: number;
  constructor(value: number, public rate = 8) { this.value = this.prev = this.want = value; }
  step(dt: number): void { this.prev = this.value; this.value += (this.want - this.value) * follow(this.rate, dt); }
  at(alpha: number): number { return this.prev + (this.value - this.prev) * alpha; }
  snap(value = this.want): void { this.value = this.prev = this.want = value; }
}

/** A point on a damped spring. */
class Sprung {
  readonly value = new THREE.Vector3(); readonly prev = new THREE.Vector3(); readonly want = new THREE.Vector3(); readonly rate = new THREE.Vector3();
  constructor(x: number, y: number, z: number, public stiffness = 90, public damping = .75) { this.want.set(x, y, z); this.snap(); }
  step(dt: number): void {
    this.prev.copy(this.value);
    const c = 2 * Math.sqrt(this.stiffness) * this.damping;
    _a.subVectors(this.want, this.value).multiplyScalar(this.stiffness).addScaledVector(this.rate, -c);
    this.rate.addScaledVector(_a, dt); this.value.addScaledVector(this.rate, dt);
  }
  at(alpha: number, out: THREE.Vector3): THREE.Vector3 { return out.lerpVectors(this.prev, this.value, alpha); }
  snap(): void { this.value.copy(this.want); this.prev.copy(this.want); this.rate.set(0, 0, 0); }
}

export type Side = 'l' | 'r';
export const SIDES: readonly Side[] = ['l', 'r'];
export const sideSign = (side: Side): number => side === 'l' ? -1 : 1;

export class GorgonRig {
  /** The wagon's frame: put at its rear edge. */
  readonly root = new THREE.Group();
  readonly wagon = new THREE.Group();
  readonly body = new THREE.Group();
  readonly mirror = new THREE.Group();
  readonly head = new THREE.Group();
  private readonly chest = new THREE.Group();
  private readonly neck: THREE.Mesh;
  private readonly arms: Record<Side, { upper: THREE.Mesh; fore: THREE.Mesh; hand: THREE.Group; open: THREE.Mesh; fist: THREE.Mesh }>;
  private readonly lids: THREE.Group[] = [];
  private readonly brows: THREE.Mesh[] = [];
  private readonly mouth = new THREE.Group();
  private readonly lips: THREE.Mesh;
  private readonly irises: THREE.Mesh[] = [];
  readonly glasses: THREE.Group;
  private readonly stumps: THREE.Mesh[] = [];
  private readonly bulbs: THREE.InstancedMesh;
  private readonly bulbGlow: THREE.InstancedMesh;
  readonly glass: THREE.Mesh;
  readonly flesh = livingMaterial(false);
  private readonly eyeLight = new THREE.MeshBasicMaterial({ color: 0xfff2b0 });
  private readonly eyeWhite = new THREE.MeshPhongMaterial({ color: 0xfdf6dd, emissive: 0x4a4430, shininess: 80 });
  private readonly wheels: THREE.Mesh[] = [];
  private spin = 0;

  // What poses her.
  readonly headAt = new Sprung(0, 9.1, -2.7, 120, .62);
  readonly chestAt = new Sprung(0, 5.6, -3.2, 70, .8);
  readonly look = new Sprung(0, 1, 20, 60, .9);
  readonly hands: Record<Side, Sprung> = { l: new Sprung(-2.6, 4.2, -1.4, 80, .7), r: new Sprung(2.6, 4.2, -1.4, 80, .7) };
  readonly grip: Record<Side, boolean> = { l: false, r: false };
  /** Eyes shut 1, half shut .45, wide 0. */
  readonly lid = new Eased(.42, 14);
  readonly brow = new Eased(.1, 12);
  readonly gape = new Eased(.05, 18);
  readonly smile = new Eased(.5, 10);
  /** The light behind her eyes, 0..1. */
  readonly glare = new Eased(0, 10);
  readonly tilt = new Eased(0, 7);
  /** Bulbs lit, 0..18, and how dead the rest look. */
  bulbsLit = 0;
  bulbBase = .35;
  jolt = 0;
  private time = 0;
  /** Where the wagon's rear edge is, in the level. */
  readonly at = new THREE.Vector3(); private readonly atPrev = new THREE.Vector3();
  headScale = 1;

  constructor(parent: THREE.Object3D) {
    this.root.name = 'Madame Petra Fye'; parent.add(this.root);
    this.root.add(this.wagon, this.body);
    const paint = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x33304a, shininess: 30 });
    const wagon = new THREE.Mesh(wagonGeometry(), paint); wagon.castShadow = wagon.receiveShadow = true; wagon.name = 'Vanity wagon';
    this.wagon.add(wagon);
    const wheel = wheelGeometry();
    for (const x of [-LANE, LANE]) for (const z of [-1.6, -4.6, -7.6]) {
      const mesh = new THREE.Mesh(wheel, paint); mesh.position.set(x, .98, z); mesh.castShadow = true; this.wheels.push(mesh); this.wagon.add(mesh);
    }
    // The mirror, on its own pivot: it outlives the table.
    this.mirror.position.set(0, MIRROR.y, MIRROR.z); this.wagon.add(this.mirror);
    const frame = new THREE.Mesh(mirrorGeometry(), new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0xffe0a0, shininess: 50 })); frame.castShadow = true;
    this.glass = new THREE.Mesh(new THREE.CircleGeometry(MIRROR.radius, 56), new THREE.MeshPhongMaterial({ color: 0x2c3a38, specular: 0x556655, shininess: 12 }));
    this.glass.position.z = .12; this.glass.name = 'Blacked-out mirror';
    this.mirror.add(frame, this.glass);
    this.bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.27, 12, 9), new THREE.MeshBasicMaterial({ color: 0xffffff }), MIRROR.bulbs);
    this.bulbGlow = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.1, 2.1), new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), MIRROR.bulbs);
    for (let i = 0; i < MIRROR.bulbs; i++) {
      const a = Math.PI / 2 - (i + .5) / MIRROR.bulbs * Math.PI * 2, r = MIRROR.radius + .55;
      this.bulbs.setMatrixAt(i, _m.makeTranslation(Math.cos(a) * r, Math.sin(a) * r, .42)); this.bulbGlow.setMatrixAt(i, _m.makeTranslation(Math.cos(a) * r, Math.sin(a) * r, .55));
      this.bulbs.setColorAt(i, new THREE.Color(1, 1, 1)); this.bulbGlow.setColorAt(i, new THREE.Color(0, 0, 0));
    }
    this.bulbGlow.renderOrder = 4; this.bulbGlow.visible = !!(this.bulbGlow.material as THREE.MeshBasicMaterial).map;
    this.mirror.add(this.bulbs, this.bulbGlow);

    const part = (geometry: THREE.BufferGeometry, name: string, material: THREE.Material = this.flesh): THREE.Mesh => {
      const mesh = new THREE.Mesh(geometry, material); mesh.name = name; mesh.castShadow = mesh.receiveShadow = true; return mesh;
    };
    this.body.add(part(gownGeometry(), 'Gown'));
    this.chest.add(part(torsoGeometry(), 'Bodice')); this.body.add(this.chest);
    this.neck = part(neckGeometry(), 'Neck'); this.body.add(this.neck);
    const arm = (side: Side) => {
      const k = sideSign(side), upper = part(limbGeometry(.3, .24, MINT, side), 'Upper arm'), fore = part(limbGeometry(.27, .2, INK, side), 'Opera glove');
      const hand = new THREE.Group(), open = part(handGeometry(false, k), 'Hand'), fist = part(handGeometry(true, k), 'Fist');
      hand.add(open, fist); this.body.add(upper, fore, hand);
      return { upper, fore, hand, open, fist };
    };
    this.arms = { l: arm('l'), r: arm('r') };

    this.body.add(this.head);
    this.head.add(part(faceGeometry(), 'Face'));
    for (const k of [-1, 1]) {
      const eye = new THREE.Group(); eye.position.set(k * .56, .16, 1.02); eye.rotation.y = k * .2;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(.37, 20, 14), this.eyeWhite);
      const iris = new THREE.Mesh(irisGeometry(), this.eyeLight); this.irises.push(iris);
      eye.add(ball, iris);
      const lid = new THREE.Group(); lid.add(part(lidGeometry(k), 'Eyelid')); this.lids.push(lid); eye.add(lid);
      this.head.add(eye);
      const brow = part(browGeometry(k), 'Brow'); brow.position.set(k * .6, .78, 1.16); this.brows.push(brow); this.head.add(brow);
    }
    this.mouth.position.set(0, -.78, 1.16);
    this.lips = part(lipGeometry(), 'Lips'); this.mouth.add(this.lips, new THREE.Mesh(mouthGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true })));
    this.head.add(this.mouth);
    this.glasses = new THREE.Group(); this.glasses.add(new THREE.Mesh(glassesGeometry(), new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0xffffff, shininess: 120 })));
    this.glasses.position.set(0, .16, 1.42); this.head.add(this.glasses);
    for (const [x, y, z] of LOCKS) {
      const stump = part(stumpGeometry(), 'Bald patch'); stump.position.set(x * .98, y * .98, z); stump.quaternion.setFromUnitVectors(UP, _a.set(x, y, z).normalize());
      stump.visible = false; this.stumps.push(stump); this.head.add(stump);
    }
    this.settle();
    for (const spring of [this.headAt, this.chestAt, this.look, this.hands.l, this.hands.r]) spring.snap();
    this.present(1);
  }

  // ------------------------------------------------------------- posing --

  /** Back at ease: sat up, one hand out along the table. */
  settle(): void {
    this.headAt.want.set(0, 9.1, -2.7); this.chestAt.want.set(0, 5.6, -3.2);
    this.hands.l.want.set(-2.7, 4.3, -1.7); this.hands.r.want.set(2.5, 5.3, -1.2);
    this.grip.l = this.grip.r = false;
  }

  /** Her head hauled down over the wagon's rear by a caught lock, and both hands to its root. */
  yank(x: number, y: number, z: number, strain: number): void {
    this.headAt.want.set(x, y, z);
    this.chestAt.want.set(x * .35, lerp(5.6, 4.7, strain), lerp(-3.2, -2.2, strain));
  }

  place(x: number, s: number): void { this.atPrev.copy(this.at); this.at.set(x, 0, -s); }
  placeNow(x: number, s: number): void { this.at.set(x, 0, -s); this.atPrev.copy(this.at); }

  bald(lock: number, bald: boolean): void { this.stumps[lock].visible = bald; }

  /** The glasses: on her nose, or in the air (level space, thrown over the rider's head), or away. */
  private flung: { at: THREE.Vector3; was: THREE.Vector3; v: THREE.Vector3; t: number } | null = null;
  wear(on: boolean): void {
    this.flung = null; this.head.add(this.glasses); this.glasses.position.set(0, .16, 1.42); this.glasses.rotation.set(0, 0, 0); this.glasses.scale.setScalar(1); this.glasses.visible = on;
  }
  flingGlasses(): void {
    this.headPose(1, _d, _q); const at = new THREE.Vector3(0, .3, 1.7).applyQuaternion(_q).add(_d).add(this.at);
    this.flung = { at, was: at.clone(), v: new THREE.Vector3(3.4, 8.5, 6), t: 0 };
    this.root.parent?.add(this.glasses); this.glasses.position.copy(at);
  }

  step(dt: number, speed: number): void {
    this.time += dt; this.spin += speed * dt / .95;
    for (const spring of [this.headAt, this.chestAt, this.look, this.hands.l, this.hands.r]) spring.step(dt);
    for (const ease of [this.lid, this.brow, this.gape, this.smile, this.glare, this.tilt]) ease.step(dt);
    this.jolt = Math.max(0, this.jolt - dt * 3);
    if (this.flung) {
      const f = this.flung; f.t += dt; f.was.copy(f.at); f.v.y -= 15 * dt; f.at.addScaledVector(f.v, dt);
      if (f.t > 3) { this.flung = null; this.glasses.visible = false; }
    }
  }

  /** A lock's root in the level, for the pose of the last step; `dir` is the way it leaves her head. */
  socket(i: number, out: THREE.Vector3, dir?: THREE.Vector3): THREE.Vector3 {
    this.headPose(1, _d, _q);
    const [x, y, z] = LOCKS[i];
    out.set(x, y, z).multiplyScalar(this.headScale).applyQuaternion(_q).add(_d).add(this.at);
    dir?.set(x * .9, y * .8, z + .25).normalize().applyQuaternion(_q);
    return out;
  }

  /** The middle of her head, in the level. */
  face(out: THREE.Vector3): THREE.Vector3 { return out.copy(this.headAt.value).add(this.at); }
  /** Her eyes: the left, the right, or (0) the place between them. */
  eye(side: number, out: THREE.Vector3): THREE.Vector3 {
    this.headPose(1, _d, _q);
    return out.set(side * .56, .16, 1.35).multiplyScalar(this.headScale).applyQuaternion(_q).add(_d).add(this.at);
  }

  private headPose(alpha: number, at: THREE.Vector3, turn: THREE.Quaternion): void {
    this.headAt.at(alpha, at); this.look.at(alpha, _a).sub(at);
    if (_a.lengthSq() < .01) _a.copy(FORWARD);
    // (she turns to look, but never to face away from the way she sits)
    _a.normalize(); if (_a.z < .25) { _a.z = .25; _a.normalize(); }
    turn.setFromRotationMatrix(_m.lookAt(_a, _b.set(0, 0, 0), UP));
    turn.multiply(_qTilt.setFromAxisAngle(FORWARD, this.tilt.at(alpha)));
  }

  // --------------------------------------------------------- the picture --

  present(alpha: number): void {
    this.root.position.lerpVectors(this.atPrev, this.at, alpha);
    const t = this.time, rock = this.jolt;
    this.wagon.position.y = Math.sin(t * 13) * .018 + Math.abs(Math.sin(t * 5.1)) * .014 + rock * Math.sin(t * 40) * .12;
    this.wagon.rotation.z = Math.sin(t * 3.7) * .0035 + rock * Math.sin(t * 31) * .02;
    for (const wheel of this.wheels) wheel.rotation.x = -this.spin;

    this.headPose(alpha, _d, _q); this.head.position.copy(_d); this.head.quaternion.copy(_q); this.head.scale.setScalar(this.headScale);
    const chest = this.chestAt.at(alpha, this.chest.position);
    chest.y += Math.sin(t * 2.1) * .05;
    _a.set(chest.x - SEAT.x, chest.y - SEAT.y, chest.z - SEAT.z).normalize();
    this.chest.quaternion.setFromUnitVectors(UP, _a);
    this.chest.quaternion.multiply(_qTilt.setFromAxisAngle(UP, clamp((_d.x - chest.x) * .12, -.5, .5)));
    // The neck: between the collar and the chin, however far that is.
    _b.set(0, .95, .05).applyQuaternion(this.chest.quaternion).add(chest); _c.set(0, -.95, -.25).applyQuaternion(_q).add(_d);
    span(this.neck, _b, _c);
    for (const side of SIDES) {
      const k = sideSign(side), arm = this.arms[side];
      const shoulder = _b.set(k * 1.28, .55, .05).applyQuaternion(this.chest.quaternion).add(chest), hand = this.hands[side].at(alpha, _c);
      this.bend(arm, shoulder, hand, k);
      arm.open.visible = !this.grip[side]; arm.fist.visible = this.grip[side];
    }
    const lid = this.lid.at(alpha), brow = this.brow.at(alpha), glare = this.glare.at(alpha), gape = this.gape.at(alpha), smile = this.smile.at(alpha);
    if (this.flung) { this.glasses.position.lerpVectors(this.flung.was, this.flung.at, alpha); this.glasses.rotation.set(this.flung.t * 5, this.flung.t * 3.1, this.flung.t * 2.2); }
    const blink = this.blink(t);
    for (let i = 0; i < 2; i++) {
      const k = i ? 1 : -1;
      this.lids[i].rotation.x = lerp(-1.02, .52, clamp(Math.max(lid, blink), -.2, 1));
      this.brows[i].position.y = .78 + brow * .2; this.brows[i].rotation.z = k * (-.06 + brow * -.2);
    }
    this.mouth.scale.set(lerp(1.12, .78, gape) * lerp(.82, 1.16, smile), lerp(.3, 1.75, gape), 1);
    this.eyeLight.color.setRGB(1 + glare * 2, .92 + glare * 2, .55 + glare * 2.2);
    this.eyeWhite.emissive.setRGB(.28 + glare * 1.2, .26 + glare * 1.3, .16 + glare * 1.1);
    for (let i = 0; i < MIRROR.bulbs; i++) {
      const lit = clamp(this.bulbsLit - i, 0, 1), flicker = .75 + .25 * Math.sin(t * (7 + i % 5) + i * 2.1);
      const base = this.bulbBase * (i % 3 === 0 ? .15 : 1) * flicker, k = Math.max(base, lit);
      this.bulbs.setColorAt(i, _color.setRGB(.24 + 1.1 * k, .2 + .85 * k, .16 + .42 * k));
      this.bulbGlow.setColorAt(i, _color.setRGB(k * .9, k * .55, k * .2));
    }
    this.bulbs.instanceColor!.needsUpdate = this.bulbGlow.instanceColor!.needsUpdate = true;
  }

  private blink(t: number): number { const u = t % 3.7; return u < .16 ? Math.sin(u / .16 * Math.PI) : 0; }

  /** Two bones from the shoulder to the hand, the elbow out and down. */
  private bend(arm: GorgonRig['arms']['l'], shoulder: THREE.Vector3, hand: THREE.Vector3, k: number): void {
    const upper = 2.05, fore = 2.0;
    const to = _d.subVectors(hand, shoulder), full = to.length(), reach = clamp(full, .4, upper + fore - .02), stretch = Math.max(1, full / (upper + fore - .02));
    to.divideScalar(full || 1);
    const along = (upper * upper - fore * fore + reach * reach) / (2 * reach), off = Math.sqrt(Math.max(0, upper * upper - along * along));
    const out = _a.set(k * .8, -.75, -.25); out.addScaledVector(to, -out.dot(to)).normalize();
    const elbow = _elbow.copy(shoulder).addScaledVector(to, along * stretch).addScaledVector(out, off);
    span(arm.upper, shoulder, elbow); span(arm.fore, elbow, hand);
    arm.hand.position.copy(hand); arm.hand.quaternion.setFromUnitVectors(UP, _a.subVectors(hand, elbow).normalize());
  }

  dispose(): void { this.root.removeFromParent(); disposeTree(this.root); }
}
const LANE = 3.2;
const _qTilt = new THREE.Quaternion(), _color = new THREE.Color(), _elbow = new THREE.Vector3();

/** Lay a unit-long part (along +y from the origin) from a to b. */
function span(mesh: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3): void {
  _span.subVectors(b, a); const d = _span.length() || 1e-4;
  mesh.position.copy(a); mesh.quaternion.setFromUnitVectors(UP, _span.divideScalar(d)); mesh.scale.set(1, d, 1);
}
const _span = new THREE.Vector3();

// ---------------------------------------------------------------- parts --

/** A ball pushed into a face. */
function faceGeometry(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 56, 44), p = g.getAttribute('position'), v = new THREE.Vector3(), c = new THREE.Color();
  const bump = (x: number, y: number, cx: number, cy: number, sx: number, sy: number): number => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
  const colors = new Float32Array(p.count * 3);
  const base = new THREE.Color(MINT), low = new THREE.Color(MINT_DARK), blush = new THREE.Color(0xf08aa8), shadow = new THREE.Color(SHADOW), scale = new THREE.Color(0x2f9a78);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p as THREE.BufferAttribute, i);
    const { x, y, z } = v, front = smooth((z + .1) / .5), ax = Math.abs(x);
    let X = x * 1.32, Y = y * 1.75, Z = z * 1.34;
    // A narrow jaw under wide cheeks, a proud chin, a high crown.
    const jaw = smooth(-y / .95); X *= 1 - .5 * jaw; Z *= 1 - .16 * jaw; Z += front * .2 * bump(x, y, 0, -.94, .4, .2);
    if (y > .1) { X *= 1 + .05 * smooth(y); Z *= 1 + .06 * smooth(y); }
    Z += front * .11 * bump(ax, y, .56, -.2, .2, .17); X += Math.sign(x) * front * .1 * bump(ax, y, .62, -.2, .22, .17);
    Z -= front * .27 * bump(ax, y, .43, .1, .2, .15);
    Z += front * .1 * bump(ax, y, .42, .34, .3, .09);
    // The nose: long, thin, with an opinion of itself.
    const ridge = Math.exp(-((x / .085) ** 2)) * smooth((.24 - y) / .3) * smooth((y + .36) / .06);
    Z += front * ridge * lerp(.16, .46, smooth((.2 - y) / .5));
    Z += front * .12 * bump(ax, y, .09, -.3, .05, .05);
    Z += front * .1 * bump(x, y, 0, -.5, .3, .12);
    p.setXYZ(i, X, Y, Z);
    c.copy(base).lerp(low, smooth((-z + .2) / .9) * .75).lerp(low, .35 * smooth((-y - .75) / .3));
    c.lerp(blush, front * .5 * bump(ax, y, .6, -.24, .17, .12)).lerp(shadow, front * .75 * bump(ax, y, .43, .25, .23, .1));
    // Scales where another woman's hair would start.
    if (y > .5) c.lerp(scale, smooth((y - .5) / .18) * (.65 + .35 * Math.sin(x * 26) * Math.sin(z * 26 + y * 20)));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); g.computeVertexNormals();
  const kit = new Kit(), face = g.toNonIndexed(), out = kit;
  // Earrings the size of cartwheels, and a beauty spot.
  for (const k of [-1, 1]) {
    out.ball(.2, MINT_DARK, { x: k * 1.24, y: -.2, z: .05, sx: .5 }, [10, 8]).ring(.62, .085, GOLD, { x: k * 1.36, y: -1.05, z: .1, ry: Math.PI / 2 - k * .3 }).ball(.15, 0xff4f9e, { x: k * 1.36, y: -1.72, z: .1 }, [8, 6]);
  }
  out.ball(.06, INK, { x: .52, y: -.72, z: 1.13 }, [6, 5]);
  return join([face, out.build()]);
}

/** Join vertex-coloured geometries (position, normal, colour), dropping whatever else they carry. */
function join(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const arrays = parts.map(part => part.getAttribute(name).array), out = new Float32Array(arrays.reduce((n, a) => n + a.length, 0));
    let at = 0; for (const a of arrays) { out.set(a as Float32Array, at); at += a.length; }
    g.setAttribute(name, new THREE.BufferAttribute(out, 3));
  }
  for (const part of parts) part.dispose();
  g.computeBoundingSphere();
  return g;
}

function irisGeometry(): THREE.BufferGeometry {
  return new Kit().add(new THREE.CircleGeometry(.2, 20), 0xffffff, { z: .345 }).add(new THREE.CircleGeometry(.055, 12), 0x120818, { z: .36, sy: 2.6 }).build();
}

/** An upper lid: a shell over the eye that swings down over it, painted, lashed. */
function lidGeometry(k: number): THREE.BufferGeometry {
  const kit = new Kit();
  kit.add(new THREE.SphereGeometry(.415, 20, 10, 0, Math.PI * 2, 0, Math.PI * .5), SHADOW, { rx: Math.PI / 2 - .15 });
  for (let i = 0; i < 7; i++) {
    const a = (i - 3) / 3 * 1.0;
    kit.tube(.004, .035, .4 + .1 * Math.max(0, k * a), 4, INK, { x: Math.sin(a) * .42, y: -.07, z: Math.cos(a) * .47, rx: 1.15, rz: -a * .75 - k * .12 });
  }
  return kit.build();
}

function browGeometry(k: number): THREE.BufferGeometry {
  const kit = new Kit();
  for (let i = 0; i < 6; i++) {
    const t = i / 5, x = (t - .4) * 1.0;
    kit.block(.24, .13 - t * .06, .1, .03, INK, { x: k * x, y: .22 * Math.sin(Math.min(1, t * 1.25) * Math.PI * .72) - .06, z: -.12 * t * t, rz: k * (.62 - t * 1.25) });
  }
  return kit.build();
}

function lipGeometry(): THREE.BufferGeometry {
  // A cupid's bow: a ring pinched at the top and drawn out at its corners.
  const g = new THREE.TorusGeometry(.4, .13, 10, 30), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i); const z = p.getZ(i);
    if (y > 0) y -= .16 * Math.exp(-((x / .13) ** 2)); else y *= 1.12;
    x *= 1.28; y *= .8 * (1 - .28 * smooth(Math.abs(x) / .7));
    p.setXYZ(i, x, y, z - Math.abs(x) * .24);
  }
  g.computeVertexNormals();
  return new Kit().add(g, LIP).build();
}

function mouthGeometry(): THREE.BufferGeometry {
  return new Kit().add(new THREE.CircleGeometry(.47, 22), 0x2a0618, { z: -.09, sy: .78 }).box(.56, .13, .05, 0xf6ead0, { y: .2, z: -.05 })
    .ball(.25, 0xb03358, { y: -.24, z: -.1, sy: .5, sz: .4 }, [12, 8]).build();
}

function glassesGeometry(): THREE.BufferGeometry {
  const kit = new Kit(), rim = 0xf5efe4;
  for (const k of [-1, 1]) {
    // Cat's eyes: the lens a dark tilted lozenge, the frame swept up at its corner.
    const lens = new THREE.Shape(); lens.moveTo(-.46, -.1); lens.quadraticCurveTo(-.4, -.44, 0, -.44); lens.quadraticCurveTo(.44, -.42, .52, 0); lens.lineTo(.72, .4); lens.quadraticCurveTo(.1, .42, -.36, .3); lens.closePath();
    kit.add(new THREE.ExtrudeGeometry(lens, { depth: .06, bevelEnabled: true, bevelSize: .1, bevelThickness: .05, bevelSegments: 2, curveSegments: 10 }), rim, { x: k * .6, sx: k, ry: k * .24, z: -.06 });
    kit.add(new THREE.ExtrudeGeometry(lens, { depth: .05, bevelEnabled: false, curveSegments: 10 }), 0x0c0a1c, { x: k * .6, sx: k, ry: k * .24, z: .07 });
    kit.box(.5, .05, .02, 0x8f7fd0, { x: k * .5, y: .16, z: .15, rz: -.5, ry: k * .24 });
    kit.box(.08, .1, 1.3, rim, { x: k * 1.3, y: .2, z: -.8, ry: k * .06 });
    for (let i = 0; i < 3; i++) kit.ball(.045, GOLD, { x: k * (1.12 + i * .07), y: .3 + i * .07, z: -.08 - i * .02 }, [6, 5]);
  }
  kit.box(.34, .09, .1, rim, { y: .02, z: .06 });
  return kit.build();
}

/** Where a lock has been torn out: a pink bump under a sticking plaster. */
function stumpGeometry(): THREE.BufferGeometry {
  return new Kit().ball(.3, 0xf59ab0, { sy: .5 }, [12, 8]).box(.62, .05, .17, 0xf7dcb4, { y: .15, ry: .7 }).box(.62, .05, .17, 0xf0cf9f, { y: .17, ry: -.8 }).build();
}

function neckGeometry(): THREE.BufferGeometry {
  const kit = new Kit();
  kit.turn([[.46, 0], [.4, .2], [.37, .5], [.4, .8], [.5, 1]], 18, MINT);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = .47 + row * .05; kit.ball(.075, 0xfff4e4, { x: Math.cos(a) * r, y: .2 - row * .065, z: Math.sin(a) * r, sy: .55 }, [6, 5]); }
  return kit.build();
}

function torsoGeometry(): THREE.BufferGeometry {
  const kit = new Kit(new Dice(31));
  // (its origin is her breastbone; the waist hangs below it)
  kit.turn([[.86, -2.6], [.66, -1.9], [.72, -1.4], [1.04, -.7], [1.16, -.25], [1.02, .12]], 26, PLUM, { sz: .82 });
  kit.turn([[1.02, .1], [1.12, .34], [1.0, .66], [.62, .92], [.46, 1.0]], 26, MINT, { sz: .8 });
  for (const k of [-1, 1]) kit.ball(.56, PLUM, { x: k * .47, y: -.2, z: .52, sy: .92, sz: .85 }, [16, 12]);
  for (let i = 0; i < 6; i++) kit.block(.42 - i * .02, .07, .06, .02, GOLD, { y: -.7 - i * .28, z: .8 - i * .02 });
  // The stole: a great soft roll of fur over both shoulders.
  for (let i = 0; i < 40; i++) {
    const a = -.35 + i / 39 * (Math.PI + .7), r = 1.42;
    kit.ball(.42, FUR, { x: Math.cos(a) * r, y: .42 - Math.sin(a) * .1 + ((i * 7) % 5 - 2) * .05, z: -Math.sin(a) * r * .74 + .12 + ((i * 3) % 4 - 1.5) * .05, ry: i }, [7, 6], .06);
  }
  for (const k of [-1, 1]) for (let i = 0; i < 5; i++) kit.ball(.4 - i * .03, FUR, { x: k * (1.34 - i * .1), y: .2 - i * .42, z: .72 + i * .03 }, [7, 6], .06);
  return kit.build();
}

function gownGeometry(): THREE.BufferGeometry {
  const kit = new Kit(new Dice(6));
  kit.frame({ x: SEAT.x, y: 0, z: SEAT.z });
  // Skirts over a stool: three flounces, the last lying over the wagon's boards.
  kit.turn([[2.75, 1.32], [2.6, 1.55], [2.2, 1.95], [1.9, 2.3]], 28, PLUM_DARK, { sz: 1.12 });
  kit.turn([[2.35, 1.9], [2.25, 2.1], [1.75, 2.55], [1.45, 2.8]], 28, PLUM, { sz: 1.1 });
  kit.turn([[1.8, 2.5], [1.62, 2.75], [1.05, 3.2], [.86, 3.35]], 28, 0x82256f, { sz: 1.05 });
  for (const [r, y, n] of [[2.7, 1.36, 26], [2.32, 1.93, 22], [1.78, 2.53, 18]] as const)
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; kit.ball(.17, 0xc65aa0, { x: Math.cos(a) * r, y, z: Math.sin(a) * r * 1.1, sy: .7 }, [7, 5]); }
  return kit.build();
}

function limbGeometry(a: number, b: number, color: number, side: Side): THREE.BufferGeometry {
  const kit = new Kit(); void side;
  kit.turn([[0, -.05], [a * .92, -.02], [a * 1.08, .2], [lerp(a, b, .6), .6], [b, .95], [0, 1.03]], 14, color);
  if (color === INK) kit.turn([[a * 1.05, -.03], [a * 1.32, .02], [a * 1.05, .07]], 14, GOLD);
  return kit.build();
}

/** A gloved hand, its wrist at the origin, its fingers up +y; `k` is the side its thumb is not. */
function handGeometry(fist: boolean, k: number): THREE.BufferGeometry {
  const kit = new Kit();
  kit.block(.52, .56, .24, .09, INK, { y: .3 }).turn([[.21, -.1], [.27, .02], [.24, .14]], 10, INK);
  for (let i = 0; i < 4; i++) {
    const x = -.195 + i * .13, splay = (i - 1.5) * (fist ? .02 : .13), long = [.4, .48, .46, .36][k > 0 ? i : 3 - i];
    if (fist) kit.block(.12, .26, .15, .04, INK, { x, y: .66, z: .05, rx: .9 }).block(.12, .26, .13, .04, INK, { x, y: .56, z: .24, rx: 2.5 });
    else {
      kit.block(.115, long, .13, .04, INK, { x: x + splay * .25, y: .56 + long / 2, z: .02, rz: -splay, rx: .18 });
      kit.tube(.008, .055, .28, 6, LIP, { x: x + splay * .72, y: .62 + long + .1, z: .09, rz: -splay, rx: .3 });
    }
    if (i === 1) kit.ball(.1, 0x62f0d0, { x, y: .6, z: .14 }, [7, 6]);
  }
  kit.block(.13, .36, .15, .04, INK, { x: -k * .33, y: .36, z: .08, rz: k * .75, rx: .25 });
  return kit.build();
}

function wagonGeometry(): THREE.BufferGeometry {
  const kit = new Kit(new Dice(404)), wood = 0x2b1b3c, trim = GOLD, velvet = 0x7d1450;
  // The bed, on the outer rails.
  kit.block(8.9, .5, 10.2, .1, wood, { y: 1.05, z: -5.1 }).block(9.3, .22, 10.5, .06, trim, { y: 1.36, z: -5.1 }).block(8.8, .1, 9.9, .02, 0x3d2850, { y: 1.45, z: -5.1 });
  for (const x of [-LANE, LANE]) kit.box(.5, .5, 9, 0x1d2338, { x: x * .86, y: .7, z: -5 });
  // Its rear, which the rider looks at all night: swags of velvet under a gilt rail, and her star.
  for (let i = 0; i < 6; i++) {
    const x = -3.7 + i * 1.48;
    kit.turn([[.74, 0], [.7, -.22], [.5, -.5], [.18, -.68], [0, -.7]], 14, velvet, { x, y: 1.32, z: .02, sz: .28 });
    kit.ball(.13, trim, { x: x - .74, y: 1.12, z: .16 }, [8, 6]).tube(.03, .1, .34, 6, trim, { x: x - .74, y: .92, z: .16 });
  }
  kit.ball(.13, trim, { x: 4.44, y: 1.12, z: .16 }, [8, 6]).tube(.03, .1, .34, 6, trim, { x: 4.44, y: .92, z: .16 });
  const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? .34 : .82; i ? star.lineTo(Math.cos(a) * r, Math.sin(a) * r) : star.moveTo(Math.cos(a) * r, Math.sin(a) * r); } star.closePath();
  kit.add(new THREE.ExtrudeGeometry(star, { depth: .12, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 1 }), trim, { y: .95, z: .24 });
  for (const x of [-4.15, 4.15]) kit.block(.5, .6, .5, .08, 0x1d2338, { x, y: 1.0, z: .3 }).tube(.32, .32, .5, 14, 0x505b78, { x, y: 1.0, z: .65, rx: Math.PI / 2 }).tube(.5, .5, .12, 16, trim, { x, y: 1.0, z: .95, rx: Math.PI / 2 });
  // The dressing table: a bank of drawers either side of her, and what stands on them.
  for (const k of [-1, 1]) {
    kit.block(2.3, 2.7, 2, .12, 0x4a2a63, { x: k * 3.25, y: 2.8, z: -5.4 }).block(2.6, .2, 2.3, .06, trim, { x: k * 3.25, y: 4.2, z: -5.4 });
    for (let i = 0; i < 3; i++) kit.block(1.9, .7, .12, .05, 0x63397f, { x: k * 3.25, y: 1.98 + i * .82, z: -4.38 }).ball(.11, trim, { x: k * 3.25, y: 1.98 + i * .82, z: -4.26 }, [8, 6]);
    kit.turn([[0, 0], [.34, 0], [.4, .3], [.16, .62], [.1, .78], [.2, .84], [0, 1.02]], 12, k > 0 ? 0x58d0c0 : 0xd86ab8, { x: k * 2.6, y: 4.3, z: -4.9 });
    kit.block(.44, .62, .3, .08, k > 0 ? 0xf0a050 : 0x8a7af0, { x: k * 3.3, y: 4.62, z: -4.8 }).ball(.17, trim, { x: k * 3.3, y: 5.05, z: -4.8 }, [8, 6]);
    kit.turn([[.3, 0], [.08, .1], [.07, .9], [.2, 1], [.12, 1.02], [.12, 1.6], [0, 1.62]], 10, 0xf4ead2, { x: k * 4.05, y: 4.3, z: -5.2 });
    // The posts the mirror hangs between.
    kit.tube(.2, .28, 7.6, 10, trim, { x: k * 5.0, y: 4.9, z: -6.6 }).ball(.38, trim, { x: k * 5.0, y: 8.9, z: -6.6 }, [12, 9]);
  }
  // The stool.
  kit.turn([[1.1, 0], [1.0, .2], [.5, .5], [.5, .9], [1.15, 1.2]], 16, trim, { x: SEAT.x, y: 1.5, z: SEAT.z });
  // The coach ahead, and the engine's stack beyond it: her train, dark against the moon.
  kit.block(7.6, 5.6, 15, .5, 0x171532, { y: 4.4, z: -19.5 }).block(8.1, .5, 15.6, .2, 0x2a2450, { y: 7.3, z: -19.5 });
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) kit.block(.12, 1.7, 1.9, .04, 0xffb545, { x: k * 3.84, y: 5, z: -14.4 - i * 3.4 });
  kit.tube(1.9, 1.9, 9, 16, 0x121129, { y: 4.4, z: -33, rx: Math.PI / 2 }).turn([[.7, 0], [.62, 2.6], [1.25, 3.8], [1.1, 4.1]], 14, 0x121129, { y: 5.6, z: -36 });
  return kit.build();
}

function wheelGeometry(): THREE.BufferGeometry {
  const kit = new Kit();
  for (const k of [-1, 1]) kit.ring(.66, .1, 0x596482, { x: k * .14, ry: Math.PI / 2 }, [6, 20]);
  kit.tube(.8, .8, .16, 20, 0x2b3149, { rz: Math.PI / 2 }).tube(.2, .2, .5, 10, GOLD, { rz: Math.PI / 2 });
  for (let i = 0; i < 6; i++) kit.box(.34, 1.3, .1, GOLD_DARK, { rx: i / 6 * Math.PI });
  return kit.build();
}

function mirrorGeometry(): THREE.BufferGeometry {
  const kit = new Kit(), R = MIRROR.radius;
  kit.ring(R + .55, .5, GOLD, { z: .06, sz: .7 }, [10, 60]).ring(R + .08, .14, GOLD_DARK, { z: .3 }, [8, 60]).ring(R + 1.02, .16, GOLD_DARK, { z: .12 }, [8, 60]);
  kit.tube(R + .6, R + .6, .24, 40, 0x2a1b3a, { z: -.2, rx: Math.PI / 2 });
  // Two carved snakes meet over the top; a shell at the foot.
  for (const k of [-1, 1]) for (let i = 0; i < 9; i++) { const a = Math.PI / 2 + k * (.1 + i * .075); kit.ball(.36 - i * .022, GOLD, { x: Math.cos(a) * (R + 1.2 + Math.sin(i * 1.1) * .18), y: Math.sin(a) * (R + 1.2 + Math.sin(i * 1.1) * .18), z: .1 }, [8, 6]); }
  kit.ball(.62, GOLD, { y: R + 1.42, z: .16, sy: 1.15 }, [14, 10]).ball(.24, 0xff4f9e, { y: R + 1.42, z: .66 }, [10, 8]);
  const g = kit.build(); smoothNormals(g, .5);
  return g;
}

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CustomComponent } from './level';
import { BraidedRope, flexibleRopePoint, ropeLocalPoint, type FlexibleRopeState } from './ropeGeometry';

export const LADDER = {
  length: 5.6, min: 2.4, max: 30, pitch: .4, clearance: .46, halfWidth: .64,
  swing: .18, maxSwing: .35, maxSpeed: 4,
} as const;

// A single instance per rung, including both sleeves. Keep the moving parts
// inexpensive to redraw even on tall ladders in the editor.
function frame(parts: number[][]): THREE.BufferGeometry {
  return mergeGeometries(parts.map(([x, y, z, w, h, d, tint]) => {
    const box = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    const color = new THREE.Color(tint);
    const attr = new THREE.BufferAttribute(new Float32Array(box.attributes.position.count * 3), 3);
    for (let i = 0; i < attr.count; i++) attr.setXYZ(i, color.r, color.g, color.b);
    return box.setAttribute('color', attr);
  }));
}

/** The anchor is the centre of the lip, with the climbing face toward local
 * +Z. Both cables follow one pendulum, so the rungs stay level. Every hold,
 * including the moving foot of the ladder, uses the same curve as the mesh. */
export class Ladder {
  readonly root = new THREE.Group();
  readonly anchor = new THREE.Vector3();
  readonly right = new THREE.Vector3();
  readonly out = new THREE.Vector3();
  readonly yaw: number;
  readonly len: number;
  readonly rope: boolean;
  readonly pitch: number;
  readonly count: number;
  readonly line: FlexibleRopeState;
  private readonly amplitude: number;
  private readonly frequency: number;
  private readonly phase: number;
  private sampledAt = -Infinity;
  private readonly rungs: THREE.InstancedMesh;
  private readonly ropes: BraidedRope[] = [];
  private readonly offset = new THREE.Matrix4();
  private readonly point = new THREE.Vector3();

  constructor(c: CustomComponent) {
    this.anchor.fromArray(c.p);
    this.yaw = THREE.MathUtils.degToRad(c.yaw ?? 0);
    this.out.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    this.right.set(this.out.z, 0, -this.out.x);
    this.len = c.len ?? LADDER.length;
    this.count = Math.round(this.len / LADDER.pitch);
    this.pitch = this.len / this.count;
    this.rope = c.t === 'ropeladder';
    this.amplitude = this.rope ? c.amp ?? LADDER.swing : 0;
    this.frequency = c.speed || Math.sqrt(9.81 / this.len);
    this.phase = c.phase ?? 0;
    this.line = { anchor: this.anchor, anchorVel: new THREE.Vector3(), len: this.len, yaw: this.yaw, theta: 0, thetaV: 0 };

    this.root.name = this.rope ? 'Hemp rope ladder' : 'Fixed ladder';
    this.root.position.copy(this.anchor);
    this.root.rotation.y = this.yaw;
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    const steel = 0x26374b, enamel = 0xf69323, rim = 0xffd46a;
    const upright: number[][] = [];
    const rung: number[][] = [
      [0, 0, 0, 1.49, .106, .16, this.rope ? 0xac5127 : 0x829fad],
      [0, .045, 0, 1.48, .032, .164, this.rope ? 0xffbe68 : 0xe8faf6],
    ];
    for (const sign of [-1, 1]) {
      const x = sign * LADDER.halfWidth;
      upright.push([x, -.04, 0, .27, .34, .28, steel], [x, .084, 0, .295, .069, .305, rim],
        [x, -.045, .145, .11, .11, .028, 0xdce8ef]);
      if (this.rope) {
        const cord = new BraidedRope(this.len, .066, false);
        cord.root.position.x = x;
        this.ropes.push(cord);
        this.root.add(cord.root);
        rung.push([x, -.08, 0, .165, .10, .19, 0x532f29], [x, -.077, 0, .172, .043, .2, 0xf7d79a]);
      } else {
        upright.push([x, -this.len / 2, 0, .155, this.len, .17, enamel],
          [x - sign * .054, -this.len / 2, .088, .038, this.len, .012, rim],
          [x, .27, 0, .15, .3, .16, enamel], [x, .423, 0, .18, .065, .19, steel],
          [x, .142 - this.len, 0, .21, .284, .22, steel]);
        rung.push([x, 0, 0, .186, .15, .218, steel], [x, 0, .109, .069, .069, .02, rim]);
      }
    }
    const supports = new THREE.Mesh(frame(upright), material);
    this.rungs = new THREE.InstancedMesh(frame(rung), material, this.count);
    supports.castShadow = this.rungs.castShadow = true;
    supports.receiveShadow = this.rungs.receiveShadow = true;
    this.root.add(supports, this.rungs);
    this.update(0);
  }

  update(time: number): void {
    if (this.sampledAt === time) return;
    this.sampledAt = time;
    const a = this.frequency * time + this.phase;
    this.line.theta = this.amplitude * Math.sin(a);
    this.line.thetaV = this.amplitude * this.frequency * Math.cos(a);
    const flex = this.len * this.amplitude * .075;
    this.line.bend = flex * Math.sin(2 * a - .7);
    this.line.bendV = flex * 2 * this.frequency * Math.cos(2 * a - .7);
    for (const cord of this.ropes) cord.update((d, out) => ropeLocalPoint(this.line, d, out));
    for (let i = 0; i < this.count; i++) {
      ropeLocalPoint(this.line, i * this.pitch, this.point);
      this.rungs.setMatrixAt(i, this.offset.identity().setPosition(this.point));
    }
    this.rungs.instanceMatrix.needsUpdate = true;
    this.rungs.computeBoundingSphere();
    this.rungs.computeBoundingBox();
  }

  /** Height is measured up from the feet, along the ladder at rest. */
  at(height: number, out: THREE.Vector3): THREE.Vector3 {
    return flexibleRopePoint(this.line, THREE.MathUtils.clamp(this.len - height, 0, this.len), out);
  }

  feet(height: number, out: THREE.Vector3): THREE.Vector3 {
    return this.at(height, out).addScaledVector(this.out, LADDER.clearance);
  }
}

type Support = (p: THREE.Vector3) => boolean;

/** A grip can be approached from the floor, in a jump, or from the deck.
 * The last four rungs are for the hands. Over that distance lift the feet
 * up and over the edge; reversing Down retraces that very same path. */
export class LadderGrip {
  private readonly start: THREE.Vector3;
  landing: THREE.Vector3 | null = null;
  age = 0;
  direction: -1 | 0 | 1 = 0;
  leadingSide: -1 | 1 = 1;
  pull = 0;

  private constructor(readonly ladder: Ladder, public height: number, from: THREE.Vector3) {
    this.start = from.clone();
  }

  private findLanding(supported: Support): THREE.Vector3 | null {
    const { ladder } = this;
    // A deck behind the lip, or one to either side on a single-plane course.
    const top = ladder.feet(ladder.len, new THREE.Vector3());
    for (const [axis, distance] of [[ladder.out, -1.3], [ladder.right, -1.35], [ladder.right, 1.35]] as const) {
      const test = top.clone().addScaledVector(axis, distance);
      if (supported(test)) {
        this.leadingSide = axis === ladder.right && distance < 0 ? -1 : 1;
        return test;
      }
    }
    return null;
  }

  static catch(ladder: Ladder, feet: THREE.Vector3, down: boolean, grounded: boolean, supported: Support): LadderGrip | null {
    const depth = ladder.anchor.y - feet.y;
    if (depth < -.2 || depth > ladder.len + .5) return null;
    // Cull distant ladders before any landing queries or contact allocations.
    const reach = 2.5 + Math.abs(ladder.line.theta * ladder.len) + Math.abs(ladder.line.bend ?? 0);
    if (Math.hypot(feet.x - ladder.anchor.x, feet.z - ladder.anchor.z) > reach) return null;
    const grip = new LadderGrip(ladder, ladder.len, feet);
    if (depth <= .2 && down) {
      grip.landing = grip.findLanding(supported);
      return grip.landing && grip.landing.distanceTo(feet) < .87 ? grip : null;
    }
    if (depth < .9 || (grounded && down)) return null;
    grip.height = THREE.MathUtils.clamp(ladder.len - depth / Math.cos(ladder.line.theta), 0, grip.lastStep);
    const delta = ladder.feet(grip.height, new THREE.Vector3()).sub(feet);
    return Math.abs(delta.dot(ladder.out)) < .52 && Math.abs(delta.dot(ladder.right)) < .8 ? grip : null;
  }

  get lastStep(): number { return this.ladder.len - 4 * this.ladder.pitch; }
  get stride(): number { return this.height / this.ladder.pitch; }

  step(dt: number, speed: number, pos: THREE.Vector3, supported: Support): boolean {
    const { ladder } = this;
    this.age += dt;
    let next = THREE.MathUtils.clamp(this.height + speed * dt, 0, ladder.len);
    if (this.pull > 0 && next < this.lastStep) next = this.lastStep;
    if (next > this.lastStep && !this.landing) this.landing = this.findLanding(supported);
    const height = this.landing ? next : Math.min(this.lastStep, next);
    this.direction = height > this.height ? 1 : height < this.height ? -1 : 0;
    this.height = height;
    this.pull = Math.max(0, (height - this.lastStep) / (ladder.len - this.lastStep));
    ladder.feet(height, pos);
    if (this.landing && this.pull > 0) {
      const y = pos.y;
      pos.lerp(this.landing, THREE.MathUtils.smoothstep(this.pull, .4, 1));
      pos.y = THREE.MathUtils.lerp(y, this.landing.y, THREE.MathUtils.smoothstep(this.pull, 0, .77))
        + .12 * Math.sin(Math.PI * this.pull);
    }
    pos.lerp(this.start, 1 - THREE.MathUtils.smoothstep(this.age, 0, .12));
    return height >= ladder.len || (speed < 0 && height <= 0);
  }
}

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CustomComponent } from './level';
import { legacyContactReplay } from './boardRulesPolicy';
import { CONST } from './tuning';
import { BraidedRope, flexibleRopePoint, ropeLocalPoint, type FlexibleRopeState } from './ropeGeometry';

export const LADDER = {
  length: 5.6, min: 2.4, max: 30, pitch: .7, clearance: .46, halfWidth: .64,
  climbSpeed: 1.4, mountTime: .32,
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
    // Fit whole intervals from the floor to the lip. A short frame can
    // round down to three gaps, putting the high hand out of reach.
    this.count = Math.max(Math.round(this.len / LADDER.pitch), Math.ceil(this.len / .75));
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
 * The last two rungs are for the hands. Over that distance lift the feet
 * up and over the edge; reversing Down retraces that very same path. */
export class LadderGrip {
  private readonly start: THREE.Vector3;
  // Playback starts after the level has loaded. Read the clock when the
  // rider catches the frame, keeping the current visible rails and rungs.
  private readonly oldClock = legacyContactReplay();
  readonly lastStep: number;
  landing: THREE.Vector3 | null = null;
  age = 0;
  direction: -1 | 0 | 1 = 0;
  leadingSide: -1 | 1 = 1;
  pull = 0;
  mount = 1;
  intent = 0;

  private constructor(readonly ladder: Ladder, public height: number, from: THREE.Vector3) {
    this.start = from.clone();
    const pull = this.oldClock ? 4 * ladder.len / Math.round(ladder.len / .4) : 2 * ladder.pitch;
    this.lastStep = ladder.len - pull;
  }

  private findLanding(supported: Support): THREE.Vector3 | null {
    const { ladder } = this;
    // A deck behind the lip, or one to either side on a single-plane course.
    const top = ladder.feet(ladder.len, new THREE.Vector3());
    for (const [axis, distance] of [[ladder.out, -1.3], [ladder.right, -1.35], [ladder.right, 1.35]] as const) {
      const test = top.clone().addScaledVector(axis, distance);
      if (supported(test)) {
        // Once a pair of limbs is planted, a moving platform arriving at
        // the lip cannot swap the feet underneath the climber.
        if (this.age === 0) this.leadingSide = axis === ladder.right && distance < 0 ? -1 : 1;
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
    if (!grip.oldClock && grounded && grip.height < .08) { grip.height = 0; grip.mount = 0; }
    const delta = ladder.feet(grip.height, new THREE.Vector3()).sub(feet);
    if (Math.abs(delta.dot(ladder.out)) >= .52 || Math.abs(delta.dot(ladder.right)) >= .8) return null;
    // Start on the foot that will put the inside knee high at the lip.
    grip.findLanding(supported);
    return grip;
  }

  get stride(): number { return this.height / this.ladder.pitch; }

  step(dt: number, move: number, pos: THREE.Vector3, supported: Support): boolean {
    const { ladder } = this;
    this.age += dt;
    this.intent += (move - this.intent) * (1 - Math.exp(-12 * dt));
    // Take the first hold and step up with the leading shoe while the
    // other still bears weight on the floor. Play this backwards to exit.
    const speed = move * (this.oldClock ? CONST.ropeClimbSpeed : LADDER.climbSpeed);
    const previous = this.mount;
    if (!this.oldClock && this.height === 0) this.mount = THREE.MathUtils.clamp(previous + move * dt / LADDER.mountTime, 0, 1);
    let next = THREE.MathUtils.clamp(this.height + speed * dt, 0, ladder.len);
    if (previous < 1) next = 0;
    if (this.pull > 0 && next < this.lastStep) next = this.lastStep;
    if (next > this.lastStep && !this.landing) this.landing = this.findLanding(supported);
    const height = this.landing ? next : Math.min(this.lastStep, next);
    this.direction = height > this.height || this.mount > previous ? 1 : height < this.height || this.mount < previous ? -1 : 0;
    this.height = height;
    this.pull = Math.max(0, (height - this.lastStep) / (ladder.len - this.lastStep));
    ladder.feet(height, pos);
    if (this.landing && this.pull > 0) {
      const y = pos.y;
      if (this.oldClock) {
        pos.lerp(this.landing, THREE.MathUtils.smoothstep(this.pull, .4, 1));
        pos.y = THREE.MathUtils.lerp(y, this.landing.y, THREE.MathUtils.smoothstep(this.pull, 0, .77))
          + .12 * Math.sin(Math.PI * this.pull);
      } else {
        pos.lerp(this.landing, THREE.MathUtils.smoothstep(this.pull, .29, .87));
        pos.y = THREE.MathUtils.lerp(y, this.landing.y, THREE.MathUtils.smoothstep(this.pull, .18, .8));
      }
    }
    pos.lerp(this.start, 1 - THREE.MathUtils.smoothstep(this.age, 0, this.oldClock ? .12 : .2));
    return height >= ladder.len || (speed < 0 && (this.oldClock ? height <= 0 : this.mount === 0));
  }
}

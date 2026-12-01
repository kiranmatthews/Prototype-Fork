import {
  Body,
  ConeTwistConstraint,
  GSSolver,
  HingeConstraint,
  Quaternion,
  RaycastResult,
  SAPBroadphase,
  Sphere,
  Vec3,
  World,
} from 'cannon-es';
import { BailMotorControl, type BodySense, type FallDirection } from './bailMotorControl';

export type { FallDirection } from './bailMotorControl';
export type BailPhysics = 'active' | 'classic';
export interface Point3 {
  x: number;
  y: number;
  z: number;
}
export const BODY_PARTS = [
  'pelvis',
  'head',
  'right shoulder',
  'right elbow',
  'right hand',
  'left shoulder',
  'left elbow',
  'left hand',
  'right hip',
  'right knee',
  'right foot',
  'left hip',
  'left knee',
  'left foot',
  'pelvis front',
  'chest',
  'right forearm',
  'left forearm',
  'right thigh',
  'left thigh',
] as const;
export const SKATER_FLIGHT_GRAVITY = 9.81;
export const BAIL_SCENERY = 1 << 20;
const UP = new Vec3(0, 1, 0);
function bailDrag(load: number, speed: number): number {
  // Cannon expresses damping as the fraction lost in one second.
  const grounded = Math.max(0, Math.min(1, load));
  return 1 - Math.exp(-0.09 - grounded * (speed < 2 ? 4.2 : 1.2));
}
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const sub = (a: Vec3, b: Vec3) => a.vsub(b);
const along = (a: Vec3, b: Vec3, k: number) => {
  const v = new Vec3();
  a.lerp(b, k, v);
  return v;
};
const vec = (p: Point3) => new Vec3(p.x, p.y, p.z);
type Role = 'spine' | 'neck' | 'arm' | 'elbow' | 'hand' | 'leg' | 'knee' | 'foot';
interface Motor {
  parent: Body;
  child: Body;
  role: Role;
  side: number;
  direction: Vec3;
  hinge: HingeConstraint | null;
  axis: Vec3;
  bend: number;
  effort: number;
}
interface Mark {
  body: Body;
  offset: Vec3;
}

export class SkaterRagdoll {
  readonly world = new World({ gravity: new Vec3(0, -13.6, 0), allowSleep: false });
  readonly points = new Float64Array(BODY_PARTS.length * 3);
  readonly pressure = new Float64Array(BODY_PARTS.length);
  readonly radii = new Float64Array(BODY_PARTS.length);
  readonly contactTimes = new Float64Array(BODY_PARTS.length);
  readonly contactOrder: number[] = [];
  readonly center = new Vec3();
  readonly velocity = new Vec3();
  readonly boundsMin = new Vec3();
  readonly boundsMax = new Vec3();
  readonly behavior = new BailMotorControl();
  readonly sense: BodySense = {
    age: 0,
    supported: false,
    footLoad: 0,
    bodyLoad: 0,
    upperLoad: 0,
    upright: 1,
    speed: 0,
    turning: 0,
    height: 1,
    timeToHit: 1,
    outsideSupport: 0,
    floorSpeed: 0,
  };
  age = 0;
  loadedTime = 0;
  activity = 1;
  speed = 0;
  get gravity(): number {
    return 11.8 * this.scale;
  }
  private scale = 1;
  private stature = 1;
  private totalMass = 1;
  private readonly parts: Body[] = [];
  private readonly motors: Motor[] = [];
  private readonly marks: Mark[] = [];
  private readonly shapeParts = new Map<number, number>();
  private pelvis!: Body;
  private chest!: Body;
  private readonly across = new Vec3();
  private readonly anterior = new Vec3();
  private readonly top = new Vec3();
  private readonly fall = new Vec3();
  private readonly lateral = new Vec3();
  private lead = 1;
  private readonly catches = [new RaycastResult(), new RaycastResult()];
  private readonly handReach = [0, 0];
  private readonly footSupport = [new Vec3(), new Vec3()];
  private readonly footWeights = [0, 0];
  private readonly rayOptions = { collisionFilterMask: BAIL_SCENERY, skipBackfaces: true };
  private impactTime = Infinity;
  private readonly landingProbe = new RaycastResult();
  private landingTime = Infinity;
  private feetUnderBody = false;
  private readonly root = new Vec3();
  private readonly previousCenter = new Vec3();
  private readonly support = new Vec3();
  private floorY = 0;
  private supportWeight = 0;
  private flying = false;
  private lastHostVy = 0;
  private readonly a = new Vec3();
  private readonly b = new Vec3();
  private readonly axis = new Vec3();
  private readonly want = new Vec3();
  private readonly current = new Vec3();
  private readonly error = new Vec3();
  private readonly rate = new Vec3();
  private readonly force = new Vec3();
  private readonly q = new Quaternion();
  private readonly relative = new Quaternion();

  constructor() {
    this.world.broadphase = new SAPBroadphase(this.world);
    const solver = this.world.solver as GSSolver;
    solver.iterations = 11;
    solver.tolerance = 0.001;
    Object.assign(this.world.defaultContactMaterial, {
      friction: 0.41,
      restitution: 0,
      contactEquationStiffness: 2e6,
      contactEquationRelaxation: 4,
    });
  }

  private part(a: Vec3, b: Vec3, mass: number, r: number, label: number, endLabel = label): Body {
    const middle = along(a, b, 0.5),
      body = new Body({ mass, position: middle, linearDamping: 0.009, angularDamping: 0.085 });
    body.collisionFilterGroup = 1 << this.parts.length;
    const length = a.distanceTo(b);
    const direction = sub(b, a);
    direction.normalize();
    // Rounded segments carry inertia through their full length. Using spheres
    // also gives the scene adapter native sphere/triangle edge and face contact.
    const inset = Math.min(length * 0.45, r * 0.7);
    const first = a.addScaledVector(inset, direction),
      last = b.addScaledVector(-inset, direction);
    const n =
      length < 1.6 * r ? 1 : Math.min(5, Math.max(2, Math.ceil(first.distanceTo(last) / (1.7 * r)) + 1));
    for (let i = 0; i < n; i++) {
      const shape = new Sphere(r);
      body.addShape(shape, sub(along(first, last, n === 1 ? 0.5 : i / (n - 1)), middle));
      this.shapeParts.set(shape.id, i === n - 1 ? endLabel : label);
    }
    this.world.addBody(body);
    this.parts.push(body);
    return body;
  }

  private joint(
    parent: Body,
    child: Body,
    pivot: Vec3,
    tip: Vec3,
    role: Role,
    side: number,
    limit: number,
    effort: number,
    upper?: Vec3,
  ): void {
    const direction = sub(tip, pivot);
    direction.normalize();
    const p = parent.pointToLocalFrame(pivot),
      c = child.pointToLocalFrame(pivot);
    let axis = direction.clone(),
      bend = 0,
      hinge: HingeConstraint | null = null;
    if (upper) {
      const incoming = sub(pivot, upper);
      incoming.normalize();
      axis = incoming.cross(direction);
      bend = Math.acos(clamp(incoming.dot(direction), -1, 1));
      if (axis.normalize() < 0.08) {
        axis.copy(this.across);
        if (role === 'elbow') axis.negate(axis);
      }
      hinge = new HingeConstraint(parent, child, {
        pivotA: p,
        pivotB: c,
        axisA: axis,
        axisB: axis,
        collideConnected: false,
      });
      hinge.enableMotor();
      this.world.addConstraint(hinge);
    } else {
      this.world.addConstraint(
        new ConeTwistConstraint(parent, child, {
          pivotA: p,
          pivotB: c,
          axisA: axis,
          axisB: axis,
          angle: limit,
          twistAngle: Math.min(1.35, limit),
          collideConnected: false,
        }),
      );
    }
    this.motors.push({ parent, child, role, side, direction, hinge, axis, bend, effort });
  }

  begin(
    pose: Float64Array,
    root: Point3,
    spin: Point3,
    kind: FallDirection,
    fallX: number,
    fallZ: number,
    travel?: Point3,
  ): void {
    for (const c of [...this.world.constraints]) this.world.removeConstraint(c);
    for (const b of this.parts) this.world.removeBody(b);
    this.parts.length = this.motors.length = this.marks.length = 0;
    this.shapeParts.clear();
    this.behavior.reset();
    this.contactTimes.fill(-1);
    this.pressure.fill(0);
    this.contactOrder.length = 0;
    this.age = this.speed = this.loadedTime = this.supportWeight = 0;
    this.flying = false;
    this.lastHostVy = travel?.y ?? 0;
    this.root.copy(vec(root));
    const m = Array.from({ length: 15 }, (_, i) => new Vec3(pose[3 * i], pose[3 * i + 1], pose[3 * i + 2]));
    const hip = along(m[8], m[11], 0.5),
      shoulder = along(m[2], m[5], 0.5),
      waist = along(hip, shoulder, 0.43);
    this.across.copy(sub(m[11], m[8]));
    this.across.normalize();
    this.anterior.copy(sub(m[14], hip));
    this.anterior.normalize();
    this.anterior.cross(this.across, this.top);
    this.top.normalize();
    this.across.cross(this.top, this.anterior);
    this.fall.set(fallX, 0, fallZ);
    if (this.fall.normalize() < 0.001) {
      this.fall.copy(this.anterior);
      this.fall.y = 0;
      this.fall.normalize();
    }
    this.fall.cross(UP, this.lateral);
    this.lead = sub(m[2], m[5]).dot(this.fall) >= 0 ? 1 : -1;
    this.stature =
      hip.distanceTo(shoulder) + shoulder.distanceTo(m[1]) + m[8].distanceTo(m[9]) + m[9].distanceTo(m[10]);
    this.scale = clamp(this.stature / 2.23, 0.55, 1.75);
    const s = this.scale;
    this.radii.set(
      [
        0.21, 0.32, 0.14, 0.1, 0.13, 0.14, 0.1, 0.13, 0.15, 0.12, 0.09, 0.15, 0.12, 0.09, 0.1, 0.24, 0.105,
        0.105, 0.145, 0.145,
      ].map((r) => r * s),
    );
    this.pelvis = this.part(m[8], m[11], 12, 0.225 * s, 0);
    const belly = this.part(hip, waist, 6, 0.178 * s, 0);
    this.chest = this.part(m[2], m[5], 15, 0.229 * s, 15);
    const neck = along(shoulder, m[1], 0.26),
      head = this.part(neck, m[1].addScaledVector(0.1 * s, this.top), 5, 0.3 * s, 1);
    this.joint(this.pelvis, belly, hip, waist, 'spine', 0, 0.52, 54);
    this.joint(belly, this.chest, waist, shoulder, 'spine', 0, 0.72, 65);
    this.joint(this.chest, head, neck, m[1], 'neck', 0, 0.9, 20);
    const mark = (i: number, body: Body, world: Vec3) => {
      this.marks[i] = { body, offset: body.pointToLocalFrame(world) };
    };
    mark(0, this.pelvis, m[0]);
    mark(1, head, m[1]);
    mark(14, this.pelvis, m[14]);
    mark(15, this.chest, shoulder);
    for (const side of [1, -1]) {
      const i = side === 1 ? 2 : 5,
        k = side === 1 ? 8 : 11;
      const arm = this.part(m[i], m[i + 1], 2.25, 0.105 * s, i, i + 1);
      const wrist = along(m[i + 1], m[i + 2], 0.77),
        fore = this.part(m[i + 1], wrist, 1.55, 0.09 * s, side === 1 ? 16 : 17, i + 1);
      const hand = this.part(wrist, m[i + 2], 0.75, 0.108 * s, i + 2);
      this.handReach[side === 1 ? 0 : 1] = m[i].distanceTo(m[i + 1]) + m[i + 1].distanceTo(m[i + 2]);
      this.joint(this.chest, arm, m[i], m[i + 1], 'arm', side, 2.48, 42);
      this.joint(arm, fore, m[i + 1], wrist, 'elbow', side, 0, 18, m[i]);
      this.joint(fore, hand, wrist, m[i + 2], 'hand', side, 0.77, 4);
      mark(i, this.chest, m[i]);
      mark(i + 1, fore, m[i + 1]);
      mark(i + 2, hand, m[i + 2]);
      mark(side === 1 ? 16 : 17, fore, fore.position);
      const ankle = m[k + 2].addScaledVector(0.107 * s, this.top);
      const thigh = this.part(m[k], m[k + 1], 7, 0.144 * s, side === 1 ? 18 : 19, k + 1);
      const shin = this.part(m[k + 1], ankle, 3.3, 0.104 * s, k + 1);
      const sole = ankle.addScaledVector(0.025 * s, this.top);
      const foot = this.part(
        sole.addScaledVector(-0.135 * s, this.anterior),
        sole.addScaledVector(0.175 * s, this.anterior),
        1.1,
        0.103 * s,
        k + 2,
      );
      this.joint(this.pelvis, thigh, m[k], m[k + 1], 'leg', side, 1.66, 76);
      this.joint(thigh, shin, m[k + 1], ankle, 'knee', side, 0, 42, m[k]);
      this.joint(shin, foot, ankle, sole.addScaledVector(0.18 * s, this.anterior), 'foot', side, 0.7, 11);
      mark(k, this.pelvis, m[k]);
      mark(k + 1, shin, m[k + 1]);
      mark(k + 2, foot, m[k + 2]);
      mark(side === 1 ? 18 : 19, thigh, thigh.position);
    }
    // Skin and sockets overlap around the shoulder and hip in a deep manual.
    // Exclude pairs already touching in the captured pose and direct joint
    // neighbours. Separated hands, knees, head and torso can collide in flight.
    for (let i = 0; i < this.parts.length; i++)
      for (let j = i + 1; j < this.parts.length; j++) {
        const a = this.parts[i],
          b = this.parts[j];
        if (
          this.motors.some((m) => m.parent === a && m.child === b) ||
          a.shapeOffsets.some((p, k) =>
            b.shapeOffsets.some(
              (q, l) =>
                a.position.vadd(p).distanceTo(b.position.vadd(q)) <
                (a.shapes[k] as Sphere).radius + (b.shapes[l] as Sphere).radius,
            ),
          )
        ) {
          a.collisionFilterMask &= ~b.collisionFilterGroup;
          b.collisionFilterMask &= ~a.collisionFilterGroup;
        }
      }
    this.totalMass = this.parts.reduce((sum, b) => sum + b.mass, 0);
    this.measure();
    for (const b of this.parts) if (travel) b.velocity.set(travel.x, 0, travel.z);
    this.addSpin(spin);
    this.feetUnderBody = this.sense.upright > 0.38 && Math.hypot(spin.x, spin.y, spin.z) < 7;
    this.sense.footLoad =
      this.sense.bodyLoad =
      this.sense.upperLoad =
      this.sense.outsideSupport =
      this.sense.turning =
        0;
    this.sense.timeToHit = kind === 'air' ? 1 : 0;
    this.floorY = root.y;
    this.writePoints();
    // On a neutral release both soles have just lost board support. Transfer
    // weight down into them; their individual friction supplies the trip.
    if (kind === 'air' && Math.hypot(spin.x, spin.y, spin.z) < 1.8 && Math.abs(travel?.y ?? 0) < 0.5)
      for (const b of this.parts) {
        const feet = b === this.marks[10].body || b === this.marks[13].body;
        const shins = b === this.marks[9].body || b === this.marks[12].body;
        b.velocity.y -= (feet ? 1.95 : shins ? 1.25 : 0.45) * this.scale;
      }
  }

  addSpin(spin: Point3): void {
    this.axis.set(spin.x, spin.y, spin.z);
    for (const b of this.parts) {
      b.angularVelocity.vadd(this.axis, b.angularVelocity);
      b.position.vsub(this.center, this.a);
      this.axis.cross(this.a, this.b);
      b.velocity.vadd(this.b, b.velocity);
    }
  }

  inheritMotion(relative: Float64Array): void {
    for (const m of this.motors) {
      const id = this.marks.findIndex((p) => p.body === m.child);
      if (id < 0 || id >= 14) continue;
      const j = id * 3;
      m.child.velocity.set(this.velocity.x + relative[j], relative[j + 1], this.velocity.z + relative[j + 2]);
    }
  }

  strike(normal: Point3, impulse: Point3, feetLanding = false): void {
    // Normal contact impulses belong to the solver. Gameplay can also deliver
    // an impulse before a collision pair exists (a kick, launch or wall hit).
    if (normal.y > 0.45) {
      if (feetLanding) for (const b of this.parts) b.velocity.y = Math.min(b.velocity.y, -4.4 * this.scale);
      return;
    }
    let lowest = Infinity,
      body = this.pelvis;
    this.axis.set(normal.x, normal.y, normal.z);
    for (const b of this.parts) {
      const d = b.position.dot(this.axis);
      if (d < lowest) {
        lowest = d;
        body = b;
      }
    }
    this.a.set(impulse.x, impulse.y, impulse.z);
    const magnitude = this.a.length();
    if (magnitude < 0.001) return;
    this.a.scale(Math.min(1, 6 / magnitude) * body.mass, this.a);
    body.applyImpulse(this.a);
  }

  basis(out: Float64Array): void {
    for (const [i, v] of [this.across, this.top, this.anterior].entries()) {
      this.pelvis.quaternion.vmult(v, this.a);
      out[3 * i] = this.a.x;
      out[3 * i + 1] = this.a.y;
      out[3 * i + 2] = this.a.z;
    }
  }

  private measure(): void {
    this.center.setZero();
    this.velocity.setZero();
    for (const b of this.parts) {
      const w = b.mass / this.totalMass;
      this.center.addScaledVector(w, b.position, this.center);
      this.velocity.addScaledVector(w, b.velocity, this.velocity);
    }
    this.sense.turning = (this.chest.angularVelocity.length() + this.pelvis.angularVelocity.length()) * 0.5;
    this.speed = this.velocity.length();
    this.sense.floorSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    this.chest.quaternion.vmult(this.top, this.a);
    this.sense.upright = this.a.y;
  }

  private predictHands(): void {
    this.impactTime = Infinity;
    for (let h = 0; h < 2; h++) {
      const i = h === 0 ? 2 : 5,
        hit = this.catches[h];
      hit.reset();
      const mark = this.marks[i];
      mark.body.pointToWorldFrame(mark.offset, this.a);
      mark.body.getVelocityAtWorldPoint(this.a, this.b);
      // Reach from this shoulder into its impending path. The actual finite
      // face supplies the wrist target and normal, including a wall or rail.
      this.want.copy(this.b);
      this.want.y += this.flying ? this.lastHostVy : 0;
      this.want.addScaledVector(2.1, this.fall, this.want);
      this.want.y -= 5.8 * this.scale;
      const speed = this.want.normalize(),
        reach = this.handReach[h];
      this.a.addScaledVector(reach + speed * 0.16, this.want, this.current);
      if (this.world.raycastClosest(this.a, this.current, this.rayOptions, hit))
        this.impactTime = Math.min(this.impactTime, Math.max(0, hit.distance - reach) / Math.max(0.1, speed));
    }
  }

  private predictLanding(gravity: number): void {
    this.landingTime = Infinity;
    if (!this.flying) return;
    const h = 0.36;
    this.a.set(
      this.center.x + this.velocity.x * h,
      this.center.y + 0.25,
      this.center.z + this.velocity.z * h,
    );
    this.b.copy(this.a);
    this.b.y -= 13;
    this.landingProbe.reset();
    if (
      !this.world.raycastClosest(this.a, this.b, this.rayOptions, this.landingProbe) ||
      this.landingProbe.hitNormalWorld.y < 0.35
    )
      return;
    const height = Math.max(0, this.center.y - this.landingProbe.hitPointWorld.y - 0.44 * this.stature);
    this.landingTime = (this.lastHostVy + Math.sqrt(this.lastHostVy ** 2 + 2 * gravity * height)) / gravity;
  }

  private orientInFlight(): void {
    if (
      !this.flying ||
      !this.feetUnderBody ||
      this.landingTime > 1.3 ||
      this.age < 0.045 ||
      this.sense.bodyLoad > 0.04
    )
      return;
    // A bounded pelvis assist can right a released, still-upright skater.
    // If a violent throw has already inverted the trunk, the arm catch and
    // shoulder roll absorb the landing. No world orientation is assigned.
    const n = this.landingProbe.hitNormalWorld;
    this.want.set(n.x + this.fall.x * 0.12, n.y, n.z + this.fall.z * 0.12);
    this.want.normalize();
    this.steerTrunk(this.pelvis, 150);
    this.steerTrunk(this.chest, 175);
  }

  private steerTrunk(body: Body, limit: number): void {
    body.quaternion.vmult(this.top, this.current);
    this.current.cross(this.want, this.error);
    const sine = this.error.length();
    if (sine > 1e-5)
      this.error.scale(Math.atan2(sine, clamp(this.current.dot(this.want), -1, 1)) / sine, this.error);
    this.rate.copy(body.angularVelocity);
    this.rate.addScaledVector(-this.rate.dot(this.want), this.want, this.rate);
    this.error.scale(48, this.force);
    this.force.addScaledVector(-9.0, this.rate, this.force);
    const effort = this.force.length();
    if (effort < 0.001) return;
    this.force.scale((Math.min(limit * this.scale, effort * 9) / effort) * this.activity, this.force);
    body.torque.vadd(this.force, body.torque);
  }

  private supportError(): number {
    const x = this.center.x + this.velocity.x * 0.14,
      z = this.center.z + this.velocity.z * 0.14;
    const right = this.footWeights[0] > 0.005,
      left = this.footWeights[1] > 0.005;
    if (!right && !left) return Math.hypot(x - this.support.x, z - this.support.z) / this.stature;
    const a = this.footSupport[right ? 0 : 1],
      b = this.footSupport[left ? 1 : 0];
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    return Math.max(0, Math.hypot(x - a.x - t * dx, z - a.z - t * dz) - 0.12 * this.scale) / this.stature;
  }

  private drive(m: Motor, h: number): void {
    const b = this.behavior,
      loaded = b.state === 'roll' || b.state === 'rest',
      lead = m.side === this.lead;
    const parent = m.parent,
      child = m.child;
    const gain = clamp(this.activity, 0, 2);
    if (m.hinge) {
      // Signed flexion around the captured anatomical hinge. A fast passive
      // stop at either end also works when active muscle effort is disabled.
      parent.quaternion.conjugate(this.q).mult(child.quaternion, this.relative);
      const r = this.relative;
      const twist = 2 * Math.atan2(m.axis.x * r.x + m.axis.y * r.y + m.axis.z * r.z, r.w);
      const angle = m.bend + Math.atan2(Math.sin(twist), Math.cos(twist));
      const knee = m.role === 'knee',
        maximum = knee ? 2.51 : 2.58;
      const flex = knee
        ? 0.28 + b.tuck * 0.96 + b.step * (lead ? 0.72 : 0.18) - b.extend * 0.38
        : 0.5 + b.guard * 0.9 + b.tuck * 0.55 - b.brace * (lead ? 0.62 : 0.3);
      const limit = angle < -0.025 || angle > maximum;
      const target = limit ? clamp(angle, 0, maximum) : flex;
      m.hinge.setMotorSpeed(clamp((angle - target) * (limit ? 23 : 9), -12, 12));
      // The GS equation bounds accumulated impulse in this substep.
      // Convert the muscle's Nm budget to angular impulse (Nm·s).
      m.hinge.setMotorMaxForce(h * m.effort * (limit ? 3.4 : (loaded ? 0.13 : 0.6) * gain));
      return;
    }
    parent.quaternion.vmult(m.direction, this.want);
    child.quaternion.vmult(m.direction, this.current);
    let weight = 0.55,
      frequency = 7;
    if (m.role === 'arm') {
      const hand = m.side === 1 ? 0 : 1,
        hit = this.catches[hand];
      const palm = this.pressure[m.side === 1 ? 4 : 7];
      const reach = b.brace * (lead ? 1 : 0.78) * (1 - palm * 0.8),
        protect = b.guard;
      this.want.scale(1 - 0.8 * Math.max(reach, protect), this.want);
      this.want.addScaledVector(reach * 0.93, this.fall, this.want);
      this.want.addScaledVector(-reach * 0.89 + protect * 0.38, UP, this.want);
      this.want.addScaledVector(m.side * (b.step * 0.38 + reach * 0.12), this.lateral, this.want);
      if (hit.hasHit && reach > 0.015) {
        const shoulder = this.marks[m.side === 1 ? 2 : 5];
        shoulder.body.pointToWorldFrame(shoulder.offset, this.a);
        hit.hitPointWorld.vsub(this.a, this.b);
        this.b.addScaledVector(0.095 * this.scale, hit.hitNormalWorld, this.b);
        this.b.normalize();
        this.want.lerp(this.b, reach, this.want);
      }
      weight = (loaded ? 0.18 : 0.94) * (1 - 0.72 * palm);
      frequency = 12;
    } else if (m.role === 'leg') {
      this.want.addScaledVector(b.step * (lead ? 0.8 : -0.32) - b.tuck * 0.23, this.fall, this.want);
      this.want.scale(1 - b.extend * 0.64, this.want);
      this.want.y -= b.step * 0.32 + b.extend * 0.95;
      weight = loaded ? 0.13 : 0.7;
    } else if (m.role === 'spine' || m.role === 'neck') {
      this.want.addScaledVector((m.role === 'neck' ? 0.44 : 0.26) * b.guard, this.fall, this.want);
      weight = loaded ? 0.25 : 0.85;
      frequency = m.role === 'neck' ? 10 : 8;
    } else weight = loaded ? 0.12 : 0.4;
    this.want.normalize();
    this.current.cross(this.want, this.error);
    const sine = this.error.length();
    if (sine > 1e-6)
      this.error.scale(Math.atan2(sine, clamp(this.current.dot(this.want), -1, 1)) / sine, this.error);
    child.angularVelocity.vsub(parent.angularVelocity, this.rate);
    this.error.scale(frequency * frequency * weight * gain, this.force);
    this.force.addScaledVector(-frequency * (0.32 + weight * gain), this.rate, this.force);
    const strength = this.force.length();
    if (strength < 0.0001) return;
    this.force.scale(1 / strength, this.axis);
    parent.invInertiaWorld.vmult(this.axis, this.a);
    child.invInertiaWorld.vmult(this.axis, this.b);
    const inertia = 1 / Math.max(0.0001, this.axis.dot(this.a) + this.axis.dot(this.b));
    this.axis.scale(Math.min(m.effort * (0.12 + gain * weight), strength * inertia), this.force);
    child.torque.vadd(this.force, child.torque);
    parent.torque.vsub(this.force, parent.torque);
  }

  private contacts(dt: number): void {
    let foot = 0,
      body = 0,
      upper = 0;
    this.footWeights.fill(0);
    for (const v of this.footSupport) v.setZero();
    this.supportWeight = 0;
    this.support.setZero();
    for (const eq of this.world.contacts) {
      const terrainA = eq.bi.collisionFilterGroup === BAIL_SCENERY,
        terrainB = eq.bj.collisionFilterGroup === BAIL_SCENERY;
      if (terrainA === terrainB || !eq.enabled || eq.multiplier < 0.15) continue;
      const rider = terrainA ? eq.bj : eq.bi;
      // The narrow phase can reverse the shape pair for sphere/box contacts.
      const id = this.shapeParts.get(eq.si.id) ?? this.shapeParts.get(eq.sj.id);
      if (id === undefined) continue;
      const ny = (terrainA ? 1 : -1) * eq.ni.y;
      const weight = clamp(eq.multiplier / (this.totalMass * 13.6), 0, 2);
      this.pressure[id] = Math.max(this.pressure[id], clamp(weight * 3, 0, 1));
      if (this.contactTimes[id] < 0) {
        this.contactTimes[id] = this.age;
        this.contactOrder.push(id);
      }
      if (ny < 0.35) continue;
      rider.position.vadd(terrainA ? eq.rj : eq.ri, this.a);
      this.support.addScaledVector(weight, this.a, this.support);
      this.supportWeight += weight;
      if (id === 10 || id === 13) {
        const i = id === 10 ? 0 : 1;
        foot += weight;
        this.footWeights[i] += weight;
        this.footSupport[i].addScaledVector(weight, this.a, this.footSupport[i]);
      } else {
        body += weight;
        if (id !== 9 && id !== 12 && id !== 18 && id !== 19) upper += weight;
      }
    }
    if (this.supportWeight > 0.002) {
      this.support.scale(1 / this.supportWeight, this.support);
      this.floorY = this.support.y;
    }
    for (let i = 0; i < 2; i++)
      if (this.footWeights[i] > 0.00001)
        this.footSupport[i].scale(1 / this.footWeights[i], this.footSupport[i]);
    const k = 1 - Math.exp(-dt * 36);
    this.sense.footLoad += (foot - this.sense.footLoad) * k;
    this.sense.bodyLoad += (body - this.sense.bodyLoad) * k;
    this.sense.upperLoad += (upper - this.sense.upperLoad) * k;
    this.loadedTime = body > 0.015 ? this.loadedTime + dt : Math.max(0, this.loadedTime - dt * 0.4);
  }

  private writePoints(): void {
    this.boundsMin.set(Infinity, Infinity, Infinity);
    this.boundsMax.set(-Infinity, -Infinity, -Infinity);
    for (const b of this.parts) {
      if (b.aabbNeedsUpdate) b.updateAABB();
      const lo = b.aabb.lowerBound,
        hi = b.aabb.upperBound;
      this.boundsMin.set(
        Math.min(this.boundsMin.x, lo.x),
        Math.min(this.boundsMin.y, lo.y),
        Math.min(this.boundsMin.z, lo.z),
      );
      this.boundsMax.set(
        Math.max(this.boundsMax.x, hi.x),
        Math.max(this.boundsMax.y, hi.y),
        Math.max(this.boundsMax.z, hi.z),
      );
    }
    for (let i = 0; i < this.marks.length; i++) {
      const m = this.marks[i];
      m.body.pointToWorldFrame(m.offset, this.a);
      this.points[3 * i] = this.a.x;
      this.points[3 * i + 1] = this.a.y;
      this.points[3 * i + 2] = this.a.z;
    }
  }

  step(
    dt: number,
    root: Point3,
    grounded: boolean,
    timeToFloor: number,
    airGravity = SKATER_FLIGHT_GRAVITY,
  ): void {
    if (dt <= 0) return;
    dt = Math.min(dt, 1 / 15);
    const steps = Math.max(1, Math.ceil(dt * 120 - 1e-8)),
      h = dt / steps;
    const dx = root.x - this.root.x,
      dy = root.y - this.root.y,
      dz = root.z - this.root.z;
    this.previousCenter.copy(this.center);
    // Scripted flight and moving platforms use the host's vertical trajectory.
    // Remove uniform acceleration in that frame. Relative velocities and all
    // angular momentum survive the transition back to supported dynamics.
    if (!grounded) {
      const shift = dy - this.velocity.y * dt;
      for (const b of this.parts) {
        b.position.y += shift;
        b.aabbNeedsUpdate = true;
      }
      this.lastHostVy = dy / dt;
    } else if (this.flying) {
      const landing = clamp(this.lastHostVy, -14, 0) - this.velocity.y;
      for (const b of this.parts) b.velocity.y += landing;
    } else if (Math.abs(dy) > 0.001) {
      for (const b of this.parts) {
        b.position.y += dy;
        b.aabbNeedsUpdate = true;
      }
    }
    this.flying = !grounded;
    this.world.gravity.y = grounded ? -this.gravity : 0;
    this.world.frictionGravity ??= new Vec3(0, -13.6, 0);
    this.predictHands();
    this.predictLanding(airGravity);
    for (let j = 0; j < steps; j++) {
      this.age += h;
      const s = this.sense;
      s.age = this.age;
      s.supported = this.supportWeight > 0.005;
      s.height = (this.center.y - this.floorY) / this.stature;
      s.speed = this.speed;
      const low = Math.min(this.points[31], this.points[40], this.points[13], this.points[22]);
      s.timeToHit = grounded
        ? Math.sqrt((2 * Math.max(0, low - this.floorY)) / this.gravity)
        : timeToFloor >= 0
          ? timeToFloor
          : 2;
      s.timeToHit = Math.min(s.timeToHit, this.impactTime, this.landingTime);
      if (s.supported) s.outsideSupport = this.supportError();
      else
        s.outsideSupport = grounded
          ? (Math.hypot(this.velocity.x, this.velocity.z) * 0.13) / this.stature
          : 0;
      this.behavior.evaluate(s, h);
      const settling = bailDrag(s.bodyLoad, s.floorSpeed);
      for (const b of this.parts) b.angularDamping = settling;
      for (const m of this.motors) this.drive(m, h);
      this.orientInFlight();
      for (let i = 0; i < this.pressure.length; i++) this.pressure[i] *= Math.exp(-h * 12);
      this.world.step(h);
      this.measure();
      this.contacts(h);
    }
    // Position follows the game's collision-authorized travel (walls, ledges,
    // movers). In a supported tumble the game consumes this body's measured
    // horizontal velocity for its next sweep. The two solvers share momentum.
    const cx = dx - (this.center.x - this.previousCenter.x),
      cz = dz - (this.center.z - this.previousCenter.z);
    for (const b of this.parts) {
      b.position.x += cx;
      b.position.z += cz;
      b.aabbNeedsUpdate = true;
    }
    this.center.x += cx;
    this.center.z += cz;
    this.root.set(root.x, root.y, root.z);
    this.writePoints();
  }
}

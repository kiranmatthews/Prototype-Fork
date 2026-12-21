import { Box3, Euler, MathUtils, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { characterElasticityAmplitudes, ELASTIC_LENGTH_CONTROLS } from '../animation/elasticity';
import { solveTwoBoneIk } from '../animation/ik';
import { throughKeys } from '../vertRunUp';
import { CharacterInteractionBounds } from './interactionBounds';
import type { Point3 } from './skaterRagdoll';

export interface CrateContact {
  kind: 'trip' | 'wall' | 'head';
  box: Box3;
  nx: number;
  nz: number;
}

type Joints = readonly (Object3D | null)[];
const { clamp, lerp, smoothstep } = MathUtils;
const spring = characterElasticityAmplitudes('skate-crate');

// The last key lies *past* release. A glove, a heel and the trunk are still
// travelling when the solver takes them, each with its own speed and turn.
const TRIP = [0, .17, .45, .68, .79, 1, 1.23];
const SPLAT = [0, .21, .36, .64, 1, 1.28];

/** From the last stride or rolling pose to the first free moment of a fall.
 * The choreography faces the actual surface, including on a reverse approach.
 * Distances are from that face and the floor, angles in the rider's own axes. */
export class CrateImpact {
  private readonly normal: Vector3;
  private readonly plane: number;
  private readonly facing: Quaternion;
  private readonly start = new Quaternion();
  private readonly hips = new Vector3();
  private readonly target = new Vector3();
  private readonly turn = new Quaternion();
  private readonly angles = new Euler();
  private readonly entryLengths: Readonly<Record<string, number>>;
  private readonly lead: number;
  private readonly scale: number;
  private readonly power: number;
  private readonly duration: number;
  private readonly hands: { side: number; arm: number; entry: Vector3; from: Quaternion; palm: Quaternion }[] = [];
  private readonly skin = new CharacterInteractionBounds();
  private readonly headBox = new Box3();
  private readonly free = new Vector3();
  private readonly pole = new Vector3();
  private readonly glove = new Quaternion();
  private readonly previous = Array.from({ length: 16 }, () => new Matrix4());
  private elapsed = 0;
  private t = 0;
  private entryGap?: number;

  constructor(
    readonly contact: CrateContact,
    joints: Joints,
    rider: Object3D,
    drawnRoot: Vector3,
    lengths: Readonly<Record<string, number>>,
    speed: number,
    private readonly airborne: boolean,
  ) {
    const { nx, nz, kind, box } = contact;
    this.normal = new Vector3(nx, 0, nz);
    this.plane = this.normal.dot(nx > 0 || nz > 0 ? box.max : box.min);
    this.facing = new Quaternion().setFromAxisAngle(Object3D.DEFAULT_UP, Math.atan2(-nx, -nz));
    rider.getWorldQuaternion(this.start);
    joints[8]!.getWorldPosition(this.hips).lerp(joints[11]!.getWorldPosition(this.target), .5).sub(drawnRoot);
    this.entryLengths = { ...lengths };
    const ankle = joints[10]!.getWorldPosition(new Vector3());
    const knee = joints[9]!.getWorldPosition(new Vector3());
    this.scale = clamp((ankle.distanceTo(knee) + joints[8]!.getWorldPosition(this.target).distanceTo(knee)) / .94, .72, 1.4);
    this.lead = joints[13]!.getWorldPosition(this.target).sub(ankle).dot(this.normal) >= 0 ? 1 : -1;
    this.power = smoothstep(speed, 5, 22);
    this.duration = (airborne ? 20 : kind === 'trip' ? 24 : kind === 'head' ? 20 : 21) / 60 -
      Math.round(this.power * (airborne ? 1 : 3)) / 60;
    if (kind === 'trip' || kind === 'wall' && box.min.y < drawnRoot.y + .5) {
      for (const side of [1, -1]) {
        const arm = side === 1 ? 2 : 5;
        const wrist = joints[arm + 2]!;
        const mount = wrist.getObjectByName('hand-rest-orientation-' + (side > 0 ? 'right' : 'left'));
        const entry = wrist.getWorldPosition(new Vector3()).sub(drawnRoot);
        // The glove's -Z faces the surface and -Y points down the fingers.
        const palm = this.facing.clone().multiply(this.turn.setFromEuler(
          this.angles.set(kind === 'trip' ? -Math.PI / 2 : -Math.PI, 0, -side * .23)));
        if (mount) palm.multiply(this.turn.copy(mount.quaternion).invert());
        this.hands.push({ side, arm, entry, from: wrist.getWorldQuaternion(new Quaternion()), palm });
      }
    }
  }

  get released(): boolean { return this.t >= 1; }
  get home(): number { return smoothstep(this.t, 0, .72); }

  step(dt: number): void {
    this.elapsed += dt;
    this.t = Math.min(1, this.elapsed / this.duration + 1e-9);
  }

  lengths(out: Record<string, number>): void {
    const t = this.t, trip = this.contact.kind === 'trip';
    const load = trip ? throughKeys(TRIP, [0, -.84, .85, .24, -.87, 0, 0], t)
      : throughKeys(SPLAT, [0, -.74, -1, .86, 0, 0], t);
    const reach = trip ? throughKeys(TRIP, [0, -.45, 1, .14, -.8, 0, 0], t)
      : throughKeys(SPLAT, [0, .38, -.76, .95, 0, 0], t);
    for (const [id, part] of ELASTIC_LENGTH_CONTROLS) {
      const entering = lerp(this.entryLengths[id] ?? 1, 1, smoothstep(t, 0, .42));
      out[id] = entering + spring[part] * (part === 1 || part === 2 ? reach : load);
    }
  }

  pose(joints: Joints, carriers: Joints, root: Vector3, hipTarget: Vector3, orientation: Quaternion): void {
    const { kind, box, nx, nz } = this.contact;
    const trip = kind === 'trip', head = kind === 'head';
    const t = this.t, energy = this.power, lead = this.lead, size = this.scale;
    const key = (...values: number[]) => throughKeys(trip ? TRIP : SPLAT, values, t);
    const gap = root.dot(this.normal) - this.plane;
    this.entryGap ??= gap;
    const initial = this.entryGap + this.hips.dot(this.normal);
    const across = (nx * this.hips.z - nz * this.hips.x) * (1 - this.home);
    let distance: number, height: number, pitch: number, roll: number, fold: number, chin: number;
    if (trip) {
      // Front truck jams. Load the knees, pitch over the axle, catch the
      // weight on the rim, then spring back off the bent arms.
      distance = key(initial, .56, .36, .32, .35, .61 + .09 * energy, .98 + .18 * energy);
      height = key(this.hips.y, .96 * size, 1.22 * size, box.max.y - root.y + .29 * size,
        box.max.y - root.y + .20 * size, 1.24 * size, .99 * size);
      pitch = key(0, .12, .48, .88, 1.02 + .08 * energy, .83, .71);
      roll = key(0, -.01, -.12, -.16, -.12, .04, .21);
      fold = key(.24, .39, .48, .44, .48, .33, .19);
      chin = key(0, .15, -.3, -.46, -.18, .08, .18);
    } else {
      // A running forehead stops before the heels do. Against a stack the
      // whole front side crumples first, then the shoulder peels away.
      distance = head ? key(initial, .59, .48, .61, .88, 1.13)
        : key(initial, .53, .47, .63, .93 + .11 * energy, 1.15 + .18 * energy);
      height = key(this.hips.y, .93 * size, .84 * size, (1.03 + .08 * energy) * size, 1.02 * size, .87 * size);
      pitch = head ? key(0, .04, -.1, -.6, -1.04, -1.28)
        : key(0, .03, .02, -.37, -.85 - .12 * energy, -1.13 - .16 * energy);
      roll = key(0, -.04, -.06, .06, .19, .28);
      fold = head ? key(.44, .36, .28, .06, .26, .32) : key(.22, .24, .31, .13, .19, .3);
      chin = head ? key(-.3, -.32, -.49, -.26, .22, .47) : key(0, .21, .24, -.34, -.15, .1);
      if (this.airborne) {
        // The palm arrests a rising ollie before the shoulder arrives.
        // Keep the jump's vertical motion while the knees tuck and kick.
        distance = key(initial, Math.max(.56, initial - .23), Math.max(.53, initial - .4),
          .79, 1.17 + .21 * energy, 1.47 + .38 * energy);
        height = lerp(this.hips.y, height, .82 * smoothstep(t, 0, .31));
      }
    }
    hipTarget.copy(root).addScaledVector(this.normal, distance - gap);
    hipTarget.x -= across * nz;
    hipTarget.z += across * nx;
    hipTarget.y += height;
    orientation.copy(this.start).slerp(this.facing, smoothstep(t, 0, .7))
      .multiply(this.turn.setFromEuler(this.angles.set(pitch, 0, lead * roll)));

    // Return the skating pivots to a frontal posture over the impact.
    // The chest twists against the hips and the chin trails the shoulders.
    const turn = (joint: Object3D | null, w: number, x: number, y = 0, z = 0) => {
      if (joint) joint.quaternion.slerp(this.turn.setFromEuler(this.angles.set(x, y, z)), w);
    };
    const torso = smoothstep(t, 0, head ? .39 : .53);
    const twist = lead * (trip ? key(.45, .42, .26, .08, .07, -.12, -.23) : key(.36, .27, .22, .12, -.1, -.23));
    turn(carriers[0], torso, 0, twist);
    turn(carriers[1], torso, .18 * fold);
    turn(carriers[2], torso, 0);
    turn(carriers[3], torso, 0);
    turn(joints[0], torso, .51 * fold, -.46 * twist);
    turn(joints[14], torso, .31 * fold, -.64 * twist);
    turn(joints[15], torso, .34 * chin, -.2 * twist);
    turn(joints[1], torso, .66 * chin, .3 * twist, -.38 * roll * lead);

    for (const side of [1, -1]) {
      const arm = side === 1 ? 2 : 5, leg = arm + 6, front = side === lead;
      const arms = smoothstep(t, 0, front ? .48 : .61), legs = smoothstep(t, 0, front ? .46 : .66);
      let swing: number, open: number, bend: number, stride: number, knee: number;
      if (trip) {
        swing = front ? key(-.2, -.69, -1.86, -2.07, -1.94, -1.81, -1.43)
          : key(-.15, .43, -.92, -2.06, -2.12, -1.6, -1.06);
        open = front ? key(.46, .62, .75, .37, .38, .73, .92) : key(.43, .53, .99, .78, .7, 1, 1.14);
        bend = front ? key(.65, .86, .61, .59, .98, .61, .45) : key(.6, .84, .92, .68, .83, .47, .23);
        stride = front ? key(-.49, -.86, -.52, -.31, -.29, -.44, -.52) : key(-.35, -.62, -.22, .12, .12, .02, -.19);
        knee = front ? key(.68, 1.26, 1.29, .96, .79, 1.05, 1.27) : key(.8, 1.22, 1.47, 1.29, 1.1, .98, .76);
      } else {
        swing = head ? (front ? key(-.77, -1.04, -1.3, -1.63, -.81, -.28) : key(.4, .63, .05, -1.12, -1.29, -.84))
          : (front ? key(-.19, -.65, -.85, -1.27, -.31, .36) : key(.1, .45, .34, -.44, -.66, -.12));
        open = front ? key(.45, .74, .79, 1.09, .74, .46) : key(.46, .7, .96, 1.25, 1, .71);
        bend = front ? key(.62, 1.18, 1.44, .79, .43, .56) : key(.65, .94, 1.23, 1.07, .66, .35);
        stride = head ? (front ? key(-.91, -1.1, -1.26, -1.1, -.58, -.39) : key(.48, .32, .06, -.42, -.74, -.86))
          : (front ? key(-.43, -.72, -.79, -.31, -.07, -.27) : key(-.31, -.42, -.61, -.41, -.52, -.67));
        knee = head ? (front ? key(.71, .92, .98, .59, .42, .63) : key(1.4, 1.56, 1.46, 1.36, 1.04, .78))
          : (front ? key(.72, 1.17, 1.41, 1.16, .82, .68) : key(.81, 1.18, 1.52, 1.37, 1.24, 1.03));
      }
      // At a raised panel the hands swing below its underside.
      if (kind === 'wall' && !this.hands.length) {
        swing *= .72;
        bend *= .82;
      }
      turn(joints[arm], arms, swing, side * .27, -side * open);
      turn(joints[arm + 1], arms, -bend);
      turn(joints[arm + 2], arms, .12 - .32 * bend, 0, side * .16);
      turn(joints[leg], legs, stride, -side * .28, -side * (front ? .24 : .31));
      turn(joints[leg + 1], legs, knee);
      turn(joints[leg + 2], legs, -.33 * knee, 0, side * .08);
    }
  }

  // Carry each wrist around the rim before taking weight. The hand nearer
  // the nose lands first. Let go before giving the arm to the solver.
  brace(joints: Joints, root: Vector3): void {
    if (!this.hands.length || this.t >= .97) return;
    const { skin, headBox } = this;
    const { nx, nz, box, kind } = this.contact;
    const trip = kind === 'trip', gap = root.dot(this.normal) - this.plane;
    const face = nx > 0 || nz > 0 ? box.max : box.min;
    // The final skull clearance translates the whole rig. Account for
    // that travel so even at peak compression the palms stay planted.
    const head = joints[1]!;
    const back = !trip && skin.measureRelative(head, null, headBox) && headBox.intersectsBox(box)
      ? Math.max(0, this.plane - this.normal.dot(face === box.max ? headBox.min : headBox.max)) : 0;
    for (const { side, arm, entry, from, palm } of this.hands) {
      const front = side === this.lead;
      const t = this.t - (front ? 0 : .05);
      const catchAt = trip ? .42 : front ? .29 : .37;
      const away = smoothstep(this.t, trip ? .76 : .46, .97);
      const weight = smoothstep(this.t, 0, front ? .205 : .31) * (1 - away);
      if (weight <= 0 && !this.airborne) continue;
      const initial = (this.entryGap ?? gap) + entry.dot(this.normal);
      const height = root.y + entry.y;
      const d = trip ? throughKeys([0, .14, .28, .42, .53],
        [initial, front ? Math.min(initial, .38) : lerp(initial, .38, .47), .125, -.12, -.12], t)
        : lerp(initial, .177, smoothstep(t, 0, catchAt));
      const y = trip ? throughKeys([0, .14, .26, .42, .53], [height, Math.max(height, box.max.y + .21),
        box.max.y + .33, box.max.y + (front ? .14 : .113), box.max.y + (front ? .14 : .113)], t)
        + .23 * smoothstep(this.t, .77, .933)
        : lerp(height, root.y + (front ? 1.64 : 1.51) * this.scale, smoothstep(t, 0, catchAt));
      const across = lerp(nz * entry.x - nx * entry.z, side * (front ? .39 : .44), smoothstep(t, 0, catchAt));
      this.target.copy(root).addScaledVector(this.normal, d - gap - back);
      this.target.x += across * nz;
      this.target.z -= across * nx;
      this.target.y = y;
      this.pole.copy(this.target).addScaledVector(this.normal, .48);
      this.pole.x += nz * side * .53;
      this.pole.z -= nx * side * .53;
      this.pole.y -= trip ? .02 : .39;
      const shoulder = joints[arm]!, elbow = joints[arm + 1]!, wrist = joints[arm + 2]!;
      if (away > 0) wrist.getWorldQuaternion(this.glove);
      else this.glove.copy(from);
      // Blend the path in space. Blending solved angles cuts the palm down
      // through the lid halfway between the bent and outstretched arm.
      this.target.lerp(wrist.getWorldPosition(this.free), away);
      this.pole.lerp(elbow.getWorldPosition(this.free), 1 - weight);
      this.glove.slerp(palm, weight);
      // Resolve the glove, not the wrist pivot. The contact patch depends
      // on authored hand size, finger spread and the roll of the wrist.
      const lid = trip && (t > .15 || initial < .24 && height > box.max.y + .24);
      const n = lid ? Object3D.DEFAULT_UP : this.normal;
      const press = smoothstep(t, catchAt - .13, catchAt) * (1 - smoothstep(this.t, trip ? .71 : .41, trip ? .8 : .58));
      for (let pass = 0; pass < 3; pass++) {
        solveTwoBoneIk({ root: shoulder, mid: elbow, end: wrist, target: this.target, pole: this.pole,
          accountForParentScale: true, chainOnly: true });
        elbow.getWorldQuaternion(this.turn).invert();
        wrist.quaternion.copy(this.turn.multiply(this.glove)).normalize();
        if (pass === 2) break;
        wrist.updateWorldMatrix(true, false);
        wrist.updateMatrixWorld(true);
        const gap = skin.sampledPlaneDistance(wrist, n, lid ? box.max : face) + back;
        const shift = clamp((lid ? .028 : .014) - gap, -.065 * press, .17);
        if (!Number.isFinite(gap) || Math.abs(shift) < .003) break;
        this.target.addScaledVector(n, shift);
      }
    }
  }

  // The solver bodies are centred between joints. Transform each centre
  // through the preceding frame of its own bone to get its linear velocity
  // including rotation about the joint. Slot 15 holds the pelvis.
  remember(joints: Joints): void {
    for (let i = 0; i < 16; i++) {
      const joint = i === 15 ? joints[8]!.parent : joints[i];
      if (joint) this.previous[i].copy(joint.matrixWorld);
    }
  }

  release(joints: Joints, dt: number, i: number, center: Point3, velocity: Point3, spin: Point3): void {
    const joint = i === 15 ? joints[8]!.parent : joints[i];
    if (!joint) return;
    const prior = this.previous[i];
    const at = this.target.copy(center);
    joint.worldToLocal(at).applyMatrix4(prior);
    at.subVectors(center, at).divideScalar(dt).clampLength(0, 14);
    velocity.x = at.x; velocity.y = at.y; velocity.z = at.z;
    const rotation = joint.getWorldQuaternion(this.turn);
    prior.decompose(this.free, this.glove, this.pole);
    rotation.multiply(this.glove.invert()).normalize();
    const angle = 2 * Math.acos(clamp(Math.abs(rotation.w), 0, 1));
    at.set(rotation.x, rotation.y, rotation.z).setLength(Math.min(18, angle / dt) * Math.sign(rotation.w));
    spin.x = at.x; spin.y = at.y; spin.z = at.z;
  }
}

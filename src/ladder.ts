import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Crate, CustomComponent, Pickup } from './level';
import { legacyContactReplay, legacyLadderReplay } from './boardRulesPolicy';
import { LadderTraverse } from './animation/ladderTraverse';
import { CONST } from './tuning';
import { BraidedRope, flexibleRopePoint, ropeLocalPoint, type FlexibleRopeState } from './ropeGeometry';
import { riggingFrame } from './riggingFrame';

export const LADDER = {
  length: 5.6, min: 2.4, max: 30, pitch: .7, clearance: .46, halfWidth: .64,
  climbSpeed: 1.4, mountTime: .32,
  crossSpeed: 2.35, spinTime: .48,
  swing: .18, maxSwing: .35, maxSpeed: 4,
} as const;

export const RIGGING = {
  width: 6.4, minWidth: 2.4, maxWidth: 12.8, cell: .8, swing: .085,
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
 * +Z. All cables follow one pendulum, so the rungs stay level. Every hold,
 * including the moving foot of the ladder, uses the same curve as the mesh. */
export class Ladder {
  readonly root = new THREE.Group();
  readonly anchor = new THREE.Vector3();
  readonly right = new THREE.Vector3();
  readonly out = new THREE.Vector3();
  readonly yaw: number;
  readonly len: number;
  readonly rope: boolean;
  readonly rigging: boolean;
  readonly halfWidth: number;
  readonly columns: number;
  readonly cellWidth: number;
  readonly pitch: number;
  readonly count: number;
  readonly line: FlexibleRopeState;
  private readonly amplitude: number;
  private readonly frequency: number;
  private readonly phase: number;
  private sampledAt = -Infinity;
  private readonly rungs: THREE.InstancedMesh;
  private readonly shrouds?: THREE.InstancedMesh;
  private readonly ropes: BraidedRope[] = [];
  private readonly offset = new THREE.Matrix4();
  private readonly point = new THREE.Vector3();

  readonly charges: Crate[] = [];
  private readonly cargo: {
    item: Pick<Pickup, 'mesh' | 'box'>; height: number; across: number; outward: number; size: THREE.Vector3;
  }[] = [];

  constructor(c: CustomComponent, private readonly cargoGroup?: number) {
    this.anchor.fromArray(c.p);
    this.yaw = THREE.MathUtils.degToRad(c.yaw ?? 0);
    this.out.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    this.right.set(this.out.z, 0, -this.out.x);
    this.len = c.len ?? LADDER.length;
    // Fit whole intervals from the floor to the lip. A short frame can
    // round down to three gaps, putting the high hand out of reach.
    this.count = Math.max(Math.round(this.len / LADDER.pitch), Math.ceil(this.len / .75));
    this.pitch = this.len / this.count;
    this.rigging = c.t === 'rigging';
    this.rope = c.t === 'ropeladder' || this.rigging;
    this.halfWidth = this.rigging ? (c.w ?? RIGGING.width) / 2 : LADDER.halfWidth;
    this.columns = this.rigging ? Math.round(2 * this.halfWidth / RIGGING.cell) : 1;
    this.cellWidth = 2 * this.halfWidth / this.columns;
    this.amplitude = this.rope ? c.amp ?? (this.rigging ? RIGGING.swing : LADDER.swing) : 0;
    this.frequency = c.speed || Math.sqrt(9.81 / this.len);
    this.phase = c.phase ?? 0;
    this.line = { anchor: this.anchor, anchorVel: new THREE.Vector3(), len: this.len, yaw: this.yaw, theta: 0, thetaV: 0 };

    this.root.name = this.rigging ? 'Ship rigging' : this.rope ? 'Hemp rope ladder' : 'Fixed ladder';
    this.root.position.copy(this.anchor);
    this.root.rotation.y = this.yaw;
    if (this.rigging) {
      const net = riggingFrame(this);
      this.rungs = net.rungs;
      this.shrouds = net.shrouds;
      this.ropes.push(net.cord);
      this.root.add(net.rungs, net.shrouds, net.spar);
      this.update(0);
      return;
    }
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    const steel = 0x26374b, enamel = 0xf69323, rim = 0xffd46a;
    const upright: number[][] = [];
    const rung: number[][] = [
      [0, 0, 0, 1.49, .106, .16, this.rope ? 0xac5127 : 0x829fad],
      [0, .045, 0, 1.48, .032, .164, this.rope ? 0xffbe68 : 0xe8faf6],
    ];
    for (const sign of [-1, 1]) {
      const x = sign * this.halfWidth;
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

  /** Lash explosives by their back face and route fruit just in front of
   * the ropes. Both stay on the same rungs as the net bows and swings. */
  bindRigging(crates: Crate[], pickups: Pickup[]): void {
    if (!this.rigging || this.cargoGroup === undefined) return;
    const lash = (item: Pick<Pickup, 'mesh' | 'box'>, depth: number, tolerance: number) => {
      const delta = this.point.subVectors(item.mesh.position, this.anchor);
      const across = delta.dot(this.right), outward = delta.dot(this.out), height = this.len + delta.y;
      if (Math.abs(outward - depth) > tolerance || Math.abs(across) > this.halfWidth ||
          height < 0 || height > this.len) return false;
      this.cargo.push({ item, height, across, outward, size: item.box.getSize(new THREE.Vector3()) });
      return true;
    };
    for (const crate of crates) {
      if (!(crate.tnt || crate.nitro) || crate.held || crate.drift || crate.concealed ||
          crate.groupIds?.[0] !== this.cargoGroup) continue;
      if (!lash(crate, (crate.box.max.y - crate.box.min.y) / 2, .08)) continue;
      crate.held = true;
      this.charges.push(crate);
    }
    for (const fruit of pickups) if (fruit.groupId === this.cargoGroup) lash(fruit, .4, .4);
    this.seatCargo();
  }

  seatCargo(): void {
    for (const { item, height, across, outward, size } of this.cargo) {
      const at = this.at(height, item.mesh.position, across).addScaledVector(this.out, outward);
      item.mesh.userData.baseY = at.y;
      item.box.setFromCenterAndSize(at, size);
    }
  }

  update(time: number): void {
    if (this.sampledAt === time || (!this.amplitude && this.sampledAt !== -Infinity)) return;
    this.sampledAt = time;
    const a = this.frequency * time + this.phase;
    this.line.theta = this.amplitude * Math.sin(a);
    this.line.thetaV = this.amplitude * this.frequency * Math.cos(a);
    const flex = this.len * this.amplitude * .075;
    this.line.bend = flex * Math.sin(2 * a - .7);
    this.line.bendV = flex * 2 * this.frequency * Math.cos(2 * a - .7);
    for (const cord of this.ropes) cord.update((d, out) => ropeLocalPoint(this.line, d, out));
    if (this.shrouds) {
      this.shrouds.computeBoundingBox();
      this.shrouds.computeBoundingSphere();
    }
    for (let i = 0; i < this.rungs.count; i++) {
      ropeLocalPoint(this.line, i * this.pitch, this.point);
      this.rungs.setMatrixAt(i, this.offset.identity().setPosition(this.point));
    }
    this.seatCargo();
    this.rungs.instanceMatrix.needsUpdate = true;
    this.rungs.computeBoundingSphere();
    this.rungs.computeBoundingBox();
  }

  /** Level owns the shared geometry and material cleanup. Release the instance buffers here. */
  dispose(): void {
    this.rungs.dispose();
    this.shrouds?.dispose();
  }

  /** Height is measured up from the feet at rest. Across is in metres from the centre, along local +X. */
  at(height: number, out: THREE.Vector3, across = 0): THREE.Vector3 {
    return flexibleRopePoint(this.line, THREE.MathUtils.clamp(this.len - height, 0, this.len), out)
      .addScaledVector(this.right, across);
  }

  feet(height: number, out: THREE.Vector3, across = 0): THREE.Vector3 {
    return this.at(height, out, across).addScaledVector(this.out, LADDER.clearance);
  }

  /** A lip directly behind the top bar cannot be hung from through the
   * rungs. Leave the edges beyond either post and side decks available. */
  coversLip(hang: THREE.Vector3, normal: THREE.Vector3, height: number): boolean {
    if (Math.abs(height - this.anchor.y) > .25 || normal.dot(this.out) < .75) return false;
    const delta = contactOffset.subVectors(hang, this.anchor);
    const depth = delta.dot(this.out);
    return depth > -.24 && depth < .65 && Math.abs(delta.dot(this.right)) < this.halfWidth + .12;
  }

  /** Up while jumping along this face means a higher hold. Keep the
   * lateral component, but don't walk through the rope while airborne.
   * The line controller will also remove depth input on a side course.
   * Do it before the hands release so their world positions agree. */
  guideJump(feet: THREE.Vector3, velocity: THREE.Vector3, dt: number, planar: boolean): void {
    this.at(feet.y - this.anchor.y + this.len, contactOffset).sub(feet);
    const depth = -contactOffset.dot(this.out);
    if (Math.abs(contactOffset.dot(this.right)) > this.halfWidth + .85 || depth < 0 || depth > 1.25) return;
    const normal = velocity.dot(this.out);
    const limit = Math.min(0, (LADDER.clearance - depth) / Math.max(dt, .001));
    if (planar || normal < limit) velocity.addScaledVector(this.out, planar ? -normal : limit - normal);
  }
}

type Support = (p: THREE.Vector3) => boolean;
const contactOffset = new THREE.Vector3();

function highestFoothold(ladder: Ladder): number {
  const pull = legacyContactReplay() ? 4 * ladder.len / Math.round(ladder.len / .4) : 2 * ladder.pitch;
  return ladder.len - pull;
}

function reachAcross(ladder: Ladder): number {
  return ladder.rigging ? ladder.halfWidth - .46 : 0;
}

/** Approach measured before the controller gives up its previous velocity.
 * A jump can carry the hands to a rung without a separate Up press. */
export interface LadderApproach {
  vx: number;
  vz: number;
  vy: number;
  board: boolean;
  planar: boolean;
  requested: boolean;
}

/** A grip can be approached from the floor, in a jump, or from the deck.
 * The last two rungs are for the hands. Over that distance lift the feet
 * up and over the edge; reversing Down retraces that very same path. */
export class LadderGrip {
  readonly legacy = legacyLadderReplay();
  readonly traverse = new LadderTraverse();
  entry: 'floor' | 'deck' | 'air' | 'save' = 'floor';
  catchSide: -1 | 1 = 1;
  catchSpeed = 0;
  catchGap = 0;
  catchFloor = -Infinity;
  approach = 0;
  caughtStride = 0;
  caughtAcross = 0;
  // Lateral miss, measured at the instant of contact. The holding
  // glove and the falling hips have different paths on a wide catch.
  catchEdge = 0;
  across = 0;
  crossIntent = 0;
  aim = 0;
  charge = 0;
  vaultAim = 0; // seconds left to use a through-net direction while releasing jump
  spin = 0;
  spinSide: -1 | 1 = 1;
  exitSide: -1 | 0 | 1 = 0;
  board = false;
  // A transfer between ladders can arrive with the board already slung.
  stowing = false;
  planar = false;
  private normalSpeed = 0;
  private spinAge = -1;
  readonly start: THREE.Vector3;
  // Playback starts after the level has loaded. Read the clock when the
  // rider catches the frame, keeping the current visible rails and rungs.
  private readonly oldClock = legacyContactReplay();
  landing: THREE.Vector3 | null = null;
  age = 0;
  direction: -1 | 0 | 1 = 0;
  private crossing: -1 | 0 | 1 = 0;
  leadingSide: -1 | 1 = 1;
  pull = 0;
  mount = 1;
  intent = 0;

  private constructor(readonly ladder: Ladder, public height: number, from: THREE.Vector3, readonly lastStep: number) {
    this.start = from.clone();
  }

  private findLanding(supported: Support, fromDeck = false): THREE.Vector3 | null {
    const { ladder } = this;
    // A deck behind the lip, or one to either side on a single-plane course.
    const top = ladder.feet(ladder.len, new THREE.Vector3(), this.across);
    let landing: THREE.Vector3 | null = null;
    let best = Infinity;
    for (const side of [0, -1, 1] as const) {
      if (side === 0 && this.planar) continue;
      // Side steps have to start within reach of the edge of a wide net.
      if (side !== 0 && reachAcross(ladder) - side * this.across > .22) continue;
      const axis = side === 0 ? ladder.out : ladder.right;
      const distance = side === 0 ? (this.board ? -1.52 : -1.3) : side * (this.board ? 1.6 : 1.35);
      const test = top.clone().addScaledVector(axis, distance);
      const cost = fromDeck ? test.distanceToSquared(this.start) : Math.abs(distance);
      if (cost >= best) continue;
      if (supported(test)) {
        this.exitSide = side;
        best = cost;
        landing = test;
        if (!fromDeck) break;
      }
    }
    // Keep the same planted pair on a reversal, even if another deck
    // has arrived while the player was climbing.
    if (landing && this.age === 0) this.leadingSide = this.exitSide < 0 ? -1 : 1;
    return landing;
  }

  static catch(ladder: Ladder, feet: THREE.Vector3, down: boolean, grounded: boolean, supported: Support | null,
      flight?: LadderApproach): LadderGrip | null {
    const depth = ladder.anchor.y - feet.y;
    const legacy = legacyLadderReplay();
    if (legacy && ladder.rigging) return null;
    // A falling player can still hook the lowest bar above their head.
    const gap = !legacy && !grounded ? 1.64 : .5;
    if (depth < -.2 || depth > ladder.len + gap) return null;
    // Cull distant ladders before any landing queries or contact allocations.
    const reach = 2.5 + Math.abs(ladder.line.theta * ladder.len) + Math.abs(ladder.line.bend ?? 0)
      + (ladder.rigging ? ladder.halfWidth : 0);
    if (Math.hypot(feet.x - ladder.anchor.x, feet.z - ladder.anchor.z) > reach) return null;
    const top = depth <= .2 && down;
    if (top) {
      if (!legacy && !grounded) return null;
    } else if (depth < (legacy || grounded ? .9 : .50) || (grounded && down)) return null;
    const last = highestFoothold(ladder);
    let height = top ? ladder.len : THREE.MathUtils.clamp(ladder.len - depth / Math.cos(ladder.line.theta), 0, last);
    const floor = !legacyContactReplay() && grounded && height < .08;
    if (floor) height = 0;

    // The airborne look-ahead can sample the frame several times per
    // tick. Only allocate the grip and its gait once a sample can catch.
    const delta = contactOffset;
    if (top) delta.subVectors(ladder.anchor, feet);
    else ladder.feet(height, delta).sub(feet);
    const lateral = -delta.dot(ladder.right);
    const normal = -delta.dot(ladder.out);
    const limit = reachAcross(ladder);
    const across = legacy && !top ? 0 : THREE.MathUtils.clamp(lateral, -limit, limit);
    const edge = lateral - across;
    const low = Math.max(0, delta.y);
    const approach = flight && !legacy ? flight.vx * ladder.right.x + flight.vz * ladder.right.z : 0;
    const speed = flight && !legacy ? flight.vx * ladder.out.x + flight.vz * ladder.out.z : 0;
    if (!top && legacy) {
      if (Math.abs(normal) >= .52 || Math.abs(lateral) >= .8) return null;
    } else if (!top) {
      // Only the climbing face has holds. A passing rider stays free
      // until an actual jump intersects the reachable part of the frame.
      const forward = normal + LADDER.clearance;
      if (forward < .025 || forward > (grounded ? .99 : 1.24)) return null;
      if (grounded) {
        if (flight && !flight.requested) return null;
        // Aim at the hanging line as the foot swings away. A nearby
        // moving stile is still in reach even at the edge of the lane.
        if (Math.abs(edge) > .84) {
          const anchorGap = (feet.x - ladder.anchor.x) * ladder.right.x + (feet.z - ladder.anchor.z) * ladder.right.z;
          if (!ladder.rope || Math.abs(edge) > 1.09 || Math.abs(anchorGap) > limit + .84) return null;
        }
      } else {
        if (Math.abs(edge) > 1.06 || Math.hypot(edge, Math.max(0, normal), low * .62) > 1.12) return null;
        // Leave room to get airborne from the foot of the ladder. Wait
        // for the nearer rung when the next few ticks will bring it into
        // both hands. At the outside edge a last glove can still save it.
        if (flight) {
          if (flight.vy > 0 && height < .42 && low < .05) return null;
          if (!flight.requested && (down || speed > 1.2 || (flight.vy < 0 && height < .24 && low < .06))) return null;
          if (low < .15 && flight.vy > -8 && (
            (Math.abs(edge) > .60 && edge * approach < -.6) ||
            (normal > .36 && speed < -1))) return null;
        }
      }
    }
    const grip = new LadderGrip(ladder, height, feet, last);
    grip.caughtStride = top ? ladder.count : grip.stride;
    grip.caughtAcross = grip.across = across;
    if (flight && !legacy) {
      grip.board = flight.board;
      grip.planar = flight.planar;
      grip.approach = approach;
      grip.normalSpeed = speed;
      grip.catchSpeed = flight.vy;
    }
    if (top) {
      grip.entry = 'deck';
      grip.landing = supported && grip.findLanding(supported, !legacy);
      return grip.landing && grip.landing.distanceTo(feet) < (legacy ? .87 : 1.06) ? grip : null;
    }
    if (floor) grip.mount = 0;
    if (!grounded && !legacy) {
      grip.catchGap = low;
      grip.catchEdge = edge;
      grip.entry = low > .24 || Math.abs(edge) > .71 || normal > .51 || grip.catchSpeed < -10 ? 'save' : 'air';
      grip.catchSide = grip.approachSide;
    }
    // Decide the leading foot only at contact. A predicted hold has
    // no supporting ground query and cannot commit to an exit.
    if (supported) grip.findLanding(supported);
    return grip;
  }

  get stride(): number { return this.height / this.ladder.pitch; }
  get continueStep(): number {
    return this.pull > 0 || this.mount < 1 ? (this.legacy ? this.direction : this.crossing) : 0;
  }
  get attacking(): boolean { return this.spin >= .16 && this.spin <= .78; }
  get airborneCatch(): boolean { return this.entry === 'air' || this.entry === 'save'; }

  /** Neutral-stick attacks turn with the incoming travel. The animated
   * lead glove can vary with character proportions and riding stance. */
  get approachSide(): -1 | 1 {
    if (!this.airborneCatch) return 1;
    return (Math.abs(this.catchEdge) > .12 ? this.catchEdge : -this.approach) > 0 ? -1 : 1;
  }

  beginSpin(side: number): boolean {
    if (this.legacy || this.spinAge >= 0 || this.pull > .22) return false;
    this.spinAge = 0;
    this.spinSide = side < 0 ? -1 : 1;
    return true;
  }

  step(dt: number, move: number, pos: THREE.Vector3, supported: Support, cross = 0): boolean {
    const { ladder } = this;
    this.age += dt;
    if (this.spinAge >= 0) {
      this.spinAge += dt;
      if (this.spinAge >= LADDER.spinTime) this.spinAge = -1;
      this.spin = Math.max(0, this.spinAge / LADDER.spinTime);
    }
    if (!this.legacy) {
      let gain = 1;
      if (this.airborneCatch) gain = this.entry === 'save'
        ? THREE.MathUtils.smoothstep(this.age, .23, .44) : THREE.MathUtils.smoothstep(this.age, .075, .22);
      if (this.spin > 0) gain *= 1 - THREE.MathUtils.smoothstep(this.spin, 0, .12) + THREE.MathUtils.smoothstep(this.spin, .85, 1);
      if (this.charge > 0) gain = 0;
      if (!ladder.rigging || this.pull > 0 || this.mount < 1) cross = 0;
      const factor = gain / Math.max(1, Math.hypot(cross, move));
      cross *= factor;
      move *= factor;
      if (cross) {
        const old = this.across;
        this.across = THREE.MathUtils.clamp(old + cross * LADDER.crossSpeed * dt, -reachAcross(ladder), reachAcross(ladder));
        if (old !== this.across) this.landing = null;
        else cross = 0;
      }
      this.crossIntent += (cross - this.crossIntent) * (1 - Math.exp(-15 * dt));
    }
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
    // The spin and a cancelled charge can pause a step. Keep the last
    // direction so a centred stick still sets both feet on solid ground.
    if (this.direction) this.crossing = this.direction;
    this.height = height;
    this.pull = Math.max(0, (height - this.lastStep) / (ladder.len - this.lastStep));
    ladder.feet(height, pos, this.across);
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
    if (this.board && !this.planar && this.mount < 1)
      pos.addScaledVector(ladder.out, .6 * (1 - THREE.MathUtils.smoothstep(this.mount, 0, 1)));
    // Return part of the incoming motion to the catch. The velocity
    // eases away as the planted glove takes the weight.
    const duration = this.oldClock ? .12 : this.entry === 'save' ? .34 : this.entry === 'air' ? .23 : .2;
    pos.lerp(this.start, 1 - THREE.MathUtils.smoothstep(this.age, 0, duration));
    if (!this.legacy && this.age < duration && this.entry !== 'deck') {
      const coast = this.age * (1 - this.age / duration) ** 3;
      pos.addScaledVector(ladder.right, THREE.MathUtils.clamp(this.approach, -7, 7) * coast);
      pos.addScaledVector(ladder.out, THREE.MathUtils.clamp(this.normalSpeed, -3, 2) * coast);
      if (this.airborneCatch) pos.y += THREE.MathUtils.clamp(this.catchSpeed, -6, 6) * coast;
    }
    this.traverse.step(this, dt);
    return height >= ladder.len || (speed < 0 && (this.oldClock ? height <= 0 : this.mount === 0));
  }
}

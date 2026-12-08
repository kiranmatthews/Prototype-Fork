import * as THREE from 'three';
import {CONST} from '../tuning';
import type {Level} from '../level';

/** Shopify re-plots the landing this often (s; its `KVe`)... */
const PLOT_EVERY = .06;
/** ...up to this far ahead (s), stepping the flight at BoneMan's own tick and
 * looking for the ground every so often along it (s; its `qG`). */
const HORIZON = 3, LOOK_EVERY = .04;
/** The board is lined up with its flight until this long before it lands
 * (s; its `aq`): a share of the flight path's pitch, at most 30 degrees... */
const LINE_UP = {late: .6, share: .6, most: THREE.MathUtils.degToRad(30), rate: 5};
/** ...and the landing surface takes over from the first 60% of the flight on. */
const TAKE_OVER = .6;
/** In the last of the air it turns flush with the landing at one steady rate,
 * done this long before touchdown (its `oq`)... */
const FLUSH_BEFORE = .06;
/** ...never faster than Shopify's 360 degrees a second. */
const FASTEST = Math.PI * 2;
/** The board's footprint the landing surface is read over (his metres:
 * across, along, and how far above the surface the rays start, and reach). */
const FOOTPRINT = {across: .19, along: .4, above: .56, reach: 1.04};
/** The ground looked for from this far over his feet (his metres). */
const FEET = .21;

const UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0);
const smooth = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

/** Shopify's line-up through a board air, for BoneMan.
 *
 * Shopify's skater plots where it will land as it flies: every 0.06 s it
 * steps its flight up to 3 s ahead and finds the surface it comes down on.
 * Off a kicker or a drop its board pitches with its flight, nose up while it
 * rises and down as it falls, a share of the flight path's angle, and from
 * 60% of the way it lines up with the surface it will land on; in the last
 * 0.6 s it turns flush with that surface at one steady rate, so its wheels
 * meet the ground together. BoneMan's engine stood him upright in every board
 * air off anything but vert, whatever he was coming down on.
 *
 * Here his landing is plotted the same way with his own gravity, and the
 * engine's own lie of the rig, its alignment to a surface, is pointed where
 * Shopify points its board, from the lie he took off with. At touchdown the
 * engine is handed the board flush with the ground and eases on from there.
 * Vert airs, the engine's exits over a lip, pipe ends, roll-offs, wallrides,
 * spine crossings and bails keep the engine's own. Grabs and spins play over
 * it as they did. */
export class AirAttitude {
  /** The board's up, as Shopify keeps it. */
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly target = new THREE.Vector3();
  private readonly axis = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly heading = new THREE.Vector3();
  private readonly landing = new THREE.Vector3(0, 1, 0);
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private readonly ray = new THREE.Raycaster();
  private readonly lie = new THREE.Quaternion();
  private flying = false;
  /** The engine's snap count when this air began: a respawn changes it. */
  private snap = -1;
  private landsIn = Infinity;
  private plotIn = 0;
  private airTime = 0;
  /** Airs lined up, and the last landing's angle between the board and the ground (radians), for the browser checks. */
  count = 0;
  lastLandingError = 0;
  plotted = false;

  constructor(private readonly player: unknown, private readonly level: () => Level | null) {}

  /** Let go of any air under way: the runtime calls this wherever it places him, so a take starts from the same state. */
  restart(): void {
    this.flying = false; this.snap = -1; this.landsIn = Infinity; this.plotIn = 0; this.airTime = 0;
    this.up.set(0, 1, 0); this.landing.set(0, 1, 0); this.plotted = false;
  }

  install(): void {
    const p = this.player as any, own = p.updateSurfaceAlignment;
    if (typeof own !== 'function') return;
    p.updateSurfaceAlignment = (dt: number) => {
      this.before();
      own.call(p, dt);
      this.after(dt);
    };
  }

  /** A board air the engine does not already lay out itself. */
  private ours(): boolean {
    const p = this.player as any;
    return p.state === 'air' && !p.grounded && p.airFromSkate && !p.vertAir && !p.pipeHang && !p.isBailing && !p.loopRide &&
      !(p.carryLevelT >= 0) && !p.pipeEndFly && !(p.rollOffT > 0) && !p.wallriding && !(p.lipStallT > 0) && !p.slamActive &&
      !(p.spinePoseDuration > 0);
  }

  private before(): void {
    const p = this.player as any;
    if (!this.flying || this.ours()) return;
    this.flying = false;
    // (a respawn starts him afresh: nothing of this air carries over)
    if (p.renderSnapVersion !== this.snap || p.isBailing) return;
    // Touchdown, or a grind, a wallride or a hang taking the air over: the
    // engine eases on from the board as it is, not from upright.
    if (p.grounded) this.lastLandingError = this.up.angleTo(p.rideNormal ?? UP);
    p.landingAlignPose = 1;
    p.alignNormal.copy(this.up);
  }

  /** Where the flight comes down: the time to it and the surface's up, or no landing within the horizon. */
  private plot(level: Level): void {
    const p = this.player as any, dt = CONST.fixedStep;
    const vx = (p.pos.x - p.prevPos.x) / dt, vz = (p.pos.z - p.prevPos.z) / dt;
    let vy = p.vVel, x = p.pos.x, y = p.pos.y, z = p.pos.z, t = 0, lookedAt = 0;
    this.from.set(x, y + FEET, z);
    this.plotted = false;
    while (t < HORIZON) {
      const g = p.airGravityAt(vy, Math.max(0, (p.vertGravT ?? 0) - t));
      vy -= g * dt; if (CONST.maxFallSpeed) vy = Math.max(vy, -CONST.maxFallSpeed);
      x += vx * dt; y += vy * dt; z += vz * dt; t += dt;
      if (t - lookedAt < LOOK_EVERY && t < HORIZON) continue;
      lookedAt = t;
      this.to.set(x, y + FEET, z);
      const length = this.to.distanceTo(this.from);
      if (length > 1e-4) {
        this.ray.set(this.from, this.axis.subVectors(this.to, this.from).divideScalar(length));
        this.ray.far = length;
        for (const hit of this.ray.intersectObjects(level.parkSurfaces?.nearby(this.from.x, this.from.z, length + 1) ?? level.groundMeshes, false)) {
          if (!hit.face) continue;
          const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
          const into = n.dot(this.axis);
          if (into >= 0) continue; // (a face he is leaving, or the back of one)
          // A wall met head on, a ceiling or a hazard is no landing: Shopify would aim at a floor behind a wall.
          if (n.y < -.3 || (n.y < .2 && into < -.6) || hit.object.userData.lethal || hit.object.userData.outOfBounds) return;
          if (n.y < .2) continue;
          this.landsIn = Math.max(0, t - LOOK_EVERY * (1 - hit.distance / length));
          this.footprint(level, hit.point, n);
          this.plotted = true;
          return;
        }
      }
      this.from.copy(this.to);
    }
  }

  /** The landing surface's up, read over the board's footprint, the middle counted twice. */
  private footprint(level: Level, at: THREE.Vector3, normal: THREE.Vector3): void {
    const across = new THREE.Vector3(this.heading.z, 0, -this.heading.x);
    const sum = normal.clone().multiplyScalar(2);
    for (const [a, b] of [[FOOTPRINT.across, 0], [-FOOTPRINT.across, 0], [0, FOOTPRINT.along], [0, -FOOTPRINT.along]]) {
      const ox = across.x * a + this.heading.x * b, oz = across.z * a + this.heading.z * b;
      this.ray.set(this.to.set(at.x + ox, at.y + FOOTPRINT.above, at.z + oz), DOWN);
      this.ray.far = FOOTPRINT.reach;
      const hit = this.ray.intersectObjects(level.parkSurfaces?.nearby(this.to.x, this.to.z, 1) ?? level.groundMeshes, false)[0];
      if (!hit?.face) continue;
      const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
      if (n.y > .2) sum.add(n);
    }
    this.landing.copy(sum.normalize());
  }

  private after(dt: number): void {
    const p = this.player as any, level = this.level();
    if (!level || !this.ours()) return;
    if (!this.flying) {
      // From the lie he took off with, as the engine drew it.
      this.lie.setFromUnitVectors(UP, p.alignNormal);
      this.up.copy(UP).applyQuaternion(this.turn.identity().slerp(this.lie, Math.min(1, Math.max(0, p.alignPose ?? 0))));
      this.flying = true; this.airTime = 0; this.plotIn = 0; this.landsIn = Infinity; this.count++;
      this.snap = p.renderSnapVersion;
    }
    // (the engine re-poses without time passing: the board stays as it is)
    if (!(dt > 0)) { p.alignNormal.copy(this.up); p.alignPose = 1; return; }
    this.airTime += dt;
    const vx = p.pos.x - p.prevPos.x, vz = p.pos.z - p.prevPos.z, travel = Math.hypot(vx, vz);
    if (travel > 1e-5) this.heading.set(vx / travel, 0, vz / travel);
    this.plotIn -= dt; this.landsIn -= dt;
    if (this.plotIn <= 0) { this.plotIn = PLOT_EVERY; this.plot(level); }
    const landing = this.plotted && this.landsIn < HORIZON;
    let step: number;
    if (landing && this.landsIn <= LINE_UP.late) {
      // The last of the air: flush with the landing at one steady rate.
      this.target.copy(this.landing);
      step = Math.min(this.up.angleTo(this.target) * dt / Math.max(this.landsIn - FLUSH_BEFORE, dt, 1e-3), FASTEST * dt);
    } else {
      // Lined up with the flight: nose up as he rises, down as he falls.
      const speed = travel / CONST.fixedStep;
      const pitch = THREE.MathUtils.clamp(Math.atan2(p.vVel, Math.max(speed, 1e-3)) * LINE_UP.share, -LINE_UP.most, LINE_UP.most);
      this.target.copy(UP).multiplyScalar(Math.cos(pitch)).addScaledVector(this.heading, -Math.sin(pitch));
      if (landing) {
        const share = smooth(this.airTime / (this.airTime + Math.max(this.landsIn, 1e-3)) / TAKE_OVER);
        this.target.lerp(this.landing, share).normalize();
      }
      step = Math.min(this.up.angleTo(this.target) * (1 - Math.exp(-LINE_UP.rate * dt)), FASTEST * dt);
    }
    const angle = this.up.angleTo(this.target);
    if (angle > 1e-5) {
      this.axis.crossVectors(this.up, this.target);
      if (this.axis.lengthSq() > 1e-10) {
        this.up.applyQuaternion(this.turn.setFromAxisAngle(this.axis.normalize(), Math.min(step, angle))).normalize();
      }
    }
    // The engine draws the rig laid on this up.
    p.alignNormal.copy(this.up);
    p.alignPose = 1;
  }
}

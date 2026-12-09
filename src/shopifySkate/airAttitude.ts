import * as THREE from 'three';
import {CONST} from '../tuning';
import type {Level} from '../level';
import {AirProjector, smoothS, type PredictedLanding} from './airProjection';

/** Shopify re-plots the landing this often (s; its `KVe`)... */
const PLOT_EVERY = .06;
/** ...up to this far ahead (s). */
const HORIZON = 3;
/** The board is lined up with its flight until this long before it lands (s; its `aq`):
 * a share of the flight path's pitch, at most 30 degrees... */
const LINE_UP = {late: .6, share: .6, most: THREE.MathUtils.degToRad(30), rate: 5};
/** ...and the landing surface takes over from the first 60% of the flight on. */
const TAKE_OVER = .6;
/** In the last of the air it turns flush with the landing at one steady rate, done this long before touchdown (`oq`)... */
const FLUSH_BEFORE = .06;
/** ...never faster than Shopify's 360 degrees a second (540 deg/s for steep exits off a vertical wall). */
const FASTEST = Math.PI * 2;
const EXIT_FASTEST = Math.PI * 3;
/** Heading settle toward landing travel in the last 0.6 s (`settleTowardLandingTravel`, max 60 deg off). */
const TRAVEL_SETTLE_MAX = THREE.MathUtils.degToRad(60);
const TRAVEL_SETTLE_RATE = Math.PI * 1.5;

const UP = new THREE.Vector3(0, 1, 0);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Shopify's line-up through every non-vert board air (kickers, ollies, drops,
 * unpaired lip exits and roll-offs), for BoneMan.
 *
 * Plots the exact landing point, time and 5-point board footprint normal along
 * BoneMan's fixed-step gravity curve using `AirProjector`:
 * - Starts from the exact board up normal he took off with (including a vertical
 *   wall normal on an unpaired lip exit — no rigid upright snap!).
 * - Pitches nose-up rising and nose-down falling along the parabola, blends smoothly
 *   into the predicted landing normal after 60% of flight, and locks flush 0.06 s
 *   before touchdown.
 * - Runs Shopify's `settleTowardLandingTravel` in the final 0.6 s so heading yaw
 *   also meets the landing surface travel vector cleanly when the user isn't spinning. */
export class AirAttitude {
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly target = new THREE.Vector3();
  private readonly axis = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly heading = new THREE.Vector3(0, 0, -1);
  private readonly landing = new THREE.Vector3(0, 1, 0);
  private readonly lie = new THREE.Quaternion();
  private readonly predictedBuf: PredictedLanding = {
    time: 0,
    point: new THREE.Vector3(),
    normal: new THREE.Vector3(0, 1, 0),
    velocity: new THREE.Vector3(),
    lethal: false,
  };
  private flying = false;
  private fromSteepExit = false;
  private snap = -1;
  private landsIn = Infinity;
  private plotIn = 0;
  private airTime = 0;
  /** Airs lined up, and the last landing's angle between the board and the ground (radians), for checks. */
  count = 0;
  lastLandingError = 0;
  plotted = false;

  constructor(
    private readonly player: unknown,
    private readonly level: () => Level | null,
    private readonly projector = new AirProjector(),
    private readonly guards?: {
      crossingActive?: () => boolean;
      yawOwned?: () => boolean;
      sea?: (x: number, z: number) => number | null;
    },
  ) {}

  /** Reset on respawn/teleport/replay entry. */
  restart(): void {
    this.flying = false; this.fromSteepExit = false; this.snap = -1;
    this.landsIn = Infinity; this.plotIn = 0; this.airTime = 0;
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

  /** Any non-vert board air (including unpaired lip exits and roll-offs), excluding active spine crossings. */
  private ours(): boolean {
    const p = this.player as any;
    if (this.guards?.crossingActive?.()) return false;
    if (p.shopifyBoardWallPlant && (p.wallPlantStickT > 0 || (p.wallPlantBoard && p.wallPlantAge >= 0 && p.wallPlantAge < .28))) return false;
    return p.state === 'air' && !p.grounded && p.airFromSkate && !p.vertAir && !p.pipeHang && !p.isBailing && !p.loopRide &&
      !p.pipeEndFly && !p.wallriding && !(p.lipStallT > 0) && !p.slamActive && !(p.spinePoseDuration > 0);
  }

  private before(): void {
    const p = this.player as any;
    if (!this.flying || this.ours()) return;
    this.flying = false;
    this.fromSteepExit = false;
    if (p.renderSnapVersion !== this.snap || p.isBailing) return;
    if (p.grounded) this.lastLandingError = this.up.angleTo(p.rideNormal ?? UP);
    p.landingAlignPose = 1;
    p.alignNormal.copy(this.up);
  }

  private plot(level: Level): void {
    const p = this.player as any, dt = CONST.fixedStep;
    const vx = (p.pos.x - p.prevPos.x) / dt, vz = (p.pos.z - p.prevPos.z) / dt;
    const hit = this.projector.predict(
      level,
      p.pos,
      {x: vx, y: p.vVel, z: vz},
      (vy, t) => p.airGravityAt(vy, Math.max(0, (p.vertGravT ?? 0) - t)),
      {horizon: HORIZON, minNormalY: .2, sea: this.guards?.sea, headingHint: this.heading},
      this.predictedBuf,
    );
    if (hit) {
      this.landsIn = hit.time;
      this.landing.copy(hit.normal);
      this.plotted = true;
    } else {
      this.plotted = false;
    }
  }

  /** Shopify's `settleTowardLandingTravel`: gently ease heading yaw toward the
   * projected landing travel direction in the final 0.6 s when not spinning. */
  private settleHeading(dt: number, timeLeft: number): void {
    const p = this.player as any;
    if (this.guards?.yawOwned?.()) return;
    if (p.grabSpinAngle !== 0 || p.flipT > 0 || p.specialGrab || Math.abs(p.rawInput?.moveX ?? 0) > .15) return;
    const vx = this.predictedBuf.velocity.x, vz = this.predictedBuf.velocity.z;
    const speedXZ = Math.hypot(vx, vz);
    if (speedXZ < 1) return;
    // Project landing velocity onto landing plane and derive horizontal travel yaw.
    const vDotN = vx * this.landing.x + this.predictedBuf.velocity.y * this.landing.y + vz * this.landing.z;
    const tx = vx - this.landing.x * vDotN;
    const tz = vz - this.landing.z * vDotN;
    if (Math.hypot(tx, tz) < 1) return;
    const want = wrap(Math.atan2(tx, tz) - Math.PI);
    const diff = wrap(want - p.visualYaw);
    if (Math.abs(diff) > TRAVEL_SETTLE_MAX || Math.abs(diff) < .01) return;
    const step = Math.min(Math.abs(diff) * Math.min(1, dt / Math.max(timeLeft, dt, .05)), TRAVEL_SETTLE_RATE * dt);
    p.visualYaw = wrap(p.visualYaw + Math.sign(diff) * step);
  }

  private after(dt: number): void {
    const p = this.player as any, level = this.level();
    if (!level || !this.ours()) return;
    if (!this.flying) {
      this.lie.setFromUnitVectors(UP, p.alignNormal);
      this.up.copy(UP).applyQuaternion(this.turn.identity().slerp(this.lie, Math.min(1, Math.max(0, p.alignPose ?? 0))));
      this.fromSteepExit = this.up.y < .45;
      this.flying = true; this.airTime = 0; this.plotIn = 0; this.landsIn = Infinity; this.count++;
      this.snap = p.renderSnapVersion;
    }
    if (!(dt > 0)) { p.alignNormal.copy(this.up); p.alignPose = 1; return; }
    this.airTime += dt;
    const vx = p.pos.x - p.prevPos.x, vz = p.pos.z - p.prevPos.z, travel = Math.hypot(vx, vz);
    if (travel > 1e-5) this.heading.set(vx / travel, 0, vz / travel);
    this.plotIn -= dt; this.landsIn -= dt;
    if (this.plotIn <= 0) { this.plotIn = PLOT_EVERY; this.plot(level); }
    const landing = this.plotted && this.landsIn < HORIZON;
    const maxRate = this.fromSteepExit ? EXIT_FASTEST : FASTEST;
    let step: number;
    if (landing && this.landsIn <= LINE_UP.late) {
      this.target.copy(this.landing);
      const timeLeft = Math.max(this.landsIn - FLUSH_BEFORE, dt, 1e-3);
      step = Math.min(this.up.angleTo(this.target) * dt / timeLeft, maxRate * dt);
      this.settleHeading(dt, timeLeft);
    } else {
      const speed = travel / CONST.fixedStep;
      const pitch = THREE.MathUtils.clamp(Math.atan2(p.vVel, Math.max(speed, 1e-3)) * LINE_UP.share, -LINE_UP.most, LINE_UP.most);
      this.target.copy(UP).multiplyScalar(Math.cos(pitch)).addScaledVector(this.heading, -Math.sin(pitch));
      if (landing) {
        const share = smoothS(this.airTime / (this.airTime + Math.max(this.landsIn, 1e-3)) / TAKE_OVER);
        this.target.lerp(this.landing, share).normalize();
      }
      const rate = this.fromSteepExit ? Math.max(LINE_UP.rate, 7.5) : LINE_UP.rate;
      step = Math.min(this.up.angleTo(this.target) * (1 - Math.exp(-rate * dt)), maxRate * dt);
    }
    const angle = this.up.angleTo(this.target);
    if (angle > 1e-5) {
      this.axis.crossVectors(this.up, this.target);
      if (this.axis.lengthSq() > 1e-10) {
        this.up.applyQuaternion(this.turn.setFromAxisAngle(this.axis.normalize(), Math.min(step, angle))).normalize();
      }
    }
    p.alignNormal.copy(this.up);
    p.alignPose = 1;
  }
}

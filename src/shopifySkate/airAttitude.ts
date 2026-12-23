import * as THREE from 'three';
import {CONST, TUNING} from '../tuning';
import type {Level} from '../level';
import {AirProjector, shopifyBlendTime, shopifyEaseTurn, smoothS, type PredictedLanding} from './airProjection';

/** Shopify re-plots the landing this often (s; its `KVe`)... */
const PLOT_EVERY = .06;
/** ...up to this far ahead (s). */
const HORIZON = 3;
/** The board is lined up with its flight until this long before it lands (s; its `aq`):
 * a share of the flight path's pitch, at most 30 degrees... */
const LINE_UP = {late: .6, share: .6, most: THREE.MathUtils.degToRad(30), rate: 5};
/** ...and the landing surface takes over from the first 60% of the flight on. */
const TAKE_OVER = .6;
/** Rolled off a vert lip (`lipRollOff`), a short air down onto the curve: the nose dips this far (rad), this
 * quickly (1/s), for this share of it. */
const OVER_A_LIP = {nose: THREE.MathUtils.degToRad(26), rate: 16, until: .6};
/** In the last of the air it turns flush with the landing at one steady rate, done this long before touchdown (`oq`)... */
const FLUSH_BEFORE = .06;
/** ...never faster than Shopify's 360 degrees a second (540 deg/s for steep exits off a vertical wall). */
const FASTEST = Math.PI * 2;
const EXIT_FASTEST = Math.PI * 3;
/** Heading settle toward landing travel in the last 0.6 s (`settleTowardLandingTravel`, max 60 deg off). */
const TRAVEL_SETTLE_MAX = THREE.MathUtils.degToRad(60);
const TRAVEL_SETTLE_RATE = Math.PI * 1.5;
/** A vert air is coming down somewhere other than the wall it left when the
 * landing it is plotted onto lies this far off that wall's own lie. (Coming
 * back down his own wall he meets it within 30 degrees of that.) */
const OFF_WALL = THREE.MathUtils.degToRad(35);
/** A board that leaves the ground lying this far over (its up's height) is level by a fitted turn, as a vert air is. */
const STEEP = .45;
/** The fitted turn follows a landing that moves under it with this time constant (s; Shopify's `xx`)... */
const FOLLOW = .15;
/** ...eased in and out by half (its `EGe`), as its turn over a spine is... */
const EASE = .5;
/** ...and is never asked to be done in less than this (s): a landing first seen a moment before it. */
const LEAST_TURN = .12;

const UP = new THREE.Vector3(0, 1, 0);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** The board is turned from the lie it had onto the landing its flight is plotted to, over the flight. */
interface FittedTurn {
  /** The board's up when the turn began, and the landing's, followed as it is re-plotted. */
  from: THREE.Vector3;
  normal: THREE.Vector3;
  /** Seconds turned, and the whole of it: his time in the air from the start of the turn, as now plotted. */
  elapsed: number;
  total: number;
}

/** Shopify's line-up through every board air, for BoneMan, and its levelling
 * of an air that leaves a vert wall for somewhere else.
 *
 * Plots the exact landing point, time and 5-point board footprint normal along
 * BoneMan's fixed-step gravity curve using `AirProjector`.
 *
 * A board air off the flat, a bank or a kicker (`lineUpInAir` / `alignForLanding`):
 * - Starts from the lie the board was drawn with on its last step on the ground.
 * - Pitches nose-up rising and nose-down falling along the parabola, blends smoothly
 *   into the predicted landing normal after 60% of flight, and locks flush 0.06 s
 *   before touchdown.
 *
 * A vert air (the hang BoneMan's engine holds on the wall's own plane): as long
 * as its flight comes back down the wall it left, the engine's lie is left alone.
 * Drifting along the coping in hang time carries him past the end of the wall,
 * and his flight then ends on whatever is beside it, flat ground as often as
 * not. The plot sees that from the launch, where the engine only lets go of the
 * hang at the coping's end and stood him up from there in a third of a second.
 * From the first plot that lands him off his wall the board is turned from the
 * wall's lie to that landing's by one fitted turn, eased in and out over the
 * whole of the flight that is left and done 0.06 s before he lands, the way
 * Shopify turns its skater over a spine (`stepSpineTilt`): the landing and the
 * time to it are re-plotted every 0.06 s and followed, so a landing that moves
 * moves the turn with it. The turn carries on unbroken when the engine lets go
 * of the hang, and an exit over a lip with nothing behind it (`SpineTransfers`),
 * which begins lying on the wall too, is levelled the same way.
 *
 * In the last 0.6 s of any of them Shopify's `settleTowardLandingTravel` eases
 * his heading onto the landing's line of travel when he is not turning himself. */
export class AirAttitude {
  private readonly up = new THREE.Vector3(0, 1, 0);
  /** The board's up as it was drawn on the step before this one. */
  private readonly prior = new THREE.Vector3(0, 1, 0);
  private readonly target = new THREE.Vector3();
  private readonly axis = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly arc = new THREE.Quaternion();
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
  /** The air being followed: a board air, a vert air on its wall, or none. */
  private flying: 'board' | 'vert' | null = null;
  private fromSteepExit = false;
  private fitted: FittedTurn | null = null;
  private snap = -1;
  private landsIn = Infinity;
  private plotIn = 0;
  private airTime = 0;
  /** Airs lined up, and the last landing's angle between the board and the ground (radians), for checks. */
  count = 0;
  lastLandingError = 0;
  plotted = false;
  /** Fitted turns begun: vert airs levelled off their wall and exits over a lip. And the most the board
   * was turned in one step of the last of them (radians), for checks. */
  levelled = 0;
  sharpest = 0;

  constructor(
    private readonly player: unknown,
    private readonly level: () => Level | null,
    private readonly projector = new AirProjector(),
    private readonly guards?: {
      crossingActive?: () => boolean;
      holdVertPlane?: () => boolean;
      yawOwned?: () => boolean;
      sea?: (x: number, z: number) => number | null;
    },
  ) {}

  /** Reset on respawn/teleport/replay entry. */
  restart(): void {
    this.flying = null; this.fromSteepExit = false; this.fitted = null; this.snap = -1;
    this.landsIn = Infinity; this.plotIn = 0; this.airTime = 0;
    this.up.set(0, 1, 0); this.prior.set(0, 1, 0); this.landing.set(0, 1, 0); this.plotted = false;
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

  /** The board's up as the engine's lie draws it. */
  private drawn(out: THREE.Vector3): THREE.Vector3 {
    const p = this.player as any;
    this.lie.setFromUnitVectors(UP, p.alignNormal);
    return out.copy(UP).applyQuaternion(this.turn.identity().slerp(this.lie, Math.min(1, Math.max(0, p.alignPose ?? 0)))).normalize();
  }

  /** A board air that is nobody else's: not a bail, a wall ride, a loop or a stall. */
  private airborne(): boolean {
    const p = this.player as any;
    if (this.guards?.crossingActive?.()) return false;
    if (p.shopifyBoardWallPlant && (p.wallPlantStickT > 0 || (p.wallPlantBoard && p.wallPlantAge >= 0 && p.wallPlantAge < .28))) return false;
    // (the air out over the lip of a pipe a side-scrolling stretch looks across comes up off its wall on the
    // engine's own curve, timed to the air it has: that lie is the engine's until the curve is done. And a
    // ledge he takes with the board in his hand is a move of its own, with its hands and feet on their holds.)
    return p.state === 'air' && !p.grounded && p.airFromSkate && !p.isBailing && !p.loopRide &&
      !p.pipeEndFly && !p.wallriding && !(p.lipStallT > 0) && !p.slamActive && !(p.spinePoseDuration > 0) &&
      !(p.carryLevelT >= 0) && !p.boardLedge;
  }

  /** Any non-vert board air (including unpaired lip exits and roll-offs), excluding active spine crossings. */
  private ours(): boolean {
    const p = this.player as any;
    return this.airborne() && !p.vertAir && !p.pipeHang;
  }

  /** A vert air on a park wall's own plane. (An analytic pipe's hang keeps the engine's rules for its ends.) */
  private vertOurs(): boolean {
    const p = this.player as any;
    return this.airborne() && p.vertAir && !p.hangPipe && !this.guards?.holdVertPlane?.();
  }

  /** The board's lie is drawn here and not by the engine: a board air lined up with its flight and its landing,
   * or a fitted turn. */
  get owning(): boolean { return this.flying === 'board' || this.fitted !== null; }
  /** The fitted turn owns the board's lie: a vert air being levelled off its wall, or an exit over a lip. */
  get levelling(): boolean { return this.fitted !== null; }
  /** Seconds until the landing that turn is fitted to, while it is being made onto one that is plotted. */
  get landsWithin(): number | null {
    return this.fitted !== null && this.plotted && this.landsIn < HORIZON ? Math.max(0, this.landsIn) : null;
  }

  private before(): void {
    const p = this.player as any;
    // (what the last step drew, before the engine eases it toward wherever it would have it now)
    this.drawn(this.prior);
    if (!this.flying || this.ours() || this.vertOurs()) return;
    const owned = this.flying === 'board' || this.fitted !== null;
    this.flying = null;
    this.fromSteepExit = false;
    this.fitted = null;
    if (!owned || p.renderSnapVersion !== this.snap || p.isBailing) return;
    if (p.grounded) this.lastLandingError = this.up.angleTo(p.rideNormal ?? UP);
    p.landingAlignPose = 1;
    p.alignNormal.copy(this.up);
  }

  /** Board gravity as the engine has it once a hang is let go of. */
  private releasedGravity(vy: number, since: number): number {
    const p = this.player as any, vert = p.vertAir, hang = p.pipeHang;
    p.vertAir = false; p.pipeHang = false;
    try { return p.airGravityAt(vy, Math.max(0, (p.vertGravT ?? 0) - since)); }
    finally { p.vertAir = vert; p.pipeHang = hang; }
  }

  /** Seconds until his drift along the coping carries the hang off its end, where the engine lets go of it. */
  private hangRunsOut(lat: number, tx: number, tz: number): number {
    const p = this.player as any, path = p.lockedCoping as THREE.Vector3[] | null;
    if (!path || !p.authoredCopingLock || path.length < 2 || Math.abs(lat) < .05) return Infinity;
    const first = path[0], last = path[path.length - 1];
    if ((first.x - last.x) ** 2 + (first.z - last.z) ** 2 < 1e-6) return Infinity; // a closed rim has no end
    const way = Math.sign(lat), dx = tx * way, dz = tz * way;
    const ahead = Math.max((first.x - p.pos.x) * dx + (first.z - p.pos.z) * dz, (last.x - p.pos.x) * dx + (last.z - p.pos.z) * dz);
    return Math.max(0, ahead) / Math.abs(lat);
  }

  private plot(level: Level): void {
    const p = this.player as any, dt = CONST.fixedStep;
    let hit: PredictedLanding | null;
    if (this.flying === 'vert') {
      // The hang's own flight: up and down under vert gravity, and along the
      // coping with the drift it carries. Past the coping's end it is let go.
      const tx = -p.vertNormal.z, tz = p.vertNormal.x, lat = p.vertLatVel ?? 0;
      const lets = this.hangRunsOut(lat, tx, tz);
      hit = this.projector.predict(
        level,
        p.pos,
        {x: tx * lat, y: p.vVel, z: tz * lat},
        (vy, t) => t < lets ? TUNING.pipeAirGravity : this.releasedGravity(vy, t - lets),
        {horizon: HORIZON, minNormalY: .05, sea: this.guards?.sea, headingHint: this.heading},
        this.predictedBuf,
      );
    } else {
      const vx = (p.pos.x - p.prevPos.x) / dt, vz = (p.pos.z - p.prevPos.z) / dt;
      hit = this.projector.predict(
        level,
        p.pos,
        {x: vx, y: p.vVel, z: vz},
        (vy, t) => p.airGravityAt(vy, Math.max(0, (p.vertGravT ?? 0) - t)),
        {horizon: HORIZON, minNormalY: .2, sea: this.guards?.sea, headingHint: this.heading},
        this.predictedBuf,
      );
    }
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
    if (p.grabSpinAngle !== 0 || p.flipT > 0 || p.specialGrab || Math.abs(p.sideScrollSpin ?? p.rawInput?.moveX ?? 0) > .15) return;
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

  /** Turn the board toward `to` by at most `step` radians. Returns what it turned. */
  private turnToward(to: THREE.Vector3, step: number): number {
    const angle = this.up.angleTo(to);
    // (on it, or reaching it this step: the board lies as the target does, not as a turn's rounding of it.
    // What a turn leaves over is far too small to see, but a wipeout's rag doll starts from how he is drawn.)
    if (angle <= 1e-5 || step >= angle) { this.up.copy(to).normalize(); return angle <= 1e-5 ? 0 : angle; }
    this.axis.crossVectors(this.up, to);
    if (this.axis.lengthSq() <= 1e-10) return 0;
    const by = Math.min(step, angle);
    this.up.applyQuaternion(this.turn.setFromAxisAngle(this.axis.normalize(), by)).normalize();
    return by;
  }

  /** One step of the fitted turn (Shopify's `stepSpineTilt`, onto whatever the flight is plotted to). */
  private stepFitted(fitted: FittedTurn, dt: number, landing: boolean): void {
    if (landing) {
      // The landing as now plotted, and the whole of the air it makes, are come round to, not jumped to.
      this.target.copy(fitted.normal).lerp(this.landing, 1 - Math.exp(-dt / FOLLOW));
      if (this.target.lengthSq() > 1e-8) fitted.normal.copy(this.target).normalize();
      fitted.total = shopifyBlendTime(fitted.total, fitted.elapsed, this.landsIn, dt, FOLLOW);
    }
    fitted.elapsed += dt;
    const progress = fitted.elapsed / Math.max(fitted.total - FLUSH_BEFORE, LEAST_TURN, dt);
    this.arc.setFromUnitVectors(fitted.from, fitted.normal);
    this.target.copy(fitted.from).applyQuaternion(this.turn.identity().slerp(this.arc, shopifyEaseTurn(progress, EASE))).normalize();
    this.sharpest = Math.max(this.sharpest, this.turnToward(this.target, EXIT_FASTEST * dt));
    if (landing && this.landsIn <= LINE_UP.late) this.settleHeading(dt, Math.max(this.landsIn - FLUSH_BEFORE, dt, 1e-3));
  }

  private after(dt: number): void {
    const p = this.player as any, level = this.level();
    if (!level) return;
    const kind = this.ours() ? 'board' as const : this.vertOurs() ? 'vert' as const : null;
    if (!kind) return;
    if (!this.flying) {
      // A board air begins from what was drawn before the engine began to ease its lie away; a vert air keeps the engine's.
      if (kind === 'board') this.up.copy(this.prior); else this.drawn(this.up);
      this.fromSteepExit = kind === 'board' && this.up.y < STEEP;
      this.fitted = null;
      this.airTime = 0; this.plotIn = 0; this.landsIn = Infinity; this.plotted = false;
      if (kind === 'board') this.count++;
      this.snap = p.renderSnapVersion;
    } else if (this.flying !== kind) {
      // The engine let go of the hang, or took a board air onto a wall. What is being turned is turned on.
      if (kind === 'board' && !this.fitted) { this.up.copy(this.prior); this.fromSteepExit = this.up.y < STEEP; this.count++; }
      this.plotIn = 0;
    }
    this.flying = kind;
    const owned = kind === 'board' || this.fitted !== null;
    if (!(dt > 0)) { if (owned) { p.alignNormal.copy(this.up); p.alignPose = 1; } return; }
    this.airTime += dt;
    const vx = p.pos.x - p.prevPos.x, vz = p.pos.z - p.prevPos.z, travel = Math.hypot(vx, vz);
    if (travel > 1e-5) this.heading.set(vx / travel, 0, vz / travel);
    this.plotIn -= dt; this.landsIn -= dt;
    if (this.plotIn <= 0) { this.plotIn = PLOT_EVERY; this.plot(level); }
    const landing = this.plotted && this.landsIn < HORIZON;

    if (!this.fitted && landing) {
      // Off the wall he left: on a vert air, a landing that is not that wall; out over a lip, any landing at all.
      const off = kind === 'vert' ? this.landing.angleTo(p.vertNormal) > OFF_WALL : this.fromSteepExit;
      if (off) {
        if (kind === 'vert') this.drawn(this.up);
        this.fitted = {from: this.up.clone(), normal: this.landing.clone(), elapsed: 0, total: Math.max(this.landsIn, LEAST_TURN)};
        this.levelled++; this.sharpest = 0;
      }
    }
    if (this.fitted) {
      this.stepFitted(this.fitted, dt, landing);
      p.alignNormal.copy(this.up);
      p.alignPose = 1;
      return;
    }
    // A vert air coming back down its own wall lies as the engine has it.
    if (kind === 'vert') return;

    const maxRate = this.fromSteepExit ? EXIT_FASTEST : FASTEST;
    let step: number;
    if (landing && this.landsIn <= LINE_UP.late) {
      this.target.copy(this.landing);
      const timeLeft = Math.max(this.landsIn - FLUSH_BEFORE, dt, 1e-3);
      const over = p.lipRollOff ? this.airTime / (this.airTime + this.landsIn) : 1;
      if (over < OVER_A_LIP.until) {
        // Tipped over a vert lip: the nose goes down over the edge with him before it comes up to the landing.
        const nose = OVER_A_LIP.nose * (1 - over * over);
        this.target.multiplyScalar(Math.cos(nose)).addScaledVector(this.heading, Math.sin(nose)).normalize();
        step = Math.min(this.up.angleTo(this.target) * (1 - Math.exp(-OVER_A_LIP.rate * dt)), maxRate * dt);
      } else step = Math.min(this.up.angleTo(this.target) * dt / timeLeft, maxRate * dt);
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
    this.turnToward(this.target, step);
    p.alignNormal.copy(this.up);
    p.alignPose = 1;
  }
}

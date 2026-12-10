import * as THREE from 'three';
import {CONST, TUNING} from '../tuning';
import type {Input} from '../input';
import type {Level} from '../level';
import {skateSurfaceDirection, skateSurfaceHeading} from '../skateParkPhysics';
import {AirProjector, shopifyEaseTurn, smoothS, type PredictedLanding} from './airProjection';

/** Shopify finishes the turn this long before the board lands (its `lHe`)... */
const FINISH_BEFORE = .15;
/** ...turns no faster than this (radians a second; its 360 deg/s)... */
const FASTEST = Math.PI * 2;
/** ...or half as fast again, coming round to a landing that changed too late for that... */
const HURRIED = FASTEST * 1.5;
/** ...and stops within half a degree of the target heading. */
const DONE = Math.PI / 360;
/** Lateral drift threshold below which the launch is near-square (180° flip reverses travel heading). */
const SQUARE_DRIFT = 1.5;
/** Minimum airtime (seconds) required to start a smooth vert turnaround. */
const MIN_AIR = .30;
/** How often the curved-bowl landing wall is re-projected during a drifting vert air (s). */
const PLOT_EVERY = .06;
/** The stick this far out is the player's own spin. */
const SPIN = .3;
/** A turn not round by touchdown goes on round on the ground for at most this long (s). */
const ON_THE_GROUND = .4;

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** What a spine crossing or an exit over the lip is doing, as the turn needs it. */
export interface SpineMove {
  /** The way he lands riding, once a crossing is under way or an exit armed, until he lands. */
  readonly heading: {x: number; z: number} | null;
  /** A crossing or the exit's carry is under way: it sets his travel itself. */
  readonly steering: boolean;
  /** Seconds until the crossing or the exit's carry lands, while one is under way. */
  readonly landsIn: number | null;
  /** True while a spine crossing itself owns `alignNormal`. */
  readonly crossingActive?: boolean;
}

/** Shopify's trajectory-mapped vert turnaround (`assistLandingTurn`), for BoneMan.
 *
 * Works across ALL vert airs — straight-up quarterpipes AND angled/drifting bowl
 * carves — without any automatic grab:
 * - Predicts the landing time, landing wall normal and ride-out velocity vector
 *   (combining lateral coping drift with down-wall landing velocity).
 * - Smoothly eases BoneMan's drawn heading through the air along the parabolic
 *   arc to face straight down his exact landing travel line, finishing 0.15 s
 *   before touchdown.
 * - Feeds subtle head-spot and shoulder-lead (`player.airTurnLead`) into
 *   `VertAirMotion` while turning without an active grab/flip, so he visually
 *   spots the landing rather than rotating rigidly.
 * - On drifting curved-bowl airs, gently eases `alignNormal` toward the predicted
 *   receiving wall normal near touchdown.
 * - User-initiated grabs stay 100% permitted throughout the smooth turn; user
 *   spins and flips cleanly take priority and settle smoothly onto the landing. */
export class AirTurn {
  /** Turned so far this air (radians), which way, target heading and launch heading. */
  private turned = 0;
  private sign = 1;
  private target = 0;
  private start = 0;
  /** Whether this vert air is near-square (so `axisF` flips past 90° to keep forward landing). */
  private squareLaunch = true;
  /** Elapsed air time and initial total turn budget for smooth S-curve easing. */
  private airTime = 0;
  private turnTotal = 0;
  private startDelta = 0;
  /** This air's turn: not yet decided, turning, coming back round, or over. */
  private stage: 'none' | 'turning' | 'returning' | 'done' = 'none';
  /** What it comes back round to: facing up the wall, or the way he lands riding. */
  private aim: 'start' | 'travel' = 'start';
  /** His travel heading is reversed for the turn (square launches). */
  private flipped = false;
  /** Ticks into this air, whether the turn began in it, and ground settle clock. */
  private ticks = 0;
  private began = false;
  private grounded = 0;
  /** Drawn heading held for this step, step active flag, and saved `prevPos` travel. */
  private held: number | null = null;
  private stepping = false;
  private travel: {x: number; y: number; z: number} | null = null;
  private flyingIn = false;
  /** Curved-bowl landing projection cache for drifting vert airs. */
  private plotIn = 0;
  private predicted: PredictedLanding | null = null;
  private readonly predictedBuf: PredictedLanding = {
    time: 0,
    point: new THREE.Vector3(),
    normal: new THREE.Vector3(0, 1, 0),
    velocity: new THREE.Vector3(),
    lethal: false,
  };
  private readonly targetWallNormal = new THREE.Vector3(0, 1, 0);
  private hasCurvedNormal = false;
  /** Scratch: a heading, a travel in a wall's plane, and a wall's normal. */
  private readonly heading = new THREE.Vector3();
  private readonly along = new THREE.Vector3();
  private readonly wall = new THREE.Vector3();
  /** The board's lie is being turned onto a landing off this wall (`AirAttitude`): its up is not nudged from here. */
  upOwned: (() => boolean) | null = null;
  /** Seconds until the landing that turn is fitted to, where one is plotted: his heading comes round in the same time. */
  landingIn: (() => number | null) | null = null;
  /** Signed yaw rate of the active graceful aerial turn (rad/s). */
  turnRate = 0;
  /** Turns made, for the browser checks. */
  count = 0;

  constructor(
    private readonly player: unknown,
    private readonly spine: SpineMove,
    private readonly level: () => Level | null = () => null,
    private readonly projector = new AirProjector(),
  ) {}

  /** Let go of any turn under way on respawn/teleport/replay entry. */
  restart(): void {
    this.stage = 'none'; this.aim = 'start'; this.turned = 0; this.sign = 1; this.target = this.start = 0;
    this.squareLaunch = true; this.airTime = 0; this.turnTotal = 0; this.startDelta = 0;
    this.flipped = false; this.ticks = 0; this.began = false; this.grounded = 0;
    this.held = null; this.stepping = false; this.travel = null; this.flyingIn = false;
    this.plotIn = 0; this.predicted = null; this.hasCurvedNormal = false; this.turnRate = 0;
    const p = this.player as any;
    if ('airTurnLead' in p) p.airTurnLead = 0;
  }

  /** Hook the engine's facing. Installed last so it runs right before `syncVisual` facing. */
  install(): void {
    const p = this.player as any, own = p.updateSurfaceAlignment;
    if (typeof own !== 'function') return;
    p.updateSurfaceAlignment = (dt: number) => { own.call(p, dt); this.beforeFacing(dt); };
  }

  /** Estimated time to land back on the wall (s). */
  private timeToLand(): number {
    if (this.predicted) return Math.max(.02, this.predicted.time);
    const p = this.player as any, g = TUNING.pipeAirGravity;
    return (p.vVel + Math.sqrt(Math.max(0, p.vVel * p.vVel + 2 * g * Math.max(0, p.pos.y - p.vertAnchor.y)))) / g;
  }

  /** Project the drifting vert trajectory to find the curved receiving wall and landing time. */
  private refreshProjection(dt: number): void {
    const p = this.player as any, level = this.level();
    this.plotIn -= dt;
    if (this.predicted) this.predicted.time = Math.max(0, this.predicted.time - dt);
    if (!level || Math.abs(p.vertLatVel) < .5 || this.plotIn > 0) return;
    this.plotIn = PLOT_EVERY;
    const tx = -p.vertNormal.z, tz = p.vertNormal.x;
    const vx = tx * p.vertLatVel, vz = tz * p.vertLatVel;
    const hit = this.projector.predict(
      level,
      p.pos,
      {x: vx, y: p.vVel, z: vz},
      () => TUNING.pipeAirGravity,
      {horizon: 3, minNormalY: .05, footprint: false, skipBefore: .08},
      this.predictedBuf,
    );
    if (hit) {
      this.predicted = hit;
      const flat = Math.hypot(hit.normal.x, hit.normal.z);
      if (flat > .15) {
        this.targetWallNormal.copy(hit.normal).normalize();
        this.hasCurvedNormal = true;
      }
    }
  }

  /** Predicted ride-out yaw. On a receiving wall it is his landing velocity read in that (curved) wall's own
   * frame, so angled bowl carves land flush with zero post-landing snap. */
  private computeLandingYaw(): number {
    const p = this.player as any, g = TUNING.pipeAirGravity;
    const t = this.timeToLand();
    const n = this.hasCurvedNormal ? this.targetWallNormal : p.vertNormal;
    let nx = n.x, ny = this.hasCurvedNormal ? THREE.MathUtils.clamp(n.y, .16, .95) : .22, nz = n.z;
    const nl = Math.hypot(nx, nz);
    if (nl > 1e-4) {
      const horiz = Math.sqrt(Math.max(0, 1 - ny * ny));
      nx = (nx / nl) * horiz;
      nz = (nz / nl) * horiz;
    } else {
      nx = p.vertNormal.x;
      nz = p.vertNormal.z;
      ny = .22;
    }
    const lat = p.vertLatVel ?? 0;
    if (Math.abs(lat) < .35) return wrap(Math.atan2(nx, nz) - Math.PI);
    const tx = -p.vertNormal.z, tz = p.vertNormal.x;
    const vx = tx * lat, vy = p.vVel - g * t, vz = tz * lat;
    // Back down a wall: his landing velocity (the coping drift and the fall) read in that wall's own frame, as
    // the engine reads the landing there and rides and faces him down the wall after it. (The flat run of that
    // velocity is not his heading on a wall: it holds all of the drift beside a fifth of the fall.)
    if (this.hasCurvedNormal || !this.predicted) {
      skateSurfaceHeading(this.heading, this.along.set(vx, vy, vz), this.wall.set(nx, ny, nz));
      if (this.heading.lengthSq() < 1e-8) return wrap(Math.atan2(nx, nz) - Math.PI);
      return wrap(Math.atan2(this.heading.x, this.heading.z) - Math.PI);
    }
    // A landing plotted off the wall (a drift that carries him past the end of his coping and down onto the
    // flat) is in no wall's frame. As it was: the flat run of that velocity along the wall he left, which lies
    // near his drift; his heading comes round to his travel once the hang lets go of him.
    const vDotN = vx * nx + vy * ny + vz * nz;
    const rx = vx - nx * vDotN;
    const rz = vz - nz * vDotN;
    if (Math.hypot(rx, rz) < 1e-4) return wrap(Math.atan2(nx, nz) - Math.PI);
    return wrap(Math.atan2(rx, rz) - Math.PI);
  }

  /** A wall ride or a wall plant faces him to the wall and out of it itself. */
  private onAWall(): boolean {
    const p = this.player as any;
    return p.wallriding || p.wallPlantStickT > 0 || p.wallPlantSeatW > 0 || p.wallPlantSoleW > 0 || p.wallPlantPerchW > 0 ||
      p.wallPlantAge >= 0 && p.wallPlantAge < .3;
  }

  /** In a hang that drifts along its coping, before its turn is decided. */
  private driftingHang(): boolean {
    const p = this.player as any;
    return this.stage === 'none' && p.vertAir && p.pipeHang && !p.grounded && p.state === 'air' && p.freeSkate && p.airFromSkate &&
      !p.isBailing && Math.abs(p.vertLatVel) >= SQUARE_DRIFT && this.spine.heading === null && !this.spine.steering &&
      p.hangPipe?.sideOn !== true;
  }

  /** Put the reversed travel heading back the way the engine left it. */
  private unflip(): void {
    const p = this.player as any;
    if (!this.flipped) return;
    p.axisF.negate(); p.axisL.negate();
    this.flipped = false;
  }

  /** Come back round: to facing up the wall, or, over a crossing or out over the lip, to the way he lands riding. */
  private comeBack(aim: 'start' | 'travel'): void {
    if (aim === 'travel' && this.spine.steering) this.flipped = false; else this.unflip();
    this.aim = aim;
    this.stage = 'returning';
    if (!this.began) this.sign = 0;
  }

  /** The drawn heading for this step, kept through it. */
  private hold(yaw: number, dt = CONST.fixedStep): void {
    const p = this.player as any;
    const prev = this.held ?? p.visualYaw;
    const delta = wrap(yaw - prev);
    this.turnRate = dt > 1e-5 ? delta / dt : 0;
    p.visualYaw = yaw;
    this.held = yaw;
  }

  /** One tick of the way back round, at Shopify's rate, done in time for the landing where known. */
  private stepBack(dt: number): void {
    const p = this.player as any;
    let to = this.start, time: number | null = null;
    if (this.aim === 'travel') {
      const h = this.spine.heading ?? p.axisF;
      if (Math.hypot(h.x, h.z) > 1e-6) to = Math.atan2(h.x, h.z) - Math.PI;
      // (let go of by the hang past the end of its wall, the flight left is the one his board is being levelled over)
      time = this.spine.landsIn ?? this.landingIn?.() ?? null;
    } else if (p.vertAir) time = this.timeToLand();
    let d = wrap(to - p.visualYaw);
    if (!this.spine.steering && this.sign !== 0 && Math.abs(d) > .9 * Math.PI && Math.sign(d) === this.sign) d -= this.sign * Math.PI * 2;
    let step = Math.min(Math.abs(d), (this.aim === 'travel' ? HURRIED : FASTEST) * dt);
    if (time !== null) {
      const left = time - FINISH_BEFORE;
      const most = this.aim === 'travel' ? Math.min(Math.max(Math.abs(d) / Math.max(left, dt), FASTEST), HURRIED) : FASTEST;
      step = Math.min(Math.abs(d) * Math.min(1, dt / Math.max(left, .05)), most * dt);
    }
    this.turned = Math.max(0, this.turned - step);
    const round = Math.abs(d) - step < DONE;
    if (round && (this.aim === 'start' || p.grounded)) this.stage = 'done';
    this.hold(p.visualYaw + Math.sign(d) * step, dt);
  }

  /** A crossing or the exit's carry has set off inside the engine's step, on the release. */
  flyBegan(): void {
    if (!this.stepping) return;
    const p = this.player as any, yaw = this.held ?? p.visualYaw;
    this.comeBack('travel');
    this.hold(yaw, 0);
  }

  /** Inside the engine's step, just before its facing: point travel along the turn's heading,
   * and on curved-bowl drifting airs gently align `alignNormal` toward the predicted wall normal. */
  private beforeFacing(dt: number): void {
    const p = this.player as any;
    // The step that takes him off the lip into a drifting hang, and the one after it, are not his to be
    // turned by. Their travel is the hang seating him off the wall beside his drift, and read as his heading
    // it turned him up to 44 degrees in a tick before the turn had begun: he came up the wall facing the way
    // he rode, where the flat read of that climb used to bring him to the lip already turned to the coping.
    // He keeps the heading he climbed with, and the turn starts from it. (A square launch is left as it was.)
    if (this.held === null && !this.flyingIn && this.driftingHang()) this.held = p.visualYaw;
    const held = this.held;
    // Gently align board up toward predicted curved bowl wall near touchdown on drifting vert airs.
    if (
      this.stage === 'turning' &&
      this.hasCurvedNormal &&
      !this.spine.crossingActive &&
      !this.upOwned?.() &&
      p.vertAir &&
      !p.grounded &&
      !p.isBailing &&
      dt > 0
    ) {
      const timeLeft = this.timeToLand();
      if (timeLeft < .55) {
        const blend = Math.min(1, (1 - Math.exp(-8 * dt)) * smoothS((.55 - timeLeft) / .35));
        p.alignNormal.lerp(this.targetWallNormal, blend).normalize();
      }
    }
    if (held === null || p.isBailing || p.loopRide || this.onAWall() || this.flyingIn && p.grounded) return;
    p.visualYaw = held;
    // On a park wall the engine reads his travel in the wall's own frame: there the travel that reads as
    // this heading lies in the wall's plane, the same length.
    const wall = p.facesInWallFrame === true;
    const vx = p.pos.x - p.prevPos.x, vy = wall ? p.pos.y - p.prevPos.y : 0, vz = p.pos.z - p.prevPos.z, length = Math.hypot(vx, vy, vz);
    if (length < 1e-9) return;
    this.travel ??= {x: p.prevPos.x, y: p.prevPos.y, z: p.prevPos.z};
    if (wall) {
      skateSurfaceDirection(this.along, this.heading.set(-Math.sin(held), 0, -Math.cos(held)), p.rideNormal);
      p.prevPos.copy(p.pos).addScaledVector(this.along, -length);
      return;
    }
    p.prevPos.x = p.pos.x + Math.sin(held) * length;
    p.prevPos.z = p.pos.z + Math.cos(held) * length;
  }

  /** Run before the engine's step. */
  beforeStep(input: Input): void {
    const p = this.player as any, dt = CONST.fixedStep;
    this.held = null;
    this.stepping = true;
    this.flyingIn = !p.grounded;
    this.turnRate = 0;

    // A pipe that a side-scrolling stretch looks across is ridden as the one line the camera can see, and its
    // swing only ever reverses: he comes back down that wall tail first, and its hang is the engine's own.
    const sideOn = p.hangPipe?.sideOn === true;
    const air = p.vertAir && p.pipeHang && !p.grounded && p.state === 'air' && p.freeSkate && p.airFromSkate && !p.isBailing && !sideOn;
    if (!air) {
      this.predicted = null;
      this.hasCurvedNormal = false;
      this.plotIn = 0;
      const airborne = !p.grounded && !p.isBailing && p.state === 'air';
      if ((this.stage === 'turning' || this.stage === 'returning') && this.onAWall()) {
        this.unflip();
        this.stage = 'done';
        if ('airTurnLead' in p) p.airTurnLead = 0;
        return;
      }
      if (airborne && (this.stage === 'turning' || this.stage === 'returning' || this.spine.steering)) {
        const releasing = input.jumpPressed || input.jumpReleased;
        const spinPressed = !releasing && Math.abs(input.moveX) > SPIN &&
          (p.sideOnSpinLatch === 0 || Math.sign(input.moveX) !== p.sideOnSpinLatch);
        const spinning = p.grabSpinAngle !== 0 || spinPressed;
        if (spinning && !this.spine.steering) {
          const vx = p.pos.x - p.prevPos.x, vz = p.pos.z - p.prevPos.z;
          const h = Math.hypot(vx, vz) > 1.5 * dt ? {x: vx, z: vz} : (this.spine.heading ?? p.axisF);
          const baseYaw = Math.hypot(h.x, h.z) > 1e-6 ? wrap(Math.atan2(h.x, h.z) - Math.PI) : p.visualYaw;
          const carry = wrap(p.visualYaw - baseYaw);
          this.flipped = false;
          p.visualYaw = baseYaw;
          p.grabSpinAngle += carry;
          this.stage = 'done';
          if ('airTurnLead' in p) p.airTurnLead = 0;
          return;
        }
        if (this.stage !== 'returning' || this.aim !== 'travel') { this.flipped = false; this.aim = 'travel'; this.stage = 'returning'; }
        if (!this.began) this.sign = 0;
        this.grounded = 0;
        this.stepBack(dt);
        if ('airTurnLead' in p) p.airTurnLead = THREE.MathUtils.clamp(this.turnRate / FASTEST, -1, 1);
        return;
      }
      if (p.grounded && p.state === 'ride' && p.freeSkate && !p.isBailing && this.stage === 'returning' && this.aim === 'travel' &&
        this.grounded < ON_THE_GROUND) {
        this.grounded += dt;
        this.stepBack(dt);
        if ('airTurnLead' in p) p.airTurnLead = 0;
        return;
      }
      this.stage = 'none'; this.turned = 0; this.flipped = false; this.ticks = 0; this.began = false; this.grounded = 0;
      this.airTime = 0; this.turnTotal = 0; this.startDelta = 0;
      if ('airTurnLead' in p) p.airTurnLead = 0;
      return;
    }

    this.ticks++;
    this.airTime += dt;
    this.refreshProjection(dt);

    const releasing = input.jumpPressed || input.jumpReleased;
    const spinPressed = !releasing && Math.abs(input.moveX) > SPIN &&
      (p.sideOnSpinLatch === 0 || Math.sign(input.moveX) !== p.sideOnSpinLatch);
    const spinning = p.grabSpinAngle !== 0 || spinPressed;

    const flying = this.spine.heading !== null;
    if (this.spine.steering && !spinning && (this.stage === 'none' || this.stage === 'done')) this.comeBack('travel');
    // The engine's own crossing of a spine (two of its own pipes back to back) carries him over facing the way he
    // went up, which is down the far wall, and turns the whole of him itself. A turn begun before it comes back
    // round to that heading in the flight that is left; none is begun in it.
    if (p.spinePoseDuration > 0 && !this.spine.steering && !flying) {
      if (this.stage === 'turning') this.comeBack('start');
      else if (this.stage !== 'returning') this.stage = 'done';
    }
    if (this.stage === 'done') {
      if ('airTurnLead' in p) p.airTurnLead = 0;
      return;
    }

    // If the player takes manual rotation control mid-vert-air (outside a spine transfer),
    // fold any partial AirTurn rotation seamlessly into `grabSpinAngle` (0.0° visual pop)
    // and hand full rotation + miss/bail judgment straight to Player like the full game.
    if (spinning && !this.spine.steering && (this.stage === 'turning' || this.stage === 'returning')) {
      const vx = p.pos.x - p.prevPos.x, vz = p.pos.z - p.prevPos.z;
      const baseYaw = this.squareLaunch
        ? (this.flipped ? this.target : this.start)
        : (Math.hypot(vx, vz) > 1.5 * dt ? wrap(Math.atan2(vx, vz) - Math.PI) : this.target);
      const carry = wrap(p.visualYaw - baseYaw);
      p.visualYaw = baseYaw;
      p.grabSpinAngle += carry;
      this.stage = 'done';
      if ('airTurnLead' in p) p.airTurnLead = 0;
      return;
    }

    if (this.stage === 'returning') {
      if (this.aim === 'travel' && !flying) this.stage = this.began ? 'turning' : 'done';
      else {
        this.stepBack(dt);
        if ('airTurnLead' in p) p.airTurnLead = THREE.MathUtils.clamp(this.turnRate / FASTEST, -1, 1);
        return;
      }
      if (this.stage === 'done') {
        if ('airTurnLead' in p) p.airTurnLead = 0;
        return;
      }
    }

    if (this.stage === 'turning') {
      if (flying) {
        this.comeBack('travel');
        this.stepBack(dt);
        if ('airTurnLead' in p) p.airTurnLead = THREE.MathUtils.clamp(this.turnRate / FASTEST, -1, 1);
        return;
      }
      if (p.specialGrab || p.flipT > 0) {
        const back = Math.abs(wrap(this.start - p.visualYaw));
        if (back <= FASTEST * Math.max(0, this.timeToLand() - FINISH_BEFORE)) {
          this.comeBack('start');
          this.stepBack(dt);
          if ('airTurnLead' in p) p.airTurnLead = 0;
          return;
        }
      }
      // Continuously refine target yaw for curved/drifting bowls so he lands flush with his carve.
      if (!this.squareLaunch) {
        const liveTarget = this.computeLandingYaw();
        const diff = wrap(liveTarget - this.target);
        this.target = wrap(this.target + diff * Math.min(1, dt * 8));
      }
    }

    if (this.stage === 'none') {
      if (this.ticks < 2) {
        // (kept to the heading he climbed with until the turn is decided: see beforeFacing)
        if (this.driftingHang()) this.hold(p.visualYaw, dt);
        return;
      }
      if (spinning || flying || p.specialGrab || p.flipT > 0 || p.vVel <= 0) { this.stage = 'done'; return; }
      const landT = this.timeToLand();
      if (landT < MIN_AIR) { this.stage = 'done'; return; }
      this.squareLaunch = Math.abs(p.vertLatVel) < SQUARE_DRIFT;
      this.target = this.computeLandingYaw();
      this.start = wrap(this.squareLaunch ? this.target + Math.PI : p.visualYaw);
      const away = wrap(this.target - p.visualYaw);
      if (Math.abs(away) < DONE) { this.stage = 'done'; return; }
      this.sign = away >= 0 ? 1 : -1;
      this.startDelta = Math.abs(away);
      this.turnTotal = Math.max(.18, landT - FINISH_BEFORE);
      this.airTime = 0;
      this.stage = 'turning';
      this.began = true;
      this.count++;
    }

    // Unspun graceful vert turnaround toward the predicted landing heading.
    const raw = wrap(this.target - p.visualYaw);
    let left: number, way: number;
    if (this.squareLaunch) {
      left = raw * this.sign;
      if (left < 0) left += Math.PI * 2;
      way = this.sign;
    } else {
      left = Math.abs(raw);
      way = Math.sign(raw) || this.sign;
    }
    if (left < DONE || left > Math.PI * 2 - DONE) {
      this.hold(p.visualYaw, dt);
      if (this.squareLaunch) this.flipFor(p.visualYaw);
      if ('airTurnLead' in p) p.airTurnLead = 0;
      return;
    }

    const timeLeft = Math.max(this.timeToLand() - FINISH_BEFORE, .05);
    const maxRate = this.startDelta > FASTEST * Math.max(this.turnTotal, .1) ? HURRIED : FASTEST;
    // Shopify-style smooth ease-in/out through the air arc (gentle out of takeoff,
    // smooth flow through apex, finishing cleanly 0.15 s before touchdown).
    const total = Math.max(this.airTime + timeLeft, .15);
    const pNow = Math.min(1, this.airTime / total);
    const pNext = Math.min(1, (this.airTime + dt) / total);
    const easedTarget = this.startDelta * shopifyEaseTurn(pNext, .45);
    const easedDelta = Math.max(0, easedTarget - this.turned);
    const steady = left * Math.min(1, dt / timeLeft);
    // Blend toward steady catch-up near landing so we always finish flush on time.
    const blend = smoothS((pNow - .55) / .35);
    let step = Math.min(left, Math.min(maxRate * dt, easedDelta * (1 - blend) + steady * blend));
    if (step < steady * .45) step = Math.min(left, Math.min(maxRate * dt, steady));

    this.turned = Math.max(0, this.turned + (way === this.sign ? step : -step));
    this.hold(p.visualYaw + way * step, dt);
    if (this.squareLaunch) this.flipFor(p.visualYaw);
    if ('airTurnLead' in p) {
      p.airTurnLead = !p.grabbing && p.flipT <= 0 && !p.specialGrab
        ? THREE.MathUtils.clamp(this.turnRate / FASTEST, -1, 1)
        : 0;
    }
  }

  /** Reverse travel heading on square launches once past 90° so touchdown reads forward. */
  private flipFor(yaw: number): void {
    const p = this.player as any, down = Math.abs(wrap(yaw - this.target)) < Math.PI / 2;
    if (down === this.flipped) return;
    p.axisF.negate(); p.axisL.negate();
    this.flipped = down;
  }

  /** Restore saved `prevPos` travel and keep the turn's drawn heading. */
  afterStep(): void {
    const p = this.player as any, held = this.held;
    if (this.travel) { p.prevPos.set(this.travel.x, this.travel.y, this.travel.z); this.travel = null; }
    this.held = null;
    this.stepping = false;
    if (held === null || p.isBailing || p.loopRide || this.onAWall() || this.flyingIn && p.grounded) return;
    if (p.state !== 'air' && !(p.grounded && p.state === 'ride')) return;
    p.visualYaw = held;
  }

  /** The turn so far this air (radians), for the browser checks. */
  get angle(): number { return this.turned; }
  /** True while `AirTurn` is actively owning `visualYaw`. */
  get active(): boolean { return this.stage === 'turning' || this.stage === 'returning'; }
}

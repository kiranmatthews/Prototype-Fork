import * as THREE from 'three';
import {CONST, TUNING} from '../tuning';
import type {Input} from '../input';

/** Shopify finishes the turn this long before the board lands (its `lHe`)... */
const FINISH_BEFORE = .15;
/** ...turns no faster than this (radians a second; its 360 deg/s)... */
const FASTEST = Math.PI * 2;
/** ...and stops within half a degree of the half turn. */
const DONE = Math.PI / 360;
/** Sideways drift along the coping (his metres a second) past which the
 * engine faces him along the coping itself, and would undo the turn. */
const DRIFT = 1.5;
/** The stick this far out is the player's own spin. */
const SPIN = .3;
/** The engine eases the drawn heading toward his travel in the air at this rate (1/s) once he crosses
 * the ground faster than this (his metres a second). */
const EASE = {rate: 14, from: 1.5};

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** What a spine crossing or an exit over the lip is doing, as the turn needs it. */
export interface SpineMove {
  /** The way he lands riding, once a crossing is under way or an exit armed, until he lands. */
  readonly heading: {x: number; z: number} | null;
  /** A crossing or the exit's carry is under way: it sets his travel itself. */
  readonly steering: boolean;
  /** Seconds until the crossing lands on the far wall, while one is under way. */
  readonly landsIn: number | null;
}

/** Shopify's half turn in a vert air, for BoneMan.
 *
 * In a vert air Shopify's skater keeps its board on the wall and turns its
 * heading half round about the wall's normal, at one steady rate that ends
 * 0.15 s before the board lands, worked out from the time it will land
 * (its `assistLandingTurn`). It comes back down the wall facing down it,
 * having turned through the air. BoneMan's engine never turns him: he faces
 * up the wall through the apex and comes down backwards, and at touchdown the
 * engine relabels the landing a fakie and swings the deck end for end in one
 * tick.
 *
 * Here his drawn heading, the engine's own presentation yaw, turns at
 * Shopify's rate over the air, the shorter way round, to face down the wall
 * into the bowl, so he arrives facing the way he will ride. Once he faces more
 * down the wall than up it, his travel heading is reversed with him, so the
 * touchdown is read as forward and nothing is relabelled. The landing judge
 * and the score never read the drawn heading: a grab held through it is
 * untouched.
 *
 * Shopify aims its turn at the surface it will land on, so when the landing
 * changes the turn changes with it. A spine crossing or an exit over the lip
 * lands him facing the way he flies, so the turn comes back round to that
 * heading at the same steady rate, done before the far wall or the ground,
 * and holds it there until he lands: down the far wall, or out over the lip,
 * not each tick's travel, which over a crossing his drift along the coping
 * turns toward the coping.
 * A spin of the player's own, a special grab or a flip takes the turn back
 * out to the heading he turned from, so the spin is the player's alone,
 * scored and judged as it always was. Through the turn and its return the
 * drawn heading is the turn's alone: the engine eases it toward his travel in
 * the air, which on the first ticks of the hang is the coping re-seating him
 * and over a crossing is the flight, and that easing is taken back out after
 * each step. Airs too short to finish the turn and airs drifting along the
 * coping are left to the engine. */
export class AirTurn {
  /** Turned so far this air (radians), which way, the drawn heading it ends on and the one it began from. */
  private turned = 0;
  private sign = 1;
  private target = 0;
  private start = 0;
  /** This air's turn: not yet decided, turning, coming back round, or over (handed back, or never begun). */
  private stage: 'none' | 'turning' | 'returning' | 'done' = 'none';
  /** What it comes back round to: the heading it began from, or the way he now flies. */
  private aim: 'start' | 'travel' = 'start';
  /** His travel heading is reversed for the turn. */
  private flipped = false;
  /** Ticks into this air, and whether the half turn began in it. */
  private ticks = 0;
  private began = false;
  /** The drawn heading the turn set before the engine's step, kept through it, and the step under way. */
  private held: number | null = null;
  private stepping = false;
  /** Turns made, for the browser checks. */
  count = 0;

  constructor(private readonly player: unknown, private readonly spine: SpineMove) {}

  /** The time to the board landing back on the wall (s). */
  private timeToLand(): number {
    const p = this.player as any, g = TUNING.pipeAirGravity;
    return (p.vVel + Math.sqrt(Math.max(0, p.vVel * p.vVel + 2 * g * Math.max(0, p.pos.y - p.vertAnchor.y)))) / g;
  }

  /** Put the reversed travel heading back the way the engine left it. */
  private unflip(): void {
    const p = this.player as any;
    if (!this.flipped) return;
    p.axisF.negate(); p.axisL.negate();
    this.flipped = false;
  }

  /** Come back round: to the heading the turn began from, or, over a
   * crossing or out over the lip, to the way he flies. */
  private comeBack(aim: 'start' | 'travel'): void {
    // A crossing sets his travel heading itself: put back, it flew the
    // crossing's first tick backwards. An armed exit, a spin or a flip has the
    // engine's own heading back.
    if (aim === 'travel' && this.spine.steering) this.flipped = false; else this.unflip();
    this.aim = aim;
    this.stage = 'returning';
    // (with no turn made, neither way round is the way back)
    if (!this.began) this.sign = 0;
  }

  /** Set the drawn heading for this tick and keep it through the engine's step.
   * While a crossing or the exit's carry sets his travel, the engine's easing
   * toward it is known ahead: it is handed the heading that its easing turns
   * onto this one, so the rig is drawn on it, not a step toward his travel. */
  private lead(yaw: number): void {
    const p = this.player as any;
    let set = yaw;
    if (this.spine.steering) {
      const vx = p.axisF.x * p.speed, vz = p.axisF.z * p.speed, k = Math.min(1, EASE.rate * CONST.fixedStep);
      if (k < 1 && vx * vx + vz * vz > EASE.from * EASE.from) {
        // Handed T - off / (1 - k) for travel T, its easing ends on `yaw`. That is kept well short of the
        // far side of his travel, where its easing would go the other way round: a heading far off his
        // travel is drawn a little toward it for a tick or two instead.
        const travel = Math.atan2(vx, vz) - Math.PI, off = wrap(travel - yaw);
        set = travel - THREE.MathUtils.clamp(off / (1 - k), -.9 * Math.PI, .9 * Math.PI);
      }
    }
    p.visualYaw = set;
    this.held = yaw;
  }

  /** One tick of the way back round, at Shopify's rate. */
  private stepBack(dt: number): void {
    const p = this.player as any;
    let to = this.start, time: number | null = null;
    if (this.aim === 'travel') {
      const h = this.spine.heading ?? p.axisF;
      if (Math.hypot(h.x, h.z) > 1e-6) to = Math.atan2(h.x, h.z) - Math.PI;
      time = this.spine.landsIn;
    } else if (p.vertAir) time = this.timeToLand();
    // The shorter way round, or back the way it came when the two are close.
    let d = wrap(to - p.visualYaw);
    if (this.sign !== 0 && Math.abs(d) > .9 * Math.PI && Math.sign(d) === this.sign) d -= this.sign * Math.PI * 2;
    let step = Math.min(Math.abs(d), FASTEST * dt);
    if (time !== null) {
      // Shopify's steady rate, done in time, no faster than its 360 degrees a second; over a crossing
      // made too late for that to bring him round before the far wall, up to half as fast again.
      const left = time - FINISH_BEFORE;
      const most = this.aim === 'travel' ? THREE.MathUtils.clamp(Math.abs(d) / Math.max(left, dt), FASTEST, FASTEST * 1.5) : FASTEST;
      step = Math.min(Math.abs(d) * Math.min(1, dt / Math.max(left, .05)), most * dt);
    }
    this.turned = Math.max(0, this.turned - step);
    // (over a crossing or out over the lip it is held on that heading until he lands)
    if (Math.abs(d) - step < DONE && this.aim === 'start') this.stage = 'done';
    this.lead(p.visualYaw + Math.sign(d) * step);
  }

  /** A crossing or the exit's carry has set off inside the engine's step, on
   * the release: from this tick the turn takes him onto the way he lands, and
   * he is drawn on it rather than eased a step toward the flight. (Set off
   * before the turn's own step this tick, the turn takes it up there.) */
  flyBegan(): void {
    if (!this.stepping) return;
    const p = this.player as any, yaw = this.held ?? p.visualYaw;
    this.comeBack('travel');
    this.lead(yaw);
  }

  /** Run before the engine's step. */
  beforeStep(input: Input): void {
    const p = this.player as any, dt = CONST.fixedStep;
    this.held = null;
    this.stepping = true;
    const air = p.vertAir && p.pipeHang && !p.grounded && p.state === 'air' && p.freeSkate && p.airFromSkate && !p.isBailing;
    if (!air) {
      // Out over the lip on the exit's carry, or the hang ended in the air
      // some other way mid turn: the heading comes round to the way he flies
      // and is held on it until he lands, rather than left to the engine to
      // swing round.
      if (!p.grounded && !p.isBailing && p.state === 'air' &&
        (this.stage === 'turning' || this.stage === 'returning' || this.spine.steering)) {
        if (this.stage !== 'returning' || this.aim !== 'travel') { this.flipped = false; this.aim = 'travel'; this.stage = 'returning'; }
        if (!this.began) this.sign = 0;
        this.stepBack(dt);
        return;
      }
      // (on the ground the engine eases what is left of the turn on at its own rate)
      this.stage = 'none'; this.turned = 0; this.flipped = false; this.ticks = 0; this.began = false;
      return;
    }
    this.ticks++;
    const flying = this.spine.heading !== null;
    // A crossing under way holds him on its line whether he had begun to turn or not.
    if (this.spine.steering && (this.stage === 'none' || this.stage === 'done')) this.comeBack('travel');
    if (this.stage === 'done') return;
    if (this.stage === 'returning') {
      // An armed exit lost before it began (he fell back past the coping): he
      // lands on the wall he left after all, so he turns to face down it again.
      if (this.aim === 'travel' && !flying) this.stage = this.began ? 'turning' : 'done';
      else { this.stepBack(dt); return; }
      if (this.stage === 'done') return;
    }
    // (the stick on a release tick aims the release, not a spin)
    const releasing = input.jumpPressed || input.jumpReleased;
    const spinning = p.grabSpinAngle !== 0 || !releasing && Math.abs(input.moveX) > SPIN && !p.sideOnSpinLatch;
    const drifting = Math.abs(p.vertLatVel) >= DRIFT;
    if (this.stage === 'turning') {
      if (flying) { this.comeBack('travel'); this.stepBack(dt); return; }
      if (spinning || p.specialGrab || p.flipT > 0) { this.comeBack('start'); this.stepBack(dt); return; }
      // (drifting along the coping, the engine faces him along it)
      if (drifting) { this.unflip(); this.stage = 'done'; return; }
    }
    if (this.stage === 'none') {
      // From the tick after the launch, which still carries his travel across the lip.
      if (this.ticks < 2) return;
      if (spinning || flying || p.specialGrab || drifting || p.flipT > 0 || p.vVel <= 0) { this.stage = 'done'; return; }
      // Only where the whole half turn fits before the landing at Shopify's fastest.
      if (this.timeToLand() - FINISH_BEFORE < Math.PI / FASTEST) { this.stage = 'done'; return; }
      // Facing down the wall: the engine's drawn heading for travel into the bowl.
      this.target = wrap(Math.atan2(p.vertNormal.x, p.vertNormal.z) - Math.PI);
      this.start = p.visualYaw;
      const away = wrap(this.target - p.visualYaw);
      this.sign = away >= 0 ? 1 : -1;
      this.stage = 'turning';
      this.began = true;
      this.count++;
    }
    // What is left of the turn, the chosen way round.
    let left = wrap(this.target - p.visualYaw) * this.sign;
    if (left < 0) left += Math.PI * 2;
    if (left < DONE || left > Math.PI * 2 - DONE) { this.lead(p.visualYaw); return; }
    const step = Math.min(left * Math.min(1, dt / Math.max(this.timeToLand() - FINISH_BEFORE, .05)), FASTEST * dt);
    this.turned += step;
    if (!this.flipped && left - step < Math.PI / 2) { p.axisF.negate(); p.axisL.negate(); this.flipped = true; }
    this.lead(p.visualYaw + this.sign * step);
  }

  /** Run after the engine's step: the engine's easing of the drawn heading
   * toward his travel in the air is taken back out while the turn has it. */
  afterStep(): void {
    const p = this.player as any, held = this.held;
    this.held = null;
    this.stepping = false;
    if (held === null || p.grounded || p.isBailing || p.state !== 'air' || p.loopRide) return;
    // (a wall plant faces him to the wall and out of it itself)
    if (p.wallPlantStickT > 0 || p.wallPlantSeatW > 0 || p.wallPlantSoleW > 0 || p.wallPlantPerchW > 0 ||
      p.wallPlantAge >= 0 && p.wallPlantAge < .3) return;
    p.visualYaw = held;
  }

  /** The turn so far this air (radians), for the browser checks. */
  get angle(): number { return this.turned; }
}

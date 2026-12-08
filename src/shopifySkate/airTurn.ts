import {CONST, TUNING} from '../tuning';
import type {Input} from '../input';

/** Shopify finishes the turn this long before the board lands (its `lHe`)... */
const FINISH_BEFORE = .15;
/** ...turns no faster than this (radians a second; its 360 deg/s)... */
const FASTEST = Math.PI * 2;
/** ...or half as fast again, coming round to a landing that changed too late for that... */
const HURRIED = FASTEST * 1.5;
/** ...and stops within half a degree of the half turn. */
const DONE = Math.PI / 360;
/** Sideways drift along the coping (his metres a second) past which the
 * engine faces him along the coping itself, and would undo the turn. */
const DRIFT = 1.5;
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
 * lands him facing the way he lands riding, down the far wall or out over the
 * lip, so his heading comes round to that at the same steady rate (half as
 * fast again for a release too late for that), done before the far wall or
 * the ground, and is held there until he lands, whether he had begun to turn
 * or not; not left to each tick's travel, which over a crossing his drift
 * along the coping turns toward the coping. What is not round by touchdown
 * goes on round on the ground at that rate. A spin of the player's own is
 * drawn on top of the heading and lands on the half turn it snaps to, so
 * through it the turn makes for facing down the wall less those half turns:
 * up the wall under a half turn of his, down it under none or a whole one, and
 * the two together land him facing down it. The spin is his alone, scored and
 * judged as it always was. A special grab or a flip takes the turn back out to
 * facing up the wall where that fits before the landing; later in the air the
 * turn goes on to its end instead, and the landing still reads forward.
 *
 * Through the turn the drawn heading is the turn's alone. The engine turns it
 * toward his travel over the last tick, in the air and on a board on the
 * ground, which on the first ticks of the hang is the coping re-seating him
 * and over a crossing is the flight. Just before it does, that travel is
 * pointed along the turn's heading, as long as it was, so its easing leaves
 * the heading where the turn put it and the rig, the board and the skull are
 * drawn on it; how far he went is untouched for everything else that reads
 * it, and the travel is put back after the step. The step he lands in is the
 * engine's: it folds a spin into the heading there, and may relabel the
 * landing. Airs too short to finish the turn and airs drifting along the
 * coping are left to the engine. */
export class AirTurn {
  /** Turned so far this air (radians), which way, the drawn heading it ends on and the one it began from. */
  private turned = 0;
  private sign = 1;
  private target = 0;
  private start = 0;
  /** This air's turn: not yet decided, turning, coming back round, or over (handed back, or never begun). */
  private stage: 'none' | 'turning' | 'returning' | 'done' = 'none';
  /** What it comes back round to: facing up the wall, or the way he lands riding. */
  private aim: 'start' | 'travel' = 'start';
  /** His travel heading is reversed for the turn. */
  private flipped = false;
  /** Ticks into this air, whether the half turn began in it, and how long it has gone on round on the ground. */
  private ticks = 0;
  private began = false;
  private grounded = 0;
  /** The drawn heading the turn set for this step, the step under way, and his travel as it was before it was pointed along that heading. */
  private held: number | null = null;
  private stepping = false;
  private travel: {x: number; z: number} | null = null;
  /** In the air as the step began: a step he lands in is the engine's (it folds a spin into the heading, and may relabel the landing). */
  private flyingIn = false;
  /** Turns made, for the browser checks. */
  count = 0;

  constructor(private readonly player: unknown, private readonly spine: SpineMove) {}

  /** Let go of any turn under way: the runtime calls this wherever it places him (his travel heading is set
   * afresh there), so a take starts from the same state. */
  restart(): void {
    this.stage = 'none'; this.aim = 'start'; this.turned = 0; this.sign = 1; this.target = this.start = 0;
    this.flipped = false; this.ticks = 0; this.began = false; this.grounded = 0;
    this.held = null; this.stepping = false; this.travel = null; this.flyingIn = false;
  }

  /** Hook the engine's facing. Installed after the line-up through board airs, so it runs last before the facing. */
  install(): void {
    const p = this.player as any, own = p.updateSurfaceAlignment;
    if (typeof own !== 'function') return;
    p.updateSurfaceAlignment = (dt: number) => { own.call(p, dt); this.beforeFacing(); };
  }

  /** The time to the board landing back on the wall (s). */
  private timeToLand(): number {
    const p = this.player as any, g = TUNING.pipeAirGravity;
    return (p.vVel + Math.sqrt(Math.max(0, p.vVel * p.vVel + 2 * g * Math.max(0, p.pos.y - p.vertAnchor.y)))) / g;
  }

  /** A wall ride or a wall plant faces him to the wall and out of it itself. */
  private onAWall(): boolean {
    const p = this.player as any;
    return p.wallriding || p.wallPlantStickT > 0 || p.wallPlantSeatW > 0 || p.wallPlantSoleW > 0 || p.wallPlantPerchW > 0 ||
      p.wallPlantAge >= 0 && p.wallPlantAge < .3;
  }

  /** Put the reversed travel heading back the way the engine left it. */
  private unflip(): void {
    const p = this.player as any;
    if (!this.flipped) return;
    p.axisF.negate(); p.axisL.negate();
    this.flipped = false;
  }

  /** Come back round: to facing up the wall, or, over a crossing or out over
   * the lip, to the way he lands riding. */
  private comeBack(aim: 'start' | 'travel'): void {
    // A crossing or the exit's carry sets his travel heading itself: put back,
    // it flew the crossing's first tick backwards. An armed exit, a spin or a
    // flip has the engine's own heading back.
    if (aim === 'travel' && this.spine.steering) this.flipped = false; else this.unflip();
    this.aim = aim;
    this.stage = 'returning';
    // (with no turn made, neither way round is the way back)
    if (!this.began) this.sign = 0;
  }

  /** The drawn heading for this step, kept through it. */
  private hold(yaw: number): void {
    (this.player as any).visualYaw = yaw;
    this.held = yaw;
  }

  /** One tick of the way back round, at Shopify's rate, done in time for the landing where that is known. */
  private stepBack(dt: number): void {
    const p = this.player as any;
    let to = this.start, time: number | null = null;
    if (this.aim === 'travel') {
      const h = this.spine.heading ?? p.axisF;
      if (Math.hypot(h.x, h.z) > 1e-6) to = Math.atan2(h.x, h.z) - Math.PI;
      time = this.spine.landsIn;
    } else if (p.vertAir) time = this.timeToLand();
    let d = wrap(to - p.visualYaw);
    // Back the way it came when the two ways round are close, unless his travel is set for him: the way the
    // other way round takes him through facing straight back from it.
    if (!this.spine.steering && this.sign !== 0 && Math.abs(d) > .9 * Math.PI && Math.sign(d) === this.sign) d -= this.sign * Math.PI * 2;
    let step = Math.min(Math.abs(d), (this.aim === 'travel' ? HURRIED : FASTEST) * dt);
    if (time !== null) {
      // Shopify's steady rate, done in time, no faster than its 360 degrees a second; coming round to the
      // way he lands riding too late for that, up to half as fast again.
      const left = time - FINISH_BEFORE;
      const most = this.aim === 'travel' ? Math.min(Math.max(Math.abs(d) / Math.max(left, dt), FASTEST), HURRIED) : FASTEST;
      step = Math.min(Math.abs(d) * Math.min(1, dt / Math.max(left, .05)), most * dt);
    }
    this.turned = Math.max(0, this.turned - step);
    const round = Math.abs(d) - step < DONE;
    // (over a crossing or out over the lip it is held on that heading until he lands)
    if (round && (this.aim === 'start' || p.grounded)) this.stage = 'done';
    this.hold(p.visualYaw + Math.sign(d) * step);
  }

  /** A crossing or the exit's carry has set off inside the engine's step, on
   * the release: from this tick the turn takes him onto the way he lands, and
   * he is drawn on it. (Set off before the turn's own step this tick, the turn
   * takes it up there.) */
  flyBegan(): void {
    if (!this.stepping) return;
    const p = this.player as any, yaw = this.held ?? p.visualYaw;
    this.comeBack('travel');
    this.hold(yaw);
  }

  /** Inside the engine's step, just before its facing: his travel over the
   * last tick is pointed along the turn's heading, as long as it was. */
  private beforeFacing(): void {
    const p = this.player as any, held = this.held;
    if (held === null || p.isBailing || p.loopRide || this.onAWall() || this.flyingIn && p.grounded) return;
    p.visualYaw = held;
    const vx = p.pos.x - p.prevPos.x, vz = p.pos.z - p.prevPos.z, length = Math.hypot(vx, vz);
    if (length < 1e-9) return;
    this.travel ??= {x: p.prevPos.x, z: p.prevPos.z};
    // (the engine draws travel (x, z) facing atan2(x, z) - PI)
    p.prevPos.x = p.pos.x + Math.sin(held) * length;
    p.prevPos.z = p.pos.z + Math.cos(held) * length;
  }

  /** Run before the engine's step. */
  beforeStep(input: Input): void {
    const p = this.player as any, dt = CONST.fixedStep;
    this.held = null;
    this.stepping = true;
    this.flyingIn = !p.grounded;
    const air = p.vertAir && p.pipeHang && !p.grounded && p.state === 'air' && p.freeSkate && p.airFromSkate && !p.isBailing;
    if (!air) {
      const airborne = !p.grounded && !p.isBailing && p.state === 'air';
      // A wall ride or a wall plant takes him over: the engine faces him.
      if ((this.stage === 'turning' || this.stage === 'returning') && this.onAWall()) { this.unflip(); this.stage = 'done'; return; }
      // Out over the lip on the exit's carry, or the hang ended in the air
      // some other way mid turn: the heading comes round to the way he flies
      // and is held on it until he lands, rather than left to the engine to
      // swing round.
      if (airborne && (this.stage === 'turning' || this.stage === 'returning' || this.spine.steering)) {
        if (this.stage !== 'returning' || this.aim !== 'travel') { this.flipped = false; this.aim = 'travel'; this.stage = 'returning'; }
        if (!this.began) this.sign = 0;
        this.grounded = 0;
        this.stepBack(dt);
        return;
      }
      // Down on the board with the way he rides not yet come round to: it goes on round at the turn's rate a
      // little longer, rather than swung round at the engine's.
      if (p.grounded && p.state === 'ride' && p.freeSkate && !p.isBailing && this.stage === 'returning' && this.aim === 'travel' &&
        this.grounded < ON_THE_GROUND) {
        this.grounded += dt;
        this.stepBack(dt);
        return;
      }
      // (on the ground the engine eases what is left of the turn on at its own rate)
      this.stage = 'none'; this.turned = 0; this.flipped = false; this.ticks = 0; this.began = false; this.grounded = 0;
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
      if (!spinning && (p.specialGrab || p.flipT > 0)) {
        // Back to facing up the wall where that fits before the landing at Shopify's rate; later in the air,
        // on to the end of the turn instead, and the landing still reads forward.
        const back = Math.abs(wrap(this.start - p.visualYaw));
        if (back <= FASTEST * Math.max(0, this.timeToLand() - FINISH_BEFORE)) { this.comeBack('start'); this.stepBack(dt); return; }
      }
      // (drifting along the coping, the engine faces him along it)
      else if (!spinning && drifting) { this.unflip(); this.stage = 'done'; return; }
    }
    if (this.stage === 'none') {
      // From the tick after the launch, which still carries his travel across the lip.
      if (this.ticks < 2) return;
      if (spinning || flying || p.specialGrab || drifting || p.flipT > 0 || p.vVel <= 0) { this.stage = 'done'; return; }
      // Only where the whole half turn fits before the landing at Shopify's fastest.
      if (this.timeToLand() - FINISH_BEFORE < Math.PI / FASTEST) { this.stage = 'done'; return; }
      // Facing down the wall: the engine's drawn heading for travel into the bowl; it began facing up it.
      this.target = wrap(Math.atan2(p.vertNormal.x, p.vertNormal.z) - Math.PI);
      this.start = wrap(this.target + Math.PI);
      const away = wrap(this.target - p.visualYaw);
      this.sign = away >= 0 ? 1 : -1;
      this.stage = 'turning';
      this.began = true;
      this.count++;
    }
    // A spin of his own is drawn on top of the heading and lands on the half turn it snaps to: the turn makes
    // for facing down the wall less those half turns, so the two together land him facing down it (up the
    // wall under a half turn of his, down it under none or a whole one). What is left, the chosen way round
    // toward facing down the wall, the shorter way back toward facing up it.
    const odd = Math.abs(Math.round(p.grabSpinAngle / Math.PI)) % 2 === 1;
    let left: number, way: number;
    if (odd) { const d = wrap(this.start - p.visualYaw); left = Math.abs(d); way = Math.sign(d); }
    else { left = wrap(this.target - p.visualYaw) * this.sign; if (left < 0) left += Math.PI * 2; way = this.sign; }
    if (left < DONE || left > Math.PI * 2 - DONE) { this.hold(p.visualYaw); this.flipFor(p.visualYaw); return; }
    const step = Math.min(left * Math.min(1, dt / Math.max(this.timeToLand() - FINISH_BEFORE, .05)), FASTEST * dt);
    this.turned = Math.max(0, this.turned + way * this.sign * step);
    this.hold(p.visualYaw + way * step);
    this.flipFor(p.visualYaw);
  }

  /** His travel heading reversed while he faces more down the wall than up it, and the engine's own while he
   * faces more up it: the touchdown is read forward either way, with a half turn of his own judged on top. */
  private flipFor(yaw: number): void {
    const p = this.player as any, down = Math.abs(wrap(yaw - this.target)) < Math.PI / 2;
    if (down === this.flipped) return;
    p.axisF.negate(); p.axisL.negate();
    this.flipped = down;
  }

  /** Run after the engine's step: his travel put back as it was, and the
   * turn's heading kept where the engine's step could still have moved it. */
  afterStep(): void {
    const p = this.player as any, held = this.held;
    if (this.travel) { p.prevPos.x = this.travel.x; p.prevPos.z = this.travel.z; this.travel = null; }
    this.held = null;
    this.stepping = false;
    if (held === null || p.isBailing || p.loopRide || this.onAWall() || this.flyingIn && p.grounded) return;
    if (p.state !== 'air' && !(p.grounded && p.state === 'ride')) return;
    p.visualYaw = held;
  }

  /** The turn so far this air (radians), for the browser checks. */
  get angle(): number { return this.turned; }
}

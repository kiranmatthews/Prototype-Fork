import * as THREE from 'three';
import {CONST, TUNING} from '../tuning';
import type {Input} from '../input';
import {legacyHillRideReplay} from '../boardRulesPolicy';

/** Below this speed, his metres a second, the engine turns a stalled climb
 * down the fall line. */
const TURN = 2;
/** Climbing at least this steeply (the sine of his climb), he is going up the wall. */
const CLIMBING = .05;
/** At or below this normal height the wall leans over him. */
const UPRIGHT = .02;
/** Seconds in which a stick still held up the wall does not brake the roll
 * back, as after the engine's own fakie drop in. */
const GRACE = .4;
/** A stick held further over than this is held. Held through the stop and
 * turned less than this (radians), it is still the climb's, for at most
 * `STALE` seconds. */
const STICK = .3, TURNED = Math.PI / 4, STALE = 3;

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Shopify's roll back down a wall too steep to climb.
 *
 * BoneMan's board keeps its speed along its heading, never below zero, so the
 * engine turns a stalled climb round before it stops. Below 2 of his metres a
 * second it swings his heading down the fall line, puts him back at 1.5 m/s
 * and turns him to face down the wall in an eighth of a second, a kick turn
 * at the top of every wall. Shopify's skater slows to a stop on the wall and
 * rolls back down it riding backwards.
 *
 * While he climbs a transition slower than that turn, the engine is handed its
 * turning speed for its step and his own is kept: whatever the step takes off
 * the engine's speed, gravity, friction or a brake, it takes off his, and he
 * travels at his own pace. When his speed runs out he rolls back down fakie,
 * the stance turned and the facing kept as the engine does for a fakie drop
 * in, and the engine's own turn waits until he has its speed again.
 *
 * The stick is read through his camera, which follows his travel but slowly
 * from a standstill. A stick held up the wall through the stop first read as
 * the engine's pull-back brake, and then, as the camera came round, as a carve
 * that took him back up the wall. A stick held through the stop is the climb's
 * and is left out until it is let go or moved, so he rolls down the fall line.
 *
 * The main game asks for `hills` too: there a climb that runs out of speed up
 * any slope rolls back down it the same way, as Shopify's own skater does,
 * unless he keeps pushing up a slope he could run on (`pushClimbing`). The Shopify page keeps it to its walls. */
export class WallRollBack {
  /** His own speed while the engine is handed its turning speed. */
  private own: number | null = null;
  private handed = 0;
  private rolling = false;
  /** The stick held through the stop, and how long it has been held since; null when there is none. */
  private stale: {x: number; y: number; t: number} | null = null;
  /** The stick left out of this step, given back after it. */
  private kept: {input: Input; x: number; y: number} | null = null;
  private readonly from = new THREE.Vector3();
  /** Roll backs made, for the browser checks. */
  count = 0;

  constructor(private readonly player: unknown, private readonly options: {hills?: boolean} = {}) {}

  /** Rolling back down from a climb that ran out of speed, not yet at the engine's own pace. */
  get rollingBack(): boolean { return this.rolling; }

  /** Ordinary hills follow the board's line. Authored vert and pipes keep
   * their wall-relative pump and return, even on their gentler sections. */
  get onHill(): boolean {
    const hit = (this.player as any).groundHit;
    return !!this.options.hills && !legacyHillRideReplay() && !!hit && !hit.vert && !hit.halfpipe &&
      !hit.mesh?.userData.pipeTransition && !hit.name.startsWith('halfpipe') && !hit.gravityTrack && !hit.slipGravity;
  }

  /** Clear in-progress rollback and stale-stick memory on respawn, warp, or level change. */
  restart(): void {
    this.own = null; this.handed = 0; this.rolling = false; this.stale = null; this.kept = null;
  }

  /** On a transition (or, with `hills`, any slope), his wheels on it, the wall not yet over him. */
  private onWall(): boolean {
    const p = this.player as any, n = p.rideNormal;
    if (!p.freeSkate || !p.grounded || p.state !== 'ride' || p.isBailing || !p.groundHit) return false;
    if (n.y <= UPRIGHT || n.y >= .995) return false;
    return this.options.hills === true || p.groundHit.mesh?.userData.pipeTransition === true || n.y < TUNING.steepStand;
  }

  /** On a halfpipe the course crosses from lip to lip (the main game's side-on pipes). */
  private acrossPipe(): boolean {
    return (this.player as any).groundHit?.halfpipe?.sideOn === true;
  }

  /** Leave out a stick still held from the climb. */
  private leaveStale(input: Input): void {
    const stale = this.stale;
    if (!stale) return;
    const p = this.player as any, x = input.moveX, y = input.moveY, held = Math.hypot(x, y);
    if (p.downhill?.onRoad) { this.stale = null; return; } // (on a hill road the stick held back is his brake)
    stale.t += CONST.fixedStep;
    const turned = held > STICK ? Math.abs(wrap(Math.atan2(x, y) - Math.atan2(stale.x, stale.y))) : Math.PI;
    if (turned > TURNED || stale.t > STALE || !p.freeSkate || p.isBailing || this.acrossPipe()) { this.stale = null; return; }
    this.kept = {input, x, y};
    input.moveX = input.moveY = 0;
  }

  beforeStep(input: Input): void {
    const p = this.player as any;
    this.handed = 0;
    this.kept = null;
    this.leaveStale(input);
    if (!this.onWall()) { this.own = null; this.rolling = false; return; }
    if (this.rolling) {
      if (p.speed < TURN) p.pipeFlipCd = Math.max(p.pipeFlipCd, .1);
      else this.rolling = false;
      return;
    }
    // Enough over the turn that one step's slowing, the wall and a brake
    // together, cannot take the engine under it.
    const handed = TURN + Math.max(.5, (TUNING.groundGravity + TUNING.turnaround) * CONST.fixedStep * 1.25);
    const own = this.own ?? p.speed;
    // A sustained push already has its own minimum speed.
    if (p.lastTy <= CLIMBING || own >= handed || (this.options.hills && p.pushClimbing)) { this.own = null; return; }
    this.own = own;
    this.handed = handed;
    p.speed = handed;
    this.from.copy(p.pos);
  }

  /** True when he turned to roll back this step. */
  afterStep(): boolean {
    const kept = this.kept;
    if (kept) { kept.input.moveX = kept.x; kept.input.moveY = kept.y; this.kept = null; }
    const p = this.player as any, handed = this.handed, own = this.own;
    this.handed = 0;
    if (!handed || own === null) return false;
    // Off the wall, airborne or turned some other way, his own speed carries on.
    if (!p.grounded || p.state !== 'ride' || !p.freeSkate || p.isBailing) {
      p.speed = Math.min(p.speed, own);
      // Crawling over the coping, the hang is his own speed's, and never less
      // than the engine's pop for a gentle arrival.
      if (p.vertAir) {
        const share = own / handed;
        p.vVel = Math.max(Math.min(p.vVel, TUNING.pipePop), p.vVel * share);
        p.vertLatVel *= share;
      }
      this.own = null;
      return false;
    }
    const lost = handed - p.speed, travelled = (handed + p.speed) / 2;
    // The rider can start pushing again on the very last slow tick. Apply
    // the push floor to the real speed as well as the one lent to the engine.
    const next = this.onHill && p.pushClimbing
      ? Math.max(own - lost, Math.min(p.speed, TUNING.climbHoldSpeed))
      : own - lost;
    if (next > 0 || lost <= 1e-6) {
      // He climbs on at his own pace.
      const k = travelled > 1e-6 ? (own + Math.max(0, next)) / 2 / travelled : 0;
      p.pos.sub(this.from).multiplyScalar(k).add(this.from);
      p.speed = Math.max(0, next);
      this.own = p.speed;
      return false;
    }
    // He stops on the wall in this step and starts back down it: up the wall
    // until his speed runs out, and down it with what gravity gives back.
    p.pos.sub(this.from).multiplyScalar(travelled > 1e-6 ? (own * own - next * next) / (2 * lost * travelled) : 0).add(this.from);
    const n = p.rideNormal, across = Math.hypot(n.x, n.z);
    if (this.onHill) {
      // Reverse both axes so an oblique approach retraces its own line.
      p.axisF.negate();
      p.axisL.negate();
    } else if (across > 1e-4) {
      const x = n.x / across, z = n.z / across, along = -z * p.axisF.x + x * p.axisF.z;
      p.axisF.set(x - z * along, 0, z + x * along).normalize();
      p.axisL.set(p.axisF.z, 0, -p.axisF.x);
    }
    const stance = p.stance;
    p.stance = -stance;
    p.visualYaw = wrap(p.visualYaw + stance * Math.PI * p.sidePose);
    p.speed = -next;
    p.pipeFlipCd = Math.max(p.pipeFlipCd, .3);
    p.pipeLandGraceT = Math.max(p.pipeLandGraceT, GRACE);
    this.own = null;
    this.rolling = true;
    // The stick held now is the climb's.
    // (Across a pipe the course crosses, no camera comes round to turn its meaning: held there it is the
    // way on down the course, and holding it is the pump that carries him out. It is left in.)
    const stick = p.rawInput as Input | undefined;
    this.stale = !this.acrossPipe() && stick && Math.hypot(stick.moveX, stick.moveY) > STICK ? {x: stick.moveX, y: stick.moveY, t: 0} : null;
    this.count++;
    return true;
  }
}

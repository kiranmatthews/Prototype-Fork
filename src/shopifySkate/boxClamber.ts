import * as THREE from 'three';
import {VERT_RUN_UP, VertWall} from '../vertRunUp';
import {CONST} from '../tuning';
import type {Input} from '../input';
import type {Level} from '../level';

/** The tops he clambers onto, in his metres over his feet: from the height the
 * park's walls let him walk over (their sole clearance) to the reach he vaults
 * Shopify's freestanding rails at (`HOP_REACH`). Low-to-waist boxes up to
 * `LOW_MAX` play the dedicated step-up/clamber clip (`player.box-clamber`);
 * taller waist-to-chest platforms use the two-hand mantle (`player.vert-climb`). */
const RISE = {least: .25, most: 1.9};
const LOW_MAX = 1.08;
/** How far along the stick a face is looked for (his metres), and how pressed to it he must be. */
const NEAR = 1.35, PRESSED = .34;
/** The stick, held at least this far, within 50 degrees of square to the face. */
const STICK = .5, SQUARE = Math.cos(THREE.MathUtils.degToRad(50));
/** Face width and flatness checks (his metres). */
const WIDE = .30, FLUSH = .12, UP_EVERY = .4;
/** Standable top thresholds: relaxed to 0.82 so chamfered/gently pitched tops still clamber cleanly. */
const TOP_NORMAL = .82, LEVEL = .15;
/** Candidate top depths (deepest preferred for full stride; narrower valid boxes/benches down to 0.55 m). */
const DECK_CANDIDATES = [1.05, .90, .72, .55] as const;
/** Nothing overhanging or standing on the edge: checked above the top out past the face. */
const OVER = [.25, .7, 1.3], PAST = .4;
/** Headroom and standing clearance above the top. */
const ROOM = {to: 1.9, edge: .2, clearWide: .92, clearNarrow: .68, sole: RISE.least};
/** Seconds after a clamber before another. */
const COOL = .38;

const DOWN = new THREE.Vector3(0, -1, 0);

/** BoneMan clambers up blocks, boxes and platforms in Shopify's parks.
 *
 * A face standing 0.25 to 1.9 of his metres above his feet is too high to run
 * onto normally and too low for a hanging ledge grab. Pushing into it on foot
 * (or catching it during a short approach hop that will not clear the top)
 * smoothly clambers him onto the top:
 * - Low-to-waist boxes (0.25..1.05 m): dedicated snappy step-up / waist-brace
 *   clamber (`player.box-clamber`) with planted feet and zero overhead arm wave.
 * - Waist-to-chest blocks/platforms (1.05..1.90 m): two-hand edge mantle
 *   (`player.vert-climb`) with hands planted on the real lip.
 *
 * Landing depth adapts dynamically to the real clear top (0.55..1.05 m), so
 * narrower skatepark boxes and benches work cleanly without pushing him into
 * steps or walls behind them. Letting go of the stick stops him cleanly on top;
 * holding it runs smoothly on across the top. */
export class BoxClambers {
  private cool = 0;
  private ours = false;
  private readonly ray = new THREE.Raycaster();
  private readonly from = new THREE.Vector3();
  /** Square into the face, and along it. */
  private readonly dir = new THREE.Vector3();
  private readonly along = new THREE.Vector3();
  private readonly normal = new THREE.Vector3();
  private readonly seen = new THREE.Vector3();
  private readonly wanted = new THREE.Vector3();
  private readonly room = new THREE.Box3();
  private readonly roomSize = new THREE.Vector3();
  private readonly roomCentre = new THREE.Vector3();
  /** Clambers begun, and the last one's rise, clip kind and outcome, for the browser checks. */
  count = 0;
  rise = 0;
  last = '';
  lastLandingS = 0;

  constructor(private readonly player: unknown) {}

  /** Let go of any climb's cool-down: the runtime calls this wherever it places him. */
  restart(): void {
    this.cool = 0; this.ours = false; this.last = ''; this.lastLandingS = 0;
  }

  /** Climbing a box now. */
  get active(): boolean {
    const p = this.player as any;
    return this.ours && p.state === 'hang' && p.ledgePhase === 'vert' && !!p.vertRun;
  }

  /** The stick in the world, through the frame the walk reads it in: flat and of unit length, or false at rest. */
  private stick(input: Input, frame: {x: number; z: number}, out: THREE.Vector3): boolean {
    if (Math.hypot(input.moveX, input.moveY) < STICK) return false;
    const fl = Math.hypot(frame.x, frame.z);
    if (fl < 1e-6) return false;
    const fx = frame.x / fl, fz = frame.z / fl;
    out.set(fx * input.moveY - fz * input.moveX, 0, fz * input.moveY + fx * input.moveX).normalize();
    return true;
  }

  /** The first fixed park face along `d` from a point (his metres). */
  private cast(level: Level, x: number, y: number, z: number, d: THREE.Vector3, far: number): THREE.Intersection | null {
    this.from.set(x, y, z);
    this.ray.set(this.from, d);
    this.ray.far = far;
    for (const hit of this.ray.intersectObjects(level.parkSurfaces!.nearby(x, z, far + 1), false))
      if (hit.face && !hit.object.userData.solidDynamic) return hit;
    return null;
  }

  /** An upright face, not a transition (that is the engine's own run-up; a slope is walked), square enough to `d`. */
  private climbable(hit: THREE.Intersection | null, d: THREE.Vector3, normal: THREE.Vector3): boolean {
    if (!hit?.face || hit.object.userData.vert) return false;
    normal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).normalize();
    return Math.abs(normal.y) <= .25 && normal.x * d.x + normal.z * d.z <= -SQUARE;
  }

  /** The standable top at a point (his metres), looked for down from over his head. */
  private top(level: Level, x: number, z: number, high: number, low: number): number | null {
    this.from.set(x, high, z);
    this.ray.set(this.from, DOWN);
    this.ray.far = high - low;
    const hit = this.ray.intersectObjects(level.parkSurfaces!.nearby(x, z, 1), false)[0];
    if (!hit?.face || hit.object.userData.solidDynamic || hit.object.userData.vert || hit.object.userData.lethal) return null;
    const n = this.seen.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).normalize();
    return n.y >= TOP_NORMAL ? hit.point.y : null;
  }

  /** Something solid in a box `wide` across, from `from` over the top up to `ROOM.to`, `depth` past the face. */
  private blocked(level: Level, x: number, z: number, depth: number, wide: number, top: number, from: number): boolean {
    const d = this.dir;
    this.roomCentre.set(x + d.x * depth, top + (from + ROOM.to) / 2, z + d.z * depth);
    this.room.setFromCenterAndSize(this.roomCentre, this.roomSize.set(wide, ROOM.to - from, wide));
    return level.parkSurfaces!.blocksBody(this.room, top);
  }

  /** Run before the engine's step: a push into a box (or a short hop that won't clear it) begins the clamber. */
  beforeStep(input: Input, level: Level, frame: {x: number; z: number}): void {
    const p = this.player as any;
    this.cool = Math.max(0, this.cool - CONST.fixedStep);
    if (this.ours && !this.active) this.ours = false;
    if (this.cool > 0 || !level.parkSurfaces || typeof p.beginVertRun !== 'function') return;
    if (p.freeSkate || p.airFromSkate || p.boardAbandonActive) return;
    if (p.isBailing || p.sliding || p.crawling || p.swimming || p.teetering || p.slamActive || p.ledgeCoolT > 0 || p.vertRun || p.tightropeWalking || p.tightropeWreckActive || p.airSpinGliding) return;
    if (p.charging || p.spinTimer > 0 || p.railVault || p.wallriding) return;
    if (p.slideTimer > 0 || p.slideEndPending || p.slideGraceT > 0 || p.slideRecoverT > 0) return;

    const grounded = p.state === 'ride' && p.grounded;
    const lowHop = !p.grounded && p.state === 'air' && !p.doubleJumpAir && p.vVel > -6.5 && !p.ledgeDropFall;
    if (!grounded && !lowHop) return;
    // Grounded deliberate jump start stays the player's jump.
    if (grounded && (input.jumpPressed || input.jumpHeld || p.jumpBufferT > 0)) return;
    if (!this.stick(input, frame, this.dir)) return;

    const probeY = p.pos.y + .18;
    const first = this.cast(level, p.pos.x, probeY, p.pos.z, this.dir, NEAR);
    if (!this.climbable(first, this.dir, this.normal)) return;
    const d = this.dir.set(-this.normal.x, 0, -this.normal.z).normalize(), t = this.along.set(-d.z, 0, d.x);
    const reach = (first!.point.x - p.pos.x) * d.x + (first!.point.z - p.pos.z) * d.z;
    if (!(reach > 0)) return;
    if (reach > CONST.playerHalf.x * Math.abs(d.x) + CONST.playerHalf.z * Math.abs(d.z) + PRESSED) { this.last = 'not yet at it'; return; }

    const ex = p.pos.x + d.x * reach, ez = p.pos.z + d.z * reach;
    const top = this.top(level, ex + d.x * .28, ez + d.z * .28, p.pos.y + 2.4, p.pos.y + .2);
    if (top === null) return;
    const rise = top - p.pos.y;
    if (rise <= RISE.least || rise > RISE.most) return;

    // A hop that is going to clear the top cleanly stays a normal jump.
    if (lowHop) {
      if (p.pos.y >= top - .20) return;
      if (p.vVel > 0) {
        const g = typeof p.airGravityAt === 'function' ? Math.max(1, p.airGravityAt(p.vVel, 0)) : 28;
        const apex = p.pos.y + (p.vVel * p.vVel) / (2 * g);
        if (apex > top + .12) return;
      }
    }

    // Face width across his shoulders.
    for (const aside of [0, WIDE, -WIDE]) {
      const hit = this.cast(level, p.pos.x + t.x * aside, probeY, p.pos.z + t.z * aside, d, reach + FLUSH + .05);
      if (!this.climbable(hit, d, this.seen) || Math.abs(hit!.distance - reach) > FLUSH) { this.last = 'narrow'; return; }
    }
    // Face continues upright up to the top without overhanging him.
    const highest = rise - .08, looks = Math.max(1, Math.ceil((highest - .18) / UP_EVERY));
    for (let k = 1; k <= looks; k++) {
      const hit = this.cast(level, p.pos.x, probeY + (highest - .18) * k / looks, p.pos.z, d, reach + FLUSH + .05);
      if (!this.climbable(hit, d, this.seen) || Math.abs(hit!.distance - reach) > FLUSH) { this.last = 'not a face'; return; }
    }
    // Nothing standing on the edge (railing, fence, wall, stacked solid).
    for (const over of OVER) {
      const hit = this.cast(level, p.pos.x, top + over, p.pos.z, d, reach + PAST);
      if (hit && this.seen.copy(hit.face!.normal).transformDirection(hit.object.matrixWorld).y < .7) { this.last = 'not the top'; return; }
    }

    // Near-edge top must be flat and shoulder-wide.
    for (const [depth, aside] of [[.42, 0], [.42, WIDE * .9], [.42, -WIDE * .9]]) {
      const y = this.top(level, ex + d.x * depth + t.x * aside, ez + d.z * depth + t.x * 0 + t.z * aside, top + .6, top - .3);
      if (y === null || Math.abs(y - top) > LEVEL) { this.last = 'shallow'; return; }
    }
    // Clear headroom right over the edge.
    if (this.blocked(level, ex, ez, .3, .6, top, ROOM.edge)) { this.last = 'no headroom'; return; }

    // Find the deepest clear standing depth on the real top (from 1.05 m down to 0.55 m).
    let bestDepth = 0;
    let hadDeck = false;
    for (const candidate of DECK_CANDIDATES) {
      let ok = true;
      const steps = Math.max(2, Math.ceil(candidate / .32));
      for (let k = 1; k <= steps; k++) {
        const probeD = .30 + (candidate - .30) * k / steps;
        const y = this.top(level, ex + d.x * probeD, ez + d.z * probeD, top + .6, top - .3);
        if (y === null || Math.abs(y - top) > LEVEL) { ok = false; break; }
      }
      if (!ok) continue;
      hadDeck = true;
      const landS = Math.min(.92, Math.max(.48, candidate - .08));
      const exitStep = landS + VERT_RUN_UP.climbExitSpeed * Math.min(1, landS / .85) * CONST.fixedStep;
      const wide = candidate >= .9 ? ROOM.clearWide : ROOM.clearNarrow;
      if (!this.blocked(level, ex, ez, exitStep, wide, top, ROOM.sole)) {
        bestDepth = candidate;
        break;
      }
    }
    if (!hadDeck) { this.last = 'shallow'; return; }
    if (bestDepth <= 0) { this.last = 'no room to stand'; return; }

    const landingS = Math.min(.92, Math.max(.48, bestDepth - .08));
    const low = rise <= LOW_MAX;
    const y0 = p.pos.y;
    const wall = new VertWall([{s: -1, y: y0}, {s: -.5, y: y0}, {s: 0, y: y0}, {s: reach, y: y0}, {s: reach, y: top}], bestDepth);
    if (!p.beginVertRun(level, {wall, ox: p.pos.x, oz: p.pos.z, dx: d.x, dz: d.z, ledge: true, boxClamber: {landingS, low}}, 0)) {
      this.last = 'refused';
      return;
    }
    if (p.vertRun?.plan?.outcome !== 'climb') { this.last = 'not a climb'; return; }
    p.ledgeSourceSeconds = .13;
    this.ours = true;
    this.count++;
    this.rise = rise;
    this.lastLandingS = landingS;
    this.last = low ? 'clamber' : 'climb';
  }

  /** Run after the engine's step: at the top, with the stick let go, he stops there cleanly. */
  afterStep(input: Input, frame: {x: number; z: number}): void {
    const p = this.player as any;
    if (!this.ours || this.active) return;
    this.ours = false;
    this.cool = COOL;
    if (p.state !== 'ride') return;
    if (this.stick(input, frame, this.wanted) && this.wanted.dot(this.dir) > .5) return;
    p.walkVelocity?.set(0, 0, 0);
    p.speed = 0;
    if ('walkRamp' in p) p.walkRamp = 0;
  }
}

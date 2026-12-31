import * as THREE from 'three';
import {VERT_RUN_UP, VertWall} from '../vertRunUp';
import {CONST} from '../tuning';
import {legacyGeometryReplay} from '../footMovementPolicy';
import {STAIR_RISE, walkableRiser} from '../footSteps';
import type {Input} from '../input';
import type {Level} from '../level';

/** The tops he clambers onto, in his metres over his feet: from the height the
 * park's walls let him walk over (their sole clearance) to the reach he vaults
 * Shopify's freestanding rails at (`HOP_REACH`). Low-to-waist boxes up to
 * `LOW_MAX` play the dedicated step-up/clamber clip (`player.box-clamber`);
 * taller waist-to-chest platforms use the two-hand mantle (`player.vert-climb`). */
const RISE = {least: .53, most: 1.9};
const LOW_MAX = 1.12;
/** How far along the stick a face is looked for (his metres), and how pressed to it he must be. */
const NEAR = 1.35, PRESSED = .34;
/** The stick, held at least this far, within 58 degrees of square to the face. */
const STICK = .5, SQUARE = Math.cos(THREE.MathUtils.degToRad(58));
/** Face width and flatness checks (his metres). */
const WIDE = .28, FLUSH = .20, UP_EVERY = .4;
/** Standable top thresholds: match steepStand (0.76) so chamfered/pitched tops clamber cleanly. */
const TOP_NORMAL = .76, LEVEL = .16;
/** Candidate top depths (deepest preferred for full stride; narrower valid seats/ledges down to 0.42 m). */
const DECK_CANDIDATES = [1.05, .90, .72, .55, .42] as const;
/** Nothing overhanging or standing on the edge: checked above the top out past the face. */
const OVER = [.25, .7, 1.3], PAST = .36;
/** Headroom and standing clearance above the top. */
const ROOM = {to: 1.9, edge: .2, clearWide: .92, clearMid: .60, clearNarrow: .46, sole: .35};
/** Seconds after a clamber before another. */
const COOL = .38;

const DOWN = new THREE.Vector3(0, -1, 0);

/** BoneMan clambers up blocks, boxes and platforms, as he learned to in
 * Shopify's parks, on any level: a box of the same shape plays the same
 * wherever it stands (`Level.clamberSurfaces`).
 *
 * A face standing 0.53 to 1.9 of his metres above his feet is too high to run
 * onto normally and too low for a hanging ledge grab. Pushing into it on foot
 * (or catching it during a short approach hop that will not clear the top)
 * smoothly clambers him onto the top:
 * - Low boxes (0.53 m to about 0.9 m, the wall run's `boxStep`): one long step
 *   inside his run cycle (`player.run`), his arms swinging free.
 * - Waist-high boxes (from there to 1.12 m): dedicated snappy step-up / waist-brace
 *   clamber (`player.box-clamber`) with planted feet and zero overhead arm wave.
 * - Waist-to-chest blocks/platforms (1.12..1.90 m): two-hand edge mantle
 *   (`player.vert-climb`) with hands planted on the real lip.
 *
 * Landing depth adapts dynamically to the real clear top (0.42..1.05 m), so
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
    for (const hit of this.ray.intersectObjects(level.clamberSurfaces.nearby(x, z, far + 1), false))
      if (hit.face && !hit.object.userData.solidDynamic) return hit;
    return null;
  }

  /** An upright or modestly slanted/overhanging face, not a transition (that is the engine's own run-up; a slope is walked), square enough to `d`. */
  private climbable(hit: THREE.Intersection | null, d: THREE.Vector3, normal: THREE.Vector3): boolean {
    if (!hit?.face || hit.object.userData.vert || hit.object.userData.trough) return false;
    normal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).normalize();
    if (normal.y < -.48 || normal.y > .30) return false;
    const hLen = Math.hypot(normal.x, normal.z);
    if (hLen < .5) return false;
    return (normal.x * d.x + normal.z * d.z) / hLen <= -SQUARE;
  }

  /** The standable top at a point (his metres), looked for down from over his head. */
  private top(level: Level, x: number, z: number, high: number, low: number): number | null {
    this.from.set(x, high, z);
    this.ray.set(this.from, DOWN);
    this.ray.far = high - low;
    const hit = this.ray.intersectObjects(level.clamberSurfaces.nearby(x, z, 1), false)[0];
    if (!hit?.face || hit.object.userData.solidDynamic || hit.object.userData.vert || hit.object.userData.lethal) return null;
    const n = this.seen.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).normalize();
    return n.y >= TOP_NORMAL ? hit.point.y : null;
  }

  /** True when a freestanding bar or trip rail runs along this obstacle edge or
   * hit face. Those rails belong to BoneMan's rail-vault / hop-over system, not
   * box clambering; edge-grind lines on solid boxes/benches (`!rail.bar && !rail.trip
   * && !rail.hasBarVisual`) are not bars and still clamber normally. */
  private isBarRail(level: Level, x: number, top: number, z: number, hit: THREE.Vector3): boolean {
    if (!level.rails?.length) return false;
    this.seen.set(x, top, z);
    for (const rail of level.rails) {
      if (!rail.grindable || rail.coping) continue;
      if (!rail.bar && !rail.trip && !rail.hasBarVisual) continue;
      const atEdge = rail.closestXZ(this.seen);
      if (atEdge.distXZ <= .52 && Math.abs(atEdge.point.y - top) <= .38) return true;
      const atHit = rail.closestXZ(hit);
      if (atHit.distXZ <= .52 && Math.abs(atHit.point.y - top) <= .38) return true;
    }
    return false;
  }

  /** Something solid in a box `wide` across, from `from` over the top up to `ROOM.to`, `depth` past the face. */
  private blocked(level: Level, x: number, z: number, depth: number, wide: number, top: number, from: number): boolean {
    const d = this.dir;
    this.roomCentre.set(x + d.x * depth, top + (from + ROOM.to) / 2, z + d.z * depth);
    this.room.setFromCenterAndSize(this.roomCentre, this.roomSize.set(wide, ROOM.to - from, wide));
    return level.clamberSurfaces.blocksBody(this.room, top);
  }

  /** Run before the engine's step: a push into a box (or a short hop that won't clear it) begins the clamber. */
  beforeStep(input: Input, level: Level, frame: {x: number; z: number}): void {
    const p = this.player as any;
    this.cool = Math.max(0, this.cool - CONST.fixedStep);
    if (this.ours && !this.active) this.ours = false;
    if (this.cool > 0 || typeof p.beginVertRun !== 'function') return;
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
    // The stair guide interprets a reversed stick along the flight. A probe
    // along the raw stick here would pull a walker sideways onto the balcony.
    if (grounded && level.treehouseStairPath?.locate(p.pos)) return;

    // Probe ankle, waist, and chest heights and pick the closest climbable face, so
    // recessed bases under benches, overhanging backrests, or angled barriers detect
    // the true foremost obstacle face.
    let first: THREE.Intersection | null = null;
    let probeY = p.pos.y + .18;
    for (const h of [.18, .58, .98]) {
      const hit = this.cast(level, p.pos.x, p.pos.y + h, p.pos.z, this.dir, NEAR);
      if (!this.climbable(hit, this.dir, this.seen)) continue;
      if (!first || hit!.distance < first.distance - .05) {
        first = hit;
        probeY = p.pos.y + h;
        this.normal.copy(this.seen);
      }
    }
    if (!first) return;
    const overhanging = this.normal.y < -.10;
    const d = this.dir.set(-this.normal.x, 0, -this.normal.z).normalize(), t = this.along.set(-d.z, 0, d.x);
    let reach = (first.point.x - p.pos.x) * d.x + (first.point.z - p.pos.z) * d.z;
    if (!(reach > 0)) return;
    if (reach > CONST.playerHalf.x * Math.abs(d.x) + CONST.playerHalf.z * Math.abs(d.z) + PRESSED) { this.last = 'not yet at it'; return; }

    // Measure the true top/crest height: check both standard depth (0.24 m past the
    // face) and near the crest edge (0.08 m, or -0.05 m for overhanging faces like
    // slanted bench backs) so thin crests aren't missed.
    let ex = p.pos.x + d.x * reach, ez = p.pos.z + d.z * reach;
    let top: number | null = null;
    let crestOffset = .24;
    const crestProbes = overhanging ? [-.05, .04, .12, .24] : [.24, .08];
    for (const off of crestProbes) {
      const cand = this.top(level, ex + d.x * off, ez + d.z * off, p.pos.y + 2.4, p.pos.y + .2);
      if (cand !== null && (top === null || cand > top + .06)) {
        top = cand;
        crestOffset = off;
      }
    }
    if (top === null) return;
    if (crestOffset < 0) {
      reach = Math.max(.05, reach + crestOffset);
      ex = p.pos.x + d.x * reach;
      ez = p.pos.z + d.z * reach;
    }
    const rise = top - p.pos.y;
    if (rise <= RISE.least || rise > RISE.most) return;

    // Freestanding bar rails belong to BoneMan's hop-over rail vault, never box clamber.
    if (this.isBarRail(level, ex, top, ez, first.point)) { this.last = 'rail'; return; }

    // Walkable staircases: if another rising step sits right behind this tread,
    // let normal foot walking climb the stairs instead of triggering a box clamber.
    if (!legacyGeometryReplay()) {
      if (rise <= STAIR_RISE && walkableRiser(level.clamberSurfaces, ex, ez, d.x, d.z, p.pos.y, top)) return;
    } else if (rise <= .65) {
      const nextTop = this.top(level, ex + d.x * .95, ez + d.z * .95, top + 1.2, top + .12);
      if (nextTop !== null && nextTop >= top + .15 && nextTop <= top + .68) return;
    }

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
    // Face continues up to the top without a sudden shelf/awning overhanging him.
    // Modestly slanted/overhanging faces (e.g. bench backrests) shift horizontally
    // proportionally with height.
    const highest = rise - .08, baseH = probeY - p.pos.y;
    const looks = Math.max(1, Math.ceil(Math.max(0, highest - baseH) / UP_EVERY));
    for (let k = 1; k <= looks; k++) {
      const y = probeY + Math.max(0, highest - baseH) * k / looks;
      const slantSlack = overhanging ? Math.abs(y - probeY) * .55 : 0;
      const hit = this.cast(level, p.pos.x, y, p.pos.z, d, reach + FLUSH + slantSlack + .05);
      if (!this.climbable(hit, d, this.seen) || Math.abs(hit!.distance - reach) > FLUSH + slantSlack) { this.last = 'not a face'; return; }
    }
    // Nothing standing on the edge (railing, fence, wall, stacked solid).
    for (const over of OVER) {
      const hit = this.cast(level, p.pos.x, top + over, p.pos.z, d, reach + PAST);
      if (hit && this.seen.copy(hit.face!.normal).transformDirection(hit.object.matrixWorld).y < .7) { this.last = 'not the top'; return; }
    }

    // Check shoulder-wide top at normal depth (0.28 m) OR right along the measured
    // crest edge (for thin walls / bench backrests / parapets).
    const flatEdge = [0, WIDE * .8, -WIDE * .8].every(aside => {
      const y = this.top(level, ex + d.x * .28 + t.x * aside, ez + d.z * .28 + t.z * aside, top + .6, top - .3);
      return y !== null && Math.abs(y - top) <= LEVEL;
    });
    const crestAt = crestOffset < 0 ? 0 : crestOffset;
    const thinCrest = !flatEdge && [0, WIDE * .8, -WIDE * .8].every(aside => {
      const y = this.top(level, ex + d.x * crestAt + t.x * aside, ez + d.z * crestAt + t.z * aside, top + .4, top - .3);
      return y !== null && Math.abs(y - top) <= LEVEL;
    });
    if (!flatEdge && !thinCrest) { this.last = 'shallow'; return; }
    // Clear headroom right over the edge.
    if (this.blocked(level, ex, ez, .26, .56, top, ROOM.edge)) { this.last = 'no headroom'; return; }

    // Find the deepest clear standing depth on the real top (from 1.05 m down to 0.42 m).
    let bestDepth = 0;
    let landingS = 0;
    let landingY: number | undefined;
    let hadDeck = false;
    if (flatEdge) {
      for (const candidate of DECK_CANDIDATES) {
        let ok = true;
        const steps = Math.max(2, Math.ceil(candidate / .28));
        for (let k = 1; k <= steps; k++) {
          const probeD = .26 + (candidate - .26) * k / steps;
          const y = this.top(level, ex + d.x * probeD, ez + d.z * probeD, top + .6, top - .3);
          if (y === null || Math.abs(y - top) > LEVEL) { ok = false; break; }
        }
        if (!ok) continue;
        hadDeck = true;
        const landS = candidate >= .85
          ? Math.min(.92, candidate - .08)
          : Math.max(.34, candidate - .16);
        // Wide decks check one exit stride ahead; narrower seats/benches (which
        // may have a backrest right behind the seat) check clearance at landS.
        const checkD = candidate >= .85
          ? landS + VERT_RUN_UP.climbExitSpeed * Math.min(1, landS / .85) * CONST.fixedStep
          : landS;
        const wide = candidate >= .9 ? ROOM.clearWide : candidate >= .65 ? ROOM.clearMid : ROOM.clearNarrow;
        if (!this.blocked(level, ex, ez, checkD, wide, top, ROOM.sole)) {
          bestDepth = candidate;
          landingS = landS;
          break;
        }
      }
    }

    // Rim / thin-crest / barrier fallback: if the top is a planter rim (0.28..0.48 m)
    // or a thin crest (bench backrest, low concrete wall, parapet) with solid support
    // beneath it, clear airspace above it and a standable non-lethal landing surface
    // behind it, clamber onto the rim or cleanly over the crest onto the surface behind.
    // A thin crest with open air underneath (e.g. an unflagged floating rail/guardrail)
    // is never clambered as a step.
    if (bestDepth <= 0) {
      const rim38 = flatEdge ? this.top(level, ex + d.x * .38, ez + d.z * .38, top + .4, top - .3) : null;
      const standableRim = rim38 !== null && Math.abs(rim38 - top) <= LEVEL;
      let hasSolidBase = standableRim;
      if (!hasSolidBase) {
        let baseHits = 0;
        for (const aside of [0, WIDE * .7, -WIDE * .7]) {
          const lowHit = this.cast(level, p.pos.x + t.x * aside, p.pos.y + .22, p.pos.z + t.z * aside, d, reach + .45)
            ?? this.cast(level, p.pos.x + t.x * aside, p.pos.y + .42, p.pos.z + t.z * aside, d, reach + .45);
          if (lowHit && !lowHit.object.userData.vert) baseHits++;
        }
        hasSolidBase = baseHits >= 2;
      }
      if (!hasSolidBase) { this.last = 'rail'; return; }
      for (const farD of [.58, .76, .92]) {
        const farY = this.top(level, ex + d.x * farD, ez + d.z * farD, top + .25, p.pos.y - 2.5);
        if (farY === null || farY > top + LEVEL) continue;
        const overClear = !this.blocked(level, ex, ez, farD, .50, Math.max(farY, top - .15), ROOM.edge);
        const standClear = !this.blocked(level, ex, ez, farD, .50, farY, ROOM.sole);
        if (!overClear || !standClear) continue;
        if (standableRim) {
          bestDepth = .55;
          landingS = .36;
          landingY = top;
        } else {
          bestDepth = farD + .20;
          landingS = farD;
          landingY = farY;
        }
        break;
      }
    }

    if (bestDepth <= 0) { this.last = hadDeck ? 'no room to stand' : 'shallow'; return; }

    const low = rise <= LOW_MAX;
    const y0 = p.pos.y;
    const wall = new VertWall([{s: -1, y: y0}, {s: -.5, y: y0}, {s: 0, y: y0}, {s: reach, y: y0}, {s: reach, y: top}], bestDepth);
    if (!p.beginVertRun(level, {wall, ox: p.pos.x, oz: p.pos.z, dx: d.x, dz: d.z, ledge: true, boxClamber: {landingS, low, landingY}}, 0)) {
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

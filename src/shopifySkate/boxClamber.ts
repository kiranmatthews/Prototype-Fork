import * as THREE from 'three';
import {VERT_RUN_UP, VertWall} from '../vertRunUp';
import {CONST} from '../tuning';
import type {Input} from '../input';
import type {Level} from '../level';

/** The tops he clambers onto, in his metres over his feet: from the height the
 * park's walls let him walk over (their sole clearance) to the reach he vaults
 * Shopify's freestanding rails at (`HOP_REACH`). */
const RISE = {least: .25, most: 1.9};
/** How far along the stick a face is looked for (his metres), and how near square to it he must be: the
 * walls hold him off a face by about his box's reach toward it (half a metre square to the world's axes,
 * 0.71 m at 45 degrees to them), and a little more off some colliders; he climbs within this of that. */
const NEAR = 1.35, PRESSED = .3;
/** The stick, held at least this far, within this of square to the face. */
const STICK = .5, SQUARE = Math.cos(THREE.MathUtils.degToRad(40));
/** The face must be at least this wide either side of where he meets it, along the face, as far off as
 * where he meets it within this, and so all the way up, looked at every so often (his metres)... */
const WIDE = .32, FLUSH = .1, UP_EVERY = .4;
/** ...the top this deep beyond its edge, level within this... */
const DECK = 1.05, LEVEL = .15;
/** ...nothing standing over the edge: looked for this high over the top, out to this far past the face... */
const OVER = [.25, .7, 1.3], PAST = .4;
/** ...and room for him up to this high over the top: over the edge from just over it, and where the climb
 * stands him (0.98 m past the face, and the step that hands him back on), as far round as the walls hold him
 * off a face (half a metre) and from as high as they let him walk over (`RISE.least`). A step up on the top
 * closer than that held him off it as he stood: the climb ended with him put back half a metre in a tick. */
const ROOM = {to: 1.9, edge: .2, stands: .98 + VERT_RUN_UP.climbExitSpeed * CONST.fixedStep, clear: 1, sole: RISE.least};
/** Seconds after a clamber before another. */
const COOL = .4;

const DOWN = new THREE.Vector3(0, -1, 0);

/** BoneMan clambers up blocks, boxes and platforms in Shopify's parks.
 *
 * A face that stands more than a quarter of his metre over his feet stops him
 * dead in Shopify's parks: every collider there has solid sides. One too low
 * for a ledge catch, which needs a lip at his raised fingertips and room to
 * hang under it, left him only the jump.
 *
 * The engine already has the move: its run-up's climb out over a lip, with
 * the pelvis's path planned, the hands set on the edge and the feet on the
 * face, its own clip, beats and settle, made for the transitions he runs up.
 * Pushing into a face whose top is 0.25 to 1.9 of his metres up, at least
 * shoulder-wide, with nothing standing over its edge, a standable top at least
 * 1.05 m deep and room over it, he now takes that climb square to the face,
 * with the face as its wall: hands to the edge, up over it on straight arms, a
 * foot onto the top and up onto it. Let go of the stick at the top and he
 * stops there; hold it and he runs on. A jump, a charge, a slide, a spin or a
 * rail vault of his own near a box stays his own. */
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
  /** Clambers begun, and the last one's rise and outcome, for the browser checks. */
  count = 0;
  rise = 0;
  last = '';

  constructor(private readonly player: unknown) {}

  /** Let go of any climb's cool-down: the runtime calls this wherever it places him, so a take starts from the same state. */
  restart(): void {
    this.cool = 0; this.ours = false; this.last = '';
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
    normal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
    return Math.abs(normal.y) <= .2 && normal.x * d.x + normal.z * d.z <= -SQUARE;
  }

  /** The standable top at a point (his metres), looked for down from over his head. */
  private top(level: Level, x: number, z: number, high: number, low: number): number | null {
    this.from.set(x, high, z);
    this.ray.set(this.from, DOWN);
    this.ray.far = high - low;
    const hit = this.ray.intersectObjects(level.parkSurfaces!.nearby(x, z, 1), false)[0];
    if (!hit?.face || hit.object.userData.solidDynamic || hit.object.userData.vert || hit.object.userData.lethal) return null;
    const n = this.seen.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
    return n.y >= .9 ? hit.point.y : null;
  }

  /** Something solid in a box `wide` across, from `from` over the top up to `ROOM.to`, `depth` past the face. */
  private blocked(level: Level, x: number, z: number, depth: number, wide: number, top: number, from: number): boolean {
    const d = this.dir;
    this.roomCentre.set(x + d.x * depth, top + (from + ROOM.to) / 2, z + d.z * depth);
    this.room.setFromCenterAndSize(this.roomCentre, this.roomSize.set(wide, ROOM.to - from, wide));
    return level.parkSurfaces!.blocksBody(this.room, top);
  }

  /** Run before the engine's step: a push into a box begins the climb. `frame` is the walk's own up on the stick. */
  beforeStep(input: Input, level: Level, frame: {x: number; z: number}): void {
    const p = this.player as any;
    this.cool = Math.max(0, this.cool - CONST.fixedStep);
    if (this.ours && !this.active) this.ours = false;
    if (this.cool > 0 || !level.parkSurfaces || typeof p.beginVertRun !== 'function') return;
    if (p.freeSkate || p.airFromSkate || p.boardAbandonActive || p.state !== 'ride' || !p.grounded) return;
    if (p.isBailing || p.sliding || p.crawling || p.swimming || p.teetering || p.slamActive || p.ledgeCoolT > 0 || p.vertRun) return;
    // (a jump, a charge, a landing jump asked for in the air, a slide and its end, a spin or a rail vault of
    // his own is his, not a climb)
    if (input.jumpPressed || input.jumpHeld || p.charging || p.jumpBufferT > 0 || p.spinTimer > 0 || p.railVault) return;
    if (p.slideTimer > 0 || p.slideEndPending || p.slideGraceT > 0 || p.slideRecoverT > 0) return;
    if (!this.stick(input, frame, this.dir)) return;
    // The face he pushes into...
    const first = this.cast(level, p.pos.x, p.pos.y + .18, p.pos.z, this.dir, NEAR);
    if (!this.climbable(first, this.dir, this.normal)) return;
    // ...and from here on everything square to it: his line onto it, and along it.
    const d = this.dir.set(-this.normal.x, 0, -this.normal.z).normalize(), t = this.along.set(-d.z, 0, d.x);
    const reach = (first!.point.x - p.pos.x) * d.x + (first!.point.z - p.pos.z) * d.z;
    // (pressed to it, as the walls hold him off it)
    if (!(reach > 0)) return;
    if (reach > CONST.playerHalf.x * Math.abs(d.x) + CONST.playerHalf.z * Math.abs(d.z) + PRESSED) { this.last = 'not yet at it'; return; }
    const ex = p.pos.x + d.x * reach, ez = p.pos.z + d.z * reach;
    const top = this.top(level, ex + d.x * .3, ez + d.z * .3, p.pos.y + 2.4, p.pos.y + .2);
    if (top === null) return;
    const rise = top - p.pos.y;
    if (rise <= RISE.least || rise > RISE.most) return;
    // As wide as his shoulders, measured along the face, and the face itself up to that top.
    for (const aside of [0, WIDE, -WIDE]) {
      const hit = this.cast(level, p.pos.x + t.x * aside, p.pos.y + .18, p.pos.z + t.z * aside, d, reach + FLUSH + .05);
      if (!this.climbable(hit, d, this.seen) || Math.abs(hit!.distance - reach) > FLUSH) { this.last = 'narrow'; return; }
    }
    // The face goes on up to the top, nothing overhanging him on the way: looked at every so often, and
    // just under the top.
    const highest = rise - .08, looks = Math.max(1, Math.ceil((highest - .18) / UP_EVERY));
    for (let k = 1; k <= looks; k++) {
      const hit = this.cast(level, p.pos.x, p.pos.y + .18 + (highest - .18) * k / looks, p.pos.z, d, reach + FLUSH + .05);
      if (!this.climbable(hit, d, this.seen) || Math.abs(hit!.distance - reach) > FLUSH) { this.last = 'not a face'; return; }
    }
    // The face ends at that top: a railing, a fence or a wall standing on its edge, or a solid
    // stacked on it, is no box to climb.
    for (const over of OVER) {
      const hit = this.cast(level, p.pos.x, top + over, p.pos.z, d, reach + PAST);
      // (the top itself rising under the lowest look is still the top)
      if (hit && this.seen.copy(hit.face!.normal).transformDirection(hit.object.matrixWorld).y < .7) { this.last = 'not the top'; return; }
    }
    for (const [depth, aside] of [[.5, 0], [.8, 0], [DECK, 0], [.5, WIDE], [.5, -WIDE]]) {
      const y = this.top(level, ex + d.x * depth + t.x * aside, ez + d.z * depth + t.z * aside, top + .6, top - .3);
      if (y === null || Math.abs(y - top) > LEVEL) { this.last = 'shallow'; return; }
    }
    // Room for him over the edge, and where the climb stands him up.
    if (this.blocked(level, ex, ez, .3, .6, top, ROOM.edge)) { this.last = 'no headroom'; return; }
    if (this.blocked(level, ex, ez, ROOM.stands, ROOM.clear, top, ROOM.sole)) { this.last = 'no room to stand'; return; }
    // The engine's climb, with the face for its wall: flat to the face, straight up it, the top behind.
    const y0 = p.pos.y;
    const wall = new VertWall([{s: -1, y: y0}, {s: -.5, y: y0}, {s: 0, y: y0}, {s: reach, y: y0}, {s: reach, y: top}], DECK);
    if (!p.beginVertRun(level, {wall, ox: p.pos.x, oz: p.pos.z, dx: d.x, dz: d.z, ledge: true}, 0)) { this.last = 'refused'; return; }
    if (p.vertRun?.plan?.outcome !== 'climb') { this.last = 'not a climb'; return; }
    // (his facing comes round to the face, as from a ledge catch, rather than snapping to it)
    p.ledgeSourceSeconds = .13;
    this.ours = true;
    this.count++;
    this.rise = rise;
    this.last = 'climb';
  }

  /** Run after the engine's step: at the top, with the stick let go, he stops there. */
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

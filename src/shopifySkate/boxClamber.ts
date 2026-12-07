import * as THREE from 'three';
import {VertWall} from '../vertRunUp';
import {CONST} from '../tuning';
import type {Input} from '../input';
import type {Level} from '../level';

/** The tops he clambers onto, in his metres over his feet: from the height the
 * park's walls let him walk over (their sole clearance) to the reach he vaults
 * Shopify's freestanding rails at (`HOP_REACH`). */
const RISE = {least: .25, most: 1.9};
/** How far ahead a face is looked for (his metres): the walls hold him half a metre off a face. */
const NEAR = .8;
/** The stick, held at least this far, within this of square to the face. */
const STICK = .5, SQUARE = Math.cos(THREE.MathUtils.degToRad(40));
/** The face must be at least this wide either side of his line (his metres)... */
const WIDE = .32;
/** ...the top this deep beyond its edge, level within this... */
const DECK = 1.05, LEVEL = .15;
/** ...and clear this high over it. */
const HEADROOM = 1.9;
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
 * Pushing into a face whose top is 0.25 to 1.9 of his metres up, with a
 * standable top at least 1.05 m deep and room over it, he now takes that
 * climb with the face as its wall: hands to the edge, up over it on straight
 * arms, a foot onto the top and up onto it. Let go of the stick at the top and
 * he stops there; hold it and he runs on. */
export class BoxClambers {
  private cool = 0;
  private ours = false;
  private readonly ray = new THREE.Raycaster();
  private readonly from = new THREE.Vector3();
  private readonly dir = new THREE.Vector3();
  private readonly room = new THREE.Box3();
  private readonly roomSize = new THREE.Vector3();
  private readonly roomCentre = new THREE.Vector3();
  /** Clambers begun, and the last one's rise and outcome, for the browser checks. */
  count = 0;
  rise = 0;
  last = '';

  constructor(private readonly player: unknown) {}

  /** Climbing a box now. */
  get active(): boolean {
    const p = this.player as any;
    return this.ours && p.state === 'hang' && p.ledgePhase === 'vert' && !!p.vertRun;
  }

  /** The nearest face of a park collider along `dir` from `y` over his feet. */
  private face(level: Level, y: number, aside: number): THREE.Intersection | null {
    const p = this.player as any, d = this.dir;
    this.from.set(p.pos.x - d.z * aside, p.pos.y + y, p.pos.z + d.x * aside);
    this.ray.set(this.from, d);
    this.ray.far = NEAR;
    for (const hit of this.ray.intersectObjects(level.parkSurfaces!.nearby(this.from.x, this.from.z, NEAR + 1), false)) {
      if (!hit.face || hit.object.userData.solidDynamic) continue;
      const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
      // (a transition is the engine's own run-up; a slope is walked)
      if (Math.abs(n.y) > .2 || hit.object.userData.vert) return null;
      if (n.x * d.x + n.z * d.z > -SQUARE) return null;
      return hit;
    }
    return null;
  }

  /** The standable top at a point (his metres), looked for down from over his head. */
  private top(level: Level, x: number, z: number, high: number, low: number): number | null {
    this.from.set(x, high, z);
    this.ray.set(this.from, DOWN);
    this.ray.far = high - low;
    const hit = this.ray.intersectObjects(level.parkSurfaces!.nearby(x, z, 1), false)[0];
    if (!hit?.face || hit.object.userData.solidDynamic || hit.object.userData.vert || hit.object.userData.lethal) return null;
    const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    return n.y >= .9 ? hit.point.y : null;
  }

  /** Run before the engine's step: a push into a box begins the climb. */
  beforeStep(input: Input, level: Level): void {
    const p = this.player as any;
    this.cool = Math.max(0, this.cool - CONST.fixedStep);
    if (this.ours && !this.active) this.ours = false;
    if (this.cool > 0 || !level.parkSurfaces || typeof p.beginVertRun !== 'function') return;
    if (p.freeSkate || p.airFromSkate || p.boardAbandonActive || p.state !== 'ride' || !p.grounded) return;
    if (p.isBailing || p.sliding || p.crawling || p.swimming || p.teetering || p.slamActive || p.ledgeCoolT > 0 || p.vertRun) return;
    // The stick, through the camera, as the engine reads it.
    const stick = Math.hypot(input.moveX, input.moveY);
    if (stick < STICK) return;
    const fx = p.camDir.x, fz = p.camDir.z, fl = Math.hypot(fx, fz);
    if (fl < 1e-6) return;
    this.dir.set((fx * input.moveY - fz * input.moveX) / fl, 0, (fz * input.moveY + fx * input.moveX) / fl).normalize();
    const hit = this.face(level, .18, 0);
    if (!hit) return;
    const d = this.dir, reach = hit.distance;
    const top = this.top(level, hit.point.x + d.x * .3, hit.point.z + d.z * .3, p.pos.y + 2.4, p.pos.y + .2);
    if (top === null) return;
    const rise = top - p.pos.y;
    if (rise <= RISE.least || rise > RISE.most) return;
    // As wide as his shoulders, and the face itself up to that top.
    if (!this.face(level, .18, WIDE) || !this.face(level, .18, -WIDE) || (rise > .5 && !this.face(level, Math.min(rise - .1, 1.2), 0))) {
      this.last = 'narrow'; return;
    }
    for (const depth of [.5, .8, DECK]) {
      const y = this.top(level, hit.point.x + d.x * depth, hit.point.z + d.z * depth, top + .6, top - .3);
      if (y === null || Math.abs(y - top) > LEVEL) { this.last = 'shallow'; return; }
    }
    // Room for him on the top, and over it.
    this.roomCentre.set(hit.point.x + d.x * .65, top + .06 + HEADROOM / 2, hit.point.z + d.z * .65);
    this.room.setFromCenterAndSize(this.roomCentre, this.roomSize.set(.6, HEADROOM, .6));
    if (level.parkSurfaces.blocksBody(this.room, top)) { this.last = 'no headroom'; return; }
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
  afterStep(input: Input): void {
    const p = this.player as any;
    if (!this.ours || this.active) return;
    this.ours = false;
    this.cool = COOL;
    if (p.state !== 'ride') return;
    const fx = p.camDir.x, fz = p.camDir.z, fl = Math.hypot(fx, fz) || 1;
    const wx = (fx * input.moveY - fz * input.moveX) / fl, wz = (fz * input.moveY + fx * input.moveX) / fl;
    if (Math.hypot(input.moveX, input.moveY) >= STICK && wx * this.dir.x + wz * this.dir.z > .5) return;
    p.walkVelocity?.set(0, 0, 0);
    p.speed = 0;
    if ('walkRamp' in p) p.walkRamp = 0;
  }
}

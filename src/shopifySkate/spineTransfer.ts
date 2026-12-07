import * as THREE from 'three';
import {copingPlane} from '../vertHangPlane';
import {spineTransferDirectionHeld} from '../vertBoardRelease';
import {TUNING} from '../tuning';
import type {Input} from '../input';
import type {Level} from '../level';
import {PARK_SCALE} from './riderScale';

/** Shopify's spine: a second coping 0.25 m to 1.5 m behind the lip, within
 * 0.3 m of its height and 0.3 m to the side, whose own transition faces away
 * within 45 degrees. Park metres. */
const SPINE = {near: .25, far: 1.5, rise: .3, side: .3, facing: Math.SQRT1_2};
/** He must still rise this far over the far lip, in park metres. */
const CLEARANCE = .25;
/** Share of the turn over the top in which he is carried across. */
const CROSS = .6;
/** A turn over the top that lasts this long, in seconds, takes a whole front flip with it. */
const FLIP_TURN = .6;
/** Half his height, the centre he flips about, in his own metres. */
const HALF_HEIGHT = 1.36;

const smooth = (t: number) => t * t * (3 - 2 * t);
const UP = new THREE.Vector3(), CENTRE = new THREE.Vector3(), TURN = new THREE.Quaternion();

interface Coping { points: THREE.Vector3[]; inward: THREE.Vector3[] }
interface Partner { at: THREE.Vector3; inward: THREE.Vector3; coping: Coping }

/** Spine transfers for BoneMan, in Shopify's style.
 *
 * The engine looks for the far transition 1.2 of his metres past the coping,
 * 0.75 park metres, facing away and at least 0.45 m below the lip. On the
 * Beach's plaza pool spine, copings 1.02 m apart, that point is still on the
 * deck between them; behind the spiral bowl's 0.54 m spines it is the bowl's
 * flat floor. So a transfer never came, and R2, the touch pad's Transfer
 * button, did nothing in the air. Shopify's skater finds a spine as a second
 * coping close behind the lip facing the other way, and goes over the top
 * nose first; on a long air it front flips over it.
 *
 * Here a spine is found Shopify's way. In vert air R2, or Cross released
 * across the spine as the engine asks, moves his hang onto the far coping, and
 * the engine's own transfer scores it and turns him over the top. He is drawn
 * carried across from where he was, and given the time, front flips. */
export class SpineTransfers {
  private copings: Coping[] = [];
  private hangPaths: THREE.Vector3[][] = [];
  private readonly lead = new THREE.Vector3();
  private live = false;
  /** Transfers made, and whether the last went over with a front flip, for the browser checks. */
  count = 0;
  flipped = false;

  constructor(private readonly player: unknown) {}

  /** The map's copings as Shopify's simulation keeps them, with the side each
   * transition lies on, and the coping paths the engine hangs from. */
  load(sources: readonly any[], level: Level): void {
    const rider = (p: {x: number; y: number; z: number}) => new THREE.Vector3(p.x, p.y, -p.z).multiplyScalar(PARK_SCALE);
    this.copings = sources.filter(source => source.rights?.length && source.waypoints?.length > 1).map(source => ({
      points: source.waypoints.map(rider),
      inward: source.rights.map((r: {x: number; z: number}) => new THREE.Vector3(r.x, 0, -r.z).normalize()),
    }));
    const seen = new Set<THREE.Vector3[]>();
    for (const mesh of level.groundMeshes) for (const path of (mesh.userData.vertCopings ?? []) as THREE.Vector3[][]) seen.add(path);
    this.hangPaths = [...seen];
    this.live = false;
  }

  /** Cross released across the spine reaches the engine's own transfer first. */
  install(): void {
    const p = this.player as any, own = p.tryAdjacentSpineTransfer.bind(p);
    p.tryAdjacentSpineTransfer = (level: Level): boolean => {
      if (p.lockedCoping && !p.hangPipe) {
        const rim = copingPlane(p.lockedCoping, p.pos, p.vertNormal);
        if (rim && spineTransferDirectionHeld(p.rawInput?.moveX ?? 0, p.rawInput?.moveY ?? 0, p.camDir.x, p.camDir.z, -rim.nx, -rim.nz) &&
            this.cross()) return true;
      }
      return own(level);
    };
  }

  /** R2 in vert air goes over a spine he hangs beside. Run before the engine's step. */
  beforeStep(input: Input): void {
    if (input.transferPressed && this.cross()) input.transferPressed = false;
  }

  /** The far coping across a spine from the lip at `rim`, looking `out` over it. */
  private partner(rim: {x: number; y: number; z: number}, outX: number, outZ: number): Partner | null {
    const k = PARK_SCALE;
    let best: Partner | null = null, bestBehind = Infinity;
    for (const coping of this.copings) {
      const {points, inward} = coping;
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i], dx = b.x - a.x, dz = b.z - a.z, length2 = dx * dx + dz * dz;
        if (length2 < 1e-8) continue;
        const t = Math.max(0, Math.min(1, ((rim.x - a.x) * dx + (rim.z - a.z) * dz) / length2));
        const x = a.x + dx * t, y = a.y + (b.y - a.y) * t, z = a.z + dz * t;
        const cx = x - rim.x, cz = z - rim.z, behind = cx * outX + cz * outZ;
        if (behind < SPINE.near * k || behind > SPINE.far * k || behind >= bestBehind) continue;
        if (Math.abs(y - rim.y) > SPINE.rise * k || Math.hypot(cx - outX * behind, cz - outZ * behind) > SPINE.side * k) continue;
        const n = inward[Math.min(i - 1, inward.length - 1)];
        if (n.x * outX + n.z * outZ < SPINE.facing) continue;
        best = {at: new THREE.Vector3(x, y, z), inward: n, coping}; bestBehind = behind;
      }
    }
    return best;
  }

  /** The engine's own hang path for a coping, so its identity holds along the far wall. */
  private hangPath(partner: Partner): THREE.Vector3[] {
    for (const path of this.hangPaths) {
      const plane = copingPlane(path, partner.at, partner.inward);
      if (plane && !plane.ended && (plane.x - partner.at.x) ** 2 + (plane.z - partner.at.z) ** 2 < .1 * .1 && Math.abs(plane.y - partner.at.y) < .2) return path;
    }
    return partner.coping.points;
  }

  private cross(): boolean {
    const p = this.player as any;
    if (!p.vertAir || !p.pipeHang || p.hangPipe || !p.lockedCoping || p.isBailing || p.transferCoolT > 0) return false;
    const rim = copingPlane(p.lockedCoping, p.pos, p.vertNormal);
    if (!rim || rim.ended || p.pos.y < rim.y - .5) return false;
    const far = this.partner(rim, -rim.nx, -rim.nz);
    if (!far) return false;
    const apex = p.pos.y + Math.max(0, p.vVel) ** 2 / (2 * TUNING.pipeAirGravity);
    if (apex < far.at.y + CLEARANCE * PARK_SCALE) return false;
    // His hang moves onto the far coping, 0.12 m inside it, as the engine keeps one.
    const dx = far.at.x + far.inward.x * .12 - p.pos.x, dz = far.at.z + far.inward.z * .12 - p.pos.z;
    for (const point of [p.pos, p.prevPos]) { point.x += dx; point.z += dz; }
    p.vertAnchor.set(far.at.x, far.at.y, far.at.z);
    p.lockedCoping = this.hangPath(far);
    // The engine's transfer turns this wall's normal to face the far bowl.
    p.vertNormal.set(-far.inward.x, 0, -far.inward.z);
    p.finishSpineTransfer(far.at.y);
    this.lead.set(-dx, 0, -dz);
    this.flipped = p.spinePoseDuration >= FLIP_TURN;
    this.live = true;
    this.count++;
    return true;
  }

  /** Draw him carried over the top, and flipping if there is time. Run on a
   * drawn frame after the engine has posed him; restoreRenderPose undoes it. */
  present(): void {
    if (!this.live) return;
    const p = this.player as any;
    if (!(p.spinePoseDuration > 0 && p.spinePoseElapsed < p.spinePoseDuration && p.vertAir && !p.grounded && !p.isBailing)) {
      this.live = false;
      return;
    }
    const progress = p.spinePoseElapsed / p.spinePoseDuration, carried = 1 - smooth(Math.min(1, progress / CROSS));
    p.group.position.addScaledVector(this.lead, carried);
    p.renderPosition.addScaledVector(this.lead, carried);
    if (this.flipped && p.spinePoseAxis.lengthSq() > .5) {
      UP.set(0, 1, 0).applyQuaternion(p.group.quaternion);
      CENTRE.copy(p.group.position).addScaledVector(UP, HALF_HEIGHT);
      TURN.setFromAxisAngle(p.spinePoseAxis, Math.PI * 2 * smooth(progress));
      p.group.position.sub(CENTRE).applyQuaternion(TURN).add(CENTRE);
      p.group.quaternion.premultiply(TURN);
    }
    p.group.updateMatrixWorld(true);
  }
}

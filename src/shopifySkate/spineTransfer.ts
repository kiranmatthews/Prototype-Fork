import * as THREE from 'three';
import {copingPlane} from '../vertHangPlane';
import {spineTransferDirectionHeld} from '../vertBoardRelease';
import {CONST, TUNING} from '../tuning';
import type {Input} from '../input';
import type {Level} from '../level';
import {PARK_SCALE} from './riderScale';

/** Shopify's spine: a second coping 0.25 m to 1.5 m behind the lip, within
 * 0.3 m of its height and 0.3 m to the side, whose own transition faces away
 * within 45 degrees. Park metres. */
const SPINE = {near: .25, far: 1.5, rise: .3, side: .3, facing: Math.SQRT1_2};
/** The engine lets a hang cross a ridge from this far under its coping, in his
 * metres, and his air must reach that far under the far coping. Shopify's
 * skater crosses with its feet up to 0.37 m under the far lip. */
const UNDER = .5;
/** A request made on the way up the wall waits this long for the air (seconds). */
const EARLY = .45;
/** How far from his line a coping is looked for when no hang is locked to one (his metres). */
const FIND = 1.2;
/** Share of the flight over the top in which he is carried across. */
const CROSS = .6;
/** Shopify's somersault: as many turns as fit before he lands at 350 degrees a
 * second, at most three, the rate then kept between 0.6 and 1.4 of that so
 * the last turn ends as he lands. A flight with less than half a turn in it
 * has none. */
const FLIP = {rate: 350, most: 3, slowest: .6, fastest: 1.4};
/** He lands this far under the far coping, in park metres, as Shopify's skater
 * must; his flip is timed to end there. */
const LANDS_UNDER = .3;
/** Half his height, the centre he flips about, in his own metres. */
const HALF_HEIGHT = 1.36;
/** Shopify's skater goes over a spine by itself from a launch within this
 * many degrees of square to it (its `lq`). */
const SQUARE = 30;

const smooth = (t: number) => t * t * (3 - 2 * t);
const UP = new THREE.Vector3(), CENTRE = new THREE.Vector3(), TURN = new THREE.Quaternion();

interface Coping { points: THREE.Vector3[]; inward: THREE.Vector3[] }
interface Partner { at: THREE.Vector3; inward: THREE.Vector3; coping: Coping }
type Rim = NonNullable<ReturnType<typeof copingPlane>>;

/** Shopify's turns for a flight of `time` seconds (its `Qge`). */
function somersault(time: number): {turns: number; time: number} | null {
  if (!(time > 0)) return null;
  let turns = Math.round(time * FLIP.rate / 360);
  if (turns > FLIP.most) return {turns: FLIP.most, time: FLIP.most * 360 / FLIP.rate};
  if (turns < 1) return null;
  let rate = turns * 360 / time;
  if (rate > FLIP.rate * FLIP.fastest && --turns < 1) return null;
  rate = Math.max(FLIP.rate * FLIP.slowest, turns * 360 / time);
  return {turns, time: turns * 360 / rate};
}

/** Spine transfers for BoneMan, Shopify's way.
 *
 * The engine looks for the far transition 1.2 of his metres past the coping,
 * 0.75 park metres, facing away and at least 0.45 m below the lip. On the
 * Beach's plaza pool spine, copings 1.02 m apart, that point is still on the
 * deck between them; behind the spiral bowl's 0.54 m spines it is the bowl's
 * flat floor. So a transfer never came. Shopify's skater finds a spine as a
 * second coping close behind the lip facing the other way, and goes over the
 * moment it leaves the lip, with no timing asked of the player: it tilts its
 * board onto the far wall on the way over and, given the air, front flips.
 *
 * Here a spine is found Shopify's way, and BoneMan goes over it as Shopify's
 * skater does: by himself from a launch within 30 degrees of square to it.
 * He can also ask for it with his own controls, from any launch: R2, or Cross
 * released with the stick toward the far side or up, at any time from the
 * climb to the lip until he comes back down. The transfer waits for the first
 * moment the engine allows a crossing, within half a metre of the coping on
 * the way up, and moves his hang onto the far coping; the engine's own
 * transfer scores it, turns his board onto the far wall and throws his body
 * over the top. He is drawn carried across, front flipping as many times as
 * Shopify's skater would in the air he has left. */
export class SpineTransfers {
  private copings: Coping[] = [];
  private hangPaths: THREE.Vector3[][] = [];
  private readonly lead = new THREE.Vector3();
  /** Seconds a request is good for: Infinity in the air it was made in. */
  private wanted = 0;
  /** The transfer being drawn: the flight's length, its somersault, and how long it has run. */
  private shown: {flight: number; flip: {turns: number; time: number} | null; t: number} | null = null;
  /** In vert air last step. */
  private aired = false;
  /** He has crossed in this air: Shopify's skater crosses once an air. */
  private crossed = false;
  /** Transfers made, the last one's flight (seconds) and somersault turns, and
   * whether it went by itself from a square launch, for the browser checks. */
  count = 0;
  flight = 0;
  flips = 0;
  unasked = false;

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
    this.wanted = 0;
    this.shown = null;
    this.aired = this.crossed = false;
  }

  /** Cross released toward the spine reaches the engine's own transfer first. */
  install(): void {
    const p = this.player as any, own = p.tryAdjacentSpineTransfer.bind(p);
    p.tryAdjacentSpineTransfer = (level: Level): boolean => {
      // (over once already in this air: the release is spent, and is not the air out over the lip either)
      if (this.crossed) return true;
      const rim = this.rim();
      if (rim && !p.hangPipe && this.partner(rim, -rim.nx, -rim.nz) && this.toward(rim)) {
        this.wanted = Infinity;
        if (this.cross()) this.wanted = 0;
        return true;
      }
      return own(level);
    };
  }

  /** The stick toward the far side through the camera, as the engine reads
   * it, or up: straight on over the wall he is riding. */
  private toward(rim: Rim): boolean {
    const p = this.player as any, x = p.rawInput?.moveX ?? 0, y = p.rawInput?.moveY ?? 0;
    return spineTransferDirectionHeld(x, y, p.camDir.x, p.camDir.z, -rim.nx, -rim.nz) || (y > .35 && y > Math.abs(x));
  }

  /** Riding up a transition toward its lip. */
  private climbing(): boolean {
    const p = this.player as any;
    return p.freeSkate && p.grounded && p.state === 'ride' && p.lastTy > .3 && p.rideNormal.y < .8;
  }

  /** Leaving a lip square to a spine, as Shopify's skater does, he goes over it. */
  private square(): boolean {
    const p = this.player as any;
    if (!(p.vVel > 0)) return false;
    const rim = this.rim();
    if (!rim || rim.ended || !this.partner(rim, -rim.nx, -rim.nz)) return false;
    return Math.atan2(Math.abs(p.vertLatVel ?? 0), p.vVel) * THREE.MathUtils.RAD2DEG <= SQUARE;
  }

  /** A square launch at a spine, or R2 in vert air or on the way up to the
   * lip, asks for the spine. Run before the engine's step. */
  beforeStep(input: Input): void {
    const p = this.player as any, air = p.vertAir && !p.grounded;
    let asked = false;
    if (!air) this.crossed = false;
    if (input.transferPressed) {
      // In the air R2 has no other use; on the way up the engine still sees it.
      if (air) { if (!this.crossed) { this.wanted = Infinity; asked = true; } input.transferPressed = false; }
      else if (this.climbing()) this.wanted = EARLY;
    }
    if (air && !this.aired && this.wanted <= 0 && this.square()) { this.wanted = Infinity; this.unasked = true; }
    else if (asked || (air && !this.aired && this.wanted > 0)) this.unasked = false;
    this.aired = air;
    if (this.shown) this.shown.t += CONST.fixedStep;
    if (this.wanted <= 0) return;
    if (air) {
      this.wanted = Infinity;
      if (this.cross()) this.wanted = 0;
    } else if (Number.isFinite(this.wanted) && this.climbing()) this.wanted = Math.max(0, this.wanted - CONST.fixedStep);
    else this.wanted = 0;
  }

  /** The coping his hang is over: the one it is locked to, or, for a hang
   * glued to a park wall, the coping along the top of that wall. */
  private rim(): Rim | null {
    const p = this.player as any;
    if (p.lockedCoping) return copingPlane(p.lockedCoping, p.pos, p.vertNormal);
    let best: Rim | null = null, nearest = FIND * FIND;
    for (const {points} of this.copings) {
      const plane = copingPlane(points, p.pos, p.vertNormal);
      if (!plane || plane.ended || plane.nx * p.vertNormal.x + plane.nz * p.vertNormal.z < .7 || Math.abs(plane.y - p.pos.y) > 3) continue;
      const d = (plane.x - p.pos.x) ** 2 + (plane.z - p.pos.z) ** 2;
      if (d < nearest) { nearest = d; best = plane; }
    }
    return best;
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
    if (this.crossed || !p.vertAir || !p.pipeHang || p.hangPipe || p.isBailing || p.transferCoolT > 0) return false;
    const rim = this.rim();
    if (!rim || rim.ended || p.pos.y < rim.y - UNDER) return false;
    const far = this.partner(rim, -rim.nx, -rim.nz);
    if (!far) return false;
    const g = TUNING.pipeAirGravity, up = Math.max(0, p.vVel);
    if (p.pos.y + up * up / (2 * g) < far.at.y - UNDER) return false;
    // His hang moves onto the far coping, 0.12 m inside it, as the engine keeps one.
    const dx = far.at.x + far.inward.x * .12 - p.pos.x, dz = far.at.z + far.inward.z * .12 - p.pos.z;
    for (const point of [p.pos, p.prevPos]) { point.x += dx; point.z += dz; }
    p.vertAnchor.set(far.at.x, far.at.y, far.at.z);
    p.lockedCoping = this.hangPath(far);
    p.parkWallGlue = false;
    // The engine's transfer turns this wall's normal to face the far bowl.
    p.vertNormal.set(-far.inward.x, 0, -far.inward.z);
    p.finishSpineTransfer(far.at.y);
    this.lead.set(-dx, 0, -dz);
    // The rest of his flight, to where he comes down under the far coping.
    const drop = Math.max(0, p.pos.y - (far.at.y - LANDS_UNDER * PARK_SCALE));
    const flight = (p.vVel + Math.sqrt(p.vVel * p.vVel + 2 * g * drop)) / g;
    const flip = somersault(flight);
    this.shown = {flight, flip, t: 0};
    this.flight = flight;
    this.flips = flip?.turns ?? 0;
    this.count++;
    this.crossed = true;
    return true;
  }

  /** Draw him carried over the top, somersaulting if he has the air for it.
   * Run on a drawn frame after the engine has posed him; restoreRenderPose
   * undoes it. `alpha` is how far the frame is into the next native tick. */
  present(alpha = 0): void {
    const shown = this.shown;
    if (!shown) return;
    const p = this.player as any;
    if (!p.vertAir || p.grounded || p.isBailing) { this.shown = null; return; }
    const t = shown.t + alpha * CONST.fixedStep;
    const carried = 1 - smooth(Math.min(1, t / Math.max(.05, shown.flight * CROSS)));
    p.group.position.addScaledVector(this.lead, carried);
    p.renderPosition.addScaledVector(this.lead, carried);
    const flip = shown.flip;
    if (flip && p.spinePoseAxis.lengthSq() > .5 && t < flip.time) {
      // Shopify's steady somersault: even through the middle, eased at both ends.
      const progress = Math.min(1, t / flip.time), even = .5 * progress + .5 * smooth(progress);
      UP.set(0, 1, 0).applyQuaternion(p.group.quaternion);
      CENTRE.copy(p.group.position).addScaledVector(UP, HALF_HEIGHT);
      TURN.setFromAxisAngle(p.spinePoseAxis, Math.PI * 2 * flip.turns * even);
      p.group.position.sub(CENTRE).applyQuaternion(TURN).add(CENTRE);
      p.group.quaternion.premultiply(TURN);
    }
    p.group.updateMatrixWorld(true);
  }
}

import * as THREE from 'three';
import {copingPlane} from '../vertHangPlane';
import {spineTransferDirectionHeld} from '../vertBoardRelease';
import {CONST, TUNING} from '../tuning';
import {sfx} from '../audio';
import type {Input} from '../input';
import type {Level} from '../level';
import {PARK_SCALE} from './riderScale';

/** Shopify's spine: a second coping 0.25 m to 1.5 m behind the lip, within
 * 0.3 m of its height and 0.3 m to the side, whose own transition faces away
 * within 45 degrees (its `Mq`). Park metres. */
const SPINE = {near: .25, far: 1.5, rise: .3, side: .3, facing: Math.SQRT1_2};
/** The engine lets a hang cross from this far under its coping (his metres). */
const UNDER = .5;
/** How far from his line a coping is looked for when his hang has no lock (his metres). */
const FIND = 1.2;
/** His feet pass this far over the far coping (his metres)... */
const CLEAR = .1;
/** ...and come down this far past its line, on the far wall. */
const PAST = .25;
/** The fastest he crosses (his metres a second). An eased crossing peaks at
 * one and a half times its average; a later release crosses at one speed, and
 * one that would need more than this is too late: it is spent, as a mistimed
 * release is. */
const FASTEST = 9;
/** Shopify's skater lands at least this far under the far coping (park
 * metres); the drawn turn onto the far wall ends there. */
const LANDS_UNDER = .3;
/** Where the ground beyond a lip with no spine behind it is looked for (his
 * metres out from the coping), how far above the coping it may rise, how steep
 * it may be (least normal y), and how far down it may lie. */
const BEYOND = {reach: [1.2, 2, 3, 4.5, 6], rise: .3, steepest: .5, deepest: 24};
/** The engine's side-on carry: how long the rig takes to come up onto its
 * wheels, as a share of the time to the landing and within these bounds (s). */
const CARRY_LEVEL = {byLanding: .8, least: .18, most: .3};
/** Seconds after leaving a lip in which its coping's rail does not catch the
 * board: Shopify's copings are grindable rails, the lab's are not. */
const RAIL_GRACE = .35;
/** The fastest he is sent out over a lip onto lower ground, and the slowest
 * (his metres a second): it carries him to the ground the search checked. */
const EXIT_FASTEST = 9, EXIT_SLOWEST = 2;

const UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0);
const smooth = (s: number) => s * s * (3 - 2 * s);

interface Coping { points: THREE.Vector3[]; inward: THREE.Vector3[] }
interface Partner { at: THREE.Vector3; inward: THREE.Vector3; coping: Coping }
type Rim = NonNullable<ReturnType<typeof copingPlane>>;
interface Crossing {
  /** Into the far bowl, horizontal. */
  across: THREE.Vector3;
  /** The drift along the coping he had, kept in the world. */
  drift: THREE.Vector3;
  /** How far he goes across (his metres) and in how long (s), and how long he has been going. */
  distance: number; time: number; t: number;
  /** Eased in and out (Shopify's smooth arc), or at one speed when that would not clear the spine. */
  eased: boolean;
  /** The wall he left: the vert camera keeps framing him on it until he lands. */
  from: THREE.Vector3;
}
interface Exit { rim: Rim; out: THREE.Vector3; landingY: number; distance: number; deck: boolean }

/** The Side Pipe Lab's move over a lip, for BoneMan in Shopify's parks.
 *
 * In the main game a fresh Cross press and release in a vert hang, with the
 * stick held over the lip, crosses to the pipe behind a shared ridge, or, with
 * no pipe behind, flies out over the lip onto the deck. In Shopify's parks the
 * engine reaches neither. Every hang there is locked to a coping that re-seats
 * him 0.12 m inside it each step. The engine's probe for a pipe behind looks
 * 1.2 of his metres past the coping and finds the flat top of the plaza pool's
 * spine, whose copings are 1.02 m apart; at the spiral bowl's narrow spines its
 * mirror moves him a few centimetres onto the spine's top. Its exit lands only
 * on a deck at the coping's height within 0.75 m, so a lip with lower ground
 * behind it did nothing.
 *
 * The same release now goes on to Shopify's way of reading the park. A spine
 * is a second coping close behind the lip facing the other way (Shopify's own
 * rule). He flies across it for real, the coping's hold let go: an arc eased in
 * and out that clears the spine and brings him down past the far coping onto
 * the far wall. The engine's own drawing turns his board from the near wall
 * through wheels-down to the far one, finishing as he lands, and its own
 * transfer scores it. With no spine he flies out over the lip onto what lies
 * beyond: a deck at the coping's height, or lower ground up to 6 m out, out
 * of the sea. The
 * release is asked for once an air with the stick over the lip as it lies on
 * the screen, or straight up. It goes from 0.5 m under the coping up; asked
 * for lower on the way up it waits until he is that high. With nowhere to go
 * it is spent and he comes back down the wall. */
export class SpineTransfers {
  private copings: Coping[] = [];
  private hangPaths: THREE.Vector3[][] = [];
  private crossing: Crossing | null = null;
  private exit: Exit | null = null;
  /** The engine's carry out over the lip under way, the way it flies and the seconds until it lands:
   * until he lands, or a wall ride, a wall plant or his own steering takes him another way. */
  private carry: {out: THREE.Vector3; landsIn: number} | null = null;
  /** A release made on the way up before he was high enough: it goes as soon as he is. */
  private pending = false;
  private railGrace = 0;
  private level: Level | null = null;
  /** The sea's height over a point (his metres), or null. */
  private sea: (x: number, z: number) => number | null = () => null;
  private readonly ray = new THREE.Raycaster();
  private readonly probe = new THREE.Vector3();
  /** Crossings and exits made, and the last outcome, for the browser checks. */
  count = 0;
  exits = 0;
  last = '';

  constructor(private readonly player: unknown) {}

  /** The map's copings as Shopify's simulation keeps them, with the side each
   * transition lies on, and the coping paths the engine hangs from. */
  load(sources: readonly any[], level: Level, sea?: (x: number, z: number) => number | null): void {
    if (sea) this.sea = sea;
    const rider = (p: {x: number; y: number; z: number}) => new THREE.Vector3(p.x, p.y, -p.z).multiplyScalar(PARK_SCALE);
    this.copings = sources.filter(source => source.rights?.length && source.waypoints?.length > 1).map(source => ({
      points: source.waypoints.map(rider),
      inward: source.rights.map((r: {x: number; z: number}) => new THREE.Vector3(r.x, 0, -r.z).normalize()),
    }));
    const seen = new Set<THREE.Vector3[]>();
    for (const mesh of level.groundMeshes) for (const path of (mesh.userData.vertCopings ?? []) as THREE.Vector3[][]) seen.add(path);
    this.hangPaths = [...seen];
    this.level = level;
    this.crossing = this.exit = this.carry = null;
    this.pending = false;
    this.railGrace = 0;
  }

  /** Told as a crossing or the exit's carry sets off: from inside the engine's step on the release. */
  onFly: (() => void) | null = null;

  /** Let go of any crossing, exit or grace under way: the runtime calls this wherever it places him, so a
   * take starts from the same state. */
  restart(): void {
    this.crossing = this.exit = this.carry = null;
    this.pending = false;
    this.railGrace = 0;
    this.last = '';
  }

  /** The vert release over a lip reaches the fork before the engine's own. */
  install(): void {
    const p = this.player as any, own = p.tryAdjacentSpineTransfer.bind(p);
    // The stick that aimed a release taken spins nothing until it is let go once, as the engine's own
    // stick aiming an exit out of a side-on pipe does: over the lip on screen is often mostly sideways.
    const latch = (): void => { const x = p.rawInput?.moveX ?? 0; if (Math.abs(x) > .3) p.sideOnSpinLatch = Math.sign(x); };
    p.tryAdjacentSpineTransfer = (level: Level): boolean => {
      // (an authored halfpipe is the engine's own)
      if (p.hangPipe) return own(level);
      if (p.isBailing || !p.vertAir || !p.pipeHang || p.transferCoolT > 0 || this.crossing || this.exit || this.pending) return false;
      const rim = this.rim();
      if (!rim || rim.ended) return false;
      // A release with the stick anywhere else keeps the vert arc, as in the lab.
      if (!this.over(rim)) return false;
      // Made on the way up before he is high enough, it waits for him; made
      // falling back past it, it is spent. Either way it never falls through to
      // the engine's own, which lands him on the top of a spine.
      if (p.pos.y < rim.y - UNDER) {
        this.pending = p.vVel > 0; this.last = this.pending ? 'waiting' : 'too low';
        if (this.pending) latch();
        return true;
      }
      this.decide(rim);
      if (this.crossing || this.exit || this.carry) latch();
      return true;
    };
    const smack = p.railLandSmack;
    if (typeof smack === 'function')
      p.railLandSmack = (...args: unknown[]) => this.railGrace > 0 ? false : smack.apply(p, args);
  }

  /** Across the spine behind the lip, or out over it. */
  private decide(rim: Rim): void {
    const far = this.partner(rim, -rim.nx, -rim.nz);
    if (far) this.cross(rim, far);
    else this.armExit(rim);
  }

  /** The stick over the lip through the camera, as the engine reads it, or
   * straight up: the vert camera can sit well round from the lip at the top
   * of the air, where over the lip is mostly sideways on the stick. */
  private over(rim: Rim): boolean {
    const p = this.player as any, x = p.rawInput?.moveX ?? 0, y = p.rawInput?.moveY ?? 0;
    return spineTransferDirectionHeld(x, y, p.camDir.x, p.camDir.z, -rim.nx, -rim.nz) || (y > .5 && y > Math.abs(x));
  }

  /** The coping his hang is over: the one it is locked to, or, for a hang
   * without one, the nearest coping across his wall. */
  private rim(): Rim | null {
    const p = this.player as any;
    if (p.lockedCoping) return copingPlane(p.lockedCoping, p.pos, p.vertNormal);
    let best: Rim | null = null, nearest = FIND * FIND;
    for (const path of this.hangPaths) {
      const plane = copingPlane(path, p.pos, p.vertNormal);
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

  /** Does a crossing of `distance` in `time`, eased or at one speed, keep his
   * feet over the spine, `top` high, from `nearLine` to `farLine` across? */
  private clears(eased: boolean, distance: number, time: number, nearLine: number, farLine: number, top: number): boolean {
    const p = this.player as any, g = TUNING.pipeAirGravity;
    for (let i = 1; i <= 24; i++) {
      const s = i / 24, x = distance * (eased ? smooth(s) : s), t = s * time;
      if (x < nearLine || x > farLine) continue;
      if (p.pos.y + p.vVel * t - .5 * g * t * t < top) return false;
    }
    return true;
  }

  /** Fly him across the spine to the far wall. */
  private cross(rim: Rim, far: Partner): void {
    const p = this.player as any, g = TUNING.pipeAirGravity, c = far.inward;
    const toLine = (point: {x: number; z: number}) => (point.x - p.pos.x) * c.x + (point.z - p.pos.z) * c.z;
    const farLine = toLine(far.at), nearLine = toLine(rim), distance = farLine + PAST;
    const disc = p.vVel * p.vVel + 2 * g * (p.pos.y - (far.at.y + CLEAR));
    const time = disc < 0 ? 0 : (p.vVel + Math.sqrt(disc)) / g;
    const top = Math.max(rim.y, far.at.y) + CLEAR * .5;
    let eased: boolean | null = null;
    if (time > .05 && distance > 0 && distance / time <= FASTEST) {
      if (1.5 * distance / time <= FASTEST && this.clears(true, distance, time, nearLine, farLine, top)) eased = true;
      else if (this.clears(false, distance, time, nearLine, farLine, top)) eased = false;
    }
    if (eased === null) { this.last = 'spine out of reach'; return; }
    // The coping's hold is let go, and his drift along it kept, in the world.
    p.lockedCoping = null; p.authoredCopingLock = false; p.parkWallGlue = false;
    const tx = -p.vertNormal.z, tz = p.vertNormal.x;
    const drift = new THREE.Vector3(tx * p.vertLatVel, 0, tz * p.vertLatVel);
    p.vertLatVel = 0;
    this.crossing = {across: c.clone(), drift, distance, time, t: 0, eased, from: p.vertNormal.clone()};
    this.steer(this.crossing, 0);
    // The engine's own transfer drawing, without its mirror and its camera cut:
    // the board turns from this wall through wheels-down onto the far one, as he lands.
    const landY = far.at.y - LANDS_UNDER * PARK_SCALE;
    const land = (p.vVel + Math.sqrt(Math.max(0, p.vVel * p.vVel + 2 * g * (p.pos.y - landY)))) / g;
    p.spinePoseFrom.copy(p.alignNormal);
    p.spinePoseElapsed = 0;
    p.spinePoseDuration = THREE.MathUtils.clamp(land - .06, .3, 1.05);
    p.vertNormal.set(c.x, 0, c.z);
    p.spinePoseAxis.crossVectors(p.spinePoseFrom, UP);
    if (p.spinePoseAxis.lengthSq() > 1e-6) p.spinePoseAxis.normalize(); else p.spinePoseAxis.set(0, 0, 0);
    p.spinePoseTurn = p.spinePoseFrom.angleTo(UP) + p.vertNormal.angleTo(UP);
    p.spinePoseVariant++;
    p.vertAnchor.copy(far.at);
    p.transferCoolT = .3;
    p.score(CONST.ptsSpine, 'Spine Transfer');
    sfx.play('woosh2', .7);
    p.emitSparks?.(8, 0xa0e8ff, 2);
    this.count++;
    this.last = eased ? 'spine' : 'spine at speed';
    this.onFly?.();
  }

  /** This tick's planar velocity across the spine: the engine moves him along it in the air. His drift
   * along the coping goes on from what it was and is let out by the time he is across, all of it still
   * covered (1 + 2s - 3s^2 of it, s the share of the crossing gone): left on to the landing, it was all of
   * his travel once he was across, and swung the way he moved from the far wall onto the coping. */
  private steer(crossing: Crossing, t: number): void {
    const p = this.player as any;
    const s = Math.min(1, Math.max(0, t) / crossing.time);
    const speed = s >= 1 ? 0 : crossing.eased ? crossing.distance / crossing.time * 6 * s * (1 - s) : crossing.distance / crossing.time;
    const keep = s >= 1 ? 0 : 1 + 2 * s - 3 * s * s;
    const hx = crossing.across.x * speed + crossing.drift.x * keep, hz = crossing.across.z * speed + crossing.drift.z * keep, h = Math.hypot(hx, hz);
    if (h > 1e-4) { p.axisF.set(hx / h, 0, hz / h); p.axisL.set(p.axisF.z, 0, -p.axisF.x); }
    p.speed = h;
  }

  /** Ground to land on `reach` out over a lip (his metres), or null: the
   * first surface down there, standable, not a hazard, not much over the
   * coping and not the bed of the sea (Shopify's own rule for ground to
   * stand on). */
  private groundAt(rim: Rim, out: THREE.Vector3, reach: number): number | null {
    const level = this.level, p = this.player as any;
    if (!level) return null;
    const killY = (level as any).killY ?? -Infinity;
    this.probe.set(rim.x + out.x * reach, Math.max(rim.y, p.pos.y) + 2.5, rim.z + out.z * reach);
    this.ray.set(this.probe, DOWN);
    this.ray.far = this.probe.y - (rim.y - BEYOND.deepest);
    const hit = this.ray.intersectObjects(level.parkSurfaces?.nearby(this.probe.x, this.probe.z) ?? level.groundMeshes, false)[0];
    if (!hit?.face) return null;
    const data = hit.object.userData, sea = this.sea(hit.point.x, hit.point.z);
    if (data.lethal || data.outOfBounds || hit.point.y > rim.y + BEYOND.rise || hit.point.y < killY + 1) return null;
    if (sea !== null && hit.point.y < sea) return null;
    const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    return normal.y < BEYOND.steepest ? null : hit.point.y;
  }

  /** The ground beyond a lip with no spine behind it: a deck at the coping's
   * height, as the engine finds one, or lower ground further out. */
  private beyond(rim: Rim, out: THREE.Vector3): {y: number; distance: number; deck: boolean} | null {
    const level = this.level, p = this.player as any;
    if (!level) return null;
    const deck = level.meshCopings?.landingBeyond(new THREE.Vector3(rim.x, rim.y, rim.z), out, p.pos.y) ?? null;
    if (deck !== null) return {y: deck, distance: 1.2, deck: true};
    for (const reach of BEYOND.reach) {
      const y = this.groundAt(rim, out, reach);
      if (y !== null) return {y, distance: reach, deck: false};
    }
    return null;
  }

  /** Out over a lip with no spine behind it: armed now, gone as soon as he is over the coping. */
  private armExit(rim: Rim): void {
    const out = new THREE.Vector3(-rim.nx, 0, -rim.nz);
    const landing = this.beyond(rim, out);
    if (!landing) { this.last = 'nowhere beyond'; return; }
    this.exit = {rim, out, landingY: landing.y, distance: landing.distance, deck: landing.deck};
    this.last = 'exit armed';
    this.stepExit();
  }

  /** The engine's own exit, its side-on carry, made once he is high enough. */
  private stepExit(): void {
    const exit = this.exit, p = this.player as any;
    if (!exit) return;
    if (!p.vertAir || !p.pipeHang || p.grounded || p.isBailing) { this.exit = null; this.last = 'exit lost'; return; }
    const over = Math.max(exit.landingY, exit.rim.y) + .12;
    if (p.pos.y < over) {
      // (falling back past the coping, the chance has gone)
      if (p.vVel < 0) { this.exit = null; this.last = 'exit missed'; }
      return;
    }
    const g = TUNING.pipeAirGravity;
    const due = Math.max(.05, (p.vVel + Math.sqrt(Math.max(0, p.vVel * p.vVel + 2 * g * (p.pos.y - exit.landingY)))) / g);
    const toCoping = Math.max(0, (exit.rim.x - p.pos.x) * exit.out.x + (exit.rim.z - p.pos.z) * exit.out.z);
    let speed = TUNING.vertDrift;
    if (!exit.deck) {
      // Onto lower ground: at the speed that comes down on the ground the search found, or
      // slow enough to clear the lip, and only where the ground it comes down on is ground too.
      speed = (toCoping + exit.distance) / due;
      if (speed > EXIT_FASTEST) { this.exit = null; this.last = 'too far'; return; }
      if (speed < EXIT_SLOWEST) {
        speed = EXIT_SLOWEST;
        const reach = speed * due - toCoping, y = this.groundAt(exit.rim, exit.out, reach);
        if (y === null || Math.abs(y - exit.landingY) > 1.5) { this.exit = null; this.last = 'nowhere to land'; return; }
      }
    }
    p.vertAir = false; p.pipeHang = false; p.hangPipe = null; p.lockedCoping = null; p.parkWallGlue = false; p.vertLatVel = 0;
    p.vertGravT = TUNING.vertGravityBlend;
    p.airFromSkate = true; p.airGrav = 'board'; p.floatAir = true; p.airMomentum = true;
    p.axisF.copy(exit.out); p.axisL.set(p.axisF.z, 0, -p.axisF.x); p.speed = speed;
    p.transferCoolT = .3; p.pipeLandGraceT = .35;
    const release = p.vertBoardRelease;
    if (release) { release.stage = 2; release.pressArmed = false; release.holdT = 0; }
    // ...and the rig, which lay along the wall, comes up onto its wheels over the first of that air.
    p.carryLevelSeconds = THREE.MathUtils.clamp(due * CARRY_LEVEL.byLanding, CARRY_LEVEL.least, CARRY_LEVEL.most);
    p.carryLevelFrom = p.landingAlignPose; p.carryLevelT = 0;
    sfx.play('woosh2', .5);
    this.railGrace = RAIL_GRACE;
    this.carry = {out: exit.out.clone(), landsIn: due};
    this.exit = null;
    this.exits++;
    this.last = 'exit';
    this.onFly?.();
  }

  /** Run before the engine's step: the crossing's velocity for this tick, an armed exit, the rail's grace. */
  beforeStep(_input: Input): void {
    const p = this.player as any, dt = CONST.fixedStep;
    if (this.railGrace > 0) this.railGrace = Math.max(0, this.railGrace - dt);
    if (this.pending) {
      const rim = p.vertAir && p.pipeHang && !p.grounded && !p.isBailing ? this.rim() : null;
      if (!rim || rim.ended || p.vVel <= 0) { this.pending = false; if (this.last === 'waiting') this.last = 'too early'; }
      else if (p.pos.y >= rim.y - UNDER) { this.pending = false; this.decide(rim); }
    }
    if (this.carry) {
      this.carry.landsIn = Math.max(0, this.carry.landsIn - dt);
      const out = this.carry.out, along = p.axisF.x * out.x + p.axisF.z * out.z;
      if (p.grounded || p.isBailing || p.state !== 'air' || p.vertAir || p.wallriding || p.wallPlantStickT > 0 || p.wallPlantAge >= 0 ||
        along < .95) this.carry = null;
    }
    const crossing = this.crossing;
    if (crossing) {
      if (!p.vertAir || p.grounded || p.isBailing || p.state !== 'air') this.crossing = null;
      else { crossing.t += dt; this.steer(crossing, crossing.t - dt * .5); }
    }
    if (this.exit) this.stepExit();
  }

  /** Across a spine, the wall the vert camera framed him on before he went:
   * the engine turns his wall's normal to the far one as he goes, and the vert
   * camera, which takes that normal for its up, swung round in the air. */
  get crossingNormal(): THREE.Vector3 | null { return this.crossing ? this.crossing.from : null; }

  /** The way he lands riding, once a crossing is under way or an exit armed, until he lands: down the far
   * wall into the far bowl (his drift along the coping is let out by then), or out over the lip. */
  get heading(): {x: number; z: number} | null {
    return this.crossing ? this.crossing.across : this.exit ? this.exit.out : this.carry?.out ?? null;
  }

  /** A crossing or the exit's carry is under way: it sets his travel itself. */
  get steering(): boolean { return this.crossing !== null || this.carry !== null; }

  /** Seconds until the crossing under way lands on the far wall, or the exit's carry on the ground beyond the lip. */
  get landsIn(): number | null {
    return this.crossing ? Math.max(0, this.crossing.time - this.crossing.t) : this.carry ? this.carry.landsIn : null;
  }

  /** Nothing is drawn by the fork: the engine draws the turn. */
  present(_alpha = 0): void {}
}

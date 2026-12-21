import * as THREE from 'three';
import {copingPlane} from '../vertHangPlane';
import {spineTransferDirectionHeld} from '../vertBoardRelease';
import {spineTransferNormal, SPINE_TRANSFER} from '../vertSkateMotion';
import {legacyVertLandingReplay} from '../boardEjectPolicy';
import {CONST, TUNING} from '../tuning';
import {sfx} from '../audio';
import type {Input} from '../input';
import type {Level} from '../level';
import {PARK_SCALE} from './riderScale';
import {AirProjector, shopifyBlendTime, type PredictedLanding} from './airProjection';

/** Paired opposite coping behind a lip (park metres). Widened slightly beyond
 * Shopify's 1.5 m to catch broader spines and angled transfers reliably. */
const SPINE = {near: .25, far: 2.2, rise: .35, side: .4, facing: Math.cos(THREE.MathUtils.degToRad(50))};
/** The engine lets a hang cross from this far under its coping (his metres). */
const UNDER = .5;
/** How far from his line a coping is looked for when his hang has no lock (his metres). */
const FIND = 1.2;
/** His feet pass this far over the far coping (his metres)... */
const CLEAR = .1;
/** ...and come down this far past its line, on the far wall. */
const PAST = .25;
/** Fastest crossing speed (his metres a second). */
const FASTEST = 9.5;
/** Fallback landing depth under the far coping (park metres) when a ray projection misses. */
const LANDS_UNDER = .3;
/** Seconds after leaving a lip in which coping rails do not smack the board. */
const EXIT_RAIL_GRACE = .45;
/** Candidate outward exit speeds (his metres a second) tested by ballistic trajectory projection:
 * includes lower speeds so high drops onto narrow beaches clear the lip without overshooting into the sea. */
const EXIT_SPEEDS = [2.2, 3.2, TUNING.vertDrift, 6.5, 8.8, 10.5] as const;
/** Live spine tilt tracking parameters (matching Shopify's `stepSpineTilt`). */
const TILT_PLOT_EVERY = .06;
const TILT_LIVE_ANGLE = THREE.MathUtils.degToRad(60);
const TILT_MAX_RATE = Math.PI * 3; // 540 deg/s ceiling for tight late transfers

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
  /** Midpoint past which predicted landings belong to the far side of the spine. */
  farAt: THREE.Vector3;
}
interface SpineTilt {
  from: THREE.Vector3;
  normal: THREE.Vector3;
  liveNormal: THREE.Vector3;
  liveRemaining: number;
  hasLive: boolean;
  current: THREE.Vector3;
  elapsed: number;
  progress: number;
  total: number;
  plotIn: number;
}
interface Exit {
  rim: Rim;
  out: THREE.Vector3;
  landingY: number;
  speed: number;
  deck: boolean;
}

/** Side Pipe Lab's manual vert-plane crossing and exit, paired with Shopify's
 * live trajectory-projection animation (`stepSpineTilt` / `AirAttitude`).
 *
 * ZERO auto-triggering: an untouched vert air or a Jump release with neutral or
 * inward stick always comes back down the same wall.
 *
 * Manual combo (Side Pipe Lab): fresh Cross (`×`) press and release in vert
 * hangtime with the stick held over the lip (camera-relative or straight up):
 * - Paired opposite vert behind the lip: flies BoneMan on a real parabolic arc
 *   across the spine (with coping rail protection and inward carry onto curved
 *   far walls), while continuously projecting the live landing onto the far wall
 *   and smoothly tilting the board through wheels-down onto the real curved wall
 *   normal (`stepSpineTilt`) layered with BoneMan's expressive transfer throw.
 * - Unpaired lip (no opposite vert): projects real ballistic exit arcs across
 *   candidate speeds to find any safe area beyond the lip (decks, higher ledges
 *   below apex, lower drops, ramps or open park, excluding sea and hazards),
 *   uses normal outward drift if none is found, and hands straight to `AirAttitude` +
 *   `AirTurn` from the exact takeoff wall normal so he pitches and lands flush. */
export class SpineTransfers {
  private copings: Coping[] = [];
  private hangPaths: THREE.Vector3[][] = [];
  private crossing: Crossing | null = null;
  private spineTilt: SpineTilt | null = null;
  private exit: Exit | null = null;
  /** Active unpaired exit carry heading and ETA until touchdown or user steering override. */
  private carry: {out: THREE.Vector3; landsIn: number} | null = null;
  /** Early release on the way up before reaching `rim.y - UNDER`: fires as soon as high enough. */
  private pending = false;
  private railGrace = 0;
  private level: Level | null = null;
  private sea: (x: number, z: number) => number | null = () => null;
  private readonly ray = new THREE.Raycaster();
  private readonly probe = new THREE.Vector3();
  private readonly predictedBuf: PredictedLanding = {
    time: 0,
    point: new THREE.Vector3(),
    normal: new THREE.Vector3(0, 1, 0),
    velocity: new THREE.Vector3(),
    lethal: false,
  };
  private readonly desiredUp = new THREE.Vector3();
  private readonly rotAxis = new THREE.Vector3();
  private readonly rotQ = new THREE.Quaternion();
  /** Diagnostics for browser checks. */
  count = 0;
  exits = 0;
  last = '';
  lastLandingError = 0;

  constructor(private readonly player: unknown, private readonly projector = new AirProjector()) {}

  /** Load park copings, engine hang paths and sea height function. */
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
    this.crossing = this.spineTilt = this.exit = this.carry = null;
    this.pending = false;
    this.railGrace = 0;
  }

  /** Let go of the level last loaded: a rider placed on another level, or parked with none, keeps nothing of it. */
  release(): void {
    this.copings = []; this.hangPaths = [];
    this.level = null;
    this.sea = () => null;
    this.restart();
  }

  /** Notifies `AirTurn` the moment a crossing or exit carry launches inside `player.step`. */
  onFly: (() => void) | null = null;

  /** Reset on respawn/teleport/replay entry. */
  restart(): void {
    this.crossing = this.spineTilt = this.exit = this.carry = null;
    this.pending = false;
    this.railGrace = 0;
    this.last = '';
    this.lastLandingError = 0;
  }

  /** Install transfer, rail-grace, and live spine-tilt alignment hooks.
   * Must be installed BEFORE `AirAttitude` and `AirTurn`. */
  install(): void {
    const p = this.player as any, own = p.tryAdjacentSpineTransfer.bind(p);
    const latch = (): void => { const x = p.rawInput?.moveX ?? 0; if (Math.abs(x) > .3) p.sideOnSpinLatch = Math.sign(x); };
    p.tryAdjacentSpineTransfer = (level: Level): boolean => {
      if (p.hangPipe) return own(level);
      if (p.isBailing || !p.vertAir || !p.pipeHang || p.transferCoolT > 0 || this.crossing || this.exit || this.pending) return false;
      const rim = this.rim();
      if (!rim || rim.ended) return false;
      if (!this.over(rim)) return false;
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

    const align = p.updateSurfaceAlignment;
    if (typeof align === 'function') {
      p.updateSurfaceAlignment = (dt: number) => {
        const tilt = this.spineTilt;
        if (tilt && (p.grounded || p.isBailing || !p.vertAir)) {
          if (p.grounded && !p.isBailing) {
            this.lastLandingError = tilt.current.angleTo(p.rideNormal ?? UP);
            p.landingAlignPose = 1;
            p.alignNormal.copy(tilt.current);
          }
          this.spineTilt = null;
        }
        align.call(p, dt);
        this.afterAlignment(dt);
      };
    }
  }

  /** Across the spine behind the lip, or out over it. */
  private decide(rim: Rim): void {
    const far = this.partner(rim, -rim.nx, -rim.nz);
    if (far) this.cross(rim, far);
    else this.armExit(rim);
  }

  /** Stick held over the lip through the camera (Side Pipe Lab), or straight up. */
  private over(rim: Rim): boolean {
    const p = this.player as any, x = p.rawInput?.moveX ?? 0, y = p.rawInput?.moveY ?? 0;
    return spineTransferDirectionHeld(x, y, p.camDir.x, p.camDir.z, -rim.nx, -rim.nz) || (y > .5 && y > Math.abs(x));
  }

  /** The coping his hang is over. */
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

  /** Far coping across a spine from `rim`, looking `out` over it. */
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

  /** Does a crossing of `distance` in `time`, eased or constant speed, keep feet above `top` across the spine? */
  private clears(eased: boolean, distance: number, time: number, nearLine: number, farLine: number, top: number): boolean {
    const p = this.player as any, g = TUNING.pipeAirGravity;
    for (let i = 1; i <= 24; i++) {
      const s = i / 24, x = distance * (eased ? smooth(s) : s), t = s * time;
      if (x < nearLine || x > farLine) continue;
      if (p.pos.y + p.vVel * t - .5 * g * t * t < top) return false;
    }
    return true;
  }

  /** Fly BoneMan across a paired spine onto the far transition wall with live projection-mapped tilt. */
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

    p.lockedCoping = null; p.authoredCopingLock = false; p.parkWallGlue = false;
    const tx = -p.vertNormal.z, tz = p.vertNormal.x;
    const drift = new THREE.Vector3(tx * p.vertLatVel, 0, tz * p.vertLatVel);
    p.vertLatVel = 0;
    this.crossing = {across: c.clone(), drift, distance, time, t: 0, eased, from: p.vertNormal.clone(), farAt: far.at.clone()};
    this.steer(this.crossing, 0);

    // Protect BOTH near and far coping rails for the whole crossing plus landing margin.
    this.railGrace = Math.max(this.railGrace, time + .45);

    // Initial landing projection onto the real curved far transition wall (Shopify `beginSpineAir`).
    const fallbackLandY = far.at.y - LANDS_UNDER * PARK_SCALE;
    const fallbackLand = Math.max(.2, (p.vVel + Math.sqrt(Math.max(0, p.vVel * p.vVel + 2 * g * (p.pos.y - fallbackLandY)))) / g);
    let landTime = fallbackLand;
    const landNormal = new THREE.Vector3(c.x, 0, c.z).normalize();
    if (this.level) {
      const avgSpeed = distance / Math.max(time, .1);
      const hit = this.projector.predict(
        this.level,
        p.pos,
        {x: c.x * avgSpeed + drift.x * .5, y: p.vVel, z: c.z * avgSpeed + drift.z * .5},
        () => g,
        {horizon: 3, minNormalY: .05, sea: this.sea, skipBefore: Math.max(.08, time * .35)},
        this.predictedBuf,
      );
      if (hit && (hit.point.x - far.at.x) * c.x + (hit.point.z - far.at.z) * c.z >= -.15) {
        landTime = Math.max(.2, hit.time);
        landNormal.copy(hit.normal);
      }
    }

    const startUp = p.alignNormal.clone().normalize();
    this.spineTilt = {
      from: startUp.clone(),
      normal: landNormal,
      liveNormal: landNormal.clone(),
      liveRemaining: landTime,
      hasLive: false,
      current: startUp.clone(),
      elapsed: 0,
      progress: 0,
      total: landTime,
      plotIn: 0,
    };

    // The transfer as it is drawn (`SpineTransferMotion`: his grab tuck, and with the flight for it the
    // forward flip), started as the engine's own is and kept to the live landing below. Drawn, not scored.
    p.spinePoseFrom.copy(startUp);
    p.startSpinePose(landTime);
    p.vertNormal.set(c.x, 0, c.z);
    p.spinePoseAxis.crossVectors(p.spinePoseFrom, UP);
    if (p.spinePoseAxis.lengthSq() > 1e-6) p.spinePoseAxis.normalize(); else p.spinePoseAxis.set(0, 0, 0);
    p.spinePoseTurn = p.spinePoseFrom.angleTo(UP) + landNormal.angleTo(UP);
    p.vertAnchor.copy(far.at);
    p.transferCoolT = .3;
    p.score(CONST.ptsSpine, 'Spine Transfer');
    sfx.play('woosh2', .7);
    p.emitSparks?.(8, 0xa0e8ff, 2);
    this.count++;
    this.last = eased ? 'spine' : 'spine at speed';
    this.onFly?.();
  }

  /** Planar velocity across the spine; after clearing the far coping line, keeps a gentle
   * inward carry onto curved far walls instead of stalling horizontally in mid-air. */
  private steer(crossing: Crossing, t: number): void {
    const p = this.player as any;
    const s = Math.min(1, Math.max(0, t) / crossing.time);
    let speed: number;
    if (s >= 1) {
      speed = Math.min(2.0, crossing.distance / Math.max(crossing.time, .2) * .35);
    } else {
      speed = crossing.eased
        ? crossing.distance / crossing.time * 6 * s * (1 - s)
        : crossing.distance / crossing.time;
    }
    const keep = s >= 1 ? 0 : 1 + 2 * s - 3 * s * s;
    const hx = crossing.across.x * speed + crossing.drift.x * keep;
    const hz = crossing.across.z * speed + crossing.drift.z * keep;
    const h = Math.hypot(hx, hz);
    if (h > 1e-4) { p.axisF.set(hx / h, 0, hz / h); p.axisL.set(p.axisF.z, 0, -p.axisF.x); }
    p.speed = h;
  }

  /** Shopify's `stepSpineTilt`: continuously re-projects the spine crossing onto the real
   * curved far wall and smoothly tilts `p.alignNormal` through wheels-down onto it every tick. */
  private afterAlignment(dt: number): void {
    const p = this.player as any;
    const tilt = this.spineTilt;
    if (!tilt || !this.crossing || !p.vertAir || p.grounded || p.isBailing) return;

    if (dt > 0) {
      tilt.elapsed += dt;
      tilt.plotIn -= dt;
      if (tilt.hasLive) tilt.liveRemaining = Math.max(0, tilt.liveRemaining - dt);
      if (tilt.plotIn <= 0 && this.level) {
        tilt.plotIn = TILT_PLOT_EVERY;
        const g = TUNING.pipeAirGravity;
        const c = this.crossing.across;
        const rem = Math.max(0, this.crossing.time - this.crossing.t);
        const vx = p.axisF.x * p.speed, vz = p.axisF.z * p.speed;
        const hit = this.projector.predict(
          this.level,
          p.pos,
          {x: vx, y: p.vVel, z: vz},
          () => g,
          {horizon: 3, minNormalY: .05, sea: this.sea, skipBefore: Math.min(.06, rem * .5)},
          this.predictedBuf,
        );
        if (
          hit &&
          (hit.point.x - this.crossing.farAt.x) * c.x + (hit.point.z - this.crossing.farAt.z) * c.z >= -.15 &&
          hit.normal.angleTo(tilt.normal) < TILT_LIVE_ANGLE
        ) {
          tilt.liveNormal.copy(hit.normal);
          tilt.liveRemaining = hit.time;
          tilt.hasLive = true;
        }
      }
      // Smoothly track the cached live landing surface normal & ETA every tick (Shopify `stepSpineTilt`).
      if (tilt.hasLive) {
        tilt.normal.lerp(tilt.liveNormal, 1 - Math.exp(-dt / .12)).normalize();
        tilt.total = shopifyBlendTime(tilt.total, tilt.elapsed, tilt.liveRemaining, dt, .12);
      }

      // Retime only the remaining turn. A later landing forecast must never
      // rewind a flip or replay the entry from the hang. With a steady ETA
      // this is exactly elapsed / duration, as on a pair of ordinary pipes.
      const duration = Math.max(tilt.total - SPINE_TRANSFER.settle, .08);
      const remaining = Math.max(dt, duration - tilt.elapsed + dt);
      tilt.progress += (1 - tilt.progress) * (dt / remaining);
      spineTransferNormal(tilt.from, tilt.normal, tilt.progress, this.desiredUp);

      const angle = tilt.current.angleTo(this.desiredUp);
      if (angle > 1e-5) {
        this.rotAxis.crossVectors(tilt.current, this.desiredUp);
        if (this.rotAxis.lengthSq() > 1e-10) {
          const step = Math.min(angle, TILT_MAX_RATE * dt);
          tilt.current.applyQuaternion(this.rotQ.setFromAxisAngle(this.rotAxis.normalize(), step)).normalize();
        }
      }
      // His drawn transfer keeps the landing as it is plotted now: the board is let go, and a flip is
      // round, by the wall he will really meet (Shopify re-times its somersault to the landing the same way).
      if (p.spinePoseDuration > 0) {
        p.spinePoseFlight = Math.max(tilt.elapsed, tilt.total);
        p.spinePoseDuration = tilt.progress < 1 ? tilt.elapsed / tilt.progress : Math.min(duration, tilt.elapsed);
        p.spinePoseElapsed = tilt.elapsed;
      }
    }

    p.alignNormal.copy(tilt.current);
    p.alignPose = 1;
    p.landingAlignPose = 1;
  }

  /** Probe for a standable deck/ledge immediately behind an unpaired lip (including
   * slightly higher ledges that BoneMan's live apex clears). */
  private deckBeyond(rim: Rim, out: THREE.Vector3, apexY: number): number | null {
    const level = this.level, p = this.player as any;
    if (!level) return null;
    const engineDeck = level.meshCopings?.landingBeyond(new THREE.Vector3(rim.x, rim.y, rim.z), out, Math.max(p.pos.y, apexY)) ?? null;
    if (engineDeck !== null && engineDeck <= apexY - .15) return engineDeck;
    const killY = (level as any).killY ?? -Infinity;
    for (const reach of [1.0, 1.6]) {
      this.probe.set(rim.x + out.x * reach, apexY + 1.5, rim.z + out.z * reach);
      this.ray.set(this.probe, DOWN);
      this.ray.far = Math.max(4, apexY + 1.5 - (rim.y - 1.2));
      const hit = this.ray.intersectObjects(level.parkSurfaces?.nearby(this.probe.x, this.probe.z) ?? level.groundMeshes, false)[0];
      if (!hit?.face) continue;
      const data = hit.object.userData, sea = this.sea(hit.point.x, hit.point.z);
      if (data.lethal || data.outOfBounds || hit.point.y < killY + 1 || (sea !== null && hit.point.y < sea)) continue;
      if (hit.point.y > apexY - .15 || hit.point.y < rim.y - .9) continue;
      const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize();
      if (n.y >= .7) return hit.point.y;
    }
    return null;
  }

  /** Search real ballistic exit arcs over an unpaired lip to find any safe landing beyond it:
   * decks, higher ledges below apex, lower plazas/drops, or receiving ramps/bowls. */
  private solveExit(rim: Rim, out: THREE.Vector3): Exit | null {
    const level = this.level, p = this.player as any;
    if (!level) return null;
    const gPipe = TUNING.pipeAirGravity;
    const apexY = p.pos.y + Math.max(0, p.vVel) * Math.max(0, p.vVel) / (2 * gPipe);

    const deckY = this.deckBeyond(rim, out, apexY);
    if (deckY !== null) {
      return {rim, out, landingY: deckY, speed: TUNING.vertDrift, deck: true};
    }

    // Starting point for projection: when rising below lip, project from coping-clearance height.
    const overY = rim.y + .12;
    let startY = p.pos.y, startVy = p.vVel;
    if (startY < overY) {
      const disc = startVy * startVy - 2 * gPipe * (overY - startY);
      if (disc < 0) return null;
      startY = overY;
      startVy = Math.sqrt(disc);
    }
    const startPos = {x: p.pos.x, y: startY, z: p.pos.z};
    const toCoping = Math.max(0, (rim.x - p.pos.x) * out.x + (rim.z - p.pos.z) * out.z);
    for (const speed of EXIT_SPEEDS) {
      // Must clear the coping line before dropping below it.
      const clearT = (toCoping + .25) / speed;
      const yAtCoping = startY + startVy * clearT - .5 * gPipe * clearT * clearT;
      if (yAtCoping < rim.y + .02) continue;
      const hit = this.projector.predict(
        level,
        startPos,
        {x: out.x * speed, y: startVy, z: out.z * speed},
        (vy, t) => p.airGravityAt(vy, Math.max(0, TUNING.vertGravityBlend - t)),
        {horizon: 3.5, minNormalY: .25, sea: this.sea, footprint: false, skipBefore: Math.max(.08, clearT * .8)},
        this.predictedBuf,
      );
      if (!hit) continue;
      const past = (hit.point.x - rim.x) * out.x + (hit.point.z - rim.z) * out.z;
      if (past < .35) continue;
      return {rim, out, landingY: hit.point.y, speed, deck: false};
    }
    // A clear lip is enough for a manual exit. The rim height times the
    // animation over open space and never creates a landing surface.
    return legacyVertLandingReplay() ? null : {rim, out, landingY: rim.y, speed: TUNING.vertDrift, deck: false};
  }

  /** Out over a lip with no paired spine behind it: armed now, released once over the coping. */
  private armExit(rim: Rim): void {
    const out = new THREE.Vector3(-rim.nx, 0, -rim.nz);
    const solved = this.solveExit(rim, out);
    if (!solved) { this.last = 'nowhere beyond'; return; }
    this.exit = solved;
    this.last = 'exit armed';
    this.stepExit();
  }

  /** Release the vert hang plane once above the lip, handing alignment straight to `AirAttitude`. */
  private stepExit(): void {
    const exit = this.exit, p = this.player as any;
    if (!exit) return;
    if (!p.vertAir || !p.pipeHang || p.grounded || p.isBailing) { this.exit = null; this.last = 'exit lost'; return; }
    const over = Math.max(exit.deck ? exit.landingY : exit.rim.y, exit.rim.y) + .12;
    if (p.pos.y < over) {
      if (p.vVel < 0) { this.exit = null; this.last = 'exit missed'; }
      return;
    }

    const g = TUNING.pipeAirGravity;
    const due = Math.max(.05, (p.vVel + Math.sqrt(Math.max(0, p.vVel * p.vVel + 2 * g * Math.max(0, p.pos.y - exit.landingY)))) / g);
    // Preserve the exact takeoff wall normal so `AirAttitude` smoothly curves from it to the landing surface
    // instead of snapping upright via `carryLevelT`.
    const startNormal = p.alignNormal.clone().normalize();
    p.vertAir = false; p.pipeHang = false; p.hangPipe = null; p.lockedCoping = null; p.parkWallGlue = false; p.vertLatVel = 0;
    p.vertGravT = TUNING.vertGravityBlend;
    p.airFromSkate = true; p.airGrav = 'board'; p.floatAir = true; p.airMomentum = true;
    p.axisF.copy(exit.out); p.axisL.set(p.axisF.z, 0, -p.axisF.x); p.speed = exit.speed;
    p.transferCoolT = .3; p.pipeLandGraceT = .35;
    p.carryLevelT = -1;
    p.alignNormal.copy(startNormal);
    p.alignPose = 1;
    p.landingAlignPose = 1;
    const release = p.vertBoardRelease;
    if (release) release.transferred = true;
    sfx.play('woosh2', .5);
    this.railGrace = EXIT_RAIL_GRACE;
    this.carry = {out: exit.out.clone(), landsIn: due};
    this.exit = null;
    this.exits++;
    this.last = 'exit';
    this.onFly?.();
  }

  /** Run before the engine's step: crossing velocity, armed exit, pending early release, rail grace. */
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
      if (!p.vertAir || p.grounded || p.isBailing || p.state !== 'air') {
        this.crossing = null;
        if (p.grounded || p.isBailing) this.spineTilt = null;
      } else {
        crossing.t += dt;
        this.steer(crossing, crossing.t - dt * .5);
      }
    }
    if (this.exit) this.stepExit();
  }

  /** Wall normal kept by the vert camera until touchdown across a spine. */
  get crossingNormal(): THREE.Vector3 | null { return this.crossing ? this.crossing.from : null; }

  /** True while a spine crossing owns `alignNormal`. */
  get crossingActive(): boolean { return this.crossing !== null; }

  /** Heading he lands riding, once a crossing is under way or an exit armed, until touchdown. */
  get heading(): {x: number; z: number} | null {
    return this.crossing ? this.crossing.across : this.exit ? this.exit.out : this.carry?.out ?? null;
  }

  /** A crossing or the exit's carry is under way. */
  get steering(): boolean { return this.crossing !== null || this.carry !== null; }

  /** Seconds until the active crossing or exit carry lands. */
  get landsIn(): number | null {
    if (this.spineTilt && this.crossing) return Math.max(0, this.spineTilt.total - this.spineTilt.elapsed);
    return this.crossing ? Math.max(0, this.crossing.time - this.crossing.t) : this.carry ? this.carry.landsIn : null;
  }

  /** Presentation is owned by `afterAlignment` and `SkateAnimation`. */
  present(_alpha = 0): void {}
}

import * as THREE from 'three';
import type { Stone } from './level';
import { STAGE_SOUNDS, type StageSound } from './stageSounds';

type Vec = [number, number, number];

/** Where a body stands before it arrives, or after it has left, relative to
 * the place its component is authored: a turn about a world point, then a shift. */
export interface CuePose {
  move?: Vec;
  /** Degrees about `axis` (default +X) through `pivot` (default the component's own point). */
  turn?: number;
  axis?: Vec;
  pivot?: Vec;
}

export type CueEase = 'fall' | 'slide' | 'launch' | 'linear';
const EASES: readonly CueEase[] = ['fall', 'slide', 'launch', 'linear'];

/** One scripted moment. A mesh plays it once and keeps the result until the
 * next retry; a stone with `pts` rolls that route once. */
export interface SetPieceCue {
  /** The rider entering `zone`; a boulder reaching the body (or `zone`); the fire of an explosion reaching it; or a checkpoint box in `zone` being banked. */
  by: 'runner' | 'boulder' | 'blast' | 'checkpoint';
  /** Trigger box in world space: centre x y z, size x y z, then an optional yaw in degrees. */
  zone?: number[];
  /** `first`: plays once a visit to the level; on every later try it has already happened. `again`: only on those later tries. */
  visit?: 'first' | 'again';
  /** It has hold of the rider from its trigger until it leaves or breaks: he stands still, and can jump. */
  holds?: boolean;
  /** Seconds between the trigger and the first movement. */
  delay?: number;
  /** Seconds of that delay spent trembling. */
  shake?: number;
  /** The component is authored where it ends. It arrives from here and turns solid once it has landed. */
  from?: CuePose;
  /** The component is authored where it starts. It is solid until it leaves for here.
   * Together with `from`: once it has arrived, the next boulder to reach it, or the end of `lasts`, sends it off again. */
  to?: CuePose;
  /** With `from` and `to`: length of the way out in seconds, and how it goes (default: as it came). */
  back?: number;
  leaves?: CueEase;
  /** Length of the move in seconds (default 1.2). */
  seconds?: number;
  ease?: CueEase;
  /** Breaks into the mesh's separate blocks, thrown at this speed in metres a second.
   * Together with `from`: once it has arrived, the next boulder or explosion to reach it breaks it. */
  burst?: number;
  /** With `from` and `burst` or `to`: seconds it stays after it has arrived. Then it breaks, or leaves, by itself. */
  lasts?: number;
  /** Out of sight until its cue. Defaults to true for a routed stone, false for a mesh. */
  hidden?: boolean;
  /** Out of sight once the move is over. */
  gone?: boolean;
  /** Camera rumble, 0 to 1, when it lands, bursts or starts to leave. */
  quake?: number;
  /** Clouds of dust where it lands or breaks (default 1 for solid bodies, 0 for the rest). */
  dust?: number;
  /** What it sounds like, heard where it lands, breaks or starts to leave. */
  sound?: StageSound;
}

/** Machinery: scenery that never stops turning about an axis through its own point. */
export interface Turning {
  axis: Vec;
  /** Degrees a second; negative turns the other way. */
  speed: number;
}

const finite = (value: unknown, low: number, high: number): boolean =>
  typeof value === 'number' && Number.isFinite(value) && value >= low && value <= high;
const vector = (value: unknown, limit: number): value is Vec =>
  Array.isArray(value) && value.length === 3 && value.every(n => finite(n, -limit, limit));
const only = (value: object, keys: readonly string[]): boolean => Object.keys(value).every(key => keys.includes(key));
const validPose = (value: unknown): value is CuePose => {
  if (!value || typeof value !== 'object' || Array.isArray(value) || !only(value, ['move', 'turn', 'axis', 'pivot'])) return false;
  const pose = value as CuePose;
  return (pose.move !== undefined || pose.turn !== undefined) &&
    (pose.move === undefined || vector(pose.move, 400)) &&
    (pose.turn === undefined || finite(pose.turn, -3600, 3600)) &&
    (pose.axis === undefined || vector(pose.axis, 1) && Math.hypot(...pose.axis) > .1) &&
    (pose.pivot === undefined || vector(pose.pivot, 10000));
};

/** The box a body sweeps on its way between its authored place, whose box this is, and that pose. */
export function cueReach(bounds: THREE.Box3, pose: CuePose, home: THREE.Vector3): THREE.Box3 {
  const reach = bounds.clone(), step = new THREE.Matrix4(), part = new THREE.Matrix4(), [x, y, z] = pose.pivot ?? home.toArray(), [mx, my, mz] = pose.move ?? [0, 0, 0];
  const axis = new THREE.Vector3(...(pose.axis ?? [1, 0, 0])).normalize(), turn = THREE.MathUtils.degToRad(pose.turn ?? 0), steps = Math.max(1, Math.ceil(Math.abs(pose.turn ?? 0) / 10));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    step.makeTranslation(x + mx * t, y + my * t, z + mz * t).multiply(part.makeRotationAxis(axis, turn * t)).multiply(part.makeTranslation(-x, -y, -z));
    reach.union(bounds.clone().applyMatrix4(step));
  }
  return reach;
}

export const validTurning = (value: unknown): value is Turning =>
  !!value && typeof value === 'object' && !Array.isArray(value) && only(value, ['axis', 'speed']) &&
  vector((value as Turning).axis, 1) && Math.hypot(...(value as Turning).axis) > .1 && finite((value as Turning).speed, -1080, 1080);

/** `rolling` cues belong to stones: the route is the motion. */
export function validCue(value: unknown, rolling = false): value is SetPieceCue {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
    !only(value, ['by', 'zone', 'visit', 'holds', 'delay', 'shake', 'from', 'to', 'seconds', 'ease', 'back', 'leaves', 'burst', 'lasts', 'hidden', 'gone', 'quake', 'dust', 'sound'])) return false;
  const cue = value as SetPieceCue;
  if (cue.by !== 'runner' && cue.by !== 'boulder' && cue.by !== 'blast' && (cue.by !== 'checkpoint' || rolling) || cue.visit !== undefined && cue.visit !== 'first' && cue.visit !== 'again' ||
    cue.holds !== undefined && (cue.holds !== true || cue.by !== 'runner' || cue.from !== undefined || cue.hidden === true)) return false;
  if (cue.zone === undefined ? cue.by === 'runner' || cue.by === 'checkpoint' || cue.from !== undefined || rolling
    : !Array.isArray(cue.zone) || cue.zone.length < 6 || cue.zone.length > 7 || !cue.zone.every(n => finite(n, -10000, 10000)) ||
      cue.zone.slice(3, 6).some(size => size < 1)) return false;
  if (cue.delay !== undefined && !finite(cue.delay, 0, 30) || cue.shake !== undefined && !finite(cue.shake, 0, cue.delay ?? 0) ||
    cue.seconds !== undefined && !finite(cue.seconds, .05, 30) || cue.ease !== undefined && !EASES.includes(cue.ease) ||
    cue.lasts !== undefined && (!finite(cue.lasts, 0, 60) || cue.from === undefined || cue.burst === undefined && cue.to === undefined) ||
    cue.back !== undefined && !finite(cue.back, .05, 30) || cue.leaves !== undefined && !EASES.includes(cue.leaves) ||
    (cue.back !== undefined || cue.leaves !== undefined) && (cue.from === undefined || cue.to === undefined) ||
    cue.sound !== undefined && !STAGE_SOUNDS.includes(cue.sound) ||
    cue.quake !== undefined && !finite(cue.quake, 0, 1) || cue.dust !== undefined && !finite(cue.dust, 0, 12) ||
    cue.hidden !== undefined && typeof cue.hidden !== 'boolean' || cue.gone !== undefined && typeof cue.gone !== 'boolean') return false;
  const motions = cue.from ? cue.burst !== undefined && cue.to !== undefined ? 2 : 1 : [cue.to, cue.burst].filter(motion => motion !== undefined).length;
  if (rolling) return cue.by !== 'blast' && motions === 0 && [cue.burst, cue.seconds, cue.ease, cue.gone, cue.shake, cue.lasts, cue.sound].every(field => field === undefined);
  // A body that arrives stays, unless it leaves again: gone as well would leave a wall that nobody can see.
  if (cue.from && cue.gone && !cue.to) return false;
  return motions === 1 && (cue.from === undefined || validPose(cue.from)) && (cue.to === undefined || validPose(cue.to)) &&
    (cue.burst === undefined || finite(cue.burst, 0, 60));
}

/** A trigger, a hinge, a stone's route and the wire to a ring are places in the world, but they belong to their piece: the editor
 * moves them with it. `place` maps a point; `direct` maps a shift or an axis when the piece turns or is scaled. */
export function moveSetPiece(piece: { t: string; pts?: number[][]; turning?: Turning; cue?: SetPieceCue; bolt?: { wire?: Vec[]; lean?: [number, number] } }, place: (point: Vec) => Vec,
  direct?: (way: Vec, axis: boolean) => Vec, turn = 0): void {
  const { cue, bolt } = piece;
  if (piece.turning && direct && turn) piece.turning.axis = direct(piece.turning.axis, true);
  if (bolt?.wire) bolt.wire = bolt.wire.map(point => place(point));
  if (bolt?.lean && direct) { const [x, , z] = direct([bolt.lean[0], 0, bolt.lean[1]], false); bolt.lean = [x, z]; }
  if (!cue) return;
  if (cue.zone) {
    const [x, y, z, ...size] = cue.zone;
    cue.zone = [...place([x, y, z]), ...size];
    if (turn) cue.zone[6] = ((((cue.zone[6] ?? 0) + turn) % 360) + 360) % 360;
  }
  for (const pose of [cue.from, cue.to]) if (pose) {
    if (pose.pivot) pose.pivot = place(pose.pivot);
    if (direct && pose.move) pose.move = direct(pose.move, false);
    if (direct && pose.turn) pose.axis = direct(pose.axis ?? [1, 0, 0], true);
  }
  if (piece.t === 'stone' && piece.pts) piece.pts = piece.pts.map(point => place(point as Vec));
}

const eased = (ease: CueEase, t: number): number =>
  ease === 'fall' ? Math.pow(t, 2.2) : ease === 'slide' ? t * t * (3 - 2 * t) : ease === 'launch' ? 1 - Math.pow(1 - t, 2.6) : t;
/** Repeatable scatter: the same block always flies the same way. */
const scatter = (seed: number): number => { const n = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); };

/** A box in the world that a rider or a boulder sets off. */
export class Trigger {
  private readonly inverse: THREE.Matrix4 | null = null;
  private readonly half = new THREE.Vector3();
  readonly centre = new THREE.Vector3();
  private readonly local = new THREE.Vector3();
  constructor(zone: number[] | undefined) {
    if (!zone) return;
    this.centre.set(zone[0], zone[1], zone[2]);
    this.half.set(zone[3] / 2, zone[4] / 2, zone[5] / 2);
    this.inverse = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(zone[6] ?? 0)).setPosition(this.centre).invert();
  }
  get placed(): boolean { return this.inverse !== null; }
  /** The point, or a sphere of `radius` around it, touches the box. */
  touches(point: THREE.Vector3, radius = 0): boolean {
    if (!this.inverse) return false;
    this.local.copy(point).applyMatrix4(this.inverse);
    const x = Math.max(0, Math.abs(this.local.x) - this.half.x), y = Math.max(0, Math.abs(this.local.y) - this.half.y),
      z = Math.max(0, Math.abs(this.local.z) - this.half.z);
    return x * x + y * y + z * z <= radius * radius;
  }
}

interface Block {
  first: number; vertices: Float32Array; centre: THREE.Vector3; size: number;
  position: THREE.Vector3; velocity: THREE.Vector3; axis: THREE.Vector3; spin: number; angle: number; wait: number; resting: boolean;
  /** Last leg of the road it was over; what carries it here (null: nothing), and where that was found out. */
  leg: number; ground: number | null; askedX: number; askedZ: number;
}

export type SetPiecePhase = 'ready' | 'waiting' | 'moving' | 'settling' | 'done' | 'leaving' | 'left' | 'broken';
export interface SetPieceBody {
  readonly mesh: THREE.Mesh; readonly cue: SetPieceCue; readonly trigger: Trigger; readonly bounds: THREE.Box3;
  /** The authored place, which owns the collision when the body is solid. */
  readonly home: { position: THREE.Vector3; quaternion: THREE.Quaternion };
  readonly physical: boolean;
  phase: SetPiecePhase; time: number; solid: boolean;
  /** On its way `to` somewhere, after it had come `from` somewhere. */
  away: boolean;
  /** Not on this try: see `visit`. */
  idle: boolean;
  blocks: Block[] | null; pieces: THREE.Mesh | null;
}
export interface CueStone {
  readonly stone: Stone; readonly cue: SetPieceCue; readonly trigger: Trigger; readonly points: THREE.Vector3[]; readonly lengths: number[];
  readonly pace: number; phase: 'ready' | 'waiting' | 'rolling' | 'done'; time: number; travelled: number; speed: number;
}
export interface RollingBody { position: THREE.Vector3; radius: number; velocity: THREE.Vector3; }

export interface SetPieceHost {
  /** Adds the body to the world's ground and walls, or takes it out. */
  solid(mesh: THREE.Mesh, solid: boolean): void;
  /** Height of the road near a falling block, null away from it, undefined on a course without one. Cheap: asked every step. */
  road(block: { position: THREE.Vector3; leg: number }): number | null | undefined;
  /** Height of what really carries a block at this place, looked for from `above` over it to `below` under it. */
  ground(point: THREE.Vector3, above: number, below: number): number | null;
  impact(at: THREE.Vector3, size: number, dust: number, quake: number, kind: 'leave' | 'land' | 'burst' | 'roll', sound?: StageSound): void;
}

const GRAVITY = 26;
const SETTLE = .36;
const PIECE_LIFE = 5;

/** Both the broken body and any attached skin shrink during the last second. */
export function fragmentScale(time: number): number {
  return THREE.MathUtils.clamp(PIECE_LIFE - time, 0, 1);
}

/** Scripted world changes for authored courses: pillars that topple into
 * bridges, faces that burst, floors that leave, extra boulders that cross the
 * road. They run on the fixed step, so a replay and a retry see the same thing. */
export class SetPieces {
  readonly root = new THREE.Group();
  readonly bodies: SetPieceBody[] = [];
  readonly stones: CueStone[] = [];
  private readonly holders: SetPieceBody[] = [];
  private readonly wheels: { mesh: THREE.Mesh; home: THREE.Quaternion; axis: THREE.Vector3; speed: number; body?: SetPieceBody; amount: number }[] = [];
  private readonly turn = new THREE.Quaternion();
  private readonly axis = new THREE.Vector3();
  private readonly offset = new THREE.Vector3();
  private readonly point = new THREE.Vector3();
  private readonly tangent = new THREE.Vector3();
  /** He has been here before: what plays once a visit has played. */
  visited = false;
  constructor(private readonly host: SetPieceHost) { this.root.name = 'set piece fragments'; }

  get active(): boolean { return this.bodies.length > 0 || this.stones.length > 0; }

  /** A wheel turns on its own axle, wherever a cue of its own may carry it. Call after `add` for a body with a cue. */
  addTurning(mesh: THREE.Mesh, turning: Turning): void {
    const body = this.bodies.find(b => b.mesh === mesh);
    mesh.userData.solidDynamic = mesh.userData.wheel = true;
    this.wheels.push({ mesh, home: mesh.quaternion.clone(), axis: new THREE.Vector3(...turning.axis).normalize(),
      speed: THREE.MathUtils.degToRad(turning.speed), body, amount: 0 });
  }
  /** Read off the level's clock, like the moving decks, so that decks and the wheel that carries them stay together. */
  private spin(time: number): void {
    for (const wheel of this.wheels) {
      // (Where it is this step stays, trembling included: only its turn is laid on anew.)
      if (wheel.body) { this.point.copy(wheel.mesh.position); this.pose(wheel.body, wheel.amount); wheel.mesh.position.copy(this.point); }
      else wheel.mesh.quaternion.copy(wheel.home);
      wheel.mesh.quaternion.multiply(this.turn.setFromAxisAngle(wheel.axis, wheel.speed * time % (Math.PI * 2)));
    }
  }

  add(mesh: THREE.Mesh, cue: SetPieceCue, physical: boolean): SetPieceBody {
    mesh.updateWorldMatrix(true, false);
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const body: SetPieceBody = { mesh, cue, trigger: new Trigger(cue.zone), physical,
      bounds: mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld),
      home: { position: mesh.position.clone(), quaternion: mesh.quaternion.clone() },
      phase: 'ready', time: 0, solid: physical, away: false, idle: cue.visit === 'again', blocks: null, pieces: null };
    // Debris and a fallen rider's limbs meet it only `inPlace`, where it is authored (worldSurfaceBinding.ts).
    mesh.userData.solidDynamic = mesh.userData.cued = mesh.userData.inPlace = true;
    this.bodies.push(body); if (cue.holds) this.holders.push(body);
    return body;
  }

  addStone(stone: Stone, points: Vec[], pace: number, cue: SetPieceCue): void {
    const path = points.map(p => new THREE.Vector3(...p)), lengths = [0];
    for (let i = 1; i < path.length; i++) lengths.push(lengths[i - 1] + path[i].distanceTo(path[i - 1]));
    stone.chase = true; // its route, not the patrol loop, moves it
    this.stones.push({ stone, cue, trigger: new Trigger(cue.zone), points: path, lengths, pace,
      phase: 'ready', time: 0, travelled: 0, speed: 0 });
  }

  /** Every rolling mass that can set off a cue this step. */
  /** Everything that rolls: the boulders of a chase and the loose stones of this level. */
  rolling(chasers: readonly RollingBody[]): RollingBody[] {
    const extra = this.stones.filter(s => s.phase === 'rolling').map(s => ({ position: s.stone.mesh.position, radius: s.stone.r,
      velocity: this.along(s, new THREE.Vector3()).multiplyScalar(s.speed) }));
    return [...chasers, ...extra];
  }

  /** `blasts`: the explosions under way, each as far as its fire has got. `banked`: the level's checkpoints, taken or not. */
  update(dt: number, runner: THREE.Vector3, chasers: readonly RollingBody[], time = 0, blasts: readonly RollingBody[] = [], banked: readonly { active: boolean; spawnPos: THREE.Vector3 }[] = []): void {
    if (dt <= 0) return;
    if (this.active) this.play(dt, runner, chasers, blasts, banked);
    if (this.wheels.length) this.spin(time);
  }

  private play(dt: number, runner: THREE.Vector3, chasers: readonly RollingBody[], blasts: readonly RollingBody[], banked: readonly { active: boolean; spawnPos: THREE.Vector3 }[]): void {
    for (const stone of this.stones) this.roll(stone, dt, runner, chasers);
    const rolling = this.rolling(chasers);
    for (const body of this.bodies) {
      if (body.phase === 'broken') { if (body.pieces) this.fly(body, dt); continue; }
      if (body.phase === 'done') {
        const ball = body.cue.from && (body.cue.burst !== undefined || body.cue.to) ? this.met(body, rolling) ?? (body.cue.burst !== undefined ? this.met(body, blasts) : undefined) : undefined;
        if (body.cue.lasts !== undefined) body.time += dt;
        if (!ball && !(body.cue.lasts !== undefined && body.time >= body.cue.lasts)) continue;
        if (body.cue.to) { body.phase = 'leaving'; body.time = 0; this.setSolid(body, false); body.away = true; this.report(body, 'leave'); }
        else { if (ball) this.aim(body, ball); this.shatter(body); }
        continue;
      }
      if (body.phase === 'left') continue;
      if (body.phase === 'ready') {
        if (body.idle) continue;
        const cause = body.cue.by === 'blast' ? blasts : rolling;
        const hit = body.cue.by === 'runner' ? (body.trigger.touches(runner, .5) ? null : undefined)
          : body.cue.by === 'checkpoint' ? (banked.some(box => box.active && body.trigger.touches(box.spawnPos, .5)) ? null : undefined)
          : body.trigger.placed ? cause.find(ball => body.trigger.touches(ball.position, ball.radius)) : this.met(body, cause);
        if (hit === undefined) continue;
        body.phase = 'waiting'; body.time = 0;
        if (body.cue.burst !== undefined && !body.cue.from && hit) this.aim(body, hit);
      } else body.time += dt;
      this.step(body);
      if (body.pieces) this.fly(body, dt);
    }
  }

  private met(body: SetPieceBody, rolling: readonly RollingBody[]): RollingBody | undefined {
    return rolling.find(ball => body.bounds.distanceToPoint(ball.position) <= ball.radius);
  }

  private step(body: SetPieceBody): void {
    const { cue, mesh } = body, delay = cue.delay ?? 0, shake = cue.shake ?? 0, seconds = cue.seconds ?? 1.2;
    if (body.phase === 'waiting') {
      if (body.time < delay) {
        const into = body.time - (delay - shake);
        if (into > 0) {
          this.pose(body, cue.from ? 1 : 0);
          const swing = .035 + .07 * Math.min(1, into / Math.max(.01, shake));
          mesh.position.x += Math.sin(body.time * 71) * swing; mesh.position.z += Math.cos(body.time * 57) * swing;
          mesh.position.y += Math.abs(Math.sin(body.time * 63)) * swing * .5;
        }
        return;
      }
      body.time -= delay; body.phase = 'moving'; mesh.visible = !mesh.userData.editorGhost;
      if (cue.burst !== undefined && !cue.from) { this.shatter(body); return; }
      if (cue.to) { this.setSolid(body, false); this.report(body, 'leave'); }
    }
    if (body.phase === 'moving') {
      const t = Math.min(1, body.time / seconds), at = eased(cue.ease ?? 'fall', t);
      this.pose(body, cue.from ? 1 - at : at);
      if (t < 1) return;
      body.phase = 'settling'; body.time = 0;
      if (cue.from || !cue.gone && (cue.ease ?? 'fall') === 'fall') this.report(body, 'land');
    }
    if (body.phase === 'leaving') {
      const t = Math.min(1, body.time / (cue.back ?? seconds));
      if (t >= 1) this.left(body); else this.pose(body, eased(cue.leaves ?? cue.ease ?? 'fall', t));
    }
    if (body.phase === 'settling') {
      // A heavy body lands with one short rebound, then owns its new place.
      const heavy = cue.from !== undefined && (cue.ease ?? 'fall') === 'fall', t = Math.min(1, body.time / SETTLE);
      if (heavy && t < 1) { this.pose(body, .018 * Math.sin(Math.PI * t) * (1 - t)); return; }
      this.finish(body);
    }
  }

  private pose(body: SetPieceBody, amount: number): void {
    const shift = body.away ? body.cue.to : body.cue.from ?? body.cue.to, { mesh, home } = body, wheel = this.wheels.find(w => w.body === body);
    if (wheel) wheel.amount = amount;
    mesh.userData.inPlace = amount < .02;
    mesh.position.copy(home.position); mesh.quaternion.copy(home.quaternion);
    if (!shift || amount === 0) return;
    if (shift.turn) {
      this.turn.setFromAxisAngle(this.axis.set(...(shift.axis ?? [1, 0, 0])).normalize(), THREE.MathUtils.degToRad(shift.turn) * amount);
      if (shift.pivot) this.offset.set(...shift.pivot); else this.offset.copy(home.position);
      mesh.position.sub(this.offset).applyQuaternion(this.turn).add(this.offset);
      mesh.quaternion.premultiply(this.turn);
    }
    if (shift.move) mesh.position.addScaledVector(this.offset.set(...shift.move), amount);
  }

  private setSolid(body: SetPieceBody, solid: boolean): void {
    if (!body.physical || body.solid === solid) return;
    body.solid = body.mesh.userData.standing = solid; body.mesh.updateWorldMatrix(true, false); this.host.solid(body.mesh, solid);
    if (!solid) this.unsettle(body.bounds);
  }
  /** Rubble that lay on something that is no longer there falls on. */
  private unsettle(gone: THREE.Box3): void {
    for (const { blocks } of this.bodies) for (const block of blocks ?? []) {
      if (gone.distanceToPoint(block.position) > block.size + .5) continue;
      if (block.resting) { block.resting = false; block.velocity.set(0, 0, 0); }
      block.askedX = Infinity;
    }
  }

  private report(body: SetPieceBody, kind: 'leave' | 'land' | 'burst'): void {
    const size = body.bounds.getSize(this.offset).length();
    if (kind === 'land') { body.mesh.updateWorldMatrix(true, false); body.mesh.geometry.boundingBox!.getCenter(this.point).applyMatrix4(body.mesh.matrixWorld); }
    else body.bounds.getCenter(this.point);
    this.host.impact(this.point, size, body.cue.dust ?? (body.physical ? 1 : 0), body.cue.quake ?? 0, kind, body.cue.sound);
  }

  /** The end state, reached by playing it or restored at once on a retry. */
  private finish(body: SetPieceBody): void {
    const { cue, mesh } = body;
    body.phase = cue.burst !== undefined && !cue.from ? 'broken' : 'done'; body.time = 0;
    if (body.phase === 'broken') { this.gone(body); return; }
    this.pose(body, cue.to && !cue.from ? 1 : 0);
    mesh.visible = (!cue.gone || cue.from !== undefined) && !mesh.userData.editorGhost;
    this.setSolid(body, !!cue.from);
  }

  /** It has been and gone. */
  private left(body: SetPieceBody): void { body.phase = 'left'; body.time = 0; body.away = true; this.setSolid(body, false); this.pose(body, 1); body.mesh.visible = !body.cue.gone && !body.mesh.userData.editorGhost; }

  private gone(body: SetPieceBody): void { body.phase = 'broken'; body.time = 0; body.mesh.visible = false; this.setSolid(body, false); }

  private rest(body: SetPieceBody): void {
    this.clear(body);
    body.phase = 'ready'; body.time = 0; body.away = false;
    body.mesh.visible = !body.cue.hidden && !body.mesh.userData.editorGhost;
    // Bring the collider home before it is handed over: the pose at rest of an
    // arriving body is somewhere else, and it is not solid there.
    this.pose(body, 0); this.setSolid(body, !body.cue.from);
    if (body.cue.from) this.pose(body, 1);
    body.mesh.updateWorldMatrix(true, false);
  }

  /** Whether a body is anywhere to be seen: not before a `hidden` cue, nor once it is `gone` or has broken up. */
  present(mesh: THREE.Mesh): boolean {
    const body = this.bodies.find(b => b.mesh === mesh); if (!body) return true;
    const { phase, cue } = body;
    return !(phase === 'broken' || cue.gone && (phase === 'left' || phase === 'done' && !cue.from) || cue.hidden && (phase === 'ready' || phase === 'waiting'));
  }

  /** Whether an explosion is what this body waits for. */
  byBlast(index: number): boolean { return this.bodies[index]?.cue.by === 'blast'; }
  /** Which bodies he would have set off on a way through these points, `reach` metres wide to either side. */
  metAlong(way: readonly THREE.Vector3[], reach: number): boolean[] {
    return this.bodies.map(({ cue, trigger }) => cue.by === 'runner' && way.some(point => trigger.touches(point, reach)));
  }

  /** Something has hold of the rider. It has to have been set off: what waits further on holds nobody. */
  get holding(): boolean { return this.holders.some(body => body.phase === 'waiting' && body.mesh.visible); }
  /** Something that plays once a visit has played. */
  get begun(): boolean { return this.bodies.some(body => body.cue.visit === 'first' && body.phase !== 'ready' && body.phase !== 'waiting'); }

  /** What a checkpoint remembers: which bodies have had their moment by now. (One that sits this try out has not.) */
  happened(): boolean[] { return this.bodies.map(body => body.phase !== 'ready' && !body.idle); }

  /** Resume unchanged mechanisms in a rebuilt scene. A spent body stays
   * absent. Leave any purely visual debris with the scene that owns it. */
  inheritPlaytestState(previous: SetPieces, rows: number[]): void {
    this.visited = previous.visited;
    this.bodies.forEach((body,i) => {
      const old = previous.bodies[rows[i]];
      if (!old) return;
      body.idle = old.idle;
      if (old.phase === 'broken') { this.gone(body); return; }
      body.phase = old.phase;
      body.time = old.time;
      body.away = old.away;
      body.mesh.position.copy(old.mesh.position);
      body.mesh.quaternion.copy(old.mesh.quaternion);
      body.mesh.visible = old.mesh.visible;
      body.mesh.userData.inPlace = old.mesh.userData.inPlace;
      body.mesh.updateWorldMatrix(true,false);
      this.setSolid(body,old.solid);
      const blast = previous.blast.get(old);
      if (blast) this.blast.set(body,{from:blast.from.clone(),travel:blast.travel.clone()});
    });
  }

  /** `behind` answers whether a place lies before the restart, for a cue set off by the rider or by a
   * boulder: what already happened there stays, or what has begun its `delay`; everything ahead is whole again.
   * `passed`: he was put beyond them (a skip), as if he had come by and set them off; without a chase nobody can say
   * which those are, and they stay as they were. (What a blast has done stays done on a skip: its charge is not put back
   * either.) `banked`: what his checkpoint remembers, though a skip back to the
   * start has made everything whole since. */
  reset(behind: ((point: THREE.Vector3, by: SetPieceCue['by'], index: number) => boolean) | null, parked: readonly RollingBody[] = [], passed = false, banked?: readonly boolean[]): void {
    for (const [index, body] of this.bodies.entries()) {
      const at = body.trigger.placed ? body.trigger.centre : body.bounds.getCenter(this.point);
      const happened = body.phase !== 'ready' && !body.idle || passed && body.cue.by === 'runner' || banked?.[index] === true, broken = body.phase === 'broken', left = body.phase === 'leaving' || body.phase === 'left';
      const under = parked.some(ball => body.bounds.distanceToPoint(ball.position) <= ball.radius);
      const pressed = body.cue.by === 'boulder' && (body.trigger.placed ? parked.some(ball => body.trigger.touches(ball.position, ball.radius)) : under);
      const seen = this.visited && body.cue.visit === 'first'; body.idle = !this.visited && body.cue.visit === 'again';
      // A piece for later tries that would leave, or break, is not there at all on the first one.
      if (pressed || seen || body.idle && !body.cue.from || happened && (behind?.(at, body.cue.by, index) || passed && body.cue.by === 'blast')) {
        this.clear(body); body.away = false; const over = (under || seen || body.cue.lasts !== undefined) && body.cue.from !== undefined;
        if (left || over && body.cue.to) this.left(body); else if (broken || over && body.cue.burst !== undefined) this.gone(body); else this.finish(body);
      }
      else this.rest(body);
    }
    for (const stone of this.stones) {
      stone.phase = 'ready'; stone.time = stone.travelled = stone.speed = 0;
      // A visible perch is a warning only. Keep its hitbox empty and
      // exclude it from boulder triggers until the same mesh starts to roll.
      stone.stone.mesh.visible = stone.cue.hidden === false;
      stone.stone.box.makeEmpty(); stone.stone.speed = 0;
      this.place(stone);
    }
  }

  /** For the editor: every body whole, in sight and where it is authored, and every stone at the start of its route. */
  display(): void {
    for (const body of this.bodies) {
      this.clear(body); body.phase = 'ready'; body.time = 0; body.away = false;
      this.pose(body, 0); body.mesh.visible = true; this.setSolid(body, true); body.mesh.updateWorldMatrix(true, false);
    }
    for (const stone of this.stones) { stone.phase = 'ready'; stone.travelled = 0; this.place(stone); stone.stone.mesh.visible = true; }
  }

  // --- extra boulders --------------------------------------------------------
  private along(s: CueStone, out: THREE.Vector3): THREE.Vector3 {
    let i = 0; while (i < s.points.length - 2 && s.lengths[i + 1] <= s.travelled) i++;
    return out.copy(s.points[i + 1]).sub(s.points[i]).normalize();
  }
  private place(s: CueStone): void {
    let i = 0; while (i < s.points.length - 2 && s.lengths[i + 1] <= s.travelled) i++;
    const t = THREE.MathUtils.clamp((s.travelled - s.lengths[i]) / Math.max(1e-6, s.lengths[i + 1] - s.lengths[i]), 0, 1);
    s.stone.mesh.position.copy(s.points[i]).lerp(s.points[i + 1], t); s.stone.mesh.position.y += s.stone.r;
  }
  private roll(s: CueStone, dt: number, runner: THREE.Vector3, chasers: readonly RollingBody[]): void {
    const { mesh, r } = s.stone;
    if (s.phase === 'done') return;
    if (s.phase === 'ready') {
      const set = s.cue.by === 'runner' ? s.trigger.touches(runner, .5) : s.cue.by === 'boulder' && chasers.some(ball => s.trigger.touches(ball.position, ball.radius));
      if (!set) return;
      s.phase = 'waiting'; s.time = 0;
    } else s.time += dt;
    if (s.phase === 'waiting') {
      if (s.time < (s.cue.delay ?? 0)) return;
      s.phase = 'rolling'; s.speed = s.pace; mesh.visible = true;
      this.host.impact(this.point.copy(mesh.position), r * 2, s.cue.dust ?? 1, s.cue.quake ?? 0, 'roll');
    }
    this.along(s, this.tangent);
    // It rolls at its pace, and falls like a stone wherever the route drops away.
    if (this.tangent.y < -.35 || this.tangent.y > .35) s.speed = Math.max(3, s.speed - this.tangent.y * GRAVITY * dt);
    else s.speed += THREE.MathUtils.clamp(s.pace - s.speed, -14 * dt, 14 * dt);
    s.travelled += s.speed * dt;
    if (s.travelled >= s.lengths[s.lengths.length - 1]) {
      s.phase = 'done'; mesh.visible = false; s.stone.box.makeEmpty(); s.stone.speed = 0; return;
    }
    this.place(s); s.stone.speed = s.speed;
    this.axis.set(this.tangent.z, 0, -this.tangent.x);
    if (this.axis.lengthSq() > 1e-6) mesh.rotateOnWorldAxis(this.axis.normalize(), s.speed * dt / r);
    this.point.copy(mesh.position); s.stone.box.setFromCenterAndSize(this.point, this.offset.set(r * 1.55, r * 1.9, r * 1.55));
  }

  // --- bursting bodies -------------------------------------------------------
  private readonly blast = new Map<SetPieceBody, { from: THREE.Vector3; travel: THREE.Vector3 }>();
  private aim(body: SetPieceBody, ball: RollingBody): void {
    this.blast.set(body, { from: ball.position.clone(), travel: ball.velocity.clone() });
  }

  /** Blocks are the mesh's separate shells: triangles that share a vertex index stay together. */
  private split(body: SetPieceBody): Block[] {
    const geometry = body.mesh.geometry, position = geometry.getAttribute('position') as THREE.BufferAttribute, index = geometry.index;
    const count = position.count, parent = Array.from({ length: count }, (_, i) => i);
    const find = (i: number): number => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
    for (let i = 0; i < (index?.count ?? count); i += 3) {
      const a = find(index ? index.getX(i) : i);
      for (const j of [1, 2]) parent[find(index ? index.getX(i + j) : i + j)] = a;
    }
    const groups = new Map<number, number[]>();
    for (let i = 0; i < count; i++) { const root = find(i), list = groups.get(root); if (list) list.push(i); else groups.set(root, [i]); }
    const vertex = new THREE.Vector3(), blocks: Block[] = [];
    // Block vertices are written back as one run each, in the order the pieces' index expects.
    for (const list of groups.values()) {
      const centre = new THREE.Vector3(), vertices = new Float32Array(list.length * 3);
      const world = list.map(i => vertex.fromBufferAttribute(position, i).applyMatrix4(body.mesh.matrixWorld).clone());
      for (const v of world) centre.add(v); centre.multiplyScalar(1 / world.length);
      let size = 0;
      world.forEach((v, k) => { v.sub(centre); size = Math.max(size, v.length()); v.toArray(vertices, k * 3); });
      const block: Block = { first: 0, vertices, centre, size, position: centre.clone(), velocity: new THREE.Vector3(),
        axis: new THREE.Vector3(1, 0, 0), spin: 0, angle: 0, wait: 0, resting: false, leg: 0, ground: null, askedX: Infinity, askedZ: 0 };
      (block as Block & { ids: number[] }).ids = list;
      blocks.push(block);
    }
    return blocks;
  }

  private shatter(body: SetPieceBody): void {
    const { mesh, cue } = body, speed = cue.burst ?? 8, hit = this.blast.get(body);
    this.blast.delete(body);
    this.pose(body, 0); mesh.updateWorldMatrix(true, false);
    const from = hit?.from ?? body.bounds.getCenter(new THREE.Vector3()), travel = hit?.travel ?? new THREE.Vector3();
    const source = mesh.geometry, blocks = this.split(body), order = new Map<number, number>();
    let next = 0;
    for (const block of blocks) {
      block.first = next;
      for (const id of (block as Block & { ids: number[] }).ids) order.set(id, next++);
    }
    const geometry = new THREE.BufferGeometry(), positions = new Float32Array(next * 3);
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
    for (const name of ['color', 'uv']) {
      const attribute = source.getAttribute(name) as THREE.BufferAttribute | undefined; if (!attribute) continue;
      const values = new Float32Array(next * attribute.itemSize);
      for (const [id, to] of order) for (let k = 0; k < attribute.itemSize; k++) values[to * attribute.itemSize + k] = attribute.getComponent(id, k);
      geometry.setAttribute(name, new THREE.BufferAttribute(values, attribute.itemSize));
    }
    const index = source.index, indices: number[] = [];
    for (let i = 0; i < (index?.count ?? source.getAttribute('position').count); i++) indices.push(order.get(index ? index.getX(i) : i)!);
    geometry.setIndex(indices);
    geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(next * 3), 3).setUsage(THREE.DynamicDrawUsage));
    blocks.forEach((block, i) => {
      const away = this.offset.copy(block.centre).sub(from), distance = away.length();
      const near = Math.max(0, 1 - distance / 42), kick = speed * (.35 + .65 * near) * (.75 + .5 * scatter(i + 1));
      // The break runs outward from the blow; far blocks hang a moment, then come down.
      block.wait = distance / 46 + .12 * scatter(i + 7);
      away.normalize();
      block.velocity.copy(away).multiplyScalar(kick).addScaledVector(travel, (.25 + .5 * scatter(i + 3)) * near);
      block.velocity.y = Math.max(block.velocity.y, kick * .25) + 3 * near * scatter(i + 11);
      block.velocity.x += (scatter(i + 13) - .5) * speed * .5; block.velocity.z += (scatter(i + 17) - .5) * speed * .5;
      block.axis.set(scatter(i + 19) - .5, scatter(i + 23) - .5, scatter(i + 29) - .5).normalize();
      block.spin = (1.5 + 5 * scatter(i + 31)) * (.4 + near);
    });
    const pieces = new THREE.Mesh(geometry, mesh.material);
    pieces.frustumCulled = false; pieces.castShadow = mesh.castShadow; pieces.receiveShadow = mesh.receiveShadow;
    pieces.name = `${mesh.name} pieces`; pieces.userData.visualOnly = true; pieces.userData.edgeGrinding = false;
    body.blocks = blocks; body.pieces = pieces; this.root.add(pieces);
    this.report(body, 'burst'); this.gone(body);
    this.write(body);
  }

  private fly(body: SetPieceBody, dt: number): void {
    body.time += dt;
    if (body.time > PIECE_LIFE) { this.clear(body); return; }
    for (const block of body.blocks!) {
      if (block.wait > 0) { block.wait -= dt; continue; }
      if (block.resting) continue;
      block.velocity.y -= GRAVITY * dt; block.position.addScaledVector(block.velocity, dt); block.angle += block.spin * dt;
      if (block.velocity.y >= 0) continue;
      const low = block.size * .45, foot = block.position.y - low, road = this.host.road(block);
      if (road === null || road !== undefined && (foot > road + 2 || foot < road - 3.5)) continue;
      // Down at the road: one look at what is there, good for the next metre. A bank, a kerb or a hole is not the road.
      if (Math.abs(block.position.x - block.askedX) + Math.abs(block.position.z - block.askedZ) > 1) {
        block.ground = this.host.ground(block.position, Math.max(.8, low), road === undefined ? 40 : 6);
        block.askedX = block.position.x; block.askedZ = block.position.z;
      }
      if (block.ground === null || foot > block.ground) continue;
      block.position.y = block.ground + low;
      if (block.velocity.y < -4) { block.velocity.y *= -.28; block.velocity.x *= .55; block.velocity.z *= .55; block.spin *= .5; }
      else block.resting = true;
    }
    this.write(body);
  }

  private write(body: SetPieceBody): void {
    const geometry = body.pieces!.geometry, position = geometry.getAttribute('position') as THREE.BufferAttribute;
    const shrink = fragmentScale(body.time);
    for (const block of body.blocks!) {
      this.turn.setFromAxisAngle(block.axis, block.angle);
      for (let i = 0; i < block.vertices.length; i += 3) {
        this.point.fromArray(block.vertices, i).multiplyScalar(shrink).applyQuaternion(this.turn).add(block.position);
        position.setXYZ(block.first + i / 3, this.point.x, this.point.y, this.point.z);
      }
    }
    position.needsUpdate = true; geometry.computeVertexNormals();
  }

  private clear(body: SetPieceBody): void {
    this.blast.delete(body);
    if (body.pieces) { this.root.remove(body.pieces); body.pieces.geometry.dispose(); }
    body.pieces = null; body.blocks = null;
  }

  dispose(): void { for (const body of this.bodies) this.clear(body); this.root.removeFromParent(); }
}

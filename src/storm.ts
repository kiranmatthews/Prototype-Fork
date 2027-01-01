import * as THREE from 'three';
import { Trigger, type RollingBody, type SetPieceCue } from './setPieces';

// LIGHTNING THAT A LEVEL PLACES. A `bolt` component strikes one place: when the rider or a boulder sets it off, or on a
// beat. It lights the whole picture for a moment, it may show bodies that nobody sees in the dark (`seen`), and with a
// `mark` it burns a ring into the road first and throws whoever stands in it. Everything that decides anything runs on
// the fixed step, so that a replay and a retry see the same storm.

type Vec = [number, number, number];

/** A bolt's own settings, beside `p` (where it strikes) and `cue` (what sets it off). */
export interface BoltData {
  /** Strikes again and again, every so many seconds of the level's clock. Instead of a `cue`. */
  every?: number;
  /** Seconds by which that beat starts later. */
  phase?: number;
  /** With a beat: only while the rider is within so many metres of it, and the beat counts from when he came: the first stroke falls
   * `phase` seconds after that. For a storm that goes with him along a long course, and for a beat that belongs to one place of it.
   * (Without it the beat is that of the level's clock, within BEAT_REACH.) */
  reach?: number;
  /** Metres up to the cloud it comes from (default 130), and how far aside of the place that is, along X and Z. */
  high?: number;
  lean?: [number, number];
  /** How much of the night it lights, 0 to 1 (default 1). A ring that shows nobody lights the road around itself, and the
   * rest only a little (.22): a full flash should always have something to show. */
  flash?: number;
  /** Seconds until it is dark again (default .62). */
  seconds?: number;
  /** Bodies whose `seen` is this name show only in its light. */
  shows?: string;
  /** Radius of a burning ring on the road. Whoever is inside when it strikes is thrown. */
  mark?: number;
  /** Seconds before the strike in which the ring burns up: on a beat (default 1), or during the `delay` of its cue; there
   * it is out of sight until then. Without it a ring with a cue burns from afar, the brighter the nearer the rider is. */
  warn?: number;
  /** A thin line of the same light on the road, as points in the world: it leads to the ring and is seen before it. */
  wire?: Vec[];
  /** How loud, 0 to 1 (default 1). */
  thunder?: number;
  /** With a cue of the rider's that has a `delay`: it strikes only if he is still in its zone when the delay is over. Otherwise it
   * waits for him anew. Something to see for whoever stands still. */
  still?: boolean;
}

const finite = (value: unknown, low: number, high: number): boolean =>
  typeof value === 'number' && Number.isFinite(value) && value >= low && value <= high;
const KEYS = ['every', 'phase', 'reach', 'high', 'lean', 'flash', 'seconds', 'shows', 'mark', 'warn', 'wire', 'thunder', 'still'];
export const validFlashName = (value: unknown): value is string => typeof value === 'string' && /^[\w -]{1,40}$/.test(value);
/** `cue`: what sets it off. A bolt has either that or a beat. */
export function validBolt(value: unknown, cue: SetPieceCue | undefined): value is BoltData {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(key => !KEYS.includes(key))) return false;
  const bolt = value as BoltData;
  return (cue !== undefined) === (bolt.every === undefined) && (bolt.still === undefined || bolt.still === true && cue?.by === 'runner' && (cue.delay ?? 0) > 0) && (bolt.every !== undefined || bolt.phase === undefined && bolt.reach === undefined) && (bolt.reach === undefined || finite(bolt.reach, 10, 600)) && (bolt.mark !== undefined || bolt.warn === undefined && bolt.wire === undefined) &&
    (bolt.wire === undefined || Array.isArray(bolt.wire) && bolt.wire.length >= 2 && bolt.wire.length <= 64 && bolt.wire.every(p => Array.isArray(p) && p.length === 3 && p.every(n => finite(n, -10000, 10000)))) &&
    (bolt.every === undefined || finite(bolt.every, 1.5, 60)) && (bolt.phase === undefined || finite(bolt.phase, 0, 60)) &&
    (bolt.high === undefined || finite(bolt.high, 10, 600)) &&
    (bolt.lean === undefined || Array.isArray(bolt.lean) && bolt.lean.length === 2 && bolt.lean.every(n => finite(n, -400, 400))) &&
    (bolt.flash === undefined || finite(bolt.flash, 0, 1)) && (bolt.seconds === undefined || finite(bolt.seconds, .3, 2)) &&
    (bolt.shows === undefined || validFlashName(bolt.shows)) && (bolt.mark === undefined || finite(bolt.mark, .5, 12)) &&
    (bolt.warn === undefined || finite(bolt.warn, 0, 5)) && (bolt.thunder === undefined || finite(bolt.thunder, 0, 1));
}

/** The light of one bolt after `age` seconds: a hard stroke, a softer second one, dark. Two pulses, never a flicker. */
export function flashCurve(age: number, seconds: number, echo = true): number {
  const t = age / seconds; if (t < 0 || t >= 1) return 0;
  const first = t < .09 ? 1 : Math.exp(-(t - .09) * 9), second = !echo || t < .42 ? 0 : t < .5 ? (t - .42) / .08 : Math.exp(-(t - .5) * 7);
  return Math.min(1, Math.max(first, .62 * second)) * Math.min(1, (1 - t) * 5);
}
/** Seconds between the first pulses of two flashes of the whole picture. A bolt that comes sooner is drawn, heard and felt,
 * but does not light the picture again; one that has something to show takes the light over at once, without its second
 * pulse. A flash that begins within a second of the last pulse has no second one either: never more than three in a second. */
export const FLASH_SPACING = 1.2;
/** A bolt on a beat strikes only when the rider is within so many metres of it. Without a trigger it would light the night,
 * and take the light from the ring beside him, from anywhere in the level. */
export const BEAT_REACH = 600;
/** How much of the night a bolt lights. */
export const share = (data: BoltData): number => data.flash ?? (data.mark !== undefined && data.shows === undefined ? .22 : 1);

export type BoltPhase = 'ready' | 'waiting' | 'lit' | 'done';
export interface StormBolt {
  readonly at: THREE.Vector3; readonly top: THREE.Vector3; readonly data: BoltData; readonly cue: SetPieceCue | undefined; readonly trigger: Trigger;
  readonly seconds: number; phase: BoltPhase; time: number;
  /** How often it has struck since the start, and whether this stroke lights the picture. */
  strikes: number; lights: boolean; echo: boolean;
  /** How far its ring has burnt up, 0 to 1, and how far the scorch it left has cooled (1: none yet, or cold). */
  heat: number; cooled: number;
  readonly mark: MarkView | null; view: BoltView | null;
  /** The last beat it knows of (`every`), and with a `reach` the clock when the rider came into it. */
  beat: number; since: number | null;
}

export interface StormHost {
  /** Dust, rumble and thunder of a stroke. */
  struck(bolt: StormBolt): void;
  /** The ground around a place, within `reach` metres: what lies under a point there, and its slope. */
  ground(around: THREE.Vector3, reach: number): (point: THREE.Vector3) => { y: number; normal: THREE.Vector3 } | null;
}

export class Storm {
  readonly root = new THREE.Group();
  readonly bolts: StormBolt[] = [];
  /** Light of the picture by lightning now, 0 to 1, and where it comes from. */
  flash = 0;
  /** How near the rider is to a ring that burns, 0 to 1. */
  burning = 0;
  readonly flashAt = new THREE.Vector3(0, 100, 0);
  /** One articulated actor can play several flash names without duplicating
   * its skins. It samples the same light threshold as static scenery. */
  performer?: { root: THREE.Object3D; show(shown: ReadonlyMap<string, StormBolt>, flash: number): void };
  private readonly hidden = new Map<string, THREE.Object3D[]>();
  private readonly views: BoltView[] = [];
  private since = FLASH_SPACING; private sinceShown = FLASH_SPACING;
  /** Seconds since the last pulse of the picture, less than nothing while a second one is still to come. */
  private quiet = 1;
  private hit: StormBolt | null = null;
  private staged = false;
  /** Lights what stands around a ring when it strikes. One for the whole level, made with it. */
  private lamp: THREE.PointLight | null = null;
  constructor(private readonly host: StormHost) { this.root.name = 'storm'; this.root.userData.noShadow = true; }

  get active(): boolean { return this.bolts.length > 0 || this.hidden.size > 0; }

  add(p: Vec, data: BoltData, cue: SetPieceCue | undefined): StormBolt {
    const at = new THREE.Vector3(...p), seed = this.bolts.length + 1, lean = data.lean ?? [Math.sin(seed * 12.3) * 34, Math.cos(seed * 7.7) * 34];
    const bolt: StormBolt = { at, top: at.clone().add(new THREE.Vector3(lean[0], data.high ?? 130, lean[1])), data, cue, trigger: new Trigger(cue?.zone),
      seconds: data.seconds ?? .62, phase: 'ready', time: 0, strikes: 0, lights: false, echo: true, heat: 0, cooled: 1, mark: data.mark ? new MarkView(at, data.mark, data.wire) : null, view: null, beat: -1, since: null };
    if (bolt.mark) { this.root.add(bolt.mark.mesh, bolt.mark.glow); if (!this.lamp) { this.lamp = new THREE.PointLight('#bfe8ff', 0, 46, 1.35); this.root.add(this.lamp); } }
    this.bolts.push(bolt);
    return bolt;
  }
  /** A body that only the light of the bolts naming it shows. */
  hide(name: string, body: THREE.Object3D): void {
    const list = this.hidden.get(name); if (list) list.push(body); else this.hidden.set(name, [body]);
    body.visible = false;
  }
  /** Lays the rings on the ground, once the ground is there. */
  settle(): void { for (const bolt of this.bolts) bolt.mark?.drape(this.host); }

  /** Something that plays once a visit has played. */
  get begun(): boolean { return this.bolts.some(bolt => bolt.cue?.visit === 'first' && bolt.strikes > 0); }

  /** The rider was inside a ring when it struck. Asked for once. */
  takeHit(): StormBolt | null { const hit = this.hit; this.hit = null; return hit; }

  update(dt: number, runner: THREE.Vector3, rolling: readonly RollingBody[], clock: number): void {
    if (dt <= 0 || !this.active || this.staged) return;
    this.since += dt; this.sinceShown += dt; this.quiet += dt; this.burning = 0;
    for (const bolt of this.bolts) {
      const { cue, data } = bolt; if (bolt.phase !== 'ready') bolt.time += dt;
      if (bolt.cooled < 1) bolt.cooled = Math.min(1, bolt.cooled + dt / 3.5);
      if (data.every !== undefined) {
        const near = bolt.at.distanceTo(runner) <= (data.reach ?? BEAT_REACH); if (data.reach === undefined) bolt.since = 0; else if (!near) { bolt.since = null; bolt.beat = -1; bolt.heat = 0; if (bolt.phase === 'lit' && bolt.time >= bolt.seconds) this.fade(bolt); continue; } else bolt.since ??= clock;
        const beat = (clock - bolt.since - (data.phase ?? 0)) / data.every, left = (Math.ceil(beat) - beat) * data.every, warn = data.warn ?? 1;
        bolt.heat = beat < -1 ? 0 : THREE.MathUtils.clamp(1 - left / Math.max(.01, warn), 0, 1);
        const whole = Math.floor(beat), next = whole !== bolt.beat; bolt.beat = whole;
        if (next && whole >= 0 && near) { this.strike(bolt, runner); continue; }
      } else if (bolt.phase === 'ready' || bolt.phase === 'waiting') {
        if (bolt.mark && data.warn === undefined) bolt.heat = THREE.MathUtils.clamp(1.25 - bolt.at.distanceTo(runner) / 60, 0, 1);
        const set = bolt.phase === 'ready' && (cue!.by === 'runner' ? bolt.trigger.touches(runner, .5) : rolling.some(ball => bolt.trigger.touches(ball.position, ball.radius)));
        if (set) { bolt.phase = 'waiting'; bolt.time = 0; }
      }
      if (bolt.phase === 'waiting' && data.warn !== undefined) bolt.heat = THREE.MathUtils.clamp((bolt.time - (cue?.delay ?? 0) + data.warn) / Math.max(.01, data.warn), 0, 1);
      if (bolt.mark && bolt.heat > 0) this.burning = Math.max(this.burning, bolt.heat * Math.max(0, 1 - bolt.at.distanceTo(runner) / 48));
      if (bolt.phase === 'waiting' && bolt.time >= (cue?.delay ?? 0)) { if (data.still && !bolt.trigger.touches(runner, .5)) { bolt.phase = 'ready'; bolt.time = bolt.heat = 0; } else this.strike(bolt, runner); }
      else if (bolt.phase === 'lit' && bolt.time >= bolt.seconds) this.fade(bolt);
    }
    this.light();
  }

  private strike(bolt: StormBolt, runner: THREE.Vector3): void {
    bolt.view?.rest(); bolt.view = null; bolt.phase = 'lit'; bolt.time = 0; bolt.strikes++; bolt.heat = 0;
    const shows = bolt.data.shows !== undefined && this.sinceShown >= FLASH_SPACING, clear = this.since >= FLASH_SPACING; bolt.echo = clear && this.quiet >= 1;
    bolt.lights = share(bolt.data) > 0 && (clear || shows);
    if (bolt.lights) { if (!bolt.echo) for (const other of this.bolts) if (other !== bolt) other.lights = false; this.since = 0; this.quiet = bolt.echo ? -bolt.seconds * .5 : 0; if (bolt.data.shows !== undefined) this.sinceShown = 0; }
    if (bolt.mark) {
      bolt.cooled = 0;
      const dx = runner.x - bolt.at.x, dz = runner.z - bolt.at.z;
      if (Math.hypot(dx, dz) <= bolt.data.mark! + .3 && runner.y > bolt.at.y - 4) this.hit = bolt;
    }
    this.drawStroke(bolt);
    this.host.struck(bolt);
  }
  private drawStroke(bolt: StormBolt): void {
    const view = this.views.find(v => !v.owner) ?? this.grow();
    view.owner = bolt; bolt.view = view; view.strike(bolt);
  }

  /** A live edit can replace the scene in the middle of a flash. Rebuild its
   * visual state without firing a second hit, sound or camera impulse. */
  inheritPlaytestState(previous: Storm): void {
    if (!this.bolts.length || !previous.bolts.length) return;
    const key = (b: StormBolt) => JSON.stringify([b.at.toArray(), b.data, b.cue]);
    const available = new Map<string, StormBolt[]>();
    for (const b of previous.bolts) {
      const id = key(b), group = available.get(id);
      if (group) group.push(b); else available.set(id, [b]);
    }
    this.since = previous.since; this.sinceShown = previous.sinceShown; this.quiet = previous.quiet;
    this.flashAt.copy(previous.flashAt);
    for (const b of this.bolts) {
      const old = available.get(key(b))?.shift();
      if (!old) continue;
      const { phase, time, strikes, lights, echo, heat, cooled, beat, since } = old;
      Object.assign(b, { phase, time, strikes, lights, echo, heat, cooled, beat, since });
      if (phase === 'lit') this.drawStroke(b);
    }
    this.light();
  }
  private grow(): BoltView { const view = new BoltView(); this.views.push(view); this.root.add(view.mesh); return view; }
  private fade(bolt: StormBolt): void {
    bolt.phase = bolt.cue ? 'done' : 'ready'; if (bolt.view) { bolt.view.rest(); bolt.view = null; }
  }

  /** What is lit now: the picture, and the bodies that live in a flash. */
  private light(): void {
    let flash = 0, pool = 0; const shown = new Map<string, StormBolt>();
    for (const bolt of this.bolts) {
      bolt.mark?.show(bolt.heat, bolt.cooled, bolt.phase);
      if (bolt.phase !== 'lit') { bolt.mark?.pool(0); continue; }
      const light = flashCurve(bolt.time, bolt.seconds, bolt.echo);
      bolt.view?.show(bolt.time, light);
      if (bolt.data.shows && light > .03) shown.set(bolt.data.shows, bolt);
      if (bolt.lights && light * share(bolt.data) > flash) { flash = light * share(bolt.data); this.flashAt.copy(bolt.top); }
      if (bolt.mark) { if (bolt.lights && light > pool) { pool = light; this.lamp?.position.set(bolt.at.x, bolt.at.y + 5, bolt.at.z); } bolt.mark.pool(bolt.lights ? light : 0); }
    }
    this.flash = flash; if (this.lamp) this.lamp.intensity = 90 * pool;
    for (const [name, bodies] of this.hidden) for (const body of bodies) body.visible = shown.has(name);
    this.performer?.show(shown, flash);
  }

  /** `behind`: whether a trigger lies before the restart. What struck there has struck; all the rest waits again. */
  reset(behind: ((point: THREE.Vector3, by: SetPieceCue['by']) => boolean) | null, visited = false): void {
    for (const bolt of this.bolts) {
      const over = bolt.cue !== undefined && (behind?.(bolt.trigger.centre, bolt.cue.by) === true || bolt.cue.visit === (visited ? 'first' : 'again'));
      bolt.phase = over ? 'done' : 'ready'; bolt.time = 0; bolt.heat = 0; bolt.cooled = 1; bolt.lights = false; if (bolt.data.reach !== undefined) { bolt.since = null; bolt.beat = -1; } if (bolt.view) { bolt.view.rest(); bolt.view = null; }
    }
    this.hit = null; this.light();
  }
  /** What only a flash shows: strokes, rings, the light on the road, hidden bodies. */
  get unseen(): THREE.Mesh[] {
    const meshes: THREE.Mesh[] = this.views.map(view => view.mesh); for (const { mark } of this.bolts) if (mark) meshes.push(mark.mesh, mark.glow);
    for (const bodies of this.hidden.values()) for (const body of bodies) body.traverse(o => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
    this.performer?.root.traverse(o => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
    return meshes;
  }
  /** Behind the loading curtain all of it is in sight once: the first stroke of the ride must not wait for its shaders. */
  warm(on: boolean): void {
    if (!this.active) return; if (!this.views.length) this.grow();
    if (!on) { for (const view of this.views) if (!view.owner) view.rest(); this.light(); return; }
    if (this.performer) this.performer.root.visible = true;
    for (const view of this.views) view.mesh.visible = true;
    for (const { mark } of this.bolts) if (mark) mark.mesh.visible = mark.glow.visible = true;
    for (const bodies of this.hidden.values()) for (const body of bodies) body.visible = true;
  }
  /** For the editor: every hidden body in sight, every ring lit, nothing striking. */
  stage(editing: boolean): void {
    this.staged = editing; this.reset(null); if (!editing) return;
    for (const bodies of this.hidden.values()) for (const body of bodies) body.visible = true;
    for (const bolt of this.bolts) bolt.mark?.show(1, 1, 'ready');
  }
  /** Before a frame is drawn: strokes keep a width that can be seen from wherever the lens stands. */
  face(camera: THREE.Camera, seconds: number): void {
    for (const view of this.views) if (view.owner) view.face(camera);
    MARK_CLOCK.value = seconds;
  }
  dispose(): void {
    for (const view of this.views) view.dispose();
    for (const bolt of this.bolts) bolt.mark?.dispose();
    this.root.removeFromParent();
  }
}

// --- the stroke ------------------------------------------------------------------------------------------------------
const SEGMENTS = 44, BRANCHES = 7, BRANCH_SEGMENTS = 8, LINES = SEGMENTS + BRANCHES * BRANCH_SEGMENTS;
const chance = (n: number): number => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

/** One stroke, as ribbons that always face the lens. */
class BoltView {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  owner: StormBolt | null = null;
  constructor() {
    const geometry = new THREE.BufferGeometry(), vertices = LINES * 4, index: number[] = [];
    for (const [name, size] of [['position', 3], ['aNext', 3], ['aEdge', 3]] as const)
      geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(vertices * size), size).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i < LINES; i++) index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
    geometry.setIndex(index);
    const material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
      uniforms: { uEye: { value: new THREE.Vector3() }, uLight: { value: 0 } },
      vertexShader: /* glsl */`
        attribute vec3 aNext; attribute vec3 aEdge; uniform vec3 uEye; varying float vAcross; varying float vWeight;
        void main(){
          float away=distance(position,uEye),width=aEdge.y*max(.9,away*.011);
          vec3 side=normalize(cross(aNext,uEye-position)+vec3(1e-5));
          vAcross=aEdge.x;vWeight=aEdge.z;
          gl_Position=projectionMatrix*viewMatrix*vec4(position+side*aEdge.x*width,1.);
        }`,
      fragmentShader: /* glsl */`
        uniform float uLight; varying float vAcross; varying float vWeight;
        void main(){
          float x=abs(vAcross),core=1.-smoothstep(.06,.2,x),glow=pow(max(0.,1.-x),2.6);
          gl_FragColor=vec4((vec3(.95,.99,1.)*core*2.2+vec3(.32,.66,1.)*glow*.85)*uLight*vWeight,1.);
        }` });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.name = 'lightning'; this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 6;
    this.mesh.userData.visualOnly = true; this.mesh.raycast = () => {};
  }
  strike(bolt: StormBolt): void {
    const seed = bolt.strikes * 17.3 + bolt.at.x * .13 + bolt.at.z * .07, span = bolt.top.distanceTo(bolt.at), points: THREE.Vector3[] = [];
    const down = bolt.at.clone().sub(bolt.top), a = new THREE.Vector3(1, 0, 0).cross(down).normalize(), b = down.clone().normalize().cross(a);
    for (let i = 0; i <= SEGMENTS; i++) {
      // A slow wander with short, hard kinks on it; both die out towards the place it strikes.
      const t = i / SEGMENTS, end = i === 0 || i === SEGMENTS ? 0 : 1, slow = Math.sin(Math.PI * t) * span * .055, kink = end * Math.min(1, (1 - t) * 6 + .25) * span * .022;
      const wander = (k: number): number => Math.sin(t * 9 + seed * k) * .6 + Math.sin(t * 21 + seed * k * 1.7) * .4;
      points.push(bolt.top.clone().addScaledVector(down, t).addScaledVector(a, wander(1.3) * slow + (chance(seed + i * 3.1) - .5) * kink * 2).addScaledVector(b, wander(2.1) * slow + (chance(seed + i * 5.7) - .5) * kink * 2));
    }
    let line = 0;
    const put = (from: THREE.Vector3, to: THREE.Vector3, w0: number, w1: number, weight: number): void => {
      const { position, aNext, aEdge } = this.mesh.geometry.attributes as Record<string, THREE.BufferAttribute>, dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
      for (let k = 0; k < 4; k++) {
        const end = k >= 2 ? to : from, i = line * 4 + k;
        position.setXYZ(i, end.x, end.y, end.z); aNext.setXYZ(i, dx, dy, dz); aEdge.setXYZ(i, k % 2 ? 1 : -1, k >= 2 ? w1 : w0, weight);
      }
      line++;
    };
    for (let i = 0; i < SEGMENTS; i++) put(points[i], points[i + 1], 1, 1, 1);
    for (let j = 0; j < BRANCHES; j++) {
      const start = 4 + Math.floor(chance(seed + j * 11.9) * (SEGMENTS - 9)), from = points[start].clone(), way = down.clone().normalize();
      way.addScaledVector(a, (chance(seed + j * 2.3) - .5) * 2.4).addScaledVector(b, (chance(seed + j * 4.9) - .5) * 2.4).normalize();
      const reach = span * (.12 + .16 * chance(seed + j)) / BRANCH_SEGMENTS;
      for (let i = 0; i < BRANCH_SEGMENTS; i++) {
        const to = from.clone().addScaledVector(way, reach).addScaledVector(a, (chance(seed + j * 7 + i * 1.7) - .5) * reach).addScaledVector(b, (chance(seed + j * 9 + i * 2.9) - .5) * reach);
        const thin = .6 * (1 - i / BRANCH_SEGMENTS); put(from, to, thin, thin * .8, .7 * (1 - i / BRANCH_SEGMENTS)); from.copy(to);
      }
    }
    for (const name of ['position', 'aNext', 'aEdge']) (this.mesh.geometry.attributes[name] as THREE.BufferAttribute).needsUpdate = true;
    this.mesh.visible = true;
  }
  show(_age: number, light: number): void { this.mesh.visible = light > .05; this.mesh.material.uniforms.uLight.value = light; }
  face(camera: THREE.Camera): void { (this.mesh.material.uniforms.uEye.value as THREE.Vector3).setFromMatrixPosition(camera.matrixWorld); }
  rest(): void { this.owner = null; this.mesh.visible = false; }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

// --- the mark --------------------------------------------------------------------------------------------------------
const MARK_CLOCK = { value: 0 };
const AROUND = 48, RINGS = [0, .55, .8, .92, 1, 1.12], WALL = [0, .35, 1], POOL_AROUND = 32, POOL = [0, .12, .25, .4, .58, .78, 1];

/** The ring a bolt burns into the road before it strikes, with a low curtain of light over it, the wire that leads to it,
 * and the scorch it leaves. */
class MarkView {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  /** The light the stroke throws on the road around it. */
  readonly glow: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  constructor(private readonly at: THREE.Vector3, private readonly radius: number, wire: readonly Vec[] = []) {
    const geometry = new THREE.BufferGeometry(), rows = RINGS.length + WALL.length, ring = rows * (AROUND + 1), count = ring + wire.length * 2, index: number[] = [];
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    const uv = new Float32Array(count * 3); // turn 0..1, distance from the middle (in radii), height of the curtain 0..1 (-1: the floor)
    for (let r = 0; r < rows; r++) for (let i = 0; i <= AROUND; i++) uv.set([i / AROUND, r < RINGS.length ? RINGS[r] : 1, r < RINGS.length ? -1 : WALL[r - RINGS.length]], (r * (AROUND + 1) + i) * 3);
    const position = geometry.getAttribute('position') as THREE.BufferAttribute;
    wire.forEach(([x, y, z], i) => {
      const a = wire[Math.max(0, i - 1)], b = wire[Math.min(wire.length - 1, i + 1)], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1;
      for (const side of [0, 1]) { const k = ring + i * 2 + side, w = (side ? .5 : -.5) / l; position.setXYZ(k, x - dz * w, y, z + dx * w); uv.set([i / (wire.length - 1), side ? 1 : -1, -2], k * 3); }
      if (i) index.push(...[0, 1, 2, 2, 1, 3].map(k => ring + (i - 1) * 2 + k));
    });
    geometry.setAttribute('aRing', new THREE.BufferAttribute(uv, 3));
    for (let r = 0; r < rows - 1; r++) if (r !== RINGS.length - 1) for (let i = 0; i < AROUND; i++) { const a = r * (AROUND + 1) + i, b = a + AROUND + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
    geometry.setIndex(index);
    const material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, premultipliedAlpha: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
      uniforms: { uClock: MARK_CLOCK, uHeat: { value: 0 }, uCooled: { value: 1 }, uSeed: { value: at.x * .37 + at.z * .11 } },
      vertexShader: 'attribute vec3 aRing; varying vec3 vRing; void main(){vRing=aRing;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: /* glsl */`
        uniform float uClock,uHeat,uCooled,uSeed; varying vec3 vRing;
        float hash(float n){return fract(sin(n*91.7+uSeed)*4373.3);}
        // Little arcs that jump round the ring: eight new ones a second, each soft at its ends.
        float arcs(float turn,float beat){float s=0.;for(int i=0;i<4;i++){float k=beat*7.+float(i)*13.;float at=hash(k),len=.05+.09*hash(k+1.);float d=abs(fract(turn-at+.5)-.5);s=max(s,1.-smoothstep(len*.4,len,d));}return s;}
        void main(){
          float turn=vRing.x,far=vRing.y,up=vRing.z,beat=floor(uClock*8.),arc=arcs(turn,beat);
          vec3 cyan=vec3(.45,.93,1.);float heat=uHeat,glow,burnt=0.;vec3 light;
          if(up<-1.5){
            // The wire: a hair of light with sparks that run along it towards the ring. It is gone with the stroke.
            float hair=1.-smoothstep(.1,.32,abs(far)),haze=pow(1.-abs(far),2.),run=pow(fract(turn*2.-uClock*2.6),6.);
            light=cyan*(hair*(.7+1.6*run)+haze*(.18+.5*run))*(.45+.9*heat)*smoothstep(0.,.12,turn);
          }else if(up<0.){
            float ring=smoothstep(.76,.9,far)*(1.-smoothstep(.98,1.12,far));
            float inner=(1.-smoothstep(.0,.95,far))*.16+.10*step(far,.98);
            glow=ring*(.75+.75*arc)+inner;light=cyan*glow*(.35+1.15*heat);
            // Afterwards: a black scorch whose rim glows orange and cools.
            float hot=1.-uCooled;burnt=(1.-smoothstep(.7,1.1,far))*.72*smoothstep(0.,.05,hot)*min(1.,hot*2.);
            light+=vec3(1.,.42,.08)*hot*hot*(ring*1.3+.25*step(far,.8));
          }else{
            float fall=pow(1.-up,1.8);glow=fall*(.34+.8*arc);light=cyan*glow*(.25+heat*.95);
          }
          float lit=step(.001,heat);light=mix(vec3(0.),light,max(lit,step(up,-.5)*step(-1.5,up)*step(uCooled,.999)));
          float alpha=clamp(max(burnt,max(light.r,max(light.g,light.b))*.35),0.,1.);
          gl_FragColor=vec4(light,alpha);
        }` });
    this.mesh = new THREE.Mesh(geometry, material); this.mesh.name = 'lightning mark'; this.mesh.visible = false; this.mesh.renderOrder = 5;
    this.mesh.userData.visualOnly = true; this.mesh.raycast = () => {};
    const flat = new THREE.BufferGeometry(), across = new Float32Array(POOL.length * (POOL_AROUND + 1)), faces: number[] = [];
    flat.setAttribute('position', new THREE.BufferAttribute(new Float32Array(across.length * 3), 3));
    for (let r = 0; r < POOL.length; r++) for (let i = 0; i <= POOL_AROUND; i++) across[r * (POOL_AROUND + 1) + i] = POOL[r];
    flat.setAttribute('aFar', new THREE.BufferAttribute(across, 1));
    for (let r = 0; r < POOL.length - 1; r++) for (let i = 0; i < POOL_AROUND; i++) { const a = r * (POOL_AROUND + 1) + i, b = a + POOL_AROUND + 1; faces.push(a, b, a + 1, a + 1, b, b + 1); }
    flat.setIndex(faces);
    this.glow = new THREE.Mesh(flat, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
      uniforms: { uLight: { value: 0 } }, vertexShader: 'attribute float aFar; varying float vFar; void main(){vFar=aFar;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform float uLight; varying float vFar; void main(){float x=1.-vFar;gl_FragColor=vec4(vec3(.42,.62,.86)*uLight*x*x*(.55+.9*x),1.);}' }));
    this.glow.name = 'lightning on the road'; this.glow.visible = false; this.glow.renderOrder = 4; this.glow.userData.visualOnly = true; this.glow.raycast = () => {};
    this.lay(() => at.y + .06);
  }
  /** `height` also gets the place one row further in, on the same spoke. `carried`: whether there is
   * ground at a place; where there is none, no light falls. */
  private lay(height: (x: number, z: number, inner?: Vec) => number, carried: (x: number, z: number) => boolean = () => true): void {
    const position = this.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i <= AROUND; i++) {
      const turn = i % AROUND / AROUND * Math.PI * 2, C = Math.cos(turn), S = Math.sin(turn); let inner: Vec | undefined, rim = 0;
      for (const [r, share] of RINGS.entries()) {
        const reach = share * this.radius, x = this.at.x + C * reach, z = this.at.z + S * reach;
        inner = [x, height(x, z, inner), z]; if (share === 1) rim = inner[1];
        position.setXYZ(r * (AROUND + 1) + i, ...inner);
      }
      for (const [k, up] of WALL.entries()) position.setXYZ((RINGS.length + k) * (AROUND + 1) + i, this.at.x + C * this.radius, rim + up * Math.min(2.6, 1.2 + this.radius * .4), this.at.z + S * this.radius);
    }
    position.needsUpdate = true; this.mesh.geometry.computeBoundingSphere();
    const pool = this.glow.geometry.getAttribute('position') as THREE.BufferAttribute, far = this.glow.geometry.getAttribute('aFar') as THREE.BufferAttribute, wide = 11 + this.radius;
    for (let r = 0; r < POOL.length; r++) for (let i = 0; i <= POOL_AROUND; i++) {
      const turn = i % POOL_AROUND / POOL_AROUND * Math.PI * 2, x = this.at.x + Math.cos(turn) * POOL[r] * wide, z = this.at.z + Math.sin(turn) * POOL[r] * wide;
      pool.setXYZ(r * (POOL_AROUND + 1) + i, x, height(x, z) - .01, z); far.setX(r * (POOL_AROUND + 1) + i, carried(x, z) ? POOL[r] : 1);
    }
    pool.needsUpdate = far.needsUpdate = true; this.glow.geometry.computeBoundingSphere();
  }
  pool(light: number): void { this.glow.visible = light > .02; this.glow.material.uniforms.uLight.value = light; }
  /** Over bumps and banks alike it lies close on the road. */
  drape(host: StormHost): void {
    const point = new THREE.Vector3(), under = host.ground(this.at, this.radius + 11.5), here = under(this.at), plane = here ?? { y: this.at.y, normal: new THREE.Vector3(0, 1, 0) };
    const slope = (x: number, z: number): number => plane.y - (plane.normal.x * (x - this.at.x) + plane.normal.z * (z - this.at.z)) / Math.max(.2, plane.normal.y);
    const found = (x: number, z: number): number | null => { const y = slope(x, z), hit = under(point.set(x, y + 1.2, z)); return hit && Math.abs(hit.y - y) < 1.2 ? hit.y : null; };
    // The ring goes over bumps and up a curved wall, but not up a step: there it runs on into it.
    this.lay((x, z, inner) => {
      const plain = slope(x, z) + .07, y = found(x, z); if (y === null) return plain; if (!inner) return y + .07;
      const off = inner[1] - slope(inner[0], inner[2]) - .07, rise = y + .07 - plain - off;
      return Math.abs(rise) <= .15 + .6 * Math.hypot(x - inner[0], z - inner[2]) ? y + .07 : plain + off;
    }, (x, z) => found(x, z) !== null);
  }
  show(heat: number, cooled: number, phase: BoltPhase): void {
    const { uniforms } = this.mesh.material; uniforms.uHeat.value = phase === 'done' || phase === 'lit' ? 0 : heat; uniforms.uCooled.value = cooled;
    this.mesh.visible = uniforms.uHeat.value > .001 || cooled < 1;
  }
  dispose(): void { for (const mesh of [this.mesh, this.glow]) { mesh.geometry.dispose(); mesh.material.dispose(); } }
}

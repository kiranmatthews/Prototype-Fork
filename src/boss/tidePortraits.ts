import * as THREE from 'three';
import { BoneSet, type Side, type V3 } from './tideBones';
import { KING_RIG } from './tideKingBody';
import { SIDES } from './tideKingRig';
import { SkinBuilder, rigPlan, type Ring, type RigSpec } from './tideProxy';
import { BAND_RIG } from './tideRegalia';
import { SkinSlot } from './tideSkin';

// KING TIDE'S PORTRAITS for the bar over the picture: public/boss-hud/tide.png, made by tools/king-tide/portraits.mjs from
// his own bones and whatever they wear (a skin in TIDE_SKINS is what is photographed once there is one). The game never
// loads this. The other bosses are painted, bold ink round strong shapes, so he is not simply lit: his colours, the light on
// him and the edges of him are drawn apart and put together as a comic has them, flat tones in ink.
//
// The cells are those of src/boss/meter.ts. Some are shown in front of others, so what has happened to him stays: until the
// third round he is whole, from then on he has a swollen eye, a lump and a broken tusk; and his crown is the bare band in all.

/** A cell of the sheet, and how much finer it is drawn than it is kept. */
const CELL = 448, FINE = 4, COLS = 4;

/** Something of each side of him: his left, his right (which is the one nearer to us). */
type Pair = readonly [number, number];
interface Face {
  /** The head: forward, to his left, over to his right (radians). */
  readonly head: V3;
  /** How far open the jaw is, and pushed to his left (radians). */
  readonly jaw?: number; readonly skew?: number;
  /** How far shut each lid is (0..1) and which way it slopes (down to his nose, +), and the lower one. */
  readonly lids: Pair; readonly slope?: Pair; readonly under?: Pair;
  /** Each brow: how high (m), and turned down to his nose (radians); and how far both stand out (m). */
  readonly lift: Pair; readonly knit: Pair; readonly out?: number;
  /** Where each eye looks: down, and to his left (radians). */
  readonly down?: Pair; readonly side?: Pair;
  /** Each cheek: how big, and how far up (m); and how far up each ear stands (radians). */
  readonly cheeks?: Pair; readonly rise?: Pair; readonly ears?: Pair;
  /** The band on his head: forward, over to his right. */
  readonly band?: Pair;
  /** The blood is in his face; and he has been through two rounds. */
  readonly flush?: boolean; readonly hurt?: boolean;
  /** What is put on him for this one alone, on the same bones, in the bind pose's metres. */
  readonly extra?: (b: SkinBuilder) => void;
}

const WHITE = '#f4f3ee', INK = '#1d2129', TOOTH = '#efece2', TONGUE = '#c4687c', BRUISE = '#7a5b88', LUMP = '#c98592', PLASTER = '#e6c2a4', TEAR = '#cfe3f2', BLOOD = '#b04a68';
const EYE: V3 = [.34, 5.22, .82], NEAR: Side = 'r';
const sided = (S: Side, [x, y, z]: V3): V3 => [S === 'l' ? x : -x, y, z];
/** A place on a ball round his eye, `r` from its middle, so far to his left and up from where it looks. */
const onEye = (S: Side, across: number, up: number, r: number): V3 => { const [x, y, z] = sided(S, EYE); return [x + r * Math.sin(across) * Math.cos(up), y + r * Math.sin(up), z + r * Math.cos(across) * Math.cos(up)]; };

// ---- what a face is made of besides his own

const light = (b: SkinBuilder): void => { for (const S of SIDES) { const [x, y, z] = sided(S, EYE); b.blob('light', [x - .045, y + .045, z + .255], [.042, .047, .02], '#ffffff', `eye_${S}`, { segs: 10, rows: 5 }); } };
/** Another eye over his own, as big as it is told to be; and what is on it. */
const ball = (b: SkinBuilder, S: Side, r: number): void => { b.ball('white', sided(S, EYE), r, WHITE, `eye_${S}`); };
const pin = (b: SkinBuilder, S: Side, r: number): void => { ball(b, S, r); b.blob('pin', onEye(S, 0, 0, r - .01), [.05, .055, .03], INK, `eye_${S}`, { segs: 10, rows: 5 }); };
const cross = (b: SkinBuilder, S: Side): void => { ball(b, S, .29); for (const k of [1, -1]) b.tube('cross', [-.6, -.3, 0, .3, .6].map(t => onEye(S, t, t * k, .285)), .042, INK, `eye_${S}`, { segs: 8, steps: 12 }); };
const spiral = (b: SkinBuilder, S: Side, way: 1 | -1): void => { ball(b, S, .29); b.tube('spiral', Array.from({ length: 34 }, (_, i): V3 => { const a = i / 33 * 15, r = .06 + .92 * i / 33; return onEye(S, way * r * Math.cos(a), r * Math.sin(a), .288); }), .031, INK, `eye_${S}`, { segs: 6, steps: 70 }); };
/** Screwed up tight: a crease that points at his nose. */
const tight = (b: SkinBuilder, S: Side): void => { const m = S === 'l' ? -1 : 1; b.tube('crease', [onEye(S, -.8 * m, .5, .305), onEye(S, .4 * m, .02, .31), onEye(S, -.8 * m, -.46, .305)], [[0, .014], [.35, .042], [.65, .042], [1, .014]], INK, 'head_vol', { segs: 8, steps: 18 }); };
/** The teeth he has above. */
const upper = (b: SkinBuilder, at: readonly number[]): void => { for (const x of at) b.blob('tooth', [x, 4.8, 1.03 - .5 * x * x], [.085, .12, .05], TOOTH, 'head_vol', { k: 3, segs: 8, rows: 5 }); };
const tongue = (b: SkinBuilder): void => {
  b.tube('tongue', [[0, 4.86, .7], [-.02, 5.0, 1.0], [-.08, 5.02, 1.24], [-.16, 4.93, 1.38], [-.22, 4.83, 1.4]], [[0, .16], [.4, .2], [.75, .22], [.93, .17], [1, .04]], TONGUE, 'jaw', { segs: 12, steps: 14, flat: .42 });
  b.tube('groove', [[-.02, 5.1, 1.05], [-.08, 5.105, 1.26], [-.15, 5.0, 1.45], [-.19, 4.92, 1.49]], [[0, .008], [.5, .022], [1, .006]], '#7d3350', 'jaw', { segs: 6, steps: 10 });
};
/** The corner of his mouth, drawn up into his cheek. */
const smirk = (b: SkinBuilder): void => { b.tube('smirk', [[-.56, 4.8, .94], [-.7, 4.9, .87], [-.77, 5.03, .75], [-.75, 5.13, .68]], [[0, .012], [.5, .03], [1, .008]], INK, 'head_vol', { segs: 8, steps: 12 }); };
/** And down past his chin. */
const frown = (b: SkinBuilder): void => { for (const m of [1, -1]) b.tube('frown', [[m * .5, 4.87, 1.0], [m * .61, 4.83, .94], [m * .69, 4.74, .84]], [[0, .012], [.5, .032], [1, .008]], INK, 'jaw', { segs: 8, steps: 12 }); };
/** From the third round on: a lump that comes up through his crown, with a plaster on it, and a tusk with its end gone. */
const hurt = (b: SkinBuilder): void => {
  b.blob('lump', [-.3, 5.82, .42], [.21, .23, .2], LUMP, 'head_vol', { segs: 12, rows: 8, turn: [.1, 0, .2] });
  for (const k of [1, -1]) b.slab('plaster', [-.33, 5.89, .605], [.3, .1, .05], PLASTER, 'head_vol', { cut: .02, turn: [-.45, -.15, .1 + .75 * k] });
  b.blob('stump', [.515, 4.84, 1.02], [.1, .035, .1], TOOTH, 'jaw', { segs: 8, rows: 4, turn: [.5, 0, -.3] });
  for (const [x, z, h] of [[.448, .99, .07], [.56, 1.05, .15]] as const) b.tube('splinter', [[x, 4.81, z], [x + h * .25, 4.84 + h, z + h * .3]], [[0, .066], [1, .008]], TOOTH, 'jaw', { segs: 6, steps: 3 });
};
/** The eye that has had it. */
const swollen = (b: SkinBuilder): void => {
  const [x, y, z] = sided(NEAR, EYE); b.blob('swelling', [x, y, z + .03], [.32, .29, .27], BRUISE, 'head_vol', { segs: 14, rows: 9 });
  b.tube('slit', [-.85, -.4, 0, .4, .8].map((t): V3 => [x + .325 * Math.sin(t), y - .06 + .09 * t * t - .02 * t, z + .035 + .275 * Math.cos(t)]), [[0, .012], [.5, .034], [1, .012]], INK, 'head_vol', { segs: 8, steps: 14 });
};
const drop = (b: SkinBuilder, [x, y, z]: V3, h: number): void => { b.tube('drop', [[x, y + h, z], [x, y - h * .5, z]], [[0, .006], [.35, h * .2], [.75, h * .42], [.93, h * .3], [1, .01]], TEAR, 'head_vol', { segs: 10, steps: 10 }); };

const CALM: Face = { head: [-.03, .36, -.07], jaw: .08, lids: [.72, .5], slope: [-.12, .1], lift: [.16, .02], knit: [-.18, .06], down: [.14, .14], side: [.22, .22], skew: -.1, rise: [0, .06], cheeks: [1, 1.1], extra: b => { light(b); smirk(b); } };
/** (Behind a lid that is shut the eye is turned right away: its pupil stands out, and would come through.) */
const AWAY: Pair = [3, 3];
const FACES: readonly Face[] = [
  CALM,
  { ...CALM, lids: [1.15, 1.15], under: [1, 1], down: AWAY, extra: smirk },
  { head: [.04, .36, .12], lids: [1.9, 1.9], under: [-.6, -.6], down: AWAY, lift: [-.08, -.08], knit: [.5, .5], jaw: .36, skew: .08, rise: [.08, .1], cheeks: [1.2, 1.25], band: [0, -.08], extra: b => { tight(b, 'l'); tight(b, 'r'); upper(b, [-.27, -.09, .09, .27]); } },
  { head: [.08, .36, 0], lids: [.3, .3], slope: [.5, .5], lift: [-.06, -.06], knit: [.55, .55], jaw: .2, extra: light },
  { head: [.05, .36, .1], lids: [.05, .8], slope: [-.35, -.35], lift: [.2, .1], knit: [-.55, -.4], jaw: .06, down: [.02, .3], rise: [-.04, -.05], ears: [-.4, -.5], band: [0, .1], hurt: true, extra: b => { frown(b); swollen(b); drop(b, [.72, 5.62, .72], .2); } },
  { head: [-.05, .36, 0], lids: [0, 0], lift: [.0, .02], knit: [.62, .62], out: .1, jaw: .95, ears: [.4, .4], band: [-.06, -.1], hurt: true, flush: true, extra: b => { pin(b, 'l', .29); pin(b, 'r', .33); upper(b, [-.29, -.04, .27]); b.blob('tongue', [0, 4.93, .66], [.36, .13, .26], TONGUE, 'jaw', { segs: 12, rows: 7 }); } },
  { head: [-.05, .36, .14], lids: [0, 0], lift: [.16, .12], knit: [-.35, -.3], jaw: .5, skew: .14, hurt: true, band: [0, .14], extra: b => { spiral(b, 'l', 1); spiral(b, 'r', -1); upper(b, [-.2, .2]); } },
  { head: [0, .36, .2], lids: [0, 0], lift: [.14, .14], knit: [-.45, -.4], jaw: .62, ears: [-.4, -.5], hurt: true, band: [.05, .24], extra: b => { cross(b, 'l'); cross(b, 'r'); upper(b, [-.2, .2]); tongue(b); } },
];

// ---- him

/** The grey bodies are made for the game, some way off. Here the same shapes are made again out of a good many more points. */
function finer(spec: RigSpec): RigSpec {
  return { ...spec, proxy: b => {
    const { loft, tube } = b;
    b.loft = (part, rings, segs, ...rest) => loft.call(b, part, between(rings), segs * 3, ...rest);
    b.tube = (part, points, r, colour, weigh, o = {}) => tube.call(b, part, points, r, colour, weigh, o.loop ? { ...o, segs: (o.segs ?? 8) * 3, steps: (o.steps ?? points.length * 3) * 2 } : o);
    spec.proxy(b);
  } };
}
/** Two more rings in every gap, on a curve through those there are. */
function between(rings: readonly Ring[]): Ring[] {
  const out: Ring[] = [], on = (a: number, b: number, c: number, d: number, t: number): number => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i + 1 < rings.length; i++) for (let n = 0; n < 3; n++) {
    const t = n / 3, b = rings[i], c = rings[i + 1], a = rings[i - 1] ?? b, d = rings[i + 2] ?? c;
    if (!n) { out.push(b); continue; }
    const v = (k: 'x' | 'y' | 'z'): number => on(a.c[k], b.c[k], c.c[k], d.c[k], t), r = (k: 'rx' | 'rz'): number => Math.max(Math.min(b[k], c[k]), Math.min(Math.max(b[k], c[k]) * 1.06, on(a[k], b[k], c[k], d[k], t)));
    out.push({ c: new THREE.Vector3(v('x'), v('y'), v('z')), x: b.x.clone().lerp(c.x, t).normalize(), z: b.z.clone().lerp(c.z, t).normalize(), rx: r('rx'), rz: r('rz'), k: b.k });
  }
  out.push(rings[rings.length - 1]); return out;
}

/** What of him is in the picture: all that goes with his head, down to his chins. */
const HEAD = new Set(['head', 'head_vol', 'jaw', ...SIDES.flatMap(S => ['eye', 'lid', 'squint', 'brow', 'ear', 'cheek'].map(n => `${n}_${S}`))]);
/** What is told apart by its number, and not only by where it stands out: an eye, and what shuts it. */
const NUMBERED = ['eye', 'lid', 'squint'];
/** How much of each point is that, how much of it his jaw, and its number. */
function tag(mesh: THREE.SkinnedMesh, ids: readonly string[], whole: boolean): void {
  const g = mesh.geometry, J = g.getAttribute('skinIndex'), W = g.getAttribute('skinWeight'), part = new Float32Array(J.count * 3);
  for (let i = 0; i < J.count; i++) for (let k = 0; k < 4; k++) { const n = ids[J.getComponent(i, k)], w = W.getComponent(i, k); part[i * 3] += w * (whole || HEAD.has(n) ? 1 : n === 'neck_01' ? .2 : 0); if (n === 'jaw') part[i * 3 + 1] += w; if (w > .5) part[i * 3 + 2] = whole ? 0 : NUMBERED.indexOf(n?.slice(0, -2)) + 1; }
  g.setAttribute('part', new THREE.BufferAttribute(part, 3));
}

/** A stain on his skin: where (the bind pose, m), how far round, its colour, and how much of it. */
interface Stain { readonly at: V3; readonly r: number; readonly colour: string; readonly much: number }
const STAINS = 6;

export class Portraits {
  readonly canvas = document.createElement('canvas');
  readonly ready: Promise<unknown>;
  private readonly king = new BoneSet(rigPlan(KING_RIG)); private readonly band = new BoneSet(rigPlan(BAND_RIG));
  private readonly slot = new SkinSlot(finer(KING_RIG), this.king); private readonly ring = new SkinSlot(finer(BAND_RIG), this.band);
  private readonly world = new THREE.Scene(); private readonly sun = new THREE.DirectionalLight('#ffffff', Math.PI);
  private readonly camera = new THREE.PerspectiveCamera(24.4, 1, 2, 12);
  private readonly renderer: THREE.WebGLRenderer;
  private readonly size = CELL * FINE;
  private readonly colours = this.target(); private readonly lit = this.target(); private readonly shape = this.target(true);
  private readonly stains = Array.from({ length: STAINS }, () => ({ at: new THREE.Vector4(0, 0, 0, 1e-3), colour: new THREE.Vector4() }));
  private readonly broken = new THREE.Vector4(0, 0, 0, -1);
  private readonly ink = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: INKED, depthTest: false,
    uniforms: { colours: { value: this.colours.texture }, lit: { value: this.lit.texture }, shape: { value: this.shape.texture }, deep: { value: this.shape.depthTexture }, near: { value: 2 }, far: { value: 12 }, px: { value: 1 / CELL } } }));
  private readonly paper = new THREE.Scene().add(this.ink); private readonly flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  constructor() {
    this.renderer = new THREE.WebGLRenderer({ alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false }); this.renderer.setPixelRatio(1); this.renderer.setSize(this.size, this.size, false);
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap; this.renderer.setClearColor(0, 0);
    this.canvas.width = CELL * COLS; this.canvas.height = CELL * Math.ceil(FACES.length / COLS);
    const { sun, camera, world } = this; world.add(this.king.object, this.band.object, sun, sun.target);
    sun.position.set(-3.2, 9.4, 7.5); sun.target.position.set(0, 5, .3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -1.5, right: 1.5, top: 1.5, bottom: -1.5, near: 2, far: 14 }); sun.shadow.normalBias = .02; sun.shadow.radius = 3;
    camera.position.set(-.03, 6.3, 5.5); camera.lookAt(-.03, 5.035, .2);
    this.ready = Promise.all([this.slot.ready, this.ring.ready]).then(() => { for (const m of this.slot.meshes) tag(m, this.king.bones.map(b => b.name), false); for (const m of this.ring.meshes) tag(m, [], true); });
  }

  /** The whole sheet, as a PNG's address. */
  async sheet(): Promise<string> { await this.ready; this.frame(); FACES.forEach((_f, i) => this.draw(i)); return this.canvas.toDataURL('image/png'); }

  private target(deep = false): THREE.WebGLRenderTarget { return new THREE.WebGLRenderTarget(CELL * FINE, CELL * FINE, { type: THREE.HalfFloatType, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter, ...(deep ? { depthTexture: new THREE.DepthTexture(CELL * FINE, CELL * FINE, THREE.FloatType) } : {}) }); }

  private pose(f: Face): void {
    const { king: set, band } = this, pair = (p: Pair | undefined, S: Side, or = 0): number => p ? p[S === 'l' ? 0 : 1] : or; set.begin();
    set.turn('head', ...f.head); set.turn('jaw', .62 * (f.jaw ?? 0), f.skew ?? 0, -(f.skew ?? 0) * .6);
    for (const S of SIDES) {
      const m = S === 'l' ? 1 : -1, c = pair(f.cheeks, S, 1), knit = pair(f.knit, S);
      set.turn(`eye_${S}`, pair(f.down, S), pair(f.side, S)); set.turn(`lid_${S}`, -.42 + 1.2 * pair(f.lids, S), 0, m * pair(f.slope, S)); set.turn(`squint_${S}`, .3 - .62 * pair(f.under, S), 0, 0);
      set.turn(`brow_${S}`, 0, 0, m * knit); set.place(`brow_${S}`, new THREE.Vector3(-m * .12 * Math.max(0, knit), pair(f.lift, S), f.out ?? .02).applyQuaternion(set.way('head')).add(set.at(`brow_${S}`)), set.way(`brow_${S}`).clone());
      set.place(`cheek_${S}`, new THREE.Vector3(0, pair(f.rise, S), 0).applyQuaternion(set.way('head')).add(set.at(`cheek_${S}`))); set.swell(`cheek_${S}`, c, c, c); set.turn(`ear_${S}`, 0, m * .45, m * pair(f.ears, S));
    }
    set.commit(); set.snap();
    const [fore, over] = f.band ?? [0, 0]; band.begin(); band.place('band_root', set.at('socket_band'), set.way('socket_band').clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(fore, 0, over)))); band.commit(); band.snap();
  }

  /** What has been done to his skin for this one. */
  private stain(f: Face): void {
    const list: Stain[] = [];
    if (f.flush) list.push({ at: [0, 5.35, .7], r: 1.05, colour: BLOOD, much: .75 }, { at: [.6, 5.0, .7], r: .5, colour: BLOOD, much: .8 }, { at: [-.6, 5.0, .7], r: .5, colour: BLOOD, much: .8 }, { at: [-1, 5.2, .05], r: .5, colour: BLOOD, much: .75 });
    if (f.hurt) list.push({ at: sided(NEAR, [.38, 5.2, .9]), r: .42, colour: BRUISE, much: .9 });
    this.stains.forEach((s, i) => { const o = list[i]; if (o) { s.at.set(...o.at, o.r); const c = new THREE.Color(o.colour); s.colour.set(c.r, c.g, c.b, o.much); } else s.colour.set(0, 0, 0, 0); });
    if (f.hurt) this.broken.set(.555, 5.1, 1.06, .26); else this.broken.w = -1;
  }

  draw(i: number): void {
    const { renderer } = this; this.look(FACES[i], [['colours', this.colours], ['lit', this.lit], ['shape', this.shape]]); renderer.setRenderTarget(null); renderer.clear(); renderer.render(this.paper, this.flat);
    // (halved and halved again: every point of the fine one counts the same)
    let from: CanvasImageSource = renderer.domElement; for (let s = this.size / 2; s >= CELL; s /= 2) { const c = document.createElement('canvas'); c.width = c.height = s; const pen = c.getContext('2d')!; pen.imageSmoothingQuality = 'low'; pen.drawImage(from, 0, 0, s, s); from = c; }
    const pen = this.canvas.getContext('2d')!, x = i % COLS * CELL, y = Math.floor(i / COLS) * CELL; pen.clearRect(x, y, CELL, CELL); pen.drawImage(from, x, y);
  }

  /** The head of a skin may be bigger than the grey one, and its ears and tusks longer, and none of it is to be cut off by the edge of its cell. So all eight are looked at from further off first, and
   * if one of them does not fit in with the ink round it, all are made smaller: they take each other's place in the bar, and must not jump. */
  private frame(): void {
    const { renderer, camera } = this, n = 1024, wide = 2, small = new THREE.WebGLRenderTarget(n, n), seen = new Uint8Array(n * n * 4), lo = [wide, wide], hi = [-wide, -wide], within = (px: number): number => 1 - 2 * px / CELL;
    camera.zoom = 1 / wide; camera.updateProjectionMatrix();
    for (const f of FACES) {
      this.look(f, [['shape', small]]); renderer.readRenderTargetPixels(small, 0, 0, n, n, seen);
      for (let i = 0; i < n * n; i++) if (seen[i * 4 + 3] > 127) for (const [k, at] of [i % n, Math.floor(i / n)].entries()) { const u = ((at + .5) / n * 2 - 1) * wide; lo[k] = Math.min(lo[k], u); hi[k] = Math.max(hi[k], u); }
    }
    small.dispose(); camera.zoom = 1;
    if (Math.max(...hi, -lo[0], -lo[1]) > within(9.5)) {
      const most = within(14), k = camera.zoom = Math.min(1, ...[0, 1].map(a => 2 * most / (hi[a] - lo[a]))), [right, up] = [0, 1].map(a => Math.max(0, -most - lo[a] * k) - Math.max(0, hi[a] * k - most)); camera.setViewOffset(2, 2, -right, up, 2, 2);
    }
    camera.updateProjectionMatrix();
  }

  /** Him with this face on, looked at in each of these ways. */
  private look(f: Face, ways: readonly (readonly ['colours' | 'lit' | 'shape', THREE.WebGLRenderTarget])[]): void {
    const { renderer, world, camera, king, slot, ring } = this, hung: THREE.SkinnedMesh[] = []; this.pose(f); this.stain(f);
    if (f.extra || f.hurt) {
      const b = new SkinBuilder(KING_RIG.joints), spec = finer({ ...KING_RIG, proxy: b => { if (f.hurt) hurt(b); f.extra?.(b); } }); spec.proxy(b);
      const mesh = new THREE.SkinnedMesh(b.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true })); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; king.object.add(mesh); mesh.bind(king.skeleton, new THREE.Matrix4()); tag(mesh, [], true); hung.push(mesh);
    }
    const all = [...slot.meshes, ...ring.meshes, ...hung], own = all.map(m => m.material), made: THREE.Material[] = [];
    for (const [pass, target] of ways) {
      all.forEach((m, n) => { const paint = [own[n]].flat().map(o => { const p = this.material(pass, o as THREE.MeshStandardMaterial, slot.meshes.includes(m)); made.push(p); return p; }); m.material = Array.isArray(own[n]) ? paint : paint[0]; if (pass === 'lit') made.push(m.customDepthMaterial = this.material('shadow', [own[n]].flat()[0] as THREE.MeshStandardMaterial, slot.meshes.includes(m))); });
      renderer.setRenderTarget(target); renderer.clear(); renderer.render(world, camera);
    }
    all.forEach((m, n) => { m.material = own[n]; }); for (const p of made) p.dispose(); for (const m of hung) { m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
  }

  /** One of the three ways he is looked at: his colours and nothing else, the light on him and nothing else, and which way every point of him faces; or how he looks to the lamp. */
  private material(pass: 'colours' | 'lit' | 'shape' | 'shadow', from: THREE.MeshStandardMaterial, skin: boolean): THREE.Material {
    const side = THREE.DoubleSide, m = pass === 'colours' ? new THREE.MeshBasicMaterial({ side, map: from.map ?? null, color: from.color, vertexColors: from.vertexColors, alphaTest: from.alphaTest })
      : pass === 'lit' ? new THREE.MeshLambertMaterial({ side, color: '#ffffff' }) : pass === 'shape' ? new THREE.MeshNormalMaterial({ side }) : new THREE.MeshDepthMaterial({ side, depthPacking: THREE.RGBADepthPacking });
    m.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, { broken: { value: this.broken }, stainAt: { value: this.stains.map(s => s.at) }, stainOf: { value: this.stains.map(s => s.colour) } });
      shader.vertexShader = `attribute vec3 part; varying vec3 vPart; varying vec3 vBound;\n${shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvPart = part; vBound = (bindMatrix * vec4(position, 1.)).xyz;')}`;
      shader.fragmentShader = `uniform vec4 broken; uniform vec4 stainAt[${STAINS}]; uniform vec4 stainOf[${STAINS}]; varying vec3 vPart; varying vec3 vBound;\n${shader.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (vPart.x < .5 || (${skin} && vPart.y > .9 && distance(vBound, broken.xyz) < broken.w)) discard;`).replace('#include <color_fragment>', `#include <color_fragment>
        ${pass === 'colours' && skin ? `vec3 was = diffuseColor.rgb; float flesh = smoothstep(.12, .16, max(was.r, max(was.g, was.b))) * (1. - smoothstep(.55, .7, min(was.r, min(was.g, was.b))));
        for (int i = 0; i < ${STAINS}; i++) diffuseColor.rgb = mix(diffuseColor.rgb, stainOf[i].rgb, flesh * stainOf[i].w * (1. - smoothstep(.55, 1., distance(vBound, stainAt[i].xyz) / stainAt[i].w)));` : ''}`)}`;
      // (what is nothing is 0 there, and what is something 1 and its number)
      if (pass === 'shape') shader.fragmentShader = shader.fragmentShader.replace(/}\s*$/, 'gl_FragColor.a = 1. + floor(vPart.z + .5); }');
    };
    m.customProgramCacheKey = () => `portrait-${pass}-${skin}`; return m;
  }
}

/** The three of them put together: his colours in a few flat tones, ink where one thing ends and another begins, and a bold line round all of it. */
const INKED = /* glsl */`
#include <packing>
uniform sampler2D colours, lit, shape, deep; uniform float near, far, px; varying vec2 at;
const vec3 INK = vec3(.0144, .0048, .0123); // (#200f1d, the ink of the rest of the bar)
float away(vec2 p) { return -perspectiveDepthToViewZ(texture2D(deep, p).x, near, far); }
vec3 faces(vec2 p) { return texture2D(shape, p).xyz * 2. - 1.; }
void main() {
  float here = min(1., texture2D(shape, at).w), which = texture2D(shape, at).w, d = away(at), line = 0., round = here; vec3 n = faces(at);
  for (int i = 0; i < 16; i++) {
    float a = float(i) * .3926991; vec2 way = vec2(cos(a), sin(a)) * px;
    if (here > .5) for (int k = 1; k <= 2; k++) {
      vec2 p = at + way * (k == 1 ? 1.1 : 2.1); float on = texture2D(shape, p).w; if (on < .5) continue; line = max(line, step(.5, abs(on - which)));
      line = max(line, smoothstep(.05, .09, abs(away(p) - d))); if (k == 1) line = max(line, smoothstep(.42, .62, 1. - dot(faces(p), n)));
    }
  }
  if (here < .5) for (int i = 0; i < 48; i++) { float a = float(i) * .1308997; vec2 way = vec2(cos(a), sin(a)) * px; for (int k = 1; k <= 4; k++) round = max(round, min(1., texture2D(shape, at + way * 8.5 * float(k) * .25).w)); }
  vec3 colour = texture2D(colours, at).rgb; float l = texture2D(lit, at).r;
  // Three tones, and a little of what lies between them.
  float tone = .5 * smoothstep(.16, .26, l) + .5 * smoothstep(.58, .7, l); tone = mix(tone, l, .3);
  float grey = dot(colour, vec3(.3, .55, .15)); colour = max(vec3(0.), mix(vec3(grey), colour, 1.45));
  vec3 paint = colour * mix(vec3(.24, .21, .42), vec3(1.22, 1.17, 1.08), tone);
  // The sheen of something that lives in the sea, and the sky behind him along his far side.
  paint += vec3(.34) * smoothstep(.95, .985, dot(n, normalize(vec3(-.36, .5, .79))));
  paint += vec3(.10, .16, .30) * smoothstep(.62, .8, 1. - n.z) * smoothstep(.1, .5, n.x);
  paint = mix(paint, INK, line); if (here < .5) paint = INK;
  gl_FragColor = vec4(paint, 1.) * round; gl_FragColor.rgb = mix(gl_FragColor.rgb * 12.92, 1.055 * pow(max(gl_FragColor.rgb, 0.), vec3(1. / 2.4)) - .055, step(.0031308, gl_FragColor.rgb)) * round;
}`;

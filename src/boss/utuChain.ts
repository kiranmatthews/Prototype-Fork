import * as THREE from 'three';

// THE CHAIN. One chain runs the length of the slab between the Utu Boys' fists, and nearly everything they do to the
// rider is done with it. It is one curve, y(x) and z(x), worked out afresh every fixed step from what is being done to
// it: where its run hangs, the waves whipped down it, the chord it rings with, the weight that bows it. The curve that
// is drawn is the curve that hits: a link hurts where it is hot, and only there.
//
// A link's heat says what it does. Hot (orange) burns. Cold (cyan) can be turned on them. Plain steel is a chain.

/** Half the slab's length, and half the chain's run over it: past the run it climbs to the fists. */
export const SLAB_HALF = 12;
export const RUN_HALF = 13;
/** Half a link's thickness: how far off the curve steel reaches, and how high the chain lies on the floor. */
export const LINK_HALF = .17;
/** A link this hot burns. */
export const HOT_BURNS = .5;

const SAMPLES = 201;

export type ChainEnd = 'l' | 'r';
export type WaveKind = 'hump' | 'dip' | 'cold';

/** A wave running down the chain. */
export interface ChainWave {
  kind: WaveKind;
  /** Where its crest is, which way it runs (+1 to the east end) and how fast. */
  x: number; dir: number; speed: number;
  /** How far it lifts the chain (a dip: how far it drops it), and how long it is. */
  height: number; width: number;
  /** Seconds since it was whipped, and the end it was whipped from. */
  age: number; from: ChainEnd;
  /** How many times a spin has sent it back. */
  returns: number;
  /** The rider has met it on this crossing (a cold wave knocks him down once). */
  met: boolean;
  /** It has run off the end it was heading for: the encounter reads this and takes it away. */
  arrived: boolean;
  /** Which wave of the fight it is. */
  readonly id: number;
}

/** The standing wave of a plucked chain: `n` loops along the run, still at the nodes between them. */
export interface ChainRing { n: number; amp: number; /** The most it will swing: what is shown before it does. */ reach: number; t: number; hz: number; heat: number; }

export interface ChainTouch { x: number; y: number; hot: number; cold: number; }

const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const smooth = (t: number): number => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };

/** The loops of a chord at level x: 0 at a node, ±1 at the middle of a loop. The nodes are drawn wide: a chain is no
 * violin string, and a body has a width. */
export function chordShape(n: number, x: number): number {
  if (Math.abs(x) >= RUN_HALF) return 0;
  const s = Math.sin(n * Math.PI * (x + RUN_HALF) / (2 * RUN_HALF));
  return Math.sign(s) * Math.pow(Math.abs(s), 1.5);
}

/** The still points of a chord inside the slab, west to east. */
export function chordNodes(n: number): number[] {
  const out: number[] = [];
  for (let k = 1; k < n; k++) out.push(-RUN_HALF + 2 * RUN_HALF * k / n);
  return out;
}

export class UtuChain {
  /** The fists (or the hook) that hold its two ends, level space. */
  readonly fist = { l: new THREE.Vector3(-14.4, 2.2, 0), r: new THREE.Vector3(14.4, 2.2, 0) };
  /** How high the run hangs, how far it is swung out of the play plane (z), and how much slack is in it: 1, a rope
   * that lies along its run and climbs to the fists at the ends; 0, a string drawn straight to them. Over the slab the
   * run is exactly here, whatever the fists are doing. */
  level = LINK_HALF;
  side = 0;
  slack = 1;
  /** How much higher its east end hangs than its middle (and its west end lower). */
  tilt = 0;
  /** 0: the run is flat almost to its ends (a rope paid out along the floor). 1: one long belly (a skipping rope). */
  belly = 0;
  /** Heat and cold of the whole chain, 0..1; and how far along it the heat has crept, from which end (1: all of it). */
  heat = 0;
  cold = 0;
  creep = 1; creepFrom: ChainEnd = 'r';
  readonly waves: ChainWave[] = [];
  readonly ring: ChainRing = { n: 2, amp: 0, reach: 2.3, t: 0, hz: 2.4, heat: 0 };
  /** What draws the string to a point (a weight on it, a claw under it): where to, and how much of the curve is its
   * (0..1). */
  readonly bow = { x: 0, y: LINK_HALF, z: 0, k: 0 };
  /** Off the slab altogether: one line between its two ends, bellied out by (x, y, z) in the middle. */
  readonly loose = { on: false, x: 0, y: 0, z: 0 };
  /** A small sideways shiver that dies away: a blow, a catch, a twang. */
  shiver = 0;

  readonly x = new Float32Array(SAMPLES);
  readonly y = new Float32Array(SAMPLES);
  readonly z = new Float32Array(SAMPLES);
  readonly hot = new Float32Array(SAMPLES);
  readonly cool = new Float32Array(SAMPLES);
  readonly prevX = new Float32Array(SAMPLES);
  readonly prevY = new Float32Array(SAMPLES);
  readonly prevZ = new Float32Array(SAMPLES);
  readonly prevHot = new Float32Array(SAMPLES);
  readonly prevCool = new Float32Array(SAMPLES);
  private time = 0; private whipped = 0;

  get samples(): number { return SAMPLES; }

  whip(kind: WaveKind, from: ChainEnd, speed: number, height: number, width: number): ChainWave {
    const s = from === 'l' ? -1 : 1;
    const wave: ChainWave = { kind, x: s * (RUN_HALF + width * .5), dir: -s, speed, height, width, age: 0, from, returns: 0, met: false, arrived: false, id: ++this.whipped };
    this.waves.push(wave);
    return wave;
  }

  /** Turn a wave back the way it came. */
  turn(wave: ChainWave, speed: number): void {
    wave.dir = -wave.dir; wave.speed = speed; wave.met = false; wave.returns++;
  }

  remove(wave: ChainWave): void {
    const at = this.waves.indexOf(wave);
    if (at >= 0) this.waves.splice(at, 1);
  }

  /** Let every wave, chord, weight and heat go (a cut). */
  still(): void {
    this.waves.length = 0;
    this.ring.amp = 0; this.ring.t = 0; this.ring.heat = 0;
    this.bow.k = 0; this.shiver = 0;
    this.heat = this.cold = 0; this.side = 0; this.belly = 0; this.tilt = 0; this.creep = 1; this.creepFrom = 'r'; this.loose.on = false;
  }

  step(dt: number): void {
    this.prevX.set(this.x); this.prevY.set(this.y); this.prevZ.set(this.z); this.prevHot.set(this.hot); this.prevCool.set(this.cool);
    this.time += dt;
    this.ring.t += dt;
    this.shiver = Math.max(0, this.shiver - dt * 2.2);
    for (const wave of this.waves) {
      wave.age += dt;
      wave.x += wave.dir * wave.speed * dt;
      if (wave.speed > 0 && wave.dir * wave.x > RUN_HALF) wave.arrived = true;
    }
    this.solve();
  }

  /** Take the curve as it now is with no motion behind it (a cut). */
  settle(): void {
    this.solve();
    this.prevX.set(this.x); this.prevY.set(this.y); this.prevZ.set(this.z); this.prevHot.set(this.hot); this.prevCool.set(this.cool);
  }

  private solve(): void {
    const { l, r } = this.fist, n = SAMPLES - 1, span = Math.max(1, r.x - l.x);
    if (this.loose.on) {
      const o = this.loose;
      for (let i = 0; i <= n; i++) {
        const u = i / n, k = 4 * u * (1 - u);
        this.x[i] = lerp(l.x, r.x, u) + o.x * k; this.y[i] = lerp(l.y, r.y, u) + o.y * k; this.z[i] = lerp(l.z, r.z, u) + o.z * k;
        this.hot[i] = this.heat; this.cool[i] = this.cold;
      }
      return;
    }
    const swing = this.ring.amp > 0 ? Math.sin(this.ring.t * Math.PI * 2 * this.ring.hz) * this.ring.amp : 0;
    const bow = this.bow, bowed = smooth(bow.k);
    for (let i = 0; i <= n; i++) {
      const u = i / n, x = l.x + span * u, ax = Math.abs(x);
      const lineY = lerp(l.y, r.y, u), lineZ = lerp(l.z, r.z, u);
      // How much of the run is in this point: all of it over the slab, none of it at the fists. A rope climbs to a
      // fist in a curve; a string goes straight to it.
      const end = x < 0 ? -l.x : r.x, from = lerp(RUN_HALF, SLAB_HALF - .6, this.slack);
      const t = clamp((ax - from) / Math.max(.6, end - from), 0, 1);
      const flat = 1 - lerp(t, t * t * (1.6 - .6 * t), this.slack);
      const round = Math.pow(Math.max(0, Math.sin(Math.PI * u)), .62);
      const run = lerp(flat, round, this.belly), fistY = this.belly > 0 ? lerp(x < 0 ? l.y : r.y, lineY, this.belly) : x < 0 ? l.y : r.y;
      let y = lerp(fistY, this.level + this.tilt * clamp(x / RUN_HALF, -1.2, 1.2), run);
      let z = (this.belly > 0 ? lineZ : x < 0 ? l.z : r.z) * (1 - run) + this.side * run;
      let hot = this.heat * (this.creep >= 1 ? 1 : smooth((this.creep * (span + 3) - (this.creepFrom === 'r' ? r.x - x : x - l.x)) / 3)), cool = this.cold, most = 0, rest = 0, shift = 0;
      for (const wave of this.waves) {
        const d = (x - wave.x) * wave.dir / wave.width; // (ahead of the crest is positive)
        if (wave.kind === 'cold') {
          // A loop thrown down the chain: it stands up, turns over on itself and lies down again.
          const s = d / .55;
          if (s <= -1 || s >= 1) continue;
          const lift = wave.height * (.5 + .5 * Math.cos(Math.PI * s));
          if (lift > Math.abs(most)) { rest += most; most = lift; } else rest += lift;
          shift -= wave.dir * wave.width * .47 * Math.sin(Math.PI * s);
          cool = Math.max(cool, smooth((1 - Math.abs(s)) * 3));
          continue;
        }
        // A steep face in front and a long back behind, with a small counter-wave trailing it.
        const s = d > 0 ? d / .42 : d / .62;
        if (s > -1 && s < 1) {
          const c = .5 + .5 * Math.cos(Math.PI * s), body = c * c * (3 - 2 * c);
          // (two that meet pile up a little: they do not stand on each other's shoulders. Two dips not at all: a man who
          // is low enough for one of them is low enough for both)
          const dip = wave.kind === 'dip', lift = (dip ? -1 : 1) * wave.height * body, pile = dip ? 0 : 1;
          if (Math.abs(lift) > Math.abs(most)) { rest += most * pile; most = lift; } else rest += lift * pile;
          hot = Math.max(hot, smooth(body * 2.6));
        } else if (s <= -1 && s > -3.2) {
          y += (wave.kind === 'dip' ? -.05 : .05) * wave.height * Math.sin((s + 1) * 5) * (1 + (s + 1) / 2.2);
        }
      }
      y += most + rest * .3;
      if (this.ring.amp > 0 || this.ring.heat > 0) {
        const shape = chordShape(this.ring.n, x);
        y += swing * shape;
        hot = Math.max(hot, this.ring.heat * smooth(Math.abs(shape) * 2.1 - .1));
      }
      if (bowed > 0) {
        const near = x < bow.x ? (x - l.x) / Math.max(.5, bow.x - l.x) : (r.x - x) / Math.max(.5, r.x - bow.x);
        const k = clamp(near, 0, 1), drawn = lerp(x < bow.x ? l.y : r.y, bow.y, Math.pow(k, 1.12));
        y = lerp(y, drawn, bowed); z = lerp(z, bow.z, bowed * smooth(k * 1.4));
      }
      if (this.shiver > 0) y += Math.sin(x * 2.4 + this.time * 46) * .16 * this.shiver * run;
      if (ax < SLAB_HALF + .4) y = Math.max(LINK_HALF, y);
      this.x[i] = x + shift; this.y[i] = y; this.z[i] = z; this.hot[i] = hot; this.cool[i] = cool;
    }
  }

  /** The hottest steel (or, with `cold`, the coldest) that passed through this box of the play plane during the last
   * step, or null. */
  touch(x0: number, x1: number, y0: number, y1: number, cold = false): ChainTouch | null {
    let best: ChainTouch | null = null;
    const half = (this.x[1] - this.x[0]) * .5;
    for (let i = 0; i < SAMPLES; i++) {
      const x = this.x[i];
      if (x < x0 - half || x > x1 + half) continue;
      const za = this.prevZ[i], zb = this.z[i];
      if (Math.min(za, zb) > .62 || Math.max(za, zb) < -.62) continue;
      let ya = this.prevY[i], yb = this.y[i];
      // (swung through the play plane: only the part of the step it spent in it counts)
      if (Math.abs(zb - za) > .3) {
        const a = clamp((-.62 * Math.sign(zb - za) - za) / (zb - za), 0, 1), b = clamp((.62 * Math.sign(zb - za) - za) / (zb - za), 0, 1);
        const from = ya, to = yb;
        ya = lerp(from, to, a); yb = lerp(from, to, b);
      }
      if (Math.max(ya, yb) + LINK_HALF < y0 || Math.min(ya, yb) - LINK_HALF > y1) continue;
      const heat = cold ? this.cool[i] : this.hot[i];
      if (!best || heat > (cold ? best.cold : best.hot)) best = { x, y: yb, hot: this.hot[i], cold: this.cool[i] };
    }
    return best;
  }
}

// ---- how it is drawn --------------------------------------------------------------------------------------------

const LINKS = 104;
const HOT_CORE = new THREE.Color('#fff0b0'), HOT_EDGE = new THREE.Color('#ff6a12');
const COLD_CORE = new THREE.Color('#e8ffff'), COLD_EDGE = new THREE.Color('#19d8ff');

/** One link: a rounded oval bar, its long axis along X. */
export function linkGeometry(length: number, width: number, bar: number): THREE.BufferGeometry {
  const half = (length - width) / 2, radius = width / 2 - bar;
  const points: THREE.Vector3[] = [];
  for (const [side, x] of [[1, half], [-1, -half]] as const) for (let i = 0; i <= 6; i++) {
    const a = -Math.PI / 2 + Math.PI * i / 6 + (side < 0 ? Math.PI : 0);
    points.push(new THREE.Vector3(x + Math.cos(a) * radius, Math.sin(a) * radius, 0));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true, 'catmullrom', .5), 20, bar, 6, true);
}

const ribbonVertex = /* glsl */`
attribute float edge;
attribute vec3 tint;
varying float vEdge;
varying vec3 vTint;
void main() {
  vEdge = edge; vTint = tint;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const ribbonFragment = /* glsl */`
varying float vEdge;
varying vec3 vTint;
uniform float power;
uniform float cover;
void main() {
  float k = pow(max(0.0, 1.0 - abs(vEdge)), power);
  gl_FragColor = vec4(vTint * k, 1.0);
  #include <colorspace_fragment>
  gl_FragColor.a = min(1.0, k * cover * max(vTint.r, max(vTint.g, vTint.b)));
}`;

/** The chain as it is seen: links, the glow round the hot and the cold ones, and the blur a plucked chain sweeps. */
export class UtuChainView {
  readonly group = new THREE.Group();
  private readonly links: THREE.InstancedMesh;
  private readonly heat: THREE.InstancedBufferAttribute;
  private readonly glow: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly blur: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly sx = new Float32Array(SAMPLES);
  private readonly sy = new Float32Array(SAMPLES);
  private readonly sz = new Float32Array(SAMPLES);
  private readonly run = new Float32Array(SAMPLES);
  /** Shown 0..1 ahead of a chord: the sweep it is about to have. */
  foresee = 0;

  constructor(private readonly chain: UtuChain, material: THREE.MeshStandardMaterial) {
    this.group.name = 'Utu chain';
    const geometry = linkGeometry(.66, .44, .092);
    this.heat = new THREE.InstancedBufferAttribute(new Float32Array(LINKS * 2), 2);
    this.heat.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('linkHeat', this.heat);
    // The steel glows from inside: each link's own heat and cold, added to whatever light falls on it.
    material.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 linkHeat;\nvarying vec2 vLinkHeat;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLinkHeat = linkHeat;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vLinkHeat;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          { float h = vLinkHeat.x, c = vLinkHeat.y, facing = abs(dot(normalize(normal), normalize(vViewPosition)));
            totalEmissiveRadiance += mix(vec3(1.0, .16, .01), vec3(1.0, .78, .32), facing * h) * h * 1.35;
            totalEmissiveRadiance += mix(vec3(.0, .55, .85), vec3(.62, 1.0, 1.0), facing * c) * c * 1.2; }`);
    };
    material.customProgramCacheKey = () => 'utu-chain';
    this.links = new THREE.InstancedMesh(geometry, material, LINKS);
    this.links.name = 'Utu chain links';
    this.links.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.links.frustumCulled = false;
    this.links.castShadow = true;
    const strip = (name: string, power: number, cover: number, order: number): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> => {
      const g = new THREE.BufferGeometry();
      const position = new THREE.BufferAttribute(new Float32Array(SAMPLES * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage);
      const tint = new THREE.BufferAttribute(new Float32Array(SAMPLES * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage);
      const edge = new Float32Array(SAMPLES * 2), index: number[] = [];
      for (let i = 0; i < SAMPLES; i++) {
        edge[i * 2] = -1; edge[i * 2 + 1] = 1;
        if (i < SAMPLES - 1) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
      }
      g.setAttribute('position', position); g.setAttribute('tint', tint); g.setAttribute('edge', new THREE.BufferAttribute(edge, 1));
      g.setIndex(index);
      const m = new THREE.ShaderMaterial({ vertexShader: ribbonVertex, fragmentShader: ribbonFragment, uniforms: { power: { value: power }, cover: { value: cover } },
        // (laid over what is behind it as much as added to it: cyan stays cyan on a bright sky)
        transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, toneMapped: false });
      const mesh = new THREE.Mesh(g, m);
      mesh.name = name; mesh.frustumCulled = false; mesh.renderOrder = order;
      return mesh;
    };
    this.glow = strip('Utu chain glow', 1.6, .75, 6);
    this.blur = strip('Utu chain blur', .3, .35, 5);
    this.group.add(this.links, this.blur, this.glow);
  }

  present(alpha: number): void {
    const c = this.chain, n = SAMPLES - 1, a = clamp(alpha, 0, 1);
    let length = 0;
    for (let i = 0; i <= n; i++) {
      this.sx[i] = lerp(c.prevX[i], c.x[i], a); this.sy[i] = lerp(c.prevY[i], c.y[i], a); this.sz[i] = lerp(c.prevZ[i], c.z[i], a);
      if (i > 0) length += Math.hypot(this.sx[i] - this.sx[i - 1], this.sy[i] - this.sy[i - 1], this.sz[i] - this.sz[i - 1]);
      this.run[i] = length;
    }
    // Links at even steps along the curve, every other one turned on its side, each lying along its own chord. (A
    // short chain has fewer of them, not closer ones.)
    const shown = c.loose.on ? clamp(Math.round(length / .31), 3, LINKS) : LINKS, pitch = length / shown;
    this.links.count = shown;
    let k = 0;
    for (let i = 0; i < shown; i++) {
      const s = (i + .5) * pitch;
      while (k < n - 1 && this.run[k + 1] < s) k++;
      const step = Math.max(1e-5, this.run[k + 1] - this.run[k]), f = clamp((s - this.run[k]) / step, 0, 1);
      _p.set(lerp(this.sx[k], this.sx[k + 1], f), lerp(this.sy[k], this.sy[k + 1], f), lerp(this.sz[k], this.sz[k + 1], f));
      const lo = Math.max(0, k - 1), hi = Math.min(n, k + 2);
      _t.set(this.sx[hi] - this.sx[lo], this.sy[hi] - this.sy[lo], this.sz[hi] - this.sz[lo]).normalize();
      _q.setFromUnitVectors(_x, _t);
      _r.setFromAxisAngle(_x, i % 2 ? Math.PI * .5 : .12);
      _q.multiply(_r);
      _s.set(clamp(pitch / .43, .8, 1.5), 1, 1);
      this.links.setMatrixAt(i, _m.compose(_p, _q, _s));
      const hot = lerp(lerp(c.prevHot[k], c.hot[k], a), lerp(c.prevHot[k + 1], c.hot[k + 1], a), f);
      const cool = lerp(lerp(c.prevCool[k], c.cool[k], a), lerp(c.prevCool[k + 1], c.cool[k + 1], a), f);
      this.heat.setXY(i, hot, cool);
    }
    this.links.instanceMatrix.needsUpdate = true;
    this.heat.needsUpdate = true;
    this.drawGlow(a);
    this.drawBlur();
  }

  /** A soft band of light round every link that is hot or cold. */
  private drawGlow(a: number): void {
    const c = this.chain, n = SAMPLES - 1;
    const position = this.glow.geometry.getAttribute('position') as THREE.BufferAttribute, tint = this.glow.geometry.getAttribute('tint') as THREE.BufferAttribute;
    let any = false;
    for (let i = 0; i <= n; i++) {
      const lo = Math.max(0, i - 1), hi = Math.min(n, i + 1);
      const dx = this.sx[hi] - this.sx[lo], dy = this.sy[hi] - this.sy[lo], l = Math.hypot(dx, dy) || 1;
      // (it dies away before the fists it is held in)
      const end = smooth(Math.min(this.run[i], this.run[n] - this.run[i]) / 1.5);
      const hot = lerp(c.prevHot[i], c.hot[i], a) * end, cool = lerp(c.prevCool[i], c.cool[i], a) * end, heat = Math.max(hot, cool);
      if (heat > .01) any = true;
      const w = .3 + heat * .42, nx = -dy / l * w, ny = dx / l * w;
      position.setXYZ(i * 2, this.sx[i] - nx, this.sy[i] - ny, this.sz[i] + .3);
      position.setXYZ(i * 2 + 1, this.sx[i] + nx, this.sy[i] + ny, this.sz[i] + .3);
      _c.copy(HOT_EDGE).lerp(HOT_CORE, hot * .16).multiplyScalar(hot * .8);
      _d.copy(COLD_EDGE).lerp(COLD_CORE, cool * .12).multiplyScalar(cool * .8);
      _c.add(_d);
      tint.setXYZ(i * 2, _c.r, _c.g, _c.b); tint.setXYZ(i * 2 + 1, _c.r, _c.g, _c.b);
    }
    this.glow.visible = any;
    if (any) { position.needsUpdate = true; tint.needsUpdate = true; }
  }

  /** The whole sweep of a ringing chain, faint: where it will be a moment from now. The nodes stay dark and still. */
  private drawBlur(): void {
    const c = this.chain, n = SAMPLES - 1, amp = Math.max(c.ring.amp, this.foresee * c.ring.reach);
    const show = Math.max(c.ring.amp > .05 ? .3 : 0, this.foresee * .22);
    this.blur.visible = show > .005;
    if (!this.blur.visible) return;
    const position = this.blur.geometry.getAttribute('position') as THREE.BufferAttribute, tint = this.blur.geometry.getAttribute('tint') as THREE.BufferAttribute;
    for (let i = 0; i <= n; i++) {
      const shape = Math.abs(chordShape(c.ring.n, this.sx[i])), mid = c.level;
      const lo = Math.max(LINK_HALF, mid - amp * shape), hi = mid + amp * shape;
      position.setXYZ(i * 2, this.sx[i], lo, this.sz[i] - .1); position.setXYZ(i * 2 + 1, this.sx[i], hi, this.sz[i] - .1);
      _c.copy(HOT_EDGE).multiplyScalar(show * smooth(shape * 1.8));
      tint.setXYZ(i * 2, _c.r, _c.g, _c.b); tint.setXYZ(i * 2 + 1, _c.r, _c.g, _c.b);
    }
    position.needsUpdate = true; tint.needsUpdate = true;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.links.geometry.dispose(); (this.links.material as THREE.Material).dispose(); this.links.dispose();
    this.glow.geometry.dispose(); this.glow.material.dispose();
    this.blur.geometry.dispose(); this.blur.material.dispose();
  }
}

const _p = new THREE.Vector3(), _t = new THREE.Vector3(), _s = new THREE.Vector3(), _x = new THREE.Vector3(1, 0, 0);
const _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _m = new THREE.Matrix4();
const _c = new THREE.Color(), _d = new THREE.Color();

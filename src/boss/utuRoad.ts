import * as THREE from 'three';
import { UTU_SLAB } from '../levels/utu-boys';
import { UtuLight, type Chapter } from './utuLight';
import { UtuRain } from './utuRain';
import { draw, gangArt } from './utuInk';
import { UtuKit, utuMaterial, utuMesh, type Paint, type UtuMaterial, type V3 } from './utuPaint';
import { banana, battered, coconut, hibiscus, leafMaterial, leafShadow, shaggy, snapped, twins, yard, type Wind } from './utuPalms';
import { koalaOutline } from './utuProps';
import { facets, hash, noise, shove, smooth } from './utuShapes';

// THE ROAD. The slab stays where it is and the country goes by: sky, sand, tarmac, and strips of things standing beside
// it. A strip's pieces leave on the left and come in again on the right, and what comes in belongs to the round being
// fought, so one country gives way to the next as it would out of a window.

const S = UTU_SLAB, ROAD = S.road;
const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;

// ---- things beside the road -------------------------------------------------------------------------------------------

/** A gum tree: a pale forked trunk, and leaves in flat rounds. */
function gum(seed: number): UtuKit {
  const k = new UtuKit(), h = 8 + hash(seed) * 4, bark = (_x: number, y: number, _z: number, o: THREE.Color): void => { o.set('#d9cbbd').lerp(_c.set('#8d7a76'), .7 * smooth(.5, .8, noise(y * 1.7, seed))); };
  const lean = (hash(seed, 1) - .5) * 1.6;
  k.tube([[0, -.3, 0], [lean * .3, h * .3, 0], [lean, h * .62, .2]], .34, bark, 'cloth', 7, 8);
  const heads: [number, number, number, number][] = [];
  for (let i = 0; i < 4; i++) { const a = i / 4 * 6.28 + hash(seed, i + 3) * 1.4, r = 1.6 + hash(seed, i + 9) * 1.7, tip: [number, number, number] = [lean + Math.cos(a) * r, h * (.78 + .2 * hash(seed, i + 5)), Math.sin(a) * r * .8]; k.tube([[lean * .8, h * .55, .1], [lean + Math.cos(a) * r * .5, h * .68, Math.sin(a) * r * .4], tip], .15, bark, 'cloth', 5, 5); heads.push([...tip, 1.5 + hash(seed, i + 7) * .9]); }
  heads.push([lean, h * 1.02, 0, 1.9]);
  for (const [i, [x, y, z, r]] of heads.entries()) for (let j = 0; j < 2; j++) {
    const g = facets(shove(new THREE.IcosahedronGeometry(1, 1), p => { p.multiplyScalar(.82 + .36 * noise(p.x * 2 + i * 3, p.y * 2 + seed, p.z * 2 + j)); }));
    k.add(g, (_x, py, _z, o) => { o.set('#3c4a45').lerp(_c.set('#9aa787'), smooth(y - r * .6, y + r * .8, py)); }, 'cloth', [x + (hash(seed, i * 5 + j) - .5) * r * 1.3, y + j * r * .35, z + (hash(seed, i * 7 + j) - .5) * r], [0, i, 0], [r, r * .62, r]);
  }
  return k;
}
/** What is left of one on the salt pan. */
function snag(seed: number): UtuKit {
  const k = new UtuKit(), h = 6 + hash(seed) * 3, c = '#6e6a6c'; k.tube([[0, -.3, 0], [.3, h * .4, 0], [-.2, h * .75, .2], [.5, h, 0]], .24, c, 'cloth', 6, 10);
  for (let i = 0; i < 5; i++) { const y = h * (.4 + .12 * i), a = i * 2.4 + seed, r = 2.2 - i * .25; k.tube([[.1, y, 0], [Math.cos(a) * r * .6, y + r * .35, Math.sin(a) * r * .4], [Math.cos(a) * r, y + r * .9, Math.sin(a) * r * .6]], .09, c, 'cloth', 5, 5); }
  return k;
}
/** A table mountain in its layers. */
function mesa(seed: number): UtuKit {
  const k = new UtuKit(), tall = 34 + hash(seed) * 26, wide = 30 + hash(seed, 1) * 24;
  const body = facets(shove(new THREE.CylinderGeometry(wide * .62, wide, tall, 18, 7), p => { const v = p.y / tall + .5, a = Math.atan2(p.z, p.x), ledge = v > .52 ? .86 : 1.12 - v * .34, q = ledge * (.82 + .36 * noise(Math.cos(a) * 2.2 + seed * 7, Math.sin(a) * 2.2 + 5, v * 1.2)); p.x *= q; p.z *= q; if (v < .99) p.y += (noise(a * 3, v * 9, seed) - .5) * 3; }));
  k.add(body, (_x, y, _z, o) => { const v = y / tall, s = Math.sin(v * 38 + noise(v * 6, seed) * 3); o.set('#a4596a').lerp(_c.set('#6d3f63'), .5 + .5 * s).lerp(_c.set('#e0a08e'), .5 * smooth(.93, 1, v)); }, 'cloth', [0, tall / 2 - 2, 0]);
  return k;
}
const WALL = 26;
/** A stretch of canyon wall that joins on to the next. */
function cliff(seed: number): UtuKit {
  const k = new UtuKit(), tall = 40, turn = (x: number): [number, number] => { const a = x / WALL * Math.PI * 2; return [Math.cos(a) * 1.4 + 9, Math.sin(a) * 1.4 + 9]; };
  // Layers: each stands a little out from the one above it, and the whole face swells and draws back along the road.
  const depth = (x: number, y: number): number => { const [a, b] = turn(x), own = Math.sin((x / WALL + .5) * Math.PI), layer = Math.floor(y / 4.4), k = y / 4.4 - layer; return 6 * noise(a * .8, 3, b * .8) + 2.6 * noise(a * 1.7, layer * 1.7, b * 1.7) + own * own * 2.4 * noise(x * .16 + seed * 9, layer * .6, 3) - layer * .75 - .5 * smooth(.75, 1, k); };
  const g = shove(new THREE.PlaneGeometry(WALL, tall, 26, 54), p => { p.z = depth(p.x, p.y + tall / 2); }); g.computeVertexNormals();
  k.add(g, (x, y, _z, o) => { const layer = (y + 1.2 * Math.sin(x / WALL * Math.PI * 2)) / 4.4, s = .55 * hash(Math.floor(layer), 3) + .45 * noise(y * 1.7, 7); o.set('#6b3f5c').lerp(_c.set('#3b2b54'), clamp(s, 0, 1)).multiplyScalar(lerp(1.1, .42, smooth(3, 30, y))); }, 'cloth', [0, tall / 2 - 3, 0]);
  return k;
}
/** The light under a lamp: a cone in the air and a pool on the tarmac, brightest at the lamp (w of the colour). */
function beamShape(): THREE.BufferGeometry {
  const P: number[] = [], K: number[] = [], n = 22, top: V3 = [0, 9, 2.6];
  for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, at = (q: number): V3 => [Math.cos(q) * 4.6, .06, 4.2 + Math.sin(q) * 5.2]; P.push(...top, ...at(b), ...at(a)); K.push(.34, 0, 0); P.push(0, .06, 4.2, ...at(b), ...at(a)); K.push(.85, 0, 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(K), 1)); return g;
}
const beamMaterial = (): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  vertexShader: 'attribute float k; varying float vK; void main() { vK = k; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
  fragmentShader: 'varying float vK; void main() { gl_FragColor = vec4(vec3(1., .82, .58) * vK * vK * .9, 1.);\n#include <colorspace_fragment>\n}', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
const lampLight: Paint = '#ffe9c4';
function lampPost(): UtuKit { return new UtuKit().tube([[0, -.2, 0], [0, 6.5, 0], [0, 8.6, .5], [0, 9.3, 2.2]], .13, '#6d6a80', 'steel', 7, 16).add(new THREE.CapsuleGeometry(.3, .7, 4, 10).rotateX(Math.PI / 2), '#4a475a', 'steel', [0, 9.3, 2.5], [.12, 0, 0], [1.1, .7, 1]).add(new THREE.SphereGeometry(.28, 10, 6), lampLight, 'glow', [0, 9.12, 2.6], [0, 0, 0], [1.1, .5, 1.7]); }
const WIRE = 26;
function pole(): UtuKit {
  const k = new UtuKit().rod([0, -.3, 0], [0, 12.2, 0], .2, '#6b5450', 'cloth', .14, 7).rod([0, 11.2, -1.5], [0, 11.2, 1.5], .11, '#5c4643', 'cloth').rod([0, 10.2, -1.1], [0, 10.2, 1.1], .1, '#5c4643', 'cloth');
  for (const z of [-1.4, 0, 1.4]) { k.add(new THREE.CylinderGeometry(.09, .12, .3, 6), '#cfd8dc', 'gloss', [0, 11.45, z]); const p: [number, number, number][] = []; for (let i = 0; i <= 8; i++) { const u = i / 8; p.push([u * WIRE, 11.55 - 1.9 * 4 * u * (1 - u), z]); } k.tube(p, .035, '#2c2230', 'cloth', 4, 10); }
  return k;
}
function post(): UtuKit { return new UtuKit().add(new THREE.BoxGeometry(.18, 1.25, .1), '#e6dfd6', 'gloss', [0, .55, 0]).add(new THREE.BoxGeometry(.2, .22, .12), '#2a2430', 'gloss', [0, .92, 0]).add(new THREE.CircleGeometry(.08, 10), '#ff5a5f', 'glow', [0, .74, .07]); }
/** A koala crossing: the sign he will see again. */
function crossing(): UtuKit {
  const k = new UtuKit().rod([0, -.3, 0], [0, 4.4, 0], .1, '#8b8f98', 'steel'), R = 1.55, d = new THREE.Shape([[0, R], [R, 0], [0, -R], [-R, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
  k.add(new THREE.ShapeGeometry(d), '#17151a', 'gloss', [0, 4.6, .1]).add(new THREE.ShapeGeometry(d), '#f3b81f', 'gloss', [0, 4.6, .13], [0, 0, 0], .92).add(new THREE.ShapeGeometry(new THREE.Shape(koalaOutline(R * .24))), '#17151a', 'gloss', [0, 4.6, .16]);
  return k;
}
/** The old wind pump of every dry paddock. */
function pump(): UtuKit {
  const k = new UtuKit(), c = '#7a7280'; for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]] as const) k.rod([x, -.3, z], [x * .12, 12, z * .12], .1, c, 'steel', .08, 5);
  for (const y of [3, 6, 9]) { const r = 1.5 * (1 - y / 13.6); for (const [a, b] of [[[-r, -r], [r, -r]], [[-r, r], [r, r]], [[-r, -r], [-r, r]], [[r, -r], [r, r]]] as const) k.rod([a[0], y, a[1]], [b[0], y, b[1]], .06, c, 'steel', .06, 4); }
  for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; k.add(new THREE.BoxGeometry(1.7, .5, .05), '#b9b3bd', 'steel', [Math.cos(a) * 1.55, 12.3 + Math.sin(a) * 1.55, .7], [.5, 0, a]); } k.add(new THREE.BoxGeometry(2.2, 1.2, .06), '#a34a55', 'gloss', [-.2, 12.3, -2.2], [0, Math.PI / 2, 0]);
  return k;
}
/** Spinifex: a hedgehog of dry grass. */
function tuft(seed: number, dark = false): UtuKit { const k = new UtuKit(), base = dark ? '#3a2c36' : '#8f7a64', tip = dark ? '#6b5560' : '#d9c79a'; for (let i = 0; i < 13; i++) { const a = i * 2.4 + seed, t = .35 + .75 * hash(seed, i), l = .7 + hash(seed, i + 20) * .7; k.add(new THREE.ConeGeometry(.055, l, 3).translate(0, l / 2, 0), (_x, y, _z, o) => { o.set(base).lerp(_c.set(tip), clamp(y / l, 0, 1)); }, 'cloth', [Math.cos(a) * .12, -.05, Math.sin(a) * .12], [Math.sin(a) * t, 0, -Math.cos(a) * t]); } return k; }

/** A row of the same thing along the road. `room`: other rows it keeps out of the way of, by so many metres. `last`: where it
 * stands (z, and how deep) in the last country instead. */
class Strip {
  readonly mesh: THREE.InstancedMesh;
  private readonly span: number;
  private readonly lap: Int32Array; private readonly on: Uint8Array;
  /** Where on the road each of them stands, and how far back. */
  private readonly at: Float64Array; private readonly back: Float64Array;
  constructor(kit: UtuKit | null, material: THREE.Material, private readonly n: number, private readonly gap: number, private readonly o: { z: number; deep?: number; jitter?: number; scale?: readonly [number, number]; turn?: number; in: readonly Chapter[]; from?: number; odds?: number; even?: number; seed?: number; y?: number; shade?: boolean; room?: readonly [readonly Strip[], number]; last?: readonly [number, number] }) {
    this.mesh = new THREE.InstancedMesh(kit ? kit.build() : beamShape(), material, n); this.mesh.frustumCulled = false; this.mesh.castShadow = !!o.shade; this.mesh.receiveShadow = !!o.shade;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.span = n * gap; this.lap = new Int32Array(n).fill(1 << 30); this.on = new Uint8Array(n); this.at = new Float64Array(n); this.back = new Float64Array(n);
  }
  /** (they all lean the way the wind goes: what needs the room is a little to the left of the foot) */
  private near(x: number, by: number): boolean { return this.at.some((at, i) => !!this.on[i] && Math.abs(at - 2 - x) < by); }
  /** `d`: how far the road has come; what comes round again belongs to `chapter` (or all of it at once, on a cut). */
  place(d: number, chapter: Chapter, cut: boolean): void {
    const { o, n, gap, span } = this, seed = o.seed ?? 1; let up = 0;
    for (let i = 0; i < n; i++) {
      const u = i * gap - d, w = Math.floor((u + span / 2) / span);
      if (cut || w !== this.lap[i]) {
        // (drawn by lot; or, `even`, spread over the places so that neighbours never get the same)
        const lot = o.even === undefined ? hash(i + seed * 13, w) : THREE.MathUtils.euclideanModulo((i - w * n) * .618034 + o.even, 1), x = i * gap - w * span + (hash(i + seed * 17, w + 9) - .5) * gap * (o.jitter ?? 0), [z, deep] = chapter === 4 && o.last || [o.z, o.deep ?? 0]; this.lap[i] = w; this.at[i] = x; this.back[i] = z - deep * hash(i + seed * 7, w + 2);
        this.on[i] = o.in.includes(chapter) && lot >= (o.from ?? 0) && lot < (o.odds ?? 1) && !o.room?.[0].some(s => s.near(x, o.room![1])) ? 1 : 0;
      }
      if (!this.on[i]) continue;
      const r = hash(i + seed * 31, w + 5), s = o.scale ? lerp(o.scale[0], o.scale[1], r) : 1;
      _p.set(this.at[i] - d, ROAD + (o.y ?? 0), this.back[i]);
      _q.setFromAxisAngle(_up, (o.turn ?? 0) * (r * 2 - 1)); this.mesh.setMatrixAt(up++, _m.compose(_p, _q, _s.setScalar(s)));
    }
    // (only what stands there is drawn; with nothing there, it is hidden, and one of no size is left for the loading screen to warm up with)
    this.mesh.visible = up > 0; if (!up) this.mesh.setMatrixAt(up++, _m.makeScale(0, 0, 0)); this.mesh.count = up;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---- sky and ground ---------------------------------------------------------------------------------------------------

function skyDome(): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const u = (v: unknown): THREE.IUniform => ({ value: v });
  return new THREE.Mesh(new THREE.SphereGeometry(820, 40, 24, 0, Math.PI * 2, 0, Math.PI * .56), new THREE.ShaderMaterial({
    uniforms: { top: u(new THREE.Color()), mid: u(new THREE.Color()), low: u(new THREE.Color()), haze: u(new THREE.Color()), disc: u(new THREE.Color()), sun: u(new THREE.Vector3(0, 0, 1)), clouds: u(0), stars: u(0), t: u(0), flash: u(0), stroke: u(0), at: u(new THREE.Vector2()), mist: u(.022) },
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w * .99999; }',
    fragmentShader: `varying vec3 vD; uniform vec3 top, mid, low, haze, disc, sun; uniform float clouds, stars, t, flash, stroke, mist; uniform vec2 at;
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1.)), f.x), f.y); }
      // One arm of a stroke: from (x, up) down to the ground or to nothing, crooked all the way. x: the line, y: the air round it.
      vec2 arm(vec2 p, float x, float up, float down, float slope, float seed, float wide) {
        float y = p.y, k = (up - y), q = x + slope * k + .030 * (n2(vec2(y * 34., seed)) - .5) + .013 * (n2(vec2(y * 105., seed + 5.)) - .5) + .005 * (n2(vec2(y * 330., seed + 9.)) - .5), r = abs(p.x - q);
        float in_ = smoothstep(up, up - .006, y) * smoothstep(down, down + .02 * step(.001, down), y); return vec2(1. - smoothstep(wide * .5, wide * 1.5, r), exp(-r / (wide * 9.))) * in_;
      }
      void main() {
        vec3 d = normalize(vD); float e = asin(clamp(d.y, -1., 1.)), a = atan(d.x, -d.z);
        // (the lens sees only the first few degrees above the horizon: all of the sky is painted into those)
        vec3 c = mix(low, mid, smoothstep(.0, .062, e)); c = mix(c, top, smoothstep(.045, .15, e));
        float r = distance(vec2(a, e), vec2(sun.x, sun.y));
        c += disc * sun.z * (.30 * exp(-r * r / .02) + .16 * exp(-r * r / .12));
        float band = n2(vec2(a * 7. + t * .01, e * 95.)) * .6 + n2(vec2(a * 19. + t * .016, e * 210.)) * .4;
        float cloud = clouds * smoothstep(.5, .74, band) * smoothstep(.004, .03, e);
        vec3 lit = mix(mid * .62, low * 1.08 + disc * sun.z * .22 * exp(-r * r / .03), smoothstep(.09, .0, e) * .7 + .15);
        float core = sun.z * (1. - smoothstep(.0405, .0425, r));
        c = mix(c, disc, core); c = mix(c, lit, cloud * mix(.82, .4, core));
        if (stars > .01) { vec2 g = floor(vec2(a, e) * 210.), f = fract(vec2(a, e) * 210.) - .5; float s = h2(g); c += stars * step(.985, s) * smoothstep(.22, .0, length(f)) * (.5 + .5 * sin(t * 2. + s * 900.)) * .8; }
        c = mix(haze + disc * sun.z * .1 * exp(-r * r / .03), c, smoothstep(-.004, mist, e));
        float near_ = exp(-abs(a - at.x) * 5.) * smoothstep(.16, .0, e); c += flash * vec3(.42, .47, .56) * (.25 + near_ * (.5 + .7 * band));
        if (stroke > .004) {
          vec2 q = vec2(a, e), l = arm(q, at.x, .2, 0., .10, at.y, .00085); float s1 = fract(at.y * .37), s2 = fract(at.y * .71);
          vec2 b = arm(q, at.x + .1 * (.2 - .085) + .030 * (n2(vec2(.085 * 34., at.y)) - .5) + .013 * (n2(vec2(.085 * 105., at.y + 5.)) - .5), .085, .018, s1 < .5 ? .75 : -.6, at.y + 21., .0005);
          vec2 f = arm(q, at.x + .1 * (.2 - .055) + .030 * (n2(vec2(.055 * 34., at.y)) - .5) + .013 * (n2(vec2(.055 * 105., at.y + 5.)) - .5), .055, .012, s2 < .5 ? -.9 : 1.05, at.y + 43., .00042);
          float line = max(l.x, max(b.x, f.x) * .8), air = l.y + .55 * (b.y + f.y); c += stroke * (vec3(.93, .95, 1.) * line * 1.25 + vec3(.40, .46, .74) * air * .5) * smoothstep(-.002, .006, e);
        }
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false }));
}

const PERIOD = 512;
/** Tarmac and sand in one sheet: everything on it is drawn out the way it goes by. */
function groundMaterial(u: Record<'shift' | 'sand' | 'sand2' | 'tar' | 'wet' | 'sky', THREE.IUniform>): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: .96 });
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uShift: u.shift, uSand: u.sand, uSand2: u.sand2, uTar: u.tar, uWet: u.wet, uSky: u.sky });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = (modelMatrix * vec4(position, 1.)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vG; uniform float uShift, uWet; uniform vec3 uSand, uSand2, uTar, uSky; float gPool;
float gH(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float gN(vec2 x, float m) { vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); float a = mod(i.x, m), b = mod(i.x + 1., m); return mix(mix(gH(vec2(a, i.y)), gH(vec2(b, i.y)), f.x), mix(gH(vec2(a, i.y + 1.)), gH(vec2(b, i.y + 1.)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ float x = vG.x + uShift, z = vG.z, soft = 1. / (1. + fwidth(z) * 6.);
  float edge = .35 * (gN(vec2(x * .5, 3.), 256.) - .5);
  float road = smoothstep(-20.6 + edge, -20.2 + edge, z) * (1. - smoothstep(8.6 + edge, 9. + edge, z));
  float dune = gN(vec2(x * .0625, z * .16), 32.), rip = gN(vec2(x * .25, z * 1.7), 128.), peb = gN(vec2(x * .5, z * 3.4 + 9.), 256.);
  vec3 sand = mix(uSand2, uSand, clamp(.15 + .75 * dune + (.35 * rip - .1) * soft, 0., 1.)) * (1. + .12 * (peb - .5) * soft);
  float streak = gN(vec2(x * .125, z * 7.), 64.), worn = .5 + .5 * cos((z + 1.) * 1.9), patch_ = smoothstep(.62, .7, gN(vec2(x * .0625, z * .3 + 4.), 32.));
  vec3 tar = uTar * (.86 + .22 * streak * soft + .1 * worn - .1 * patch_) + .015 * (gN(vec2(x, z * 9.), 512.) - .5) * soft;
  float seam = gN(vec2(x * .5, z * .8 + 30.), 256.); tar *= 1. - .35 * smoothstep(.035, .0, abs(seam - .5)) * smoothstep(.45, .6, gN(vec2(x * .0625, 77.), 32.)) * soft;
  float dash = smoothstep(.0, .12, abs(mod(x, 8.) - 4.) - 2.1) * (1. - smoothstep(.13, .19, abs(z + 9.2)));
  float line = (1. - smoothstep(.1, .16, abs(z - 7.9))) * (.6 + .4 * step(.35, streak)) + .55 * (1. - smoothstep(.1, .16, abs(z + 19.4)));
  tar = mix(tar, vec3(.72, .68, .6), clamp(dash + line, 0., 1.) * .72);
  float grit = smoothstep(2.4, .0, min(abs(z + 20.4), abs(z - 8.8))) * smoothstep(.35, .75, gN(vec2(x * .5, z * 2.6 + 50.), 256.));
  diffuseColor.rgb = mix(mix(sand, tar, road), sand, grit * .6 * road);
  // Rain: everything darker, and standing water in the worn lanes that has the sky in it.
  float pool = smoothstep(.52, .60, gN(vec2(x * .125, z * 1.05 + 60.), 64.) * .7 + gN(vec2(x * .5, z * 2.9 + 11.), 256.) * .3 + .1 * (worn - .5));
  gPool = uWet * road * (1. - grit * .7) * mix(.1, 1., pool); diffuseColor.rgb *= 1. - uWet * mix(.12, .3 + .25 * pool, road); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .3, gPool);')
      .replace('#include <opaque_fragment>', `{ vec3 v = normalize(vViewPosition); float f = pow(1. - saturate(dot(normal, v)), 4.); outgoingLight += uSky * gPool * (.35 + .65 * f) * .5; }
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'utu-ground';
  return m;
}

/** The slab: a piece of a skatepark torn out with its reinforcement hanging from it, painted along its front. */
function slabKit(): UtuKit {
  const k = new UtuKit(), w = S.half * 2, half = S.half; k.shade = .36;
  const jag = (p: THREE.Vector3): void => {
    // The top is dead flat; the broken sides and the underside are not.
    const below = clamp(-p.y / S.thick, 0, 1); if (below <= .01) { if (Math.abs(p.z) > S.deep - .02) p.z -= Math.sign(p.z) * .16 * Math.max(0, noise(p.x * 2.6, 3 + Math.sign(p.z)) - .55); return; }
    const end = smooth(half - .7, half, Math.abs(p.x));
    p.z *= 1 - below * (.05 + .1 * noise(p.x * 1.1, p.y * 2 + 9)); p.x -= Math.sign(p.x) * end * below * (.2 + 1.3 * noise(p.z * 1.3 + 4, p.y * 3, p.x)); p.y -= below * below * .34 * noise(p.x * .9 + 20, p.z * .9);
  };
  const paint: Paint = (x, y, z, o) => {
    const grain = noise(x * 1.9, z * 1.9, y * 3);
    o.set('#a39d9b').lerp(_c.set('#7d777c'), .55 * grain); if (y < -.12) o.lerp(_c.set('#5d5157'), smooth(-.5, -1.1, y) * .9);
    if (y > -.02) { const line = Math.min(Math.abs(Math.hypot(x + 5, z * 1.6) - 3), Math.abs(Math.hypot(x - 6, z * 1.6 + 2) - 4)); if (line < .13) o.lerp(_c.set('#c9486a'), .55); const crack = Math.abs(noise(x * .55 + 7, z * .9 + 3) - .5); if (crack < .018) o.multiplyScalar(.62); }
  };
  k.add(facets(shove(new THREE.BoxGeometry(w, S.thick, S.deep * 2, 72, 5, 14).translate(0, -S.thick / 2, 0), jag)), paint, 'cloth');
  // Bent bars out of both ends and from underneath, and clods still hanging on.
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const z = -2 + i * .5, y = -.3 - .3 * (i % 2), l = .5 + hash(i, s) * .9; k.tube([[s * (half - .8), y, z], [s * (half + l * .4), y - .05, z], [s * (half + l), y - .3 + hash(i, s + 4) * .7, z + (hash(i, s + 8) - .5) * .5]], .045, '#8a4e3c', 'steel', 5, 7); }
  for (let i = 0; i < 26; i++) { const x = -half + 1 + hash(i, 3) * (w - 2), z = -1.9 + hash(i, 5) * 3.9, r = .16 + hash(i, 7) * .3; k.add(facets(shove(new THREE.IcosahedronGeometry(1, 1), p => { p.multiplyScalar(.75 + .5 * noise(p.x * 2 + i, p.y * 2, p.z * 2)); })), i % 3 ? '#6b4a44' : '#7d777c', 'cloth', [x, -S.thick - .1 - r * .2, z], [i, i * 2, 0], r); }
  // The staples the gang drove into it to tow it by.
  for (const s of [-1, 1]) k.add(new THREE.TorusGeometry(.34, .1, 8, 18), '#b9bec8', 'chrome', [s * (half + .1), -.62, 0], [Math.PI / 2, 0, 0]).add(new THREE.BoxGeometry(.5, .34, 1.1), '#4a474f', 'steel', [s * (half - .25), -.62, 0]);
  return k;
}

/** The gang's name along the slab's front, sprayed over what was there: letters as strokes of a can. (null with no page
 * to draw on: a test) */
function slabTag(): THREE.Mesh | null {
  if (typeof document === 'undefined' || typeof Path2D === 'undefined') return null; // (a test has no paint)
  const W = 3456, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!; g.lineCap = g.lineJoin = 'round';
  // Old colours underneath, half gone.
  for (let i = 0; i < 26; i++) { const x = hash(i, 71) * W, w = 90 + hash(i, 72) * 240; g.globalAlpha = .5; g.fillStyle = ['#5d3f94', '#3c6e58', '#8e3b57', '#b89a4a', '#46569a'][i % 5]; g.beginPath(); g.moveTo(x, H * .9); g.lineTo(x + 34, H * .1); g.lineTo(x + w, H * .1); g.lineTo(x + w - 34, H * .9); g.fill(); g.globalAlpha = 1; }
  // Fat letters, one stroke of the can each, on a 100-unit square.
  const L: Record<string, string> = { U: 'M8 6L10 62Q12 96 44 96Q78 96 80 60L82 6', T: 'M0 13L90 8M46 10L42 96', B: 'M14 6L12 94M12 8Q74 2 72 28Q70 48 16 50Q86 48 84 74Q80 98 12 94', O: 'M46 6C-6 6 -2 96 44 96C94 96 96 6 46 6', Y: 'M4 6L42 52L84 4M42 52L36 96', S: 'M78 18C60 -4 10 2 12 28C14 52 78 46 78 72C78 102 20 100 4 80' };
  const write = (text: string, x0: number, y0: number, s: number, hue: readonly [string, string]): void => {
    const fill = g.createLinearGradient(0, 0, 0, 100); fill.addColorStop(0, hue[0]); fill.addColorStop(1, hue[1]);
    for (const [width, color, dx, dy] of [[40, '#17131c', 7, 7], [38, '#17131c', 0, 0], [23, fill, 0, 0], [4, '#ffffff', -4, -5]] as const) { let x = x0; for (const [i, ch] of [...text].entries()) { const l = L[ch]; if (l) { g.save(); g.translate(x + dx * s / 100, y0 + dy * s / 100 + (i % 2 ? 3 : -2)); g.scale(s / 100 * 1.12, s / 100); g.rotate(i % 2 ? .035 : -.03); g.strokeStyle = color; g.lineWidth = width; g.stroke(new Path2D(l)); g.restore(); } x += l ? s * 1.27 : s * .62; } }
  };
  write('UTU BOYS', 1090, 24, 82, ['#fff3dc', '#ff6f9f']); write('UTU', 2790, 34, 66, ['#e8fbff', '#3fb8d8']); write('BOYS', 210, 38, 62, ['#fff0b8', '#f0862a']);
  for (let i = 0; i < 12; i++) { const x = 1100 + hash(i, 81) * 900; g.fillStyle = '#17131c'; g.fillRect(x, H * .8, 4, 6 + hash(i, 82) * 20); }
  // Knocked about by the road; and what they go by, for a full stop, as soon as its drawing is there.
  const knock = (from: number, to: number): void => { g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { const x = hash(i, 91) * W, y = hash(i, 92) ** .6 * H, r = 1 + hash(i, 93) ** 3 * 15; if (x < from || x > to) continue; g.globalAlpha = .75; g.beginPath(); g.ellipse(x, y, r * 1.7, r * .6, 0, 0, 7); g.fill(); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; };
  knock(0, W);
  void gangArt().then(art => { const [x, y, w, h] = art.patch.boxes?.mascot ?? [0, 0, ...art.patch.view], k = H * .96 / h, at = 2140 - w * k / 2; draw(g, art.patch, at - x * k, H * .02 - y * k, art.patch.view[0] * k, art.patch.view[1] * k, 'mascot'); knock(at - 20, at + w * k + 20); map.needsUpdate = true; }, () => {});
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const geometry = new THREE.PlaneGeometry(S.half * 1.92, .86, 40, 1), mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map, transparent: true, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false })); mesh.position.set(0, -.52, S.deep + .03); mesh.rotation.x = .12; mesh.name = 'Utu tag'; mesh.receiveShadow = true; return mesh;
}

/** The slab and everything that goes by it. */
export class UtuRoad {
  readonly group = new THREE.Group();
  readonly slab = new THREE.Group();
  readonly light = new UtuLight();
  private readonly paint: UtuMaterial = utuMaterial(); private readonly rock: UtuMaterial = utuMaterial();
  private readonly beam = beamMaterial();
  /** The wind in what grows there; its clock, now and a step ago, runs faster in the storm. */
  private readonly wind: Wind = { value: new THREE.Vector4() }; private readonly leaf = leafMaterial(this.wind); private readonly shade = leafShadow(this.wind); private blown = 0; private blownBefore = 0;
  private readonly sky = skyDome();
  private readonly rain = new UtuRain();
  /** What the wheels throw up: this country's own dust. */
  readonly dust = new THREE.Color();
  private readonly ground: THREE.Mesh;
  private readonly u = { shift: { value: 0 }, sand: { value: this.light.now.sand }, sand2: { value: this.light.now.sand2 }, tar: { value: this.light.now.road }, wet: { value: 0 }, sky: { value: new THREE.Color() } };
  private readonly strips: Strip[];
  private readonly shadow: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly rim: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  /** How far the slab has been dragged (m), now and a step ago. */
  travelled = 0; private before = 0; private pace = 0;
  private chapter: Chapter = 1; private cut = true; private t = 0;

  constructor() {
    this.group.name = 'Utu road';
    this.sky.name = 'Utu sky'; this.sky.frustumCulled = false; this.sky.renderOrder = -50;
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(1500, 780, 60, 40).rotateX(-Math.PI / 2), groundMaterial(this.u)); this.ground.position.set(0, ROAD, -370); this.ground.receiveShadow = true; this.ground.name = 'Utu ground';
    this.slab.add(utuMesh(slabKit(), this.paint, 'Utu slab')); const tag = slabTag(); if (tag) this.slab.add(tag);
    const p = this.paint, r = this.rock, f = this.leaf;
    // Palms: one set of places for all kinds of them, and each place gets one kind or none, so there are never many, and never
    // two of a kind together. The low plants in the same way.
    const palm = (kit: UtuKit, from: number, odds: number, where: readonly Chapter[], scale: readonly [number, number], turn = .5, last?: readonly [number, number]): Strip => new Strip(kit, f, 4, 52, { z: -32, deep: 16, jitter: .8, turn, seed: 729, even: .13, in: where, from, odds, scale, last });
    const low = (kit: UtuKit, from: number, odds: number, scale: readonly [number, number], turn: number): Strip => new Strip(kit, f, 8, 31, { z: -26, deep: 10, jitter: .8, turn, seed: 376, even: .15, in: [1, 4], from, odds, scale });
    // (at dawn the tall ones stand further back than the great sign the big one is thrown through, so that none of them hides the hole)
    const behind = [-53, 8] as const, palms = [
      palm(coconut(1), 0, .2, [1, 4], [.92, 1.1], .5, behind), palm(shaggy(1), .2, .34, [1, 4], [.95, 1.2], .2, behind), palm(twins(1), .34, .46, [1, 4], [.95, 1.15]), palm(coconut(2), .5, .64, [1, 3, 4], [.8, .98], .5, behind), palm(yard(1), .66, .76, [1, 4], [1, 1.1], .3),
      palm(battered(1), 0, .28, [3], [.95, 1.2]), palm(snapped(1), .28, .48, [3], [.95, 1.2]),
      // (in the canyon now and then a crooked one out of the foot of the rock)
      new Strip(battered(2), f, 5, 62, { z: -37, deep: 2.5, jitter: .8, turn: .35, seed: 187, even: .5, in: [2], odds: .2, scale: [.8, 1] }),
    ], room = [palms, 9.5] as const, plants = [low(banana(1), 0, .22, [.9, 1.2], 3), low(hibiscus(1), .22, .42, [.95, 1.25], .6)];
    for (const s of [...palms, ...plants]) s.mesh.customDepthMaterial = this.shade;
    this.strips = [...palms, ...plants, // (first: the other trees keep out of their way)
      new Strip(post(), p, 24, 6, { z: -21.6, in: [1, 2, 3, 4], seed: 1 }),
      new Strip(pole(), p, 8, WIRE, { z: -28, in: [1, 3, 4], seed: 2 }),
      new Strip(gum(1), p, 13, 19, { z: -36, deep: 34, jitter: .9, scale: [.8, 1.35], turn: 3, in: [1, 4], seed: 3, odds: .95, room }),
      new Strip(gum(2), p, 13, 21, { z: -38, deep: 44, jitter: .9, scale: [.7, 1.3], turn: 3, in: [1, 4], seed: 4, odds: .9, room }),
      new Strip(snag(3), p, 10, 27, { z: -34, deep: 44, jitter: .9, scale: [.8, 1.4], turn: 3, in: [3], seed: 5, odds: .8, room }),
      new Strip(tuft(1), p, 44, 3.6, { z: -23, deep: 9, jitter: 1, scale: [.8, 1.7], turn: 3, in: [1, 3, 4], seed: 6 }),
      new Strip(tuft(4), p, 40, 5.2, { z: -31, deep: 24, jitter: 1, scale: [1, 2.2], turn: 3, in: [1, 3, 4], seed: 7 }),
      new Strip(mesa(1), r, 7, 131, { z: -330, deep: 120, jitter: .9, scale: [.5, 1.05], turn: 3, in: [1, 3, 4], seed: 8 }),
      new Strip(mesa(2), r, 6, 167, { z: -250, deep: 90, jitter: .9, scale: [.3, .55], turn: 3, in: [1, 4], seed: 9 }),
      new Strip(cliff(1), r, 8, WALL, { z: -50, in: [2], seed: 10 }),
      new Strip(lampPost(), p, 8, 24, { z: -22.6, in: [2], seed: 11 }), new Strip(null, this.beam, 8, 24, { z: -22.6, in: [2], seed: 11 }),
      new Strip(crossing(), p, 3, 74, { z: -23.2, in: [1, 3, 4], seed: 12 }),
      new Strip(pump(), p, 3, 131, { z: -62, deep: 20, jitter: .6, turn: .8, scale: [.9, 1.2], in: [1, 3], seed: 13 }),
      new Strip(tuft(7, true), p, 26, 2.7, { z: 11.6, deep: 1.9, jitter: 1, scale: [.7, 1.25], turn: 3, in: [1, 2, 3, 4], seed: 14 }),
    ];
    this.group.add(this.sky, this.ground, this.slab, this.rain.mesh, ...this.strips.map(s => s.mesh));
    // Where something is about to come down: its shadow, with a hot rim.
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(1.5, 30).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#1a0c08', transparent: true, opacity: 0, depthWrite: false }));
    this.rim = new THREE.Mesh(new THREE.RingGeometry(1.42, 1.62, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff7a1c', transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    for (const m of [this.shadow, this.rim]) { m.visible = false; m.renderOrder = 3; this.group.add(m); }
    this.present(1);
  }

  /** Drive on into a chapter's country (or, on a cut, be there). */
  enter(chapter: Chapter, cut: boolean): void { this.chapter = chapter; if (cut) this.cut = true; this.light.turn(chapter, cut ? 0 : 5); }

  /** Mark a place on the slab, 0..1 (0: nothing there). */
  mark(x: number, k: number): void {
    for (const m of [this.shadow, this.rim]) { m.visible = k > .01; m.position.set(x, m === this.rim ? .035 : .03, 0); }
    this.shadow.material.opacity = .55 * k; this.shadow.scale.setScalar(.45 + .55 * k); this.rim.material.opacity = k; this.rim.scale.setScalar(2.2 - 1.2 * k);
  }
  update(dt: number, speed: number): void { this.dust.copy(this.light.now.sand).lerp(_c.set('#ffffff'), .28); this.before = this.travelled; this.travelled += speed * dt; this.pace = speed; this.t += dt; this.light.update(dt, hash(Math.floor(this.t * 7))); this.blownBefore = this.blown; this.blown += dt * (1 + .9 * this.light.now.storm); }
  present(alpha: number): void {
    const d = this.before + (this.travelled - this.before) * alpha, l = this.light, n = l.now, s = this.sky.material.uniforms;
    this.u.shift.value = d % PERIOD;
    for (const strip of this.strips) strip.place(d, this.chapter, this.cut);
    this.cut = false; this.rain.present(this.t, d, this.pace, n.storm); this.wind.value.set(lerp(this.blownBefore, this.blown, alpha), .35 + .65 * n.storm, d, 0);
    s.top.value.copy(n.top); s.mid.value.copy(n.mid); s.low.value.copy(n.low); s.haze.value.copy(n.fog); s.disc.value.copy(n.disc); s.sun.value.set(n.discX / 52.7, lerp(-.05, .018, Math.min(1, n.risen)) + Math.max(0, n.risen - .62) * .05, smooth(.05, .4, n.risen));
    s.clouds.value = n.clouds; s.stars.value = n.stars; s.t.value = this.t; s.flash.value = l.flash; s.stroke.value = l.stroke; s.at.value.set(l.flashX, l.seed); this.u.wet.value = n.storm; this.u.sky.value.copy(n.mid).lerp(n.low, .3).lerp(_c.set('#dfe8ff'), .6 * l.flash); s.mist.value = .022 + .034 * n.storm;
  }
  dispose(): void { this.group.removeFromParent(); this.shade.dispose(); this.group.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); if (m.material) { (m.material as THREE.MeshStandardMaterial).map?.dispose(); (m.material as THREE.Material).dispose(); } if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); }); }
}
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _up = new THREE.Vector3(0, 1, 0), _c = new THREE.Color();

import * as THREE from 'three';
import { clamp, Dice, follow, Kit, lerp, smooth } from './gorgonKit';
import { CROWS, FEET, feet, PAST, PIVOT_Y, rad, REAP, reaping, ROPE, WIRE, type Green, type HankFight, type Note, type Red } from './hankFight';
import type { Part, Stage } from './hankStage';
import { AirMarks, bootsX, bootsY, FLOOR, GREEN, RED, SwingTrail } from './kiteFx';
import { LukeBeacon } from './lukeBeacon';
import { SkinRig } from './skinRig';

// WHAT TELLS HIM. Red is air that is about to be struck, and green is where to put his feet; nothing else on the stage is either. What
// is marked is what is struck: the shapes here are the ones the rules go by. And then what comes of it: straw, dust, a star where a
// blow has landed.
//
// Up here first: two things that both this and what is thrown (hankThrows) are drawn with. All that is thin is one mesh (Strokes), and
// all that flies about in pieces is one mesh to each kind of piece (Bits).

const STRAW = 0xf2d668, STRAW_OLD = 0xb98f3a, DUST = 0xd8c9a0, DUST_OLD = 0x9c8f70;
/** A number out of a number, 0..1: the same every time it is asked. */
export const hash = (n: number): number => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

/** What stands for a thing that knocks him about and does not kill; the edge of red glass; and how high up the way of the wire it burns while that only waits (m). */
const PALE = new THREE.Color(0xffebbe), HOT_RIM = [1, .87, .82] as const, LOW = .4;

const _a = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _c = new THREE.Color();

/**
 * Everything thin there is: a wire, a bolt, a spark, the wind. Lines of any number of points, face on to the lens, each point of its own width
 * and strength, and dots; all of them in one draw. It is written anew for every frame: `begin`, then what there is, then `end`.
 * `light` is how much of its own colour it gives and `hide` how much it holds back of what is behind it: a thing hides as much as it
 * lights, a glow hides little. (But some: this sky is pale, and what is only added to it is not seen.)
 */
export class Strokes {
  readonly mesh: THREE.Mesh;
  private readonly place: THREE.BufferAttribute; private readonly way: THREE.BufferAttribute; private readonly shape: THREE.BufferAttribute; private readonly hue: THREE.BufferAttribute; private readonly weight: THREE.BufferAttribute;
  private n = 0; private first = true;
  private r = 1; private g = 1; private b = 1; private light = 1; private hide = 1; private soft = 0;

  constructor(parent: THREE.Object3D, name: string, private readonly room = 1200) {
    const g = new THREE.BufferGeometry(), index: number[] = [], make = (size: number): THREE.BufferAttribute => new THREE.BufferAttribute(new Float32Array(room * 2 * size), size).setUsage(THREE.DynamicDrawUsage) as THREE.BufferAttribute;
    for (let i = 1; i < room; i++) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    g.setIndex(index); g.setAttribute('position', this.place = make(3)); g.setAttribute('way', this.way = make(3)); g.setAttribute('shape', this.shape = make(4)); g.setAttribute('hue', this.hue = make(3)); g.setAttribute('weight', this.weight = make(2));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide,
      vertexShader: /* glsl */`attribute vec3 way, hue; attribute vec4 shape; attribute vec2 weight; varying vec3 vAt, vHue; varying vec2 vWeight;
        void main(){ vAt = vec3(shape.xy, shape.w); vHue = hue; vWeight = weight; float w = abs(shape.z); vec4 c;
          if (shape.z < 0.) c = modelViewMatrix * vec4(position + way * w * shape.x, 1.); // laid flat, along \`way\`
          else { c = modelViewMatrix * vec4(position, 1.);
            if (dot(way, way) < 1e-6) c.xy += shape.yx * w; // a dot
            else { vec3 s = cross((modelViewMatrix * vec4(way, 0.)).xyz, c.xyz); float wide = w > 0. ? max(w, -c.z * .0011 / projectionMatrix[1][1]) : 0.; // (never thinner than can be drawn)
              c.xyz += normalize(s + vec3(1e-6, 0., 0.)) * wide * shape.x; } }
          gl_Position = projectionMatrix * c; }`,
      fragmentShader: /* glsl */`varying vec3 vAt, vHue; varying vec2 vWeight;
        void main(){ float d = length(vAt.xy), hard = 1. - smoothstep(1. - min(.9, fwidth(d) * 1.6), 1., d), glow = max(0., 1. - d * d); glow *= glow * glow; float a = mix(hard, glow, vAt.z); if (a < .003) discard;
          gl_FragColor = vec4(vHue, 1.);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * clamp(a * vWeight.x, 0., 1.), clamp(a * vWeight.y, 0., 1.)); }` }));
    this.mesh.name = name; this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.userData.noShadow = true; this.mesh.visible = false; parent.add(this.mesh);
  }

  begin(): this { this.n = 0; this.first = true; return this; }
  end(): void {
    const n = this.n; this.mesh.visible = n > 1; this.mesh.geometry.setDrawRange(0, Math.max(0, n - 1) * 6); if (n < 2) return;
    for (const a of [this.place, this.way, this.shape, this.hue, this.weight]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 2 * a.itemSize); a.needsUpdate = true; }
  }
  /** What the next ones are drawn in. `soft`: 0 for a thing with an edge, 1 for a glow. */
  ink(color: THREE.Color, light: number, hide = light, soft = 0): this { this.r = color.r; this.g = color.g; this.b = color.b; this.light = light; this.hide = hide; this.soft = soft; return this; }

  private put(x: number, y: number, z: number, w: number, k: number, dx: number, dy: number, dz: number, cap = 0): void {
    if (this.n >= this.room) return;
    const i = this.n++ * 2, p = this.place.array as Float32Array, d = this.way.array as Float32Array, s = this.shape.array as Float32Array, h = this.hue.array as Float32Array, l = this.weight.array as Float32Array;
    for (let j = 0; j < 2; j++) {
      const v = i + j, v3 = v * 3, v4 = v * 4; p[v3] = x; p[v3 + 1] = y; p[v3 + 2] = z; d[v3] = dx; d[v3 + 1] = dy; d[v3 + 2] = dz; s[v4] = j ? 1 : -1; s[v4 + 1] = cap; s[v4 + 2] = w; s[v4 + 3] = this.soft;
      h[v3] = this.r; h[v3 + 1] = this.g; h[v3 + 2] = this.b; l[v * 2] = this.light * k; l[v * 2 + 1] = this.hide * k;
    }
  }
  /** (Between one line and the next there is a line of no width.) */
  private lift(x: number, y: number, z: number): void {
    if (this.n) { const v = (this.n - 1) * 6, p = this.place.array as Float32Array; this.put(p[v], p[v + 1], p[v + 2], 0, 0, 1, 0, 0); }
    if (this.n) this.put(x, y, z, 0, 0, 1, 0, 0);
  }
  /** Start a line here. `k`: how strong, of what the ink is. */
  from(x: number, y: number, z: number, w: number, k = 1): this { this.lift(x, y, z); this.put(x, y, z, w, k, 0, 1, 0); this.first = true; return this; }
  /** ...and on to here. */
  to(x: number, y: number, z: number, w: number, k = 1): this {
    if (this.n >= this.room) return this;
    const v = (this.n - 1) * 6, p = this.place.array as Float32Array, d = this.way.array as Float32Array; let dx = x - p[v], dy = y - p[v + 1], dz = z - p[v + 2]; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    for (let o = v; o < v + 6; o += 3) { if (this.first) { d[o] = dx; d[o + 1] = dy; d[o + 2] = dz; } else { d[o] += dx; d[o + 1] += dy; d[o + 2] += dz; } }
    this.first = false; this.put(x, y, z, w, k, dx, dy, dz); return this;
  }
  dot(x: number, y: number, z: number, r: number, k = 1): this { this.lift(x, y, z); this.put(x, y, z, r, k, 0, 0, 0, -1); this.put(x, y, z, r, k, 0, 0, 0, 1); return this; }
  /** A strip that lies on the ground, from x to x, so deep along the road. */
  flat(x0: number, x1: number, y: number, z: number, deep: number, k0 = 1, k1 = k0): this { this.lift(x0, y, z); this.put(x0, y, z, -deep, k0, 0, 0, 1); this.put(x1, y, z, -deep, k1, 0, 0, 1); return this; }
  /** Something spilt, or burnt: round, and flat on the ground. */
  pool(x: number, y: number, z: number, r: number, deep = r, k = 1): this { this.lift(x - r, y, z); this.put(x - r, y, z, -deep, k, 0, 0, 1, -1); this.put(x + r, y, z, -deep, k, 0, 0, 1, 1); return this; }
  /** An arrowhead, flat on the ground, its tip here and pointed at the lens: so wide to each side, so long, and notched behind. */
  dart(x: number, y: number, tip: number, wide: number, long: number, k = 1): this { const deep = long * .34, back = tip - long; this.lift(x - wide, y, back); this.put(x - wide, y, back, -.01, k, 0, 0, 1); this.put(x, y, tip - deep, -deep, k, 0, 0, 1); this.put(x + wide, y, back, -.01, k, 0, 0, 1); return this; }
  /** A line that cannot make up its mind, from here to there: `wild` metres off the straight at its middle, by `seed`. */
  jag(ax: number, ay: number, az: number, bx: number, by: number, bz: number, n: number, wild: number, seed: number, w0: number, w1: number, k = 1): this {
    this.from(ax, ay, az, w0, k);
    for (let i = 1; i <= n; i++) { const t = i / n, off = i < n ? wild * (.35 + 1.3 * t * (1 - t)) : 0; this.to(lerp(ax, bx, t) + (hash(seed + i * 3.1) - .5) * 2 * off, lerp(ay, by, t) + (hash(seed + i * 5.7) - .5) * off, lerp(az, bz, t) + (hash(seed + i * 7.3) - .5) * off, lerp(w0, w1, t), k); }
    return this;
  }
}

/** Sparks, which are strokes that fall: short, hot, and drawn as long as they go. */
export class Sparks {
  private readonly p: Float32Array; private readonly v: Float32Array; private readonly life: Float32Array; private readonly span: Float32Array; private readonly tint: Uint8Array; private next = 0; private live = 0;
  constructor(private readonly room: number, private readonly hues: readonly THREE.Color[], private readonly dice: Dice) { this.p = new Float32Array(room * 3); this.v = new Float32Array(room * 3); this.life = new Float32Array(room); this.span = new Float32Array(room).fill(1); this.tint = new Uint8Array(room); }
  /** `n` of them, thrown every way at `speed` and besides at (vx, vy, vz). `hue`: which of its colours. */
  burst(n: number, x: number, y: number, z: number, speed: number, vx: number, vy: number, vz: number, life = .4, hue = 0): void {
    const d = this.dice; for (; n > 0; n--) {
      const i = this.next, k = i * 3, a = d.range(0, 6.283), b = d.range(-1, 1), f = Math.sqrt(1 - b * b), s = speed * d.range(.3, 1); this.next = (i + 1) % this.room;
      this.p[k] = x; this.p[k + 1] = y; this.p[k + 2] = z; this.v[k] = Math.cos(a) * f * s + vx; this.v[k + 1] = b * s + vy; this.v[k + 2] = Math.sin(a) * f * s + vz; this.life[i] = this.span[i] = life * d.range(.5, 1); this.tint[i] = hue;
    }
    this.live = 1;
  }
  update(dt: number): void {
    if (!this.live) return; this.live = 0;
    for (let i = 0; i < this.room; i++) { if (this.life[i] <= 0) continue; this.life[i] -= dt; this.live++; const k = i * 3; this.v[k + 1] -= 22 * dt; for (let j = 0; j < 3; j++) this.p[k + j] += this.v[k + j] * dt; if (this.p[k + 1] < .03) { this.p[k + 1] = .03; this.v[k + 1] *= -.4; } }
  }
  clear(): void { this.life.fill(0); this.live = 0; }
  draw(to: Strokes, back: number, w = .035): void {
    if (!this.live) return;
    for (let hue = 0; hue < this.hues.length; hue++) { to.ink(this.hues[hue], 1); for (let i = 0; i < this.room; i++) { if (this.life[i] <= 0 || this.tint[i] !== hue) continue; const k = i * 3, f = clamp(this.life[i] / this.span[i] * 2, 0, 1), x = this.p[k] - this.v[k] * back, y = this.p[k + 1] - this.v[k + 1] * back, z = this.p[k + 2] - this.v[k + 2] * back, l = .032; to.from(x - this.v[k] * l, y - this.v[k + 1] * l, z - this.v[k + 2] * l, 0, f).to(x, y, z, w * (.5 + .5 * f), f); } }
  }
}

/** Dust and smoke: soft, and let go of by whatever threw it up. They stay in the world (he goes by them) unless they are given some of his way. */
export class Puffs {
  private readonly d: Float32Array; private readonly hue: THREE.Color[] = []; private next = 0; private live = 0; // x y z, vx vy vz, size, life, span
  constructor(private readonly room: number, private readonly dice: Dice) { this.d = new Float32Array(room * 9); for (let i = 0; i < room; i++) this.hue.push(new THREE.Color()); }
  /** `n` of them at a place in the world, going out sideways at `speed` and up at `up`; each comes to three times its size as it goes. */
  burst(n: number, x: number, y: number, z: number, o: { speed: number; up?: number; size?: number; life?: number; spread?: number; along?: number; x?: number; color: number }): void {
    const q = this.dice; for (; n > 0; n--) { const i = this.next, k = i * 9, a = q.range(0, 6.283), f = o.speed * q.range(.4, 1), s = o.spread ?? .3; this.next = (i + 1) % this.room;
      this.d.set([x + q.range(-s, s), y + q.range(0, s), z + q.range(-s, s), Math.cos(a) * f + (o.x ?? 0), (o.up ?? 1) * q.range(.4, 1), Math.sin(a) * f - (o.along ?? 0), (o.size ?? .5) * q.range(.7, 1.3), 0, (o.life ?? .7) * q.range(.7, 1)], k); this.hue[i].set(o.color); } this.live = 1;
  }
  update(dt: number): void { if (!this.live) return; this.live = 0; const d = this.d, slow = Math.exp(-2.6 * dt); for (let k = 0; k < d.length; k += 9) { if (d[k + 7] >= d[k + 8]) continue; this.live++; d[k + 7] += dt; for (let j = 0; j < 3; j++) d[k + j] += d[k + 3 + j] * dt; d[k + 3] *= slow; d[k + 4] *= slow; } }
  clear(): void { this.d.fill(0); this.live = 0; }
  draw(to: Strokes, back: number, z: number): void {
    if (!this.live) return; const d = this.d; for (let i = 0; i < this.room; i++) { const k = i * 9, u = d[k + 7] / Math.max(1e-3, d[k + 8]); if (u >= 1) continue; const f = clamp(u * 9, 0, 1) * (1 - u) ** 1.3, r = d[k + 6] * (1 + 2 * (1 - (1 - u) ** 2)); to.ink(this.hue[i], .66, .66, 1).dot(d[k] - d[k + 3] * back, d[k + 1] - d[k + 4] * back, d[k + 2] - d[k + 5] * back - z, r * 1.35, f); }
  }
}

export interface Bit { size: number; life: number; gravity?: number; color?: number; spin?: number; /** Its shape, of what it is. */ sx?: number; sy?: number; sz?: number; /** How much of its way the air takes off it (1/s). */ drag?: number; }
/** Things that fly about in pieces, all of one kind and in one draw: they tumble, come down once, hop, and lie there. One that comes at the lens is gone before it is all there is to see. */
export class Bits {
  readonly mesh: THREE.InstancedMesh;
  private readonly p: Float32Array; private readonly v: Float32Array; private readonly size: Float32Array; private readonly life: Float32Array; private readonly fall: Float32Array; private readonly drag: Float32Array; private readonly turn: Float32Array;
  private readonly q: THREE.Quaternion[] = []; private readonly axis: THREE.Vector3[] = []; private next = 0; private live = 0; private drawn = true;
  constructor(parent: THREE.Object3D, name: string, geometry: THREE.BufferGeometry, readonly room: number, private readonly dice: Dice, close: readonly [number, number] = [1.5, 5]) {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    m.onBeforeCompile = shader => { shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed *= smoothstep(${close[0].toFixed(1)}, ${close[1].toFixed(1)}, -(modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).z);`);
      // (the sun is ahead of him: what flies about here has its back to it, and is to be bright all the same)
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = outgoingLight * .6 + diffuseColor.rgb * .5;\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => `bits-${close[0]}-${close[1]}`;
    this.mesh = new THREE.InstancedMesh(geometry, m, room); this.mesh.name = name; this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.userData.noShadow = true;
    this.p = new Float32Array(room * 3); this.v = new Float32Array(room * 3); this.size = new Float32Array(room * 3); this.life = new Float32Array(room); this.fall = new Float32Array(room); this.drag = new Float32Array(room); this.turn = new Float32Array(room);
    for (let i = 0; i < room; i++) { this.q.push(new THREE.Quaternion()); this.axis.push(new THREE.Vector3(1, 0, 0)); this.mesh.setColorAt(i, _c.set(0xffffff)); }
    this.mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage); parent.add(this.mesh); this.present(0);
  }
  throw(x: number, y: number, z: number, vx: number, vy: number, vz: number, o: Bit): void {
    const i = this.next, k = i * 3, d = this.dice; this.next = (i + 1) % this.room; this.p[k] = x; this.p[k + 1] = y; this.p[k + 2] = z; this.v[k] = vx; this.v[k + 1] = vy; this.v[k + 2] = vz;
    this.size[k] = o.size * (o.sx ?? 1); this.size[k + 1] = o.size * (o.sy ?? 1); this.size[k + 2] = o.size * (o.sz ?? 1); this.life[i] = o.life; this.fall[i] = o.gravity ?? 16; this.drag[i] = o.drag ?? 0;
    this.axis[i].set(d.range(-1, 1), d.range(-1, 1), d.range(-1, 1)).normalize(); this.q[i].setFromAxisAngle(this.axis[i], d.range(0, 6)); this.axis[i].set(d.range(-1, 1), d.range(-1, 1), d.range(-1, 1)).normalize(); this.turn[i] = (o.spin ?? 8) * d.range(.5, 1);
    this.mesh.setColorAt(i, _c.set(o.color ?? 0xffffff)); this.mesh.instanceColor!.needsUpdate = true; this.live = 1;
  }
  update(dt: number): void {
    if (!this.live) return; this.live = 0;
    for (let i = 0; i < this.room; i++) {
      if (this.life[i] <= 0) continue; this.life[i] -= dt; this.live++; const k = i * 3; if (!this.turn[i] && !this.fall[i]) continue;
      const slow = Math.exp(-this.drag[i] * dt); this.v[k + 1] -= this.fall[i] * dt; for (let j = 0; j < 3; j++) { this.v[k + j] *= slow; this.p[k + j] += this.v[k + j] * dt; }
      if (this.p[k + 1] < .05) { this.p[k + 1] = .05; if (this.v[k + 1] < -2) { this.v[k + 1] *= -.35; this.v[k] *= .6; this.v[k + 2] *= .6; this.turn[i] *= .6; } else { this.v[k] = this.v[k + 1] = this.v[k + 2] = 0; this.turn[i] = 0; this.fall[i] = 0; } }
      if (this.turn[i]) this.q[i].premultiply(_q.setFromAxisAngle(this.axis[i], this.turn[i] * dt));
    }
  }
  clear(): void { this.life.fill(0); this.live = 0; this.drawn = true; this.present(0); }
  /** `back`: how long ago it is drawn, of the last step (s). */
  present(back: number): void {
    this.mesh.visible = this.live > 0; if (!this.live && !this.drawn) return;
    for (let i = 0; i < this.room; i++) { const k = i * 3, s = clamp(this.life[i] * 4, 0, 1); this.mesh.setMatrixAt(i, _m.compose(_a.set(this.p[k] - this.v[k] * back, this.p[k + 1] - this.v[k + 1] * back, this.p[k + 2] - this.v[k + 2] * back), this.q[i], _s.set(this.size[k] * s, this.size[k + 1] * s, this.size[k + 2] * s))); }
    this.mesh.instanceMatrix.needsUpdate = true; this.drawn = this.live > 0;
  }
}

/** The strip across the field that the wire will go through, up to where he has to be over it. Glass, like the air is (AirMarks), and it fills from the road up: the edge that burns lies low and gutters for as long as the
 * wire is only on its way, or hangs there; once that has been let go the edge climbs, dead level, and is at the top of the strip as the wire is at his boots. How soon and where to are the one thing: over this. (Before a wire that is cold it is
 * pale: that knocks him about, and no more.) */
class LowMark {
  readonly mesh: THREE.Mesh; private readonly u = { uUp: { value: 0 }, uGo: { value: 0 }, uLit: { value: 0 }, uTime: { value: 0 }, uBeat: { value: 0 }, uInk: { value: new THREE.Color(RED) }, uHot: { value: new THREE.Color(...HOT_RIM) } }; private asked = false;
  constructor(parent: THREE.Object3D) {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(26, WIRE).translate(0, WIRE / 2, 0), new THREE.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, fog: false, toneMapped: false, uniforms: this.u,
      vertexShader: 'varying vec2 vAt; void main(){ vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */`uniform float uUp, uGo, uLit, uTime, uBeat; uniform vec3 uInk, uHot; varying vec2 vAt;
        ${FLOOR}
        float edge(float d, float w){ return 1. - smoothstep(0., w, abs(d)); }
        void main(){ if (uLit <= 0.) discard; float from = 13. - abs(vAt.x), over = vAt.y - floorAt(vAt.x), goes = step(.0001, uGo), late = smoothstep(.55, 1., uGo), pulse = .5 + .5 * sin(uBeat);
          // (level, but for what fire does; and while there is nothing to burn for it is nearly out, and then it is not)
          float lick = .5 * sin(vAt.x * 1.9 + uTime * 3.7) + .3 * sin(vAt.x * 4.7 - uTime * 6.1) + .2 * sin(vAt.x * 9.3 + uTime * 11.), front = uUp + lick * .05 - vAt.y, burns = mix(.5 + .28 * sin(uTime * 21.) * sin(uTime * 8.3 + vAt.x * .5) + .22 * lick, 1., goes);
          float full = smoothstep(-.03, .05, front), flame = burns * (edge(front, .11) + .6 * smoothstep(-.34 - .2 * lick, 0., front) * step(front, 0.) + .5 * smoothstep(1.1, 0., front) * step(0., front));
          float top = edge(${WIRE.toFixed(2)} - vAt.y - .09, .1), halo = edge(${WIRE.toFixed(2)} - vAt.y - .09, .7), foot = edge(over - .05, .07), bars = smoothstep(.44, .56, abs(fract(vAt.y * 1.15 - uTime * mix(.5, 2.4, goes)) - .5) * 2.);
          float glass = .12 + full * (.29 + .10 * bars) + late * .18 * pulse, in_ = smoothstep(-.03, .03, over) * smoothstep(0., .8, from);
          float light = glass + .3 * halo + .7 * top + .4 * foot + .62 * flame, hold = glass * 1.28 + .24 * halo + .8 * top + .4 * foot + .56 * flame;
          gl_FragColor = vec4(mix(uInk, uHot, clamp(top * (.45 + .3 * late * pulse) + flame * .66, 0., .86)), 1.);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * min(light, .94), min(hold, .94)) * in_ * uLit;
        }` }));
    this.mesh.name = 'The way of the wire'; this.mesh.renderOrder = 5; this.mesh.frustumCulled = false; this.mesh.userData.noShadow = true; this.mesh.position.z = -.9; parent.add(this.mesh);
  }
  ask(red: Red): void {
    const { u } = this, go = red.goes ? clamp(1 - red.left / red.goes, 0, 1) : 0; this.asked = true; u.uGo.value = go; u.uUp.value = lerp(LOW, WIRE, go); u.uLit.value = 1; if (red.cold) { u.uInk.value.copy(PALE); u.uHot.value.setRGB(1, .96, .8); } else { u.uInk.value.set(RED); u.uHot.value.setRGB(...HOT_RIM); }
  }
  update(dt: number): void { this.u.uTime.value = (this.u.uTime.value + dt) % 600; this.u.uBeat.value += dt * lerp(6, 40, this.u.uGo.value ** 2); if (!this.asked) this.u.uLit.value = Math.max(0, this.u.uLit.value - dt * 7); this.asked = false; this.mesh.visible = this.u.uLit.value > 0; }
  clear(): void { this.u.uLit.value = this.u.uBeat.value = 0; this.mesh.visible = false; }
}

/** What a star is made of: its outline, its edge and its middle, and how gradually the one becomes the other. Who has been hit is told by that. */
interface Shine { ink: THREE.Color; rim: THREE.Color; heart: THREE.Color; soft: number }
const shine = (ink: number, rim: number, heart: number, soft = .03): Shine => ({ ink: new THREE.Color(ink), rim: new THREE.Color(rim), heart: new THREE.Color(heart), soft });
/** Cream is a hit on Hank, and only that; red-hot is one on the rider; the unripe one bursts in its own juice; and pale and small is a knock that costs nobody anything. */
const SCORED = shine(0x3a2a20, 0xf0cf5a, 0xfffdf0), STRUCK = shine(0x3d0508, 0xf2281c, 0xffe9b8, .5), SAP = shine(0x17381f, 0xa6d98a, 0xf2ffe0), KNOCK = shine(0x4b4f5a, 0x9ea3ad, 0xdcdee2);

/** The star a blow makes, BEHIND the two of them: for as long as it is there they are two black shapes on it, one with his boots in the other. It is all there in its first
 * frame, since that is the one that is held; and it goes out from the middle. */
class Star {
  private readonly mesh: THREE.Mesh; private age = 1; private span = .3; private along = 0; private z = 0;
  private readonly u = { uAge: { value: 0 }, uTurn: { value: 0 }, uInk: { value: new THREE.Color() }, uRim: { value: new THREE.Color() }, uHeart: { value: new THREE.Color() }, uSoft: { value: 0 } };
  constructor(parent: THREE.Object3D) {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false, uniforms: this.u,
      vertexShader: 'varying vec2 vAt; void main(){ vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */`varying vec2 vAt; uniform float uAge, uTurn, uSoft; uniform vec3 uInk, uRim, uHeart;
        void main(){ float r = length(vAt), a = (atan(vAt.y, vAt.x) + uTurn) / 6.28318 * 13., i = floor(a), f = abs(fract(a) - .5) * 2., long_ = .62 + .38 * fract(sin(mod(i, 13.) * 91.7 + uTurn * 7.) * 437.5);
          float grow = 1. - .2 * (1. - uAge) * (1. - uAge), tip = mix(.36, .97 * long_, pow(1. - f, 1.5)) * grow, d = tip - r, hole = smoothstep(.12, 1., uAge) * 1.02, w = fwidth(r) * 1.3;
          float in_ = smoothstep(-w, w, d) * smoothstep(-w, w, r - hole * tip); if (in_ < .01) discard;
          vec3 c = mix(uInk, uRim, smoothstep(.012, .012 + w * 2., d)); c = mix(c, uHeart, smoothstep(.07, .07 + w * 2. + uSoft, d));
          gl_FragColor = vec4(c, in_);
          #include <colorspace_fragment>
        }` }));
    this.mesh.visible = false; this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.name = 'The star a blow makes'; this.mesh.userData.noShadow = true; parent.add(this.mesh);
  }
  fire(x: number, y: number, z: number, size: number, span: number, turn: number, of: Shine, along = 0): void { this.u.uInk.value.copy(of.ink); this.u.uRim.value.copy(of.rim); this.u.uHeart.value.copy(of.heart); this.u.uSoft.value = of.soft; this.mesh.position.set(x, y, this.z = z); this.mesh.scale.setScalar(size); this.span = span; this.age = 0; this.along = along; this.u.uTurn.value = turn; }
  update(dt: number): void { this.age = Math.min(1, this.age + dt / this.span); this.z += this.along * dt; }
  present(back: number): void { this.mesh.visible = this.age < 1; this.u.uAge.value = this.age; this.mesh.position.z = this.z - (this.age > 0 ? this.along * back : 0); }
  clear(): void { this.age = 1; this.mesh.visible = false; }
}

/** What is green, in one draw: arrowheads; a sight, which is a place in the air; the ghost of one; a ring, which goes round the middle of somebody and has nothing in it, so that he is seen; and what a sight comes to
 * when he has been there. They are cut like the one that hangs over a thing with its point down at it (LukeBeacon) and out of the same green, and face the lens; each is put where it is anew for every frame. */
const SHAPES = ['arrow', 'sight', 'ghost', 'ring', 'burst'] as const, SIGNS = 16;
type Shape = (typeof SHAPES)[number];
class Signs {
  readonly mesh: THREE.InstancedMesh; private readonly how: THREE.InstancedBufferAttribute; private n = 0; private readonly u = { uInk: { value: new THREE.Color(GREEN) }, uTime: { value: 0 } };
  constructor(parent: THREE.Object3D) {
    const g = new THREE.PlaneGeometry(2, 2); this.how = new THREE.InstancedBufferAttribute(new Float32Array(SIGNS * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute; g.setAttribute('how', this.how);
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false, uniforms: this.u,
      vertexShader: /* glsl */`attribute vec4 how; varying vec2 vAt; varying vec3 vHow;
        void main(){ vAt = position.xy; vHow = how.xzw; vec4 at = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.); float c = cos(how.y), s = sin(how.y); at.xy += mat2(c, s, -s, c) * position.xy * instanceMatrix[0].x; gl_Position = projectionMatrix * at; }`,
      // (vHow: which of them, how strong it is, and how bright; or of a burst, how far it has got)
      fragmentShader: /* glsl */`uniform vec3 uInk; uniform float uTime; varying vec2 vAt; varying vec3 vHow;
        void main(){ vec2 p = vAt, q = abs(p); float d = length(p), aa = max(fwidth(d) * .58, .003), shape, glow = 0., thin = 0.;
          float t = fract(uTime * 1.28), beat = .017 * cos(uTime * 9.4), bright = vHow.z;
          if (vHow.x < .5) { shape = max(abs(p.y - .3 + q.x * .82) - .2, q.x - .62); glow = .3 * exp(-3. * d * d) * vHow.z; }
          else if (vHow.x > 3.5) { float u = bright * (2. - bright), left = 1. - bright, a = abs(fract(atan(p.y, p.x) / .785398) - .5) * .785398; shape = 1.5 * min(abs(d - mix(.14, .54, u)) - .09 * left, d * sin(a) + abs(d - mix(.44, .78, u)) * .26 - .075 * left); glow = max(1.5 * exp(-14. * d * d) * left * left * left, .4 * exp(-4. * d * d) * left); bright = 1.; }
          else if (vHow.x > 2.5) { float radius = .6 + beat; vec2 r = abs(vec2(p.x + p.y, p.x - p.y)) * .70711; shape = min(abs(d - radius) - .064, max(abs(max(r.x, r.y) - radius - .2) - .11, min(r.x, r.y) - .046)); glow = max((1. - smoothstep(.009, .009 + aa * 2., abs(d - .7 - .28 * t))) * (1. - t) * .8, .3 * exp(-90. * (d - radius) * (d - radius))); }
          else { float ghost = step(1.5, vHow.x), radius = .43 + beat, circle = abs(d - radius) - .073; vec2 cross_ = vec2(max(q.x, q.y), min(q.x, q.y)); float ticks = max(abs(cross_.x - radius) - .159, cross_.y - .046);
            shape = min(circle, ticks); if (ghost < .5) { shape = min(shape, d - .137); glow = max(.46 * exp(-3.2 * d * d), (1. - smoothstep(.009, .009 + aa * 2., abs(d - .51 - .43 * t))) * (1. - t) * .94); } thin = ghost; }
          float rim = 1. - smoothstep(.069 - aa, .069 + aa, shape), edge = 1. - smoothstep(.009 - aa, .009 + aa, shape), lit = 1. - smoothstep(-.048 - aa, -.048 + aa, shape);
          vec3 ink = mix(uInk, vec3(.8, 1., .86), max(thin * .55, bright * .35)), c = mix(ink, vec3(.002, .047, .015), rim); c = mix(c, ink, edge); c = mix(c, vec3(.92, 1., .67), lit * mix(.87, 1., bright) * (1. - thin));
          // (a ghost is all outline: there is nothing in it, and no ink round it)
          float a = max(mix(rim, rim * .5, thin * (1. - edge)), glow) * vHow.y; if (a < .004) discard;
          gl_FragColor = vec4(c, a);
          #include <colorspace_fragment>
        }` }), SIGNS);
    this.mesh.name = 'Which way his feet go'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; this.mesh.userData.noShadow = true; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.visible = false; this.mesh.count = 0; parent.add(this.mesh);
  }
  begin(time: number): this { this.n = 0; this.u.uTime.value = time; return this; }
  /** `turn`: which way it points, from straight up, + to the left (rad). */
  add(shape: Shape, x: number, y: number, z: number, size: number, turn: number, strong: number, bright = 0): void { if (this.n >= SIGNS || strong <= .01) return; this.mesh.setMatrixAt(this.n, _m.makeScale(size, size, size).setPosition(x, y, z)); this.how.setXYZW(this.n++, SHAPES.indexOf(shape), turn, strong, bright); }
  end(): void { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.mesh.instanceMatrix.needsUpdate = true; this.how.needsUpdate = true; } }
}

/** The way a good pair of boots takes over the side of the tyre, from its edge: up from under it on the outside, over that, and in. (Metres; across is + toward the middle of it.) */
const OVER: readonly (readonly [number, number])[] = [[-2.5, -3], [-2, -1], [-1.8, 1.9], [.5, .7]];
/** So far along it (0..1): where, and which way it goes there. */
function overIt(u: number, out: { x: number; y: number; dx: number; dy: number }): void {
  const v = 1 - u, a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u, [p, q, r, s] = OVER; out.x = a * p[0] + b * q[0] + c * r[0] + d * s[0]; out.y = a * p[1] + b * q[1] + c * r[1] + d * s[1];
  const e = v * v, f = 2 * v * u, g = u * u; out.dx = e * (q[0] - p[0]) + f * (r[0] - q[0]) + g * (s[0] - r[0]); out.dy = e * (q[1] - p[1]) + f * (r[1] - q[1]) + g * (s[1] - r[1]);
}
/** How far from the middle of the tyre its side is (m), and from where he sits down to the top of it; and what counts there: from so far short of the side, and so far under it. */
const RIM = 1.7, SEAT = .9, SHORT = .3, UNDER = .25;

/** The crow at the very top, which he goes over upside down. */
const topmost = (g: Green): boolean => g.on === 'crow' && Math.abs(g.x) < 1;
/** The size of what goes round somebody: 1.3 m across. */
const ROUND = 1.08;

/** A handful of straw: a dozen stalks that were lying together. */
function handful(): THREE.BufferGeometry {
  const kit = new Kit(), d = new Dice(0x57a), hues = [0xf0cf5a, 0xe3bd48, 0xf7e08a, 0xc99a3c];
  for (let i = 0; i < 13; i++) kit.box(.05, d.range(.7, 1.15), .018, hues[i % 4], { x: d.range(-.1, .1), y: d.range(-.12, .12), z: d.range(-.09, .09), rz: d.range(-.5, .5), rx: d.range(-.45, .45), ry: d.range(0, 3) });
  return kit.build();
}

/** Loops of the wire round Hank as they are drawn tight, each with the time it has had; and rings that go out from a blow. */
interface Hoop { t: number; of: number; x: number; y: number; z: number; from: number; to: number; tight: boolean; way: number; hue: THREE.Color }
const WHITE = new THREE.Color(0xffffff), CREAM = new THREE.Color(0xfff3cc), INK = new THREE.Color(0x4a3a30), WIND = new THREE.Color(0xf4f8ff), HOT = new THREE.Color(0xfff2c0), BLUE = new THREE.Color(0x9fd0ff), DUSTY = new THREE.Color(DUST), DULL = new THREE.Color(0x9b9da3), SOOTY = new THREE.Color(0x2b2c31), COAL = new THREE.Color(0x0b0c10);
const GUSTS = 16, SIGHT = .95;
/** How far it is from the middle of a sight to the outside of it, of its size; where there is a side to be got over it is so wide (m): as wide as what counts there. */
const OUTER = .5, WIDE = .72;

export class HankFx implements Part {
  private readonly marks: [AirMarks, AirMarks]; private readonly about: [THREE.Vector3, THREE.Vector3] = [new THREE.Vector3(), new THREE.Vector3()]; /** Which red each of the two is for. */ private readonly of: [Red | null, Red | null] = [null, null];
  private readonly low: LowMark; private readonly sight = new LukeBeacon(SIGHT, GREEN); private readonly signs: Signs; private readonly trail: SwingTrail; private readonly star: Star;
  /** Where the sight is, and was a step ago; what it is on; since when; and whether he has been thrown back off that. */
  private readonly sightAt = new THREE.Vector3(); private readonly sightWas = new THREE.Vector3(); private marked: Green | null = null; private lit = 0; private bounced = 0; private way = 1;
  /** The middle of Hank, as he is drawn. */
  private middle?: THREE.Object3D;
  /** How long he has hung still, and how much is to be seen of the ghost of the sight that sends him back; and how often an opening that is nearly over has blinked. */
  private still = 0; private ghost = 0; private wink = 0; private readonly bend = { x: 0, y: 0, dx: 0, dy: 0 };
  /** The sight over the way of the wire: how much of it there is, how much it means it, where it is and was, and how far the arrows have run up to it; and where one has burst, and how long ago. */
  private readonly over = { k: 0, now: 0, x: 0, was: 0, y: 0, run: 0 }; private readonly burst = { t: 9, x: 0, y: 0 };
  /** The way round, once he has been over the top: which, on how much rope, and where on it he is and was; and the wind that takes him under the arms: how long ago, which way, and how hard (1..5). */
  private readonly round = { k: 0, way: 1, rope: ROPE, angle: 0, was: 0, run: 0 }; private readonly uplift = { t: 9, way: 1, n: 1 };
  /** A dull knock on rubber, and the wind of a miss: seconds since, and where. And the crows that skim: where on the road each of them is, and was. */
  private readonly thud = { t: 9, x: 0, y: 0, side: 1 }; private readonly breath = { t: 9, x: 0, y: 0, side: 1 }; private readonly skims = Array.from({ length: CROWS }, () => ({ k: 0, x: 0, z: 0, was: 0 }));
  private readonly strokes: Strokes; private readonly sparks: Sparks; private readonly puffs: Puffs; private readonly handfuls: Bits;
  private readonly dice = new Dice(0x91c); private readonly hoops: Hoop[] = Array.from({ length: 6 }, () => ({ t: 1, of: 1, x: 0, y: 0, z: 0, from: 1, to: 1, tight: false, way: 1, hue: CREAM })); private hoop = 0;
  private time = 0; private pulse = 0; private open = 0; private gale = 0; private galeWay = 1; private readonly gust = new Float32Array(GUSTS * 5); private dt = 1 / 60; private landed = 9;

  constructor(private readonly stage: Stage) {
    const { carriage } = stage;
    this.marks = [new AirMarks(carriage), new AirMarks(carriage)]; this.low = new LowMark(carriage); this.trail = new SwingTrail(carriage); this.star = new Star(carriage); carriage.add(this.sight); this.sight.name = 'Where to put his feet'; this.signs = new Signs(carriage);
    this.strokes = new Strokes(carriage, 'Wind and sparks', 900); this.sparks = new Sparks(60, [HOT, BLUE], this.dice); this.puffs = new Puffs(40, this.dice); this.handfuls = new Bits(carriage, 'Handfuls of straw', handful(), 64, this.dice, [2.2, 6]);
  }

  reset(_fight: HankFight): void {
    const hank = this.stage.carriage.getObjectByName('hank'); this.middle = hank && SkinRig.of(hank)?.bone('spine_01');
    for (const m of this.marks) { m.clear(); m.mesh.visible = false; } this.low.clear(); this.trail.clear(); this.star.clear(); this.sparks.clear(); this.puffs.clear(); this.handfuls.clear(); this.strokes.begin().end(); for (const h of this.hoops) h.t = h.of; this.open = this.gale = this.lit = this.bounced = this.still = this.ghost = 0; this.landed = this.thud.t = this.breath.t = this.burst.t = this.uplift.t = 9; this.wink = this.over.k = this.round.k = 0; this.of[0] = this.of[1] = this.marked = null; for (const one of this.skims) one.k = 0; this.sight.visible = false; this.signs.begin(0).end(); this.dice.reset(0x91c);
    for (let i = 0; i < GUSTS; i++) this.blow(i, true);
  }

  step(dt: number, fight: HankFight, notes: readonly Note[]): void {
    this.dt = dt; this.time += dt; this.redden(dt, fight);
    this.marks[0].update(dt); this.marks[1].update(dt); this.low.update(dt); this.star.update(dt); this.sparks.update(dt); this.puffs.update(dt); this.handfuls.update(dt); for (const h of this.hoops) { h.t = Math.min(h.of, h.t + dt); if (!h.way) h.z += this.stage.pace * .45 * dt; }
    this.point(dt, fight); this.lead(dt, fight, notes);
    const r = fight.rider, me = this.stage.rider; this.trail.update(bootsX(me.x, r.angle, r.flying), r.flying ? bootsY(me.y, r.angle, true) : me.y + .1, clamp(Math.abs(r.spin) / 2.4, 0, 1), r.flying);
    // (sparks off his wheels, for as long as they are still finding out that this is a road again)
    this.landed += dt; if (this.landed < .3 && me.ground) this.sparks.burst(2, me.x + this.dice.range(-.3, .3), .06, .5, 2, 0, 2.5, 9, .35);
    for (const note of notes) this.tell(note, fight);
    // (what goes ahead of a crow that skims: it is on the road before the crow is, and says where)
    for (const [i, crow] of fight.crows.entries()) { const one = this.skims[i], on = crow.mode === 'skim' ? smooth((-crow.z - 2) / 4) : crow.mode === 'rise' ? smooth((crow.t - .3) / .4) : 0; one.was = one.k > 0 ? one.z : crow.z; one.x = crow.x; one.z = crow.z; one.k = crow.mode === 'skim' || crow.mode === 'rise' ? on : Math.max(0, one.k - dt * 9); }
    // The last act is flown in a gale: it goes the way he does, as if it was his doing.
    const blows = (fight.act === 'kite' || fight.act === 'lash' || fight.act === 'cut') && fight.view === 'kite'; this.gale += ((blows ? 1 : 0) - this.gale) * follow(2, dt); this.galeWay += (clamp(r.spin * .6, -1, 1) - this.galeWay) * follow(1.2, dt);
    if (this.gale > .02) for (let i = 0; i < GUSTS; i++) { const k = i * 5; this.gust[k] += (this.gust[k + 3] * (this.galeWay >= 0 ? 1 : -1) * (.55 + .45 * Math.abs(this.galeWay))) * dt; this.gust[k + 1] += 2.4 * dt; this.gust[k + 4] += dt; if (Math.abs(this.gust[k]) > 30 || this.gust[k + 4] > 1.5) this.blow(i, false); }
  }
  private blow(i: number, any: boolean): void { const k = i * 5, d = this.dice, g = this.gust; g[k + 3] = d.range(22, 36); g[k] = any ? d.range(-26, 26) : (this.galeWay >= 0 ? -1 : 1) * d.range(4, 28); g[k + 1] = d.range(1.5, 21); g[k + 2] = d.range(-14, 3); g[k + 4] = any ? d.range(0, 1.4) : 0; }

  private readonly burnt = new WeakMap<Red, number>();
  /** How far it has burnt. A blow may be brought forward: then the edge runs to where it is to be, and does not only turn up there; and it is home when the blow is. */
  private fuse(red: Red, dt: number): number {
    if (red.faint) return 0; const is = clamp(1 - red.left / red.of, 0, 1), was = this.burnt.get(red) ?? is, now = Math.min(is, was + Math.max((is - was) * follow(9, dt), (1 - was) * dt / Math.max(dt, red.left))); this.burnt.set(red, now); return now;
  }
  /** What is lit. Each red keeps the glass it was first drawn on: so one that is over goes out where it was, and the next is not drawn twice. */
  private redden(dt: number, fight: HankFight): void {
    const { of } = this, { reds } = fight; for (const i of [0, 1] as const) if (of[i] && !reds.includes(of[i]!)) of[i] = null;
    for (const red of reds) { if (red.shape === 'low') this.low.ask(red); else if (!of.includes(red)) { const free = of.indexOf(null); if (free >= 0) of[free] = red; } }
    for (const i of [0, 1] as const) if (of[i]) this.mark(i, of[i]!, fight, dt);
  }
  private mark(i: 0 | 1, red: Red, fight: HankFight, dt: number): void {
    // (one that is done keeps the shape it had left: it is still in there for a step, and by then Hank is about something else)
    if (red.done) return; const fuse = this.fuse(red, dt), s = red.side;
    if (red.shape === 'reap') {
      // (as he comes through it, what is behind his scythe goes out)
      const front = fight.act === 'reap' ? reaping(fight.actT / REAP.seconds) : REAP.from + 6, a = rad(REAP.to) * s, b = rad(front) * s; this.about[i].set(s * REAP.out, REAP.high, -1);
      this.marks[i].set(0, { from: Math.min(a, b), to: Math.max(a, b), near: REAP.near, far: REAP.far, fuse }); return;
    }
    const a = -rad(PAST) * s, b = rad(red.by === 'bolt' ? 178 : 100) * s; this.about[i].set(0, PIVOT_Y, -1);
    this.marks[i].set(0, { from: Math.min(a, b), to: Math.max(a, b), near: 2.6, far: FEET + 1, fuse });
  }

  /** The green: where his boots count, and as big as that is. Round the middle of Hank, wherever on him they land; over the side of the tyre that he comes to; right on the spot if that is only a place in the air. It is
   * between the two of them and never before the rider, there is nothing in it where there is somebody to be seen through it, and in the last second it blinks, faster and faster. */
  private point(dt: number, fight: HankFight): void {
    const g = fight.green, still = g?.still ?? 0; this.open = g ? g.up : 0; this.pulse += dt * (g && g.left < 98 ? 1 + 1.1 * smooth((1.6 - g.left) / 1.6) : 1); this.thud.t += dt; this.breath.t += dt; this.lit += dt; this.wink = g && g.left < 1 ? this.wink + dt * lerp(3, 10, clamp(1 - g.left, 0, 1)) : 0;
    // Who hangs still with his thumb toward it is short of it for good: he is shown the other end of his swing, until he is seen to have gone for that.
    this.ghost = clamp(this.ghost + (g && still > .8 && still >= this.still ? dt * 5 : -dt * 9), 0, 1); this.still = still; if (!g) { this.marked = null; this.bounced = 0; return; }
    const fresh = g !== this.marked; if (fresh) { this.marked = g; this.lit = this.bounced = 0; } this.sightWas.copy(this.sightAt); this.way = g.side;
    // (the one with a point to it has its own middle 1.2 m over where it is put, and the point .45 m)
    const h = fight.hank, p = this.sightAt; if (g.on === 'pumpkin') p.set(g.x, g.y - 1.2, -.5);
    // (over the crow; but the one at the very top is at the top of the picture as well, and it has the ring round it, before it: he is not there yet)
    else if (g.on === 'crow') { if (topmost(g)) p.set(g.x, g.y, .2); else p.set(g.x, g.y + .5, -.45); }
    // (over the side of the tyre that he comes to: what counts there is boots over that, and not boots in it)
    else if (g.on === 'tyre') p.set(h.x - g.side * (RIM + SHORT - WIDE), h.y - SEAT - UNDER + WIDE, h.z + .15);
    // (he sways on his wire: it goes with him)
    else if (this.middle) { this.middle.updateWorldMatrix(true, false); p.setFromMatrixPosition(this.middle.matrixWorld).add(_a.set(0, .12, .5 - this.stage.carriage.position.z)); } else p.set(h.x, h.y + .22, h.z + .5);
    if (fresh || p.distanceToSquared(this.sightWas) > 4) this.sightWas.copy(p);
  }
  /** Where he is to be, over the wire, when it gets to him: from the first that is seen of that. And the way on round, once he has been over the top. */
  private lead(dt: number, fight: HankFight, notes: readonly Note[]): void {
    const a = fight.above, o = this.over, r = fight.rider, q = this.round, said = (say: Note['say']): boolean => notes.some(n => n.say === say); this.burst.t += dt; this.uplift.t += dt; o.was = o.x; o.run += dt * lerp(.5, 1.75, o.now);
    if (a) { if (o.k <= 0) { o.was = a.x; o.now = o.run = 0; } o.x = a.x; o.y = a.y; o.k = Math.min(1, o.k + dt * 6); o.now += (a.now - o.now) * follow(13, dt); } else o.k = Math.max(0, o.k - dt * 10);
    // (it is by, and he was over it: there it bursts, at his boots. If he was not, it is only gone)
    if (said('wire-by') && !said('struck-him') && !said('clip')) { const at = feet(r.angle, r.lift); Object.assign(this.burst, { t: 0, x: at.x, y: at.y }); o.k = 0; }
    q.was = q.angle; q.angle = r.angle; q.run += dt * 1.5; q.k = clamp(q.k + (fight.round ? dt * 9 : -dt * 7), 0, 1); if (fight.round) { q.way = fight.round; q.rope = fight.line.rope ?? ROPE; }
  }

  /** As drawn: whatever there is of it. */
  private green(alpha: number): void {
    const s = this.signs.begin(this.pulse), g = this.marked, p = _a.lerpVectors(this.sightWas, this.sightAt, alpha), { bend } = this, ghost = smooth(this.ghost), ring = !!g && (g.on === 'hank' || topmost(g)), up = clamp(this.lit / .2, 0, 1), spring = 1 - Math.exp(-16 * this.lit) * Math.cos(20 * this.lit);
    // (one sign at a time: while it is the other side that is meant, there is only a third of this one, and no arrows to it)
    const k = up * (1 - .67 * ghost) * (this.wink % 1 > .55 ? .22 : 1), beacon = !!g && !ring && g.on !== 'tyre'; if (beacon) this.sight.position.copy(p); this.sight.present(this.pulse, beacon ? this.open : 0);
    if (ring) s.add('ring', p.x, p.y, p.z, ROUND * spring, 0, k);
    else if (g?.on === 'tyre') {
      // One after the other they run up the outside of it, over the side and in. Once he has been thrown back off that there is no overlooking them.
      const big = 1 + .3 * this.bounced, n = 5, x = p.x - this.way * (WIDE - SHORT), y = p.y - WIDE + UNDER;
      for (let i = 0; i < n; i++) { const u = (this.pulse * .62 + i / n) % 1, beat = Math.max(0, Math.cos((this.pulse * 1.55 - u * 1.4) * Math.PI * 2)) ** 3; overIt(u, bend); /* (and what they come to is the sight: they are not to be seen in it) */ const by = smooth((Math.hypot(bend.x - WIDE + SHORT, bend.y - WIDE + UNDER) - WIDE - .1) / .35); s.add('arrow', x + bend.x * this.way, y + bend.y, p.z, .74 * big * (.84 + .16 * beat), Math.atan2(-bend.dx * this.way, bend.dy), smooth(u / .16) * by * up * (1 - ghost), .15 + .5 * beat + .35 * this.bounced); }
      s.add('sight', p.x, p.y + .03 * Math.sin(this.pulse * 9.4), p.z + .02, WIDE / OUTER * spring, 0, k, this.bounced);
    }
    if (this.ghost > .01 && this.way) {
      // (so far round to the other side as gives him all the swing he needs)
      const side = -this.way, far = 45, at = feet(rad(far) * side); s.add('ghost', at.x, at.y, -.45, SIGHT * 1.15, 0, ghost * (.8 + .2 * Math.sin(this.pulse * 9.4)));
      for (let i = 0; i < 3; i++) { const u = (this.pulse * .8 + i / 3) % 1, a = rad(lerp(-4, far - 9, u)) * side, on = feet(a); s.add('arrow', on.x, on.y, -.45, .62, a - side * Math.PI / 2, ghost * .85 * smooth(u / .2) * smooth((1 - u) / .2), 1); }
    }
    const o = this.over; if (o.k > .01) {
      // Over the wire: up out of the road, up through the red and up to where his boots have to be. They go to both sides of him, so that he is never before them; dim and slow while it waits, and then in earnest.
      const { now } = o, x = lerp(o.was, o.x, alpha), n = 4, much = smooth(o.k);
      for (const side of [-1, 1]) for (let i = 0; i < n; i++) { const u = (o.run + i / n) % 1; s.add('arrow', x + side * lerp(1.75, 1.2, u * u), lerp(.3, o.y, u), -.44, lerp(.62, .95, now), side * .3 * u, much * lerp(.6, 1, now) * smooth(u / .12) * smooth((1 - u) / .16), .2 + .8 * now); }
      s.add('sight', x, o.y, -.43, lerp(SIGHT, WIDE / OUTER, now), 0, much * lerp(.65, 1, now), now);
    }
    const w = this.burst; if (w.t < .34) { const u = clamp((w.t - (1 - alpha) * this.dt) / .34, 0, 1); s.add('burst', w.x, w.y, -.4, 2.1, 0, 1 - smooth((u - .4) / .5), u); }
    const q = this.round; if (q.k > .01) {
      // On, round: along the way his boots go, from well before them to nearly over on the other side of it.
      const at = lerp(q.was, q.angle, alpha), n = 6; for (let i = 0; i < n; i++) { const u = (q.run + i / n) % 1, a = at + q.way * rad(lerp(40, 150, u)), on = feet(a, 0, q.rope); s.add('arrow', on.x, on.y, -.45, lerp(1.05, .8, u), a - q.way * Math.PI / 2, q.k * smooth(u / .1) * smooth((1 - u) / .35), 1); }
    }
    s.end();
  }

  private tell(n: Note, fight: HankFight): void {
    const { straw, dust, z } = this.stage, along = this.stage.pace * .85, at = z + n.z;
    if (n.say === 'tock' && fight.act !== 'capped') this.boots(n.x, n.y, n.side);
    else if (n.say === 'tock') {
      // (only a hat, but a heavy one)
      const h = fight.hank; this.star.fire(h.x, h.y + 1.4, h.z - 1.2, 4.6, .34, 1.3, SCORED); this.ring(h.x, h.y + 1.4, h.z + .6, .8, 4.4, .4);
      straw.burst(h.x, h.y + 1, z + h.z, { count: 80, speed: 10, up: 3, size: .24, life: 1.4, gravity: 7, spread: .6, along: this.stage.pace, color: STRAW, to: STRAW_OLD }); this.fling(h.x, h.y + 1, h.z + .5, 7, 0);
    } else if (n.say === 'boot') { const p = feet(fight.rider.angle, fight.rider.lift); this.star.fire(p.x, p.y, -1.2, 2.5 + n.n * .4, .24, 2.1 + n.n, SAP); }
    else if (n.say === 'struck-him') this.star.fire(n.x, n.y + .8, -1.2, 3.2, .28, .7, STRUCK);
    // (nothing has been touched, so nothing comes off him: only the air goes by)
    else if (n.say === 'near') { if (fight.act !== 'boing') Object.assign(this.breath, { t: 0, x: n.x, y: n.y, side: n.side }); }
    // (rubber: it gives a grey sort of thump, and lets go of its dust. There is nothing in that to be proud of)
    else if (n.say === 'boing') { this.bounced = 1; Object.assign(this.thud, { t: 0, x: n.x, y: n.y, side: n.side }); this.puffs.burst(9, n.x + n.side * .3, n.y, z, { speed: 6, up: .6, size: .5, life: .55, along: this.stage.pace, x: -n.side * 3, color: 0x7d7e84 }); this.puffs.burst(7, n.x + n.side * 1.4, n.y + .3, z, { speed: 4, up: 1.6, size: .5, life: .8, spread: .9, along: this.stage.pace, color: 0xa39880 }); }
    else if (n.say === 'land') {
      this.landed = 0; const x = this.stage.rider.x; for (const s of [-1, 1]) { this.puffs.burst(8, x + s * .8, .2, z + .3, { speed: 2, up: 1.1, size: .42, life: .75, spread: .3, along: along * .7, x: s * 7, color: DUST }); dust.burst(x + s * .5, .1, z, { count: 14, speed: 5, up: 3, size: .13, life: .7, gravity: 12, spread: .5, along: along * .6, x: s * 5, color: DUST, to: DUST_OLD }); }
      this.sparks.burst(16, x, .1, .3, 4, 0, 3, 6, .5); this.ring(x, .12, .3, .5, 2.8, .3, DUSTY, true);
    } else if (n.say === 'pop' || n.say === 'pop-big') { const big = n.say === 'pop-big'; straw.burst(n.x, .8, z, { count: big ? 50 : 26, speed: big ? 8 : 6, up: 4.5, size: .2, life: 1, gravity: 9, spread: 1, along: along * .7, color: STRAW, to: STRAW_OLD }); this.fling(n.x, .8, .2, big ? 6 : 3, 0); if (big) this.ring(n.x, 1.1, .3, .7, 4, .34, DUSTY, true); }
    else if (n.say === 'over') {
      // Another turn of the wire about him: it comes in from as wide as it was, and bites.
      const h = fight.hank; for (let i = 0; i < 2; i++) this.wind(h.x, h.y + .4 - i * .6, h.z, 3 - i * .5, .42, .36 + i * .06, i % 2 ? -1 : 1);
      this.sparks.burst(26, h.x, h.y + .2, h.z + .3, 9, 0, 1, 2, .45, 0); straw.burst(h.x, h.y, z + h.z, { count: 34, speed: 9, up: 2, size: .19, life: 1.2, gravity: 6, along, color: STRAW, to: STRAW_OLD }); this.fling(h.x, h.y, h.z + .3, 2, 0);
    } else if (n.say === 'throw') { const h = fight.hank; this.star.fire(h.x, h.y, h.z - 1, 5, .3, .4, SCORED, -20); this.sparks.burst(30, h.x, h.y, h.z, 12, 0, 2, 0, .5); straw.burst(h.x, h.y, z + h.z, { count: 70, speed: 12, up: 2, size: .2, life: 1.3, gravity: 6, along, color: STRAW, to: STRAW_OLD }); this.fling(h.x, h.y, h.z + .3, 6, 0); }
    else if (n.say === 'whump') { const h = fight.hank; this.ring(h.x, h.y, h.z - .4, 1, 6, .4, WIND); }
    else if (n.say === 'gust') Object.assign(this.uplift, { t: 0, way: n.side, n: n.n });
    // (his own wire, where the blade goes through it. What parts before that is the rider's, and HankKite sees to it)
    else if (n.say === 'twang') this.sparks.burst(20, 2.2, 9, -2.2, 10, 0, 1, 2, .5);
    else if (n.say === 'stair') { straw.burst(n.x, n.y, at, { count: 20, speed: 6, up: 2, size: .22, life: 1, gravity: 5, along, color: 0x3a3d4a, to: 0x1c1e26 }); }
    else if (n.say === 'clip' || n.say === 'bonk') this.star.fire(n.x, n.y + (n.say === 'clip' ? .9 : .2), n.z - (n.say === 'clip' ? -.5 : .8), n.say === 'clip' ? .95 : 1.3, .2, n.x, KNOCK);
    else if (n.say === 'thunk') { const p = this.stage.pole; this.puffs.burst(16, p.x, .9, p.z + .3, { speed: 5, up: 2.4, size: .7, life: 1.2, spread: .8, color: 0xdcbf7a }); straw.burst(p.x, 3, p.z + .3, { count: 50, speed: 6, up: 3, size: .13, life: 1.6, gravity: 5, spread: .5, color: STRAW, to: STRAW_OLD }); }
  }

  /** BOOTS INTO STRAW. The star behind them, a ring, all the straw there is, dust out of an old coat; and then the big slow handfuls, that come by the lens when it is over. */
  private boots(x: number, y: number, side: number): void {
    const { straw, z, pace } = this.stage, d = this.dice; this.star.fire(x + side * .5, y + .3, -1.5, 5.2, .36, d.range(0, 6), SCORED); this.ring(x, y, .7, 1.6, 5.8, .42);
    straw.burst(x + side * .4, y, z - .2, { count: 60, speed: 15, up: 3.5, size: .22, life: 1.15, gravity: 8, spread: .5, along: pace, x: side * 6, color: STRAW, to: STRAW_OLD });
    straw.burst(x + side * .4, y, z - .1, { count: 70, speed: 7, up: 3, size: .17, life: 1.9, gravity: 3.6, spread: .8, along: pace, x: side * 2, color: 0xf8e59a, to: STRAW_OLD });
    // (behind him: what he makes of it is not to be missed)
    this.puffs.burst(13, x + side * .7, y - .4, z - 2.4, { speed: 7, up: 1.4, size: .9, life: .7, spread: .8, along: pace + 3, x: side * 4, color: 0xecd9a4 });
    // (nor in front of him: he goes to the lens as well, and is to be seen there)
    this.fling(x + side * .3, y + .2, .2, 14, side, true);
    for (let i = 0; i < 20; i++) { const a = d.range(-1.1, 1.9), f = d.range(5, 15); this.handfuls.throw(x + side * d.range(0, .8), y + d.range(-.4, .6), -.3, side * Math.cos(a) * f, Math.sin(a) * f + 2, d.range(-8, 0), { size: d.range(.28, .6), life: d.range(.6, 1.3), gravity: 10, spin: 13, drag: 1.4 }); }
  }
  /** Handfuls: some every way, and one in two at the lens, slowly, to either side of the middle of it; or `under` it, and the rest of them away from it, when there is somebody there to look at. */
  private fling(x: number, y: number, z: number, n: number, side: number, under = false): void {
    const d = this.dice, eye = this.stage.lens, ex = eye.x, ey = eye.y, ez = Math.max(8, eye.z - this.stage.z);
    for (let i = 0; i < n; i++) {
      if (i % 2) { const s = under ? -side : i % 4 === 1 ? 1 : -1, t = d.range(1.1, 1.9), g = 1.2; this.handfuls.throw(x, y, z, (ex + s * d.range(2.4, 5) - x) / t, (ey + (under ? d.range(-6, -4) : d.range(-2, 2.4)) - y) / t + .5 * g * t, (ez - z) / t, { size: d.range(.8, 1.25), life: t + .3, gravity: g, spin: 3.2 }); }
      else this.handfuls.throw(x, y, z, side * 4 + d.range(-7, 7), d.range(2, 9), under ? d.range(-9, -2) : d.range(-1, 5), { size: d.range(.7, 1.2), life: d.range(.9, 1.5), gravity: 9, spin: 9, drag: .7 });
    }
  }
  private ring(x: number, y: number, z: number, from: number, to: number, of: number, hue = CREAM, flat = false): void { this.hoop = (this.hoop + 1) % this.hoops.length; Object.assign(this.hoops[this.hoop], { t: 0, of, x, y, z, from, to, tight: false, way: flat ? 0 : 1, hue }); }
  private wind(x: number, y: number, z: number, from: number, to: number, of: number, way: number): void { this.hoop = (this.hoop + 1) % this.hoops.length; Object.assign(this.hoops[this.hoop], { t: 0, of, x, y, z, from, to, tight: true, way, hue: HOT }); }

  present(alpha: number): void {
    const back = (1 - alpha) * this.dt; this.marks.forEach((m, i) => m.present(this.about[i].x, this.about[i].y, this.about[i].z)); this.trail.present(.1, alpha); this.star.present(back); this.green(alpha); this.handfuls.present(back);
    const s = this.strokes.begin(); this.puffs.draw(s, back, this.stage.drawnZ); this.sparks.draw(s, back);
    for (const h of this.hoops) {
      if (h.t >= h.of) continue; const u = clamp((h.t - back) / h.of, 0, 1);
      if (h.tight) {
        // (seen from a little over it, so that it goes round behind him and in front)
        const r = lerp(h.from, h.to, u * u * (1.6 - .6 * u)), k = 1, spin = u * 7 * h.way, n = 30;
        for (const pass of [0, 1]) { if (pass) s.ink(WHITE, 1, 1, 0); else s.ink(HOT, .5, .14, 1); for (let i = 0; i <= n; i++) { const a = spin + i / n * 6.6 * h.way, x = h.x + Math.cos(a) * r, y = h.y + Math.sin(a) * r * .16 + (hash(i + Math.floor(h.t * 40) * 31) - .5) * .16, z = h.z + Math.sin(a) * r * .9, w = (pass ? .035 : .24) * (.15 + .85 * i / n); if (i) s.to(x, y, z, w, k); else s.from(x, y, z, w, k); } }
        continue;
      }
      const r = lerp(h.from, h.to, 1 - (1 - u) ** 3), w = .24 * (1 - u) ** 1.4 * smooth(.25 + u * 6) + .012, k = 1 - u ** 3, n = 36;
      for (const pass of [0, 1]) { s.ink(pass ? h.hue : INK, pass ? 1 : .55); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, x = h.x + Math.cos(a) * r, y = h.y + (h.way ? Math.sin(a) * r : 0), z = h.z + (h.way ? 0 : Math.sin(a) * r * .8), wide = pass ? w : w + .05; if (i) s.to(x, y, z, wide, k); else s.from(x, y, z, wide, k); } }
    }
    if (this.thud.t < .22) this.thump(s, clamp((this.thud.t - back) / .22, 0, 1)); if (this.breath.t < .5) this.breeze(s, clamp((this.breath.t - back) / .5, 0, 1)); this.ahead(s, alpha); if (this.uplift.t < .7) this.updraught(s, clamp((this.uplift.t - back) / .7, 0, 1), alpha);
    if (this.gale > .02) {
      s.ink(WIND, .62 * this.gale); const way = this.galeWay >= 0 ? 1 : -1;
      for (let i = 0; i < GUSTS; i++) { const k = i * 5, x = this.gust[k], y = this.gust[k + 1], z = this.gust[k + 2], age = this.gust[k + 4], f = clamp(age * 5, 0, 1) * clamp((1.5 - age) * 3, 0, 1), long = this.gust[k + 3] * .19; for (let j = 0; j < 7; j++) { const u = j / 6, px = x - way * long * (1 - u), py = y - .1 * long * (1 - u) + .22 * Math.sin(px * .7 + i), w = .075 * Math.sin(Math.PI * (.05 + .9 * u ** 1.6)); if (j) s.to(px, py, z, w, f); else s.from(px, py, z, w, f); } }
    }
    s.end();
  }
  /** Boots on rubber: one fat grey cloud that is squeezed out between the two, and is nothing much. (The dust comes out of that.) */
  private thump(s: Strokes, u: number): void {
    const { x, y, side } = this.thud, out = 1 - (1 - u) ** 3, fat = Math.sin(Math.PI * (.3 + .7 * u ** 1.6)); for (const pass of [0, 1]) { s.ink(pass ? DULL : SOOTY, 1); for (let i = 0; i < 8; i++) { const a = i / 7 * Math.PI * 2 + .4, far = i < 7 ? lerp(.35, .75, out) * fat : 0, r = (i < 7 ? .3 + .14 * hash(i * 3.7) : .62) * fat; s.dot(x + side * .1 + Math.cos(a) * far * .7, y + Math.sin(a) * far, .5, r + (pass ? 0 : .05)); } }
  }
  /** And a miss: three breaths of air that go on past him the way the boots were going. */
  private breeze(s: Strokes, u: number): void {
    const { x, y, side } = this.breath; s.ink(WIND, .72, .6); for (let i = 0; i < 3; i++) { const v = clamp((u - i * .1) / .8, 0, 1); if (v <= 0 || v >= 1) continue; const head = lerp(-2.6, 3.4, 1 - (1 - v) ** 1.7), long = 2.6 - i * .4; for (let j = 0; j < 9; j++) { const q = j / 8, a = head - long * (1 - q), px = x + side * a, py = y - .7 + i * .62 + .16 * (a + 1) * (a + 1) * .5, w = .055 * Math.sin(Math.PI * (.04 + .92 * q ** 1.4)), k = 1 - v ** 3; if (j) s.to(px, py, .3, w, k); else s.from(px, py, .3, w, k); } }
  }
  /** The wind takes him under the arms: broad streaks that come up behind him along the way he goes and on past him, more of them and broader every time. */
  private updraught(s: Strokes, u: number, alpha: number): void {
    const { way, n } = this.uplift, q = this.round, at = lerp(q.was, q.angle, alpha), much = 2 + n;
    for (const pass of [0, 1]) { s.ink(WIND, pass ? .8 : .5, pass ? .6 : .34, pass ? 0 : 1); for (let i = 0; i < much; i++) {
      const v = clamp((u - .22 * hash(i * 5.3)) / .78, 0, 1); if (v <= 0 || v >= 1) continue; const r = FEET + lerp(-3.4, 1.5, (i + .5) / much) + .5 * hash(i * 9.7), head = at + way * lerp(-1.2, .6, 1 - (1 - v) ** 1.8), long = .62 + .09 * n + .25 * hash(i * 3.1), w = (.1 + .035 * n) * (.7 + .6 * hash(i * 7.9)) * (pass ? .55 : 2.6), k = Math.sin(Math.PI * v) ** .6;
      for (let j = 0; j <= 12; j++) { const e = j / 12, a = head - way * long * (1 - e), x = Math.sin(a) * r, y = PIVOT_Y - Math.cos(a) * r, wide = w * Math.sin(Math.PI * (.03 + .94 * e ** 1.5)); if (j) s.to(x, y, -.6, wide, k * e); else s.from(x, y, -.6, wide, 0); }
    } }
  }
  /** What goes before a crow: arrowheads as black as it is, flat on the road, that run on ahead of it to where the rider is. (With a pale rim, or they would be its shadow.) */
  private ahead(s: Strokes, alpha: number): void {
    const eye = Math.max(8, this.stage.lens.z - this.stage.z); for (const one of this.skims) {
      if (one.k <= .01) continue; const z = lerp(one.was, one.z, alpha), long = clamp(-z, 2, 17), n = 3;
      for (let i = 0; i < n; i++) {
        // (seen so flat and from so far off they have to be long, to be seen as what they are)
        const u = (this.time * 1.3 + i / n) % 1, tip = z + 1.6 + long * u, off = eye - tip, far = smooth((off - 9) / 26), k = one.k * smooth(u / .12) * smooth((1 - u) / .22), w = lerp(.6, .92, far), l = lerp(1.7, 4.4, far), rim = lerp(.07, .12, far), deep = rim * clamp(off / 6, 1.2, 6);
        s.ink(PALE, k, k).dart(one.x, .05, tip + deep * 1.4, w + rim * 2.2, l + deep * 2); s.ink(COAL, k, k).dart(one.x, .06, tip, w, l);
      }
    }
  }
  dispose(): void { this.sight.dispose(); }
}

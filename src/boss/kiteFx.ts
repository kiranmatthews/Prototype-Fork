import * as THREE from 'three';
import { clamp, Dice, lerp } from './gorgonKit';

// WHAT IS DRAWN IN THE AIR HE SWINGS THROUGH. One colour is one instruction, all through the fight: red is where not to be,
// and green (lukeBeacon) is where to put his feet. Nothing else out here is either.
//
// The marks lie in the plane of his swing, round the point he hangs from, and are given as he moves: in angle from hanging
// straight down, + to the right, and in metres from that point. What is marked is what is struck.

export const RED = 0xe8213a, GREEN = 0x37e06a;
/** (Shader.) How high the lower edge of a mark is, so far across: a hand over the road, over the ears of the wheat, and up the bank between the two. One line, without a step in it. */
export const FLOOR = 'float floorAt(float x){ return mix(.04, .92, smoothstep(6.7, 7.9, abs(x))); }';
/** Where his boots are, across and up: he turns about his own middle, and `x`, `y` is where he is. */
export const bootsX = (x: number, angle: number, flying: boolean): number => flying ? x + 1.25 * Math.sin(angle) : x;
export const bootsY = (y: number, angle: number, flying: boolean): number => flying ? y + 1.3 - 1.25 * Math.cos(angle) : y;

/** A piece of the air round the point he hangs from. Angles in radians, from hanging straight down, + to the right. */
export interface AirMark {
  from: number; to: number; near: number; far: number;
  /** 0 as it is first shown, 1 as the blow lands. It fills from its outer end inward. */
  fuse: number;
}

const _c = new THREE.Color();

/** The air that is about to be struck. Two pieces of it at the most, each asked for at every step for as long as it is to be lit.
 *
 * It is red glass: it holds back what is behind it as well as adding to it, or it would be orange over wheat and pink over sky. How soon is
 * told twice over: a burning edge goes from its outer end in to the middle, and it is there when the blow is; and it beats, quicker and quicker. */
export class AirMarks {
  readonly mesh: THREE.Mesh;
  private readonly sector = [new THREE.Vector4(), new THREE.Vector4()];
  private readonly state = new THREE.Vector4(); // (fuse and light of the one, fuse and light of the other)
  private readonly beat = new THREE.Vector2(); private readonly at = new THREE.Vector2();
  private readonly asked = [false, false];
  private readonly u = { uSector: { value: this.sector }, uState: { value: this.state }, uBeat: { value: this.beat }, uAt: { value: this.at }, uTime: { value: 0 }, uHalf: { value: 20 }, uRed: { value: new THREE.Color(RED) } };

  constructor(parent: THREE.Object3D) {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, fog: false, toneMapped: false, uniforms: this.u,
      vertexShader: 'uniform float uHalf; varying vec2 vAt; void main(){ vAt = position.xy * uHalf; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy * uHalf, 0., 1.); }',
      fragmentShader: /* glsl */`uniform vec4 uSector[2], uState; uniform vec2 uBeat, uAt; uniform float uTime; uniform vec3 uRed; varying vec2 vAt;
        ${FLOOR}
        float edge(float d, float w){ return 1. - smoothstep(0., w, abs(d)); }
        // (how much of its own red, how much is held back of what is behind it, and how white it burns)
        vec3 lit(vec4 s, float fuse, float light, float beat, float a, float r, float over){
          float wide = max(.7, r), inA = min(a - s.x, s.y - a) * wide, inR = min(r - s.z, s.w - r), in_ = min(min(inA, inR), over);
          float body = smoothstep(-.05, .10, in_); if (light <= 0. || in_ < -.6) return vec3(0.);
          // From the end that is furthest from hanging, in toward the middle, as its time runs out.
          float from = abs(s.x) > abs(s.y) ? a - s.x : s.y - a, all = s.y - s.x, burnt = fuse * all, full = smoothstep(burnt + .01, burnt - .03, from), front = (from - burnt) * r;
          float flame = step(.004, fuse) * step(fuse, .995) * (edge(front, .11) + .55 * smoothstep(-2.6, 0., front) * step(front, 0.));
          float bars = smoothstep(.46, .54, abs(fract((r + a * 2.2) * .42 - uTime * 1.5) - .5) * 2.), pulse = .5 + .5 * sin(beat), late = smoothstep(.62, 1., fuse);
          float rim = edge(in_ - .11, .15), halo = edge(in_ - .11, .8);
          // (it has to be seen through, with somebody in it: it is by its rim that it is known)
          float glass = .10 + full * (.26 + .10 * bars) + late * .18 * pulse;
          return vec3(body * (glass + .30 * halo + .5 * rim + flame * .5), body * (glass * 1.28 + .24 * halo + .75 * rim + flame * .45), rim * (.42 + .3 * late * pulse) + flame * .62) * light; }
        void main(){ float r = length(vAt), a = atan(vAt.x, -vAt.y), over = vAt.y + uAt.y - floorAt(vAt.x + uAt.x);
          vec3 q = max(lit(uSector[0], uState.x, uState.y, uBeat.x, a, r, over), lit(uSector[1], uState.z, uState.w, uBeat.y, a, r, over)); if (q.x < .004) discard;
          gl_FragColor = vec4(mix(uRed, vec3(1., .87, .82), clamp(q.z, 0., .82)), 1.);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * min(q.x, .94), min(q.y, .94));
        }` }));
    this.mesh.name = 'Air about to be struck'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.userData.noShadow = true; parent.add(this.mesh);
  }

  /** For this step. `i`: the one or the other. */
  set(i: 0 | 1, m: AirMark): void {
    this.sector[i].set(m.from, m.to, m.near, m.far); this.asked[i] = true;
    if (i) { this.state.z = m.fuse; this.state.w = 1; } else { this.state.x = m.fuse; this.state.y = 1; }
  }
  clear(): void { this.state.set(0, 0, 0, 0); this.beat.set(0, 0); this.asked[0] = this.asked[1] = false; }

  update(dt: number): void {
    this.u.uTime.value = (this.u.uTime.value + dt) % 600;
    this.beat.x += dt * lerp(6, 40, this.state.x ** 2); this.beat.y += dt * lerp(6, 40, this.state.z ** 2);
    if (!this.asked[0]) this.state.y = Math.max(0, this.state.y - dt * 7);
    if (!this.asked[1]) this.state.w = Math.max(0, this.state.w - dt * 7);
    this.asked[0] = this.asked[1] = false;
  }
  /** Round the point he hangs from, a little way beyond him. */
  present(x: number, y: number, z: number): void {
    this.mesh.position.set(x, y, z); this.at.set(x, y); this.mesh.visible = this.state.y > 0 || this.state.w > 0;
    this.u.uHalf.value = Math.max(this.sector[0].w, this.sector[1].w) + 1;
  }
}

export interface SprayBurst {
  count: number;
  /** How hard it is thrown (m/s), how much of that upward besides, and how far apart it starts (m). */
  speed: number; up?: number; spread?: number;
  size?: number; life?: number; gravity?: number;
  /** Speed it carries along the course (m/s toward -z), or it is left behind at once. */
  along?: number;
  /** Which way it is thrown, besides everywhere (m/s). */
  x?: number; z?: number;
  color?: number; to?: number;
}

const DROPS = 520;
/** Straw in the air, or dust, or seed: beads that are drawn out the way they fly. They are lit as paper is, and show against the wheat as well as against the sky. */
export class Spray {
  private readonly mesh: THREE.InstancedMesh;
  private readonly p = new Float32Array(DROPS * 3); private readonly v = new Float32Array(DROPS * 3); private readonly was = new Float32Array(DROPS * 3);
  private readonly life = new Float32Array(DROPS); private readonly span = new Float32Array(DROPS); private readonly size = new Float32Array(DROPS); private readonly fall = new Float32Array(DROPS);
  private readonly from: THREE.Color[] = []; private readonly to: THREE.Color[] = [];
  private next = 0; private live = 0;
  private readonly dice = new Dice(0x5ea);
  /** The pace of the lens down the course: what hangs in the air is drawn out by it. */
  viewer = 0;
  private readonly m = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly s = new THREE.Vector3(); private readonly at = new THREE.Vector3(); private readonly d = new THREE.Vector3();

  constructor(parent: THREE.Object3D, name: string) {
    this.mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.5, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), DROPS);
    this.mesh.name = name; this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.userData.noShadow = true;
    for (let i = 0; i < DROPS; i++) { this.from.push(new THREE.Color()); this.to.push(new THREE.Color()); this.mesh.setColorAt(i, _c.set(0xffffff)); }
    this.mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage); this.clear(); parent.add(this.mesh);
  }

  burst(x: number, y: number, z: number, o: SprayBurst): void {
    const { count, speed, up = 3, spread = .3, size = .16, life = .7, gravity = 18, along = 0, color = 0xf2d668, to = 0xb98f3a } = o, dice = this.dice;
    for (let n = 0; n < count; n++) {
      const i = this.next, k = i * 3; this.next = (i + 1) % DROPS;
      const turn = dice.range(0, Math.PI * 2), tilt = dice.range(-.35, 1), flat = Math.sqrt(1 - tilt * tilt), hard = speed * dice.range(.35, 1);
      this.p[k] = this.was[k] = x + dice.range(-spread, spread); this.p[k + 1] = this.was[k + 1] = y + dice.range(0, spread * .5); this.p[k + 2] = this.was[k + 2] = z + dice.range(-spread, spread);
      this.v[k] = Math.cos(turn) * flat * hard + (o.x ?? 0); this.v[k + 1] = tilt * hard + up * dice.range(.6, 1); this.v[k + 2] = Math.sin(turn) * flat * hard - along + (o.z ?? 0);
      this.life[i] = this.span[i] = life * dice.range(.6, 1); this.size[i] = size * dice.range(.6, 1.3); this.fall[i] = gravity; this.from[i].set(color); this.to[i].set(to);
    }
    this.live = DROPS;
  }

  update(dt: number): void {
    if (!this.live) return;
    let live = 0; this.was.set(this.p);
    for (let i = 0; i < DROPS; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt; live++;
      const k = i * 3; this.v[k + 1] -= this.fall[i] * dt; this.p[k] += this.v[k] * dt; this.p[k + 1] += this.v[k + 1] * dt; this.p[k + 2] += this.v[k + 2] * dt;
      if (this.p[k + 1] < 0) this.life[i] = 0;
    }
    this.live = live;
  }
  clear(): void { this.life.fill(0); this.live = 0; this.m.makeScale(0, 0, 0); for (let i = 0; i < DROPS; i++) this.mesh.setMatrixAt(i, this.m); this.mesh.instanceMatrix.needsUpdate = true; this.drawn = false; }
  private drawn = false;

  present(alpha: number): void {
    if (!this.live && !this.drawn) return;
    for (let i = 0; i < DROPS; i++) {
      const k = i * 3, left = this.life[i] / Math.max(1e-3, this.span[i]);
      if (this.life[i] <= 0) { this.m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, this.m); continue; }
      this.at.set(lerp(this.was[k], this.p[k], alpha), lerp(this.was[k + 1], this.p[k + 1], alpha), lerp(this.was[k + 2], this.p[k + 2], alpha));
      this.d.set(this.v[k], this.v[k + 1], this.v[k + 2] + this.viewer * .5); const fast = this.d.length(); this.d.divideScalar(Math.max(1e-3, fast));
      const size = this.size[i] * clamp(left * 2.6, 0, 1); this.q.setFromUnitVectors(UP, this.d); this.s.set(size, size * (1 + fast * .085), size);
      this.mesh.setMatrixAt(i, this.m.compose(this.at, this.q, this.s)); this.mesh.setColorAt(i, _c.copy(this.to[i]).lerp(this.from[i], clamp(left * 1.4, 0, 1)));
    }
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true; this.drawn = this.live > 0;
  }
}
const UP = new THREE.Vector3(0, 1, 0);

const TRAIL = 30;
/** The line his boots draw through a swing, in the plane he swings in: it goes along with him, so what is seen is the swing and not the course.
 * White at a lazy one; the harder he swings the more of it there is. */
export class SwingTrail {
  private readonly mesh: THREE.Mesh; private readonly at: THREE.BufferAttribute;
  private readonly xs = new Float32Array(TRAIL); private readonly ys = new Float32Array(TRAIL); private n = 0; private hot = 0;
  constructor(parent: THREE.Object3D) {
    const g = new THREE.BufferGeometry(), index: number[] = [], along = new Float32Array(TRAIL * 2), side = new Float32Array(TRAIL * 2);
    for (let i = 0; i < TRAIL; i++) { along[i * 2] = along[i * 2 + 1] = i / (TRAIL - 1); side[i * 2] = -1; side[i * 2 + 1] = 1; if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); }
    this.at = new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3).setUsage(THREE.DynamicDrawUsage) as THREE.BufferAttribute;
    g.setIndex(index); g.setAttribute('position', this.at); g.setAttribute('along', new THREE.BufferAttribute(along, 1)); g.setAttribute('side', new THREE.BufferAttribute(side, 1));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, toneMapped: false, uniforms: { uHot: { value: 0 } },
      vertexShader: 'attribute float along, side; varying vec2 vAt; void main(){ vAt = vec2(along, side); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float uHot; varying vec2 vAt; void main(){ float e = abs(vAt.y), a = (1. - vAt.x) * (1. - vAt.x) * (1. - smoothstep(.35, 1., e)) * uHot;
        gl_FragColor = vec4(vec3(1.), a * .8); }` }));
    this.mesh.name = 'Swing trail'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.userData.noShadow = true; parent.add(this.mesh);
  }
  clear(): void { this.n = 0; this.hot = 0; }
  /** His boots, in the plane of the swing, once a step; `hot` 0..1. */
  update(x: number, y: number, hot: number, on: boolean): void {
    if (!on) { this.hot = Math.max(0, this.hot - .08); if (this.hot <= 0) { this.n = 0; return; } } else this.hot += (hot - this.hot) * .15;
    for (let i = Math.min(this.n, TRAIL - 1); i > 0; i--) { this.xs[i] = this.xs[i - 1]; this.ys[i] = this.ys[i - 1]; }
    this.xs[0] = x; this.ys[0] = y; this.n = Math.min(TRAIL, this.n + 1);
  }
  /** Between two steps every point of it is on its way from the one before it to the next: so its end stays on his boots, however often it is drawn. */
  present(z: number, alpha: number): void {
    this.mesh.visible = this.n > 2 && this.hot > .02; if (!this.mesh.visible) return;
    const a = this.at.array as Float32Array, last = this.n - 1;
    for (let i = 0; i < TRAIL; i++) {
      const k = Math.min(i, last), j = Math.min(k + 1, last), h = Math.max(k - 1, 0); let nx = this.ys[h] - this.ys[j], ny = this.xs[j] - this.xs[h]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      const w = .34 * (1 - i / TRAIL) + .04, o = i * 6, x = lerp(this.xs[j], this.xs[k], alpha), y = lerp(this.ys[j], this.ys[k], alpha);
      a[o] = x - nx * w; a[o + 1] = y - ny * w; a[o + 2] = z; a[o + 3] = x + nx * w; a[o + 4] = y + ny * w; a[o + 5] = z;
    }
    this.at.needsUpdate = true; (this.mesh.material as THREE.ShaderMaterial).uniforms.uHot.value = this.hot;
  }
}

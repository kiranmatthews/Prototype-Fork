import * as THREE from 'three';
import { Rail } from '../rails';
import { clamp, follow, glowTexture, Kit, lerp, smooth, steady, Dice } from './gorgonKit';
import { LookingGlass } from './gorgonGlass';
import { LANE_GAP } from './gorgonLanes';
import type { GorgonRig } from './gorgonRig';
import { humpOf, livingMaterial, Snake, type SnakeKit } from './gorgonSnake';

// WHAT SHE WAS BEFORE THE STAGE: the same woman eleven times the size, out of the sea behind him, a serpent from
// the waist down. He never sees her straight, only in her own mirror, until the one moment she sees herself. Her
// tail is long enough to come over his head and land in front of him; what the mirror says is coming, comes.

/** How many times life size she comes up. */
export const GIANT = 2.75;
const _a = new THREE.Vector3(), _b = new THREE.Vector3();

/** A cubic through four points (x, y, and metres forward), `out` at t. */
function bezier(p: readonly (readonly [number, number, number])[], t: number, out: THREE.Vector3): THREE.Vector3 {
  const q = 1 - t, a = q * q * q, b = 3 * q * q * t, c = 3 * q * t * t, d = t * t * t;
  return out.set(p[0][0] * a + p[1][0] * b + p[2][0] * c + p[3][0] * d, p[0][1] * a + p[1][1] * b + p[2][1] * c + p[3][1] * d, p[0][2] * a + p[1][2] * b + p[2][2] * c + p[3][2] * d);
}

export class Giant {
  /** Her frame in the level: x about the line, y, and how far along it, looking up the line after him. */
  readonly frame = new THREE.Group();
  readonly at = new THREE.Vector3(); private readonly was = new THREE.Vector3();
  /** How far behind him she keeps (m), and how far she is out of the water, 0..1. */
  back = 15; risen = 0; private wantRisen = 0;
  /** Leaning out over him, 0..1. */
  lean = 0; wantLean = 0;
  /** Stone, and coming down: how far over (radians), about where she stands in the water. */
  topple = 0; private toppleWas = 0; private rooted: number | null = null;
  /** 1 while she is in the mirror, 0 while she is in the world. */
  readonly mirrored = { value: 0 };
  private readonly glows: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[];
  /** The light behind her eyes. */
  power = 0;

  constructor(private readonly rig: GorgonRig, private readonly glass: LookingGlass, private readonly parent: THREE.Object3D) {
    this.frame.name = 'The gorgon herself'; this.frame.rotation.y = Math.PI; this.frame.scale.setScalar(GIANT);
    for (const skin of rig.skins) glass.seen(skin, this.mirrored);
    this.glows = [0, 1].map(() => glass.glow(1, 0xff2f7e));
  }

  /** Into the mirror: seen there and nowhere else. */
  reflect(): void { this.glass.hold(this.frame); this.mirrored.value = 1; }
  /** Out here, behind him, in the flesh. */
  appear(): void { this.parent.add(this.frame); LookingGlass.release(this.frame); this.mirrored.value = 0; }
  leave(): void { this.frame.removeFromParent(); this.mirrored.value = 0; this.power = 0; }

  begin(x: number, riderS: number, up: number): void {
    this.risen = this.wantRisen = up; this.lean = this.wantLean = 0; this.back = 15; this.topple = this.toppleWas = 0; this.rooted = null; this.at.set(x, this.height, riderS - this.back); this.was.copy(this.at); this.reflect();
  }
  rise(): void { this.wantRisen = 1; }
  /** Going nowhere any more, but over. */
  root(s = this.at.z): void { this.rooted = s; this.at.z = this.was.z = s; }
  /** Where along the line the middle of her head comes down. */
  get headS(): number { return this.at.z + Math.sin(this.topple) * 9.1 * GIANT; }
  private get height(): number { return lerp(-46, -12.2, this.risen); }

  step(dt: number, riderX: number, riderS: number, clock: number): void {
    this.was.copy(this.at); this.toppleWas = this.topple; if (this.rooted !== null) return;
    this.risen += (this.wantRisen - this.risen) * follow(1.9, dt); this.lean += (this.wantLean - this.lean) * follow(4, dt);
    this.at.x += (riderX * .35 + Math.sin(clock * .7) * 1.1 - this.at.x) * follow(2.4, dt);
    this.at.y = this.height + Math.sin(clock * 1.25) * .5; this.at.z = riderS - this.back + this.lean * 5;
  }

  /** Her space to the level's: `alpha` between the last two steps. */
  place(origin: number, alpha: number): void {
    _a.lerpVectors(this.was, this.at, alpha); this.frame.position.set(origin + _a.x, _a.y, -_a.z); this.frame.rotation.set(-lerp(this.toppleWas, this.topple, alpha), Math.PI, 0);
  }
  /** Where a point of hers is in the level, as of the last step. */
  toLevel(origin: number, local: THREE.Vector3): THREE.Vector3 { return local.set(origin + this.at.x - local.x * GIANT, this.at.y + local.y * GIANT, -this.at.z - local.z * GIANT); }
  /** ...and a point of the level in her space: where to look, where to reach. */
  toHers(x: number, y: number, s: number, out: THREE.Vector3): THREE.Vector3 { return out.set(-(x - this.at.x) / GIANT, (y - this.at.y) / GIANT, (s - this.at.z) / GIANT); }

  present(origin: number, alpha: number, clock: number): void {
    this.place(origin, alpha);
    this.glows.forEach((glow, i) => {
      glow.visible = this.power > .01 && this.mirrored.value > .5; if (!glow.visible) return;
      this.rig.eyeIn(i ? 1 : -1, glow.position, alpha).multiplyScalar(GIANT); glow.position.set(this.frame.position.x - glow.position.x, this.frame.position.y + glow.position.y, this.frame.position.z - glow.position.z);
      glow.scale.setScalar(7 + this.power * 17); glow.material.uniforms.uPower.value = this.power; glow.material.uniforms.uTime.value = clock + i;
    });
  }
}

// ------------------------------------------------------------- her tail --

const NODES = 46, RINGS = 104;
export type TailPose = 'rest' | 'cock' | 'slam' | 'cross' | 'bridge' | 'gone';
/** The bridge she makes of herself: how long it is, and what it does on the way. */
export const BRIDGE = 74;
export const LAUNCH = 9;
const BENDS = [19, 55] as const, WHIP = 9.5;

export class Tail {
  readonly snake: Snake;
  /** The line down its back, when it is lying where he can ride it. */
  readonly rail: Rail;
  pose: TailPose = 'gone';
  /** The side of the line it comes from. */
  side = 1;
  /** Seconds in this pose. */
  t = 0;
  /** Where it lands: the lane's x, and from where to where along the line. */
  x = 0; s0 = 0; s1 = 0;
  /** How high the sides stand where it is to cross: it hangs from the lip of one to the lip of the other. */
  slung = 0;
  readonly whips: { s: number; v: number; live: boolean; t: number; heat: number }[] = [];
  /** How red it is where it lies across the line, to be hopped, 0..1. */
  heat = 0;
  private span = 1; private lag = 0;
  private readonly from: THREE.Vector3[] = Array.from({ length: NODES }, () => new THREE.Vector3());
  private readonly twin: THREE.Mesh;

  constructor(kit: SnakeKit, parent: THREE.Object3D, glass: LookingGlass) {
    this.snake = new Snake(kit, { name: 'Her tail', radius: 1.05, nodes: NODES, rings: RINGS, taper: { from: .42, to: .2 } }); this.snake.headless = true; this.snake.shown = false; parent.add(this.snake.group);
    this.twin = new THREE.Mesh(this.snake.hide.geometry, glass.seen(livingMaterial(true, kit.skin.map))); this.twin.frustumCulled = false; this.twin.name = 'Her tail (in the mirror)'; glass.hold(this.twin);
    this.rail = new Rail(Array.from({ length: 48 }, (_, i) => new THREE.Vector3(0, -900, -i)), false);
    this.rail.grindable = this.rail.walkable = false; this.rail.object.name = 'Her tail'; this.rail.slopeGravity = .12; this.rail.drive = 15; this.rail.drivePull = 9; steady(this.rail, .22);
    this.rail.hopsTo = () => [this.rail];
  }

  /** Make for a pose, there in `span` seconds, the tip `lag` seconds behind the root. */
  go(pose: TailPose, span: number, lag = 0): void {
    this.pose = pose; this.t = 0; this.span = Math.max(1e-3, span); this.lag = lag;
    for (let i = 0; i < NODES; i++) this.from[i].copy(this.snake.nodes[i]).setZ(this.snake.nodes[i].z + this.base);
  }
  private base = 0;

  begin(origin: number, giant: Giant, clock: number): void {
    this.snake.mend(); this.snake.shown = this.snake.headless = true; this.whips.length = 0; this.rail.grindable = false; this.pose = 'rest'; this.t = 9; this.span = 1; this.lag = 0; this.base = giant.at.z; this.side = 1;
    for (let i = 0; i < NODES; i++) { this.target(i, giant, clock, _a); this.snake.nodes[i].set(origin + _a.x, _a.y, -giant.at.z - _a.z); }
    this.snake.snap();
  }
  hide(): void { this.pose = 'gone'; this.snake.shown = this.snake.group.visible = false; this.rail.grindable = false; this.whips.length = 0; }

  /** The bridge's line at q (0..1) of its length: x about the line, y. Straight, where a hump comes to him; out to one
   * side and the other, up and down; straight again; and a lip. */
  private bend(q: number, out: { x: number; y: number }): void {
    const m = q * BRIDGE, up = BRIDGE - m, u = clamp((m - BENDS[0]) / (BENDS[1] - BENDS[0]), 0, 1);
    out.x = this.side * 2.9 * Math.sin(u * Math.PI * 2) * smooth(u / .3) * smooth((1 - u) / .3);
    out.y = .62 + 1.7 * smooth(u / .4) - 1.0 * smooth((u - .5) / .4) + (up < LAUNCH ? 2.4 * (1 - up / LAUNCH) ** 2 : 0);
  }

  /** Where a node is to be, `out` as (x about the line, y, metres ahead of her). */
  private target(i: number, giant: Giant, clock: number, out: THREE.Vector3): void {
    const u = i / (NODES - 1), k = this.side, g = giant.at.z, down = -20 - (1 - giant.risen) * 30, sway = Math.sin(clock * 1.6 + u * 3.4) * 1.5 * u;
    if (this.pose === 'rest' || this.pose === 'gone') { bezier([[k * 3, down, -3], [k * 15, down + 12, -7], [k * 14, 15, -6], [k * 7.5, 18 + Math.sin(clock * 1.1) * 1.4, 3]], u, out); out.x += sway + giant.at.x; out.y += Math.cos(clock * 1.3 + u * 4) * u; return; }
    if (this.pose === 'cock') { bezier([[k * 3, down, -3], [k * 13, 0, -9], [k * 11, 30, -8], [this.x * .7 + k * 2, 24, -1]], u, out); out.x += sway * .4; return; }
    const a = this.s0 - g, b = this.s1 - g;
    if (this.pose === 'slam') {
      if (u < .56) bezier([[k * 9, -16, -2], [k * 10, 15, 3], [this.x + k * 2, 15, a - 9], [this.x, .85, a]], u / .56, out);
      else out.set(this.x, .8 - (u - .56) * .5, lerp(a, b, (u - .56) / .44));
    } else if (this.pose === 'cross') {
      const up = this.slung;
      if (u < .55) bezier([[k * 9, -16, -2], [k * 13, -5, a * .45], [k * 11.5, 1.2 + up * 1.4, a - 3], [k * 7.4, .72 + up, a]], u / .55, out);
      else { const x = lerp(7.4, -6.6, (u - .55) / .45); out.set(k * x, .72 - (u - .55) * .3 + up * smooth((Math.abs(x) - 3.9) / 3), a + Math.sin((u - .55) * 7) * .35); }
    } else {
      // Down off the side and round in under the line, and then away over the sea.
      const lead = .16;
      if (u < lead) bezier([[k * 9, -18, a - 26], [k * 8, -7, a - 12], [0, -1.6, a - 9], [0, .1, a]], u / lead, out);
      else { const q = (u - lead) / (1 - lead); this.bend(q, _bend); out.set(_bend.x, _bend.y - .55, a + q * BRIDGE); }
    }
  }

  step(dt: number, origin: number, giant: Giant, clock: number, riderS: number): void {
    if (this.pose === 'gone') return;
    this.t += dt; this.base = giant.at.z; const { snake } = this; snake.remember();
    for (let i = 0; i < NODES; i++) {
      const u = i / (NODES - 1), node = snake.nodes[i]; this.target(i, giant, clock, _a);
      const k = smooth((this.t - this.lag * u) / this.span);
      // (`from` is kept about her, who is moving, as the target is)
      _b.copy(this.from[i]); node.set(lerp(_b.x, origin + _a.x, k), lerp(_b.y, _a.y, k), lerp(_b.z, -_a.z, k) - giant.at.z);
    }
    const lies = this.pose === 'bridge' && this.t > this.span;
    if (lies) this.layRail(origin); else this.rail.grindable = false;
    snake.glow += ((this.pose === 'bridge' ? 1 : 0) - snake.glow) * follow(8, dt);
    this.stepWhips(dt, riderS);
  }

  private layRail(origin: number): void {
    const { points } = this.rail, n = points.length;
    for (let i = 0; i < n; i++) { const q = i / (n - 1); this.bend(q, _bend); points[i].set(origin + _bend.x, _bend.y - .55 + this.girthAt(q), -(this.s0 + q * BRIDGE)); }
    this.rail.rebake(); this.rail.grindable = true;
  }
  /** The way its back goes, at s along the line. */
  along(s: number, out: { x: number; y: number }): void { const q = clamp((s - this.s0) / BRIDGE, 0, 1); this.bend(q, out); out.y += this.girthAt(q) - .4; }
  /** From the middle of it to the top of it, less a rail's own radius. */
  private girthAt(q: number): number { return this.snake.radiusAt(Math.min(.97, .16 + q * .84)) * 1.14 - .06; }

  /** A hump, to meet a rider at `s` who does `v` where the bridge is `at` metres on. */
  whip(at: number, s: number, v: number): void { const to = this.s0 + at; this.whips.push({ s: to + Math.max(4, (to - s) / Math.max(8, v) * WHIP), v: WHIP, live: true, t: 0, heat: 0 }); }
  private stepWhips(dt: number, riderS: number): void {
    const { humps } = this.snake; humps.length = 0;
    // (red as a ripple is, with no hump to it: all of it that lies across the line. At its hottest that red is all but orange, and on so much of her at once it would pass for gold)
    if (this.heat) humps.push({ s: this.s0, was: this.s0, height: 0, width: .8, heat: this.heat * .7 });
    for (let i = this.whips.length - 1; i >= 0; i--) {
      const whip = this.whips[i]; whip.s -= whip.v * dt; whip.t += dt; if (whip.s < this.s0 + 2) { this.whips.splice(i, 1); continue; }
      humps.push(humpOf(whip, .95 * smooth(whip.t / .22), 1.6, riderS, dt));
    }
  }

  dispose(): void { this.snake.dispose(); }
}
const _bend = { x: 0, y: 0 };

// ------------------------------------------------- the current, and the light --

interface Bead { s: number; x: number; y: number; v: number; bulb: number; faint: boolean; t: number; live: boolean; at: THREE.Vector3; was: THREE.Vector3; from: THREE.Vector3; }
/** How long a bead takes from the wagon to its bulb (s), and how long a faint one hangs about it before it goes out. */
const BEADS = 30, HOP = .24, FIZZLE = .32;

/** His grinding is the dynamo: what it makes runs up the rail to the wagon, and up the wagon to a bulb. */
export class Current {
  private readonly beads: Bead[] = [];
  private readonly cores: THREE.InstancedMesh; private readonly halos: THREE.InstancedMesh;
  constructor(parent: THREE.Object3D) {
    this.cores = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), BEADS);
    const glow = glowTexture(64, .2);
    this.halos = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffb648, map: glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), BEADS);
    this.halos.visible = !!glow; this.halos.renderOrder = 6;
    for (const mesh of [this.cores, this.halos]) { mesh.frustumCulled = false; mesh.name = 'Current'; parent.add(mesh); for (let i = 0; i < BEADS; i++) mesh.setMatrixAt(i, ZERO); }
    for (let i = 0; i < BEADS; i++) this.beads.push({ s: 0, x: 0, y: 0, v: 0, bulb: -1, faint: false, t: 0, live: false, at: new THREE.Vector3(), was: new THREE.Vector3(), from: new THREE.Vector3() });
  }
  /** From (x, y) at s up the line. A bead with a bulb to go to lights it, or if it is a `faint` one has it glimmer. */
  send(x: number, y: number, s: number, v: number, bulb = -1, faint = false): void {
    const bead = this.beads.find(one => !one.live) ?? (bulb >= 0 && !faint ? this.beads.find(one => one.bulb < 0) : null); if (!bead) return;
    Object.assign(bead, { x, y, s, v, bulb, faint, t: -1, live: true }); bead.at.set(0, -900, 0); bead.was.copy(bead.at);
  }
  clear(): void { for (const bead of this.beads) bead.live = false; }
  step(dt: number, origin: number, wagonS: number, rail: (s: number, bead: { x: number; y: number }) => void, bulbAt: (i: number, out: THREE.Vector3) => THREE.Vector3, onBulb: (i: number, faint: boolean) => void): void {
    for (const bead of this.beads) {
      if (!bead.live) continue;
      const fresh = bead.at.y < -800; bead.was.copy(bead.at);
      if (bead.t < 0) {
        bead.s += bead.v * dt; rail(bead.s, bead); bead.at.set(origin + bead.x, bead.y, -bead.s);
        if (bead.s >= wagonS - .4) { if (bead.bulb < 0) { bead.live = false; continue; } bead.t = 0; bead.from.copy(bead.at); }
      } else {
        const there = bead.t >= HOP; bead.t += dt; const k = clamp(bead.t / HOP, 0, 1); bulbAt(bead.bulb, _a); bead.from.z = Math.min(bead.from.z, -wagonS + .4);
        bead.at.lerpVectors(bead.from, _a, smooth(k)); bead.at.z += Math.sin(k * Math.PI) * 2.2;
        if (k >= 1 && !there) onBulb(bead.bulb, bead.faint); if (bead.t >= HOP + (bead.faint ? FIZZLE : 0)) bead.live = false;
      }
      if (fresh) bead.was.copy(bead.at);
    }
  }
  present(alpha: number): void {
    this.beads.forEach((bead, i) => {
      if (!bead.live || bead.at.y < -800) { this.cores.setMatrixAt(i, ZERO); this.halos.setMatrixAt(i, ZERO); return; }
      const big = bead.bulb >= 0 && !bead.faint; _a.lerpVectors(bead.was, bead.at, alpha);
      const m = _mm.makeScale(big ? .3 : .12, big ? .3 : .12, big ? .5 : .55); m.setPosition(_a); this.cores.setMatrixAt(i, m);
      // (a faint one flares up as it gets to its bulb, and dies there by fits and starts)
      const wide = big ? 3.6 : bead.t < HOP ? 1.3 : 3.8 * (1 - (bead.t - HOP) / FIZZLE) * (.6 + .4 * Math.sin(bead.t * 60));
      m.makeScale(wide, wide, 1); m.setPosition(_a.x, _a.y, _a.z + .1); this.halos.setMatrixAt(i, m);
    });
    this.cores.instanceMatrix.needsUpdate = this.halos.instanceMatrix.needsUpdate = true;
  }
}
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0), _mm = new THREE.Matrix4();

/** Her look, down one lane: a wall of light that comes from behind him and goes on ahead. */
export class Beam {
  readonly mesh: THREE.Mesh; private readonly material: THREE.ShaderMaterial;
  heat = 0;
  constructor(parent: THREE.Object3D) {
    this.material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { uHeat: { value: 0 }, uTime: { value: 0 }, uFade: { value: .3 } },
      vertexShader: 'varying vec3 vAt; void main(){ vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vAt; uniform float uHeat, uTime, uFade;
        void main(){ float up = clamp(vAt.y, 0.0, 1.0), run = 0.75 + 0.25 * sin(vAt.z * 60.0 + uTime * 70.0) * sin(vAt.z * 23.0 + uTime * 41.0);
          // (it has no beginning on this side of the lens: it thins away over its last few metres)
          float body = (pow(1.0 - up, 1.7) * run + exp(-up * 14.0) * 1.2) * smoothstep(0.0, uFade, 0.5 - vAt.z);
          gl_FragColor = vec4(mix(vec3(1.0, 0.25, 0.55), vec3(1.0, 0.95, 0.97), pow(1.0 - up, 3.0)) * body * uHeat * 0.62, 1.0); }` });
    this.mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1, 1, 1, 1).translate(0, .5, 0), this.material); this.mesh.visible = false; this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.name = 'Her look'; parent.add(this.mesh);
  }
  present(x: number, s0: number, s1: number, clock: number): void {
    this.mesh.visible = this.heat > .01; if (!this.mesh.visible) return;
    this.mesh.position.set(x, .05, -(s0 + s1) / 2); this.mesh.scale.set(LANE_GAP * .86, 6.5, Math.max(1, s1 - s0)); this.material.uniforms.uFade.value = Math.min(1, 9 / Math.max(1, s1 - s0)); this.material.uniforms.uHeat.value = this.heat; this.material.uniforms.uTime.value = clock;
  }
}

/** The rider as she would see him, for the mirror: no bigger than a thumb in it, and every colour he wears. */
export function riderFigure(): THREE.BufferGeometry {
  const kit = new Kit(new Dice(14)), bone = 0xe9e2cf, vest = 0x7c2230, dark = 0x1c1a22, hair = 0x8b8580, shoe = 0xb32434;
  kit.block(.72, .12, 3.0, .05, 0x2c4b45, { y: .34 });
  for (const k of [-1, 1]) {
    kit.block(.42, .24, .74, .07, shoe, { y: .52, z: k * .72, ry: Math.PI / 2 }).block(.26, .86, .28, .08, bone, { x: .04, y: .98, z: k * .62, rx: k * .24 }).block(.46, .84, .5, .1, dark, { x: .08, y: 1.62, z: k * .36, rx: k * -.5 });
    kit.block(.24, .24, 1.0, .08, bone, { y: 2.62 - k * .1, z: k * .98, rx: k * .16 }).block(.22, .22, .7, .07, bone, { y: 2.5 + k * .02, z: k * 1.72, rx: k * -.12 }).block(.36, .38, .36, .1, 0xf4f1e6, { y: 2.52, z: k * 2.14 });
  }
  kit.block(.7, .5, .8, .12, dark, { y: 1.98 }).block(.78, .94, 1.1, .18, vest, { x: -.05, y: 2.5, rz: .12 }).block(.84, .82, .8, .22, bone, { x: -.14, y: 3.32, z: -.2 });
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; kit.tube(.01, .2, .62, 5, hair, { x: -.14 + Math.cos(a) * .32, y: 3.86, z: -.2 + Math.sin(a) * .3, rx: Math.sin(a) * .7, rz: -Math.cos(a) * .7 }); }
  return kit.build();
}

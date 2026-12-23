import * as THREE from 'three';
import { Rail } from '../rails';
import { HOP } from './gorgonFx';
import { clamp, follow, Kit, lerp, smooth } from './gorgonKit';

// SNAKES: her hair, and what becomes of it. One body does every job in the fight: a lock that sways on her
// head, a neck pulled taut that is ridden like a rail, a stone one, a dead one that hangs and falls, and the
// small ones that slither down the lanes. The body is a tube along a line of nodes, rebuilt every frame from
// the last two fixed steps; the head is a modelled part on its end. The gold crest down its back is the
// line's own sign: whatever wears it lit can be ground. Where a ripple runs down it, it is red: that is to be hopped;
// and so is a mouth that is coming at him, red to the back of its throat.

export const SNAKE_SIDES = 12;
/** How far the ridden line lies above the spine, for a body of radius r (the crest's top, less a rail's own radius). */
export const crestHeight = (r: number): number => r * 1.12 - .06;

const GREEN = new THREE.Color(0x2ba56a), DARK = new THREE.Color(0x0f5a4a), BELLY = new THREE.Color(0xf0c987);
const GOLD = new THREE.Color(0xffc04a), DEAD = new THREE.Color(0x6b6573), ALARM = new THREE.Color(0xff2f7e), crestLight = new THREE.Color();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _t = new THREE.Vector3(), _n = new THREE.Vector3(), _w = new THREE.Vector3();
const _c = new THREE.Color(), _m = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);

/** Lambert, with what a creature of hers needs on top: light of its own per vertex, red where a ripple is, and a turn to stone. */
export function livingMaterial(perVertex: boolean, map: THREE.Texture | null = null): THREE.MeshPhongMaterial & { living: LivingUniforms } {
  const material = new THREE.MeshPhongMaterial({ vertexColors: true, map, specular: 0x2c4a44, shininess: 26 }) as THREE.MeshPhongMaterial & { living: LivingUniforms };
  const uniforms: LivingUniforms = { uGlow: { value: new THREE.Color(0, 0, 0) }, uStone: { value: 0 }, uFlash: { value: 0 }, uFront: { value: new THREE.Vector4(0, 0, 0, -1e4) }, uHop: { value: HOP }, uFire: { value: 0 } };
  material.living = uniforms;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float heat;\n${perVertex ? 'attribute vec4 living;' : 'uniform float uFire;'}\nvarying vec4 vLiving;\nvarying vec3 vLivingAt;\nvarying float vHeat;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvLiving = ${perVertex ? 'living' : 'vec4(color * uFire * 0.5, 0.0)'};\nvHeat = heat${perVertex ? '' : ' * uFire'};\nvLivingAt = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vLiving;\nvarying vec3 vLivingAt;\nvarying float vHeat;\nuniform vec3 uGlow;\nuniform float uStone;\nuniform float uFlash;\nuniform vec4 uFront;\nuniform vec3 uHop;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        // (stone all over, along the body, or out to a front that spreads from a point: uFront is where from, and how far)
        float stoneEdge = distance(vLivingAt, uFront.xyz) - uFront.w + 0.5 * sin(vLivingAt.x * 2.7 + vLivingAt.y * 1.9) * sin(vLivingAt.y * 3.1 - vLivingAt.x);
        float stoneK = clamp(vLiving.a + uStone + (1.0 - smoothstep(-0.3, 0.3, stoneEdge)), 0.0, 1.0);
        float stoneRim = exp(-stoneEdge * stoneEdge * 9.0) * (1.0 - step(0.5, uStone));
        float stoneL = dot(diffuseColor.rgb, vec3(.3, .55, .15));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.60, .63, .70) * (.62 + stoneL * .9), stoneK);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), uFlash);
        // (what he has to hop is red with a light of its own, whatever falls on it, and in stone too: its gold gives way to it, its scales show in it, its core is hottest)
        float ripple = vHeat, rippleLit = ripple;
        #ifdef USE_MAP
          rippleLit *= 0.35 + 0.75 * sampledDiffuseColor.g;
        #endif
        diffuseColor.rgb = mix(diffuseColor.rgb, uHop * 0.18, ripple * 0.85);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vLiving.rgb + uGlow * (1.0 - stoneK) + vec3(uFlash * .8) + vec3(.75, .9, .8) * stoneRim;
        float rippleRim = 1.0 - abs(dot(normal, normalize(vViewPosition)));
        totalEmissiveRadiance = totalEmissiveRadiance * (1.0 - 0.9 * ripple) + uHop * rippleLit * (0.6 + 0.9 * rippleRim * rippleRim) + vec3(0.0, 0.16, 0.07) * rippleLit * ripple * ripple * ripple * ripple;`);
  };
  material.customProgramCacheKey = () => `gorgon-living-${perVertex ? 1 : 0}`;
  return material;
}
export interface LivingUniforms { uGlow: { value: THREE.Color }; uStone: { value: number }; uFlash: { value: number }; uFront: { value: THREE.Vector4 }; uHop: { value: THREE.Color }; uFire: { value: number }; }

/** Overlapping scales, light on their free edge: one tile of the pattern. */
function scaleTexture(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d'); if (!g || typeof g.createRadialGradient !== 'function' || typeof g.ellipse !== 'function') return null;
  g.fillStyle = '#9b9b9b'; g.fillRect(0, 0, 64, 64);
  for (let row = 4; row >= -1; row--) for (let col = -1; col < 3; col++) {
    const x = col * 32 + (row & 1 ? 16 : 0), y = row * 16 + 8;
    const grad = g.createRadialGradient(x, y - 4, 2, x, y, 19);
    grad.addColorStop(0, '#ffffff'); grad.addColorStop(.62, '#e2e2e2'); grad.addColorStop(.9, '#b4b4b4'); grad.addColorStop(1, '#6f6f6f');
    g.fillStyle = grad; g.beginPath(); g.ellipse(x, y, 17, 19, 0, 0, Math.PI * 2); g.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  return texture;
}

/** What every snake shares: skins and the modelled head. Made once for a fight. */
export class SnakeKit {
  readonly skin = livingMaterial(true, scaleTexture());
  readonly skull = skullGeometry();
  readonly jaw = jawGeometry();
  readonly eyes = eyeGeometry();
  readonly eyeMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
  readonly stoneEye = new THREE.MeshLambertMaterial({ color: 0xaab0bb });
  dispose(): void {
    this.skin.map?.dispose(); this.skin.dispose(); this.skull.dispose(); this.jaw.dispose(); this.eyes.dispose();
    this.eyeMaterial.dispose(); this.stoneEye.dispose();
  }
}

export interface SnakeOptions {
  /** Nodes of the spine, and rings of the drawn body. */
  nodes?: number; rings?: number;
  /** Body radius at its thickest, and at the root and behind the head as parts of it. */
  radius: number; root?: number; neck?: number;
  /** Or thinner all the way from a part of its length to its end: a tail. */
  taper?: { from: number; to: number };
  /** A string of this many swellings, each of which can burst. */
  beads?: number;
  head?: number;
  name: string;
}

/** A ripple in a body that lies along the line: where on the line it is and was a step ago, how high and how wide (m), and how red, 0..1. */
export interface Hump { s: number; was: number; height: number; width: number; heat: number; }
/** What runs down it, as the body shows it: all red within a tenth of a second of leaving her, and out as fast once it has thrown him or gone by. */
export function humpOf(whip: { s: number; v: number; live: boolean; heat: number }, height: number, width: number, riderS: number, dt: number): Hump {
  whip.heat += ((whip.live && whip.s > riderS - .7 ? 1 : 0) - whip.heat) * follow(26, dt);
  return { s: whip.s, was: whip.s + whip.v * dt, height, width, heat: whip.heat };
}
/** The red reaches this much further along the body than the ripple itself: what he sees of it is its near slope. */
const RED_REACH = 1.8;
/** A hood: where along the body it is widest, how far it reaches either way (parts of the length), and its half width in body radii. */
const HOOD = { at: .92, half: .12, wide: 3.5 } as const;

export class Snake {
  readonly group = new THREE.Group();
  readonly count: number;
  /** The spine, root first, and where it was a step ago. */
  readonly nodes: THREE.Vector3[] = [];
  private readonly prev: THREE.Vector3[] = [];
  private readonly drawn: THREE.Vector3[] = [];
  readonly rail: Rail;
  readonly beads: number;
  /** Beads burst, by index from the root. */
  readonly burst: boolean[] = [];
  /** How far each burst bead has swelled before it is gone. */
  private readonly swell: number[] = [];
  readonly radius: number;
  readonly humps: Hump[] = [];
  /** The crest's light, 0..1. */
  glow = 0;
  /** Stone from the root out to this part of its length (0..1). */
  stone = 0;
  /** Ground away: the crest's gold and the skin's colour gone, 0..1. */
  drain = 0;
  flash = 0;
  /** The jaw, 0 shut to 1 wide, and how red the mouth is lit, 0..1. */
  gape = .12; fire = 0;
  /** The skin behind the head spread flat, a cobra's way, 0..1. */
  hood = 0;
  /** The head's roll about its own length, and a turn of the head off the spine's end (yaw, pitch). */
  headYaw = 0; headPitch = 0; headRoll = 0;
  headScale: number;
  /** Drawn thickness of the whole body. */
  girth = 1;
  shown = true;
  /** A blow is on its way to this one: its crest's gold goes over to the colour that means leave, 0..1. */
  alarm = 0;
  /** Where the scales are measured from, along the body: a snake that is paid out keeps them where it lies. */
  travelBase = 0;
  /** Stretches of it that are no longer there (parts of its length, 0..1), and whether its head is. */
  readonly holes: { a: number; b: number }[] = [];
  headless = false;
  private readonly rings: number;
  private readonly rootK: number;
  private readonly neckK: number;
  private readonly taper: { from: number; to: number } | null;
  private readonly body: THREE.Mesh;
  private readonly head = new THREE.Group();
  private readonly jawPivot = new THREE.Group();
  private readonly eyes: THREE.Mesh;
  readonly skin: ReturnType<typeof livingMaterial>;
  private readonly position: Float32Array;
  private readonly normal: Float32Array;
  private readonly color: Float32Array;
  private readonly living: Float32Array;
  private readonly heat: Float32Array;
  private readonly uv: Float32Array;
  // Verlet: a limp body's own memory.
  private readonly old: THREE.Vector3[] = [];
  private link = 0;

  constructor(private readonly kit: SnakeKit, options: SnakeOptions) {
    this.group.name = options.name;
    this.count = options.nodes ?? 20; this.rings = options.rings ?? 40;
    this.radius = options.radius; this.rootK = options.root ?? .9; this.neckK = options.neck ?? .78; this.taper = options.taper ?? null;
    this.beads = options.beads ?? 0; this.headScale = (options.head ?? 1) * options.radius / .5;
    for (let i = 0; i < this.beads; i++) { this.burst.push(false); this.swell.push(1); }
    for (let i = 0; i < this.count; i++) for (const list of [this.nodes, this.prev, this.drawn, this.old]) list.push(new THREE.Vector3(0, -900, -i));
    this.rail = new Rail(this.nodes.map(node => node.clone()), false);
    this.rail.grindable = this.rail.walkable = false; this.rail.object.name = `${options.name} back`;

    const cols = SNAKE_SIDES + 1, rows = this.rings + 1, vertices = cols * rows;
    this.position = new Float32Array(vertices * 3); this.normal = new Float32Array(vertices * 3);
    this.color = new Float32Array(vertices * 3); this.living = new Float32Array(vertices * 4); this.heat = new Float32Array(vertices); this.uv = new Float32Array(vertices * 2);
    const index: number[] = [];
    for (let i = 0; i < this.rings; i++) for (let j = 0; j < SNAKE_SIDES; j++) {
      const a = i * cols + j, b = a + cols;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
    const g = new THREE.BufferGeometry();
    for (const [name, array, size] of [['position', this.position, 3], ['normal', this.normal, 3], ['color', this.color, 3], ['living', this.living, 4], ['heat', this.heat, 1], ['uv', this.uv, 2]] as const)
      g.setAttribute(name, new THREE.BufferAttribute(array, size).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(index);
    this.body = new THREE.Mesh(g, kit.skin); this.body.name = `${options.name} body`;
    this.body.frustumCulled = false; this.body.castShadow = this.body.receiveShadow = true;
    this.skin = livingMaterial(false);
    const skull = new THREE.Mesh(kit.skull, this.skin), jaw = new THREE.Mesh(kit.jaw, this.skin);
    this.eyes = new THREE.Mesh(kit.eyes, kit.eyeMaterial);
    for (const mesh of [skull, jaw]) { mesh.castShadow = true; mesh.receiveShadow = true; }
    this.jawPivot.position.set(0, -.04, .3); this.jawPivot.add(jaw);
    this.head.add(skull, this.jawPivot, this.eyes);
    this.group.add(this.body, this.head);
  }

  // ----------------------------------------------------------- the spine --

  /** Before a step's poses are set: where every node was. */
  remember(): void { for (let i = 0; i < this.count; i++) this.prev[i].copy(this.nodes[i]); }
  /** No motion to draw between the last pose and this one. */
  snap(): void { this.remember(); for (let i = 0; i < this.count; i++) this.old[i].copy(this.nodes[i]); }

  get headAt(): THREE.Vector3 { return this.nodes[this.count - 1]; }
  /** The drawn body: its points are the level's own, so a second mesh can show it somewhere else. */
  get hide(): THREE.Mesh { return this.body; }

  /** Lay the spine along a cubic from the root to the head: out along `rootDir`, in along `headDir`. */
  arc(root: THREE.Vector3, rootDir: THREE.Vector3, rootPull: number, head: THREE.Vector3, headDir: THREE.Vector3, headPull: number): void {
    _a.copy(root).addScaledVector(rootDir, rootPull); _b.copy(head).addScaledVector(headDir, -headPull);
    for (let i = 0; i < this.count; i++) {
      const t = i / (this.count - 1), q = 1 - t, k0 = q * q * q, k1 = 3 * q * q * t, k2 = 3 * q * t * t, k3 = t * t * t;
      this.nodes[i].set(
        root.x * k0 + _a.x * k1 + _b.x * k2 + head.x * k3,
        root.y * k0 + _a.y * k1 + _b.y * k2 + head.y * k3,
        root.z * k0 + _a.z * k1 + _b.z * k2 + head.z * k3);
    }
  }

  /** A sideways and an upright wave added to the spine, nothing at its two ends. */
  sway(x: number, y: number, waves: number, phase: number): void {
    for (let i = 1; i < this.count - 1; i++) {
      const t = i / (this.count - 1), k = Math.sin(Math.PI * t), a = t * waves * Math.PI * 2 + phase;
      this.nodes[i].x += Math.sin(a) * x * k; this.nodes[i].y += Math.cos(a * .8 + 1) * y * k;
    }
  }

  /** Pulled tight from the root to the head, hanging by `sag` in the middle. */
  taut(root: THREE.Vector3, head: THREE.Vector3, sag = 0): void {
    for (let i = 0; i < this.count; i++) {
      const t = i / (this.count - 1);
      this.nodes[i].lerpVectors(root, head, t); this.nodes[i].y -= sag * 4 * t * (1 - t);
    }
  }

  /** Go limp from the pose it is in: `vx, vy, vz` is what it was moving at. */
  slacken(dt: number, vx = 0, vy = 0, vz = 0): void {
    let length = 0;
    for (let i = 0; i < this.count; i++) {
      this.old[i].set(this.nodes[i].x - vx * dt, this.nodes[i].y - vy * dt, this.nodes[i].z - vz * dt);
      if (i) length += this.nodes[i].distanceTo(this.nodes[i - 1]);
    }
    this.link = length / (this.count - 1);
  }

  /** One step of a limp body: it falls, holds its length, and lies on whatever `floor` says is under it. */
  dangle(dt: number, gravity: number, floor: (x: number, z: number) => number, root: THREE.Vector3 | null = null, head: THREE.Vector3 | null = null): void {
    const n = this.count, drag = Math.exp(-dt * .5);
    for (let i = 0; i < n; i++) {
      const p = this.nodes[i], o = this.old[i];
      const vx = (p.x - o.x) * drag, vy = (p.y - o.y) * drag, vz = (p.z - o.z) * drag;
      o.copy(p); p.x += vx; p.y += vy - gravity * dt * dt; p.z += vz;
    }
    for (let k = 0; k < 6; k++) {
      if (root) this.nodes[0].copy(root);
      if (head) this.nodes[n - 1].copy(head);
      for (let i = 1; i < n; i++) {
        const a = this.nodes[i - 1], b = this.nodes[i];
        _t.subVectors(b, a); const d = _t.length() || 1e-6, push = (d - this.link) / d * .5;
        _t.multiplyScalar(push); a.add(_t); b.sub(_t);
      }
      for (let i = 0; i < n; i++) {
        const p = this.nodes[i], y = floor(p.x, p.z) + this.radius * .8;
        if (p.y < y && p.y > y - 1.6) { p.y = y; const o = this.old[i]; o.x = lerp(o.x, p.x, .25); o.z = lerp(o.z, p.z, .25); }
      }
    }
  }

  /** Radius at a part of its length, as drawn. */
  radiusAt(u: number): number {
    if (this.taper) { const k = clamp((u - this.taper.from) / (1 - this.taper.from), 0, 1); return this.radius * this.girth * lerp(1, this.taper.to, k * k * .6 + k * .4) * (u > .985 ? Math.sqrt(Math.max(0, (1 - u) / .015)) : 1); }
    const ends = u < .12 ? lerp(this.rootK, 1, smooth(u / .12)) : u > .8 ? lerp(1, this.neckK, smooth((u - .8) / .2)) : 1;
    let r = this.radius * ends * this.girth;
    if (this.beads) {
      const k = clamp(u, 0, .9999) * this.beads, bead = Math.floor(k);
      // (each bead a full round swelling; between two, a waist)
      r *= .62 + .5 * Math.sin(Math.PI * (k - bead)) ** .7;
      r *= this.swell[bead];
    }
    for (const hole of this.holes) {
      if (u > hole.a && u < hole.b) return 0;
      // (a broken end: ragged, not cut)
      const d = Math.min(Math.abs(u - hole.a), Math.abs(u - hole.b));
      if (d < .02) r *= .72 + d * 14;
    }
    return r;
  }

  /** Set the ridden line along the crest, from the head to the root: from `near` metres short of the one to `far` short of the other. */
  bakeRail(near: number, far: number): void {
    const n = this.count, length = this.headAt.distanceTo(this.nodes[0]) || 1;
    for (let i = 0; i < n; i++) {
      this.nodeAt(lerp(1 - near / length, far / length, i / (n - 1)), this.rail.points[i]);
      this.rail.points[i].y += crestHeight(this.radius * this.girth);
    }
    this.rail.rebake();
  }

  /** Lay `rail` along the crest from u0 to u1, so that it is ridden that way. */
  bakeSpan(rail: Rail, u0: number, u1: number): void {
    const n = rail.points.length;
    for (let i = 0; i < n; i++) {
      const u = lerp(u0, u1, i / (n - 1)); this.nodeAt(u, rail.points[i]);
      rail.points[i].y += crestHeight(this.taper ? this.radiusAt(Math.min(u, .98)) : this.radius * this.girth);
    }
    rail.rebake();
  }

  nodeAt(u: number, out: THREE.Vector3): THREE.Vector3 {
    const k = clamp(u, 0, 1) * (this.count - 1), i = Math.min(this.count - 2, Math.floor(k));
    return out.lerpVectors(this.nodes[i], this.nodes[i + 1], k - i);
  }

  popBead(i: number): boolean { if (this.burst[i] || i < 0 || i >= this.beads) return false; this.burst[i] = true; return true; }
  get beadsLeft(): number { return this.burst.reduce((n, gone) => n + (gone ? 0 : 1), 0); }
  mend(): void { for (let i = 0; i < this.beads; i++) { this.burst[i] = false; this.swell[i] = 1; } this.stone = this.drain = this.flash = 0; this.glow = 0; this.girth = 1; this.humps.length = 0; this.holes.length = 0; this.headless = false; this.alarm = this.hood = this.fire = 0; this.headYaw = this.headPitch = this.headRoll = 0; }

  step(dt: number): void {
    // (it swells for two steps, and is gone: shrinking to nothing, the last of a head was a pin's)
    for (let i = 0; i < this.beads; i++) if (this.burst[i] && this.swell[i] > 0) this.swell[i] = this.swell[i] > 1.3 ? 0 : this.swell[i] + dt * 12;
    this.flash = Math.max(0, this.flash - dt * 5);
  }

  // --------------------------------------------------------- the picture --

  present(alpha: number, glowPulse = 1): void {
    this.group.visible = this.shown;
    if (!this.shown) return;
    const n = this.count, points = this.drawn; this.alpha = alpha;
    for (let i = 0; i < n; i++) points[i].lerpVectors(this.prev[i], this.nodes[i], alpha);
    const cols = SNAKE_SIDES + 1, base = this.travelBase;
    let travel = 0;
    crestLight.copy(GOLD).lerp(ALARM, this.alarm);
    const gone = clamp((this.drain - .9) / .1, 0, 1);
    _w.set(0, 1, 0);
    for (let i = 0; i <= this.rings; i++) {
      const u = i / this.rings;
      this.spline(points, u, _a, _t);
      if (i) travel += _a.distanceTo(_b);
      _b.copy(_a);
      const heat = this.ripple(_a, _t);
      // The crest keeps to the top; where the body stands on end, it keeps the way it was going.
      _n.copy(UP).addScaledVector(_t, -_t.y);
      const flat = clamp((1 - Math.abs(_t.y)) * 6, 0, 1);
      _w.addScaledVector(_t, -_w.dot(_t));
      _n.multiplyScalar(flat).addScaledVector(_w, 1 - flat * .85).normalize(); _w.copy(_n);
      const bx = _t.y * _n.z - _t.z * _n.y, by = _t.z * _n.x - _t.x * _n.z, bz = _t.x * _n.y - _t.y * _n.x;
      const r = this.radiusAt(u), stone = this.stone > 0 ? smooth((this.stone * 1.12 - u) / .1) : 0;
      // (as wide as it is spread, and as flat)
      const flare = this.hood > 0 ? this.hood * Math.max(0, 1 - ((u - HOOD.at) / HOOD.half) ** 2) : 0, wide = lerp(r, this.radius * this.girth * HOOD.wide, flare), thin = lerp(r, r * .5, flare);
      const band = .5 + .5 * Math.sin((travel - base) * 2.6 / Math.max(.4, this.radius * 2));
      // (what is worn goes grey, but the line along the top, which is to be ridden, stays gold for as long as it holds)
      const lit = this.glow * Math.max(glowPulse * (1 - gone) * (1 - stone * .3), this.alarm * 1.5);
      for (let j = 0; j <= SNAKE_SIDES; j++) {
        // (the seam lies under the belly; the ring's top vertex is the crest)
        const a = (j / SNAKE_SIDES) * Math.PI * 2 - Math.PI, c = Math.cos(a), s = Math.sin(a);
        const crest = j === SNAKE_SIDES / 2 ? 1 : 0, k = i * cols + j;
        // (stone is hewn: no two of its faces lie the same)
        const rr = (crest ? 1.17 : 1) * (c < -.55 ? .9 : 1) * (stone > 0 && !crest ? 1 + stone * .11 * Math.sin(i * 12.9 + j * 7.7) : 1), up = c * thin * rr, out = s * wide * rr;
        this.position[k * 3] = _a.x + _n.x * up + bx * out; this.position[k * 3 + 1] = _a.y + _n.y * up + by * out; this.position[k * 3 + 2] = _a.z + _n.z * up + bz * out;
        const nc = flare ? c * wide / thin : c, inv = flare ? 1 / Math.hypot(nc, s) : 1;
        this.normal[k * 3] = (_n.x * nc + bx * s) * inv; this.normal[k * 3 + 1] = (_n.y * nc + by * s) * inv; this.normal[k * 3 + 2] = (_n.z * nc + bz * s) * inv;
        this.uv[k * 2] = j / SNAKE_SIDES * 5; this.uv[k * 2 + 1] = (travel - base) / Math.max(.2, this.radius) * .55;
        // (a spread hood is pale down the middle only, dark in its wings, and red along its hem from the light in the mouth)
        const belly = smooth((-c - .15) / .5) * (1 - flare * smooth((Math.abs(s) - .25) / .35));
        _c.copy(DARK).lerp(GREEN, clamp(band * .8 + (1 - Math.abs(s)) * .1 + .15, 0, 1)).lerp(BELLY, belly);
        if (crest) _c.lerp(crestLight, .9);
        if (this.drain > 0) _c.lerp(DEAD, crest ? gone : this.drain * .85);
        this.color[k * 3] = _c.r; this.color[k * 3 + 1] = _c.g; this.color[k * 3 + 2] = _c.b;
        const g = crest * lit * .95 + (Math.abs(j - SNAKE_SIDES / 2) === 1 ? lit * .16 : 0) + this.flash * .8;
        this.living[k * 4] = crestLight.r * g; this.living[k * 4 + 1] = crestLight.g * g; this.living[k * 4 + 2] = crestLight.b * g; this.living[k * 4 + 3] = crest ? stone * .12 : stone;
        this.heat[k] = Math.max(heat, flare * this.fire * (Math.abs(s) > .9 ? 1 : .22));
      }
    }
    const g = this.body.geometry;
    for (const name of ['position', 'normal', 'color', 'living', 'heat', 'uv']) g.getAttribute(name).needsUpdate = true;
    // The head rides the spine's end, its crown up.
    this.spline(points, 1, _a, _t); this.ripple(_a, _t);
    this.head.position.copy(_a).addScaledVector(_t, -.12 * this.headScale);
    _n.copy(UP).addScaledVector(_t, -_t.y); if (_n.lengthSq() < .05) _n.copy(_w); _n.normalize();
    _b.crossVectors(_n, _t).normalize(); _n.crossVectors(_t, _b);
    this.head.quaternion.setFromRotationMatrix(_m.makeBasis(_b, _n, _t));
    if (this.headYaw) this.head.rotateY(this.headYaw);
    if (this.headPitch) this.head.rotateX(-this.headPitch);
    if (this.headRoll) this.head.rotateZ(this.headRoll);
    const last = this.beads ? this.swell[this.beads - 1] : 1;
    this.head.scale.setScalar(this.headScale * this.girth * last); this.head.visible = last > 0 && !this.headless;
    this.jawPivot.rotation.x = this.gape * .95;
    const headStone = this.stone >= .98 ? 1 : 0;
    this.skin.living.uStone.value = headStone; this.skin.living.uFlash.value = this.flash * .7;
    this.skin.living.uFire.value = this.fire; this.skin.living.uGlow.value.copy(GOLD).multiplyScalar(this.glow * glowPulse * .05 * (1 - this.drain));
    this.skin.color.setScalar(1).lerp(DEAD, this.drain * .7);
    this.eyes.material = headStone || this.drain > .95 ? this.kit.stoneEye : this.kit.eyeMaterial;
  }

  /** How far between the last two steps it was last drawn. */
  private alpha = 1;
  /** What runs down it, added to a point of it and to the way it goes there; how red it is there, 0..1. It is measured along the
   * line, as what it does to a rider is: the nodes of a body are nowhere evenly spread, and told off by them it would be drawn up
   * to 1.7 m from where it strikes. */
  private ripple(at: THREE.Vector3, along: THREE.Vector3): number {
    const s = -at.z; let red = 0;
    for (const hump of this.humps) {
      const d = (s - lerp(hump.was, hump.s, this.alpha)) / hump.width, lift = hump.height * Math.exp(-d * d);
      at.y += lift; along.y += 2 * d * lift / hump.width * along.z; red = Math.max(red, hump.heat * Math.exp(-((d / RED_REACH) ** 2)));
    }
    if (this.humps.length) along.normalize();
    return red;
  }

  /** Just under the top of a ripple in it, as it was last drawn. */
  crown(hump: Hump, out: THREE.Vector3): THREE.Vector3 {
    const { drawn } = this, last = this.count - 1, z = -lerp(hump.was, hump.s, this.alpha); let i = 0;
    while (i < last - 1 && (drawn[i].z - z) * (drawn[i + 1].z - z) > 0) i++;
    const u = (i + clamp((drawn[i].z - z) / (drawn[i].z - drawn[i + 1].z || 1), 0, 1)) / last;
    this.spline(drawn, u, out, _t); out.z = z; this.ripple(out, _t); out.y += this.radiusAt(u) * .5; return out;
  }

  /** Where its head sits, as it was last drawn. */
  joint(out: THREE.Vector3): THREE.Vector3 { return out.copy(this.head.position); }

  /** Catmull-Rom through the nodes: the point and the way it runs at u. */
  private spline(points: readonly THREE.Vector3[], u: number, out: THREE.Vector3, tangent: THREE.Vector3): void {
    const n = points.length, k = clamp(u, 0, 1) * (n - 1), i = Math.min(n - 2, Math.floor(k)), t = k - i;
    const p0 = points[Math.max(0, i - 1)], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(n - 1, i + 2)];
    const t2 = t * t, t3 = t2 * t;
    const a = -.5 * t3 + t2 - .5 * t, b = 1.5 * t3 - 2.5 * t2 + 1, c = -1.5 * t3 + 2 * t2 + .5 * t, d = .5 * t3 - .5 * t2;
    out.set(p0.x * a + p1.x * b + p2.x * c + p3.x * d, p0.y * a + p1.y * b + p2.y * c + p3.y * d, p0.z * a + p1.z * b + p2.z * c + p3.z * d);
    const e = -1.5 * t2 + 2 * t - .5, f = 4.5 * t2 - 5 * t, g = -4.5 * t2 + 4 * t + .5, h = 1.5 * t2 - t;
    tangent.set(p0.x * e + p1.x * f + p2.x * g + p3.x * h, p0.y * e + p1.y * f + p2.y * g + p3.y * h, p0.z * e + p1.z * f + p2.z * g + p3.z * h);
    if (tangent.lengthSq() < 1e-10) tangent.set(0, 0, 1); else tangent.normalize();
  }

  dispose(): void { this.body.geometry.dispose(); this.skin.dispose(); this.group.removeFromParent(); }
}

// ------------------------------------------------------------- the head --
// Modelled for a body of radius .5, looking down +z, its neck joint at the origin.

type Section = readonly [z: number, half: number, top: number, bottom: number];
/** A skin over cross sections: a rounded top, flatter underneath. */
function loft(kit: Kit, sections: readonly Section[], color: (z: number, up: number) => THREE.Color): void {
  const sides = 14, position: number[] = [], normal: number[] = [];
  const at = (section: Section, j: number, out: THREE.Vector3): THREE.Vector3 => {
    const a = j / sides * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), [z, half, top, bottom] = section;
    const mid = (top + bottom) / 2, high = (top - bottom) / 2, e = .72;
    return out.set(half * Math.sign(c) * Math.abs(c) ** e, mid + high * Math.sign(s) * Math.abs(s) ** (s < 0 ? .55 : .9), z);
  };
  const p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], n = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): void => {
    n.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a)).normalize();
    for (const q of [a, b, c]) { position.push(q.x, q.y, q.z); normal.push(n.x, n.y, n.z); }
  };
  for (let i = 0; i < sections.length - 1; i++) for (let j = 0; j < sides; j++) {
    at(sections[i], j, p[0]); at(sections[i], j + 1, p[1]); at(sections[i + 1], j + 1, p[2]); at(sections[i + 1], j, p[3]);
    tri(p[0].clone(), p[1].clone(), p[2].clone()); tri(p[0].clone(), p[2].clone(), p[3].clone());
  }
  for (const [end, flip] of [[0, true], [sections.length - 1, false]] as const) {
    const s = sections[end], centre = new THREE.Vector3(0, (s[2] + s[3]) / 2, s[0]);
    for (let j = 0; j < sides; j++) { at(s, j, p[0]); at(s, j + 1, p[1]); flip ? tri(centre, p[1].clone(), p[0].clone()) : tri(centre, p[0].clone(), p[1].clone()); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  smoothNormals(g);
  kit.add(g, 0xffffff, {}, 0, (v, c) => c.copy(color(v.z, v.y)));
}

/** Average the normals of vertices that share a place: a smooth skin from loose triangles. */
export function smoothNormals(g: THREE.BufferGeometry, crease = .35): void {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), sums = new Map<string, THREE.Vector3[]>(), v = new THREE.Vector3();
  const key = (i: number): string => `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`;
  for (let i = 0; i < p.count; i++) { const list = sums.get(key(i)) ?? []; list.push(new THREE.Vector3(n.getX(i), n.getY(i), n.getZ(i))); sums.set(key(i), list); }
  for (let i = 0; i < p.count; i++) {
    const own = new THREE.Vector3(n.getX(i), n.getY(i), n.getZ(i)); v.set(0, 0, 0);
    for (const other of sums.get(key(i))!) if (other.dot(own) > crease) v.add(other);
    v.normalize(); n.setXYZ(i, v.x, v.y, v.z);
  }
}

const LIP = new THREE.Color(0xd23a78), SKIN_TOP = new THREE.Color(0x35b878), SKIN_LOW = new THREE.Color(0xf2cf93), MOUTH = new THREE.Color(0x7a1238);

/** The lining of a mouth is what is lit when it means business: hottest at the back of the throat. */
function lined(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const at = g.getAttribute('position'), color = g.getAttribute('color'), heat = new Float32Array(at.count);
  for (let i = 0; i < heat.length; i++) if (Math.abs(color.getX(i) - MOUTH.r) + Math.abs(color.getY(i) - MOUTH.g) + Math.abs(color.getZ(i) - MOUTH.b) < .01) heat[i] = lerp(1.1, .3, clamp(at.getZ(i) / 1.6, 0, 1));
  g.setAttribute('heat', new THREE.BufferAttribute(heat, 1)); return g;
}

function skullGeometry(): THREE.BufferGeometry {
  const kit = new Kit(), c = new THREE.Color();
  loft(kit, [[-.12, .4, .4, -.3], [.18, .5, .5, -.12], [.5, .74, .6, -.04], [.85, .8, .58, -.03], [1.2, .62, .44, -.03], [1.6, .5, .32, -.02], [1.92, .36, .2, 0], [2.06, .2, .12, .02]],
    (z, y) => y < .015 ? (z > .35 ? MOUTH : SKIN_LOW) : y < .1 && z > .5 ? LIP : c.copy(SKIN_TOP).lerp(DARK, clamp((.9 - z) * .5, 0, .5)));
  // Brows over the eyes, nostrils, and the crest running up on to the head.
  for (const s of [-1, 1]) {
    kit.block(.34, .12, .5, .05, 0x1c7f5c, { x: s * .47, y: .57, z: 1.0, rz: s * -.42, ry: s * -.25, rx: .16 });
    kit.ball(.045, 0x0b3b34, { x: s * .16, y: .2, z: 1.93 }, [6, 5]);
    // Fangs.
    kit.tube(.075, .012, .46, 7, 0xfff6df, { x: s * .3, y: -.2, z: 1.68, rx: -.18 });
    // Lashes: she would not be seen with a hair out of place.
    for (let i = 0; i < 3; i++) kit.box(.03, .2, .03, 0x120f22, { x: s * (.66 + i * .025), y: .6 - i * .02, z: .92 + i * .12, rz: s * (-.9 - i * .1) });
  }
  for (let i = 0; i < 4; i++) kit.tube(.01, .1, .3 - i * .04, 4, GOLD, { y: .66 - i * .07, z: .1 + i * .36, rx: -.5, sx: .5 });
  return lined(kit.build());
}

function jawGeometry(): THREE.BufferGeometry {
  const kit = new Kit(), c = new THREE.Color();
  loft(kit, [[-.18, .4, -.02, -.24], [.15, .66, 0, -.34], [.55, .7, .01, -.32], [.95, .54, .01, -.26], [1.35, .42, .01, -.2], [1.6, .28, 0, -.12]],
    (_z, y) => y > -.03 ? MOUTH : y > -.09 ? LIP : c.copy(SKIN_LOW).lerp(SKIN_TOP, clamp((y + .3) * 2.2, 0, .8)));
  kit.block(.3, .05, .95, .02, 0xf06a8a, { y: .035, z: .75 });
  for (const s of [-1, 1]) kit.tube(.012, .05, .24, 6, 0xfff6df, { x: s * .26, y: .1, z: 1.32 });
  return lined(kit.build());
}

function eyeGeometry(): THREE.BufferGeometry {
  const kit = new Kit();
  for (const s of [-1, 1]) {
    kit.ball(.2, 0xffe066, { x: s * .5, y: .39, z: 1.02 }, [12, 9]);
    kit.box(.07, .28, .1, 0x140a1a, { x: s * .575, y: .4, z: 1.175, ry: s * .5 });
  }
  return kit.build();
}

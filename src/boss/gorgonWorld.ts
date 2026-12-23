import * as THREE from 'three';
import { Dice, disposeTree, Kit, wrap } from './gorgonKit';

// WHAT THE LINE CROSSES: a black sea under a green horizon, a moon, and the ruins of whoever built the
// viaduct, standing in the water and going by in the fog. Scenery only: nothing here is ever touched.

export const SEA_Y = -26;
export const NIGHT = { fog: new THREE.Color('#2b5a68'), high: new THREE.Color('#12123a'), low: new THREE.Color('#3f8f8d'), near: 60, far: 330 };

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();

/** Where the moon stands: ahead, low, and clear of the train on the right. */
export const MOON = new THREE.Vector3(.4, .205, -1).normalize();
const V = (v: THREE.Vector3): string => `vec3(${v.x.toFixed(5)}, ${v.y.toFixed(5)}, ${v.z.toFixed(5)})`;

/** The sky and the sea as two functions, for the sky, for the sea, and for whatever holds a mirror up to them. */
export const NIGHT_GLSL = `
  uniform vec3 uFog, uHigh, uLow; uniform float uTime, uFlash;
  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
  float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; } return v; }
  const vec3 MOON = ${V(MOON)};
  // The moon's own light in the air, m being how nearly one looks at it.
  vec3 moonlight(float m){ m = max(m, 0.0); return vec3(0.62, 0.78, 0.62) * pow(m, 90.0) * 0.55 + vec3(0.3, 0.42, 0.5) * pow(m, 9.0) * 0.35; }
  // What is seen of the sky along d.
  vec3 nightSky(vec3 d){
    float h = d.y;
    vec3 c = mix(uLow, uHigh, smoothstep(0.0, 0.42, h));
    c = mix(uFog, c, smoothstep(0.0, 0.14, h));
    float m = dot(d, MOON);
    // A big moon with a face of old scars.
    float disc = smoothstep(0.9952, 0.9957, m);
    float scar = fbm((d.xy - MOON.xy) * 22.0 + 3.0) * 0.5 + 0.5;
    c += moonlight(m);
    c = mix(c, vec3(1.0, 0.97, 0.80) * (0.72 + 0.36 * scar), disc);
    // Long torn cloud, lit from behind near the moon.
    vec2 u = d.xz / max(0.08, h + 0.10);
    float cloud = smoothstep(0.48, 0.86, fbm(u * vec2(0.55, 1.5) + vec2(uTime * 0.012, 0.0)));
    cloud *= smoothstep(0.03, 0.16, h) * (1.0 - smoothstep(0.55, 0.9, h));
    c = mix(c, mix(vec3(0.10, 0.12, 0.27), vec3(0.62, 0.80, 0.72), pow(max(m, 0.0), 14.0) * 0.85 + 0.06), cloud * 0.75);
    // Stars, where the cloud lets them through: a point of light somewhere in its own cell, never the cell.
    vec2 g = d.xz / (h + 0.35) * 46.0, cell = floor(g); float seed = hash(cell);
    float spark = 1.0 - smoothstep(0.03, 0.16, length(fract(g) - vec2(0.25 + 0.5 * hash(cell + 7.0), 0.25 + 0.5 * hash(cell + 13.0))));
    float star = step(0.972, seed) * spark * smoothstep(0.10, 0.3, h) * (1.0 - cloud) * (1.0 - disc);
    c += star * vec3(0.85, 1.0, 0.95) * (0.55 + 0.45 * sin(uTime * 2.0 + seed * 400.0));
    return mix(c, vec3(0.93, 0.98, 0.92), uFlash * 0.7);
  }
  // ...and of the sea at p (its x and z), looking along v from so far off.
  vec3 nightSea(vec2 at, vec3 v, float dist){
    vec2 p = at * 0.09;
    float a = noise(p * vec2(1.0, 2.2) + vec2(uTime * 0.23, uTime * 0.31)), b = noise(p * vec2(2.7, 4.6) - vec2(uTime * 0.35, 0.0));
    vec3 n = normalize(vec3((a - 0.5) * 0.55 + (b - 0.5) * 0.3, 1.0, (a - b) * 0.42));
    vec3 r = reflect(v, n);
    float fresnel = 0.10 + 0.75 * pow(1.0 - max(0.0, dot(-v, n)), 4.0);
    vec3 c = mix(vec3(0.015, 0.06, 0.085), mix(uLow, uHigh, smoothstep(0.0, 0.5, r.y)) * 0.8, fresnel);
    c += vec3(0.95, 1.0, 0.78) * pow(max(0.0, dot(r, MOON)), 46.0) * 0.9;
    c += vec3(0.12, 0.3, 0.3) * smoothstep(0.80, 0.93, a * 0.6 + b * 0.5);
    // (at the last of it the sea is the colour of the sky it meets, flash or no flash)
    float far = smoothstep(70.0, 400.0, dist);
    return mix(mix(c, uFog + moonlight(dot(v, MOON)), far), vec3(0.93, 0.98, 0.92), uFlash * mix(0.45, 0.7, far));
  }`;
export interface NightUniforms { uFog: { value: THREE.Color }; uHigh: { value: THREE.Color }; uLow: { value: THREE.Color }; uTime: { value: number }; uFlash: { value: number }; }

interface Ruin { x: number; s: number; y: number; turn: number; tilt: number; size: number; }

export class GorgonWorld {
  readonly root = new THREE.Group();
  readonly night: NightUniforms = { uFog: { value: NIGHT.fog }, uHigh: { value: NIGHT.high }, uLow: { value: NIGHT.low }, uTime: { value: 0 }, uFlash: { value: 0 } };
  private readonly sky: THREE.Mesh;
  private readonly sea: THREE.Mesh;
  private readonly kinds: { mesh: THREE.InstancedMesh; every: number; ahead: number; near: number; wide: number; low: number; high: number; size: [number, number]; first: number; place: (Ruin | null)[] }[] = [];
  private origin = 0;
  /** A pale light over everything, 0..1: her stare let loose. */
  glare = 0;

  constructor(parent: THREE.Object3D) {
    this.root.name = 'Gorgon sea'; parent.add(this.root);
    const night = this.night;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(620, 40, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...night },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `${NIGHT_GLSL}
        varying vec3 vDir;
        void main(){ gl_FragColor = vec4(nightSky(normalize(vDir)), 1.0);
          #include <colorspace_fragment>
        }` }));
    this.sky.name = 'Night'; this.sky.frustumCulled = false; this.sky.renderOrder = -20;
    this.sea = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      fog: false, uniforms: { ...night },
      vertexShader: 'varying vec3 vWorld; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `${NIGHT_GLSL}
        varying vec3 vWorld;
        void main(){ vec3 v = vWorld - cameraPosition; float dist = length(v); gl_FragColor = vec4(nightSea(vWorld.xz, v / dist, dist), 1.0);
          #include <colorspace_fragment>
        }` }));
    this.sea.name = 'Sea'; this.sea.frustumCulled = false; this.sea.position.y = SEA_Y;
    this.root.add(this.sky, this.sea);
    const stone = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.kind(columnGeometry(34, false), stone, 'Standing columns', 21, 17, 40, -4, 5, [.8, 1.25]);
    this.kind(columnGeometry(24, true), stone, 'Broken columns', 17, 15, 48, -7, 2, [.7, 1.3]);
    this.kind(templeGeometry(), stone, 'Drowned temple', 96, 34, 40, -3, 2, [1, 1.5]);
    this.kind(rockGeometry(), stone, 'Sea rocks', 26, 13, 70, -1, 1, [.8, 2.4]);
  }

  private kind(geometry: THREE.BufferGeometry, material: THREE.Material, name: string, every: number, near: number, wide: number, low: number, high: number, size: [number, number]): void {
    const count = Math.ceil(420 / every) + 2, mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.name = name; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = false;
    this.root.add(mesh);
    this.kinds.push({ mesh, every, ahead: 340, near, wide, low, high, size, first: -1e9, place: [] });
  }

  reset(origin: number, s: number): void {
    this.origin = origin; this.glare = 0;
    for (const kind of this.kinds) kind.first = -1e9;
    this.update(0, s);
  }

  update(dt: number, s: number): void {
    this.night.uTime.value += dt;
    this.night.uFlash.value = this.glare;
    for (const kind of this.kinds) {
      const first = Math.floor((s - 60) / kind.every);
      if (first === kind.first) continue;
      kind.first = first;
      const count = kind.mesh.count;
      for (let i = 0; i < count; i++) {
        const cell = first + i, slot = wrap(cell, count);
        // (the same ruin every time this stretch comes by: its cell is its seed)
        const dice = new Dice(cell * 7919 + kind.every * 104729 + 17); dice.next(); dice.next();
        const side = dice.sign(), x = side * (kind.near + dice.next() ** 1.6 * kind.wide), size = dice.range(...kind.size);
        _p.set(this.origin + x, SEA_Y + dice.range(kind.low, kind.high), -(cell + dice.next() * .8) * kind.every);
        _q.setFromEuler(_e.set(dice.range(-.09, .09), dice.range(0, Math.PI * 2), dice.range(-.09, .09)));
        kind.mesh.setMatrixAt(slot, _m.compose(_p, _q, _s.setScalar(size)));
      }
      kind.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** The sky and the sea go with the lens. */
  present(x: number, s: number): void {
    this.sky.position.set(x, 0, -s); this.sea.position.set(x, SEA_Y, -s);
  }

  dispose(): void { this.root.removeFromParent(); disposeTree(this.root); }
}

function columnGeometry(height: number, broken: boolean): THREE.BufferGeometry {
  const kit = new Kit(new Dice(height * 31)), dice = new Dice(height), pale = 0x6f7d92, dark = 0x4a566f;
  kit.block(5, 1.6, 5, .3, dark, { y: .8 }).tube(2.05, 2.2, .8, 14, pale, { y: 2 });
  const drums = Math.floor(height / 3.2);
  for (let i = 0; i < drums; i++) {
    const r = 1.75 - i * .035, tilt = broken && i === drums - 1 ? .14 : 0;
    kit.tube(r - .03, r, 3.1, 14, i % 2 ? pale : 0x657389, { x: dice.range(-.07, .07), y: 3.9 + i * 3.2, z: dice.range(-.07, .07), ry: dice.range(0, 1), rz: tilt }, .1);
    for (let j = 0; j < 7; j++) { const a = j / 7 * Math.PI * 2; kit.box(.18, 3, .12, dark, { x: Math.cos(a) * r, y: 3.9 + i * 3.2, z: Math.sin(a) * r, ry: -a + Math.PI / 2 }); }
  }
  const top = 2.4 + drums * 3.2;
  if (!broken) kit.tube(2.2, 1.6, 1, 14, pale, { y: top + .5 }).block(4.6, .9, 4.6, .16, pale, { y: top + 1.4 });
  else kit.block(1.7, 1.3, 1.5, .3, dark, { x: .5, y: top + .3, z: .2, rz: .5 });
  return kit.build();
}

function templeGeometry(): THREE.BufferGeometry {
  const kit = new Kit(new Dice(4242)), pale = 0x6f7d92, dark = 0x48536c;
  kit.block(26, 5, 14, .6, dark, { y: 2.5 }).block(23, 1.4, 12, .3, pale, { y: 5.6 });
  for (let i = 0; i < 5; i++) for (const z of [-4.4, 4.4]) {
    if (i === 3 && z > 0) { kit.tube(1.2, 1.35, 6, 12, pale, { x: -9 + i * 4.5, y: 9.2, z, rz: .08 }); continue; }
    kit.tube(1.15, 1.35, 15, 12, pale, { x: -9 + i * 4.5, y: 13.7, z }, .08).block(3, .8, 3, .15, pale, { x: -9 + i * 4.5, y: 21.6, z });
  }
  kit.block(17, 2, 12, .3, pale, { x: -3, y: 23 }).block(16, 1, 11, .2, dark, { x: -3, y: 24.4 });
  kit.add(new THREE.CylinderGeometry(8.6, 8.6, 11, 3), pale, { x: -3, y: 26.6, rx: Math.PI / 2, ry: 0, sz: .42 });
  return kit.build();
}

function rockGeometry(): THREE.BufferGeometry {
  const kit = new Kit(new Dice(88)), dice = new Dice(5150);
  for (let i = 0; i < 6; i++) kit.add(new THREE.DodecahedronGeometry(dice.range(1.6, 3.6), 0), 0x36425a,
    { x: dice.range(-4, 4), y: dice.range(-1, 1.6), z: dice.range(-3, 3), rx: dice.range(0, 3), ry: dice.range(0, 3), sy: dice.range(.6, 1.4) }, .15);
  return kit.build();
}

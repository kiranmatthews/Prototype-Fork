import * as THREE from 'three';
import { acquireStageNoise, releaseStageNoise, STAGE_FRAGMENT_COMMON, STAGE_VERTEX_COMMON,
  type StageUniforms } from './calderaLava';

// THE CRATER. Everything here is far scenery in the world group: it never
// collides, never casts into the shadow map and lights itself (lava from below,
// a smothered sun from above), so turning the hull cannot relight it. A few
// draw calls in all: the sky, the crater wall, the spires, the embers.

const visualOnly = <T extends THREE.Object3D>(object: T, name: string): T => {
  object.name = name;
  object.userData.solidSurface = 'none'; object.userData.visualOnly = true; object.userData.noShadow = true;
  object.matrixAutoUpdate = false;
  object.frustumCulled = false;
  return object;
};

/** Deterministic hash noise for the rock builders (no Math.random: a level builds the same every time). */
export function rockNoise(seed: number): (x: number, y: number, z: number) => number {
  const hash = (x: number, y: number, z: number): number => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ seed;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const smooth = (t: number): number => t * t * (3 - 2 * t);
  return (x, y, z) => {
    const x0 = Math.floor(x), y0 = Math.floor(y), z0 = Math.floor(z);
    const fx = smooth(x - x0), fy = smooth(y - y0), fz = smooth(z - z0);
    let value = 0;
    for (let i = 0; i < 8; i++) {
      const ix = i & 1, iy = (i >> 1) & 1, iz = (i >> 2) & 1;
      value += hash(x0 + ix, y0 + iy, z0 + iz) * (ix ? fx : 1 - fx) * (iy ? fy : 1 - fy) * (iz ? fz : 1 - fz);
    }
    return value;
  };
}

/** Rock that shades itself: a facet's own normal against the sky above and the lake below. */
export function createRockMaterial(stage: StageUniforms, options: { glow?: number; rim?: number } = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...stage, uGlow: { value: options.glow ?? 1 }, uRim: { value: options.rim ?? 0.5 } },
    vertexColors: true,
    vertexShader: /* glsl */ `
${STAGE_VERTEX_COMMON}
attribute float aSeam;
varying vec3 vColor;
varying float vSeam;
void main() {
  vWorld = stageWorld(position);
  vWorldNormal = stageNormal(normal);
  vColor = color;
  vSeam = aSeam;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
}`,
    fragmentShader: /* glsl */ `
${STAGE_FRAGMENT_COMMON}
uniform float uGlow;
uniform float uRim;
varying vec3 vColor;
varying float vSeam;
void main() {
  vec3 n = normalize(vWorldNormal);
  vec3 view = normalize(uEye - vWorld);
  // Smothered sun from high behind the camera's left; lava light from below, strongest near the lake.
  float sun = max(dot(n, normalize(vec3(-0.35, 0.8, 0.5))), 0.0);
  float under = max(-n.y * 0.75 + 0.35, 0.0) * clamp(1.0 - vWorld.y / 95.0, 0.12, 1.0);
  float sky = 0.5 + 0.5 * n.y;
  vec3 light = vec3(1.0, 0.80, 0.62) * sun * 0.85
    + vec3(1.0, 0.36, 0.08) * under * (0.8 + 0.7 * uHeat)
    + vec3(0.30, 0.20, 0.24) * sky * 0.55;
  vec3 color = vColor * light;
  // Molten seams: authored per vertex, breathing slowly.
  float pulse = 0.72 + 0.28 * sin(uTime * 1.7 + vWorld.y * 0.21 + vWorld.x * 0.13);
  float seam = smoothstep(0.35, 1.0, vSeam);
  color += mix(vec3(1.0, 0.22, 0.02), vec3(1.0, 0.78, 0.30), seam * seam) * seam * pulse * uGlow * (1.1 + 1.3 * uHeat);
  float rim = pow(1.0 - clamp(dot(view, n), 0.0, 1.0), 3.0);
  color += vec3(1.0, 0.33, 0.07) * rim * uRim * clamp(1.0 - vWorld.y / 120.0, 0.2, 1.0);
  gl_FragColor = vec4(stageFog(color, vWorld), 1.0);
}`,
  });
}

/** Give every triangle its own three vertices and one normal: chiselled stone, not putty. */
export function facet(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  if (flat !== geometry) geometry.dispose();
  flat.computeVertexNormals();
  return flat;
}

interface RockPaint { base: THREE.Color; dark: THREE.Color; seamBelow?: number; seamNoise?: number; }

/** Colour and seam attributes from height and noise. Call after displacing, before faceting. */
export function paintRock(geometry: THREE.BufferGeometry, noise: (x: number, y: number, z: number) => number, paint: RockPaint): void {
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3), seams = new Float32Array(position.count);
  const c = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const grain = noise(x * 0.07, y * 0.16, z * 0.07);
    c.copy(paint.dark).lerp(paint.base, 0.25 + grain * 0.75);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    const vein = noise(x * 0.045 + 11, y * 0.05, z * 0.045 + 5);
    const ridge = 1 - Math.abs(vein * 2 - 1);
    const low = paint.seamBelow === undefined ? 0 : THREE.MathUtils.clamp(1 - y / paint.seamBelow, 0, 1);
    seams[i] = THREE.MathUtils.clamp((ridge - 0.9) * 10 * (paint.seamNoise ?? 0.6) + low * low * 0.85 * ridge, 0, 1);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSeam', new THREE.BufferAttribute(seams, 1));
}

function createSky(stage: StageUniforms): THREE.Mesh {
  const geometry = new THREE.SphereGeometry(1150, 40, 20);
  const noise = acquireStageNoise();
  const material = new THREE.ShaderMaterial({
    uniforms: { ...stage, uNoise: { value: noise } },
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: /* glsl */ `
uniform mat4 uRaft;
uniform vec3 uEye;
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  // The dome is centred on the lens in the world, so no draw distance ever shows its edge.
  vec4 world = vec4(position + uEye, 1.0);
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * world;
  gl_Position.z = gl_Position.w * 0.99999;
}`,
    fragmentShader: /* glsl */ `
uniform sampler2D uNoise;
uniform float uTime;
uniform float uHeat;
uniform vec3 uFogColor;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float up = clamp(d.y, -0.2, 1.0);
  // Night above, furnace at the rim.
  vec3 zenith = vec3(0.020, 0.012, 0.035);
  vec3 mid = vec3(0.16, 0.045, 0.06);
  vec3 horizon = vec3(0.95, 0.30, 0.07) * (0.75 + 0.5 * uHeat);
  vec3 color = mix(mid, zenith, smoothstep(0.08, 0.75, up));
  color = mix(horizon, color, smoothstep(-0.05, 0.34, up));
  // Ash cloud: two drifting layers on a flattened dome.
  vec2 uv = d.xz / (abs(d.y) + 0.28);
  float c1 = texture2D(uNoise, uv * 0.16 + vec2(uTime * 0.0040, uTime * 0.0016)).r;
  float c2 = texture2D(uNoise, uv * 0.41 - vec2(uTime * 0.0065, -uTime * 0.0030)).r;
  float cloud = smoothstep(0.42, 0.78, c1 * 0.65 + c2 * 0.45) * smoothstep(-0.02, 0.22, up);
  vec3 lit = mix(vec3(0.05, 0.022, 0.03), vec3(0.62, 0.17, 0.05) * (0.7 + 0.6 * uHeat), pow(1.0 - up, 3.0));
  color = mix(color, lit, cloud * 0.86);
  // A smothered sun, high and behind: something bigger than the colossus still exists.
  vec3 sunDir = normalize(vec3(-0.35, 0.8, 0.5));
  float s = max(dot(d, sunDir), 0.0);
  color += vec3(1.0, 0.62, 0.36) * (pow(s, 600.0) * 1.6 + pow(s, 24.0) * 0.22) * (1.0 - cloud * 0.8);
  // Stars through the gaps.
  float star = texture2D(uNoise, d.xz * 3.1 + d.y).g;
  color += vec3(0.9, 0.8, 0.7) * smoothstep(0.985, 1.0, star) * (1.0 - cloud) * smoothstep(0.35, 0.8, up) * 0.6;
  color = mix(color, uFogColor + horizon * 0.25, smoothstep(0.03, -0.08, d.y));
  gl_FragColor = vec4(color, 1.0);
}`,
  });
  const mesh = visualOnly(new THREE.Mesh(geometry, material), 'Caldera sky');
  mesh.renderOrder = -10;
  return mesh;
}

/** The crater wall: a ring of cliffs with a broken skyline and lava falls bleeding down its seams. */
function createCraterWall(stage: StageUniforms, radius: number): THREE.Mesh {
  const noise = rockNoise(0x51ed27);
  const around = 120, up = 9;
  const geometry = new THREE.BufferGeometry();
  const positions: number[] = [], indices: number[] = [];
  for (let j = 0; j <= up; j++) for (let i = 0; i <= around; i++) {
    const a = (i / around) * Math.PI * 2, v = j / up;
    const wrap = i === around ? 0 : i;
    const wa = (wrap / around) * Math.PI * 2;
    const cx = Math.cos(wa) * 9, cz = Math.sin(wa) * 9;
    const skyline = 95 + noise(cx + 40, 0, cz + 40) * 120 + noise(cx * 3.1, 5, cz * 3.1) * 46;
    const bulge = noise(cx * 2.2, v * 3, cz * 2.2) - 0.5;
    const r = radius + (1 - v) * -34 + v * 46 + bulge * 58 + Math.sin(v * Math.PI) * 14;
    const y = -8 + v * v * skyline + (v > 0.94 ? noise(cx * 6, 9, cz * 6) * 30 : 0);
    positions.push(Math.cos(a) * r, y, Math.sin(a) * r);
  }
  for (let j = 0; j < up; j++) for (let i = 0; i < around; i++) {
    const a = j * (around + 1) + i, b = a + 1, c = a + around + 1, d = c + 1;
    // Seen from inside the ring.
    indices.push(a, b, c, b, d, c);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  paintRock(geometry, noise, { base: new THREE.Color('#5a3a36'), dark: new THREE.Color('#1c1113'), seamBelow: 50, seamNoise: 0.9 });
  const mesh = visualOnly(new THREE.Mesh(facet(geometry), createRockMaterial(stage, { glow: 1.0, rim: 0.25 })), 'Crater wall');
  return mesh;
}

/** Basalt spires standing in the lake between the fight and the crater wall: depth, and something to measure him by. */
function createSpires(stage: StageUniforms): THREE.Mesh {
  const noise = rockNoise(0x2b7e15);
  const parts: THREE.BufferGeometry[] = [];
  const spots: [number, number, number, number][] = [
    // x, z, height, girth
    [-118, -96, 74, 17], [132, -74, 58, 14], [-176, 12, 96, 22], [168, 44, 70, 18],
    [-92, 128, 44, 13], [104, 150, 62, 16], [-40, -208, 120, 26], [64, -186, 88, 20],
    [214, -146, 104, 24], [-228, -120, 112, 25], [-150, 190, 66, 17], [12, 236, 82, 20],
    [236, 150, 92, 22], [-250, 70, 78, 19],
  ];
  for (const [x, z, height, girth] of spots) {
    const spire = new THREE.CylinderGeometry(girth * 0.22, girth, height, 7, 6, false);
    const position = spire.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      const px = position.getX(i), py = position.getY(i) + height / 2, pz = position.getZ(i);
      const lean = py / height;
      const n = noise((px + x) * 0.09, py * 0.06, (pz + z) * 0.09) - 0.5;
      const swell = 1 + n * 0.75 + Math.sin(lean * 7 + x) * 0.08;
      position.setXYZ(i, x + px * swell + lean * lean * girth * 0.5 * Math.sin(x * 0.3),
        py - 7 + n * 5, z + pz * swell + lean * lean * girth * 0.5 * Math.cos(z * 0.3));
    }
    parts.push(spire);
  }
  const merged = mergeGeometries(parts);
  paintRock(merged, noise, { base: new THREE.Color('#4f3531'), dark: new THREE.Color('#150d0f'), seamBelow: 22, seamNoise: 0.75 });
  return visualOnly(new THREE.Mesh(facet(merged), createRockMaterial(stage, { glow: 1.0, rim: 0.45 })), 'Lake spires');
}

/** Minimal position-only merge (the builders here add colour afterwards). */
export function mergeGeometries(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let count = 0;
  const flat = parts.map(part => {
    const g = part.index ? part.toNonIndexed() : part;
    if (g !== part) part.dispose();
    count += g.getAttribute('position').count;
    return g;
  });
  const positions = new Float32Array(count * 3);
  let offset = 0;
  for (const g of flat) {
    const array = g.getAttribute('position').array as Float32Array;
    positions.set(array, offset); offset += array.length;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return merged;
}

/** Embers: one draw call, animated entirely in the vertex shader. */
function createEmbers(stage: StageUniforms, count: number): THREE.Points {
  const seeds = new Float32Array(count * 4), positions = new Float32Array(count * 3);
  let s = 0x1234abcd;
  const random = (): number => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; };
  for (let i = 0; i < count; i++) {
    const a = random() * Math.PI * 2, r = 6 + Math.sqrt(random()) * 190;
    positions[i * 3] = Math.cos(a) * r; positions[i * 3 + 1] = 0; positions[i * 3 + 2] = Math.sin(a) * r;
    seeds[i * 4] = random(); seeds[i * 4 + 1] = random(); seeds[i * 4 + 2] = random(); seeds[i * 4 + 3] = random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
  const material = new THREE.ShaderMaterial({
    uniforms: { ...stage },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
uniform mat4 uRaft;
uniform float uTime;
uniform float uHeat;
uniform float uViewport;
attribute vec4 aSeed;
varying float vLife;
void main() {
  float span = 7.0 + aSeed.x * 9.0;
  float life = fract(uTime / span + aSeed.y);
  vec3 p = position;
  p.y = life * (38.0 + aSeed.z * 70.0);
  p.x += sin(uTime * (0.4 + aSeed.w) + aSeed.x * 40.0) * (3.0 + life * 9.0) + life * 14.0 * (aSeed.z - 0.5);
  p.z += cos(uTime * (0.3 + aSeed.x) + aSeed.w * 40.0) * (3.0 + life * 9.0);
  vLife = life;
  vec4 view = viewMatrix * modelMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * view;
  gl_PointSize = (uViewport / 1080.0) * (0.55 + aSeed.w * 0.9) * (1.0 - life * 0.6) * (0.8 + 0.5 * uHeat) * 300.0 / max(1.0, -view.z);
}`,
    fragmentShader: /* glsl */ `
varying float vLife;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = dot(c, c) * 4.0;
  if (d > 1.0) discard;
  float fade = smoothstep(0.0, 0.08, vLife) * (1.0 - vLife);
  gl_FragColor = vec4(mix(vec3(1.0, 0.75, 0.3), vec3(1.0, 0.22, 0.03), vLife) * (1.0 - d) * fade * 1.5, 1.0);
}`,
  });
  return visualOnly(new THREE.Points(geometry, material), 'Caldera embers');
}

export interface CalderaStage {
  readonly group: THREE.Group;
  dispose(): void;
}

export function createCalderaStage(stage: StageUniforms, lakeRadius: number): CalderaStage {
  const group = new THREE.Group();
  group.name = 'Caldera scenery';
  group.matrixAutoUpdate = false;
  const sky = createSky(stage), wall = createCraterWall(stage, lakeRadius), spires = createSpires(stage);
  const embers = createEmbers(stage, 520);
  group.add(sky, wall, spires, embers);
  return {
    group,
    dispose(): void {
      for (const mesh of [sky, wall, spires, embers]) {
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      }
      releaseStageNoise();
    },
  };
}

import * as THREE from 'three';

// THE LAKE. One height field, evaluated twice: here on the CPU for the hull's
// buoyancy and for what burns, and in the vertex shader for what is drawn. The
// two must agree, so the swell is a handful of plain sines and the shocks are a
// small fixed set of expanding rings; both sides read the same numbers.

export interface StageUniforms {
  /** world <- pipe: the hull's pose. World-space shading undoes the draw transform with it. */
  uRaft: { value: THREE.Matrix4 };
  uTime: { value: number };
  /** World position of the lens, for fog and rim light that do not turn with the hull. */
  uEye: { value: THREE.Vector3 };
  uFogColor: { value: THREE.Color };
  uFogDensity: { value: number };
  /** 0 calm .. 1 full fury: lava brightness, ember rate and sky glow follow it. */
  uHeat: { value: number };
  /** Height of the drawing buffer in pixels: point sprites are sized against it. */
  uViewport: { value: number };
}

export function createStageUniforms(): StageUniforms {
  return {
    uRaft: { value: new THREE.Matrix4() },
    uTime: { value: 0 },
    uEye: { value: new THREE.Vector3() },
    uFogColor: { value: new THREE.Color('#2a0d0a') },
    uFogDensity: { value: 0.0021 },
    uHeat: { value: 0.35 },
    uViewport: { value: 1080 },
  };
}

/** GLSL shared by every material of the world group: true world position/normal and the lake's fog. */
export const STAGE_VERTEX_COMMON = /* glsl */ `
uniform mat4 uRaft;
varying vec3 vWorld;
varying vec3 vWorldNormal;
vec3 stageWorld(vec3 p) { return (uRaft * modelMatrix * vec4(p, 1.0)).xyz; }
vec3 stageNormal(vec3 n) { return normalize(mat3(uRaft) * mat3(modelMatrix) * n); }
`;

export const STAGE_FRAGMENT_COMMON = /* glsl */ `
uniform vec3 uEye;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uHeat;
uniform float uTime;
varying vec3 vWorld;
varying vec3 vWorldNormal;
// Smoke that thickens with distance and thins with height: the crater floor is the murkiest air.
vec3 stageFog(vec3 color, vec3 world) {
  float d = distance(uEye, world);
  float lift = clamp(1.0 - world.y / 150.0, 0.25, 1.0);
  float f = 1.0 - exp(-d * uFogDensity * lift);
  vec3 glow = uFogColor + vec3(0.30, 0.085, 0.02) * (0.55 + 0.45 * uHeat) * clamp(1.0 - world.y / 60.0, 0.0, 1.0);
  return mix(color, glow, clamp(f, 0.0, 1.0));
}
`;

const SWELLS = [
  // direction x, z; wavelength; amplitude; speed; phase
  { dx: 0.8, dz: 0.6, length: 46, amplitude: 0.2, speed: 5, phase: 0.4 },
  { dx: -0.3, dz: 0.954, length: 29, amplitude: 0.11, speed: 3.6, phase: 2.1 },
  { dx: 0.954, dz: -0.3, length: 84, amplitude: 0.3, speed: 7.5, phase: 4.4 },
] as const;

export const MAX_LAVA_RINGS = 4;
const RING_SPEED = 15, RING_WIDTH = 5.5, RING_LIFE = 3.4;
/** The hull stills the lake along its whole length: full shelter this near its keel line, none beyond the second distance. */
const SHELTER_NEAR = 11, SHELTER_FAR = 36;
/** The most swell (as a multiple of the calm lake's) and the share of a shock that reach the hull. */
const SHELTERED_SWELL = 0.9, SHELTERED_RING = 0.14;

interface Ring { x: number; z: number; age: number; amplitude: number; }

export class LavaField {
  time = 0;
  /** Extra swell: 0 the still lake of the opening, 1 the storm of the last round. */
  storm = 0;
  private readonly rings: Ring[] = [];
  readonly ringUniform: THREE.Vector4[] = Array.from({ length: MAX_LAVA_RINGS }, () => new THREE.Vector4(0, 0, -1, 0));
  readonly swellScale = { value: 1 };
  /**
   * Where the hull floats (world x, z) and how much swell and shock survive under it. A storm may
   * throw waves as tall as the pipe's walls at the crater; what reaches the trough is always a lake
   * the hull can ride, so lava only ever comes aboard where a blow puts an end under.
   */
  readonly shelter = new THREE.Vector4(0, 0, 1, 1);
  /** The hull's keel line on the lake: its heading (world x, z) and half its length. */
  readonly shelterAxis = new THREE.Vector3(1, 0, 24);

  reset(): void {
    this.time = 0; this.storm = 0; this.rings.length = 0;
    this.publish();
  }

  /** A shock spreading over the lake from a blow or a splash. */
  ring(x: number, z: number, amplitude: number): void {
    if (this.rings.length >= MAX_LAVA_RINGS) this.rings.shift();
    this.rings.push({ x, z, age: 0, amplitude });
  }

  step(dt: number): void {
    this.time += dt;
    for (const ring of this.rings) ring.age += dt;
    while (this.rings.length && this.rings[0].age > RING_LIFE * 2.2) this.rings.shift();
    this.publish();
  }

  private publish(): void {
    this.swellScale.value = 1 + this.storm * 5.5;
    this.shelter.z = Math.min(1, SHELTERED_SWELL / this.swellScale.value);
    this.shelter.w = SHELTERED_RING;
    for (let i = 0; i < MAX_LAVA_RINGS; i++) {
      const ring = this.rings[i];
      if (ring) this.ringUniform[i].set(ring.x, ring.z, ring.age, ring.amplitude);
      else this.ringUniform[i].set(0, 0, -1, 0);
    }
  }

  /** Lava height under a world point, now. */
  readonly height = (x: number, z: number): number => {
    const shelter = this.shelter, axis = this.shelterAxis;
    const rx = x - shelter.x, rz = z - shelter.y;
    const s = THREE.MathUtils.clamp(rx * axis.x + rz * axis.y, -axis.z, axis.z);
    const t = THREE.MathUtils.clamp((Math.hypot(rx - axis.x * s, rz - axis.y * s) - SHELTER_NEAR) / (SHELTER_FAR - SHELTER_NEAR), 0, 1);
    const open = t * t * (3 - 2 * t);
    let h = 0;
    const scale = this.swellScale.value * (shelter.z + (1 - shelter.z) * open);
    for (const w of SWELLS) {
      const k = (Math.PI * 2) / w.length;
      h += w.amplitude * scale * Math.sin(k * (w.dx * x + w.dz * z - w.speed * this.time) + w.phase);
    }
    const shock = shelter.w + (1 - shelter.w) * open;
    for (const ring of this.rings) {
      const r = Math.hypot(x - ring.x, z - ring.z);
      const q = (r - RING_SPEED * ring.age) / RING_WIDTH;
      h += ring.amplitude * shock * Math.exp(-q * q) * Math.exp(-ring.age / RING_LIFE) * Math.min(1, ring.age * 6);
    }
    return h;
  };
}

/** GLSL twin of LavaField.height. */
const LAVA_HEIGHT_GLSL = /* glsl */ `
uniform float uSwell;
uniform float uLavaTime;
uniform vec4 uRings[${MAX_LAVA_RINGS}];
uniform vec4 uShelter;
uniform vec3 uShelterAxis;
float lavaSwell(vec2 p, vec2 dir, float len, float amp, float speed, float phase) {
  return amp * sin(6.2831853 / len * (dot(dir, p) - speed * uLavaTime) + phase);
}
float lavaHeight(vec2 p) {
  vec2 keel = p - uShelter.xy;
  keel -= uShelterAxis.xy * clamp(dot(keel, uShelterAxis.xy), -uShelterAxis.z, uShelterAxis.z);
  float open = smoothstep(${SHELTER_NEAR.toFixed(1)}, ${SHELTER_FAR.toFixed(1)}, length(keel));
  float h = 0.0;
${SWELLS.map(w => `  h += lavaSwell(p, vec2(${w.dx.toFixed(3)}, ${w.dz.toFixed(3)}), ${w.length.toFixed(1)}, ${w.amplitude.toFixed(3)}, ${w.speed.toFixed(2)}, ${w.phase.toFixed(2)});`).join('\n')}
  h *= uSwell * mix(uShelter.z, 1.0, open);
  float shock = mix(uShelter.w, 1.0, open);
  for (int i = 0; i < ${MAX_LAVA_RINGS}; i++) {
    vec4 ring = uRings[i];
    if (ring.z < 0.0) continue;
    float q = (distance(p, ring.xy) - ${RING_SPEED.toFixed(1)} * ring.z) / ${RING_WIDTH.toFixed(1)};
    h += ring.w * shock * exp(-q * q) * exp(-ring.z / ${RING_LIFE.toFixed(1)}) * min(1.0, ring.z * 6.0);
  }
  return h;
}
`;

/** A small tiling value-noise sheet: the crust is three cheap fetches of it, never a shader loop. */
function createNoiseTexture(size = 256): THREE.DataTexture {
  let seed = 0x9e3779b9;
  const random = (): number => {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    return ((seed >>> 0) % 100000) / 100000;
  };
  const lattice = (cells: number): Float32Array => {
    const values = new Float32Array(cells * cells);
    for (let i = 0; i < values.length; i++) values[i] = random();
    return values;
  };
  const sample = (grid: Float32Array, cells: number, u: number, v: number): number => {
    const x = u * cells, y = v * cells;
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = x - x0, fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const at = (ix: number, iy: number): number => grid[((iy % cells + cells) % cells) * cells + ((ix % cells + cells) % cells)];
    const a = at(x0, y0), b = at(x0 + 1, y0), c = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
  const octaves = [4, 8, 16, 32, 64].map(cells => ({ cells, grid: lattice(cells) }));
  const cellPoints = Array.from({ length: 36 }, () => [random(), random()] as const);
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size;
    let fbm = 0, weight = 0.5, total = 0;
    for (const octave of octaves) { fbm += sample(octave.grid, octave.cells, u, v) * weight; total += weight; weight *= 0.5; }
    fbm /= total;
    // Tiling cell borders: the plates of a cooling crust.
    let nearest = 9, second = 9;
    for (const [px, py] of cellPoints) {
      let dx = Math.abs(u - px), dy = Math.abs(v - py);
      dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy);
      const d = Math.hypot(dx, dy);
      if (d < nearest) { second = nearest; nearest = d; } else if (d < second) second = d;
    }
    const crack = Math.min(1, (second - nearest) * 9);
    const i = (y * size + x) * 4;
    data[i] = Math.round(fbm * 255);
    data[i + 1] = Math.round(crack * 255);
    data[i + 2] = Math.round(sample(octaves[1].grid, 8, u + 0.37, v + 0.11) * 255);
    data[i + 3] = 255;
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

let sharedNoise: THREE.DataTexture | null = null;
let sharedNoiseUsers = 0;
export function acquireStageNoise(): THREE.DataTexture {
  sharedNoise ??= createNoiseTexture();
  sharedNoiseUsers++;
  return sharedNoise;
}
export function releaseStageNoise(): void {
  if (--sharedNoiseUsers > 0 || !sharedNoise) return;
  sharedNoise.dispose(); sharedNoise = null; sharedNoiseUsers = 0;
}

export interface LavaLake {
  readonly mesh: THREE.Mesh;
  dispose(): void;
}

/** The drawn lake: a disc dense near its middle, where the hull and the colossus disturb it. */
export function createLavaLake(field: LavaField, stage: StageUniforms, radius: number): LavaLake {
  const rings = 56, spokes = 96;
  const positions = new Float32Array((rings * spokes + 1) * 3);
  const indices: number[] = [];
  let p = 3; // vertex 0 is the centre
  for (let r = 1; r <= rings; r++) {
    // Rings crowd toward the centre: wave detail where the play is, a few broad bands at the shore.
    const t = r / rings, distance = radius * (0.12 * t + 0.88 * t * t * t);
    for (let s = 0; s < spokes; s++) {
      const a = (s + (r % 2) * 0.5) / spokes * Math.PI * 2;
      positions[p++] = Math.cos(a) * distance; positions[p++] = 0; positions[p++] = Math.sin(a) * distance;
    }
  }
  const at = (r: number, s: number): number => 1 + (r - 1) * spokes + ((s % spokes) + spokes) % spokes;
  for (let s = 0; s < spokes; s++) indices.push(0, at(1, s + 1), at(1, s));
  for (let r = 1; r < rings; r++) for (let s = 0; s < spokes; s++) {
    // Alternate rings are offset by half a spoke, so the strip is a row of near-equilateral triangles.
    const shift = r % 2 ? 1 : 0;
    const a = at(r, s), b = at(r, s + 1), c = at(r + 1, s + shift), d = at(r + 1, s + shift - 1);
    indices.push(a, b, c, a, c, d);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), radius + 20);
  const noise = acquireStageNoise();
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...stage,
      uSwell: field.swellScale,
      uLavaTime: { value: 0 },
      uRings: { value: field.ringUniform },
      uShelter: { value: field.shelter }, uShelterAxis: { value: field.shelterAxis },
      uNoise: { value: noise },
    },
    vertexShader: /* glsl */ `
${STAGE_VERTEX_COMMON}
${LAVA_HEIGHT_GLSL}
varying float vCrest;
void main() {
  vec3 p = position;
  float h = lavaHeight(p.xz);
  p.y += h;
  // Slope from two more taps of the same field: the crests catch the glow.
  float e = 1.5;
  vec3 n = normalize(vec3(h - lavaHeight(p.xz + vec2(e, 0.0)), e, h - lavaHeight(p.xz + vec2(0.0, e))));
  vCrest = h;
  vWorld = p;
  vWorldNormal = n;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.0);
}`,
    fragmentShader: /* glsl */ `
${STAGE_FRAGMENT_COMMON}
uniform sampler2D uNoise;
uniform float uLavaTime;
varying float vCrest;
void main() {
  vec2 p = vWorld.xz;
  float t = uLavaTime;
  // Two crust sheets sliding over each other, warped by a slow third fetch.
  vec3 warp = texture2D(uNoise, p * 0.0031 + vec2(t * 0.004, -t * 0.003)).rgb;
  vec2 flow = (warp.rb - 0.5) * 14.0;
  vec3 a = texture2D(uNoise, (p + flow) * 0.011 + vec2(t * 0.011, t * 0.006)).rgb;
  vec3 b = texture2D(uNoise, (p - flow * 0.6) * 0.027 - vec2(t * 0.017, -t * 0.012)).rgb;
  float plates = a.g * (0.55 + 0.45 * b.g);
  // Mostly dark crust; the seams between plates run molten and the swell's crests tear it open.
  float seam = 1.0 - smoothstep(0.02, 0.2 + 0.12 * uHeat, plates + (a.r - 0.5) * 0.16);
  float open = smoothstep(0.66, 0.92, warp.g + (b.r - 0.5) * 0.3) * (0.3 + 0.3 * uHeat);
  float heat = clamp(seam + open + smoothstep(0.5, 1.8, vCrest) * 0.5, 0.0, 1.0);
  heat *= 0.72 + 0.28 * uHeat;
  vec3 cold = mix(vec3(0.040, 0.014, 0.014), vec3(0.150, 0.052, 0.040), a.r * (0.4 + 0.6 * b.g));
  // Embers under the crust: a dull red everywhere, so the lake never reads as black water.
  cold += vec3(0.17, 0.030, 0.007) * (1.0 - plates) * (0.45 + 0.55 * uHeat);
  vec3 hot = mix(vec3(0.95, 0.20, 0.02), vec3(1.0, 0.72, 0.22), heat * heat);
  vec3 color = mix(cold, hot, heat * heat * (3.0 - 2.0 * heat));
  // Glancing light off the swell, so the surface reads as a surface from the low camera.
  vec3 view = normalize(uEye - vWorld);
  float fresnel = pow(1.0 - clamp(dot(view, vWorldNormal), 0.0, 1.0), 3.0);
  color += vec3(0.9, 0.30, 0.08) * fresnel * (0.14 + 0.3 * uHeat);
  gl_FragColor = vec4(stageFog(color, vWorld), 1.0);
}`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Caldera lava lake';
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.userData.solidSurface = 'none'; mesh.userData.visualOnly = true; mesh.userData.noShadow = true;
  mesh.onBeforeRender = () => { material.uniforms.uLavaTime.value = field.time; };
  return {
    mesh,
    dispose(): void { geometry.dispose(); material.dispose(); releaseStageNoise(); },
  };
}

export { LAVA_HEIGHT_GLSL };

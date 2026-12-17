import * as THREE from 'three';
import { acquireStageNoise, releaseStageNoise, type StageUniforms } from './calderaLava';

// SPRAY, SPARKS AND FIRE. Two draw calls for the whole fight: one pool of
// glowing points that lives in the world (lava thrown by a blow, sparks off a
// scraped hull, the light knocked out of an eye), and one sheet of fire that
// lives in the pipe (his breath down the trough).

const CAPACITY = 1600;

export interface Burst {
  count: number;
  /** Launch speed range, m/s. */
  speed: [number, number];
  /** 0 a flat ring .. 1 straight up; the throw fans between `up` and the horizontal. */
  up: number;
  /** Metres of scatter round the origin. */
  scatter?: number;
  size: [number, number];
  life: [number, number];
  gravity?: number;
  /** 0 lava .. 1 the cold fire of his eyes. */
  hue?: number;
  /** World direction to bias the throw along, and how hard (0..1). */
  toward?: THREE.Vector3;
  bias?: number;
  drag?: number;
}

export class CalderaEffects {
  readonly points: THREE.Points;
  private readonly position = new Float32Array(CAPACITY * 3);
  private readonly velocity = new Float32Array(CAPACITY * 3);
  /** size, hue, life remaining (0..1), spare */
  private readonly data = new Float32Array(CAPACITY * 4);
  private readonly age = new Float32Array(CAPACITY * 4);   // life, span, gravity, drag
  private readonly drawn = new Float32Array(CAPACITY * 3);
  private readonly geometry = new THREE.BufferGeometry();
  private readonly material: THREE.ShaderMaterial;
  private cursor = 0;
  private live = 0;
  private seed = 0x2f6e2b1;

  constructor(stage: StageUniforms) {
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.drawn, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('aData', new THREE.BufferAttribute(this.data, 4).setUsage(THREE.DynamicDrawUsage));
    this.material = new THREE.ShaderMaterial({
      uniforms: { ...stage },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
uniform float uViewport;
attribute vec4 aData;
varying vec3 vTint;
varying float vLife;
void main() {
  vLife = aData.z;
  // A spent droplet goes outside the picture: a point drawn at size zero is still a pixel on some GPUs.
  if (aData.z <= 0.0) { vTint = vec3(0.0); gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; return; }
  // Lava cools from white through orange to a dull red; his eye-fire from white to cyan.
  vec3 lava = mix(vec3(0.7, 0.06, 0.0), mix(vec3(1.0, 0.42, 0.05), vec3(1.0, 0.92, 0.6), smoothstep(0.55, 1.0, vLife)), smoothstep(0.0, 0.55, vLife));
  vec3 cold = mix(vec3(0.0, 0.35, 0.5), vec3(0.75, 1.0, 1.0), vLife);
  vTint = mix(lava, cold, aData.y);
  vec4 view = viewMatrix * modelMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * view;
  gl_PointSize = aData.x * (0.45 + 0.55 * vLife) * projectionMatrix[1][1] * uViewport * 0.5 / max(0.5, -view.z);
}`,
      fragmentShader: /* glsl */ `
varying vec3 vTint;
varying float vLife;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = dot(p, p);
  if (r > 1.0) discard;
  float body = (1.0 - r) * (1.0 - r);
  gl_FragColor = vec4(vTint * body * (0.35 + 1.1 * vLife), 1.0);
}`,
    });
    this.points = new THREE.Points(this.geometry, this.material);
    this.points.name = 'Caldera spray';
    this.points.userData.solidSurface = 'none'; this.points.userData.visualOnly = true; this.points.userData.noShadow = true;
    this.points.matrixAutoUpdate = false;
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    this.geometry.setDrawRange(0, 0);
  }

  private random(): number {
    let t = (this.seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Throw `count` glowing points from a world point. */
  burst(origin: THREE.Vector3, b: Burst): void {
    const scatter = b.scatter ?? 0, gravity = b.gravity ?? 26, hue = b.hue ?? 0, drag = b.drag ?? 0.35;
    for (let n = 0; n < b.count; n++) {
      const i = this.cursor++;
      if (this.cursor >= CAPACITY) { this.cursor = 0; this.live = CAPACITY; }
      const a = this.random() * Math.PI * 2;
      const lift = Math.min(1, b.up + (1 - b.up) * this.random() * this.random());
      const flat = Math.sqrt(Math.max(0, 1 - lift * lift));
      let dx = Math.cos(a) * flat, dy = lift, dz = Math.sin(a) * flat;
      if (b.toward && b.bias) {
        dx += (b.toward.x - dx) * b.bias; dy += (b.toward.y - dy) * b.bias; dz += (b.toward.z - dz) * b.bias;
        const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
      }
      const speed = b.speed[0] + (b.speed[1] - b.speed[0]) * this.random();
      this.position[i * 3] = origin.x + (this.random() - 0.5) * 2 * scatter;
      this.position[i * 3 + 1] = origin.y + (this.random() - 0.5) * scatter * 0.5;
      this.position[i * 3 + 2] = origin.z + (this.random() - 0.5) * 2 * scatter;
      this.velocity[i * 3] = dx * speed; this.velocity[i * 3 + 1] = dy * speed; this.velocity[i * 3 + 2] = dz * speed;
      const span = b.life[0] + (b.life[1] - b.life[0]) * this.random();
      this.age[i * 4] = span; this.age[i * 4 + 1] = span; this.age[i * 4 + 2] = gravity; this.age[i * 4 + 3] = drag;
      this.data[i * 4] = b.size[0] + (b.size[1] - b.size[0]) * this.random();
      this.data[i * 4 + 1] = hue; this.data[i * 4 + 2] = 1; this.data[i * 4 + 3] = 0;
    }
    if (this.live < CAPACITY) this.live = Math.max(this.live, this.cursor);
  }

  /** One fixed step of every live point. */
  step(dt: number): void {
    const p = this.position, v = this.velocity, age = this.age, data = this.data;
    for (let i = 0; i < this.live; i++) {
      const life = age[i * 4];
      if (life <= 0) continue;
      const left = life - dt;
      age[i * 4] = left;
      if (left <= 0) { data[i * 4 + 2] = 0; continue; }
      const drag = Math.exp(-age[i * 4 + 3] * dt);
      v[i * 3] *= drag; v[i * 3 + 2] *= drag;
      v[i * 3 + 1] = v[i * 3 + 1] * drag - age[i * 4 + 2] * dt;
      p[i * 3] += v[i * 3] * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += v[i * 3 + 2] * dt;
      data[i * 4 + 2] = left / age[i * 4 + 1];
    }
  }

  /** Draw the points where they are `alpha` of the way through the step just taken. */
  present(alpha: number, stepSeconds: number): void {
    const back = (1 - THREE.MathUtils.clamp(alpha, 0, 1)) * stepSeconds;
    const p = this.position, v = this.velocity, out = this.drawn;
    for (let i = 0; i < this.live * 3; i++) out[i] = p[i] - v[i] * back;
    this.geometry.setDrawRange(0, this.live);
    this.geometry.getAttribute('position').needsUpdate = true;
    this.geometry.getAttribute('aData').needsUpdate = true;
  }

  clear(): void {
    this.age.fill(0); this.data.fill(0);
    this.live = 0; this.cursor = 0;
    this.geometry.setDrawRange(0, 0);
  }

  dispose(): void { this.geometry.dispose(); this.material.dispose(); }
}

/**
 * His breath: fire poured down the trough from the far end. A few stacked sheets that follow
 * the pipe's own section, in the pipe's frame, so it stays in the trough however he holds it.
 */
export class TroughFire {
  readonly mesh: THREE.Mesh;
  /** 0 nothing .. 1 the whole trough alight. */
  strength = 0;
  /** How far the head of the fire has run from the far end toward the near one, 0..1 (and past it). */
  reach = 0;
  /** The length of trough that burns behind the head, as a share of the pipe; what lies behind that is embers. */
  band = 0.15;
  private readonly material: THREE.ShaderMaterial;

  constructor(stage: StageUniforms, pipe: { length: number; flatHalf: number; radius: number }, depth: number) {
    const half = pipe.length / 2, layers = 3, across = 14, along = 30;
    const positions: number[] = [], uvs: number[] = [], index: number[] = [];
    // The section of the pipe from wall to wall, up to the depth the fire fills.
    const section = (z: number): number => {
      const side = Math.abs(z) - pipe.flatHalf;
      if (side <= 0) return 0;
      return pipe.radius - Math.sqrt(Math.max(0, pipe.radius * pipe.radius - side * side));
    };
    const reachZ = pipe.flatHalf + Math.sqrt(Math.max(0, pipe.radius * pipe.radius - (pipe.radius - depth) ** 2));
    for (let layer = 0; layer < layers; layer++) {
      const lift = 0.25 + (layer / (layers - 1)) * depth * 0.82, first = positions.length / 3;
      for (let i = 0; i <= along; i++) for (let j = 0; j <= across; j++) {
        const u = i / along, w = j / across, z = (w * 2 - 1) * reachZ;
        positions.push(half - u * pipe.length, Math.max(section(z), 0) * 0.55 + lift * (1 - 0.45 * Math.abs(w * 2 - 1)), z);
        uvs.push(u, w);
      }
      for (let i = 0; i < along; i++) for (let j = 0; j < across; j++) {
        const a = first + i * (across + 1) + j, b = a + 1, c = a + across + 1, d = c + 1;
        index.push(a, c, b, b, c, d);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(index);
    this.material = new THREE.ShaderMaterial({
      uniforms: { uTime: stage.uTime, uNoise: { value: acquireStageNoise() }, uStrength: { value: 0 }, uReach: { value: 0 }, uBand: { value: 0.15 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
varying vec2 vUv;
varying float vHeight;
void main() {
  vUv = uv;
  vHeight = position.y;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
      fragmentShader: /* glsl */ `
uniform sampler2D uNoise;
uniform float uTime;
uniform float uStrength;
uniform float uReach;
uniform float uBand;
varying vec2 vUv;
varying float vHeight;
void main() {
  // Flames race from his mouth (u = 0) down the pipe.
  float run = vUv.x * 2.6 - uTime * 2.9;
  float a = texture2D(uNoise, vec2(run, vUv.y * 1.3 + vHeight * 0.13)).r;
  float b = texture2D(uNoise, vec2(run * 2.3 + 0.4, vUv.y * 2.9 - uTime * 0.6)).r;
  // The wave: a wall of fire at its head, a burning body the length of the band, embers behind.
  float behind = uReach - vUv.x;
  float head = smoothstep(-0.015, 0.02, behind);
  float core = 1.0 - smoothstep(uBand * 0.75, uBand * 1.25, behind);
  float wake = 1.0 - smoothstep(uBand, uBand + 0.34, behind);
  float front = 1.0 - smoothstep(0.0, uBand * 0.5, behind);
  float flame = smoothstep(0.32 - 0.22 * core, 0.86 - 0.3 * front, a * 0.62 + b * 0.5);
  float edge = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.84, vUv.y);
  float body = flame * head * edge * uStrength * (0.16 * wake + 0.84 * core);
  // Three sheets of it lie over one another: each is kept red and orange so their sum is fire, not a white card,
  // and only the head of the wave burns through to yellow.
  vec3 color = mix(vec3(0.86, 0.13, 0.015), vec3(1.0, 0.5, 0.07), flame);
  color = mix(color, vec3(1.0, 0.8, 0.36), flame * flame * front);
  gl_FragColor = vec4(color * body * (0.5 + 0.42 * front), 1.0);
}`,
    });
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.name = 'Trough fire';
    this.mesh.userData.solidSurface = 'none'; this.mesh.userData.visualOnly = true; this.mesh.userData.noShadow = true;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    // It stays visible and draws nothing until it burns: the loader then compiles its program and
    // uploads it with the rest of the scene, and the first breath does not stall a frame.
    this.mesh.geometry.setDrawRange(0, 0);
  }

  publish(): void {
    this.mesh.geometry.setDrawRange(0, this.strength > 0.004 ? Infinity : 0);
    this.material.uniforms.uStrength.value = this.strength;
    this.material.uniforms.uReach.value = this.reach;
    this.material.uniforms.uBand.value = this.band;
  }

  dispose(): void { this.mesh.geometry.dispose(); this.material.dispose(); releaseStageNoise(); }
}

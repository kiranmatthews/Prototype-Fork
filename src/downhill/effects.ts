import * as THREE from 'three';
import { DEFAULT_SKATEBOARD_SETTINGS, type SkateboardSettingsValue } from '../skateboard/settings';
import { clamp, mix, smooth } from './course';
import type { DownhillRoad } from './road';
import type { DownhillRun } from './run';
import type { DownhillRide } from './ride';
import { SkidMarks } from './skid';

/** What a ride down a road raises from it: the dust of wheels dragged sideways, the thread behind a glove, gravel
 * off the broken edge and earth where he strikes the bank.
 *
 * The game's puffs carry their colour with them. This dust lives in low sun, so it is shaded by it: gold on the
 * side the light comes from, dusk on the other and wherever a tree or a rock keeps the sun off the road, and burning
 * at the rim when he rides at the sun. It has its own pool for that, one draw however thick it is, and every flight
 * is worked out on the card from the moment it was raised. It lies low and it thins out in front of the lens, so the
 * road ahead stays open. */
const POOL = 640;
const NEVER = -1e9, REWIND = 900;
/** What a mote is made of: road dust, earth at 1 and every mixture between, a stone, or a spark. */
const DUST = 0, STONE = 2, SPARK = 3;

/** Seconds, metres, m/s. Pairs are the least and the most. */
const LOOK = Object.freeze({
  /** Motes a second from each of the two trailing wheels, and so many more for every m/s. */
  wheel: [36, 3.4] as const,
  wheelLife: [.9, 2.2] as const,
  wheelFrom: [.08, .16] as const,
  wheelTo: [.26, .54] as const,
  wheelThick: [.26, .48] as const,
  /** How much of the board's own pace a mote is dragged along with. */
  carried: [.16, .78] as const,
  /** The moment the wheels break away. */
  breakaway: 26,
  /** Motes to every metre the glove is dragged: close enough to be one thread. */
  glove: 9,
  /** From the wrist to where the fingers drag: back up the road, and out from him. */
  fingers: [.085, .05] as const,
  /** Times a second a stone under it strikes fire. */
  sparks: 1.5,
  edge: 84,
  stones: 44,
  /** The wheels catch, and a body strikes the bank: dust, and clods. */
  caught: [46, 34] as const,
  struck: [9, 9] as const,
  /** He and a cart meet: dust shaken off both, what breaks off, and sparks. */
  blow: [18, 14, 16] as const,
});

const VERTEX = /* glsl */`
attribute vec4 spawn;
attribute vec4 thrown;
attribute vec4 body;
attribute vec3 ground;
attribute vec4 seed;
uniform float time;
uniform sampler2D shade;
uniform mat4 toShade;
uniform float shaded;
varying vec2 vAt;
varying float vThick;
varying float vSpent;
varying float vHigh;
varying float vKind;
varying float vSun;
varying vec2 vSeed;
#include <packing>
#include <fog_pars_vertex>
const float TAU = 6.283185307179586;
/** 1 where the sun reaches, 0 in the shadow of a tree, a rock or himself: the same shadows that lie on the road. */
float sunAt(vec3 p) {
  vec4 q = toShade * vec4(p, 1.0);
  q.xyz /= q.w;
  if (min(q.x, q.y) < 0.0 || max(q.x, q.y) > 1.0 || q.z > 1.0) return 1.0;
  return mix(1.0, step(q.z - 0.0006, unpackRGBAToDepth(texture2D(shade, q.xy))), shaded);
}
void main() {
  float life = max(thrown.w, 0.001), age = time - spawn.w, spent = age / life;
  float on = step(0.0, age) * step(spent, 1.0);
  age = clamp(age, 0.0, life);
  bool stone = body.w > 1.5, spark = body.w > 2.5;
  float drag = stone ? 0.5 : mix(2.8, 5.0, seed.x), gone = (1.0 - exp(-drag * age)) / drag;
  vec3 at = spawn.xyz + thrown.xyz * gone;
  float size = body.x;
  if (stone) at.y -= 4.9 * age * age;
  else {
    // It bursts open, and then only spreads.
    size = mix(body.x, body.y, 1.0 - exp(-11.0 * age)) * (1.0 + 0.5 * age);
    // The air it hangs in is never quite still.
    vec3 rate = mix(vec3(0.7), vec3(1.7), seed.yzx);
    at += vec3(sin(age * rate.x + seed.y * TAU) - sin(seed.y * TAU), 0.35 * (sin(age * rate.y + seed.z * TAU) - sin(seed.z * TAU)), sin(age * rate.z + seed.w * TAU) - sin(seed.w * TAU)) * 0.22 * min(age, 1.5);
    float low = dot(at - spawn.xyz, ground), rest = size * 0.52;
    at += ground * max(0.0, rest - low);
  }
  vec3 across = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vAt = position.xy * 2.0;
  vec3 world = at + (across * vAt.x + up * vAt.y * (stone ? 1.0 : 0.74)) * size * on;
  if (spark) { // drawn out along its way
    vec3 way = normalize(thrown.xyz * exp(-drag * age) - vec3(0.0, 9.8 * age, 0.0) + vec3(0.0, 1e-4, 0.0));
    world = at + (way * vAt.x * 6.0 + normalize(cross(way, cameraPosition - at)) * vAt.y) * size * on;
  }
  vHigh = dot(world - spawn.xyz, ground) + 0.04;
  // Asked at its heart and out toward this corner, never under the road: a shadow's edge runs softly through it.
  vec3 toward = at + (world - at) * 0.6;
  toward += ground * max(0.0, 0.06 - dot(toward - spawn.xyz, ground));
  vSun = on < 0.5 ? 0.0 : 0.5 * (sunAt(at) + sunAt(toward));
  vKind = body.w;
  vSeed = stone ? vec2(seed.y * TAU + age * mix(-14.0, 14.0, seed.z), seed.w * 91.0) : vec2(seed.x + age * 0.02, seed.w);
  vec4 mvPosition = viewMatrix * vec4(world, 1.0);
  float deep = max(0.05, -(viewMatrix * vec4(at, 1.0)).z), wide = size * projectionMatrix[1][1] / deep;
  // Near the lens it opens: a mote that would fill the picture is let go first.
  float open = stone ? smoothstep(0.3, 0.8, deep) : smoothstep(0.6, 2.1, deep) * (1.0 - smoothstep(0.24, 0.66, wide));
  vThick = body.z * on * open * (stone ? 1.0 - smoothstep(0.7, 1.0, spent) : (1.0 - exp(-70.0 * age)) * (1.0 - smoothstep(0.2, 1.0, spent)));
  vSpent = spent;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const FRAGMENT = /* glsl */`
uniform vec3 toSun;
uniform vec3 sunlight;
uniform vec3 dusk;
uniform vec3 dust;
uniform vec3 earth;
uniform sampler2D billows;
varying vec2 vAt;
varying float vThick;
varying float vSpent;
varying float vHigh;
varying float vKind;
varying float vSun;
varying vec2 vSeed;
#include <fog_pars_fragment>
float dice(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.55); }
void main() {
  float far = length(vAt);
  if (far > 1.0 || vThick < 0.002) discard;
  float thick, lit, rim = 0.0;
  if (vKind > 2.5) {
    gl_FragColor = vec4(mix(vec3(1.0, 0.42, 0.1), vec3(1.0, 0.9, 0.62), 1.0 - far), (1.0 - far * far) * vThick);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }
  if (vKind > 1.5) {
    // A chip with five sides, each of them catching the light in its own way as it tumbles.
    float turn = atan(vAt.y, vAt.x) + vSeed.x, face = floor(turn / 1.2566), across = far * cos(turn - (face + 0.5) * 1.2566);
    thick = 1.0 - smoothstep(0.66, 0.78, across);
    lit = 0.12 + 0.62 * dice(vec2(mod(face, 5.0), vSeed.y));
  } else {
    // Each mote is a round cut from one sheet of billows, its own piece of it. Where a billow stands high it is thick,
    // and with a higher one between it and the sun it lies in that one's shade.
    vec2 cut = vAt * 0.27 + vSeed;
    float lumps = texture2D(billows, cut).r, before = texture2D(billows, cut + normalize(toSun.xy + 1e-4) * 0.045).r;
    // It wears away from its thin places, so it keeps a shape for as long as it is there.
    float wear = mix(0.06, 0.72, vSpent), full = 1.75 * (1.0 - far * far) - 1.55 * (1.0 - lumps);
    thick = smoothstep(wear, wear + 0.42, full) * smoothstep(-0.02, 0.2, vHigh);
    float side = 0.5 + 0.5 * dot(normalize(vec3(vAt, 0.7)), toSun);
    lit = clamp(mix(side, side * side, 0.6) + (lumps - before) * 1.7, 0.0, 1.0) * mix(0.62, 1.45, smoothstep(0.0, 0.42, vHigh));
    // Looked at against the sun, the thin of it lights up.
    rim = smoothstep(0.1, 1.0, -toSun.z) * 1.15 * smoothstep(0.02, 0.4, vHigh) * (1.0 - 0.6 * thick);
  }
  vec3 made = mix(dust, earth, min(vKind, 1.0));
  vec3 colour = made * (dusk + sunlight * (lit + rim) * vSun);
  // Full in the sun it would burn out to yellow: the brightest of it is held back, and keeps its colour.
  float bright = max(colour.r, max(colour.g, colour.b));
  colour *= 0.96 * (1.0 - exp(-1.75 * bright)) / max(bright, 0.001);
  gl_FragColor = vec4(colour, thick * vThick);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/** A sheet of round billows, large ones with smaller ones on them, that runs on over its own edges. */
function billows(): THREE.DataTexture {
  const side = 128, data = new Uint8Array(side * side);
  let s = 0x2f6e2b1;
  const dice = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  const layers = [[4, .56], [8, .29], [16, .15]].map(([cells, share]) => ({ cells, share, middles: Float32Array.from({ length: cells * cells * 2 }, dice) }));
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    let high = 0;
    for (const { cells, share, middles } of layers) {
      const u = x / side * cells, v = y / side * cells, i = Math.floor(u), j = Math.floor(v);
      let near = 9;
      for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) {
        const k = ((b + cells) % cells * cells + (a + cells) % cells) * 2, du = a + middles[k] - u, dv = b + middles[k + 1] - v;
        near = Math.min(near, du * du + dv * dv);
      }
      high += share * Math.max(0, 1 - near);
    }
    data[y * side + x] = Math.round(clamp(high) * 255);
  }
  const sheet = new THREE.DataTexture(data, side, side, THREE.RedFormat);
  sheet.wrapS = sheet.wrapT = THREE.RepeatWrapping;
  sheet.minFilter = THREE.LinearMipmapLinearFilter; sheet.magFilter = THREE.LinearFilter;
  sheet.generateMipmaps = true; sheet.needsUpdate = true;
  return sheet;
}
/** Where nothing casts a shadow the sun is everywhere: a map as deep as it goes. */
function noShade(): THREE.DataTexture {
  const open = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  open.needsUpdate = true;
  return open;
}

const any = (range: readonly [number, number]): number => mix(range[0], range[1], Math.random());
const either = (most: number): number => (Math.random() * 2 - 1) * most;

/** Everything that hangs, drifts or flies. */
class RoadDust {
  readonly mesh: THREE.Mesh;
  /** Raised since it was made. */
  raised = 0;
  private readonly spawn = new Float32Array(POOL * 4);
  private readonly thrown = new Float32Array(POOL * 4);
  private readonly body = new Float32Array(POOL * 4);
  private readonly ground = new Float32Array(POOL * 3);
  private readonly attributes: THREE.InstancedBufferAttribute[];
  private readonly material: THREE.ShaderMaterial;
  private readonly sheet = billows();
  private readonly open = noShade();
  private next = 0;
  private clock = 0;
  private until = -1;
  private dirty = false;

  constructor() {
    const seeds = new Float32Array(POOL * 4).map(() => Math.random());
    for (let i = 0; i < POOL; i++) { this.spawn[i * 4 + 3] = NEVER; this.thrown[i * 4 + 3] = 1; }
    const plane = new THREE.PlaneGeometry(1, 1), geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex(plane.index); geometry.setAttribute('position', plane.getAttribute('position'));
    geometry.instanceCount = POOL;
    const live = (array: Float32Array, size: number) => new THREE.InstancedBufferAttribute(array, size).setUsage(THREE.DynamicDrawUsage);
    this.attributes = [live(this.spawn, 4), live(this.thrown, 4), live(this.body, 4), live(this.ground, 3)];
    ['spawn', 'thrown', 'body', 'ground'].forEach((name, i) => geometry.setAttribute(name, this.attributes[i]));
    geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
    this.material = new THREE.ShaderMaterial({
      name: 'Road dust', vertexShader: VERTEX, fragmentShader: FRAGMENT,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
        time: { value: 0 }, toSun: { value: new THREE.Vector3(0, 1, 0) }, sunlight: { value: new THREE.Color(1, .8, .6) },
        dusk: { value: new THREE.Color(.27, .25, .29) }, dust: { value: new THREE.Color('#f3e6d2') }, earth: { value: new THREE.Color('#a98055') },
        shaded: { value: 1 },
      }]),
      transparent: true, depthWrite: false, fog: true,
    });
    // (set by hand: merging would copy them)
    Object.assign(this.material.uniforms, { billows: { value: this.sheet }, shade: { value: this.open }, toShade: { value: new THREE.Matrix4() } });
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.name = 'road-dust';
    this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = 9;
    this.mesh.visible = false;
    this.mesh.userData.shared = true;
  }

  get budget(): number { return POOL; }
  get live(): number {
    let count = 0;
    for (let i = 0; i < POOL; i++) if (this.clock - this.spawn[i * 4 + 3] < this.thrown[i * 4 + 3]) count++;
    return count;
  }

  /** What the hill beside this road is made of. */
  earth(colour: string): void { (this.material.uniforms.earth.value as THREE.Color).set(colour); }

  /** `ago` seconds before now, so what is raised between two frames has already gone its way. */
  raise(at: THREE.Vector3, going: THREE.Vector3, normal: THREE.Vector3, life: number, from: number, to: number, thick: number, kind: number, ago = 0): void {
    const i = this.next, k = i * 4;
    this.next = (this.next + 1) % POOL;
    this.spawn[k] = at.x; this.spawn[k + 1] = at.y; this.spawn[k + 2] = at.z; this.spawn[k + 3] = this.clock - ago;
    this.thrown[k] = going.x; this.thrown[k + 1] = going.y; this.thrown[k + 2] = going.z; this.thrown[k + 3] = life;
    this.body[k] = from; this.body[k + 1] = to; this.body[k + 2] = thick; this.body[k + 3] = kind;
    this.ground[i * 3] = normal.x; this.ground[i * 3 + 1] = normal.y; this.ground[i * 3 + 2] = normal.z;
    this.until = Math.max(this.until, this.clock + life);
    this.dirty = true; this.raised++;
  }

  begin(dt: number): void {
    this.clock += dt;
    if (this.clock <= REWIND) return;
    for (let i = 0; i < POOL; i++) if (this.spawn[i * 4 + 3] > NEVER) this.spawn[i * 4 + 3] -= REWIND;
    this.clock -= REWIND; this.until -= REWIND; this.dirty = true;
  }

  /** After this frame's motes: `sun` is the game's own light. */
  end(camera: THREE.Camera, sun: THREE.DirectionalLight | null, shown = false): void {
    const { time, toSun, sunlight, shade, toShade, shaded } = this.material.uniforms;
    time.value = this.clock;
    shade.value = sun?.castShadow && sun.shadow.map?.texture || this.open;
    if (sun) {
      // (the matrix itself and not a copy of it: the light only settles where it looks from when the frame is drawn)
      toShade.value = sun.shadow.matrix; shaded.value = sun.shadow.intensity;
      (toSun.value as THREE.Vector3).copy(sun.position).sub(sun.target.position).transformDirection(camera.matrixWorldInverse);
      (sunlight.value as THREE.Color).copy(sun.color).multiplyScalar(sun.intensity / Math.PI);
    }
    if (this.dirty) { for (const attribute of this.attributes) attribute.needsUpdate = true; this.dirty = false; }
    this.mesh.visible = shown || this.clock < this.until;
  }

  clear(): void {
    for (let i = 0; i < POOL; i++) this.spawn[i * 4 + 3] = NEVER;
    this.dirty = true; this.until = -1; this.mesh.visible = false;
  }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.material.dispose(); this.sheet.dispose(); this.open.dispose(); }
}

/** What the effects read of the rider. */
export interface RoadRider {
  /** Changes whenever he is put somewhere new. */
  readonly renderSnapVersion: number;
  /** Where the last step left him, and where between two steps he is drawn. */
  readonly pos: THREE.Vector3;
  readonly renderPosition: THREE.Vector3;
  readonly downhill: DownhillRun | null;
  readonly downhillMotion: { readonly ride: DownhillRide } | null;
  readonly grounded: boolean;
  readonly roadContactNormal?: THREE.Vector3 | null;
  /** The road under him, while he stands on one. */
  readonly loopPresentationFrame: { readonly normal: THREE.Vector3 } | null;
  /** The glove he slides on: how firmly it is down, which one, and the road under its wrist at the last step. */
  readonly roadPose: { readonly glove: { readonly down: number; readonly side: 1 | -1; readonly at: THREE.Vector3 } } | null;
}
/** Him as he is drawn this frame. */
export interface DrawnRider { readonly board: THREE.Object3D }

export class DownhillEffects {
  readonly marks = new SkidMarks();
  readonly dust = new RoadDust();
  private snap = -1;
  private made = false;
  private had = false;
  /** How long and how hard this slide has been dragging, 0..1: a tap never warms the wheels. */
  private heat = 0;
  private broke = false;
  private fell = false;
  private blows = 0;
  private sinking = 0;
  private readonly due = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  private readonly wheels = [0, 1, 2, 3].map(() => ({ at: new THREE.Vector3(), was: new THREE.Vector3(), down: false, press: 0, behind: 0, off: 0 }));
  private readonly was = new THREE.Vector3();
  private readonly going = new THREE.Vector3();
  private readonly normal = new THREE.Vector3(0, 1, 0);
  private readonly at = new THREE.Vector3();
  private readonly fly = new THREE.Vector3();
  private readonly palm = new THREE.Vector3();
  private readonly palmWas = new THREE.Vector3();
  private readonly out = new THREE.Vector3();
  /** The hand that is down: 1 right, -1 left, 0 neither. */
  private palmDown = 0;

  constructor(scene: THREE.Object3D) { scene.add(this.marks.mesh, this.dust.mesh); }

  /** The road as it was before he came. */
  clear(): void {
    this.marks.clear(); this.dust.clear();
    this.had = this.broke = this.fell = false; this.palmDown = this.heat = this.sinking = 0;
    this.due.fill(0);
    for (const wheel of this.wheels) wheel.down = false;
  }

  /** Once a frame, after he is posed for it. `road` is the level's own: what he keeps of an earlier one is not this ride. */
  update(camera: THREE.Camera, dt: number, rider: RoadRider, drawn: DrawnRider | null, sun: THREE.DirectionalLight | null, road: DownhillRoad | null | undefined): void {
    const run = road && rider.downhill?.road === road ? rider.downhill : null;
    const ride = run?.ride ?? (!rider.downhill ? rider.downhillMotion?.ride : null);
    if (rider.renderSnapVersion !== this.snap) { this.snap = rider.renderSnapVersion; this.clear(); if (road) this.dust.earth(road.earth); }
    if ((road || ride) && !this.made) {
      // The first picture of the first road is drawn behind the loading screen. All of this is in it with nothing in it to
      // see, so the card makes its programs then and not in the middle of the first slide.
      this.made = this.had = true; this.was.copy(rider.renderPosition); this.marks.warm(); this.dust.end(camera, sun, true);
      return;
    }
    const step = Math.min(Math.max(dt, 0), .1);
    if (!ride) {
      // Wheel marks on an ordinary deck fade in place after the rider stands up.
      if (this.had && !rider.downhill && !road && (this.marks.mesh.visible || this.dust.mesh.visible)) {
        for (let i = 0; i < 4; i++) { this.marks.lift(i); this.wheels[i].down = false; }
        this.marks.update(step); this.dust.begin(step); this.dust.end(camera, sun);
        this.was.copy(rider.renderPosition);
      } else if (this.had) this.clear();
      return;
    }
    if (step > 1e-5) {
      this.dust.begin(step);
      if (this.had) this.going.copy(rider.renderPosition).sub(this.was).divideScalar(dt); else this.going.set(0, 0, 0);
      const under = rider.loopPresentationFrame?.normal ?? rider.roadContactNormal;
      if (under) this.normal.copy(under);
      if (run && run.blow.count !== this.blows) { this.blows = run.blow.count; if (this.blows) this.blow(run); }
      if (run?.fall.active) this.falling(step, rider, run);
      else {
        this.fell = false;
        if (under && drawn && this.had && this.going.lengthSq() < 80 * 80) this.riding(step, rider, run, ride, drawn);
        else { for (let i = 0; i < 4; i++) { this.marks.lift(i); this.wheels[i].down = false; } this.palmDown = 0; }
      }
      this.was.copy(rider.renderPosition); this.had = true;
      this.marks.update(step);
    }
    this.dust.end(camera, sun);
  }

  /** How many are due now of something that comes `rate` times a second. */
  private count(what: number, rate: number, dt: number): number {
    const due = this.due[what] + rate * dt, now = Math.floor(due);
    this.due[what] = due - now;
    return now;
  }

  private riding(dt: number, rider: RoadRider, run: DownhillRun | null, ride: DownhillRide, drawn: DrawnRider): void {
    const { going, normal, wheels } = this, v = going.length(), { board } = drawn;
    const surface = run?.road.data.surface, cloud = surface === 'cloud';
    this.heat += ((ride.sliding ? smooth(.1, .7, ride.slideTime) : 0) - this.heat) * (1 - Math.exp(-7 * dt));
    const pace = smooth(6, 22, v), hard = smooth(.1, .66, ride.depth) * pace * (.56 + .44 * this.heat);
    // His wheels as they are drawn, set down on the road under them. (The board's own matrix is still the last
    // step's: taken as it is, the lines would run ahead of the wheels.)
    board.updateWorldMatrix(true, false);
    const settings = (board.userData.settings ?? DEFAULT_SKATEBOARD_SETTINGS) as SkateboardSettingsValue, k = settings.overallScale;
    const h = run ? run.road.heading(run.spot.s) : 0, rx = Math.cos(h), rz = Math.sin(h), here = rider.renderPosition;
    let first = 0, second = 1;
    for (let i = 0; i < 4; i++) {
      const wheel = wheels[i], rolled = wheel.down;
      wheel.was.copy(wheel.at);
      wheel.at.set((i & 1 ? 1 : -1) * settings.wheelTrackHalfWidth * k, settings.wheelRadius * k, (i < 2 ? settings.frontTruckLocalZ : settings.rearTruckLocalZ) * k).applyMatrix4(board.matrixWorld);
      const high = (wheel.at.x - here.x) * normal.x + (wheel.at.y - here.y) * normal.y + (wheel.at.z - here.z) * normal.z;
      wheel.at.addScaledVector(normal, -high);
      // (a deck leaned right over is drawn with one pair up: those still drag, only lighter)
      wheel.press = board.visible ? 1 - .3 * smooth(.12, .25, high) - .7 * smooth(.32, .42, high) : 0;
      wheel.down = wheel.press > .05;
      wheel.behind = (wheel.at.x - here.x) * going.x + (wheel.at.y - here.y) * going.y + (wheel.at.z - here.z) * going.z;
      wheel.off = run ? Math.abs(run.spot.u + (wheel.at.x - here.x) * rx + (wheel.at.z - here.z) * rz) - (run.halfWidth - .15) : -1;
      if (!rolled) wheel.was.copy(wheel.at);
      if (!cloud && wheel.down && wheel.off < .3) this.marks.drag(i, wheel.at, normal, hard * wheel.press); else this.marks.lift(i);
      if (i > 0 && wheel.behind < wheels[first].behind) { second = first; first = i; }
      else if (i > 1 && wheel.behind < wheels[second].behind) second = i;
    }
    if (wheels[second].behind < wheels[first].behind) { const swap = first; first = second; second = swap; }

    // The wheels break away.
    if (ride.depth > .1 && ride.sliding && !this.broke) {
      this.broke = true;
      for (let n = Math.round(LOOK.breakaway * pace); n > 0; n--) this.wheelDust(wheels[n & 1 ? first : second], .5, 0, dt);
    } else if (ride.depth < .04) this.broke = false;
    // Even a straight run lifts a thin trail of earth from an unpaved road.
    const dust = surface === 'dirt' ? Math.max(hard, pace * .09) : hard;
    if (dust > .02) for (let n = 0; n < 2; n++) {
      const wheel = wheels[n ? second : first];
      if (wheel.down) for (let left = this.count(n, (LOOK.wheel[0] + LOOK.wheel[1] * v) * Math.min(1, dust * 2.2), dt); left > 0; left--) this.wheelDust(wheel, dust, Math.random(), dt, surface === 'dirt');
    }

    // A cloud stirs a fine spray on a slide, with no grit, sparks or tyre marks.
    if (cloud) return;
    // The broken edge throws up what it is made of.
    for (let i = 0; i < 4; i++) {
      const wheel = wheels[i];
      if (!wheel.down || wheel.off <= 0 || v < 4) continue;
      const loose = smooth(0, .2, wheel.off) * smooth(4, 18, v);
      for (let left = this.count(2 + i, LOOK.edge * loose, dt); left > 0; left--) {
        this.between(wheel.was, wheel.at, Math.random());
        this.fly.copy(going).multiplyScalar(mix(.12, .5, Math.random())); this.scatter(.9, .2, 1.1);
        this.dust.raise(this.at, this.fly, normal, mix(.6, 1.5, Math.random()), .05, mix(.28, .6, Math.random()), .42 * loose, mix(.5, .9, Math.random()), Math.random() * dt);
      }
      for (let left = this.count(6, LOOK.stones * loose, dt); left > 0; left--) {
        this.between(wheel.was, wheel.at, Math.random());
        this.fly.copy(going).multiplyScalar(mix(.3, .85, Math.random())); this.scatter(1.5, .7, 3);
        this.dust.raise(this.at, this.fly, normal, mix(.35, .8, Math.random()), mix(.01, .032, Math.random() ** 2), 0, 1, STONE);
      }
    }
    this.glove(dt, v, rider);
  }

  private wheelDust(wheel: { at: THREE.Vector3; was: THREE.Vector3 }, hard: number, back: number, dt: number, dirt = false): void {
    this.between(wheel.was, wheel.at, 1 - back);
    this.fly.copy(this.going).multiplyScalar(any(LOOK.carried)); this.scatter(1.25, .05, .6);
    const big = .5 + .5 * hard;
    this.dust.raise(this.at, this.fly, this.normal, any(LOOK.wheelLife) * (.6 + .4 * hard), any(LOOK.wheelFrom), any(LOOK.wheelTo) * big, any(LOOK.wheelThick) * (.35 + .65 * hard), (dirt ? .55 : DUST) + .22 * Math.random(), back * dt);
  }

  /** The hand on the road: a thread of dust, and now and then a stone strikes fire from it. */
  private glove(dt: number, v: number, rider: RoadRider): void {
    const { normal, palm, going } = this, glove = rider.roadPose?.glove, touch = glove ? glove.down * smooth(6, 16, v) : 0, had = this.palmDown;
    this.palmDown = glove && touch > .05 ? glove.side : 0;
    if (!glove || !this.palmDown) return;
    this.palmWas.copy(palm);
    this.fly.crossVectors(going, normal).multiplyScalar(glove.side * LOOK.fingers[1] / v);
    palm.copy(glove.at).sub(rider.pos).add(rider.renderPosition).addScaledVector(going, -LOOK.fingers[0] / v).add(this.fly);
    if (had !== glove.side) this.palmWas.copy(palm);
    for (let left = this.count(7, LOOK.glove * v * touch, dt); left > 0; left--) {
      const back = Math.random();
      this.between(this.palmWas, palm, 1 - back);
      this.fly.copy(this.going).multiplyScalar(mix(.2, .6, Math.random())); this.scatter(.35, .05, .5);
      this.dust.raise(this.at, this.fly, normal, mix(.4, .85, Math.random()), .05, mix(.14, .28, Math.random()), .34 * touch, .1, back * dt);
    }
    if (Math.random() < LOOK.sparks * touch * smooth(12, 26, v) * dt) for (let n = 3; n > 0; n--) {
      this.at.copy(palm).addScaledVector(normal, .015);
      this.fly.copy(this.going).multiplyScalar(mix(.35, .8, Math.random())); this.scatter(1.6, .8, 2.6);
      this.dust.raise(this.at, this.fly, normal, mix(.14, .32, Math.random()), mix(.005, .009, Math.random()), 0, 1, SPARK);
    }
  }

  /** Off the edge: the wheels catch and throw it up, and he throws up more wherever he comes down. */
  private falling(dt: number, rider: RoadRider, run: DownhillRun): void {
    const { going, normal, out } = this, { fall, road, spot } = run, h = road.heading(spot.s);
    for (let i = 0; i < 4; i++) this.marks.lift(i);
    this.palmDown = 0;
    out.set(Math.cos(h) * fall.side, 0, Math.sin(h) * fall.side);
    if (!this.fell) {
      this.fell = true; this.sinking = 0;
      const held = this.wheels[0].down || this.wheels[1].down || this.wheels[2].down || this.wheels[3].down;
      this.blast(held ? null : this.was, LOOK.caught[0], road.data.surface === 'cloud' ? 0 : LOOK.caught[1], clamp(run.speed / 24, .5, 1.2), 1);
      for (const wheel of this.wheels) wheel.down = false;
      return;
    }
    // A blow is the moment his way down is stopped.
    const stopped = going.y - this.sinking;
    this.sinking = going.y;
    normal.set(0, 1, 0);
    if (stopped > 2.4) this.blast(rider.renderPosition, LOOK.struck[0], road.data.surface === 'cloud' ? 0 : LOOK.struck[1], clamp(stopped / 8, .35, 1.1), .35);
    else if (rider.grounded && going.lengthSq() > 9) for (let left = this.count(8, 5 + going.length() * 1.3, dt); left > 0; left--) {
      this.between(this.was, rider.renderPosition, Math.random());
      this.fly.copy(going).multiplyScalar(mix(.05, .35, Math.random())); this.scatter(.7, .1, .9);
      this.dust.raise(this.at, this.fly, normal, mix(.7, 1.5, Math.random()), .09, mix(.35, .7, Math.random()), .3, mix(.7, 1, Math.random()));
    }
  }

  /** Against a cart. It is over in a blink, so it is bright and goes every way at once, only more the way the cart goes. */
  private blow({ blow, road, spot }: DownhillRun): void {
    const { normal, dust: pool } = this, hard = clamp(blow.hard / 26, .4, 1.3), [dust, bits, sparks] = LOOK.blow, h = road.heading(spot.s);
    const throwOff = (count: number, speed: number, up: readonly [number, number], raise: () => void) => {
      for (let n = Math.round(count * hard); n > 0; n--) {
        this.at.set(blow.at.x + either(.35), blow.at.y + either(.25), blow.at.z + either(.35));
        const along = blow.pace * mix(-.1, .75, Math.random());
        this.fly.set(Math.sin(h) * along, 0, -Math.cos(h) * along); this.scatter(speed, up[0], up[1]);
        raise();
      }
    };
    throwOff(dust, 2.6, [.1, 2.2], () => pool.raise(this.at, this.fly, normal, mix(.45, 1, Math.random()), .1, mix(.4, .85, Math.random()), .55, .15 * Math.random()));
    throwOff(bits, 4, [1.2, 5], () => pool.raise(this.at, this.fly, normal, mix(.5, 1.1, Math.random()), mix(.016, .045, Math.random() ** 2), 0, 1, STONE));
    throwOff(sparks, 5, [.6, 4], () => pool.raise(this.at, this.fly, normal, mix(.18, .4, Math.random()), mix(.012, .022, Math.random()), 0, 1, SPARK));
  }

  /** Dust and clods at a place, or where his wheels last stood, thrown up and out with what he had of speed: enough
   * of it that the cloud is still about him when he comes down. */
  private blast(where: THREE.Vector3 | null, dust: number, clods: number, hard: number, aside: number): void {
    const { going, normal, out, dust: pool } = this;
    for (let n = Math.round(dust * hard); n > 0; n--) {
      this.at.copy(where ?? this.wheels[n & 3].at); this.at.x += either(.18); this.at.z += either(.18);
      this.fly.copy(going).multiplyScalar(mix(.05, .55 + .6 * aside, Math.random())).addScaledVector(out, aside * mix(.2, 2.6, Math.random())); this.scatter(1.3, .3, 2.2);
      pool.raise(this.at, this.fly, normal, mix(.8, 1.9, Math.random()), .08, mix(.4, .85, Math.random()), .5, mix(.55, 1, Math.random()));
    }
    for (let n = Math.round(clods * hard); n > 0; n--) {
      this.at.copy(where ?? this.wheels[n & 3].at); this.at.x += either(.15); this.at.z += either(.15); this.at.y += .03;
      this.fly.copy(going).multiplyScalar(mix(.3, 1, Math.random())).addScaledVector(out, aside * mix(0, 3, Math.random())); this.scatter(1.8, 1.2, 4.6);
      pool.raise(this.at, this.fly, normal, mix(.5, 1.1, Math.random()), mix(.012, .045, Math.random() ** 2), 0, 1, STONE);
    }
  }

  private between(from: THREE.Vector3, to: THREE.Vector3, t: number): void { this.at.copy(from).lerp(to, t); }
  private scatter(aside: number, least: number, most: number): void {
    this.fly.x += either(aside); this.fly.z += either(aside); this.fly.y += mix(least, most, Math.random());
  }

  dispose(): void { this.marks.dispose(); this.dust.dispose(); }
}

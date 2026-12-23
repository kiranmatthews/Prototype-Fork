import * as THREE from 'three';
import { clamp, mix } from './course';

/** The dark lines four wheels draw on the asphalt while they are dragged across it. One buffer is made once and
 * written round and round: the oldest piece makes room for the newest, and the card fades every piece by its age,
 * so a frame costs the few pieces it adds and nothing else. */
const PIECES = 2048;
/** Seconds until a line is gone, and the part of that it stays whole. */
const LIFE = 12, WHOLE = .3;
/** A piece this long is finished and the next begins at its end. A farther step is a warp, not a wheel. */
const LONG = .3, SHORT = .03, WARP = 5;
/** Metres above the road, over the paint on it. */
const LIFT = .014;
/** Half the width of a line, metres: hardly sliding, and at the hardest. */
const WIDTH = [.026, .05] as const;
/** Weaker than this a wheel leaves nothing. */
const LEAST = .03;
/** The clock is wound back before single precision coarsens a piece's age. */
const REWIND = 900;

const VERTEX = /* glsl */`
attribute vec4 ink;
uniform float time;
varying float vDark;
varying vec2 vAt;
#include <fog_pars_vertex>
void main() {
  float age = clamp((time - ink.x) / ${LIFE.toFixed(1)}, 0.0, 1.0);
  vDark = ink.y * (1.0 - smoothstep(${WHOLE.toFixed(2)}, 1.0, age));
  vAt = ink.zw;
  vec4 mvPosition = viewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const FRAGMENT = /* glsl */`
uniform vec3 colour;
varying float vDark;
varying vec2 vAt;
#include <fog_pars_fragment>
float dice(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 19283.37); }
float grain(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(dice(i), dice(i + vec2(1.0, 0.0)), f.x), mix(dice(i + vec2(0.0, 1.0)), dice(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  // Streaks along the line, and stones it skipped over: a hard slide fills them in.
  float streak = grain(vec2(vAt.y * 0.8, vAt.x * 4.4 + 7.0));
  float stones = grain(vec2(vAt.y * 17.0, vAt.x * 4.0));
  float worn = streak * 0.68 + stones * 0.32;
  float edge = 1.0 - smoothstep(0.64, 0.94, abs(vAt.x) + (stones - 0.5) * 0.3);
  float ink = min(1.0, vDark * 1.2) * edge * mix(smoothstep(0.26, 0.6, worn), smoothstep(0.0, 0.45, worn), vDark);
  gl_FragColor = vec4(colour, ink);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

interface Wheel { on: boolean; piece: number; along: number; dark: number; from: THREE.Vector3; left: THREE.Vector3; right: THREE.Vector3; fromDark: number }

export class SkidMarks {
  readonly mesh: THREE.Mesh;
  /** Pieces laid since they were last wiped. */
  laid = 0;
  private readonly at = new Float32Array(PIECES * 12);
  private readonly ink = new Float32Array(PIECES * 16);
  private readonly atAttribute: THREE.BufferAttribute;
  private readonly inkAttribute: THREE.BufferAttribute;
  private readonly atRange = { start: 0, count: 0 };
  private readonly inkRange = { start: 0, count: 0 };
  private readonly material: THREE.ShaderMaterial;
  private readonly wheels: Wheel[] = [];
  private next = 0;
  private clock = 0;
  private until = -1;
  private first = PIECES;
  private last = -1;
  private readonly side = new THREE.Vector3();
  private readonly spot = new THREE.Vector3();

  constructor(wheels = 4) {
    for (let i = 0; i < wheels; i++) this.wheels.push({ on: false, piece: -1, along: i * 23.7, dark: 0, fromDark: 0, from: new THREE.Vector3(), left: new THREE.Vector3(), right: new THREE.Vector3() });
    const index = new Uint16Array(PIECES * 6);
    for (let i = 0; i < PIECES; i++) {
      const v = i * 4;
      index.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], i * 6);
    }
    const geometry = new THREE.BufferGeometry();
    this.atAttribute = new THREE.BufferAttribute(this.at, 3).setUsage(THREE.DynamicDrawUsage);
    this.inkAttribute = new THREE.BufferAttribute(this.ink, 4).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', this.atAttribute);
    geometry.setAttribute('ink', this.inkAttribute);
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    geometry.setDrawRange(0, 0);
    this.material = new THREE.ShaderMaterial({
      name: 'Skid marks', vertexShader: VERTEX, fragmentShader: FRAGMENT,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { time: { value: 0 }, colour: { value: new THREE.Color('#17120f') } }]),
      transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    });
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.name = 'skid-marks';
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
    this.mesh.userData.shared = true;
  }

  /** The most pieces it can ever hold. */
  get budget(): number { return PIECES; }
  /** Pieces that can still be seen. */
  get live(): number { return this.clock < this.until ? Math.min(this.laid, PIECES) : 0; }

  /** Wipe the road: a respawn, a warp, a new level. */
  clear(): void {
    for (const wheel of this.wheels) { wheel.on = false; wheel.piece = -1; }
    this.next = this.laid = 0; this.until = -1; this.first = PIECES; this.last = -1;
    this.mesh.geometry.setDrawRange(0, 0);
    this.mesh.visible = false;
  }

  /** In the picture with nothing in it: one piece, all four corners of it in one place. */
  warm(): void { this.clear(); this.at.fill(0, 0, 12); this.atAttribute.needsUpdate = true; this.mesh.geometry.setDrawRange(0, 6); this.mesh.visible = true; }

  /** This wheel is off the road, or rolls again: its line ends here. */
  lift(i: number): void { const wheel = this.wheels[i]; wheel.on = false; wheel.piece = -1; }

  /** Wheel `i` stands at `at` on a road with that normal, dragged this hard, 0..1. */
  drag(i: number, at: THREE.Vector3, normal: THREE.Vector3, hard: number): void {
    const wheel = this.wheels[i], dark = clamp(hard);
    if (dark < LEAST && (!wheel.on || wheel.dark < LEAST)) { this.lift(i); return; }
    const spot = this.spot.copy(at).addScaledVector(normal, LIFT);
    if (!wheel.on) { wheel.on = true; wheel.piece = -1; wheel.from.copy(spot); wheel.dark = wheel.fromDark = 0; return; }
    const dx = spot.x - wheel.from.x, dy = spot.y - wheel.from.y, dz = spot.z - wheel.from.z, far = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (far > WARP) { wheel.piece = -1; wheel.from.copy(spot); wheel.dark = wheel.fromDark = 0; return; }
    if (far < SHORT) return;
    // Straight across the way the wheel went, in the plane of the road.
    this.side.set(normal.y * dz - normal.z * dy, normal.z * dx - normal.x * dz, normal.x * dy - normal.y * dx).normalize();
    if (wheel.piece < 0) {
      if (wheel.fromDark === 0) { // (the line begins here: a finished piece hands its own end on)
        wheel.left.copy(wheel.from).addScaledVector(this.side, -WIDTH[0]); wheel.right.copy(wheel.from).addScaledVector(this.side, WIDTH[0]);
      }
      wheel.piece = this.next; this.next = (this.next + 1) % PIECES; this.laid++;
      this.corner(wheel.piece, 0, wheel.left, wheel.fromDark, -1, wheel.along);
      this.corner(wheel.piece, 1, wheel.right, wheel.fromDark, 1, wheel.along);
    }
    const half = mix(WIDTH[0], WIDTH[1], dark), piece = wheel.piece, along = wheel.along + far;
    this.corner(piece, 2, this.spot.copy(spot).addScaledVector(this.side, -half), dark, -1, along);
    this.corner(piece, 3, this.spot.addScaledVector(this.side, half * 2), dark, 1, along);
    this.first = Math.min(this.first, piece); this.last = Math.max(this.last, piece);
    this.until = this.clock + LIFE;
    wheel.dark = dark;
    if (far < LONG) return;
    wheel.left.fromArray(this.at, piece * 12 + 6); wheel.right.fromArray(this.at, piece * 12 + 9);
    wheel.from.copy(wheel.left).add(wheel.right).multiplyScalar(.5);
    wheel.fromDark = Math.max(1e-4, dark); wheel.along = along; wheel.piece = -1;
  }

  private corner(piece: number, corner: number, at: THREE.Vector3, dark: number, across: number, along: number): void {
    const v = piece * 12 + corner * 3, c = piece * 16 + corner * 4;
    this.at[v] = at.x; this.at[v + 1] = at.y; this.at[v + 2] = at.z;
    this.ink[c] = this.clock; this.ink[c + 1] = dark; this.ink[c + 2] = across; this.ink[c + 3] = along;
  }

  /** Once a frame, after the wheels have been drawn along. */
  update(dt: number): void {
    if (this.first <= this.last) {
      // (what the card has not yet taken from an earlier frame goes with it)
      this.send(this.atAttribute, this.atRange, 12); this.send(this.inkAttribute, this.inkRange, 16);
      this.first = PIECES; this.last = -1;
    }
    this.clock += Math.max(0, dt);
    if (this.clock > REWIND) {
      for (let i = 0; i < this.ink.length; i += 4) this.ink[i] -= REWIND;
      this.clock -= REWIND; this.until -= REWIND;
      this.inkRange.start = 0; this.inkRange.count = this.ink.length;
      this.inkAttribute.updateRanges[0] = this.inkRange; this.inkAttribute.updateRanges.length = 1; this.inkAttribute.needsUpdate = true;
    }
    this.material.uniforms.time.value = this.clock;
    this.mesh.visible = this.clock < this.until;
    this.mesh.geometry.setDrawRange(0, Math.min(this.laid, PIECES) * 6);
    if (!this.mesh.visible && this.laid) this.next = this.laid = 0;
  }

  private send(attribute: THREE.BufferAttribute, range: { start: number; count: number }, size: number): void {
    let from = this.first * size, to = (this.last + 1) * size;
    if (attribute.updateRanges.length) { from = Math.min(from, range.start); to = Math.max(to, range.start + range.count); }
    range.start = from; range.count = to - from;
    attribute.updateRanges[0] = range; attribute.updateRanges.length = 1;
    attribute.needsUpdate = true;
  }

  dispose(): void { this.clear(); this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.material.dispose(); }
}

import * as THREE from 'three';
import { rockNoise } from './calderaStage';

// A SMALL QUARRY. The colossus is built from three kinds of stone, all made
// here from numbers: boulders (a ball cut by a few planes, so it has chiselled
// faces), quarried blocks, and basalt columns. Each bone of his rig is one
// forge baked into one geometry, flat shaded.
//
// Where two stones meet, the joint is molten: every vertex learns how close it
// lies to the surface of the OTHER stones of its bone and carries that as
// `aSeam`, and the shader lights it. So the glow sits exactly in the crevices
// and needs no texture and no second mesh.

export interface ForgePaint {
  base: THREE.ColorRepresentation;
  dark: THREE.ColorRepresentation;
  /** How strongly joints glow, 0..1. */
  seam?: number;
}

interface Part {
  first: number;
  count: number;
  /** Unit shape <- bone space. A ball of radius 1 or a box of half-size 1. */
  inverse: THREE.Matrix4;
  kind: 'ball' | 'box' | 'none';
  /** Its smallest half-extent in metres: turns a distance in the unit shape back into stone. */
  size: number;
  tint: number;
  /** Molten all over (a furnace mouth, a wound), whatever its neighbours. */
  core: number;
  /** Lit as the hull's own stone is: no seam at all. */
  inert: boolean;
  /** One of a stand of columns: it glows where it is rooted in a boulder, never against its neighbours. */
  column: boolean;
}

export interface StoneOptions {
  rotation?: THREE.Euler;
  /** Albedo multiplier. */
  tint?: number;
  /** 0 ordinary stone .. 1 molten all over. */
  core?: number;
  /** Surface noise as a share of the size. */
  rough?: number;
  /** Takes no part in joints: it neither glows where it touches nor makes others glow. */
  inert?: boolean;
}

const POINT = new THREE.Vector3();
const MATRIX = new THREE.Matrix4();
const QUATERNION = new THREE.Quaternion();
const SCALE = new THREE.Vector3();
const POSITION = new THREE.Vector3();
const IDENTITY = new THREE.Euler();
/** Metres from another stone's skin within which a joint still glows. */
const JOINT_REACH = 1.5;

export class RockForge {
  private readonly positions: number[] = [];
  private readonly parts: Part[] = [];
  private readonly noise: (x: number, y: number, z: number) => number;
  private state: number;

  constructor(seed: number) {
    this.noise = rockNoise(seed);
    this.state = (seed * 2654435761) >>> 0 || 1;
  }

  /** Deterministic 0..1. */
  random(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(low: number, high: number): number { return low + (high - low) * this.random(); }

  private place(geometry: THREE.BufferGeometry, x: number, y: number, z: number, rotation: THREE.Euler,
    sx: number, sy: number, sz: number, kind: Part['kind'], options: StoneOptions): void {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    if (flat !== geometry) geometry.dispose();
    const source = flat.getAttribute('position');
    MATRIX.compose(POSITION.set(x, y, z), QUATERNION.setFromEuler(rotation), SCALE.set(sx, sy, sz));
    const first = this.positions.length / 3;
    for (let i = 0; i < source.count; i++) {
      POINT.fromBufferAttribute(source, i).applyMatrix4(MATRIX);
      this.positions.push(POINT.x, POINT.y, POINT.z);
    }
    flat.dispose();
    this.parts.push({
      first, count: source.count, inverse: MATRIX.clone().invert(), kind, size: Math.min(sx, sy, sz),
      tint: options.tint ?? 1, core: options.core ?? 0, inert: options.inert === true, column: false,
    });
  }

  /** A hewn boulder with radii `rx, ry, rz`: a ball cut by random planes. */
  boulder(x: number, y: number, z: number, rx: number, ry: number, rz: number,
    options: StoneOptions & { cuts?: number; detail?: number } = {}): this {
    // (a big stone is cut finer, so the glow of a joint is a line on it and not a whole face)
    const geometry = new THREE.IcosahedronGeometry(1, options.detail ?? (Math.max(rx, ry, rz) > 8.5 ? 3 : 2));
    const position = geometry.getAttribute('position');
    const cuts = options.cuts ?? 7, rough = options.rough ?? 0.16;
    const planes: Array<[number, number, number, number]> = [];
    for (let i = 0; i < cuts; i++) {
      const u = this.random() * 2 - 1, a = this.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      planes.push([Math.cos(a) * s, u, Math.sin(a) * s, this.range(0.66, 0.9)]);
    }
    const ox = this.range(0, 40), oy = this.range(0, 40), oz = this.range(0, 40);
    for (let i = 0; i < position.count; i++) {
      POINT.fromBufferAttribute(position, i).normalize();
      const lump = 1 + (this.noise(POINT.x * 1.7 + ox, POINT.y * 1.7 + oy, POINT.z * 1.7 + oz) - 0.5) * 2 * rough;
      POINT.multiplyScalar(lump);
      for (const [nx, ny, nz, offset] of planes) {
        const over = POINT.x * nx + POINT.y * ny + POINT.z * nz - offset;
        if (over > 0) { POINT.x -= nx * over; POINT.y -= ny * over; POINT.z -= nz * over; }
      }
      position.setXYZ(i, POINT.x, POINT.y, POINT.z);
    }
    this.place(geometry, x, y, z, options.rotation ?? IDENTITY, rx, ry, rz, 'ball', options);
    return this;
  }

  /** A quarried block `w` by `h` by `d`, its corners knocked off. */
  slab(x: number, y: number, z: number, w: number, h: number, d: number,
    options: StoneOptions & { bevel?: number } = {}): this {
    const geometry = new THREE.BoxGeometry(2, 2, 2, 2, 2, 2);
    const position = geometry.getAttribute('position');
    const bevel = options.bevel ?? 0.16, rough = options.rough ?? 0.07;
    const ox = this.range(0, 40), oy = this.range(0, 40), oz = this.range(0, 40);
    for (let i = 0; i < position.count; i++) {
      POINT.fromBufferAttribute(position, i);
      // Corners and edges sit back; the middles of faces bulge a little, as a split block's do.
      const extremes = (Math.abs(POINT.x) > 0.5 ? 1 : 0) + (Math.abs(POINT.y) > 0.5 ? 1 : 0) + (Math.abs(POINT.z) > 0.5 ? 1 : 0);
      const pull = extremes === 3 ? bevel * 1.5 : extremes === 2 ? bevel * 0.75 : 0;
      const wobble = (this.noise(POINT.x * 2.3 + ox, POINT.y * 2.3 + oy, POINT.z * 2.3 + oz) - 0.5) * 2 * rough;
      POINT.multiplyScalar(1 - pull + wobble);
      position.setXYZ(i, POINT.x, POINT.y, POINT.z);
    }
    this.place(geometry, x, y, z, options.rotation ?? IDENTITY, w / 2, h / 2, d / 2, 'box', options);
    return this;
  }

  /** A basalt column from its foot at `x, y, z`, standing along the +Y of `rotation`. */
  column(x: number, y: number, z: number, radius: number, height: number,
    options: StoneOptions & { sides?: number; taper?: number } = {}): this {
    const sides = options.sides ?? 6;
    const geometry = new THREE.CylinderGeometry(radius * (options.taper ?? 0.86), radius, height, sides, 1);
    geometry.translate(0, height / 2, 0);
    const position = geometry.getAttribute('position');
    // A broken column ends in a slanted face.
    const tiltX = this.range(-0.28, 0.28), tiltZ = this.range(-0.28, 0.28);
    for (let i = 0; i < position.count; i++) {
      if (position.getY(i) < height * 0.5) continue;
      position.setY(i, position.getY(i) + position.getX(i) * tiltX + position.getZ(i) * tiltZ);
    }
    geometry.rotateY(this.range(0, Math.PI / 3));
    // (a column is thin: as a joint-maker it is the box round it)
    const flat = geometry.toNonIndexed();
    geometry.dispose();
    const rotation = options.rotation ?? IDENTITY;
    MATRIX.compose(POSITION.set(x, y, z), QUATERNION.setFromEuler(rotation), SCALE.set(1, 1, 1));
    const source = flat.getAttribute('position');
    const first = this.positions.length / 3;
    for (let i = 0; i < source.count; i++) {
      POINT.fromBufferAttribute(source, i).applyMatrix4(MATRIX);
      this.positions.push(POINT.x, POINT.y, POINT.z);
    }
    flat.dispose();
    const box = new THREE.Matrix4().compose(
      POSITION.set(0, height / 2, 0).applyQuaternion(QUATERNION).add(new THREE.Vector3(x, y, z)),
      QUATERNION, SCALE.set(radius, height / 2, radius));
    this.parts.push({
      first, count: source.count, inverse: box.invert(), kind: 'box', size: radius,
      tint: options.tint ?? 1, core: options.core ?? 0, inert: options.inert === true, column: true,
    });
    return this;
  }

  /** Bake everything added so far into one flat-shaded geometry with `color` and `aSeam`. */
  build(paint: ForgePaint): THREE.BufferGeometry {
    const count = this.positions.length / 3;
    const positions = new Float32Array(this.positions);
    const normals = new Float32Array(count * 3), colors = new Float32Array(count * 3), seams = new Float32Array(count);
    const base = new THREE.Color(paint.base), dark = new THREE.Color(paint.dark), color = new THREE.Color();
    const seamGain = paint.seam ?? 1;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < count; i += 3) {
      a.fromArray(positions, i * 3); b.fromArray(positions, i * 3 + 3); c.fromArray(positions, i * 3 + 6);
      n.subVectors(b, a).cross(c.sub(a)).normalize();
      for (let k = 0; k < 3; k++) n.toArray(normals, (i + k) * 3);
    }
    for (const part of this.parts) {
      for (let i = part.first; i < part.first + part.count; i++) {
        const x = positions[i * 3], y = positions[i * 3 + 1], z = positions[i * 3 + 2];
        // How near this vertex lies to the skin of any other stone: 1 on or inside it, 0 a stride clear.
        let joint = 0;
        if (!part.inert) {
          for (const other of this.parts) {
            if (other === part || other.inert || other.kind === 'none' || (part.column && other.column)) continue;
            POINT.set(x, y, z).applyMatrix4(other.inverse);
            const reach = other.kind === 'ball'
              ? POINT.length()
              : Math.max(Math.abs(POINT.x), Math.abs(POINT.y), Math.abs(POINT.z));
            const gap = (reach - 1) * other.size;
            if (gap > JOINT_REACH) continue;
            joint = Math.max(joint, 1 - THREE.MathUtils.smoothstep(gap, -0.35, JOINT_REACH));
            if (joint >= 1) break;
          }
        }
        const grain = this.noise(x * 0.31, y * 0.31, z * 0.31), fine = this.noise(x * 1.3 + 9, y * 1.3, z * 1.3 + 4);
        color.copy(dark).lerp(base, THREE.MathUtils.clamp(0.18 + grain * 0.62 + fine * 0.3, 0, 1));
        // A crevice is dark before it is bright: soot round the glow.
        const shade = part.tint * (1 - 0.5 * joint);
        colors[i * 3] = color.r * shade; colors[i * 3 + 1] = color.g * shade; colors[i * 3 + 2] = color.b * shade;
        seams[i] = Math.max(part.core, joint * seamGain);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('aSeam', new THREE.BufferAttribute(seams, 1));
    return geometry;
  }

  get triangles(): number { return this.positions.length / 9; }
}

import * as THREE from 'three';
import type { Rail } from '../rails';

// Small tools the gorgon's parts are built with: a merger that turns simple solids into one
// vertex-coloured geometry (a tile of track, a wagon, a face), a seeded random, and easings.

export const clamp = THREE.MathUtils.clamp;
export const lerp = THREE.MathUtils.lerp;
export const smooth = (t: number): number => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
/** How far a follower at `rate` per second closes in dt. */
export const follow = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);
/** Past its mark and back: a pop. */
export const backOut = (t: number): number => { const k = clamp(t, 0, 1) - 1; return 1 + k * k * (2.7 * k + 1.7); };
export const wrap = (i: number, n: number): number => ((i % n) + n) % n;

/** How fast the needle goes on a line of hers, of an ordinary bar's pace; and in the finale, where he has the most to look at and the least to put a foot on. Half a minute in, with no hands,
 * it is over from a nudge in 3.3 s there, as it is on her hair; at half pace it was in 2.9. (Riders who look away from it a second and a half in four, or go the wrong way first three times
 * in ten: of sixteen, one got through the finale at the first try at .5, six at this, and fourteen at .38. One who does nothing about it is in the sea every eleven seconds.) */
export const NEEDLE = .5, LAST_NEEDLE = .44;
/** A line of hers is ridden for a minute and more on end, and what is to be watched is her, not the needle. On all of them
 * it goes at half an ordinary bar's pace, and a hop's direction may be let go of late; `wobble` is how restless it still is.
 * (Measured with a thumb a fifth of a second late that pushes too long: without these it never got through a round.) */
export function steady(rail: Rail, wobble: number): void { rail.wobble = wobble; rail.needlePace = NEEDLE; rail.catchEase = 1.2; }

/** A small seeded random (xorshift): a fight replays the same from the same inputs. */
export class Dice {
  private state: number;
  constructor(seed = 0x6d2b79f5) { this.state = seed | 0 || 1; }
  reset(seed: number): void { this.state = seed | 0 || 1; }
  next(): number {
    this.state ^= this.state << 13; this.state ^= this.state >>> 17; this.state ^= this.state << 5;
    return ((this.state >>> 0) % 1000003) / 1000003;
  }
  range(a: number, b: number): number { return a + (b - a) * this.next(); }
  sign(): number { return this.next() < .5 ? -1 : 1; }
  pick<T>(list: readonly T[]): T { return list[Math.min(list.length - 1, Math.floor(this.next() * list.length))]; }
}

export interface Place {
  x?: number; y?: number; z?: number;
  rx?: number; ry?: number; rz?: number;
  sx?: number; sy?: number; sz?: number;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const _n = new THREE.Matrix3(), _v = new THREE.Vector3(), _c = new THREE.Color();

/** Merges coloured solids into one geometry (position, normal, colour; no index). */
export class Kit {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly color: number[] = [];
  private readonly base = new THREE.Matrix4();
  constructor(private readonly dice = new Dice(0x2545f491)) {}

  /** Everything added from here on is placed in this frame. */
  frame(place: Place = {}): this { this.matrix(place, this.base, true); return this; }

  private matrix(place: Place, out: THREE.Matrix4, plain = false): THREE.Matrix4 {
    _e.set(place.rx ?? 0, place.ry ?? 0, place.rz ?? 0);
    out.compose(_p.set(place.x ?? 0, place.y ?? 0, place.z ?? 0), _q.setFromEuler(_e),
      _s.set(place.sx ?? 1, place.sy ?? 1, place.sz ?? 1));
    return plain ? out : out.premultiply(this.base);
  }

  /** Add a geometry (disposed here). `vary` shifts its lightness by up to that much, a stone apart from its neighbour. */
  add(geometry: THREE.BufferGeometry, color: THREE.ColorRepresentation, place: Place = {}, vary = 0,
    shade?: (p: THREE.Vector3, c: THREE.Color) => void): this {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const m = this.matrix(place, _m), flip = m.determinant() < 0;
    _n.getNormalMatrix(m);
    const p = g.getAttribute('position'), n = g.getAttribute('normal');
    const tone = vary ? 1 + (this.dice.next() * 2 - 1) * vary : 1;
    const base = new THREE.Color(color).multiplyScalar(tone);
    for (let i = 0; i < p.count; i += 3) for (let j = 0; j < 3; j++) {
      const k = i + (flip ? 2 - j : j);
      _v.fromBufferAttribute(p as THREE.BufferAttribute, k);
      _c.copy(base);
      shade?.(_v, _c);
      _v.applyMatrix4(m);
      this.position.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(n as THREE.BufferAttribute, k).applyMatrix3(_n).normalize();
      this.normal.push(_v.x, _v.y, _v.z);
      this.color.push(_c.r, _c.g, _c.b);
    }
    if (g !== geometry) g.dispose();
    geometry.dispose();
    return this;
  }

  box(w: number, h: number, d: number, color: THREE.ColorRepresentation, place: Place = {}, vary = 0): this {
    return this.add(new THREE.BoxGeometry(w, h, d), color, place, vary);
  }

  /** A box with its upright edges and rims cut: worn stone, upholstery. */
  block(w: number, h: number, d: number, bevel: number, color: THREE.ColorRepresentation, place: Place = {}, vary = 0): this {
    return this.add(blockGeometry(w, h, d, bevel), color, place, vary);
  }

  tube(top: number, bottom: number, h: number, sides: number, color: THREE.ColorRepresentation, place: Place = {}, vary = 0, open = false): this {
    return this.add(new THREE.CylinderGeometry(top, bottom, h, sides, 1, open), color, place, vary);
  }

  ball(r: number, color: THREE.ColorRepresentation, place: Place = {}, detail: [number, number] = [14, 10], vary = 0): this {
    return this.add(new THREE.SphereGeometry(r, detail[0], detail[1]), color, place, vary);
  }

  ring(r: number, thick: number, color: THREE.ColorRepresentation, place: Place = {}, detail: [number, number] = [8, 24], arc = Math.PI * 2): this {
    return this.add(new THREE.TorusGeometry(r, thick, detail[0], detail[1], arc), color, place);
  }

  /** A profile (radius, height) turned about the y axis. */
  turn(profile: readonly (readonly [number, number])[], sides: number, color: THREE.ColorRepresentation, place: Place = {}, vary = 0): this {
    return this.add(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), sides), color, place, vary);
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

/** A box whose twelve edges are cut flat by `b`. Flat shaded faces: it reads as cut stone. */
export function blockGeometry(w: number, h: number, d: number, b: number): THREE.BufferGeometry {
  const x = w / 2, y = h / 2, z = d / 2, c = Math.min(b, x * .9, y * .9, z * .9);
  const position: number[] = [], normal: number[] = [];
  const a = new THREE.Vector3(), e = new THREE.Vector3(), f = new THREE.Vector3();
  const face = (...points: [number, number, number][]): void => {
    a.set(...points[0]); e.set(...points[1]).sub(a); f.set(...points[2]).sub(a); e.cross(f).normalize();
    // (wound outward whichever way the corners were listed: the solid is convex about its centre)
    const out = e.dot(a) >= 0; if (!out) e.negate();
    for (let i = 1; i < points.length - 1; i++) {
      const tri = out ? [points[0], points[i], points[i + 1]] : [points[0], points[i + 1], points[i]];
      for (const p of tri) { position.push(...p); normal.push(e.x, e.y, e.z); }
    }
  };
  for (const s of [-1, 1]) {
    face([s * x, -y + c, -z + c], [s * x, y - c, -z + c], [s * x, y - c, z - c], [s * x, -y + c, z - c]);
    face([-x + c, s * y, -z + c], [x - c, s * y, -z + c], [x - c, s * y, z - c], [-x + c, s * y, z - c]);
    face([-x + c, -y + c, s * z], [x - c, -y + c, s * z], [x - c, y - c, s * z], [-x + c, y - c, s * z]);
    for (const t of [-1, 1]) {
      face([s * x, t * (y - c), -z + c], [s * (x - c), t * y, -z + c], [s * (x - c), t * y, z - c], [s * x, t * (y - c), z - c]);
      face([s * x, -y + c, t * (z - c)], [s * (x - c), -y + c, t * z], [s * (x - c), y - c, t * z], [s * x, y - c, t * (z - c)]);
      face([-x + c, s * y, t * (z - c)], [-x + c, s * (y - c), t * z], [x - c, s * (y - c), t * z], [x - c, s * y, t * (z - c)]);
      for (const u of [-1, 1])
        face([s * x, t * (y - c), u * (z - c)], [s * (x - c), t * y, u * (z - c)], [s * (x - c), t * (y - c), u * z]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  return g;
}

/** A soft round glow, white on nothing. Null where there is no canvas to draw it on. */
export function glowTexture(size = 64, core = .12): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  const g = canvas.getContext('2d'); if (!g || typeof g.createRadialGradient !== 'function') return null;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(core, 'rgba(255,255,255,.75)');
  grad.addColorStop(.45, 'rgba(255,255,255,.22)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.NoColorSpace;
  return texture;
}

/** Free what a subtree owns. */
export function disposeTree(root: THREE.Object3D): void {
  const seen = new Set<{ dispose(): void }>();
  root.traverse(object => {
    const mesh = object as THREE.Mesh;
    if (mesh.geometry) seen.add(mesh.geometry);
    for (const material of mesh.material ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : []) {
      seen.add(material);
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) seen.add(value);
    }
    if (object instanceof THREE.InstancedMesh) object.dispose();
  });
  for (const item of seen) item.dispose();
}

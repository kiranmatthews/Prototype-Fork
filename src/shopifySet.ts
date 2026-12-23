import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CustomComponent, CustomLevelData } from './level';
import { hungBanner, type ShopifyCloth, type ShopifyPattern } from './shopifyParkCloth';
import { loadShopifyParkVisual, SHOPIFY_PARKS, type ShopifyLook, type ShopifyParkVisual } from './shopifyParkVisual';
import { PARK_SCALE } from './shopifySkate/riderScale';
import { warehouseTextureLoader } from './warehouseTextureLoader';

/**
 * A COURSE DRESSED AS A SHOPIFY PARK (a level's `shopifySet`).
 *
 * The level keeps its own ground, its own rules and its own physics: it is not a skatepark, and not a triangle of what
 * is ridden comes from here. What it borrows is the look of a park of the archived Shopify skate build: that park's
 * picture stands beside the course (its sky, its sea and its town with it), the whole frame is drawn in its toon light
 * and ink (shopifyToon.ts), and every component that names a `paint` is clad in that park's own surfaces: its slabs,
 * planks and plywood, its bowls' checkers, and the four patterns of its banners painted on concrete.
 *
 * The cladding is one picture-only mesh hung on each part. The part itself is left as it was built, to be stood on, hit
 * and listened to, and is only no longer drawn. Until the park has loaded (or if it cannot be) the course is drawn as
 * it was built.
 */
export interface ShopifySetData {
  /** Which park, and where that park's own origin stands (level metres). */
  park: string;
  at: [number, number, number];
  /** Leaves out what its town has west of this line (level x). */
  west?: number;
  /** Pieces the park's file models by themselves, stood about the course: [name, x, foot, z, yaw, scale]. */
  pieces?: [string, number, number, number, number?, number?][];
  /** Its palms: [x, foot, z, yaw, scale]. */
  palms?: [number, number, number, number?, number?][];
  /** Banners in its wind: [pattern, x, top, z, yaw, width, height]; the corner is the top left one, seen from in front. */
  banners?: [string, number, number, number, number, number, number][];
  /** Timbers and blocks: [paint `sides|top`, x, y, z (its middle), across, up, deep, yaw, lean], in degrees. */
  beams?: [string, number, number, number, number, number, number, number?, number?][];
  /** Round things: [paint `side|top`, x, foot, z, radius, height, radius at the top, sides]. */
  columns?: [string, number, number, number, number, number, number?, number?][];
}

// ------------------------------------------------------------- THE PAINTS --
/** The ground a board covers in one beat at its cruise, in the park's metres: a slab of a painted deck is this long, so
 * that its joints pass under the wheels in time (levels/pier-pressure.ts). */
const SLAB = 5.6 / PARK_SCALE;
const settings = (baseColor: string, joints: boolean, more: Record<string, unknown> = {}): Record<string, unknown> => ({
  baseColor, slabSize: [SLAB, 3.75], joints, lineWidth: .035, lineDarkness: .42, slabTint: .05, grain: true, stains: true, dotSpacing: .07, dotShade: 1, ...more });
const slab = (color: string): ShopifyLook => ({ kind: 'concrete', mapping: 'uv', settings: settings(color, true) });
const plain = (color: string): ShopifyLook => ({ kind: 'concrete', mapping: 'uv', settings: settings(color, false) });
const checks = (colorA: string, colorB: string, checkerSize = .35): ShopifyLook => ({ kind: 'painted', mapping: 'uv', settings: settings('#dac0a8', false),
  paint: { pattern: 1, colorA, colorB, checkerSize, period: checkerSize * 6, seamV: -1, seamWidth: 0, seamDarkness: 0 } });
const print = (pattern: ShopifyPattern, shapes: string, ground: string, cell: number): ShopifyLook => ({ kind: 'print', mapping: 'uv', settings: settings('#dac0a8', false),
  print: { pattern, shapes, ground, cell } });
const image = (what: Record<string, unknown>): ShopifyLook => ({ kind: 'image', mapping: 'uv', settings: settings('#ffffff', false, { slabSize: [10000, 10000] }), image: { rect: [0, 0, 1, 1], grain: true, ...what } });

/** What a component's `paint` may name, the archive's own colours throughout. */
const PAINTS: Readonly<Record<string, ShopifyLook>> = {
  // ground
  tan: slab('#dac0a8'), salmon: slab('#f2b0a1'), pink: slab('#e8846f'), teal: slab('#71bfb4'), gold: slab('#d9a64b'), lilac: slab('#b79be8'),
  planks: image({ procedural: 'planks', size: [5.04, 9.2] }), ply: image({ lines: 'plywood', size: [2.44, -1.22] }),
  // plain faces and trims
  cream: plain('#f3ece0'), grey: plain('#9b9994'), dark: plain('#3e4547'), timber: plain('#835938'), post: plain('#6b4429'), red: plain('#e33a32'), blue: plain('#4F6BE0'),
  coral: plain('#FB6B58'), plum: plain('#2B0037'), violet: plain('#5433eb'), mint: plain('#CAE5D7'), yellow: plain('#f8cb5d'),
  brick: { kind: 'tiles', pattern: 'bricks', color: '#a8543c' },
  // its bowls
  'check-coral': checks('#e8846f', '#f2b0a1'), 'check-teal': checks('#71bfb4', '#efe2cd'), 'check-navy': checks('#46557f', '#e8846f'),
  'check-violet': checks('#5433eb', '#b79be8'), 'check-gold': checks('#d9a64b', '#f4e3b8'), 'check-black': checks('#f3ece0', '#1d1f22', .28),
  // its banners' four patterns, small for a deck's edge and large for a wall
  'waves-blue': print('scurve', '#4F6BE0', '#F4E9C2', .3), 'waves-plum': print('scurve', '#2B0037', '#C288F7', .3), 'waves-coral': print('scurve', '#FB6B58', '#F4E9C2', .3),
  'bricks-green': print('bricks', '#076C01', '#FB6B58', .22), 'weave-green': print('wavycheck', '#003E2D', '#CAE5D7', .2), 'slant-orange': print('diagonal', '#F55706', '#DCCBF5', .2),
  'big-waves-blue': print('scurve', '#4F6BE0', '#F4E9C2', .75), 'big-waves-plum': print('scurve', '#2B0037', '#C288F7', .75), 'big-waves-coral': print('scurve', '#FB6B58', '#F4E9C2', .75),
  'big-bricks-green': print('bricks', '#076C01', '#FB6B58', .55), 'big-weave-green': print('wavycheck', '#003E2D', '#CAE5D7', .5), 'big-slant-orange': print('diagonal', '#F55706', '#DCCBF5', .5),
  // arrows up a ramp
  chevrons: { kind: 'chevron', mapping: 'uv', settings: settings('#dac0a8', false), chevron: { colorA: '#FB6B58', colorB: '#f3ece0', colorC: '#d9a64b', stripeWidth: .3, slope: .9 } },
};
/** (the table is the file's too, whose names these must not take) */
const own = (name: string): string => `course ${name}`;
const LOOKS: Readonly<Record<string, ShopifyLook>> = Object.fromEntries(Object.entries(PAINTS).map(([name, look]) => [own(name), look]));

/** (a deck whose third name is `free` stands on nothing: something else is seen to carry it) */
const FREE = 'free';
const PAINT_NAMES: ReadonlySet<string> = new Set([...Object.keys(PAINTS), FREE]);
/** Whether a component's `paint` is one: the paint it is ridden on, that of its sides, and (a pipe's) of its decks and its edge. */
export const validShopifyPaint = (value: unknown): value is string =>
  typeof value === 'string' && value.length < 120 && value.split('|').length <= 4 && value.split('|').every(name => PAINT_NAMES.has(name));

const PAINTED: ReadonlySet<string> = new Set(['platform', 'ramp', 'wall', 'vertramp', 'mesh']);
export const wearsShopifyPaint = (type: string): boolean => PAINTED.has(type);

const PATTERN_NAMES: ReadonlySet<string> = new Set(['bricks', 'wavycheck', 'scurve', 'diagonal']);
const LIMIT = 1024;
const numbers = (list: readonly unknown[], least: number, most: number): boolean =>
  list.length >= least && list.length <= most && list.every(n => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 100000);
export function validShopifySet(value: unknown): value is ShopifySetData {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const set = value as Record<string, unknown>, rows = (list: unknown): list is unknown[][] => Array.isArray(list) && list.length <= LIMIT && list.every(Array.isArray);
  if (!Object.keys(set).every(key => ['park', 'at', 'west', 'pieces', 'palms', 'banners', 'beams', 'columns'].includes(key))) return false;
  if (typeof set.park !== 'string' || !SHOPIFY_PARKS.has(set.park) || !Array.isArray(set.at) || !numbers(set.at, 3, 3)) return false;
  if (set.west !== undefined && !numbers([set.west], 1, 1)) return false;
  return (set.pieces === undefined || rows(set.pieces) && set.pieces.every(([name, ...at]) => typeof name === 'string' && /^[\w .-]{1,60}$/.test(name) && numbers(at, 3, 5)))
    && (set.palms === undefined || rows(set.palms) && set.palms.every(at => numbers(at, 3, 5)))
    && (set.banners === undefined || rows(set.banners) && set.banners.every(([pattern, ...at]) => typeof pattern === 'string' && PATTERN_NAMES.has(pattern) && numbers(at, 6, 6)))
    && (set.beams === undefined || rows(set.beams) && set.beams.every(([paint, ...at]) => validShopifyPaint(paint) && numbers(at, 6, 8)))
    && (set.columns === undefined || rows(set.columns) && set.columns.every(([paint, ...at]) => validShopifyPaint(paint) && numbers(at, 5, 7)));
}

// ----------------------------------------------------------- THE CLADDING --
type Point = readonly [number, number, number];
type Uv = readonly [number, number];
/** A picture-only shape, face by face, each face in a paint and with a line of ink round it. Its uvs are given in level metres. */
class Cladding {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly uv: number[] = [];
  private readonly parts: { count: number; look: string }[] = [];
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  /** Where what is added next stands, when it is not where the mesh itself will. */
  place: THREE.Matrix4 | null = null;
  get empty(): boolean { return this.position.length === 0; }

  /** Four corners in order round a face, the way it looks, and where on its paint each lies. `on`: it carries on the face before it. */
  quad(corners: readonly [Point, Point, Point, Point], out: Point, uvs: readonly [Uv, Uv, Uv, Uv], paint: string, on = false): void {
    const [p, q, r, s] = corners;
    this.a.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]); this.b.set(r[0] - p[0], r[1] - p[1], r[2] - p[2]);
    let facing = this.a.cross(this.b);
    if (facing.lengthSq() < 1e-12) { // (its first three corners lie in a line)
      this.a.set(r[0] - p[0], r[1] - p[1], r[2] - p[2]); this.b.set(s[0] - p[0], s[1] - p[1], s[2] - p[2]); facing = this.a.cross(this.b);
    }
    const order = facing.x * out[0] + facing.y * out[1] + facing.z * out[2] >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    const { place } = this, way = this.b.set(...out);
    if (place) way.transformDirection(place);
    for (const i of order) {
      this.a.set(...corners[i]); if (place) this.a.applyMatrix4(place);
      this.position.push(this.a.x, this.a.y, this.a.z); this.normal.push(way.x, way.y, way.z); this.uv.push(uvs[i][0] / PARK_SCALE, uvs[i][1] / PARK_SCALE);
    }
    const last = this.parts[this.parts.length - 1], look = own(paint);
    if (on && last?.look === look) last.count += 6; else this.parts.push({ count: 6, look });
  }

  /** A block between two corners. Each side is painted by name (none: that side is left off); `along` is the way its top's paint runs. */
  block(low: Point, high: Point, paint: { top?: string; front?: string; back?: string; left?: string; right?: string; under?: string }, along: 'x' | 'z' = 'x'): void {
    const [x0, y0, z0] = low, [x1, y1, z1] = high, w = x1 - x0, h = y1 - y0, d = z1 - z0;
    if (paint.top) this.quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0],
      along === 'x' ? [[0, 0], [w, 0], [w, d], [0, d]] : [[0, 0], [0, w], [d, w], [d, 0]], paint.top);
    if (paint.front) this.quad([[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1]], [0, 0, 1], [[0, 0], [w, 0], [w, h], [0, h]], paint.front);
    if (paint.back) this.quad([[x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [x1, y0, z0]], [0, 0, -1], [[0, 0], [w, 0], [w, h], [0, h]], paint.back);
    if (paint.left) this.quad([[x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0]], [-1, 0, 0], [[0, 0], [d, 0], [d, h], [0, h]], paint.left);
    if (paint.right) this.quad([[x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1]], [1, 0, 0], [[0, 0], [d, 0], [d, h], [0, h]], paint.right);
    if (paint.under) this.quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], [[0, 0], [w, 0], [w, d], [0, d]], paint.under);
  }

  /** A timber from one point to another, square in section, turned to face the picture. */
  timber(from: Point, to: Point, thick: number, paint: string): void {
    const along = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]), length = along.length();
    if (length < 1e-6) return;
    along.normalize();
    const deep = Math.abs(along.z) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
    const wide = new THREE.Vector3().crossVectors(deep, along).normalize(), t = thick / 2;
    deep.crossVectors(along, wide).normalize();
    const at = (end: Point, w: number, d: number): Point => [end[0] + wide.x * w * t + deep.x * d * t, end[1] + wide.y * w * t + deep.y * d * t, end[2] + wide.z * w * t + deep.z * d * t];
    for (const [axis, sign] of [[deep, 1], [deep, -1], [wide, 1], [wide, -1]] as const) {
      const flat = axis === deep, out: Point = [axis.x * sign, axis.y * sign, axis.z * sign];
      const p = (end: Point, side: number): Point => flat ? at(end, side, sign) : at(end, sign, side);
      this.quad([p(from, -1), p(from, 1), p(to, 1), p(to, -1)], out, [[0, 0], [0, thick], [length, thick], [length, 0]], paint);
    }
  }

  /** A round bar between two points. */
  bar(from: Point, to: Point, radius: number, paint: string, sides = 10): void {
    const along = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]), length = along.length();
    if (length < 1e-6) return;
    along.normalize();
    const u = new THREE.Vector3(Math.abs(along.y) > .9 ? 1 : 0, Math.abs(along.y) > .9 ? 0 : 1, 0).cross(along).normalize(), v = new THREE.Vector3().crossVectors(along, u);
    const rim = (i: number): THREE.Vector3 => { const a = i / sides * Math.PI * 2; return new THREE.Vector3().addScaledVector(u, Math.cos(a)).addScaledVector(v, Math.sin(a)); };
    const at = (end: Point, n: THREE.Vector3): Point => [end[0] + n.x * radius, end[1] + n.y * radius, end[2] + n.z * radius];
    for (let i = 0; i < sides; i++) {
      const a = rim(i), b = rim(i + 1), out = a.clone().add(b).normalize(), arc = Math.PI * 2 * radius / sides;
      this.quad([at(from, a), at(to, a), at(to, b), at(from, b)], [out.x, out.y, out.z], [[i * arc, 0], [i * arc, length], [(i + 1) * arc, length], [(i + 1) * arc, 0]], paint, i > 0);
    }
    for (const [end, sign] of [[from, -1], [to, 1]] as const) for (let i = 0; i < sides; i++)
      this.quad([end, at(end, rim(i)), at(end, rim(i + .5)), at(end, rim(i + 1))], [along.x * sign, along.y * sign, along.z * sign], [[0, 0], [0, 0], [0, 0], [0, 0]], paint, i > 0);
  }

  /** A round thing standing on its foot: a post, a tower, a cone. */
  column(foot: Point, height: number, low: number, high: number, sides: number, side: string, top: string): void {
    const [x, y, z] = foot, lean = (low - high) / height, rim = (i: number): [number, number] => { const a = (i + .5) / sides * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; };
    for (let i = 0; i < sides; i++) {
      const [ax, az] = rim(i), [bx, bz] = rim(i + 1), out = this.b.set(ax + bx, 0, az + bz).normalize().setY(lean).normalize().toArray() as unknown as Point;
      const arc = Math.PI * 2 * Math.max(low, high) / sides;
      this.quad([[x + ax * high, y + height, z + az * high], [x + bx * high, y + height, z + bz * high], [x + bx * low, y, z + bz * low], [x + ax * low, y, z + az * low]], out,
        [[i * arc, 0], [(i + 1) * arc, 0], [(i + 1) * arc, height], [i * arc, height]], side, i > 0);
    }
    if (high > .01) for (let i = 0; i < sides; i++) {
      const [ax, az] = rim(i), [bx, bz] = rim(i + 1), mx = (ax + bx) / 2, mz = (az + bz) / 2, h = y + height;
      this.quad([[x, h, z], [x + ax * high, h, z + az * high], [x + mx * high, h, z + mz * high], [x + bx * high, h, z + bz * high]], [0, 1, 0],
        [[0, 0], [ax * high, az * high], [mx * high, mz * high], [bx * high, bz * high]], top, i > 0);
    }
  }

  /** The shape with its paints on it. */
  dressed(visual: ShopifyParkVisual): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    visual.dressing(geometry, this.parts);
    return geometry;
  }

  mesh(visual: ShopifyParkVisual, name: string): THREE.Mesh { return picture(this.dressed(visual), visual.courseMaterial, name); }
}

/** A mesh that is only looked at. */
function picture(geometry: THREE.BufferGeometry, material: THREE.Material, name: string): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name; mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.visualOnly = true;
  return mesh;
}

/** The pale kerb along a deck's edge: how tall, and how far it stands out. It is the same on every deck, so that what
 * can be stood on is told by one line. */
const KERB = { tall: .2, proud: .06 };
/** The trestles a deck stands on: how far apart, how thick, how far in from its edge. Under a high deck they are a roller
 * coaster's: twice as far apart, twice as thick and crossed all the way down. */
const TRESTLE = { bay: 5.6, thick: .4, brace: .2, inset: .55, storey: 5.6 }, HIGH = { over: 24, bay: 11.2, thick: .74, brace: .4, storey: 9 };

/** A deck: its paint on top, a kerb, its sides, and the trestle it stands on down to the sea. */
function clad(c: CustomComponent, along: 'x' | 'z', sea: number, lift: number): Cladding {
  const out = new Cladding(), [ride, face = 'cream', stand] = c.paint!.split('|'), [w, h, d] = c.s ?? [8, 1, 8];
  const x = w / 2, z = d / 2, top = h / 2 - lift, foot = -h / 2, kerb = Math.min(KERB.tall, h * .3);
  out.block([-x, foot, -z], [x, top, z], { top: ride, under: 'post' }, along);
  // (the kerb runs along the sides a deck is seen from: across the picture, and on a lane into it along both of its flanks too)
  const edges = along === 'x' ? ['front', 'back'] as const : ['front', 'back', 'left', 'right'] as const;
  for (const edge of ['front', 'back', 'left', 'right'] as const) {
    const kerbed = (edges as readonly string[]).includes(edge), p = KERB.proud, from = kerbed ? top - kerb : top;
    const low: Point = edge === 'front' ? [-x, foot, z] : edge === 'back' ? [-x, foot, -z] : edge === 'left' ? [-x, foot, -z] : [x, foot, -z];
    const high: Point = edge === 'front' ? [x, from, z] : edge === 'back' ? [x, from, -z] : edge === 'left' ? [-x, from, z] : [x, from, z];
    out.block(low, high, { [edge]: face });
    if (!kerbed) continue;
    const [kl, kh]: [Point, Point] = edge === 'front' ? [[-x, from, z - p], [x, top - .003, z + p]] : edge === 'back' ? [[-x, from, -z - p], [x, top - .003, -z + p]]
      : edge === 'left' ? [[-x - p, from, -z], [-x + p, top - .003, z]] : [[x - p, from, -z], [x + p, top - .003, z]];
    out.block(kl, kh, { top: 'cream', under: 'cream', [edge]: 'cream' });
  }
  if (stand !== FREE) trestle(out, x, z, foot, sea - c.p[1] - 1);
  return out;
}

function trestle(out: Cladding, x: number, z: number, foot: number, bed: number): void {
  const reach = foot - bed;
  if (reach < 1) return;
  const high = reach > HIGH.over, { bay: apart, thick, brace, storey: tall } = high ? HIGH : TRESTLE, inset = TRESTLE.inset, near = z - inset;
  const wide = 2 * (x - inset), bays = Math.max(1, Math.round(wide / apart)), bay = wide / bays;
  if (wide < thick) return;
  const post = (i: number): number => -x + inset + i * bay;
  for (let i = 0; i <= bays; i++) for (const side of [near, -near])
    out.block([post(i) - thick / 2, bed, side - thick / 2], [post(i) + thick / 2, foot, side + thick / 2], { front: 'timber', back: 'timber', left: 'timber', right: 'timber' });
  // (only the row that is seen is braced: from the side the near one, from the front the first pair)
  const storey = high ? reach / Math.max(1, Math.round(reach / tall)) : Math.min(tall, Math.max(2.4, bay)), storeys = Math.floor(reach / storey + .01), face = near + thick / 2;
  for (let k = 0; k < storeys; k++) {
    const y1 = foot - .3 - k * storey, y0 = y1 - storey + .5;
    out.timber([post(0) - .3, y1, face], [post(bays) + .3, y1, face], brace * 1.3, 'post');
    for (let i = 0; i < bays; i++) {
      const a = post(i), b = post(i + 1), up = (i + k) % 2 === 0;
      out.timber([a, up ? y0 : y1, face - .04], [b, up ? y1 : y0, face - .04], brace, 'timber');
      if (high) out.timber([a, up ? y1 : y0, face - .12], [b, up ? y0 : y1, face - .12], brace, 'timber');
    }
  }
}

/** A pipe seen across its section: its ride in checks up to a band under the lip, the lip's steel, its decks, and its cut end:
 * a stripe that follows the curve, and the wall under it. */
function cladPipe(c: CustomComponent, along: 'x' | 'z', lift: number): Cladding {
  const out = new Cladding(), [ride, body = 'cream', deck = 'planks', edge = 'cream'] = c.paint!.split('|');
  const across = Math.abs(((c.yaw ?? 0) % 180 + 180) % 180 - 90) < 1, half = c.w ?? 3, len = c.len ?? 30, base = c.p[1] - .02;
  const at = (off: number, y: number, l: number): Point => across ? [c.p[0] + l, y, c.p[2] + off] : [c.p[0] + off, y, c.p[2] + l];
  const way = (off: number, y: number, l: number): Point => across ? [l, y, off] : [off, y, l];
  const N = 26, BAND = .6, STRIPE = .34, near = len / 2, far = -len / 2;
  const flat = (o: number, l: number): Uv => (along === 'x') === !across ? [o, l + near] : [l + near, o];
  if (half > 0) {
    out.quad([at(-half, c.p[1], near), at(half, c.p[1], near), at(half, c.p[1], far), at(-half, c.p[1], far)], [0, 1, 0], [[0, 0], [0, 2 * half], [len, 2 * half], [len, 0]], ride);
    for (const [l, s] of [[near, 1], [far, -1]] as const)
      out.quad([at(-half, c.p[1], l), at(half, c.p[1], l), at(half, base - .01, l), at(-half, base - .01, l)], way(0, 0, s), [[0, 0], [2 * half, 0], [2 * half, .03], [0, .03]], edge);
  }
  for (const side of [-1, 1] as const) {
    const i = side < 0 ? 0 : 1, r = c.wallRise?.[i] ?? c.rise ?? 6, depth = c.wallDeck?.[i] ?? c.deck ?? 0;
    if (r <= 0) continue;
    const arc = r * Math.PI / 2, lip = half + r, top = c.p[1] + r, back = lip + depth;
    const curve = (k: number, off = 0): [number, number] => { const a = k / N * Math.PI / 2; return [half + (r + off) * Math.sin(a), c.p[1] + r - (r + off) * Math.cos(a)]; };
    for (let k = 0; k < N; k++) {
      const [x0, y0] = curve(k), [x1, y1] = curve(k + 1), a = (k + .5) / N * Math.PI / 2, s0 = k / N * arc, s1 = (k + 1) / N * arc, banded = s1 > arc - BAND;
      out.quad([at(side * x0, y0, near), at(side * x1, y1, near), at(side * x1, y1, far), at(side * x0, y0, far)], way(-side * Math.sin(a), Math.cos(a), 0),
        [[0, s0], [0, s1], [len, s1], [len, s0]], banded ? 'check-black' : ride, true);
    }
    // (the cut end: the stripe along the curve, never past the back of its own deck, and the wall under it)
    for (const [l, s] of [[near, 1], [far, -1]] as const) {
      const inner = (k: number): [number, number] => curve(k), outer = (k: number): [number, number] => { const [ox, oy] = curve(k, STRIPE); return [Math.min(ox, back), Math.max(oy, base)]; };
      for (let k = 0; k < N; k++) {
        const [ax, ay] = inner(k), [bx, by] = inner(k + 1), [cx, cy] = outer(k + 1), [dx, dy] = outer(k);
        out.quad([at(side * ax, ay, l), at(side * bx, by, l), at(side * cx, cy, l), at(side * dx, dy, l)], way(0, 0, s), [[ax, 0], [bx, 0], [bx, STRIPE], [ax, STRIPE]], edge, k > 0);
      }
      for (let k = 0; k < N; k++) {
        const [ax, ay] = outer(k), [bx, by] = outer(k + 1);
        if (bx - ax > 1e-4) out.quad([at(side * ax, ay, l), at(side * bx, by, l), at(side * bx, base, l), at(side * ax, base, l)], way(0, 0, s),
          [[side * ax, top - ay], [side * bx, top - by], [side * bx, top - base], [side * ax, top - base]], body, k > 0);
      }
      const [ox] = outer(N);
      if (back - ox > .02) {
        const under = top - KERB.tall;
        out.quad([at(side * ox, under, l), at(side * back, under, l), at(side * back, base, l), at(side * ox, base, l)], way(0, 0, s),
          [[side * ox, KERB.tall], [side * back, KERB.tall], [side * back, top - base], [side * ox, top - base]], body);
        // (the deck's kerb, carried on from the deck beside it)
        const p = KERB.proud * s, y = top - .003;
        out.quad([at(side * (lip + .02), y, l + p), at(side * back, y, l + p), at(side * back, under, l + p), at(side * (lip + .02), under, l + p)], way(0, 0, s), [[0, 0], [1, 0], [1, .2], [0, .2]], 'cream');
        out.quad([at(side * (lip + .02), y, l - p), at(side * back, y, l - p), at(side * back, y, l + p), at(side * (lip + .02), y, l + p)], [0, 1, 0], [[0, 0], [1, 0], [1, .1], [0, .1]], 'cream');
      }
    }
    out.quad([at(side * back, top, near), at(side * back, top, far), at(side * back, base, far), at(side * back, base, near)], way(side, 0, 0), [[0, 0], [len, 0], [len, top - base], [0, top - base]], body);
    if (depth > 0) out.quad([at(side * lip, top - lift, near), at(side * back, top - lift, near), at(side * back, top - lift, far), at(side * lip, top - lift, far)], [0, 1, 0],
      [flat(0, near), flat(depth, near), flat(depth, far), flat(0, far)], deck);
    out.bar(at(side * lip, top - .02, near + .08), at(side * lip, top - .02, far - .08), .1, 'grey');
  }
  return out;
}

/** A ramp's slope: arrows up it, and plain sides. */
function cladRamp(mesh: THREE.Mesh, c: CustomComponent): Cladding {
  const out = new Cladding(), [ride, face = 'ply'] = c.paint!.split('|'), box = mesh.geometry as THREE.BoxGeometry, { width: w, height: h, depth: d } = box.parameters;
  const x = w / 2, y = h / 2, z = d / 2;
  out.quad([[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]], [0, 1, 0], [[-x, 0], [x, 0], [x, d], [-x, d]], ride);
  for (const s of [-1, 1]) {
    out.quad([[s * x, y, z], [s * x, y, -z], [s * x, y - .2, -z], [s * x, y - .2, z]], [s, 0, 0], [[0, 0], [d, 0], [d, .2], [0, .2]], 'cream');
    out.quad([[s * x, y - .2, z], [s * x, y - .2, -z], [s * x, -y, -z], [s * x, -y, z]], [s, 0, 0], [[0, 0], [d, 0], [d, h - .2], [0, h - .2]], face);
  }
  out.quad([[-x, y, -z], [x, y, -z], [x, -y, -z], [-x, -y, -z]], [0, 0, -1], [[0, 0], [w, 0], [w, h], [0, h]], face);
  return out;
}

/** A wall: its two broad faces in one paint, its edges in the other, and a kerb along its top. */
function cladWall(c: CustomComponent): Cladding {
  const out = new Cladding(), [face, trim = 'cream'] = c.paint!.split('|'), [w, h, d] = c.s ?? [8, 4, 1], x = w / 2, y = h / 2, z = d / 2;
  out.block([-x, -y, -z], [x, y - .24, z], { front: face, back: face, left: face, right: face, under: trim });
  out.block([-x - .05, y - .24, -z - .05], [x + .05, y, z + .05], { top: trim, front: trim, back: trim, left: trim, right: trim, under: trim });
  return out;
}

/** A loop's ribbon given a body: its ride inside, a rim along both of its edges, and its back. (Its points come two by two
 * along it: createLoopMeshData. A loop that stands across a side view has a body already, striped rims, shell and frame:
 * dressSideLoop. That one is given its ride.) */
function cladRibbon(c: CustomComponent): Cladding {
  const out = new Cladding(), [ride, rim = 'cream', back = rim] = c.paint!.split('|'), THICK = .34, w = c.w ?? 2;
  const p = c.vertices ?? [], n = c.normals ?? [], rungs = Math.floor(p.length / 6);
  if (n.length < p.length) return out;
  const inside = (i: number): Point => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];
  const facing = (i: number, way = 1): Point => [n[i * 3] * way, n[i * 3 + 1] * way, n[i * 3 + 2] * way];
  const outside = (i: number): Point => [p[i * 3] - n[i * 3] * THICK, p[i * 3 + 1] - n[i * 3 + 1] * THICK, p[i * 3 + 2] - n[i * 3 + 2] * THICK];
  const step = (k: number): number => Math.hypot(...[0, 1, 2].map(axis => p[(k + 1) * 6 + axis] - p[k * 6 + axis]));
  const round = (face: (k: number, from: number, to: number) => void): void => { for (let k = 0, run = 0; k + 1 < rungs; k++) { const to = run + step(k); face(k, run, to); run = to; } };
  round((k, from, to) => { const a = k * 2; out.quad([inside(a), inside(a + 1), inside(a + 3), inside(a + 2)], facing(a), [[from, 0], [from, w], [to, w], [to, 0]], ride, k > 0); });
  if (c.loopSide) return out;
  for (const s of [0, 1]) round((k, from, to) => {
    const a = k * 2 + s, b = k * 2 + 1 - s, d = a + 2, flank = new THREE.Vector3(...inside(a)).sub(new THREE.Vector3(...inside(b))).normalize();
    out.quad([inside(a), inside(d), outside(d), outside(a)], [flank.x, flank.y, flank.z], [[from, 0], [to, 0], [to, THICK], [from, THICK]], rim, k > 0);
  });
  round((k, from, to) => { const a = k * 2; out.quad([outside(a), outside(a + 1), outside(a + 3), outside(a + 2)], facing(a, -1), [[from, 0], [from, w], [to, w], [to, 0]], back, k > 0); });
  return out;
}

/** How long a stretch of the course is whose standing pieces are drawn, or left out of the picture, together. */
const STRETCH = 56;

export class ShopifySet {
  readonly ready: Promise<void>;
  /** Why the park never came, where it did not. */
  failed: string | null = null;
  diagnostics: { clad: number; pieces: number; palms: number; banners: number; beams: number; columns: number; drawn: number } | null = null;
  private visual: ShopifyParkVisual | null = null;
  private disposed = false;
  private readonly undrawn: { mesh: THREE.Mesh; material: THREE.Material | THREE.Material[]; unseen: THREE.Material }[] = [];
  private readonly made: THREE.Mesh[] = [];

  constructor(private readonly root: THREE.Object3D, private readonly data: CustomLevelData, private readonly set: ShopifySetData) {
    // (a level built without a picture, by a test or a tool, wears none of this)
    this.ready = warehouseTextureLoader() ? this.load().catch(error => {
      this.failed = error instanceof Error ? error.message : String(error);
      console.warn(`The course's Shopify park "${set.park}" could not be loaded: ${this.failed}`);
    }) : Promise.resolve();
  }

  private async load(): Promise<void> {
    const { set } = this, at = new THREE.Vector3(...set.at);
    const park = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z).sub(at).divideScalar(PARK_SCALE);
    const cloths: ShopifyCloth[] = (set.banners ?? []).map(([pattern, x, y, z, yaw, width, height], i) =>
      hungBanner(`course banner ${i + 1}`, park(x, y, z), THREE.MathUtils.degToRad(yaw), width / PARK_SCALE, height / PARK_SCALE, pattern as ShopifyPattern, i % 2 === 1));
    const visual = await loadShopifyParkVisual(set.park, { looks: LOOKS, pieces: [...new Set((set.pieces ?? []).map(([name]) => name))], cloths,
      ...(set.west === undefined ? {} : { west: (set.west - at.x) / PARK_SCALE }) });
    if (this.disposed) { visual.dispose(); return; }
    this.visual = visual;
    visual.root.position.copy(at); visual.root.updateMatrixWorld(true);
    this.root.add(visual.root);
    visual.palms((set.palms ?? []).map(([x, y, z, yaw = 0, scale = 1]) => ({ foot: park(x, y, z), yaw: THREE.MathUtils.degToRad(yaw), scale })));
    // (the park's sea stands 1.8 of its metres under its own origin)
    const clad = this.dress(visual, at.y - 1.8 * PARK_SCALE);
    this.stand(visual);
    this.diagnostics = { clad, pieces: set.pieces?.length ?? 0, palms: set.palms?.length ?? 0, banners: cloths.length, beams: set.beams?.length ?? 0, columns: set.columns?.length ?? 0, drawn: visual.drawn };
  }

  /** Everything that only stands about, put together in one mesh for each stretch of the course. */
  private stand(visual: ShopifyParkVisual): void {
    const { set } = this, stretches = new Map<string, { timber: Cladding; pieces: THREE.BufferGeometry[] }>(), turn = new THREE.Euler(), size = new THREE.Vector3(), spin = new THREE.Quaternion();
    const stretch = (x: number, z: number): { timber: Cladding; pieces: THREE.BufferGeometry[] } => {
      const key = `${Math.floor(x / STRETCH)}:${Math.floor(z / STRETCH)}`;
      let found = stretches.get(key);
      if (!found) stretches.set(key, found = { timber: new Cladding(), pieces: [] });
      return found;
    };
    const placed = (x: number, y: number, z: number, yaw: number, lean: number, scale: number): THREE.Matrix4 =>
      new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), spin.setFromEuler(turn.set(0, THREE.MathUtils.degToRad(yaw), THREE.MathUtils.degToRad(lean), 'YXZ')), size.setScalar(scale));
    for (const [name, x, y, z, yaw = 0, scale = 1] of set.pieces ?? []) {
      const piece = visual.piece(name);
      if (piece) stretch(x, z).pieces.push(piece.clone().applyMatrix4(placed(x, y, z, yaw, 0, scale)));
    }
    for (const [paint, x, y, z, w, h, d, yaw = 0, lean = 0] of set.beams ?? []) {
      const [face, top = face] = paint.split('|'), { timber } = stretch(x, z);
      timber.place = placed(x, y, z, yaw, lean, 1);
      timber.block([-w / 2, -h / 2, -d / 2], [w / 2, h / 2, d / 2], { top, front: face, back: face, left: face, right: face, under: face });
    }
    for (const [paint, x, y, z, low, height, high = low, sides = 14] of set.columns ?? []) {
      const [side, top = side] = paint.split('|'), { timber } = stretch(x, z);
      timber.place = null; timber.column([x, y, z], height, low, high, sides, side, top);
    }
    for (const [key, { timber, pieces }] of stretches) {
      const parts = [...pieces];
      if (!timber.empty) parts.push(timber.dressed(visual));
      const whole = parts.length > 1 ? mergeGeometries(parts) : parts[0];
      if (parts.length > 1) for (const part of parts) part.dispose();
      if (!whole) continue;
      whole.computeBoundingSphere();
      const mesh = picture(whole, visual.courseMaterial, `Course: what stands about ${key}`);
      this.root.add(mesh); this.made.push(mesh);
    }
  }

  /** Hangs each painted component's cladding on it. */
  private dress(visual: ShopifyParkVisual, sea: number): number {
    const { components } = this.data, lines = components.filter(c => c.t === 'zone' && c.sideOn === true && c.s);
    // A course runs along x where it is seen from the side, and into the picture everywhere else.
    const along = (c: CustomComponent): 'x' | 'z' => lines.some(({ p, s }) => Math.abs(c.p[0] - p[0]) <= s![0] / 2 && Math.abs(c.p[2] - p[2]) <= s![2] / 2) ? 'x' : 'z';
    let count = 0;
    for (const holder of [...this.root.children]) {
      const index = holder.userData.editorIdx as number | undefined, c = index === undefined ? undefined : components[index];
      if (!c?.paint || c.invisible) continue;
      const mesh = holder as THREE.Mesh, lift = (index! % 5) * .002; // (two decks that lap over one another do not flicker)
      const clothes = c.t === 'vertramp' ? cladPipe(c, along(c), lift) : !mesh.isMesh ? null : c.t === 'platform' ? clad(c, along(c), sea, lift)
        : c.t === 'ramp' ? cladRamp(mesh, c) : c.t === 'wall' ? cladWall(c) : c.t === 'mesh' && c.loopRadius ? cladRibbon(c) : null;
      if (!clothes || clothes.empty) continue;
      holder.traverse(node => { const part = node as THREE.Mesh; if (part.isMesh && !part.userData.visualOnly) this.unsee(part); });
      const worn = clothes.mesh(visual, `Course: ${c.nm ?? c.t}`);
      holder.add(worn); this.made.push(worn); count++;
    }
    return count;
  }

  /** A part goes on being everything it was but drawn: its material stands in for itself, kind of surface and all, unseen. */
  private unsee(mesh: THREE.Mesh): void {
    const first = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material, unseen = first.clone();
    unseen.visible = false;
    this.undrawn.push({ mesh, material: mesh.material, unseen });
    mesh.material = unseen;
  }

  get motion(): ShopifyParkVisual['motion'] | null { return this.visual?.motion ?? null; }

  update(dt: number): void { this.visual?.update(dt); }

  dispose(): void {
    this.disposed = true;
    for (const { mesh, material, unseen } of this.undrawn) { mesh.material = material; unseen.dispose(); }
    this.undrawn.length = 0;
    for (const mesh of this.made) { mesh.removeFromParent(); mesh.geometry.dispose(); }
    this.made.length = 0;
    this.visual?.root.removeFromParent(); this.visual?.dispose(); this.visual = null;
  }
}

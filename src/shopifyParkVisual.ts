import * as THREE from 'three';
import {GLTFLoader, type GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {toCreasedNormals} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {warehouseTextureLoader} from './warehouseTextureLoader';
import {PARK_SCALE} from './shopifySkate/riderScale';
import {prepareAtlantis} from './shopifyAtlantis';
import {PARK_FRAGMENT, PARK_SHADOW_FADE, PARK_VERTEX, WATER_FRAGMENT, WATER_VERTEX} from './shopifyParkShaders';
import {createShopifyParkSky, SKY_HORIZON, type ShopifyParkSky} from './shopifyParkSky';
import {findShopifyCloths, shopifyClothGeometry, shopifyClothTable, type ShopifyCloth} from './shopifyParkCloth';
import {readShopifyHedges, type ShopifyHedges} from './shopifyParkHedges';
import {HedgeEffects} from './shopifyHedgeEffects';
import {hedgeMaterials} from './shopifyHedgeShaders';
import {IVY_LEAF_COLOURS, readShopifyIvy, type ShopifyIvy} from './shopifyParkIvy';

// The picture of a park of the archived Shopify skate build, drawn by the
// main game.
//
// The archive's level file holds the whole park twice: the pieces its author
// modelled, and the same pieces merged for drawing (one mesh of every surface,
// one of the decals, one of the glass, and the palms and plants that sway),
// with a table of the looks its vertices name. This reads that file as the
// archive does: it keeps the merged meshes and the few pieces left out of
// them, drops the merged pieces' sources, the collision-only shapes and the
// rail lines, and dresses what is left in shopifyParkShaders.ts's looks from
// the file's own table. Nothing of the archive's goals, characters or pickups
// is read. What the archive animates for the eye alone (its sky, its water, its
// globe, its screens, its turbines, its banners and sails, and its ivy) moves
// here by the time the park is drawn at, never by the level's own clock: none
// of it touches the simulation.

export interface ShopifyParkVisual {
  /** In the level's own metres. */
  root: THREE.Object3D;
  drawn: number; triangles: number;
  /** How many pieces cast a shadow as shapes of their own. */
  casters: number;
  /** What the archive animates for the eye, as last drawn (for checks). */
  readonly motion: {time: number; sky: {dome: number; clouds: number}; screens: number; falls: number; globe: boolean;
    wash: boolean; turbines: number; turbineTurn: number; cloths: {banners: number; sails: number}; ivy: {leaves: number; strands: number}; hedges: number};
  /** The park's conveyors as the file lists them (its own metres): what shopifyParkMotion.ts runs. */
  readonly conveyors: readonly ShopifyConveyor[];
  readonly hedgeEffects: HedgeEffects | null;
  /** Readies a shape of the level's own to be drawn as the park's pieces are, in its light and with its ink line, and
   * hands back the material it wears. `_uber_color` in the shape is its colour (white if it has none); `parts`, how
   * many of its points each of its surfaces has, where it is more than one (each takes an ink line of its own). */
  wear(geometry: THREE.BufferGeometry, double: boolean, parts?: readonly number[]): THREE.Material;
  /** The one material every shape of a course's own wears, once `dressing` has painted it. */
  readonly courseMaterial: THREE.Material;
  /** Paints a shape of a course's own from the park's table of looks, part by part (each so many of its points, in the
   * looks' own names, a colour '#rrggbb', or 'metal #rrggbb'). Its `uv` is in the park's metres. Each part takes an ink
   * line of its own. */
  dressing(geometry: THREE.BufferGeometry, parts: readonly {count: number; look: string}[]): void;
  /** One of the pieces the file models by itself (asked for when the park was loaded), stood on its own foot with its
   * middle over the origin, in the level's metres, painted. */
  piece(name: string): THREE.BufferGeometry | null;
  /** More of the park's own palms, each where its foot stands (the park's metres), turned and scaled. */
  palms(at: readonly {foot: THREE.Vector3; yaw: number; scale: number}[]): void;
  update(dt: number): void;
  dispose(): void;
}

/** What a course dressed as a park (shopifySet.ts) has it loaded with: looks of its own beside the file's, the names of
 * the pieces it will stand about, and the cloths it hangs (in the park's metres). */
export interface ShopifyParkExtras {
  looks?: Readonly<Record<string, ShopifyLook>>;
  pieces?: readonly string[];
  cloths?: readonly ShopifyCloth[];
  /** How far west (its own x) its town is wanted: what the merged picture has beyond that is left out. */
  west?: number;
}

/** A conveyor as the archive's file describes one (`userData.conveyor`), in the park's own metres. */
export interface ShopifyConveyor {
  name: string;
  /** Its middle line, and which way is up along it. */
  points: THREE.Vector3[]; ups: THREE.Vector3[];
  /** Metres a second, and its length. */
  speed: number; length: number; width: number;
  boxes: {s: number; offset: number; yaw: number; size: [number, number, number]; lift: number; look: number;
    on?: {box: number; at: [number, number, number]; yaw: number}}[];
  /** Where it goes into the wall at either end: the wall's plane, and how deep the dark goes. */
  hallways: {end: 'start' | 'end'; s: number; plane: [number, number, number, number]; depth: number}[];
  /** Whether a rider stands on its boxes (the archive lets him on the first belt's, not the second's). */
  solid: boolean;
}
/** The belt whose boxes the archive's riders pass through. */
const GHOST_BELTS: ReadonlySet<string> = new Set(['conveyor_belt_02']);

const ASSETS = 'skate/assets/';
const MODELS: Readonly<Record<string, string>> = {beach: 'beach-BNRVQRXQ.glb', atlantis: 'atlantis-5hC__k-G.glb'};
export const SHOPIFY_PARKS: ReadonlySet<string> = new Set(Object.keys(MODELS));
const FILES = {
  concrete: 'concrete_base-udzs4FVA.ktx2', noise: 'noise-Ck9lD19L.webp', stains: 'stains-CINJ9cVm.ktx2',
  plywood: 'plywood_grain-DxeOx71s.ktx2', logos: 'Logos_and_Patterns-DzGGCOfc.ktx2',
} as const;
/** The archive's own sheets for its sky's clouds and its globe's land, read where the archive keeps them. */
const CLOUDS = 'clouds-BPQ2A6dP.ktx2', LAND = 'equirectangular_map-DfaGbOVJ.ktx2';
/** The archive's field of its S-curve pattern (beside its other three patterns' fields: 256 by 512, a plane of bytes each,
 * gzipped), its beach's ivy and its sheet of leaf shapes, read where the archive keeps them. */
const STILLS = 'stills-DZ_Ts7dh.bin', IVY = 'ivy-DHqtIkht.bin', LEAVES = 'leaves-C9ZHhWj0.webp';
const STILLS_SIZE = [256, 512] as const;
/** The archive's water colours, which its waterfall and its wash are drawn in. */
const WATER = {deep: '#1c8cc2', shallow: '#45cdd0', foam: '#eefcfb'} as const;
// What the archive's screens show (its World chunk: C1e, and the feeds of its x0e, S0e and C0e cards), by the name of
// the piece or of one it hangs from, the first that fits. With no shop open a card runs the patterns of its stats'
// looks (a ground, its shapes and a pattern: 0 bricks, 1 wavy, 2 S-curves, 3 diagonal), each for its seconds.
type ScreenLook = readonly [ground: string, shapes: string, pattern: number];
/** How a screen runs its looks: how long its patterns take to loop (seconds), its rows of lights to a height, and how
 * much larger than its cell it draws an S-curve. A card's (x0e) is the default. */
type ScreenRun = readonly [loop: number, rows: number, scurve: number];
interface ScreenShow {
  readonly looks: readonly ScreenLook[]; readonly hold: number; readonly slogan?: boolean;
  /** Its pattern's cell (in its heights), where it is not a card's; and how it runs, where not as a card. */
  readonly cell?: number; readonly run?: ScreenRun;
}
const CARD_RUN: ScreenRun = [5.5, 110, 1.5];
const STAT_LOOKS: readonly ScreenLook[] = [['#FB6B58', '#076C01', 0], ['#F4E9C2', '#4F6BE0', 2], ['#CAE5D7', '#003E2D', 1], ['#DCCBF5', '#F55706', 3]];
const SIGN_OFF: ScreenLook = ['#C288F7', '#2B0037', 2];
// (its infrastructure's cards are dark: their looks' glows on a panel all but black)
const INFRA_LOOKS: readonly ScreenLook[] = [['#050407', '#5B7BFF', 1], ['#050407', '#B36BFF', 2], ['#050407', '#FB6B58', 0]];
const SCREEN_SHOWS: readonly {readonly test: RegExp; readonly show: ScreenShow}[] = [
  {test: /^server$/, show: {looks: INFRA_LOOKS, hold: 14}},
  {test: /^Cube\.?004$/, show: {looks: INFRA_LOOKS, hold: 14}},
  // (its categories board, with no shop open: its S-curves, in cells of .1425 of its height, on 150 rows of lights)
  {test: /^logistics_corner$/, show: {looks: [['#F4E9C2', '#4F6BE0', 2]], hold: 20, cell: .1425, run: [10, 150, 1]}},
  {test: /^globe$/, show: {looks: [SIGN_OFF], hold: 20, slogan: true}},
  // (its ticker round the plaza's benches, with no shop open: a wavy check in its purples, in cells of .45 of its height
  // drifting over 8 seconds, on 30 rows of lights)
  {test: /^globe[ _]plaza$/, show: {looks: [['#C288F7', '#2B0037', 1]], hold: 20, cell: .45, run: [8, 30, 1]}},
  {test: /^Cube\.?(104|107|151|174|246|248|250|252|254)(_\d+)?$/, show: {looks: [SIGN_OFF], hold: 20}},
  // (the card the archive makes its hero, its sign-off between its sales)
  {test: /^Cube\.?147$/, show: {looks: [SIGN_OFF, STAT_LOOKS[1]], hold: 15}},
];
const CARD_SHOW: ScreenShow = {looks: STAT_LOOKS, hold: 20};
/** The archive's slogan ring (its c1): its words, how high their capitals stand and the gap a line leaves, in the ring's
 * heights, how fast it runs and the most copies of it round the ring. */
const SLOGAN = {text: 'CONGRATS SHOPIFY MERCHANTS', cap: .29, gap: 1.6, speed: .75, copies: 8, shrink: .65} as const;
/** Where the slogan's line lies on the words' sheet: the u where it starts, its u and the sheet's v to a height of the
 * ring, and its length (in heights). */
interface SloganSheet { start: number; perHeight: number; rowPerHeight: number; length: number }
// The archive's waterfall measures (lRe): how far a sheet's noise runs before it repeats, and a metre of its run.
const FALL_LOOP = 256 / (250 / 4) / .1, FALL_RUN = 1.5 * .1 * 250;
// The archive's turbines (its World chunk, the "windmill_blades" spinner): each set of blades turns about its hub at
// -0.09 turns a second, give or take 30%, from a phase of its own, both hashed from where it stands.
const BLADES = 'windmill_blades', BLADE_TURNS = -.09, BLADE_SPREAD = .3;
const bladeHash = (x: number, z: number, a: number, b: number, c: number) => { const n = Math.sin(x * a + z * b) * c; return n - Math.floor(n); };
// The globe's rings turn about a pole tipped to 75 degrees of latitude, 73 of azimuth (the archive's ZC).
function globePole(): THREE.Matrix3 {
  const az = THREE.MathUtils.degToRad(73), tilt = THREE.MathUtils.degToRad(90 - 75);
  const [n, r, i, a] = [Math.cos(az), Math.sin(az), Math.cos(tilt), Math.sin(tilt)];
  return new THREE.Matrix3().set(1, 0, 0, 0, i, -a, 0, a, i)
    .multiply(new THREE.Matrix3().set(n, 0, -r, 0, 1, 0, r, 0, n)).multiply(new THREE.Matrix3().set(0, 0, -1, 0, 1, 0, 1, 0, 0));
}
/** How a curved screen is measured when its own uvs turn as they run round it (the archive's World chunk, L1e): its
 * points gathered, piece by piece, into upright columns across it, the columns strung into lines along it, and each
 * point given how far along its line its column stands and how far up its column it lies. Hands back uvs in the
 * screen's heights from its start (to its right as it is seen from in front, and up it), and its height and width.
 * (The archive also mends the seam of a line that closes on itself; such a line is measured open here.) */
function curvedScreenUvs(world: readonly THREE.Vector3[], normals: readonly THREE.Vector3[], corners: readonly number[]):
  {uv: Float32Array; height: number; width: number} | null {
  const count = world.length, edges = (i: number) => [[corners[i], corners[i + 1]], [corners[i + 1], corners[i + 2]], [corners[i + 2], corners[i]]];
  const links = Array.from({length: count}, () => new Set<number>());
  for (let i = 0; i + 2 < corners.length; i += 3) for (const [a, b] of edges(i)) if (a !== b) { links[a].add(b); links[b].add(a); }
  const seen = new Uint8Array(count), pieces: number[][] = [];
  for (let start = 0; start < count; start++) {
    if (seen[start]) continue;
    const piece: number[] = [], stack = [start];
    seen[start] = 1;
    while (stack.length) { const p = stack.pop()!; piece.push(p); for (const q of links[p]) if (!seen[q]) { seen[q] = 1; stack.push(q); } }
    pieces.push(piece);
  }
  // (a piece's columns: its points within reach of one another across the ground, closer on an upright piece)
  const columns: {x: number; z: number; sx: number; sz: number; points: number; n: THREE.Vector3; y0: number; h: number}[] = [];
  const columnOf = new Int32Array(count);
  for (const piece of pieces) {
    let low = Infinity, high = -Infinity, tilt = 0;
    for (const p of piece) { low = Math.min(low, world[p].y); high = Math.max(high, world[p].y); tilt += Math.abs(normals[p].y); }
    const h = Math.max(1e-6, high - low), reach = tilt / Math.max(1, piece.length) < .08 ? Math.min(h / 3, .12) : h * .45, first = columns.length;
    for (const p of piece) {
      const at = world[p];
      let best = -1, near = reach;
      for (let k = first; k < columns.length; k++) { const d = Math.hypot(columns[k].x - at.x, columns[k].z - at.z); if (d < near) { near = d; best = k; } }
      if (best < 0) { best = columns.length; columns.push({x: at.x, z: at.z, sx: 0, sz: 0, points: 0, n: new THREE.Vector3(), y0: low, h}); }
      const column = columns[best];
      columnOf[p] = best;
      column.sx += at.x; column.sz += at.z; column.points++; column.x = column.sx / column.points; column.z = column.sz / column.points;
      column.n.add(normals[p]);
    }
  }
  if (!columns.length) return null;
  const beside = columns.map(() => new Set<number>());
  for (let i = 0; i + 2 < corners.length; i += 3) for (const [a, b] of edges(i)) {
    const ca = columnOf[a], cb = columnOf[b];
    if (ca !== cb) { beside[ca].add(cb); beside[cb].add(ca); }
  }
  // (the columns strung into lines, each from an end where it has one, and run to its right as its middle faces)
  const strung = new Set<number>(), along = new Float32Array(columns.length), lineOf = new Int32Array(columns.length), lengths: number[] = [];
  for (;;) {
    let k = beside.findIndex((set, i) => !strung.has(i) && set.size === 1);
    if (k < 0) k = beside.findIndex((_, i) => !strung.has(i));
    if (k < 0) break;
    const line = [k];
    strung.add(k);
    for (;;) { const next = [...beside[k]].find(i => !strung.has(i)); if (next === undefined) break; line.push(next); strung.add(next); k = next; }
    let run = 0;
    line.forEach((c, i) => {
      if (i) run += Math.hypot(columns[c].x - columns[line[i - 1]].x, columns[c].z - columns[line[i - 1]].z);
      along[c] = run; lineOf[c] = lengths.length;
    });
    const mid = Math.min(line.length - 2, Math.floor(line.length / 2));
    if (mid >= 0) {
      const a = columns[line[mid]], b = columns[line[mid + 1]], n = a.n.clone().normalize();
      if ((b.x - a.x) * n.z - (b.z - a.z) * n.x < 0) for (const c of line) along[c] = run - along[c];
    }
    lengths.push(Math.max(1e-6, run));
  }
  // (how far up its column each point lies, and how tall each line's columns are on the whole)
  const up = new Float32Array(count), tall = new Float32Array(lengths.length), tallies = new Float32Array(lengths.length);
  const members = columns.map(() => [] as number[]);
  for (let p = 0; p < count; p++) members[columnOf[p]].push(p);
  members.forEach((points, k) => {
    if (!points.length) return;
    points.sort((a, b) => world[a].y - world[b].y);
    const rise = new Float32Array(points.length);
    let run = 0, last = world[points[0]];
    for (let i = 1; i < points.length; i++) {
      const at = world[points[i]];
      if (Math.abs(at.y - last.y) > 1e-4) { run += at.distanceTo(last); last = at; }
      rise[i] = run;
    }
    tall[lineOf[k]] += Math.max(columns[k].h, run); tallies[lineOf[k]]++;
    points.forEach((p, i) => { up[p] = run > 1e-5 ? rise[i] / run : (world[p].y - columns[k].y0) / columns[k].h; });
  });
  const heights = lengths.map((_, i) => tallies[i] > 0 ? tall[i] / tallies[i] : 1), uv = new Float32Array(count * 2);
  for (let p = 0; p < count; p++) { const k = columnOf[p]; uv[p * 2] = along[k] / heights[lineOf[k]]; uv[p * 2 + 1] = up[p]; }
  let width = 0, height = heights[0];
  lengths.forEach((length, i) => { if (length / heights[i] > width) { width = length / heights[i]; height = heights[i]; } });
  return {uv, height, width};
}

/** The archive's words as one sheet, white on black, a row each from the bottom: SHOPIFY and BFCM as its globe writes
 * them (its VirtualShadows chunk, JC: a word stretched the length of its row less 12 texels a side, its capitals 88.5%
 * of the row's height), a row left empty, and its ring's slogan, its dot drawn green to be lit red. The slogan's
 * measures ride on the texture's userData. */
function wordsSheet(): THREE.Texture {
  const canvas = document.createElement('canvas'), width = 2048, row = 128, pad = 12;
  canvas.width = width; canvas.height = row * 4;
  const g = canvas.getContext('2d'), slogan: SloganSheet = {start: 0, perHeight: 0, rowPerHeight: 0, length: 0};
  const font = (size: number) => `900 ${size}px "Arial Black", "Helvetica Neue", Arial, sans-serif`;
  if (g) {
    g.fillStyle = '#000'; g.fillRect(0, 0, width, row * 4);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff';
    // (the canvas's rows from its top: the globe's words are the sheet's first two rows from its bottom)
    ([['SHOPIFY', 3], ['BFCM', 2]] as const).forEach(([word, at]) => {
      g.font = font(100);
      const m = g.measureText(word), cap = Math.max(1, m.actualBoundingBoxAscent);
      const sx = (width - 2 * pad) / Math.max(1, m.actualBoundingBoxLeft + m.actualBoundingBoxRight), sy = row * .885 / cap;
      g.setTransform(sx, 0, 0, sy, pad + m.actualBoundingBoxLeft * sx, row * at + row * (.5 + .885 / 2));
      g.fillText(word, 0, 0);
      g.setTransform(1, 0, 0, 1, 0, 0);
    });
    // The slogan: its capitals as high as fits its line along the row, its line centred in the row.
    let size = 96, text = 0, cap = 1, dot = 0;
    for (; size > 24; size -= 4) {
      g.font = font(size);
      const m = g.measureText(`${SLOGAN.text} `);
      text = m.width; cap = Math.max(1, m.actualBoundingBoxAscent); dot = g.measureText('\u2022').width;
      if (cap <= row * .7 && text + dot + cap * SLOGAN.gap <= width - 2 * pad) break;
    }
    const perHeight = cap / SLOGAN.cap, line = text + dot + cap * SLOGAN.gap, start = (width - line) / 2;
    g.fillText(SLOGAN.text, start + cap * SLOGAN.gap / 2, row / 2 + cap / 2);
    g.fillStyle = '#0f0'; g.fillText('\u2022', start + cap * SLOGAN.gap / 2 + text, row / 2 + cap / 2);
    Object.assign(slogan, {start: start / width, perHeight: perHeight / width, rowPerHeight: perHeight / (row * 4), length: line / perHeight});
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping; texture.anisotropy = 8; texture.colorSpace = THREE.NoColorSpace;
  texture.userData.slogan = slogan;
  return texture;
}

/** The kinds a vertex's code names, a thousand apart, over the slot of its look. */
const KIND = {concrete: 0, flat: 1, textured: 2, tiles: 3, metal: 4} as const;
const SLOT_TEXELS = 8, TILE_TEXELS = 2;
/** The mean colour of the archive's concrete, which a look's base colour is given against. */
const CONCRETE_MEAN = [.701, .546, .402] as const;
/** Pickups and goal markers the archive models into its level. */
const GOAL_PIECE = /powerup|collectible|pickup|goal_|checkpoint/i;
const COLLISION_PIECE = /^(?:collider_|invisible)/i;
// The hints of how to play that the archive paints on its ground, by the piece each was modelled as (a set for
// keys and a set for a touch screen). They teach the archive's controls, not this game's: none is shown. A hint's
// corners are found in the merged decals within two millimetres.
const HINT_PIECE = /^controls[-_ ]?(tap|joystick|wasd|space)/i;
const HINT_CELL = .01, HINT_NEAR = .002;
// The open sea's sheet, wider than anything is drawn from anywhere in a park, and how far off the archive's sea has
// gone to its horizon's colour (both in the park's own metres).
const SEA_SPAN = 6000, SEA_FADE = 1400;

type Json = Record<string, unknown>;
export interface ShopifyLook {
  kind?: string; name?: string; side?: string; mapping?: string; outline?: string;
  settings?: Json; paint?: Json; chevron?: Json; rack?: Json;
  image?: {rect?: number[]; size?: number[]; grain?: boolean; procedural?: string; lines?: string; shared?: string};
  pattern?: string; color?: string; screws?: boolean; emissive?: string; emissiveIntensity?: number;
  /** (kind 'print', a course's own: one of the cloths' four patterns painted on concrete, its cells so many metres wide) */
  print?: {pattern: 'bricks' | 'wavycheck' | 'scurve' | 'diagonal'; shapes: string; ground: string; cell: number; phase?: number};
}
type Look = ShopifyLook;
const PRINTS: readonly string[] = ['bricks', 'wavycheck', 'scurve', 'diagonal'];

const colour = (value: unknown, fallback: string) => new THREE.Color(typeof value === 'string' ? value : fallback);
const number = (value: unknown, fallback: number) => typeof value === 'number' && Number.isFinite(value) ? value : fallback;
const lookOf = (material: THREE.Material | undefined): Look | null => {
  const source = material?.userData?.bfcm_json;
  if (typeof source !== 'string') return source && typeof source === 'object' ? source as Look : null;
  try { return JSON.parse(source) as Look; } catch { return null; }
};

/** One look of the archive's concrete as eight texels: its tint, slabs, image, dots, joints and paint. */
function slotRow(look: Look): Float32Array {
  const row = new Float32Array(SLOT_TEXELS * 4), s = look.settings ?? {};
  const tint = typeof s.baseColor === 'string'
    ? colour(s.baseColor, '#ffffff').toArray().map((v, i) => v / CONCRETE_MEAN[i])
    : colour(s.tint, '#fffbfc').toArray();
  const slab = Array.isArray(s.slabSize) ? s.slabSize as number[] : [3.2, 3.2];
  const joints = typeof s.joints === 'boolean' ? s.joints : number(s.lineDarkness, .42) > 0;
  const grain = typeof s.grain === 'boolean' ? s.grain : true;
  const stains = typeof s.stains === 'boolean' ? s.stains : number(s.stainOpacity, .6) > 0;
  let dotSpacing = number(s.dotSpacing, .07), dotShade = number(s.dotShade, 1);
  let imageMode = 0, rect = [0, 0, 1, 1], size = [1, 1];
  if (look.kind === 'image' && look.image) {
    const image = look.image;
    imageMode = (image.grain ? 2 : 1) + (image.lines === 'plywood' ? 6 : image.procedural === 'planks' ? 4 : image.shared === 'wearable_logos' ? 2 : 0);
    if (image.rect?.length === 4) rect = image.rect;
    if (image.size?.length === 2) size = image.size;
  }
  const mapping = look.kind === 'servers' || look.mapping === 'uv' ? 2 : 0;
  row.set([tint[0], tint[1], tint[2], mapping], 0);
  row.set([slab[0], slab[1], imageMode, +joints + 2 * +grain + 4 * +stains], 4);
  row.set(rect, 8);
  let overlay = 0;
  if (look.kind === 'painted' && look.paint) {
    const p = look.paint, a = colour(p.colorA, '#e8846f'), b = colour(p.colorB, '#46557f');
    overlay = 1;
    row.set([a.r, a.g, a.b, number(p.pattern, 0)], 20);
    row.set([b.r, b.g, b.b, number(p.checkerSize, .3)], 24);
    row.set([number(p.period, 2.1), number(p.seamV, -1), number(p.seamWidth, .02), number(p.seamDarkness, .6)], 28);
  } else if (look.kind === 'chevron') {
    const c = look.chevron ?? {}, a = colour(c.colorA, '#79c3b7'), b = colour(c.colorB, '#f0d6bb'), third = colour(c.colorC, '#e98b77');
    overlay = 2;
    if (c.dotShade !== undefined && s.dotShade === undefined) { dotSpacing = number(c.dotSpacing, .07); dotShade = number(c.dotShade, .86); }
    row.set([a.r, a.g, a.b, number(c.stripeWidth, .46)], 20);
    row.set([b.r, b.g, b.b, number(c.slope, .62)], 24);
    row.set([third.r, third.g, third.b, 0], 28);
  } else if (look.kind === 'print' && look.print) {
    const p = look.print, a = colour(p.shapes, '#4F6BE0'), b = colour(p.ground, '#F4E9C2');
    overlay = 4;
    row.set([a.r, a.g, a.b, Math.max(0, PRINTS.indexOf(p.pattern))], 20);
    row.set([b.r, b.g, b.b, p.cell], 24);
    row.set([p.phase ?? 0, 0, 0, 0], 28);
  } else if (look.kind === 'servers') {
    const r = look.rack ?? {}, frame = colour(r.frame, '#34266e'), led = colour(r.led, '#b44dff'), accent = colour(r.accent, '#1fc8ff');
    overlay = 3;
    row.set([frame.r, frame.g, frame.b, 0], 20); row.set([led.r, led.g, led.b, 0], 24); row.set([accent.r, accent.g, accent.b, 0], 28);
  }
  row.set([size[0], size[1], dotSpacing, dotShade], 12);
  row.set([number(s.lineWidth, -1), number(s.lineDarkness, -1), number(s.slabTint, -1), overlay], 16);
  return row;
}

function tileRow(look: Look): Float32Array {
  const row = new Float32Array(TILE_TEXELS * 4), c = colour(look.color, '#aaa59c');
  row.set([c.r, c.g, c.b, look.pattern === 'metal' ? 3 : 2], 0);
  row.set([look.mapping === 'uv' ? 1 : 0, look.screws === false ? 0 : 1, 0, 0], 4);
  return row;
}

function table(rows: Float32Array[], texels: number): THREE.DataTexture {
  const data = new Float32Array(Math.max(1, rows.length) * texels * 4);
  rows.forEach((row, i) => data.set(row, i * texels * 4));
  const texture = new THREE.DataTexture(data, texels, Math.max(1, rows.length), THREE.RGBAFormat, THREE.FloatType);
  texture.minFilter = texture.magFilter = THREE.NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

/** A texture that tiles over the ground, read through its own mips. */
function tiling<T extends THREE.Texture>(texture: T, coloured = false): T {
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.anisotropy = 8;
  texture.colorSpace = coloured ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  // (a sheet that came without its own mips has them made)
  if (!texture.mipmaps?.length && !(texture as unknown as THREE.CompressedTexture).isCompressedTexture) texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** What the archive's exporter says of a piece: the group it is outlined with, whether it casts a shadow. */
interface Said { outline?: string | null; cast?: boolean | null }
const saidOf = (node: THREE.Object3D): Said | null => {
  const source = node.userData.bfcm_obj;
  if (typeof source !== 'string') return source && typeof source === 'object' ? source as Said : null;
  try { return JSON.parse(source) as Said; } catch { return null; }
};
/** Where the exporter's word on a piece is kept: on the piece, or on what carries it. */
const holderOf = (mesh: THREE.Object3D): THREE.Object3D =>
  mesh.userData.bfcm_obj || !mesh.parent ? mesh : mesh.parent.userData.bfcm_obj ? mesh.parent : mesh;
/** The archive's run of surface colours: hues a golden ratio apart, every other one darker. As bytes. */
function surfaceColour(n: number): number[] {
  const hue = (n * .61803398875) % 1, value = n % 2 === 0 ? 1 : .55, sector = Math.floor(hue * 6), f = hue * 6 - sector;
  const a = value * (1 - .85), b = value * (1 - f * .85), c = value * (1 - (1 - f) * .85);
  const rgb = [[value, c, a], [b, value, a], [a, value, c], [a, b, value], [c, a, value], [value, a, b]][sector % 6];
  return rgb.map(v => Math.round(v * 255));
}

/** A node's conveyor, as the archive reads one from the file (its `Mh`): a line of six numbers or more. */
function conveyorOf(node: THREE.Object3D): ShopifyConveyor | null {
  const data = node.userData.conveyor as Record<string, unknown> | undefined;
  const flat = data?.points, ups = data?.ups;
  if (!Array.isArray(flat) || flat.length < 6 || !Array.isArray(ups)) return null;
  const vectors = (list: number[]) => Array.from({length: Math.floor(list.length / 3)}, (_, i) => new THREE.Vector3().fromArray(list, i * 3));
  const points = vectors(flat as number[]);
  return {name: node.name, points, ups: vectors(ups as number[]).slice(0, points.length),
    speed: number(data!.speed, 0), length: number(data!.length, 0), width: number(data!.width, 2),
    boxes: Array.isArray(data!.boxes) ? data!.boxes as ShopifyConveyor['boxes'] : [],
    hallways: Array.isArray(data!.hallways) ? data!.hallways as ShopifyConveyor['hallways'] : [],
    solid: !GHOST_BELTS.has(node.name)};
}

/** A piece kept for its shadow, and whether both its faces cast one. */
interface Caster { mesh: THREE.Mesh; double: boolean }

const meshesOf = (node: THREE.Object3D): THREE.Mesh[] => {
  const list: THREE.Mesh[] = [];
  node.traverse(child => { if ((child as THREE.Mesh).isMesh) list.push(child as THREE.Mesh); });
  return list;
};
const named = (node: THREE.Object3D | null, test: RegExp): boolean => {
  for (let at = node; at; at = at.parent) if (test.test(at.name)) return true;
  return false;
};

/** One of the archive's waterfalls: its uniforms, and how its flow, spin and lap move with time. */
interface Fall { uniforms: Record<string, THREE.IUniform>; radial: boolean; flowRate: number }
/** A set of turbine blades: each of its copies' rest, and how it turns. */
interface Blades { meshes: THREE.InstancedMesh[]; rest: THREE.Matrix4[]; phase: number[]; speed: number[]; toMesh: THREE.Matrix4 }

class Park implements ShopifyParkVisual {
  readonly root = new THREE.Group();
  drawn = 0; triangles = 0; casters = 0;
  readonly motion = {time: 0, sky: {dome: 0, clouds: 0}, screens: 0, falls: 0, globe: false, wash: false, turbines: 0, turbineTurn: 0,
    cloths: {banners: 0, sails: 0}, ivy: {leaves: 0, strands: 0}, hedges: 0};
  hedgeEffects: HedgeEffects | null = null;
  readonly conveyors: ShopifyConveyor[] = [];
  /** The time the park is drawn at: its own, from when it was first drawn (seconds). */
  private readonly time = {value: 0};
  private clock = -1;
  private sky: ShopifyParkSky | null = null;
  private readonly falls: Fall[] = [];
  private readonly blades: Blades[] = [];
  private readonly globeTime = {value: new THREE.Vector3()};
  private readonly seaColours = {deep: new THREE.Color(WATER.deep), shallow: new THREE.Color(WATER.shallow), foam: new THREE.Color(WATER.foam)};
  private readonly inverse = {value: new THREE.Matrix4()};
  private readonly horizon = {value: new THREE.Color('#b3e1e4')};
  private readonly reach = {value: SEA_FADE};
  private readonly shared: Record<string, THREE.IUniform>;
  private readonly materials = new Map<string, THREE.ShaderMaterial>();
  private readonly owned = new Set<{dispose(): void}>();
  private readonly slots: Float32Array[] = [];
  private readonly slotOf = new Map<string, number>();
  private readonly tiles: Float32Array[] = [];
  private readonly tileOf = new Map<string, number>();
  /** The file's table of surface colours, by the key the archive's loader gives a piece, and those made up past it. */
  private readonly surfaces: Record<string, number[] | undefined>;
  private madeUp = 0;
  private readonly painted = new Map<THREE.BufferGeometry, Map<string, THREE.BufferGeometry>>();
  /** The file's plain colours by name, the pieces set aside for a course, and its palms as they stand in the file. */
  private readonly plain = new Map<string, THREE.Color>();
  private readonly setAside = new Map<string, THREE.BufferGeometry>();
  private palm: THREE.InstancedMesh | null = null;

  constructor(private readonly gltf: GLTF, textures: Record<keyof typeof FILES | 'atlas', THREE.Texture> & {words?: THREE.Texture},
    private readonly extra: {clouds: THREE.Texture | null; land: THREE.Texture | null; stills: THREE.Texture | null;
      leaves: THREE.Texture | null; ivy: ShopifyIvy | null; hedges: ShopifyHedges | null},
    private readonly wanted: ShopifyParkExtras = {}) {
    this.root.name = 'Shopify park'; this.root.scale.setScalar(PARK_SCALE);
    this.root.add(gltf.scene);
    this.surfaces = {...(gltf.scene.userData.bfcm_ids as Record<string, number[]> | undefined)};
    const materialDefs = (gltf.parser.json.materials ?? []) as {name?: string; extras?: Json}[];
    const defined = (index: number): Look | null => {
      const source = materialDefs[index]?.extras?.bfcm_json;
      try { return typeof source === 'string' ? JSON.parse(source) as Look : null; } catch { return null; }
    };
    // The level's own table first: its merged mesh names these slots by number.
    const uber = gltf.scene.children.find(child => child.userData.bfcm_uber);
    const listed = uber?.userData.bfcm_uber as {concrete?: number[]; tiles?: number[]; groups?: {double?: boolean}[]} | undefined;
    for (const index of listed?.concrete ?? []) {
      const look = defined(index) ?? {};
      this.slotOf.set(materialDefs[index]?.name ?? `#${index}`, this.slots.length); this.slots.push(slotRow(look));
    }
    for (const index of listed?.tiles ?? []) {
      const look = defined(index) ?? {};
      this.tileOf.set(materialDefs[index]?.name ?? `#${index}`, this.tiles.length); this.tiles.push(tileRow(look));
    }
    materialDefs.forEach((def, index) => { const look = defined(index); if (look?.kind === 'plain' && def.name) this.plain.set(def.name, colour(look.color, '#ffffff')); });
    for (const [name, look] of Object.entries(wanted.looks ?? {})) this.code(name, look);
    this.shared = {
      uTime: this.time, uParkInverse: this.inverse, uParkScale: {value: PARK_SCALE},
      uSlots: {value: null}, uTiles: {value: null},
      uConcrete: {value: textures.concrete}, uNoise: {value: textures.noise}, uStains: {value: textures.stains},
      uAtlas: {value: textures.atlas}, uLogos: {value: textures.logos}, uPlywood: {value: textures.plywood},
      uShade: {value: new THREE.Color('#9ba8d8')}, uStain: {value: new THREE.Color('#8a7a70')},
      uSunFallback: {value: new THREE.Vector3(-.4005, .4067, .8211)}, uInkFlags: {value: 0}, uShadowFade: {value: PARK_SHADOW_FADE},
    };
    for (const texture of Object.values(textures)) this.owned.add(texture);
    for (const texture of [extra.land, extra.stills, extra.leaves]) if (texture) this.owned.add(texture);
    this.shared.uWords = {value: textures.words};
    this.shared.uStills = {value: extra.stills};
    gltf.scene.traverse(node => { const conveyor = conveyorOf(node); if (conveyor) this.conveyors.push(conveyor); });
    this.dress(uber, listed?.groups ?? []);
    // The archive's sky, about the camera, laid down before the park: drawing it is what moves the park's own time.
    this.sky = createShopifyParkSky(extra.clouds, this.shared.uSunFallback.value as THREE.Vector3, () => this.tick());
    this.root.add(this.sky.group);
    // (after every piece that adds a look of its own to the table)
    this.shared.uSlots.value = table(this.slots, SLOT_TEXELS); this.shared.uTiles.value = table(this.tiles, TILE_TEXELS);
    this.owned.add(this.shared.uSlots.value as THREE.Texture); this.owned.add(this.shared.uTiles.value as THREE.Texture);
    // Nothing in the park moves but in its shaders: its pieces are placed once.
    this.root.updateMatrixWorld(true);
    gltf.scene.traverse(node => { node.matrixAutoUpdate = false; });
    this.inverse.value.copy(this.root.matrixWorld).invert();
  }

  private material(key: string, make: () => {defines?: Record<string, string>; uniforms?: Record<string, THREE.IUniform>; double?: boolean;
    decal?: boolean}): THREE.ShaderMaterial {
    let material = this.materials.get(key);
    if (material) return material;
    const options = make();
    material = new THREE.ShaderMaterial({
      name: `Shopify park ${key}`, vertexShader: PARK_VERTEX, fragmentShader: PARK_FRAGMENT, lights: true, fog: true,
      uniforms: {...THREE.UniformsUtils.merge([THREE.UniformsLib.lights, THREE.UniformsLib.fog]), ...this.shared, ...options.uniforms},
      defines: {...options.defines}, side: options.double ? THREE.DoubleSide : THREE.FrontSide,
    });
    if (options.decal) {
      material.transparent = true; material.depthWrite = false;
      material.polygonOffset = true; material.polygonOffsetFactor = -1; material.polygonOffsetUnits = -4;
    }
    // (it writes a surface and line flags of its own beside its colour: shopifyToon.ts)
    material.userData.shopifyInk = true;
    this.materials.set(key, material);
    return material;
  }

  /** The surface colour the archive gives a piece that carries none in its vertices: its outline group's, else its
   * node's (or its part of a node's), from the file's table. */
  private surface(mesh: THREE.Mesh, from: THREE.Material | undefined, look: Look | null): number[] {
    const associations = this.gltf.parser.associations as Map<unknown, {nodes?: number; primitives?: number; materials?: number} | undefined>;
    const said = saidOf(holderOf(mesh)), own = associations.get(mesh), isNode = own?.nodes !== undefined;
    const node = isNode ? own!.nodes : mesh.parent ? associations.get(mesh.parent)?.nodes : undefined;
    let key = said?.outline ? `g:${said.outline}` : node == null ? `u:${mesh.uuid}`
      : said !== null || isNode || own?.primitives === undefined ? `n:${node}` : `n:${node}/p${own.primitives}`;
    if (look?.outline === 'separate') key += `/m${(from && associations.get(from)?.materials) ?? -1}`;
    return this.surfaces[key] ??= surfaceColour(170000 + this.madeUp++);
  }

  /** Gives a piece its surface colour in its vertices, as the park's merged meshes carry theirs. */
  private paint(mesh: THREE.Mesh, from: THREE.Material | undefined, look: Look | null): void {
    const geometry = mesh.geometry;
    if (geometry.getAttribute('color_1') && !this.painted.has(geometry)) return;
    const colour = this.surface(mesh, from, look), key = colour.join(), copies = this.painted.get(geometry) ?? new Map<string, THREE.BufferGeometry>();
    this.painted.set(geometry, copies);
    let wears = copies.get(key);
    if (!wears) {
      // One shape may stand in several places, each a surface of its own: the first wears its colour on the shape
      // itself, the others on a copy that shares everything else with it.
      wears = geometry;
      if (copies.size) {
        wears = new THREE.BufferGeometry();
        for (const [name, attribute] of Object.entries(geometry.attributes)) if (name !== 'color_1') wears.setAttribute(name, attribute);
        wears.setIndex(geometry.index); wears.groups = geometry.groups; wears.userData = geometry.userData;
        wears.boundingBox = geometry.boundingBox; wears.boundingSphere = geometry.boundingSphere;
      }
      const count = geometry.getAttribute('position').count, bytes = new Uint8Array(count * 4);
      for (let i = 0; i < count; i++) bytes.set([colour[0], colour[1], colour[2], 255], i * 4);
      wears.setAttribute('color_1', new THREE.BufferAttribute(bytes, 4, true));
      copies.set(key, wears);
    }
    mesh.geometry = wears;
  }

  wear(geometry: THREE.BufferGeometry, double: boolean, parts: readonly number[] = []): THREE.Material {
    const count = geometry.getAttribute('position').count;
    if (!geometry.getAttribute('_uber_color')) geometry.setAttribute('_uber_color', new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3));
    // (a flat colour of its own, lit as the park is: the table's "flat" kind)
    const emissive = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) emissive[i * 4 + 3] = KIND.flat * 1000;
    geometry.setAttribute('_uber_emissive', new THREE.BufferAttribute(emissive, 4));
    const bytes = new Uint8Array(count * 4);
    for (let i = 0, part = 0, left = 0, colour: number[] = []; i < count; i++, left--) {
      if (left <= 0) { colour = surfaceColour(170000 + this.madeUp++); left = parts[part++] ?? count; }
      bytes.set([colour[0], colour[1], colour[2], 255], i * 4);
    }
    geometry.setAttribute('color_1', new THREE.BufferAttribute(bytes, 4, true));
    if (!geometry.getAttribute('uv')) geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    return this.material(`uber|${+double}`, () => ({double}));
  }

  /** The number a vertex names a look by, and the colour it carries beside it. A look the table has not is added to it
   * (before the table is made), from its settings. */
  private code(name: string, look?: Look): {code: number; tint: THREE.Color} {
    const white = new THREE.Color(1, 1, 1), metal = /^metal (#[0-9a-f]{6})$/i.exec(name);
    if (metal) return {code: KIND.metal * 1000, tint: new THREE.Color(metal[1])};
    if (name.startsWith('#')) return {code: KIND.flat * 1000, tint: new THREE.Color(name)};
    if (look?.kind === 'tiles' && !this.tileOf.has(name)) { this.tileOf.set(name, this.tiles.length); this.tiles.push(tileRow(look)); }
    const tile = this.tileOf.get(name), plain = this.plain.get(name);
    if (tile !== undefined) return {code: KIND.tiles * 1000 + tile, tint: white};
    if (look && look.kind !== 'plain') return {code: KIND.concrete * 1000 + this.slot(name, look), tint: white};
    const slot = this.slotOf.get(name);
    if (slot !== undefined) return {code: KIND.concrete * 1000 + slot, tint: white};
    return {code: KIND.flat * 1000, tint: plain ?? (look ? colour(look.color, '#ffffff') : white)};
  }

  dressing(geometry: THREE.BufferGeometry, parts: readonly {count: number; look: string}[]): void {
    const count = geometry.getAttribute('position').count;
    const tints = new Float32Array(count * 3), codes = new Float32Array(count * 4), ink = new Uint8Array(count * 4);
    let at = 0;
    for (const part of parts) {
      const {code, tint} = this.code(part.look), line = surfaceColour(170000 + this.madeUp++);
      for (let i = 0; i < part.count && at < count; i++, at++) {
        tint.toArray(tints, at * 3); codes[at * 4 + 3] = code; ink.set([line[0], line[1], line[2], 255], at * 4);
      }
    }
    geometry.setAttribute('_uber_color', new THREE.BufferAttribute(tints, 3));
    geometry.setAttribute('_uber_emissive', new THREE.BufferAttribute(codes, 4));
    geometry.setAttribute('color_1', new THREE.BufferAttribute(ink, 4, true));
    if (!geometry.getAttribute('uv')) geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }

  get courseMaterial(): THREE.ShaderMaterial { return this.material('course', () => ({double: true, defines: {PARK_PATTERN: ''}})); }

  piece(name: string): THREE.BufferGeometry | null { return this.setAside.get(name) ?? null; }

  /** Copies a piece out of the file before it is merged or dropped: one shape of all it is made of, in the level's metres,
   * its foot on the ground and its middle over the origin. (Its decals, glass and screens stay behind.) */
  private set(name: string): void {
    const node = this.gltf.scene.getObjectByName(name);
    if (!node) { console.warn(`Shopify park: the file has no piece "${name}"`); return; }
    const spot = new THREE.Vector3().setFromMatrixPosition(node.matrixWorld), box = new THREE.Box3(), point = new THREE.Vector3();
    const position: number[] = [], normal: number[] = [], uvs: number[] = [], parts: {count: number; look: string}[] = [];
    const toPark = new THREE.Matrix4().copy(this.gltf.scene.matrixWorld).invert(), place = new THREE.Matrix4(), turn = new THREE.Matrix3();
    spot.applyMatrix4(toPark);
    let bare = false;
    for (const mesh of meshesOf(node)) {
      const from = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial, look = lookOf(from) ?? {};
      const shape = mesh.geometry, at = shape.getAttribute('position'), facing = shape.getAttribute('normal'), uv = shape.getAttribute('uv');
      if (!at || look.kind === 'decal' || named(mesh, COLLISION_PIECE) || COLLISION_PIECE.test(from?.name ?? '')) continue;
      place.multiplyMatrices(toPark, mesh.matrixWorld); turn.getNormalMatrix(place);
      const flip = place.determinant() < 0, count = shape.index?.count ?? at.count, corner = (i: number) => shape.index ? shape.index.getX(i) : i;
      for (let i = 0; i < count; i++) {
        const v = corner(flip ? i - i % 3 + (2 - i % 3) : i);
        point.fromBufferAttribute(at, v).applyMatrix4(place).sub(spot); box.expandByPoint(point); position.push(point.x, point.y, point.z);
        if (facing) point.fromBufferAttribute(facing, v).applyMatrix3(turn).normalize(); else { point.set(0, 1, 0); bare = true; }
        normal.push(point.x, point.y, point.z);
        uvs.push(uv ? uv.getX(v) : 0, uv ? uv.getY(v) : 0);
      }
      const known = look.kind && look.kind !== 'plain' && look.kind !== 'water';
      parts.push({count, look: known ? from.name : `#${(look.kind === 'plain' ? colour(look.color, '#ffffff') : from.color ?? new THREE.Color('#ffffff')).getHexString()}`});
      if (known) this.code(from.name, look);
    }
    if (!position.length) return;
    const middle = box.getCenter(new THREE.Vector3());
    for (let i = 0; i < position.length; i += 3) {
      position[i] = (position[i] - middle.x) * PARK_SCALE; position[i + 1] = (position[i + 1] - box.min.y) * PARK_SCALE; position[i + 2] = (position[i + 2] - middle.z) * PARK_SCALE;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    // (the file keeps only the points of a piece it has merged: which way it faces is found again from its faces, rounded
    // where they meet at a gentle angle)
    if (bare) toCreasedNormals(geometry, THREE.MathUtils.degToRad(38));
    this.dressing(geometry, parts);
    this.setAside.set(name, geometry); this.owned.add(geometry);
  }

  palms(at: readonly {foot: THREE.Vector3; yaw: number; scale: number}[]): void {
    const from = this.palm;
    if (!from || !at.length) return;
    const origin = from.geometry.getAttribute('_palm_origin'), geometry = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(from.geometry.attributes)) if (name !== '_palm_origin') geometry.setAttribute(name, attribute);
    geometry.setIndex(from.geometry.index);
    const feet = new Float32Array(at.length * 3), mesh = new THREE.InstancedMesh(geometry, from.material, at.length);
    const rest = new THREE.Matrix4(), foot = new THREE.Vector3(), move = new THREE.Matrix4(), turn = new THREE.Matrix4();
    at.forEach((palm, i) => {
      // (each is one of the file's own, taken up by its foot, turned, and set down where it is wanted)
      const like = i % origin.count;
      from.getMatrixAt(like, rest); foot.fromBufferAttribute(origin, like);
      move.makeTranslation(palm.foot.x, palm.foot.y, palm.foot.z).multiply(turn.makeRotationY(palm.yaw)).multiply(new THREE.Matrix4().makeScale(palm.scale, palm.scale, palm.scale))
        .multiply(new THREE.Matrix4().makeTranslation(-foot.x, -foot.y, -foot.z)).multiply(rest);
      mesh.setMatrixAt(i, move); palm.foot.toArray(feet, i * 3);
    });
    geometry.setAttribute('_palm_origin', new THREE.InstancedBufferAttribute(feet, 3));
    mesh.name = 'Shopify park palms of the course';
    mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true;
    this.gltf.scene.add(mesh); mesh.updateMatrixWorld(true);
    this.owned.add(geometry); this.owned.add(mesh);
    this.drawn++; this.triangles += (geometry.index?.count ?? geometry.getAttribute('position').count) / 3 * at.length;
  }

  /** A piece drawn with one look everywhere: a slot of the table, a flat colour, or a metal. */
  private uniform(code: number, tint: THREE.Color, emissive: THREE.Color, double: boolean, map: THREE.Texture | null): THREE.ShaderMaterial {
    const key = `one|${code}|${tint.getHexString()}|${emissive.getHexString()}|${+double}|${map?.uuid ?? ''}`;
    return this.material(key, () => ({double, defines: {PARK_UNIFORM: '', ...(map ? {PARK_MAP: ''} : {})},
      uniforms: {uColor: {value: tint}, uEmissive: {value: emissive}, uCode: {value: code}, ...(map ? {uMap: {value: map}} : {})}}));
  }

  private slot(name: string, look: Look): number {
    let slot = this.slotOf.get(name);
    if (slot === undefined) { this.slotOf.set(name, slot = this.slots.length); this.slots.push(slotRow(look)); }
    return slot;
  }

  private keep(mesh: THREE.Mesh, material: THREE.Material, shadows = true, from?: THREE.Material, look: Look | null = null): void {
    if (!material.transparent) this.paint(mesh, from, look);
    mesh.material = material;
    mesh.castShadow = shadows; mesh.receiveShadow = true;
    mesh.frustumCulled = true;
    this.drawn++;
    const count = mesh.geometry.index?.count ?? mesh.geometry.getAttribute('position').count;
    this.triangles += count / 3 * ((mesh as THREE.InstancedMesh).isInstancedMesh ? (mesh as THREE.InstancedMesh).count : 1);
  }

  private dress(uber: THREE.Object3D | undefined, groups: {double?: boolean}[]): void {
    const scene = this.gltf.scene, drop: THREE.Object3D[] = [], merged = new Set<THREE.Object3D>(), seas: THREE.Mesh[] = [];
    const whole: THREE.Mesh[] = [], casters: Caster[] = [], sheets: THREE.Mesh[] = [], globes: THREE.Mesh[] = [], banners: THREE.Mesh[] = [];
    const white = new THREE.Color(1, 1, 1), black = new THREE.Color(0, 0, 0);
    if (uber) meshesOf(uber).forEach((mesh, i) => {
      merged.add(mesh); whole.push(mesh);
      const double = groups[i]?.double === true;
      this.keep(mesh, this.material(`uber|${+double}`, () => ({double})));
    });
    for (const sway of scene.children.filter(child => child.userData.bfcm_sway)) for (const mesh of meshesOf(sway)) {
      merged.add(mesh);
      const geometry = mesh.geometry;
      // The loader hands an instanced palm's foot over as one per palm: mark it as stepping once a palm.
      const origin = geometry.getAttribute('_palm_origin') ?? geometry.getAttribute('_PALM_ORIGIN');
      if (!origin || !geometry.getAttribute('_palm_sway')) { drop.push(mesh); continue; }
      if ((mesh as THREE.InstancedMesh).isInstancedMesh) {
        const feet = new Float32Array(origin.count * 3);
        for (let i = 0; i < origin.count; i++) feet.set([origin.getX(i), origin.getY(i), origin.getZ(i)], i * 3);
        geometry.deleteAttribute('_PALM_ORIGIN');
        geometry.setAttribute('_palm_origin', new THREE.InstancedBufferAttribute(feet, 3));
      }
      if ((mesh as THREE.InstancedMesh).isInstancedMesh) this.palm = mesh as THREE.InstancedMesh;
      // (a frond bends out of the box it stands in; and the archive's palms and plants cast no shadow)
      this.keep(mesh, this.material('sway', () => ({double: true, defines: {PARK_SWAY: ''}})), false);
      mesh.frustumCulled = false;
    }
    for (const decals of scene.children.filter(child => child.userData.bfcm_decals)) for (const mesh of meshesOf(decals)) {
      merged.add(mesh);
      const from = mesh.material as THREE.MeshStandardMaterial, mask = from.emissiveMap;
      if (!from.map || !mask || !mesh.geometry.getAttribute('_decal_mask')) { drop.push(mesh); continue; }
      // (the mask sheet holds coverage, not colour)
      mask.colorSpace = THREE.NoColorSpace; mask.needsUpdate = true;
      for (const sheet of [from.map, mask]) { sheet.anisotropy = 8; this.owned.add(sheet); }
      this.keep(mesh, this.material('decals', () => ({decal: true, defines: {PARK_DECAL: ''},
        uniforms: {uDecal: {value: from.map}, uDecalMask: {value: mask}}})), false);
      mesh.renderOrder = 2;
      sheets.push(mesh);
    }
    for (const glass of scene.children.filter(child => child.userData.bfcm_glass)) for (const mesh of meshesOf(glass)) {
      merged.add(mesh);
      const from = mesh.material as THREE.MeshStandardMaterial;
      if (from.map) this.owned.add(from.map);
      // A solar panel is its own picture; a building's glass is the sky it faces, here as polished metal's bands.
      this.keep(mesh, from.map
        ? this.uniform(KIND.flat * 1000, white, black, true, from.map)
        : this.uniform(KIND.metal * 1000, new THREE.Color('#71bfb4'), black, true, null), false);
    }
    scene.traverse(node => {
      const mesh = node as THREE.Mesh;
      if (merged.has(node) || node === scene) return;
      if ((node as THREE.Line).isLine || (node as THREE.Points).isPoints) { drop.push(node); return; }
      if (!mesh.isMesh) return;
      if (this.extra.hedges?.guides.has(mesh)) { drop.push(mesh); return; }
      const geometry = mesh.geometry, flags = geometry.userData ?? {};
      const from = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
      if (flags.uberMerged || flags.decalMerged || flags.glassMerged || flags.uberJoined || !geometry.getAttribute('normal')
        || named(mesh, COLLISION_PIECE) || COLLISION_PIECE.test(from?.name ?? '') || named(mesh, GOAL_PIECE) || GOAL_PIECE.test(from?.name ?? '')) {
        // (a piece merged into the park's one mesh is not drawn again, but its shadow is still its own to cast)
        if (flags.uberMerged && saidOf(holderOf(mesh))?.cast !== false && !named(mesh, COLLISION_PIECE) && !named(mesh, GOAL_PIECE)) {
          const side = lookOf(from)?.side;
          casters.push({mesh, double: side ? side === 'double' : from?.side === THREE.DoubleSide});
        }
        drop.push(mesh); return;
      }
      const look = lookOf(from) ?? {}, double = look.side ? look.side === 'double' : from.side === THREE.DoubleSide;
      // (the exporter says which pieces cast no shadow)
      const casts = saidOf(holderOf(mesh))?.cast !== false;
      if (look.kind === 'water') { this.keep(mesh, this.water(look), false); seas.push(mesh); return; }
      // The archive's own shaders: its waterfalls, its globe (drawn again as a smooth sphere, below) and its wash.
      if (from.name === 'waterfall') { this.keep(mesh, this.fall(mesh), false, from, look); return; }
      if (from.name === 'globe' && named(mesh, /^globe$/)) { globes.push(mesh); return; }
      if (/shoreline/i.test(from.name)) { this.keep(mesh, this.wash(), false); this.motion.wash = true; return; }
      // (a banner is hung again as the archive hangs it, in the wind: below)
      if (from.name === 'banner') { banners.push(mesh); drop.push(mesh); return; }
      if (geometry.getAttribute('_uber_color') && geometry.getAttribute('_uber_emissive')) {
        this.keep(mesh, this.material(`uber|${+double}`, () => ({double})), casts, from, look);
        return;
      }
      // (the archive runs nothing on its A-signs' screens: they keep their own colour, below)
      if (/^LED_screen/.test(from.name) && !named(mesh, /^A_sign/)) {
        // (a screen is dark but for its lights, whatever colour the file gives the piece)
        const tint = colour(look.kind === 'plain' ? undefined : look.settings?.baseColor, '#1d1f22');
        this.keep(mesh, this.screen(mesh, tint), false, from, look);
        this.motion.screens++;
        return;
      }
      switch (look.kind) {
        case 'floor': case 'concrete': case 'painted': case 'chevron': case 'image': case 'servers':
          this.keep(mesh, this.uniform(KIND.concrete * 1000 + this.slot(from.name, look), white, black, double, null), casts, from, look);
          return;
        case 'tiles': {
          let slot = this.tileOf.get(from.name);
          if (slot === undefined) { this.tileOf.set(from.name, slot = this.tiles.length); this.tiles.push(tileRow(look)); }
          this.keep(mesh, this.uniform(KIND.tiles * 1000 + slot, white, black, double, null), casts, from, look);
          return;
        }
        case 'decal': drop.push(mesh); return;
        case 'plain':
          this.keep(mesh, this.uniform(KIND.flat * 1000, colour(look.color, '#ffffff'),
            colour(look.emissive, '#000000').multiplyScalar(number(look.emissiveIntensity, 1)), double, from.map ?? null), casts, from, look);
          if (from.map) this.owned.add(from.map);
          return;
        default:
          // A piece the archive gives its own shader (a pennant): its plain colour stands in.
          this.keep(mesh, this.uniform(KIND.flat * 1000, from.color?.clone() ?? white, black, double, from.map ?? null), casts, from, look);
          if (from.map) this.owned.add(from.map);
      }
    });
    // A piece that goes may carry pieces that stay (a pole merged into the park's one mesh, its banners not):
    // they are handed to whatever carried it, where they stand.
    scene.updateMatrixWorld(true);
    for (const name of this.wanted.pieces ?? []) this.set(name);
    for (const mesh of globes) if (this.globe(mesh)) drop.push(mesh);
    this.turbines();
    this.cloths(banners);
    this.ivy();
    if (this.extra.hedges) this.hedges(this.extra.hedges);
    if (this.cast(casters)) for (const mesh of whole) mesh.castShadow = false;
    this.hint(sheets);
    for (const node of drop) {
      const parent = node.parent;
      if (parent) for (const child of [...node.children]) parent.attach(child);
      node.removeFromParent();
      (node as THREE.Mesh).geometry?.dispose();
    }
    if (this.wanted.west !== undefined) this.trim(this.wanted.west, drop);
    for (const sea of seas) this.open(sea);
    // What is left of the file's own materials is no longer worn by anything.
    scene.traverse(node => { const mesh = node as THREE.Mesh; if (mesh.isMesh) this.owned.add(mesh.geometry); });
  }

  /** Leaves out of every still piece of the picture the faces that lie wholly west of a line. */
  private trim(west: number, gone: readonly THREE.Object3D[]): void {
    const scene = this.gltf.scene, toScene = new THREE.Matrix4().copy(scene.matrixWorld).invert(), place = new THREE.Matrix4(), dropped = new Set(gone);
    scene.traverse(node => {
      const mesh = node as THREE.Mesh, material = mesh.material as THREE.ShaderMaterial | undefined;
      if (!mesh.isMesh || (mesh as THREE.InstancedMesh).isInstancedMesh || (mesh as unknown as THREE.BatchedMesh).isBatchedMesh || dropped.has(mesh)
        || !material?.isShaderMaterial || material.name === 'Shopify park water' || material.defines?.PARK_CLOTH !== undefined) return;
      const { geometry } = mesh, at = geometry.getAttribute('position'), index = geometry.index;
      if (!at || !index) return;
      place.multiplyMatrices(toScene, mesh.matrixWorld);
      const [m0, m4, m8, m12] = [place.elements[0], place.elements[4], place.elements[8], place.elements[12]];
      const beyond = new Uint8Array(at.count);
      for (let i = 0; i < at.count; i++) beyond[i] = +(m0 * at.getX(i) + m4 * at.getY(i) + m8 * at.getZ(i) + m12 < west);
      if (!beyond.includes(1)) return;
      const kept: number[] = [];
      for (let i = 0; i + 2 < index.count; i += 3) { const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2); if (!(beyond[a] && beyond[b] && beyond[c])) kept.push(a, b, c); }
      this.triangles -= (index.count - kept.length) / 3;
      geometry.setIndex(at.count > 65535 ? new THREE.Uint32BufferAttribute(kept, 1) : new THREE.Uint16BufferAttribute(kept, 1));
    });
  }

  /** The archive never draws its whole park into a shadow map: only the pieces its author modelled that reach into
   * the light's box, as bare shapes. Here they are one batch for each way a piece faces, from which the renderer
   * leaves out every piece outside the box by itself, and nothing but a shadow map is ever drawn from them. */
  private cast(pieces: Caster[]): boolean {
    const scene = this.gltf.scene, toScene = new THREE.Matrix4().copy(scene.matrixWorld).invert();
    const place = new THREE.Matrix4(), point = new THREE.Vector3();
    let made = false;
    for (const double of [false, true]) {
      const list = pieces.filter(piece => piece.double === double);
      if (!list.length) continue;
      let vertices = 0, indices = 0;
      for (const {mesh} of list) {
        const count = mesh.geometry.getAttribute('position').count;
        vertices += count; indices += mesh.geometry.index?.count ?? count;
      }
      // (it writes nothing into a picture, should a renderer without shopifyToon.ts's hook ever draw it there)
      const material = new THREE.MeshBasicMaterial({name: 'Shopify park shadow casters', side: double ? THREE.DoubleSide : THREE.FrontSide,
        colorWrite: false, depthWrite: false, depthTest: false});
      const batch = new THREE.BatchedMesh(list.length, vertices, indices, material);
      batch.name = `Shopify park shadow casters (${double ? 'two-sided' : 'one-sided'})`;
      for (const {mesh} of list) {
        const from = mesh.geometry.getAttribute('position'), count = from.count, positions = new Float32Array(count * 3);
        place.multiplyMatrices(toScene, mesh.matrixWorld);
        for (let i = 0; i < count; i++) point.fromBufferAttribute(from, i).applyMatrix4(place).toArray(positions, i * 3);
        const order = mesh.geometry.index ? Uint32Array.from(mesh.geometry.index.array) : Uint32Array.from({length: count}, (_, i) => i);
        // (a mirrored piece's faces turn over as it is placed: they are turned back)
        if (place.determinant() < 0) for (let i = 0; i + 2 < order.length; i += 3) { const a = order[i]; order[i] = order[i + 2]; order[i + 2] = a; }
        const piece = new THREE.BufferGeometry();
        piece.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        piece.setIndex(new THREE.BufferAttribute(order, 1));
        batch.addInstance(batch.addGeometry(piece));
      }
      batch.perObjectFrustumCulled = true; batch.sortObjects = false; batch.frustumCulled = false;
      batch.castShadow = true; batch.receiveShadow = false;
      batch.userData.shopifyShadowOnly = true;
      // Its pieces are told apart for the light alone (a renderer names no scene when it draws a shadow map).
      const list_ = batch.onBeforeRender;
      batch.onBeforeRender = (renderer, drawn, camera, geometry, wears, group) => {
        if (drawn === null) list_.call(batch, renderer, drawn, camera, geometry, wears, group);
      };
      scene.add(batch);
      this.owned.add(batch); this.owned.add(material);
      this.casters += list.length;
      made = true;
    }
    return made;
  }

  /** The archive's painted hints are found in the merged decals by where they were modelled, and each of their
   * faces is closed up to nothing, as the archive closes the set a player's device has no use for. */
  private hint(sheets: THREE.Mesh[]): number {
    const scene = this.gltf.scene, toScene = new THREE.Matrix4().copy(scene.matrixWorld).invert();
    const place = new THREE.Matrix4(), point = new THREE.Vector3(), cells = new Map<string, number[]>();
    const cell = (value: number) => Math.floor(value / HINT_CELL);
    scene.traverse(node => {
      const said = HINT_PIECE.exec(String(node.userData.name ?? node.name));
      if (!said) return;
      for (const mesh of meshesOf(node)) {
        const positions = mesh.geometry.getAttribute('position');
        if (!positions) continue;
        place.multiplyMatrices(toScene, mesh.matrixWorld);
        for (let i = 0; i < positions.count; i++) {
          point.fromBufferAttribute(positions, i).applyMatrix4(place);
          const key = `${cell(point.x)},${cell(point.y)},${cell(point.z)}`, held = cells.get(key);
          if (held) held.push(point.x, point.y, point.z); else cells.set(key, [point.x, point.y, point.z]);
        }
      }
    });
    if (!cells.size) return 0;
    const hidden = (x: number, y: number, z: number): boolean => {
      const cx = cell(x), cy = cell(y), cz = cell(z);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
        const held = cells.get(`${cx + dx},${cy + dy},${cz + dz}`);
        if (held) for (let i = 0; i < held.length; i += 3)
          if (Math.abs(held[i] - x) < HINT_NEAR && Math.abs(held[i + 1] - y) < HINT_NEAR && Math.abs(held[i + 2] - z) < HINT_NEAR) return true;
      }
      return false;
    };
    let closed = 0;
    for (const mesh of sheets) {
      const positions = mesh.geometry.getAttribute('position'), index = mesh.geometry.index;
      if (!positions || !index) continue;
      place.multiplyMatrices(toScene, mesh.matrixWorld);
      const marked = new Uint8Array(positions.count), order = index.array as Uint16Array | Uint32Array;
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(place);
        marked[i] = +hidden(point.x, point.y, point.z);
      }
      let changed = false;
      for (let i = 0; i + 2 < order.length; i += 3) {
        const first = order[i];
        if (!marked[first] || !marked[order[i + 1]] || !marked[order[i + 2]]) continue;
        order[i + 1] = order[i + 2] = first;
        closed++; changed = true;
      }
      if (changed) index.needsUpdate = true;
    }
    return closed;
  }

  /** One of the archive's screens: what it shows (SCREEN_SHOWS), on lights as far apart for its size as the archive's. */
  private screen(mesh: THREE.Mesh, tint: THREE.Color): THREE.ShaderMaterial {
    const show = SCREEN_SHOWS.find(entry => named(mesh, entry.test))?.show ?? CARD_SHOW;
    const {axes, start, width: aspect} = this.screenFrame(mesh), looks = [0, 1, 2, 3].map(i => show.looks[i % show.looks.length]);
    // (a card's pattern cells are as the archive's: a twentieth of a screen's height on one about as wide as it is high
    // or narrower, an eleventh on a wide one)
    const cell = show.cell ?? (aspect >= 1.5 ? .09 : .05);
    const card = new THREE.Vector4(show.slogan ? 0 : show.looks.length, show.hold, cell, aspect);
    // The slogan: as many copies round the ring as the archive fits (at most eight), its words shrunk if they must be.
    const sheet = ((this.shared.uWords.value as THREE.Texture).userData.slogan ?? {start: 0, perHeight: 0, rowPerHeight: 0, length: 1}) as SloganSheet;
    const words = Math.max(sheet.length - SLOGAN.gap * SLOGAN.cap, .1);
    const copies = THREE.MathUtils.clamp(Math.floor(aspect / (words * SLOGAN.shrink + SLOGAN.cap)), 1, SLOGAN.copies), copy = aspect / copies;
    return this.material(`screen|${mesh.uuid}`, () => ({defines: {PARK_UNIFORM: '', PARK_SCREEN: ''},
      uniforms: {uColor: {value: new THREE.Color(1, 1, 1)}, uEmissive: {value: new THREE.Color(0, 0, 0)}, uCode: {value: KIND.flat * 1000},
        uScreenA: {value: tint}, uScreenAxes: {value: axes}, uScreenStart: {value: start}, uScreenCard: {value: card},
        uScreenGround: {value: looks.map(([ground]) => new THREE.Color(ground))},
        uScreenShapes: {value: looks.map(([, shapes]) => new THREE.Color(shapes))},
        uScreenPattern: {value: new THREE.Vector4(...looks.map(([, , pattern]) => pattern))}, uScreenRun: {value: new THREE.Vector3(...(show.run ?? CARD_RUN))},
        uSlogan: {value: new THREE.Vector4(copy, Math.min(1, copy / (words + SLOGAN.cap)), sheet.length, SLOGAN.speed)},
        uSloganSheet: {value: new THREE.Vector3(sheet.start, sheet.perHeight, sheet.rowPerHeight)}}}));
  }

  /** How a screen's uvs lie on it: the map from them to its heights across it (to its right as it is seen from in
   * front) and up it, from where it starts, and its height in the park's metres and its width in its heights. The
   * archive measures its screens' faces into uvs of its own (its I1e and L1e); these are the file's, measured face by
   * face, each weighed by its share of the uvs and the way most of them run winning. A curved screen whose own uvs turn
   * round it is given the archive's (curvedScreenUvs), and one whose uvs all lie at one point some flat across its face. */
  private screenFrame(mesh: THREE.Mesh): {axes: THREE.Vector4; start: THREE.Vector2; height: number; width: number} {
    mesh.updateWorldMatrix(true, false);
    const position = mesh.geometry.getAttribute('position') as THREE.BufferAttribute, normal = mesh.geometry.getAttribute('normal') as THREE.BufferAttribute;
    const index = mesh.geometry.index, count = index ? index.count : position.count, at = (i: number) => index ? index.getX(i) : i;
    const world = Array.from({length: position.count}, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).divideScalar(PARK_SCALE));
    const upward = new THREE.Vector3(0, 1, 0);
    // (metres across and up the face to a unit of u and of v: the sum of each, and of its size, over the faces)
    const faces: {entries: number[]; w: number}[] = [];
    const measure = (uv: THREE.BufferAttribute) => {
      const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), du = new THREE.Vector3(), dv = new THREE.Vector3(), n = new THREE.Vector3();
      const across = new THREE.Vector3(), up = new THREE.Vector3(), signed = [0, 0, 0, 0], size = [0, 0, 0, 0];
      let weight = 0;
      faces.length = 0;
      for (let i = 0; i + 2 < count; i += 3) {
        const [a, b, c] = [at(i), at(i + 1), at(i + 2)];
        const d1u = uv.getX(b) - uv.getX(a), d1v = uv.getY(b) - uv.getY(a), d2u = uv.getX(c) - uv.getX(a), d2v = uv.getY(c) - uv.getY(a);
        const det = d1u * d2v - d2u * d1v;
        n.set(0, 0, 0);
        for (const v of [a, b, c]) n.add(e1.fromBufferAttribute(normal, v).transformDirection(mesh.matrixWorld));
        across.crossVectors(upward, n.normalize());
        if (Math.abs(det) < 1e-12 || across.lengthSq() < .01) continue;
        across.normalize(); up.crossVectors(n, across);
        e1.subVectors(world[b], world[a]); e2.subVectors(world[c], world[a]);
        du.copy(e1).multiplyScalar(d2v).addScaledVector(e2, -d1v).divideScalar(det);
        dv.copy(e2).multiplyScalar(d1u).addScaledVector(e1, -d2u).divideScalar(det);
        const w = Math.abs(det), entries = [across.dot(du), across.dot(dv), up.dot(du), up.dot(dv)];
        entries.forEach((entry, k) => { signed[k] += entry * w; size[k] += Math.abs(entry) * w; });
        weight += w; faces.push({entries, w});
      }
      // (the way across and the way up each follow one of u and v, as most faces run it; the other, where faces differ,
      // comes to what they differ by)
      return weight > 1e-12 ? size.map((s, k) => (s >= size[k ^ 1] ? (signed[k] < 0 ? -s : s) : signed[k]) / weight) : null;
    };
    let uv = mesh.geometry.getAttribute('uv') as THREE.BufferAttribute | undefined, axes = uv ? measure(uv) : null;
    // A curved screen whose own uvs turn as they run round it (laid flat on it from one side) has no one map from them:
    // it is measured as the archive measures every curved screen of its own (its L1e). (A curved screen faces more
    // than two ways, as the archive counts them: its normals to a quarter.)
    if (uv && axes) {
      let off = 0, scale = 0;
      for (const face of faces) face.entries.forEach((entry, k) => { off += Math.abs(entry - axes![k]) * face.w; scale += Math.abs(axes![k]) * face.w; });
      const ways = new Set<string>(), normals = Array.from({length: normal.count}, (_, i) => {
        const n = new THREE.Vector3().fromBufferAttribute(normal, i).transformDirection(mesh.matrixWorld);
        ways.add(`${Math.round(n.x * 4)},${Math.round(n.y * 4)},${Math.round(n.z * 4)}`);
        return n;
      });
      const curved = off > .3 * scale && ways.size > 2 ? curvedScreenUvs(world, normals, Array.from({length: count}, (_, i) => at(i))) : null;
      if (curved) {
        mesh.geometry = mesh.geometry.clone();
        mesh.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(curved.uv, 2));
        return {axes: new THREE.Vector4(1, 0, 0, 1), start: new THREE.Vector2(0, 0), height: curved.height, width: Math.max(curved.width, .05)};
      }
    }
    if (!uv || !axes) {
      const n = new THREE.Vector3();
      for (let i = 0; i < normal.count; i++) n.add(new THREE.Vector3().fromBufferAttribute(normal, i).transformDirection(mesh.matrixWorld));
      if (n.lengthSq() < 1e-9) n.set(0, 0, 1);
      const across = upward.clone().cross(n.normalize());
      if (across.lengthSq() < .01) across.set(1, 0, 0);
      across.normalize();
      const up = n.clone().cross(across);
      mesh.geometry = mesh.geometry.clone();
      uv = new THREE.Float32BufferAttribute(world.flatMap(p => [p.dot(across), p.dot(up)]), 2);
      mesh.geometry.setAttribute('uv', uv);
      axes = measure(uv) ?? [1, 0, 0, 1];
    }
    // (its height is as far as its uvs run up it, or as it stands, if that is less)
    let left = Infinity, right = -Infinity, foot = Infinity, top = -Infinity, low = Infinity, high = -Infinity;
    for (let i = 0; i < uv.count; i++) {
      const x = axes[0] * uv.getX(i) + axes[1] * uv.getY(i), y = axes[2] * uv.getX(i) + axes[3] * uv.getY(i);
      left = Math.min(left, x); right = Math.max(right, x); foot = Math.min(foot, y); top = Math.max(top, y);
      low = Math.min(low, world[i].y); high = Math.max(high, world[i].y);
    }
    const height = Math.max(Math.min(top - foot, high - low > .05 ? high - low : Infinity), .05);
    return {axes: new THREE.Vector4(...axes.map(a => a / height)), start: new THREE.Vector2(-left / height, -foot / height),
      height, width: Math.max(right - left, .05) / height};
  }

  /** One of the archive's waterfalls: the globe's ring flows out round its foot, any other sheet down its own slope. */
  private fall(mesh: THREE.Mesh): THREE.ShaderMaterial {
    const key = `fall|${mesh.uuid}`, made = this.materials.get(key);
    if (made) return made;
    const geometry = mesh.geometry, position = geometry.getAttribute('position'), uv = geometry.getAttribute('uv');
    const radial = named(mesh, /^globe$/);
    const v4 = (...n: number[]) => ({value: new THREE.Vector4(...n)});
    let look = [0, 3.9, .27, .1, .98, .08, 30.2, 9.3, .06, .01, .04, 0], shape = [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0];
    let wrap = [65536, 65536, 65536];
    if (radial && position) {
      // (the archive's ERe, from the ring's inner and outer radii and the way its uvs run round it)
      let inner = Infinity, outer = 0;
      const sums: Record<string, [number, number]> = {'1': [0, 0], '-1': [0, 0]};
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i), z = position.getZ(i), r = Math.hypot(x, z);
        inner = Math.min(inner, r); outer = Math.max(outer, r);
        if (!uv) continue;
        const around = Math.atan2(z, x) / (Math.PI * 2);
        for (const t of [1, -1]) { const a = (uv.getX(i) - t * around) * Math.PI * 2; sums[t][0] += Math.cos(a); sums[t][1] += Math.sin(a); }
      }
      const way = Math.hypot(...sums['1']) >= Math.hypot(...sums['-1']) ? 1 : -1;
      const u0 = ((Math.atan2(sums[way][1], sums[way][0]) / (Math.PI * 2)) % 1 + 1) % 1;
      if (!(Number.isFinite(inner) && outer > inner)) { inner = .5; outer = 1; }
      const ratio = outer / inner, n = outer * Math.LN2 / FALL_RUN, run = (r: number) => n * Math.log2(outer / r);
      const width = (r: number) => outer / (FALL_RUN * r), band = inner + .3, o = width(band);
      look = [0, 5, .1, .05, run(band), .5 * o, Math.min(400, Math.LN2 / (.25 * o)),
        Math.min(400, Math.log(.1) / Math.log(1 - .5 / FALL_RUN)), -1, 0, -1, 0];
      shape = [0, ratio - 1, 1, -n, n * Math.log2(ratio), way * Math.PI * 2, -way * Math.PI * 2 * u0, way / (Math.PI * 2),
        .35 / run(inner), 0, 384 / 250, 1, 0, .15, 0, 0];
      wrap = [384, 192, 96];
    } else if (position) {
      let foot = Infinity;
      for (let i = 0; i < position.count; i++) foot = Math.min(foot, position.getY(i) - position.getZ(i));
      look[11] = Number.isFinite(foot) ? foot : 0;
    }
    const uniforms = {uFallLook0: v4(look[0], look[1], look[2], look[3]), uFallLook1: v4(look[4], look[5], look[6], look[7]),
      uFallLook2: v4(look[8], look[9], look[10], look[11]), uFallShape0: v4(shape[0], shape[1], shape[2], shape[3]),
      uFallShape1: v4(shape[4], shape[5], shape[6], shape[7]), uFallShape2: v4(shape[8], shape[9], shape[10], shape[11]),
      uFallShape3: v4(shape[12], shape[13], shape[14], shape[15]), uFallWrap: {value: new THREE.Vector3(...wrap)},
      uFallDeep: {value: this.seaColours.deep}, uFallShallow: {value: this.seaColours.shallow}, uFallFoam: {value: this.seaColours.foam}};
    const material = this.material(key, () => ({defines: {PARK_UNIFORM: '', PARK_FALL: ''}, uniforms: {...uniforms,
      uColor: {value: new THREE.Color(1, 1, 1)}, uEmissive: {value: new THREE.Color(0, 0, 0)}, uCode: {value: KIND.flat * 1000}}}));
    this.falls.push({uniforms: material.uniforms, radial, flowRate: radial ? 0 : .55 * 1.5});
    this.motion.falls++;
    return material;
  }

  /** The archive's shoreline wash: drawn over the sand, in colour alone (its surface and lines are the sand's). */
  private wash(): THREE.ShaderMaterial {
    return this.material('wash', () => ({decal: true, defines: {PARK_UNIFORM: '', PARK_WASH: ''},
      uniforms: {uColor: {value: new THREE.Color(1, 1, 1)}, uEmissive: {value: new THREE.Color(0, 0, 0)}, uCode: {value: KIND.flat * 1000},
        uWashFoam: {value: this.seaColours.foam}, uWashFilm: {value: this.seaColours.shallow}}}));
  }

  /** The archive hides its globe's own shape and draws a smooth sphere as large in its place, in its own picture. */
  private globe(mesh: THREE.Mesh): boolean {
    const land = this.extra.land, parent = mesh.parent;
    if (!land || !parent) {
      this.keep(mesh, this.uniform(KIND.flat * 1000, new THREE.Color('#71bfb4'), new THREE.Color(0, 0, 0), false, null), true, undefined, null);
      return false;
    }
    land.minFilter = THREE.LinearMipmapLinearFilter; land.magFilter = THREE.LinearFilter; land.wrapS = THREE.RepeatWrapping;
    land.colorSpace = THREE.NoColorSpace; land.needsUpdate = true;
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox!, size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), this.material('globe', () => ({
      defines: {PARK_UNIFORM: '', PARK_GLOBE: ''}, uniforms: {uColor: {value: new THREE.Color(1, 1, 1)}, uEmissive: {value: new THREE.Color(0, 0, 0)},
        uCode: {value: KIND.flat * 1000}, uLand: {value: land}, uPole: {value: globePole()}, uGlobeTime: this.globeTime,
        uGlobeLand: {value: new THREE.Color('#4F6BE0')}, uGlobeCoast: {value: new THREE.Color('#C288F7')},
        uGlobePaper: {value: new THREE.Color('#F7F7F7')}}})));
    sphere.name = 'Shopify park globe';
    sphere.position.copy(centre).applyMatrix4(mesh.matrix);
    sphere.quaternion.copy(mesh.quaternion);
    sphere.scale.copy(mesh.scale).multiplyScalar((size.x + size.y + size.z) / 6);
    parent.add(sphere);
    this.paint(sphere, mesh.material as THREE.Material, null);
    sphere.material = this.materials.get('globe')!;
    sphere.castShadow = true; sphere.receiveShadow = true;
    this.drawn++; this.triangles += 64 * 48 * 2;
    sphere.updateMatrixWorld(true);
    this.motion.globe = true;
    return true;
  }

  /** The banners and sails, hung again as the archive hangs them: one mesh of every cloth, moved in its wind
   * (shopifyParkCloth.ts). It casts no shadow: the shadow pass would draw the cloths at rest, flat in their frames. */
  private cloths(banners: THREE.Mesh[]): void {
    const cloths = [...findShopifyCloths(this.gltf.scene, banners), ...this.wanted.cloths ?? []];
    if (!cloths.length) return;
    const geometry = shopifyClothGeometry(cloths, () => surfaceColour(170000 + this.madeUp++)), table = shopifyClothTable(cloths);
    this.owned.add(table);
    const mesh = new THREE.Mesh(geometry, undefined);
    mesh.name = 'Shopify park cloths';
    this.gltf.scene.add(mesh);
    this.keep(mesh, this.material('cloth', () => ({double: true, defines: {PARK_CLOTH: ''}, uniforms: {uCloths: {value: table}}})), false);
    this.motion.cloths.sails = cloths.filter(cloth => cloth.apex !== undefined).length;
    this.motion.cloths.banners = cloths.length - this.motion.cloths.sails;
  }

  private hedges({cards, cores, fields, puffs}: ShopifyHedges): void {
    this.owned.add(cards); this.owned.add(cores); this.owned.add(puffs);
    // A shared depth pass prevents back leaves painting over nearer cards.
    hedgeMaterials(puffs, this.time).forEach((material, order) => {
      const mesh = new THREE.Mesh(order ? cards : cores, material);
      mesh.name = material.name;
      mesh.renderOrder = order;
      this.root.add(mesh);
      this.owned.add(material);
      this.drawn++;
      if (material.colorWrite) this.triangles += mesh.geometry.index!.count / 3;
    });
    this.motion.hedges = fields.length;
    const leaf = new THREE.TextureLoader().load(import.meta.env.BASE_URL + 'shopify-park/hedge-leaf.webp');
    this.hedgeEffects = new HedgeEffects(fields, leaf);
    this.root.add(this.hedgeEffects.mesh);
    this.owned.add(this.hedgeEffects);
  }

  /** The ivy, read from the archive's own file: its leaves cut from its sheet of shapes and fluttering in its wind, and
   * its stems (shopifyParkIvy.ts). Neither casts a shadow (the shadow pass cannot cut a leaf out of its card). */
  private ivy(): void {
    const ivy = this.extra.ivy, sheet = this.extra.leaves;
    if (!ivy || !sheet) return;
    const leaves = new THREE.Mesh(ivy.leaves, undefined), stems = new THREE.Mesh(ivy.stems, undefined);
    leaves.name = 'Shopify park ivy leaves'; stems.name = 'Shopify park ivy stems';
    this.gltf.scene.add(leaves, stems);
    this.keep(leaves, this.material('ivy', () => ({double: true, defines: {PARK_LEAF: ''},
      uniforms: {uLeaves: {value: sheet}, uLeafColours: {value: IVY_LEAF_COLOURS.map(c => new THREE.Color(c))}}})), false);
    this.keep(stems, this.wear(ivy.stems, true), false);
    this.motion.ivy.leaves = ivy.leafCount; this.motion.ivy.strands = ivy.strandCount;
  }

  /** The archive's turbines turn their blades by the time the park is drawn at, and cast no shadow while they do. */
  private turbines(): void {
    const json = this.gltf.parser.json as {nodes?: {mesh?: number}[]; meshes?: {name?: string}[]};
    const associations = this.gltf.parser.associations as Map<unknown, {nodes?: number; meshes?: number} | undefined>;
    const meshName = (mesh: THREE.Object3D): string | undefined => {
      for (let at: THREE.Object3D | null = mesh; at; at = at.parent) {
        const own = associations.get(at);
        if (!own) continue;
        const index = own.meshes ?? (own.nodes === undefined ? undefined : json.nodes?.[own.nodes]?.mesh);
        return index === undefined ? undefined : json.meshes?.[index]?.name?.replace(/\.\d+$/, '');
      }
      return undefined;
    };
    const sets = new Map<THREE.Object3D, THREE.InstancedMesh[]>();
    this.gltf.scene.traverse(node => {
      const mesh = node as THREE.InstancedMesh;
      if (named(node, /^windmills$/)) (node as THREE.Mesh).castShadow = false;
      if (!mesh.isInstancedMesh || meshName(mesh) !== BLADES) return;
      const holder = associations.get(mesh)?.nodes !== undefined || !mesh.parent ? mesh : mesh.parent;
      sets.set(holder, [...sets.get(holder) ?? [], mesh]);
    });
    for (const [holder, meshes] of sets) {
      const first = meshes[0], own = first === holder ? new THREE.Matrix4() : first.matrix.clone();
      const toNode = holder.matrix.clone().multiply(own), toMesh = toNode.clone().invert();
      const rest: THREE.Matrix4[] = [], phase: number[] = [], speed: number[] = [], instance = new THREE.Matrix4(), at = new THREE.Vector3();
      for (let i = 0; i < first.count; i++) {
        first.getMatrixAt(i, instance);
        const placed = toNode.clone().multiply(instance);
        at.setFromMatrixPosition(placed);
        rest.push(placed);
        phase.push(bladeHash(at.x, at.z, 12.9898, 78.233, 43758.5453) * Math.PI * 2);
        speed.push(BLADE_TURNS * (1 + BLADE_SPREAD * (bladeHash(at.x, at.z, 39.3468, 11.135, 24634.6345) * 2 - 1)) * Math.PI * 2);
      }
      for (const mesh of meshes) { mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.castShadow = false; }
      this.blades.push({meshes, rest, phase, speed, toMesh});
      this.motion.turbines += first.count;
    }
  }

  private water(look: Look): THREE.ShaderMaterial {
    let material = this.materials.get('water');
    if (material) return material;
    const s = look.settings ?? {};
    material = new THREE.ShaderMaterial({
      name: 'Shopify park water', vertexShader: WATER_VERTEX, fragmentShader: WATER_FRAGMENT,
      uniforms: {uTime: this.time, uParkInverse: this.inverse, uNoise: this.shared.uNoise,
        uShallow: {value: this.seaColours.shallow.set(colour(s.shallow, WATER.shallow))}, uDeep: {value: this.seaColours.deep.set(colour(s.deep, WATER.deep))},
        uFoam: {value: this.seaColours.foam.set(colour(s.foam, WATER.foam))},
        uShore: {value: new THREE.Vector4(number(s.shoreZ, -72), number(s.depthNear, 4), number(s.depthFar, 160), 0)},
        uHorizon: this.horizon, uReach: this.reach},
    });
    material.userData.shopifyInk = true;
    this.materials.set('water', material);
    return material;
  }

  /** The archive's sea stops where its painted horizon starts. Here it runs on under the level's own sky, as far as is drawn. */
  private open(sea: THREE.Mesh): void {
    const scene = this.gltf.scene;
    const box = new THREE.Box3().setFromBufferAttribute(sea.geometry.getAttribute('position') as THREE.BufferAttribute)
      .applyMatrix4(new THREE.Matrix4().copy(scene.matrixWorld).invert().multiply(sea.matrixWorld));
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(SEA_SPAN, SEA_SPAN).rotateX(-Math.PI / 2), sea.material);
    sheet.name = 'Shopify park open sea';
    // (a hair under the sea it carries on from, which is painted the same wherever the two lie together)
    sheet.position.set((box.min.x + box.max.x) / 2, box.max.y - .02, (box.min.z + box.max.z) / 2);
    sheet.receiveShadow = false; sheet.castShadow = false;
    scene.add(sheet);
    this.drawn++; this.triangles += 2;
    // The sea goes to the colour the archive's sky has at the horizon, by the distance the archive's does,
    // and has got there where the level stops drawing.
    const horizon = new THREE.Color(SKY_HORIZON);
    sea.onBeforeRender = sheet.onBeforeRender = (renderer, _drawnScene, camera) => {
      horizon.getRGB(this.horizon.value,
        renderer.getRenderTarget() === null ? renderer.outputColorSpace : THREE.ColorManagement.workingColorSpace);
      this.reach.value = Math.min(SEA_FADE, ((camera as THREE.PerspectiveCamera).far ?? Infinity) / PARK_SCALE);
    };
  }

  /** The level's step: the park's picture keeps no clock of the level's (the park moves by the time it is drawn at). */
  update(_dt: number): void {
    this.inverse.value.copy(this.root.matrixWorld).invert();
  }

  /** Once a frame the park is drawn in: the time it is drawn at moves on, and what turns or flows with it. */
  private tick(): void {
    const now = performance.now() / 1000;
    if (this.clock < 0) this.clock = now;
    if (now === this.clock && this.time.value > 0) return;
    this.time.value += Math.min(.1, Math.max(0, now - this.clock));
    this.clock = now;
    const t = this.time.value, motion = this.motion;
    motion.time = t;
    // The waterfalls' flow (the archive's own wrap of it), and for the globe's ring its spin and lap.
    for (const fall of this.falls) {
      const shape = fall.uniforms.uFallShape3.value as THREE.Vector4, spin = fall.uniforms.uFallShape2.value as THREE.Vector4;
      const flow = (t * fall.flowRate) % FALL_LOOP;
      if (fall.radial) {
        spin.y = (t * 1.5 / 60) % 1;
        shape.x = (1.5 / FALL_RUN * t) % FALL_LOOP;
        shape.z = .25 / FALL_RUN * (.5 + .5 * Math.sin(t / 3.7 * Math.PI * 2));
      } else shape.x = flow;
      shape.w = (t * .55 * .85 * 10.5) % (Math.PI * 2);
    }
    // The globe's rings emerge from its pole and turn, one way and the other, ring by ring.
    this.globeTime.value.set((t * .1) % 200, (t * .02) % 1, (t * .01) % 1);
    // The turbines' blades, copy by copy.
    const turn = new THREE.Matrix4(), at = new THREE.Matrix4();
    for (const set of this.blades) {
      set.rest.forEach((rest, i) => {
        turn.makeRotationY(set.phase[i] + t * set.speed[i]);
        at.multiplyMatrices(set.toMesh, rest).multiply(turn);
        for (const mesh of set.meshes) mesh.setMatrixAt(i, at);
      });
      for (const mesh of set.meshes) mesh.instanceMatrix.needsUpdate = true;
    }
    if (this.blades.length) motion.turbineTurn = this.blades[0].phase[0] + t * this.blades[0].speed[0];
    if (this.sky) { motion.sky.dome = this.sky.drawn.dome; motion.sky.clouds = this.sky.drawn.clouds; }
  }

  dispose(): void {
    this.sky?.dispose(); this.sky = null;
    for (const material of this.materials.values()) material.dispose();
    for (const item of this.owned) item.dispose();
    this.materials.clear(); this.owned.clear();
  }
}

export async function loadShopifyParkVisual(name: string, extras: ShopifyParkExtras = {}): Promise<ShopifyParkVisual> {
  const file = MODELS[name], compressed = warehouseTextureLoader();
  if (!file) throw new Error(`no Shopify park is called "${name}"`);
  if (!compressed) throw new Error('the compressed texture loader is not ready');
  const base = import.meta.env.BASE_URL + ASSETS, beach = name === 'beach';
  const plain = new THREE.TextureLoader();
  const bytes = (name: string) => fetch(base + name).then(response => response.ok ? response.arrayBuffer() : null).catch(() => null);
  const [gltf, concrete, noise, stains, plywood, logos, clouds, land, stillsFile, ivyFile, leaves] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(compressed).loadAsync(base + file),
    compressed.loadAsync(base + FILES.concrete), plain.loadAsync(base + FILES.noise), compressed.loadAsync(base + FILES.stains),
    compressed.loadAsync(base + FILES.plywood), compressed.loadAsync(base + FILES.logos),
    // (the sky and the globe go without their pictures rather than the park without its own)
    compressed.loadAsync(base + CLOUDS).catch(() => null), beach ? compressed.loadAsync(base + LAND).catch(() => null) : null,
    // (and the patterns, the ivy and its leaves without theirs)
    beach ? bytes(STILLS) : null, beach ? bytes(IVY) : null, beach ? plain.loadAsync(base + LEAVES).catch(() => null) : null,
  ]);
  if (name === 'atlantis') prepareAtlantis(gltf);
  const hedges = await readShopifyHedges(gltf).catch(error => {
    console.warn('Shopify hedge foliage could not be loaded', error);
    return null;
  });
  const stills = stillsFile ? await stillsField(stillsFile).catch(() => null) : null;
  const ivy = ivyFile ? await readShopifyIvy(ivyFile, leaf => surfaceColour(500000 + leaf)).catch(() => null) : null;
  if (leaves) { leaves.colorSpace = THREE.NoColorSpace; leaves.anisotropy = 4; }
  // The sheet of pictures some looks show a part of is in the file, though none of its materials names it.
  const sheet = (gltf.scene.userData.bfcm as {atlas?: number} | undefined)?.atlas;
  const atlas = typeof sheet === 'number'
    ? await gltf.parser.loadImageSource(sheet, compressed).catch(() => null) : null;
  return new Park(gltf, {
    concrete: tiling(concrete), noise: tiling(noise), stains: tiling(stains), plywood: tiling(plywood),
    logos: tiling(logos, true), atlas: tiling(atlas ?? new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), true),
    ...(beach ? {words: wordsSheet()} : {}),
  }, {clouds, land, stills, leaves, ivy, hedges}, extras);
}

/** The archive's pattern fields (its VirtualShadows chunk, yx): four planes of bytes, gzipped, made one sheet that
 * repeats and blends between its texels. */
async function stillsField(file: ArrayBuffer): Promise<THREE.Texture | null> {
  const planes = new Uint8Array(await new Response(new Blob([file]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const [width, height] = STILLS_SIZE, size = width * height;
  if (planes.length !== size * 4) return null;
  const data = new Uint8Array(size * 4);
  for (let k = 0; k < 4; k++) for (let i = 0; i < size; i++) data[i * 4 + k] = planes[k * size + i];
  const field = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  field.wrapS = field.wrapT = THREE.RepeatWrapping; field.magFilter = field.minFilter = THREE.LinearFilter;
  field.generateMipmaps = false; field.colorSpace = THREE.NoColorSpace; field.needsUpdate = true;
  return field;
}

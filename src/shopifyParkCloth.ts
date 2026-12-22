import * as THREE from 'three';

// The banners and sails of the archived Shopify skate build's parks, as that
// build hangs them (its World chunk). A banner is a plane the file models flat
// (d3e and f3e find its top edge and its size); a sail is three corners the
// file lists (Z3e and Y3e). Each is given one of the archive's four patterns
// in one of its palettes, the banners so that no two alike hang near each
// other (l8e, s6, o6), and the sails the blue and cream check (g8e). They are
// drawn as one mesh, each cloth a grid of its own (lu, Woe) moved in the
// archive's wind by the park's shaders (PARK_CLOTH in shopifyParkShaders.ts),
// which read each cloth's row of the table made here.

export type ShopifyPattern = 'bricks' | 'wavycheck' | 'scurve' | 'diagonal';
type Pattern = ShopifyPattern;
const PATTERNS: readonly Pattern[] = ['bricks', 'wavycheck', 'scurve', 'diagonal'];
const CHANNEL: Readonly<Record<Pattern, number>> = {bricks: 0, wavycheck: 1, scurve: 2, diagonal: 3};
/** The diagonal's two bands' heights (its Qo). */
const DIAGONAL = {Ht: 1.836074, Hs: 1.272209} as const;
/** How many of its cells a pattern repeats after, across and down (its gn). */
const TILE: Readonly<Record<Pattern, {cols: number; rows: number}>> = {
  bricks: {cols: 2, rows: 2}, wavycheck: {cols: 2, rows: 2.642}, scurve: {cols: 1, rows: 66.3851 / 31.9128},
  diagonal: {cols: 1, rows: DIAGONAL.Ht + DIAGONAL.Hs},
};
/** The archive's five palettes (its Xo), shapes then ground: one for each pattern, and the sails' blue and cream. */
const PALETTES: readonly (readonly [string, string])[] = [
  ['#076C01', '#FB6B58'], ['#003E2D', '#CAE5D7'], ['#2B0037', '#C288F7'], ['#F55706', '#DCCBF5'], ['#4F6BE0', '#F4E9C2'],
];
/** Every pattern, in its own colours and swapped (i6). */
const SPECS = [false, true].flatMap(swapped => PATTERNS.map(pattern => ({pattern, swapped})));
/** How much smaller each further banner of one spec draws its cells (a6). */
const SHRINK = [1, .75, .55] as const;
/** Where down its tile a pattern may be cut and still close (s8e). */
const ROW_FITS: Readonly<Record<Pattern, readonly number[] | null>> = {
  bricks: [.5, 1], wavycheck: [.25, .5, .75, 1], diagonal: [DIAGONAL.Ht / (DIAGONAL.Ht + DIAGONAL.Hs), 1], scurve: null,
};
/** A banner the archive will not hang: its plane is smaller than this (metres) either way. */
const LEAST = .05;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const hash = (x: number, z: number, k: number) => { const n = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return n - Math.floor(n); };

interface Spec {
  pattern: Pattern; palette: readonly [string, string]; seed: number; cell: number; cellY: number;
  width: number; height: number; waveLength: number; tempo: number; bulge: number; ripple: number; sag: number;
}
/** A cloth where it hangs, in the park's own metres: its top corner, its frame (along its top, up, out of its face),
 * its size, and for a sail how far along its top its third corner lies. */
export interface ShopifyCloth { name: string; origin: THREE.Vector3; quaternion: THREE.Quaternion; width: number; height: number;
  apex?: number; spec: Spec }

/** How wide a pattern's cells are to come out whole across a cloth, and how tall to come out whole down it (o6). */
function cells(pattern: Pattern, width: number, height: number, target: number, least = 2) {
  const cols = Math.max(least, Math.round(width / target)), cell = width / cols, fits = ROW_FITS[pattern];
  if (!fits) return {cols, cell, cellY: cell};
  const rows = TILE[pattern].rows, l = height / cell;
  let u = fits[0] * rows;
  for (let e = 0; e <= l / rows + 1; e++) for (const t of fits) {
    const n = (e + t) * rows;
    if (Math.abs(Math.log(l / n)) < Math.abs(Math.log(l / u))) u = n;
  }
  return {cols, cell, cellY: height / u};
}

/** A banner's look and its way in the wind (s6), from where it hangs, the spec it was dealt and how many of that spec
 * hang before it. */
function spec(width: number, height: number, x: number, z: number,
  index = Math.floor(hash(x, z, 1) * SPECS.length) % SPECS.length, order = 0): Spec {
  const {pattern, swapped} = SPECS[index], [shapes, ground] = PALETTES[CHANNEL[pattern]];
  const least = Math.min(width, height), h = clamp(height / 3, .25, .8);
  let cols = 0;
  for (let n = 0; n <= order % SHRINK.length; n++) cols = cells(pattern, width, height, h * SHRINK[n], n ? cols + 1 : 2).cols;
  const {cell, cellY} = cells(pattern, width, height, Infinity, cols);
  return {pattern, palette: swapped ? [ground, shapes] : [shapes, ground], seed: hash(x, z, 3) * 100, cell, cellY, width, height,
    waveLength: clamp(Math.max(.2 * width, .8 * least), .6, 4), tempo: clamp(Math.sqrt(3 / height), .6, 1.4),
    bulge: .12 + .1 * clamp((1 - width / height) / .66, 0, 1), ripple: .055, sag: .023 * width};
}

/** Deals the banners their specs (l8e): round in order across the park, then swapped about while that puts fewer of a
 * kind near each other. */
function deal(list: {origin: THREE.Vector3; width: number; height: number}[]): Spec[] {
  const count = list.length;
  const order = list.map((_, i) => i).sort((a, b) => list[a].origin.x - list[b].origin.x || list[a].origin.z - list[b].origin.z);
  const dealt: number[] = Array(count);
  order.forEach((at, k) => { dealt[at] = k % SPECS.length; });
  const near = list.map(a => list.map(b => Math.exp(-Math.hypot(a.origin.x - b.origin.x, a.origin.z - b.origin.z) / 6)));
  const clash = (a: number, b: number) => a === b ? 10 : SPECS[a].pattern === SPECS[b].pattern ? 3 : 0;
  const cost = (at: number, as: number, but: number) => {
    let sum = 0;
    for (let c = 0; c < count; c++) if (c !== at && c !== but) sum += near[at][c] * clash(as, dealt[c]);
    return sum;
  };
  for (let pass = 0, changed = true; changed && pass < 50; pass++) {
    changed = false;
    for (let e = 0; e < count; e++) for (let f = e + 1; f < count; f++) {
      const a = order[e], b = order[f], sa = dealt[a], sb = dealt[b];
      if (sa === sb) continue;
      if (cost(a, sb, b) + cost(b, sa, a) < cost(a, sa, b) + cost(b, sb, a) - 1e-9) { dealt[a] = sb; dealt[b] = sa; changed = true; }
    }
  }
  const seen: number[] = Array(SPECS.length).fill(0), nth: number[] = Array(count);
  for (const at of order) nth[at] = seen[dealt[at]]++;
  return list.map((cloth, i) => spec(cloth.width, cloth.height, cloth.origin.x, cloth.origin.z, dealt[i], nth[i]));
}

/** A banner's plane, by its uvs' corners (f3e): its top corner and edge, and how far it hangs. */
function bannerFrame(mesh: THREE.Mesh, toPark: THREE.Matrix4) {
  const position = mesh.geometry.getAttribute('position'), uv = mesh.geometry.getAttribute('uv');
  if (!position || !uv || position.count < 4) return null;
  const nearest = (u: number, v: number) => {
    let best = 0, least = Infinity;
    for (let i = 0; i < uv.count; i++) { const d = (uv.getX(i) - u) ** 2 + (uv.getY(i) - v) ** 2; if (d < least) { least = d; best = i; } }
    return best;
  };
  const at = (i: number) => new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(toPark);
  const c = at(nearest(0, 0)), l = at(nearest(0, 1)), u = at(nearest(1, 0)), d = at(nearest(1, 1));
  const sideways = Math.max(c.y + l.y, u.y + d.y) > Math.max(c.y + u.y, l.y + d.y);
  const m = sideways ? u : l, h = sideways ? l : u, up = m.y > c.y;
  const top = up ? m : c, foot = up ? c : m;
  const along = (up ? d : h).clone().sub(top), down = top.clone().sub(foot), width = along.length();
  if (width < LEAST || down.length() < LEAST) return null;
  along.normalize();
  const out = new THREE.Vector3().crossVectors(along, down).normalize(), rise = new THREE.Vector3().crossVectors(out, along);
  if (Math.abs(out.y) > .7) return null;
  return {origin: top, quaternion: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(along, rise, out)),
    width, height: down.dot(rise)};
}

/** A sail's frame from its three corners (Y3e): its shortest side is its top, and its third corner hangs below it. */
function sailFrame(corners: THREE.Vector3[]) {
  const side = (e: number) => corners[(e + 1) % 3].distanceTo(corners[(e + 2) % 3]);
  let r = 0;
  for (const e of [1, 2]) if (side(e) < side(r)) r = e;
  let a = corners[(r + 1) % 3].clone(), b = corners[(r + 2) % 3].clone();
  const apex = corners[r].clone(), normal = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(apex, a));
  if (normal.length() / 2 < .05) return null;
  if (normal.y > 0) { [a, b] = [b, a]; normal.negate(); }
  const along = new THREE.Vector3().subVectors(b, a).normalize(), out = normal.clone().normalize().negate();
  const rise = new THREE.Vector3().crossVectors(out, along);
  apex.sub(a);
  return {origin: a, quaternion: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(along, rise, out)),
    width: a.distanceTo(b), height: -apex.dot(rise), apex: apex.dot(along)};
}

/** The park's banners (meshes worn in the file's "banner") and sails (nodes that list `bfcm_sail` corners), in its own
 * metres, each with its look. */
export function findShopifyCloths(park: THREE.Object3D, banners: readonly THREE.Mesh[]): ShopifyCloth[] {
  park.updateWorldMatrix(true, true);
  const toPark = new THREE.Matrix4().copy(park.matrixWorld).invert(), local = new THREE.Matrix4();
  const hung = banners.map(mesh => ({mesh, frame: bannerFrame(mesh, local.multiplyMatrices(toPark, mesh.matrixWorld))}))
    .filter((item): item is {mesh: THREE.Mesh; frame: NonNullable<ReturnType<typeof bannerFrame>>} => item.frame !== null);
  const specs = deal(hung.map(item => item.frame));
  const cloths: ShopifyCloth[] = hung.map((item, i) => ({name: item.mesh.name, ...item.frame, spec: specs[i]}));
  park.traverse(node => {
    const corners = (node.userData.bfcm_sail as {corners?: unknown} | undefined)?.corners;
    if (!Array.isArray(corners) || corners.length !== 3 || !corners.every(c => Array.isArray(c) && c.length === 3 && c.every(Number.isFinite))) return;
    local.multiplyMatrices(toPark, node.matrixWorld);
    const frame = sailFrame((corners as [number, number, number][]).map(c => new THREE.Vector3(...c).applyMatrix4(local)));
    if (!frame) return;
    // (g8e: the blue and cream check, cells a metre or so, sagging with its longest side, and only a ripple)
    const x = (corners as number[][]).reduce((sum, c) => sum + new THREE.Vector3(c[0], c[1], c[2]).applyMatrix4(local).x, 0) / 3;
    const z = (corners as number[][]).reduce((sum, c) => sum + new THREE.Vector3(c[0], c[1], c[2]).applyMatrix4(local).z, 0) / 3;
    const longest = Math.max(frame.width, Math.hypot(frame.apex, frame.height), Math.hypot(frame.width - frame.apex, frame.height));
    const own = spec(frame.width, frame.height, x, z), cell = frame.width / Math.max(1, Math.round(frame.width));
    cloths.push({name: node.name, ...frame, spec: {...own, pattern: 'wavycheck', palette: PALETTES[4], cell, cellY: cell,
      sag: .07 * longest, ripple: .01, tempo: own.tempo * 1.5, waveLength: own.waveLength / .76, bulge: 0}});
  });
  return cloths;
}

/** A banner of a course's own (shopifySet.ts): its top left corner as it is seen from in front, the way its face looks
 * (0 = +z), its size, and its pattern in that pattern's own colours or in those swapped. In the park's metres. */
export function hungBanner(name: string, corner: THREE.Vector3, yaw: number, width: number, height: number, pattern: Pattern, swapped = false): ShopifyCloth {
  const own = spec(width, height, corner.x, corner.z, SPECS.findIndex(s => s.pattern === pattern && s.swapped === swapped));
  return {name, origin: corner.clone(), quaternion: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), width, height, spec: own};
}

/** A banner's grid (lu): about one point every sixteen centimetres along it and every thirty down it. */
function bannerGrid(width: number, height: number): {points: number[][]; index: number[]} {
  const nx = Math.max(2, Math.round(clamp(Math.ceil(width / .12), 8, 140) * .75));
  const ny = Math.max(2, Math.round(clamp(Math.ceil(height / .15), 4, 48) * .5));
  const points: number[][] = [], index: number[] = [], at = (x: number, y: number) => y * (nx + 1) + x;
  for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) points.push([x / nx * width, -y / ny * height, 0]);
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const a = at(x, y), b = at(x + 1, y), c = at(x, y + 1), d = at(x + 1, y + 1);
    index.push(a, c, d, a, d, b);
  }
  return {points, index};
}

/** A sail's grid (Woe): rows down to its third corner, every point hung as far below the plane of its corners as a
 * cloth pulled from them sags there (Uoe). */
function sailGrid(width: number, height: number, apex: number, sag: number): {points: number[][]; index: number[]} {
  const sides = [width, Math.hypot(apex, height), Math.hypot(width - apex, height)];
  const n = clamp(Math.ceil(Math.max(...sides) / .3), 4, 96);
  const longest = Math.max(...sides), squares = sides.map(s => s * s), area = width * height / 2;
  const wide = 2 * longest * longest >= squares[0] + squares[1] + squares[2];
  const scale = sag / Math.max(wide ? longest * longest / 4 : squares[0] * squares[1] * squares[2] / (16 * area * area), 1e-9);
  const row = (k: number) => k * (n + 1) - k * (k - 1) / 2;
  const points: number[][] = [], index: number[] = [];
  for (let o = 0; o <= n; o++) for (let s = 0; s <= n - o; s++) {
    const c = s / n, l = o / n, u = 1 - c - l;
    points[row(o) + s] = [c * width + l * apex, -l * height, scale * (u * c * squares[0] + u * l * squares[1] + c * l * squares[2])];
  }
  for (let e = 0; e < n; e++) for (let k = 0; k < n - e; k++) {
    const r = row(e) + k, a = row(e + 1) + k;
    index.push(r, a, r + 1);
    if (k < n - e - 1) index.push(r + 1, a, a + 1);
  }
  return {points, index};
}

/** The cloths as one mesh's shape: each point where on its cloth it is, and which cloth (`_cloth`), its surface colour
 * from `surface` (each cloth takes an ink line of its own), and where it hangs at rest. */
export function shopifyClothGeometry(cloths: readonly ShopifyCloth[], surface: () => number[]): THREE.BufferGeometry {
  const grids = cloths.map(cloth => cloth.apex === undefined ? bannerGrid(cloth.width, cloth.height)
    : sailGrid(cloth.width, cloth.height, cloth.apex, cloth.spec.sag));
  const count = grids.reduce((sum, grid) => sum + grid.points.length, 0);
  const position = new Float32Array(count * 3), normal = new Float32Array(count * 3), uv = new Float32Array(count * 2);
  const at = new Float32Array(count * 4), ink = new Uint8Array(count * 4), index: number[] = [];
  const point = new THREE.Vector3(), out = new THREE.Vector3();
  let base = 0;
  grids.forEach((grid, k) => {
    const cloth = cloths[k], colour = surface();
    out.set(0, 0, 1).applyQuaternion(cloth.quaternion);
    grid.points.forEach(([x, y, hang], i) => {
      const v = base + i;
      point.set(x, y, 0).applyQuaternion(cloth.quaternion).add(cloth.origin);
      point.y -= hang;
      position.set([point.x, point.y, point.z], v * 3); normal.set([out.x, out.y, out.z], v * 3);
      at.set([x, y, hang, k], v * 4); ink.set([colour[0], colour[1], colour[2], 255], v * 4);
    });
    for (const i of grid.index) index.push(base + i);
    base += grid.points.length;
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute('_cloth', new THREE.BufferAttribute(at, 4));
  geometry.setAttribute('color_1', new THREE.BufferAttribute(ink, 4, true));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  // (a cloth bellies out of its rest by up to a fifth of its size: keep it drawn while any of it may show)
  if (geometry.boundingSphere) geometry.boundingSphere.radius += 2;
  return geometry;
}

/** Each cloth's row of the table the shaders read (the archive's $3e): where it hangs and its frame, its size, sag and
 * seed (a sail's height negative), how it moves, and its two colours with how its pattern's tile fits it. */
export function shopifyClothTable(cloths: readonly ShopifyCloth[]): THREE.DataTexture {
  const data = new Float32Array(Math.max(1, cloths.length) * 6 * 4), colour = new THREE.Color();
  cloths.forEach((cloth, k) => {
    const {spec: s} = cloth, tile = TILE[s.pattern], row = k * 24;
    data.set([cloth.origin.x, cloth.origin.y, cloth.origin.z, CHANNEL[s.pattern]], row);
    data.set([cloth.quaternion.x, cloth.quaternion.y, cloth.quaternion.z, cloth.quaternion.w], row + 4);
    data.set([s.width, cloth.apex === undefined ? s.height : -s.height, s.sag, s.seed * 1.618 + .4], row + 8);
    data.set([s.tempo, s.bulge, s.ripple, s.waveLength], row + 12);
    colour.set(s.palette[0]); data.set([colour.r, colour.g, colour.b, 1 / (tile.cols * s.cell)], row + 16);
    colour.set(s.palette[1]); data.set([colour.r, colour.g, colour.b, 1 / (tile.rows * s.cellY)], row + 20);
  });
  const table = new THREE.DataTexture(data, 6, Math.max(1, cloths.length), THREE.RGBAFormat, THREE.FloatType);
  table.minFilter = table.magFilter = THREE.NearestFilter; table.generateMipmaps = false; table.needsUpdate = true;
  return table;
}

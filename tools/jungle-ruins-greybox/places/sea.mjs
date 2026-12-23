// The secret sea behind the start: a cove between two headlands, a flat sea to swim and, 118 m out, a rock island with the green gem.
// He finds it by running back past the first fruit; the camera keeps facing up the course, so on the way out only a few
// metres of water ahead of him are in shot. That is why one fruit is always in view, and why nothing out there hurts.
//
// What the engine asks for (measured with the real player):
//  - He floats off in 1.4 m of water and stands up again in 1.04 m. Banks stay under 45 degrees: between 50 and 85 he
//    would ride up the face still swimming, whatever its height.
//  - Rocks are prism meshes with `solidSides` and upright sides. A polygon `platform` has no sides: he swims into it.
//  - The sea he sees is only a picture. The sea he swims in is the invisible volume; its `colors` keep it at 32 triangles
//    (without them the builder cuts it into a 10,000-triangle wave grid that is ray-tested several times every step).
//  - The boundary stands inside the volume: past the volume's edge he would drop out of the water and die.
//  - East of the boundary, under the last wall, the same sea is deadly: he splashes and is back at his checkpoint 1.7 s
//    later. If he could swim there, one slip up there would put him back at the start of the course.
import { C } from '../kit.mjs';

export const SEA = {
  W: .55, // waterline
  headZ: 14, headY: 2, mouth: 14, // back edge, top and half width of the clearing (mouth: half width + 1)
  west: -50, east: 57, farZ: 160, isle: [0, 124], // boundary, and the island's middle
  // the two headlands that make a cove of the beach (sea-wall.mjs builds them): the boundary runs 1 m inside their faces
  eastSide: [[57, 39], [35, 39], [35, 33], [18, 33], [18, 13.5]], westSide: [[-18, 13.5], [-18, 43], [-23, 43], [-23, 45], [-50, 45]],
  shores: [[[17, 26], [17, 34], [34, 34], [34, 40], [58, 40], [58, 45], [79.9, 45]], [[-66, 45], [-38, 45], [-38, 46], [-22, 46], [-22, 44], [-17, 44], [-17, 27]]], // the same faces, for the foam along them
  deep: [58, 14, 330, 120], // deadly sea along the headland: x and z from, x and z to
  sheet: [-2700, 2900, 1800], // the picture of the sea: x from, x to, and how far out
  shore: [[-1000, -64], [131, 1200]], hills: [[-1000, -64], [150, 1200]], // far shore, left of the cove and right of the headland, in two rows
  backs: [[31, 56.5, -24, 13.4, 6.6]], // jungle behind the east headland: x and z from and to, top
};
const TINT = { shelf: '#b9b4a4', foam: '#eaf5f9' };
const r2 = v => Math.round(v * 100) / 100 || 0, smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const shoreZ = (o, x) => o.headZ + 13 + (x < 0 ? .009 : .001) * x * x; // the waterline: 13 m behind the clearing
const mesh = (p, v, ix, color, nm, more = {}) => ({ t: 'mesh', p: p.map(r2), vertices: v.map(r2), indices: ix, tex: 'solid', color, edgeGrinding: false, nm, ...more });
const outline = (rx, rz, n, spin = 0) => Array.from({ length: n }, (_, i) => { const a = (i + spin) / n * Math.PI * 2, k = 1 + .12 * Math.sin(i * 2.4 + spin * 5); return [r2(Math.cos(a) * rx * k), r2(Math.sin(a) * rz * k)]; });
const SHELF = [12.5, 12, 11, 10.5, 11, 12, 13, 12.5, 11.5, 10.5, 11, 12], shelfRing = k => SHELF.map((b, i) => { const a = i / SHELF.length * Math.PI * 2; return [Math.cos(a) * b * k, Math.sin(a) * b * k * .85]; });

/** One sheet of sand between the headlands: 13.5 degrees into the sea, a little higher at the flanks. */
function sand(o) {
  const xs = [-20, -15, -10, -5, 0, 5, 10, 15, 20], dune = x => 5 * smooth(9, 44, Math.abs(x)), n = xs.length, v = [], ix = [];
  const rows = [xs.map(x => [x, o.headY - .1 + dune(x) * .6, o.headZ - .5]), ...[-9, -4.8, 0, 6, 14, 24].map(d => xs.map(x => [x, d < -4 ? o.headY - .1 + dune(x) * (d < -8 ? .8 : .35) : o.W - .24 * d, shoreZ(o, x) + d]))];
  for (const row of rows) for (const [x, y, z] of row) v.push(x, y - o.W, z - o.headZ);
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + n; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  return mesh([0, o.W, o.headZ], v, ix, C.sand, 'cove sand', { flatShading: true });
}
/** The island's shelf. Every bank is under 40 degrees, so he wades ashore from any side. */
function shelf(o) {
  const rings = [[1.8, -5.6], [1.36, -2.6], [1, -.75], [.84, .25], [.66, .8]], n = SHELF.length, v = [0, .85, 0], ix = [];
  for (const [k, y] of rings) for (const [x, z] of shelfRing(k)) v.push(x, y, z);
  const at = (ring, i) => 1 + ring * n + i % n;
  for (let ring = 0; ring < rings.length - 1; ring++) for (let i = 0; i < n; i++) ix.push(at(ring, i), at(ring + 1, i), at(ring, i + 1), at(ring, i + 1), at(ring + 1, i), at(ring + 1, i + 1));
  for (let i = 0; i < n; i++) ix.push(at(rings.length - 1, i), 0, at(rings.length - 1, i + 1));
  return mesh([o.isle[0], o.W, o.isle[1]], v, ix, TINT.shelf, 'island shelf', { flatShading: true });
}
/** A flat-topped rock with upright, solid sides. top and foot are heights above the water; pts its outline, in increasing angle. */
export function rock(o, x, z, top, foot, pts, color, nm) {
  const n = pts.length, v = [0, top - foot, 0], ix = [];
  for (const y of [top - foot, 0]) for (const [px, pz] of pts) v.push(px, y, pz);
  for (let i = 0; i < n; i++) { const a = 1 + i, b = 1 + (i + 1) % n; ix.push(0, b, a, a, b, a + n, b, b + n, a + n); }
  return mesh([x, o.W + foot, z], v, ix, color, nm, { flatShading: true, solidSides: true });
}
/** Only looked at: foam along the sand and round the rocks, and short marks on the water that show how fast he swims. */
function foam(o, rings) {
  const v = [], ix = [], P = (x, z) => [x, 0, z - o.headZ], quad = (...q) => { const n = v.length / 3; for (const p of q) v.push(...p); ix.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  for (let x = -17; x < 16; x += 4.4) quad(P(x, shoreZ(o, x) - .15), P(x, shoreZ(o, x) + .5), P(x + 3.6, shoreZ(o, x + 3.6) + .5), P(x + 3.6, shoreZ(o, x + 3.6) - .15));
  for (const line of o.shores) for (let i = 1; i < line.length; i++) { const [ax, az] = line[i - 1], [bx, bz] = line[i], l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l * .55, nz = (bx - ax) / l * .55; quad(P(ax, az), P(ax + nx, az + nz), P(bx + nx, bz + nz), P(bx, bz)); }
  for (const [cx, cz, pts, grow] of rings) pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], g = (r, more) => { const k = 1 + more / Math.hypot(...r); return P(cx + r[0] * k, cz + r[1] * k); }; quad(g(p, 0), g(q, 0), g(q, grow), g(p, grow)); });
  for (let z = o.headZ + 22, i = 0; z < o.isle[1] - 16; z += 6, i++) for (const side of [-1, 1]) for (const [near, wide] of [[2, 4.6], [8, 7]]) {
    const x = side * (near + (i * 1.7 + near + (side > 0 ? 2.1 : 0)) % wide), w = .6 + (i % 3) * .2, zz = z + side * 1.4 + near * .3; quad(P(x - w, zz), P(x - w + .2, zz + .18), P(x + w - .2, zz + .18), P(x + w, zz)); }
  return mesh([0, o.W + .03, o.headZ], v, ix, TINT.foam, 'foam and wave marks', { solid: false, doubleSided: true, castShadow: false });
}
/** Only looked at: a stepped line of jungle along the far shore. `front`: metres its face stands out into the sea, so that it hides the sea's straight back edge. */
function jungle(o, stretches, seed, tall, front, color, nm, boxes = []) {
  let n = seed; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647, v = [], ix = [];
  const box = (x0, x1, y1, z0, z1) => { const b = v.length / 3; for (const [x, z] of [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]) v.push(x, -14 - o.W, z - o.headZ, x, y1 - o.W, z - o.headZ);
    for (let k = 0; k < 4; k++) { const p = b + k * 2, q = b + (k + 1) % 4 * 2; ix.push(p, q, q + 1, p, q + 1, p + 1); } ix.push(b + 1, b + 3, b + 5, b + 1, b + 5, b + 7); };
  for (const [from, to] of stretches) for (let x = from; x < to - 12;) { const w = Math.min(to - x, 24 + rnd() * 26 + Math.min(1, Math.abs(x) / 300) * 40), z1 = o.headZ + front - rnd() * 10; box(x, x + w, o.W + tall * (.55 + rnd() * .7), z1 - 60, z1); x += w; }
  for (const [x0, x1, z0, z1, top] of boxes) box(x0, x1, top, z0, z1);
  return mesh([0, o.W, o.headZ], v, ix, color, nm, { solid: false, flatShading: true, castShadow: false });
}

/** The parts of the sea as plain components, without groups. */
export function parts(given = {}) {
  const o = { ...SEA, ...given }, { W, headZ, headY, mouth, west, east, farZ, isle: [ix, iz], sheet, deep } = o, sx = ix + 7.4, out = [], add = (...c) => out.push(...c);
  /** A flat sheet of invisible water between two corners. */
  const water = (x0, z0, x1, z1, nm, more) => mesh([0, W, headZ], [x0, 0, z0 - headZ, x1, 0, z0 - headZ, x0, 0, z1 - headZ, x1, 0, z1 - headZ], [0, 2, 1, 1, 2, 3], C.water, nm, { colors: Array(12).fill(1), solid: false, invisible: true, materialStyle: 'water', ...more });
  add(sand(o));
  add(mesh([0, W, headZ], [sheet[0], 0, 0, sheet[1], 0, 0, sheet[0], 0, sheet[2], sheet[1], 0, sheet[2]], [0, 2, 1, 1, 2, 3], C.water, 'flat sea (a picture)', { solid: false }));
  add(water(west - 6, headZ, east + .8, farZ + 6, 'swimming water', { swimDepth: 8 })); if (deep) add(water(...deep, 'deadly water', { lethal: true }));
  add({ t: 'wallpath', p: [0, W - 10, 0], pts: [[-mouth, headZ - 4], [-mouth, headZ - .5], ...o.westSide, [west, farZ - 14], [west + 14, farZ], [east - 14, farZ], [east, farZ - 14], ...o.eastSide, [mouth, headZ - .5], [mouth, headZ - 4]], w: 2, rise: 40, collisionHeight: 40, curve: 'corner', invisible: true, containment: true, edgeGrinding: false, tex: 'solid', color: C.wall, nm: 'edge of the sea' });
  // the island: the climb runs up-screen, so the camera stays behind him; the summit looks back over the whole course
  const rings = [[ix, iz, shelfRing(.87), .7]];
  add(shelf(o), rock(o, sx - 1.4, iz + 3.4, 2.1, -1.5, outline(3, 2.5, 7, .2), C.option, 'island step 1'), rock(o, sx + .9, iz - 1, 3.5, -2.5, outline(3.1, 2.7, 7, .55), C.option, 'island step 2'), rock(o, sx, iz - 5.6, 5, -6, outline(3.6, 3, 8, .3), C.option, 'island summit'));
  add({ t: 'platform', p: [r2(sx), r2(W + 5.1), r2(iz - 5.8)], s: [2.2, .2, 2.2], tex: 'solid', color: C.floor2, edgeGrinding: false, nm: 'gem plinth' }, { t: 'colouredgem', gemColour: 'green', p: [r2(sx), r2(W + 5.2), r2(iz - 5.8)], nm: 'green gem' });
  // two broken columns beside the gem: from the last wall the island reads as part of the ruins. The one where he comes ashore is
  // only a stump, or it would stand between him and the lens
  for (const [dx, dz, top, r] of [[-5.6, -5.2, 1.5, 1.3], [5.4, -6.4, 9.4, 1.2]]) add(rock(o, sx + dx, iz + dz, top, -5, [[-r, -r], [r, -r], [r, r], [-r, r]], C.temple, 'broken column'));
  // skerries beside the lane (a tap of Jump gets him out of the water), stacks far off it, rocks off the west headland
  const skerries = [[8.5, headZ + 34, 2.6], [-8.5, headZ + 57, 2.8], [8.5, headZ + 80, 2.6]];
  skerries.forEach(([x, z, r], i) => { const pts = outline(r, r * .85, 7, .4 + i * .2); rings.push([x, z, pts, .4]); add(rock(o, x, z, .5, -6, pts, C.wall, `skerry ${i + 1}`)); });
  [[-24, headZ + 40, 6, 3.4], [27, headZ + 62, 8.5, 4], [-29, headZ + 88, 7.5, 3.8]].forEach(([x, z, h, r], i) => { const pts = outline(r, r * .9, 7, .3 + i * .3); rings.push([x, z, pts, .5]); add(rock(o, x, z, h, -6, pts, C.wall2, `sea stack ${i + 1}`)); });
  add(rock(o, -53, headZ + 34, 9, -6, outline(10, 11, 7, .25), C.wall2, 'rocks off the west headland'));
  // where the last wall stands in it the sea is deadly: rocks in the surf say so
  [[84, 44, 2.2, 2.6], [90.5, 41.5, 3.4, 2], [96, 46, 1.6, 3], [104, 42.4, 2.8, 2.4], [112, 45.5, 1.8, 3.2], [119.5, 42, 3.6, 2.4]].forEach(([x, z, h, r], i) => { const pts = outline(r, r * .8, 6, .2 + i * .37); rings.push([x, z, pts, .6]); add(rock(o, x, z, h, -6, pts, C.wall2, `surf rock ${i + 1}`)); });
  add(foam(o, rings), jungle(o, o.shore, 11, 11, 11, C.jungle, 'far shore', o.backs), jungle(o, o.hills, 29, 19, -34, C.jungle2, 'far shore, second row'));
  // fruit: from just behind the start down to the water, one every 4.5 m along the surface, ashore, up the steps, and the dive home
  const fruit = (x, y, z) => add({ t: 'wumpa', p: [r2(x), r2(y), r2(z)] });
  for (const z of [headZ - 4.6, headZ - 1.4, headZ + 2, headZ + 5.6]) fruit(0, headY + .9, z);
  fruit(0, W + 1.9, headZ + 9.5); for (let z = headZ + 14; z < iz - 13; z += 4.5) fruit(ix * smooth(headZ + 20, iz - 20, z), W + .45, z);
  for (const [x, z] of skerries) for (const [dx, dz] of [[0, -.9], [1, .5], [-1, .5]]) fruit(x + dx, W + 1.4, z + dz);
  for (const [x, y, z] of [[ix, 1.75, iz - 5], [ix + 1, 1.75, iz], [ix + 2.4, 1.75, iz + 4.2], [sx - 1.4, 3, iz + 3.4], [sx + .9, 4.4, iz - 1], [sx, 5.9, iz - 8.6], [sx, 5.4, iz - 10.2], [sx, 3.6, iz - 11.7], [sx, 1.2, iz - 12.8]]) fruit(x, W + y, z);
  return out;
}

export function build(course, given = {}) {
  const o = { ...SEA, ...given }, { W, headZ, headY, isle: [ix, iz] } = o, sx = ix + 7.4;
  for (const c of parts(o)) course.add(c);
  // Far out the lens rises and falls back, still looking up the course: so the island comes into view 40 m before he reaches it.
  // It only frames; stick and lane stay as they are. It begins at z 33, clear of the last ride, which crosses the beach at z 30.
  { const back = 52, tilt = 35 * Math.PI / 180, p = [0, r2(W), 78]; course.add({ t: 'camnode', p, s: [100, 60, 90], cameraView: true, cameraPresentationOnly: true, cameraKeepDistance: true, cameraTelephoto: true, radius: 20,
    cameraPosition: [0, r2(p[1] + back * Math.sin(tilt)), r2(p[2] + back * Math.cos(tilt))], cameraTarget: [...p], cameraFollowDistance: back, cameraFollowTargetHeight: 1, cameraFov: 50, nm: 'over the sea' }); }
  course.alt?.('green gem', [0, headY, headZ - 6], () => {
    const run = (x, y, z, more) => course.move({ do: 'run', to: [r2(x), r2(y), r2(z)], ...more }), hop = (a, b) => course.move({ do: 'hop', edge: a.map(r2), to: b.map(r2) });
    run(0, W - 1.5, headZ + 26); run(ix, W + .8, iz - 6); run(ix, W + .85, iz + 2); run(ix + 1.5, W + .4, iz + 7.4); run(sx - 1.4, W + .1, iz + 7);
    hop([sx - 1.4, W + .3, iz + 6.4], [sx - 1.4, W + 2.1, iz + 3.4]); hop([sx - .6, W + 2.1, iz + 1.8], [sx + .9, W + 3.5, iz - 1]); hop([sx + .6, W + 3.5, iz - 2.6], [sx, W + 5, iz - 4.4]);
    run(sx, W + 5.2, iz - 5.8); run(sx, W - 1.5, iz - 14); run(0, W - 1.5, headZ + 26); run(0, headY, headZ - 6);
  });
}

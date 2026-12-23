import * as THREE from 'three';
import type { CustomComponent, CustomLevelData, CustomOceanData } from '../level';
import { BAY_ATMOSPHERE } from './banana-bay-theme';
import { BEACH, GARDEN as A, HIGH, LINE, SHORE as S, SLANTS, STEP } from './shore-thing-course';
import { bunting, campfire, cascade, foam, mix, palm, prop, shape, sheet, smooth, speck, surfboard, type P } from './shore-thing-kit';
import { beach, FACES, garden, land, LAND, RAMPS, SEA, SEAM, top, WATER } from './shore-thing-land';

// SHORE THING, WHAT STANDS ON THE LAND. A beach with a small hotel on it that closed long ago, and the jungle has had it since.
// What is left of it is what the player meets: boxes, a garden wall, a boardwalk with one beam standing, two pools. Nobody says so.
//
// Up the beach nothing stands in the middle. From the side everything tall is behind him, in rows: low green, ferns and flowers,
// thickets, trees, two painted cards. In front of him there is only what hangs down the bank, lower than his feet.
const parts: CustomComponent[] = [...LAND];
const add = (...x: (CustomComponent | CustomComponent[])[]): void => { for (const y of x) parts.push(...(Array.isArray(y) ? y : [y])); };
const PALE = { color: '#d3ccb4' }, FLAT = { castShadow: false };
/** Something at a place on the shore, `d` metres from the line (below nothing: behind it), its foot in the ground there. */
const at = (x: number, d: number, sink = .1): P => [x, land(x, d) - sink, LINE + d];
const box = (p: P, s: P, tex: string, color: string, nm: string, yaw = 0): CustomComponent => shape(new THREE.BoxGeometry(...s), p, tex, color, { yaw, nm });
const hibiscus = (p: P, k: number, yaw: number): CustomComponent => prop('sunnyhibiscus', p, [2.6 * k, 1.8 * k, 2.2 * k], yaw);
const fern = (p: P, k: number, i: number): CustomComponent => prop(i % 3 ? 'trialsv2ferna' : 'trialsv2fernb', p, [3.6 * k, 2 * k, 3.4 * k], i * 61, FLAT);
const cover = (p: P, i: number, k = 1): CustomComponent => prop(i % 2 ? 'trialsv2groundcovera' : 'trialsv2groundcoverb', p, [5.4 * k, (i % 2 ? 1.1 : 1.5) * k, 2.8 * k], i * 71, FLAT);
const thicket = (p: P, k: number, yaw: number): CustomComponent => prop('trialsv3thicket', p, [9.2 * k, 5.4 * k, 6 * k], yaw, FLAT);
const tree = (p: P, w: number, yaw: number): CustomComponent => prop('trialsv2treea', p, [w, w * .683, w * .997], yaw, FLAT);
const rock = (p: P, s: P, yaw: number, more: Partial<CustomComponent> = {}): CustomComponent => prop('treehousemossrock', p, s, yaw, more);
const cliff = (p: P, s: P, yaw: number, nm = 'Cliff'): CustomComponent => prop('sunnycliff', p, s, yaw, { nm });

// ================================================================ up the beach ==
for (let z = 40, i = 0; z > LINE - 8; z -= 9.6, i++) {
  const back = z < LINE + 22 ? 4 : 0, far = z < LINE + 80; // (the way bends to the right there, but the eye goes straight on)
  add(thicket([-19.5 - (i % 2) * 2.4 - back, beach(-20, z) - .5, z], 1.15 + speck(i, 1) * .15, 90 + i * 47));
  if (i % 2 === 0) add(palm(-12.9 - speck(i, 2) * 2 - back, beach(-13, z) - .3, z + 2, 1.02 + speck(i, 3) * .4, speck(i, 4) * 80 - 40).map(c => i === 4 ? { ...c, castShadow: false } : c)); else if (!far) add(palm(-16.4 - speck(i, 18) * 2 - back, beach(-16.6, z) - .3, z + 1, 1.2 + speck(i, 19) * .3, speck(i, 20) * 120 - 60));
  if (i % 3 === 1) add(tree([-33 - (i % 2) * 5, beach(-33, z) - .6, z], 27 + speck(i, 5) * 6, i * 71));
  if (Math.abs(z + BEACH.boxes) > 5) add(i % 3 === 1 ? hibiscus([-10.9, beach(-10.9, z) - .1, z - 2], 1 + speck(i, 6) * .3, i * 57) : prop('jungleleaf', [-11.4, beach(-11.4, z) - .1, z - 1], [3.6, 2.2, 3.2], i * 83));
  if (i % 2 && !far) add(fern([-13.2, beach(-13.2, z) - .1, z + 2.4], .95, i));
}
// where it begins: somebody left all this here
add(surfboard([-8.5, 0, -3.4], 64, '#ee8c75', '#fff3d8', 11), surfboard([-9.1, .05, -4.7], 72, '#32aab6', '#f2c468', 13), prop('kookterrace', [-9.8, .02, -12], [5.4, 4.72, 5.29], 118, { castShadow: true }),
  rock([10.8, -1, -27], [4, 1.7, 3.2], 40, PALE), rock([12.4, -1.5, -31], [3, 1.6, 2.6], 90, PALE));
// the print of a board in the sand, and nothing in it
const deckPrint = (w: number, l: number): THREE.ShapeGeometry => { const s = new THREE.Shape(), q = w / 2; s.moveTo(-q, -l / 2 + q); s.absarc(0, -l / 2 + q, q, Math.PI, 0, false); s.lineTo(q, l / 2 - q); s.absarc(0, l / 2 - q, q, 0, Math.PI, false); s.closePath(); return new THREE.ShapeGeometry(s, 10); };
const lying = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.rotateX(-Math.PI / 2);
add(shape(lying(deckPrint(.94, 2.36)), [1.9, .006, -2.4], 'solid', '#e2c08a', { yaw: 24, nm: 'Edge of the print' }), shape(lying(deckPrint(.8, 2.2)), [1.9, .012, -2.4], 'solid', '#bd955f', { yaw: 24, nm: 'Print of a board' }));
for (const s of [-1, 1]) add(shape(lying(new THREE.PlaneGeometry(.86, .17).translate(0, s * .62, 0)), [1.9, .018, -2.4], 'solid', '#9c7645', { yaw: 24, nm: 'Print of its trucks' }));
// what he slides along: two rocks to walk around, and either side of the two gaps
for (const [k, [x0, z0, x1, z1, y, h]] of SLANTS.entries()) { const l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l, s = ux > 0 ? 1 : -1, n = Math.max(1, Math.round(l / 3.3));
  for (let i = 0; i < n; i++) { const t = (i + .5) / n * l, w = l / n, deep = 2.5 + speck(i, k + 80) * .5; // (their faces on the line he slides along)
    add(rock([x0 + ux * t + s * uz * deep * .42, y - .4, z0 + uz * t - s * ux * deep * .42], [w * 1.3, h + .2 + speck(i, k + 90) * .5, deep], Math.atan2(-uz, ux) * 180 / Math.PI + (i % 2 ? 180 : 0), PALE)); } }
// the rocks with the gap that is full of boxes
for (const s of [-1, 1]) add(rock([s * 5.4, -.5, -BEACH.boxes], [7.6, 4.2, 3.1], s < 0 ? 4 : 184, PALE), rock([s * 9.3, -.7, -BEACH.boxes - .4], [4.2, 3.2, 3.6], s * 70, PALE), fern([s * 7.6, 0, -BEACH.boxes + 1.7], .7, 2 + s));
add(palm(-10.6, .2, -BEACH.boxes - 2.6, 1.2, 12), hibiscus([-7.4, 0, -BEACH.boxes - 2.2], .9, 20));
// two more with a crab in the gap between them
for (const s of [-1, 1]) add(rock([s * 5.9, -.5, -BEACH.crab], [7.6, 3.4, 3.1], s < 0 ? 184 : 4, PALE), rock([s * 9.6, -.7, -BEACH.crab - .3], [4.2, 2.8, 3.6], s * 110, PALE), fern([s * 8, 0, -BEACH.crab + 1.8], .7, 4 + s));
add(palm(10.9, .1, -BEACH.crab - 2.4, 1.1, 190), hibiscus([-7.8, 0, -BEACH.crab - 2], .9, 200));
for (const s of [-1, 1]) add(rock([s * 5.6, BEACH.ledgeY - .5, -BEACH.stop - .2], [7.4, 3.9, 3], s < 0 ? 4 : 184, PALE));
// driftwood from edge to edge, twice
for (const d of [BEACH.log, BEACH.log2]) for (let i = 0; i < 4; i++) add(prop('carvedlog', [-7.1 + i * 4.75, -.1, -d + (speck(i, d) - .5) * .12], [5.3, .66 - (i % 2) * .05, 1.06], i * 180 + (speck(i, d + 1) - .5) * 5, { ...PALE, nm: 'Driftwood log' }));
add(hibiscus([-9.4, 0, -BEACH.log - 1.8], .9, 80), prop('coastv2grass', [8.7, 0, -BEACH.log2 - 1.4], [1.8, .5, 1.8], 20, FLAT));
// the ledge, and three steps up under the trees
for (const [k, d] of FACES.entries()) { const y = k ? BEACH.ledgeY + STEP * (k - 1) : 0, h = k ? STEP : BEACH.ledgeY; for (let i = 0; i < 6; i++) add(rock([-8.4 + i * 3.5, y - .35, -d - 1.02], [4.3, h + .26 + speck(i, 7 + k) * .06, 2.5], i * 180 + speck(i, 8 + k) * 14, { color: '#d9cba6' })); }
for (let z = -BEACH.ledge - 4, i = 0; z > LINE + 2; z -= 6.4, i++) {
  const x = 12.2 + speck(i, 9) * 1.6, y = beach(x, z);
  add(rock([x + 1.6, y - 1.4, z], [4.6, 2.6, 4.4], i * 67, { color: '#d9cba6' }), i % 2 ? fern([10.3, beach(10.3, z - 2) - .1, z - 2], .9, i) : hibiscus([10.4, beach(10.4, z - 2) - .1, z - 2], 1, i * 57));
  if (i % 3 === 1 && z > LINE + 40) add(palm(13.4, beach(13.4, z) - .5, z + 2, 1.1 + speck(i, 10) * .25, 170 + i * 20)); // (past there they would stand before the eye when it comes round)
}
const BEND = LINE + 30; add(bunting([-9.8, 14.4, BEND], [11.6, 13.8, BEND], 1.6), palm(-10.2, 7, BEND - .4, 1.1, 30), palm(10.6, beach(10.6, BEND) - .4, BEND - .4, 1, 178));
add(rock(at(14.2, 11.8, .9), [4.6, 2.4, 3.4], 30), fern(at(16.4, 10.6), 1, 3)); // (over the seam where the two grounds meet)
for (const [x, z, k] of [[46, -66, 1], [96, -118, 1.7], [150, -40, 2.3]] as const) { // little islands in the bay
  add(cliff([x, -4, z], [15 * k, 10 * k, 12 * k], x, 'Island'), cliff([x + 4 * k, -4, z - 3 * k], [11 * k, 13 * k, 9 * k], x + 80, 'Island'));
  for (let j = 0; j < 3; j++) add(palm(x + (j - 1) * 4.6 * k, (j === 2 ? 8 : 5.6) * k - 4 + .3, z + (j % 2 ? 2.6 : -2) * k, (.8 + j * .12) * k, 40 + j * 65));
}

// ================================================================ along the shore: the rows ==
type Zone = 'garden' | 'pond' | 'head' | 'beach' | 'top' | 'jungle' | 'pools' | 'down' | 'water' | 'climb';
const zone = (x: number): Zone => x < 102 ? 'garden' : x < 121 ? 'pond' : x < 164 ? 'head' : x < S.step - 4 ? 'beach' : x < S.log[0] - 2 ? 'top' : x < S.moss[0] - 6 ? 'jungle' : x < S.down[0] + 1 ? 'pools' : x < S.kick + 6 ? 'down' : x < S.high - 6 ? 'water' : 'climb';
for (let x = -52, i = 0; x < SEAM - 2; x += 5.4, i++) {
  const z = zone(x), a = speck(i, 11), b = speck(i, 12);
  if (z === 'head' || z === 'pond' || x > 99 && x < 125) continue;
  if (z !== 'pools' && z !== 'beach') add(cover(at(x, -4.9 - a, .15), i));
  if (z === 'garden' || z === 'down' || z === 'top' || z === 'water' || z === 'climb') { if (i % 3 === 0) add(hibiscus(at(x + 2, -5.2 - b), 1 + a * .4, i * 57)); if (i % 3 === 1) add(fern(at(x + 2.4, -6.4 - b), 1.1, i)); }
  if (z === 'jungle') add(fern(at(x + 2.4, -5.9 - b), 1.15 + a * .3, i));
  if (z === 'beach' && i % 2) add(prop('coastv2grass', at(x, -5 - 3 * a, 0), [2, .55, 2], i * 40, FLAT), i % 4 === 1 ? prop('jungleleaf', at(x + 2, -9.6 - b), [3.6, 2.2, 3.2], i * 83) : fern(at(x + 2, -10.6), 1, i));
  if (z === 'top') { if (i % 2) add(thicket(at(x, -13 - 3 * a, .5), .62 + b * .2, i * 137.5)); } // open to the sky up here
  else add(thicket(at(x, (z === 'pools' ? -13.4 : z === 'beach' ? -15 : -10.4) - 2.6 * a, .5), .95 + b * .2, i * 137.5));
}
for (let x = -44, i = 0; x < SEAM - 12; x += 17.5, i++) {
  const z = zone(x); if (z === 'top' || z === 'pond' || z === 'head' && x < 159) continue;
  add(tree(at(x, -20 - (i % 2) * 6, .8), 26 + speck(i, 13) * 6, i * 71));
  if (z === 'jungle') add(prop('trialsv3bough', [x + 6, top(x) + 11.2 + (i % 2) * 1.5, LINE - 6], [20, 7.7, 9.3], i * 17));
}
for (const x of [-22, 22, 38, 57, 80, 93, 170, 183, 200, 219, 233, 248, 262, 279, 294, 307, 319, 333, 349, 360, 376, 394, 406, 558, 580, 594, 619, 636, 653, 673, 690, 706, 724, 739, 757, 773, 788, 806, 823, 838]) { const i = Math.round(x), far = zone(x) === 'pools' ? 10.4 : 6.6 + speck(i, 14) * 2.6; add(palm(x, land(x, -far) - .35, LINE - far, 1.08 + speck(i, 15) * .38, i * 97 % 360)); }
for (let x = -30, i = 0; x < 810; x += 52, i++) add(prop('treehouserepairgrove', [x, top(x) - 3.4, LINE - 47 - (i % 2) * 7], [76, 31.75, .02], 0, { color: '#c4d6c4', ...FLAT }));
for (let x = 20; x < 710; x += 170) add(prop('treehouserepairridge', [x, top(x) - 12, LINE - 92], [220, 91.9, .02], 0, { color: '#cbdccf', ...FLAT }));

// ---------------------------------------------------------------- the bank in front --
const LIPS: readonly (readonly [number, number])[] = [[28, 104.6], [S.log[0] + .6, S.log2[0] - .4], [S.log2[0] + .6, S.moss[0] - 3.4], [S.high + 1, S.climb[0]], [S.climb[1], 862]];
for (const [a, b] of LIPS) for (let x = a + 3.7, i = 0; x < b - 2; x += 6.6, i++) {
  const slope = (land(x + 3, 3) - land(x - 3, 3)) / 6; // the lip lies along the ground it holds
  if (Math.abs(slope) < .03) add(prop(i % 2 ? 'trialsv2earthbanka' : 'trialsv2earthbankb', [x, land(x, 2.8) - 1.5, LINE + 3.5], [7.4, 1.5, 1.7], 0, { ...FLAT, nm: 'Edge of the bank' }));
}
for (let x = 20, i = 0; x < 880; x += 4.7, i++) {
  const z = zone(x), a = speck(i, 16), b = speck(i, 17);
  if (z === 'pond' || z === 'head' || z === 'beach' || z === 'top' || z === 'water') continue;
  if (z === 'pools') { if (x > S.moss[0] && x < S.out + 6) add(i % 2 ? hibiscus(at(x, 4.2 + a * .6), 1.15, i * 57) : fern(at(x, 4.4 + b), 1.05, i), cover(at(x + 2, 6.6 + a), i)); else add(thicket(at(x, 4.8, .4), .42, i * 50)); continue; }
  add(fern(at(x, 5.8 + a * 1.4), 1 + b * .3, i), i % 2 ? cover(at(x + 2, 8 + b), i) : hibiscus(at(x + 2.2, 7.4 + a), 1.1 + b * .3, i * 57));
  if (i % 4 === 1) add(rock(at(x + 1, 9.4, .8), [3.6, 2.2, 3], i * 77)); if (z === 'jungle' && i % 2) add(prop('junglevine', [x + 1, land(x + 1, 3) - 2.5, LINE + 4.3], [3.4, 2.4, 1], 0, FLAT));
}
/** A wall of sandstone from x0 to x1, its top at y, its foot at y0, its face just in front of the line. */
function wall(x0: number, x1: number, y0: number, y: number, d = 5.6, seed = 0): void {
  const n = Math.max(1, Math.round((x1 - x0) / 10)), w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) add(cliff([x0 + w * (i + .5), y0, LINE + d - .4 + speck(i, seed) * .8], [w * 1.22, y - y0 - speck(i, seed + 1) * .5, 5.4], (i % 2 ? 180 : 0) + (speck(i, seed + 2) - .5) * 12));
}

// ================================================================ the garden wall ==
add(prop('carvedlog', [S.hop, HIGH - .1, LINE - .1], [6.3, .66, 1.06], 90, { ...PALE, nm: 'Log across the way' }));
add(box([S.fence, HIGH + S.fenceH / 2 - .09, LINE - .4], [.6, S.fenceH - .18, 6.6], 'bay-paving', '#ffe9c9', 'Garden wall'), box([S.fence, HIGH + S.fenceH - .09, LINE - .4], [.84, .18, 6.9], 'solid', '#c9774f', 'Garden wall coping'),
  box([S.fence, HIGH + 1.8, LINE - 4], [1.05, 3.6, 1.05], 'bay-paving', '#ffe9c9', 'Garden gate post'), box([S.fence, HIGH + 3.68, LINE - 4], [1.3, .2, 1.3], 'solid', '#c9774f', 'Garden gate post'),
  prop('bayvine', [S.fence + .1, HIGH - .1, LINE - 2.4], [2.4, 3.5, 1.2], 90), hibiscus(at(S.fence - 2.6, -4.4), 1.3, 40), hibiscus(at(S.fence + 2.8, -4.8), 1.2, 140));

// ================================================================ the still pool and the fall ==
const POND = (S.pond[0] + S.pond[1]) / 2;
const water = (x0: number, x1: number, d0: number, d1: number, y: number): CustomComponent => ({ t: 'mesh', p: [0, y, 0], vertices: [x0, 0, LINE + d0, x1, 0, LINE + d0, x0, 0, LINE + d1, x1, 0, LINE + d1], indices: [0, 1, 2, 1, 3, 2], materialStyle: 'jungle-stream', tex: 'solid', color: '#6fd2c8', opacity: .7, emissive: '#123a36', solid: false, edgeGrinding: false, nm: 'Still pool', grp: 80 });
add(water(S.pond[0], S.pond[1], 3.8, -14, WATER), cascade([POND + .6, WATER - .1, LINE - 12.4], 5.6, 8.8, 3), foam([POND + .6, WATER + .03, LINE - 7.4], 3.5, 1.5), prop('trialsv2cavewalla', [POND - 6.9, WATER - 1.6, LINE - 14.2], [11, 11.6, 7], 12, { nm: 'Rock beside the fall' }), prop('trialsv2cavewalla', [POND + 8.2, WATER - 1.6, LINE - 14.2], [11, 12.8, 7], -14, { nm: 'Rock beside the fall' }), prop('trialsv2cavewalla', [POND + .6, WATER - 2, LINE - 20.6], [16, 10.2, 6], 0, { nm: 'Rock behind the fall' }),
  prop('trialsv2riverstonea', [(S.rock[0] + S.rock[1]) / 2, S.bedY - .4, LINE], [3.5, S.rockY - S.bedY + .42, 4.6], 0, { nm: 'Rock in the pool' }), cascade([POND - 1.6, 1.3, LINE + 4.6], 1.9, WATER - 1.35, 5));
// the brook it leaves by
add({ ...sheet(9, 3, (i, j) => { const d = 5.4 + i * 1.05, x = POND - 1.6 + (j - 1.5) * .62 + .5 * Math.sin(d * .7); return [x, land(x, d) + .06, LINE + d]; }, 3, 'solid', '#83d0c6', 'Brook'), materialStyle: 'jungle-stream', opacity: .8, emissive: '#123a36' });
for (let i = 0; i < 7; i++) { const d = 5.6 + i * 1.2, side = i % 2 ? 1 : -1; add(rock(at(POND - 1.6 + side * (1.35 + speck(i, 71) * .4) + .5 * Math.sin(d * .7), d, .25), [1.5, .9, 1.2], i * 67)); }
// a rim of stones holds it, with one gap where it runs over
for (const [x, w, h] of [[S.pond[0] - .2, 3.1, 1.7], [S.pond[0] + 2.2, 2.6, 1.3], [S.pond[0] + 6.9, 3.2, 1.35], [S.pond[0] + 9.6, 3, 1.25], [S.pond[1] + .1, 3.2, 1.8]] as const) add(rock([x, WATER + .16 - h * .96, LINE + 4.2], [w, h, 1.9], x * 40));
for (const [x, d, w, h] of [[S.pond[0] - .3, -3.9, 2.6, 2.5], [S.pond[1] + .3, -4, 2.6, 2.6], [S.pond[0] - .6, -6.4, 3.4, 2.2], [S.pond[1] + .6, -6.8, 3.6, 2.4], [S.pond[0] + 1, -9.6, 3.2, 2], [S.pond[1] - .8, -10, 3.4, 2]] as const) add(rock([x, WATER - h * .82, LINE + d], [w, h, w * .8], x * 40));
for (const [x, d] of [[S.pond[0] - 2.6, -5], [S.pond[1] + 3, -5.2], [S.pond[0] - 1.6, -9], [S.pond[1] + 2, -9.4]] as const) add(fern(at(x, d), 1.3, Math.round(x)), cover(at(x + (x < POND ? -2.6 : 2.6), d + .5), Math.round(x)));
for (const x of [POND - 11, POND - 4, POND + 6, POND + 13]) add(tree([x, HIGH + 1, LINE - 32], 28, x * 31));

// ================================================================ the headland and the cave under it ==
const over = r2(S.lid + S.lidHalf), UNDER = HIGH - .3;
function r2(v: number): number { return Math.round(v * 100) / 100; }
wall(S.pond[1] + .5, S.cave[0] + .1, .4, HIGH - .1, 5.2, 21);
add(cliff([S.cave[0] + 3.7, HIGH - 2.34, LINE + .4], [7.9, 2.28, 6.4], 180, 'Roof of the cave'), cover([S.cave[0] + 3.2, HIGH - .3, LINE - 2.8], 3, .8));
for (const [x, w, h, d] of [[over + 5.2, 11.2, 11.8, 0], [over + 14.2, 12.6, 14.4, -.6], [S.cave[1] - 5, 12.4, 10.2, -.2]] as const) add(cliff([x, UNDER - .02, LINE + d], [w, h, 7], x * 180, 'Headland'));
// the back of it: lightest behind the board, which is the one thing in here to look at
const HX = S.board, HY = S.caveY + 2, REAR = LINE - 6;
add(sheet(6, 30, (i, j) => [mix(S.cave[0] - 2, S.cave[1] + 1, j / 30), mix(S.caveY - .4, HIGH + .4, i / 6), REAR], 3.6, 'custard-sandstone', '#fff0d2', 'Back of the cave', { tint: ([x, y]) => { const k = mix(1.02, .5, smooth(1, 11, Math.hypot((x - HX) * .8, (y - HY) * 1.3))); return [k, k * .95, k * .86]; } }));
for (const [x, w, y, h, yaw] of [[S.cave[0] + 2.4, 9, S.caveY - 1, 6.6, 0], [S.lid + 1.2, 8.4, S.caveY - 1.4, 5.2, 180], [S.board - 1.8, 7.6, S.caveY - 1.2, 3.3, 0], [S.board + 11.4, 9.4, S.caveY - 1, 6.8, 180], [S.cave[1] + 1, 8, S.caveY - 1, 7, 0]] as const) add(prop('trialsv2cavewallb', [x, y, LINE - 5], [w, h, 4.2], yaw, { color: '#f3d3a4', nm: 'Rock in the cave' }));
for (const [x, w, h] of [[S.cave[0] + 6, 3, 1.5], [S.cave[1] - 9.4, 3.2, 1.7]] as const) add(rock([x, S.caveY - .3, LINE - 3.4], [w, h, 2.4], x * 37, { color: '#cdb98f' }));
add(surfboard([S.lid + 2.6, S.caveY, LINE - 2.6], 6, '#f2c468', '#174d60', 14), prop('carvedlog', [S.cave[1] - 6, S.caveY - .1, LINE - 2.3], [3.4, .6, .7], 8, { ...PALE, nm: 'Driftwood' }));
for (const [x, w] of [[S.cave[0] + 1, 3.4], [S.cave[0] + 6.2, 2.6], [S.board - 4.4, 3], [S.cave[1] - 2.4, 3.6]] as const) add(prop('junglevine', [x, x < S.lid ? HIGH - 4.2 : UNDER - 1.5, LINE + 3.3], [w, 2, 1], 0, FLAT));
for (let x = 128, i = 0; x < 165; x += 7, i++) add(thicket([x, land(x, -10) + (x > 135 ? 4 : -.5), LINE - 10], 1.1, i * 137), i % 2 ? palm(x, (x > 135 && x < 160 ? 18 : land(x, -7)) - .5, LINE - (x > 135 && x < 160 ? 1.5 : 7), 1.15, i * 80) : []);
for (const [x, d, w] of [[S.cave[0] - 1, 8, 4.4], [S.cave[0] + 9, 9.4, 3.4], [S.cave[1] - 6, 8.6, 4], [S.cave[1] + 6, 11, 4.6]] as const) add(rock(at(x, d, .9), [w, w * .5, w * .85], x * 31, PALE));

add(surfboard([S.cave[0] + 13.6, land(S.cave[0] + 13, 6.4) + .08, LINE + 6.4], 78, '#ee8c75', '#fff3d8', 84), prop('carvedlog', at(S.cave[1] - 1.5, 7.2), [4.2, .6, .75], 24, { ...PALE, nm: 'Driftwood' }));
for (const [x, d] of [[S.cave[0] + 4, 5.2], [S.board + 3, 5.6], [S.board + 5, 7.4], [S.cave[1] + 2, 5]] as const) add(prop('coastv2grass', at(x, d, 0), [2.2, .5, 2], x * 23, FLAT));

// ================================================================ the little beach ==
add(prop('trialsv2crabshack', [212, land(212, -9) - .1, LINE - 9.6], [10, 8, 9], 6, { castShadow: true, nm: 'Old surf shack' }), surfboard([205.6, land(205, -5.4), LINE - 5.6], 14, '#ee8c75', '#fff3d8', 10), surfboard([204.5, land(204, -5.8), LINE - 6.1], 26, '#aaca79', '#fff3d8', 12), surfboard([218.6, land(218, -5.6), LINE - 5.9], -14, '#32aab6', '#f2c468', 10),
  prop('kookterrace', at(177, -6.6, 0), [5.4, 4.72, 5.29], 24, { castShadow: true }), bunting([203.5, 7.4, LINE - 5.4], [220, 6.8, LINE - 5.4], 1), prop('carvedlog', at(168, -4.6), [4.4, .7, .8], 14, { ...PALE, nm: 'Driftwood' }), prop('carvedlog', at(193, 6.8), [4.6, .6, .8], -10, { ...PALE, nm: 'Driftwood' }));
add(prop('kookterrace', at(247, -6.8, 0), [5.4, 4.72, 5.29], -18, { castShadow: true }), prop('kookterrace', at(285, -7, 0), [5.4, 4.72, 5.29], 30, { castShadow: true }), surfboard([252.4, land(252, -5.6), LINE - 5.8], 18, '#f2c468', '#174d60', 12), surfboard([253.6, land(253, -5.9), LINE - 6.2], -10, '#ee8c75', '#fff3d8', 10),
  bunting([255.4, 7, LINE - 5.6], [275, 6.6, LINE - 5.6], 1.1), prop('carvedlog', at(270, -4.8), [4.4, .7, .8], -12, { ...PALE, nm: 'Driftwood' }), prop('carvedlog', at(236, 7), [4.6, .6, .8], 12, { ...PALE, nm: 'Driftwood' }), prop('carvedlog', at(290, 6.6), [4.2, .6, .75], -16, { ...PALE, nm: 'Driftwood' }), surfboard([262, land(262, 7.4) + .08, LINE + 7.4], 70, '#32aab6', '#f2c468', 84));
for (const [x, d, w] of [[174, 8.4, 3.4], [185, 11, 4.4], [201, 9.8, 3.6], [215, 10.6, 4.4], [227, 8.6, 3.8], [243, 10.8, 4.2], [256, 8.8, 3.4], [273, 10.4, 4.4], [284, 11.6, 3.8], [299, 8.8, 4], [307, 9.6, 4.6]] as const) add(rock(at(x, d, .8), [w, w * .5, w * .85], x * 31, PALE));

// ================================================================ up on the cliff ==
// (no rock before the line begins sooner than what he runs into: he is seen all the way up to it, and all the way up it)
wall(S.step + 1.7, S.sail[1] + .2, -3, S.stepY - .15, 5.8, 31); wall(S.sail[1] + 3.4, S.log[0] + .1, -3, S.topY - .2, 5.8, 41);
for (let x = S.sail[1] + 3, i = 0; x < S.log[0] - 1; x += 5.4, i++) add(cover([x, S.topY - .5, LINE + 3.4], i, .7), i % 3 === 1 ? prop('bayvine', [x + 2, S.topY - 4.4, LINE + 7.6], [2.6, 4.2, 1.2], 0) : []);
for (const [x, y, w, h, d, yaw] of [[S.step - 9, -.6, 10, 6.4, -10.4, 0], [S.step - 2.6, .4, 10.4, 9.6, -8, 180], [S.step + 4.4, S.stepY - 1.6, 10, 9.6, -7, 0], [S.step + 12.4, S.stepY - 1.6, 11.4, 11, -6.7, 180]] as const) add(cliff([x, y, LINE + d], [w, h, 6.4], yaw, 'Rock behind the trampoline'));
add(prop('bayvine', [S.step + .6, 6.2, LINE - 4.7], [2.6, 4.2, 1.2], 0), prop('bayvine', [S.step + 16, 8.6, LINE - 3.3], [2.4, 4.2, 1.2], 0), fern([S.step + 2, S.stepY - .1, LINE - 3], .8, 1), hibiscus([S.step + 5.4, S.stepY - .1, LINE - 3.1], .85, 70), cover([S.sail[1] - 5.6, S.stepY - .1, LINE - 2.9], 1, .7));
for (const [x, d, k, yaw] of [[S.step - 13, -8, .9, 30], [S.step - 7.4, -13.6, 1.1, 150], [S.step, -12.6, 1.1, 60], [S.step + 7, -12.4, 1, 219]] as const) add(thicket([x, land(x, d) - .4, LINE + d], k, yaw));
// (their fronts stand no farther toward the eye than the way is wide: they would hide him while he goes up)
// (boards stick out over the edge of it: the rock begins behind them, so that nobody is half inside it while he is thrown up)
for (let i = 0; i < 7; i++) add(prop('trialsv2plank', [S.sail[1] + .06 + i * .43, S.topY - .06, LINE + (speck(i, 61) - .5) * .3], [4.5, .16, .4], 90 + (speck(i, 62) - .5) * 5));
for (const s of [-1, 1]) add(prop('trialsv2plank', [S.sail[1] + 1.6, S.topY - .26, LINE + s * 1.5], [2.9, .24, .34], 0));
add(cliff([S.step + 4.65, -1, LINE - 1.6], [9.5, S.stepY + .9, 6.6], 180, 'Step up'), cliff([S.sail[1] + 4.7, S.stepY - 1, LINE - 1.8], [9.6, S.topY - S.stepY + .9, 6.9], 0, 'Cliff he is thrown up'));
// what is left of the boardwalk: planks to the edge, one beam across, the rest of it below
for (let i = 0; i < 30; i++) { const x = S.log[0] - .2 - i * .43, old = i < 9; if (old && speck(i, 51) < .26) continue; add(prop('trialsv2plank', [x, S.topY - .06, LINE + (speck(i, 52) - .5) * (old ? .8 : .24)], [4.3, .16, .38], 90 + (speck(i, 53) - .5) * (old ? 16 : 4))); }
const [, B0, B1] = S.log, beamY = S.topY - .4;
// (it begins a stride later than it can be ground: whoever misses it is already falling past, and rides on underneath with room over his head)
const C0 = B0 + 1.5, beamLow = beamY - .42;
add(prop('trialsv2beam', [(C0 + B1) / 2, beamLow, LINE], [B1 - C0 + .5, .42, .5], 0, { color: '#ffd9a4', nm: 'The one beam left' }));
for (const x of [C0 + .7, (C0 + B1) / 2, B1 - .7]) add(box([x, (beamY + .3 + S.midY - .5) / 2, LINE - .62], [.34, beamY + .3 - S.midY + .5, .34], 'treehouse-timber', '#e0b67c', 'Post beside the beam', 3), box([x, beamLow - .1, LINE - .2], [.26, .2, 1.2], 'treehouse-timber', '#cfa066', 'Cleat under the beam'));
for (const [x, d, yaw] of [[421, -2.6, 24], [424, 2.5, -16], [427.4, -2.7, 70], [430.4, 2.4, 8], [434.6, -2.5, -30]] as const) add(prop('trialsv2plank', [x, S.midY - .02, LINE + d], [4.2, .16, .38], yaw));

// ================================================================ the deep of the jungle ==
const [, T0, T1] = S.log2, trunkY = S.midY - .4;
const D0 = T0 + 1.6, trunkLow = trunkY - .7;
add(prop('carvedlog', [(D0 + T1) / 2, trunkLow, LINE], [T1 - D0 + 1.4, .72, .86], 0, { color: '#c9a873', nm: 'Fallen tree' }));
// it lies on two boulders that stand just behind the way
for (const [x, w, yaw] of [[D0 + 1.4, 5.4, 20], [T1 - 1.2, 5.8, 200]] as const) add(rock([x, S.poolY - .4, LINE - 2.5], [w, trunkLow - S.poolY + .52, 3.5], yaw), fern([x + 3, S.poolY - .1, LINE - 3], 1, Math.round(x)), cover([x - 3.2, S.poolY - .1, LINE - 3.2], Math.round(x), .8));
add(prop('junglevine', [(D0 + T1) / 2 - 4, trunkLow - 1.1, LINE + .5], [3.4, 1.3, .8], 0, FLAT), prop('junglevine', [(D0 + T1) / 2 + 5, trunkLow - 1, LINE + .5], [2.8, 1.2, .8], 0, FLAT));

// ================================================================ the pools ==
add(prop('kookterrace', [560.6, S.poolY - .02, LINE - 6.6], [5.4, 4.72, 5.29], 32, { castShadow: true }), prop('kookterrace', [593, S.ridgeY - .02, LINE - 6.8], [5.4, 4.72, 5.29], -20, { castShadow: true }),
  box([570, S.poolY + .72, LINE - 4.6], [5, .12, .8], 'solid', '#f4f1e6', 'Diving board'), box([568.2, S.poolY + .33, LINE - 4.6], [.5, .66, .9], 'solid', '#57b7b4', 'Diving board stand'),
  shape(new THREE.CylinderGeometry(.13, .13, 6.1, 12).rotateX(Math.PI / 2), [S.ridge, S.ridgeY - .1, LINE], 'bay-paving', '#f7efdc', { nm: 'Coping' }), bunting([556.6, S.poolY + 5.8, LINE - 9.6], [579, S.poolY + 5, LINE - 9.6], 1.6), bunting([579, S.poolY + 5, LINE - 9.6], [598, S.poolY + 4.4, LINE - 9.6], 1.4));
for (const side of [-.3, .3]) add(shape(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -1.9, 0], [0, .5, 0], [0, .95, -.35], [0, .5, -.8], [0, 0, -.85]].map(([, y, z]) => new THREE.Vector3(side, y, z))), 20, .045, 7), [574.6, S.poolY, LINE - 2.9], 'solid', '#eef3f1', { nm: 'Pool ladder' }));
for (const y of [-.5, -1.05, -1.6]) add(box([574.6, S.poolY + y, LINE - 2.88], [.6, .06, .14], 'solid', '#eef3f1', 'Pool ladder step'));
for (const [x, y] of [[556.6, S.poolY], [566.4, S.poolY], [577.6, S.poolY], [589.4, S.ridgeY], [597.4, S.ridgeY]] as const) add(prop('baypot', [x, y, LINE - 8.6], [1.9, 1.7, 1.7], x * 70));

// flowers over the edge of the old wall
for (const [x, y, k] of [[558.4, S.poolY, 1], [565.4, S.poolY, .8], [591.6, S.ridgeY, .8], [595, S.ridgeY, .7]] as const) add(prop('bayvine', [x, y - 4.1 * k, LINE + 3.7], [2.5 * k, 4.3 * k, 1.1], 0));

// ================================================================ by the water, and the old wall ==
add(prop('kookterrace', at(692, -6.8, 0), [5.4, 4.72, 5.29], 20, { castShadow: true }), prop('kookterrace', at(748, -7, 0), [5.4, 4.72, 5.29], -24, { castShadow: true }), surfboard([697.6, land(697, -5.6), LINE - 5.8], 16, '#32aab6', '#f2c468', 12), bunting([700, 7.8, LINE - 5.6], [722, 7.4, LINE - 5.6], 1.2),
  prop('carvedlog', at(716, 7), [4.6, .6, .8], 14, { ...PALE, nm: 'Driftwood' }), prop('carvedlog', at(766, 6.8), [4.2, .6, .75], -12, { ...PALE, nm: 'Driftwood' }), surfboard([734, land(734, 7.6) + .08, LINE + 7.6], 72, '#ee8c75', '#fff3d8', 84));
for (const [x, d, w] of [[676, 9, 4], [688, 11, 3.4], [703, 9.6, 4.4], [725, 10.8, 3.6], [743, 9, 4.2], [757, 11.4, 3.4], [774, 9.6, 4.6], [788, 9, 4.4]] as const) add(rock(at(x, d, .8), [w, w * .5, w * .85], x * 31, PALE), prop('coastv2grass', at(x + 4.4, d - 3.2, 0), [2.2, .6, 2.2], x * 19, FLAT));
for (const x of [686, 706, 730, 752, 778]) add(prop('baypot', [x, S.lowY, LINE - 4.3], [1.9, 1.7, 1.7], x * 70));
// it is the same wall as the one in the garden: stone, and red tiles on top
add(box([S.high + .3, S.lowY + 1.44, LINE - .4], [.62, S.highY - S.lowY - .1, 6.8], 'bay-paving', '#ffe9c9', 'Old wall'), box([S.high + .3, S.highY - .1, LINE - .4], [.84, .18, 7.1], 'solid', '#c9774f', 'Old wall coping'), box([S.high + .3, S.lowY + 2.3, LINE - 4.1], [1.05, 4.6, 1.05], 'bay-paving', '#ffe9c9', 'Old gate post'),
  box([S.high + .3, S.lowY + 4.7, LINE - 4.1], [1.3, .2, 1.3], 'solid', '#c9774f', 'Old gate post'), prop('bayvine', [S.high - .1, S.lowY + .1, LINE - 2.6], [2.4, 3.2, 1.2], 90), hibiscus(at(S.high - 2.8, -4.6), 1.2, 40), hibiscus(at(S.high + 3.4, -4.8), 1.2, 140));
wall(S.high + 1.2, S.climb[0] + 4, -1.4, S.highY - .14, 5.6, 61);

// ================================================================ down the east coast ==
/** Something beside the way down: `u` metres to the right of the middle of it, `g` metres down from the line. */
const by = (u: number, g: number, sink = .1): P => [A.x + u, garden(u, g) - sink, LINE - g];
const POOLS = [A.pools[0] - 2, A.pools[2] + 2] as const, open = (g: number, room = 0): boolean => (g < POOLS[0] - room || g > POOLS[1] + room) && RAMPS.every(([end]) => g < end - 10 - room || g > end + 2 + room);
for (let g = 9, i = 0; g < A.last - 2; g += 7.4, i++) { const a = speck(i, 101), b = speck(i, 102), near = open(g);
  // on the left the garden has gone back to the jungle: low green, flowers and ferns, thickets, and trees behind
  if (near) add(cover(by(-7 - a * .6, g, .15), i), i % 3 === 0 ? hibiscus(by(-7.8 - b, g + 3), 1.05 + a * .4, i * 57) : i % 3 === 1 ? fern(by(-8.2 - b, g + 3), 1.1, i) : prop('jungleleaf', by(-8.4 - b, g + 2.6), [3.6, 2.2, 3.2], i * 83));
  if (g > 16) add(thicket(by(-13.6 - 2.2 * a, g, .5), 1 + b * .2, 90 + i * 137.5)); if (i % 2 && g > 20) add(palm(A.x - 10.4 - b * 2, garden(-11, g + 3) - .35, LINE - g - 3, 1.1 + a * .4, i * 97 % 360));
  if (i % 3 === 1 && g > 40) add(tree(by(-25 - (i % 2) * 6, g, .8), 27 + a * 6, i * 71)); if (i % 16 === 9) add(prop('treehouserepairgrove', [A.x - 66, garden(-40, g) - 5, LINE - g - 20], [76, 31.75, .02], 0, { color: '#c4d6c4', ...FLAT }));
  // on the right it is open: grass and a few flowers, here and there a palm that leans out, stones at the foot of the bank
  if (near && i % 2) add(cover(by(7.2 + a * .5, g, .15), i + 1, .8), i % 4 === 1 ? hibiscus(by(8.4 + b, g + 3.6), .95 + a * .3, i * 57) : prop('coastv2grass', by(8 + b, g + 3.4, 0), [2.2, .7, 2.2], i * 40, FLAT));
  if (i % 5 === 3) add(palm(A.x + 10.6 + a * 2, garden(11.5, g) - .4, LINE - g, 1.15 + b * .3, 20 - a * 50)); if (i % 2 === 0) add(rock(by(18.4 + a * 3, g, .9), [4 + b * 1.6, 2.4 + a, 3.6], i * 67, PALE));
}
// what is left of the hotel: pots along the paving, parasols at the pools, boards stood up on posts either side of every ramp
for (let g = A.start + 12, i = 0; g < A.last - 14; g += 23, i++) if (open(g, 2) && (g < A.steps - 6 || g > A.rails[1] + 4)) { const s = i % 2 ? 1 : -1; add(prop('baypot', by(s * 6.1, g, .02), [1.9, 1.7, 1.7], g * 70)); }
const COLOURS = [['#ee8c75', '#fff3d8'], ['#32aab6', '#f2c468'], ['#f2c468', '#174d60'], ['#aaca79', '#fff3d8']] as const;
for (const [i, [end, y]] of RAMPS.entries()) for (const s of [-1, 1]) add(box([A.x + s * 6.5, y + .75, LINE - end + .9], [1.3, 1.7, 1.3], 'bay-paving', '#ffe9c9', 'Post beside the ramp'), box([A.x + s * 6.5, y + 1.66, LINE - end + .9], [1.56, .2, 1.56], 'solid', '#c9774f', 'Post beside the ramp'), surfboard([A.x + s * 6.5, y + 1.74, LINE - end + .84], s * -8, COLOURS[i][0], COLOURS[i][1]));
for (const [u, g, yaw] of [[-9.4, A.pools[0] - 5, 30], [-9.2, A.pools[2] + 5.4, 150], [9.4, A.pools[0] + 3, 200], [-9.6, 40, 20], [9.2, 412 - 60, -30], [-9.6, A.steps - 16, 60]] as const) add(prop('kookterrace', by(u, g, 0), [5.4, 4.72, 5.29], yaw, { castShadow: true }));
for (const [u, g] of [[-6.8, A.pools[0] - 1.4], [6.8, A.pools[0] - 1.4], [-6.8, A.pools[2] + 1.6], [6.8, A.pools[2] + 1.6], [-6.7, A.steps - 1], [6.7, A.steps - 1], [-6.7, A.steps + A.stepsRun + 1], [6.7, A.steps + A.stepsRun + 1]] as const) add(prop('baypot', by(u, g, .02), [2, 1.8, 1.8], g * 70));
for (const [g, h] of [[A.start + 6, 9.4], [A.steps - 3, 9.4]] as const) { const y = garden(0, g); add(bunting([A.x - 9.4, y + h, LINE - g], [A.x + 9.4, y + h - .4, LINE - g], 1.5), palm(A.x - 9.6, garden(-9.6, g) - .3, LINE - g, 1.2, 200), palm(A.x + 9.6, garden(9.6, g) - .4, LINE - g, 1.2, 340)); }

// ================================================================ the last beach, and the waves ==
for (const [u, g, k, yaw] of [[-9.4, 758, 1.25, 20], [-12.4, 771, 1.35, 200], [-10, 787, 1.2, 160], [9.6, 764, 1.15, 330], [11.4, 783, 1.3, 20], [-14, 818, 1.4, 150], [-10.4, 846, 1.3, 30], [10.6, 806, 1.25, 350], [12.4, 829, 1.35, 30], [-19, 842, 1.5, 190]] as const) add(palm(A.x + u, garden(u, g) - .4, LINE - g, k, yaw), hibiscus(by(u * 1.1, g + 2.4), 1.1, g * 7), prop('jungleleaf', by(u * 1.16, g - 1.8), [3.4, 2.1, 3], g * 13));
for (let g = 750, i = 0; g < 850; g += 9, i++) add(thicket(by(-24 - speck(i, 111) * 3, g, .5), 1.1, i * 137), i % 2 ? tree(by(-36, g, .8), 28, i * 71) : cliff([A.x - 47, -2.4, LINE - g], [18, 15 + 4 * speck(i, 112), 14], i * 50, 'Headland'));
add(prop('trialsv2porchhut', by(-15.4, 802, .1), [11.6, 7.98, 10.1], 24, { castShadow: true, nm: 'Hut with somebody in' }), campfire(by(-6.4, 826, -.02), 1.1), prop('carvedlog', by(-8.8, 827.4, .08), [2.6, .55, .6], 70, { ...PALE, nm: 'Fire seat' }), prop('carvedlog', by(-6, 829.2, .08), [2.6, .55, .6], 10, { ...PALE, nm: 'Fire seat' }),
  surfboard(by(7.6, 811, 0), 8, '#32aab6', '#f2c468', 10), surfboard(by(8.7, 811.8, 0), -10, '#ee8c75', '#fff3d8', 10), prop('kookterrace', by(9.4, 820, 0), [5.4, 4.72, 5.29], 25, { castShadow: true }), bunting([A.x - 9.6, 9.4, LINE - 790], [A.x + 11, 9, LINE - 783], 1.5));
// a string of pennants down either side brings everybody to the finish
for (const s of [-1, 1]) { const [a, b]: [P, P] = [by(s * 5.6, A.gate - 21, -1.5), by(s * 2.2, A.gate - 4.6, -1.5)]; add(bunting(a, b, .3)); for (const t of [0, .5, 1]) add(shape(new THREE.CylinderGeometry(.07, .09, 2, 7), [mix(a[0], b[0], t), .62, mix(a[2], b[2], t)], 'treehouse-timber', '#cfa066', { nm: 'Post on the beach' })); }
for (const [u, g, w] of [[7.4, 846, 3.6], [15, 838, 4.4], [-8, 852, 4], [2.6, 856, 2.6], [18, 812, 4.2], [19, 776, 4.6]] as const) add(rock(by(u, g, .7), [w, w * .48, w * .85], g * 31, PALE), prop('coastv2grass', by(u - 3, g - 5, 0), [2.2, .6, 2.2], g * 19, FLAT));
add(prop('carvedlog', by(5.4, 843), [5, .7, .85], 14, { ...PALE, nm: 'Driftwood' }), prop('carvedlog', by(-5, 847), [3.6, .55, .65], -24, { ...PALE, nm: 'Driftwood' }));
for (const [u, g, k] of [[-74, 960, 1.2], [58, 985, 1], [112, 905, 1.4], [150, 620, 1.5], [190, 330, 1.7], [120, 120, 1.1]] as const) add(cliff([A.x + u, -5, LINE - g], [24 * k, 20 * k, 19 * k], g * 40, 'Stack out at sea'), cliff([A.x + u + 9 * k, -5, LINE - g + 6 * k], [15 * k, 12 * k, 13 * k], g * 70, 'Stack out at sea'));

export const SCENERY: readonly CustomComponent[] = parts;

// ================================================================ the sea, the light ==
/** One sea for all of it: it flows in from the north, and the land lies on top. Flat as a pond until he is round the last hill, and the finest where the waves come in at the end. */
const ocean: CustomOceanData = { look: 'sunny-beach', geometryVersion: 2, p: [0, SEA, 0], length: 1400, yaw: 0, seaward: 1, width: 1520, overlap: 0, longitudinalSegments: 400, lateralSegments: 64, sourceCoordinates: 'three', shoreGeometry: 'ground', horizonMode: 'surround',
  shore: [[-200, -1400, 0, 1], [1200, -1400, 0, 1]], ribbonDirection: [0, 1], ribbonFocus: [LINE - A.gate - 76, LINE - A.gate + 6], ribbonStep: 10, swell: [700, S.high, .1, 3] };
export const setting: Pick<CustomLevelData, 'sky' | 'atmosphere' | 'ocean' | 'jungleStyle' | 'jungleDepthFade' | 'keepPlayFog'> = {
  sky: 'tropical-clouds', ocean, jungleStyle: 'painterly', jungleDepthFade: false, keepPlayFog: true,
  atmosphere: { ...structuredClone(BAY_ATMOSPHERE), backdrop: 'painted sky', fogNear: 110, fogFar: 520, fogColor: '#d6e2e2', ambientSky: '#e6eef0', ambientGround: '#e6c795', ambientIntensity: 1.55,
    sunColor: '#ffe6bd', sunIntensity: 2.45, sunDirection: [-.55, .68, .48] as P, fillColor: '#c9e2ee', fillIntensity: .55, shadowStrength: .6 },
};

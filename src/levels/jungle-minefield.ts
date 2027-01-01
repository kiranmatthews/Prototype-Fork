import type { CustomComponent, CustomLevelData } from '../level';
import type { MinefieldData } from '../minefields';
import { LOAD } from '../nightmareGrove/air';
import { CAMP_MOUTH, DRUM_MOUTH, TORCH_MOUTH } from '../nightmareGrove/gear';
import { GROVE_PAINTED } from '../nightmareGrove/ground';
import { SHEET_LEAN, SHEET_LOW, SHEET_TURN, SHEETS } from '../nightmareGrove/prints';
import { FLASH_AIR } from '../nightmareGrove/sky';
import { campPaths } from './nightmare-grove/camps';
import { dress } from './nightmare-grove/dress';
import { dressSecond } from './nightmare-grove/dress2';
import { BANK, BELT_TNT, bendAt, CHECK_BEFORE, CORD_CRATES, CORD_LINK, DESCENT, DOORS, FIELDS, FOOT, HANGS, LAST, MOUTH, PATHS, RAFT, STRIP, SUMMIT, SUMMIT_FLOOR, turnAt, type GroveField } from './nightmare-grove/fields';
import { after, edgeAt, floorAt, halfAt, LAND_END, landAt, layLand, LOST, noise, placeAt, SPUR } from './nightmare-grove/land';
import { buildCrossings } from './nightmare-grove/paths';
import { secondHalf } from './nightmare-grove/second';
import { storm } from './nightmare-grove/storm';

// NIGHTMARE GROVE. A place that everybody has left, nobody says where or when: a road that the jungle has closed over, a town with
// nobody in it, a bridge, and behind that a quarry with its light railway at the foot of a volcano. Somebody has mined it from end to
// end. It is black, and a storm goes over it. What is seen is what a few fires and lamps show, and for a moment what lightning does.
//
// Read docs/jungle-minefield/README.md for the rules of the ground. What is buried where, what lies over it and what is drawn
// about it is one table (nightmare-grove/fields.ts). land.ts lays the ground; this file the fields, camps, boxes, cameras and
// lamps as far as the bridge; second.ts all that behind it; storm.ts the lightning; dress.ts and dress2.ts the jungle, the houses, the
// quarry and what lies about. s is metres down the course from where he starts, x metres to his right of the middle of the road; the
// course runs toward -Z and the road winds (bendAt), but the lens always looks straight ahead.
//
// Two rules of the picture hold everywhere, because the puzzle hangs on them. Clues hang: paper in a frame, on his left (or, where he
// comes riding, over what it is about), with a lamp of its own, and never more than one of them lit. Ground is things: nothing is
// printed, painted or laid out on it.

const C: CustomComponent[] = [];
const r2 = (v: number): number => Math.round(v * 100) / 100, r3 = (v: number): number => Math.round(v * 1000) / 1000;
/** What lies along the road turns with it; everything else stands as it was turned, to the lens. */
const TURNS: ReadonlySet<string> = new Set(['grovefront', 'grovekerb', 'groverail', 'grovetruss', 'grovepier']);
const besideRoad = <T extends readonly number[]>(p: T, z = 2): T => { const q = [...p]; q[0] = r3(q[0] + bendAt(-q[z])); return q as unknown as T; };
/** Everything is written down in the road's own measure, x from its middle, as if it ran straight. Here it is put where the road is. */
const add = (c: CustomComponent): number => C.push({ ...c, p: besideRoad(c.p), ...(c.to ? { to: besideRoad(c.to) } : {}), ...(c.dkind && TURNS.has(c.dkind) ? { yaw: r2((c.yaw ?? 0) + turnAt(-c.p[2])) } : {}),
  ...(c.t === 'coastwall' && c.pts ? { p: c.p, pts: c.pts.map(q => besideRoad(q, 1)) } : {}), ...(c.cue?.zone ? { cue: { ...c.cue, zone: besideRoad(c.cue.zone) } } : {}) });
/** Group ids, for the editor's outliner. */
const G = { earth: 1, wall: 2, camera: 3, wood: 4, camp: 5, box: 6, dig: 7, lost: 8, end: 9, light: 10, storm: 11 } as const;

let dice = 748211;
const roll = (a = 0, b = 1): number => { dice = Math.imul(dice ^ dice >>> 15, 2246822519) + 0x9e3779b9 | 0; return a + (b - a) * ((dice ^ dice >>> 13) >>> 0) / 4294967296; };
type Tint = readonly [number, number, number];
const tint = (hex: string): Tint => [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }) as unknown as Tint;
const blend = (a: Tint, b: Tint, k: number): Tint => { const t = Math.max(0, Math.min(1, k)); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };

layLand(c => C.push(c), G);
add({ t: 'wall', p: [0, -4, 16], s: [34, 40, 1], invisible: true, containment: true, grp: G.wall, nm: 'Behind him' });

// ---------------------------------------------------------------------------------------------------- the camera
// Straight ahead, wherever the road goes: its line is the only thing here that does not wind.
for (let s = -20; s <= LAND_END; s += 20) C.push({ t: 'camnode', p: [0, r2(floorAt(s)), -s], radius: 6, grp: G.camera, nm: 'Down the course' });
const FEATHER = 10;
/** The lens over a field keeps to a line a little left of the middle and goes along with him only this much: a clue hangs on the
 * left, and stays whole in the picture whichever side of the lane he is on. */
const LINE = -.9, ALONG = .2;
/** A view of its own over a stretch: whole from `from` to `to`, let in and out over FEATHER metres outside of it. */
function shot(from: number, to: number, [back, up, pitch]: readonly [number, number, number], nm: string, held = false, line = LINE): void {
  const rise = back * Math.tan(pitch * Math.PI / 180), low = floorAt(from), a = from - FEATHER, b = to + FEATHER, z = r2(-(a + b) / 2), y = r2((low + floorAt(to)) / 2 + 12);
  add({ t: 'camnode', cameraView: true, cameraPresentationOnly: true, cameraFollowCourse: true, cameraKeepDistance: true, p: [held ? line : 0, y, z], s: [70, 120, r2(b - a)], yaw: 0, radius: FEATHER,
    cameraPosition: [0, r2(y + rise), r2(z + back)], cameraTarget: [0, y, z], ...(held ? { cameraFollowAcross: ALONG } : {}), cameraFollowDistance: r3(Math.hypot(back, rise)), cameraFollowTargetHeight: r3(up - rise), cameraFov: 60, grp: G.camera, nm });
}
// Under the leaves, not over them: high enough to see the next rows of a field, low enough that the roof closes the picture.
const OVER = [10.5, 7.4, 23] as const;
export const VIEWS: { from: number; to: number }[] = [];
/** Over the green he hops from one small place to the next: from a little further up, so that he sees how far it is. */
const STEEP = [10, 8, 26] as const;
for (const f of FIELDS) {
  if (f.glyph === 'cord' || f.glyph === 'dash' || f.open) continue; // (one long view holds the street and the ramp, and one the lanes and the jump)
  const to = f.glyph === 'list' ? FIELDS[9].top : f.top, over = f.glyph === 'stones' || f.glyph === 'red' || f.glyph === 'dark';
  VIEWS.push({ from: f.hall - 4, to });
  // (where the way itself winds the lens goes with him: along the line, and where he runs over all of it)
  shot(f.hall - 4, to, over ? STEEP : f.glyph === 'line' ? [10, 6.6, 18] : OVER, `${f.name} · from under the leaves`, f.glyph !== 'line' && f.glyph !== 'run');
}
// Follow the rider across the broken bridges, then yield to the fixed clue view.
for (const p of PATHS) shot(p.start, p.end - 18, [10.5, 7.6, 23], p.name);
// From the bridge he sees where he is going: down the embankment, and to the mountain.
shot(DESCENT - 14, FOOT - 9, [12, 7.4, 12], 'The way down · over the river');
// Fast: low, and far enough ahead for the next wall and what hangs over it. It goes with him through the bends.
shot(FIELDS[17].from - DOORS.runUp - 6, LAST + 4, [12.5, 6.4, 13], 'The doors and the jump · over the road');
shot(MOUTH - 6, MOUTH + 26, [8.5, 3.4, 5], 'Into the mountain');

// ---------------------------------------------------------------------------------------------------- setting things down
type Extra = Partial<CustomComponent>;
/** A piece of the grove's own scenery: never a body, unless a wall is set for it. */
function set(dkind: string, x: number, s: number, { y, ...more }: Extra & { y?: number } = {}): void {
  add({ t: 'decor', dkind: dkind as CustomComponent['dkind'], p: [r2(x), r2(y ?? landAt(x, s)), r2(-s)], scenerySolid: false, grp: G.wood, ...more });
}
const fruit = (x: number, s: number, up = 1): number => add({ t: 'wumpa', p: [r2(x), r2(floorAt(s) + up), r2(-s)], grp: G.box, nm: 'Along the way' });
/** Something that stops him: an upright box nobody sees. */
const stop = (x: number, s: number, w: number, d: number, h = 3, yaw = 0, grp: number = G.camp): number => add({ t: 'wall', p: [r2(x), r2(floorAt(s) - .3), r2(-s)], s: [w, h, d], yaw, invisible: true, containment: true, grp, nm: 'What it stops him with' });
/** Light with no lamp to be seen: it evens out what the fires give, so that a cover in one corner of a field is as light as in another. */
const shine = (x: number, up: number, s: number, power: number, color: string, reach = 14): number => add({ t: 'decor', dkind: 'groveshine', p: [r2(x), r2(floorAt(s) + up), r2(-s)], w: power, rise: reach, color, scenerySolid: false, grp: G.light, nm: 'Light without a lamp' });
/** A living flame, with what it burns in. */
function fire(kind: 'torch' | 'short' | 'drum' | 'camp', x: number, s: number, w = 1): void {
  // (a torch is short enough to leave the paper behind it free)
  const pole = .8, [dkind, vr, mouth, flame, size] = { torch: ['grovetorch', 0, TORCH_MOUTH[0] * pole, 'torch', .84], short: ['grovetorch', 1, TORCH_MOUTH[1], 'torch', .7], drum: ['grovedrum', 2, DRUM_MOUTH, 'bonfire', .5], camp: ['grovecampfire', 0, CAMP_MOUTH, 'bonfire', .95] }[kind] as [string, number, number, 'torch' | 'bonfire', number];
  const y = r2(placeAt(s) === 'ramp' ? floorAt(s) : landAt(x, s));
  set(dkind, x, s, { y, vr, yaw: Math.round(roll(0, 360)), grp: G.camp, ...(kind === 'torch' ? { w: pole } : {}) });
  add({ t: 'torch', p: [r2(x), r2(y + mouth - .06), r2(-s)], rise: 0, w: r2(size * w), fire: flame, grp: G.camp, nm: 'Fire' });
  if (Math.abs(x) < edgeAt(x, s)) stop(x, s, kind === 'camp' ? 1.9 : .8, kind === 'camp' ? 1.9 : .8, kind === 'torch' ? 12 : 1.1);
}
const BOX = 1.152;
/** Boxes on a grid of their own: `cells` are [across, up, along] in boxes. */
function boxes(x: number, s: number, cells: readonly (readonly [number, number, number])[], nm: string, kind: CustomComponent['kind'] = 'wood'): void {
  const y = floorAt(s);
  cells.forEach(([i, j, k], n) => add({ t: 'crate', kind, p: [r3(x + i * BOX), r3(y + j * BOX), r3(-(s + k * BOX))], grp: G.box, nm: `${nm} · ${n + 1}` }));
}
const box = (kind: CustomComponent['kind'], x: number, s: number, nm: string, up = 0): number => add({ t: 'crate', kind, p: [r3(x), r3(floorAt(s) + up), r3(-s)], grp: G.box, nm });
const ROW = (n: number): [number, number, number][] => Array.from({ length: n }, (_, i) => [i - (n - 1) / 2, 0, 0]);
const PYRAMID: readonly [number, number, number][] = [[-1, 0, 0], [0, 0, 0], [1, 0, 0], [-.5, 1, 0], [.5, 1, 0], [0, 2, 0]];
const WALL = (w: number, h: number): [number, number, number][] => Array.from({ length: w * h }, (_, i) => [i % w - (w - 1) / 2, Math.floor(i / w), 0]);

/** A clue: paper in a frame over the bank to his left, turned to the lane and leaning back to the lens. */
export { floorAt, halfAt, LAND_END, LOST } from './nightmare-grove/land';
export { bendAt, DESCENT, END, FOOT, GATE, LAST, MOUTH } from './nightmare-grove/fields';
export const CLUES: { sheet: number; x: number; s: number }[] = [];
function clue(sheet: number, s: number, x = -8.4, grp: number = G.camp, over = false): void {
  CLUES.push({ sheet, x, s });
  set('grovesheet', x, s - (over ? .9 : 0), { vr: sheet, y: r2(floorAt(s) + (over ? DOORS.high + .2 : SHEET_LOW + .25) + SHEETS[sheet].size[1] / 2), yaw: over ? 0 : SHEET_TURN, amp: over ? 4 : SHEET_LEAN, grp, nm: 'A clue on paper' });
}

// ---------------------------------------------------------------------------------------------------- every field alike
FIELDS.forEach((f, i) => {
  const grp = 100 + f.id, island = f.glyph === 'cord' || f.glyph === 'dash', long = f.to - f.from;
  // (what is read at a ride hangs over what it is about, right across the road)
  for (const [sheet, v] of HANGS[i]) if (SHEETS[sheet].size[0] > 8) clue(sheet, f.from + v, 0, grp, true); else clue(sheet, f.from + v, -8.4, grp);
  if (f.open) return;
  // Round logs across the lane where the mines begin, and again where they end; a pair of torches beside each.
  for (const s of [f.from - .55, f.to + STRIP / 2]) set('grovecorduroy', 0, s, { y: f.floor, grp, yaw: s > f.from ? 180 : 0 });
  // (where he has to see what shines in the dark none burns before it)
  for (const side of [-1, 1]) for (const s of f.glyph === 'lids' ? [f.to + .6] : [f.from - .5, f.to + .6]) fire('torch', side * (placeAt(s) === 'ramp' ? 5.74 : 6.3), s, placeAt(s) === 'ramp' || placeAt(s) === 'street' ? .74 : 1);
  // Steps of round timber up the bank at the far end.
  for (let k = 0; k < 4; k++) { const s = f.to + STRIP + .35 + k * (BANK - .5) / 3; set('grovecorduroy', 0, s, { y: r2(floorAt(s) - .1), w: .62, grp, yaw: k % 2 ? 180 : 0 }); }
  // The fires light its two ends. Between them it is lit from above, weakly, and as evenly as a roof of leaves would let it.
  // (in the street the walls give light back, and in the yard all the ground is pale: they take less)
  const lamps = Math.max(2, Math.round((long - 7) / 5.6)), town = placeAt(f.from) === 'street' || placeAt(f.from) === 'ramp';
  // (a pipe is thin: from as far off as he has to choose one it must catch some light. Over the page that only lightning shows there is just
  // enough of it to make out the stumps; and where a big lamp hangs there is no other)
  const [high, much] = f.glyph === 'rails' || f.glyph === 'line' ? [5.2, 9.6] : f.glyph === 'dark' ? [6.6, 2.4] : [6.6, town ? 3 : f.glyph === 'map' ? 3.6 : f.id > 10 ? 4.6 : 4.2];
  if (f.glyph !== 'lids') for (let k = 0; k <= lamps; k++) shine(0, high, f.from + 3.5 + k * (long - 7) / lamps, much * (k % lamps ? 1 : .8), '#ffbd84', 14);
  const cp = f.hall - (island ? 2.4 : CHECK_BEFORE);
  add({ t: 'checkpoint', p: [island ? -2.6 : -2.3, r2(floorAt(cp)), r2(-cp)], grp, nm: `Before ${f.name}` });
});
// Three camps are long, or have something in them to gamble on: there he is safe as soon as he is over the bank.
for (const f of [FIELDS[3], FIELDS[5], FIELDS[6]]) add({ t: 'checkpoint', p: [2.4, r2(floorAt(f.top + 3)), r2(-(f.top + 3))], grp: 100 + f.id, nm: `After ${f.name}` });

// ---- 5's landmarks stand where the clue has them.
const MARK = { jar: ['grovejar', 0], roller: ['groveroller', 0], tree: ['grovefrangipani', 0], lamp: ['grovelamppost', 0] } as const;
for (const f of FIELDS) for (const mark of f.plan.marks ?? []) set(MARK[mark.kind][0], mark.x, f.from + mark.v, { vr: MARK[mark.kind][1], yaw: mark.kind === 'roller' ? 24 : 0, y: r2(f.floor + .1), grp: 100 + f.id });

// ---- 3 and 9: the red boxes, and what to stand behind while it goes.
const light = FIELDS[2], cord = FIELDS[8];
add({ t: 'crate', kind: 'tnt', p: [0, light.floor, r3(-(light.from + BELT_TNT))], grp: 100 + light.id, nm: 'The box that opens the way' });
for (const { x, v } of CORD_CRATES) add({ t: 'crate', kind: 'tnt', p: [x, cord.floor, r3(-(cord.from + v))], grp: 100 + cord.id, nm: 'A box with a cord' });
for (const side of [-1, 1]) { const s = light.hall - 2.6, x = side * 3.5; set('grovebags', x, s, { vr: 0, yaw: side * 6, y: floorAt(s), grp: 100 + light.id }); stop(x, s, 3, .9, 1.2, side * 6, 100 + light.id); }
// (the boxes the first cord runs to stand in the far corner, out of reach of the belt)
boxes(4.6, cord.from + CORD_LINK.boxes.v - .5, [[0, 0, 0], [0, 1, 0]], 'At the end of a cord');

/** Round lines through the air (cords, wires): each through its points, `thick` across. In `bands` a dark stretch follows a pale
 * one; a `double` one is two side by side. */
function lines(runs: readonly { points: readonly (readonly [number, number, number])[]; thick: number; color: string; look?: 'bands' | 'double' }[], [ox, oy, os]: readonly [number, number, number], nm: string, grp: number): void {
  const vertices: number[] = [], colors: number[] = [], indices: number[] = [], sides = 5;
  for (const { points, thick, color, look } of runs) for (const beside of look === 'double' ? [-1.15, 1.15] : [0]) {
    // A smooth line through the points (Catmull-Rom), and a ring of corners at each step.
    const c = tint(color), dark = c.map(v => v * .07), at = (t: number): number[] => { const i = Math.min(points.length - 2, Math.floor(t)), u = t - i, p = [-1, 0, 1, 2].map(k => points[Math.max(0, Math.min(points.length - 1, i + k))]); return [0, 1, 2].map(k => .5 * (2 * p[1][k] + (p[2][k] - p[0][k]) * u + (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * u * u + (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * u ** 3)); };
    const steps = (points.length - 1) * 6, first = vertices.length / 3;
    for (let i = 0; i <= steps; i++) {
      const p = at(i / 6), q = at(Math.min(points.length - 1.001, (i + .5) / 6)), o = at(Math.max(0, (i - .5) / 6)), d = [0, 1, 2].map(k => q[k] - o[k]), l = Math.hypot(...d) || 1, flat = Math.hypot(d[0], d[2]) || 1, u = [-d[2] / flat, 0, d[0] / flat], w = [d[1] * u[2] / l, (d[2] * u[0] - d[0] * u[2]) / l, -d[1] * u[0] / l];
      for (let j = 0; j < sides; j++) { const a = j / sides * Math.PI * 2; vertices.push(r3(p[0] - ox + (u[0] * (Math.cos(a) + beside * 2) + w[0] * Math.sin(a)) * thick / 2), r3(p[1] - oy + w[1] * Math.sin(a) * thick / 2), r3(-(p[2] - os) + (u[2] * (Math.cos(a) + beside * 2) + w[2] * Math.sin(a)) * -thick / 2)); colors.push(...(look === 'bands' && i % 4 > 1 ? dark : c).map(r3)); if (i < steps) { const k = first + i * sides + j, n = first + i * sides + (j + 1) % sides; indices.push(k, k + sides, n, n, k + sides, n + sides); } }
    }
  }
  add({ t: 'mesh', p: [ox, oy, r3(-os)], vertices, colors, indices, tex: GROVE_PAINTED, solid: false, doubleSided: true, castShadow: false, grp, nm });
}
{
  // ---- 9: every box has its cord. It climbs a pole, and overhead the three of them cross and tangle, as they do on the paper: one
  // comes down into the Nitro, one at the pile of boxes, and one was cut. Each looks as it does there: thick, banded, double.
  const y = cord.floor, s = cord.from, up = 4.7, end = CORD_LINK.boxes, belt = CORD_LINK.belt;
  for (const { x, v } of CORD_CRATES) lines([{ points: [[x + .75, y - .2, s + v - .1], [x + .72, y + 2.4, s + v - .1], [x + .76, y + up + .1, s + v - .1]], thick: .11, color: '#bd9a55' }], [x + .75, y, s + v], 'A bamboo pole', 100 + cord.id);
  lines([
    { points: [[CORD_CRATES[0].x + .2, y + 1.15, s + 2], [CORD_CRATES[0].x + .75, y + 2.2, s + 2], [CORD_CRATES[0].x + .75, y + up, s + 1.9], [.4, y + up + .5, s + 4.6], [4.4, y + up + .1, s + 8], [-1.2, y + up + .4, s + 11.5], [3.2, y + up - .4, s + 16.5], [end.x, y + 2.4, s + end.v]], thick: .12, color: '#e9dfc6' },
    { points: [[CORD_CRATES[1].x + .2, y + 1.15, s + 2], [CORD_CRATES[1].x + .75, y + 2.2, s + 2], [CORD_CRATES[1].x + .75, y + up + .2, s + 1.9], [3.9, y + up + .7, s + 5], [1.2, y + up + .2, s + 9.5], [-3.6, y + up + .3, s + 7], [-4.6, y + 3.1, s + 9.8], [-4.4, y + 1.7, s + 10.2]], thick: .085, color: '#e9dfc6', look: 'bands' },
    { points: [[CORD_CRATES[2].x + .2, y + 1.15, s + 2], [CORD_CRATES[2].x + .75, y + 2.2, s + 2], [CORD_CRATES[2].x + .75, y + up, s + 1.9], [-.6, y + up - .1, s + 3.8], [-4.2, y + up + .4, s + 6.4], [.8, y + up + .7, s + 8.4], [4.2, y + up - .6, s + 6], [belt.x, y + .5, s + belt.v + 1.4]], thick: .055, color: '#e9dfc6', look: 'double' },
  ], [0, y, s], 'Cords overhead', 100 + cord.id);
}

// ---- 6: three rafts, flat enough on top to run along. What is seen is the raft; what is stood on is this.
function deck(x: number, from: number, to: number, floor: number, half: number, high: number, ramps: readonly [boolean, boolean], nm: string, grp: number): void {
  const profile: [number, number][] = [[-1.02, -.1 / high], [-1.02, .7], [-.92, .97], [-.5, 1.02], [0, 1.03], [.5, 1.02], [.92, .97], [1.02, .7], [1.02, -.1 / high]], n = Math.max(6, Math.round((to - from) / 1.2)), wide = profile.length, vertices: number[] = [], indices: number[] = [];
  for (let i = 0; i <= n; i++) {
    // (where he has to get up onto it or down from it without a jump the end runs into the water)
    const s = from + (to - from) * i / n, end = Math.min(ramps[0] ? i : 9, ramps[1] ? n - i : 9), sink = end === 0 ? high * .84 : end === 1 ? high * .16 : 0;
    profile.forEach(([px, py], j) => { vertices.push(r3(px * half), r3(Math.max(-.1, py * high - (py > 0 ? sink : 0))), r3(-(s - from))); if (i && j) { const k = i * wide + j; indices.push(k - wide - 1, k - wide, k - 1, k - wide, k, k - 1); } });
  }
  for (const end of [0, n]) for (let j = 1; j < wide - 1; j++) { const o = end * wide; indices.push(...(end ? [o, o + j + 1, o + j] : [o, o + j, o + j + 1])); }
  add({ t: 'mesh', p: [r2(x), floor, r2(-from)], vertices, indices, tex: 'solid', invisible: true, edgeGrinding: false, grp, nm });
}
const wet = FIELDS[5];
for (const [i, raft] of (wet.plan.rafts ?? []).entries()) {
  deck(raft.x, wet.from + raft.from, wet.from + raft.to, wet.floor, RAFT.half, RAFT.high, [i === 0, i === 2], 'A raft aground · wood', 100 + wet.id);
  set('groveraft', raft.x, wet.from + raft.from, { vr: i, y: wet.floor, grp: 100 + wet.id });
}
for (const [one, next] of [[0, 1], [1, 2]]) {
  const [a, b] = [wet.plan.rafts![one], wet.plan.rafts![next]], s = wet.from + (next === 1 ? 16 : 31);
  for (let i = 0; i <= 4; i++) fruit(a.x + (b.x - a.x) * i / 4, s, RAFT.high + 1 + 1.5 * Math.sin(i / 4 * Math.PI));
}
// ---- 1, 7 and 10: where nothing is asked but to keep going, fruit lies along the way.
for (const [x, v] of FIELDS[0].plan.route!.slice(1, -1)) fruit(x, FIELDS[0].from + v);
for (const [f, line] of [[FIELDS[6], [[0, 5], [0, 9.5], [.8, 14], [2, 18.5], [2.5, 22.75], [1.8, 27], [-.2, 31.5], [-2.1, 35], [-2.3, 38.5], [-1, 43], [1.2, 47.5], [2.5, 51], [1.6, 55], [.5, 59]]], [FIELDS[9], [[0, 4], [-1, 8], [-2, 12], [-.8, 16], [1.2, 19.5], [2, 23], [1, 27.5]]]] as const) for (const [x, v] of line) fruit(x, f.from + v);

// ---------------------------------------------------------------------------------------------------- 0. THE DIG
export const DIG_FIELD = 20, PINCH_FIELD = 21, BRANCH_FIELD = 22, LOST_FIELD = 23;
const extra: MinefieldData[] = [];
const side = (id: number, s: [number, number], floor: number, charges: MinefieldData['charges'], rules: Partial<MinefieldData> = {}): number =>
  extra.push({ id, p: [0, floor, r2(-(s[0] + s[1]) / 2)], s: [26, r2(s[1] - s[0])], charges, ...rules });
boxes(-5.4, 15.6, WALL(2, 2), 'First supplies'); boxes(5.6, 12.4, ROW(2), 'Spilt supplies');
// One bundle, sinking into the ground step by step: a whole box, one half in, then only its tips, then only a heap.
box('tnt', 4.3, 20.5, 'Above the ground');
side(DIG_FIELD, [18, 44], 0, [
  { p: [4.3, 0, -23.4], show: .55 }, { p: [4.4, 0, -26.1], show: .24 }, { p: [4.3, 0, -28.7] },
  { p: [-4.6, 0, -24], kind: 'nitro', show: .62 }, { p: [-4.7, 0, -28.2], kind: 'nitro', show: .26 }, { p: [-4.6, 0, -32.2], kind: 'nitro' },
], { fuse: 1.1, land: .12, ripple: .22, blast: 2.2, shove: 1.2 });
// A dead limb comes down on a heap beside the way, well ahead of him: that is what lies under the heaps. What falls on one
// sets it off at once; the next one, which only felt the blast, glows red for a while first.
side(BRANCH_FIELD, [36, 44], 0, [{ p: [3.4, 0, -40.5], wake: 19 }, { p: [4.7, 0, -42] }], { fuse: .2, ripple: 1.2, blast: 1.6, shove: 0 });
{
  const vertices: number[] = [], colors: number[] = [], indices: number[] = [], bark = tint('#6b543f'), pale = tint('#c3a577');
  // (each limb is a row of short closed lengths: what flies when it breaks is logs, not blades)
  const limb = (from: readonly [number, number, number], to: readonly [number, number, number], thick: number, thin: number): void => {
    const sides = 6, d = [0, 1, 2].map(i => to[i] - from[i]), l = Math.hypot(d[0], d[1], d[2]), flat = Math.hypot(d[0], d[2]) || 1, u = [-d[2] / flat, 0, d[0] / flat], w = [d[1] * u[2] / l, (d[2] * u[0] - d[0] * u[2]) / l, -d[1] * u[0] / l], parts = Math.max(1, Math.round(l / .75));
    for (let part = 0; part < parts; part++) {
      const at = vertices.length / 3, rings = 2;
      for (let i = 0; i <= rings; i++) for (let j = 0; j < sides; j++) {
        const t = (part + i / rings) / parts, a = j / sides * Math.PI * 2, r = (thick + (thin - thick) * t) * (1 + .16 * noise(j * 1.7, t * 4 + l)), bend = .066 * l * Math.sin(t * Math.PI);
        for (const k of [0, 1, 2]) vertices.push(r3(from[k] + d[k] * t + (u[k] * Math.cos(a) + w[k] * Math.sin(a)) * r + (k === 1 ? bend : 0)));
        colors.push(...blend(bark, pale, t === 0 ? .9 : .3 * Math.max(0, Math.sin(a))).map(r3));
        if (i < rings) { const p = at + i * sides + j, q = at + i * sides + (j + 1) % sides; indices.push(p, p + sides, q, q, p + sides, q + sides); }
      }
      for (const [ring, way] of [[0, 1], [rings, -1]]) for (let j = 1; j < sides - 1; j++) { const o = at + ring * sides; indices.push(o, o + (way > 0 ? j : j + 1), o + (way > 0 ? j + 1 : j)); }
    }
  };
  limb([2.9, .46, 1.2], [1.1, .52, .6], .46, .37); limb([1.06, .52, .58], [-.8, .56, -.1], .37, .28); limb([-.84, .56, -.12], [-2.6, .5, -.7], .28, .2); limb([-1.1, .62, -.2], [-3.1, 1.5, 1.3], .22, .08); limb([.5, .66, .3], [-.5, 1.9, -1.7], .24, .07); limb([-2.4, .66, -.6], [-4.3, .9, -1.4], .19, .05); limb([1.7, .6, .8], [1.5, 1.9, 1.9], .2, .06);
  add({ t: 'mesh', p: [3.9, 0, -40.6], yaw: 12, vertices, colors, indices, tex: GROVE_PAINTED, solid: false, grp: G.dig, nm: 'A dead limb · wood',
    cue: { by: 'runner', zone: [0, 3, -23.4, 24, 12, 19], from: { move: [5.4, 10.4, -1], turn: -64, axis: [0, 0, 1] }, seconds: .85, ease: 'fall', burst: 9, quake: .22, dust: .8 } });
}
// Then the walls come in, and everybody hears the click: twice, for whoever hops over the first comes down on the second.
// Each is short and burns slowly: time to stand still for a moment, and then to get off it either way. (Both hatches are broken:
// it is here that he learns what lies under a hatch.)
add({ t: 'checkpoint', p: [-2.4, 0, -43.6], grp: G.dig, nm: 'Before the first click' });
for (const x of [-1, 1]) { for (const [i, s] of [48.4, 51.3].entries()) { set('grovebags', x * 3.3, s, { vr: i, yaw: 90 + x * 4, y: 0, grp: G.dig }); stop(x * 3.35, s, 1, 3.1, 1.3, 0, G.dig); }
  set('grovebags', x * 4.7, 46.9, { vr: 0, y: 0, grp: G.dig }); stop(x * 4.7, 46.9, 3, 1, 1.3, 0, G.dig); set('grovebags', x * 7.2, 46.7, { vr: 0, y: 0, yaw: x * 8, grp: G.dig }); stop(x * 7.2, 46.7, 3, 1, 1.3, 0, G.dig); }
side(PINCH_FIELD, [46.5, 53.5], 0, [48.5, 51.7].map((s, i) => ({ p: [0, 0, -s], plate: [6.2, 2.8], cover: 'hatch', lid: [0, 5.6, 2.5], show: .22, patch: i + 1 })), { fuse: 2.5, blast: 1.5, shove: 0 });
// (here he runs on over what glows, for behind it there is firm ground. Before the first field of covers another one says that there he
// turns back. This one hangs where he sees it from the checkpoint, before the hatches and after a death on them)
clue(14, 55.6, -(halfAt(55) + 1.5), G.dig); clue(16, after(1, 16.5), -(halfAt(after(1, 16.5)) + 1.4));
boxes(4.9, 57.8, WALL(2, 2), 'Before the first field');

// ---------------------------------------------------------------------------------------------------- the camps
// Camp 1. A red box stands open among wooden ones: it is for lighting and leaving. (Here and in the other camps it is two boxes
// and more from the nearest of them: who spins at a pile must not find it in his hands.)
boxes(4.4, after(1, 9.9), [[-1, 0, 2.2], [0, 0, 2.2], [1, 0, 2.2], [2.2, 0, -1], [2.2, 0, 0], [2.2, 0, 1], [0, 0, -2.7], [1, 0, -2.7]], 'Round a red one'); box('tnt', 4.4, after(1, 9.9), 'In the open: light it and go');
// Camp 2.
boxes(-5, after(2, 7.4), PYRAMID, 'At the edge of the plantation'); boxes(4.8, after(2, 0.6), ROW(2), 'Off the trailer'); box('tnt', -5, after(2, 4.7), 'Before the pile');
// Camp 3: the far side of the blast.
boxes(-5.2, after(3, 7.6), WALL(3, 2), 'Behind the blast'); box('tnt', -4.9, after(3, 19), 'A step up'); box('life', -4.9, after(3, 19), 'Over the red box: a stomp and a second jump', 5.4); boxes(-5.6, after(3, 2.8), ROW(2), 'Off to one side');
// Camp 4. Across from the hall a branch of the quarry railway disappears
// into the bank. Place the stone at its threshold. The road bends here,
// so lay out the rigid stonework from one world-space origin.
{
  const { s, yaw } = SPUR, y = r2(floorAt(s)), scale = .72;
  const angle = yaw * Math.PI / 180, sin = Math.sin(angle), cos = Math.cos(angle);
  const x = bendAt(s) + SPUR.x;
  const local = (across: number, up: number, out: number): CustomComponent['p'] =>
    [r3(x + across * cos + out * sin), r3(y + up), r3(-s - across * sin + out * cos)];
  // Return on the centre line beyond the far jamb, clear of its collision box.
  const to: CustomComponent['p'] = [0, y + .1, -after(4, 20)];
  C.push({ t: 'bonusplatform', p: local(0, 0, 0), to: besideRoad(to), grp: G.camp, nm: 'Tripwire Crossing · threshold' },
    { t: 'decor', dkind: 'grovetunnel', vr: 1, p: local(0, -.06, -.65), yaw, w: scale, scenerySolid: false, grp: G.camp, nm: 'Tripwire Crossing · mine entrance' });
  for (let i = 0; i < 3; i++) {
    C.push({ t: 'decor', dkind: 'grovetrack', p: local(0, .035, -1.67 - (i + .5) * 6 * scale),
      yaw, w: scale, scenerySolid: false, grp: G.camp, nm: 'Mine entrance · track' });
  }
  for (const side of [-1, 1]) {
    // Two solid jambs, clear of the landing and the open road.
    C.push({ t: 'wall', p: local(side * 4.35, -.25, -.7), s: [2.64, 7, .94], yaw, invisible: true, containment: true, grp: G.wall, nm: 'Mine entrance · abutment' },
      { t: 'decor', dkind: 'grovetorch', p: local(side * 3.65, 0, .15), w: .86, scenerySolid: false, grp: G.camp, nm: 'Mine entrance · torch' },
      { t: 'torch', p: local(side * 3.65, .86 * TORCH_MOUTH[0] - .06, .15), rise: 0, w: .78, fire: 'torch', grp: G.camp, nm: 'Mine entrance · fire' },
      { t: 'decor', dkind: 'grovebasalt', p: local(side * 5.35, -.34, -2.6), w: 1.17, vr: 1, yaw, scenerySolid: false, grp: G.wood, nm: 'Mine entrance · rock' });
  }
}
boxes(-3.4, after(4, 8.9), WALL(3, 2), 'The clearing, near'); boxes(3.2, after(4, 27.1), PYRAMID, 'The clearing, far'); box('wood', 3.2, after(4, 24.4), 'Before the far pile');
// Camp 5: the water's edge.
boxes(4.3, after(5, 6), [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [.5, 2, 0]], 'At the water'); boxes(-4.8, after(5, 2.1), ROW(3), 'By the nets'); box('tnt', 4.9, after(5, 3.2), 'Before the pile');

// ---------------------------------------------------------------------------------------------------- THE LOST LOAD
// Somebody meant to come back for it: a pallet of ordinary bundles under a net, one corner in the mud, over it in the trees what is left
// of the sheet that was to keep it dry. The crystal hangs over it. Standing on it lights it, and then there are six seconds to be somewhere else.
{
  const floor = floorAt(LOST.s), top = r3(floor + LOAD.top), z = r2(-LOST.s);
  set('groveload', LOST.x, LOST.s, { y: floor, yaw: -24, minefieldTrap: LOST_FIELD, grp: G.lost, nm: 'The lost load' });
  set('grovetarp', LOST.x, LOST.s, { y: floor, yaw: -24, grp: G.lost, nm: 'The sheet over it' });
  // What flies when it goes: sticks, splinters of the pallet, shreds of the net, none of them longer than his arm. (Nobody sees them
  // before.) A piece is what hangs together by its corners (setPieces.ts), so faces of one piece are tied by triangles of no size.
  const vertices: number[] = [], colors: number[] = [], indices: number[] = [], half = LOAD.half;
  const piece = (faces: readonly { corners: readonly (readonly number[])[]; ink: readonly number[] }[]): void => {
    const first = vertices.length / 3;
    for (const { corners, ink } of faces) { const o = vertices.length / 3; for (const c of corners) { vertices.push(...c.map(r3)); colors.push(...ink.map(r3)); } for (let k = 1; k < corners.length - 1; k++) indices.push(o, o + k, o + k + 1); if (o > first) indices.push(first, o, o); }
  };
  /** A bar about `at`, turned any way: `sides` 4 a splinter, 7 a stick with its two pale ends. */
  const bar = (at: readonly [number, number, number], long: number, wide: number, high: number, sides: number, ink: readonly number[], end: readonly number[]): void => {
    const turn = roll(0, 6.28), tip = roll(-1.1, 1.1), d = [Math.cos(turn) * Math.cos(tip), Math.sin(tip), Math.sin(turn) * Math.cos(tip)], u = [-Math.sin(turn), 0, Math.cos(turn)], w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    const ring = (e: number, k: number): number[][] => Array.from({ length: sides }, (_, i) => { const a = (i + .5) / sides * Math.PI * 2, x = Math.cos(a) * wide * k, y = Math.sin(a) * high * k; return [0, 1, 2].map(q => at[q] + d[q] * e * long / 2 + u[q] * x + w[q] * y); });
    const a = ring(-1, 1), b = ring(1, sides === 4 ? .35 : 1), shade = (i: number): number[] => ink.map(v => v * (.72 + .4 * Math.abs(Math.cos((i + .5) / sides * Math.PI))));
    piece([...a.map((_, i) => ({ corners: [a[i], b[i], b[(i + 1) % sides], a[(i + 1) % sides]], ink: shade(i) })), { corners: a, ink: end }, { corners: [...b].reverse(), ink: end }]);
  };
  const red = tint('#b8321c'), burnt = tint('#2c211c'), pale = tint('#d8c7a2'), wood = tint('#a98459'), net = tint('#6a6644'), spot = (): [number, number, number] => [roll(-half, half), roll(.1, LOAD.top), roll(-half, half)];
  for (let i = 0; i < 40; i++) bar(spot(), roll(.38, .5), .075, .075, 7, i % 4 ? red : burnt, pale);
  for (let i = 0; i < 18; i++) bar(spot(), roll(.45, .75), roll(.05, .09), .018, 4, i % 3 ? wood : burnt, wood);
  for (let i = 0; i < 12; i++) { const [x, y, q] = spot(), a = roll(0, 6.28), k = roll(.12, .2), c = Math.cos(a) * k, n = Math.sin(a) * k, corners = [[x - c, y, q - n], [x + n, y + .05, q - c], [x + c, y - .03, q + n], [x - n, y + .04, q + c]]; piece([{ corners, ink: net }, { corners: [...corners].reverse(), ink: net }]); }
  add({ t: 'mesh', p: [LOST.x, floor, z], yaw: -24, vertices, colors, indices, tex: GROVE_PAINTED, solid: false, edgeGrinding: false, grp: G.lost, nm: 'What is left of it', cue: { by: 'blast', hidden: true, burst: 11, quake: .7, dust: 3 } });
  // And what bears him, until then.
  const h = r3(half), t = LOAD.top, corners = [[-h, 0, h], [h, 0, h], [h, 0, -h], [-h, 0, -h], [-h, t, h], [h, t, h], [h, t, -h], [-h, t, -h]].flat();
  add({ t: 'mesh', p: [LOST.x, floor, z], yaw: -24, vertices: corners, indices: [4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7], tex: 'solid', invisible: true, solidSides: true, edgeGrinding: false, grp: G.lost, nm: 'The lost load · wood', cue: { by: 'blast', to: { move: [0, -8, 0] }, seconds: .08, gone: true } });
  add({ t: 'crystal', p: [LOST.x, top, z], grp: G.lost, nm: 'Over the lost load' });
  side(LOST_FIELD, [LOST.s - 9, LOST.s + 9], floor, [{ p: [LOST.x, top, z], plate: [r2(LOAD.half * 2 + 1.4), r2(LOAD.half * 2 + 1.4)], drawn: false, patch: 1 }, ...[[0, .4, 0], [-1.6, .3, .8], [1.5, .3, -.9]].map(([x, y, dz]) => ({ p: [r3(LOST.x + x), r3(floor + y), r3(z + dz)] as [number, number, number], deep: true as const, patch: 1 }))],
    { p: [LOST.x, floor, z], s: [26, 42], fuse: 6, ripple: .12, blast: 4.4, shove: 2.6 });
}

// ---------------------------------------------------------------------------------------------------- camp 6 to the end
boxes(-4.9, after(6, 26.7), ROW(3), 'In sight of the load'); boxes(-5.4, after(6, 7.9), WALL(3, 2), 'Where the rafts end'); box('tnt', -4.9, after(6, 24), 'One of its kind'); boxes(3.6, after(6, 36.9), ROW(2), 'Before the run');
// Camp 7: the first houses.
boxes(-4.7, after(7, 5.1), PYRAMID, 'Where the houses begin'); boxes(4.6, after(7, 5.3), WALL(2, 2), 'By the first house'); box('tnt', 4.7, after(7, 19.4), 'Where the street begins'); boxes(4.7, after(7, 22.2), ROW(2), 'And what it opens');
// The bridge: the mountain is in view, and nothing up here bites.
add({ t: 'checkpoint', p: [-2.3, SUMMIT_FLOOR, -(SUMMIT + 20)], grp: G.end, nm: 'On the bridge' });
boxes(4.4, SUMMIT + 6.4, PYRAMID, 'On the bridge, near'); boxes(-5.4, SUMMIT + 19.6, WALL(2, 2), 'On the bridge, far');
// Boxes in lanes on the way down.
for (const [s, x] of [[DESCENT + 14, -2.4], [DESCENT + 32, 2.4], [DESCENT + 42, -2.8], [DESCENT + 80, 2.8], [DESCENT + 52, -2.4], [DESCENT + 70, 2.4], [DESCENT + 88, -2.6]]) boxes(x, s, ROW(2), 'On the way down');
for (let s = DESCENT + 14; s < FOOT + 4; s += 11) shine(0, 6.2, s, 5, '#ffbd84', 13);

// ---------------------------------------------------------------------------------------------------- THE SECOND HALF
secondHalf({ add, set, stop, fire, fruit, boxes, box, shine, clue, side, groups: G });
campPaths({ add, set, fruit, shine, groups: G });
storm(add, G.storm);
add({ t: 'clock', p: [3.1, 1.4, -6], grp: G.dig, nm: 'Time trial' });

const scenery = { add, set, stop, fire, roll, components: C, groups: G };
dress(scenery); dressSecond(scenery);
buildCrossings({ add, set, fruit, shine });
set('grovesky', 0, SUMMIT, { y: SUMMIT_FLOOR + 14, pts: [[SUMMIT - 15, FOOT + 4], [FIELDS[18].from + 14, MOUTH]], nm: 'Night over the mountains' });

// The checkpoints in the order he comes to them, however they were set down: it is the order they are skipped through in.
{
  const at = C.flatMap((c, i) => c.t === 'checkpoint' ? [i] : []), sorted = at.map(i => C[i]).sort((a, b) => b.p[2] - a.p[2]);
  at.forEach((i, k) => { C[i] = sorted[k]; });
}

export const JUNGLE_MINEFIELD_LEVEL: CustomLevelData = {
  v: 1, name: 'Nightmare Grove', crateLayoutRevision: 1, spawn: [0, .15, 0], killY: -30, startWarpPad: false,
  // The uninterrupted run in tools/nightmare-grove-ride.mjs takes about
  // 425 seconds, clearing the patrols and grinding the bamboo.
  medalTimes: { gold: 440, silver: 540, bronze: 690 },
  // The dome painting is not used: the night over the mountains is drawn by the grove (dkind 'grovesky').
  sky: 'night', keepPlayFog: true, landingMark: 'pool',
  minefields: [...FIELDS.map((f: GroveField) => f.data), ...extra.map(f => ({ ...f, p: besideRoad(f.p), charges: f.charges?.map(c => ({ ...c, p: besideRoad(c.p) })) }))],
  // The lens of the first No-Man's Grove: low, close behind him, and the leaves in the picture.
  cameraRig: { camDist: 8, camHeight: 4, camPitch: 16, camFov: 60, holdJumpHeight: true }, cameraAirLift: .35,
  // Hardly any light but that of the lamps. The air is black and ends the view at sixty metres.
  atmosphere: { backdrop: 'fog', fogEnabled: true, fogNear: 9, fogFar: 58, fogColor: '#060a0a', drawDistance: 1400,
    ambientSky: '#7d968e', ambientGround: '#3c352a', ambientIntensity: .22, sunColor: '#7a958e', sunIntensity: .05, sunDirection: [-.3, .9, .3], fillColor: '#6d8482', fillIntensity: .06, shadowStrength: 0,
    fallbackStars: false, fallbackRidges: false, fallbackSunColor: null },
  // Black all the way. At the bridge and again at the ravine the air opens, and he sees as far as the mountain. (A stroke of lightning lights
  // that air as well: `flashColor`.)
  light: [
    { at: [0, 0, 20], flashColor: FLASH_AIR, rider: .17, far: 80 },
    { at: [0, 0, -(FIELDS[7].hall - 12)], flashColor: FLASH_AIR, rider: .17, far: 80 },
    { at: [0, 0, -(FIELDS[7].hall)], flashColor: FLASH_AIR, rider: .17, far: 86, fogFar: 72, fogColor: '#06090b', ambientSky: '#7f94a0' },
    { at: [0, 0, -(SUMMIT - 30)], flashColor: FLASH_AIR, rider: .17, far: 86, fogFar: 72, fogColor: '#06090b', ambientSky: '#7f94a0' },
    { at: [0, 0, -(SUMMIT - 26)], flashColor: FLASH_AIR, rider: .17, far: 90, fogFar: 72, fogColor: '#06090b', ambientSky: '#7f94a0' },
    // (and what that air has swallowed is not drawn: from up here all the rest of the course would be. The mountains are there at any distance)
    { at: [0, 0, -(SUMMIT + 2)], flashColor: FLASH_AIR, rider: .17, far: 240, fogNear: 24, fogFar: 230, fogColor: '#050708', ambientSky: '#7f94a0' },
    { at: [0, 0, -(FOOT - 24)], flashColor: FLASH_AIR, rider: .19, far: 210, fogNear: 24, fogFar: 200, fogColor: '#050708', ambientSky: '#7f94a0' },
    { at: [0, 0, -(FOOT + 6)], flashColor: FLASH_AIR, rider: .17, far: 80 },
    { at: [0, 0, -FIELDS[14].top], flashColor: FLASH_AIR, rider: .17, far: 80 },
    // (over the long line one sees as far as the giant that comes down at the end of it)
    { at: [0, 0, -FIELDS[15].hall], flashColor: FLASH_AIR, rider: .17, far: 110, fogNear: 14, fogFar: 92, fogColor: '#06090b' },
    { at: [0, 0, -FIELDS[15].top], flashColor: FLASH_AIR, rider: .17, far: 110, fogNear: 14, fogFar: 92, fogColor: '#06090b' },
    { at: [0, 0, -FIELDS[16].hall], flashColor: FLASH_AIR, rider: .2, far: 80 },
    { at: [0, 0, -FIELDS[16].top], flashColor: FLASH_AIR, rider: .2, far: 80 },
    { at: [0, 0, -(FIELDS[17].from - DOORS.runUp)], flashColor: FLASH_AIR, rider: .17, far: 120, fogNear: 16, fogFar: 100, fogColor: '#06090b' },
    { at: [0, 0, -FIELDS[18].from], flashColor: FLASH_AIR, rider: .17, far: 120, fogNear: 16, fogFar: 100, fogColor: '#06090b' },
    { at: [0, 0, -(FIELDS[18].from + 26)], flashColor: FLASH_AIR, rider: .17, far: 240, fogNear: 24, fogFar: 230, fogColor: '#050708', ambientSky: '#7f94a0' },
    { at: [0, 0, -(MOUTH - 4)], flashColor: FLASH_AIR, rider: .19, far: 240, fogNear: 24, fogFar: 230, fogColor: '#050708', ambientSky: '#7f94a0' },
    { at: [0, 0, -(MOUTH + 8)], flashColor: FLASH_AIR, rider: .3, far: 80 },
  ],
  components: C,
  groups: [{ id: G.earth, nm: 'The ground', editorOnly: true }, { id: G.wall, nm: 'Bounds', editorOnly: true }, { id: G.camera, nm: 'Camera', editorOnly: true }, { id: G.wood, nm: 'Jungle, road and houses', editorOnly: true },
    { id: G.camp, nm: 'Camps', editorOnly: true }, { id: G.box, nm: 'Boxes', editorOnly: true }, { id: G.dig, nm: 'The dig', editorOnly: true }, { id: G.lost, nm: 'The lost load', editorOnly: true }, { id: G.end, nm: 'The way out', editorOnly: true }, { id: G.light, nm: 'Light without a lamp', editorOnly: true }, { id: G.storm, nm: 'The storm', editorOnly: true },
    ...PATHS.map(p => ({ id: 200 + p.after, nm: p.name, editorOnly: true })),
    ...FIELDS.map(f => ({ id: 100 + f.id, nm: `${f.id}. ${f.name}`, editorOnly: true }))],
};

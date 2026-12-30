import type { CustomComponent, CustomLevelData } from '../level';
import type { MinefieldData } from '../minefields';
import { BIG_ONE, NIGHTMARE_COLLIDERS, NIGHTMARE_FIRES } from '../nightmareGrove/landmarks';
import { BOARD_FACE, BRAZIER_MOUTH } from '../nightmareGrove/works';
import { NOTICE } from '../nightmareGrove/prints';
import { GROVE_EARTH, UNDERFOOT } from '../nightmareGrove/ground';
import { BANK, BANK_RISE, BELT_FROM, BELT_TNT, CHECK_BEFORE, CORD_CRATES, CORD_LINK, FIELDS, LANE, LOG, SHEET, STRIP, SUMMIT, SUMMIT_FLOOR, type GroveField } from './nightmare-grove/fields';

// NIGHTMARE GROVE. A haunted wood that a demolition crew mined and never came back to. Their printed safety sheets are
// still pegged out at every field: the way across is on the sheet, and the sheet tells the truth.
//
// Read docs/jungle-minefield/README.md for the rules of the ground. What is buried where, and what is printed about it,
// is one table (nightmare-grove/fields.ts); this file lays the wood, the camps and the light round it. s is metres down
// the course from where he starts, x metres to his right; the course runs toward -Z.

const C: CustomComponent[] = [];
const add = (c: CustomComponent): number => C.push(c);
const r2 = (v: number): number => Math.round(v * 100) / 100, r3 = (v: number): number => Math.round(v * 1000) / 1000;
/** Group ids, for the editor's outliner. */
const G = { earth: 1, wall: 2, camera: 3, wood: 4, camp: 5, box: 6, dig: 7, big: 8, end: 9 } as const;

// ---------------------------------------------------------------------------------------------------- dice and noise
let dice = 20261229;
const roll = (a = 0, b = 1): number => { dice = Math.imul(dice ^ dice >>> 15, 2246822519) + 0x9e3779b9 | 0; return a + (b - a) * ((dice ^ dice >>> 13) >>> 0) / 4294967296; };
const hash = (x: number, y: number): number => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
function noise(x: number, y: number): number {
  const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), mix = (p: number, q: number, k: number): number => p + (q - p) * k;
  return mix(mix(hash(a, b), hash(a + 1, b), s), mix(hash(a, b + 1), hash(a + 1, b + 1), s), t) * 2 - 1;
}
const smooth = (t: number): number => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
type Tint = readonly [number, number, number];
const tint = (hex: string): Tint => [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }) as unknown as Tint;
const blend = (a: Tint, b: Tint, k: number): Tint => { const t = Math.max(0, Math.min(1, k)); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };

// ---------------------------------------------------------------------------------------------------- the lie of the land
export const DESCENT = SUMMIT + 26, FOOT = DESCENT + 104, NIGHTMARE = FOOT + 36, GATE = NIGHTMARE - 3.4, LAND_END = NIGHTMARE + 34;
const LAND_START = -34;
/** A place in the camp behind field `id`: metres from the top of its bank. */
const after = (id: number, d: number): number => r2(FIELDS[id - 1].top + d);
/** The floor he runs on. */
export function floorAt(s: number): number {
  for (const f of FIELDS) {
    if (s < f.to + STRIP) return f.floor;
    if (s < f.top) return f.floor + BANK_RISE * (s - f.to - STRIP) / BANK;
  }
  // From the last camp it goes down in three long slopes with a landing between them, all the way he has climbed.
  const t = (s - DESCENT) / (FOOT - DESCENT);
  if (t <= 0) return SUMMIT_FLOOR;
  if (t >= 1) return 0;
  const legs = [[0, .28], [.36, .64], [.72, 1]]; let down = 0;
  for (const [a, b] of legs) down += smooth((t - a) / (b - a)) * .35 + Math.max(0, Math.min(1, (t - a) / (b - a))) * .65;
  return SUMMIT_FLOOR * (1 - down / 3);
}
/** Half the width of the floor. The fields are halls of one width from the sheet to the top of the bank; between them the
 * camps open out, each by so much. */
const HALL = LANE / 2 + .35, WIDE = [8.4, 8.4, 8, 8, 10.5, 8, 9.4, 8, 0, 0];
const CAMPS: readonly (readonly [number, number, number])[] = [[-24, 50, 8.4], [51, 62, 8],
  ...FIELDS.slice(1).flatMap((f, i) => WIDE[i + 1] ? [[FIELDS[i].top + .1, f.sheet - 1.6, WIDE[i + 1]] as const] : []), [SUMMIT + .1, DESCENT + 5, 9.5], [DESCENT + 4, FOOT + 3, 5.7], [FOOT - 3, NIGHTMARE + 20, 13]];
const remembered = <T>(work: (s: number) => T): (s: number) => T => { const known = new Map<number, T>(); return s => { let v = known.get(s); if (v === undefined) known.set(s, v = work(s)); return v; }; };
export const halfAt = remembered(s => {
  let half = HALL;
  for (const [a, b, wide] of CAMPS) if (s > a && s < b) half = Math.max(half, HALL + (wide - HALL) * smooth((s - a) / 6) * smooth((b - s) / 6));
  return half;
});
/** THE BIG ONE lies in a clearing of its own, to the right of the sixth camp. */
export const BIG = { x: 19.4, s: after(6, 22.5), yaw: -25, reach: 29.5 } as const;
/** How far the floor goes to either side (x < 0: to his left). */
export function edgeAt(x: number, s: number): number {
  const half = halfAt(s);
  return x > 0 && s > BIG.s - 24 && s < BIG.s + 18 ? half + (BIG.reach - half) * smooth((s - BIG.s + 22.4) / 7) * smooth((BIG.s + 17 - s) / 7) : half;
}
const bankAt = remembered(s => ({ floor: floorAt(s), high: [0, 40].map(side => 2.7 + .9 * noise(s * .045 + side, 3) + .5 * noise(s * .13 + side, 9)) }));
/** The land out to where the wood closes: a bank at the edge of the floor, then rising ground. */
export function landAt(x: number, s: number): number {
  const out = Math.abs(x) - edgeAt(x, s), { floor, high } = bankAt(s);
  if (out <= 0) return floor;
  // (beside the long way down the banks sink too, so that he sees out over the wood)
  const open = s > DESCENT && s < FOOT ? .55 : 1;
  return floor + high[x < 0 ? 0 : 1] * open * smooth(out / 2.6) + (out > 2 ? .13 * (out - 2) + .9 * noise(x * .12, s * .12) * smooth((out - 2) / 4) : 0);
}
/** How the ground lies at a place, for what is set into it: degrees about X and about Z. */
const lieOf = (x: number, s: number): [number, number] => { const e = .5; return [Math.round(Math.atan((landAt(x, s + e) - landAt(x, s - e)) / (2 * e)) * 180 / Math.PI), Math.round(Math.atan((landAt(x + e, s) - landAt(x - e, s)) / (2 * e)) * 180 / Math.PI)]; };

/** Whether this field's own ground is dug from kerb to kerb (elsewhere each bed or heap shows for itself). */
const DUG = new Set(['map', 'logs', 'run', 'dash', 'light', 'cord']);
/** 0 in a field, 1 in a camp, and a pace and a half from the one to the other. */
const campAt = remembered(s => { let camp = 1; for (const f of FIELDS) camp = Math.min(camp, s < f.sheet - .6 ? smooth((f.sheet - .6 - s) / 1.5) : s > f.top ? smooth((s - f.top) / 1.5) : 0); return camp; });
/** What lies on the ground at a place, for the shader that paints it (ground.ts): how much turf, and what is under it. */
function groundAt(x: number, s: number): [number, number] {
  const half = edgeAt(x, s), a = Math.abs(x), n = noise(x * .55, s * .55), m = noise(x * .16 + 7, s * .16), much = (v: number): number => Math.max(0, Math.min(1, .5 + v));
  // A bank is bare at its foot, all along; turf over that, and further off the dark floor of the wood.
  if (a > half + .02) return [much(((a - half) / 2.6 - .5 + .14 * n) * 1.7), UNDERFOOT.soil + smooth((a - half - 6) / 12)];
  const field = FIELDS.find(f => s >= f.sheet - .6 && s <= f.top);
  if (field && DUG.has(field.glyph) && s > field.from + (field.glyph === 'light' || field.glyph === 'cord' ? BELT_FROM - 1.4 : 0) - .001 && s < field.to + .001) return [0, UNDERFOOT.dug];
  // In camp the trodden way is pale and moss comes in from the sides, in tufts. A second way leads off to the Big One, round
  // to where one can get up on it.
  const way = 3 + 1.1 * m + .5 * n, spur = x > 0 && x < BIG.x + 5 ? Math.abs(s - BIG.s + 11.6 - 1.6 * Math.sin(x * .2)) - 1.7 - .6 * n : 9;
  return [much(Math.min(a - way, spur) / 1.8) * campAt(s), UNDERFOOT.path];
}

(function land(): void {
  // Rows are a metre and a bit apart, and double where the colour or the slope of the ground turns on a line.
  const rows: number[] = []; for (let s = LAND_START; s <= LAND_END; s += 1.25) rows.push(s);
  for (const f of FIELDS) for (const edge of [f.from, f.to, f.to + STRIP, f.top, f.sheet, ...(f.glyph === 'light' || f.glyph === 'cord' ? [f.from + BELT_FROM - 1.4] : [])]) rows.push(edge - .02, edge + .02);
  rows.sort((p, q) => p - q);
  const s = rows.filter((v, i) => i === 0 || v - rows[i - 1] > .015);
  const inner = LANE / 2, outward = (edge: number): number[] => [.9, 1.8, 2.6, 3.4, 4.2, inner - .02, inner + .02, ...[.25, .5, .75].map(k => inner + .02 + (edge - inner - .02) * k), ...[0, .7, 1.6, 2.8, 5, 9, 15, 24].map(v => edge + v)];
  const across = (s: number): number[] => [...outward(edgeAt(-1, s)).map(v => -v).reverse(), 0, ...outward(edgeAt(1, s))];
  const columns = across(0).length, most = Math.floor(4096 / (2 * (columns - 1))) + 1;
  for (let from = 0; from < s.length - 1; from += most - 1) {
    const part = s.slice(from, from + most), vertices: number[] = [], normals: number[] = [], uvs: number[] = [], indices: number[] = [], origin = part[0];
    part.forEach((at, i) => across(at).forEach((x, j) => {
      const y = landAt(x, at), e = .3, dx = landAt(x + e, at) - landAt(x - e, at), ds = landAt(x, at + e) - landAt(x, at - e), l = Math.hypot(dx, 2 * e, ds);
      vertices.push(r2(x), r2(y), r2(origin - at)); normals.push(r2(-dx / l), r2(2 * e / l), r2(ds / l));
      uvs.push(...groundAt(x, at).map(r2));
      if (i && j) { const k = i * columns + j; indices.push(k - columns - 1, k - columns, k - 1, k - columns, k, k - 1); }
    }));
    add({ t: 'mesh', p: [0, 0, r3(-origin)], vertices, normals, uvs, indices, tex: GROVE_EARTH, edgeGrinding: false, castShadow: false, grp: G.earth, nm: 'Grove earth · soil' });
  }
})();

// What keeps him on it: a wall nobody sees at the foot of either bank, and one behind him.
for (const side of [-1, 1]) {
  const pts: [number, number][] = []; for (let s = LAND_START; s <= LAND_END; s += 2) pts.push([r2(side * (edgeAt(side, s) + .25)), r2(-s)]);
  for (let i = 0; i < pts.length - 1; i += 60) { const run = pts.slice(i, i + 61); add({ t: 'coastwall', p: [0, -4, 0], pts: run, w: .5, rise: 60, grp: G.wall, nm: `Foot of the ${side < 0 ? 'left' : 'right'} bank` }); }
}
add({ t: 'wall', p: [0, -4, 16], s: [34, 40, 1], invisible: true, containment: true, grp: G.wall, nm: 'Behind the first camp' });
add({ t: 'wall', p: [0, -4, r2(-(NIGHTMARE + 12))], s: [40, 40, 1], invisible: true, containment: true, grp: G.wall, nm: 'Behind the great tree' });

// ---------------------------------------------------------------------------------------------------- the camera
for (let s = -20; s <= LAND_END; s += 20) add({ t: 'camnode', p: [0, r2(floorAt(s)), -s], radius: 6, grp: G.camera, nm: 'Down the course' });
const FEATHER = 10;
/** A lifted view over a stretch: whole from `from` to `to`, let in and out over FEATHER metres outside of it. */
function shot(from: number, to: number, [back, up, pitch]: readonly [number, number, number], nm: string): void {
  const rise = back * Math.tan(pitch * Math.PI / 180), low = floorAt(from), a = from - FEATHER, b = to + FEATHER, z = r2(-(a + b) / 2), y = r2((low + floorAt(to)) / 2 + 12);
  add({ t: 'camnode', cameraView: true, cameraPresentationOnly: true, cameraFollowCourse: true, cameraKeepDistance: true, p: [0, y, z], s: [70, 120, r2(b - a)], yaw: 0, radius: FEATHER,
    cameraPosition: [0, r2(y + rise), r2(z + back)], cameraTarget: [0, y, z], cameraFollowDistance: r3(Math.hypot(back, rise)), cameraFollowTargetHeight: r3(up - rise), cameraFov: 60, grp: G.camera, nm });
}
const OVER = [12, 15, 42] as const, CHASE = [14, 14, 38] as const;
export const VIEWS: { from: number; to: number }[] = [];
for (const f of FIELDS) {
  if (f.glyph === 'cord' || f.glyph === 'dash') continue; // (one long view holds the whole of the last field)
  const to = f.glyph === 'signs' ? FIELDS[FIELDS.length - 1].top : f.top;
  VIEWS.push({ from: f.sheet - 7, to });
  shot(f.sheet - 7, to, f.glyph === 'run' ? CHASE : OVER, `${f.name} · seen from above`);
}
// From the last camp on he sees where he is going: over the wood to the great tree, and at the end up into its face.
shot(DESCENT - 5, FOOT - 9, [13, 8.4, 15], 'The way down · over the wood');
shot(FOOT + 12, NIGHTMARE, [11, 3.6, 5], 'Before the great tree · looking up');

// ---------------------------------------------------------------------------------------------------- setting things down
type Extra = Partial<CustomComponent>;
/** A piece of the grove's own scenery: never a body, unless a wall is set for it. */
function set(dkind: string, x: number, s: number, { y, ...more }: Extra & { y?: number } = {}): void {
  add({ t: 'decor', dkind: dkind as CustomComponent['dkind'], p: [r2(x), r2(y ?? landAt(x, s)), r2(-s)], scenerySolid: false, grp: G.wood, ...more });
}
/** A stretch of the wood has `few` of the `of` shapes of a thing, not all: each place looks like itself, and there is less to draw. */
const shape = (kind: string, s: number, of: number, few: number): number => (Math.floor(hash(Math.floor(-s / 48), kind.length * 7 + kind.charCodeAt(5)) * of) + Math.floor(roll(0, few))) % of;
const fruit = (x: number, s: number, up = 1): number => add({ t: 'wumpa', p: [r2(x), r2(floorAt(s) + up), r2(-s)], grp: G.box, nm: 'Along the way' });
/** Something that stops him: an upright box nobody sees. */
const stop = (x: number, s: number, w: number, d: number, h = 3, yaw = 0, grp: number = G.camp): number => add({ t: 'wall', p: [r2(x), r2(floorAt(s) - .3), r2(-s)], s: [w, h, d], yaw, invisible: true, containment: true, grp, nm: 'What it stops him with' });
/** A living flame, with the stand it burns on. */
function fire(kind: 'brazier' | 'bowl' | 'pole' | 'camp', x: number, s: number, w = 1): void {
  const vr = { brazier: 0, bowl: 1, pole: 2, camp: 0 }[kind], mouth = kind === 'camp' ? .22 : BRAZIER_MOUTH[vr], y = r2(floorAt(s));
  set(kind === 'camp' ? 'grovecampfire' : 'grovebrazier', x, s, { y, vr, yaw: Math.round(roll(0, 360)), grp: G.camp });
  add({ t: 'torch', p: [r2(x), r2(y + mouth - .06), r2(-s)], rise: 0, w: kind === 'camp' ? 1.15 * w : w, fire: kind === 'camp' ? 'bonfire' : 'torch', grp: G.camp, nm: kind === 'camp' ? 'Camp fire' : 'Fire' });
  stop(x, s, kind === 'camp' ? 1.9 : .8, kind === 'camp' ? 1.9 : .8, kind === 'pole' ? 12 : 1.1); // (nobody lands on a pole)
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

/** A sheet standing up on the crew's own stand, turned a little toward the way. */
function board(sheet: number, x: number, s: number, vr: number, yaw: number, grp: number, nm: string): void {
  const turn = yaw * Math.PI / 180, [, up, out] = BOARD_FACE.centre, foot = landAt(x, s) - .1;
  set('groveboard', x, s, { vr, yaw, y: r2(foot), grp }); stop(x, s, 4.6, .8, 3, yaw, grp);
  add({ t: 'decor', dkind: 'groveprint', vr: sheet, p: [r3(x + Math.sin(turn) * (out + .03)), r3(foot + up + .01), r3(-s + Math.cos(turn) * (out + .03))], s: [4.3, 1, 2.85], amp: 90 - BOARD_FACE.tilt, yaw, scenerySolid: false, grp, nm });
}

// ---------------------------------------------------------------------------------------------------- every field alike
FIELDS.forEach((f, i) => {
  const mid = -(f.sheet + SHEET / 2), island = f.glyph === 'cord' || f.glyph === 'dash';
  // The sheet at his feet, and the same one on the bank ahead.
  add({ t: 'decor', dkind: 'groveprint', vr: i, p: [0, r2(f.floor + .035), r2(mid)], s: [LANE - .3, 1, SHEET - .5], scenerySolid: false, grp: 100 + f.id, nm: `${f.name} · printed sheet` });
  const slope = Math.atan2(BANK_RISE, BANK), long = Math.hypot(BANK, BANK_RISE);
  add({ t: 'decor', dkind: 'groveprint', vr: i, p: [0, r3(f.floor + BANK_RISE / 2 + .045 * Math.cos(slope)), r3(-(f.to + STRIP + BANK / 2) + .045 * Math.sin(slope))],
    s: [LANE - .3, 1, r2(long - .15)], amp: r2(slope * 180 / Math.PI), scenerySolid: false, grp: 100 + f.id, nm: `${f.name} · the sheet again, on the bank` });
  // On the way to it, the crew's notice board: the same sheet standing up, where the lens is still low.
  if (!island) { const side = f.id === 4 ? 1 : -1; board(i, side * Math.min(6.6, halfAt(f.sheet - 10) + .4), f.sheet - 10, f.id % 2, -side * 24, 100 + f.id, `${f.name} · on the board`); }
  const cp = f.sheet - (island ? 2.4 : CHECK_BEFORE);
  add({ t: 'checkpoint', p: [island ? -2.6 : -2.3, r2(floorAt(cp)), r2(-cp)], grp: 100 + f.id, nm: `Before ${f.name}` });
  // Fires at the lip, one to either side, and a pole at each end of the bank.
  for (const side of [-1, 1]) { fire('brazier', side * (LANE / 2 + .1), f.sheet - .4, .95); fire('pole', side * (LANE / 2 + .1), f.to + STRIP + .5, .8); }
  // Pale stones along the kerb, and the crew's fence behind them.
  for (const side of [-1, 1]) {
    for (let s = f.sheet + .5; s < f.to + .6; s += .95) set('grovestone', side * (LANE / 2 + .12 + roll(-.06, .06)), s + roll(-.15, .15), { vr: Math.floor(roll(0, 6)), yaw: Math.round(roll(0, 360)), w: r2(roll(.85, 1.15)), y: r2(f.floor - .02), grp: 100 + f.id });
    for (let s = f.from + 2.4; s < f.to - 1; s += 4.1) set('grovefence', side * (LANE / 2 + 1), s, { vr: roll() < .22 ? 2 : Math.floor(roll(0, 2)), yaw: 90 + Math.round(roll(-7, 7)), y: r2(landAt(side * (LANE / 2 + 1), s) - .05), grp: 100 + f.id });
  }
});

// Three camps are long, or have something in them to gamble on: there he is safe as soon as he is over the bank.
for (const f of [FIELDS[3], FIELDS[5], FIELDS[6]]) add({ t: 'checkpoint', p: [2.4, r2(floorAt(f.top + 3)), r2(-(f.top + 3))], grp: 100 + f.id, nm: `After ${f.name}` });

// ---- 5's landmarks stand where the sheet has them: low, so that they hide nothing.
const MARK = { stump: ['grovestump', 0, .9], stone: ['groverock', 3, .85], snag: ['grovesnag', 0, .5], lamp: ['grovelamp', 0, 1.05] } as const;
for (const f of FIELDS) for (const mark of f.plan.marks ?? []) {
  const [kind, vr, w] = MARK[mark.kind];
  set(kind, mark.x, f.from + mark.v, { vr, w, yaw: Math.round(roll(-30, 30)), y: f.floor, grp: 100 + f.id });
}
// (and the crew has pegged the ground out in squares with white cord, as many as are drawn on the sheet: they can be counted)
/** Flat bands on the ground: [x, s] to [x, s], and how wide. */
function bands(lines: readonly (readonly [number, number, number, number, number])[], floor: number, color: string, nm: string, grp: number): void {
  const vertices: number[] = [], indices: number[] = [], colors: number[] = [], c = tint(color), [ox, , os] = [0, 0, lines[0][1]];
  for (const [x0, s0, x1, s1, wide] of lines) {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, s1 - s0) / 1.4)), l = Math.hypot(x1 - x0, s1 - s0), nx = (s1 - s0) / l * wide / 2, ns = -(x1 - x0) / l * wide / 2, at = vertices.length / 3;
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n, s = s0 + (s1 - s0) * i / n, sag = i % n ? .035 * noise(x * 3, s * 3) : 0;
      for (const k of [-1, 1]) { vertices.push(r3(x + nx * k + sag - ox), .03, r3(os - s - ns * k - sag)); colors.push(...c.map(v => r3(v * (.86 + .14 * noise(x, s))))); }
      if (i < n) { const a = at + i * 2; indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
  }
  add({ t: 'mesh', p: [ox, floor, r3(-os)], vertices, colors, indices, tex: 'solid', solid: false, doubleSided: true, castShadow: false, grp, nm });
}
{
  const f = FIELDS[4], wide = LANE / 2, long = f.to - f.from, down = Math.round(long / 2);
  bands([...Array.from({ length: 6 }, (_, i) => [-wide + i * LANE / 5, f.from, -wide + i * LANE / 5, f.to, .075] as const), ...Array.from({ length: down + 1 }, (_, i) => [-wide, f.from + i * 2, wide, f.from + i * 2, .11] as const)], f.floor, '#d9cfb6', 'White cord · cloth', 100 + f.id);
  // (and a ring of it round each landmark: they are the only things here that tie the ground to the sheet)
  for (const { x, v } of f.plan.marks ?? []) bands(Array.from({ length: 14 }, (_, i) => { const at = (k: number): [number, number] => [x + 1.12 * Math.cos(k / 14 * Math.PI * 2), f.from + v + 1.12 * Math.sin(k / 14 * Math.PI * 2)]; return [...at(i), ...at(i + 1.04), .15] as const; }), f.floor + .006, '#f1e9d2', 'White cord · cloth', 100 + f.id);
}
// ---- 3 and 8b: the red boxes, and what to stand behind while it goes.
const light = FIELDS[2], cord = FIELDS[8];
add({ t: 'crate', kind: 'tnt', p: [0, light.floor, r3(-(light.from + BELT_TNT))], grp: 100 + light.id, nm: 'The box that opens the way' });
for (const { x, v } of CORD_CRATES) add({ t: 'crate', kind: 'tnt', p: [x, cord.floor, r3(-(cord.from + v))], grp: 100 + cord.id, nm: 'A box with a cord' });
// (each has its cord, and every one of them goes into the ground)
bands(CORD_CRATES.flatMap(({ x, v }) => [[x, cord.from + v + .5, x + .25, cord.from + v + 1.4, .13], [x + .25, cord.from + v + 1.4, x - .1, cord.from + BELT_FROM - .9, .13]] as const), cord.floor, '#e8dfc6', 'White cord · cloth', 100 + cord.id);
for (const side of [-1, 1]) { const s = light.sheet - 2.6, x = side * 3.5; set('grovebags', x, s, { vr: 0, yaw: side * 6, y: floorAt(s), grp: 100 + light.id }); stop(x, s, 3, .9, 1.2, side * 6, 100 + light.id); }

// (the boxes the first cord runs to stand in the far corner, clear of the sheet on the bank, and out of reach of the belt)
boxes(4.6, cord.from + CORD_LINK.boxes.v - .5, [[0, 0, 0], [0, 1, 0]], 'At the end of a cord');

// ---- 6: three great trunks, flat enough on top to run along. The mesh is what is seen and what is stood on.
function trunk(x: number, from: number, to: number, floor: number, half: number, high: number, ramps: readonly [boolean, boolean], nm: string, grp: number): void {
  const profile: [number, number][] = [[-1.12, -.1 / high], [-1.12, .34], [-1.0, .68], [-.8, .9], [-.5, 1], [0, 1.03], [.5, 1], [.8, .9], [1.0, .68], [1.12, .34], [1.12, -.1 / high]];
  const n = Math.max(6, Math.round((to - from) / .9)), wide = profile.length, vertices: number[] = [], colors: number[] = [], indices: number[] = [];
  const bark = tint('#5a4031'), crack = tint('#2c1f1a'), ridge = tint('#7d5d47'), worn = tint('#b98a55'), pale = tint('#d8ab72'), moss = tint('#5f7f3c'), heart = tint('#e0b67e'), ring = tint('#9c6b42');
  const at = (j: number, s: number, sink: number, k = 1): number[] => { const fat = 1 + .06 * noise(s * .5, x), [px, py] = profile[j]; return [px * half * fat * k, Math.max(-.1, (py * k + (1 - k) * .42) * high - (py > 0 ? sink : 0)), -(s - from)]; };
  for (let i = 0; i <= n; i++) {
    // (where he has to get up onto it or down from it without a jump the end runs into the ground)
    const s = from + (to - from) * i / n, near = ramps[0] ? i : 9, far = ramps[1] ? n - i : 9, end = Math.min(near, far), sink = end === 0 ? high * .84 : end === 1 ? high * .3 : end === 2 ? high * .04 : 0;
    for (let j = 0; j < wide; j++) {
      const grain = noise(j * 2.3 + x, s * 1.3), way = j > 3 && j < 7;
      vertices.push(...at(j, s, sink).map(r3));
      const side = blend(blend(i % 2 ? bark : ridge, crack, .55 * Math.max(0, noise(j * 5.1, s * .8)) + (j % 2 ? .3 : 0)), moss, .9 * smooth(1.5 * noise(s * .3 + 5, j * .8 + x) - .1)), top = blend(blend(worn, pale, .5 + .7 * grain), bark, j === 5 ? 0 : .28);
      colors.push(...(way ? top : side).map(v => r3(v * (1 + .1 * grain) * (j === 0 || j === wide - 1 ? .5 : 1))));
      if (i && j) { const k = i * wide + j; indices.push(k - wide - 1, k - wide, k - 1, k - wide, k, k - 1); }
    }
  }
  // A sawn end: the rings one inside the other.
  for (const [end, way] of [[0, 1], [n, -1]] as const) if (!ramps[end ? 1 : 0]) {
    const s = end ? to : from, first = vertices.length / 3, sizes = [1, .86, .84, .6, .58, .34, .32, .04];
    sizes.forEach((k, r) => { for (let j = 0; j < wide; j++) { const q = at(j, s, 0, k); vertices.push(r3(q[0]), r3(q[1]), r3(q[2] + way * .012 * r)); colors.push(...(r === 0 ? bark : r % 4 < 2 ? heart : r % 4 === 2 ? ring : blend(heart, ring, .4)).map(r3)); if (r && j) { const c = first + r * wide + j, o = c - wide; indices.push(...(way > 0 ? [o - 1, c - 1, o, o, c - 1, c] : [o - 1, o, c - 1, o, c, c - 1])); } } });
  }
  add({ t: 'mesh', p: [r2(x), floor, r2(-from)], vertices, colors, indices, tex: 'solid', edgeGrinding: false, grp, nm });
}
const logs = FIELDS[5];
for (const [i, log] of (logs.plan.logs ?? []).entries()) trunk(log.x, logs.from + log.from, logs.from + log.to, logs.floor, LOG.half, LOG.high, [i === 0, i === 2], 'Fallen trunk, trodden flat · wood', 100 + logs.id);
// (long cracks in the trodden wood, sharp enough to be seen from up there)
{
  const cracks: [number, number, number, number, number][] = [];
  for (const [i, log] of (logs.plan.logs ?? []).entries()) for (const off of [-.44, -.2, .06, .3, .5]) for (let s = logs.from + log.from + (i ? .5 : 2.4) + roll(0, 1.6); s < logs.from + log.to - (i === 2 ? 3.4 : 1.6);) { const long = Math.min(roll(1.4, 4.6), logs.from + log.to - .6 - s); cracks.push([log.x + off * LOG.half * 1.1, s, log.x + (off + roll(-.05, .05)) * LOG.half * 1.1, s + long, roll(.028, .06)]); s += long + roll(.3, 1.5); }
  bands(cracks, logs.floor + LOG.high * 1.03 - .012, '#5a3d29', 'Cracks in the trunks · wood', 100 + logs.id);
}
for (const [log, next] of [[0, 1], [1, 2]]) {
  const [a, b] = [logs.plan.logs![log], logs.plan.logs![next]], s = logs.from + (next === 1 ? 16 : 31);
  for (let i = 0; i <= 4; i++) fruit(a.x + (b.x - a.x) * i / 4, s, LOG.high + 1 + 1.5 * Math.sin(i / 4 * Math.PI));
}
// ---- 1, 7 and 8c: where nothing is asked but to keep going, fruit lies along the way.
for (const [x, v] of FIELDS[0].plan.route!.slice(1, -1)) fruit(x, FIELDS[0].from + v);
for (const [f, line] of [[FIELDS[6], [[0, 5], [0, 9.5], [.8, 14], [2, 18.5], [2.5, 22.75], [1.8, 27], [-.2, 31.5], [-2.1, 35], [-2.3, 38.5], [-1, 43], [1.2, 47.5], [2.5, 51], [1.6, 55], [.5, 59]]], [FIELDS[9], [[0, 4], [-1, 8], [-2, 12], [-.8, 16], [1.2, 19.5], [2, 23], [1, 27.5]]]] as const) for (const [x, v] of line) fruit(x, f.from + v);

// ---------------------------------------------------------------------------------------------------- 0. THE DIG
export const DIG_FIELD = 20, PINCH_FIELD = 21, BRANCH_FIELD = 22, BIG_FIELD = 23, END_FIELD = 24;
const extra: MinefieldData[] = [];
const side = (id: number, s: [number, number], floor: number, charges: MinefieldData['charges'], rules: Partial<MinefieldData> = {}): number =>
  extra.push({ id, p: [0, floor, r2(-(s[0] + s[1]) / 2)], s: [26, r2(s[1] - s[0])], charges, ...rules });
fire('camp', -3.9, 7);
set('grovetent', -6.6, 3.4, { yaw: 38, y: 0, grp: G.camp }); stop(-6.8, 3, 3, 2.6);
set('grovecart', 6.4, 9.5, { yaw: -24, y: 0, grp: G.dig }); stop(6.4, 9.5, 2.2, 1.6, 1.6);
set('grovehat', -5.8, 10.6, { vr: 0, y: 0, grp: G.dig }); set('grovehat', -2.2, 4.8, { vr: 1, yaw: 40, y: 0, grp: G.dig });
boxes(-5.4, 15.6, WALL(2, 2), 'First supplies'); boxes(5.6, 14.6, ROW(2), 'Spilt supplies');
// One bundle, sinking into the ground step by step: a whole box, one half in, then only its tips, then only a heap.
box('tnt', 4.3, 20.5, 'Above the ground');
set('grovespade', 5.9, 25.4, { vr: 0, y: 0, grp: G.dig });
side(DIG_FIELD, [18, 44], 0, [
  { p: [4.3, 0, -23.4], show: .55 }, { p: [4.4, 0, -26.1], show: .24 }, { p: [4.3, 0, -28.7] },
  { p: [-4.6, 0, -24], kind: 'nitro', show: .62 }, { p: [-4.7, 0, -28.2], kind: 'nitro', show: .26 }, { p: [-4.6, 0, -32.2], kind: 'nitro' },
], { fuse: 1.1, land: .12, ripple: .22, blast: 2.2, shove: 1.2 });
for (const s of [24, 28.2, 32.2]) for (let i = 0; i < 9; i++) { const w = i / 9 * 6.283; set('grovestone', -4.65 + 1.75 * Math.cos(w), s + 1.75 * Math.sin(w), { vr: i % 6, y: 0, grp: G.dig }); }
// A dead bough comes down on a heap beside the way, well ahead of him: that is what lies under the heaps. What falls on one
// sets it off at once; the next one, which only felt the blast, glows red for a while first.
side(BRANCH_FIELD, [36, 44], 0, [{ p: [3.4, 0, -40.5], wake: 19 }, { p: [4.7, 0, -42] }], { fuse: .2, ripple: 1.2, blast: 1.6, shove: 0 });
{
  const vertices: number[] = [], colors: number[] = [], indices: number[] = [], bark = tint('#6f5f6a'), pale = tint('#a08c86');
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
  add({ t: 'mesh', p: [3.9, 0, -40.6], yaw: 12, vertices, colors, indices, tex: 'solid', solid: false, grp: G.dig, nm: 'A dead bough · wood',
    cue: { by: 'runner', zone: [0, 3, -23.4, 24, 12, 19], from: { move: [5.4, 10.4, -1], turn: -64, axis: [0, 0, 1] }, seconds: .85, ease: 'fall', burst: 9, quake: .22, dust: .8 } });
}
// Then the walls come in, and everybody hears the click: twice, for whoever hops over the first comes down on the second.
// Each is short and burns slowly: time to stand still for a moment, and then to get off it either way.
add({ t: 'checkpoint', p: [-2.4, 0, -43.6], grp: G.dig, nm: 'Before the first click' });
for (const x of [-1, 1]) { for (const [i, s] of [48.4, 51.3].entries()) { set('grovebags', x * 3.3, s, { vr: i, yaw: 90 + x * 4, y: 0, grp: G.dig }); stop(x * 3.35, s, 1, 3.1, 1.3, 0, G.dig); }
  set('grovebags', x * 4.7, 46.9, { vr: 0, y: 0, grp: G.dig }); stop(x * 4.7, 46.9, 3, 1, 1.3, 0, G.dig); set('grovebags', x * 7.2, 46.7, { vr: 0, y: 0, yaw: x * 8, grp: G.dig }); stop(x * 7.2, 46.7, 3, 1, 1.3, 0, G.dig); }
side(PINCH_FIELD, [46.5, 53.5], 0, [48.5, 51.7].map((s, i) => ({ p: [0, 0, -s], plate: [6.2, 2.8], show: .24, patch: i + 1 })), { fuse: 2.5, blast: 1.5, shove: 0 });
board(NOTICE, -6.4, 40.6, 1, 22, G.dig, 'Off what is red, and no jumping on beds'); board(NOTICE, 7, after(1, 15.9), 1, -24, G.camp, 'The same again, before the first beds');
set('grovesign', 4.7, 56, { vr: 1, yaw: -10, y: 0, grp: G.dig });
boxes(4.9, 57.8, WALL(2, 2), 'Before the first sheet');

// ---------------------------------------------------------------------------------------------------- the camps
// Camp 1: supper is still on the fire. A red box stands open among wooden ones: it is for lighting and leaving. (Here and in
// the other camps it is two boxes and more from the nearest of them: who spins at a pile must not find it in his hands.)
fire('camp', -4.7, after(1, 11.1)); set('grovetent', -7, after(1, 5.9), { yaw: 50, grp: G.camp }); stop(-7.2, after(1, 5.7), 2.8, 3);
set('grovestump', -2.7, after(1, 9.1), { vr: 1, w: .6, grp: G.camp }); set('grovehat', -6.9, after(1, 12.5), { vr: 2, grp: G.camp });
boxes(4.4, after(1, 9.9), [[-1, 0, 2.2], [0, 0, 2.2], [1, 0, 2.2], [2.2, 0, -1], [2.2, 0, 0], [2.2, 0, 1], [0, 0, -2.7], [1, 0, -2.7]], 'Round a red one'); box('tnt', 4.4, after(1, 9.9), 'In the open: light it and go');
set('groveopenbox', 6.9, after(1, 17.9), { vr: 0, yaw: -30, grp: G.camp });
// Camp 2: the powder shed.
set('groveshack', 6.2, after(2, 10.2), { yaw: -30, y: floorAt(after(2, 10)), grp: G.camp }); stop(6.4, after(2, 10.6), 4.6, 3.8, 4.5, -30);
for (const [x, s, vr] of [[2.9, after(2, 6.4), 0], [2.1, after(2, 8), 1], [6.7, after(2, 5.2), 2]]) set('grovekeg', x, s, { vr, yaw: Math.round(roll(0, 360)), grp: G.camp });
set('grovereel', -6.2, after(2, 11.8), { vr: 0, yaw: 20, grp: G.camp }); fire('bowl', -6.4, after(2, 0.6));
boxes(-5, after(2, 7.4), PYRAMID, 'By the shed'); boxes(4.8, after(2, 0.6), ROW(2), 'Off the cart');
box('tnt', -5, after(2, 4.7), 'Before the pile');
// Camp 3: the far side of the blast.
boxes(-5.2, after(3, 7.6), WALL(3, 2), 'Behind the blast'); fire('camp', 5, after(3, 10.5)); set('grovebags', 5.6, after(3, 5.6), { vr: 1, yaw: 30, grp: G.camp }); stop(5.6, after(3, 5.6), 2.8, 1, 1.2, 30);
set('groveopenbox', 6.4, after(3, 14), { vr: 1, yaw: -24, grp: G.camp }); set('grovecart', -6.3, after(3, 14.4), { yaw: 40, grp: G.camp }); stop(-6.3, after(3, 14.4), 2.3, 1.7, 1.6);
box('tnt', -4.9, after(3, 19), 'A step up'); box('life', -4.9, after(3, 19), 'Over the red box: a stomp and a second jump', 5.4);
boxes(-5.6, after(3, 2.8), ROW(2), 'Off to one side');
// Camp 4: the big clearing. The way to the bonus round is a stone in the grass.
const BONUS = after(4, 18.5);
add({ t: 'bonusplatform', p: [6.2, r2(floorAt(BONUS)), -BONUS], to: [2.2, r2(floorAt(BONUS) + .1), -(BONUS + 1)], grp: G.camp, nm: 'Bonus round' });
fire('camp', -6.2, after(4, 17.5)); set('grovetent', -8.8, after(4, 12), { vr: 0, yaw: 52, grp: G.camp }); stop(-9, after(4, 11.9), 3, 3); set('grovetent', -9.1, after(4, 23.3), { vr: 1, yaw: 110, grp: G.camp }); stop(-9.3, after(4, 23.5), 2.8, 3);
for (const [x, s] of [[-4.2, after(4, 15.2)], [-3.9, after(4, 19.7)], [-7.6, after(4, 20.5)]]) set('grovestump', x, s, { vr: 2, w: .5, grp: G.camp });
boxes(-3.4, after(4, 8.9), WALL(3, 2), 'The clearing, near'); boxes(3.2, after(4, 27.1), PYRAMID, 'The clearing, far'); box('tnt', 3.2, after(4, 24.4), 'Before the far pile');
set('groveplunger', 7.4, after(4, 10.1), { yaw: -40, grp: G.camp }); set('grovereel', 9.1, after(4, 11.5), { vr: 1, grp: G.camp });
// Camp 5: lamps among dead trunks.
for (const [x, s, vr, yaw] of [[-6.6, after(5, 7.9), 0, 35], [6.7, after(5, 9.5), 2, -30], [7.1, after(5, 17.1), 0, 200]]) { set('grovesnag', x, s, { vr, yaw, grp: G.camp }); stop(x, s, .9, .9, 3); }
set('grovelamp', -4.6, after(5, 11.3), { vr: 0, grp: G.camp }); set('grovelamp', 4.7, after(5, 11.6), { vr: 1, yaw: 170, grp: G.camp }); fire('bowl', 5.3, after(5, 13.5));
boxes(4.3, after(5, 6), [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [.5, 2, 0]], 'Before the dead trunks'); boxes(-4.8, after(5, 2.1), ROW(3), 'Lamplight'); box('tnt', 4.9, after(5, 3.2), 'Before the pile');

// ---------------------------------------------------------------------------------------------------- THE BIG ONE
// A bundle twelve metres across, half in the ground, in a clearing of its own. There is a way up over the ends of the
// sticks, the lowest first; the crystal hangs over the highest. That one is a trigger, and then there are six seconds to be
// somewhere else.
{
  const turn = BIG.yaw * Math.PI / 180, cos = Math.cos(turn), sin = Math.sin(turn), floor = floorAt(BIG.s);
  const world = ([x, y, z]: readonly number[]): [number, number, number] => [r3(BIG.x + x * cos + z * sin), r3(floor + y), r3(-BIG.s - x * sin + z * cos)];
  set('grovebigone', BIG.x, BIG.s, { y: floor, yaw: BIG.yaw, minefieldTrap: BIG_FIELD, grp: G.big, nm: 'The Big One' });
  // What bears him and what stops him: the nine sticks, each split along and across. The painted bundle hides them until it
  // goes, and then they are what flies: red paper outside, pale filling where it broke.
  const [ax, ay, az] = BIG_ONE.along, red = tint('#c8371f'), deep = tint('#8a2417'), powder = tint('#8a5a3c'), core = tint('#4a2c1e'), flat = Math.hypot(ax, ay), across = [ay / flat, -ax / flat, 0], w = [ay * across[2] - az * across[1], az * across[0] - ax * across[2], ax * across[1] - ay * across[0]];
  for (const row of [0, 1, 2]) {
    const vertices: number[] = [], colors: number[] = [], indices: number[] = [];
    for (const [x, y, z, r] of BIG_ONE.tops.slice(row * 3, row * 3 + 3)) for (let k = 0; k < 6; k++) for (let part = 0; part < 3; part++) {
      const long = (y + .7) / ay, wide = r * .93, high = .04 + long * k / 6, low = .04 + long * (k + 1) / 6, first = vertices.length / 3, turn = part * 120 + k * 40;
      const at = (t: number | null, down: number): number[] => { const a = (t ?? 0) * Math.PI / 180, q = t === null ? 0 : wide; return [0, 1, 2].map(i => [x, y, z][i] - [ax, ay, az][i] * down + (across[i] * Math.cos(a) + w[i] * Math.sin(a)) * q); };
      // (each face has corners of its own, for a hard edge; a thread of no width holds the piece together)
      const face = (corners: number[][], c: Tint): void => { const to = vertices.length / 3; corners.forEach(p => { vertices.push(...p.map(r3)); colors.push(...c.map(r3)); }); for (let i = 1; i < corners.length - 1; i++) indices.push(to, to + i, to + i + 1); if (to > first) indices.push(first, to, to); };
      const rim = [0, 30, 60, 90, 120].map(v => turn + v);
      face([at(null, high), ...rim.map(t => at(t, high))], k ? powder : red); face([at(null, low), ...rim.map(t => at(t, low)).reverse()], core);
      for (let i = 0; i < 4; i++) face([at(rim[i], high), at(rim[i], low), at(rim[i + 1], low), at(rim[i + 1], high)], blend(red, deep, .12 * k + (i % 2 ? .12 : 0)));
      face([at(null, high), at(null, low), at(rim[0], low), at(rim[0], high)], powder); face([at(null, high), at(rim[4], high), at(rim[4], low), at(null, low)], core);
    }
    add({ t: 'mesh', p: [BIG.x, floor, -BIG.s], yaw: BIG.yaw, vertices, colors, indices, tex: 'solid', solidSides: true, edgeGrinding: false, grp: G.big, nm: 'The Big One · sticks', cue: { by: 'blast', burst: 19, quake: 1, dust: row === 1 ? 6 : 0 } });
  }
  const [first, last] = [world(BIG_ONE.tops[8]), world(BIG_ONE.tops[0])];
  // Two iron boxes, one on the other, and one before them.
  for (const [k, up] of [[2.5, 0], [2.5, 1], [2.5 + BOX, 0]]) add({ t: 'crate', kind: 'metal', p: [r3(first[0] - .3), r3(floor + up * BOX), r3(first[2] + k)], grp: G.big, nm: 'A step up' });
  add({ t: 'crystal', p: [last[0], last[1], last[2]], grp: G.big, nm: 'Over the last stick' });
  side(BIG_FIELD, [BIG.s - 9, BIG.s + 9], floor, [{ p: last, plate: [2.6, 2.6], drawn: false, patch: 1 }, ...[[0, 3], [-4.4, 2.4], [4.4, 2], [0, 2.6, 4.4], [0, 2.6, -4.4], [3.6, 2.2, 3.6], [-3.6, 2.8, 3.6]].map(([x, y, z = 0]) => ({ p: world([x, y, z]), deep: true as const, patch: 1 }))],
    { p: [BIG.x, floor, -BIG.s], s: [26, 42], soft: true, fuse: 6, ripple: .12, blast: 6.4, shove: 3 });
  // The crew had begun to run the cable.
  set('groveplunger', BIG.x - 11.4, BIG.s - 8.4, { yaw: 30, y: floor, grp: G.big }); stop(BIG.x - 11.4, BIG.s - 8.4, .9, .9, 1); set('grovereel', BIG.x - 9.6, BIG.s - 6.6, { vr: 1, yaw: 200, y: floor, grp: G.big });
  set('grovesign', BIG.x - 9.4, BIG.s - 11.5, { vr: 2, yaw: -16, y: floor, grp: G.big }); set('grovespade', BIG.x + 7.6, BIG.s - 8.6, { vr: 1, yaw: 20, y: floor, grp: G.big });
  fire('pole', BIG.x + 8.4, BIG.s - 11, 1.1); fire('pole', BIG.x - 7, BIG.s - 14.4, 1);
}

// ---------------------------------------------------------------------------------------------------- camp 6 to the end
fire('camp', -5.6, after(6, 14.5)); set('grovetent', -7.7, after(6, 20.9), { yaw: 70, grp: G.camp }); stop(-7.9, after(6, 21.1), 2.8, 3);
boxes(-4.9, after(6, 26.7), ROW(3), 'In sight of the big one'); boxes(-5.4, after(6, 7.9), WALL(3, 2), 'Where the trunks end'); box('tnt', -4.9, after(6, 24), 'A small one for size'); boxes(3.6, after(6, 36.9), ROW(2), 'Before the run');
// Camp 7: a trench of duckboards.
for (let s = after(7, 5.5); s < after(7, 22.5); s += 2.05) set('groveduck', .3 * Math.sin(s), s, { vr: roll() < .2 ? 1 : 0, yaw: Math.round(roll(-4, 4)), grp: G.camp });
for (const [x, s, vr, yaw] of [[-5.7, after(7, 9.9), 0, 84], [-5.8, after(7, 13), 3, 92], [5.7, after(7, 10.5), 1, 96], [5.8, after(7, 13.7), 0, 88]]) { set('grovebags', x, s, { vr, yaw, grp: G.camp }); stop(x, s, 1, 3, 1.2, yaw - 90); }
fire('bowl', 5.3, after(7, 16.9)); set('grovehat', -4.3, after(7, 15.1), { vr: 1, grp: G.camp });
boxes(-4.7, after(7, 5.1), PYRAMID, 'In the trench'); boxes(4.6, after(7, 5.3), WALL(2, 2), 'Trench wall'); box('tnt', 4.7, after(7, 19.4), 'At the trench end'); boxes(4.7, after(7, 22.2), ROW(2), 'And what it opens');
// The last camp, high over the wood: everything still to come is in view, and nothing up here bites.
fire('camp', -5, SUMMIT + 11); set('grovesign', 5.6, SUMMIT + 18, { vr: 1, yaw: -8, grp: G.camp }); set('grovelamp', 6.2, SUMMIT + 9, { vr: 0, grp: G.camp }); set('grovebags', 6.6, SUMMIT + 14, { vr: 1, yaw: 80, grp: G.camp }); stop(6.7, SUMMIT + 14, 1.1, 2.8, 1.2);
add({ t: 'checkpoint', p: [-2.3, SUMMIT_FLOOR, -(SUMMIT + 20)], grp: G.end, nm: 'Over the wood' });
boxes(4.4, SUMMIT + 6.4, PYRAMID, 'With a view'); boxes(-5.4, SUMMIT + 19.6, WALL(2, 2), 'By the last fire');

// The way down is his: a pale road, boxes in lanes, and the crew's last stores going up on either hand ahead of him.
for (const [s, x] of [[DESCENT + 14, -2.4], [DESCENT + 32, 2.4], [DESCENT + 42, -2.8], [DESCENT + 80, 2.8], [DESCENT + 52, -2.4], [DESCENT + 70, 2.4], [DESCENT + 88, -2.6]]) boxes(x, s, ROW(2), 'On the way down');
side(END_FIELD, [DESCENT, FOOT + 10], 10, []);
{
  const charges: NonNullable<MinefieldData['charges']> = [];
  for (let s = DESCENT + 8, i = 0; s < FOOT + 6; s += 8.6, i++) for (const x of [-1, 1]) { const px = x * (halfAt(s) + 3.7 + .5 * (i % 2)); charges.push({ p: [r2(px), r2(landAt(px, s) + .07), r2(-s)], show: .5, wake: 24, tilt: lieOf(px, s) }); }
  extra[extra.length - 1].charges = charges;
}
Object.assign(extra[extra.length - 1], { fuse: .35, ripple: .3, blast: 1.5, shove: 0 });

// ---------------------------------------------------------------------------------------------------- OLD NIGHTMARE
// The one all the others are afraid of. He burns inside, and the way out is between his teeth.
set('grovenightmare', 0, NIGHTMARE, { y: 0, grp: G.end });
for (const { centre: [x, y, z], size } of NIGHTMARE_COLLIDERS) add({ t: 'wall', p: [x, r2(y - size[1] / 2), r2(-NIGHTMARE + z)], s: [...size], invisible: true, containment: true, grp: G.end, nm: 'The great tree' });
for (const { at: [x, y, z], scale } of NIGHTMARE_FIRES) add({ t: 'torch', p: [x, r3(y - .12 * scale), r3(-NIGHTMARE + z)], rise: 0, w: r3(2 * scale), fire: 'torch', grp: G.end, nm: 'He burns inside' });
for (const side of [-1, 1]) { fire('pole', side * 6.4, FOOT + 5, 1.1); fire('brazier', side * 5.4, NIGHTMARE - 18, 1.1); }
fire('camp', -8.8, NIGHTMARE - 23, 1.2);
boxes(8.4, NIGHTMARE - 24, WALL(3, 2), 'At the tree’s feet');
// (no pad: he runs in between the teeth, and that is the way out)
add({ t: 'gate', p: [0, 0, -GATE], invisible: true, w: 5.6, grp: G.end, nm: 'Out through the mouth' });
add({ t: 'clock', p: [3.1, 1.4, -6], grp: G.dig, nm: 'Time trial' });

// ---------------------------------------------------------------------------------------------------- THE WOOD
// Great trees along the top of the banks, dead ones and roots down their faces, ferns at their feet, and the dark of the
// far wood behind. Nothing leans over the floor, and nothing tall stands where the lens passes.
const clear: readonly (readonly [number, number, number])[] = [[0, NIGHTMARE, 15], ...FIELDS.map(f => [(f.id === 4 ? 1 : -1) * 7, f.sheet - 10, 4] as const)];
const free = (x: number, s: number, r: number): boolean => clear.every(([cx, cs, cr]) => Math.hypot(x - cx, s - cs) > cr + r);
/** Beside a field no shadow falls on the ground he has to read. (The moon stands to his left.) */
const shaded = (side: number, s: number): Extra => side < 0 && FIELDS.some(f => s > f.sheet - 9 && s < f.top + 5) ? { castShadow: false } : {};
for (const side of [-1, 1]) {
  const edge = (s: number): number => edgeAt(side, s), any = (): number => Math.round(roll(0, 360));
  // Those that look at him stand in ones and twos, more of them by the camps than by the fields; the others have turned
  // their backs. None is seen twice within a stone's throw.
  const seen = [-99, -99, -99, -99, -99, -99];
  for (let s = -22; s < LAND_END; s += roll(5.6, 9)) {
    const down = s > DESCENT - 4 && s < FOOT, x = side * (edge(s) + (down ? roll(7, 10) : roll(4.8, 7)));
    if (side > 0 && s > BIG.s - 46 && s < BIG.s - 7) continue; // (over this bank he first sees the Big One)
    let looks = roll() < (FIELDS.some(f => s > f.sheet - 8 && s < f.top + 3) ? .3 : down ? .42 : .52), kinds = looks ? [0, 1, 3, 5] : [2, 4, 2, 4, 0, 1, 3, 5];
    let vr = kinds[Math.floor(roll(0, kinds.length))]; for (let k = 0; k < 8 && s - seen[vr] < 26; k++) vr = kinds[(kinds.indexOf(vr) + 1 + k) % kinds.length];
    if (looks && s - seen[vr] < 26) { looks = false; vr = seen[2] < seen[4] ? 2 : 4; } // (all the faces have been seen just now: this one turns its back)
    seen[vr] = s;
    if (free(x, s, 2)) set('grovetree', x, s, { vr, w: r2(roll(.8, 1.1)), yaw: looks ? -side * Math.round(roll(14, 48)) : Math.round(180 + roll(-60, 60)), y: r2(landAt(x, s) - .5), ...shaded(side, s) });
  }
  for (let s = -20; s < LAND_END; s += roll(3.4, 6)) { const x = side * (edge(s) + roll(11.5, 17)); if (free(x, s, 3) && !(side > 0 && s > BIG.s - 42 && s < BIG.s - 9)) set('grovefarwood', x, s, { vr: shape('grovefarwood', s, 4, 2), w: r2(roll(.75, 1.15)), yaw: any(), y: r2(landAt(x, s) - .6), castShadow: false }); }
  for (let s = -16; s < LAND_END - 8; s += roll(2.4, 4.4)) {
    const kind = roll(), x = side * (edge(s) + roll(1.7, 3.2)); if (!free(x, s, 1)) continue;
    if (kind < .26) { const at = side * (edge(s) + roll(1.1, 2)); set('groveroot', at, s, { vr: shape('groveroot', s, 5, 2), w: r2(roll(.65, .95)), yaw: Math.round(side < 0 ? roll(60, 120) : roll(-120, -60)), y: r2(landAt(at, s) - .35), ...shaded(side, s) }); }
    else if (kind < .46) set('grovebramble', x, s, { vr: shape('grovebramble', s, 4, 2), w: r2(roll(.7, 1)), yaw: side < 0 ? Math.round(roll(65, 115)) : Math.round(roll(-115, -65)), y: r2(landAt(x, s) - .15), ...shaded(side, s) });
    else if (kind < .6) set('groverock', x, s, { vr: shape('groverock', s, 5, 2), w: r2(roll(.45, .9)), yaw: any(), y: r2(landAt(x, s) - .32) });
    else if (kind < .68 && !(side > 0 && s > BIG.s - 46 && s < BIG.s - 7)) set('grovesnag', x + side * 1.2, s, { vr: shape('grovesnag', s, 4, 1), w: r2(roll(.7, 1)), yaw: any(), y: r2(landAt(x + side * 1.2, s) - .3), ...shaded(side, s) });
    else if (kind < .75) set('grovestump', x + side * .8, s, { vr: shape('grovestump', s, 3, 1), w: r2(roll(.7, 1.05)), yaw: any(), y: r2(landAt(x + side * .8, s) - .2) });
    else set('grovecaps', side * (edge(s) + roll(.9, 2)), s, { vr: shape('grovecaps', s, 4, 2), w: r2(roll(.85, 1.35)), yaw: Math.round(roll(-40, 40)) });
  }
  for (let s = -16; s < LAND_END - 6; s += roll(.9, 1.7)) { const x = side * (edge(s) + roll(.9, 4.4)), fern = roll() < .55; if (free(x, s, 0)) set(fern ? 'grovefern' : 'grovegrass', x, s, { vr: shape(fern ? 'grovefern' : 'grovegrass', s, 4, 2), w: r2(roll(.8, 1.35)), yaw: any() }); }
  // Behind the edge of the wood, where the lifted lens looks straight down: something low everywhere.
  for (let s = -16; s < LAND_END - 6; s += roll(1.3, 2.5)) { const x = side * (edge(s) + roll(4.4, 11.5)), kind = roll(); if (free(x, s, 0)) { const of = kind < .45 ? 'grovefern' : kind < .87 ? 'grovegrass' : 'grovecaps'; set(of, x, s, { vr: shape(of, s, 4, 2), w: r2(roll(.9, 1.5)), yaw: any() }); } }
  // In camp the green comes in as far as the trodden way.
  for (let s = -14; s < LAND_END - 10; s += roll(.7, 1.5)) {
    if (FIELDS.some(f => s > f.sheet - 1.5 && s < f.top + 1) || s > DESCENT && s < FOOT) continue;
    const half = halfAt(s), x = side * roll(Math.min(4.2, half - .6), half + .3), kind = roll();
    if (kind < .3) set('grovefern', x, s, { vr: shape('grovefern', s, 4, 2), w: r2(roll(.55, .9)), yaw: any() });
    else if (kind < .88) set('grovegrass', x, s, { vr: shape('grovegrass', s, 4, 2), w: r2(roll(.6, 1)), yaw: any() });
    else set('groveleaves', x, s, { vr: shape('groveleaves', s, 3, 1), w: r2(roll(.7, 1.1)), yaw: any(), y: r2(floorAt(s) + .01) });
  }
}
// The trodden way is not swept: pebbles, chips and twigs, and here and there the crew's own boots.
for (let s = -20; s < NIGHTMARE - 8; s += roll(.8, 1.7)) {
  if (campAt(s) < .9) continue;
  const boots = roll() < .24, x = roll(-3.3, 3.3), slope = lieOf(x, s)[0], y = r2(floorAt(s) + .004);
  if (boots) set('grovetracks', x * .7, s, { vr: Math.floor(roll(0, 3)), y, ...(slope ? { yaw: 90, amp: slope } : { yaw: Math.round(roll(-16, 16)) }) });
  else set('grovechips', x, s, { vr: Math.floor(roll(0, 4)), w: r2(roll(.7, 1.15)), y, ...(slope ? { yaw: 90, amp: slope } : { yaw: Math.round(roll(0, 360)) }) });
}
for (let i = 0; i < 150; i++) {
  const s = roll(BIG.s - 19, BIG.s + 18), x = roll(9.6, edgeAt(1, s) - .3), kind = roll();
  if (Math.hypot(x - BIG.x, s - BIG.s) < 8.6 || Math.abs(s - BIG.s + 11.6) < 2.6 && x < BIG.x + 5) continue;
  if (kind < .12) set('grovechips', x, s, { vr: Math.floor(roll(0, 4)), y: r2(floorAt(s) + .004), yaw: Math.round(roll(0, 360)) });
  else if (kind < .5) set('grovegrass', x, s, { vr: shape('grovegrass', s, 4, 2), w: r2(roll(.7, 1.2)), yaw: Math.round(roll(0, 360)) });
  else if (kind < .8) set('grovefern', x, s, { vr: shape('grovefern', s, 4, 2), w: r2(roll(.7, 1.2)), yaw: Math.round(roll(0, 360)) });
  else if (kind < .9) set('groveleaves', x, s, { vr: 1, w: r2(roll(.8, 1.2)), yaw: Math.round(roll(0, 360)), y: r2(floorAt(s) + .01) });
  else if (x > BIG.x - 2) set('grovecaps', x, s, { vr: shape('grovecaps', s, 4, 2), w: r2(roll(.8, 1.3)), yaw: Math.round(roll(-40, 40)) });
}
// Half-buried bundles all along both banks, out of his reach, from the first field to the great tree: the wood is full of it.
{
  const charges: NonNullable<MinefieldData['charges']> = [];
  // (never in a trunk or among thorns, where nobody would know it for what it is)
  const crowd = C.flatMap(c => { const room = c.t === 'decor' ? { grovetree: 2.7, grovefarwood: 2.4, groveroot: 1.7, grovebramble: 1.6, grovesnag: 1.6, grovestump: 1.4, groverock: 1.4, grovebrazier: 1.5, groveboard: 3 }[c.dkind as string] : undefined; return room ? [[c.p[0], -c.p[2], room] as const] : []; });
  const bury = (side: number, s: number, out: number, show: number, nitro = false): void => {
    const x = (at: number, more: number): number => side * (edgeAt(side, at) + out + more), clearOf = (at: number, more: number): number => Math.min(...crowd.map(([cx, cs, room]) => Math.abs(cs - at) > 5 ? 9 : Math.hypot(cx - x(at, more), cs - at) - room));
    // The nearest free place to the one that was asked for; if there is none, the one with the most room.
    let best = [s, 0], most = -9; for (const more of [0, .5, -.5, 1]) for (const by of [0, .8, -.8, 1.6, -1.6, 2.4, -2.4, 3.2, -3.2]) { if (most > 0) break; const room = clearOf(s + by, more); if (room > most) { most = room; best = [s + by, more]; } }
    const [at, more] = best, px = x(at, more);
    // (a hand above the slope that is reckoned: the ground is drawn in facets, and the heap must not sink into them)
    charges.push({ p: [r2(px), r2(landAt(px, at) + .07), r2(-at)], show: r2(show), tilt: lieOf(px, at), ...(nitro ? { kind: 'nitro' as const } : {}) });
  };
  for (let s = 70, i = 0; s < DESCENT - 6; s += roll(10, 17), i++) bury(i % 2 ? 1 : -1, s, roll(3, 4), roll(.36, .62), i % 5 === 3);
  // Two on the hill he sees the Big One over, and all the way down, close beside him: these do not go off.
  bury(1, BIG.s - 31, 3.4, .55); bury(1, BIG.s - 24, 4.2, .5);
  for (let s = DESCENT - 2, i = 0; s < NIGHTMARE - 9; s += 8.6, i++) bury(i % 2 ? 1 : -1, s, 1.7, .56 + .1 * (i % 3), i % 5 === 3);
  extra.push({ id: 25, p: [0, 0, -(70 + NIGHTMARE) / 2], s: [30, 500], charges, fuse: 1, ripple: .25, blast: 1.6, shove: 0 });
}
set('grovesky', 0, 400, { y: 40, nm: 'Night sky' });

// The checkpoints in the order he comes to them, however they were set down: it is the order they are skipped through in.
{
  const at = C.flatMap((c, i) => c.t === 'checkpoint' ? [i] : []), sorted = at.map(i => C[i]).sort((a, b) => b.p[2] - a.p[2]);
  at.forEach((i, k) => { C[i] = sorted[k]; });
}

export const JUNGLE_MINEFIELD_LEVEL: CustomLevelData = {
  v: 1, name: 'Nightmare Grove', crateLayoutRevision: 1, spawn: [0, .15, 0], killY: -30, startWarpPad: false,
  // (a run on foot without a fault or a stop takes 126 seconds; the board is quicker down the hill)
  medalTimes: { gold: 130, silver: 155, bronze: 195 },
  // The dome painting is not used: the sky is drawn by the grove (dkind 'grovesky') and melts into the fog.
  sky: 'night', keepPlayFog: true,
  minefields: [...FIELDS.map((f: GroveField) => f.data), ...extra],
  cameraRig: { camDist: 9.2, camHeight: 5.3, camPitch: 19, camFov: 60, holdJumpHeight: true }, cameraAirLift: .35,
  atmosphere: { backdrop: 'fog', fogEnabled: true, fogNear: 42, fogFar: 165, fogColor: '#1b2a47', drawDistance: 420,
    ambientSky: '#9db6e6', ambientGround: '#5d5a68', ambientIntensity: 2.05, sunColor: '#cfe0ff', sunIntensity: 2.6, sunDirection: [-.5, .82, .28], fillColor: '#7f96c8', fillIntensity: .7, shadowStrength: .65,
    fallbackStars: false, fallbackRidges: false, fallbackSunColor: null },
  components: C,
  groups: [{ id: G.earth, nm: 'The ground', editorOnly: true }, { id: G.wall, nm: 'Bounds', editorOnly: true }, { id: G.camera, nm: 'Camera', editorOnly: true }, { id: G.wood, nm: 'The wood', editorOnly: true },
    { id: G.camp, nm: 'Camps', editorOnly: true }, { id: G.box, nm: 'Boxes', editorOnly: true }, { id: G.dig, nm: 'The dig', editorOnly: true }, { id: G.big, nm: 'The big one', editorOnly: true }, { id: G.end, nm: 'The way out', editorOnly: true },
    ...FIELDS.map(f => ({ id: 100 + f.id, nm: `${f.id}. ${f.name}`, editorOnly: true }))],
};

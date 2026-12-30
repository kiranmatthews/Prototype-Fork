import type { CustomComponent } from '../../level';
import type { MinefieldData } from '../../minefields';
import { GROVE_PAINTED } from '../../nightmareGrove/ground';
import { railSkin, SADDLE } from '../../nightmareGrove/mine';
import { TUNNEL } from '../../nightmareGrove/ruins';
import { bendAt, DESCENT, DOORS, FIELDS, FOOT, GATE, LAST, LEAP, LIDS, LINE, MOUTH, PALLET, PIPE, STUMP, YARD } from './fields';
import { after, floorAt, halfAt, landAt, lieOf } from './land';

// THE SECOND HALF, what bears him and what stops him: pipes on posts, stumps, pallets, fences, the boxes; and the end of the course.
// What is buried, and what each paper shows, is in fields.ts; what only stands about is in dress2.ts. s is metres down the course, x
// metres to the right of the middle of the road, wherever it winds.

type Extra = Partial<CustomComponent> & { y?: number };
export interface Tools {
  add(c: CustomComponent): unknown;
  set(dkind: string, x: number, s: number, more?: Extra): void;
  stop(x: number, s: number, w: number, d: number, h?: number, yaw?: number, grp?: number): unknown;
  fire(kind: 'torch' | 'short' | 'drum' | 'camp', x: number, s: number, w?: number): void;
  fruit(x: number, s: number, up?: number): unknown;
  boxes(x: number, s: number, cells: readonly (readonly [number, number, number])[], nm: string, kind?: CustomComponent['kind']): void;
  box(kind: CustomComponent['kind'], x: number, s: number, nm: string, up?: number): unknown;
  shine(x: number, up: number, s: number, power: number, color: string, reach?: number): unknown;
  clue(sheet: number, s: number, x?: number, grp?: number): void;
  side(id: number, s: [number, number], floor: number, charges: MinefieldData['charges'], rules?: Partial<MinefieldData>): unknown;
  groups: { camp: number; end: number; box: number };
}
const r2 = (v: number): number => Math.round(v * 100) / 100, r3 = (v: number): number => Math.round(v * 1000) / 1000;
/** Old wood, wet and rough: it takes the run out of a landing. Without that he slides on for two metres after he has let go of the stick, and
 * off whatever he had hit right in the middle: a death that nobody would understand. (It does not shorten the next hop.) */
const GRIP = { groundSpeedLimit: 4 } as const;
/** Where he sees nothing but the green, it is the green that lights what stands in it. */
const GREEN = '#5fd83a';
export const LAST_FIELD = 26, WAVE_FIELD = 27, BESIDE_FIELD = 28, PRACTICE = { x: 3.6, from: DESCENT + 54, to: DESCENT + 76 } as const;
/** The two in the yard, as far apart as the first ones that matter: from the one on to the other there is time for a hop and a fresh grip. */
export const TRY = [{ x: -1.7, from: FOOT + 7, to: FOOT + 21 }, { x: 1.7, from: FOOT + 15, to: FOOT + 29 }] as const;

/** A dead giant as he lies, from his foot (the origin) toward him who comes: a trunk with ribs in its bark, flat enough on top to run along, and
 * at its far end what is left of a crown. Before he falls he stands on the same foot. */
function giant(tall: number): { vertices: number[]; colors: number[]; indices: number[] } {
  const vertices: number[] = [], colors: number[] = [], indices: number[] = [], sides = 14, rings = 14, lot = (a: number, b: number): number => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return v - Math.floor(v); };
  const ink = (dark: number, burnt: number): number[] => [.105, .082, .062].map((v, i) => r3((v * (1 - burnt) + [.012, .011, .011][i] * burnt) * dark));
  // (z grows toward him: he lies along the course with his top to the lens)
  for (let i = 0; i <= rings; i++) for (let j = 0; j < sides; j++) {
    const k = i / rings, a = (j + .5) / sides * Math.PI * 2, r = (i === 0 ? 1.12 : .95) * (1 - .26 * k), ribs = 1 + (j % 2 ? -.05 : .04) + .05 * lot(i, j), up = Math.sin(a), flat = up > .5 ? .8 : .45 + up * .72;
    vertices.push(r3(Math.cos(a) * r * ribs * (up > .5 ? .92 : 1)), r3(flat - (up > .5 ? .012 * lot(j, i) : 0)), r3(k * tall)); colors.push(...ink(.75 + .5 * lot(j + 5, i), Math.max(0, .9 - k * 3.2) + (k > .86 ? .4 : 0)));
    if (i < rings) { const o = i * sides + j, n = i * sides + (j + 1) % sides; indices.push(o, n, o + sides, n, n + sides, o + sides); }
  }
  for (const [ring, way] of [[0, -1], [rings, 1]]) for (let j = 1; j < sides - 1; j++) { const o = ring * sides; indices.push(...(way > 0 ? [o, o + j, o + j + 1] : [o, o + j + 1, o + j])); }
  // The stumps of his limbs, all to the sides and low: nothing stands up where he runs.
  const limb = (from: readonly number[], to: readonly number[], thick: number): void => {
    const o = vertices.length / 3, d = [0, 1, 2].map(i => to[i] - from[i]), l = Math.hypot(...d), u = [-d[2] / l, 0, d[0] / l], w = [0, 1, 0];
    for (const [p, r] of [[from, thick], [to, thick * .25]] as const) for (let j = 0; j < 6; j++) { const a = j / 6 * Math.PI * 2; vertices.push(...[0, 1, 2].map(i => r3(p[i] + (u[i] * Math.cos(a) + w[i] * Math.sin(a)) * r))); colors.push(...ink(.7 + .5 * lot(j, l), p === to ? .6 : 0)); }
    for (let j = 0; j < 6; j++) { const n = (j + 1) % 6; indices.push(o + j, o + 6 + j, o + n, o + n, o + 6 + j, o + 6 + n); }
  };
  for (const [z, side, out, on, thick] of [[tall * .5, -1, 3.2, 1.8, .24], [tall * .62, 1, 3.6, 2.4, .26], [tall * .74, -1, 4.2, 2.6, .24], [tall * .83, 1, 3.8, 2.2, .2], [tall * .9, -1, 2.8, 2.6, .18], [tall * .95, 1, 2.4, 2.4, .16]]) limb([side * .5, .4, z], [side * out, .25 + .5 * lot(z, side), Math.min(tall + 1.2, z + on)], thick);
  return { vertices, colors, indices };
}

export function secondHalf({ add, set, stop, fire, fruit, boxes, box, shine, clue, side, groups: G }: Tools): void {
  const field = (id: number): (typeof FIELDS)[number] => FIELDS[id - 1], [pipes, stones, , red, dark, line, lids, doors, leap] = [11, 12, 13, 14, 15, 16, 17, 18, 19].map(field);
  const ROW = (n: number): [number, number, number][] => Array.from({ length: n }, (_, i) => [i - (n - 1) / 2, 0, 0]), WALL = (w: number, h: number): [number, number, number][] => Array.from({ length: w * h }, (_, i) => [i % w - (w - 1) / 2, Math.floor(i / w), 0]);
  const PYRAMID: readonly [number, number, number][] = [[-1, 0, 0], [0, 0, 0], [1, 0, 0], [-.5, 1, 0], [.5, 1, 0], [0, 2, 0]];

  /** A pipe that is ridden, through points [metres to the right of the road's middle, height, metres down the course]: the line he is
   * on, what is seen of it, and the posts it lies on. Whoever comes on his board is down to a run's pace after a second, so that
   * a change from one to the next asks the same of everybody. */
  function pipe(points: readonly (readonly [number, number, number])[], posts: readonly number[], nm: string, grp: number, more: Partial<CustomComponent> = {}): void {
    const [x0, y0, s0] = points[0], at = ([x, y, s]: readonly [number, number, number]): [number, number, number] => [x + bendAt(s), y, -s], o = at(points[0]);
    add({ t: 'rail', p: [x0, y0, -s0], pts: points.map(q => { const [x, y, z] = at(q); return [r3(x - o[0]), r3(z - o[2]), 0, r3(y - o[1])]; }), invisible: true, wobble: .35, drive: 9, settle: 10, grp, nm, ...more });
    const skin = railSkin(points.map(at), { seed: Math.round(s0 * 7 + x0 * 3) });
    add({ t: 'mesh', p: [r3(skin.p[0] - bendAt(-skin.p[2])), skin.p[1], skin.p[2]], vertices: skin.vertices, colors: skin.colors, indices: skin.indices, tex: GROVE_PAINTED, solid: false, castShadow: false, grp, nm: `${nm} · iron` });
    const on = (s: number): [number, number] => { const i = Math.max(1, points.findIndex(q => q[2] >= s)), [a, b] = [points[i - 1], points[i]], k = (s - a[2]) / (b[2] - a[2]); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
    for (const s of posts) { const [x, y] = on(s), ground = floorAt(s), turn = -Math.atan((on(s + .4)[0] + bendAt(s + .4) - on(s - .4)[0] - bendAt(s - .4)) / .8) * 180 / Math.PI, low = SADDLE.findIndex(h => h >= y - ground - .02); set('grovesaddle', x, s, { vr: Math.max(0, low), y: r2(y - SADDLE[Math.max(0, low)]), yaw: r2(turn), grp }); }
  }
  /** What bears him where a thing stands in the green: a drum with a flat top, `r` metres about. */
  function drum(x: number, s: number, r: number, high: number, nm: string, grp: number): void {
    const n = 14, vertices = [0, high, 0], indices: number[] = [];
    for (const [k, y] of [[1, high], [1.05, -.2]]) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; vertices.push(r3(Math.cos(a) * r * k), y, r3(Math.sin(a) * r * k)); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; indices.push(0, 1 + j, 1 + i, 1 + i, 1 + j, 1 + n + i, 1 + j, 1 + n + j, 1 + n + i); }
    add({ t: 'mesh', p: [r3(x), floorAt(s), r3(-s)], vertices, indices, tex: 'solid', invisible: true, solidSides: true, edgeGrinding: false, ...GRIP, grp, nm });
  }

  /** A door of planks, a hand off the ground so that light comes out under it. A board goes through it; so does whoever runs. */
  function planks(x: number, s: number, floor: number, seed: number, grp: number, nm: string): void {
    const vertices: number[] = [], colors: number[] = [], indices: number[] = [], lot = (n: number): number => { const v = Math.sin(n * 91.7 + seed * 13.1) * 4375.5; return v - Math.floor(v); }, wide = DOORS.wide - DOORS.pier - .04;
    const board = (x0: number, x1: number, y0: number, y1: number, z: number, deep: number, tone: number, slant = 0): void => { const o = vertices.length / 3; for (const [a, b, c] of [[x0, y0, z + deep], [x1, y0 + slant, z + deep], [x1, y1 + slant, z + deep], [x0, y1, z + deep], [x0, y0, z], [x1, y0 + slant, z], [x1, y1 + slant, z], [x0, y1, z]]) { vertices.push(r3(a), r3(b), r3(c)); colors.push(...[.17, .115, .066].map(v => r3(v * tone * (c > z ? 1 : .5)))); } for (const [a, b, c, d] of [[0, 1, 2, 3], [5, 4, 7, 6], [3, 2, 6, 7], [4, 5, 1, 0], [1, 5, 6, 2], [4, 0, 3, 7]]) indices.push(o + a, o + b, o + c, o + a, o + c, o + d); };
    for (let i = 0; i < 7; i++) { const w = wide / 7; board(-wide / 2 + i * w + .012, -wide / 2 + (i + 1) * w - .012, .24 + .05 * lot(i), 2.5 + .12 * lot(i + 9), 0, .045, .7 + .6 * lot(i + 3)); }
    board(-wide / 2 + .06, wide / 2 - .06, .62, .8, .05, .05, .9, .05 * (lot(20) - .5)); board(-wide / 2 + .06, wide / 2 - .06, 1.94, 2.12, .05, .05, 1.05, .06 * (lot(21) - .5));
    add({ t: 'mesh', p: [x, floor, r3(-s)], vertices, colors, indices, tex: GROVE_PAINTED, solid: false, breakable: 'sign', castShadow: false, grp, nm });
  }

  // ---------------------------------------------------------------------------------------------------- the way down
  // The first line he can ride lies over grass, beside the road, with fruit on it. Nothing happens to whoever falls off it.
  { const { x, from, to } = PRACTICE, at: [number, number, number][] = []; for (let s = from; s <= to; s += 2) at.push([x, r3(floorAt(s) + PIPE.high), s]);
    pipe(at, [0, 4, 8, 12, 16, 20].map(d => from + 1 + d), 'A rail beside the way down', G.end); for (let s = from + 3; s < to - 1; s += 3) fruit(x, s, PIPE.high + 1); }
  // And in the yard two of them side by side, over bare ground. The paper beside them shows how one hops from the one to the other, and fruit hangs
  // where he goes when he does it.
  // Catch the top of each pipe and the fruit between them, even between strokes of lightning.
  for (const { x, from } of TRY) shine(x, 3.8, from + 3, 4.5, '#ffcc92', 11);
  for (const { x, from, to } of TRY) { const posts: number[] = []; for (let s = from + .4; s < to; s += (to - from - .8) / 3) posts.push(s); pipe([[x, PIPE.high, from], [x, PIPE.high, to]], posts, 'A pipe in the yard', G.end); }
  for (let s = TRY[0].from + 3; s < TRY[1].from; s += 2.6) fruit(TRY[0].x, s, PIPE.high + 1); for (let i = 0; i < 4; i++) fruit(TRY[0].x + (TRY[1].x - TRY[0].x) * i / 3, TRY[1].from + .6 + i * 1.5, PIPE.high + 1 + .8 * Math.sin(i / 3 * Math.PI)); for (let s = TRY[1].from + 8.4; s < TRY[1].to - 1; s += 2.6) fruit(TRY[1].x, s, PIPE.high + 1);

  // ---------------------------------------------------------------------------------------------------- 11: ten pipes
  for (const { x, from, to, right } of pipes.plan.rails!) {
    const y = pipes.floor + PIPE.high, posts: number[] = []; for (let v = from + .35; v < to - .2; v += PIPE.foot) posts.push(pipes.from + v); posts.push(pipes.from + to - .35);
    pipe([[x, y, pipes.from + from], [x, y, pipes.from + to]], posts, right ? 'A pipe' : 'A pipe with a wire on it', 100 + pipes.id, right ? {} : { minefieldTrap: pipes.id });
  }

  // ---------------------------------------------------------------------------------------------------- 12 and 15: stumps
  for (const f of [stones, dark]) {
    for (const { x, v, r, right } of f.plan.stones!) if (right) drum(x, f.from + v, r, STUMP.high, 'A stump that holds · wood', 100 + f.id);
    for (let v = 3; v < f.to - f.from; v += 7) for (const x of [-3.6, 3.6]) shine(x, .5, f.from + v + (x > 0 ? 3 : 0), 3.6, GREEN, 9);
  }

  // ---------------------------------------------------------------------------------------------------- 14: pallets
  for (const { x, v } of red.plan.crates!) {
    const s = red.from + v, w = PALLET.wide / 2, corners = [[-w, 0, w], [w, 0, w], [w, 0, -w], [-w, 0, -w], [-w, PALLET.high, w], [w, PALLET.high, w], [w, PALLET.high, -w], [-w, PALLET.high, -w]].flat();
    add({ t: 'mesh', p: [x, red.floor, r3(-s)], vertices: corners, indices: [4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7], tex: 'solid', invisible: true, solidSides: true, edgeGrinding: false, ...GRIP, grp: 100 + red.id, nm: 'A pallet that holds · wood' });
    add({ t: 'crate', kind: 'tnt', p: [x, r3(red.floor + PALLET.high), r3(-s)], grp: 100 + red.id, nm: 'Red is right' });
  }
  for (let v = 4; v < red.to - red.from; v += 7) for (const x of [-4.4, 4.4]) shine(x, .5, red.from + v + (x > 0 ? 3 : 0), 3, GREEN, 9);

  // ---------------------------------------------------------------------------------------------------- 16: the long line, and the giant
  {
    const y = line.floor + LINE.high, grp = 100 + line.id, trunk = line.plan.trunk!;
    for (const { side: x, from, to } of line.plan.lines!) {
      // (the end of the first one, which is broken, bends down into the green: whoever does not leave it in time goes where it goes)
      const last = to > LINE.over, points: [number, number, number][] = [], n = Math.ceil((to - from) / 1.5); for (let k = 0; k <= n; k++) { const v = from + (to - from) * k / n, dip = last ? 0 : Math.max(0, v - to + 2.5) / 2.5; points.push([x, r3(y - .75 * dip * dip), r3(line.from + v)]); }
      const posts: number[] = []; for (let v = from + .4; v < to - (last ? .2 : 3); v += PIPE.foot) posts.push(line.from + v);
      pipe(points, posts, 'A line over the green', grp);
    }
    // Where the first one breaks off hangs a lamp, on the side away from the other.
    set('grovelantern', -3.3, line.from + 25.6, { vr: 2, y: line.floor - .1, grp });
    // A green box stands on the second one, where it is straight: a hop over it, and on to the same line again.
    const over = line.plan.lines![1]; add({ t: 'crate', kind: 'nitro', p: [over.side, r3(y - .75), r3(-(line.from + LINE.over))], grp, nm: 'Across the line' });
    // Between what stays green and what the storm clears: round logs, a step wide.
    for (let v = LINE.bare[0] + .3; v < LINE.bare[1]; v += .62) set('grovecorduroy', 0, line.from + v, { y: r2(line.floor - .04), yaw: Math.round(v * 7) % 2 ? 180 : 0, w: 1.5, grp });
    // The giant. He stands dead beside the road, behind the green. As he sets out it strikes into his foot; what lies in the green goes
    // up in one blow, and he comes over, slowly and then fast, along the line and up to the end of it. Nobody is ever under him: he is
    // down before anybody who set him off can be there.
    {
      const s = line.from + trunk.to, tall = trunk.to - trunk.from, shape = giant(tall), foot: [number, number, number] = [trunk.side, line.floor, -s], fall = { by: 'blast' as const, zone: [trunk.side, line.floor + 1, -(s - 1.6), 5, 4, 5] as [number, number, number, number, number, number], delay: .15, from: { turn: -84, axis: [1, 0, 0] as [number, number, number], pivot: foot }, seconds: 1.05, ease: 'fall' as const, quake: .5, dust: 5 };
      add({ t: 'mesh', p: foot, ...shape, tex: GROVE_PAINTED, edgeGrinding: false, grp, nm: 'A dead giant · wood', cue: fall });
      set('grovegiantfoot', trunk.side, s + .4, { y: line.floor - .1, grp });
      add({ t: 'bolt', p: [trunk.side, line.floor + 1, -(s + .5)], bolt: { high: 150, lean: [26, -40], flash: 1, seconds: 1.3, thunder: 1 }, cue: { by: 'runner', zone: [0, line.floor + 4, -(line.from + 9), 24, 16, 3], quake: .3 }, grp, nm: 'Into the giant' });
    }
    for (let v = 3; v < line.to - line.from; v += 6.5) for (const x of [-5.4, 5.4]) shine(x, .5, line.from + v + (x > 0 ? 3 : 0), 3.6, GREEN, 10);
    for (let i = 0; i < 5; i++) fruit(-1.7 + 3.4 * i / 4, line.from + 17.5 + i * .9, LINE.high + 1 + .9 * Math.sin(i / 4 * Math.PI));
    for (let i = 0; i < 6; i++) fruit(trunk.side, line.from + trunk.from + 3 + i * 2.6, 2);
  }

  // ---------------------------------------------------------------------------------------------------- 17: put out the light
  {
    const grp = 100 + lids.id;
    for (const [i, [x, v]] of LIDS.lamps.entries()) {
      const s = lids.from + v; set('grovebiglamp', x, s, { vr: i, y: lids.floor, grp });
      // (bags right across but for the gap under the lamp: whoever goes through it has understood, and whoever climbs over them gets the dark as well)
      for (let at = x - 2.7; at > -6.6; at -= 2.9) { set('grovebags', at, s + .1, { vr: 0, yaw: 0, y: lids.floor, grp }); stop(at, s + .1, 2.9, .9, 1.2, 0, grp); }
      for (let at = x + 2.7; at < 6.6; at += 2.9) { set('grovebags', at, s + .1, { vr: 0, yaw: 180, y: lids.floor, grp }); stop(at, s + .1, 2.9, .9, 1.2, 0, grp); }
      for (const d of [-1.25, 1.25]) stop(x + d, s, .3, .3, 3, 0, grp);
    }
    // Round logs between its two halves, where he may stand.
    for (let v = 6 * LIDS.deep + .3; v < 6 * LIDS.deep + LIDS.logs; v += .62) set('grovecorduroy', 0, lids.from + v, { y: r2(lids.floor - .04), yaw: Math.round(v * 9) % 2 ? 180 : 0, grp });
  }

  // ---------------------------------------------------------------------------------------------------- 18: the doors
  {
    const grp = 100 + doors.id, floor = doors.floor, W = DOORS.pier / 2 + .02, D = DOORS.deep / 2;
    for (const { v, right } of doors.plan.walls!) {
      const s = doors.from + v; set('grovedoors', 0, s, { y: floor, grp });
      for (const x of [-DOORS.wide, 0, DOORS.wide]) {
        add({ t: 'wall', p: [x, floor - .2, r3(-s)], s: [DOORS.pier, DOORS.high + .2, DOORS.deep], invisible: true, containment: true, grp, nm: 'A pier' });
        // (its edge is a wedge that nobody sees: who comes at a slant slides into a door, not into a wall)
        add({ t: 'coastwall', p: [0, floor - 1, 0], pts: [[x - W, -(s + D)], [x - W, -(s - D)], [x, -(s - D - 2.6)], [x + W, -(s - D)], [x + W, -(s + D)]].map(([a, b]): [number, number] => [r3(a), r3(b)]), w: .1, rise: 5, grp, nm: 'Edge of a pier' });
      }
      add({ t: 'wall', p: [0, floor + 2.75, r3(-s)], s: [13.4, .9, DOORS.deep], invisible: true, containment: true, grp, nm: 'What lies on the piers' });
      for (const [lane, x] of DOORS.lanes.entries()) planks(x, s, floor, lane * 5 + Math.round(v), grp, `${lane === right ? 'The door' : 'A door with green behind it'}`);
      for (const [lane, x] of DOORS.lanes.entries()) if (lane !== right) shine(x, .5, s + 1.2, 3.2, GREEN, 7);
      // It lightens behind each wall as he comes to it: the doors stand black against it.
      add({ t: 'bolt', p: [6, floor + 2, -(s + 34)], bolt: { high: 140, lean: [-20, -30], flash: .8, seconds: .9, thunder: .7 }, cue: { by: 'runner', zone: [0, floor + 5, -(s - 29), 26, 18, 3] }, grp, nm: 'Behind the wall' });
    }
    // Fruit on the way from one right door to the next, and boxes well beside it: there is time to fetch them, and no more.
    for (const [v, x] of [[14, -1.2], [20, -1.4], [26, -1.5], [54, .8], [60, 2.2], [66, 3.6], [93, 3.6], [98, 2.6], [103, 1.8]]) fruit(x, doors.from + v);
    // Between successive blasts, far enough out that the wave cannot take the boxes for him after he banks the next checkpoint.
    for (const [v, x] of [[22.3, 5.6], [57.3, -5.6], [94.9, -5.6]]) {
      boxes(x, doors.from + v, [[0, 0, 0], [0, 0, 1.05]], 'Well beside the way');
      shine(x * .8, 3.4, doors.from + v - 1.5, 4.5, '#ffbd84', 10);
    }
    // The road goes up behind him: deep charges along its middle, one after another, at eleven metres in the second. Lightning into a bundle on
    // the bank ahead of him starts it, and a cord carries it back under the road to where it begins.
    const row: NonNullable<MinefieldData['charges']> = [], at = (x: number, v: number, up = 0): [number, number, number] => [x, r3(floor + up), r3(-(doors.from + v))];
    const bank = halfAt(doors.from + 14) + 5.1, up = landAt(bank, doors.from + 14) - floor; // Clear of the rider collecting the first pair.
    row.push({ p: at(bank, 14, up + .07), kind: 'nitro', show: .7, wake: r3(Math.hypot(bank, 12.6)) }, { p: at(bank, 15.6, up), deep: true, patch: 1 }); for (let v = -6; v < 122; v += 5) row.push({ p: at(0, v), deep: true, ...(v === -6 ? { patch: 1 } : {}) });
    side(WAVE_FIELD, [doors.from - 8, doors.to], floor, row, { fuse: .2, ripple: .14, blast: 5, shove: 0 });
    add({ t: 'bolt', p: [bank, r3(floor + up), r3(-(doors.from + 14))], bolt: { high: 120, lean: [30, -24], flash: 1, seconds: 1, thunder: 1 }, cue: { by: 'runner', zone: [0, floor + 4, -(doors.from + 1), 24, 16, 2], quake: .4 }, grp, nm: 'Into the bank' });
    // And on either hand, ahead of him and out of his reach, what else was laid there.
    const beside: NonNullable<MinefieldData['charges']> = []; for (let v = 22, i = 0; v < 122; v += 8, i++) for (const x of [-1, 1]) { const s = doors.from + v + (x > 0 ? 3 : 0), px = x * (halfAt(s) + 2.8); beside.push({ p: [r2(px), r2(landAt(px, s) + .07), r2(-s)], kind: 'nitro', show: .5, wake: 19, tilt: lieOf(px, s) }); }
    side(BESIDE_FIELD, [doors.from, doors.to], floor, beside, { fuse: .3, ripple: .3, blast: 1.5, shove: 0 });
    for (let v = -30; v < 120; v += 10) shine(0, 6.4, doors.from + v, 6.6, '#ffbd84', 15);
    add({ t: 'checkpoint', p: [-1.3, floor, -(doors.from - DOORS.runUp)], grp, nm: `Before ${doors.name}` });
  }

  // ---------------------------------------------------------------------------------------------------- 19: the jump
  {
    const grp = 100 + leap.id, lip = leap.from + LEAP.flat + LEAP.slab;
    // (it stands where he comes from the last wall at full speed: he takes it by riding through)
    add({ t: 'checkpoint', p: [0, leap.floor, r3(-(leap.from + 5))], grp, nm: `Before ${leap.name}` });
    // (the ground is a skin: behind the far edge there is a body, or whoever comes down a hand short of it would fall behind the road)
    add({ t: 'platform', p: [0, r3(floorAt(LAST + .5) - .04 - LEAP.deep / 2), r3(-(LAST + 3))], s: [22, LEAP.deep, 5.9], invisible: true, edgeGrinding: false, grp, nm: 'The far edge · stone' });
    // A rider who hits the far wall can tumble through the Nitro while protected. The foot of the wall is still a pit after it blows.
    add({ t: 'pit', p: [0, leap.floor - LEAP.deep - .15, r3(-(LAST - .5))], s: [13, 1, 1], invisible: true, grp, nm: 'Foot of the far wall' });
    for (let i = 0; i < 8; i++) { const u = i / 7; fruit(0, lip + 2 + 17 * u, 2.6 + 4.4 * 4 * u * (1 - u) * .62 + (lip + 2 + 17 * u > lip ? LEAP.deep : 0)); }
    for (let w = 4; w < LEAP.flat + LEAP.slab + 2; w += 8.6) shine(0, 6.4, leap.from + w, 6.6, '#ffbd84', 15);
    for (const x of [-4.2, 0, 4.2]) for (const d of [4, 10.5, 17]) shine(x, .8, lip + d, 3.4, GREEN, 11);
    // Fires at either end of the hole, on both hands: so wide is it, and so far.
    for (const s of [lip - 1.5, LAST + 2]) for (const x of [-1, 1]) fire('drum', x * 6.3, s);
    add({ t: 'checkpoint', p: [-2.3, floorAt(LAST + 26), -(LAST + 26)], grp: G.end, nm: 'On the far side' });
  }

  // ---------------------------------------------------------------------------------------------------- the last hundred metres
  // Nothing is asked of him any more. What is left in the ground goes up on either hand, ahead of him, as it did on the way down.
  {
    const charges: NonNullable<MinefieldData['charges']> = [];
    for (let i = 0; i < 7; i++) { const s = LAST + 17 + i * 8.6; for (const x of [-1, 1]) { const px = x * (halfAt(s) + 2.7 + .5 * (i % 2)); charges.push({ p: [r2(px), r2(landAt(px, s) + .07), r2(-s)], show: .5, wake: 24, tilt: lieOf(px, s) }); } }
    side(LAST_FIELD, [LAST + 6, MOUTH - 2], floorAt(LAST + 40), charges, { fuse: .35, ripple: .3, blast: 1.5, shove: 0 });
    for (let s = LAST + 8; s < MOUTH; s += 12) shine(0, 6.2, s, 4.6, '#ffbd84', 14);
    const floor = floorAt(MOUTH + 4); set('grovetunnel', 0, MOUTH, { y: floor, grp: G.end });
    for (const { centre: [x, y, z], size, yaw = 0 } of TUNNEL.solid) add({ t: 'wall', p: [r3(x), r3(floor + y - size[1] / 2), r3(-MOUTH + z)], s: [...size], yaw, invisible: true, containment: true, grp: G.end, nm: 'The rock' });
    // Whoever comes at it from the side is led in: along a wall of this kind he slides, against a post he would stand still.
    for (const q of [-1, 1]) add({ t: 'coastwall', p: [0, floor - 1, 0], pts: [[q * 5.4, -(MOUTH - 5)], [q * 2.75, -(MOUTH - .4)], [q * 2.75, -(MOUTH + 1.4)], [q * 3.4, -(MOUTH + 5)]].map(([x, z]): [number, number] => [r3(x), r3(z)]), w: .3, rise: 5, grp: G.end, nm: 'Into the mouth' });
    for (const x of [-1, 1]) fire('drum', x * 5, MOUTH - 6);
    for (const d of [6, 14, 23]) shine(0, 4.6, MOUTH + d, 4.2 - d * .09, '#ffb060', 13);
    // The camera spine misses the tunnel by 21 m. A spin reaches the switch just inside the wide arch, clear of the run through.
    box('nitrobang', 3.35, MOUTH + 3.1, 'Clear the Nitro on the long line');
    add({ t: 'gate', p: [0, floor, -GATE], invisible: true, w: 4, grp: G.end, nm: 'Into the mountain' });
  }

  // ---------------------------------------------------------------------------------------------------- the camps
  // 11: the yard of the works. The paper beside it says how one gets on a line, and from one to the next.
  add({ t: 'checkpoint', p: [2.4, 0, -(FOOT + 3)], grp: G.end, nm: 'At the foot of the hill' });
  clue(34, FOOT + 12, -(halfAt(FOOT + 12) + 1.4), G.camp);
  boxes(6.6, FOOT + 9, PYRAMID, 'In the yard of the works'); boxes(-6, FOOT + 27, WALL(3, 2), 'Beside the track'); boxes(4.8, FOOT + YARD + 21, ROW(2), 'Before the pipes'); box('tnt', 6.6, FOOT + 12.6, 'Before the pile');
  // 12 to 16: a pile where the road begins to turn, and a pair before the hall. So he follows the boxes round the bend.
  boxes(-5, after(11, 7.4), WALL(3, 2), 'Behind the pipes'); boxes(4.8, after(11, 19), PYRAMID, 'In the bend'); boxes(-4.8, after(11, 25.6), ROW(2), 'Before the green');
  boxes(4.6, after(12, 7), WALL(2, 2), 'On dry ground'); boxes(-5, after(12, 17.6), PYRAMID, 'By the store'); box('multihit', 4.9, after(12, 21), 'Worth a stop'); boxes(4.7, after(12, 26), ROW(2), 'Before the planks');
  boxes(-4.8, after(13, 6.6), PYRAMID, 'Off the loading floor'); boxes(5, after(13, 18), WALL(3, 2), 'In the bend'); box('tnt', 5, after(13, 14.6), 'Before the pile'); boxes(-4.8, after(13, 26), ROW(2), 'Before the pond');
  boxes(4.8, after(14, 8), WALL(2, 3), 'Behind the pond'); boxes(-5, after(14, 20), PYRAMID, 'Where the trees begin'); boxes(4.8, after(14, 27.4), ROW(2), 'Before the dark'); box('multihit', -5, after(14, 12), 'Worth a stop');
  const clearing = after(dark.id, 3);
  add({ t: 'checkpoint', p: [2.4, r2(floorAt(clearing)), -clearing], grp: 100 + dark.id, nm: `After ${dark.name}` });
  boxes(-5, after(15, 9), WALL(3, 2), 'Burnt at the edges'); boxes(4.9, after(15, 19), PYRAMID, 'In the burnt wood'); boxes(-4.8, after(15, 26), ROW(2), 'Before the long line');
  boxes(4.8, after(16, 7.4), PYRAMID, 'Behind the long line'); boxes(-4.9, after(16, 16), WALL(3, 2), 'Where the rock begins'); box('life', -4.9, after(16, 11.6), 'Before a long ride');
}

import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import { hang, onGround } from '../../parkKit/pictures';
import type { Zone } from '../../parkKit/plan';
import { painted, stripe } from '../../parkKit/shore';
import { surface, type Surface } from '../../parkKit/surfaces';
import { EAST_COAST, FINALS, RIVER, SEA, STANDS, Y, bank } from './lines';
import { podium, stands } from './props/event';
import { STEPS, type Site } from './site';

// THE ARENA: the river's east basin (its walls belong to the river's one lip), the deck of the finals beside it, and its stands.
//
// It hangs on one axis. The river's east arm runs into the finals wall and has thrown up THE CROWN there, nine metres over its bed;
// hands carry that line on: over the Crown, down its back, over the deck and up through a cut in the grandstand to the crest of the
// gallery's third wave, under a shell as wide as the cut. Beside it the stands open like two wings, with one long ledge at their
// feet. A coral lane marks each way that comes down from the gallery and goes over the coping.

/** The axis (z); half the width of the cut through the stands. A coral lane is so wide to each side. */
const AXIS = -24, CUT = 4.5, LANE = 2.4, DOOR = 9.5;
/** The gallery's western edge, where the flights begin, and the height the road through the stands begins at: half way up the wave the gallery makes there. */
const WEST = 94.7, HEAD = Y.second + .5;
/** One step for every flight here: as steep as the rows of the stands beside it (31 degrees). */
const STEP = { rise: (Y.second - Y.bank) / 27, run: .395, steps: 27 };
/** The long ledge at the feet of the stands: its edge, how deep and how high it is, and the three lengths of it (from the south). */
const LEDGE = { x: STANDS.x, deep: .95, y: Y.bank + 1.05, parts: [[5.5, -5.5], [-8.5, -19.5], [-28.5, -39.5]] } as const;
/** The bend at its northern end: it throws its rider into the mouth of the finals, and takes up who comes out of it. */
const BEND = { r: 8.5, turn: 45 };
/** The stands: rows of .75 x 1.25 m behind the ledge. */
const ROWS = { front: LEDGE.x + LEDGE.deep, run: 1.25, depth: 1.6 + 7 * 1.25 };

/** The deck is level, and comes up to the Crown as a hip: longer on the axis than before the stands. */
const hip = (x: number, q: number): number => { if (q > 0 || q < -46) return Y.bank; const e = C.reach(RIVER, x, q); return C.lerp(e.y, Y.bank, C.ramp(e.distance, 2.4, C.lerp(9, 10, C.ramp(Math.abs(q - AXIS), 9, 4)))); };
const laid = (c: Curve): Curve => C.lift(c, (_, p) => hip(p[0], p[2]));
/** A straight line from the south to the north, at one height. */
const north = (x: number, y: number, s: number, n: number): Curve => C.straight([x, y, s], [x, y, n], 60);

export function arena({ plan }: Site): void {
  const z = plan.zone('Arena');
  deck(z); royalRoad(z); grandstand(z); grandstandSteps(z); northEnd(z); southDeck(z); lights(z);
}

/** Under the joint between the gallery's edge, which is bent, and what is laid straight against it: stone shines through there, and not the sea. */
const joint = (z: Zone, q: number, width: number, y: number): void => stripe(z, 'Joint', 'stone-pale', C.straight([WEST + .03, y, q - width / 2], [WEST + .03, y, q + width / 2], 1e3), .22, -.03);

/** THE DECK. A half sun lies on it where it rises to the Crown; the two coral lanes run over it to the coping. */
function deck(z: Zone): void {
  const coast = EAST_COAST, end = coast.points[coast.points.length - 1], lip = bank([71.9, -59.5], [58.2, 22.7]);
  const a = C.corner(lip, [72.5, -42.4]), b = C.corner(lip, [72.5, -6.1]), mid = (a[2] + b[2]) / 2, half = (b[2] - a[2]) / 2, start = 74.6;
  const rim = (q: number): Point => [72.5 + 9.9 * Math.sqrt(Math.max(0, 1 - ((q - mid) / half) ** 2)), 0, q], edge = [AXIS - LANE, AXIS + LANE] as const;
  const turns = Array.from({ length: 21 }, (_, i) => mid - half * Math.cos((i + 1) / 22 * Math.PI)).filter(q => edge.every(e => Math.abs(q - e) > .7));
  const sun = laid({ closed: false, points: [a, ...[...turns, ...edge].sort((p, q) => p - q).map(rim), b] });
  const lanes = [...edge.map(q => C.curve([[start, 0, q], [77.2, 0, q], [79.8, 0, q], rim(q), [83.8, 0, q]])), ...[DOOR - LANE, DOOR + LANE].map(q => C.curve([[start, 0, q], [84.6, 0, q]]))].map(laid);
  const starts = [AXIS, DOOR].map(q => laid(C.straight([start, 0, q - LANE], [start, 0, q + LANE], 2.4))), within = (x: number, q: number): boolean => q > a[2] && q < b[2] && x < rim(q)[0];
  // (no floor inside the closed bodies that stand on it: the stands, the road and the stairs between them, the bastion)
  const inside = [...LEDGE.parts.map(([from, to]) => [ROWS.front + .05, ROWS.front + ROWS.depth, from - .55, to + .55]), [87.4, 93.5, AXIS + CUT + .45, AXIS - CUT - .45], [86, 92.9, DOOR + 2.8, 5.05], [86, 93.5, -5.05, -8.95], [84.5, 93.5, FINALS.south + 5.95, FINALS.south + 1]];
  const holes = inside.map(([x0, x1, s, n]) => C.plot([x0, Y.bank, n], [x1, Y.bank, n], [x1, Y.bank, s], [x0, Y.bank, s]));
  // (rock: its rise to the Crown is ground to roll over, not a wall that a slow board stops on)
  painted(z, 'Finals deck', C.plot(lip, [58.2, Y.bank, 26], [70, Y.bank, 26], [84, Y.bank, 26], end, coast), holes, { rock: true, spacing: (x, q) => x > 84 || q < -46 || q > -2 ? 7 : q < AXIS - LANE ? (q > -41 && x < 83 ? .95 : 1.8) : 2.6, finest: .95, lines: [sun, ...lanes, ...starts], relief: hip },
    (x, q) => x > start && x < WEST && Math.min(Math.abs(q - AXIS), Math.abs(q - DOOR)) < LANE ? 'coral' : within(x, q) ? 'sun-floor' : 'promenade');
  for (const l of lanes) stripe(z, 'Lane', 'white', l, .3);
  for (const q of [AXIS, DOOR]) stripe(z, 'Lane', 'white', laid(C.straight([start, 0, q - LANE - .15], [start, 0, q + LANE + .15], 2.4)), .3);
  onGround(z, 'Lane arrow', 'mark-arrow', [78.2, Y.bank, DOOR], 270, { wide: 2, tall: 2.8 });
  // (from the end of East road 2 to the long ledge)
  onGround(z, 'Way to the ledge', 'mark-flow', [81.3, Y.bank, 18.2], 270, { wide: 9, tall: .9 });
  z.face('East sea wall', 'stone', coast, SEA - 1.5, 'left');
  // (and round its northern corner to the lip, where the flank of the wave stands against it)
  z.face('East sea wall', 'stone', C.curve([lip.points[0], coast.points[0]]), SEA - 1.5, 'left');
}

/** THE ROYAL ROAD: down from the crest of the gallery's wave between the stands, and the great shell over its head. */
function royalRoad(z: Zone): void {
  const line = (s: number, n: number): Curve => north(WEST, HEAD, s, n); joint(z, AXIS, 2 * CUT, HEAD);
  for (const [s, n, paint, open] of [[AXIS + CUT, AXIS + LANE, 'sun', ['last']], [AXIS + LANE, AXIS - LANE, 'coral', ['first', 'last']], [AXIS - LANE, AXIS - CUT, 'sun', ['first']]] as const)
    P.ramp(z, 'Royal road', paint, line(s, n), { down: 'left', to: Y.bank, steepest: 38, foot: 5, crown: 3.2, coping: false, side: 'stone-pale', open });
  z.face('Royal road back', 'stone-pale', line(AXIS + CUT, AXIS - CUT), Y.bank, 'right');
  for (const k of [-1, 1]) {
    const q = AXIS + k * 5.3;
    z.box('Gate foot', { top: 'trim', side: 'stone-pale' }, [94.12, q], [1.12, 1.56], Y.second + .8, Y.bank);
    z.turned('Gate', 'carved', [94.12, q], [[.4, 0], [.3, 5.4], [.42, 5.5], [.42, 5.85], [0, 6.05]], { y: Y.second + .8, sides: 8 });
  }
  slab(z, 'Gate beam', 'navy', [93.91, 94.33], [AXIS - 5.8, AXIS + 5.8], 15.5, 14.9);
  shell(z, 'Gate shell', 'awning-yellow', [94, 15.3, AXIS], { half: 5.7, long: 6.4, tilt: 98, dish: .8 });
  z.tube('Gate shell', 'cream', C.curve([[93.9, 15.9, AXIS], [93.5, 15.9, AXIS]]), 1.72, { sides: 20, solid: false }); z.put('Gate shell', 'navy', plate([93.46, 15.9, AXIS], 270, 1.5), { solid: false, shadow: false });
  hang(z, 'Gate emblem', 'emblem', [93.42, 14.6, AXIS], 270, { wide: 2.6, tall: 2.6 });
}

/** A squared body that is closed all round (it is seen from below): from and to in x and z, its top and its base. */
function slab(z: Zone, name: string, paint: string, [x0, x1]: readonly [number, number], [q0, q1]: readonly [number, number], top: number, base: number, solid = false): void {
  const w = (x1 - x0) / 2, x = (x0 + x1) / 2; z.loft(name, paint, C.curve([[x, top, q0], [x, top, q1]]), [[w, base - top], [w, 0], [-w, 0], [-w, base - top]], { capPaint: paint, solid });
}
/** A great scallop of striped cloth, open to the west: its hinge, how wide it is to each side, how long, how far up from level it stands, and how hollow it is. */
function shell(z: Zone, name: string, paint: string, [x, y, q]: Point, o: { half: number; long: number; tilt: number; dish: number }): void {
  const s = surface(), stripes = 9, n = stripes * 2, tilt = o.tilt * Math.PI / 180, at = (c: number, k: number): Point => {
    const a = (c / n - .5) * Math.PI * .98, r = k * (c % 2 ? 1.07 : 1) / Math.hypot(Math.sin(a) / o.half, Math.cos(a) / o.long), up = r * Math.cos(a), h = o.dish * k * k * Math.cos(a) ** 2;
    return [x - up * Math.cos(tilt) - h * Math.sin(tilt), y + up * Math.sin(tilt) - h * Math.cos(tilt), q + r * Math.sin(a)];
  };
  for (let c = 0; c < n; c++) for (const [k0, k1] of [[.05, .55], [.55, 1]] as const) for (const back of [false, true]) {
    const four = [at(c, k0), at(c + 1, k0), at(c + 1, k1), at(c, k1)], e = [1, 3].map(i => four[i].map((v, j) => v - four[0][j])), v = [e[0][1] * e[1][2] - e[0][2] * e[1][1], e[0][2] * e[1][0] - e[0][0] * e[1][2], e[0][0] * e[1][1] - e[0][1] * e[1][0]], l = Math.hypot(...v) || 1, first = s.positions.length / 3, side = back ? -1 : 1;
    four.forEach((p, i) => { s.positions.push(...p); s.normals.push(...v.map(w => w / l * side)); s.uvs.push(Math.floor(c / 2) % 2 * .64, i < 2 ? k0 : k1); });
    s.indices.push(...(back ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]).map(i => first + i));
  }
  z.put(name, paint, s, { solid: false });
}
/** A round plate that looks to a bearing. */
function plate([x, y, q]: Point, faces: number, r: number, n = 20): Surface {
  const f = P.bearing(faces), s = surface(), add = (u: number, v: number): void => { s.positions.push(x + f[1] * u, y + v, q - f[0] * u); s.normals.push(f[0], 0, f[1]); s.uvs.push(u, v); };
  add(0, 0); for (let i = 0; i < n; i++) { add(r * Math.cos(i / n * 2 * Math.PI), r * Math.sin(i / n * 2 * Math.PI)); s.indices.push(0, i + 1, (i + 1) % n + 1); }
  return s;
}

/** A ledge along its edge (from the south to the north, its rider to the west of it), as deep as the line behind it: pale on top, the edge that is ground yellow.
 * (It falls by a finger's breadth to its back: there the lip of the stands lies over it.) */
function ledge(z: Zone, name: string, edge: Curve, back: number): void {
  const p = edge.points, y = p[0][1], low = y - .015, inner = C.offset(edge, .26, 'right').points.map(q => [Math.min(q[0], back), q[1], q[2]] as Point), n = p.length - 1;
  z.ground(name, 'cream', C.curve([...inner, [back, low, p[n][2]], [back, low, p[0][2]]], true), [], { spacing: 9 });
  z.loft(name, 'yellow', edge, [[.26, 0], [0, 0], [0, -.16]], { closed: false });
  z.face(name, 'navy', C.lift(edge, y - .16), Y.bank, 'left');
  z.face(name, 'navy', C.curve([p[n], inner[n], [back, low, p[n][2]]]), Y.bank, 'left'); z.face(name, 'navy', C.curve([[back, low, p[0][2]], inner[0], p[0]]), Y.bank, 'left');
  z.rail(edge, { bare: true });
}
/** A ledge that comes down beside steps: pale on top, yellow at the edges that are ground. */
function hubba(z: Zone, name: string, line: Curve, width: number, base: number, edges: readonly C.Side[] = ['left', 'right'], side = 'stone-pale'): void {
  const w = width / 2, [r, l] = (['right', 'left'] as const).map(e => edges.includes(e) ? 'yellow' : 'cream');
  z.loft(name, [side, r, r, 'cream', l, l, side, side], line, (_, q) => { const b = base - q[1]; return [[w, b], [w, -.16], [w, 0], [w - .22, 0], [.22 - w, 0], [-w, 0], [-w, -.16], [-w, b]]; }, { capPaint: side });
  for (const s of edges) z.rail(C.offset(line, w, s), { bare: true });
}

/** THE GRANDSTAND: a wing on each side of the road, the southern one cut once more by the crowd's own stair, and THE LONG LEDGE. */
function grandstand(z: Zone): void {
  const colours = [['coral', 'yellow'], ['navy', 'coral'], ['coral', 'navy']], cloths = ['teal', 'coral', 'yellow', 'teal', 'teal', 'yellow'];
  LEDGE.parts.forEach(([s, n], k) => {
    stands(z, 'Grandstand', north(ROWS.front, Y.bank, s - .5, n + .5), { side: 'right', body: 'pale', base: Y.bank + .06, run: ROWS.run, colours: colours[k], aisles: 1, grind: false });
    // (its end walls run down with its rows: each is a hubba, but for the one beside the bastion)
    for (const q of k < 2 ? [s - .25, n + .25] : [s - .25]) z.rail(C.curve([[ROWS.front + ROWS.depth - 1.2, Y.bank + C.lerp(1.35, 7.6, 1 - 1.2 / ROWS.depth), q], [ROWS.front, Y.bank + 1.35, q]]), { bare: true });
    const { x, y } = LEDGE, from = n + BEND.r * Math.sin(BEND.turn * Math.PI / 180), long = k < 2 ? s - n : s - from;
    const edge = k < 2 ? north(x, y, s, n) : C.curve([[x, y, s], ...Array.from({ length: 8 }, (_, i): Point => { const a = i / 7 * BEND.turn * Math.PI / 180; return [x - BEND.r * (1 - Math.cos(a)), y, from - BEND.r * Math.sin(a)]; })]);
    ledge(z, 'Long ledge', edge, ROWS.front);
    const boards = Math.floor(long / 3.6); for (let i = 0; i < boards; i++) hang(z, 'Long ledge board', `board-${(i + k * 2) % 6 + 1}`, [x, Y.bank + .06, C.lerp(s, s - long, (i + .5) / boards)], 270, { wide: 3.2, tall: .8 });
    // a floor over the gap between its back and the gallery, and a pennant on each of the masts its shells are stayed from
    const back = ROWS.front + ROWS.depth + .2; z.box('Grandstand back', { top: 'terrace', side: 'stone-pale' }, [(back + WEST) / 2, (s + n) / 2], [WEST - back, s - n], Y.second + .5, Y.second - .5); joint(z, (s + n) / 2, s - n, Y.second + .5);
    for (const t of [.25, .75]) flag(z, [ROWS.front + ROWS.depth + 1.27, Y.bank + 11.1, C.lerp(s - .5, n + .5, t)], cloths[k * 2 + (t > .5 ? 1 : 0)]);
  });
  P.stairs(z, 'Crowd stair', { at: [WEST - .02, -7], top: Y.second, way: 270, width: 3, ...STEP, paint: STEPS });
  z.box('Grandstand buttress', { top: 'terrace', side: 'stone-pale' }, [94.75, -4.9], [2.4, 1.3], 6.2, -1.5); // (the ledge behind the stands is narrower than he is here) joint(z, -7, 3, Y.second);
}
/** A long pennant on a pole that goes on from the top of a mast: the trade wind blows it to the north-west. */
function flag(z: Zone, [x, y, q]: Point, colour: string, up = 3.6, long = 3.3): void {
  const at = (l: number, h: number): Point => [x - .06 - l * .72, y + up + h, q - l * .69];
  z.tube('Flag pole', 'bamboo', C.curve([[x, y, q], [x, y + up, q]]), .06, { sides: 5, solid: false });
  z.quad('Flag', `pennant-${colour}`, [at(0, -1.3), at(long, -1), at(long, -.6), at(0, -.06)]);
}

/** THE GRANDSTAND STEPS, from the gallery's door down to the round end of the bowl, with a coral runner. */
function grandstandSteps(z: Zone): void {
  const flight = (q: number, width: number, coral = false) => P.stairs(z, 'Grandstand steps', { at: [WEST - .02, q], top: Y.second, way: 270, width, ...STEP, paint: coral ? { tread: 'coral', riser: 'awning-coral', side: 'stone-pale' } : STEPS });
  const s = flight(DOOR, LANE * 2, true); for (const k of [-1, 1]) flight(DOOR + k * (3 + LANE) / 2, 3 - LANE); joint(z, DOOR, 6, Y.second);
  for (const side of [-1, 1]) { const [a, b] = [s.at(0, side * 3.5, .5), s.at(s.run, side * 3.5, .5)]; hubba(z, 'Grandstand hubba', C.curve([a, [b[0], s.y + .5, b[2]], [b[0] - .7, s.y + .5, b[2]]]), 1, Y.bank, side > 0 ? ['left'] : ['left', 'right']); }
  P.handrail(z, s, 0, { over: .9, before: .3, after: .9, paint: 'rail-navy' });
  // the winners' colours on its sunlit wall, each longer than the last
  for (const [paint, at] of [['teal', 89.3], ['coral', 91.1], ['yellow', 92.9]] as const) banner(z, paint, at, .62, Y.second + .5 - (WEST - at + .72) * .6 - .3, Y.bank + 1.7, DOOR + 4);
}
/** A long swallow-tailed cloth on a wall that looks to the south, under a bar: its middle, half its width, its top, its tails, the wall. */
function banner(z: Zone, paint: string, x: number, half: number, top: number, low: number, wall: number): void {
  const cloth = (name: string, colour: string, inset: number, lift: number): void => {
    const s = surface(); for (const [u, y] of [[-half, top], [half, top], [half, low], [0, low + .5], [-half, low]]) { const px = x + C.clamp(u, inset - half, half - inset); s.positions.push(px, y + (y === top ? -inset : inset * 1.6), wall + lift); s.normals.push(0, 0, 1); s.uvs.push(px, y); }
    s.indices.push(0, 4, 3, 0, 3, 1, 1, 3, 2); z.put(name, colour, s, { solid: false, shadow: false });
  };
  cloth('Banner', 'cream', 0, .05); cloth('Banner', paint, .13, .07);
  z.box('Banner bar', { top: 'timber', side: 'timber' }, [x, wall + .07], [half * 2 + .3, .14], top + .1, top - .06, { solid: false });
}

/** THE NORTH END: a hubba runs down beside the steps of the finals; between it and the stands the score tower on its bastion. */
function northEnd(z: Zone): void {
  const edge = FINALS.south, slope = 6.4 / 28 / .31, top = (x: number): number => Y.second + .5 - (FINALS.west - x) * slope, X = 86.4, Q = edge + 3.22, up = Y.second;
  hubba(z, 'Finals hubba', C.curve([[FINALS.west, top(FINALS.west), edge + .48], [80.8, top(80.8), edge + .48], [80.2, top(80.8), edge + .48]]), .9, Y.bank, ['right']);
  // (its floor goes on to the gallery and to the platform of the finals: from there one hops on to the hubba)
  z.box('Bastion', { top: 'terrace', side: 'trim' }, [89.5, Q], [10.36, 4.56], up, up - .32); z.box('Bastion', { top: 'trim', side: 'stone-pale' }, [89.5, Q], [10.36, 4.56], up - .32, Y.bank);
  z.box('Bastion', { top: 'terrace', side: 'stone-pale' }, [(FINALS.west + WEST) / 2, edge + .47], [WEST - FINALS.west - .02, .94], up, Y.bank);
  // the tower: a shaft with a course at its foot and at its head, a lantern under a striped roof, a clock to the south, the board to the west
  const box = (paint: string, wide: number, from: number, to: number, crown = paint): void => { z.box('Score tower', { top: crown, side: paint }, [X, Q], [wide, wide], up + to, up + from); };
  box('trim', 3.2, 0, .4); box('navy', 2.7, .4, 6); box('band', 2.7, 6, 6.6); slab(z, 'Score tower', 'trim', [X - 1.65, X + 1.65], [Q - 1.65, Q + 1.65], up + 6.95, up + 6.6);
  for (const i of [-1, 1]) for (const j of [-1, 1]) z.box('Score tower', { top: 'timber', side: 'timber' }, [X + i * 1.3, Q + j * 1.3], [.22, .22], up + 8.4, up + 6.95);
  z.turned('Score tower roof', 'awning-coral', [X, Q], [[2.62, 0], [.1, 1.9], [0, 1.9]], { y: up + 8.4, sides: 4, from: 45, to: 405, solid: false });
  z.put('Score tower roof', 'dark', { ...plateau([X, up + 8.4, Q], 1.85) }, { solid: false });
  flag(z, [X, up + 10.2, Q], 'coral', 3.6, 4.2);
  slab(z, 'Score board', 'yellow', [X - 1.8, X - 1.3], [Q - 2.6, Q + 2.6], up + 5.6, up + 2.8);
  hang(z, 'Score board', 'score-board', [X - 1.8, up + 3, Q], 270, { wide: 4.8, tall: 2.4 });
  for (const k of [-1, 1]) {
    slab(z, 'Speaker', 'coral', [X - 2, X - 1.3], [Q + k * .72 - .63, Q + k * .72 + .63], up + 2.5, up + .75);
    for (const [paint, r, y, o] of [['cream', .5, 1.35, .04], ['dark', .4, 1.35, .07], ['cream', .27, 2.12, .04], ['dark', .19, 2.12, .07]] as const) z.put('Speaker', paint, plate([X - 2 - o, up + y, Q + k * .72], 270, r, 12), { solid: false, shadow: false });
  }
  for (const [paint, r, o] of [['yellow', 1.12, .02], ['cream', .96, .05]] as const) z.put('Clock', paint, plate([X, up + 4.6, Q + 1.35 + o], 180, r), { solid: false, shadow: false });
  for (const [turn, long, w] of [[122, .8, .09], [-38, .52, .12]] as const) { const a = turn * Math.PI / 180, [c, s] = [Math.cos(a), Math.sin(a)], at = (u: number, v: number): Point => [X + c * u - s * v, up + 4.6 + s * u + c * v, Q + 1.43]; z.quad('Clock', 'navy', [at(-.14, -w / 2), at(long, -w / 2), at(long, w / 2), at(-.14, w / 2)], { shadow: false }); }
  // what grows at the foot of its wall: no higher than the board, which is read from the bowl
  z.palm([82.8, Y.bank, -41.9], 6.2, 225); z.palm([83.7, Y.bank, -40.6], 4.8, 160);
  for (const [x, q, kind, size] of [[83.9, -42.7, 'broadleaf', 1.2], [83, -40.6, 'fern', 1.1], [82.2, -41.2, 'flowers', .9]] as const) z.plant(kind, [x, Y.bank, q], size);
}
/** A square lid seen from below. */
function plateau([x, y, q]: Point, half: number): Surface {
  const s = surface(); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { s.positions.push(x + i * half, y, q + j * half); s.normals.push(0, -1, 0); s.uvs.push(i, j); }
  s.indices.push(0, 1, 2, 0, 2, 3); return s;
}

/** THE SOUTH DECK, where those wait who ride next: the podium before the steps' sunlit wall. Its front is one line, from third over first to second. */
function southDeck(z: Zone): void {
  // (it ends short of x 86: whoever comes down East road 2 rolls out past it)
  const wide = 2.55, [x, q, half] = [93.72 - 1.5 * wide - .02, 15.2, 1.66], at = (h: number): number => Y.bank + h, E = x + wide / 2, W = x - wide / 2;
  podium(z, 'Podium', [x, Y.bank, q, 180], { shell: null, grind: false, wide });
  for (const [from, to, low, name] of [[E + 1.25, E, .55, 'Podium step 3'], [W - .7, W, .85, 'Podium step 2']] as const)
    z.loft(name, ['yellow', 'tread', 'yellow', 'tread'], C.curve([[from, at(low) + .005, q], [to, at(1.2), q]]), (_, p) => [[half, at(low) - p[1]], [half, 0], [-half, 0], [-half, at(low) - p[1]]], { capPaint: 'yellow' });
  for (const [px, pz, kind, size] of [[92.4, 24.6, 'broadleaf', 1.5], [91.5, 25.5, 'fern', 1.2], [92.7, 23.5, 'flowers', 1]] as const) z.plant(kind, [px, Y.bank, pz], size);
  z.rail(C.curve([[93.72, at(.55), q + half], [E + 1.25, at(.55), q + half], [E, at(1.2), q + half], [W, at(1.2), q + half], [W - .7, at(.85), q + half], [W - wide - .02, at(.85), q + half]]), { bare: true });
}

/** LIGHTS on lines from the masts of the road's gate. */
function lights(z: Zone): void {
  string(z, [94.1, 15.7, AXIS - 5.3], [86.4, 17.8, FINALS.south + 3.2], 1.2);
  // over the bowl to the head of the prow of the judges' house (marae.ts)
  for (const k of [-1, 1]) string(z, [94.1, 16.1, AXIS + k * 5.3], [37.6, 19.9, -50.4], 3.4);
}
/** Warm bulbs on a dark line that hangs from one point to another. */
function string(z: Zone, a: Point, b: Point, sag: number): void {
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]), at = (t: number): Point => [C.lerp(a[0], b[0], t), C.lerp(a[1], b[1], t) - 4 * sag * t * (1 - t), C.lerp(a[2], b[2], t)], n = Math.round(long / 2.4), s = surface();
  z.tube('Light line', 'dark', C.curve(Array.from({ length: Math.round(long / 4) + 1 }, (_, i) => at(i / Math.round(long / 4)))), .035, { sides: 3, solid: false, shadow: false });
  for (let i = 0; i < n; i++) {
    const [x, y, q] = at((i + .5) / n), r = .19, first = s.positions.length / 3;
    for (const [u, v, w] of [[0, 1, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, -1.3, 0]]) { s.positions.push(x + u * r, y - .24 + v * r, q + w * r); s.normals.push(u, v, w); s.uvs.push(u, w); }
    for (let k = 0; k < 4; k++) s.indices.push(first, first + (k + 1) % 4 + 1, first + k + 1, first + 5, first + k + 1, first + (k + 1) % 4 + 1);
  }
  z.put('Light bulbs', 'lamp', s, { solid: false, shadow: false });
}

import type { CustomComponent, CustomGroup, CustomLevelData } from '../level';
import { createLoopMeshData } from '../loopRide';
import type { ShopifySetData } from '../shopifySet';
import { shopifyParkDaylight } from './shopify-park';

/**
 * PIER PRESSURE — one unbroken ride in three movements, all of it to one beat.
 *
 * THE FRONT is seen from the side and has a single tune, the refrain: drop in, cross the pipe, jump out of the far lip in the
 * hang. What waits beyond that lip changes every verse: another pipe, a net, a rope ladder, a rail, and then net, ladder
 * and net in a row. Its last pipe throws him at a rail that runs round a bend, into the screen.
 *
 * THE PIER is seen from behind him, the beach ahead. Its motif is LEFT, RIGHT: rails, ropes, nets, balls out of either side,
 * and a harbour wall climbed from ladder to ladder. The refrain comes back once, and its rail turns out to the right.
 *
 * THE CLIMB is seen from the side again, and goes up almost a hundred metres by whatever hangs: cargo nets, still ladders, ropes,
 * ladders that swing between pipes, the chains of the balls he ran from on the pier, nets up a chimney, a shaft to kick
 * between. It is an accelerando, five beats to a rope and one to a kick. Then an encore plays all of it without a stop, and
 * the biggest net of the course throws him up the side of the lighthouse.
 *
 * TIME. What swings, swings in whole beats; what is jumped, thrown or kicked is as far away as whole or half beats carry him;
 * joints, bollards and posts pass one a beat at a board's cruise. So a part of this course is moved by moving the time it
 * takes, and `node tools/pier-pressure-bot.mjs`, which rides it with the real player, prints what that has come to.
 *
 * MISTAKES. A fall into the water costs two phrases at most. The bends and the slalom have a slow way round under their
 * rails, the harbour wall drops him back on its quay, and nothing that swings has to be waited for: the bot rides each
 * phrase from eight points of the swings' round. See docs/PIER_PRESSURE.md.
 */

const r = (v: number): number => Math.round(v * 1000) / 1000;

// ------------------------------------------------------------------ TIME --
/** One beat: 28 steps of the 60 Hz simulation. Everything that keeps time on this course is a multiple of it. */
export const BEAT = 28 / 60;
/** The angular speed of something that swings from one side to the other in `beats` beats. */
const swing = (beats: number): number => r(Math.PI / (beats * BEAT));

const DEPTH = 6; // floors and pipes are this deep; a side view is played on one line down the middle of them
const G = 0.96; // authored crate grid (crates are enlarged x1.2 at build time)
export const SEA = -9; // the water
const POOL = 6.5; // a fall is over this far under the decks it falls between

const GR = { deck: 1, pipes: 2, crates: 3, movers: 4, camera: 5, finish: 6, climb: 7, foes: 8 } as const;
// The colours the parts have before the park is there to paint them (and in a tool that never loads one).
const CREAM = '#F4E9C2', CORAL = '#FB6B58', BLUE = '#4F6BE0', LILAC = '#C288F7', MINT = '#CAE5D7', PALE = '#DCCBF5';

/** What each of those colours is clad in (shopifySet.ts), a palette for each movement: a deck's top and sides, or a pipe's
 * ride, body, decks and edge. */
interface Palette { deck: string; other: string; low: string; pipe: string; pipe2: string }
const THE_FRONT: Palette = { deck: 'planks|waves-blue', other: 'planks|waves-coral', low: 'tan|cream', pipe: 'check-coral|big-waves-blue|planks|coral', pipe2: 'check-teal|big-waves-coral|planks|blue' };
const THE_PIER: Palette = { deck: 'salmon|slant-orange', other: 'teal|weave-green', low: 'tan|waves-coral', pipe: 'check-coral|big-slant-orange|salmon|coral', pipe2: 'check-teal|big-weave-green|teal|blue' };
const THE_CLIMB: Palette = { deck: 'planks|big-waves-plum', other: 'planks|big-weave-green', low: 'tan|cream', pipe: 'check-gold|big-waves-plum|planks|violet', pipe2: 'check-teal|big-weave-green|planks|coral' };
let palette = THE_FRONT;
const worn = (color: string): string => color === MINT ? palette.other : color === PALE ? palette.low : palette.deck;

const components: CustomComponent[] = [];
/** Which phrase each component belongs to, by its place in the data: what the route bot and the tests count boxes and enemies by. */
export const OWNERS: string[] = [];
let owner = '';
/** Everything from here on belongs to that phrase. */
const part = (id: string): void => { owner = id; };
const add = (c: CustomComponent): void => { components.push(c); OWNERS.push(owner); };

// --------------------------------------------------------------- SCENERY --
// Only looked at. What holds a thing up says what it is: a trestle carries what is ridden (every deck brings its own), a
// round pillar what bounces, a mast what swings.
const scenery = { pieces: [] as NonNullable<ShopifySetData['pieces']>, palms: [] as NonNullable<ShopifySetData['palms']>, banners: [] as NonNullable<ShopifySetData['banners']>,
  beams: [] as NonNullable<ShopifySetData['beams']>, columns: [] as NonNullable<ShopifySetData['columns']> };
const BED = SEA - 1; // posts go this far down
const prop = (name: string, x: number, foot: number, z: number, yaw = 0, scale = 1): void => { scenery.pieces.push([name, r(x), r(foot), r(z), yaw, scale]); };
const palm = (x: number, foot: number, z: number, scale = 1, yaw = (x * 47 + z * 31) % 360): void => { scenery.palms.push([r(x), r(foot), r(z), r(yaw), scale]); };
const beam = (paint: string, x: number, y: number, z: number, across: number, up: number, deep: number, yaw = 0, lean = 0): void => {
  scenery.beams.push([paint, r(x), r(y), r(z), r(across), r(up), r(deep), yaw, r(lean)]); };
const column = (paint: string, x: number, foot: number, z: number, radius: number, height: number, top = radius, sides = 12): void => {
  scenery.columns.push([paint, r(x), r(foot), r(z), r(radius), r(height), r(top), sides]); };
type Pattern = 'bricks' | 'wavycheck' | 'scurve' | 'diagonal';
const PATTERNS: readonly Pattern[] = ['scurve', 'wavycheck', 'bricks', 'diagonal'];
/** A cloth in the park's wind, seen from in front with its top left corner at (x, top). `yaw` 90 has it face along +x. */
const banner = (pattern: Pattern, x: number, top: number, z: number, width: number, height: number, yaw = 0): void => {
  scenery.banners.push([pattern, r(x), r(top), r(z), yaw, r(width), r(height)]); };
/** A pillar out of the sea with a flared head, `top` high: under a net. */
const pillar = (x: number, top: number, z: number, head = 'coral', wide = 1.7): void => {
  column('cream', x, BED, z, .62, top - 1.3 - BED, .5); column(`${head}|cream`, x, top - 1.3, z, .5, 1.2, wide, 16); };
/** A palm in a pot on a pillar of its own. */
const potted = (x: number, foot: number, z: number, scale = 1): void => { column('cream', x, BED, z, .5, foot - 1.4 - BED, .5); column('coral|timber', x, foot - 1.4, z, .7, 1.4, 1.15, 14); palm(x, foot - .1, z, scale); };
/** A mast out of the sea (or up from `foot`), its yard over what hangs from it at `top`, and a pennant. */
let flags = 0;
const mast = (x: number, top: number, z: number, foot = BED, yard = 0): void => {
  const back = z - 1.5, tall = top + 2.2 - foot;
  column('timber', x, foot, back, .34, tall, .2, 10); column('coral', x, top + 2.2, back, .3, .42, .3, 10);
  beam('post', x, top + .34, z - .7, .3, .34, 1.9);
  if (yard > 0) beam('post', x, top + .34, back + .32, yard, .3, .3);
  banner(PATTERNS[flags++ % PATTERNS.length], x + .2, top + 2.1, back, 1.9, .95);
};
/** Steel posts under a rail, one a beat along it. */
const railPosts = (at: readonly [number, number, number][], foot: number, back = 0): void => {
  let run = 0, next = .4;
  for (let i = 0; i + 1 < at.length; i++) {
    const [a, b] = [at[i], at[i + 1]], length = Math.hypot(b[0] - a[0], b[2] - a[2]);
    for (; next <= run + length; next += 5.6) { const k = (next - run) / length, y = a[1] + (b[1] - a[1]) * k; if (y - foot > .3) column('grey', a[0] + (b[0] - a[0]) * k, foot, a[2] + (b[2] - a[2]) * k - back, .08, y - foot, .08, 8); }
    run += length;
  }
};

/** Where the line of the side view being built lies: every helper below places on it. */
let LINE = 0;
/** A pier deck from x0 to x1. */
const deck = (x0: number, x1: number, top: number, nm: string, color = CREAM, thick = 1, paint?: string): void =>
  add({ t: 'platform', p: [r((x0 + x1) / 2), r(top - thick / 2), LINE], s: [r(x1 - x0), thick, DEPTH], tex: 'pavement', color, paint: paint ?? worn(color), grp: GR.deck, nm });
/** Open water between two decks. */
const water = (x0: number, x1: number, top: number, nm: string): void =>
  add({ t: 'pit', p: [r((x0 + x1) / 2), r(top - POOL), LINE], s: [r(x1 - x0), 1, DEPTH + .4], invisible: true, grp: GR.deck, nm });
const crate = (x: number, y: number, kind: NonNullable<CustomComponent['kind']>, nm: string, extra: Partial<CustomComponent> = {}): void =>
  add({ t: 'crate', p: [r(x), r(y), LINE], kind, grp: GR.crates, nm, ...extra });
/** Boxes a rider goes straight through: two on the deck, one on top. They are the drum of the front: one hit a beat or two after a landing. */
const drum = (x: number, y: number, nm: string): void => { crate(x - G / 2, y, 'wood', nm); crate(x + G / 2, y, 'wood', nm); crate(x, y + G, 'wood', nm); };
type Box = NonNullable<CustomComponent['kind']>;
/** A box as it stands in the game. Boxes are put on the grid G and grow to this size about the middle of the lot that touches. */
const BOX = 1.152;
/** A line of boxes lid to lid along the line, its first side flush with x0: what grinds goes along the edges of its lids. Tells where it ends. */
const row = (x0: number, y: number, kinds: readonly Box[], nm: string, extra: Partial<CustomComponent> = {}): number => {
  const middle = x0 + kinds.length * BOX / 2; kinds.forEach((kind, i) => crate(middle + (i - (kinds.length - 1) / 2) * G, y, kind, nm, extra)); return r(x0 + kinds.length * BOX); };
/** Boxes one on top of the other, the first on y. */
const stack = (x: number, y: number, kinds: readonly Box[], nm: string, extra: Partial<CustomComponent> = {}): void => kinds.forEach((kind, i) => crate(x, y + i * G, kind, nm, extra));
/** A '!' and the outlines it fills in share a group of their own (`{ grp }`, the outlines `outline: true` besides). They are the
 * only groups of this level that mean anything in play. */
const switches: CustomGroup[] = [];
const switchFor = (nm: string): number => { const id = 20 + switches.length; switches.push({ id, nm: `Switch: ${nm}` }); return id; };

/** An enemy on the line, its feet at y, or what it hovers over. It goes to and fro along the line; `yaw: 90` turns it across. */
const foe = (kind: NonNullable<CustomComponent['foe']>, x: number, y: number, nm: string, extra: Partial<CustomComponent> = {}): void =>
  add({ t: 'enemy', foe: kind, p: [r(x), r(y), LINE], grp: GR.foes, nm, ...extra });
/** A patrol in time: `beats` from one turn to the next at that speed. */
const legs = (beats: number, speed: number): { speed: number; range: number } => ({ speed, range: r(speed * (2 * beats * 28 - 1) / 240) });
/** A marlin that leaps through the gap at x every four beats, its middle `over` metres above `top` when it is highest, from one end of `wide` metres to the other. */
const marlin = (x: number, top: number, over: number, wide: number, nm: string, extra: Partial<CustomComponent> = {}): void =>
  foe('leaper', x, top + over, nm, { amp: r(top + over - SEA), range: r(wide / 2), ...extra });
/** How hard a net throws (m/s up). */
const NET = 23;
let checkpoints = 0;
/** (`ON_BOARD`: he comes back to it on his board, because what follows can only be ridden.) */
const ON_BOARD: Partial<CustomComponent> = { boards: true };
const checkpointAt = (p: [number, number, number], where: string, extra: Partial<CustomComponent> = {}): void => add({ t: 'checkpoint', p, grp: GR.deck, nm: `Checkpoint ${++checkpoints}: ${where}`, ...extra });
const checkpoint = (x: number, top: number, where: string, extra: Partial<CustomComponent> = {}): void => checkpointAt([r(x), r(top), LINE], where, extra);

export interface Pipe { name: string; west: number; east: number; cross: number; floor: number; westY: number; eastY: number; end: number }
/** A pipe the course crosses, placed by its west lip: `lip` is that lip's height, `rise` its two walls, `decks` the flats behind them. */
const pipe = (name: string, west: number, lip: number, half: number, rise: [number, number], decks: [number, number], color = CREAM): Pipe => {
  const floor = r(lip - rise[0]), cross = west + rise[0] + half, east = cross + half + rise[1];
  add({ t: 'platform', p: [r((west - decks[0] + east + decks[1]) / 2), r(floor - .06 - .7), LINE], s: [r(east + decks[1] - west + decks[0]), 1.4, DEPTH],
    tex: 'pavement', color: PALE, paint: palette.low, edgeGrinding: false, grp: GR.deck, nm: `${name}: footing` });
  add({ t: 'vertramp', vkind: 'half', sideOn: true, p: [r(cross), floor, LINE], len: DEPTH, yaw: 0, w: half, rise: Math.max(...rise),
    wallRise: rise, wallDeck: decks, tex: 'pavement', color, paint: color === MINT ? palette.pipe2 : palette.pipe, grp: GR.pipes, nm: name });
  return { name, west, east: r(east), cross: r(cross), floor, westY: lip, eastY: r(floor + rise[1]), end: r(east + decks[1]) };
};
const net = (x0: number, x1: number, top: number, nm: string, bounce = NET, head = 'coral'): void => {
  add({ t: 'trampoline', p: [r((x0 + x1) / 2), r(top), LINE], s: [r(x1 - x0), .3, 4.4], bounce, amp: 1.25, color: CORAL, grp: GR.movers, nm });
  pillar((x0 + x1) / 2, top - .3, LINE, head);
};
/** A rail along a path of [dx, dz, dy], with its posts down to `foot`. */
const rail = (from: [number, number, number], path: [number, number, number][], foot: number, nm: string, back = 0): void => {
  add({ t: 'rail', p: from, pts: path.map(([dx, dz, dy]) => [r(dx), r(dz), 0, r(dy)]), color: CORAL, grp: GR.movers, nm });
  railPosts(path.map(([dx, dz, dy]): [number, number, number] => [from[0] + dx, from[1] + dy, from[2] + dz]), foot, back);
};
/** A quarter circle for a rail's path, from (x, z) heading along (ux, uz) and turning towards (vx, vz), falling at `slope`. */
const quarter = (x: number, z: number, y: number, ux: number, uz: number, vx: number, vz: number, radius: number, slope: number, n = 18): [number, number, number][] =>
  Array.from({ length: n }, (_, i): [number, number, number] => { const a = (i + 1) / n * Math.PI / 2, along = radius * Math.sin(a), over = radius * (1 - Math.cos(a)); return [x + ux * along + vx * over, z + uz * along + vz * over, y - slope * radius * a]; });

/** What the route bot, the tests and the document read: where each phrase starts and what it is made of. */
export interface Phrase { id: string; name: string; from: [number, number, number]; marks: Record<string, number> }
export const PHRASES: Phrase[] = [];
const phrase = (id: string, name: string, x: number, y: number, marks: Record<string, number> = {}): Phrase => {
  const p: Phrase = { id, name, from: [r(x), r(y), LINE], marks }; PHRASES.push(p); return p;
};

// ============================================== MOVEMENT ONE · THE FRONT ==
// Seen from the side. It has one tune, the refrain: drop in, cross, and jump out of the far lip in the hang. What is on the
// far side of that jump is changed every verse: nothing, a ridge, a net, a ladder, a rail, and then three of them in a row.
// 1 · COUNT-IN. Four pads, a hop every two beats. The first two gaps are shallow.
const HOP = 2 * 9 * BEAT; // 8.4 m from one take-off to the next at a run
/** The middle of the spring after the count: two beats behind the place where the last hop comes down. */
const SPRING = r(6 + 4 * HOP + 4.46);
{
  part('count');
  // The boxes count him in, a stack a beat: one, two, three. A breath, and where the fifth would be stands a crab (nearer than that,
  // whoever has hopped on to the second stack instead of spinning would be set down at its feet); a beat after it the pier ends.
  const crab = 1.6, first = crab - 4 * HOP / 2, start = first - 3.1;
  deck(start - 11.7, 6, 0, 'Start: the head of the pier');
  add({ t: 'clock', p: [r(start - 10.6), 0, LINE], grp: GR.deck, nm: 'Time-trial stopwatch, behind the start' });
  const at = phrase('count', 'Count-in', start, 0, { hop: HOP, first: 6, spring: SPRING }), pads: number[] = [];
  let x = 6;
  for (let i = 0; i < 4; i++) {
    const x0 = x + 3.4, x1 = x + HOP, top = r(.5 * (i + 1));
    if (i < 3) { deck(x0, x1, top, `Count-in: pad ${i + 1}`, i % 2 ? MINT : CREAM); pads.push(r((x0 + x1) / 2)); }
    // (the steps under the shallow gaps come up to half a metre below the next pad: any lower, and whoever has missed walks on under it into the sea)
    if (i < 2) deck(x, x0, r(top - 1.5), 'Count-in: the low step under the gap', PALE, .8); else water(x, x0, top, 'Count-in: open water');
    at.marks[`edge${i}`] = r(x);
    x = x1;
  }
  for (const n of [1, 2, 3]) stack(first + (n - 1) * HOP / 2, 0, Array<Box>(n).fill('wood'), `Count-in: a stack of ${n}`);
  // Spun, it is a ball, and takes the pins that stand beside the lane on the pads before him: three, two. The one is his own. Stepped
  // on, it throws him over the first gap and leaves them all to him. (A metre behind the line: where a jump is due nothing is in the
  // way of his feet, and a Spin in passing still takes them.)
  foe('grunt', crab, 0, 'Count-in: the crab that is a ball', { ...legs(1, 1.5), wake: 12 });
  pads.forEach((middle, i) => { for (let k = 0; k < 3 - i; k++) crate(0, 0, 'wood', `Count-in: ${['three', 'two', 'one'][i]} for the ball`, { p: [r(middle + (k - (2 - i) / 2) * G), .5 * (i + 1), LINE - 1.1] }); });
  // Two marlins in one round, set going by where he is: whoever keeps running leaps over the first one's spout and over the second
  // one's splash, and stands between the two of them when they are highest. Whoever stops can read it: a beat of spout, two of leap.
  marlin(24.5, 1, 1.2, .4, 'Count-in: the first marlin, up behind whoever keeps running', { wake: 21.4 });
  marlin(32.9, 1.5, 1.2, .4, 'Count-in: the second marlin, down before him', { wake: 14.3 });
  // (No jump gets as high as this. The fish does.)
  crate(32.6, 9.6, 'life', 'Count-in: the bait over the second marlin');
  // A hop further, where the count would go on, stands a spring: three steel arrows on the deck. In time he comes down on them as on any pad and is thrown on, higher than he
  // can jump and without a button; whoever does not jump stands before them and has all the time there is. And what the fish has over it the spring has too: five hits hang
  // there, and it plays them by itself, one a beat, for whoever lets go of the stick.
  row(r(SPRING - BOX), 2, ['metalbounce', 'metalbounce', 'metalbounce'], 'Count-in: the spring, where a fifth hop comes down');
  crate(SPRING - BOX / 2, r(2 + BOX + 5.9), 'multihit', 'Count-in: five hits over the spring');
  // The gate of the pier: two banded posts and the ride's first cloth, behind where he stands. (What stands behind the line here stands
  // between what stands on it: a post, the sign and the pot each in a gap of the count.)
  for (const post of [start - 7, start + 5.2]) { for (let k = 0; k < 5; k++) column(k % 2 ? 'cream' : 'red', post, k * 1.5, -2.5, .34, 1.5); column('gold', post, 7.5, -2.5, .5, .5, .2); }
  banner('scurve', start - 6.5, 7.1, -2.5, 11.2, 2.6);
  prop('umbrella', start - 8, 0, -1.7); prop('beach_chair', start - 8.8, 0, -1.2, 200); prop('bench', start - .4, 0, -2.3, 0); prop('A_sign', first + 6.3, 0, -2.2, 20);
  potted(crab - 6.4, -.1, -4.9, .9); potted(start - 13.2, -.2, -2.4, 1.15);
}
// 2 · THE REFRAIN. One pipe, decks both sides: walk to the lip, drop in, jump in the far hang.
const A2 = { x: 6 + 3 * HOP + 3.4, top: 2 };
{
  part('refrain');
  const lip = r(SPRING + 11.15); // (where he comes down off the spring, and a beat more: three beats)
  deck(A2.x, lip - 3.95, A2.top, 'Refrain: the first pipe deck');
  // (two metres of the pipe's own deck behind the far lip and the next deck from there: where the two meet nobody comes down,
  // however late he jumps. Four metres back he did, and climbed on to an edge that is not there.)
  const one = pipe('Refrain: the first pipe', lip, A2.top, 2, [3.5, 3.5], [4, 2]);
  phrase('refrain', 'The refrain', lip - 3.4, A2.top, { lip: one.west, out: one.east });
  // Nothing in the tune but its top note: a box where the jump out of the hang is highest. He goes through it without a button.
  crate(one.east + 1.9, one.eastY + 4.5, 'wood', 'Refrain: the top note');
  A2.x = one.end + 2;
}
/** The run-up between two phrases: with the decks either side of it, one bar from the landing to the next wall. */
const RUN = 6;
// 3 · THREE IN A ROW. Two shared ridges: a wall every four beats.
{
  part('triple');
  const top = A2.top, x = A2.x;
  deck(x - 2.05, x + RUN + .05, top, 'Three in a row: the approach');
  checkpoint(x + 3.2, top, 'before three pipes in a row');
  const a = pipe('Three in a row: one', x + RUN + 4, top, 2, [3.5, 3.5], [4, 0], CREAM);
  const b = pipe('Three in a row: two', a.east, top, 3.25, [3.5, 3.5], [0, 0], MINT);
  const c = pipe('Three in a row: three', b.east, top, 3.25, [3.5, 4], [0, 4], CREAM);
  phrase('triple', 'Three in a row', x + 3.2, top, { lip: a.west, ridge1: a.east, ridge2: b.east, out: c.east });
  for (const k of [-.5, .5]) crate(b.cross + k * G, b.floor, 'wood', 'Three in a row: boxes on the riding line');
  // The top note again, over every wall: up and ahead of him where he is highest, and free.
  crate(a.east + 1.45, top + 3.7, 'wood', 'Three in a row: the top note, first ridge'); crate(b.east + 1.45, top + 4.2, 'wood', 'Three in a row: the top note, second ridge');
  crate(c.east + 2.9, c.eastY + 6.85, 'wood', 'Three in a row: the top note, last lip');
  // Two more over the first of them, out of reach in passing. Whoever does not jump at the second ridge falls back in, and that one
  // swing of the pipe takes him up to them: every swing goes higher than the last.
  stack(a.east + 1.45, top + 6, ['wood', 'wood'], 'Three in a row: one swing more');
  A2.x = c.end; A2.top = c.eastY;
}
// 4 · PIPE, NET, PIPE.
{
  part('net');
  const top = A2.top, x = A2.x;
  deck(x - .05, x + RUN + .05, top, 'Net: the approach');
  drum(x + 3.2, top, 'Net: boxes on the riding line');
  const a = pipe('Net: the pipe before', x + RUN + 4, top, 2, [3.5, 3.5], [4, 0], CREAM);
  const n0 = a.east + .7, n1 = a.east + 5.7;
  net(n0, n1, top - .4, 'Net: caught out of the pipe');
  const b = pipe('Net: the pipe after', a.east + 7.4, top, 2.5, [2.5, 4], [1, 4], MINT);
  water(a.east, b.west - 1, top - 1, 'Net: open water');
  phrase('net', 'Pipe, net, pipe', x + 2, top, { lip: a.west, out: a.east, net: r((n0 + n1) / 2), in: b.west, out2: b.east });
  // Two ways up from the net. Just behind the top of the throw hangs a watcher, an arm's length out of his way: whoever only rides on falls
  // past under its nose. One Spin at the top (from a little before it to a little after), and it is a ball as the crab was, and takes the
  // box over the pipe with it. With Jump held he goes over it, half as high again, through a box at the very top, but comes down flat and
  // has to swing the pipe once more. Jump held and a Spin on the way past: all of it.
  // (It dives once as he comes up the pipe, and is back at its height before he is in the air. It hangs a hand's breadth behind the line, so
  // that it flies out to sea: straight on it would clear the boxes at the ladder, forty metres away, where nobody sees it.)
  add({ t: 'enemy', foe: 'floater', p: [r(b.west + 1.25), r(top + 6.5), LINE - .12], range: 0, speed: 0, aloft: true, phase: 2.6, wake: 21, grp: GR.foes, nm: 'Net: the watcher beside the top of the throw' });
  crate(b.west + 5.3, top + 7.5, 'empty', 'Net: the pin for the watcher');
  crate(b.west + 2.3, r(top - .4 + 13.6), 'wood', 'Net: the top of the high throw');
  // (That box is above the picture until he is up there. Two fruit over the top of the plain throw point to it, and ring on the beat of that.)
  for (const [dx, over] of [[1, 9.5], [1.7, 11.2]]) add({ t: 'wumpa', p: [r(b.west + dx), r(top + over), LINE], grp: GR.crates, nm: 'Net: up there' });
  A2.x = b.end; A2.top = b.eastY;
}
/** A swinging rope ladder on the line, its top rung at `top`. `w` makes it a net to climb across. */
const ropeLadder = (x: number, top: number, len: number, amp: number, beats: number, phase: number, nm: string, w = 0): void => {
  add({ t: w ? 'rigging' : 'ropeladder', p: [r(x), r(top), r(LINE - .46)], len, amp, speed: swing(beats), phase: r(phase), ...(w ? { w } : {}), grp: GR.climb, nm });
  add({ t: 'wall', p: [r(x), r(top + .02), r(LINE - .7)], s: [r((w || 1.24) + .4), .26, .26], color: BLUE, grp: GR.climb, nm: `${nm}: spar` });
  mast(x, top, LINE - .6);
};
// 5 · PIPE, LADDER, PIPE. The net's place is taken by a rope ladder. The board stays under him on it.
{
  part('ladder');
  const top = A2.top, x = A2.x;
  deck(x - .05, x + RUN + .05, top, 'Ladder: the approach');
  checkpoint(x + 3.2, top, 'before the rope ladder');
  const a = pipe('Ladder: the pipe before', x + RUN + 4, top, 2, [3.5, 3.5], [4, 0], CREAM);
  ropeLadder(a.east + 2.9, top + 6, 5.6, .16, 5, 0, 'Ladder: caught out of the pipe');
  const b = pipe('Ladder: the pipe after', a.east + 7.6, top, 2, [4.5, 5], [1, 4], MINT);
  water(a.east, b.west - 1, top - 1, 'Ladder: open water');
  phrase('ladder', 'Pipe, ladder, pipe', x + 3.2, top, { lip: a.west, out: a.east, ladder: r(a.east + 2.9), in: b.west, out2: b.east });
  // A marlin leaps as high over the decks here as anywhere: where he is caught it snaps at his heels and cannot reach him. The two boxes
  // in the gap stand in the way of the leap from the last rungs, as the ladder swings over, and his leap from where he was caught passes
  // above them. Whoever wants them lets it snap, climbs down into its reach and is off through them before it is back.
  marlin(a.east + 2.8, top, 1.2, .4, 'Ladder: the marlin at his heels', { wake: 10 });
  stack(a.east + 5.35, top + 1, ['wood', 'wood'], 'Ladder: the low way off');
  A2.x = b.end; A2.top = b.eastY;
}
// 6 · PIPE, RAIL, PIPE. The way over is a rail above a low deck, and where the rail ends two lines of boxes go on with it:
// one Grind, held from the hang to the wall, carries him along all three. Nothing hangs on it. The deck runs through beneath, and
// whoever comes down on it meets the cargo bot, and then goes through the same boxes on his own wheels or up onto them.
{
  part('grind');
  const top = A2.top, x = A2.x, low = r(top - 2.7);
  deck(x - .05, x + RUN + .05, top, 'Rail: the approach');
  checkpoint(x + 3.2, top, 'before the rail');
  const a = pipe('Rail: the pipe before', x + RUN + 4, top, 2, [3.5, 3.5], [4, 0], CREAM);
  const down = pipe('Rail: down to the low deck', a.east, top, .5, [2.7, 0], [0, 0], MINT);
  // (Its end curls up, so that he comes down on the first lid from above; three quarters of a metre back, it is not in the way of who drops over the ridge.)
  const end = r(a.east - .25 + 11.8);
  rail([r(a.east - .25), r(top + 3.1), LINE], [[0, -.62, 0], [.8, -.74, -.64], [3, -.75, -2.4], [7.4, -.75, -3.95], [9.6, -.75, -4.12], [11.8, -.75, -3.88]], low, 'Rail: over the low deck', .3);
  // 6.75 m: at the speed a rail leaves him with, that is as soon as a held Grind takes hold again. A beat and a half from the end of one to the end of the next.
  const one = r(end + 6.75), two = r(one + 6 * BOX + 6.75);
  // (A good metre behind his line: whoever rides along the deck passes in front of them and keeps the speed he needs for the wall, and has them with a Spin.)
  const lines = (x0: number, nm: string): void => { const kinds = Array<Box>(6).fill('wood'), middle = x0 + 3 * BOX; kinds.forEach((kind, i) => crate(0, 0, kind, nm, { p: [r(middle + (i - 2.5) * G), low, LINE - 1.15] })); };
  lines(one, 'Rail: the rail goes on'); lines(two, 'Rail: and on');
  const b = pipe('Rail: the wall after', r(two + 6 * BOX + 4.4), low, 2, [0, 3.5], [0, 2], MINT);
  deck(down.end - .05, b.west + .05, low, 'Rail: the low deck', PALE);
  // What carries him up this wall is the drop behind him. Whoever has lost that on the way (off the robot's back, say) comes with 12 m/s, falls short and has no run-up here that
  // gives him more: the pad does, and whoever rolls back over it is turned round. Who has kept his speed flies over it, or does not notice.
  add({ t: 'speedpad', p: [r(b.west - 1.7), r(low + .06), LINE], s: [4, .12, 3.4], yaw: -90, speed: 18, cycle: .6, boards: true, edgeGrinding: false, grp: GR.movers, nm: 'Rail: the pad before the wall' });
  // It stays asleep while he is still in the pipe, and wakes with its box towards him: he rides through the box, never into its back. And he meets
  // that box before the rail over it takes hold of him: whoever has kept Grind down is taken up to its end, and goes on along both lines.
  foe('carrier', a.east + 6.3, low, 'Rail: a cargo bot under the rail', { ...legs(6, 1.8), wake: 6.2, phase: r(legs(6, 1.8).range / 1.8 + 28 / 60) });
  phrase('grind', 'Pipe, rail, pipe', x + 3.2, top, { lip: a.west, out: a.east, end, one, two, in: b.west, out2: b.east });
  A2.x = r(b.end + 2); A2.top = b.eastY;
}
// 7 · THE LONG CHAIN. Net, ladder, net: four links between two pipes, each higher than the last. Over the second net hovers a
// watcher, and the ladder is the one place from which he can look before he leaps: a Spin on the way up from the net, or a Spin at the
// '!' behind the ladder first, and over its head along the line that fills in.
{
  part('chain');
  const top = A2.top, x = A2.x;
  deck(x - 2.05, x + RUN + .05, top, 'Long chain: the approach');
  checkpoint(x + 1.6, top, 'before the long chain');
  drum(x + 3.4, top, 'Long chain: boxes on the riding line');
  const a = pipe('Long chain: the pipe before', x + RUN + 4, top, 2, [3.5, 3.5], [4, 0], CREAM);
  const n = [a.east + .7, a.east + 5.7], l = a.east + 7.2, m = [l + 1.6, l + 8]; // (the second as long as the longest leap off a ladder he has caught high)
  net(n[0], n[1], top - .4, 'Long chain: the first net');
  ropeLadder(l, top + 9.4, 5.6, .16, 5, Math.PI, 'Long chain: caught off the net');
  components[components.length - 1].edgeGrinding = false; // (its spar is no rail: a Grind asked for as he leaps is meant for the line)
  net(m[0], m[1], top + 1.4, 'Long chain: the second net');
  const b = pipe('Long chain: the pipe after', l + 13.1, top + 1.5, 2, [4.5, 5], [4.7, 2], MINT);
  water(a.east, b.west - 4.7, top - 1, 'Long chain: open water');
  const over = switchFor('Chain: a line over the second net');
  // On a shelf of the mast behind the ladder, where neither the flight up from the net nor the leap brushes it.
  crate(l + .9, top + 8, 'bang', 'Chain: the ! on the mast', { p: [r(l + .9), r(top + 8), LINE - 1.2], grp: over });
  beam('post', l + .65, top + 7.91, LINE - 1.32, 1.8, .18, 1.3);
  // It begins where the leap begins to fall: off a ladder a held Grind takes hold of nothing for the first half second, and by then his feet must be level with the lids.
  row(l + 3.9, top + 8.6, ['wood', 'wood', 'wood', 'wood', 'wood'], 'Chain: a line for whoever asks for it', { grp: over, outline: true });
  foe('floater', l + 9.25, top + 4.8, 'Chain: a watcher over the second net', { aloft: true, wake: 12, range: .2, speed: .4, cycle: r(8 * 28 / 60) });
  phrase('chain', 'The long chain', x + 2, top, { lip: a.west, out: a.east, ladder: r(l), net2: r((m[0] + m[1]) / 2), in: b.west, out2: b.east });
  A2.x = r(b.end + 2); A2.top = b.eastY;
}
// 8 · THE BEND. The way out of the last pipe is a rail over its bare lip. It runs on across the view, then
// turns left into the screen. The camera needs no turn of its own: both views look the same way, so the long
// lens only comes in behind him while the rail has hold of him.
const BEND = { radius: 14, run: 17.4, end: 20.2, x: 0, y: 0, z: 0 };
{
  part('bend');
  const top = A2.top, x = A2.x;
  deck(x - 2.05, x + RUN + .05, top, 'Bend: the approach');
  checkpoint(x + 5, top, 'before the bend'); // (well past where the last throw sets him down)
  const a = pipe('Bend: the last pipe of the front', x + RUN + 4, top, 2, [3.5, 3.5], [4, 0], CREAM);
  const x0 = r(a.east - .25), y0 = r(a.eastY + 3.1), turn = 3 + BEND.run + BEND.radius, slope = .04;
  BEND.x = r(x0 + turn); BEND.y = r(y0 - 4.4 - 1.4); BEND.z = -(BEND.radius + BEND.end);
  const back = -.75, down = pipe('Bend: down to the boardwalk', a.east, top, .5, [2.7, 0], [0, 0], MINT);
  const arcAt = quarter(3 + BEND.run, back, -2.4 - slope * BEND.run, 1, 0, 0, -1, BEND.radius, slope), last = arcAt[arcAt.length - 1];
  rail([x0, y0, 0], [[0, -.62, 0], [.8, -.74, -.64], [3, back, -2.4], [3 + BEND.run, back, -2.4 - slope * BEND.run], ...arcAt, [turn, BEND.z, last[2] - slope * (BEND.end + back)]], BEND.y, 'Bend: the rail into the screen', .2);
  // Eight beats, two bars. The first is for looking: on its last beat a '!' stands on the rail, still in the side view, and beyond it, outlines yet, a bend full of boxes. It goes
  // off by itself as he rides into it, they fill in before him, and the second bar is a box a beat, through the turn. (The first '!' on the way: the encore asks for one.)
  const onRail = (along: number): [number, number, number] => { const angle = Math.min(Math.max(0, along - BEND.run) / BEND.radius, Math.PI / 2), past = Math.max(0, along - BEND.run - BEND.radius * Math.PI / 2);
    return [r(x0 + 3 + Math.min(along, BEND.run) + BEND.radius * Math.sin(angle)), r(y0 - 2.4 - slope * along), r(back - BEND.radius * (1 - Math.cos(angle)) - past)]; };
  const rest = switchFor('Bend: a box a beat');
  crate(0, 0, 'bang', 'Bend: the ! on the rail', { p: onRail(16.7), grp: rest });
  for (const along of [25.35, 33.7, 42.2, 51.2]) crate(0, 0, 'wood', 'Bend: a box a beat, on the rail', { p: onRail(along), grp: rest, outline: true });
  // The second way up to it, for whoever came over the lip without it: through the boxes, and with a jump and a Grind onto the rail before it turns away.
  const low = row(r(down.end + 2.7), BEND.y, ['wood', 'wood', 'wood'], 'Bend: boxes under the rail');
  // The slow way round: a boardwalk under the rail, for whoever comes over the lip without it. (Its edges are no rails: whoever holds Grind down there
  // is meant for the line of boxes, and round the corner for the rail over his head.)
  add({ t: 'platform', p: [r((down.end - .05 + BEND.x + 1.5) / 2), r(BEND.y - .4), 0], s: [r(BEND.x + 1.5 - down.end + .05), .8, 3], tex: 'pavement', color: PALE, paint: 'planks|cream', edgeGrinding: false, grp: GR.deck, nm: 'Bend: the boardwalk, to the corner' });
  add({ t: 'platform', p: [BEND.x, r(BEND.y - .4), r((BEND.z - 1 - 1.45) / 2)], s: [3, .8, r(-BEND.z - 1 - 1.45 + 2.05)], tex: 'pavement', color: PALE, paint: 'planks|cream', edgeGrinding: false, grp: GR.deck, nm: 'Bend: the boardwalk, round the corner' });
  // It is three metres wide, and he comes to its corner at fifteen a second: the parapet along the outside leads him round, however late he turns.
  const rim = r(BEND.x + 1.65), far = r(BEND.z + 1), along = r(1.5 - far); // (as far as the wide deck of the pier)
  add({ t: 'wall', p: [rim, r(BEND.y - .8), r(1.5 - along / 2)], s: [.3, 1.6, along], tex: 'pavement', color: PALE, paint: 'planks|cream', edgeGrinding: false, grp: GR.deck, nm: 'Bend: the parapet round the corner' });
  beam('coral', rim, BEND.y + .87, 1.5 - along / 2, .46, .14, along);
  phrase('bend', 'The bend', x + 3.2, top, { lip: a.west, out: a.east, low, turn: BEND.x, end: BEND.z });
}
/** The side view of the front ends where the rail starts to turn; from there on the lane runs into the screen. */
const FRONT_END = r(BEND.x - BEND.radius);
// What lies off the front, out on the water: rafts, buoys, an island or two, the lifeguards' hut.
{
  part('');
  const raft = (x: number, z: number, wide: number, yaw: number): void => {
    beam('cream|planks', x, SEA + .35, z, wide, .7, 5); prop('umbrella', x - wide * .2, SEA + .7, z, yaw); prop('beach_chair', x + wide * .2, SEA + .7, z + .4, yaw + 150); };
  const buoy = (x: number, z: number, paint: string): void => { column(paint, x, SEA - .5, z, 1.05, 1.3, .8); column('cream', x, SEA + .8, z, .8, .9, .3); column(paint, x, SEA + 1.7, z, .3, .7, .24); };
  const island = (x: number, z: number, wide: number, palms: number): void => {
    column('tan', x, SEA - .4, z, wide, 1.1, wide * .62, 18);
    for (let i = 0; i < palms; i++) palm(x + (i - (palms - 1) / 2) * wide * .42, SEA + .6, z + (i % 2 ? .8 : -1), 1 + (i % 3) * .16);
  };
  raft(18, -34, 8, 20); raft(92, -46, 9, 160); raft(196, -38, 8, 70); raft(286, -44, 9, 200);
  buoy(40, -24, 'red'); buoy(76, -58, 'gold'); buoy(128, -28, 'red'); buoy(172, -62, 'coral'); buoy(232, -30, 'gold'); buoy(268, -66, 'red'); buoy(318, -34, 'coral');
  island(-12, -66, 11, 3); island(124, -80, 13, 4); island(248, -92, 14, 3);
  prop('lifeguard_hut', 58, SEA - 1.2, -78, 90);
}

// =============================================== MOVEMENT TWO · THE PIER ==
// Into the screen, camera behind, the beach dead ahead. Its motif is LEFT, RIGHT: the rails, the nets, the balls and the
// ladders all change sides.
palette = THE_PIER;
/** A place on the pier: `s` metres past the bend, `dx` to the right of its middle. */
const on = (s: number, dx: number, y: number): [number, number, number] => [r(BEND.x + dx), r(y), r(BEND.z - s)];
/** The same helpers for the pier: a box, a line of boxes along it from s0 on, and an enemy, which goes to and fro ACROSS it unless it is turned. */
const crateOn = (s: number, dx: number, y: number, kind: Box, nm: string, extra: Partial<CustomComponent> = {}): void =>
  add({ t: 'crate', p: on(s, dx, y), kind, grp: GR.crates, nm, ...extra });
const rowOn = (s0: number, dx: number, y: number, kinds: readonly Box[], nm: string, extra: Partial<CustomComponent> = {}): number => {
  const middle = s0 + kinds.length * BOX / 2; kinds.forEach((kind, i) => crateOn(middle + (i - (kinds.length - 1) / 2) * G, dx, y, kind, nm, extra)); return r(s0 + kinds.length * BOX); };
const foeOn = (kind: NonNullable<CustomComponent['foe']>, s: number, dx: number, y: number, nm: string, extra: Partial<CustomComponent> = {}): void =>
  add({ t: 'enemy', foe: kind, p: on(s, dx, y), grp: GR.foes, nm, ...extra });
/** A deck of the pier from s0 to s1. */
const pier = (s0: number, s1: number, top: number, nm: string, width = 9, color = CREAM, dx = 0): void =>
  add({ t: 'platform', p: on((s0 + s1) / 2, dx, top - .5), s: [width, 1, r(s1 - s0)], tex: 'pavement', color, paint: worn(color), grp: GR.deck, nm });
const gulf = (s0: number, s1: number, top: number, nm: string): void =>
  add({ t: 'pit', p: on((s0 + s1) / 2, 0, top - POOL), s: [16, 1, r(s1 - s0)], invisible: true, grp: GR.deck, nm });
const laneNet = (s: number, dx: number, top: number, wide: number, long: number, color: string, nm: string, bounce = NET): void => {
  add({ t: 'trampoline', p: on(s, dx, top), s: [wide, .3, long], bounce, amp: 1.25, color, grp: GR.movers, nm });
  pillar(BEND.x + dx, top - .3, BEND.z - s, color === BLUE ? 'blue' : 'coral');
};
const lane = (id: string, name: string, s: number, y: number, marks: Record<string, number>): void => {
  PHRASES.push({ id, name, from: on(s, 0, y), marks });
};
/** How wide a pipe across the pier is: wider than the deck before it. He can be steered from one end of it to the other as he
 * crosses, and is eased in from the very end, where a hang would lose its wall; whoever grinds a deck's edge into it comes
 * down inside. */
const LANE_PIPE = 10.4;
/** A pipe the pier crosses, placed by its near lip. */
const lanePipe = (name: string, near: number, lip: number, half: number, rise: [number, number], decks: [number, number], color = CREAM): Pipe => {
  const floor = r(lip - rise[0]), cross = near + rise[0] + half, far = cross + half + rise[1], s0 = near - decks[0], s1 = far + decks[1];
  add({ t: 'platform', p: on((s0 + s1) / 2, 0, floor - .76), s: [LANE_PIPE, 1.4, r(s1 - s0)], tex: 'pavement', color: PALE, paint: palette.low, edgeGrinding: false, grp: GR.deck, nm: `${name}: footing` });
  // (turned a quarter, the first wall of the pair is the far one)
  add({ t: 'vertramp', vkind: 'half', sideOn: true, p: on(cross, 0, floor), len: LANE_PIPE, yaw: 90, w: half, rise: Math.max(...rise), wallRise: [rise[1], rise[0]], wallDeck: [decks[1], decks[0]],
    tex: 'pavement', color, paint: color === MINT ? palette.pipe2 : palette.pipe, grp: GR.pipes, nm: name });
  return { name, west: r(near), east: r(far), cross: r(cross), floor, westY: r(lip), eastY: r(floor + rise[1]), end: r(s1) };
};
/** Bollards down both flanks of a deck, one pair a beat apart at a board's cruise, and a cloth on a mast at every other pair. */
const flanks = (s0: number, s1: number, top: number, every = 5.6, cloths = true, half = 4.5): void => {
  for (let s = s0, i = 0; s <= s1 + .01; s += every, i++) for (const side of [-1, 1]) {
    const x = BEND.x + side * (half + .42), z = BEND.z - s;
    column('cream', x, top - .7, z, .2, 1.25, .2, 10); column('coral', x, top + .55, z, .27, .28, .2, 10);
    if (!cloths || i % 2) continue;
    const mx = BEND.x + side * (half + 1.6);
    column('timber', mx, BED, z, .2, top + 6.6 - BED, .13, 8); column('coral', mx, top + 6.6, z, .2, .3, .2, 8);
    banner(PATTERNS[(i / 2 + (side > 0 ? 1 : 0)) % 4], side < 0 ? mx - 2.1 : mx + .15, top + 6.3, z, 1.95, 3.5);
  }
};
let PY = BEND.y; // the pier's height so far
let S = 0; // how far along it the building has come
// 9 · SLALOM. Four rails change sides over a low deck: one beat on a rail, one beat in the air. Miss one and the
// low deck is the way on.
{
  part('slalom');
  pier(-1, 23, PY, 'Slalom: where the bend lets go');
  checkpointAt(on(8.4, 0, PY), 'off the bend', ON_BOARD);
  const first = 23.5, beat = 15, sides = [-1.6, 1.6, -1.6, 0], n = sides.length; // the last one lines him up for the pipe and the ropes
  const ends = sides.map((_, i) => r(31.7 + i * beat + (i < n - 1 ? 0 : .9))), over = r(ends[n - 1] + 8), way = PY - 1.4;
  // THE GALLERY. Under the first two rails lives a bull, in a pit three boxes deep, or its horns would be up among them. It sees
  // him a beat before the first rail, is at the end of its ground when he is over it, and dizzy there. Whoever goes straight on
  // instead, down to it, can Spin it then, and it flies the way he goes: at a pyramid of boxes, like the tins at a fair. The
  // ramp behind them has him in reach of the rails again.
  const low = r(PY + .55 - 3 * BOX), bull = 37.8, tins = 45.3, foot = 47, top = 52.2;
  pier(23, bull - 5, low, 'Slalom: the pit', 9, PALE);
  pier(bull - 5, bull + 5, low, "Slalom: the bull's ground", 9, MINT);
  pier(bull + 5, foot, low, 'Slalom: the pit, behind the bull', 9, PALE);
  add({ t: 'ramp', p: on((foot + top) / 2, 0, low), len: r(top - foot), rise: r(way - low), w: 9, yaw: 0, tex: 'pavement', color: CORAL, paint: 'chevrons|ply', grp: GR.deck, nm: 'Slalom: up out of the pit' });
  pier(top, over, way, 'Slalom: the low deck', 9, PALE);
  foeOn('charger', bull, 0, low, 'Slalom: the bull under the rails', { yaw: 90, range: 3, speed: 4, wake: 24 });
  for (const [dx, storey] of [[-1, 0], [0, 0], [1, 0], [-.5, 1], [.5, 1], [0, 2]]) crateOn(tins, dx * G, low + storey * G, 'wood', 'Slalom: a pyramid for the bull');
  for (let i = 0; i < n; i++) {
    // (The first one's near end is bent down to the deck: jumped for late, he comes up over it and not against it. And each
    // but the last runs on past where the beat has him leave it, so that a late hop is a hop too.)
    const s0 = i ? ends[i - 1] + 4.8 : first, bent = i ? 0 : .7, long = ends[i] - s0 + (i < n - 1 ? 3.3 : 0);
    if (i !== 2) { rail(on(s0, sides[i], PY + .55 - bent), [[0, 0, 0], ...(bent ? [[0, -2, bent] as [number, number, number]] : []), [0, -long, bent]], i < 2 ? low : way, `Slalom: rail ${i + 1}`); continue; }
    // The third is a line of boxes, a drum roll under his board. (All of it wood: whoever has missed it comes along underneath, and takes it down with his head.)
    const x0 = s0 + .8, x1 = rowOn(x0, sides[i], PY + .55 - BOX, Array<Box>(10).fill('wood'), 'Slalom: rail 3, a line of boxes');
    for (const s of [x0 + .6, (x0 + x1) / 2, x1 - .6]) column('grey', BEND.x + sides[i], way, BEND.z - s, .1, PY + .55 - BOX - way, .1, 8);
  }
  lane('slalom', 'Slalom', 8.4, PY, { first, n, side0: sides[0], side1: sides[1], side2: sides[2], side3: sides[3], end0: ends[0], end1: ends[1], end2: ends[2], end3: ends[3], bull, tins, top });
  flanks(4.2, 15.5, PY); flanks(24.4, foot - .2, low); flanks(top + .2, over - 4, way);
  S = over;
}
/** What swings on the pier goes round in six beats, the two ropes and the balls of the wave alike: whoever leaves the second rope at
 * the end of its swing finds the wave open, whenever he began. All of it runs this many beats late, so that he who comes from the
 * spawn in one go gets the first rope in his hands straight out of the pipe, and has it for two beats and a half. (What changes the
 * way to the pier changes that: then set this again, and both follow.) */
const PIER_LATE = 1.09;
const swung = (beats: number): number => (beats + PIER_LATE) * Math.PI / 3; // (so far has it swung by then)
// 10 · THROWN AT A ROPE. The low deck runs into a pipe; the pipe throws him at two ropes. They take his board.
{
  part('swings');
  const lip = S + 3.95, low = PY - 1.4;
  const a = lanePipe('Ropes: the pipe before', lip, low, 3, [4.5, 5], [4, 0], CREAM);
  // The first rope is dead ahead: he comes out of the pipe on his board, and steering would only spin it. The second is off
  // to the side, and off the first he can go where he likes.
  // The nets are what makes it safe. A rope that is away when he comes over the lip has come back by the time the first one
  // throws him; and they lie end to end and as wide as the pipe, so whoever flies past a rope, or rides wide of both, is
  // thrown at the next one, or at the deck.
  const one = a.east + 6, two = one + 6.6, land = two + 4.8, side = 1.6, anchor = a.eastY + 13;
  laneNet(a.east + 4.3, 0, a.eastY - .4, 9.6, 7.2, CORAL, 'Ropes: the net under the first rope');
  laneNet(a.east + 12.7, 0, a.eastY - .4, 9.6, 8.6, BLUE, 'Ropes: the net under the second rope'); // (up to the deck: two throws from the lip can end a metre short of it)
  // (Each is on its way to him when he leaves the pipe, or the other: two beats in the air, two on a rope.)
  [one, two].forEach((s, i) => {
    add({ t: 'ropeswing', p: on(s, i ? side : 0, anchor), len: 12.4, amp: 0.16, speed: swing(3), phase: r((i + .5 + 2 / 3) * Math.PI - swung(0)), yaw: 90, grp: GR.movers, nm: `Ropes: rope ${i + 1}` });
    // (a gallows astride the lane for each)
    for (const x of [-6.4, 6.4]) { column('timber', BEND.x + x, BED, BEND.z - s, .42, anchor + 1.6 - BED, .3, 10); beam('post', BEND.x + x * .8, anchor - 1, BEND.z - s, .28, 3.4, .28, 0, x > 0 ? 45 : -45); }
    beam('post', BEND.x, anchor + .5, BEND.z - s, 14.2, .5, .5);
    for (const x of [-7, 6.9]) banner(PATTERNS[(i * 2 + (x > 0 ? 1 : 0)) % 4], BEND.x + x - (x < 0 ? 2.2 : -.6), anchor + .3, BEND.z - s, 1.7, 5.4);
  });
  // A rope is a safe place to look from, and to hit from: on it nothing hurts him, and his Spin reaches two metres. Beside the far
  // end of the first hangs a box, low: to be climbed down to. By the far end of the second a watcher comes down to look at him, once
  // a swing (he has seen it do so from the first), and behind it, over its head, hangs what it watches: from the very end of the
  // swing one Spin has them both.
  const boxes = [r(a.eastY + .92), r(a.eastY + 5.2)];
  crateOn(one + 1.5, -1.5, boxes[0], 'wood', 'Ropes: a box at the far end of the first swing');
  crateOn(two + 2.1, side + 1.6, boxes[1], 'wood', 'Ropes: what the watcher watches');
  foeOn('floater', two + 1.2, side + 1.6, a.eastY + 2.5, 'Ropes: the watcher by the second rope', { yaw: 90, range: 0, speed: 0, aloft: true, wake: 10, phase: .6, cycle: 1.4 });
  gulf(a.east, land, a.eastY - 1, 'Ropes: open water');
  lane('swings', 'Thrown at a rope', S - 6, low, { lip, out: a.east, land, side, low: boxes[0], high: boxes[1], behind: two + 2.1 });
  S = r(land); PY = r(a.eastY + 1);
}
// 11 · ZIG-ZAG. Four nets, left and right, each a step and a half up. A bounce every three beats.
{
  part('zigzag');
  // THE ALLEY. From the rope he looks down on a deck like a bowling alley: a crab keeps it, and before the first net lie six boxes.
  // Two beats after his landing they meet. Spun from straight behind, the crab is the ball and takes all six, and he runs on through
  // where they were. Stepped on, it throws him past them, onto the net or before it. Jumped over, it leaves them to him. And there is
  // room to go round it all. (The checkpoint stands where he lands: whoever bumps into it and only then Spins is off at full speed
  // at once, and needs the way from there for his next Spin to be ready in time. A jump at once from there comes down short of it.)
  const edge = S + 16.7, step = 8.4, up = 1.5, side = 2.2, crab = S + 10.1, pins = S + 14.9;
  pier(S, edge, PY, 'Zig-zag: the alley');
  checkpointAt(on(S + 3.2, 0, PY), 'before the nets');
  foeOn('grunt', crab, 0, PY, 'Zig-zag: the crab in the alley', { range: .2, speed: .5, wake: 8 });
  for (const row of [-1, 0, 1]) for (const dx of [-.5, .5]) crateOn(pins + row * G, dx * G, PY, 'wood', 'Zig-zag: six boxes at the end of the alley');
  for (let i = 0; i < 4; i++) {
    const s = edge + 4.4 + i * step, dx = i % 2 ? side : -side, y = PY + .3 + i * up;
    laneNet(s, dx, y, 4.6, 4.6, i % 2 ? BLUE : CORAL, `Zig-zag: net ${i + 1}`, 25);
  }
  // At the top of a throw, two beats after the net, something hangs just outside his line: too far off to touch, near enough
  // for a Spin. Right a box, left a box; and right again, for a thumb that has stopped looking, a TNT. Left alone it does
  // nothing. Whoever wants that one too holds Jump for the net under it, comes down on its lid, and is thrown straight to the
  // deck; it goes when he is long there. (All three in one pattern: each is whole in the picture from the top of the throw before.)
  const tnt = r(edge + 2 * step + 9.6);
  for (const i of [0, 1]) crateOn(edge + 9.6 + i * step, (i ? -1 : 1) * (side + 1.42), PY + 8.85 + i * up, 'wood', `Zig-zag: a box at the top of throw ${i + 1}`);
  crateOn(tnt, side + 1.3, PY + 8.85 + 2 * up, 'tnt', 'Zig-zag: not a box, at the top of throw 3');
  gulf(edge, edge + 4.4 + 3 * step + 3, PY, 'Zig-zag: open water');
  flanks(S + 1.6, edge - 1, PY);
  lane('zigzag', 'Zig-zag', S + 3.2, PY, { edge, first: edge + 4.4, step, side, tnt, crab, pins });
  S = r(edge + 4.4 + 3 * step + 3.4); PY = r(PY + 4 * up);
}
// 12 · THE WAVE. The count-in's hops again, and a ball swinging into every gap, from the left, from the right, from the
// left. Each is two beats behind the last: jump as the first one leaves, keep jumping every two beats, and every ball is right
// out when he gets there. Whoever comes from the ropes in time comes as the first one leaves, whichever swing he let go on.
// (Their chains hang beside the lane: none of them ever crosses the lens.)
{
  part('wave');
  const n = 4, edge = S + 13, side = 3.2, pivot = 7.4, len = 6.2;
  pier(S, edge, PY, 'Wave: the deck before');
  checkpointAt(on(S + 9, 0, PY), 'before the wave'); // (where he runs on: the last net throws him over the first six metres of the deck)
  for (let i = 0; i < n; i++) {
    const s = edge + i * HOP, right = i % 2 === 1, dx = right ? side : -side;
    add({ t: 'pendulum', p: on(s + 1.7, dx, PY + pivot), len, amp: .72, speed: swing(3), phase: r((right ? 1 : -1) * Math.PI / 2 - swung(4.15 + 2 * i)), yaw: 0, grp: GR.movers, nm: `Wave: ball ${i + 1}, from the ${right ? 'right' : 'left'}` });
    for (const post of [dx - len - 1.2, dx + len + 1.2]) column('timber', BEND.x + post, BED, BEND.z - s - 1.7, .5, PY - .4 - BED, .42, 10); // (its gallows go on down to the sea)
    if (i < n - 2) { pier(s + 3.4, s + HOP, PY, `Wave: pad ${i + 1}`, 7, i % 2 ? CREAM : MINT); flanks(s + 4, s + HOP - .6, PY, HOP - 4.6, false, 3.5); }
  }
  // The last pad is a bed of arrows: hop, hop, hop, and FLY. He comes down on it as on the two before it and is thrown over the last
  // ball instead of having to jump past it; with Jump held as he lands the throw is one hop long to the step. (Without, it is a
  // metre and a half shorter, so the deck behind it comes that much towards him. Who lands beside the bed stands on its frame, and
  // hops up.)
  const bed = edge + (n - 2) * HOP + 3.4;
  pier(bed, bed + 5, PY - BOX, 'Wave: the frame of the bed', 7, MINT);
  for (const dx of [-1, 0, 1]) rowOn(bed + .2, dx * G, PY - BOX, ['metalbounce', 'metalbounce', 'metalbounce', 'metalbounce'], 'Wave: a bed of arrows');
  flanks(bed + .6, bed + 4.4, PY - BOX, HOP - 4.6, false, 3.5);
  // A GREEN WAVE. Where the deck runs out in a plank stand three whirlers, a beat apart, and out their blades take all of it.
  // Each begins its round as he comes within two beats of it: for him who keeps running it folds a beat before he is there, on
  // the beat, and the next one on the next. Hands still he runs past them all; a Spin a beat has all three. Whoever stops finds
  // them turning, a beat apart for good: when the first one shuts, the way is open to the end. (They stand left and right of the
  // middle by turns, or from behind they would look like one.)
  const end = edge + (n - 1) * HOP + 3.4, first = end + 11.2, plank = r(first - 1.5), quay = r(first + HOP + 3), face = r(end + 30.3);
  gulf(edge, end - 1.8, PY, 'Wave: open water');
  pier(end - 1.8, plank, PY, 'Wave: the deck after');
  // (a length of plank of its own colour under each of them: so three are seen, and which of them is shut)
  [plank, first + 2.1, first + 6.3, quay].forEach((s, i, all) => { if (i < 3) pier(s, all[i + 1]!, PY, `Wave: the plank under whirler ${i + 1}`, 2.6, i % 2 ? CORAL : MINT); });
  gulf(plank, quay, PY, 'Wave: the water under the plank');
  for (let i = 0; i < 3; i++) foeOn('spinner', first + i * HOP / 2, i % 2 ? .35 : -.35, PY, `Wave: whirler ${i + 1}, a beat after the last`, { cycle: 3.733, phase: 2.033, wake: HOP });
  // THE FUSE. Or he blows them away. At the left corner of the deck stands a TNT, and from there a row of Nitros runs along
  // beside the plank, too low to touch from it. He jumps on the TNT and is thrown clear; six beats and a half later it goes, and
  // then they go, one every half beat, and the whirlers with them. He can stand back and watch, or run on over the plank and
  // have it all go off behind him.
  const fuse = r(plank - .95), aside = -2.65, deep = r(PY - 1.3 - BOX / 2);
  crateOn(fuse, aside, PY, 'tnt', 'Wave: the head of the fuse');
  for (let i = 1; i < 5; i++) {
    crateOn(fuse + i * 2.5, aside, deep, 'nitro', `Wave: link ${i} of the fuse`);
    column('timber', BEND.x + aside, BED, BEND.z - fuse - i * 2.5, .42, deep - BED, .42, 10);
  }
  pier(quay, face, PY, 'Wave: the quay');
  checkpointAt(on(quay + 1.2, 0, PY), 'on the quay'); // (a beat after the last whirler; and the sentry sleeps until he goes on from there)
  flanks(S + 1, edge - .8, PY); flanks(end + 1, plank - .6, PY, 4.2, false); flanks(quay + .8, face - 6.4, PY, 5.6, false);
  lane('wave', 'The wave', S + 9, PY, { edge, step: HOP, n, bed, plank, quay, fuse, aside, first });
  S = face;
}
const WALL = { s: 0, foot: 0, top: 0 };
// 13 · THE WALL. Up a harbour wall by leaping from ladder to ladder, left, right, left, right, left. A leap every two beats.
{
  part('wall');
  const n = 5, side = 2, rise = 2.3, len = 3.6, top = PY + .4 + n * rise, thick = 8;
  const quay = (dx: number, wide: number, high: number, back: number, nm: string): void =>
    add({ t: 'platform', p: on(S + (thick + back) / 2, dx, (high + BED) / 2), s: [wide, r(high - BED), r(thick - back)], tex: 'pavement', color: MINT, paint: 'planks|brick', grp: GR.deck, nm });
  quay(0, 9, top, 0, 'Wall: the harbour wall');
  for (let i = 0; i < n; i++)
    add({ t: 'ropeladder', p: on(S - .42, i % 2 ? side : -side, i === n - 1 ? top : PY + 4.4 + i * rise), len: i === n - 1 ? 2.8 : len, amp: .06, speed: swing(4), phase: r(i * Math.PI), grp: GR.climb, nm: `Wall: ladder ${i + 1}` });
  // Its shoulders, down in steps to the sea on either hand. On the left one, in sight all along the wave, stands the crystal:
  // where the ladders turn back to the right for the second time, one more leap to the LEFT, a long one, to a ladder that
  // has to be on its way back. Short of it is the quay, and the wall again.
  const crown = r(top - .6);
  quay(-8, 7, crown, .3, 'Wall: the left shoulder'); quay(8, 7, crown, .3, 'Wall: the right shoulder');
  quay(-14.5, 6, PY + 4.5, 1.2, 'Wall: the left foot'); quay(14.5, 6, PY + 4.5, 1.2, 'Wall: the right foot');
  add({ t: 'ropeladder', p: on(S - .12, -7.3, crown), len: 4.6, amp: .24, speed: swing(4), phase: 0, grp: GR.climb, nm: 'Wall: the ladder out to the crystal' });
  pier(S - 6, S + .3, PY, 'Wall: the quay under the last leap', 6.5, PALE, -7.75);
  add({ t: 'crystal', p: on(S + 3.2, -8.6, crown + .1), grp: GR.climb, nm: 'The crystal, on the shoulder of the harbour wall' });
  // THE GUN. On that quay stands a sentry, four metres out from the wall, with three boxes at its back. It aims at where he is, and its
  // ball gets there two beats later, on the bare stone. It wakes as he comes up to the first ladder, charges while he leaps to the
  // second, and fires at him there; and again five beats and a half later, when he is on the last. In time he hangs one further on when
  // it bursts. Nor does it catch him if he comes to the ladder running, or from a standstill at the checkpoint, or has to take hold of one
  // of them twice: it is there for whoever stops. (Out on the deck before the wall it lets him stand and look.) No good to whoever wants
  // the crystal, and has to wait up there until its ladder comes: he goes round and silences it first.
  const gun = { s: S - 4.4, dx: -7.2 };
  foeOn('sentry', gun.s, gun.dx, PY, 'Wall: the sentry on the quay', { yaw: 90, range: 0, speed: 0, wake: 6.4, cycle: 2.567, phase: .4 });
  for (const i of [-1, 0, 1]) crateOn(S + .3 - BOX / 2, -7.3 + i * G, PY, 'wood', `Wall: what the sentry keeps ${i + 2}`);
  for (const dx of [-15.6, 15.6]) palm(BEND.x + dx, PY + 4.5, BEND.z - S - 6.2, .9);
  for (const dx of [-11, 10.6]) palm(BEND.x + dx, crown, BEND.z - S - 7, .75);
  WALL.s = S; WALL.foot = PY; WALL.top = r(top);
  lane('wall', 'The wall', S - 8, PY, { face: S, side, n, gun: r(gun.s) });
  S = r(S + thick); PY = r(top);
}
// 14 · THE REFRAIN AGAIN, from behind: pipe, net, pipe, and a rail that turns back out to the right.
const TURN = { radius: 14, run: 18.4, end: 15, x: 0, y: 0, z: 0 };
{
  part('turn');
  checkpointAt(on(S - 1.8, 0, PY), 'over the wall');
  pier(S - .05, S + 2.05, PY, 'Turn: the approach');
  // ONE CARVED LINE. A pipe is as wide as the pier, and he may lean in it as he crosses it: three boxes lie across its bed from the
  // middle out to the right, as far apart as he comes when he leans from the lip on, the first of them past where he comes down.
  // He who rides straight through touches none of them; the net is as wide as the pipe, whoever comes out at the edge of the one
  // is over the other, and back in the middle with the next bounce.
  const a = lanePipe('Turn: the pipe before', S + 6, PY, 2, [3.5, 3.5], [4, 0]);
  for (let i = 0; i < 3; i++) crateOn(a.west + 5.65 + i * 1.35, 2.07 + i * .45, r(PY - 3.5), 'wood', `Turn: the carved line ${i + 1}`);
  laneNet(a.east + 3.2, 0, PY - .4, LANE_PIPE, 5, CORAL, 'Turn: the net between');
  const b = lanePipe('Turn: the pipe after', a.east + 7.4, PY, 2, [3.5, 3.5], [1, 0], MINT);
  gulf(a.east, b.west - 1, PY - 1, 'Turn: open water');
  const s0 = b.east - .25, turn = 3 + TURN.run + TURN.radius, y0 = b.eastY + 3.1, slope = 1.2 / (TURN.run + TURN.radius * Math.PI / 2 + TURN.end);
  TURN.x = r(BEND.x + TURN.radius); TURN.y = r(y0 - 3.6 - 1.3); TURN.z = r(BEND.z - s0 - turn);
  const arcAt = quarter(0, -3 - TURN.run, -2.4 - slope * TURN.run, 0, -1, 1, 0, TURN.radius, slope);
  const deep = r(TURN.y - 1.3);
  rail(on(s0, 0, y0), [[0, 0, 0], [0, -3, -2.4], [0, -3 - TURN.run, -2.4 - slope * TURN.run], ...arcAt, [TURN.radius + TURN.end, -turn, -3.6]], deep, 'Turn: the rail back out', .2);
  // A RIDE FOR THE HANDS, all of it before him while he hangs over the last lip, and where a thing is says what to do with it. Steel
  // across the rail: hopped, off on two and on again on three. Wood on the rail: ridden through, on four and six. Wood beside
  // the rail: a Spin has it, on five and seven. Eight is the checkpoint. (Steel only throws him off, down to the landing; that lies
  // so deep because what he hops he must be able to ride under.)
  const steel = s0 + 14.6, onRail = (beyond: number, aside: number): [number, number, number] => { // (so many metres past where it begins to turn)
    const a = Math.min(beyond / TURN.radius, Math.PI / 2), past = beyond - TURN.radius * a, wide = TURN.radius + aside;
    return [r(BEND.x + TURN.radius - wide * Math.cos(a) + past), r(y0 - 2.4 - slope * (TURN.run + beyond)), r(BEND.z - s0 - 3 - TURN.run - wide * Math.sin(a))]; };
  for (const dx of [-1, 0, 1]) crateOn(steel, dx * G, r(y0 - 2.4 - slope * (steel - s0 - 3) - .6), 'metal', 'Turn: steel across the rail, to be hopped'); // (three abreast: the one on the rail he hides from himself)
  const hits = [5.5, 12.2, 20.4, 28.1];
  // (how far beside it: a Spin reaches .35 m past his body, and that is .3 m narrower with the right foot in front. In the bend, on five, he passes with his arms towards the box)
  hits.forEach((at, i) => crate(0, 0, 'wood', `Turn: wood ${i % 2 ? 'beside' : 'on'} the rail, on ${i + 4}`, { p: onRail(at, [0, 1.85, 0, 1.5][i]) }));
  // (and the slow way round under it: its edges are no rails, or he would find them before he found the rail. As wide as the pipe
  // where he comes down who jumps off the last lip away to one side of the rail, or is thrown off it by the steel)
  const landing = b.east + 21, corner = BEND.z - TURN.z, foot = r(BEND.x + 12.2), top = r(TURN.x + 2.05);
  for (const [s0, s1, wide, nm] of [[b.east, landing, LANE_PIPE, 'the landing under it'], [landing, corner + 1.5, 3, 'the boardwalk, to the corner']] as const)
    add({ t: 'platform', p: on((s0 + s1) / 2, 0, deep - .4), s: [wide, .8, r(s1 - s0)], tex: 'pavement', color: PALE, paint: 'planks|cream', edgeGrinding: false, grp: GR.deck, nm: `Turn: ${nm}` });
  add({ t: 'platform', p: [r((BEND.x + 1.45 + foot) / 2), r(deep - .4), TURN.z], s: [r(foot - BEND.x - 1.45), .8, 3], tex: 'pavement', color: PALE, paint: 'planks|cream', edgeGrinding: false, grp: GR.deck, nm: 'Turn: the boardwalk, round the corner' });
  add({ t: 'ramp', p: [r((foot + top) / 2), deep, TURN.z], len: r(top - foot), rise: r(TURN.y - deep), w: 3, yaw: -90, tex: 'pavement', color: CORAL, paint: 'chevrons|ply', grp: GR.deck, nm: 'Turn: up from the boardwalk' });
  lane('turn', 'The turn', S - 1.8, PY, { lip: a.west, out: a.east, in: b.west, out2: b.east, steel, spin0: r(steel - 14.6 + 3 + TURN.run + hits[1]), spin1: r(steel - 14.6 + 3 + TURN.run + hits[3]) });
  S = b.east;
}
/** Where the rail lets go, and the line the climb is played on. */
export const CLIMB = { x: r(BEND.x + TURN.radius + TURN.end), y: TURN.y, z: TURN.z };
LINE = CLIMB.z;
palette = THE_CLIMB;

// ============================================= MOVEMENT THREE · THE CLIMB ==
// Side view again, and everything goes UP. It is played as an accelerando: five beats to a rope, two to a ball, two to
// a net, one to a kick; then all of it at once, and one long breath to the top.
/** Terraces are thick: the climb is built up the side of something. */
const terrace = (x0: number, x1: number, top: number, nm: string, color = CREAM, thick = 2.4): void => deck(x0, x1, top, nm, color, thick);
/** (A hand narrower than the deck it lies on, so that the one's side does not flicker through the other's.) */
const ramp = (low: number, high: number, base: number, rise: number, nm: string): void =>
  add({ t: 'ramp', p: [r((low + high) / 2), r(base), LINE], len: r(Math.abs(high - low)), rise, w: DEPTH - .3, yaw: high > low ? -90 : 90, tex: 'pavement', color: CORAL, paint: 'chevrons|ply', grp: GR.deck, nm });
const ladder = (x: number, top: number, len: number, nm: string, foot = BED): void => {
  add({ t: 'ladder', p: [r(x), r(top), r(LINE - .46)], len, grp: GR.climb, nm });
  add({ t: 'wall', p: [r(x), r(top + .02), r(LINE - .7)], s: [1.64, .26, .26], color: BLUE, grp: GR.climb, nm: `${nm}: spar` });
  mast(x, top, LINE - .6, foot);
};
/** The phase of a five-beat swing whose far (east) end comes `late` beats after the clock's. */
const late = (beats: number, swingBeats = 5): number => -Math.PI * beats / swingBeats;
const swingRope = (x: number, anchor: number, len: number, amp: number, phase: number, nm: string, beats = 5): void => {
  add({ t: 'ropeswing', p: [r(x), r(anchor), LINE], len, amp, speed: swing(beats), phase: r(phase), grp: GR.movers, nm });
  mast(x, anchor, LINE - .4);
};
/** What stands at the back of a terrace, where he gets his breath. */
const rest = (x: number, top: number, things: 'shade' | 'green' | 'stand' | 'boxes'): void => {
  const z = LINE - 2.1;
  if (things === 'shade') { prop('umbrella', x, top, z, 30); prop('beach_chair', x + 1.5, top, z + .2, 160); }
  else if (things === 'green') potted(x, top + .1, LINE - 4.6);
  else if (things === 'stand') { prop('vendingmachine', x, top, z - .1, -90); prop('A_sign', x + 1.9, top, z + .3, 25); }
  else prop('bench', x, top, z, 0);
};
let X = r(TURN.x + 2), Y = CLIMB.y;
const SKIP = 4; // ladders this far apart are leapt between in a beat and a half
// 15 · INTO THE NET. The rail's speed goes through a pad, round a loop, up a kicker and into a cargo net; three
// still ladders carry on from its far edge.
const LOOP = { radius: 4, width: 2, offset: 3.2, pad: 36, x: 0 };
{
  part('cargo');
  const pad = X + 21, ring = pad + 8, lip = ring + 26, wide = 4.2;
  terrace(X, lip + 24, Y, 'Into the net: the long deck');
  checkpoint(X + 12, Y, 'at the foot of the climb', ON_BOARD);
  add({ t: 'speedpad', p: [r(pad), r(Y + .06), LINE], s: [5, .12, 4], yaw: -90, speed: LOOP.pad, cycle: .6, boards: true, grp: GR.movers, nm: 'Into the net: the pad' });
  add({ t: 'mesh', p: [r(ring), r(Y + .02), r(LINE - LOOP.offset / 2)], yaw: -90, ...createLoopMeshData(LOOP.radius, LOOP.width, LOOP.offset, 128),
    loopRadius: LOOP.radius, loopOffset: LOOP.offset, loopSide: true, w: LOOP.width, tex: 'pavement', color: BLUE, paint: 'check-violet', doubleSided: true, edgeGrinding: false, grp: GR.pipes, nm: 'Into the net: the loop' });
  LOOP.x = r(ring);
  // What stands in the way of thirty metres a second goes to pieces: a tower on the deck, and a beat on one that blocks the very end of the
  // kicker, out of whose splinters he flies into the net. It stands on the kicker's nose, which is there for its own sake too: the square
  // end of a bare wedge draws down whoever ends a step on it. (The towers take a sixth of his speed, so the kicker is as much higher.)
  const kick = 1.8, tower: Box[] = ['wood', 'wood', 'wood'];
  stack(lip - 10.8, Y, tower, 'Into the net: the tower on the deck');
  ramp(lip - 6.43, lip, Y, kick, 'Into the net: the kicker');
  deck(lip - .05, lip + 1.65, Y + kick, 'Into the net: the nose of the kicker', CORAL, .3, 'coral|cream|free');
  for (const z of [-2.4, 2.4]) for (const [x, tall] of [[lip - 2.6, .8], [lip + .2, kick - .3], [lip + 1.3, kick - .3]]) beam('timber', x, Y + tall / 2, LINE + z, .3, tall, .3);
  stack(lip + .85, Y + kick, tower, 'Into the net: the tower on the nose');
  const net0 = lip + 5 + wide / 2;
  ropeLadder(net0, Y + 9.6, 6.3, .1, 5, late(-1.15), 'Into the net: the cargo net', wide);
  const edge = net0 + wide / 2, tops = [Y + 10.6, Y + 12.5, Y + 14.4];
  tops.forEach((top, i) => ladder(edge + 3.4 + i * SKIP, top, 5.6, `Into the net: still ladder ${i + 1}`, Y));
  // Whoever is too slow to fly comes down short of the net, on a steel arrow, and it throws him in. (Whoever lets go of the net has it there as
  // the way back up. He who flies passes high over it.)
  crate(lip + 3, Y, 'metalbounce', 'Into the net: the arrow before the net');
  // Right under the first of them, a TNT in a nest of wood. Who lets go up there falls on it, is thrown back up to the rung he left, and has
  // three ladders' time (six beats and a half) to be somewhere else.
  row(edge + 3.4 - 2.5 * BOX, Y, ['wood', 'wood', 'tnt', 'wood', 'wood'], 'Into the net: the nest under the first ladder');
  phrase('cargo', 'Into the net', X + 12, Y, { pad: r(pad), ring: r(ring), radius: LOOP.radius, lip: r(lip), net: r(net0), edge: r(edge), last: r(edge + 3.4 + 2 * SKIP) });
  rest(X + 6, Y, 'shade'); rest(X + 16, Y, 'green'); rest(ring + 9, Y, 'stand'); // (and nothing green between the loop and the net: it would hide the towers)
  X = r(edge + 3.4 + 2 * SKIP + 4.1); Y = r(Y + 11);
}
// 16 · ROPE, NET, ROPE. Slow: climb while it swings, let go at the end of the swing. Each comes to meet the last.
{
  part('ropes');
  terrace(X, X + 11.8, Y, 'Ropes: the terrace below');
  checkpoint(X + 3, Y, 'before the ropes');
  const edge = X + 11.8, one = edge + 4.4, wide = 4.2, mid = one + 9, two = mid + 8.8;
  // (`soon` starts all three where whoever comes straight from the spawn gets one swing out of each and waits for none: three beats, five, four.)
  const soon = 10.9;
  swingRope(one, Y + 9, 9.7, .36, late(-soon), 'Ropes: the first rope'); // (so long that whoever leaps with the rope right out at its far end still has the end of it in his hands)
  ropeLadder(mid, Y + 11.4, 7.7, .12, 5, late(1.2 - soon) + Math.PI, 'Ropes: the net between', wide);
  swingRope(two, Y + 15.4, 9, .44, late(.6 - soon), 'Ropes: the second rope');
  water(edge, two + 4.8, Y, 'Ropes: the drop');
  // A robot comes to meet him with a crate held out in front of it, from the moment he leaps off the last ladder: always the same way, crate first.
  // One Spin breaks the crate and shoves the robot back, dizzy, to the very edge. The next, a beat later, sends it flying, and what it flies
  // through is a row of five that hangs in the air beyond the first rope. (Who has waited until it turns its back needs only the one.)
  foe('carrier', X + 7.44, Y, 'Ropes: the robot with the crate', { carry: 'wood', ...legs(3, 1.3), phase: 1.167, wake: 9.9 });
  row(mid - 5.56, Y + .92, ['wood', 'wood', 'wood', 'wood', 'wood'], 'Ropes: the row behind the rope');
  // Each of the three has a box out behind the far end of it. That is where he has to let go, and a Spin from there reaches it: one Spin, and
  // off. (So far behind his line that a leap without a Spin goes past in front of it, with the stick held up as well.)
  for (const [i, [x, y]] of [[one + 2.2, 3.2], [mid + 2.4, 5.6], [two + 2.2, 10.7]].entries()) crate(x, Y + y, 'wood', `Ropes: the box at the end of the ${['first rope', 'net', 'second rope'][i]}`, { p: [r(x), r(Y + y), LINE - 1.55] });
  // (Who falls short of the terrace, or lets go of the second rope too soon, is thrown up over its edge. The wall down from it keeps him from
  // flying on underneath.)
  net(two - .6, two + 4.2, Y + 3, 'Ropes: the net under the second rope');
  deck(two + 4.3, two + 4.8, Y + 9.6, 'Ropes: the wall up to the next terrace', CREAM, 7.6);
  // Beyond the last of them a steel arrow, where the leap comes down. With Jump held it throws him six metres high, and there one more of these
  // boxes hangs; without, four, and it is out of reach. Nothing happens to whoever misses the arrow, or comes back for the box.
  const arrow = r(two + 7), lid = Y + 9.6 + BOX;
  crate(arrow, Y + 9.6, 'metalbounce', 'Ropes: the arrow beyond the second rope'); crate(arrow + 4.9, lid + 6.1, 'wood', 'Ropes: the box over the arrow', { p: [r(arrow + 4.9), r(lid + 6.1), LINE - 1.55] });
  phrase('ropes', 'Rope, net, rope', X + 3, Y, { edge: r(edge), net: r(mid + wide / 2), y: Y, arrow, one: r(Y + 2.9), between: r(Y + 5.5), two: r(Y + 10.4) });
  rest(X + 1.9, Y, 'boxes'); // (behind the landing, so that the robot has nothing dark behind it)
  X = r(two + 4.8); Y = r(Y + 9.6);
}
// 17 · UPHILL. The refrain climbs: out over a wall higher than the one he came in by, onto a ladder, into the next pipe, onto another.
{
  part('uphill');
  terrace(X, X + 11.05, Y, 'Uphill: the terrace below');
  checkpoint(X + 12.6, Y, 'before the pipes that climb');
  const a = pipe('Uphill: the first pipe', X + 15, Y, 2, [3.5, 5], [4, 0], CREAM);
  // (near enough to the lip that he has it at the far end of its swing too, out of the hang a little late)
  ropeLadder(a.east + 2.3, a.eastY + 5.4, 7, .14, 5, 0, 'Uphill: the ladder between');
  const b = pipe('Uphill: the second pipe', a.east + 7, a.eastY, 2, [4.5, 5], [1, 0], MINT);
  water(a.east, b.west - 1, a.eastY - 1, 'Uphill: the drop between');
  // A frog in the first pipe: from the lip he sees it go up and come down, two beats and a half a round. In as it lands: by the time he is there
  // it is up again, and he rides under it; and a Spin will do at any time. It begins as he comes to the lip, so that who drops in at once is in
  // time.
  foe('hopper', a.cross, a.floor, 'Uphill: the frog in the pipe', { range: 0, speed: 0, yaw: 90, wake: 6.6 });
  // Two boxes draw a second, higher way across: a leap off the ladder's top rung goes through both, half a beat apart. The plain leap passes
  // under. (Neither hangs on the near side of the arc: a box met on the way up stops him.)
  crate(b.west - 1.2, a.eastY + 8.1, 'wood', 'Uphill: the first box of the high arc'); crate(b.west + 1.05, a.eastY + 6.4, 'wood', 'Uphill: the second box of the high arc');
  // The refrain has its top note here too: a box on the way from the hang to the ladder. He goes through it without a button. (None over the
  // second lip: whoever comes up there too low would knock his head on it, and miss the ladder.)
  crate(a.east + 1.3, a.eastY + 2.9, 'wood', 'Uphill: the top note');
  // (The better he left the last one, the higher up this one he comes. It is as tall as the best of it.)
  ladder(b.east + 2.5, b.eastY + 9.8, 11.3, 'Uphill: the ladder out');
  const land = b.east + 5.4, top = r(b.eastY + 6);
  water(b.east, land, b.eastY - 1, 'Uphill: the last drop');
  // (and a net under it, for whoever comes past the ladder: out of the pipe, or off the end of the balcony above)
  net(b.east + .1, land - .1, b.eastY - 3, 'Uphill: the net under the ladder out');
  phrase('uphill', 'Uphill', X + 12.6, Y, { lip: a.west, out: a.east, outY: a.eastY, in: b.west, out2: b.east, outY2: b.eastY, land: r(land), top });
  rest(X + 5.4, Y, 'shade');
  X = r(land); Y = top;
}
// 18 · THE BALLS AGAIN. What swung at him on the pier he now hangs from: up the chain of one, across to the next. Two beats a
// ball. They swing in and out of the picture, and he reaches them just under the pivot, where a chain hardly moves: whenever
// he comes, it is there.
{
  part('balls');
  terrace(X, X + 15, Y, 'Balls: the terrace below');
  checkpoint(X + 4, Y, 'before the chains');
  const edge = X + 15, dx = 4.4, up = 2, first = edge + 3.2;
  // A row that ends in the air: with Grind held he rides out on it, and leaps from the last lid. (It reaches so far out that whoever forgets to
  // leap has the chain all the same. Straight through it goes as well.)
  const last = row(X + 9.9, Y, ['wood', 'wood', 'wood', 'wood', 'wood'], 'Balls: the row before the chains');
  for (let i = 0; i < 3; i++) add({ t: 'pendulum', p: [r(first + i * dx), r(Y + 4.4 + i * up), LINE], len: 8, amp: .56, speed: swing(4), phase: r(i * Math.PI / 2), yaw: 100, grp: GR.movers, nm: `Balls: ball ${i + 1}, held by its chain` });
  water(edge, first + 2 * dx + 1.8, Y, 'Balls: the drop');
  // THE LAST STEP IS SIX METRES HIGH, and a steel arrow stands before it: down on it off the third chain, Jump held, and he is thrown up on to
  // the top. (Who misses it stands on the same floor as it does, and hops on.)
  const foot = Y + 3.45, spring = r(first + 2 * dx + 5.2), wall = r(spring + 5.25), top = r(foot + BOX + 4.9);
  terrace(first + 2 * dx + 1.8, wall - .4, foot, 'Balls: the landing');
  deck(wall - .5, wall, top, 'Balls: the last step', CREAM, top - foot + 2.4);
  crate(spring, foot, 'metalbounce', 'Balls: the arrow before the last step');
  // Off the way: from the ladder he sees two floors of one height. The way goes on to the right. To the left, over the pipe he came out of, a
  // robot carries an arrow to and fro under three boxes, and the arrow drives on while it throws him: on at the end of its walk with Jump held,
  // and as he comes down it has turned and is on its way under the next box. Beaten, it lets the arrow fall, and there that stays: no way to
  // spoil it. Back to the ladder: who runs off this end with the stick held to the right has it even without a jump, and who holds it up as well
  // falls short of it, into the net. Off the other end he falls into the pipe, whose ladder brings him up again.
  const quay = X - 6.6, walk = legs(6, 2), post = quay - 1.84 - walk.range;
  deck(post - walk.range - 1.84, quay, Y, 'Balls: the balcony', MINT, .6, 'planks|coral|free');
  foe('carrier', post, Y, 'Balls: the robot with the arrow', { carry: 'metalbounce', ...walk, phase: 1.46, wake: 11.5 });
  for (const k of [0, 1, 2]) crate(quay - 3.4 - k * 2, Y + 9.35, 'wood', 'Balls: the boxes over the balcony');
  // (it hangs by four ropes from a frame that stands behind the pipe)
  for (const x of [quay - .5, quay - 8.8]) {
    column('timber', x, Y - 13, LINE - 3.6, .36, 25.2, .3, 10); beam('post', x, Y + 12, LINE - .6, .34, .34, 6.4);
    for (const z of [-2.7, 2.7]) beam('cream', x, Y + 5.95, LINE + z, .1, 11.9, .1);
  }
  beam('post', quay - 4.65, Y + 12, LINE - 3.6, 10, .4, .4);
  phrase('balls', 'Ride the balls', X + 4, Y, { edge: r(edge), last, n: 3, back: X, quay: r(quay), y: Y, top });
  rest(X + 7.4, Y, 'green');
  X = wall; Y = top;
}
// 19 · THE TOWER. Nets on alternate sides of a chimney: right, left, right, left, and out at the top. One more net's worth
// of height each time, terrace and all, is two beats and a half a throw. Somebody lives at the foot of it, with TNT in its arms.
{
  part('tower');
  // LIGHT IT, LEAD IT, RUN. What the bot holds comes to meet the hop he makes anyway, and throws him onto the first net. The bot
  // runs after him, as far as its lane goes, and the TNT goes off over a grating with a '!' under it: six beats and a half later,
  // as he comes down on the third net and sees it. Whoever comes down late meets the bot instead: beaten, it drops the box burning, and
  // that does as well.
  // (The first net lies where the lid throws him, six metres on at the most: from the near half of it he would catch the edge of the second.)
  const g = switchFor('Tower: the boxes at the top of each throw'), grate = r(X + 12.5), lane = legs(5, 2.4), end = X + 12.95, side = 2.5, mid = X + 14.1, up = 5.6, n = 4, foot = Y + 1.4, high = foot + (n - 1) * up;
  terrace(X, grate - BOX, Y, 'Tower: the terrace below');
  terrace(grate + BOX, mid + side + 5, Y, 'Tower: the terrace under the nets');
  checkpoint(X + 3, Y, 'under the tower');
  for (const k of [-.5, .5]) crate(grate + k * BOX, Y - BOX, 'metal', 'Tower: the grating');
  crate(grate, Y - 2 * BOX, 'bang', "Tower: the '!' under the grating", { grp: g });
  foe('carrier', end - lane.range, Y, 'Tower: the bot with the TNT', { carry: 'tnt', ...lane, wake: 12.5, phase: .25 });
  for (let i = 0; i < n; i++) {
    const x = mid + (i % 2 ? -side : side), y = foot + i * up;
    add({ t: 'trampoline', p: [r(x), r(y), LINE], s: [4, .3, 4.4], bounce: 24, amp: 1.25, color: i % 2 ? BLUE : CORAL, grp: GR.movers, nm: `Tower: net ${i + 1}` });
    // (the first stands on steel, the others are held out from the chimney by two arms)
    if (!i) row(x - 1.5 * BOX, Y, ['metal', 'metal', 'metal'], 'Tower: what the first net stands on');
    else { beam('post', x, y - .5, LINE - 3.2, 4.4, .34, .34); for (const a of [-1.7, 1.7]) beam('timber', x + a, y - .5, LINE - 2.6, .26, .26, 1.9); }
    // (and has a box over it, where the throw before it is highest: behind his line, for a Spin)
    if (i) crate(x, y + 2.5, 'wood', `Tower: at the top of throw ${i}`, { p: [r(x), r(y + 2.5), LINE - 1.4], grp: g, outline: true });
  }
  // The chimney: four posts and a cloth let down the back of it.
  for (const x of [mid - 5, mid + 5]) { column('timber', x, Y, LINE - 3.3, .4, high + 8 - Y, .3, 10); column('coral', x, high + 8, LINE - 3.3, .45, .5, .4, 10); }
  for (const y of [Y + 5.4, high + 1.2, high + 7.3]) beam('post', mid, y, LINE - 3.3, 10.6, .4, .4);
  banner('scurve', mid - 2.2, high + 7, LINE - 3.6, 4.4, high + 5.4 - Y);
  phrase('tower', 'The tower', X + 3, Y, { mid: r(mid), side, up, n, low: r(Y + 5.4), bang: grate, end: r(end), wait: r(X + 4) });
  X = r(mid + (n % 2 ? side : -side) + 6.6); Y = r(high + up);
  crate(X + .4, Y + 2.2, 'wood', 'Tower: on the way out at the top', { p: [r(X + .4), r(Y + 2.2), LINE - 1.4], grp: g, outline: true });
}
// 20 · THE SHAFT. A kick on every beat, six of them.
/**
 * Two bare faces to kick between, `width` apart. A face whose top he could reach would be climbed, not kicked, so the
 * terrace at the top starts half a metre behind the far one: the last kick carries him over that parapet.
 */
const PARAPET = .5;
const shaft = (x: number, foot: number, top: number, width: number, nm: string): void => {
  add({ t: 'wall', p: [r(x - .5), r(foot + 2.5), LINE], s: [1, r(top - foot + 1.5), DEPTH], tex: 'pavement', color: LILAC, paint: 'big-waves-plum|cream', grp: GR.climb, nm: `${nm}: near face` });
  add({ t: 'wall', p: [r(x + width + PARAPET / 2), r(foot), LINE], s: [PARAPET, r(top - foot), DEPTH], tex: 'pavement', color: LILAC, paint: 'big-waves-plum|cream', grp: GR.climb, nm: `${nm}: far face` });
  // (the near one ends over the way in, a hand's breadth under his first kick at it. Who is late with that one slides off its lower edge: so
  // there is a canopy over the door, which he comes to stand on, and jumps on from)
  deck(x - .1, x + 1.1, foot + 2.72, `${nm}: the canopy over the way in`, CORAL, .22, 'coral|cream|free');
  // (the back of it, a band for every kick)
  for (let y = foot, k = 0; y < top - .1; y += 2.1, k++) { const tall = Math.min(2.1, top - y); beam(k % 2 ? 'lilac' : 'violet', x + width / 2, y + tall / 2, LINE - 3.2, width + 1, tall, .5); }
};
{
  part('shaft');
  // (as high as this and no higher: a kick that comes late lifts him less, and one a few steps late, six times over, still has to clear the parapet)
  const width = 4.8, x = X + 15.2, mid = r(x + width / 2), top = r(Y + 11.4), lane = legs(6, 2);
  terrace(X, x + width, Y, 'Shaft: the terrace below');
  checkpoint(X + 3, Y, 'under the shaft');
  // OVER THE WALL THAT WALKS. A bot with a box of steel goes to and fro before the shaft, and at the foot of that stands a gunner, who
  // wakes when somebody comes over the bot: his count is four beats, the way to him is one. Come through the doorway spinning. Who
  // stands and looks is shot at every four beats, and has the steel to go back behind.
  foe('carrier', X + 9.6, Y, 'Shaft: the bot with the steel box', { carry: 'metal', ...lane, wake: 13, phase: 1.67 });
  foe('sentry', x + 1.7, Y, 'Shaft: the gunner at the foot of it', { cycle: r(4 * 28 / 60), wake: 8 });
  shaft(x, Y, top, width, 'Shaft');
  // KICK, SPIN, KICK. Right, left, right: a box beside the face he is on the way to, a hand's breadth behind his line. Who only kicks passes them.
  for (const [i, y] of [4.4, 6.6, 8.8].entries()) { const at = r(i % 2 ? x + .7 : x + width - .7); crate(at, Y + y, 'wood', `Shaft: between kicks ${i + 2} and ${i + 3}`, { p: [at, r(Y + y), LINE - 1.4] }); beam('timber', at, Y + y - .12, LINE - 1.8, BOX + .3, .2, 1.8); }
  // THE SEVENTH KICK. One more hangs over the mouth: back over it from the terrace at the top, against the near face, and out again.
  crate(mid, top + 5, 'wood', 'Shaft: the seventh kick', { p: [mid, r(top + 5), LINE - 1.4] });
  beam('timber', x - .5, top + 5.7, LINE - 1.4, .3, 3.4, .3); beam('timber', (x - .5 + mid) / 2, top + 5.5 + BOX, LINE - 1.4, mid - x + 1, .26, .26); beam('grey', mid, top + 5.2 + BOX, LINE - 1.4, .08, .5, .08);
  phrase('shaft', 'The shaft', X + 3, Y, { wait: r(X + 4.5), left: r(x), right: r(x + width), top });
  X = r(x + width + PARAPET); Y = top;
}
// 21 · ENCORE. Everything once, without stopping: pipe, ladder, net, ball; net, rope, rail, pipe.
{
  part('encore');
  terrace(X, X + 8.05, Y, 'Encore: the terrace below');
  checkpoint(X + 3, Y, 'before the encore');
  const a = pipe('Encore: the first pipe', X + 12, Y, 2, [3.5, 5], [4, 0], CREAM), top = a.eastY;
  ropeLadder(a.east + 2.3, top + 5.4, 7, .14, 5, late(-4.6), 'Encore: the ladder');
  const n0 = a.east + 4.6, n1 = n0 + 5, up = top + .6;
  net(n0, n1, up, 'Encore: the net', 28);
  // ONE OF EVERYTHING, where it has been met before: a box at the top of a leap, a watcher on the way up from a net, a box to hit from a rope.
  crate(n0 + .5, up + 3.3, 'wood', 'Encore: at the top of the leap', { p: [r(n0 + .5), r(up + 3.3), LINE - 1.55] }); beam('post', n0 - .9, up + 3.6 + BOX, LINE - 1.9, 3.4, .24, .24);
  foe('floater', (n0 + n1) / 2 + 1.2, up + 6.5, 'Encore: the watcher over the net', { aloft: true, range: 0, speed: 0, phase: 2.6 });
  const ball = (n0 + n1) / 2 + 5.4, pivot = up + 12;
  add({ t: 'pendulum', p: [r(ball), r(pivot), LINE], len: 8, amp: .7, speed: swing(4), phase: 0, yaw: 100, grp: GR.movers, nm: 'Encore: the ball' });
  const p0 = r(ball + 3.4), perch = r(pivot - 3.6), spring = r(p0 + 9), p1 = r(spring + 3.2);
  deck(p0, p1, perch, 'Encore: the perch', MINT, 2.4);
  checkpoint(p0 + 5, perch, 'halfway through the encore'); // (past where the chain sets him down: a box he lands on throws him back up)
  // THE SPRINGBOARD. A hop, two arrows, and he is over the hem of the cargo net and comes down in the middle of it, where a jump of his own only
  // gets him to its edge. (Whoever comes down behind them runs off the end of the perch, and the same net, which hangs down past it, has him.)
  row(spring - BOX, perch, ['metalbounce', 'metalbounce'], 'Encore: the springboard on the perch');
  water(a.east, p0, top - 1, 'Encore: the first drop');
  const wide = 3.2, hem = perch + 4.4, mid = spring + 3.4 + wide / 2, rope = mid + 4.6;
  ropeLadder(mid, hem, 6.2, .12, 3, late(-1.75, 3), 'Encore: the cargo net', wide);
  // (whoever holds Jump on the arrows would be thrown over the net, and past the rope as often as not: the yard over it sends him down on it)
  add({ t: 'platform', p: [r(spring + 3.4), r(perch + 8.05), LINE], s: [5, .5, 1.1], tex: 'pavement', color: BLUE, paint: 'blue|blue|free', edgeGrinding: false, grp: GR.climb, nm: 'Encore: the yard over the cargo net' }); beam('post', mid, perch + 7.6, LINE - 2.1, .3, 1.3, .3); beam('post', mid, perch + 8.05, LINE - 1.3, .26, .26, 1.6);
  swingRope(rope, perch + 9.8, 9.4, .28, late(-2.05, 3), 'Encore: the rope', 3);
  crate(rope + 1, perch + 6.2, 'wood', 'Encore: at the end of the rope', { p: [r(rope + 1), r(perch + 6.2), LINE - 1.25] });
  beam('post', rope + .5, perch + 10.14, LINE - 1.5, 1.6, .24, .24); beam('grey', rope + 1, perch + (6.2 + BOX + 10.1) / 2, LINE - 1.25, .08, 3.9 - BOX, .08);
  // THE RAIL IS TOO SHORT, but a '!' stands on it, and what he has to do to get there goes on being enough: Grind, held. The boxes it makes real
  // stand on the deck of the last pipe, which reaches back to under the end of the rail: whoever jumps over the '!' comes down on that, among
  // what he might have had, and rides on. So does whoever slips off its end; only who lets go in its first metres falls short of it.
  const s0 = r(rope + 5.4), y0 = r(perch + 3.2), run = 5.7, fall = .92, bang = 4.3, foot = r(y0 - fall - 4), g = switchFor('Encore: the rest of the rail');
  rail([s0, y0, LINE], [[0, 0, 0], [run, 0, -fall]], BED, 'Encore: the rail', .3);
  crate(s0 + bang, y0 - fall * bang / run, 'bang', "Encore: the '!' on the rail", { grp: g });
  const end = row(s0 + run + 5, foot, ['wood', 'wood', 'wood', 'wood', 'wood'], 'Encore: the rest of the rail', { grp: g, outline: true });
  const b = pipe('Encore: the last pipe', end + 4.6, foot, 2, [4.5, 5], [4.5, 0], MINT), quay = r(s0 + run + .9);
  deck(quay, b.west - 4.5, foot, 'Encore: the deck under the end of the rail', MINT, 1.4);
  water(p1, quay, perch - 1, 'Encore: the second drop');
  phrase('encore', 'Encore', X + 3, Y, { lip: a.west, out: a.east, outY: a.eastY, p1, perch, spring, net: r(mid + wide / 2), rail: s0, end, out2: b.east, outY2: b.eastY });
  X = b.east; Y = b.eastY;
}
// 22 · THE LAST BOUNCE. Out of the last pipe onto the biggest net of the course, and up the side of the lighthouse.
{
  part('last');
  const n0 = X + .7, n1 = X + 8.2, up = 13.8; // (the net reaches under the gallery's edge: who rolls off it is thrown again)
  net(n0, n1, Y - .4, 'The last bounce', 36, 'red');
  water(X, X + 8.4, Y - 1, 'The last bounce: the drop');
  phrase('last', 'The last bounce', X - 11, Y, { net: r(X + 3.95), gallery: r(Y + up), x: r(X + 8.4), y: Y });
  // THE HIGH STRIKER. He is the puck. On the way up his body takes a box on each of the first three half beats, and at the very top, where the
  // fourth would be, hangs the bell: a green '!', a hand's breadth further back, which wants a Spin of its own (begun anywhere from the second box
  // on). It comes into the picture late, so arrows run up the pole to it from the net on. Whoever misses it goes back over the edge of the
  // gallery and is thrown again.
  const post = r(X + 9.35), back = LINE - 3.3, hung = LINE - 1.1, rung = LINE - 1.2;
  X = r(X + 8.4); Y = r(Y + up);
  const yard = (x: number, y: number, z: number): void => { // (what hangs there, from the pole)
    beam('post', (x + post) / 2, y + BOX + .36, back + .3, Math.abs(post - x) + .5, .24, .24); beam('post', x, y + BOX + .2, (back + z) / 2, .2, .22, Math.abs(back - z) + .5); };
  for (const [i, [dx, dy]] of [[-3.6, -6.26], [-2.5, -.63], [-1.5, 3.31]].entries()) { crate(X + dx, Y + dy, 'wood', `The last bounce: note ${i + 1}`, { p: [r(X + dx), r(Y + dy), hung] }); yard(X + dx, Y + dy, hung); }
  crate(X + .7, Y + 6, 'nitrobang', 'The last bounce: the bell', { p: [r(X + .7), r(Y + 6), rung] }); yard(X + .7, Y + 6, rung);
  for (const dy of [-11, -8.6, -6.2, -3.2, 1.9, 3.3, 4.7]) for (const k of [-1, 1]) beam('yellow', post + k * .44, Y + dy, back + .58, 1.3, .3, .16, 0, -45 * k);
  // (and for whoever holds Jump on the net, a life at the very end of the pole)
  crate(post, Y + 9.6, 'life', 'The last bounce: at the end of the pole', { p: [post, r(Y + 9.6), hung] }); yard(post, Y + 9.6, hung);
  column('timber', post, BED, back, .42, Y + 11.4 - BED, .24, 12); column('gold', post, Y + 11.4, back, .42, .5, .2, 12);
  // What it sets off hangs across the gallery: a garland of crackers, a half beat from each to the next.
  const string: [number, number][] = [[-.45, 6.2], [2, 5.7], [4.45, 5.3], [6.92, 5.2], [9.38, 5.4]], rope: [number, number][] = [[-.45, 8], [.95, 7.8], [2, 7.3], [4.45, 6.8], [6.92, 6.7], [9.38, 6.9], [11.7, 7.5]];
  for (const [i, [dx, dy]] of string.entries()) {
    crate(X + dx, Y + dy, i ? 'tnt' : 'nitro', `The last bounce: ${i ? `cracker ${i}` : 'the first of the string'}`, { p: [r(X + dx), r(Y + dy), LINE - 3.6] });
    const hook = rope.find(([x]) => x === dx)![1]; beam('coral', X + dx, Y + (dy + BOX + hook) / 2, LINE - 3.6, .07, hook - dy - BOX, .07);
  }
  for (let i = 1; i < rope.length; i++) { const [[x0, y0], [x1, y1]] = [rope[i - 1], rope[i]]; beam('coral', X + (x0 + x1) / 2, Y + (y0 + y1) / 2, LINE - 3.6, Math.hypot(x1 - x0, y1 - y0) + .04, .09, .09, 0, Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI); }
  mast(X + 11.7, Y + 5.6, LINE - 2.1);
}
deck(X, X + 23, Y, 'The lighthouse gallery', CREAM, 1.4, 'planks|red|free'); deck(X + 23, X + 24.2, Y + 1.5, 'The lighthouse gallery: the end of it', CREAM, 2.9, 'planks|red|free'); // (still the last phrase's: what stands on it is counted with it)
{
  // The lighthouse, out of the sea to over his head: bands of ten metres, the lamp and its cap.
  const x = X + 8, z = LINE - 7.6, bands = 12, foot = BED, tall = (Y - 1.4 - foot) / bands, wide = (k: number): number => 5.2 - 1.3 * k / bands;
  for (let k = 0; k < bands; k++) column(k % 2 ? 'cream' : 'red', x, foot + k * tall, z, wide(k), tall, wide(k + 1), 24);
  column('cream|planks', x, Y - 1.4, z, 4.1, 1.4, 5.4, 24); column('red', x, Y, z, 3, 4.6, 2.8, 24); column('grey', x, Y + 4.6, z, 3.5, .4, 3.5, 24);
  column('yellow', x, Y + 5, z, 1.9, 2.8, 1.9, 16); column('red', x, Y + 7.8, z, 3.3, 2.4, .3, 24); column('gold', x, Y + 10.2, z, .4, .8, .3, 12);
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; column('grey', x + Math.cos(a) * 2.5, Y + 5, z + Math.sin(a) * 2.5, .1, 2.9, .1, 6); }
  prop('umbrella', X + 18.4, Y, LINE - 1.8, 30); prop('beach_chair', X + 19.6, Y, LINE - 1.6, 170);
}

part('');
const groups: CustomGroup[] = [
  { id: GR.deck, nm: 'Decks and water' }, { id: GR.pipes, nm: 'Pipes' }, { id: GR.crates, nm: 'Boxes and fruit' },
  { id: GR.foes, nm: 'Enemies' }, { id: GR.movers, nm: 'Nets, ropes and rails' }, { id: GR.camera, nm: 'Camera and line' }, { id: GR.finish, nm: 'Finish' }, { id: GR.climb, nm: 'Ladders and rigging' },
].map(g => ({ ...g, editorOnly: true })), wired = [...groups, ...switches];

// The line, the view and the way out.
const LENS = { fov: 18, distance: 52, pitch: 6 };
const EYE_UP = r(LENS.distance * Math.sin(LENS.pitch * Math.PI / 180)), EYE_OUT = r(LENS.distance * Math.cos(LENS.pitch * Math.PI / 180));
/** A side view: the line is held between two unseen walls and looked at across it through a long lens, which comes in over
 * the first `feather` metres of it and goes out over the last. (A view is feathered in from its nearest side, so its volume
 * has to be deeper than that across the line too.) */
const sideView = (x0: number, x1: number, y: number, tall: number, feather: number, nm: string, loop: number | null = null): void => {
  const mid = r((x0 + x1) / 2), span = r(x1 - x0);
  add({ t: 'zone', p: [mid, 0, LINE], s: [span, 1, 12], dir: 'E', sideOn: true, grp: GR.camera, nm: `${nm}: the line` });
  // (round a loop the game keeps him in its own two lanes: the walls stop a metre short of where those join the line)
  const gap = LOOP.radius + 1 + 8 + 1, runs: [number, number][] = loop === null ? [[x0, x1]] : [[x0, loop - gap], [loop + gap, x1]];
  for (const [w0, w1] of runs) for (const z of [-.83, .83]) add({ t: 'wall', p: [r((w0 + w1) / 2), r(y - 40), r(LINE + z)], s: [r(w1 - w0), r(tall + 60), .6], invisible: true, containment: true, grp: GR.camera, nm: `${nm}: line wall` }); // (`containment`: or, right foot first and Grind held, he rides along this wall that nobody sees)
  add({ t: 'camnode', p: [mid, r(y + 6), LINE], s: [span, r(tall + 120), 2 * feather + 16], cameraView: true, cameraPresentationOnly: true, cameraKeepDistance: true, cameraTelephoto: true,
    cameraPosition: [mid, r(y + 3.4 + EYE_UP), r(LINE + EYE_OUT)], cameraTarget: [mid, r(y + 3.4), LINE], cameraFollowDistance: LENS.distance,
    cameraFov: LENS.fov, cameraAspect: r(16 / 9), radius: feather, grp: GR.camera, nm: `${nm}: the long lens` });
};
LINE = 0;
sideView(r(PHRASES[0].from[0] - 18), FRONT_END, 0, 40, 26, 'The front'); // (two thirds of the way in where he starts)
LINE = CLIMB.z;
// The lane of the pier. It starts at the bend already pointing into the screen.
for (const z of [12, -30, BEND.z - S - 60]) add({ t: 'camnode', p: [BEND.x, BEND.y, r(z)], radius: 0, grp: GR.camera });
// Up the harbour wall the shot comes down behind him and looks up it: the next ladder is always over his head in the picture.
{
  const mid = (WALL.foot + WALL.top) / 2, z = r(BEND.z - WALL.s + 1);
  add({ t: 'camnode', p: [BEND.x, r(mid + 1), z], s: [14, r(WALL.top - WALL.foot + 7), 9], cameraView: true, cameraPresentationOnly: true,
    cameraPosition: [BEND.x, r(mid + 1.4), r(z + 12.5)], cameraTarget: [BEND.x, r(mid + 3), z], cameraFollowDistance: 12.5, cameraFollowTargetHeight: 2.6, cameraFov: 48, radius: 4, grp: GR.camera, nm: 'The wall: looking up it' });
}
sideView(TURN.x, X + 40, CLIMB.y, 160, 26, 'The climb', LOOP.x);
add({ t: 'gate', p: [r(X + 14.6), Y, LINE], yaw: 90, grp: GR.finish }); // (far enough along that whoever rings the bell late still sees the last cracker go off)

// ================================================================= FRUIT ==
/**
 * The course has no music but its own, and the fruit is its metronome. Each of these hangs on the way of a clean ride where
 * it is taken so that it is HEARD on a half beat, counted from a take-off: ridden well, a jump ticks evenly from the lip to
 * the landing, and a rail all the way round the bend. They are read off the ride the route bot makes, as metres from each
 * phrase's start. Move a part of the course and they have to be read again: `node tools/pier-pressure-bot.mjs --fruit`.
 */
const RIDE: Record<string, [number, number, number?][]> = {
  count: [[15.71,1.1], [17.96,1.1], [20.06,1.1], [22.01,1.1], [24.26,1.65], [26.51,3.18], [28.16,2.49], [29.96,1.3], [32.66,2.15], [34.61,3.6], [36.56,2.99], [38.36,1.8], [40.91,2.48], [43.01,4.4], [44.96,2.89], [47.21,2], [49.46,3.15], [51.26,4.54], [53.36,3.99], [55.16,2.8], [66.71,8.02], [68.36,6.11], [69.71,3.1]],
  refrain: [[14.99,3.52], [17.73,2.52], [18.47,0.5]],
  triple: [[17.89,1.92], [17.89,4.82], [19.68,-1.4], [31.22,2.25], [31.38,5.18], [45.49,3.9], [48.41,6.79], [49.24,5.36], [50.81,2.2]],
  net: [[19.42,3.2], [22.2,2.55], [23.72,4.21], [22.87,0.4], [24.98,7.63], [27.46,2.21], [38.34,5.61], [41.12,8.64], [42.02,7.13], [42.77,4.1]],
  ladder: [[18.25,3.29], [21.51,5.97], [22.64,6.66], [24.78,5.68], [25.79,3.74], [26.42,1.11], [39.21,4.5], [42.59,7.2], [43.26,6.03], [43.79,3.44], [46.49,1.3]],
  grind: [[19.64,2.68,-0.75], [22.55,0.94,-0.75], [24.82,0.45,-0.75], [28.35,0.36,-0.75], [32.2,0.49], [36.69,-0.44,-0.38], [41.8,-0.3,-0.57], [46.18,-0.34], [50.82,-0.53,-0.46], [55.78,-0.3,-0.57], [60.16,-0.41], [64.61,-1.6], [69.03,3.97], [71.88,3.58], [73.78,1.3]],
  chain: [[19.52,3.42], [22.37,2.45], [23.74,4.21], [22.9,0.4], [24.89,7.39], [26.63,8.79], [27.76,10.79], [30.28,9.86], [31.54,7.85], [32.3,5.05], [36.07,8.93], [39.52,8.21], [40.13,6.97], [40.84,3.96], [44.39,-2.2], [53.03,6.42], [55.81,12.3], [57.31,10.8], [57.46,9.49], [58.43,5.69]],
  bend: [[19.68,2.65,-0.75], [22.81,1.86,-0.75], [24.57,1.79,-0.75], [27.9,1.66,-0.75], [31.32,1.52,-0.75], [35.1,1.37,-0.75], [38.97,1.21,-0.79], [42.84,1.05,-1.64], [46.39,0.89,-3.6], [49.29,0.72,-6.56], [51.23,0.55,-10.34], [51.93,0.39,-14.31], [51.95,0.23,-18.44], [51.95,0.04,-22.99], [51.95,-0.14,-27.63], [51.95,-0.33,-32.37], [51.95,-0.43,-36.96], [51.95,-1.6,-41.45]],
  slalom: [[-1.6,1.8,-21.61], [-1.13,2.89,-25.14], [-0.47,2.98,-28.94], [1.6,1.8,-32.78], [1.6,1.8,-36.34], [1.13,2.89,-40.19], [0.52,3.04,-43.75], [-1.02,1.8,-47.78], [-1.02,1.8,-51.67], [-0.51,2.95,-55.55], [0.15,2.89,-59.43], [0,1.8,-63.62], [0,1.8,-67.54], [0,2.89,-71.18], [0,2.98,-75.1], [0,0.37,-78.75]],
  swings: [[0,3.7,-25.8], [0,4.41,-28.65], [-0.01,2.75,-30.79], [1.61,4.21,-36.89], [0.04,5.69,-43.21], [0.04,3.59,-44.1]],
  zigzag: [[0.41,8.46,-19.92], [1.73,10.44,-21.33], [2.16,9.49,-23.68], [2.16,8.23,-24.05], [2.16,5.64,-25.01], [-0.49,9.82,-28.52], [-1.73,11.94,-29.84], [-2.16,10.99,-32.2], [-2.16,9.73,-32.56], [-2.16,7.14,-33.53], [0.41,11.46,-36.94], [1.73,13.44,-38.35], [2.16,12.49,-40.71], [2.16,11,-41.31], [2.16,8.64,-42.04], [0.11,12.96,-45.77], [0.04,14.86,-47.59], [0.04,14.06,-49.88], [0.04,12.5,-50.73], [0.04,10.14,-51.46], [0,7.1,-54.82]],
  wave: [[0,2.25,-8.02], [0,1.1,-9.97], [0,1.82,-12.52], [0,3.48,-14.62], [0,2.25,-16.42], [0,1.1,-18.37], [0,1.82,-20.92], [0,3.48,-23.02], [0,2.25,-24.82], [0,4.18,-27.07], [0,6.13,-28.72], [0,6.97,-31.12], [0,4.76,-32.62], [0,1.55,-33.52], [0,1.1,-38.62], [0,1.1,-40.87], [0,1.1,-42.67], [0,1.1,-44.92], [0,1.1,-46.87], [0,1.1,-51.07]],
  wall: [[-1.98,1.1,-6.59], [0.09,3.34,-7.47], [-0.39,7.03,-7.47], [1.23,9.55,-7.29], [-0.78,11.63,-7.47], [-1.38,13.6,-9.04]],
  turn: [[0,3.39,-19.32], [0,2.52,-22.32], [0,5.02,-23.78], [0,0.4,-22.69], [0,7.52,-24.74], [0,2.16,-27.4], [0,7.2,-37.16], [0,11.3,-37.16], [0,13.73,-37.16], [0,1.89,-42.64], [0,1.85,-44.38], [0,1.94,-47.41], [0,2.97,-50.19], [0,2.53,-53.99], [0,1.57,-57.55], [0.29,1.49,-61.14], [1.6,1.41,-64.82], [3.74,1.32,-67.85], [6.64,1.24,-70.24], [9.85,1.17,-71.71], [13.38,1.09,-72.32], [17.31,1,-72.35], [21.28,0.92,-72.35], [25.31,0.83,-72.35], [29.29,0.78,-72.35], [33.4,0.14,-72.43]],
  cargo: [[16.73,7.21,0.04], [14.49,5.47,0.53], [15.57,1.85,1.3], [19.28,1.1,1.61], [25.8,1.1,1.01], [33.25,1.1,0.01], [39.01,1.78,0.01], [44.84,2.9,0.01], [48.8,4.67], [55.85,7.78], [59.58,9.59], [63.73,11.98], [68.01,12.54]],
  ropes: [[19.15,6.26], [28.63,8.3], [36.94,13.6], [39.19,14.21], [42.34,17.85], [44.44,17.03], [45.49,14.68], [48.76,10.1]],
  uphill: [[18.3,3.95], [21.83,4.89], [23.21,2.13], [24.1,-0.25], [38.91,8.49], [41.81,9.17]],
  balls: [[19.01,5.27], [23.2,6.89], [7.06,2.37,-0.56], [11.1,2.4,-0.58], [14.15,2.56], [27.55,8.36], [33.4,11.51], [35.38,10.6], [37.43,10]],
  tower: [[12.36,4.94], [13.11,2.99], [10.02,9.82], [10.17,11.86], [10.7,13.96], [11.91,15.47], [12.03,17.46], [11.5,19.56], [10.29,21.07], [10.18,23.06], [11.63,25.16], [12.47,26.26], [14.77,28.12], [16.21,26.57], [16.94,25.21]],
  shaft: [[15.68,7.22], [13.52,9.45], [15.68,11.67], [13.52,13.9], [18.88,12.5], [15.9,15.84]],
  encore: [[25.04,6.29], [27.81,5.4], [29.56,5.65], [31.15,10.53], [32.96,13.87], [38.32,14.24], [56.35,17.36], [48.37,15.67], [50.47,16.52], [52.57,15.59], [60.87,19.24], [61.77,17.03], [66.72,14.09], [69.19,13.69], [71.49,11.27], [74.6,11.18,-0.58], [78.44,11.26], [81.52,9.88]],
  last: [[14.35,2], [14.57,0.6], [16.29,11.36], [17.58,16.97], [19.49,20.33], [20.54,16.97], [23.04,14.9]],
};
for (const { id, from } of PHRASES) for (const [dx, dy, dz = 0] of RIDE[id] ?? []) add({ t: 'wumpa', p: [r(from[0] + dx), r(from[1] + dy), r(from[2] + dz)], grp: GR.crates });

export const PIER_PRESSURE_LEVEL: CustomLevelData = {
  v: 1, name: 'Pier Pressure', spawn: [PHRASES[0].from[0], .1, 0], killY: -40, components, groups: wired,
  cameraRig: { camDist: 7.5, camHeight: 6.6, camPitch: 28, camFov: 58 }, cameraAirLift: 1, cameraLookAhead: 6,
  trampolineCamera: { weight: .85, sideTilt: 26 },
  // (a clean ride reads 82 s on the trial's clock, with the numbered boxes on the way; with every button eight steps late, 85 s)
  medalTimes: { gold: 95, silver: 120, bronze: 160 },
  ...shopifyParkDaylight(),
  // The beach the whole ride is made towards: its globe stands straight ahead up the pier, its docks and its town under the
  // climb. (What its town has west of there is left out: the front looks out over open water, and the beach comes to meet it.)
  shopifySet: { park: 'beach', at: [r(BEND.x - 28), r(SEA + 2.88), r(CLIMB.z - 186)], west: r(BEND.x - 28 - 176), ...scenery },
};

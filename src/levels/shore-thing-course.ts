import type { CustomComponent } from '../level';

/**
 * SHORE THING, the ground. One bay seen twice: along its west beach into the screen, then along its north shore from the side,
 * with the water in front and the jungle behind. Every number that the friend beside you (src/coach/shore-thing.ts) has to know
 * about the place is exported from here, so he can never talk about a log that is somewhere else.
 *
 * Nothing here can kill him. Whatever is missed is missed onto lower ground that goes on, never back. He climbs on his feet and
 * comes down on his wheels: a board that has stopped on a rising slope of a side line does not get going again, so the only one
 * (the kicker at the end of the long hill) has the whole hill behind it. The distances are the player's own, measured
 * (docs/SHORE_THING.md): a tapped jump goes 5.1 m far and 2.1 m high, two taps 8.6 and 3.8, a slam on the trampoline 11 m up, and a
 * board that rolls off an edge drops onto a log set 2.3 m out and .4 m down by itself.
 *
 * What is stood on is drawn in shore-thing-scenery.ts, two centimetres lower, so that sand can run out into the water and grass
 * into the trees: the blocks here are felt and not seen.
 */
export type P3 = [number, number, number];
const r = (v: number): number => Math.round(v * 1000) / 1000;
const mid = (a: number, b: number): number => r((a + b) / 2);

/** The authored crate grid: crates are enlarged x1.2 at build time, so three of them fill 3.456 m. */
export const G = .96, BOX = 1.152;
export const GR = { ground: 1, boxes: 2, water: 3, play: 4, camera: 5, dressing: 80 } as const;

// ---------------------------------------------------------------- where things are --
/** The one line that the side view is played on (z), and the level of its first decks. */
export const LINE = -200, HIGH = 7.5;
/** Into the screen: distances up the beach (-z). */
export const BEACH = { rocks: [19, 37], boxes: 68, more: [76.5, 83.5, 90.5], log: 127, log2: 138, logY: .5, ledge: 151, ledgeY: 2, stop: 160, steps: [168, 175.5, 183], court: 183 } as const;
/** From the side: x along the line. */
export const SHORE = {
  turn: 14, narrow: 24, hop: 38,
  fence: 70, fenceH: 3, pond: [105, 117.4], bedY: 5.3, rock: [111.6, 114.2], rockY: 7,
  lid: 133, lidHalf: BOX * 1.5, cave: [124, 161], caveY: 2, board: 144, mouth: 157, planks: [148, 223],
  ride: [161, 173], pier: 188, pierY: 1.4, rideY: .2, stop: 197, piles: [205, 213], sand: [224, 236],
  step: 236, stepY: 3.8, sail: [244.4, 248.4], sailY: 4.5, topY: 12.4, topStop: 263, topPile: 277,
  log: [330, 332.3, 346.3], midY: 9.6, midPiles: [360, 366], log2: [392, 394.3, 418.3], poolY: 6.6, bankStop: 424,
  moss: [432, 441.5], lip: 443, wall: 3.5, ridge: 453, out: 462, ridgeY: 5.6, wall2: 2.5,
  down: [472, 512], dipY: 2.8, kick: 520, edgeY: 5, lowY: 1.6, piles2: [540, 547], sand2: [568, 582], shelf: 582, shelfY: 5.2, lid2: 589, cove: [582, 666], coveY: 0, gate: 652, end: 666,
} as const;

const parts: CustomComponent[] = [];
const add = <T extends CustomComponent>(c: T): T => { parts.push(c); return c; };
const BASE = -6, FELT = { invisible: true } as const;
/** What wheels roll on: planks along the little beach, old paving up in the hotel's garden. Sand stops them. (`tex` is what it sounds like.) */
const WOOD = { tex: 'treehouse-timber' }, PAVED = { tex: 'bay-paving' };
/** A block of ground from x0 to x1, z0 to z1, with its top at y. */
function ground(x0: number, x1: number, z0: number, z1: number, y: number, nm: string, o: Partial<CustomComponent> = {}, base = BASE): void {
  add({ t: 'platform', p: [mid(x0, x1), mid(y, base), mid(z0, z1)], s: [r(x1 - x0), r(y - base), r(Math.abs(z1 - z0))], tex: 'sunny-sand', nm, grp: GR.ground, ...FELT, ...o } as CustomComponent);
}
/** Ground on the line: six metres deep, so that Grind pressed in the air never finds the deck's own edge. */
const deck = (x0: number, x1: number, y: number, nm: string, o: Partial<CustomComponent> = {}, base = BASE): void => ground(x0, x1, LINE + 3, LINE - 3, y, nm, o, base);
/** A slope on the line, from y0 at x0 to y1 at x1, on ground of its own. */
function slope(x0: number, y0: number, x1: number, y1: number, nm: string, tex: string): void {
  const low = Math.min(y0, y1);
  add({ t: 'ramp', p: [mid(x0, x1), low, LINE], len: r(x1 - x0), rise: r(Math.abs(y1 - y0)), w: 6, yaw: y1 > y0 ? -90 : 90, tex, nm, grp: GR.ground, ...FELT });
  deck(x0, x1, low, `${nm}, under it`);
}
const box = (x: number, y: number, z: number, kind: NonNullable<CustomComponent['kind']> = 'wood', nm = 'Box', o: Partial<CustomComponent> = {}): void => { add({ t: 'crate', kind, p: [r(x), r(y), r(z)], nm, grp: GR.boxes, ...o }); };
const stack = (x: number, y: number, n: number, nm: string): void => { for (let j = 0; j < n; j++) box(x, y + j * G, LINE, 'wood', nm); };
const stop = (x: number, y: number, z: number): void => { add({ t: 'checkpoint', p: [x, y, z], nm: 'Checkpoint', grp: GR.play }); };
const block = (x0: number, x1: number, y: number, h: number, z0: number, z1: number, nm: string, o: Partial<CustomComponent> = {}): void => {
  add({ t: 'wall', p: [mid(x0, x1), y, mid(z0, z1)], s: [r(x1 - x0), h, r(Math.abs(z1 - z0))], tex: 'treehouse-stone', nm, grp: GR.ground, ...FELT, ...o });
};
/** A rock with a slanting face, from (x0, z0) to (x1, z1) as seen from in front of it: who only pushes on slides along it and past. */
export type Slant = readonly [x0: number, z0: number, x1: number, z1: number, y: number, h: number];
export const SLANTS: Slant[] = [];
function slant(x0: number, z0: number, x1: number, z1: number, y: number, h: number, nm: string): void {
  SLANTS.push([x0, z0, x1, z1, y, h]);
  const deep = 2.4, l = Math.hypot(x1 - x0, z1 - z0), [ux, uz] = [(x1 - x0) / l, (z1 - z0) / l]; // (its other side is away from him: behind the face, seen up the beach)
  const [nx, nz] = ux > 0 ? [uz, -ux] : [-uz, ux];
  add({ t: 'wallpath', p: [r(x0), y, r(z0)], pts: [[0, 0, 0, 0], [r(x1 - x0), r(z1 - z0), 0, 0], [r(x1 - x0 + nx * deep), r(z1 - z0 + nz * deep), 0, 0]], w: .6, rise: h, collisionHeight: h, invisible: true, nm, grp: GR.ground });
}
/** Fruit, a metre over the ground at y. */
const fruit = (x: number, y: number, z = LINE): void => { add({ t: 'wumpa', p: [r(x), r(y + 1), r(z)], nm: 'Fruit', grp: GR.boxes }); };
const row = (x0: number, x1: number, n: number, y: number | ((x: number) => number)): void => { for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * i / (n - 1); fruit(x, typeof y === 'number' ? y : y(x)); } };
/** The way a jump goes, drawn in fruit: from x0 to x1, `rise` high in the middle, over ground at y. */
const arc = (x0: number, x1: number, y: number, rise: number, at: readonly number[]): void => { for (const f of at) fruit(x0 + (x1 - x0) * f, y + rise * 4 * f * (1 - f)); };

// ---------------------------------------------------------------- up the beach --
ground(-9.6, 9.6, 18, -BEACH.ledge, 0, 'Beach');
// Two rocks to walk around, one from either side. The fruit goes round them first.
slant(-10.4, -BEACH.rocks[0] + 6.6, 1.4, -BEACH.rocks[0] - 1, 0, 2.4, 'Rocks to walk around'); slant(10.4, -BEACH.rocks[1] + 6.6, -1.4, -BEACH.rocks[1] - 1, 0, 2.4, 'Rocks to walk around');
for (const [x, z] of [[0, -6], [1.4, -9.4], [3.2, -12.8], [4.8, -16.2], [5.2, -19.6], [4.4, -22.8], [2, -25.8], [-1, -28.4], [-3.6, -31.2], [-5, -34.4], [-5.2, -37.8], [-4.4, -41.2], [-2.8, -44.6], [-1.2, -48], [-.2, -51.4], [0, -54.8]]) fruit(x, 0, z);
box(-2.6, 0, 12.4, 'life', 'Behind you');
for (const k of [-1, 0, 1]) for (const j of [0, 1]) box(k * G, j * G, -BEACH.boxes, 'wood', 'Boxes in the way');
for (const s of [-1, 1]) block(s < 0 ? -9.6 : 1.85, s < 0 ? -1.85 : 9.6, 0, 3.4, -BEACH.boxes + 1.1, -BEACH.boxes - 1.1, 'Rocks beside the boxes');
for (const s of [-1, 1]) slant(s * 10.4, -BEACH.boxes + 7, s * 1.9, -BEACH.boxes + 1, 0, 3, 'Rocks beside the boxes');
// (and more of them, where the fruit goes: at a run, one spin after the other)
for (const [i, d] of BEACH.more.entries()) for (let j = 0; j < (i === 1 ? 2 : 1); j++) box(i % 2 ? -2.2 : 2.2, j * G, -d, 'wood', 'Boxes along the way');
for (let z = -71.5; z > -97; z -= 2.5) fruit(-2.2 * Math.cos((z + BEACH.more[1]) / 7 * Math.PI), 0, z);
// Half a metre: low enough to look like nothing, and just too high to walk over. Then another, eleven metres on, for the rhythm of it.
for (const d of [BEACH.log, BEACH.log2]) {
  add({ t: 'platform', p: [0, BEACH.logY / 2, -d], s: [19.2, BEACH.logY, 1], tex: 'wood', nm: 'Driftwood log', grp: GR.ground, ...FELT });
  for (const [back, y] of [[2.6, .3], [1.4, 1.2], [0, 1.7], [-1.4, 1.2], [-2.6, .3]]) fruit(0, y, -d + back);
}
for (let z = -101; z > -122; z -= 3) fruit(0, 0, z);
for (const [back, y] of [[2.6, .8], [1.2, 1.9], [-.4, 2.5], [-2, 2.2]]) fruit(0, y, -BEACH.ledge + back);
ground(-9.6, 9.6, -BEACH.ledge, -BEACH.steps[0], BEACH.ledgeY, 'The ledge');
stop(0, BEACH.ledgeY, -BEACH.stop); for (const s of [-1, 1]) block(s < 0 ? -9.6 : 1.3, s < 0 ? -1.3 : 9.6, BEACH.ledgeY, 3.2, -BEACH.stop + 1, -BEACH.stop - 1, 'Rocks beside the checkpoint');
for (const s of [-1, 1]) slant(s * 5.8, -BEACH.stop + 4.2, s * 1.3, -BEACH.stop + .9, BEACH.ledgeY, 2.8, 'Rocks beside the checkpoint');
// Three steps up to the trees. He pulls himself up each of them; whoever jumps is up in two seconds.
export const STEP = (HIGH - BEACH.ledgeY) / BEACH.steps.length;
for (const [i, d] of BEACH.steps.entries()) {
  const y = r(BEACH.ledgeY + STEP * (i + 1)); if (i < 2) ground(-9.6, 9.6, -d, -BEACH.steps[i + 1], y, 'Steps up to the trees');
  for (const [back, up] of [[2.2, -1.6], [.9, -.5], [-.8, .2]]) fruit(0, y + up, -d + back);
}

// ---------------------------------------------------------------- round the corner --
// (the shape of the camera study's bend, driven thirteen ways on foot and on the board: whatever is held, he ends up on the line)
ground(-9.6, 30, -BEACH.court, LINE - 5, HIGH, 'Under the first trees');
// (they have the last word over the rocks that lean on them: without `containment` a slanting face squeezes whoever is pressed into its corner out through the edge)
const FENCE = { w: .6, rise: 60, collisionHeight: 60, invisible: true, containment: true, grp: GR.camera } as const;
add({ t: 'wallpath', p: [-9.3, -20, 16], pts: [[0, 0, 0, 0], [0, LINE + 80 - 16, 5, 0], [4, LINE + 68 - 16, 5, 0], [4, LINE - 1.05 - 16, 13, 0], [33.8, LINE - 1.05 - 16, 0, 0]], ...FENCE, nm: 'Edge of the jungle' });
add({ t: 'wallpath', p: [9.3, -20, 16], pts: [[0, 0, 0, 0], [0, LINE + 80 - 16, 5, 0], [-4, LINE + 68 - 16, 5, 0], [-4, LINE + 12 - 16, 0, 0], [4.7, LINE + 3.5 - 16, 0, 0]], ...FENCE, nm: 'Edge of the water' });
add({ t: 'wallpath', p: [SHORE.turn, -20, LINE + 3.9], pts: [[0, 0, 0, 0], [10, -2.93, 0, 0], [10.5, -2.93, 0, 0]], ...FENCE, nm: 'Onto the line' });
for (let i = 0; i < 6; i++) { const a = i / 5 * Math.PI / 2; fruit(14 - 13 * Math.cos(a), HIGH, LINE + 13 - 13 * Math.sin(a)); }
block(-9.6, 9.6, -20, 60, 16.6, 16, 'Behind the start', { grp: GR.camera });

// ---------------------------------------------------------------- the fence, and a bet --
// (the fence cannot be passed with one jump, and is tried again on the spot. Then a box on a rock in a still pool, for whoever
// wants it: two jumps from the bank. Who falls in wades on, walks up the rock and climbs out on the far side)
const S = SHORE;
deck(30, S.pond[0], HIGH, 'Along the trees'); block(S.hop - .5, S.hop + .5, HIGH, BEACH.logY, LINE + 3, LINE - 3, 'Log across the way', { tex: 'wood' }); block(S.fence - .3, S.fence + .3, HIGH, S.fenceH, LINE + 3, LINE - 3, 'Garden wall');
deck(...S.pond, S.bedY, 'Bed of the pool'); deck(...S.rock, S.rockY, 'Rock in the pool');
box(mid(...S.rock), S.rockY, LINE, 'life', 'Box on the rock');
const TWO = [.15, .3, .5, .7, .85]; row(24, S.hop - 7, 4, HIGH); arc(S.hop - 2.4, S.hop + 2.7, HIGH, 2, TWO); row(S.hop + 8, S.fence - 10, 6, HIGH); arc(S.fence - 3.6, S.fence + 5, HIGH, 3.95, TWO); row(S.fence + 10, S.pond[0] - 5, 8, HIGH);
arc(S.pond[0] - .4, S.rock[0] + 1, HIGH, 3.95, [.2, .4, .6, .8]); row(S.pond[0] + 2, S.rock[0] - 1.4, 3, S.bedY); row(S.pond[1] + 2.6, S.lid - 5, 4, HIGH);

// ---------------------------------------------------------------- the lid, the cave, the board --
const ROOF = r(HIGH - 2 * BOX);
deck(S.pond[1], S.cave[0], HIGH, 'Above the cave, solid');
deck(S.cave[0], r(S.lid - S.lidHalf), HIGH, 'Roof of the cave', {}, ROOF);
for (const k of [-1, 0, 1]) for (const j of [0, 1]) box(S.lid + k * G, ROOF + j * G, LINE, 'wood', 'Lid of the cave', { strapped: true });
deck(r(S.lid + S.lidHalf), S.cave[1], HIGH + 11, 'Headland over the cave', { tex: 'treehouse-stone' }, HIGH - .3);
deck(S.cave[0], S.planks[0], S.caveY, 'Cave'); deck(S.planks[0], S.cave[1], S.caveY, 'Cave, on the planks', WOOD);
export const BOARD: P3 = [S.board, S.caveY, LINE];
row(S.lid + 4, S.board - 3, 3, S.caveY); row(S.board + 3, S.mouth - 3, 4, S.caveY);
// (they hold up whoever would run on without it, and a board goes through them as if they were nothing: out into the light)
stack(S.mouth, S.caveY, 3, 'Boxes in the mouth of the cave');

// ---------------------------------------------------------------- the first ride, and the end of it --
/** Ground a board only slows down in, and nobody calls one on. */
const sand = (x0: number, x1: number, y: number, pace: number, nm: string): void => deck(x0, x1, y, nm, { groundSpeedLimit: pace, feetOnly: true });
slope(S.ride[0], S.caveY, S.ride[1], S.pierY, 'Out of the cave', WOOD.tex); deck(S.ride[1], S.pier, S.pierY, 'Old pier', WOOD);
deck(S.pier, S.sand[0], S.rideY, 'Along the water', WOOD); stop(S.stop, S.rideY, LINE); for (const x of S.piles) stack(x, S.rideY, 2, 'Boxes to ride through');
sand(S.sand[0], mid(...S.sand), S.rideY, 8, 'Loose sand'); sand(mid(...S.sand), S.sand[1], S.rideY, 5, 'Looser sand');
row(S.ride[0] + 1, S.ride[1] - 1, 4, x => S.caveY + (S.pierY - S.caveY) * (x - S.ride[0]) / (S.ride[1] - S.ride[0])); row(S.ride[1] + 2, S.pier - 1, 5, S.pierY); for (const [d, y] of [[1.2, 1], [2.6, .7], [3.8, .25]]) fruit(S.pier + d, S.rideY + y); arc(S.step - 3, S.step + 3, S.rideY + .6, 2.6, [.1, .3, .5]);

// ---------------------------------------------------------------- a step, and a trampoline to be thrown up by --
deck(S.step, S.sail[1], S.stepY, 'A step up', { feetOnly: true });
add({ t: 'trampoline', p: [mid(...S.sail), S.sailY, LINE], s: [r(S.sail[1] - S.sail[0]), .5, 6], bounce: 19.56, amp: 1.4, feetOnly: true, nm: 'Trampoline', grp: GR.play });
deck(S.sail[1], S.log[0], S.topY, 'Up on the cliff', PAVED); stop(S.topStop, S.topY, LINE); stack(S.topPile, S.topY, 2, 'Boxes to ride through');
for (let i = 0; i < 6; i++) fruit(mid(...S.sail), S.sailY + 1.4 + i * 1.6); fruit(S.sail[1] - .2, S.topY + 1.6); fruit(S.sail[1] + 1.8, S.topY + .9); row(S.topStop + 4, S.topPile - 4, 4, S.topY); row(S.topPile + 6, S.log[0] - 5, 14, x => S.topY + .5 - .5 * Math.cos((x - S.topPile - 6) * .5));

// ---------------------------------------------------------------- a beam and a tree trunk, each down to lower ground --
const log = ([, from, to]: readonly [number, number, number], y: number, wobble: number, nm: string): void => { add({ t: 'rail', p: [mid(from, to), r(y - .4), LINE], len: r(to - from), yaw: 90, wobble, invisible: true, nm, grp: GR.play }); };
log(S.log, S.topY, .1, 'Beam of the old boardwalk'); deck(S.log[0], S.log2[0], S.midY, 'Under the boardwalk', PAVED); for (const x of S.midPiles) stack(x, S.midY, 2, 'Boxes to ride through');
log(S.log2, S.midY, .45, 'Long fallen tree'); deck(S.log2[0], S.moss[0], S.poolY, 'Under the long one', PAVED); stop(S.bankStop, S.poolY, LINE);
row(S.log[1] + 1, S.log[2] - 1, 6, S.topY - .4); row(S.log[2] + 4, S.midPiles[0] - 3, 4, S.midY); row(S.midPiles[1] + 4, S.log2[0] - 4, 8, S.midY); row(S.log2[1] + 1, S.log2[2] - 1, 10, S.midY - .4); row(S.bankStop + 3, S.moss[1] - 3, 5, S.poolY);

// ---------------------------------------------------------------- two pools that share a ridge --
deck(S.moss[0], S.moss[1], S.poolY, 'Thick moss', { groundSpeedLimit: 4, tex: 'coast-moss' });
// (the first wall is the high one: he comes over the ridge with room to spare, and hangs there long enough to think about it)
const FLOOR = r(S.poolY - S.wall), FLAT = 2;
const pool = (lip: number, walls: readonly [number, number], decks: readonly [number, number], nm: string): void => {
  add({ t: 'vertramp', vkind: 'half', sideOn: true, p: [r(lip + walls[0] + FLAT), FLOOR, LINE], len: 6, yaw: 0, w: FLAT, rise: walls[0], wallRise: [...walls], wallDeck: [...decks], tex: PAVED.tex, nm, grp: GR.ground, ...FELT });
};
pool(S.lip, [S.wall, S.wall2], [r(S.lip - S.moss[1]), 0], 'Empty pool'); pool(S.ridge, [S.wall2, S.wall2], [0, 4], 'The other pool');
ground(S.moss[1], S.out + 4, LINE + 3, LINE - 3, FLOOR - .06, 'Under the pools');

for (const x of [S.lip + 4.4, S.lip + 6.6, S.ridge + 3.6, S.ridge + 5.6]) fruit(x, FLOOR); for (const up of [1, 2.2, 3.4, 4.6]) fruit(S.ridge, S.ridgeY + up); for (const up of [1, 2.2]) fruit(S.out - .4, S.ridgeY + up);

// ---------------------------------------------------------------- down, and the other side of the hill --
// The hill turns up at the end and stops. Whoever just rolls drops off it, and goes through the boxes; whoever holds Jump all the way
// down and lets go on the last of it flies over them, forty metres, along the fruit. (The only rise a board has to take: it has the
// whole hill behind it, and rolls back into the dip and up again if it is stopped here.)
deck(S.out + 4, S.down[0], S.ridgeY, 'Past the pools', PAVED); slope(S.down[0], S.ridgeY, S.down[1], S.dipY, 'The long way down', PAVED.tex); slope(S.down[1], S.dipY, S.kick, S.edgeY, 'And up, at the end of it', PAVED.tex);
deck(S.kick, S.sand2[0], S.lowY, 'The last flat', PAVED); stack(S.piles2[0], S.lowY, 2, 'Boxes to ride through'); stack(S.piles2[1], S.lowY, 3, 'Boxes to ride through');
sand(...S.sand2, S.lowY, 5, 'Loose sand');
row(S.down[0] + 3, S.down[1] - 1, 17, x => S.ridgeY + (S.dipY - S.ridgeY) * (x - S.down[0]) / (S.down[1] - S.down[0])); for (const [d, y] of [[2, 6.4], [4.9, 7.9], [7.9, 8.8], [10.8, 9.1], [13.8, 8.9], [16.7, 8.2], [19.6, 6.8], [22.6, 4.6]]) fruit(S.kick + d, y - .2); arc(S.shelf - 3, S.shelf + 3, S.lowY + .6, 2.6, [.1, .3, .5]);
const ROOF2 = r(S.shelfY - 2 * BOX);
deck(S.shelf, r(S.lid2 - S.lidHalf), S.shelfY, 'Last step up', { feetOnly: true }, ROOF2);
for (const k of [-1, 0, 1]) for (const j of [0, 1]) box(S.lid2 + k * G, ROOF2 + j * G, LINE, 'wood', 'Lid of the last beach', { strapped: true });
deck(r(S.lid2 + S.lidHalf), S.lid2 + 6, S.shelfY + 7, 'Rock over the last beach', { tex: 'treehouse-stone' }, ROOF2);
deck(S.cove[0], S.cove[1] + 8, S.coveY, 'The other beach'); ground(S.shelf, S.shelf + 1, LINE + 3, LINE - 3, ROOF2, 'Back of the last beach', {}, S.coveY);
for (let x = S.lid2 + 6; x < S.gate - 3; x += 1.7) fruit(x, S.coveY + .8 - .8 * Math.cos((x - S.lid2 - 6) * .46)); // waves
add({ t: 'gate', p: [S.gate, S.coveY, LINE], yaw: 90, nm: 'Finish', grp: GR.play });

// ---------------------------------------------------------------- the line, the eyes, the clock --
// (containment, not plain walls: a wallride started on a cliff face goes on through a plain one)
for (const s of [-1, 1]) add({ t: 'wallpath', p: [S.narrow, -40, r(LINE + s * 1.35)], pts: [[0, 0, 0, 0], [r(S.end + 12 - S.narrow), 0, 0, 0]], w: .6, rise: 120, collisionHeight: 120, invisible: true, containment: true, nm: 'Side of the line', grp: GR.camera });
block(S.end, S.end + .6, -4, 40, LINE + 3, LINE - 3, 'End of the beach', { grp: GR.camera });
add({ t: 'zone', p: [mid(S.turn, S.end + 30), 0, LINE], s: [S.end + 30 - S.turn, 1, 12], dir: 'E', sideOn: true, nm: 'Side view', grp: GR.camera });
for (const z of [30, r(LINE / 2), LINE - 60]) add({ t: 'camnode', p: [0, 0, z], radius: 0, nm: 'Straight up the beach', grp: GR.camera });
/** The side lens of the newest side courses: far away and long, so that the line reads as a drawing and pipes stand upright. He stands left of the middle, so that twenty metres of what is coming are in the picture. */
const LENS = { distance: 52, fov: 18, pitch: 6, lead: .4 }, FEATHER = 26, FROM = 2, TO = S.end + 30, LOOK = HIGH + 1.3;
add({ t: 'camnode', p: [mid(FROM, TO), HIGH + 6, LINE], s: [TO - FROM, 160, 2 * FEATHER + 16], radius: FEATHER, cameraView: true, cameraPresentationOnly: true, cameraKeepDistance: true, cameraTelephoto: true,
  cameraPosition: [mid(FROM, TO), r(LOOK + LENS.distance * Math.sin(LENS.pitch * Math.PI / 180)), r(LINE + LENS.distance * Math.cos(LENS.pitch * Math.PI / 180))], cameraTarget: [mid(FROM, TO), LOOK, LINE],
  cameraFollowDistance: LENS.distance, cameraFov: LENS.fov, cameraFollowLead: LENS.lead, nm: 'Side lens', grp: GR.camera });
add({ t: 'clock', p: [-6, 0, 12], nm: 'Trial clock', grp: GR.play });

export const COURSE: readonly CustomComponent[] = parts;

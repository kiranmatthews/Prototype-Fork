import type { CustomComponent } from '../level';

/**
 * SHORE THING, the ground. One bay seen three times: along its west beach into the screen, on foot; then along its north shore from
 * the side, with the water in front and the jungle behind; and at the end into the screen again, on the board, down through a
 * garden with the open sea beside it. Every number that the friend beside you (src/coach/shore-thing.ts) has to know about the
 * place is exported from here, so he can never talk about a log that is somewhere else.
 *
 * Nothing here can kill him. Whatever is missed is missed onto lower ground that goes on, never back. He climbs on his feet and
 * comes down on his wheels: a board that has stopped on a rising slope of a side line does not get going again, so the only one
 * (the kicker at the end of the long hill) has the whole hill behind it. The distances are the player's own, measured
 * (docs/SHORE_THING.md): a tapped jump goes 5.1 m far and 2.1 m high, two taps 8.6 and 3.8, a slam on the trampoline 11 m up, and a
 * board that rolls off an edge drops onto a log set 2.3 m out and .4 m down by itself. A board that is only pushed along rolls at 12 m/s,
 * and with Jump held it gets to 23: wherever the pace matters, moss has grown over the paving, and there nobody is faster than 12.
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
export const LINE = -242, HIGH = 7.5;
/** Into the screen: distances up the beach (-z). */
export const BEACH = { rocks: [19, 37], boxes: 68, more: [76.5, 83.5, 90.5], crab: 116, gap: 2.3, log: 176, log2: 187, logY: .5, ledge: 198, ledgeY: 2, stop: 206.5, steps: [214, 221, 228], court: 228 } as const;
/** From the side: x along the line. */
export const SHORE = {
  turn: 14, narrow: 24, hop: 38,
  fence: 70, fenceH: 3, pond: [105, 117.4], bedY: 5.3, rock: [111.6, 114.2], rockY: 7,
  lid: 133, lidHalf: BOX * 1.5, cave: [124, 161], caveY: 2, board: 144, mouth: 157, planks: [148, 301],
  ride: [161, 173], pier: 188, pierY: 1.4, rideY: .2, drift: [192, 236], stop: 206, piles: [266, 274], sand: [302, 314],
  step: 314, stepY: 3.8, sail: [322.4, 326.4], sailY: 3.95, topY: 12.4, topStop: 341, topPile: 355, slow: [362, 416],
  log: [416, 418.3, 440.3], midY: 9.6, midPiles: [452, 458], slow2: [474, 494], log2: [494, 496.3, 532.3], poolY: 6.6, bankStop: 538,
  moss: [558, 567.5], lip: 569, wall: 3.5, ridge: 579, out: 588, ridgeY: 5.6, wall2: 2.5,
  down: [610, 650], dipY: 2.8, kick: 658, edgeY: 5, lowY: 1.6, piles2: [678, 685], slow3: [702, 734], high: 800, highY: 4.6, climb: [810, 846], end: 852,
} as const;
/** Into the screen again: `x` is the middle of the way, `half` how far he can go to either side of it, and all the rest is how far it is from the line (-z). */
export const GARDEN = {
  x: 866, half: 5, wide: 9.6, ramp: 8, up: 2.2, start: 20, ramps: [180, 300, 420], slow: [[60, 90], [214, 244], [334, 364], [454, 504], [564, 596], [664, 688], [738, 754]],
  steps: 524, stepsRun: 8, rails: [526, 543], railX: [-3.3, 0, 3.3], pools: [624, 633, 642], wall: 2.5, last: 776, piles: [254, 374], sand: [810, 832], stops: [98, 656], gate: 866, end: 890,
  /** Its terraces, from the top one down to the beach. */
  y: [12, 9.8, 7.6, 5.4, 2.8, 0],
} as const;

const parts: CustomComponent[] = [];
const add = <T extends CustomComponent>(c: T): T => { parts.push(c); return c; };
const BASE = -6, FELT = { invisible: true } as const;
/** As fast as a board rolls when it is only pushed along. */
const CRUISE = 12;
/** What wheels roll on: planks along the little beach, old paving up in the hotel's garden. Sand stops them. (`tex` is what it sounds like.) */
const WOOD = { tex: 'treehouse-timber' }, PAVED = { tex: 'bay-paving' };
/** A block of ground from x0 to x1, z0 to z1, with its top at y. */
function ground(x0: number, x1: number, z0: number, z1: number, y: number, nm: string, o: Partial<CustomComponent> = {}, base = BASE): void {
  add({ t: 'platform', p: [mid(x0, x1), mid(y, base), mid(z0, z1)], s: [r(x1 - x0), r(y - base), r(Math.abs(z1 - z0))], tex: 'sunny-sand', nm, grp: GR.ground, ...FELT, ...o } as CustomComponent);
}
/** Ground on the line: six metres deep, so that Grind pressed in the air never finds the deck's own edge. */
const deck = (x0: number, x1: number, y: number, nm: string, o: Partial<CustomComponent> = {}, base = BASE): void => ground(x0, x1, LINE + 3, LINE - 3, y, nm, o, base);
/** A slope on the line, from y0 at x0 to y1 at x1, on ground of its own. */
function slope(x0: number, y0: number, x1: number, y1: number, nm: string, tex: string, o: Partial<CustomComponent> = {}): void {
  const low = Math.min(y0, y1);
  add({ t: 'ramp', p: [mid(x0, x1), low, LINE], len: r(x1 - x0), rise: r(Math.abs(y1 - y0)), w: 6, yaw: y1 > y0 ? -90 : 90, tex, nm, grp: GR.ground, ...FELT, ...o });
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
  add({ t: 'wallpath', p: [r(x0), y, r(z0)], pts: [[0, 0, 0, 0], [r(x1 - x0), r(z1 - z0), 0, 0], [r(x1 - x0 + nx * deep), r(z1 - z0 + nz * deep), 0, 0]], w: .6, rise: h, collisionHeight: r(h + 5), invisible: true, nm, grp: GR.ground }); // (higher than it looks: nobody comes down in the corner behind it)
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
// A crab, back and forth in a gap between two rocks, on its own with nothing else to think about.
add({ t: 'enemy', p: [0, 0, -BEACH.crab], foe: 'grunt', range: 1.2, speed: 1.1, nm: 'Crab in the gap', grp: GR.play });
for (const s of [-1, 1]) { block(s < 0 ? -9.6 : BEACH.gap, s < 0 ? -BEACH.gap : 9.6, 0, 2.6, -BEACH.crab + 1.1, -BEACH.crab - 1.1, 'Rocks beside the crab'); slant(s * 10.4, -BEACH.crab + 6.6, s * (BEACH.gap + .05), -BEACH.crab + 1, 0, 2.4, 'Rocks beside the crab'); }
for (let z = -98; z > -BEACH.crab + 6; z -= 2.6) fruit(0, 0, z);
for (let z = -BEACH.crab - 7; z > -BEACH.log + 6; z -= 3) fruit(2.4 * Math.sin((z + BEACH.crab + 7) * .19), 0, z);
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
for (const k of [-1, 0, 1]) for (const j of [0, 1]) box(S.lid + k * G, ROOF - .03 + j * G, LINE, 'wood', 'Lid of the cave', { strapped: true }); // (a finger lower than the roof: a gentle thumb walks onto it)
deck(r(S.lid + S.lidHalf), S.cave[1], HIGH + 11, 'Headland over the cave', { tex: 'treehouse-stone' }, HIGH - .3);
deck(S.cave[0], S.planks[0], S.caveY, 'Cave'); deck(S.planks[0], S.cave[1], S.caveY, 'Cave, on the planks', WOOD);
export const BOARD: P3 = [S.board, S.caveY, LINE];
row(S.lid + 4, S.board - 3, 3, S.caveY); row(S.board + 3, S.mouth - 3, 4, S.caveY);
// (they hold up whoever would run on without it, and a board goes through them as if they were nothing: out into the light)
stack(S.mouth, S.caveY, 3, 'Boxes in the mouth of the cave');

// ---------------------------------------------------------------- the first ride, and the end of it --
/** Ground a board only slows down in, and nobody calls one on. */
const sand = (x0: number, x1: number, y: number, pace: number, nm: string): void => deck(x0, x1, y, nm, { groundSpeedLimit: pace, feetOnly: true });
/** Ground that nobody rolls over faster than a board that is only pushed along: whoever still holds Jump comes to what is next at the pace it is made for. */
const slow = ([x0, x1]: readonly [number, number], y: number, nm: string, tex = 'coast-moss'): void => deck(x0, x1, y, nm, { groundSpeedLimit: CRUISE, tex });
slope(S.ride[0], S.caveY, S.ride[1], S.pierY, 'Out of the cave', WOOD.tex); deck(S.ride[1], S.pier, S.pierY, 'Old pier', WOOD);
deck(S.pier, S.drift[0], S.rideY, 'Along the water', WOOD); slow(S.drift, S.rideY, 'Sand blown over the planks', 'sunny-sand'); deck(S.drift[1], S.sand[0], S.rideY, 'Along the water', WOOD); stop(S.stop, S.rideY, LINE); for (const x of S.piles) stack(x, S.rideY, 2, 'Boxes to ride through');
sand(S.sand[0], mid(...S.sand), S.rideY, 8, 'Loose sand'); sand(mid(...S.sand), S.sand[1], S.rideY, 5, 'Looser sand');
row(S.ride[0] + 1, S.ride[1] - 1, 4, x => S.caveY + (S.pierY - S.caveY) * (x - S.ride[0]) / (S.ride[1] - S.ride[0])); row(S.ride[1] + 2, S.pier - 1, 5, S.pierY); for (const [d, y] of [[1.2, 1], [2.6, .7], [3.8, .25]]) fruit(S.pier + d, S.rideY + y); row(S.stop + 6, S.piles[0] - 6, 20, x => S.rideY + .4 - .4 * Math.cos((x - S.stop - 6) * .46)); row(S.piles[1] + 5, S.sand[0] - 3, 8, S.rideY); arc(S.step - 3, S.step + 3, S.rideY + .6, 2.6, [.1, .3, .5]);

// ---------------------------------------------------------------- a step, and a trampoline to be thrown up by --
deck(S.step, S.sail[1], S.stepY, 'A step up', { feetOnly: true });
add({ t: 'trampoline', p: [mid(...S.sail), S.sailY, LINE], s: [r(S.sail[1] - S.sail[0]), .5, 6], bounce: 19.56, amp: 1.55, feetOnly: true, edgeGrinding: false, nm: 'Trampoline', grp: GR.play });
deck(S.sail[1], S.slow[0], S.topY, 'Up on the cliff', PAVED); slow(S.slow, S.topY, 'Moss over the paving'); stop(S.topStop, S.topY, LINE); stack(S.topPile, S.topY, 2, 'Boxes to ride through');
for (let i = 0; i < 6; i++) fruit(mid(...S.sail), S.sailY + 1.4 + i * 1.6); fruit(S.sail[1] - .2, S.topY + 1.6); fruit(S.sail[1] + 1.8, S.topY + .9); row(S.topStop + 4, S.topPile - 4, 4, S.topY); row(S.topPile + 6, S.log[0] - 5, 14, x => S.topY + .5 - .5 * Math.cos((x - S.topPile - 6) * .5));

// ---------------------------------------------------------------- a beam and a tree trunk, each down to lower ground --
const log = ([, from, to]: readonly [number, number, number], y: number, wobble: number, nm: string): void => { add({ t: 'rail', p: [mid(from, to), r(y - .4), LINE], len: r(to - from), yaw: 90, wobble, invisible: true, nm, grp: GR.play }); };
log(S.log, S.topY, .1, 'Beam of the old boardwalk'); deck(S.log[0], S.slow2[0], S.midY, 'Under the boardwalk', PAVED); slow(S.slow2, S.midY, 'Moss over the paving'); for (const x of S.midPiles) stack(x, S.midY, 2, 'Boxes to ride through');
log(S.log2, S.midY, .26, 'Long fallen tree'); deck(S.log2[0], S.moss[0], S.poolY, 'Under the long one', PAVED); stop(S.bankStop, S.poolY, LINE);
row(S.log[1] + 1, S.log[2] - 1, 9, S.topY - .4); row(S.log[2] + 4, S.midPiles[0] - 3, 4, S.midY); row(S.midPiles[1] + 4, S.log2[0] - 4, 8, S.midY); row(S.log2[1] + 1, S.log2[2] - 1, 14, S.midY - .4); row(S.bankStop + 3, S.moss[1] - 3, 5, S.poolY);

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
deck(S.kick, S.slow3[0], S.lowY, 'The last flat', PAVED); slow(S.slow3, S.lowY, 'Moss over the paving'); deck(S.slow3[1], S.high, S.lowY, 'The last flat, before the wall', PAVED);
stack(S.piles2[0], S.lowY, 2, 'Boxes to ride through'); stack(S.piles2[1], S.lowY, 3, 'Boxes to ride through');
row(S.down[0] + 3, S.down[1] - 1, 17, x => S.ridgeY + (S.dipY - S.ridgeY) * (x - S.down[0]) / (S.down[1] - S.down[0])); for (const [d, y] of [[2, 6.4], [4.9, 7.9], [7.9, 8.8], [10.8, 9.1], [13.8, 8.9], [16.7, 8.2], [19.6, 6.8], [22.6, 4.6]]) fruit(S.kick + d, y - .2);

// ---------------------------------------------------------------- a wall that is too high for the board --
// (three quick taps on the way to it and he flies over it without the board, from anywhere in the last twelve metres. Whoever has
// rolled up against it instead does the same thing there, or gets off and takes it in two jumps, like the garden wall)
deck(S.high, S.climb[0], S.highY, 'Up on the old wall', { feetOnly: true }); slope(S.climb[0], S.highY, S.climb[1], GARDEN.y[0], 'Up through the trees', 'coast-moss', { feetOnly: true }); deck(S.climb[1], S.end + 6, GARDEN.y[0], 'Top of the garden', { feetOnly: true });
row(S.high + 3, S.climb[0] - 1, 3, S.highY); row(S.climb[0] + 2, S.climb[1] - 1, 7, x => S.highY + (GARDEN.y[0] - S.highY) * (x - S.climb[0]) / (S.climb[1] - S.climb[0]));

// ---------------------------------------------------------------- round the corner again, and down through the garden --
// Into the screen, five metres to either side, and every terrace a little lower than the one before: a ramp at the end of each of the
// first three, then steps with three handrails, two pools that share a ridge, and one more ramp down to the beach. Between two of
// them lie ten seconds at the pace of a board that is only pushed along: enough to land, to be cheered, to be told something, and to do it.
const A = GARDEN, ax = (u: number): number => r(A.x + u), az = (d: number): number => r(LINE - d);
/** Ground across the garden, `d0` to `d1` metres down it, with its top at y. */
const terrace = (d0: number, d1: number, y: number, nm: string, o: Partial<CustomComponent> = {}, base = BASE): void => ground(ax(-A.wide), ax(A.wide), az(d0), az(d1), y, nm, { ...PAVED, ...o }, base);
/** The same, with the stretch of it that nobody is fast on. */
function garden(d0: number, d1: number, y: number, nm: string): void {
  let from = d0; for (const [a, b] of A.slow) if (a > d0 && b < d1) { terrace(from, a, y, nm); terrace(a, b, y, 'Moss over the paving', { groundSpeedLimit: CRUISE, tex: 'coast-moss' }); from = b; } terrace(from, d1, y, nm);
}
/** A ramp the whole way wide, up to where the ground ends. */
const kicker = (end: number, y: number): void => { add({ t: 'ramp', p: [A.x, y, az(end - A.ramp / 2)], len: A.ramp, rise: A.up, w: 2 * A.wide, yaw: 0, ...PAVED, nm: 'Ramp', grp: GR.ground, ...FELT }); };
ground(S.climb[1], ax(A.wide), LINE + 5, LINE - A.start, A.y[0], 'Top of the garden', { feetOnly: true }); // (he gets on once he looks down it)
garden(A.start, A.ramps[0], A.y[0], 'First terrace');
for (const [i, end] of A.ramps.entries()) { kicker(end, A.y[i]); garden(end, i < 2 ? A.ramps[i + 1] : A.steps, A.y[i + 1], ['Second terrace', 'Third terrace', 'Fourth terrace'][i]); }
for (const [i, d] of A.piles.entries()) for (const k of [-1, 0, 1]) box(ax(k * G + (i ? 2.6 : -2.6)), A.y[i + 1], az(d), 'wood', 'Boxes to ride through');
// the steps are a slope to the wheels, and the handrails over them go on a little way past the last one
const [y3, y4, y5] = [A.y[3], A.y[4], A.y[5]], [r0, r1] = A.rails, foot = A.steps + A.stepsRun;
add({ t: 'ramp', p: [A.x, y4, az((A.steps + foot) / 2)], len: A.stepsRun, rise: r(y3 - y4), w: 2 * A.wide, yaw: 180, ...PAVED, nm: 'Old steps', grp: GR.ground, ...FELT }); terrace(A.steps, foot, r(y4 - .02), 'Under the steps');
for (const u of A.railX) add({ t: 'rail', p: [ax(u), r(y3 - .4), az(r0)], pts: [[0, 0, 0, 0], [0, r0 - r1, 0, r(y4 + .9 - (y3 - .4))]], invisible: true, nm: 'Handrail', grp: GR.play });
// the pools, met head-on
const [p0, p1, p2] = A.pools, W = A.wall, deep = r(y4 - W);
garden(foot, p0 - 1.5, y4, 'Fifth terrace');
for (const [near, decks] of [[p0, [0, 1.5]], [p1, [4, 0]]] as const) add({ t: 'vertramp', vkind: 'half', sideOn: true, p: [A.x, deep, az(near + W + FLAT)], len: 2 * A.wide, yaw: 90, w: FLAT, rise: W, wallRise: [W, W], wallDeck: [...decks], tex: PAVED.tex, nm: near === p0 ? 'Pool in the garden' : 'The other one', grp: GR.ground, ...FELT });
terrace(p0 - 1.5, p2 + 4, r(deep - .06), 'Under the pools in the garden');
garden(p2 + 4, A.last, y4, 'Last terrace'); kicker(A.last, y4); for (const [d, y] of [[A.stops[0], A.y[0]], [A.stops[1], y4]] as const) stop(A.x, y, az(d));
terrace(A.last, A.sand[0], y5, 'The beach', { tex: 'sunny-sand' }); terrace(...A.sand, y5, 'Loose sand', { groundSpeedLimit: 5, feetOnly: true, tex: 'sunny-sand' }); terrace(A.sand[1], A.end + 8, y5, 'The beach', { tex: 'sunny-sand' });
add({ t: 'gate', p: [A.x, y5, az(A.gate)], nm: 'Finish', grp: GR.play });
// The fruit goes where he should: from side to side when he is told he can steer, to the boxes, along the way he flies when Jump is
// held up a ramp and let go at the top (measured), onto a handrail, and high over the ridge of the pools.
const trail = (d: number, u: number, y: number): void => fruit(ax(u), y, az(d));
for (let d = A.stops[0] + 9; d < A.ramps[0] - 16; d += 3.2) trail(d, 2.9 * Math.sin((d - A.stops[0] - 9) / 17 * Math.PI) * Math.min(1, (d - A.stops[0]) / 14), A.y[0]);
for (const [i, end] of [...A.ramps, A.last].entries()) for (const [d, up] of [[-.3, 4.3], [1.6, 5.7], [3.5, 6.8], [5.4, 7.6], [7.3, 8], [9.2, 8.1], [11.1, 8], [13, 7.5], [14.9, 6.7], [16.8, 5.4], [18.6, 3.7]]) trail(end + d, 0, r(A.y[i < 3 ? i + 1 : 5] + up - .1 + (i < 3 ? 0 : .6)));
for (const [i, pile] of A.piles.entries()) { const u = i ? 2.6 : -2.6, y = A.y[i + 1]; for (let k = 0; k < 7; k++) trail(pile - 25 + k * 3.4, u * Math.min(1, k / 4), y); for (let k = 0; k < 8; k++) trail(pile + 6 + k * 3.4, u * Math.max(0, 1 - k / 5), y); }
for (let d = A.ramps[2] + 34; d < A.steps - 6; d += 3.6) trail(d, 0, y3); for (const u of A.railX) for (let d = r0 + 1.5; d < r1; d += 3) trail(d, u, r(y3 - .4 + (y4 + 1.3 - y3) * (d - r0) / (r1 - r0)) - .1);
for (let d = r1 + 14; d < A.slow[4][0] + 26; d += 3.6) trail(d, 1.8 * Math.sin((d - r1 - 14) / 14 * Math.PI), y4);
for (const d of [p0 + 3.6, p0 + 5.4, p1 + 3.6, p1 + 5.4]) trail(d, 0, deep); for (const up of [1, 2.2, 3.4]) { trail(p1, 0, y4 + up); trail(p2, 0, y4 + up); }
for (let d = A.stops[1] + 8; d < A.last - 14; d += 3.4) trail(d, 2.4 * Math.sin((d - A.stops[1] - 8) / 15 * Math.PI), y4); for (let d = A.sand[1] + 4; d < A.gate - 4; d += 3.2) trail(d, 0, y5);

// (the fences: whoever pushes up too early is led along the slant of the upper one, and whoever only pushes right round the bend of the lower one. They begin a hand behind the sides of the line: nobody walks into their ends.
// At the finish they come together to the width of it, and there the way stops: nobody passes it by)
/** The last of a fence that begins `from` metres beside the line, `side` of the middle of the garden. */
const finish = (from: number, side: -1 | 1): [number, number, number, number][] => { const x = (u: number): number => r(A.x + side * u - S.end + 12), z = (d: number): number => r(-d - from); return [[x(A.half + .3), z(A.gate - 20), 8, 0], [x(1.8), z(A.gate - 5), 6, 0], [x(1.8), z(A.gate + 3), 0, 0]]; };
add({ t: 'wallpath', p: [S.end - 12, -20, LINE + 1.65], pts: [[0, 0, 0, 0], [A.x + A.half + .3 - S.end + 12, 0, 13, 0], ...finish(1.65, 1)], ...FENCE, nm: 'Edge of the garden, to the sea' });
add({ t: 'wallpath', p: [S.end - 12, -20, LINE - 1.65], pts: [[0, 0, 0, 0], [6, 0, 0, 0], [A.x - A.half - .3 - S.end + 12, -(A.x - A.half - .3 - S.end + 6), 0, 0], ...finish(-1.65, -1)], ...FENCE, nm: 'Edge of the garden, to the trees' });
block(ax(-A.wide), ax(A.wide), -20, 60, az(A.gate + 2.6), az(A.gate + 3.2), 'End of the way', { grp: GR.camera });

// ---------------------------------------------------------------- the line, the eyes, the clock --
// (containment, not plain walls: a wallride started on a cliff face goes on through a plain one)
for (const s of [-1, 1]) add({ t: 'wallpath', p: [S.narrow, -40, r(LINE + s * 1.35)], pts: [[0, 0, 0, 0], [r(S.end - 10 - S.narrow), 0, 0, 0]], w: .6, rise: 120, collisionHeight: 120, invisible: true, containment: true, nm: 'Side of the line', grp: GR.camera });
add({ t: 'zone', p: [mid(S.turn, S.end), 0, LINE], s: [S.end - S.turn, 1, 12], dir: 'E', sideOn: true, nm: 'Side view', grp: GR.camera });
for (const z of [30, r(LINE / 2), LINE - A.end - 40]) add({ t: 'camnode', p: [0, 0, z], radius: 0, nm: 'Straight ahead', grp: GR.camera });
/** The side lens of the newest side courses: far away and long, so that the line reads as a drawing and pipes stand upright. He stands left of the middle, so that twenty metres of what is coming are in the picture. */
const LENS = { distance: 52, fov: 18, pitch: 6, lead: .4 }, FEATHER = 26, FROM = 2, TO = S.end + 12, LOOK = HIGH + 1.3;
add({ t: 'camnode', p: [mid(FROM, TO), HIGH + 6, LINE], s: [TO - FROM, 160, 2 * FEATHER + 16], radius: FEATHER, cameraView: true, cameraPresentationOnly: true, cameraKeepDistance: true, cameraTelephoto: true,
  cameraPosition: [mid(FROM, TO), r(LOOK + LENS.distance * Math.sin(LENS.pitch * Math.PI / 180)), r(LINE + LENS.distance * Math.cos(LENS.pitch * Math.PI / 180))], cameraTarget: [mid(FROM, TO), LOOK, LINE],
  cameraFollowDistance: LENS.distance, cameraFov: LENS.fov, cameraFollowLead: LENS.lead, nm: 'Side lens', grp: GR.camera });
add({ t: 'clock', p: [-6, 0, 12], nm: 'Trial clock', grp: GR.play });

export const COURSE: readonly CustomComponent[] = parts;

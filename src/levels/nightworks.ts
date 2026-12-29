import type { CustomComponent, CustomGroup, CustomLevelData } from '../level';

// TORCHLIGHT TROUBLE (docs/TORCHLIGHT_TROUBLE.md says it at length). Rocks that float in a night without a floor, and two rules.
//
// THE STONES FOLLOW HIM. Everything that moves goes round in the same eight beats, and in a row each stone runs one jump behind the
// one before it. When he comes down, the next one is where the last one was when he left it. Whoever keeps running never waits,
// whenever he sets out; whoever stops loses his place in nothing.
//
// THE FIRE FOLLOWS HIM. TNT is lit with the feet, burns for three seconds and opens what lies ahead: a line of boxes behind the
// bars, a bridge that five bounces count in, a row of green lamps that goes off lamp by lamp beside him as he runs.
//
// The course goes north (into the picture) and east (across it) by turns and never any other way, so the camera looks the same way
// from the start to the gate. It is the ground that turns: where the way ahead is shut and a spit points right he runs right, and
// where the ground at his right ends and goes on into the picture he runs up. No corner needs the camera to say so.
//
// Metres. North is -z, east is +x. Every distance is worked out from the rims of the real rocks (RIM), rim to rim.

/** A beat is 28 steps of the simulation, as at the pier. He runs 4.2 m in it, and from one jump to the next is two. */
export const BEAT = 28 / 60;
const RUN = 9; // m/s, on foot
export const HOP = 2 * RUN * BEAT; // 8.4 m from one take-off to the next
/** One turn of everything that moves: eight beats. */
const ROUND = 8 * BEAT;
const SWING = 2 * Math.PI / ROUND;
/** How far a stone runs behind the one before it: as long as a jump takes. */
const BEHIND = Math.PI / 3;
/** The same from rope to rope, two and a half jumps. */
const ROPE_BEHIND = 5 * Math.PI / 4;

type Kind = NonNullable<CustomComponent['kind']>;
type Extra = Partial<CustomComponent>;
type Rock = 'nightplateau' | 'nightlongisland' | 'nightsteppingrock' | 'nightphaserock' | 'nightrockridge';

const components: CustomComponent[] = [];
/** Which phrase each component belongs to, one for one with the level's components: for the bot, the tests and the document. */
export const OWNERS: string[] = [];
let owner = '';
/** Everything from here on belongs to that phrase. */
const part = (id: string): void => { owner = id; };
const add = (c: CustomComponent): void => { components.push(c); OWNERS.push(owner); };
const r = (v: number): number => Math.round(v * 1000) / 1000;
/** Editor groups: for tidying only. A '!' and the outlines it fills in share one of their own (`switchFor`), which means something in play. */
const GR = { ground: 1, moving: 2, boxes: 3, foes: 4, fire: 5, fruit: 6, guides: 7, backdrop: 8 };
const switches: CustomGroup[] = [];
const switchFor = (nm: string): number => { const id = 20 + switches.length; switches.push({ id, nm: `Switch: ${nm}` }); return id; };

// ---------------------------------------------------------------- ROCKS --
/** How much of a rock's box is floor, from its middle to each rim (a share of its size there), measured on the shapes themselves. */
const RIM: Record<Rock, { E: number; W: number; N: number; S: number }> = {
  nightplateau: { E: .477, W: .479, N: .484, S: .486 }, nightlongisland: { E: .463, W: .466, N: .447, S: .457 },
  nightsteppingrock: { E: .495, W: .484, N: .484, S: .481 }, nightphaserock: { E: .495, W: .496, N: .495, S: .495 }, nightrockridge: { E: .484, W: .489, N: .48, S: .443 },
};
/** A rock where it stands: its middle, its top, and its rims to the east, west, north and south. */
interface Isle { x: number; y: number; z: number; e: number; w: number; n: number; s: number }
/**
 * A still rock with its top at y, `wide` across the picture and `deep` into it. Long islands and ridges lie along their longer side
 * (turned a quarter round, the end that looked east looks north). A PLATEAU HAS A STRAIGHT FRONT: that is what a bar has to begin
 * at. The tip of a long island is a rail itself, and Grind takes hold of it before the bar.
 */
const isle = (nm: string, dkind: Rock, x: number, y: number, z: number, wide: number, deep: number, thick = r(Math.min(9, .6 * Math.min(wide, deep)))): Isle => {
  const q = RIM[dkind], turned = (dkind === 'nightlongisland' || dkind === 'nightrockridge') && deep > wide;
  add({ t: 'platform', dkind, p: [r(x), r(y - thick / 2), r(z)], s: turned ? [r(deep), thick, r(wide)] : [r(wide), thick, r(deep)], ...(turned ? { yaw: 90 } : {}), grp: GR.ground, nm });
  return turned ? { x, y, z, e: r(x + q.S * wide), w: r(x - q.N * wide), n: r(z - q.E * deep), s: r(z + q.W * deep) }
    : { x, y, z, e: r(x + q.E * wide), w: r(x - q.W * wide), n: r(z - q.N * deep), s: r(z + q.S * deep) };
};
/** The same rock put down by the rim he reaches it at: the south one (`at` is its z) or the west one (`at` is its x); `line` is where its middle lies the other way. */
const isleFrom = (rim: 'south' | 'west', nm: string, dkind: Rock, at: number, y: number, line: number, wide: number, deep: number, thick?: number): Isle => {
  const q = RIM[dkind], turned = (dkind === 'nightlongisland' || dkind === 'nightrockridge') && deep > wide;
  return rim === 'south' ? isle(nm, dkind, line, y, at - (turned ? q.W : q.S) * deep, wide, deep, thick) : isle(nm, dkind, at + q.W * wide, y, line, wide, deep, thick);
};
const LONG: Rock = 'nightlongisland', PLATEAU: Rock = 'nightplateau', STONE: Rock = 'nightsteppingrock', RIDGE: Rock = 'nightrockridge';
/** Two rocks that overlap lie three centimetres apart, or their tops would share one plane. */
const LAP = .03;

/** The stones of a row are 5 m wide and 8.4 m apart. That leaves 3.5 m from rim to rim, which a tap clears, and room to hold Jump for the next. */
const SIZE = 5, GAP = 3.5;
const HALF = { e: RIM[STONE].E * SIZE, w: RIM[STONE].W * SIZE, n: RIM[STONE].N * SIZE, s: RIM[STONE].S * SIZE, rock: RIM.nightphaserock.E * SIZE };
/** One stone of a row, `k` jumps behind the first. It carries a flame, whose lean shows which way it goes. */
const stone = (nm: string, x: number, y: number, z: number, axis: 'x' | 'y', amp: number, k: number, extra: Extra = {}): void =>
  add({ t: 'mover', dkind: STONE, p: [r(x), r(y), r(z)], s: [SIZE, r(SIZE * .82), SIZE], axis, amp, speed: SWING, phase: r(-k * BEHIND), lit: true, grp: GR.moving, nm, ...extra });
/** On a leg seen from the side the flame stands at the far left corner, out of the way of his feet. */
const SEEN_FROM_THE_SIDE: Extra = { yaw: 180 };
/** A rock that takes turns with others: there for `beats` beats, gone for as many. */
const turnRock = (nm: string, x: number, y: number, z: number, beat: number, beats: number): void =>
  add({ t: 'phasepad', dkind: 'nightphaserock', p: [r(x), r(y), r(z)], s: [SIZE, 3.8, SIZE], cycle: r(2 * beats * BEAT), beat, phase: 0, grp: GR.moving, nm });
/**
 * A bar of stone from `from` on, east or north. It tells where it ends. (A bar that stands still says so with `amp: 0`: without it the rock would leave
 * the rail.) `wobble` is low, because the needle runs on from bar to bar: at .5 a rider who simply holds the stick is thrown on the third.
 */
const bar = (nm: string, from: number, len: number, y: number, line: number, way: 'east' | 'north', amp = 0, k = 0, wobble = .2): number => {
  const middle = way === 'east' ? from + len / 2 : from - len / 2;
  add({ t: 'rail', dkind: RIDGE, p: way === 'east' ? [r(middle), r(y), r(line)] : [r(line), r(y), r(middle)], len, yaw: way === 'east' ? 90 : 0, axis: way === 'east' ? 'y' : 'x',
    amp, speed: amp ? SWING : 0, phase: r(-k * BEHIND), wobble, grp: GR.moving, nm });
  return r(way === 'east' ? from + len : from - len);
};
/** A rope that swings over a deck `deck` high: he has it in his hands two metres over it. */
const rope = (nm: string, x: number, deck: number, z: number, k: number): void =>
  add({ t: 'ropeswing', dkind: 'nightanchorrock', p: [r(x), r(deck + 8.4), r(z)], len: 7, amp: .6, speed: SWING, phase: r(-k * ROPE_BEHIND), yaw: 0, grp: GR.moving, nm });

// ----------------------------------------------------------------- FIRE --
// On a leg seen from the side every post stands behind the line, and one low brazier in front of it lights his face and the boxes.
const torch = (x: number, y: number, z: number, rise = 2.2, w = 1): void => add({ t: 'torch', p: [r(x), r(y), r(z)], rise, w, grp: GR.fire, nm: 'Torch' });
const brazier = (x: number, y: number, z: number): void => torch(x, y, z, .32, .8);
/** A crag that is only there to carry a fire where there is no floor. */
const crag = (x: number, y: number, z: number): void => {
  add({ t: 'decor', dkind: 'nightanchorrock', p: [r(x), r(y - 2), r(z)], s: [2, 2, 2], scenerySolid: false, grp: GR.fire, nm: 'Beacon crag' }); torch(x, y, z, 1, .9); };
const arch = (x: number, foot: number, z: number, wide: number, high: number, yaw: number): void =>
  add({ t: 'decor', dkind: 'nightdistantarch', p: [r(x), r(foot), r(z)], s: [wide, high, 13], yaw, color: '#7588ac', scenerySolid: false, grp: GR.backdrop, nm: 'An arch far off' });

// ----------------------------------------------------- BOXES AND FRUIT --
/** Boxes are put on a grid of .96 m and grow to 1.152 about the middle of the lot that touches. */
const G = .96, BOX = 1.152;
const crate = (kind: Kind, x: number, y: number, z: number, nm: string, extra: Extra = {}): void => add({ t: 'crate', kind, p: [r(x), r(y), r(z)], grp: GR.boxes, nm, ...extra });
/** Boxes side by side, the first side flush with x0 (going east) or z0 (going north). They tell where they end. */
const rowEast = (x0: number, y: number, z: number, kinds: readonly Kind[], nm: string, extra: Extra = {}): number => {
  const middle = x0 + kinds.length * BOX / 2; kinds.forEach((kind, i) => crate(kind, middle + (i - (kinds.length - 1) / 2) * G, y, z, nm, extra)); return r(x0 + kinds.length * BOX); };
const rowNorth = (z0: number, x: number, y: number, kinds: readonly Kind[], nm: string, extra: Extra = {}): number => {
  const middle = z0 - kinds.length * BOX / 2; kinds.forEach((kind, i) => crate(kind, x, y, middle - (i - (kinds.length - 1) / 2) * G, nm, extra)); return r(z0 - kinds.length * BOX); };
/** Boxes one on top of the other. */
const stack = (x: number, y: number, z: number, kinds: readonly Kind[], nm: string, extra: Extra = {}): void => kinds.forEach((kind, i) => crate(kind, x, y + i * G, z, nm, extra));
const wood = (n: number): Kind[] => Array<Kind>(n).fill('wood');
/** Beside the way: a Spin in passing takes it, and whoever does not spin does not touch it. */
const BESIDE = 1.42;
/** What stands on ground of its own and what hangs a jump below the brink have their lids level with the deck. */
const LEVEL_LID = -BOX;
/** How far a box lets him fly on, lid to lid. */
const BOUNCE = 5.85;

const fruit = (x: number, y: number, z: number): void => add({ t: 'wumpa', p: [r(x), r(y), r(z)], grp: GR.fruit, nm: 'Fruit' });
type Spot = readonly [number, number, number];
/** Fruit over a gap, along the jump that crosses it: from brink to brink, `up` at the top. */
const over = (a: Spot, b: Spot, n = 3, up = 2): void => { for (let i = 1; i <= n; i++) { const k = i / (n + 1); fruit(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + .9 + up * 4 * k * (1 - k), a[2] + (b[2] - a[2]) * k); } };
/** Fruit along the ground, one every half beat, through these places. */
const trail = (y: number, ...at: readonly (readonly [number, number])[]): void => {
  let left = 0;
  for (let i = 0; i + 1 < at.length; i++) { const [a, b] = [at[i], at[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]); let d = left; for (; d <= len + 1e-6; d += HOP / 4) fruit(a[0] + (b[0] - a[0]) * d / len, y + .9, a[1] + (b[1] - a[1]) * d / len); left = d - len; }
};

// -------------------------------------------------------------- ENEMIES --
const foe = (kind: NonNullable<CustomComponent['foe']>, x: number, y: number, z: number, nm: string, extra: Extra = {}): void =>
  add({ t: 'enemy', foe: kind, p: [r(x), r(y), r(z)], grp: GR.foes, nm, ...extra });
/** To and fro on the spot, a beat and a half each way: always where a beat falls. */
const TO_AND_FRO: Extra = { range: .9, speed: 1.3 };
/** The robot with a box in its arms, turned towards whoever comes along the line. Going north it has to have begun its round earlier, or he meets its back. */
const ROBOT: Extra = { range: .91, speed: 1.3, phase: 1.167 }, ROBOT_NORTH: Extra = { range: .91, speed: 1.3, phase: 3.033, yaw: 90 };

let checkpoints = 0;
const checkpoint = (x: number, y: number, z: number, where: string): void => add({ t: 'checkpoint', p: [r(x), r(y), r(z)], grp: GR.ground, nm: `Checkpoint ${++checkpoints}: ${where}` });

// --------------------------------------------------------------- CAMERA --
// One heading and one tilt for the whole level. Behind him it follows from 12.5 m, on a leg that goes across from 15 m: the picture is as
// good as the same, and what changes is only which way he runs in it. (The numbers of the two belong together. With the nearer view the
// game has of its own the picture would shrink to less than half at every corner, and that is seen.)
const TILT = 18, BACK = 15;
const guides: CustomComponent[] = [];
const guide = (c: CustomComponent): void => { guides.push({ ...c, grp: GR.guides }); };
/**
 * From the side nobody can see how deep a rock lies, so over a gap his feet are kept on the line: two unseen walls from `from` to `to`, `play`
 * apart on either side (his own half metre comes off that), and on the island before them a funnel that brings him to it.
 */
const groove = (nm: string, line: number, from: number, to: number, low: number, high: number, play = .56): void => {
  const mouth = r(from - 7.6), end = to + 1.6, tall = r(high - low + 60), foot = r(low - 20), side = play + .3;
  const unseen: Extra = { invisible: true, containment: true }, wall: Extra = { ...unseen, w: .6, rise: tall, collisionHeight: tall };
  // (It begins well outside the island, so that nobody comes to stand behind it; and its last metres run on inside the long walls, because a
  // wall that shows its end stops him dead.)
  guide({ t: 'wallpath', nm: `${nm}: funnel, far side`, p: [mouth, foot, line], ...wall, pts: [[0, -11, 0, 0], [0, -4.6, 0, 0], [3.6, r(-side + .04), 0, 0], [7.2, r(-side + .04), 0, 0]] });
  guide({ t: 'wallpath', nm: `${nm}: funnel, near side`, p: [r(mouth + 1), foot, line], ...wall, pts: [[0, 8, 0, 0], [0, 4.6, 0, 0], [2.6, r(side - .04), 0, 0], [6.2, r(side - .04), 0, 0]] });
  for (const s of [-1, 1]) guide({ t: 'wall', nm: `${nm}: the line`, p: [r((mouth + 5.6 + end) / 2), foot, r(line + s * side)], s: [r(end - mouth - 5.6), tall, .6], ...unseen });
};
/** A leg that goes east along z = `line`, from one island to another (each by its west and east rim). `beyond`: how far on to the far island a rail or a row of boxes goes on. */
const acrossThePicture = (nm: string, line: number, from: readonly [number, number], to: readonly [number, number], low: number, high: number, grooves = true, beyond = -.5): void => {
  const x0 = from[0] - 12, x1 = to[1] + 12, x = r((x0 + x1) / 2), y = r((low + high) / 2), a = TILT * Math.PI / 180;
  // (The gap first: the first zone that holds a place is the one that counts. In it a stick held to the right means "on", and does not tip him off a bar.
  // It begins four metres before the brink, because the place where he takes hold of the bar decides for the whole ride. On the islands a rider must
  // still be able to turn north.)
  guide({ t: 'zone', nm: `${nm}: one line over the gap`, dir: 'E', sideOn: true, p: [r((from[1] - 4 + to[0] + beyond) / 2), y, line], s: [r(to[0] + beyond - from[1] + 4), 1, 6] });
  guide({ t: 'zone', nm: `${nm}: he goes east`, dir: 'E', p: [r((from[0] + from[1] + to[0] + to[1]) / 4), y, line], s: [r((to[0] + to[1] - from[0] - from[1]) / 2 + 4), 1, 6] });
  // Whole from 4 m before the line to 8 m behind it; it comes in over the 8 m before that, while he runs up the first island.
  guide({ t: 'camnode', nm: `${nm}: seen from the side`, cameraView: true, cameraPresentationOnly: true, yaw: 0, radius: 8, p: [x, y, r(line - 2)], s: [r(x1 - x0), r(high - low + 120), 28],
    cameraPosition: [x, r(y + BACK * Math.sin(a)), r(line + BACK * Math.cos(a))], cameraTarget: [x, y, line], cameraFollowDistance: BACK, cameraKeepDistance: true, cameraFov: 49, cameraFollowLead: .2 });
  if (grooves) groove(nm, line, from[1], to[0], low, high);
};
/** The dark under a leg: a fall ends here, a dozen metres down, and not at the bottom of the world. */
const dark = (nm: string, x0: number, x1: number, z0: number, z1: number, lowest: number): void =>
  guide({ t: 'pit', nm: `${nm}: the dark`, invisible: true, p: [r((x0 + x1) / 2), r(lowest - 13), r((z0 + z1) / 2)], s: [r(Math.abs(x1 - x0)), 1, r(Math.abs(z1 - z0))] });

/** What the bot, the tests and the document call the parts of the course, and where he starts each from: the number of a checkpoint (from 0), or the spawn. */
export interface Phrase { id: string; name: string; from: number | 'spawn' }
export const PHRASES: Phrase[] = [];
const phrase = (id: string, name: string): void => { PHRASES.push({ id, name, from: checkpoints ? checkpoints - 1 : 'spawn' }); part(id); };

// =================================================== ONE · THE STONES FOLLOW HIM ==
// The jetty, and THE SNAKE (north). One, two, three boxes, a Spin a beat, a fire across from each. Then four stones slide across his
// way, and he need not steer for them: he runs straight on, and each comes under his feet.
phrase('snake', 'The snake');
const jetty = isle('The jetty', LONG, 0, 0, -2.5, 10, 24, 7);
add({ t: 'clock', p: [2.2, 0, 7], grp: GR.ground, nm: 'Time-trial stopwatch, behind the start' });
// THE DRUM: beside the start two rocks take turns, a knock every four beats. A box on one, a life on the other, and nothing to lose: here he can try out
// that one has to jump at a rock while it is still a ghost. Later there is no other way.
[[-1.2, 0], [-8.6, 1]].forEach(([z, beat], i) => { const x = jetty.w - 3.4 - HALF.rock; turnRock(`Drum ${i + 1}`, x, 0, z, beat, 4); crate(i ? 'life' : 'wood', x - 1.1, .3, z, i ? 'The drum: a life' : 'The drum: a box'); });
[1, 2, 3].forEach((n, i) => { const s = i % 2 ? 1 : -1, z = -1 - i * HOP / 2; stack(BESIDE * s, 0, z, wood(n), `Count-in: a stack of ${n}`); torch(-3.3 * s, 0, z - .4); });
trail(0, [0, .6], [0, -11.6]);
let z = r(jetty.n - GAP - HALF.s), brink = jetty.n;
[1.5, 2.5, 3, 2].forEach((amp, k) => {
  stone(`Snake ${k + 1}`, 0, 0, z, 'x', amp, k); over([0, 0, brink], [0, 0, z + HALF.s]); brink = r(z - HALF.n);
  // Two boxes hang over the places where the second stone and the third turn back. Whoever rides out on one has its box within a Spin.
  if (k === 1) crate('wood', amp + 2.1, .3, z, 'How far the stones go: east');
  if (k === 2) crate('wood', -amp - 2.1, .3, z, 'How far the stones go: west');
  z = r(z - HOP);
});
// THE CLIFF: the way ahead is a rock face, and the ground goes on to the right. The crab before it is a ball: spun, it takes the wall of
// six with it. (A wall and not a file: seen from behind nobody is quite on its line, and half a metre off still brings down two thirds.)
z = r(brink - GAP); over([0, 0, brink], [0, 0, z]);
const cliffIn = isleFrom('south', 'The cliff: the way in', LONG, z, 0, 0, 10, 19, 7), L1 = r(z - 15);
const spit = isleFrom('west', 'The cliff: the spit to the right', LONG, -4.2, LAP, L1, 21, 9.5, 6.3);
isle('The cliff', PLATEAU, -3.4, 5.5, L1 - 9.7, 25.6, 14, 26); isle('The cliff: a step at its foot', STONE, -6.5, 2.4, L1 - 1.4, 4.6, 4.6, 12);
foe('grunt', 0, 0, cliffIn.s - 6, 'The crab that is a ball', { ...TO_AND_FRO, yaw: 90, wake: 12 });
for (const up of [0, 1]) for (const s of [-1, 0, 1]) crate('wood', s * G, up * G, cliffIn.s - 9.6, 'The wall of six where the road ends');
// The road on the cliff: up by the step at the left, a box on it and one a beat along the edge, and down on to the spit where he would have been
// anyway. (It ends where the funnel of the next leg begins: whoever jumped down behind that would stand in a corner without a way out.)
crate('wood', -7.5, 2.4, L1 - 1.8, 'The road on the cliff'); for (const x of [-2.2, 2, 6.2]) crate('wood', x, 5.5, L1 - 4.8, 'The road on the cliff');
checkpoint(5, LAP, L1, 'the cliff');
torch(-3.4, 0, cliffIn.s - 4); torch(3.2, LAP, L1 - 2.2, 1.5); torch(12, LAP, L1 - 2, 1.5); brazier(9, LAP, L1 + 2.9);
trail(LAP, [1, L1 + 3.2], [3, L1], [spit.e - 1, L1]);

// THE SWELL (east): five lifts, the third the highest, and the wave runs up them at his pace.
phrase('swell', 'The swell');
const runwayY = 6;
let x = r(spit.e + GAP + HALF.w), from: Spot = [spit.e, LAP, L1];
[1, 2, 3, 2, 1].forEach((amp, k) => {
  const y = 1.1 * (k + 1); stone(`Swell ${k + 1}`, x, y, L1, 'y', amp, k, SEEN_FROM_THE_SIDE); over(from, [x - HALF.w, y, L1]); from = [x + HALF.e, y, L1];
  // Nobody comes near the life from anywhere but the top of the highest stone. Then it is one good jump away.
  if (k === 2) crate('life', x, y + amp + 5.9, L1, 'The crest: a life');
  x = r(x + HOP);
});
// THE RUNWAY: four low fires lead into the picture. A thorn a beat after the landing, that can only be spun. Then the first TNT, in a heap of four boxes
// left of his way, out of reach of a Spin in passing: whoever jumps on it is thrown down the runway, and three seconds later it takes the heap.
x = r(x - HOP + HALF.e + GAP); over(from, [x, runwayY, L1]);
const runwayQuay = isleFrom('west', 'The runway: the quay', LONG, x, runwayY, L1, 22, 9.5, 6.3), X3 = r(runwayQuay.e - 4.4);
const runway = isleFrom('south', 'The runway', LONG, L1 + 3.6, runwayY + LAP, X3, 10, 26, 7);
acrossThePicture('The swell', L1, [spit.w, spit.e], [runwayQuay.w, runwayQuay.e], 0, runwayY + 2);
foe('spiker', runwayQuay.w + 5.6, runwayY, L1, 'Not from above', { range: .9, speed: 1.4, wake: 9 });
crate('tnt', X3 - 2.3, runwayY + LAP, L1 - 7.6, 'The first TNT');
for (const up of [0, 1]) { crate('wood', X3 - 2.3 - G, runwayY + LAP + up * G, L1 - 7.6, 'The heap round the first TNT'); crate('wood', X3 - 2.3, runwayY + LAP + up * G, L1 - 7.6 - G, 'The heap round the first TNT'); }
torch(runwayQuay.w + 4.4, runwayY, L1 - 2.9); torch(X3 + 3.4, runwayY + LAP, L1 - .6, 1.5);
for (const [side, on] of [[3.6, 5], [3.6, 11], [-3.4, 13.6], [3.2, 16.4]]) brazier(X3 + side, runwayY + LAP, L1 - on);
over([X3 - 2.3, runwayY + BOX, L1 - 7.6], [X3, runwayY, L1 - 14], 3, 2.6);
checkpoint(X3, runwayY + LAP, L1 - 16.8, 'the runway');

// THE ZIPPER (north): two rocks side by side, and one of them is always there. Whoever runs straight on has half a foot on either and comes through whatever
// they do. On the stone that stays a striped box: five hits on it are long enough to see how the rocks do it. And then the question: two single
// ones, the second there as soon as the first is gone. He has to jump at the ghost.
phrase('zipper', 'The zipper');
const APART = 2.2;
z = r(runway.n - 3.4 - HALF.rock);
for (const n of [1, 2, 3]) {
  turnRock(`Zipper ${n} left`, X3 - APART, runwayY, z, (n + 1) % 2, 4); turnRock(`Zipper ${n} right`, X3 + APART, runwayY - LAP, z, n % 2, 4); // (they overlap: a slit between them would be just where he runs)
  over([X3, runwayY, z + HOP - HALF.rock], [X3, runwayY, z + HALF.rock]); z = r(z - HOP);
}
const zipRest = isle('The zipper: the stone that stays', PLATEAU, X3, runwayY, z, 6.4, 6.4, 5); crate('multihit', X3 + BESIDE, runwayY, z, 'Five hits to watch the rocks by');
over([X3, runwayY, z + HOP - HALF.rock], [X3, runwayY, zipRest.s]); torch(X3 - 2.3, runwayY, z - 1.4, 1.5, .9); z = r(z - HOP);
for (const n of [4, 5]) { turnRock(`Zipper ${n}`, X3, runwayY, z, n % 2, 4); over([X3, runwayY, z + HOP - HALF.rock], [X3, runwayY, z + HALF.rock]); z = r(z - HOP); }
// THE CRESCENT: a bay. Straight on there is only night, and its right horn points along the bars, with the next fires beyond them.
z = r(z + HOP - HALF.rock - 3.4);
const crescentIn = isleFrom('south', 'The crescent: the way in', PLATEAU, z, runwayY, X3, 12, 15, 7), L3 = r(z - 13);
const horn = isleFrom('west', 'The crescent: the horn to the right', PLATEAU, X3 - 4.8, runwayY + LAP, L3, 23, 9.5, 6.3);
checkpoint(X3 + 5, runwayY + LAP, L3, 'the crescent');
torch(X3 - 4.6, runwayY, crescentIn.s - 4.4); torch(X3 + 3, runwayY + LAP, L3 - 2.9, 1.5); torch(X3 + 10.6, runwayY + LAP, L3 - 2.9, 1.5); brazier(X3 + 11, runwayY + LAP, L3 + 2.8);
trail(runwayY, [X3, crescentIn.s - 2], [X3, L3 + 3], [X3 + 2.6, L3], [horn.e - 4.4, L3]);

// ==================================================== TWO · THE FIRE FOLLOWS HIM ==
// THE DRAWBRIDGE (east): light it as you leave. The TNT on the brink is the step up to the bars. While he rides them it burns down, the !
// beside it goes off, and before the last bar ends the outlines behind it are a line of boxes: Grind, held on, takes all five.
phrase('drawbridge', 'The drawbridge');
const LEAVE = switchFor('light it as you leave'), barY = r(runwayY + 1.7), gateY = r(barY - .9 - BOX);
crate('tnt', horn.e - .8, runwayY + LAP, L3, 'Light it as you leave'); crate('bang', horn.e + .9, runwayY + 1.2, L3 - 1.75, 'Light it as you leave: the !', { grp: LEAVE });
over([horn.e - .8, runwayY + BOX, L3], [horn.e + 4.4, barY, L3], 3, 2.2);
x = bar('Bridge 1', horn.e + 1, 8.4, barY, L3, 'east', 1, 0);
isle('A low stone under the first bar', PLATEAU, x - 4, runwayY - 2.4, L3, 10, 5, 5);
for (const [n, amp] of [[2, 1.5], [3, 0]]) { crag(x + 2.1, runwayY - .8, L3 - 3.4); over([x, barY, L3], [x + 4.2, barY, L3], 1, .9); x = bar(`Bridge ${n}`, x + 4.2, 8.4, barY, L3, 'east', amp, n - 1); }
rowEast(x + 1.7, gateY, L3, wood(5), 'The bar goes on in wood', { outline: true, grp: LEAVE });
// THE GATE STONES: a doorway that faces him, with a fire on each post. (A wall of rock stands along the right side of the court, for
// whoever is still on the board.) Between the posts hang the outlines of a lintel. The ! that fills it in stands on the right one: a
// jump and a second one beside the post, or the spring by the left one; and back over the lintel with Grind.
const gateQuay = isleFrom('west', 'The gate stones: the quay', LONG, x + 4.4, gateY, L3, 24, 9.5, 6.6), X5 = r(gateQuay.w + 18);
const court = isle('The gate stones: the court', PLATEAU, X5, gateY + LAP, L3 - 4.9, 17, 20, 9), GATE = 5.3, POST = 5.6;
acrossThePicture('The drawbridge', L3, [horn.w, horn.e], [gateQuay.w, court.e], gateY, runwayY + 2, true, 3.6);
isle('The gate stones: a wall along the right', RIDGE, court.e - .9, gateY + 1.8, L3 - 1.4, 2, 11, 7);
for (const s of [-1, 1]) { isle(`The gate stone on the ${s < 0 ? 'left' : 'right'}`, STONE, X5 + s * GATE, gateY + POST, L3 - 9.6, 5, 5, 26); torch(X5 + s * (GATE + 1), gateY + POST, L3 - 10.9, 1.5, 1.6); }
const LINTEL = switchFor('the lintel'); rowEast(X5 - 2.88, gateY + POST + LEVEL_LID, L3 - 9.6, wood(5), 'The lintel', { outline: true, grp: LINTEL }); crate('bang', X5 + GATE + 1.2, gateY + POST, L3 - 9.4, 'The lintel: the !', { grp: LINTEL });
foe('turtle', X5 - 5.8, gateY + LAP, L3 - 4.4, 'The spring by the left post', { range: 0, speed: 0 });
checkpoint(X5, gateY + LAP, L3 - 6, 'the gate stones');
torch(gateQuay.w + 6, gateY, L3 - 3); brazier(gateQuay.w + 13, gateY, L3 + 2.9);
trail(gateY, [X5 - 5, L3], [X5 - 1.6, L3 - .8], [X5, L3 - 3.2]);

// THE CROSSING (north): two stones of the snake and a bar that sways with them. The two stacks on the foot are for the board to burst.
phrase('crossing', 'The crossing');
z = r(court.n - GAP - HALF.s); brink = court.n;
for (const k of [0, 1]) { stone(`Crossing ${k + 1}`, X5, gateY, z, 'x', 3, k); over([X5, gateY, brink], [X5, gateY, z + HALF.s]); brink = r(z - HALF.n); z = r(z - HOP); }
z = bar('The bar that sways', brink - 1, 12.6, gateY + 1.6, X5, 'north', 3, 2);
const footY = r(gateY + .2), foot = isleFrom('south', 'The foot', PLATEAU, z - 1.8, footY, X5, 15, 14, 8), FIVE = r(X5 - 2.6);
stack(X5, footY, foot.s - 6, wood(2), 'For the board to burst'); crate('wood', X5 + .5, footY, foot.s - 8.4, 'For the board to burst');
checkpoint(FIVE, footY, foot.n + 3.4, 'the foot'); torch(X5 + 5.4, footY, foot.s - 5); torch(X5 - 5.6, footY, foot.s - 7);

// COUNT FIVE (north), or go round. Left: a match to jump on, and a striped box where it throws him. A fuse burns for 180 steps and five
// bounces take 195: on the fifth the bridge is there. Right: two slow lifts, and no hurry. The lifts are the quicker way, the match pays.
phrase('five', 'Count five');
const COUNT = switchFor('count five'), match = r(foot.n - 4.8), striped = r(match - BOUNCE);
crate('tnt', FIVE, footY + LEVEL_LID, match, 'The match'); crate('multihit', FIVE, footY + LEVEL_LID, striped, 'Count five'); crate('bang', FIVE - 1.9, footY + .1, match, 'The match: the !', { grp: COUNT });
const bridgeEnd = rowNorth(striped - 4.3, FIVE, footY + LEVEL_LID, wood(6), 'The bridge that five bounces count in', { outline: true, grp: COUNT });
over([FIVE, footY, match], [FIVE, footY, striped], 3, 2.6); for (const up of [1.6, 2.6, 3.6]) fruit(FIVE, footY + up, striped);
crag(FIVE - 4.6, footY - .4, foot.n - 6); crag(FIVE - 4.2, footY - .4, foot.n - 14);
z = r(foot.n - GAP - HALF.s); [.8, 1.2].forEach((up, k) => stone(`Slow lift ${k + 1}`, X5 + 3.4, footY + up, z - k * HOP, 'y', 1.5, k));
over([X5 + 3.4, footY, foot.n], [X5 + 3.4, footY + .8, z + HALF.s]); over([X5 + 3.4, footY + .8, z - HALF.n], [X5 + 3.4, footY + 1.2, z - HOP + HALF.s]);
// THE BALCONY: a parapet across the way, and to the right a shelf with a robot on it. Goods outwards: one Spin for the box it holds out,
// and a beat later one for the robot, which goes through the five that hang behind the brink.
const balconyY = r(footY + .3), balconyIn = isleFrom('south', 'The balcony: the way in', PLATEAU, bridgeEnd - .35, balconyY, X5, 15, 15, 8), L5 = r(balconyIn.s - 13);
const balcony = isleFrom('west', 'The balcony', LONG, X5 - 5, balconyY + LAP, L5, 25, 10, 7);
isle('The balcony: the parapet', RIDGE, X5 + 1, balconyY + 1.7, balcony.n + .4, 22, 1.6, 6);
checkpoint(X5 + 4, balconyY + LAP, L5, 'the balcony');
torch(X5 - 5.4, balconyY, balconyIn.s - 5); torch(X5 - 1, balconyY + LAP, L5 - 3, 1.5); torch(X5 + 13.6, balconyY + LAP, L5 - 2.9, 1.5); brazier(X5 + 11.4, balconyY + LAP, L5 + 3);
trail(balconyY, [X5, balconyIn.s - 3], [X5, L5 + 3], [X5 + 2.6, L5]);

// THREE ROPES (east), each a little higher. Behind the far end of each swing something says when to let go: a box, a box, and the third time
// a hoverer. One Spin there, and off.
phrase('ropes', 'Three ropes');
foe('carrier', balcony.e - 5.4, balconyY + LAP, L5, 'Goods outwards: the robot', { ...ROBOT, carry: 'wood', wake: 8 });
rowEast(balcony.e + 4.4, balconyY + .6, L5, wood(5), 'Goods outwards: five behind the brink');
const yardY = r(balconyY + 2.2); // (the boxes hang where a Spin finds them from the lower half of the rope; whoever has caught it higher up slides down)
[0, 1, 2].forEach(k => {
  const at = r(balcony.e + 5 + 11 * k), deck = balconyY + .8 * k; rope(`Rope ${k + 1}`, at, deck, L5, k); crag(at + 2.4, deck + 2.6, L5 - 3.4);
  if (k < 2) crate('wood', at + 2.2, deck + 1.9, L5 - 1.12, 'Where to let go'); else foe('airlane', at + 2.6, deck + 2, L5 - 1.45, 'Where to let go, with teeth', { aloft: true, range: 0, speed: 0, wake: 30 });
  over([at + 3.4, deck + 3, L5], k < 2 ? [at + 9, deck + 3.4, L5] : [at + 7.4, yardY, L5], 2, 1.4);
});
// THE YARD: a frog that leaps over whoever runs on; the bonus stone; and a tower that wants eating from the top. Life, wood, and the TNT
// throws him clear. One Spin at its foot costs all three and him.
const yardQuay = isleFrom('west', 'The yard: the quay', LONG, balcony.e + 5 + 22 + 7.3, yardY, L5, 23, 11, 7), X7 = r(yardQuay.w + 14.5);
const yard = isle('The yard', PLATEAU, X7, yardY + LAP, L5 - 6.8, 20, 20, 12);
acrossThePicture('Three ropes', L5, [balcony.w, balcony.e], [yardQuay.w, yard.e], balconyY, yardY + 3, false);
groove('Three ropes', L5, balcony.e, balcony.e + 3.4, balconyY, yardY + 3); // (only as far as the first rope: from there they hold him to the line themselves, and an unseen wall would keep his Spin from the hoverer)
foe('bounder', yardQuay.w + 9.4, yardY, L5, 'Run on, under it', { range: 3.2, speed: 4.6, wake: 6.5, phase: 3.3 });
add({ t: 'bonusplatform', p: [r(X7 - 6), yardY + LAP, r(L5 - 10.6)], to: [r(X7 - 2.6), r(yardY + .13), r(L5 - 8.4)], grp: GR.ground, nm: 'The way into the Fuse Store' });
checkpoint(X7, yardY + LAP, L5 - 6, 'the yard');
torch(yardQuay.w + 5, yardY, L5 - 3.4); torch(X7 + 7.8, yardY + LAP, L5 - 5); torch(X7 - 7.8, yardY + LAP, L5 - 13); brazier(yardQuay.w + 13, yardY, L5 + 3.2);
trail(yardY, [yardQuay.w + 2.4, L5], [X7 - 3, L5], [X7, L5 - 2.6]);

// THE NAVE (north): rocks that take turns twice as fast, one of them a hop. Beside them, on the right, a row of green lamps from the yard to
// the far end, and TNT at its head. Jumped on, it gives him three seconds; then the lamps go off one after the other, half a beat apart, at a
// running man's pace, 3.6 m from his line, which is just out of their reach. The last one fires the !, and on the stone that stays a gate
// of four stands ready for one Spin.
phrase('nave', 'The nave');
stack(X7 + 5.4, yardY + LAP, L5 - 9.4, ['tnt', 'wood', 'life'], 'Eat it from the top');
const FUSE = switchFor('what the fuse fills in'), LAMPS = 10, LAMP_STEP = 2.5, lampX = r(X7 + 3.6), head = r(yard.n + 3.4);
crate('tnt', lampX, yardY + LAP, head, 'The head of the fuse');
for (let i = 1; i <= LAMPS; i++) { const at = head - LAMP_STEP * i; crate('nitro', lampX, yardY + (at > yard.n - .3 ? LAP : -.3), at, 'A lamp of the fuse'); }
crate('bang', lampX, yardY - .3, head - LAMP_STEP * LAMPS - 2.8, 'The end of the fuse: the !', { grp: FUSE });
z = r(yard.n - 3.4 - HALF.rock); brink = yard.n;
[0, 1, 2, 3].forEach(k => { turnRock(`Nave ${k + 1}`, X7, yardY, z, k % 2, 2); over([X7, yardY, brink], [X7, yardY, z + HALF.rock], 2); if (k % 2 === 0) crag(X7 - 4.9, yardY - .2, z - 4.2); brink = r(z - HALF.rock); z = r(z - HOP); });
const naveRest = isle('The nave: the stone that stays', PLATEAU, X7, yardY, z, 6.4, 6.4, 5); torch(X7 - 2.3, yardY, z - 1.4, 1.5, .9);
for (const s of [-1, 1]) stack(X7 + BESIDE * s, yardY, z, wood(2), 'What the fuse fills in: a gate of four', { outline: true, grp: FUSE });
over([X7, yardY, brink], [X7, yardY, naveRest.s], 2);
z = r(naveRest.n - GAP - HALF.s); brink = naveRest.n;
[[1.1, 2], [2.2, 1.5]].forEach(([up, amp], k) => { stone(`Nave lift ${k + 1}`, X7, yardY + up, z, 'y', amp, k); over([X7, yardY + up - 1.1, brink], [X7, yardY + up, z + HALF.s]); brink = r(z - HALF.n); z = r(z - HOP); });
// THE GREAT WALL: shut ahead, open to the right. In the court a post that sends out a ring of fire whenever somebody is near; four boxes stand
// inside the ring, to be had between two of them. (He can always go round it: there are four metres of rock on either side.)
const wallY = r(yardY + 2.8), wallIn = isleFrom('south', 'The great wall: the court', PLATEAU, brink - GAP, wallY, X7, 19, 20, 12), L7 = r(wallIn.s - 13.5), RING = [r(X7 - 2.4), r(wallIn.s - 9.6)];
const wallSpit = isleFrom('west', 'The great wall: the spit to the right', LONG, X7 - 2, wallY + LAP, L7, 22, 9.5, 7);
isle('The great wall', PLATEAU, X7 + 3, wallY + 9, L7 - 13, 34, 17, 40);
foe('pulse', RING[0], wallY, RING[1], 'The ring of fire', { wake: 22 });
for (const [dx, dz] of [[-2.3, 0], [2.3, 0], [0, 2.3], [0, -2.3]]) crate('wood', RING[0] + dx, wallY, RING[1] + dz, 'Inside the ring');
checkpoint(X7 + 10, wallY + LAP, L7, 'the great wall');
torch(X7 - 7, wallY, wallIn.s - 4.4); torch(X7 - 6.4, wallY, L7 - 2, 2.2, 1.2); torch(X7 + 6, wallY + LAP, L7 - 3, 1.5); torch(X7 + 15.4, wallY + LAP, L7 - 2.8, 1.5); brazier(X7 + 13, wallY + LAP, L7 + 2.8);
trail(wallY, [X7 + 2, wallIn.s - 3], [X7 + 3.6, wallIn.s - 9], [X7 + 6.4, L7], [X7 + 8.4, L7]);

// ============================================================ THREE · THE WHEEL ==
// THE SCALES (east): three stones, each half a round and a jump behind the one before it. From the top of one he hops, and the next is just as
// low as it gets when he comes down on it. So here he stands and rides, five metres on each, four beats long, and has his hands free: one box
// behind the way up of the first, two behind the second, three behind the third, a beat apart.
phrase('scales', 'The scales');
x = r(wallSpit.e + GAP + HALF.w);
[[.2], [-.9, 1.2], [-2, .1, 2.2]].forEach((ups, k) => { // (two metres apart and more: nearer ones the game sets on top of each other)
  const y = r(wallY + 2 + 4 * k); add({ t: 'mover', dkind: STONE, p: [x, y, L7], s: [SIZE, r(SIZE * .82), SIZE], axis: 'y', amp: 2.5, speed: SWING, phase: r(-k * (Math.PI + BEHIND)), lit: true, ...SEEN_FROM_THE_SIDE, grp: GR.moving, nm: `Scale ${k + 1}` });
  for (const up of ups) crate('wood', x - .3, y + up, L7 - 2.98, `Scale ${k + 1}: ${['one', 'two', 'three'][k]} on the way up`);
  for (const up of [-1, .6, 2.2]) fruit(x + .6, y + up + .9, L7); over([x + HALF.e, y + 1.8, L7], [x + HALF.e + GAP, y + 1.8, L7], 1);
  x = r(x + HOP);
});
// THE HEARTH: the biggest fire so far, two boxes beside it, and time to look at what comes next.
part('wheel');
const hearthY = r(wallY + 12), hearth = isleFrom('west', 'The hearth', PLATEAU, x - HOP + HALF.e + GAP, hearthY, L7, 16, 11, 12), fireX = r(hearth.x - 3);
torch(fireX, hearthY, L7 - 3.6, 1.2, 2.6); for (const s of [-1, 1]) crate('wood', fireX + 2.3 * s, hearthY, L7 - 2.6, 'By the fire');
checkpoint(fireX, hearthY, L7, 'the hearth');
phrase('wheel', 'The wheel');
// THE WHEEL: four stones on a ring, twice as slow as everything else, so that one comes by every four beats. On at the left, over the top, off at
// the right. In its eye stands the crystal. The way in is the way he goes anyway, only that he gets off half way up; and the way out is
// the next stone. It is in the picture from the hearth and all the way round.
const R = 5.5, SPOKE = 4;
export const WHEEL = { x: r(hearth.e + GAP + RIM[STONE].W * SPOKE + R), y: r(hearthY + 1.4), z: L7, radius: R, speed: r(-SWING / 2) };
for (const k of [0, 1, 2, 3]) add({ t: 'mover', dkind: STONE, p: [WHEEL.x, WHEEL.y, L7], s: [SPOKE, 2.2, SPOKE], axis: 'z', amp: 0, orbit: [R, R], speed: WHEEL.speed, phase: r(k * Math.PI / 2), lit: true, ...SEEN_FROM_THE_SIDE, grp: GR.moving, nm: `Wheel ${k + 1}` });
const eyeY = r(WHEEL.y - 1.2); isle('The eye of the wheel', STONE, WHEEL.x, eyeY, L7, 3.7, 3.7, 2.2);
add({ t: 'crystal', p: [WHEEL.x, eyeY, L7], nm: 'The crystal in the eye of the wheel' }); for (const s of [-1, 1]) crate('wood', WHEEL.x + .95 * s, eyeY, L7 - 1.05, 'Two in the eye');
for (const a of [170, 145, 120, 95, 70]) fruit(WHEEL.x + R * Math.cos(a * Math.PI / 180), WHEEL.y + R * Math.sin(a * Math.PI / 180) + .9, L7);
// THE LANTERN: the ground ends at the right under a flame that can be seen from the hearth, and goes on into the picture. Two whirlers, a beat
// and a half apart and shut as he gets to them, each with a box beside it.
const lanternY = r(WHEEL.y + 4), lanternQuay = isleFrom('west', 'The lantern: the quay', LONG, WHEEL.x + 8.6, lanternY, L7, 24, 10, 7), X9 = r(lanternQuay.e - 4.8);
const lantern = isleFrom('south', 'The lantern', PLATEAU, L7 + 4, lanternY + LAP, X9, 13, 23, 9);
acrossThePicture('The scales and the wheel', L7, [wallSpit.w, wallSpit.e], [lanternQuay.w, lanternQuay.e], wallY, lanternY + 2, false);
groove('The scales', L7, wallSpit.e, hearth.w, wallY, hearthY + 4, 2.2); // (wide: he steps back to the boxes)
groove('The wheel', L7, hearth.e, lanternQuay.w, hearthY - 6, lanternY + 4);
torch(lanternQuay.e - 1.4, lanternY, L7 - 1.6, 3.2, 2.8); torch(lanternQuay.w + 5, lanternY, L7 - 3); torch(X9 - 4.6, lanternY + LAP, L7 - 14.5, 1.5, .9);
for (const i of [0, 1]) { const at = L7 - 6 - 4.2 * i; foe('spinner', X9, lanternY + LAP, at, `Whirler ${i + 1}`, { cycle: 2.8, phase: r(.81 * 2.8 - 1), wake: 9 }); crate('wood', X9 + (i ? -1.45 : 1.45), lanternY + LAP, at, 'Beside a whirler'); }
checkpoint(X9, lanternY + LAP, L7 - 15.4, 'the lantern');
trail(lanternY, [lanternQuay.w + 2.4, L7], [X9 - 3, L7], [X9, L7 - 2.6]);

// THE LONG NOTE (north): one bar that does not move, and a Spin on every beat of it. The ! first: it fills in one, two, three beside the bar,
// left, right, left, the stacks he began with. And at the end comes the buffer, that wants one more.
phrase('note', 'The long note');
const NOTE = switchFor('the long note'), noteY = r(lanternY + 1.6); z = r(lantern.n - .8);
crate('bang', X9 + BESIDE, noteY + .05, z - 5.4, 'The long note: the !', { grp: NOTE });
[1, 2, 3].forEach((n, i) => stack(X9 + (i % 2 ? BESIDE : -BESIDE), noteY - .6, z - HOP / 2 * (i + 2) - 1.2, wood(n), `The long note: ${['one', 'two', 'three'][i]}`, { outline: true, grp: NOTE }));
foe('railRider', X9, noteY, z - 25.8, 'The buffer at the end of the note', { aloft: true, wake: 20 });
for (const [side, on] of [[-4.4, 5], [4.4, 14], [-4.4, 21]]) crag(X9 + side, lanternY + .2, z - on);
for (let on = 2; on < 27; on += HOP / 4) fruit(X9, noteY + 1.1, z - on);
z = bar('The long note', z, 28.6, noteY, X9, 'north', 0, 0, .3);
// THE PLANK: boulders ahead, and to the right a beam with a crab on it, and four boxes behind the crab. It is the ball of the first corner, and
// here there is no way round. (Three boxes in file stand in the court for the board to burst: it comes off the bar at a run.)
const plankIn = isleFrom('south', 'The plank: the court', PLATEAU, z - 1.8, lanternY, X9, 15, 18, 10), L9 = r(plankIn.s - 13.4);
rowNorth(plankIn.s - 4.8, X9, lanternY, wood(3), 'Three in file for the board to burst');
const plank = isle('The plank', RIDGE, X9 + 14, lanternY + LAP, L9, 19, 3.8, 5);
isle('The plank: a boulder', STONE, X9 - 3.4, lanternY + 2.4, plankIn.n - .8, 5, 5, 12); isle('The plank: a bigger one', STONE, X9 + 1.6, lanternY + 3.6, plankIn.n - 1.6, 5, 5, 16);
checkpoint(X9, lanternY, L9, 'the plank');
torch(X9 - 5.4, lanternY, plankIn.s - 6); torch(X9 + 5.4, lanternY, L9 - 1.9, 1.5); brazier(X9 + 5, lanternY, L9 + 2.6); crag(plank.e - .6, lanternY - .2, L9 - 3.6);

// THE ENCORE (east): lift, lift, rock, rock, bar. Everything once more, two beats each.
phrase('encore', 'The encore');
foe('grunt', X9 + 7.6, lanternY + LAP, L9, 'The crab on the plank', { ...TO_AND_FRO, wake: 10 }); rowEast(X9 + 11.4, lanternY + LAP, L9, wood(4), 'Pins on the plank');
x = r(plank.e + GAP + HALF.w); from = [plank.e, lanternY, L9];
[[1.1, 2], [2.2, 1.5]].forEach(([up, amp], k) => { stone(`Encore ${k + 1}`, x, lanternY + up, L9, 'y', amp, k, SEEN_FROM_THE_SIDE); over(from, [x - HALF.w, lanternY + up, L9]); from = [x + HALF.e, lanternY + up, L9]; x = r(x + HOP); });
const lastY = r(lanternY + 2.6); x = r(x - HOP + HALF.e + 3.4 + HALF.rock);
[2, 3].forEach(k => { turnRock(`Encore ${k + 1}`, x, lastY, L9, k % 2, 2); over(from, [x - HALF.rock, lastY, L9]); from = [x + HALF.rock, lastY, L9]; x = r(x + HOP); });
crag(x - 1.5 * HOP, lastY - .4, L9 - 4.4); crate('wood', x - 2 * HOP - HALF.rock - 1.7, lastY + 1.5, L9 - BESIDE, 'A Spin in the flight');
x = bar('Encore 5', from[0] + 1, 8.4, lastY + 1.65, L9, 'east', 1, 0);
// THE LAST STONE and the last rope, with a box where to let go.
const last = isleFrom('west', 'The last stone', PLATEAU, x + 1.8, lastY, L9, 13, 10, 14); torch(last.x - 3, lastY, L9 - 3.6, 1.5); torch(last.x + 3.4, lastY, L9 - 3.4, 1.5); brazier(last.x + .2, lastY, L9 + 3.2);
checkpoint(last.x + 1.4, lastY, L9, 'the last stone');
phrase('crown', 'The last fuse');
rope('The last rope', last.e + 5, lastY, L9, 0); crag(last.e + 7.4, lastY + 2.6, L9 - 3.4); crate('wood', last.e + 5 + 2.2, lastY + 1.9, L9 - 1.12, 'The last place to let go');
// THE LAST FUSE (north). A robot comes to meet him with a life in its arms. A Spin for the life, and a beat later one for the robot: it flies over the gap into
// an avenue of green lamps, lights the TNT that stands between them, and they go off before him, pair after pair, all the way to the stairs.
// (They stand wide in front and close together behind, so that a ball thrown half a metre off still lights them.) On foot it goes as well: over the
// TNT and the two boxes, lid to lid, and out before it goes up.
const crownY = r(lastY + .4), terrace = isleFrom('west', 'The terrace', PLATEAU, last.e + 5 + 6.4, crownY, L9 - 6.2, 26, 24, 20), XC = r(terrace.w + 15);
acrossThePicture('The encore', L9, [plankIn.w, plank.e], [terrace.w, terrace.e], lanternY, crownY + 2);
foe('carrier', XC, crownY, terrace.n + 6.4, 'The last match: a robot with a life', { ...ROBOT_NORTH, carry: 'life', wake: 8 });
const avenue = isleFrom('south', 'The avenue', PLATEAU, terrace.n - 3.9, crownY, XC, 15, 30, 14), down = (on: number): number => r(avenue.s - on);
crate('tnt', XC, crownY, down(5.6), 'The last fuse'); crate('wood', XC, crownY, down(5.6 + BOUNCE), 'Over the last fuse: one'); crate('wood', XC, crownY, down(5.6 + 2 * BOUNCE), 'Over the last fuse: two');
for (const [on, wide] of [[1.9, 3.7], [4.5, 3.1], [7.2, 2.6], [10.2, 2.5], [13.3, 2.5]]) for (const s of [-1, 1]) crate('nitro', XC + wide * s, crownY, down(on), 'A lamp of the avenue');
// THE CROWN: a step, the gate, and the beacon behind it. The green ! puts out every lamp he has left standing, here and in the nave.
isle('The crown: a step', STONE, XC, crownY + 1.15, avenue.n + 1.4, 6, 4.6, 6);
const crown = isleFrom('south', 'The crown', PLATEAU, avenue.n + .6, crownY + 2.3, XC, 22, 18, 24), gateZ = r(crown.s - 9.5);
isle('The beacon', PLATEAU, XC, crownY + 7.4, crown.n - 2.6, 14, 10, 40); torch(XC, crownY + 7.4, crown.n - 1.2, 1, 3.4);
crate('nitrobang', XC - 4.2, crown.y, gateZ + 3, 'The green !'); add({ t: 'gate', p: [XC, r(crown.y), gateZ], grp: GR.ground, nm: 'The gate' });
torch(terrace.w + 6, crownY, L9 - 4); torch(XC + 6, crownY, L9 - 5); for (const s of [-1, 1]) { torch(XC + 6 * s, crownY, down(3)); torch(XC + 6 * s, crownY, down(24)); torch(XC + 8 * s, crown.y, gateZ, 2.6, 1.5); }
trail(crownY, [XC - 8, L9 - .6], [XC - 2, L9 - .8], [XC, L9 - 3.4]); trail(crownY, [XC, down(20)], [XC, down(26)]);

// ------------------------------------------------------------ FAR AWAY --
// Six arches in the haze, each beside the way and not behind it, and one that frames the beacon.
part('backdrop');
arch(-36, -26, -52, 30, 40, 20); arch(34, -20, L1 - 62, 40, 46, -14); arch(X5 - 40, -16, L3 - 58, 38, 46, 12); arch(X7 - 36, -14, L5 - 60, 40, 48, -10);
arch(X9 - 44, 0, L7 - 58, 40, 50, 14); arch(XC - 48, 8, L9 - 52, 38, 48, -12); arch(XC, 10, crown.n - 44, 46, 56, 0);

dark('The snake', -40, 40, 20, L1 + 16, 0); dark('The swell', -16, X3 + 14, L1 + 16, L1 - 20, 0); dark('The zipper', X3 - 16, X3 + 16, L1 - 20, L3 + 16, runwayY);
dark('The drawbridge', X3 - 16, X5 + 16, L3 + 16, L3 - 18, gateY); dark('The crossing', X5 - 16, X5 + 16, L3 - 18, L5 + 16, gateY); dark('Three ropes', X5 - 16, X7 + 16, L5 + 16, L5 - 20, balconyY);
dark('The nave', X7 - 16, X7 + 16, L5 - 20, L7 + 16, yardY); dark('The scales', X7 - 16, WHEEL.x - 14, L7 + 16, L7 - 20, wallY); dark('The wheel', WHEEL.x - 14, X9 + 16, L7 + 16, L7 - 20, hearthY - 5);
dark('The long note', X9 - 16, X9 + 16, L7 - 20, L9 + 20, lanternY); dark('The encore', X9 - 16, terrace.e + 16, L9 + 20, L9 - 20, lanternY); dark('The last fuse', XC - 26, XC + 26, L9 - 20, L9 - 96, crownY);

/** Where things are, for the bot, the tests and the drawings. */
export const PLACES = { fireX, X3, X5, X7, X9, XC, L1, L3, L5, L7, L9, FIVE, jetty, cliffIn, spit, runwayQuay, runway, zipRest, crescentIn, horn, gateQuay, court, foot, balconyIn, balcony, yardQuay, yard, naveRest, wallIn, wallSpit, hearth, lanternQuay, lantern,
  plankIn, plank, last, terrace, avenue, crown, gateZ, runwayY, gateY, footY, balconyY, yardY, wallY, hearthY, lanternY, lastY, crownY };

export function createNightworksLevel(): CustomLevelData {
  const groups: CustomGroup[] = [
    { id: GR.ground, nm: 'Islands' }, { id: GR.moving, nm: 'What moves' }, { id: GR.boxes, nm: 'Boxes' }, { id: GR.foes, nm: 'Enemies' }, { id: GR.fire, nm: 'Fire' }, { id: GR.fruit, nm: 'Fruit' },
    { id: GR.guides, nm: 'Camera, unseen walls and the dark' }, { id: GR.backdrop, nm: 'Arches far off' }, ...switches ];
  // (a trace of `ledgeAssist` widens no catch worth speaking of. It is what tells the engine that hands on a lip stay on the line of a side view:
  // without it whoever hangs on a stone there could not climb it, because the unseen walls are in the way of his shoulders.)
  return { v: 1, name: 'The Nightworks', spawn: [0, .1, 4], killY: -26, sky: 'night', keepPlayFog: true, gasTorches: true, ledgeAssist: .01,
    cameraRig: { camDist: 12.5, camHeight: 6.2, camPitch: TILT, camFov: 49, holdJumpHeight: true }, cameraAirLift: .35,
    groups: structuredClone(groups), components: structuredClone([...components, ...guides]) };
}
export const NIGHTWORKS_LEVEL = createNightworksLevel();

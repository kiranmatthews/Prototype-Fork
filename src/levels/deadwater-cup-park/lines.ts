import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import { edgeOf, grown, limb, without, type Field } from '../../parkKit/field';
import * as P from '../../parkKit/parts';
import { space } from '../../parkKit/shapes';
import { section } from '../../parkKit/surfaces';
import type { Burn } from '../../toonSurface';
import { RAD, broken, rolls, type XZ } from './works';

// DEADWATER: the numbers and lines its districts share. Level metres: X east, Y up, Z south, so the pier runs north (-Z) out to sea.
//
// THE NINTH ARM. A kraken of plaster lies in the pier's deck with an arm round every ride. It has eight arms. From the start one counts nine: the ninth stands out of the sea
// behind the burnt ballroom, and it moves.

export const SEA = -10.4, CREST = 24;
export const polar = (c: XZ, r: number, a: number): XZ => [c[0] + r * Math.cos(a * RAD), c[1] + r * Math.sin(a * RAD)];

// ---- THE KRAKEN: a body and eight arms, each a line; `grown` rounds them into one another ------------------------------------------------
export const CAROUSEL = { at: [-35, 43] as XZ, r: 12.4 }, CIRCUS = { at: [-62, 4] as XZ, half: 15, long: 10 };
const ring = (...a: number[]): XZ[] => a.map(v => polar(CAROUSEL.at, CAROUSEL.r, v));
export const ARMS = {
  carousel: [[-6, 21], [-17, 21.5], [-27, 25], ...ring(-103, -135, -180, -225, -270, -298), [-26.8, 53.6]], // curls three quarters round the carousel, and back into the head
  circus: [[-8, 16], [-21, 13.5], [-34, 9], [-48, 4]],                      // under the Dolphins' Bridge into the Sea Circus
  wheel: [[-7, 11], [-17, 2], [-23, -11], [-31, -21], [-37, -27.6]],        // to the wheel's foot
  long: [[-3, 10], [-9, -6], [-6, -24], [0, -40], [0, -64]],                // broken off at the Bite: the jump
  burst: [[4, 10], [11, -4], [9, -20], [14, -34], [15, -52]],               // burst: pours down to the landing stage
  squid: [[7, 12], [19, 4], [26, -8], [32, -20.6]],                         // hand in hand with Mrs Squid
  castle: [[8, 18], [22, 19.5], [34, 23.2], [46, 23]],                      // under the stair bridge and up the castle's tongue
  start: [[6, 23], [18, 25], [27, 32], [30, 43], [28.6, 52]],               // rises, and has hold of the start itself
} satisfies Record<string, XZ[]>;
/** Where an arm ends it opens like a hand, wide enough for a bank to ride out by: its middle, its radius, the bearing of the way out. */
export const HANDS = { carousel: { at: [-26.4, 53.5], r: 5.9, out: 70 }, wheel: { at: [-37.4, -28.2], r: 6.4, out: 20 }, squid: { at: [32.6, -21.4], r: 6.2, out: 48 }, castle: { at: [47.4, 22.6], r: 6.6, out: 45 }, start: { at: [28, 54], r: 6.4, out: 200 } } as const;
export const wayOut = (h: { at: XZ; r: number; out: number }, more = 0): XZ => { const b = P.bearing(h.out); return [h.at[0] + b[0] * (h.r + more), h.at[1] + b[1] * (h.r + more)]; };
const BODY = grown([limb([[-6.5, 50.5], [6.5, 50.5]], 8), limb([[0, 47], [0, 34], [0, 18]], t => 14.6 - 1.4 * t)], 5);
export const OVAL = limb([[CIRCUS.at[0], CIRCUS.at[1] - CIRCUS.long], [CIRCUS.at[0], CIRCUS.at[1] + CIRCUS.long]], CIRCUS.half);
/** The two arms the fire broke open: beyond these places there is nothing left of them. */
export const CUT = { long: -55.5, burst: -40 };
const gone: Field = (x, z) => Math.min(Math.max(z - CUT.long, Math.abs(x) - 8), Math.max(z - CUT.burst, 7 - x));
export const FIELD = without(grown([BODY, ...Object.values(ARMS).map(a => limb(a, t => C.lerp(6, 4.5, Math.min(1, t * 1.6)))), OVAL, ...Object.values(HANDS).map(h => limb([h.at], h.r))], 6), gone);
/** Its bed: 4.8 deep under the head and in the Circus, 3 along the arms. */
export const bed = (x: number, z: number): number => {
  const body = C.ramp(Math.hypot(x, (z - 36) * .75), 27, 13), hall = C.ramp(Math.hypot(x - CIRCUS.at[0], (z - CIRCUS.at[1]) * .6), 21, 12);
  return -3 - 1.8 * Math.max(body, hall);
};
export const open = (x: number, z: number): number => Math.max(C.ramp(Math.hypot(x, Math.max(0, z - CUT.long)), 11, 4.6), C.ramp(Math.hypot(x - 14.6, Math.max(0, z - CUT.burst)), 11, 4.8));
export const FINALS = 4.4;
const lipY = (x: number, z: number): number => OVAL(x, z) < 3 && x < -44 ? FINALS * C.ramp(z, -9, -16.5) : C.lerp(0, bed(x, z), open(x, z));
export const LIP = edgeOf(FIELD, [-82, -60, 62, 62], { y: lipY, knot: 1.8, most: 2.8, turn: 8.5 });

// ---- THE FIRE, long cold: how burnt a place is: less than nothing where it never came, 1 where only char is left --------------------------------------
const wobble = (x: number, z: number): number => Math.sin(x * .23 + z * .11) * .5 + Math.sin(x * .09 - z * .31 + 2) * .3 + Math.sin(x * .61 + z * .47 + 1) * .2;
const FRONT: readonly XZ[] = [[-95, 12], [-70, 6], [-45, -4], [-20, -10], [0, -14], [22, -10], [44, 0], [70, -2], [95, -8]];
const front = (x: number): number => { let k = 1; while (k < FRONT.length - 1 && FRONT[k][0] < x) k++; const [a, b] = [FRONT[k - 1], FRONT[k]]; return C.lerp(a[1], b[1], C.clamp((x - a[0]) / (b[0] - a[0]), 0, 1)); };
export const burn = (x: number, z: number): number => (front(x) - z + wobble(x, z) * 7) / 34;

// ---- THE GROUND --------------------------------------------------------------------------------------------------------------------
/** The pier's head has gone down on its piles and leans towards the shore, like a stage. */
export const head = (_x: number, z: number): number => -4.2 + (-68 - z) * .068;
export const beach = (_x: number, z: number): number => C.lerp(-6.6, -9.5, C.ramp(z, 72, 4)) - 3 * C.ramp(z, 2, -26);
/** The main deck: level, but it hangs down to the Bite, sinks with the two broken arms, and climbs behind the finals wall. */
export const deckY = (x: number, z: number): number => {
  const hang = -1.7 * C.ramp(z, -43, -57), o = open(x, z), e = x < -40 && z < 0 ? C.reach(LIP, x, z) : null;
  return e && e.y > .05 ? C.lerp(e.y, hang, C.ramp(e.distance, 7, 15)) : C.lerp(hang, -3, o);
};
export const SOUTH = 63, WALL = 70, STAGE = -9.1;
const DY = { y: deckY }, HY = { y: head };
export const DECK: Curve = C.plot([-80, 0, SOUTH], [55, 0, SOUTH], [55, 0, 30], [63, 0, 21], [48, 0, 6], [46, 0, -10], [51, 0, -20], [58, 0, -27], [58, 0, -44],
  ...broken([57, -47], [24, -51], { ...DY, seed: 5 }), ...broken([23, -44], [5.5, -44.5], { ...DY, seed: 9, deep: .8 }), ...broken([5, -57.5], [-5, -57.5], { ...DY, seed: 2, deep: .5 }), ...broken([-9, -52], [-56, -50], { ...DY, seed: 11 }), ...broken([-58, -44], [-80, -40], { ...DY, seed: 14 }));
export const HEAD: Curve = C.plot(...broken([-60, -80], [-10, -78], { ...HY, seed: 21 }), ...broken([-6, -66.5], [6, -66.5], { ...HY, seed: 22, deep: .5 }), ...broken([10, -77], [48, -78], { ...HY, seed: 23 }), ...broken([50, -81], [51, -108], { ...HY, seed: 24 }), ...broken([46, -114], [22, -120], { ...HY, seed: 25 }), ...broken([19, -122], [-19, -122], { ...HY, seed: 28, deep: 1 }), ...broken([-24, -119], [-48, -113], { ...HY, seed: 26 }), ...broken([-54, -107], [-62, -85], { ...HY, seed: 27 }));
export const oval = (x: number, z: number, a: number, b: number, y: (x: number, z: number) => number, n = 16, seed = 1): Curve => { const roll = rolls(seed * 13 + 5); return { closed: true, points: Array.from({ length: n }, (_, i) => { const q = i / n * Math.PI * 2, r = .86 + roll() * .28, px = x + Math.cos(q) * a * r, pz = z + Math.sin(q) * b * r; return [px, y(px, pz), pz] as Point; }) }; };
export const square = (x0: number, z0: number, x1: number, z1: number, y: (x: number, z: number) => number): Curve => ({ closed: true, points: ([[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as const).map(([x, z]) => [x, y(x, z), z] as Point) });
/** Holes in the deck; TRAPS are filled with loose boards that give way. */
export const HOLES = [oval(25, -36, 3.4, 3.2, deckY, 13, 2), oval(-20, -40, 4.6, 3, deckY, 14, 3), oval(-68, -31, 4.2, 3, deckY, 13, 4), oval(41.6, 3.4, 2.8, 2.4, deckY, 12, 6)], TRAPS = [square(34.4, -11.5, 44.4, -3, deckY)];
/** What lies open under the ballroom, the bowl and the way out of it: no pile stands there. */
export const PIT = square(-14.4, -106.4, 15, -78.4, head);
export const groundAt = (x: number, z: number): number => z > WALL ? 0 : C.inside(DECK, x, z) ? (FIELD(x, z) < 0 ? bed(x, z) : deckY(x, z)) : C.inside(HEAD, x, z) ? head(x, z) : z > -14 && Math.abs(x) < 118 ? beach(x, z) : SEA - 1.6;

// ---- THE LONG LINES ----------------------------------------------------------------------------------------------------------------
/** THE FIRST HILL: 24 metres down at 40 degrees, straight on into the kraken's head. */
export const HILL = (() => { const s = section(CREST, 0, 7, 40), brink = SOUTH - 4.5 + s.run; return { brink, line: { closed: false, points: Array.from({ length: 25 }, (_, i) => { const q = s.at(s.length * (1 - i / 24)); return [0, q.y + .02, brink - (s.run - q.x)] as Point; }) } as Curve }; })();
/** THE SERPENT: the old coaster, out along the west side over the sea in three humps, and down on the head. */
export const SERPENT = space([[-7.5, 24, 91.5], [-18, 22.4, 90], [-34, 13.4, 83], [-52, 5.8, 72.5], [-65.5, 9, 62.5], [-73.5, 10.5, 54], [-80, 10.5, 44], [-88.4, 8.4, 28], [-92.2, 5.6, 10], [-92.4, 8, -7], [-92, 9.8, -22], [-89.5, 7, -38], [-84, 3.4, -54], [-75, 5.6, -69], [-66, 6.6, -78], [-56.5, 3.2, -83.6], [-46.5, -1.6, -86], [-37, -2.95, -86.2]], 2);
/** THE DOOR TO THE FINALS: along the crown of the first hump, 10.5 up, the right side of the track is open, and the finals' platform begins at its very edge. [from, to] in metres along the track. */
export const DOOR = [C.reach(SERPENT, -74.4, 53).s, C.reach(SERPENT, -80.6, 43).s] as const, FINALS_TOP = 10.5, TRACK = 6;
export const DOORSILL: Curve = C.lift(C.offset(C.part(SERPENT, DOOR[0], DOOR[1]), TRACK / 2, 'right'), FINALS_TOP);
/** ... and its way home: from the head up along the east side, past the castle's walls, to the start. */
export const HOME = space([[37, -2.95, -86.2], [50, -1.4, -85.6], [68, 1.6, -78.6], [84, 4.6, -62], [91, 7, -42], [92.6, 9.2, -22], [92.6, 11.3, 0], [91.5, 13.5, 22], [87, 16, 44], [76, 18.6, 62], [60, 20.9, 75], [40, 22.7, 84], [22, 23.8, 90], [7.5, 24, 92]], 2);
/** WHERE THE CASTLE MEETS THE WAY HOME, on its inner side: the ply ramp from the red door runs into it, and the walk on the walls meets it. Both files that build there cut their edges by these. */
export const HOME_DOORS = { ramp: [[89.8, -46.6], [91.9, -35.8]], walls: [[92.7, -7], [92.6, 2.6]] } as const;
export const LIFT: Curve = C.straight([-93, .05, 97.4], [-7.4, CREST, 97.4], 3);
/** THE WHEEL THAT STILL TURNS, the one ride the kraken let go of: on the promenade behind the start, in a plane that runs east and west. Eight tubs hang on it, their floors `hang` under the rim; they come by just
 * over the promenade and, half a round later, level with the crest. One rolls into them from the north and out of them to the north: the shortest way back up. */
export const BIGWHEEL = { hub: [19, 15.75, 109.6] as Point, r: 11.85, hang: 3.4, tubs: 8, every: 28, tub: [4.2, 4.4] as XZ } as const;
/** THE WIRE: the Skyway's cable, one grind from the start to the ship. */
export const POSTS: readonly Point[] = [[8.7, 25, 88.2], [17, 22.5, -13], [30, 15.4, -97], [43.4, 8.6, -140]];
export const WIRE: Curve = { closed: false, points: POSTS.slice(1).flatMap((b, i) => { const a = POSTS[i], n = 14, sag = [4.2, 2.6, 2.2][i]; return Array.from({ length: n + (i === 2 ? 1 : 0) }, (_, k) => { const t = k / n; return [C.lerp(a[0], b[0], t), C.lerp(a[1], b[1], t) - 4 * sag * t * (1 - t), C.lerp(a[2], b[2], t)] as Point; }); }) };

/** THE ROAD BELOW: ply on the sand from the Well between the piles to the landing stage; and the banana train that fell through the deck beside it. */
export const ROAD = C.spline([[69, 47], [56, 44.6], [45.5, 37], [38.4, 25], [33, 12], [27.6, 2], [24.6, -8]], { step: 1.6 }), TRAIN = C.spline([[53.4, 35.6], [49.4, 28.2], [46.4, 19.4], [43.4, 10.4], [41.4, 2.6]], { step: 1.2 });

// ---- where it burnt, as the picture is told it (toonSurface.ts): rounds on the map, one every 24 metres, as badly burnt as `burn` says there ---------------------
export const BURNS: Burn[] = Array.from({ length: 9 * 8 }, (_, i): Burn => { const x = -96 + (i % 9) * 24, z = 12 - Math.floor(i / 9) * 24; return [x, z, 27, Math.round(C.clamp(burn(x, z), 0, 1.15) * 100) / 100]; }).filter(b => b[3] > .02).concat([[-35, 43, 9, .5]] as Burn[]); // (and a spark that flew as far as the carousel's roof)

// ---- the coast on both sides of the park, and the town behind it (town.ts) ---------------------------------------------------------------------
/** The sea wall runs along z = `wall`, its top level with the promenade and the deck; the sand goes from its foot down to the water, which it meets at about z = `tide`. */
export const SHORE = { wall: WALL, tide: -8 } as const;
export const sand = beach;
/** The town begins here: what lies north of it, between |x| = `side`, is the park's own (promenade, start, pier, beach). */
export const TOWN = { front: 116, side: 118 } as const;

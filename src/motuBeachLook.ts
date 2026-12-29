import type { ToonLook } from './toonPaint';
import type { CloudCard } from './shopifyParkSky';
import type { ClumpShape, PalmShape, SkyColours, TreeShape } from './toonScenery';

// MOTU BEACH'S OWN MATERIALS, CLOTH, SKY AND SEA, for its park in the toon look (toonPark.ts).
//
// It is a town's waterfront, so its materials are a town's, and each has one use, which is how the ground is read at speed: warm
// limestone where people stand and walk, smooth white concrete where it curves up and is ridden, sea-glass green where the water
// of the baths lay, granite for the one great way, timber for decks. Every one is a single colour. What is drawn on them is how
// they were made: the joints of paving, the courses of cut stone, the boards of a deck. Other colour is kept for the one line of
// blue tiles under each coping and for what the contest brings for a week. A part of the level is painted by one of these names.

/** Cloth that moves in the wind: a flat four-cornered part in one of these paints becomes a flag (or a sail, where it lies). */
export interface ToonClothPaint { colour: string }
export interface ToonParkLook {
  paints: Readonly<Record<string, ToonLook>>;
  /** What the paints are made of, in the game's own words, for the dust they throw and their sound. What is not named is concrete. */
  made: Readonly<Record<string, string>>;
  cloths: Readonly<Record<string, ToonClothPaint>>;
  sky: SkyColours;
  sea: { shallow: string; deep: string; foam: string; depths: readonly [number, number] };
  /** What a colour is multiplied by where the sun does not reach, and where it does. (A clear afternoon, unless it says.) */
  light?: { shade?: string; sun?: string };
  palm: PalmShape;
  /** The town's wide shade tree (the level's `jungletree`) and its seafront pine (`pine`). */
  tree: TreeShape; pine: TreeShape;
  /** A small round street tree (`tree`). */
  round: TreeShape;
  /** What stands for the level's small plants (`decor` by its kind). */
  plants: Readonly<Record<string, ClumpShape>>;
}

const paints: Record<string, ToonLook> = {
  // (the plants' first: a plant can only name a look among the first 256)
  trunk: { colour: '#8a6a4c', slab: [10, .55], line: .1 }, bark: { colour: '#8a6a4c' }, frond: { colour: '#5a9a4e' }, 'frond-dark': { colour: '#437f4a' }, 'frond-pale': { colour: '#86ad58' },
  petal: { colour: '#d8568a' }, 'petal-pale': { colour: '#f3ead8' },
  // ---- paving: large slabs with fine joints
  plaza: { colour: '#ece0cd', slab: [3.2, 3.2], dark: .2 }, terrace: { colour: '#e8dac4', slab: [2.4, 2.4], dark: .2 }, promenade: { colour: '#f3ead8', slab: [1.6, 3.2], dark: .18 },
  granite: { colour: '#b5b4b0', slab: [1.6, 1.6], dark: .2, tint: .05 }, 'granite-dark': { colour: '#8e9090', slab: [1.6, 1.6], dark: .2, tint: .05 },
  tread: { colour: '#f1e8d7' }, riser: { colour: '#d9ccb6' }, 'tread-dark': { colour: '#a9a5a0' }, 'riser-dark': { colour: '#87837f' },
  // ---- concrete as it was poured: banks, bowls and channels
  concrete: { colour: '#e7e4dd' }, poured: { colour: '#e7e4dd', slab: [4.8, 60], line: .035, dark: .3, uv: true }, 'concrete-mid': { colour: '#d2cec6' }, 'concrete-dark': { colour: '#b1aca4', slab: [3, 1.5], dark: .16 }, clay: { colour: '#e0cdb8' }, 'clay-pale': { colour: '#e9dccb' }, sandstone: { colour: '#e9dcc0' }, 'sandstone-pale': { colour: '#efe5cf' },
  // ---- the baths: white plaster, green floors, and the one line of tiles under their copings; the turtle that lies in them; their sea wall
  pool: { colour: '#dfe6e1' }, 'pool-wall': { colour: '#dfe6e1', slab: [4.8, 60], line: .035, dark: .3, uv: true }, 'bath-stone': { colour: '#e8decb', slab: [1.8, .8], line: .035, dark: .2, tint: .04, uv: true }, 'pool-floor': { colour: '#a5d6d0' }, 'pool-deep': { colour: '#7fbcbd' }, tile: { colour: '#3d7f96' },
  turtle: { colour: '#d3d8c4' }, shell: { colour: '#86ad9b' },
  // ---- walls and trims
  stone: { colour: '#cfc1ab', slab: [1.8, .8], line: .035, dark: .26, tint: .06 }, 'stone-pale': { colour: '#e8decb', slab: [1.8, .8], line: .035, dark: .2, tint: .04 }, trim: { colour: '#f4eee2', slab: [2.4, 1.2], dark: .12 },
  white: { colour: '#f4f1ea', grain: false }, cream: { colour: '#efe9dc', grain: false }, teal: { colour: '#5fa9a5', grain: false }, navy: { colour: '#36566b', grain: false }, coral: { colour: '#dd8a6e', grain: false }, yellow: { colour: '#e3bd6c', grain: false }, mint: { colour: '#c5ddd0', grain: false }, dark: { colour: '#45484d', grain: false },
  plaster: { colour: '#f1ece1' }, 'plaster-sand': { colour: '#e6d3b3' }, 'plaster-rose': { colour: '#e2b8a2' }, 'plaster-sage': { colour: '#bccab0' }, 'plaster-sea': { colour: '#b5cfd0' }, glass: { colour: '#54798a', grain: false }, 'glass-dark': { colour: '#3d5866', grain: false }, 'glass-pale': { colour: '#9dbcc0', grain: false }, shutter: { colour: '#6f9c97' }, 'shutter-navy': { colour: '#46657a' },
  roof: { colour: '#7f9694', slab: [.45, 9], line: .05, dark: .22 }, 'roof-pale': { colour: '#dedbd1', slab: [.45, 9], line: .05, dark: .14 }, 'roof-clay': { colour: '#c4836a' }, 'roof-clay-dark': { colour: '#a96b57' },
  // ---- streets and the harbour: asphalt, kerbs, lawns; hulls and car bodies (smooth, without grain)
  road: { colour: '#9a9c9e' }, kerb: { colour: '#d8d2c6', slab: [1.6, 9], dark: .14 }, lawn: { colour: '#8fb463' }, hedge: { colour: '#5d9450' }, soil: { colour: '#8f7a64' },
  hull: { colour: '#f6f4ee', grain: false }, 'hull-navy': { colour: '#34536a', grain: false }, 'hull-sea': { colour: '#7fb4b3', grain: false }, 'hull-coral': { colour: '#d98468', grain: false }, 'hull-sand': { colour: '#e2cfa6', grain: false }, rubber: { colour: '#4b4d50', grain: false },
  // ---- timber
  deck: { wood: 'planks', colour: '#c8a27d' }, 'deck-pale': { wood: 'planks', colour: '#dccbb0' }, 'deck-grey': { wood: 'planks', colour: '#b8afa6' }, 'pier-deck': { wood: 'planks', colour: '#c8a27d', uv: true }, 'pier-pale': { wood: 'planks', colour: '#dccbb0', uv: true }, ply: { wood: 'plywood', uv: true },
  timber: { colour: '#a67a54' }, 'timber-pale': { colour: '#c8a877' }, driftwood: { colour: '#c9bfae' },
  // ---- stiff canvas: awnings and parasols (what moves in the wind is a cloth)
  'canvas-coral': { colour: '#e58f74', grain: false }, 'canvas-teal': { colour: '#5fb0ab', grain: false }, 'canvas-navy': { colour: '#36607a', grain: false }, canvas: { colour: '#efe9dc', grain: false },
  // ---- metal and light
  water: { flat: '#4fbecb', water: true },
  coping: { metal: '#b9bdbb' }, steel: { steel: '#8fb0ad', uv: true }, rail: { flat: '#e3bd6c' }, 'rail-coral': { flat: '#ed7857' }, 'rail-teal': { flat: '#25b8b2' }, 'rail-navy': { flat: '#2b4a5e' }, 'rail-white': { flat: '#f4f1ea' }, 'letter-white': { flat: '#f4f1ea', glow: '#ffffff', power: .25 }, lamp: { flat: '#ffe6ac', glow: '#ffd27a', power: 1.3 },
  // ---- ground that nobody laid
  sand: { colour: '#eccd94' }, 'wet-sand': { colour: '#cfa974' }, grass: { colour: '#8ab060' }, leaf: { colour: '#5a9d4b' }, 'leaf-dark': { colour: '#3f7f48' }, pine: { colour: '#4c8763' }, 'pine-dark': { colour: '#3c7156' },
  hill: { colour: '#7da35c', facets: true }, 'hill-pale': { colour: '#93b26a', facets: true }, cliff: { colour: '#8d877c', facets: true }, rock: { colour: '#a29b90', facets: true }, 'rock-dark': { colour: '#7d776e', facets: true },
  'far-blue': { colour: '#6fa9c6', grain: false }, 'far-haze': { colour: '#92c3d4', grain: false },
};

const MADE = {
  stone: 'plaza terrace promenade granite granite-dark tread riser tread-dark riser-dark sandstone sandstone-pale stone stone-pale trim kerb cliff rock rock-dark',
  wood: 'deck deck-pale deck-grey pier-deck pier-pale ply timber timber-pale driftwood', metal: 'steel coping', asphalt: 'road',
  sand: 'sand wet-sand', grass: 'lawn hedge grass leaf leaf-dark hill hill-pale', dirt: 'soil',
} as const;

const cloths: Record<string, ToonClothPaint> = {
  'flag-white': { colour: '#f7f3ea' }, 'flag-coral': { colour: '#ed7857' }, 'flag-teal': { colour: '#25b8b2' }, 'flag-navy': { colour: '#2b4a5e' }, 'flag-yellow': { colour: '#efbc52' },
};

/** Trade-wind clouds, flat on the horizon and heaped above it, the sun (azimuth -52, 46 degrees up) left free. */
const CLOUDS: readonly CloudCard[] = [
  [171, 13, 300, 1, false], [-176, 4, 230, 5, true], [154, 5, 240, 3, true], [143, 21, 190, 2, false], [-158, 18, 240, 4, true], [-146, 6, 280, 0, false], // north, over the sea wall
  [127, 9, 310, 4, false], [112, 4, 220, 5, false], [97, 17, 250, 1, true], [79, 6, 270, 3, false], [61, 12, 220, 0, true], // east
  [44, 4, 260, 2, true], [27, 17, 280, 4, false], [9, 7, 230, 5, true], [-9, 12, 200, 3, false], [-45, 8, 290, 1, false], // south, behind the hill
  [-66, 22, 210, 2, true], [-81, 5, 250, 5, false], [-103, 12, 320, 0, true], [-123, 5, 240, 3, false], [-131, 23, 180, 4, false], // west
];
export const MOTU_BEACH_LOOK: ToonParkLook = {
  paints, made: Object.fromEntries(Object.entries(MADE).flatMap(([what, names]) => names.split(' ').map(name => [name, what]))), cloths,
  sky: { horizon: '#c3e8e2', zenith: '#3aa5cd', sun: '#fff3d2', ring: CLOUDS },
  sea: { shallow: '#52d3cd', deep: '#1b86bd', foam: '#f2fdfb', depths: [2, 70] },
  palm: { trunk: 'trunk', leaves: ['frond', 'frond-dark', 'frond-pale'] },
  tree: { trunk: 'bark', leaves: ['leaf', 'leaf-dark', 'frond', 'leaf-dark', 'leaf'] },
  pine: { trunk: 'bark', leaves: ['pine', 'pine-dark'] },
  round: { trunk: 'bark', leaves: ['leaf', 'leaf-dark'] },
  plants: {
    fern: { leaves: 13, length: .95, width: .26, rise: .7, bow: .5, seed: 5, paints: ['frond', 'frond-dark', 'frond-pale'] },
    broadleaf: { leaves: 9, length: 1.5, width: .5, rise: .95, bow: .5, seed: 8, paints: ['frond-dark', 'frond', 'frond-pale'] },
    flowers: { leaves: 12, length: .5, width: .2, rise: .85, bow: .35, seed: 12, paints: ['frond', 'petal', 'frond-dark', 'petal-pale'] },
  },
};

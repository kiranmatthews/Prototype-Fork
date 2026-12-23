import type { ToonLook } from './toonPaint';
import type { CloudCard } from './shopifyParkSky';
import type { ClumpShape, PalmShape, SkyColours, ToonPicture } from './toonScenery';
import type { ToonPattern } from './toonPatterns';
import { MOTU_BEACH_PICTURES } from './motuBeachPictures';

// MOTU BEACH'S OWN PAINTS, CLOTH, PICTURES, SKY AND SEA, for its park in the toon look (toonPark.ts).
//
// Its colours are the festival's: cream, teal, navy, coral, yellow and mint, over sand, lava stone and timber. Its
// patterns are ours (toonPatterns.ts). A part of the level is painted by one of these names.

/** Cloth that moves in the wind: a flat four-cornered part in one of these paints becomes a flag (or a sail, where it lies). */
export interface ToonClothPaint { pattern: ToonPattern | 'plain'; figure: string; ground: string; /** Metres across a cell. */ cell?: number }
export interface ToonParkLook {
  paints: Readonly<Record<string, ToonLook>>;
  cloths: Readonly<Record<string, ToonClothPaint>>;
  /** Painted on the ground, a wall or a board: a flat part in one of these is laid on what is under it. */
  pictures: Readonly<Record<string, ToonPicture>>;
  sky: SkyColours;
  sea: { shallow: string; deep: string; foam: string; depths: readonly [number, number] };
  palm: PalmShape;
  /** What stands for the level's small plants (`decor` by its kind). */
  plants: Readonly<Record<string, ClumpShape>>;
}

const CREAM = '#f2e4c9', TEAL = '#25b8b2', NAVY = '#1d4f66', CORAL = '#ed7857', YELLOW = '#efbc52', MINT = '#bce4cf', LAVA = '#e2512c', EMBER = '#ef8b3a', STONE = '#6d6678', DARK = '#3d3947';

const paints: Record<string, ToonLook> = {
  // (the plants' first: a plant can only name a look among the first 256)
  trunk: { colour: '#7a5136', slab: [10, .55], line: .1, stains: false }, frond: { colour: '#4f9a4a', stains: false },
  'frond-dark': { colour: '#3c8449', stains: false, dotShade: .86 }, 'frond-pale': { colour: '#86b84f', stains: false }, petal: { colour: '#ea6a55', stains: false }, 'petal-gold': { colour: '#f0bf55', stains: false },
  // ---- ground
  plaza: { colour: '#e6d3b1', slab: [3.2, 3.2] }, terrace: { colour: '#dcc09a', slab: [2.4, 2.4] }, promenade: { colour: '#efdcbd', slab: [1.6, 3.2] },
  basalt: { colour: '#7b7486', slab: [1.6, 1.6], dark: .34, tint: .06 }, 'basalt-dark': { colour: '#544e5f', slab: [1.6, 1.6], dark: .3, tint: .06 },
  sand: { colour: '#e9cc95', stains: false }, 'wet-sand': { colour: '#cfa973', stains: false }, grass: { colour: '#86b35a', stains: false, dotShade: .9, dots: .16 },
  deck: { wood: 'planks', colour: '#cda57e' }, 'deck-pale': { wood: 'planks', colour: '#e4d3b8' }, 'deck-grey': { wood: 'planks', colour: '#b8afa6' }, 'pier-deck': { wood: 'planks', colour: '#cda57e', uv: true }, 'pier-pale': { wood: 'planks', colour: '#e4d3b8', uv: true }, ply: { wood: 'plywood', uv: true },
  // ---- what a bowl, a bank or a wave is painted in
  lagoon: { colour: '#dac0a8', pattern: { kind: 'swell', a: '#2fb0ab', b: '#8ed9cd', c: CREAM, cell: 1.5 }, uv: true }, 'lagoon-floor': { colour: '#8fd6c8', uv: true }, 'lagoon-deep': { colour: '#2f9fa6' },
  reef: { colour: '#dac0a8', pattern: { kind: 'lozenge', a: '#e8795b', b: '#f3b295', c: CREAM, cell: .9 }, uv: true }, 'reef-floor': { colour: '#f0b295' },
  honu: { colour: '#dac0a8', pattern: { kind: 'shell', a: '#5aa565', b: '#2f6650', c: '#b6d884', cell: 1.7 } }, 'honu-skin': { colour: '#a3c76b' }, 'honu-spot': { colour: '#7fae55' },
  scute: { colour: '#5fae68' }, 'scute-line': { colour: '#c3dd8c' }, 'scute-a': { colour: '#2f7250' }, 'scute-b': { colour: '#34795a' }, 'scute-c': { colour: '#2c6a55' }, 'scute-d': { colour: '#377a4d' }, 'scute-rim': { colour: '#3b8558' }, 'scute-edge': { colour: '#86bd62' },
  lava: { colour: '#dac0a8', pattern: { kind: 'mosaic', a: LAVA, b: EMBER, c: '#f5bd4c', cell: .8 }, uv: true }, ember: { colour: '#e98a45' }, 'lava-stone': { colour: '#5d5667', dotShade: .88, dots: .14 },
  wave: { colour: '#dac0a8', pattern: { kind: 'surf', a: '#2382b4', b: '#48b7d3', c: CREAM, cell: 1.6, flow: .24 }, uv: true }, 'wave-deep': { colour: '#246f98' }, foam: { colour: '#dac0a8', pattern: { kind: 'shell', a: '#f4f4ee', b: '#dbe9ea', c: '#f0f4f1', cell: 1.6 }, uv: true }, 'wave-back': { colour: '#dac0a8', pattern: { kind: 'surf', a: '#2f86b3', b: '#3d97bf', c: '#a9dbe0', cell: 3.2, flow: .3 }, uv: true },
  // (what falls: water down the terraces' walls, lava down the cliffs)
  falls: { colour: '#dac0a8', pattern: { kind: 'surf', a: '#7fd3ca', b: '#b2e8df', c: '#ffffff', cell: 1.1, flow: -1.1 }, uv: true, stains: false }, 'lava-fall': { colour: '#dac0a8', pattern: { kind: 'surf', a: '#ff9a2e', b: '#ff5f1c', c: '#ffe08a', cell: 1.3, flow: -.55, glow: .75 }, uv: true, stains: false },
  sun: { colour: '#dac0a8', pattern: { kind: 'rays', a: YELLOW, b: '#f3d79a', c: CORAL, cell: 1.6 }, uv: true }, 'sun-floor': { colour: '#f0c566' },
  flower: { colour: '#dac0a8', pattern: { kind: 'flowers', a: CORAL, b: '#f6dcc0', c: YELLOW, cell: 1.3 }, uv: true }, mat: { colour: '#dac0a8', pattern: { kind: 'weave', a: '#dcaa60', b: '#c58f4b', c: '#7a5136', cell: .8 }, uv: true },
  teeth: { colour: '#dac0a8', pattern: { kind: 'teeth', a: NAVY, b: CREAM, cell: 1 }, uv: true }, arrows: { colour: '#dac0a8', pattern: { kind: 'arrows', a: YELLOW, b: NAVY, cell: 1.2 }, uv: true },
  // ---- the bands under the copings: a row of shark's teeth, .6 m of wall
  band: { colour: '#dac0a8', pattern: { kind: 'teeth', a: NAVY, b: CREAM, cell: .375 }, uv: true, stains: false }, 'band-coral': { colour: '#dac0a8', pattern: { kind: 'teeth', a: CORAL, b: CREAM, cell: .375 }, uv: true, stains: false },
  'band-lava': { colour: '#dac0a8', pattern: { kind: 'teeth', a: DARK, b: YELLOW, cell: .375 }, uv: true, stains: false },
  // ---- walls and trims
  stone: { colour: '#dac0a8', pattern: { kind: 'masonry', a: STONE, b: DARK, cell: .55 } }, 'stone-pale': { colour: '#dac0a8', pattern: { kind: 'masonry', a: '#dcc7a4', b: '#b59d79', cell: .5 } },
  trim: { colour: CREAM, slab: [2.4, 1.2], dark: .2 }, white: { colour: '#f7eedd', stains: false }, cream: { colour: CREAM }, teal: { colour: '#3fb3a9' }, navy: { colour: '#2f5a73' }, coral: { colour: '#e57f61' }, yellow: { colour: '#eab955' }, mint: { colour: MINT }, dark: { colour: DARK },
  'judge-moss': { colour: '#71a891' }, 'judge-sol': { colour: '#e8b55b' }, 'judge-voss': { colour: '#bc5d48' }, driftwood: { colour: '#c9bfae', stains: false }, husk: { colour: '#7d5233', stains: false },
  tread: { colour: '#e8d6b4' }, riser: { colour: '#c9b48f' }, 'tread-dark': { colour: '#8a8394' }, 'riser-dark': { colour: '#5f5969' },
  carved: { colour: '#dac0a8', pattern: { kind: 'lozenge', a: '#8a5a38', b: '#6b4329', c: '#c58f4b', cell: .6 }, uv: true }, bamboo: { colour: '#d8b565', slab: [10, .62], line: .07, dark: .35, stains: false }, timber: { colour: '#9a6a45', stains: false }, thatch: { colour: '#c9a35c', slab: [.3, 1.2], line: .05, dark: .3, stains: false },
  // ---- awnings and parasols (stiff: what moves in the wind is a cloth)
  'awning-coral': { colour: '#dac0a8', pattern: { kind: 'stripes', a: CORAL, b: CREAM, cell: .8 }, uv: true, stains: false }, 'awning-teal': { colour: '#dac0a8', pattern: { kind: 'stripes', a: TEAL, b: CREAM, cell: .8 }, uv: true, stains: false },
  'awning-navy': { colour: '#dac0a8', pattern: { kind: 'stripes', a: NAVY, b: CREAM, cell: .8 }, uv: true, stains: false }, 'awning-yellow': { colour: '#dac0a8', pattern: { kind: 'stripes', a: YELLOW, b: CREAM, cell: .8 }, uv: true, stains: false },
  // ---- metal, light and leaf
  coping: { metal: '#b9bdbb' }, steel: { steel: '#8fb0ad', uv: true }, rail: { flat: YELLOW }, 'rail-coral': { flat: CORAL }, 'rail-teal': { flat: TEAL }, 'rail-navy': { flat: NAVY }, 'rail-white': { flat: '#f7eedd' },
  'lava-glow': { flat: '#ff7a26', glow: '#ff5a16', power: 1.6 }, lamp: { flat: '#ffe6ac', glow: '#ffd27a', power: 1.3 }, flame: { flat: '#ffb03a', glow: '#ff8a1e', power: 2.2 },
  leaf: { colour: '#5a9d4b', stains: false, dotShade: .84, dots: .2 }, 'leaf-dark': { colour: '#3f7f48', stains: false, dotShade: .84, dots: .2 }, 'far-blue': { colour: '#6fa9c6', stains: false, grain: false }, 'far-haze': { colour: '#92c3d4', stains: false, grain: false }, 'lava-hot': { flat: '#ffd873', glow: '#ffb52e', power: 1.1 }, cinder: { colour: '#6a5a66', facets: true, stains: false }, 'cinder-red': { colour: '#a4584d', facets: true, stains: false }, 'cinder-dark': { colour: '#463c49', facets: true, stains: false }, smoke: { colour: '#e6e2dd', stains: false, grain: false }, rock: { colour: '#8b8494', facets: true, dotShade: .9, dots: .2 }, 'rock-dark': { facets: true, colour: '#5b5566', dotShade: .88, dots: .2 },
};

const cloths: Record<string, ToonClothPaint> = {
  'flag-swell': { pattern: 'swell', figure: TEAL, ground: CREAM }, 'flag-rays': { pattern: 'rays', figure: YELLOW, ground: NAVY, cell: 1.2 }, 'flag-teeth': { pattern: 'teeth', figure: CORAL, ground: CREAM, cell: .8 },
  'flag-surf': { pattern: 'surf', figure: NAVY, ground: MINT }, 'flag-shell': { pattern: 'shell', figure: TEAL, ground: NAVY }, 'flag-lozenge': { pattern: 'lozenge', figure: CORAL, ground: YELLOW }, 'flag-flowers': { pattern: 'flowers', figure: CREAM, ground: CORAL, cell: 1.1 },
  'net-cream': { pattern: 'plain', figure: CREAM, ground: CREAM }, 'pennant-coral': { pattern: 'plain', figure: CORAL, ground: CORAL }, 'pennant-teal': { pattern: 'plain', figure: TEAL, ground: TEAL }, 'pennant-yellow': { pattern: 'plain', figure: YELLOW, ground: YELLOW },
};

/** Trade-wind clouds, flat on the horizon and heaped above it, the sun (azimuth -26, 24 degrees up) left free. */
const CLOUDS: readonly CloudCard[] = [
  [171, 13, 300, 1, false], [-176, 4, 230, 5, true], [154, 5, 240, 3, true], [143, 21, 190, 2, false], [-158, 18, 240, 4, true], [-146, 6, 280, 0, false], // north, over the great wave
  [127, 9, 310, 4, false], [112, 4, 220, 5, false], [97, 17, 250, 1, true], [79, 6, 270, 3, false], [61, 12, 220, 0, true], // east
  [44, 4, 260, 2, true], [27, 17, 280, 4, false], [9, 7, 230, 5, true], [-9, 12, 200, 3, false], [-45, 8, 290, 1, false], // south, behind the mountain
  [-66, 22, 210, 2, true], [-81, 5, 250, 5, false], [-103, 12, 320, 0, true], [-123, 5, 240, 3, false], [-131, 23, 180, 4, false], // west
];
export const MOTU_BEACH_LOOK: ToonParkLook = {
  paints, cloths, pictures: MOTU_BEACH_PICTURES,
  sky: { horizon: '#c3e8e2', zenith: '#3aa5cd', sun: '#fff3d2', ring: CLOUDS },
  sea: { shallow: '#52d3cd', deep: '#1b86bd', foam: '#f2fdfb', depths: [2, 70] },
  palm: { trunk: 'trunk', leaves: ['frond', 'frond-dark', 'frond-pale'] },
  plants: {
    fern: { leaves: 13, length: .95, width: .26, rise: .7, bow: .5, seed: 5, paints: ['frond', 'frond-dark', 'frond-pale'] },
    broadleaf: { leaves: 9, length: 1.5, width: .5, rise: .95, bow: .5, seed: 8, paints: ['frond-dark', 'frond', 'frond-pale'] },
    flowers: { leaves: 12, length: .5, width: .2, rise: .85, bow: .35, seed: 12, paints: ['frond', 'petal', 'frond-dark', 'petal-gold'] },
  },
};

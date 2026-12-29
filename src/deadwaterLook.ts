import type { ToonLook } from './toonPaint';
import type { CloudCard } from './shopifyParkSky';
import type { ToonClothPaint, ToonParkLook } from './motuBeachLook';

// DEADWATER'S OWN MATERIALS, CLOTH, SKY AND SEA, for its park in the toon look (toonPark.ts).
//
// It is a pleasure pier of 1958 that was shut, burnt from the sea end, and has been left to the weather for years since. Nothing there burns or glows but
// the skaters' bulbs and the dead. Whatever stands there is one of three things, and its paint says which:
//   what the park built     sea-green and white, once; now flaked to the grey boards under it, grimy, with rust run down from every bolt. The
//                           Castle of Fear alone is purple, and blue inside, and has a door of every colour; the kraken alone is raspberry and rose
//   what the fire took      nothing here is painted burnt: the level says where it burnt, and whatever stands there is (toonSurface.ts). `char` is
//                           for what is nothing but charcoal any more
//   what the skaters built  fresh plywood and new timber. It is the only clean thing there, so it is read from afar: that way
// Brass yellow is what one grinds on. Loose boards are pale, and lie crooked, one by one. Ghost green is what the dead have their hands on.

const SEA_GREEN = '#92c0ba', CREAM = '#e9e0cd', BARE = '#a0958a', PLASTER = '#b5ad9f', IRON = '#5b504e';
const boards = (colour: string, worn: ToonLook['worn'] = {}, uv = false): ToonLook => ({ wood: 'planks', colour, pure: true, worn: { grime: .34, ...worn }, ...(uv ? { uv: true as const } : {}) });
/** A wall of boards laid one over the other: lines every .5 m of its height. */
const clad = (colour: string, worn: ToonLook['worn'] = {}): ToonLook => ({ colour, slab: [60, .32], line: .03, dark: .3, tint: .05, worn: { under: BARE, flaked: .34, grime: .3, ...worn } });
const plain = (colour: string, worn?: ToonLook['worn']): ToonLook => ({ colour, ...(worn ? { worn } : {}) });
const smooth = (colour: string, worn?: ToonLook['worn']): ToonLook => ({ colour, grain: false, ...(worn ? { worn } : {}) });
/** Newer than the fire. */
const since = (look: ToonLook): ToonLook => ({ ...look, fresh: true });

const paints: Record<string, ToonLook> = {
  // (the plants' first: a plant can only name a look among the first 256)
  trunk: { colour: '#8a7460', slab: [10, .55], line: .1 }, bark: plain('#6e5a4b'), frond: plain('#9c8c50'), 'frond-dark': plain('#7a6f45'), 'frond-pale': plain('#bba765'), weed: since(plain('#7f8a4c')), 'weed-dark': since(plain('#5d6b42')), 'weed-pale': since(plain('#a9a962')), kelp: since(plain('#5c6e3f')),
  // ---- the pier's deck: sound boards are one flat floor of planks
  deck: boards('#9c8a7a'), 'deck-uv': boards('#9c8a7a', {}, true), 'deck-pale': boards('#b5a591'), 'deck-pale-uv': boards('#b5a591', {}, true), 'deck-grey': boards('#8f8780'), 'deck-grey-uv': boards('#8f8780', {}, true), 'deck-wet': boards('#6a615b', { grime: .5 }),
  /** Painted boards: the midway's stripes, a dance floor. */
  'deck-green': boards(SEA_GREEN, { under: BARE, flaked: .42 }), 'deck-cream': boards(CREAM, { under: BARE, flaked: .4 }), 'deck-red': boards('#b85a45', { under: BARE, flaked: .4 }), 'dance-dark': { colour: '#7a5742', slab: [1.4, 1.4], line: .02, worn: { grime: .4 } }, 'dance-pale': { colour: '#caa67c', slab: [1.4, 1.4], line: .02, worn: { grime: .4 } },
  // ---- boards that will not hold: each is a piece of its own, in one of these. (They were laid over the gaps since the fire: pale on black, they are seen from afar)
  squid: since(plain('#7fb5a6', { under: '#cdb99a', flaked: .2, grime: .2, patch: 2.2 })), // (Mrs Squid's new coat: the skaters painted her)
  loose: since(plain('#cdb99a', { grime: .15 })), 'loose-pale': since(plain('#ddccb0', { grime: .12 })), 'loose-dark': since(plain('#ab967b', { grime: .2 })), 'loose-green': since(plain('#86b6a4', { under: '#cdb99a', flaked: .5, patch: 1.2 })),
  // ---- timber
  timber: plain('#77685d', { grime: .3 }), 'timber-pale': plain('#a39482', { grime: .25 }), 'timber-dark': plain('#54483f'), 'timber-green': plain('#6f9f98', { under: '#77685d', flaked: .4, patch: 1.4 }), 'timber-white': plain('#e2d9c6', { under: '#8a7d71', flaked: .42, grime: .2, patch: 1.4 }), pile: plain('#675a50', { grime: .55 }), barnacle: since({ colour: '#8f9a87', facets: true }), char: plain('#2f282b'), 'char-pale': plain('#453b3d'), ash: plain('#8b8580'),
  // ---- the kraken: its pool's plaster, its bed, the tiles under its lip, its suckers; and its arms where they come up out of the deck. Faded raspberry and rose: nothing else in the park is,
  // so the beast is one thing from wherever one looks at it
  pool: plain('#e6c8ba', { grime: .3 }), 'pool-wall': { colour: '#e9cabd', slab: [4.8, 60], line: .035, dark: .3, uv: true, worn: { under: PLASTER, flaked: .16, grime: .34, rust: .12, patch: 3.4 } }, 'pool-floor': plain('#d9a79c', { under: '#e0c6b4', flaked: .2, grime: .3, patch: 3.6 }), 'pool-deep': plain('#bf8583', { under: '#d3aea2', flaked: .14, grime: .34, patch: 3.6 }), 'pool-pale': plain('#e3b8aa', { grime: .28, patch: 3.6 }), tile: { colour: '#74384f', slab: [.4, .4], line: .02, dark: .3, tint: .08, uv: true, worn: { under: PLASTER, flaked: .2, patch: 1.1 } }, sucker: plain('#f0dfc6', { grime: .25 }), 'sucker-ring': plain('#b0586a', { grime: .2 }),
  kraken: plain('#ad5265', { under: PLASTER, flaked: .24, grime: .3, patch: 2.8 }), 'kraken-pale': plain('#eed9bd', { under: PLASTER, flaked: .2, grime: .25, patch: 1.8 }), 'kraken-dark': plain('#833c55', { under: PLASTER, flaked: .2, grime: .3, patch: 2.8 }), lath: plain('#8c7a66'), mesh: smooth('#6a5b55'),
  // (the ninth arm is no plaster: steel plates over a ram, and the fire only took its gloss)
  ninth: since(plain('#b0506a', { under: '#7d4238', flaked: .3, grime: .34, rust: .5, patch: 2.2 })), 'ninth-pale': since(plain('#dcc6a8', { under: '#8a5545', flaked: .26, grime: .3, rust: .4, patch: 1.6 })),
  // ---- the dolphins' tank, and whatever else held clean water: the pier's own sea-green. (It was full when it burnt: what stood under water has not charred)
  basin: since(plain('#93bdb6', { under: '#bfc7b8', flaked: .2, grime: .3, patch: 3.6 })), 'basin-deep': since(plain('#659b99', { under: '#93b0a6', flaked: .14, grime: .34, patch: 3.6 })), 'basin-wall': since({ colour: '#cdd8c4', slab: [4.8, 60], line: .035, dark: .3, uv: true, worn: { under: PLASTER, flaked: .16, grime: .34, rust: .12, patch: 3.4 } }), 'basin-tile': since({ colour: '#2d6b70', slab: [.4, .4], line: .02, dark: .3, tint: .08, uv: true, worn: { under: PLASTER, flaked: .2, patch: 1.1 } }),
  // ---- what the park built, in its own two colours
  green: clad(SEA_GREEN), 'green-dark': clad('#4d8784'), cream: clad(CREAM, { flaked: .28 }), white: smooth('#e8dfcb', { under: PLASTER, flaked: .2, grime: .28, rust: .3 }), 'white-trim': smooth('#efe6d2', { under: BARE, flaked: .3, grime: .2, patch: 1.2 }), 'cream-trim': smooth('#e6d5b0', { under: BARE, flaked: .3, grime: .24, patch: 1.2 }), 'green-trim': smooth('#5f9f98', { under: BARE, flaked: .3, grime: .2, patch: 1.2 }), plaster: plain('#d9cdb3', { under: '#a99a83', flaked: .22, grime: .35, rust: .25 }), 'plaster-green': plain('#98c2ba', { under: '#c9bda3', flaked: .3, grime: .3, rust: .25 }),
  red: smooth('#b8675a', { under: '#d8c6a4', flaked: .28, grime: .25, patch: 1.8 }), mustard: smooth('#cfa35c', { under: '#d8c6a4', flaked: .26, grime: .25, patch: 1.8 }), plum: smooth('#775b78', { under: '#b9a89a', flaked: .24, grime: .25, patch: 1.8 }), navy: smooth('#34506a', { under: '#a3a69d', flaked: .22, grime: .25, patch: 1.8 }), sky: smooth('#7fa7b0', { under: '#d8c6a4', flaked: .26, grime: .25, patch: 1.8 }), rose: smooth('#c9958a', { under: '#e2d4b8', flaked: .28, grime: .25, patch: 1.8 }), dark: smooth('#3b3436'), night: smooth('#26222b'),
  // ---- the Castle of Fear: purple outside, blue inside, a door of every colour
  castle: { colour: '#6f5590', slab: [2.2, 1], line: .05, dark: .34, tint: .09, worn: { under: '#9c8a86', flaked: .2, grime: .32, patch: 3 } }, 'castle-dark': { colour: '#4d3d6b', slab: [2.2, 1], line: .05, dark: .3, tint: .09, worn: { under: '#85777c', flaked: .16, grime: .3, patch: 3 } }, 'castle-trim': plain('#9479b4', { under: '#a99a93', flaked: .2, grime: .25 }), 'castle-blue': { colour: '#3f6f9c', slab: [2.2, 1], line: .05, dark: .3, tint: .08, worn: { under: '#8b8a8f', flaked: .2, grime: .3, patch: 3 } }, 'castle-roof': { colour: '#3c4a63', slab: [.8, .55], line: .05, dark: .3, tint: .1, worn: { grime: .3 } }, bone: plain('#e9dfc6', { grime: .3 }), 'bone-dark': plain('#b9a98a', { grime: .3 }),
  'door-red': smooth('#b5423a'), 'door-orange': smooth('#d3772f'), 'door-yellow': smooth('#d9ab3c'), 'door-green': smooth('#4d9763'), 'door-teal': smooth('#3a8f95'), 'door-pink': smooth('#c96d8c'), 'door-white': smooth('#e4dac4'), slime: { flat: '#6fd06a', glow: '#3fae4a', power: .35 },
  // ---- what the skaters built: the only clean thing there
  ply: since({ wood: 'plywood', uv: true, colour: '#f0dcb6', pure: true }), 'ply-dark': since(plain('#cbb088')), new: since(plain('#dcc49c')), 'new-pale': since(plain('#ead8b4')), sheet: since(smooth('#efe7d6')), tarp: since(smooth('#4f86a8')), 'spray-red': since({ flat: '#c63c2c' }), 'spray-black': since({ flat: '#2a2628' }), 'spray-white': since({ flat: '#f2ead9' }), sofa: since(plain('#cfa35c', { under: '#d8c6a4', flaked: .26, grime: .34, patch: 1.8 })), 'sofa-pale': since(plain('#dcc6a8', { under: '#cfa35c', flaked: .3, grime: .34, patch: 1.6 })),
  // ---- concrete and stone: the sea wall, the promenade, tanks and foundations
  concrete: plain('#b8b1a2', { grime: .35, rust: .1 }), 'concrete-pale': plain('#cfc8b7', { grime: .3 }), 'concrete-dark': plain('#8d877c', { grime: .4 }), poured: { colour: '#bdb6a6', slab: [4.8, 60], line: .035, dark: .3, uv: true, worn: { grime: .4, rust: .2, patch: 3.4 } }, seawall: { colour: '#aba392', slab: [3.2, 1.6], line: .03, dark: .26, worn: { grime: .5, rust: .2, patch: 3.4 } }, promenade: { colour: '#c9bda4', slab: [2.4, 2.4], dark: .22, worn: { grime: .35 } }, road: plain('#77726f', { grime: .3 }), kerb: { colour: '#b8ad99', slab: [1.6, 9], dark: .16, worn: { grime: .3 } }, stone: { colour: '#a3988a', slab: [1.8, .8], line: .035, dark: .26, tint: .06, worn: { grime: .4 } }, tread: plain('#b7a88f', { grime: .25 }), riser: plain('#8f826f', { grime: .25 }),
  // ---- iron: rides, rails, sheets
  iron: smooth(IRON), rust: plain('#93513a', { under: '#6a3a2c', flaked: .4, patch: 1.6 }), 'rust-dark': plain('#6b3d31', { under: '#4b2d28', flaked: .35, patch: 1.6 }), steel: { steel: '#8b9c92', uv: true }, 'steel-red': { steel: '#a5523f', uv: true }, chrome: { metal: '#b7b2ab' }, coping: { metal: '#c4b49c' }, track: { metal: '#a5806a' }, wheel: smooth('#dcd2bd', { under: '#93513a', flaked: .34, rust: .3, patch: 1.4 }), 'wheel-green': smooth('#6ea6a0', { under: '#93513a', flaked: .34, rust: .3, patch: 1.4 }), 'wheel-red': smooth('#b8675a', { under: '#6a3a2c', flaked: .34, patch: 1.4 }), net: smooth('#4a4246'),
  // ---- what is ground on
  rail: since({ flat: '#f0b433' }), brass: { metal: '#d9a441' }, 'rail-red': since({ flat: '#d8523a' }),
  // ---- light
  bulb: { flat: '#ffe7ab', glow: '#ffbe52', power: 1.5 }, 'bulb-red': { flat: '#ff9a78', glow: '#ff4a26', power: 1.2 }, 'bulb-green': { flat: '#b6ffcf', glow: '#46ff97', power: 1.1 }, 'bulb-dead': smooth('#8f8a80'), lamp: { flat: '#ffe3a6', glow: '#ffb94a', power: 1.3 }, ghost: { flat: '#8dffba', glow: '#37f58c', power: 1.4 }, glass: smooth('#3f5a66'), 'glass-dark': smooth('#2f3f4b'), 'glass-warm': { flat: '#ffcf86', glow: '#ff9d3a', power: .55 },
  water: { flat: '#3f8583', water: true },
  // ---- the shore, and what is only seen from afar
  sand: since(plain('#d9bb8f')), 'wet-sand': since(plain('#a8896a')), /* (sand does not char, and the tide has washed it since) */ rock: { colour: '#7f7478', facets: true }, 'rock-dark': { colour: '#5f565e', facets: true }, cliff: { colour: '#6e6472', facets: true }, grass: plain('#8a8a52'), 'grass-dark': plain('#67683f'), hill: { colour: '#7a7650', facets: true }, 'hill-dark': { colour: '#5a5850', facets: true },
  'far-near': smooth('#8a6f86'), 'far-blue': smooth('#a5839a'), 'far-haze': smooth('#c59b9d'), 'far-window': { flat: '#ffd08a', glow: '#ff9a3c', power: .7 }, house: plain('#b7a08e', { grime: .3 }), 'house-pale': plain('#cbb7a0', { grime: .3 }), 'house-rose': plain('#b98577', { grime: .3 }), 'house-roof': { colour: '#6d5057', slab: [.45, 9], line: .05, dark: .22 }, shutter: since(smooth('#5b6f72')), /* (the ghost ship, that came after the fire) */ hull: since(clad('#5b6f72', { under: '#8a7d71', flaked: .26, grime: .36, rust: .4, patch: 2.4 })),
};

const MADE = {
  wood: 'deck deck-uv deck-pale deck-pale-uv deck-grey deck-grey-uv deck-wet deck-green deck-cream deck-red dance-dark dance-pale loose loose-pale loose-dark loose-green squid timber timber-pale timber-dark timber-green timber-white pile char char-pale ash green green-dark cream ply ply-dark new new-pale lath white-trim cream-trim green-trim hull sofa sofa-pale red mustard plum navy sky rose dark',
  stone: 'promenade kerb stone castle castle-dark castle-trim castle-blue tread riser cliff rock rock-dark barnacle bone bone-dark', metal: 'iron rust rust-dark steel steel-red chrome coping track brass wheel wheel-green wheel-red', asphalt: 'road', sand: 'sand wet-sand', grass: 'grass grass-dark hill hill-dark',
} as const;

const cloths: Record<string, ToonClothPaint> = {
  'cloth-sheet': { colour: '#efe6d2' }, 'cloth-red': { colour: '#b9503f' }, 'cloth-green': { colour: '#6fae9c' }, 'cloth-cream': { colour: '#e6d8ba' }, 'cloth-plum': { colour: '#75506f' }, 'cloth-mustard': { colour: '#d29b3f' }, 'cloth-black': { colour: '#2f2a2e' }, 'cloth-tarp': { colour: '#4f86a8' },
};

/** Evening clouds: long and low along the west and the north, heaped high only behind the shore; the sun (azimuth 244, 26 degrees up) left free. */
const CLOUDS: readonly CloudCard[] = [
  [-178, 5, 330, 5, false], [-160, 11, 250, 0, true], [168, 14, 290, 3, false], [150, 5, 260, 5, true], [134, 22, 180, 2, false], // north, over the sea
  [118, 8, 320, 4, false], [101, 4, 240, 5, false], [86, 17, 250, 1, true], [70, 7, 280, 3, false], [52, 13, 230, 0, true], // east
  [34, 5, 270, 2, true], [18, 18, 300, 4, false], [2, 7, 240, 5, true], [-16, 12, 210, 3, false], [-34, 5, 260, 5, false], // south, over the town
  [-88, 6, 300, 5, false], [-104, 15, 260, 3, true], [-122, 5, 330, 0, false], [-140, 20, 210, 5, true], // west: long bars either side of the sun
];
export const DEADWATER_LOOK: ToonParkLook = {
  paints, made: Object.fromEntries(Object.entries(MADE).flatMap(([what, names]) => names.split(' ').map(name => [name, what]))), cloths,
  sky: { horizon: '#ffc691', zenith: '#5a5f9e', sun: '#fff0c8', clouds: ['#ffe3c4', '#e3a79c', '#a07f9e'], ring: CLOUDS },
  sea: { shallow: '#7fa9a0', deep: '#3d5f78', foam: '#ffe6cc', depths: [2, 60] },
  light: { shade: '#a197bd', sun: '#fff0da' },
  palm: { trunk: 'trunk', leaves: ['frond', 'frond-dark', 'frond-pale'] },
  tree: { trunk: 'bark', leaves: ['weed', 'weed-dark', 'weed', 'weed-dark', 'weed-pale'] }, pine: { trunk: 'bark', leaves: ['weed-dark', 'grass-dark'] }, round: { trunk: 'bark', leaves: ['weed', 'weed-dark'] },
  plants: {
    fern: { leaves: 13, length: .95, width: .16, rise: .85, bow: .4, seed: 5, paints: ['weed', 'weed-dark', 'weed-pale'] },
    broadleaf: { leaves: 9, length: 1.3, width: .3, rise: .9, bow: .6, seed: 8, paints: ['weed-dark', 'weed', 'frond'] },
    flowers: { leaves: 12, length: .6, width: .1, rise: .95, bow: .3, seed: 12, paints: ['weed-pale', 'weed', 'frond-pale', 'weed-pale'] },
  },
};

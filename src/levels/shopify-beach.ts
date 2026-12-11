import type { CustomComponent, CustomLevelData } from '../level';

// The beach park of the archived Shopify skate build, as a BoneMan level.
//
// Its ground, rails, copings and picture are that build's own, read from it
// once (tools/extract-shopify-park.mjs -> public/shopify-park/beach.park.gz,
// drawn from public/skate/assets by src/shopifyParkVisual.ts), with none of
// its goals, characters, menus or music. What is written here is only what
// the main game adds to a park: where a session starts, and its light and
// haze. It is a park like any other of the game's: there is no pad to arrive
// on and no gate or pad to leave by (a session ends from the pause menu).

/** The archive's own start, on the receipt that rolls off the printer above the plaza, in the level's metres
 * (its park is 1.6 times its own). The archive drops its rider in from the air; BoneMan is stood on the paper. */
export const SHOPIFY_BEACH_SPAWN: [number, number, number] = [-132.47, 51.08, 4.37];

const C: CustomComponent[] = [
  // Native skateparks take their initial facing from a travel zone: the archive's rider starts looking out over the park.
  { t: 'zone', nm: 'Rooftop start · face the park', p: SHOPIFY_BEACH_SPAWN, s: [10, 8, 10], dir: 'E' },
  // The entrance fruit the archive adapter laid (src/shopifySkate/native.ts): from the archive's own start along its
  // heading, one every 2.5 m, 0.95 m over the ground, for as long as the receipt holds; on this park that is three.
  { t: 'wumpa', nm: 'Entrance fruit 1', p: [-129.98, 51.82, 4.64] },
  { t: 'wumpa', nm: 'Entrance fruit 2', p: [-127.49, 51.51, 4.91] },
  { t: 'wumpa', nm: 'Entrance fruit 3', p: [-125.01, 50.69, 5.18] },
];

export const SHOPIFY_BEACH_LEVEL: CustomLevelData = {
  v: 1, name: 'Shopify Beach', spawn: SHOPIFY_BEACH_SPAWN, killY: -110,
  skatepark: true, alwaysSkate: false, hugeDropBail: false, startWarpPad: false,
  shopifyPark: 'beach', sky: 'tropical-clouds', keepPlayFog: true,
  atmosphere: {
    // (the archive's own haze, its colour too, thickens from the eye out to 620 of its metres, which is 992 of the
    // level's; the sky over it is the archive's own painted dome and clouds, which the park draws itself)
    fogEnabled: true, fogNear: 0, fogFar: 992, fogColor: '#88c5e2', backdrop: 'fog',
    ambientSky: '#dfeeff', ambientGround: '#d9c8ae', ambientIntensity: 1.25,
    sunColor: '#fff4dc', sunIntensity: 1.6, sunDirection: [-0.4005, 0.4067, 0.8211],
    fillColor: '#b8d4f0', fillIntensity: 0.35, shadowStrength: 1, drawDistance: 2000,
  },
  components: C,
};

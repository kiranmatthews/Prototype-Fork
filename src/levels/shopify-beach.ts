import type { CustomComponent, CustomLevelData } from '../level';
import { shopifyParkDaylight } from './shopify-park';

// The beach park of the archived Shopify skate build, as a BoneMan level.
//
// Its ground, rails, copings and picture are that build's own, read from it
// once (tools/extract-shopify-park.mjs -> public/shopify-park/beach.park.gz,
// drawn from public/skate/assets by src/shopifyParkVisual.ts), with none of
// its goals, characters, menus or music. What is written here is only what
// the main game adds to a park: where a session starts, its light and haze,
// and a relay of springs on the lower plaza. It is a park like any other of
// the game's: there is no pad to arrive on and no gate or pad to leave by (a
// session ends from the pause menu).

/** The archive's own start, on the receipt that rolls off the printer above the plaza, in the level's metres
 * (its park is 1.6 times its own). The archive drops its rider in from the air; BoneMan is stood on the paper. */
export const SHOPIFY_BEACH_SPAWN: [number, number, number] = [-132.47, 51.08, 4.37];

/** The lower plaza's floor (the archive's 'plaza pool' slab, east of the pool's roll-in), in the level's metres. */
const PLAZA = 11.2;
/** A spring stands this far over the floor: low enough for a quick-tap ollie (TUNING.ollieMinVelocity, 0.64 m of pop)
 * to land on its bed, high enough for the bed to give. Its body sinks a little into the floor. */
const PAD = { size: 10, stand: 0.5, sink: 0.05 };
/**
 * Six springs in the manner of Carlisle Coast's relay: native trampolines that throw straight up at their own launch
 * speed, 1.25 times that with Jump held, and are filmed by the game's own bounce camera. They stand as a relay across
 * the plaza from west to east, with one spring off its junction to the north, each at most 17.1 m from the next.
 * 17 m is the hop Carlisle's spring solver rates at 43.6 m/s (the held throw reaching the next pad on foot); every
 * spring here is faster, so each reaches its neighbours. Along the relay they rise by 5 m/s, and the north spring
 * throws highest. Their cushions say how high: blue, coral, then lilac. They keep clear of the park's lines: 15 m
 * past the low end of any rail or coping, the way it leaves, is open floor 3 m either side (the shop-logo sign's
 * rail, the pink grind box, the pool roll-in and the wavy ramp all run out across this plaza).
 * [name, x, z, launch m/s, cushion]
 */
const BOUNCE_RELAY: readonly [string, number, number, number, string][] = [
  ['west', 149, -10, 44, '#4F6BE0'],
  ['junction', 164, -4, 49, '#4F6BE0'],
  ['middle', 180, -10, 54, '#FB6B58'],
  ['east', 196, -12, 59, '#FB6B58'],
  ['south-east', 196, 4, 64, '#C288F7'],
  ['north', 164, -20, 70, '#C288F7'],
];
const C: CustomComponent[] = [
  // Native skateparks take their initial facing from a travel zone: the archive's rider starts looking out over the park.
  { t: 'zone', nm: 'Rooftop start · face the park', p: SHOPIFY_BEACH_SPAWN, s: [10, 8, 10], dir: 'E' },
  // The entrance fruit the archive adapter laid (src/shopifySkate/native.ts): from the archive's own start along its
  // heading, one every 2.5 m, 0.95 m over the ground, for as long as the receipt holds; on this park that is three.
  { t: 'wumpa', nm: 'Entrance fruit 1', p: [-129.98, 51.82, 4.64] },
  { t: 'wumpa', nm: 'Entrance fruit 2', p: [-127.49, 51.51, 4.91] },
  { t: 'wumpa', nm: 'Entrance fruit 3', p: [-125.01, 50.69, 5.18] },
  ...BOUNCE_RELAY.map(([nm, x, z, bounce, color]): CustomComponent =>
    ({ t: 'trampoline', nm: `Spring relay · ${nm}`, p: [x, PLAZA + PAD.stand, z], s: [PAD.size, PAD.stand + PAD.sink, PAD.size], bounce, amp: 1.25, color })),
];

export const SHOPIFY_BEACH_LEVEL: CustomLevelData = {
  v: 1, name: 'Shopify Beach', spawn: SHOPIFY_BEACH_SPAWN, killY: -96,
  skatepark: true, startWarpPad: false,
  // A spring's flight lands where Carlisle's do, in a roll however high it went: the board rules bail every other huge drop.
  hugeDropBail: false,
  shopifyPark: 'beach', ...shopifyParkDaylight(),
  components: C,
};

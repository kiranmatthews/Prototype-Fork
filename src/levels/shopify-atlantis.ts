import type { CustomLevelData } from '../level';
import { shopifyParkDaylight } from './shopify-park';

// The archive's start in model coordinates (40.56, 5.061, 5.16), scaled to
// BoneMan's metres with a little clearance above the deck.
const spawn: [number, number, number] = [64.896, 8.15, 8.256];

export const SHOPIFY_ATLANTIS_LEVEL: CustomLevelData = {
  v: 1, name: 'Shopify Atlantis', spawn, killY: -96,
  skatepark: true, startWarpPad: false,
  shopifyPark: 'atlantis', ...shopifyParkDaylight(),
  components: [
    { t: 'zone', nm: 'Face the bowls', p: spawn, s: [10, 8, 10], dir: 'W' },
  ],
};

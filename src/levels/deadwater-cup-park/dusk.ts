import { DEADWATER_LOOK as LOOK } from '../../deadwaterLook';
import type { CustomLevelData } from '../../level';

/** The last hour of a clear day: the sun stands low in the west-south-west, 27 degrees up, over the water, so that every pile and rib throws a long shadow across the
 * deck, and what faces the shore is lit. The dome, its clouds and the sea are the look's own (deadwaterLook.ts); the game's backdrop is left out by making it fog. */
export const DUSK: Pick<CustomLevelData, 'sky' | 'keepPlayFog' | 'atmosphere'> = {
  sky: 'sunset', keepPlayFog: true,
  atmosphere: {
    fogEnabled: true, fogNear: 0, fogFar: 900, fogColor: '#d9a08f', backdrop: 'fog',
    ambientSky: '#e8d8f0', ambientGround: '#b89a90', ambientIntensity: 1.2,
    sunColor: '#ffe2b8', sunIntensity: 1.6, sunDirection: [-.8, .46, .38],
    fillColor: '#b8a0d0', fillIntensity: .35, shadowStrength: 1, drawDistance: 2000,
  },
};

/** What is laid by the surface's own measure: boards and courses of stone, cloths, and, to the decimetre, joints that only run down from a lip, metres apart. The rest goes
 * by where it lies on the map. */
export const laid = (paint: string): boolean | 'roughly' => { const { uv, slab } = LOOK.paints[paint] ?? {}; return uv && slab && slab[1] > 30 ? 'roughly' : !!(uv || LOOK.cloths[paint]); };

import type { CustomLevelData } from '../../level';

/** A clear afternoon: the sun stands in the south-west, 46 degrees up, so that the walls a rider meets on his way north are lit
 * and everything that stands throws a short shadow beside itself. The dome, its clouds and the sea are the look's own (motuBeachLook.ts); the game's backdrop is
 * left out by making it fog. */
export const DAYLIGHT: Pick<CustomLevelData, 'sky' | 'keepPlayFog' | 'atmosphere'> = {
  sky: 'tropical-clouds', keepPlayFog: true,
  atmosphere: {
    fogEnabled: true, fogNear: 0, fogFar: 992, fogColor: '#88c5e2', backdrop: 'fog',
    ambientSky: '#dfeeff', ambientGround: '#d9c8ae', ambientIntensity: 1.25,
    sunColor: '#fff4dc', sunIntensity: 1.6, sunDirection: [-.5474, .7193, .4277],
    fillColor: '#b8d4f0', fillIntensity: .35, shadowStrength: 1, drawDistance: 2000,
  },
};

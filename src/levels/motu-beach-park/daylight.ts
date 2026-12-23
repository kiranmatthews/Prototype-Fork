import type { CustomLevelData } from '../../level';

/** The festival's afternoon: a low sun over the volcano's shoulder, from the south-west, so that every wall a rider meets
 * on his way north is lit. The dome, its clouds and the sea are the look's own (motuBeachLook.ts); the game's backdrop is
 * left out by making it fog. */
export const DAYLIGHT: Pick<CustomLevelData, 'sky' | 'keepPlayFog' | 'atmosphere'> = {
  sky: 'tropical-clouds', keepPlayFog: true,
  atmosphere: {
    fogEnabled: true, fogNear: 0, fogFar: 992, fogColor: '#88c5e2', backdrop: 'fog',
    ambientSky: '#dfeeff', ambientGround: '#d9c8ae', ambientIntensity: 1.25,
    sunColor: '#fff4dc', sunIntensity: 1.6, sunDirection: [-.4005, .4067, .8211],
    fillColor: '#b8d4f0', fillIntensity: .35, shadowStrength: 1, drawDistance: 2000,
  },
};

import type { CustomLevelData } from '../level';

/** Both test parks use the beach's sky dome, painted clouds and daylight.
 * The archive's 620 metres of haze become 992 metres at BoneMan's scale. */
export function shopifyParkDaylight(): Pick<CustomLevelData, 'sky' | 'keepPlayFog' | 'atmosphere'> {
  return {
    sky: 'tropical-clouds', keepPlayFog: true,
    atmosphere: {
      fogEnabled: true, fogNear: 0, fogFar: 992, fogColor: '#88c5e2', backdrop: 'fog',
      ambientSky: '#dfeeff', ambientGround: '#d9c8ae', ambientIntensity: 1.25,
      sunColor: '#fff4dc', sunIntensity: 1.6, sunDirection: [-0.4005, 0.4067, 0.8211],
      fillColor: '#b8d4f0', fillIntensity: 0.35, shadowStrength: 1, drawDistance: 2000,
    },
  };
}

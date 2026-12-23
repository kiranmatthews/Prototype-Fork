// What the whole level shares: name, camera, light. Sections live in sections/, their frames in route.mjs.
import { Course } from './kit.mjs';
export const META = {
  v: 1, crateLayoutRevision: 1, name: 'Treehouse Trail (Grey Box)', spawn: [0, 1.9, 0], startWarpPad: false, killY: -9, fallRecoveryDrop: 14, sky: 'day', cameraAirLift: .7, cameraLookAhead: 9,
  cameraRig: { camDist: 10.6, camHeight: 6.4, camPitch: 22, camFov: 49 }, jungleDepthFade: false, jungleStyle: 'greybox', keepPlayFog: true, medalTimes: { gold: 210, silver: 290, bronze: 420 },
  atmosphere: { backdrop: 'fog', fallbackRidges: false, fallbackTop: '#8fc3e4', fallbackBottom: '#e6f0f3', fallbackFog: '#d6e6ec', fogEnabled: true, fogNear: 60, fogFar: 340, fogColor: '#d6e6ec', ambientSky: '#eef4fb', ambientGround: '#b5a68c', ambientIntensity: 1.45, sunDirection: [-.45, .8, .42], sunColor: '#fff0d4', sunIntensity: 2.1, fillColor: '#cfe0ee', fillIntensity: .45, shadowStrength: .62, drawDistance: 420 },
};
export const wrap = (k, over = {}) => ({ ...META, ...over, groups: over.groups ?? [], components: k.c });

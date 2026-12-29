// Where the course begins, its clock, and the head of the level file. The sections stand beside this file: 01-name.mjs, 02-name.mjs …
// (light and fog here are the demonstration's: a night to see the shapes by, not the level's look)
export default {
  start: { x: 0, y: 6, z: 0, heading: 0 }, spawn: 3, bar: 3.2, beats: 2,
  head: { name: 'Guptus Eruptus (Grey Box)', sky: 'night', keepPlayFog: true, jungleStyle: 'greybox', greyboxColours: true, batchedBlocks: true, jungleDepthFade: false, cameraAirLift: .5,
    cameraRig: { camDist: 9.5, camHeight: 6, camPitch: 18, camFov: 60 }, medalTimes: { gold: 60, silver: 75, bronze: 95 },
    atmosphere: { backdrop: 'fog', fallbackRidges: false, fallbackTop: '#14122a', fallbackBottom: '#5a2a3a', fallbackFog: '#2a2036', fogEnabled: true, fogNear: 60, fogFar: 260, fogColor: '#2a2036', ambientSky: '#8f97c8', ambientGround: '#6a3a34', ambientIntensity: 1.3, sunColor: '#b9c6ff', sunIntensity: 1.5, sunDirection: [.4, .8, .3], fillColor: '#ff8a4a', fillIntensity: .5, drawDistance: 300, shadowStrength: .5 } },
};

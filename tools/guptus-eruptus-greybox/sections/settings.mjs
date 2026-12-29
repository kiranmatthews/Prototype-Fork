// Where the course hangs, its clock, its paint and the head of the level file. The sections stand beside this file: 01-name.mjs, 02-name.mjs …
import { ATMOSPHERE } from '../look.mjs';
export default {
  // The start gives way: section 04 begins at this point of the world, and the three before it may be as long as they like.
  start: { y: 1.4, heading: -4, step: .1 }, anchor: { section: '04', x: 113.89, z: -16.66 }, spawn: 1.5, bar: 3.2, beats: 2, lane: { straight: 3, bend: 3, lift: 1, skip: ['09', '10', '11', '12'] },
  head: {
    name: 'Guptus Eruptus (Grey Box)', killY: -5, sky: 'night', keepPlayFog: true, jungleStyle: 'greybox', greyboxColours: true, batchedBlocks: true, jungleDepthFade: false, atmosphere: ATMOSPHERE,
    cameraRig: { camDist: 10.6, camHeight: 6.6, camPitch: 21, camFov: 60, holdJumpHeight: true }, cameraAirLift: .45, cameraLookAhead: 8, fallRecoveryDrop: 14, ledgeAssist: .6, medalTimes: { gold: 205, silver: 255, bronze: 330 },
  },
};

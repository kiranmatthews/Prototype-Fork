// The original drawing, independent of the campaign course. Only writes to stdout.
// The JSON in src/levels is the editable source. Never overwrite an editor export.
import { json } from './kit.mjs';
import { cameras } from './camera.mjs';
import { river } from './river.mjs';
import { face } from './face.mjs';
import { source } from './source.mjs';
import { crown } from './crown.mjs';
import { wetland } from './wetland.mjs';

const level = {
  v: 1, crateLayoutRevision: 1, name: 'Slimewire Stream (Grey Box)', spawn: [0, 1.92, 0],
  startWarpPad: false, killY: -19, fallRecoveryDrop: 32, hugeDropBail: false,
  ledgeAssist: .6,
  sky: 'day', keepPlayFog: true, cameraAirLift: .52, trampolineCamera: { weight: .38 },
  cameraRig: { camDist: 10.6, camHeight: 6.8, camPitch: 20, camFov: 60 },
  jungleStyle: 'greybox', greyboxColours: true, batchedBlocks: true, jungleDepthFade: false,
  medalTimes: { gold: 205, silver: 250, bronze: 315 },
  atmosphere: {
    backdrop: 'fog', fallbackRidges: false, fallbackTop: '#8cc5db', fallbackBottom: '#eff2dc',
    fallbackFog: '#d5e7e7', fogEnabled: true, fogNear: 46, fogFar: 221, fogColor: '#c1e3e7',
    ambientSky: '#e4f0fa', ambientGround: '#94a5af', ambientIntensity: 1.35, sunColor: '#fff1cf',
    sunDirection: [.51, .74, .36], sunIntensity: 1.75, fillColor: '#d5edf9', fillIntensity: .45,
    drawDistance: 275, shadowStrength: .55,
  },
  groups: [], components: [],
};
river(level);
face(level);
source(level);
crown(level);
cameras(level);
wetland(level);
process.stdout.write(json(level));

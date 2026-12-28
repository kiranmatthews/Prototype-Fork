// Initial survey only. The browser loads the standalone level JSON. Keep
// subsequent hand edits. Pass a fresh output filename to try this drawing.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { slim } from '../ripcord-river-greybox/kit.mjs';
import { Midway } from './track.mjs';
import { midway, heights } from './promenade.mjs';
import { fair, relay } from './park.mjs';
import { scenery } from './scenery.mjs';

const c = new Midway();
midway(c);
fair(c);
heights(c);
relay(c);
c.cameras();
scenery(c);
const head = {
  v: 1,
  crateLayoutRevision: 1,
  name: 'Haunted Hassle (Grey Box)',
  spawn: [0, 0.12, 0],
  startWarpPad: false,
  killY: -15,
  keepPlayFog: true,
  jungleStyle: 'greybox',
  jungleDepthFade: false,
  greyboxColours: true,
  batchedBlocks: true,
  sky: 'haunted',
  cameraAirLift: 0.77,
  cameraLookAhead: 6,
  cameraRig: { camDist: 10.8, camHeight: 6.65, camPitch: 21, camFov: 59 },
  medalTimes: { gold: 120, silver: 156, bronze: 210 },
  atmosphere: {
    backdrop: 'sky',
    fallbackStars: true,
    fallbackSunColor: null,
    fallbackRidges: false,
    fallbackTop: '#231451',
    fallbackBottom: '#ff8b71',
    fallbackFog: '#d9778c',
    fogEnabled: true,
    fogNear: 36,
    fogFar: 222,
    fogColor: '#5e5284',
    ambientSky: '#ded8ff',
    ambientGround: '#a37894',
    ambientIntensity: 1.31,
    sunDirection: [-0.45, 0.72, 0.55],
    sunColor: '#ffebce',
    sunIntensity: 1.9,
    fillColor: '#a6dfff',
    fillIntensity: 0.65,
    shadowStrength: 0.54,
    drawDistance: 340,
  },
  groups: c.groups,
};
function round(key, value) {
  if (typeof value !== 'number') return value;
  if (!Number.isFinite(value)) throw Error('Invalid number in ' + key);
  return Math.round(value * 10000) / 10000;
}
const data =
  JSON.stringify(head).slice(0, -1) +
  ',"components":[\n' +
  c.out.map((p) => JSON.stringify(slim(p), round)).join(',\n') +
  '\n]}\n';
const level = new URL('../../src/levels/haunted-hassle-greybox.json', import.meta.url);
const stamp = new URL('built.sha256', import.meta.url);
const hash = (t) => createHash('sha256').update(t).digest('hex');
if (process.argv[2]) {
  writeFileSync(process.argv[2], data, { flag: 'wx' });
} else {
  if (hash(readFileSync(level)) !== readFileSync(stamp, 'utf8').trim())
    throw Error('Hand edit in place. Work on the JSON or give the survey a fresh output filename.');
  writeFileSync(level, data);
  writeFileSync(stamp, hash(data) + '\n');
}
console.log(
  c.out.length,
  'components,',
  data.length,
  'characters',
  Object.fromEntries(
    ['checkpoint', 'enemy', 'crate', 'wumpa', 'rail'].map((t) => [t, c.out.filter((q) => q.t === t).length]),
  ),
);

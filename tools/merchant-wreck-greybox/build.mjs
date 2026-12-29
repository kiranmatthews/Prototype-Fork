// Initial drawing only. The editable JSON, never this program, is the game source.
//   node tools/merchant-wreck-greybox/build.mjs [trial.json]
// No file from the campaign or from the bonus is an input. Refuse to overwrite a hand edit.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { components, groups } from './dockyard.mjs';
import { portPoint } from './chart.mjs';
import { quay } from './quay.mjs';
import { hold } from './hold.mjs';
import { escape } from './escape.mjs';
import { harbour } from './harbour.mjs';

quay();
hold();
escape();
harbour();

const level = {
  v: 1, crateLayoutRevision: 1, name: 'The Merchant Wreck (Grey Box)',
  spawn: portPoint(0, 0, .12), startWarpPad: false, killY: -10, keepPlayFog: true, jungleDepthFade: false,
  cameraAirLift: .46, cameraLookAhead: 8,
  cameraRig: { camDist: 13.5, camHeight: 7.65, camPitch: 20.8, camFov: 60, holdJumpHeight: true },
  // Freeze crates on the freight route can earn more time than a cable saves.
  medalTimes: { gold: 160, silver: 210, bronze: 280 },
  sky: 'day', jungleStyle: 'greybox', greyboxColours: true, batchedBlocks: true,
  atmosphere: {
    backdrop: 'fog', fallbackRidges: false, fallbackTop: '#80badd', fallbackBottom: '#ffeed8',
    fallbackFog: '#c3dfe4', fogEnabled: true, fogNear: 83, fogFar: 458, fogColor: '#97c3cf',
    ambientSky: '#eaf3ff', ambientGround: '#b89795', ambientIntensity: 1.24,
    sunColor: '#ffefd9', sunIntensity: 1.91, fillColor: '#cee8ff', fillIntensity: .54,
    shadowStrength: .57, drawDistance: 470, sunDirection: [-.43, .68, .55],
  },
  groups,
};
const json = obj => JSON.stringify(obj, (_, x) => typeof x === 'number' ? Math.round(x * 1e5) / 1e5 : x);
const text = json(level).slice(0, -1) + ',"components":[\n' + components.map(json).join(',\n') + '\n]}\n';
const source = fileURLToPath(new URL('../../src/levels/merchant-wreck-greybox.json', import.meta.url));
const stamp = new URL('./built.sha256', import.meta.url);
const hash = t => createHash('sha256').update(t).digest('hex');
if (process.argv[2]) {
  writeFileSync(process.argv[2], text, { flag: 'wx' });
} else {
  if (hash(readFileSync(source)) !== readFileSync(stamp, 'utf8').trim()) {
    throw Error('An edit is in place. Keep working on the JSON, or give the drawing a fresh trial filename.');
  }
  writeFileSync(source, text);
  writeFileSync(stamp, hash(text) + '\n');
}
const count = what => components.filter(c => what === 'cue' ? c.cue : c.t === what).length;
console.log(components.length, 'pieces ·', Buffer.byteLength(text), 'bytes ·',
  ['platform', 'mover', 'crumble', 'cue', 'crate', 'checkpoint', 'enemy', 'wumpa'].map(k => count(k) + ' ' + k).join(' · '));

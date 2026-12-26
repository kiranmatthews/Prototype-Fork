// Authoring only. Sample the exact browser curves into UE Curve Table CSV.
// node tools/export-title-screen.mjs <folder> [width height]
import { mkdir, copyFile, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createServer } from 'vite';

const [output, width = '1920', height = '1080'] = process.argv.slice(2);
const aspect = Number(width) / Number(height);
if (!output || ![Number(width), Number(height), aspect].every(n => n > 0 && Number.isFinite(n))) {
  throw Error('Use node tools/export-title-screen.mjs <folder> [width height]');
}

const server = await createServer({ configFile: false, appType: 'custom', logLevel: 'silent',
  server: { middlewareMode: true, hmr: false, ws: false } });
const { TITLE, LOGO_LOOP_SECONDS, titleCamera, titleLighting } = await server
  .ssrLoadModule('/src/title/sequence.ts').finally(() => server.close());

// The UE camera is relative to the centre of the island. Its forward, right
// and up axes correspond to -Z, +X and +Y in Three. Leave yaw unwrapped.
function camera(t, approach = t) {
  const c = titleCamera(t, aspect, approach);
  return {
    X: -100 * c.z, Y: 100 * c.x, Z: 100 * c.y, Yaw: -c.yaw, Pitch: -c.pitch,
    HorizontalFOV: 360 / Math.PI * Math.atan(aspect * Math.tan(c.fov * Math.PI / 360)),
    WorldReveal: c.visibility,
  };
}

function logo(t) {
  const l = titleLighting(t, false);
  return {
    Beam: l.beam, Face: l.face, Scale: l.scale, Rise: l.rise, MenuOpacity: l.menu,
    Sweep: Math.max(0, l.shine), SweepStrength: l.strength,
  };
}

const number = n => Number(n.toFixed(6)).toString();

// Keep one source for the paint, lighting, action shade and reveal.
// Only sampling, input conventions and intrinsic spellings differ.
async function material() {
  const template = await readFile('tools/title-material.hlsl', 'utf8');
  const source = await readFile('src/title/mark.glsl', 'utf8');
  const shared = source.match(/^float lightTrack\([\s\S]+/m)?.[0];
  if (!shared) throw Error('Missing shared title material functions');
  const hlsl = { vec2: 'float2', vec3: 'float3', vec4: 'float4',
    mix: 'lerp', atan: 'atan2', dFdx: 'ddx', dFdy: 'ddy' };
  const functions = shared.trimEnd().replace(/\b\w+\b/g, word => Object.hasOwn(hlsl, word) ? hlsl[word] : word);
  const settings = TITLE.logo.glints.map((p,i) => `ink.uGlints[${i}] = float2(${p.map(number).join(', ')});`);
  return template.replace('  // @shared-math', functions.replace(/^./gm, '  $&'))
    .replace('// @art-settings', settings.join('\n'));
}

async function table(file, sample, start, duration, fps, stops = []) {
  const intervals = Math.ceil(duration * fps);
  // Include the exact holds. Interpolating across the end of black can
  // reveal a one-code-value sliver of light before its cue.
  const grid = Array.from({ length: intervals + 1 }, (_, i) => duration * i / intervals);
  const times = [...new Set([...grid, ...stops].map(t => +number(t)))].sort((a,b) => a-b);
  const frames = times.map(t => sample(start + t));
  const lines = [['Name', ...times.map(number)].join(',')];
  for (const name of Object.keys(frames[0])) {
    lines.push([name, ...frames.map(frame => number(frame[name]))].join(','));
  }
  await writeFile(join(output, file + '.csv'), lines.join('\n') + '\n');
}

await mkdir(output, { recursive: true });
const { approachSeconds, loopSeconds } = TITLE.camera;
const { revealSeconds, texture, blackSeconds, faceStart, faceSeconds, riseStart, riseSeconds, menuStart } = TITLE.logo;
await table('CameraEntry', camera, 0, approachSeconds, 30, [TITLE.camera.fadeSeconds]);
await table('CameraLoop', camera, approachSeconds, loopSeconds, 30);
await table('LogoEntry', logo, 0, revealSeconds, 60,
  [blackSeconds, faceStart, faceStart + faceSeconds, riseStart, riseStart + riseSeconds, menuStart]);
await table('LogoLoop', logo, revealSeconds, LOGO_LOOP_SECONDS, 60);
await writeFile(join(output, 'BoneManTitle.hlsl'), await material());
await writeFile(join(output, 'sequence.json'), JSON.stringify({
  ...TITLE, viewport: [Number(width), Number(height)], logoLoopSeconds: LOGO_LOOP_SECONDS,
  stillCamera: camera(0, approachSeconds),
}, null, 2) + '\n');
for (const file of [texture, 'mark.glsl', 'coast.glsl', 'composite.frag.glsl', 'sequence.ts']) {
  await copyFile(join('src/title', file), join(output, file));
}
await copyFile('docs/TITLE_SCREEN.md', join(output, 'README.md'));
console.log(`Exported ${width} × ${height} title curves and material references to ${output}`);

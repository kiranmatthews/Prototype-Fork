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
function camera(t) {
  const c = titleCamera(t, aspect, t);
  return {
    X: -100 * c.z, Y: 100 * c.x, Z: 100 * c.y, Yaw: -c.yaw, Pitch: -c.pitch,
    HorizontalFOV: 360 / Math.PI * Math.atan(aspect * Math.tan(c.fov * Math.PI / 360)),
    IslandOpacity: c.visibility,
  };
}

function logo(t) {
  const l = titleLighting(t, false);
  return {
    Beam: l.beam, Face: l.face, Scale: l.scale, Yaw: l.yaw, Tilt: l.tilt, Lift: l.lift,
    // Park the light offscreen before resetting its position. A linear
    // interpolator must never drag it backwards across the mark.
    Sweep: l.shine < 0 || l.shine > 2 ? 0 : Math.min(1, l.shine),
    SweepOn: l.shine >= 0 && l.shine <= 1 ? 1 : 0,
  };
}

const number = n => Number(n.toFixed(6)).toString();

// Keep one source for the geometry, lighting, action shade and reveal.
// Only sampling, matrix conventions and intrinsic spellings differ.
async function material() {
  const template = await readFile('tools/title-material.hlsl', 'utf8');
  const source = await readFile('src/title/mark.glsl', 'utf8');
  const shared = source.match(/^float field\([\s\S]+/m)?.[0];
  if (!shared) throw Error('Missing shared title material functions');
  const hlsl = { vec2: 'float2', vec3: 'float3', vec4: 'float4',
    mix: 'lerp', atan: 'atan2', dFdx: 'ddx', dFdy: 'ddy' };
  const functions = shared.trimEnd().replace(/\b\w+\b/g, word => Object.hasOwn(hlsl, word) ? hlsl[word] : word);
  const { shell, depth, bevel, glints } = TITLE.logo;
  const settings = [
    `ink.uRelief = float3(${[shell, depth, bevel].map(number).join(', ')});`,
    ...glints.map((p,i) => `ink.uGlints[${i}] = float2(${p.map(number).join(', ')});`),
  ];
  return template.replace('  // @shared-math', functions.replace(/^./gm, '  $&'))
    .replace('// @art-settings', settings.join('\n'));
}

async function table(file, sample, start, duration, fps) {
  const intervals = Math.ceil(duration * fps);
  const times = Array.from({ length: intervals + 1 }, (_, i) => duration * i / intervals);
  const frames = times.map(t => sample(start + t));
  const lines = [['Name', ...times.map(number)].join(',')];
  for (const name of Object.keys(frames[0])) {
    lines.push([name, ...frames.map(frame => number(frame[name]))].join(','));
  }
  await writeFile(join(output, file + '.csv'), lines.join('\n') + '\n');
}

await mkdir(output, { recursive: true });
const { approachSeconds, loopSeconds } = TITLE.camera;
const { revealSeconds, texture } = TITLE.logo;
await table('CameraEntry', camera, 0, approachSeconds, 30);
await table('CameraLoop', camera, approachSeconds, loopSeconds, 30);
await table('LogoEntry', logo, 0, revealSeconds, 60);
await table('LogoLoop', logo, revealSeconds, LOGO_LOOP_SECONDS, 60);
await writeFile(join(output, 'BoneManTitle.hlsl'), await material());
await writeFile(join(output, 'sequence.json'), JSON.stringify({
  ...TITLE, viewport: [Number(width), Number(height)], logoLoopSeconds: LOGO_LOOP_SECONDS,
}, null, 2) + '\n');
for (const file of [texture, 'mark.glsl', 'coast.glsl', 'composite.frag.glsl', 'sequence.ts']) {
  await copyFile(join('src/title', file), join(output, file));
}
await copyFile('docs/TITLE_SCREEN.md', join(output, 'README.md'));
console.log(`Exported ${width} × ${height} title curves and material references to ${output}`);

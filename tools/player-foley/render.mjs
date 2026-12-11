// node tools/player-foley/render.mjs [--export /absolute/directory]
// Only the offline renderer uses FFmpeg. The game needs no synthesis or transcoder.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { materials, contact, sampleRate } from './synthesis.mjs';
import { actions, reactions } from './actions.mjs';
const root = fileURLToPath(new URL('../../', import.meta.url));
const exportDir = process.argv[2] === '--export' ? process.argv[3] : undefined;
if (process.argv[2] === '--export' && !exportDir) throw Error('Supply a master export directory');
const dest = exportDir ?? join(root, 'public/sfx/player');
mkdirSync(dest, { recursive: true });
const manifest = {};
function ffmpeg(args, input) {
  const result = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { input, maxBuffer: 8e6 });
  if (result.status !== 0) throw Error(result.stderr?.toString() || 'FFmpeg required');
  return result.stdout;
}
const float = ['-f', 'f32le', '-ar', String(sampleRate), '-ac', '1', '-i', 'pipe:0'];
function pack(name, entries) {
  const regions = (manifest[name] = {});
  const chunks = [];
  let offset = 0;
  for (const [id, pcm, loop = false] of entries) {
    if (!pcm.every((x) => Number.isFinite(x) && Math.abs(x) < 1) || !pcm.some((x) => Math.abs(x) > 0.05))
      throw Error('Bad PCM ' + id);
    const bytes = Buffer.from(pcm.buffer);
    if (exportDir) {
      const file = id.replaceAll('.', '_') + '.wav';
      ffmpeg([...float, '-c:a', 'pcm_s24le', join(dest, file)], bytes);
      regions[id] = { file, frames: pcm.length, sampleRate, loop };
      continue;
    }
    // 10ms of periodic extension at each end protects the resampler on all devices.
    const pad = sampleRate / 100;
    regions[id] = [(offset + pad) / sampleRate, pcm.length / sampleRate, Number(loop)];
    chunks.push(
      loop ? bytes.subarray(-pad * 4) : Buffer.alloc(pad * 4),
      bytes,
      loop ? bytes.subarray(0, pad * 4) : Buffer.alloc(pad * 4),
    );
    offset += pcm.length + 2 * pad;
  }
  if (!exportDir)
    ffmpeg(
      [
        ...float,
        '-ar',
        '32000',
        '-sample_fmt',
        's16',
        '-c:a',
        'flac',
        '-compression_level',
        '10',
        '-bitexact',
        join(dest, name + '.flac'),
      ],
      Buffer.concat(chunks),
    );
}
for (const surface of Object.keys(materials)) {
  const entries = [];
  for (const [event, count] of Object.entries({ walk: 3, run: 3, palm: 2, fall: 1, roll: 1, scrape: 1 })) {
    for (let i = 0; i < count; i++)
      entries.push([
        surface + '.' + event + (count === 1 ? '' : i),
        contact(surface, event, i),
        ['roll', 'scrape'].includes(event),
      ]);
  }
  pack(surface, entries);
}
const voice = ffmpeg([
  '-i',
  join(root, 'public/characters/storm-head/dialogue.wav'),
  '-ar',
  String(sampleRate),
  '-ac',
  '1',
  '-f',
  'f32le',
  'pipe:1',
]);
pack('actions', actions());
pack('reactions', reactions(new Float32Array(voice.buffer, voice.byteOffset, voice.byteLength / 4)));
writeFileSync(
  exportDir ? join(dest, 'cues.json') : join(root, 'src/playerFoley.json'),
  JSON.stringify(manifest, null, 2) + '\n',
);
console.log(
  Object.keys(manifest).length,
  'banks,',
  Object.values(manifest).reduce((n, b) => n + Object.keys(b).length, 0),
  'cues',
);

#!/usr/bin/env node
// The friend's recordings (src/coach): what is missing, what was recorded from other words, and how a take becomes a file.
//
//   node tools/coach-voice.mjs                 what has to be recorded, and what nobody says any more
//   node tools/coach-voice.mjs --script        the same as JSON, [{ name, words }]: `words` is what the voice is given to read
//   node tools/coach-voice.mjs --take <folder> every <name>.mp3 (or .wav, .m4a) in it: trimmed, brought to one loudness, encoded and listed
//   node tools/coach-voice.mjs --check         fails if a line has no recording of its present words
//   node tools/coach-voice.mjs --register      writes their rows in docs/audio/current.csv again (--take does it by itself)
//
// It never talks to anybody: the takes are made in ElevenLabs (docs/AUDIO_PRODUCTION.md) and downloaded into a folder outside the repository.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { extname, basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url)), course = 'shore-thing';
const files = join(root, 'public/voice', course), table = join(root, 'src/coach', `${course}-recordings.ts`), ledger = join(root, 'tools/coach-voice', `${course}.json`);
const register = join(root, 'docs/audio/current.csv');
const LEVEL = -16; // LUFS, each line for itself

const bundled = await build({ stdin: { contents: `export { LINES } from './src/coach/${course}-lines'; export { clipName, voiced } from './src/coach/speech';`, resolveDir: root, loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', write: false,
  plugins: [{ name: 'words-only', setup(b) { b.onResolve({ filter: /i18n$/ }, () => ({ path: 'i18n', namespace: 'stub' })); b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const getLanguage = () => "en", label = word => word;' })); } }] });
const { LINES, clipName, voiced } = await import(`data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text).toString('base64')}`);

const wanted = new Map();
for (const [id, line] of Object.entries(LINES)) for (const family of ['keys', 'xbox', 'ps', 'switch', 'touch']) wanted.set(clipName(id, line, family), voiced(line, family));
const made = existsSync(ledger) ? JSON.parse(readFileSync(ledger, 'utf8')) : {};
const missing = [...wanted].filter(([name, words]) => made[name]?.words !== words || !existsSync(join(files, `${name}.m4a`)));
const unused = Object.keys(made).filter(name => !wanted.has(name));

const [mode, folder] = process.argv.slice(2);
if (mode === '--script') console.log(JSON.stringify(missing.map(([name, words]) => ({ name, words })), null, 1));
else if (mode === '--take') { take(folder); list(); }
else if (mode === '--register') list();
else {
  for (const [name, words] of missing) console.log(`${made[name] ? 'changed' : 'missing'}  ${name.padEnd(24)} ${words}`);
  for (const name of unused) console.log(`unused   ${name}`);
  console.log(`${wanted.size} recordings, ${missing.length} to make (${missing.reduce((n, [, words]) => n + words.length, 0)} characters), ${unused.length} unused`);
  if (mode === '--check' && (missing.length || unused.length)) process.exit(1);
}

function take(from) {
  mkdirSync(files, { recursive: true });
  for (const name of unused) { rmSync(join(files, `${name}.m4a`), { force: true }); delete made[name]; }
  for (const file of readdirSync(from).sort()) {
    const name = basename(file, extname(file)), words = wanted.get(name);
    if (!['.mp3', '.wav', '.m4a'].includes(extname(file))) continue;
    if (!words) { console.warn(`nobody says ${name}`); continue; }
    const seconds = encode(join(from, file), join(files, `${name}.m4a`));
    made[name] = { words, seconds }; console.log(`${seconds.toFixed(2)} s  ${name}`);
  }
  const names = Object.keys(made).sort();
  writeFileSync(ledger, `${JSON.stringify(Object.fromEntries(names.map(name => [name, made[name]])), null, 1)}\n`);
  writeFileSync(table, `// Written by tools/coach-voice.mjs from the files in public/voice/${course}/: seconds of each recording.\nexport const RECORDINGS: Readonly<Record<string, number>> = {\n${names.map(name => `  '${name}': ${made[name].seconds},`).join('\n')}\n};\n`);
}

/** The audio register has a row for every file, with its hash (tools/player-foley/check-rights.py). */
function list() {
  const text = readFileSync(register, 'utf8'), folder = `public/voice/${course}`, end = text.includes('\r\n') ? '\r\n' : '\n';
  const cell = value => /[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : String(value);
  const rows = Object.keys(made).sort().map(name => [`${folder}/${name}.m4a`, '', 'Dialogue', 'Block', 'Generated voice • grant unresolved', 'ElevenLabs • Jerry B - California Surfer Dude', `${folder}/NOTICE.txt`,
    made[name].words.replace(/^\[[^\]]*\] /, ''), 'Preserve dated plan and voice terms permitting commercial game distribution. Regenerate under suitable terms or recast if unavailable.', '', '', '', 'Shore Thing', '', '',
    String(made[name].seconds), 'aac', '44100', '1', createHash('sha256').update(readFileSync(join(files, `${name}.m4a`))).digest('hex')].map(cell).join(','));
  const others = text.split(end).filter(line => line && !line.startsWith(`${folder}/`));
  writeFileSync(register, [...others, ...rows, ''].join(end));
  console.log(`${rows.length} rows in docs/audio/current.csv`);
}

/** From the first sound to a tenth of a second after the last, as loud as the others. */
function encode(input, output) {
  const trim = 'silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.03:detection=peak,areverse,silenceremove=start_periods=1:start_threshold=-46dB:start_silence=0.1:detection=peak,areverse';
  const heard = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', input, '-af', `${trim},apad=pad_dur=1,ebur128`, '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const loud = Number(/Integrated loudness:\s+I:\s+(-?[\d.]+)/.exec(heard.slice(heard.lastIndexOf('Summary')))?.[1] ?? LEVEL);
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', input, '-af', `${trim},volume=${(LEVEL - loud).toFixed(2)}dB,alimiter=limit=0.8:level=false:attack=2:release=40`, '-ac', '1', '-ar', '44100', '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart', '-map_metadata', '-1', output]);
  return Math.round(Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', output], { encoding: 'utf8' })) * 100) / 100;
}

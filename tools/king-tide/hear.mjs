// King Tide's fight, played to a meter: every sound of src/boss/tideVoiceKit.ts worked out offline in Chromium, a few of the other
// bosses' beside them, and then whole scenes through the listener itself (src/boss/tideVoice.ts), as a fight would play them.
//   node tools/king-tide/hear.mjs [--only name,name] [--no-scenes] [--no-sounds] [--out folder]
// For each: length, peak, RMS over its loudest 400 ms, where its energy sits (spectral centroid), DC, the biggest step at its
// first and last sample. Writes a WAV of each, at the level the game plays it (its own bus, before the player's volume).
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), arg = name => { const i = process.argv.indexOf(name); return i < 0 ? null : process.argv[i + 1]; };
const OUT = resolve(arg('--out') ?? resolve(tmpdir(), 'king-tide-voice')), only = arg('--only')?.split(',');
/** The game's master gain. What leaves the speakers is the bus times this. */
const MASTER = .5, RATE = 44100;

// How long the fight takes over things, from where it takes it itself.
const times = await build({ entryPoints: [resolve(ROOT, 'src/boss/tideTimes.ts')], bundle: true, write: false, format: 'esm' });
const { ACT, BOUNCES, FLIGHT, ROUND } = await import(`data:text/javascript;base64,${Buffer.from(times.outputFiles[0].text).toString('base64')}`), SPAN = Object.fromEntries(Object.entries(ACT).map(([act, { span }]) => [act, span]));
const each = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1));

// The voices, with the game's sound engine taken out from under them: what they ask for is caught here.
const STUB = `export const sfx = { ctx: null, bus: null, log: [], get voice() { return this.ctx ? { ctx: this.ctx, bus: this.bus, volume: 1 } : null; }, play() {}, setLoop() {}, withGain(g, f) { return f(); },
  synth(name, make, vol = 1) { const out = this.ctx.createGain(); out.gain.value = vol; out.connect(this.bus); const t = this.ctx.currentTime, seconds = make(this.ctx, out, t); this.log.push({ name, t, seconds }); } };`;
const bundle = await build({
  stdin: { contents: `export { cue } from './src/boss/tideVoiceKit'; export { TideVoice } from './src/boss/tideVoice'; export { colossusVoice } from './src/boss/calderaVoice'; export { gorgonVoice } from './src/boss/gorgonVoice'; export { gangVoice } from './src/boss/utuVoice'; export { sfx } from './src/audio';`, resolveDir: ROOT, loader: 'ts' },
  bundle: true, write: false, format: 'iife', globalName: 'Voices', target: 'es2022',
  plugins: [{ name: 'no-engine', setup(b) { b.onLoad({ filter: /src\/audio\.ts$/ }, () => ({ contents: STUB, loader: 'js' })); } }],
});

const browser = await chromium.launch({ args: ['--mute-audio'] }), page = await browser.newPage(), errors = [];
page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.setContent('<!doctype html><title>King Tide, heard</title>');
await page.addScriptTag({ content: bundle.outputFiles[0].text });
await page.evaluate(({ RATE, SPAN }) => {
  const V = window.Voices;
  // (the shared noise starts anywhere: the same anywhere every time)
  let s = 0x2545f491; Math.random = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  const open = seconds => { const ctx = new OfflineAudioContext(1, Math.ceil(seconds * RATE), RATE); Object.defineProperty(ctx, 'state', { get: () => 'running' }); V.sfx.ctx = ctx; V.sfx.bus = ctx.destination; V.sfx.log.length = 0; return ctx; };
  const b64 = data => { const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength); let out = ''; for (let i = 0; i < bytes.length; i += 32768) out += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(out); };
  /** One sound, on its own. */
  window.sound = async (from, name, args) => {
    const run = () => { const v = V[from]; if (from === 'cue') { const c = v[name](...args); V.sfx.synth(name, (a, b, t) => c.build(a, b, t), c.vol); } else v[name](...args); };
    open(.1); run(); const said = Math.max(...V.sfx.log.map(l => l.seconds)), ctx = open(said + .5); run();
    return { said, wav: b64((await ctx.startRendering()).getChannelData(0)) };
  };
  const vec = (x = 0, y = 0, z = 0) => ({ x, y, z, distanceTo(o) { return Math.hypot(this.x - o.x, this.y - o.y, this.z - o.z); } });
  /** A scene: `beats` are [when, what it does to the scene], in order; the voice hears it sixty times a second. */
  window.scene = async (seconds, beats, beds) => {
    const ctx = open(seconds), voice = new V.TideVoice(beds), DT = 1 / 60; let deaf = false;
    const scene = { time: 0, round: 1, king: { at: vec(0, 0, -4), yaw: 0, act: 'idle', t: 0, span: 1, serial: 0, from: vec(), target: vec(), side: 1, count: 0, swing: 0, open: 'no', crown: 9, shown: true }, groms: [], stools: [], nuts: [], waves: [],
      water: { level: -.8, race: 0, deep: 0, fins: 0, front: null }, marks: [], plumb: { on: false, over: false }, events: [], rider: { at: vec(0, 1.6, 0), v: vec(), alive: true, supported: true }, band: { state: 'off' } };
    const tools = { act: (act, span = SPAN[act], more = {}) => Object.assign(scene.king, { act, span, t: 0 }, more, { serial: scene.king.serial + 1 }), say: (kind, power = 1) => scene.events.push({ kind, power, at: vec() }), hush: () => { voice.hush(); deaf = true; },
      grom: (id, act, span = 1, kind = 'grom') => { let g = scene.groms.find(x => x.id === id); if (!g) scene.groms.push(g = { id, kind, serial: 0, at: vec(id), act: 'off' }); Object.assign(g, { act, span, t: 0, serial: g.serial + 1 }); },
      stool: (id, more = {}) => { const o = scene.stools.find(x => x.id === id); if (o) Object.assign(o, more); else scene.stools.push({ id, kind: 'log', at: vec(id * 4, 2.6), state: 'whole', arcs: 0, ...more }); }, foam: heat => { scene.marks = scene.marks.filter(m => m.kind !== 'foam'); if (heat >= 0) scene.marks.push({ key: 'foam', kind: 'foam', at: vec(0, 4.8, -9), r: 4.6, heat, turn: 0 }); },
      nut: (id, state) => { let n = scene.nuts.find(x => x.id === id); if (!n) scene.nuts.push(n = { id, at: vec(), to: vec(id, 4.6) }); Object.assign(n, { state, t: 0 }); scene.marks = scene.marks.filter(m => m.key !== `nut ${id}`); if (state === 'air') scene.marks.push({ key: `nut ${id}`, kind: 'aim', at: vec(id, 4.6), r: 2.6, heat: 0, turn: 0 }); if (state === 'burst') scene.events.push({ kind: 'nutBurst', power: 1, at: vec(id, 4.6) }); },
      wave: (kind, speed, reach) => scene.waves.push({ id: scene.time + 1, kind, x: 0, z: -4, r: .5, speed, reach, hurts: true }), vec };
    const list = beats.map(([at, code]) => [at, new Function('s', 'k', 'SPAN', `with (k) { ${code} }`)]).sort((a, b) => a[0] - b[0]); let next = 0;
    const step = () => { scene.events.length = 0; scene.king.t += DT; for (const g of scene.groms) g.t += DT; for (const w of scene.waves) w.r += w.speed * DT; scene.waves = scene.waves.filter(w => w.r < w.reach);
      while (next < list.length && list[next][0] <= scene.time) list[next++][1](scene, tools, SPAN); if (!deaf) voice.hear(DT, scene); scene.time += DT; };
    for (let t = 0; t < seconds - .05; t += DT) ctx.suspend(t).then(() => { step(); ctx.resume(); });
    const wav = b64((await ctx.startRendering()).getChannelData(0));
    return { said: seconds, wav, heard: V.sfx.log.map(l => `${l.t.toFixed(2)} ${l.name}`) };
  };
}, { RATE, SPAN });

// ---- the meter -----------------------------------------------------------------------------------------------------

const db = v => 20 * Math.log10(Math.max(v, 1e-6));
function spectrum(x, from, n = 4096) {
  const re = new Float64Array(n), im = new Float64Array(n), out = new Float64Array(n / 2); let lanes = 0;
  for (let start = from; start + n <= x.length; start += n / 2) {
    for (let i = 0; i < n; i++) { re[i] = x[start + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / n)); im[i] = 0; }
    for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; } }
    for (let len = 2; len <= n; len <<= 1) for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) { const a = -2 * Math.PI * k / len, c = Math.cos(a), d = Math.sin(a), p = i + k, q = p + len / 2, r = re[q] * c - im[q] * d, m = re[q] * d + im[q] * c; re[q] = re[p] - r; im[q] = im[p] - m; re[p] += r; im[p] += m; }
    for (let i = 0; i < n / 2; i++) out[i] += re[i] ** 2 + im[i] ** 2; lanes++;
  }
  return lanes ? out : null;
}
function measure(x, said) {
  let peak = 0, sum = 0, all = 0; for (const v of x) { peak = Math.max(peak, Math.abs(v)); sum += v; all += v * v; }
  const size = Math.round(RATE * .4); let run = 0, best = 0; for (let i = 0; i < x.length; i++) { run += x[i] ** 2; if (i >= size) run -= x[i - size] ** 2; best = Math.max(best, run / Math.min(size, x.length)); }
  let end = x.length - 1; while (end > 0 && Math.abs(x[end]) < .001) end--;
  let first = 0; while (first < x.length && Math.abs(x[first]) < 1e-5) first++;
  const s = spectrum(x, 0); let num = 0, den = 0, low = 0; if (s) for (let i = 1; i < s.length; i++) { const hz = i * RATE / 4096, a = Math.sqrt(s[i]); num += hz * a; den += a; } let power = 0; if (s) for (let i = 1; i < s.length; i++) { power += s[i]; if (i * RATE / 4096 < 150) low += s[i]; }
  // As an ear has it (A-weighted), over the loudest 400 ms: what counts on a small speaker, and beside another boss.
  let at = 0, most = -1; for (let i = 0; i < x.length; i += size >> 2) { let k = 0; for (let j = i; j < Math.min(x.length, i + size); j++) k += x[j] ** 2; if (k > most) { most = k; at = i; } }
  const cut0 = x.slice(at, at + size), e = spectrum(cut0.length < 4096 ? Float32Array.from({ length: 4096 }, (_, i) => cut0[i] ?? 0) : cut0, 0); let ear = 0, plain = 0;
  for (let i = 1; i < e.length; i++) { const f2 = (i * RATE / 4096) ** 2, w = 12194 ** 2 * f2 * f2 / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2)) * 1.2589; ear += e[i] * w * w; plain += e[i]; }
  // A click: a jump from one sample to the next that nothing around it explains. At the start, over the first half millisecond; at the end, what is left when it is let go; in the middle, far over its neighbours.
  let start = 0; for (let i = first; i < Math.min(first + 22, x.length); i++) start = Math.max(start, Math.abs(x[i] - (x[i - 1] ?? 0)));
  let cut = 0; const stop = Math.min(x.length - 1, Math.round((said + .15) * RATE)); for (let i = stop - 4; i < stop + 4 && i < x.length; i++) cut = Math.max(cut, Math.abs(x[i] ?? 0));
  // ...and anywhere: one sample's jump that is many times what the forty before it and after it do.
  let clicks = 0; const d = new Float32Array(x.length); for (let i = 1; i < x.length; i++) d[i] = Math.abs(x[i] - x[i - 1]);
  for (let i = 42; i < x.length - 42; i++) if (d[i] > .05) { let near = 0; for (let j = 2; j <= 41; j++) near += d[i - j] ** 2 + d[i + j] ** 2; if (d[i] > 9 * Math.sqrt(near / 80) && d[i] > 3 * Math.max(d[i - 1], d[i + 1])) clicks++; }
  return { clicks, seconds: end / RATE, said, peak, loud: Math.sqrt(best), rms: Math.sqrt(all / x.length), dc: sum / x.length, centroid: den ? num / den : 0, low: power ? low / power : 0, ear: Math.sqrt(best * (plain ? ear / plain : 0)), start, cut };
}
function wav(name, x) {
  const n = x.length, data = Buffer.alloc(44 + n * 2); data.write('RIFF', 0); data.writeUInt32LE(36 + n * 2, 4); data.write('WAVEfmt ', 8); data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22);
  data.writeUInt32LE(RATE, 24); data.writeUInt32LE(RATE * 2, 28); data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34); data.write('data', 36); data.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i] * MASTER)) * 32767), 44 + i * 2);
  writeFileSync(resolve(OUT, `${name}.wav`), data);
}
const floats = text => { const raw = Buffer.from(text, 'base64'); return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)); };
let bad = 0; const rows = [];
function report(name, r, from) {
  const x = floats(r.wav), m = measure(x, r.said), wrong = [];
  if (!x.every(Number.isFinite)) wrong.push('NOT A NUMBER'); if (m.peak * MASTER > 1) wrong.push(`CLIPS ${(m.peak * MASTER).toFixed(2)}`); if (m.clicks) wrong.push(`CLICKS ${m.clicks}`); if (Math.abs(m.dc) > .003) wrong.push(`DC ${m.dc.toFixed(4)}`);
  if (from !== 'scene') { if (m.start > .12) wrong.push(`START ${m.start.toFixed(3)}`); if (m.cut > .002) wrong.push(`CUT ${m.cut.toFixed(4)}`); if (m.seconds > m.said + .1) wrong.push(`LONGER THAN IT SAYS ${m.seconds.toFixed(2)}`); if (m.peak < .003) wrong.push('SILENT'); }
  if (name === 'scene-death') { let left = 0; for (let i = Math.round(4.3 * RATE); i < x.length; i++) left = Math.max(left, Math.abs(x[i])); if (left > .001) wrong.push(`NOT HUSHED ${left.toFixed(4)}`); }
  if (from === 'cue' || from === 'scene') bad += wrong.length ? 1 : 0;
  wav(name, x); rows.push({ name, from, ...m, wrong });
  console.log(`${name.padEnd(26)}${m.said.toFixed(2).padStart(6)} s ${m.seconds.toFixed(2).padStart(6)}  peak ${m.peak.toFixed(2)}  loudest ${db(m.loud).toFixed(1).padStart(6)} dB  to an ear ${db(m.ear).toFixed(1).padStart(6)} dB  all ${db(m.rms).toFixed(1).padStart(6)} dB  centre ${m.centroid.toFixed(0).padStart(5)} Hz  under 150 Hz ${(m.low * 100).toFixed(0).padStart(3)} %  ${wrong.join('  ')}`);
}

/** [file name, whose, sound, arguments] */
const SOUNDS = [
  ['other-luke-slam', 'colossusVoice', 'slam', []], ['other-luke-roar', 'colossusVoice', 'roar', []], ['other-luke-grunt', 'colossusVoice', 'grunt', []], ['other-luke-splash', 'colossusVoice', 'splash', []], ['other-luke-stung', 'colossusVoice', 'stung', []],
  ['other-petra-bite', 'gorgonVoice', 'bite', []], ['other-petra-shriek', 'gorgonVoice', 'shriek', []], ['other-petra-windup', 'gorgonVoice', 'windup', [1.2]], ['other-petra-splash', 'gorgonVoice', 'splash', []], ['other-petra-pop', 'gorgonVoice', 'pop', [4]], ['other-petra-squeal', 'gorgonVoice', 'squeal', []], ['other-petra-thud', 'gorgonVoice', 'thud', []],
  ['other-utu-slam', 'gangVoice', 'slam', []], ['other-utu-roar', 'gangVoice', 'roar', ['brute']], ['other-utu-grunt', 'gangVoice', 'grunt', ['brute']], ['other-utu-hit', 'gangVoice', 'hit', []], ['other-utu-blast', 'gangVoice', 'blast', []],
  ['boom-1.0', 'cue', 'boom', [1, 1]], ['boom-0.6', 'cue', 'boom', [.6, 1.18]], ['boom-0.3', 'cue', 'boom', [.3, 1.3]], ...each(BOUNCES, n => [`bounce-${n}`, 'cue', 'bounce', [n, BOUNCES]]), ['seat', 'cue', 'seat', []], ['dull', 'cue', 'dull', []],
  ['pat-4', 'cue', 'pat', [4]], ['pat-3', 'cue', 'pat', [3]], ['pat-2', 'cue', 'pat', [2]], ['pat-1', 'cue', 'pat', [1]], ['boom-far', 'cue', 'farBoom', []], ['pip', 'cue', 'pip', []],
  ['king-snore', 'cue', 'snore', []], ['king-yawn', 'cue', 'yawn', [1.3]], ['king-horn', 'cue', 'horn', [1.25]], ['king-horn-short', 'cue', 'horn', [.5]], ['king-heave', 'cue', 'heave', [SPAN.slamUp]], ['king-heave-again', 'cue', 'heave', [1.45, true]], ['king-wind', 'cue', 'wind', [1.1]], ['king-fill', 'cue', 'fill', [SPAN.boomUp]], ['king-fill-short', 'cue', 'fill', [.5]], ['king-squat', 'cue', 'squat', [1.05]], ['king-hup', 'cue', 'hup', []], ['king-hah', 'cue', 'hah', []], ['king-hold', 'cue', 'hold', [SPAN.lobUp]], ['king-hold-two', 'cue', 'hold', [SPAN.lobUp, true]],
  ['king-oof', 'cue', 'oof', [1]], ['king-tug-1', 'cue', 'tug', [0]], ['king-tug-3', 'cue', 'tug', [2]], ['king-freed', 'cue', 'freed', []], ['king-ow-1', 'cue', 'ow', [0]], ['king-ow-9', 'cue', 'ow', [8]], ['king-giddy', 'cue', 'giddy', []], ['king-sulk', 'cue', 'sulk', []], ['king-toe', 'cue', 'toe', []], ['king-hm', 'cue', 'hm', [1]], ['king-smug', 'cue', 'smug', []], ['king-wheeze', 'cue', 'wheeze', [0]],
  ['king-dropped', 'cue', 'dropped', [SPAN.dropped]], ['king-topple', 'cue', 'topple', [SPAN.topple]], ['king-swept', 'cue', 'swept', [3.6]], ['king-hm-far', 'cue', 'farHm', []], ['king-gargle', 'cue', 'gargle', [.7]], ['king-rimshot', 'cue', 'rimshot', []],
  ['slam', 'cue', 'slam', [1]], ['wedge', 'cue', 'wedge', []], ['sweep-early', 'cue', 'sweep', [ROUND, ROUND * .38]], ['sweep-late', 'cue', 'sweep', [ROUND, ROUND * .62]], ['whoosh', 'cue', 'whoosh', [1]], ['whistle', 'cue', 'whistle', [.7]], ['land-sand', 'cue', 'land', [1, false]], ['land-water', 'cue', 'land', [1, true]], ['thud-1', 'cue', 'thud', [1]], ['thud-2', 'cue', 'thud', [2]], ['thud-3', 'cue', 'thud', [3]], ['squeeze', 'cue', 'squeeze', [1.5]], ['squeeze-pop', 'cue', 'squeezed', []], ['kick', 'cue', 'kick', []],
  ['fling', 'cue', 'fling', [1]], ['sink', 'cue', 'sink', [1]], ['plunge', 'cue', 'plunge', [1]], ['bob', 'cue', 'bob', []], ['up-sand', 'cue', 'up', [false]], ['up-water', 'cue', 'up', [true]], ['knock', 'cue', 'knock', []], ['break', 'cue', 'break', []], ['cork', 'cue', 'cork', []], ['skip', 'cue', 'skip', [0]], ['nut', 'cue', 'nut', [FLIGHT]], ['nut-second', 'cue', 'nut', [FLIGHT, true]], ['crack', 'cue', 'crack', []], ['splash-0.4', 'cue', 'splash', [.4]], ['splash-1.2', 'cue', 'splash', [1.2]], ['sand', 'cue', 'sand', [.75, .25]], ['swell', 'cue', 'swell', [1.6, .7]], ['pour', 'cue', 'pour', [1.2]], ['bubbles', 'cue', 'bubbles', [9, 1]],
  ['tide-in-1', 'cue', 'tideIn', [1]], ['tide-in-2', 'cue', 'tideIn', [2]], ['tide-in-3', 'cue', 'tideIn', [3]], ...each(BOUNCES, n => [`tide-out-${n}`, 'cue', 'tideOut', [n, BOUNCES]]),
  ['grom-squeak', 'cue', 'squeak', [1]], ['grom-climb', 'cue', 'climb', [1]], ['grom-hop', 'cue', 'hop', [1, true]], ['grom-step', 'cue', 'hop', [1, false]], ['grom-ready', 'cue', 'ready', [.8, 1, false]], ['urchin-ready', 'cue', 'ready', [.8, 1, true]], ['grom-lunge', 'cue', 'lunge', [1]], ['grom-dizzy', 'cue', 'dizzy', [1]], ['grom-whee', 'cue', 'whee', [1]], ['grom-spun', 'cue', 'spun', [1]], ['grom-flat', 'cue', 'flat', [1]], ['grom-yelp', 'cue', 'yelp', [1]], ['grom-gulp', 'cue', 'gulp', []], ['grom-giggle', 'cue', 'giggle', [1]], ['band-rolling', 'cue', 'rolling', [1.6]], ['band-drop', 'cue', 'bandDrop', [true]],
  ...each(9 + BOUNCES, n => [`chime-${String(n).padStart(2, '0')}`, 'cue', 'chime', [n - 1]]), ['open', 'cue', 'open', []], ['tick', 'cue', 'tick', []], ['crown-off', 'cue', 'crownOff', []],
  ['surf', 'cue', 'surf', [.35]], ['rush-slow', 'cue', 'rush', [.55]], ['rush-fast', 'cue', 'rush', [1]], ['wash-near', 'cue', 'wash', [1]], ['wash-far', 'cue', 'wash', [.2]], ['surf-slap', 'cue', 'slap', []], ['gull', 'cue', 'gull', [4]], ['band-bottle', 'cue', 'bottle', [196]], ['band-clack', 'cue', 'clack', []], ['band-halyard', 'cue', 'halyard', [1]], ['band-buoy', 'cue', 'buoy', []],
];

/** [file name, seconds, beds?, what happens]: about as the encounter will have it. */
const SCENES = [
  ['scene-opening', 8, true, [[0, "s.king.t = 0; act('heap', 9); grom(1, 'idle')"], [.9, "grom(1, 'perch'); say('pat', .4)"], [1.4, "say('pat', .4)"], [1.9, "say('pat', .4)"], [2.2, "act('wake', 1.4); grom(1, 'tossed')"], [3.6, "act('sitUp', .5)"], [4.1, "act('sitBoom', .6); say('boom'); wave('sand', 16, 3.4)"], [4.7, "act('rise', 1)"], [5.7, "act('idle', 1)"], [6, "act('squeeze', 1.7)"], [7.16, "say('squeezePop')"]]],
  ['scene-slam-and-spin', 9, true, [[.4, "act('sweepUp', 1.1)"], [1.5, "act('sweep', .8); say('whoosh')"], [2.4, "act('slamUp', 1.45)"], [3.85, "act('slam', .4); say('slam'); say('wedge')"], [4.25, "act('wedged', 3); s.king.open = 'belly'"], [6.4, "s.king.open = 'no'; act('spun', 1.1); say('boom', .9); s.king.crown--; say('hit'); say('crownOff')"], [7.5, "act('boomUp', 1.1)"], [8.6, "act('boom', .5); say('boom'); wave('sand', 16, 12)"]]],
  // (the first blow does not stick: straight up for the next; and that does)
  ['scene-two-blows', 6, true, [[.2, "act('slamUp', 1.45)"], [1.65, "act('slam'); say('slam')"], [1.77, "say('kick', .65); say('kick', .65); say('throw', .65)"], [1.85, "act('slamUp', 1.45)"], [3.3, "act('slam'); say('slam'); say('wedge')"], [3.42, "say('kick', .65); say('throw', .65)"], [3.5, "act('wedged', 2.9); s.king.open = 'belly'"]]],
  ['scene-three-leaps', 11, true, [[0, "s.round = 2; s.water.level = 1.8; s.water.deep = 1; s.king.crown = 4"], [.3, "act('pat', .45, { count: 3 }); say('pat')"], [.75, "act('pat', .45, { count: 2 }); say('pat')"], [1.2, "act('pat', .45, { count: 1 }); say('pat')"],
    ...[1.65, 3.55, 5.45].flatMap(t => [[t, "act('crouch', .9)"], [t + .9, "act('leap', .85)"], [t + 1.4, "say('sink')"], [t + 1.75, `act('land', .3); say('land'); say('plunge')${t > 5 ? "; s.king.open = 'crown'" : ''}`], [t + 1.87, "say('kick', .8); say('kick', .8); say('throw', .8); grom(1, 'tossed'); say('gromYelp', .5)"]]),
    [7.5, "act('winded', 3); s.plumb.on = true; s.plumb.over = true"], [9.2, "s.king.open = 'no'; s.plumb.on = false; act('crowned', 1); s.king.crown--; say('throw', .8); say('hit'); say('crownOff')"], [10.2, "act('flounder', .8); say('break'); say('splash')"]]],
  ['scene-tide-comes-in', 8, true, [[0, "s.round = 2; act('sit', .8)"], ...[1, 2.4, 3.8].flatMap((t, i) => [[t, "act('sitUp', .6)"], [t + .6, `act('sitBoom', .8, { count: ${i + 1} }); say('boom'); say('tideIn'); s.water.level = ${[-.1, .9, 1.8][i]}`]]), [5, "grom(2, 'gulped', 1); say('gulp')"], [5.2, "act('idle', 1)"]]],
  ['scene-race', 14, true, [[0, "s.round = 3; s.water.level = 3; s.water.race = 2.2; s.water.deep = 1; s.king.crown = 2; stool(0); act('sitBoom', .5, { count: 3 }); say('boom'); say('tideIn')"], [.5, "act('throne'); stool(0, { arcs: 1 })"],
    [1.1, "act('lobUp', SPAN.lobUp, { count: 1 }); nut(1, 'held')"], [1.9, "act('lob', SPAN.lob, { side: -1, count: 0 }); say('whoosh', .5); nut(1, 'air')"], [1.9 + FLIGHT, "nut(1, 'burst')"],
    // (a pair: one lift, two throws)
    [4, "act('lobUp', SPAN.lobUp, { count: 2 }); nut(1, 'held'); nut(2, 'held')"], [4.8, "act('lob', SPAN.lob, { side: -1, count: 1 }); say('whoosh', .5); nut(1, 'air')"], [5.25, "act('lob', SPAN.lob, { side: 1, count: 0 }); say('whoosh', .5); nut(2, 'air')"], [4.8 + FLIGHT, "nut(1, 'burst')"], [5.25 + FLIGHT, "nut(2, 'burst')"],
    [6.4, "act('peek'); say('sink')"], [7.6, "say('spunOut'); act('dropped', SPAN.dropped, { count: 2 }); stool(0, { arcs: 0 })"], [8.1, "say('skip')"], [8.2, "say('skip')"], [8.25, "act('thud', SPAN.thud, { count: 2 }); say('thud'); s.king.crown--; say('hit'); say('crownOff'); say('throw', 1.1); say('splash', .7)"],
    [8.65, "foam(1)"], [9.75, "act('throne')"], [11, "say('throw', .58); say('splash')"], [12.6, "foam(-1); stool(0, { arcs: 1 })"]]],
  // (surf over the rock through the flood: further off, near enough for it to be orange, and on it)
  ['scene-surf', 9, true, [[0, "s.round = 2; s.water.level = 1.8; s.water.deep = 1; foam(0)"], [2, 'foam(.3)'], [3.2, 'foam(.7)'], [4.4, 'foam(1)'], [5.4, "say('throw', .58); say('splash')"], [6.4, 'foam(.4)'], [7.2, 'foam(0)']]],
  ['scene-belly-up', 16, true, [[0, "s.round = 4; s.water.level = 3; s.water.race = 2.8; s.king.crown = 0; act('topple')"], [1.4, "act('afloat', 9); say('splash', 1.3); s.king.open = 'navel'"], [2.6, "act('floatUp', .6)"], [3.2, "act('floatBoom', .4); say('boom'); wave('swell', 12, 16)"], [3.6, "act('afloat', 9)"],
    ...each(BOUNCES, n => { const t = [0, 4.2, 6.8, 8, 10.4, 11.6][n] ?? 11.6 + n; return [[t, `act('bounced', SPAN.bounced, { count: ${n} }); say('throw', .85); say('hit'); say('boom', ${1 + n / 10}); say('tideOut', ${n / BOUNCES}); s.king.open = 'no'${n === BOUNCES ? '; s.water.race = 0' : ''}`], ...(n === BOUNCES ? [[t + .5, "act('swept')"]] : [[t + (n % 2 ? 1.6 : .3), "s.king.open = 'navel'"], [t + (n % 2 ? 1.3 : .9), "act('afloat', 9)"]])]; }).flat()]],
  ['scene-ending', 9, true, [[0, "s.round = 4; s.king.crown = 0; act('marooned', 9)"], [1, "say('boom', .3)"], [3, "s.band.state = 'rolling'; say('bandDrop')"], [4.6, "s.band.state = 'worn'; say('bandDrop'); grom(3, 'heir', 3)"], [6.4, "say('pip')"]]],
  // (crushed by the last of his leaps: the bell for what is open now is not for him)
  ['scene-crushed', 4, true, [[0, "s.round = 2; s.water.level = 1.8; act('leap', .9)"], [.9, "act('land'); say('land'); say('plunge'); s.king.open = 'crown'"], [.92, "s.rider.alive = false"], [1.2, "act('laugh'); s.king.open = 'no'"]]],
  ['scene-death', 5, true, [[0, "s.round = 2; s.water.level = 1.8; grom(1, 'idle'); grom(2, 'idle')"], [1, "act('land', .3); say('land')"], [1.02, "s.rider.alive = false; say('splash', .5)"], [1.5, "act('laugh', 1.6); grom(1, 'cheer', 2); grom(2, 'cheer', 2)"], [4, "hush()"]]],
];

mkdirSync(OUT, { recursive: true });
if (!process.argv.includes('--no-sounds')) for (const [name, from, sound, args] of SOUNDS) if (!only || only.some(o => name.startsWith(o))) report(name, await page.evaluate(([f, s, a]) => window.sound(f, s, a), [from, sound, args]), from);
if (!process.argv.includes('--no-scenes')) for (const [name, seconds, beds, beats] of SCENES) if (!only || only.some(o => name.startsWith(o))) { const r = await page.evaluate(([n, b, d]) => window.scene(n, b, d), [seconds, beats, beds]); report(name, r, 'scene'); if (process.argv.includes('--heard')) console.log('   ' + r.heard.join('\n   ')); }
await browser.close();
if (rows.length > 40) { const mean = (list, key) => list.reduce((s, r) => s + db(r[key]), 0) / list.length, others = rows.filter(r => r.name.startsWith('other-')), his = rows.filter(r => r.from === 'cue'); console.log(`\nthe others' ${others.length}: peak ${mean(others, 'peak').toFixed(1)} dB, loudest ${mean(others, 'loud').toFixed(1)} dB, to an ear ${mean(others, 'ear').toFixed(1)} dB\nhis ${his.length}: peak ${mean(his, 'peak').toFixed(1)} dB, loudest ${mean(his, 'loud').toFixed(1)} dB, to an ear ${mean(his, 'ear').toFixed(1)} dB`); }
for (const e of errors) console.log('ERROR', e);
console.log(`${rows.length} sounds in ${OUT}; ${bad} of his with something wrong with it`);
process.exitCode = bad || errors.length ? 1 : 0;

// The Utu Boys' engines, and the slab on the road: three loops, worked out from what makes the noise and written as WAV.
//   node tools/utu-boys/engines.mjs
// -> public/sfx/utu-boys/{twin,eight,drag}.wav
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), OUT = resolve(ROOT, 'public/sfx/utu-boys');
const RATE = 22050, SECONDS = 2, N = RATE * SECONDS;
let seed = 0x3ad8f1c7;
const random = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };

/** A pass of a filter twice round the loop, so its end runs into its start. */
const round = (x, step) => { let y = x; for (let pass = 0; pass < 2; pass++) { const out = new Float32Array(N); for (let i = 0; i < N; i++) out[i] = step(x[i]); y = out; } return y; };
const low = (x, hz) => { const k = 1 - Math.exp(-2 * Math.PI * hz / RATE); let s = 0; return round(x, v => s += (v - s) * k); };
const high = (x, hz) => { const l = low(x, hz); return x.map((v, i) => v - l[i]); };
const band = (x, hz, q) => { const w = 2 * Math.PI * hz / RATE, a = Math.sin(w) / (2 * q), c = Math.cos(w), n = 1 + a; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return round(x, v => { const y = (a * v - a * x2 + 2 * c * y1 - (1 - a) * y2) / n; x2 = x1; x1 = v; y2 = y1; y1 = y; return y; }); };
const mix = (...parts) => { const out = new Float32Array(N); for (const [x, k] of parts) for (let i = 0; i < N; i++) out[i] += x[i] * k; return out; };
const drive = (x, k) => x.map(v => Math.tanh(v * k));
const hiss = () => Float32Array.from({ length: N }, () => random() * 2 - 1);

/** One cylinder after another: `fires` are the turns of the crank's cycle each lets go at, how loud, and how high. */
function engine(cycles, fires, { drop, body, ring, crack }) {
  const x = new Float32Array(N), T = SECONDS / cycles;
  for (let c = 0; c < cycles; c++) for (const [at, loud, pitch] of fires) {
    const t0 = (c + at + (random() - .5) * .012) * T, k = loud * (.9 + .2 * random()), from = Math.round(t0 * RATE), span = Math.min(N, Math.round(RATE * .16));
    for (let i = 0; i < span; i++) {
      const t = i / RATE, f = body * pitch * (1 + drop * Math.exp(-t * 60)), n = (random() * 2 - 1) * Math.exp(-t * crack);
      x[(from + i + N) % N] += k * (Math.sin(2 * Math.PI * f * t) * Math.exp(-t * ring) + n * .4) * Math.min(1, i / 12);
    }
  }
  return x;
}

function save(name, x, peak) {
  let top = 0; for (const v of x) top = Math.max(top, Math.abs(v));
  const data = Buffer.alloc(44 + N * 2); data.write('RIFF', 0); data.writeUInt32LE(36 + N * 2, 4); data.write('WAVEfmt ', 8); data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22);
  data.writeUInt32LE(RATE, 24); data.writeUInt32LE(RATE * 2, 28); data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34); data.write('data', 36); data.writeUInt32LE(N * 2, 40);
  let sum = 0; for (let i = 0; i < N; i++) { const v = x[i] / top * peak; sum += v * v; data.writeInt16LE(Math.round(v * 32767), 44 + i * 2); }
  mkdirSync(OUT, { recursive: true }); writeFileSync(resolve(OUT, `${name}.wav`), data);
  console.log(`${name}.wav  ${(data.length / 1024).toFixed(0)} KB  rms ${(20 * Math.log10(Math.sqrt(sum / N))).toFixed(1)} dB`);
}

// A big V-twin: two cylinders forty-five degrees apart, so one is close on the other's heels and then there is a gap.
{ const x = engine(26, [[0, 1, 1], [.4375, .82, 1.13]], { drop: .9, body: 62, ring: 34, crack: 70 }); save('twin', low(drive(mix([x, 1], [band(x, 240, 1.4), .9], [high(low(x, 2400), 500), .6]), .7), 3200), .85); }
// A V8 with the two banks out of step: it burbles.
{ const order = [1, .55, 1, 1, .55, 1, .55, .55], x = engine(20, order.map((k, i) => [i / 8, k, 1 + (i % 3) * .06]), { drop: .7, body: 74, ring: 62, crack: 95 }), whine = Float32Array.from({ length: N }, (_, i) => Math.sin(2 * Math.PI * (640 * i / RATE + .6 * Math.sin(2 * Math.PI * 5 * i / RATE)))); save('eight', low(drive(mix([x, 1], [band(x, 190, 1.2), 1], [high(low(x, 2600), 600), .55], [whine, .035]), .5), 3400), .85); }
// Four tonnes of concrete on tarmac.
{ const n = hiss(), lumps = low(hiss(), 9), gate = low(hiss(), 34); const grind = mix([band(n, 210, 1.1), 1.6], [band(n, 520, 1.6), .9], [band(n, 1300, 1.2), .5], [low(n, 90), 2.2]); save('drag', drive(grind.map((v, i) => v * (.55 + 26 * Math.abs(lumps[i]) + 5 * Math.abs(gate[i]))), 1.1), .8); }

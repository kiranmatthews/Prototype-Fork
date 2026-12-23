// 03 The Swell: the sand rolls like the sea. Three waves, and behind each one a stream: 4, 6, 8 m. Pop on the face of the wave and fly high, or at the lip and stay low; both clear it.
import { rect } from '../kit.mjs'; import { sweep, terrace, farBank } from '../shorekit.mjs';
const LOW = 1.6, ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, dip = (f, a, L = 14, d = 1.35) => f <= a || f >= a + L ? 0 : -d * .5 * (1 - Math.cos((f - a) / L * Math.PI * 2));
export const WAVES = [17, 47, 79], STREAMS = [[37, 41], [67, 73], [99, 107]];
export default S => {
  const h0 = S.F.h;
  S.floor('Porch end', rect(0, 4, -5, 1.7), { h: h0, depth: .55, pal: 'deck', under: true }); S.floor('Under the porch end', rect(0, 4, -5, .9), { h: h0 - .5, bottom: -1, pal: ['#5a4632', '#4a3a2a', '#1d1712'], edgeGrinding: false });
  sweep(S, 'Slipway', 4, 16, f => h0 + (LOW - h0) * ease((f - 4) / 12), 'deck', { step: .8 });
  let at = 16; WAVES.forEach((w, i) => { const [a, b] = STREAMS[i], from = i ? at + 2.4 : at; sweep(S, 'Rolling sand ' + (i + 1), from, a, f => LOW + dip(f, w), 'sand', { step: .7 }); S.inlet('Stream ' + (i + 1), a, b, { bed: .5, water: .8 }); farBank(S, b, LOW); at = b; }); // the far banks are boxes: a rider who drops in clambers out
  terrace(S, 'Soft sand', at + 2.4, S.len, LOW, ['#e9cf98', '#b98d56', '#4c4034'], { beachSand: true }); for (let f = at + 3.6; f < S.len - 2; f += 2.6) S.sheet('ripple', [[f, -4.6], [f + .35, -4.6], [f + 1.1, 1.5], [f + .75, 1.5]], LOW + .02, '#dcbf86', { castShadow: false });
  // two stacks in the troughs, smashed at speed; one full stop at the end
  for (const f of [WAVES[1] + 7.4, WAVES[2] + 7.4]) S.crates([[f, 0, LOW - 1.35], [f, 0, LOW - 1.35 + 1.152]]); S.crates([[119, 0, LOW], [120.2, 0, LOW]]);
  S.fruitLine([5, 0, h0 - .1], [15, 0, LOW + .1], 3); S.fruitArc([36.5, 0, LOW], [45, 0, LOW], 2, 3); S.fruitArc([58, 0, LOW - .3], [78, 0, LOW], 4, 5); S.fruitArc([90, 0, LOW - .3], [112, 0, LOW], 4, 5);
};
export const board = true;
const ride = (B, pops, o = {}) => { B.mount({ keep: true }); const log = []; for (const p of pops) { B.to(p, 0, { hold: { jumpHeld: true }, floor: -2 }); const v = B.ctx.p.speed; B.step(B.dir(1, 0)); let top = B.h; for (let i = 0; i < 240; i++) { B.step({ ...B.dir(1, 0), ...(i > 4 && o.keep !== false ? { jumpHeld: B.ctx.p.grounded } : {}) }); top = Math.max(top, B.h); if (B.ctx.p.grounded && i > 3) break; } log.push(`v${v.toFixed(0)} f${B.f.toFixed(0)} top${top.toFixed(1)}`); if (B.h < 1.2 && !WAVES.some(w => B.f > w && B.f < w + 14)) B.fail('in the stream'); } return log.join(', '); };
export const LOWLINE = STREAMS.map(q => q[0] - .7), HIGHLINE = [WAVES[0] + 11.6, WAVES[1] + 11.6, WAVES[2] + 11.6];
export const run = B => { const s = ride(B, LOWLINE); B.to(123, 0, { hold: {} }); return s; };
export const plays = {
  'low line': B => { B.place(1, 0, 3.4); return run(B) + ` end v${B.ctx.p.speed.toFixed(1)}`; },
  'high line': B => { B.place(1, 0, 3.4); const s = ride(B, HIGHLINE); B.to(123, 0); return s + ` end v${B.ctx.p.speed.toFixed(1)}`; },
  'middle line': B => { B.place(1, 0, 3.4); const s = ride(B, STREAMS.map(q => q[0] - 5)); B.to(123, 0); return s; },
  'cruise, no charge': B => { B.place(1, 0, 3.4).mount(); for (const [a] of STREAMS) { B.to(a - .8, 0, { floor: -2 }); B.step({ ...B.dir(1, 0), jumpHeld: true }); B.step({ ...B.dir(1, 0), jumpHeld: true }); for (let i = 0; i < 200; i++) { B.step(B.dir(1, 0)); if (B.ctx.p.grounded && i > 3) break; } } B.to(123, 0); return 'ok'; },
  'on foot': B => { B.place(1, 0, 3.4); B.to(30, 0).tap(37, 42.6, 0, 1.6, { hold: 26 }).to(51, 0).double(52.2, 58, 0, 1.2, { top: undefined }).to(62, 0).double(67, 74.6, 0, 1.6).to(83, 0).double(84.2, 90, 0, 1.2, { top: undefined }).to(94, 0).double(99, 108.4, 0, 1.6, { glide: true }).to(116, 0).double(117.8, 122.6, 0, 1.6); return `grabs ${B.grabs ?? 0}`; },
  'rider falls in and rides on': B => { B.place(26, 0, 1.5).mount(); B.to(42.4, 0, { most: 400 }); if (!B.ctx.p.freeSkate) B.fail('lost the board'); B.to(50, 0); return 'ok'; },
};

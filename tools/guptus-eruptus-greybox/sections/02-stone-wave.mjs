// A wave runs up a causeway of basalt at exactly his running pace. He stays on its crest; from the trough the next column is a wall. Then the tune, as five missing columns.
import { BEATS, KNOCKS, LEAPS } from './tune.mjs';
import { range } from '../kit.mjs';
import { river } from '../look.mjs';
export const title = 'The stone wave';
export function lay(line) { line.go(28.8, { rise: 6.1 }).mark('kerb').go(72, { rise: 14 }); }

const KEY = 3.6, KEYS = 28, SLOPE = .2, FOOT = -.5, STROKE = 1.5; // each key's length, how many, metres up per metre, the first key's middle height over the beach, metres up and down
const CREST = 2.09, PACE = 9;                                       // the crest passes s = 0 at that moment of the bar and runs on at his pace
const mid = s => FOOT + SLOPE * s, low = s => mid(s) - STROKE - .1, missing = LEAPS.slice(0, 5).map(d => 28.8 + d + 14.4), DRY = '#6a6f8c';
export function draw(c) {
  const kerb = c.m('kerb'), end = kerb + 72, fire = missing[1] + 2 * KEY, gone = i => missing.some(s => Math.abs(i * KEY - s) < .1);
  range(0, KEYS - 1, 1).filter(i => !gone(i)).forEach(i => { const s = (i + .5) * KEY; c.mover(`Key ${i + 1}`, s, { w: 6, l: KEY - .04, thick: 9, y: mid(s), amp: STROKE, at: CREST + s / PACE, ...BEATS }); });
  // The first eight run over a dry trench: there he may stumble as often as he likes. The kerb is the conductor: only the crest carries him over it.
  c.floor('Trench under the dry keys', 0, kerb, { w: 10, y: low(0), thick: 1, color: DRY, edgeGrinding: false });
  c.block('Kerb', kerb - .15, { w: 6, deep: .3, y: -6, h: 6 + mid(kerb) + .4 * STROKE, edgeGrinding: false });
  // Behind it the columns stand in the bed of a stream. Whoever misses one of the first two leaps stands on dry stone, where the next key fetches him once a bar. Under the last three it burns.
  const bed = (nm, a, b, under, extra) => c.plank(nm, a, b, { y: low(a) - under, to: low(b) - under, ...extra }), scenery = { solid: false, solidSides: undefined };
  bed('Dry bed', kerb, fire, .06, { w: 10, thick: 7, color: DRY, ...scenery }); bed('Bed of the lava', fire, end, .4, { w: 12, thick: 7, color: c.C.rock, ...scenery });
  for (const [i, s] of missing.slice(0, 2).entries()) bed(`Dry floor in gap ${i + 1}`, s - 1.2, s + KEY + 1.2, 0, { w: 5.9, thick: 1, color: DRY, edgeGrinding: false });
  c.put(...river('Lava under the wave', range(end, fire, -7).concat(fire).map(s => [...c.p(s, 0, { y: low(s) + .1 }), 10])));
  for (const s of range(fire + .9, end - .9, 1.8)) c.pit('Lava under the keys', s - .9, s + .9, { w: 12, y: mid(s) - .75 * STROKE - .25, seen: false });
  c.voice(62, KNOCKS(CREST + missing[0] / PACE)); // on the crest he leaps as he hears them
  c.boxes(-4.4, 'www', { u: -3.2, along: true, nm: 'While he watches the wave' });
  c.side(-1.9, 103, { w: 14, low: -4, high: 34, nm: 'The page, lower line' }); // (its guides open where the next scene's ledge begins)
  c.lens('The page, lower line', c.around(-46, 158, { side: 44, low: 26, high: 57 }), 16, { tilt: 12, back: 28, fov: 46, lead: .2 });
}
export const legs = [
  {
    name: 'The wave', from: -8, flow: true, *go(r) {
      if (r.all) { yield* r.stop(-5.6, { u: -1.8 }); yield* r.spin({ boxes: 3, to: -2, u: -3, by: 4 }); yield* r.stop(-3, { u: 0 }); }
      yield* r.until(() => r.since(CREST + (r.s - 2) / PACE - 1.1) < .1, { by: 4, what: 'the first key' }); yield* r.run(12); for (const s of missing) yield* r.jump(s - .4, { hold: 3 }); yield* r.run(104);
    },
  },
];

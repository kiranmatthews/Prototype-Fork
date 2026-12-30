// A wave runs up a causeway of basalt at exactly his running pace. He stays on its crest; from the trough the next column is a wall. Then the tune, as five missing columns, and its last long note throws him up the scarp.
import { BEATS, KNOCKS, LEAPS } from './tune.mjs';
import { range } from '../kit.mjs';
import { river } from '../look.mjs';
export const title = 'The stone wave';
export function lay(line) { line.go(28.8, { rise: 4.5 }).mark('kerb').go(64.6, { rise: 8.2 }).mark('pedal').go(7.4, { rise: 7.4 }); }

const KEY = 3.6, SLOPE = .14, FOOT = -.9, STROKE = 1.5; // each key's length, metres up per metre, the first key's middle height over the beach, metres up and down
const CREST = 2.79, PACE = 9, AHEAD = .35;              // the crest passes s = 0 at that moment of the bar and runs on at his pace; he is best off a third of a second ahead of it, where every next key is level with his own
const mid = s => FOOT + SLOPE * s, low = s => mid(s) - STROKE - .1, missing = LEAPS.slice(0, 5).map(d => 28.8 + d + 14.4), DRY = '#6a6f8c';
/** For the river that feeds it (91): where the lava round the keys begins and ends, and how high it stands there, over the start of this scene. */
export const FIRE = [missing[1] + 2 * KEY, missing[4] + KEY], LAVA = s => low(s) + .1;
const BANK = 12.6, LEDGE = 20.1, when = s => CREST + s / PACE - AHEAD; // the far bank; the ledge he is thrown up to; the moment at which somebody in step passes s
const CREAM = [[9, -1.4], [16.2, 1.4], [23.4, -1.4], [37.8, 1.4]]; // boxes that lie on the crest as it comes to them, for whoever spins there: between his leaps the ride has something for his hand
export function draw(c) {
  const kerb = c.m('kerb'), [fire, last] = FIRE, pedal = c.m('pedal'), end = 100.8, gone = i => missing.some(s => Math.abs(i * KEY - s) < .1);
  range(0, last / KEY - 1, 1).filter(i => !gone(i)).forEach(i => { const s = (i + .5) * KEY; c.mover(`Key ${i + 1}`, s, { w: 6, l: KEY - .04, thick: 9, y: mid(s), amp: STROKE, at: CREST + s / PACE, ...BEATS }); });
  // The first eight run over a dry trench: there he may stumble as often as he likes. The kerb is the conductor: only the crest carries him over it.
  c.floor('Trench under the dry keys', 0, kerb, { w: 10, y: low(0), thick: 1, color: DRY, edgeGrinding: false });
  c.block('Kerb', kerb - .15, { w: 5.9, deep: .3, y: -6, h: 6 + mid(kerb) + .8 * STROKE, edgeGrinding: false });
  // Behind it the columns stand in the bed of a stream. Whoever misses one of the first two leaps stands on dry stone, where the next key fetches him once a bar. Under the last three it burns.
  const bed = (nm, a, b, under, extra) => c.plank(nm, a, b, { y: low(a) - under, to: low(b) - under, ...extra }), scenery = { solid: false, solidSides: undefined };
  bed('Dry bed', kerb, fire, .06, { w: 10, thick: 7, color: DRY, ...scenery }); bed('Bed of the lava', fire, last, .4, { w: 12, thick: 7, color: c.C.rock, ...scenery });
  for (const [i, s] of missing.slice(0, 2).entries()) bed(`Dry floor in gap ${i + 1}`, s - 1.2, s + KEY + 1.2, 0, { w: 5.9, thick: 1, color: DRY, edgeGrinding: false });
  c.put(...river('Lava under the wave', range(last, fire, -5).concat(fire).map(s => [...c.p(s, 0, { y: LAVA(s) }), 10])));
  for (const s of range(fire + .9, last - .9, 1.8)) c.pit('Lava under the keys', s - .9, s + .9, { w: 12, y: mid(s) - 1.05 * STROKE - .25, seen: false });
  // The last key is twice as long and goes five times as high. It lies level with the bank when somebody in step comes to it, and is up three half-beats after his last leap.
  c.floor('Far bank', last, pedal, { w: 7, y: BANK, thick: 8 });
  c.mover('The last key', (pedal + end) / 2, { w: 6, l: end - pedal - .08, thick: 14, y: (BANK + LEDGE) / 2 - .02, amp: (LEDGE - BANK) / 2 + .06, at: when(missing[4] - .4) + 2.4, ...BEATS });
  c.block('Scarp behind the last key', end + .26, { w: 11.4, deep: .4, y: 4, h: LEDGE - 4.3, color: c.C.rock, edgeGrinding: false });
  // While the key lifts him he leans on an unseen wall just in front of the ledge: on the ledge itself he would catch hold with his hands and hang there.
  const [q, r] = [-3, 3].map(u => c.p(end - .5, u, { y: BANK - 1 })); c.put({ t: 'wallpath', nm: 'The last key · guide', p: q, pts: [[0, 0], [0, 1].map(k => Math.round((r[2 * k] - q[2 * k]) * 100) / 100)], w: .2, rise: LEDGE - BANK + .78, invisible: true, containment: true });
  for (const s of [8, 62]) c.voice(s, KNOCKS(when(missing[0] - .4))); // he leaps as he hears them
  c.boxes(-4.4, 'www', { u: -3.2, along: true, nm: 'While he watches the wave' });
  for (const [s, u] of CREAM) c.boxes(s, 'w', { u, y: mid(s) + STROKE + .05, float: true, nm: 'On the crest of the wave' });
  c.side(-1.9, 103, { w: 14, low: -4, high: 34, nm: 'The page, lower line' }); // (its guides open where the next scene's ledge begins)
  c.lens('The page, lower line', c.around(-46, 158, { side: 44, low: 26, high: 57 }), 16, { tilt: 12, back: 28, fov: 46, lead: .2 });
}
export const legs = [
  {
    name: 'The wave', from: -8, flow: true, *go(r) {
      if (r.all) { yield* r.stop(-5.6, { u: -1.8 }); yield* r.spin({ boxes: 3, to: -2, u: -3, by: 4 }); yield* r.stop(-3, { u: 0 }); }
      yield* r.until(() => r.since(when(r.s - 3 * (1 - r.speed / PACE)) - .1) < .1, { by: 4, what: 'the first key' }); if (r.all) for (const [s, u] of CREAM) { yield* r.run(s - 1.6, { u: u / 3 }); yield* r.spin({ boxes: 1, to: s + 3, by: .8, u: u / 3 }); } else yield* r.run(12); for (const s of missing) { yield* r.jump(s - .4, { hold: 3 }); if (r.on === 'hang') yield* r.pull(); } yield* r.run(103, { by: 8 });
    },
  },
];

// The tune, plain: long, long, short, short, long. Five stones stand in a lagoon and beat; five just like them stand on the crown, 160 m up, and beat with them.
import { BEATS, KNOCKS, TOPS, TUNE } from './tune.mjs';
import { range } from '../kit.mjs';
import { strip } from '../look.mjs';
export const title = 'Five stones';
export function lay(line) { line.go(16).mark('edge').bend(61.8, -28).mark('shore').bend(47.6, 122); }

const BED = -2.05, SEA = 2.4;                 // the lagoon's floor under the road, just lower than the stones ever sink; the moment of the bar at which he leaves the skerry: whoever runs on from there meets the crest of the wave
const SILL = [6, 9], RISE = 2.6;              // a stone across the skerry that rises once a bar: whoever goes on as it sinks away leaps on the mountain's first knock. In front of it he looks up at the mountain, behind it down at the stones
/** The moment of the bar at which it lies flush. He does not wait for that: he steps over it .4 s earlier, and is then in step at the edge. */
const SINKS = edge => SEA - (edge - .1 - SILL[0]) / 9 + .4;
/** A channel the tide has cut through the beach, twice as wide as the gaps between the stones: the first leap with two presses, where it costs him nothing. (92 leaves it open in the sand.) */
export const TIDE = [102.4, 109.2];
export function draw(c) {
  const edge = c.m('edge'), far = edge + 57.8, end = edge + 61.6;
  c.floor('Skerry', -7, SILL[0], { w: 9, thick: 6 }).floor('Skerry, its end', SILL[1], edge, { w: 9, thick: 6 });
  c.mover('Sill of the skerry', (SILL[0] + SILL[1]) / 2, { w: 9, l: SILL[1] - SILL[0] - .04, thick: 6, y: RISE / 2 + .02, amp: RISE / 2, at: SINKS(edge) + 1.6, ...BEATS });
  TUNE.forEach(([a, b, note], i) => c.mover(`Sea stone ${i + 1}, ${note}`, edge + (a + b) / 2, { w: 6, l: b - a, thick: 5, y: -1, amp: 1, at: SEA + TOPS[i], ...BEATS }));
  // Every stone sinks level with the floor once a bar, so whoever slips off wades to the next one and steps on again. The sand takes his speed.
  c.floor('Lagoon bed', edge - 19, far, { w: 44, y: BED, color: '#6a6f8c', groundSpeedLimit: 4.5, edgeGrinding: false });
  const water = side => range(edge - 19, far + 1.2, 3).map(s => c.p(s, side * 22, { y: BED + .5 })); c.put({ nm: 'Lagoon', ...strip(water(-1), water(1), { color: '#173f55', solid: false, castShadow: false }) });
  // In step he leaves for a stone that is still under water: so a pale frame lies on the water where each of them comes up.
  c.draw('Where the stones come up', B => TUNE.forEach(([a, b]) => { const s = edge + (a + b) / 2, l = (b - a) / 2, q = (u, d) => c.square(s, u, d, BED + .56), bar = (u0, u1, d0, d1) => B.quad(q(u0, d0), q(u1, d0), q(u1, d1), q(u0, d1), '#5fc3d6'); bar(-3, 3, -l, .3 - l); bar(-3, 3, l - .3, l); bar(-3, -2.7, .3 - l, l - .3); bar(2.7, 3, .3 - l, l - .3); }), { solid: false, castShadow: false, doubleSided: true });
  c.plank('Shore slope', far, end, { w: 44, y: BED, to: 0, thick: 1.5, color: '#6a6f8c', edgeGrinding: false });
  c.floor('Black beach', end, TIDE[0], { w: 11, thick: 3 }).floor('Black beach', TIDE[1], 125.4, { w: 11, thick: 3 });
  c.wall('Channel, unseen', TIDE[0], TIDE[1], { u: 5.6, side: 1, base: -4, h: 7, thick: .6, invisible: true });
  c.fruits(TIDE[0] + .4, TIDE[1] + .8, { n: 5, rise: 2.2, lift: 1 });
  // What the tide has left in it runs down over the sand to the sea on his right.
  c.draw('Water in the channel', B => [[-13, -.5], [0, -.84], [7, -1.22], [10.4, -1.61]].reduce(([u, y], [v, z]) => { const q = (s, side, h) => c.p(s, side, { y: h }), [a, b] = [TIDE[0] - .4, TIDE[1] + .4]; B.quad(q(a, u, y), q(a, v, z), q(b, v, z), q(b, u, y), '#173f55'); return [v, z]; }), { solid: true, groundSpeedLimit: 4, edgeGrinding: false, castShadow: false }); // (it takes his speed like the lagoon: whoever runs through loses a second and the beat, and no more)
  c.block('Rock beside the short stones', edge + 35.5, { u: 7.6, w: 5, h: 2, deep: 5, y: -3, color: c.C.step });
  c.boxes(2.5, 'www', { u: -3.5, along: true, nm: 'Beside him at the start' }).boxes(edge + 38, ['ww', 'ww'], { u: 7.6, y: -1, nm: 'On the rock beside the short stones' });
  for (let i = 0; i < 5; i++) c.boxes(82 + 4 * i, 'w', { u: 2, nm: 'Round the bend of the beach' });
  c.add('clock', 'Stopwatch', 11, 2.2); // (behind the sill: whoever races is in step)
  c.checkpoint(118, { u: 1.4 }).lamp(118, { u: 1.4 });
  c.voice(2, KNOCKS(SEA), { u: 7, deep: 6 }).voice(edge + 36, KNOCKS(SEA)); // from the first second on
  c.lens('First look at the mountain', c.around(-7, 13, { side: 16, low: 14, high: 40 }), 8, { from: 192, tilt: -14, back: 12.5, aim: 5.4, fov: 60 });
  c.steer('Shore bend', c.around(83, 125, { side: 6 }), 'E', 'lane');
}
export const legs = [
  {
    name: 'Five stones', from: 1.5, *go(r) {
      const edge = r.m('edge'), leave = i => edge + TUNE[i][1] - .4;
      if (r.all) { yield* r.spin({ seconds: .8, to: -.5, u: -3.4 }); yield* r.spin({ boxes: 3 - r.boxes, to: 2.2, u: -3.4, by: 5 }); }
      yield* r.run(SILL[0] - 1.5); if (r.since(SINKS(edge) - 1.2) > .9) { yield* r.stop(SILL[0] - .8); yield* r.wait(SINKS(edge) + 1); } yield* r.run(SILL[1] + (r.trial ? .8 : 2.4)); yield* r.watch(11, 2.2); // (he leans on the sill till it lets him go)
       yield* r.jump(edge - .4); yield* r.jump(leave(0)); yield* r.jump(leave(1));
      if (r.all) { yield* r.stop(edge + 34.4, { u: 1.5 }); yield* r.until(() => r.up > -.6, { what: 'the stone to lift him' }); yield* r.jump(undefined, { u: 7.4 }); yield* r.spin({ boxes: 4, to: edge + 39, u: 7.6, by: 4 }); yield* r.stop(edge + 36.6, { u: 5.8 }); yield* r.wait(SEA + TOPS[3] - .7); yield* r.jump(edge + 37.4, { u: 1 }); yield* r.stop(edge + 41.4); yield* r.wait(SEA + TOPS[3] - .4); }
      else yield* r.jump(leave(2));
      yield* r.jump(leave(3)); yield* r.jump(leave(4)); if (r.all) for (let i = 0; i < 5; i++) { yield* r.run(80.5 + 4 * i, { u: 1.7 }); yield* r.spin({ seconds: .3, to: 90 + 4 * i, u: 1.9 }); }
      yield* r.jump(TIDE[0] - .4, { hold: 8, double: 22 });
      yield* r.bank(118);
    },
  },
];

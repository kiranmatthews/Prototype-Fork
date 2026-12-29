// The tune, plain: long, long, short, short, long. Five stones stand in a lagoon and beat; five just like them stand on the crown, 160 m up, and beat with them.
import { BEATS, KNOCKS, TOPS, TUNE } from './tune.mjs';
import { range } from '../kit.mjs';
import { dial, strip } from '../look.mjs';
export const title = 'Five stones';
export function lay(line) { line.go(9).mark('edge').bend(61.8, -28).mark('shore').bend(47.6, 122); }

const BED = -2, SEA = 2.4; // the lagoon's floor under the road; the moment of the bar at which he leaves the skerry
export function draw(c) {
  const edge = c.m('edge'), far = edge + 57.8, end = edge + 61.6;
  c.floor('Skerry', -7, edge, { w: 9, thick: 6 });
  TUNE.forEach(([a, b, note], i) => c.mover(`Sea stone ${i + 1}, ${note}`, edge + (a + b) / 2, { w: 6, l: b - a, thick: 5, y: -1, amp: 1, at: SEA + TOPS[i], ...BEATS }));
  // Every stone sinks level with the floor once a bar, so whoever slips off wades to the next one and steps on again. The sand takes his speed.
  c.floor('Lagoon bed', edge - 12, far, { w: 44, y: BED, color: '#6a6f8c', groundSpeedLimit: 4.5, edgeGrinding: false });
  const water = side => range(edge - 12, far + 1.2, 3).map(s => c.p(s, side * 22, { y: BED + .5 })); c.put({ nm: 'Lagoon', ...strip(water(-1), water(1), { color: '#173f55', solid: false, materialStyle: 'water', castShadow: false }) });
  c.plank('Shore slope', far, end, { w: 44, y: BED, to: 0, thick: 1.5, color: '#6a6f8c', edgeGrinding: false });
  c.floor('Black beach', end, 118.4, { w: 11, thick: 3 });
  c.block('Rock beside the short stones', 44.5, { u: 7.6, w: 5, h: 2, deep: 5, y: -3, color: c.C.step });
  c.boxes(2.5, 'www', { u: -3.5, along: true, nm: 'Beside him at the start' }).boxes(47, ['ww', 'ww'], { u: 7.6, y: -1, nm: 'On the rock beside the short stones' });
  for (let i = 0; i < 5; i++) c.boxes(82 + 4 * i, 'w', { u: 2, nm: 'Round the bend of the beach' });
  c.add('clock', 'Stopwatch', 5.5, 3.6);
  c.checkpoint(111, { u: 1.4 }).lamp(111);
  c.voice(2, KNOCKS(SEA), { u: 7, deep: 6 }).voice(edge + 36, KNOCKS(SEA)); // from the first second on
  c.put(...dial('Dial in the sea', c.p(60, -16, { y: 7.6 }), 5, 3.2, 10));
  c.lens('First look at the mountain', c.around(-7, 13, { side: 16, low: 14, high: 40 }), 8, { from: 192, tilt: -14, back: 12.5, aim: 5.4, fov: 60 });
  c.steer('Shore bend', c.around(76, 118, { side: 6 }), 'E', 'lane');
}
export const legs = [
  {
    name: 'Five stones', from: 1.5, *go(r) {
      const edge = r.m('edge'), leave = i => edge + TUNE[i][1] - .4;
      yield* r.watch(5.5, 3.6); if (r.all) { yield* r.spin({ seconds: .8, to: -.5, u: -3.4 }); yield* r.spin({ boxes: 3 - r.boxes, to: 5.5, u: -3.4, by: 5 }); }
      yield* r.stop(3.5); yield* r.wait(SEA - 1.07); yield* r.jump(edge - .4); yield* r.jump(leave(0)); yield* r.jump(leave(1));
      if (r.all) { yield* r.stop(edge + 34.4, { u: 1.5 }); yield* r.until(() => r.up > -.6, { what: 'the stone to lift him' }); yield* r.jump(undefined, { u: 7.4 }); yield* r.spin({ boxes: 4, to: 48, u: 7.6, by: 4 }); yield* r.stop(45.6, { u: 5.8 }); yield* r.wait(SEA + TOPS[3] - .7); yield* r.jump(46.4, { u: 1 }); yield* r.stop(edge + 41.4); yield* r.wait(SEA + TOPS[3] - .4); }
      else yield* r.jump(leave(2));
      yield* r.jump(leave(3)); yield* r.jump(leave(4)); if (r.all) for (let i = 0; i < 5; i++) { yield* r.run(80.5 + 4 * i, { u: 1.7 }); yield* r.spin({ seconds: .3, to: 90 + 4 * i, u: 1.9 }); }
      yield* r.bank(111);
    },
  },
];

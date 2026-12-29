// The mountain reaches for him: five fingers of stone from the south-west of its rim. Side, side, over, under, and round the thumb. Each snaps off as he slips past it.
// Then nothing for two bars but one slow curve, over the breach, and down into the crater. His feet strike the drum on ONE.
import { hash, rad } from '../kit.mjs';
import { LEFT, LIGHT, OVER, PALE, RIGHT, bent, bundle, byBeat, closed, closedAlong, edge, face, flown, hang, on, slab, through } from './flight.mjs';
export const title = 'Fourth flight: the stone hand, and the plunge';
export function lay(line) {
  line.profile([[8.8, 0], [208.8, 41], [222.8, 42], [231.2, 42], [265.8, -8], [268.8, -9]], k => k.bend(142.2, -72.76).bend(66, -90).go(65));
}
const FINGER = [on(2), on(3), on(4), on(4.5)], THUMB = [on(5) + 5, on(6)];
const KEYS = [[1.24, 'R'], [2.15, 'L'], [3.11, '0'], [3.46, 'J+'], [4.09, 'J-'], [4.47, 'R'], [6.37, '0']], LINE = flown(KEYS, { to: 280 });

export function draw(c) {
  slab(c, 'Slab 3', -82, { r: 13, out: 7 }); // the head of a buttress over the gallery: on the right it may not stand over the road
  // A finger trembles as he comes and cracks on the beat as he slips past; then it falls. So later, from the rim, nothing stands before his eyes. (`past`: where he is past it.)
  const finger = (nm, s, body, light, { past = s, lean = 40 } = {}) => {
    const h = rad(c.heading(s)), axis = [Math.sin(h), 0, -Math.cos(h)].map(v => Math.round(v * 1e4) / 1e4), root = c.square(s, -46, 0, c.h(s) - 14);
    const cue = c.cue(past - 14, { zone: { w: 40, h: 26, l: 2 }, delay: .85, shake: .85, to: { move: [0, -170, 0], turn: lean, axis, pivot: root }, seconds: 4.6, ease: 'fall', gone: true });
    c.draw(nm, body, { cue: { ...cue, quake: .5 } }).draw(`${nm} · light on its edge`, light, { ...LIGHT, cue });
  };
  closed(c, 'First finger', FINGER[0], LEFT, 3);
  finger('First finger', FINGER[0], b => {
    bundle(b, c, FINGER[0], through([[-66, -36], [-52, -23], [-38, -11], [-25, -3.6], [-12, -1.05], [3, -1.05]]), 4, 2.5, { ragged: .5 });
    bundle(b, c, FINGER[0], through([[-58, -18], [-42, -4], [-28, 4.2], [-15, 5.8], [-4, 5.8]]), 2, 1.9, { color: '#5a6096' });
  }, b => edge(b, c, FINGER[0], [2.95, -7], [2.95, OVER + .15]));

  closed(c, 'Second finger, bent round his way', FINGER[1], RIGHT, 3);
  finger('Second finger, bent round his way', FINGER[1], b => bundle(b, c, FINGER[1], through([[-56, -44], [-49, -19], [-41, 0], [-30, 13.5], [-17, 20.8], [-6, 21.6], [1, 17.6], [3.1, 9], [3, 0], [2.8, -11]]), 4, 3, { ragged: 4, color: PALE }), b => edge(b, c, FINGER[1], [-2.95, -6.5], [-2.95, 9]));

  face(c, 'Third finger, across his way', FINGER[2], -13, 13, -40, 2.2, 1.2);
  finger('Third finger, across his way', FINGER[2], b => bundle(b, c, FINGER[2], through([[-54, -28], [-41, -16], [-28, -6.8], [-16, -2.7], [-8, -2.3], [0, -2.3], [13, -2.3], [21, -3.4], [29, -8]]), 3, 3, { ragged: 3 }), b => edge(b, c, FINGER[2], [-13, 2.2], [15, 2.2], -.7));

  // Drawn 1.9 m higher than its face, for his head (see `face`).
  face(c, 'Fourth finger, over him', FINGER[3], -13, 13, 2.6, 3.9, 1.2);
  finger('Fourth finger, over him', FINGER[3], b => {
    bundle(b, c, FINGER[3], through([[-54, -16], [-40, -4.5], [-27, 3], [-13, 5.15], [0, 5.15], [13, 5.15], [20, 4.6], [27, 2.8]]), 1, 1.3, { deep: 1 });
    bundle(b, c, FINGER[3], through([[-54, -18], [-41, -7], [-29, 1.2], [-17, 4.9]]), 3, 1.7, { ragged: 5 });
  }, b => edge(b, c, FINGER[3], [-13, 4.45], [13, 4.45], -.7));

  // The thumb lies along his way: rows of columns, whose ends are a honeycomb that he flies past. The first rows reach back to the prow, under its deck; the others end in the fist.
  closedAlong(c, 'The thumb', ...THUMB, LEFT, 3.8);
  finger('The thumb', THUMB[0], b => {
    const w = 2.48, row = 1.5 * w / Math.sqrt(3), rows = Math.round((THUMB[1] - THUMB[0] + 1.5) / row), up = (i, j) => w * (i + (j % 2) / 2);
    for (let j = 0; j < rows; j++) {
      const s = THUMB[0] - .75 + row * (j + 2 / 3), long = j < 5, back = v => [[-46, v - 18], [-38, v - 16.5], [-31.5, v - 14], [-27, v - 10], [-22, v - 5], [-17, v - 1.6], [-11, v]];
      for (let i = long ? 0 : -1; i < 4 - j % 2; i++) { const v = up(i, j) - 4.82; bent(b, c, s, [...(long ? back(v) : [[-15 + 4 * Math.abs((i + j) % 2), v]]), [3.8 - .22 * ((i + 2 * j + 3) % 3), v]], w); }
      if (j < 4) for (let i = 0; i < 2 - j % 2; i++) { const v = up(i, j) + 5.14; bent(b, c, s, through([[-28, v - 13], [-22, v - 5], [-15, v - .8], [-4.2 - 2 * hash('knuckle', i, j), v]], 2), w, { color: '#5a6096' }); } // the knuckles: closed up there too
      for (let i = 0; i < 3 - j % 2; i++) { const v = up(i, j) + 5.14; bent(b, c, s, [[1.1, v], [3.8 - .4 * ((i + j) % 2), v]], w); } // and a crest along the edge
    }
  }, b => { edge(b, c, THUMB[0], [3.75, -7], [3.75, OVER + .15]); edge(b, c, THUMB[1], [3.8, -7], [3.8, OVER + .15], .9); }, { past: THUMB[1], lean: 25 });

  hang(c, LINE, 12, 262, [['Over the third finger', [96.8, 101.3, 105.8]], ['Life, at the end of the long lean', [158.8], 'l'], ['The last curve before the crater', [189.8, 194.8, 199.8, 204.8, 209.8]]]);
}
export const legs = [
  { name: 'The stone hand, and the plunge', from: 0, flow: true, *go(r) {
    yield* byBeat(r, KEYS, 268); yield* r.until(() => r.on === 'ground', { what: 'the drum', by: 3 }); r.say(`on the drum at ${(r.clock % 3.2).toFixed(2)} s of the bar`);
  } },
];

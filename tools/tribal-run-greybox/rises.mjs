// The two fire mouths from the bottom of the well, now on the ascending
// spillway. Each short shoulder has a second jet for a slow approach.
import { Body, n2, smooth, range } from '../ripcord-river-greybox/kit.mjs';
import { C, sample } from './course.mjs';
import { trigger, frame, roundel, piece, ink, plum, bark, cedar, clay, flax, jade, enamel, sun, cream } from './workshop.mjs';

export function falls(c, line) {
  const high = (s, u) =>
    c.y(s) +
    smooth((s - 2191) / 20) * smooth((2292 - s) / 15) * (0.07 * Math.max(0, u - 4.5) ** 2 + 0.03 * Math.max(0, -u - 4) ** 2);
  const width = s =>
    sample(
      [
        [2187, 9], [2210, 9.75], [2225, 8.5], [2241, 10.5], [2259, 9], [2280, 8],
      ],
      s,
    );
  c.road('Wind up the falls', 2187, 2292, 18, { y: high, cols: 9, edge: s => [-width(s), width(s)], sideColor: enamel });
  for (const [i, s] of [2200, 2243].entries()) {
    c.object('speedpad', i ? 'Second jet' : 'First jet', s, 0, c.y(s) + 0.07, {
      s: [14, 0.14, 4.6],
      yaw: c.yaw(s),
      speed: i ? 26 : 25,
      cycle: 0.52,
      boards: true,
    });
    const altar = i ? 2264 : 2223,
      sign = i ? 1 : -1;
    const f = frame(c, altar, sign * 10.55);
    c.slab('Fire altar', altar - 2.4, altar + 2.4, 4, c.y(altar), sign * 10.55, C.dark, 5);
    c.object('firetiki', 'Breath across the falls', altar, sign * 10.55, undefined, {
      yaw: c.yaw(altar) - sign * 90,
      w: 1.15,
      range: 9.75,
      amp: 14,
      cycle: 5,
      phase: i ? 3.5 : 1,
    });
    c.stack(altar, line(altar), 2, 'The dry side');
    c.stack(altar, sign * 1.7, 2, 'The hot side', undefined, { kind: 'nitro' });
    const b = new Body('Fire altar · bracket');
    f.box(b, 0, -9, 0, 3.31, 16, 4.1, plum);
    f.box(b, 0, -3, 0, 4.2, 1.2, 5.2, clay);
    f.box(b, 0, -2.23, 0, 4.28, 0.3, 5.3, flax);
    for (const k of [-1, 1]) {
      f.box(b, 2.2 * sign, 1.2, k * 2.81, 1.21, 10, 1.22, bark);
      f.box(b, 2.2 * sign, 5.85, k * 2.81, 1.6, 0.58, 1.58, sun);
    }
    piece(c, altar, b);
  }
  c.fruitAt('Thread the jets', 2203, 2287, 5, line);
  for (const e of [-1, 1]) {
    const edge = s => e * (width(s) - 0.42);
    c.paint(
      'Up the spillway',
      range(2187, 2292, 1.32).map(s => [s, edge(s)]),
      0.46,
      C.red,
      { y: high, lift: 0.08 },
    );
  }
  c.slab('Twin bars', 2292, 2328, 16, 11);
  c.check(2299, 'Change trains');
}

// Lit teeth frame the far lip. From above they part and the wet lower
// jaw catches a slow board before the top of the arc.
function mouth(c, s, u, y) {
  const f = frame(c, s, u, y);
  const b = new Body('Open throat · hinge');
  for (const side of [-1, 1]) {
    const x = 10.5 * side;
    f.box(b, x, -14, 0, 3.4, 28, 4.6, plum, { taper: 0.76 });
    f.box(b, x, -5.4, 0, 3.57, 7.1, 5, cedar);
    f.box(b, x, -5.4, 0, 3.8, 0.89, 5.3, ink);
    f.box(b, x, -0.34, 0, 4.27, 2.2, 5.74, jade);
    f.box(b, x, 0.85, 0, 4.49, 0.41, 5.9, flax);
    roundel(b, f, x, -3.5, -2.62, 2.12, [
      [1, 0.58, ink],
      [0.8, 0.51, clay],
      [0.64, 0.45, flax],
      [0.4, 0.48, plum],
    ]);
    const arm = new Body('Open throat · lifting tusk');
    const pivot = f.at(x, -3.56, 0);
    f.box(arm, x, -0.83, 0, 2.74, 5.86, 2.78, jade, { taper: 0.82 });
    f.box(arm, x, 2.12, 0, 2.37, 2.74, 2.26, cream, { taper: 0.81 });
    f.box(arm, x, 4.53, 0, 1.88, 2.16, 1.84, cream, { taper: 0.22 });
    const axis = [Math.sin((f.yaw * Math.PI) / 180), 0, Math.cos((f.yaw * Math.PI) / 180)].map(n2);
    piece(c, s, arm, {
      cue: { ...trigger(c, s - 32), from: { turn: side * 66, axis, pivot }, seconds: 0.65, ease: 'slide' },
    });
  }
  piece(c, s, b);
}

export function throats(c, line) {
  const shore = (name, a, b, y, wide) =>
    c.road(name, a, b, 18, {
      color: C.stone,
      cols: 5,
      y,
      edge: s => [line(s) - wide(s), line(s) + wide(s)],
    });
  shore(
    'First tongue',
    2424,
    2444,
    () => 11,
    s => 8 - 1.5 * smooth((s - 2424) / 20),
  );
  for (const [i, s] of [2451, 2503].entries()) {
    const y0 = i ? 20.2 : 11,
      y = i ? 18.6 : 9.45,
      y1 = i ? 30.4 : 20.2;
    const u = line(s);
    c.edge(s - 7, 13, y0, false, u);
    c.drum(i ? 'The answer' : 'The call', s, y, 7.15, i ? 31.5 : 30, { u, amp: 0.2 });
    c.fruitAt('Step into the sky', s - 18, s - 5, 3.7, line, 1, y0);
    c.fruitAt('Find the next jaw', s + 2, s + 14, 3.6, u, q => 1.18 + (y1 - y + 1.5) * (1 - ((q - s - 11) / 11) ** 2), y);
    const end = i ? 2532 : 2496;
    shore(
      i ? 'The upper jaw' : 'The lower jaw',
      s + 7.15,
      end,
      t => y1 - 0.48 * (1 - smooth((t - s - 7.15) / 3.4)),
      t => 8.6 - 2.1 * smooth((t - s - 15) / 21),
    );
    mouth(c, s + 14, u, y1);
  }
  c.stack(2483, line(2483), 2, 'Cut across');
  c.foe('spiker', 'Guard the second tongue', 2487, line(2487), { range: 0.55, terrainSupports: true });
  c.stack(2529, line(2529), 3, 'Arrive over the mouth');
}

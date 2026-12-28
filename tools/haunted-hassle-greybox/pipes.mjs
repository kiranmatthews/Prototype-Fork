import { at, Body, C, ease, range } from './track.mjs';

// Work from the coping, keeping the common lip exact even when the two
// bowls have different radii. The saddle and both of its legs share a clock.
function bowl(c, name, x, y, flat, [west, east], [landing, exit], lift) {
  const center = x + west + flat,
    lip = center + flat + east;
  const floor = y - west,
    top = floor + east;
  c.item('vertramp', name, center, floor, 0, {
    vkind: 'half',
    sideOn: true,
    len: 5,
    rise: Math.max(west, east),
    w: flat,
    wallRise: [west, east],
    wallDeck: [landing, exit],
    tex: 'solid',
    color: lift ? C.gold : C.tread,
    ...lift,
  });
  const lo = x - landing,
    hi = lip + exit;
  if (lift) {
    c.item('mover', name + ' · cradle', (x + hi) / 2, floor - 0.07, 0, {
      s: [hi - x, 0.75, 5],
      edgeGrinding: false,
      ...lift,
    });
  } else {
    c.deck(lo, hi, floor - 0.07, name + ' · undercarriage', C.wood);
    c.fruit(center, floor + 1.08, 0, 'Through the trough');
    c.fruit(lip - 0.96, top - 1.25, 0, 'Ride it up');
  }
  for (const h of [1.35, 3.15, 4.95])
    c.fruit(lip, top + h + (lift ? lift.amp : 0), 0, exit ? 'Pop out' : 'Over the spine');
  return [lip, top];
}

export function liftMarks(c, s, low, high, name) {
  const b = new Body(name);
  b.box(at(s, (high + low) / 2 - 0.6, -3.5), [0.56, high - low + 3, 0.58], 0, C.ink);
  for (const y of range(low, high, 0.7)) b.box(at(s, y, -3.12), [0.39, 0.12, 0.18], 0, C.gold);
  for (const y of [low, high]) b.box(at(s, y, -3.05), [0.86, 0.86, 0.22], 0, C.foam, { roll: 45 });
  c.put(b.emit({ castShadow: false }));
}

// Put the release stripe IN the lift's face. It travels with the landing.
function liftDeck(c, a, b, y, motion) {
  const body = new Body('See-saw · lift deck'),
    origin = at((a + b) / 2, y - 0.5);
  body.box(origin, [b - a, 1, 5], 0, C.gold);
  for (const d of [0, 3, 6]) body.box(at(b - 1.65 - d, y - 0.5, 2.53), [d ? 0.23 : 0.82, 1, 0.055], 0, C.red);
  c.put(
    body
      .emit({ origin, t: 'mover', p: at((a + b) / 2, y), s: [b - a, 1, 5], edgeGrinding: false, ...motion })
      .map(({ solid, ...slab }) => slab),
  );
  for (const s of [a + 1, b - 1]) liftMarks(c, s, y - motion.amp, y + motion.amp, 'See-saw · lift stops');
}

export function switchback(c) {
  c.scene(404, 'Double dip');
  c.check(404, 5.4, 'Double dip · drop in');
  const saddle = bowl(c, 'First drop', 419, 5.4, 2.25, [3.5, 4.5], [6, 0]);
  bowl(c, 'Over the ridge', ...saddle, 2.25, [5, 4], [0, 5]);
  c.deck(450, 464, 5.4, 'See-saw · waiting deck');
  c.pad(454, 5.4, 20, 'Run for the lift');
  c.stack(505, 3.4, 0, 3, 'Ride out through the tickets');
  c.jump(464, 471, 5.4, { to: 4.7, nm: 'Board the lift' });
  liftDeck(c, 471, 488, 4.7, { axis: 'y', amp: 2.55, speed: 1.08, phase: 1.15 });
  c.line(489, 495, (s) => 5.5 + 2.3 * Math.sin((Math.PI * (s - 488)) / 9), 0, 3, 'Ride high, jump across');
  c.road(496, 561, 3.4, ease(510, 561, 5, 13), 'Back on the midway');
  c.pad(564, 3.4, 22, 'Follow the track into the park', 7);
}

export function waltzer(c) {
  c.scene(1910, 'The waltzer');
  c.check(1910, 20.2, 'The waltzer · loading deck');
  c.jump(1934, 1941, 20.2, { to: 18.8, nm: 'Jump on the rise' });
  const lift = { axis: 'y', amp: 2.45, speed: 1, phase: 0 };
  const ridge = bowl(c, 'Waltzer · first drop', 1947, 18.8, 3.5, [4.5, 4], [6, 0], lift);
  const next = bowl(c, 'Waltzer · second drop', ...ridge, 2.5, [5, 3], [0, 0], lift);
  const [lip, height] = bowl(c, 'Waltzer · send it', ...next, 2, [5, 3.5], [0, 0], lift);
  for (const [s, y] of [[1942, 18.8], ridge, next, [lip, height]])
    liftMarks(c, s, y - lift.amp, y + lift.amp, 'Waltzer · guide rods');
  // The bar swings right out of reach. Pop towards it as it travels
  // left. It comes under the board on the descent and pulls away again.
  c.rail(1995, 2021, ease(1995, 2021, height + 0.85, 10.6), 0, 'Waltzer · moving trapeze', {
    axis: 'x',
    amp: 5,
    speed: 0.65,
    phase: 3.8,
  });
  // Carry the lift's scale across to the trapeze, below the bar
  // and behind the play plane. The near diamond is the catch end.
  const gauge = new Body('Waltzer · watch the bar come left');
  const y = height - 1.5;
  gauge.box(at((lip + 2000) / 2, y, -3.5), [2000 - lip + 0.5, 0.8, 0.42], 0, C.ink);
  for (const x of [1990, 2000])
    gauge.box(at(x, y, -3.12), [0.86, 0.86, 0.22], 0, x === 1990 ? C.foam : C.red, { roll: 45 });
  for (const x of range(1991.5, 1998.5, 1.4))
    for (const sign of [-1, 1])
      gauge.box(at(x, y + sign * 0.13, -3.22), [0.47, 0.13, 0.15], 0, C.gold, { roll: sign * 40 });
  c.put(gauge.emit({ castShadow: false }));
  c.deck(2015, 2051, 9, 'First domino');
  c.stack(2037, 9, 0, 3, 'Trapeze landing');
  c.jump(2051, 2061, 9, { to: 7, nm: 'Skip a domino' });
  c.deck(2061, 2076, 7, 'Middle domino');
  c.jump(2076, 2084.5, 7, { nm: 'Off the last domino' });
  c.road(2084.5, 2171, 7, ease(2120, 2171, 5, 13), 'Race the train');
  c.pad(2174, 7, 23, 'Out of the arcade', 7);
}

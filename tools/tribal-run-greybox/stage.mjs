// A greybox reads at board speed. A broad band on the face of a lip reads in
// profile, thin bars on top read on approach. The same colours mean the same move.
import { Body, n2, range } from '../ripcord-river-greybox/kit.mjs';
import { C } from './course.mjs';
import { place, valley } from './valley.mjs';

const clay = '#ae5943', belt = '#734044', ochre = '#c78637';
const solid = (c, s, b) => place(c, s, b, { castShadow: false });

function deck(c, { a, b, top, width, u, color, h }) {
  // The apparent top and both grindable edges belong to the actual platform.
  if (b - a < 5.5 || h < 1 || color === C.deep) return;
  const mid = (a + b) / 2, at = c.yaw(mid), key = new Body('Deck face');
  const box = (s, offset, dy, w, d, height, col) => key.box(c.p(s, u + offset, dy, top), [w, height, d], at, col);
  box(mid, 0, -h + .22, width + .09, b - a + .05, .58, C.dark);
  box(mid, 0, -h + .67, width + .08, b - a + .04, .31, C.side);
  // Brackets and small ivory ticks give a physical scale to a long flat.
  for (const s of range(a + 1.5, b - 1.5, 8)) {
    box(s, 0, -h + .36, width + .26, .66, .95, belt);
    for (const sign of [-1, 1]) {
      box(s, sign * (width / 2 - .24), -.28, .54, .8, .6, C.bone);
      box(s, sign * (width / 2 - .24), -.26, .55, .28, .57, ochre);
    }
  }
  if (b - a > 16) {
    for (const s of range(a + 6, b - 6, 23)) {
      const foot = Math.min(-29, top - 15), height = top - h - foot;
      // Leave the line of the first drum clear under the home stretch.
      if (s > 2500 && Math.abs(2570 - s) < 14) continue;
      box(s, 0, -h - height / 2, width * .58, 4, height, C.deep);
      box(s, 0, -h - 1.4, width * .85, 4.6, 1.15, C.dark);
      box(s, 0, -h - .5, width * .76, 3.4, 1.4, clay);
    }
  }
  solid(c, mid, key);
}

function band(c, { s, w, y, jump, u }) {
  const key = new Body(jump ? 'Release on red' : 'Roll off white');
  const yaw = c.yaw(s), tone = jump ? C.red : C.bone;
  key.box(c.p(s - .41, u, -.38, y), [w + .24, .8, .91], yaw, tone);
  key.box(c.p(s - .41, u, -.91, y), [w + .26, .26, .92], yaw, C.dark);
  if (jump) for (const back of [2.5, 5])
    key.box(c.p(s - back - .14, u, -.28, y), [w + .22, .57, .28], yaw, tone);
  solid(c, s, key);
}

// A coloured stringer immediately below the rail. The actual tube and
// its supports stay native rails, so a face-on miss has a physical cost.
function rim(c, { a, b, at }) {
  const body = new Body('Gilt rim'), steps = range(a, b, 1.5);
  const sections = steps.map(s => {
    const p = at(s), before = at(Math.max(a, s - .1)), after = at(Math.min(b, s + .1));
    const x = before[2] - after[2], z = after[0] - before[0], length = Math.hypot(x, z);
    const point = (side, down) => [p[0] + side * .18 * x / length, p[1] - down, p[2] + side * .18 * z / length];
    return [point(-1, .06), point(1, .06), point(1, .31), point(-1, .31)];
  });
  for (let i = 1; i < steps.length; i++) {
    const l = sections[i - 1], r = sections[i];
    for (let k = 0; k < 4; k++) {
      const next = (k + 1) % 4;
      body.quad(l[k], l[next], r[next], r[k], k === 2 ? belt : C.gold);
    }
  }
  for (const s of range(a + .8, b - .8, 6)) {
    const [x, y, z] = at(s);
    body.box([x, y - .31, z], [.54, .29, .37], c.yaw(s), ochre);
  }
  place(c, a, body, { doubleSided: true, castShadow: false });
}

// Put the cue where Jump is released. On an anvil this is several metres
// *past* the last slab, since a rider launching from its edge lands on the box.
function pop(c, { s, y }) {
  const b = new Body('Pop off the rim');
  for (const back of [0, 1.65, 3.3]) {
    const d = s - back, dy = s === 1706 ? c.y(d) - c.y(s) : 0;
    b.box(c.p(d, 0, dy - .22, y), [back ? .68 : 1.08, .49, back ? .31 : .82], c.yaw(d), C.red);
  }
  if (s === 2250) for (const u of [1.2, 2.1]) for (const sign of [-1, 1])
    b.box(c.p(s - 1.5 + .5 * sign, u, -.25, y), [1.47, .18, .31], c.yaw(s) - 45 * sign, C.gold);
  solid(c, s, b);
}

function foot(c, { s, y, radius }) {
  const b = new Body('Drum stand');
  const low = y - 18, r = radius;
  b.drum(c.p(s, 0, 0, low), .78 * r, .49 * r, 12, 12, C.dark);
  b.drum(c.p(s, 0, -6.1, y), .59 * r, .78 * r, 2.9, 12, clay);
  b.drum(c.p(s, 0, -6.1, y), .63 * r, .65 * r, .45, 12, ochre);
  b.drum(c.p(s, 0, -3.35, y), .83 * r, .82 * r, .45, 12, belt);
  b.drum(c.p(s, 0, -2.91, y), .72 * r, .51 * r, 2.1, 12, C.dark);
  place(c, s, b);
}

// A large upright diagram of the skin. The concentric circles remain legible
// both with a moving camera and on the other side of the gorge.
function disc(c, s, u, y, radius, facing = 0, dark = false) {
  const b = new Body('Sounding disc'), p = c.p(s, u, 0, y), r = radius;
  const ring = (f, back, height, col, n = 24) =>
    b.drum([p[0], p[1] + back, p[2]], r * f, r * f, height, n, col);
  ring(1, -1.4, 1.6, C.dark);
  ring(.96, .2, .42, dark ? C.teal : ochre);
  ring(.89, .62, .16, dark ? C.deep : clay);
  ring(.75, .78, .12, dark ? '#589282' : '#ffc368');
  ring(.71, .9, .12, dark ? C.deep : belt);
  ring(.5, 1.02, .15, dark ? '#376f77' : clay);
  ring(.34, 1.17, .42, dark ? '#509085' : C.bone, 16);
  ring(.23, 1.59, .43, dark ? C.deep : ochre, 12);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    const centre = [p[0] + Math.sin(a) * .817 * r, p[1] + .86, p[2] + Math.cos(a) * .817 * r];
    b.box(centre, [.065 * r, .28, .09 * r], 30 * i, dark ? '#75a897' : '#ffdb8d');
  }
  return b.turn(90, [1, 0, 0], p).turn(c.yaw(s) + facing, [0, 1, 0], p);
}

function pylons(c, s, span, top, height, w, over = true) {
  const b = new Body('Gateposts'), yaw = c.yaw(s);
  for (const sign of [-1, 1]) {
    const at = (dy, left = 0) => c.p(s, (span + left) * sign, dy, top);
    const drop = Math.max(42, top + height + 34);
    b.box(at(height - drop / 2), [w, drop, w * 1.5], yaw, C.dark, { taper: .89 });
    b.box(at(height - 2), [w + .6, 3.1, w * 1.7], yaw, clay);
    b.box(at(height - 3.8), [w + .7, .46, w * 1.72], yaw, ochre);
    b.box(at(height), [w + 1.5, 1.4, w * 1.8], yaw, C.deep);
    b.box(at(height + 1), [w + .8, .88, w * 1.72], yaw, '#6a9b75');
    b.box(at(.8), [w + .1, .45, w * 1.55], yaw, ochre);
    b.box(at(-.85), [w + .45, 2.4, w * 1.64], yaw, belt);
    b.box(at(-2.5), [w + .8, .66, w * 1.69], yaw, C.deep);
  }
  if (over) {
    b.box(c.p(s, 0, height - .75, top), [2 * span, 2.7, w + .35], yaw, C.dark);
    b.box(c.p(s, 0, height + .66, top), [2 * span, .45, w + .58], yaw, clay);
  }
  place(c, s, b);
}

// Runner cues play once per approach. All the travel is clear of the playable
// surface by the time the rider reaches the arch, even on a charged start.
function beat(c, s, wake, height, r, span) {
  pylons(c, s, span, c.y(s), height, 3.2);
  const b = disc(c, s - 2, 0, c.y(s) + height, r);
  place(c, s, b, { cue: {
    by: 'runner', zone: [...c.p(wake), 26, 22, 8, c.yaw(wake)],
    from: { move: [0, n2(-height + r + .25), 0] }, ease: 'slide', seconds: .86,
    quake: .17, dust: 2,
  } });
}

// On the water stair a rim swings upright off the water as the board
// reaches each skin. The opening frames the next rail on both throws.
// Nothing solid is introduced into the landing or the arc of the jump.
function liftRim(c, s, y, skin, surface) {
  const rim = new Body('Answering rim'), pivot = c.p(s, 0, -7.8, y);
  const point = (k, r, d) => {
    const a = k * Math.PI / 12;
    return c.p(s + d, Math.cos(a) * r, Math.sin(a) * r, y);
  };
  const band = (k, r, d, outer, back, color) =>
    rim.quad(point(k, r, d), point(k + 1, r, d), point(k + 1, outer, back), point(k, outer, back), color);
  for (let k = 0; k < 24; k++) {
    band(k, 7, -.55, 7.4, -.75, C.bone);
    band(k, 7.4, -.75, 8.5, -.75, k % 3 ? belt : ochre);
    band(k, 8.5, -.75, 8.8, -.42, C.dark);
    band(k, 8.8, -.42, 8.8, .5, clay);
    band(k, 8.8, .5, 7, .5, C.dark);
    band(k, 7, .5, 7, -.55, ochre);
  }
  const h = pivot[1] + 20;
  place(c, s, new Body('Hinge').box(c.p(s, 0, -h / 2 - 7.8, y), [5, h, 2.6], 0, C.deep)
    .box(pivot, [6, 1.35, 2.8], 0, C.dark));
  place(c, s, rim, { doubleSided: true, cue: {
    by: 'runner', zone: [...c.p(skin, 0, 0, surface), 14, 2.6, 14],
    from: { turn: 88, axis: [1, 0, 0], pivot }, seconds: .55, ease: 'slide', dust: 0,
  } });
}

function orchestra(c) {
  beat(c, 50, 12, 13.4, 5.1, 9.6);
  pylons(c, 83, 10, 0, 8, 4, false);
  // Symmetric supports read as a bridge from below and as a final portal from above.
  pylons(c, 139, 14, 0, 17, 5.8);
  pylons(c, 213, 11, 0, 14, 4.5);
  pylons(c, 306, 11, 1.5, 8, 4, false);
  for (const s of [385, 427, 474]) pylons(c, s, 14.2, c.y(s), 9, 4.5, false);
  pylons(c, 520, 15, -15, 13, 4);
  pylons(c, 634, 11, -15, 11.5, 3.5);
  // The loop has a frame of its own. Give the drums and the two cups a much
  // larger, dark counterform behind them. Their centres follow the line of play.
  for (const [s, lift, r] of [[858, 2.8, 10], [926, 1, 7.2], [968, 1, 7.2], [1013, 2, 11], [1222, 4, 10.6]]) {
    place(c, s, disc(c, s, -13.5, c.y(s) + lift, r, 90, true));
  }
  for (const s of [676, 1350, 1886]) {
    // The turn itself is a quarter of a giant drum.
    const b = new Body('Inside rim');
    b.drum(c.p(s, 29, -29), 18, 16, 32, 20, belt);
    b.drum(c.p(s, 29, 2.9), 16, 17, 2, 20, clay);
    b.drum(c.p(s, 29, 4.8), 17, 17, .65, 20, ochre);
    b.drum(c.p(s, 29, 5.45), 16.4, 16.4, .25, 20, C.bone);
    b.drum(c.p(s, 29, 5.7), 12, 12, .23, 20, clay);
    place(c, s, b);
  }
  pylons(c, 1430, 12, -17, 13, 4.2);
  pylons(c, 1530, 14, -16, 9, 4.5, false);
  pylons(c, 1748, 11, -5, 14, 4.5, false);
  liftRim(c, 1805, 0, 1795, -7);
  liftRim(c, 1849, 2.5, 1838, -5);
  pylons(c, 1919, 12, -6, 15, 4.5, false);
  pylons(c, 2044, 11, -6, 11, 4, false);
  pylons(c, 2203, 11, 7, 10, 3.8);
  pylons(c, 2320, 11, 7, 10, 3.8, false);
  // Keep the entire moving gate behind the last restart and its camera.
  beat(c, 2430, 2398, 15, 6.1, 11);
  // The crystal sits in front of the great drum, not inside its moving face.
  pylons(c, 2555.5, 13.5, 19.6, 22, 4.5, false);
  for (const sign of [-1, 1]) place(c, 2546, disc(c, 2551, sign * 13.5, 29, 7.1));
  pylons(c, 2607, 12, 19.6, 14, 5);
  place(c, 2607, disc(c, 2604, 0, 34, 5.2));
}

export function stage(c) {
  valley(c);
  orchestra(c);
  for (const note of c.notes) {
    if (note.kind === 'deck') deck(c, note);
    if (note.kind === 'edge') band(c, note);
    if (note.kind === 'rail') rim(c, note);
    if (note.kind === 'drum') foot(c, note);
    if (note.kind === 'pop') pop(c, note);
  }
}

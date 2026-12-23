// 7 SERPENT RAILS — ride, climb, ride, behind the temple. The first rail ends in the air: he taps across to the one beside it. Over a low
// pier into the long dive, round behind the temple and up onto a broken tower. A torn net to climb, a moa to pass and a gap to jump.
// Then two rails side by side: fruit on the one that goes through, crates on the one that does not. In the last dive the rail breaks off at
// the bottom: he taps over to the one beside it, and that one takes him up to the plaza.
// Where he lands and rolls on to the next rail, the rail already runs along the last metres of the deck, a hand above it. So Grind catches
// it wherever he presses, and whoever forgets to press rolls past it. (.4 m above the deck it would throw him.)
import { C, SHOT, r3 } from '../kit.mjs';

/**
 * A line to ride. Seen from above it is straight pieces ['s', metres] and bends ['a', radius, degrees] (positive: to the right), from
 * (x, z) on a heading in degrees (0 north, 90 east). Its height starts at `y`; `slopes` are [metres along, slope] and the slope
 * changes evenly between them, so the rail has no kinks. Places on it are given as metres along, metres to the right, metres up.
 */
export class Ride {
  constructor(course, [x, y, z], heading, plan, slopes) {
    Object.assign(this, { course, slopes, parts: [], length: 0 }); let h = heading * Math.PI / 180;
    for (const [kind, n, turn] of plan) {
      const a = (turn ?? 0) * Math.PI / 180, len = kind === 's' ? n : n * Math.abs(a); this.parts.push({ from: this.length, len, x, z, h, bend: a / len });
      const p = this.plan(this.length + len, this.parts.length - 1); [x, z] = p; h += a; this.length += len;
    }
    this.y0 = y;
  }
  plan(s, i = Math.max(0, this.parts.findLastIndex(q => q.from <= s))) {
    const { from, x, z, h, bend } = this.parts[i], d = s - from, a = h + bend * d;
    return bend ? [x + (Math.cos(h) - Math.cos(a)) / bend, z - (Math.sin(a) - Math.sin(h)) / bend, a] : [x + Math.sin(h) * d, z - Math.cos(h) * d, a];
  }
  y(s) {
    let y = this.y0; const q = this.slopes;
    for (let i = 1; i < q.length && q[i - 1][0] < s; i++) { const [a, u] = q[i - 1], [b, v] = q[i], d = Math.min(s, b) - a; y += u * d + (v - u) / (b - a) * d * d / 2; }
    const [e, w] = q.at(-1); return s > e ? y + w * (s - e) : y;
  }
  heading(s) { return this.plan(s)[2] * 180 / Math.PI; }
  at(s, right = 0, up = 0) { const [x, z, a] = this.plan(s); return [r3(x + Math.cos(a) * right), r3(this.y(s) + up), r3(z + Math.sin(a) * right)]; }
  /** A rail along it from one place to another. */
  rail(from, to, { right = 0, up = 0, every = 3.5, nm = 'rail', ...more } = {}) {
    const n = Math.ceil((to - from) / every), w = this.course.leg(0, 0, 0, 'N');
    return w.rail(Array.from({ length: n + 1 }, (_, i) => { const [x, y, z] = this.at(from + (to - from) * i / n, right, up); return [-z, x, y]; }), { nm, ...more });
  }
  fruit(from, to, { right = 0, up = 0, every = 4 } = {}) { const n = Math.round((to - from) / every), w = this.course.leg(0, 0, 0, 'N'); for (let i = 0; i <= n; i++) { const [x, y, z] = this.at(from + (to - from) * i / Math.max(1, n), right, up); w.fruit(-z, x, y); } }
  /** The camera's line along it. */
  cam(from, to, every = 5, right = 0) { const n = Math.max(1, Math.round((to - from) / every)); for (let i = 0; i <= n; i++) this.course.cam(...this.at(from + (to - from) * i / n, right)); }
}

/** The scripted player taps from one rail to the next: he lets go of Grind to jump and presses it again in the air, as a person must. */
export function tap(course, ride, on, off, right, other = ride, ahead = off + 2.4, across = 0) {
  course.move({ do: 'grind', on: ride.at(on, right), off: ride.at(off, right), to: other.at(ahead, across) }); let n = 0;
  Object.defineProperties((course.side ?? course.route).at(-1), { hold: { get() { n = 0; return 'tap'; } }, onto: { get() { return n++ < 9 ? undefined : 'rail'; } } });
}
/** Crates threaded on a rail: he bursts them as he rides. `float` is only for the static check, which looks for a floor under a crate. */
export function threaded(course, ride, places, right, kinds = []) {
  places.forEach((s, i) => Object.defineProperty(course.add({ t: 'crate', p: ride.at(s, right, .1), kind: kinds[i] ?? 'wood' }), 'float', { value: true }));
}

export function build(course, a) {
  const DARK = { c: C.temple2, nm: 'ruin', edgeGrinding: false }, low = { bottom: -40, ...DARK };
  /**
   * A ruin: light paving a metre thick in slices [f0, f1, r0, r1], and the dark mass it lies on. The mass is set a little back and runs up
   * inside the paving: if it ended under it, its own top would be a second lip where he could hang.
   */
  const ruin = (leg, y, bottom, ...slices) => slices.forEach(([f0, f1, r0, r1, more], i) => {
    leg.block(f0, f1, r0, r1, y, { h: 1, c: C.floor2, nm: 'paving', ...more }); leg.block(f0 + (i ? -.3 : .1), f1 - .1, r0 + .1, r1 - .1, y - .1, { ...DARK, bottom });
  });
  /** The last metres before a rail are golden, and only the rail can be ground there. What he jumps or climbs onto is golden too. */
  const HEAD = { c: C.ledge, nm: 'bridge head', edgeGrinding: false }, LEDGE = { c: C.ledge };
  // ---- the end of the wall: the first rail starts at its lip -------------------------------------------------------------------
  ruin(a, -.1, -48, [0, 4.2, -4.8, 4.8, { c: C.floor, nm: 'last platform' }], [4.2, 7.2, -4.8, 4.8, HEAD]);

  // ---- ride one: two rails side by side over a pier. Crates sit on the left one: tap across. Whoever rides on lands on the pier too
  const A = new Ride(course, [148, 34.1, -888], 0, [['s', 24]], [[0, -.06], [8, -.14], [24, -.14]]);
  const B = new Ride(course, [145, 32.5, -894.5], 0, [['s', 27]], [[0, -.12], [6, -.17], [27, -.17]]);
  A.rail(0, A.length, { nm: 'rail A' }); B.rail(0, B.length, { nm: 'rail B' }); threaded(course, B, [16, 19.4, 22.8], 0);
  ruin(course.leg(146.5, 27, -906, 'N'), 0, -67, [0, 26.6, -6, 6], [26.6, 35.4, -6, 6, HEAD]);
  // ---- the long dive: through a broken gate, round to the west behind the temple, and up onto the stump tower ----------------------
  const D = new Ride(course, [146.5, 27.2, -942.2], 0, [['s', 38], ['a', 30, -90], ['s', 11]], [[0, -.08], [10, -.4], [53, -.4], [67, 0], [80, .36], [89, .36], [96, .06]]);
  D.rail(-9, D.length, { nm: 'the dive' }); D.fruit(14, 66, { every: 4 });
  course.box([137.6, -40, -966], [141.4, 37, -960], { ...DARK, nm: 'gate' }); course.box([151.6, -40, -966], [155.4, 33, -960], { ...DARK, nm: 'gate' }); course.box([141.4, 32.4, -965.6], [151.6, 36.2, -960.4], { ...DARK, c: C.temple, nm: 'gate lintel' });

  // ---- the stump tower: a torn net takes him off his board. He leaps from its lower half to the upper one. On top the checkpoint, a moa
  // further on, and the temple's dark back at his left ----------------------------------------------------------------------------------
  const e = D.at(D.length), t = course.leg(r3(e[0] + 2), r3(e[1] - .6), r3(e[2]), 'W');
  ruin(t, 0, -40, [0, 19.35, -6, 6]);
  t.net(19.35, .8, 3.7, { len: 3.3, w: 5.8, nm: 'torn net, lower half' }); t.net(19.35, -4.2, 5.6, { len: 3.4, w: 2.6, nm: 'torn net, upper half' });
  for (const [f, s, h] of [[9, -1, 1.4], [14, -1, 3.4], [12, 1, 2]]) t.block(f, f === 9 ? 14 : 19.2, s * 5.6, s * 7.2, h, low);
  ruin(t, 5.6, -40, [19.35, 23.2, -7.2, 7.2, LEDGE], [23.2, 30, -7.2, 7.2]); t.checkpoint(21.8, -3.8, 5.6, 'stump tower'); t.enemy('moa', 27, 0, 5.6, { walk: 'across', range: 3.2, speed: 2 }); t.crates(27.6, 5.4, 'w/ww', 5.6);
  // ---- its broken neighbour, one wide gap away -------------------------------------------------------------------------------------
  t.arc(30, 34.8, { y0: 5.6, y1: 4.4 }); ruin(t, 4.4, -40, [34.8, 44.6, -6, 6, LEDGE]); t.crates(38.6, -4.4, 'w/ww', 4.4);

  // ---- ride two: side by side again. Fruit on the rail that goes through, crates and a life on the one that does not ---------------
  const P = new Ride(course, t.at(44.4, 0, 4.6), -90, [['s', 35]], [[0, -.06], [7, -.13], [17, -.13], [25, .06], [31, .16], [35, .1]]);
  P.rail(0, P.length, { right: -1.5, nm: 'fruit rail' }); P.fruit(5, 31, { right: -1.5, up: .3, every: 3.2 });
  P.rail(0, 22.5, { right: 1.5, nm: 'crate rail' }); threaded(course, P, [4.6, 7.7, 10.8, 13.9], 1.5, ['wood', 'wood', 'wood', 'life']);
  // ---- a ruin to roll across: the checkpoint stands in his way, to burst, and the last rail starts behind it --------------------------
  const p = P.at(P.length), v = course.leg(r3(p[0] + 2), r3(p[1] - .7), p[2], 'W');
  ruin(v, 0, -40, [0, 13, -6, 6], [13, 21, -4.4, 6, HEAD]); v.checkpoint(10, -1.5, 0, 'last ruin'); v.crates(8, 4.4, 'ww/ww', 0);
  // ---- the last dive: round to the south, and at its bottom over to the rail beside it, which climbs onto the plaza's rim -------------------
  const r = 28, q = v.at(21.8, 0, .2), Z = new Ride(course, q, -90, [['s', r3(q[0] + 21 - r)], ['a', r, -90], ['s', r3(-941 - (q[2] + r))]], [[0, -.08], [9, -.4], [45, -.4], [58, 0], [70, .325], [78, .325], [86.5, .1]]);
  Z.rail(-5.8, 62, { nm: 'the last dive' }); Z.rail(43, Z.length, { right: 3, nm: 'the last rail' }); Z.fruit(14, 46, { every: 4 }); for (const [s, right, up] of [[51, .6, .8], [55, 1.5, 1.3], [59, 2.4, .8]]) Z.fruit(s, s, { right, up }); Z.fruit(66, 78, { right: 3, every: 4 });

  // ---- the camera's line -----------------------------------------------------------------------------------------------------------
  a.cam(-4, -1.5); a.cam(2, -1.5); A.cam(0, 24, 6, -1.5); for (const z of [-918, -924, -930, -936]) course.cam(146.5, 27, z); D.cam(2, D.length, 5);
  for (const [f, y] of [[4, 0], [10, 0], [16, 0], [22, 5.6], [27, 5.6], [33, 5], [39, 4.4]]) t.cam(f, 0, y); P.cam(0, P.length, 5); for (const f of [5, 11, 17]) v.cam(f); Z.cam(1, 36, 5); for (const [s, right] of [[41, .3], [46, .9], [51, 1.5], [56, 2.1], [61, 2.7]]) course.cam(...Z.at(s, right)); Z.cam(66, Z.length, 5, 3);
  t.view(17, 38, -13, 13, -.4, 15, { dist: 16, tilt: 2, aim: 6, fov: 60, feather: 6, turn: -25, nm: 'the temple from behind' });

  // ---- the scripted player ---------------------------------------------------------------------------------------------------------
  tap(course, A, 0, 12, 0, B, 8); course.move({ do: 'grind', on: B.at(12), to: [146.5, 27, -930] });
  course.move({ do: 'grind', on: D.at(-9), to: t.at(8, 0, 0) });
  t.act('climb', 18.6, 0, 2.2, { off: false }).act('leap', 18.6, -4.2, 3.4, { onto: 'net', hold: 'tap' }).act('climb', 21, -4.2, 5.6); course.move({ do: 'dismount' });
  t.run(24, -1.6, { y: 5.6, spin: 5 }).run(27, -.6, { y: 5.6, spin: 5 }).hop(30, 36.8, { r: 0, y: 5.6, y1: 4.4 }).run(41, -1.5, { y: 4.4 });
  course.move({ do: 'grind', on: P.at(0, -1.5), to: v.at(8, 0, 0) });
  tap(course, Z, -5.8, 49, 0, Z, 51.4, 3); course.move({ do: 'grind', on: Z.at(68, 3), to: [-24, 0, -930] }); course.move({ do: 'dismount' });
  course.alt('crate rail', t.at(38, 0, 4.4), () => { tap(course, P, 0, 15.6, 1.5, P, 18, -1.5); course.move({ do: 'grind', on: P.at(27, -1.5), to: v.at(8, 0, 0) }); }, [-1, 0, 0]);
  course.alt('off the end of A', a.at(2, 0, 0), () => { course.move({ do: 'grind', on: A.at(0), to: [146.5, 27, -926] }); course.move({ do: 'grind', on: D.at(-9), to: t.at(8, 0, 0) }); }, [0, 0, -1]);
  course.rides = { A, B, D, P, Z };
}

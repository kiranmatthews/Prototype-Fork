// 10 SUN RAIL — the reward. From between the horns of the crown down to the head of the High Causeway: one long plunge over the
// whole way he came, twins that change places, a wide bend over the jungle, and a last leap straight at the causeway's arch.
// Three broken towers stand between the rides. Each rail throws him high over a tower top: he lands on his board, bursts a
// checkpoint and rolls on to the next rail.
import { C, Leg, r3 } from '../kit.mjs';
import { Ride, tap } from './serpent-rails.mjs';

/** A leg on any heading in degrees (0 north, 90 east), for towers that stand square to a slanting rail. */
class Slant extends Leg {
  constructor(course, [x, y, z], deg) { super(course, x, y, z, 'N'); const a = deg * Math.PI / 180; this.h = { f: [Math.sin(a), -Math.cos(a)], r: [Math.cos(a), Math.sin(a)], yaw: -deg }; }
  block(f0, f1, r0, r1, y, more = {}) { return super.block(f0, f1, r0, r1, y, { yaw: this.yaw(), ...more }); }
}

export function build(course, a, next) {
  const HIGH = 3; // how far above a tower a rail lets go of him
  const HOP = 1.1; // how much higher the last rail goes on behind its break: who does not jump falls short
  /**
   * The last metres of a tower are golden, and only the rail can be ground there. The next rail runs along them already, a hand above the
   * paving, so that Grind catches it wherever he presses, and whoever forgets to press rolls on over it. (.4 m up it would throw him.)
   */
  const HEAD = { c: C.ledge, nm: 'bridge head', edgeGrinding: false };
  /** The tower at the end of a ride: f 0 is the rail's end, y 0 the paving he lands on. */
  const tower = ride => { const p = ride.at(ride.length); return new Slant(course, [p[0], r3(p[1] - HIGH), p[2]], ride.heading(ride.length)); };
  /** Paving in slices [f0, f1, r0, r1], so that its outline is broken, */
  const top = (d, ...slices) => { for (const [f0, f1, r0, r1, more] of slices) d.block(f0, f1, r0, r1, 0, { h: 1.6, nm: 'tower top', ...more }); };
  /** and the one great column it lies on: a head, and a slim shaft, so that it stands in nobody's view below. */
  const column = (d, f, r, w, head = [w + 5, w + 1]) => { const m = { c: C.temple2, nm: 'great column', edgeGrinding: false }; d.block(f - head[0] / 2, f + head[0] / 2, r - head[1] / 2, r + head[1] / 2, -1.6, { bottom: -4.4, ...m }); d.block(f - w / 2, f + w / 2, r - w / 2, r + w / 2, -4.4, { bottom: -14 - d.y, ...m }); };
  /** What is left of its walls: they keep him on the paving. */
  const wall = (d, f0, f1, side, h, r = 4.4, w = 1.6) => d.block(f0, f1, side * r, side * (r + w), h, { bottom: 0, c: C.temple2, nm: 'broken wall' });

  // ---- the tongue between the horns: the rail starts at its lip ------------------------------------------------------------------
  a.block(-1.4, 6.4, -3, 3, -.1, { h: 1, c: C.ledge, nm: 'tongue' });

  // ---- ride one: the plunge. Nothing is asked. South, then south-east past the temple's corner ----------------------------------------
  const R1 = new Ride(course, [60, 84.2, -865], 180, [['s', 10], ['a', 60, -30], ['s', 47]], [[0, -.12], [8, -.4], [51, -.4], [61, 0], [72, .38], [80, .38], [88.4, .05]]);
  R1.rail(0, R1.length, { nm: 'the plunge' }); R1.fruit(12, 72, { every: 4 });
  // ---- first tower: he bursts through a row of crates --------------------------------------------------------------------------------
  const d1 = tower(R1); top(d1, [-1, 5, -4.4, 6], [5, 13.4, -6, 6], [13.4, 16, -6, 6, HEAD], [16, 21.7, -6, 3.6, HEAD]); column(d1, 10.5, 0, 8); wall(d1, 6.4, 10.6, -1, 4.6); wall(d1, 10.6, 19, -1, 1.4); wall(d1, 7, 15.4, 1, 1.4);
  d1.checkpoint(12, 0, 0, 'first tower'); d1.crate(12, -1.6, 0); d1.crate(12, 1.6, 0);

  // ---- ride two: twins. Each breaks off where the other is whole: over to the left, and back again ----------------------------------------
  const h2 = R1.heading(R1.length), R2 = new Ride(course, d1.at(22, 0, .2), h2, [['s', 82]], [[0, -.12], [11, -.14], [18, -.4], [38, -.4], [48, 0], [58, .42], [65, .42], [71, .08], [82, .03]]);
  R2.rail(-8, 25, { nm: 'right twin' }); R2.rail(7, 77, { right: -3, nm: 'left twin' }); R2.rail(58, 82, { nm: 'right twin again' });
  R2.fruit(4, 8, { every: 4 }); for (const [s, r, up] of [[13.5, -.6, .5], [16.5, -1.5, .8], [19.5, -2.4, .4], [71.5, -2.4, .5], [74.5, -1.5, .8], [77.5, -.6, .5]]) R2.fruit(s, s, { right: r, up }); R2.fruit(26, 64, { right: -3, every: 5.4 });
  // ---- second tower: it is split from top to bottom. A gap to jump. The next rail starts only at the far end of the paving: whoever jumps
  // far must not come down on its first metre ----------------------------------------------------------------------------------------------
  const d2 = tower(R2); top(d2, [-1, 6, -6, 4.4], [6, 15, -6, 6], [15, 19.4, -4.4, 3.2]); column(d2, 9, 0, 7); wall(d2, 7, 14, -1, 1.4); wall(d2, 7.6, 14, 1, 3.4);
  top(d2, [23.6, 32.9, -3.6, 3.6, HEAD]); column(d2, 28.2, 0, 5, [6.4, 6]); d2.checkpoint(11, 0, 0, 'second tower'); d2.arc(19.4, 23.6, { n: 3, up: 1.2 });

  // ---- ride three: one wide bend, out over the jungle and round to the south ---------------------------------------------------------------
  const R3 = new Ride(course, d2.at(33.2, 0, .2), h2, [['s', 1.8], ['a', 52, -29.32], ['a', 52, 59.32]], [[0, -.14], [6, -.4], [48.1, -.4], [57, 0], [67.8, .38], [75.2, .38], [82.2, .06]]);
  R3.rail(-2.2, R3.length, { nm: 'the wide bend' }); R3.fruit(10, 66, { every: 4 });
  // ---- third tower: a broken gate, and a tongue that points at the causeway -----------------------------------------------------------------
  const e3 = R3.at(R3.length), d3 = course.leg(205, r3(e3[1] - HIGH), e3[2], 'S'); top(d3, [-1, 13.4, -6.5, 6.5], [13.4, 15, -6.5, 6.5, HEAD], [15, 21.7, -3, 3, HEAD]); column(d3, 7.4, 0, 8); d3.block(13.9, 20.6, -1.8, 1.8, -1.6, { bottom: -4.4, c: C.temple2, nm: 'great column', edgeGrinding: false });
  wall(d3, 7, 12.6, -1, 1.4, 4.9); wall(d3, 7, 12.6, 1, 1.4, 4.9); wall(d3, 12.6, 15, -1, 5.6, 3.5, 3); wall(d3, 12.6, 15, 1, 3.4, 3.5, 3); d3.checkpoint(10.4, 0, 0, 'third tower');

  // ---- ride four: the last leap. The rail breaks off and goes on a step higher: a jump counts for the last seven metres before the break ------
  const R4 = new Ride(course, d3.at(22, 0, .2), 180, [['s', r3(-504 - e3[2] - 22)]], [[0, -.14], [5, -.385], [13, -.385], [20, -.04], [31, -.04], [39, -.4], [52, -.4], [60, 0], [67, .38], [69.5, .38], [74.5, .08]]);
  R4.rail(-8, 23, { nm: 'the last leap' }); R4.rail(28.5, R4.length, { up: HOP, nm: 'home' }); R4.fruit(4, 20, { every: 4 }); for (const [s, up] of [[23.4, .9], [25.6, 1.5], [27.8, 1.6]]) R4.fruit(s, s, { up }); R4.fruit(36, 60, { up: HOP, every: 4.8 });

  // ---- what kills a fall: he may not come down alive and far back, on the walk of the great wall or on the temple's stairs --------------------
  course.pit(110, 180, -729, -699, 50.6, { floor: false, nm: 'fall from the rail' });
  course.pit(40, 110, -846, -750, 58, { floor: false, nm: 'fall from the plunge' }); course.pit(52, 90, -856, -846, 66, { floor: false, nm: 'fall from the plunge' });

  // ---- the camera's line --------------------------------------------------------------------------------------------------------------------------------
  a.cam(-4); a.cam(2); R1.cam(0, R1.length, 5); for (const f of [5, 11, 17]) d1.cam(f); R2.cam(2, R2.length, 5); for (const f of [5, 11, 17, 23, 28]) d2.cam(f);
  R3.cam(2, R3.length, 5); for (const f of [5, 11, 17]) d3.cam(f); R4.cam(2, R4.length, 5);
  // from straight behind he would hide the break in the last rail himself: here the lens stands a little to his left
  d3.view(23, 62, -11, 11, -20, 12, { dist: 15, tilt: 15, aim: 2, fov: 59, feather: 9, turn: 20, nm: 'the break in the rail' });

  // ---- the scripted player ------------------------------------------------------------------------------------------------------------------------------
  course.move({ do: 'grind', on: R1.at(0), to: d1.at(7, 0, 0) }); tap(course, R2, -8, 12, 0, R2, 14.4, -3); tap(course, R2, 12, 70, -3, R2, 72.4, 0); course.move({ do: 'grind', on: R2.at(79), to: d2.at(7, 0, 0) });
  course.move({ do: 'hop', edge: d2.at(19.4, 0, 0), to: d2.at(26.4, 0, 0), hold: 'tap' }); course.move({ do: 'grind', on: R3.at(-2.2), to: d3.at(7, 0, 0) });
  const home = { at: (s, right) => R4.at(s, right, HOP) }; tap(course, R4, -8, 20.4, 0, home, 31.5); course.move({ do: 'grind', on: home.at(31.5, 0), to: [205, 30, -496] });
  // whoever has stepped off his board does all of it from a walk
  course.alt('twins from a walk', d1.at(13, 0, 0), () => { tap(course, R2, -8, 12, 0, R2, 14.4, -3); tap(course, R2, 12, 70, -3, R2, 72.4, 0); course.move({ do: 'grind', on: R2.at(79), to: d2.at(7, 0, 0) }); }, [Math.sin(h2 * Math.PI / 180), 0, -Math.cos(h2 * Math.PI / 180)]);
  // the left twin throws him onto the tower as well, if he stays on it
  course.alt('left twin to its end', d1.at(13, 0, 0), () => { tap(course, R2, -8, 12, 0, R2, 14.4, -3); course.move({ do: 'grind', on: R2.at(16.5, -3), to: d2.at(7, -2, 0) }); }, [Math.sin(h2 * Math.PI / 180), 0, -Math.cos(h2 * Math.PI / 180)]);
  course.alt('second tower on foot', d2.at(14, 0, 0), () => { course.move({ do: 'hop', edge: d2.at(19.4, 0, 0), to: d2.at(25.8, 0, 0), hold: 'full' }); course.move({ do: 'grind', on: R3.at(-2.2), to: d3.at(7, 0, 0) }); }, [Math.sin(h2 * Math.PI / 180), 0, -Math.cos(h2 * Math.PI / 180)]);
  course.alt('last leap from a walk', d3.at(12, 0, 0), () => { tap(course, R4, -8, 20.4, 0, home, 31.5); course.move({ do: 'grind', on: home.at(31.5, 0), to: [205, 30, -496] }); }, [0, 0, 1]);
  course.rides = { R1, R2, R3, R4 }; course.sides = {};
}

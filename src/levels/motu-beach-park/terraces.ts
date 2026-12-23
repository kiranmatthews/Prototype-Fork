import { arcade } from '../../parkKit/arcade';
import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import { onGround, onWall, hang } from '../../parkKit/pictures';
import type { Zone } from '../../parkKit/plan';
import { shore, stripe } from '../../parkKit/shore';
import { section } from '../../parkKit/surfaces';
import type { Lava } from './fire';
import { EAST_ROAD, FIRST, GALLERY, PROCESSION, RIM, SECOND, Y, pro, xz, type XZ } from './lines';
import { fireBowl, plantLine } from './props/beach';
import { DARK, PALE, STEPS, STEPS_DARK, level, loop, type Site } from './site';

// THE TERRACES: the mountain's side from the rim down to the street, in three walls one over the other. On the ledges between them
// fire and warm water are led by hand: over the first terrace a glowing crack runs between slabs of basalt to THE DIVING STONE, which
// stands out over the wall; under it, where the last of the fire meets the water, lies THE HOT SPRING. The Procession comes down on
// their west side, the water's way on their east.
//
// The garden's rule: basalt cools in hexagons, so every edge of the garden runs one of three ways, 37, 97 or 157 degrees: 37 is
// the way of the dive. What stands along the Procession is square to it.

/** A frame of its own on the plan: metres ahead on a bearing, metres to the right of it, and a height. */
const frame = (at: XZ, way: number) => { const [x, z] = P.bearing(way); return (ahead: number, right = 0, y = 0): Point => [at[0] + x * ahead - z * right, y, at[1] + z * ahead + x * right]; };
/** The dive: metres from the rim's lip (the wall's foot is at 6, the first terrace's edge at 24.3, the second's at 52.7). */
const dive = frame([21.3, 82.1], 37);
/** The spring: metres along it (towards the gallery) and metres from its middle towards the mountain. */
const spring = frame([32.5, 45.8], 113);
const DEEP = 2.8;
/** Its lip: two round ends that a hip parts on the side of the view, and a straight shore on the side of the mountain. */
const SPRING: Curve = (() => {
  const arc = (u: number, v: number, r: number, from: number, to: number, n: number): Point[] => Array.from({ length: n + 1 }, (_, i) => { const a = (from + (to - from) * i / n) * Math.PI / 180; return spring(u + Math.cos(a) * r, -(v + Math.sin(a) * r), Y.second); });
  return C.plot(...arc(-3.6, 0, 5, 270, 57.2, 18), ...arc(.194, 5.88, 2, 237.2, 301.5, 4), ...arc(3.8, 0, 4.9, 121.5, -90, 18), ...[-.75, -.5, -.25].map(k => spring(.1 + k * -7.4 - 3.7, 4.95, Y.second)));
})();

// The way back up, by the sea. From the street the East road climbs along the wall; from the second terrace THE SEA LOOP goes on, out over
// the surf on arches and round to the first. It begins on THE BASTION, behind the flume's end.
/** The middle of the loop's road, from the bastion down: 7 degrees, level at both its ends. */
const LOOP: Curve = (() => {
  const e = .1, soft = (t: number): number => (t < e ? t * t / (2 * e) : t > 1 - e ? 1 - e - (1 - t) ** 2 / (2 * e) : t - e / 2) / (1 - e);
  return C.lift(C.spline([[73, 83.2], [79.6, 85.6], [86.6, 86.8], [93.1, 84.3], [95.9, 78.2], [93.4, 72], [87.2, 69.3], [81.6, 70.1], [76.4, 71.4], [71.4, 71]], { step: 1.9 }), t => C.lerp(Y.first, Y.second, soft(t)));
})();
const LANE = 3.5, side = (c: Curve, s: 'left' | 'right', off = LANE): Curve => C.offset(c, off, s), first = (c: Curve): Point => c.points[0], last = (c: Curve): Point => c.points[c.points.length - 1];

/** Returns the foot of the lowest wall: the street is laid up to it. */
export function terraces(site: Site, { tongue, flume }: Lava): Curve {
  const { plan } = site, z = plan.zone('Terraces'), glow = plan.zone('Glow'), s1 = Y.first, s2 = Y.second, half = 12.8;
  // ---- THE THREE WALLS, each in its own pattern, with plain mouths where one rides down them. The water's way comes down the two
  // lower ones as a fall, and the last of the fire under the Diving Stone. (Each begins beside its flight, in the hubba's stone: laid back into
  // its bank it is higher than the steps are, and would come out between them)
  const by = (lip: Curve, s: number, r = 4): number => C.reach(lip, ...xz(pro(s, r))).s, end3 = C.reach(SECOND, 68.45, 61.4).s, edge2 = C.part(SECOND, 0, end3);
  const tops = [C.part(RIM, by(RIM, 0), C.lengthOf(RIM)), C.part(FIRST, by(FIRST, 26), C.lengthOf(FIRST)), C.part(SECOND, by(SECOND, 52), end3)] as const, lows = [s1, s2, Y.bank] as const, hues = ['lava', 'sun', 'reef'] as const, plain = ['ember', 'sun-floor', 'reef-floor'] as const, flights = [0, 26, 52] as const, fall = dive(24.3), spill = C.nearest(tops[1], fall[0], fall[2]);
  const walls = tops.map((lip, k) => shore(z, `Terrace wall ${k + 1}`, lip, {
    down: 'left', foot: 5.8, to: lows[k],
    mouths: [{ at: xz(pro(flights[k], 8)), width: 7.4, ease: 4.5, steepest: 33, foot: 5.4, crown: 3.4, paint: plain[k] }, ...(k === 2 ? [{ at: [58.6, 40.5] as XZ, width: 9, ease: 5, steepest: 33, foot: 6, crown: 3.6 }] : k === 1 ? [{ at: [58.8, 78] as XZ, width: 8.4, ease: 2.8, steepest: 34, foot: 5.4, crown: 3.4 }] : [])],
    gaps: [...(k === 2 ? [{ at: xz(GALLERY.points[0]), width: 8.4 }] : k === 1 ? [{ at: xz(fall), width: 7 }] : [])],
    divide: null, paint: (p, i) => { const d = k ? Math.abs(p[0] - 58.7) : 99; return d < 5.4 ? ['band', 'falls'] : d < 6.5 ? ['white', 'white'] : k === 1 && i === spill ? ['lava-glow', 'lava-glow'] : [k ? 'band-coral' : 'band-lava', hues[k]]; },
  })), feet = walls.map(w => w.foot), far = C.distances(tops[1]);
  const corner = shore(z, 'Terrace wall 1 west', C.part(RIM, 0, by(RIM, 0, -4)), { down: 'left', foot: 5.8, to: s1, coping: false, divide: null, paint: () => ['band-lava', 'lava'] }).foot; z.coping(C.part(RIM, 0, by(RIM, 0, -4) - 2), 'left'); // (it stops before the hubba of the first flight: a line that runs into a body takes him in with it)
  // (a sun on the plain bank beside the second flight, which lies in the shade all day and is looked at from the whole terrace)
  onWall(z, 'Bank sun', 'mural-sun', tops[1], { down: 'left', to: s2, foot: 5.4, crown: 3.4, steepest: 33 }, { at: far[C.nearest(tops[1], ...xz(pro(26, 8)))], wide: 6.2, tall: 6.2, top: 2.8, lift: .05 });
  onWall(glow, 'Lava fall', 'lava-hot', tops[1], { down: 'left', foot: 5.8, to: s2 }, { at: (far[spill] + far[spill + 1]) / 2, wide: .7, tall: 8.6, top: 0, lift: .04 });
  cheek(z, walls[0].made.ends[1], s1, 'left', { top: 'basalt', deck: 0 }); cheek(z, walls[1].made.ends[1], s2, 'left', { deck: 0 });
  // (over the first cheek, on to the flume's body: one looked under the rim there)
  z.face('Terrace side', 'stone', C.curve([[23.6, Y.rim, 83.8], [25.58, Y.rim, 82.91]]), s1 - 2.5, 'left');

  // ---- THE GROUNDS, and the mountain's rock kept well under them (a rock's edge close under a deck is a lip to the board)
  const rimOf = (a: XZ, b: XZ, y: number): Curve => C.lift(C.offset(C.slice(tongue.right, a, b), 1, 'right'), y), w1 = rimOf([-6, 70], [-3, 51], s1);
  // (terrace 1 ends along the flume's inner rim: the flume's own floor runs out to the lip, and a plate lies close under it)
  const shoreline = level(C.offset(flume.left, .86, 'left'), s1), bend = C.part(shoreline, C.reach(shoreline, 25.2, 84.6).s, 1e3);
  z.ground('Terrace 1', 'basalt', C.plot(feet[0], corner, C.reverse(w1), C.part(FIRST, 0, C.reach(FIRST, last(bend)[0], 78).s), bend), [], { spacing: 6 });
  z.ground('Plate', 'lagoon-floor', C.path([[53.2, 77.97], [64, 77.97], [64, 84.4], [53.2, 84.4]], { closed: true, y: s1 - .05, straight: 1e3 }), [], { spacing: 1e3 });
  z.ground('Terrace 1', 'basalt', C.path([[24.8, 82.2], [26.3, 82.2], [26.3, 83.5], [24.8, 83.5]], { closed: true, y: s1 - .05, straight: 1e3 }), [], { spacing: 1e3 });
  site.keep(level(C.plot(RIM, C.reverse(w1), FIRST, [66, 0, 81.4], [62.4, 0, 87], [51.4, 0, 91], [38, 0, 90], [25, 0, 85]), s1), { under: 1.5 });
  site.keep(level(loop(RIM, C.offset(RIM, 10, 'right')), Y.rim), { under: 1.6 });
  z.face('Terrace side', 'stone', C.curve([...w1.points, FIRST.points[0], pro(26, -7.2, s1)]), -1, 'left');
  // (terrace 2: its west side is a straight wall along the Procession; in the east it goes on to the two roads and the bastion)
  const west = [pro(34.9, -4.55, s2), pro(34.9, -7.2, s2), pro(52, -7.2, s2)] as const, east: readonly Point[] = [first(side(EAST_ROAD, 'left')), first(side(EAST_ROAD, 'right')), last(side(LOOP, 'right')), last(side(LOOP, 'left')), first(side(LOOP, 'left')), [65, s2, 78] as Point].map(q => [q[0], s2, q[2]] as Point);
  z.ground('Terrace 2', 'terrace', C.plot(feet[1], ...west, edge2, ...east), [SPRING], { spacing: 6 });
  z.face('Terrace side', 'stone', C.curve([...west.slice(1), SECOND.points[0]]), -1, 'left'); z.face('Terrace side', 'stone', C.curve(east.slice(1, 5)), -5.6, 'left');
  // (in the crook of the two roads one looked in under the terrace)
  z.face('Terrace side', 'stone', C.curve([[71.7, s2, 67.7], [72.06, s2 - .5, 66.56]]), -5.6, 'right');
  site.keep(level(C.plot(FIRST, ...west, edge2, ...east), s2), { under: 1.5 });
  site.keep(level(loop(FIRST, C.offset(FIRST, 9, 'right')), s1), { under: 1.6 });
  site.keep(level(SPRING, s2 - DEEP), { under: 1, ledge: 1.5 });

  // ---- THE THREE FLIGHTS, each with a face of its own
  const step = (name: string, s: number, top: number, steps: number, run: number, paint: { tread: string; riser: string; side: string }, base?: number): P.Stairs => P.stairs(z, name, { at: xz(pro(s)), top, way: PROCESSION, width: 7, steps, run, paint, base });
  // fire: dark steps, whose risers glow for him who looks back up
  const one = step('Flight 1', 0, Y.rim, 32, .42, { ...STEPS_DARK, riser: 'ember' });
  for (const r of [-4, 4]) P.hubba(z, 'Flight 1 hubba', DARK, one, r, { over: .5, width: 1, before: 2.4, after: 2 });
  P.handrail(z, one, 0, { paint: 'rail-coral', before: 2, after: 1.6 });
  // sun: a landing half way, which goes on to the west as THE LOOKOUT; one long rail down over all of it
  const sunny = { ...STEPS, riser: 'sun-floor' }, up = step('Flight 2', 26, s1, 16, .38, sunny, s2), down = step('Flight 2 foot', 34.9, half, 16, .38, sunny);
  z.block('Lookout', PALE, C.path([pro(26.02, -7.2), pro(26.02, 3.55), pro(34.9, 3.55), pro(34.9, -7.2)].map(p => [p[0], p[2]] as const), { closed: true, y: half, straight: 1e3 }), (_, p) => p[0] < 6 ? -1 : s2);
  z.face('Lookout wall', 'stone', C.part(FIRST, 2.3, 4.9), half, 'left');
  // (its east hubba is one stone all the way, as the rail is; the west one leaves the Lookout open)
  P.ledge(z, 'Flight 2 hubba', PALE, C.curve([pro(23.6, 4, s1 + .5), pro(26, 4, s1 + .5), pro(31.7, 4, half + .5), pro(34.9, 4, half + .5), pro(40.6, 4, s2 + .5), pro(42.6, 4, s2 + .5)]), { width: 1, base: s2 });
  P.hubba(z, 'Flight 2 hubba', PALE, up, -4, { over: .5, width: 1, before: 2.4, after: .1, base: half }); P.hubba(z, 'Flight 2 hubba', PALE, down, -4, { over: .5, width: 1, before: .1, after: 2 });
  z.rail(C.curve([pro(24, 0, s1 + .85), pro(26, 0, s1 + .85), pro(31.7, 0, half + .85), pro(34.9, 0, half + .85), pro(40.6, 0, s2 + .85), pro(42.2, 0, s2 + .85)]), { height: .85, posts: 2.6 });
  // water: a cascade of pale steps to the street
  const three = step('Flight 3', 52, s2, 32, .42, { ...STEPS, riser: 'lagoon-floor' });
  for (const r of [-4, 4]) P.hubba(z, 'Flight 3 hubba', PALE, three, r, { over: .5, width: 1, before: 2.4, after: 1.335 }); // (each goes on in a nose: street.ts)
  P.handrail(z, three, 0, { paint: 'rail-teal', before: 2, after: 1.6 });
  // THE PARAPET: three ledges in one line down the Procession's west side, each 3.2 m under the last, over the lagoon
  for (const [from, to, y] of [[14, 25.7, s1], [26.4, 34.7, half], [36, 51.8, s2]] as const) P.ledge(z, 'Parapet', PALE, C.lift(C.straight(pro(from, -6.65), pro(to, -6.65), 20), y + .62), { width: 1.1, base: y });
  hang(z, 'Shoal', 'mural-shoal', pro(43.4, -7.2, 3.6), 283.3, { wide: 15, tall: 4 });

  // ---- THE FIRE GARDEN: the crack leads from the wall's foot up THE DIVING STONE, a tongue of basalt that rises half a metre and
  // stands out two metres over the wall
  // (its flanks are laid back as far as the edge: whoever comes along the terrace rolls over it)
  const tilt = (t: number): number => s1 - .02 + .52 * (t - 15.5) / 10.8, stone = [15.5, 18, 21, 24, 24.6, 25.6, 26.3];
  z.loft('Diving stone', ['lava-stone', 'basalt-dark', 'lava-stone', 'lava-stone'], C.curve(stone.map(t => dive(t, 0, tilt(t)))), (_, p, i) => { const w = [2.5, 2.4, 2.25, 2.1, 2.05, 2, .9][i], f = i < 4 ? .15 + Math.max(0, p[1] - s1) * 5 : 0, d = i < 4 ? p[1] - s1 + .02 : [.9, .8, .5][i - 4]; return [[w + f, -d], [w, 0], [-w, 0], [-w - f, -d]]; });
  crack(glow, [dive(4.6, .2), dive(6.4, -.3), dive(8.2, .5), dive(9.8, -.4), dive(11.6, .5), dive(13.4, -.4), dive(15.9, .3)].map(p => [p[0], s1, p[2]] as Point), 1.3);
  crack(glow, [[15.9, .3], [18.2, -.35], [20.6, .35], [23, -.3], [25.9, 0]].map(([t, r]) => dive(t, r, tilt(t))), .7);
  // THE LAVA STEPS: a plate that broke when it cooled, in three slabs, each half a metre over the last, with the fire between them.
  // (They stand back from the terrace's edge: between them and the stone's low root goes the way from the Procession to the sea)
  const steps = frame([34.7, 77.6], 157), plate: Curve = { closed: true, points: ([[-4.5, 0], [-3.8, -1.4], [3.8, -1.4], [4.5, 0], [3.8, 1.6], [3.7, 3.2], [2.9, 4.5], [2, 6], [1.3, 7.4], [-2.5, 7.4], [-3.2, 6], [-3.1, 4.5], [-3.7, 3], [-3.8, 1.6]] as const).map(([a, r]) => steps(a, r, s1)) };
  embers(glow, C.offset(plate, .4, 'out'), 'ember', .03); embers(glow, C.offset(plate, .12, 'out'), 'lava-glow', .06);
  for (const [a, r, long, high] of [[0, 0, 8.6, .45], [0, 3, 7, .9], [-.6, 6, 5, 1.4]] as const) slab(z, xz(steps(a, r)), 157, [2.5, long], s1 + high, s1);
  const pad = frame([44.6, 81.6], 97), round = (k: number): Curve => ({ closed: true, points: ([[4 + k, 0], [3.1 + k * .8, 1.5 + k], [-3.1 - k * .8, 1.5 + k], [-4 - k, 0], [-3.1 - k * .8, -1.5 - k], [3.1 + k * .8, -1.5 - k]] as const).map(([a, r]) => pad(a, r, s1)) });
  embers(glow, round(.45), 'ember', .03); embers(glow, round(.2), 'lava-glow', .06); slab(z, [44.6, 81.6], 97, [2.8, 8], s1 + .45, s1);
  hearth(z, glow, [44.8, 84.3], s1, flume.left);
  onWall(glow, 'Flume tag', 'tag-motu', C.offset(flume.left, .9, 'left'), { down: 'left', to: s1, foot: .01 }, { at: 8.4, wide: 8.4, tall: 3.92, top: 1.5, lift: .05 });

  // ---- THE HOT SPRING
  const bottom = shore(z, 'Hot Spring', SPRING, { down: 'in', to: s2 - DEEP, foot: 2.4, paint: () => ['band', 'lagoon'], mouthPaint: 'lagoon-floor', divide: 'white', mouths: [{ at: xz(spring(.1, 4.95)), width: 6.4, ease: 3.6, steepest: 36, foot: 3.6, crown: 2 }] }).foot;
  z.ground('Hot Spring', 'lagoon-floor', bottom, [], { spacing: 2.4 });
  // (the view's frame: one line of stone for whoever comes out of the gallery, high at first and then low)
  for (const [from, to, high] of [[-5.2, 2.6, .45], [2.6, 9.6, .87]] as const) P.ledge(z, 'Spring ledge', PALE, C.lift(C.straight(spring(from, -7.6), spring(to, -7.6), 20), s2 + high), { width: 1.2, base: s2 });
  // fire and water run into it
  crack(glow, [[39.7, s2, 58], [39.4, s2, 56.6], [38.2, s2, 55.4], [38, s2, 53.8], [36.87, s2, 52.12]], 1.1);
  const runnel = C.spline([[54.9, 51.2], [51.6, 52.1], [46.5, 51.4], [40.53, 49.2]], { step: 1.6, y: s2 }); stripe(z, 'Runnel', 'white', C.part(runnel, .9, 99), 1.5, .03); stripe(z, 'Runnel', 'lagoon-floor', runnel, 1.15, .06);

  seaside(site, z, side(flume.right, 'right', .9));

  // ---- WHAT GROWS
  // (one palm on each side, both in corners nobody rides through)
  z.palm(pro(21.5, -9.4, s1), 9, 120); z.palm([66.4, s2, 76.8], 9.5, 200);
  const low = (q: number): number => .3 + (q > 36 ? .1 + .09 * Math.max(0, 46 - q) : 1 + .16 * (36 - q)), wide = [[26.4, 2.4], [30, 2.1], [36, 1.3], [40, .9], [51, .9]] as const, row = (r: (w: number) => number): Point[] => wide.map(([m, w]) => { const q = pro(m, r(w)); return [q[0], low(q[2]), q[2]] as Point; });
  z.block('West bed', { top: 'grass', side: 'stone-pale' }, { closed: true, points: [...row(() => -7.1), ...row(w => -7.1 - w).reverse()] }, -.9);
  plantLine(z, C.curve(row(w => -7.1 - w / 2)), { palms: 0, every: 4.4, wide: .5, scale: .9, seed: 5 });
  onGround(z, 'Splash', 'splash-sea', dive(45, 0, s2), 37, { wide: 5.4, tall: 5.4 });
  return C.curve([pro(57.8, -4.5, Y.bank), ...feet[2].points]);
}

/** The bastion, the loop and the east road, with their parapets. `back` is the outer edge of the flume's rim, that sinks into the terrace. */
function seaside(site: Site, z: Zone, back: Curve): void {
  const s1 = Y.first, s2 = Y.second, road = EAST_ROAD, stone = 'stone-pale', paint = { deck: 'promenade', stone, ring: 'trim', trim: 'trim' };
  // THE BASTION. Its deck climbs in a bank to the flume's rim: one rolls over it into the water, or out of the water on to the road
  const lip = C.part(back, C.reach(back, 63.85, 85.2).s, C.lengthOf(back) - .6), S = first(lip), T = lip.points[1], l = Math.hypot(T[0] - S[0], T[2] - S[2]), u: XZ = [-(T[2] - S[2]) / l, (T[0] - S[0]) / l], L0 = first(side(LOOP, 'left')), R0 = first(side(LOOP, 'right')), A: Point = [65, s1, 78], S1: Point = [S[0], s1, S[2]];
  z.ground('Bastion', 'promenade', C.plot(A, L0, R0, S1, [63.9, s1, 84.5], [63.9, s1, 78]), [], { spacing: 9 });
  const full = 3, round = 2.6, grown = (p: Point): number => C.ramp(p[1], s1, s1 + 2.4);
  P.ramp(z, 'Bastion bank', 'lagoon-floor', lip, { down: 'right', to: s1, steepest: 27, foot: (_, p) => C.lerp(.5, full, grown(p)), crown: (_, p) => C.lerp(.5, round, grown(p)), side: 'stone', coping: false });
  z.face('Bastion', 'stone', C.curve([A, L0]), s2 - .5, 'left'); z.face('Bastion', 'stone', C.curve([L0, R0, S1]), -5.6, 'left'); z.face('Bastion', 'stone', C.curve([[S[0], 9.3, S[2]], [64.2, 9.3, 78]]), -5.6, 'left');
  z.loft('Bastion course', 'trim', C.lift(C.curve([L0, R0, S1]), s2), [[.1, -.5], [.1, .2], [-.02, .2], [-.28, -.02], [-.28, -.28], [-.02, -.5]]);
  site.keep(level(C.plot(A, L0, R0, S1, [64, s1, 79]), s1), { under: 1.5 });
  // THE ROADS, on arches: the loop's piers stand in the surf, the east road leans on the terrace
  arcade(z, 'Sea loop', LOOP, { width: 2 * LANE, parapet: 0, span: 6.4, pier: 1.5, thick: 1.2, least: 3, ground: (x, q) => x < 74 && q < 77 ? s2 : -3.6, paint });
  arcade(z, 'East road', road, { width: 2 * LANE, parapet: 0, span: 8.4, pier: 1.6, thick: 1.2, least: 2.4, ground: x => x < 73.5 ? s2 : .3, paint });
  P.strip(z, 'East road core', 'stone', C.raise(C.part(C.offset(road, .75, 'left'), .1, C.lengthOf(C.offset(road, .75, 'left')) - .1), -.5), 5.4, { thick: 8.6 });
  for (const line of [LOOP, road]) site.keep(loop(C.offset(line, 3.9, 'left'), C.offset(line, 3.9, 'right')), { slope: 1.6, ledge: .6 });
  // THE SEA WALL, their outer side: from the flume's rim down the bank and round the loop, one line of sixty metres. (Its way at the bank
  // is the bank's own section)
  const bank = section(S[1] - s1, full, round, 27), hub = [1, .9, .8, .5, .2, 0].map(k => { const { x, y } = bank.at(bank.length * k), d = Math.max(.15, bank.run - x); return [S[0] + u[0] * d + u[1] * .3, s1 + y, S[2] + u[1] * d - u[0] * .3] as Point; });
  const inner = Math.hypot(L0[0] - A[0], L0[2] - A[2]), v: XZ = [(L0[0] - A[0]) / inner, (L0[2] - A[2]) / inner];
  parapet(z, 'Sea wall', C.join(C.curve(hub), side(LOOP, 'right', LANE - .35)), [false, true], hub.length);
  parapet(z, 'Loop wall', C.join(C.curve([[A[0] + v[0] * .8 - v[1] * .35, s1, A[2] + v[1] * .8 + v[0] * .35], [A[0] + v[0] * 2.4 - v[1] * .35, s1, A[2] + v[1] * 2.4 + v[0] * .35]]), side(LOOP, 'left', LANE - .35)));
  const out = side(road, 'right', LANE - .35), well = side(road, 'left', LANE - .35);
  parapet(z, 'Sea wall', C.part(out, .6, C.lengthOf(out) - 6)); parapet(z, 'Road wall', C.part(well, .6, C.reach(well, 79.6, 51.4).s));
  // (between the bastion and the loop the terrace ends over a cove: a seat along its edge, and sand from the wall's foot into the surf)
  const E = last(side(LOOP, 'left')), seat = C.straight([E[0], s2, E[2]], [L0[0], s2, L0[2]], 20), m = C.lengthOf(seat); P.ledge(z, 'Cove seat', PALE, C.raise(C.offset(C.part(seat, .5, m - .3), .4, 'right'), .55), { width: .7, base: s2, edges: 'none' });
  z.ground('Cove', 'sand', { closed: true, points: [[72.4, 2.75, 66.6], [75.4, 2.7, 66.6], [75.6, 2.65, 70], [76.2, 2.65, 73], [77.2, 2.6, 76], [78.8, 2, 79], [79, 1.3, 82], [79.2, -1.6, 85], [78.2, -5.2, 89.5], [73.6, -5.2, 89.5], [71.4, 1, 84], [71.4, 2.6, 79], [69.6, 2.75, 74]] }, [], { spacing: 1e3 });
  hang(z, 'Guardian', 'mural-face', [(A[0] + L0[0]) / 2 + .2, s2 + .35, (A[2] + L0[2]) / 2], Math.atan2(v[1], v[0]) * 180 / Math.PI, { wide: 4.4, tall: 5.5 });
}
/** A low wall along a road's edge: both its edges are ground on. `line` is its middle, on the road; the first `deep` corners of it stand on
 * a bank, and go down to the bank's floor. An end that `ends` is cut stone, only its brow taken off: wheels would climb a nose that grows
 * out of the ground, and be caught on its side. */
function parapet(z: Zone, name: string, line: Curve, ends: readonly [boolean, boolean] = [true, true], deep = 0, high = .55, wide = .7): void {
  const long = C.lengthOf(line), [a, b] = ends.map(e => e ? .3 : 0), brow = high - .16, up = C.raise(C.part(line, a, long - b), high), floor = line.points[Math.max(0, deep - 1)][1];
  const top = C.curve([...(ends[0] ? [C.raise(line, brow).points[0]] : []), ...up.points, ...(ends[1] ? [last(C.raise(line, brow))] : [])]);
  P.ledge(z, name, PALE, top, { width: wide, edges: 'none', base: (_, p, i) => i < deep ? floor - .04 : C.reach(line, p[0], p[2]).y - .05 });
  for (const s of ['left', 'right'] as const) z.rail(C.offset(up, wide / 2, s), { bare: true });
}
/** A cheek at the end of a quarter: it follows the wall's own curve, a hand higher, and runs out into the deck. */
function cheek(z: Zone, end: readonly Point[], floor: number, side: 'left' | 'right', o: { wide?: number; top?: string; deck?: number } = {}): void {
  const { wide = .9, top = 'trim', deck = 1.2 } = o, [a, b] = [end[0], end[end.length - 1]], l = Math.hypot(b[0] - a[0], b[2] - a[2]), way = [(b[0] - a[0]) / l, (b[2] - a[2]) / l], over = (p: Point): number => .3 * (deck ? 1 : C.ramp(b[1] - p[1], 0, 1.6) * C.ramp(Math.hypot(p[0] - a[0], p[2] - a[2]), .8, 3.4)), line: Point[] = [[a[0] - way[0] * .4, floor + over(a) + .01, a[2] - way[1] * .4]];
  for (const p of end) { const q = line[line.length - 1]; if (Math.hypot(p[0] - q[0], p[2] - q[2]) > .12 && Math.hypot(b[0] - p[0], b[2] - p[2]) > .06) line.push([p[0], p[1] + over(p), p[2]]); }
  line.push([b[0], b[1] + (deck ? .3 : .015), b[2]]); if (deck) line.push([b[0] + way[0] * deck, b[1] + .3, b[2] + way[1] * deck]);
  P.ledge(z, 'Cheek', { top, side: 'stone' }, C.offset(C.curve(line), wide / 2, side), { width: wide, base: floor, edges: 'none' });
}
/** THE HEARTH: a fire in a horseshoe of basalt columns, in the flume's bend. Before it lies the hearth's stone, to grind on; its lowest columns
 * are seats. (None is near the flume's inner `rim`, nor as high: whoever cuts the bend flies over them.) */
function hearth(z: Zone, glow: Zone, [x0, z0]: XZ, floor: number, rim: Curve): void {
  const R = .86, hexagon = (x: number, q: number, r: number, y: number, turn = 30): Curve => ({ closed: true, points: Array.from({ length: 6 }, (_, k) => { const a = (k * 60 + turn) * Math.PI / 180; return [x + Math.cos(a) * r, y, q + Math.sin(a) * r] as Point; }) });
  embers(glow, hexagon(x0, z0, 1.62, floor, 0), 'ember', .03); embers(glow, hexagon(x0, z0, 1.34, floor, 0), 'lava-glow', .06); fireBowl(z, 'Hearth fire', [x0, floor, z0], { radius: 1.1, seed: 3 });
  let seed = 7; const rand = (): number => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let j = -2; j <= 3; j++) for (let i = -4; i <= 4; i++) {
    const x = (i + (j & 1) / 2) * R * 1.732, q = j * R * 1.5, d = Math.hypot(x, q), a = Math.abs(Math.atan2(x, q)) * 180 / Math.PI; if (d < 2.2 || d > 5 || a > 112 || q > 2.7) continue;
    const away = C.reach(rim, x0 + x, z0 + q); if (away.distance < 2.15) continue;
    const top = floor + Math.min(3.1, away.distance < 5 ? Math.max(.45, away.y - floor - .5) : 9, (d < 3.2 ? C.lerp(2.7, .45, C.ramp(a, 10, 105)) : C.lerp(3.2, .45, C.ramp(a, 40, 96))) + (a < 85 ? rand() * .6 : 0));
    z.block('Hearth', { top: 'trim', side: 'lava-stone' }, hexagon(x0 + x, z0 + q, R, top), floor);
  }
}
/** A slab of basalt as it lies when the lava has cooled: six-sided, its long edges along a bearing, both of them to grind on. */
function slab(z: Zone, at: XZ, way: number, [wide, long]: XZ, top: number, floor: number): void {
  const p = frame(at, way), w = wide / 2, l = long / 2, k = l - wide * .2887;
  z.block('Basalt slab', { top: 'basalt', side: 'lava-stone' }, { closed: true, points: ([[l, 0], [k, w], [-k, w], [-l, 0], [-k, -w], [k, -w]] as const).map(([a, r]) => p(a, r, top)) }, floor);
  for (const r of [-1, 1]) { z.rail(C.straight(p(-k, r * w, top), p(k, r * w, top), 1e3), { bare: true }); stripe(z, 'Basalt slab', 'trim', C.straight(p(-k, r * (w - .13), top), p(k, r * (w - .13), top), 1e3), .26, .02); }
}
/** The fire that shows between slabs: a flush sheet of glow they stand on. */
const embers = (z: Zone, outline: Curve, paint: string, over: number): void => z.ground('Embers', paint, C.raise(outline, over), [], { spacing: 1e3, solid: false, shadow: false });
/** A crack in the ground in which the fire still shows. */
function crack(z: Zone, at: readonly Point[], wide: number): void { const line = C.curve([...at]); stripe(z, 'Crack', 'ember', line, wide, .03); stripe(z, 'Crack', 'lava-glow', line, wide * .45, .06); }

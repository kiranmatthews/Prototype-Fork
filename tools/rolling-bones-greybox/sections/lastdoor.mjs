// 12. Face to face (2804 to 2846). Verb: hold your breath.
// His head gets stuck in the last door, turns over and looks at him. What has hunted him all night closes round HIM. Then there is nobody left, and a way out.
import { PAL, boardTrip, loc, lbox } from '../bones.mjs';
import { Body, range, lerp, clamp, hash, shade, n2, rad, deg } from '../kit.mjs';
import { stage } from '../giant.mjs';
import { strike } from '../storm.mjs';
import { aim, appear, apart, blink, breaks, heap, hopper, likeAPin } from './last-parts.mjs';

// The outer face of the wall, its inner face, where the skull is stuck (its nose is in the room), the grille; half the door.
const DOOR = 2799, IN = 2802, STUCK = 2804, GRILLE = 2845, HALF = 7.5, HIGH = 17, R = 11.5, MID = STUCK - .75 - R;
const half = s => s < 2829 ? 12 : lerp(12, 2.7, clamp((s - 2829) / 14, 0, 1));
/** Seconds after the blow: it has turned over, the wire comes, the bolt, and it breaks. The head's own scene needs `turns` and `breaks` of its release from here. */
export const SKULL_IN_THE_DOOR = { turns: 1.6, breaks: 5.05 };
const WIRE = 3.3, BOLT = 4.85, GONE = SKULL_IN_THE_DOOR.breaks;
/** Seconds after he has crossed the sill (the stone comes about 1.2 s later): the grille, the three silent pictures, the moon; and how long he is held, from the middle of the room on. They hang on him, not on the stone: whoever comes back to this room finds the storm over and the way open. */
const OPEN = 6.75, HELD = 5.6, PIN = 8.5, APART = 9.85, MOON = 10.1, HEAP = 11.4;
/** Where he stood last, and the moon over it: seen through the door, and from the garden over the wall. Metres behind the door, to the rider's right, and up. */
const FAR = { him: [311.5, 12.8, 31], moon: [437.5, 16.8, 152] };

export const lastdoor = {
  key: 'lastdoor', name: 'The last door',
  layout({ plan, relief }) { plan.go(2846 - plan.length); relief.to(IN, 0); relief.drop(.35); relief.to(2846, -.4); },
  build(ctx) {
    const { c, shots, shelters, light, guide, releases, paces } = ctx, Y = c.y(DOOR), F = '#2c3044', W = '#222534', at = (s, u, h) => loc(c, s, u, Y + h);
    const blow = { by: 'boulder', zone: [...at(STUCK - 1.75, 0, 12).map(n2), 24, 24, 1, 0] }, inside = { by: 'runner', zone: [...at(STUCK + .5, 0, 6).map(n2), 30, 20, 1, 0] };
    const there = ([back, side, up]) => loc(c, DOOR, side, Y + up, -back);
    releases[4] &&= { ...releases[4], ...SKULL_IN_THE_DOOR };

    // --- the floor: a sill over the water, one step that takes his board, a room that narrows to a grille
    boardTrip(c, IN - .9, 'The last room', 15);
    c.ground('Last sill', 2788, IN, { w: 24, color: '#4d5468', depth: 14 }); c.ground('Last floor', IN, 2846, { edge: s => [-half(s), half(s)], color: F, depth: 8, front: false, rims: [0, 0] });
    for (const e of [-1, 1]) c.wall('Last room wall', IN, GRILLE + .8, { u: s => e * half(s), side: e, h: 21, thick: 2.2, color: W, ds: 2 }); c.bound(2788.2, 2846, {});
    c.put({ t: 'checkpoint', p: c.p(2841.4, 0), yaw: c.yaw(2841.4), nm: 'Last room checkpoint' }); shelters.push({ entry: STUCK, exit: 2846 });
    releases[5] = { from: 2900, at: 2965, rolling: true, radius: 2 }; paces[5] = 2; // the boulder that is never thrown: he is through the gate before
    // Once he is in, nobody falls off the sill again: what he may do there is look.
    { const b = new Body('End of the sill', { color: PAL.dark }); lbox(b, c, 2788.6, [0, Y + 3, 0], [28, 9, .5], PAL.dark); c.put(b.emit({ solid: true, opacity: 0, castShadow: false, cue: { ...inside, delay: .3, seconds: .05, ease: 'linear', from: { move: [0, -60, 0] }, quake: 0, dust: 0 } })); }

    // --- the wall with the door in it: two leaves of masonry, the inner one breaks out round the skull
    { const outer = new Body('Last wall, outer leaf', { color: shade(W, -.3) }), wall = new Body('Last wall', { color: W }), tone = (...k) => shade(W, (hash('lw', ...k) - .5) * .2), box = (b, u, y, f, w, h, d, col) => lbox(b, c, DOOR, [u, Y + y, f], [w, h, d], col);
      for (const e of [-1, 1]) { for (const [i, [y, h]] of [[.9, 4], [4.3, 2.8], [7.3, 3.2], [10.4, 3], [13.6, 3.4], [16.7, 2.8], [20.4, 4.6]].entries()) { const u = 7.9 + [.1, 1.5, .5, 2.2, .9, 1.9, 2.6][(i + (e > 0 ? 0 : 3)) % 7]; box(outer, e * (u + (13.2 - u) / 2), y, .75, 13.2 - u, h - .05, 1.5, shade(W, -.36 + .1 * hash('ol', e, i))); } for (const [y, h] of [[1.1, 4.4]]) box(wall, e * 8.8, y, 2.25, 2.6, h, 1.5, tone(e, y)); for (let r = 0; r < 7; r++) box(wall, e * (11.3 + .3 * hash('lc', e, r)), r * 3.2 + .8, 2.25, 2.6 + .5 * hash('lx', e, r), 3.14, 1.5 + .3 * hash('ld', e, r), tone(e, 'c', r)); }
      for (const [i, [u, w, low]] of [[-8.6, 5.4, 19.4], [-4, 3.6, 20.9], [-.7, 2.8, 19.9], [2.6, 3.6, 21.5], [6.2, 3.4, 20.3], [10.2, 4.4, 18.9]].entries()) box(outer, u, (low + 23.4) / 2, .75, w - .05, 23.4 - low, 1.5, shade(W, -.36 + .1 * hash('ot', i))); for (let r = 0; r < 2; r++) for (let k = 0; k < 7; k++) box(wall, (k - 3 + (r ? .22 : 0)) * 3.6, 23.6 + r * 2.9, 2.25, 3.55, 2.84, 1.5 + .4 * hash('lu', r, k), tone('u', r, k));
      // What of the building is seen from the garden: a black tower, and a wall that steps down to the sea.
      for (const [u, w, top] of [[0, 25.4, 45], [14.6, 3.6, 9], [18, 3.4, 5], [-17.6, 9.8, 40], [-27.4, 9.8, 35], [-37.4, 10.2, 27], [-9.8, 4, 48], [-2.6, 4, 48], [4.8, 4, 48], [11, 3.4, 47.4], [-20.6, 3.6, 42.6], [-14.6, 2.6, 42.6], [-30, 4, 37.4]]) { const low = Math.abs(u) < 14 ? 26.4 : -8; box(outer, u, (low + top) / 2, 1.2, w - .06, top - low, Math.abs(u) < 14 ? 3 : 3.6, shade(W, -.42 + .1 * hash('so', u))); }
      c.put(outer.emit({ solid: true }), wall.emit({ solid: true })); c.sides.push(...[-1, 1].map(e => ({ a: DOOR, b: IN, side: e, at: () => e * HALF, seen: true }))); }
    for (const e of [-1, 1]) { // the blow breaks these out: they fall to both sides of the door, and nothing comes as far as him
      const b = new Body('Last wall, round the door', { color: W }), box = (u, y, f, w, h, d, col) => lbox(b, c, DOOR, [e * u, Y + y, f], [w, h, d], col), tone = (...k) => shade(W, (hash('lb', e, ...k) - .5) * .22 + .04);
      for (let r = 0; r < 5; r++) box(8.75, 4.75 + r * 2.7, 2.2, 2.5, 2.64, 1.5, tone('j', r)); for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) box(1.7 + k * 3.32, 18.2 + r * 2.3, 2.2, 3.26, 2.24, 1.5, tone('l', r, k));
      for (let r = 0; r < 6; r++) box(HALF + .5, r * 2.9 + 1.1, 1.65, 1.14, 2.84, 3.5, shade(PAL.boneDark, -.3 + .12 * hash('tr', e, r))); for (let k = 0; k < 2; k++) box(2.2 + k * 4.4, HIGH + .55, 1.65, 4.34, 1.1, 3.5, shade(PAL.boneDark, -.26 + .1 * hash('tl', e, k)));
      aim(b, c, DOOR, [e > 0 ? 0 : -10, Y - .4, -.1], [e > 0 ? 10 : 0, Y + 21.7, 3.4], [-e * 6, Y + 11, -5.5]); c.put(b.emit({ solid: false, cue: breaks(blow, 9, { quake: .6, dust: 5 }) })); }
    // Some of it stays where it fell.
    for (const e of [-1, 1]) { const b = new Body('Fallen stones', { color: W }); for (const [k, [s, u, h, w, l, d]] of [[2805, 6.6, .7, 2.6, 1.9, 1.7], [2806.4, 9.4, .9, 3, 2.3, 2], [2804.6, 9.8, 2.6, 2.2, 1.7, 1.6], [2808.4, 8, .5, 1.9, 1.3, 1.5], [2809.6, 10.4, .7, 2.2, 1.7, 1.8], [2807.6, 5.2, .35, 1.2, 1, 1]].entries()) lbox(b, c, s, [e * u, c.y(s) + h, 0], [w, l, d], shade(W, (hash('fs', e, k) - .5) * .24 + .1), { yaw: 80 * hash('fy', e, k), roll: 24 * (hash('fr', e, k) - .5), tilt: 24 * (hash('ft', e, k) - .5) }); c.put(b.emit({ solid: true, cue: { ...blow, delay: .06, seconds: .85, ease: 'fall', hidden: true, from: { move: [e * -1.5, 15, -3], turn: 40 * e, axis: [0, 0, 1], pivot: at(2806, e * 8, 1).map(n2) }, quake: .5, dust: 2 } })); }
    // (It settles: stone on stone, once more, when he thinks it has stopped.)
    { const b = new Body('It settles', { color: PAL.dark }); lbox(b, c, STUCK, [2, Y - 1.6, 0], [.2, .2, .2], PAL.dark); c.put(b.emit({ solid: false, castShadow: false, cue: { ...blow, delay: 2.55, seconds: .05, ease: 'linear', from: { move: [0, .05, 0] }, quake: .14, dust: 1 } })); }
    // Roof, broken over the door: the sky looks in there, and whatever comes from it.
    { const b = new Body('Last roof', { color: '#1a1c29' }), S = range(2811, 2845, 4.25); S.slice(0, -1).forEach((s, i) => { const w = 2 * Math.max(half(s), half(S[i + 1])) + 3; lbox(b, c, s + 2.07, [0, c.y(s) + 20.9 + .3 * hash('ro', i), 0], [w, 1, 4.1], shade('#1a1c29', (hash('rf', i) - .5) * .2)); }); for (const [u, w, l, r] of [[-9.4, 4.4, 3.6, 7], [-3.4, 2.2, 1.6, -5], [2.4, 3, 2.6, 9], [9.2, 5, 4.6, -8]]) lbox(b, c, 2811 - l / 2, [u, Y + 20.6, 0], [w, .9, l], '#1f2130', { roll: r, tilt: r * .7 }); c.put(b.emit({})); }
    { const b = new Body('Last room, end wall', { color: W }); lbox(b, c, GRILLE + .3, [0, Y + 14.6, 0], [9.6, 16, 1.6], shade(W, -.1)); for (const e of [-1, 1]) lbox(b, c, GRILLE, [e * 3.31, Y + 3, .3], [1.36, 7.4, 2], shade(PAL.boneDark, -.4)); lbox(b, c, GRILLE, [0, Y + 6.9, .3], [8, 1, 2.1], shade(PAL.boneDark, -.36)); c.put(b.emit({ solid: true })); }
    // Dust from every joint of the roof.
    for (const [i, [s, u]] of [[2813, -7], [2815, 7.5], [2821, -3], [2818, 9.4], [2806, -10]].entries()) { const b = new Body('Dust from a joint', { color: '#1a1c29' }); lbox(b, c, s, [u, Y + 20, 0], [.3, .2, .3], '#1a1c29'); c.put(b.emit({ solid: false, castShadow: false, cue: { ...blow, delay: n2(.06 + i * .09), seconds: .05, ease: 'linear', from: { move: [0, .1, 0] }, quake: 0, dust: 1.6 } })); }

    // --- two lanterns: safe. The blow puts them out.
    for (const e of [-1, 1]) { const p = at(IN + 4, e * 9.8, -.4), post = new Body('Last lantern: post', { color: PAL.slateDark }); post.drum(p, .24, .15, 2.6, 5, PAL.slateDark); c.put(post.emit({ solid: false })); c.put({ t: 'torch', p: [n2(p[0]), n2(p[1] + 2.5), n2(p[2])], rise: .05, w: .8, cue: { ...blow, delay: .12 }, nm: 'Last lantern' }); }

    // --- the wire. It comes from behind the lens, runs past his feet, and goes on. Then the ring, round ITS chin.
    { const n = 16, line = Array.from({ length: n + 1 }, (_, i) => [lerp(2839, STUCK + .2, i / n), lerp(1.9, 1, i / n) + (i % n ? (i % 2 ? .34 : -.34) * (.5 + hash('lwire', i)) : 0)]), P = line.map(([s, u]) => c.p(s, u, .09));
      for (let i = 0; i < n; i++) { const [p, q] = [P[i], P[i + 1]], b = new Body(`The wire ${i}`, { color: PAL.bolt }), d = q.map((v, k) => v - p[k]); b.box(p.map((v, k) => (v + q[k]) / 2), [.13, .05, Math.hypot(...d) + .06], deg(Math.atan2(d[0], d[2])), PAL.bolt); c.put(b.emit({ solid: false, castShadow: false, emissive: PAL.bolt, cue: blink(blow, WIRE + i * .026, .74 - i * .012) })); }
      c.put({ t: 'bolt', p: c.p(MID + 7.2, 0), cue: { ...blow, delay: BOLT, quake: 1, dust: 3 }, bolt: { mark: 6.6, warn: n2(BOLT - WIRE - .36), wire: P, flash: 0, high: 160, lean: [6, -20], thunder: 0 }, nm: 'The ring round him' });
      // What burns on the floor also climbs the wall on both sides of his face, and closes over him when the bolt comes.
      const R1 = 10.9, H1 = 11.2, m = 12, f = IN + .46, jag = (i, e) => { const a = -Math.PI / 2 + e * i / (m * 2) * Math.PI, r = R1 + (i && i < m * 2 ? (i % 2 ? .3 : -.3) * (.5 + hash('jag', i, e)) : 0); return [Math.cos(a) * r, H1 + Math.sin(a) * r]; };
      for (const e of [-1, 1]) for (let k = 0; k < m; k++) { const b = new Body('The ring closes', { color: PAL.bolt }); for (const i of [k * 2, k * 2 + 1]) { const [p, q] = [jag(i, e), jag(i + 1, e)], d = [q[0] - p[0], q[1] - p[1]], l = Math.hypot(...d), n = [-d[1] / l * .17, d[0] / l * .17], P = (o, s) => at(f, o[0] + n[0] * s, o[1] + n[1] * s); b.quad(P(p, -1), P(p, 1), P(q, 1), P(q, -1), PAL.bolt); } const from = WIRE + .42 + k * (BOLT - WIRE - .5) / m; c.put(b.emit({ solid: false, castShadow: false, doubleSided: true, fog: false, emissive: PAL.bolt, cue: blink(blow, from, BOLT + .3 - from) })); } }
    // The stroke comes in by the broken roof and strikes the brow; for a blink the skull is white from within.
    c.put({ t: 'bolt', p: at(STUCK - .9, -1.6, 15.6), cue: { ...blow, delay: BOLT, quake: 1, dust: 0 }, bolt: { shows: 'the ring round him', high: 170, lean: [-16, 14], seconds: 1, thunder: 1 }, nm: 'The bolt that strikes him' });
    { const on = (x, y, r = R + .12) => { const l = Math.hypot(x, y) / r; return at(MID + Math.sqrt(Math.max(0, 1 - l * l)) * r, x, 11.5 + y); }, b = new Body('White from within', { color: '#f4fbff' }), poly = (P, r) => { const v = P.map(([x, y]) => on(x, y, r)); b.add(v, Array.from({ length: v.length - 2 }, (_, k) => [0, k + 1, k + 2]).flat(), '#f4fbff'); };
      for (const e of [-1, 1]) { poly([[1.9, .2], [3.2, -2], [5.6, -2.1], [7.3, .2], [6.9, 2.6], [4.4, 3], [2.4, 1.9]].map(([x, y]) => [e * x, y])); } poly([[0, -1.6], [-1.3, -4.4], [1.3, -4.4]]); for (let k = 0; k < 7; k++) poly([[-5.3 + k * 1.52, -5.6], [-4.95 + k * 1.52, -5.6], [-4.95 + k * 1.52, -8.8], [-5.3 + k * 1.52, -8.8]]); poly([[-5.4, -7.1], [5.4, -7.1], [5.4, -7.45], [-5.4, -7.45]]);
      for (const L of [[[-1.6, 9.6], [-.4, 7.4], [-1.9, 5.8], [-.2, 3.4]], [[2.6, 9.4], [3.8, 7], [3, 5], [4.8, 3.2]], [[-6.6, 6.6], [-5.2, 5], [-6, 3.2]]]) for (let k = 0; k < L.length - 1; k++) { const [a, q] = [L[k], L[k + 1]]; poly([[a[0] - .16, a[1]], [a[0] + .16, a[1]], [q[0] + .16, q[1]], [q[0] - .16, q[1]]]); }
      c.put(b.emit({ solid: false, castShadow: false, doubleSided: true, emissive: '#e4f6ff', cue: blink(blow, BOLT, GONE - BOLT + .06) })); }
    // The stroke runs on through the joints of the wall, only as long as it is light.
    { const b = new Body('The stroke runs through the wall', { color: '#dff4ff' }), f = IN + .42; for (let k = 0; k < 11; k++) { const a = rad(-12 + k * 20.4), R0 = 9.6 + hash('ck0', k), q = [[0, 0]]; for (let j = 1; j < 4; j++) q.push([j * (.9 + .9 * hash('ckl', k, j)), (hash('cka', k, j) - .5) * 2.2]); const P = q.map(([r, t]) => [Math.cos(a) * (R0 + r) * 1.02 - Math.sin(a) * t, 11 + Math.sin(a) * (R0 + r) + Math.cos(a) * t]); for (let j = 0; j < 3; j++) { const [p, r] = [P[j], P[j + 1]], w = .13 - .03 * j, d = [r[0] - p[0], r[1] - p[1]], l = Math.hypot(...d), n = [-d[1] / l * w, d[0] / l * w]; if (Math.max(Math.abs(p[0]), Math.abs(r[0])) > 12 || p[1] < .4 || r[1] < .4) continue; b.quad(at(f, p[0] - n[0], p[1] - n[1]), at(f, p[0] + n[0], p[1] + n[1]), at(f, r[0] + n[0], r[1] + n[1]), at(f, r[0] - n[0], r[1] - n[1])); } }
      c.put(b.emit({ solid: false, castShadow: false, doubleSided: true, fog: false, emissive: '#cdeeff', seen: 'the ring round him' })); }
    // It bursts: out to the sea and to both sides, nothing towards him.
    { const b = new Body('His head, in pieces', { color: '#d9cfb6' }), n = 54; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, a = i * 2.39996, r = Math.sqrt(1 - y * y), N = [Math.cos(a) * r, y, Math.sin(a) * r], p = at(MID, 0, 11.5).map((v, k) => v + N[k] * 10); b.box(p, [3.9 + 1.4 * hash('sw', i), 3.4 + 1.2 * hash('sh', i), 1.7], deg(Math.atan2(N[0], N[2])), shade('#d9cfb6', (hash('st', i) - .5) * .2), { tilt: -deg(Math.asin(y)), taper: .8, roll: (hash('sr', i) - .5) * 40 }); }
      for (let k = 0; k < 8; k++) b.box(at(STUCK - 3.4, (k - 3.5) * 1.3, 4.6 + (k % 2) * 1.6), [1.1, 1.5, 1.1], 0, PAL.white, { taper: .8 });
      aim(b, c, MID, [-12, Y - .4, -12], [12, Y + 23.4, 12], [0, Y + 14, 15]); c.put(b.emit({ solid: false, castShadow: false, cue: breaks(blow, 31, { delay: n2(GONE - .06), quake: .9, dust: 6, hidden: true }) })); }
    // Tok, tok, tok: one tooth.
    hopper(c, 'A tooth', [[2804, -3.4, 2.2], [2810, -2.1, .2], [2815.2, -.9, .19], [2819, 1.3, .19], [2821, 2.3, .19], [2822, 2.9, .19]].map(([s, u, h]) => loc(c, s, u, c.y(s) + h + .36)), [[2.1, .66], [1.4, .56], [.85, .44], [.42, .32], [.14, .22]], (b, [x, y, z]) => { b.box([x, y + .12, z], [.8, .62, .74], 12, PAL.white, { taper: .84 }); for (const e of [-1, 1]) b.box([x + e * .2, y - .36, z], [.32, .5, .5], 12, '#e4dac0', { taper: 1.2 }); }, { cue: blow, delay: GONE + .35, tap: .07 });

    // --- he cannot look away: from where he comes to rest he sees all of it, until the ring has closed and the head is gone. (Whoever comes back starts behind this line.)
    { const b = new Body('What the blow shakes loose', { color: '#4d5468' }); for (let k = 0; k < 9; k++) lbox(b, c, 2826 + 9 * hash('ls', k), [(k % 2 ? 1 : -1) * (7.4 + 2.4 * hash('lu', k)), c.y(2830) + .16, 0], [.34 + .3 * hash('lw', k), .3, .34], shade('#4d5468', (hash('lt', k) - .5) * .3), { yaw: 80 * hash('lv', k) }); c.put(b.emit({ solid: false, cue: { by: 'runner', zone: [...at(2817, 0, 6).map(n2), 30, 24, 1, 0], holds: true, delay: HELD, burst: 4, quake: 0, dust: 0 } })); }

    // --- the grille. It falls shut behind the lens while he slides in, and the bolt throws it open; whoever comes back finds it open.
    for (const e of [-1, 1]) { const go = { turn: e * -104, axis: [0, 1, 0], pivot: at(GRILLE, e * 2.7, 0).map(n2) }, cue = { ...inside, delay: .1, seconds: .4, ease: 'slide', from: go, to: go, lasts: n2(OPEN - .5), back: .3, leaves: 'launch' }, bars = new Body('The grille', { color: '#8fa0b8' }), plate = new Body('The grille holds', { color: PAL.dark });
      for (let k = 0; k < 5; k++) lbox(bars, c, GRILLE, [e * (.2 + k * .6), c.y(GRILLE) + 3.1, 0], [.15, 6.2, .15], '#5d6a80'); for (const h of [.7, 3.4, 5.9]) lbox(bars, c, GRILLE, [e * 1.36, c.y(GRILLE) + h, 0], [2.64, .2, .22], '#515d72'); lbox(plate, c, GRILLE, [e * 1.36, c.y(GRILLE) + 3.1, -.05], [2.6, 6.4, .3], PAL.dark);
      c.put(bars.emit({ solid: false, cue: { ...cue, quake: .22, dust: .6 } }), plate.emit({ solid: true, opacity: 0, castShadow: false, cue: { ...cue, quake: 0, dust: 0 } })); }

    // --- for whoever stays and looks: three pictures in the empty door, without a sound. Then the moon.
    const [hx, hy, hz] = there(FAR.him), place = [hx, hz, hy, c.plan.at(DOOR).h], far = (name, delay, seconds, back, side) => strike(ctx, STUCK + .5, there([back, side, 11]), { zone: inside.zone, delay, shows: name, seconds, thunder: 0, quake: 0, high: 240, nm: `Without a sound: ${name}` });
    c.put(stage(likeAPin(place), 'like a pin'), stage(apart(place), 'apart')); far('like a pin', PIN, 1.05, 391, -55); far('apart', APART, 1.7, 411, 83); far('heap', HEAP, .9, 481, -47);
    c.put(heap([hx, hz, hy - 3]).emit({ solid: false, castShadow: false, fog: false, emissive: '#1b2036', cue: appear(inside, HEAP - .06) }));
    { const rumble = new Body('The last of him comes down', { color: PAL.dark }); lbox(rumble, c, 2800, [0, Y - 4, 0], [.2, .2, .2], PAL.dark); c.put(rumble.emit({ solid: false, castShadow: false, cue: { ...inside, delay: APART + .5, seconds: .05, ease: 'linear', from: { move: [0, -.1, 0] }, quake: .3, dust: 0 } })); }
    { const [x, y, z] = there(FAR.moon), r = 25, disc = (b, o, q, col, n = 22) => b.add(Array.from({ length: n }, (_, k) => { const a = k * 2 * Math.PI / n; return [o[0] + Math.cos(a) * q, o[1] + Math.sin(a) * q, o[2]]; }), Array.from({ length: n - 2 }, (_, k) => [0, k + 1, k + 2]).flat(), col), sky = { solid: false, castShadow: false, doubleSided: true, fog: false };
      const moon = new Body('The moon', { color: '#eef3ff' }), seas = new Body('Seas of the moon', { color: '#c3cde6' }), cloud = new Body('The last cloud', { color: '#10182f' });
      disc(moon, [x, y, z], r, '#eef3ff');  for (const [u, h, q] of [[-8, 6, 6.4], [5.5, 9.5, 4.6], [3, -6, 5.6]]) disc(seas, [x + u, y + h, z + 1], q, '#c3cde6', 10); // three dark places close together: he has seen those before
      c.put(moon.emit({ ...sky, emissive: '#dfe8ff', cue: appear(inside, 3) }), seas.emit({ ...sky, emissive: '#aebbd8', cue: appear(inside, 3) }), [[1.32, .15], [1.75, .1], [2.35, .06]].flatMap(([q, o], i) => { const b = new Body('Round the moon', { color: '#9fb4ee' }); disc(b, [x, y, z - 2 - i], r * q, '#9fb4ee'); return b.emit({ ...sky, opacity: o, emissive: '#7f97dc', cue: appear(inside, MOON + 1.2) }); }));
      // Banks of cloud, one over the other, flat below and heaped above; behind each a silver edge.
      const bank = (u, h, L, up, down, o, col, more = 0) => { const n = Math.max(5, Math.round(L / 7)), T = [], B = []; for (let j = 0; j <= n; j++) { const q = -1 + 2 * j / n, e = Math.sqrt(Math.max(0, 1 - q * q)), X = x + u + q * (L + more); T.push([X, y + h + e * up * (.5 + .3 * Math.abs(Math.sin(j * 1.27 + u)) + .34 * hash('cb', u, j)) + more, z + o]); B.push([X, y + h - e ** .5 * down * (.7 + .4 * hash('cd', u, j)), z + o]); } cloud.add([...T, ...B], Array.from({ length: n }, (_, j) => [j, n + 1 + j, n + 2 + j, j, n + 2 + j, j + 1]).flat(), col); };
      for (const [i, [u, h, L, up, down]] of [[-16, 13, 56, 21, 9], [14, -3, 88, 20, 11], [-14, -20, 66, 13, 10], [78, 15, 24, 8, 3], [-88, -4, 27, 9, 3]].entries()) { bank(u, h, L, up, down, 7 + i, '#5c6da6', 1.7); bank(u, h, L, up, down, 7.5 + i, shade('#1c264d', (hash('ck', i) - .5) * .16)); }
      c.put(cloud.emit({ ...sky, emissive: '#101837', cue: { ...inside, delay: 2.9, seconds: .05, ease: 'linear', hidden: true, from: { move: [0, -.05, 0] }, to: { move: [175, -10, 0] }, lasts: n2(MOON - 3), back: 2.5, leaves: 'slide', gone: true, quake: 0, dust: 0 } })); }

    // Its light comes in by the door, over the floor to his feet.
    for (const [k, [u0, u1, end, o]] of [[7.2, 6.4, 2821, .13], [5.8, 4.8, 2817, .12]].entries()) { const b = new Body('Moonlight on the floor', { color: '#a9bdf2' }), P = (s, u) => loc(c, s, u - (s - IN) * .16, c.y(s) + .045 + k * .01); b.add([P(IN + .1, -u0), P(IN + .1, u0), P(end, u1), P(end, -u1)], [0, 2, 1, 0, 3, 2]); c.put(b.emit({ solid: false, castShadow: false, doubleSided: true, depthBias: -1, opacity: o, emissive: '#6f86c8', cue: appear(inside, MOON + 1.5 + k * .35) })); }

    // --- light and lens. The lens stands still, as if it had been put down there: 15 m from where he gets up, 2.2 m over the floor, and nothing between.
    const dark = { fogColor: '#0b0d18', fogNear: 60, fogFar: 460, rain: 0, distant: 0 };
    light.push({ s: 2803, ...dark, ambientSky: '#7482ba', ambientGround: '#3a3c62', ambientIntensity: 1.25, sunIntensity: .8, fillIntensity: .3 }, { s: 2838, ...dark, ambientSky: '#7482ba', ambientGround: '#3a3c62', ambientIntensity: 1.25, sunIntensity: .8, fillIntensity: .3 });
    for (const [s, x, lift, fov, height = 2.2] of [[2803, 2830, 7.2, 56], [2807, 2834.6, 8, 54], [2811, 2837.2, 7.8, 52], [2815, 2838, 7, 50], [2819, 2838, 6.1, 50], [2823, 2838, 5.4, 50], [2827, 2838.6, 4.5, 50], [2831, 2840.8, 3.9, 51], [2835, 2844.4, 3.5, 53], [2839, 2848.4, 3.3, 54], [2844, 2853.4, 3, 54]]) shots.push({ s, distance: n2(x - s), height, fov, lead: 0, lift });
    guide([[2804, 0], [2838, 0], [2841.4, 0], [2846, 0]], { fruit: false });
  },
};

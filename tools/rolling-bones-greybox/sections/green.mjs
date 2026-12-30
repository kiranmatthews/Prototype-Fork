// 13. The green (2846 to 2966). Verb: roll. The smallest place of the level, and for its last ten metres he is the ball.
import { PAL, rackSpots, laneArrows, lamp, loc, lbox } from '../bones.mjs';
import { Body, range, smooth, lerp, clamp, hash, shade, n2, rad } from '../kit.mjs';
import { tree, crates } from '../parts.mjs';
import { strike } from '../storm.mjs';
import { appear, PIN, turned, cross } from './last-parts.mjs';

// Where the path opens, the first of the little pins, the gate under its roof; the path's half width, and the garden's.
const MOUTH = 2900, R = 2928, GATE = 2957, P = 2.9, TALL = 1.05;
const END = 2979, W = s => s < 2922 ? 13.5 : lerp(13.5, 7.4, smooth((s - 2922) / 38));
/** The two hedges that lead to the gate: half of what is left between them. */
const LEAD = [2937, 2954.5, 1.65], F = s => lerp(W(LEAD[0]) - .4, LEAD[2], smooth(clamp((s - LEAD[0]) / (LEAD[1] - LEAD[0]), 0, 1)));
const MOSS = '#47695a', STONE = '#4a5a60', BOARD = '#e6dfcd';

export const green = {
  key: 'green', name: 'The green',
  layout({ plan, relief }) { plan.go(3); plan.go(21, 75); plan.go(4); plan.go(21, -75); plan.go(END - plan.length); relief.to(END, -2.7); },
  build(ctx) {
    const { c, shots, light, guide } = ctx, at = (s, u, h = 0) => loc(c, s, u, c.y(s, u) + h), arrive = { by: 'runner', zone: [...loc(c, 2848, 0, c.y(2848) + 6), 24, 24, 1, c.yaw(2848)] };
    // --- the way: moss between high old walls, west and then south again; the garden; and two hedges that close on the gate from wall to wall, so that every way leads through it
    c.ground('Path', 2846, MOUTH, { edge: () => [-P, P], color: MOSS, depth: 4, cols: 3, front: false, rims: [0, 0] }); c.ground('Garden', MOUTH, END, { edge: s => [-W(s), W(s)], color: MOSS, depth: 4, cols: 5, front: false, rims: [0, 0], ds: 3 });
    for (const e of [-1, 1]) { c.wall('Garden wall', 2846.4, MOUTH - .4, { u: e * P, side: e, h: s => lerp(5.4, 4.2, (s - 2846) / 54), thick: 1.3, color: shade(STONE, -.12), ds: 1.5 }); c.wall('Garden wall', MOUTH + .4, END, { u: s => e * W(s), side: e, h: 5, thick: 1.4, color: shade(STONE, -.1), ds: 4 }); c.wall('Box hedge', LEAD[0], GATE + 3.4, { u: s => e * F(s), side: e, h: 1.05, thick: 1, base: s => c.y(s) - .4, color: shade('#2c5443', e * .05), ds: 1.75 }); } c.bound(2846, GATE + 3.4, {});
    { const b = new Body('Box hedge, behind the gate', { color: '#2c5443' }); lbox(b, c, GATE + 3.9, [0, c.y(GATE + 3.9) + .35, 0], [5.3, 1.4, 1], '#2c5443'); c.put(b.emit({ solid: true })); const w = new Body('Garden wall, south', { color: STONE }); for (let k = 0; k < 6; k++) lbox(w, c, END - .8, [(k - 2.5) * 2.9, c.y(END) + 2, 0], [2.86, 5.8, 1.4], shade(STONE, (hash('gs', k) - .5) * .16)); c.put(w.emit({ solid: true })); }
    { const b = new Body('Garden wall, north', { color: STONE }); for (const e of [-1, 1]) for (let k = 0; k < 4; k++) lbox(b, c, MOUTH, [e * (P + 1.42 + k * 2.84), c.y(MOUTH) + 1.6 + .12 * hash('nw', e, k), 0], [2.82, 5.4, 1.4], shade(STONE, (hash('nc', e, k) - .5) * .16)); for (const e of [-1, 1]) lbox(b, c, MOUTH, [e * (P + .5), c.y(MOUTH) + 2.2, -.1], [1.1, 6.2, 1.8], shade(STONE, .1)); c.put(b.emit({ solid: true })); }
    // Coping, ivy.
    { const mat = ivyMat(c), cop = new Body('Coping stones', { color: STONE }), ivy = new Body('Ivy', { color: '#24443a' }); for (const e of [-1, 1]) { for (let s = 2849; s < 2898; s += 2.6) { const h = lerp(5.4, 4.2, (s - 2846) / 54); if (hash('cp', e, s) > .22) lbox(cop, c, s, [e * (P + .65), c.y(s) + h + .1, 0], [1.6, .32 + .3 * hash('ch', e, s), 2.3], shade(STONE, (hash('cc', e, s) - .5) * .2)); }
        for (let k = 0; k < 9; k++) { const s = 2851 + k * 5.4 + 2.4 * hash('iv', e, k), h = 1.6 + 2.6 * hash('ih', e, k); mat(ivy, s, e * (P - .02), h, 1.3 + .6 * hash('ir', e, k), 1.2 + .9 * hash('is', e, k), `iv${e}${k}`); } for (let k = 0; k < 5; k++) mat(ivy, MOUTH + 4 + k * 7.5, e * (W(MOUTH + 4 + k * 7.5) - .05), 2.6 + 1.6 * hash('ig', e, k), 2.6, 1.9, `ig${e}${k}`); }
      c.put(cop.emit({ solid: false }), ivy.emit({ solid: false, doubleSided: true, castShadow: false })); }
    // Yews look over the walls, a fig tree has the corner to itself.
    { const b = new Body('Yews', { color: '#16302a' }), yew = (s, u, h, r) => { const [x, y, z] = at(s, u, -.4), t = shade('#16302a', (hash('yw', s, u) - .5) * .34); b.drum([x, y + .8, z], r * .8, r, h * .28, 6, t, { turn: s }); b.drum([x, y + .8 + h * .28, z], r, 0, h * .72, 6, shade(t, .06), { turn: s, dx: (hash('yx', s) - .5) * .7 }); b.drum([x, y, z], .3, .25, 1, 5, '#2a2626'); };
      for (const [s, u, h, r] of [[2856, 5.6, 9.5, 1.7], [2862, -5.4, 8.6, 1.5], [2871, 5.4, 10.5, 1.8], [2880, -5.6, 9.4, 1.6], [2889, 5.5, 10, 1.7], [MOUTH + 2.6, 11.6, 5.4, 1.2], [MOUTH + 2.4, 8.2, 4.6, 1.05], [MOUTH + 2.6, -5.4, 6.2, 1.15], [MOUTH + 18.6, 12, 9.4, 1.6], [MOUTH + 25, -11.6, 8.8, 1.5]]) yew(s, u, h, r); c.put(b.emit({ solid: true }));
      const trunk = new Body('Fig tree', { color: '#4d4448' }), crown = new Body('Fig tree: crown', { color: '#2f5546' }); tree(trunk, crown, at(MOUTH + 9.5, -9.2), 6.4, .85, 'fig', { crown: 4.6, leaf: '#2f5546', tiers: 3, base: '#4d4448' }); c.put(trunk.emit({ solid: true }), crown.emit({ solid: false })); }
    // At the foot of the walls: cushions of moss, and stones that have come down from the coping.
    { const b = new Body('Cushions of moss', { color: '#3c6150' }); for (let k = 0; k < 15; k++) { const s = 2850 + k * 3.3 + 1.6 * hash('ms', k), e = hash('me', k) > .5 ? 1 : -1, r = .42 + .4 * hash('mr', k), [x, y, z] = at(s, e * (P - .1 - r * .4), -.05); b.blob([x, y, z], [r, r * (.5 + .4 * hash('mh', k)), r], shade('#3c6150', (hash('mc', k) - .5) * .3), `m${k}`, .18, true); if (k % 3 === 1) lbox(b, c, s + 1, [e * (P - .5), c.y(s + 1) + .1, .3], [.7, .34, .5], shade(STONE, .05), { yaw: 40 * hash('my', k), roll: 8 }); } c.put(b.emit({ solid: false })); }
    // A round pond with the moon in it.
    { const o = [MOUTH + 13, 8.1], ring = (r, n, h) => Array.from({ length: n }, (_, k) => { const a = k * 2 * Math.PI / n; return loc(c, o[0] + Math.cos(a) * r, o[1] + Math.sin(a) * r, c.y(o[0]) + h); }), fan = n => Array.from({ length: n - 2 }, (_, k) => [0, k + 2, k + 1]).flat(), rim = new Body('Rim of the pond', { color: STONE }), w = new Body('The pond', { color: '#18294a' }), m = new Body('The moon in the pond', { color: '#dfe8ff' });
      for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, [x, , z] = loc(c, o[0] + Math.cos(a) * 3.1, o[1] + Math.sin(a) * 3.1, 0); rim.box([x, c.y(o[0]) + .12, z], [1.62, .62, .7], c.yaw(o[0]) + 90 - k * 30 + 90, shade(STONE, (hash('pr', k) - .5) * .24 + .08)); } w.add(ring(2.95, 14, .2), fan(14), '#18294a'); m.add(ring(.62, 12, .23), fan(12), '#dfe8ff');
      for (const [ds, du, l] of [[-.95, .15, .7], [-1.35, -.1, .5], [.95, -.1, .6]]) m.add([[ds - .07, du - l], [ds - .07, du + l], [ds + .07, du + l * .8], [ds + .07, du - l * .8]].map(([p, q]) => loc(c, o[0] + p, o[1] + q, c.y(o[0]) + .23)), [0, 2, 1, 0, 3, 2], '#aebbe0'); c.put(rim.emit({ solid: true }), w.emit({ solid: false, castShadow: false, doubleSided: true, emissive: '#0d1a38' }), m.emit({ solid: false, castShadow: false, doubleSided: true, emissive: '#c6d4ff' })); }
    // White flowers, and lights that drift over the grass.
    { const b = new Body('White flowers', { color: '#e8ecf6' }); for (let k = 0; k < 46; k++) { const e = k % 2 ? 1 : -1, s = MOUTH + 1.6 + 34 * hash('fs', k), u = e * (3.5 + 8.6 * hash('fu', k) ** 1.3); if (Math.hypot(s - MOUTH - 13, u - 8.1) < 3.7) continue; const [x, y, z] = at(s, u, .22 + .2 * hash('fh', k)), r = .13 + .08 * hash('fr', k), a = hash('fa', k) * 6; b.add([[x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x - Math.sin(a) * r, y + .05, z + Math.cos(a) * r], [x - Math.cos(a) * r, y, z - Math.sin(a) * r], [x + Math.sin(a) * r, y + .05, z - Math.cos(a) * r]], [0, 2, 1, 0, 3, 2]); } c.put(b.emit({ solid: false, castShadow: false, doubleSided: true, emissive: '#59617a' }));
      for (const [k, [s, u, h]] of [[2868, 0, 1.9], [2888, 0, 2], [MOUTH + 7, 7.4, 1.7], [MOUTH + 12, -7, 1.8], [MOUTH + 24, 5, 1.6]].entries()) { const o = at(s, u, h), f = new Body(`Fireflies ${k}`, { color: '#c9f59a' }); for (let i = 0; i < 6; i++) { const a = i * 1.05 + hash('gf', k, i), q = (k < 2 ? 1.1 : 1.6) + 1.4 * hash('gr', k, i); f.box([o[0] + Math.cos(a) * q, o[1] + (hash('gy', k, i) - .5) * 1.3, o[2] + Math.sin(a) * q], [.075, .075, .075], 45, '#c9f59a'); } c.put(f.emit({ solid: false, castShadow: false, emissive: '#b7f07c', origin: o, turning: { axis: [.16 * (k % 2 ? 1 : -1), 1, .2], speed: k % 2 ? 17 : -13 } })); } }

    // --- eight small lamps: the ones his first stone blew out. They come on again, one after the other, for the rider.
    for (let k = 0; k < 8; k++) lamp(c, `Little lamp ${k + 1}`, 2850.5 + k * 6.6, (k % 2 ? -1 : 1) * (P - .55), { on: true, at: 2850.5 + k * 6.6 - 1.2, h: 1.5, r: .2, pool: 1.7 });

    // --- the little lane: pale boards, a gutter on each side, seven arrows, and ten pins as high as his knee
    c.ground('Little lane', MOUTH + .8, R + 7, { w: 4.4, color: BOARD, depth: .5, y: (s, u) => c.y(s, u) + .06, front: false, rims: [0, 0], cols: 2 }); for (const e of [-1, 1]) { c.paint('Little gutter', range(MOUTH + .8, R + 7, 5).map(s => [s, e * 2.5]), .56, '#1f2b3c', { lift: .05 }); c.paint('Little kerb', range(MOUTH + .8, R + 7, 5).map(s => [s, e * 2.86]), .16, '#8d93a8', { lift: .07 }); }
    laneArrows(c, 'Little arrows', R - 12, { size: .55, step: .56, back: .5 });
    { const spots = rackSpots(R, 0, 4, 1.05, .95), foot = ([s, u]) => at(s, u, .05), hit = { by: 'runner', zone: [...at(R - .9, 0, 1.4), 4.6, 4, 1, c.yaw(R)] }, shape = PIN(TALL), nine = spots.slice(0, 9).map(foot), last = foot(spots[9]);
      // Nine fly away before him. (The crumb puts the middle of the blow behind and below them.)
      c.put(turned('Nine little pins', nine, shape, 7, { crumb: at(R - 8.4, 0, -.6), cue: { ...hit, burst: 21, quake: .22, dust: 0 } }));
      // The tenth, on his right, thinks about it.
      const way = [0, 1].map(k => (at(R + 1, 0)[k * 2] - at(R, 0)[k * 2])), axis = [n2(way[0]), 0, n2(way[1])], lean = (from, o) => c.put(turned('The tenth little pin', [last], shape, 7, { spin: .4, tilt: { turn: from, axis }, cue: { ...hit, quake: 0, dust: 0, ...o } })), pivot = last.map(n2);
      lean(0, { delay: .08, seconds: .22, ease: 'slide', to: { turn: 14, axis, pivot }, gone: true }); lean(14, { delay: .3, seconds: .3, ease: 'slide', hidden: true, to: { turn: -30, axis, pivot }, gone: true });
      { const down = 88, back = -(down + 16), up = [0, .2, 0], a = rad(back), S = cross(axis, up).map(v => v * Math.sin(a)), C = up.map(v => v * Math.cos(a)); c.put(turned('The tenth little pin', [last.map((v, k) => v + up[k])], shape, 7, { spin: .4, tilt: { turn: down, axis }, cue: { ...hit, delay: .6, seconds: .52, ease: 'fall', hidden: true, quake: .06, dust: .3, from: { turn: back, axis, pivot, move: [0, 1, 2].map(k => n2(-(C[k] + S[k]))) } } })); } }

    // Beside it a little rack with three wooden balls, three holes in each, just as big as his own head. Somebody plays here.
    { const o = [MOUTH + 6.4, 5.9], b = new Body('A little rack', { color: '#5a4a46' }), n = new Body('Three little balls', { color: '#8a4a3a' }), holes = new Body('Three holes', { color: '#17121c' }), y = c.y(o[0]); for (const e of [-1, 1]) lbox(b, c, o[0], [o[1] + e * .95, y + .3, 0], [.12, .7, .5], '#5a4a46'); for (const f of [-.17, .17]) lbox(b, c, o[0], [o[1], y + .5, f], [2.1, .09, .12], '#6b5a52');
      for (const [k, col] of ['#8a4a3a', '#6a6f86', '#a88a5a'].entries()) { const p = loc(c, o[0], o[1] - .62 + k * .62, y + .82); n.blob(p, [.3, .3, .3], col, `lb${k}`, .02); for (const [x, h] of [[-.09, .09], [.09, .09], [0, -.05]]) { const q = loc(c, o[0], o[1] - .62 + k * .62 + x, y + .84 + h, .285); holes.box(q, [.075, .075, .05], c.yaw(o[0]), '#17121c'); } } c.put(b.emit({ solid: true }), n.emit({ solid: false }), holes.emit({ solid: false, castShadow: false })); }

    // --- the gate, under a roof on five posts. The first roof was a hand. This one is only a roof.
    c.put({ t: 'gate', p: c.p(GATE, 0), yaw: c.yaw(GATE) }); ctx.laneEnd = GATE + 3;
    { const y = c.y(GATE), post = new Body('Five posts', { color: '#5a4a46' }), roof = new Body('Only a roof', { color: '#3d4a55' }), o = loc(c, GATE, 0, y); for (const [ds, du] of [[2.7, 3.2], [-2.7, 3.2], [3.2, -2.7], [0, -4.1], [-3.2, -2.7]]) { const p = loc(c, GATE + ds, du, y - .3); shaft5(post, p, [lerp(p[0], o[0], .06), y + 7.1, lerp(p[2], o[2], .06)], .26, .17); }
      // (open at the top: that is the way he leaves)
      const skirt = (y0, r0, y1, r1, col) => { for (let k = 0; k < 10; k++) { const P = (i, r, h) => { const q = i * Math.PI / 5; return [o[0] + Math.cos(q) * r, y + h, o[2] + Math.sin(q) * r]; }; roof.quad(P(k + 1, r0, y0), P(k, r0, y0), P(k, r1, y1), P(k + 1, r1, y1), shade(col, (hash('rs', k, r0) - .5) * .12)); } };
      skirt(6.8, 4.4, 6.95, 4.95, '#2c3640'); skirt(6.95, 4.95, 8.05, 3.1, '#3d4a55'); skirt(8.05, 3.1, 9.3, 1.35, '#465562'); skirt(9.3, 1.35, 9.55, 1.6, '#7c8a96'); c.put(post.emit({ solid: true }), roof.emit({ solid: false, doubleSided: true })); c.put({ t: 'torch', p: c.p(GATE - 1.7, 2.75), rise: .5, w: .5, yaw: c.yaw(GATE), nm: 'The same lantern' }); }

    // --- over the wall, far away: the whole night. The ridge with its break, the house without its roof, the tower without its hat.
    { const D = '#6f82bd', EYE = [loc(c, 2941, 0, 0)[0], c.y(2941) + 3.2, loc(c, 2941, 0, 0)[2]], far = (az, el, d) => { const a = rad(az); return [EYE[0] + Math.sin(a) * d, EYE[1] + Math.tan(rad(el)) * d, EYE[2] - Math.cos(a) * d]; }, b = new Body('The far night', { color: D }), t = (k, q = .14) => shade(D, (hash('far', k) - .5) * q);
      const slab = (az, el0, el1, w, d, col, o) => { const p = far(az, el0, d), q = far(az, el1, d); b.box([p[0], (p[1] + q[1]) / 2, p[2]], [w, q[1] - p[1], w * .8], -az, col, o); };
      for (let i = 0; i < 16; i++) { if (i === 9) continue; const fell = i > 9, az = -36.5 + i * 1.34 + (fell ? .5 : 0), el = (fell ? 4.7 : 6.6) + .9 * Math.sin(i * .5 + .6) - i * .06; slab(az, .4, el, 12.6, 430, t(i, .1), { taper: .86, roll: fell ? -5 : 2 }); slab(az + .1, el - .5, el + 1, 5.4, 428, t(i + .3), { taper: .3, roll: -16 }); } slab(-24.3, .4, 3.2, 9, 430, t('r'), { roll: 24 });
      { const h = -12.4, g = (az, e0, e1, w, o) => slab(az, e0, e1, w, 400, t(az), o); g(h, .6, 4.6, 46, { taper: .55 }); for (const [k, e1] of [[-2, 7.4], [-1, 6.6], [1, 6.9], [2, 7.8]]) g(h + k * .92, 4.4, e1, 5.6); g(h, 4.4, 5.3, 26); g(h - 2.4, 6.8, 8.9, 3.2, { taper: .3 }); g(h + .1, 6.2, 7, 9, { roll: 7 }); }
      slab(-5.6, .8, 3.6, 30, 420, t('hill'), { taper: .5 }); slab(-5.6, 3.4, 8.2, 8, 420, t('tower'), { taper: .9, roll: 2.5 }); slab(-6, 8, 8.9, 2.4, 420, t('t1'), { roll: 6 }); slab(-5, 7.9, 8.5, 2.4, 420, t('t2'));
      c.put(b.emit({ solid: false, castShadow: false, fog: false, emissive: '#1d2850', cue: appear(arrive) }));
      const lit = new Body('One lit window', { color: PAL.lamp }), q = far(-12.9, 5.8, 396), e = far(-5.6, 6.6, 414); lit.box(q, [1.9, 2.6, 1], 12.9, PAL.lamp); lit.box(e, [1.3, 2.4, 1], 5.6, PAL.lamp); c.put(lit.emit({ solid: false, castShadow: false, fog: false, emissive: PAL.lamp, cue: appear(arrive) })); }
    // One last flash, far away, without a sound.
    strike(ctx, R + 9, loc(c, GATE, 108, c.y(GATE) + 19, -624), { delay: .35, thunder: 0, flash: .4, seconds: .9, quake: 0, high: 200, nm: 'The last of it, far away' });

    // --- light and lens. It backs away before him as it has all night, until it stands beyond the pins and waits: for once something comes rolling towards IT.
    const home = { fogColor: '#1b2c3e', fogNear: 50, fogFar: 300, rain: 0, distant: 0 };
    light.push({ s: 2850, ...home, ambientSky: '#86a3c8', ambientGround: '#28382f', ambientIntensity: 1.05, sunIntensity: 1.5, sky: 1.25 }, { s: 2904, ...home, ambientSky: '#93b2dc', ambientGround: '#2c4034', ambientIntensity: 1.3, sunIntensity: 2, sunColor: '#d6e4ff', sky: 1.6 });
    for (const [s, x, height, fov, lift] of [[2849, 2857.4, 2.5, 55, 2.2], [2856, 2863, 2.3, 57, 2], [2893, 2899.6, 2.3, 57, 2], [2898, 2907, 2.6, 54, 2.4], [2902, 2916, 2.9, 50, 3.4], [2906, 2932, 3.1, 47, 4.8], [2910, 2941.4, 3.2, 46, 4.7], [2915, 2942, 3.2, 46, 4.5], [2921, 2943, 3.2, 46, 4.1], [2927, 2946.5, 3.3, 46, 3.7], [2933, 2955, 3.6, 46, 3.4], [2940, 2965, 4, 45, 3.2], [2948, 2972, 4.3, 43, 3], [2955, 2975, 4.4, 42, 2.9]]) shots.push({ s, distance: n2(x - s), height, fov, lead: 0, lift, ...(s === 2893 ? { orbit: 9 } : {}) });
    // (in both bends it swings to the inside, or the wall comes between; and at the end it stands beyond the gate, so that he sees where he is going)
    for (const [s, orbit] of [[2863, -9], [2875, -9], [2884, 9]]) shots.push({ s, distance: 7.1, height: 2.3, fov: 57, lead: 0, lift: 2, orbit });
    guide([[2846, 0], [GATE, 0]], { fruit: false }); c.fruit(range(2853, 2898, 5).map(s => c.p(s, Math.sin((s - 2853) / 7) * .7, .9)), 'Fruit in the grass');
    crates(c, MOUTH + 6.2, -8.4, [[0, 0], [0, 1], [0, .5, 1]]); crates(c, MOUTH + 17.6, 6.4, [[0, 0], [.4, 1.1]]);
  },
};
/** Ivy: a ragged mat that lies on a wall and hangs down. */
const ivyMat = c => (b, s, u, h, wide, tall, seed) => { const e = Math.sign(u), n = 9, P = [0, 1].map(k => Array.from({ length: n }, (_, i) => { const a = i * 2 * Math.PI / n, r = .72 + .5 * hash(seed, i), q = s + Math.cos(a) * wide * r * (k ? 1 : .8); return loc(c, q, u - (k ? 0 : e * (.16 + .1 * hash(seed, 'd', i))), c.y(q) + h + Math.sin(a) * tall * r * (k ? 1 : .8) * (Math.sin(a) < 0 ? 1.5 : 1)); })), t = shade('#24443a', (hash(seed) - .5) * .34);
  b.add([...P[0], ...P[1]], [...Array.from({ length: n - 2 }, (_, i) => e > 0 ? [0, i + 1, i + 2] : [0, i + 2, i + 1]).flat(), ...Array.from({ length: n }, (_, i) => { const m = (i + 1) % n; return e > 0 ? [i, n + i, n + m, i, n + m, m] : [i, n + m, n + i, i, m, n + m]; }).flat()], t); };
const shaft5 = (b, p, q, r0, r1) => { const v = [], idx = [], n = 5; for (const [o, r] of [[p, r0], [q, r1]]) for (let k = 0; k < n; k++) { const a = k * 2 * Math.PI / n; v.push([o[0] + Math.cos(a) * r, o[1], o[2] + Math.sin(a) * r]); } for (let k = 0; k < n; k++) { const m = (k + 1) % n; idx.push(k, n + k, n + m, k, n + m, m); } b.add(v, idx); };

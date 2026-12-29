// 3. Refuge 1: the rack (524 to 560). His ammunition. He slides in on his belly, through ten boxes set up as pins; the ball jams in the door behind him and looks in.
// Then the light shows a hand that has come down through the roof and has hold of the biggest stone; and when it lightens again, the cradle is empty.
import { PAL, boardTrip, loc, lbox } from '../bones.mjs';
import { Body, shade, hash, n2 } from '../kit.mjs';
import { strike, across } from '../storm.mjs';
import { BONE, BAND, STONE, lathe, ball, finger, oldStone } from './lane-parts.mjs';
const HOLE = [525.6, 536.8, 5, 17.6], HIGH = 11.4, BIG = { s: 530.8, u: 11.6, r: 4.8, up: 5.8 }; // (the lens flies through here before him: up to 7 m to each side the air is empty)
export const rackroom = {
  key: 'rackroom', name: 'The rack',
  layout({ plan, relief }) { plan.go(560 - plan.length); relief.to(525, 0); relief.drop(.35); relief.to(560, -.2); },
  build(ctx) {
    const { c, shots, shelters, light, guide } = ctx, F = '#4a4a78', Y = c.y(540), W = '#3f3a63', box = (b, s, u, y, w, h, d, col, o) => lbox(b, c, s, [u, Y + y + h / 2, 0], [w, h, d], col, o);
    c.ground('Sill', 524, 525, { w: 26, color: F, depth: 8 }); c.ground('Rack floor', 525, 560, { w: 26, color: F, depth: 8, front: false, ds: 5, rims: [0, 0] }); boardTrip(c, 524, 'The rack', 11.4);
    // The way in: two piers and a stone across them, as high as his ball is.
    { const b = new Body('Rack door', { color: PAL.slate }), y0 = c.y(523.9) - Y, t = (k, w = .14) => shade(PAL.slate, (hash('rackdoor', k) - .5) * w); for (const e of [-1, 1]) { box(b, 526, e * 6.7, -1, 2, 13.4 + y0, 4.6, shade(PAL.boneDark, e * .03)); for (const [i, [u, w, h0, h]] of [[11.2, 7, -9, 11.6], [11.4, 7.4, 2.6, 7.2], [11, 6.6, 9.8, 6.4], [18.6, 7.4, -9, 14], [18.2, 6.6, 5, 7]].entries()) box(b, 526.2 + .3 * hash('rd', i, e), e * u, h0, w - .06, h - .06, 4, t(i + e * 9)); }
      box(b, 526, 0, 12.4 + y0, 17.4, 2.4, 4.8, shade(PAL.boneDark, .05)); box(b, 526.2, -4.4, 14.8 + y0, 8.6, 4.4, 4, t('l')); box(b, 526.3, 4.6, 14.8 + y0, 8.2, 3.2, 4, t('r')); c.put(b.emit({ solid: true })); }
    // The vault: ribs, a roof with a hole over the side bay, and a low way out.
    for (const e of [-1, 1]) for (const [a, b] of e > 0 ? [[HOLE[1], 558]] : [[528, 558]]) c.wall('Vault wall', a, b, { u: e * 12.4, side: e, h: HIGH, thick: 2, ds: 40, color: W }); c.wall('Wall of the bay', 528, HOLE[1] + .1, { u: HOLE[3], side: 1, h: HIGH, thick: 2, ds: 40, color: shade(W, -.2) });
    { const b = new Body('Roof of the rack', { color: '#2c2847' }), t = k => shade('#2c2847', (hash('roof', k) - .5) * .16), [, h1, u0] = HOLE; box(b, (528 + 560) / 2 - .2, (-14.4 + u0) / 2, HIGH, u0 + 14.4, .8, 32, t(1)); box(b, (h1 + 560) / 2, (u0 + 14.4) / 2, HIGH, 14.4 - u0, .8, 560 - h1, t(2)); box(b, h1 + .3, (12.4 + 18.4) / 2, -1, 6.4, HIGH + 1, .9, shade(W, -.1)); box(b, h1 + .3, (u0 + 12.4) / 2, HIGH - .9, 12.4 - u0, .9, 1.1, t(3));
      for (const s of [530, 537, 544, 551]) { box(b, s, -5.2, HIGH - .8, 14.6, .8, 1, t(s)); if (s > h1) box(b, s, 7.2, HIGH - .8, 10.4, .8, 1, t(s + 1)); for (const e of s > h1 ? [-1, 1] : [-1]) box(b, s, e * 11.9, -.4, 1.2, HIGH, 1.2, shade(PAL.slate, (hash('pil', s, e) - .5) * .1)); } c.put(b.emit({ solid: false, castShadow: true })); }
    { const b = new Body('Way out', { color: PAL.slate }), t = k => shade(PAL.slate, (hash('wayout', k) - .5) * .14); for (const e of [-1, 1]) { box(b, 559, e * 4.8, -.6, 1.6, 7.6, 2.4, shade(PAL.boneDark, e * .03)); box(b, 559.1, e * 9.4, -3, 7.6, 7.2, 1.8, t(e)); box(b, 559.1, e * 9.2, 4.2, 7.2, 7.4, 1.8, t(e * 2)); } box(b, 559, 0, 7, 11.4, 1.6, 2.6, shade(PAL.boneDark, .05)); box(b, 559.1, 0, 8.6, 11, 3, 1.8, t('o')); c.put(b.emit({ solid: true })); }
    c.bound(524, 560, {}); shelters.push({ entry: 524, exit: 560 });

    // A hundred years of ammunition: every stone in its cradle, three holes in each. The biggest lies in the bay.
    const up = (r, k = .72) => k + r, C = new Body('Cradles', { color: PAL.boneDark }), S = new Body('Old stones', { color: STONE }), D = new Body('Old stones: marks', { color: STONE });
    for (const [i, [s, u, r, tone]] of [[531, -9.6, 2.7, 0], [537.4, -9.8, 3, .12], [544.4, -9.4, 2.5, -.12], [551.2, -9.6, 2.8, .06], [543.4, 9.6, 2.7, .1], [550.6, 9.4, 2.4, -.08], [BIG.s, BIG.u, BIG.r, 0]].entries()) { C.drum(loc(c, s, u, Y - .2), r * .8, r * .8, .92 + r * .38, 8, shade(PAL.boneDark, (hash('cradle', i) - .5) * .14), { turn: .39 }); // (an upright cup: only upright faces stop him)
      c.note('block', `Stone ${i}`, s - r, s + r, u - r, u + r, { h: 3 });
      if (r === BIG.r) continue; oldStone(S, D, loc(c, s, u, Y + up(r)), r, { colour: shade(STONE, tone), look: [-Math.sign(u) * .55, -.12, -.82], roll: (hash('or', i) - .5) * 1.2, seg: 9, rows: 5 }); }
    c.put(C.emit({ solid: true }), S.emit({ solid: true, flatShading: false }), D.emit({ solid: false, castShadow: false }));
    // The hand: there with the light, and then in the dark up and out with the stone.
    { const o = loc(c, BIG.s, BIG.u, Y + BIG.up), b = new Body('The hand in the roof', { color: BONE }), g = new Body('The ring on it', { color: BAND }), R = BIG.r + .85, P = (a, e, k = R) => { const A = a * Math.PI / 180, E = e * Math.PI / 180; return loc(c, BIG.s, BIG.u + Math.sin(A) * Math.sin(E) * -k, o[1] + Math.cos(E) * k, Math.sin(E) * Math.cos(A) * k); }, w = loc(c, BIG.s, BIG.u + .6, o[1] + 11, -1.2);
      for (const [i, [a, r]] of [[62, .92], [24, .98], [-16, .94], [-56, .82]].entries()) { const k = P(a, 24, R + .7); lathe(b, w, k, [[0, .7], [.4, .74], [.9, 1.05], [1, .8]], shade(BONE, (hash('hr', i) - .5) * .1), 6); finger(b, [k, P(a, 66), P(a, 104)], r, BONE, `hand${i}`, { sides: 6 }); if (!i) { const q = P(a, 66), m = t => k.map((v, j) => v + (q[j] - v) * t); lathe(g, m(.38), m(.7), [[0, .98], [.12, 1.12], [.88, 1.12], [1, .98]], BAND, 9); } }
      finger(b, [w, P(150, 30, R + .6), P(142, 74), P(136, 106)], 1, BONE, 'handt', { sides: 6 }); ball(b, w, 1.9, BONE, 7, 3); for (const e of [-.8, .9]) lathe(b, [w[0] + e, w[1], w[2]], [w[0] + e * 1.4 + 3, w[1] + 24, w[2] + 10], [[0, 1.1], [.4, .8], [1, .9]], BONE, 6);
      const at = 526.5, delay = 1.9, stay = 1.05, zone = across(c, at), out = { move: [4, 40, 14], turn: 0 }; const cue = { by: 'runner', zone, delay, seconds: .05, ease: 'linear', hidden: true, quake: 0, dust: 0, from: { move: [0, .02, 0] }, to: out, lasts: stay, back: 1.25, leaves: 'slide', gone: true }; c.put(b.emit({ solid: false, castShadow: false, cue }), g.emit({ solid: false, castShadow: false, emissive: '#5a26a8', cue }));
      const s = new Body('The biggest stone', { color: STONE }), d = new Body('The biggest stone: marks', { color: STONE }), leave = { by: 'runner', zone, delay: delay + .05 + stay, seconds: 1.25, ease: 'slide', to: out, gone: true }; oldStone(s, d, o, BIG.r, { look: [-.42, -.1, -.9], seg: 12, rows: 7 }); c.put(s.emit({ solid: true, flatShading: false, cue: { ...leave, quake: .45, dust: 5 } }), d.emit({ solid: false, castShadow: false, cue: { ...leave, quake: 0, dust: 0 } }));
      strike(ctx, at, loc(c, 520, 70, Y + 12), { delay, shows: 'hand 1', seconds: 1.1, quake: .2, high: 200, nm: 'Shows the hand in the roof' }); strike(ctx, 550.5, loc(c, 500, 60, Y + 12), { flash: .5, seconds: .8, quake: .1, high: 200, nm: 'Shows the empty cradle' }); }

    // Ten boxes, set up like pins, beside the way he comes sliding in.
    for (let r = 0, i = 0; r < 4; r++) for (let k = 0; k <= r; k++) c.crate(533.4 + r * 1.6, -4.2 + (k - r / 2) * 1.5, { nm: `Boxes set up as pins: ${++i}` });
    c.put({ t: 'checkpoint', p: c.p(547, 0), yaw: c.yaw(547), nm: 'Rack checkpoint' });
    // One amber lamp.
    { const [x, , z] = loc(c, 541.2, -6.6, 0), b = new Body('Lamp of the rack', { color: PAL.dark }), k = '#2a2433'; c.put({ t: 'torch', p: [n2(x), n2(Y), n2(z)], rise: 1.9, w: .29, yaw: c.yaw(541), nm: 'Lamp of the rack' }); b.drum([x, Y + 1.5, z], .46, .4, .3, 6, k); b.drum([x, Y + 2.62, z], .48, .1, .4, 6, k); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; b.box([x + Math.cos(a) * .37, Y + 2.2, z + Math.sin(a) * .37], [.07, .9, .07], 0, k); } c.put(b.emit({ solid: false, castShadow: false })); }

    const dim = { fogColor: '#16152a', fogNear: 60, fogFar: 240, rain: 0, distant: 0, ambientIntensity: .92, sunIntensity: .85 }; light.push({ s: 528, ...dim }, { s: 556, ...dim });
    shots.push({ s: 525, distance: 20, height: 5.2, fov: 56, lead: 0, lift: 4.4 }, { s: 529, distance: 17, height: 6.6, fov: 60, lead: 0, lift: 3.6 }, { s: 533, distance: 16.4, height: 6.2, fov: 60, lead: 0, lift: 3.8 }, { s: 541, distance: 14, height: 3.6, fov: 60, lead: 0, lift: 4.4 }, { s: 547, distance: 13, height: 2.9, fov: 60, lead: 0, lift: 4 }, { s: 554, distance: 12, height: 3, fov: 58, lead: 0, lift: 3.4 }); guide([[524, 0], [560, 0]], { from: 540, step: 6 });
  },
};

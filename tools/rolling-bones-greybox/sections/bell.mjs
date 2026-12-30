// 8. Refuge 3: the bell tower (1742 to 1782). Cut open towards the lens, and without a roof since a moment ago. Verb: laugh.
import { door, boardTrip, coals } from '../bones.mjs';
import { strike } from '../storm.mjs';
import { crates, gateZone } from '../parts.mjs';
import { from } from '../giant.mjs';
import { W as POSE } from './wall-poses.mjs';
import { Body, PAL, INK, loc, lbox, shade, n2, shaft, across, stands } from './wall-parts.mjs';

const S = 1742, GREEN = '#4a6a62', DEEP = '#2c4440', RIM = 15.4, BELL = { s: S + 13, u: -2.6, y: 13.6 };
/** Something that hangs, is struck and swings itself out: one body for every swing, each taking over where the last one stops. */
function swings(c, name, draw, pivot, axis, angles, { zone, half = .84, emit = {} }) {
  let at = 0, delay = .02; angles.forEach((to, i) => { const b = draw(); if (at) b.turn(at, axis, pivot); const last = i === angles.length - 1, seconds = i ? half * (1 - .02 * i) : half * .6;
    c.put(b.emit({ solid: false, castShadow: false, ...emit, cue: { by: 'boulder', zone, delay: n2(delay), seconds: n2(seconds), ease: i ? 'slide' : 'launch', quake: 0, dust: 0, ...(i ? { hidden: true } : {}), ...(last ? {} : { gone: true }), to: { turn: n2(to - at), axis, pivot } } })); delay += seconds - .017; at = to; });
}
export const bell = {
  key: 'bell', name: 'The bell tower',
  layout({ plan, relief }) { plan.go(12); plan.go(1782 - plan.length, 55); relief.to(1743, 0); relief.drop(.35); relief.to(1782, -.2); },
  build(ctx) {
    const { c, shots, shelters, light, guide } = ctx, Y = c.y(S + 2), hit = gateZone(c, S - 3, 40, 30, 1);
    // ---- the room ----
    door(c, 'Tower door', S, { w: 10, h: 11, color: '#1b2a2a', trim: '#6f8f80', size: [20, RIM + 1.4], depth: 3 }); boardTrip(c, S, 'The bell tower', 10);
    c.ground('Tower sill', S, S + 1, { w: 13, color: GREEN, depth: 8, sideColor: INK }); c.ground('Tower floor', S + 1, 1782, { w: 13, color: GREEN, sideColor: '#16211f', depth: 7, front: false }); c.bound(S, 1782, {});
    c.wall('Tower wall', S + 3, S + 27, { u: -6.5, side: -1, h: s => RIM - 1.2 * Math.abs(Math.sin(s * 1.9)) - (s > S + 20 ? (s - S - 20) * .9 : 0), thick: 2, color: DEEP, ds: 3 }); c.wall('Tower wall, broken', S + 3, S + 9, { u: 6.5, side: 1, h: s => 3.4 - (s - S - 3) * .42, thick: 2, color: '#1b2a2a', ds: 2 });
    // Courses and two blind arches on the wall we look at; a rib up each corner.
    { const b = new Body('Tower: stonework', { color: GREEN }); for (let r = 0; r < 5; r++) lbox(b, c, S + 14, [-6.42, Y + 2.6 + r * 2.7, 0], [.2, .22, 21 - (r > 3 ? 4 : 0)], shade(GREEN, -.12 + .05 * r)); for (const k of [6, 13.2, 20.4]) { lbox(b, c, S + k, [-6.3, Y + 6, 0], [.5, 12, 1.1], shade(GREEN, .06)); lbox(b, c, S + k, [-6.2, Y + 12.2, 0], [.8, .8, 1.7], shade(GREEN, .16)); } c.put(b.emit({ solid: false, castShadow: false })); }
    // ---- the bell: the stone strikes the tower, and it tolls until it has swung itself out ----
    { const [bx, , bz] = loc(c, BELL.s, BELL.u, 0), y = Y + BELL.y, pivot = [bx, y, bz].map(n2), axis = [0, 0, 1], beam = new Body('Bell beam', { color: '#2b2422' }); lbox(beam, c, BELL.s, [-2.6, y + .3, 0], [8.4, .8, .8], '#3a302c'); shaft(beam, loc(c, BELL.s, -6.5, y - 4.6), loc(c, BELL.s, -4.4, y), .3, .3, '#2b2422', 4); c.put(beam.emit({ solid: false }));
      const draw = () => { const b = new Body('The bell', { color: '#8a7b4a' }); b.drum([bx, y - 4.3, bz], 2.15, 1.7, 1, 8, '#7d6f42'); b.drum([bx, y - 3.34, bz], 1.68, .8, 2.1, 8, '#96875a'); b.box([bx, y - .6, bz], [.5, 1.3, .5], 0, '#4d4530'); b.box([bx, y - 4.6, bz], [.6, .9, .6], 45, '#3a3222'); return b; };
      swings(c, 'Bell', draw, pivot, axis, [28, -25, 20, -15, 9, -4, 0], { zone: hit, half: .92 }); }
    // One lamp, and it swings as well.
    { const p = loc(c, S + 8, -1.4, Y + 9.2).map(n2), hang = () => { const b = new Body('Tower lamp', { color: PAL.lamp }); b.box([p[0], p[1] - 1.9, p[2]], [.07, 3.8, .07], 0, '#c98d4e'); b.box([p[0], p[1] - 4.1, p[2]], [.7, .9, .7], 45, PAL.lamp); b.box([p[0], p[1] - 3.55, p[2]], [1, .16, 1], 45, '#c98d4e'); return b; }; swings(c, 'Lamp', hang, p, [.2, 0, .98], [-34, 30, -25, 20, -14, 8, 0], { zone: hit, half: .7, emit: { emissive: '#d9934e' } });
      c.put({ t: 'torch', p: loc(c, S + 13.2, -5.9, Y + 3.1).map(n2), rise: .5, w: .9, nm: 'Tower torch' }); }
    // ---- its roof goes when he hops about on one foot: he has knocked it off ----
    { const roof = new Body('Tower roof', { color: INK }), [x, , z] = loc(c, S + 13, -.5, 0), sq = (r, k = 1) => [[-r * k, -r], [r * k, -r], [r * k, r], [-r * k, r]].map(([a, b]) => [x + a, z + b]); roof.prism(sq(9.4, 1.36), Y + RIM - .4, Y + RIM + 1.2, INK, { capBottom: true }); roof.prism(sq(8.4, 1.36), Y + RIM + 1.2, Y + RIM + 10, INK, { top: .5 }); roof.prism(sq(4.2, 1.36), Y + RIM + 10, Y + RIM + 23, INK, { top: .02 }); for (const e of [-1, 1]) roof.box([x + e * 7.4, Y + RIM + 5, z + 3], [2.6, 5, 2.6], 0, INK); lbox(roof, c, S + 13, [-.5, Y + RIM + 24, 0], [.2, 3.4, .22], INK); lbox(roof, c, S + 13, [-.5, Y + RIM + 24.6, 0], [.2, .22, 1.7], INK);
      c.put(roof.emit({ solid: false, castShadow: false, fog: false, cue: { by: 'runner', zone: across(c, S - 34), delay: .5, shake: .5, seconds: 1.5, ease: 'fall', gone: true, quake: .6, dust: 5, to: { move: [20, -30, -26], turn: -96, axis: [.35, 0, .94], pivot: [x + 12, Y + RIM, z - 6].map(n2) } } })); }
    // ---- his face over the edge; then his eyes catch fire, and from here on they stay lit ----
    { const s = S - 9, J = stands(ctx, 'rim', POSE.Rim, s - 8, -4.6, 35.5, 93, { y: Y, ink: false, near: true, color: '#f3e8cd', extra: { emissive: '#5d5546' } }), see = S + 21;
      strike(ctx, see, loc(c, S - 60, -70, Y - 40), { shows: 'rim', seconds: 1.15, high: 220, thunder: 1, quake: .35, nm: 'Flash: rim' });
      // They burn for a while, looking at him, and then go off behind the wall of the tower: he walks round it.
      const eyes = [-1, 1].map(e => from(J, 'head', [e * 4.9, 11.4, 11.6])); ctx.eyes = eyes;
      coals(c, 'His eyes catch fire', eyes, 1.5, { by: 'runner', zone: across(c, see), delay: .75, hidden: true, from: { move: [0, -.03, 0] }, lasts: .6, to: { move: [-5, 3, -40] }, back: .5, leaves: 'slide', gone: true }); }
    // ---- what is his here ----
    c.put({ t: 'checkpoint', p: c.p(S + 13, 0), yaw: c.yaw(S + 13), nm: 'Bell tower checkpoint' }, { t: 'bonusplatform', p: c.p(1770, 4.2), to: c.p(1772, .4, .1), yaw: c.yaw(1770), nm: 'Bell tower bonus' }); shelters.push({ entry: S, exit: 1782 });
    crates(c, S + 16.6, -5.2, [[0, 0], [1, 0], [2, 0], [.5, 0, 1], [1.5, 0, 1], [1, 0, 2]]); crates(c, S + 7, 5.4, [[0, 0], [1, 0]]);
    const L = { fogColor: '#182422', fogNear: 60, fogFar: 260, rain: .3, distant: 0, ambientSky: '#a6cbb8', ambientGround: '#3c5a52', ambientIntensity: 1.15, sunIntensity: .9, sky: .8 }; light.push({ s: S + 8, ...L }, { s: 1776, ...L });
    // Out of the side view and round to his front, never faster than 45 degrees a second.
    shots.push({ s: S - 9, distance: 45, height: 6.2, fov: 45, orbit: -58, lead: 1, lift: 7.4 }, { s: S + 12, distance: 17, height: 3, fov: 56, orbit: -31, lead: 0, lift: 5.4 }, { s: S + 23, distance: 13, height: 2.2, fov: 60, orbit: 1, lead: 0, lift: 6.6 }, { s: 1776, distance: 14, height: 2.8, fov: 58, orbit: 0, lead: 0, lift: 5.6 }); guide([[1742, 0], [1782, 0]], { step: 8, fruit: false }); c.fruit([[S + 34, 0], [S + 38, 0]].map(([s, u]) => c.p(s, u, .9)));
  },
};

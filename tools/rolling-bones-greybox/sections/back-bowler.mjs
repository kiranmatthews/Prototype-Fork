// The bowler in chase B: what each flash shows of him.
import { Body, rad, hash, shade } from '../kit.mjs';
import { loc, lbox } from '../parts.mjs';
import { strike, cast } from '../storm.mjs';
import { P, Q } from '../poses.mjs';
import { giant, stage, shaft, SKULL } from '../giant.mjs';
import { beyond, foot } from './back-parts.mjs';

const unseen = { solid: false, castShadow: false, doubleSided: true, fog: false };
/** Where he stands: `back` metres behind station s, `side` to the rider's right, soles `down` under the road there; he looks along it at the rider. */
const stand = (c, s, back, side, down, turn = 0) => { const [x, , z] = loc(c, s, side, 0, -back); return [x, z, c.y(s) - down, c.plan.at(s).h + turn]; };
/** Leaves out what no picture shows: parts that lie wholly over a height. */
const cut = (g, top) => { for (const b of [g.body, g.darks]) if (b) b.parts = b.parts.filter(p => p.v.some(q => q[1] < top)); return g; };

/** The purple band round the index finger of his right hand. */
function band(ctx, J, pose, seen) { const w = J.wristR, k = 1.22 * J.scale, a = rad((pose.gripR ?? .25) * 82 * .45), at = d => { const o = [3, -7 - Math.cos(a) * d, Math.sin(a) * d]; return w.p.map((v, i) => v + (w.m[i * 3] * o[0] + w.m[i * 3 + 1] * o[1] + w.m[i * 3 + 2] * o[2]) * k); }, b = new Body('His ring', { color: '#9a4dff' }); shaft(b, at(1.1), at(2.9), 1.45 * J.scale, 1.4 * J.scale, '#9a4dff', 7); ctx.c.put(b.emit({ ...unseen, emissive: '#4a1f8a', seen })); }

/** Both arms up, the stone over his head in both hands. Returns where the stone is. */
export function overhead(ctx, s, { back = 112, side = 58, down = 50 } = {}) {
  const { c } = ctx, J = cast(ctx, 'overhead', P.Overhead, stand(c, s, back, side, down), { rack: 3 }), [a, b] = [J.wristR.p, J.wristL.p], at = [(a[0] + b[0]) / 2, a[1] + 8.4, (a[2] + b[2]) / 2], ball = new Body('The stone over his head', { color: '#4a4660' });
  ball.blob(at, [8.2, 8.2, 8.2], '#4a4660', 'over', .03); c.put(ball.emit({ ...unseen, seen: 'overhead' })); band(ctx, J, P.Overhead, 'overhead'); return at;
}

/** His chin on the edge of the ridge, one eye shut: he reads the lane. `s0` is where the chin lies. */
export const READS = { points: true, pelvis: [-40, 10, 26], chest: [-25, 5, 45], neck: [-10, 2, 60.5], head: [0, 0, 73.4], shoulderR: [-15, 19, 57], elbowR: [1, 24.5, 51], wristR: [13, 21.5, 65], shoulderL: [-12, -13, 54], elbowL: [-4, -9, 30], wristL: [10, -10, 14], kneeR: [-28, 18, 6], ankleR: [-46, 16, -14], kneeL: [-26, -2, 6], ankleL: [-46, 0, -14], face: [3, 6, 0], jaw: 0, gripR: 1, gripL: .62 };
export function oneEye(ctx, s, { s0 = 772, side = 18.6, turn = -4 } = {}) {
  const { c } = ctx, p = c.p(s0, side), y = c.y(s0, 6) - 62 + .6, g = giant('The bowler: one eye', READS, { at: [p[0], y, p[2]], yaw: 180 - c.plan.at(s0).h - turn, rack: 0 }), J = g.J, q = SKULL / 12.4, at = o => { const m = J.head.m, v = o.map(k => k * q); return J.head.p.map((k, i) => k + m[i * 3] * v[0] + m[i * 3 + 1] * v[1] + m[i * 3 + 2] * v[2]); };
  cut(g, 1e9); for (const b of [g.body, g.darks]) if (b) b.parts = b.parts.filter(p => p.v.some(k => k[1] > y + 38)); // his legs stand in the cloud
  // The left eye is shut: a lid over the hollow, its crease, and the brow drawn down on it.
  const lid = new Body('The shut eye', { color: '#e3dac4' }), quad = (P, col) => lid.add(P.map(at), [0, 1, 2, 0, 2, 3], col);
  quad([[1.2, 13.6, 12.5], [7.9, 15.2, 9.9], [8.3, 11.6, 9.9], [1.4, 10.9, 12.6]], '#e3dac4'); quad([[1.4, 10.9, 12.6], [8.3, 11.6, 9.9], [7.6, 8.2, 10.4], [2, 8, 12.3]], '#cfc4ab'); quad([[1.1, 11.5, 12.75], [8.5, 12, 10], [8.5, 10.9, 10.05], [1.1, 10.1, 12.8]], '#141019'); quad([[.6, 15.2, 12.6], [8.6, 16.8, 9.8], [8.6, 14.9, 10.1], [.6, 13.1, 12.9]], '#efe7d2');
  // His thumb is up: he measures.
  const w = J.wristR, H = 1.22 * J.scale, thumb = p => { const m = p.v.reduce((q, k) => q.map((v, i) => v + (k[i] - w.p[i]) / p.v.length / H), [0, 0, 0]); return Math.hypot(...m) < 16 && w.m[0] * m[0] + w.m[3] * m[1] + w.m[6] * m[2] > 3.4; }; g.body.parts = g.body.parts.filter(p => !thumb(p)); const T = o => w.p.map((k, i) => k + (w.m[i * 3] * o[0] + w.m[i * 3 + 1] * o[1] + w.m[i * 3 + 2] * o[2]) * H), base = T([0, -6, 1]); shaft(lid, base, [base[0], base[1] + 5.2, base[2]], 1.15, 1, '#e3dac4', 6); shaft(lid, [base[0], base[1] + 5, base[2]], [base[0], base[1] + 9.4, base[2]], 1.15, .8, '#efe7d2', 6);
  c.put(stage(g, 'one eye'), lid.emit({ ...unseen, seen: 'one eye' })); band(ctx, J, READS, 'one eye');
  strike(ctx, s, loc(c, s0 - 60, 70, c.y(s0) - 20, 0), { shows: 'one eye', seconds: 1.1, high: 260, quake: .25, thunder: .7 }); ctx.shows['one eye'] = s; return J;
}

/** His foot comes down on the spine right behind the rider, and the spine breaks in front of him. Only the foot and the shin are in the picture; they are half as big again as they should be, and nobody has time to measure. */
export function stamp(ctx, s, edgeAt, { heel = 34, side = .5, k = 1.75 } = {}) {
  const { c } = ctx, y = c.y(s - heel + 12), b = new Body('The bowler: the break', { color: '#d9cfb6' }), P = (f, r, h) => loc(c, s - heel, side + r * k, y + h * k, f * k), bone = (p, q, r0, r1, t = 0, n = 6) => shaft(b, P(...p), P(...q), r0 * k, r1 * k, shade('#d9cfb6', t), n), knob = (p, r, t = .05) => b.blob(P(...p), [r * k, r * .9 * k, r * k], shade('#d9cfb6', t), `kn${p.join()}`, .12);
  foot(b, P, k, '#d9cfb6'); knob([-1.6, -.6, 33], 3); bone([-1.5, -.6, 33], [-9, -5, 60], 2, 2); // the toes point down the road at him
  c.put(b.emit({ ...unseen, seen: 'the break' }));
  strike(ctx, s, edgeAt, { shows: 'the break', seconds: 2, high: 240, quake: .8, dust: 3 }); ctx.shows['the break'] = s;
  // The crack: light stands in it for a second, and splinters fly.
  const [e, w] = [s + 42, 11.6], crack = new Body('Light in the crack', { color: '#d9c8ff' }), chips = new Body('Splinters', { color: '#d8cfe0' }); for (let k = 0; k < 6; k++) { const u = (k + .5) / 6 * w - w / 2, h = 1 + 1.6 * hash('lc', k); lbox(crack, c, e, [u, c.y(e, u, true) - 5.6 + h / 2, .42], [w / 6, h, .1], '#d9c8ff'); } c.put(crack.emit({ ...unseen, emissive: '#b79cff', seen: 'the break' }));
  for (let k = 0; k < 13; k++) { const u = (k + .5) / 13 * 12.4 - 6.2, r = .45 + .6 * hash('sp', k); lbox(chips, c, e, [u, c.y(e, u, true) + .1, .3 - .8 * hash('sq', k)], [r * 1.3, r, r], shade('#d8cfe0', (hash('sr', k) - .5) * .3), { yaw: 90 * hash('st', k) }); } c.put(chips.emit({ solid: false, cue: { by: 'runner', zone: beyond(c, s), delay: .1, burst: 9, hidden: true, quake: 0, dust: 3 } }));
  // What the blow leaves on the road.
  const mid = s - heel + 9, still = { by: 'runner', zone: beyond(c, s), seconds: .05, ease: 'linear', hidden: true, from: { move: [0, -.05, 0] }, quake: 0, dust: 0 };
  c.decal('Where he stamped', Array.from({ length: 9 }, (_, i) => { const a = i / 9 * 6.283 + .3 * hash('cr', i), l = 4 + 5 * hash('cl', i), at = (d, w) => [mid + Math.cos(a) * d * 1.3 - Math.sin(a) * w, Math.max(-5.7, Math.min(5.7, Math.sin(a) * d + Math.cos(a) * w))]; return [at(.4, -.5), at(l, 0), at(.4, .5)]; }), '#2a1f46', { extra: { depthBias: -.6, cue: still } });
}

/** The table's pose with its legs uncrossed: bent double, his left hip is where his right one was. */
const UPSIDE = { ...Q.UpsideDown, kneeL: Q.UpsideDown.kneeR, kneeR: Q.UpsideDown.kneeL, ankleL: Q.UpsideDown.ankleR, ankleR: Q.UpsideDown.ankleL };
/** He stands astride what he has just broken, bent double, and looks at the rider from between his shins. Before that only the shins are there, as two dark towers. */
export function upsideDown(ctx, s, { back = 30, down = 23.5, towers = s - 44 } = {}) {
  const { c } = ctx, J = cast(ctx, 'upside down', UPSIDE, stand(c, s, back, 0, down), { near: true }); ctx.shows['upside down'] = s; band(ctx, J, UPSIDE, 'upside down');
  const b = new Body('Two dark towers', { color: '#1d1733' }); for (const k of ['L', 'R']) { shaft(b, J['ankle' + k].p, J['knee' + k].p, 3.2, 2.7, '#1d1733', 7); shaft(b, J['knee' + k].p, J['hip' + k].p, 2.9, 3.4, '#1d1733', 7); b.blob(J['knee' + k].p, [4, 3.6, 4], '#241d3d', 'tw' + k, .12); }
  c.put(b.emit({ solid: false, castShadow: false, seen: 'towers' }));
  strike(ctx, towers, loc(c, s - 92, -34, c.y(s - 92) - 40, 0), { shows: 'towers', seconds: 1.9, flash: .16, thunder: .35, high: 12, lean: [0, 0], quake: 0, nm: 'Two towers' }); return J;
}

// 5. Refuge 2: the hip (1006 to 1042). A round room in the broken pelvis of the big one. While he gets up, a sole passes over the hole in the roof; then the lens comes round and he sees where he is going.
import { boardTrip, lamp, loc, lbox } from '../bones.mjs';
import { shaft } from '../giant.mjs';
import { Body, smooth, lerp, hash, shade, n2 } from '../kit.mjs';
import { BONE, foot } from './back-parts.mjs';

const A = 1006, B = 1042, HOLE = [1022.5, -4], TOP = 8.6, WINE = { floor: '#7a3d56', wall: '#8f5a70', roof: '#6b3c52', dark: '#4a2338' };
const L = s => lerp(6.2, 8.8, smooth((s - 1007) / 8)) - 4.2 * smooth((s - 1024) / 12), R = s => lerp(6.2, 7, smooth((s - 1007) / 6)) - 4.6 * smooth((s - 1028) / 14); // how far the floor reaches to his left and to his right

export const hip = {
  key: 'hip', name: 'The hip',
  layout({ plan, relief }) { plan.go(6); plan.go(24, 65); plan.go(B - plan.length); relief.to(A + 1, 0); relief.drop(.35); relief.to(B, -.2); },
  build(ctx) {
    const { c, shots, shelters, light, guide } = ctx, y0 = c.y(A + 6), F = { color: WINE.floor, sideColor: WINE.dark, depth: 3, cols: 5, band: 3 };
    // --- the floor ---
    c.ground('Hip sill', A, A + 1, { ...F, w: 12.4 }); c.ground('Hip floor', A + 1, B, { ...F, edge: s => [-L(s), R(s)], front: false }); boardTrip(c, A, 'The hip');
    // --- the ring that the stone sticks in ---
    const posts = new Body('Ring of the hip: posts', { color: BONE.root }); for (const e of [-1, 1]) lbox(posts, c, A, [e * 7.15, y0 + 3.4, 2], [2.3, 8.8, 3.6], shade(BONE.root, e * .02)); c.put(posts.emit({ solid: true }));
    const ring = new Body('Ring of the hip', { color: BONE.top }), arc = Array.from({ length: 9 }, (_, i) => { const a = Math.PI * i / 8; return [-Math.cos(a) * 7.6, y0 + 4.6 + Math.sin(a) * 7.8]; }), P = (r, y, f) => loc(c, A, r, y, f);
    for (let i = 0; i < 8; i++) shaft(ring, P(...arc[i], 1.6), P(...arc[i + 1], 1.6), 1.75 + .3 * hash('ra', i), 1.75 + .3 * hash('ra', i + 1), shade(BONE.top, (hash('rt', i) - .5) * .1), 7); for (const e of [-1, 1]) { shaft(ring, P(e * 7.7, y0 - 2, 1.6), P(e * 7.7, y0 + 4.8, 1.6), 2.4, 1.9, BONE.top, 7); shaft(ring, P(e * 8, y0 + 7, 2), P(e * 19, y0 + 13, 9), 2.2, 1, BONE.root, 6); shaft(ring, P(e * 8.4, y0 + 1, 2), P(e * 17, y0 - 3, 8), 2, .7, BONE.root, 6); } c.put(ring.emit({ solid: false }));
    // --- what carries the room: the rest of the pelvis, and two thighs that go down into the cloud ---
    const under = new Body('Under the hip', { color: BONE.flank }), low = (s, r, h, f = 0) => loc(c, s, r, y0 + h, f); for (const [s, w, d] of [[1012, 12, 9], [1021, 14.5, 10], [1031, 10, 11]]) lbox(under, c, s, [s > 1026 ? 0 : -.8, y0 - 5.4, 0], [w * .5, 5.4, d * .8], shade(BONE.flank, (hash('uh', s) - .5) * .12), { taper: 1.9 });
    for (const e of [-1, 1]) { const top = low(1013, e * 6.5, -5), knee = low(1013, e * 25, -46, -18); shaft(under, top, knee, 3.4, 2.7, BONE.root, 7); under.blob(top, [5, 4.4, 5], BONE.flank, 'th' + e, .12); } c.put(under.emit({ solid: false, castShadow: false }));
    // --- walls: high to his left, low to his right, where the lens goes round ---
    c.wall('Hip wall', A + 3.8, 1035, { u: s => -L(s), side: -1, h: s => 7.7 - 5.9 * smooth((s - 1028) / 7), thick: 1.6, color: WINE.wall, ds: 2.5 }); c.wall('Hip wall, low', A + 3.8, 1033, { u: s => R(s), side: 1, h: .8, thick: .9, color: BONE.root, ds: 3 }); c.wall('Hip ledge', 1035, B, { u: s => -L(s), side: -1, h: .8, thick: .9, color: BONE.root, ds: 3 }); c.bound(A, B, {});
    // --- the roof with its round hole ---
    const roof = new Body('Roof of the hip', { color: WINE.roof }), rim = new Body('Rim of the hole', { color: BONE.top }), hs = c.plan.at(HOLE[0]), O = loc(c, HOLE[0], HOLE[1], 0), n = 14, at = (k, r, y) => { const a = k / n * 2 * Math.PI; return [O[0] + Math.cos(a) * r, y, O[2] + Math.sin(a) * r]; };
    const out = k => { const [x, , z] = at(k, 1, 0), dx = x - O[0], dz = z - O[2], h = hs.h * Math.PI / 180, right = dx * Math.cos(h) + dz * Math.sin(h), ahead = dx * Math.sin(h) - dz * Math.cos(h); return right > .62 || ahead > .8 && right > -.3 ? [5 + .8 * hash('ro', k), 8.2] : [9.4, 6.9 + .5 * hash('rh', k)]; };
    for (let k = 0; k < n; k++) { const [r0, h0] = out(k), [r1, h1] = out((k + 1) % n), t = (hash('rp', k) - .5) * .14; roof.quad(at(k, 2.7, y0 + TOP), at(k + 1, 2.7, y0 + TOP), at(k + 1, r1, y0 + h1), at(k, r0, y0 + h0), shade(WINE.roof, t)); shaft(rim, at(k, 2.75, y0 + TOP), at(k + 1, 2.75, y0 + TOP), .42, .42, shade(BONE.top, t * .6), 5); if (k % 2 === 0 && r0 > 8 && r1 > 8 && out((k + n - 1) % n)[0] > 8) shaft(rim, at(k, 2.9, y0 + TOP - .2), at(k, r0, y0 + h0 - .3), .38, .62, BONE.root, 5); }
    c.put(roof.emit({ solid: false, doubleSided: true }), rim.emit({ solid: false }));
    for (const [s, u, r] of [[1012, 7.6, .8]]) { const b = new Body('Pillar of the hip', { color: BONE.root }); shaft(b, loc(c, s, u, y0 - 1), loc(c, s, u - .5, y0 + 7.4), r, r * .8, BONE.root, 7); c.put(b.emit({ solid: false })); }
    // --- lamps, boxes ---
    lamp(c, 'Hip lamp', 1013, -7.2, { h: 3, pool: 1.9 }); lamp(c, 'Hip lamp', 1031, -5.4, { h: 3, pool: 1.9 });
    c.put({ t: 'checkpoint', p: c.p(1030.5, -1.4), yaw: c.yaw(1030.5), nm: 'Hip checkpoint' }); // (behind the place where he comes to rest: nothing lies in his way)
    shelters.push({ entry: A, exit: 1342 }); // the house is part of this refuge: nothing rolls before the wall
    for (const [s, u, k] of [[1012.6, 5.2, 0], [1014, 5.2, 0], [1013.3, 5.2, 1], [1018.4, -7.7, 0], [1019.8, -7.8, 0]]) c.crate(s, u, { lift: k * 1.16, y: c.y(s, u) });
    // --- the sole: it comes from the south, treads over the room and is gone; one second later the ground jumps ---
    const jam = [...loc(c, A - 3.5, 0, y0 + 6).map(n2), 30, 30, 2, c.yaw(A)], sole = new Body('A sole passes over', { color: '#c9bea9' }), k = 1.25, base = [O[0] - 2.4, y0 + TOP + 1.1, O[2] + 34];
    foot(sole, (f, r, h) => [base[0] + r * k, base[1] + h * k, base[2] - f * k], k, '#c9bea9', 26); c.put(sole.emit({ solid: false, castShadow: false, doubleSided: true, cue: { by: 'boulder', zone: jam, delay: 1.25, seconds: 1.4, ease: 'linear', hidden: true, to: { move: [-1, 2, -52] }, gone: true, quake: 0, dust: 0 } }));
    c.put({ t: 'bolt', p: [n2(O[0] + 60), n2(y0 + 10), n2(O[2] + 130)], cue: { by: 'boulder', zone: jam, delay: 1.32, quake: .15, dust: 0 }, bolt: { shows: 'sole', seconds: 1.3, high: 240, thunder: .8 }, nm: 'Shows the sole' }); ctx.flashes.push({ s: 1010, delay: 2.2, shows: 'sole' }); ctx.shows.sole = 1010;
    const chips = new Body('What falls from the roof', { color: BONE.top }); for (let i = 0; i < 7; i++) { const p = at(i * 2 + .5, 2.9, y0 + TOP - .4); chips.box(p, [.4 + .3 * hash('ch', i), .35, .4], hash('ca', i) * 90, shade(BONE.top, -.1)); } c.put(chips.emit({ solid: false, cue: { by: 'boulder', zone: jam, delay: 2.45, burst: 3, quake: .8, dust: 4 } }));
    // --- light and lens ---
    const warm = { fogColor: '#2a1626', fogNear: 60, fogFar: 380, rain: .15, distant: .2, ambientSky: '#dcb0b6', ambientGround: '#8a4668', ambientIntensity: 1.35, sunIntensity: 1 }; light.push({ s: 1012, ...warm }, { s: 1036, ...warm });
    shots.push({ s: 1010, distance: 14, height: 1.4, fov: 68, lead: 0, lift: 6.4, orbit: -24 }, { s: 1018, distance: 14, height: 1.4, fov: 68, lead: 0, lift: 6.4, orbit: -30 }, { s: 1024, distance: 14, height: 1.4, fov: 68, lead: 0, lift: 6.4, orbit: -32 }, { s: 1030, distance: 15, height: 2.6, fov: 63, lead: 3, lift: 5.6, orbit: -58 }, { s: 1036, distance: 18, height: 3.8, fov: 59, lead: 6, lift: 5.6, orbit: -86 }); // (round him to his right side in one even turn; the house takes it on from 1042)
    guide([[A, 0], [1016, -.8], [1026, -2.6], [1036, 0], [B, 0]], { fruit: false });
  },
};

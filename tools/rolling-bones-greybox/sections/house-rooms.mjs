// The house itself: floors, walls, roofs, things to stand on, lamps. What the bowler does to it is in house-search.mjs.
import { C, BACK, FRONT, Body, PAL, shade, hash, range, lerp, mix } from './house-parts.mjs';
export const GONE = { hall: [47, 50.4], hall2: [56.5, 59.9] }, BOARDS = { a: 133.12, w: 3.11, n: 8, gap: 4 }, ROOM = { x: 185, y: 20.5, amp: 4, speed: 1.15 }, RIDGE = [[208, 217.5], [220.9, 229], [229, 232.5], [235.9, 241.5], [241.5, 249]], EYE = { x: 168, y: 12.4, r: 6 }; // (the round window; what looks in stands a little to the left, between the wall and the ladder)
/** Height of the ridge of the roof he runs along. */
export const ridgeAt = (H, x) => lerp(H.attic, H.ridge, (x - 208) / 41);

export function rooms(ctx, K, H) {
  const { c } = ctx, { at, bx, bar, roof, lantern, wedge, deck, wall, mass, red, arc, box, check } = K, low = new Body('House: stonework', { color: C.stone }), back = new Body('House: back wall', { color: C.wall }), bone = new Body('House: posts and beams', { color: C.post }), top = new Body('House: roofs', { color: C.roofIn });
  const post = (x, y0, y1, u = BACK - .2, w = .7) => bx(bone, x - w / 2, x + w / 2, y0, y1, u - .35, u + .35, shade(C.post, (hash('po', x) - .5) * .14)), tie = (x0, x1, y, u = BACK - .2, h = .6) => bx(bone, x0, x1, y, y + h, u - .3, u + .3, shade(C.post, -.1));

  // ---- the west gable and the path to its door ----
  deck(0, 14, 0, { u0: -4.9, u1: 4.9, nm: 'Path to the door', color: '#8f86a6' }); mass(low, 0, 14, -1, -16, { u1: 4.5 });
  { const g = new Body('West gable', { color: C.wall }), W = (u0, u1, y0, y1, d = 0) => bx(g, 11.2 - d, 12.6, y0, y1, u0, u1, shade(C.wall, (hash('wg', u0, y0) - .5) * .18)); // a crooked face with a door for a mouth and one warm window
    for (let r = 0; r < 7; r++) { const y0 = r * 3 - 1, y1 = y0 + 2.95, half = Math.min(9.5, 13.4 - Math.max(0, r - 2) * 2.7) + .7 * hash('wh', r), n = Math.max(2, Math.round(half * 2 / 3.4)); for (let k = 0; k < n; k++) { const u0 = -half + k * 2 * half / n, u1 = u0 + 2 * half / n - .05, m = (u0 + u1) / 2; if (y0 < 5 && Math.abs(m) < 3) continue; if (r === 3 && Math.abs(m) < 1.7) continue; W(u0, u1, y0, y1, .3 * hash('wd', r, k)); } }
    c.put(g.emit({ solid: true })); const f = new Body('West gable: door frame', { color: C.post }); for (const e of [-1, 1]) bx(f, 10.7, 12.9, -.2, 5.2, e < 0 ? -3.5 : 2.5, e < 0 ? -2.5 : 3.5, C.post, { roll: 0 }); bx(f, 10.6, 13, 5, 6.1, -4.1, 4.1, shade(C.post, .06)); for (const e of [-1, 1]) f.box(at(11.9, e * 5.6, 14.6), [1.8, .9, 13], 0, shade(C.post, -.08), { tilt: e * 47 }); c.put(f.emit({ solid: true }));
    const w = new Body('Warm window', { color: PAL.lamp }); bx(w, 11.6, 12, 8.4, 10.6, -1.5, 1.5, PAL.lamp); c.put(w.emit({ emissive: '#e08a35', castShadow: false })); const cr = new Body('Window cross', { color: C.wallDark }); bx(cr, 11.3, 11.6, 8.3, 10.7, -.12, .12, C.wallDark); bx(cr, 11.3, 11.6, 9.4, 9.6, -1.6, 1.6, C.wallDark); c.put(cr.emit({})); }

  // The door comes down behind him.
  { const d = new Body('The door comes down', { color: C.beam }); for (let k = 0; k < 6; k++) bx(d, 12.7, 13.1, -.1, 5.3, -2.7 + k * .9, -1.84 + k * .9, shade(C.beam, (hash('dr', k) - .5) * .2)); for (const y of [1.1, 3.9]) bx(d, 13.05, 13.25, y, y + .5, -2.7, 2.65, C.post); c.put(d.emit({ solid: true, cue: { by: 'runner', zone: K.go(20), delay: .05, seconds: .3, ease: 'linear', quake: .5, dust: 2.5, from: { move: [0, 5.5, 0] } } })); } // (set off well inside, and solid as soon as it is down: it shuts nobody out)

  // ---- the hall and the hall under the lid ----
  deck(14, GONE.hall[0], 0); deck(GONE.hall[1], GONE.hall2[0], 0); deck(GONE.hall2[1], 102, 0); mass(low, 14, 102, -2.9, -16);
  for (const [a, b] of [GONE.hall, GONE.hall2]) { deck(a - .2, b + .2, -1.5, { h: 1.1, color: shade(C.floor, -.35), nm: 'Under the hall' }); { const s = new Body('Boards that hang into the hole', { color: C.floor }); wedge(s, [[a - .15, -1.6], [b + .12, -1.6], [b + .12, -.02], [a - .15, -1.2]], BACK + .1, FRONT - .1, shade(C.floor, -.28)); c.put(s.emit({ solid: true })); } // (whoever misses it walks or rolls out again: it costs him a moment)
    red(a - 1.4, a - .4, 0); arc(a - .9, b + .9, 0, 0, 1.4); }
  const W = [[20.4, 23.6, .9, 8.2], [26.4, 29.6, .9, 8.2], [32.4, 35.6, .9, 8.2], [38.4, 41.6, .9, 8.2]]; wall(back, 12.6, 44, -.4, 10.4, { holes: W }); wall(back, 44, 102, -.4, 9.4, { seed: 'lid', holes: [[64.5, 67.5, 3, 7], [71, 74, 3, 7]] });
  for (const [a, b, y0, y1] of W) { tie(a - .3, b + .3, y0 - .5, -5.1, .5); tie(a - .3, b + .3, y1, -5.1, .5); }
  for (const x of [18.4, 25, 31, 37, 43.4]) { post(x, 0, 10.2); bar(bone, x - .3, x + .3, [[-7, 10], [-7, 10.6], [.6, 15.3], [.6, 14.7]], shade(C.post, -.06)); bar(bone, x - .22, x + .22, [[-5, 10], [-5, 10.5], [.3, 10.5], [.3, 10]], shade(C.post, -.14)); } roof(top, 12.6, 44, 10.4, { rise: 5.2, sag: 1.6, seed: 'r1' });
  { const ch = new Body('Chimney', { color: C.stone }); for (let r = 0; r < 4; r++) bx(ch, 22.2 - .1 * r, 25.4 - .1 * r, 11 + r * 2.7, 13.6 + r * 2.7, -5.8, -3.2, shade(C.stone, (hash('ch', r) - .5) * .2)); bx(ch, 21.7, 25.6, 21.8, 22.6, -6.2, -2.8, shade(C.stone, .1)); c.put(ch.emit({})); }
  for (const x of [52.5, 62, 76, 88.5, 100.6]) post(x, 0, 9.2);
  // ---- the room of the stair keeps its own body: he takes it away with the rest (house-search.mjs) ----
  // ---- shelf, boards, cellar: a fall through the boards costs him the way through the cellar, and three steps lead out at its far end ----
  deck(124.8, BOARDS.a, H.shelf, { h: 9.2, nm: 'Shelf', color: C.floor }); deck(158, 164, H.shelf, { nm: 'Landing' });
  deck(BOARDS.a - .2, 164, 1.7, { h: 1.2, color: shade(C.floor, -.45), nm: 'Cellar' }); for (const [a, b, y] of [[149.4, 152.4, 3.3], [152.4, 155.4, 4.9]]) deck(a, b, y, { h: y - 1.7, color: shade(C.floor, -.25), nm: 'Step out of the cellar' }); deck(158, 164, H.shelf - 1, { h: H.shelf - 2.7, color: C.wallDark, nm: 'Under the landing' }); deck(155.4, 158, H.shelf - .02, { h: H.shelf - 1.72, color: shade(C.floor, -.2), nm: 'Step out of the cellar' });
  mass(low, 102, 130, -2, -16); mass(low, 130, 176, .5, -16);
  wall(back, 124.8, BOARDS.a - 1, H.shelf - .4, 16.4, { seed: 'sh' }); wall(back, BOARDS.a - 1, 158, H.shelf + 5, 16.4, { seed: 'bo' }); wall(back, 124.8, 177.6, .5, H.shelf - 1.2, { seed: 'ce', color: C.wallDark }); wall(back, 12.6, 102, -3, -.4, { seed: 'uh', color: C.wallDark });
  for (const x of [125.3, 132.6, 141, 149.4, 157.6]) { post(x, H.shelf + (x > 133 ? 5 : 0), 16.2); bar(bone, x - .3, x + .3, [[-7, 16], [-7, 16.6], [.6, 21.3], [.6, 20.7]], shade(C.post, -.06)); } tie(BOARDS.a - .9, 158, H.shelf + 4.5); roof(top, 124.8, 158, 16.4, { rise: 5.2, sag: 1.3, seed: 'r2', lean: 1.2 });
  lantern(130.6, 10.2, { chain: 7 }); lantern(154.2, 6.2, { u: -3.2, chain: 2, w: .5 });

  // ---- the chapel: a round window, two pillars before it ----
  deck(164, 170, H.shelf, { nm: 'Floor of the shaft' }); deck(170, 172, H.nave, { h: H.nave + 6, u0: -5.15, u1: 1.7, color: C.wallDark, nm: 'Right pillar' }); deck(164, 166, 29, { h: 29 - H.shelf - 4.2, u0: -2.6, u1: 1.7, color: C.wallDark, nm: 'Left pillar' }); /* (its foot hangs high enough that who jumps too early gets under it, and low enough to kick from) */ deck(172, 176, H.nave, { nm: 'End of the nave' });
  { const f = new Body('Round window', { color: C.wall }), n = 20, { x, y, r } = EYE, X0 = 158, X1 = 177.6, Y0 = H.shelf - .4, Y1 = 27, P = (a, k, u) => at(x + Math.cos(a) * k, u, y + Math.sin(a) * k), rim = a => { const s = Math.sin(a), q = Math.cos(a), t = Math.min(q > 1e-6 ? (X1 - x) / q : q < -1e-6 ? (X0 - x) / q : 1e9, s > 1e-6 ? (Y1 - y) / s : s < -1e-6 ? (Y0 - y) / s : 1e9); return t; };
    const A = [...range(0, 2 * Math.PI, 2 * Math.PI / n).slice(0, -1), ...[[X1, Y1], [X0, Y1], [X0, Y0], [X1, Y0]].map(([p, q]) => (Math.atan2(q - y, p - x) + 2 * Math.PI) % (2 * Math.PI))].sort((p, q) => p - q);
    A.forEach((a, i) => { const z = i + 1 < A.length ? A[i + 1] : A[0] + 2 * Math.PI, m = shade(C.wall, (hash('rw', i) - .5) * .16); f.quad(P(a, r, -5.2), P(a, Math.max(r, rim(a)), -5.2), P(z, Math.max(r, rim(z)), -5.2), P(z, r, -5.2), m); f.quad(P(z, r, -5.2), P(z, r, -6.4), P(a, r, -6.4), P(a, r, -5.2), shade(C.wall, -.3)); });
    c.put(f.emit({ doubleSided: true })); const g = new Body('Round window: ring', { color: C.post }); for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, z = (i + 1) / n * 2 * Math.PI, q = [[r - .1, -5.15], [r + .75, -5.15], [r + .75, -4.75], [r - .1, -4.75]].map(([k, u]) => [P(a, k, u), P(z, k, u)]), m = shade(C.post, (i % 2) * -.12); g.quad(q[3][0], q[2][0], q[2][1], q[3][1], m); g.quad(q[2][0], q[1][0], q[1][1], q[2][1], m); g.quad(q[0][0], q[3][0], q[3][1], q[0][1], shade(m, -.2)); } c.put(g.emit({ doubleSided: true }));
    // Its gable runs up to a crooked spire: the highest thing on the house.
    const s = new Body('Chapel gable', { color: C.roof }); wedge(s, [[157.2, 27], [178.2, 27], [168.6, 39.5]], -6.6, -5.2, C.wall); wedge(s, [[156.2, 26.2], [157.6, 26], [169.2, 40.6], [168.4, 41.2]], -7.4, -3.6, shade(C.roof, .08)); wedge(s, [[177.8, 26], [179.2, 26.2], [168.9, 41.2], [168.1, 40.6]], -7.4, -3.6, shade(C.roof, -.04)); s.drum(at(168.6, -5.5, 40), 1.5, .1, 10, 6, shade(C.roof, .1), { dx: .8 }); c.put(s.emit({})); }
  lantern(161, 9.2, { chain: 9 }); lantern(174.6, 21, { chain: 8, w: .5 });
  // For whoever does not kick from wall to wall. (Seen from the side a ladder is left sideways: its top stands beside the right pillar.)
  c.put({ t: 'ladder', p: at(168.95, -2.5, H.nave), len: H.nave - H.shelf - .1, yaw: 0, nm: 'Ladder in the shaft' });

  // ---- the torn edge, the attic, the roof he runs along ----
  { const t = new Body('Torn edges', { color: C.floor }); for (let k = 0; k < 9; k++) { const u = lerp(BACK, FRONT - .6, k / 8), l = 1.4 * hash('te', k); bx(t, 176, 176 + l, H.nave - .55, H.nave - .1, u, u + .5, shade(C.floor, -.1 - .2 * hash('tf', k))); bx(t, 194 - 1.4 * hash('tg', k), 194, H.attic - .55, H.attic - .1, u, u + .5, shade(C.floor, -.1 - .2 * hash('th', k))); } c.put(t.emit({})); }
  deck(194, 208, H.attic, { nm: 'Attic' }); mass(low, 194, 249, 6, -16); wall(back, 194, 208, 6, H.attic + 1.6, { seed: 'at' }); for (const x of [194.6, 201, 207.4]) post(x, H.attic, H.attic + 3.2 + hash('ap', x) * 1.6); bx(bone, 193.6, 208.4, H.attic + 2.2, H.attic + 2.7, -5.1, -4.6, shade(C.post, -.1)); lantern(206, H.attic + 2.3, { chain: .5, u: -3.4 });
  { const f = new Body('Rooms under the roof', { color: C.wallDark }); wall(f, 194, 249, 6, 15.6, { u0: -.6, u1: 1.4, seed: 'fr', color: mix(C.wallDark, C.stone, .4), holes: [[198, 201, 9, 13.4], [214, 217, 8, 12.4], [225, 228, 8, 12.4], [238, 241, 8, 12.4]] }); wall(f, 194, 208, 15.6, H.attic - 1, { u0: -.6, u1: 1.4, seed: 'fs' }); c.put(f.emit({})); const w = new Body('Lit window', { color: PAL.lamp }); bx(w, 225.1, 227.9, 8.1, 12.3, .2, .4, PAL.lamp); c.put(w.emit({ emissive: '#a8581c', castShadow: false })); const k = new Body('Dark windows', { color: C.deep }); for (const [a, b, y0, y1] of [[198, 201, 9, 13.4], [214, 217, 8, 12.4], [238, 241, 8, 12.4]]) bx(k, a, b, y0, y1, .1, .3, C.deep); for (const q of [225.1, 226.35]) bx(k, q + (q > 226 ? 0 : -.05), q + .15, 8.1, 12.3, .4, .55, C.wallDark); c.put(k.emit({})); }

  // ---- the yard behind the house, and what kills below ----
  deck(268, 300, H.yard, { h: 2, u0: -8, u1: 2.6, color: '#2a2740', nm: 'Yard' }); mass(low, 249, 300, H.yard - 2, -26, { u0: -7.5, u1: 2.3 }); deck(249, 268, H.yard, { h: 2, u0: -8, u1: 2.6, color: '#2a2740', nm: 'Yard' });
  c.put({ t: 'wall', p: at(248.4, -2, 1.5), s: [.6, 19, 9], invisible: true, containment: true, nm: 'End of the yard' }); // (the stonework in front of it is not solid)
  for (const [a, b, y] of [[102.2, 124.6, -9], [176, 208.6, 3], [208.5, 249, 10]]) c.put({ t: 'pit', p: at((a + b) / 2, -1, y), s: [b - a, 1, 7], invisible: true, nm: 'Nothing below' });
  check(16, 0); check(62, 0); check(92.4, 0); /* before what sets off the stair: whoever falls back into the hole it leaves gets it again */ check(130.6, H.shelf); check(161, H.shelf); check(174, H.nave); check(206, H.attic); check(254.6, 16);
  for (const b of [low, back, bone, top]) c.put(b.emit(b === top ? { doubleSided: true } : {}));
}

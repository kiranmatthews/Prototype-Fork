// 11. Chase E: his head (2280 to 2804). Verb: all of them. He has no stones left, so he bowls his own head. Five short movements ask what the four
// chases taught, each doubled: the gullet (read), the terraces (leap), the sea wall (keep the beat), the drain (carve), the chapel and the pier (choose, and fly).
// The skull is wider than the road. Every 72 metres it has turned once and looks at him again, and behind it nothing is left standing.
import { PAL, hop, ledge, gapMarks, chevrons, loc, lbox, lamp, n2, clamp } from '../bones.mjs';
import { rubble, crates } from '../parts.mjs';
import { mark, strike, cast, SKULL } from '../storm.mjs';
import { Body, smooth, lerp, shade, hash } from '../kit.mjs';
import { P, Q } from '../poses.mjs';
import { eye } from './eye.mjs';
import { gullet, wing, hill, arch, landing, bay, sea, whiteSea, wreck, drain, chapel, teeth, pier, skullAt, riderAt, way, SEA } from './head-parts.mjs';

/** Where it comes down: the middle of the round floor, where he stood a moment ago. */
export const LAND = 2240;
/** Where he stands when it lands. (The hand it leaves is the one of the last picture of the round floor: `eye.hand`.) */
const HE = { back: 128, side: 54, y: 82, faces: 172 };
const RING1 = 2360, TOMB = 2394.5, T = [2410, 2442, 2476], RING2 = 2424.5, RING3 = 2458, RING3B = 2492, GAP1 = [2515, 2522], GAP2 = [2550, 2559], PIPE = [2584, 2652], RING4 = 2604, RING5 = 2638, RIB = 2624, STEP = 2660,
  CHAPEL = [2679, 2712], BEAM = 2696, RING6 = 2706, RING7 = 2733, RING8 = 2753, KICK = [2766, 2772], LEAP = 2786, JUMP = 2727;
const mid = (a, b, s, k = 12) => smooth((s - a) / k) * (1 - smooth((s - b + k) / k));
const edge = s => { let a = -9, b = 9; if (s > T[0] - .01) { const k = smooth((s - 2461) / 15), q = smooth((s - 2490) / 22); a = -10 + 1.6 * k + 1.2 * q; b = -a; } // (it narrows where he rides, never where he lands)
  if (s > GAP2[1]) { const k = smooth((s - GAP2[1]) / 16); a = lerp(-7.2, -11.9, k); b = lerp(7.2, 11.9, k); } if (s > PIPE[1]) { const k = smooth((s - STEP) / 18), f = smooth((s - CHAPEL[1] + 2) / 12); a = lerp(lerp(-11.9, -11, k), -7, f); b = lerp(lerp(11.9, 14, k), 7, f); } // (whoever flies off the coping of the drain still has road under him)
  if (s > 2750) { const k = smooth((s - 2750) / 12); a = lerp(-7, -5, k); b = lerp(7, 5, k); } return [a, b]; };
export const head = {
  key: 'head', name: 'His head',
  layout({ plan, relief }) {
    plan.go(2306 - plan.length); plan.go(68, -25); plan.go(2420 - plan.length); plan.go(56, 25); plan.go(2804 - plan.length);
    relief.to(T[0], -15.6); relief.drop(4); relief.to(T[1], -2.4); relief.drop(4.5); relief.to(T[2], -2.4); relief.drop(5); relief.to(GAP1[0], -3.6); relief.to(GAP1[1], 0); relief.drop(.5); relief.to(GAP2[0], -2.2); relief.to(GAP2[1], 0); relief.drop(1); relief.to(STEP, -8.2); relief.drop(3); relief.to(KICK[0], -9.8); relief.to(KICK[1], 1.2); relief.to(LEAP, 0); relief.drop(7.2);
  },
  build(ctx) {
    const { c, shots, light, releases, paceKeys, guide } = ctx, SALT = '#dfe7ea', at = s => c.plan.world(s);
    // ---- the ground ----
    c.ground('Royal road', 2280, T[0], { edge, color: SALT, depth: 9, front: false, rims: [0, 0], cols: 3 });
    for (const [a, b] of [[T[0], T[1]], [T[1], T[2]]]) c.ground('Terrace', a, b, { edge, color: SALT, sideColor: '#4a5a6e', depth: () => SEA - 3, rims: [0, 0], cols: 3 });
    const wall = [T[2], 2486, 2496, 2506, GAP1[0]], wall2 = [GAP1[1], 2531, 2540.5, GAP2[0]], wall3 = [GAP2[1], 2567.5, PIPE[0] - 8, PIPE[0]];
    for (const W of [wall, wall2, wall3]) for (let i = 0; i < W.length - 1; i++) bay(c, 'Sea wall', W[i], W[i + 1], { edge, color: SALT, front: i === 0, kerbs: W[i + 1] > 2570 ? [0, 0] : W[i] < 2495 ? [wing(T[2], 5, .75), wing(T[2], 5, .45)] : [.75, .45], lean: i % 2 ? -46 : -34 });
    drain(ctx, ...PIPE, { color: SALT, s0: 2586, boxes: { aside: 2, boxes: [38.4, 41.4, 44.4], stay: 62 } });
    const mole = new Body('Mole of the drain', { color: '#1c2836' }); mole.prism([[2574, -19], [2574, 19], [2664, 19], [2664, -19]].map(([s, u]) => c.plan.world(s, u)), SEA - 3, c.y(PIPE[1]) - 5.4, '#1c2836', { top: .93 }); c.put(mole.emit({ solid: false }));
    c.ground('End of the drain', PIPE[1], STEP, { edge, color: SALT, sideColor: '#26323f', depth: () => SEA - 3, rims: [0, 0], front: false }); // (level with the drain, so that whoever is still high on its wall rolls down before the step)
    c.ground('Chapel island', STEP, CHAPEL[1], { edge, color: SALT, sideColor: '#26323f', depth: () => SEA - 3, rims: [0, 0], ds: 3 });
    pier(c, [CHAPEL[1], 2731, 2749, KICK[0]], { edge, color: '#e8eef0', go: 2776 });
    const last = { by: 'runner', zone: riderAt(c, 2776), delay: .04, seconds: 1.4, ease: 'fall', to: { turn: 22, axis: way(c, 2769, 1, 0, 0), pivot: loc(c, KICK[0], 0, c.y(KICK[0]) - 3).map(n2), move: [0, -24, 0] }, gone: true, quake: .5, dust: 2 };
    c.ground('Kicker', ...KICK, { edge: () => [-5, 5], color: PAL.line, sideColor: '#3c4654', depth: 2.6, front: false, rims: [0, 0], extra: { cue: last } });
    c.bound(2280, KICK[1], {}); // (in one piece, over the ledges and the two gaps: where two pieces meet he could run against an end)
    // ---- I. the gullet: high walls, and only rings and eyes give light ----
    const half = s => edge(s), high = (s, e) => 6.4 + 1.6 * Math.sin(s * .11 + e) * smooth((s - 2284) / 16) - 2.6 * (1 - smooth((s - 2282) / 14));
    gullet(c, 'Gullet', 2284, T[0], { half, top: high, bay: 10.5 });
    hill(c, 'Hill of the gullet', 2285, 2413, { high: (s, e) => 9 + (e > 0 ? 16 : 13) * mid(2285, 2413, s, 44) });
    for (const s of [2331, 2362, 2393]) arch(c, 'Arch over the gullet', s);
    landing(c, LAND);
    mark(ctx, RING1, -4.2, 5); rubble(c, 'The tomb', TOMB, 4.75, [8.5, 2.3, 4.6], { color: '#3a4560', burst: 22 }); Object.assign(c.hz.at(-1), { m: [2372, 2378, 2384], mu: 1.2 }); chevrons(c, 'Left of the tomb', [2372, 2378, 2384], 1.2, { side: -1 }); // (behind the ring: a yellow arrow never points into one)
    { const lid = new Body('The tomb: lid', { color: '#cfd8e2' }), y = c.y(TOMB); lbox(lid, c, TOMB, [4.75, y + 2.45, 0], [8.7, .34, 4.9], '#cfd8e2'); lbox(lid, c, TOMB, [4.75, y + 2.8, .5], [6.4, .4, 1.5], '#dfe7ea'); lbox(lid, c, TOMB, [7.1, y + 3.1, .5], [1.5, .5, 1.5], '#dfe7ea'); c.put(lid.emit({ solid: false, cue: { by: 'boulder', burst: 24, quake: 0, dust: 0 } })); }
    // ---- II. the terraces: the landing is taken ----
    gullet(c, 'Terrace', T[0] + .04, T[1] - .04, { half, top: () => 4.6, bay: 10.6, plinth: 1.6, drop: 4 }); gullet(c, 'Terrace', T[1] + .04, T[2] - .04, { half, top: (s, e) => e < 0 ? 4.2 - 2.6 * smooth((s - 2446) / 24) : 3.6, bay: 11.3, plinth: 1.2, drop: 4.5 });
    for (const s of T) { ledge(c, s, -10, 10); const b = new Body('Edge stones', { color: '#aab6bf' }); for (let k = 0; k < 7; k++) lbox(b, c, s, [(k - 3) * 2.8, c.y(s, 0, true) - .75, .28], [2.7, 1.3, .5], shade('#aab6bf', (hash('edge', s, k) - .5) * .2)); c.put(b.emit({ solid: false, cue: { by: 'boulder', burst: 15, quake: .4, dust: 2 } })); }
    const fallen = (s, u, w, d, h, via) => { rubble(c, 'Fallen stones', s, u, [w, h, d], { color: '#6d7f95', burst: 20 }); Object.assign(c.hz.at(-1), { m: [s - 26, s - 17], mu: via }); };
    fallen(2363, 7.7, 2.6, 3, 1.5, 3.8); fallen(2428, 8.3, 3.4, 3.4, 1.6, 4);
    mark(ctx, RING2, -4.8, 5.1); mark(ctx, RING3, 4.8, 5.1, { shows: 'fours', seconds: 1.6 }); mark(ctx, RING3B, -4.9, 3.6, { wire: 14 }); // (left, right, left: under each ledge the landing is taken)
    crates(c, 2404, 4.4, [[0, 0], [2.2, 0]]); crates(c, 2469, 4.6, [[0, 0], [2.2, 0]]); // behind the tomb, on the very edge; behind the ring, where nobody has to go (a box costs him five metres of his lead)
    // ---- III. the sea wall ----
    const LENS = [925, -172]; sea(c, LENS, 2313); whiteSea(c, 'the sea', LENS, [50, 232]); const far = (a, r) => [LENS[0] + Math.sin(a * Math.PI / 180) * r, LENS[1] - Math.cos(a * Math.PI / 180) * r];
    { const w = new Body('Wrecks', { color: '#0a0f1c' }); wreck(w, far(41, 286), 24, 1.25); wreck(w, far(66, 178), -58, 1.25); wreck(w, far(84, 262), 72, 1.3); c.put(w.emit({ solid: false, castShadow: false, doubleSided: true, fog: false })); }
    // Paint and lanterns go down with the piece of wall they are on.
    for (const [nm, g] of [['first', GAP1[0]], ['second', GAP2[0]]]) { const from = c.out.length; gapMarks(c, `Sea wall, ${nm} gap`, g, -7, 7); lamp(c, 'Red lantern', g - .6, -7.5, { h: 2.6, r: .42, pool: 0, color: PAL.warn, post: '#141b28', out: true });
      for (const k of c.out.slice(from)) if (k.t === 'mesh' && !k.cue) k.cue = { by: 'boulder', zone: skullAt(c, g + 5), seconds: 1.3, ease: 'fall', to: { move: [0, -26, 0] }, gone: true, quake: 0, dust: 0 }; }
    strike(ctx, 2519, [far(50, 232)[0], SEA + 84, far(50, 232)[1]], { shows: 'the sea', seconds: 1.8, quake: .5, high: 300 });
    // ---- IV. the drain ----
    mark(ctx, RING4, 0, 3.8); mark(ctx, RING5, -7, 2.6, { wire: 18, y: (s, u) => c.y(s) + 4.5 - Math.sqrt(Math.max(0, 4.5 ** 2 - (Math.abs(u) - 5) ** 2)) }); ledge(c, STEP, -11.9, 11.9); hop(c, 'Rib across the drain', RIB, -4.9, 4.9, { h: .8, d: 1.1, color: '#8d99ab', n: 4 });
    // ---- V. the chapel and the pier ----
    chevrons(c, 'Left of the chapel', [2648, 2654, 2660.6, 2669], -2.4, { side: -1 }); const pace = 28.6, ballY = s => c.y(s); chapel(c, 'The chapel', ...CHAPEL, { pace, ballY, half: 2.6 }); for (const h of c.hz) if (h.n.startsWith('The chapel')) Object.assign(h, { m: [2648, 2654, 2663], mu: -2.4 });
    hop(c, 'Fallen beam', BEAM, -11, -2.6, { color: '#5a647c', n: 3 }); c.hz.at(-1).u = [-19, -2.6]; mark(ctx, RING6, 10.4, 3); crates(c, 2682, 10.4, [[0, 0], [2.6, 0], [5.2, 0], [7.8, 0]]);
    for (const e of [-1, 1]) c.wall('Island kerb', STEP + .04, CHAPEL[1] - .04, { u: s => edge(s)[(e + 1) / 2], side: e, h: 1.1, thick: 1.5, color: '#3a5060', ds: 3, chunk: 18, extra: { cue: { by: 'boulder', burst: 14, quake: 0, dust: 1 } } });
    teeth(c, [[2737, -1], [2741, 1], [2745.5, -1], [2756, 1]], 7.7, 2669, s => c.y(s)); mark(ctx, RING7, 3.7, 3.1); mark(ctx, RING8, -4.1, 2.5, { wire: 22 }); // (one after the other: whichever road he took, the pier wants him to cross it)
    // (Nothing hangs over the leap, and nothing stands before it: it is his face that belongs there, and a box costs way.)
    // ---- him, without a head ----
    { const [x, , z] = loc(c, 2246, HE.side, 0, -HE.back); cast(ctx, 'it lands', Q.Headless, [x, z, HE.y, HE.faces], { head: false }); }
    cast(ctx, 'fours', P.Fours, [1052, -424, SEA - 3, 290], { head: false });
    { const [x, z] = [at(2744)[0] - 166, at(2744)[1] - 412]; cast(ctx, 'blind', P.Blind, [x, z, SEA, 262], { head: false }); }
    c.put({ t: 'bolt', p: loc(c, LAND, -30, c.y(LAND), -34).map(n2), cue: { by: 'boulder', zone: [...loc(c, LAND, 0, c.y(LAND) + .5), 5, 1, 5].map(n2), quake: .6, dust: 0 }, bolt: { high: 240, shows: 'it lands', seconds: 1.05 }, nm: 'It lands' }); ctx.flashes.push({ s: 2314, delay: 0, shows: 'it lands' });
    strike(ctx, 2697, [at(2744)[0] - 236, SEA, at(2744)[1] - 440], { shows: 'blind', seconds: 1, quake: .15, thunder: .6, high: 300 });
    strike(ctx, 2784, loc(c, 2741, 9, SEA), { shows: 'leap', seconds: 1.15, quake: .7, high: 260 });
    // ---- the skull ----
    releases[4] = { from: LAND, at: 2286, thrown: { hand: eye.hand, seconds: 1.3 }, quake: 1, radius: SKULL, faces: LAND + 3.6, turns: 1.6, look: { color: '#d9cfb6', band: '#141019', face: 'skull', glow: '#ff7a1c' } };
    { const thud = new Body('It comes down again', { color: '#0c1220' }), q = LAND + 38; lbox(thud, c, q, [0, c.y(q) - 2, 0], [.3, .3, .3], '#0c1220'); c.put(thud.emit({ solid: false, castShadow: false, cue: { by: 'boulder', zone: skullAt(c, q), seconds: .05, ease: 'linear', to: { move: [0, -.05, 0] }, quake: .55, dust: 5 } })); }
    // It is hollow, so it jumps once. Its last leap: it takes off when he does, and comes down in the door.
    const was = ctx.trackY, v = 28.4, g = 21, END = 2791, y0 = c.y(JUMP), T1 = (END - JUMP) / v, up = (c.y(2790) - y0 + g / 2 * T1 * T1) / T1; const hopped = [LAND + 5, LAND + 38, 3]; ctx.trackY = (s, base) => { if (s > hopped[0] && s < hopped[1]) { const t = (s - hopped[0]) / (hopped[1] - hopped[0]); return base(s) + 4 * hopped[2] * t * (1 - t); } if (s >= JUMP && s < 2804) { const t = Math.min(T1, (s - JUMP) / v); return y0 + up * t - g / 2 * t * t; } return was ? was(s, base) : base(s); };
    paceKeys.push({ s: LAND, pace: 31.5 }, { s: 2292, pace: 31.5 }, { s: 2306, pace: 29 }, { s: 2322, pace: 31 }, { s: 2360, pace: 32.4 }, { s: 2440, pace: 32 }, { s: 2500, pace: 31 }, { s: 2560, pace: 31 }, { s: 2610, pace: 30.4 }, { s: 2660, pace: 29.2 }, { s: 2740, pace: 28.3 }); // 73 metres behind him at first, 67 on the first ledge, 55 on the sea wall, then 51 to the door (to its middle; its face is 11.5 nearer)
    // ---- light: deep in the gullet, storm grey over the sea; and each time the face comes round (`looks`: where the rider is then) the whole road grows a little warm ----
    const night = o => ({ ambientSky: '#7f94c8', ambientGround: '#1a2c3a', ambientIntensity: .85, sunIntensity: 1.1, fillColor: '#ff7a2a', fillIntensity: .1, fogColor: '#0d192a', fogNear: 105, fogFar: 460, sky: .9, distant: 0, rider: .5, ...o }), deep = night({ ambientSky: '#5f74ac', ambientGround: '#16202c', ambientIntensity: .62, sunIntensity: .42, fogColor: '#0b1322', fogNear: 70, fogFar: 330, sky: .55 }), sea2 = night({ ambientGround: '#101a2a', ambientIntensity: .6, sunIntensity: .5, flashColor: '#98a2ea' });
    const K = [[2300, deep], [2398, deep], [2432, night({ sunIntensity: 1, sky: .8, distant: .2 })], [2470, night({ sunIntensity: .8, sky: .8 })], [2502, sea2], [2544, sea2], [2580, night({ distant: .2 })], [2740, night({ distant: .1 })], [2790, night({ fogColor: '#0b1422', sunIntensity: 1 })]], looks = [2314, 2384, 2450, 2512, 2580, 2651, 2723];
    const between = s => { const i = clamp(K.findIndex(k => k[0] > s) - 1, 0, K.length - 2), [[p, A], [q, B]] = [K[i], K[i + 1]], t = smooth((s - p) / (q - p)); return Object.fromEntries(Object.keys({ ...A, ...B }).map(k => [k, typeof A[k] === 'number' ? n2(lerp(A[k], B[k], t)) : (t < .5 ? A : B)[k]]).filter(e => e[1] !== undefined)); };
    const keys = new Map(K); for (const s of looks) { const warm = { ...between(s), fillColor: '#ff7a1c', fillIntensity: s < T[0] ? .62 : .42, ambientGround: '#4a3226' }; for (const k of [...keys.keys()]) if (Math.abs(k - s) < 13) keys.delete(k); keys.set(s - 13, between(s - 13)).set(s - 2, warm).set(s + 5, warm).set(s + 15, between(s + 15)); }
    light.push(...[...keys].sort((x, y) => x[0] - y[0]).map(([s, o]) => ({ s, ...o })));
    // ---- the lens ----
    shots.push({ s: 2294, distance: 30, height: 5, fov: 58, lead: 0, lift: 9 }, { s: 2310, distance: 42, height: 7, fov: 43, lead: 1, lift: 6.4 }, { s: 2326, distance: 43, height: 7.6, fov: 43, lead: 1.5, lift: 5.8 }, { s: 2346, distance: 52, height: 11, fov: 53, lead: 8, lift: 2.6 }, { s: 2400, distance: 52, height: 11, fov: 53, lead: 8, lift: 2.6 }, { s: 2470, distance: 51, height: 9.6, fov: 52, lead: 6, lift: 3.4 }, { s: 2506, distance: 54, height: 8, fov: 50, orbit: -34, lead: 3, lift: 6 }, { s: 2538, distance: 54, height: 8, fov: 50, orbit: -34, lead: 3, lift: 6 }, { s: 2572, distance: 60, height: 14, fov: 45, orbit: 0, lead: 7, lift: 4 }, { s: 2604, distance: 61, height: 17, fov: 45.5, lead: 8, lift: 3.4 }, { s: 2664, distance: 61, height: 17, fov: 45.5, lead: 8, lift: 3.4 }, { s: 2704, distance: 60, height: 13, fov: 43.5, lead: 6, lift: 5.6 }, { s: 2722, distance: 58, height: 12, fov: 44.5, lead: 5, lift: 5.6 }, { s: 2742, distance: 47.5, height: 7.8, fov: 52, lead: 3, lift: 5.6 }, { s: 2756, distance: 43, height: 4.8, fov: 54, lead: 1, lift: 7 }, { s: 2772, distance: 38, height: 4.4, fov: 55, lead: 0, lift: 7.6 }, { s: 2786, distance: 34, height: 5.2, fov: 55, lead: 0, lift: 8 }, { s: 2800, distance: 27.5, height: 2.8, fov: 56, lead: 0, lift: 7.2 });
    // ---- the safe line ----
    guide([[2280, 0], [2322, 0], [2342, 3.7], [2367, 3.7], [2383, -2.4], [2401, -2.2], [2416, 3], [2432, 3.6], [2437, 2.6], [2449, -2.2], [2461, -2.2], [2478, .8], [2494, 1.6], [2512, .8], [2526, 0], [2570, 0], [2589, 7], [2611, 6.6], [2624, 2.4], [2640, 1.5], [2654, -1], [2670, -7], [2704, -6.6], [2714, -4.8], [2728, -2.6], [2735, -1.6], [2747, 1.2], [2757, 1.4], [2768, .2], [2804, 0]], { step: 9, skip: s => s > KICK[0] || Math.abs(s - GAP1[0]) < 7 || Math.abs(s - GAP2[0]) < 7 || Math.abs(s - BEAM) < 6 || Math.abs(s - RIB) < 6 });
  },
};

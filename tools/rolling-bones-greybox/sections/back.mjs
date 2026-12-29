// 4. Chase B: the backbone (560 to 1006). Verb: leap. The mountain is the back of something much bigger than he is, and it has no head.
import { PAL, loc, lbox, hop } from '../bones.mjs';
import { rubble, collars, sideRamp, chevrons } from '../parts.mjs';
import { mark, strike } from '../storm.mjs';
import { Body, smooth, lerp, range, n2 } from '../kit.mjs';
import { hump, joints, beyond, gap, brink, vertebrae, ribs, cloudSea, marrow, hand, neck, JOINT, VERT, BONE } from './back-parts.mjs';
import { overhead, oneEye, stamp, upsideDown } from './back-bowler.mjs';

const G1 = [664, 671.4], G2 = [700, 708.8], HOLE = [782, 790], BREAK = 880, T1 = 914, T2 = 943, RIB = [976, 982], G3 = [982, 992], END = 1006;
/** The line over the fins: [station, height over the joints of the spine]. The fins stand on the swellings, half a metre higher. */
const CORD = [[745.4, .02], [749, .85], [753, 2.35], [755.6, 3.2], [762, 3.2], [773, 3], [783.6, 3.2], [790, 3.2], [801, 3], [811.6, 3.2], [818, 3.1], [824, 1.3]];
const FALL = 838; // here he sets off the break: it has landed a full second before he is there
/** Two wings of bone beside the ridge, and more room where he comes across in a hurry, on the outside of the bend and on the two last treads: [begins, full width, full until, ends, side, how far out]. */
const WINGS = [[593, 600, 609, 622, 1, 10.8], [722, 736, 750, 772, 1, 8], [825, 832, 843, 862, -1, 10.6], [913, 914, 930, 942.5, 1, 8.6], [942, 943, 959, 973, -1, 8.6]];
const half = (s, e) => { let w = 6; for (const [a, b, d, f, side, far] of WINGS) if (side === e) w += (far - 6) * smooth((s - a) / (b - a)) * (1 - smooth((s - d) / (f - d))); return w; };
const edge = s => [-half(s, -1), half(s, 1)];

export const back = {
  key: 'back', name: 'The backbone',
  layout({ plan, relief }) {
    plan.go(606 - plan.length); plan.go(54, 35); plan.go(40); plan.go(52, -55); plan.go(70); plan.go(50, 45); plan.go(END - plan.length);
    relief.to(G1[0], -7.8, hump); relief.to(G1[1], 0); relief.drop(1.2); relief.to(G2[0], -2.8, hump); relief.to(G2[1], 0); relief.drop(1.5); relief.to(BREAK, -13.6, hump); relief.drop(5);
    relief.to(T1, -2, hump); relief.drop(3.2); relief.to(T2, -1.4, hump); relief.drop(3.2); relief.to(RIB[1], -1.6, hump); relief.to(G3[1], 0); relief.drop(2); relief.to(END, -.4);
  },
  build(ctx) {
    const { c, shots, light, releases, paceKeys, guide } = ctx, col = PAL.ivory;
    // --- the road ---
    const G = { cols: 7, color: col, sideColor: BONE.flank, depth: 2.2, rims: [0, 0], edge, band: VERT / 2 }, sinks = { by: 'runner', zone: beyond(c, FALL), delay: .12, seconds: .55, ease: 'fall', from: { move: [0, 5, 0] }, quake: 0, dust: 0 };
    c.ground('Backbone', 560, G1[0], { ...G, front: false }); c.ground('Backbone', G1[1], G2[0], G); c.ground('Backbone', G2[1], HOLE[0], G); c.ground('Backbone', ...HOLE, { ...G, edge: () => [-6, .7], cols: 4, front: false }); c.ground('Backbone', HOLE[1], BREAK, { ...G, front: false });
    c.ground('Backbone: what drops', BREAK, T1, { ...G, extra: { cue: { ...sinks, quake: 1, dust: 5 } } }); c.ground('Backbone', T1, T2, G); c.ground('Backbone', T2, RIB[1], G); c.ground('Backbone: last piece', G3[1], END, G);
    c.floors.push({ a: HOLE[0], b: HOLE[1], at: edge }); // (who hops over the hole has room there)
    sideRamp(c, 'Fallen rib', ...RIB, -1.5, 1.2, { w: 6.2, flank: 1 }); // (it lies on the half that the last ring sends him to)
    // --- its rim: knuckles, one swelling to each vertebra; behind a gap it begins where he has landed, and rises out of the road: nobody who comes down wide meets it ---
    const rim = (a, b, extra = {}, sides = [-1, 1]) => { for (const e of sides) c.wall('Knuckles', a, b, { u: s => e * half(s, e), side: e, h: s => .03 + (.6 + .34 * (.5 - .5 * Math.cos((s - JOINT) / VERT * 2 * Math.PI))) * (a > 565 ? smooth((s - a) / 9) : 1), thick: 1.3, color: BONE.root, ds: 2, base: s => c.y(s, 6 * e, s >= b - .01) - 1.6, extra }); };
    const L = 11; rim(560.5, G1[0]); rim(G1[1] + L, G2[0]); rim(G2[1] + L, HOLE[0], {}, [1]); rim(HOLE[1] + L, BREAK, {}, [1]); rim(G2[1] + L, BREAK, {}, [-1]); rim(BREAK + L, T1, { cue: sinks }); rim(T1 + L, T2); rim(T2 + L, RIB[1]); rim(G3[1], END - .5);
    c.bound(560, END, {}); // (in one piece, over the gaps too: whoever drifts sideways in the air still comes down on the bone)
    for (const [a, b] of [[560, G1[0]], [G1[1], G2[0]], [G2[1], BREAK], [T1, T2], [T2, RIB[1]], [G3[1], END]]) vertebrae(c, a, b, { half, torn: [784], spikes: (s, e) => !(e > 0 && s > 780 && s < 790) }); vertebrae(c, BREAK, T1, { half, cue: sinks });
    joints(c, 'Joints', range(581, 875, 14).filter(s => Math.abs(s - 667) > 5 && Math.abs(s - 703) > 5 && Math.abs(s - 785) > 5), edge); joints(c, 'Joints of what drops', [889, 903], edge, { cue: sinks }); joints(c, 'Joints', [931, 959, 973], edge);
    for (const [s, half] of [[G1[0], 6], [G2[0], 6], [BREAK, 6], [T1, 6], [T2, 6]]) marrow(c, s, { half, cue: s === T1 ? sinks : undefined });
    neck(c, 563); for (const s of [630, 658, 686, 714, 742, 770, 798, 826, 854, 896, 966]) ribs(c, s, { stump: { 658: [-1], 742: [1], 798: [1], 826: [1], 896: [-1, 1], 966: [-1, 1] }[s], none: s === 770 ? [1] : [] });
    // --- what he has to do ---
    mark(ctx, 634, -2.1, 3.6); gap(c, 'First gap', G1[0], -6, 6); gap(c, 'Second gap', G2[0], -6, 6); mark(ctx, 717, 2.4, 3.7); hop(c, 'Rib across the way', 741, -6, -.2, { h: .8, d: 1.3, color: BONE.root });
    for (const s of [756, 784, 812]) { rubble(c, 'Fin', s + 3, 0, [1.4, 2.3, 6], { color: PAL.violet }); const cap = new Body('Fin, its edge', { color: BONE.top }); lbox(cap, c, s + 3.3, [0, c.y(s + 3.3) + 2.42, 0], [.9, .16, 5], BONE.top); c.put(cap.emit({ solid: false, cue: { by: 'boulder', burst: 15, quake: 0, dust: 0 } }));
      const n = c.hz.findLast(h => h.n.startsWith('Fin')); n.m = [s - 19, s - 13]; n.mu = 1.7; for (const e of s === 756 ? [1] : [-1, 1]) chevrons(c, 'This way past the fin', [s - 19, s - 13], e * 1.7, { size: 1.7, side: e }); }
    mark(ctx, 757, -3.1, 2.8); gap(c, 'Hole beside the fin', HOLE[0], .7, 6);
    const late = { by: 'runner', zone: beyond(c, FALL), delay: .62, seconds: .05, ease: 'linear', hidden: true, from: { move: [0, -.05, 0] }, quake: 0, dust: 0 };
    brink(c, 'The break', BREAK, -6, 6, { cue: late }); brink(c, 'White edge', T1, -6, 6, { cue: sinks }); brink(c, 'White edge', T2, -6, 6); mark(ctx, 930, -2.5, 3.5, { shows: 'upside down', seconds: 2, lean: (() => { const p = loc(c, 930, -95, 0, -10), q = c.p(930, -2.6); return [n2(p[0] - q[0]), n2(p[2] - q[2])]; })() }); mark(ctx, 968, 2.3, 3.7); mark(ctx, 899, 3, 2.9, { y: (s, u) => c.y(s, u) + .22 }); // (it lies on ground that has yet to arrive: the engine cannot drape it, so it floats a hand's breadth)
    gap(c, 'Beside the rib', RIB[1], 2.8, 6);
    // The line over the fins comes up out of the road: he rides onto it with Grind held, or drops onto it from his hop over the rib.
    const cord = CORD.map(([s, h]) => { const p = c.p(s, 0); p[1] = n2(c.y(s) - (c.relief.part(s).bump(s, 0)) + h); return p; });
    c.rail('Cord over the fins', cord, { color: PAL.grind, wobble: .6 }); collars(c, 'Cord collars', cord, { every: 4 });
    // --- boxes: two wings beside the way, the line over the fins, the inside of a bend, and the arc of whoever hops off the rib ---
    const box = (s, u, y, lift = 0) => c.crate(s, u, { y: y ?? c.y(s, u), lift }); for (const s of [601.4, 604.4, 607.4]) box(s, 9); for (const s of [833.6, 837, 840.4]) box(s, -9); for (const s of [726, 729.4]) box(s, -4.8);
    const over = s => { let i = 1; while (i < CORD.length - 1 && CORD[i][0] < s) i++; const [a, h] = CORD[i - 1], [b, k] = CORD[i]; return c.y(s) - c.relief.part(s).bump(s, 0) + lerp(h, k, (s - a) / (b - a)); }; for (const s of [768, 772, 776, 796, 800]) box(s, 0, over(s) + .02);
    for (const [s, h] of [[989, 4], [991.4, 4], [993.8, 3.8]]) box(s, 1, c.y(RIB[0]) + h); // (beside the line that the lens looks along)
    // --- the stone ---
    const from = overhead(ctx, 588); strike(ctx, 588, loc(c, 588, 150, c.y(588) - 60, -190), { shows: 'overhead', seconds: 1.1, high: 260, quake: .3 });
    releases[1] = { from: 582, at: 590, thrown: { hand: from.map(n2), seconds: 1.5 }, delay: .25, quake: .9, radius: 8.2, look: { color: '#4a4660', band: '#e9dfc8', face: 'holes' } };
    paceKeys.push({ s: 577, pace: 22.6 }, { s: 614, pace: 23 }, { s: 640, pace: 25 }, { s: 664, pace: 27 }, { s: 740, pace: 28.6 }, { s: 772, pace: 28.8 }, { s: 850, pace: 29.2 }, { s: 900, pace: 29.2 }, { s: 926, pace: 28.6 }, { s: 954, pace: 27.6 }); // 51 m behind a perfect ride where it lands, 58 in the middle, 54 at the door: whoever has to find the way himself loses 10 to 40 m of that by steering
    // --- the bowler ---
    oneEye(ctx, 799); stamp(ctx, FALL, c.p(BREAK + 1, 3, -4)); upsideDown(ctx, 930);
    // --- the night around it ---
    cloudSea(ctx, 566, 1004, { keep: (x, z, n) => z < -512 && !(x > 96 && z < -868) && z > -960, glows: [[600, 44, 26], [640, -40, 30], [672, 62, 34], [708, -46, 26], [742, 52, 30], [768, -36, 24], [800, 70, 34], [834, -58, 32], [866, 40, 26], [900, -44, 30], [936, 48, 32], [972, -50, 34], [992, 60, 28]], lit: [[590, -62, 20, 6.4, 0], [612, 58, 22, 7.3, 2.2], [668, -58, 20, 6.1, 4], [700, 64, 24, 7.9, 1], [752, 62, 22, 5.9, 3], [766, -84, 24, 7.1, 5], [826, 66, 22, 6.7, .6], [862, -52, 18, 6.3, 2.7], [930, 56, 20, 7.7, 4.6], [948, -58, 20, 5.7, 1.7]] }); hand(c, 785, -1);
    const sky = { fogColor: '#2a1f48', fogNear: 110, fogFar: 420, distant: .5, ambientSky: '#8088c4', ambientGround: '#6f4fcc', ambientIntensity: 1.1 }; light.push({ s: 576, ...sky }, { s: 1000, ...sky });
    shots.push({ s: 566, distance: 18, height: 3.4, fov: 60, lead: 0, lift: 6.6 }, { s: 588, distance: 33, height: 5.2, fov: 60, lead: 1, lift: 9.4 }, { s: 612, distance: 44, height: 9, fov: 54, lead: 5, lift: 4.6 }, { s: 640, distance: 56, height: 11.4, fov: 44.6, lead: 7, lift: 3 }, { s: 785, distance: 56, height: 11.2, fov: 44.6, lead: 6, lift: 3.4 }, { s: 801, distance: 52, height: 9.6, fov: 49.6, lead: 4, lift: 5.2 }, { s: 812, distance: 52, height: 9.6, fov: 49.6, lead: 4, lift: 5.2 }, { s: 838, distance: 57, height: 15, fov: 52, lead: 13, lift: 0 }, { s: 858, distance: 57, height: 15, fov: 52, lead: 13, lift: 0 }, { s: 888, distance: 57, height: 12, fov: 46.4, lead: 7, lift: 3 }, { s: 910, distance: 51, height: 9.6, fov: 50.4, lead: 4, lift: 5.2 }, { s: 930, distance: 44, height: 7.8, fov: 58, lead: 3, lift: 7.2 }, { s: 948, distance: 46, height: 9.6, fov: 54, lead: 6, lift: 3 }, { s: 962, distance: 43, height: 6.8, fov: 53, lead: 5, lift: 3.4 }, { s: 977, distance: 32, height: 5.4, fov: 54, lead: 3, lift: 2.4 }, { s: 990, distance: 25, height: 4.8, fov: 54, lead: 1, lift: 2.8 }, { s: 1002, distance: 16, height: 3.8, fov: 56, lead: 0, lift: 2.8 });
    guide([[569, 0], [600, 0], [614, 3.6], [640, 3.6], [656, 0], [680, -.6], [696, -3.2], [720, -3.4], [737, 3.2], [780, 3.2], [806, 3], [842, 0], [864, -.4], [880, -1.8], [900, -2], [915, 2.6], [932, 2.8], [947, -2.9], [968, -3], [978, -1.8], [1006, -.4]], { step: 8, skip: s => Math.abs(s - 668) < 6 || Math.abs(s - 704) < 7 || s > 800 && s < 834 || Math.abs(s - 986) < 9 });
  },
};

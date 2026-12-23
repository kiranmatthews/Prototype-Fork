// 16 Homeward: hop, leap, fly. Three gaps on one beat, each wider and each of another shape: a brown gully, a round black hole with a rim to go round it, a chasm across the land. The golden tree always ahead and the sea coming back on the left; then one long carve through a hollow that turns him to the tree's stair.
import { rect, ngon, DRAWN } from '../kit.mjs'; import { bank, guard, treeline, tree, boulder, holdStrip, goalposts, BANKS } from '../scenery.mjs';
const ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const HOP = [48, 56], LEAP = [92, 106], FLY = [156, 176.5]; // lips and landings
/** Height of the road, metre by metre: down from the porch, down to the new moon and level round it, two short falls, then the hollow and the short climb to the foot of the tree. */
const H = s => s < 52 ? 24.4 - 3 * ease((s - 6) / 18) : s < 99 ? 20.2 - 2.9 * ease((s - 60) / 18) : s < 166 ? 17.3 - ease((s - 109) / 9) - ease((s - 127) / 13) : s < 224 ? 12.3 - 5.7 * ease((s - 199) / 25) : 6.6 + 1.4 * ease((s - 225) / 22);
/** Half width of the road: 9.6 round the new moon, 4.6 at the ramp of the flight, 7 where it lands, 6 at both ends. */
const W = s => s < 68 ? 6 : s < 84 ? mix(6, 5.2, ease((s - 68) / 16)) : s < 99 ? mix(5.2, 9.6, ease((s - 84) / 12)) : s < 131.5 ? mix(9.6, 6, ease((s - 102) / 15)) : s < 166 ? mix(6, 4.6, ease((s - 131.5) / 15.5)) : mix(7, 6, ease((s - 184) / 15));
/** Stations where height or width bends. Road, banks and forest are all laid from these, so their edges fit without a crack. */
const ST = [0, 6, 10.5, 15, 19.5, 24, 36, 48, 56, 60, 64, 68, 72, 76, 80, 84, 86.5, 89, 91.5, 94, 96, 99, 102, 104.5, 107, 109, 111, 113, 115, 117, 119, 123, 127, 131.5, 135.5, 140, 147, 156, 176.5, 184, 189, 194, 199, 202.5, 206, 209.5, 213, 216.5, 220, 223.5, 227, 231, 235, 239, 243, 247, 251.6];
const stops = (s0, s1) => [s0, ...ST.filter(s => s > s0 + .4 && s < s1 - .4), s1], place = (S, s) => { const F = S.sub(s).F; return { x: F.x, z: F.z, tx: F.sin, tz: -F.cos, h: H(s), s }; };
/** The centre line from s0 to s1 at the stations; its s counts on from the section's start. */
const line = (S, s0, s1) => stops(s0, s1).map(s => place(S, s)), knots = (s0, s1, gap) => Array.from({ length: Math.round((s1 - s0) / gap) + 1 }, (_, i, n = Math.round((s1 - s0) / gap)) => [s0 + (s1 - s0) * i / n, 0, H(s0 + (s1 - s0) * i / n)]);
const road = (S, nm, s0, s1, o = {}) => S.road(nm, line(S, s0, s1), { half: s => [W(s), W(s)], ...o });
/** A level stretch of the road, straight; its front turns black where it drops into a deadly gap. */
const MOON = ngon((LEAP[0] + LEAP[1]) / 2, 0, (LEAP[1] - LEAP[0]) / 2, 28), TIP = 21; // the new moon, straight across from lip to landing; how far out on the seaward side the last chasm closes
const level = (S, nm, s0, s1, o = {}) => { const row = k => stops(s0, s1).map(s => [s, k * W(s)]); return S.floor(nm, [...row(-1), ...row(1).reverse()], { h: H(s0), pal: 'path', ...o }); };

/** A trench across the whole land from lip s0 to lip s1: black and deadly, or brown and harmless. Its near rim lies low so that the trench shows from far off; its far rim stands high. */
function trench(S, nm, s0, s1, { kind = 'dark', depth = 7, wide = 30, near = .5, far = 2.2, shut = false } = {}) {
  const h0 = H(s0), h1 = H(s1), L = s1 - s0, T = S.sub(s0, h0), low = h1 - depth - .5, o = { bottom: low, pal: 'bank', void: kind === 'dark', edgeGrinding: false }; T.pit(nm, rect(-1.8, L + 1.8, shut ? -TIP : -wide, wide), { rim: h1, depth, kind });
  for (const [e, k, w, h] of [[0, -1, W(s0), h0 + near], [L, 1, W(s1), h1 + far]]) for (const q of shut ? [1] : [-1, 1]) T.floor(`${nm} rim`, [...[0, 1.2, 0, 1.1].map((t, i) => [e + k * t, q * (w + (wide - w) * i / 3)]), [e + k * 5, q * wide], [e + k * 5, q * w]], { h, ...o, ...DRAWN });
  if (shut) { // toward the sea the land falls away: there its two lips meet in a point and the hillside goes on behind it
    const fall = f => h0 + .4 + (h1 - h0) * (f + 5) / (L + 10), top = (w, h) => (f, r) => mix(h, fall(f), ease((-r - w) / (TIP - w)));
    for (const [e, k, w, h] of [[0, -1, W(s0), h0 + near], [L, 1, W(s1), h1 + far]]) T.floor(`${nm} rim`, [[e, -w], [e - k * .8, -9], [e - k * .5, -12], [e - k * 3.2, -15], [e - k * 5.4, -18.4], [L / 2, -TIP], [L / 2, -TIP - .6], [e + k * 5, -TIP - .6], [e + k * 5, -w]], { h: top(w, h), ...o, ...DRAWN });
    bank(S.k, S.nm('left bank'), [s0 - 5, s0, (s0 + s1) / 2, s1, s1 + 5].map(s => place(S, s)), -1, s => [[TIP, fall(s - s0) - H(s)], [TIP + 20, 2.6 - H(s)]], [BANKS[4]]);
  }
  for (const [a, b] of shut ? [[wide, 44]] : [[-wide - 6, -wide], [wide, 44]]) T.floor(`${nm} end`, rect(-5, L + 5, a, b), { h: a < 0 ? h1 + far : Math.max(h0, h1) + 2.6, ...o, void: false, ...DRAWN }); // on the right as far as the banks reach: no gap in the land behind it; on the left no higher than the far rim, so that it does not hide the sea
}
/** A framing inside a box (length, height, width) laid round the frame F and looking along it (S.view gives no turn on headings like these). Presentation only: the stick keeps the lane's directions. */
export const vista = (S, nm, F, [long, up, wide], { dist = 15, pitch = 16, fov = 49, feather = 10, target = 1.3 } = {}) => {
  const T = F.p(0, 0, F.h), a = pitch * Math.PI / 180, c = Math.cos(a) * dist, P = [T[0] - F.sin * c, T[1] + Math.sin(a) * dist, T[2] + F.cos * c].map(v => Math.round(v * 1e3) / 1e3);
  S.add({ t: 'camnode', p: T, s: [wide, up, long], yaw: -F.heading, radius: feather, cameraView: true, cameraPresentationOnly: true, cameraPosition: P, cameraTarget: T, cameraFollowDistance: dist, cameraKeepDistance: true, cameraFollowTargetHeight: target, cameraFov: fov, nm: S.nm(nm) });
};

export default S => {
  // The porch, and the road falling away from it.
  S.floor('Porch', rect(0, 6, -6, 6), { h: H(0), pal: 'deck' }); road(S, 'Drop-in', 6, 24); level(S, 'Drop-in level', 24, HOP[0]); holdStrip(S, 25, 6, H(25));
  // Hop: 8 m, a flat lip, brown earth below that rises to the far lip: whoever does not jump, or too short, rolls out by himself and only loses speed.
  trench(S, 'Gully', ...HOP, { kind: 'mud', depth: 2, wide: 15, near: .5, far: 1.4 }); S.floor('Way out of the gully', rect(49.6, 56.02, -6.2, 6.2), { h: s => H(56) - 2 * Math.min(1, Math.max(0, (56 - s) / 6.4)), bottom: H(56) - 3, pal: ['#8a694a', '#6e5238', '#3b2d21'], edgeGrinding: false }); S.box('Gully lip', 57, 0, H(56), [2, 3, 12], 'path');
  for (const [s, r, R] of [[50.3, -8.4, 1.9], [54, -8, 1.5], [51, 8.3, 1.8], [54.4, 8.5, 1.6]]) boulder(S, 'gully rock', s, r, H(56) - 2.2, R);
  // Leap: the new moon, a round black hole in the middle of the road. The ramp leads straight over its 14 m; a rim leads round it on both sides, for him who comes slowly or on foot, with crates on one side and fruit on the other.
  road(S, 'Second run', 58, 84); S.ground('Rim of the new moon', S.strip(line(S, 84, 109), s => [W(s), W(s)], 84, 109), [{ at: MOON, nm: 'New moon', depth: 7 }], { h: H(99), pal: 'path', depth: 7.4, edgeGrinding: false }); S.kicker('Ramp of the leap', LEAP[0] - 5, 0, { len: 5, rise: 1.25, w: 6.4, base: H(90) });
  S.file((s, r) => [s, r, H(s)], 99, -8.3, 3); S.fruit([95, 99, 103].map(s => [s, 8.3, H(s)]), 'round the new moon');
  // Landing, checkpoint, and hold again.
  road(S, 'Third run', 109, 140); level(S, 'Third run level', 140, FLY[0], { void: true, depth: 10.6, edgeGrinding: false }); /* its edges run in under the ramp */ goalposts(S, LEAP[1], W(106), H(106)); S.checkpoint(122.5, 0, H(122)); holdStrip(S, 125, W(125), H(125));
  // Fly: 20.5 m, black: only the board can.
  S.kicker('Ramp of the flight', FLY[0] - 6, 0, { len: 6, rise: 1.5, w: 2 * W(155), base: H(155) }); trench(S, 'Flight', ...FLY, { wide: 36, shut: true }); goalposts(S, FLY[1], W(177), H(177));
  // Straight and level; then the carve: down into the hollow and up to the foot of the tree.
  level(S, 'Landing', FLY[1], 199, { void: true, depth: 7.6 }); road(S, 'Last carve', 199, S.len);
  // The hidden edges: a crooked flight still comes down between the posts.
  const G = s => .1 + W(s); guard(S.k, S.nm('left edge'), line(S, 0, 244.7), -1, G, { down: 9, gap: 2 }); guard(S.k, S.nm('right edge'), line(S, 0, S.len), 1, G, { down: 9, gap: 2 });
  // The land: open to the sea on the left, forest on the right, nothing between him and the golden tree.
  // Each stretch of bank starts as high as the far rim of the pit before it (`low`), so nobody can look in under its edge.
  const shape = (a, low, k) => s => { const w = W(s), t = low ? ease((s - a) / 14) : 1, u = v => low ? mix(Math.min(low, v), v, t) : v; return [[w, -6], [w, .6], [w + 2.8, .9], ...(k < 0 ? [[w + 3, u(1.6)], [w + 8, u(1.7)], [w + 16, .4], [w + 36, 2.6 - H(s)]] : [[w + 3, u(1.7)], [w + 8, u(2.2)], [w + 36, u(4.2)]])]; };
  for (const [k, end] of [[-1, 244], [1, S.len]]) for (const [a, b, low] of [[-.25, 45.5], [58.5, 152, 1.35], [180, end, 2.15]]) bank(S.k, S.nm(k < 0 ? 'left bank' : 'right bank'), line(S, a, b), k, shape(a, low, k), [...BANKS, BANKS[4]]);
  // The low land between this road and the shore, drawn only: from the porch one looks far down over the left bank to the sea. World x, z.
  S.sheet('low land', [[104, -58], [374, -58], [374, -236], [300, -196], [262, -183], [200, -149], [150, -121], [112, -100]].map(([x, z]) => [(x - S.F.x) * S.F.sin - (z - S.F.z) * S.F.cos, (x - S.F.x) * S.F.cos + (z - S.F.z) * S.F.sin]), 1.9, '#93a585');
  for (const [a, b] of [[0, 150]]) treeline(S.k, S.nm('forest edge'), line(S, a, b), 1, s => W(s) + 33, { h: 17, base: 1, color: '#a9bbab', seed: a });
  const T = [[4, -13.5], [15, -15], [27, -13], [40, -17], [66, -15], [81, -20], [3, 13.5], [12, 21], [23, 21], [38, 24], [60, 20], [82, 24], [122, 31], [186, -21], [215, -18]]; // s, r
  T.forEach(([s, r], i) => { const F = S.sub(s).F, [x, z] = F.at(0, r); tree(S.k, S.nm('tree'), x, z, H(s) + 1.6, { H: 15 + i * 3.7 % 6, R: .65 + i * .17 % .4, clear: 7, seed: i * 2.3, sides: 6 }); });
  vista(S, 'The golden tree from the porch', S.F.next(-5, 0, 0, 30), [38, 40, 26], { dist: 15, pitch: 14, feather: 8 }); // he looks up and there it is; for the hop the camera comes back in
  vista(S, 'The golden tree ahead', S.sub(130, 31).F, [140, 58, 30], { dist: 15, pitch: 15 });
  S.lane(S.path(knots(0, 200, 14), 1e3)); S.lane(S.path(knots(206, 256, 6), 1e3));
  // Fruit: the arc a charged board flies over each gap, and a dotted line round the carve.
  S.fruit([[49.5, 0, 22], [53, 0, 22.9], [56.8, 0, 23.1], [60.7, 0, 22], [95.2, 0, 20.5], [98.9, 0, 21.9], [102.7, 0, 22.5], [106.5, 0, 22.2], [110.2, 0, 21], [159.6, 0, 19], [163.3, 0, 20.3], [167.1, 0, 20.7], [170.8, 0, 20.4], [174.6, 0, 19.1], ...[112.5, 116, 119.5, 126, 129.5, 133].map(s => [s, 2.75 * Math.sin((122.5 - s) / 40 * 2 * Math.PI), H(s)]), ...[[204, .4], [210, 2.2], [226, 3], [232, .6], [239, -1.6], [246, 0]].map(([s, r]) => S.at(s, r, H(s)))]);
  // Crates: a stack to smash at full speed, three on the tight line of the carve, one for him who drops into the gully.
  S.crates([[194, -.67, H(194)], [194, .67, H(194)], [194, -.67, H(194) + 1.152], [194, .67, H(194) + 1.152]]); S.file((s, r) => S.at(s, r, H(s)), 220, 4, 3);
};
export const start = [1, 0, 24.4];
export const board = true;
const hop = (B, o = {}) => B.launch(HOP[0], 0, { top: H(58), floor: 17.6, ...o }), leap = (B, o = {}) => { B.launch(LEAP[0], 0, { floor: 14.6, ...o }); if (Math.abs(B.h - H(B.f)) > .4 || B.f < LEAP[1]) B.fail('not on the landing'); }, fly = (B, o = {}) => B.launch(FLY[0], 0, { top: H(180), floor: 10, ...o });
const carve = (B, o = {}) => B.along(B.path([[Math.min(B.f, 196), 0], [200, 0], [253, 0]]).map(q => [q[0], q[1], 0]), { floor: 4, ...o });
const note = B => `v ${B.lipSpeed.toFixed(1)} landed ${B.landed.toFixed(1)}`, ride = (B, s) => { B.place(s, 0, H(s)); return B.mount({ keep: true }); };
export const run = B => { if (!B.ctx.p.freeSkate) B.mount({ keep: true }); hop(B); leap(B); fly(B); carve(B); };
export const plays = {
  'main line': B => { B.place(...start); run(B); return `off ${B.off.toFixed(1)} air ${B.air} arrives at ${B.ctx.p.speed.toFixed(1)} m/s`; },
  'hop': B => { ride(B, 1); hop(B); return note(B); },
  'hop at cruise with a short press': B => { B.place(...start); B.mount(); hop(B, { tap: true }); return note(B); },
  'hop, let go 4 m early': B => { ride(B, 1); hop(B, { early: 4 }); return note(B); },
  'does nothing at the hop, rolls out over the slope': B => { B.place(...start); B.mount(); B.to(74, 0, { floor: 17.5 }); if (Math.abs(B.h - H(74)) > .3) B.fail('not out of the gully'); return `${B.ctx.p.freeSkate ? 'still on the board' : 'on foot'}`; },
  'on foot out of the gully': B => { B.place(50, 2, H(56) - 2); B.to(66, 0); },
  'leap from the porch': B => { ride(B, 1); hop(B); leap(B); return note(B); },
  'leap from a stand behind the gully': B => { ride(B, 57); leap(B); return note(B); },
  'leap, let go at the last moment': B => { ride(B, 57); leap(B, { early: 0 }); return note(B); },
  'leap, let go at the foot of the ramp': B => { ride(B, 57); leap(B, { early: 5 }); return note(B); },
  'fly from the checkpoint': B => { ride(B, 122.5); fly(B); return note(B); },
  'fly, let go at the last moment': B => { ride(B, 122.5); fly(B, { early: 0 }); return note(B); },
  'fly, let go 5 m before the lip': B => { ride(B, 122.5); fly(B, { early: 5 }); return note(B); },
  '!fly, let go at the very foot of the ramp, 6 m early': B => { ride(B, 122.5); fly(B, { early: 6 }); },
  'fly, held on past the lip': B => { ride(B, 122.5); fly(B, { early: -1.5 }); return note(B); },
  'leap and fly along the very edge of the road': B => { const n = []; for (const r of [-3.9, 3.9]) { ride(B, 57); B.launch(LEAP[0], r * .75, { floor: 14.6 }); n.push(B.landed.toFixed(1)); B.launch(FLY[0], -r, { top: H(180), floor: 10 }); n.push(B.landed.toFixed(1)); } return 'landed ' + n.join(', '); },
  '!on foot over the flight': B => { B.place(135, 0, H(135)); B.double(FLY[0], FLY[1] + .8, 0, H(177), { glide: true, floor: 9 }); },
  'the carve at full speed': B => { ride(B, 122.5); fly(B); B.to(196, 0, { hold: { jumpHeld: true } }); const v = B.ctx.p.speed; carve(B, { hold: { jumpHeld: true } }); return `enters at ${v.toFixed(1)}, off the line ${B.off.toFixed(1)} m, in the air ${B.air} steps, arrives at ${B.ctx.p.speed.toFixed(1)}`; },
  'flight and carve, the stick only ever held forward': B => { ride(B, 110); fly(B); let off = 0, slow = 99, n = 0; const beside = () => B.f <= 200 ? B.r : 40 - Math.hypot(B.f - 200, 40 - B.r); while (B.r < 28 && n++ < 600) { B.step({ moveX: 0, moveY: 1 }); off = Math.max(off, Math.abs(beside())); slow = Math.min(slow, B.ctx.p.speed); } if (n > 600 || off > 3) B.fail(`off the middle by ${off.toFixed(1)} m`); return `never more than ${off.toFixed(1)} m from the middle, slowest ${slow.toFixed(1)}, arrives at ${B.ctx.p.speed.toFixed(1)} m/s`; },
  'rides on into the crates at the foot of the stair': (B, ctx) => { ride(B, 122.5); fly(B); carve(B); const F = B.sub(251.66), p = ctx.p; const seen = []; for (let i = 0; i < 200; i++) { B.step(B.dir(9, -B.r)); if (i % 12 === 0) seen.push(`${B.f.toFixed(1)},${B.h.toFixed(1)},${p.speed.toFixed(0)}${p.isBailing ? 'BAIL' : ''}${p.freeSkate ? 'b' : 'f'}${p.grounded ? '' : 'air'}`); } return seen.join(' '); },
  'the carve on the tight line': B => { ride(B, 122.5); fly(B); carve(B, { side: 3.8 }); return `off ${B.off.toFixed(1)} air ${B.air} crates broken ${B.ctx.p.cratesBroken}`; },
};

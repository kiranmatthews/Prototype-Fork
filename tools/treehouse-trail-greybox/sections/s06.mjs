// The Bend: the beach path swings from east to north, the view from the side to behind him. R = radius of its centre line, turning left about (f 0, r -R).
import { rect, PAL } from '../kit.mjs'; import { tree, bank, guard, BANKS } from '../scenery.mjs';
const mix = (a, b, t) => a + (b - a) * t, ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, SAND = 1.3, BEACH = -.3; // where the dry sand of the shore starts (metres right of the play line) and its height
export const knots = (R, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * Math.PI / 2; return [R * Math.sin(a), -R + R * Math.cos(a)]; });
export default S => {
  const R = S.len / (Math.PI / 2), h0 = S.F.h, h1 = S.next.h, L = S.line(knots(R).map(([f, r]) => [f, r, h0]), 1.5), end = L[L.length - 1].s, t = q => q.s / end; L.forEach(q => { q.h = mix(h0, h1, ease(t(q))); }); for (const [q, F] of [[L[0], S.F], [L[L.length - 1], S.next]]) { q.tx = F.sin; q.tz = -F.cos; } // square ends, so the neighbours join without a crack
 
  const half = s => [mix(5, 6, ease(s / end)), mix(1.7, 6, ease(s / end * 1.7))]; S.bendLine = L; S.bendHalf = half;
  S.sheet('joint', rect(-.12, .12, -4.98, 1.68), h0 + .03, PAL.sand[0], { castShadow: false }); // hides the line where the strand ends
  S.k.ribbon(S.nm('beach turn'), L, half, 5, 'sand', { edgeGrinding: false, fade: [s => ease((s / end - .35) / .62), 'path'] });
  const D = [[5, -6], [5, .55], [7.4, .95], [11, 1.1], [24, 1.5], [60, 2.2]], N = [[6, -6], [6, .6], [8.8, .9], [9, 1.7], [14, 2.2], [40, 4.1]], C = ['#776a55', '#c9c49a', '#aab890', '#97a988', '#8a9c7e'];
  bank(S.k, S.nm('inner dune'), L, -1, (s, q) => { const u = ease(t(q) * 1.15), e = half(s)[0]; return D.map(([o, y], i) => [i < 2 ? e : mix(o, N[i][0], u), mix(y - q.h, N[i][1], u)]); }, C, { blend: [s => ease(s / end * 1.15), BANKS] });
  const B = [[6, -5], [6, .6], [8.8, .9], [9, 1.7], [14, 2.2], [40, 4.1]]; // what the sea side has become at the end: a forest bank
  bank(S.k, S.nm('outer beach'), L, 1, (s, q) => { const a = s / R, w = half(s)[1], room = Math.min(40, Math.max(.05, (SAND + R - (R + w) * Math.cos(a)) / Math.max(.02, Math.cos(a)))), v = ease((t(q) - .42) / .5), y = BEACH - q.h, fall = Math.min(room, 6.5);
    return [[w, -5], [w, mix(-.03, .6, v)], [w + mix(fall * .5, 2.8, v), mix(y * .5, .9, v)], [w + mix(fall, 3, v), mix(y, 1.7, v)], [w + mix(Math.max(fall, room * .6), 8, v), mix(y, 2.2, v)], [w + mix(room, 34, v), mix(y, 4.1, v)]]; }, ['#776a55', '#c49a62', '#c49a62', '#d3c795', '#b9bf93'], { blend: [s => ease(s / end * 1.3 - .12), BANKS] });
  { const n = L.findIndex(q => q.s > 24), [X, Y, Z] = [L[0].x, L[0].h, L[0].z], V = [], I = []; for (let i = 0; i <= n; i++) { const q = L[i], w = half(q.s)[1] + .02, x = q.x - q.tz * w - X, z = q.z + q.tx * w - Z; for (const y of [.012, -.3 * (1 - ease(q.s / L[n].s))]) V.push(x, q.h - Y + y, z); if (i) I.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1); } // the pale edge of the shore's sand runs on into the bend and thins out
    S.add({ t: 'mesh', p: [X, Y, Z], vertices: V.map(v => Math.round(v * 1000) / 1000), indices: I, color: '#dccba3', doubleSided: true, solid: false, vert: false, tex: 'solid', castShadow: false, nm: S.nm('sand edge') }); }
  // the hidden edges leave the play line of the shore like a funnel, so that nobody walks back in behind it
  guard(S.k, S.nm('inner edge'), L, -1, s => mix(1.1, half(s)[0] - .1, Math.min(1, s / 9)), { down: 5, up: 40, gap: 1.4 }); guard(S.k, S.nm('outer edge'), L, 1, s => mix(1.05, half(s)[1] - .1, Math.min(1, s / 5)), { down: 5, up: 40, gap: 1.4 });
  for (const [a, o, H] of [[12, 13, 12], [30, 17, 13], [49, 12, 12], [66, 18, 14], [80, 12.5, 15]]) { const g = a * Math.PI / 180, q = R - o; tree(S.k, S.nm('tree'), ...S.F.at(q * Math.sin(g), -R + q * Math.cos(g)), 1.7 + a / 60, { H, R: .6, clear: 5.5, W: 4.4 }); }
  // Three pairs of crates, inside, outside, inside, and the fruit drawing the swing from one to the next. The last one lets go into the checkpoint.
  const H = s => mix(h0, h1, ease(s / end)), lane = s => -3.3 * Math.cos(Math.PI * (s - 18) / 16) * (s > 52 ? 1 - ease((s - 52) / 7) : 1);
  for (const [s, df, dr] of [[18, .6, 0], [34, .68, -.68], [50, 0, -.6]]) { const [f, r] = S.at(s, lane(s)); S.crates([[f - df, r - dr, H(s)], [f + df, r + dr, H(s)]]); }
  S.fruit([22, 24.7, 27.3, 30, 38, 40.7, 43.3, 46].map(s => S.at(s, lane(s), H(s)))); S.checkpoint(...S.at(60, 0, H(60)));
};
const S6 = 44.6 * Math.PI / 2; // metres along the bend
export const run = (B, ctx) => { const R = 44.6, hold = ctx.p.freeSkate ? { jumpHeld: true } : {}; B.along([[Math.min(B.f, 0) - .5, 0], ...knots(R).slice(1), [R, -R - 3]], { hold, end: S6 - 1.6, floor: -3 }); if (B.off > 2.4) B.fail('left the line by ' + B.off.toFixed(1)); };
export const plays = {
  'bend on foot': B => { B.place(1, 0, 1.2); run(B, B.ctx); return `off ${B.off.toFixed(2)}`; },
  'bend at cruise': B => { B.place(1, 0, 1.2).mount(); const R = 44.6; B.along([[0, 0], ...knots(R).slice(1), [R, -R - 3]], { floor: 0, end: S6 - 1.6 }); return `off ${B.off.toFixed(2)} air ${B.air} v${B.ctx.p.speed.toFixed(1)}`; },
  'bend at full charge, outer line': B => { B.place(1, 0, 1.2).mount({ keep: true }); const R = 44.6; B.along([[0, 0], ...knots(R).slice(1), [R, -R - 3]], { floor: 0, side: 2.6, hold: { jumpHeld: true } }); return `off ${B.off.toFixed(2)} air ${B.air} v${B.ctx.p.speed.toFixed(1)}`; },
  'bend at full charge, inner line': B => { B.place(1, 0, 1.2).mount({ keep: true }); const R = 44.6; B.along([[0, 0], ...knots(R).slice(1), [R, -R - 3]], { floor: 0, side: -3, hold: { jumpHeld: true } }); return `off ${B.off.toFixed(2)} air ${B.air} v${B.ctx.p.speed.toFixed(1)}`; },
};

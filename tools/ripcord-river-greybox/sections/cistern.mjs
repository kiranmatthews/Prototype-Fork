// 4. The cistern: a tall quiet room with a wall to ride. No boulder can reach it, so the hang and its boxes can be tried again and again.
import { Body, PAL, loc, lbox, column, pipe, boxLine, cascade, wings, crates } from '../parts.mjs';
import { shade, hash, range, smooth } from '../kit.mjs';
import { HALL_END, gatehouse } from './keystone.mjs';

const A = HALL_END, P = A + 12, PE = P + 86, DIP = PE + 15, B = PE + 40, W = 17, TOP = 21;
const trough = s => -1.15 * smooth((s - DIP + 6.5) / 4.5) * smooth((DIP + 6.5 - s) / 4.5);
export const CISTERN_END = B;
export const cistern = {
  key: 'cistern', name: 'The cistern',
  layout({ plan, relief }) { plan.go(B - plan.length); relief.to(P, -.3); relief.to(PE, -3.1); relief.to(B, -.5, trough); },
  build(ctx) {
    const { c, shots, shelters, guide } = ctx, col = PAL.tealPale, stone = shade(PAL.tealDark, -.04);
    c.ground('Cistern floor', A, P, { w: W * 2, color: col, depth: 9, cols: 4 }); c.ground('Cistern floor', PE, B, { w: W * 2, color: col, depth: 9, cols: 4, ds: 1.2 });
    // A channel crosses the floor where the leaks run off: a dip to roll through or hop, with nothing to lose.
    { const w = new Body('Cistern channel', { color: PAL.river }), y = c.y(DIP - 7) - .62; w.quad(...[[DIP - 3.6, -W], [DIP - 3.6, W], [DIP + 3.6, W], [DIP + 3.6, -W]].map(([s, u]) => { const q = c.p(s, u); return [q[0], y, q[2]]; }), PAL.river); c.put(w.emit({ doubleSided: true, castShadow: false })); }
    // The wall to ride. The line climbs it to a low row for a rider who keeps Jump held; the bars say where to let go for the one above.
    pipe(c, 'Cistern wall', P, PE, { color: shade(col, .12) });
    boxLine(ctx, 'Cistern box line', P + 6, 1, { boxes: [38.4, 41.4, 44.4, [41.4, 11.9]], kinds: ['wood', 'wood', 'wood', 'life'], pop: true }); ctx.pipes.at(-1).pop = undefined;
    guide([[A + 2, 0], [P + 6, 0]], { from: A + 3 }); guide([[P + 7, 0], [B, 0]], { fruit: false });
    for (const e of [-1, 1]) {
      c.ground('Cistern ledge', P, PE, { edge: () => e < 0 ? [-W, -11.9] : [11.9, W], y: s => c.y(s) + 4.5, color: shade(col, -.1), depth: 12, extra: { edgeGrinding: false } });
      c.wall('Cistern side', A, B, { u: e * W, side: e, thick: 2, h: TOP, color: stone, chunk: 54 });
      for (const [i, s] of range(P + 4, PE + 34, 12).entries()) { const up = s < PE ? 4.4 : -.1, p = loc(c, s, e * 15, c.y(s) + up); c.put(column('Cistern column', p, TOP - 2 - up, 1.05, i % 2 ? PAL.tealPale : shade(PAL.tealPale, -.05), { sides: 8, cap: true }).emit({ solid: true })); }
    }
    // Vault: a rib over each pair of columns, and every other bay open to the sky.
    const ribs = new Body('Cistern ribs', { color: PAL.tealPale }), roof = new Body('Cistern roof', { color: stone });
    for (const [i, s] of range(P + 4, PE + 34, 12).entries()) { const y = c.y(s) + TOP; for (let k = 0; k < 7; k++) { const u = (k - 3) * 4.86, h = 1.5 - .16 * (k - 3) ** 2; lbox(ribs, c, s, [u, y - .9 + h, 0], [4.8, 1.7, 1.8], shade(PAL.tealPale, (hash('cr', i, k) - .5) * .1 - .04)); }
      for (let k = 0; k < 7; k++) { const u = (k - 3) * 4.86, open = i % 2 === 0 && Math.abs(k - 3) < 2.5; if (!open) lbox(roof, c, s + 6, [u, y + 1.6 - .16 * (k - 3) ** 2, 0], [4.8, 1, 10.2], shade(stone, (hash('cv', i, k) - .5) * .12)); } }
    lbox(roof, c, A + 7, [0, c.y(A) + TOP + 1.4, 0], [W * 2 + 2, 1, 15]); lbox(roof, c, B - 5, [0, c.y(B) + TOP + 1.4, 0], [W * 2 + 2, 1, 13]); c.put(ribs.emit({}), roof.emit({}));
    // The lake behind the wall finds its way in on both sides of the door he came through.
    const falls = new Body('Cistern leaks', { color: PAL.foam }); for (const e of [-1, 1]) { cascade(falls, c, A + 3.4, e * 12.6 - 1.7, e * 12.6 + 1.7, c.y(A) + 16.5, c.y(A) + .1, { out: 1.8, step: 1.1, seed: `cl${e}` }); lbox(falls, c, A + 3.2, [e * 12.6, c.y(A) + 16.9, 0], [4.2, 1, 1.4], shade(PAL.tealPale, .1)); } c.put(falls.emit({ doubleSided: true, castShadow: false }));
    gatehouse(c, 'Cistern door', A - .2, { height: TOP + 1, width: W * 2 + 2, depth: 3.2, half: 4.6, top: 7, socket: 8.6, color: stone, trim: PAL.tealPale });
    gatehouse(c, 'Cistern end', B - 3.2, { height: TOP + 1, width: W * 2 + 2, depth: 3.2, half: 4.6, top: 7.4, socket: 1, color: PAL.teal, trim: PAL.teal });
    // Ten pins stand in the middle of the way out, and he is the ball.
    crates(c, DIP + 11, 0, Array.from({ length: 10 }, (_, i) => { const r = i < 1 ? 0 : i < 3 ? 1 : i < 6 ? 2 : 3; return [r * 1.15, (i - r * (r + 1) / 2 - r / 2) * 1.3]; }));
    wings(c, 'Cistern wing', B - 3.2, { from: 9.2, len: 8.6, n: 3, color: shade(PAL.tealPale, -.06), solidOnly: true, high: 1.5 });
    shelters.push({ entry: ctx.S.keystone, exit: B });
    shots.push({ s: A + 6, distance: 17, height: 4.8, fov: 58, lead: 0, lift: 4 }, { s: P + 12, distance: 27, height: 8.6, fov: 60, lead: 0, lift: 5.4 }, { s: P + 52, distance: 28, height: 9.4, fov: 58, lead: 1, lift: 5.6 }, { s: PE - 2, distance: 24, height: 7.4, fov: 56, lead: 1, lift: 4 }, { s: B - 12, distance: 18, height: 5, fov: 54, lead: 1, lift: 3 }, { s: B - 4, distance: 15, height: 4.4, fov: 54, lead: 1, lift: 2.6 });
  },
};

// 4. The cistern: a tall quiet room with a wall to ride. No boulder can reach it, so the hang and its boxes can be tried again and again.
// Then the boulder, still outside, crosses the roof over his head: it is on its way to the dam he is about to ride out of.
import { Body, PAL, loc, lbox, column, pipe, pipeEnds, boxLine, cascade, crates, gateZone } from '../parts.mjs';
import { shade, hash, range, smooth, lerp } from '../kit.mjs';
import { HALL_END, gatehouse } from './keystone.mjs';

const A = HALL_END, P = A + 12, PE = P + 86, DIP = PE + 15, B = PE + 40, W = 17, TOP = 21, DOOR = B - 3.2;
const trough = s => -1.15 * smooth((s - DIP + 6.5) / 4.5) * smooth((DIP + 6.5 - s) / 4.5);
const RIBS = range(P + 4, PE + 34, 12), BAY = RIBS[1] - RIBS[0];
/** Bays of the vault: open to the sky, whole for good, or whole until the boulder rolls over them. */
const BREAKS = [1, 3, 5], OPEN = [0, 2, 4, 6, 8];
export const CISTERN_END = B;
export const cistern = {
  key: 'cistern', name: 'The cistern',
  layout({ plan, relief }) { plan.go(B - plan.length); relief.to(P, -.3); relief.to(PE, -3.1); relief.to(B, -.5, trough); },
  build(ctx) {
    const { c, shots, shelters, guide } = ctx, col = PAL.tealPale, stone = shade(PAL.tealDark, -.04);
    c.ground('Cistern floor', A, P, { w: W * 2, color: col, depth: 9, cols: 4, rims: [0, 0] }); c.ground('Cistern floor', PE, B, { w: W * 2, color: col, depth: 9, cols: 4, ds: 1.2, rims: [0, 0] });
    // A channel crosses the floor where the leaks run off: a dip to roll through or hop, with nothing to lose.
    { const w = new Body('Cistern channel', { color: PAL.water }), y = c.y(DIP - 7) - .62; w.quad(...[[DIP - 3.6, -W], [DIP - 3.6, W], [DIP + 3.6, W], [DIP + 3.6, -W]].map(([s, u]) => { const q = c.p(s, u); return [q[0], y, q[2]]; }), PAL.water); c.put(w.emit({ doubleSided: true, castShadow: false })); }
    // The wall to ride. The line climbs it to a row for a rider who simply keeps Jump held, and it begins late enough that the boxes are in the picture when he turns in.
    pipe(c, 'Cistern wall', P, PE, { color: shade(col, .12) }); pipeEnds(c, 'Cistern wall', P, PE, { color: shade(col, .12) });
    boxLine(ctx, 'Cistern box line', P + 18, -1, { boxes: [[35.6, 7.3], 38.4, 41.4, 44.4], lead: true, run: 17 });
    guide([[A + 2, 0], [P + 13, 0]], { from: A + 3, step: 5.2 }); guide([[P + 7, 0], [B, 0]], { fruit: false });
    for (const e of [-1, 1]) {
      c.ground('Cistern ledge', P, PE, { edge: () => e < 0 ? [-W, -11.9] : [11.9, W], y: s => c.y(s) + 4.5, color: shade(col, -.1), depth: 12, extra: { edgeGrinding: false } });
      c.wall('Cistern side', A, B - .08, { u: e * W, side: e, thick: 2, h: TOP, color: stone, chunk: 54 });
      for (const [i, s] of RIBS.entries()) { const up = s < PE ? 4.4 : -.1, p = loc(c, s, e * 15, c.y(s) + up); c.put(column('Cistern column', p, TOP - 2 - up, 1.05, i % 2 ? PAL.tealPale : shade(PAL.tealPale, -.05), { sides: 8, cap: true }).emit({ solid: true })); }
      // The way out: a funnel from the side wall itself, so nobody who rolls off the pipe's wall finds the end of anything in front of him.
      const f0 = PE + 13, f1 = DOOR - 1.4; c.wall('Cistern funnel', f0, f1, { u: s => e * lerp(W + .4, 4.25, (s - f0) / (f1 - f0)), side: e, thick: 1.6, h: s => lerp(1.4, 2.2, (s - f0) / (f1 - f0)), color: shade(PAL.tealPale, -.06), ds: 2 }); c.wall('Cistern funnel', f1, DOOR + .4, { u: e * 4.25, side: e, thick: 1.6, h: 2.2, color: shade(PAL.tealPale, -.06) });
    }
    // Vault: a rib over each pair of columns; every other bay is open to the sky, and three of the closed ones will be.
    const ribs = new Body('Cistern ribs', { color: PAL.tealPale }), roof = new Body('Cistern roof', { color: stone }), arch = k => -.16 * (k - 3) ** 2, at = k => (k - 3) * 4.86;
    const press = (s, d = 0) => gateZone(c, s + d, 14, 14, 2, c.y(s) + TOP + 6); // where the boulder's front has to be for the roof at s to give
    for (const [i, s] of RIBS.entries()) { const y = c.y(s) + TOP; for (let k = 0; k < 7; k++) lbox(ribs, c, s, [at(k), y + .6 + arch(k), 0], [4.8, 1.7, 1.8], shade(PAL.tealPale, (hash('cr', i, k) - .5) * .1 - .04));
      if (s + BAY > B) continue;
      const loose = BREAKS.includes(i) ? new Body(`Cistern vault, bay ${i}`, { color: stone }) : null;
      for (let k = 0; k < 7; k++) { const middle = Math.abs(k - 3) < 2.5, tone = shade(stone, (hash('cv', i, k) - .5) * .12); if (middle && OPEN.includes(i)) continue;
        if (middle && loose) for (let j = 0; j < 3; j++) for (const h of [-1, 1]) lbox(loose, c, s + BAY / 2, [at(k) + h * 1.2, y + 1.6 + arch(k), (j - 1) * 3.3], [2.34, .8, 3.2], shade(tone, (hash('cw', i, k, j, h) - .5) * .12)); // it falls in pieces no larger than he is long
        else lbox(roof, c, s + BAY / 2, [at(k), y + 1.6 + arch(k), 0], [4.8, 1, BAY - 1.6], tone); }
      if (loose) { c.put(loose.emit({ cue: { by: 'boulder', zone: press(s, -5), burst: 8, quake: .35, dust: 3 } }));
        // The lake comes over the roof after the boulder and pours in through the hole, always behind him.
        for (const e of [-1, 1]) { const f = new Body('Cistern fall', { color: PAL.foam }), u = e * 7.2, top = y + 1.4; cascade(f, c, s + 4, Math.min(u - 3.4, u + 3.4), Math.max(u - 3.4, u + 3.4), top, c.y(s + 4) + .6, { out: 1.6, step: 1.5, seed: `cf${i}${e}`, foam: false }); c.put(f.emit({ doubleSided: true, castShadow: false, cue: { by: 'boulder', zone: press(s, 6), delay: .5 + .1 * e, seconds: 1, hidden: true, from: { move: [0, TOP, 0] }, dust: 0 } })); } }
    }
    lbox(roof, c, A + 7.4, [0, c.y(A) + TOP + 1.4, 0], [W * 2 + 2, 1, 15.8]); lbox(roof, c, B - 4.4, [0, c.y(B) + TOP + 1.7, 0], [W * 2 + 2, 1, 2.6]); c.put(ribs.emit({}), roof.emit({}));
    // The boulder on the roof: it catches him up from behind, passes over him before the pipe ends and leaves to the left, short of the dam that stands on the last bays.
    { const on = s => c.y(s) + TOP + 2.2, pts = [[A - 4, 0], [P, 0], [P + 40, 0], [PE, 0], [B - 31, -1.5], [B - 26, -9], [B - 24, -36]].map(([s, u]) => c.p(s, u, 0, on(s))); c.put({ t: 'stone', p: pts[0], radius: 8.2, speed: 45, pts, cue: { by: 'runner', zone: gateZone(c, P + 15, 30, 16, 2), delay: 0, quake: .35, dust: 3 }, nm: 'Boulder on the roof' }); }
    // The lake behind the wall finds its way in on both sides of the door he came through.
    const falls = new Body('Cistern leaks', { color: PAL.foam }); for (const e of [-1, 1]) { cascade(falls, c, A + 3.4, e * 12.6 - 1.7, e * 12.6 + 1.7, c.y(A) + 16.5, c.y(A) + .1, { out: 1.8, step: 1.1, seed: `cl${e}` }); lbox(falls, c, A + 3.2, [e * 12.6, c.y(A) + 16.9, 0], [4.2, 1, 1.4], shade(PAL.tealPale, .1)); } c.put(falls.emit({ doubleSided: true, castShadow: false }));
    gatehouse(c, 'Cistern door', A - .2, { height: TOP + 1, width: W * 2 + 2, depth: 3.2, half: 4.6, top: 7, socket: 8.6, color: stone, trim: PAL.tealPale });
    // A slab comes down in the door behind him. The boulder that plugs the hall is out of sight from here on, and the one that comes over the roof is it.
    { const b = new Body('Cistern slab', { color: PAL.tealDark }), y = c.y(A), f = 1.9; for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) lbox(b, c, A - .2, [(k - 1.5) * 2.36, y + 1.2 + j * 2.4, f], [2.32, 2.36, .7], shade(PAL.tealDark, (hash('sl', k, j) - .5) * .14)); for (const h of [1.5, 5.6]) lbox(b, c, A - .2, [0, y + h, f + .38], [9.3, .5, .12], PAL.brick);
      c.put(b.emit({ solid: true, cue: { by: 'runner', zone: gateZone(c, A + 9, 30, 16, 2), delay: 0, seconds: .5, ease: 'fall', hidden: true, from: { move: [0, 7.4, 0] }, quake: .5, dust: 4 } })); }
    gatehouse(c, 'Cistern end', DOOR, { height: TOP + 1, width: W * 2 + 2, depth: 3.2, half: 4.6, top: 7.4, socket: 1, color: PAL.teal, trim: PAL.teal });
    // Ten pins stand in the middle of the way out, and he is the ball.
    crates(c, DIP + 11, 0, Array.from({ length: 10 }, (_, i) => { const r = i < 1 ? 0 : i < 3 ? 1 : i < 6 ? 2 : 3; return [r * 1.15, (i - r * (r + 1) / 2 - r / 2) * 1.3]; }));
    shelters.push({ entry: ctx.S.keystone, exit: B });
    c.bound(A + .6, DOOR + .3, { narrow: [[A, B, 0, 13.5]], early: 1.2, late: 1 }); // inside the columns: between them and the wall there is just room to be caught
    // While the boulder crosses, the lens sits low and looks up through the open bays.
    shots.push({ s: A + 6, distance: 28, height: 6.5, fov: 58, lead: 0, lift: 4.5 }, { s: P + 9, distance: 34, height: 7.5, fov: 58, lead: 0, lift: 7 }, { s: P + 23, distance: 40, height: 8, fov: 56, lead: 0, lift: 9 }, { s: P + 69, distance: 40, height: 8, fov: 56, lead: 0, lift: 9 }, { s: PE + 6, distance: 23, height: 6.8, fov: 57, lead: 1, lift: 4.4 }, { s: B - 12, distance: 18, height: 5, fov: 54, lead: 1, lift: 3 }, { s: B - 4, distance: 15, height: 4.4, fov: 54, lead: 1, lift: 2.6 });
  },
};

import type { CustomComponent } from '../../level';
import type { MinefieldData } from '../../minefields';
import { GROVE_PAINTED } from '../../nightmareGrove/ground';
import { railSkin } from '../../nightmareGrove/mine';
import { SHEETS } from '../../nightmareGrove/prints';
import type { Dressing } from './dress';
import { bendAt, FIELDS, FOOT, LAST, LEAP, MOUTH, turnAt } from './fields';
import { TRY } from './second';
import { after, campAt, DROWNED, edgeAt, floorAt, halfAt, landAt, lieOf, noise, PLACE, placeAt, smooth } from './land';

// WHAT STANDS BEFORE THE MOUNTAIN. Beyond the river the old road goes on to a quarry. Everybody has left that too, and as long ago: the yard
// of the works with its crane, the pit that has filled with water, the loading floor, a pond, a wood that has burnt, a wood that stands in
// water, the store where the explosives were kept (all that lies in this road came from there), and the road the rock was blasted away for.
//
// It gets blacker and emptier with every field: less and less grows, and the rock comes nearer. Each stretch has one thing one knows it by. It
// stands ahead of him where the road turns away, and no more than thirty metres off, for further than that the air lets nothing through: in the
// dark a small lamp shows a corner of it, and when it lightens it stands there black. The rails of the light railway lead through all of it,
// from the yard into the mountain: broken off before every field, and going on behind it.
//
// Nothing burns here but a lamp or two at each bend. On what is ridden, hopped to or read nothing lies, and nothing hangs before it.

type Extra = Partial<CustomComponent> & { y?: number };
/** A place: metres to the right, in the world's own measure; height; metres down the course. */
type Point = readonly [x: number, y: number, s: number];
const r2 = (v: number): number => Math.round(v * 100) / 100, r3 = (v: number): number => Math.round(v * 1000) / 1000;

export function dressSecond({ add, set, stop, fire, roll, components, extra, groups: G }: Dressing): void {
  const any = (): number => Math.round(roll(0, 360)), pick = (n: number): number => Math.floor(roll(0, n)) % n, camp = { grp: G.camp };
  /** Turned from beside the road toward him; and to the lane. */
  const toHim = (side: number, more = 0): number => side < 0 ? 58 + more : -58 - more, toLane = (side: number): number => side < 0 ? 90 : -90;
  /** x of a place that is given in the world's own measure: what he runs toward stays where it is when the road turns away from it. */
  const at = (world: number, s: number): number => r2(world - bendAt(s));
  /** How high the ground is as it is drawn, straight from one of its corners to the next (land.ts), or things would hang over it. */
  const ground = (x: number, s: number): number => {
    const side = x < 0 ? -1 : 1, edge = edgeAt(side, s), out = Math.abs(x) - edge; if (out <= 0) return floorAt(s);
    const corners = [0, .06, .32, .44, .9, 1.7, 2.8, 5, 9, ...(s > PLACE.brink[0] - 4 ? [20, 90] : [15, 24])], i = corners.findIndex(v => v >= out); if (i < 1) return landAt(x, s);
    const [a, b] = [corners[i - 1], corners[i]], k = (out - a) / (b - a); return landAt(side * (edge + a), s) * (1 - k) + landAt(side * (edge + b), s) * k;
  };
  const on = (x: number, s: number, up = 0): number => r2(ground(x, s) + up);

  // ------------------------------------------------------------------------------------------------ what must stay free
  // Every sheet, and all the places where the lens can be while he reads it: over the doors from 45 metres off, and along the long line and on
  // the board it goes with him through the bends. What stands on the ground stays under every line from there to the foot of the paper.
  const sheets = components.filter(c => c.dkind === 'grovesheet' && -c.p[2] > FOOT).map(c => {
    const s = -c.p[2], { size: [w, h], field } = SHEETS[c.vr ?? 0], glyph = field ? FIELDS[field - 1].glyph : 'camp', along = ['line', 'doors', 'leap', 'camp'].includes(glyph);
    const [back, up] = glyph === 'camp' ? [8, 4] : glyph === 'line' ? [10, 6.6] : glyph === 'doors' || glyph === 'leap' ? [12.5, 6.4] : ['stones', 'red', 'dark'].includes(glyph) ? [10, 8] : [10.5, 7.4], eyes: Point[] = [];
    for (let from = s - (w > 8 ? 48 : 30); from < s - 1; from += 2) for (const x of [-3.6, 0, 3.6]) eyes.push([bendAt(from) + (along ? x : .2 * x - .72), floorAt(from) + up, from - back]);
    return { x: c.p[0], s, wide: w / 2 + .3, low: c.p[1] - h / 2 - .15, eyes };
  });
  /** Does a thing there, `r` metres to every side and `high`, leave all of them free? */
  const free = (x: number, s: number, r: number, high: number): boolean => {
    const world = x + bendAt(s), top = ground(x, s) + high;
    return sheets.every(q => s - r > q.s + .5 || s + r < q.s - 62 || q.eyes.every(([ex, ey, es]) => {
      if (s + r < es) return true; const t = Math.max(.02, Math.min(1, (s - es) / (q.s - es))), near = Math.min(1, (s + r - es) / (q.s - es));
      return world + r < ex + (q.x - q.wide - ex) * t || world - r > ex + (q.x + q.wide - ex) * t || top < ey + (q.low - ey) * near;
    }));
  };
  const taken: [number, number, number][] = [];
  const room = (x: number, s: number, r: number): boolean => taken.every(([tx, ts, tr]) => Math.abs(ts - s) > tr + r || Math.hypot(tx - x, ts - s) > tr + r);
  const hold = (x: number, s: number, r: number): void => { taken.push([x, s, r]); };
  for (const c of components) { const s = -c.p[2], x = c.p[0] - bendAt(s); if (s < FOOT) continue; if (c.dkind === 'grovesheet') { hold(x - 2.8, s, .9); hold(x + 2.8, s, .9); } else if (c.t === 'crate' || c.t === 'checkpoint' || c.t === 'torch') hold(x, s, c.t === 'checkpoint' ? 1.4 : .9); }
  for (const { x, from, to } of TRY) for (let s = from; s <= to; s += 2) hold(x, s, 1.2);
  /** A thing with a place of its own: nothing is planted into it. */
  const put = (dkind: string, x: number, s: number, r: number, more: Extra = {}): void => { set(dkind, x, s, { y: on(x, s, -.06), ...camp, ...more }); hold(x, s, r); };
  /** A small lamp: 0 on a stake, 1 set down, 2 on a cane, 3 hung up. And light that nobody sees a lamp for: it helps one to show a thing. */
  const lantern = (vr: number, x: number, s: number, y = on(x, s, vr === 1 ? 0 : -.08), yaw = any()): void => { set('grovelantern', x, s, { vr, yaw, y: r2(y), ...camp }); hold(x, s, .8); };
  const glow = (x: number, s: number, y: number, w: number, rise: number): void => set('groveshine', x, s, { y: r2(y), w, rise, color: '#ffb872', ...camp });

  // ------------------------------------------------------------------------------------------------ the light railway
  /** Six metres of it, flat on the ground, turned as the road is: 0 whole, 1 with sleepers gone, 2 with a rail sprung (never where he runs). */
  const lay = (x: number, s: number, vr = 0, turn = turnAt(s), sunk = 0): void => { set('grovetrack', x, s, { vr, yaw: r2(turn), y: on(x, s, -sunk), ...camp }); for (const by of [-2.2, 0, 2.2]) hold(x, s + by, .95); };
  /** The same where it does not lie flat, or not straight: through `points`, in the middle between its two bars and as high as a wheel would run.
   * Its sleepers still hang on it, but for a share that is `gone`. `short`: so many metres sooner the left and the right bar end. */
  function bars(points: readonly Point[], nm: string, seed: number, gone = .22, short: readonly [number, number] = [0, 0]): void {
    // A soft line through them (Catmull-Rom), half a metre from place to place; which way it goes there, and which way is right.
    const line: number[][] = [];
    for (let i = 0; i < points.length - 1; i++) {
      const p = [-1, 0, 1, 2].map(k => points[Math.max(0, Math.min(points.length - 1, i + k))]), n = Math.max(1, Math.round(Math.hypot(...[0, 1, 2].map(k => p[2][k] - p[1][k])) / .5));
      for (let j = i ? 1 : 0; j <= n; j++) { const u = j / n; line.push([0, 1, 2].map(k => .5 * (2 * p[1][k] + (p[2][k] - p[0][k]) * u + (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * u * u + (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * u ** 3))); }
    }
    let right = [1, 0];
    const way = line.map((_, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], d = [0, 1, 2].map(k => b[k] - a[k]), l = Math.hypot(...d) || 1, flat = Math.hypot(d[0], d[2]) / l || 1e-6; if (flat > .25) right = [d[2] / l / flat, -d[0] / l / flat]; return { d: d.map(v => v / l), flat, right }; });
    const mesh = (p: readonly number[], vertices: number[], colors: number[], indices: number[], what: string): unknown => add({ t: 'mesh', p: [r3(p[0] - bendAt(-p[2])), r3(p[1]), r3(p[2])], vertices, colors, indices, tex: GROVE_PAINTED, solid: false, castShadow: false, grp: G.camp, nm: `${nm} · ${what}` });
    for (const [i, side] of [-1, 1].entries()) { const bar = line.map(([x, y, s], k): [number, number, number] => [x + way[k].right[0] * side * .45, y - .05, -(s + way[k].right[1] * side * .45)]).slice(0, line.length - Math.round(short[i] / .5)), skin = railSkin(bar, { look: 'rail', thick: .1, every: 5, seed: seed + side, tone: .42, soft: false }); mesh(skin.p, skin.vertices, skin.colors, skin.indices, 'iron'); }
    const vertices: number[] = [], colors: number[] = [], indices: number[] = [], [x0, y0, s0] = line[0]; let far = 0, next = .3;
    line.forEach((p, i) => {
      if (i) far += Math.hypot(...[0, 1, 2].map(k => p[k] - line[i - 1][k])); if (far < next) return; next += .68; if (roll() < gone) return;
      const { d, flat, right: [rx, rs] } = way[i], up = [-d[0] * d[1] / flat, flat, -d[2] * d[1] / flat], o = vertices.length / 3, skew = roll(-.05, .05), half = roll(.62, .72), light = roll(.7, 1.2);
      for (const [a, b, c] of [[-1, 0, 1], [1, 0, 1], [1, 0, -1], [-1, 0, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]) { const e = c * .1 + a * skew, h = b * .07 - .175; vertices.push(r3(p[0] + rx * a * half + d[0] * e + up[0] * h - x0), r3(p[1] + d[1] * e + up[1] * h - y0), r3(s0 - p[2] - rs * a * half - d[2] * e - up[2] * h)); colors.push(...[.088, .062, .042].map(v => r3(v * light * (b ? 1.1 : .5)))); }
      for (const [a, b, c, e] of [[4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [3, 2, 1, 0]]) indices.push(...[a, b, c, a, c, e, a, c, b, a, e, c].map(k => o + k));
    });
    if (indices.length) mesh([x0, y0, -s0], vertices, colors, indices, 'sleepers');
  }

  // ------------------------------------------------------------------------------------------------ 11. the yard of the works
  // THE CRANE. It stands ahead of him as he comes down the hill, and the road turns away before it. The track runs along the left edge of the yard
  // and on under its hook, and there the last wagon still stands, full.
  const S = (d: number): number => FOOT + d;
  put('grovederrick', at(-14.2, S(43)), S(43), 3.4, { yaw: 4, w: 1.1 });
  for (const [d, vr] of [[6, 1], [12, 0], [18, 0], [24, 1]] as const) lay(-8.6, S(d), vr, 0);
  for (const [x, d, vr] of [[-8.17, 30, 0], [-7.31, 36, 1], [-6.45, 42, 0], [-5.6, 48, 1]] as const) lay(at(x, S(d)), S(d), vr, -8.1);
  { const x = at(-6.57, S(41.2)); put('groveskip', x, S(41.2), 1.4, { vr: 0, yaw: -8.1, y: on(x, S(41.2), .1) }); put('grovebuffer', at(-4.9, S(53)), S(53), 1.6, { yaw: -8 }); lay(at(-9.6, S(62)), S(62), 2, 34); }
  put('groveskip', -8.6, S(20.5), 1.4, { vr: 2, yaw: 0, y: .1 }); stop(-8.6, S(20.5), 1.7, 2.3, 1.1);
  for (const [x, d, vr, yaw, w] of [[-13.4, 33.6, 0, 30, 1], [-17.6, 36.5, 2, 70, 1], [-10.4, 52, 0, 200, 1.2], [-2.9, 50.6, 2, 14, 1]] as const) put('grovebasalt', at(x, S(d)), S(d), 1.8 * w, { vr, yaw, w });
  lantern(1, at(-9.1, S(39.2)), S(39.2)); fire('drum', -10.3, S(44.4)); for (const [x, d] of [[-11, 36], [-10.4, 41], [-9.6, 46]] as const) hold(at(x, S(d)), S(d), 2.6); // (nothing grows between him and all that)
  // Across from it a signal, its arm down for good, and what nobody came back for.
  put('grovesignal', 11, S(21), 2.2, { yaw: -14, amp: -2 }); hold(11.6, S(15), 2.4); put('groveskip', 11.9, S(37), 1.8, { vr: 1, yaw: 20 }); put('grovereel', 10.9, S(28.6), .9, { yaw: 40 }); put('grovedrum', 11.4, S(31), 1, { vr: 3, yaw: 70 });
  // Beside the pipes lie blocks that were never fetched.
  for (const [side, d, out, vr, w] of [[1, 5, 4.6, 0, 1.1], [1, 21, 5.6, 2, 1], [1, 38, 4.4, 0, 1.3], [-1, 31, 7.4, 0, 1.2], [-1, 44, 5.2, 1, 1]] as const) { const s = FIELDS[10].from + d, x = side * (edgeAt(side, s) + out); if (free(x, s, 1.6, 2)) put('grovebasalt', x, s, 2 * w, { vr, yaw: any(), w }); }

  // ------------------------------------------------------------------------------------------------ 12. the pit
  // THE DROWNED RAILWAY. The road turns to the left; the line goes on to the right, over the edge and down into the water. A wagon stands in it
  // to its rim, another one lies further out, and a piece of the track has come up again like a rib. Behind it the rock goes up as it was cut.
  {
    const { x, s, slant } = DROWNED, water = floorAt(s) - .1, turn = -Math.atan(slant) * 180 / Math.PI, along = (d: number): number => x + slant * d, down = (d: number, up: number): Point => [along(d), water + up, s + d];
    lay(at(along(-6.6), s - 6.6), s - 6.6, 1, turn); lay(at(along(-1.3), s - 1.3), s - 1.3, 0, turn); bars([down(1.2, .23), down(3.6, .2), down(6, .08), down(9, -.14), down(12, -.5), down(16, -1.1)], 'Down into the pit', 5, .1); for (const d of [1, 3, 5]) hold(at(along(d), s + d), s + d, 1.8);
    put('groveskip', at(along(6.6), s + 6.6), s + 6.6, 2, { vr: 0, yaw: turn, amp: 9, y: r2(water - .56) }); put('groveskip', at(along(17) + 1, s + 17), s + 17, 1.6, { vr: 1, yaw: 40, y: r2(water - .66) });
    bars([[along(14), water - .5, s + 13], [along(14) - .2, water + .3, s + 15.4], [along(14) - .7, water + 1.5, s + 17.6], [along(14) - 1.8, water + 2.4, s + 19]], 'What has come up again', 9, .55, [2.5, 0]);
    lantern(2, at(along(6) + 2.5, s + 6), s + 6, water - .3, 180); glow(at(along(4.6), s + 4.6), s + 4.6, water + 2.6, 3.2, 10);
    for (let q = PLACE.mire[0] + 9, i = 0; q < PLACE.mire[1] + 4; q += 11, i++) put('grovebasalt', edgeAt(1, q) + 17.5 + 2 * noise(q, 4), q, 6, { vr: 3 + i % 2, yaw: toLane(1) + 28 + Math.round(8 * noise(q, 9)), y: r2(floorAt(q) - .7) });
    for (const [side, d, out, yaw] of [[-1, 30, 13, 20], [-1, 58, 9.5, 200]] as const) { const q = after(11, d), wx = side * (edgeAt(side, q) + out); if (free(wx, q, 3, 9)) put('grovedead', wx, q, 1.5, { vr: 3, yaw, y: r2(water - .4), w: .95 }); }
  }

  // ------------------------------------------------------------------------------------------------ 13. the loading floor
  // THE SHED, open to the road; out of the rock behind it comes the chute the stone went down, and under its mouth a wagon still stands.
  {
    const s = after(12, 25), y = floorAt(s), x = 4.5, turn = -18, c = Math.cos(turn * Math.PI / 180), n = Math.sin(turn * Math.PI / 180);
    /** A place in the shed's own measure: metres along it, and before it. */
    const by = (u: number, w: number): [number, number] => { const q = r2(s - (w * c - u * n)); return [at(x + u * c + w * n, q), q]; }, rail = (u: number, w: number): Point => { const [q, v] = by(u, w); return [q + bendAt(v), y + .15, v]; };
    put('groveshed', at(x, s), s, 6.4, { yaw: turn, y: r2(y + .02) }); lantern(3, ...by(-1.75, 3), y + 3.05); glow(...by(1.6, 4.6), y + 2.8, 3.6, 12);
    for (const [u, w, vr, yaw, k] of [[1.6, -9.6, 4, 0, .92], [13.2, -6.6, 3, -22, .95], [-10.6, -8.6, 1, 16, 1.3]] as const) put('grovebasalt', ...by(u, w), vr === 1 ? 2.6 : 6, { vr, yaw: turn + yaw, w: k, y: r2(y - .1) });
    bars([[-1.9, y + .14, after(12, 3.4)], [-1, y + .14, after(12, 7)], [.9, y + .14, after(12, 11)], [3.4, y + .15, after(12, 15.4)], rail(2.9, 5.4), rail(2.9, 1.2)], 'To the chute', 13); for (const k of [0, 2, 4, 6, 8]) hold(at(-1.4 + k * .75, after(12, 5 + k * 1.6)), after(12, 5 + k * 1.6), 1);
    put('groveskip', ...by(2.9, 5), 1.4, { vr: 0, yaw: turn, y: r2(y + .15) }); put('grovedrum', ...by(-4, .4), .8, { vr: 0, yaw: any() }); put('grovedrum', ...by(-3, -.6), .8, { vr: 1, yaw: any() });
    for (const [u, w, vr, k] of [[-6.8, 1.9, 0, 1.1], [-7.6, -4.4, 2, 1], [8.6, 3.4, 0, 1.3], [11.4, 7.6, 2, 1.1], [7.4, 10.4, 0, .9], [14.6, 4.2, 2, 1]] as const) put('grovebasalt', ...by(u, w), 2 * k, { vr, yaw: any(), w: k });
    for (const [wx, d, w] of [[25.5, 6, .95], [26.5, 15, 1.05], [28.5, 24, .9]] as const) { const q = after(12, d); put('grovewall', at(wx, q), q, 4, { vr: pick(3), w, yaw: toHim(1, Math.round(roll(-10, 10))), y: on(at(wx, q), q, -.5) }); }
    // Beside the planks the rock goes on, a few steps back from the road.
    for (let q = FIELDS[12].from + 3, i = 0; q < FIELDS[12].to + 4; q += 11.2, i++) put('grovebasalt', edgeAt(1, q) + 10.6, q, 6, { vr: 4 - i % 2, yaw: toLane(1) + 14, y: r2(floorAt(Math.min(q, FIELDS[12].to)) - .1), w: .9 });
  }

  // ------------------------------------------------------------------------------------------------ 14. the pond
  // THE PIPE. It fetched the water for the works: from a hut on posts it comes across the pond on its piers, and before it gets to the road it
  // has broken off and gone under. Whoever was here last has set his lamp down on it.
  const POND = { s: after(13, 24), x: [-38, -14] } as const;
  {
    const { s } = POND, water = floorAt(s) - .1; put('grovehut', at(-36, s - 1), s - 1, 4, { vr: 1, yaw: 80, y: r2(water - .1) });
    for (const [x, by, vr, yaw, sunk] of [[-33.6, .5, 0, 88, .14], [-27.5, .3, 0, 88, .2], [-21.4, 0, 1, 92, .3], [-16.8, 2.2, 0, 62, .82]] as const) put('grovepipe', at(x, s + by), s + by, 2.6, { vr, yaw, y: r2(water - sunk) });
    lantern(1, at(-23.8, s), s, water + .76); glow(at(-25.6, s - 2.6), s - 2.6, water + 2.6, 2.4, 10);
  }

  // ------------------------------------------------------------------------------------------------ 15. the wood that has burnt
  // THE TREES LIKE HANDS. The first of them stand where he sees them from the bank, and somebody has made a fire at their feet. Beside the field
  // there is one that every stroke of the lightning goes into: it is by those strokes that he reads the page (storm.ts).
  for (const [x, d, vr, yaw, w] of [[-4.6, 30, 0, 10, 1.05], [-10.4, 25, 2, 60, 1.1], [1.2, 40, 1, -12, 1], [21.5, 19, 2, 190, 1.2], [25, 29, 0, 170, 1]] as const) put('grovedead', at(x, after(14, d)), after(14, d), 1.6, { vr, yaw, w });
  put('grovedead', -25.6, FIELDS[14].from + 14.4, 2, { vr: 1, yaw: 30, w: 1.3 }); fire('camp', -9.9, after(14, 21.5), .8); lay(-11.4, after(14, 32), 2, turnAt(after(14, 32)) + 8, .03);

  // ------------------------------------------------------------------------------------------------ 16. the wood in the water
  // A lamp on a cane, where the road turns. (Its trees are further down, with what grows.)
  { const s = after(15, 21); lantern(2, edgeAt(1, s) + 2.6, s, floorAt(s) - .35, 190); }

  // ------------------------------------------------------------------------------------------------ 17. where the explosives were kept
  // THE STORE, its door ajar. The railway goes right up to it, and anybody can see that not everything was fetched.
  {
    const s = after(16, 23), x = -9.4, D = (d: number): number => after(16, d); put('grovemagazine', at(x, s), s, 6.6, { yaw: 12, y: on(at(x, s - 4), s - 4, -.02) }); lantern(1, at(x + 2.9, s - 3.4), s - 3.4);
    for (const [wx, d, vr, yaw] of [[-3.9, 5, 1, 8], [-5.1, 11, 0, 14], [-6.9, 16.6, 1, 19]] as const) lay(at(wx, D(d)), D(d), vr, yaw); put('groveskip', at(-7.3, D(17.8)), D(17.8), 1.4, { vr: 2, yaw: 19, y: on(at(-7.3, D(17.8)), D(17.8), .1) }); lay(edgeAt(1, D(27)) + 3, D(27), 2, -40);
    for (const [wx, d, vr] of [[-14.2, 19.6, 1], [-13, 18, 0], [-4.4, 21.4, 3]] as const) put('groveammo', at(wx, D(d)), D(d), 1, { vr, yaw: any() });
    for (const [wx, d, vr, yaw, w] of [[-18.5, 15, 1, 20, .95], [-20, 30, 0, 80, .9], [16.6, 13, 3, 150, .9]] as const) put('grovedead', at(wx, D(d)), D(d), 1.6, { vr, yaw, w });
  }

  // ------------------------------------------------------------------------------------------------ 18. the gorge
  // THE ROCK, black and in columns. It begins beside the lids, far back, and comes nearer until there is only the road between it.
  /** A wall of it on one hand, a piece `every` so many metres, its foot `out` metres from the edge of the road. A dead tree stands on every
   * fourth piece, from the `tree`-th on. */
  function cliff(side: number, from: number, to: number, out: (s: number) => number, tall = 1, tree = -1, every = 10.8): void {
    for (let s = from, i = 0; s < to; s += every, i++) {
      const vr = side > 0 ? 4 - i % 2 : 3 + i % 2, w = r2(tall * (1 + .1 * noise(s * .7, side * 3))), x = side * (edgeAt(side, s) + out(s) + 2.4), low = Math.min(...[-5, 0, 5].map(d => floorAt(s + d))) + .6;
      put('grovebasalt', x, s, 6, { vr, w, y: r2(low), yaw: r2(toLane(side) + turnAt(s) + 6 * noise(s, side * 7)) });
      // (where a piece of either kind is flat on top: that high, and so far back)
      if (i % 4 === tree) set('grovedead', x + side * 2.2 * w, s - side * 2 * w, { vr: i % 8 < 4 ? 3 : 1, yaw: side < 0 ? 20 : 170, w: r2(roll(.6, .8)), y: r2(low + (vr === 3 ? 8.6 : 7.9) * w), ...camp });
    }
  }
  // (a sheet that hangs on his left has a bay of its own in it)
  const cut = PLACE.cut, comes = (s: number): number => 4.4 + 8 * smooth((cut[0] - 2 - s) / 46), bay = (s: number): number => 4.4 + 3 * smooth((7 - Math.min(...sheets.filter(q => q.x < bendAt(q.s) - 4).map(q => Math.abs(q.s + 1 - s)))) / 4);
  cliff(-1, after(16, 41), cut[0] - 3, comes, .8, -1, 12.4); cliff(1, after(16, 19), cut[0] - 6, comes, .85, -1, 12.4); cliff(-1, cut[0] + 4, cut[1] + 2, bay, 1, 2); cliff(1, cut[0] + 2, cut[1] - 16, () => 4.4, 1, 3);
  { const s = after(17, 25), x = edgeAt(1, s) + 1.2; lantern(0, x, s, undefined, 200); }
  // On his right it ends before the ravine as rock ends: lower from piece to piece, and what has fallen from it lies before that.
  for (const [d, out, vr, yaw, w] of [[-9, 7.4, 4, -58, .8], [-1.5, 5.4, 1, -30, 1.5], [2.6, 3.6, 0, 20, 1.3], [-5, 3.2, 0, 110, 1], [6.4, 5.4, 2, 70, 1.1]] as const) put('grovebasalt', edgeAt(1, cut[1] + d) + out, cut[1] + d, 2.4 * w, { vr, yaw, w, y: on(edgeAt(1, cut[1] + d) + out, cut[1] + d, d > 0 ? -.8 : -.35) });

  // ------------------------------------------------------------------------------------------------ 19. the ravine, and the last of the road
  // THE OPEN SKY. To his left the rock goes on as far as the tunnel. To his right the land falls away, and there is nothing but the range, the
  // storm over it, and one tree that the wind has bent out over the edge.
  cliff(-1, cut[1] + 14, LAST - 5, bay); cliff(-1, LAST + 7.6, MOUTH - 14, bay); { const s = LAST + 27; put('grovedead', edgeAt(1, s) + 3.4, s, 1.6, { vr: 3, yaw: -8, w: .9 }); }
  // (the flank of the mountain beside the mouth of the tunnel, down to where the land falls)
  for (const [x, d, vr, yaw, w, down] of [[31, 3, 3, -14, 1.7, 3.4], [42.5, 4, 4, -24, 1.4, 4.4], [53, 2, 1, -30, 2.4, 3.4], [27, -9, 0, 40, 1.6, .5], [36, -8, 1, 10, 1.4, 1.2]] as const) put('grovebasalt', x, MOUTH + d, 5, { vr, yaw, w, y: on(x, MOUTH + d, -down) });
  {
    // On a ledge to his right the rails go as far as the ravine and on over its edge, as they were left when what bore them fell away; and on the
    // far side they begin again in the air. From there they go into the road, round the foot of the mountain, and into it.
    const lip = LAST - LEAP.hole, x = edgeAt(1, lip) + 1.7, w = bendAt(lip) + x, top = landAt(x, lip - .3), far = landAt(x, LAST + .5), ledge = (d: number): Point => [bendAt(lip - d) + x, landAt(x, lip - d) + .15, lip - d], down = (d: number, q: number): Point => [bendAt(LAST + d) + q, floorAt(LAST + d) + .15, LAST + d];
    bars([38, 32, 26, 20, 14, 9, 5, 1.2].map(ledge), 'On the ledge', 21, .3); for (let d = 38; d > -46; d -= 2) hold(d > -21 ? x : 7, lip - d, 1.6); bars([[w, top + .15, lip - 1.2], [w + .05, top + .16, lip + 1.2], [w + .2, top - .2, lip + 3.2], [w + .5, top - 1.3, lip + 4.9], [w + .8, top - 3, lip + 5.7]], 'Over the edge', 25, .4, [2, 0]);
    bars([[w, far + .15, LAST + 1.2], [w - .05, far + .13, LAST - 1], [w - .3, far - .4, LAST - 2.6], [w - .5, far - 1.6, LAST - 3.4]], 'From the far side', 27, .4, [0, 1]); bars([[w, far + .15, LAST + 1], down(7, 6.2), down(13, 4.4), down(19, 3)], 'Into the road again', 31, .3);
    bars([down(24, 2.4), down(30, 2), down(36, 1.7), down(42, 1.4), down(48, 1), down(54, .5), down(60, .2), down(66, 0)], 'Round the foot of the mountain', 35, .35); for (const [d, vr] of [[-15, 1], [-9, 0], [-3, 1], [3, 0], [9, 0]] as const) lay(0, MOUTH + d, vr);
  }

  // ------------------------------------------------------------------------------------------------ the line between the fields
  // Behind each bank it comes out of the ground and goes with the road for a few lengths; in the burnt wood half of it lies under black earth.
  // Well before the next field it has ended: nothing on the ground is to lead anybody on to a stump or a plank.
  for (const [id, d, x, vr] of [[11, 16.5, 1.4, 0], [11, 22.6, 1.4, 1], [13, 13, 2.3, 0], [13, 19, 2.3, 1], [14, 13, -2.4, 1], [14, 19, -2.4, 0], [15, 14, 2.3, 0], [15, 20, 2.3, 1], [17, 14, 2.3, 1], [17, 20, 2.3, 0], [17, 38, 2.3, 0], [17, 44, 2.3, 1], [17, 50, 2.3, 0], [17, 62, 2.3, 1]] as const) lay(x, after(id, d), vr, turnAt(after(id, d)), id === 14 ? .05 : 0);

  // ------------------------------------------------------------------------------------------------ and it is still full of it
  // Half-buried bundles beside the road, out of his reach, each near enough to a lamp to be seen; fewer than before the river, and only in the
  // camps, away from what he has to step on.
  const lamps = components.filter(c => c.t === 'torch' || c.dkind === 'grovelantern').map((c): [number, number] => [c.p[0] - bendAt(-c.p[2]), -c.p[2]]), charges: NonNullable<MinefieldData['charges']> = [];
  for (const [s, side, out, show, nitro] of [[S(32), -1, 3.4, .5], [S(48), -1, 2.2, .42, true], [after(11, 5), 1, 3, .5], [after(11, 30), -1, 2.5, .44], [after(12, 19), 1, 2.6, .5], [after(12, 31), -1, 2.6, .4, true], [after(13, 6), 1, 2.8, .46], [after(14, 17), -1, 2.6, .5], [after(14, 26), -1, 2.6, .4], [after(14, 30), 1, 2.8, .44, true],
    [after(15, 16), 1, 2.6, .5], [after(15, 27), 1, 2.6, .42, true], [after(16, 15), -1, 5, .56], [after(16, 23), -1, 2.6, .42, true], [after(17, 21), 1, 2.2, .5], [after(17, 29), 1, 2.2, .4, true]] as const) {
    let best: [number, number] | null = null, most = 9.5;
    for (const more of [0, .6, 1.2]) for (const by of [0, .8, -.8, 1.6, -1.6, 2.6, -2.6]) { const x = side * (edgeAt(side, s + by) + out + more); if (!room(x, s + by, .9) || !free(x, s + by, .8, 1.1)) continue; const far = Math.min(...lamps.map(([lx, ls]) => Math.hypot(lx - x, ls - s - by))) + Math.abs(by) * .3; if (far > 1.5 && far < most) { most = far; best = [x, s + by]; } }
    if (best) { const [x, q] = best; hold(x, q, .9); charges.push({ p: [r2(x), on(x, q, .07), r2(-q)], show, tilt: lieOf(x, q), ...(nitro ? { kind: 'nitro' as const } : {}) }); }
  }
  extra.push({ id: 29, p: [0, 0, r2(-(FOOT + MOUTH) / 2)], s: [80, 500], charges, fuse: 1, ripple: .25, blast: 1.6, shove: 0 });

  // ------------------------------------------------------------------------------------------------ what grows
  const plant = (dkind: string, of: number, side: number, s: number, out: number, r: number, high: number, more: Extra = {}, sunk = .13): void => {
    const x = side * (edgeAt(side, s) + out); if (room(x, s, r * .8) && free(x, s, r * .9, high)) set(dkind, x, s, { vr: pick(of), w: r2(roll(.85, 1.15)), yaw: any(), y: on(x, s, -sunk), ...more });
  };
  /** Where the water lies open: before the pipe and its hut, and round the wagon in the pit. */
  const open = (x: number, s: number): boolean => { const world = x + bendAt(s), d = s - DROWNED.s; return s > POND.s - 17 && s < POND.s + 3 && world > POND.x[0] && world < POND.x[1] || d > -4 && d < 24 && Math.abs(world - DROWNED.x - DROWNED.slant * d) < 4.5; };
  /** Rushes in stands, and lilies in the gaps between them. */
  const marsh = (x: number, s: number, tall: number): void => {
    const thick = noise(x * .21 + 40, s * .17) + .5 * noise(x * .6, s * .5); if (!room(x, s, .8) || Math.abs(floorAt(s - 1.5) - floorAt(s + 1.5)) > .02) return;
    if (!open(x, s) && thick > -.02 && free(x, s, .9, 1.9 * tall)) set('groverush', x, s, { vr: thick > .3 ? 1 : pick(2) * 2, w: r2(roll(.85, 1.15) * tall), y: on(x, s, -.03), yaw: any() }); else if (roll() < .4 && ground(x, s) < floorAt(s) - .04) set('grovelily', x, s, { vr: roll() < .72 ? 0 : 1, w: r2(roll(.9, 1.5)), y: on(x, s, .02), yaw: any() });
  };
  /** 1 in the yard, next to nothing before the mountain. */
  const lush = (s: number): number => 1 - .92 * smooth((s - FOOT) / 720), dry = (s: number): boolean => { const place = placeAt(s); return place !== 'mire' && place !== 'pond' && place !== 'wood'; };
  for (const side of [-1, 1]) {
    // The edge of the jungle, far enough back to be only that: a black line with leaves in it. After the pond there is none. (`kept`: nor is there
    // any before the crane, the shed and the pipe.)
    const kept = (s: number): boolean => side < 0 ? s > S(12) && s < S(76) || s > POND.s - 34 && s < POND.s + 4 : s > PLACE.store[0] - 2 && s < after(12, 34);
    for (let s = FOOT + 2; s < PLACE.burnt[0] - 4; s += roll(7, 10)) { const place = placeAt(s), x = side * (edgeAt(side, s) + (place === 'works' ? roll(12, 15) : place === 'store' ? roll(13, 16) : roll(17, 20))); if (!kept(s) && room(x, s, 4)) set('grovewall', x, s, { vr: pick(3), w: r2(roll(.85, 1.15)), y: on(x, s, -.7), yaw: toHim(side, Math.round(roll(-22, 14))) }); }
    // Trees with leaves on them, as far as the loading floor; from there on they are dead.
    for (let s = FOOT + 4, i = 0; s < PLACE.pond[0]; s += roll(8, 13), i++) { if (!dry(s) || kept(s)) continue; const out = s < S(62) ? roll(11, 13) : roll(8, 12); if (i % 3 === 2) plant('grovebamboo', 4, side, s, out, 2.4, 9, { yaw: Math.round(180 + roll(-30, 30)) }); else plant('groverubber', 2, side, s, out, 1.6, 12); }
    for (let s = PLACE.burnt[0] - 3; s < PLACE.burnt[1] - 8; s += roll(3.4, 5.4)) { const vr = roll() < .62 ? 2 : pick(2); plant('grovedead', 1, side, s, roll(4.2, 15), 1.7, 9, { vr, w: r2(roll(.75, 1.2)) }, .1); }
    // THE WOOD IN THE WATER: great trees on both sides of the long line, none nearer to its middle than ten metres, for the lens goes there; and so
    // tall that nobody sees the top of one.
    for (let s = PLACE.wood[0] + 3; s < FIELDS[15].to - 2; s += roll(6, 8.2)) for (const [back, wide] of [[0, 3.4], [5.6, 8]]) { const w = r2(back ? roll(1.4, 1.7) : roll(1.15, 1.45)), x = side * (Math.max(9.3 + 2.4 * w, edgeAt(side, s) + 1.6) + back + roll(0, wide)); if (free(x, s, 1.6, 13) && room(x, s, 1.7)) { set('grovetall', x, s, { vr: pick(3), w, yaw: any(), y: r2(Math.min(floorAt(s) - .1, ground(x, s)) - .3) }); hold(x, s, 1.8); } }
    for (const [[a, b], rows, tall] of [[PLACE.mire, 4, 1.35], [PLACE.pond, 5, 1.55], [PLACE.wood, 1, 1.1]] as const) for (let s = a + 4; s < b - 2; s += 2.6) for (let row = 0; row < rows; row++) marsh(side * (halfAt(s) + 2.9 + row * 2.4 + roll(-1.1, 1.1)), s + roll(-1.2, 1.2), tall);
    // Ferns, coarse grass, elephant ears: on what has burnt only the grass has come again, and in the rock there is hardly anything else.
    for (let s = FOOT + 1; s < MOUTH - 6; s += roll(1.3, 2.6)) {
      if (!dry(s) || roll() > lush(s)) continue; const kind = roll();
      if (kind < .4 || placeAt(s) === 'burnt' || s > PLACE.cut[0] && kind < .85) plant('grovereed', 4, side, s, roll(.8, 8), .5, 2.4, { w: r2(roll(.7, 1.1)) }); else if (kind < .68 || s > PLACE.cut[0]) plant('grovefern', 4, side, s, roll(.6, 5), .5, 1); else if (kind < .84) plant('grovetaro', 4, side, s, roll(.8, 4), .6, 1.7); else if (s < PLACE.store[1]) plant('grovebanana', 4, side, s, roll(3, 7), 1.2, 4.4);
    }
    // And flat on the floor of the camps, beside where he runs: dead leaves, a creeper, a low plant.
    for (let s = FOOT + 3; s < MOUTH - 10; s += roll(3, 6)) { const half = halfAt(s), x = side * roll(Math.min(4.8, half - .8), half - .1), kind = roll(), green = s < PLACE.burnt[0]; if (campAt(s) < .95 || roll() < .5 - .5 * lush(s) || !room(x, s, .8)) continue; if (kind < .3 && green) set('groveshoot', x, s, { vr: pick(4), yaw: any(), y: r2(floorAt(s) - .02) }); else if (kind < .75) set('grovelitter', x, s, { vr: pick(4), yaw: any(), y: r2(floorAt(s) + .01) }); else if (green) set('grovecreeper', x, s, { vr: pick(3), yaw: any(), w: .8, y: r2(floorAt(s) - .02) }); }
  }
}

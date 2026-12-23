// 3. The keystone hall: the boulder plugs the round gate behind you.
import { Body, PAL, loc, lbox, crates, fruitLine, column, wings, pebble, gateZone } from '../parts.mjs';
import { shade, hash, range, n2, lerp } from '../kit.mjs';
import { GATE_A } from './stair.mjs';

/** A front wall with a doorway inside a round socket as wide as the boulder. */
export function gatehouse(c, name, s, { half = 4.6, top = 6.4, width = 34, height = 26, depth = 4, color = PAL.stone, trim = PAL.brick, y, socket = 8.6, solid = true, back = false } = {}) {
  const b = new Body(name, { color }), y0 = y ?? c.y(s), f = back ? 0 : 0, rows = Math.round(height / 2.2), cols = Math.round(width / 3.1), bw = width / cols, bh = height / rows;
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    const x = (k + .5 - cols / 2) * bw, yy = (r + .5) * bh, inDoor = Math.abs(x) < half + bw * .45 && yy < top + bh * .3; if (inDoor) continue;
    const d = Math.hypot(x, yy - socket) / socket, inset = d < 1.02 ? 1.5 : d < 1.32 ? -.7 : 0; // the socket sits back, its ring stands proud
    lbox(b, c, s, [x, y0 + yy, depth / 2 + inset], [bw - .05, bh - .05, depth - inset], d >= 1.02 && d < 1.32 ? shade(trim, (hash(name, r, k) - .5) * .12) : shade(color, (hash(name, r, k) - .5) * .13 - (d < 1.02 ? .12 : 0)));
  }
  // The joints between the blocks stay visible, but no daylight comes through them.
  { const T = depth - .56, t = .3, dark = shade(color, -.45), H = rows * bh - .1, W = width / 2 - .1; for (const e of [-1, 1]) lbox(b, c, s, [e * (half + 1 + W) / 2, y0 + H / 2, T], [W - half - 1, H, t], dark); lbox(b, c, s, [0, y0 + (top + 1 + H) / 2, T], [half * 2 + 2, H - top - 1, t], dark); }
  // The doorway's own plumb cheeks and lintel are what a rider meets.
  for (const e of [-1, 1]) lbox(b, c, s, [e * (half + 1.1), y0 + top / 2, depth / 2 + .5], [2.2, top, depth - 1], shade(color, -.1)); lbox(b, c, s, [0, y0 + top + 1.1, depth / 2 + .5], [half * 2 + 4.4, 2.2, depth - 1], shade(trim, .06));
  c.put(b.emit({ solid }));
}
export function refugeDoor(c, s, name, { w = 9.2 } = {}) {
  const y = c.y(s); c.put({ t: 'tumblezone', checkpointTrip: true, p: c.p(s + .4, 0, 5.8), s: [w, 12, 1.4], yaw: c.yaw(s), nm: `${name}: board trip` });
  c.put({ t: 'platform', p: c.p(s + .4, 0, .11), s: [w, .22, .9], yaw: c.yaw(s), tex: 'solid', color: PAL.stone, edgeGrinding: false, nm: `${name}: sill` });
}
const A = GATE_A, B = GATE_A + 46;
export const HALL_END = B;
export const keystone = {
  key: 'keystone', name: 'The keystone hall',
  layout({ plan, relief }) { plan.go(B - plan.length); relief.to(B, -.6); },
  build({ c, shots, guide, act }) {
    gatehouse(c, 'Keystone gate', A, { height: 28, width: 40 }); refugeDoor(c, A, 'Keystone hall'); wings(c, 'Gate wing', A, { from: 10.3, len: 15, color: PAL.stone });
    c.ground('Hall floor', A, B, { w: 13.4, color: PAL.tealPale, depth: 8, rims: [0, 0] });
    for (const e of [-1, 1]) c.wall('Hall wall', A + 3, B - 1, { u: e * 6.7, side: e, thick: 2, h: 8.4, color: e < 0 ? PAL.tealDark : shade(PAL.tealDark, -.06), chunk: 48 });
    // Ribs, and a roof with openings that let the light down.
    const ribs = new Body('Hall ribs', { color: PAL.tealPale }); for (let s = A + 6; s < B - 2; s += 8) { for (const e of [-1, 1]) lbox(ribs, c, s, [e * 6.35, c.y(s) + 4.2, 0], [.7, 8.6, 1.1], shade(PAL.tealPale, -.06)); lbox(ribs, c, s, [0, c.y(s) + 8.7, 0], [13.6, 1, 1.2]); } c.put(ribs.emit({}));
    const roof = new Body('Hall roof', { color: PAL.tealDark }); for (let s = A + 6; s < B - 8; s += 8) { const open = Math.round((s - A) / 8) % 2 === 0; if (open) { for (const e of [-1, 1]) lbox(roof, c, s + 4, [e * 5.2, c.y(s) + 9.3, 0], [4.6, .8, 6.9]); } else lbox(roof, c, s + 4, [0, c.y(s) + 9.3, 0], [15, .8, 6.9]); } lbox(roof, c, A + 4.4, [0, c.y(A) + 9.3, 0], [15, .8, 3]); lbox(roof, c, B - 1.4, [0, c.y(B) + 9.3, 0], [15, .8, 3.4]); c.put(roof.emit({}));
    for (const [s, e] of [[A + 18, -1], [A + 34, 1]]) { const p = loc(c, s, e * 5.3, c.y(s)); c.put(column('Lamp stand', p, 2.2, .35, PAL.cream, { sides: 6, cap: true }).emit({ solid: true })); const l = new Body('Lamp', { color: PAL.lamp }); l.box([p[0], p[1] + 2.6, p[2]], [.55, .6, .55]); c.put(l.emit({ emissive: '#ff9a3c' })); }
    c.put({ t: 'checkpoint', p: c.p(A + 28, 0), yaw: c.yaw(A + 28), nm: 'Keystone hall checkpoint' }); // far enough on that the box does not hide him while he picks himself up
    act(A + 25.2, 'spin');
    // A chip off it gets in where it cannot.
    pebble(c, 'Little stone, the first', [A + 1, 2.6], [A + 16.5, 3.4], { zone: gateZone(c, A + 8, 9, 8, 2), delay: .9, seconds: 1.7, r: .55 });
    crates(c, A + 34, -4.6, [[0, 0], [1, 0], [0, 0, 1], [0, 1]]); crates(c, A + 28, 4.6, [[0, 0], [1, 0], [2, 0]]);
    guide([[A + 24, 0], [B, 0]], { from: A + 27, to: B - 2 });
    wings(c, 'Hall wing', B - .4, { from: 6.5, len: 5.4, n: 2, color: PAL.tealPale, solidOnly: true, high: 1.5 });
    c.bound(A + 3, B - .3, { narrow: [[A, B, 0, 5.5]] }); // past the ribs
    shots.push({ s: A - 12, distance: 20, height: 4.8, fov: 54, lead: 0, lift: 2.6 }, { s: A + 3, distance: 14, height: 4, fov: 52, lead: 1, lift: 2.2 }, { s: A + 26, distance: 13.5, height: 4.2, fov: 50, lead: 2, lift: 1.8 }, { s: B - 6, distance: 15, height: 4.2, fov: 52, lead: 1, lift: 2.2 });
  },
};

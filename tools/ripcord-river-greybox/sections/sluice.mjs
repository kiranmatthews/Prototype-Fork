// 8. The sluice house: three gates drop behind the board, one after another. No stopping unless he wants to.
import { Body, PAL, loc, lbox, crates, gateZone, passage, wings } from '../parts.mjs';
import { shade, hash, range, lerp, n2 } from '../kit.mjs';
import { GATE_C } from './aqueduct.mjs';
import { gatehouse } from './keystone.mjs';

const A = GATE_C, B = A + 62, STEEL = '#58788c', PALE = '#a9bfca', RUST = '#d9793a';
export const SLUICE_END = B;
export const sluice = {
  key: 'sluice', name: 'The sluice house',
  layout({ plan, relief }) { plan.go(B - plan.length); relief.to(B, -1.6); },
  build(ctx) {
    const { c, shots, shelters, releases, paces, guide } = ctx;
    gatehouse(c, 'Sluice gatehouse', A, { height: 27, width: 40, color: STEEL, trim: PALE });
    c.ground('Sluice floor', A, B, { w: 13.6, color: PALE, depth: 9, cols: 2 });
    for (const e of [-1, 1]) c.wall('Sluice wall', A + 4, B - 2, { u: s => e * 6.8, side: e, thick: 2.2, h: 9.4, color: shade(STEEL, e * .04), chunk: 60 });
    // The gates hang with their teeth showing, and go down as soon as he is through.
    const stops = [A + 5, A + 24, A + 43]; for (const [i, s] of stops.entries()) {
      const y = c.y(s), g = new Body('Sluice gate', { color: RUST }); for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) lbox(g, c, s, [-3.42 + k * 2.28, y + .75 + r * 1.62, 0], [2.24, 1.58, .7], shade(r % 2 ? RUST : STEEL, (hash('gt', i, r, k) - .5) * .12)); for (let k = 0; k < 5; k++) lbox(g, c, s, [-3.9 + k * 1.95, y + 3.2, .5], [.3, 6.5, .34], shade(PALE, -.2));
      c.put(g.emit({ solid: true, cue: { by: 'runner', zone: gateZone(c, s + 3.4, 13, 12, 2, y + 4), delay: 0, seconds: .3, ease: 'fall', quake: .55, dust: 2.4, from: { move: [0, 5.9, 0] } } }));
      if (i) { const f = new Body('Gate frame', { color: STEEL }); for (const e of [-1, 1]) lbox(f, c, s, [e * 5.75, y + 4.6, 0], [2.2, 9.6, 2.4], shade(STEEL, -.08)); lbox(f, c, s, [0, y + 7.6, 1.05], [9.4, 3.4, .5], STEEL); lbox(f, c, s, [0, y + 7.6, -1.05], [9.4, 3.4, .5], STEEL); c.put(f.emit({ solid: true })); }
      for (const e of [-1, 1]) { const o = loc(c, s, e * 6.2, y + 7.4, 3.2).map(n2), w = new Body('Gate gear', { color: PALE }), yaw = c.yaw(s); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; const p = loc(c, s, e * 6.2, y + 7.4 + Math.sin(a) * 1.5, 3.2 + Math.cos(a) * 1.5); w.box(p, [.5, .5, .5], yaw, k % 2 ? PALE : RUST, { tilt: 0 }); } w.box(o, [.4, 2.6, 2.6], yaw, shade(PALE, -.15)); c.put(w.emit({ origin: o, solid: false, turning: { axis: [1, 0, 0], speed: e * 70 } })); }
    }
    wings(c, 'Sluice wing', A, { from: 6.9, len: 8, n: 3, color: PALE }); for (const s of [A + 22.8, A + 41.8, B - 3.4]) wings(c, 'Hall wing', s, { from: 6.6, len: 5.6, n: 2, color: shade(PALE, -.08), solidOnly: true, high: 1.6 });
    const roof = new Body('Sluice roof', { color: STEEL }); for (let s = A + 5; s < B - 6; s += 9.5) { lbox(roof, c, s + 2.2, [0, c.y(s) + 10, 0], [16, .9, 4.6], shade(STEEL, -.1)); for (const e of [-1, 1]) lbox(roof, c, s + 6.9, [e * 5.8, c.y(s) + 10, 0], [4.4, .9, 4.8], shade(STEEL, -.04)); } c.put(roof.emit({}));
    c.put({ t: 'checkpoint', p: c.p(A + 33, 0), yaw: c.yaw(A + 33), nm: 'Sluice house checkpoint' });
    c.put({ t: 'bonusplatform', p: c.p(A + 36, -4.7), to: c.p(A + 40, -2.4, .1), yaw: c.yaw(A + 36), nm: 'Sluice house bonus' });
    crates(c, A + 15, 5, [[0, 0], [1, 0], [0, 0, 1]]); crates(c, A + 50, -5, [[0, 0], [1, 0], [2, 0], [1, 0, 1]]);
    guide([[A + 6, 0], [B + 6, 0]], { from: A + 9, to: B - 4, skip: s => Math.abs(s - A - 33) < 3 });
    shelters.push({ entry: A, exit: B }); paces[4] = 23.9;
    shots.push({ s: A - 12, distance: 19, height: 4.6, fov: 54, lead: 0, lift: 2.6 }, { s: A + 2, distance: 15, height: 3.9, fov: 54, lead: 1, lift: 2.4 }, { s: A + 46, distance: 15, height: 3.9, fov: 54, lead: 1, lift: 2.4 }, { s: B - 5, distance: 17, height: 4.4, fov: 56, lead: 0, lift: 3 });
  },
};

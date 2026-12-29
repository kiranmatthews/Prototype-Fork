// The standard parts of Rolling Bones: pins, racks, things to hop, doors, lenses.
import { Body, range, clamp, lerp, smooth, hash, shade, mix, n2 } from './kit.mjs';
import { PAL, loc, lbox, lip, hopBars, chevrons } from './parts.mjs';

/** Lenses. storm: looks up over the rider, so that the bowler stands in the picture above the road. crane: from above, both lanes. */
export const LENS = {
  storm: { distance: 44, height: 10, fov: 60, lead: 8, lift: 5 },
  back: { distance: 46, height: 11, fov: 56, lead: 7, lift: 3 },
  crane: { distance: 48, height: 23, fov: 52, lead: 14, lift: 1.5 },
  side: { distance: 62, height: 7, fov: 43, orbit: -90, lead: 0, lift: 10 },
  head: { distance: 48, height: 11.5, fov: 50, lead: 6, lift: 3 },
  gate: { distance: 30, height: 5.2, fov: 50, lead: 0, lift: 3 },
};

/** A small lamp on a post beside the road, with the pool of light it throws. `out`: the stone blows it out as it comes by. `on`: it is dark until the rider comes by (`at`: from that station). */
export function lamp(c, name, s, u, { h = 2.2, r = .3, pool = 2.6, out = false, on = false, at = s, color = PAL.lamp, post = PAL.slateDark, y } = {}) {
  const y0 = y ?? c.y(s, u), [x, , z] = loc(c, s, u, 0), p = new Body(`${name}: post`, { color: post }), l = new Body(name, { color }), g = new Body(`${name}: light on the road`, { color: mixed(c, color) }); p.drum([x, y0 - .2, z], .16, .1, h + .1, 5, post); c.put(p.emit({ solid: false }));
  l.box([x, y0 + h + r, z], [r * 1.5, r * 2, r * 1.5], c.yaw(s) + 45, color); if (pool) { const e = Math.sign(u) || 1, v = u - e * pool * .75, ring = Array.from({ length: 12 }, (_, k) => { const a = k * Math.PI / 6, q = s + Math.cos(a) * pool, w = v + Math.sin(a) * pool; return loc(c, q, w, (y ?? c.y(q, w)) + .035); }); g.add(ring, Array.from({ length: 10 }, (_, k) => [0, k + 2, k + 1]).flat(), mixed(c, color)); }
  const still = { seconds: .05, ease: 'linear', quake: 0, dust: 0 }, cue = out ? { by: 'boulder', zone: [...loc(c, s, 0, y0 + 6), 44, 24, 2, c.yaw(s)], ...still, to: { move: [0, -.04, 0] }, gone: true } : on ? { by: 'runner', zone: [...loc(c, at, 0, y0 + 6), 44, 30, 1, c.yaw(at)], ...still, from: { move: [0, -.04, 0] }, hidden: true } : undefined;
  c.put(l.emit({ solid: false, castShadow: false, emissive: color, ...(cue ? { cue } : {}) })); if (pool) c.put(g.emit({ solid: false, castShadow: false, emissive: shade(color, -.72), depthBias: -1, ...(cue ? { cue } : {}) }));
}
const mixed = (c, color) => mix(PAL.bone, color, .55);
/** Two coals that burn by themselves: his eyes, where they stay lit in the dark. `cue` makes them appear, or go. */
export function coals(c, name, spots, r = 1.3, cue) { const b = new Body(name, { color: PAL.fire }); for (const p of spots) b.blob(p, [r, r * .9, r], PAL.fire, name, .05); c.put(b.emit({ solid: false, castShadow: false, fog: false, emissive: '#ff8a2e', ...(cue ? { cue: { seconds: .05, ease: 'linear', quake: 0, dust: 0, ...cue } } : {}) })); }

/** White edge: a ledge that he simply rides off. */
export const ledge = (c, s, u0, u1, name = 'White edge') => { c.note('drop', `${name} ${Math.round(s)}`, s, s, u0, u1); return lip(c, name, s, u0, u1, PAL.white, .5); };
/** Bars and a red edge before a gap: he lets go of Jump at the last bar. */
export const gapMarks = (c, name, s, u0, u1) => { (c.jumps ??= []).push({ s, u0, u1, gap: true }); c.note('lip', `${name} ${Math.round(s)}`, s, s + 6, u0, u1, { m: [s - 22, s - 15, s - 8], mu: (u0 + u1) / 2 }); hopBars(c, name, s, u0, u1, { at: [22, 15, 8] }); lip(c, `${name}, edge`, s, u0, u1, PAL.warn, .6); };

/** Something low across the way, to hop: `h` high, `d` deep, its near face at `s`. Red edge on top, bars before it. The boulder breaks it. */
export function hop(c, name, s, u0, u1, { h = .8, d = 1, color = PAL.slate, bars = true, burst = 13, n = Math.max(2, Math.round((u1 - u0) / 2.4)), y, cue, seed = name } = {}) {
  const b = new Body(name, { color }), w = (u1 - u0) / n; (c.jumps ??= []).push({ s, u0, u1, h, d }); c.note(h > 1.3 ? 'block' : 'hop', `${name} ${Math.round(s)}`, s, s + d, u0, u1, { h, ...(bars ? { m: [s - 22, s - 15, s - 8], mu: (u0 + u1) / 2 } : {}) });
  for (let k = 0; k < n; k++) { const u = u0 + (k + .5) * w; c.block(b, s + d / 2, u, [w - .04, h, d], { color: shade(color, (hash(seed, k) - .5) * .14), y: y ? y(s, u) : undefined }); }
  c.put(b.emit({ solid: true, cue: cue ?? { by: 'boulder', burst, quake: .1, dust: 1 } }));
  const top = new Body(`${name}: red edge`, { color: PAL.warn }); for (let k = 0; k < n; k++) { const u = u0 + (k + .5) * w, y0 = (y ? y(s, u) : c.y(s, u)) + h; lbox(top, c, s, [u, y0 + .03, .16], [w, .07, .34], PAL.warn); lbox(top, c, s, [u, y0 - .16, -.03], [w, .3, .06], PAL.warn); }
  c.put(top.emit({ solid: false, castShadow: false, emissive: shade(PAL.warn, -.3), cue: cue ? { ...cue, quake: 0, dust: 0 } : { by: 'boulder', burst: burst * .8, quake: 0, dust: 0 } }));
  if (bars) hopBars(c, name, s, u0, u1, { at: [22, 15, 8] });
}

/** Standing stones shaped like pins: a belly, a neck with a dark ring, a head. `spots`: [s, u] each. One body, so that the ball takes all of them in one blow. */
export function pins(c, name, spots, { h = 3.2, color = PAL.ivory, ring = PAL.ember, burst = 24, quake = .35, dust = 3, solid = true, cue, y } = {}) {
  const b = new Body(name, { color }), k = h / 3.2;
  for (const [i, [s, u]] of spots.entries()) { if (solid) c.note('block', `${name} ${i}`, s - .8 * k, s + .8 * k, u - .8 * k, u + .8 * k, { h }); const y0 = (y ? y(s, u) : c.y(s, u)) - .25, tone = shade(color, (hash(name, i) - .5) * .1), [x, , z] = loc(c, s, u, 0), D = (a, e, r0, r1, col = tone) => b.drum([x, y0 + a * k, z], r0 * k, r1 * k, (e - a) * k - .02, 6, col, { turn: hash(name, i, 't') });
    D(0, 1.25, .52, .78); D(1.25, 2.3, .78, .37); D(2.3, 2.55, .4, .4, ring); D(2.55, 3.05, .37, .5); D(3.05, 3.45, .5, .26); }
  c.put(b.emit({ solid, cue: cue ?? { by: 'boulder', burst, quake, dust } })); return b;
}
/** A rack of pins in a triangle: `rows` 4 makes ten, 3 makes six. Its point is towards whoever comes. `s` is the first pin, `u` its middle. */
export const rackSpots = (s, u, rows = 4, across = 3.1, along = 2.9) => Array.from({ length: rows }, (_, r) => Array.from({ length: r + 1 }, (_, k) => [s + r * along, u + (k - r / 2) * across])).flat();
/** The arrows of a lane, in a V. */
export function laneArrows(c, name, s, { step = 1.6, size = 1.2, n = 3, back = 1.4, color = PAL.safe } = {}) { const tri = (q, u) => [[q - size, u - size * .5], [q, u], [q - size, u + size * .5]]; const list = [tri(s, 0)]; for (let k = 1; k <= n; k++) for (const e of [-1, 1]) list.push(tri(s - k * back, e * k * step)); c.decal(name, list, color, { extra: { depthBias: -1 } }); }

/** A wall across the way with a door in it: `w` wide and `h` high, straight cheeks. Whoever is through it is safe. `size`: [width, height] of the wall. */
export function door(c, name, s, { w = 12, h = 15, size = [44, 26], depth = 4, color = PAL.slate, trim = PAL.boneDark, y, solid = true, lamp } = {}) {
  const b = new Body(name, { color }), y0 = y ?? c.y(s, 0), [W, H] = size, cols = Math.round(W / 3.4), rows = Math.round(H / 2.6), bw = W / cols, bh = H / rows, half = w / 2;
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) { const x = (k + .5 - cols / 2) * bw, yy = (r + .5) * bh - 1; if (Math.abs(x) < half + bw * .4 && yy < h + bh * .4) continue; lbox(b, c, s, [x, y0 + yy, depth / 2 + .25 * hash(name, 'd', r, k)], [bw - .06, bh - .06, depth], shade(color, (hash(name, r, k) - .5) * .16)); }
  const T = depth - .3, dark = shade(color, -.5); for (const e of [-1, 1]) lbox(b, c, s, [e * (half + 1 + W / 2) / 2, y0 + H / 2 - 1, T], [W / 2 - half - 1, H - .2, .3], dark); lbox(b, c, s, [0, y0 + (h + H) / 2, T], [w + 2, H - h - 1.2, .3], dark);
  for (const e of [-1, 1]) lbox(b, c, s, [e * (half + .9), y0 + h / 2 - .5, depth / 2], [1.8, h + 1, depth + .7], shade(trim, e * .03)); lbox(b, c, s, [0, y0 + h + .9, depth / 2], [w + 3.6, 1.8, depth + .7], shade(trim, .05));
  c.put(b.emit({ solid })); if (lamp) { const l = new Body(`${name}: lamp`, { color: lamp }); lbox(l, c, s, [0, y0 + h + 3, -.4], [1.6, 1.6, .5], lamp); c.put(l.emit({ emissive: lamp, castShadow: false })); }
}
/** The sill of a refuge takes the board: he arrives on foot. */
export const boardTrip = (c, s, name, w = 12) => c.put({ t: 'tumblezone', checkpointTrip: true, p: c.p(s + .4, 0, 5.8), s: [w, 12, 1.4], yaw: c.yaw(s), nm: `${name}: board trip` });
export { PAL, loc, lbox, lip, hopBars, chevrons, range, clamp, lerp, smooth, n2 };

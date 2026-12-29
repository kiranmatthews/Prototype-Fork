// What is only looked at: the sea, the rocks, the far coast and the legs under the decks. All of it plain coloured shapes,
// none of it solid. It tells him where he is and how high. What belongs to one machine is drawn beside it (sections/*.mjs).
import { Body, C, n2, rad, range, shade } from './course.mjs';
import { hash } from '../ripcord-river-greybox/kit.mjs';

/** Nothing here is ever stood on, bumped into or ridden. */
const SEEN = { scenerySolid: false, edgeGrinding: false };
const show = (c, body, extra = {}) => c.put(body.emit({ castShadow: false, ...SEEN, ...extra }));

/** One flat sea under everything, drawn without light so that the decks throw no shadows that look like sunken platforms, with
 * short streaks of lighter swell on it: without them it is a wall of colour and nobody can judge how high he is. */
export function sea(c, { margin = 420, every = 38, reach = 210 } = {}) {
  const P = range(0, c.plan.length, 20).map(s => c.plan.world(s)), xs = P.map(p => p[0]), zs = P.map(p => p[1]);
  const x0 = Math.min(...xs) - margin, x1 = Math.max(...xs) + margin, z0 = Math.min(...zs) - margin, z1 = Math.max(...zs) + margin, [ox, oz] = [Math.round((x0 + x1) / 2), Math.round((z0 + z1) / 2)];
  c.put({ t: 'mesh', nm: 'Sea', p: [ox, 0, oz], vertices: [x0 - ox, 0, z1 - oz, x1 - ox, 0, z1 - oz, x1 - ox, 0, z0 - oz, x0 - ox, 0, z0 - oz].map(n2), indices: [0, 1, 2, 0, 2, 3], tex: 'solid', color: '#000000', emissive: C.sea, solid: false, castShadow: false, ...SEEN });
  let v = [], i = []; const flush = () => { if (v.length) c.put({ t: 'mesh', nm: 'Swell', p: [ox, .4, oz], vertices: v, indices: i, tex: 'solid', color: '#000000', emissive: C.swell, solid: false, castShadow: false, doubleSided: true, ...SEEN }); v = []; i = []; };
  for (let x = x0; x < x1; x += every) for (let z = z0; z < z1; z += every) {
    const X = x + hash(x, z, 'x') * every, Z = z + hash(x, z, 'z') * every; if (!P.some(p => Math.abs(p[0] - X) < reach && Math.abs(p[1] - Z) < reach)) continue; // (only where he ever looks down)
    const l = 3 + hash(x, z, 'l') * 8, w = .25 + hash(x, z, 'w') * .55, a = .5 + (hash(x, z, 'a') - .5) * .5, k = v.length / 3; if (k + 4 > 4000) { flush(); }
    const n = v.length / 3; for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) v.push(n2(X - ox + Math.cos(a) * l * e - Math.sin(a) * w * f), 0, n2(Z - oz + Math.sin(a) * l * e + Math.cos(a) * w * f)); i.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  flush();
}
/** A sea stack or a headland, drawn into a body: a rough many-sided block, wider at its foot, with a green cap when it is broad enough. */
export function rock(b, x, z, r, h, { seed = x * 7 + z, cap = r > 7, foot = -3, colour = C.rock, foam = true } = {}) {
  const n = r > 14 ? 11 : 8, ring = (k, j) => Array.from({ length: n }, (_, i) => { const a = i * Math.PI * 2 / n + hash(seed, 't') * 3, q = r * k * (.82 + .36 * hash(seed, i, j)); return [x + Math.cos(a) * q, z + Math.sin(a) * q]; });
  const layers = [[1.25, foot], [1.02, h * .34], [.86, h * .72], [.7, h]], rings = layers.map(([k], l) => ring(k, l));
  for (let l = 0; l < 3; l++) { const v = [...rings[l].map(([p, q]) => [p, layers[l][1], q]), ...rings[l + 1].map(([p, q]) => [p, layers[l + 1][1], q])], i = []; for (let k = 0; k < n; k++) { const m = (k + 1) % n; i.push(k, n + m, m, k, n + k, n + m); } b.add(v, i, l === 1 ? colour : shade(colour, l ? .08 : -.2)); }
  const v = rings[3].map(([p, q]) => [p, h, q]), i = []; for (let k = 1; k < n - 1; k++) i.push(0, k + 1, k); b.add(v, i, cap ? C.grass : shade(colour, .16));
  if (!foam) return b;
  const w = ring(1.42, 'f'), u = ring(1.2, 0), fv = [...u.map(([p, q]) => [p, .12, q]), ...w.map(([p, q]) => [p, .12, q])], fi = []; for (let k = 0; k < n; k++) { const m = (k + 1) % n; fi.push(k, m, n + m, k, n + m, n + k); }
  return b.add(fv, fi, C.foam); // where it stands in the water
}
/** Sea stacks on both sides of the way, clear of every reach of it: they go by, and tell how fast and how high he is. */
export function stacks(c, { every = 44, near = 43, far = 96, low = 4, high = 20, stretch = 176 } = {}) {
  const lane = range(0, c.plan.length, 6).map(s => c.plan.world(s));
  for (let from = 0; from < c.plan.length; from += stretch) { const b = new Body('Sea stacks', { group: c.group });
    for (let s = from; s < Math.min(from + stretch, c.plan.length); s += every) for (const e of [-1, 1]) { if (hash(s, e, 'skip') < .3) continue;
      const u = e * (near + hash(s, e, 'u') * (far - near)), [x, z] = c.plan.world(s + hash(s, e, 'd') * every * .6, u), r = 3.6 + hash(s, e, 'r') ** 2 * 9.5;
      if (lane.some(([px, pz]) => Math.hypot(px - x, pz - z) < near - 4 + r * .6)) continue;
      rock(b, n2(x), n2(z), r, low + hash(s, e, 'h') * (high - low) + r * .4); }
    if (b.parts.length) show(c, b); }
}
/** The land the coast belongs to: green hills far off to the west and behind the harbour, half lost in the haze, with open sea to the east. */
export function land(c) {
  const P = range(0, c.plan.length, 20).map(s => c.plan.world(s)), x0 = Math.min(...P.map(p => p[0])), x1 = Math.max(...P.map(p => p[0])), z0 = Math.min(...P.map(p => p[1])), z1 = Math.max(...P.map(p => p[1])), at = [];
  for (let z = z1 + 260; z > z0 - 420; z -= 118) at.push([x0 - 330 - hash(z, 'x') * 170, z + hash(z, 'z') * 50, 78 + hash(z, 'r') * 92, 34 + hash(z, 'h') * 74]);
  for (let x = x0 - 160; x < x1 + 420; x += 132) at.push([x + hash(x, 'x') * 60, z0 - 420 - hash(x, 'z') * 190, 84 + hash(x, 'r') * 90, 40 + hash(x, 'h') * 84]);
  for (const [x, z, r, h] of [[x1 + 430, z0 * .24, 62, 40], [x1 + 520, z0 * .3, 44, 26], [x1 + 470, z0 * .66, 80, 54]]) at.push([x, z, r, h]); // (three islands out at sea)
  for (let i = 0; i < at.length; i += 6) { const b = new Body('Far coast', { group: c.group }); for (const [x, z, r, h] of at.slice(i, i + 6)) rock(b, x, z, r, h, { cap: true, colour: C.rock2, foot: -4 }); show(c, b); }
}
/** Legs under every still deck and every slide, down into the sea, so that nothing floats and the eye has something to measure the height by. A
 * small deck stands on one: four would fill the picture before it.
 * None where another floor lies below. */
export function trestles(c, { colour = C.rock2, every = 15 } = {}) {
  const laneAt = [...c.lane].sort((p, q) => p[0] - q[0]), height = s => { const i = laneAt.findIndex(q => q[0] >= s); if (i < 1) return laneAt.at(i < 0 ? -1 : 0)[1]; const [a, h] = laneAt[i - 1], [b, k] = laneAt[i]; return b - a < .01 ? k : h + (k - h) * (s - a) / (b - a); };
  const way = range(0, c.plan.length, 2).map(s => [...c.plan.world(s), height(s)]), nets = c.out.filter(q => q.t === 'trampoline' || q.t === 'mover' && q.bounce);
  const free = (x, z, y) => !way.some(([px, pz, h]) => h < y - 4 && Math.hypot(px - x, pz - z) < 8) && !nets.some(q => q.p[1] < y - 3 && Math.abs(q.p[0] - x) < q.s[0] / 2 + 2 && Math.abs(q.p[2] - z) < q.s[2] / 2 + 2);
  const legs = new Map(), body = s => { const i = Math.max(0, c.sections.filter(q => q.s <= s + .01).length - 1), id = c.sections[i]?.name ?? 'part'; if (!legs.has(id)) legs.set(id, new Body(`${id} · legs`, { group: c.group })); return legs.get(id); };
  const leg = (s, u, y, r) => { const [x, z] = c.plan.world(s, u); if (y < 3 || !free(x, z, y)) return; body(s).drum([x, -5, z], r * 1.5, r, y + 5, 6, colour); };
  for (const { a, b, u, wide, under } of c.floors) { if (wide < 4 || b - a < 4) continue; if (wide <= 10 && b - a <= 10) { leg((a + b) / 2, u, under - .02, .5); continue; } const w = wide / 2 - .9, n = Math.max(1, Math.round((b - a - 1.8) / every)); for (let i = 0; i <= n; i++) for (const e of [-1, 1]) leg(a + .9 + (b - a - 1.8) * i / n, u + e * w, under - .02, .42); }
  for (const { a, b, y, wide, u } of c.slides) for (const s of range(a + every / 2, b - every / 2, every)) { const half = (typeof wide === 'function' ? wide(s) : wide) / 2 - .8, mid = typeof u === 'function' ? u(s) : u ?? 0; for (const e of [-1, 1]) leg(s, mid + e * half, y(s) - 2.4, .5); }
  for (const b of legs.values()) if (b.parts.length) show(c, b);
}
export { hash, rad };

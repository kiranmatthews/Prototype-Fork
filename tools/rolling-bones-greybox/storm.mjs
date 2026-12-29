// Lightning and the one it shows. Every flash is a cue on the road: `s` is where the rider sets it off.
import { n2, hash } from './kit.mjs';
import { loc } from './parts.mjs';
import { giant, stage, SKULL } from './giant.mjs';

/** A gate across the way at a station: whoever comes level with it sets it off. */
export const across = (c, s, { w = 60, h = 80, d = 1 } = {}) => { const p = loc(c, s, 0, c.y(s) + h / 2 - 14); return [n2(p[0]), n2(p[1]), n2(p[2]), w, h, d, c.yaw(s)]; };

/** A ring on the road: it strikes when the rider comes level with it, and throws him if he is inside. A thin wire of the same light runs up the road
 * towards him, `wire` metres long: it comes into the picture first, and says in which lane the ring lies. */
export function mark(ctx, s, u, r = 2.6, { quake = .25, dust = 1, flash, delay, at = s, wire = 26, y, nm = `Lightning mark at ${Math.round(s - 60)} m`, ...bolt } = {}) {
  const { c } = ctx, n = Math.max(2, Math.round(wire / 1.25)), line = wire ? Array.from({ length: n + 1 }, (_, i) => { const q = s - r * .9 - wire * (1 - i / n), v = u + (i % n ? (i % 2 ? .3 : -.3) * (.5 + hash('wire', s, i)) : 0); return c.p(q, v, .09, y ? y(q, v) : undefined); }) : undefined;
  c.put({ t: 'bolt', p: c.p(s, u, 0, y ? y(s, u) : undefined), cue: { by: 'runner', zone: across(c, at), ...(delay ? { delay } : {}), quake, dust }, bolt: { mark: r, high: 120, ...(flash === undefined ? {} : { flash }), ...(line ? { wire: line } : {}), ...bolt }, nm });
  ctx.marks.push({ s, u, r, wire: s - r * .9 - wire }); c.note('ring', nm, s - r, s + r, u - r - .3, u + r + .3, { h: 6, m: wire ? [s - r * .9 - wire + 2, s - r * .9 - wire / 2] : [], mu: u }); if (bolt.shows) ctx.shows[bolt.shows] = s;
}
/** A strike at a place in the world, set off at station `s`. */
export function strike(ctx, s, at, { delay, visit, zone, quake = .4, dust = 0, nm = `Lightning at ${Math.round(s - 60)} m`, ...bolt } = {}) {
  const { c } = ctx; c.put({ t: 'bolt', p: at.map(n2), cue: { by: 'runner', zone: zone ?? across(c, s), ...(visit ? { visit } : {}), ...(delay ? { delay } : {}), quake, dust }, bolt: { high: 220, ...bolt }, nm }); ctx.flashes.push({ s, delay: delay ?? 0, shows: bolt.shows });
}

let shown = 0;
export const resetShown = () => { shown = 0; };
/** He stands at a place in the world (`near`: drawn in full, for less than about 90 m; otherwise lean): [x, z, height of his soles, which way he faces (0 north, 90 east)], in a pose, and only the light of the bolts that name him (`shows: name`) shows him. Returns his joints. */
export function cast(ctx, name, pose, [x, z, y, faces], { also = [], near = false, ...o } = {}) {
  const g = giant(`The bowler: ${name}`, pose, { at: [x, y, z], yaw: 180 - faces, lean: !near, ...o }); ctx.c.put(stage(g, name)); for (const b of also) ctx.c.put(b.emit({ solid: false, castShadow: false, doubleSided: true, fog: false, seen: name })); return g.J;
}
export { SKULL };

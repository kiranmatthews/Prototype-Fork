// The kite: the line he hangs from, and what a flight is made of. Everything near it is something he has to dodge, and it is all one thing: lava.
//
// He goes on at 18 m/s, a beat of 1.6 s to 28.8 m. The stick leans the swing, up to 7.5 m to a side and 4 m up with it; Jump held lifts him 3.4 m.
// Lower than the line he never is. What he meets kills him, from whatever side. Places: s metres along the line, u metres to
// the right of it, v metres over it.
import { COLOUR, G, GR, r } from './parts.mjs';

export const PACE = 18, KITE_BEAT = 1.6, LEFT = -1, RIGHT = 1;

/** The line he hangs from, point by point, heading north at first (0 degrees, into the picture). */
export class KitePath {
  constructor() { this.pts = []; this.arc = []; this.flights = []; this.shots = []; this.pickup = 1.6; }
  get length() { return this.arc.at(-1) ?? 0; }
  push(q) { const last = this.pts.at(-1), d = last ? Math.hypot(q[0] - last[0], q[2] - last[2]) : 0; if (last && d < .05) return; this.pts.push(q.map(r)); this.arc.push(this.length + d); }
  /** Place and heading (radians, 0 north, east positive) at s. */
  at(s) { const { pts, arc } = this; let i = arc.findIndex(a => a >= s); i = i < 0 ? arc.length - 1 : Math.max(1, i); const [p, q] = [pts[i - 1], pts[i]], t = (s - arc[i - 1]) / (arc[i] - arc[i - 1] || 1); return { x: p[0] + (q[0] - p[0]) * t, y: p[1] + (q[1] - p[1]) * t, z: p[2] + (q[2] - p[2]) * t, h: Math.atan2(q[0] - p[0], p[2] - q[2]) }; }
  /** World place of [s, u, v]. */
  world(s, u = 0, v = 0) { const q = this.at(s); return [r(q.x + u * Math.cos(q.h)), r(q.y + v), r(q.z + u * Math.sin(q.h))]; }
  /** Where on the line he is: s, u to the right of it, v over it. */
  locate(p) { let best = null; for (let i = 1; i < this.pts.length; i++) { const [a, b] = [this.pts[i - 1], this.pts[i]], dx = b[0] - a[0], dz = b[2] - a[2], l = dx * dx + dz * dz, t = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.z - a[2]) * dz) / l)), x = a[0] + dx * t, z = a[2] + dz * t, d = (p.x - x) ** 2 + (p.z - z) ** 2; if (!best || d < best.d) best = { d, i, t, x, z }; }
    const { i, t } = best, h = this.at(this.arc[i]).h, s = this.arc[i - 1] + (this.arc[i] - this.arc[i - 1]) * t; return { s, u: (p.x - best.x) * Math.cos(h) + (p.z - best.z) * Math.sin(h), v: p.y - this.at(s).y }; }
}
/** What the level file wants to know of it. */
export const kiteRoute = p => ({ path: p.pts, pickup: p.pickup, release: r(p.release ?? p.length - 6), wind: 0, fall: 16, speeds: p.speeds ?? [[0, PACE]], flights: p.flights, ...(p.setPieces?.length ? { setPieces: p.setPieces } : {}), ...(p.shots.length ? { shots: p.shots } : {}), ...(p.pulse ? { pulse: p.pulse } : {}) });

/** One flight, in its own metres: s from where it begins. */
export class Flight {
  constructor(id, path, from, { group = () => 0 } = {}) { Object.assign(this, { id, path, from, s0: from.s, parts: [], marks: {}, cp: 0, group }); if (!path.pts.length) path.push([from.x, from.y, r(from.z + 1.6)]); this.heading = path.heading ?? 0; }
  /** On for `length` metres, turning by `turn` degrees (right is more) and rising by `rise`, both eased. Points every 4 m. */
  go(length, { turn = 0, rise = 0 } = {}) {
    const n = Math.max(2, Math.ceil(length / 4)), last = this.path.pts.at(-1); let [x, y, z] = last, h = this.heading; const y0 = y, ease = t => t * t * (3 - 2 * t);
    for (let i = 1; i <= n; i++) { const a = h + turn * Math.PI / 180 * ease((i - .5) / n), d = length / n; x += Math.sin(a) * d; z -= Math.cos(a) * d; y = y0 + rise * ease(i / n); this.path.push([x, y, z]); }
    this.heading = this.path.heading = h + turn * Math.PI / 180; return this;
  }
  /** Everything from here to there of this flight hangs in the air. */
  air(a, b, extra = {}) { this.path.flights.push({ at: [r(this.s0 + a), r(this.s0 + b)], ...extra }); return this; }
  shot(a, b, how) { this.path.shots.push({ at: [r(Math.max(0, this.s0 + a)), r(this.s0 + b)], ...how }); return this; }
  world(s, u, v) { return this.path.world(this.s0 + s, u, v); }
  yaw(s) { return r(-this.path.at(this.s0 + s).h * 180 / Math.PI); }
  add(c) { this.parts.push({ grp: GR.kite, ...c }); return this; }
  mark(m) { for (const [k, v] of Object.entries(m)) this.marks[k] = typeof v === 'number' ? r(this.s0 + v) : v; return this; }
  /** A block that shines and kills: `u0` to `u1` across, `v0` to `v1` over the line, `deep` metres along it. */
  block(s, [u0, u1], [v0, v1], { deep = 3, color = COLOUR.lava, nm = 'Lava', ...extra } = {}) {
    const [x, y, z] = this.world(s, (u0 + u1) / 2, v0); return this.add({ t: 'wall', p: [x, y, z], s: [r(u1 - u0), r(v1 - v0), deep], yaw: this.yaw(s), tex: 'solid', color, emissive: color, edgeGrinding: false, nm, ...extra });
  }
  crate(s, u, v, kind = 'wood', nm = 'Box on his way', extra = {}) { return this.add({ t: 'crate', p: this.world(s, u, v), kind, grp: GR.box, nm, ...extra }); }
  crates(s, u, v, n = 3, step = 6, kind = 'wood') { for (let i = 0; i < n; i++) this.crate(s + i * step, u, v, kind); return this; }
  fruit(...at) { for (const [s, u, v] of at) this.add({ t: 'wumpa', p: this.world(s, u, v), grp: GR.box }); return this; }
  /** Somewhere to come down: a pale slab from a to b, its top on the line, and the checkpoint on it. */
  ledge(a, b, { wide = 12, thick = 6, at, where = '' } = {}) {
    const m = (a + b) / 2, [x, y, z] = this.world(m, 0, 0); this.add({ t: 'platform', p: [x, r(y - thick / 2), z], s: [wide, thick, r(b - a)], yaw: this.yaw(m), tex: 'solid', color: COLOUR.stone, nm: `${this.id}: the ledge` });
    if (at !== undefined) { this.cp++; this.add({ t: 'checkpoint', p: this.world(at, 0, 0), grp: GR.floor, nm: `Checkpoint: ${where || this.id}` }); } return this;
  }
  end() { const [x, y, z] = this.path.pts.at(-1); return { x, y, z, s: this.path.length }; }
}
export { G };

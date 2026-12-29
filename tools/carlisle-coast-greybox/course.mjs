// Authoring coordinates for Carlisle Coast (Grey Box). The game and the editor only ever read the JSON.
// s is metres along the coast, u metres to the rider's right, y the height over the sea. Straights run square to the
// world, so boxes stand in tidy rows and every machine turns about a round number; the bends are all on the slides.
import { Body, Course, clamp, lerp, n2, rad, range, shade, smooth } from '../ripcord-river-greybox/kit.mjs';
import { bounceFor, flight, HELD, landing, RUN } from './flight.mjs';

export { Body, clamp, lerp, n2, rad, range, shade, smooth };
/** A box as it stands in the game (crateLayoutRevision 1 writes real places, 1.152 m from one to the next). */
export const BOX = 1.152;
/** A net is hung in a frame this deep: the ropes have room to give the whole way without touching the bottom. */
export const NET_DEPTH = 2.2;

// One colour, one meaning, as on the other coloured grey boxes.
export const C = {
  deck: '#ead9b0', deck2: '#dcc594', side: '#8d6a52', rest: '#f6ecd2', // stone he can stand on; a place to rest is paler
  ice: '#86d6fb', ice2: '#64b9da', iceSide: '#3d86b4', kerb: '#f3fbff', // what is slippery
  net: '#ff7339', rim: '#c9441f', low: '#33506b', // what throws him; and the same in a dark frame where it only catches who has fallen
  machine: '#35a79c', machine2: '#2a8a86', trim: '#ffe08a', // what travels: up, down, to and fro
  spin: '#a288f2', spin2: '#8367d8', // what turns
  gold: '#ffbd18', red: '#eb4533', white: '#fffaf0', ink: '#2c3350',
  sea: '#0f4f86', swell: '#3b86bd', foam: '#bfe6ee', rock: '#6f7f8e', rock2: '#56667a', grass: '#7fae62', town: '#e9a07a', roof: '#c65a48',
};

const linear = v => v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4);
export const paint = hex => [1, 3, 5].map(i => Math.round(linear(parseInt(hex.slice(i, i + 2), 16) / 255) * 1000) / 1000);

/** A flat-topped solid out of one or more upright prisms, its top face cut into coloured bands. The top comes first in
 * the data, because that is what the game takes the deck's edges from. Points are [x, z] about the origin. */
export class Solid {
  constructor(height) { this.h = height; this.v = []; this.c = []; this.top = []; this.rest = []; }
  face(points, y, colour, list, flip = false) {
    const base = this.v.length / 3;
    for (const [x, z] of points) { this.v.push(n2(x), n2(y), n2(z)); this.c.push(...paint(colour)); }
    for (let i = 1; i < points.length - 1; i++) list.push(...(flip ? [base, base + i, base + i + 1] : [base, base + i + 1, base + i]));
  }
  /** `points` run clockwise seen from above. `rise`: a hand's breadth higher than its neighbours, where two of them overlap (level with each other they flicker). */
  plate(points, colour, side = shade(colour, -.35), { bands, rise = 0 } = {}) {
    const top = this.h / 2 + rise, low = -this.h / 2; let area = 0;
    points.forEach((p, i) => { const q = points[(i + 1) % points.length]; area += p[0] * q[1] - q[0] * p[1]; });
    const ring = area < 0 ? [...points].reverse() : points;
    if (!bands) this.face(ring, top, colour, this.top);
    else for (const [poly, tint] of bands) { let a = 0; poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; }); this.face(a < 0 ? [...poly].reverse() : poly, top, tint, this.top); }
    this.face(ring, low, shade(side, -.3), this.rest, true);
    ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], base = this.v.length / 3;
      for (const [x, z, y] of [[...p, top], [...q, top], [...q, low], [...p, low]]) { this.v.push(n2(x), n2(y), n2(z)); this.c.push(...paint(y > 0 ? side : shade(side, -.35))); }
      this.rest.push(base, base + 1, base + 2, base, base + 2, base + 3); });
    return this;
  }
  /** A straight arm from radius r0 to r1 at `turn` degrees (0 points down the course, 90 to its right), its long edges trimmed. */
  arm(turn, r0, r1, wide, colour, trim = C.trim, edge = .35) {
    const a = rad(turn), f = [Math.sin(a), -Math.cos(a)], r = [Math.cos(a), Math.sin(a)], at = (l, w) => [f[0] * l + r[0] * w, f[1] * l + r[1] * w], h = wide / 2;
    const quad = (w0, w1, l0 = r0, l1 = r1) => [at(l0, w0), at(l1, w0), at(l1, w1), at(l0, w1)];
    return this.plate(quad(-h, h), colour, undefined, { bands: [[quad(-h, -h + edge), trim], [quad(-h + edge, h - edge, r0, r1 - edge), colour], [quad(-h + edge, h - edge, r1 - edge, r1), trim], [quad(h - edge, h), trim]] });
  }
  /** A disc, or the part of a ring between two radii and two bearings. */
  disc(r0, r1, colour, { from = 0, to = 360, trim = C.trim, edge = .35, n = 36, x = 0, z = 0, rise = 0 } = {}) {
    const steps = Math.max(3, Math.round(n * (to - from) / 360)), at = (r, i) => { const a = rad(from + (to - from) * i / steps); return [x + Math.sin(a) * r, z - Math.cos(a) * r]; };
    const whole = to - from >= 360 && r0 <= 0, arc = (r, back) => { const list = Array.from({ length: steps + (whole ? 0 : 1) }, (_, i) => at(r, i)); return back ? list.reverse() : list; };
    if (whole) { const bands = [[arc(r1 - edge), colour]]; for (let i = 0; i < steps; i++) bands.push([[at(r1 - edge, i), at(r1, i), at(r1, i + 1), at(r1 - edge, i + 1)], trim]); return this.plate(arc(r1), colour, undefined, { bands, rise }); }
    for (let i = 0; i < steps; i++) { // short wedges, so that every piece of the ring is convex
      const bands = [[[at(r0, i), at(r0 + edge, i), at(r0 + edge, i + 1), at(r0, i + 1)], trim], [[at(r0 + edge, i), at(r1 - edge, i), at(r1 - edge, i + 1), at(r0 + edge, i + 1)], colour], [[at(r1 - edge, i), at(r1, i), at(r1, i + 1), at(r1 - edge, i + 1)], trim]];
      this.plate([at(r0, i), at(r1, i), at(r1, i + 1), at(r0, i + 1)], colour, undefined, { bands, rise });
    }
    return this;
  }
  data() { const n = this.v.length / 3, xs = [], zs = []; for (let i = 0; i < n; i++) { xs.push(this.v[i * 3]); zs.push(this.v[i * 3 + 2]); }
    const wide = l => n2(2 * Math.max(...l.map(Math.abs)));
    return { s: [wide(xs), this.h, wide(zs)], vertices: this.v, indices: [...this.top, ...this.rest], colors: this.c, grindTopTriangles: this.top.length / 3 }; }
}

export class Coast extends Course {
  constructor(plan) {
    super(plan, { at: () => 0, part: () => ({ a: -Infinity, b: Infinity }), of: () => 0 });
    this.groups = []; this.sections = []; this.lane = []; this.wires = []; this.flights = []; this.marks = {}; this.floors = []; this.slides = [];
  }
  /** A stretch of the course: everything put down after this belongs to its editor group. */
  section(id, name, s, marks = {}) { this.group = this.groups.length + 1; this.groups.push({ id: this.group, nm: `${String(this.group).padStart(2, '0')} · ${name}`, editorOnly: true }); this.sections.push({ id, name, s, group: this.group }); this.marks[id] = marks; this.now = id; return marks; }
  /** A group of its own for scenery or the camera. */
  folder(name) { this.group = this.groups.length + 1; this.groups.push({ id: this.group, nm: name, editorOnly: true }); }
  /** Heading of the course there, as the yaw of a part that is squared to it. */
  yaw(s) { return n2(((180 - this.plan.at(s).h) % 360 + 360) % 360 - 180); }
  p(s, u = 0, y = 0) { const [x, z] = this.plan.world(s, u); return [n2(x), n2(y), n2(z)]; }
  part(t, nm, s, u, y, extra = {}) { this.put({ t, nm, p: this.p(s, u, y), ...extra }); return this.out[this.out.length - 1]; }

  // ------------------------------------------------------------------ FLOORS --
  /** A level deck between two stations of a straight. */
  deck(nm, a, b, wide, top, { u = 0, thick = 1.6, color = C.deck, ...extra } = {}) {
    const m = (a + b) / 2;
    this.part('platform', nm, m, u, top - thick / 2, { s: [n2(wide), thick, n2(b - a)], yaw: this.yaw(m), tex: 'solid', color, ...extra });
    this.lane.push([a, top], [b, top]); this.floors.push({ a, b, u, wide, under: top - thick });
  }
  /** A round deck. */
  round(nm, s, top, r, { u = 0, thick = 1.6, color = C.deck, n = 24, ...extra } = {}) {
    const m = new Solid(thick), [x, , z] = this.p(s, u), ring = Array.from({ length: n }, (_, i) => { const a = i * 2 * Math.PI / n; return [Math.sin(a) * r, -Math.cos(a) * r]; }); m.plate(ring, color, C.side);
    const { vertices, indices, colors, grindTopTriangles } = m.data(); this.put({ t: 'mesh', nm, p: [x, n2(top - thick / 2), z], vertices, indices, colors, grindTopTriangles, tex: 'solid', color: '#ffffff', flatShading: true, solidSides: true, edgeGrinding: false, ...extra }); this.lane.push([s, top]);
  }
  /** Ground along the coast that may bend, slope and bank: `y(s)` is its middle, `bank(s)` degrees lift the left side. */
  ribbon(nm, a, b, { wide = 12, y, u = () => 0, bank = () => 0, color = C.deck, side = C.side, thick = 1.6, ds = 1.5, cols = 3, band = 4, edges = true, extra = {} } = {}) {
    const half = typeof wide === 'function' ? s => wide(s) / 2 : () => wide / 2, mid = typeof u === 'function' ? u : () => u;
    const S = range(a, b, ds), v = [], c = [], n = [], idx = [], rest = [], [ox, oz] = this.plan.world((a + b) / 2, 0), oy = Math.round(y((a + b) / 2)), o = [Math.round(ox), oy, Math.round(oz)];
    const top = (s, w) => { const [x, z] = this.plan.world(s, mid(s) + w); return [x - o[0], y(s) - Math.tan(rad(bank(s))) * w - o[1], z - o[2]]; };
    const push = (q, k, m) => { v.push(...q.map(n2)); c.push(...paint(k)); n.push(...m.map(e => Math.round(e * 1000) / 1000)); return v.length / 3 - 1; };
    const sub = (p, q) => p.map((e, i) => e - q[i]), cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], unit = p => { const l = Math.hypot(...p) || 1; return p.map(e => e / l); };
    const W = (s, j) => lerp(-half(s), half(s), j / (cols - 1));
    for (const s of S) for (let j = 0; j < cols; j++) { const w = W(s, j), along = sub(top(Math.min(b, s + .4), w), top(Math.max(a, s - .4), w)), across = sub(top(s, w + .5), top(s, w - .5)); let m = unit(cross(across, along)); if (m[1] < 0) m = m.map(e => -e); push(top(s, w), shade(color, Math.floor((s - a) / band + .001) % 2 ? .1 : -.02), m); }
    for (let r = 0; r < S.length - 1; r++) for (let j = 0; j < cols - 1; j++) { const k = r * cols + j; idx.push(k, k + 1, k + cols + 1, k, k + cols + 1, k + cols); }
    const face = (p, q, r, t) => { const m = unit(cross(sub(q, p), sub(t, p))), k = [push(p, side, m), push(q, shade(side, -.35), m), push(r, shade(side, -.35), m), push(t, side, m)]; rest.push(k[0], k[1], k[2], k[0], k[2], k[3]); };
    const under = q => [q[0], q[1] - thick, q[2]];
    for (let r = 0; r < S.length - 1; r++) { const s = S[r], q = S[r + 1], R = top(s, half(s)), R1 = top(q, half(q)), L = top(s, -half(s)), L1 = top(q, -half(q)); face(R, under(R), under(R1), R1); face(L1, under(L1), under(L), L); }
    for (const [s, front] of [[a, true], [b, false]]) for (let j = 0; j < cols - 1; j++) { const p = top(s, W(s, j)), q = top(s, W(s, j + 1)); front ? face(p, under(p), under(q), q) : face(q, under(q), under(p), p); }
    this.put({ t: 'mesh', nm, p: o, vertices: v, indices: [...idx, ...rest], normals: n, colors: c, tex: 'solid', color: '#ffffff', solidSides: true, smoothCollision: true, grindTopTriangles: idx.length / 3, ...(edges ? {} : { edgeGrinding: false }), ...extra });
    for (const s of range(a, b, 8)) this.lane.push([s, y(s)]);
  }
  /** Down a slippery slope. The ice leaves him `grip` of his footing: at .4 he can change lanes, 5 m over and straight again, in
   * 1.7 s (the old course's .02 was no steering at all). `pace` is the speed a runner settles at; the pull of the ice is worked
   * out from it and from how steep the slope is, so a flat slide and a steep one can be equally fast. A board goes 24 to 29 on
   * any of them. In a bend the outside is raised: `bank` 440 / radius degrees holds a runner on the middle by himself. */
  slick(nm, a, b, { from, to, grip = .4, pace = 16.5, wide = 12, kerbs = true, u, bank, ease = .1, edges = false, ...more } = {}) {
    const y = more.y ?? (s => { const t = clamp((s - a) / (b - a), 0, 1), k = ease, g = 1 / (1 - k); return from + (to - from) * (t < k ? g * t * t / (2 * k) : t > 1 - k ? 1 - g * (1 - t) ** 2 / (2 * k) : g * (t - k / 2)); });
    const tilt = Math.atan((from - to) / (b - a) / (1 - (more.y ? 0 : ease))), pull = clamp((pace - RUN) * 3.5 * grip / (45 * Math.sin(tilt) * Math.cos(tilt)), .2, 2);
    const lean = bank ?? this.lean(a, b);
    this.ribbon(nm, a, b, { ...more, wide, y, u, bank: lean, color: C.ice, side: C.iceSide, edges, extra: { slip: true, iceGrip: grip, slipGravity: Math.round(pull * 100) / 100, sweptLanding: true, ...more.extra } });
    this.slides.push({ a, b, y, wide, u });
    if (kerbs) this.kerb(`${nm} · kerb`, a, b, { y, wide, u, bank: lean, sides: kerbs === true ? [-1, 1] : kerbs });
    return y;
  }
  /** The bank that carries a runner round the bend of the coast between two stations: positive raises the left side, for a turn to the right. */
  lean(a, b, share = 440) { return s => { const d = 3, turn = this.plan.at(Math.min(b, s + d)).h - this.plan.at(Math.max(a, s - d)).h, run = Math.min(b, s + d) - Math.max(a, s - d); return clamp(rad(turn) / run * share, -16, 16); }; }
  /** A low pale kerb along the edge of a slide: it turns a glancing slider back and shows where the ice ends. Up to half a metre high,
   * or two metres and more: anything between he climbs over, and is gone. */
  kerb(nm, a, b, { y, wide = 12, u = 0, bank = () => 0, sides = [-1, 1], high = .45, thick = .7, ds = 2, extra = {} } = {}) {
    const half = typeof wide === 'function' ? s => wide(s) / 2 : () => wide / 2, mid = typeof u === 'function' ? u : () => u ?? 0, tilt = bank ?? (() => 0);
    for (const e of sides) {
      const S = range(a, b, ds), v = [], idx = [], [ox, oz] = this.plan.world((a + b) / 2, 0), o = [Math.round(ox), Math.round(y((a + b) / 2)), Math.round(oz)];
      for (const s of S) { const near = e * (half(s) - .05), far = e * (half(s) + thick), f = y(s) - Math.tan(rad(tilt(s))) * e * half(s); for (const [w, h] of [[near, -.4], [near, high], [far, high], [far, -1.2]]) { const [x, z] = this.plan.world(s, mid(s) + w); v.push(n2(x - o[0]), n2(f + h - o[1]), n2(z - o[2])); } }
      const quad = (p, q, r, t) => e > 0 ? idx.push(p, q, r, p, r, t) : idx.push(p, r, q, p, t, r);
      for (let r = 0; r < S.length - 1; r++) for (const [p, q] of [[0, 1], [1, 2], [2, 3]]) quad(r * 4 + p, r * 4 + q, r * 4 + 4 + q, r * 4 + 4 + p);
      const l = (S.length - 1) * 4; quad(0, 3, 2, 1); quad(l, l + 1, l + 2, l + 3);
      this.put({ t: 'mesh', nm, p: o, vertices: v, indices: idx, tex: 'solid', color: C.kerb, flatShading: true, solidSides: true, edgeGrinding: false, ...extra });
    }
  }

  // ---------------------------------------------------------------- MARKINGS --
  /** Painted on a floor: polygons in (s, u). */
  mark(nm, polygons, color, y, lift = .045) { this.decal(nm, polygons, color, { y: () => y, lift }); }
  /** The end of a floor: three red bars where a jump is meant, one white lip where he simply runs off. */
  lip(s, wide, y, { jump = false, u = 0 } = {}) {
    const bars = jump ? [[0, .7], [1.9, .28], [3.4, .28]] : [[0, .7]];
    this.mark(jump ? 'Jump here' : 'Run straight off', bars.map(([back, deep]) => [[s - back - deep, u - wide / 2], [s - back - deep, u + wide / 2], [s - back, u + wide / 2], [s - back, u - wide / 2]]), jump ? C.red : C.white, y);
  }
  arrow(s, u, y, { turn = 0, color = C.white, size = 1 } = {}) {
    const a = rad(turn), at = (f, r) => [s + (f * Math.cos(a) - r * Math.sin(a)) * size, u + (f * Math.sin(a) + r * Math.cos(a)) * size];
    this.mark('This way', [-1, 1].map(e => [at(1.3, 0), at(-.5, 1.7 * e), at(-1.5, 1.7 * e), at(.3, 0)]), color, y);
  }

  /** A look up at what stands over his head: between two stations of a deck the camera tips back until the horizon lies low in the picture, still behind him and on his heading, and is the ordinary one again
   * before the lip. (Seen from 7.5 m over him at 24 degrees down, as he runs, nothing higher than a dozen metres fits into the picture.) `tilt`: degrees up; it takes 4 m to come and 4 to go. */
  lookUp(nm, a, b, top, { tilt = 5, far = 10, over = 4.8 } = {}) {
    const m = (a + b) / 2, eye = this.p(m - far * Math.cos(rad(tilt)), 0, top + over - far * Math.sin(rad(tilt))), at = this.p(m, 0, top + over);
    this.part('camnode', nm, m, 0, top + 1, { cameraView: true, cameraPresentationOnly: true, cameraKeepDistance: true, cameraFollowCourse: true, s: [20, 12, n2(b - a)], yaw: this.yaw(m), radius: 4, cameraPosition: eye, cameraTarget: at, cameraFollowDistance: far, cameraFollowTargetHeight: over });
  }

  // -------------------------------------------------------------------- NETS --
  /** A net. The game hangs its own rope net in it, which gives under whoever lands: so nothing is laid over the ropes. `low`: it lies
   * under the way for whoever has fallen, in a dark frame with a dim ring, so that nobody takes it for the next one. */
  net(nm, s, top, { u = 0, wide = 11, long = 11, bounce, stalk = true, low = false, ...motion } = {}) {
    const moves = ['axis', 'orbit', 'spin'].some(k => k in motion), part = { nm, p: this.p(s, u, top), s: [n2(wide), NET_DEPTH, n2(long)], yaw: this.yaw(s), bounce, tex: 'solid', color: low ? C.low : C.net };
    this.put(moves ? { t: 'mover', ...part, axis: 'x', amp: 0, speed: .5, ...motion } : { t: 'trampoline', ...part, amp: HELD });
    if (!moves && stalk) { const [x, , z] = part.p, b = new Body(`${nm} · stalk`, { group: this.group }); b.drum([x, -6, z], .9, .6, top + 6 - NET_DEPTH - 1.2, 8, C.rock2); b.drum([x, top - NET_DEPTH - 1.25, z], .6, Math.min(wide, long) * .3, 1.2, 10, low ? C.rock2 : C.rim); this.put(b.emit({ castShadow: false })); }
    if (!low) this.lane.push([s, top]); // (the camera's line stays on the way)
  }
  /** A chain of nets [[s, top, u?, size?], ...], each as strong as it has to be. `enter`: how far from the middle of the first
   * one a plain runner comes down (stepping off a lip 1.7 m up, he is a metre and a half in when he touches it). From there every throw takes him to the middle of
   * the next with the stick simply held forward, and `last` is where the last one puts him. */
  nets(nm, stops, { last, wide = 11, long = 11, enter = 1.5 - (stops[0][3]?.long ?? long) / 2, ...rest } = {}) {
    const all = last ? [...stops, last] : stops;
    for (let i = 0; i < all.length - 1; i++) {
      const [s, top, u = 0, o = {}] = all[i], [s1, top1, u1 = 0] = all[i + 1], off = i ? 0 : enter, bounce = o.bounce ?? Math.max(39, bounceFor(Math.hypot(s1 - s - off, (u1 - u) * .82), top1 - top));
      this.net(`${nm} · ${i + 1}`, s, top, { u, wide, long, ...rest, ...o, bounce });
      this.flights.push({ section: this.now, name: `${nm} · ${i + 1}`, from: [s + off, top, u], to: [s1, top1, u1], bounce });
      if (o.fruit !== false) this.arc(s + off, top, u, s1, u1, bounce);
    }
    return this.flights.slice(-(all.length - 1));
  }
  /** Fruit where a plain throw goes, one every half second, none on the nets themselves. */
  arc(s, top, u, s1, u1, bounce, { held = false, step = 30, skip = 1 } = {}) {
    const path = flight(bounce, { held }), end = path.findIndex((q, i) => i > 5 && q.x > s1 - s - 1.5), points = [];
    for (let i = step * skip; i < (end < 0 ? path.length : end); i += step) { const q = path[i], k = clamp(q.x / (s1 - s), 0, 1); points.push(this.p(s + q.x, lerp(u, u1, smooth(k)), top + q.y + 1.4)); }
    this.fruit(points, 'Through the air');
  }
  /** Where a plain throw is after `t` seconds: for whatever hangs in the air beside or on it. */
  along(s, top, u, s1, u1, bounce, t, held = false) { const q = flight(bounce, { held })[Math.round(t * 60)], k = clamp(q.x / (s1 - s), 0, 1); return { s: s + q.x, u: lerp(u, u1, smooth(k)), y: top + q.y }; }

  /** A column of boxes in the air over one side of the net (or deck) a flight comes down on. Whoever flies straight passes well clear
   * of it; whoever steers over to that side and Spins falls through all of it, and still lands on the net. Nothing may hang nearer to
   * the line than 2.5 m: where he left the last net moves his whole arc, and a box met in the air without a Spin knocks him out.
   * `side` -1 left, 1 right; `up` how high its foot hangs over the landing. The fruit bows out to it. */
  column(flight, side, { count = 3, out = 3.6, up = 9, kinds, nm = 'Column beside the net', fruit = true } = {}) {
    const [s1, top1, u1 = 0] = flight.to, u = u1 + side * out, s = s1 - 2; this.stack(s, u, top1 + up, kinds ?? count, nm); // (that high up he is two metres short of where he lands)
    if (fruit) this.fruit([.42, .6, .78].map((k, i) => { const T = landing(flight.bounce, top1 - flight.from[1]).time * k, q = this.along(...flight.from, s1, u1, flight.bounce, T); return this.p(q.s, lerp(q.u, u, [.45, .85, 1][i]), q.y + 1.4); }), 'Out to the column');
    return { s, u, y: top1 + up };
  }

  // ----------------------------------------------------------------- MACHINES --
  /** Anything that moves, drawn by a Solid. */
  machine(nm, s, top, solid, motion, u = 0) { this.put({ t: 'mover', nm, p: this.p(s, u, top), yaw: this.yaw(s), axis: 'x', amp: 0, speed: .5, tex: 'solid', color: '#ffffff', ...solid.data(), edgeGrinding: false, ...motion }); this.lane.push([s, top]); return this.out[this.out.length - 1]; }
  /** A plain moving deck with a trimmed edge. */
  carriage(nm, s, top, [wide, long], motion, { u = 0, colour = C.machine, thick = 1 } = {}) {
    const m = new Solid(thick), [x, z] = [wide / 2, long / 2], e = .4, q = (a, b, c, d) => [[a, c], [b, c], [b, d], [a, d]];
    m.plate(q(-x, x, -z, z), colour, undefined, { bands: [[q(-x, x, -z, -z + e), C.trim], [q(-x, x, z - e, z), C.trim], [q(-x, -x + e, -z + e, z - e), C.trim], [q(x - e, x, -z + e, z - e), C.trim], [q(-x + e, x - e, -z + e, z - e), colour]] });
    return this.machine(nm, s, top, m, motion, u);
  }
  /** A wheel of arms that turns level. `spin` is degrees a second: with a positive one its near arm goes past him from left to right.
   * `ring`: [inner, outer] radius of the round part the arms grow from; `turn`: where the first arm points at the start (0 on down the course, 90 right). */
  spokes(nm, s, top, { arms = 4, ring = [0, 3.5], r = 12, wide = 6, spin = 22.5, turn = 0, colour = C.spin, thick = 1, u = 0, extra = {} } = {}) {
    const m = new Solid(thick); m.disc(ring[0], ring[1], shade(colour, .2), { n: 48, rise: .02 });
    for (let i = 0; i < arms; i++) m.arm(i * 360 / arms, Math.sqrt(Math.max(0, ring[1] ** 2 - wide ** 2 / 4)) - .05, r, wide, i % 2 && arms % 2 === 0 ? shade(colour, -.12) : colour);
    return this.machine(nm, s, top, m, { spin, yaw: n2(this.yaw(s) - turn), ...extra }, u);
  }
  /** A bar that sweeps round over a floor at the height of his knees and pushes off whatever does not jump it. `spin` as for `spokes`. */
  broom(nm, s, top, { r0 = 1.5, r1 = 12, high = .95, thick = .5, spin = 60, turn = 0, ends = 2, u = 0 } = {}) {
    const m = new Solid(high), n = 6; for (let e = 0; e < ends; e++) for (let i = 0; i < n; i++) { const a = r0 + (r1 - r0) * i / n, b = r0 + (r1 - r0) * (i + 1) / n; m.arm(e * 360 / ends, a, b, thick, i % 2 ? C.white : C.red, i % 2 ? C.white : C.red, .05); }
    return this.machine(nm, s, top + high + .06, m, { spin, yaw: n2(this.yaw(s) - turn) }, u);
  }
  /** A big wheel that stands along the course: `n` level decks go round it, forward underneath and up on the far side. `beat` seconds from one to the next. */
  bigWheel(nm, s, axle, { r = 11, n = 6, beat = 2.5, size = [7, 6], first = 0, u = 0, colour = C.machine } = {}) {
    const h = ((Math.round(this.plan.at(s).h / 90) % 4) + 4) % 4, speed = n2(2 * Math.PI / (n * beat) * 1000) / 1000, names = [];
    for (let i = 0; i < n; i++) { const q = 2 * Math.PI * i / n + first, name = `${nm} · ${i + 1}`; names.push(name);
      const motion = h % 2 ? { axis: 'z', orbit: [r, r], speed: h === 1 ? speed : -speed, phase: n2(h === 1 ? q - Math.PI / 2 : Math.PI - (q - Math.PI / 2)) } : { axis: 'x', orbit: [r, r], speed: h === 0 ? speed : -speed, phase: n2(h === 0 ? q + Math.PI : Math.PI - q) };
      this.carriage(name, s, axle, size, motion, { u, colour: i % 2 ? shade(colour, -.12) : colour }); }
    return names;
  }
  /** A post out of the sea under something that turns; it ends half a metre under `top`. */
  axle(nm, s, top, r = 1.6, u = 0, colour = C.rock2) { const [x, , z] = this.p(s, u), b = new Body(nm, { group: this.group }); b.drum([x, -6, z], r * 1.25, r, top + 5.5, 12, colour); this.put(b.emit({ castShadow: false })); }

  // -------------------------------------------------------- BOXES, FOES, FRUIT --
  box(s, u, y, kind = 'wood', nm = 'Box', extra = {}) { this.put({ t: 'crate', p: this.p(s, u, y), kind, nm, ...extra }); }
  /** One on another, from the floor up. */
  stack(s, u, y, kinds, nm = 'Stack', extra = {}) { (typeof kinds === 'number' ? Array(kinds).fill('wood') : kinds).forEach((k, i) => this.box(s, u, y + i * BOX, k, nm, extra)); }
  /** `count` boxes side by side, across the way or along it, about (s, u). */
  row(s, u, y, kinds, { along = false, nm = 'Row', ...extra } = {}) { const list = typeof kinds === 'number' ? Array(kinds).fill('wood') : kinds; list.forEach((k, i) => { const d = (i - (list.length - 1) / 2) * BOX; this.box(along ? s + d : s, along ? u : u + d, y, k, nm, extra); }); }
  /** Boxes on ice that runs aslant and leans. They stay square to the world, so they are set just far enough apart not to stand in one
   * another, each with its foot a little over the ice under its middle: one that sinks into the slope is run up on to, Spin or no Spin.
   * `ice` is what `slick` gives back; `rows`: how many side by side on the ice, and how many on each layer above. */
  pack(s, u, ice, { rows = [2], kinds, bank = 0, foot = .2, nm = 'On the ice', ...extra } = {}) {
    const h = rad(this.plan.at(s).h), d = BOX / Math.max(Math.abs(Math.cos(h)), Math.abs(Math.sin(h))), lean = typeof bank === 'function' ? bank(s) : bank; let n = 0;
    rows.forEach((wide, l) => { for (let i = 0; i < wide; i++) { const w = u + (i - (wide - 1) / 2) * d; this.box(s, w, ice(s) - Math.tan(rad(lean)) * (l ? u : w) + foot + l * BOX, kinds?.[n++] ?? 'wood', nm, extra); } });
  }
  /** Boxes in a pyramid across the way: `base` at the foot, one fewer on each layer. */
  pile(s, u, y, base, nm = 'Pile', kind = 'wood') { for (let l = 0; l < base; l++) this.row(s, u, y + l * BOX, Array(base - l).fill(kind), { nm }); }
  switchFor(nm) { const id = 200 + this.wires.length; this.wires.push({ id, nm: `Switch: ${nm}` }); return id; }
  foe(kind, s, u, y, nm, extra = {}) { this.part('enemy', nm, s, u, y, { foe: kind, range: 2, speed: 2, yaw: this.yaw(s), wake: 30, ...extra }); }
  check(s, y, nm, extra = {}) { this.part('checkpoint', `Checkpoint: ${nm}`, s, 0, y, extra); this.checks = (this.checks ?? 0) + 1; }
  fruitLine(points, nm = 'Fruit line') { this.fruit(points.map(([s, u, y]) => this.p(s, u, y + 1)), nm); }
  /** A rail through [s, u, y] knots. */
  cable(nm, knots, extra = {}) { this.rail(nm, knots.map(([s, u, y]) => this.p(s, u, y)), { color: C.gold, ...extra }); }
  /** The same rail in a gold sleeve that shows from far off: the game draws every bare rail as a thin grey bar, whatever its `color` says. */
  goldCable(nm, knots, extra = {}) { this.cable(nm, knots, extra); this.sleeve(`${nm} · gold`, knots); }
  /** A coloured tube along [s, u, y] knots, only to be seen. In red round a cable it is what the red bars are on a deck: jump here. */
  sleeve(nm, knots, { r = .15, colour = C.gold } = {}) {
    const P = knots.map(([s, u, y]) => this.p(s, u, y)), n = 6, v = [], idx = [];
    P.forEach(([x, y, z], i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1, side = [-d[2] / h, 0, d[0] / h], up = [-d[0] * d[1] / h / l, h / l, -d[2] * d[1] / h / l];
      for (let k = 0; k < n; k++) { const t = k * 2 * Math.PI / n, c = Math.cos(t) * r, q = Math.sin(t) * r; v.push([x + side[0] * c + up[0] * q, y + up[1] * q, z + side[2] * c + up[2] * q]); } });
    for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < n; k++) { const m = (k + 1) % n, a = i * n; idx.push(a + k, a + n + m, a + m, a + k, a + n + k, a + n + m); }
    const b = new Body(nm, { group: this.group, color: colour }); b.add(v, idx, colour); this.put(b.emit({ castShadow: false, doubleSided: true, scenerySolid: false, edgeGrinding: false }));
  }
}

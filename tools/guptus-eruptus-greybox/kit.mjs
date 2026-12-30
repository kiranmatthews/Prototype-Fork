// Drawing tools for the volcano climb. Runs in Node and in the page, so nothing here reads a file.
//
// The LINE is the middle of the course: metres travelled over the ground (`s`), with a heading and a height at every
// one of them. A SITE is one section's own stretch of it. Everything a section draws is placed by
//   s   metres from the start of that section
//   u   metres to the right of a rider going up the course
//   y   metres above the height the section starts at     (or `lift`: metres above the line at s)
// so a change of length, turn or height in an earlier section carries the later ones along with it.
import { Plan, Relief, Course, Body, n2, rad, deg, clamp, lerp, smooth, range, shade, mix, hash, slim } from '../ripcord-river-greybox/kit.mjs';
import { PAINT, SITE_COLOURS, arrows, cracks, painted, shine } from './look.mjs';
export { Body, n2, rad, deg, clamp, lerp, smooth, range, shade, mix, hash, slim };

export const BOX = 1.152;
const TAU = 2 * Math.PI, n4 = v => { const r = Math.round(v * 1e4) / 1e4; return r === 0 ? 0 : r; };
const wrap = (v, m) => ((v % m) + m) % m;

/** One clock for every timed thing. The level's clock starts at 0 when the level is opened, runs through deaths and
 * restarts, and is never set back; `at` is seconds into it, and any whole number of periods later. */
export class Pulse {
  constructor(bar = 3.2, beats = 2) { this.bar = bar; this.beats = beats; this.beat = bar / beats; }
  /** For what swings on a sine (mover, rail, rope, ropeladder, net, pendulum): at its + end `at` seconds into the clock. */
  swing(at = 0, period = this.bar) { const speed = TAU / period; return { speed: n4(speed), phase: n4(wrap(Math.PI / 2 - speed * at, TAU)) }; }
  /** The same, passing the middle toward + at that moment. */
  through(at = 0, period = this.bar) { const speed = TAU / period; return { speed: n4(speed), phase: n4(wrap(-speed * at, TAU)) }; }
  /** A phasepad or slotstep that is there from `at` for its turn, one of `beats` to the period. */
  turn(at = 0, period = this.bar, beats = this.beats) { const part = period / beats, beat = Math.floor(wrap(at, period) / part + 1e-6); return { cycle: n4(period), beats, beat, phase: n4(wrap((beat * part - at) / period, 1)) }; }
  /** A crusher whose foot lands `at`. It hangs for .38 of its cycle, falls for .08, lies until .7 and rises. */
  slam(at = 0, cycle = this.bar) { return { cycle: n4(cycle), phase: n4(wrap(.46 * cycle - at, cycle)) }; }
}

/** The middle of the course. Lengths are rounded to `step` metres: half a metre, or less where the distances have to keep time. */
export class Line {
  constructor({ x = 0, y = 0, z = 0, heading = 0, step } = {}) { this.plan = new Plan({ x, z, heading, step }); this.relief = new Relief(y).start(0); this.marks = {}; this.origin = 0; this.scope = ''; }
  get length() { return this.plan.length; }
  /** Metres since this section began. */
  get here() { return this.length - this.origin; }
  /** On by `length` metres, turning `turn` degrees (right is +; it eases in and out over a quarter of it) and climbing `rise`. */
  go(length, { turn = 0, rise = 0, ease = false } = {}) { this.plan.go(length, turn); this.relief.to(this.length, rise, null, ease); return this; }
  /** On by `length` metres in one even bend of `turn` degrees. */
  bend(length, turn, { rise = 0, ease = false } = {}) { return turn ? this.arc(length / rad(Math.abs(turn)), turn, { rise, ease }) : this.go(length, { rise, ease }); }
  /** An arc of constant radius: `turn` degrees at `radius` metres, or from `radius` to `to` for a spiral up a cone. */
  arc(radius, turn, { rise = 0, to = radius, ease = false } = {}) {
    const p = this.plan, n = Math.round((radius + to) / 2 * rad(Math.abs(turn)) / p.step), h0 = p.h.at(-1), k = 1 / to - 1 / radius, total = 1 / radius + k / 2;
    const turned = t => (t / radius + k * t * t / 2) / total;
    for (let i = 1; i <= n; i++) { const a = rad(h0 + turn * turned((i - .5) / n)), j = p.x.length - 1; p.x.push(p.x[j] + Math.sin(a) * p.step); p.z.push(p.z[j] - Math.cos(a) * p.step); p.h.push(h0 + turn * turned(i / n)); }
    this.relief.to(this.length, rise, null, ease); return this;
  }
  /**
   * On to the world point [x, z], arriving at `heading`: straight, round one bend of radius `r` (default: as wide as there is room for), straight
   * again. `y` is the height there (default: level), climbed evenly over the whole of it. The point is met to within half a metre; the next `to`
   * starts from where the line really is.
   */
  to([x, z], heading = this.heading, { r, y } = {}) {
    const p = this.plan, h0 = p.h.at(-1), turn = ((heading - h0 + 540) % 360 + 360) % 360 - 180, a0 = rad(h0), a1 = rad(h0 + turn), side = Math.sign(turn), D = [x - p.x.at(-1), z - p.z.at(-1)];
    const d0 = [Math.sin(a0), -Math.cos(a0)], d1 = [Math.sin(a1), -Math.cos(a1)], r0 = [Math.cos(a0), Math.sin(a0)], r1 = [Math.cos(a1), Math.sin(a1)], det = d0[0] * d1[1] - d0[1] * d1[0];
    if (r === undefined) r = Math.abs(det) < 1e-6 ? 30 : clamp(.995 * Math.min((D[0] * d1[1] - D[1] * d1[0]) / det, (d0[0] * D[1] - d0[1] * D[0]) / det) / Math.tan(rad(Math.abs(turn)) / 2), 2, 400);
    const rest = D.map((v, i) => v - side * r * (r0[i] - r1[i]));
    const [a, b] = Math.abs(det) < 1e-6 ? [rest[0] * d0[0] + rest[1] * d0[1], 0] : [(rest[0] * d1[1] - rest[1] * d1[0]) / det, (d0[0] * rest[1] - d0[1] * rest[0]) / det], off = Math.hypot(rest[0] - a * d0[0] - b * d1[0], rest[1] - a * d0[1] - b * d1[1]);
    if (a < -.3 || b < -.3 || off > .5) throw Error(`No way to ${x}, ${z} at ${heading} degrees round one bend of ${r} m from ${p.x.at(-1).toFixed(1)}, ${p.z.at(-1).toFixed(1)} at ${h0.toFixed(1)}: ${off > .5 ? `it runs past ${off.toFixed(1)} m to the side` : `${a.toFixed(1)} m before the bend and ${b.toFixed(1)} m after it`}`);
    const bend = r * rad(Math.abs(turn)), whole = Math.max(0, a) + bend + Math.max(0, b), up = (y ?? this.height) - this.height;
    if (a >= .25) this.go(a, { rise: up * a / whole }); if (turn) this.arc(r, turn, { rise: up * bend / whole }); if (b >= .25) this.go(b, { rise: up * b / whole });
    return this;
  }
  get heading() { return this.plan.h.at(-1); }
  get height() { return this.relief.y; }
  /** A stretch whose plan `lay` draws and whose height follows `profile`, a list of [metres from its start, metres over it], straight between them. */
  profile(profile, lay) {
    const s = this.length, { y, parts } = this.relief, n = parts.length; lay(this); parts.length = n; this.relief.y = y;
    for (const [d, up] of profile) this.relief.to(s + d, y + up - this.relief.y); if (this.relief.end < this.length - 1e-6) this.relief.to(this.length); return this;
  }
  /** The ground goes on `h` metres higher (- lower): a riser, a ledge, a shaft. */
  step(h) { this.relief.drop(-h); return this; }
  mark(name) { this.marks[this.scope + name] = this.length; return this; }
  h(s, before = false) { return this.relief.at(s, 0, before); }
  /** World point, `u` to the right, at absolute height `y`. */
  world(s, u = 0, y = this.h(s)) { const [x, z] = this.plan.world(s, u); return [x, y, z]; }
  /**
   * Where on the course a point is: station, metres to the right, and metres above the line there. `near`, the station it
   * was at last, keeps a course that crosses over itself on the right level; without it the height decides.
   */
  locate({ x, y, z }, near) {
    const P = this.plan, N = P.x.length - 1, a = near === undefined ? 0 : clamp(Math.floor((near - 30) / P.step), 0, N), b = near === undefined ? N : clamp(Math.ceil((near + 45) / P.step), 0, N);
    let best = Infinity, k = a; const stride = Math.max(1, Math.round(.5 / P.step)); // (looked for in half metres, then closer)
    const look = (from, to, by) => { for (let i = from; i <= to; i += by) { const s = i * P.step, up = y - this.h(s), v = up > 8 ? up - 8 : up < -4 ? up + 4 : 0, d = (P.x[i] - x) ** 2 + (P.z[i] - z) ** 2 + v * v + (near === undefined ? 0 : .0004 * (s - near) ** 2); if (d < best - 1e-9) { best = d; k = i; } } };
    look(a, b, stride); if (stride > 1) look(Math.max(a, k - stride), Math.min(b, k + stride), 1);
    const q = rad(P.h[k]), dx = x - P.x[k], dz = z - P.z[k], s = clamp(k * P.step + clamp(dx * Math.sin(q) - dz * Math.cos(q), -P.step, P.step), 0, this.length);
    return { s, u: dx * Math.cos(q) + dz * Math.sin(q), up: y - this.h(s) };
  }
}

const crates = { w: 'wood', e: 'empty', b: 'bouncy', B: 'metalbounce', m: 'metal', n: 'nitro', t: 'tnt', l: 'life', x: 'multihit', '!': 'bang', N: 'nitrobang' };

/** One section's stretch of the line, and all it can draw there. */
export class Site {
  constructor({ line, course, id, name, from, pulse, colours, extra }) { Object.assign(this, { line, course, id, name, from, pulse, C: colours, extra, y0: line.h(from) }); }

  // --- where things are ---------------------------------------------------------------------------------------------
  /** Station of a mark this section set with r.mark(name). */
  m(name) { const s = this.line.marks[`${this.name}/${name}`]; if (s === undefined) throw Error(`${this.name}: no mark "${name}"`); return s - this.from; }
  heading(s) { return this.line.plan.at(this.from + s).h; }
  /** Yaw of a thing that faces back at the rider (a ladder's front, a box squared to the course). */
  yaw(s) { return n2(-this.heading(s)); }
  /** Height of the line at s, in metres above the start of the section. `before`: at the foot of a riser, not its top. */
  h(s, before = false) { return this.line.h(this.from + s, before) - this.y0; }
  p(s, u = 0, { y, lift = 0 } = {}) { const [x, , z] = this.line.world(this.from + s, u); return [n2(x), n2((y === undefined ? this.h(s) + lift : y) + this.y0), n2(z)]; }
  put(...parts) { this.course.group = this.id; this.course.put(...parts); return this; }
  add(t, nm, s, u, extra = {}) { const { y, lift, ...rest } = extra; this.put({ t, nm, p: this.p(s, u, { y, lift }), ...rest }); return this; }
  /** Free drawing: a body of plain shapes (see Body in the Ripcord kit). `solid` makes its faces real. */
  draw(nm, fn, { solid = false, ...extra } = {}) { const b = new Body(nm, { color: this.C.rock }); fn(b); return this.put(b.emit({ solid, ...extra })); }
  straight(a, b) { const h = this.heading(a); return range(a, b, 1).every(s => Math.abs(this.heading(s) - h) < .02); }

  // --- ground ---------------------------------------------------------------------------------------------------------
  /** Floor from a to b. Straight and level it is one `platform` block; on a bend or a slope, one smooth mesh per terrace. */
  floor(nm, a, b, { w = 8, u = 0, y, thick = 1, color = this.C.floor, ...extra } = {}) {
    const cuts = [a, ...this.risers(a, b), b];
    for (let i = 1; i < cuts.length; i++) {
      const [p, q] = [cuts[i - 1], cuts[i]], y0 = y ?? this.h(p), y1 = y ?? this.h(q, true);
      if (this.straight(p, q) && Math.abs(y1 - y0) < .005)
        this.add('platform', nm, (p + q) / 2, u, { y: y0 - thick / 2, s: [n2(w), thick, n2(q - p)], yaw: this.yaw(p), tex: 'solid', color, ...extra });
      else { this.course.group = this.id; this.course.ground(nm, this.from + p, this.from + q, { edge: () => [u - w / 2, u + w / 2], depth: thick, color, ds: Math.min(2, (q - p) / 2), y: s => y === undefined ? this.line.h(clamp(s, this.from + p, this.from + q), s > this.from + q - .01) : y + this.y0, extra }); }
    }
    return this;
  }
  /** Stations of the risers strictly between a and b. */
  risers(a, b) { return this.line.relief.parts.map(k => k.a - this.from).filter(s => s > a + .01 && s < b - .01 && Math.abs(this.h(s) - this.h(s, true)) > .005); }
  /** A road cut in the flank: floor, the rock standing over it on the `hill` side (-1 left, 1 right), its foot falling away on the other. */
  ledge(nm, a, b, { w = 6, hill = -1, rock = 7, foot = 9, color = this.C.floor, wall = this.C.rock, u = 0, ...extra } = {}) {
    this.floor(nm, a, b, { w, u, thick: 1.2, color, ...extra });
    if (rock) this.wall(`${nm} · rock`, a, b, { u: u + hill * w / 2, side: hill, h: rock, thick: 2.4, base: -foot, color: wall });
    if (foot) this.wall(`${nm} · face`, a, b, { u: u - hill * (w / 2 - 1.4), side: hill, h: -1.2, thick: 1.2, base: -foot, color: shade(wall, -.12) });
    return this;
  }
  /** An upright wall along the course. `u` is its face; it stands on the far side of it (`side`: 1 to the right, -1 to the left). */
  wall(nm, a, b, { u, side = Math.sign(u) || 1, h = 4, thick = 1, base = 0, color = this.C.rock, ...extra } = {}) {
    if (this.straight(a, b) && Math.abs(this.h(b, true) - this.h(a)) < .005 && !this.risers(a, b).length)
      return this.add('wall', nm, (a + b) / 2, u + side * thick / 2, { y: this.h(a) + base, s: [thick, n2(h - base), n2(b - a)], yaw: this.yaw(a), tex: 'solid', color, ...extra });
    this.course.group = this.id;
    const cuts = [a, ...this.risers(a, b), b];
    for (let i = 1; i < cuts.length; i++) this.course.wall(nm, this.from + cuts[i - 1], this.from + cuts[i], { u, side, thick, h, base: s => this.line.h(Math.min(s, this.from + cuts[i] - .01)) + base, color, ds: 2, extra });
    return this;
  }
  /** A block across the course: a riser, a tower to climb. `s` is its near face. (A platform, because the top of a plain box `wall` is no floor.) */
  block(nm, s, { u = 0, w = 8, h = 3, deep = 1.5, y = this.h(s, true), color = this.C.rock, ...extra } = {}) {
    return this.add('platform', nm, s + deep / 2, u, { y: y + h / 2, s: [w, n2(h), deep], yaw: this.yaw(s), tex: 'solid', color, ...extra });
  }
  /** What kills: from a to b, its surface at `y` (default 12 m under the line). It takes him from .25 m over the surface to 1.75 m under. */
  pit(nm, a, b, { w = 40, u = 0, y = Math.min(this.h(a), this.h(b, true)) - 12, color = this.C.lava, seen = true } = {}) {
    const mid = (a + b) / 2, bend = !this.straight(a, b), o = this.p(mid, u, { y }), S = bend ? range(a, b, 3) : [a, b];
    // (on the inside of a bend it stops short of the middle of the arc, where its edge would cross itself)
    const turns = S.map(s => rad(this.heading(s + 1) - this.heading(s - 1)) / 2), left = Math.max(u - w / 2, .85 / Math.min(-1e-9, ...turns)), right = Math.min(u + w / 2, .85 / Math.max(1e-9, ...turns));
    const pts = [...S.map(s => this.p(s, left)), ...[...S].reverse().map(s => this.p(s, right))];
    this.put({ t: 'pit', nm, p: o, s: [n2(w), 1, n2(b - a)], invisible: true, ...(bend ? { pts: pts.map(q => [n2(q[0] - o[0]), n2(q[2] - o[2])]) } : { yaw: this.yaw(mid) }) });
    if (seen) this.draw(`${nm} · surface`, d => { for (let i = 1; i < S.length; i++) { const q = (s, side) => this.p(s, side < 0 ? left : right, { y }); d.quad(q(S[i - 1], -1), q(S[i - 1], 1), q(S[i], 1), q(S[i], -1), color); } }, { ...shine(color), doubleSided: true });
    return this;
  }
  /** The mountain itself, drawn only: rings of [height, radius] round a world point, given by a station and its offset. */
  cone(nm, s, u, rings, { sides = 28, color = this.C.mountain, tint = .1, ...extra } = {}) {
    const [x, , z] = this.p(s, u), at = (r, k, y) => { const a = k * TAU / sides; return [x + Math.cos(a) * r, y + this.y0, z + Math.sin(a) * r]; };
    return this.draw(nm, b => { for (let i = 1; i < rings.length; i++) for (let k = 0; k < sides; k++) { const [y0, r0] = rings[i - 1], [y1, r1] = rings[i]; b.quad(at(r0, k, y0), at(r1, k, y1), at(r1, k + 1, y1), at(r0, k + 1, y0), shade(color, (hash(nm, i, k) - .5) * tint)); } }, { doubleSided: true, ...extra });
  }
  /**
   * Rock turned round an upright axis through the world point [x, z]: `rings` of [height over the start of the section, radius], from the first to the
   * last. `faces: 'in'` is the wall of a crater or a shaft (seen from within, open to a lens that stands outside of it), 'out' a cone, 'both' a rim.
   * `from` and `to` are bearings in degrees (0 north, 90 east) when it does not go all the way round. `paint(t, height)` may name a colour for each ring.
   */
  turned(nm, [x, z], rings, { faces = 'out', from = 0, to = 360, sides = 36, color = this.C.rock, paint = () => color, tint = .1, rough = 0, ...extra } = {}) {
    const n = Math.max(2, Math.round(sides * (to - from) / 360)), at = (i, k) => { const [y, r] = rings[i], a = rad(from + (to - from) * k / n), q = r + (rough ? (hash(nm, i, k === n && to - from >= 360 ? 0 : k) - .5) * 2 * rough : 0); return [x + Math.sin(a) * q, y + this.y0, z - Math.cos(a) * q]; };
    return this.draw(nm, b => { for (let i = 1; i < rings.length; i++) for (let k = 0; k < n; k++) { const q = [at(i - 1, k), at(i - 1, k + 1), at(i, k + 1), at(i, k)], c = shade(paint((i - .5) / (rings.length - 1), (rings[i - 1][0] + rings[i][0]) / 2), (hash(nm, i, k) - .5) * tint); if (faces !== 'in') q.reverse(); b.quad(...q, c); } }, { castShadow: false, ...(faces === 'both' ? { doubleSided: true } : {}), ...extra });
  }
  /**
   * A tunnel from a to b over a floor drawn elsewhere: an arch `w` wide and `h` high whose faces look inward only, so that the lens sees into it from
   * outside, and an unseen wall on each side to hold him. `open` is a list of [from, to, side] stretches left without rock and wall (-1 left, 1 right).
   */
  tunnel(nm, a, b, { w = 10, h = 7, u = 0, sides = 9, ds = 3, color = this.C.rock, tint = .1, open = [], walls = true, ...extra } = {}) {
    const S = range(a, b, ds), P = (s, k) => { const t = Math.PI * k / sides, c = Math.cos(t), q = Math.sin(t); return this.p(s, u - Math.sign(c) * Math.abs(c) ** .6 * w / 2, { lift: q ** .75 * h - (k === 0 || k === sides ? .6 : 0) }); }, gone = (s, side) => open.some(([p, q, d]) => s > p && s < q && d === side);
    this.draw(nm, B => { for (let i = 1; i < S.length; i++) for (let k = 0; k < sides; k++) { const side = k < sides / 3 ? -1 : k >= sides * 2 / 3 ? 1 : 0; if (side && gone((S[i - 1] + S[i]) / 2, side)) continue; B.quad(P(S[i], k), P(S[i], k + 1), P(S[i - 1], k + 1), P(S[i - 1], k), shade(color, (hash(nm, i, k) - .5) * tint)); } }, { castShadow: false, ...extra });
    if (walls) for (const side of [-1, 1]) { const cuts = [a, ...open.filter(o => o[2] === side).flatMap(o => [o[0], o[1]]), b]; for (let i = 0; i + 1 < cuts.length; i += 2) if (cuts[i + 1] - cuts[i] > .5) this.wall(`${nm} · side`, cuts[i], cuts[i + 1], { u: u + side * w / 2, side, h: Math.min(h, 5), thick: .6, invisible: true }); }
    return this;
  }
  /** A square well round station s: `half` metres from the middle to each inner face, from `low` to `high`. `open` lists the sides left out; the near one starts `door` metres up, so that he can walk in under it. */
  shaft(nm, s, { half = 3.4, door = 0, low = this.h(s, true), high = this.h(s), thick = 1.2, u = 0, open = [], color = this.C.rock, ...extra } = {}) {
    const yaw = this.yaw(s), h = high - low, sides = { near: [-half - thick / 2, 0, 0], far: [half + thick / 2, 0, 0], left: [0, -half - thick / 2, 90], right: [0, half + thick / 2, 90] };
    for (const [side, [ds, du, turn]] of Object.entries(sides)) if (!open.includes(side)) this.put({ t: 'wall', nm: `${nm} · ${side}`, p: this.square(s, u + du, ds, low + (side === 'near' ? door : 0)), s: [n2(2 * half + (turn ? 0 : 2 * thick)), n2(h - (side === 'near' ? door : 0)), thick], yaw: n2(yaw + turn), tex: 'solid', color, ...extra });
    return this;
  }
  /** A point `ahead` metres straight on from station s, off the bend. */
  square(s, u, ahead, y) { const a = rad(this.heading(s)), [x, , z] = this.p(s, u); return [n2(x + Math.sin(a) * ahead), n2(y + this.y0), n2(z - Math.cos(a) * ahead)]; }

  /** A low roof across the course from a to b, `gap` metres over the floor. From 1.78 m he slides in under it on the run; from 1.35 m he can only crawl; from 2.55 m he walks. The game checks headroom under blocks that run with the world's axes only. */
  roof(nm, a, b, { u = 0, w = 8, gap = 1.9, thick = 1.4, color = this.C.rock, ...extra } = {}) {
    if (Math.abs(this.heading(a) / 90 - Math.round(this.heading(a) / 90)) > 1e-3) throw Error(`${this.name}: a roof to slide under has to stand on a stretch that runs with the world's axes`);
    return this.add('platform', nm, (a + b) / 2, u, { y: this.h(a) + gap + thick / 2, s: [w, thick, n2(b - a)], yaw: this.yaw(a), tex: 'solid', color, crawlUnder: true, edgeGrinding: false, ...extra });
  }

  // --- what he uses ---------------------------------------------------------------------------------------------------
  checkpoint(s, { u = 0, nm = `Checkpoint · ${this.name}`, ...o } = {}) { return this.add('checkpoint', nm, s, u, o); }
  /**
   * Boxes. `rows` are drawn as they stand, top row first; letters as in `crates` above, '.' is an empty cell. The row runs
   * across the course, or `along` it. A box always sits square to the world, so on a bend the row follows the nearer world axis.
   */
  boxes(s, rows, { u = 0, along = false, y, lift = 0, nm = 'Boxes', float = false, ...extra } = {}) {
    const list = Array.isArray(rows) ? rows : [rows], a = rad(this.heading(s) + (along ? 0 : 90)), dx = Math.sin(a), dz = -Math.cos(a), east = Math.abs(dx) > Math.abs(dz), o = this.p(s, u, { y, lift });
    list.forEach((row, r) => [...row].forEach((letter, i) => {
      if (letter === '.' || letter === ' ') return;
      const kind = crates[letter]; if (!kind) throw Error(`Unknown box "${letter}"`);
      const d = (i - (row.length - 1) / 2) * BOX;
      this.put({ t: 'crate', nm: float ? `Floating · ${nm}` : nm, kind, p: [n2(o[0] + (east ? Math.sign(dx) * d : 0)), n2(o[1] + (list.length - 1 - r) * BOX), n2(o[2] + (east ? 0 : Math.sign(dz) * d))], ...extra });
    }));
    return this;
  }
  /** Fruit at [s, u, metres over the line] points. */
  fruit(points, nm = 'Fruit') { return this.put(points.map(([s, u = 0, lift = 1]) => ({ t: 'wumpa', nm, p: this.p(s, u, { lift }) }))); }
  /** A line of `n` from a to b, lifted along the arc of a jump `rise` metres high if given. */
  fruits(a, b, { n = 5, u = 0, lift = 1, rise = 0 } = {}) { return this.fruit(range(0, 1, 1 / (n - 1)).map(t => [lerp(a, b, t), typeof u === 'function' ? u(lerp(a, b, t)) : u, lift + rise * 4 * t * (1 - t) + (lerp(this.h(a), this.h(b), t) - this.h(lerp(a, b, t)))])); }
  /**
   * A ladder, its top lip at `top` and its foot at `foot`; kind: ladder, ropeladder or rigging (a net `w` wide). He meets it head on, and
   * climbs over its lip onto the floor behind it. On a side-on line that way over does not exist: `lens` stands it facing the camera
   * .8 m behind his line, and he steps off sideways onto a floor whose edge is within 1.3 m of its middle. (Nearer than that, and a runner who
   * holds Up on his way to it is stopped by the corner of its frame; past 1 m it is out of his reach from the floor.)
   */
  ladder(nm, s, { u = 0, foot = this.h(s, true), top = this.h(s), kind = 'ladder', lens = false, turn = 0, ...extra } = {}) { return this.add(kind, nm, s, lens ? u - .8 * Math.sign(Math.sin(rad(this.heading(s)))) : u, { y: top, len: n2(top - foot), yaw: lens ? 0 : n2(this.yaw(s) + turn), ...extra }); }
  /** A swing rope: its knot hangs at `foot` metres over the section's start when it is still. It swings along the course, or `across` it. */
  rope(nm, s, { u = 0, foot, len = 8, amp = .5, at = 0, period = this.pulse.bar, across = false, ...extra } = {}) { return this.add('ropeswing', nm, s, u, { y: foot + len, len, amp, yaw: n2((across ? 0 : 90) - this.heading(s)), ...this.pulse.swing(at, period), ...extra }); }
  /** A grind rail through [s, u, y] points, y in metres above the section's start. */
  rail(nm, points, { color = this.C.grind, ...extra } = {}) { this.course.group = this.id; this.course.rail(nm, points.map(([s, u, y]) => this.p(s, u, { y })), { color, ...extra }); return this; }

  /**
   * A lamp in the road: a dark ring he runs over, which lights as he passes and throws up a thin pale beam that can be seen from the kite. One lit before a
   * checkpoint stays lit through his deaths. One beside the line (`u`) stands round a checkpoint box and lights for whoever comes close enough to take that, not for whoever runs past it. `beam` is its height, 0 for none, and it stands `aside` metres to the right of the line, clear of the picture of
   * him; `at` moves the trigger from the ring's own middle.
   */
  lamp(s, { u = 0, r = 2.1, wide = .7, beam = 24, aside = 6, at = s, passing = false, nm = 'Lamp' } = {}) {
    const o = this.p(s, u), n = 28, ring = (y, hex, extra) => { const v = [], i = []; for (let k = 0; k < n; k++) { const a = k / n * TAU; for (const q of [r, r - wide]) v.push(n2(Math.sin(a) * q), 0, n2(Math.cos(a) * q)); const m = 2 * k, w = (m + 2) % (2 * n); i.push(m, w, m + 1, m + 1, w, w + 1); }
      return { t: 'mesh', nm, p: [o[0], n2(o[1] + y), o[2]], vertices: v, indices: i, tex: 'solid', ...shine(hex), ...extra }; };
    const cue = extra => passing ? this.cue(at, { zone: { u, w: 14, l: 2 }, ...extra }) : { ...this.cue(at, { zone: { u, w: 2, l: 2 }, ...extra }), by: 'checkpoint' }, B = beam, w = .7; // (it lights when the box in its ring is banked; `passing`, where there is none, for whoever comes by)
    this.put(ring(.05, '#2b5f7d', {}), ring(.08, this.C.safe, { nm: `${nm}, lit`, cue: cue({ hidden: true, from: { move: [0, -.5, 0] }, seconds: .15, ease: 'launch' }) }));
    if (B) for (const yaw of [0, 90]) this.put({ t: 'mesh', nm: `${nm}, its beam`, p: this.p(s, aside, { lift: -3 }), yaw, vertices: [-w, 0, 0, w, 0, 0, w * .3, B, 0, -w * .3, B, 0], indices: [0, 1, 2, 0, 2, 3], tex: 'solid', ...shine(this.C.mark), opacity: .32, fog: false, doubleSided: true, cue: cue({ hidden: true, from: { move: [0, -B, 0] }, seconds: .6, ease: 'launch' }) });
    return this;
  }

  // --- what keeps time ------------------------------------------------------------------------------------------------
  /**
   * A deck that travels `way` ('along', 'across' or 'up') by `amp` metres each side of (s, u, y), at its far, right or top end `at` seconds into the clock.
   * `y` is its top at mid-stroke. It is painted `color`, its upper face `top`, with a line `lip` round the edge of it; one that travels level shows arrows.
   */
  mover(nm, s, { u = 0, y = this.h(s), w = 4, l = 4, thick = .8, way = 'up', amp = 3, at = 0, period = this.pulse.bar, color = this.C.moving, top = color, lip, line, marks = way === 'up' ? [] : arrows(w, l, way === 'across' ? 'x' : 'z'), ...extra } = {}) {
    const a = rad(this.heading(s) + (way === 'across' ? 90 : 0)), dx = n4(Math.sin(a) * amp), dz = n4(-Math.cos(a) * amp), beat = this.pulse.swing(at, period);
    const flip = v => ({ ...beat, phase: n4(wrap(beat.phase + (v < 0 ? Math.PI : 0), TAU)) });
    const run = way === 'up' ? { axis: 'y', amp, ...beat } : Math.abs(dz) < .01 ? { axis: 'x', amp, ...flip(dx) } : Math.abs(dx) < .01 ? { axis: 'z', amp, ...flip(dz) }
      : { axis: 'x', amp: Math.abs(dx), travelSign: Math.sign(dx * dz), orbit: [0, Math.abs(dz)], ...flip(dz) };
    return this.add('mover', nm, s, u, { y, yaw: this.yaw(s), ...painted([w, thick, l], { side: color, top, lip, line, marks }), ...run, ...extra });
  }
  /** A pad that is there for its turn and gone for the others. */
  pad(nm, s, { u = 0, y = this.h(s), w = 4, l = 4, thick = .6, at = 0, period, beats, ...extra } = {}) { return this.add('phasepad', nm, s, u, { y, s: this.boxed(s, w, thick, l), ...this.pulse.turn(at, period, beats), ...extra }); }
  /** A step that slides out of the rock on the `hill` side for its turn. */
  slot(nm, s, { u = 0, y = this.h(s), w = 3, l = 3, thick = .6, hill = -1, at = 0, period, beats, slide = .3, ...extra } = {}) { return this.add('slotstep', nm, s, u, { y, s: [l, thick, w], yaw: n2(this.yaw(s) - 90 * hill), ...this.pulse.turn(at, period, beats), slide, ...extra }); }
  /** A block that hangs, falls and lies on the course; its foot lands `at`. */
  crusher(nm, s, { u = 0, y = this.h(s), w = 4, h = 3, l = 3, at = 0, cycle, ...extra } = {}) { return this.add('crusher', nm, s, u, { y, s: this.boxed(s, w, h, l), ...this.pulse.slam(at, cycle), ...extra }); }
  /** A knock nobody sees: small hammers deep in the rock under the road, heard for 45 m around, one for each moment of the bar in `at`. Lifts, stones and columns make no sound of their own. */
  voice(s, at, { u = 0, deep = 10, nm = 'Knock in the rock', ...extra } = {}) { [at].flat().forEach((t, i) => this.crusher(nm, s, { u: u + 1.5 * i, y: this.h(s) - deep, w: 1, l: 1, h: 1, at: t, tex: 'solid', color: this.C.rock, ...extra })); return this; }
  /** A ball on a chain that crosses the course. `foot`: how high its middle passes over the line. */
  pendulum(nm, s, { u = 0, foot = 1.2, len = 7, amp = .9, at = 0, period, along = false, ...extra } = {}) { return this.add('pendulum', nm, s, u, { lift: foot + len, len, amp, yaw: n2((along ? 90 : 0) - this.heading(s)), ...this.pulse.swing(at, period), ...extra }); }
  /** Parts that cannot be turned swap their sides where the course runs east or west. */
  boxed(s, w, h, l) { return Math.abs(Math.sin(rad(this.heading(s)))) > .72 ? [l, h, w] : [w, h, l]; }

  // --- what waits for him -----------------------------------------------------------------------------------------------
  /** A trigger across the course at s and turned with it: [x, y, z, across, high, along, yaw]. It feels him from 1.5 m under the line to `h` over that. */
  zone(s, { u = 0, w = 16, h = 10, l = 1, lift = h / 2 - 1.5 } = {}) { const [x, y, z] = this.p(s, u, { lift }); return [x, y, z, w, h, l, this.yaw(s)]; }
  /** A cue set off as he passes station s. It happens once a life; whatever has a `cue` stands ready again after a restart before its trigger. */
  cue(s, { zone, delay, ...rest } = {}) { return { by: 'runner', zone: this.zone(s, zone), ...(delay ? { delay } : {}), ...rest }; }
  /** A slab from a to b as one body, its top running from height y to `to`: what falls, topples or crumbles away. */
  plank(nm, a, b, { w = 8, u = 0, y = this.h(a), to = y, thick = 1.2, color = this.C.crumble, ...extra } = {}) {
    this.course.group = this.id; const top = s => lerp(y, to, clamp((s - a) / (b - a), 0, 1)) + this.y0;
    this.course.ground(nm, this.from + a, this.from + b, { edge: () => [u - w / 2, u + w / 2], depth: thick, color, ds: this.straight(a, b) ? b - a : Math.min(2, (b - a) / 2), y: s => top(s - this.from), extra }); return this;
  }
  /** Ground from a to b that gives way `delay` seconds after he has set foot on it (or passed `trigger`), and is gone for this life. */
  gives(nm, a, b, { trigger, delay = .75, drop = 40, seconds = 1.4, quake = .2, w = 8, u = 0, y = this.h(a), ...extra } = {}) {
    const mid = (a + b) / 2, zone = trigger === undefined ? [...this.p(mid, u, { y: y + .3 }), w, 3, n2(b - a), this.yaw(mid)] : this.zone(trigger);
    return this.plank(nm, a, b, { w, u, y, cue: { by: 'runner', zone, delay, shake: Math.min(.5, delay), to: { move: [0, -drop, 0] }, seconds, gone: true, quake }, ...extra });
  }
  /**
   * A column that stands upright at a, its foot on the road, and falls away from him as he passes `trigger`: lying it is his ramp from a to b, `rise`
   * metres up. It carries him .36 s after it has landed. `foot: 'far'` stands it at b instead and lets it fall toward him.
   */
  topples(nm, a, b, { rise = 4.2, trigger = a - 37, delay = 0, seconds = 1, quake = .35, foot = 'near', lean = 0, w = 8, u = 0, y = this.h(a), thick = 1.5, color = this.C.step, ...extra } = {}) {
    const h = rad(this.heading((a + b) / 2)), near = foot === 'near', slope = deg(Math.atan2(rise, b - a)), turn = near ? 90 - slope - lean : -(90 + slope - lean);
    return this.plank(nm, a, b, { w, u, y, to: y + rise, thick, color, edgeGrinding: false, cue: this.cue(trigger, { delay, from: { turn: n2(turn), axis: [n4(Math.cos(h)), 0, n4(Math.sin(h))], pivot: this.p(near ? a : b, u, { y: near ? y : y + rise }) }, seconds, ease: 'fall', quake }), ...extra });
  }
  /** A bomb out of the sky: it comes down at (s, u) from `high` metres up as he passes `trigger`, then rolls `roll` metres down the road at him. */
  bomb(nm, s, { u = 0, trigger = s - 28, delay = 0, high = 26, roll = 45, speed = 8, radius = 1.5, quake = .35, color = this.C.hurt, ...extra } = {}) {
    const road = range(s, s - Math.max(1, roll), 3).map(k => this.p(k, u)), top = this.p(s + .4, u, { lift: high });
    return this.put({ t: 'stone', nm, p: top, radius, speed, pts: [top, ...road], tex: 'solid', color, cue: this.cue(trigger, { delay, quake }), ...extra });
  }
  /**
   * Lava that comes up under him and stays: a sheet drawn at its last and highest place, `top` metres over the start of the section, that starts `from`
   * metres lower as he passes `trigger`. `outline` is a list of world [x, z] points round a middle it can be cut into a fan from.
   * It kills whoever is more than .12 m under it, whatever floor lies between: so nothing he can still be on may lie inside the outline below `top`, no
   * other lap, no flight, and no checkpoint between the trigger and the top (it would come back to life drowned). `steps` cuts the rise into that many
   * beats: .4 s up, then still.
   */
  rises(nm, outline, { top, from, seconds = 10, delay = 0, trigger, zone, steps = 0, beat = this.pulse.beat, ease = 'linear', color = this.C.lava, ...extra } = {}) {
    const n = outline.length, cx = outline.reduce((a, p) => a + p[0], 0) / n, cz = outline.reduce((a, p) => a + p[1], 0) / n, area = outline.reduce((a, [x, z], i) => { const [q, r] = outline[(i + 1) % n]; return a + x * r - q * z; }, 0), ring = area < 0 ? outline : [...outline].reverse();
    const sheet = (label, lift, move, cue) => { const at = [Math.round(cx), n2(top + lift + this.y0), Math.round(cz)], v = [cx - at[0], 0, cz - at[2], ...ring.flatMap(([x, z]) => [x - at[0], 0, z - at[2]])];
      this.put({ t: 'mesh', nm: label, p: at, vertices: v.map(n2), indices: ring.flatMap((_, i) => [0, i + 1, (i + 1) % n + 1]), solid: false, lethal: true, burns: true, tex: 'solid', color: '#000000', emissive: color, castShadow: false, doubleSided: true,
        cue: this.cue(trigger, { zone, ...cue, from: { move: [0, -move, 0] } }), ...extra }); };
    if (!steps) { sheet(nm, 0, from, { delay, seconds, ease }); return this; }
    for (let i = 1; i <= steps; i++) sheet(`${nm} ${i}`, -from * (1 - i / steps), n2(from * i / steps), { delay: n2(delay + (i - 1) * beat), seconds: .4, ease: 'launch' });
    return this;
  }
  /** A tread that shakes under his foot, falls and comes back ten seconds later. */
  crumble(nm, s, { u = 0, y = this.h(s), w = 4, l = 4, thick = .5, shake = .8, ...extra } = {}) { return this.add('crumble', nm, s, u, { y, yaw: this.yaw(s), shake, ...painted([w, thick, l], { side: this.C.crumble, marks: cracks(w, l) }), ...extra }); }

  // --- paint, travel and picture --------------------------------------------------------------------------------------
  /** A stripe across the floor at the lip he jumps from. */
  lip(s, { u = 0, w = 7.6, d = .3, color = this.C.cue } = {}) { this.course.group = this.id; const S = this.from + s, y = () => this.line.h(S - .05, true); this.course.decal('Take-off stripe', [[[S - .1, u - w / 2], [S - .1 - d, u - w / 2], [S - .1 - d, u + w / 2], [S - .1, u + w / 2]]], color, { y }); return this; }
  /**
   * An east- or westbound stretch seen from the side, on one line. The rectangle has no height: it takes hold of him on every level of
   * the course that lies inside it. Whatever depth he comes in at he keeps: `guide` stands an unseen
   * funnel on both sides that brings him to within .11 m of the middle over the first 5 m, from `low` to `high` over the start of the
   * section, for on such a line Up and Down still move him in depth.
   */
  side(a, b, { w = 12, sideOn = true, guide = sideOn, low = Math.min(this.h(a), this.h(b)) - 6, high = Math.max(this.h(a), this.h(b)) + 14, nm = 'Side on' } = {}) {
    const h = wrap(this.heading((a + b) / 2), 360), dir = Math.abs(h - 90) < 12 ? 'E' : Math.abs(h - 270) < 12 ? 'W' : null;
    if (!dir) throw Error(`${this.name}: a side-on stretch has to run east or west, not at ${h.toFixed(0)} degrees`);
    const p = this.p(a), q = this.p(b); this.put({ t: 'zone', nm, p: [n2((p[0] + q[0]) / 2), p[1], n2((p[2] + q[2]) / 2)], s: [n2(Math.abs(q[0] - p[0])), 1, w], dir, ...(sideOn ? { sideOn: true } : {}) });
    if (guide) for (const e of [-1, 1]) { const P = [[a, 3.4], [a + 5, .91], [b - 3, .91], [b, 3]].map(([s, u]) => this.p(s, e * u, { y: low })), o = P[0]; this.put({ t: 'wallpath', nm: `${nm} · guide`, p: o, pts: P.map(v => [n2(v[0] - o[0]), n2(v[2] - o[2])]), w: .6, rise: n2(high - low), invisible: true, containment: true }); }
    return this;
  }
  /** The box round the course between two stations in world axes, `side` metres to each side, from `low` under its lowest to `high` over its highest point: [[x, x], [y, y], [z, z]]. */
  around(a, b, { side = 10, low = 20, high = 40 } = {}) { const P = range(a, b, 2).flatMap(s => [-1, 1].map(k => this.p(s, k * side))); return [0, 1, 2].map(i => [Math.min(...P.map(q => q[i])) - (i === 1 ? low : 0), Math.max(...P.map(q => q[i])) + (i === 1 ? high : 0)].map(n2)); }
  /**
   * A lens for a stretch: inside the box (from `around`, or by hand) the eye stands `back` metres from him in the direction `from` (degrees: 180 is due south
   * of him, so it looks north), `tilt` degrees down, looking `aim` metres over his feet. `feather`: metres inside every face of the box over which it comes in.
   * `course`: `from` counts from the way he is going instead (180 behind him). Two lenses meet face to face and never overlap. It moves the picture only.
   */
  lens(nm, [X, Y, Z], feather, { from = 180, tilt = 12, back = 28, aim = 2.4, fov = 46, lead, course = false } = {}) {
    const o = [X, Y, Z].map(([a, b]) => n2((a + b) / 2)), q = rad(tilt), a = rad(from);
    return this.put({ t: 'camnode', nm, p: o, s: [X, Y, Z].map(([a, b]) => n2(b - a)), yaw: 0, radius: feather, cameraView: true, cameraPresentationOnly: true, cameraKeepDistance: true, ...(back > 18 ? { cameraTelephoto: true } : {}), ...(course ? { cameraFollowCourse: true } : {}),
      cameraTarget: o, cameraPosition: [n2(o[0] + back * Math.cos(q) * Math.sin(a)), n2(o[1] + back * Math.sin(q)), n2(o[2] - back * Math.cos(q) * Math.cos(a))], cameraFollowDistance: back, cameraFollowTargetHeight: aim, ...(lead ? { cameraFollowLead: lead } : {}), cameraFov: fov });
  }
  /** A steering zone over a rectangle of the plan: `dir` N, E, S or W is the way he goes; `how`: 'side' for a side-on line, 'lane' for a bend into or out of one. */
  steer(nm, [X, , Z], dir, how) { return this.put({ t: 'zone', nm, p: [n2((X[0] + X[1]) / 2), 0, n2((Z[0] + Z[1]) / 2)], s: [n2(X[1] - X[0]), 1, n2(Z[1] - Z[0])], dir, ...(how === 'side' ? { sideOn: true } : how === 'lane' ? { laneTurn: true } : {}) }); }
  /** A framing that holds from a to b and follows him: the eye stands `back` metres off, turned `turn` degrees from looking up the course (90 looks to the right), `pitch` degrees down. It changes the picture only. */
  view(nm, a, b, { back = 15, turn = 0, pitch = 18, fov = 50, feather = 6, w = 30, high = 40, lead, aim = 1.4, tele = back > 18, y } = {}) {
    const mid = (a + b) / 2, o = this.p(mid, 0, { y: y ?? (this.h(a) + this.h(b)) / 2 }), look = rad(this.heading(mid) + turn), c = Math.cos(rad(pitch));
    return this.put({ t: 'camnode', nm, p: o, s: [w, high, n2(b - a + 2 * feather)], yaw: this.yaw(mid), radius: feather, cameraView: true, cameraPresentationOnly: true, cameraKeepDistance: true, ...(tele ? { cameraTelephoto: true } : {}),
      cameraPosition: [n2(o[0] - Math.sin(look) * back * c), n2(o[1] + aim + Math.sin(rad(pitch)) * back), n2(o[2] + Math.cos(look) * back * c)], cameraTarget: [o[0], n2(o[1] + aim), o[2]],
      cameraFollowDistance: back, cameraFollowTargetHeight: aim, cameraFov: fov, cameraAspect: n4(16 / 9), ...(lead ? { cameraFollowLead: lead } : {}) });
  }
  /**
   * The kite's course, from a to b, one to a level: its path lies on the line, and every station in `pickup`, `release`, `flights`, `shots`
   * and `speeds` is one of this section's, turned here into metres along the path. `flights`: [{ at: [from, to], rope, swing }]; `speeds`: [[station, m/s]].
   * With `pickup` the kite waits there and has him from there to the release (engine work of this round: without it he is on the kite from
   * the first step of the level). `y(s)`, metres over the start of the section, lifts the path off the line; `cuts` are stations it must have a
   * point at, such as both ends of a jump in height. `pulse: [period, at]` makes the kite pull on the beat (with it every rider passes a metre
   * at the same moment of the bar when `wind` is 0); `canopy: [ahead, up]` in a flight keeps the sail clear of the rock and in the picture.
   */
  kite(a, b, { pickup, release = b - 10, flights = [], shots = [], speeds, y, step = 3, cuts = [], ...rest } = {}) {
    const S = [...new Set([...range(a, b, step), ...cuts])].sort((m, n) => m - n), P = S.map(s => this.p(s, 0, y ? { y: y(s) } : {})), run = [0]; P.forEach((q, i) => { if (i) run.push(run[i - 1] + Math.hypot(q[0] - P[i - 1][0], q[2] - P[i - 1][2])); });
    const d = s => { const i = clamp(S.findLastIndex(k => k <= s), 0, S.length - 2); return n2(lerp(run[i], run[i + 1], clamp((s - S[i]) / (S[i + 1] - S[i]), 0, 1))); }, span = list => list.map(k => ({ ...k, at: k.at.map(d) }));
    this.extra.kiteTow = true;
    this.extra.kiteRoute = { path: P, ...(pickup === undefined ? {} : { pickup: d(pickup) }), release: d(release), ...(speeds ? { speeds: speeds.map(([s, v]) => [d(s), v]) } : {}), ...(flights.length ? { flights: span(flights) } : {}), ...(shots.length ? { shots: span(shots) } : {}), ...rest };
    return this;
  }
}

/** One job to a colour: see look.mjs. A course's settings may name its own. */
export const COLOURS = { ...PAINT, ...SITE_COLOURS };

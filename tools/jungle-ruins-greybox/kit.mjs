// The part kit of Jungle Ruins' grey box layout: right-angled masonry placed on straight LEGS.
//
// A leg is a stretch with an origin and one of four headings. Everything on it is given as
//   f = metres forward along the leg, r = metres to the right of it, y = height above the leg's own floor (its `y`)
// so a place can be moved or turned without touching its insides. Heights in the file are world metres.
//
// Two rules of the engine shape this kit:
//  - Box platforms have solid sides, ledges to catch and edges to grind. Polygon platforms and plain meshes have no
//    side collision. So every floor here is made of boxes.
//  - Every box keeps its own grind edges, also where it touches its neighbour. So floors are sliced across the line of
//    travel: the seams then run crosswise, and only true edges along the travel can be ground.

/** Colour says what a surface does. Plain greys and greens are scenery. */
export const C = {
  floor: '#d3c4a1', floor2: '#c7b68f', // the road
  ledge: '#e6cf94', // blocks and ledges to climb
  temple: '#bba884', temple2: '#a99672', // the Great Temple's own mass
  option: '#9cc4b6', // a way that is not the road: secrets, crystal, extra boxes
  move: '#e0bb6c', // it moves: slot steps, lifts
  warn: '#d9534a', // it falls: crumbling slabs, crushers
  rail: '#ffd24a',
  back: '#6f655a', // the dark panel behind a net
  wall: '#8f959c', wall2: '#7c838b', // walls that only stop you
  jungle: '#7f9078', jungle2: '#6e8068', // banks and crowns
  pit: '#2b2a30', deep: '#39463f', // the bottom of a deadly hole
  water: '#6fb3cf', shallow: '#a3dcd6', sand: '#ead7a8',
};
/** Camera shots for `view`: a face he climbs left, right and up · one tall net seen from its foot · a first look at something huge · a tall front seen whole while he walks up to it. */
export const SHOT = {
  climb: { dist: 16.5, tilt: 12, aim: 2.8, fov: 58, feather: 6 },
  net: { dist: 16, tilt: -5, aim: 3.2, fov: 49, feather: 3 },
  vista: { dist: 16, tilt: 4, aim: 5, fov: 59, feather: 6 },
  tall: { dist: 16, tilt: -9, aim: 6.5, fov: 59, feather: 6 },
};
const HEAD = {
  N: { f: [0, -1], r: [1, 0], yaw: 0 },
  E: { f: [1, 0], r: [0, 1], yaw: -90 },
  S: { f: [0, 1], r: [-1, 0], yaw: 180 },
  W: { f: [-1, 0], r: [0, -1], yaw: 90 },
};
export const r3 = v => { const q = Math.round(v * 1000) / 1000; return Object.is(q, -0) ? 0 : q; };
const wrap = d => { let a = ((d % 360) + 360) % 360; if (a > 180) a -= 360; return r3(a); };
/** Built crate size. The level sets crateLayoutRevision 1, so boxes that touch are this far apart in the data too. */
export const BOX = 1.152;

/** The game's own way of rounding a drawn path (src/pathNodes.ts), so a beam follows its rail exactly. Points [x, z, radius, y] in, [x, y, z] out. */
export function roundCorners(pts) {
  const out = [], push = (x, y, z) => { const l = out.at(-1); if (!l || (l[0] - x) ** 2 + (l[2] - z) ** 2 >= 4e-4) out.push([x, y, z]); };
  pts.forEach(([x, z, r = 0, y = 0], i) => {
    const A = pts[i - 1], B = pts[i + 1]; if (r <= .01 || !A || !B) return push(x, y, z);
    const iL = Math.hypot(x - A[0], z - A[1]), oL = Math.hypot(B[0] - x, B[1] - z); if (iL < 1e-4 || oL < 1e-4) return push(x, y, z);
    const t = Math.min(r, iL * .49, oL * .49), a = [x - (x - A[0]) / iL * t, y + ((A[3] ?? 0) - y) * t / iL, z - (z - A[1]) / iL * t], b = [x + (B[0] - x) / oL * t, y + ((B[3] ?? 0) - y) * t / oL, z + (B[1] - z) / oL * t];
    for (let k = 0; k <= 6; k++) { const u = k / 6, w0 = (1 - u) ** 2, w1 = 2 * u * (1 - u), w2 = u * u; push(w0 * a[0] + w1 * x + w2 * b[0], w0 * a[1] + w1 * y + w2 * b[1], w0 * a[2] + w1 * z + w2 * b[2]); }
  });
  return out;
}

export class Course {
  components = []; groups = []; route = []; alts = []; lane = []; sections = []; checkpoints = 0; grp = 0;
  /** Starts a place: its own editor group, and its own stretch of the bot's route. */
  section(id, name) {
    this.grp = 100 + this.sections.length;
    this.groups.push({ id: this.grp, nm: `${String(this.sections.length + 1).padStart(2, '0')} ${name}`, editorOnly: true });
    this.sections.push({ id, name, laneFrom: this.lane.length });
    return this;
  }
  get place() { return this.sections.at(-1)?.name ?? 'Course'; }
  add(c) {
    const q = { ...c, grp: c.grp ?? this.grp };
    if (q.nm && !q.nm.includes(':')) q.nm = `${this.place}: ${q.nm}`;
    if (q.nm && q.nm.length > 118) q.nm = q.nm.slice(0, 118);
    this.components.push(q);
    return q;
  }
  leg(x, y, z, dir) { return new Leg(this, x, y, z, dir); }
  /** A box between two world corners. */
  box([x0, y0, z0], [x1, y1, z1], { t = 'platform', c = C.wall, nm = 'block', ...more } = {}) {
    const s = [Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)].map(r3), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    return this.add({ t, p: [r3(cx), r3(t === 'wall' ? Math.min(y0, y1) : (y0 + y1) / 2), r3(cz)], s, tex: 'solid', color: c, nm, ...more });
  }
  /**
   * Deadly ground between two world corners: he is lost at height `y`; the dark jungle floor he sees lies a little lower. A rider who tumbles off a
   * rail cannot be hurt for a second or so and would drop right through, so there is always something under it that holds him: that floor, or,
   * where nothing is to be seen (`floor: false`), a hidden plate.
   */
  pit(x0, x1, z0, z1, y, { c = C.deep, floor = true, ...more } = {}) {
    if (floor) this.box([x0, y - 2.6, z0], [x1, y - 1.4, z1], { t: 'wall', c, nm: 'jungle floor', solid: false });
    this.add({ t: 'ramp', p: [r3((x0 + x1) / 2), r3(y - 1.38), r3((z0 + z1) / 2)], len: r3(Math.abs(z1 - z0)), w: r3(Math.abs(x1 - x0)), rise: 0, invisible: true, edgeGrinding: false, nm: 'under the pit' });
    return this.add({ t: 'pit', p: [r3((x0 + x1) / 2), r3(y), r3((z0 + z1) / 2)], s: [r3(Math.abs(x1 - x0)), 1, r3(Math.abs(z1 - z0))], invisible: true, nm: 'pit', ...more });
  }
  /** One knot of the camera lane, at floor height. */
  cam(x, y, z, radius) { this.lane.push({ t: 'camnode', p: [r3(x), r3(y), r3(z)], ...(radius ? { radius } : {}), grp: 99 }); }
  move(m) { (this.side ?? this.route).push({ in: this.sections.at(-1)?.id, ...m }); }
  /** A second way (a fork, a secret, the climb back out of a hole): the moves made inside `record` are played on their own, from `start`. */
  alt(name, start, record, heading = null) { const moves = this.side = []; record(); this.side = null; this.alts.push({ in: this.sections.at(-1)?.id, name, start, heading, moves }); }
  /** The camera lane's length in metres, with its climbs. */
  length(from = 0, to = this.lane.length) { let n = 0; for (let i = from + 1; i < to; i++) n += Math.hypot(...[0, 1, 2].map(k => this.lane[i].p[k] - this.lane[i - 1].p[k])); return n; }
}

/** The way he looks when he climbs something turned by `turn`, as [along, right]. */
const into = turn => ({ 0: [1, 0], 90: [0, -1], '-90': [0, 1], 180: [-1, 0] })[turn] ?? [Math.cos(turn * Math.PI / 180), -Math.sin(turn * Math.PI / 180)];

export class Leg {
  constructor(course, x, y, z, dir) { Object.assign(this, { course, x, y, z, dir, h: HEAD[dir] }); }
  /** A place in the world. */
  at(f, r = 0, y = 0) { const { f: F, r: R } = this.h; return [r3(this.x + F[0] * f + R[0] * r), r3(this.y + y), r3(this.z + F[1] * f + R[1] * r)]; }
  yaw(plus = 0) { return wrap(this.h.yaw + plus); }
  /** Another leg starting on this one, turned 'left', 'right' or not at all. */
  from(f, r = 0, y = 0, turn = '') {
    const ring = 'NESW', i = ring.indexOf(this.dir) + (turn === 'right' ? 1 : turn === 'left' ? 3 : turn === 'back' ? 2 : 0), p = this.at(f, r, y);
    return new Leg(this.course, p[0], p[1], p[2], ring[i % 4]);
  }
  /** Size [across, high, along] turned into world x, y, z. */
  size(across, high, along) { return (this.dir === 'N' || this.dir === 'S' ? [across, high, along] : [along, high, across]).map(r3); }

  // ------------------------------------------------------------------ mass --
  /** A block from f0 to f1 and r0 to r1. Its top is at `y`; it reaches down `h` metres, or to `bottom` (leg height). */
  block(f0, f1, r0, r1, y, { h = 1.2, bottom, c = C.floor, nm = 'floor', t = 'platform', ...more } = {}) {
    const low = bottom ?? y - h, p = this.at((f0 + f1) / 2, (r0 + r1) / 2, t === 'wall' ? low : (y + low) / 2);
    return this.course.add({ t, p, s: this.size(Math.abs(r1 - r0), y - low, Math.abs(f1 - f0)), tex: 'solid', color: c, nm, ...more });
  }
  /** A floor `len` long and `w` wide, centred on `r`. */
  floor(f, len, w, y = 0, { r = 0, ...more } = {}) { return this.block(f, f + len, r - w / 2, r + w / 2, y, more); }
  /** A wall that only stops you: no ledge to hang from. From `y0` up to `y1`. */
  wall(f0, f1, r0, r1, y0, y1, { c = C.wall, nm = 'wall', ...more } = {}) { return this.block(f0, f1, r0, r1, y1, { bottom: y0, c, nm, t: 'wall', ...more }); }
  /** A square pillar top to land on, standing on `bottom`. */
  pillar(f, r, y, w = 3, { d = w, bottom = -8, c = C.floor, nm = 'pillar', ...more } = {}) { return this.block(f - d / 2, f + d / 2, r - w / 2, r + w / 2, y, { bottom, c, nm, ...more }); }
  /** A slope from height y0 at f0 to y1 at f1. */
  ramp(f0, f1, y0, y1, w, { r = 0, c = C.floor2, nm = 'ramp', ...more } = {}) {
    return this.course.add({ t: 'ramp', p: this.at((f0 + f1) / 2, r, Math.min(y0, y1)), len: r3(Math.abs(f1 - f0)), rise: r3(Math.abs(y1 - y0)), w, yaw: this.yaw(y1 >= y0 ? 0 : 180), tex: 'solid', color: c, nm, ...more });
  }
  /**
   * The stone inside a slope. A ramp has no solid sides: without a body he walks into it from beside, and through it. Low steps in its own
   * outline, a little under its surface and `inset` metres inside its sides; `bottom` is the floor it stands on.
   */
  body(f0, f1, y0, y1, w, { r = 0, bottom = Math.min(y0, y1), inset = .55, tread = 1 } = {}) {
    const at = f => y0 + (y1 - y0) * (f - f0) / (f1 - f0), n = Math.max(1, Math.round((f1 - f0) / tread));
    for (let i = 0; i < n; i++) { const a = f0 + (f1 - f0) * i / n, b = f0 + (f1 - f0) * (i + 1) / n, y = Math.min(at(a), at(b)) - .06; if (y > bottom + .25) this.block(a, b, r - w / 2 + inset, r + w / 2 - inset, y, { bottom: bottom - .05, c: C.floor2, nm: 'body of the slope', edgeGrinding: false }); }
  }
  /**
   * A floor drawn as a map, the far row first, as it is seen on screen. One letter is one tile.
   *   '#' floor · '.' or ' ' nothing · '1'-'9' floor raised by that many `step`s · others: see `legend`
   * legend: { a: { y: 1.2, c: C.option, hole: false, put: (leg, f, r, y) => {…} } } — `put` gets the tile's middle.
   * `f` is the near edge, `r` the left edge. Rows are joined into boxes across the travel, so no seam can be ground.
   */
  tiles(art, { f = 0, r = 0, cell = 2, along = cell, y = 0, step = 1.2, h = 1.2, bottom, c = C.floor, nm = 'floor', legend = {}, ...more } = {}) {
    const rows = art.replace(/^\s*\n|\n\s*$/g, '').split('\n').map(s => s.replace(/\s+$/, '')), pad = Math.min(...rows.filter(s => s.trim()).map(s => s.length - s.trimStart().length));
    const grid = rows.map(s => s.slice(pad)).reverse(), wide = Math.max(...grid.map(s => s.length));
    const kind = ch => {
      if (ch === undefined || ch === '.' || ch === ' ') return null;
      const L = legend[ch];
      if (L?.hole) return null;
      if (/[1-9]/.test(ch) && !L) return { y: y + step * +ch, c };
      return { y: y + (L?.y ?? 0), c: L?.c ?? c, ...(L?.more ? { more: L.more } : {}) };
    };
    const key = k => k && `${k.y}|${k.c}|${JSON.stringify(k.more ?? 0)}`, open = new Map();
    const runs = row => { const out = []; for (let i = 0; i < wide; i++) { const k = kind(row[i]), q = key(k); if (!k) continue; const last = out.at(-1); if (last && last.q === q && last.b === i) last.b++; else out.push({ a: i, b: i + 1, k, q }); } return out; };
    const shut = (o, end) => this.block(f + o.from * along, f + end * along, r + o.a * cell, r + o.b * cell, o.k.y, { h, bottom, c: o.k.c, nm, ...more, ...(o.k.more ?? {}) });
    grid.forEach((row, j) => {
      const now = new Map(runs(row).map(o => [`${o.a}-${o.b}-${o.q}`, o]));
      for (const [id, o] of open) if (!now.has(id)) { shut(o, j); open.delete(id); }
      for (const [id, o] of now) if (!open.has(id)) open.set(id, { ...o, from: j });
    });
    for (const o of open.values()) shut(o, grid.length);
    grid.forEach((row, j) => [...row].forEach((ch, i) => { const L = legend[ch]; if (L?.put) L.put(this, f + (j + .5) * along, r + (i + .5) * cell, L.hole ? y : y + (L.y ?? 0)); }));
    return { f0: f, f1: f + grid.length * along, r0: r, r1: r + wide * cell };
  }
  /** `n` steps up (or down with a negative rise) from f. Each is a block down to `bottom`. Gives where they end. */
  steps(f, n, { rise = 1.4, run = 3, w = 8, r = 0, y = 0, bottom, c = C.ledge, nm = 'step', skip = [] } = {}) {
    for (let i = 0; i < n; i++) if (!skip.includes(i)) this.block(f + i * run, f + (i + 1) * run, r - w / 2, r + w / 2, y + (i + 1) * rise, { bottom: bottom ?? y - 1, c, nm: `${nm} ${i + 1}` });
    return { f: f + n * run, y: y + n * rise };
  }

  // ---------------------------------------------------------------- climbs --
  /**
   * A net to climb. `face` = where the front of its wall stands along the leg, `r` = the net's middle, `y` = its top, level with the deck behind it.
   * turn 90: on a wall at his LEFT, -90: at his RIGHT, 180: on a wall whose front looks away from him. Then `r` is the wall's front and `face` the
   * net's middle (for 180 as for 0). `w` 2.4 to 12.8, `len` 2.4 to 30.
   */
  net(face, r, y, { len = 5.6, w = 4.8, turn = 0, amp = 0, back = true, nm = 'net', off = .46, ...more } = {}) {
    const [df, dr] = into(turn); if (back) this.panel(face, r, y, len, w, { turn });
    return this.course.add({ t: 'rigging', p: this.at(face - df * off, r - dr * off, y), len, w, yaw: this.yaw(turn), amp, nm, ...more });
  }
  ladder(face, r, y, { len = 5.6, turn = 0, nm = 'ladder', off = .46, t = 'ladder', ...more } = {}) { const [df, dr] = into(turn); return this.course.add({ t, p: this.at(face - df * off, r - dr * off, y), len, yaw: this.yaw(turn), nm, ...more }); }
  /** The dark panel that makes a net easy to see. Only looked at, he passes through it. */
  panel(face, r, y, len, w, { turn = 0, nm = 'net panel', c = C.back, ...more } = {}) {
    const [df, dr] = into(turn), o = this.at(face - df * .06, r - dr * .06, y - len), v = [];
    for (const [u, h] of [[-1, 0], [1, 0], [1, len - .25], [-1, len - .25]]) { const q = this.at(face - df * .06 - dr * u * (w / 2 + .3), r - dr * .06 + df * u * (w / 2 + .3), y - len + h); v.push(...q.map((n, i) => r3(n - o[i]))); }
    return this.course.add({ t: 'mesh', p: o, vertices: v, indices: [0, 1, 2, 0, 2, 3], solid: false, doubleSided: true, flatShading: true, edgeGrinding: false, tex: 'solid', color: c, nm, ...more });
  }
  /** A step that slides into the wall on its `side` ('front', 'left', 'right', 'back'). `y` is its top; it comes `d` out. */
  slot(f, r, y, { w = 3.4, d = 3, h = .7, cycle = 4, beats = 2, beat = 0, slide, side = 'front', c = C.move, nm = 'slot step', ...more } = {}) {
    return this.course.add({ t: 'slotstep', p: this.at(f, r, y), s: [w, h, d], yaw: this.yaw({ front: 0, left: 90, right: -90, back: 180 }[side]), cycle, beats, beat, ...(slide ? { slide } : {}), tex: 'solid', color: c, nm, ...more });
  }
  crumble(f, r, y, { w = 3, d = 3, h = .5, shake = 1, c = C.warn, nm = 'loose slab', ...more } = {}) { return this.course.add({ t: 'crumble', p: this.at(f, r, y), s: this.size(w, h, d), shake, tex: 'solid', color: c, nm, ...more }); }
  crusher(f, r, y, { w = 4, h = 3, d = 3, cycle = 3.2, phase = 0, nm = 'crusher', ...more } = {}) { return this.course.add({ t: 'crusher', p: this.at(f, r, y), s: this.size(w, h, d), cycle, phase, tex: 'solid', color: C.warn, nm, ...more }); }
  /** A block that slides or lifts. axis: 'f' along the leg, 'r' across it, 'y' up. `y` is its top in mid travel. */
  mover(f, r, y, { w = 4, d = 4, h = .8, axis = 'y', amp = 3, speed = .8, phase = 0, c = C.move, nm = 'lift', ...more } = {}) {
    const world = axis === 'y' ? 'y' : (axis === 'f') === (this.dir === 'N' || this.dir === 'S') ? 'z' : 'x';
    return this.course.add({ t: 'mover', p: this.at(f, r, y), s: this.size(w, h, d), axis: world, amp, speed, phase, tex: 'solid', color: c, nm, ...more });
  }

  // ----------------------------------------------------------------- rails --
  /**
   * A rail through [f, r, y] or [f, r, y, corner radius] knots. The game draws it as a thin grey pipe, so a coloured beam goes
   * under it: that is what he sees from afar. The beam is only looked at.
   */
  rail(knots, { nm = 'rail', c = C.rail, beam = true, ...more } = {}) {
    const o = this.at(knots[0][0], knots[0][1], knots[0][2]);
    const pts = knots.map(([f, r, y, radius = 0]) => { const q = this.at(f, r, y); return [r3(q[0] - o[0]), r3(q[2] - o[2]), radius, r3(q[1] - o[1])]; });
    if (beam) {
      const way = roundCorners(pts), v = [], ix = [], n = way.length;
      way.forEach((q, i) => {
        const a = way[Math.max(0, i - 1)], b = way[Math.min(n - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, sx = -(b[2] - a[2]) / d, sz = (b[0] - a[0]) / d;
        for (const [w, y] of [[-.27, -.09], [.27, -.09], [.17, -.5], [-.17, -.5]]) v.push(r3(q[0] + sx * w), r3(q[1] + y), r3(q[2] + sz * w));
        if (i) for (let k = 0; k < 4; k++) { const p = (i - 1) * 4 + k, r = (i - 1) * 4 + (k + 1) % 4; ix.push(p, r, p + 4, r, r + 4, p + 4); }
      });
      this.course.add({ t: 'mesh', p: o, vertices: v, indices: ix, solid: false, doubleSided: true, flatShading: true, edgeGrinding: false, tex: 'solid', color: c, nm: `${nm} beam` });
    }
    return this.course.add({ t: 'rail', p: o, pts, tex: 'solid', color: c, nm, ...more });
  }

  // --------------------------------------------------------------- pickups --
  crate(f, r, y = 0, kind = 'wood', more = {}) { return this.course.add({ t: 'crate', p: this.at(f, r, y), kind, ...more }); }
  /**
   * A stack drawn from the front, top row first: 'w' wood · 'b' bouncy · 'B' steel arrow · 'm' steel · 'x' nitro · 't' TNT ·
   * 'l' life · 'q' multi-hit · '.' nothing. Middle of the bottom row at (f, r). `deep` repeats it away from the player.
   */
  crates(f, r, art, y = 0, { deep = 1, more = {} } = {}) {
    const K = { w: 'wood', b: 'bouncy', B: 'metalbounce', m: 'metal', x: 'nitro', t: 'tnt', l: 'life', q: 'multihit' }, rows = art.split('/').reverse();
    for (let k = 0; k < deep; k++) rows.forEach((row, j) => [...row].forEach((ch, i) => { if (K[ch]) this.crate(f + k * BOX, r + (i - (row.length - 1) / 2) * BOX, y + j * BOX, K[ch], more); }));
  }
  fruit(f, r = 0, y = 0) { this.course.add({ t: 'wumpa', p: this.at(f, r, y + .9) }); }
  /** A line of fruit from (f0, r0, y0) to (f1, r1, y1), `n` of them. */
  trail(f0, f1, { r0 = 0, r1 = r0, y0 = 0, y1 = y0, n = Math.max(2, Math.round(Math.abs(f1 - f0) / 2.4)) } = {}) { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0; this.fruit(f0 + (f1 - f0) * t, r0 + (r1 - r0) * t, y0 + (y1 - y0) * t); } }
  /** Fruit on the arc of a jump from one edge to the next. */
  arc(f0, f1, { r0 = 0, r1 = r0, y0 = 0, y1 = y0, up = 1.7, n = 3 } = {}) { for (let i = 0; i < n; i++) { const t = (i + 1) / (n + 1); this.fruit(f0 + (f1 - f0) * t, r0 + (r1 - r0) * t, y0 + (y1 - y0) * t + up * 4 * t * (1 - t)); } }
  checkpoint(f, r = 0, y = 0, nm = '') { this.course.checkpoints++; return this.course.add({ t: 'checkpoint', p: this.at(f, r, y), nm: `Checkpoint ${this.course.checkpoints}${nm ? `: ${nm}` : ''}` }); }
  /** A pit under this leg. */
  pit(f0, f1, r0, r1, y, more) { const a = this.at(f0, r0, y), b = this.at(f1, r1, y); return this.course.pit(Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[2], b[2]), Math.max(a[2], b[2]), a[1], more); }
  /** walk: 'across' the leg or 'along' it. */
  enemy(foe, f, r, y = 0, { walk = 'across', range = 2.5, speed = 2.4, nm = foe, ...more } = {}) { return this.course.add({ t: 'enemy', foe, p: this.at(f, r, y), range, speed, yaw: this.yaw(walk === 'across' ? 0 : 90), nm, ...more }); }
  put(t, f, r, y, more = {}) { return this.course.add({ t, p: this.at(f, r, y), ...more }); }

  // -------------------------------------------------------- camera and route --
  cam(f, r = 0, y = 0, radius) { const p = this.at(f, r, y); this.course.cam(p[0], p[1], p[2], radius); return this; }
  /**
   * A camera shot that only frames: it never turns the stick or the lane. It works while he is inside the box (leg metres),
   * fading over `feather` metres at its faces, so give the box `feather` metres more than he can reach, also up and down.
   * The lens keeps `dist` metres behind him, `tilt` degrees above level (negative: below, looking up), aims `aim` metres above
   * his feet, and looks `turn` degrees to the right of the leg. Nothing stops the lens: keep that room clear.
   */
  view(f0, f1, r0, r1, y0, y1, { dist, tilt, aim, fov, feather, turn = 0, nm = 'view' } = SHOT.climb) {
    const p = this.at((f0 + f1) / 2, (r0 + r1) / 2, (y0 + y1) / 2), k = Math.PI / 180, { f: F, r: R } = this.h, flat = dist * Math.cos(tilt * k), a = -flat * Math.cos(turn * k), b = -flat * Math.sin(turn * k);
    return this.course.add({ t: 'camnode', p, s: this.size(Math.abs(r1 - r0), Math.abs(y1 - y0), Math.abs(f1 - f0)), cameraView: true, cameraPresentationOnly: true, cameraKeepDistance: true, radius: feather,
      cameraPosition: [r3(p[0] + F[0] * a + R[0] * b), r3(p[1] + dist * Math.sin(tilt * k)), r3(p[2] + F[1] * a + R[1] * b)], cameraTarget: [...p], cameraFollowDistance: dist, cameraFollowTargetHeight: aim, cameraFov: fov, nm });
  }
  /** Moves for the scripted player (bot.mjs). Places are kept as world points. */
  run(f, r = 0, more = {}) { this.course.move({ do: 'run', to: this.at(f, r, more.y ?? 0), ...more }); return this; }
  /** A jump from the edge at (f, r) to a landing at (f1, r1), `y1` high. */
  hop(f, f1, { r = 0, r1 = r, y = 0, y1 = y, ...more } = {}) { this.course.move({ do: 'hop', edge: this.at(f, r, y), to: this.at(f1, r1, y1), ...more }); return this; }
  /** Anything else the bot knows, with its points given on this leg. */
  act(what, f, r, y, more = {}) { this.course.move({ do: what, to: this.at(f, r, y), ...more }); return this; }
}

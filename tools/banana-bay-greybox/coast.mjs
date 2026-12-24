// The part kit of Banana Bay's grey box: a winding course SPINE, and the coast's pieces placed on it.
// A place on the course is (s, u, y): `s` metres along, `u` metres to the right (the sea side; the land is negative), `y` high.
// Headings: 0 runs along -Z, a left turn adds to it. A component's yaw that faces him as he comes is the heading itself.
export const COLOR = {
  sand: '#ecd9a9', wetsand: '#d3bd8c', turf: '#a9bd77', rock: '#cfa277', rock2: '#b98a63', cap: '#e3c08f', cave: '#a27c60',
  board: '#c08a54', board2: '#a87546', post: '#7d5a3c', rope: '#e6d3a0', deep: '#2f86b3', sea: '#5fb7cf', foam: '#eaf7f4',
  trunk: '#a98659', leaf: '#6fa858', vine: '#86b560', bush: '#7eb060', hut: '#c79c69', hull: '#8a6446', cloth: '#ef7d57', pipe: '#e59a63', stone: '#bfa78c', iron: '#6d6f78',
};
export const SEA = -.36, G = .96;
const DEG = Math.PI / 180, ORANGE = '#f08a2e';
export const r3 = v => { const r = Math.round(v * 1000) / 1000; return r === 0 ? 0 : r; };
export const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = t => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
/** The same number every time for the same place. */
export const rand = (...k) => { let h = 2166136261; for (const v of k.join('|')) { h ^= v.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** A number, a function of s, or knots [[s, value], …] eased between. */
export const curve = v => typeof v === 'function' ? v : Array.isArray(v) ? s => { if (s <= v[0][0]) return v[0][1]; for (let i = 1; i < v.length; i++) if (s <= v[i][0]) return mix(v[i - 1][1], v[i][1], smooth((s - v[i - 1][0]) / (v[i][0] - v[i - 1][0] || 1))); return v.at(-1)[1]; } : () => v;
export const line = v => typeof v === 'function' ? v : Array.isArray(v) ? s => { if (s <= v[0][0]) return v[0][1]; for (let i = 1; i < v.length; i++) if (s <= v[i][0]) return mix(v[i - 1][1], v[i][1], (s - v[i - 1][0]) / (v[i][0] - v[i - 1][0] || 1)); return v.at(-1)[1]; } : () => v;

/** The true size of each scenery model, in metres: width, height, depth. Their fronts look along local +Z. */
export const SIZE = {
  sunnycliff: [12, 13.142, 5.635], custardgorgecliff: [50, 25.951, 29.267], custarderodedcliff: [50, 21.434, 46.008], bayrock: [16, 9, 13], custardshoreboulder: [9.19, 2.98, 10],
  treehousemossrock: [5, 3, 4], treehousecavearch: [14, 10, 5], trialsv2cavewalla: [12, 10, 6], trialsv2cavewallb: [12, 10, 6], trialsv2caveroofa: [18, 5, 8], crownstalactitevault: [21, 7.7, 15.6],
  crowncrashskylight: [18.3, 6, 17.9], crowngrottofloor: [20, 10, 22], crownvaultfloor: [30, 25.8, 52], hollowwallrock: [46.4, 23, 30.2], crowncrashheadland: [180, 73, 117.9], coastv2ledge: [10, 10.115, 8.597],
  desertvista82: [24.2, 49.9, 31.6], desertvista78: [45.6, 34.8, 45.8], deserthoodoolow: [14, 9, 12], baytrunk: [4, 8, 3.1], baycrown: [8, 3.6, 7.9], bayvine: [2.4, 4.2, 1.3], crowntropicalpalm: [10.9, 17, 10.1],
  sunnyhibiscus: [2.6, 1.31, 2.6], mapbanana: [4, 4, 4], custardclifffoliage: [12, 8.97, 12], trialsv2crabshack: [10, 8, 9], trialsv2porchhut: [8, 5.5, 7], treehouseporchhut: [7, 5, 6], treehousecrabshack: [9, 7, 8],
  grovecamp: [4.8, 3.5, 4.2], trialsv2awning: [4.5, .5, 2.2], kookterrace: [5.4, 4.7, 5.3], treehousebridgeend: [7, 2.5, 4], crownmooringpiles: [8.3, 7, 2.2], crowncrashoakarch: [14, 9.4, 3.5], hollowtimberrib: [26.2, 23, 12.9],
  crownshipribs: [17, 18.1, 4.7], crownhullpanel: [12, 6.6, 2.1], crownsterngallery: [19, 9.8, 5.5], crowncrashexteriorship: [20.9, 28.8, 60], crowncargolighter: [8, 13.1, 20], crowncargostack: [4.5, 2.9, 3.7],
  crownnavalcannon: [2.5, 2.5, 4.5], crownbrasslantern: [1.4, 1.6, .8], trialsv2halfpipeend: [8, 4, 2.5], trialsv2rockstepsa: [7, 2.5, 8], crowncrashboardwalk: [4.3, 3.9, 12],
};

export class Coast {
  components = []; groups = []; lane = []; route = []; sections = []; sides = []; notes = [];
  nodes = [{ s: 0, x: 0, z: 0, h: 0 }]; group = 100; seed = 1; base = 0;
  /** The end of the course so far, in the metres of the act being built. */
  get S() { return this.nodes.at(-1).s - this.base; } set S(v) { /* (read off the nodes) */ }
  /** Starts act `n`: from here on every `s` counts from this spot, so an act reads the same alone or behind the others. */
  begin(n) { this.base = this.nodes.at(-1).s; this.seed = n * 1000 + 1; }

  // ------------------------------------------------------------ the spine --
  /** Lengthens the course by `len` metres, turning `turn` degrees (left is positive); the bend eases in and out. Gives [from, to]. */
  go(len, turn = 0) {
    const n = Math.max(1, Math.round(len)), from = this.nodes.at(-1).s, ds = len / n, h0 = this.nodes.at(-1).h, k = .28, peak = 1 / (1 - k);
    const part = t => t < k ? peak * t * t / (2 * k) : t > 1 - k ? 1 - peak * (1 - t) ** 2 / (2 * k) : peak * (t - k / 2);
    for (let i = 1; i <= n; i++) {
      const a = this.nodes.at(-1), h = h0 + turn * part((i - .5) / n);
      this.nodes.push({ s: from + ds * i, x: a.x - Math.sin(h * DEG) * ds, z: a.z - Math.cos(h * DEG) * ds, h: h0 + turn * part(i / n) });
    }
    return [from - this.base, this.S];
  }
  at(s) {
    const N = this.nodes, last = N.length - 1, end = N[last].s; s += this.base;
    if (s <= 0) return { x: Math.sin(N[0].h * DEG) * -s, z: -s * Math.cos(N[0].h * DEG), h: N[0].h };
    if (s >= end) { const a = N[last], d = s - end; return { x: a.x - Math.sin(a.h * DEG) * d, z: a.z - Math.cos(a.h * DEG) * d, h: a.h }; }
    let lo = 0, hi = last; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (N[m].s <= s) lo = m; else hi = m; }
    const a = N[lo], b = N[hi], t = (s - a.s) / (b.s - a.s); return { x: mix(a.x, b.x, t), z: mix(a.z, b.z, t), h: mix(a.h, b.h, t) };
  }
  p(s, u, y) { const c = this.at(s), h = c.h * DEG; return [r3(c.x + Math.cos(h) * u), r3(y), r3(c.z - Math.sin(h) * u)]; }
  yaw(s, plus = 0) { return r3(this.at(s).h + plus); }

  // --------------------------------------------------------------- writing --
  section(id, name) { this.group = 100 + this.sections.length; this.groups.push({ id: this.group, nm: name, editorOnly: true }); this.sections.push({ id, name, from: this.base + this.S }); }
  add(c) { const q = { ...c, grp: c.grp ?? this.group }; for (const k of Object.keys(q)) if (q[k] === undefined) delete q[k]; const w = this.sliding(q); this.components.push(w); return w; }
  /** An unseen wall that stands askew is cut into steps by the game, and whoever runs into it stops dead. Built as a wall along a line it has true faces: he slides round it. */
  sliding(c) {
    const off = Math.abs((((c.yaw ?? 0) % 90) + 90) % 90); if (c.t !== 'wall' || !c.invisible || c.pts || Math.min(off, 90 - off) < 1) return c;
    const { s: [x, y, z], yaw, ...rest } = c, long = z >= x, end = v => this.turned([long ? [0, v] : [v, 0]], yaw)[0], a = end(-Math.max(x, z) / 2), b = end(Math.max(x, z) / 2);
    return { ...rest, t: 'wallpath', p: [r3(c.p[0] + a[0]), c.p[1], r3(c.p[2] + a[1])], w: r3(Math.min(x, z)), rise: r3(y), pts: [[0, 0], [r3(b[0] - a[0]), r3(b[1] - a[1])]], edgeGrinding: false };
  }
  /** The height of the line he runs, for the camera: [s, y]. */
  y(s, y) { this.lane.push([r3(s + this.base), y]); }

  // --------------------------------------------------------------- scenery --
  /** A model, `size` metres (or a number: times its true size), its base at y, turned `turn` from facing him. */
  model(dkind, s, u, y, size = 1, { turn = 0, color = COLOR.rock, solid = false, nm = dkind, ...more } = {}) {
    const z = typeof size === 'number' ? SIZE[dkind].map(v => r3(v * size)) : size.map(r3);
    return this.add({ t: 'decor', dkind, p: this.p(s, u, y), s: z, yaw: this.yaw(s, turn), scenerySolid: solid, solid: false, color, nm, ...more });
  }
  /**
   * The cliff wall along one side (-1 the land, 1 the sea): overlapping slabs of sandstone facing the course, `u` out from the
   * centreline, `h` high from `base`, with bigger rock behind to close the sky. Stop him with `fence`.
   */
  cliff(s0, s1, { side = -1, u = 9, h = 20, base = -1, step = 10.5, back = true, green = .6, color = COLOR.rock, k = 1, nm = 'cliff' } = {}) {
    const U = curve(u), H = curve(h), own = this.seed++, n = Math.max(1, Math.round((s1 - s0) / (step * k)));
    for (let i = 0; i <= n; i++) {
      const s = mix(s0, s1, i / n), r = q => rand(own, i, q), high = H(s) * (.8 + r(1) * .34), w = (13.5 + r(2) * 4) * k, d = (8 + r(3) * 3) * k, face = side * (U(s) + d * .34 + r(4) * 1.4 * k);
      this.model('sunnycliff', s, face, base, [w, high, d], { turn: side * -90 + (r(5) - .5) * 24, color: i % 3 === 1 ? COLOR.rock2 : color, nm });
      if (back && i % 2 === 0) this.model(i % 4 ? 'custardgorgecliff' : 'sunnycliff', s + 4, side * (U(s) + (21 + r(6) * 5) * k), base, [(38 + r(7) * 10) * k, high * (1.12 + r(8) * .42), (26 + r(9) * 6) * k], { turn: side * -90 + (r(10) - .5) * 18, color: COLOR.rock2, nm: `${nm} behind` });
      if (r(11) < green) { const top = base + high * .96; // a green rim: palms, broad leaves and vines over the edge
        if (r(12) < .45) this.palm(s + r(13) * 4 - 2, face + side * 1.6, top - .6, { k: .8 + r(14) * .5, turn: side * -90 + (r(15) - .5) * 120 });
        else this.model('mapbanana', s + r(13) * 5 - 2.5, face + side * .8, top - .7, .9 + r(14) * .8, { turn: r(15) * 360, color: COLOR.bush, nm: 'broad leaves' });
        if (r(16) < .6) this.model('bayvine', s + r(17) * 6 - 3, side * (U(s) - .2 + r(4) * 1.4 * k), base + high * (.5 + r(18) * .2), [3.4, high * .3, 1.6], { turn: side * -90 + (r(19) - .5) * 20, color: COLOR.vine, nm: 'hanging vine' }); }
    }
  }
  /** An unseen wall that keeps him on the course. */
  fence(s0, s1, side, { u = 9, y = -2, h = 30, thick = .6, nm = 'edge of the course' } = {}) {
    const U = curve(u), n = Math.max(1, Math.ceil((s1 - s0) / 4)), o = this.p(s0, side * U(s0), 0);
    return this.add({ t: 'coastwall', p: [o[0], r3(y), o[2]], w: thick, rise: h, nm, pts: Array.from({ length: n + 1 }, (_, i) => { const s = mix(s0, s1, i / n), q = this.p(s, side * U(s), 0); return [r3(q[0] - o[0]), r3(q[2] - o[2])]; }) });
  }
  palm(s, u, y, { k = 1, turn = rand('palm', s, u) * 360, trunk = false } = {}) {
    const a = this.yaw(s, turn) * DEG, p = this.p(s, u, y);
    this.model('baytrunk', s, u, y - .2, k, { turn, color: COLOR.trunk, nm: 'palm trunk' });
    this.add({ t: 'decor', dkind: 'baycrown', p: [r3(p[0] + Math.cos(a) * .65 * k), r3(y - .2 + 7 * k), r3(p[2] - Math.sin(a) * .65 * k)], s: SIZE.baycrown.map(v => r3(v * k)), yaw: this.yaw(s, turn), scenerySolid: false, solid: false, color: COLOR.leaf, nm: 'palm crown' });
    if (trunk) this.add({ t: 'wall', p: this.p(s, u, y - .2), s: [.9 * k, 5 * k, .9 * k], yaw: this.yaw(s), invisible: true, nm: 'palm trunk (solid)' });
  }

  /** A natural arch across the course: its opening is about `w` * .55 wide and `h` * .68 high over y. */
  arch(s, y, { w = 30, h = 22, d = 10, u = 0, turn = 0, color = COLOR.rock2 } = {}) { this.model('treehousecavearch', s, u, y, [w, h, d], { turn, color, nm: 'rock arch' }); }
  /**
   * A headland that closes the view: a face of rock across the course at `s`, `left` and `right` metres out from the centre,
   * `h` high and `deep` metres through, with a way through the middle `gap` metres wide and `clear` metres high (a cave mouth).
   */
  headland(s, y, { left = 46, right = 40, h = 28, deep = 40, gap = 13, clear = 13, lintel = true, green = .7, nm = 'headland' } = {}) {
    const own = this.seed++, r = (i, q) => rand(own, i, q);
    for (const [side, far] of [[-1, left], [1, right]]) {
      const n = Math.max(1, Math.round((far - gap / 2) / 13));
      for (let i = 0; i < n; i++) {
        const u = side * (gap / 2 + 6.6 + i * 13), fall = side > 0 ? 1 - .5 * (i / Math.max(1, n)) ** 1.3 : 1, high = h * fall * (.84 + r(i + n * (side + 1), 1) * .3), w = 15 + r(i, 2) * 4;
        this.model('sunnycliff', s + r(i, 3) * 2 + 2.5, u, y - 2.4, [w, high, 9 + r(i, 4) * 4], { turn: side * -(8 + i * 9) + (r(i, 5) - .5) * 14, color: i % 2 ? COLOR.rock : COLOR.rock2, nm });
        this.model('custardgorgecliff', s + deep * .55, side * (gap / 2 + 15 + i * 15), y - 2.6, [deep * 1.05, high * (1.02 + r(i, 6) * .2), 24], { turn: side * 90, color: i % 2 ? COLOR.rock2 : COLOR.rock, nm: `${nm} behind` });
        if (r(i, 7) < green) this.palm(s + 6 + r(i, 8) * 5, u, y - 2.4 + high * .95, { k: .8 + r(i, 9) * .5 });
      }
    }
    if (lintel) {
      this.arch(s - .5, y - 3.2, { w: gap * 2.5, h: clear * 1.62, d: 11 });
      this.model('custardgorgecliff', s + deep * .5, 0, y + clear + 1.5, [gap * 2.6, h * .62, deep * .95], { color: COLOR.rock, nm: `${nm} over the way` });
      if (green) { this.palm(s + 7, -3, y + clear + 1.5 + h * .58, { k: 1.1 }); this.model('bayvine', s - 3.4, 4.2, y + clear - 5.5, [4, 7, 2], { color: COLOR.vine, nm: 'hanging vine' }); this.model('bayvine', s - 3.2, -4.8, y + clear - 4, [3.4, 6, 2], { color: COLOR.vine, nm: 'hanging vine' }); }
    }
  }
  /** A pillar of rock with a flat top at `y` that he stands on. */
  stack(s, u, y, { w = 6, d = w, h = y + 5, cap = COLOR.cap, grind = false, nm = 'rock stack' } = {}) {
    const own = this.seed++, turn = rand(own) * 360, n = 14, pts = Array.from({ length: n }, (_, i) => { const a = -i / n * Math.PI * 2, q = .95 + rand(own, i) * .1; return [r3(Math.cos(a) * w / 2 * q), r3(Math.sin(a) * d / 2 * q)]; });
    this.model('crowngrottofloor', s, u, y - h - .22, [w * 1.06, h, d * 1.06], { turn, color: COLOR.rock, nm });
    return this.add({ t: 'platform', p: this.p(s, u, y - .2), s: [w, .4, d], pts: this.turned(pts, this.at(s).h), tex: 'solid', color: cap, ...(grind ? {} : { edgeGrinding: false }), nm: `${nm} top` });
  }
  /** A shelf jutting from a cliff, its flat top at `y`: `d` out from the wall by `w` along it. */
  shelf(s, u, y, { w = 6, d = 5, h = 7, cap = COLOR.cap, nm = 'rock shelf' } = {}) {
    const own = this.seed++, n = 16, pts = Array.from({ length: n }, (_, i) => { const a = -i / n * Math.PI * 2, q = .97 + rand(own, i) * .08, sq = v => Math.sign(v) * Math.abs(v) ** .55; return [r3(sq(Math.cos(a)) * d / 2 * q), r3(sq(Math.sin(a)) * w / 2 * q)]; });
    this.model('coastv2ledge', s, u, y - h - .28, [d * 1.16, h, w * 1.16], { color: COLOR.rock2, nm });
    return this.add({ t: 'platform', p: this.p(s, u, y - .2), s: [d, .4, w], pts: this.turned(pts, this.at(s).h), tex: 'solid', color: cap, edgeGrinding: false, nm: `${nm} top` });
  }
  /** A boulder in the way, solid. `size` is its width, height, depth. */
  boulder(s, u, y, size = [4, 2.6, 3.6], { kind = 'treehousemossrock', turn = rand('b', s, u) * 360, color = COLOR.rock, solid = true } = {}) {
    this.model(kind, s, u, y - .25, size, { turn, color, nm: 'boulder' });
    if (solid) this.add({ t: 'wall', p: this.p(s, u, y - .25), s: [size[0] * .8, size[1] * .92, size[2] * .8].map(r3), yaw: this.yaw(s, turn), invisible: true, nm: 'boulder (solid)' });
  }
  /** Turns a local outline by a heading. */
  turned(pts, h) { const c = Math.cos(h * DEG), q = Math.sin(h * DEG); return pts.map(([x, z]) => [r3(c * x + q * z), r3(-q * x + c * z)]); }
  /** Falling water, only looked at. */
  waterfall(s, u, y0, y1, w = 5, { turn = 90, nm = 'waterfall' } = {}) {
    const v = [], ix = [], n = 7, m = 5, a = this.yaw(s, turn) * DEG, o = this.p(s, u, y1), own = this.seed++;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const x = (i / m - .5) * w * (1 + .25 * j / n), t = j / n, out = 1.3 * Math.sqrt(t) + (rand(own, i) - .5) * .5; v.push(r3(Math.cos(a) * x + Math.sin(a) * out), r3((y0 - y1) * t), r3(-Math.sin(a) * x + Math.cos(a) * out)); }
    for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const q = j * (m + 1) + i; ix.push(q, q + m + 1, q + 1, q + 1, q + m + 1, q + m + 2); }
    this.add({ t: 'mesh', p: o, vertices: v, indices: ix, tex: 'solid', color: '#d8f1f6', opacity: .86, doubleSided: true, solid: false, castShadow: false, flatShading: true, edgeGrinding: false, nm });
  }

  // ---------------------------------------------------------------- floors --
  /** A timber boardwalk along the course. `y` and `u` may be curves of s. `ends`: which of its ends get a face (see `face`). */
  walk(s0, s1, y, { u = 0, w = 6.4, rails = false, base = -2.6, color = COLOR.board, bay = 4.4, posts = true, ends = [1, 1], nm = 'boardwalk', ...more } = {}) {
    const U = curve(u), Y = line(y), n = Math.max(1, Math.ceil((s1 - s0) / 3.2)), o = this.p(s0, U(s0), Y(s0)), bend = Math.abs(this.at(s1).h - this.at(s0).h) > .2 || typeof u !== 'number' || typeof y !== 'number';
    const at = bend ? Array.from({ length: n + 1 }, (_, i) => mix(s0, s1, i / n)) : [s0, s1];
    // (the game lays a slab under each edge of a boardwalk, piece by piece and .4 of the deck's thickness lower: under thin boards that rise it stands up out of them and stops whoever runs near the edge)
    if (at.slice(1).some((s, i) => Math.abs(Y(s) - Y(at[i])) > .08 * (s - at[i]))) more = { s: [w, .65, r3(s1 - s0)], ...more };
    const deck = this.add({ t: 'woodpath', p: o, pts: at.map(s => { const q = this.p(s, U(s), Y(s)); return [r3(q[0] - o[0]), r3(q[2] - o[2]), 0, r3(q[1] - o[1])]; }), w, widths: at.map(() => w), curve: at.length > 2 ? 'spline' : undefined, structureStyle: 'beach', rails, supports: posts, scaffold: posts || rails, terrainSupports: false, supportBaseY: base, supportDepth: 5, spacing: .72, baySpacing: bay, tex: 'plank', color, nm, ...more });
    if (ends[0]) this.face(s0, 1, Y, { u: U(s0), w }); if (ends[1]) this.face(s1, -1, Y, { u: U(s1), w });
    return deck;
  }
  /**
   * The timber face across a deck that begins (`way` 1) or ends (-1) at `s`. A bare boardwalk end is a trap: a jump that comes in a hand too low falls through it,
   * a board rolls in under it and a swimmer never gets up there. On this face his hands catch, and one tap lifts him out of the water (decks up to 3.2 m over it).
   */
  face(s, way, y, { u = 0, w = 6.4, deep = 1.6, foot, color = COLOR.post, seen = true, nm = 'deck end' } = {}) {
    const Y = line(y), top = Math.min(Y(s), Y(s + way * deep)) - .02, low = foot ?? (top < 3.6 ? SEA - 1.5 : top - 1);
    if (seen) { const list = [], shown = Math.max(low, SEA - .35); for (let h = Y(s) - .3; h > shown && list.length < 5; h -= .62) list.push([this.p(s - way * .02, u - w / 2 + .12, h), this.p(s - way * .02, u + w / 2 - .12, h), .17]); this.beams(list, { color, nm }); }
    return this.add({ t: 'platform', p: this.p(s + way * (deep / 2 - .04), u, (top + low) / 2), s: [r3(w), r3(top - low), deep], yaw: this.yaw(s), invisible: true, edgeGrinding: false, nm: `${nm} (solid)` });
  }
  /** A smooth skin between lateral lines `l` and `r`; `y(s, u)` its height. Sand unless told otherwise. */
  ground(s0, s1, l, r, y, { color = COLOR.sand, cuts = 10, step = 3, nm = 'sand', sand = true, ...more } = {}) {
    const L = curve(l), R = curve(r), Y = typeof y === 'function' ? y : () => y, n = Math.max(1, Math.ceil((s1 - s0) / step)), o = this.p((s0 + s1) / 2, 0, 0), vertices = [], indices = [];
    for (let i = 0; i <= n; i++) { const s = mix(s0, s1, i / n); for (let k = 0; k <= cuts; k++) { const u = mix(L(s), R(s), k / cuts), q = this.p(s, u, Y(s, u)); vertices.push(r3(q[0] - o[0]), q[1], r3(q[2] - o[2])); } }
    for (let i = 0; i < n; i++) for (let k = 0; k < cuts; k++) { const a = i * (cuts + 1) + k, b = a + 1, c = a + cuts + 1, d = c + 1; indices.push(a, b, c, b, d, c); }
    return this.add({ t: 'mesh', p: o, vertices, indices, tex: 'solid', color, edgeGrinding: false, smoothCollision: undefined, ...(sand ? { beachSand: true } : {}), nm, ...more });
  }
  /** The bore of a cave along the course: sculpted rock `r` in radius about a floor `y`, its bottom left open for water or boards. */
  cave(s0, s1, y, { r = 9, sink = .42, u = 0, color = COLOR.cave, open = true, nm = 'cave' } = {}) {
    const n = Math.max(1, Math.ceil((s1 - s0) / 24)), Y = line(y), R = curve(r), U = curve(u);
    for (let i = 0; i < n; i++) {
      const a = mix(s0, s1, i / n), b = mix(s0, s1, (i + 1) / n), m = Math.max(2, Math.ceil((b - a) / 3)), at = Array.from({ length: m + 1 }, (_, j) => mix(a, b, j / m)), o = this.p(a, U(a), Y(a) - R(a) * sink);
      this.add({ t: 'decor', dkind: 'hollowcavebore', p: o, pts: at.map(s => { const q = this.p(s, U(s), Y(s) - R(s) * sink); return [r3(q[0] - o[0]), r3(q[2] - o[2]), 0, r3(q[1] - o[1]), this.yaw(s)]; }), widths: at.map(s => r3(R(s))), len: 24, phase: 0, seed: i % 6, scenerySolid: false, openFloor: open, color, nm: `${nm} ${i + 1}` });
    }
  }

  /** Timbers, each [from, to, half its thickness] between two places in the world. Only looked at. */
  beams(list, { color = COLOR.post, nm = 'timber', ...more } = {}) {
    if (!list.length) return null;
    const o = list[0][0].map(r3), v = [], ix = [];
    for (const [a, b, t = .16] of list) {
      const d = b.map((q, i) => q - a[i]), len = Math.hypot(...d) || 1, f = d.map(q => q / len), up = Math.abs(f[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
      const c = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]], l = Math.hypot(...c), R = c.map(q => q / l), T = [R[1] * f[2] - R[2] * f[1], R[2] * f[0] - R[0] * f[2], R[0] * f[1] - R[1] * f[0]], m = v.length / 3;
      for (const e of [a, b]) for (const [x, z] of [[-t, -t], [t, -t], [t, t], [-t, t]]) v.push(...e.map((q, i) => r3(q - o[i] + R[i] * x + T[i] * z)));
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; ix.push(m + i, m + j, m + 4 + i, m + j, m + 4 + j, m + 4 + i); }
      ix.push(m, m + 2, m + 1, m, m + 3, m + 2, m + 4, m + 5, m + 6, m + 4, m + 6, m + 7);
    }
    return this.add({ t: 'mesh', p: o, vertices: v, indices: ix, tex: 'solid', color, flatShading: true, doubleSided: true, solid: false, edgeGrinding: false, nm, ...more });
  }
  /** Beams that pin a boardwalk to the cliff beside it: a joist and a slanting strut under every bay. */
  struts(s0, s1, y, { u = 0, w = 6.4, side = -1, drop = 4.2, reach = 1.6, every = 4.4, color = COLOR.post, nm = 'cliff brackets' } = {}) {
    const U = curve(u), Y = line(y), n = Math.max(1, Math.round((s1 - s0) / every)), list = [];
    for (let i = 0; i <= n; i++) { const s = mix(s0 + .5, s1 - .5, i / n), outer = U(s) - side * (w / 2 - .3), inner = U(s) + side * (w / 2 + reach), t = Y(s) - .42; list.push([this.p(s, outer - side * .5, t), this.p(s, inner, t), .17], [this.p(s, outer, t - .1), this.p(s, inner, t - drop), .15]); }
    return this.beams(list, { color, nm });
  }
  /** Posts and a slack rope along one side: `at` is how far from the centreline. It keeps him in unless he jumps. */
  railing(s0, s1, y, at, { every = 2.2, high = 1.05, solid = true, color = COLOR.post, nm = 'rope rail' } = {}) {
    const U = curve(at), Y = line(y), n = Math.max(1, Math.round((s1 - s0) / every)), o = this.p((s0 + s1) / 2, 0, 0), v = [], ix = [];
    const tube = (pts, t) => { const m = v.length / 3; pts.forEach(p => { for (const [x, z] of [[-t, -t], [t, -t], [t, t], [-t, t]]) v.push(r3(p[0] - o[0] + x), r3(p[1] - o[1] + (pts.level ? z : 0)), r3(p[2] - o[2] + (pts.level ? x : z))); }); for (let k = 0; k + 1 < pts.length; k++) for (let i = 0; i < 4; i++) { const a = m + k * 4 + i, b = m + k * 4 + (i + 1) % 4; ix.push(a, b, a + 4, b, b + 4, a + 4); } };
    // (where the line has corners there stands a post, and the wall he leans on turns there too)
    const corners = Array.isArray(at) ? at.map(q => q[0]).filter(s => s > s0 + .3 && s < s1 - .3) : [], marks = [s0 + .15, ...corners, s1 - .15], stops = marks.slice(1).flatMap((b, i) => { const a = marks[i], m = Math.max(1, Math.round((b - a) / every)); return Array.from({ length: m }, (_, j) => mix(a, b, j / m)); }).concat(s1 - .15);
    for (const s of stops) tube([this.p(s, U(s), Y(s) - .5), this.p(s, U(s), Y(s) + high + .12)], .085);
    const rope = []; stops.slice(1).forEach((b, i) => { for (let j = 0; j < 4; j++) { const s = mix(stops[i], b, j / 4); rope.push(this.p(s, U(s), Y(s) + high - .16 * Math.sin(Math.PI * j / 4))); } }); rope.push(this.p(s1 - .15, U(s1), Y(s1) + high)); rope.level = true; tube(rope, .055);
    this.add({ t: 'mesh', p: o, vertices: v, indices: ix, tex: 'solid', color, flatShading: true, doubleSided: true, solid: false, edgeGrinding: false, nm });
    if (solid) for (const [a, b] of (corners.length ? [s0, ...corners] : [s0]).map((a, i, l) => [a, l[i + 1] ?? s1])) { // (one piece from corner to corner)
      const m = corners.length && Math.abs(this.at(a).h - this.at(b).h) < .3 ? 1 : Math.max(1, Math.ceil((b - a) / 4)), q = this.p(a, U(a), Y(a));
      this.add({ t: 'wallpath', p: q, w: .22, rise: high, invisible: true, curve: m > 1 ? 'spline' : undefined, pts: Array.from({ length: m + 1 }, (_, i) => { const s = mix(a, b, i / m), e = this.p(s, U(s), Y(s)); return [r3(e[0] - q[0]), r3(e[2] - q[2]), 0, r3(e[1] - q[1])]; }), nm: `${nm} (solid)` });
    }
  }
  /** A hut, solid as a box as wide as its walls; `roof` puts a surface he can stand on at that height over y. */
  hut(s, u, y, { kind = 'treehousecrabshack', k = 1, turn = 0, roof, box = .72, color = COLOR.hut } = {}) {
    const z = SIZE[kind].map(v => v * k); this.model(kind, s, u, y, z, { turn, color, nm: 'hut' });
    this.add({ t: 'wall', p: this.p(s, u, y), s: [z[0] * box, roof ?? z[1] * .8, z[2] * box].map(r3), yaw: this.yaw(s, turn), invisible: true, nm: 'hut (solid)' });
  }

  /** A slack rope bridge: boards that sag `sag` metres in the middle between two rope rails. */
  ropebridge(s0, s1, y0, y1 = y0, { u = 0, w = 3.4, sag = 1, rails = true, color = COLOR.board2, nm = 'rope bridge', ...more } = {}) {
    const U = curve(u), Y = s => { const t = clamp((s - s0) / (s1 - s0), 0, 1); return mix(y0, y1, t) - sag * 4 * t * (1 - t); };
    const deck = this.walk(s0, s1, Y, { u, w, posts: false, color, nm, ...more });
    // (its ropes are for the eye only: who hangs at the edge of the boards climbs up between them, and nobody runs into their ends)
    if (rails) for (const q of [-1, 1]) this.railing(s0, s1, Y, s => U(s) + q * (w / 2 - .1), { every: 3, high: 1.15, solid: false, nm: 'bridge rope' });
    this.beams([s0 + .3, s1 - .3].flatMap(s => [-1, 1].map(q => [this.p(s, U(s) + q * (w / 2 + .2), Y(s) - 1.4), this.p(s, U(s) + q * (w / 2 + .2), Y(s) + 2.1), .2])), { nm: 'bridge posts' });
    return deck;
  }
  /** A fallen trunk to run along: `d` thick, its top at `y`. */
  log(s0, s1, y, { u = 0, d = 1.5, color = COLOR.trunk, nm = 'palm log' } = {}) {
    const U = curve(u), Y = line(y), n = Math.max(1, Math.ceil((s1 - s0) / 3)), o = this.p(s0, U(s0), Y(s0)), v = [], ix = [], sides = 8, own = this.seed++;
    for (let i = 0; i <= n; i++) { const s = mix(s0, s1, i / n), q = 1 + (rand(own, i) - .5) * .1; for (let j = 0; j < sides; j++) { const a = Math.PI / 2 + Math.PI / sides + j / sides * Math.PI * 2, c = this.p(s, U(s) + Math.cos(a) * d / 2 * q, Y(s) - d * .46 + Math.sin(a) * d / 2); v.push(r3(c[0] - o[0]), r3(c[1] - o[1]), r3(c[2] - o[2])); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + (j + 1) % sides; ix.push(a, a + sides, b, b, a + sides, b + sides); }
    for (let j = 1; j + 1 < sides; j++) { ix.push(0, j, j + 1); const e = n * sides; ix.push(e, e + j + 1, e + j); }
    return this.add({ t: 'mesh', p: o, vertices: v, indices: ix, tex: 'solid', color, flatShading: true, nm });
  }

  // -------------------------------------------------- climbing and swinging --
  /** A ladder up a face whose edge is at `s`: its top rung at `y`, `len` metres down. `rope` makes it a rope ladder. */
  ladder(s, u, y, len, { rope = false, nm = rope ? 'rope ladder' : 'ladder', ...more } = {}) { return this.add({ t: rope ? 'ropeladder' : 'ladder', p: this.p(s - .46, u, y), len: r3(len), yaw: this.yaw(s), ...(rope ? { amp: .1, speed: 0 } : {}), nm, ...more }); }
  /** A cargo net hung on a face at `s`, climbed up, down and sideways. */
  net(s, u, y, len, w = 5, { nm = 'cargo net', ...more } = {}) { return this.add({ t: 'rigging', p: this.p(s - .46, u, y), len: r3(len), w, amp: 0, speed: 0, yaw: this.yaw(s), nm, ...more }); }
  /**
   * A swinging rope hung `over` metres above the deck height `y`. `frame`: 'gallows' (posts from `foot`), 'spar' (a beam into the cliff on `side`) or none.
   * As it stands it is the easy rope: hung 3 m past the brink he may run at it at any moment, and the far deck begins 7 to 11 m from the brink (12 and more: a second rope, 8 m on and half a swing out of step).
   */
  swing(s, u, y, { len = 6, over = 7.5, amp = .35, phase = 0, frame = 'gallows', wide = 7.4, foot = -3, side = -1, nm = 'rope swing', ...more } = {}) {
    const top = y + over + .15;
    if (frame === 'gallows') this.beams([...[-1, 1].flatMap(q => [[this.p(s, u + q * wide, foot), this.p(s, u + q * (wide - .5), top + .5), .3], [this.p(s, u + q * (wide - .4), top - 2.2), this.p(s, u + q * (wide - 2.6), top), .16]]), [this.p(s, u - wide - .7, top), this.p(s, u + wide + .7, top), .26]], { nm: 'swing frame' });
    if (frame === 'spar') this.beams([[this.p(s, u - side * 1.6, top), this.p(s, u + side * 9, top - .3), .26], [this.p(s, u + side * 1.5, top - .1), this.p(s, u + side * 8, top - 4), .17]], { nm: 'swing spar' });
    return this.add({ t: 'ropeswing', p: this.p(s, u, y + over), len, amp, speed: 0, phase, yaw: this.yaw(s, 90), nm, ...more });
  }

  // ---------------------------------------------------------------- moving --
  /** The body of something that moves: boards side by side over two logs, `w` across by `d` along. The game hangs it by the middle of its slab, so its top is `top` over that. */
  planked(w, d, { n = Math.max(3, Math.round(d / .62)), thick = .22, logs = .5, top = .25 } = {}) {
    const v = [], ix = [], col = [], own = this.seed++, box = (x0, x1, y0, y1, z0, z1, c) => { const m = v.length / 3; for (const [x, y, z] of [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]) { v.push(r3(x), r3(y), r3(z)); col.push(c, c, c); } ix.push(...[0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 3, 6, 2, 3, 7, 6, 0, 1, 5, 0, 5, 4, 0, 7, 3, 0, 4, 7, 1, 2, 6, 1, 6, 5].map(i => i + m)); };
    for (let i = 0; i < n; i++) { const e = (rand(own, i) - .5) * .24; box(-w / 2 - .05 + e, w / 2 + .05 + e * .5, top - thick, top, -d / 2 + i * d / n, -d / 2 + (i + 1) * d / n, r3(.72 + rand(own, i, 1) * .28)); }
    if (logs) for (const x of [-w * .32, w * .32]) box(x - logs / 2, x + logs / 2, top - thick - logs, top - thick, -d / 2 - .25, d / 2 + .25, .5);
    return { vertices: v, indices: ix, colors: col, grindTopTriangles: 0 };
  }
  /** A raft or hanging stage that travels `amp` metres each way about its place, along the course ('on'), across it ('over') or up and down ('up'). */
  raft(s, u, y, { w = 4, d = 4, way = 'over', amp = 2.4, speed = .8, phase = 0, color = COLOR.board, nm = 'raft', ...more } = {}) {
    const h = ((Math.round(this.at(s).h / 90) % 4) + 4) % 4, axis = way === 'up' ? 'y' : (way === 'on') === (h % 2 === 0) ? 'z' : 'x';
    const low = SEA - .8, top = y - .05; // (a thin raft snaps a swimmer up through itself, so one that floats has a hull)
    if (way !== 'up' && y < SEA + 1.6) this.add({ t: 'mover', p: this.p(s, u, (top + low) / 2), s: [w - .1, r3(top - low), d - .1], yaw: this.yaw(s), axis, amp, speed, phase, tex: 'solid', color: COLOR.post, nm: `${nm} hull` });
    return this.add({ t: 'mover', p: this.p(s, u, y), s: [w, .5, d], yaw: this.yaw(s), axis, amp, speed, phase, tex: 'solid', color, flatShading: true, ...this.planked(w, d), nm, ...more });
  }
  /** A board that shakes under him and drops, and comes back. */
  plank(s, u, y, { w = 3.4, d = 2.8, shake = 1.3, color = COLOR.board2, nm = 'loose board' } = {}) { return this.add({ t: 'crumble', p: this.p(s, u, y), s: [w, .35, d], yaw: this.yaw(s), shake, tex: 'solid', color, flatShading: true, ...this.planked(w, d, { logs: 0, top: .175 }), nm }); }
  /** A stretched awning or fishing net that throws him up; `up` is about how high, in metres. */
  bounce(s, u, y, { w = 4.5, d = 4, up = 5, color = COLOR.cloth, nm = 'awning', ...more } = {}) { return this.add({ t: 'trampoline', p: this.p(s, u, y), s: [w, .4, d], yaw: this.yaw(s), bounce: r3(Math.sqrt(66 * up)), tex: 'solid', color, nm, ...more }); }
  /** A rail to grind along the course at `y`. */
  rail(s0, s1, y, { u = 0, color = COLOR.iron, nm = 'grind rail', ...more } = {}) {
    const U = curve(u), Y = line(y), n = Math.max(1, Math.ceil((s1 - s0) / 4)), o = this.p(s0, U(s0), Y(s0));
    return this.add({ t: 'rail', p: o, pts: Array.from({ length: n + 1 }, (_, i) => { const s = mix(s0, s1, i / n), q = this.p(s, U(s), Y(s)); return [r3(q[0] - o[0]), r3(q[2] - o[2]), 0, r3(q[1] - o[1])]; }), color, nm, ...more });
  }
  /** Something that walks: a crab or a turtle, `range` metres each way across the course. */
  enemy(foe, s, u, y, { range = 2, speed = 1.6, ...more } = {}) { return this.add({ t: 'enemy', foe, p: this.p(s, u, y), yaw: this.yaw(s), range, speed, nm: foe, ...more }); }

  // ---------------------------------------------------------------- riding --
  /** One half-pipe he CROSSES, in over the lip at `lip` and out over the far one. The heading must be a multiple of 90. Gives the far lip. */
  crosspipe(lip, y, { rise = 3, half = 2, len = 12, deck = 4, color = COLOR.pipe, nm = 'crossing pipe', ...more } = {}) {
    const mid = lip + rise + half, h = Math.round(this.at(mid).h / 90) * 90; this.add({ t: 'platform', p: this.p(mid, 0, y - rise - 1.06), s: [len, 2, 2 * (rise + half + deck)], yaw: h, tex: 'solid', color: COLOR.hull, edgeGrinding: false, nm: `${nm} footing` });
    if (Math.abs(this.at(mid).h - h) > .01) throw new Error(`${nm}: the course must run along an axis at ${lip}`);
    this.add({ t: 'vertramp', vkind: 'half', sideOn: true, p: this.p(mid, 0, y - rise), len, yaw: h + 90, w: half, rise, deck, tex: 'solid', color, nm, ...more });
    return lip + 2 * (rise + half);
  }
  /** A half-pipe that runs along the course like a slide; `y` is its floor. Its walls curve up for `rise` metres and stand upright for `lipRise` more, so nobody is thrown out of it. */
  halfpipe(s0, s1, y, { w = 3, rise = 3, arc = 90, lipRise = 3, deck = 1.2, step = 4, color = COLOR.pipe, nm = 'half-pipe', ...more } = {}) {
    const Y = line(y), o = this.p(s0, 0, Y(s0)), n = Math.max(1, Math.round((s1 - s0) / step));
    return this.add({ t: 'vertramp', vkind: 'half', p: o, pts: Array.from({ length: n + 1 }, (_, i) => { const s = mix(s0, s1, i / n), q = this.p(s, 0, Y(s)); return [r3(q[0] - o[0]), r3(q[2] - o[2]), 0, r3(q[1] - o[1])]; }), w, rise, arc, arcSteps: 16, curve: 'corner', deck, bank: 0, rails: false, hangLock: true, lipRise, tex: 'solid', color, nm, ...more });
  }

  // ---------------------------------------------------------------- dressing --
  /** Bushes, broad leaves and flowers strewn between lateral lines `l` and `r` on ground `y(s, u)`. */
  greens(s0, s1, l, r, y, { n = Math.round((s1 - s0) / 5), nm = 'greenery' } = {}) {
    const own = this.seed++, L = curve(l), R = curve(r), Y = typeof y === 'function' ? y : () => y;
    for (let i = 0; i < n; i++) { const q = k => rand(own, i, k), s = mix(s0, s1, (i + q(1)) / n), u = mix(L(s), R(s), q(2)), big = q(3) < .45; this.model(big ? 'mapbanana' : 'sunnyhibiscus', s, u, Y(s, u) - .15, big ? .5 + q(4) * .6 : .8 + q(4) * .9, { turn: q(5) * 360, color: big ? COLOR.leaf : COLOR.bush, nm }); }
  }
  /** A sand islet: a low dome `w` by `d` metres, `y` high at its middle. Solid. */
  islet(s, u, y, w, d = w, { palm = 1, nm = 'islet' } = {}) {
    const n = 18, m = 4, o = this.p(s, u, 0), a = this.at(s).h * DEG, own = this.seed++, v = [0, y, 0], ix = [];
    for (let j = 1; j <= m; j++) for (let i = 0; i < n; i++) { const t = j / m, e = i / n * Math.PI * 2, q = 1 + (rand(own, i) - .5) * .16 * t, x = Math.cos(e) * w / 2 * t * q, z = Math.sin(e) * d / 2 * t * q; v.push(r3(Math.cos(a) * x + Math.sin(a) * z), r3(mix(y, -2.4, t ** 2.4)), r3(-Math.sin(a) * x + Math.cos(a) * z)); }
    for (let i = 0; i < n; i++) ix.push(0, 1 + (i + 1) % n, 1 + i);
    for (let j = 0; j < m - 1; j++) for (let i = 0; i < n; i++) { const p = 1 + j * n + i, q = 1 + j * n + (i + 1) % n; ix.push(p, q, p + n, q, q + n, p + n); }
    this.add({ t: 'mesh', p: o, vertices: v, indices: ix, tex: 'solid', color: COLOR.sand, beachSand: true, edgeGrinding: false, nm });
    if (palm) this.palm(s, u, y - .1, { k: palm });
  }
  /** A tall rock out at sea with palms on its head: something to look at and steer by. */
  seastack(s, u, h = 30, w = 24, { turn = rand('stack', s, u) * 360, kind = 'desertvista82', green = 2, base = -4, color = COLOR.rock } = {}) {
    this.model(kind, s, u, base, [w, h, w * .95], { turn, color, nm: 'sea stack' });
    for (let i = 0; i < green; i++) { const a = rand('sp', s, u, i) * 6.28; this.palm(s + Math.cos(a) * w * .2, u + Math.sin(a) * w * .2, base + h * .985, { k: 1 + rand('sk', s, u, i) * .5 }); }
  }
  /** Water he can swim in, from lateral `l` to `r`, `depth` deep. It is not drawn: the sea already is. */
  swim(s0, s1, l, r, { y = SEA, depth = 6, nm = 'swimming water' } = {}) {
    const L = curve(l), R = curve(r), n = Math.max(1, Math.ceil((s1 - s0) / 6)), o = this.p((s0 + s1) / 2, 0, y), v = [], ix = [];
    for (let i = 0; i <= n; i++) { const s = mix(s0, s1, i / n); for (const u of [L(s), R(s)]) { const q = this.p(s, u, y); v.push(r3(q[0] - o[0]), 0, r3(q[2] - o[2])); } }
    for (let i = 0; i < n; i++) { const q = i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    return this.add({ t: 'mesh', p: o, vertices: v, indices: ix, solid: false, materialStyle: 'water', swimDepth: depth, invisible: true, castShadow: false, edgeGrinding: false, nm });
  }

  /** Rough sea: whoever falls in is lost at once, at the surface. It is not drawn. For the dark water under the high ways; keep it away from water he may swim in. */
  surf(s0, s1, l, r, { y = SEA, nm = 'rough sea' } = {}) { const c = this.swim(s0, s1, l, r, { y, nm }); delete c.swimDepth; c.lethal = true; return c; }

  // --------------------------------------------------------------- pickups --
  crate(s, u, y, kind = 'wood', more = {}) { return this.add({ t: 'crate', p: this.p(s, u, y), kind, ...more }); }
  /** Crates side by side across the course (`n`), stacked `high`. */
  crates(s, u, y, n = 2, high = 1, kind = 'wood') {
    const c = this.p(s, u, y); // (crates stand square to the world, on a grid of .96)
    for (let j = 0; j < high; j++) for (let i = 0; i < n; i++) this.add({ t: 'crate', p: [r3(c[0] + (i - (n - 1) / 2) * G), r3(y + j * G), c[2]], kind: typeof kind === 'function' ? kind(i, j) : kind });
  }
  fruit(s, u, y) { this.add({ t: 'wumpa', p: this.p(s, u, y + .9) }); }
  /** A row of fruit along the line he runs. */
  trail(s0, s1, y, { u = 0, gap = 2.4 } = {}) { const U = curve(u), Y = line(y), n = Math.max(1, Math.round((s1 - s0) / gap)); for (let i = 0; i <= n; i++) { const s = mix(s0, s1, i / n); this.fruit(s, U(s), Y(s)); } }
  /** Fruit in the arc of a jump. */
  /** Fruit along a jump. Down a step (more than half a metre) it hangs on the path he flies, not on the line from edge to edge. */
  arc(s0, s1, y0, y1 = y0, { u = 0, u1 = u, up = 1.7, n = 3 } = {}) { const fly = Math.max(s1 - s0, up > 2 ? 8 : s1 - s0 > 4.6 ? 5.8 : 4.9); for (let i = 0; i < n; i++) { const t = (i + 1) / (n + 1), q = (s1 - s0) * t / fly; this.fruit(mix(s0, s1, t), mix(u, u1, t), y1 < y0 - .5 ? y0 + up * 4 * q * (1 - q) : mix(y0, y1, t) + up * 4 * t * (1 - t)); } }
  checkpoint(s, u, y, nm) { return this.add({ t: 'checkpoint', p: this.p(s, u, y), nm: `Checkpoint: ${nm}` }); }

  // ----------------------------------------------------------------- moves --
  /** What a player does here, in running order. bot.mjs plays these moves with the real player and level. */
  do(move) { const m = this.moved(move), s = m.s ?? m.lip ?? 0; this.route.push({ section: this.sections.filter(q => q.from <= s).at(-1)?.id, ...m }); return move; }
  /** A move with its places counted from the start of the course. */
  moved(move) {
    const m = { ...move }; for (const k of ['s', 'to', 'at', 'lip', 'out']) if (typeof m[k] === 'number') m[k] = r3(m[k] + this.base);
    for (const k of ['line', 'pads', 'spots']) if (m[k]) m[k] = m[k].map(([s, ...q]) => [r3(s + this.base), ...q]);
    if (m.ropes) m.ropes = m.ropes.map(q => Array.isArray(q) && q.length > 2 ? q : (([s, u = 0]) => { const p = this.p(s, u, 0); return [p[0], 0, p[2]]; })([q].flat())); return m;
  }
  /** A way off the main line, tried by `bot.mjs --sides`: he is put down at `start` [s, u, y] and plays `moves`. */
  side(nm, start, moves) { this.sides.push({ nm, s: r3(start[0] + this.base), start: [r3(start[0] + this.base), start[1], start[2]], moves: moves.map(m => this.moved(m)) }); }
  /** Runs to `s`, `u` metres off the centreline. */
  run(s, u = 0, more = {}) { return this.do({ do: 'run', s, u, ...more }); }
  /** Jumps from the edge at `s` and lands at `to`, `y` high; `fruit` marks the arc. A jump too long for one press is doubled. */
  hop(s, to, y, { u = 0, u1 = u, double = to - s > 6.6, fruit = true, from = y, ...more } = {}) { if (fruit) this.arc(s, to, from, y, { u, u1, up: double ? 2.6 : 1.6, n: double ? 5 : to - s > 4.6 ? 3 : 1 }); return this.do({ do: 'hop', s, to, y, u, u1, double, ...more }); }

  /** Up the ladder, rope ladder or net at `s`, `u`, to the floor `y` at its top. */
  climb(s, u, y, { fruit = 0, ...more } = {}) { for (let i = 0; i < fruit; i++) this.fruit(s - 1.1, u, y - 1.9 - i * 1.3); return this.do({ do: 'up', s, u, y, ...more }); }
  /** Off the brink at `s` onto the rope at `at[0]` ([s, u] or s), on to the next, and off to (`to`, `u1`) at height `y`. */
  ropes(s, at, to, y, { u = 0, u1 = 0, fruit = true, ...more } = {}) { if (fruit) for (const q of at) { const [a, b = 0] = [q].flat(); for (const [d, h] of [[-1.7, 1.25], [0, .95], [1.7, 1.25]]) this.fruit(a + d, b, y + h - .9); } return this.do({ do: 'ropes', s, ropes: at, to, y, u, u1, ...more }); }
  /** From the brink at `s` over loose boards (`spots` [s, u, y, how long]) to `to`. */
  boards(s, spots, to, y, { u1 = 0, fruit = true, ...more } = {}) { if (fruit) for (const [a, b, h] of spots) this.fruit(a, b, h + .1); return this.do({ do: 'boards', s, spots, to, y, u1, ...more }); }
  /** Off the edge at `s` onto something springy, or a chain of it (`pads` [s, u]), and on to (`to`, `u1`) at height `y`. The fruit over a spring says: up. */
  springs(s, pads, to, y, { u = 0, u1 = 0, jump = true, fruit = 3, ...more } = {}) { for (const [a, b = 0, h] of pads) for (let i = 0; i < fruit; i++) this.fruit(a, b, (h ?? y - 3) + i * 1.5); return this.do({ do: 'springs', s, pads: pads.map(([a, b = 0]) => [a, b]), to, y, u, u1, jump, ...more }); }

  /**
   * The land this coast belongs to: green country on the left of the whole course, its foot `out` metres beside the way and `high` metres up behind
   * the cliffs (knots over s). He hardly sees it; it is there so that no cliff stands in the sea like a stage wall. One coarse skin on a square grid.
   */
  mainland({ out = 46, high = 12, far = 300, grid = 20, color = COLOR.turf, foot = COLOR.rock2, nm = 'mainland' } = {}) {
    const D = line(out), H = line(high), end = this.nodes.at(-1).s, way = Array.from({ length: Math.floor(end / 5) + 1 }, (_, i) => ({ s: i * 5, ...this.at(i * 5) })), X = way.map(q => q.x), Z = way.map(q => q.z);
    const x0 = Math.min(...X) - far - grid, z0 = Math.min(...Z) - 120, nx = Math.ceil((Math.max(...X) + 40 - x0) / grid), nz = Math.ceil((Math.max(...Z) + 90 - z0) / grid), lin = c => [1, 3, 5].map(i => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2), A = lin(color), B = lin(foot);
    const look = (x, z) => { let b = way[0], d = 1e9; for (const q of way) { const e = (q.x - x) ** 2 + (q.z - z) ** 2; if (e < d) { d = e; b = q; } } const h = b.h * DEG, r = Math.sqrt(d), u = Math.cos(h) * (x - b.x) - Math.sin(h) * (z - b.z); let f = u < 0 ? r - D(b.s) : -r - D(b.s); const past = -Math.sin(h) * (x - b.x) - Math.cos(h) * (z - b.z); if (b.s < 3) f = Math.min(f, 70 + past); f = Math.min(f, far - r + Math.sin(z * .021) * 26); return { x, z, f, y: mix(-1.4, H(b.s), smooth(f / 26)) + smooth(f / 60) * (Math.sin(x * .043 + z * .021) * 2.2 + Math.sin(z * .05) * 1.6), g: smooth((f - 9) / 14) }; };
    const G = Array.from({ length: nz + 1 }, (_, j) => Array.from({ length: nx + 1 }, (_, i) => look(x0 + i * grid, z0 + j * grid)));
    for (let a = 0, rows = Math.ceil(600 / grid); a < nz; a += rows) { // (in pieces, so that what lies behind him is not drawn)
      const v = [], ix = [], col = [], seen = new Map(), o = [r3(x0), 0, r3(z0 + a * grid)], put = (key, x, y, z, g) => { if (!seen.has(key)) { seen.set(key, v.length / 3); v.push(r3(x - o[0]), r3(y), r3(z - o[2])); col.push(...A.map((q, i) => r3(mix(B[i], q, g)))); } return seen.get(key); };
      const cut = (p, q) => { if (p.x > q.x || p.z > q.z) [p, q] = [q, p]; const t = p.f / (p.f - q.f); return put(`${p.x}/${p.z}-${q.x}/${q.z}`, mix(p.x, q.x, t), -1.4, mix(p.z, q.z, t), 0); };
      for (let j = a; j < Math.min(nz, a + rows); j++) for (let i = 0; i < nx; i++) { const Q = [G[j][i], G[j + 1][i], G[j + 1][i + 1], G[j][i + 1]], ring = []; for (let e = 0; e < 4; e++) { const p = Q[e], q = Q[(e + 1) % 4]; if (p.f > 0) ring.push(put(`${p.x}/${p.z}`, p.x, p.y, p.z, p.g)); if (p.f > 0 !== q.f > 0) ring.push(cut(p, q)); } for (let e = 1; e + 1 < ring.length; e++) ix.push(ring[0], ring[e], ring[e + 1]); }
      if (ix.length) this.add({ t: 'mesh', p: o, vertices: v, indices: ix, colors: col, tex: 'solid', color: '#ffffff', solid: false, castShadow: false, edgeGrinding: false, nm });
    }
  }
  /** Pennants at a brink. All along the coast they say the same: one orange pennant on each pole, a long jump; two red ones on each pole
   *  (any `color` but the orange), a jump that needs two presses. The red ones have a pale edge, so they show before red rock as well. */
  pennants(s, y, { u = 0, w = 5, up = 3.4, color = ORANGE } = {}) {
    const twice = color !== ORANGE, P = [-1, 1].map(q => this.p(s, u + q * (w / 2 - .25), y)), h = this.at(s).h * DEG, o = P[0];
    this.beams(P.map(p => [p, [p[0], p[1] + up, p[2]], .07]), { nm: 'pennant pole' });
    const sheet = (paint, edge, on) => { // `edge`: how far it stands out round the pennant, `on`: how far behind it
      const v = [], ix = [];
      for (const top of twice ? [0, 1.12] : [0]) P.forEach((p, i) => {
        const q = i ? 1 : -1; for (const [out, down, back] of [[-edge * .6, -edge, 0], [-edge * .6, .95 + edge, 0], [1.5 + edge * 2.6, .6, .3]]) v.push(...[p[0] - o[0] + Math.cos(h) * q * out + Math.sin(h) * (back - on), p[1] + up - top - down - o[1], p[2] - o[2] - Math.sin(h) * q * out + Math.cos(h) * (back - on)].map(r3));
        ix.push(v.length / 3 - 3, v.length / 3 - 2, v.length / 3 - 1);
      });
      this.add({ t: 'mesh', p: o, vertices: v, indices: ix, tex: 'solid', color: paint, doubleSided: true, flatShading: true, solid: false, castShadow: false, edgeGrinding: false, nm: 'pennant' });
    };
    sheet(twice ? '#e2382a' : color, 0, 0); if (twice) sheet('#fff4dc', .14, .06);
  }
  camnodes() {
    this.base = 0; const knots = [...this.lane].sort((a, b) => a[0] - b[0]), Y = this.laneY = line(knots), out = [];
    for (let s = -8; s <= this.S + 12; s += 4) out.push({ t: 'camnode', p: this.p(s, 0, Y(s)), grp: 99 });
    return out;
  }
}

/** The sky, sun and sea every part of the coast shares. */
export function levelOf(k, { spawn, name = 'Banana Bay (Grey Box)', bounds = 900 } = {}) {
  const xs = k.nodes.map(n => n.x), zs = k.nodes.map(n => n.z), cx = r3((Math.min(...xs) + Math.max(...xs)) / 2), cz = r3((Math.min(...zs) + Math.max(...zs)) / 2), w = r3(Math.max(...xs) - Math.min(...xs) + bounds * 2), d = r3(Math.max(...zs) - Math.min(...zs) + bounds * 2);
  const nx = Math.ceil(w / 150), nz = Math.ceil(d / 150), grid = Array.from({ length: nz + 1 }, (_, j) => Array.from({ length: nx + 1 }, (_, i) => [r3((i / nx - .5) * w), 0, r3((j / nz - .5) * d)])).flat(2); // (in squares: over one huge sheet the foam a hand above it flickers)
  const quads = Array.from({ length: nz }, (_, j) => Array.from({ length: nx }, (_, i) => { const a = j * (nx + 1) + i, b = a + nx + 1; return [a, b, a + 1, a + 1, b, b + 1]; })).flat(2);
  const sheet = (y, color, nm, more) => ({ t: 'mesh', p: [cx, y, cz], vertices: grid, indices: quads, solid: false, tex: 'solid', color, castShadow: false, edgeGrinding: false, nm, grp: 98, ...more });
  return {
    v: 1, crateLayoutRevision: 1, name, spawn, startWarpPad: false, killY: -14, sky: 'day', keepPlayFog: true, cameraAirLift: .5, medalTimes: { gold: 360, silver: 430, bronze: 520 }, cameraLookAhead: 7, cameraRig: { camDist: 9.4, camHeight: 5.6, camPitch: 18, camFov: 59 }, jungleDepthFade: false, jungleStyle: 'greybox', greyboxColours: true,
    atmosphere: { backdrop: 'fog', fallbackRidges: false, fallbackTop: '#a9d8ee', fallbackBottom: '#e3f1f2', fallbackFog: '#d3e9ef', fogEnabled: true, fogNear: 110, fogFar: 460, fogColor: '#cfe8f0', ambientSky: '#e4f1fb', ambientGround: '#c9ae86', ambientIntensity: 1.25, sunDirection: [.5, .62, -.4], sunColor: '#fff3dc', sunIntensity: 1.9, fillColor: '#d4ecf7', fillIntensity: .4, shadowStrength: .6, drawDistance: 480 },
    groups: [...k.groups, { id: 98, nm: 'Sea', editorOnly: true }, { id: 99, nm: 'Camera lane', editorOnly: true }],
    components: [sheet(-7, COLOR.deep, 'Sea floor'), sheet(SEA, COLOR.sea, 'Sea', { opacity: .72 }), ...k.components, ...k.camnodes()],
  };
}

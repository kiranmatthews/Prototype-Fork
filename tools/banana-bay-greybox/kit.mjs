// The part kit of Banana Bay's grey box layout: a curving course SPINE and pieces placed on it by
// (distance along, metres to the right, height). Used by layout.mjs.
export const COLOR = {
  sand: '#ead7a8', wet: '#cfba8a', deck: '#b98450', deck2: '#cf9f68', rock: '#c9a27e', rock2: '#ad8262', grass: '#9dbb70',
  sea: '#3b78a6', shallow: '#a3dcd6', pipe: '#e98d62', pipe2: '#58b5ae', hut: '#d9c3a0', roof: '#c4604b', hull: '#7d5b45',
  raft: '#e0bb6c', beam: '#6f4f3a', net: '#fb6b58', warn: '#d9534a', leaf: '#6f9a55',
};
export const G = 0.96;
const DEG = Math.PI / 180;
export const r3 = v => Math.round(v * 1000) / 1000;
const mix = (a, b, t) => a + (b - a) * t;
/** A repeatable random number for a place. */
export const rand = seed => { let t = (seed * 2654435761) >>> 0; t ^= t >>> 15; t = Math.imul(t, 2246822519); t ^= t >>> 13; t = Math.imul(t, 3266489917); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };

export class Kit {
  components = []; groups = []; route = []; sections = []; lane = [];
  nodes = [{ s: 0, x: 0, z: 0, h: 0 }]; S = 0; group = null; seed = 1;

  // ------------------------------------------------------------ the spine --
  /** Lengthens the course by `len` metres, turning `turn` degrees (left is positive). Gives [from, to]. */
  go(len, turn = 0) {
    const n = Math.max(1, Math.round(len)), from = this.S, ds = len / n, dh = turn / n;
    for (let i = 0; i < n; i++) {
      const a = this.nodes.at(-1), h = a.h + dh / 2;
      this.nodes.push({ s: a.s + ds, x: a.x - Math.sin(h * DEG) * ds, z: a.z - Math.cos(h * DEG) * ds, h: a.h + dh });
    }
    this.S = this.nodes.at(-1).s;
    return [from, this.S];
  }
  /** The heading in degrees at `s`: 0 runs along -Z and a left turn adds to it. */
  at(s) {
    const N = this.nodes, last = N.length - 1;
    if (s <= 0) return { x: Math.sin(N[0].h * DEG) * -s, z: -s, h: 0 };
    if (s >= this.S) { const a = N[last], d = s - this.S; return { x: a.x - Math.sin(a.h * DEG) * d, z: a.z - Math.cos(a.h * DEG) * d, h: a.h }; }
    let lo = 0, hi = last;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (N[m].s <= s) lo = m; else hi = m; }
    const a = N[lo], b = N[hi], t = (s - a.s) / (b.s - a.s);
    return { x: mix(a.x, b.x, t), z: mix(a.z, b.z, t), h: mix(a.h, b.h, t) };
  }
  /** A place in the world: `s` along, `lat` to the right. */
  p(s, lat, y) { const c = this.at(s), h = c.h * DEG; return [r3(c.x + Math.cos(h) * lat), r3(y), r3(c.z - Math.sin(h) * lat)]; }
  yaw(s, plus = 0) { return r3(this.at(s).h + plus); }

  // --------------------------------------------------------------- writing --
  section(id, name) { this.group = 100 + this.sections.length; this.groups.push({ id: this.group, nm: name, editorOnly: true }); this.sections.push({ id, name, from: this.S }); }
  add(c) { const q = { ...c, grp: c.grp ?? this.group }; this.components.push(q); return q; }
  solid(color) { return { tex: 'solid', color }; }
  move(m) { this.route.push({ section: this.sections.at(-1).id, ...m }); }
  /** The camera lane's height from here on. */
  y(s, y) { this.lane.push([s, y]); }

  // ---------------------------------------------------------------- floors --
  /** A level floor from s0 to s1, following every bend. `thick` reaches down from its top `y`. */
  deck(s0, s1, y, { w = 7, lat = 0, thick = .5, color = COLOR.deck, nm = 'deck', grind = true, ...more } = {}) {
    const h0 = this.at(s0 + .01).h, h1 = this.at(s1 - .01).h, mid = (s0 + s1) / 2, extra = grind ? {} : { edgeGrinding: false };
    if (Math.abs(h1 - h0) < .5) return this.add({ t: 'platform', p: this.p(mid, lat, y - thick / 2), s: [w, thick, r3(s1 - s0)], yaw: this.yaw(mid), ...this.solid(color), nm, ...extra, ...more });
    const c = this.p(mid, lat, y - thick / 2), n = Math.max(2, Math.ceil((s1 - s0) / 3)), pts = [];
    for (let i = 0; i <= n; i++) { const q = this.p(mix(s0, s1, i / n), lat + w / 2, 0); pts.push([r3(q[0] - c[0]), r3(q[2] - c[2])]); }
    for (let i = n; i >= 0; i--) { const q = this.p(mix(s0, s1, i / n), lat - w / 2, 0); pts.push([r3(q[0] - c[0]), r3(q[2] - c[2])]); }
    return this.add({ t: 'platform', p: c, s: [w, thick, r3(s1 - s0)], pts, ...this.solid(color), nm, ...extra, ...more });
  }
  ramp(s0, s1, y0, y1, { w = 7, lat = 0, color = COLOR.deck2, nm = 'ramp' } = {}) {
    const mid = (s0 + s1) / 2, down = y1 < y0;
    return this.add({ t: 'ramp', p: this.p(mid, lat, Math.min(y0, y1)), len: r3(s1 - s0), rise: r3(Math.abs(y1 - y0)), w, yaw: this.yaw(mid, down ? 180 : 0), ...this.solid(color), nm });
  }
  /** A swept triangle surface. `profile(s, i)` gives its cross-section as [lat, y] pairs from right to left over the top. */
  sweep(s0, s1, profile, { step = 4, color = COLOR.sand, nm = 'ground', closed = false, caps = false, paint = null, ...more } = {}) {
    const n = Math.max(1, Math.ceil((s1 - s0) / step)), o = this.p((s0 + s1) / 2, 0, 0), vertices = [], indices = [], colors = [];
    let m = 0;
    for (let i = 0; i <= n; i++) {
      const s = mix(s0, s1, i / n), row = profile(s, i, n); m = row.length;
      for (const [k, [lat, y]] of row.entries()) {
        const q = this.p(s, lat, y); vertices.push(r3(q[0] - o[0]), r3(y), r3(q[2] - o[2]));
        if (paint) colors.push(...paint(s, lat, y, k, i));
      }
    }
    for (let i = 0; i < n; i++) for (let k = 0; k < (closed ? m : m - 1); k++) {
      const a = i * m + k, b = i * m + (k + 1) % m, c = a + m, d = b + m;
      indices.push(a, c, b, b, c, d);
    }
    if (caps) for (let k = 1; k + 1 < m; k++) { indices.push(0, k, k + 1); const e = n * m; indices.push(e, e + k + 1, e + k); }
    return this.add({ t: 'mesh', p: o, vertices, indices, ...(paint ? { colors } : {}), tex: 'solid', color: paint ? '#ffffff' : color, flatShading: true, edgeGrinding: false, nm, ...more });
  }
  /** Loose ground from lateral `l` to `r`, `y(s, lat)` high. */
  ground(s0, s1, l, r, y, { color = COLOR.sand, cuts = 4, nm = 'sand', ...more } = {}) {
    const L = typeof l === 'function' ? l : () => l, R = typeof r === 'function' ? r : () => r, Y = typeof y === 'function' ? y : () => y;
    return this.sweep(s0, s1, s => Array.from({ length: cuts + 1 }, (_, k) => { const lat = mix(R(s), L(s), k / cuts); return [lat, Y(s, lat)]; }), { color, nm, ...more });
  }

  // ------------------------------------------------------------------ rock --
  /**
   * A cliff on one side of the course (-1 left, 1 right). Its face is upright from `base` to `foot` metres over it, so it
   * stops a body, and leans back in facets above that. `lat` is how far out the face stands, `top` its height.
   */
  cliff(s0, s1, side, lat, top, { base = -2, depth = 14, plumb = 8, step = 6, nm = 'cliff', grass = true, rough = 1, color } = {}) {
    const at = typeof lat === 'function' ? lat : () => lat, high = typeof top === 'function' ? top : () => top, own = this.seed++;
    const rock = hex(color ?? COLOR.rock), dark = hex(COLOR.rock2), green = hex(grass ? COLOR.grass : COLOR.rock);
    const profile = (s, i) => {
      const a = at(s), h = high(s), q = k => rand(own * 977 + i * 31 + k), up = Math.min(h - .6, base + plumb), deep = typeof depth === 'function' ? depth(s) : depth;
      const row = [[a, base], [a, up], [a + rough * q(1) * 1.6, mix(up, h, .55)], [a + rough * (.8 + q(2) * 1.8), h - q(3) * .8 - .5], [a + rough * (.8 + q(2) * 1.8) - .15, h - q(3) * .8], [a + deep * .55, h + (q(4) - .3) * 2.4 * rough], [a + deep, h - 1 - q(5) * 2], [a + deep, base]];
      const lats = row.map(([x, y]) => [side * x, y]);
      return side < 0 ? lats : lats.reverse();
    };
    const paint = (s, x, y, k, i) => {
      const kk = side < 0 ? k : 7 - k, tint = .9 + rand(own * 13 + i * 7 + kk) * .16, c = kk >= 4 && kk <= 6 ? green : kk === 2 || kk === 3 ? rock : rand(own + i) > .5 ? rock : mixc(rock, dark, .5);
      return c.map(v => r3(Math.min(1, v * tint)));
    };
    // (wound so that the faces look outwards: from inside the rock the lens sees straight through it)
    const c = this.sweep(s0, s1, profile, { step, nm, paint, closed: true, caps: true, solidSides: true });
    return c;
  }
  /** The roof of a cave: an arch `h` over the floor `y`, `w` wide, closed up to `top`. */
  roof(s0, s1, y, { w = 11, h = 9, top = 8, nm = 'cave roof', step = 5 } = {}) {
    const Y = typeof y === 'function' ? y : () => y, own = this.seed++, rock = hex(COLOR.rock2), green = hex(COLOR.grass);
    return this.sweep(s0, s1, (s, i) => {
      const f = Y(s), q = k => rand(own * 577 + i * 17 + k) * .9;
      return [[w / 2 + 2.5, f + h - 3], [w / 2 + 2.5, f + h + top], [0, f + h + top + 1 + q(1)], [-w / 2 - 2.5, f + h + top], [-w / 2 - 2.5, f + h - 3], [-w / 4, f + h - .2 - q(2)], [w / 4, f + h - .2 - q(3)]];
    }, { step, nm, closed: true, caps: true, paint: (s, x, yy, k, i) => (k > 0 && k < 4 ? green : rock).map(v => r3(v * (.86 + rand(own + i * 5 + k) * .16))) });
  }
  /** A free-standing rock pillar with a flat top. */
  stack(s, lat, y, { w = 5, l = w, base = -2, color = COLOR.rock, sides = 9, nm = 'sea stack', grind = false } = {}) {
    const c = this.p(s, lat, (y + base) / 2), own = this.seed++, h = this.at(s).h * DEG, pts = [];
    for (let i = 0; i < sides; i++) {
      const a = -i / sides * Math.PI * 2, k = .92 + rand(own * 53 + i) * .16, x = Math.cos(a) * w / 2 * k, z = Math.sin(a) * l / 2 * k;
      pts.push([r3(Math.cos(h) * x + Math.sin(h) * z), r3(-Math.sin(h) * x + Math.cos(h) * z)]);
    }
    return this.add({ t: 'platform', p: c, s: [w, r3(y - base), l], pts, ...this.solid(color), ...(grind ? {} : { edgeGrinding: false }), nm });
  }
  box(s, lat, y, [w, h, l], { color = COLOR.hut, nm = 'block', turn = 0, t = 'wall', ...more } = {}) {
    return this.add({ t, p: this.p(s, lat, t === 'wall' ? y : y + h / 2), s: [w, h, l], yaw: this.yaw(s, turn), ...this.solid(color), nm, ...(t === 'platform' ? { edgeGrinding: false } : {}), ...more });
  }
  /** A palm: a leaning trunk stood in for by a post, and a flat crown. Only looked at. */
  palm(s, lat, y, tall = 7) {
    const at = this.p(s, lat, y), own = this.seed++, lean = (rand(own) - .5) * 2.4, v = [], ix = [], c = [], bark = hex(COLOR.beam), leaf = hex(COLOR.leaf);
    const put = (x, yy, z, k) => { v.push(r3(x), r3(yy), r3(z)); c.push(...k.map(r3)); return v.length / 3 - 1; };
    for (let j = 0; j <= 2; j++) for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, q = .32 - j * .07; put(Math.cos(a) * q + lean * (j / 2) ** 2, tall * j / 2, Math.sin(a) * q, bark); }
    for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) { const a = j * 5 + i, b = j * 5 + (i + 1) % 5; ix.push(a, a + 5, b, b, a + 5, b + 5); }
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * 6.283 + rand(own + 9), len = 2.6 + rand(own + i) * .9, sx = Math.cos(a), sz = Math.sin(a), o = put(lean, tall, 0, leaf);
      const l1 = put(lean + sx * len * .5 - sz * .5, tall + .5, sz * len * .5 + sx * .5, leaf), l2 = put(lean + sx * len * .5 + sz * .5, tall + .5, sz * len * .5 - sx * .5, leaf.map(q => q * .85)), e = put(lean + sx * len, tall - .7, sz * len, leaf);
      ix.push(o, l1, l2, l1, e, l2);
    }
    this.add({ t: 'mesh', p: at, vertices: v, indices: ix, colors: c, tex: 'solid', color: '#ffffff', doubleSided: true, flatShading: true, solid: false, nm: 'palm' });
  }

  // --------------------------------------------------------------- pickups --
  crate(s, lat, y, kind = 'wood', more = {}) { return this.add({ t: 'crate', p: this.p(s, lat, y), kind, ...more }); }
  /** Crates side by side across the course (`n`), stacked `high`. */
  crates(s, lat, y, n = 2, high = 1, kind = 'wood') {
    const c = this.p(s, lat, y);
    for (let j = 0; j < high; j++) for (let i = 0; i < n; i++) this.add({ t: 'crate', p: [r3(c[0] + (i - (n - 1) / 2) * G), r3(y + j * G), c[2]], kind: typeof kind === 'function' ? kind(i, j) : kind });
  }
  fruit(s, lat, y) { this.add({ t: 'wumpa', p: this.p(s, lat, y + .9) }); }
  /** A row of fruit along the line he runs. */
  trail(s0, s1, y, { lat = 0, lat1 = lat, n = Math.max(2, Math.round((s1 - s0) / 2.4)) } = {}) { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0; this.fruit(mix(s0, s1, t), mix(lat, lat1, t), y); } }
  /** Fruit in the arc of a jump. */
  arc(s0, s1, y0, y1, lat = 0, lat1 = lat, up = 1.7, n = 3) { for (let i = 0; i < n; i++) { const t = (i + 1) / (n + 1); this.fruit(mix(s0, s1, t), mix(lat, lat1, t), mix(y0, y1, t) + up * 4 * t * (1 - t)); } }
  checkpoint(s, lat, y, nm) { this.sections.at(-1).checkpoints = (this.sections.at(-1).checkpoints ?? 0) + 1; return this.add({ t: 'checkpoint', p: this.p(s, lat, y), nm: `Checkpoint: ${nm}` }); }
  enemy(foe, s, lat, y, { across = true, range = 2.4, speed = 2.4 } = {}) { return this.add({ t: 'enemy', foe, p: this.p(s, lat, y), range, speed, yaw: this.yaw(s, across ? 0 : 90), terrainSupports: true }); }

  // ----------------------------------------------------------------- moves --
  run(s, lat = 0, more = {}) { this.move({ do: 'run', s, lat, ...more }); }
  /** A jump from the edge at `s` to a landing `to`, `y` high. */
  hop(s, to, y, { lat = 0, lat1 = lat, ...more } = {}) { this.move({ do: 'hop', s, to, y, lat, lat1, ...more }); }

  /** A row of decks with open gaps between them: [length, gap after, extra] each, from `s`. Gives where it ends. */
  boards(s, list, { y = 2.4, w = 7, lat = 0, nm = 'boardwalk', thick = .5, fruit = true } = {}) {
    let at = s, top = y;
    list.forEach(([len, gap, o = {}], i) => {
      const next = list[i + 1]?.[2] ?? {}, y1 = next.y ?? (next.up !== undefined ? top + next.up : top), l0 = o.lat ?? lat, l1 = next.lat ?? lat;
      this.deck(at, at + len, top, { w: o.w ?? w, lat: l0, thick: o.thick ?? thick, color: i % 2 ? COLOR.deck2 : COLOR.deck, nm: `${nm} ${i + 1}` });
      this.y(at + len / 2, top);
      if (gap) { this.hop(at + len, at + len + gap + Math.min(2.6, (list[i + 1]?.[0] ?? 6) / 2), y1, { lat: l0, lat1: l1, double: gap > 4.6 }); if (fruit) this.arc(at + len, at + len + gap, top, y1, l0, l1, gap > 4.6 ? 2.6 : 1.7); }
      at += len + gap; top = y1;
    });
    return at;
  }

  // ---------------------------------------------------------------- output --
  camnodes() {
    const knots = [...this.lane].sort((a, b) => a[0] - b[0]), out = [];
    const yAt = s => { let i = 0; while (i + 1 < knots.length && knots[i + 1][0] <= s) i++; const a = knots[i], b = knots[i + 1]; return !b || s <= a[0] ? a[1] : mix(a[1], b[1], (s - a[0]) / (b[0] - a[0] || 1)); };
    this.laneY = yAt;
    for (let s = -8; s <= this.S + 12; s += 4) out.push({ t: 'camnode', p: this.p(s, 0, yAt(Math.max(0, s))), grp: 99 });
    return out;
  }
}
/** '#rrggbb' as linear parts, as vertex colours are read. */
export function hex(c) { return [1, 3, 5].map(i => { const v = parseInt(c.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); }
const mixc = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

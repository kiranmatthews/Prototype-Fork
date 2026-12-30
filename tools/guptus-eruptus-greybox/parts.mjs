// The parts of the course and the few colours it is painted in, in the manner of src/levels/pier-pressure.ts.
//
// A verse is written in its own coordinates: x metres to the right of where it begins, y metres over the floor it begins on.
// Everything lies on one line (z = 0 of that line) and is seen square on.
export const BEAT = 28 / 60, HOP = 8.4, DEPTH = 6, NET = 23;
/** Boxes are put on the grid G and grow to BOX about the middle of the lot that touches. */
export const G = .96, BOX = 1.152;
export const r = v => { const n = Math.round(v * 1000) / 1000; return n === 0 ? 0 : n; };
/** One job to a colour. Pale: he stands on it. Orange: lava, it kills, and nothing else is orange. Green: it throws him. Dark blue: never touched. */
export const COLOUR = {
  stone: '#ece8f4', pipe: '#d9d3e6', body: '#4b4f7c', wall: '#cfc9de', footing: '#5d618f',
  lava: '#ff5a12', hot: '#ffb340', throws: '#39d9b4', wood: '#c9955c', dim: '#33365e', far: '#1b1a42',
};
/** What the parts are sorted by in the editor. */
export const GROUPS = ['Floors', 'Pipes', 'Boxes and fruit', 'Enemies', 'Nets, ropes and rails', 'Ladders and walls', 'Lava', 'Camera and line', 'Finish', 'Mountain and sky', 'The kite'];
const GR = { floor: 1, pipe: 2, box: 3, foe: 4, mover: 5, climb: 6, lava: 7, camera: 8, finish: 9, far: 10, kite: 11 };
export { GR };

/** The speed of a swing that takes that many beats from one end to the other. */
export const swing = beats => r(Math.PI / (beats * BEAT));

/** A flat shape from its corners, wound so that it is seen from the front (+Z) or, lying, from above. Only looked at. */
export function sheet(corners, colours, extra = {}) {
  const at = corners[0].map(Math.round), vertices = corners.flatMap(q => q.map((v, i) => r(v - at[i]))), indices = []; for (let i = 1; i + 1 < corners.length; i++) indices.push(0, i, i + 1);
  return { t: 'mesh', p: at, vertices, indices, ...(colours ? { colors: colours.flat().map(r) } : {}), tex: 'solid', solid: false, castShadow: false, ...extra };
}
const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
/** A paint as the linear light vertex colours are given in. */
export const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => r(lin(v / 255))); };

export class Verse {
  constructor(id, { x = 0, y = 0, z = 0, lava = -4, group = () => 0 } = {}) { Object.assign(this, { id, x0: x, y0: y, z0: z, parts: [], marks: {}, lavaY: lava, pools: [], group, cp: 0 }); }
  X(x) { return r(this.x0 + x); } Y(y) { return r(this.y0 + y); }
  /** Any component, its `p` in the verse's coordinates (and `to` with it, if it has one). */
  add(c) { const move = q => [this.X(q[0]), this.Y(q[1]), r(this.z0 + (q[2] ?? 0))]; this.parts.push({ ...c, p: move(c.p), ...(c.to ? { to: move(c.to) } : {}) }); return this; }
  /** Places the scripted hands go by, in the verse's coordinates; `X` ones are along the line, names ending in Y are heights. */
  mark(marks) { for (const [k, v] of Object.entries(marks)) this.marks[k] = /Y$/.test(k) ? this.Y(v) : typeof v === 'number' ? this.X(v) : v; return this; }

  // ---- where he stands
  /** A floor: a pale slab, and under it the dark rock that stands in the lava (`body: false` for one that hangs, or the height its rock goes down to; `back`: how far the rock stands back from the floor's left edge, for a face that is to be seen there). */
  floor(x0, x1, top = 0, nm = 'Floor', { thick = 1, body, back = 0, color = COLOUR.stone, ...extra } = {}) {
    this.add({ t: 'platform', p: [(x0 + x1) / 2, top - thick / 2], s: [r(x1 - x0), thick, DEPTH], tex: 'solid', color, grp: GR.floor, nm, ...extra });
    if (body !== false) { const low = body ?? this.lavaY - 1.5, high = top - thick; if (high - low > .2) this.add({ t: 'platform', p: [(x0 + back + x1) / 2, (high + low) / 2], s: [r(x1 - x0 - back), r(high - low), DEPTH - .3], tex: 'solid', color: COLOUR.body, edgeGrinding: false, grp: GR.floor, nm: `${nm}: its rock` }); }
    return this;
  }
  /** Lava between two floors: what kills. (Its light is drawn for the whole course at once, from the levels the verses tell. The game's kill box reaches from 25 cm over its `p` to 1.75 m under it, whatever `s` says.) */
  lava(x0, x1, y = this.lavaY, nm = 'Lava') { this.pools.push([this.X(x0), this.X(x1), this.Y(y)]); return this.add({ t: 'pit', p: [(x0 + x1) / 2, y - .25], s: [r(x1 - x0), 1, DEPTH + .4], invisible: true, grp: GR.lava, nm }); }
  /** Planks that give way under him, as the labs draw them: they shake for `hold` seconds, then fall. */
  crumble(x0, x1, top, nm = 'Slab that gives way', { hold = .85, ...extra } = {}) { return this.add({ t: 'crumble', p: [(x0 + x1) / 2, top], s: [r(x1 - x0), .6, DEPTH], ...(hold === .85 ? {} : { shake: hold }), grp: GR.floor, nm, ...extra }); }
  /** A block of rock that comes down on whoever stands there: once in `cycle` seconds. */
  crusher(x, floor, { wide = 3, tall = 3, cycle = 3.2, phase = 0, nm = 'Falling rock', ...extra } = {}) { return this.add({ t: 'crusher', p: [x, floor], s: [wide, tall, DEPTH], cycle, phase, grp: GR.foe, nm, ...extra }); }
  checkpoint(x, top = 0, where = '', extra = {}) { this.cp++; return this.add({ t: 'checkpoint', p: [x, top], grp: GR.floor, nm: `Checkpoint: ${where || this.id}`, ...extra }); }

  // ---- pipes
  /**
   * A half pipe he crosses, placed by its near lip: `west` where that is, `lip` its height, `half` half its flat, `rise` its two walls, `decks` the flats
   * behind them. `pool`: metres of lava across the middle of its flat. `hangs`: it stands on nothing, and its footing is that thick. Tells where everything is.
   */
  pipe(nm, west, lip, { half = 2, rise = [3.5, 3.5], decks = [4, 4], pool = 0, poolAt = 0, hangs = 0 } = {}) {
    const floor = lip - rise[0], cross = west + rise[0] + half, east = cross + half + rise[1], x0 = west - decks[0], x1 = east + decks[1];
    this.add({ t: 'platform', p: [(x0 + x1) / 2, floor - .06 - (hangs || 1.4) / 2], s: [r(x1 - x0), hangs || 1.4, DEPTH], tex: 'solid', color: COLOUR.footing, edgeGrinding: false, grp: GR.pipe, nm: `${nm}: footing` });
    const low = this.lavaY - 1.5; if (!hangs && floor - 1.46 > low) this.add({ t: 'platform', p: [(x0 + x1) / 2, (floor - 1.46 + low) / 2], s: [r(x1 - x0), r(floor - 1.46 - low), DEPTH - .3], tex: 'solid', color: COLOUR.body, edgeGrinding: false, grp: GR.pipe, nm: `${nm}: its rock` });
    this.add({ t: 'vertramp', vkind: 'half', sideOn: true, p: [cross, floor], len: DEPTH, yaw: 0, w: half, rise: Math.max(...rise), wallRise: rise, wallDeck: decks, tex: 'solid', color: COLOUR.pipe, grp: GR.pipe, nm });
    const at = { west, east: r(east), cross: r(cross), floor: r(floor), westY: lip, eastY: r(floor + rise[1]), start: r(x0), end: r(x1) };
    if (pool) { const [a, b] = [cross + poolAt - pool / 2, cross + poolAt + pool / 2]; this.pool(a, b, floor, `${nm}: the fire`, .06 + (hangs || 1.4)); at.pool = [r(a), r(b)]; }
    return at;
  }
  /**
   * Fire lying in a floor `deep` metres thick. It is seen from above and, as a glowing cut in the front of the floor, from the side: from here the top of a
   * floor is only a narrow strip, and what kills has to be the first thing he sees. It kills whoever's middle is over it by a foot (his body is half a metre
   * wide: that is the .6).
   */
  pool(x0, x1, floor, nm = 'The fire', deep = 1.4) {
    const w = r(x1 - x0), z = DEPTH / 2, top = .06; this.add({ t: 'mesh', p: [x0, floor, 0], vertices: [0, top, z - .1, w, top, z - .1, w, top, .1 - z, 0, top, .1 - z, 0, -deep, z + .03, w, -deep, z + .03, w, top, z + .03, 0, top, z + .03].map(r), indices: [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7], color: '#000000', emissive: COLOUR.lava, tex: 'solid', solid: false, castShadow: false, grp: GR.lava, nm });
    return this.add({ t: 'pit', p: [(x0 + x1) / 2, floor - .13], s: [r(w - 1.2), 1, DEPTH], invisible: true, grp: GR.lava, nm: `${nm}: what kills` });
  }
  /**
   * THE CRATER, the pipe of this course: he drops in, HOPS THE FIRE at the bottom, and is out over the far lip. A long flat, so that there is a beat and a
   * half between the drop and the hop; `up` is its far wall, `pools` are metres of lava counted from its near lip.
   */
  crater(nm, west, lip, { near = 3.5, up = 3.5, half = 6.9, decks = [4, 0], pools = [[9.8, 11.9]], hangs = 0 } = {}) {
    const q = this.pipe(nm, west, lip, { half, rise: [near, up], decks, hangs }); q.pools = pools.map(([a, b]) => [r(west + a), r(west + b)]); q.pools.forEach(([a, b], i) => this.pool(a, b, q.floor, `${nm}: the fire${pools.length > 1 ? ` ${i + 1}` : ''}`, .06 + (hangs || 1.4))); return q;
  }

  // ---- what throws and carries him
  net(x0, x1, top, nm = 'Net', { bounce = NET, ...extra } = {}) { return this.add({ t: 'trampoline', p: [(x0 + x1) / 2, top], s: [r(x1 - x0), .3, 4.4], bounce, amp: 1.25, color: COLOUR.throws, grp: GR.mover, nm, ...extra }); }
  /** A rail along a path of [dx, dy] from its first point (dz as a third, metres toward the viewer). */
  rail(x, y, path, nm = 'Rail', extra = {}) { return this.add({ t: 'rail', p: [x, y], pts: path.map(([dx, dy, dz = 0]) => [r(dx), r(dz), 0, r(dy)]), color: COLOUR.stone, grp: GR.mover, nm, ...extra }); }
  rope(x, anchor, len, amp, beats, phase, nm = 'Rope', extra = {}) { return this.add({ t: 'ropeswing', p: [x, anchor], len, amp, speed: swing(beats), phase: r(phase), grp: GR.mover, nm, ...extra }).hook(x, anchor); }
  /** What a hanging thing hangs from: an arm out of the dark behind it. */
  hook(x, y, wide = .5) { return this.add({ t: 'decor', dkind: 'block', p: [x, y + .3, -5.2], s: [wide, .4, 9], tex: 'solid', color: COLOUR.dim, solid: false, grp: GR.climb, nm: 'The arm it hangs from' }); }
  /** A swinging rope ladder, its top rung at `top`. */
  ropeLadder(x, top, len, { amp = .16, beats = 5, phase = 0, nm = 'Rope ladder', ...extra } = {}) {
    this.add({ t: 'ropeladder', p: [x, top, -.46], len, amp, speed: swing(beats), phase: r(phase), grp: GR.climb, nm, ...extra });
    return this.add({ t: 'wall', p: [x, top + .02, -.7], s: [1.64, .26, .26], color: COLOUR.wood, tex: 'solid', grp: GR.climb, nm: `${nm}: its spar` }).hook(x, top);
  }
  ladder(x, top, len, nm = 'Ladder', extra = {}) { return this.add({ t: 'ladder', p: [x, top, -.46], len, grp: GR.climb, nm, ...extra }).add({ t: 'wall', p: [x, top + .02, -.7], s: [1.64, .26, .26], color: COLOUR.wood, tex: 'solid', grp: GR.climb, nm: `${nm}: its spar` }).hook(x, top); }
  /**
   * A bare face from y0 to y1 between x0 and x1: to kick off, or to stop him. It ends 90 cm in front of him: the camera looks past him from a little to
   * the right, and a face as deep as the floors would cover him just when he has to kick.
   */
  wall(x0, x1, y0, y1, nm = 'Wall', extra = {}) { const near = .9, back = DEPTH / 2; return this.add({ t: 'wall', p: [(x0 + x1) / 2, y0, (near - back) / 2], s: [r(x1 - x0), r(y1 - y0), near + back], tex: 'solid', color: COLOUR.wall, grp: GR.climb, nm, ...extra }); }

  // ---- boxes, fruit, enemies
  crate(x, y, kind = 'wood', nm = 'Box', { z = 0, ...extra } = {}) { return this.add({ t: 'crate', p: [x, y, z], kind, grp: GR.box, nm, ...extra }); }
  stack(x, y, n, nm = 'Stack', extra) { for (let i = 0; i < (Array.isArray(n) ? n.length : n); i++) this.crate(x, y + i * G, Array.isArray(n) ? n[i] : 'wood', nm, extra); return this; }
  /** Boxes lid to lid along the line, the first side flush with x0; `kinds` is a number of wooden ones or a list. Tells where the row ends. */
  row(x0, y, kinds, nm = 'Row', extra) { const K = Array.isArray(kinds) ? kinds : Array(kinds).fill('wood'), middle = x0 + K.length * BOX / 2; K.forEach((kind, i) => this.crate(middle + (i - (K.length - 1) / 2) * G, y, kind, nm, extra)); return r(x0 + K.length * BOX); }
  /** Boxes a rider goes straight through: two on the floor, one on top. */
  drum(x, y = 0, nm = 'Boxes on his line') { return this.crate(x - G / 2, y, 'wood', nm).crate(x + G / 2, y, 'wood', nm).crate(x, y + G, 'wood', nm); }
  fruit(...at) { for (const [x, y, z = 0] of at) this.add({ t: 'wumpa', p: [x, y, z], grp: GR.box }); return this; }
  foe(kind, x, y, nm = 'Enemy', extra = {}) { return this.add({ t: 'enemy', foe: kind, p: [x, y, extra.z ?? 0], grp: GR.foe, nm, ...Object.fromEntries(Object.entries(extra).filter(([k]) => k !== 'z')) }); }
  /** The verse is over: where the next one begins, over the floor of this one. */
  end(x, y) { return { x: this.X(x), y: this.Y(y) }; }
}

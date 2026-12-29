import * as THREE from 'three';
import { Dice, INK, Kit, clamp, contact, fbm, join, lerp, noise3, put, smooth, sweep, type GroveModel, type GroveModelSpec } from './model';

// WHERE PEOPLE LIVE: the pagoda and its gate, the houses of the country people, and what belongs to the water's edge.
// Nothing here is damaged, burned or mined, and all of it is looked after: swept steps, a lamp behind a shutter, incense that
// has burned down only a little. It is quiet because of curfew, not because anybody is gone.
//
// At night a roof is what one sees of a house, so the roofs were drawn first: long low tiles with a pale ridge for the
// pagoda, thatch down to a man's shoulder for the farm, ribbed iron for the hut over the water.

type V = readonly [number, number, number];
const scratch = new THREE.Color();
const mix = (a: string, b: string, k: number, times = 1): THREE.Color => new THREE.Color(a).lerp(scratch.set(b), clamp(k, 0, 1)).multiplyScalar(times);
const v3 = (p: V): THREE.Vector3 => new THREE.Vector3(...p);
const TILE = '#64463a', LIME = '#cbbf9c', LAMP = '#ffa23f', GLASS = '#ffd48a';

/** Triangles laid by hand, listed counter-clockwise as they are seen; each has corners of its own, so its face is flat. The
 * last numbers are how far each corner stirs in the air, for what is thin. */
class Faces {
  private readonly position: number[] = [];
  private readonly color: number[] = [];
  private readonly stir: number[] = [];
  tri(a: V, b: V, c: V, ka: THREE.Color, kb = ka, kc = ka, sa = 0, sb = 0, sc = 0): this {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    if (Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) < 2e-6) return this; // (nothing of it is left at a hip)
    this.position.push(...a, ...b, ...c); this.color.push(ka.r, ka.g, ka.b, kb.r, kb.g, kb.b, kc.r, kc.g, kc.b); this.stir.push(sa, sb, sc);
    return this;
  }
  quad(a: V, b: V, c: V, d: V, ka: THREE.Color, kb = ka, kc = ka, kd = ka): this { return this.tri(a, b, c, ka, kb, kc).tri(a, c, d, ka, kc, kd); }
  /** A leaf from its foot to its tip, folded along its rib so that its halves take the light differently. `yaw` is where it
   * points, `rise` how steeply it starts, `droop` how far its tip comes down again. */
  blade(foot: V, yaw: number, long: number, wide: number, rise: number, droop: number, ink: THREE.Color, tip = ink, stir = .06): this {
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)], at = (t: number, side: number, up: number): V => [foot[0] + c * t * long * Math.cos(rise) - s * side, foot[1] + t * long * Math.sin(rise) - droop * t * t + up, foot[2] + s * t * long * Math.cos(rise) + c * side];
    const dark = ink.clone().multiplyScalar(.72), mid = at(.5, 0, wide * .16), left = at(.45, -wide / 2, -wide * .1), right = at(.45, wide / 2, -wide * .1), end = at(1, 0, 0);
    return this.tri(foot, left, mid, dark, ink, ink, 0, stir * .4, stir * .4).tri(foot, mid, right, dark, ink, ink, 0, stir * .4, stir * .4).tri(left, end, mid, ink, tip, ink, stir * .4, stir, stir * .4).tri(mid, end, right, ink, tip, ink, stir * .4, stir, stir * .4);
  }
  /** How far the corners of the square laid last stir. */
  stirred(a: number, b: number, c: number, d: number): this { const n = this.stir.length; [a, b, c, a, c, d].forEach((k, i) => { this.stir[n - 6 + i] = k; }); return this; }
  build(thin = false): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    if (thin) g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.stir, 1));
    g.computeVertexNormals();
    return g;
  }
}
/** Goes over a finished solid once more, corner by corner: damp, mould, moss, worn edges. */
function weather(g: THREE.BufferGeometry, paint: (p: THREE.Vector3, n: THREE.Vector3, c: THREE.Color) => void): THREE.BufferGeometry {
  const at = g.getAttribute('position'), normal = g.getAttribute('normal'), color = g.getAttribute('color'), p = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < at.count; i++) { p.fromBufferAttribute(at, i); n.fromBufferAttribute(normal, i); c.fromBufferAttribute(color, i); paint(p, n, c); color.setXYZ(i, c.r, c.g, c.b); }
  return g;
}
/** Lime wash that has stood in many rains: dark from the ground up, green in the shade, grey streaks from every edge above. */
const limewash = (foot: number, wet = .75) => (p: THREE.Vector3, n: THREE.Vector3, c: THREE.Color): void => {
  const up = p.y - foot, streak = clamp(1.7 * noise3(p.x * 3.1 + p.z * 2.7, p.y * .35, 4.2) - .25, 0, 1), green = clamp(.2 + 1.3 * fbm(p.x * .7 + 3, p.y * .6, p.z * .7), 0, 1);
  c.lerp(scratch.set(INK.damp), .55 * streak).lerp(scratch.set(INK.moss), .38 * smooth(green)).lerp(scratch.set(INK.damp), .62 * (1 - smooth(up / wet)));
  if (n.y > .7) c.lerp(scratch.set(INK.stoneDark), .35);
};

const pole = (a: V, b: V, r: number, ink: THREE.ColorRepresentation, sides = 5, end = r): THREE.BufferGeometry => sweep([{ at: v3(a), radius: r }, { at: v3(b), radius: end }], sides, ink);
/** A stem of bamboo through these places: a knot at every other ring, and a pale band under it. */
function bamboo(line: readonly V[], r: number, knots: number, sides = 5, end = r * .8, ink: string = INK.bambooDry): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(line.map(v3), false, 'centripetal'), n = knots * 2, p = new THREE.Vector3(), base = new THREE.Color(ink), dark = mix(ink, INK.bambooDark, .75, .8);
  return sweep(Array.from({ length: n + 1 }, (_, i) => ({ at: curve.getPoint(i / n, p).clone(), radius: lerp(r, end, i / n) * (i % 2 ? .92 : 1.12) })), sides, ink, () => 1, (_p, t, _w, c) => { c.copy(Math.round(t * n) % 2 ? base : dark); });
}
/** A thing turned on a wheel, smooth round and hard at no edge; `paint` takes the height. */
function turned(profile: readonly (readonly [number, number])[], sides: number, ink: string, paint?: (p: THREE.Vector3, c: THREE.Color) => void): THREE.BufferGeometry {
  const kit = new Kit(); kit.add(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), sides), ink, {}, 0, paint);
  return kit.build();
}
/** The small oil lamp of every altar and every farm: a brass foot, and a glass that is brightest low down. Its glow and its solid parts. */
function oilLamp(at: V, size = 1, sides = 7): { solid: THREE.BufferGeometry; glow: THREE.BufferGeometry } {
  const brass = turned([[.001, 0], [.09, 0], [.03, .05], [.085, .11], [.045, .18]], sides, INK.brass);
  const glass = turned([[.04, .18], [.075, .235], [.034, .36], [.03, .44], [.001, .44]], sides, GLASS, (p, c) => { c.lerp(scratch.set('#9a6a34'), smooth((p.y - .24) / .2)); });
  return { solid: put(brass, at[0], at[1], at[2], 0, size), glow: put(glass, at[0], at[1], at[2], 0, size) };
}
/** Three sticks of incense: thin, dark, each with a point of fire. */
function incense(at: V, long: number, thick = .012): { solid: THREE.BufferGeometry; glow: THREE.BufferGeometry } {
  const sticks: THREE.BufferGeometry[] = [], points: THREE.BufferGeometry[] = [];
  for (const [i, x] of [-1, 0, 1].entries()) {
    const high = long * [.88, 1, .8][i], top: V = [at[0] + x * (.05 + .12 * high), at[1] + high, at[2] - (i - 1) * .02], foot: V = [at[0] + x * .035, at[1] - .04, at[2]];
    sticks.push(pole(foot, top, thick, i % 2 ? INK.clayDark : INK.timberDark, 3));
    const g = new THREE.OctahedronGeometry(thick * 2.1).toNonIndexed(), kit = new Kit(); kit.add(g, INK.ember, { x: top[0], y: top[1] + thick, z: top[2], sy: 1.5 }); points.push(kit.build());
  }
  return { solid: join(sticks), glow: join(points) };
}

// ---------------------------------------------------------------------------------------------------------- roofs
/** One side of a roof, in a frame of its own: x along the eaves, z out to them (the ridge at z = 0), t from the eaves, 0, to the
 * top, 1. Where `left` or `right` is another at the top than at the eaves there is a hip, and there the corner turns up. */
interface Slope { left: readonly [number, number]; right: readonly [number, number]; run: number; low: number; rise: number; lift: number }
const onSlope = (s: Slope, x: number, t: number, h = 0): V => {
  const l = lerp(s.left[0], s.left[1], t), r = lerp(s.right[0], s.right[1], t), mid = (s.left[0] + s.right[0]) / 2, half = Math.max(.01, x < mid ? mid - l : r - mid), hip = x < mid ? s.left[0] !== s.left[1] : s.right[0] !== s.right[1];
  const corner = hip ? clamp((Math.abs(x - mid) / half - .58) / .42, 0, 1) ** 2 : 0;
  return [x, s.low + s.rise * (.76 * t + .24 * t * t) + s.lift * corner * (1 - t) ** 2 + h, s.run * (1 - t)];
};
/** How far up one gets from the eaves at x before the hip. */
const reach = (s: Slope, x: number): number => {
  const l = s.left[1] > s.left[0] && x < s.left[1] ? (x - s.left[0]) / (s.left[1] - s.left[0]) : 1, r = s.right[1] < s.right[0] && x > s.right[1] ? (s.right[0] - x) / (s.right[0] - s.right[1]) : 1;
  return clamp(Math.min(l, r), 0, 1);
};
type Profile = readonly (readonly [number, number])[];
/** Half-round tiles: a gutter, then a rounded rib. And iron: up and down. */
const TILES: Profile = [[0, 0], [.34, 0], [.5, .8], [.83, .8]], WAVES: Profile = [[0, 0], [.5, 1]], PLAIN: Profile = [[0, 0]];
interface Skin { ribs: number; high: number; segs: number; profile: Profile; ends?: THREE.Color; board: THREE.Color; paint(x: number, t: number, h: number, rib: number, c: THREE.Color): void }
/** The tiles or the iron on it: ribs from the eaves up, their ends to the front, and the board under them. */
function cover(s: Slope, skin: Skin): THREE.BufferGeometry {
  // (what is plain is laid in few broad strips, one of them ending where each hip begins)
  const { profile, segs } = skin, [l0, l1, r1, r0] = [s.left[0], s.left[1], s.right[1], s.right[0]], edges = profile === PLAIN ? [l0, (l0 + l1) / 2, l1, lerp(l1, r1, .33), lerp(l1, r1, .67), r1, (r0 + r1) / 2, r0] : Array.from({ length: skin.ribs + 1 }, (_, i) => lerp(l0, r0, i / skin.ribs));
  const faces = new Faces(), c = [0, 1, 2, 3].map(() => new THREE.Color());
  for (let i = 0; i < edges.length - 1; i++) {
    const from = edges[i], wide = edges[i + 1] - from, cols = [...profile, [1, profile[0][1]] as const];
    for (let j = 0; j < cols.length - 1; j++) {
      const xa = from + cols[j][0] * wide, xb = from + cols[j + 1][0] * wide, ha = cols[j][1], hb = cols[j + 1][1], ra = reach(s, xa), rb = reach(s, xb);
      for (let k = 0; k < segs; k++) {
        const [a0, a1, b0, b1] = [k / segs * ra, (k + 1) / segs * ra, k / segs * rb, (k + 1) / segs * rb];
        skin.paint(xa, a0, ha, i, c[0]); skin.paint(xb, b0, hb, i, c[1]); skin.paint(xb, b1, hb, i, c[2]); skin.paint(xa, a1, ha, i, c[3]);
        faces.quad(onSlope(s, xa, a0, ha * skin.high), onSlope(s, xb, b0, hb * skin.high), onSlope(s, xb, b1, hb * skin.high), onSlope(s, xa, a1, ha * skin.high), c[0], c[1], c[2], c[3]);
      }
    }
    const l = from, r = from + wide, deep = .13, shade = skin.board.clone().multiplyScalar(.7), pl = onSlope(s, l, 0), pr = onSlope(s, r, 0);
    if (skin.ends) { const p = profile.map(([u, h]) => onSlope(s, from + u * wide, 0, h * skin.high)); if (p.length > 3) faces.quad(p[1], pr, p[3], p[2], skin.ends); }
    faces.quad([l, pl[1] - deep, pl[2] - .02], [r, pr[1] - deep, pr[2] - .02], pr, pl, shade, shade, skin.board, skin.board);
  }
  return faces.build();
}
/** A band laid along a hip or a ridge: `w` across, `h` high, upright. */
function band(line: readonly V[], w: number, h: number, ink: THREE.Color, paint?: (p: V, c: THREE.Color) => void): THREE.BufferGeometry {
  const faces = new Faces(), n = line.length, side = new THREE.Vector3(), ring = line.map((p, i): V[] => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)]; side.set(b[2] - a[2], 0, a[0] - b[0]).normalize().multiplyScalar(w / 2);
    return [[p[0] - side.x, p[1], p[2] - side.z], [p[0] - side.x * .8, p[1] + h, p[2] - side.z * .8], [p[0] + side.x * .8, p[1] + h, p[2] + side.z * .8], [p[0] + side.x, p[1], p[2] + side.z]];
  });
  const at = (p: V, k: number): THREE.Color => { const c = ink.clone().multiplyScalar(k); paint?.(p, c); return c; };
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < 4; j++) { const [a, b, c, d] = [ring[i][j], ring[i][(j + 1) % 4], ring[i + 1][(j + 1) % 4], ring[i + 1][j]]; const k = (q: number): number => q === 1 || q === 2 ? 1.05 : .72; faces.quad(d, c, b, a, at(d, k(j)), at(c, k((j + 1) % 4)), at(b, k((j + 1) % 4)), at(a, k(j))); }
  faces.quad(ring[0][0], ring[0][1], ring[0][2], ring[0][3], at(ring[0][0], .9)); const z = ring[n - 1]; faces.quad(z[3], z[2], z[1], z[0], at(z[0], .9));
  return faces.build();
}
interface Hipped { half: readonly [number, number]; top: readonly [number, number]; low: number; rise: number; lift: number; pitch: number; high: number; segs: number; ink: string }
/** A tiled roof that slopes to all four sides, or as much of one as lies about a wall. Pale mortar along its hips. `rough`
 * leaves the ribs out behind, where nobody comes. */
function tiled(r: Hipped, rough = true): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [], mossy = (x: number, t: number, y: number): number => clamp(.42 - .5 * t + 1.1 * fbm(x * .5 + r.low * 3, t * 2.4, y), 0, 1);
  const skin = (long: number, seed: number, plain = false): Skin => ({
    ribs: Math.max(2, Math.round(long / (plain ? 1.6 : seed > 2 ? r.pitch * 1.4 : r.pitch))), high: plain ? 0 : r.high, segs: plain ? 2 : r.segs, profile: plain ? PLAIN : TILES, ends: plain ? undefined : mix(LIME, INK.tileDark, .42), board: mix(INK.timberDark, INK.barkDark, .4),
    paint: (x, t, h, rib, c) => { c.set(r.ink).lerp(scratch.set(INK.thatchDark), .3 + .3 * noise3(rib * 1.7 + seed, t * 3.1)).lerp(scratch.set(INK.moss), .55 * smooth(mossy(x, t, seed))).multiplyScalar((h || plain ? 1.12 : .5) * (.94 + .16 * noise3(rib * 3.3, t * 5 + seed)) * (.86 + .14 * t)); },
  });
  const [hx, hz] = r.half, [tx, tz] = r.top, front: Slope = { left: [-hx, -tx], right: [hx, tx], run: hz - tz, low: r.low, rise: r.rise, lift: r.lift }, side: Slope = { left: [-hz, -tz], right: [hz, tz], run: hx - tx, low: r.low, rise: r.rise, lift: r.lift };
  parts.push(put(cover(front, skin(hx * 2, 1)), 0, 0, tz), put(cover(front, skin(hx * 2, 2, rough)), 0, 0, -tz, Math.PI), put(cover(side, skin(hz * 2, 3)), tx, 0, 0, Math.PI / 2), put(cover(side, skin(hz * 2, 4)), -tx, 0, 0, -Math.PI / 2));
  // Under the eaves it is boarded.
  const dark = mix(INK.timberDark, INK.barkDark, .5), n = 4;
  for (const [s, turn, out] of [[front, 0, tz], [front, Math.PI, tz], [side, Math.PI / 2, tx], [side, -Math.PI / 2, tx]] as const) {
    const f = new Faces(); for (let i = 0; i < n; i++) { const [xa, xb] = [i, i + 1].map(q => lerp(s.left[0], s.right[0], q / n)), a = onSlope(s, xa, 0, -.13), b = onSlope(s, xb, 0, -.13), k = s.left[1] / s.left[0]; f.quad([xb * k, s.low + .3, 0], b, a, [xa * k, s.low + .3, 0], dark); }
    parts.push(put(f.build(), Math.sin(turn) * out, 0, Math.cos(turn) * out, turn));
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    // (the mortar runs a little past the corner and curls up)
    const line = [1, .66, .33, .08, -.04].map((t): V => { const p = onSlope(front, lerp(hx, tx, Math.max(t, 0)), Math.max(t, 0)), past = t < 0 ? .1 : 0; return [sx * (p[0] + past), p[1] + .02 + (t < 0 ? .055 : 0), sz * (p[2] + tz + past)]; });
    parts.push(band(line, .24, .17, mix(LIME, INK.stoneDark, .35), (p, c) => { c.lerp(scratch.set(INK.moss), .3 * clamp(.5 + fbm(p[0], p[2], 3), 0, 1)); }));
  }
  return parts;
}
/** The ridge, pale, a hand's breadth higher at its ends than in its middle, and on either end the bud of a lotus. */
function ridge(half: number, y: number, z: number, up: number, bud: number, ends: readonly number[] = [-1, 1]): THREE.BufferGeometry[] {
  const line = [-1, -.8, -.5, 0, .5, .8, 1].map((k): V => [k * (half + .12), y + up * Math.abs(k) ** 3, z]), lime = mix(LIME, INK.stoneDark, .2), parts = [band(line, .3, .3, lime, (p, c) => { c.lerp(scratch.set(INK.damp), .45 * clamp(.3 + 1.4 * noise3(p[0] * 1.9, p[1] * 4), 0, 1)); })];
  for (const s of ends) parts.push(put(turned([[.15, 0], [.07, .1], [.17, .22], [.15, .38], [.001, .62]].map(([a, b]) => [a * bud, b * bud] as const), 6, LIME, (p, c) => { c.lerp(scratch.set(INK.stoneDark), .5 * (1 - smooth(p.y / (.3 * bud)))); }), s * (half - .02), y + up + .28, z));
  return parts;
}

/** A shrub in a glazed pot, as they stand on every step. */
function potted(x: number, y: number, z: number, seed: number, size: number, solid: THREE.BufferGeometry[], leaf: Faces): void {
  const dice = new Dice(seed), pot = turned([[.001, 0], [.17, 0], [.24, .2], [.27, .34], [.31, .36], [.31, .42], [.25, .42], [.001, .37]], 8, dice.next() < .5 ? INK.plasterBlue : INK.clay, (p, c) => { if (p.y > .35) c.multiplyScalar(1.2); if (p.y > .3 && Math.hypot(p.x, p.z) < .1) c.set(INK.mudDark); contact(c, p.y, .25, .4); });
  solid.push(put(pot, x, y, z, 0, size), pole([x, y + .35 * size, z], [x + .06, y + .95 * size, z], .035 * size, INK.bark, 4, .02));
  for (let i = 0; i < 11; i++) { const a = i * 2.4 + seed, h = lerp(.5, 1.02, i / 10) * size; leaf.blade([x + .05 * (h - .4), y + h, z], a, dice.range(.42, .6) * size, .2 * size, dice.range(.2, .8), .22 * size, mix(INK.leaf, INK.leafDark, dice.next()), mix(INK.leafLight, INK.leaf, dice.next())); }
}

// ------------------------------------------------------------------------------------------------- the pagoda
function pagoda(): GroveModel {
  const solid: THREE.BufferGeometry[] = [], glowing: THREE.BufferGeometry[] = [], leaf = new Faces(), dice = new Dice(1907), FLOOR = .62, WALL = .5, back = -3.2;
  // The floor it stands on, faced with cut stone, and four steps up to it.
  const stone = new Kit(new Dice(41));
  stone.box(12.9, .5, 5.5, INK.stoneDark, { y: .2, z: -.45 }, 0);
  for (let i = 0; i < 5; i++) stone.block(2.592, .17, .62, .03, INK.stone, { x: -5.184 + i * 2.592, y: FLOOR - .085, z: 2.1 }, .1);
  stone.box(12.9, .02, 4.9, INK.stoneDark, { y: FLOOR - .01, z: -.75 });
  for (let i = 0; i < 4; i++) stone.block(4.7, .155, .44, .03, INK.stone, { y: FLOOR - .155 * i - (i ? .0975 : .0775), z: 2.42 + i * .31 }, .1);
  for (const s of [-1, 1]) stone.box(.46, .5, 1.25, INK.stoneDark, { x: s * 2.62, y: .25, z: 2.95 }, .1);
  solid.push(weather(stone.build(), (p, n, c) => { contact(c, p.y, .35, .45); const green = clamp(.1 + 1.2 * fbm(p.x * .9, p.y * 2, p.z * .9), 0, 1); c.lerp(scratch.set(INK.moss), .5 * green * (Math.abs(p.x) < 1.2 && n.y > .5 ? .15 : 1)); }));
  // Its walls: ochre, and the pillars before them pale.
  const lime = new Kit(new Dice(42)), wall = (x0: number, x1: number, y0: number, y1: number, z: number): void => { const w = x1 - x0, h = y1 - y0; lime.add(new THREE.BoxGeometry(w, h, .26, Math.max(1, Math.round(w / .8)), Math.max(1, Math.round(h / .5)), 1), INK.ochre, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z }); };
  const doors: [number, number][] = [[-4.85, -2.95], [-1.25, 1.25], [2.95, 4.85]], HEAD = 2.78;
  wall(-6.15, -4.85, FLOOR, HEAD, WALL); wall(-2.95, -1.25, FLOOR, HEAD, WALL); wall(1.25, 2.95, FLOOR, HEAD, WALL); wall(4.85, 6.15, FLOOR, HEAD, WALL); wall(-6.05, 6.05, HEAD, 3.3, WALL);
  for (const s of [-1, 1]) lime.add(new THREE.BoxGeometry(.26, 2.5, 3.7, 1, 3, 2), INK.ochre, { x: s * 6.02, y: FLOOR + 1.25, z: -1.35 });
  lime.add(new THREE.BoxGeometry(12.2, 2.3, .2), INK.ochre, { y: FLOOR + 1.15, z: back });
  // (and the low wall between the two roofs)
  lime.add(new THREE.BoxGeometry(10.5, .9, 3.4, 8, 1, 1), INK.cream, { y: 4.35, z: -.2 });
  solid.push(weather(lime.build(), limewash(FLOOR, .7)));
  const pale = new Kit(new Dice(43));
  for (const x of [-5.85, -1.98, 1.98, 5.85]) {
    pale.add(new THREE.BoxGeometry(.56, 2.3, .56, 1, 4, 1), INK.cream, { x, y: FLOOR + 1.15, z: 2.05 }); pale.block(.78, .3, .78, .05, INK.stone, { x, y: FLOOR + .15, z: 2.05 }); pale.box(.74, .16, .74, INK.cream, { x, y: 2.86, z: 2.05 });
  }
  solid.push(weather(pale.build(), limewash(FLOOR, .8)));
  // Wood: the beam over the pillars, door leaves folded back, the table within.
  const wood = new Kit(new Dice(44)), brown = mix(INK.shutterBrown, INK.lacquer, .3), dark = mix(INK.timberDark, INK.barkDark, .4);
  wood.box(12.6, .24, .34, dark, { y: 3.04, z: 2.05 }); for (const x of [-5.85, -1.98, 1.98, 5.85]) wood.box(.2, .24, 1.7, dark, { x, y: 3.04, z: 1.15 });
  for (const [a, b] of doors) {
    for (const x of [a, b]) wood.box(.12, HEAD - FLOOR, .34, dark, { x, y: (HEAD + FLOOR) / 2, z: WALL + .02 });
    wood.box(b - a + .2, .14, .36, dark, { x: (a + b) / 2, y: HEAD, z: WALL + .02 }); wood.box(b - a, .1, .34, dark, { x: (a + b) / 2, y: FLOOR + .05, z: WALL + .02 });
    for (const [x, s] of [[a, -1], [b, 1]] as const) {
      // A leaf swung out against the wall: boards below, bars above.
      wood.frame({ x: x + s * .02, y: FLOOR, z: WALL + .2, ry: s > 0 ? -.55 : Math.PI + .55 });
      wood.box(.62, .86, .06, brown, { x: .33, y: .5 }, .1); wood.box(.62, .1, .07, brown, { x: .33, y: 2.0 }, .1);
      for (const q of [.05, .33, .61]) wood.box(.07, 1.1, .06, brown, { x: q, y: 1.45 }, .1);
      wood.frame();
    }
  }
  for (const x of [-1.98, 1.98]) wood.tube(.17, .19, 2.4, 6, dark, { x, y: FLOOR + 1.2, z: -1 });
  wood.box(1.9, .09, .7, dark, { y: 1.3, z: -2.1 }); for (const s of [-1, 1]) wood.box(.14, .62, .56, dark, { x: s * .8, y: .95, z: -2.1 });
  for (const x of [-3.9, 3.9]) { wood.box(1.2, .08, .6, dark, { x, y: 1.2, z: -2.1 }); for (const s of [-1, 1]) wood.box(.1, .55, .5, dark, { x: x + s * .48, y: .9, z: -2.1 }); }
  solid.push(wood.build());
  // What stands on them, seen black before the light: a bowl of incense, two vases with branches, plates of fruit.
  solid.push(put(turned([[.09, 0], [.09, .06], [.24, .2], [.22, .34], [.001, .32]], 7, INK.brass), 0, 1.34, -2.05));
  for (const x of [-.72, .72, -3.9, 3.9]) { const y = Math.abs(x) > 2 ? 1.24 : 1.34; solid.push(put(turned([[.07, 0], [.13, .16], [.05, .3], [.08, .38]], 5, INK.plasterBlue), x, y, -2.1)); for (let i = 0; i < 4; i++) leaf.blade([x, y + .36, -2.1], i * 1.7 + x, .5, .16, 1.1, .1, mix(INK.leaf, INK.leafDry, .4), mix(INK.bone, INK.leafLight, .3), .02); }
  // The far wall is where the light is, brightest over each table and brown between them, and it lies on the floor before it.
  const far = new Faces(), light = (x: number, y: number): THREE.Color => { let k = 0; for (const [at, much] of [[0, 1], [-3.9, .8], [3.9, .8]]) k += much * Math.exp(-(((x - at) / 1.05) ** 2) - ((y - 1.45) / .7) ** 2); return new THREE.Color('#1a0c06').lerp(scratch.set('#a34c18'), smooth(k * 1.6)).lerp(scratch.set('#ffbc5e'), .92 * smooth(k * 1.2 - .26)); };
  const wide = 18, X = (q: number): number => (q / wide - .5) * 11.76, inner = back + .3, Y = [FLOOR, 1.2, 1.7, 2.7];
  for (let i = 0; i < wide; i++) {
    const [xa, xb] = [X(i), X(i + 1)]; for (let j = 0; j < 3; j++) far.quad([xa, Y[j], inner], [xb, Y[j], inner], [xb, Y[j + 1], inner], [xa, Y[j + 1], inner], light(xa, Y[j]), light(xb, Y[j]), light(xb, Y[j + 1]), light(xa, Y[j + 1]));
    const near = new THREE.Color('#0d0704'), lit = (x: number): THREE.Color => light(x, 1.3).multiplyScalar(.42); far.quad([xa, FLOOR + .02, .3], [xb, FLOOR + .02, .3], [xb, FLOOR + .02, inner], [xa, FLOOR + .02, inner], near, near, lit(xb), lit(xa));
  }
  glowing.push(far.build());
  // On a stand at either side of the middle door an oil lamp burns.
  const lamps: { at: V; colour: string; power: number }[] = [];
  for (const x of [-1.42, 1.42]) {
    const z = 1.42, y = FLOOR + .86, lamp = oilLamp([x, y, z], 1.35, 6); solid.push(lamp.solid, put(turned([[.16, 0], [.07, .1], [.06, .74], [.19, .82], [.19, .86], [.001, .86]], 6, INK.timberDark), x, FLOOR, z)); glowing.push(lamp.glow);
    lamps.push({ at: [x, y + .5, z + .1], colour: LAMP, power: 1.6 });
  }
  // The roofs: a broad low one round the porch, and the great one over the hall.
  solid.push(...tiled({ half: [7, 3.3], top: [5.2, 1.65], low: 2.96, rise: 1.12, lift: .28, pitch: .325, high: .105, segs: 2, ink: TILE }).map(g => g.translate(0, 0, -.2)));
  solid.push(...tiled({ half: [6.15, 2.6], top: [3.7, .02], low: 4.38, rise: 1.45, lift: .32, pitch: .325, high: .105, segs: 2, ink: TILE }).map(g => g.translate(0, 0, -.2)));
  solid.push(...ridge(3.75, 5.77, -.2, .18, .85));
  potted(-2.62, .5, 3.1, 5, 1, solid, leaf); potted(2.62, .5, 3.1, 9, 1.08, solid, leaf);
  // A broom, where whoever swept the steps has left it.
  solid.push(pole([5.35, FLOOR + .3, 2.5], [5.42, FLOOR + 1.75, 2.2], .022, INK.bambooDry, 4)); for (let i = 0; i < 5; i++) leaf.blade([5.35, FLOOR + .42, 2.48], 1.57 + (i - 2) * .5, .42, .12, -.9, 0, mix(INK.strawDark, INK.straw, dice.next()), mix(INK.straw, INK.strawDark, .5), 0);
  return { geometry: join(solid), leaf: leaf.build(true), glow: join(glowing), lamps };
}

// ------------------------------------------------------------------------------------------------- its gate
/** The wall over an opening: a low arch below, level above. */
function arch(faces: Faces, x0: number, x1: number, spring: number, crown: number, top: number, z: number, ink: THREE.Color, n = 8): void {
  const at = (i: number): [number, number] => { const a = Math.PI * i / n, u = -Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** .8; return [lerp(x0, x1, (u + 1) / 2), spring + (crown - spring) * Math.sin(a) ** .8]; }, shade = ink.clone().multiplyScalar(.6);
  for (let i = 0; i < n; i++) {
    const [xa, ya] = at(i), [xb, yb] = at(i + 1), mid = (crown + top) / 2;
    for (const s of [1, -1]) for (const [a0, b0, a1, b1] of [[ya, yb, mid, mid], [mid, mid, top, top]]) { const q: V[] = [[xa, a0, s * z], [xb, b0, s * z], [xb, b1, s * z], [xa, a1, s * z]]; if (s < 0) q.reverse(); faces.quad(q[0], q[1], q[2], q[3], ink); }
    faces.quad([xa, ya, -z], [xb, yb, -z], [xb, yb, z], [xa, ya, z], shade);
  }
}
function gate(): GroveModel {
  const solid: THREE.BufferGeometry[] = [], leaf = new Faces(), lime = new Kit(new Dice(61)), ochre = mix(INK.ochre, INK.plasterGreen, .3);
  const pier = (x: number, high: number, w = .72): void => { lime.add(new THREE.BoxGeometry(w, high + .3, .92, 1, Math.round(high / .55), 1), ochre, { x, y: high / 2 - .15 }); lime.block(w + .2, .42, 1.14, .06, INK.stone, { x, y: .2 }); lime.block(w + .14, .14, 1.06, .04, INK.cream, { x, y: high - .04 }); };
  for (const s of [-1, 1]) { pier(s * 1.66, 4.3); pier(s * 3.86, 3.15); }
  const over = new Faces(); arch(over, -1.3, 1.3, 2.72, 3.2, 4.62, .36, ochre, 8); for (const s of [-1, 1]) arch(over, s > 0 ? 2.02 : -3.5, s > 0 ? 3.5 : -2.02, 2.2, 2.6, 3.35, .33, ochre, 6);
  solid.push(over.build());
  // The panel over the way in is left as plain plaster, in a frame.
  for (const z of [1, -1]) { lime.box(2.0, .62, .05, INK.cream, { y: 3.95, z: z * .37 }); for (const s of [-1, 1]) { lime.box(2.24, .09, .1, INK.stone, { y: 3.95 + s * .35, z: z * .385 }); lime.box(.09, .7, .1, INK.stone, { x: s * 1.08, y: 3.95, z: z * .385 }); } }
  lime.box(4.3, .16, 1.1, INK.cream, { y: 4.55 }); for (const s of [-1, 1]) lime.box(2.3, .14, 1.0, INK.cream, { x: s * 3.2, y: 3.28 });
  solid.push(weather(lime.build(), limewash(0, .9)));
  weather(solid[0], limewash(0, .9));
  // Roofs: one over the middle, higher, and one on either hand that leans against it.
  solid.push(...tiled({ half: [2.75, 1.05], top: [1.75, .02], low: 4.66, rise: .92, lift: .26, pitch: .27, high: .085, segs: 2, ink: TILE }, false), ...ridge(1.75, 5.52, 0, .14, .78));
  for (const s of [-1, 1]) {
    const wing: Slope = { left: [-1.0, -1.0], right: [1.55, .75], run: .98, low: 3.36, rise: .74, lift: .24 }, end: Slope = { left: [-.98, 0], right: [.98, 0], run: .8, low: 3.36, rise: .74, lift: .24 };
    const skin = (long: number, seed: number): Skin => ({ ribs: Math.round(long / .27), high: .085, segs: 2, profile: TILES, ends: mix(LIME, INK.tileDark, .42), board: mix(INK.timberDark, INK.barkDark, .4), paint: (x, t, h, rib, c) => { c.set(TILE).lerp(scratch.set(INK.thatchDark), .3 + .3 * noise3(rib * 1.7 + seed, t * 3.1)).lerp(scratch.set(INK.moss), .55 * smooth(clamp(.4 - .4 * t + fbm(x + seed * 3, t * 2.4), 0, 1))).multiplyScalar((h ? 1.12 : .5) * (.94 + .16 * noise3(rib * 3.3, t * 5 + seed))); } });
    const mirror = (g: THREE.BufferGeometry): THREE.BufferGeometry => s > 0 ? g : put(g, 0, 0, 0, Math.PI), x = 3.05;
    const wingBack: Slope = { ...wing, left: [-1.55, -.75], right: [1.0, 1.0] };
    solid.push(mirror(cover(wing, skin(2.55, 5 + s)).translate(x, 0, 0)), mirror(put(cover(wingBack, skin(2.55, 8 + s)), x, 0, 0, Math.PI)), mirror(put(cover(end, skin(1.96, 11 + s)), x + .75, 0, 0, Math.PI / 2)));
    const under = new Faces(), dark = mix(INK.timberDark, INK.barkDark, .5); under.quad([x - 1, 3.24, -.96], [x + 1.55, 3.24, -.96], [x + 1.55, 3.24, .96], [x - 1, 3.24, .96], dark); solid.push(mirror(under.build()));
    for (const z of [-1, 1]) solid.push(mirror(band([1, .5, .08, -.04].map((t): V => { const p = onSlope(wing, lerp(1.55, .75, Math.max(0, t)), Math.max(0, t)), past = t < 0 ? .09 : 0; return [x + p[0] + past, p[1] + .02 + (t < 0 ? .05 : 0), z * (p[2] + past)]; }), .2, .15, mix(LIME, INK.stoneDark, .35))));
    solid.push(...[band([[x - 1.02, 4.06, 0], [x - .2, 4.06, 0], [x + .5, 4.09, 0], [x + .84, 4.18, 0]], .26, .24, mix(LIME, INK.stoneDark, .2)), put(turned([[.1, 0], [.06, .08], [.13, .18], [.11, .3], [.001, .48]], 6, LIME), x + .74, 4.38, 0)].map(mirror));
  }
  // Two leaves of boards and bars, standing open behind.
  const wood = new Kit(new Dice(62)), brown = mix(INK.shutterGreen, INK.timberDark, .45);
  for (const s of [-1, 1]) { wood.frame({ x: s * 1.26, y: .1, z: -.4, ry: Math.PI / 2 + s * .5 }); wood.box(1.24, .8, .07, brown, { x: .62, y: .5 }, .1); for (const y of [1.0, 1.75, 2.5]) wood.box(1.24, .1, .09, brown, { x: .62, y }, .1); for (let i = 0; i < 6; i++) wood.box(.07, 1.65, .06, brown, { x: .06 + i * .225, y: 1.75 }, .1); }
  solid.push(wood.build());
  potted(-2.78, .02, .85, 21, .95, solid, leaf); potted(2.78, .02, .8, 27, .9, solid, leaf);
  return { geometry: join(solid), leaf: leaf.build(true) };
}

// ------------------------------------------------------------------------------------------ what stands before it
function incenseBowl(): GroveModel {
  const stone = new Kit(new Dice(71));
  stone.block(1.16, .16, 1.0, .04, INK.stone, { y: .06 }); stone.block(.84, .28, .7, .05, INK.stoneDark, { y: .27 }); stone.block(1.08, .12, .92, .04, INK.stone, { y: .46 });
  const ped = weather(stone.build(), (p, _n, c) => { contact(c, p.y, .3, .45); c.lerp(scratch.set(INK.moss), .4 * clamp(.2 + 1.3 * fbm(p.x * 2, p.y * 3, p.z * 2), 0, 1)); });
  // Bronze, dark, rubbed bright where it is touched; pale ash in it.
  const bronze = mix(INK.brass, INK.barkDark, .82), rub = new THREE.Color(INK.brass), x = -.1, bowl = put(turned([[.1, .1], [.26, .12], [.36, .24], [.37, .36], [.3, .43], [.3, .46], [.38, .5], [.37, .54], [.31, .54], [.29, .47], [.001, .5]], 16, INK.brass, (p, c) => { const r = Math.hypot(p.x, p.z); c.copy(bronze); if (p.y > .48 && r > .3) c.copy(rub); if (p.y > .3 && p.y < .4) c.lerp(rub, .3); if (p.y > .44 && r < .3) c.set(INK.ash).multiplyScalar(1.15); }), x, .48, 0, 0, 1.22);
  const kit = new Kit(new Dice(72)); for (let i = 0; i < 3; i++) { const a = i * 2.094 + .52; kit.tube(.07, .045, .22, 5, bronze, { x: x + Math.cos(a) * .27, y: .6, z: Math.sin(a) * .27 }); }
  for (const s of [-1, 1]) kit.ring(.12, .03, bronze, { x: x + s * .49, y: 1.16, z: 0, rz: s > 0 ? -.675 * Math.PI : .325 * Math.PI }, [4, 8], Math.PI * 1.35);
  const sticks = incense([x, 1.1, .02], .46, .013), lamp = oilLamp([.44, .52, .34], .72);
  return { geometry: join([ped, bowl, kit.build(), sticks.solid, lamp.solid]), glow: join([sticks.glow, lamp.glow]), lamps: [{ at: [.46, .85, .6], colour: LAMP, power: .8 }] };
}
function heavenAltar(): GroveModel {
  const wood = new Kit(new Dice(75)), timber = mix(INK.timber, INK.stoneDark, .3);
  wood.add(new THREE.BoxGeometry(.13, 1.6, .13, 1, 3, 1), timber, { y: .5, ry: .06 }, 0, (p, c) => { contact(c, p.y + .5, .5, .5); });
  wood.box(.58, .05, .52, timber, { y: 1.31 }); wood.box(.62, .07, .04, INK.timberPale, { y: 1.35, z: .26 }); for (const s of [-1, 1]) { wood.box(.04, .07, .52, INK.timberPale, { x: s * .29, y: 1.35 }); wood.box(.05, .34, .05, timber, { x: s * .15, y: 1.16, rz: s * .75 }); }
  for (const x of [-.25, .25]) for (const z of [-.21, .21]) wood.box(.034, .56, .034, timber, { x, y: 1.6, z });
  // The tin over it, a little rust, sloping back to shed the rain.
  const tin = new Faces(), pale = mix(INK.iron, INK.ironPale, .5), rusty = mix(INK.iron, INK.rust, .5); const n = 8, y = (i: number, z: number): number => 1.94 - z * .26 + (i % 2 ? .035 : 0);
  for (let i = 0; i < n; i++) { const [a, b] = [i, i + 1].map(q => (q / n - .5) * .82), q = [[a, y(i, .38), .38], [b, y(i + 1, .38), .38], [b, y(i + 1, -.36), -.36], [a, y(i, -.36), -.36]] as V[], low = q.map((p): V => [p[0], p[1] - .02, p[2]]); tin.quad(q[0], q[1], q[2], q[3], pale, pale, rusty, rusty).quad(low[3], low[2], low[1], low[0], rusty).quad(low[0], low[1], q[1], q[0], pale); }
  const bowl = put(turned([[.05, 0], [.1, .1], [.09, .13], [.001, .12]], 7, INK.cream), -.06, 1.335, .02), cup = new Kit(new Dice(76)); for (const x of [.06, .15]) cup.tube(.028, .02, .05, 5, INK.bone, { x, y: 1.36, z: .17 });
  const sticks = incense([-.06, 1.46, .02], .27, .01), lamp = oilLamp([.16, 1.335, -.02], .5, 6), flower = new Faces(), jar = put(turned([[.04, 0], [.055, .08], [.03, .15]], 5, INK.plasterBlue), -.2, 1.335, -.1);
  for (let i = 0; i < 4; i++) flower.blade([-.2, 1.48, -.1], i * 1.6 + .4, .2, .09, 1, .04, mix(INK.leaf, INK.leafDark, .3), mix(INK.straw, INK.bone, .4), .015);
  return { geometry: join([wood.build(), tin.build(), bowl, cup.build(), jar, sticks.solid, lamp.solid]), leaf: flower.build(true), glow: join([sticks.glow, lamp.glow]), lamps: [{ at: [.16, 1.55, .22], colour: LAMP, power: .8 }] };
}
/** A round leaf held up on its stalk, waved at the rim, its ribs running out from the middle. */
function lotusLeaf(leaf: Faces, solid: THREE.BufferGeometry[], foot: V, at: V, r: number, tilt: readonly [number, number], seed: number): void {
  solid.push(sweep([0, .5, 1].map(t => ({ at: new THREE.Vector3(lerp(foot[0], at[0], t) + .06 * Math.sin(t * 3.1), lerp(foot[1], at[1], t), lerp(foot[2], at[2], t)), radius: .024 - .005 * t })), 4, INK.leafLight));
  const n = 16, green = mix(INK.leafBlue, INK.leaf, .5), light = mix(INK.leaf, INK.leafLight, .45), point = (i: number, k: number): V => { const a = i / n * Math.PI * 2, fold = i % 2 ? -.05 : .03, q = r * k * (1 + (k > .9 ? .05 * noise3(i * 1.3, seed) : 0)), x = Math.cos(a) * q, z = Math.sin(a) * q; return [at[0] + x, at[1] + .2 * r * k * k + fold * k * r * 1.6 + x * tilt[0] + z * tilt[1] + (k > .9 ? .1 * r * Math.sin(a * 3 + seed) : 0), at[2] + z]; };
  const mid = point(0, 0);
  for (let i = 0; i < n; i++) { const [a, b, c, d] = [point(i, .55), point(i + 1, .55), point(i + 1, 1), point(i, 1)], k = i % 2 ? green : light, e = i % 2 ? light : green; leaf.tri(mid, b, a, light, e, k, .02, .03, .03).quad(a, b, c, d, k, e, e, k).stirred(.03, .03, .06, .06); }
}
function lotusJar(): GroveModel {
  const solid: THREE.BufferGeometry[] = [], leaf = new Faces(), glaze = mix(INK.clayDark, '#5a3a26', .5);
  solid.push(turned([[.3, -.02], [.33, 0], [.44, .3], [.5, .6], [.48, .78], [.5, .82], [.56, .84], [.56, .9], [.48, .9], [.47, .82], [.001, .82]], 16, INK.clayDark, (p, c) => { const r = Math.hypot(p.x, p.z); c.copy(glaze).multiplyScalar(1 + .25 * noise3(p.x * 4, p.y * 2, p.z * 4)); if (p.y > .55 && p.y < .8 && r > .47) c.set(INK.dust); if (p.y > .83 && r > .47) c.set(INK.dust).multiplyScalar(1.1); if (r < .47 && p.y > .8) c.set(INK.glass); contact(c, p.y, .3, .45); }));
  lotusLeaf(leaf, solid, [-.12, .8, 0], [-.36, 1.52, .04], .56, [-.14, -.34], 1); lotusLeaf(leaf, solid, [.12, .8, -.06], [.4, 1.26, .08], .46, [-.22, -.36], 4); lotusLeaf(leaf, solid, [0, .8, .1], [-.02, .96, .34], .25, [0, -.35], 6);
  // The bud stands higher than all of them.
  solid.push(sweep([0, .5, 1].map(t => ({ at: new THREE.Vector3(.05 + .1 * t, .8 + 1.0 * t, -.12 - .04 * t), radius: .024 })), 4, INK.leafLight), put(turned([[.02, 0], [.09, .05], [.115, .14], [.07, .27], [.001, .37]], 7, INK.bone, (p, c) => { c.set(INK.flower).lerp(scratch.set(INK.bone), .75 - .55 * smooth(p.y / .36)); }), .15, 1.78, -.16));
  return { geometry: join(solid), leaf: leaf.build(true) };
}

// ------------------------------------------------------------------------------------------------- the houses
/** Leaf thatch on one side of a roof, layer over layer, each a hand thick and ragged at its lower edge. */
function thatched(s: Slope, layers: number, cols: number, seed: number, high = .13): THREE.BufferGeometry {
  const faces = new Faces(), dice = new Dice(seed * 977 + 5), old = new THREE.Color('#6e6248'), dry = mix(INK.thatch, INK.strawDark, .3), X = (i: number): number => lerp(s.left[0], s.right[0], i / cols);
  for (let k = 0; k < layers; k++) {
    const drop = Array.from({ length: cols + 1 }, (_, i) => ((i % 2 ? .13 : -.13) + dice.range(-.13, .13) + .16 * noise3(i * .37, k * 3.1, seed)) / layers), tone = dice.range(.84, 1.06);
    for (let i = 0; i < cols; i++) {
      const [xa, xb] = [X(i), X(i + 1)], [ra, rb] = [reach(s, xa), reach(s, xb)], ta = Math.min(ra, Math.max(k ? 0 : -.02, k / layers + drop[i])), tb = Math.min(rb, Math.max(k ? 0 : -.02, k / layers + drop[i + 1])), ua = Math.min(ra, (k + 1.3) / layers), ub = Math.min(rb, (k + 1.3) / layers);
      const wet = clamp(.3 + 1.2 * fbm(xa * .6 + seed, k * .7), 0, 1), body = old.clone().lerp(scratch.copy(dry), .1 + .6 * dice.next()).lerp(scratch.set(INK.moss), .4 * wet).multiplyScalar(tone * dice.range(.7, 1.12)), tip = body.clone().lerp(scratch.set(INK.straw), .34), shade = body.clone().multiplyScalar(.16), edge = body.clone().multiplyScalar(.5);
      const a = onSlope(s, xa, ta, high), b = onSlope(s, xb, tb, high), a2 = onSlope(s, xa, ta - .005, -.02), b2 = onSlope(s, xb, tb - .005, -.02);
      faces.quad(a, b, onSlope(s, xb, ub, .02), onSlope(s, xa, ua, .02), tip, tip, body, body).quad(a2, b2, b, a, shade, shade, edge, edge);
    }
  }
  return faces.build();
}
/** What hangs down from the edge of it: strips of leaf. */
function fringe(leaf: Faces, s: Slope, every: number, long: number, place: (p: V) => V, seed: number): void {
  const dice = new Dice(seed); for (let x = s.left[0] + .05; x < s.right[0]; x += every * dice.range(.7, 1.3)) {
    const w = dice.range(.05, .1), l = long * dice.range(.45, 1.1), top = onSlope(s, x, 0, .02), ink = mix('#6e6248', INK.straw, dice.range(.05, .5)), a = place([x - w, top[1], top[2] - .03]), b = place([x + w, top[1], top[2] - .03]), c = place([x + dice.range(-.06, .06), top[1] - l, top[2] + .02]);
    leaf.tri(a, c, b, ink, ink.clone().multiplyScalar(1.1), ink, 0, .035, 0);
  }
}
/** A wall of split and woven palm: squares of it lie this way and that, so that a lamp picks out every other one. It faces +Z. */
function woven(w: number, h: number, seed: number, cell = .42): THREE.BufferGeometry {
  const faces = new Faces(), ink = INK.thatch, nx = Math.max(1, Math.round(w / cell)), ny = Math.max(1, Math.round(h / cell)), dip = (i: number, j: number): number => (i + j) % 2 ? .035 : 0;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const [xa, xb] = [i, i + 1].map(q => (q / nx - .5) * w), [ya, yb] = [j, j + 1].map(q => q / ny * h), c = mix(ink, (i + j) % 2 ? INK.thatchDark : INK.strawDark, .28 + .25 * noise3(i * 1.7 + seed, j * 2.1), .9 + .12 * noise3(i * .8, j * .9, seed)), low = c.clone().multiplyScalar(j ? 1 : .55);
    faces.quad([xa, ya, dip(i, j)], [xb, ya, dip(i + 1, j)], [xb, yb, dip(i + 1, j + 1)], [xa, yb, dip(i, j + 1)], low, low, c, c);
  }
  return faces.build();
}
/** A shutter of slats, shut, and what comes through between them from the lamp behind. It faces +Z, its middle at the place given. */
function litShutter(wood: Kit, glowing: THREE.BufferGeometry[], x: number, y: number, z: number, w: number, h: number, slats: number, ink: THREE.Color): void {
  const light = new Faces(), warm = new THREE.Color('#ffb04e'), dim = new THREE.Color('#6b2f0e');
  for (let i = 0; i < 4; i++) { const [a, b] = [i, i + 1].map(q => (q / 4 - .5) * w), at = (u: number, v: number): THREE.Color => dim.clone().lerp(warm, Math.exp(-((u / w * 2.6) ** 2) - (((v + .12) / h * 2.2) ** 2))); for (const [c, d] of [[-h / 2, -h * .08], [-h * .08, h / 2]]) light.quad([x + a, y + c, z], [x + b, y + c, z], [x + b, y + d, z], [x + a, y + d, z], at(a, c), at(b, c), at(b, d), at(a, d)); }
  glowing.push(light.build());
  for (const s of [-1, 1]) { wood.box(.09, h + .16, .1, ink, { x: x + s * (w / 2 + .03), y, z: z + .03 }); wood.box(w + .2, .09, .1, ink, { x, y: y + s * (h / 2 + .03), z: z + .03 }); }
  wood.box(.07, h, .08, ink, { x, y, z: z + .04 });
  for (let i = 0; i < slats; i++) wood.box(w, h / slats * .62, .03, ink, { x, y: y - h / 2 + h * (i + .5) / slats, z: z + .035, rx: .5 }, .08);
}
/** A water jar of brown glaze with its lid on, always two or three together. */
function waterJar(x: number, z: number, y: number, high: number, lid: boolean): THREE.BufferGeometry {
  return put(turned([[.24, 0], [.36, .28], [.45, .58], [.4, .8], [.26, .92], [.29, .98], [.27, 1], ...(lid ? [[.33, 1.0], [.33, 1.05], [.05, 1.08], [.05, 1.14], [.001, 1.14]] : [[.2, .98], [.001, .9]]) as [number, number][]], 10, '#5a3a26', (p, c) => { c.multiplyScalar(1.15 + .3 * noise3(p.x * 3, p.y * 2, p.z * 3)); if (p.y > .74 && p.y < .9) c.lerp(scratch.set(INK.dust), .5); if (lid && p.y > .99) c.set(INK.timberPale); if (!lid && p.y > .85 && Math.hypot(p.x, p.z) < .23) c.set(INK.glass); contact(c, p.y, .3, .4); }), x, y, z, x * 3, high);
}
/** The hat everyone wears in the fields: hung on a nail, or laid on a basket. */
function hat(size = 1): THREE.BufferGeometry { return put(turned([[.21, 0], [.1, .115], [.001, .22]], 10, '#c9b98a', (p, c) => { c.multiplyScalar(.86 + 1.1 * p.y); }), 0, 0, 0, 0, size); }

function farm(): GroveModel {
  const solid: THREE.BufferGeometry[] = [], glowing: THREE.BufferGeometry[] = [], leaf = new Faces(), wood = new Kit(new Dice(81)), FLOOR = .36, [wx, wz] = [3.95, 2.25];
  // Trodden earth it stands on, higher than any flood of the year.
  const earth = new Kit(new Dice(82)); earth.add(new THREE.BoxGeometry(9, .66, 6, 9, 1, 5), INK.laterite, { y: .03 }, 0);
  solid.push(weather(earth.build(), (p, n, c) => { const e = p.y > .2; c.set(INK.mud).lerp(scratch.set(INK.dust), e ? .35 + .3 * fbm(p.x * .7, p.z * .7) : 0); if (!e) c.multiplyScalar(.6); if (n.y < .5) c.lerp(scratch.set(INK.moss), .3 * clamp(.4 + fbm(p.x, p.y * 2, p.z), 0, 1)); }));
  const slump = solid[0].getAttribute('position'); for (let i = 0; i < slump.count; i++) { const [x, y, z] = [slump.getX(i), slump.getY(i), slump.getZ(i)], low = y < 0 ? .22 : 0; slump.setXYZ(i, x + Math.sign(x) * low + .1 * noise3(x * .9, z * .9, 1), y + (y > 0 ? .03 * noise3(x * .8, z * .8, 5) : -.02), z + Math.sign(z) * low + .1 * noise3(x * .9, z * .9, 7)); }
  solid[0].computeVertexNormals();
  // Walls of leaf between round posts, three bays; the door in the middle is shut.
  const bays = [[-wx, -1.32], [1.32, wx]] as const; for (const [a, b] of bays) solid.push(put(woven(b - a, 1.75, a + 9), (a + b) / 2, FLOOR, wz));
  for (const s of [-1, 1]) solid.push(put(woven(wz * 2, 1.75, s + 4, .58), s * wx, FLOOR, 0, s * Math.PI / 2)); solid.push(put(woven(wx * 2, 1.75, 3, .9), 0, FLOOR, -wz, Math.PI));
  const dark = mix(INK.timberDark, INK.timber, .3), cane = mix(INK.bambooDry, INK.strawDark, .4);
  for (const x of [-wx, -1.32, 1.32, wx]) { wood.tube(.085, .1, 2.1, 6, dark, { x, y: FLOOR + 1.0, z: wz + .04 }); solid.push(pole([x * 1.08, FLOOR - .05, wz + .72], [x * 1.08, 1.98, wz + .72], .075, INK.timber, 5)); }
  for (const [a, b] of bays) for (const y of [.62, 1.3]) wood.box(b - a, .055, .06, cane, { x: (a + b) / 2, y: FLOOR + y, z: wz + .06 });
  wood.box(2.64, 1.72, .08, INK.timber, { y: FLOOR + .86, z: wz - .06 }); for (let i = 0; i < 7; i++) wood.box(.34, 1.62, .07, INK.timber, { x: -1.11 + i * .37, y: FLOOR + .85, z: wz }, .2); for (const y of [.35, 1.35]) wood.box(2.5, .1, .06, dark, { y: FLOOR + y, z: wz + .06 });
  litShutter(wood, glowing, -2.6, FLOOR + .72, wz + .06, .98, .62, 5, dark);
  // (and a little of it under the door)
  const seam = new Faces(), warm = new THREE.Color('#e08a34'), faint = new THREE.Color('#4a1f0a'); seam.quad([-1.1, FLOOR + .015, wz + .07], [1.15, FLOOR + .015, wz + .07], [1.15, FLOOR + .06, wz + .07], [-1.1, FLOOR + .06, wz + .07], faint, warm, warm, faint); glowing.push(seam.build());
  // The roof is most of the house: down on all four sides to where one has to stoop.
  const hx = 4.9, hz = 3.25, front: Slope = { left: [-hx, -2.5], right: [hx, 2.5], run: hz, low: 1.92, rise: 2.4, lift: -.08 }, side: Slope = { left: [-hz, 0], right: [hz, 0], run: hx - 2.5, low: 1.92, rise: 2.4, lift: -.08 };
  solid.push(thatched(front, 7, 34, 1), put(thatched(front, 5, 9, 2), 0, 0, 0, Math.PI), put(thatched(side, 7, 13, 3), 2.5, 0, 0, Math.PI / 2), put(thatched(side, 7, 13, 4), -2.5, 0, 0, -Math.PI / 2));
  const under = new Faces(), gloom = mix(INK.thatchDark, INK.barkDark, .6); under.quad([-hx + .1, 1.86, -hz + .1], [hx - .1, 1.86, -hz + .1], [hx - .4, 2.2, 0], [-hx + .4, 2.2, 0], gloom).quad([-hx + .4, 2.2, 0], [hx - .4, 2.2, 0], [hx - .1, 1.86, hz - .1], [-hx + .1, 1.86, hz - .1], gloom); solid.push(under.build());
  fringe(leaf, front, .15, .34, p => p, 5); for (const s of [-1, 1]) fringe(leaf, side, .17, .34, p => [s * (p[2] + 2.5), p[1], -s * p[0]], 6 + s);
  for (const q of [-1, 1]) solid.push(sweep([0, .5, .97].map(t => { const p = onSlope(front, lerp(hx, 2.5, t), t, .09); return { at: new THREE.Vector3(q * p[0], p[1], p[2]), radius: .1 }; }), 5, INK.thatchDark, () => 1, (_p, _t, w, c) => { c.lerp(scratch.set(INK.strawDark), .5 + .4 * Math.sin(w * 2)); }));
  // Its ridge is a roll of leaf, pinned down with crossed bamboo.
  solid.push(sweep([-2.8, -1.5, 0, 1.5, 2.8].map((x, i) => ({ at: new THREE.Vector3(x, 4.32 + .06 * noise3(x, 2) - (i % 4 ? 0 : .05), 0), radius: i % 4 ? .21 : .17 })), 7, INK.thatchDark, () => 1, (p, _t, w, c) => { c.lerp(scratch.set(INK.straw), .35 + .3 * Math.sin(w * 3) + .2 * noise3(p.x * 2, w)); }));
  for (const x of [-2.3, -.8, .8, 2.3]) for (const s of [-1, 1]) solid.push(pole([x - .1 * s, 4.78, -.22 * s], [x + .12 * s, 3.92, .66 * s], .034, cane, 4));
  for (const t of [.3, .66]) { const at = onSlope(front, 0, t, .17), l = lerp(hx, 2.5, t) - .15; solid.push(pole([-l, at[1], at[2]], [l, at[1] + .02, at[2]], .034, cane, 4)); }
  // Under the eaves: jars for the rain, a bench, a hat on its nail.
  solid.push(waterJar(2.35, 2.72, FLOOR - .02, 1, true), waterJar(3.25, 2.62, FLOOR - .02, .84, false), put(hat(1.25), 1.75, FLOOR + 1.12, wz + .1, 0, 1, Math.PI / 2 - .2));
  for (const x of [-3.3, -1.9]) for (const z of [2.6, 3.0]) wood.box(.07, .42, .07, dark, { x, y: FLOOR + .2, z }); for (const z of [2.6, 2.8, 3.0]) wood.box(1.7, .05, .17, INK.timberPale, { x: -2.6, y: FLOOR + .42, z }, .12);
  solid.push(wood.build());
  return { geometry: join(solid), leaf: leaf.build(true), glow: join(glowing), lamps: [{ at: [-2.6, FLOOR + .9, wz + .75], colour: LAMP, power: .8 }] };
}

function stiltHouse(): GroveModel {
  const solid: THREE.BufferGeometry[] = [], glowing: THREE.BufferGeometry[] = [], leaf = new Faces(), wood = new Kit(new Dice(91)), DECK = 1.2, grey = mix(INK.timber, INK.stoneDark, .45), dark = mix(INK.timberDark, INK.barkDark, .25), [wx, z0, z1] = [2.2, -1.7, 1.0];
  // Posts straight out of the water, black where it reaches them.
  const wet = (p: THREE.Vector3, _t: number, _w: number, c: THREE.Color): void => { if (p.y < .5) c.lerp(scratch.set(INK.mudDark), .75); };
  const post = (x: number, z: number, top: number, r = .085, lean = 0): void => { solid.push(sweep([{ at: new THREE.Vector3(x + lean, -.9, z), radius: r * 1.1 }, { at: new THREE.Vector3(x + lean * .3, .45, z), radius: r }, { at: new THREE.Vector3(x, top, z), radius: r }], 5, INK.timber, () => 1, wet)); };
  for (const x of [-2.2, 0, 2.2]) { post(x, 1.9, x ? 2.86 : DECK, .085, x * .05); post(x, .0, DECK, .09, -x * .04); post(x, -1.7, DECK, .09, x * .05); }
  for (const s of [-1, 1]) solid.push(pole([s * 2.2, .1, 1.9], [s * .1, 1.05, 1.92], .05, INK.timberDark, 4));
  for (const z of [1.9, .1, -1.6]) wood.box(4.8, .14, .14, dark, { y: DECK - .13, z });
  // Floor: planks of every length, a porch along the front.
  for (let i = 0; i < 12; i++) wood.box(.38, .07, 3.95 + .16 * noise3(i * 2.7, 1), grey, { x: -2.2 + i * .4, y: DECK, z: .12 + .06 * noise3(i * 1.9, 4) }, .2);
  // Walls: upright boards below the porch roof, one leaf patch; the shutter glows.
  for (let i = 0; i < 11; i++) { const x = -wx + .2 + i * .4; if (Math.abs(x - 1.0) < .3 || Math.abs(x + 1.0) < .5) continue; wood.box(.385, 1.75 + .05 * noise3(i, 2), .06, i % 5 === 3 ? INK.timberPale : grey, { x, y: DECK + .9, z: z1, rz: .012 * noise3(i * 3.1, 8) }, .16); }
  wood.box(.8, 1.62, .07, mix(INK.shutterBlue, INK.stoneDark, .45), { x: 1.0, y: DECK + .84, z: z1 }); wood.box(.09, 1.7, .1, dark, { x: .57, y: DECK + .86, z: z1 + .02 }); wood.box(.09, 1.7, .1, dark, { x: 1.43, y: DECK + .86, z: z1 + .02 }); wood.box(1.0, .09, .1, dark, { x: 1.0, y: DECK + 1.7, z: z1 + .02 });
  litShutter(wood, glowing, -1.0, DECK + 1.12, z1 - .01, .82, .74, 6, dark); wood.box(1.1, .66, .06, grey, { x: -1.0, y: DECK + .34, z: z1 }, .1); wood.box(1.1, .3, .06, grey, { x: -1.0, y: DECK + 1.68, z: z1 }, .1);
  for (const s of [-1, 1]) solid.push(put(woven(z1 - z0, 1.8, s + 6), s * wx, DECK, (z0 + z1) / 2, s * Math.PI / 2)); solid.push(put(woven(wx * 2, 1.8, 8, .9), 0, DECK, z0, Math.PI));
  // Its roof: iron, red with rust at the laps, mended with leaf; the front runs out low over the porch.
  const iron = (s: Slope, ribs: number, seed: number): THREE.BufferGeometry => cover(s, { ribs, high: .075, segs: 3, profile: WAVES, board: mix(INK.iron, INK.rust, .4, .7), paint: (x, t, h, rib, c) => { const sheet = Math.floor((x + 9) / .95), rusty = clamp(.32 + .28 * noise3(sheet * 3.7, seed) + .8 * fbm(x * .9 + seed, t * 2.6) + (t < .02 ? .3 : 0), 0, 1); c.set(INK.ironPale).lerp(scratch.set(INK.iron), h ? .1 : .75).lerp(scratch.set(INK.rust), .8 * smooth(rusty)).multiplyScalar((h ? 1.12 : .72) * (.94 + .1 * noise3(rib, sheet))); } });
  const front: Slope = { left: [-2.75, -2.75], right: [2.75, 2.75], run: 2.75, low: 2.78, rise: 1.35, lift: 0 }, rear: Slope = { ...front, run: 1.75, low: 3.0, rise: 1.13 }, crest = -.35;
  solid.push(put(iron(front, 22, 1), 0, 0, crest), put(iron(rear, 22, 5), 0, 0, crest, Math.PI));
  const lap = new Faces(), gloom = mix(INK.iron, INK.barkDark, .78); lap.quad([-2.75, 2.66, 2.38], [-2.75, 4.05, crest], [2.75, 4.05, crest], [2.75, 2.66, 2.38], gloom).quad([-2.75, 4.05, crest], [-2.75, 2.88, -2.08], [2.75, 2.88, -2.08], [2.75, 4.05, crest], gloom);
  for (const s of [-1, 1]) { const q: V[] = [[s * wx, 3.0, z0], [s * wx, 3.0, z1], [s * wx, 4.05, crest]]; if (s > 0) q.reverse(); lap.tri(q[0], q[1], q[2], mix(INK.thatch, INK.thatchDark, .5)); } solid.push(lap.build());
  wood.box(5.5, .07, .34, mix(INK.iron, INK.rust, .4), { y: 4.17, z: crest });
  // (two mends, held down with a pole and a stone)
  const patch = (x: number, w: number, t0: number, t1: number, seed: number): void => { const y0 = onSlope(front, 0, t0), y1 = onSlope(front, 0, t1), g = thatched({ left: [-w / 2, -w / 2], right: [w / 2, w / 2], run: y0[2] - y1[2], low: y0[1] + .1, rise: y1[1] - y0[1], lift: 0 }, 3, Math.round(w / .2), seed, .14); solid.push(put(g, x, 0, crest + y1[2])); solid.push(pole([x - w * .6, y0[1] + .42 * (y1[1] - y0[1]) + .22, crest + lerp(y0[2], y1[2], .42)], [x + w * .6, y0[1] + .42 * (y1[1] - y0[1]) + .22, crest + lerp(y0[2], y1[2], .42)], .035, INK.bambooDry, 4)); };
  patch(-1.45, 1.7, .02, .56, 3); patch(1.55, 1.3, .45, .98, 7);
  fringe(leaf, { left: [-2.3, -2.3], right: [-.6, -.6], run: 2.4, low: 2.86, rise: .1, lift: 0 }, .14, .3, p => p, 4);
  // A jetty on thin posts toward him, and a ladder down to a boat.
  for (let i = 0; i < 9; i++) wood.box(1.02 + .1 * noise3(i, 3), .065, .3, grey, { x: 1.15 + .04 * noise3(i * 2, 6), y: DECK - .1, z: 2.32 + i * .335, ry: .03 * noise3(i * 1.4, 2) }, .24);
  for (const x of [.78, 1.52]) { wood.box(.1, .11, 3.1, dark, { x, y: DECK - .19, z: 3.6 }); post(x, 3.6, DECK - .1, .065, (x - 1.15) * .2); post(x, 5.05, DECK + (x > 1 ? .75 : -.1), .065, (x - 1.15) * .2); }
  for (const x of [.93, 1.37]) solid.push(pole([x, -.55, 5.72], [x, DECK + .25, 5.14], .04, INK.bambooDry, 4)); for (let i = 0; i < 4; i++) { const k = .22 + i * .2; solid.push(pole([.86, lerp(-.55, DECK + .25, k), lerp(5.72, 5.14, k) + .02], [1.44, lerp(-.55, DECK + .25, k), lerp(5.72, 5.14, k) + .02], .032, INK.bambooDry, 4)); }
  // A rail along the porch with washing on it, a jar.
  solid.push(bamboo([[-2.3, DECK + .72, 1.98], [0, DECK + .7, 1.98], [.5, DECK + .72, 1.98]], .035, 3, 4)); for (const x of [-1.2, .45]) wood.box(.07, .75, .07, dark, { x, y: DECK + .36, z: 1.96 });
  const cloth = mix(INK.cloth, INK.clothShade, .5), at = (x: number, y: number): V => [x, DECK + y, 2.03 + .05 * Math.sin(x * 7)]; for (const x of [-1.95, -1.7, -1.45]) leaf.quad(at(x, .2), at(x + .25, .17), at(x + .25, .75), at(x, .75), cloth, cloth, cloth, cloth);
  solid.push(waterJar(2.02, 1.5, DECK + .03, .7, true), wood.build());
  return { geometry: join(solid), leaf: leaf.build(true), glow: join(glowing), lamps: [{ at: [-1.0, DECK + 1.1, z1 + .7], colour: LAMP, power: .8 }] };
}

// ------------------------------------------------------------------------------------------------- the water's edge
/** A flat boat, tarred, along X: both ends rise out of the water, and a mat is arched over its middle. */
function sampan(): GroveModel {
  const faces = new Faces(), solid: THREE.BufferGeometry[] = [], n = 14, tar = mix(INK.barkDark, INK.ironDark, .45), worn = mix(INK.timberPale, INK.stoneDark, .35), inside = mix(INK.timber, INK.barkDark, .3);
  // A section every half metre: the floor, the turn of the side, the rim.
  const row = (i: number): { x: number; half: number; low: number; top: number } => { const u = i / n * 2 - 1, a = Math.abs(u); return { x: u * 3 * (1 - .012 * a), half: .6 * (1 - .8 * a ** 3.2), low: -.12 + .52 * a ** 2.6, top: .34 + .42 * a ** 2.2 }; };
  const shell = (i: number, s: number, k: number, inner: boolean): V => { const { x, half, low, top } = row(i), t = inner ? .05 : 0, w = Math.max(.02, half - t), floor = low + (inner ? .07 : 0); return k === 0 ? [x, floor, 0] : k === 1 ? [x, floor + .015, s * w * .68] : k === 2 ? [x, lerp(floor, top, .45), s * w * .93] : [x, top, s * w]; };
  for (let i = 0; i < n; i++) for (const s of [1, -1]) {
    const lay = (a: V, b: V, c: V, d: V, k: THREE.Color): void => { const v = .9 + .16 * noise3(i * 1.7, a[1] * 5, s), q = k.clone().multiplyScalar(v); if (s > 0) faces.quad(a, b, c, d, q); else faces.quad(d, c, b, a, q); };
    for (let k = 0; k < 3; k++) { lay(shell(i, s, k, false), shell(i + 1, s, k, false), shell(i + 1, s, k + 1, false), shell(i, s, k + 1, false), tar); lay(shell(i, s, k + 1, true), shell(i + 1, s, k + 1, true), shell(i + 1, s, k, true), shell(i, s, k, true), inside); }
    lay(shell(i, s, 3, false), shell(i + 1, s, 3, false), shell(i + 1, s, 3, true), shell(i, s, 3, true), worn);
    // A strake along the outside, pale where hands and other boats have rubbed it.
    const rub = (j: number, h: number, out: number): V => { const p = shell(j, s, 3, false); return [p[0], p[1] - h, p[2] + s * out]; };
    lay(rub(i, .1, .0), rub(i + 1, .1, .0), rub(i + 1, .06, .035), rub(i, .06, .035), tar); lay(rub(i, .06, .035), rub(i + 1, .06, .035), rub(i + 1, 0, .03), rub(i, 0, .03), worn); lay(rub(i, 0, .03), rub(i + 1, 0, .03), rub(i + 1, 0, 0), rub(i, 0, 0), worn);
  }
  solid.push(faces.build());
  const wood = new Kit(new Dice(101)); for (const e of [0, n]) { const { x, half, low, top } = row(e); wood.box(.09, top - low + .05, half * 2 + .05, worn, { x: x + (e ? .02 : -.02), y: (top + low) / 2 + .02, rz: e ? -.25 : .25 }); }
  // Decked at both ends, thwarts between, loose boards on the floor.
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = s * (2.72 - i * .24), u = Math.abs(x) / 3; wood.box(.225, .04, 1.2 * (1 - .8 * u ** 3.2) - .06, INK.timber, { x, y: .34 + .42 * u ** 2.2 - .03, rz: s * .3 * u }, .18); }
  for (const x of [-1.35, 1.3]) wood.box(.2, .05, 1.06, INK.timberPale, { x, y: .27 }, .1); for (const z of [-.22, .02, .26]) wood.box(2.7, .03, .2, INK.timber, { y: -.01, z }, .16);
  // The mat: woven palm over five hoops.
  const mat = new Faces(), nx = 6, na = 8, arc = (i: number, j: number, r: number): V => { const a = Math.PI * j / na; return [-.95 + i * 1.9 / nx, .3 + Math.sin(a) ** .85 * (.78 + r), -Math.cos(a) * (.57 + r)]; };
  for (let i = 0; i < nx; i++) for (let j = 0; j < na; j++) {
    const tone = noise3(i * 1.3, j * 1.9), c = mix(INK.thatch, tone < 0 ? INK.thatchDark : INK.straw, .5 * Math.abs(tone) + (j % 2 ? .12 : 0)), bump = (a: number, b: number): number => (a + b) % 2 ? .025 : 0, dark = c.clone().multiplyScalar(.45);
    mat.quad(arc(i, j, bump(i, j)), arc(i, j + 1, bump(i, j + 1)), arc(i + 1, j + 1, bump(i + 1, j + 1)), arc(i + 1, j, bump(i + 1, j)), c).quad(arc(i + 1, j, -.03), arc(i + 1, j + 1, -.03), arc(i, j + 1, -.03), arc(i, j, -.03), dark);
  }
  for (const [i, s] of [[0, 1], [nx, -1]]) for (let j = 0; j < na; j++) { const q = [arc(i, j, -.03), arc(i, j + 1, -.03), arc(i, j + 1, .05), arc(i, j, .05)], edge = mix(INK.bambooDry, INK.straw, .3); if (s < 0) q.reverse(); mat.quad(q[0], q[1], q[2], q[3], edge); }
  solid.push(mat.build());
  for (const x of [-.95, 0, .95]) solid.push(sweep(Array.from({ length: 8 }, (_, j) => { const a = Math.PI * j / 7; return { at: new THREE.Vector3(x, .3 + Math.sin(a) ** .85 * .82, -Math.cos(a) * .61), radius: .03 }; }), 4, INK.bambooDry));
  // Its pole lies along the roof; a basket forward, a coil of rope aft.
  solid.push(bamboo([[-2.9, .86, .3], [0, 1.16, .16], [3.1, 1.0, .02]], .036, 7, 4), put(basket(.27, .24, 9, 3), 1.75, .06, .05), put(hat(), 1.75, .29, .05, 0, 1.05)); wood.ring(.17, .04, INK.rope, { x: -1.9, y: .12, z: 0, rx: Math.PI / 2 }, [4, 9]);
  solid.push(wood.build());
  return { geometry: join(solid) };
}
/** A round basket of split bamboo with something in it: rice, or whatever is asked for. */
function basket(r: number, deep: number, sides: number, seed: number, fill: string | null = INK.straw): THREE.BufferGeometry {
  return turned([[r * .62, 0], [r * .84, deep * .4], [r * .97, deep * .82], [r * 1.05, deep * .84], [r * 1.05, deep], [r * .93, deep], ...(fill ? [[r * .8, deep * .9], [.001, deep * 1.25]] : [[r * .85, deep * .3], [.001, deep * .08]]) as [number, number][]], sides, INK.bambooDry, (p, c) => {
    const q = Math.hypot(p.x, p.z), a = Math.atan2(p.z, p.x); if (p.y > deep * .82 && q > r * .9) c.set(INK.straw); else if (fill && q < r * .85 && p.y > deep * .85) c.set(fill); else c.lerp(scratch.set(INK.thatchDark), .3 + .3 * Math.sin(a * sides * .5 + p.y * 40 + seed));
  });
}

/** THE RAFTS: five trunks side by side, tied over cross-poles that lie under them. He runs along the tops, so nothing lies
 * across those, and they are worn pale: three long lines in the dark that lead to the far side. */
const RAFT = { top: .63, long: [19.6, 21, 20.6], r: .26 } as const;
/** How far a trunk's end has gone down, `from` metres from where it touches the bottom: as what he stands on does (`deck` in
 * jungle-minefield.ts), and a little into the water at the very end. */
const sunk = (from: number): number => from < 1.22 ? lerp(.54, .1, from / 1.22) : .1 * clamp((2.44 - from) / 1.22, 0, 1);
function raft(variant: number): GroveModel {
  const v = variant % 3, long = RAFT.long[v], faces = new Faces(), solid: THREE.BufferGeometry[] = [], { r } = RAFT, sink = (z: number): number => v === 0 ? sunk(-z) : v === 2 ? sunk(long + z) : 0;
  const angles = [-36, 0, 36, 66, 98, 150, 210, 262, 294].map(a => a * Math.PI / 180), n = angles.length, cuts = v === 0 ? [0, .6, 1.22, 2.44] : [0, 2.2], ends = v === 2 ? [2.44, 1.22, .6, 0] : [2.2, 0], from = cuts[cuts.length - 1], to = long - ends[0], mid = 6;
  const rows = [...cuts, ...Array.from({ length: mid - 1 }, (_, i) => lerp(from, to, (i + 1) / mid)), ...ends.map(e => long - e)].map(d => -d);
  const pale = mix(INK.timberPale, INK.bone, .7), gold = mix(INK.timberPale, INK.timber, .25), bark = mix(INK.barkPale, INK.bark, .6), dark = mix(INK.barkDark, INK.bark, .3), wetted = mix(INK.barkDark, INK.moss, .3), c = new THREE.Color();
  for (let t = 0; t < 5; t++) {
    const x0 = (t - 2) * .52, cy = RAFT.top - .236, at = (i: number, j: number): V => {
      const z = rows[i], a = angles[j], edge = t === 0 ? 1 : t === 4 ? -1 : 0, wander = (i > 0 && i < rows.length - 1 ? .018 : 0) * noise3(z * .4 + t * 7, 2), fat = r * (1.035 + .025 * noise3(z * .7, t * 3.3, j));
      const x = clamp(x0 + wander + Math.sin(a) * fat + edge * .004, -1.3, 1.3), y = Math.min(cy + Math.cos(a) * fat, cy + .236 + .008 * noise3(z * .9, t * 5, 3));
      return [x, Math.max(-.35, y - sink(z)), z];
    };
    const paint = (i: number, j: number): THREE.Color => {
      const z = rows[i], up = Math.cos(angles[j]), grain = noise3(z * 1.7 + t * 11, j * 1.3, 2), low = sink(z);
      c.copy(up > .75 ? pale : bark).lerp(scratch.copy(up > .75 ? gold : dark), up > .75 ? .22 + .3 * grain : .4 + .5 * grain).multiplyScalar(up > .75 ? 1 + .05 * noise3(t * 3.7, 1) : up > .3 ? .5 : up > -.3 ? .55 : .4);
      if (up < .6) c.lerp(scratch.set(INK.moss), .4 * clamp(.2 + 1.2 * noise3(z * .5, t + j * .6, 6), 0, 1));
      return c.lerp(scratch.copy(wetted), .85 * smooth(clamp((low - .22) / .3, 0, 1))).clone();
    };
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; faces.quad(at(i, j), at(i, k), at(i + 1, k), at(i + 1, j), paint(i, j), paint(i, k), paint(i + 1, k), paint(i + 1, j)); }
    // Where it was sawn: bark, sapwood, and the rings one inside the other.
    for (const [i, way] of [[0, 1], [rows.length - 1, -1]] as const) {
      const under = sink(rows[i]) > .1, ring = under ? [[1, wetted]] as const : [[1, dark], [.88, pale], [.58, mix(INK.timber, INK.clay, .3)], [.3, pale]] as const, q = (j: number, k: number): V => { const p = at(i, j), y = cy - sink(rows[i]); return [x0 + (p[0] - x0) * k, y + (p[1] - y) * k, p[2]]; }, middle: V = [x0, cy - sink(rows[i]), rows[i]];
      for (let j = 0; j < n; j++) { const m = (j + 1) % n; for (let k = 0; k < ring.length - 1; k++) { const [[ka, ca], [kb, cb]] = [ring[k], ring[k + 1]]; const e: V[] = [q(j, ka), q(j, kb), q(m, kb), q(m, ka)], ink = [ca, cb, cb, ca]; if (way < 0) { e.reverse(); ink.reverse(); } faces.quad(e[0], e[1], e[2], e[3], ink[0], ink[1], ink[2], ink[3]); }
        const [last, tone] = ring[ring.length - 1], a = q(j, last), b = q(m, last), heart = under ? wetted : dark; if (way > 0) faces.tri(a, middle, b, tone, heart, tone); else faces.tri(b, middle, a, tone, heart, tone); }
    }
  }
  solid.push(faces.build());
  // Cross-poles under them, their ends bound with rope; and below, two long bearers that lie in the mud.
  const kit = new Kit(new Dice(120 + v)), near = v === 0 ? 2.5 : .7, far = v === 2 ? long - 2.5 : long - .7, bearer = mix(INK.barkDark, INK.bark, .45);
  for (let i = 0; i < 5; i++) { const z = -lerp(near, far, i / 4); kit.add(new THREE.CylinderGeometry(.095, .095, 2.58, 6, 1), INK.timber, { y: .1, z, rz: Math.PI / 2 }, .1); for (const s of [-1, 1]) kit.add(new THREE.CylinderGeometry(.13, .13, .13, 6, 1, true), INK.rope, { x: s * 1.16, y: .1, z, rz: Math.PI / 2 - .12 * s }, .12); }
  for (const s of [-1, 1]) solid.push(sweep([near - .5, lerp(near, far, .33), lerp(near, far, .67), far + .5].map((d, i) => ({ at: new THREE.Vector3(s * (1.03 + .02 * noise3(i, s)), -.13, -d), radius: .215 })), 7, bearer, () => 1, (p, _t, _w, k) => { k.lerp(scratch.set(INK.mudDark), .7 * (1 - smooth((p.y + .35) / .3))); }));
  kit.box(1.7, .3, far - near, INK.mudDark, { y: .02, z: -(near + far) / 2 });
  solid.push(kit.build());
  return { geometry: join(solid) };
}

/** One stem of bamboo to walk on, one to hold: how country people cross a creek. It lies along X. */
function footbridge(): GroveModel {
  const solid: THREE.BufferGeometry[] = [], wood = new Kit(new Dice(131)), high = (x: number): number => .42 + 1.38 * (1 - (x / 6) ** 2) ** .8, grab = (x: number): number => high(x) + .98 - .1 * Math.cos(x * 1.4);
  const line = (a: number, b: number, h: (x: number) => number, z: number, lift = 0): V[] => Array.from({ length: 5 }, (_, i) => { const x = lerp(a, b, i / 4); return [x, h(x) + lift, z + .03 * noise3(x * .6, z)]; });
  // Two lengths of each, lapped in the middle.
  solid.push(bamboo(line(-6, .5, high, .03), .095, 6, 6, .075), bamboo(line(6, -.5, high, -.03, .06), .095, 6, 6, .075), bamboo(line(-5.4, .45, grab, -.42), .05, 5, 5, .04), bamboo(line(5.4, -.45, grab, -.42, .05), .05, 5, 5, .04));
  for (const x of [-4.3, -1.75, 1.45, 4.2]) {
    const y = high(x), lean = .1 * noise3(x, 3);
    // Crossed under the walking pole; the far leg goes on up and carries the rail.
    solid.push(bamboo([[x + .3 + lean, -.8, .95], [x, y - .08, .02], [x - .1, grab(x) + .16, -.46]], .06, 3, 4, .045), bamboo([[x - .42, -.8, -.98], [x - .1, y * .5, -.42], [x + .14, y + .2, .2]], .06, 2, 4, .05, INK.bamboo));
    wood.box(.17, .2, .2, INK.rope, { x: x + .03, y: y - .06, z: .02, rx: .6 }, .1); wood.box(.11, .13, .12, INK.rope, { x, y: grab(x), z: -.43, rx: .4 }, .1);
  }
  for (const s of [-1, 1]) { wood.tube(.07, .08, 1.5, 5, INK.timber, { x: s * 5.55, y: .3, z: -.4 }); wood.tube(.09, .09, 1.1, 6, INK.timberDark, { x: s * 5.78, y: .28, z: -.05, rx: Math.PI / 2 }); }
  solid.push(wood.build());
  return { geometry: join(solid) };
}

/** A trap of split bamboo: ribs in hoops, narrower at the top. */
function trap(leaf: Faces, solid: THREE.BufferGeometry[], place: THREE.Matrix4, profile: readonly (readonly [number, number])[], ribs: number, hoops: readonly number[], seed: number): void {
  const dice = new Dice(seed), at = (a: number, k: number): V => { const p = new THREE.Vector3(Math.cos(a) * profile[k][0], profile[k][1], Math.sin(a) * profile[k][0]).applyMatrix4(place); return [p.x, p.y, p.z]; };
  for (let i = 0; i < ribs; i++) { const a = i / ribs * Math.PI * 2, w = Math.PI / ribs * .56, c = mix(INK.bambooDry, INK.straw, dice.next() * .6, dice.range(.8, 1.1)); for (let k = 0; k < profile.length - 1; k++) leaf.quad(at(a - w, k), at(a + w, k), at(a + w, k + 1), at(a - w, k + 1), c); }
  for (const h of hoops) { const y = lerp(profile[0][1], profile[profile.length - 1][1], h); let r = profile[0][0]; for (let k = 0; k < profile.length - 1; k++) if (y >= profile[k][1] && y <= profile[k + 1][1] + 1e-6) r = lerp(profile[k][0], profile[k + 1][0], (y - profile[k][1]) / (profile[k + 1][1] - profile[k][1])); const g = new Kit(); g.ring(r + .008, .022, INK.timber, { y, rx: Math.PI / 2 }, [3, 9]); solid.push(g.build().applyMatrix4(place)); }
}
function traps(): GroveModel {
  const solid: THREE.BufferGeometry[] = [], leaf = new Faces(), m = (x: number, y: number, z: number, rx: number, ry: number, rz: number): THREE.Matrix4 => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1));
  // One to clap down over a fish, standing; a long one that lies, and another across it.
  trap(leaf, solid, m(.72, 0, .12, 0, 0, .05), [[.42, 0], [.3, .42], [.13, .78]], 15, [.02, .5, 1], 1);
  const long: Profile = [[.2, 0], [.27, .25], [.25, .85], [.1, 1.25]];
  trap(leaf, solid, m(-.95, .27, .1, 0, .2, -Math.PI / 2), long, 12, [0, .4, .74], 2); trap(leaf, solid, m(-.55, .6, -.32, .2, -.75, -Math.PI / 2 + .42), long, 12, [0, .4, .74], 3);
  return { geometry: join(solid), leaf: leaf.build(true) };
}
/** A net that is let down into the water on four bent poles, and lifted with a long one: it hangs up to dry. */
function liftNet(): GroveModel {
  const solid: THREE.BufferGeometry[] = [], leaf = new Faces(), kit = new Kit(new Dice(141)), top: V = [0, 3.05, 0], n = 8, half = 2;
  const hang = (u: number, w: number): V => { const e = Math.max(Math.abs(u), Math.abs(w)), corner = Math.abs(u * w); return [u * half * (1 - .13 * (1 - corner) * e), 1.05 + .3 * e ** 2 + .62 * corner ** 1.5, w * half * (1 - .13 * (1 - corner) * e)]; };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const c = hang(sx, sz); solid.push(bamboo([top, [c[0] * .45, 3.1, c[2] * .45], [c[0] * .85, 2.52, c[2] * .85], c], .045, 4, 4, .022)); }
  // Its cords, a pale thread each: one sees the mud through it.
  const cord = mix(INK.clothShade, INK.rope, .4), w = .016;
  for (let i = 0; i <= n; i++) for (const way of [0, 1]) for (let k = 0; k < 5; k++) { const u = i / n * 2 - 1, [a, b] = [k, k + 1].map(q => { const t = q / 5 * 2 - 1; return way ? hang(t, u) : hang(u, t); }), t = i === 0 || i === n ? w * 1.4 : w, d: V = way ? [0, .7 * t, .7 * t] : [t, .3 * t, 0], sag = (p: V): number => .05 * clamp(1.9 - p[1], 0, 1); leaf.quad([a[0] - d[0], a[1] + d[1], a[2] - d[2]], [a[0] + d[0], a[1] - d[1], a[2] + d[2]], [b[0] + d[0], b[1] - d[1], b[2] + d[2]], [b[0] - d[0], b[1] + d[1], b[2] - d[2]], cord).stirred(sag(a), sag(a), sag(b), sag(b)); }
  // The lever stands on two crossed legs behind it.
  solid.push(bamboo([[0, 3.3, .1], [0, 2.8, -1.9], [0, 1.95, -3.5]], .065, 6, 5, .075), pole([-.75, -.3, -2.35], [.14, 2.95, -2.1], .055, INK.timber, 5), pole([.75, -.3, -2.35], [-.14, 2.95, -2.1], .055, INK.timber, 5), pole([0, 3.28, .1], [0, 3.0, 0], .02, INK.rope, 3));
  kit.box(.3, .22, .22, INK.rope, { y: 2.66, z: -2.12 }); kit.ball(.2, INK.stoneDark, { y: 1.8, z: -3.4 }, [5, 3]); kit.box(.16, .16, .16, INK.rope, { y: 3.05 }); solid.push(kit.build());
  return { geometry: join(solid), leaf: leaf.build(true) };
}

function carried(): GroveModel {
  const solid: THREE.BufferGeometry[] = [], leaf = new Faces(), rope = mix(INK.rope, INK.straw, .3), hook = (s: number): V => [s * .72, .98 - (s > 0 ? .06 : 0), 0];
  // Each stands on its own two bent canes, stiff enough to hold up the pole that lies in them.
  for (const s of [-1, 1]) {
    solid.push(put(basket(.32, .3, 12, s + 3, s > 0 ? INK.straw : null), s * .72, .03, 0)); const h = hook(s);
    for (const a of [.78, 2.36, 3.93, 5.5]) solid.push(sweep([[s * .72 + Math.cos(a) * .2, .0, Math.sin(a) * .2], [s * .72 + Math.cos(a) * .37, .34, Math.sin(a) * .37], [s * .72 + Math.cos(a) * .2, .72, Math.sin(a) * .2], h].map(p => ({ at: new THREE.Vector3(...p as unknown as V), radius: .017 })), 3, rope));
  }
  // Greens in one of them, and the hat laid on the rice.
  for (let i = 0; i < 12; i++) leaf.blade([-.72 + .1 * Math.cos(i * 2.4), .26, .1 * Math.sin(i * 2.4)], i * 2.4, .42, .16, .75 + .3 * noise3(i * 1.3, 1), .12, mix(INK.leaf, INK.leafLight, (i % 3) / 3), new THREE.Color(INK.leafLight), .03);
  solid.push(put(hat(1.15), .78, .36, .06, .4, 1, .12, -.1), sweep([-1, -.5, 0, .5, 1].map(k => ({ at: new THREE.Vector3(k * .98, lerp(1.03, .97, (k + 1) / 2) - .07 * k * k + .02, 0), radius: .036 - .012 * Math.abs(k) })), 5, INK.bambooDry, (_t, w) => 1 + .25 * Math.cos(w * 2)));
  return { geometry: join(solid), leaf: leaf.build(true) };
}
function baskets(): GroveModel {
  const solid: THREE.BufferGeometry[] = []; let y = 0;
  // Turned over and stacked to dry, no two the same way round; the tray leans on them.
  for (const [i, r] of [.4, .385, .37, .35].entries()) { solid.push(put(turned([[r, 0], [r, .06], [r * .94, .07], [r * .84, .2], [r * .6, .33], [.001, .35]], 10, INK.bambooDry, (p, c) => { const a = Math.atan2(p.z, p.x); if (p.y < .065) c.set(INK.straw); else c.lerp(scratch.set(INK.thatchDark), .35 + .3 * Math.sin(a * 5.5 + p.y * 40 + i)); }), -.16 + .03 * noise3(i * 2, 1), y, .03 * noise3(i, 5), i, 1, 0, .035 * noise3(i * 3, 2))); y += .17; }
  solid.push(put(basket(.33, .3, 9, 5), -.86, 0, .28));
  const tray = turned([[.001, -.03], [.64, .0], [.66, .1], [.61, .1], [.52, .03], [.26, .015], [.001, .012]], 14, INK.bambooDry, (p, c) => { const q = Math.hypot(p.x, p.z), a = Math.atan2(p.z, p.x); if (q > .58) c.set(INK.straw); else c.lerp(scratch.set(INK.thatchDark), .32 + .28 * Math.sign(Math.sin(a * 9) * Math.sin(q * 16 + .5))); });
  solid.push(tray.rotateX(1.15).rotateY(.4).translate(.5, .6, .26));
  return { geometry: join(solid) };
}
/** The low bank between two fields of rice, walked hard along its top. */
function bund(): GroveModel {
  const faces = new Faces(), leaf = new Faces(), dice = new Dice(151), n = 8, sec: Profile = [[.72, -.2], [.42, .2], [.2, .34], [-.2, .35], [-.44, .19], [-.74, -.2]], X = (i: number): number => (i / n - .5) * 6;
  const at = (i: number, j: number): V => [X(i), sec[j][1] + (j > 0 && j < 5 && i > 0 && i < n ? .05 * noise3(i * 1.7, j * 1.3) : 0), sec[j][0] * (1 + (i > 0 && i < n ? .16 * noise3(i * 1.1, j * 2.2) : 0)) + (i > 0 && i < n ? .07 * noise3(i * .8, 4) : 0)];
  const ink = (i: number, j: number): THREE.Color => j === 0 || j === 5 ? mix(INK.mudDark, INK.mud, .2) : mix(INK.mud, j === 2 || j === 3 ? INK.dust : INK.moss, .4 + .3 * noise3(i * 1.4, j * 2));
  for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) faces.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), ink(i, j), ink(i + 1, j), ink(i + 1, j + 1), ink(i, j + 1));
  // Grass in tufts, along both its shoulders.
  for (let i = 0; i < 26; i++) {
    const x = 2.85 * clamp((i + .5) / 13 - 1 + dice.range(-.09, .09), -1, 1), s = i % 2 ? 1 : -1, z = s * dice.range(.24, .4), y = .29 - (Math.abs(z) - .2) * .6, long = dice.range(.24, .46), c = mix(INK.leaf, dice.next() < .25 ? INK.leafDry : INK.rice, dice.next()), foot = c.clone().multiplyScalar(.55);
    for (const k of i % 13 ? [-1, 0, 1] : [-1]) { const w = dice.range(.035, .06); leaf.tri([x + k * .05 - w, y - .03, z], [x + k * .05 + w, y - .03, z], [x + k * dice.range(.12, .3), y + long * (k ? .75 : 1), z + s * dice.range(.02, .16)], foot, foot, c, 0, 0, .05); }
  }
  return { geometry: faces.build(), leaf: leaf.build(true) };
}

export const GROVE_PLACES: Record<string, GroveModelSpec> = {
  grovepagoda: { label: 'Pagoda, its front', variants: 1, size: [14.4, 6.8, 7.3], build: pagoda },
  grovegate: { label: 'Pagoda gate with three ways in', variants: 1, size: [9.5, 6.7, 2.7], build: gate },
  groveincense: { label: 'Bronze bowl with incense', variants: 1, size: [1.32, 1.62, 1], build: incenseBowl },
  grovealtar: { label: 'Little altar to heaven, in a yard', variants: 1, size: [.82, 2.3, .8], build: heavenAltar },
  grovelotusjar: { label: 'Jar of lotus', variants: 1, size: [1.8, 2.15, 1.15], build: lotusJar },
  grovehut: { label: 'House of country people (on land, over water)', variants: 2, size: [9.9, 5.1, 6.7], build: v => v % 2 ? stiltHouse() : farm() },
  grovesampan: { label: 'Sampan with a mat roof', variants: 1, size: [6.2, 1.32, 1.28], build: sampan },
  groveraft: { label: 'Raft of five trunks (three lengths)', variants: 3, size: [2.6, .99, 19.6], build: raft },
  grovefootbridge: { label: 'One-pole bamboo bridge', variants: 1, size: [12.1, 3.7, 2.1], build: footbridge },
  grovenets: { label: 'Fish traps, and a net on poles', variants: 2, size: [2.2, 1.22, 1.1], build: v => v % 2 ? liftNet() : traps() },
  grovebaskets: { label: 'Baskets: with their pole, in a stack', variants: 2, size: [2.25, 1.05, .82], build: v => v % 2 ? baskets() : carried() },
  grovebund: { label: 'Low bank between two paddies', variants: 1, size: [6, .9, 1.6], castShadow: false, build: bund },
};

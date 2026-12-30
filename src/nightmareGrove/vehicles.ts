import * as THREE from 'three';
import { Dice, INK, Kit, clamp, contact, fbm, join, lerp, noise3, put, smooth, sway, sweep, type GroveModel, type GroveModelSpec } from './model';

// WHAT WAS LEFT ON THE ROAD. An old car, a trailer, a moped, a bicycle: they stand or lie where they stopped for the last time, rusted
// through, flat on their rims, a creeper up the first wheel. The car is the first thing the player sees, and one of its lamps is
// still on, across the lane: somebody ought to have turned it off years ago.
//
// Each is drawn at its true size and then made a little larger (GROWN), as everything is beside the hero. Front toward +Z,
// so its left, from the driver's seat, is +X. No letters, no numbers, no badges.
//
// There is no gleam in the grove's light: chrome is a pale thing with a dark line under it, and glass a dark one with a
// pale streak across it.

const GROWN = 1.15;
type V3 = THREE.Vector3;
type Pt = readonly [number, number, number];
const v3 = (x: number, y: number, z: number): V3 => new THREE.Vector3(x, y, z);
const _c = new THREE.Color(), _d = new THREE.Color();
const mix = (a: string, b: string, k: number, times = 1): THREE.Color => new THREE.Color(a).lerp(_d.set(b), clamp(k, 0, 1)).multiplyScalar(times);

// --------------------------------------------------------------------------------------------------------- how it is made
/** A smooth line through its knots (x rising), which never swings past them. */
function through(knots: readonly (readonly [number, number])[]): (x: number) => number {
  const n = knots.length, rise = knots.slice(1).map(([x, y], i) => (y - knots[i][1]) / (x - knots[i][0]));
  const slope = knots.map((_, i) => i === 0 ? rise[0] : i === n - 1 ? rise[n - 2] : rise[i - 1] * rise[i] <= 0 ? 0 : 2 * rise[i - 1] * rise[i] / (rise[i - 1] + rise[i]));
  return x => {
    if (x <= knots[0][0]) return knots[0][1]; if (x >= knots[n - 1][0]) return knots[n - 1][1];
    let i = 0; while (x > knots[i + 1][0]) i++;
    const w = knots[i + 1][0] - knots[i][0], t = (x - knots[i][0]) / w, u = 1 - t;
    return knots[i][1] * u * u * (1 + 2 * t) + knots[i + 1][1] * t * t * (3 - 2 * t) + slope[i] * w * t * u * u - slope[i + 1] * w * t * t * u;
  };
}

/** Sheet metal: triangles whose corners bring their own normals, so that a body is round though its colours end sharply. */
class Shell {
  private readonly position: number[] = []; private readonly normal: number[] = []; private readonly color: number[] = [];
  corner(p: V3, n: V3, c: THREE.Color): void { this.position.push(p.x, p.y, p.z); this.normal.push(n.x, n.y, n.z); this.color.push(c.r, c.g, c.b); }
  /** Seen from where its corners run against the clock. */
  tri(a: V3, b: V3, c: V3, na: V3, nb: V3, nc: V3, ink: THREE.Color): void {
    // (turned round if it was listed the other way: the normals know which side is out)
    const out = _x.subVectors(b, a).cross(_y.subVectors(c, a)).dot(_z.copy(na).add(nb).add(nc)) >= 0;
    this.corner(a, na, ink); if (out) { this.corner(b, nb, ink); this.corner(c, nc, ink); } else { this.corner(c, nc, ink); this.corner(b, nb, ink); }
  }
  quad(a: V3, b: V3, c: V3, d: V3, na: V3, nb: V3, nc: V3, nd: V3, ink: THREE.Color): void { this.tri(a, b, c, na, nb, nc, ink); this.tri(a, c, d, na, nc, nd, ink); }
  /** A field of squares, `at(i, j)`: smooth all over, each square of one colour. `inside` answers with a place within the body, for each corner. */
  field(nu: number, nw: number, at: (i: number, j: number) => V3, inside: (p: V3) => V3, ink: (i: number, j: number) => THREE.Color): this {
    const p: V3[] = [], n: V3[] = [], w = nw + 1; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nw; j++) { p.push(at(i, j)); n.push(v3(0, 0, 0)); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nw; j++) for (const q of [[i * w + j, i * w + j + 1, (i + 1) * w + j], [i * w + j + 1, (i + 1) * w + j + 1, (i + 1) * w + j]]) {
      _x.subVectors(p[q[1]], p[q[0]]).cross(_y.subVectors(p[q[2]], p[q[0]])); for (const k of q) n[k].add(_x);
    }
    n.forEach((k, i) => { if (k.lengthSq() < 1e-14) k.subVectors(p[i], inside(p[i])); k.normalize(); if (k.dot(_x.subVectors(p[i], inside(p[i]))) < 0) k.negate(); });
    // (corners that share one place share one normal: the ends of a body, where its squares run together)
    const same = new Map<string, V3>(); p.forEach((q, i) => { const k = `${q.x.toFixed(4)},${q.y.toFixed(4)},${q.z.toFixed(4)}`, all = same.get(k); if (all) all.add(n[i]); else same.set(k, n[i].clone()); });
    p.forEach((q, i) => n[i].copy(same.get(`${q.x.toFixed(4)},${q.y.toFixed(4)},${q.z.toFixed(4)}`)!).normalize());
    for (let i = 0; i < nu; i++) for (let j = 0; j < nw; j++) {
      const [a, b, c, d] = [i * w + j, (i + 1) * w + j, (i + 1) * w + j + 1, i * w + j + 1], k = ink(i, j);
      if (p[a].distanceToSquared(p[b]) > 1e-9) this.tri(p[a], p[b], p[c], n[a], n[b], n[c], k); if (p[c].distanceToSquared(p[d]) > 1e-9) this.tri(p[a], p[c], p[d], n[a], n[c], n[d], k);
    }
    return this;
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    return g;
  }
}
const _x = v3(0, 0, 0), _y = v3(0, 0, 0), _z = v3(0, 0, 0);

/** Turned about an axle along x: `rows` give radius, how far out along the axle, and the ink of the ring up to the next row (two inks, `a|b`, by turns). */
function turned(rows: readonly (readonly [number, number, string])[], sides: number): THREE.BufferGeometry {
  const shell = new Shell(), at = (r: number, x: number, j: number): V3 => { const a = (j + .5) / sides * Math.PI * 2; return v3(x, Math.sin(a) * r, Math.cos(a) * r); };
  for (let i = 0; i + 1 < rows.length; i++) {
    const [r0, x0, ink] = rows[i], [r1, x1] = rows[i + 1], l = Math.hypot(r1 - r0, x1 - x0) || 1, nr = (x0 - x1) / l, nx = (r1 - r0) / l, inks = ink.split('|').map(q => new THREE.Color(q));
    for (let j = 0; j < sides; j++) {
      const k = inks[j % inks.length], n0 = at(nr, nx, j), n1 = at(nr, nx, j + 1), [a, b, c, d] = [at(r0, x0, j), at(r0, x0, j + 1), at(r1, x1, j + 1), at(r1, x1, j)];
      if (r0 > 1e-4) shell.tri(a, b, c, n0, n1, n1, k); if (r1 > 1e-4) shell.tri(a, c, d, n0, n1, n0, k);
    }
  }
  return shell.build();
}

/** A pipe through its points, its corners rounded, `r` thick. */
function pipe(points: readonly Pt[], r: number, ink: THREE.ColorRepresentation, sides = 5, steps = 0): THREE.BufferGeometry {
  const line = points.map(p => v3(...p));
  const at = steps ? new THREE.CatmullRomCurve3(line, false, 'catmullrom', .5).getPoints(steps) : line;
  return sweep(at.map(p => ({ at: p, radius: r })), sides, ink);
}

/** Dust on what looks up, mud on what is low, damp streaks and rust: over a finished piece. */
function weather(g: THREE.BufferGeometry, seed: number, dusty = .5, muddy = .55, high = .55, rusty = 0): THREE.BufferGeometry {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), k = g.getAttribute('color');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), up = n.getY(i); _c.fromBufferAttribute(k as THREE.BufferAttribute, i);
    const patch = fbm(x * 1.5 + seed * 7, y * 1.5, z * 1.5), dull = .25 + .75 * smooth((_c.r + _c.g + _c.b) / .3); // (less of it on glass and rubber)
    _c.lerp(_d.set(INK.dust), dusty * dull * .55 * smooth((up - .25) / .7) * clamp(.65 + .7 * patch, 0, 1));
    _c.lerp(_d.set(INK.mud), muddy * (1 - smooth((y - .1 - .16 * patch) / high)));
    // (what has run down from it)
    _c.multiplyScalar(1 - .16 * (1 - Math.abs(up)) * smooth((noise3(x * 6.1 + seed, y * .8, z * 6.1) - .1) / .5) + .07 * patch);
    // (rust along what is low, and where the paint has gone; over 1 it has gone everywhere)
    if (rusty) _c.lerp(_d.set('#5f3f2d').multiplyScalar(.72), Math.min(1, rusty) * Math.max(.2, dull - .25) * 1.3 * smooth((fbm(x * 3.1 + seed * 3, y * 3.1, z * 3.1) - .3 + .3 * (1 - smooth((y - .22) / .3)) + .34 * Math.max(0, rusty - 1)) / (rusty > 1 ? .3 : .14)) * (1 - (rusty > 1 ? 0 : .8) * smooth((y - .4) / .3)));
    contact(_c, y, .35, .45);
    k.setXYZ(i, _c.r, _c.g, _c.b);
  }
  return g;
}

/** A small leaf of six triangles folded along its rib, its stalk at the origin, its tip toward +Z. */
function leaflet(shell: Shell, m: THREE.Matrix4, long: number, wide: number, ink: THREE.Color): void {
  const q: Pt[] = [[0, 0, 0], [-.5 * wide, .22 * wide, .3 * long], [-.33 * wide, .13 * wide, .7 * long], [0, -.1 * long, long], [.33 * wide, .13 * wide, .7 * long], [.5 * wide, .22 * wide, .3 * long]], mid: Pt = [0, 0, .5 * long];
  const p = q.map(a => v3(...a).applyMatrix4(m)), o = v3(...mid).applyMatrix4(m), n = v3(0, 0, 0), up = v3(0, 1, 0).transformDirection(m);
  for (let i = 0; i < 6; i++) { const a = p[i], b = p[(i + 1) % 6]; n.subVectors(a, o).cross(_y.subVectors(b, o)).normalize(); if (n.dot(up) < 0) n.negate(); _c.copy(ink).multiplyScalar(i < 3 ? 1.12 : .82); shell.corner(o, n, _c); shell.corner(a, n, _c); shell.corner(b, n, _c); }
}
/** A creeper along its points, thinning to its end, with leaves on alternate sides. Goes into both parts. */
function creeper(points: readonly Pt[], thick: number, leaves: number, seed: number, solids: THREE.BufferGeometry[], thin: Shell, size = .15): void {
  const dice = new Dice(seed * 6151 + 3), curve = new THREE.CatmullRomCurve3(points.map(p => v3(...p))), n = Math.max(5, points.length * 2), m = new THREE.Matrix4();
  solids.push(sweep(curve.getPoints(n).map((at, i) => ({ at, radius: thick * (1 - .7 * i / n) })), 3, INK.bambooDark));
  for (let i = 0; i < leaves; i++) {
    const at = curve.getPoint((i + .6) / leaves), a = dice.range(0, 6.28), s = size * dice.range(.7, 1.25);
    m.compose(at, new THREE.Quaternion().setFromEuler(new THREE.Euler(dice.range(.1, .8), a, dice.range(-.5, .5), 'YXZ')), v3(1, 1, 1));
    leaflet(thin, m, s, s * .8, mix(INK.leaf, i % 3 ? INK.leafLight : INK.leafDark, dice.range(.2, .8)));
  }
}
/** Leaves that have come down on it: where, and which way that place looks. */
function fallen(at: readonly { p: V3; n: V3 }[], seed: number, thin: Shell, size = .16): void {
  const dice = new Dice(seed * 911 + 5), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = v3(0, 1, 0);
  for (const { p, n } of at) {
    const s = size * dice.range(.75, 1.4);
    q.setFromUnitVectors(up, n).multiply(new THREE.Quaternion().setFromAxisAngle(up, dice.range(0, 6.28)));
    m.compose(p.clone().addScaledVector(n, .014), q, v3(1, 1, 1));
    leaflet(thin, m, s, s * .55, mix(INK.leafDry, dice.next() < .5 ? INK.leafDead : INK.leaf, dice.range(.1, .7)));
  }
}
const stir = (shell: Shell, much: number): THREE.BufferGeometry => sway(shell.build(), p => much * (.4 + .6 * Math.abs(noise3(p.x * 3, p.y * 3, p.z * 3))));
/** Everything a little larger than life. */
function grown(model: GroveModel): GroveModel { for (const g of [model.geometry, model.leaf, model.glow]) if (g) { put(g, 0, 0, 0, 0, GROWN); g.computeBoundingBox(); g.computeBoundingSphere(); } return model; }

/** A strap of metal along its points, `w` wide across x and `t` thick: a mudguard, a leaf spring, a foot plate. */
function strap(points: readonly Pt[], w: number, t: number, ink: THREE.ColorRepresentation): THREE.BufferGeometry {
  const shell = new Shell(), p = points.map(q => v3(...q)), k = new THREE.Color(ink), n = p.length, way = p.map((_, i) => v3(0, 0, 0).subVectors(p[Math.min(n - 1, i + 1)], p[Math.max(0, i - 1)]).normalize()), up = way.map(d => v3(0, d.z, -d.y).normalize()), X = v3(1, 0, 0), L = v3(-1, 0, 0);
  const at = (i: number, x: number, y: number): V3 => p[i].clone().addScaledVector(X, x * w / 2).addScaledVector(up[i], y * t / 2);
  for (let i = 0; i + 1 < n; i++) {
    const [u, v] = [up[i], up[i + 1]], [d, e] = [u.clone().negate(), v.clone().negate()];
    shell.quad(at(i, -1, 1), at(i + 1, -1, 1), at(i + 1, 1, 1), at(i, 1, 1), u, v, v, u, k); shell.quad(at(i, -1, -1), at(i + 1, -1, -1), at(i + 1, 1, -1), at(i, 1, -1), d, e, e, d, k);
    shell.quad(at(i, 1, -1), at(i, 1, 1), at(i + 1, 1, 1), at(i + 1, 1, -1), X, X, X, X, k); shell.quad(at(i, -1, -1), at(i, -1, 1), at(i + 1, -1, 1), at(i + 1, -1, -1), L, L, L, L, k);
  }
  for (const i of [0, n - 1]) { const o = way[i].clone().multiplyScalar(i ? 1 : -1); shell.quad(at(i, -1, -1), at(i, 1, -1), at(i, 1, 1), at(i, -1, 1), o, o, o, o, k); }
  return shell.build();
}
/** Part of a circle about an axle along x, for a strap: degrees from level ahead, over the top. */
const arc = (y: number, z: number, r: number, from: number, to: number, n: number): Pt[] => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(from, to, i / n) * Math.PI / 180; return [0, y + r * Math.sin(a), z + r * Math.cos(a)]; });

/** A flat piece cut to an outline of (along, up), `t` thick across x. */
function plate(outline: readonly (readonly [number, number])[], t: number, bevel = 0): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(z, y))), { depth: t - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 1 });
  return g.translate(0, 0, -t / 2 + bevel).rotateY(-Math.PI / 2);
}

/** A round body along a line in the plane of x = 0 (or anywhere, if it lies level): at each place, half its width and half its height. */
function loft(places: readonly { at: Pt; w: number; h: number }[], sides: number, ink: THREE.Color | ((i: number, j: number) => THREE.Color), power = 2, bump?: (p: V3) => void): THREE.BufferGeometry {
  const n = places.length, c = places.map(q => v3(...q.at)), way = c.map((_, i) => v3(0, 0, 0).subVectors(c[Math.min(n - 1, i + 1)], c[Math.max(0, i - 1)]).normalize()), X = v3(1, 0, 0), paint = typeof ink === 'function' ? ink : (): THREE.Color => ink;
  const at = (i: number, j: number): V3 => {
    const k = clamp(i - 1, 0, n - 1), end = i === 0 || i === n + 1, a = j % sides / sides * Math.PI * 2 + .2, q = places[k], side = _x.copy(X).addScaledVector(way[k], -way[k].x).normalize(), up = _y.crossVectors(way[k], side);
    const p = c[k].clone(); if (end) p.addScaledVector(way[k], (i ? 1 : -1) * Math.min(q.w, q.h) * .4); else { const s = (Math.abs(Math.cos(a)) ** power + Math.abs(Math.sin(a)) ** power) ** (-1 / power); p.addScaledVector(side, Math.cos(a) * s * q.w).addScaledVector(up, Math.sin(a) * s * q.h); }
    bump?.(p); return p;
  };
  return new Shell().field(n + 1, sides, at, p => { let best = c[0]; for (const q of c) if (q.distanceToSquared(p) < best.distanceToSquared(p)) best = q; return best; }, (i, j) => paint(Math.min(i, n - 1), j)).build();
}

/** Thin sheet with a front, a back and an edge: `at(u, w)`, 0..1 both, its front away from `from`. */
function panel(nu: number, nw: number, at: (u: number, w: number) => V3, from: V3, t: number, ink: THREE.ColorRepresentation, back: THREE.ColorRepresentation = ink): THREE.BufferGeometry {
  const shell = new Shell(), k = new THREE.Color(ink), b = new THREE.Color(back), e = .01, P: V3[][] = [], N: V3[][] = [];
  for (let i = 0; i <= nu; i++) { P.push([]); N.push([]); for (let j = 0; j <= nw; j++) {
    const u = clamp(i / nu, e, 1 - e), w = clamp(j / nw, e, 1 - e), p = at(i / nu, j / nw), n = at(u + e, w).sub(at(u - e, w)).cross(at(u, w + e).sub(at(u, w - e))).normalize();
    if (n.dot(_x.subVectors(p, from)) < 0) n.negate(); P[i].push(p); N[i].push(n);
  } }
  const Q = P.map((row, i) => row.map((p, j) => p.clone().addScaledVector(N[i][j], -t))), M = N.map(row => row.map(n => n.clone().negate()));
  for (let i = 0; i < nu; i++) for (let j = 0; j < nw; j++) {
    shell.quad(P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1], N[i][j], N[i + 1][j], N[i + 1][j + 1], N[i][j + 1], k);
    shell.quad(Q[i][j], Q[i + 1][j], Q[i + 1][j + 1], Q[i][j + 1], M[i][j], M[i + 1][j], M[i + 1][j + 1], M[i][j + 1], b);
  }
  const edge = (a: V3, c: V3, d: V3, f: V3, inner: V3): void => { const n = v3(0, 0, 0).subVectors(c, a).cross(_y.subVectors(f, a)).normalize(); if (n.dot(_x.subVectors(a, inner)) < 0) n.negate(); shell.quad(a, c, d, f, n, n, n, n, k); };
  for (let i = 0; i < nu; i++) for (const j of [0, nw]) edge(P[i][j], P[i + 1][j], Q[i + 1][j], Q[i][j], P[i][j ? j - 1 : 1]);
  for (let j = 0; j < nw; j++) for (const i of [0, nu]) edge(P[i][j], P[i][j + 1], Q[i][j + 1], Q[i][j], P[i ? i - 1 : 1][j]);
  return shell.build();
}

/** A wheel with wire spokes, its axle along x. */
function spoked(r: number, tyre: number, spokes: number, seed: number, sides = 16): THREE.BufferGeometry {
  const kit = new Kit(new Dice(seed + 77)), rim = r - tyre * 2.1;
  for (let i = 0; i < spokes; i++) { const a = (i + .3) / spokes * Math.PI * 2, l = rim - .01; kit.tube(.0075, .0075, l, 3, INK.ironPale, { y: Math.sin(a) * l / 2, z: Math.cos(a) * l / 2, x: (i % 2 ? 1 : -1) * .012, rx: Math.PI / 2 - a, rz: 0 }, .1, true); }
  kit.tube(.03, .03, .1, 5, INK.iron, { rz: Math.PI / 2 }, 0, true);
  return join([kit.build(), turned([[rim, -tyre * .55, INK.chrome], [rim, tyre * .55, INK.rubber], [r - tyre * .5, tyre, INK.rubber], [r, 0, INK.rubber], [r - tyre * .5, -tyre, INK.rubber], [rim, -tyre * .55, INK.rubber]], sides)]);
}
/** A filled sack, `long` along x, sagging where it is not held, tied at one end. */
function sack(long: number, thick: number, seed: number, ink = INK.sack as string, sides = 7): THREE.BufferGeometry {
  const s = [-.49, -.36, -.1, .2, .4, .5], w = [.5, .95, 1, .97, .9, .28];
  const g = loft(s.map((t, i) => ({ at: [0, 0, t * long] as Pt, w: thick / 2 * w[i] * 1.12, h: thick / 2 * w[i] * .92 })), sides, (i, j) => mix(ink, INK.sackDark, .22 + .22 * noise3(i * 1.7 + seed, j * 1.3)), 2.3, p => {
    p.x += .05 * thick * noise3(p.z * 9, p.y * 8, seed) * 2; p.y += .1 * thick * noise3(p.x * 7, p.z * 8, seed + 5) - .1 * thick * Math.sin(p.z / long * Math.PI + Math.PI / 2);
  });
  return g.rotateY(Math.PI / 2);
}
/** A lamp's dead eye, looking along +Z. */
function deadLamp(kit: Kit, r: number, p: Pt, ink: THREE.ColorRepresentation, depth = .12): void {
  kit.tube(r * 1.1, r * .9, depth, 10, ink, { x: p[0], y: p[1], z: p[2] - depth / 2, rx: Math.PI / 2 }, 0, true); kit.ring(r, r * .17, INK.chrome, { x: p[0], y: p[1], z: p[2] }, [3, 12]);
  kit.add(new THREE.SphereGeometry(r * .95, 10, 3, 0, Math.PI * 2, 0, Math.PI / 2), mix(INK.glass, INK.chrome, .35), { x: p[0], y: p[1], z: p[2] - .005, sy: .45, rx: Math.PI / 2 }); kit.box(r * .28, r * 1.05, .006, INK.chalk, { x: p[0] - r * .3, y: p[1] + r * .1, z: p[2] + r * .42, rz: -.4 });
}

// -------------------------------------------------------------------------------------------------------------- the car
// A little round saloon of the kind that everybody had once. One skin from nose to tail: for each slice along it, how far the body
// reaches in each direction from its middle, and how far a wing does; whichever is further is the outside. So the wings
// swell out of it as they are pressed out of one sheet, and nothing is stuck on.
/** What is left of its paint: nobody could say any more what colour it was. */
const PAINT = '#6d7a72';
const AXLES = [1.185, -.915] as const, MIDDLE = .42, SILL = .27, HUB = .3, ARCH = .345, NOSE = 1.8, TAIL = -1.825;
const hullTop = through([[-1.85, .67], [-1.6, .81], [-1.3, .925], [-.95, .99], [0, .97], [.7, .96], [1.1, .93], [1.4, .895], [1.8, .83]]);
const hullWide = through([[-1.85, .45], [-1.4, .53], [-1.05, .58], [-.7, .635], [-.2, .665], [.35, .665], [.65, .66], [.9, .6], [1.2, .47], [1.8, .46]]);
const hullSquare = through([[-1.4, 2.3], [-.9, 3], [-.4, 4], [.6, 4], [.9, 3], [1.2, 2.3]]);
const roundEnd = (t: number, power: number): number => t <= 0 ? 1 : t >= 1 ? 0 : (1 - t ** power) ** (1 / power);
const endOf = (z: number): number => z > 1.2 ? roundEnd((z - 1.2) / (NOSE - 1.2), 2.5) : z < -1.25 ? roundEnd((-1.25 - z) / (-1.25 - TAIL), 2.3) : 1;
/** How far the body reaches at the angle `a` over level, `z` metres along. */
function hullReach(a: number, z: number): number {
  const e = Math.max(endOf(z), .012), n = hullSquare(z), up = Math.sin(a) >= 0 ? hullTop(z) - MIDDLE : .25;
  return e * (Math.abs(Math.cos(a) / hullWide(z)) ** n + Math.abs(Math.sin(a) / up) ** n) ** (-1 / n);
}
/** The same for its wings: 0 where that direction misses them. */
function wingReach(a: number, z: number): number {
  const front = z > .1, wide = front ? .215 * (z > 1.18 ? roundEnd((z - 1.18) / .55, 2.6) : lerp(1, .55, smooth((1.18 - z) / 1))) : .21 * (z > -.93 ? roundEnd((z + .93) / .62, 2.1) : roundEnd((-.93 - z) / .76, 2.4));
  const high = front ? .37 * (z > 1.18 ? roundEnd((z - 1.18) / .55, 2.6) : lerp(1, .3, smooth((1.18 - z) / .95))) : .4 * (z > -.93 ? roundEnd((z + .93) / .62, 2.1) : roundEnd((-.93 - z) / .76, 2.4));
  if (wide < .01 || high < .01) return 0;
  const x = front ? .5 : .508, c = Math.cos(a), s = Math.sin(a), b = s >= 0 ? high : .3, A = (c / wide) ** 2 + (s / b) ** 2, B = c * x / wide ** 2, C = (x / wide) ** 2 - 1, left = B * B - A * C;
  return left < 0 ? 0 : (B + Math.sqrt(left)) / A;
}
const softly = (a: number, b: number, k: number): number => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.max(a, b) + h * h * k * .25; };
const reach = (a: number, z: number): number => softly(hullReach(a, z), wingReach(a, z), .045);
/** The skin at the angle `a` on the left side. */
const onSkin = (a: number, z: number): V3 => { const r = reach(a, z); return v3(Math.cos(a) * r, MIDDLE + Math.sin(a) * r, z); };
/** ... and at the height `y`, counted from below, or at `x` across, counted from the top. */
function atHeight(y: number, z: number): number { let lo = -Math.PI / 2, hi = Math.PI / 2; for (let i = 0; i < 24; i++) { const a = (lo + hi) / 2; if (onSkin(a, z).y < y) lo = a; else hi = a; } return lo; }
function atWidth(x: number, z: number): number { let lo = .3, hi = Math.PI / 2; for (let i = 0; i < 24; i++) { const a = (lo + hi) / 2; if (onSkin(a, z).x > x) lo = a; else hi = a; } return hi; }
function skinNormal(a: number, z: number): V3 {
  const e = .012, zz = clamp(z, TAIL + .03, NOSE - .03), n = onSkin(a + e, zz).sub(onSkin(a - e, zz)).cross(onSkin(a, zz + e).sub(onSkin(a, zz - e))).normalize(), p = onSkin(a, zz);
  return n.dot(v3(p.x, p.y - MIDDLE, 0)) < 0 ? n.negate() : n;
}

function carBody(shell: Shell, paint: THREE.Color): void {
  const arch = (to: number): number[] => [9, 29, 53, 78, 102, 127, 151, 171].map(d => to + ARCH * Math.cos(d * Math.PI / 180));
  const z = [NOSE, NOSE - .014, 1.755, 1.69, 1.61, ...arch(AXLES[0]), .73, .63, .47, .28, .05, -.15, -.33, -.48, ...arch(AXLES[1]), -1.37, -1.49, -1.6, -1.7, -1.775, TAIL + .012, TAIL];
  const low = 6, all = 10;
  // For each slice, the angles of its corners: from its foot to the crease between wing and bonnet, and on to the ridge.
  const angles = z.map(at => {
    let foot = SILL + .1 * smooth((-1.3 - at) / .45) + .06 * smooth((at - 1.55) / .2); for (const w of AXLES) if (Math.abs(at - w) < ARCH) foot = HUB + Math.sqrt(ARCH ** 2 - (at - w) ** 2);
    const from = atHeight(foot, at), belt = at > .8 || at < -1.1 ? .72 : atHeight(.85, at);
    let crease = belt, most = 0; for (let a = 1.4; a > .05; a -= .02) { const out = wingReach(a, at) - hullReach(a, at); if (out > 0 && !most) crease = a; most = Math.max(most, out); }
    const mid = Math.max(from + .1, lerp(belt, crease, smooth((most - .005) / .05)));
    const spread = (a: number, b: number, n: number): number[] => { // even steps along the skin
      const p: V3[] = [], s = [0]; for (let i = 0; i <= 40; i++) { p.push(onSkin(lerp(a, b, i / 40), at)); if (i) s.push(s[i - 1] + p[i].distanceTo(p[i - 1])); }
      return Array.from({ length: n + 1 }, (_, i) => { const want = s[40] * i / n; let k = 0; while (k < 39 && s[k + 1] < want) k++; return lerp(a, b, (k + (want - s[k]) / Math.max(1e-6, s[k + 1] - s[k])) / 40); });
    };
    return [...spread(from, mid, low), ...spread(mid, Math.PI / 2, all - low).slice(1)];
  });
  for (const side of [1, -1]) shell.field(z.length - 1, all, (i, j) => { if (!i || i === z.length - 1) return v3(0, MIDDLE + .03, z[i]); const p = onSkin(angles[i][j], z[i]); if (j === all) p.x = 0; p.x *= side; return p; }, p => v3(0, .3, clamp(p.z, -1.2, 1.2)), () => paint);
  // Under each wing, its rolled edge, looking down and in.
  const dark = mix(PAINT, INK.ironDark, .75);
  for (const side of [1, -1]) for (const w of AXLES) for (let i = 0; i < 9; i++) {
    const at = (d: number, inward: number): V3 => { const a = d * Math.PI / 180, zz = w + ARCH * Math.cos(a), y = HUB + ARCH * Math.sin(a), p = onSkin(atHeight(y, zz), zz); return v3(side * (p.x - inward), p.y - inward * .1, zz); };
    const n = v3(0, -Math.sin((i * 18 + 18) * Math.PI / 180), -Math.cos((i * 18 + 18) * Math.PI / 180)), [a, b] = [9 + i * 18, 27 + i * 18];
    shell.quad(at(a, 0), at(b, 0), at(b, .12), at(a, .12), n, n, n, n, dark);
  }
}
/** A line on the skin, through places given as (height or width, along), laid a hair over it. */
function onBody(shell: Shell, line: readonly (readonly [number, number])[], wide: number, ink: THREE.Color, sides: readonly number[] = [1, -1], top = false, over = .009): void {
  // (short steps, or a straight piece of it would sink into the swell of the metal)
  const fine: [number, number][] = [[...line[0]]]; for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .17)); for (let k = 1; k <= n; k++) fine.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]); }
  const at = fine.map(([y, z]) => { const a = top ? atWidth(y, z) : atHeight(y, z); return { p: onSkin(a, z), n: skinNormal(a, z) }; });
  for (const side of sides) for (let i = 0; i + 1 < at.length; i++) {
    const [a, b] = [at[i], at[i + 1]], f = (q: V3): V3 => v3(q.x * side, q.y, q.z), way = (q: { p: V3; n: V3 }): V3 => _z.subVectors(b.p, a.p).cross(q.n).normalize().multiplyScalar(wide / 2).clone();
    const wa = way(a), wb = way(b), pa = a.p.clone().addScaledVector(a.n, over), pb = b.p.clone().addScaledVector(b.n, over);
    shell.quad(f(pa.clone().add(wa)), f(pb.clone().add(wb)), f(pb.clone().sub(wb)), f(pa.clone().sub(wa)), f(a.n), f(b.n), f(b.n), f(a.n), ink);
  }
}

// The cabin: rings from the belt to the ridge, each with its own reach to the side, to the front and to the back.
const RINGS = [[.82, .575, .85, -1.17], [.925, .572, .745, -1.03], [1.12, .54, .59, -.87], [1.31, .49, .41, -.67], [1.395, .435, .28, -.53], [1.45, .32, .1, -.35], [1.478, .0, -.02, -.22]] as const;
const ring = [0, 1, 2, 3].map(k => through(RINGS.map((r, i) => [i, r[k]] as const)));
/** `u`: 0 the middle of the windscreen, 1 its corner, 2 the corner behind, 3 the middle of the back; below 0 the right side. */
function onCabin(u: number, w: number): V3 {
  const side = u < 0 ? -1 : 1, q = Math.abs(u), [y, x, f, b] = ring.map(k => k(w)), n = 3.6, K = (.5) ** (1 / n), mid = (f + b) / 2, half = (f - b) / 2;
  const other = (t: number): number => (1 - Math.abs(t) ** n) ** (1 / n);
  const [px, pz] = q <= 1 ? [K * q, other(K * q)] : q <= 2 ? [other(K * (3 - 2 * q)), K * (3 - 2 * q)] : [K * (3 - q), -other(K * (3 - q))];
  return v3(side * px * x, y, mid + pz * half);
}
function cabinNormal(u: number, w: number): V3 {
  const e = .02, [u0, u1] = Math.abs(u) > 2.97 ? [u - Math.sign(u) * 2 * e, u] : [u - e, u + e], w1 = Math.min(w + e, 5.98), a = onCabin(u1, w1 - e).sub(onCabin(u0, w1 - e)), b = onCabin((u0 + u1) / 2, w1).sub(onCabin((u0 + u1) / 2, w1 - 2 * e)), n = a.cross(b).normalize(), p = onCabin(u, w);
  if (Math.abs(u) < .02 || Math.abs(u) > 2.98) { n.x = 0; n.normalize(); }
  return n.dot(v3(p.x, .15, p.z + .15)) < 0 ? n.negate() : n;
}
function carCabin(shell: Shell, paint: THREE.Color): void {
  const gone = new THREE.Color('#070808'), glass = mix(INK.glass, INK.dust, .22), pale = mix(INK.glass, INK.chrome, .5), low = 1, high = 3, tops: number[] = [];
  // Each window with its share of the pillars: outer edges, edges of the glass, its height, squares along its top.
  const panes: [number, number, number, number, number, number][] = [
    [-.985, .985, -.9, .9, 3, 1], [.985, 1.49, 1.05, 1.455, 1, 1], [1.49, 2.12, 1.525, 1.87, 1, 1], [2.12, 3.88, 2.42, 3.58, 2, 1], [3.88, 4.51, 4.13, 4.475, 1, 1], [4.51, 5.015, 4.545, 4.95, 1, 1]];
  const turn = (u: number): number => u > 3 ? u - 6 : u;
  // (two of the side windows are out; what there is of the others is blind with dirt, and the windscreen has a star in it)
  for (const [n, [u0, u1, g0, g1, more]] of panes.entries()) {
    const back = u0 > 2 && u1 < 4, w0 = back ? 1.45 : 1.12, w1 = back ? 2.72 : 2.86, ru = Math.min(.12, (g1 - g0) * .22), rw = .42, inner: [number, number][] = [], outer: [number, number][] = [];
    const corner = (gu: number, gw: number, su: number, sw: number, ou: number, ow: number, first: boolean): void => {
      const pts: [number, number, number, number][] = [[gu, gw - sw * rw, ou, sw < 0 ? 1.54 : 2.44], [gu - su * ru * .3, gw - sw * rw * .3, ou, ow], [gu - su * ru, gw, gu - su * ru, ow]];
      for (const [a, b, c, d] of first ? pts : pts.reverse()) { inner.push([a, b]); outer.push([c, d]); }
    };
    corner(g0, w0, -1, -1, u0, low, true); for (let i = 1; i <= more; i++) { const u = lerp(g0 + ru, g1 - ru, i / (more + 1)); inner.push([u, w0]); outer.push([u, low]); }
    corner(g1, w0, 1, -1, u1, low, false); corner(g1, w1, 1, 1, u1, high, true); for (let i = 1; i <= more; i++) { const u = lerp(g1 - ru, g0 + ru, i / (more + 1)); inner.push([u, w1]); outer.push([u, high]); }
    corner(g0, w1, -1, 1, u0, high, false);
    tops.push(u0, g0 + ru, ...Array.from({ length: more }, (_, i) => lerp(g0 + ru, g1 - ru, (i + 1) / (more + 1))), g1 - ru);
    const P = (q: [number, number]): V3 => onCabin(turn(q[0]), q[1]), N = (q: [number, number]): V3 => cabinNormal(turn(q[0]), q[1]), mid: [number, number] = [(g0 + g1) / 2, (w0 + w1) / 2], o = P(mid), no = N(mid), sunk = (q: [number, number]): V3 => { const under: [number, number] = [lerp(mid[0], q[0], 1.05), lerp(mid[1], q[1], 1.05)]; return P(under).addScaledVector(N(under), -.012); }; // (it runs on a little under its frame)
    for (let i = 0; i < inner.length; i++) {
      const j = (i + 1) % inner.length, [a, b, c, d] = [outer[i], outer[j], inner[j], inner[i]];
      shell.quad(P(a), P(b), P(c), P(d), N(a), N(b), N(c), N(d), paint);
      shell.tri(sunk(c), sunk(d), o.clone().addScaledVector(no, -.012), N(c), N(d), no, n === 1 || n === 4 ? gone : glass);
    }
    // One pale streak across it, as glass has it that stands against a sky; where it is out, a few teeth of it along the sill.
    if (n === 1 || n === 4) { for (let i = 0; i < 4; i++) { const a = lerp(g0 + ru, g1 - ru, (i + .1) / 4), b = lerp(g0 + ru, g1 - ru, (i + .8) / 4), top: [number, number] = [lerp(a, b, .3 + .4 * (i % 2)), w0 + [.5, .22, .34, .7][i]]; shell.tri(P([a, w0 + .02]), P([b, w0 + .02]), P(top), N([a, w0]), N([b, w0]), N(top), pale); } continue; }
    if (!n) for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + .3, far = .5 + .5 * ((i * 5) % 9) / 9, q = (r: number, w: number): [number, number] => [.36 + Math.cos(a + w) * r * .42, 2.0 + Math.sin(a + w) * r * .7], lift = (k: [number, number]): V3 => P(k).addScaledVector(N(k), .006), t = [q(.06, .5), q(.06, -.5), q(far, 0)]; shell.tri(lift(t[0]), lift(t[1]), lift(t[2]), N(t[0]), N(t[1]), N(t[2]), mix(INK.glass, INK.chrome, .8)); }
    const slant = (g1 - g0) * .2, at = lerp(g0, g1, .3), wide = Math.min(.13, (g1 - g0) * .16);
    for (const [from, much] of [[at, wide], [at + wide * 1.6, wide * .35]]) {
      const q: [number, number][] = [[from, w0 + .12], [from + much, w0 + .12], [from + much + slant, w1 - .12], [from + slant, w1 - .12]], half = (a: number, b: number): [number, number] => [(q[a][0] + q[b][0]) / 2, (q[a][1] + q[b][1]) / 2], [m0, m1] = [half(0, 3), half(1, 2)], lift = (k: [number, number]): V3 => P(k).addScaledVector(N(k), .004);
      shell.quad(lift(q[0]), lift(q[1]), lift(m1), lift(m0), N(q[0]), N(q[1]), N(m1), N(m0), pale); shell.quad(lift(m0), lift(m1), lift(q[2]), lift(q[3]), N(m0), N(m1), N(q[2]), N(q[3]), pale);
    }
  }
  // The roof over them and the sheet under them, with the same corners.
  const round = [...tops, tops[0] + 6], rows = [3, 3.6, 4.25, 5, 6], under = [0, 1];
  for (const list of [rows, under]) for (let i = 0; i + 1 < round.length; i++) for (let k = 0; k + 1 < list.length; k++) {
    const q: [number, number][] = [[round[i], list[k]], [round[i + 1], list[k]], [round[i + 1], list[k + 1]], [round[i], list[k + 1]]], P = q.map(a => onCabin(turn(a[0]), a[1])), N = q.map(a => a[1] === 6 ? v3(0, 1, 0) : cabinNormal(turn(a[0]), a[1]));
    shell.quad(P[0], P[1], P[2], P[3], N[0], N[1], N[2], N[3], paint);
  }
}

function carWheel(disc: string, cap: boolean): THREE.BufferGeometry {
  // The outside at x = 0, the axle running inward.
  const r = .3, t: string = INK.rubber;
  return turned([[.0, .03, cap ? INK.ironPale : INK.rust], [.08, .004, INK.ironDark], [.1, -.02, disc], [.185, -.012, INK.ironDark], [.2, .0, t], [r - .035, .012, t], [r, -.03, t], [r, -.13, t], [0, -.15, t]], 18);
}

function car(variant: number): GroveModel {
  const lit = variant === 1, dice = new Dice(variant * 977 + 41), shell = new Shell(), kit = new Kit(dice), solids: THREE.BufferGeometry[] = [], thin = new Shell(), glow = new Kit(dice);
  const paint = new THREE.Color(PAINT), seam = mix(PAINT, INK.ironDark, .85);
  carBody(shell, paint); carCabin(shell, paint);
  // Doors, both hung on the post between them; the bonnet; the lid over the engine with its slats.
  onBody(shell, [[.9, .63], [.72, .66], [.5, .64], [.31, .52]], .016, seam); onBody(shell, [[.9, -.09], [.6, -.09], [.3, -.09]], .016, seam); onBody(shell, [[.9, -.74], [.8, -.62], [.62, -.5], [.31, -.44]], .016, seam);
  onBody(shell, [[.33, .5], [.33, .2], [.33, -.1], [.33, -.4]], .012, seam);
  onBody(shell, [[.36, .84], [.35, 1.1], [.33, 1.32], [.27, 1.5], [.14, 1.62], [0, 1.66]], .014, seam, [1, -1], true);
  onBody(shell, [[.4, -1.12], [.38, -1.3], [.33, -1.5], [.24, -1.64], [0, -1.7]], .014, seam, [1, -1], true);
  for (let i = 0; i < 7; i++) { const z = -1.17 - i * .058; onBody(shell, [[.05, z], [.17, z - .004], [.29 - i * .008, z - .012]], .03, new THREE.Color(INK.ironDark), [1, -1], true, .006); onBody(shell, [[.05, z + .022], [.17, z + .018], [.29 - i * .008, z + .01]], .013, mix(PAINT, INK.rust, .5), [1, -1], true, .013); }
  // The mouth in front of the hind wheel that the engine breathes through.
  for (let i = 0; i < 5; i++) { const y = .43 + i * .062; onBody(shell, [[y, -.5 - .02 * i], [y, -.455 - .022 * i]], .034, new THREE.Color(INK.ironDark), [1, -1], false, .008); }
  const wheels: [number, number, number][] = [[1, AXLES[0], lit ? .34 : 0], [-1, AXLES[0], lit ? .34 : 0], [1, AXLES[1], 0], [-1, AXLES[1], 0]];
  wheels.forEach(([side, z, steer], i) => { const g = carWheel('#77786c', i === 3); if (side < 0) g.rotateY(Math.PI); solids.push(put(g, side * (i < 2 ? .635 : .645), HUB, z, steer)); });
  for (const z of AXLES) kit.box(.7, .42, .72, '#0c0d0d', { y: .44, z }); kit.box(1.14, .1, 1.2, '#0c0d0d', { y: .3, z: .1 }); kit.box(.7, .1, 2.9, '#0c0d0d', { y: .28 });
  // Bumpers, each with two horns.
  const bar = (z: number, d: number, skew: number): void => {
    const p = [-.66, -.5, -.25, 0, .25, .5, .66].map(x => [x, .36 + skew * (x + .6), z - d * (.3 * Math.abs(x) ** 2.4 + (Math.abs(x) > .6 ? .07 : 0))] as Pt);
    solids.push(put(pipe(p, .034, '#7d7f7c', 6), 0, 0, 0)); for (const s of [-1, 1]) kit.box(.05, .17, .06, '#7d7f7c', { x: s * .27, y: .38 + skew * (s * .27 + .6), z: z + d * .018 });
  };
  // (the front one has come off its left arm and hangs in the grass)
  bar(NOSE + .035, 1, lit ? -.22 : .18); bar(TAIL - .025, -1, 0);
  // Eyes.
  const eye: Pt = [.497, .61, 1.7];
  for (const s of [1, -1]) {
    const on = lit && s > 0, broken = lit && s < 0;
    kit.tube(.108, .1, .22, 12, paint, { x: s * eye[0], y: eye[1], z: eye[2] - .1, rx: Math.PI / 2 }, 0, true); kit.ring(.104, .019, '#7d7f7c', { x: s * eye[0], y: eye[1], z: eye[2] + .012 }, [4, 12]);
    if (on) { glow.ball(.096, '#ffe2b0', { x: s * eye[0], y: eye[1], z: eye[2], sz: .5 }, [10, 5]); glow.ball(.05, '#fff6dc', { x: s * eye[0], y: eye[1], z: eye[2] + .03, sz: .5 }, [8, 4]); }
    else if (broken) { kit.tube(.1, .1, .02, 12, '#0c0d0d', { x: s * eye[0], y: eye[1], z: eye[2] + .006, rx: Math.PI / 2 }); kit.tube(.02, .03, .03, 6, INK.rust, { x: s * eye[0], y: eye[1], z: eye[2] + .026, rx: Math.PI / 2 }, 0, true); for (const [a, big] of [[.3, 1.3], [1.15, .7], [3.5, 1.7], [4.4, .8]]) { kit.add(new THREE.ConeGeometry(.026 * big, .05 * big, 3), INK.chrome, { x: s * eye[0] + Math.cos(a) * .075, y: eye[1] + Math.sin(a) * .075, z: eye[2] + .022, rz: a + Math.PI / 2, sz: .2 }); } }
    else { kit.ball(.096, mix(INK.glass, INK.chrome, .35), { x: s * eye[0], y: eye[1], z: eye[2], sz: .5 }, [12, 6]); kit.box(.028, .1, .006, INK.chalk, { x: s * eye[0] - .03, y: eye[1] + .01, z: eye[2] + .046, rz: -.4, rx: -.05 }); }
    // A little lamp behind, unlit amber; handles; the arm of a wiper.
    kit.ball(.045, '#6f4a24', { x: s * .53, y: .56, z: -1.6, sz: .6 }, [8, 5]);
    for (const [y, z] of [[.775, .52], [.775, -.55]]) { const p = onSkin(atHeight(y, z), z); kit.box(.03, .03, .14, INK.ironPale, { x: s * (p.x + .022), y, z }); }
    if (s < 0) { const a = onCabin(-.06, 1.1), b = onCabin(.38, 1.75); solids.push(pipe([[a.x, a.y, a.z + .02], [b.x, b.y, b.z + .025]], .009, INK.ironDark, 3)); }
  }
  solids.push(shell.build(), kit.build());
  const body = weather(join(solids), variant + 1, .75, .7, .6, 1.75);

  // Leaves on the roof and the bonnet and in the gutter of the windscreen; a creeper that has found the wheel.
  const spots: { p: V3; n: V3 }[] = [];
  for (let i = 0; i < 13; i++) { const u = dice.range(-2.9, 2.9), w = dice.range(4.1, 5.6); spots.push({ p: onCabin(u, w), n: cabinNormal(u, w) }); }
  for (let i = 0; i < 7; i++) { const z = i < 4 ? dice.range(.88, 1.4) : dice.range(-1.5, -1.12), x = dice.range(.03, .34), a = atWidth(x, z), s = dice.sign(), p = onSkin(a, z), n = skinNormal(a, z); p.x *= s; n.x *= s; spots.push({ p, n }); }
  fallen(spots, variant + 3, thin);
  const more: THREE.BufferGeometry[] = [], s = lit ? -1 : 1;
  creeper([[s * .93, .02, 1.52], [s * .8, .06, 1.38], [s * .74, .24, 1.42], [s * .73, .5, 1.36], [s * .76, .68, 1.22], [s * .72, .8, 1.02]], .02, 11, variant + 7, more, thin);
  creeper([[s * .9, .02, .8], [s * .77, .1, .98], [s * .7, .3, .96], [s * .73, .42, 1.12], [s * .72, .24, 1.25]], .017, 8, variant + 17, more, thin, .13);
  creeper([[s * .9, .02, -1.35], [s * .78, .12, -1.2], [s * .73, .34, -1.12], [s * .76, .64, -1.04], [s * .74, .82, -.8]], .018, 8, variant + 27, more, thin, .14);
  // One has gone over the bonnet, another is on its way across the roof.
  const lid = (x: number, z: number): Pt => { const p = onSkin(atWidth(Math.abs(x), z), z); return [Math.sign(x) * p.x, p.y + .015, z]; }, roof = (u: number, w: number): Pt => { const p = onCabin(u, w); return [p.x, p.y + .012, p.z]; };
  creeper([lid(s * .6, 1.3), lid(s * .5, 1.2), lid(s * .33, 1.12), lid(s * .12, 1.2), lid(-s * .1, 1.05), lid(-s * .3, .95)], .016, 10, variant + 37, more, thin, .15); creeper([roof(s * 1.98, .6), roof(s * 1.98, 2), roof(s * 1.96, 3.3), roof(s * 1.9, 4.4), roof(s * 1.6, 5.4), roof(-s * 1.2, 5.3), roof(-s * .9, 4.3)], .016, 13, variant + 47, more, thin, .15);
  const model: GroveModel = { geometry: join([body, ...more]), leaf: stir(thin, .02) };
  if (lit) { model.glow = glow.build(); model.lamps = [{ at: [eye[0] * GROWN, .5, eye[2] * GROWN + 2.2], colour: '#ffe2b0', power: 9, reach: 26 }]; }
  // (its tyres went flat long ago, and it has sunk, to one side more than to the other)
  for (const g of [model.geometry, model.leaf, model.glow]) if (g) put(g, 0, -.085, 0, 0, 1, .012, lit ? .025 : .05);
  return grown(model);
}

// ----------------------------------------------------------------------------------------------------------- the trailer
/** What the trees of the plantation were served with: a flat bed on two car wheels, a bar to pull it by. One wheel is off and lies beside
 * it, so that it stands on that corner; most of its side boards are down. */
function trailer(): GroveModel {
  const dice = new Dice(83), kit = new Kit(dice), solids: THREE.BufferGeometry[] = [], loose = new Kit(dice), thin = new Shell(), grey = mix(INK.timber, '#8a867a', .5), dark = mix(INK.timberDark, INK.ironDark, .3), rust = mix(INK.iron, INK.rust, .4), BED = .66, R = .36;
  for (let i = 0; i < 8; i++) if (i !== 5) kit.box(.2, .05, i === 2 ? 2.1 : 3.1 + .1 * noise3(i * 1.7, 3), grey, { x: -.77 + i * .22, y: BED, z: i === 2 ? .5 : .02 * i }, .2);
  for (const s of [-1, 1]) kit.box(.09, .13, 3.15, rust, { x: s * .62, y: BED - .09 }); for (const z of [-1.45, -.2, 1.45]) kit.box(1.72, .1, .08, rust, { y: BED - .08, z });
  // The bar runs forward from the frame to a ring, and a leg that no longer reaches the ground.
  for (const s of [-1, 1]) solids.push(pipe([[s * .6, BED - .1, 1.5], [s * .06, BED - .14, 2.55]], .035, rust, 4)); kit.ring(.07, .024, rust, { y: BED - .14, z: 2.63, rx: Math.PI / 2 }, [4, 9]); kit.box(.05, .34, .05, rust, { y: BED - .28, z: 2.3 });
  // Posts, and the boards that are still on them: all along one side, one at the back, none in front.
  for (const s of [-1, 1]) for (const z of [-1.48, -.5, .5, 1.48]) if (s < 0 || z !== .5) kit.box(.05, .62, .05, dark, { x: s * .86, y: BED + .28, z, rz: s * -.03 });
  for (const y of [.16, .42]) kit.box(.035, .2, y > .3 ? 2.0 : 3.1, grey, { x: -.895, y: BED + y, z: y > .3 ? -.52 : 0 }, .15); kit.box(1.72, .2, .035, grey, { y: BED + .16, z: -1.52 }, .15); kit.box(.035, .2, 1.05, grey, { x: .89, y: BED + .16, z: -1.0 }, .15);
  const wheel = (): THREE.BufferGeometry => turned([[0, .05, INK.ironDark], [.06, .045, INK.rust], [.13, .0, '#6d6a5c'], [.2, .03, INK.rubber], [.24, .055, INK.rubber], [.33, .06, '#2b2a27'], [R, .03, INK.rubber], [R, -.09, '#2b2a27'], [.33, -.12, INK.rubber], [0, -.1, INK.rubber]], 15);
  kit.tube(.045, .045, 1.75, 6, INK.ironDark, { y: R, rz: Math.PI / 2 }); const on = wheel(); on.rotateY(Math.PI); solids.push(put(on, -.98, R, 0), kit.build());
  // (it leans over to where the wheel is missing, and a little forward on to its bar)
  const body = put(weather(join(solids), 44, .6, .6, .45, 1.3), 0, -.1, 0, 0, 1, .075, -.17);
  // Beside it: the wheel, two boards, and the tins that were on it.
  const down: THREE.BufferGeometry[] = [put(wheel(), 1.42, .13, .3, 0, 1, .1, Math.PI / 2 - .08)]; loose.box(.2, .035, 1.9, grey, { x: 1.15, y: .06, z: -.95, ry: .35, rz: .04 }, .1); loose.box(.2, .035, 1.4, grey, { x: 1.5, y: .1, z: -.7, ry: -.5, rx: .06 }, .1);
  for (const [x, z, ry] of [[-.3, -.6, .4], [.12, -.95, 1.3]]) { const q = new THREE.Vector3(x, BED + .025, z); down.push(put(turned([[0, .17, '#565b59'], [.11, .16, INK.ironPale], [.13, .12, '#6d726f'], [.13, -.16, '#565b59'], [0, -.16, INK.ironDark]], 9).rotateZ(Math.PI / 2), q.x, q.y - .02 - x * .17, q.z, ry, 1, .1, .1)); } down.push(loose.build());
  const more: THREE.BufferGeometry[] = [weather(join(down), 45, .5, .6, .3, 1.2)];
  creeper([[-1.3, .02, .5], [-1.12, .1, .3], [-1.1, .42, .2], [-1.02, .82, .35], [-.98, 1.05, .8], [-.9, 1.16, 1.2]], .018, 13, 51, more, thin, .15); creeper([[.3, .02, 2.9], [.1, .1, 2.7], [.0, .38, 2.5], [.15, .5, 2.1], [.35, .58, 1.6], [.1, .68, 1.2], [-.2, .72, .7]], .016, 15, 52, more, thin, .14); creeper([[1.2, .02, -1.7], [1.0, .2, -1.6], [.9, .5, -1.5], [.6, .62, -1.3]], .015, 8, 53, more, thin, .13);
  fallen(Array.from({ length: 12 }, () => { const x = dice.range(-.7, .7); return { p: v3(x, BED - .05 - x * .17, dice.range(-1.3, 1.3)), n: v3(.17, 1, 0).normalize() }; }), 12, thin);
  return grown({ geometry: join([body, ...more]), leaf: stir(thin, .02) });
}

// ------------------------------------------------------------------------------------------------------------- the moped
/** 0: on its stand. 1: what others have left of it: its hind wheel is gone, and it lies back on the bare fork. */
function moped(variant: number): GroveModel {
  const stripped = variant === 1, dice = new Dice(variant * 37 + 611), kit = new Kit(dice), fore = new Kit(dice), solids: THREE.BufferGeometry[] = [], front: THREE.BufferGeometry[] = [], thin = new Shell();
  const blue = mix(INK.plasterBlue, INK.iron, .5), white = mix(INK.chalk, INK.stoneDark, .5), r = .27, steel: string = INK.chrome;
  // One pressed body from the head down under the feet and up over the hind wheel.
  const at = (z: number, y: number, w: number, h: number): { at: Pt; w: number; h: number } => ({ at: [0, y, z], w, h });
  solids.push(loft([at(.45, .8, .05, .05), at(.405, .68, .06, .065), at(.29, .51, .07, .07), at(.1, .42, .085, .075), at(-.1, .47, .105, .1), at(-.3, .57, .125, .115), at(-.55, .6, .12, .095), ...(stripped ? [] : [at(-.77, .54, .1, .07)]), at(-.9, .43, .085, .035), at(-.96, .33, .075, .02)], 8, blue, 2.6));
  if (!stripped) solids.push(put(spoked(r, .042, 7, 1 + variant, 16), 0, r, -.58)); else for (const s of [-1, 1]) solids.push(pipe([[s * .07, .3, -.12], [s * .08, .27, -.6]], .018, INK.iron, 4));
  // The white shield before the knees, bent back at its sides.
  for (const s of [-1, 1]) solids.push(panel(2, 4, (u, w) => { const x = lerp(.03, .1 + .175 * Math.sin(Math.min(1, w * 1.25) * 1.75) - .06 * w * w, u), y = lerp(.83, .22, w), z = lerp(.5, .2, w ** .8) + .05 * Math.sin(w * 3.1) - 1.5 * x * x - (w > .8 ? (w - .8) * .5 : 0); return v3(s * x, y, z); }, v3(s * .1, .5, -.4), .014, white));
  // Engine lying forward, foot bar, pipe, chain case.
  if (stripped) kit.box(.2, .19, .27, INK.iron, { y: .27, z: -.02 }); else kit.block(.22, .2, .28, .04, INK.iron, { y: .27, z: -.02 }); kit.tube(.062, .07, .2, 8, INK.ironPale, { y: .29, z: .19, rx: Math.PI / 2 }); if (!stripped) for (const z of [.18, .25]) kit.tube(.085, .085, .014, 6, INK.iron, { y: .29, z, rx: Math.PI / 2 });
  solids.push(pipe([[-.3, .19, 0], [.3, .19, 0]], .014, INK.ironDark, 4)); for (const s of [-1, 1]) kit.box(.12, .035, .045, INK.rubber, { x: s * .25, y: .19 });
  solids.push(pipe([[-.05, .24, .27], [-.12, .16, .18], [-.14, .16, -.1]], .02, steel, stripped ? 4 : 5)); if (!stripped) solids.push(sweep([[-.14, .16, -.1, .025], [-.145, .18, -.24, .042], [-.15, .235, -.78, .04], [-.15, .245, -.86, .022]].map(([x, y, z, q]) => ({ at: v3(x, y, z), radius: q })), 7, steel));
  if (!stripped) { kit.add(plate([[.02, .22], [-.1, .2], [-.58, .2], [-.66, .27], [-.58, .34], [-.1, .33], [.02, .31]], .04), blue, { x: .11 }); for (const s of [-1, 1]) solids.push(pipe([[s * .13, .27, -.6], [s * .13, .58, -.44]], .024, steel, 5)); }
  // Seat and rack.
  solids.push(loft([at(.05, .69, .075, .035), at(-.04, .72, .11, .05), at(-.22, .72, .13, .05), at(-.38, .735, .13, .055), at(-.45, .74, .1, .04)], 7, mix(INK.rubber, INK.barkDark, .5), 2.6));
  if (!stripped) for (const s of [-1, 1]) solids.push(pipe([[s * .1, .7, -.42], [s * .12, .72, -.55], [s * .12, .72, -.88], [0, .73, -.93]], .013, steel, 4)); for (const z of stripped ? [-.84] : [-.62, -.78]) solids.push(pipe([[-.12, .725, z], [.12, .725, z]], .01, steel, 3));
  kit.box(.09, .07, .05, '#7a4f26', { y: .5, z: -.9, rx: .5 });
  for (const s of [-1, 1]) solids.push(pipe([[s * .07, .2, -.08], [s * .16, .01, -.16]], .015, INK.ironDark, 4));
  // Everything that turns with the bars.
  front.push(put(spoked(r, .042, 7, 5 + variant), 0, r, .6), strap(arc(r, .6, r + .045, -12, 158, 6), .14, .02, blue));
  for (const s of [-1, 1]) {
    front.push(pipe([[s * .055, .78, .46], [s * .075, .5, .55], [s * .08, .3, .63]], .026, blue, 5), pipe([[s * .08, .28, .64], [s * .07, .27, .59]], .02, steel, 4));
    front.push(pipe([[s * .02, .95, .4], [s * .14, 1.0, .37], [s * .3, .97, .26]], .016, steel, 4)); if (s > 0 || !stripped) front.push(pipe([[s * .19, .995, .35], [s * .215, 1.13, .36]], .008, steel, 3));
    fore.tube(.024, .024, .12, 5, INK.rubber, { x: s * .27, y: .98, z: .28, rz: Math.PI / 2, ry: s * .6 }); if (s > 0 || !stripped) fore.tube(.062, .05, .02, stripped ? 7 : 9, steel, { x: s * .225, y: 1.17, z: .35, rx: -Math.PI / 2, rz: s * -.2 }); if (!stripped) fore.box(.13, .014, .02, steel, { x: s * .24, y: .965, z: .36, ry: s * .5 });
  }
  front.push(loft([at(.28, .95, .05, .03), at(.35, .955, .085, .06), at(.43, .94, .085, .075), at(.48, .935, .08, .075)], 8, blue)); deadLamp(fore, .072, [0, .935, .5], blue, .05);
  front.push(fore.build()); const turning = join(front).translate(0, 0, -.47).rotateY(stripped ? -.12 : .42).translate(0, 0, .47);
  solids.push(kit.build(), turning);
  const body = weather(join(solids), 30 + variant, .5, .5, .3, stripped ? 1.7 : 1.2), more: THREE.BufferGeometry[] = [];
  // (without its wheel it has gone down at the back, and over to the side it leans on)
  if (stripped) put(body, 0, -.1, 0, 0, 1, -.27, .3); else put(body, 0, .012, 0, 0, 1, 0, -.12);
  const s = stripped ? -1 : 1; if (stripped) { creeper([[-.6, .02, .1], [-.42, .1, -.05], [-.3, .4, -.1], [-.2, .62, -.3], [-.05, .5, -.7]], .015, 11, 43, more, thin, .13); creeper([[-.34, .02, .98], [-.12, .12, .92], [-.12, .4, .86], [-.18, .55, .62], [-.2, .74, .48]], .014, 9, 44, more, thin, .12); } else creeper([[s * .22, .02, .9], [s * .13, .05, .78], [s * .09, .25, .78], [s * .05, .5, .72], [s * .1, .62, .6]], .015, 8, 41, more, thin, .12);
  if (!stripped) fallen([{ p: v3(.1, .775, -.2), n: v3(-.1, 1, 0).normalize() }, { p: v3(.1, .73, -.7), n: v3(0, 1, 0) }], 4, thin, .13);
  return grown({ geometry: join([body, ...more]), leaf: stir(thin, .02) });
}

// -------------------------------------------------------------------------------------------------------------- the jeep
/** A farmer's open car, high on its wheels. */
function jeep(): GroveModel {
  const dice = new Dice(151), kit = new Kit(dice), solids: THREE.BufferGeometry[] = [], thin = new Shell(), olive = mix(INK.concrete, INK.iron, .5), light = mix(INK.concrete, INK.iron, .3), deep = mix(INK.iron, INK.ironDark, .4), dark = '#0f110d', seat = mix(INK.canvasDark, INK.iron, .3);
  const F = 1.1, B = -1.06, R = .43, H = .36, turn = (z: number, a0: number, a1: number): [number, number][] => Array.from({ length: 6 }, (_, i) => { const a = lerp(a0, a1, i / 5) * Math.PI / 180; return [z + R * Math.cos(a), H + .06 + R * Math.sin(a)]; });
  // Each side one plate, cut round the wheels and dipped where one steps in.
  const side: [number, number][] = [[1.67, .52], [1.69, .86], [1.62, .93], [.62, .97], [.5, 1.0], [.4, .98], [.33, .74], [.24, .64], [-.24, .64], [-.34, .74], [-.41, .93], [-1.62, .93], [-1.69, .86], [-1.67, .5], ...turn(B, 175, 5), ...turn(F, 175, 5)];
  for (const s of [-1, 1]) { kit.add(plate(side.slice().reverse(), .05, .012), olive, { x: s * .785 }, .03); }
  // Bonnet, wings, the face with its level slots.
  kit.block(1.02, .1, 1.16, .035, light, { y: .99, z: 1.08, rx: .025 }, .02); kit.block(1.6, .05, 1.18, .02, olive, { y: .93, z: 1.1 }); kit.block(1.56, .46, .06, .025, olive, { y: .72, z: 1.67 });
  for (let i = 0; i < 6; i++) { const y = .565 + i * .058; kit.box(.62, .03, .012, dark, { y, z: 1.703 }); kit.box(.64, .012, .022, light, { y: y - .021, z: 1.706 }); }
  for (const s of [-1, 1]) { deadLamp(kit, .1, [s * .535, .79, 1.715], olive, .06); kit.tube(.04, .04, .03, 8, INK.ironDark, { x: s * .535, y: .62, z: 1.71, rx: Math.PI / 2 }); kit.box(.05, .12, .1, INK.ironDark, { x: s * .4, y: .47, z: 1.83 }); solids.push(pipe([[s * .36, .47, 1.82], [s * .36, .55, 1.9], [s * .44, .55, 1.9], [s * .44, .47, 1.82]], .014, INK.iron, 3)); kit.box(.05, .05, .03, INK.ironDark, { x: s * .49, y: 1.03, z: 1.35 }); }
  kit.block(1.56, .13, .08, .025, deep, { y: .47, z: 1.77 });
  // The dark under it and between its wheels.
  kit.box(1.0, .5, 1.0, dark, { y: .62, z: 1.12 }); kit.box(1.5, .06, 2.0, dark, { y: .5, z: -.7 }); kit.box(1.5, .06, .8, dark, { y: .5, z: .2 }); kit.box(.5, .16, 3.1, dark, { y: .4 }); for (const z of [F, B]) kit.tube(.05, .05, 1.3, 6, INK.ironDark, { y: H, z, rz: Math.PI / 2 });
  // The tub: dashboard, boxes over the hind wheels, tailboard.
  kit.block(1.5, .3, .06, .02, olive, { y: .87, z: .5 }); kit.box(.34, .13, .02, INK.ironDark, { x: .36, y: .88, z: .462 }); kit.box(1.5, .05, .1, light, { y: 1.02, z: .52 }); kit.block(1.56, .46, .05, .02, olive, { y: .72, z: -1.67 }); for (const s of [-1, 1]) kit.box(.26, .36, .94, deep, { x: s * .64, y: .7, z: B });
  // Windscreen, upright in its frame.
  const lean = -.16, up = (x: number, y: number, w: number, h: number, ink: THREE.ColorRepresentation, t = .045, z = 0): void => { kit.box(w, h, t, ink, { x, y: 1.03 + y * Math.cos(lean), z: .54 + y * Math.sin(lean) + z, rx: lean }); };
  up(0, .025, 1.42, .06, olive); up(0, .47, 1.42, .06, olive); up(0, .25, .05, .42, olive); for (const s of [-1, 1]) { up(s * .685, .25, .06, .48, olive); up(s * .35, .25, .62, .4, INK.glass, .014); for (const [x, w] of [[-.08, .07], [.03, .025]]) kit.box(w, .36, .004, mix(INK.glass, INK.chrome, .55), { x: s * .35 + x, y: 1.03 + .25, z: .54 - .04 + .0145, rx: lean, rz: -.3 }); solids.push(pipe([[s * .5, 1.12, .575], [s * .26, 1.17, .57]], .009, INK.ironDark, 3)); }
  // Wheel, seats of canvas, bench behind.
  kit.ring(.19, .017, INK.ironDark, { x: .36, y: 1.04, z: .23, rx: -.95 }, [4, 14]); solids.push(pipe([[.36, 1.03, .24], [.36, .72, .48]], .02, INK.ironDark, 4)); kit.box(.36, .02, .03, INK.ironDark, { x: .36, y: 1.035, z: .235, rx: -.95 });
  solids.push(pipe([[0, .55, .18], [.02, .84, .06]], .013, INK.ironDark, 4)); kit.ball(.03, INK.rubber, { x: .02, y: .86, z: .055 }, [6, 4]);
  for (const s of [-1, 1]) { kit.block(.46, .11, .46, .035, seat, { x: s * .36, y: .72, z: -.1, rx: -.06 }, .05); kit.block(.44, .5, .09, .035, seat, { x: s * .36, y: .98, z: -.36, rx: -.2 }, .05); solids.push(pipe([[s * .36 - .24, .6, -.3], [s * .36 - .24, 1.18, -.42], [s * .36 - .18, 1.25, -.44], [s * .36 + .18, 1.25, -.44], [s * .36 + .24, 1.18, -.42], [s * .36 + .24, .6, -.3]], .015, deep, 3)); }
  kit.block(.92, .1, .42, .035, seat, { y: .78, z: -1.12 }, .05); kit.block(.92, .4, .08, .03, seat, { y: 1.0, z: -1.38, rx: -.14 }, .05);
  // The hoops of the roof, folded down behind, its canvas rolled about them.
  solids.push(pipe([[-.76, .94, -1.1], [-.77, 1.06, -1.52], [-.7, 1.1, -1.66], [.7, 1.1, -1.66], [.77, 1.06, -1.52], [.76, .94, -1.1]], .02, deep, 4)); solids.push(put(sack(1.36, .17, 3, INK.canvasDark), 0, 1.12, -1.62));
  // Spare wheel, can, spade.
  const tyre = (): THREE.BufferGeometry => turned([[0, .05, INK.ironDark], [.06, .045, olive.getStyle()], [.13, .0, deep.getStyle()], [.2, .03, INK.rubber], [.24, .055, INK.rubber], [.33, .06, '#2b2a27'], [.36, .03, INK.rubber], [.36, -.09, '#2b2a27'], [.33, -.12, INK.rubber], [0, -.1, INK.rubber]], 18);

  for (const s of [-1, 1]) for (const z of [F, B]) { const g = tyre(); if (s < 0) g.rotateY(Math.PI); solids.push(put(g, s * .72, H, z, z > 0 ? -.2 : 0)); }
  solids.push(put(tyre(), -.34, .86, -1.79, Math.PI / 2)); kit.box(.3, .2, .08, INK.ironDark, { x: -.34, y: .86, z: -1.72 });
  const can = { x: .42, y: .8, z: -1.79 }; kit.block(.35, .44, .16, .03, light, can, .04); for (const q of [-.1, .02, .14]) kit.box(.26, .03, .014, deep, { ...can, y: can.y + q, z: can.z - .084 }); for (const q of [-.09, 0, .09]) kit.box(.022, .05, .12, light, { x: can.x + q, y: 1.04, z: can.z }); kit.box(.21, .02, .13, light, { x: can.x, y: 1.065, z: can.z }); kit.box(.4, .05, .19, deep, { ...can, y: .72 });
  solids.push(pipe([[.83, .86, -.55], [.83, .84, -1.3]], .017, INK.timberPale, 4)); kit.add(plate([[-1.3, .76], [-1.52, .77], [-1.58, .84], [-1.52, .91], [-1.3, .92]], .02), INK.iron, { x: .83 });
  solids.push(kit.build());
  const body = weather(join(solids), 61, .7, .65, .55, 1.3), more: THREE.BufferGeometry[] = [];
  creeper([[-1.0, .02, 1.5], [-.9, .08, 1.36], [-.86, .4, 1.4], [-.87, .7, 1.25], [-.84, .97, 1.1], [-.6, 1.0, .95], [-.4, 1.06, .85]], .02, 13, 61, more, thin); creeper([[.98, .02, -1.5], [.89, .1, -1.36], [.86, .4, -1.3], [.86, .7, -1.2], [.84, .97, -1.0]], .018, 9, 62, more, thin, .14);
  fallen([...Array.from({ length: 7 }, () => ({ p: v3(dice.range(-.45, .45), 1.045, dice.range(.6, 1.6)), n: v3(0, 1, .03).normalize() })), { p: v3(.4, .785, -.05), n: v3(0, 1, 0) }, { p: v3(-.3, .785, -.1), n: v3(0, 1, 0) }, { p: v3(.2, .84, -1.1), n: v3(0, 1, 0) }], 15, thin);
  return grown({ geometry: join([body, ...more]), leaf: stir(thin, .02) });
}

// ----------------------------------------------------------------------------------------------------------- the bicycle
/** 0: it leans on the stick that somebody put under its saddle. 1: it lies in the grass, one wheel up. */
function bicycle(variant: number): GroveModel {
  const lying = variant === 1, dice = new Dice(271 + variant), kit = new Kit(dice), solids: THREE.BufferGeometry[] = [], thin = new Shell(), r = .34, black = mix(INK.ironDark, INK.rust, .25), steel = '#75777a';
  solids.push(put(spoked(r, .03, lying ? 11 : 12, 2), 0, r, -.52), put(spoked(r, .03, 12, 3), .0, r, .58, lying ? -.5 : .14)); for (const z of lying ? [-.52] : [-.52, .58]) solids.push(strap(arc(r, z, r + .045, z > 0 ? 10 : 20, z > 0 ? 170 : 185, 7), .06, .012, black));
  const tube = (p: Pt[], t = .02, ink: THREE.ColorRepresentation = black, sides = 5): void => { solids.push(pipe(p, t, ink, sides)); };
  tube([[0, .82, .38], [0, .3, -.06]]); tube([[0, .8, .37], [0, .84, -.2]]); tube([[0, .3, -.06], [0, .92, -.22]]); for (const s of [-1, 1]) { tube([[s * .04, .3, -.06], [s * .05, .34, -.52], [0, .8, -.2]], .013, black, 4); tube([[s * .03, .74, .4], [s * .045, .5, .5], [s * .045, .34, .58]], .015, steel, 4); }
  tube([[0, .72, .4], [0, 1.02, .33]]); tube([[-.3, .98, .16], [-.24, 1.03, .3], [0, 1.03, .34], [.24, 1.03, .3], [.3, .98, .16]], .016, steel); for (const s of [-1, 1]) kit.tube(.024, .024, .12, 5, INK.rubber, { x: s * .3, y: .97, z: .12, rx: Math.PI / 2 - .2 });
  kit.tube(.09, .09, .014, 12, steel, { x: -.04, y: .3, z: -.06, rz: Math.PI / 2 }); for (const s of [-1, 1]) { kit.box(.016, .17, .024, steel, { x: s * .06, y: .3 + s * .075, z: -.06 + s * .03, rx: .4 }); kit.box(.085, .022, .05, INK.rubber, { x: s * .11, y: .3 + s * .15, z: -.06 + s * .06 }); }
  solids.push(loft([{ at: [0, .95, -.36], w: .1, h: .035 }, { at: [0, .96, -.27], w: .11, h: .04 }, { at: [0, .945, -.15], w: .05, h: .032 }, { at: [0, .94, -.07], w: .026, h: .024 }], 7, mix(INK.barkDark, INK.timberDark, .4)));
  // A carrier behind the saddle, and a chain that has come off.
  for (const s of [-1, 1]) tube([[s * .05, .34, -.52], [s * .07, .74, -.6]], .009, steel, 3); for (const x of [-.07, 0, .07]) tube([[x, .75, -.32], [x, .75, -.82]], .009, steel, 3); tube([[-.045, .39, -.06], [-.045, .22, -.2], [-.045, .1, -.3], [-.045, .2, -.44], [-.045, .36, -.52]], .008, INK.rust, 3);
  solids.push(kit.build()); const body = weather(join(solids), 77 + variant, .4, .5, .4, 1.6), more: THREE.BufferGeometry[] = [];
  if (lying) { put(body, .5, .05, 0, 0, 1, .05, 1.38); creeper([[.5, .02, .9], [.2, .1, .7], [-.1, .2, .55], [-.3, .12, .3], [-.5, .06, .1]], .014, 11, 72, more, thin, .13); creeper([[.6, .02, -.8], [.3, .12, -.6], [.1, .1, -.4], [-.2, .14, -.2]], .014, 9, 73, more, thin, .13); }
  else { put(body, 0, .0, 0, 0, 1, 0, .13); more.push(pipe([[-.72, -.03, -.1], [-.42, .45, -.13], [-.14, .92, -.18]], .024, INK.timberPale, 5)); creeper([[.35, .02, .92], [.12, .06, .85], [.05, .3, .92], [-.02, .6, .8], [-.06, .9, .5], [-.1, .86, .1]], .014, 12, 71, more, thin, .12); creeper([[.3, .02, -.9], [.08, .1, -.8], [.02, .4, -.84], [-.06, .7, -.7]], .013, 7, 74, more, thin, .12); }
  return grown({ geometry: join([body, ...more]), leaf: stir(thin, .02) });
}

export const GROVE_VEHICLES: Record<string, GroveModelSpec> = {
  grovecar: { label: 'Old car, a wreck (dead, one lamp on)', variants: 2, size: [1.94, 1.86, 4.35], build: car },
  grovetrailer: { label: 'Farm trailer, one wheel off', variants: 1, size: [2.9, 1.5, 5.1], build: trailer },
  grovemoped: { label: 'Moped (on its stand, stripped)', variants: 2, size: [.75, 1.5, 2.2], build: moped },
  grovejeep: { label: 'Open car, high on its wheels', variants: 1, size: [2.3, 1.86, 4.37], build: jeep },
  grovebicycle: { label: 'Bicycle (on its stick, lying)', variants: 2, size: [.85, 1.25, 2], build: bicycle },
};

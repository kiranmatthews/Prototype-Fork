import * as THREE from 'three';
import { bundleGeometry, TALL } from './bundle';
import { Dice, INK, Kit, clamp, contact, fbm, join, lerp, noise3, put, smooth, sway, sweep, type GroveModel, type GroveModelSpec } from './model';

// WHAT CAME FROM THE AIR, THE BRIDGE, AND THE WAY OUT.
//
//   groveload, groveparachute   a pallet of ordinary bundles under a net, and what it came down by, torn in the trees over it
//   grovetruss, rail, pier      the old railway bridge into the town: a riveted bow of steel, iron parapets, brick in black water
//   grovebird, groverotor       a twin-rotor transport, its tail to the player and its ramp down: a black shape with one warm hole
//   groveflarepot, grovemarker  the tins that mark a landing ground
//
// The load is four bundles of the size every other bundle has, and nothing is written on it.

type V = THREE.Vector3;
const v = (x: number, y: number, z: number): V => new THREE.Vector3(x, y, z);
const c0 = new THREE.Color(), d = new THREE.Color();
const mix = (a: string, b: string, k: number, times = 1): THREE.Color => new THREE.Color(a).lerp(d.set(b), clamp(k, 0, 1)).multiplyScalar(times);

interface Skin {
  /** Colours a corner: where it is, the cell it belongs to (along, round), and which way the skin faces there. */
  paint(p: V, c: THREE.Color, i: number, j: number, n: V): void;
  /** Round: the last point of a ring is joined to its first. */
  round?: boolean;
  /** Seen from within: a cabin. */
  inward?: boolean;
  /** Every cell faces its own way. */
  flat?: boolean;
  /** Cells that are there at all. */
  keep?(i: number, j: number): boolean;
}
/** A skin over rings of points, all of the same number: smooth, but each cell with a colour of its own if wanted (panels, gores).
 * It finds by itself which side is out: away from the middle of its rings. */
function skin(rings: readonly (readonly V[])[], { paint, round, inward, flat, keep }: Skin): THREE.BufferGeometry {
  const n = rings.length, m = rings[0].length, cells = round ? m : m - 1, soft = rings.map(ring => ring.map(() => v(0, 0, 0))), faces: V[] = [], e = v(0, 0, 0), f = v(0, 0, 0), mid = v(0, 0, 0);
  let out = 0;
  for (let i = 0; i < n - 1; i++) {
    mid.set(0, 0, 0); for (const p of rings[i]) mid.add(p); for (const p of rings[i + 1]) mid.add(p); mid.multiplyScalar(1 / (2 * m));
    for (let j = 0; j < cells; j++) {
      const k = (j + 1) % m, a = rings[i][j], b = rings[i][k], q = rings[i + 1][j], r = rings[i + 1][k], face = e.subVectors(r, a).clone().cross(f.subVectors(q, b));
      faces.push(face); if (keep && !keep(i, j)) continue;
      out += face.dot(e.copy(a).add(r).multiplyScalar(.5).sub(mid));
      for (const at of [soft[i][j], soft[i][k], soft[i + 1][j], soft[i + 1][k]]) at.add(face);
    }
  }
  const turn = (out > 0) === !inward ? 1 : -1, position: number[] = [], normal: number[] = [], colors: number[] = [], w = v(0, 0, 0);
  for (const ring of soft) for (const s of ring) s.multiplyScalar(turn).normalize();
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < cells; j++) {
    if (keep && !keep(i, j)) continue;
    const k = (j + 1) % m, face = faces[i * cells + j].multiplyScalar(turn).normalize();
    // (a, b, r, q goes round one way: `turn` says whether that is the way out)
    const quad: [number, number][] = turn > 0 ? [[i, j], [i, k], [i + 1, k], [i + 1, j]] : [[i, j], [i + 1, j], [i + 1, k], [i, k]];
    for (const t of [[0, 1, 2], [0, 2, 3]]) {
      const [p0, p1, p2] = t.map(q => rings[quad[q][0]][quad[q][1]]); if (e.subVectors(p1, p0).cross(f.subVectors(p2, p0)).lengthSq() < 1e-10) continue;
      for (const q of t) {
        const [y, x] = quad[q], p = rings[y][x]; w.copy(flat || soft[y][x].lengthSq() < .5 ? face : soft[y][x]);
        c0.set(1, 1, 1); paint(p, c0, i, j, w); position.push(p.x, p.y, p.z); normal.push(w.x, w.y, w.z); colors.push(c0.r, c0.g, c0.b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, data] of [['position', position], ['normal', normal], ['color', colors]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, 3));
  return g;
}
/** Closes a ring with a flat lid that looks along `way`. */
function lid(ring: readonly V[], way: V, paint: (p: V, c: THREE.Color) => void): THREE.BufferGeometry {
  const mid = v(0, 0, 0); for (const p of ring) mid.addScaledVector(p, 1 / ring.length);
  const position: number[] = [], normal: number[] = [], colors: number[] = [], e = v(0, 0, 0), f = v(0, 0, 0);
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], other = e.subVectors(a, mid).cross(f.subVectors(b, mid)).dot(way) < 0;
    for (const p of other ? [mid, b, a] : [mid, a, b]) { c0.set(1, 1, 1); paint(p, c0); position.push(p.x, p.y, p.z); normal.push(way.x, way.y, way.z); colors.push(c0.r, c0.g, c0.b); }
  });
  const g = new THREE.BufferGeometry();
  for (const [name, data] of [['position', position], ['normal', normal], ['color', colors]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, 3));
  return g;
}
/** A bar of rectangular section from one point to another, `wide` across the picture and `deep` toward the viewer. */
function bar(kit: Kit, a: readonly [number, number], b: readonly [number, number], z: number, wide: number, deep: number, color: THREE.ColorRepresentation, vary = .1, shade?: (p: V, c: THREE.Color) => void): void {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  kit.add(new THREE.BoxGeometry(Math.hypot(dx, dy), wide, deep), color, { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z, rz: Math.atan2(dy, dx) }, vary, shade);
}
/** A rod from one point to another. */
function rod(a: V, b: V, r: number, sides: number, color: THREE.ColorRepresentation): THREE.BufferGeometry { return sweep([{ at: a, radius: r }, { at: b, radius: r }], sides, color); }

// ------------------------------------------------------------------------------------------------------------ THE LOST LOAD
const SUNK = .35, LEAN = .0745, PALLET = .26;
/** Where its middle comes down to, with the lean and the corner in the mud: what he lands on. */
const LOW = -(SUNK - 2.4 * Math.sin(LEAN));
export const LOAD = { top: Math.round((LOW + PALLET + TALL + .035) * 100) / 100, half: 1.04 };

function load(): GroveModel {
  const dice = new Dice(6871), kit = new Kit(dice), parts: THREE.BufferGeometry[] = [];
  const grain = (p: V, c: THREE.Color): void => { c.multiplyScalar(1 + .14 * noise3(p.x * 1.3, p.y * 9, p.z * 7) - (Math.abs(p.x) > 1.12 ? .2 : 0)); };
  // The pallet: three runners, boards above and below them, one of them split.
  for (const x of [-1.08, 0, 1.08]) kit.add(new THREE.BoxGeometry(.16, .14, 2.36), INK.timberDark, { x, y: .11 }, .1);
  for (const z of [-1.04, 1.04]) kit.box(2.4, .045, .22, INK.timber, { y: .0225, z }, .1);
  for (let i = 0; i < 7; i++) {
    const z = -1.05 + i * .35, short = i === 5 ? .5 : 0;
    kit.add(new THREE.BoxGeometry(2.42 - short + dice.range(-.04, .04), .08, .27), mix(INK.timberPale, INK.timber, dice.next()), { x: -short / 2 + dice.range(-.02, .02), y: .22, z, ry: dice.range(-.012, .012) }, .08, grain);
  }
  // Four ordinary bundles, each turned its own way, so that their fuses do not stand in a row.
  for (const [i, [x, z]] of [[-1, -1], [1, -1], [-1, 1], [1, 1]].entries()) parts.push(put(bundleGeometry(false), x * .53, PALLET, z * .53, [0, 1, 3, 2][i] * Math.PI / 2 + dice.range(-.035, .035)));
  // The net. Its cords go over from edge to edge; between two bundles they hang in a little.
  const lines = [-.93, -.56, -.19, .19, .56, .93], top = PALLET + TALL + .02, cord = (p: V[], r = .032, ink: string = '#cdb684'): void => { parts.push(sweep(p.map(at => ({ at, radius: r })), 3, ink, () => 1, (q, t, _w, c) => c.multiplyScalar(.86 + .22 * noise3(q.x * 5, q.y * 5, q.z * 5) + .1 * Math.sin(t * 40)))); };
  const over = (u: number, side: number): number => top - .055 * Math.exp(-((u / .12) ** 2)) - .03 * Math.exp(-((side / .12) ** 2)) + .012 * noise3(u * 3, side * 3, 4);
  for (const along of [0, 1]) for (const line of lines) {
    const slack = dice.range(-.05, .05), foot = line * .93 + slack, path: [number, number][] = [[-1.22, .18], [-1.11, .6], [-1.075, top - .1], [-.97, top + .005], [-.53, over(-.53, line)], [0, over(0, line)], [.53, over(.53, line)], [.97, top + .005], [1.075, top - .1], [1.11, .6], [1.22, .18]];
    cord(path.map(([u, y], i) => { const s = i < 2 || i > 8 ? foot : i < 3 || i > 7 ? line + slack * .5 : line + .015 * noise3(u * 2, line * 9, along); return along ? v(s, y + .012, u) : v(u, y, s); }));
  }
  for (const [y, r] of [[.56, 1.115], [.96, 1.095]]) {
    const ring: V[] = []; for (let i = 0; i <= 16; i++) { const a = (i + .5) / 16 * Math.PI * 2, k = r / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), q = Math.min(k, r * 1.33); ring.push(v(Math.cos(a) * q, y + PALLET * .3 + .03 * Math.sin(a * 3 + y * 9), Math.sin(a) * q)); }
    cord(ring);
  }
  for (const x of lines) for (const z of lines) if (Math.abs(x) < .9 || Math.abs(z) < .9) kit.add(new THREE.OctahedronGeometry(.047, 0), INK.rope, { x, y: over(x, z) + .012, z, ry: x * 9 + z * 5, sy: .8 }, .16);
  // The steel ring the lines came down to, lying where it fell, with the stub of its strap.
  kit.ring(.21, .036, INK.ironPale, { x: .52, y: top + .062, z: .3, rx: Math.PI / 2 - .13, ry: .1 }, [5, 14]);
  kit.add(new THREE.BoxGeometry(.13, .02, .5), INK.canvas, { x: .4, y: top + .055, z: .62, ry: -.5, rx: .06 });
  kit.add(new THREE.BoxGeometry(.13, .02, .26), INK.canvasDark, { x: .56, y: top + .045, z: .9, ry: -.2, rx: .2 });
  const whole = put(join([...parts, kit.build()]), 0, LOW, 0, 0, 1, LEAN, -LEAN);
  // The mud it has gone into at the near right corner: pushed up in a roll round it.
  const mud = skin([0, .3, .62, 1].map((t, i) => Array.from({ length: 13 }, (_, j) => {
    const w = lerp(-1.4, 2.97, j / 12), r = [.05, .42, .68, 1.02][i] * (1 + (i > 1 ? .22 : .06) * noise3(w * 1.9, 3)), n = noise3(w * 2.6, t * 2, 3);
    return v(1 + Math.cos(w) * r, [.1, .15, .05, -.05][i] * (1 + .7 * n), 1 + Math.sin(w) * r);
  })), { paint: (p, c) => { c.copy(mix(INK.mudDark, INK.mud, 1.1 - 7 * clamp(p.y - .01, 0, .12) + .5 * noise3(p.x * 4, p.z * 4))); } });
  // (it lies open to the sky: its outside is up)
  const up = mud.getAttribute('normal'); let sum = 0; for (let i = 0; i < up.count; i++) sum += up.getY(i);
  if (sum < 0) flip(mud);
  return { geometry: join([whole, mud]) };
}
/** Turns a skin inside out. */
function flip(g: THREE.BufferGeometry): THREE.BufferGeometry {
  for (const name of ['position', 'normal', 'color']) {
    const at = g.getAttribute(name);
    for (let i = 0; i < at.count; i += 3) for (let q = 0; q < 3; q++) { const t = at.getComponent(i + 1, q); at.setComponent(i + 1, q, at.getComponent(i + 2, q)); at.setComponent(i + 2, q, t); }
  }
  const n = g.getAttribute('normal'); for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return g;
}

// ------------------------------------------------------------------------------------------------------------ ITS PARACHUTE
function parachute(): GroveModel {
  const dice = new Dice(907), GORES = 18, solid: THREE.BufferGeometry[] = [], leaf: THREE.BufferGeometry[] = [];
  const apex = v(-.5, 9.75, -4), full = (w: number): number => .5 + .4 * Math.max(0, Math.cos(w - .2)) ** 3 + .3 * Math.max(0, -Math.sin(w)) - .3 * Math.max(0, Math.cos(w - 2.35)) ** 3, limp = (w: number): number => Math.max(0, Math.cos(w - 2.5)) ** 2;
  // Where the hem hangs, all round: toward the player low and nearly level, on the right held up by a limb, on the left let down.
  const hem = (w: number): V => v(.1 + 4.6 * Math.cos(w) * (1 - .16 * limp(w)), 6.2 + 1.35 * Math.max(0, Math.cos(w - .1)) ** 3 - 1.75 * limp(w) ** 1.5 + .6 * Math.max(0, -Math.sin(w)) + .3 * noise3(w * 2.1, 5), -3.7 + 2.9 * Math.sin(w));
  const across = [0, .07, .32, .68, .93], W = across.length, down = [.045, .13, .23, .34, .45, .56, .67, .78, .89, 1];
  const at = (gore: number, a: number, u: number): V => {
    if (gore >= 3 && gore <= 6) u = clamp(u + .06 * noise3(a * 7 + gore, u * 6, 2) * smooth((u - .2) / .3) * smooth((1 - u) / .06), 0, 1);
    const w = (gore + a) / GORES * Math.PI * 2, h = hem(w), b = full(w), puff = 4 * a * (1 - a), q = u * Math.PI / 2;
    const flat = lerp(u, Math.sin(q), b), fall = lerp(u ** .85, 1 - Math.cos(q), b), fold = noise3(w * 2.4, u * 2.2, 7) * .5 * Math.sin(Math.PI * Math.min(1, u * .9)) + limp(w) * .34 * u * Math.cos((gore + a) * Math.PI) - .55 * Math.exp(-(((w - .95) / .5) ** 2) - ((u - .5) / .22) ** 2), r = .3 * puff * u ** .8 * (1 - .5 * limp(w));
    return v(lerp(apex.x, h.x, flat) + Math.cos(w) * (r + fold), lerp(apex.y, h.y, fall) + r * .55 * (1 - u) + fold * .5 + .34 * puff * smooth((u - .75) / .25), lerp(apex.z, h.z, flat) + Math.sin(w) * (r + fold));
  };
  const rings = down.map(u => Array.from({ length: GORES * W }, (_, j) => at(Math.floor(j / W), across[j % W], u)));
  // One gore is torn out from half way down, its neighbour from lower still, and there are three holes besides.
  const torn = (i: number, j: number): boolean => { const g = Math.floor(j / W), k = j % W; return g === 3 && k > 0 && i >= [0, 4, 2, 3, 3][k] || g === 4 && k < 3 && i >= [5, 6, 7][k] || g === 6 && (k === 2 && i > 1 && i < 5 || k === 1 && i > 2 && i < 5) || g === 1 && k === 2 && i > 4 && i < 7 || g === 8 && (k === 2 || k === 3) && i >= 9 - k; };
  leaf.push(sway(skin(rings, {
    round: true, keep: (i, j) => !torn(i, j), paint: (p, c, i, j) => {
      const g = Math.floor(j / W), tape = j % W === 0 || j % W === W - 1 || i === 8, damp = clamp(.5 + 1.1 * fbm(p.x * .5, p.y * .6, p.z * .5 + 3), 0, 1);
      c.copy(mix('#b3af8d', '#77785e', damp * .7, (g % 2 ? .82 : 1.12) * (j % W === 2 ? .95 : 1))); if (tape) c.copy(mix('#c9c2a0', '#8d8a6c', damp * .6)); if (i === 0) c.multiplyScalar(.6);
    },
  }), p => .11 * smooth((9.3 - p.y) / 4)));
  // Two long strips of it hang free, and turn.
  for (const [x, y, z, long, wide, seed] of [[1.95, 7.5, -1.5, 4.1, .52, 1], [-1.05, 6.35, -.85, 2.9, .4, 2]]) {
    const n = 11, edge = [0, 1].map(s => Array.from({ length: n }, (_, i) => {
      const t = i / (n - 1), turn = .5 * seed + t * 3.3 + .5 * Math.sin(t * 7), half = wide / 2 * (1 - .55 * smooth((t - .72) / .28)) * (1 + .3 * noise3(i * 1.7, s * 4, seed)), sag = .16 * Math.sin(t * 6 + seed * 2) * t;
      return v(x + sag + (s ? 1 : -1) * Math.cos(turn) * half, y - long * t - (s ? .28 * smooth((t - .85) / .15) : 0), z + .2 * t + (s ? 1 : -1) * Math.sin(turn) * half);
    }));
    leaf.push(sway(skin(edge, { paint: (p, c, _i, j) => { c.copy(mix('#b3ae8e', '#75755b', .5 + .5 * noise3(p.y * 1.4, j, seed), j % 2 ? .95 : 1.08)); } }), p => .2 * smooth((y - p.y) / long)));
  }
  // The lines: eight still come together over the load, to a knot and the torn end of a strap; two hang loose.
  const knot = v(.08, 3.25, -.5), line = (p: V[], r = .026): void => { solid.push(sweep(p.map(q => ({ at: q, radius: r })), 3, '#cfc6a4', () => 1, (_q, t, _w, c) => c.multiplyScalar(1 - .25 * t))); };
  for (const gore of [0, 1, 2, 5, 6, 7, 8, 9]) {
    const a = at(gore, 0, 1), k = dice.range(.12, .4);
    line([0, .3, .62, 1].map(t => v(lerp(a.x, knot.x, t), lerp(a.y, knot.y, t) - k * 4 * t * (1 - t), lerp(a.z, knot.z, t) + .1 * k * Math.sin(t * 6))));
  }
  for (const [gore, long] of [[4, 2.3], [10, 1.7]]) { const a = at(gore, 0, 1); line([0, .35, .7, 1].map(t => v(a.x + .16 * Math.sin(t * 5 + gore), a.y - long * t, a.z + .12 * Math.sin(t * 4)))); }
  const kit = new Kit(new Dice(31));
  kit.add(new THREE.IcosahedronGeometry(.13, 0), '#cfc6a4', { x: knot.x, y: knot.y, z: knot.z, sy: 1.3 });
  kit.add(new THREE.BoxGeometry(.15, .44, .035), INK.canvas, { x: knot.x + .05, y: knot.y - .3, z: knot.z + .02, rz: .12, ry: .4 }); kit.add(new THREE.BoxGeometry(.14, .34, .035), INK.canvas, { x: knot.x - .07, y: knot.y - .24, z: knot.z, rz: -.22, ry: -.3 });
  // The two limbs it broke: they come out of the trees behind, left and right, and end in splinters.
  const limb = (p: V[], r: number, seed: number): void => {
    const n = p.length; solid.push(sweep(p.map((q, i) => ({ at: q, radius: r * (1 - .5 * i / (n - 1)) })), 7, INK.barkPale, (t, w) => 1 + .16 * noise3(Math.cos(w) * 1.3 + seed, t * 9, Math.sin(w) * 1.3), (q, t, w, c) => { c.lerp(d.set(INK.barkDark), clamp(.45 + .8 * noise3(q.x * 1.8, q.y * 5, w * .8), 0, .8)); if (t > .985) c.set('#d6b27c'); }));
    const end = p[n - 1], way = v(0, 0, 0).subVectors(end, p[n - 2]).normalize(), q = new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), way), e = new THREE.Euler().setFromQuaternion(q);
    for (let i = 0; i < 4; i++) { const w = i / 4 * 6.28 + seed, o = v(Math.cos(w) * r * .3, .22, Math.sin(w) * r * .3).applyQuaternion(q); kit.add(new THREE.ConeGeometry(r * .2, dice.range(.5, .95), 3), '#d6b27c', { x: end.x + o.x, y: end.y + o.y, z: end.z + o.z, rx: e.x + dice.range(-.16, .16), ry: e.y, rz: e.z + dice.range(-.16, .16) }, .15); }
  };
  limb([v(-7.4, 6.2, -7), v(-5.3, 7.5, -6), v(-3, 8.75, -4.9), v(-.6, 9.5, -4), v(1.9, 10.05, -3.3), v(3, 10.6, -3)], .3, 1);
  limb([v(7.6, 5.9, -6.4), v(6, 6.9, -5.4), v(4.2, 7.55, -4.2), v(2.2, 7.95, -2.9), v(1.2, 8.35, -1.8)], .25, 5);
  for (const [a, b, r] of [[v(-4.2, 8.1, -5.4), v(-5.2, 10.1, -4.7), .1], [v(5.2, 7.2, -4.9), v(6.2, 8.9, -4.2), .09], [v(5.7, 7, -5.2), v(6.9, 6.1, -4), .07]] as const) solid.push(sweep([{ at: a, radius: r }, { at: v(0, 0, 0).lerpVectors(a, b, .55).add(v(.12, -.1, .1)), radius: r * .75 }, { at: b, radius: r * .3 }], 5, INK.bark));
  return { geometry: join([...solid, kit.build()]), leaf: join(leaf) };
}

// -------------------------------------------------------------------------------------------------------------- THE WAY OUT
// 1.4 times true size. The foot of its ramp is at z = 0, the hinge at -3.6; above the ramp the tail reaches out a little, and
// the nose is 21.7 m from there.
const FLOOR = 1, HINGE = -3.6, TAIL = -1.5, NOSE = TAIL - 21.7, WALL = -14, HALF = 1.6, CEILING = 3.8;
export const BIRD: { hubs: [[number, number, number], [number, number, number]]; floor: number; colliders: { centre: [number, number, number]; size: [number, number, number] }[]; gate: [number, number, number] } = {
  hubs: [[0, 6.6, -20.2], [0, 8, -3.5]], floor: FLOOR, gate: [0, FLOOR, HINGE - 3],
  colliders: [
    // its two sides with the tanks along them, in halves; roof; end wall
    ...[-1, 1].flatMap(s => [[-3.4, -8.7], [-8.7, WALL]].map(([a, b]): { centre: [number, number, number]; size: [number, number, number] } => ({ centre: [s * (HALF + 2.65) / 2, 2.5, (a + b) / 2], size: [2.65 - HALF, 3.6, a - b] }))),
    { centre: [0, 4.05, (TAIL + WALL) / 2], size: [3.7, .5, TAIL - WALL] }, { centre: [0, 2.5, WALL - .25], size: [3.7, 3.6, .5] },
    // the edges of the ramp
    ...[-1, 1].map((s): { centre: [number, number, number]; size: [number, number, number] } => ({ centre: [s * (HALF + .08), .8, HINGE / 2], size: [.12, 1.6, -HINGE] })),
  ],
};
const HULL = '#34372b', LINING = '#f3dba2', SEAT = '#cdb878';

/** One ring of the hull: up its right side, over, down its left, and (if `belly`) back under it. Corners are quarters of an ellipse. */
function hoop(z: number, w: number, low: number, top: number, rx: number, ry: number, belly?: readonly [number, number, number], arc = 6, leg = 3, flat = 3): V[] {
  const out: V[] = [], put2 = (x: number, y: number): void => { out.push(v(x, y, z)); };
  for (let i = 0; i < leg; i++) put2(w, lerp(low, top - ry, i / leg));
  for (let i = 0; i < arc; i++) { const a = i / arc * Math.PI / 2; put2(w - rx + Math.cos(a) * rx, top - ry + Math.sin(a) * ry); }
  for (let i = 0; i < flat; i++) put2(lerp(w - rx, rx - w, i / flat), top);
  for (let i = 0; i < arc; i++) { const a = Math.PI / 2 + i / arc * Math.PI / 2; put2(rx - w + Math.cos(a) * rx, top - ry + Math.sin(a) * ry); }
  for (let i = 0; i <= leg; i++) put2(-w, lerp(top - ry, low, i / leg));
  if (belly) {
    const [bottom, bx, by] = belly;
    for (let i = 1; i <= 3; i++) { const a = Math.PI + i / 3 * Math.PI / 2; put2(bx - w + Math.cos(a) * bx, bottom + by + Math.sin(a) * by); }
    put2(0, bottom);
    for (let i = 0; i < 3; i++) { const a = Math.PI * 1.5 + i / 3 * Math.PI / 2; put2(w - bx + Math.cos(a) * bx, bottom + by + Math.sin(a) * by); }
  }
  return out;
}
/** What the weather and the engines have done to its paint. */
function weathered(p: V, c: THREE.Color, cell: number, n: V): void {
  c.set(HULL).multiplyScalar(1.02 + .22 * noise3(cell * 7.7, cell * 3.1, 2) + .16 * fbm(p.x * .9, p.y * .9, p.z * .7));
  // dust on what lies upward, damp and mud from below, oil from the engines back and down
  c.lerp(d.set('#5d5b45'), .22 * clamp(n.y, 0, 1)); c.lerp(d.set('#4d4232'), .45 * (1 - smooth((p.y - .7) / 1)));
  const oil = smooth((p.z + 7.6) / 2.2) * smooth((6 - p.y) / 1.2) * smooth((p.y - 2) / 2) * clamp(.55 + 1.5 * noise3(p.z * 2.2, p.x * 1.2, 9), 0, 1);
  c.multiplyScalar(1 - .62 * oil);
}
function bird(): GroveModel {
  const kit = new Kit(new Dice(4711)), parts: THREE.BufferGeometry[] = [], leaf: THREE.BufferGeometry[] = [], glow = new Kit(new Dice(3));
  const dark = (p: V, c: THREE.Color): void => { c.set('#15160f').multiplyScalar(1 + .1 * p.x); };
  // --- the hull, nose to hinge
  const shape: readonly (readonly number[])[] = [ // z, half width, bottom, top, corners above (across, up), corners below
    [NOSE, .3, 1.7, 2.3, .28, .28, .28, .28], [NOSE + .12, .8, 1.32, 2.75, .7, .66, .7, .6], [NOSE + .45, 1.2, 1.04, 3.2, .95, .95, .85, .7], [NOSE + 1, 1.5, .86, 3.72, 1, 1.05, .8, .6], [NOSE + 1.7, 1.72, .75, 4.14, .98, 1.02, .65, .48], [NOSE + 2.6, 1.83, .7, 4.28, .88, .86, .5, .4],
    ...[-19.6, -18.2, -16.8, -15.4, -14, -12.6, -11.2, -9.8, -8.4, -7, -5.8, -4.7, HINGE].map(z => [z, 1.85, .7, 4.3, .8, .8, .42, .35]),
  ];
  const rings = shape.map(([z, w, b, t, rx, ry, bx, by]) => hoop(z, w, b + by, t, rx, ry, [b, bx, by]));
  const pane = (i: number, j: number): boolean => i >= 1 && i <= 4 && (j >= 1 && j <= 19) && !(i === 4 && j > 4 && j < 16) && !(i === 1 && j > 7 && j < 13);
  parts.push(skin(rings, { round: true, paint: (p, c, i, j, n) => { if (pane(i, j)) c.set('#0e1618').multiplyScalar(1 + .5 * (j % 2)); else weathered(p, c, i * 3 + Math.floor(j / 3) * 17, n); } }));
  parts.push(lid(rings[0], v(0, 0, -1), (_p, c) => c.set(HULL)));
  for (const x of [-.58, 0, .58]) parts.push(rod(v(x * .8, 2.76, NOSE + .1), v(x * 1.3, 4.05, NOSE + 1.45), .035, 4, HULL));
  // --- the tail over the ramp: its sides are cut along a slant, and it is as thick as a wall
  const back = [HINGE, -3.1, -2.6, -2.1, -1.75, TAIL], edge = (z: number): number => lerp(FLOOR + .05, 3.42, ((z - HINGE) / (TAIL - HINGE)) ** 1.05);
  const outer = back.map(z => { const k = smooth((z - HINGE) / (TAIL - HINGE)); return hoop(z, 1.85 - .06 * k, edge(z), 4.3 + .04 * k, .8, .8 - .02 * k); }), inner = back.map(z => hoop(z, HALF, edge(z) - (z === HINGE ? .05 : 0), CEILING, .42, .38));
  parts.push(skin(outer, { paint: (p, c, i, j, n) => weathered(p, c, i + Math.floor(j / 3) * 13 + 90, n) }));
  const lined = (p: V, c: THREE.Color, i: number): void => { c.set(LINING).multiplyScalar((1 + .07 * noise3(i * 3.3, 1.7, 5)) * (.6 + .4 * smooth((p.y - FLOOR) / 1.1)) * (1 - .1 * clamp(noise3(p.x * 2, p.y * 3, p.z * 2), 0, 1))); };
  const cabin = Array.from({ length: 11 }, (_, i) => hoop(lerp(HINGE, WALL, i / 10), HALF, FLOOR, CEILING, .42, .38));
  parts.push(skin(inner, { inward: true, paint: lined }), skin(cabin, { inward: true, paint: lined }));
  const rim = (p: V, c: THREE.Color): void => { c.set('#43443a').multiplyScalar(1 + .3 * noise3(p.x * 3, p.y * 4, p.z * 3)); };
  // (the lip between the two skins, down one side and up the other, then across the end)
  for (const j of [0, outer[0].length - 1]) { const strip = skin([outer.map(r => r[j]), inner.map(r => r[j])], { flat: true, paint: rim }); parts.push(facing(strip, v(0, -.7, .7))); }
  parts.push(facing(skin([outer[outer.length - 1], inner[inner.length - 1]], { flat: true, paint: rim }), v(0, 0, 1)));
  kit.box(3.66, .3, .14, '#2a2b22', { y: FLOOR - .16, z: HINGE });
  // --- the cabin: floor in panels with rails for the load, ribs, seats folded and unfolded, the way forward to the cockpit
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { const long = (HINGE - WALL) / 8; kit.add(new THREE.PlaneGeometry(HALF, long - .03).rotateX(-Math.PI / 2), '#a79b74', { x: s * HALF / 2, y: FLOOR, z: HINGE - long * (i + .5) }, .16); }
  for (const x of [-.72, 0, .72]) kit.box(.09, .05, HINGE - WALL, '#3b3b30', { x, y: FLOOR + .01, z: (HINGE + WALL) / 2 });
  for (let i = 0; i < 9; i++) {
    const z = HINGE - .55 - i * 1.13, near = (at: number, k: number): V[] => hoop(at, HALF - k, FLOOR, CEILING - k, .42 - k * .4, .38 - k * .4, undefined, 3, 1, 1);
    parts.push(skin([near(z + .07, -.02), near(z + .07, .12), near(z - .07, .12), near(z - .07, -.02)], { inward: true, flat: true, paint: (p, c, k) => { c.set('#a59d7a').multiplyScalar((k === 1 ? 1.05 : .7) * (.7 + .3 * smooth((p.y - 1) / 1.4))); } }));
  }
  for (const s of [-1, 1]) for (const [x, y] of [[1.545, 2.72], [1.0, 3.745], [.5, 3.745]]) kit.box(.06, .06, HINGE - WALL - .6, '#5d5d49', { x: s * x, y, z: (HINGE - .6 + WALL) / 2 });
  const sheet = (a: V, b: V, q: V, r: V, sag: number, n: number, tone: number): void => { // (a to b along the wall, q to r along the front)
    leaf.push(sway(skin(Array.from({ length: n + 1 }, (_, i) => Array.from({ length: 3 }, (_2, j) => { const t = i / n, u = j / 2; return v(0, 0, 0).lerpVectors(v(0, 0, 0).lerpVectors(a, b, t), v(0, 0, 0).lerpVectors(q, r, t), u).add(v(0, -sag * Math.sin(Math.PI * t) * (.4 + .6 * Math.sin(Math.PI * u)), 0)); })), { paint: (p, c, i) => { c.set(SEAT).multiplyScalar(tone * (1 + .14 * noise3(p.z * 3, p.x * 5, i))); } }), () => 0));
  };
  const seat = FLOOR + .64, bay = 1.13;
  for (const s of [-1, 1]) {
    kit.tube(.036, .036, 8 * bay + .1, 5, INK.ironPale, { x: s * 1.02, y: seat, z: HINGE - .55 - 4 * bay, rx: Math.PI / 2 }, 0, true);
    kit.tube(.03, .03, 8 * bay + .1, 5, INK.ironPale, { x: s * 1.5, y: seat + 1.02, z: HINGE - .55 - 4 * bay, rx: Math.PI / 2 }, 0, true);
    for (let i = 0; i < 8; i++) {
      const z0 = HINGE - .6 - i * bay, z1 = z0 - bay + .1, x0 = s * 1.52, x1 = s * 1.02, tone = .9 + .2 * ((i * 7 + (s > 0 ? 3 : 0)) % 5) / 5;
      const up = i === (s > 0 ? 5 : 1);
      if (up) sheet(v(x0, seat, z0), v(x0, seat, z1), v(x0 - s * .1, seat + .62, z0), v(x0 - s * .1, seat + .62, z1), .04, 2, tone * 1.1);
      else sheet(v(x0, seat, z0), v(x0, seat, z1), v(x1, seat, z0), v(x1, seat, z1), .09, 4, tone);
      // the back of it is webbing
      if (!up) for (const k of [.2, .5, .8]) { const z = lerp(z0, z1, k); sheet(v(s * 1.5, seat + 1.02, z + .055), v(s * 1.5, seat + 1.02, z - .055), v(s * 1.44, seat + .02, z + .055), v(s * 1.44, seat + .02, z - .055), 0, 1, tone * 1.12); }
      if (i % 2 === 0) for (const z of [z0 + .05]) parts.push(rod(v(x1, seat, z), v(s * 1.18, FLOOR, z), .028, 4, INK.ironPale));
    }
  }
  for (const s of [-1, 1]) kit.box(1.08, 2.9, .1, '#ead4a0', { x: s * 1.08, y: 2.44, z: WALL + .02 }, .05); kit.box(1.1, .62, .1, '#ead4a0', { y: 3.58, z: WALL + .02 });
  for (const s of [-1, 1]) kit.box(.07, 2.3, .16, '#a3a083', { x: s * .55, y: 2.15, z: WALL + .06 }); kit.box(1.17, .07, .16, '#a3a083', { y: 3.3, z: WALL + .06 });
  { const deep = WALL - 1.7, ring = (z: number): V[] => [v(.55, FLOOR, z), v(.55, 3.3, z), v(-.55, 3.3, z), v(-.55, FLOOR, z)];
    parts.push(skin([ring(WALL), ring(deep)], { round: true, inward: true, flat: true, paint: (p, c) => { c.set('#3a3a2e').multiplyScalar(p.z < WALL - 1 ? .35 : 1); } }), lid(ring(deep), v(0, 0, 1), dark));
    kit.box(1.06, .5, .2, '#23241c', { y: 2.25, z: deep + .15, rx: .3 }); for (const s of [-1, 1]) kit.block(.36, .95, .16, .05, '#2d2d22', { x: s * .33, y: 1.85, z: deep + .75 });
    for (const [x, y] of [[-.3, 2.34], [-.12, 2.42], [.08, 2.3], [.27, 2.38], [.38, 2.25], [-.42, 2.22]]) glow.add(new THREE.PlaneGeometry(.045, .045), INK.amber, { x, y, z: deep + .3 }); }
  // (a curtain of the same canvas is drawn across it, but for a hand's breadth)
  leaf.push(sway(skin([[3.27, 0], [2.4, .02], [1.5, .05], [1.06, .07]].map(([y, sweepAside]) => Array.from({ length: 10 }, (_, j) => v(lerp(-.55, .3 - sweepAside, j / 9), y, WALL + .1 + .035 * (j % 2 ? 1 : -1)))), { flat: true, paint: (p, c, _i, j) => { c.set('#dcc68a').multiplyScalar((j % 2 ? .82 : 1.08) * (.7 + .3 * smooth((p.y - 1) / 1.2))); } }), p => .02 * smooth((3.2 - p.y) / 2)));
  // the lamps under its roof: a long one that is seen from the ramp, a small one further in
  for (const [z, long] of [[-5.7, 1.1], [-11.3, .7]]) {
    kit.block(.42, .16, long + .16, .03, '#55553f', { y: CEILING - .12, z });
    glow.add(new THREE.CylinderGeometry(.15, .15, long, 10, 1).rotateX(Math.PI / 2), '#ffe2b0', { y: CEILING - .3, z }, 0, (p, c) => { if (Math.abs(p.z) > long * .49) c.set('#ffcf8a'); });
    for (const k of [-.3, 0, .3]) kit.box(.34, .3, .025, '#3a3a2d', { y: CEILING - .31, z: z + k * long });
  }
  // --- the ramp: ribbed underfoot, worn pale down its middle, two rams to hold it
  const slope = Math.atan2(FLOOR - .05, -HINGE), long = Math.hypot(FLOOR - .05, HINGE), tread = (p: V, c: THREE.Color): void => { c.multiplyScalar(.78 + .5 * Math.exp(-((p.x / .8) ** 2)) + .1 * noise3(p.x * 4, p.z * 4)); };
  kit.frame({ y: (FLOOR + .05) / 2, z: HINGE / 2, rx: slope });
  kit.add(new THREE.BoxGeometry(3.18, .13, long, 6, 1, 5), '#5f5e4c', { y: -.065 }, 0, tread);
  for (let i = 0; i < 12; i++) kit.add(new THREE.BoxGeometry(2.86, .035, .07, 4, 1, 1), '#85836a', { y: .012, z: -long / 2 + .3 + i * (long - .62) / 11 }, .1, tread);
  for (const s of [-1, 1]) { kit.block(.13, .2, long, .035, '#77765c', { x: s * 1.55, y: .02 }); }
  for (const x of [-1, 0, 1]) kit.block(.82, .05, .34, .02, '#8b8970', { x: x * .98, y: .03, z: long / 2 - .2 }, .1);
  kit.frame();
  for (const s of [-1, 1]) { parts.push(rod(v(s * 1.725, 2.75, -2.6), v(s * 1.7, 1.5, -2.14), .065, 6, '#5a5a48'), rod(v(s * 1.7, 1.55, -2.16), v(s * 1.6, .5, -1.79), .042, 5, INK.chrome)); }
  // --- pylons, spine, engines
  const plan = (y: number, front: number, rear: number, half: number, blunt: number): V[] => Array.from({ length: 16 }, (_, i) => { const a = (i + .5) / 16 * Math.PI * 2, k = Math.cos(a); return v(half * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** (k > 0 ? blunt : .85), y, lerp(front, rear, (k + 1) / 2)); });
  const mast = (list: readonly (readonly number[])[], seed: number): void => { const ring = list.map(([y, f, r, h, b]) => plan(y, f, r, h, b)); parts.push(skin(ring, { round: true, paint: (p, c, i, j, n) => weathered(p, c, seed + i * 5 + Math.floor(j / 2) * 3, n) }), lid(ring[ring.length - 1], v(0, 1, 0), (p, c) => weathered(p, c, seed, v(0, 1, 0)))); };
  mast([[4.1, -10, TAIL, 1.05, .5], [4.42, -9.3, TAIL + .02, .9, .5], [4.85, -8.2, TAIL + .02, .8, .5], [5.5, -7, -1.55, .73, .5], [6.2, -6.2, -1.68, .69, .5], [6.85, -5.65, -1.85, .66, .5], [7.2, -5.4, -2, .6, .55], [7.42, -5, -2.35, .44, .6]], 200);
  mast([[3.85, -21.75, -16.2, 1, .7], [4.35, -21.6, -16.9, .92, .7], [4.9, -21.45, -17.8, .85, .7], [5.5, -21.25, -18.5, .75, .7], [5.9, -20.95, -19, .56, .75]], 300);
  parts.push(skin(Array.from({ length: 7 }, (_, i) => Array.from({ length: 7 }, (_2, j) => { const a = j / 6 * Math.PI; return v(Math.cos(a) * .48, 4.24 + Math.sin(a) * .42, lerp(-9, -17.6, i / 6)); })), { paint: (p, c, i, _j, n) => weathered(p, c, 400 + i, n) }));
  for (const [hub, foot] of [[BIRD.hubs[0], 5.84], [BIRD.hubs[1], 7.36]] as const) {
    const [x, y, z] = hub; kit.tube(.2, .3, y - foot, 8, '#4a4b40', { x, y: (y + foot) / 2, z }, 0, true); kit.tube(.52, .56, .09, 12, '#5a5b4c', { x, y: foot + .22, z }); kit.tube(.34, .42, .26, 9, '#62624f', { x, y: y - .08, z });
    for (let k = 0; k < 3; k++) { const a = k / 3 * 6.283 + .5; parts.push(rod(v(x + Math.cos(a) * .46, foot + .24, z + Math.sin(a) * .46), v(x + Math.cos(a) * .34, y - .06, z + Math.sin(a) * .34), .035, 4, INK.iron)); }
  }
  for (const s of [-1, 1]) {
    const x = s * 1.62, y = 5.02;
    parts.push(put(new Kit(new Dice(8)).turn([[0, -.02], [.22, .02], [.36, .16], [.42, .32], [.53, .4], [.58, .75], [.57, 1.7], [.5, 2.5], [.43, 3.1], [.45, 3.5], [.39, 3.52], [.36, 3.1], [0, 2.95]], 12, HULL).build(), x, y, -8, 0, 1, Math.PI / 2));
    kit.block(.66, .5, 2.1, .12, '#2f3226', { x: s * 1.16, y: 4.62, z: -6.35 }, .05);
    kit.ring(.44, .04, '#7b7a66', { x, y, z: -4.5 }, [4, 14]);
  }
  tone(parts[parts.length - 1]); tone(parts[parts.length - 2]);
  function tone(g: THREE.BufferGeometry): void {
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), c = g.getAttribute('color'), at = v(0, 0, 0), q = v(0, 0, 0);
    for (let i = 0; i < p.count; i++) {
      at.fromBufferAttribute(p as THREE.BufferAttribute, i); q.fromBufferAttribute(n as THREE.BufferAttribute, i); weathered(at, c0, 7, q);
      const r = Math.hypot(Math.abs(at.x) - 1.62, at.y - 5.02); if (at.z > -4.95) c0.set(r < .37 || r < .41 && q.z < .2 && at.z > -4.92 && q.x * at.x < 0 ? '#0b0b09' : '#3a352b'); if (at.z < -7.6) c0.set('#191a15');
      c.setXYZ(i, c0.r, c0.g, c0.b);
    }
  }
  // the mouth of its oil cooler, high in the trailing edge; the small white lamp under it
  kit.add(new THREE.CircleGeometry(.3, 12), '#0d0e0a', { y: 6.55, z: -1.74, rx: -.25, sx: .95, sy: 1.25 }); kit.ring(.31, .035, '#6a6a55', { y: 6.55, z: -1.75, rx: -.25, sx: .95, sy: 1.25 }, [4, 12]);
  for (const k of [-.18, 0, .18]) kit.box(.5, .035, .06, '#4b4c3e', { y: 6.55 + k, z: -1.74 - k * .25, rx: -.25 });
  kit.box(.16, .16, .14, '#4b4c3e', { y: 5.72, z: -1.55 }); glow.add(new THREE.SphereGeometry(.085, 8, 6), '#fff4dc', { y: 5.72, z: -1.45 });
  // --- tanks along its sides, wheels, round windows, the odds and ends that catch light
  for (const s of [-1, 1]) {
    const pod = [[-4.9, .28], [-5.05, .62], [-5.5, .9], [-6.3, 1], [-8.4, 1], [-10.5, 1], [-12.6, 1], [-14.7, 1], [-16.2, 1], [-17, .84], [-17.4, .5], [-17.5, .2]].map(([z, k]) => Array.from({ length: 14 }, (_, i) => { const a = i / 14 * Math.PI * 2, q = .62, x = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** q, y = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** q; return v(s * (2.1 + .55 * x * k), 1.42 + .64 * y * k, z); }));
    parts.push(skin(pod, { round: true, paint: (p, c, i, j, n) => weathered(p, c, 500 + i * 3 + Math.floor(j / 4), n) }), lid(pod[0], v(0, 0, 1), (_p, c) => c.set(HULL)));
    for (const [x, z, r] of [[2.2, -6.2, .46], [1.95, -15.9, .4], [2.4, -15.9, .4]]) { kit.tube(r * .78, r, .05, 12, INK.rubber, { x: s * (x + .15), y: r, z, rz: -s * Math.PI / 2 }); kit.tube(r, r, .26, 12, INK.rubber, { x: s * x, y: r, z, rz: Math.PI / 2 }); kit.tube(r * .45, r * .5, .08, 8, '#6b6a55', { x: s * (x + .18), y: r, z, rz: -s * Math.PI / 2 }); kit.box(.12, .6, .14, '#4a4b3e', { x: s * (x - .19), y: r + .35, z }); }
    for (let i = 0; i < 5; i++) for (const side of [1, -1]) { // (outside dark glass, inside the night)
      const z = -7.2 - i * 2.26, x = side > 0 ? s * 1.862 : s * (HALF - .012), ry = s * side * Math.PI / 2; if (side < 0 && z < WALL) continue;
      kit.add(new THREE.CircleGeometry(.27, 12), '#0c1214', { x, y: 2.95, z, ry }); kit.add(new THREE.RingGeometry(.26, .36, 12), side > 0 ? '#4d4e3f' : '#6a6a53', { x: x + s * side * .006, y: 2.95, z, ry });
    }
    kit.block(.05, .14, 11.4, .02, '#45473a', { x: s * 1.86, y: 3.42, z: -11 });
  }
  parts.push(sweep([v(-1.72, 4.12, -10.4), v(-1.98, 4.3, -10.6), v(-1.98, 4.3, -14), v(-1.72, 4.12, -14.2)].map(at => ({ at, radius: .032 })), 4, '#5b5b4a'));
  kit.block(.06, 1.75, .95, .02, '#3c3f32', { x: 1.86, y: 2.1, z: -18.5 });
  return { geometry: join([...parts, kit.build()]), leaf: join(leaf), glow: glow.build(), lamps: [{ at: [0, 3.25, -5.7], colour: '#ffcf8a', power: 7, reach: 14 }, { at: [0, 3.25, -11.3], colour: '#ffcf8a', power: 5, reach: 10 }] };
}
/** Turns a flat strip so that it looks along `way`. */
function facing(g: THREE.BufferGeometry, way: V): THREE.BufferGeometry {
  const n = g.getAttribute('normal'); let sum = 0; for (let i = 0; i < n.count; i++) sum += n.getX(i) * way.x + n.getY(i) * way.y + n.getZ(i) * way.z;
  return sum < 0 ? flip(g) : g;
}

function rotor(): GroveModel {
  const parts: THREE.BufferGeometry[] = [], kit = new Kit(new Dice(12)), R = 12.6;
  for (let k = 0; k < 3; k++) {
    // Broad, thin, bent down by its own weight; a pale band near the tip, so that one sees it go round.
    const st = [1.5, 1.9, 4, 6.4, 8.6, 10.7, 11.6, R], ring = st.map((r, i) => { const t = r / R, y = -.85 * t * t + .04, w = i === 0 ? .2 : .5, h = .075 - .035 * t, tilt = .1 - .07 * t; return [[-w, 0], [-w * .35, h], [w * .6, h * .5], [w, -.01], [w * .3, -h * .6]].map(([z, q]) => v(r, y + q - z * tilt, z)); });
    const blade = skin(ring, { round: true, paint: (p, c, i) => { c.set(i === 5 ? '#b9ab7a' : '#33352b').multiplyScalar(1 + .15 * noise3(p.x * 1.4, p.z * 5)); if (p.z < -.3 && i > 0) c.lerp(d.set('#8b8b7b'), .5); } });
    parts.push(put(join([blade, lid(ring[ring.length - 1], v(1, 0, 0), (_p, c) => c.set('#8b8b7b'))]), 0, 0, 0, k / 3 * Math.PI * 2));
    kit.frame({ ry: k / 3 * Math.PI * 2 }); kit.block(1.35, .2, .26, .05, '#5b5b4a', { x: .95, y: .03 }); kit.tube(.13, .13, .34, 6, INK.ironPale, { x: .72, y: .03 });
  }
  kit.frame(); kit.tube(.3, .42, .26, 9, '#55564a', { y: .06 }); kit.tube(.12, .2, .16, 7, INK.ironPale, { y: .26 });
  return { geometry: join([...parts, kit.build()]) };
}

// -------------------------------------------------------------------------------------------------------------- THE BRIDGE
const RUST = '#74492f', paintedIron = (p: V, c: THREE.Color, bias = 0): void => {
  const r = clamp(.42 + bias + 1.25 * fbm(p.x * .55 + 3, p.y * .9, p.z * 2 + p.x * .1), 0, 1); c.lerp(d.set(RUST), .8 * smooth(r)).multiplyScalar(1 - .3 * smooth((r - .6) / .3));
};
/** The head of a rivet: four sides and no foot. */
function stud(r: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), a = [[r, 0], [0, r], [-r, 0], [0, -r]];
  g.setAttribute('position', new THREE.Float32BufferAttribute(a.flatMap(([x, y], i) => [x, y, 0, ...a[(i + 1) % 4], 0, 0, 0, .036]), 3)); g.computeVertexNormals();
  return g;
}
function truss(): GroveModel {
  const dice = new Dice(1902), kit = new Kit(dice), PANELS = 10, step = 2.6, grey = '#8a8c87', deep = .5;
  const X = (k: number): number => -13 + k * step, bow = (x: number): number => 1.05 + 4.3 * (1 - (x / 13) ** 2), mid = .24;
  const shade = (bias = 0) => (x0: number, y0: number) => (p: V, c: THREE.Color): void => { _at.set(p.x + x0, p.y + y0, p.z); paintedIron(_at, c, bias - .25 * smooth((y0 + p.y - .3) / 2)); };
  const _at = v(0, 0, 0), rivet = (x: number, y: number, z: number, r = .042): void => { kit.add(stud(r), '#a3a29a', { x, y, z }, .12); };
  for (let k = 0; k < PANELS; k++) {
    const a: [number, number] = [X(k), bow(X(k))], b: [number, number] = [X(k + 1), bow(X(k + 1))], cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, rz = Math.atan2(b[1] - a[1], b[0] - a[0]), up = [-Math.sin(rz), Math.cos(rz)];
    // The bow: a box of plates with a broader plate on its back and one under it. The string along the foot is made alike.
    const off = (h: number): [[number, number], [number, number]] => [[a[0] + up[0] * h - Math.cos(rz) * .03, a[1] + up[1] * h - Math.sin(rz) * .03], [b[0] + up[0] * h + Math.cos(rz) * .03, b[1] + up[1] * h + Math.sin(rz) * .03]];
    bar(kit, a, b, 0, .34, deep - .1, grey, .1, shade()(cx, cy));
    bar(kit, ...off(.185), 0, .06, deep + .08, '#a2a39c', .06, shade(-.1)(cx, cy)); bar(kit, ...off(-.17), 0, .05, deep + .02, '#7b7c76', .06, shade(.1)(cx, cy));
    kit.add(new THREE.BoxGeometry(step, .4, deep - .1), grey, { x: cx, y: mid }, .1, shade(.2)(cx, mid)); kit.box(step, .055, deep + .08, '#a2a39c', { x: cx, y: mid + .21 }, .1); kit.box(step, .055, deep + .08, '#584a3e', { x: cx, y: .03 }, .14);
    for (let i = 0; i < 6; i++) { const t = (i + .5) / 6, x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t); if (t < .2 || t > .8) continue; rivet(x + up[0] * .1, y + up[1] * .1, deep / 2 - .05); rivet(x - up[0] * .1, y - up[1] * .1, deep / 2 - .05); rivet(lerp(a[0], b[0], t), mid + .12, deep / 2 - .05); rivet(lerp(a[0], b[0], t), mid - .1, deep / 2 - .05); }
    // Flat bars crossed in every bay; in the last bays only one.
    const inset = .1; if (k < PANELS - 1) bar(kit, [a[0] + inset, a[1] - .1], [b[0] - inset, mid + .1], .06, .15, .045, '#7f817c', .12, shade(.05)(cx, cy / 2)); if (k > 0) bar(kit, [a[0] + inset, mid + .1], [b[0] - inset, b[1] - .1], -.06, .15, .045, '#74766f', .12, shade(.05)(cx, cy / 2));
  }
  for (let k = 0; k <= PANELS; k++) {
    const end = k === 0 || k === PANELS, x = X(k) * (end ? .98 : 1), top = bow(X(k)), high = top - .1 - mid;
    // A post: two channels with thin bars laced across between them.
    for (const s of [-1, 1]) kit.add(new THREE.BoxGeometry(.075, high, .34), '#93958f', { x: x + s * .165, y: mid + high / 2 }, .08, shade()(x, mid + high / 2));
    const n = Math.max(2, Math.round((high - .5) / .44)); for (let i = 0; i < n; i++) { const y0 = mid + .36 + (high - .62) * i / n, y1 = mid + .36 + (high - .62) * (i + 1) / n, s = i % 2 ? 1 : -1; bar(kit, [x - s * .16, y0], [x + s * .16, y1], .185, .06, .03, '#a4a59d', .12); rivet(x + s * .16, y1, .2, .036); }
    // Plates where they meet, cut at the corners, a ring of rivets on each.
    for (const [y, w, h, rz] of [[mid + .12, .92, .62, 0], [top - .1, .9, .6, end ? 0 : Math.atan2(-2 * 4.3 * x / 169, 1)]] as const) {
      if (end && y > 1) continue;
      for (const s of [1, -1]) { const plate = [[-.5, -.5], [.5, -.5], [.5, .15], [.24, .5], [-.24, .5], [-.5, .15]].map(([q, r]) => v(q * w, (y > 1.5 ? -r : r) * h, 0)), cut = new THREE.ExtrudeGeometry(new THREE.Shape(plate.map(p => new THREE.Vector2(p.x, p.y))), { depth: .035, bevelEnabled: false }); kit.add(cut, s > 0 ? '#9b9c94' : '#7b7c76', { x: clamp(x, -12.55, 12.55), y, z: s > 0 ? deep / 2 - .045 : -deep / 2 + .01, rz }, .1, (p, c) => { _at.set(p.x + x, p.y + y, 0); paintedIron(_at, c, -.12); }); }
      for (const [q, r] of [[-.38, -.34], [-.13, -.34], [.13, -.34], [.38, -.34], [-.38, .02], [.38, .02], [-.16, .34], [.16, .34], [0, 0]]) { const u = q * w, t = (y > 1.5 ? -r : r) * h; rivet(clamp(x, -12.55, 12.55) + u * Math.cos(rz) - t * Math.sin(rz), y + u * Math.sin(rz) + t * Math.cos(rz), deep / 2 - .01); }
    }
  }
  // The rail of the walkway, on this side of it.
  const z = .29; for (const [y, h, w] of [[1.08, .075, .09], [.72, .05, .04]]) for (let i = 0; i < 5; i++) kit.add(new THREE.BoxGeometry(5.2, h, w), '#a9a89c', { x: -10.4 + i * 5.2, y, z, rz: dice.range(-.004, .004) }, .1, shade(-.05)(-10.4 + i * 5.2, y));
  for (let i = 0; i < 14; i++) { const x = -12.7 + i * 25.4 / 13; kit.box(.07, .7, .06, '#8d8c82', { x, y: .76, z: z - .01, rz: dice.range(-.02, .02) }, .15); }
  return { geometry: kit.build() };
}
function parapet(): GroveModel {
  const kit = new Kit(new Dice(88)), ink = '#80837f', shade = (x0: number, y0: number) => (p: V, c: THREE.Color): void => { _p.set(p.x + x0, p.y + y0, p.z); paintedIron(_p, c, .1 - .35 * smooth(_p.y / 1)); contact(c, _p.y, .35, .35); }, _p = v(0, 0, 0);
  for (const x of [-1, 1]) { // cast posts with a knob
    kit.add(new THREE.CylinderGeometry(.09, .16, .16, 6), ink, { x, y: .08 }, .08, shade(x, .08)); kit.add(new THREE.CylinderGeometry(.06, .08, .84, 6, 1, true), ink, { x, y: .56 }, .08, shade(x, .56));
    kit.add(new THREE.CylinderGeometry(.1, .1, .05, 6), '#a3a49c', { x, y: .97 }, .08); kit.ball(.085, '#a9a99f', { x, y: 1.055, ry: .3 }, [5, 3]);
  }
  for (const [y, h, w] of [[.96, .075, .12], [.72, .04, .05], [.14, .05, .06]]) kit.add(new THREE.BoxGeometry(4, h, w), '#94968f', { y }, .06, shade(0, y));
  for (let i = 0; i < 4; i++) { const x = -1.5 + i, a = .44, r = .035; for (const s of [-1, 1]) bar(kit, [x - a, .43 - s * .26], [x + a, .43 + s * .26], s * .018, .05, r, ink, .14, shade(x, .43)); kit.add(new THREE.CylinderGeometry(.095, .095, .09, 6).rotateX(Math.PI / 2), '#a9a99f', { x, y: .43 }, .1); }
  return { geometry: kit.build() };
}
function pier(): GroveModel {
  const kit = new Kit(new Dice(54)), wide = 5, deep = 4, rows = 15, front = [-1, -.76, -.27, .24, .76], side = [-1, -.52, .03, .52], ring = (y: number): V[] => {
    const k = 1 + .09 * (-y / 11), w = 1.8 * k, l = .9 * k, out: V[] = [];
    for (const t of front) out.push(v(t * w, y, l)); for (const t of side) out.push(v(w, y, -t * l)); for (const t of front) out.push(v(-t * w, y, -l)); for (const t of side) out.push(v(-w, y, t * l));
    return out;
  };
  const shaft = skin(Array.from({ length: rows + 1 }, (_, i) => ring(lerp(-.62, -10.9, i / rows))), {
    round: true, flat: true, paint: (p, c, i, j) => {
      // Brick with corners of stone, long and short by turns, two courses of stone through it; black where the river has stood.
      const corner = [0, wide - 1, wide, wide + deep - 1, wide + deep, 2 * wide + deep - 1, 2 * wide + deep, 2 * wide + 2 * deep - 1].indexOf(j), stone = i % 6 === 5 || corner >= 0 && (i + Math.floor((corner + 1) / 2)) % 2 === 0;
      c.copy(stone ? mix(INK.stone, INK.stoneDark, .62 + .34 * noise3(i * 2.3, j * 3.7)) : mix('#745241', '#5a4236', .5 + .42 * noise3(i * 5.1, j * 2.9, 4), i % 2 ? 1.06 : .94));
      const soot = clamp(.35 * fbm(p.x * 1.7, p.y * .22, p.z * 1.7) + .28 * smooth((p.y + 2.4) / 2) + .1, 0, .7); c.lerp(d.set(INK.damp).multiplyScalar(.45), soot); c.lerp(d.set(INK.moss), .4 * smooth((-7 - p.y) / 2) * smooth((p.y + 11) / 2)); c.multiplyScalar(1 - .6 * smooth((-8.4 - p.y) / 1.4));
    },
  });
  kit.block(4, .4, 2, .06, INK.stone, { y: -.2 }, .04); kit.block(3.78, .26, 1.96, .06, INK.stoneDark, { y: -.51 }, .04);
  kit.add(new THREE.BoxGeometry(4.3, 1.3, 2.3), INK.stoneDark, { y: -11.35 }, 0, (_p, c) => c.multiplyScalar(.5)); for (const x of [-1.2, 1.2]) kit.box(.8, .16, .9, RUST, { x, y: -.07 });
  return { geometry: join([shaft, kit.build()]) };
}

// --------------------------------------------------------------------------------------------------------------- THE TINS
/** The sand an open flame stands on. */
export const POT_MOUTH = .36;
function tin(profile: readonly (readonly [number, number])[], paint: (r: number, y: number, a: number, c: THREE.Color) => void, sides = 12, dent = .03): THREE.BufferGeometry {
  return skin(profile.map(([r, y]) => Array.from({ length: sides }, (_, i) => { const a = i / sides * Math.PI * 2, k = r * (1 + dent * noise3(Math.cos(a) * 1.7, y * 6, Math.sin(a) * 1.7)); return v(Math.cos(a) * k, y, Math.sin(a) * k); })), { round: true, flat: true, paint: (p, c) => paint(Math.hypot(p.x, p.z), p.y, Math.atan2(p.z, p.x), c) });
}
const rusted = (a: number, y: number, c: THREE.Color): void => { c.set(INK.ironPale).lerp(d.set(INK.rust), clamp(.4 + .9 * noise3(Math.cos(a) * 2, y * 7, Math.sin(a) * 2), 0, .9)); contact(c, y, .14, .5); };
function flarepot(): GroveModel {
  const wall = tin([[.195, 0], [.2, .13], [.212, .145], [.2, .16], [.2, .38], [.215, .4]], (_r, y, a, c) => { rusted(a, y, c); c.lerp(d.set(INK.scorch), .85 * smooth((y - .2) / .16)); });
  const inside = facing(tin([[.215, .4], [.185, .395], [.18, .33], [.001, POT_MOUTH]], (r, y, _a, c) => { if (r < .183 && y > .32) c.set('#b39a6c').lerp(d.set(INK.scorch), .75 * (1 - r / .2)); else c.set(INK.scorch); }), v(0, 1, 0));
  const grip = sweep([v(.21, .3, 0), v(.3, .24, .05), v(.34, .1, .08), v(.31, .03, .07), v(.27, .02, -.05)].map(at => ({ at, radius: .014 })), 3, INK.iron);
  return { geometry: join([wall, inside, grip]) };
}
function marker(): GroveModel {
  const wall = tin([[.19, 0], [.195, .1], [.208, .115], [.195, .13], [.2, .2]], (_r, y, a, c) => rusted(a, y, c), 10), inside = facing(tin([[.2, .2], [.18, .2], [.17, .12], [.001, .1]], (r, _y, _a, c) => c.set('#e8dcc0').multiplyScalar(r > .19 ? .6 : 1), 10), v(0, 1, 0));
  const kit = new Kit(new Dice(4)); kit.add(new THREE.SphereGeometry(.115, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), '#fff0d2', { y: .13, sy: 1.15 });
  return { geometry: join([wall, inside]), glow: kit.build(), lamps: [{ at: [0, .55, 0], colour: '#ffe9c8', power: 1.5 }] };
}

export const GROVE_AIR: Record<string, GroveModelSpec> = {
  groveload: { label: 'The lost load', variants: 1, size: [3.1, 2, 3.1], build: load },
  groveparachute: { label: 'Torn cargo parachute', variants: 1, size: [15.3, 8.2, 6.9], build: parachute },
  grovebird: { label: 'The way out: twin-rotor transport', variants: 1, size: [5.3, 8.1, 23.2], build: bird },
  groverotor: { label: 'Rotor, three blades', variants: 1, size: [21.5, 1.2, 22.4], build: rotor },
  grovetruss: { label: 'Bridge: arched truss', variants: 1, size: [26, 5.6, .6], build: truss },
  groverail: { label: 'Bridge: iron parapet', variants: 1, size: [4, 1.1, .3], build: parapet },
  grovepier: { label: 'Bridge: brick pier', variants: 1, size: [4, 12, 2], build: pier },
  groveflarepot: { label: 'Flare pot', variants: 1, size: [.55, .4, .43], build: flarepot },
  grovemarker: { label: 'Landing lamp in a tin', variants: 1, size: [.4, .26, .4], castShadow: false, build: marker },
};

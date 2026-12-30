import * as THREE from 'three';
import { bundleGeometry, TALL } from './bundle';
import { Dice, INK, Kit, clamp, contact, fbm, join, lerp, noise3, put, smooth, sway, sweep, type GroveModel, type GroveModelSpec } from './model';

// WHAT WAS LEFT UNDER A SHEET, AND THE BRIDGE.
//
//   groveload, grovetarp        a pallet of ordinary bundles under a net, and the sheet that was to keep the rain off it, in rags
//   grovetruss, rail, pier      the old railway bridge out of the town: a riveted bow of steel, iron parapets, brick in black water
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
/** A bar of rectangular section from one point to another, `wide` across the picture and `deep` toward the viewer. */
function bar(kit: Kit, a: readonly [number, number], b: readonly [number, number], z: number, wide: number, deep: number, color: THREE.ColorRepresentation, vary = .1, shade?: (p: V, c: THREE.Color) => void): void {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  kit.add(new THREE.BoxGeometry(Math.hypot(dx, dy), wide, deep), color, { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z, rz: Math.atan2(dy, dx) }, vary, shade);
}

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
  // The steel ring it was lifted by, lying where it fell, with the stub of its strap.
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

// ---------------------------------------------------------------------------------------------------------------- ITS SHEET
/** A tarpaulin on ropes between the trees. It was tied at four corners; one has let go, and the wind has had it since: it is split from
 * its front edge to the middle, and hangs in rags on the left. High enough that nothing of it comes before what is under it. */
function tarp(): GroveModel {
  const dice = new Dice(907), solid: THREE.BufferGeometry[] = [], leaf: THREE.BufferGeometry[] = [], NU = 22, NW = 15, [A, B, C, D] = [v(-4.7, 8.5, -5), v(4.5, 7.9, -4.5), v(4.3, 5.75, 1.5), v(-3.7, 3.6, .3)];
  // (u from left to right, w from the edge behind to the edge in front)
  const at = (u: number, w: number): V => {
    const p = v(0, 0, 0).lerpVectors(A, B, u).lerp(v(0, 0, 0).lerpVectors(D, C, u), w), loose = (1 - smooth(u / .5)) * w, belly = Math.sin(Math.PI * clamp(u * .94 + .03, 0, 1)) * Math.sin(Math.PI * clamp(w, 0, 1)), edge = 4 * u * (1 - u);
    // It is heavy: it hangs in the middle, its edges run in curves from tie to tie, and from each tie the folds fan out.
    p.y += -1.15 * belly - .5 * edge * (1 - w) ** 2 + .95 * smooth((u - .12) / .4) * (1 - smooth((u - .5) / .5)) * w * w - .25 * edge * w * w + .24 * noise3(u * 5, w * 4, 3) * (.3 + belly) - .5 * loose * smooth((w - .7) / .3);
    const fan = Math.sin(Math.atan2(w + .02, 1.03 - u) * 13) * Math.exp(-3 * Math.hypot(1 - u, w)) + Math.sin(Math.atan2(1.03 - w, 1.03 - u) * 13) * Math.exp(-3 * Math.hypot(1 - u, 1 - w)) + Math.sin(Math.atan2(w + .02, u + .03) * 13) * Math.exp(-3 * Math.hypot(u, w)); p.y += .2 * fan; p.z += .12 * fan;
    p.x += .5 * loose * Math.sin(w * 6) + .16 * noise3(u * 4 + 9, w * 5) * loose; p.z += loose * (.35 * Math.sin(u * 16 + w * 3) + .3 * noise3(u * 7, w * 3, 5)); return p;
  };
  const grid = Array.from({ length: NW + 1 }, (_, i) => Array.from({ length: NU + 1 }, (_, j) => at(j / NU, i / NW)));
  // The split, wide open in front and running out behind; what the hem has lost; three holes.
  const torn = (i: number, j: number): boolean => { const [u, w] = [(j + .5) / NU, (i + .5) / NW], split = .44 + .05 * Math.sin(w * 13); return w > .42 && Math.abs(u - split) < .1 * smooth((w - .36) / .64) + .012 || w > .8 - .24 * Math.max(0, noise3(u * 9, 2)) && u < .36 && noise3(u * 11, 7) > -.12 || i === NW - 1 && noise3(u * 13, 4) > .1 || Math.hypot((u - .78) * 1.7, w - .4) < .075 || Math.hypot((u - .24) * 1.6, w - .5) < .09 || Math.hypot((u - .62) * 1.7, w - .74) < .06; };
  leaf.push(sway(skin(grid, { keep: (i, j) => !torn(i, j), paint: (p, c, i, j) => {
    const damp = clamp(.45 + 1.2 * fbm(p.x * .45, p.z * .5, 3), 0, 1), mould = smooth((fbm(p.x * .8 + 5, p.z * .7, 8) + .05) / .3); c.copy(mix('#94917d', '#5f6255', damp * .8, .95 + .1 * noise3(j * .8, i * .9, 2))).lerp(d.set('#33362d'), .5 * mould); if (i === 0 || j === 0 || j === NU - 1 || i === NW - 1) c.multiplyScalar(.74); if (j === 7 || j === 14) c.multiplyScalar(1.14);
  } }), p => .1 * smooth((7.6 - p.y) / 3.5) + .02));
  // Rags of it hang from the split and from the hem, and turn.
  for (const [u, w, long, wide, seed] of [[.36, .62, 1.7, .42, 1], [.53, .8, 1.3, .34, 2], [.2, .74, 2.1, .52, 3], [.06, .78, 1.8, .42, 4], [.7, .9, .9, .3, 5]]) {
    const { x, y, z } = at(u, w), n = 8, edge = [0, 1].map(s => Array.from({ length: n }, (_, i) => { const t = i / (n - 1), turn = .5 * seed + t * 2.7 + .5 * Math.sin(t * 7), half = wide / 2 * (1 - .6 * smooth((t - .6) / .4)) * (1 + .3 * noise3(i * 1.7, s * 4, seed)); return v(x + .14 * Math.sin(t * 6 + seed * 2) * t + (s ? 1 : -1) * Math.cos(turn) * half, y + .25 - long * t - (s ? .24 * smooth((t - .8) / .2) : 0), z + .15 * t + (s ? 1 : -1) * Math.sin(turn) * half); }));
    leaf.push(sway(skin(edge, { paint: (p, c, _i, j) => { c.copy(mix('#8b8874', '#4d5046', .5 + .5 * noise3(p.y * 1.4, j, seed), j % 2 ? .95 : 1.08)); } }), p => .2 * smooth((y + .25 - p.y) / long)));
  }
  // The limbs it hangs from come out of the trees behind, left and right. Rope goes round them, and on from the free corner nowhere.
  const kit = new Kit(new Dice(31)), limb = (p: V[], r: number, seed: number): void => { const n = p.length; solid.push(sweep(p.map((q, i) => ({ at: q, radius: r * (1 - .6 * i / (n - 1)) })), 7, INK.bark, (t, w) => 1 + .16 * noise3(Math.cos(w) * 1.3 + seed, t * 9, Math.sin(w) * 1.3), (q, _t, w, c) => { c.lerp(d.set(INK.barkDark), clamp(.45 + .8 * noise3(q.x * 1.8, q.y * 5, w * .8), 0, .8)).lerp(d.set(INK.moss), .3 * smooth(Math.sin(w) + .4 * noise3(q.x, q.z, 3))); })); };
  limb([v(-8.2, 6.4, -7.4), v(-6.6, 7.7, -6.4), v(-5.2, 8.75, -5.4), v(-3.7, 9.5, -4.9), v(-2.2, 10.4, -4.8)], .3, 1); limb([v(8.2, 6, -6.6), v(6.7, 7.1, -5.6), v(5.1, 8.05, -4.8), v(3.9, 8.9, -4.6), v(3.2, 10.2, -4.4)], .27, 5); limb([v(8.6, 5.2, .4), v(7, 6.0, 1.1), v(5.6, 6.3, 1.7), v(4.4, 7.2, 2)], .2, 9);
  const rope = (p: V[], r = .03): void => { solid.push(sweep(p.map(q => ({ at: q, radius: r })), 3, '#a08f6c', () => 1, (q, t, _w, c) => c.multiplyScalar(.8 + .25 * Math.sin(t * 60) * .5 + .2 * noise3(q.x * 3, q.y * 3)))); };
  const wound = (q: V, r: number, way: V): void => { for (const o of [-.07, 0, .07]) { const g = new THREE.TorusGeometry(r, .03, 3, 9), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(v(0, 0, 1), way.clone().normalize())); kit.add(g, '#a08f6c', { x: q.x + way.x * o, y: q.y + way.y * o, z: q.z + way.z * o, rx: e.x, ry: e.y, rz: e.z }, .1); } };
  for (const [corner, to, r, way] of [[A, v(-5.2, 8.75, -5.4), .25, v(1.4, .9, .5)], [B, v(5.1, 8.05, -4.8), .22, v(-1.4, .9, .2)], [C, v(5.6, 6.3, 1.7), .15, v(-1.3, .5, .4)]] as const) { rope([corner, v(0, 0, 0).lerpVectors(corner, to, .5).add(v(0, -.04, 0)), to]); wound(to, r, way); kit.ring(.09, .022, INK.ironPale, { x: corner.x, y: corner.y, z: corner.z }, [3, 8]); }
  // (two ties along its edges, still tight; and the rope of the corner that let go)
  const m = at(.5, 0); rope([m, v(m.x + .1, m.y + 1.2, m.z - .3), v(m.x + .3, m.y + 2.6, m.z - .9)], .024); const e = at(1, .5); rope([e, v(e.x + 1.6, e.y + .4, e.z - .4), v(e.x + 3.6, e.y + .5, e.z - 1.2)], .024); const free = at(.02, .8); rope([free, v(free.x - .1, free.y - .6, free.z + .1), v(free.x + .06, free.y - 1.3, free.z), v(free.x + .2, free.y - 1.75, free.z + .12)]);
  // Water has stood in the belly of it long enough for leaves to come down and rot.
  const thin: V[] = Array.from({ length: 16 }, () => at(dice.range(.42, .72), dice.range(.3, .66))); for (const p of thin) kit.add(new THREE.CircleGeometry(dice.range(.1, .2), 5), mix(INK.leafDead, INK.leafDry, dice.next() * .6), { x: p.x, y: p.y + .06, z: p.z, rx: -1.25 + dice.range(-.3, .3), ry: dice.range(-.4, .4), sx: .6 });
  return { geometry: join([...solid, kit.build()]), leaf: join(leaf) };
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

export const GROVE_AIR: Record<string, GroveModelSpec> = {
  groveload: { label: 'The lost load', variants: 1, size: [3.1, 2, 3.1], build: load },
  grovetarp: { label: 'Torn sheet on ropes in the trees', variants: 1, size: [16.8, 8, 9], build: tarp },
  grovetruss: { label: 'Bridge: arched truss', variants: 1, size: [26, 5.6, .6], build: truss },
  groverail: { label: 'Bridge: iron parapet', variants: 1, size: [4, 1.1, .3], build: parapet },
  grovepier: { label: 'Bridge: brick pier', variants: 1, size: [4, 12, 2], build: pier },
};

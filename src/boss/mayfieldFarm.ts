import * as THREE from 'three';
import { Dice, Kit, lerp, wrap, type Place } from './gorgonKit';
import { NOISE_GLSL } from './mayfieldSky';
import { FIELD, FIRST_HEDGE, FIRST_RIDGE, RIDGES, type LandUniforms, type Yard } from './mayfieldWheat';

// WHAT STANDS IN THE FIELDS. It is laid out by hand: one thing worth a look every hundred metres and a bit, first on the one side of
// the road and then on the other, and nothing tall nearer to the middle of it than the swing goes. What is at a place is always at
// that place: he may die there as often as he likes, and it is the same barn.
//
// Grey box: solids in flat colours, each colour one thing. Boards are grey-brown, tin and steel are pale, roofs are slate, straw is
// straw. No leaf is green and nothing is red: those two are spoken for.
//
// A piece is built with the road on its -x side and whoever comes along it on its +z side, and is turned over for the left of it.

const BOARD = 0x8b7257, BOARD_DARK = 0x5d4c3e, BOARD_PALE = 0xb39c7c, TRIM = 0xd8cfb8, SLATE = 0x66727f, TIN = 0x98a3ad, STEEL = 0xb6bfc6, STEEL_DARK = 0x7f8993, STONE = 0xb8ad99, STRAW = 0xebc664, STRAW_DIM = 0xc99b42, LEAF = 0x7d6d3b, LEAF_DARK = 0x5d512e, LEAF_LIGHT = 0x9a874a, BARK = 0x5e4a39, RUST = 0x8d5a3a, RUBBER = 0x2c2e34, MUSTARD = 0xc7a24a, BLUE = 0x6f86b8, DARK = 0x2b2622, PUMPKIN = 0xe07b22, PUMPKIN_DARK = 0xb85a18, SOIL = 0xb3966c;

/** Solids that stand still, and what the wind gets hold of. */
class Pile {
  readonly still: Kit; private readonly loose: { kit: Kit; sway: (x: number, y: number, z: number) => number }[] = []; readonly dice: Dice;
  constructor(seed: number) { this.dice = new Dice(seed); this.still = new Kit(new Dice(seed * 7 + 1)); }
  /** What is added to this bends by `sway` metres in a gust; over 1 it is cloth, and that is 1 and how far down it is from what it hangs on (0..1). */
  move(sway: (x: number, y: number, z: number) => number): Kit { const kit = new Kit(new Dice(this.dice.next() * 1e6)); this.loose.push({ kit, sway }); return kit; }
  build(): THREE.BufferGeometry {
    const all = [{ g: this.still.build(), sway: (): number => 0 }, ...this.loose.map(l => ({ g: l.kit.build(), sway: l.sway }))], count = all.reduce((n, a) => n + a.g.getAttribute('position').count, 0), out = new THREE.BufferGeometry();
    const p = new Float32Array(count * 3), n = new Float32Array(count * 3), c = new Float32Array(count * 3), s = new Float32Array(count); let at = 0;
    for (const { g, sway } of all) { const a = g.getAttribute('position'); p.set(a.array, at * 3); n.set(g.getAttribute('normal').array, at * 3); c.set(g.getAttribute('color').array, at * 3); for (let i = 0; i < a.count; i++) s[at + i] = sway(a.getX(i), a.getY(i), a.getZ(i)); at += a.count; g.dispose(); }
    out.setAttribute('position', new THREE.BufferAttribute(p, 3)); out.setAttribute('normal', new THREE.BufferAttribute(n, 3)); out.setAttribute('color', new THREE.BufferAttribute(c, 3)); out.setAttribute('sway', new THREE.BufferAttribute(s, 1)); out.computeBoundingSphere(); out.computeBoundingBox(); return out;
  }
}
type V = readonly [number, number, number];
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
/** A beam from one place to another. */
function beam(kit: Kit, a: V, b: V, w: number, color: number, sides = 4, end = w): void {
  _a.set(...a); _b.set(...b).sub(_a); const long = _b.length(); _e.setFromQuaternion(_q.setFromUnitVectors(UP, _b.divideScalar(long)));
  kit.add(new THREE.CylinderGeometry(end, w, long, sides, 1, sides < 5), color, { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2, rx: _e.x, ry: _e.y, rz: _e.z });
}
/** A lump of leaves, or of anything: twenty flat faces, knocked about. */
function lump(kit: Kit, dice: Dice, r: number, color: number, at: Place, rough = .22, detail = 0): void {
  const g = new THREE.IcosahedronGeometry(r, detail), p = g.getAttribute('position'), seen = new Map<string, number>();
  for (let i = 0; i < p.count; i++) { const key = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`; let k = seen.get(key); if (k === undefined) seen.set(key, k = 1 + dice.range(-rough, rough)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
  g.computeVertexNormals(); kit.add(g, color, { ry: dice.range(0, 6), ...at }, .10);
}
function tree(pile: Pile, x: number, z: number, h: number, wide = h * .3, fine = false): void {
  const d = pile.dice, lean = d.range(-.05, .05) * h, foot = -.2; beam(pile.still, [x, foot, z], [x + lean, h * .55, z], h * .045, BARK, 6, h * .028);
  const crown = pile.move((_x, y) => Math.min(1, Math.max(0, y - h * .3) * .045)), n = fine ? 6 : 4;
  for (let i = 0; i < n; i++) { const a = i / n * 6.28 + d.range(0, 1), far = i ? wide * .55 : 0, r = wide * d.range(.62, .86); lump(crown, d, r, [LEAF, LEAF_LIGHT, LEAF_DARK, LEAF][i % 4], { x: x + lean + Math.cos(a) * far, y: h * (i ? d.range(.58, .76) : .82), z: z + Math.sin(a) * far, sy: .8 }, .16, fine ? 1 : 0); }
}
/** Straw, rolled up and lying on its side. */
function bale(kit: Kit, x: number, z: number, turn: number, r = .95, y = 0): void {
  kit.frame({ x, y: y + r * .97, z, ry: turn }); kit.tube(r, r, 1.35, 12, STRAW_DIM, { rz: Math.PI / 2 }, .05, true); for (const s of [-1, 1]) kit.add(new THREE.CircleGeometry(r, 12), STRAW, { x: s * .675, ry: s * Math.PI / 2 }).add(new THREE.RingGeometry(r * .34, r * .46, 8), STRAW_DIM, { x: s * .69, ry: s * Math.PI / 2 }).add(new THREE.RingGeometry(r * .68, r * .80, 10), STRAW_DIM, { x: s * .69, ry: s * Math.PI / 2 });
  for (const s of [-.32, .32]) kit.tube(r * 1.01, r * 1.01, .06, 12, BOARD_PALE, { x: s, rz: Math.PI / 2 }, 0, true); kit.frame();
}
function wheel(kit: Kit, x: number, y: number, z: number, r: number, wide: number, hub = TRIM): void { kit.tube(r, r, wide, 14, RUBBER, { x, y, z, rz: Math.PI / 2 }).tube(r * .56, r * .56, wide + .03, 10, hub, { x, y, z, rz: Math.PI / 2 }).tube(r * .16, r * .16, wide + .09, 6, STEEL_DARK, { x, y, z, rz: Math.PI / 2 }); }
/** A pumpkin, `r` metres to its widest: eight ribs, light and dark by turns. */
function pumpkin(kit: Kit, r: number, at: Place): void {
  const g = new THREE.LatheGeometry([[.62, 0], [1, .42], [.80, .92], [.10, 1.02]].map(([x, y]) => new THREE.Vector2(x * r, y * r)), 8).toNonIndexed(); g.computeVertexNormals(); kit.add(g, PUMPKIN, at, .07, (p, c) => { if (Math.floor((Math.atan2(p.z, p.x) / 6.2832 + 1) * 8 + .01) % 2) c.lerp(_dark, .38); });
  kit.tube(.07 * r, .12 * r, .4 * r, 4, BOARD_DARK, { ...at, y: (at.y ?? 0) + r * 1.12, rz: .3 }, 0, true);
}
const _dark = new THREE.Color(PUMPKIN_DARK);
function cart(kit: Kit, at: Place, long: number, deck: number): void {
  kit.frame(at); kit.box(2.3, .22, long, BOARD, { y: deck }, .05).box(.18, .3, long + 1.6, BOARD_DARK, { y: deck - .2, z: .5 }); for (const s of [-1, 1]) for (const z of [-long * .32, long * .32]) wheel(kit, s * 1.18, deck * .62, z, deck * .62, .26, BOARD_PALE); beam(kit, [0, deck - .2, long / 2 + 1.2], [0, .12, long / 2 + 2.8], .07, BOARD_DARK); kit.frame();
}
function ladder(kit: Kit, a: V, b: V, rungs: number, wide = .42, color = BOARD_PALE): void { for (const s of [-wide / 2, wide / 2]) beam(kit, [a[0] + s, a[1], a[2]], [b[0] + s, b[1], b[2]], .045, color); for (let i = 1; i < rungs; i++) { const k = i / rungs; kit.box(wide, .05, .05, color, { x: lerp(a[0], b[0], k), y: lerp(a[1], b[1], k), z: lerp(a[2], b[2], k) }); } }

// ---- the pieces ----------------------------------------------------------------------------------------------------------

interface Scene { geometry: THREE.BufferGeometry; /** Where no wheat is, from the middle of it. */ yards: readonly Yard[]; /** The hub of a wheel that turns, if it has one. */ hub?: V }

/** A big old barn with its loft open, a bale on the hoist, and a tree behind it. */
function barn(): Scene {
  const p = new Pile(11), k = p.still, B: Place = { x: 1, z: -2, ry: -.58 };
  k.frame(B).box(9, 5.3, 13, BOARD, { y: 2.65 });
  const gable = new THREE.Shape([[-4.5, 0], [-3.35, 2.9], [0, 4.7], [3.35, 2.9], [4.5, 0]].map(([x, y]) => new THREE.Vector2(x, y))); k.add(new THREE.ExtrudeGeometry(gable, { depth: 13, bevelEnabled: false }), BOARD, { y: 5.3, z: -6.5 });
  for (const s of [-1, 1]) { k.box(3.5, .2, 14.4, SLATE, { x: s * 4.05, y: 6.75, rz: -s * 1.17 }).box(3.95, .2, 14.4, 0x74808d, { x: s * 1.68, y: 9.22, rz: -s * .49 }); k.box(.3, 5.4, .3, TRIM, { x: s * 4.45, y: 2.7, z: 6.45 }); beam(k, [s * 4.5, 5.35, 6.62], [s * 3.35, 8.2, 6.62], .13, TRIM); beam(k, [s * 3.35, 8.2, 6.62], [0, 10, 6.62], .13, TRIM); }
  k.box(9.1, .24, .16, TRIM, { y: 5.3, z: 6.55 });
  for (let i = -4; i <= 4; i++) k.box(.09, 5.2, .06, BOARD_DARK, { x: i * .98, y: 2.6, z: 6.53 }); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) k.box(.06, 5.2, .09, BOARD_DARK, { x: s * 4.52, y: 2.6, z: -5.6 + i * 1.4 });
  // The doors, one of them pushed back; and the loft over them, full.
  k.box(3.7, 3.9, .1, DARK, { y: 1.95, z: 6.54 }).box(1.9, 3.8, .14, BOARD_PALE, { x: 2.75, y: 1.95, z: 6.68 }); for (const s of [-1, 1]) k.box(.16, 4.0, .06, TRIM, { x: 2.75, y: 1.95, z: 6.78, rz: s * .44 }); k.box(7.4, .16, .16, STEEL_DARK, { x: .6, y: 4.0, z: 6.7 });
  k.box(2.3, 2.1, .1, DARK, { y: 7.05, z: 6.55 }); k.block(1.0, .62, .7, .06, STRAW, { x: -.55, y: 6.35, z: 6.75 }, .06).block(1.0, .62, .7, .06, STRAW, { x: .52, y: 6.35, z: 6.68 }, .06).block(1.0, .6, .7, .06, STRAW_DIM, { x: -.1, y: 6.97, z: 6.6 }, .06); for (const s of [-1, 1]) k.box(1.1, 2.1, .1, BOARD_PALE, { x: s * 1.66, y: 7.05, z: 6.95, ry: s * .9 });
  k.box(.26, .26, 3.2, BOARD_DARK, { y: 9.35, z: 7.6 }); beam(k, [0, 8.5, 6.6], [0, 9.3, 8.0], .08, BOARD_DARK); k.tube(.2, .2, .12, 8, STEEL_DARK, { y: 9.12, z: 8.9, rz: Math.PI / 2 }); k.box(.05, 4.3, .05, 0xb08d57, { x: 0, y: 6.95, z: 9.1 }); k.block(1.1, .62, .68, .07, STRAW, { y: 4.55, z: 9.1, ry: .4 }).box(.1, .66, .72, 0xb08d57, { y: 4.55, z: 9.1, ry: .4 });
  k.box(1.1, 1.1, .08, DARK, { x: -4.55, y: 3.4, z: 2, ry: Math.PI / 2 }).box(1.1, 1.1, .08, DARK, { x: -4.55, y: 3.4, z: -2.6, ry: Math.PI / 2 });
  // A lean-to down the side of it.
  k.box(4, .16, 9, SLATE, { x: 6.2, y: 3.6, z: -1, rz: -.24 }); for (const z of [-5, -1, 3]) k.box(.2, 3.2, .2, BOARD_DARK, { x: 7.8, y: 1.6, z });
  k.frame({ ...B }); for (let i = 0; i < 6; i++) k.block(1.25, .58, .7, .05, i % 2 ? STRAW : STRAW_DIM, { x: -3.6 + (i % 3) * .3 * (i > 2 ? 1 : 0), y: .3 + Math.floor(i / 2) * .6, z: 7.6 + (i % 2) * .75, ry: .1 * i }, .06);
  k.frame(); cart(k, { x: -7.5, z: 6.5, ry: .7 }, 3.6, .95); k.tube(.42, .38, 1, 10, STEEL_DARK, { x: -3.4, y: .5, z: 10.4 }).tube(.42, .38, 1, 10, RUST, { x: -2.5, y: .5, z: 10.9 });
  tree(p, 10.5, -10, 13, 4.6, true); tree(p, -5.5, -12, 8, 2.8);
  return { geometry: p.build(), yards: [{ x: 0, z: 1, hx: 13, hz: 15, of: 1 }, { x: -22, z: 9, hx: 14, hz: 1.7, of: 1 }] };
}

/** Two silos, and the pipe that fills them out of a trailer. */
function silo(): Scene {
  const p = new Pile(23), k = p.still, tower = (x: number, z: number, r: number, h: number): void => {
    k.tube(r + .25, r + .3, .5, 16, STONE, { x, y: .25, z }); k.tube(r, r, h, 16, STEEL, { x, y: h / 2 + .4, z }); for (let i = 1; i < h / 1.6; i++) k.tube(r + .05, r + .05, .12, 16, STEEL_DARK, { x, y: .4 + i * 1.6, z }, 0, true); k.tube(.35, r + .22, r * .62, 16, TIN, { x, y: h + .4 + r * .31, z }).tube(.4, .4, .5, 10, STEEL_DARK, { x, y: h + .5 + r * .62, z });
    ladder(k, [x - r * .5, .4, z + r * .9], [x - r * .5, h + .4, z + r * .9], Math.round(h / .5), .5, STEEL_DARK); };
  tower(0, 0, 3.1, 11); tower(6.4, -3.6, 2.3, 7.6);
  const from: V = [-8.2, 1.2, 5.2], to: V = [-.2, 13.4, .2]; beam(k, from, to, .24, TIN, 7); beam(k, [-4.6, 0, 1.6], [-4.4, 6.7, 2.9], .1, STEEL_DARK); beam(k, [-3.6, 0, 4.6], [-4.4, 6.7, 2.9], .1, STEEL_DARK); k.box(1.2, .8, 1.2, BLUE, { x: -8.2, y: 1, z: 5.2, rz: .2 });
  cart(k, { x: -10.6, z: 7.2, ry: 1.2 }, 4.2, 1.1); k.frame({ x: -10.6, z: 7.2, ry: 1.2 }); for (const s of [-1, 1]) k.box(.1, .9, 4.2, BLUE, { x: s * 1.1, y: 1.65 }).box(2.3, .9, .1, BLUE, { y: 1.65, z: s * 2.1 }); k.add(new THREE.ConeGeometry(1, 1, 8), STRAW, { y: 2.25, sx: 1.25, sz: 2.4, sy: .8 }); k.frame();
  k.box(3.4, 2.5, 4, STONE, { x: 1.5, y: 1.25, z: 8.5, ry: .3 }).box(4, .2, 4.7, SLATE, { x: 1.5, y: 2.65, z: 8.5, ry: .3, rz: .12 }).box(1, 1.9, .1, DARK, { x: .3, y: .95, z: 10.4, ry: .3 });
  tree(p, 11, 3, 8.5, 3);
  return { geometry: p.build(), yards: [{ x: -1, z: 1.5, hx: 14, hz: 13, of: 1 }, { x: -23, z: 7, hx: 11, hz: 1.7, of: 1 }] };
}

/** A wind pump, with its trough, inside a bit of fence. */
function pump(): Scene {
  const p = new Pile(31), k = p.still, top = 10.4; for (const x of [-1, 1]) for (const z of [-1, 1]) beam(k, [x * 1.55, 0, z * 1.55], [x * .26, top, z * .26], .09, STEEL_DARK, 4, .07);
  for (const y of [2.4, 4.8, 7.2]) { const r = lerp(1.55, .26, y / top), low = lerp(1.55, .26, (y - 2.4) / top); for (const s of [-1, 1]) { k.box(r * 2, .08, .08, STEEL_DARK, { y, z: s * r }).box(.08, .08, r * 2, STEEL_DARK, { x: s * r, y }); beam(k, [-low, y - 2.4, s * low], [r, y, s * r], .035, STEEL_DARK, 3); beam(k, [low, y - 2.4, s * low], [-r, y, s * r], .035, STEEL_DARK, 3); } }
  k.box(1.5, .1, 1.5, BOARD, { y: 8.9 }).box(.5, .55, 1.3, STEEL_DARK, { y: top + .2, z: .1 }); beam(k, [0, top + .2, -.4], [0, top + .35, -3], .05, STEEL_DARK); k.box(.06, 1.5, 1.7, TRIM, { y: top + .4, z: -3.4 }).box(.08, .3, 1.7, BLUE, { y: top + .4, z: -3.4 }); k.box(.05, top, .05, STEEL, { y: top / 2 });
  k.tube(1.75, 1.75, .8, 14, TIN, { x: -3.4, y: .4, z: 1.6 }).tube(1.6, 1.6, .06, 14, 0x55606c, { x: -3.4, y: .74, z: 1.6 }); beam(k, [0, .9, 0], [-2.2, .95, 1], .06, STEEL_DARK);
  for (let i = 0; i < 5; i++) k.box(.16, 1.3, .16, BOARD_PALE, { x: -6.5 + i * 2.6, y: .65, z: 5.4 }, .1); for (const y of [.55, 1.05]) k.box(10.6, .12, .06, BOARD_PALE, { x: -1.3, y, z: 5.46, rz: .012 }); for (let i = 0; i < 3; i++) k.box(.16, 1.3, .16, BOARD_PALE, { x: -6.5, y: .65, z: 2.8 - i * 2.6 }, .1); for (const y of [.55, 1.05]) k.box(.06, .12, 8, BOARD_PALE, { x: -6.55, y, z: 1.4 });
  tree(p, 6.2, -3.2, 7.2, 2.7); tree(p, 9.4, 1.5, 5.4, 2);
  return { geometry: p.build(), yards: [{ x: 0, z: 0, hx: 9, hz: 8, of: 1 }], hub: [0, top + .2, .95] };
}
/** Its wheel: it turns to the wind, and the wind comes from behind whoever looks at it. */
function pumpWheel(): THREE.BufferGeometry {
  const p = new Pile(37), k = p.still, N = 14; for (let i = 0; i < N; i++) { const a = i / N * 6.2832; k.frame({ rz: a }); k.add(new THREE.CylinderGeometry(.42, .16, 1.5, 4, 1), i % 2 ? STEEL : TRIM, { y: 1.35, sz: .09, ry: Math.PI / 4 }); }
  k.frame(); k.ring(2.0, .045, STEEL_DARK, {}, [4, 28]).ring(.75, .045, STEEL_DARK, {}, [4, 18]).tube(.2, .2, .4, 8, STEEL_DARK, { rx: Math.PI / 2 }); return p.build();
}

/** A water tank on legs that has begun to go over, and a beam somebody has put under it. */
function tank(): Scene {
  const p = new Pile(41), k = p.still, lean = -.115; k.frame({ rz: lean }); const legs = 1.9; for (const x of [-1, 1]) for (const z of [-1, 1]) { beam(k, [x * legs, -.3, z * legs], [x * 1.5, 5.6, z * 1.5], .17, BOARD_DARK, 4, .15); }
  for (const s of [-1, 1]) { beam(k, [-1.8, .7, s * 1.8], [1.6, 4.9, s * 1.6], .09, BOARD_DARK, 4); beam(k, [1.8, .7, s * 1.8], [-1.6, 4.9, s * 1.6], .09, BOARD_DARK, 4); beam(k, [s * 1.8, .7, -1.8], [s * 1.6, 4.9, 1.6], .09, BOARD_DARK, 4); }
  k.box(4.6, .3, 4.6, BOARD_DARK, { y: 5.75 }).tube(2.05, 2.15, 3, 14, BOARD, { y: 7.4 }); for (const y of [6.3, 7.35, 8.4]) k.tube(2.15, 2.18, .12, 14, STEEL_DARK, { y }, 0, true); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832; k.box(.05, 3, .05, BOARD_DARK, { x: Math.cos(a) * 2.09, y: 7.4, z: Math.sin(a) * 2.09, ry: -a }); }
  k.tube(.12, 2.5, 1.3, 14, SLATE, { y: 9.5 }).tube(.13, .13, .4, 6, STEEL_DARK, { y: 10.2 }); beam(k, [-1.2, 5.6, 1.9], [-1.3, 3.2, 2.7], .11, STEEL_DARK, 6); ladder(k, [.6, 0, 2.3], [.6, 8.9, 2.25], 17, .5);
  k.frame(); beam(k, [5.6, -.1, .4], [2.25, 5.15, .4], .17, BOARD_PALE); beam(k, [5.2, -.1, -1.2], [2.25, 5.15, -.7], .15, BOARD_PALE); k.box(1.4, .3, 2.6, STONE, { x: 5.5, y: .1, z: -.3 });
  k.block(1.9, 1.2, 1.3, .08, STEEL_DARK, { x: -3.6, y: .6, z: 4 }).tube(.4, .38, .95, 10, RUST, { x: -5.2, y: .47, z: 3.4 }).tube(.4, .38, .95, 10, BLUE, { x: -5.6, y: .4, z: 4.6, rx: Math.PI / 2, ry: .4 });
  tree(p, 8.4, -5.4, 9, 3.2); tree(p, -5.4, -7, 6.4, 2.4);
  return { geometry: p.build(), yards: [{ x: 0, z: 0, hx: 9.5, hz: 9, of: 1 }] };
}

/** A strip that has been cut and baled, and the wagon that has come for it. */
function bales(): Scene {
  const p = new Pile(53), k = p.still; for (const [x, z, t] of [[-15, 26, .3], [-8, 18, .2], [-16, 8, -.2], [-5, 2, .5], [-13, -10, .1], [-3, -18, 1.2], [6, 22, .4], [4, 9, -.1], [9, -4, .3], [7, -20, .2]] as const) bale(k, x, z, t); bale(k, -15.2, -23, .9); bale(k, -13.6, -24.3, .9); bale(k, -14.4, -23.6, .9, .95, 1.72);
  cart(k, { x: -10.5, z: 13.5, ry: .42 }, 5.6, 1.05); k.frame({ x: -10.5, z: 13.5, ry: .42 }); for (let y = 0; y < 4; y++) for (let z = 0; z < 4 - (y > 2 ? 1 : 0); z++) for (const x of [-.56, .56]) k.block(1.08, .6, 1.24, .06, (y + z) % 2 ? STRAW : STRAW_DIM, { x, y: 1.48 + y * .61, z: -2.0 + z * 1.3 + (y > 2 ? .6 : 0) }, .06); for (const z of [-2.75, 2.75]) for (const x of [-.95, .95]) k.box(.1, 2.2, .1, BOARD_DARK, { x, y: 2.1, z }); k.frame();
  return { geometry: p.build(), yards: [{ x: -4, z: 1, hx: 19, hz: 33, of: 0 }] };
}

/** A tractor that stopped where it was, with the swathe it cut behind it. */
function tractor(): Scene {
  const p = new Pile(61), k = p.still; k.frame({ x: 0, z: -14, ry: .14 });
  k.block(1.15, 1.0, 2.3, .12, MUSTARD, { y: 1.45, z: -1.35 }).box(.95, .85, .12, DARK, { y: 1.42, z: -2.52 }).box(1.2, .7, 1.8, STEEL_DARK, { y: .95, z: -.6 }).block(1.5, .5, 1.5, .1, MUSTARD, { y: 1.35, z: .8 }).block(.6, .6, .18, .05, DARK, { y: 1.95, z: 1.25 }).box(.55, .14, .5, DARK, { y: 1.68, z: .95 }); k.tube(.07, .07, 1.1, 6, STEEL_DARK, { x: .32, y: 2.4, z: -1.5 }); beam(k, [0, 1.8, -.1], [0, 2.15, .35], .04, STEEL_DARK); k.ring(.24, .035, DARK, { y: 2.17, z: .37, rx: .9 }, [5, 12]);
  for (const s of [-1, 1]) { wheel(k, s * 1.15, .98, .75, .98, .52, TRIM); wheel(k, s * .86, .56, -2.0, .56, .32, TRIM); k.block(.56, .12, 1.6, .04, MUSTARD, { x: s * 1.15, y: 2.06, z: .75 }); for (const z of [-.15, 1.5]) k.box(.07, 1.5, .07, STEEL_DARK, { x: s * .72, y: 2.45, z }); } k.block(1.8, .12, 2.1, .04, TRIM, { y: 3.22, z: .7 });
  // The baler, with one half out of it.
  k.box(.16, .16, 1.6, STEEL_DARK, { y: .7, z: 2.3 }).block(2.0, 1.75, 2.1, .3, BLUE, { y: 1.35, z: 4.1 }).box(2.1, .3, 1.0, STEEL_DARK, { y: .45, z: 3.0 }).block(1.9, 1.5, .14, .05, BLUE, { y: 2.2, z: 5.5, rx: -.7 }); for (const s of [-1, 1]) wheel(k, s * 1.2, .5, 4.3, .5, .3, STEEL_DARK); k.frame();
  bale(k, -.75, -8.4, .14, .9, .25); bale(k, .1, 3, .3); bale(k, -.3, 16, -.1); bale(k, .4, 28, .2); tree(p, 9, -18, 7.6, 2.9);
  return { geometry: p.build(), yards: [{ x: 0, z: 6, hx: 3.1, hz: 34, of: 2 }] };
}

/** An oak by itself, with an old tyre on a rope for whoever was a child here. */
function oak(): Scene {
  const p = new Pile(71), k = p.still, d = p.dice; beam(k, [0, -.3, 0], [.4, 4.6, 0], .95, BARK, 8, .62); for (let i = 0; i < 5; i++) { const a = i * 1.3; beam(k, [Math.cos(a) * 1.7, -.1, Math.sin(a) * 1.7], [Math.cos(a) * .3, 1.5, Math.sin(a) * .3], .22, BARK, 5, .4); }
  const limb = (b: V, w: number): void => beam(k, [.35, 4.2, 0], b, w, BARK, 6, w * .5); limb([-4.4, 5.8, 1.2], .36); limb([3.8, 7.2, -1.4], .4); limb([.4, 8.4, 1.6], .42); limb([-1.8, 7.6, -2.6], .3);
  const crown = p.move((_x, y) => Math.min(.5, Math.max(0, y - 4) * .035)); for (const [x, y, z, r, c] of [[0, 10.4, 0, 3.5, LEAF], [-3.7, 8.3, .8, 2.7, LEAF_LIGHT], [3.8, 8.7, -.8, 2.9, LEAF_DARK], [.6, 8.4, 2.9, 2.6, LEAF], [-1.4, 8.6, -3, 2.7, LEAF_DARK], [2.4, 11, 1.6, 2.2, LEAF_LIGHT], [-2.2, 11, -.6, 2.3, LEAF]] as const) lump(crown, d, r, c, { x, y, z, sy: .82 }, .13, 1);
  // (it hangs from the limb that comes out over the road side, and swings)
  const ride = p.move((_x, y) => Math.max(0, 5.6 - y) * .10); ride.box(.06, 4.3, .06, 0xb08d57, { x: -3.9, y: 3.5, z: 1.1 }).ring(.62, .22, RUBBER, { x: -3.9, y: .95, z: 1.1, ry: .5 }, [7, 16]);
  k.block(2.4, .14, .6, .03, BOARD_PALE, { x: 3.4, y: .62, z: 3 }).block(2.4, .6, .1, .03, BOARD_PALE, { x: 3.4, y: 1.1, z: 2.72 }); for (const s of [-1, 1]) k.box(.14, .6, .5, BOARD_DARK, { x: 3.4 + s, y: .3, z: 3 });
  for (let i = 0; i < 13; i++) k.block(d.range(.9, 1.4), d.range(.55, .8), .7, .12, STONE, { x: -7 + i * 1.12, y: .32, z: -6 + .1 * i, ry: d.range(-.15, .15) }, .12); for (let i = 0; i < 9; i++) k.block(d.range(.9, 1.3), .5, .6, .1, STONE, { x: -6.3 + i * 1.2, y: .92, z: -5.95 + .1 * i, ry: d.range(-.1, .1) }, .12);
  return { geometry: p.build(), yards: [{ x: 0, z: 0, hx: 8, hz: 7.5, of: 1 }] };
}

/** A farmhouse, and its washing. */
function house(): Scene {
  const p = new Pile(83), k = p.still; k.frame({ x: 3, z: -3, ry: -.42 }); k.box(9, 4.8, 6.4, TRIM, { y: 2.4 }).box(9.3, .5, 6.7, STONE, { y: .25 }); const roof = new THREE.Shape([[-3.2, 0], [0, 3], [3.2, 0]].map(([x, y]) => new THREE.Vector2(x, y))); k.add(new THREE.ExtrudeGeometry(roof, { depth: 9, bevelEnabled: false }), TRIM, { x: -4.5, y: 4.8, ry: Math.PI / 2 });
  for (const s of [-1, 1]) k.box(10, .2, 4.9, s > 0 ? SLATE : 0x5a6571, { y: 6.32, z: s * 1.78, rx: s * .752 }); k.box(1, 2.6, 1, STONE, { x: 2.6, y: 8, z: -.6 }).box(1.2, .2, 1.2, BOARD_DARK, { x: 2.6, y: 9.3, z: -.6 });
  for (const x of [-3, 0, 3]) k.box(1.2, 1.2, .1, 0x46546a, { x, y: 3.7, z: 3.22 }).box(1.4, .12, .16, BLUE, { x, y: 3.04, z: 3.26 }).box(.08, 1.2, .14, TRIM, { x, y: 3.7, z: 3.24 }); for (const x of [-3, 3]) k.box(1.2, 1.3, .1, 0x46546a, { x, y: 1.6, z: 3.22 }).box(.08, 1.3, .14, TRIM, { x, y: 1.6, z: 3.24 }); k.box(1.2, 2.2, .1, BLUE, { y: 1.3, z: 3.23 }); for (const z of [-1.4, 1.4]) k.box(.1, 1.2, 1.1, 0x46546a, { x: -4.53, y: 3.5, z }).box(.1, 1.3, 1.1, 0x46546a, { x: -4.53, y: 1.5, z });
  k.box(9.6, .16, 2.6, SLATE, { y: 2.95, z: 4.4, rx: .16 }).box(9.4, .3, 2.4, BOARD, { y: .2, z: 4.4 }); for (const x of [-4.4, -1.5, 1.5, 4.4]) k.box(.18, 2.6, .18, TRIM, { x, y: 1.5, z: 5.4 }); k.frame();
  // The line: from post to post, and the sheets are off it to one side of the wind.
  const a: V = [-12.5, 2.35, 7.5], b: V = [-4.2, 2.35, 9.5]; for (const q of [a, b]) k.box(.16, 2.5, .16, BOARD_DARK, { x: q[0], y: 1.2, z: q[2] }).box(1.1, .12, .12, BOARD_DARK, { x: q[0], y: 2.35, z: q[2], ry: 1.3 }); beam(k, a, b, .025, 0xb08d57, 4);
  const cloth = p.move((_x, y) => 1 + Math.min(1, Math.max(0, 2.35 - y) / 1.7)), way = Math.atan2(-(b[2] - a[2]), b[0] - a[0]); for (const [i, c] of [TRIM, BLUE, TRIM, MUSTARD, TRIM].entries()) { const u = .1 + i * .2, w = i % 2 ? .9 : 1.45, h = i % 2 ? 1.1 : 1.65; for (const flip of [0, Math.PI]) cloth.add(new THREE.PlaneGeometry(w, h, 3, 4), c, { x: lerp(a[0], b[0], u), y: 2.35 - h / 2, z: lerp(a[2], b[2], u), ry: way + flip }); }
  for (let i = 0; i < 17; i++) k.box(.13, 1, .08, TRIM, { x: -13 + i * .95, y: .5, z: 12.4 }); for (const y of [.35, .75]) k.box(15.4, .1, .06, TRIM, { x: -5.4, y, z: 12.34 });
  tree(p, 11.5, -8, 11, 4, true); tree(p, -7.4, -9, 7.4, 2.7);
  return { geometry: p.build(), yards: [{ x: -1, z: 1, hx: 14, hz: 13, of: 1 }, { x: -24, z: 4, hx: 11, hz: 1.6, of: 1 }] };
}

/** All the straw of last year, with a cloth over the top of it. */
function stack(): Scene {
  const p = new Pile(97), k = p.still, d = p.dice; k.frame({ ry: -.35 });
  for (const [tier, [w, z, x0]] of ([[7, 3, 0], [6, 3, .5], [5, 2, .9], [3, 2, 1.6]] as const).entries()) for (let i = 0; i < w; i++) for (let j = 0; j < z; j++) { if (i && i < w - 1 && j && j < z - 1) continue; k.block(1.62, 1.1, 1.62, .1, (i + j + tier) % 2 ? STRAW : STRAW_DIM, { x: (i - (w - 1) / 2) * 1.66 + x0 * .4, y: .55 + tier * 1.12, z: (j - (z - 1) / 2) * 1.66 - tier * .2, ry: d.range(-.03, .03) }, .07); }
  ladder(k, [-1.6, 0, 4.5], [-1.4, 4.0, 2.0], 10, .5); beam(k, [2.6, 0, 3.9], [2.9, 2.2, 2.7], .035, BOARD_PALE); for (const x of [-.16, 0, .16]) k.box(.03, .5, .03, STEEL_DARK, { x: 2.94 + x, y: 2.4, z: 2.6, rx: -.45 }); k.box(4, .08, 3.6, BLUE, { x: .7, y: 5.1, z: -.7, rz: .03 }); const flap = p.move((_x, y) => 1 + Math.min(1, Math.max(0, 5.1 - y) / 1.5)); for (const flip of [0, Math.PI]) flap.add(new THREE.PlaneGeometry(4, 1.5, 5, 3), BLUE, { x: .7, y: 4.35, z: 1.12, ry: flip });
  lump(k, d, 1.7, STRAW, { x: -5.4, y: .2, z: 3.4, sy: .55 }, .15); lump(k, d, 1.1, STRAW_DIM, { x: -3.9, y: .1, z: 4.5, sy: .5 }, .15); k.frame(); bale(k, -8, -5, .4); bale(k, -9.4, -2.2, 1.1); tree(p, 9.5, -6, 8, 3);
  return { geometry: p.build(), yards: [{ x: -1, z: 0, hx: 12, hz: 10, of: 0 }] };
}

/** Where the pumpkins are sold: a stall, a wagon of them, and one that nobody could lift. */
function stall(): Scene {
  const p = new Pile(103), k = p.still, d = p.dice; k.frame({ x: 2, z: -3, ry: -.4 }); k.box(6.4, .14, 4.2, BOARD, { y: 1 }).box(6.4, 1, .1, BOARD_PALE, { y: .5, z: 2 }).box(6.6, 2.9, .12, BOARD, { y: 1.45, z: -2.1 }); for (const x of [-3.1, 3.1]) for (const z of [-2, 2]) k.box(.16, 3.1, .16, BOARD_DARK, { x, y: 1.55, z }); for (let i = 0; i < 8; i++) k.box(.86, .1, 5.6, i % 2 ? TRIM : MUSTARD, { x: -3.02 + i * .863, y: 3.3, z: .5, rx: .20 }); for (let i = 0; i < 6; i++) pumpkin(k, d.range(.3, .42), { x: -2.6 + i * 1.02, y: 1.07, z: 1.2 + (i % 2) * .3, ry: i }); k.frame();
  cart(k, { x: -7.5, z: 4.4, ry: .55 }, 4.4, 1.05); k.frame({ x: -7.5, z: 4.4, ry: .55 }); for (const s of [-1, 1]) for (const y of [1.4, 1.8]) k.box(.08, .2, 4.4, BOARD_PALE, { x: s * 1.12, y }).box(2.3, .2, .08, BOARD_PALE, { y, z: s * 2.2 }); for (let i = 0; i < 15; i++) { const tier = i < 9 ? 0 : i < 13 ? 1 : 2; pumpkin(k, d.range(.46, .6), { x: tier ? (i % 2 - .5) * .9 : (i % 3 - 1) * .72, y: 1.2 + tier * .66, z: tier === 2 ? (i - 13.5) * 1 : tier ? ((i - 9 >> 1) - .5) * 1.5 : (Math.floor(i / 3) - 1) * 1.35, ry: i * 1.7 }); } k.frame();
  k.box(3.4, .24, 3.4, BOARD_DARK, { x: -9, y: .12, z: -6 }); pumpkin(k, 1.75, { x: -9, y: .24, z: -6, ry: .3 }); for (let i = 0; i < 5; i++) { const x = -2.4 + i * 1.25, z = 7.8 + (i % 2) * .5; k.box(1.05, .7, .9, BOARD_PALE, { x, y: .35, z, ry: i * .13 }, .08); pumpkin(k, .4, { x, y: .62, z, ry: i }); } k.box(1.05, .7, .9, BOARD_PALE, { x: -1.7, y: 1.05, z: 8 }, .08);
  tree(p, 9, -8, 10, 3.7, true);
  return { geometry: p.build(), yards: [{ x: -1, z: 0, hx: 13, hz: 12, of: 1 }] };
}

/** A white chapel with nobody in it. */
function chapel(): Scene {
  const p = new Pile(109), k = p.still; k.frame({ ry: -.5 }); k.box(6, 4.4, 10, TRIM, { y: 2.2 }).box(6.3, .5, 10.3, STONE, { y: .25 }); const roof = new THREE.Shape([[-3, 0], [0, 3.8], [3, 0]].map(([x, y]) => new THREE.Vector2(x, y))); k.add(new THREE.ExtrudeGeometry(roof, { depth: 10, bevelEnabled: false }), TRIM, { y: 4.4, z: -5 }); for (const s of [-1, 1]) k.box(.2, 5.2, 10.7, s > 0 ? SLATE : 0x5a6571, { x: s * 1.66, y: 6.42, rz: s * .668 });
  k.box(2.6, 9.4, 2.6, TRIM, { y: 4.7, z: 5.4 }).box(2.9, .24, 2.9, STONE, { y: 9.4, z: 5.4 }).add(new THREE.ConeGeometry(1.95, 5.6, 4), SLATE, { y: 12.3, z: 5.4, ry: Math.PI / 4 }); for (const [x, ry] of [[1.32, 0], [-1.32, 0]] as const) k.box(.08, 1.4, .9, DARK, { x, y: 8, z: 5.4, ry }); k.box(.9, 1.4, .08, DARK, { y: 8, z: 6.72 }).box(1.3, 2.4, .1, BOARD_DARK, { y: 1.4, z: 6.72 }); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) k.box(.08, 1.9, .8, 0x46546a, { x: s * 3.02, y: 2.5, z: -3 + i * 2.7 }); k.frame();
  for (let i = 0; i < 6; i++) k.block(.6, .9, .16, .05, STONE, { x: -8 + (i % 3) * 1.6, y: .4, z: 2 + Math.floor(i / 3) * 2.4, rz: (i % 2 - .5) * .16 }, .1); tree(p, 6.5, -4, 11, 3.6, true); tree(p, 7, 5.5, 8, 2.8);
  return { geometry: p.build(), yards: [{ x: -1, z: 1, hx: 11, hz: 10, of: 1 }] };
}

const SCENES = { barn, silo, pump, tank, bales, tractor, oak, house, stack, stall, chapel } as const;
type Kind = keyof typeof SCENES;
/** One to every `CELL` metres of the road, from here on: what it is, which side of the road, how far off. Each stop of the fight begins at the first of its line. */
const CELL = FIELD / 2, FIRST = -94;
const LAYOUT: readonly (readonly [Kind, -1 | 1, number])[] = [
  ['barn', -1, 41], ['pump', 1, 28], ['bales', -1, 34], ['oak', 1, 27], ['silo', -1, 38], ['tractor', 1, 25], ['stack', -1, 31], ['house', 1, 40],
  ['stall', -1, 41], ['tank', 1, 40], ['oak', -1, 42], ['silo', 1, 46], ['bales', -1, 47], ['house', 1, 46], ['pump', -1, 38], ['stack', 1, 42],
  ['tank', -1, 26], ['barn', 1, 42], ['tractor', -1, 24], ['oak', 1, 29], ['house', -1, 41], ['bales', 1, 34], ['silo', -1, 40], ['pump', 1, 27],
  ['stack', -1, 29], ['oak', 1, 26], ['chapel', -1, 44], ['tank', 1, 27], ['barn', -1, 42], ['tractor', 1, 25], ['pump', -1, 26], ['silo', 1, 38],
];

// ---- what goes on and on -------------------------------------------------------------------------------------------------

const SPAN = 36, POLES_X = -20.5;
/** A telegraph pole, and its wires as far as the next. (The crows sit on it, and on the fences and the gateposts: they know those by their names, and where on each there is room for two.) */
function telegraph(): THREE.BufferGeometry {
  const p = new Pile(7), k = p.still; k.tube(.13, .2, 8.8, 7, BOARD, { y: 4.2 }); k.box(2.5, .16, .16, BOARD_DARK, { y: 7.9 }).box(1.8, .16, .16, BOARD_DARK, { y: 7.1 }); beam(k, [-.7, 7.85, .1], [0, 7.2, .12], .04, STEEL_DARK, 3); beam(k, [.7, 7.85, .1], [0, 7.2, .12], .04, STEEL_DARK, 3);
  const at: V[] = [[-1.1, 8.08, 0], [-.45, 8.08, 0], [.45, 8.08, 0], [1.1, 8.08, 0], [-.75, 7.28, 0], [.75, 7.28, 0]]; for (const [x, y] of at) k.box(.12, .2, .12, TRIM, { x, y });
  const wire = p.move((_x, _y, z) => .20 * Math.sin(Math.PI * Math.min(1, Math.max(0, -z / SPAN)))), N = 7; for (const [i, [x, y]] of at.entries()) { const sag = 1.25 + (i % 3) * .12, on = (u: number): V => [x, y + .08 - sag * 4 * u * (1 - u), -u * SPAN]; for (let j = 0; j < N; j++) beam(wire, on(j / N), on((j + 1) / N), .021, 0x3b3834, 3); }
  return p.build();
}
/** The hedges of one field: the one that crosses the road, with a gap for it and a post at each side of that; and one along each side, well out. */
function hedges(): THREE.BufferGeometry {
  const p = new Pile(29), k = p.still, d = p.dice, LEAVES = [LEAF, LEAF_DARK, 0x8c7a42, LEAF, 0x6f5a34, 0x94733a], leaf = (i: number): number => LEAVES[(i * 5 + Math.floor(d.next() * 2)) % LEAVES.length];
  for (const s of [-1, 1]) {
    k.block(.42, 1.35, .42, .06, TRIM, { x: s * 9.3, y: .66, z: 0 }).block(.56, .16, .56, .04, STONE, { x: s * 9.3, y: 1.4, z: 0 });
    // (thick at the foot, and untrimmed on top)
    for (let x = 11, i = 0; x < 63; x += 2.5, i++) { const big = x < 17 ? .8 : d.range(.95, 1.3), at = s * (x + d.range(-.3, .3)), z = d.range(-.35, .35); lump(k, d, 1, leaf(i + 1), { x: at, y: big * .5, z, ry: d.range(-.3, .3), sx: big * 1.6, sy: big * .85, sz: big * .8 }, .16); lump(k, d, 1, leaf(i), { x: at + d.range(-.7, .7), y: big * d.range(1.05, 1.35), z: z + d.range(-.2, .2), sx: big * d.range(.6, 1.1), sy: big * d.range(.5, .75), sz: big * .6 }, .26); }
    for (let z = -FIELD / 2 + 3, i = 0; z < FIELD / 2 - 1; z += 5, i++) { if (Math.abs(z + s * 40) < 7) continue; const big = d.range(1.1, 1.6); lump(k, d, 1, leaf(i), { x: s * (66 + d.range(-.5, .5)), y: big * .62, z, ry: d.range(-.3, .3), sx: big * .8, sy: big * d.range(.8, 1.15), sz: big * 2.1 }, .22); }
    for (const [x, z, h] of [[43, -.6, 7.4], [60, .6, 9], [66, s * 64, 8], [65, s * -70, 9.6]] as const) tree(p, s * (x + d.range(-2, 2)), z, h, h * .32);
  }
  return p.build();
}
/** A fence across it half way down. */
function fence(): THREE.BufferGeometry {
  const p = new Pile(43), k = p.still, d = p.dice; for (const s of [-1, 1]) { for (let i = 0; i <= 14; i++) k.box(.17, 1.4, .17, BOARD_PALE, { x: s * (9.3 + i * 3.8), y: .68, z: d.range(-.05, .05), rz: d.range(-.05, .05) }, .1); for (let i = 0; i < 7; i++) for (const y of [.55, 1.08]) k.box(7.7, .13, .07, BOARD_PALE, { x: s * (13.1 + i * 7.6), y: y + d.range(-.04, .04), z: .1, rz: d.range(-.008, .008) }, .1); }
  return p.build();
}
/** One of hundreds: a pumpkin with a leaf or two of its vine. */
function onVine(): THREE.BufferGeometry {
  const p = new Pile(5), k = p.still; pumpkin(k, .5, {}); const l = p.move(() => .03); for (const [x, z, r, t, c] of [[.78, .16, .32, .3, 0x8a7436], [-.62, .52, .36, -.4, 0x6f5d2c], [.14, -.78, .34, .5, 0x9c8440]] as const) l.add(new THREE.CircleGeometry(r, 4), c, { x, y: .2, z, rx: -1.35 + t * .3, rz: t * 3 }); return p.build();
}
const LANES = 8, VINE = 2.65;

/** A material for all of it: the game's own matt one, and what is loose in it goes with the gusts. `haze`: how much of the distance is let get at it. */
export function solidMaterial(u: LandUniforms, haze = 1): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.name = haze < 1 ? 'Seen through the haze' : 'Farm';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float sway; uniform float uTime, uBlown, uGusty; ${NOISE_GLSL}`).replace('#include <begin_vertex>', /* glsl */`vec3 transformed = position;
      if (sway > 0.) {
        #ifdef USE_INSTANCING
          vec3 on = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz + position;
        #else
          vec3 on = (modelMatrix * vec4(position, 1.)).xyz;
        #endif
        float g = n1(vec2((on.x * .32 - on.z * .95 - uBlown) / 14., 3.)), w = uTime * 2.1 + on.x * .13 + on.z * .11;
        if (sway <= 1.) transformed += sway * uGusty * vec3(.9 * sin(w) * (.3 + g) + .5 * g, .18 * sin(w * 1.7), -.9 * g - .5 * sin(w * 1.3) * (.3 + g));
        // (cloth: hung by its upper edge, and away with the wind from there)
        else { float d = sway - 1., k = clamp(.25 + g * .9, 0., 1.) * min(uGusty, 1.); transformed.z -= d * (1.25 * k + .22 * sin(uTime * 9. - d * 5. + on.x * 2.) * (.3 + k)); transformed.y += d * d * .8 * k; }
      }`);
    if (haze < 1) s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', `float fogFactor = smoothstep(fogNear, fogFar, vFogDepth) * ${haze.toFixed(2)}; gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);`);
  };
  m.customProgramCacheKey = () => m.name; return m;
}

/** His pole: a stout old post with its top open, on a bare mound; what is left of its crossbar, low down; and a can on a wire. */
export function hisPole(): THREE.BufferGeometry {
  const p = new Pile(131), k = p.still, d = p.dice, OLD = 0x7c6853, SPLIT = 0x4a3c30;
  // (3.1 m to the top of it from the road)
  k.add(new THREE.CylinderGeometry(.185, .245, 3.0, 8, 4), OLD, { y: 1.6, ry: .2 }, 0, (v, c) => { c.multiplyScalar(.86 + .10 * Math.sin(v.y * 7 + v.x * 20) + .10 * (v.y + 1.5) / 3); }); k.tube(.15, .185, .10, 8, 0xa08c70, { y: 3.05, ry: .2 });
  for (const [a, y, h] of [[1.2, 2.3, 1.3], [2.0, 1.2, 1.0], [.6, .9, .9], [2.7, 2.5, .8], [-.4, 1.9, 1.1]] as const) k.box(.03, h, .03, SPLIT, { x: Math.cos(a) * (.235 - y * .018), y, z: Math.sin(a) * (.235 - y * .018), ry: -a }); k.block(.12, .5, .07, .02, 0x9a866a, { x: .16, y: 2.75, z: .12, rz: -.16, ry: .6 });
  // Wire that has been round it so long that it has grown in.
  for (let i = 0; i < 4; i++) k.ring(.212, .016, 0x6d7278, { y: 2.18 + i * .055, rx: Math.PI / 2 + d.range(-.12, .12), rz: d.range(0, 3) }, [4, 12]); beam(k, [.2, 2.25, .08], [.46, 1.98, .22], .012, 0x6d7278, 3); beam(k, [.46, 1.98, .22], [.40, 1.78, .3], .012, 0x6d7278, 3);
  // The bar: an arm and a half.
  k.frame({ y: 1.32, z: .25, rz: .13 }); k.block(1.12, .2, .09, .02, 0x8d7558, { x: -.46 }).block(.52, .2, .09, .02, 0x8d7558, { x: .34 }); for (const [y, l] of [[.06, .26], [0, .16], [-.06, .30]] as const) k.box(l, .045, .06, 0xb09a7a, { x: .58 + l / 2, y, rz: y }); for (const [x, y] of [[-.06, .05], [.07, -.04]] as const) k.tube(.03, .03, .04, 6, 0x5f656c, { x, y, z: .06, rx: Math.PI / 2 }); k.box(.05, .012, .06, 0x5f656c, { x: -.93, y: .1, z: 0 }); k.frame();
  // (it hangs from the nail at the end of the long one, and swings there)
  const can = p.move((_x, y) => Math.min(.12, Math.max(0, 1.3 - y) * .16)); beam(can, [-.93, 1.31, .27], [-.93, .98, .27], .009, 0x6d7278, 3); can.tube(.125, .125, .3, 9, RUST, { x: -.93, y: .83, z: .27, rz: .14 }).tube(.132, .132, .03, 9, 0x6e4630, { x: -.93, y: .95, z: .27, rz: .14 }).tube(.132, .132, .03, 9, 0x6e4630, { x: -.93, y: .71, z: .27, rz: .14 }).add(new THREE.CircleGeometry(.112, 9), 0x3a2a20, { x: -.925, y: .985, z: .27, rx: -Math.PI / 2 });
  // The mound, a few stones to keep the post up, and some of what tried to grow there.
  const heap = new THREE.SphereGeometry(1, 19, 6, 0, Math.PI * 2, 0, Math.PI / 2), q = heap.getAttribute('position'); for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), a = Math.atan2(z, x), r = 1 + (1 - y) * (.10 * Math.sin(a * 3 + 1) + .07 * Math.sin(a * 7)); q.setXYZ(i, x * r, y * (1 + .16 * Math.sin(a * 5 + y * 6) * (1 - y)), z * r); }
  const mound = heap.toNonIndexed(); mound.computeVertexNormals(); heap.dispose(); k.add(mound, SOIL, { x: .35, y: -.07, sx: 2.3, sy: .43, sz: 2.05 }, 0, (v, c) => { c.multiplyScalar(.86 + .22 * v.y + .06 * Math.sin(v.x * 9 + v.z * 7)); });
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + d.range(-.2, .2), r = d.range(.36, .52); k.block(d.range(.2, .34), d.range(.14, .24), d.range(.18, .28), .05, STONE, { x: Math.cos(a) * r, y: .38, z: Math.sin(a) * r, ry: d.range(0, 3), rx: d.range(-.3, .3) }, .14); }
  for (let i = 0; i < 6; i++) { const a = d.range(0, 6.28), r = d.range(1.0, 1.9), x = .35 + Math.cos(a) * r, z = Math.sin(a) * r; beam(k, [x, .1, z], [x + d.range(-.2, .2), d.range(.3, .5), z + d.range(-.2, .2)], .016, 0x6b5636, 3); }
  return p.build();
}

/** Everything that stands there, and is stood up again further on once it has gone by. */
export class MayfieldFarm {
  readonly root = new THREE.Group();
  readonly solid: THREE.MeshLambertMaterial;
  private readonly scenes = new Map<Kind, { mesh: THREE.Mesh; scene: Scene; cell: number }>();
  private readonly wheel: THREE.Mesh;
  private readonly rows: { mesh: THREE.InstancedMesh; every: number; from: number; put: (n: number, m: THREE.Matrix4) => THREE.Matrix4; first: number }[] = [];
  private readonly vines: THREE.InstancedMesh; private vineFirst = 1e9; private patchA = 0; private patchB = 0;
  /** Where no wheat stands just now. */
  readonly yards: Yard[] = []; moved = true;
  private turn = 0; private turnWas = 0; private first = 1e9;

  constructor(parent: THREE.Object3D, u: LandUniforms) {
    this.solid = solidMaterial(u); this.root.name = 'The farms at Mayfield'; parent.add(this.root);
    for (const kind of Object.keys(SCENES) as Kind[]) { const scene = SCENES[kind](), mesh = new THREE.Mesh(scene.geometry, this.solid); mesh.name = kind; mesh.visible = false; this.root.add(mesh); this.scenes.set(kind, { mesh, scene, cell: -1 }); }
    this.wheel = new THREE.Mesh(pumpWheel(), this.solid); this.wheel.name = 'Wheel of the wind pump'; const pump_ = this.scenes.get('pump')!; this.wheel.position.set(...pump_.scene.hub!); pump_.mesh.add(this.wheel);
    this.row('Telegraph', telegraph(), 17, SPAN, 20, (n, m) => m.makeTranslation(POLES_X, 0, -n * SPAN));
    this.row('Hedges', hedges(), 4, FIELD, FIELD / 2, (n, m) => m.makeRotationY(n % 2 ? Math.PI : 0).setPosition(0, 0, FIRST_HEDGE - n * FIELD));
    this.row('Fences', fence(), 3, FIELD, 6, (n, m) => m.makeRotationY(n % 2 ? Math.PI : 0).setPosition(0, 0, FIRST_HEDGE + FIELD / 2 - n * FIELD));
    this.vines = new THREE.InstancedMesh(onVine(), this.solid, 40 * LANES * 2); this.vines.name = 'Pumpkins'; this.vines.frustumCulled = false; this.vines.visible = false; this.root.add(this.vines);
    // (whoever falls on a farm falls on the ground beside it)
    this.root.traverse(o => { o.raycast = () => { /* it is only there to be looked at */ }; });
  }
  private row(name: string, g: THREE.BufferGeometry, count: number, every: number, from: number, put: (n: number, m: THREE.Matrix4) => THREE.Matrix4): void {
    const mesh = new THREE.InstancedMesh(g, this.solid, count); mesh.name = name; mesh.frustumCulled = false; this.root.add(mesh); this.rows.push({ mesh, every, from, put, first: 1e9 });
  }

  reset(): void { this.first = this.vineFirst = 1e9; for (const r of this.rows) r.first = 1e9; for (const s of this.scenes.values()) { s.cell = -1; s.mesh.visible = false; } }

  step(dt: number, wind: number): void { this.turnWas = this.turn; this.turn += dt * (.6 + wind * .16); if (this.turn > 1e4) { this.turn -= 1e4; this.turnWas -= 1e4; } }

  /** `z`: where the lens is. `patch`: where the pumpkins begin and leave off. */
  present(alpha: number, z: number, patch: THREE.Vector2): void {
    this.wheel.rotation.z = -lerp(this.turnWas, this.turn, alpha);
    for (const r of this.rows) {
      const start = Math.floor((-z - r.from) / r.every); if (start === r.first) continue; r.first = start;
      for (let i = 0; i < r.mesh.count; i++) r.mesh.setMatrixAt(i, r.put(start + i, _m)); r.mesh.instanceMatrix.needsUpdate = true;
    }
    this.place(z); this.grow(z, patch);
  }

  /** The next six places down the road: what is laid out for each, stood there. */
  private place(z: number): void {
    const first = Math.max(0, Math.ceil((FIRST - 46 - z) / CELL)); if (first === this.first) return; this.first = first; const used = new Set<Kind>(); this.yards.length = 0; this.moved = true;
    for (let n = first; n < first + 6; n++) {
      const [kind, side, x] = LAYOUT[wrap(n, LAYOUT.length)]; if (used.has(kind)) continue; used.add(kind); const s = this.scenes.get(kind)!, d = new Dice(n * 7919 + 13); d.next();
      // (on the left the telegraph goes by in front of it, and it stands half way between two of the poles)
      const middle = FIRST - n * CELL, at = side < 0 ? -(Math.round(-middle / SPAN - .5) + .5) * SPAN : middle + d.range(-9, 9);
      s.cell = n; s.mesh.visible = true; s.mesh.position.set(side * x, .1, at); s.mesh.scale.x = side; s.mesh.updateMatrixWorld(true);
      for (const y of s.scene.yards) this.yards.push({ x: side * (x + y.x), z: at + y.z, hx: y.hx, hz: y.hz, of: y.of });
    }
    for (const [kind, s] of this.scenes) if (!used.has(kind)) { s.mesh.visible = false; s.cell = -1; }
  }

  /** Pumpkins, along the ridges, wherever there is a patch. */
  private grow(z: number, patch: THREE.Vector2): void {
    const first = Math.floor((-z + 2) / VINE); if (first === this.vineFirst && patch.x === this.patchA && patch.y === this.patchB) return; this.vineFirst = first; this.patchA = patch.x; this.patchB = patch.y; let up = 0;
    if (patch.x > z - 40 * VINE && patch.y < z + 2) for (let n = first; n < first + 40; n++) for (let j = 0; j < LANES * 2; j++) {
      const d = new Dice(n * 7919 + j * 104729 + 71); d.next(); d.next(); if (d.next() > .70) continue; const side = j % 2 ? 1 : -1, lane = j >> 1, at = -(n + d.range(.1, .9)) * VINE; if (at > patch.x || at < patch.y) continue;
      const size = lerp(.62, 1.35, d.next() ** 1.6), x = FIRST_RIDGE + lane * RIDGES + d.range(-.42, .42); _s.set(size, size * d.range(.82, 1.12), size); _q.setFromEuler(_e.set(d.range(-.16, .16), d.range(0, 6.28), d.range(-.16, .16))); this.vines.setMatrixAt(up++, _m.compose(_a.set(side * x, .09, at), _q, _s));
    }
    // (one of no size is left, for the loading screen to make ready)
    this.vines.visible = up > 0; if (!up) this.vines.setMatrixAt(up++, _m.makeScale(0, 0, 0)); this.vines.count = up; this.vines.instanceMatrix.needsUpdate = true;
  }
}

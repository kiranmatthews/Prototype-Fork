import * as THREE from 'three';
import { clamp, Dice, lerp, smooth, type Kit } from './gorgonKit';
import { bothSides, restFrame, SkinRig, type Joint, type RigPlan, type Socket, type V3 } from './skinRig';

// HANK, as bones: three metres of him to the top of his hat, which is a head more than the rider. See skinRig.ts for how a rig is
// laid out here; what else is his (hat, scythe, plank, tyre) is in hankProps.ts.
//
// He is two sticks, and what is on them is stuffing. So everything that has any bulk has it from a leaf of its own (_vol), full
// at 1 and an empty sleeve at next to nothing, and comes out of him handful by handful. What is left at the end is the stake up his
// back, the cross through his shoulders and his coat, and that is a kite: arms out along the cross, the coat's two sides (coat_*)
// stretched from his wrists to the end of the stake, and the rope he is tied with (rope_*) for a tail.

const F = [0, 0, 1] as const, UP = [0, 1, 0] as const, DOWN = [0, -1, 0] as const, BACK = [0, 0, -1] as const;

const left: Joint[] = [
  { id: 'eye_l', parent: 'head', head: [.11, 2.42, .2], tail: [.115, 2.42, .29], front: UP },
  { id: 'lid_l', parent: 'head', head: [.11, 2.43, .18], tail: [.11, 2.43, .31], front: UP },
  { id: 'brow_l', parent: 'head', head: [.035, 2.51, .23], tail: [.19, 2.54, .19], front: F },
  // (the straw of it. One of the two goes with half of what was in his head, and it goes by this: drawn in to nothing, where it is)
  { id: 'brow_vol_l', parent: 'brow_l', head: [.097, 2.522, .214], tail: [.19, 2.54, .19], front: F },
  { id: 'clavicle_l', parent: 'spine_03', head: [.05, 2.0, -.02], tail: [.22, 1.99, -.02], front: F },
  { id: 'upperarm_l', parent: 'clavicle_l', head: [.22, 1.99, -.02], tail: [.62, 1.6, -.03], front: F },
  { id: 'upperarm_twist_l', parent: 'upperarm_l', head: [.42, 1.795, -.025], tail: [.62, 1.6, -.03], front: F },
  { id: 'upperarm_vol_l', parent: 'upperarm_twist_l', head: [.42, 1.795, -.025], tail: [.55, 1.67, -.028], front: F },
  { id: 'lowerarm_l', parent: 'upperarm_l', head: [.62, 1.6, -.03], tail: [1.0, 1.22, 0], front: F },
  { id: 'lowerarm_twist_l', parent: 'lowerarm_l', head: [.81, 1.41, -.015], tail: [1.0, 1.22, 0], front: F },
  { id: 'lowerarm_vol_l', parent: 'lowerarm_twist_l', head: [.81, 1.41, -.015], tail: [.93, 1.29, -.005], front: F },
  { id: 'hand_l', parent: 'lowerarm_l', head: [1.0, 1.22, 0], tail: [1.11, 1.11, .01], front: [.7, .7, 0] },
  { id: 'thumb_l', parent: 'hand_l', head: [1.02, 1.18, .05], tail: [1.05, 1.1, .13], front: [.7, .7, 0] },
  { id: 'fingers_01_l', parent: 'hand_l', head: [1.11, 1.11, .01], tail: [1.19, 1.03, .01], front: [.7, .7, 0] },
  { id: 'fingers_02_l', parent: 'fingers_01_l', head: [1.19, 1.03, .01], tail: [1.26, .96, .01], front: [.7, .7, 0] },
  { id: 'thigh_l', parent: 'pelvis', head: [.12, 1.22, 0], tail: [.17, .66, .025], front: F },
  { id: 'thigh_vol_l', parent: 'thigh_l', head: [.145, .94, .01], tail: [.155, .8, .015], front: F },
  { id: 'calf_l', parent: 'thigh_l', head: [.17, .66, .025], tail: [.19, .12, -.01], front: F },
  { id: 'calf_vol_l', parent: 'calf_l', head: [.18, .4, .01], tail: [.185, .27, 0], front: F },
  { id: 'foot_l', parent: 'calf_l', head: [.19, .12, -.01], tail: [.21, .045, .16], front: UP },
  { id: 'ball_l', parent: 'foot_l', head: [.21, .045, .16], tail: [.215, .04, .29], front: UP },
  // The side of his coat: from under the arm to the hem.
  { id: 'coat_01_l', parent: 'spine_02', head: [.17, 1.8, -.05], tail: [.34, 1.36, -.07], front: F },
  { id: 'coat_02_l', parent: 'coat_01_l', head: [.34, 1.36, -.07], tail: [.44, .9, -.07], front: F },
  { id: 'tail_01_l', parent: 'pelvis', head: [.11, 1.3, -.13], tail: [.13, .98, -.16], front: BACK },
  { id: 'tail_02_l', parent: 'tail_01_l', head: [.13, .98, -.16], tail: [.14, .68, -.18], front: BACK },
  { id: 'tail_03_l', parent: 'tail_02_l', head: [.14, .68, -.18], tail: [.15, .42, -.18], front: BACK },
];
const joints: Joint[] = [
  { id: 'root', parent: null, head: [0, 0, 0], tail: [0, .3, 0], front: F },
  { id: 'pelvis', parent: 'root', head: [0, 1.22, 0], tail: [0, 1.4, 0], front: F },
  { id: 'spine_01', parent: 'pelvis', head: [0, 1.4, 0], tail: [0, 1.62, 0], front: F },
  { id: 'spine_02', parent: 'spine_01', head: [0, 1.62, 0], tail: [0, 1.84, 0], front: F },
  { id: 'spine_03', parent: 'spine_02', head: [0, 1.84, 0], tail: [0, 2.06, 0], front: F },
  { id: 'neck_01', parent: 'spine_03', head: [0, 2.06, 0], tail: [0, 2.17, .02], front: F },
  { id: 'head', parent: 'neck_01', head: [0, 2.17, .02], tail: [0, 2.62, .02], front: F },
  { id: 'jaw', parent: 'head', head: [0, 2.27, .1], tail: [0, 2.21, .27], front: DOWN },
  { id: 'pelvis_vol', parent: 'pelvis', head: [0, 1.28, 0], tail: [0, 1.4, 0], front: F },
  { id: 'belly_vol', parent: 'spine_01', head: [0, 1.5, .02], tail: [0, 1.66, .02], front: F },
  { id: 'chest_vol', parent: 'spine_03', head: [0, 1.88, .01], tail: [0, 2.02, .01], front: F },
  { id: 'head_vol', parent: 'head', head: [0, 2.38, .03], tail: [0, 2.56, .03], front: F },
  // The two sticks. The stake runs from over his collar to under the hem of his coat; the cross goes through his shoulders.
  { id: 'stake', parent: 'spine_03', head: [0, 2.3, -.17], tail: [0, .62, -.17], front: BACK },
  { id: 'cross', parent: 'spine_03', head: [0, 2.0, -.19], tail: [1.3, 2.0, -.19], front: BACK },
  // The end of the rope he is tied round the middle with.
  ...Array.from({ length: 6 }, (_, i): Joint => ({ id: `rope_0${i + 1}`, parent: i ? `rope_0${i}` : 'pelvis', head: [-.05, 1.3 - i * .1, .17], tail: [-.05, 1.2 - i * .1, .17], front: F })),
  ...bothSides(left),
];

const both = (name: string, spot: Socket): Record<string, Socket> => ({
  [`${name}_l`]: spot,
  [`${name}_r`]: { on: `${spot.on.slice(0, -1)}r`, at: [-spot.at[0], spot.at[1], spot.at[2]], out: spot.out && [-spot.out[0], spot.out[1], spot.out[2]], front: spot.front && [-spot.front[0], spot.front[1], spot.front[2]] },
});
const sockets: Record<string, Socket> = {
  crown: { on: 'head', at: [0, 2.6, .02], out: UP, front: F },
  eyes_mid: { on: 'head', at: [0, 2.42, .27], out: F, front: UP },
  mouth: { on: 'jaw', at: [0, 2.24, .27], out: F, front: UP },
  collar: { on: 'neck_01', at: [0, 2.1, .1], out: F, front: UP },
  // What he hangs from; the reel of it on his belt; and where the pole he belongs on goes in.
  wire: { on: 'spine_03', at: [0, 1.99, -.21], out: UP, front: BACK },
  reel: { on: 'pelvis', at: [-.24, 1.3, .1], out: [-1, 0, 0], front: F },
  pole: { on: 'pelvis', at: [0, 1.16, -.17], out: DOWN, front: BACK },
  seat: { on: 'pelvis', at: [0, 1.13, -.05], out: DOWN, front: F },
  chest: { on: 'spine_03', at: [0, 1.93, .17], out: F, front: UP },
  belly: { on: 'spine_01', at: [0, 1.52, .2], out: F, front: UP },
  hem: { on: 'stake', at: [0, .62, -.17], out: DOWN, front: BACK },
  rope_end: { on: 'rope_06', at: [-.05, .7, .17], out: DOWN, front: F },
  // The middle of the fist, +Y along whatever is held, thumb end up.
  ...both('grip', { on: 'hand_l', at: [1.1, 1.13, .075], out: [0, 0, 1], front: [.7, .7, 0] }),
  ...both('cuff', { on: 'hand_l', at: [1.0, 1.22, 0], out: [.7, -.7, 0], front: F }),
  ...both('cross', { on: 'cross', at: [1.3, 2.0, -.19], out: [1, 0, 0], front: BACK }),
  ...both('perch', { on: 'lowerarm_l', at: [.84, 1.46, 0], out: [.7, .7, 0], front: F }),
  ...both('sole', { on: 'foot_l', at: [.2, 0, .06], out: DOWN, front: F }),
  ...both('trouser', { on: 'calf_l', at: [.19, .16, -.01], out: DOWN, front: F }),
};
// (there is one cross, and both ends of it are on it)
sockets.cross_r = { on: 'cross', at: [-1.3, 2.0, -.19], out: [-1, 0, 0], front: BACK };

export const HANK: RigPlan = {
  id: 'hank', budget: 30000, joints, sockets,
  note: 'Hank Haywire, a scarecrow. Burlap sack for a head with his face sewn on it, two odd buttons for eyes, a stitched mouth that opens, a long coat with nothing under it but straw. Turned about their own x, jaw opens him and lid (which comes up from below) is shut at 1.2 rad and goes on to 1.4; brow tilts about its z, + on the left and - on the right being anger. What is stuffing belongs on the _vol leaves: they are pressed flat as the straw goes out of him, and what is on the other bones stays as it is. The straw of a brow is on brow_vol, and at the third blow the left one is drawn in to nothing. lowerarm_twist takes half of the roll of the hand; upperarm_twist only carries its leaf along. The coat (coat_*, tail_*, and what hangs under his sleeves) is cut so that, swung out with his arms along the cross, it is a kite.',
};

// ------------------------------------------------------------------------------------------------------------- the grey box --
//
// Drawn to be read from twenty metres off, and against the light as often as not: a pale face with two black buttons on it and a black
// zigzag, a dark coat, a pale patch on a fat belly, pale gloves. What is cloth stays on the bones and is as big empty as full; what is
// straw is on the leaves. The left of everything is drawn, and the right is that in a mirror, but for what he has had to mend.

const SACK = 0xc9a56a, FACE = 0xe6cc98, FOLD = 0xa07c48, COAT = 0x4b4a86, LINING = 0x8480c4, MUSTARD = 0xc7a24a, SLATE = 0x6f86b8, CREAM = 0xd8cfb8, TROUSER = 0x7d8794, STRAW = 0xf0cf5a, CHAFF = 0xc9a03c,
  WOOD = 0x8a6a48, SAWN = 0xc2a071, ROPE = 0xb08d57, INK = 0x20222a, DARK = 0x231a1c, LEATHER = 0x6a4a34, WELLY = 0x363a48;
const TURN = Math.PI * 2;

/** A surface: a place for every `u` and `v` from 0 to 1. Its outside is where du x dv points. */
export type Surf = (u: number, v: number, p: THREE.Vector3) => THREE.Vector3;
interface Cut { /** So far off the surface (m). */ lift?: number; /** Its other side. */ flip?: boolean }
const _p = new THREE.Vector3(), _q = new THREE.Vector3(), _n = new THREE.Vector3();

/** Which way out is. (A surface may be told by way of another's, and come back here to ask for that: so what is worked with is its own.) */
function normalOf(at: Surf, u: number, v: number, out: THREE.Vector3): THREE.Vector3 {
  const E = 2e-3, p = new THREE.Vector3(), q = new THREE.Vector3(), r = new THREE.Vector3(), s = new THREE.Vector3();
  // (a pole has no way round it: it is taken from just beside it)
  for (const off of [0, .02, -.02]) {
    const w = clamp(v + off, 0, 1), k = clamp(u, 0, 1);
    at(Math.min(1, k + E), w, p).sub(at(Math.max(0, k - E), w, q)); at(k, Math.min(1, w + E), r).sub(at(k, Math.max(0, w - E), s));
    if (out.crossVectors(p, r).lengthSq() > 1e-16) break;
  }
  return out.normalize();
}
/** A place on a surface, and so far off it. */
const spot = (at: Surf, u: number, v: number, lift: number, out = new THREE.Vector3()): THREE.Vector3 => { normalOf(at, u, v, _n); const n = _n.clone().multiplyScalar(lift); return at(u, v, out).add(n); };

/** A surface cut into `nu` by `nv`. */
function sheet(at: Surf, nu: number, nv: number, { lift = 0, flip = false }: Cut = {}): THREE.BufferGeometry {
  const place: number[] = [], normal: number[] = [], index: number[] = [], p = new THREE.Vector3(), n = new THREE.Vector3();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    normalOf(at, i / nu, j / nv, n); at(i / nu, j / nv, p).addScaledVector(n, lift); if (flip) n.negate(); place.push(p.x, p.y, p.z); normal.push(n.x, n.y, n.z);
    if (i && j) { const a = (j - 1) * (nu + 1) + i - 1, b = a + 1, c = a + nu + 1, d = c + 1; index.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c])); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(place, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setIndex(index); return g;
}
/** Cloth: a surface seen from both sides, each in its own colour, and thick enough not to be seen through at the edge. */
function cloth(kit: Kit, at: Surf, nu: number, nv: number, front: number, back: number, sx = 1, thick = .014, edge = back): void {
  kit.add(sheet(at, nu, nv, { lift: thick / 2 }), front, { sx }).add(sheet(at, nu, nv, { lift: -thick / 2, flip: true }), back, { sx });
  // (its hems)
  const place: number[] = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), h = thick / 2;
  const hem = (u0: number, v0: number, u1: number, v1: number): void => { spot(at, u0, v0, h, a); spot(at, u1, v1, h, b); spot(at, u1, v1, -h, c); spot(at, u0, v0, -h, d); for (const p of [a, c, b, a, d, c]) place.push(p.x, p.y, p.z); };
  for (let i = 0; i < nu; i++) { hem(i / nu, 0, (i + 1) / nu, 0); hem((i + 1) / nu, 1, i / nu, 1); }
  for (let j = 0; j < nv; j++) { hem(1, j / nv, 1, (j + 1) / nv); hem(0, (j + 1) / nv, 0, j / nv); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(place, 3)); g.computeVertexNormals(); kit.add(g, edge, { sx });
}

/** A smooth line through points (at, value). */
function through(points: readonly (readonly [number, number])[]): (t: number) => number {
  return t => {
    let i = 0; while (i < points.length - 2 && t > points[i + 1][0]) i++;
    const [x1, y1] = points[i], [x2, y2] = points[i + 1], [x0, y0] = points[i - 1] ?? [2 * x1 - x2, 2 * y1 - y2], [x3, y3] = points[i + 2] ?? [2 * x2 - x1, 2 * y2 - y1];
    const w = x2 - x1, k = clamp((t - x1) / w, 0, 1), m1 = (y2 - y0) / (x2 - x0) * w, m2 = (y3 - y1) / (x3 - x1) * w, k2 = k * k, k3 = k2 * k;
    return (2 * k3 - 3 * k2 + 1) * y1 + (k3 - 2 * k2 + k) * m1 + (3 * k2 - 2 * k3) * y2 + (k3 - k2) * m2;
  };
}
/** A torn edge: `n` steps along it, in and out by up to `deep`. (Cut it into `n`, or twice as many, and its points are sharp.) */
function torn(n: number, deep: number, seed: number): (u: number) => number {
  const dice = new Dice(seed), at = Array.from({ length: n + 1 }, (_, i) => dice.range(i % 2 ? .6 : 0, i % 2 ? 1 : .3) * deep);
  return u => { const k = clamp(u, 0, 1) * n, i = Math.min(n - 1, Math.floor(k)); return lerp(at[i], at[i + 1], k - i); };
}
/** 1 at every whole number and 0 half way between. */
const zigzag = (x: number): number => Math.abs((x - Math.floor(x)) * 2 - 1);

const frames = new Map(joints.map(j => [j.id, restFrame(j.head, j.tail, j.front)]));
const lengths = new Map(joints.map(j => [j.id, Math.hypot(j.tail[0] - j.head[0], j.tail[1] - j.head[1], j.tail[2] - j.head[2])]));
/** A surface told in a bone's own space, put where that is at rest. */
const along = (id: string, at: Surf): Surf => { const m = frames.get(id)!; return (u, v, p) => at(u, v, p).applyMatrix4(m); };
interface Round { /** How far it goes to the front and the back, if that is not as far as to the sides. */ deep?: (t: number, a: number) => number; /** How much longer it is on the one side than the other. */ end?: (u: number) => number; /** How far it hangs off the middle of the bone (m). */ sag?: number }
/** Something round a bone, from `y0` to `y1` of its length down it; `wide` is how far off it there. */
const limb = (id: string, y0: number, y1: number, wide: (t: number, a: number) => number, { deep = wide, end = () => 0, sag = 0 }: Round = {}): Surf => {
  const long = lengths.get(id)!; return along(id, (u, v, p) => { const a = -u * TURN, t = lerp(y0, y1 + end(u), v); return p.set(Math.cos(a) * wide(t, a) + sag * Math.sin(Math.PI * clamp(t, 0, 1)), t * long, Math.sin(a) * deep(t, a)); });
};
/** Something round his middle: from the height `y0` to `y1`. `u` goes round him from his back, by his right, and his front is the middle of it. */
const barrel = (y0: number, y1: number, wide: (v: number) => number, front: (v: number) => number, back: (v: number) => number, lump = 0): Surf => (u, v, p) => {
  const a = (u - .5) * TURN, r = 1 + lump * (Math.sin(3 * a + 1.1 + 4 * v) + .7 * Math.sin(5 * a - 2 + 7 * v)), z = Math.cos(a); return p.set(Math.sin(a) * wide(v) * r, lerp(y0, y1, v), z * (z > 0 ? front(v) : back(v)) * r);
};
/** So much of a surface: from `u0` to `u1` and `v0` to `v1`. */
const piece = (at: Surf, u0: number, u1: number, v0: number, v1: number, askew = 0): Surf => (u, v, p) => at(lerp(u0, u1, u) + askew * (v - .5) * (u1 - u0), lerp(v0, v1, v) + askew * (.5 - u) * (v1 - v0), p);

/** A straw: three sides to it, bent once. */
function stalk(from: THREE.Vector3, mid: THREE.Vector3, tip: THREE.Vector3, r: number): THREE.BufferGeometry {
  const place: number[] = [], w = _p.subVectors(mid, from).normalize(), a = new THREE.Vector3(Math.abs(w.y) < .8 ? 0 : 1, Math.abs(w.y) < .8 ? 1 : 0, 0).cross(w).normalize(), b = new THREE.Vector3().crossVectors(w, a), ring = (c: THREE.Vector3, k: number): THREE.Vector3[] => [0, 1, 2].map(i => c.clone().addScaledVector(a, Math.cos(i * TURN / 3) * k).addScaledVector(b, Math.sin(i * TURN / 3) * k));
  const p = ring(from, r), q = ring(mid, r * .9); for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; for (const v of [p[i], p[j], q[j], p[i], q[j], q[i], q[i], q[j], tip]) place.push(v.x, v.y, v.z); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(place, 3)); g.computeVertexNormals(); return g;
}
interface Handful { long: number; /** How far they fan out, against how far they go. */ fan?: number; /** How far apart they start (m). */ from?: V3 | number; thick?: number; /** How far their ends hang down, of their length. */ droop?: number; sx?: number }
/** A handful of straw out of one place. */
function straw(kit: Kit, dice: Dice, count: number, at: V3, out: V3, { long, fan = .5, from = .03, thick = .011, droop = .15, sx = 1 }: Handful): void {
  const about = (k: number): number => dice.range(-k, k), wide = typeof from === 'number' ? [from, from, from] as const : from;
  for (let i = 0; i < count; i++) {
    const way = new THREE.Vector3(...out).normalize().add(_q.set(about(fan), about(fan), about(fan))).normalize(), a = new THREE.Vector3(at[0] + about(wide[0]), at[1] + about(wide[1]), at[2] + about(wide[2])), l = long * dice.range(.6, 1.15);
    const mid = a.clone().addScaledVector(way, l * .55).add(_q.set(about(.05), about(.05), about(.05)).multiplyScalar(l)), tip = a.clone().addScaledVector(way, l).add(_q.set(about(.12), about(.08) - droop, about(.12)).multiplyScalar(l));
    kit.add(stalk(a, mid, tip, thick * dice.range(.8, 1.25)), dice.next() < .3 ? CHAFF : STRAW, { sx }, .08);
  }
}
/** Rope through some places: two strands of it, laid round each other. */
function rope(points: readonly V3[], r: number, closed = false, sides = 5): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), closed), n = Math.max(3, Math.round(curve.getLength() / (r * 1.9))), { normals, binormals } = curve.computeFrenetFrames(n, closed), at = Array.from({ length: n + 1 }, (_, i) => curve.getPointAt(i / n));
  const place: number[] = [], normal: number[] = [], index: number[] = [];
  for (let i = 0; i <= n; i++) for (let s = 0; s <= sides; s++) {
    const a = s / sides * TURN, w = normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(binormals[i], Math.sin(a)), k = r * (1 + .2 * Math.cos(2 * a - i * 1.15)); place.push(at[i].x + w.x * k, at[i].y + w.y * k, at[i].z + w.z * k); normal.push(w.x, w.y, w.z);
    if (i && s) { const c = i * (sides + 1) + s, d = c - sides - 1; index.push(d - 1, d, c - 1, d, c, c - 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(place, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setIndex(index); return g;
}
/** Stitches across a line on a surface: bits of thread, `long` each. */
function stitches(kit: Kit, at: Surf, line: (t: number) => readonly [number, number], count: number, o: { long: number; wide?: number; lift?: number; sx?: number }): void {
  const place: number[] = [], normal: number[] = [], { long, wide = .009, lift = .012, sx = 1 } = o, p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(), t = new THREE.Vector3(), s = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const k = (i + .5) / count, [u, v] = line(k), [u0, v0] = line(k - .01), [u1, v1] = line(k + .01); normalOf(at, u, v, n); at(u, v, p).addScaledVector(n, lift); at(u1, v1, a); at(u0, v0, b); t.subVectors(a, b).normalize(); s.crossVectors(n, t).normalize();
    t.multiplyScalar(wide / 2); s.multiplyScalar(long / 2); const c = [p.clone().sub(t).sub(s), p.clone().add(t).sub(s), p.clone().add(t).add(s), p.clone().sub(t).add(s)], up = a.subVectors(c[1], c[0]).cross(b.subVectors(c[2], c[0])).dot(n) > 0;
    for (const j of up ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { place.push(c[j].x, c[j].y, c[j].z); normal.push(n.x, n.y, n.z); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(place, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); kit.add(g, INK, { sx });
}
/** A patch sewn on a surface, over so much of it. */
function patch(kit: Kit, at: Surf, [u0, u1, v0, v1]: readonly [number, number, number, number], colour: number, o: { lift?: number; sx?: number; askew?: number; /** Stitches to a side. */ n?: number; /** On the other side of the cloth. */ back?: boolean; size?: number } = {}): void {
  const { lift = .012, sx = 1, askew = .12, n = 4, back = false, size = 1 } = o, on = piece(at, u0, u1, v0, v1, askew), off = back ? -lift : lift;
  kit.add(sheet(on, 3, 3, { lift: off, flip: back }), colour, { sx }, .05);
  for (const [i, line] of ([t => [.05, t], t => [.95, t], t => [t, .05], t => [t, .95]] as ((t: number) => readonly [number, number])[]).entries()) stitches(kit, on, t => line(clamp(t, 0, 1)), n + (i % 2 && n > 3 ? 1 : 0), { long: .038 * size, wide: .011 * size, lift: off + (back ? -.004 : .004), sx });
}

// His head is a sack, stood on its mouth and tied there.
const TIE = 2.13, TOP = 2.73;
const WIDE = through([[0, .1], [.06, .19], [.18, .31], [.38, .37], [.6, .355], [.8, .285], [.94, .16], [1, .001]]), DEEP = through([[0, .09], [.06, .15], [.18, .235], [.38, .27], [.6, .262], [.8, .215], [.94, .125], [1, .001]]);
const sack: Surf = (u, v, p) => {
  const a = (u - .5) * TURN, pleat = v < .24 ? .1 * (1 - v / .24) * Math.cos(13 * a) : 0, r = 1 + pleat + .03 * Math.sin(3 * a + 1.1 + 5 * v) * Math.sin(3.1 * v) + .02 * Math.sin(5 * a - 2.1 + 8 * v) * Math.sin(3.1 * v);
  return p.set(Math.sin(a) * WIDE(v) * r, lerp(TIE, TOP, v), .012 + Math.cos(a) * DEEP(v) * r);
};
/** On it: so far round from the front (rad, + to his left), so far up. */
const round = (a: number): number => a / TURN + .5;
/** His mouth: how high it runs (of the sack), so far round; up at the corners, and in points all along. */
const GRIN = 1.02, POINTS = 7, mouth = (a: number): number => .228 + .1 * (a / GRIN) ** 2 + .062 * (zigzag(a / GRIN / 2 * POINTS) - .5), LIPS = .058;

function drawHank(on: (id: string) => Kit): void {
  const dice = new Dice(0x4a7), dark = (k: number) => (p: THREE.Vector3, c: THREE.Color): void => { c.multiplyScalar(p.y < TIE + .07 ? k : 1); };
  // ---- the head: the bulk of it is the straw's, and so is what stands out of the top; his face is sewn on, and stays.
  const skull = on('head_vol'), face = on('head'), jaw = on('jaw'), A = .98;
  skull.add(sheet((u, v, p) => { sack(u, v, p); const dent = smooth((.44 - v) / .1) * smooth((1.05 - Math.abs(u - .5) * TURN) / .2); p.z -= dent * .11; p.x *= 1 - .12 * dent; return p; }, 32, 16), SACK, {}, 0, dark(.8));
  patch(skull, sack, [round(1.75), round(2.35), .42, .7], MUSTARD, { lift: .01, n: 4 }); stitches(skull, sack, t => [round(-1.6 - .3 * t), .3 + .5 * t], 8, { long: .05, lift: .008 });
  straw(skull, dice, 9, [.27, 2.53, .0], [1, -.1, .15], { long: .24, fan: .5, from: [.02, .05, .1], thick: .015, droop: .3 }); straw(skull, dice, 9, [-.27, 2.52, .0], [-1, .05, .15], { long: .26, fan: .5, from: [.02, .05, .1], thick: .015, droop: .3 });
  straw(skull, dice, 10, [0, 2.5, -.2], [0, .1, -1], { long: .22, fan: .7, from: [.16, .07, .02], thick: .014, droop: .4 }); straw(skull, dice, 11, [.02, 2.62, .0], [.12, 1, .05], { long: .24, fan: .42, from: [.09, .01, .07], thick: .014, droop: -.05 });
  const upper: Surf = (u, v, p) => { const a = lerp(-A, A, u); return sack(round(a), lerp(mouth(a) + LIPS / 2, .87 - .05 * Math.abs(a), v), p); };
  cloth(face, (u, v, p) => spot(upper, u, v, .012, p), 28, 8, FACE, FOLD, 1, .012, DARK);
  for (const s of [-1, 1]) stitches(face, upper, t => [.5 + s * .475, lerp(.08, .95, clamp(t, 0, 1))], 7, { long: .05, lift: .026, wide: .012 });
  // His mouth goes back into the dark; what teeth he has are maize.
  face.add(sheet((u, v, p) => { sack(round(lerp(-1.1, 1.1, u)), lerp(.04, .5, v), p); p.x *= .86; p.z = p.z * .74 - .005; return p; }, 14, 6), DARK);
  for (const [a, w] of [[-.26, .034], [.2, .042]]) { sack(round(a), mouth(a) + .02, _q); face.block(w, .05, .026, .008, STRAW, { x: _q.x * .93, y: _q.y - .014, z: _q.z * .93, ry: a }); }
  const lower: Surf = (u, v, p) => { const a = lerp(-A * .95, A * .95, u), k = lerp(.02, mouth(a) - LIPS / 2, v); sack(round(a), k, p); const chin = Math.exp(-(((k - .13) / .1) ** 2)) * Math.max(0, Math.cos(a)) ** 1.5; p.z += .062 * chin; p.y -= .012 * chin; return p; };
  cloth(jaw, (u, v, p) => spot(lower, u, v, .012, p), 28, 6, FACE, DARK, 1, .012);
  jaw.ball(1, 0xa8743e, { y: 2.215, z: .165, sx: .095, sy: .026, sz: .1, rx: .2 }, [9, 6]);
  // (the corners of it are sacking as well, and are folded away behind his cheeks until he opens it)
  for (const k of [-1, 1]) cloth(jaw, (u, v, p) => { const a = k * lerp(.66, 1.2, u); sack(round(a), lerp(.1, .16 + .36 * u ** .7, v), p); p.x *= .94; p.z = p.z * .92 - .004; return p; }, 4, 3, k > 0 ? FOLD : DARK, k > 0 ? DARK : FOLD, 1, .008);
  for (let i = 0; i < POINTS; i++) { const a = GRIN * 2 * (i + .5 - POINTS / 2) / POINTS, u = .5 + a / A / 2; stitches(face, upper, t => [u + (t - .5) * .02, .06], 1, { long: .05, wide: .012, lift: .026 }); stitches(jaw, lower, t => [.5 + a / A / 1.9 + (t - .5) * .02, .9], 1, { long: .042, wide: .012, lift: .026 }); }
  face.ball(1, 0xb98a4e, { x: -.012, y: 2.345, z: .285, sx: .04, sy: .046, sz: .055 }, [9, 7]);
  for (const [s, k, r, ink, rim] of [['l', 1, .094, INK, 0x474b5c], ['r', -1, .07, 0x2a2f48, 0x6f86b8]] as const) {
    // A button, and the thread it is on by. It looks where its bone does.
    const eye = on(`eye_${s}`), m: V3 = [k * .11, 2.42, .2]; eye.tube(r * 1.2, r * 1.2, .012, 18, CREAM, { x: m[0], y: m[1], z: m[2] + .056, rx: Math.PI / 2 }).tube(r, r * .94, .03, 18, ink, { x: m[0], y: m[1], z: m[2] + .078, rx: Math.PI / 2 }).ring(r * .9, r * .13, rim, { x: m[0], y: m[1], z: m[2] + .092 }, [6, 20]);
    for (const t of [.6, -.9]) eye.block(r * 1.05, r * .2, .012, .003, CREAM, { x: m[0], y: m[1], z: m[2] + .1 + (t > 0 ? .004 : 0), rz: t * k });
    // The lid comes up from under it, as a hen's does; open, it is the bag under his eye.
    const lid = on(`lid_${s}`), R = r * .5 + .108, shell: Surf = (u, v, p) => { const f = lerp(-2, -.65, v), h = lerp(-1, 1, u), c = R * Math.sqrt(1 - .6 * h * h); return p.set(k * .11 + h * r * 1.28, 2.43 + c * Math.sin(f), .18 + c * Math.cos(f)); };
    cloth(lid, shell, 8, 6, SACK, SACK, 1, .012); lid.add(rope(Array.from({ length: 7 }, (_, i): V3 => { const p = spot(shell, i / 6, 1, 0); return [p.x, p.y, p.z]; }), .012, false, 4), 0x4a3626);
    // (and a line across it that is inside his head until it is all but shut: that he sleeps is to be seen from as far as that he is awake)
    lid.add(rope(Array.from({ length: 7 }, (_, i): V3 => { const h = i / 3 - 1, p = spot(shell, .5 + h * .4, .5 + .17 * h * h, .004); return [p.x, p.y, p.z]; }), .01, false, 4), INK);
    for (const u of [.2, .5, .8]) { const p = spot(shell, u, 1, .008); straw(lid, dice, 1, [p.x, p.y, p.z], [(u - .5) * 1.4, -.5, 1], { long: .055, fan: .1, from: 0, thick: .006, droop: .2 }); }
    // The brow: a wisp of straw with a thread round it, thick at the inner end.
    const brow = on(`brow_vol_${s}`), b = frames.get('brow_l')!, way: V3 = [b.elements[4], b.elements[5], b.elements[6] * .4], base: V3 = [.012, 2.512, .292];
    brow.ball(1, 0x4d3318, { x: k * (base[0] + way[0] * .115), y: base[1] + way[1] * .115 - .012, z: base[2] - .014, sx: .14, sy: .04, sz: .03, rz: k * .19 }, [8, 6]);
    straw(brow, dice, 9, [base[0], base[1] + .006, base[2] + .006], way, { long: .31, fan: .15, from: [.006, .018, .012], thick: .021, droop: .04, sx: k }); brow.tube(.038, .038, .024, 8, INK, { x: k * (base[0] + way[0] * .055), y: base[1] + way[1] * .055 - .002, z: base[2] - .004, rz: k * (.19 - Math.PI / 2) });
  }
  // ---- the neck: the sack's mouth under its string, and the straw that will not stay in it.
  const neck = on('neck_01'), frill = torn(12, .05, 7);
  neck.add(rope(Array.from({ length: 10 }, (_, i): V3 => [Math.sin(i * TURN / 10) * .115, TIE + .004, .012 + Math.cos(i * TURN / 10) * .105]), .02, true), ROPE).add(rope([[.05, TIE, .115], [.075, 2.08, .16], [.085, 2.0, .185]], .014), ROPE).add(rope([[.03, TIE, .12], [.02, 2.07, .17], [.03, 1.985, .195]], .014), ROPE).ball(.03, ROPE, { x: .045, y: TIE, z: .125 }, [7, 5]);
  cloth(neck, (u, v, p) => { const a = (u - .5) * TURN, r = lerp(.11, .2 + .02 * Math.cos(6 * a), v); return p.set(-Math.sin(a) * r, TIE - .01 - v * .085 + frill(u) * v, .012 + Math.cos(a) * r * .95); }, 24, 2, FOLD, SACK, 1, .01);
  for (let i = 0; i < 36; i++) { const a = i * TURN / 36; straw(neck, dice, 1, [Math.sin(a) * .13, 2.07, .01 + Math.cos(a) * .12], [Math.sin(a), lerp(-.1 - .4 * dice.next(), .35, Math.sin(a) ** 4), Math.cos(a) * .9], { long: lerp(.27, .19, Math.sin(a) ** 4), fan: .16, from: .012, thick: .016, droop: .25 }); }

  // ---- the two sticks, and the rope they are crossed with.
  const stake = on('stake'), cross = on('cross'), rough = (r: number, seed: number) => (t: number, a: number): number => r * (1 + .07 * Math.sin(3 * a + seed + t * 9) + .06 * Math.sin(t * 23 + seed));
  stake.add(sheet(limb('stake', -.02, 1, (t, a) => rough(.041, 1)(t, a) * clamp((1.001 - t) / .1, .02, 1)), 7, 14), WOOD, {}, 0, (p, c) => { if (p.y < .79) c.set(SAWN); });
  const pole: Surf = (u, v, p) => { const a = -u * TURN, x = lerp(-1.3, 1.3, v), r = rough(.038, 4)(v, a); return p.set(x, 2 + .012 * Math.sin(x * 3) + Math.sin(a) * r, -.19 + Math.cos(a) * r); };
  cross.add(sheet(pole, 7, 16), WOOD); for (const k of [-1, 1]) cross.tube(.034, .034, .012, 7, SAWN, { x: k * 1.298, y: 2 + .012 * Math.sin(k * 3.9), z: -.19, rz: Math.PI / 2 });
  for (const t of [-1, 1]) for (const o of [-.022, .022]) stake.add(rope(Array.from({ length: 8 }, (_, i): V3 => { const a = i * TURN / 8, l = Math.cos(a) * .082; return [l * .72 + o * .7, 2 + t * l * .72 - t * o * .7, -.18 + Math.sin(a) * .066]; }), .013, true, 5), ROPE);
  // (what he was tied up by the wrists with)
  for (const k of [-1, 1]) { for (const o of [0, .03]) cross.add(rope(Array.from({ length: 6 }, (_, i): V3 => [k * (1.13 + o), 2 + .01 * k + Math.cos(i * TURN / 6) * .05, -.19 + Math.sin(i * TURN / 6) * .05]), .013, true, 5), ROPE); cross.add(rope([[k * 1.14, 1.95, -.17], [k * 1.12, 1.87, -.16], [k * 1.15, 1.77, -.165]], .012, false, 5), ROPE); }

  // ---- the body: straw in a sack, and the coat over it.
  const chest = on('chest_vol'), belly = on('belly_vol'), hips = on('pelvis_vol'), BODY = 0xb8925a;
  const ribs = barrel(1.62, 2.1, through([[0, .27], [.3, .315], [.62, .315], [.86, .235], [1, .08]]), through([[0, .19], [.35, .215], [.65, .2], [.88, .13], [1, .05]]), through([[0, .085], [.5, .095], [.88, .085], [1, .05]]), .018);
  const paunch = barrel(1.25, 1.78, through([[0, .14], [.12, .28], [.4, .375], [.65, .35], [.9, .24], [1, .1]]), through([[0, .1], [.14, .2], [.42, .3], [.66, .27], [.9, .17], [1, .07]]), through([[0, .07], [.15, .09], [.5, .1], [.9, .085], [1, .05]]), .02);
  const seat = barrel(1.04, 1.38, through([[0, .06], [.2, .24], [.55, .3], [.9, .285], [1, .24]]), through([[0, .05], [.25, .14], [.6, .175], [1, .165]]), through([[0, .05], [.25, .09], [.6, .105], [1, .11]]), .012);
  chest.add(sheet(ribs, 22, 9), BODY); belly.add(sheet(paunch, 22, 10), BODY); hips.add(sheet(seat, 20, 6), TROUSER);
  patch(belly, paunch, [round(-.36), round(.3), .32, .68], CREAM, { lift: .012, n: 5, size: 1.25 }); stitches(chest, ribs, t => [round(.05 * Math.sin(t * 9)), .12 + .7 * t], 7, { long: .07, wide: .013, lift: .008 });
  // His coat is open on it: a front to either side, turned back at the top.
  for (const k of [-1, 1]) {
    const shut = (v: number): number => k * (v < 0 ? .75 : lerp(.62, .46, v)), top: Surf = (u, v, p) => ribs(round(lerp(shut(v), k * 2.6, u)), lerp(.03, .93, v), p), low: Surf = (u, v, p) => paunch(round(lerp(k * lerp(1.0, .82, v), k * 2.6, u)), lerp(.06, .92, v), p);
    const over = (at: Surf): Surf => (u, v, p) => spot(at, k > 0 ? u : 1 - u, v, .021, p); cloth(chest, over(top), 6, 6, COAT, LINING); cloth(belly, over(low), 6, 6, COAT, LINING);
    const lapel: Surf = (u, v, p) => { const v0 = lerp(.12, .92, v), wide = v < .62 ? lerp(0, .62, v / .62) : v < .7 ? lerp(.62, .4, (v - .62) / .08) : lerp(.4, .52, (v - .7) / .3), a0 = shut(v0) - k * .05; return ribs(round(lerp(a0, a0 + k * wide, k > 0 ? u : 1 - u)), v0, p); };
    chest.add(sheet(lapel, 3, 10, { lift: .042 }), SLATE);
    const button = spot(paunch, round(k * 1.02), .62, .042), out = normalOf(paunch, round(k * 1.02), .62, new THREE.Vector3()); belly.tube(.034, .034, .014, 10, k > 0 ? CREAM : MUSTARD, { x: button.x, y: button.y, z: button.z, rx: Math.PI / 2 - out.y, rz: -Math.atan2(out.x, out.z) });
  }
  patch(chest, ribs, [round(.95), round(1.5), .28, .6], CREAM, { lift: .036, n: 3 });
  // The straw that comes out at his neck and between his buttons.
  straw(belly, dice, 7, [.1, 1.71, .2], [.3, .4, 1], { long: .13, fan: .7, from: [.05, .03, .02], thick: .01 }); straw(hips, dice, 8, [.0, 1.37, .17], [0, -.2, 1], { long: .13, fan: .9, from: [.17, .015, .01], thick: .01, droop: .5 });
  // The belt is the end of a rope; the rest of it hangs, with rags tied into it to keep the birds off.
  const belt = on('pelvis'), waist = (y: number, r: number, tip = 0): V3[] => Array.from({ length: 16 }, (_, i): V3 => { const a = i * TURN / 16, z = Math.cos(a); return [Math.sin(a) * .3 * r, y + tip * Math.sin(a), z * (z > 0 ? .2 : .16) * r]; });
  cloth(belt, (u, v, p) => { const a = (u - .5) * TURN, z = Math.cos(a), r = lerp(1.0, .955, v); return p.set(Math.sin(a) * .3 * r, lerp(1.17, 1.375, v), z * (z > 0 ? .192 : .155) * r); }, 20, 2, TROUSER, DARK, 1, .008);
  belt.add(rope(waist(1.345, 1, .008), .024, true), ROPE).add(rope(waist(1.3, .99, -.008), .024, true), ROPE).ball(.045, ROPE, { x: -.05, y: 1.32, z: .205 }, [8, 6]);
  for (let i = 0; i < 6; i++) {
    const id = `rope_0${i + 1}`, y = 1.3 - i * .1, end = on(id), s = i % 2 ? 1 : -1; end.add(rope([[-.05, y + .012, .17], [-.05 + s * .006, y - .05, .172], [-.05, y - .108, .17]], .021), ROPE);
    if (i % 2 && i > 1) { const rag = i > 3 ? MUSTARD : CREAM; for (const k of [-1, 1]) cloth(end, (u, v, p) => p.set(-.05 + k * lerp(.0, .14, v), y - .055 + (u - .5) * lerp(.02, .1, v) * -k + .03 * v * k * s, .178 + .02 * Math.sin(v * 3)), 1, 2, rag, rag, 1, .012); end.ball(.03, rag, { x: -.05, y: y - .055, z: .178 }, [7, 5]); }
  }
  straw(on('rope_06'), dice, 5, [-.05, .705, .17], [0, -1, 0], { long: .11, fan: .35, from: .01, thick: .008 });
  // The back of it, in three, so that it bends with him.
  for (const [id, y0, y1, w0, w1] of [['spine_01', 1.3, 1.66, .24, .25], ['spine_02', 1.58, 1.88, .25, .26], ['spine_03', 1.8, 2.05, .26, .2]] as const) cloth(on(id), (u, v, p) => p.set(lerp(-1, 1, u) * lerp(w0, w1, v), lerp(y0, y1, v), -.116 + .02 * (lerp(-1, 1, u)) ** 2), 6, 3, LINING, COAT);
  // Its collar, turned up, with a point at each side of his jaw.
  cloth(on('spine_03'), (u, v, p) => { const a = lerp(.82, TURN - .82, u), s = Math.abs(u - .5) * 2, tall = lerp(.13, .25, smooth((s - .35) / .6)); return p.set(Math.sin(a) * lerp(.2, .29 + .05 * s, v), 2.0 + v * tall, .0 + Math.cos(a) * lerp(.15, .2, v)); }, 18, 3, COAT, SLATE);

  for (const [s, k] of [['l', 1], ['r', -1]] as const) {
    const sx = k, far = dice.range(0, 9), put = (id: string): Kit => on(`${id}_${s}`), odd = k > 0;
    // ---- an arm: a sleeve full of straw, and a glove of it. Under the sleeve hangs what will be a sail.
    put('clavicle').ball(1, COAT, { x: k * .23, y: 1.99, z: -.035, sx: .165, sy: .115, sz: .1, rz: -k * .5 }, [11, 7]);
    const fat = through([[-.2, .02], [-.12, .12], [.12, .156], [.45, .156], [.8, .134], [1, .118], [1.1, .07], [1.14, .01]]), thin = through([[-.14, .01], [-.1, .07], [.02, .118], [.32, .146], [.62, .136], [.9, .108], [1, .1]]);
    const folds = (t: number, a: number): number => 1 + .05 * Math.sin(2 * a + far + 7 * t) + .035 * Math.sin(t * 34 + 2 * a);
    // (straw goes to the bottom of a sleeve: it hangs under his arm, and a crow has its feet nearly on the bone)
    put('upperarm_vol').add(sheet(limb('upperarm_l', -.2, 1.14, (t, a) => fat(t) * folds(t, a), { sag: .03 }), 12, 12), COAT, { sx }); put('lowerarm_vol').add(sheet(limb('lowerarm_l', -.14, .97, (t, a) => thin(t) * folds(t, a), { sag: .05 }), 12, 10), COAT, { sx });
    patch(put('lowerarm_vol'), limb('lowerarm_l', -.12, .3, t => thin(t) * 1.02, { sag: .05 }), odd ? [.6, .92, .2, .95] : [.02, .3, .15, .8], odd ? MUSTARD : CREAM, { sx, n: 3, lift: .01 });
    const cuff = torn(16, .16, 11 + k), turn = limb('lowerarm_l', .66, .86, t => lerp(.128, .165, clamp((t - .66) / .22, 0, 1)), { end: cuff, sag: .05 }); cloth(put('lowerarm_vol'), turn, 16, 3, odd ? SLATE : MUSTARD, DARK, sx, .012);
    const wrist = _q.set(0, .88 * lengths.get('lowerarm_l')!, 0).applyMatrix4(frames.get('lowerarm_l')!), down = frames.get('lowerarm_l')!.elements;
    straw(put('lowerarm_vol'), dice, 13, [wrist.x, wrist.y, wrist.z], [down[4], down[5], down[6]], { long: .19, fan: .6, from: .055, thick: .012, droop: .1, sx });
    for (const [id, y0, y1, d0, d1, seed] of [['upperarm', .06, 1.04, .17, .24, 21], ['lowerarm', -.06, .82, .25, .12, 22]] as const) { const rag = torn(8, .07, seed + k * 40), long = lengths.get(`${id}_l`)!; cloth(put(id), along(`${id}_l`, (u, v, p) => p.set(lerp(.04, lerp(d0, d1, u) + .06 - rag(u), v), lerp(y0, y1, u) * long, -.012 - .015 * v)), 8, 2, COAT, LINING, sx); }
    // the glove: a palm, three fingers to a mitten's worth of bones, and a thumb, as fat as they will stuff
    const glove = (id: string, x: number, y: number, z: number, rx: number, ry: number, rz: number, colour = CREAM, lean = 0): void => { const g = new THREE.SphereGeometry(1, 9, 7); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, lean)), new THREE.Vector3(rx, ry, rz))).applyMatrix4(frames.get(`${id}_l`)!); put(id).add(g, colour, { sx }); };
    glove('hand', 0, .08, 0, .112, .112, .084); glove('hand', 0, -.012, 0, .085, .05, .078, odd ? MUSTARD : SLATE); glove('thumb', -.004, .05, 0, .05, .09, .05);
    for (const f of [-1, 0, 1]) { glove('fingers_01', f * .066, .044 - .01 * Math.abs(f), 0, .046, .09, .052, CREAM, -f * .1); glove('fingers_02', f * .07, .036 - .014 * Math.abs(f), 0, .043, .072, .048, CREAM, -f * .05); }

    // ---- a leg.
    const thigh = through([[-.12, .03], [-.05, .12], [.14, .166], [.5, .165], [.85, .142], [1, .128], [1.08, .08], [1.12, .01]]), shin = through([[-.12, .01], [-.08, .08], [.02, .128], [.32, .154], [.62, .144], [.94, .158]]), hem = torn(14, .09, 31 + k);
    put('thigh_vol').add(sheet(limb('thigh_l', -.12, 1.12, (t, a) => thigh(t) * folds(t, a), { deep: (t, a) => thigh(t) * folds(t, a) * (Math.sin(a) > 0 ? .95 : .76) }), 12, 11), TROUSER, { sx }); put('calf_vol').add(sheet(limb('calf_l', -.12, .8, (t, a) => shin(t) * folds(t, a), { end: hem }), 14, 10), TROUSER, { sx }).add(sheet(limb('calf_l', .55, .8, (t, a) => (shin(t) - .008) * folds(t, a), { end: hem }), 14, 2, { flip: true }), DARK, { sx });
    patch(put('thigh_vol'), limb('thigh_l', .62, 1.02, t => thigh(t) * 1.02), [.58, .92, .05, .95], odd ? MUSTARD : SLATE, { sx, n: 4, lift: .014, size: 1.1 });
    straw(put('calf_vol'), dice, 14, [.19, .2, -.005], [0, -1, .15], { long: .17, fan: .75, from: [.06, .02, .06], thick: .012, droop: .1, sx });
    // Odd boots: one for the field, with a flapping toe, and one for the wet.
    const boot = put('foot'), toe = put('ball'), shaft = put('calf'), skin = odd ? LEATHER : WELLY, sole = odd ? 0x3a2c22 : 0x23262f;
    boot.ball(1, skin, { x: k * .195, y: .1, z: .0, sx: .092, sy: .095, sz: .125 }, [12, 8]).ball(1, skin, { x: k * .203, y: .088, z: .1, sx: .1, sy: .072, sz: .13 }, [12, 7]).block(.19, .034, .3, .012, sole, { x: k * .2, y: .017, z: .015 }).block(.17, .05, .1, .012, sole, { x: k * .195, y: .025, z: -.08 });
    toe.ball(1, skin, { x: k * .213, y: .092, z: .245, sx: .112, sy: .088, sz: .125, rx: odd ? -.22 : 0 }, [12, 8]).block(.2, .034, .22, .014, sole, { x: k * .213, y: odd ? .012 : .017, z: .25, rx: odd ? .16 : 0 });
    if (odd) { straw(toe, dice, 6, [.213, .045, .33], [0, -.1, 1], { long: .1, fan: .6, from: [.06, .01, .01], thick: .01 }); for (const [y, z, w] of [[.155, .06, .1], [.14, .11, .11]]) boot.add(rope([[.2 - w, y - .03, z], [.2, y + .012, z + .012], [.2 + w, y - .03, z]], .011, false, 5), ROPE); }
    shaft.tube(odd ? .1 : .105, odd ? .085 : .088, odd ? .12 : .24, 12, skin, { x: k * .19, y: odd ? .18 : .23, z: -.008 }); if (!odd) shaft.tube(.114, .11, .05, 12, CREAM, { x: k * .189, y: .345, z: -.004 }).tube(.1, .1, .02, 12, DARK, { x: k * .189, y: .366, z: -.004 }); else shaft.add(rope(Array.from({ length: 8 }, (_, i): V3 => [k * .19 + Math.sin(i * TURN / 8) * .098, .235, -.008 + Math.cos(i * TURN / 8) * .098]), .014, true, 5), ROPE);

    // ---- the skirts of his coat. They are cut as the half of a kite, and hung.
    const side = (id: string, y0: number, y1: (u: number) => number, wide: (v: number) => readonly [number, number], bow: (x: number) => number): Surf => along(`${id}_l`, (u, v, p) => { const [from, to] = wide(v), x = lerp(from, to, u); return p.set(x, lerp(y0, y1(u), v), bow(x)); });
    const h1 = torn(8, .07, 51 + k), one = side('coat_01', -.13, u => lerp(.5, .66, u) - h1(u), t => [lerp(-.1, -.15, t), lerp(.17, .43, t)], x => lerp(.03, -.088, smooth((x + .12) / .42))); cloth(put('coat_01'), one, 8, 5, LINING, COAT, sx);
    const h2 = torn(8, .08, 61 + k), two = side('coat_02', -.05, u => lerp(.58, .38, u) - h2(u), t => [lerp(-.15, -.13, t), lerp(.29, .1, t)], x => lerp(.022, -.06, smooth((x + .12) / .36))); cloth(put('coat_02'), two, 8, 5, LINING, COAT, sx);
    for (const [id, y1, a0, b0, a1, b1] of [['tail_01', .37, -.13, .36, -.16, .26], ['tail_02', .33, -.2, .12, -.2, .03], ['tail_03', .26, -.2, .035, -.06, .0]] as const) { const h3 = torn(6, id === 'tail_03' ? .1 : .02, 71 + k + id.charCodeAt(6)); cloth(put(id), side(id, -.03, u => y1 - h3(u), t => [lerp(a0, a1, t), lerp(b0, b1, t)], x => .012 * Math.sin(x * 16 + far)), 6, 3, COAT, LINING, sx); }
    // (patched on both sides: what is behind him as he stands is what there is of him to be seen when the wind is under it)
    patch(put('coat_01'), one, odd ? [.36, .82, .42, .84] : [.2, .62, .5, .86], odd ? MUSTARD : CREAM, { sx, back: true, n: 4, lift: .02, size: 1.2 }); patch(put('coat_01'), one, odd ? [.12, .74, .28, .9] : [.2, .86, .34, .92], odd ? CREAM : MUSTARD, { sx, n: 5, lift: .02, size: 1.3, askew: .06 });
    patch(put('coat_02'), two, odd ? [.12, .8, .06, .66] : [.08, .74, .12, .74], odd ? MUSTARD : CREAM, { sx, n: 5, lift: .02, size: 1.3, askew: .06 }); patch(put('coat_02'), two, odd ? [.1, .55, .3, .7] : [.2, .7, .1, .5], odd ? SLATE : MUSTARD, { sx, back: true, n: 4, lift: .02, size: 1.2 });
  }
}

/** What he is stuffed in: a part of him, and the leaves that are the straw in it. */
export type Stuffing = 'leg_l' | 'leg_r' | 'arm_l' | 'arm_r' | 'belly' | 'chest' | 'head';
/** A leaf with nothing in it: cloth, so wide and so long and so thick (of what it was); how far it has sunk (m, in its own space); and how far it has tipped over its x and is twisted about its length (deg). */
type Flat = readonly [leaf: string, wide: number, long: number, thick: number, x: number, y: number, z: number, tip?: number, twist?: number];
const leg = (s: string, k: number): Flat[] => [[`thigh_vol_${s}`, .74, 1, .09, 0, 0, 0, 0, k * 26], [`calf_vol_${s}`, .8, 1, .09, 0, 0, 0, 0, k * -40]];
// (a sleeve hangs from the arm that is not in it: its x is down on the one side and up on the other)
const arm = (s: string, k: number): Flat[] => [[`upperarm_vol_${s}`, .84, 1, .09, k * .035, 0, 0], [`lowerarm_vol_${s}`, .9, 1, .09, k * .03, 0, 0, 0, k * 18]];
const EMPTY: Readonly<Record<Stuffing, readonly Flat[]>> = {
  leg_l: leg('l', 1), leg_r: leg('r', -1), arm_l: arm('l', 1), arm_r: arm('r', -1),
  belly: [['belly_vol', .5, 1.04, .1, 0, 0, -.09], ['pelvis_vol', .8, 1, .16, 0, 0, -.06]], chest: [['chest_vol', .72, 1, .1, 0, 0, -.085]], head: [['head_vol', .92, .84, .2, .015, -.055, .098, -7]],
};
/** How far each bone of his coat goes round (deg, outward) for the two halves of it to be a sail: from under his arms out to his wrists, and in again to the foot of the stake. */
const SAIL: readonly (readonly [string, number])[] = [['coat_01', 47], ['coat_02', 46], ['tail_01', 24], ['tail_02', -48], ['tail_03', -4]];
const _t = new THREE.Quaternion(), _e = new THREE.Euler(), FRONT = new THREE.Vector3(0, 0, 1), DEG = Math.PI / 180;

/** How much of him is seen in the dark; and in the storm, where all there is behind him is dark as well, how much more, and how bright the edge is that he has from what light there is low down behind him. */
const LIT = .05, GLOOM = .26, EDGE = .6;

/** He, and all that he has on him or in his hands: with a storm behind them they are made out all the same. (In a finished model as in the grey box: it is in the paint.) */
export class LitRig<J extends string = string, S extends string = string> extends SkinRig<J, S> {
  /** How much of a storm there is behind it (0..1). */
  gloom = 0; private readonly edge = { value: 0 };
  override fit<M extends THREE.Material>(m: M): M {
    super.fit(m); if ((m as unknown as THREE.MeshBasicMaterial).isMeshBasicMaterial) return m; const before = m.onBeforeCompile, key = m.customProgramCacheKey(), { edge } = this;
    m.onBeforeCompile = (shader, renderer) => {
      before.call(m, shader, renderer); shader.uniforms.uEdge = edge;
      shader.fragmentShader = shader.fragmentShader.replace('uniform vec4 uFlash;', 'uniform vec4 uFlash; uniform float uEdge;').replace('outgoingLight = mix(outgoingLight, uFlash', 'outgoingLight += vec3(1., .84, .6) * uEdge * (.7 + .3 * normal.y) * pow(1. - max(0., dot(normalize(vViewPosition), normal)), 2.6);\noutgoingLight = mix(outgoingLight, uFlash');
    };
    m.customProgramCacheKey = () => `${key} edge`; return m;
  }
  override present(alpha: number): void { super.present(alpha); this.fill.x = LIT + GLOOM * this.gloom; this.edge.value = EDGE * this.gloom; }
}

/** Hank in his grey box. What a turn of his face does is in the note of his plan. */
export class HankRig extends LitRig {
  /** (He has his face to the rider, and is as often as not against the light: there is a little on him from the lens.) */
  constructor() { super(HANK); this.over = true; this.fill.set(LIT, .16); this.grey(drawHank); }

  /** How much straw there is in a part of him: 1 is all of it, at 0 there is only the cloth it was in. It says how the leaves of that part lie, whatever was done to them before, and moves nothing else. (`toRest` fills him up again.) */
  stuff(part: Stuffing, full: number): void {
    const k = clamp(full, 0, 1), wide = 1 - k * k, thick = smooth(k) * .35 + k * .65;
    for (const [leaf, x, y, z, dx, dy, dz, tip = 0, twist = 0] of EMPTY[part]) {
      const i = this.at(leaf), bone = this.bones[i]; bone.scale.set(lerp(1, x, wide), lerp(1, y, wide), lerp(z, 1, thick)); bone.position.copy(this.rest[i].p).add(_p.set(dx, dy, dz).multiplyScalar(1 - thick).applyQuaternion(this.rest[i].q));
      bone.quaternion.copy(this.rest[i].q).multiply(_t.setFromEuler(_e.set(tip * DEG * (1 - thick), twist * DEG * (1 - thick), 0)));
    }
  }
  /** His coat, from hanging on him (0) to stretched for a sail (1), and past it. Only `coat_*` and `tail_*` are turned, and from rest: what else they do is put on top. The sail is whole when his arms are out along the cross. */
  spread(k: number): void {
    for (const [name, turn] of SAIL) for (const s of [1, -1] as const) { const i = this.at(`${name}_${s > 0 ? 'l' : 'r'}`); this.bones[i].quaternion.copy(this.rest[i].q).multiply(_t.setFromAxisAngle(FRONT, turn * DEG * k * s * (name[0] === 't' ? -1 : 1))); }
  }

  /** Stretched for a sail, his coat has the sky behind it, and lets some of that through. */
  override present(alpha: number): void { super.present(alpha); const i = this.at('coat_01_l'); this.fill.x += .34 * smooth(this.bones[i].quaternion.angleTo(this.rest[i].q) / (SAIL[0][1] * DEG) * 1.6 - .6); }
}

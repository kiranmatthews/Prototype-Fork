import * as THREE from 'three';
import { BoneSet, Joints, Spring, lay, type JointSpec, type V3 } from './tideBones';
import { STAFF_HEAD, STAFF_LONG, type KingRig } from './tideKingRig';
import { ease, rigPlan, type RigSpec, type SkinBuilder } from './tideProxy';
import { sandHeight } from './tideSea';
import { SkinSlot } from './tideSkin';
import type { StoolState, TideScene } from './tideTypes';

// THE KING'S REGALIA, all of it washed up: a channel marker with its bell for a staff; for a crown a lifebelt with nine
// snapped paddles, fins and boards stuck in it, one for each time he can be hurt; and the heap of what the tide left that he
// sleeps under. Each is a rig of its own and may be skinned by itself. Bleached colours, and none of them orange or cyan.

const WOOD = '#cdbfa6', GREY = '#a9a497', CREAM = '#ece5d5', MOSS = '#7c8f7d', SLATE = '#75819a', ROSE = '#c3a5a8', LILAC = '#aaa3bd', ROPE = '#978e7b', PEWTER = '#c9c8b6', DARK = '#4a5162', SAND = '#bba883';
const flat = (n: number, r: number, y: number): V3[] => Array.from({ length: n }, (_, i): V3 => { const a = i / n * Math.PI * 2; return [Math.sin(a) * r, y, Math.cos(a) * r]; });

// ---- the staff

const PARTS = [0, 1, 2, 3, 3.9, STAFF_LONG] as const;
const staffJoints = ((): readonly JointSpec[] => {
  const J = new Joints().root('staff_root', .3);
  for (let i = 1; i < PARTS.length; i++) J.bone(`staff_0${i}`, i > 1 ? `staff_0${i - 1}` : 'staff_root', [0, PARTS[i - 1] + (i > 1 ? 0 : .01), 0], [0, PARTS[i], 0]);
  return J.bone('bell', 'staff_05', [0, 4.36, 0], [0, 3.86, 0]).socket('socket_head', 'staff_05', [0, STAFF_HEAD, 0]).socket('socket_tip', 'staff_05', [0, STAFF_LONG, 0]).socket('socket_front', 'staff_05', [0, STAFF_HEAD, .3]).table;
})();
function staffProxy(b: SkinBuilder): void {
  const pole = b.along(['staff_01', 'staff_02', 'staff_03', 'staff_04', 'staff_05'], .3);
  // (painted in bands: a ring on each side of every edge)
  const BANDS = [[0, .1, GREY], [.12, .135, GREY], [.5, .132, GREY], [.52, .132, WOOD], [1.2, .126, WOOD], [1.22, .126, CREAM], [1.9, .121, CREAM], [2.5, .117, CREAM], [2.97, .114, CREAM], [2.99, .114, MOSS], [3.29, .112, MOSS], [3.31, .112, CREAM], [3.9, .108, CREAM], [4.5, .105, CREAM]] as const;
  b.loft('pole', BANDS.map(([y, r]) => ({ c: new THREE.Vector3(0, y, 0), x: X, z: Z, rx: r, rz: r })), 10, (p, out) => { out.set(BANDS.reduce((a, o) => Math.abs(o[0] - p.y) < Math.abs(a[0] - p.y) ? o : a)[2]); }, pole, 'flat');
  // A cage, with the bell hung in it; and on that the mark itself, point up, as one side of a channel has it.
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, x = Math.sin(a), z = Math.cos(a); b.tube('cage', [[x * .1, 3.52, z * .1], [x * .4, 3.72, z * .4], [x * .44, 4.2, z * .44], [x * .36, 4.5, z * .36]], .04, SLATE, 'staff_05', { segs: 5, steps: 7 }); }
  b.tube('hoop', flat(12, .43, 3.94), .035, SLATE, 'staff_05', { segs: 5, steps: 18, loop: true });
  b.loft('bell', ([[4.36, .05], [4.32, .13], [4.2, .17], [4.02, .2], [3.9, .26], [3.86, .29], [3.87, .24]] as const).map(([y, r]) => ({ c: new THREE.Vector3(0, y, 0), x: X, z: Z, rx: r, rz: r })), 14, PEWTER, 'bell'); b.ball('clapper', [0, 3.84, 0], .075, DARK, 'bell', 8, 4);
  b.loft('mark', ([[4.44, .4], [4.47, .56], [4.55, .58], [4.7, .5], [4.86, .41], [5.02, .315], [5.18, .21], [5.31, .12], [5.385, .05]] as const).map(([y, r]) => ({ c: new THREE.Vector3(0, y, 0), x: X, z: Z, rx: r, rz: r })), 18,
    (p, out) => { out.set(p.y > 4.84 && p.y < 5.04 ? CREAM : MOSS); }, 'staff_05');
  for (const [x, y, z, r] of [[.1, .5, .07, .07], [-.11, .72, .05, .055], [.02, .95, .12, .06], [-.05, .34, -.12, .075]] as const) b.blob('barnacle', [x, y, z], [r, r, r], GREY, 'staff_01', { segs: 6, rows: 3 });
}
export const STAFF_RIG: RigSpec = { id: 'staff', name: 'His staff', joints: staffJoints, proxy: staffProxy };

// ---- the crown: its band

const bandJoints = new Joints().root('band_root', .2).vol('band_vol', 'band_root', [0, 0, 0], .2).socket('socket_front', 'band_vol', [0, 0, .82]).table;
/** A lifebelt: its middle at the origin, and the hole along +Y. */
export const BAND_RIG: RigSpec = { id: 'band', name: 'The band of his crown', joints: bandJoints, proxy: b => {
  b.tube('ring', flat(24, .69, 0), .13, (p, out) => { const a = Math.abs(((Math.atan2(p.x, p.z) / (Math.PI / 2) + 4.5) % 1) - .5); out.set(a < .13 ? SLATE : CREAM); }, 'band_vol', { segs: 10, steps: 48, loop: true });
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2, x = Math.sin(a), z = Math.cos(a);
    b.tube('lash', [[x * .54, .05, z * .54], [x * .69, .15, z * .69], [x * .84, .04, z * .84], [x * .84, -.05, z * .84], [x * .69, -.15, z * .69], [x * .54, -.04, z * .54]], .028, ROPE, 'band_vol', { segs: 5, steps: 14, loop: true });
  }
} };

// ---- the crown: what is stuck in it

/** From the back of his head round by his right to his nose, and by his left to the back again: how long each is (m), and what it was. */
const PIECES: readonly { readonly long: number; readonly name: string; readonly make: (b: SkinBuilder, long: number) => void }[] = [
  { long: 1.62, name: 'the nose of a longboard', make: (b, l) => { board(b, l, .09, [[0, .24], [.35, .31], [.62, .3], [.82, .22], [.95, .1], [1, .03]], CREAM, { bow: .16 }); line(b, l, .11, .028, SLATE, .16); } },
  { long: 1.5, name: 'a paddle', make: (b, l) => {
    b.tube('loom', [[0, -.04, 0], [0, l * .62, 0]], .055, WOOD, chain(b), { segs: 8, steps: 5 });
    b.plank('blade', { at: [0, l * .46, 0], along: [0, 1, 0], face: [0, 0, 1], length: l * .54, thick: .06, half: [[0, .05], [.3, .2], [.75, .25], [.94, .2], [1, .12]], steps: 8, across: 4 }, (p, out) => { out.set(p.y > l * .82 ? ROSE : WOOD); }, chain(b));
  } },
  { long: 1.18, name: 'a swim fin', make: (b, l) => {
    b.blob('heel', [0, .16, .03], [.17, .22, .14], LILAC, chain(b), { segs: 10, rows: 7 }); board(b, l, .05, [[0, .11], [.28, .15], [.6, .23], [.95, .33], [1, .31]], LILAC, { bow: .14 });
    for (const x of [-1, 1]) b.tube('rib', [[x * .1, .1, .02], [x * .15, l * .4, .03], [x * .27, l * .97, .15]], .036, SLATE, chain(b), { segs: 6, steps: 7 });
  } },
  { long: 1.12, name: 'half a skateboard', make: (b, l) => {
    board(b, l, .06, [[0, .21], [.72, .215], [.88, .18], [.97, .1], [1, .04]], SLATE, { bow: .2 });
    b.slab('truck', [0, l * .56, .12], [.36, .08, .1], PEWTER, chain(b), { cut: .02 }); for (const x of [-1, 1]) b.tube('wheel', [[x * .15, l * .56, .19], [x * .25, l * .56, .19]], .085, CREAM, chain(b), { segs: 12, caps: 'flat' });
  } },
  { long: .82, name: 'a little fin', make: (b, l) => skeg(b, l, 0, 0, '#b4c2ae', chain(b)) },
  { long: .98, name: 'a corner of a bodyboard', make: (b, l) => { board(b, l, .11, [[0, .24], [.5, .31], [1, .3]], ROSE, { snapped: .2, seed: 11 }); line(b, l * .7, .12, .035, CREAM, 0, .15); line(b, l * .7, .12, .035, CREAM, 0, -.15); } },
  { long: 1.34, name: 'an oar', make: (b, l) => {
    b.tube('loom', [[0, -.04, 0], [0, l * .5, 0]], .062, GREY, chain(b), { segs: 8, steps: 5 });
    board(b, l * .62, .07, [[0, .06], [.25, .13], [1, .155]], CREAM, { at: l * .38, snapped: .22, seed: 4 }); b.tube('grip', [[0, l * .3, 0], [0, l * .4, 0]], .085, ROPE, chain(b), { segs: 8 });
  } },
  { long: 1.5, name: 'a water ski', make: (b, l) => {
    board(b, l, .05, [[0, .15], [.7, .17], [.9, .13], [1, .03]], CREAM, { bow: .34 }); b.slab('band', [0, l * .4, .05], [.33, .12, .05], MOSS, chain(b), { cut: .01 });
    b.slab('band', [0, l * .56, .07], [.33, .05, .05], MOSS, chain(b), { cut: .01 });
  } },
  { long: 1.58, name: 'the tail of a surfboard', make: (b, l) => { board(b, l, .09, [[0, .3], [.45, .3], [.86, .19], [1, .15]], '#b8c0c9', { bow: .06 }); line(b, l, .11, .024, DARK, .06); skeg(b, .42, l * .7, .07, SLATE, chain(b)); } },
];
const pieceJoints = PIECES.map(({ long }) => new Joints().root('piece_root', .2).bone('piece_01', 'piece_root', [0, .02, 0], [0, long * .5, 0]).bone('piece_02', 'piece_01', [0, long * .5, 0], [0, long, 0]).socket('socket_front', 'piece_01', [0, .02, .3]).table);
const chain = (b: SkinBuilder): ReturnType<SkinBuilder['along']> => b.along(['piece_01', 'piece_02'], .3);
function board(b: SkinBuilder, long: number, thick: number, half: readonly (readonly [number, number])[], colour: string, o: { bow?: number; snapped?: number; seed?: number; at?: number } = {}): void {
  b.plank('board', { at: [0, o.at ?? -.04, 0], along: [0, 1, 0], face: [0, 0, 1], length: long, thick: Math.min(.1, thick), half, bow: o.bow, snapped: o.snapped, seed: o.seed, steps: 10, across: 4 }, colour, chain(b));
}
/** A line down both its faces, as long and as bowed as the board is. */
function line(b: SkinBuilder, long: number, thick: number, half: number, colour: string, bow: number, x = 0): void {
  b.plank('line', { at: [x, -.035, 0], along: [0, 1, 0], face: [0, 0, 1], length: long - .02, thick: thick / .35, half: [[0, half], [.9, half], [1, half * .5]], bow, steps: 10, across: 1 }, colour, chain(b)); }
/** A board's fin, stood on end: straight up behind, and raked in front. `z`: out of what face it stands. */
function skeg(b: SkinBuilder, long: number, y: number, z: number, colour: string, weigh: Parameters<SkinBuilder['solid']>[3]): void {
  const s = new THREE.Shape(); s.moveTo(-.34 * long, 0); s.quadraticCurveTo(-.3 * long, .62 * long, .3 * long, long); s.quadraticCurveTo(.42 * long, 1.01 * long, .36 * long, .9 * long); s.quadraticCurveTo(.12 * long, .5 * long, .3 * long, 0); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelThickness: .02, bevelSize: .02, bevelSegments: 1, curveSegments: 7 }).translate(0, 0, -.025), m = new THREE.Matrix4();
  // (on a board it stands square to it; in the band it shows its side)
  if (z) m.makeRotationY(-Math.PI / 2).premultiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)).setPosition(0, y, z); else m.setPosition(0, y - .06, 0);
  b.solid('fin', g, colour, weigh, m);
}
export const PIECE_RIGS: readonly RigSpec[] = PIECES.map(({ long, name, make }, i) => ({ id: `crown_0${i + 1}`, name: `His crown: ${name}`, joints: pieceJoints[i], proxy: b => make(b, long) }));


// ---- the heap: sand on top of him, and on top of that whatever came in with it

/** Where each thing lies on it, how it is turned (radians), and what it is. */
const JUNK: readonly { readonly at: V3; readonly turn: V3; readonly make: (b: SkinBuilder, o: V3, bone: string) => void }[] = [
  { at: [-1.1, 1.5, .1], turn: [.2, .5, .42], make: (b, o, n) => { b.slab('crate', o, [.95, .8, .85], WOOD, n, { cut: .03 }); for (const y of [-.3, .3]) for (const z of [-.44, .44]) b.slab('batten', [o[0], o[1] + y, o[2] + z], [1.0, .14, .05], GREY, n, { cut: .01 }); } },
  { at: [1.2, 1.35, 0], turn: [.3, -.4, 1.2], make: (b, o, n) => {
    b.tube('keg', [[o[0], o[1] - .5, o[2]], [o[0], o[1] + .5, o[2]]], [[0, .3], [.5, .4], [1, .3]], GREY, n, { segs: 12, steps: 5, caps: 'flat' });
    for (const y of [-.3, .3]) b.tube('hoop', flat(12, .375, 0).map(([x, , z]): V3 => [o[0] + x, o[1] + y, o[2] + z]), .035, DARK, n, { segs: 5, steps: 12, loop: true });
  } },
  { at: [.35, 1.35, 1.0], turn: [.75, .2, .1], make: (b, o, n) => {
    b.tube('coil', flat(12, .42, 0).map(([x, , z]): V3 => [o[0] + x, o[1], o[2] + z]), .1, ROPE, n, { segs: 6, steps: 18, loop: true });
    b.tube('coil', flat(12, .36, 0).map(([x, , z]): V3 => [o[0] + x + .04, o[1] + .14, o[2] + z]), .09, ROPE, n, { segs: 6, steps: 16, loop: true });
  } },
  // (three that stick up out of it: from low down, over the stools before it, they are what is seen of a heap)
  { at: [-.5, 1.95, -.75], turn: [-.2, .5, .34], make: (b, o, n) => plankOf(b, o, n, 2.5, .16, WOOD, 3) },
  { at: [1.15, 1.7, -1.0], turn: [-.25, -.4, -.5], make: (b, o, n) => plankOf(b, o, n, 2.2, .14, GREY, 7) },
  { at: [-1.75, 1.2, -.9], turn: [.1, .3, .75], make: (b, o, n) => plankOf(b, o, n, 2.1, .16, CREAM, 12) },
  { at: [.75, 1.45, -.55], turn: [.1, 0, .2], make: (b, o, n) => { b.ball('float', o, .34, ROSE, n, 13, 8); b.blob('float', [o[0], o[1] + .33, o[2]], [.12, .1, .12], ROPE, n, { segs: 7, rows: 3 }); } },
  { at: [-1.75, .8, -.4], turn: [.3, 0, -.5], make: (b, o, n) => { b.ball('float', o, .3, CREAM, n, 12, 7); b.blob('float', [o[0], o[1] + .29, o[2]], [.11, .1, .11], ROPE, n, { segs: 7, rows: 3 }); } },
  { at: [1.5, .7, 1.25], turn: [1.15, .2, 0], make: (b, o, n) => b.tube('tyre', flat(14, .46, 0).map(([x, , z]): V3 => [o[0] + x, o[1], o[2] + z]), .17, DARK, n, { segs: 8, steps: 20, loop: true }) },
  { at: [-.35, 1.1, 1.75], turn: [1.25, .15, 0], make: (b, o, n) => { b.plank('rag', { at: [o[0], o[1] - .6, o[2]], along: [0, 1, 0], face: [0, 0, 1], length: 1.25, thick: .05, half: [[0, .5], [1, .62]], snapped: .14, seed: 9, steps: 6, across: 5, bow: -.12 }, '#ddd6c6', n); } },
  { at: [.1, .55, -2.5], turn: [-.5, .3, .9], make: (b, o, n) => plankOf(b, o, n, 1.7, .14, WOOD, 21) },
];
function plankOf(b: SkinBuilder, o: V3, bone: string, long: number, half: number, colour: string, seed: number): void {
  b.plank('driftwood', { at: [o[0], o[1] - long / 2, o[2]], along: [0, 1, 0], face: [0, 0, 1], length: long, thick: .09, half: [[0, half], [1, half * .9]], snapped: .16, seed, steps: 5, across: 4 }, colour, bone); }
/** The sand itself: the middle of each hump, and its three radii. */
const HUMPS: readonly (readonly [V3, V3])[] = [[[0, -.3, -.1], [2.35, 1.86, 2.0]], [[.1, -.35, -1.8], [2.05, 1.35, 1.6]], [[-.05, -.4, 1.65], [1.75, 1.2, 1.5]]];
/** Lumps of it that slide off him when he sits up: where they lie on him. */
const LUMPS: readonly V3[] = [[.5, 1.5, .5], [-.6, 1.55, .2], [0, 1.6, -.5], [1.1, 1.2, -.9], [-1.1, 1.2, -.9], [.4, 1.2, 1.3], [-.4, 1.3, -1.4], [.9, 1.45, .1]];
const heapJoints = ((): readonly JointSpec[] => {
  const J = new Joints().root('heap_root', .3);
  HUMPS.forEach(([at], i) => J.vol(`hump_${i + 1}`, 'heap_root', [at[0], 0, at[2]], .3)); LUMPS.forEach((at, i) => J.vol(`lump_${i + 1}`, 'heap_root', at, .2)); JUNK.forEach(({ at }, i) => J.bone(`junk_${i + 1}`, 'heap_root', at, [at[0], at[1] + .3, at[2]])); return J.table;
})();
export const HEAP_RIG: RigSpec = { id: 'heap', name: 'The heap he sleeps under', joints: heapJoints, proxy: b => {
  const sand = (p: THREE.Vector3, out: THREE.Color): void => { out.set(SAND).multiplyScalar(.93 + .1 * ease(0, 1.5, p.y)); };
  HUMPS.forEach(([at, r], i) => b.blob('sand', at, r, sand, `hump_${i + 1}`, { segs: 22, rows: 11 })); LUMPS.forEach((at, i) => b.blob('lump', at, [.34, .2, .3], sand, `lump_${i + 1}`, { segs: 8, rows: 4, turn: [i, i * 2, 0] })); JUNK.forEach(({ at, make }, i) => make(b, at, `junk_${i + 1}`));
} };

// ---- as they are in the fight

/** A rig, and what it wears. */
class Piece {
  readonly set: BoneSet; readonly slot: SkinSlot;
  constructor(readonly spec: RigSpec) { this.set = new BoneSet(rigPlan(spec)); this.slot = new SkinSlot(spec, this.set); this.set.object.name = spec.name; }
  get shown(): boolean { return this.set.object.visible; }
  set shown(on: boolean) { this.set.object.visible = on; }
  dispose(): void { this.slot.dispose(); this.set.dispose(); }
}

export class KingStaff extends Piece {
  /** The bell: how far it hangs out of the middle of its cage. */
  private readonly x = new Spring(); private readonly z = new Spring(); private readonly at = v3(); private readonly v = v3();
  constructor() { super(STAFF_RIG); }
  step(dt: number, rig: KingRig, first: boolean): void {
    const { set, x, z } = this, { butt, turn } = rig.staff; set.begin(); set.place('staff_root', butt, turn);
    const front = _d.set(0, 0, 1).applyQuaternion(turn); rig.onStaff(0, _a);
    for (let i = 1; i < PARTS.length; i++) { rig.onStaff(PARTS[i], _b); set.place(`staff_0${i}`, _a, lay(_q, _c.subVectors(_b, _a), front)); _a.copy(_b); }
    // It hangs as far down as the cage lets it, and rings against the side of it.
    const at = set.at('bell'), back = _q.copy(turn).invert(), g = _b.set(0, -1, 0).applyQuaternion(back), lean = Math.min(.4, Math.acos(THREE.MathUtils.clamp(-g.y, -1, 1))), flat = Math.hypot(g.x, g.z) || 1; _c.subVectors(at, this.at).divideScalar(dt);
    if (first) { x.set(g.x / flat * lean); z.set(g.z / flat * lean); this.v.set(0, 0, 0); }
    else {
      const a = _d.subVectors(_c, this.v); if (a.length() > 9) a.setLength(9); a.applyQuaternion(back); x.kick(-a.x * 1.3); z.kick(-a.z * 1.3); x.step(g.x / flat * lean, 2, .09, dt); z.step(g.z / flat * lean, 2, .09, dt);
      this.v.copy(_c); for (const s of [x, z]) if (Math.abs(s.x) > .46) { s.x = Math.sign(s.x) * .46; s.v *= -.45; }
    }
    this.at.copy(at); set.turn('bell', -z.x, 0, x.x); set.commit(); if (first) set.snap();
  }
}

/** The order they come off him in, by their number in PIECES: never so that two of them are left standing like a pair of ears, one of the tall ones at the back for as long as can be, and the little one
 * over his nose last of all. */
const ORDER = [7, 1, 5, 2, 8, 6, 3, 0, 4] as const;
const FALL = 21, WIDE = .24;
class Shard extends Piece {
  state: 'on' | 'air' | 'down' | 'gone' = 'on';
  private readonly at = v3(); private readonly turn = new THREE.Quaternion(); private readonly v = v3(); private readonly w = v3();
  private readonly lean = new Spring(); private readonly give = new Spring(); private readonly stuck: readonly [number, number]; private readonly was = v3(); private readonly wasV = v3();
  private t = 0; private hops = 0; private floor: StoolState | null = null; private readonly floorAt = v3(); private afloat = false;
  constructor(private readonly n: number) { super(PIECE_RIGS[n]); const r = Math.sin(n * 12.9898) * 43758.5453; this.stuck = [(r - Math.floor(r) - .5) * .16, (r * 7 - Math.floor(r * 7) - .5) * .22]; }
  private get long(): number { return PIECES[this.n].long; }

  /** In the band: each has been stuck in a little askew, and gives when he moves. */
  wear(dt: number, rig: KingRig, wilt: number, first: boolean): void {
    this.state = 'on'; this.shown = true; const { set } = rig, socket = `socket_piece_0${this.n + 1}`; this.at.copy(set.at(socket)); this.turn.copy(set.way(socket));
    const tip = _a.set(0, this.long, 0).applyQuaternion(this.turn).add(this.at);
    if (first) { this.lean.set(wilt); this.give.set(0); this.wasV.set(0, 0, 0); }
    else {
      _b.subVectors(tip, this.was).divideScalar(dt); const a = _c.subVectors(_b, this.wasV).applyQuaternion(_q.copy(this.turn).invert()); this.wasV.copy(_b); if (a.length() > 6) a.setLength(6); this.lean.kick(-a.z * .5);
      this.give.kick(-a.x * .35); this.lean.step(wilt, 3.2, .16, dt); this.give.step(0, 3.6, .15, dt); this.give.x = THREE.MathUtils.clamp(this.give.x, -.35, .35);
    }
    this.was.copy(tip); this.turn.multiply(_q.setFromEuler(_e.set(this.lean.x * 1.02 + this.stuck[0], 0, this.stuck[1] + this.give.x))); this.put(first, (this.lean.x - wilt) * .35);
  }
  /** Knocked out of it: up, and out over the sand, not on to a stool if that can be helped. */
  fly(scene: TideScene, from: THREE.Vector3, dice: () => number): void {
    this.state = 'air'; this.t = this.hops = 0; this.floor = null; this.afloat = false; this.at.addScaledVector(_a.set(0, 1, 0).applyQuaternion(this.turn), this.long / 2);
    const out = Math.atan2(this.at.x - from.x, this.at.z - from.z), up = 9.5 + 2 * dice(), speed = 4.6 + 1.4 * dice(), time = 2 * up / FALL + .15; let best = out, most = -9;
    for (const by of [0, .45, -.45, .9, -.9, 1.35, -1.35, 1.8, -1.8]) {
      const x = this.at.x + Math.sin(out + by) * speed * time, z = this.at.z + Math.cos(out + by) * speed * time,
      room = Math.min(1.1, ...scene.stools.map(s => s.state === 'whole' ? Math.hypot(s.at.x - x, s.at.z - z) - s.r : 9)) - Math.abs(by) * .3; if (room > most) { most = room; best = out + by; }
    }
    this.v.set(Math.sin(best) * speed, up, Math.cos(best) * speed); this.w.set(Math.cos(best), .5 * dice() - .25, -Math.sin(best)).multiplyScalar(9 + 5 * dice());
  }
  /** On its way down, down, or afloat. */
  step(dt: number, scene: TideScene): void {
    if (this.state === 'gone' || this.state === 'on') return; this.t += dt; const { at, v, turn, w, long } = this, y = _a.set(0, 1, 0).applyQuaternion(turn), high = Math.abs(y.y) * long / 2 + Math.abs(_b.set(1, 0, 0).applyQuaternion(turn).y) * WIDE + .05, sea = scene.water.level;
    if (this.floor) { if (this.floor.state === 'whole') at.add(_c.subVectors(this.floor.at, this.floorAt)); this.floorAt.copy(this.floor.at); }
    let floor = sandHeight(at.x, at.z), on: StoolState | null = null; for (const s of scene.stools) if (s.state === 'whole' && Math.hypot(s.at.x - at.x, s.at.z - at.z) < s.r && at.y > s.at.y - .5 && s.at.y > floor) { floor = s.at.y; on = s; }
    const wet = sea > floor + .06; if (wet) { floor = sea; on = null; }
    if (this.state === 'air') {
      v.y -= FALL * dt; at.addScaledVector(v, dt); const a = w.length() * dt; if (a > 1e-6) turn.premultiply(_q.setFromAxisAngle(_c.copy(w).normalize(), a)).normalize();
      if (v.y < 0 && at.y - high < floor) { at.y = floor + high; if (wet || ++this.hops > 2 || v.y > -2.4) { this.state = 'down'; this.floor = on; if (on) this.floorAt.copy(on.at); v.set(v.x * .25, 0, v.z * .25); } else { v.set(v.x * .5, -v.y * .34, v.z * .5); w.multiplyScalar(.55); } }
    } else {
      // Flat on whichever face is nearer; and if there is water there, on that, and away with it.
      const face = _c.set(0, 0, 1).applyQuaternion(turn); if (face.y < 0) face.negate(); turn.slerp(_q.setFromUnitVectors(face, _Y).multiply(turn), 1 - Math.exp(-dt * 8)).normalize();
      if (this.floor && on !== this.floor) this.floor = on; const to = floor + high + (wet ? .05 * Math.sin(this.t * 1.9 + this.n) - .02 : 0); at.y = at.y > to + .6 ? at.y - Math.min(at.y - to, 6 * dt) : at.y + (to - at.y) * (1 - Math.exp(-dt * 14));
      const run = wet ? Math.max(.35, scene.water.race) * (at.z > -3.4 ? 1 : -1) * (scene.water.race > .2 ? 1 : Math.sign(at.x || 1)) : 0, near = 1 - Math.exp(-dt * (wet ? .9 : 5)); v.x += (run - v.x) * near; v.z += (0 - v.z) * near; at.x += v.x * dt; at.z += v.z * dt; this.afloat ||= wet;
      if (Math.abs(at.x) > 34 || (this.afloat && this.t > 40)) this.state = 'gone';
    }
    this.shown = this.state as string !== 'gone'; this.put(false, 0, -long / 2);
  }
  gone(): void { this.state = 'gone'; this.shown = false; }
  private put(first: boolean, bend: number, shift = 0): void { const { set } = this; set.begin(); set.place('piece_root', _a.set(0, shift, 0).applyQuaternion(this.turn).add(this.at), this.turn); set.hinge('piece_01', bend * .4); set.hinge('piece_02', bend); set.commit(); if (first) set.snap(); }
}

export class Crown {
  readonly root = new THREE.Group();
  private readonly band = new Piece(BAND_RIG); private readonly shards = PIECES.map((_, i) => new Shard(i)); private left = 9; private seed = 0x2b1d;
  constructor() { this.root.name = 'His crown'; for (const p of [this.band, ...this.shards]) this.root.add(p.set.object); }
  get slots(): SkinSlot[] { return [this.band, ...this.shards].map(p => p.slot); }
  get ready(): Promise<unknown> { return Promise.all(this.slots.map(s => s.ready)); }
  private readonly dice = (): number => { this.seed = this.seed + 0x6d2b79f5 >>> 0; let t = Math.imul(this.seed ^ this.seed >>> 15, this.seed | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  /** `cut`: he is somewhere else at once, but what he has lost lies where it lay. */
  step(dt: number, rig: KingRig, scene: TideScene, first: boolean, cut: boolean): void {
    const { band, shards } = this, left = THREE.MathUtils.clamp(scene.king.crown, 0, 9), wilt = rig.wilted;
    if (first) { this.left = left; this.seed = 0x2b1d + left; ORDER.forEach((n, i) => { if (i < 9 - left) shards[n].gone(); else shards[n].state = 'on'; }); }
    for (; this.left > left; this.left--) shards[ORDER[9 - this.left]].fly(scene, scene.king.at, this.dice); if (this.left < left) { this.left = left; ORDER.forEach((n, i) => { if (i >= 9 - left) shards[n].state = 'on'; }); }
    for (const s of shards) if (s.state === 'on') s.wear(dt, rig, wilt, cut); else s.step(dt, scene);
    // (once it has left his head it is drawn by whoever draws the one it comes down on)
    band.shown = scene.band.state === 'off'; band.set.begin(); band.set.place('band_root', rig.set.at('socket_band'), rig.set.way('socket_band')); const k = 1 / Math.sqrt(Math.max(.4, rig.skull)); band.set.swell('band_vol', k, 1, k); band.set.commit(); if (cut) band.set.snap();
  }
  present(alpha: number): void { if (this.band.shown) this.band.set.present(alpha); for (const s of this.shards) if (s.shown) s.set.present(alpha); }
  dispose(): void { this.band.dispose(); for (const s of this.shards) s.dispose(); this.root.removeFromParent(); }
}

export class Heap extends Piece {
  /** How long ago he began to come out of it; below 0 he has not. */
  private t = -1; private readonly at = v3(); private readonly turn = new THREE.Quaternion();
  private readonly loose = [...LUMPS, ...JUNK.map(j => j.at)].map((home, i) => ({ home: v3(...home), at: v3(...home), v: v3(), w: v3(), turn: new THREE.Quaternion(), wait: .02 + .22 * (Math.abs(Math.sin(i * 7.31)) % 1), down: 0 }));
  constructor() { super(HEAP_RIG); }
  /** `breath`: how full he is of it (0..1). */
  step(dt: number, scene: TideScene, breath: number, first: boolean): void {
    const { king } = scene, whole = king.act === 'heap';
    if (first) {
      this.shown = whole || king.act === 'wake'; this.t = -1; this.at.copy(king.at); this.turn.setFromAxisAngle(_Y, king.yaw);
      this.loose.forEach((o, i) => {
        o.at.copy(o.home); o.down = 0; o.turn.setFromEuler(_e.set(...(JUNK[i - LUMPS.length]?.turn ?? [0, 0, 0]))); const a = Math.atan2(o.home.x, o.home.z) + .4 * Math.sin(i * 3.3);
        o.v.set(Math.sin(a) * (1 + .5 * Math.sin(i * 5.1)), 1.6 + Math.sin(i * 2.7), Math.cos(a) * (1.1 + .4 * Math.cos(i * 4.3))); o.w.set(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(i < LUMPS.length ? 1 : 2.6);
      });
    }
    if (!this.shown) return; if (!whole && this.t < 0) this.t = 0; if (this.t >= 0) this.t += dt; const { set, t } = this; set.begin(); set.place('heap_root', this.at, this.turn);
    const slump = ease(0, .7, t), sink = ease(1.7, 2.7, t); HUMPS.forEach((_, i) => { const up = (1 + (i === 1 ? .02 : .055) * breath) * (1 - .86 * slump) * (1 - sink), wide = 1 + .22 * slump; set.swell(`hump_${i + 1}`, wide, Math.max(.01, up), wide); });
    this.loose.forEach((o, i) => {
      const lump = i < LUMPS.length, name = lump ? `lump_${i + 1}` : `junk_${i - LUMPS.length + 1}`, r = lump ? .12 : .3;
      if (t > o.wait) { if (o.at.y > r || o.v.y > 0) { o.v.y -= 15 * dt; o.at.addScaledVector(o.v, dt); const a = o.w.length() * dt; if (a > 0) o.turn.premultiply(_q.setFromAxisAngle(_c.copy(o.w).normalize(), a)); if (o.at.y < r) { o.at.y = r; o.v.set(0, 0, 0); } } }
      const p = _a.copy(o.at); if (t < 0) p.y += .085 * breath * Math.max(0, 1 - Math.hypot(o.home.x, o.home.z + .1) / 2.6); p.y -= .9 * sink; const q = _q2.copy(this.turn).multiply(o.turn);
      set.place(name, p.applyQuaternion(this.turn).add(this.at), q); if (lump) { const k = Math.max(.01, 1 - ease(.5, 1.3, t)); set.swell(name, k, k, k); }
    });
    set.commit(); if (first) set.snap(); if (t > 2.8) this.shown = false;
  }
}

const v3 = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const X = v3(1, 0, 0), Z = v3(0, 0, 1), _Y = v3(0, 1, 0), _a = v3(), _b = v3(), _c = v3(), _d = v3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler();

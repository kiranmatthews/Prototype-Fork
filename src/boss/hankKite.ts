import * as THREE from 'three';
import { clamp, Dice, follow, lerp, smooth } from './gorgonKit';
import { KITE_ATTACHMENT_SITES, kiteCanopyPoint } from '../kiteArt';
import type { KiteSail } from '../kiteTowVisual';
import type { HankActor } from './hankActor';
import { LAPS as OFTEN, PIVOT_Y, ROPE as ROPE_LONG, type HankFight, type Note } from './hankFight';
import type { Part, Stage } from './hankStage';
import { bothSides, SkinRig, type Joint, type Piece, type RigPlan, type Socket, type V3 } from './skinRig';

// HANK'S KITE, and everything that is wire.
//
// The kite is two sticks and a rag: two bamboo poles, a quilt of what was lying about the farm, and a suit of long johns with one
// pole through its sleeves and the other up its back, whose legs kick about in front of the tail. It is the plainest kite there
// is, and it is a scarecrow as well, so that when it has gone and Hank has his own arms out along his own stick there is nothing
// to explain. It is a diamond and pale, and has a tail; the rider's is an arch, and dark, and has none.
//
// The wire is one wire. Its two strands come down from the kite's knot to the middle of his back, and one of them goes on round him
// to the reel at his belt. When he is spun they are twisted together over his head as often as he is, and the one that goes to the
// reel is wound round him as often: how much of it is still on him is how long he is still to be had. It is let off him from the top.
//
// In the last act it is the rider's lines that are wire. Hank cuts them one by one, and what was tight falls loose at both ends; then he
// has all four in his two fists (`ends`), and with every time over the top another lash of it goes round him and stays there: his
// arms first, and then all of him but his face.
//
// Everything is worked out in the carriage (the rules' own metres), and strung afresh for every picture from what is drawn in it.

const F = [0, 0, 1] as const, UP = [0, 1, 0] as const, DOWN = [0, -1, 0] as const, TAU = Math.PI * 2;

// ------------------------------------------------------------- the kite, as bones --

/** From where the poles cross: to the top, to the foot, and to either side (m). */
const TOP = 1.65, LOW = 3.35, SIDE = 2.75;
/** The cloth is drawn, and sewn, on so many threads to a quarter. */
const N = 12;
const TAILS = 8, TAIL = .56;

/** One patch of it: which quarter, from thread to thread out along the cross (i) and along the stake (j), and what it was before. `tear`: gone when so many handfuls are out of him. */
interface Patch { x: 1 | -1; up: boolean; i: readonly [number, number]; j: readonly [number, number]; color: number; with?: number; how?: 'check' | 'stripe'; tear?: number }
const CREAM = 0xd8cfb8, MUSTARD = 0xc7a24a, SLATE = 0x6480b8, PLUM = 0x7c5482, INK = 0x4b3553, JOHNS = 0xf0e6ce, TAPE = 0xf6ecd0, POLE = 0x7c5b37, ROPE = 0xb08d57;
const PATCHES: readonly Patch[] = [
  // Dark behind the long johns, so that they are what is seen; what comes off is further out.
  { x: 1, up: true, i: [0, 5], j: [0, 7], color: PLUM }, { x: 1, up: true, i: [5, 9], j: [0, 7], color: MUSTARD, with: SLATE, how: 'check', tear: 1 }, { x: 1, up: true, i: [9, 12], j: [0, 3], color: CREAM }, { x: 1, up: true, i: [0, 5], j: [7, 12], color: SLATE },
  { x: -1, up: true, i: [0, 4], j: [0, 6], color: SLATE }, { x: -1, up: true, i: [4, 9], j: [0, 6], color: CREAM, with: SLATE, how: 'stripe', tear: 4 }, { x: -1, up: true, i: [9, 12], j: [0, 3], color: PLUM }, { x: -1, up: true, i: [0, 6], j: [6, 12], color: MUSTARD, tear: 9 },
  { x: 1, up: false, i: [0, 4], j: [0, 5], color: SLATE }, { x: 1, up: false, i: [4, 8], j: [0, 5], color: CREAM, with: MUSTARD, how: 'stripe', tear: 5 }, { x: 1, up: false, i: [8, 12], j: [0, 4], color: PLUM }, { x: 1, up: false, i: [0, 3], j: [5, 12], color: PLUM }, { x: 1, up: false, i: [3, 7], j: [5, 9], color: MUSTARD, tear: 8 },
  { x: -1, up: false, i: [0, 4], j: [0, 5], color: PLUM }, { x: -1, up: false, i: [4, 8], j: [0, 5], color: MUSTARD, tear: 6 }, { x: -1, up: false, i: [8, 12], j: [0, 4], color: SLATE }, { x: -1, up: false, i: [0, 3], j: [5, 12], color: SLATE }, { x: -1, up: false, i: [3, 7], j: [5, 9], color: CREAM, with: PLUM, how: 'check', tear: 2 },
];
/** The two ends of the cross where the cloth comes off the pole, and at how many handfuls: on his left (+x), and on his right. */
const CORNERS = { l: 7, r: 3 } as const;
const TORN = PATCHES.filter(p => p.tear).sort((a, b) => a.tear! - b.tear!);
const tearId = (tear: number): string => `tear_0${tear}_vol`;

/** A place on the cloth at rest. (The seams wander, as whoever sewed them did; along the poles and at the edge they are where they have to be. The edge is drawn in between the ends of the poles.) */
function thread(x: number, up: boolean, i: number, j: number): [number, number] {
  const u = i / N, v = j / N, out = u + v, bub = Math.min(1, 40 * u * v * Math.max(0, 1 - out)), k = 1 - .10 * Math.pow(out, 3) * Math.sin(Math.PI * u / Math.max(1e-6, out));
  const a = SIDE * u * k + .08 * bub * Math.sin(v * 17 + x * 2 + (up ? 1 : 0)), b = (up ? TOP : LOW) * v * k + .09 * bub * Math.sin(u * 15 + x * 3 + (up ? 2 : 0));
  return [x * a, up ? b : -b];
}
const middleOf = (p: Patch): [number, number] => {
  let x = 0, y = 0, n = 0; for (let i = p.i[0]; i <= p.i[1]; i++) for (let j = p.j[0]; j <= p.j[1]; j++) if (i + j <= N) { const at = thread(p.x, p.up, i, j); x += at[0]; y += at[1]; n++; }
  return [x / n, y / n];
};

const chain = (id: string, parent: string, at: readonly V3[], front: V3 = F): Joint[] => at.slice(0, -1).map((head, i) => ({ id: `${id}_0${i + 1}`, parent: i ? `${id}_0${i}` : parent, head, tail: at[i + 1], front }));
const sided = (joints: readonly Joint[]): Joint[] => joints.map(j => ({ ...j, id: `${j.id}_l`, parent: j.parent && /^(cross|corner|johns)_/.test(j.parent) ? `${j.parent}_l` : j.parent }));
const joints: Joint[] = [
  { id: 'kite', parent: null, head: [0, 0, 0], tail: [0, .4, 0], front: F },
  ...chain('stake_up', 'kite', [[0, 0, 0], [0, .85, 0], [0, TOP, 0]]), ...chain('stake_low', 'kite', [[0, 0, 0], [0, -1.15, 0], [0, -2.3, 0], [0, -LOW, 0]]),
  ...bothSides(sided([
    ...chain('cross', 'kite', [[0, 0, 0], [.95, 0, 0], [1.9, 0, 0], [SIDE, 0, 0]]),
    // The cloth: the belly of each quarter, the middle of its outer edge, and the corner at the end of the cross. (They go with the poles, and are moved on from there.)
    { id: 'belly_up', parent: 'kite', head: [.9, .5, 0], tail: [1.3, .7, 0], front: F }, { id: 'belly_low', parent: 'kite', head: [.9, -1.1, 0], tail: [1.3, -1.6, 0], front: F },
    { id: 'edge_up', parent: 'kite', head: [1.35, .8, 0], tail: [1.6, 1.1, 0], front: F }, { id: 'edge_low', parent: 'kite', head: [1.35, -1.6, 0], tail: [1.6, -1.8, 0], front: F },
    ...chain('corner', 'kite', [[1.5, 0, 0], [2.1, 0, 0], [SIDE, 0, 0]]),
    // One leg of the long johns.
    ...chain('johns', 'stake_low_01', [[.2, -1.12, .17], [.27, -2.0, .2], [.33, -2.9, .2], [.38, -3.8, .2]]),
  ])),
  ...chain('tail', 'stake_low_03', Array.from({ length: TAILS + 1 }, (_, i): V3 => [0, -LOW - .04 - i * TAIL, 0])),
  // What comes off it, a patch for a leaf: turned to nothing when it is gone.
  ...TORN.map((p): Joint => { const [x, y] = middleOf(p); return { id: tearId(p.tear!), parent: 'kite', head: [x, y, 0], tail: [x, y + .3, 0], front: F }; }),
];
const sockets: Record<string, Socket> = {
  // Where the four legs of the bridle meet, and where they are tied: over the cross, low on the stake, and to either side.
  knot: { on: 'kite', at: [0, -.35, 3.3], out: F, front: UP },
  bridle_top: { on: 'stake_up_01', at: [0, .72, .1], out: F, front: UP }, bridle_low: { on: 'stake_low_02', at: [0, -1.75, .1], out: F, front: UP },
  bridle_l: { on: 'cross_02_l', at: [1.6, 0, .1], out: F, front: UP }, bridle_r: { on: 'cross_02_r', at: [-1.6, 0, .1], out: F, front: UP },
  foot: { on: 'stake_low_03', at: [0, -LOW, 0], out: DOWN, front: F }, tail_end: { on: `tail_0${TAILS}`, at: [0, -LOW - .04 - TAILS * TAIL, 0], out: DOWN, front: F },
  corner_l: { on: 'corner_02_l', at: [SIDE, 0, 0], out: [1, 0, 0], front: F }, corner_r: { on: 'corner_02_r', at: [-SIDE, 0, 0], out: [-1, 0, 0], front: F },
  ...Object.fromEntries(TORN.map((p): [string, Socket] => { const [x, y] = middleOf(p); return [`tear_0${p.tear}`, { on: tearId(p.tear!), at: [x, y, 0], out: F, front: UP }]; })),
};
/** Origin: where the poles cross. +Z is the side the wire is on, and that the rider sees; +Y the top. */
export const HANK_KITE: RigPlan = {
  id: 'hank kite', budget: 8000, joints, sockets,
  note: 'A big diamond kite on two crossed bamboo poles, sewn of feed sacks and a quilt, with a suit of long johns on the poles and a tail of rag bows. The cloth is seen from both sides, and is weighted to the stake_*, cross_*, belly_*, edge_* and corner_* bones together. A patch that comes off is there twice. As cloth it fills its hole, is weighted as the rest of the cloth is, and is a mesh of its own called tear_01 and so on: that is hidden once it is off. As a scrap it is all of it on the leaf tear_01_vol, which is nothing until then, and that is what flies away.',
};

const _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _e = new THREE.Euler();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();

/** How it hangs in the wind, for one step. */
interface Wind {
  /** Seconds, for what flutters; and how far the legs of the long johns have got in their dance (rad). */
  t: number; beat: number;
  /** How hard it is pulled (about .6 as it flies, past 1 when he swings hard, 0 cut loose), and how much of the wind it spills (0..1). */
  load: number; luff: number;
  /** Which way it is going across the field (m/s), for what trails after it; and how much the long johns kick. */
  side: number; kick: number;
}

export class HankKiteRig extends SkinRig {
  /** Each corner's cloth: 0 on its pole, 1 flying loose. */
  readonly loose = { l: 0, r: 0 };
  /** Each patch: how long it has been off (s), or not at all (-1). Where it is by then is in `flown`. */
  readonly off: number[] = TORN.map(() => -1);
  readonly flown: { p: THREE.Vector3; v: THREE.Vector3; spin: THREE.Vector3; q: THREE.Quaternion }[] = TORN.map(() => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), spin: new THREE.Vector3(), q: new THREE.Quaternion() }));
  /** The patches as cloth, in a finished model: put away one by one as they come off. */
  private readonly sewn: THREE.Object3D[][] = TORN.map(() => []); private looked = false;
  /** Every bone in the kite's own space, and what has become of its surroundings since rest. */
  private readonly now: THREE.Matrix4[] = []; private readonly since: THREE.Matrix4[] = []; private readonly inverse = this.bindInverses(); private readonly up: number[] = [];

  /** How much of a storm there is behind it (0..1). There is more light let through its cloth then; and what is all but white on it (the long johns) would be the brightest thing in the sky, and be taken for somebody: so there is a third less of that. */
  private readonly dim = { value: 0 }; set storm(k: number) { this.dim.value = k; this.fill.set(lerp(.24, .56, k), lerp(0, .2, k)); }
  override fit<M extends THREE.Material>(m: M): M {
    super.fit(m); const before = m.onBeforeCompile, key = m.customProgramCacheKey(), { dim } = this;
    m.onBeforeCompile = (shader, renderer) => { before.call(m, shader, renderer); shader.uniforms.uDim = dim; shader.fragmentShader = shader.fragmentShader.replace('uniform vec4 uFlash;', 'uniform vec4 uFlash; uniform float uDim;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 1. - uDim * .42 * smoothstep(.4, .58, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)));'); };
    m.customProgramCacheKey = () => `${key} dim`; return m;
  }

  constructor() {
    super(HANK_KITE); this.over = true;
    for (const j of joints) { this.now.push(new THREE.Matrix4()); this.since.push(new THREE.Matrix4()); this.up.push(j.parent ? this.at(j.parent) : -1); }
    // (cloth with the sky behind it: some of the light comes through)
    const paint = this.paint(.24); paint.side = THREE.DoubleSide; paint.flatShading = true;
    this.grey(on => {
      // The cloth, all of it on one bone, to be shared out below. (A patch that comes off is there twice: as cloth, until it does, and on a leaf of its own from then on.)
      for (const p of PATCHES) for (const scrap of p.tear ? [false, true] : [false]) for (const color of p.with ? [p.color, p.with] : [p.color]) {
        const g = sheet(p, cell => !p.with || (p.how === 'check' ? ((cell[0] >> 1) + (cell[1] >> 1)) % 2 === 0 : cell[1] % 3 !== 1) === (color === p.color), scrap ? SCRAP : 0); if (g) on(p.tear ? tearId(p.tear) : 'kite').add(g, color);
      }
      for (const x of [1, -1] as const) for (const up of [true, false]) on('kite').add(hem(x, up, .925, .99, .03, .05), TAPE).add(hem(x, up, .99, 1.03, .05, -.02), INK);
      // The poles, a little past the cloth, with their knuckles; and the lashing where they cross.
      const pole = (id: string, a: V3, b: V3, thick: number): void => {
        const dx = b[0] - a[0], dy = b[1] - a[1], long = Math.hypot(dx, dy), rz = -Math.atan2(dx, dy), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
        on(id).tube(thick, thick, long, 6, POLE, { x, y, z: .1, rz }).tube(thick * 1.35, thick * 1.35, .06, 6, 0x5f4427, { x: lerp(a[0], b[0], .72), y: lerp(a[1], b[1], .72), z: .1, rz });
      };
      pole('stake_up_01', [0, 0, 0], [0, .85, 0], .062); pole('stake_up_02', [0, .85, 0], [0, TOP + .22, 0], .055); pole('stake_low_01', [0, 0, 0], [0, -1.15, 0], .064); pole('stake_low_02', [0, -1.15, 0], [0, -2.3, 0], .06); pole('stake_low_03', [0, -2.3, 0], [0, -LOW - .12, 0], .054);
      for (const [s, k] of [['l', 1], ['r', -1]] as const) { pole(`cross_01_${s}`, [0, 0, 0], [k * .95, 0, 0], .06); pole(`cross_02_${s}`, [k * .95, 0, 0], [k * 1.9, 0, 0], .056); pole(`cross_03_${s}`, [k * 1.9, 0, 0], [k * (SIDE + .2), 0, 0], .05); }
      // The long johns: the stake up their back and the cross through both their sleeves. A row of buttons, a patch on the seat of them, and the legs are their own.
      on('stake_low_01').add(suit(), JOHNS, { z: .15 }).block(.3, .34, .05, .012, MUSTARD, { x: -.13, y: -.82, z: .28, rz: .12 });
      for (let i = 0; i < 4; i++) on('stake_low_01').ball(.035, INK, { x: .06, y: -.02 - i * .2, z: .3 }, [6, 4]);
      for (const [s, k] of [['l', 1], ['r', -1]] as const) {
        on(`cross_01_${s}`).tube(.2, .17, .74, 8, JOHNS, { x: k * .6, y: -.02, z: .12, rz: -k * Math.PI / 2, sz: .7 });
        on(`cross_02_${s}`).tube(.17, .13, .5, 8, JOHNS, { x: k * 1.18, y: -.02, z: .12, rz: k * -Math.PI / 2, sz: .7 }).tube(.15, .15, .1, 8, PLUM, { x: k * 1.45, y: -.02, z: .12, rz: Math.PI / 2, sz: .75 });
        on(`johns_01_${s}`).tube(.22, .17, .98, 8, JOHNS, { x: k * .235, y: -1.56, z: .19, sz: .62, rz: k * .08 }); on(`johns_02_${s}`).tube(.17, .15, .96, 8, JOHNS, { x: k * .3, y: -2.45, z: .2, sz: .6, rz: k * .067 });
        on(`johns_03_${s}`).tube(.15, .12, .82, 8, JOHNS, { x: k * .352, y: -3.28, z: .2, sz: .6, rz: k * .055 }).tube(.14, .15, .13, 8, PLUM, { x: k * .378, y: -3.72, z: .2, sz: .66 });
      }
      on('johns_02_l').block(.2, .24, .05, .012, SLATE, { x: .3, y: -2.3, z: .3, rz: -.15 });
      on('kite').ball(.13, ROPE, { z: .12, sz: .8 }, [7, 5]);
      // The tail: a line with a bow of rag at every joint of it.
      for (let i = 0; i < TAILS; i++) {
        const y = -LOW - .04 - i * TAIL, kit = on(`tail_0${i + 1}`), color = [MUSTARD, PLUM, SLATE, CREAM][i % 4], wide = .36 - i * .014; kit.tube(.026, .026, TAIL, 5, ROPE, { y: y - TAIL / 2 });
        for (const k of [1, -1]) kit.tube(.02, wide * .5, wide, 4, color, { x: k * wide * .5, y: y - TAIL * .72, rz: k * Math.PI / 2, sz: .35 }); kit.ball(.06, INK, { y: y - TAIL * .72 }, [6, 4]);
      }
    }, paint);
    this.share();
    this.top = this.placed(0, TOP); this.low = this.placed(0, -LOW); this.belly = [true, false].map(up => this.placed(0, (up ? TOP : -LOW) * .34)); this.out = [1, -1].map(x => this.placed(x * SIDE * .34, 0));
    this.holes = MIDDLES.map(([x, y]) => [this.placed(x, y), this.placed(x + .3, y), this.placed(x, y + .3)]);
  }
  /** The places that are asked after at every step. */
  private readonly top: Place; private readonly low: Place; private readonly belly: readonly Place[]; private readonly out: readonly Place[]; readonly holes: readonly (readonly Place[])[];
  /** What a finished kite has as meshes of its own: each patch as cloth, and where in the grey box it is. */
  pieces(): readonly Piece[] { return TORN.map((p, n) => { const lot = TORN.length - n; return { name: `tear_0${p.tear}`, from: this.upTo[lot - 1], count: this.upTo[lot] - this.upTo[lot - 1] }; }); }

  /** The cloth of what has come off is not drawn: it is last in the list, and the list is cut short. */
  private sorted(): void {
    const g = this.proxy!.geometry, at = g.getAttribute('position'), bone = g.getAttribute('skinIndex'), lots: number[][] = Array.from({ length: TORN.length + 1 }, () => []), leaf = new Map(TORN.map((p, n) => [this.at(tearId(p.tear!)), n]));
    for (let i = 0; i < at.count; i += 3) { const n = leaf.get(bone.getX(i)), cloth = n !== undefined && Math.abs(at.getZ(i)) < SCRAP / 2; (cloth ? lots[TORN.length - n] : lots[0]).push(i, i + 1, i + 2); if (cloth) for (let k = 0; k < 3; k++) this.cloth.add(i + k); }
    g.setIndex(lots.flat()); let n = 0; this.upTo = lots.map(lot => n += lot.length);
  }
  private readonly cloth = new Set<number>(); private upTo: number[] = [];
  /** What was drawn on the kite as a whole is cloth, and goes with the poles, its belly and its edge, by where on it it is. */
  private share(): void {
    this.sorted();
    const g = this.proxy!.geometry, at = g.getAttribute('position'), index = g.getAttribute('skinIndex') as THREE.BufferAttribute, weight = g.getAttribute('skinWeight') as THREE.BufferAttribute, whole = this.at('kite');
    for (let i = 0; i < at.count; i++) {
      if (index.getX(i) !== whole && !this.cloth.has(i)) continue;
      const w = goesWith(at.getX(i), at.getY(i)); for (let k = 0; k < 4; k++) { index.setComponent(i, k, w[k] ? this.at(w[k][0]) : 0); weight.setComponent(i, k, w[k] ? w[k][1] : 0); }
    }
  }

  private turn(id: string, x: number, y = 0, z = 0): void { const i = this.at(id); this.bones[i].quaternion.copy(this.rest[i].q).multiply(_q.setFromEuler(_e.set(x, y, z))); }
  private shift(id: string, x: number, y: number, z: number): void { const i = this.at(id), p = this.rest[i].p; this.bones[i].position.set(p.x + x, p.y + y, p.z + z); }
  /** Where every bone is in the kite's own space, from so far down the list. */
  private follow(from = 0): void {
    for (let i = from; i < this.bones.length; i++) { const b = this.bones[i], m = this.now[i].compose(b.position, b.quaternion, b.scale); if (this.up[i] >= 0) m.premultiply(this.now[this.up[i]]); this.since[i].multiplyMatrices(m, this.inverse[i]); }
  }
  /** A place on the cloth, and what it goes with: worked out once. */
  private placed(x: number, y: number): Place { const with_ = goesWith(x, y); return { x, y, bone: with_.map(w => this.at(w[0])), share: with_.map(w => w[1]) }; }
  /** Where one has got to. */
  spot({ x, y, bone, share }: Place, out: THREE.Vector3): THREE.Vector3 { out.set(0, 0, 0); for (let i = 0; i < bone.length; i++) out.addScaledVector(_p.set(x, y, 0).applyMatrix4(this.since[bone[i]]), share[i]); return out; }

  /** Two sticks and a rag, in so much wind. */
  pose(w: Wind): void {
    const { t, load, luff } = w, bow = .05 + .145 * load, ripple = .03 + .17 * luff;
    // The poles bend back from where they are held.
    this.turn('stake_up_01', -bow * .5); this.turn('stake_up_02', -bow * 1.1); this.turn('stake_low_01', -bow * .5); this.turn('stake_low_02', -bow * .9); this.turn('stake_low_03', -bow * 1.2);
    for (const { x, cross } of HALVES) { const q = ripple * .4 * Math.sin(t * 13 + (x > 0 ? 0 : 2.6)); this.turn(cross[0], -bow * .6 + q * .4); this.turn(cross[1], -bow * 1.05 + q); this.turn(cross[2], -bow * 1.35 + q); }
    this.follow();
    // The cloth goes with them, and further.
    const sag = .10 + .30 * clamp(load, 0, 1.3); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const { x, cross, belly, edge } = HALVES[i], h = j ? -LOW : TOP, own = i * 1.9 + j * 2.6;
      this.spot(this.belly[j], _a); this.spot(this.out[i], _b); this.shift(belly[j], 0, 0, _a.z + _b.z - sag - ripple * .9 * (1 + Math.sin(t * 9.5 + own)));
      this.spot(j ? this.low : this.top, _a); _b.set(x * SIDE, 0, 0).applyMatrix4(this.since[this.at(cross[2])]);
      this.shift(edge[j], (_b.x - x * SIDE) * .5, (_a.y - h) * .5, (_a.z + _b.z) * .5 - sag * .55 + ripple * 1.5 * Math.sin(t * 19 + own * 1.7) + .02 * Math.sin(t * 31 + own));
    }
    for (const half of HALVES) this.corner(half, t, load);
    // The long johns kick. (They are told how far they have got and not what the time is: how fast they go changes all along, and times a hundred seconds that would be a leg in another place at every step.)
    for (const { x, johns } of HALVES) {
      const k = x > 0 ? 0 : Math.PI, beat = w.beat + k, much = .16 + .5 * w.kick, lag = clamp(-w.side * .045, -.5, .5) * x;
      this.turn(johns[0], -.10 - much * Math.sin(beat), 0, lag * .6 + .05 * Math.sin(t * 2.3 + k)); this.turn(johns[1], -.08 - much * 1.2 * Math.sin(beat - .9), 0, lag * .7); this.turn(johns[2], -.10 - much * 1.5 * Math.sin(beat - 1.8), 0, lag * .8 + .1 * Math.sin(t * 3.1 + k));
    }
    this.follow();
    // (what is off is a scrap now, and no more cloth: of the grey box, of which that is the end, so much less is drawn; of a finished kite it is put away)
    if (this.dressed && !this.looked) { this.looked = true; for (const o of this.root.children) { const is = /^tear_0(\d)(\.\d+)?$/.exec(o.name), n = is ? TORN.findIndex(p => p.tear === +is[1]) : -1; if (n >= 0) this.sewn[n].push(o); } }
    let whole = TORN.length; for (let n = 0; n < TORN.length; n++) { this.patch(n); const off = this.off[n] >= 0; if (off) whole--; for (const o of this.sewn[n]) o.visible = !off; } this.proxy!.geometry.setDrawRange(0, this.upTo[whole]);
  }
  /** The cloth at the end of the cross: on the pole, or off it and flying from the seam. */
  private corner({ s, x, cross, corner }: Half, t: number, load: number): void {
    const i = this.at(corner), j = i + 1, a = this.bones[i], b = this.bones[j], flap = smooth(this.loose[s]);
    // (held, it goes as the pole goes)
    _m.copy(this.inverse[i]).invert().premultiply(this.since[this.at(cross[1])]).decompose(a.position, a.quaternion, _p);
    _n.copy(this.inverse[j]).invert().premultiply(this.since[this.at(cross[2])]).premultiply(_m.invert()).decompose(b.position, b.quaternion, _p);
    if (flap <= 0) return;
    const wave = t * 15 + (x > 0 ? 0 : 2), deep = 1.05 - .25 * load + .5 * Math.sin(wave), more = .5 + .95 * Math.sin(wave - 1.5);
    _r.setFromEuler(_e.set(.25 * Math.sin(wave * .5), x * deep, -x * (.55 + .2 * Math.sin(wave * .7)))).multiply(this.rest[i].q); a.quaternion.slerp(_r, flap);
    _r.copy(this.rest[j].q).multiply(_q.setFromEuler(_e.set(-more, 0, .3 * Math.sin(wave - .8)))); b.quaternion.slerp(_r, flap);
  }
  /** A patch lies on the cloth where its hole is, and is nothing there but a place, until it is off; then it flies by itself, and is gone. (Dressed or not: a stiff scrap laid over cloth that bends would stand off it.) */
  private patch(n: number): void {
    const b = this.bones[LEAF[n]], off = this.off[n]; if (off < 0) {
      const [at, right, up] = this.holes[n]; this.spot(at, _a); this.spot(right, _b).sub(_a).normalize(); this.spot(up, _c).sub(_a).normalize(); _d.crossVectors(_b, _c).normalize(); _b.crossVectors(_c, _d);
      b.position.copy(_a); b.quaternion.setFromRotationMatrix(_m.makeBasis(_b, _c, _d)); b.scale.setScalar(1e-4); return;
    }
    const f = this.flown[n]; b.position.copy(f.p); b.quaternion.copy(f.q); b.scale.setScalar(Math.max(1e-4, 1 - smooth((off - .9) / .7)));
  }
  /** Where the tail hangs from, and which way each length of it is to run (carriage), given how the kite itself stands there. */
  hangTail(points: Float32Array): void {
    _q.copy(this.root.quaternion).multiply(_r.setFromRotationMatrix(this.now[this.at('stake_low_03')]));
    for (let i = 0; i < TAILS; i++) {
      const k = i * 3, b = this.bones[this.at(`tail_0${i + 1}`)], rest = this.rest[this.at(`tail_0${i + 1}`)].q; _d.set(points[k + 3] - points[k], points[k + 4] - points[k + 1], points[k + 5] - points[k + 2]).normalize();
      _r.copy(_q).invert(); _d.applyQuaternion(_r); _c.set(0, 1, 0).applyQuaternion(rest); b.quaternion.setFromUnitVectors(_c, _d).multiply(rest); _q.multiply(b.quaternion);
    }
  }
}
const MIDDLES = TORN.map(middleOf), LEAF = TORN.map(p => joints.findIndex(j => j.id === tearId(p.tear!)));
/** A place on the cloth at rest, the bones it goes with, and how much with each. */
export interface Place { readonly x: number; readonly y: number; readonly bone: readonly number[]; readonly share: readonly number[] }
/** One side of it, by the names of its bones. */
interface Half { readonly s: 'l' | 'r'; readonly x: 1 | -1; readonly cross: readonly string[]; readonly belly: readonly string[]; readonly edge: readonly string[]; readonly johns: readonly string[]; readonly corner: string }
const HALVES: readonly Half[] = (['l', 'r'] as const).map(s => ({ s, x: s === 'l' ? 1 : -1, cross: [1, 2, 3].map(i => `cross_0${i}_${s}`), belly: [`belly_up_${s}`, `belly_low_${s}`], edge: [`edge_up_${s}`, `edge_low_${s}`], johns: [1, 2, 3].map(i => `johns_0${i}_${s}`), corner: `corner_01_${s}` }));
/** How far in front of the cloth a patch that is off it is drawn, by which the two are told apart. */
const SCRAP = .03;

/** What a place on the cloth goes with: the two poles, by how near it is to either; the belly of its quarter; its edge; and near the end of the cross, the corner. Four of them at the most. */
function goesWith(x: number, y: number): [string, number][] {
  const up = y > 0, s = clamp(Math.abs(y) / (up ? TOP : LOW), 0, 1), t = clamp(Math.abs(x) / SIDE, 0, 1), sum = Math.min(1, s + t), side = x < 0 ? 'r' : 'l', id = up ? 'up' : 'low'; if (sum < .02) return [['kite', 1]];
  const both = 4 * s * t / Math.max(1e-6, (s + t) * (s + t)), corner = smooth((t - .52) / .2), belly = .9 * Math.min(1, 27 * s * t * (1 - sum)), edge = .9 * Math.pow(both, .8) * smooth((sum - .62) / .38) * (1 - belly), rest = 1 - belly - edge;
  const along = Math.abs(y), out = Math.abs(x), stake = up ? along < .85 ? 'stake_up_01' : 'stake_up_02' : along < 1.15 ? 'stake_low_01' : along < 2.3 ? 'stake_low_02' : 'stake_low_03', cross = `cross_0${out < .95 ? 1 : out < 1.9 ? 2 : 3}_${side}`, far = smooth((t - .68) / .16);
  const all: [string, number][] = [[stake, rest * s / (s + t) * (1 - corner)], [cross, rest * t / (s + t) * (1 - corner)], [`belly_${id}_${side}`, belly * (1 - corner)], [`edge_${id}_${side}`, edge * (1 - corner)], [`corner_01_${side}`, corner * (1 - far)], [`corner_02_${side}`, corner * far]];
  const four = all.filter(w => w[1] > .004).sort((a, b) => b[1] - a[1]).slice(0, 4), whole = four.reduce((n, w) => n + w[1], 0); for (const w of four) w[1] /= whole; return four;
}
/** In two of the four quarters what goes out along the poles goes round the other way: there two corners of every triangle change places, so that all the cloth has its face to +Z. */
const facing = (at: number[], x: number, up: boolean): number[] => { if ((x > 0) !== up) for (let i = 3; i < at.length; i += 9) for (let k = i; k < i + 3; k++) [at[k], at[k + 3]] = [at[k + 3], at[k]]; return at; };
/** The cells of a patch that `mine` says yes to. */
function sheet(p: Patch, mine: (cell: readonly [number, number]) => boolean, z: number): THREE.BufferGeometry | null {
  const at: number[] = []; const put = (i: number, j: number): void => { const [x, y] = thread(p.x, p.up, i, j); at.push(x, y, z); };
  for (let i = p.i[0]; i < p.i[1]; i++) for (let j = p.j[0]; j < p.j[1]; j++) {
    if (i + j >= N || !mine([i, j])) continue; put(i, j); put(i + 1, j); put(i, j + 1); if (i + j < N - 1) { put(i + 1, j); put(i + 1, j + 1); put(i, j + 1); }
  }
  return at.length ? flat(facing(at, p.x, p.up)) : null;
}
/** A tape round the outside of it, from so near the middle to so far (1: the edge). The pale one is what tells a kite from a shirt, with a storm behind it and half the cloth gone; there is a dark cord outside of that, for when the sky is as pale. */
function hem(x: number, up: boolean, near: number, far: number, z0: number, z1: number): THREE.BufferGeometry {
  const at: number[] = []; const put = (i: number, k: number, z: number): void => { const [a, b] = thread(x, up, i, N - i); at.push(a * k, b * k, z); };
  for (let i = 0; i < N; i++) { put(i, near, z0); put(i + 1, near, z0); put(i, far, z1); put(i + 1, near, z0); put(i + 1, far, z1); put(i, far, z1); }
  return flat(facing(at, x, up));
}
/** The body of the long johns: a shirt front, round at the sides, from the collar to the fork. */
function suit(): THREE.BufferGeometry {
  const rows: readonly (readonly [number, number])[] = [[.34, .15], [.2, .3], [.02, .42], [-.4, .37], [-.8, .4], [-1.1, .43], [-1.24, .3]], at: number[] = [], COL = 6;
  const put = (r: number, c: number): void => { const [y, w] = rows[r], k = c / COL * 2 - 1; at.push(k * w, y, .15 * (1 - k * k)); };
  for (let r = 0; r < rows.length - 1; r++) for (let c = 0; c < COL; c++) { put(r, c); put(r + 1, c); put(r, c + 1); put(r, c + 1); put(r + 1, c); put(r + 1, c + 1); }
  return flat(at);
}
function flat(at: number[]): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.computeVertexNormals(); return g; }

// ----------------------------------------------------------------------- the wire --

const RINGS = 900, ROUND = 5, RUN = 160;
/** All the wire there is, in one mesh: so many strands, each a run of places with a thickness to it, strung afresh for every picture. Both ends of a strand are closed. */
class Strands {
  readonly mesh: THREE.Mesh; private rings = 0; private len = 0; private readonly run = new Float32Array(RUN * 3);
  private readonly p = new Float32Array(RINGS * ROUND * 3); private readonly n = new Float32Array(RINGS * ROUND * 3); private readonly c = new Float32Array(RINGS * ROUND * 3);
  private readonly t = new THREE.Vector3(); private readonly side = new THREE.Vector3(); private readonly over = new THREE.Vector3(); private readonly color = new THREE.Color();
  constructor(parent: THREE.Object3D) {
    const g = new THREE.BufferGeometry(), index = new Uint16Array((RINGS - 1) * ROUND * 6); let k = 0;
    for (let r = 0; r < RINGS - 1; r++) for (let i = 0; i < ROUND; i++) { const a = r * ROUND + i, b = r * ROUND + (i + 1) % ROUND; index[k++] = a; index[k++] = b; index[k++] = a + ROUND; index[k++] = b; index[k++] = b + ROUND; index[k++] = a + ROUND; }
    g.setIndex(new THREE.BufferAttribute(index, 1)); for (const [name, array] of [['position', this.p], ['normal', this.n], ['color', this.c]] as const) { const at = new THREE.BufferAttribute(array, 3); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, at); }
    // (drawn over the air that is lit, as he and his kite are: it is no good to see him and not what he hangs by)
    this.mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x23282d, transparent: true })); this.mesh.renderOrder = 6; this.mesh.name = 'Wire'; this.mesh.frustumCulled = false; this.mesh.userData.noShadow = true; parent.add(this.mesh);
  }
  begin(): void { this.rings = this.len = 0; }
  put(v: THREE.Vector3): void { if (this.len >= RUN) return; const k = this.len++ * 3; this.run[k] = v.x; this.run[k + 1] = v.y; this.run[k + 2] = v.z; }
  /** That was one strand: so thick, and at its last end so thick. */
  tie(thick: number, color: number, last = thick, bright = 1): void {
    const n = this.len, run = this.run, { t, side, over } = this; this.len = 0; if (n < 2 || this.rings + n + 2 > RINGS) return;
    this.color.set(color).multiplyScalar(bright); side.set(0, 0, 0);
    for (let i = -1; i <= n; i++) {
      const at = clamp(i, 0, n - 1) * 3, a = Math.max(0, Math.min(n - 1, i) - 1) * 3, b = Math.min(n - 1, Math.max(0, i) + 1) * 3; t.set(run[b] - run[a], run[b + 1] - run[a + 1], run[b + 2] - run[a + 2]); if (t.lengthSq() < 1e-12) t.set(0, 1, 0); t.normalize();
      if (i < 0) side.set(Math.abs(t.y) > .8 ? 1 : 0, Math.abs(t.y) > .8 ? 0 : 1, 0);
      side.addScaledVector(t, -side.dot(t)); if (side.lengthSq() < 1e-8) side.set(t.z, t.x, t.y).addScaledVector(t, -(t.z * t.x + t.x * t.y + t.y * t.z)); side.normalize(); over.crossVectors(t, side);
      const r = i < 0 || i === n ? 0 : lerp(thick, last, i / (n - 1)); let o = this.rings++ * ROUND * 3;
      for (let k = 0; k < ROUND; k++, o += 3) {
        const c = COS[k], s = SIN[k], x = side.x * c + over.x * s, y = side.y * c + over.y * s, z = side.z * c + over.z * s;
        this.p[o] = run[at] + x * r; this.p[o + 1] = run[at + 1] + y * r; this.p[o + 2] = run[at + 2] + z * r; this.n[o] = x; this.n[o + 1] = y; this.n[o + 2] = z; this.c[o] = this.color.r; this.c[o + 1] = this.color.g; this.c[o + 2] = this.color.b;
      }
    }
  }
  end(): void {
    const g = this.mesh.geometry; this.mesh.visible = this.rings > 1; g.setDrawRange(0, Math.max(0, this.rings - 1) * ROUND * 6);
    for (const name of ['position', 'normal', 'color']) { const at = g.getAttribute(name) as THREE.BufferAttribute; at.clearUpdateRanges(); at.addUpdateRange(0, this.rings * ROUND * 3); at.needsUpdate = true; }
  }
}
const COS = Array.from({ length: ROUND }, (_, i) => Math.cos(i / ROUND * TAU)), SIN = Array.from({ length: ROUND }, (_, i) => Math.sin(i / ROUND * TAU));

/** A length of something with one end held: a cut wire, the tail of a kite. */
class Whip {
  readonly p: Float32Array; readonly was: Float32Array; private readonly push: Float32Array; on = false; t = 0;
  constructor(readonly count: number, public link: number) { this.p = new Float32Array(count * 3); this.was = new Float32Array(count * 3); this.push = new Float32Array(count * 3); }
  /** Laid straight from here to there (and as far on as it is long), at rest. */
  lay(from: THREE.Vector3, to: THREE.Vector3): void { this.on = true; this.t = 0; _d.copy(to).sub(from); _d.normalize().multiplyScalar(this.link); for (let i = 0; i < this.count; i++) { const k = i * 3; this.p[k] = from.x + _d.x * i; this.p[k + 1] = from.y + _d.y * i; this.p[k + 2] = from.z + _d.z * i; } this.was.set(this.p); this.push.fill(0); }
  /** A jerk (m/s), all of it at the loose end and less and less toward the hand. */
  flick(x: number, y: number, z: number): void { for (let i = 0; i < this.count; i++) { const u = (i / (this.count - 1)) ** 2, k = i * 3; this.push[k] += x * u; this.push[k + 1] += y * u; this.push[k + 2] += z * u; } }
  step(dt: number, hold: THREE.Vector3, ax: number, ay: number, az: number, drag: number, wave: (i: number) => number = still, floor = -1e9): void {
    this.t += dt; const { p, was, push } = this, keep = Math.exp(-drag * dt);
    for (let i = 0; i < this.count; i++) {
      const k = i * 3, side = wave(i); for (let a = 0; a < 3; a++) { const v = (p[k + a] - was[k + a]) * keep + push[k + a] * dt + ((a === 0 ? ax + side : a === 1 ? ay : az)) * dt * dt; was[k + a] = p[k + a]; p[k + a] += v; } if (p[k + 1] < floor) p[k + 1] = floor;
    }
    push.fill(0);
    for (let n = 0; n < 7; n++) { p[0] = hold.x; p[1] = hold.y; p[2] = hold.z;
      for (let i = 1; i < this.count; i++) { const k = i * 3, dx = p[k] - p[k - 3], dy = p[k + 1] - p[k - 2], dz = p[k + 2] - p[k - 1], far = Math.hypot(dx, dy, dz) || 1e-6, by = (far - this.link) / far, near = i > 1 ? .5 : 0; p[k - 3] += dx * by * near; p[k - 2] += dy * by * near; p[k - 1] += dz * by * near; p[k] -= dx * by * (1 - near); p[k + 1] -= dy * by * (1 - near); p[k + 2] -= dz * by * (1 - near); } }
  }
  at(i: number, alpha: number, out: THREE.Vector3): THREE.Vector3 { const k = i * 3; return out.set(lerp(this.was[k], this.p[k], alpha), lerp(this.was[k + 1], this.p[k + 1], alpha), lerp(this.was[k + 2], this.p[k + 2], alpha)); }
}
const still = (): number => 0;

// ------------------------------------------------------------------- what it goes round --

const BANDS = 11, BAND0 = 1.05, WAYS = 16;
const MASS: Readonly<Record<string, number>> = { pelvis_vol: 1.3, belly_vol: 1.55, chest_vol: 1.92 };
interface Limb { shoulder: THREE.Bone; elbow: THREE.Bone; hand: THREE.Bone; tip: THREE.Bone; upper: THREE.Bone; lower: THREE.Bone; thick: readonly [number, number]; at: { x: Float32Array; y: Float32Array; z: Float32Array }[] }

/** Hank, as something to wind wire round: how big round he is at every height, taken off his own grey box, so that the wire lies on him whatever he is made of and however much of it has come out;
 * and his arms with him if they are at his sides. A turn of wire is drawn tight, so what it goes round is what a band would go round. */
class Girth {
  private readonly soft = new Float32Array(BANDS * WAYS); private readonly hard = new Float32Array(BANDS * WAYS);
  private readonly inverse: THREE.Matrix4[]; private readonly low = new THREE.Matrix4(); private readonly high = new THREE.Matrix4(); private readonly back = [new THREE.Matrix4(), new THREE.Matrix4()];
  private readonly arms: Limb[]; private readonly mass: THREE.Bone[]; private readonly calves: THREE.Bone[]; private readonly feet: THREE.Bone[]; private readonly calf: number; private readonly calfVol: THREE.Bone[];
  private readonly knee = [new THREE.Vector3(), new THREE.Vector3()]; private readonly ankle = [new THREE.Vector3(), new THREE.Vector3()];
  private hx = 0; private hz = 0;

  constructor(private readonly rig: SkinRig) {
    this.inverse = rig.bindInverses(); this.mass = Object.keys(MASS).map(id => rig.bone(id)); this.soft.fill(0); this.hard.fill(.05);
    const at = rig.proxy?.geometry.getAttribute('position'), index = rig.proxy?.geometry.getAttribute('skinIndex'), far: Record<string, number[]> = {}, joint = rig.plan.joints;
    for (let i = 0; at && index && i < at.count; i++) {
      const j = joint[index.getX(i)], id = j.id, x = at.getX(i), y = at.getY(i), z = at.getZ(i), soft = id in MASS; const limb = /^(upperarm|lowerarm|calf)(_vol|_twist)?_l$/.exec(id);
      if (limb) { const whole = joint[rig.at(`${limb[1]}_l`)]; _a.fromArray(whole.head); _b.fromArray(whole.tail).sub(_a).normalize(); _c.set(x, y, z).sub(_a); (far[limb[1]] ??= []).push(_c.addScaledVector(_b, -_c.dot(_b)).length()); continue; }
      if (!soft && !/^(pelvis|spine_0[123]|stake)$/.test(id) || Math.abs(x) > .42) continue;
      for (let b = 0; b < BANDS; b++) if (Math.abs(y - BAND0 - b * .1) < .085) for (let w = 0; w < WAYS; w++) { const a = w / WAYS * TAU, list = soft ? this.soft : this.hard; list[b * WAYS + w] = Math.max(list[b * WAYS + w], x * Math.cos(a) + z * Math.sin(a)); }
    }
    const thick = (id: string, other: number): number => { const list = far[id]?.sort((a, b) => a - b); return list?.length ? clamp(list[Math.floor(list.length * .8)], .05, .15) : other; };
    // (nothing drawn at some height, or nothing at all: he is as big round there as a man in a coat)
    for (let i = 0; i < this.soft.length; i++) if (this.soft[i] < .06) { const a = (i % WAYS) / WAYS * TAU; this.soft[i] = Math.hypot(.24 * Math.cos(a), .18 * Math.sin(a)); }
    this.arms = (['l', 'r'] as const).map(s => ({ shoulder: rig.bone(`upperarm_${s}`), elbow: rig.bone(`lowerarm_${s}`), hand: rig.bone(`hand_${s}`), tip: rig.bone(`fingers_01_${s}`), upper: rig.bone(`upperarm_vol_${s}`), lower: rig.bone(`lowerarm_vol_${s}`), thick: [thick('upperarm', .1), thick('lowerarm', .09)], at: [0, 1].map(() => ({ x: new Float32Array(4), y: new Float32Array(4), z: new Float32Array(4) })) }));
    this.calves = ['calf_l', 'calf_r'].map(id => rig.bone(id)); this.feet = ['foot_l', 'foot_r'].map(id => rig.bone(id)); this.calfVol = ['calf_vol_l', 'calf_vol_r'].map(id => rig.bone(id)); this.calf = thick('calf', .11);
  }

  /** As he is drawn now (his bones having been put there), in the space `into` takes the world to. */
  look(into: THREE.Matrix4): void {
    const { rig } = this; this.low.multiplyMatrices(rig.bone('pelvis').matrixWorld, this.inverse[rig.at('pelvis')]).premultiply(into); this.high.multiplyMatrices(rig.bone('spine_03').matrixWorld, this.inverse[rig.at('spine_03')]).premultiply(into);
    this.back[0].copy(this.low).invert(); this.back[1].copy(this.high).invert();
    for (const arm of this.arms) for (let f = 0; f < 2; f++) [arm.shoulder, arm.elbow, arm.hand, arm.tip].forEach((bone, i) => { _a.setFromMatrixPosition(bone.matrixWorld).applyMatrix4(into).applyMatrix4(this.back[f]); const at = arm.at[f]; at.x[i] = _a.x; at.y[i] = _a.y; at.z[i] = _a.z; });
    for (let i = 0; i < 2; i++) { this.knee[i].setFromMatrixPosition(this.calves[i].matrixWorld).applyMatrix4(into); this.ankle[i].setFromMatrixPosition(this.feet[i].matrixWorld).applyMatrix4(into); }
  }
  /** Which way he faces (rad about the upright, 0 to +z). */
  facing(): number { _a.set(0, 0, 1).transformDirection(this.high); return Math.atan2(_a.x, _a.z); }
  /** How full he still is at a height (0..1). */
  private full(y: number): number { const i = y < 1.55 ? 0 : 1, a = this.mass[i].scale, b = this.mass[i + 1].scale; return lerp(a.x + a.z, b.x + b.z, i ? clamp((y - 1.55) / .37, 0, 1) : clamp((y - 1.3) / .25, 0, 1)) / 2; }
  private band(b: number, way: number, k: number, full: number): number { const i = b * WAYS + way, j = i + WAYS; return Math.max(lerp(this.soft[i], this.soft[j], k) * full, lerp(this.hard[i], this.hard[j], k)); }
  /** The furthest he goes in one direction at one height: sets hx, hz. `f`: as his hips go, or as his shoulders do. */
  private reach(f: 0 | 1, y: number, c: number, s: number): void {
    const b = clamp((y - BAND0) / .1, 0, BANDS - 1.001), b0 = Math.floor(b), kb = b - b0, w = ((Math.atan2(s, c) / TAU + 1) % 1) * WAYS, w0 = Math.floor(w) % WAYS, w1 = (w0 + 1) % WAYS, kw = w - Math.floor(w), full = this.full(y);
    const h0 = this.band(b0, w0, kb, full), h1 = this.band(b0, w1, kb, full), h = lerp(h0, h1, kw), turn = clamp((h1 - h0) / (TAU / WAYS), -.12, .12); let best = h, x = h * c - turn * s, z = h * s + turn * c; const x0 = x, z0 = z;
    for (const arm of this.arms) {
      const at = arm.at[f]; for (let i = 0; i < 3; i++) {
        const a = at.y[i], e = at.y[i + 1]; if ((y - a) * (y - e) > 0 || Math.abs(e - a) < 1e-4) continue; const k = (y - a) / (e - a), ax = lerp(at.x[i], at.x[i + 1], k), az = lerp(at.z[i], at.z[i + 1], k), bone = i ? arm.lower : arm.upper, r = arm.thick[i ? 1 : 0] * clamp((bone.scale.x + bone.scale.z) / 2, .3, 1.3);
        // (an arm that is held out is not in it)
        const held = 1 - smooth((Math.hypot(ax, az) - .5) / .25); if (held <= 0) continue; const v = lerp(h, ax * c + az * s + r, held); if (v > best) { best = v; x = lerp(x0, ax + r * c, held); z = lerp(z0, az + r * s, held); }
      }
    }
    this.hx = x; this.hz = z;
  }
  /** A place on the band round him at a height (of him at rest), at an angle about his own upright (0 to his left, a quarter to his front), and so far off him. */
  round(y: number, angle: number, off: number, out: THREE.Vector3): THREE.Vector3 {
    const c = Math.cos(angle), s = Math.sin(angle), k = smooth((y - 1.35) / .5); out.set(0, 0, 0);
    if (k < 1) { this.reach(0, y, c, s); out.addScaledVector(_p.set(this.hx + c * off, y, this.hz + s * off).applyMatrix4(this.low), 1 - k); }
    if (k > 0) { this.reach(1, y, c, s); out.addScaledVector(_p.set(this.hx + c * off, y, this.hz + s * off).applyMatrix4(this.high), k); }
    return out;
  }
  /** ...and round both his shins, 0 at the knees and 1 at the ankles. */
  shins(down: number, angle: number, off: number, out: THREE.Vector3): THREE.Vector3 {
    const { knee, ankle } = this; _a.copy(knee[0]).lerp(ankle[0], down); _b.copy(knee[1]).lerp(ankle[1], down); _c.copy(knee[0]).add(knee[1]).sub(ankle[0]).sub(ankle[1]).normalize();
    _d.copy(_a).sub(_b); _d.addScaledVector(_c, -_d.dot(_c)); if (_d.lengthSq() < 1e-6) _d.set(1, 0, 0); const half = Math.min(.4, _d.length() / 2); _d.normalize(); _p.crossVectors(_d, _c); const c = Math.cos(angle), s = Math.sin(angle), r = this.calf * clamp((this.calfVol[0].scale.x + this.calfVol[1].scale.x) / 2, .35, 1.3) + off;
    // (his heels are hardly ever just level: along him by as much as they are not)
    out.copy(_a).add(_b).multiplyScalar(.5); return out.addScaledVector(_d, (c >= 0 ? half : -half) + c * r).addScaledVector(_p, s * r);
  }
}

// --------------------------------------------------------------------------- the part --

const STEEL = 0x828b94, COIL = 0xd3dae0, BRIGHT = 0xffffff;
/** How thick the wire is drawn on its way to him, and on him (half, m). */
const THIN = .02, THICK = .03;
/** One turn of it on him to the next (m), and where at his hips they begin. */
const PITCH = .13, HIPS = 1.17;
/** How far over his shoulders the twist begins: over his hat. */
const OVER_HAT = 1.12;
/** Where on him the rider's wire goes with each time over the top: his arms first, and then the rest of him, up to his chin. (No `at`: round his shins.) So many turns of it to each. */
const LASHES = [{ at: 1.5, up: .12, tilt: .08, way: .4 }, { at: 1.26, up: .1, tilt: -.12, way: 1.2 }, { at: 1.78, up: .11, tilt: .1, way: 2.6 }, { at: 0, up: 0, tilt: 0, way: 0 }, { at: 1.6, up: .13, tilt: -.3, way: .9 }] as const;
const LASH = .24, LAPS = 3.15;
/** The rider's four lines as they lie beside each other, from the left of the picture to the right: that is how they are cut. And where each is made fast to his canopy (as that is drawn: the two outer ones at its tips, the two inner ones at a knot of its bridle). */
const ACROSS = [0, 2, 3, 1] as const, MOUNTS = [kiteCanopyPoint(KITE_ATTACHMENT_SITES[0].point), kiteCanopyPoint(KITE_ATTACHMENT_SITES[5].point), new THREE.Vector3(-1.95, -.35, 4.6), new THREE.Vector3(1.9, -.35, 4.6)] as const;
/** What the rider's lines look like, for the ends of them; how long after they are cut Hank has them, and how long that takes (s). */
const LINE = 0xe7d9b8, GRABS = .15, GRAB = .16;
/** Where the knot is, from his belt (m): while he hangs over the middle of the road, x being to whichever side it is; and as it is about to be cut loose, where that can be seen. */
const BERTH = { x: 12.6, y: 7.8, z: -6, give: .34 } as const, CUT = { x: 14.5, y: 4.4, z: -6.5 } as const;
/** Seconds till a kite that is cut loose is out of the picture. */
const AWAY = 2.8;

/** A number that is sprung, and what it was a step ago. */
class Sprung {
  v = 0; was = 0; constructor(public x = 0) { this.was = x; }
  set(x: number): void { this.x = this.was = x; this.v = 0; }
  to(want: number, rate: number, ease: number, dt: number): void { this.was = this.x; this.v += (rate * rate * (want - this.x) - 2 * ease * rate * this.v) * dt; this.x += this.v * dt; }
  at(alpha: number): number { return lerp(this.was, this.x, alpha); }
}

export class HankKite implements Part {
  readonly rig = new HankKiteRig();
  /** What the rider's own four lines run to when it is not his canopy any more (world), in the order the kite strings them: left and right steering, left and right load. As they are cut that is so far as they are straight; and then it is Hank's two
   * fists, and later on, when those are tied to his sides, two of them are at his belt. */
  readonly ends: readonly THREE.Vector3[] = [0, 1, 2, 3].map(() => new THREE.Vector3());
  private readonly strands: Strands; private readonly girth: Girth; private readonly dice = new Dice(0x71e);
  private readonly tail = new Whip(TAILS + 1, TAIL);
  /** What is left of his own wire when it is cut: on the kite, and on him; and what the rider lets go of. */
  private readonly cut = [0, 1, 2, 3].map(() => ({ hand: new Whip(12, .3), sail: new Whip(12, .3), t: 99 })); private canopy: KiteSail | null = null; private readonly fists = [0, 1, 2, 3].map(() => new THREE.Vector3()); /** Where his kite was last told that they end (carriage): the rest of each goes on from there. */ private readonly told = [0, 1, 2, 3].map(() => new THREE.Vector3());
  private readonly above = new Whip(12, .24); private readonly below = new Whip(12, .24); private readonly after = new Whip(18, .27);

  private fight: HankFight | null = null; private time = 0;
  /** The kite: how fast it goes; how it is tipped, swung round and leant over; and how hard it is pulled. */
  private readonly v = new THREE.Vector3(); private readonly pitch = new Sprung(); private readonly yaw = new Sprung(); private readonly roll = new Sprung(); private readonly load = new Sprung(.6);
  /** Its knot, as drawn (carriage); and how far over the wire was a step ago. */
  private readonly knot = new THREE.Vector3(); private leanWas = 0;
  /** How much he is towed along behind it, as against hung under it; how far it stands to one side, to be cut loose; how many handfuls it has shown; and for how long it has been cut loose (-1: it has not). */
  private tow = 1; private aside = 0; private shown = 0; private adrift = -1;
  /** Hung over the middle of the road, where the rider's kite is, his own stands off to one side: how far it is there, and which side that is; and how far it is let down for one who hangs so high that it would be out of the picture. And how much of a storm there is behind it. */
  private off = 0; private berth: 1 | -1 = 1; private high = 0; private storm = 0; /** How far up it has gone, to have him out of the picture (m); and how far out what he comes down in is to hang. */ private lift = 0; private under = 0;
  /** The turns on him, as drawn; how far they have sprung off him; how hard they are let off. */
  private readonly wound = new Sprung(); private burst = 0; private burstWas = 0; private from = 0; private winding = 0;
  /** The wire: how it is plucked, and how slack. */
  private readonly twang = new Sprung(); private readonly slack = new Sprung(.1);
  /** What it runs down to is the tyre he comes to sit in, and not his back: the one strand as soon as there is a tyre to be held up, the other when he is in it. And that tyre, once it has been looked for. */
  private swings = false; private seated = false; private tyre: THREE.Object3D | null | undefined;
  /** Seconds since each lash was laid on (99: it is not), since he became the kite, and how loose it all hangs. */
  private readonly lash: number[] = LASHES.map(() => 99); private held = 99; private readonly loose = new Sprung(); private readonly bite = new Sprung();
  /** The rider's left hand line goes to his right cuff, when he faces him. */
  private crossed = true;
  private readonly into = new THREE.Matrix4(); private readonly bar = new THREE.Vector3();
  private readonly w: Wind = { t: 0, beat: 0, load: .6, luff: .1, side: 0, kick: 0 };
  private readonly t1 = new THREE.Vector3(); private readonly t2 = new THREE.Vector3(); private readonly t3 = new THREE.Vector3(); private readonly t4 = new THREE.Vector3(); private readonly t5 = new THREE.Vector3(); private readonly q1 = new THREE.Quaternion();

  constructor(private readonly stage: Stage, private readonly hank: HankActor) {
    stage.carriage.add(this.rig.root); this.strands = new Strands(stage.carriage); this.girth = new Girth(hank.rig);
  }

  // -------------------------------------------------------------------- lifecycle --

  reset(fight: HankFight): void {
    this.fight = fight; this.time = 0; this.dice.reset(0x71e + fight.stop * 31); this.tow = 1; this.aside = 0; this.adrift = fight.cut ? AWAY : -1; this.shown = fight.lost; this.leanWas = fight.hank.lean; this.v.set(0, 0, 0); this.off = this.high = this.lift = this.w.beat = this.w.side = this.w.kick = 0; this.berth = fight.hank.x < 0 ? -1 : 1; this.storm = fight.stop >= 2 ? 1 : 0; this.light();
    this.pitch.set(.55); this.yaw.set(0); this.roll.set(0); this.load.set(.7); this.wound.set(0); this.burst = this.burstWas = this.from = this.winding = 0; this.twang.set(0); this.slack.set(.1); this.swings = this.seated = false; this.loose.set(0); this.bite.set(0); this.lash.fill(99); this.held = fight.cut ? 9 : 99; for (const c of this.cut) { c.t = 99; c.hand.on = c.sail.on = false; }
    this.above.on = this.below.on = this.after.on = false; TORN.forEach((p, i) => { this.rig.off[i] = p.tear! <= fight.lost ? 9 : -1; }); for (const s of ['l', 'r'] as const) this.rig.loose[s] = CORNERS[s] <= fight.lost ? 1 : 0;
    // (it has been flying for a while: its tail has had time to hang)
    this.rig.cut(); this.rig.toRest(); this.rig.root.visible = !fight.cut; this.want(fight, _d); this.rig.root.position.copy(this.stand(_d, this.t1)); this.poseRig(0);
    this.rig.socket('foot', this.t1).applyMatrix4(this.inward()); this.tail.lay(this.t1, this.t2.copy(this.t1).add(_a.set(0, -1, -.6))); for (let i = 0; i < 50; i++) this.blowTail(1 / 60); this.rig.hangTail(this.tail.p); this.rig.cut(); this.rig.keep();
  }

  /** The world into the carriage, as of the last time that was put anywhere. */
  private inward(): THREE.Matrix4 { return this.into.copy(this.stage.carriage.matrixWorld).invert(); }
  /** Where his kite's knot should be: over the point the rules have him swing from; or, towed along the road, ahead of him, above, and out over the wheat. */
  private want(fight: HankFight, out: THREE.Vector3): THREE.Vector3 {
    // (over the tyre that he comes down in it is over where that is to hang, and not on its way there with the rules)
    const h = fight.hank, side = h.x < 0 ? -1 : 1; out.set((fight.act === 'tyre' && fight.actT < .5 ? this.under : h.x) - h.wire * Math.sin(h.lean), h.y + h.wire * Math.cos(h.lean), h.z);
    // (he may hang so high that it would be over the top of the picture: then he is hauled up short, and it stands to the inside of him, so that there is sky behind where he is to be hit)
    out.x -= side * .9 * this.high; out.y -= .8 * this.high;
    // (the rider's own is drawn to the other side as he swings, and this gives way to it by as much)
    // (in a narrow picture there is less of a side to go to)
    const narrow = 1 - smooth((this.stage.aspect - .6) / .8), in_ = 1 - .36 * narrow;
    out.lerp(_c.set(h.x + this.berth * BERTH.x * in_ - this.stage.rider.x * BERTH.give * in_, h.y + BERTH.y, h.z + BERTH.z), smooth(this.off)).lerp(_c.set(h.x + CUT.x * (1 - .5 * narrow), h.y + CUT.y, h.z + CUT.z), smooth(this.aside));
    return out.lerp(_c.set(h.x + side * lerp(1.5, -2.2, narrow), h.y + 6.0, h.z - 5.0), smooth(this.tow));
  }
  /** ...and where the poles cross, for the knot to be there. */
  private stand(knot: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 { this.q1.setFromEuler(_e.set(this.pitch.x, this.yaw.x, this.roll.x, 'ZYX')); _e.order = 'XYZ'; return out.set(0, -.35, 3.3).applyQuaternion(this.q1).negate().add(knot); }
  /** With cloud behind it the cloth would be a dark thing on a dark thing. */
  private light(): void { this.rig.storm = this.storm; }
  private poseRig(dt: number): void { const w = this.w; w.t = this.time; w.beat = (w.beat + dt * (5.2 + 3 * w.kick)) % TAU; w.load = Math.max(-.2, this.load.x); w.luff = clamp(1.05 - this.load.x * 1.5, 0, 1); w.side += (this.v.x - w.side) * Math.min(1, dt * 9); this.rig.root.quaternion.copy(this.q1); this.rig.pose(w); }
  private blowTail(dt: number): void { const t = this.time; this.tail.step(dt, this.t1, 0, -8.5, -7 - 2 * this.load.x, 1.1, i => i * .9 * Math.sin(t * 5.4 - i * .85) + Math.sin(t * 2.1) * 1.2); }

  step(dt: number, fight: HankFight, notes: readonly Note[]): void {
    this.fight = fight; this.time += dt; const h = fight.hank, act = fight.act, rig = this.rig, root = rig.root; rig.recall();
    for (const note of notes) this.hear(note);
    if (fight.lost > this.shown && this.adrift < 0) while (this.shown < fight.lost) this.tear(++this.shown);

    // ---- the wire ----
    const spun = act === 'wind' || act === 'wound'; if (spun) { this.winding = (h.wound - this.wound.x) / Math.max(1e-3, dt); this.wound.was = this.wound.x; this.wound.x = h.wound; this.from = h.wound; this.burstWas = this.burst; this.burst = 0; }
    else {
      // (booted out of it: what was still round him springs open, and is gone up the line before he is)
      this.winding = 0; this.wound.was = this.wound.x; this.burstWas = this.burst; if (this.wound.x > 0) { this.burst = Math.min(1, this.burst + dt / .34); this.wound.x = this.from * (1 - smooth((this.burst - .25) / .75)); if (this.burst >= 1) this.wound.x = 0; } else this.burst = 0;
    }
    // (it sings until there is his whole weight on it)
    this.twang.to(0, 46, act === 'reap' ? .6 : .085, dt); const lean = (h.lean - this.leanWas) / Math.max(1e-3, dt); this.leanWas = h.lean; const free = act === 'struck' && fight.actT < .7;
    this.slack.to(act === 'wound' ? .34 : free ? .5 : act === 'ride' || act === 'reap' || act === 'draw' ? .02 : .12, 11, .5, dt); const swings = act === 'tyre' || act === 'boing', seated = swings; if (swings !== this.swings || seated !== this.seated) this.twang.v += 9; this.swings = swings; this.seated = seated;

    // ---- the kite ----
    this.aside += ((act === 'cut' ? 1 : 0) - this.aside) * follow(6, dt);
    const board = act === 'ride' || act === 'post' || act === 'notice' || act === 'cheer'; this.tow += ((board && h.y < 3.4 ? 1 : 0) - this.tow) * follow(3.2, dt);
    const mid = act !== 'cut' && act !== 'tyre' && h.y > 3.4 ? smooth((-2.5 - h.z) / 2) * (1 - smooth((Math.abs(h.x) - 4.8) / 2)) : 0; if (mid > .5 && this.off < .12) { const at = root.position.x; this.berth = Math.abs(at) > 1 ? at < 0 ? -1 : 1 : fight.side > 0 ? -1 : 1; } this.off += (mid - this.off) * follow(3.6, dt);
    this.high += (smooth((h.y + h.wire - 12.2) / 2.4) * smooth((h.z + 4.5) / 2) - this.high) * follow(6, dt);
    if (this.storm !== (fight.stop >= 2 ? 1 : 0)) { this.storm = clamp(this.storm + (fight.stop >= 2 ? dt : -dt) / 4, 0, 1); this.light(); }
    const base = act === 'wound' ? lerp(.55, .16, clamp(h.wound / 5, 0, 1)) : act === 'wind' ? .35 : act === 'struck' ? .35 : act === 'cheer' ? .5 : act === 'ride' ? .78 : act === 'cut' ? 1 : .6; this.load.to(base + Math.min(1.1, lean * lean * .12), 12, .42, dt);
    for (let i = 0; i < this.lash.length; i++) if (this.lash[i] < 90) this.lash[i] += dt; if (this.held < 90) this.held += dt;
    if (this.adrift < 0) {
      const wag = act === 'cheer' || act === 'gloat' ? .34 * Math.sin(this.time * 11) : 0, idle = this.time;
      const { high } = this;
      this.pitch.to(lerp(.56, .36, high) - .16 * (this.load.x - .6) + .05 * Math.sin(idle * 1.7) + this.v.y * .02, 7, .45, dt); this.yaw.to(clamp(h.x / 5, -1, 1) * -.14 * high + clamp(-this.v.x * lerp(.035, .015, high), -.4, .4) + .06 * Math.sin(idle * 1.1) + (act === 'wound' ? .22 * Math.sin(idle * 8.5) * clamp(h.wound / 3, .3, 1) : 0), 7, .4, dt); this.roll.to(clamp(h.lean, -1.2, 1.2) * .45 - clamp(this.v.x * .012, -.2, .2) + .05 * Math.sin(idle * 1.3) + wag, 7.5, .38, dt);
      // It hangs on a spring from where it ought to be: late on the way there, past it, and back. Pulled hard it gives a little; let go slack it sinks.
      this.want(fight, _d); this.lift += ((this.hank.aloft > 0 ? 17 : 0) - this.lift) * follow(this.hank.aloft > 0 ? 9 : 6, dt); _d.y += this.lift; _d.x += .22 * Math.sin(idle * .9); _d.y += .16 * Math.sin(idle * 1.9) - 1.3 * clamp(.45 - this.load.x, 0, .5); const pull = clamp(this.load.x - .75, 0, 1) * .55; _a.set(h.x, h.y, h.z).sub(_d).normalize(); _d.addScaledVector(_a, pull);
      const at = this.stand(_d, this.t2).sub(root.position), rate = 10.5; this.v.addScaledVector(at, rate * rate * dt).multiplyScalar(Math.exp(-2 * (.46 + .5 * Math.min(1, this.lift)) * rate * dt)).clampLength(0, 36); root.position.addScaledVector(this.v, dt);
    } else if (this.adrift < AWAY) this.sail(dt, root); this.w.kick += ((act === 'struck' ? 1 : act === 'cheer' ? .8 : this.adrift >= 0 ? 1 : clamp(Math.abs(this.v.x) * .05, 0, .5)) - this.w.kick) * follow(6, dt);
    root.visible = this.adrift < AWAY; if (root.visible) {
      this.flyOff(dt); this.poseRig(dt); root.updateMatrixWorld(true); rig.socket('foot', this.t1).applyMatrix4(this.inward()); this.blowTail(dt); rig.hangTail(this.tail.p);
    }
    rig.keep();

    // ---- what is cut, and what is let go ----
    if (this.above.on) { rig.socket('knot', this.t1).applyMatrix4(this.inward()); this.above.step(dt, this.t1, 0, -14, -4, .6); if (this.adrift >= AWAY) this.above.on = false; }
    if (this.below.on) { this.hank.rig.socket('wire', this.t1).applyMatrix4(this.inward()); this.below.link = .2 * (1 - smooth((this.below.t - .55) / .4)); this.below.step(dt, this.t1, 0, -20, 2, .5); if (this.below.t > .95) this.below.on = false; }
    if (this.after.on) { this.hank.rig.socket('reel', this.t1).applyMatrix4(this.inward()); this.after.step(dt, this.t1, 0, -16, 0, act === 'pole' ? 2.6 : .7, still, .05); }
    for (const [i, c] of this.cut.entries()) {
      if (c.t > 90) continue; c.t += dt; if (c.hand.on) { c.hand.step(dt, this.hold(i, this.t1), 0, -17, 3, .9); if (this.held < 90 && this.held > GRABS + GRAB) c.hand.on = false; }
      if (c.sail.on) { c.sail.step(dt, this.mount(i, this.t1), 0, -15, 2, .8); if (c.t > 1.5 || this.canopy && !this.canopy.shown) c.sail.on = false; }
    }
    // ---- on him ----
    this.loose.to(act === 'pole' ? 1 : 0, 9, .28, dt); this.bite.to(fight.bound, 14, .5, dt);
    const r = fight.rider, reach = (fight.line.rope ?? ROPE_LONG) - 1.2; this.bar.set(reach * Math.sin(r.angle), PIVOT_Y - reach * Math.cos(r.angle), -.4);
    // (his cuffs are told apart once, as he is caught hold of: the lines do not change hands after that)
    if (!fight.laps && !fight.gone && Math.abs(r.angle) < .4) { this.hank.rig.socket('cuff_l', this.t1).applyMatrix4(this.inward()); this.hank.rig.socket('cuff_r', this.t2).applyMatrix4(this.inward()); if (Math.abs(this.t1.x - this.t2.x) > .4) this.crossed = this.t1.x > this.t2.x; }
  }

  private hear(note: Note): void {
    if (note.say === 'tock') { this.twang.v += 15 * note.side; this.v.x += note.side * 7; this.v.y -= 5; this.roll.v += note.side * 5; this.load.v += 7; }
    else if (note.say === 'aimed' || note.say === 'near') this.twang.v += 4;
    else if (note.say === 'miss') { this.twang.v -= 11 * note.side; this.load.v += 5; }
    else if (note.say === 'boing' || note.say === 'sling' || note.say === 'bat') this.twang.v += 7 * note.side;
    else if (note.say === 'over' && note.n > 0) { this.lash[Math.min(OFTEN, note.n) - 1] = 0; this.bite.v += 4; }
    // (nobody sees it, up there: it comes down again over the tyre)
    else if (note.say === 'tyre') { this.under = note.x; if (this.lift > 8) { this.off = 0; this.rig.root.position.x = note.x; this.v.set(0, 0, 0); this.rig.cut(); this.tail.lay(this.t1.copy(this.rig.root.position).add(_a.set(0, -3, 0)), this.t2.copy(this.t1).add(_a.set(0, 1, 0))); } }
    else if (note.say === 'ping') this.snip(note.n);
    else if (note.say === 'gust') this.load.v += 5;
    else if (note.say === 'twang') this.part();
    else if (note.say === 'throw') this.letGo();
    else if (note.say === 'thunk') this.loose.v += 5;
  }
  /** So many handfuls are out of him, and this goes with the last. */
  private tear(count: number): void {
    const n = TORN.findIndex(p => p.tear === count), rig = this.rig; if (n < 0) return;
    const f = rig.flown[n]; rig.spot(rig.holes[n][0], f.p); f.q.identity(); rig.off[n] = 0; const out = Math.sign(MIDDLES[n][0]);
    f.v.set(out * this.dice.range(2, 4), this.dice.range(3, 5), this.dice.range(1.5, 3)); f.spin.set(this.dice.range(-7, 7), this.dice.range(4, 9) * out, this.dice.range(-6, 6));
  }
  /** What has come off flies by itself, downwind (in the kite's own space: it is gone before that matters). */
  private flyOff(dt: number): void {
    const rig = this.rig; for (const s of ['l', 'r'] as const) if (CORNERS[s] <= this.shown) rig.loose[s] = Math.min(1, rig.loose[s] + dt * 5);
    rig.off.forEach((off, n) => { if (off < 0 || off > 3) return; rig.off[n] = off + dt; const f = rig.flown[n]; f.v.z -= 15 * dt; f.v.y += (Math.sin(off * 13) * 9 - 3) * dt; f.v.x += Math.cos(off * 11) * 12 * dt; f.p.addScaledVector(f.v, dt); f.q.multiply(this.q1.setFromEuler(_e.set(f.spin.x * dt, f.spin.y * dt, f.spin.z * dt))).normalize(); });
    this.q1.setFromEuler(_e.set(this.pitch.x, this.yaw.x, this.roll.x, 'ZYX')); _e.order = 'XYZ';
  }

  /** Where line `i` starts, at the rider's bar; and where it is made fast to his canopy (carriage). */
  private hold(i: number, out: THREE.Vector3): THREE.Vector3 { return out.copy(this.bar).setX(this.bar.x + [-.6, .6, -.03, .03][i]); }
  private mount(i: number, out: THREE.Vector3): THREE.Vector3 { const sail = this.canopy; if (!sail) return this.hold(i, out).add(_a.set([-2.6, 2.6, -1.2, 1.2][i], 9, -5)); out.copy(MOUNTS[i]).multiplyScalar(sail.scale).applyQuaternion(sail.turn).add(sail.at); out.z -= this.stage.z; return out; }
  /** One of the rider's lines is through, where the blade is by now. What he has of it falls, and so does what his canopy has. */
  private snip(n: number): void {
    const i = ACROSS[clamp(n, 0, 3)], c = this.cut[i], blade = this.hank.scythe, from = this.hold(i, this.t1), to = this.mount(i, this.t2), at = this.t3, into = this.inward(); blade.socket('heel', at).lerp(blade.socket('tip', this.t4), .5).applyMatrix4(into); const k = clamp((at.y - from.y) / Math.max(1, to.y - from.y), .15, .85); at.copy(from).lerp(to, k);
    c.t = 0; c.hand.link = at.distanceTo(from) / (c.hand.count - 1); c.sail.link = at.distanceTo(to) / (c.sail.count - 1); c.hand.lay(from, to); c.sail.lay(to, from); c.hand.flick(8, 7, 5); c.sail.flick(5, 6, 3); c.sail.on = !!this.canopy;
    this.stage.straw.burst(at.x, at.y, this.stage.z + at.z + .15, { count: 7, speed: 6, up: 1.5, size: .1, life: .3, gravity: 9, spread: .04, along: this.stage.pace, color: 0xffffff, to: 0xffe9b0 });
  }
  /** For the rider's own kite, as it is about to be strung: what its lines run to, or nothing as long as they are whole. */
  strung(sail: KiteSail): readonly THREE.Vector3[] | null {
    this.canopy = sail; if (!this.fight?.cut && this.cut.every(c => c.t > 90)) return null; this.lines(this.stage.z); this.told.forEach((at, i) => at.copy(this.ends[i]).setZ(this.ends[i].z - this.stage.z)); return this.ends;
  }
  /** ...those that are whole to his canopy; those that are cut only so far as they are straight; and once Hank has hold of them, to him. */
  private lines(z: number): void {
    const k = this.held > 90 ? 0 : smooth((this.held - GRABS) / GRAB);
    for (const [i, c] of this.cut.entries()) { const end = this.ends[i]; if (k >= 1 || this.fight?.cut && c.t > 90) { end.copy(this.fists[i]); continue; } if (c.t > 90) this.mount(i, end); else c.hand.at(2, 1, end); end.z += z; if (k > 0) end.lerp(this.fists[i], k); }
  }

  /** He has cut his own: the kite is let go with an end of wire on it, and he has the other. */
  private part(): void {
    if (this.adrift >= 0) return; this.adrift = 0; this.held = 0; const rig = this.rig; rig.root.updateMatrixWorld(true); rig.socket('knot', this.t1).applyMatrix4(this.inward()); this.hank.rig.socket('wire', this.t2).applyMatrix4(this.inward());
    this.above.lay(this.t1, this.t2); this.above.link = .24; this.above.flick(6, 16, 5); this.below.link = .2; this.below.lay(this.t2, this.t1); this.below.flick(-15, -9, 7); this.v.set(2, 8, -3); this.load.v -= 14; this.pitch.v = -2;
  }
  /** Away it goes: up, over the hedge on the one side while the rider's goes on the other, end over end. */
  private sail(dt: number, root: THREE.Group): void {
    this.adrift += dt; const t = this.adrift, go = smooth(t / .5); this.v.x += (3 + 1.5 * t) * go * dt; this.v.y += (t < .3 ? -16 : 8.5 * t) * dt; this.v.z -= (4 + 6 * go) * dt; root.position.addScaledVector(this.v, dt); this.load.to(t < .35 ? -.1 : .35 + .5 * Math.abs(Math.sin(t * 3.4)), 14, .4, dt);
    this.pitch.was = this.pitch.x; this.pitch.x += (-1.2 + 5.2 * go) * dt; this.roll.x += -1.5 * go * dt; this.yaw.x += 1.1 * go * dt;
  }
  /** The rider has let go: what he had hold of goes after Hank. */
  private letGo(): void { this.hank.rig.socket('reel', this.t1).applyMatrix4(this.inward()); this.after.lay(this.t1, this.bar); this.after.flick(3, 5, 6); }

  // ------------------------------------------------------------------ what is drawn --

  present(alpha: number): void {
    const fight = this.fight; if (!fight) return; const rig = this.rig, hank = this.hank.rig, s = this.strands, into = this.inward(); rig.present(alpha); if (rig.root.visible) rig.root.updateMatrixWorld(true);
    hank.root.updateWorldMatrix(true, false); hank.root.updateMatrixWorld(true); this.girth.look(into); s.begin();
    if (rig.root.visible) this.bridle(into);
    if (this.adrift < 0) this.hangs(fight, alpha, into);
    if (fight.cut) this.tied(alpha, into); else this.places(into, .1); this.lines(this.stage.drawnZ); this.loosed(alpha, into);
    for (const whip of [this.above, this.below, this.after]) if (whip.on) { for (let i = 0; i < whip.count; i++) s.put(whip.at(i, alpha, this.t1)); s.tie(THIN * (whip === this.after ? .8 : 1.15), STEEL, THIN * .7); }
    s.end();
  }

  private bridle(into: THREE.Matrix4): void {
    const s = this.strands, rig = this.rig, knot = rig.socket('knot', this.knot).applyMatrix4(into), sag = .03 + .25 * this.w.luff;
    for (const name of ['bridle_top', 'bridle_low', 'bridle_l', 'bridle_r']) { rig.socket(name, this.t1).applyMatrix4(into); for (let i = 0; i <= 6; i++) { const u = i / 6; this.t2.copy(knot).lerp(this.t1, u); this.t2.y -= sag * 4 * u * (1 - u); s.put(this.t2); } s.tie(THIN * .8, STEEL); }
    // (the ring they are all made fast to)
    for (let i = 0; i <= 10; i++) { const a = i / 10 * TAU; s.put(this.t2.set(knot.x + .1 * Math.cos(a), knot.y + .1 * Math.sin(a), knot.z)); } s.tie(THIN * 1.3, COIL);
  }

  /** The two strands of it, from the knot to the middle of his back, and round him to the reel; twisted, and wound, as often as he has been turned. */
  private hangs(fight: HankFight, alpha: number, into: THREE.Matrix4): void {
    const s = this.strands, hank = this.hank.rig, wound = this.wound.at(alpha), burst = lerp(this.burstWas, this.burst, alpha), knot = this.knot, back = this.t1, d = this.t2, way = this.t3, at = this.t4;
    hank.socket('wire', back).applyMatrix4(into); const node = hank.socketNode('wire').matrixWorld; const bx = node.elements[8], by = node.elements[9], bz = node.elements[10], ring = this.swings ? this.ring() : null, on = ring ? 1 : 0, sat = ring && this.seated ? 1 : 0, other = this.other.copy(back);
    if (ring) { this.t5.setFromMatrixPosition(ring.matrixWorld).applyMatrix4(into); back.copy(this.t5); if (sat) other.copy(this.t5); }
    way.copy(knot).sub(back); const long = way.length(); way.divideScalar(long); const tw = clamp(wound * 1.4, 0, 1), lift = Math.min(long * .4, OVER_HAT) * tw; d.copy(back).addScaledVector(way, lift); d.x += bx * .1 * tw; d.z += bz * .1 * tw; if (!ring) other.copy(d);
    // Across the wire, as the rider sees it, and along his line of sight.
    const cross = _c.set(way.y, -way.x, 0); if (cross.lengthSq() < 1e-4) cross.set(1, 0, 0); cross.normalize(); const deep = _d.crossVectors(cross, way).normalize(), cx = cross.x, cy = cross.y, cz = cross.z, dx = deep.x, dy = deep.y, dz = deep.z;
    const twang = clamp(this.twang.at(alpha), -.42, .42), slack = Math.max(0, this.slack.at(alpha)), hum = .012 * clamp(this.load.x - .8, 0, 1) * Math.sin(this.time * 71), n = Math.round(16 + 11 * wound), gap = lerp(.07, .095, tw), bow = slack * .42, behind = .28;
    // The place on the one strand or the other, `u` of the way from the bottom of the twist to the knot.
    const strand = (u: number, k: 1 | -1, out: THREE.Vector3): THREE.Vector3 => {
      const open = Math.pow(Math.max(0, Math.sin(Math.PI * clamp(u * .97 + .015, 0, 1))), .4) * gap, a = wound * TAU * (1 - u), c = Math.cos(a) * open * k, z = Math.sin(a) * open * k, b = bow * Math.sin(Math.PI * u) + (twang + hum) * (Math.sin(Math.PI * u) + .35 * k * (1 - tw) * Math.sin(TAU * u)), up = lift + u * (long - lift), hat = behind * (1 - tw * .4) * Math.sin(Math.PI * clamp(up / 2.2, 0, 1)) ** 2 * (1 - (k > 0 ? on : sat));
      out.copy(k > 0 ? d : other).lerp(knot, u); return out.set(out.x + cx * (c + b) + dx * z + bx * hat, out.y + cy * (c + b) + dy * z + by * hat - bow * .25 * Math.sin(Math.PI * u), out.z + cz * (c + b) + dz * z + bz * hat);
    };
    // The one that holds him.
    if (lift > .02) for (let i = 0; i < 6; i++) { const u = i / 6, hat = behind * (1 - tw * .4) * Math.sin(Math.PI * clamp(u * lift / 2.2, 0, 1)) ** 2; at.copy(back).lerp(d, u); at.x += bx * hat; at.y += by * hat; at.z += bz * hat; s.put(at); }
    for (let i = 0; i <= n; i++) s.put(strand(i / n, 1, at)); s.tie(THIN, STEEL);
    // The one that goes on to the reel.
    if (!sat) this.toReel(fight, wound, burst, into, strand(0, -1, this.t5)); else this.coil(alpha); for (let i = 0; i <= n; i++) s.put(strand(i / n, -1, at)); s.tie(THIN, STEEL);
  }
  /** What the tyre hangs by: some turns of the wire round the knot of its ropes, one fewer for every time it has slipped; and the one that has just let go, flung out and off. */
  private coil(alpha: number): void {
    const s = this.strands, { slips, t } = this.hank.rope, k = this.t5, at = this.t4, by = Math.max(0, t - (1 - alpha) / 60);
    for (let j = 0; j < 4 - Math.min(3, slips); j++) { for (let i = 0; i <= 12; i++) { const a = i / 12 * TAU, r = .155 + .012 * Math.sin(a * 2 + j); s.put(at.set(k.x + r * Math.cos(a), k.y - .02 + .062 * j + .02 * Math.sin(a + j), k.z + r * Math.sin(a))); } s.tie(THICK, COIL); }
    if (by > .5) return; const wide = .2 + 2.6 * by, fall = 1.4 * by - 8 * by * by, thin = THICK * 1.5 * (1 - smooth((by - .2) / .3));
    for (let i = 0; i <= 26; i++) { const a = i / 26 * TAU * 1.6 + by * 11, r = wide * (.75 + .25 * Math.cos(a * 1.7)); s.put(at.set(k.x + r * Math.cos(a), k.y + fall + .3 * wide * Math.sin(a * 1.3 + 1), k.z + r * Math.sin(a) * .7)); } s.tie(thin, BRIGHT, thin * .6);
  }
  private toReel(fight: HankFight, wound: number, burst: number, into: THREE.Matrix4, top: THREE.Vector3): void {
    const s = this.strands, hank = this.hank.rig, girth = this.girth, at = this.t4, reel = hank.socket('reel', this.bar2).applyMatrix4(into), START = 2.75; s.put(reel);
    if (wound < .02) {
      // Over his hip, and up his back on the slant, to where the other is made fast.
      for (let i = 0; i <= 9; i++) { const u = i / 9; s.put(girth.round(lerp(1.32, 1.95, u), lerp(START + .25, Math.PI * 1.5, u), .025, at)); } s.tie(THIN, STEEL); s.put(at); return;
    }
    // He is turned one way and the wire comes off him the other, so where it leaves him is always on the same side of the picture: behind his shoulder, and clear of his face.
    const all = wound * TAU, leave = -.75 + girth.facing(), first = leave - all, lead = (((first - START) % TAU) + TAU) % TAU * Math.min(1, wound * 1.2), whole = lead + all, n = Math.min(RUN - 14, Math.ceil(whole / TAU * 19));
    const quick = clamp(Math.abs(this.winding) / 5, 0, 1), flare = fight.act === 'wind' ? .55 : .1 + .22 * quick, late = clamp(1.7 - wound, 0, 1), breath = .008 * Math.sin(this.time * 9);
    for (let i = 0; i <= n; i++) {
      const a = whole * i / n, turns = (a - lead) / TAU, left = (whole - a) / TAU, y = HIPS + PITCH * (Math.max(0, turns) + .25 * Math.min(1, a / Math.max(.01, lead))), out = .022 + breath + flare * Math.pow(clamp(1 - left / .85, 0, 1), 1.6) + late * .05 + 1.5 * smooth(burst * 1.5) * (.6 + .4 * Math.sin(a * .5 + 1));
      girth.round(y, first - lead + a, out, at); at.y += flare * .25 * Math.pow(clamp(1 - left / .6, 0, 1), 2); s.put(at);
    }
    // (off him, and up to where the twist begins: it leaves the way it was going)
    const from = this.t3.copy(at); girth.round(HIPS + PITCH * wound + .16, leave + .5, .02 + flare * 1.1, this.t2b);
    s.tie(THICK, COIL, THICK * .85); s.put(from); for (let i = 1; i <= 7; i++) { const u = i / 8, v = 1 - u; at.set(0, 0, 0).addScaledVector(from, v * v).addScaledVector(this.t2b, 2 * u * v).addScaledVector(top, u * u); s.put(at); }
  }
  private readonly bar2 = new THREE.Vector3(); private readonly other = new THREE.Vector3(); private readonly t2b = new THREE.Vector3();
  /** The knot of the ropes of the tyre he comes to sit in, if somebody has one out: the wire goes to that. */
  private ring(): THREE.Object3D | null {
    if (this.tyre === undefined) this.tyre = this.stage.carriage.getObjectByName('hank tyre')?.getObjectByName('socket:knot') ?? null; if (!this.tyre) return null;
    for (let o: THREE.Object3D | null = this.tyre; o; o = o.parent) if (!o.visible) return null; this.tyre.updateWorldMatrix(true, false); return this.tyre;
  }

  /** Where the rider's lines are made fast on him: his cuffs; and two of them in his fists, till those are tied to his sides, and then at his belt. */
  private places(into: THREE.Matrix4, stand: number): void {
    const hank = this.hank.rig, [l, r, bl, br] = this.fists, a = this.crossed ? r : l, b = this.crossed ? l : r, c = this.crossed ? br : bl, d = this.crossed ? bl : br, world = this.stage.carriage.matrixWorld, tied = smooth((this.lash[1] > 90 ? 0 : this.lash[1]) / .3); void into;
    hank.socket('cuff_l', a, this.t1).addScaledVector(this.t1, stand * .3); hank.socket('cuff_r', b, this.t2).addScaledVector(this.t2, stand * .3); hank.socket('grip_l', c); hank.socket('grip_r', d); if (tied <= 0) return;
    c.lerp(this.girth.round(1.27, .5, .03, this.t1).applyMatrix4(world), tied); d.lerp(this.girth.round(1.27, Math.PI - .5, .03, this.t1).applyMatrix4(world), tied);
  }
  /** He is the kite: what holds the lines to him, and as much of them as has been wound on. */
  private tied(alpha: number, into: THREE.Matrix4): void {
    const s = this.strands, hank = this.hank.rig, girth = this.girth, at = this.t4, grip = smooth(this.held / .3), loose = Math.max(0, this.loose.at(alpha)), bite = this.bite.at(alpha); this.places(into, .1); if (grip <= 0) return;
    for (const side of ['l', 'r'] as const) {
      const cuff = hank.socket(`cuff_${side}`, this.t1, this.t2).applyMatrix4(into), out = this.t2; _c.set(0, 0, 1).addScaledVector(out, -out.z).normalize(); if (!Number.isFinite(_c.x)) _c.set(1, 0, 0); _d.crossVectors(out, _c); const r = (.082 + .05 * loose) * (1.6 - .6 * grip);
      const cx = _c.x, cy = _c.y, cz = _c.z, dx = _d.x, dy = _d.y, dz = _d.z; for (let i = 0; i <= 20; i++) { const a = i / 20 * TAU * 2, c = Math.cos(a) * r, z = Math.sin(a) * r, up = (i / 20 - .5) * .075; s.put(at.set(cuff.x + cx * c + dx * z + out.x * up, cuff.y + cy * c + dy * z + out.y * up - loose * .03 * (1 - Math.cos(a)), cuff.z + cz * c + dz * z + out.z * up)); } s.tie(THICK * .75, COIL);
    }
    // (a turn of it round his belt)
    for (let i = 0; i <= 34; i++) { const a = i / 34 * TAU * 2; girth.round(1.25 + .045 * i / 34, a, .02 + (1 - grip) * .5 + loose * .05, at); at.y -= loose * .05 * (1 + Math.cos(a - 1)); s.put(at); } s.tie(THICK * .85, COIL);
    this.lash.forEach((t, j) => { if (t < 99) this.whipped(j, t, loose, bite); });
  }
  /** The ends of what has been cut, beyond where they are straight: in the rider's hands till Hank has got them, and at his canopy. */
  private loosed(alpha: number, into: THREE.Matrix4): void {
    const s = this.strands, k = this.held > 90 ? 0 : smooth((this.held - GRABS) / GRAB), fist = this.t2;
    for (const [i, { hand, sail }] of this.cut.entries()) {
      if (hand.on) { fist.copy(this.ends[i]).applyMatrix4(into); for (let j = 2; j < hand.count; j++) { if (j < 3 && this.canopy) this.t1.copy(this.told[i]); else hand.at(j, alpha, this.t1); if (k > 0) this.t1.lerp(fist, k); s.put(this.t1); } s.tie(.034, LINE, .03, 2); }
      if (sail.on) { for (let j = 0; j < sail.count; j++) s.put(sail.at(j, alpha, this.t1)); s.tie(.03, LINE, .026, 2); }
    }
  }
  /** A lash of it, on its way round him from the rider's hands; there with a crack, and there it stays. */
  private whipped(j: number, t: number, loose: number, bite: number): void {
    const s = this.strands, girth = this.girth, at = this.t4, { at: y, up, tilt, way } = LASHES[j], all = LAPS * TAU, k = clamp(t / LASH, 0, 1), laid = all * Math.pow(k, 1.25), n = Math.max(2, Math.ceil(laid / TAU * 22)), snap = smooth((t - LASH) / .1), tight = .024 - .022 * clamp(bite, 0, 1.3), start = -Math.PI / 2 + j;
    const sag = loose * (.09 + .025 * j);
    for (let i = 0; i <= n; i++) {
      const a = laid * i / n, turns = a / TAU, age = t - LASH * Math.pow(a / all, .8), off = tight + 1.7 * Math.exp(-Math.max(0, age) * 21) - .03 * Math.exp(-Math.max(0, age - .1) * 14) * smooth(age / .1) + loose * (.055 + .03 * Math.sin(a * 1.7 + j));
      if (!y) { girth.shins(.18 + .19 * turns / LAPS * 1.6 + loose * .3, start + a, off, at); at.y -= sag * (.5 + .5 * Math.cos(a + 1)); } else { girth.round(clamp(y + up * (turns - LAPS / 2) + tilt * Math.cos(start + a - way) - loose * .06, 1.1, 2), start + a, off, at); at.y -= sag * (1 + Math.cos(start + a - 1.2)); }
      s.put(at);
    }
    // (white as it lands; and steel for as long as it is in the air, where it has the sky behind it)
    const last = this.t3.copy(at), fresh = 1 - smooth((t - LASH) / .2); s.tie(THICK * (1 + 1.1 * fresh), fresh > 0 ? BRIGHT : COIL, THICK * (.9 + 1.1 * fresh), 1 + 1.6 * fresh); if (snap >= 1) return;
    // The rest of it, from where it is laid to so far as the hand that holds it.
    const far = this.t1.copy(this.bar).lerp(last, snap); s.put(last); for (let i = 1; i <= 22; i++) { const u = i / 22, wave = Math.sin(Math.PI * u) * (1.2 * (1 - k * .5)) * Math.sin(u * 9 - t * 60); at.copy(last).lerp(far, u); at.x += wave * .7; at.y += wave * .5; at.z += wave * .6; s.put(at); }
    s.tie(THICK * 1.5, STEEL, THICK, .7);
  }

  dispose(): void { this.rig.proxy?.geometry.dispose(); (this.rig.proxy?.material as THREE.Material | undefined)?.dispose(); this.rig.dispose(); this.strands.mesh.geometry.dispose(); (this.strands.mesh.material as THREE.Material).dispose(); this.strands.mesh.removeFromParent(); }
}

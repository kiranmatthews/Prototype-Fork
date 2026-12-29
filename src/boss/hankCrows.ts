import * as THREE from 'three';
import { clamp, Dice, follow, lerp, smooth, type Kit } from './gorgonKit';
import { CROWS, PIVOT_Y, WIRE, type HankFight, type Note, type Side } from './hankFight';
import type { HankActor } from './hankActor';
import { HAT } from './hankProps';
import type { Part, Stage } from './hankStage';
import { bootsX, bootsY } from './kiteFx';
import { bothSides, restFrame, SkinRig, type Joint, type RigPlan, type Socket, type V3 } from './skinRig';

// THE CROWS. Six of them, all of one gang, and not one could tell you whether they work for the scarecrow or are afraid of him.
//
// Where the rules have one (fight.crows) that is where it is, and what it is there for is all it thinks about. The rest of the time
// it is one of an audience: on Hank's arms while he stands stiff, on the wires that go by, along the edge of the wheat, and
// always with its head going from side to side after the rider. Nobody is ever put anywhere while it can be seen. Whatever a crow is
// wanted for next, it sets off for in good time, and it flies there (`Bird.set`).
//
// A crow that is about to be flown into lights up: its beak, its feet and its eyes, pale as a lamp in the daytime, from when it breaks
// out of the wheat until it is past. It is not red, and nothing about them ever is: red is what kills, and a crow only knocks him about.

const F: V3 = [0, 0, 1], UP: V3 = [0, 1, 0], DOWN: V3 = [0, -1, 0], BACK: V3 = [0, 0, -1];

// ------------------------------------------------------------- the bones --
// The table has it standing with its wings held out flat. Its origin is the middle of its body, which is what it turns about in the air.

const left: Joint[] = [
  { id: 'eye_l', parent: 'head', head: [.086, .365, .37], tail: [.108, .37, .465], front: UP },
  { id: 'lid_l', parent: 'head', head: [.086, .365, .37], tail: [.086, .465, .37], front: F },
  // The wing: arm, forearm and hand, a fan of four at the end of it, and what is behind the arm.
  { id: 'wing_01_l', parent: 'body', head: [.12, .11, .12], tail: [.3, .12, .03], front: UP },
  { id: 'wing_02_l', parent: 'wing_01_l', head: [.3, .12, .03], tail: [.55, .12, .15], front: UP },
  { id: 'wing_03_l', parent: 'wing_02_l', head: [.55, .12, .15], tail: [.7, .12, .11], front: UP },
  { id: 'fan_01_l', parent: 'wing_03_l', head: [.68, .12, .12], tail: [.96, .12, .06], front: UP },
  { id: 'fan_02_l', parent: 'wing_03_l', head: [.66, .12, .11], tail: [.93, .12, -.08], front: UP },
  { id: 'fan_03_l', parent: 'wing_03_l', head: [.63, .12, .11], tail: [.84, .12, -.2], front: UP },
  { id: 'fan_04_l', parent: 'wing_03_l', head: [.58, .12, .12], tail: [.71, .12, -.28], front: UP },
  { id: 'second_l', parent: 'wing_02_l', head: [.43, .12, .09], tail: [.45, .12, -.28], front: UP },
  { id: 'tert_l', parent: 'wing_01_l', head: [.21, .115, .07], tail: [.24, .115, -.24], front: UP },
  { id: 'tail_l', parent: 'tail', head: [.03, .015, -.27], tail: [.1, 0, -.54], front: UP },
  { id: 'thigh_l', parent: 'root', head: [.1, -.1, -.01], tail: [.11, -.25, -.06], front: F },
  { id: 'shin_l', parent: 'thigh_l', head: [.11, -.25, -.06], tail: [.11, -.42, .01], front: F },
  { id: 'foot_l', parent: 'shin_l', head: [.11, -.42, .01], tail: [.11, -.44, .07], front: UP },
  { id: 'toes_l', parent: 'foot_l', head: [.11, -.44, .05], tail: [.11, -.445, .17], front: UP },
];
const joints: Joint[] = [
  { id: 'root', parent: null, head: [0, 0, 0], tail: [0, .2, 0], front: F },
  { id: 'body', parent: 'root', head: [0, -.02, -.2], tail: [0, .07, .17], front: UP },
  { id: 'body_vol', parent: 'body', head: [0, 0, 0], tail: [0, .1, 0], front: F },
  { id: 'neck_01', parent: 'body', head: [0, .06, .13], tail: [0, .14, .2], front: BACK },
  { id: 'neck_02', parent: 'neck_01', head: [0, .14, .2], tail: [0, .22, .245], front: BACK },
  { id: 'head', parent: 'neck_02', head: [0, .22, .245], tail: [0, .27, .44], front: UP },
  { id: 'head_vol', parent: 'head', head: [0, .29, .27], tail: [0, .4, .27], front: F },
  { id: 'scar_vol', parent: 'head', head: [.13, .34, .3], tail: [.13, .4, .3], front: F },
  { id: 'crest', parent: 'head', head: [0, .44, .22], tail: [0, .56, .08], front: F },
  { id: 'beak_upper', parent: 'head', head: [0, .29, .4], tail: [0, .2, .87], front: UP },
  { id: 'beak_lower', parent: 'head', head: [0, .21, .385], tail: [0, .165, .74], front: UP },
  { id: 'tail', parent: 'body', head: [0, .02, -.2], tail: [0, .0, -.52], front: UP },
  ...bothSides(left),
];
const sockets: Record<string, Socket> = {
  // Where it holds a thing (and what it holds goes across), where it is trodden on, and what it stands on.
  beak: { on: 'beak_upper', at: [0, .185, .7], out: F, front: UP },
  tip: { on: 'beak_upper', at: [0, .19, .8], out: F, front: UP },
  back: { on: 'body', at: [0, .2, -.02], out: UP, front: F },
  feet: { on: 'root', at: [0, -.45, .02], out: DOWN, front: F },
  foot_l: { on: 'foot_l', at: [.11, -.45, .06], out: DOWN, front: F },
  foot_r: { on: 'foot_r', at: [-.11, -.45, .06], out: DOWN, front: F },
};
export const CROW: RigPlan = {
  id: 'crow', budget: 3000, joints, sockets,
  note: 'A crow of the bad sort: thick-set, scruffy, with too much head and far too much beak. One model does for all six; the fat one, the small one and the one with the scar are made of it by their bones.',
};

// ------------------------------------------------------------ the grey box --

const COAL = 0x22242c, BREAST = 0x2d303b, SLATE = 0x56617a, LID = 0x3d465c, OCHRE = 0xd9a441, HORN = 0xb98a35, WHITE = 0xf1ecd9, PUPIL = 0x0c0d11, STRAW = 0xf0cf5a;

/** A feather, flat, a ridge down the middle of it: from the origin along +Y, its upper side to +Z. */
function feather(long: number, wide: number, thick = .011): THREE.BufferGeometry {
  const w = wide / 2, edge: [number, number][] = [[-w * .3, 0], [w * .3, 0], [w, long * .3], [w * .92, long * .8], [w * .1, long], [-w * .75, long * .88], [-w, long * .35]], at: number[] = [], normal: number[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (const s of [1, -1]) edge.forEach(([x, y], i) => {
    const [u, v] = edge[(i + 1) % edge.length]; a.set(0, long * .45, thick * s); b.set(x, y, 0); c.set(u, v, 0); if (s < 0) { b.set(u, v, 0); c.set(x, y, 0); }
    n.subVectors(c, b).cross(_v.subVectors(a, b)).normalize(); for (const p of [a, b, c]) { at.push(p.x, p.y, p.z); normal.push(n.x, n.y, n.z); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); return g;
}

function draw(on: (joint: string) => Kit): void {
  const far = (a: V3, b: V3): number => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const plume = (joint: string, a: V3, b: V3, wide: number, color: number, front: V3 = UP): void => { on(joint).add(feather(far(a, b), wide).applyMatrix4(restFrame(a, b, front)), color); };
  const limb = (joint: string, a: V3, b: V3, ra: number, rb: number, sides: number, color: number): void => { const l = far(a, b); on(joint).add(new THREE.CylinderGeometry(rb, ra, l, sides).translate(0, l / 2, 0).applyMatrix4(restFrame(a, b, F)), color); };
  on('body_vol').ball(.2, COAL, { y: 0, z: -.02, sy: .96, sz: 1.32 }, [12, 8]).ball(.165, BREAST, { y: -.025, z: .1, sy: 1.08, sz: 1.05 }, [10, 7]);
  // (a saddle of slate, so that there is an upper side to be seen, and to be trodden on; and the seat of him wants darning)
  for (const [x, z, l] of [[-.09, .12, .22], [.09, .12, .2], [0, .1, .26], [-.12, .0, .2], [.12, .0, .22], [0, -.05, .2]] as const) plume('body_vol', [x, .165 - Math.abs(x) * .3, z], [x * 1.1, .185 - Math.abs(x) * .5, z - l], .12, SLATE);
  for (const [x, z] of [[-.08, .06], [.07, .1], [.02, -.04], [-.05, -.12], [.1, -.06]] as const) plume('body_vol', [x, -.15, z], [x * 1.3, -.245, z - .1], .08, BREAST, F);
  limb('neck_01', [0, .04, .08], [0, .14, .2], .16, .145, 9, COAL); limb('neck_02', [0, .06, .12], [0, .24, .26], .135, .14, 9, COAL);
  // A collar like a bottle brush that has seen things.
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, r = .235 + .05 * Math.sin(i * 5.1); plume('neck_01', [Math.sin(a) * .13, .1 + Math.cos(a) * .1, .15 - Math.cos(a) * .07], [Math.sin(a) * r, .05 + Math.cos(a) * r * .8, .02 - Math.cos(a) * .11], .13, i % 3 ? COAL : SLATE, [Math.sin(a), Math.cos(a), .4]); }
  on('head_vol').ball(.185, COAL, { y: .3, z: .26, sx: .98, sy: .92, sz: 1.02 }, [11, 8]);
  for (const [x, y, z] of [[0, .62, .02], [.08, .55, .02], [-.07, .57, -.02]] as const) plume('crest', [x * .5, .43, .24], [x, y, z], .085, COAL, F);
  // (from the crown down over the brow, and on again under the eye)
  on('scar_vol').box(.034, .15, .03, 0xa9b9d8, { x: .115, y: .455, z: .27, rx: -.7, rz: .55 }).box(.034, .1, .03, 0xa9b9d8, { x: .165, y: .255, z: .335, rx: .25, rz: .1 }).box(.03, .025, .09, 0xa9b9d8, { x: .15, y: .43, z: .25 });
  // The beak: a coal shovel that comes to a point, with a hook on the end.
  limb('beak_upper', [0, .28, .37], [0, .25, .64], .108, .076, 7, OCHRE); limb('beak_upper', [0, .25, .64], [0, .19, .88], .076, .016, 7, OCHRE); limb('beak_upper', [0, .2, .84], [0, .145, .875], .026, .004, 4, OCHRE);
  limb('beak_lower', [0, .2, .36], [0, .165, .74], .08, .014, 7, HORN);
  for (const [s, k] of [['l', 1], ['r', -1]] as const) {
    const m = (x: number, y: number, z: number): V3 => [x * k, y, z];
    on(`eye_${s}`).ball(.096, WHITE, { x: .086 * k, y: .365, z: .37 }, [11, 8]).ball(.037, PUPIL, { x: .102 * k, y: .368, z: .441, sz: .75 }, [8, 5]);
    // (half a shell, hung over the back of the eye, to be drawn down over it)
    on(`lid_${s}`).add(new THREE.SphereGeometry(.106, 11, 5, 0, Math.PI * 2, 0, Math.PI * .52), LID, { x: .086 * k, y: .365, z: .37, rx: -.35 });
    limb(`wing_01_${s}`, m(.1, .1, .12), m(.3, .12, .03), .075, .05, 6, COAL); limb(`wing_02_${s}`, m(.3, .12, .03), m(.55, .12, .15), .05, .04, 6, COAL); limb(`wing_03_${s}`, m(.54, .12, .15), m(.72, .12, .11), .038, .02, 5, COAL);
    plume(`fan_01_${s}`, m(.66, .124, .12), m(.97, .124, .06), .1, COAL); plume(`fan_02_${s}`, m(.64, .121, .11), m(.95, .121, -.08), .11, COAL); plume(`fan_03_${s}`, m(.61, .118, .11), m(.86, .118, -.2), .12, COAL); plume(`fan_04_${s}`, m(.57, .115, .12), m(.72, .115, -.29), .13, COAL);
    for (const [a, b] of [[.36, .37], [.44, .46], [.52, .57]] as const) plume(`second_${s}`, m(a, .114, .09), m(b, .114, -.28), .13, COAL);
    for (const [a, b] of [[.18, .19], [.27, .28]] as const) plume(`tert_${s}`, m(a, .11, .07), m(b, .11, -.24), .14, COAL);
    // (the short ones over them are lighter, and say where the arm is)
    for (const [a, b] of [[.35, .35], [.43, .45], [.51, .55]] as const) plume(`wing_02_${s}`, m(a, .135, .1), m(b, .135, -.09), .11, SLATE);
    for (const [a, b] of [[.19, .19], [.27, .27]] as const) plume(`wing_01_${s}`, m(a, .13, .08), m(b, .13, -.1), .11, SLATE);
    plume(`wing_03_${s}`, m(.58, .135, .13), m(.7, .135, -.04), .1, SLATE); plume(`wing_03_${s}`, m(.63, .134, .13), m(.8, .134, .04), .08, SLATE);
    plume(`tail_${s}`, m(.03, .012, -.2), m(.11, 0, -.55), .11, COAL); plume(`tail_${s}`, m(.05, .006, -.2), m(.18, 0, -.5), .11, COAL);
    limb(`thigh_${s}`, m(.09, -.06, 0), m(.11, -.26, -.06), .08, .032, 6, COAL); limb(`shin_${s}`, m(.11, -.24, -.055), m(.11, -.425, .012), .021, .018, 5, HORN);
    limb(`foot_${s}`, m(.11, -.425, .02), m(.11, -.44, -.09), .02, .006, 4, HORN); limb(`foot_${s}`, m(.11, -.425, 0), m(.11, -.438, .07), .022, .02, 4, HORN);
    for (const x of [-.065, 0, .065]) limb(`toes_${s}`, m(.11 + x * .25, -.435, .045), m(.11 + x, -.446, .175 - Math.abs(x) * .4), .018, .005, 4, HORN);
  }
  plume('tail', [0, .018, -.18], [0, .005, -.58], .12, COAL);
}

/** What of it is lit is lit in this. */
const PALE = 0xffefc6;
/** The bones of a crow, and what is drawn on them. All six share what is drawn; how brightly each of them is lit (`heat`) is its own. In a finished one it is what is made of `Hot` that lights up. */
class CrowRig extends SkinRig {
  constructor(like?: CrowRig) {
    super(CROW); this.blush.set(PALE); const material = this.hotPaint();
    if (!like) {
      const g = this.grey(draw, material).geometry, color = g.getAttribute('color'), heat = new Float32Array(color.count), c = new THREE.Color();
      // (what lights up is known by its colour: all that is horn, and the white of the eye)
      const horn = [new THREE.Color(OCHRE), new THREE.Color(HORN)], white = new THREE.Color(WHITE), same = (a: THREE.Color): boolean => Math.abs(a.r - c.r) + Math.abs(a.g - c.g) + Math.abs(a.b - c.b) < .01;
      for (let i = 0; i < color.count; i++) { c.fromBufferAttribute(color as THREE.BufferAttribute, i); heat[i] = horn.some(same) ? 1 : same(white) ? .8 : 0; }
      g.setAttribute('heat', new THREE.BufferAttribute(heat, 1));
    } else {
      const mesh = this.proxy = new THREE.SkinnedMesh(like.proxy!.geometry, material); mesh.name = 'Proxy crow'; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; this.root.add(mesh); mesh.bind(this.skeleton, new THREE.Matrix4());
    }
  }
  private hotPaint(): THREE.MeshLambertMaterial {
    const m = this.paint(), before = m.onBeforeCompile;
    m.onBeforeCompile = (shader, renderer) => {
      before.call(m, shader, renderer); shader.uniforms.uHot = this.heat; shader.uniforms.uPale = { value: this.blush };
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float heat; varying float vHeat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHeat = heat;');
      // Black on a dull day is a hole in the picture: there is a little slate along the edge of it, where the light comes round. And the lamps, when they are lit.
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHot; uniform vec3 uPale; varying float vHeat;')
        .replace('#include <opaque_fragment>', `float edge = 1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.);
          outgoingLight += vec3(.075, .095, .15) * edge * edge * (1. - vHeat); outgoingLight = mix(outgoingLight, uPale * (1.1 - .3 * edge), uHot * vHeat);
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'crow-paint'; return m;
  }
}

// -------------------------------------------------------------- its wings --

type Frames = Record<string, readonly [run: V3, front: V3]>;
/** Shut against its side, and locked back to go through the air like something thrown: which way each bone of the left wing runs, and which way its upper side faces, in its own space. (Out flat is how the table has it.) */
const SHUT: Frames = {
  wing_01: [[.42, -.3, -1], [1, .4, .3]], wing_02: [[.1, -.22, 1], [1, .4, 0]], wing_03: [[-.06, .1, -1], [1, .4, 0]],
  fan_01: [[-.17, .06, -1], [1, .4, -.1]], fan_02: [[-.15, .02, -1], [1, .4, -.1]], fan_03: [[-.13, -.03, -1], [1, .4, -.1]], fan_04: [[-.1, -.09, -1], [1, .4, -.1]], second: [[-.08, -.05, -1], [1, .45, 0]], tert: [[-.12, -.06, -1], [.9, .7, 0]],
};
const LOCKED: Frames = {
  wing_01: [[1, .55, -.4], [-.3, 1, .1]], wing_02: [[1, -.12, -.15], [.1, 1, .1]], wing_03: [[.55, -.2, -.85], [.2, 1, 0]],
  fan_01: [[.52, -.06, -1], [.05, 1, 0]], fan_02: [[.38, -.05, -1], [.05, 1, 0]], fan_03: [[.24, -.04, -1], [0, 1, 0]], fan_04: [[.1, -.03, -1], [0, 1, 0]], second: [[-.08, -.03, -1], [0, 1, 0]], tert: [[-.1, -.02, -1], [0, 1, 0]],
};
const WING = Object.keys(SHUT);
interface WingBone { i: number; id: string; k: Side; out: THREE.Quaternion; shut: THREE.Quaternion; locked: THREE.Quaternion }

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3(), _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _c = new THREE.Color();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), ZERO: V3 = [0, 0, 0];

function wings(rig: SkinRig): WingBone[] {
  const parent = new Map(CROW.joints.map(j => [j.id, j])), turn = (run: V3, front: V3): THREE.Quaternion => new THREE.Quaternion().setFromRotationMatrix(restFrame(ZERO, run, front)), all: WingBone[] = [];
  for (const [s, k] of [['l', 1], ['r', -1]] as const) for (const id of WING) {
    const local = (frames: Frames): THREE.Quaternion => {
      const of = (name: string): THREE.Quaternion => { const f = frames[name.slice(0, -2)]; if (f) return turn([f[0][0] * k, f[0][1], f[0][2]], [f[1][0] * k, f[1][1], f[1][2]]); const j = parent.get(name)!; return turn([j.tail[0] - j.head[0], j.tail[1] - j.head[1], j.tail[2] - j.head[2]], j.front); };
      return of(parent.get(`${id}_${s}`)!.parent!).invert().multiply(of(`${id}_${s}`));
    };
    const i = rig.at(`${id}_${s}`); all.push({ i, id, k, out: rig.rest[i].q, shut: local(SHUT), locked: local(LOCKED) });
  }
  return all;
}

/** Where the wing is through a beat: 1 up, -1 down. The way down is the quicker, and does the work. */
const DOWNBEAT = .4;
const stroke = (beat: number): number => { const b = beat - Math.floor(beat); return b < DOWNBEAT ? Math.cos(Math.PI * b / DOWNBEAT) : -Math.cos(Math.PI * (b - DOWNBEAT) / (1 - DOWNBEAT)); };
/** ...and how much of the way up it is drawn in for, so as to slip through the air. */
const drawnIn = (beat: number): number => { const b = beat - Math.floor(beat); return b < DOWNBEAT ? 0 : Math.sin(Math.PI * (b - DOWNBEAT) / (1 - DOWNBEAT)); };

// ----------------------------------------------------------- who they are --

interface Self { size: number; fat: number; head: number; neck: number; scar: boolean; bent: boolean; rolled: boolean; tempo: number; crest: number }
/** The one with the scar, who thinks he leads. The fat one. The one with an eye of its own. The long one with a feather that never healed. The bruiser. And the small one, who has to do everything twice as fast. */
const GANG: readonly Self[] = [
  { size: 1.08, fat: 1, head: 1.02, neck: .02, scar: true, bent: false, rolled: false, tempo: 1, crest: .2 },
  { size: 1.12, fat: 1.5, head: .95, neck: -.03, scar: false, bent: false, rolled: false, tempo: 1.12, crest: -.2 },
  { size: 1, fat: .94, head: 1.08, neck: .01, scar: false, bent: false, rolled: true, tempo: 1.05, crest: .5 },
  { size: 1.04, fat: .82, head: .95, neck: .08, scar: false, bent: true, rolled: false, tempo: .95, crest: 0 },
  { size: 1.2, fat: 1.14, head: .98, neck: -.02, scar: false, bent: false, rolled: false, tempo: .9, crest: -.35 },
  { size: .68, fat: .96, head: 1.26, neck: 0, scar: false, bent: false, rolled: false, tempo: 1.6, crest: .7 },
];
/** Who sits on him while he is stiff (his left arm, his hat, his right arm), and who comes back to at the end. */
const ON_HIM: Readonly<Record<number, string>> = { 3: 'perch_l', 1: 'crown', 2: 'perch_r' }, AT_LAST: Readonly<Record<number, { on: string; after: number }>> = { 2: { on: 'perch_r', after: .1 }, 5: { on: 'perch_l', after: .5 }, 1: { on: 'crown', after: .95 } };

/** What it is about. The first five are the rules'. */
type Role = 'rise' | 'skim' | 'hit' | 'wire' | 'stair' | 'him' | 'roost' | 'escort' | 'lurk' | 'far' | 'gyre' | 'jeer' | 'home' | 'gone';
const LURK_X = 9, LURK_Z = -30;

/** All there is to say about how a crow holds itself, each of them 0..1 unless it says; `want` is where it is going and `now` is how far it has got. */
interface Hold {
  /** Wings shut; wings locked back. */
  shut: number; locked: number;
  /** How far up and down they go (1 is a good beat), how many beats a second, and how high they are held besides (rad). */
  beat: number; rate: number; high: number;
  /** Legs: under it, trailing, or out in front for something to stand on. The rest is all anyhow. */
  stand: number; trail: number; reach: number;
  /** Down on its hunkers; body up (rad); neck out (m); beak open; eyes shut (.35 is how they are, 0 is staring); cross (-1..1, or worried); crest up (-1..1); tail spread; flat as a pancake; puffed up. */
  crouch: number; up: number; neck: number; beak: number; lid: number; cross: number; crest: number; fan: number; flat: number; puff: number;
}
const REST: Hold = { shut: 0, locked: 0, beat: .8, rate: 2.7, high: .12, stand: 0, trail: 1, reach: 0, crouch: 0, up: 0, neck: 0, beak: 0, lid: .35, cross: 0, crest: 0, fan: .35, flat: 0, puff: 0 };
const KEYS = Object.keys(REST) as (keyof Hold)[];
/** How quickly each of them is got to (per second). */
const HASTE: Partial<Hold> = { shut: 11, locked: 13, beat: 12, rate: 9, stand: 14, trail: 9, reach: 12, crouch: 20, beak: 26, lid: 24, flat: 60, crest: 14, neck: 14 };

class Bird {
  readonly rig: CrowRig; readonly dice: Dice; readonly wing: WingBone[];
  /** Where it is (as the rules measure), and how it is going. */
  readonly p = new THREE.Vector3(0, -3, -30); readonly v = new THREE.Vector3(); private readonly was = new THREE.Vector3();
  role: Role = 'gone'; roleT = 0; time = 0;
  // On its way: from so far off, and as fast as it was going, to where it is wanted, in so many seconds.
  readonly from = new THREE.Vector3(); readonly rush = new THREE.Vector3(); readonly land = new THREE.Vector3(); gone = 1; of = 1; arc = 0; lands = false;
  /** Still on the old place, gathering itself (s). */
  wait = 0; old: Role = 'gone'; seated = false;
  // Which way it faces.
  yaw = 0; pitch = 0; roll = 0;
  readonly want: Hold = { ...REST }; readonly now: Hold = { ...REST };
  beat = 0; bob = 0;
  // Springs: how much it is squashed (+) or drawn out (-), where its head has got to, how its legs swing.
  squash = 0; squashV = 0; headYaw = 0; headYawV = 0; headPitch = 0; headPitchV = 0; tilt = 0; tiltTo = 0; swing = 0; swingV = 0; lean = 0;
  readonly gaze = new THREE.Vector3();
  // What it is feeling, and for how much longer (s).
  glee = 0; wince = 0; alarm = 0; fidget = 0; hop = 0; hopT = 1; hopOf = .3;
  /** What it sits on, out in the world; which of the pairs it belongs to, and which of their places it had last. */
  readonly spot = new THREE.Vector3(); had = -1; /** How far off it waits with nothing in its beak yet (m), and how firmly its beak is where it should be (0..1). */ deep = 40; firm = 0; skimmed = false; trodden = 9; spin = 0; spun = 0; drop = 0; hurry = 0; swell = 1;

  constructor(readonly i: number, readonly self: Self, like?: CrowRig) {
    this.rig = new CrowRig(like); this.dice = new Dice(0x31 + i * 977); this.wing = wings(this.rig); this.beat = i * .37; this.rig.root.scale.setScalar(self.size); this.rig.root.name = `Crow ${i + 1}`;
    CROW.joints.forEach(j => { const up = j.parent === null ? null : CROW.joints.find(o => o.id === j.parent)!, q = new THREE.Quaternion(); if (up) q.setFromRotationMatrix(restFrame(up.head, up.tail, up.front)); this.frame.push(q); this.back.push(q.clone().invert()); });
  }
  private readonly frame: THREE.Quaternion[] = []; private readonly back: THREE.Quaternion[] = [];

  /** It is put here, out of sight. */
  put(x: number, y: number, z: number): void { this.p.set(x, y, z); this.was.copy(this.p); this.v.set(0, 0, 0); this.gone = this.of = 1; this.wait = 0; this.seated = false; this.rig.cut(); }
  snap(): void { Object.assign(this.now, this.want); this.squash = this.squashV = this.headYawV = this.headPitchV = this.swing = this.swingV = 0; this.rig.cut(); }

  /** Off to where it is wanted next, which is `goal` just now and goes at `rush`. Every way there begins as fast as it was going and ends as gently as it should. */
  set(goal: THREE.Vector3, going: THREE.Vector3, seconds: number, o: { arc?: number; lands?: boolean; wait?: number } = {}): void {
    this.gone = 0; this.of = Math.max(1 / 60, seconds); this.arc = o.arc ?? 0; this.lands = !!o.lands; this.wait = this.seated ? o.wait ?? 0 : 0; this.seated = false; this.leave(goal, going);
  }
  private leave(goal: THREE.Vector3, going: THREE.Vector3): void { this.from.subVectors(this.p, goal); this.rush.subVectors(this.v, going); const most = 26; if (this.rush.length() > most) this.rush.setLength(most); this.land.set(0, this.lands ? -1.6 : 0, 0); }
  /** One step nearer. */
  go(goal: THREE.Vector3, going: THREE.Vector3, dt: number): void {
    if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0) { this.leave(goal, going); this.squashV -= 7; this.beat = .02; } else return; }
    this.gone = Math.min(this.of, this.gone + dt); const k = this.gone / this.of, a = 1 - k, T = this.of;
    this.p.copy(goal).addScaledVector(this.from, (1 + 2 * k) * a * a).addScaledVector(this.rush, k * a * a * T).addScaledVector(this.land, -k * k * a * T); this.p.y += this.arc * Math.sin(Math.PI * k) * a;
  }
  get there(): boolean { return this.gone >= this.of && this.wait <= 0; }
  get left(): number { return this.of - this.gone; }
  /** How fast it goes, from where it was. */
  measure(dt: number): void { if (dt > 0) { _v.subVectors(this.p, this.was).divideScalar(dt); this.lean += (clamp((_v.x - this.v.x) / dt * .02, -.8, .8) - this.lean) * follow(7, dt); const push = clamp((this.v.y - _v.y) / dt, -60, 60) * .05 + clamp((_v.z - this.v.z) / dt, -60, 60) * .03; this.swingV += push * dt * 14; this.v.copy(_v); } this.was.copy(this.p); }

  // ---------------------------------------------------------------- as bones --

  /** Turn a bone from rest about the crow's own axes: + about x is nose down, + about y is to its left, + about z is its left side up. */
  private turn(id: string, x: number, y = 0, z = 0): void { const i = this.rig.at(id); this.rig.bones[i].quaternion.copy(this.back[i]).multiply(_q.setFromEuler(_e.set(x, y, z, 'YXZ'))).multiply(this.frame[i]).multiply(this.rig.rest[i].q); }
  private both(id: string, x: number, y = 0, z = 0): void { this.turn(`${id}_l`, x, y, z); this.turn(`${id}_r`, x, -y, -z); }

  /** Squash, stretch and settle: whatever is wanted is got to in its own time. */
  settle(dt: number): void {
    const { now, want } = this; for (const k of KEYS) now[k] += (want[k] - now[k]) * follow(HASTE[k] ?? 10, dt);
    this.squashV += (-this.squash * 330 - this.squashV * 15) * dt; this.squash = clamp(this.squash + this.squashV * dt, -.6, 1);
    this.swingV += (-this.swing * 90 - this.swingV * 7) * dt; this.swing = clamp(this.swing + this.swingV * dt, -1, 1); this.time += dt; this.roleT += dt;
    this.beat += now.rate * dt; if (this.beat > 64) this.beat -= 64;
  }

  /** To where it looks: its head goes there by itself, a little too far, and comes back. */
  private look(dt: number): void {
    // (in the crow's own space, from between its eyes)
    _v.subVectors(this.gaze, this.p); _v.y -= .3 * this.self.size; _v.applyQuaternion(_p.copy(this.rig.root.quaternion).invert());
    let yaw = clamp(Math.atan2(_v.x, _v.z), -2.5, 2.5), pitch = clamp(-Math.atan2(_v.y, Math.hypot(_v.x, _v.z)), -1.3, 1.1); if (this.now.locked > .5) { yaw *= .3; pitch *= .3; }
    if (dt <= 0) { this.headYaw = yaw; this.headPitch = pitch; return; }
    this.headYawV += ((yaw - this.headYaw) * 210 - this.headYawV * 17) * dt; this.headYaw += this.headYawV * dt; this.headPitchV += ((pitch - this.headPitch) * 210 - this.headPitchV * 17) * dt; this.headPitch += this.headPitchV * dt; this.tilt += (this.tiltTo - this.tilt) * follow(12, dt);
  }

  pose(dt: number): void {
    const { rig, now: h, self, beat } = this, root = rig.root; rig.toRest();
    // On its feet it is lower by what its knees are bent; in the air it is up on the way down of its wings, and drops on the way up.
    const flying = 1 - h.stand, amp = h.beat * (1 - h.shut) * (1 - h.locked), b = beat - Math.floor(beat); this.bob = amp * .15 * self.size * (b < DOWNBEAT ? -Math.cos(Math.PI * b / DOWNBEAT) : Math.cos(Math.PI * (b - DOWNBEAT) / (1 - DOWNBEAT))) * flying;
    const bend = clamp(h.crouch + this.squash * .5, -.15, 1) * .95, a1 = .32 + bend, a2 = Math.asin(clamp((.158 * Math.sin(a1) + .022) / .184, -1, 1)); this.drop = (.32 - .158 * Math.cos(a1) - .184 * Math.cos(a2)) * self.size * h.stand;
    root.scale.setScalar(self.size * this.swell); root.position.copy(this.p); root.position.y += this.bob - this.drop; root.quaternion.setFromEuler(_e.set(this.pitch, this.yaw, this.roll, 'YXZ')); if (this.spin) root.quaternion.multiply(_q.setFromAxisAngle(_v.set(.8, .35, .5).normalize(), this.spin));
    this.look(dt);
    // Bulk.
    const s = clamp(this.squash, -.5, .9), flat = h.flat, puff = 1 + h.puff * .28, fat = self.fat; rig.bone('body_vol').scale.set(fat * puff * (1 + .3 * s + flat * .75), (1 + (fat - 1) * .7) * puff * (1 - .42 * s) * (1 - .72 * flat), (1 + (fat - 1) * .35) * puff * (1 + .12 * s + flat * .25));
    rig.bone('head_vol').scale.set(self.head * (1 + .16 * s + flat * .4), self.head * (1 - .2 * s - flat * .5), self.head * (1 + .06 * s)); rig.bone('scar_vol').scale.setScalar(self.scar ? 1 : .001);
    // Body, neck and head. The head keeps its own level whatever the body does under it, as a bird's does.
    const up = -h.up, wag = amp * .09 * stroke(beat - .1); this.turn('body', up + wag); const hy = this.headYaw, hp = this.headPitch - up - wag, tuck = clamp(-h.neck * 4, 0, 1), out = h.neck + self.neck;
    this.turn('neck_01', hp * .25 - tuck * .7 + h.locked * .5, hy * .3); this.turn('neck_02', hp * .3 + tuck * .35 + h.locked * .25, hy * .3); this.turn('head', hp * .45 + tuck * .35 - h.locked * .72, hy * .4, this.tilt - this.roll * .5 * flying * (Math.abs(this.roll) < 1.2 ? 1 : 0));
    rig.bone('neck_02').position.y += out * .5 - this.bob * .35; rig.bone('head').position.y += out * .5 - s * .03;
    this.turn('beak_upper', -.32 * h.beak); this.turn('beak_lower', .62 * h.beak); this.turn('crest', clamp((h.crest + self.crest) * .75, -.9, .9) + wag * 2);
    // Eyes. One of them has a life of its own.
    const lid = lerp(-.62, 1.3, clamp(h.lid, 0, 1)), wander = this.time * 1.1; this.turn('lid_l', lid, 0, h.cross * .42); this.turn('lid_r', lid - (self.rolled ? .25 : 0), 0, -h.cross * .42); this.turn('eye_l', 0, clamp(hy - this.headYaw, -.3, .3)); if (self.rolled) this.turn('eye_r', -.55 + .3 * Math.sin(wander), -.55 + .5 * Math.sin(wander * .63)); if (this.role === 'hit') { this.turn('eye_l', Math.sin(this.time * 19) * .6, Math.cos(this.time * 19) * .6); this.turn('eye_r', Math.cos(this.time * 17) * .6, Math.sin(this.time * 17) * .6); }
    this.wings(amp); this.legs(a1, a2, wag);
    // Tail: a rudder, a brake and a mood.
    this.turn('tail', -.1 + h.fan * .2 - h.up * .35 + wag * 1.6 + this.swing * .3, -this.lean * .4); this.both('tail', 0, .16 - h.fan * .75);
    root.updateMatrixWorld(true);
  }

  /** Down with everything open; up with the arm leading and the hand folded through after it. */
  private wings(amp: number): void {
    const { now: h, beat, self } = this, s0 = stroke(beat), s1 = stroke(beat - .08), s2 = stroke(beat - .17), into = drawnIn(beat), shut = clamp(h.shut + .4 * into * Math.min(1, amp), 0, 1), bulk = Math.max(0, self.fat - 1) * .11 + h.puff * .03;
    for (const w of this.wing) {
      const bone = this.rig.bones[w.i], q = bone.quaternion.copy(w.out).slerp(w.shut, w.id === 'wing_03' || w.id.startsWith('fan') ? clamp(shut * 1.08, 0, 1) : shut); if (h.locked > .001) q.slerp(w.locked, h.locked);
      const open = 1 - h.shut, air = open * (1 - h.locked * .8);
      if (w.id === 'wing_01') { q.multiply(_q.setFromAxisAngle(X, (h.high + amp * (.92 * s0 + .1)) * air - h.flat * .1)).multiply(_q.setFromAxisAngle(Y, w.k * amp * .22 * Math.sin(Math.PI * 2 * beat))); bone.position.x += w.k * bulk; }
      else if (w.id === 'wing_02') q.multiply(_q.setFromAxisAngle(X, amp * .6 * (s1 - s0) - h.high * .4 * air));
      else if (w.id === 'wing_03') q.multiply(_q.setFromAxisAngle(X, amp * .8 * (s2 - s1) + h.locked * Math.sin(this.time * 47) * .03));
      else if (w.id.startsWith('fan')) { const n = +w.id[5] - 2.5; q.multiply(_q.setFromAxisAngle(X, amp * .42 * (s2 - s0) + h.locked * Math.sin(this.time * 53 + n) * .04)).multiply(_q.setFromAxisAngle(Z, w.k * n * (.05 * open - .12 * into * amp))); if (self.bent && w.k > 0 && w.id === 'fan_02') q.multiply(_q.setFromAxisAngle(X, .95)).multiply(_q.setFromAxisAngle(Z, -.35)); }
      else q.multiply(_q.setFromAxisAngle(X, amp * .3 * (s1 - s0)));
    }
  }

  private legs(a1: number, a2: number, wag: number): void {
    const { now: h } = this, b1 = a1 - .32, b2 = a2 - .39, sum = Math.max(1, h.stand + h.trail + h.reach), st = h.stand / sum, tr = h.trail / sum, re = h.reach / sum, any = 1 - st - tr - re, kick = this.time * 15, sway = this.swing * (1 - st) + wag;
    for (const [side, k] of [['l', 1], ['r', -1]] as const) {
      const wild = any * Math.sin(kick + k * 1.4), splay = h.flat * 1.25 + any * .5;
      this.turn(`thigh_${side}`, st * b1 + tr * 1.3 - re * .95 + wild * 1.1 + sway * .5, 0, k * splay); this.turn(`shin_${side}`, st * (-b2 - b1) + tr * .1 - re * .25 + wild * .7 + sway * .7 * k * .6); this.turn(`foot_${side}`, st * b2 + tr * 1.05 - re * .1 + wild * .6); this.turn(`toes_${side}`, st * .12 + tr * .5 - re * .55);
    }
  }
}

// ------------------------------------------------------------- what flies off them --

const DOWNS = 72;
/** Feathers: they are thrown out in a ball, stop almost at once, and then take their time, rocking. One place is kept for a straw. */
class Feathers {
  readonly mesh: THREE.InstancedMesh; private readonly p = new Float32Array(DOWNS * 3); private readonly was = new Float32Array(DOWNS * 3); private readonly v = new Float32Array(DOWNS * 3); private readonly life = new Float32Array(DOWNS); private readonly size = new Float32Array(DOWNS); private readonly turn = new Float32Array(DOWNS);
  private next = 1; private drawn = true; private readonly dice = new Dice(0x7e1);
  constructor(parent: THREE.Object3D) {
    this.mesh = new THREE.InstancedMesh(feather(1, .32, .03).translate(0, -.5, 0), new THREE.MeshLambertMaterial({ color: 0xffffff }), DOWNS); this.mesh.name = 'Crow feathers'; this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.userData.noShadow = true;
    for (let i = 0; i < DOWNS; i++) this.mesh.setColorAt(i, _c.set(i ? i % 4 ? COAL : SLATE : STRAW)); parent.add(this.mesh); this.clear();
  }
  /** World places. `along`: how fast what they come off is going down the road (m/s). */
  burst(x: number, y: number, z: number, count: number, hard: number, along: number): void {
    const { dice } = this; for (let n = 0; n < count; n++) {
      const i = this.next, k = i * 3, a = dice.range(0, Math.PI * 2), up = dice.range(-.5, 1), flat = Math.sqrt(1 - up * up), s = hard * dice.range(.4, 1); this.next = i + 1 >= DOWNS ? 1 : i + 1;
      this.p[k] = this.was[k] = x + Math.cos(a) * flat * .2; this.p[k + 1] = this.was[k + 1] = y + up * .2; this.p[k + 2] = this.was[k + 2] = z; this.v[k] = Math.cos(a) * flat * s; this.v[k + 1] = up * s + 1; this.v[k + 2] = Math.sin(a) * flat * s - along; this.life[i] = dice.range(1.1, 2); this.size[i] = dice.range(.2, .42); this.turn[i] = dice.range(0, 6.28);
    }
  }
  step(dt: number, along: number): void {
    this.was.set(this.p); for (let i = 1; i < DOWNS; i++) {
      if (this.life[i] <= 0) continue; this.life[i] -= dt; const k = i * 3, slow = Math.exp(-dt * 4.5), rock = Math.sin(this.life[i] * 7 + this.turn[i]);
      // (the air he goes through is dragged along with him a little, or they would be gone before they were seen)
      this.v[k] = this.v[k] * slow + rock * 7 * dt; this.v[k + 1] = this.v[k + 1] * slow - (3.2 + 2 * Math.abs(rock)) * dt * 1.6; this.v[k + 2] = (this.v[k + 2] + along * .72) * slow - along * .72; for (let n = 0; n < 3; n++) this.p[k + n] += this.v[k + n] * dt; if (this.p[k + 1] < .05) this.life[i] = 0;
    }
  }
  clear(): void { this.life.fill(0); this.drawn = true; this.present(1); }
  /** What is held in a beak: from one end to the other, or nothing. */
  readonly held = { on: false, a: new THREE.Vector3(), b: new THREE.Vector3() };
  present(alpha: number): void {
    let any = this.held.on; for (let i = 1; i < DOWNS && !any; i++) any = this.life[i] > 0; if (!any && !this.drawn) { this.mesh.visible = false; return; } this.mesh.visible = true; this.drawn = any;
    for (let i = 1; i < DOWNS; i++) {
      const k = i * 3; if (this.life[i] <= 0) { this.mesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); continue; }
      const rock = this.life[i] * 7 + this.turn[i], size = this.size[i] * clamp(this.life[i] * 3, 0, 1); _v.set(lerp(this.was[k], this.p[k], alpha), lerp(this.was[k + 1], this.p[k + 1], alpha), lerp(this.was[k + 2], this.p[k + 2], alpha));
      this.mesh.setMatrixAt(i, _m.compose(_v, _q.setFromEuler(_e.set(1.2 + Math.sin(rock) * .7, this.turn[i] + rock * .2, Math.cos(rock) * .9, 'YXZ')), _s.setScalar(size)));
    }
    const { on, a, b } = this.held; if (!on) this.mesh.setMatrixAt(0, _m.makeScale(0, 0, 0)); else { const l = _w.subVectors(b, a).length(); this.mesh.setMatrixAt(0, _m.compose(_v.addVectors(a, b).multiplyScalar(.5), _q.setFromUnitVectors(Y, _w.divideScalar(Math.max(1e-4, l))), _s.set(.15, l, 1))); }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** The glow about what is lit: a beak and two feet to each of them. A beak is no more than a few dots when it breaks out of the wheat, and has to be seen as what it is. */
class Lights {
  readonly mesh: THREE.InstancedMesh; private readonly look: THREE.InstancedBufferAttribute; private n = 0;
  constructor(parent: THREE.Object3D) {
    const g = new THREE.PlaneGeometry(2, 2); this.look = new THREE.InstancedBufferAttribute(new Float32Array(CROWS * 3), 1).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute; g.setAttribute('lit', this.look);
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false, uniforms: { uPale: { value: new THREE.Color(PALE) } },
      vertexShader: 'attribute float lit; varying vec2 vAt; varying float vLit; void main(){ vAt = position.xy; vLit = lit; vec4 at = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.); float size = instanceMatrix[0].x; at.xy += position.xy * max(size, -at.z * .026 * step(.24, size)); at.z += .12; gl_Position = projectionMatrix * at; }',
      fragmentShader: `uniform vec3 uPale; varying vec2 vAt; varying float vLit; void main(){ float r = length(vAt), a = min(1., pow(max(0., 1. - r), 1.7) * 1.15) * vLit; if (a < .01) discard; gl_FragColor = vec4(uPale, a);
        #include <colorspace_fragment>
      }` }), CROWS * 3);
    this.mesh.name = 'Beaks alight'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.userData.noShadow = true; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.visible = false; this.mesh.count = 0; parent.add(this.mesh);
  }
  begin(): void { this.n = 0; }
  add(at: THREE.Vector3, size: number, lit: number): void { this.mesh.setMatrixAt(this.n, _m.makeScale(size, size, size).setPosition(at)); this.look.setX(this.n++, lit); }
  end(): void { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.mesh.instanceMatrix.needsUpdate = true; this.look.needsUpdate = true; } }
}

// ---------------------------------------------------------------- the gang --

/** What there is to sit on at Mayfield, by the names the field has for it, and where on each: two places beside one another. The line runs down the left side
 * of the road, and they keep to the end of it that is near a pole, where it does not swing. (x and z about the thing itself, y over the ground.) */
const SEATS: Readonly<Record<string, readonly V3[]>> = {
  Telegraph: [[.8, 7.98, 0], [1.1, 7.93, -1.75]],
  Fences: [[9.3, 1.39, 0], [13.1, 1.39, 0]],
  Hedges: [[9.3, 1.48, 0], [-9.3, 1.48, 0]],
};

export class HankCrows implements Part {
  readonly birds: Bird[] = []; private readonly down: Feathers; private readonly lights: Lights;
  private readonly pairs = [{ n: 0, z: 0, side: -1 as Side }, { n: 0, z: 0, side: 1 as Side }];
  private time = 0; private aloft = 0; private perched = 99; private sighed = 99; private quiet = 0; private readonly goal = new THREE.Vector3(); private readonly going = new THREE.Vector3(); private readonly boots = new THREE.Vector3(); private readonly eyes = new THREE.Vector3();

  constructor(private readonly stage: Stage, private readonly hank: HankActor) {
    for (let i = 0; i < CROWS; i++) { const bird = new Bird(i, GANG[i], this.birds[0]?.rig); this.birds.push(bird); stage.carriage.add(bird.rig.root); }
    this.down = new Feathers(stage.field); this.lights = new Lights(stage.carriage);
  }

  // ------------------------------------------------------------ whose turn --

  /** What each of them is about just now. The rules come first; and what they will ask for next is got ready for. */
  private role(b: Bird, fight: HankFight): Role {
    const rule = fight.crows[b.i]; if (rule.mode !== 'off') return rule.mode;
    if (fight.view === 'pole') return AT_LAST[b.i] ? this.perched > AT_LAST[b.i].after && this.perched < 90 ? 'home' : 'gyre' : 'gyre';
    if (!fight.rider.alive && fight.deadT > .12 + b.i * .07) return 'jeer';
    if (fight.cut || fight.gone) return 'gyre';
    // (they get down into the wheat as he is let down on to the road, and stay there till they have had their turn)
    if (fight.beat === 'skims' ? !b.skimmed : fight.stop === 0 && fight.health <= 7 && fight.act === 'ride') return 'lurk';
    if (fight.stop === 2 && b.i >= 4) return 'far';
    if (ON_HIM[b.i] && fight.stop === 0 && (fight.act === 'post' || fight.clock <= 0)) return 'him';
    return b.i === 0 || b.i === 5 ? 'escort' : 'roost';
  }

  /** The point it is wanted at, and how fast that goes (both as the rules measure). For one that sits, that is where its feet are. */
  private aim(b: Bird, fight: HankFight): void {
    const { goal, going, stage } = this, rule = fight.crows[b.i], s = b.self.size, t = this.time; going.set(0, 0, 0);
    switch (b.role) {
      case 'rise': case 'skim': case 'hit': goal.set(rule.x, b.role === 'hit' ? Math.max(rule.y, .25) : rule.y, rule.z); if (b.role === 'skim') going.z = 21; break;
      case 'wire': goal.set(rule.x, fight.wire?.high ?? rule.y, fight.wire?.z ?? rule.z); going.z = 17; break;
      case 'stair': goal.set(rule.x, rule.y, rule.z); break;
      case 'him': case 'home': this.onHim(b, b.role === 'him' ? ON_HIM[b.i] : AT_LAST[b.i].on, goal); if (b.role === 'home') going.z = stage.pace; break;
      case 'roost': goal.copy(b.spot); goal.z -= stage.z; going.z = stage.pace; break;
      case 'escort': { const k = b.i ? 1 : -1, air = smooth(this.aloft); goal.set(k * lerp(12, 22, air) + 1.2 * Math.sin(t * .83 + b.i), 3.1 + .3 * air + (b.i ? .5 : 0) + .5 * Math.sin(t * 1.27 + b.i * 2), -14 + 2 * air - (b.i ? 1.5 : 0) + 1.3 * Math.sin(t * .61 + b.i * 3)); break; }
      case 'lurk': goal.set(this.lurking(b.i) * (LURK_X + .3 * Math.sin(t * 3 + b.i)), -.75, LURK_Z + b.i * .4); break;
      // (where they will be given the next one, ends in beaks: there is no wire in the air that nobody has)
      case 'far': goal.set((b.i === 4 ? -1 : 1) * 13, WIRE + .12 * Math.sin(t * 1.7 + b.i), -b.deep + .25 * Math.sin(t * .9 + b.i * 2)); break;
      case 'gyre': {
        const at = this.after(fight), a = t * (at ? .7 : .95) + b.i * Math.PI / 3, up = fight.thrown < 90 ? 3 * smooth(fight.thrown) : 0; if (at) { goal.set(stage.pole.x + 11 * Math.cos(a), 9 + 1.6 * Math.sin(a * 1.7 + b.i), stage.pole.z - stage.z - 20 + 8 * Math.sin(a)); going.z = stage.pace; break; }
        // (the three that are to be stepped on keep to the middle, each of them as high as its step will be: whichever side that is on, it is not far)
        if (b.i < 3) goal.set(4 * Math.cos(a), [5.5, 17, 20][b.i] + Math.sin(a * 1.3), -8 + 1.5 * Math.sin(a)); else goal.set(16 * Math.cos(a), 10.5 + 3 * Math.sin(a * 1.3 + b.i * 1.9), -16 + 6 * Math.sin(a));
        goal.y += up; break;
      }
      // (he is down: the whole gang comes in over him to say so)
      case 'jeer': { const n = b.i - 2.5; goal.set(clamp(stage.rider.x, -5, 5) * .6 + n * 2.7, 4.3 + (b.i % 2) * 1.3 + .7 * Math.abs(Math.sin(t * 5.2 + b.i * 1.3)), -4 + Math.abs(n) * .5 - (b.i % 2) * 1.2); goal.y += 1.7 * smooth((3.4 - Math.abs(goal.x - fight.hank.x)) / 2); break; }
      case 'gone': goal.set(0, -5, 40); break;
    }
    if (b.role === 'him' || b.role === 'roost' || b.role === 'home') goal.y += .45 * s;
  }
  /** Off to the pole he is thrown at, all of them after him, while he is still in the air. */
  private after(fight: HankFight): boolean { return fight.view === 'pole' || fight.view === 'throw' && fight.thrown > .2 && fight.thrown < 90; }
  private lurking(i: number): Side { return i === 2 || i === 5 ? 1 : -1; }

  /** Where there is room on him, in the rules' space. */
  private onHim(b: Bird, name: string, out: THREE.Vector3): void {
    const { rig } = this.hank, carriage = this.stage.carriage; rig.socket(name, out, _u);
    if (name === 'crown') out.addScaledVector(_u, this.hank.hat?.root.visible ?? true ? HAT.sockets.top.at[1] : .01);
    else { // (on his arm, and for one of them, once he has settled, along it to within reach of a collar)
      const along = -.42 * this.tug + (b.role === 'home' && b.i === 5 ? .5 * smooth((this.sighed + .15) / .16) * .62 + .5 * smooth((this.sighed - .1) / .16) * .62 : 0); if (b.role === 'home' && b.i === 5) out.lerp(_w.setFromMatrixPosition(rig.bone(name === 'perch_l' ? 'upperarm_l' : 'upperarm_r').matrixWorld).setY(out.y), along);
    }
    out.applyMatrix4(_m.copy(carriage.matrixWorld).invert());
  }
  /** How far back it has hauled on that straw (0..1): once, to see; and again, with both feet. */
  private get tug(): number { const s = this.sighed; return s > .56 && s < .8 ? .6 * Math.sin((s - .56) / .24 * Math.PI) : s > .82 && s < 1.12 ? smooth((s - .82) / .2) : s >= 1.12 && s < 1.5 ? 1 - smooth((s - 1.12) / .38) : 0; }

  /** Out of the picture, wherever the lens is: behind it, or off to a side of it. (Where it is on its way to somewhere else there is no telling, and nobody is.) */
  private unseen(p: THREE.Vector3, view: string): boolean {
    if (p.y < -.4) return true; if (view === 'pole' || view === 'throw' || view === 'cut') return false; const lens = this.stage.lens, depth = lens.z - this.stage.z - p.z; return depth < .4 || Math.abs(p.x - lens.x) > depth * .6 * this.stage.aspect * 1.05 + 1.6;
  }

  /** The next place on the wires for one of a pair, so far on that it has time to get there and be seen sitting. */
  private roost(b: Bird, ahead: number): void {
    const pair = this.pairs[b.i < 3 ? 0 : 1]; if (b.had === pair.n) { pair.n++; pair.side = b.dice.next() < .75 ? -pair.side as Side : pair.side; pair.z = this.stage.z - ahead - b.dice.range(0, 12); } b.had = pair.n; this.seat(b, pair.side, pair.z, this.birds);
  }
  /** A place of its own: where one of the others sits already, or is on its way to, it goes on to the next pole. */
  private seat(b: Bird, side: Side, z: number, others: readonly Bird[]): void { for (let i = 0; i < 4; i++) { this.perch(side, z - i * 36, b.i % 2, b.spot); if (!others.some(o => o !== b && o.role === 'roost' && o.spot.distanceToSquared(b.spot) < 1)) return; } }
  /** The nearest there is to that, out in the world. (With nothing to sit on, the air over the hedge has to do.) */
  private perch(side: Side, z: number, n: number, out: THREE.Vector3): void {
    let best = 60; out.set(side * 12, 6, z); for (const [name, seats] of Object.entries(SEATS)) {
      const row = this.rows.get(name); if (!row) continue; const post = name !== 'Telegraph', [x, y, dz] = seats[n]; if (post && name === 'Hedges' && n) continue;
      for (let i = 0; i < row.count; i++) { row.getMatrixAt(i, _m); const at = _m.elements[14], x0 = _m.elements[12], off = Math.abs(at - z) + (post ? 0 : side > 0 ? 18 : 0); if (off < best) { best = off; out.set(post ? side * x : x0 + x, y, at + dz); } }
    }
  }
  private readonly rows = new Map<string, THREE.InstancedMesh>();
  /** One that nobody can see comes up from behind, along the outside, and goes by. */
  private behind(b: Bird, side: number, role: Role): void { const z = this.stage.lens.z - this.stage.z; b.put(side * Math.max(b.dice.range(12, 15), role === 'roost' ? Math.abs(b.spot.x) * .82 : 0), b.dice.range(3.6, 5.6), z + 1.5); b.v.set(0, 0, -13); b.yaw = Math.PI; b.pitch = b.roll = 0; Object.assign(b.want, REST); b.snap(); }

  // ----------------------------------------------------------- from one to the next --

  private begin(b: Bird, role: Role, fight: HankFight, was: Role): void {
    const view = fight.view, hidden = b.role === 'gone' || this.unseen(b.p, view), dice = b.dice; b.old = was; b.role = role; b.roleT = 0; b.hurry = 0; if (role === 'far') b.deep = fight.wireFrom; const far = (): number => _v.subVectors(this.goal, b.p).length();
    if (role !== 'hit') { b.spin = turned(b.spin); b.spun = 0; }
    switch (role) {
      case 'rise': {
        const side = Math.sign(b.p.x) || 1; if (b.p.y > -.3 || Math.abs(b.p.z - LURK_Z) > 6) { if (hidden) b.put(this.lurking(b.i) * LURK_X, -.7, LURK_Z); } b.skimmed = true;
        this.aim(b, fight); b.v.set(-side * 5, 13, 0); b.set(this.goal, this.going, .55); b.yaw = -side * 1.7; b.pitch = -.9; b.beat = DOWNBEAT * .1; b.squashV = -9; b.want.beat = b.now.beat = 1.15; b.now.shut = .8;
        this.stage.straw.burst(b.p.x, .9, this.stage.z + b.p.z, { count: 34, speed: 8, up: 8, size: .34, life: 1.1, gravity: 11, spread: .9, along: this.stage.pace * .9, color: 0xf0cf5a, to: 0xa87f34 }); this.down.burst(b.p.x, 1.1, this.stage.z + b.p.z, 3, 4, this.stage.pace); break;
      }
      case 'skim': b.beat = 0; b.gone = b.of; break;
      case 'hit': b.gone = b.of; b.spun = (dice.next() < .5 ? -1 : 1) * dice.range(13, 17); if (was === 'stair') { b.wait = 0; this.aim(b, fight); b.set(this.goal, this.going, .3); } else { this.down.burst(b.p.x, b.p.y, this.stage.z + b.p.z, 18, 9, this.stage.pace); b.squashV += 14; } break;
      case 'wire': this.aim(b, fight); if (hidden) b.put(this.goal.x, this.goal.y, this.goal.z); b.set(this.goal, this.going, clamp(far() / 22, .12, .5)); break;
      case 'stair': this.aim(b, fight); if (hidden) b.put(Math.sign(this.goal.x || 1) * 24, this.goal.y + 3, -10); b.set(this.goal, this.going, clamp(far() / 26, .3, .6)); b.trodden = 9; break;
      case 'him': this.aim(b, fight); b.set(this.goal, this.going, clamp(far() / 32, .75, 1.3) + (b.i % 3) * .1, { lands: true, arc: 1.2 }); break;
      case 'home': this.aim(b, fight); b.set(this.goal, this.going, clamp(far() / 24, .8, 1.3), { lands: true, arc: .4 }); break;
      case 'roost': {
        if (hidden) { this.roost(b, 48 + this.stage.pace * 2.7); this.behind(b, Math.sign(b.spot.x), role); b.v.z = -9; this.aim(b, fight); b.set(this.goal, this.going, 2.5 + (b.i % 2) * .3, { lands: true, arc: 1.4 }); }
        else { this.roost(b, 40 + this.stage.pace * 1.9); this.aim(b, fight); b.set(this.goal, this.going, 1.9 + (b.i % 2) * .3, { lands: true, arc: 2.5, wait: was === 'him' ? .06 + (b.i % 3) * .12 : .12 }); } if (was === 'him') { b.alarm = 1.2; this.down.burst(b.p.x, b.p.y, this.stage.z + b.p.z, 4, 3, this.stage.pace); } break;
      }
      case 'lurk': case 'escort': case 'far': case 'gyre': case 'jeer': if (hidden && role !== 'lurk') this.behind(b, role === 'far' ? b.i === 4 ? -1 : 1 : b.i ? 1 : -1, role); this.aim(b, fight); if (hidden && role === 'lurk') { b.put(this.goal.x, this.goal.y, this.goal.z); break; } b.set(this.goal, this.going, role === 'lurk' ? .7 + b.i * .11 : role === 'jeer' ? clamp(far() / 34, .45, 1.5) : clamp(far() / 15, .7, 2.6), { arc: role === 'lurk' ? 1.6 : .6, wait: .12 }); break;
      case 'gone': break;
    }
  }

  reset(fight: HankFight): void {
    this.stage.field.traverse(o => { if (SEATS[o.name] && (o as THREE.InstancedMesh).isInstancedMesh) this.rows.set(o.name, o as THREE.InstancedMesh); });
    this.time = 3; this.left = false; this.aloft = 0; this.perched = this.sighed = 99; this.quiet = 0; this.down.clear(); this.down.held.on = false; this.pairs.forEach((p, i) => { p.n = 0; p.side = i ? 1 : -1; p.z = this.stage.z - (i ? 58 : 34); });
    for (const b of this.birds) {
      b.skimmed = false; b.swell = 1; b.glee = b.wince = b.alarm = 0; b.trodden = 9; b.had = 0; b.role = this.role(b, fight); b.roleT = 5; b.spin = b.spun = 0; b.dice.reset(0x31 + b.i * 977 + fight.stop * 31); b.fidget = b.dice.range(.6, 2.4); b.hopT = 1; b.hop = 0;
      if (b.role === 'roost') { const pair = this.pairs[b.i < 3 ? 0 : 1]; this.seat(b, pair.side, pair.z, this.birds.slice(0, b.i)); }
      b.deep = fight.wireFrom; b.firm = b.role === 'far' ? 1 : 0; b.rig.heat.value = 0; this.aim(b, fight); b.put(this.goal.x, this.goal.y, this.goal.z); b.seated = b.role === 'him' || b.role === 'roost'; b.v.set(0, 0, 0); this.mind(b, fight, 0); b.snap(); this.face(b, fight, 0); b.pose(0); b.rig.keep(); b.rig.root.visible = b.role !== 'gone' && b.role !== 'lurk';
    }
  }

  // ---------------------------------------------------------------- a step --

  step(dt: number, fight: HankFight, notes: readonly Note[]): void {
    this.time += dt; this.aloft = clamp(this.aloft + (fight.view === 'road' ? -dt : dt) / 1.5, 0, 1); this.perched += dt; this.sighed += dt; const { stage } = this, r = fight.rider;
    // (his boots, and what a crow looks at)
    this.boots.set(bootsX(stage.rider.x, r.angle, r.flying), bootsY(stage.rider.y, r.angle, r.flying), 0); this.eyes.set(stage.rider.x, stage.rider.y + 1.4, 0);
    stage.carriage.updateWorldMatrix(true, false); for (const note of notes) this.hear(note);
    for (const b of this.birds) this.one(b, fight, dt); this.left = this.after(fight); this.down.step(dt, stage.pace);
  }

  private hear(n: Note): void {
    for (const b of this.birds) {
      if (n.say === 'struck-him' || n.say === 'dead' || n.say === 'clip') b.glee = Math.max(b.glee, n.say === 'clip' ? 1 : 4 + b.i * .13);
      else if (n.say === 'tock') { b.wince = .55 + b.i * .03; if (b.role === 'roost' || b.role === 'escort') this.down.burst(b.p.x, b.p.y, this.stage.z + b.p.z, 1, 2, this.stage.pace); }
      else if (n.say === 'bolt' || n.say === 'reap' && b.role === 'escort' || n.say === 'over') b.wince = Math.max(b.wince, .3);
      if (n.say === 'stair' && b.role === 'stair' && Math.hypot(n.x - b.p.x, n.y - b.p.y) < 4) { b.trodden = 0; }
    }
    if (n.say === 'perch') this.perched = 0; else if (n.say === 'sigh') this.sighed = 0; else if (n.say === 'stair') this.down.burst(n.x, n.y, this.stage.z + n.z, 12, 7, this.stage.pace);
  }

  private one(b: Bird, fight: HankFight, dt: number): void {
    const rule = fight.crows[b.i], role = this.role(b, fight), was = b.role; b.rig.recall(); if (fight.beat !== 'skims' && rule.mode === 'off') b.skimmed = false;
    if (role !== was) this.begin(b, role, fight, was);
    // (a step that is wanted on the other side after all: over there, and sharp about it)
    else if (role === 'stair' && Math.hypot(rule.x - this.last[b.i].x, rule.y - this.last[b.i].y) > 2) this.begin(b, role, fight, was);
    // (they were all round the rider, and it is somewhere else that they are wanted now: they fly there, and are not found there)
    else if (role === 'gyre' && this.after(fight) && !this.left) this.begin(b, role, fight, was);
    // (gone by, and out of the picture: on to the next)
    else if (role === 'roost' && b.there && this.unseen(b.p, fight.view) && b.p.z > -8) this.begin(b, role, fight, was);
    this.last[b.i].set(rule.x, rule.y);
    b.glee = Math.max(0, b.glee - dt); b.wince = Math.max(0, b.wince - dt); b.alarm = Math.max(0, b.alarm - dt); b.trodden += dt;
    // (the next one starts from nearer by, once he has been hit: they come in to there, and are not there all at once)
    if (role === 'far') b.deep += (fight.wireFrom - b.deep) * follow(1.2, dt);
    this.aim(b, fight); const waited = b.wait > 0; this.move(b, dt); this.mind(b, fight, dt); b.measure(dt); this.face(b, fight, dt); b.settle(dt); b.pose(dt); b.firm = b.role === 'wire' ? 1 : clamp(b.firm + (b.role === 'far' && b.there ? dt * 3 : -dt * 6), 0, 1); if (b.firm > 0 || b.role === 'stair' || b.trodden < .5) this.pin(b);
    if (waited && b.wait <= 0) this.down.burst(b.p.x, b.p.y, this.stage.z + b.p.z, 1, 3, this.stage.pace);
    b.rig.heat.value = b.role === 'rise' ? smooth(b.roleT / .5) : b.role === 'skim' ? 1 : Math.max(0, b.rig.heat.value - dt * 9);
    // (a crow is a small thing at forty metres, and one that matters is to be seen at forty metres: it is drawn up big with it, and is its own size by the time it gets there)
    b.swell += ((b.role === 'rise' || b.role === 'skim' ? 1 + .55 * smooth(-b.p.z / 26) : b.role === 'wire' ? 1.12 + .55 * smooth(-b.p.z / 30) : b.role === 'stair' || b.trodden < .5 ? 1.3 : 1) - b.swell) * follow(b.role === 'rise' ? 9 : 14, dt);
    b.rig.root.visible = b.role !== 'gone' && !(b.role === 'lurk' && b.p.y < -.4) && !(b.role === 'hit' && b.p.y < .3 && Math.abs(b.p.x) > 7.4); b.rig.keep();
  }
  private readonly last = Array.from({ length: CROWS }, () => new THREE.Vector2()); private left = false;

  /** From where it was to where it should be. */
  private move(b: Bird, dt: number): void {
    const { goal, going, stage } = this, sits = b.role === 'roost' || b.role === 'him' || b.role === 'home', landed = b.there;
    // (it is still on what it sat on: a wire that is being left behind, or an arm that has begun to move)
    if (b.wait > 0) { if (b.old === 'roost') b.p.z += stage.pace * dt; else if (b.old === 'him') { this.onHim(b, ON_HIM[b.i], _s); b.p.set(_s.x, _s.y + .45 * b.self.size, _s.z); } }
    if (b.role === 'hit' && b.trodden < .16) { // Under his boots, and nowhere else, for as long as it takes to be sorry.
      const k = smooth(b.trodden / .05); b.p.lerp(_v.set(this.boots.x, this.boots.y, -.15), k * .55); b.from.subVectors(b.p, goal); b.rush.set(0, 0, 0); b.gone = 0; b.of = .25; return;
    }
    b.go(goal, going, dt);
    if (sits && !landed && b.there) { // Down: all of it arrives, and then the rest of it does.
      b.seated = true; b.squashV += 9 * Math.sqrt(b.self.fat); b.swingV += 6; b.roleT = 0; b.fidget = b.dice.range(.5, 1.6); if (b.role !== 'roost') this.down.burst(b.p.x, b.p.y, stage.z + b.p.z, 1, 1.5, stage.pace); if (b.role === 'home') for (const o of this.birds) if (o !== b && o.role === 'home' && o.there) { o.squashV += 5; o.alarm = Math.max(o.alarm, .35); this.jump(o, .16, .28); }
    }
    // A hop.
    if (b.hopT < 1) { const before = b.hopT; b.hopT = Math.min(1, b.hopT + dt / b.hopOf); if (before < 1 && b.hopT >= 1) b.squashV += 5; b.p.y += b.hop * 4 * b.hopT * (1 - b.hopT); }
    if (b.role === 'lurk' && b.there && this.quiet <= 0) { // Something is keeping up with him, in there.
      this.quiet = .05; stage.straw.burst(b.p.x, .85, stage.z + b.p.z, { count: 1, speed: 2, up: 5, size: .3, life: .6, gravity: 11, spread: .4, along: stage.pace * .8, color: 0xf0cf5a, to: 0xa87f34 });
    }
    this.quiet -= dt;
  }
  private jump(b: Bird, high: number, seconds: number): void { if (b.hopT < 1 || !b.seated) return; b.hop = high * b.self.size; b.hopOf = seconds; b.hopT = 0; b.squashV -= 5; }

  /** How it holds itself, for what it is about and how it feels about that. */
  private mind(b: Bird, fight: HankFight, dt: number): void {
    const { want: w, self, dice } = b, t = b.roleT, tempo = self.tempo; Object.assign(w, REST); w.rate = 2.7 * tempo; b.tiltTo = 0; b.gaze.copy(this.eyes); const far = Math.max(0, -b.p.z); b.gaze.x *= 1 + far / 22;
    const sits = b.seated, gathers = b.wait > 0;
    if (gathers) { w.shut = .55; w.high = .9; w.stand = 1; w.trail = 0; w.crouch = .9; w.up = .2; w.beat = 0; w.neck = -.05; w.crest = .8; w.lid = .05; b.beat = 0; }
    else if (sits) this.sit(b, fight, dt);
    else {
      // In the air. It works going up, and rests coming down; and puts everything out in front of it when there is something to stand on.
      const climb = b.v.y, fast = b.gone < b.of ? 1 : 0; w.beat = clamp(.72 + climb * .05 + fast * .2, .25, 1.15); w.rate = (2.6 + clamp(climb * .12, -.6, 1.2) + (b.alarm > 0 ? 1.8 : 0)) * tempo; w.high = .14 + clamp(-climb * .03, 0, .3); if (b.alarm > 0) { w.beak = .55 + .4 * Math.sin(b.time * 24); w.lid = 0; w.crest = 1; w.trail = .4; }
      if (b.lands && b.gone < b.of && b.left < .5) { const k = smooth(1 - b.left / .5); w.reach = 1; w.trail = 0; w.fan = 1; w.beat = .95; w.rate = 4.4 * Math.sqrt(tempo); w.high = .4 * k; w.neck = .03; w.lid = .1; }
    }
    if (b.role === 'rise') { const caw = t > .2 && t < .78; w.beat = 1.15; w.rate = 3.3; w.beak = caw ? .85 + .15 * Math.sin(t * 60) : .1; w.cross = .8; w.lid = .3; w.crest = caw ? 1 : .2; w.fan = .8; w.trail = .7; b.gaze.x = this.eyes.x; }
    else if (b.role === 'skim') { // One beat, and it is an arrow.
      const beat = t < .3; w.beat = beat ? 1.25 : 0; w.rate = beat ? 1 / .75 : 1; w.locked = t > .2 ? 1 : 0; w.high = 0; w.neck = .05; w.cross = 1; w.lid = .38; w.crest = -.6; w.fan = 0; w.beak = b.p.z > -14 ? .5 : .06; b.gaze.set(b.p.x, 1.1, b.p.z + 12);
    } else if (b.role === 'hit') {
      const flat = b.trodden < .15; w.shut = .3 + .25 * Math.sin(b.time * 13 + 1); w.beat = .7; w.rate = 7; w.trail = 0; w.puff = flat ? 0 : 1; w.beak = .9; w.lid = flat ? 0 : .15; w.crest = 1; w.fan = 1; w.flat = flat ? 1 : 0; if (flat) { w.shut = 0; w.beat = 0; w.high = 0; w.neck = -.07; w.beak = 1; } b.gaze.set(b.p.x, b.p.y + 1, b.p.z + 3);
    } else if (b.role === 'wire') { // It weighs more than both of them, it is hot, and it was not their idea.
      w.beat = 1.05; w.rate = 4.2 * Math.sqrt(tempo); w.high = .2; w.cross = -.7; w.lid = .58 + .4 * Math.sin(b.time * 5 + b.i * 2); w.crest = -.5; w.fan = 1; w.neck = .1; w.trail = .55; w.reach = .2; w.beak = .12; b.gaze.set(0, 2, b.p.z + 9); if (b.glee > 0) { w.lid = .1; w.cross = .4; }
      // (they hang there with it, and look at one another; and then it is all wings)
      const comes = fight.wire && b.roleT > .2 && b.v.z > 3; if (!comes && b.v.z < 1) { w.rate *= .82; b.gaze.set(-b.p.x, b.p.y + .4, b.p.z + 3); w.crest = .3; } else if (comes && b.p.z > -15) { w.rate *= 1.35; w.beat = 1.2; w.cross = .8; w.lid = .3; w.neck = .14; w.reach = 0; w.trail = 1; }
    } else if (b.role === 'stair') {
      // How near he is, is how it feels.
      const near = smooth(1 - (_v.subVectors(this.boots, b.p).length() - 2.5) / 11), shake = near * near; w.beat = .5; w.rate = lerp(4, 7.5, near); w.high = -.05; w.neck = lerp(.02, -.1, near); w.lid = lerp(.2, 0, near); w.cross = -1; w.crest = lerp(0, 1, near); w.beak = lerp(.1, .8, near) * (near > .6 ? .8 + .2 * Math.sin(b.time * 40) : 1); w.fan = 1; w.trail = .3; w.puff = -.25 * near; b.gaze.copy(this.boots).lerp(_v.set(b.p.x * .35, b.p.y + 1.5, 15), .3 - .12 * near); b.tiltTo = Math.sin(b.time * 34) * .12 * shake;
    }
    // Moods, over all of it but a job.
    if (b.role === 'rise' || b.role === 'skim' || b.role === 'hit' || b.role === 'stair') return;
    if (b.wince > 0) { w.lid = 1; w.neck = -.1; w.crest = -1; w.cross = -1; w.crouch = Math.max(w.crouch, .75); w.puff = -.2; w.beak = 0; b.tiltTo = b.i % 2 ? .4 : -.4; if (!sits && b.role !== 'wire') { w.shut = .35; w.beat *= .4; } }
    else if (b.glee > 0) { const ha = Math.sin(b.time * 21 + b.i * 2) > 0; w.beak = ha ? 1 : .3; w.lid = .66; w.crest = .9; if (b.role !== 'jeer') b.gaze.y += 3 + Math.hypot(b.gaze.x - b.p.x, b.gaze.z - b.p.z) * .75; else if (Math.sin(b.time * 3.1 + b.i * 1.7) > .1) b.gaze.y += 9; b.tiltTo = Math.sin(b.time * 10.5 + b.i) * .3; if (sits) { w.shut = .5 + (b.hopT < 1 ? -.2 : .1); w.high = .8; w.up = .75; w.crouch = b.hopT < 1 ? 0 : .5; if (b.hopT >= 1 && dt > 0 && dice.next() < .22) this.jump(b, .34, .3); } else { w.beat = 1.1; w.rate *= 1.3; } }
  }

  /** On something: how a crow stands, and what it does to pass the time. */
  private sit(b: Bird, fight: HankFight, dt: number): void {
    const { want: w, dice } = b, t = b.roleT; w.shut = t < .12 && b.role !== 'him' ? .25 : 1; w.beat = 0; w.stand = 1; w.trail = 0; w.up = .5; w.fan = .1; w.crouch = .12; w.high = .3 * Math.exp(-t * 3);
    b.fidget -= dt; if (b.fidget < 0) { b.fidget = dice.range(.7, 2.6); const what = dice.next(); b.hurry = what; if (what < .3) b.squashV += 3; else if (what < .5) this.jump(b, .08, .2); }
    // (a shrug, a head on one side, a good shake)
    const since = b.hurry && b.fidget < .5; if (b.hurry > .5 && since) b.tiltTo = b.hurry > .75 ? .5 : -.5; if (b.hurry < .3 && since) { w.shut = .8; w.puff = .7; w.crest = .7; }
    if (b.role === 'him' && fight.act === 'post') { w.lid = .5 + .3 * Math.sin(b.time * .9 + b.i); b.gaze.x *= .5; if (b.i === 2 && t > .3) { b.gaze.set(b.p.x - 1.2, b.p.y - 1.4, b.p.z + .4); } } // (one of them is asleep, near enough; one is seeing to its wing)
    if (b.role === 'home') this.last3(b, dt);
  }

  /** The end of it: they come back to him one at a time, shuffle for room, and one of them has a look at what he is made of. */
  private last3(b: Bird, dt: number): void {
    const { want: w } = b, s = this.sighed, held = this.down.held; b.gaze.set(this.goal.x + (b.i === 5 ? -2 : b.i === 2 ? -3.5 : -1.5), this.goal.y - .6, this.goal.z + 7); w.lid = .45;
    if (s < 90 && b.i !== 5 && s > .3 && s < 2.4) { this.hank.rig.socket('collar', _w).applyMatrix4(_m.copy(this.stage.carriage.matrixWorld).invert()); b.gaze.lerp(_w.setZ(_w.z + 1.6), .8); w.lid = .2; w.neck = .04; b.tiltTo = b.i === 1 ? 0 : .3; }
    if (b.i !== 5 || s > 90) return;
    if (s > -.15 && s < -.15 + dt * 1.5 || s > .1 && s < .1 + dt * 1.5) this.jump(b, .1, .16);
    // In under his chin; a tug; another; and out it comes, and he goes over backwards with it; and then it is eaten.
    if (s > .3 && s < 1.12) { const tug = this.tug; this.hank.rig.socket('collar', b.gaze).applyMatrix4(_m.copy(this.stage.carriage.matrixWorld).invert()); w.up = .05 + tug * .5; w.crouch = .55 - tug * .2; w.neck = .1 - tug * .08; w.beak = s < .5 ? .7 : .05; w.lid = tug > .2 ? .8 : .25; w.cross = .6; w.fan = tug; if (tug > .2) { w.shut = .75; w.high = .5; } }
    else if (s >= 1.12 && s < 1.5) { if (s < 1.12 + dt * 1.5) { b.squashV -= 8; this.jump(b, .12, .22); this.stage.straw.burst(this.stage.carriage.position.x + this.goal.x, this.goal.y, this.stage.carriage.position.z + this.goal.z, { count: 5, speed: 2, up: 1.5, size: .07, life: .7, gravity: 6, spread: .1, color: STRAW, to: 0xb98f3a }); } w.up = .95; w.shut = .45; w.high = .7; w.lid = 0; w.crest = 1; w.beak = .05; w.fan = 1; b.gaze.y += 1.5; }
    else if (s >= 1.5 && s < 2.7) { const bite = Math.sin((s - 1.5) * 24); w.up = .62; w.beak = Math.max(0, bite) * .5; w.lid = .75; b.gaze.y -= .2; if (bite > .9) b.squashV += .6; w.crest = .3; }
    else if (s >= 2.7 && s < 3.1) { w.up = 1; w.neck = .09; w.lid = 1; b.gaze.y += 3; }
    held.on = s > .5 && s < 2.6;
  }

  /** Which way it faces: along the air it goes through, over into its turns; and at whatever it is for, when it is for something. */
  private face(b: Bird, fight: HankFight, dt: number): void {
    const pace = this.stage.pace; let yaw = b.yaw, pitch = 0, roll = 0, rate = 9; const t = b.roleT;
    if (b.wait > 0) { rate = 0; }
    else if (b.seated) {
      // On a wire it faces the road, and whoever is coming down it; on Hank, wherever it likes.
      if (b.role === 'roost') yaw = -Math.sign(b.spot.x) * (.85 + (b.i % 2) * .3); else if (b.role === 'home') yaw = b.i === 5 ? this.sighed < 1.4 && this.sighed > -.1 ? -1.15 : -.35 : b.i === 2 ? -.75 : -.3; else yaw = b.i === 1 ? .3 : b.i === 3 ? .9 : -.6; rate = 12;
    } else {
      _w.set(b.v.x, b.v.y * .6, b.v.z - Math.max(pace, 6)); if (b.role === 'home' || b.role === 'gyre' && fight.view === 'pole') _w.set(b.v.x, b.v.y * .6, b.v.z - pace); const flat = Math.hypot(_w.x, _w.z); if (flat > 1) yaw = Math.atan2(_w.x, _w.z); pitch = clamp(-Math.atan2(_w.y, flat), -.7, .7); roll = clamp(b.lean * Math.cos(b.yaw) * -1.3, -.9, .9); rate = 7;
      if (b.lands && b.left < .5 && b.gone < b.of) { pitch = -.75; roll = 0; }
    }
    if (b.role === 'jeer') { yaw = -.12 * (b.i - 2.5); pitch = -.2; roll *= .4; rate = 9; }
    if (b.role === 'rise') { const side = Math.sign(b.from.x) || 1, k = smooth((t - .12) / .5); yaw = lerp(-side * 1.75, 0, k); pitch = lerp(-.95, .12, smooth((t - .1) / .7)); roll = side * .7 * Math.sin(Math.PI * k); rate = 26; }
    else if (b.role === 'skim') { yaw = 0; pitch = .05; roll = .1 * Math.sin(t * 9 + b.i); rate = 18; }
    else if (b.role === 'wire') { const k = b.p.x > 0 ? 1 : -1; yaw = -k * .5; pitch = -.32; roll = k * (.34 + .08 * Math.sin(b.time * 13)); rate = 10; }
    else if (b.role === 'stair' || b.trodden < .16) { const a = Math.atan2(this.goal.x, PIVOT_Y - this.goal.y); yaw = -Math.sign(b.p.x || 1) * .28; roll = Math.abs(a) > 2.6 ? Math.PI * Math.sign(a) * .96 : a * .62; pitch = 0; rate = lerp(5, 15, smooth(t / .4)); }
    else if (b.role === 'hit') { b.spin += b.spun * dt; b.spun *= Math.exp(-dt * .7); rate = 0; }
    else if (b.spin) { b.spin *= Math.exp(-dt * 9); if (Math.abs(b.spin) < .01) b.spin = 0; } // (which way up am I)
    const k = dt > 0 ? follow(rate, dt) : 1; b.yaw += turned(yaw - b.yaw) * k; b.pitch += (pitch - b.pitch) * k; b.roll += turned(roll - b.roll) * k;
  }

  /** What has to be exactly somewhere, is: the end of the wire in a beak, and a back under a pair of boots. */
  private pin(b: Bird): void {
    const root = b.rig.root, k = b.firm > 0 ? smooth(b.firm) : .92; if (b.firm > 0) { b.rig.socket('beak', _v); root.parent!.worldToLocal(_v); root.position.add(_w.copy(b.p).sub(_v).multiplyScalar(k)); }
    else { b.rig.socket('back', _v); root.parent!.worldToLocal(_v); root.position.add(_w.copy(b.p).sub(_v).multiplyScalar(k)); } root.updateMatrixWorld(true);
  }

  present(alpha: number): void {
    this.lights.begin(); for (const b of this.birds) {
      if (!b.rig.root.visible) continue; b.rig.present(alpha); const hot = b.rig.heat.value; if (hot < .03) continue; const s = b.self.size, carriage = this.stage.carriage;
      b.rig.socket('tip', _v); carriage.worldToLocal(_v); this.lights.add(_v, .3 * s, hot); for (const foot of ['foot_l', 'foot_r']) { b.rig.socket(foot, _v); carriage.worldToLocal(_v); this.lights.add(_v, .2 * s, hot * .8); }
    }
    this.lights.end();
    const held = this.down.held; if (held.on) { // (one end of it in his collar until it comes out, and then it gets shorter)
      const b = this.birds[5], s = this.sighed; b.rig.socket('beak', held.a, _u); if (s < 1.12) this.hank.rig.socket('collar', held.b); else { _w.set(1, 0, 0).transformDirection(b.rig.socketNode('beak').matrixWorld); const long = .72 * (1 - smooth((s - 1.55) / 1)); held.b.copy(held.a).addScaledVector(_w, long * .65 + .02); held.a.addScaledVector(_w, -long * .35 - .02); } this.stage.field.worldToLocal(held.a); this.stage.field.worldToLocal(held.b);
    }
    this.down.present(alpha);
  }
  dispose(): void { this.birds[0].rig.proxy!.geometry.dispose(); for (const b of this.birds) { (b.rig.proxy!.material as THREE.Material).dispose(); b.rig.dispose(); } for (const m of [this.down.mesh, this.lights.mesh]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); m.dispose(); } }
}
/** An angle, the short way round. */
const turned = (a: number): number => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

import * as THREE from 'three';
import { backOut, clamp, Dice, disposeTree, Kit, lerp, smooth } from './gorgonKit';
import type { HankActor } from './hankActor';
import { AIMED, FEET, feet, FLIGHT, PIVOT_Y, rad, whirling, WIRE, WIRE_PACE, type HankFight, type Lump, type Note, type Rally, type Side } from './hankFight';
import { Bits, hash, Puffs, Sparks, Strokes } from './hankFx';
import type { Part, Stage } from './hankStage';
import { SkinRig, type Joint, type RigPlan } from './skinRig';

// WHAT IS THROWN, STRUNG, ROLLED AND STRUCK. Pumpkins on a wire, the one that is not ripe, a wire that is live, bales, the ramp of them, and
// lightning. When and where is the rules' (hankFight); how it gets there is told here, and it gets there on the dot: a string that is
// let go is at the rider's own plane, all over the half that is red and nowhere else, at the step on which the rules strike.
//
// Whatever is solid is a rig (skinRig), so that it may be modelled: a table of where it is, a grey box to it, and a leaf (_vol) to be squashed.
// Whatever is thin or is only light is a stroke, and whatever is left of a thing is a bit (hankFx).

const F = [0, 0, 1] as const, UP3 = [0, 1, 0] as const;
/** Something that goes about by itself: a bone for where it is and a leaf on that for how it is squashed. Its middle is its origin. */
const loose = (id: string, x: number, r: number): Joint[] => [{ id, parent: null, head: [x, 0, 0], tail: [x, r, 0], front: F }, { id: `${id}_vol`, parent: id, head: [x, 0, 0], tail: [x, r, 0], front: F }];
const STRUNG = 5, ABREAST = 3, FAT = .75, FATTER = .9, ROLL = .56;
/** Rolls to an axle, how far apart they are, and how far apart the axles (m). The row of them reaches a metre past the road on both sides: there is no way round the end of it. */
const ROLLS = 4, PITCH = 1.34, AXLE = 5.34;
/** Five of them, side by side at rest, each with a face of its own to +Z. A pumpkin goes round its own middle. */
export const PUMPKINS: RigPlan = { id: 'hank pumpkins', budget: 20000, joints: Array.from({ length: STRUNG }, (_, i) => loose(`pumpkin_${i + 1}`, i * 1.8, FAT)).flat(), sockets: {}, note: 'Five jack-o\'-lanterns a metre and a half across, no two of them with the same face, lit red from inside. A wire is strung through them from side to side.' };
export const GREEN_ONE: RigPlan = { id: 'hank green one', budget: 5000, joints: loose('pumpkin', 0, FATTER), sockets: { top: { on: 'pumpkin_vol', at: [0, FATTER * .8, 0], out: UP3, front: F } }, note: 'A pumpkin that is not ripe: green, glossy and hard. It is the one that comes down over his head (see hank cap).' };
/** Three abreast from hedge to hedge, each of them four rolled up on one axle, rolling on its own middle: the length of them is along X. */
export const BALES: RigPlan = { id: 'hank bales', budget: 12000, joints: Array.from({ length: ABREAST }, (_, i) => loose(`bale_${i + 1}`, (i - 1) * AXLE, ROLL)).flat(), sockets: {}, note: 'Round bales a little over a metre high, four on an axle, bound in wire that has been left in the fire.' };
/** Origin: on the road, under the front edge of the boards. It rises to -Z. */
export const RAMP: RigPlan = { id: 'hank ramp', budget: 8000, joints: [{ id: 'ramp', parent: null, head: [0, 0, 0], tail: [0, 1.1, 0], front: F }], sockets: { lip: { on: 'ramp', at: [0, 1.1, -3], out: [0, .37, -1], front: UP3 } }, note: 'Square bales stacked to a step across the road, and boards up it with a lamp at every end of every one.' };

// ------------------------------------------------------------- paint and pumpkins --

/** A colour that is light and no paint: it stays as it is in the shade. (Told by its being over 1; what is over that is the colour.) */
const lamp = (hex: number, k = 1): THREE.Color => { const c = new THREE.Color(hex).multiplyScalar(k); return c.setRGB(c.r + 2, c.g + 2, c.b + 2); };
/** Flat paint, some of which is lamps, which `glow` turns up and down; with its lamps out it is a duller thing altogether. `lift`: how much of it is seen whatever the light (the sun is ahead of him, and all that comes at him has its back to it). `gloss`: it has a shine on it. */
function paint(glow: { value: number }, lift: number, gloss = false): THREE.Material {
  const m = gloss ? new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0xffffff, shininess: 90 }) : new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = shader => {
    shader.uniforms.uGlow = glow;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlow;')
      .replace('#include <opaque_fragment>', `if (vColor.r > 1.5) outgoingLight = min((vColor.rgb - 2.) * uGlow, vec3(1.)); else outgoingLight = (outgoingLight + vColor.rgb * ${lift.toFixed(2)}) * mix(.5, 1., smoothstep(0., .6, uGlow));\n#include <opaque_fragment>`);
  };
  m.transparent = true; m.customProgramCacheKey = () => `hank-lamps-${lift}-${gloss}`; return m;
}

const RIBS = 9;
const _d = new THREE.Vector3(), _e = new THREE.Vector3(), _f = new THREE.Vector3(), _q = new THREE.Quaternion(), _x = new THREE.Vector3(1, 0, 0), _y = new THREE.Vector3(0, 1, 0);
/** How far out the skin of a pumpkin is, that way (of its size), and how deep in a groove. */
function skin(d: THREE.Vector3): { r: number; groove: number } { const flat = Math.hypot(d.x, d.z), a = Math.atan2(d.x, d.z), rib = Math.abs(Math.cos(a * RIBS / 2)) ** .55, groove = (1 - rib) * smooth(flat * 2); return { r: (1 - .13 * groove) * (1 - .16 * Math.exp(-((1 - Math.abs(d.y)) ** 2) * 60)), groove }; }
const SQUAT = .84;
function pumpkin(kit: Kit, at: number, r: number, skinHue: number, deepHue: number, stemHue: number, curl: number): void {
  const g = new THREE.SphereGeometry(1, RIBS * 4, 13), p = g.getAttribute('position') as THREE.BufferAttribute, top = new THREE.Color(skinHue), deep = new THREE.Color(deepHue);
  for (let i = 0; i < p.count; i++) { _d.fromBufferAttribute(p, i).normalize(); const s = skin(_d).r * r; p.setXYZ(i, _d.x * s, _d.y * s * SQUAT, _d.z * s); }
  g.computeVertexNormals();
  kit.add(g, skinHue, { x: at }, 0, (v, c) => { _e.copy(v); _e.y /= SQUAT; const { groove } = skin(_e.normalize()); c.copy(top).lerp(deep, clamp(groove * 1.25 + .3 * smooth(-_e.y), 0, 1)); });
  let y = r * SQUAT * .84, x = 0, lean = 0; for (let i = 0; i < 4; i++) { const h = r * .15, w = r * (.17 - i * .026); kit.tube(w * .84, w, h * 1.15, 6, stemHue, { x: at + x, y: y + h / 2, rz: -lean }); lean += curl; x += Math.sin(lean) * h * .8; y += Math.cos(lean) * h * .85; }
}
type Poly = readonly (readonly [number, number])[];
const tri = (x: number, y: number, w: number, h: number, lean = 0): Poly => [[x - w, y - h], [x + w, y - h], [x + lean, y + h]];
const round = (x: number, y: number, w: number, h: number, n = 10, cut = 9): Poly => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return [x + Math.cos(a) * w, y + Math.min(cut, Math.sin(a)) * h] as const; });
/** A mouth from corner to corner, `dip` lower in its middle, with teeth: how far down from the top lip each point is, and up from the bottom one. */
const mouth = (w: number, y: number, dip: number, up: readonly number[], down: readonly number[]): Poly => {
  const at = (u: number): number => y - dip * (1 - u * u), low = down.map((d, i): [number, number] => { const u = -1 + 2 * (i + .5) / down.length; return [u * w * .94, at(u) - d]; }), high = up.map((d, i): [number, number] => { const u = 1 - 2 * (i + .5) / up.length; return [u * w * .94, at(u) + d]; });
  return [[-w, at(-1)], ...low, [w, at(1)], ...high];
};
/** Five of them, and each has been cut by the same bad hand on a different bad day. */
const FACES: readonly (readonly Poly[])[] = [
  // the one everybody cuts
  [tri(-.36, .24, .17, .15, .06), tri(.36, .24, .17, .15, -.06), tri(0, .0, .07, .07), mouth(.62, -.18, .2, [.02, -.06, .02, -.06, .02, -.06, .02], [.16, .08, .2, .1, .2, .08, .16])],
  // the one that has been told something
  [round(-.34, .24, .19, .2, 12, .25), round(.34, .24, .19, .2, 12, .25), mouth(.5, -.3, -.1, [.06, .08, -.06, -.06, .08, .06], [.1, .14, .14, .14, .14, .1])],
  // the one with the temper
  [[[-.58, .4], [-.52, .16], [-.16, .1], [-.14, .2]], [[.14, .2], [.16, .1], [.52, .16], [.58, .4]], mouth(.68, -.14, .26, [.03, -.1, .05, -.1, .05, -.1, .05, -.1, .03], [.1, .24, .1, .27, .1, .27, .1, .24, .1])],
  // the one that is not right
  [round(-.32, .22, .24, .25, 12), round(.4, .26, .12, .07, 8), [[-.44, -.3], [-.1, -.46], [.24, -.42], [.6, -.1], [.52, -.34], [.22, -.6], [-.14, -.62], [-.4, -.46]]],
  // the one that has seen where they are going
  [round(-.3, .26, .13, .21, 10), round(.3, .26, .13, .21, 10), tri(0, .02, .05, .06), round(0, -.36, .27, .24, 12)],
];
/** A face, cut into the front of it: the thickness of the rind round it, dark, and the light that comes out. */
function carve(kit: Kit, at: number, r: number, face: readonly Poly[], cut: number, glow: number, core: number): void {
  const edge = lamp(glow), hot = lamp(core), v2 = (p: Poly): THREE.Vector2[] => p.map(([x, y]) => new THREE.Vector2(x, y));
  for (const shape of face) for (const layer of [0, 1]) {
    let line = v2(shape); if (THREE.ShapeUtils.isClockWise(line)) line.reverse();
    if (!layer) line = line.map((p, i) => { const a = line[(i + line.length - 1) % line.length], b = line[(i + 1) % line.length], t = new THREE.Vector2().subVectors(p, a).normalize(), u = new THREE.Vector2().subVectors(b, p).normalize(), n = new THREE.Vector2(t.y + u.y, -t.x - u.x); const l = n.length(); return p.clone().addScaledVector(n.divideScalar(Math.max(.3, l)), .052 * Math.min(2, 2 / Math.max(.6, l))); });
    const out: number[] = [], ink: number[] = [], split = (a: THREE.Vector2, b: THREE.Vector2, c: THREE.Vector2, deep: number): void => {
      if (deep < 4 && Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) > .17) {
        const ab = a.distanceTo(b), bc = b.distanceTo(c), ca = c.distanceTo(a); // (its longest side is halved)
        if (ab >= bc && ab >= ca) { const m = a.clone().lerp(b, .5); split(a, m, c, deep + 1); split(m, b, c, deep + 1); } else if (bc >= ca) { const m = b.clone().lerp(c, .5); split(b, m, a, deep + 1); split(m, c, a, deep + 1); } else { const m = c.clone().lerp(a, .5); split(c, m, b, deep + 1); split(m, a, b, deep + 1); } return;
      }
      for (const p of [a, b, c]) { _d.set(p.x, p.y, Math.sqrt(Math.max(.05, 1 - p.x * p.x - p.y * p.y))).normalize(); const s = skin(_d).r * r * (layer ? 1.03 : 1.014); out.push(_d.x * s, _d.y * s * SQUAT, _d.z * s); let near = 9; for (let i = 0; i < line.length; i++) near = Math.min(near, toLine(p, line[i], line[(i + 1) % line.length])); ink.push(near); }
    };
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(line, [])) split(line[a], line[b], line[c], 0);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); g.computeVertexNormals(); let i = 0;
    kit.add(g, cut, { x: at }, 0, (_v, c) => { const near = ink[i++]; if (layer) c.copy(edge).lerp(hot, clamp(near / .11, 0, 1)); });
  }
}
function toLine(p: THREE.Vector2, a: THREE.Vector2, b: THREE.Vector2): number { const x = b.x - a.x, y = b.y - a.y, t = clamp(((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1), 0, 1); return Math.hypot(p.x - a.x - x * t, p.y - a.y - y * t); }

const ORANGE = 0xe2702a, RUST = 0x9c3f16, FLESH = 0xf0a24a, UNRIPE = 0x37e06a, UNRIPE_DEEP = 0x149a48, HAY = 0xe0b450, HAY_OLD = 0xa87f34, EARTH = 0x5a452f, AMBER = 0xffb02e, HOTTER = 0xff3a2c;

// ------------------------------------------------------------- where they come down --

/** A string that is let go is spread over the whole half, near and far: so many degrees from hanging, so far from the point he swings from (m). The first two are low, and burst on the road before the lens; the others go by it. */
const SPREAD: readonly (readonly [number, number])[] = [[4, 9.5], [27, 8.7], [51, 9.5], [74, 6], [96, 8.8]];
/** On the wire, how far out each is from his fist (m), and how far behind the one before it (rad). */
const OUT = [2.5, 3.25, 4, 4.75, 5.5], LAG = [0, .6, 1.08, 1.48, 1.82];
const GRAVITY = 15;

class Strung {
  readonly rig: SkinRig; mode: 'off' | 'whirl' | 'fly' = 'off'; side: Side = 1; t = 0; readonly gone: boolean[] = [];
  phase = 0; speed = 0; wide = 0; tilt = 0; total = 1;
  readonly at: THREE.Vector3[] = []; readonly v: THREE.Vector3[] = []; readonly from: THREE.Vector3[] = []; readonly push: THREE.Vector3[] = []; readonly to: THREE.Vector3[] = []; readonly end: THREE.Vector3[] = []; readonly turn: THREE.Quaternion[] = []; readonly spin: THREE.Vector3[] = []; readonly bones: THREE.Bone[] = []; readonly vols: THREE.Bone[] = [];
  /** How bright they burn: while they are on their way, and not once they have gone by him. */
  readonly glow = { value: 1 };
  /** (Drawn over the red air, and not through it. They come at him from behind it, and are to be seen to.) */
  constructor(parent: THREE.Object3D) {
    this.rig = new SkinRig(PUMPKINS); this.rig.fill.x = .3; this.rig.glow = this.glow; this.rig.over = true; parent.add(this.rig.root);
    this.rig.grey(on => { for (let i = 0; i < STRUNG; i++) { const kit = on(`pumpkin_${i + 1}_vol`); pumpkin(kit, i * 1.8, FAT, ORANGE, RUST, 0x6b5a38, [.3, -.42, .16, .5, -.25][i]); carve(kit, i * 1.8, FAT, FACES[i], 0x4a1608, 0xf02418, 0xffa27a); } }, paint(this.glow, .3));
    for (let i = 0; i < STRUNG; i++) { for (const l of [this.at, this.v, this.from, this.push, this.to, this.end, this.spin]) l.push(new THREE.Vector3()); this.turn.push(new THREE.Quaternion()); this.gone.push(true); this.bones.push(this.rig.bone(`pumpkin_${i + 1}`)); this.vols.push(this.rig.bone(`pumpkin_${i + 1}_vol`)); }
    this.rig.root.visible = false;
  }
  off(): void { this.mode = 'off'; this.gone.fill(true); this.rig.root.visible = false; }
}

type Ends = [number, number, number, number, number, number];
/** Something spilt on the road, or burnt into it; it stays there and he goes by. */
interface Stain { x: number; y: number; z: number; r: number; t: number; of: number; burnt: boolean }
/** A rig of loose things, with where each was thrown from. */
interface Row { rig: SkinRig; lump: Lump | null; turn: number; hop: number; t: number }

const CORE = new THREE.Color(0xffffff), RUDDY = new THREE.Color(0xff2a1c), EMBER = new THREE.Color(0xff6a4a), STEEL = new THREE.Color(0x6a6f78), SHINE = new THREE.Color(0xc9d0d8), ICE = new THREE.Color(0xbfe2ff), VIOLET = new THREE.Color(0x4f5ae0), GOLD = new THREE.Color(AMBER), LIME = new THREE.Color(0x9ff5b4), SPARK = new THREE.Color(0xffe3b0), SOOT = new THREE.Color(0x16130f), RIND = new THREE.Color(0xc85a1e), PULP = new THREE.Color(0xf4b45c), TAR = new THREE.Color(0x121318), DULL = new THREE.Color(0x5c606b);

export class HankThrows implements Part {
  private readonly glow = { value: 1 }; private readonly beacon = { value: 1 };
  private readonly strings: readonly [Strung, Strung]; private now = 0;
  private readonly green: SkinRig; private readonly ball: THREE.Bone; private readonly ballVol: THREE.Bone; private readonly ballAt = new THREE.Vector3(); private readonly ballV = new THREE.Vector3(); private readonly ballFrom = new THREE.Vector3(); private ballMode: 'off' | 'served' | 'rally' | 'loose' = 'off'; private ballT = 0; private squash = 0; private squashV = 0; private way = 1; private spun = 0; private last: Rally | null = null; private readonly tail: THREE.Vector3[] = Array.from({ length: 12 }, () => new THREE.Vector3());
  private readonly rows: readonly [Row, Row]; private readonly ramp: SkinRig; private rampAt: { z: number; was: number } | null = null;
  private readonly strokes: Strokes; private readonly bits: Bits; private readonly sparks: Sparks; private readonly puffs: Puffs; private readonly dice = new Dice(0x3c1);
  private readonly fist = new THREE.Vector3(); private readonly stains: Stain[] = Array.from({ length: 10 }, () => ({ x: 0, y: 0, z: 0, r: 1, t: 9, of: 1, burnt: false })); private spot = 0;
  private time = 0; private dt = 1 / 60; private flick = 0; private wire: { z: number; was: number; left: number; /** Whether there is anything in it. */ live: boolean; /** Where both ends of it are, and were. */ ends: Ends; before: Ends; /** How much it hangs there and waits, and how much it has made up its mind (0..1); and how long since that. */ hangs: number; comes: number; gone: number } | null = null;
  /** The two that have it in their beaks. */
  private readonly bearers: (SkinRig | undefined)[] = []; private storm: { side: Side; left: number; of: number } | null = null; private struck: { t: number; side: Side; him: { x: number; y: number } | null } = { t: 99, side: 1, him: null };

  constructor(private readonly stage: Stage, private readonly hank: HankActor) {
    const { carriage, field } = stage, lit = paint(this.glow, .3), hot = paint(this.beacon, .16);
    this.strings = [new Strung(carriage), new Strung(carriage)];
    this.green = new SkinRig(GREEN_ONE); this.green.fill.x = .42; this.green.over = true; carriage.add(this.green.root); this.green.grey(on => { pumpkin(on('pumpkin_vol'), 0, FATTER, UNRIPE, UNRIPE_DEEP, 0x8a7a4a, .55); }, paint(this.glow, .42, true)); this.ball = this.green.bone('pumpkin'); this.ballVol = this.green.bone('pumpkin_vol'); this.green.root.visible = false;
    const row = (): Row => { const rig = new SkinRig(BALES); rig.fill.x = .3; rig.glow = this.glow; carriage.add(rig.root); rig.grey(on => { for (let i = 0; i < ABREAST; i++) bale(on(`bale_${i + 1}_vol`), (i - 1) * AXLE, new Dice(0x77 + i * 31)); }, lit); rig.root.visible = false; return { rig, lump: null, turn: 0, hop: 0, t: 0 }; }; this.rows = [row(), row()];
    this.ramp = new SkinRig(RAMP); this.ramp.fill.x = .16; this.ramp.glow = this.beacon; carriage.add(this.ramp.root); this.ramp.grey(on => stack(on('ramp')), hot); this.ramp.root.visible = false;
    this.strokes = new Strokes(carriage, 'Wire and lightning', 1500); this.sparks = new Sparks(90, [SPARK, ICE, RUDDY], this.dice); this.puffs = new Puffs(56, this.dice);
    // (a piece of rind, bent as it was, and pale on the inside; by the same token a clod)
    const shell = (q: number): THREE.BufferGeometry => new THREE.SphereGeometry(q, 4, 3, .1, 1.15, .95, .95).translate(-.55, -.12, -.5), chip = new Kit().add(shell(.92), 0xffffff, {}).add(shell(.78), new THREE.Color(1.15, 1.9, 2.4), {}).build(); this.bits = new Bits(field, 'Rind and clods', chip, 70, this.dice, [2.4, 6.5]);
  }

  reset(_fight: HankFight): void {
    for (const [n, i] of [5, 6].entries()) { const crow = this.stage.carriage.getObjectByName(`Crow ${i}`); this.bearers[n] = crow && SkinRig.of(crow); }
    for (const s of this.strings) s.off(); this.now = 0; this.ballMode = 'off'; this.last = null; this.green.root.visible = false; for (const r of this.rows) { r.lump = null; r.rig.root.visible = false; } this.rampAt = null; this.ramp.root.visible = false; this.wire = null; this.storm = null; this.struck.t = 99; this.sparks.clear(); this.puffs.clear(); this.bits.clear(); this.strokes.begin().end(); for (const one of this.stains) one.t = one.of; this.dice.reset(0x3c1); this.time = 0; this.squash = this.squashV = 0;
  }

  step(dt: number, fight: HankFight, notes: readonly Note[]): void {
    this.dt = dt; this.time += dt; this.flick += dt; this.struck.t += dt; this.sparks.update(dt); this.puffs.update(dt); this.bits.update(dt); for (const one of this.stains) one.t = Math.min(one.of, one.t + dt);
    this.grip(this.fist); const said = (say: Note['say']): Note | undefined => notes.find(n => n.say === say);
    this.strung(dt, fight, notes); this.unripe(dt, fight, notes); this.rolled(dt, fight); this.live(dt, fight, said('wire-by')); this.weather(fight, said('bolt'), said('struck-him'));
  }
  /** Where his right fist is, in the carriage. */
  private grip(out: THREE.Vector3): THREE.Vector3 { this.hank.rig.socket('grip_r', out); out.z -= this.stage.carriage.position.z; return out; }

  // ---------------------------------------------------------------- the string --

  private strung(dt: number, fight: HankFight, notes: readonly Note[]): void {
    for (const n of notes) {
      if (n.say === 'whirl') { this.now ^= 1; this.take(this.strings[this.now], n.side, fight); }
      else if (n.say === 'sling') this.let(this.strings[this.now], n.side);
      else if (n.say === 'struck-him' && fight.orders.some(o => o.do === 'kill' && o.how === 'pumpkin')) this.burst(n.x, n.y, 0, 1);
    }
    for (const s of this.strings) { if (s.mode === 'off') continue; s.rig.recall(); if (s.mode === 'whirl') this.whirl(s, dt, fight); else this.flying(s, dt); s.rig.keep(); }
    // (They burn up as he takes aim. And what has gone by goes out: there is red on the other side by then, and only one side of the air may look deadly.)
    this.glow.value = 1 + .16 * Math.sin(this.time * 17) * Math.sin(this.time * 7.3);
    for (const [i, s] of this.strings.entries()) { const aim = i === this.now && s.mode === 'whirl' && fight.act === 'whirl' ? smooth((AIMED + .1 - fight.due) / .25) : 0; s.glow.value = s.mode === 'fly' && s.t > FLIGHT ? Math.max(0, s.glow.value - dt * 22) : this.glow.value + aim * .45; }
  }
  private take(s: Strung, side: Side, fight: HankFight): void { s.mode = 'whirl'; s.side = side; s.t = 0; s.phase = -2.4; s.speed = 3; s.wide = .3; s.tilt = 0; s.total = Math.max(.6, fight.due); s.gone.fill(false); s.rig.root.visible = true; s.rig.cut(); for (const q of s.turn) q.identity(); this.whirl(s, 0, fight); s.rig.keep(); }

  /** How fast it goes round with so long to go (rad/s): faster and faster, and then he has aimed and it is as fast as it is. */
  /** Round over his head. Whenever he may be going to let go, the first of them is then where it flies off from: out on the red side, and on its way at the rider. */
  private whirl(s: Strung, dt: number, fight: HankFight): void {
    s.t += dt; const aiming = fight.act === 'whirl' && fight.due < 90, due = aiming ? Math.max(0, fight.due) : 9, h = fight.hank; let w = 3.4;
    if (aiming) { let run = 0; for (let t = due; t > 0; t -= 1 / 60) run += whirling(t, s.total) / 60; const off = Math.atan2(Math.sin(-.45 - s.phase - run), Math.cos(-.45 - s.phase - run)); w = whirling(due, s.total) + clamp(off / Math.max(.1, due), -4, 6); }
    s.speed += (w - s.speed) * Math.min(1, dt * 12); s.phase += (due < .3 && aiming ? w : s.speed) * dt;
    const u = aiming ? smooth(1 - (due - AIMED) / Math.max(.2, s.total - AIMED)) : .4; s.wide += (lerp(.52, 1, u) - s.wide) * Math.min(1, dt * 7); s.tilt += ((aiming ? 1 - u : .8) * (.42 + .3 * Math.cos(s.phase * .5 + 1)) - s.tilt) * Math.min(1, dt * 9);
    const cy = Math.max(this.fist.y + .8, h.y + 2.75);
    for (let i = 0; i < STRUNG; i++) {
      // (they come up out of the wheat behind him one after the other as the wire runs out, and swell as they do)
      const out = backOut(clamp((s.t - i * .045) / .3, 0, 1)), a = s.phase - LAG[i] * lerp(1.25, 1, u), r = OUT[i] * s.wide * lerp(.35, 1, clamp(out, 0, 1.2)), p = s.at[i], c = Math.cos(a) * r, d = Math.sin(a) * r, was = _e.copy(p);
      p.set(this.fist.x * .7 + h.x * .3 + s.side * c, cy + d * (.05 + s.tilt) - (1 - u) * .25 * i * (1 - s.wide), h.z + d); if (dt > 0) s.v[i].copy(p).sub(was).divideScalar(dt);
      // Whatever it does, it keeps its eyes on him: only leant out by its going round.
      _q.setFromAxisAngle(_y, Math.atan2(this.stage.rider.x - p.x, -p.z) * .8 + .12 * Math.sin(s.phase + i)); s.turn[i].copy(_q).multiply(_q.setFromAxisAngle(_d.set(0, 0, 1), -s.side * Math.cos(a) * .4 * u));
      this.lay(s, i, Math.max(.02, out), 1 + .06 * Math.sin(this.time * 21 + i * 2) * u);
    }
  }
  private lay(s: Strung, i: number, size: number, tall = 1): void { s.bones[i].position.copy(s.at[i]); s.bones[i].quaternion.copy(s.turn[i]); s.vols[i].scale.set(size / Math.sqrt(tall), size * tall, size / Math.sqrt(tall)); }

  private let(s: Strung, side: Side): void {
    if (s.mode === 'off') { s.at.forEach((p, i) => p.set(this.fist.x + side * i, this.fist.y + 1, this.fist.z)); s.gone.fill(false); s.rig.root.visible = true; s.rig.cut(); }
    s.mode = 'fly'; s.side = side; s.t = -this.dt; const d = this.dice;
    for (let i = 0; i < STRUNG; i++) {
      const [deg, r] = SPREAD[i], a = rad(deg) * side; s.from[i].copy(s.at[i]); s.push[i].copy(s.v[i]).clampLength(0, 26); s.push[i].z = Math.max(s.push[i].z, 4); s.to[i].set(Math.sin(a) * r, PIVOT_Y - Math.cos(a) * r, 0);
      // (on from there it goes by the lens, on the one side of it: or down)
      s.end[i].set(side * (i < 2 ? 3 : 7) + (s.to[i].x - s.from[i].x) * .6, i < 2 ? -13 + i * 3 : (s.to[i].y - s.from[i].y) * 1.1 + 3, 25); s.spin[i].set(d.range(9, 15), d.range(-3, 3), -side * d.range(3, 8));
    }
  }
  private flying(s: Strung, dt: number): void {
    s.t += dt; const k = clamp(s.t / FLIGHT, 0, 1), after = Math.max(0, s.t - FLIGHT); let left = 0;
    for (let i = 0; i < STRUNG; i++) {
      if (s.gone[i]) continue; const p = s.at[i], k2 = k * k, k3 = k2 * k, a = 2 * k3 - 3 * k2 + 1, b = (k3 - 2 * k2 + k) * FLIGHT, c = 3 * k2 - 2 * k3, e = (k3 - k2) * FLIGHT;
      p.set(0, 0, 0).addScaledVector(s.from[i], a).addScaledVector(s.push[i], b).addScaledVector(s.to[i], c).addScaledVector(s.end[i], e).addScaledVector(s.end[i], after); p.y -= GRAVITY / 2 * after * after;
      if (dt > 0) { _d.copy(s.spin[i]); const l = _d.length(); s.turn[i].premultiply(_q.setFromAxisAngle(_d.divideScalar(l), l * dt * smooth(s.t / .12))); }
      const over = Math.abs(p.x) < 6.9 ? 0 : .9; if (after > 0 && p.y < over + FAT * .7) { this.splat(p.x, over, p.z, over > 0); s.gone[i] = true; this.lay(s, i, 1e-4); continue; }
      if (p.z > 20) { s.gone[i] = true; this.lay(s, i, 1e-4); continue; }
      // (drawn out by its own going: it leaves long and it arrives long)
      left++; this.lay(s, i, 1, 1 + .16 * Math.sin(k * Math.PI) - .1 * smooth(s.t * 12) * (1 - k));
    }
    if (!left) s.off();
  }
  /** What is left of one: rind, seeds, and a mess that stays where it is. (In the world: he goes by it.) */
  private splat(x: number, y: number, z: number, wheat: boolean): void { this.burst(x, y + .4, z, wheat ? .7 : 1); if (wheat) { this.stage.straw.burst(x, y, this.stage.z + z, { count: 24, speed: 5, up: 6, size: .2, life: .9, gravity: 12, color: 0xf2d668, to: 0xb98f3a }); return; } this.stain(x, y, z, 1.25, 1.5, false); }
  private stain(x: number, y: number, z: number, r: number, of: number, burnt: boolean): void { this.spot = (this.spot + 1) % this.stains.length; Object.assign(this.stains[this.spot], { x, y: y + .025, z: this.stage.z + z, r, t: 0, of, burnt }); }
  private burst(x: number, y: number, z: number, k: number, hue = ORANGE, flesh = FLESH): void {
    const d = this.dice, at = this.stage.z + z, along = this.stage.pace * .62;
    for (let i = 0; i < 9 * k; i++) { const a = d.range(0, 6.28), s = d.range(3, 8); this.bits.throw(x, y, at, Math.cos(a) * s, d.range(3, 10), Math.sin(a) * s * .6 - along, { size: d.range(.32, .72), life: d.range(.8, 1.5), gravity: 20, spin: 14, color: i % 3 ? hue : flesh }); }
    this.stage.straw.burst(x, y, at, { count: Math.round(26 * k), speed: 7, up: 4, size: .24, life: .7, gravity: 18, spread: .4, along, color: flesh, to: hue }); this.stage.straw.burst(x, y, at, { count: Math.round(12 * k), speed: 9, up: 4, size: .11, life: .9, gravity: 15, spread: .3, along, color: 0xfff1cf, to: 0xe8d3a0 });
  }

  // ------------------------------------------------------------ the green one --

  private unripe(dt: number, fight: HankFight, notes: readonly Note[]): void {
    const h = fight.hank, p = this.ballAt, was = _f.copy(p), rally = fight.rally; if (this.ballMode !== 'off') this.green.recall();
    if (fight.act === 'serve' && this.ballMode === 'off') { this.ballMode = 'served'; this.ballT = 0; this.squash = -.5; this.squashV = 0; this.green.cut(); this.spun = 0; }
    // (it is hit off his scythe: from the side of him that it is to go to, over his head)
    if (!rally || rally.way > 0) this.ballFrom.set(h.x + fight.side * 1.5, h.y + 1.7, h.z + 1.1);
    if (this.ballMode === 'served') { this.ballT += dt; const k = clamp(this.ballT / .3, 0, 1); p.set(lerp(this.fist.x, this.ballFrom.x, k), lerp(this.fist.y + .8, this.ballFrom.y, k) + 1.8 * Math.sin(Math.PI * k), lerp(this.fist.z, this.ballFrom.z, k)); if (rally) this.ballMode = 'rally'; else if (fight.act !== 'serve') this.ballMode = 'off'; }
    for (const n of notes) {
      if (n.say === 'bat') { this.ballMode = 'rally'; this.hit(.55); this.puff(p, 6); }
      else if (n.say === 'boot' && rally) { this.hit(.8 + n.n * .1); this.puff(p, 12); this.ballFrom.copy(p); }
    }
    if (this.ballMode === 'rally') {
      if (rally) { this.last = rally; this.way = rally.way; this.along(rally, fight, p); }
      else if (fight.act === 'capped') { // (over his head it goes, and there it is his: the hat of it is an actor's)
        this.ballMode = 'off'; this.burst(h.x, h.y + 1.5, h.z + .2, 1.6, UNRIPE, 0xd9f7c8);
      } else { this.ballMode = 'loose'; this.ballV.z = Math.max(16, this.ballV.z); this.ballV.y = Math.min(this.ballV.y, -4); }
    }
    if (this.ballMode === 'loose') { this.ballV.y -= GRAVITY * dt; p.addScaledVector(this.ballV, dt); const over = Math.abs(p.x) < 6.9 ? 0 : .9; if (p.y < over + .5) { this.burst(p.x, over + .4, p.z, 1.1, UNRIPE, 0xd9f7c8); this.ballMode = 'off'; } else if (p.z > 20) this.ballMode = 'off'; }
    if (this.ballMode === 'off') { this.green.root.visible = false; this.last = null; return; }
    if (this.ballMode !== 'loose' && dt > 0) this.ballV.copy(p).sub(was).divideScalar(dt);
    // It gives, and springs, and is still at it when it gets there. Drawn out the way it goes, and flat the way it was struck: its own up is laid along that.
    this.squashV += (-this.squash * 420 - this.squashV * 13) * dt; this.squash += this.squashV * dt; const fast = this.ballV.length(), long = clamp(1 - this.squash + clamp((fast - 8) * .008, 0, .22), .45, 1.5);
    this.spun += (this.way > 0 ? 3.4 : -15) * dt; _d.copy(this.ballV).normalize(); if (_d.lengthSq() < .5) _d.set(0, 1, 0);
    this.ball.position.copy(p); this.ball.quaternion.setFromUnitVectors(_y, _d); const size = this.ballMode === 'served' ? backOut(this.ballT / .22) : 1; this.ballVol.scale.set(size / Math.sqrt(long), size * long, size / Math.sqrt(long)); this.ball.quaternion.multiply(_q.setFromAxisAngle(_y, this.spun));
    for (let i = this.tail.length - 1; i > 0; i--) this.tail[i].copy(this.tail[i - 1]); this.tail[0].copy(p); if (!this.green.root.visible) { for (const t of this.tail) t.copy(p); this.green.root.visible = true; }
    if (this.way < 0 && rally) { const n = 2 + rally.n; this.stage.straw.burst(p.x, p.y, this.stage.z + p.z, { count: n, speed: 1.6, up: .3, size: .17, life: .5, gravity: 3, spread: .35, along: this.stage.pace, x: this.ballV.x * .25, z: this.ballV.z * .25, color: 0xf6ffe0, to: 0xbfe8a0 }); }
    this.green.keep();
  }
  private hit(k: number): void { this.squash = k; this.squashV = 0; }
  private puff(p: THREE.Vector3, n: number): void { this.stage.straw.burst(p.x, p.y, this.stage.z + p.z, { count: n, speed: 6, up: 2, size: .18, life: .5, gravity: 9, spread: .4, along: this.stage.pace, color: 0xe8ffd0, to: UNRIPE }); }
  /** Out to him it is hung in the air, high and slow, and comes down on his boots whatever they do; back it goes flat, and harder every time. */
  private along(r: Rally, fight: HankFight, p: THREE.Vector3): void {
    const me = fight.rider, at = feet(me.angle, me.lift), out = FATTER * .82, sx = Math.sin(me.angle), sy = -Math.cos(me.angle), h = fight.hank;
    if (r.way > 0) {
      const t = r.t, near = smooth((5 - Math.hypot(at.x - r.x, at.y - r.y)) / 2.4) * smooth((t - .62) / .22), tx = lerp(r.x, at.x + sx * out, near), ty = lerp(r.y, at.y + sy * out, near);
      // (out to the side first and then up, clear of his canopy; and down on him from there)
      p.set(lerp(this.ballFrom.x, tx, 1 - (1 - t) ** 2), lerp(this.ballFrom.y, ty, t) + 4.4 * Math.sin(Math.PI * t ** 1.5) * (1 - near), lerp(this.ballFrom.z, -.05, t)); return;
    }
    // (for a moment it is on his boots, and gives; and what is left of the half second it has for the whole way)
    const hold = .1 + r.n * .07, k = clamp((1 - r.t - hold) / (1 - hold), 0, 1), last = fight.act === 'swipe', tx = last ? h.x : h.x + Math.sign(r.x) * -1.5, ty = last ? h.y + 1.9 : h.y + 1.7, bow = last ? 2.6 : 1.4;
    p.set(lerp(this.ballFrom.x, tx, k), lerp(this.ballFrom.y, ty, k) + bow * 4 * k * (1 - k), lerp(this.ballFrom.z, h.z + (last ? 0 : 1.1), k));
  }

  // ------------------------------------------------------------- on the road --

  private rolled(dt: number, fight: HankFight): void {
    // (which row is which bale's is told by the bale itself)
    for (const row of this.rows) if (row.lump && !fight.lumps.includes(row.lump)) { row.lump = null; row.rig.root.visible = false; }
    for (const lump of fight.lumps) if (lump.kind === 'bale' && !this.rows.some(r => r.lump === lump)) { const row = this.rows.find(r => !r.lump); if (row) { row.lump = lump; row.t = 0; row.turn = 0; row.rig.root.visible = true; row.rig.cut(); } }
    for (const row of this.rows) {
      const lump = row.lump; if (!lump) continue; row.rig.recall(); row.t += dt; row.turn += (fight.rider.pace + 4) * .62 / ROLL * dt; const d = this.dice;
      for (let i = 0; i < ABREAST; i++) {
        // Each hops in its own time, and none of them is off the ground as they get to him.
        const beat = row.t * 2.1 + i * .37, u = beat - Math.floor(beat), calm = smooth((Math.abs(lump.z) - 3) / 8), hop = .55 * 4 * u * (1 - u) * calm, land = Math.exp(-u * 9) * calm, bone = row.rig.bone(`bale_${i + 1}`), vol = row.rig.bone(`bale_${i + 1}_vol`);
        bone.position.set((i - 1) * AXLE, ROLL + .02 + hop - land * .1, lump.z + Math.sin(i * 2.4 + row.t) * .22); bone.quaternion.identity(); vol.quaternion.setFromAxisAngle(_x, row.turn * (1 + i * .06) + i * 1.9); vol.scale.setScalar(1);
        if (u < 2.1 * dt * 1.01 && calm > .1) this.puffs.burst(4, bone.position.x, .2, this.stage.z + lump.z + .4, { speed: 2.4, up: 1.2, size: .42, life: .6, spread: 1.3, color: 0xcfc09a });
        if (d.next() < .5) this.stage.straw.burst(bone.position.x + d.range(-2.5, 2.5), ROLL * 1.7 + hop, this.stage.z + lump.z, { count: 1, speed: 2, up: 4, size: .2, life: .9, gravity: 11, z: 3, color: 0xf2d668, to: 0xb98f3a });
      }
      row.rig.keep();
    }
    const ramp = fight.lumps.find(l => l.kind === 'ramp'); if (!ramp) { this.rampAt = null; this.ramp.root.visible = false; } else { if (!this.rampAt) this.rampAt = { z: ramp.z, was: ramp.z }; this.rampAt.was = this.rampAt.z; this.rampAt.z = ramp.z; this.ramp.root.visible = true; }
    this.beacon.value = .82 + .18 * Math.sin(this.time * 9);
  }

  // ------------------------------------------------------------- the live wire --

  private live(dt: number, fight: HankFight, by: Note | undefined): void {
    const w = fight.wire; if (!w) { this.wire = null; return; }
    const red = fight.reds.find(r => r.shape === 'low'), last = this.wire, ends: Ends = [-13, w.high, w.z, 13, w.high, w.z];
    // (It is where they have it, from the first moment: what holds it is a beak, and not the rules.)
    for (const c of fight.crows) if (c.mode === 'wire') { const o = c.side < 0 ? 0 : 3, by = this.bearers[o / 3]; if (by) { by.socket('beak', _d); ends[o] = _d.x; ends[o + 1] = _d.y; ends[o + 2] = _d.z - this.stage.carriage.position.z; } else { ends[o] = c.x; ends[o + 2] = c.z; } }
    // It comes, and hangs there: slack, spitting, swinging in their beaks. And then it comes on, as straight as a rule, and white.
    const still = !!last && !!red && Math.abs(w.z - last.z) < 1e-4, comes = !!last && !still && last.hangs > .02 || !!last?.gone || !red, was = last?.hangs ?? 0;
    const wire = this.wire = { z: w.z, was: last?.z ?? w.z, left: red?.left ?? 0, live: w.live, ends, before: last?.ends ?? ends, hangs: clamp(was + (comes ? -dt * 9 : still ? dt * 6 : 0), 0, 1), comes: clamp((last?.comes ?? 0) + (comes ? dt * 9 : 0), 0, 1), gone: comes ? (last?.gone ?? 0) + dt : 0 };
    // (the first one comes cold: it is a cable, and that is all it is)
    if (!w.live) return; const d = this.dice, close = clamp(1 - wire.left / .4, 0, 1), y = w.high - wire.hangs * .9;
    if (d.next() < .3 + .7 * Math.max(close, wire.hangs)) { const x = d.range(-12.5, 12.5); this.sparks.burst(close > 0 ? 3 : 2, x, y - .05, w.z, 3 + close * 3, 0, -.5, WIRE_PACE * -.1, .5, d.next() < .4 ? 2 : 0); }
    // (it spits)
    if (wire.hangs > .5 && d.next() < .16) { const x = d.range(-6.5, 6.5); this.sparks.burst(9, x, y - .5, w.z, 4.5, 0, 2.4, 1.5, .7, d.next() < .5 ? 2 : 0); }
    if (comes && wire.gone <= dt * 1.5 && red) for (let i = 0; i < 12; i++) this.sparks.burst(3, lerp(-11, 11, i / 11), w.high, w.z, 6, 0, 1.5, 5, .4, i % 3 ? 0 : 2);
    if (this.flick > .1) { const x = d.range(-11, 11); this.puffs.burst(1, x, y + .15, this.stage.z + w.z, { speed: .5, up: 2.2, size: .42, life: 1.1, spread: .2, along: -4, color: 0x7d7672 }); }
    if (this.flick > .1) this.flick = 0; if (by) for (let i = 0; i < 9; i++) this.sparks.burst(4, d.range(-9, 9), WIRE, .3, 6, 0, 2, 5, .5, i % 3 ? 0 : 2);
  }

  // ---------------------------------------------------------------- lightning --

  private weather(fight: HankFight, fell: Note | undefined, him: Note | undefined): void {
    const red = fight.reds.find(r => r.by === 'bolt' && !r.faint); this.storm = red ? { side: red.side, left: red.left, of: red.of } : null; if (!fell) return;
    // (if it is him that it falls on, there is a limb of it that goes to him: in at his boots, and up through the rest of him)
    this.struck = { t: 0, side: fell.side, him: him ? { x: lerp(him.x, 0, .1), y: lerp(him.y, PIVOT_Y, .1) } : null }; const d = this.dice, z = this.stage.z;
    for (const [x, k] of [[5.2, 1], [11.6, .7], [1.6, .4]] as const) {
      const at = x * fell.side, over = x > 6.9 ? .9 : 0; for (let i = 0; i < 16 * k; i++) { const a = d.range(0, 6.28), s = d.range(2, 7); this.bits.throw(at + Math.cos(a) * .4, over + .2, z - 1 + Math.sin(a) * .4, Math.cos(a) * s, d.range(6, 15), Math.sin(a) * s - this.stage.pace * .7, { size: d.range(.22, .62), life: d.range(1, 1.8), gravity: 22, spin: 13, color: i % 3 ? EARTH : 0x3a2c20, sy: 1.6 }); }
      this.stain(at, over, -1, 1.2 + 1.9 * k, 2.4, true);
      this.puffs.burst(Math.round(11 * k), at, over + .3, z - .7, { speed: 6, up: 5.5, size: .8, life: 1, spread: .5, along: this.stage.pace * .7, color: 0x6b5f52 }); this.sparks.burst(Math.round(16 * k), at, over + .2, -1, 9, 0, 6, 0, .5, 1);
    }
  }

  // ----------------------------------------------------------------- as drawn --

  present(alpha: number): void {
    const back = (1 - alpha) * this.dt, now = this.time - back, s = this.strokes.begin(); this.bits.present(back);
    this.spilt(s); this.puffs.draw(s, back, this.stage.drawnZ);
    for (const one of this.strings) if (one.mode !== 'off') { one.rig.present(alpha); this.strand(s, one, now); }
    if (this.ballMode !== 'off') { this.green.present(alpha); this.comet(s); }
    for (const row of this.rows) if (row.lump) { row.rig.present(alpha); this.heat(s, row); }
    if (this.rampAt) { this.ramp.root.position.set(0, 0, lerp(this.rampAt.was, this.rampAt.z, alpha) + .42); this.lamps(s, now); }
    if (this.wire) { if (this.wire.live) this.hum(s, alpha, now); else this.cable(s, alpha, now); } if (this.storm) this.prickle(s, this.storm, now); if (this.struck.t < .46) this.fork(s, this.struck.t - back, now);
    this.sparks.draw(s, back, .045); s.end();
  }

  private spilt(s: Strokes): void {
    for (const [i, one] of this.stains.entries()) {
      // (gone before it is at the foot of the picture, where it would be a black smear and no longer anything that lies on a road)
      if (one.t >= one.of) continue; const near = smooth((this.stage.lens.z - one.z - one.r * .6 - Math.max(6, this.stage.lens.y * 1.6)) / 2.4); if (near <= 0) continue; const z = one.z - this.stage.drawnZ, out = 1 - Math.exp(-one.t * 22), k = clamp((one.of - one.t) * 3, 0, 1) * near, r = one.r * lerp(.35, 1, out), at = (j: number, far: number, size: number): void => { const a = hash(i * 7 + j) * 6.283, f = r * far * (.6 + .5 * hash(j + i * 3)); s.pool(one.x + Math.cos(a) * f, one.y + j * .002, z + Math.sin(a) * f * .8, r * size, r * size * .85, k); };
      if (one.burnt) { s.ink(SOOT, .9, .9, 1); for (let j = 0; j < 7; j++) at(j, j ? .7 : 0, j ? .4 + .35 * hash(j) : 1.25); if (one.t < .5) s.ink(ICE, .9 * (1 - one.t * 2), .4, 1).pool(one.x, one.y + .03, z, r * .8, r * .6, near); }
      else { s.ink(RIND, 1); for (let j = 0; j < 9; j++) at(j, j ? .95 : 0, j ? .1 + .22 * hash(j) : .62); s.ink(PULP, 1); for (let j = 10; j < 15; j++) at(j, j > 10 ? .5 : 0, j > 10 ? .1 + .12 * hash(j) : .4); }
    }
  }
  /** The wire they are strung on: out of his fist, through one after the other, and shining; and when he has let go of it, the end of it after the first of them. */
  private strand(s: Strokes, one: Strung, now: number): void {
    const held = one.mode === 'whirl', loose = clamp(one.t / .16, 0, 1), after = held ? -1 : one.t - FLIGHT; if (!held && after > .26) return; if (held) this.grip(_f);
    for (const pass of [0, 1]) {
      if (pass) s.ink(SHINE, 1); else s.ink(STEEL, .9); const w = pass ? .03 : .075; let begun = false, k = 1;
      for (let i = held || loose < 1 ? -1 : 0; i < STRUNG; i++) {
        if (i >= 0 && one.gone[i]) { begun = false; continue; } const b = i < 0 ? _f : one.bones[i].position; if (i < 0) { if (!held) _f.copy(one.bones[0].position).lerp(this.grip(_e), 1 - loose); }
        if (!begun) { s.from(b.x, b.y, b.z, w, k); _d.copy(b); begun = true; continue; }
        // (between two of them it bellies out behind the way they go; and it parts in the middle when they are by)
        const v = one.v[i], len = _d.distanceTo(b), part = after > 0 ? clamp(after / .16, 0, 1) : 0, sag = held ? .16 : .5 * (1 - smooth(one.t / FLIGHT)) + .12;
        for (let j = 1; j <= 7; j++) { const u = j / 7, belly = 4 * u * (1 - u) * sag * Math.min(1, len * .3), shake = Math.sin(now * 60 + j * 2 + i) * .03 * (held ? 0 : 1); k = part ? clamp(Math.abs(u - .5) * 2 - part, 0, .2) * 5 : 1; s.to(lerp(_d.x, b.x, u) - Math.sign(v.x) * belly * (held ? .8 : 0), lerp(_d.y, b.y, u) - belly * .6 + shake, lerp(_d.z, b.z, u) - belly * (held ? 0 : 1.4), w, k); }
        k = 1; _d.copy(b);
      }
    }
    // (the light of them, in the air)
    const lit = one.glow.value; if (lit <= .02) return; s.ink(RUDDY, .3 * lit, .16 * Math.min(1, lit), 1); for (let i = 0; i < STRUNG; i++) if (!one.gone[i]) { const p = one.bones[i].position, r = one.vols[i].scale.x; s.dot(p.x, p.y, p.z + .5, 1.35 * r, held ? .9 : 1); }
  }
  private comet(s: Strokes): void {
    const fast = this.ballV.length(), hot = this.way < 0 ? clamp((fast - 8) / 16, 0, 1) : clamp((fast - 10) / 40, 0, .3); if (hot <= .02) return; const p = this.ball.position, n = this.last?.n ?? 0;
    for (const pass of [0, 1]) { if (pass) s.ink(CORE, .75 * hot); else s.ink(LIME, .8 * hot, .6 * hot, 1); s.from(p.x, p.y, p.z, pass ? .3 : 1 + n * .12); for (let i = 1; i < this.tail.length; i++) { const u = i / (this.tail.length - 1), t = this.tail[i]; s.to(t.x, t.y, t.z, (pass ? .3 : 1 + n * .12) * (1 - u) + .01, 1 - u * u); } }
  }
  /** The heat off the wire a bale is bound in: on the road before it, and in the air about every hoop. */
  private heat(s: Strokes, row: Row): void {
    for (let i = 0; i < ABREAST; i++) { const p = row.rig.bones[i * 2].position; s.ink(RUDDY, .6, .4, 1).pool(p.x, .035, p.z + .5, 3.3, 1.2); for (let j = 0; j < ROLLS * 2; j++) { const x = p.x + (Math.floor(j / 2) - (ROLLS - 1) / 2) * PITCH + (j % 2 ? .57 : -.57); s.ink(RUDDY, .7 * this.glow.value, .4, 1).from(x, p.y - .95, p.z + .55, .3, 0).to(x, p.y - .3, p.z + .55, .36).to(x, p.y + .35, p.z + .4, .36).to(x, p.y + .95, p.z + .2, .3, 0); } }
  }
  /** Lamps along the boards, and light running up them: this way. */
  private lamps(s: Strokes, now: number): void {
    const z = this.ramp.root.position.z; for (let i = 0; i < 7; i++) { const x = -6.3 + i * 2.1; for (let j = 0; j < 4; j++) { const u = j / 3, on = .35 + .65 * Math.max(0, Math.cos((now * 2.2 - u * .75) * Math.PI * 2)) ** 2; s.ink(GOLD, .75, .42, 1).dot(x, .16 + 1.1 * u, z - 3 * u, .3 + .34 * on, on); } }
  }

  /** With nothing in it: black and slack, and it sways as they carry it. As it comes they have it up to where it trips him, all along. */
  private cable(s: Strokes, alpha: number, now: number): void {
    const w = this.wire!, e = w.before.map((v, i) => lerp(v, w.ends[i], alpha)) as Ends, near = smooth((w.z + 46) / 40), slack = lerp(1.15, .2, smooth(w.comes)), n = 30;
    for (const pass of [0, 1]) {
      s.ink(pass ? DULL : TAR, 1); const wide = pass ? lerp(.03, .02, near) : lerp(.125, .075, near), up = pass ? wide * 1.4 : 0;
      for (let i = 0; i <= n; i++) { const u = i / n, m = 4 * u * (1 - u), x = lerp(e[0], e[3], u), y = Math.max(.1, lerp(e[1], e[4], u) - slack * m + .1 * m * Math.sin(now * 4.3 + u * 7)) + up, z = lerp(e[2], e[5], u) + .3 * m * Math.sin(now * 2.6 + u * 3); if (i) s.to(x, y, z, wide); else s.from(x, y, z, wide); }
    }
  }
  /** White inside and red about it, from beak to beak, and never still: the light of it goes along the road under it. While it waits it is slack and dull, and gutters; when it comes it is drawn tight, and is white from end to end. */
  private hum(s: Strokes, alpha: number, now: number): void {
    const w = this.wire!, q = w.before, r = w.ends, e = q.map((v, i) => lerp(v, r[i], alpha)) as Ends, dz = (w.was - w.z) * (1 - alpha), close = clamp(1 - w.left / .4, 0, 1), live = w.left > 0 || w.z < 1, beat = close > 0 && live ? .5 + .5 * Math.sin(now * 75) : 0, near = smooth((w.z + 46) / 40), n = 44, seed = Math.floor(now * 24) * 13.7, hangs = smooth(w.hangs), taut = smooth(w.comes) * (1 - .6 * smooth((w.z - .6) / 2.4));
    // (guttering: it is nearly out, and then it is not. And once it is by him it is only a wire that somebody is taking away)
    const by = smooth((w.z + dz - .6) / 2.4), dull = Math.max(hangs * (.5 + .5 * Math.sin(now * 23) * Math.sin(now * 9.1)) * .6, by * .85), slack = lerp(.34 + 1.05 * hangs, .03, taut), sway = hangs * .32 * Math.sin(now * 3.4), jolt = (.05 + .07 * close + .05 * hangs) * (1 - .6 * taut);
    const at = (u: number, out: THREE.Vector3): THREE.Vector3 => { const m = 4 * u * (1 - u); return out.set(lerp(e[0], e[3], u), Math.max(.3, lerp(e[1], e[4], u) - slack * m + sway * m * Math.sin(u * 5) + m * jolt * Math.sin(now * 91 + u * 40) * Math.sin(u * 22 + now * 11)), lerp(e[2], e[5], u) + sway * m * .8); };
    // (what it lights)
    s.ink(RUDDY, (.6 + .25 * beat) * (1 - dull), .5, 1).flat(-6.95, 6.95, .04, w.z + dz, 1.5 + 1.1 * close + .5 * taut); s.ink(RUDDY, (.7 + .2 * beat) * (1 - dull), .72 * (1 - dull), 1).flat(-13.4, -6.95, .97, w.z + dz, 1.2 + close, 0, 1).flat(6.95, 13.4, .97, w.z + dz, 1.2 + close, 1, 0);
    for (const pass of [0, 1, 2, 3]) {
      if (pass === 0) s.ink(RUDDY, (.5 + .3 * Math.max(close, taut)) * (1 - dull), .34 + .2 * close, 1); else if (pass === 1) s.ink(RUDDY, 1, .95, 0); else if (pass === 2) s.ink(EMBER, 1 - .7 * by, 1, 0); else s.ink(CORE, 1, 1, 0);
      const wide = (pass === 0 ? .62 + .5 * close + .2 * beat + .3 * taut : pass === 1 ? .1 + .035 * taut : pass === 2 ? .072 + .045 * taut : (.042 + .055 * taut) * (1 - .55 * dull)) * (pass ? lerp(1.5, 1, near) * (1 + .7 * close) * (1 - .55 * by) : 1);
      for (let i = 0; i <= n; i++) { at(i / n, _d); const k = pass > 1 ? 1 - (pass > 2 ? dull * .9 : 0) : .8 + .2 * hash(i + seed); if (i) s.to(_d.x, _d.y, _d.z, wide, k); else s.from(_d.x, _d.y, _d.z, wide, k); }
    }
    // Things that crawl along it, and little arcs off it down at the road: most of them while it has nothing else to do.
    for (let i = 0; i < 7; i++) { const u = (hash(i * 9.1) + now * (.32 + .3 * hash(i * 3.3)) * (i % 2 ? 1 : -1)) % 1, v = u < 0 ? u + 1 : u; at(v, _d); s.ink(EMBER, .9, .5, 1).dot(_d.x, _d.y, _d.z, .3 + .22 * hash(i + seed)); s.ink(CORE, 1).dot(_d.x, _d.y, _d.z, .085); if (hash(i * 5 + seed) < .45 + .5 * Math.max(close, hangs)) { const g = hash(i * 7 + seed) - .5, w0 = .035 + .03 * hangs; s.ink(CORE, 1).jag(_d.x, _d.y, _d.z, _d.x + g * 1.6, Math.max(.06, _d.y - .4 - .9 * hash(i * 2 + seed) * (1 + close + hangs)), _d.z + .1, 5, .24, seed + i * 17, w0, .008); } }
    for (const o of [0, 3]) { s.ink(RUDDY, .8, .4, 1).dot(e[o], e[o + 1], e[o + 2], .6 + .2 * hash(seed + o)); s.ink(CORE, 1).dot(e[o], e[o + 1], e[o + 2], .1); }
  }

  /** Before it falls: the air on that side cannot keep still, more and more of it; and at the last, hairs of it feel their way down from the cloud. */
  private prickle(s: Strokes, r: { side: Side; left: number; of: number }, now: number): void {
    const fuse = clamp(1 - r.left / r.of, 0, 1), n = Math.round(3 + 11 * fuse * fuse);
    for (let i = 0; i < n; i++) {
      const beat = Math.floor(now * 13 + i * .37), seed = beat * 7.7 + i * 91.3, age = (now * 13 + i * .37) % 1, a = rad(lerp(-10, 172, hash(seed))) * r.side, d = lerp(3.4, FEET + .3, Math.sqrt(hash(seed + 1))), x = Math.sin(a) * d, y = Math.max(1, PIVOT_Y - Math.cos(a) * d), g = hash(seed + 2) * 6.28, l = lerp(.8, 2.3, hash(seed + 3)) * (.7 + .6 * fuse), k = 1 - age * .7, bx = x + Math.cos(g) * l, by = Math.max(.4, y + Math.sin(g) * l);
      s.ink(VIOLET, .75, .6, 1).from(x, y, -.9, .5, k).to(bx, by, -.9, .36, k); s.ink(CORE, 1).jag(x, y, -.88, bx, by, -.88, 6, .42, seed, .075, .02, k);
    }
    const k = 1 - r.left / .4; if (k <= 0) return;
    for (let i = 0; i < 6; i++) { const seed = i * 41 + Math.floor(now * 30) * (i % 2 ? .013 : .02), x = [5.6, 8.6, 2.6, 7.2, 4.2, 10.4][i] * r.side, y = lerp(27, [2.5, 6, 9, 11, 5, 9][i], k ** (1 + i * .16)); s.ink(VIOLET, .34, .3, 1).jag(x * .72, 30, -1, x, y, -1, 12, .9, i * 41, .16, .2, .5 + .5 * k); s.ink(ICE, .9).jag(x * .72, 30, -.98, x, y, -.98, 12, .9, i * 41, .022, .03 + .03 * k); s.ink(CORE, 1).dot(x, y, -.98, .1 + .06 * hash(seed)); }
  }
  /** And it falls: from the cloud to the ground through the whole of the red half, and is there in the eye for a while. */
  private fork(s: Strokes, t: number, now: number): void {
    const { side } = this.struck, on = t < .12, k = on ? 1 : clamp(1 - (t - .12) / .3, 0, 1) ** 1.5, seed = 5.5 + side + (on ? Math.floor(now * 26) * 3.7 : 90), z = -.8, g = side;
    const limbs: readonly (readonly [number, number, number, number, number, number, number])[] = [ // from, to, how wide at each end, how wild
      [4.4, 31, 7.4, 14.5, .24, .22, 1.7], [7.4, 14.5, 7.9, 8, .22, .2, 1.1], [7.9, 8, 5.2, 0, .2, .14, 1.2],
      [6.1, 21, 2.2, 15.6, .1, .03, 1.1], [7.4, 14.5, 11.8, 9.6, .13, .1, 1.1], [11.8, 9.6, 11.6, .9, .1, .06, 1.2], [7.9, 8, 3.6, 5.2, .12, .09, .9], [3.6, 5.2, 1.6, 0, .09, .05, .8], [11.8, 9.6, 14.6, 6.6, .05, .015, .8], [5.6, 21, 9.4, 17.4, .07, .015, .9], [6.4, 3.8, 8.4, 1, .06, .015, .6]];
    // (it parts from the stem as high as may be, so that it is seen to come down on him and not across at him)
    const him = this.struck.him, all = him ? [...limbs, him.y < 13 ? [7.4, 14.5, him.x * g, him.y, .24, .17, 1] as const : [4.4, 31, him.x * g, him.y, .24, .17, 1] as const] : limbs;
    for (const pass of [0, 1, 2]) for (const [i, [ax, ay, bx, by, w0, w1, wild]] of all.entries()) {
      if (pass === 0) s.ink(VIOLET, .8 * k, .62 * k, 1); else if (pass === 1) s.ink(ICE, k, k, 0); else s.ink(CORE, on ? 1 : k * k, on ? 1 : k * k, 0);
      const f = pass === 0 ? 6 : pass === 1 ? 1.5 : .85, thin = on ? 1 : .25 + .5 * k, add = pass === 0 ? .3 : 0; s.jag(ax * g, ay, z, bx * g, by, z, 9, wild, seed + i * 23, w0 * f * thin + add, w1 * f * thin + add);
    }
    if (on && him) s.ink(ICE, .95, .6, 1).dot(him.x, him.y, z + .1, 1.7); if (on) { s.ink(ICE, .85, .5, 1).dot(5.2 * g, .3, z, 2.8).dot(11.6 * g, 1, z, 1.8).dot(1.6 * g, .2, z, 1.4); s.ink(VIOLET, .28, .2, 1).dot(7 * g, 9, z - .2, 11); }
  }

  dispose(): void { for (const rig of [...this.strings, ...this.rows].map(one => one.rig).concat(this.green, this.ramp)) { disposeTree(rig.root); rig.dispose(); } }
}

/** Four round bales on one axle, lying across the road: straw wound up like a carpet, and at both ends of each a hoop of wire that has been in the fire. */
function bale(kit: Kit, x: number, d: Dice): void {
  const L = 1.2, r = ROLL * .95;
  kit.tube(.05, .05, 5.4, 6, lamp(HOTTER), { x, rz: Math.PI / 2 });
  for (let i = 0; i < ROLLS; i++) {
    const o = i - (ROLLS - 1) / 2, c0 = x + o * PITCH, spin = d.range(0, 6.283);
    kit.add(new THREE.CylinderGeometry(r, r, L, 18, 1), HAY, { x: c0, rz: Math.PI / 2 }, 0, (v, c) => { const a = Math.round(Math.atan2(v.x, v.z) * 18 / 6.283 + 18) % 18; c.multiplyScalar(.7 + .42 * hash(a * 3.1 + o * 7 + x)); });
    // (its loose end, so that it is seen to roll; and what sticks out)
    kit.box(L * .96, .06, .34, 0xb08436, { x: c0, y: Math.cos(spin) * r, z: Math.sin(spin) * r, rx: spin + .12 }); kit.box(L * .96, .05, .1, 0xf7e08a, { x: c0, y: Math.cos(spin + .3) * r * 1.02, z: Math.sin(spin + .3) * r * 1.02, rx: spin + .42 });
    for (let i = 0; i < 14; i++) { const a = d.range(0, 6.283); kit.box(.05, d.range(.12, .26), .022, i % 3 ? 0xf0cf5a : HAY_OLD, { x: c0 + d.range(-L / 2, L / 2), y: Math.cos(a) * r, z: Math.sin(a) * r, rx: a + d.range(-.7, .7), rz: d.range(-.5, .5) }); }
    for (const s of [-1, 1]) { for (const [q, hue] of [[.88, HAY_OLD], [.6, HAY], [.34, HAY_OLD]] as const) kit.tube(r * q, r * q, .03, 12, hue, { x: c0 + s * (L / 2 + .012 * (1 - q)), rz: Math.PI / 2 }); kit.ring(r * .985, .068, lamp(HOTTER), { x: c0 + s * L * .48, ry: Math.PI / 2 }, [5, 18]); }
  }
}
/** Bales in a step across the road, and boards up it from edge to edge: wherever he is, he rides up one. The front edge is at z = 0, and 1.1 m up at -3. */
function stack(kit: Kit): void {
  const d = new Dice(0x4e1), slope = Math.atan2(1.1, 3), long = Math.hypot(1.1, 3);
  const square = (x: number, y: number, z: number, w: number): void => { kit.block(w, .5, .92, .05, HAY, { x, y, z, ry: d.range(-.03, .03) }, .12); for (const s of [-1, 1]) kit.box(.045, .515, .935, 0x7a5a2a, { x: x + s * w * .24, y, z }); };
  for (let i = 0; i < 8; i++) { const x = -6.13 + i * 1.75; square(x, .25, -2.5, 1.66); square(x + (i % 2 ? .06 : -.05), .25, -1.5, 1.66); }
  for (let i = 0; i < 7; i++) square(-5.4 + i * 1.8, .72, -2.55, 1.7);
  for (const s of [-1, 1]) { square(s * 7.1, .25, -1.4, 1.3); square(s * 7.15, .25, -2.4, 1.3); square(s * 7.1, .76, -2.2, 1.3); square(s * 7.15, 1.27, -2.5, 1.2); }
  for (let i = 0; i < 6; i++) {
    const x = -5.25 + i * 2.1, w = 1.72, tone = [0x9a7850, 0x8a6a48, 0xa38258, 0x86653f, 0x967349, 0x8f6f4a][i]; for (const o of [-1, 0, 1]) kit.box(w / 3 - .03, .07, long, tone, { x: x + o * w / 3, y: .55 + .035, z: -1.5, rx: slope }, .1);
    for (const u of [.12, .5, .88]) kit.box(w, .05, .1, 0x6d5236, { x, y: 1.1 * u + .075, z: -3 * u, rx: slope });
    // (lamps down both its sides, and one along each end)
    for (const s of [-1, 1]) kit.box(.09, .1, long, lamp(AMBER), { x: x + s * w / 2, y: .6, z: -1.5, rx: slope }); kit.box(w, .1, .1, lamp(AMBER), { x, y: .05, z: .02, rx: slope }); kit.box(w, .12, .09, lamp(0xffc766), { x, y: 1.13, z: -3, rx: slope });
  }
}


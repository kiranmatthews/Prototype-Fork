import * as THREE from 'three';
import { KITE_FATE, type EncounterRider } from './encounter';
import { clamp, Dice, disposeTree, lerp, smooth, type Kit } from './gorgonKit';
import type { HankFight, Note } from './hankFight';
import { hash, Puffs, Strokes } from './hankFx';
import type { Part, Stage } from './hankStage';
import { SkinRig, type RigPlan } from './skinRig';

// WHAT IS LEFT OF THE RIDER, and what is left on him. How he goes himself is his own picture's (KiteFates, in kiteStage); this is what goes with it: the current that
// runs about on him and the smoke that comes off him after it, and the one pumpkin that was thrown up as he was thrown down, and comes down where he sits. It
// comes down over his head. Hank gets that back.
//
// It all hangs on the rider as he is drawn (EncounterRider.head, and .joints), so it is on him in between two steps as well.

const F = [0, 0, 1] as const, R = .67, SQUAT = .85, RIBS = 9, TURN = Math.PI * 2;
/** Origin: the middle of it, which is the middle of the skull it is on. Its face is to +Z. */
export const LANTERN: RigPlan<'lantern' | 'lantern_vol'> = { id: 'hank lantern', budget: 5000, sockets: {}, note: 'A jack-o\'-lantern a metre and a third across with the bottom knocked out of it, down over the rider\'s head as far as his shoulders. It grins, and is not happy about it, and he is seen to look out of its eyes.',
  joints: [{ id: 'lantern', parent: null, head: [0, 0, 0], tail: [0, R, 0], front: F }, { id: 'lantern_vol', parent: 'lantern', head: [0, -R * SQUAT, 0], tail: [0, R * SQUAT, 0], front: F }] };

/** How far below the middle of his skull the middle of it comes to sit (m): on his shoulders. */
const SITS = .13;
const ORANGE = 0xe2702a, RUST = 0x9c3f16, FLESH = 0xf0a24a, STEM = 0x6b5a38, HOLE = 0x2a120a, EYE = 0xfff4d6;
const _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

/** How far out its skin is that way (of `R`), and how deep in a groove. */
function skin(d: THREE.Vector3): { r: number; groove: number } {
  const groove = (1 - Math.abs(Math.cos(Math.atan2(d.x, d.z) * RIBS / 2)) ** .55) * smooth(Math.hypot(d.x, d.z) * 2);
  return { r: (1 - .12 * groove) * (1 - .15 * Math.exp(-((1 - Math.abs(d.y)) ** 2) * 60)), groove };
}
type Poly = readonly (readonly [number, number])[];
/** A grin from ear to ear with four teeth in it, two eyes that go up in the middle, and a nose. (Across and up, of `R`.) */
const FACE: readonly Poly[] = [
  [[-.60, .10], [-.18, .12], [-.30, .50]], [[.18, .12], [.60, .10], [.30, .50]], [[-.09, -.06], [.09, -.06], [0, .10]],
  [[-.72, -.10], [-.62, -.36], [-.42, -.55], [-.34, -.40], [-.18, -.45], [-.12, -.62], [.12, -.62], [.18, -.45], [.34, -.40], [.42, -.55], [.62, -.36], [.72, -.10], [.44, -.27], [.36, -.40], [.22, -.31], [.12, -.32], [-.12, -.32], [-.22, -.31], [-.36, -.40], [-.44, -.27]],
];
/** Something flat laid on the front of it: cut up small enough to go round with it. */
function laid(kit: Kit, shape: Poly, out: number, hue: number, wider = 0): void {
  const line = shape.map(([x, y]) => new THREE.Vector2(x, y)); if (THREE.ShapeUtils.isClockWise(line)) line.reverse();
  const edge = line.map((p, i) => { const a = line[(i + line.length - 1) % line.length], b = line[(i + 1) % line.length], t = p.clone().sub(a).normalize(), u = b.clone().sub(p).normalize(), n = new THREE.Vector2(t.y + u.y, -t.x - u.x), l = Math.max(.6, n.length()); return p.clone().addScaledVector(n.divideScalar(l), wider * Math.min(2, 2 / l)); });
  const place: number[] = [], put = (a: THREE.Vector2, b: THREE.Vector2, c: THREE.Vector2, deep: number): void => {
    const sides = [a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)], most = Math.max(...sides);
    if (deep < 4 && most > .2) { const [p, q, r] = most === sides[0] ? [a, b, c] : most === sides[1] ? [b, c, a] : [c, a, b], m = p.clone().lerp(q, .5); put(p, m, r, deep + 1); put(m, q, r, deep + 1); return; }
    for (const p of [a, b, c]) { _d.set(p.x, p.y, Math.sqrt(Math.max(.05, 1 - p.x * p.x - p.y * p.y))).normalize(); const r = skin(_d).r * R * out; place.push(_d.x * r, _d.y * r * SQUAT, _d.z * r); }
  };
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(edge, [])) put(edge[a], edge[b], edge[c], 0);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(place, 3)); g.computeVertexNormals(); kit.add(g, hue);
}
function lantern(kit: Kit): void {
  // The rind of it, down to where the bottom was: broken off all round, thick, and pale inside.
  const dice = new Dice(0x77), N = RIBS * 4, LOW = 2.56, torn = Array.from({ length: N + 1 }, (_, i) => LOW + (i % 2 ? .10 : -.05) * dice.range(.5, 1.3)); torn[N] = torn[0];
  const shell = (k: number, from: number, rows: number, flip: boolean): THREE.BufferGeometry => {
    const place: number[] = [], index: number[] = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= N; i++) { const a = i / N * TURN, v = lerp(from, torn[i], j / rows); _d.set(Math.sin(v) * Math.sin(a), Math.cos(v), Math.sin(v) * Math.cos(a)); const r = skin(_d).r * R * k; place.push(_d.x * r, _d.y * r * SQUAT, _d.z * r); if (i && j) { const p = (j - 1) * (N + 1) + i - 1, q = p + 1, s = p + N + 1, t = s + 1; index.push(...(flip ? [p, q, s, q, t, s] : [p, s, q, q, s, t])); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(place, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
  };
  const hue = new THREE.Color(ORANGE), deep = new THREE.Color(RUST);
  kit.add(shell(1, 0, 12, false), ORANGE, {}, 0, (v, c) => { _d.copy(v); _d.y /= SQUAT; const { groove } = skin(_d.normalize()); c.copy(hue).lerp(deep, clamp(groove * 1.25 + .3 * smooth(-_d.y), 0, 1)); }).add(shell(.88, 1.6, 4, true), FLESH);
  for (let i = 0; i < N; i++) { const at = (j: number, k: number): number[] => { const a = j / N * TURN; _d.set(Math.sin(torn[j]) * Math.sin(a), Math.cos(torn[j]), Math.sin(torn[j]) * Math.cos(a)); const r = skin(_d).r * R * k; return [_d.x * r, _d.y * r * SQUAT, _d.z * r]; }, [a, b, c, d] = [at(i, 1), at(i + 1, 1), at(i, .88), at(i + 1, .88)], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...c, ...b, ...b, ...c, ...d], 3)); g.computeVertexNormals(); kit.add(g, FLESH); }
  for (const shape of FACE) { laid(kit, shape, 1.012, FLESH, .035); laid(kit, shape, 1.026, HOLE); }
  // (and he looks out of it)
  for (const [x, y] of [[-.35, .22], [.35, .22]] as const) laid(kit, Array.from({ length: 10 }, (_, i) => [x + Math.cos(i / 10 * TURN) * .072, y + Math.sin(i / 10 * TURN) * .092] as const), 1.042, EYE);
  let y = R * SQUAT * .83, x = 0, lean = 0; for (let i = 0; i < 4; i++) { const h = R * .15, w = R * (.17 - i * .026); kit.tube(w * .84, w, h * 1.15, 6, STEM, { x, y: y + h / 2, rz: -lean }); lean += [.3, .5, .1, -.2][i]; x += Math.sin(lean) * h * .8; y += Math.cos(lean) * h * .85; }
}

/** What the current runs along: from the bar down through him and out at his feet (`KITE_JOINTS`). */
const RUNS: readonly (readonly number[])[] = [[10, 9, 8, 3, 5], [13, 12, 11, 3, 5], [3, 2, 0], [0, 14, 15, 16], [0, 17, 18, 19]];
/** Where it jumps off. */
const ENDS = [5, 10, 13, 9, 12, 15, 18, 16, 19] as const;
const ICE = new THREE.Color(0xc9ecff), HOT = new THREE.Color(0xffffff), DEEP = new THREE.Color(0x3a58d8);

export class HankRelics implements Part {
  /** The rider, once he has gone in. */
  rider: EncounterRider | null = null;
  private readonly lantern = new SkinRig(LANTERN); private readonly vol: THREE.Bone;
  private readonly lines: Strokes; private readonly dice = new Dice(0x2b); private readonly smoke = new Puffs(48, this.dice);
  // The pumpkin: on its way up and down again (this step, and the one before), how it turns, and how much of a jolt is still in it. How it sits on him.
  private mode: 'off' | 'thrown' | 'worn' = 'off'; private readonly at = new THREE.Vector3(); private readonly was = new THREE.Vector3(); private readonly from = new THREE.Vector3(); private readonly turn = new THREE.Quaternion(); private readonly turnWas = new THREE.Quaternion();
  private squash = 0; private squashV = 0; private squashWas = 0; private rock = 0; private rockV = 0;
  private live = 0; private dt = 1 / 60; private flicker = 0;

  constructor(private readonly stage: Stage) {
    const { field } = stage; this.lantern.fill.set(.24, .16); this.lantern.over = true; field.add(this.lantern.root); this.lantern.grey(on => lantern(on('lantern_vol'))); this.vol = this.lantern.bone('lantern_vol'); this.lantern.root.visible = false;
    this.lines = new Strokes(field, 'What is left on him', 640);
  }

  reset(_fight: HankFight): void { this.mode = 'off'; this.lantern.root.visible = false; this.live = this.flicker = 0; this.squash = this.squashV = this.squashWas = this.rock = this.rockV = 0; this.dice.reset(0x2b); this.smoke.clear(); this.lines.begin().end(); }

  step(dt: number, fight: HankFight, _notes: readonly Note[]): void {
    this.dt = dt; this.smoke.update(dt); this.live = 0; const { rider } = this;
    if (fight.rider.alive || !rider?.head || !rider.joints.length) return;
    const t = fight.deadT; if (fight.by === 'pumpkin') this.hatted(t, dt, rider.head); else if (fight.by === 'wire' || fight.by === 'bolt') this.shocked(t, rider.head, rider.joints); else if (fight.by === 'bale') this.rolled(t, rider.joints);
  }

  /** Up over him with a good deal of spin on it, and down on his head. */
  private hatted(t: number, dt: number, head: THREE.Object3D): void {
    const { straw } = this.stage; head.updateWorldMatrix(true, false); _a.setFromMatrixPosition(head.matrixWorld);
    if (this.mode === 'off') { this.mode = 'thrown'; this.from.copy(_a); this.at.copy(_a); this.lantern.root.visible = true; straw.burst(_a.x, _a.y, _a.z, { count: 26, speed: 9, up: 4, size: .26, life: .9, gravity: 19, color: ORANGE, to: RUST }); straw.burst(_a.x, _a.y, _a.z, { count: 14, speed: 7, up: 5, size: .16, life: .8, gravity: 19, color: FLESH, to: 0xc98a3a }); }
    this.was.copy(this.at); this.turnWas.copy(this.turn); this.squashWas = this.squash;
    if (this.mode === 'thrown') {
      const u = clamp(t / KITE_FATE.hatted, 0, 1), rise = 1.9 + .25 * Math.abs(this.from.y - _a.y); this.at.lerpVectors(this.from, _a, smooth(u)); this.at.y = lerp(this.from.y, _a.y, u) + rise * 4 * u * (1 - u);
      head.getWorldQuaternion(_q); const left = (1 - u) ** 1.2; this.turn.setFromAxisAngle(_b.set(.8, .3, .55).normalize(), left * TURN * 2.2).premultiply(_q); this.squash = -.10 * smooth((u - .6) / .4);
      if (u >= 1) { this.mode = 'worn'; this.squash = 0; this.squashV = 11; this.rockV = 5; for (const [hue, n, big] of [[ORANGE, 16, .2], [FLESH, 12, .13]] as const) straw.burst(_a.x, _a.y - .45, _a.z, { count: n, speed: 5, up: 2.5, size: big, life: .7, gravity: 17, color: hue, to: RUST }); }
      return;
    }
    this.squashV += (-this.squash * 620 - this.squashV * 13) * dt; this.squash += this.squashV * dt; this.rockV += (-this.rock * 190 - this.rockV * 5.5) * dt; this.rock += this.rockV * dt;
  }

  /** The current, for as long as he is held in it, and here and there after that; and then he smokes. */
  private shocked(t: number, head: THREE.Object3D, joints: readonly THREE.Object3D[]): void {
    const d = this.dice, { held, dropped } = KITE_FATE, late = t - dropped; this.live = t < held + .03 ? 1 : late > .5 && late < .68 || late > 1.03 && late < 1.12 ? .55 : late > 0 && d.next() < .06 ? .35 : 0;
    this.flicker++;
    if (t < .16) return;
    head.updateWorldMatrix(true, false); _a.setFromMatrixPosition(head.matrixWorld); _d.set(0, 1, 0).transformDirection(head.matrixWorld);
    if (this.flicker % (t < dropped ? 1 : 2) === 0) { const n = d.next(); this.smoke.burst(1, _a.x + _d.x * .42 + d.range(-.22, .22), _a.y + _d.y * .42, _a.z + _d.z * .42 + d.range(-.2, .2), { speed: .5, up: 2.6, size: .22, life: 1.25, spread: .06, color: n < .4 ? 0x3b3a42 : n < .8 ? 0x57565f : 0x77757c }); }
    if (this.flicker % 6 === 0) { _a.setFromMatrixPosition(joints[d.pick([0, 3, 10, 13, 15, 16, 19])].matrixWorld); this.smoke.burst(1, _a.x, _a.y + .1, _a.z, { speed: .3, up: 1.8, size: .13, life: .9, spread: .08, color: 0x4a4952 }); }
  }

  /** Straw, where the bale has been over him, and off him as he comes up and goes down. */
  private rolled(t: number, joints: readonly THREE.Object3D[]): void {
    const { straw } = this.stage, near = (at: number): boolean => t >= at && t - this.dt < at, burst = (joint: number, n: number, up: number): void => { _a.setFromMatrixPosition(joints[joint].matrixWorld); straw.burst(_a.x, Math.max(.1, _a.y), _a.z, { count: n, speed: 5, up, size: .2, life: 1, gravity: 12, spread: .6, color: 0xf2d668, to: 0xb98f3a }); };
    if (near(this.dt)) { burst(0, 14, 5); burst(5, 8, 5); } if (near(KITE_FATE.rolled + .05)) burst(3, 14, 4); if (near(KITE_FATE.flopped)) { burst(3, 12, 3); burst(5, 8, 3); }
  }

  present(alpha: number): void {
    const { rider, lantern } = this, a = clamp(alpha, 0, 1);
    if (this.mode === 'thrown') { lantern.root.position.lerpVectors(this.was, this.at, a); lantern.root.quaternion.slerpQuaternions(this.turnWas, this.turn, a); }
    else if (this.mode === 'worn' && rider?.head) {
      // (it is loose on him, and is a little behind him in all he does)
      rider.head.updateWorldMatrix(true, false); rider.head.matrixWorld.decompose(lantern.root.position, lantern.root.quaternion, _s); lantern.root.quaternion.multiply(_q.setFromAxisAngle(_b.set(0, 0, 1), this.rock * .8)).multiply(_q.setFromAxisAngle(_b.set(1, 0, 0), this.rock * .4)); lantern.root.position.addScaledVector(_d.copy(UP).applyQuaternion(lantern.root.quaternion), -SITS);
    }
    if (this.mode !== 'off') { const k = lerp(this.squashWas, this.squash, a); this.vol.scale.set(1 + .5 * k, 1 - k, 1 + .5 * k); }
    this.lines.begin(); this.smoke.draw(this.lines, (1 - a) * this.dt, 0); if (this.live > 0 && rider) this.current(rider.joints); this.lines.end();
  }
  /** It does not go straight for a hand's breadth, and is somewhere else the next time one looks. */
  private current(joints: readonly THREE.Object3D[]): void {
    const { lines, live } = this, seed = this.flicker >> 1; for (const j of joints) j.updateWorldMatrix(true, false);
    for (const [ink, light, hide, soft, wide] of [[DEEP, .6, .3, 1, .22], [ICE, 1, 1, 0, .055], [HOT, 1, 1, 0, .022]] as const) {
      lines.ink(ink, light, hide, soft);
      RUNS.forEach((run, r) => { for (let leg = 1; leg < run.length; leg++) { _a.setFromMatrixPosition(joints[run[leg - 1]].matrixWorld); _b.setFromMatrixPosition(joints[run[leg]].matrixWorld); lines.jag(_a.x, _a.y, _a.z, _b.x, _b.y, _b.z, 4, .34, seed * 17.3 + r * 7.1 + leg * 3.3, wide, wide, live); } });
      // (and off him into the air, from wherever it has had enough)
      for (let n = 0; n < 3; n++) { const from = joints[ENDS[Math.floor(hash(seed * 3.7 + n) * ENDS.length)]]; _a.setFromMatrixPosition(from.matrixWorld); const a = hash(seed * 1.9 + n * 5) * TURN, far = .5 + .6 * hash(seed + n * 9.1); lines.jag(_a.x, _a.y, _a.z, _a.x + Math.cos(a) * far, _a.y + Math.sin(a) * far, _a.z + .3, 4, .4, seed * 7.7 + n, wide, 0, live); }
    }
  }

  dispose(): void { disposeTree(this.lantern.root); this.lantern.dispose(); }
}

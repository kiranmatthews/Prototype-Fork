import * as THREE from 'three';
import type { Checkpoint, CustomLevelData, Level } from '../level';
import type { BossEncounter, EncounterKite, EncounterMood, EncounterRider, EncounterShot } from './encounter';
import type { WipeoutCause } from '../character/wipeoutPolicy';
import type { KiteSail } from '../kiteTowVisual';
import { touchControlsRequested } from '../touch';
import { clamp, disposeTree, follow, lerp, smooth } from './gorgonKit';
import { HankActor } from './hankActor';
import { HankCrows } from './hankCrows';
import { HankFight, MAX_HEALTH, POLE_X, ROPE, THROW, THROWN, type Death, type View } from './hankFight';
import { HankFx } from './hankFx';
import { HankKite } from './hankKite';
import { HankRelics } from './hankRelics';
import type { Part, Stage } from './hankStage';
import { HankThrows } from './hankThrows';
import { HankVoice } from './hankVoice';
import { dressed } from './hankWardrobe';
import { Spray } from './kiteFx';
import { Mayfield } from './mayfield';
import { BossPlate } from './plate';

// HANK HAYWIRE, over the wheat at Mayfield: two kites, and somebody hanging from each. What the fight is, is told in hankFight, and
// that is where all of it is decided. This is where it meets the game: the rider goes in, what is to be done to him comes out, and
// the kite, the lens and the light are told how it stands. Everything there is to see and hear is a part (hankStage), and each of
// them reads the fight for itself.
//
// `carriage` goes along the road with him, and what the rules measure from the rider is put in there as it is. `field` stands still.

/** How the lens stands for each thing there is to hold: so far back (m), so high, how much of his way across it goes along with, what it looks at
 * (how high, and how far ahead), and how wide it is (deg). */
interface Lens { back: number; high: number; with: number; at: number; ahead: number; fov: number }
const LENS: Readonly<Record<Exclude<View, 'throw' | 'pole'> | 'lane', Lens>> = {
  // on the road: low behind him, with Hank off in the wheat to one side
  road: { back: 9.6, high: 4.1, with: .5, at: 2.3, ahead: 12, fov: 58 },
  // and when something comes up it at him: over his head, or his own back would hide it till it was on him
  lane: { back: 9.8, high: 6.2, with: .5, at: .9, ahead: 11, fov: 58 },
  // in the swing: square to it, the whole of his arc on the screen and both kites over it
  swing: { back: 13.9, high: 6.4, with: .16, at: 7, ahead: 0, fov: 60 },
  // at the cut: over his shoulder and up his own four lines, with somebody among them; and then up there, to see whose hands they are in now
  cut: { back: 6.6, high: 3.3, with: 1, at: 7.9, ahead: 2, fov: 68 },
  caught: { back: 6.4, high: 12.4, with: 0, at: 12, ahead: 1, fov: 52 },
  // over the top: all the way round, and Hank in the middle
  kite: { back: 19.6, high: 10.6, with: .05, at: 11.2, ahead: 0, fov: 62 },
};
/** What each of them does to him. (The scythe takes him clean off his lines and at the glass.) */
const CAUSE: Readonly<Record<Death, WipeoutCause>> = { scythe: 'flick', pumpkin: 'blast', wire: 'lightning', bolt: 'lightning', bale: 'crush' };

/** On a touch screen held upright the game opens the lens itself, till it is as wide as it is high (CameraPortraitFraming). */
const OPENS = typeof matchMedia === 'function' && touchControlsRequested();

const _v = new THREE.Vector3(), _e = new THREE.Euler();

export class HankEncounter implements BossEncounter {
  readonly fight = new HankFight();
  /** His face by the health bar: it enjoys the rider's end, and has an end of its own. */
  readonly plate = new BossPlate({ id: 'hank', gloat: () => !this.fight.rider.alive && !this.fight.beaten,
    fate: () => this.fight.act === 'thrown' ? 'aloft' : this.fight.act === 'pole' && this.fight.actT < QUIVER ? 'landed' : 'perched' });
  readonly ready: Promise<void>;
  readonly chase = true;
  readonly straight = true;
  readonly maxHealth = MAX_HEALTH;
  shake = 0;
  readonly frameMatrix = new THREE.Matrix4();
  readonly frameInverse = new THREE.Matrix4();
  readonly frameQuaternion = new THREE.Quaternion();
  readonly root = new THREE.Group();
  readonly stage: Stage;
  readonly field: Mayfield;
  readonly hank: HankActor;
  readonly wires: HankKite;
  /** How long his end is looked at, and Hank enjoying it, before the curtain (s). */
  get deathWatch(): number { return this.fight.tries ? 1.5 : 2.3; }
  private readonly parts: readonly Part[];
  private readonly relics: HankRelics;
  private readonly checkpoints: Checkpoint[];
  private cut = true;
  /** How the lens stands, on its way from one of its places to the next. */
  private readonly lens: Lens = { ...LENS.road };
  private readonly anchor = new THREE.Vector3();
  private between = 0;
  /** How long the fight has been going, and how long it had been when the lens was last asked for (s): it goes by the clock, and not by how many pictures there are in a second. */
  private time = 0; private shotAt = 0; private aside = 0;
  private zWas = 0;
  /** His own canopy, once its lines are cut: how long ago, and where that was. */
  private adrift = 9;
  private readonly sail: KiteSail = { at: new THREE.Vector3(0, 15, 0), turn: new THREE.Quaternion(), scale: .95, shown: true, ends: null, line: 2.6 };

  readonly kite: EncounterKite;

  constructor(private readonly level: Level, parent: THREE.Object3D, _data: CustomLevelData | null) {
    this.root.name = 'The Last Straw'; parent.add(this.root);
    const carriage = new THREE.Group(), field = new THREE.Group(); carriage.name = 'What goes along with him'; field.name = 'What he goes by'; this.root.add(field, carriage);
    this.stage = { carriage, field, z: 0, drawnZ: 0, pace: 0, rider: { x: 0, y: 0, flying: false, ground: true, alive: true }, pole: new THREE.Vector3(POLE_X, 0, -400), mouth: 0, lens: new THREE.Vector3(), aspect: 1.78,
      straw: new Spray(field, 'Straw'), dust: new Spray(field, 'Dust') };
    this.field = new Mayfield(this.stage); this.hank = new HankActor(this.stage); this.wires = new HankKite(this.stage, this.hank);
    this.parts = [this.field, this.hank, this.wires, new HankCrows(this.stage, this.hank), new HankThrows(this.stage, this.hank), new HankFx(this.stage), new HankVoice(this.stage), this.relics = new HankRelics(this.stage)];
    const fight = this.fight, sail = this.sail, wires = this.wires;
    this.kite = {
      get flight() { return fight.flight; }, get cruise() { return fight.cruise; }, wind: 0, seed: 0x4a7,
      get sail() { sail.ends = wires.strung(sail); return sail; }, get gone() { return fight.gone; }, rides: true,
    };
    // (what is only light throws no shadow. The game knows light by its material, and these are made of ones of their own)
    this.root.traverse(o => { if (((o as THREE.Mesh).material as THREE.ShaderMaterial | undefined)?.isShaderMaterial) o.userData.noShadow = true; });
    // Its checkpoints are the rounds' starts, not crates: never seen, never touched, banked by the fight.
    this.checkpoints = level.checkpoints.slice(0, 3);
    for (const cp of this.checkpoints) {
      const art = cp.art; if (!art) continue;
      const hide = (): void => { art.root.visible = false; }; hide(); void art.ready.then(hide, hide);
    }
    this.reset(true); this.ready = Promise.all([this.plate.ready, dressed(this.root)]).then(() => undefined);
  }

  // ------------------------------------------------- what the game reads --

  get health(): number { return this.fight.health; }
  get phase(): number { return this.fight.stop + 1; }
  get defeated(): boolean { return this.fight.beaten; }
  get canFinish(): boolean { return this.fight.over; }
  /** Until he has seen that there is somebody behind him, it is no fight. */
  get arriving(): boolean { return this.fight.beat === 'overture' && this.fight.act === 'post'; }
  get checkpointStop(): number { return this.fight.stop; }
  get lighting(): EncounterMood | undefined { return this.field.lighting; }
  scaleTime(dt: number): number { const f = this.fight; if (f.hitStop <= 0) return dt; f.hitStop -= dt; return dt * .04; }
  setViewport(_height: number): void { /* the shot asks for nothing by the pixel */ }
  consumeCameraCut(): boolean { const cut = this.cut; this.cut = false; return cut; }
  worldDirectionToLevel(direction: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 { return out.copy(direction); }
  carryDelta(): THREE.Vector3 | null { return null; }

  // ---------------------------------------------------------- lifecycle --

  reset(hard: boolean): void { this.fight.reset(hard); this.begin(); }
  debugRound(round: number): void { this.fight.debugRound(round); this.begin(); }
  private begin(): void {
    this.plate.restart++; this.cut = true; this.shake = this.between = this.aside = this.apart = this.lane = this.up = 0; this.adrift = this.fight.cut ? 9 : -1; Object.assign(this.lens, LENS.road);
    const from = this.fight.stop ? this.checkpoints[this.fight.stop - 1]?.spawnPos.z ?? 0 : 0; this.stage.z = this.stage.drawnZ = this.zWas = from; this.stage.pace = 0; Object.assign(this.stage.rider, { x: 0, y: 0, flying: false, ground: true, alive: true });
    this.stage.pole.set(POLE_X, 0, from - this.fight.poleZ); this.stage.straw.clear(); this.stage.dust.clear(); this.stage.carriage.position.z = from;
    for (const part of this.parts) part.reset(this.fight);
    // (he has a hand on the wire, and the kite it goes to has only now been hung out)
    this.hank.reset(this.fight);
    // (the curtain goes up on this before the first step)
    this.present(1);
  }
  dispose(): void { disposeTree(this.root); for (const part of this.parts) part.dispose(); this.root.removeFromParent(); }

  /** With the curtain down: all that the fight hides until it wants it, shown, and then as it was. */
  warm(on: boolean): void {
    for (const [o, visible, culled] of this.shownFor.splice(0)) { o.visible = visible; o.frustumCulled = culled; }
    if (on) this.root.traverse(o => { this.shownFor.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
  }
  private readonly shownFor: [o: THREE.Object3D, visible: boolean, culled: boolean][] = [];

  // ----------------------------------------------------------- the rider --

  interact(_dt: number, rider: EncounterRider): void {
    this.relics.rider = rider; const f = this.fight, now = f.rider, tow = rider.kite, p = rider.position, stage = this.stage;
    if (f.bankDue) { rider.bank(f.stop === 0 ? null : this.checkpoints[f.stop - 1] ?? null); f.bankDue = false; }
    // (nobody is kept standing at the side of the road until he finds the right button)
    if (tow && !tow.started) tow.start();
    for (const o of f.orders.splice(0)) {
      if (!rider.alive) break;
      if (o.do === 'launch') rider.launch(o.speed);
      else if (o.do === 'kill') rider.kill(CAUSE[o.how], _v.set(p.x - o.side * 1.5, p.y + 1.2, p.z - .4));
      else if (!tow) continue;
      else if (o.do === 'push') tow.push(o.spin);
      else if (o.do === 'kick') tow.kick(o.side, o.spin);
      else tow.stagger(o.side, o.grace);
    }
    // The verge holds him: the wheat is thick, and gives him back.
    if (!tow?.flying && Math.abs(p.x) > VERGE && rider.supported) rider.slide(clamp((Math.sign(p.x) * VERGE - p.x) * .3, -.2, .2));
    Object.assign(now, { flying: !!tow?.flying, angle: tow?.angle ?? 0, spin: tow?.spin ?? 0, lift: tow?.lift ?? 0, slipping: !!tow?.slipping, stick: tow?.stick ?? 0, x: p.x, y: p.y, climb: rider.verticalSpeed, pace: rider.speed, onGround: rider.supported, spinning: rider.spinning, started: tow ? tow.started : now.started, alive: rider.alive || f.over });
    if (f.gone && rider.alive && rider.supported) this.rollUp(rider);
    stage.pace = rider.speed; this.zWas = stage.z; stage.z = p.z; Object.assign(stage.rider, { x: p.x, y: p.y, flying: now.flying, ground: rider.supported, alive: now.alive });
    this.flySail();
  }
  /** It is over, and he has his board under him: he rolls up to where Hank hangs, and stands and looks. */
  private rollUp(rider: EncounterRider): void {
    const p = rider.position, { pole } = this.stage, left = p.z - (pole.z + 1.1); rider.turn(0, -1, .3); rider.slide(clamp(pole.x - 3.9 - p.x, -.07, .07));
    // (so much way as he can still take off before he is there; and once he is past it, none)
    const most = Math.sqrt(2 * 17 * Math.max(0, left)); if (rider.speed > most) rider.slow(most < .4 ? 0 : most / rider.speed);
  }
  /** Where his canopy stands, and all of it is to be seen: out ahead of him on the road, as it tows him; and in the swing over the point he swings from, its front edge down so that all four lines run straight to him, and drawn to the other side
   * of it as he swings, so that he is seen to hang there. */
  private flySail(): void {
    const f = this.fight, { at, turn } = this.sail, air = f.view === 'road' ? 0 : 1, x = this.stage.rider.x; this.up += (air - this.up) * .05;
    if (f.cut) { this.adrift = this.adrift < 0 ? 0 : this.adrift + 1 / 60; const t = this.adrift; this.sail.shown = t < 1.7; if (t <= 0) this.lost.copy(at).setZ(at.z - this.stage.z); at.copy(this.lost).add(_v.set(-7 * t * t, 9 * t, this.stage.z + 6 * t)); turn.setFromEuler(_e.set(.8 + t * 1.6, t * .9, t * 2.2)); return; }
    this.sail.shown = true; const k = smooth(this.up), lead = lerp(-22, -5, k), high = lerp(10.6, 13.3, k);
    // (at the cut it is straight over the two of them, so that the lines go up past Hank on both sides of him)
    this.apart += ((f.view === 'cut' ? 1 : 0) - this.apart) * .05; const c = smooth(this.apart);
    // (and when something comes up the road at him it stands off to the one side of it, or his own lines would be all he sees of that)
    this.lane += ((air || f.beat !== 'skims' && f.beat !== 'bales' ? 0 : f.hank.x < 0 ? 1 : -1) - this.lane) * .04; const lane = this.lane * (1 - k);
    at.set(lerp(-x * .3 * this.up + x * .25 * (1 - this.up) + lane * 7.5, x * .3, c), lerp(high - 2.6 * Math.abs(lane), 18.4, c), this.stage.z + lerp(lead, -4.2, c)); turn.setFromEuler(_e.set(lerp(lerp(-.5, .5, k), .8, c), 0, clamp(x * .035, -.4, .4) * this.up - lane * .2));
  }
  private up = 0; private apart = 0; private lane = 0; private readonly lost = new THREE.Vector3();

  update(dt: number): void {
    const f = this.fight; this.time += dt; f.step(dt); this.shake = Math.max(0, this.shake - dt * 1.9);
    // His pole keeps its distance, and comes nearer from one round to the next; once he is on his way to it, it stands where it is.
    if (f.thrown > THROWN * 2 && f.thrown > 90) this.stage.pole.z = this.stage.z - (this.far += (f.poleZ - this.far) * follow(f.laps ? 1.6 : .5, dt)); else if (f.thrown <= dt * 1.5) this.stage.pole.z = this.stage.z - f.poleZ;
    if (f.clock < dt * 1.5) this.far = f.poleZ;
    for (const note of f.notes) this.shake = Math.max(this.shake, SHAKE[note.say] ?? 0);
    for (const part of this.parts) part.step(dt, f, f.notes);
    f.notes.length = 0; this.stage.straw.update(dt); this.stage.dust.update(dt);
    // (what comes after it is looked at from where he stands: the land is to be laid out there)
    if (f.over) this.stage.lens.set(this.stage.rider.x, 4, this.stage.z + 10);
    if (f.over && !this.gateMoved) { this.gateMoved = true; this.level.moveFinish(this.stage.rider.x, 0, this.stage.z - .3); } else if (!f.over) this.gateMoved = false;
  }
  private far = 380; private gateMoved = false;

  present(alpha: number): void {
    const s = this.stage; s.drawnZ = lerp(this.zWas, s.z, clamp(alpha, 0, 1)); s.carriage.position.z = s.drawnZ; s.carriage.updateMatrixWorld(true);
    for (const part of this.parts) part.present(alpha);
    s.straw.viewer = s.dust.viewer = s.pace; s.straw.present(alpha); s.dust.present(alpha);
  }

  // ------------------------------------------------------------ the lens --

  /** When nothing is asked of the rider there is somebody to look at. So: from where, and at what (from the middle of Hank), and how wide. */
  private get close(): { from: readonly [number, number, number]; at: readonly [number, number, number]; fov: number } | null {
    const f = this.fight;
    // The curtain goes up on a scarecrow in a field, with a crow on each arm; and he sees who is behind him.
    if (f.beat === 'overture' && f.rider.onGround && (f.act === 'post' || f.act === 'notice' && f.actT < .95)) return { from: [-1.9, .95, 5.4], at: [0, .55, 0], fov: 46 };
    // The green one, on his head.
    if (f.act === 'capped' && f.actT > .1 && f.actT < 1.3) return { from: [-1.8, .7, 5.4], at: [0, .55, 0], fov: 46 };
    // The end of the first round: with half his head gone he feels for his hat.
    if (f.act === 'struck' && f.lost === 3 && f.beat === 'rest' && f.actT > .85 && f.actT < 2) return { from: [-1.4 * f.side, .5, 5.2], at: [.3 * f.side, .55, 0], fov: 44 };
    return null;
  }

  shot(rider: THREE.Vector3, eye: THREE.Vector3, target: THREE.Vector3, shape: number): EncounterShot {
    const aspect = OPENS ? Math.max(1, shape) : shape;
    const f = this.fight, l = this.lens, pole = this.stage.pole, dt = this.time - this.shotAt; this.shotAt = this.time; this.stage.aspect = shape; this.anchor.set(0, 0, rider.z);
    if (f.view === 'pole' && f.actT > QUIVER) {
      // Hank, back where he came from, and whoever comes to sit on him.
      const t = f.actT - QUIVER, k = smooth((t - .3) / 2.6); eye.set(pole.x - lerp(2.6, 3.1, k), lerp(1.7, 2.3, k), pole.z + lerp(5.2, 8, k) * Math.max(1, 1.3 / aspect)); target.set(pole.x - lerp(.3, 1.7, k), lerp(3.4, 2.5, k), pole.z); this.stage.lens.copy(eye);
      return { fov: 46, response: 40, near: .2 };
    }
    if (f.view === 'throw' || f.view === 'pole') {
      // Over the rider's shoulder, after him, and there he is; and the rider comes down and may go and look.
      const k = smooth(f.thrown / .6), z = lerp(this.stage.drawnZ - 2, pole.z, smooth(f.thrown / THROWN) * .85), near = clamp((this.stage.drawnZ - pole.z) / THROW, .2, 1); eye.set(rider.x * lerp(.1, .7, k) - 2.2 * k, lerp(l.high, 2.7, k), rider.z + lerp(l.back, lerp(5.6, 8, near), k)); target.set(lerp(0, lerp(rider.x, pole.x, .7), k), lerp(l.at, 2.7, k), z); this.stage.lens.copy(eye);
      return { fov: 54, response: 6, anchor: this.anchor, near: .5 };
    }
    // (he lies on the road, and somebody is pleased: down there, with him before it and Hank over him. Of the scythe he is at the glass)
    if (!f.rider.alive && f.deadT > .3 && f.by !== 'scythe') {
      const s = Math.sign(f.hank.x) || 1, far = Math.max(1, 1.35 / aspect);
      if (f.stop < 3) { eye.set(-1.4 * s, 1.9, rider.z + 8.6 * far); target.set(2 * s, 2.3, rider.z - 2); } else { eye.set(1.2, 1.7, rider.z + 11 * far); target.set(0, 5.4, rider.z - 1); }
      return { fov: f.stop < 3 ? 50 : 62, response: 6, anchor: this.anchor, near: .3 };
    }
    const near = this.close;
    // (his lines are drawn for somebody who stands far off: from among them they would be bars across the picture)
    this.sail.line = near ? 0 : 2.6;
    if (near) {
      const b = this.hank.body.belt.p, z = this.stage.drawnZ + b.z, [x, y, back] = near.from; eye.set(b.x + x, b.y + y, z + back * Math.max(1, 1.2 / aspect)); target.set(b.x + near.at[0], b.y + near.at[1], z + near.at[2]);
      // (the wheat is laid out for where he is ridden behind from, close-up or not)
      this.stage.lens.set(0, l.high, rider.z + l.back);
      return { fov: near.fov, response: 9, anchor: this.anchor, near: .3 };
    }
    // (the more of the wire is wound in, the nearer it is stood to)
    const want = LENS[f.view === 'road' && (f.beat === 'skims' || f.beat === 'bales') ? 'lane' : f.view], k = follow(3.4, dt), wound = f.view === 'kite' ? (ROPE - (f.line.rope ?? ROPE)) * 1.9 : 0; for (const key of ['back', 'high', 'with', 'at', 'ahead', 'fov'] as const) l[key] += (want[key] - (key === 'back' ? wound : 0) - l[key]) * k;
    // (a narrow picture is stood further back from, and goes along with him more)
    const narrow = 1 - smooth((aspect - .6) / .8), wide = clamp(1.5 / Math.max(.5, aspect), 1, 2.4), up = f.view === 'road' ? rider.y : f.view === 'swing' ? Math.max(0, rider.y - 9, (f.hank.y - 8.5) * 1.2) : 0, along = lerp(l.with, f.view === 'swing' ? .4 : .62, narrow);
    // (in the swing it is the two of them that are looked at, and it stands between)
    this.between += ((f.view === 'swing' ? (f.act !== 'ride' ? clamp(f.hank.x, -14, 14) * .23 : 0) + (OPENS && shape > 1.4 ? THUMBS : 0) : 0) - this.between) * follow(3.7, dt);
    // (a little to one side of the two of them: over the one's shoulder, and past the other's arms)
    this.aside += ((f.view === 'cut' ? -2.4 : f.view === 'caught' ? 3.4 : 0) - this.aside) * follow(3.7, dt);
    // (in an upright picture there is a health bar over the fight and nothing but road under it: so it is brought down to the middle)
    eye.set(rider.x * along + this.between - this.aside, l.high + up * .4, rider.z + l.back * wide); target.set(rider.x * along * .9 + this.between, l.at + up * .5 + 2.2 * (1 - smooth((shape - .5) / .4)), rider.z - l.ahead); this.stage.lens.copy(eye);
    return { fov: l.fov, response: 7, anchor: this.anchor, near: .5 };
  }

  get diagnostics(): Record<string, unknown> {
    const f = this.fight, at = (v: number): number => +v.toFixed(2), h = f.hank;
    return {
      kind: 'hank', stop: f.stop, health: f.health, beat: f.beat, act: f.act, t: at(f.actT), view: f.view, defeated: f.beaten, canFinish: f.over, cut: f.cut, gone: f.gone,
      rider: { ...f.rider, angle: at(f.rider.angle * 180 / Math.PI), spin: at(f.rider.spin), x: at(f.rider.x), y: at(f.rider.y), lift: at(f.rider.lift) },
      hank: { x: at(h.x), y: at(h.y), z: at(h.z), lean: at(h.lean), wire: at(h.wire), wound: at(h.wound) },
      red: f.reds.map(r => ({ shape: r.shape, side: r.side, left: at(r.left), faint: r.faint, by: r.by })), green: f.green ? { on: f.green.on, side: f.green.side, x: at(f.green.x), y: at(f.green.y), r: f.green.r, left: at(f.green.left) } : null,
      rally: f.rally ? { side: f.rally.side, way: f.rally.way, t: at(f.rally.t) } : null, wire: f.wire ? at(f.wire.z) : null, laps: f.laps, pole: at(this.stage.pole.z - this.stage.z), lumps: f.lumps.map(l => [l.kind, at(l.z)]),
    };
  }
}
/** How long he is seen to quiver on his pole from where the rider is, before he is gone up to (s). */
const QUIVER = 1.1;
/** How far to the right of the fight the lens stands where there are buttons for his right thumb on the picture (m): what is on that side is not to be behind them. */
const THUMBS = 1.5;
/** How far from the middle of the road the wheat starts to give him back (m). */
const VERGE = 6.2;
const SHAKE: Partial<Record<string, number>> = { tock: .5, 'struck-him': .85, bolt: .7, 'wire-by': .12, boing: .3, over: .45, throw: .9, thunk: .35, clip: .45, whump: .5, boot: .25, land: .1 };

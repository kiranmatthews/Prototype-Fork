import * as THREE from 'three';
import { sfx } from '../audio';
import type { Checkpoint, Level } from '../level';
import { UTU_SLAB } from '../levels/utu-boys';
import type { BossEncounter, EncounterRider, EncounterShot } from './encounter';
import { Actor, BruteActor, type Scene } from './utuActing';
import { UtuBike } from './utuBikes';
import { type ChainEnd, HOT_BURNS, LINK_HALF, RUN_HALF, UtuChain, UtuChainView, chordShape } from './utuChain';
import { UtuEffects } from './utuEffects';
import { BRUTE, LASH, TORCH, UtuKoala } from './utuKoala';
import { TYRE_R, UtuTyre } from './utuProps';
import { UtuRoad } from './utuRoad';
import { dressKoala } from './utuSkins';

const S = UTU_SLAB;
const MAX_HEALTH = 9;
/** Health at the start of each round, and of the finale. */
const ROUND_HEALTH = [9, 6, 3] as const;
/** The chain overhead: how high its run hangs. */
const OVERHEAD = 4.75;
/** A cold wave can be spun within this of its crest. */
const RETURN_REACH = 1.5;
/** The string: out of the way, low enough to crouch under, low enough to crawl under, and where it can be jumped on. */
const HIGH = 3.3, CROUCH = 2.32, CRAWL = 1.63, BOW = 1.75;
/** A string only just touching him singes for this long before it burns. */
const SINGE = .32;

/** A piece of choreography: resumed once a fixed step until it is done. */
type Script<T = void> = Generator<void, T, void>;
interface Note { at: number; end: ChainEnd; kind: 'hump' | 'dip'; windup?: number; speed?: number; height?: number; width?: number; }

const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const ease = (t: number): number => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };

export class UtuEncounter implements BossEncounter {
  readonly maxHealth = MAX_HEALTH;
  health = MAX_HEALTH;
  defeated = false;
  canFinish = false;
  shake = 0;
  readonly frameMatrix = new THREE.Matrix4();
  readonly frameInverse = new THREE.Matrix4();
  readonly frameQuaternion = new THREE.Quaternion();

  private readonly world = new THREE.Group();
  private readonly chain = new UtuChain();
  private readonly chainView: UtuChainView;
  private readonly fx = new UtuEffects();
  private readonly road = new UtuRoad();
  private readonly lash = new Actor('l', new UtuKoala(LASH), new UtuBike('lash'));
  private readonly torch = new Actor('r', new UtuKoala(TORCH), new UtuBike('torch'));
  private readonly brute = new BruteActor(new UtuKoala(BRUTE), new UtuBike('hog'));
  private readonly sides: readonly Actor[] = [this.lash, this.torch];
  private readonly koalas: readonly UtuKoala[] = [this.lash.koala, this.torch.koala, this.brute.koala];
  private readonly bikes: readonly UtuBike[] = [this.lash.bike, this.torch.bike, this.brute.hog];
  private readonly tyre = new UtuTyre();
  private readonly skins: { dispose(): void }[];
  private readonly checkpoints: Checkpoint[];

  private round = 1;
  private finale = false;
  private script: Script | null = null;
  private tasks: Script[] = [];
  private time = 0;
  private dt = 1 / 60;
  private hitStop = 0;
  private cut = true;
  private bankDue = true;
  private speed = 22;
  private speedWant = 22;
  /** What the fight is doing, for a test to read. */
  private beat = '';
  /** The string, while it can be jumped on: `drawn` under his feet, `loosed` when it has thrown him. */
  private readonly bow = { state: 'off' as 'off' | 'armed' | 'drawn' | 'loosed', t: 0, power: 27 };
  /** The spare tyre: thrown up, rolling at him, sent back, dropping on the string, drawing it, gone. */
  private roll: 'off' | 'thrown' | 'roll' | 'back' | 'drop' | 'drawn' | 'away' = 'off';
  private rollT = 0;
  /** The skipping rope: its turn (0 on the floor, π overhead), its rate, and how many times it has passed. */
  private readonly rope = { phi: 0, rate: 0, passes: 0 };
  /** How long a hot string has been only just touching him. */
  private singe = 0;
  private slow = 1;

  // The rider, as last seen.
  private readonly riderPos = new THREE.Vector3();
  private readonly riderVel = new THREE.Vector3();
  private riderY = 0;
  private riderFresh = true;
  private riderDead = false;
  private readonly scene: Scene = { time: 0, speed: 22, rider: this.riderPos, chain: this.chain, rope: 0 };
  private readonly lens = { x: 0, y: 5.5, tall: 22.4, wide: 40, tilt: .11, response: 2.6 };

  constructor(level: Level, root: THREE.Object3D) {
    this.world.name = 'Utu Boys';
    const steel = new THREE.MeshStandardMaterial({ color: '#b9bec6', metalness: .55, roughness: .38 });
    this.chainView = new UtuChainView(this.chain, steel);
    this.world.add(this.road.group, this.chainView.group, this.fx.group, this.tyre.root);
    for (const k of this.koalas) this.world.add(k.root);
    for (const b of this.bikes) this.world.add(b.root);
    this.skins = this.koalas.map(dressKoala);
    root.add(this.world);
    // The plain slab is the ground he stands on; the one that is seen is the road's.
    for (const mesh of level.groundMeshes) mesh.visible = false;
    // The checkpoints are the rounds' starts, not crates: never drawn, and banked by the fight itself.
    this.checkpoints = level.checkpoints.slice(0, 3);
    for (const cp of this.checkpoints) {
      const art = cp.art;
      if (!art) continue;
      const hide = (): void => { art.root.visible = false; };
      hide();
      void art.ready.then(hide, hide);
    }
    this.reset(true);
  }

  // ---- what the game reads ---------------------------------------------------------------------------------------

  get phase(): number { return this.round; }
  get checkpointStop(): number { return this.finale ? 3 : this.round - 1; }

  scaleTime(dt: number): number {
    if (this.hitStop <= 0) return dt * this.slow;
    this.hitStop -= dt;
    return dt * .06;
  }

  present(alpha: number): void {
    this.road.present(alpha);
    this.chainView.present(alpha);
    this.fx.present(alpha);
    this.tyre.present(alpha);
    for (const k of this.koalas) k.present(alpha);
    for (const b of this.bikes) b.present(alpha);
  }

  setViewport(_height: number): void { /* one framing at every size */ }
  consumeCameraCut(): boolean { const cut = this.cut; this.cut = false; return cut; }

  shot(rider: THREE.Vector3, eye: THREE.Vector3, target: THREE.Vector3, aspect: number): EncounterShot {
    const l = this.lens, fov = 24, height = Math.max(l.tall, l.wide / Math.max(.3, aspect));
    const distance = height / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const cx = l.x + rider.x * .1, cy = l.y + Math.max(0, rider.y - 5) * .35;
    target.set(cx, cy, 0);
    eye.set(cx, cy + distance * l.tilt, distance);
    return { fov, response: l.response };
  }

  worldDirectionToLevel(direction: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 { return out.copy(direction); }
  carryDelta(): THREE.Vector3 | null { return null; }

  // ---- lifecycle -------------------------------------------------------------------------------------------------

  reset(hard: boolean): void {
    if (hard) { this.health = MAX_HEALTH; this.round = 1; this.finale = false; this.defeated = false; this.canFinish = false; }
    else if (!this.defeated) this.health = this.finale ? 1 : ROUND_HEALTH[this.round - 1];
    this.start(hard);
  }

  debugRound(round: number): void {
    const r = clamp(Math.round(round), 1, 4);
    this.defeated = false; this.canFinish = false;
    this.finale = r === 4; this.round = Math.min(3, r);
    this.health = r === 4 ? 1 : ROUND_HEALTH[r - 1];
    this.start(false);
  }

  /** Cut to the start of the round the fight is in. */
  private start(opening: boolean): void {
    this.chain.still(); this.fx.clear();
    this.tasks.length = 0;
    this.chain.level = LINK_HALF; this.chain.slack = 1;
    this.chainView.foresee = 0;
    this.bow.state = 'off'; this.roll = 'off'; this.tyre.away();
    Object.assign(this.rope, { phi: 0, rate: 0, passes: 0 });
    this.hitStop = 0; this.slow = 1; this.shake = 0; this.singe = 0;
    this.speed = this.speedWant = 22;
    this.riderFresh = true; this.bankDue = true; this.cut = true;
    for (const a of this.sides) a.settle();
    this.brute.settle();
    this.script = this.fight(opening);
    this.poseAll(0);
    for (const b of this.bikes) b.snap();
    this.poseAll(0);
    for (const k of this.koalas) k.snap();
    this.holdChain();
    this.chain.settle();
  }

  dispose(): void {
    this.chainView.dispose(); this.fx.dispose(); this.road.dispose(); this.tyre.dispose();
    for (const k of this.koalas) k.dispose();
    for (const b of this.bikes) b.dispose();
    for (const s of this.skins) s.dispose();
    this.world.removeFromParent();
  }

  get diagnostics(): Record<string, unknown> {
    const c = this.chain;
    return {
      kind: 'utu-boys', round: this.round, finale: this.finale, health: this.health, beat: this.beat, defeated: this.defeated, canFinish: this.canFinish,
      chain: { level: +c.level.toFixed(2), tilt: +c.tilt.toFixed(2), side: +c.side.toFixed(2), slack: +c.slack.toFixed(2), belly: c.belly, heat: +c.heat.toFixed(2), cold: +c.cold.toFixed(2) },
      ring: { n: c.ring.n, amp: +c.ring.amp.toFixed(2), foresee: +this.chainView.foresee.toFixed(2) },
      bow: this.bow.state, tyre: { state: this.roll, x: +this.tyre.at.x.toFixed(2), y: +this.tyre.at.y.toFixed(2), vx: +this.tyre.v.x.toFixed(1) },
      rope: { phi: +this.rope.phi.toFixed(2), rate: +this.rope.rate.toFixed(2), passes: this.rope.passes }, singe: +this.singe.toFixed(2),
      waves: c.waves.map(w => ({ kind: w.kind, x: +w.x.toFixed(2), dir: w.dir, speed: +w.speed.toFixed(1), height: w.height, width: w.width, returns: w.returns, met: w.met })),
      acts: { l: this.lash.act, r: this.torch.act, b: this.brute.act },
    };
  }

  // ---- the rider -------------------------------------------------------------------------------------------------

  interact(dt: number, rider: EncounterRider): void {
    const p = rider.position;
    if (this.riderFresh) { this.riderPos.copy(p); this.riderFresh = false; }
    this.riderY = this.riderPos.y;
    this.riderVel.copy(p).sub(this.riderPos).divideScalar(Math.max(1e-4, dt));
    this.riderPos.copy(p);
    if (this.bankDue) {
      const stop = this.checkpointStop;
      rider.bank(stop === 0 ? null : this.checkpoints[stop - 1] ?? null);
      this.bankDue = false;
    }
    if (!rider.alive) { this.riderDown(); return; }
    this.riderDead = false;
    if (this.defeated) return;
    this.meetWaves(rider);
    this.meetTyre(rider);
    this.meetString(dt, rider);
    if (rider.alive) this.burn(dt, rider);
    if (!rider.alive) this.riderDown();
  }

  private riderDown(): void {
    if (this.riderDead) return;
    this.riderDead = true;
    if (this.defeated) return;
    for (const a of this.sides) if (a.act !== 'fly' && a.act !== 'gone') a.play('laugh');
    this.brute.play('laugh');
  }

  /** Cold waves against the rider: a spin sends one back the way it came; one that reaches him knocks him down. */
  private meetWaves(rider: EncounterRider): void {
    const p = rider.position;
    for (const wave of this.chain.waves) {
      if (wave.kind !== 'cold' || wave.arrived || wave.speed <= 0) continue;
      const d = wave.x - p.x, coming = d * wave.dir < .7;
      if (!coming) continue;
      if (rider.spinning && Math.abs(d) < RETURN_REACH && p.y < wave.height + .3) {
        this.chain.turn(wave, 17 + 2 * wave.returns);
        this.hitStop = Math.max(this.hitStop, .07); this.shake = Math.max(this.shake, .32);
        this.fx.burst('cold', wave.x, p.y + 1.3, .3, 26, 13, { size: .13, up: 2, vx: wave.dir * 7 });
        this.fx.ring('#8ff4ff', wave.x, p.y + 1.3, .4, 3.4, .3);
        sfx.play('fruitSpun', 1, .8, 0);
        continue;
      }
      if (!wave.met && Math.abs(d) < .5 && p.y < wave.height * .72) {
        wave.met = true;
        if (!rider.guarded && rider.tumble(-wave.dir * 9)) {
          this.shake = Math.max(this.shake, .3);
          this.fx.burst('cold', p.x, p.y + 1, .3, 12, 8);
        }
      }
    }
  }

  /** The spare tyre against the rider: a spin sends it back where it came from; it bowls him over. */
  private meetTyre(rider: EncounterRider): void {
    if (this.roll !== 'roll') return;
    const p = rider.position, t = this.tyre, d = t.at.x - p.x;
    if (rider.spinning && Math.abs(d) < 1.45 && p.y < 1.4) {
      const back = -Math.sign(t.v.x);
      this.roll = 'back'; this.rollT = 0;
      t.v.set(back * 23, 2.2, 0); t.w = -back * 30;
      this.hitStop = Math.max(this.hitStop, .07); this.shake = Math.max(this.shake, .3);
      this.fx.burst('cold', t.at.x, .8, .3, 26, 12, { size: .13, up: 3, vx: back * 6 });
      this.fx.ring('#8ff4ff', t.at.x, .8, .4, 2.8, .28);
      sfx.play('fruitSpun', 1, .8, 0);
    } else if (Math.abs(d) < .95 && p.y < 1.25 && !rider.guarded && rider.tumble(-Math.sign(t.v.x) * 9)) {
      this.shake = Math.max(this.shake, .35);
      this.fx.burst('dirt', p.x, .5, .3, 12, 7);
    }
  }

  /** The string while it is cold: his feet come down on it, it goes down to the floor under him and takes them both by
   * the arms; then it throws him. */
  private meetString(dt: number, rider: EncounterRider): void {
    const b = this.bow, c = this.chain, p = rider.position;
    if (b.state === 'armed') {
      const top = c.level + LINK_HALF;
      if (rider.supported || this.riderY < top - .06 || p.y >= top || Math.abs(p.x) > 11.3) return;
      b.state = 'drawn'; b.t = 0;
      c.bow.x = p.x; c.bow.y = p.y; c.bow.z = 0; c.bow.k = .35;
      for (const a of this.sides) { a.play('yank'); a.shove.vx -= a.s * 7; }
      sfx.play('boulderCameraHit2', .35, 1.8, 0);
    } else if (b.state === 'drawn') {
      b.t += dt;
      c.bow.x = p.x; c.bow.y = Math.max(LINK_HALF, p.y - LINK_HALF * .5); c.bow.k = Math.min(1, c.bow.k + dt / .05);
      if (rider.supported && b.t > .04) {
        b.state = 'loosed';
        rider.launch(b.power);
        this.fx.ring('#8ff4ff', p.x, .3, .3, 4.2, .4, true);
        this.fx.ring('#c8fbff', p.x, 1, .5, 3.2, .3);
        this.fx.burst('cold', p.x, .3, .2, 30, 13, { size: .14, up: 8 });
      } else if (b.t > .7 || this.riderVel.y > 4) b.state = 'armed'; // (he jumped off it)
    }
  }

  /** Hot steel against the rider's body, as he holds it. */
  private burn(dt: number, rider: EncounterRider): void {
    if (rider.guarded) { this.singe = 0; return; }
    const p = rider.position, low = rider.supported ? .06 : .24, top = p.y + rider.height - .04;
    const hit = this.chain.touch(p.x - .4, p.x + .4, p.y + low, top);
    if (!hit || hit.hot < HOT_BURNS) { this.singe = Math.max(0, this.singe - dt * 1.5); return; }
    // A string resting on the top of his head smokes before it burns: down, now.
    if (this.chain.slack < .5 && this.chain.belly <= 0 && top - (hit.y - LINK_HALF) < .85 && this.singe < SINGE) {
      this.singe += dt;
      this.fx.burst('hot', p.x, hit.y, .3, 2, 6, { size: .08, up: 4, life: .4 });
      if (Math.random() < .4) this.fx.puff('smoke', p.x, hit.y, .4, 1, { size: .3, speed: .6, life: .5 });
      return;
    }
    this.fx.burst('hot', p.x, hit.y, .3, 22, 9);
    this.shake = Math.max(this.shake, .45);
    rider.kill('contact', _v.set(hit.x, hit.y, 0));
  }

  // ---- the fixed step --------------------------------------------------------------------------------------------

  update(dt: number): void {
    this.dt = dt; this.time += dt;
    this.shake = Math.max(0, this.shake - dt * 1.6);
    if (this.script?.next().done) this.script = null;
    this.tasks = this.tasks.filter(task => !task.next().done);
    this.speed += (this.speedWant - this.speed) * (1 - Math.exp(-dt * 1.4));
    this.road.update(dt, this.speed);
    this.fx.wind = this.speed;
    for (const a of this.sides) a.step(dt);
    this.brute.step(dt);
    this.stepTyre(dt);
    this.poseAll(dt);
    this.holdChain();
    this.chain.step(dt);
    for (let i = this.chain.waves.length - 1; i >= 0; i--) {
      const w = this.chain.waves[i];
      if (w.kind !== 'cold' && w.dir * w.x > RUN_HALF + w.width) this.chain.waves.splice(i, 1);
    }
    this.dressing(dt);
    this.fx.update(dt);
    for (const cp of this.checkpoints) { if (cp.art) cp.art.root.visible = false; if (!cp.box.isEmpty()) cp.box.makeEmpty(); }
  }

  /** The chain's ends are where the fists are. */
  private holdChain(): void {
    for (const a of this.sides) {
      const fist = this.chain.fist[a.end];
      if (a.act === 'fly' || a.act === 'gone') fist.lerp(_v.set(a.s * 13.6, a.s < 0 ? .3 : S.road + .3, .5), .12); // (its end lies where it fell)
      else fist.copy(a.koala.fist[a.near]);
    }
  }

  // ---- choreography ----------------------------------------------------------------------------------------------

  private actor(end: ChainEnd): Actor { return end === 'l' ? this.lash : this.torch; }

  private *wait(seconds: number): Script { for (let t = 0; t < seconds; t += this.dt) yield; }
  /** Something eased from 0 to 1 over a while. */
  private *over(seconds: number, f: (k: number) => void): Script { for (let t = 0; t < seconds; t += this.dt) { f(ease(t / seconds)); yield; } f(1); }

  /** Both at once, until both are done. */
  private *both<A, B>(a: Script<A>, b: Script<B>): Script<[A, B]> {
    let ra: A | undefined, rb: B | undefined, da = false, db = false;
    for (;;) {
      if (!da) { const r = a.next(); if (r.done) { da = true; ra = r.value; } }
      if (!db) { const r = b.next(); if (r.done) { db = true; rb = r.value; } }
      if (da && db) return [ra as A, rb as B];
      yield;
    }
  }

  private *fight(opening: boolean): Script {
    this.beat = 'ready';
    yield* this.wait(opening ? 1.4 : 1);
    if (this.round === 1) { yield* this.roundOne(); yield* this.crossing(2); }
    if (this.round === 2) { yield* this.roundTwo(); yield* this.crossing(3); }
    this.beat = 'won';
    for (;;) yield;
  }

  /** Between rounds: the next one is reached, and banked. */
  private *crossing(to: number): Script {
    this.beat = `crossing ${to}`;
    this.round = to; this.bankDue = true;
    this.brute.play('roar');
    yield* this.wait(2.1);
  }

  /** Swing the chain's run round the far side of the slab, from the floor to overhead or back. */
  private *swing(over: boolean, seconds = .6): Script {
    const mid = (LINK_HALF + OVERHEAD) / 2, radius = (OVERHEAD - LINK_HALF) / 2;
    for (const a of this.sides) a.play(over ? 'over' : 'ride');
    for (let t = 0; t < seconds; t += this.dt) {
      const k = ease(t / seconds), phi = Math.PI * (over ? k : 1 - k);
      this.chain.level = mid - radius * Math.cos(phi); this.chain.side = -2.1 * Math.sin(phi);
      yield;
    }
    this.chain.level = over ? OVERHEAD : LINK_HALF; this.chain.side = 0;
  }

  /** One hot wave, from the windup to the whip. */
  private *send(note: Note): Script {
    const a = this.actor(note.end), dip = note.kind === 'dip', windup = note.windup ?? .56;
    a.play(dip ? 'dipcock' : 'cock', windup);
    yield* this.wait(windup);
    a.play(dip ? 'dipsnap' : 'snap');
    const height = note.height ?? (dip ? OVERHEAD - 2.32 : 1.2);
    this.chain.whip(note.kind, note.end, note.speed ?? 9.5, height, note.width ?? (dip ? 4.2 : 2.9));
    sfx.play('fruitSpun', .5, .5, .05);
    this.fx.burst('hot', a.s * 13.4, dip ? 4.4 : .8, .3, 14, 7);
  }

  /** A phrase of hot waves on the beat. Done once the last of them has gone by. */
  private *phrase(notes: Note[]): Script {
    let t = 0;
    const left = [...notes].sort((a, b) => a.at - b.at);
    while (left.length) {
      while (left.length && left[0].at <= t) this.tasks.push(this.send(left.shift()!));
      t += this.dt;
      yield;
    }
    yield* this.wait(.7);
    while (this.chain.waves.some(w => w.kind !== 'cold' && (w.x - this.riderPos.x) * w.dir < 2)) yield;
  }

  /** A cold wave from one end, sent back and forth until the last return lands (true), or it dies unanswered. */
  private *rally(end: ChainEnd, need: number, speed: number, land = true): Script<boolean> {
    const from = this.actor(end);
    from.play('heave', .85);
    yield* this.wait(.85);
    from.play('hurl');
    const wave = this.chain.whip('cold', end, speed, 3.05, 3.6);
    sfx.play('boulderCameraHit2', .4, 1.4, .05);
    let sent = 0, passes = 0;
    for (;;) {
      while (!wave.arrived) yield;
      const at: ChainEnd = wave.dir > 0 ? 'r' : 'l', who = this.actor(at);
      const returned = wave.returns > sent;
      if (returned) {
        sent = wave.returns;
        if (sent >= need) { this.chain.remove(wave); if (land) this.landHit(who); return true; }
      } else if (++passes >= 2) { this.chain.remove(wave); who.play('laugh'); return false; }
      // He takes it on his fist and whips it back.
      const pace = returned ? speed * (1 + .24 * sent) : speed;
      wave.speed = 0;
      who.play('caught', .2);
      yield* this.wait(.2);
      who.play('hurl');
      wave.dir = -wave.dir; wave.speed = pace; wave.met = false; wave.arrived = false; wave.age = 0;
      if (returned) wave.height = Math.min(3.8, wave.height + .22);
      this.fx.burst('cold', who.s * 13, 2.4, .3, 12, 8);
    }
  }

  private landHit(...who: Actor[]): void {
    this.health = Math.max(0, this.health - 1);
    this.hitStop = .12; this.shake = Math.max(this.shake, .85);
    for (const a of who) {
      a.play('hurt');
      a.koala.jolt(1);
      a.shove.vx += a.s * 9; a.shove.vr += 3; a.shove.vt += 1.4;
      const f = a.koala.headAt;
      this.fx.burst('cold', f.x, f.y, 1, 34, 14, { size: .16, up: 4 });
      this.fx.ring('#c8fbff', f.x, f.y, 1.4, 4.6, .35);
    }
    sfx.play('boulderCameraHit2', .9, .9, .05);
  }

  private *roundOne(): Script {
    let misses = 0;
    while (this.health > ROUND_HEALTH[1]) {
      const stage = MAX_HEALTH - this.health;
      let won: boolean;
      this.beat = `rope ${stage + 1}`;
      if (stage === 0) {
        yield* this.phrase(misses % 2 ? [{ at: 0, end: 'l', kind: 'hump' }, { at: 1.3, end: 'r', kind: 'hump' }]
          : [{ at: 0, end: 'r', kind: 'hump' }, { at: 1.9, end: 'l', kind: 'hump' }, { at: 3.6, end: 'r', kind: 'hump' }, { at: 4.56, end: 'r', kind: 'hump', windup: .4 }]);
        won = yield* this.rally(misses % 2 ? 'l' : 'r', 1, 8.5);
      } else if (stage === 1) {
        yield* this.swing(true);
        yield* this.wait(.2);
        yield* this.phrase(misses % 2 ? [{ at: 0, end: 'r', kind: 'dip' }, { at: 1.2, end: 'l', kind: 'dip' }]
          : [{ at: 0, end: 'l', kind: 'dip' }, { at: 1.7, end: 'r', kind: 'dip' }, { at: 3.1, end: 'l', kind: 'dip' }, { at: 4.0, end: 'l', kind: 'dip', windup: .4 }]);
        yield* this.swing(false);
        won = yield* this.rally(misses % 2 ? 'r' : 'l', 2, 9.5);
      } else {
        yield* this.phrase([{ at: 0, end: 'r', kind: 'hump' }, { at: .75, end: 'l', kind: 'hump' }]);
        yield* this.swing(true, .5);
        yield* this.phrase([{ at: 0, end: 'l', kind: 'dip' }, { at: .8, end: 'r', kind: 'dip' }]);
        yield* this.swing(false, .5);
        yield* this.phrase([{ at: 0, end: 'l', kind: 'hump' }, { at: 0, end: 'r', kind: 'hump' }]);
        const [a, b] = yield* this.both(this.rally('l', 2, 9, false), this.rally('r', 2, 9, false));
        won = a && b;
        if (won) this.landHit(this.lash, this.torch);
      }
      misses = won ? 0 : misses + 1;
      yield* this.wait(won ? 1.5 : .8);
    }
  }

  // ---- round two: the string -----------------------------------------------------------------------------------

  /** The string's run to a height (and a slope) over a while. */
  private *string(level: number, seconds: number, tilt = 0): Script {
    const c = this.chain, l0 = c.level, t0 = c.tilt;
    yield* this.over(seconds, k => { c.level = lerp(l0, level, k); c.tilt = lerp(t0, tilt, k); });
  }

  /** The chain off the floor and drawn tight between them. */
  private *draw(level: number): Script {
    const c = this.chain, l0 = c.level;
    for (const a of this.sides) a.play('taut');
    c.belly = 0;
    yield* this.over(.42, k => { c.slack = 1 - Math.min(1, k * 1.5); c.side = -.8 * Math.sin(Math.PI * Math.min(1, k)); c.level = lerp(l0, level, k); });
    c.shiver = 1; this.shake = Math.max(this.shake, .25);
    this.fx.burst('steel', -11, level, 0, 10, 6); this.fx.burst('steel', 11, level, 0, 10, 6);
    sfx.play('boulderCameraHit2', .5, 1.7, .05);
  }

  /** Torch's pipes on his end of it: the glow runs down the string to the other. */
  private *heatUp(seconds: number): Script {
    const c = this.chain;
    c.heat = 1; c.creep = 0;
    for (let t = 0; t < seconds; t += this.dt) { c.creep = t / seconds; if (t < seconds * .6 && this.fx.random() < .5) this.fx.puff('flame', 15.5, c.level, .4, 1, { size: .5, speed: 2, life: .35, vx: -4 }); yield; }
    c.creep = 1;
  }

  /** The string gone cold in their hands: it can be jumped on for a while. True once it has thrown him. */
  private *bowWindow(seconds: number, power: number): Script<boolean> {
    const c = this.chain, b = this.bow, l0 = c.level, t0 = c.tilt, z0 = c.side, s0 = c.slack, h0 = c.heat;
    for (const a of this.sides) a.play('dizzy');
    c.belly = 0;
    b.state = 'armed'; b.t = 0; b.power = power;
    // (the string is loosed by the rider's step, between two of these)
    const now = (): string => b.state;
    let t = 0, state = now();
    for (; state !== 'loosed'; state = now()) {
      const k = ease(t / .4);
      if (state === 'armed') { t += this.dt; if (t > seconds) break; }
      c.level = lerp(l0, BOW, k) + Math.sin(t * 7) * .07 * k; c.tilt = lerp(t0, 0, k); c.side = lerp(z0, -.42, k); c.slack = lerp(s0, 0, k);
      c.heat = lerp(h0, 0, Math.min(1, t / .2)); c.cold = Math.min(1, t / .25) * (.85 + .15 * Math.sin(t * 9));
      if (state === 'armed') c.bow.k = Math.max(0, c.bow.k - this.dt * 6);
      yield;
    }
    if (state !== 'loosed') { b.state = 'off'; yield* this.over(.3, k => { c.cold = 1 - k; }); return false; }
    return true;
  }

  /** It has thrown him: both of them into the ends of the slab. */
  private *twang(): Script {
    const c = this.chain;
    this.bow.state = 'off';
    this.landHit(...this.sides);
    this.shake = 1; this.hitStop = .15;
    for (const a of this.sides) {
      a.shove.vx = -a.s * 16; a.shove.vt += 5;
      this.fx.burst('steel', a.s * 12.4, 0, .5, 26, 13, { up: 5 }); this.fx.puff('dust', a.s * 12.6, -.6, .5, 5, { size: 1.3, speed: 5 });
    }
    c.shiver = 1.4;
    for (let t = 0; t < .5; t += this.dt) { c.bow.k = Math.max(0, 1 - t / .1); c.level = lerp(BOW, 2.5, ease(t / .15)); c.cold = 1 - t / .5; yield; }
    c.bow.k = 0; c.cold = 0;
    yield* this.over(.45, k => { c.slack = k; c.level = lerp(2.5, LINK_HALF, k * k); c.side = lerp(-.42, 0, k); });
    this.fx.puff('dust', 0, .1, 0, 5, { size: .6, spread: 16 });
  }

  private *roundTwo(): Script {
    let misses = 0;
    while (this.health > ROUND_HEALTH[2]) {
      const stage = ROUND_HEALTH[1] - this.health;
      this.beat = `string ${stage + 1}`;
      const open = stage === 0 ? yield* this.limbo(misses) : stage === 1 ? yield* this.chords(misses) : yield* this.skipping(misses);
      const won = open && (yield* this.bowWindow(stage === 0 ? 5.5 : 4.2, stage === 2 ? 38 : 27));
      if (won) { misses = 0; if (stage < 2) { yield* this.twang(); yield* this.wait(1.1); } else yield* this.pileUp(); }
      else misses++;
    }
  }

  /** Under the string: down to a crouch, over to whichever end is high, then down to a crawl with a tyre coming. */
  private *limbo(misses: number): Script<boolean> {
    const c = this.chain;
    if (c.slack > .5) { yield* this.draw(HIGH); yield* this.wait(.3); }
    else for (const a of this.sides) a.play('taut');
    yield* this.string(HIGH, .25);
    c.side = 0;
    if (c.heat < 1) yield* this.heatUp(misses ? .5 : .85);
    if (!misses) {
      yield* this.string(CROUCH, .7); yield* this.wait(.75);
      yield* this.string(HIGH, .35); yield* this.wait(.45);
      const s = this.riderPos.x > 0 ? -1 : 1; // (the end away from him goes up)
      yield* this.string(2.15, .8, 1.6 * s); yield* this.wait(.7);
      yield* this.seesaw(1.05); yield* this.wait(.55);
      yield* this.seesaw(.95); yield* this.wait(.45);
      yield* this.string(HIGH, .4); yield* this.wait(.3);
    }
    const s = this.riderPos.x > 0 ? -1 : 1;
    this.tasks.push(this.serve(s));
    yield* this.wait(.35);
    yield* this.string(CROUCH, .6);
    while (this.roll === 'thrown' || this.brute.act === 'lift') yield;
    yield* this.string(CRAWL, .45);
    while (this.roll === 'roll') yield;
    if (this.roll !== 'back') { this.brute.play('laugh'); yield* this.string(HIGH, .25); yield* this.wait(.6); return false; }
    // (sent back: the string goes cold when it lands)
    while (this.roll === 'back') yield;
    c.shiver = 1;
    yield* this.over(.3, k => { c.heat = 1 - k; c.level = lerp(CRAWL, BOW, k); });
    return true;
  }

  /** The sloping string tipped the other way. It leans further into the slope first. */
  private *seesaw(seconds: number): Script {
    const t0 = this.chain.tilt;
    yield* this.over(.3, k => { this.chain.tilt = t0 * (1 + .16 * k); });
    yield* this.string(this.chain.level, seconds, -t0);
  }

  /** The big one picks up a spare and throws it onto the slab's end. */
  private *serve(s: number): Script {
    this.brute.claw.set(s * 11.2, 0, 0); this.brute.lane.x = s * 4;
    this.brute.play('lift', .6);
    this.roll = 'off'; this.rollT = 0;
    for (let t = 0; t < .6; t += this.dt) { this.carryTyre(t > this.dt); yield; }
    this.brute.play('lob');
    const T = .72, t = this.tyre;
    t.v.set((s * 11.2 - t.at.x) / T, (TYRE_R - t.at.y) / T + .5 * 30 * T, (0 - t.at.z) / T); t.w = -s * 6;
    this.roll = 'thrown'; this.rollT = 0;
  }
  private carryTyre(shown: boolean): void {
    const k = this.brute.koala, y = (k.fist.l.y + k.fist.r.y) / 2 + .7, x = (k.fist.l.x + k.fist.r.x) / 2, z = (k.fist.l.z + k.fist.r.z) / 2;
    if (!shown) this.tyre.put(x, y, z); else this.tyre.at.set(x, y, z);
  }

  private stepTyre(dt: number): void {
    const t = this.tyre, c = this.chain;
    this.rollT += dt;
    switch (this.roll) {
      case 'off': t.update(0); break;
      case 'thrown':
        t.update(dt, 30);
        if (t.at.y <= TYRE_R && t.v.y < 0) {
          const s = Math.sign(t.at.x);
          this.roll = 'roll'; t.at.y = TYRE_R; t.at.z = 0; t.v.set(-s * 5.4, 0, 0); t.w = s * 5.4 / TYRE_R;
          this.shake = Math.max(this.shake, .3); this.fx.puff('dust', t.at.x, .2, 0, 6, { size: .8, speed: 4 });
          sfx.play('boulderCameraHit2', .5, 1.3, .05);
        }
        break;
      case 'roll':
        t.update(dt); t.at.y = TYRE_R + Math.abs(Math.sin(this.rollT * 9)) * .05;
        if (Math.abs(t.at.x) > S.half + .3 && t.at.x * t.v.x > 0) { this.roll = 'away'; t.v.y = 1; }
        break;
      case 'back': {
        t.update(dt, 2);
        const s = Math.sign(t.v.x), who = s < 0 ? this.lash : this.torch;
        if (Math.abs(t.at.x) > 13.5) {
          who.play('wobble', 1.6); who.shove.vr += 7; who.shove.vx += s * 6; who.koala.jolt(.8);
          this.hitStop = Math.max(this.hitStop, .06); this.shake = Math.max(this.shake, .5);
          this.fx.burst('cold', t.at.x, t.at.y, .4, 24, 11); this.fx.burst('steel', t.at.x, t.at.y, .4, 12, 9);
          sfx.play('boulderCameraHit2', .8, 1, .05);
          // Off his wheel, up, and down onto the string.
          const T = .95, to = s * 4.2;
          this.roll = 'drop'; this.rollT = 0; t.v.set((to - t.at.x) / T, (BOW + TYRE_R - t.at.y) / T + .5 * 34 * T, 0); t.w = s * 9;
        }
        break;
      }
      case 'drop':
        t.update(dt, 34);
        if (t.v.y < 0 && t.at.y <= c.level + TYRE_R) {
          this.roll = 'drawn'; this.rollT = 0; t.v.set(0, 0, 0);
          if (this.bow.state === 'armed') for (const a of this.sides) { a.shove.vx -= a.s * 6; a.koala.jolt(.4); }
          c.bow.x = t.at.x; c.bow.z = 0;
        }
        break;
      case 'drawn': {
        const q = this.rollT / .17, y = lerp(BOW, .62, Math.sin(Math.min(1, q) * Math.PI * .5));
        t.update(dt); t.at.y = y + TYRE_R; c.bow.x = t.at.x; c.bow.y = y; c.bow.k = Math.min(1, q * 2.5);
        if (q >= 1) { this.roll = 'away'; t.v.set(Math.sign(t.at.x) * -2, 34, 0); t.w = 20; c.shiver = .8; this.fx.ring('#8ff4ff', t.at.x, .7, .3, 2.6, .3, true); sfx.play('fruitSpun', .8, .7, 0); }
        break;
      }
      case 'away': t.update(dt, 26); if (this.bow.state !== 'drawn') c.bow.k = Math.max(0, c.bow.k - dt * 9); if (t.at.y < S.road - 2 || t.at.y > 34) { this.roll = 'off'; t.away(); } break;
    }
  }

  /** The big one plays it: each pluck sets the whole string ringing, hot in its loops and still at the points between. */
  private *chords(misses: number): Script<boolean> {
    const c = this.chain, b = this.brute;
    yield* this.draw(HIGH - .2);
    c.side = 0;
    b.lane.set(0, 0, -7.9); b.pull = 1.5;
    yield* this.wait(.5);
    const leads = misses ? [.8, .66, .6] : [1.05, .9, .8, .7, .62, .56];
    for (const lead of leads) yield* this.chord(lead);
    // The last one: his claw stays in it.
    const xa = c.bow.x;
    b.claw.set(xa, c.level, 0); b.play('hook', .5);
    yield* this.over(.45, k => { c.bow.k = k; c.bow.y = c.level + 1.1 * k; b.claw.y = c.bow.y; });
    b.play('stuck'); c.shiver = .8;
    yield* this.wait(.55);
    b.play('ouch'); b.lane.set(-1.5, 0, -13); c.bow.k = 0; c.shiver = 1.2;
    this.fx.burst('cold', xa, c.level + 1, 0, 20, 9);
    return true;
  }

  private *chord(lead: number): Script {
    const c = this.chain, b = this.brute, x = this.riderPos.x;
    // The chord that moves him: the one whose loop is widest where he stands.
    let n = 2, most = -1;
    for (const k of [2, 3, 4]) { const v = Math.abs(chordShape(k, x)) + (k === c.ring.n ? -.35 : 0) + this.fx.random() * .12; if (v > most) { most = v; n = k; } }
    let xa = 0, near = 99;
    for (let k = 0; k < n; k++) { const at = -RUN_HALF + 2 * RUN_HALF * (k + .5) / n; if (Math.abs(at - x) < near) { near = Math.abs(at - x); xa = at; } }
    c.ring.n = n; c.ring.amp = 0; c.ring.heat = 0;
    b.lane.x = xa * .72; b.claw.set(xa, c.level, 0); b.play('hook');
    c.bow.x = xa; c.bow.z = -.1;
    const l0 = c.level;
    yield* this.over(lead, k => { c.level = lerp(l0, 2.62, k); c.bow.k = Math.min(1, k * 1.6); c.bow.y = c.level + 1.15 * k; b.claw.y = c.bow.y; this.chainView.foresee = Math.min(1, k * 2.2); c.ring.heat = .42 * k; });
    b.play('pluck');
    c.bow.k = 0; c.ring.t = .25 / c.ring.hz; c.ring.heat = 1; this.shake = Math.max(this.shake, .3);
    this.fx.burst('hot', xa, c.level + 1, .2, 24, 10);
    sfx.play('boulderCameraHit2', .6, .8 + n * .22, .02);
    const amp = 2.55;
    for (let t = 0; t < 1.05; t += this.dt) { c.ring.amp = amp * Math.min(1, t / .06); this.chainView.foresee = Math.max(0, this.chainView.foresee - this.dt * 5); yield; }
    yield* this.over(.24, k => { c.ring.amp = amp * (1 - k); c.ring.heat = 1 - k; });
    c.ring.amp = 0; c.ring.heat = 0;
    yield* this.string(HIGH - .3, .22);
  }

  /** The two of them turn it: over his head, and under his feet, quicker each time. */
  private *skipping(misses: number): Script<boolean> {
    const c = this.chain, r = this.rope, axis = 3, radius = axis - LINK_HALF;
    for (const a of this.sides) a.play('turn');
    r.phi = 0; r.passes = 0; r.rate = 0;
    const l0 = c.level, s0 = c.slack;
    yield* this.over(.4, k => { c.level = lerp(l0, LINK_HALF, k); c.slack = lerp(s0, 1, k); c.belly = k; });
    // The first turn is plain steel, to be looked at.
    const beats = misses ? [1.35, 1.1, .95, .86, .8] : [1.55, 1.28, 1.16, 1.05, .96, .88, .82, .78, .76];
    for (let i = 0; i < beats.length; i++) {
      const rate = Math.PI * 2 / beats[i], from = i ? r.rate : 0;
      for (let turned = 0; turned < Math.PI * 2;) {
        r.rate = lerp(from, rate, Math.min(1, turned / 1.2 + .25));
        const step = Math.min(r.rate * this.dt, Math.PI * 2 - turned + 1e-6);
        turned += step; r.phi = (r.phi + step) % (Math.PI * 2);
        c.level = axis - radius * Math.cos(r.phi); c.side = -2.5 * Math.sin(r.phi);
        if (i === 0) c.heat = ease((turned - 2.6) / 1.6);
        yield;
      }
      r.phi = 0; r.passes++;
      this.shake = Math.max(this.shake, .16);
      this.fx.burst('hot', this.riderPos.x, .1, 0, 14, 7, { spread: 12, up: 3, life: .4 });
      this.fx.puff('dust', this.riderPos.x, .1, -.4, 4, { size: .5, spread: 14, life: .5 });
      sfx.play('boulderCameraHit2', .4, 1.5, .03);
    }
    // Round once more by itself, and they have had enough.
    for (let turned = 0; turned < Math.PI;) { const step = r.rate * .8 * this.dt; turned += step; r.phi = Math.min(Math.PI, turned); c.level = axis - radius * Math.cos(r.phi); c.side = -2.5 * Math.sin(r.phi); c.heat = 1 - turned / Math.PI; yield; }
    r.rate = 0;
    return true;
  }

  /** The last twang: it pulls the two of them clean off the road, and into each other. */
  private *pileUp(): Script {
    const c = this.chain;
    this.bow.state = 'off';
    this.health = ROUND_HEALTH[2];
    this.hitStop = .16; this.shake = 1;
    for (const a of this.sides) {
      const o = a.loose;
      a.play('fly'); o.apart = false; o.tBike = 0; o.tMan = 0;
      o.bike.copy(a.bike.at); o.vBike.set(-a.s * 27, 9, 0); o.wBike = -a.s * 1.6;
      this.fx.burst('steel', a.s * 12.4, 0, .5, 30, 13, { up: 6 }); this.fx.puff('dust', a.s * 13, -.8, .5, 6, { size: 1.4, speed: 5 });
    }
    c.shiver = 1.5; c.cold = 1;
    for (let t = 0; t < 1; t += this.dt) {
      c.bow.k = Math.max(0, 1 - t / .1); c.level = lerp(BOW, .4, ease(t / .5)); c.slack = ease(t / .5); c.cold = 1 - t;
      for (const a of this.sides) a.loose.vBike.y -= 20 * this.dt;
      if (this.torch.loose.bike.x - this.lash.loose.bike.x < 6.2) break;
      yield;
    }
    // Together.
    this.hitStop = .2; this.slow = .42; this.shake = 1;
    const x = (this.torch.loose.bike.x + this.lash.loose.bike.x) / 2, y = this.torch.loose.bike.y + 2.4;
    this.fx.ring('#fff3c8', x, y, 1, 9, .5); this.fx.ring('#8ff4ff', x, y, 1.2, 6, .4);
    this.fx.burst('hot', x, y, .5, 60, 20, { size: .2, up: 6, life: 1.1 }); this.fx.burst('steel', x, y, .5, 40, 17, { up: 6, life: 1 });
    this.fx.puff('flame', x, y, .4, 16, { size: 1.6, speed: 8, life: .7, spread: 2 }); this.fx.puff('smoke', x, y + .5, 0, 12, { size: 1.8, speed: 5, life: 1.6, spread: 2 });
    sfx.play('boulderCameraHit2', 1, .7, 0);
    for (const a of this.sides) {
      const o = a.loose;
      o.apart = true; a.koala.jolt(1.5);
      o.vBike.set(a.s * 5 - 6, 13, -9); o.wBike = a.s * 7; o.vMan.set(a.s * 6 - 5, 17, -7 - a.s); o.wMan = 6.5;
    }
    for (let t = 0; t < 2.1; t += this.dt) {
      if (t > .22) this.slow = Math.min(1, this.slow + this.dt * 2.2);
      c.cold = Math.max(0, c.cold - this.dt * 2); c.level = Math.max(LINK_HALF, c.level - this.dt * 2); c.slack = 1; c.side = lerp(c.side, 0, .1);
      for (const a of this.sides) {
        const o = a.loose;
        o.vBike.y -= 30 * this.dt; o.vMan.y -= 30 * this.dt;
        for (const [at, v] of [[o.bike, o.vBike], [o.man, o.vMan]] as const) if (at.y < S.road + 1 && v.y < 0) { v.y *= -.4; v.x = -this.speed * .9; this.fx.puff('dust', at.x, S.road + .4, at.z, 4, { size: 1.5, speed: 4, vx: -10 }); }
      }
      yield;
    }
    this.slow = 1;
    for (const a of this.sides) { a.play('gone'); a.show(false); }
  }

  // ---- bodies ----------------------------------------------------------------------------------------------------

  private poseAll(dt: number): void {
    const scene = this.scene;
    scene.time = this.time; scene.speed = this.speed; scene.rope = this.rope.phi;
    for (const a of this.sides) a.pose(scene, dt);
    this.brute.pose(scene, dt);
  }

  /** Dust from the wheels, sparks from the slab's dragging edge. */
  private dressing(dt: number): void {
    const v = this.speed / 22;
    if (v < .1) return;
    const n = this.time * 60 | 0;
    if (n % 2 === 0) this.fx.burst('steel', -S.half + this.fx.random() * S.half * 2, S.road + .1, S.deep, 1, 4, { size: .07, up: 3, life: .35, vx: -14 * v });
    if (n % 5 === 0) this.fx.puff('dust', -S.half - .5, S.road + .3, 1, 1, { size: .9, speed: 1.5, life: 1.1, vx: -11 * v, vy: 1 });
    if (n % 6 === 0) for (const { bike: b, act } of this.sides) if (act !== 'gone' && act !== 'fly') this.fx.puff('dust', b.at.x + b.plan.rear - 1, S.road + .3, .4, 1, { size: .8, speed: 1.4, life: .9, vx: -10 * v, vy: 1 });
    if (n % 5 === 2) this.fx.puff('dust', this.brute.hog.at.x - 6, S.road + .5, this.brute.hog.at.z + 3, 1, { size: 1.7, speed: 2, life: 1.3, vx: -10 * v, vy: 1.4 });
    void dt;
  }
}

const _v = new THREE.Vector3();

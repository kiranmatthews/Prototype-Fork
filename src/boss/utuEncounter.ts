import * as THREE from 'three';
import { sfx } from '../audio';
import type { Checkpoint, Level } from '../level';
import { UTU_SLAB } from '../levels/utu-boys';
import type { BossEncounter, EncounterRider, EncounterMood, EncounterShot } from './encounter';
import { Actor, BruteActor, SHOW, type Scene } from './utuActing';
import { UtuBike } from './utuBikes';
import { type ChainEnd, type ChainWave, HOT_BURNS, LINK_HALF, RUN_HALF, UtuChain, UtuChainView, chainWrap, chordNodes, chordShape } from './utuChain';
import { UtuDaze } from './utuDaze';
import { UtuEffects } from './utuEffects';
import { BRUTE, type Hand, LASH, TORCH, UtuKoala } from './utuKoala';
import { unpick } from './utuInk';
import { UtuLamps } from './utuLamps';
import { utuDust } from './utuPaint';
import { BALL_R, TYRE_R, UtuBall, UtuBottle, UtuCut, UtuLump, UtuOrbit, type UtuProp, UtuSign, UtuTyre } from './utuProps';
import type { Chapter } from './utuLight';
import { BossPlate, type GangHurt, type Hurt } from './plate';
import { UtuRoad } from './utuRoad';
import { KoalaSkin } from './utuSkins';
import { UtuTow } from './utuTow';
import { gangVoice as voice, type Throat } from './utuVoice';

const S = UTU_SLAB;
const MAX_HEALTH = 10;
/** Health at the start of each round, and of the finale. */
const ROUND_HEALTH = [10, 7, 4] as const;
/** What they have left once both bottles under the Hog have gone. */
const EMPTIED = 2;
/** The chain overhead: how high its run hangs. */
const OVERHEAD = 4.75;
/** A hot wave along the floor: how high, and how long. Short: a slow one is still soon gone by under him. */
const HUMP = .9, HUMP_WIDE = 1.45;
/** The same from the big one: bigger, as he is. */
const BIG_HUMP = 1, BIG_WIDE = 1.7;
/** Two whipped one behind the other, this long apart (s): they have to be cleared without coming down between them, which
 * a second jump in the air does with room to spare, and one good one just. */
const PAIR = .19;
/** How fast a hot wave runs along the chain, unless it says otherwise (m/s). */
const WAVE = 8.5;
/** One thrown with both hands, as a cold one is: as high as he is, and it wants a second jump in the air. */
const TALL = 2.3, TALL_WIDE = 2.3;
/** One whipped along it while it is overhead: how low it hangs at its lowest, just low enough to catch the head of a man who
 * stands, and how long it is. */
const SAG = 2.5, SAG_WIDE = 3;
/** How long the two of them wind up for a wave, unless it says otherwise, and for anything they throw with both hands (s): it is
 * the first there is to see of it. How much of a windup it takes to get an arm up: up there it waits for the rest of it. */
const COCK = .8, HEAVE = 1.06, RAISED = .7;
/** Fire along the slab: how high it burns him, and how far before and behind its front; how far from the blow it gets
 * before it is burnt out, and how long it gathers there first. (Whoever slid out from under the blow is still picking
 * himself up, and cannot jump until he has.) */
const FIRE = .7, FRONT = .3, BURNT = 7.4, GATHERS = .46;
/** A knot of the chain, wound up in their fists and rolled along it at him: how big it is, and how big the big one's is. It
 * can be spun from this far off its edge, which is as far as a spin gets, until he is this deep in it: then it has him down.
 * And how long whoever it is sent back to has his hands full of it (s). */
const KNOT = 1.75, KNOT_BIG = 2.15, SPUN = 1.3, DEEP = .3, CAUGHT = .4;
/** The string: out of the way, low enough to crouch under, low enough to crawl under, and where it can be jumped on. */
const HIGH = 3.3, CROUCH = 2.32, CRAWL = 1.63, BOW = 1.75;
/** The string on a slope: its middle, just clear of a slide, and how far its ends are from that: one of them on the
 * floor. */
const PIVOT = 1.98, LEAN = 2;
/** A string only just touching him singes for this long before it burns. */
const SINGE = .4;
/** The Hog's belly over the slab, half its hull's length, and where it waits off either end. */
const BELLY = 1.62, HULL = 5.3, OFF = 30;
/** How long it stands on top of him while the big one looks for him, and how far off the bottle hangs then. */
const PARKED = 3.9, SLUNG = 3.3;
/** The chain as he hauls on it: a string from his fists down to the slab's far end. How high it is in the middle, and how
 * much lower at that end. */
const TOW = 2.5, FALL = 1.5;
/** The flail's two lines along the slab: ploughing it (jump), and at a standing man's head (crouch). */
const LOW = BALL_R - .08, OVER = 2.95;
/** How much of it hits: its iron, not its spikes; how much of him there is for it to hit, to either side of his middle (m);
 * and how high he has his feet tucked up under him in the air. */
const BALL_HITS = .56, SLIM = .3, TUCK = .36;
/** How fast it is hauled home along the slab from where it came down (m/s): in the middle of its own fire, all the way, so
 * that whoever ran his way has one thing to jump and not two. */
const HOME = 16;
/** How far the big one's nose, his chin and his brow are from the middle of his head (m). The lump on top stands some 4.8 m
 * over the slab when he is down with his chin on it: only a jump out of a crouch gets there. Every time he is left to get
 * up again his head hangs lower, and then two jumps do it. */
const NOSE = 2.3, CHIN = 2.2, BROW = .9;
/** How often the tyre comes down on the string before it goes. */
const HOPS = 3;
/** How fast it comes rolling along the slab (m/s); how near it has to be for a spin to send it back, and how near it bowls
 * him over (m). */
const ROLLS = 4.5, SENT = 1.65, BOWLED = .85;
/** Double dutch: two ropes, and the second passes under him this long after the first (s). A press for each, in the time
 * they come in, carries him over both, off the floor or out of the air. */
const AFTER = .51;
/** From the big one's first clap to his second, and how long a turn of theirs takes (s). */
const CLAPS = .5, DUTCH = 1;
/** How much of its speed the rope has as it is let go from the top. */
const LET_GO = .15;
/** How high the rope goes over: their arms go up with it, so that it clears the head of someone who has jumped twice. */
const ROPE_TOP = 8.6;
/** How far a plucked string swings (m), by its loops. */
const CHORD: Record<number, number> = { 2: 2.4, 3: 2.3, 4: 1.95 };

/** A piece of choreography: resumed once a fixed step until it is done. */
type Script<T = void> = Generator<void, T, void>;
/** One wave of a phrase. `at`: when he starts on it (s), for a rider in the middle of the slab. `twice`: another right behind it. */
interface Note { at: number; end: ChainEnd; kind: 'hump' | 'dip'; tall?: boolean; twice?: boolean; windup?: number; speed?: number; }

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
  private readonly bottle = new UtuBottle();
  private readonly ball = new UtuBall();
  private readonly lump = new UtuLump();
  /** The big one's cut, once he has been knocked out of it. */
  private readonly colours = new UtuCut();
  private readonly sign = new UtuSign();
  private readonly tow = new UtuTow();
  private readonly daze = new UtuDaze();
  private readonly lamps = new UtuLamps();
  private readonly props: readonly UtuProp[] = [this.tyre, this.bottle, this.ball, this.lump, this.sign, this.sign.plate, this.colours];
  private readonly skins: KoalaSkin[];
  private readonly checkpoints: Checkpoint[];

  private round = 1;
  private finale = false;
  /** What he has got past since the fight was begun: sent back over it, he is not kept so long. */
  private readonly past = new Set<string>();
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
  /** How often it will still come down on the string. */
  private hops = 0;
  private roll: 'off' | 'thrown' | 'roll' | 'back' | 'drop' | 'drawn' | 'away' = 'off';
  private rollT = 0;
  /** It is the only thing there is: there is no string for it to come down on. */
  private lone = false;
  /** The rider has been knocked down, and is not himself again yet. */
  private down = false;
  /** The Hog is running over the slab, or stands there; how long it has been only just scraping him. */
  private over_ = false; private parked = false; private scrape = 0;
  /** It comes at him tail first. */
  private backing = false;
  /** The bottle under it: smashed or not. */
  private burst = false;
  /** How long the flail over his head will go on following him (s); how long it hangs yet at the end of the slab before it
   * goes along it, and how fast it will go (m/s). */
  private locks = 0; private poised = 0; private pace = 0;
  /** How far its chain hangs down in the middle while it waits at the far end of it, until he takes that up (m). */
  private sag = 0;
  /** The flail: hanging from his fist, on its way along the slab, over his head, coming down, stuck in the slab, sent back,
   * or wedged in the slab's end. */
  private flailing: 'off' | 'held' | 'tell' | 'mow' | 'aim' | 'slam' | 'stuck' | 'back' | 'wedged' = 'off';
  /** The big one's head lies over the slab's end. */
  private bared = false; private stomped = false;
  /** The sloping string is about to tip. */
  private tipping = false;
  /** His face, when it is down there: a wall across the slab, as far up as his brow. Out of the way when it is not. */
  private readonly face = new THREE.Box3(); private faced = false; private touched = false;
  /** What each of them has taken (the plate's faces, and their own). */
  private readonly hurt: GangHurt = { l: 0, r: 0, b: 0 };
  private volley: readonly Actor[] = [];
  readonly plate = new BossPlate({ id: 'utu', hurt: this.hurt, struck: side => this.volley.some(a => a.end === side) });
  readonly ready = this.plate.ready;
  /** They have not got here yet: no meter for a fight that has not begun. */
  arriving = false;
  private arrived = false;
  /** How much of the chain's ends the two of them have in their fists (0: it lies where they left it). */
  private grip = 1;
  /** The Hog's throttle, 0..1, dying away; and the beep of it backing up. */
  private rev = 0; private beep = 0;
  /** Who holds the chain. */
  private hold: 'sides' | 'flail' | 'haul' | 'whirl' | 'thrown' | 'away' = 'sides';
  /** How much of the thrown chain still trails behind him (m). */
  private slip = 0;
  /** It is caught up in what is left of their bikes, and goes where that goes. */
  private snagged = false;
  /** The hammer throw: his turn about the rider, its rate, its radius, and how many spins have gone into it. */
  private readonly whirl = { on: false, turn: 0, rate: 0, r: 10, spins: 0, spun: false };
  private readonly hub = new THREE.Vector3();
  /** Where he has hold of it, and how far he has taken hold. */
  private readonly handle = new THREE.Vector3();
  private fists = 0;
  /** The same arcs of light that go round everything that can be spun, round him. */
  private readonly turnabout = new UtuOrbit(3.2);
  /** The skipping rope: its turn (0 on the floor, π overhead), its rate, how many times it has passed, and whether they have
   * stopped it at the top this time round; whether there are about to be two of them; and the rate it is on its way to. */
  private readonly rope = { phi: 0, rate: 0, passes: 0, held: false, twice: false, full: 0 };
  /** The other rope of the two, which goes first: whether there is one, its turn and its rate, whether it is still up there,
   * how far the two hang apart at the top (0..1), whether it has been under him, and how much of its fire it has left: once it
   * has been, it goes out, so that what still glows is still to come. */
  private readonly first = { on: false, phi: Math.PI, rate: 0, held: true, apart: 0, passed: false, fire: 1 };
  /** How far the rope that stays has gone over into their far hands, to make room for the other (0..1). */
  private handed = 0;
  private readonly twin = new UtuChain();
  private readonly twinView: UtuChainView;
  /** How long a hot string has been only just touching him; and how long he has been back on the floor (s). */
  private singe = 0; private afoot = 0;
  private slow = 1;
  private hogV = 0;
  private readonly wraps: { koala: UtuKoala; hand: Hand; mesh: THREE.InstancedMesh }[] = [];
  /** Strokes of lightning so far; the thunder on its way (s), and whether it was close. */
  private strokes = 0; private rumble = 0; private close = false;
  /** The fire a slam sends along the slab: where its front is, which way it runs and how fast, how far it has to go, and how
   * long it still gathers where it broke out. */
  private readonly fires: { x: number; dir: number; speed: number; left: number; wait: number; place: number }[] = [];
  private readonly ballV = new THREE.Vector3();

  // The rider, as last seen.
  private readonly riderPos = new THREE.Vector3();
  private readonly riderVel = new THREE.Vector3();
  private riderY = 0;
  private riderFresh = true;
  private riderDead = false;
  private readonly scene: Scene = { time: 0, speed: 22, rider: this.riderPos, chain: this.chain, rope: 0, first: 0 };
  private readonly lens = { x: 0, y: 5.5, tall: 22.4, wide: 40, tilt: .11, response: 2.6 };
  /** How far the air between him and us has cleared, for his colours (0..1). */
  private clear = 0;

  constructor(level: Level, root: THREE.Object3D) {
    this.world.name = 'Utu Boys';
    const steel = new THREE.MeshStandardMaterial({ color: '#b9bec6', metalness: .55, roughness: .38 });
    this.chainView = new UtuChainView(this.chain, steel);
    this.twinView = new UtuChainView(this.twin, steel); this.twinView.group.visible = false;
    for (const a of this.sides) { this.wrap(steel, a.koala, a.near); this.wrap(steel, a.koala, a.far); }
    for (const h of ['l', 'r'] as const) this.wrap(steel, this.brute.koala, h);
    this.world.add(this.road.group, this.chainView.group, this.twinView.group, this.tow.links, this.daze.group, this.fx.group, this.lamps.group, this.turnabout.group, ...this.props.map(prop => prop.root));
    for (const k of this.koalas) this.world.add(k.root);
    for (const b of this.bikes) this.world.add(b.root);
    this.skins = this.koalas.map(k => new KoalaSkin(k));
    root.add(this.world);
    // The plain slab is the ground he stands on; the one that is seen is the road's.
    for (const mesh of level.groundMeshes) mesh.visible = false;
    level.addEncounterWall(this.face);
    // The checkpoints are the rounds' starts, not crates: never drawn, and banked by the fight itself.
    this.checkpoints = level.checkpoints.slice(0, 3);
    for (const cp of this.checkpoints) {
      const art = cp.art;
      if (!art) continue;
      const hide = (): void => { art.root.visible = false; };
      hide();
      void art.ready.then(hide, hide);
    }
    if (typeof document !== 'undefined') void sfx.prepare(voice.loops);
    this.reset(true);
  }

  /** The chain has a turn or two round every fist that holds it. */
  private wrap(steel: THREE.MeshStandardMaterial, koala: UtuKoala, hand: Hand): void {
    const mesh = chainWrap(steel, koala.build.arm[2]);
    koala.bones[hand === 'l' ? 'handL' : 'handR'].add(mesh); this.wraps.push({ koala, hand, mesh });
  }
  private wrapped(koala: UtuKoala, hand: Hand): boolean {
    if (koala === this.brute.koala) return this.hold === 'whirl' || this.hold === 'thrown' || (this.hold === 'flail' && hand === 'l') || (this.hold === 'haul' && hand === 'r');
    const a = this.sides.find(side => side.koala === koala)!;
    return this.hold === 'sides' && !this.snagged && this.grip > .9 && a.act !== 'fly' && a.act !== 'gone' && (hand === a.near || this.first.on);
  }

  // ---- what the game reads ---------------------------------------------------------------------------------------

  get phase(): number { return this.round; }
  get lighting(): EncounterMood { return this.road.light.mood; }
  get checkpointStop(): number { return this.finale ? 3 : this.round - 1; }

  scaleTime(dt: number): number {
    if (this.hitStop <= 0) return dt * this.slow;
    this.hitStop -= dt;
    return dt * .06;
  }

  present(alpha: number): void {
    this.road.present(alpha);
    this.chainView.present(alpha); this.twinView.group.visible = this.first.on; if (this.first.on) this.twinView.present(alpha);
    this.tow.present(alpha);
    this.fx.present(alpha);
    for (const prop of this.props) prop.present(alpha);
    for (const k of this.koalas) k.present(alpha);
    for (const s of this.skins) s.present(this.dt);
    for (const [i, k] of this.koalas.entries()) this.daze.place(i, k.crown, k.crown.distanceTo(k.headAt), k.root.visible && k.face.dizzy > .55, this.time, this.dt, this.lump.shown && k === this.brute.koala);
    for (const b of this.bikes) b.present(alpha);
    for (const { koala, hand, mesh } of this.wraps) mesh.visible = this.wrapped(koala, hand);
    this.lamps.present(alpha, this.brute.hog.root);
    this.turnabout.group.position.copy(this.hub);
    this.unveil();
  }

  /** While the loading screen is up: what is hidden or out of the frame when the level opens, and how it was. */
  private readonly unveiled: { o: THREE.Object3D; visible: boolean; frustumCulled: boolean }[] = [];
  warm(on: boolean): void {
    if (!on) { for (const { o, visible, frustumCulled } of this.unveiled.splice(0)) Object.assign(o, { visible, frustumCulled }); return; }
    this.world.traverse(o => { if (!o.visible || o.frustumCulled) this.unveiled.push({ o, visible: o.visible, frustumCulled: o.frustumCulled }); });
    this.unveil();
  }
  private unveil(): void { for (const { o } of this.unveiled) { o.visible = true; o.frustumCulled = false; } }

  setViewport(_height: number): void { /* one framing at every size */ }
  consumeCameraCut(): boolean { const cut = this.cut; this.cut = false; return cut; }

  shot(rider: THREE.Vector3, eye: THREE.Vector3, target: THREE.Vector3, aspect: number): EncounterShot {
    // The slab stays in the frame; thrown high over it, he takes the lens up and back with him.
    const l = this.lens, fov = 24, rise = Math.max(0, rider.y - 8), height = Math.max(l.tall, l.wide / Math.max(.3, aspect)) + rise * .95;
    const distance = height / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const cx = l.x + rider.x * .1, cy = l.y + rise * .46;
    target.set(cx, cy, 0);
    eye.set(cx, cy + distance * l.tilt, distance);
    return { fov, response: l.response };
  }
  private frame(x = 0, y = 5.5, tall = 22.4, wide = 40, tilt = .11, response = 2.6): void { Object.assign(this.lens, { x, y, tall, wide, tilt, response }); }

  worldDirectionToLevel(direction: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 { return out.copy(direction); }
  carryDelta(): THREE.Vector3 | null { return null; }

  // ---- lifecycle -------------------------------------------------------------------------------------------------

  reset(hard: boolean): void {
    if (hard) { this.health = MAX_HEALTH; this.round = 1; this.finale = false; this.defeated = false; this.canFinish = false; this.past.clear(); }
    else if (!this.defeated) this.health = this.finale ? 1 : ROUND_HEALTH[this.round - 1];
    this.start(hard);
  }

  debugRound(round: number): void {
    const r = clamp(Math.round(round), 1, 4);
    this.defeated = false; this.canFinish = false; this.past.clear();
    this.finale = r === 4; this.round = Math.min(3, r);
    this.health = r === 4 ? 1 : ROUND_HEALTH[r - 1];
    this.start(false);
  }

  /** Cut to the start of the round the fight is in. */
  private start(opening: boolean): void {
    this.plate.restart++;
    this.volley = [];
    this.chain.still(); this.fx.clear(); this.daze.clear();
    this.tasks.length = 0;
    this.chain.level = LINK_HALF; this.chain.slack = 1;
    this.chainView.foresee = 0;
    this.bow.state = 'off'; this.roll = 'off'; this.lone = false;
    for (const prop of this.props) prop.away();
    this.over_ = this.parked = this.burst = this.bared = this.stomped = this.tipping = false; this.faced = false; this.wallOff(); this.flailing = 'off'; this.scrape = 0; this.poised = this.sag = 0; this.whirl.on = false; this.whirl.spins = 0; this.fires.length = 0; this.lone = false; this.turnabout.show(0, 0); this.brute.hog.sizzle = this.brute.droop = 0; this.ball.pass = 0;
    this.sign.punch(false);
    this.frame();
    Object.assign(this.rope, { phi: 0, rate: 0, passes: 0, held: false, twice: false, full: 0 }); this.first.on = false; this.handed = 0; this.twin.still();
    this.hitStop = 0; this.slow = 1; this.shake = 0; this.singe = this.afoot = 0; this.down = this.doom = false;
    const emptied = this.round > 2 && !this.finale && this.past.has('hogs'); // (he has had both his bottles already)
    if (emptied) this.health = EMPTIED;
    const beaten: Hurt = this.round > 2 ? 3 : this.round > 1 ? 1 : 0; Object.assign(this.hurt, { l: beaten, r: beaten, b: this.finale ? 2 : emptied ? 1 : 0 }); this.bruise();
    this.arriving = this.backing = false; this.grip = 1; this.rev = this.beep = 0; this.tow.on = this.round < 3; this.tow.tight = 1; this.road.mark(0, 0);
    this.speed = this.speedWant = 22; this.road.enter(this.finale ? 4 : this.round as Chapter, true);
    this.riderFresh = true; this.bankDue = true; this.cut = true;
    for (const a of this.sides) { a.settle(); if (this.round > 2) { a.play('gone'); a.show(false); } }
    this.brute.settle();
    this.hold = this.round > 2 ? 'away' : 'sides'; this.snagged = false;
    if (this.finale) this.behind(-18.5);
    else if (this.round > 2) this.brute.jump(-OFF - 6, -13);
    // (they ride in once: after that, they are here)
    const enter = opening && !this.arrived;
    if (enter) this.waiting();
    this.script = this.fight(enter);
    this.poseAll(0);
    for (const b of this.bikes) b.snap();
    this.poseAll(0);
    for (const k of this.koalas) k.snap();
    this.holdChain(); this.holdTow(); this.tow.keep();
    this.chain.settle();
  }

  dispose(): void {
    this.chainView.dispose(); this.twinView.dispose(); this.fx.dispose(); this.road.dispose(); for (const prop of this.props) prop.dispose();
    for (const k of this.koalas) k.dispose();
    for (const b of this.bikes) b.dispose();
    for (const s of this.skins) s.dispose();
    for (const { mesh } of this.wraps) { mesh.geometry.dispose(); mesh.dispose(); }
    unpick(); this.tow.dispose(); this.daze.dispose(); this.lamps.dispose(); this.turnabout.dispose(); this.quiet();
    this.world.removeFromParent();
  }

  get diagnostics(): Record<string, unknown> {
    const c = this.chain;
    return {
      kind: 'utu-boys', round: this.round, finale: this.finale, health: this.health, beat: this.beat, defeated: this.defeated, canFinish: this.canFinish,
      chain: { level: +c.level.toFixed(2), tilt: +c.tilt.toFixed(2), tipping: this.tipping, side: +c.side.toFixed(2), slack: +c.slack.toFixed(2), belly: c.belly, heat: +c.heat.toFixed(2), cold: +c.cold.toFixed(2) },
      ring: { n: c.ring.n, amp: +c.ring.amp.toFixed(2), foresee: +this.chainView.foresee.toFixed(2) },
      bow: this.bow.state, tyre: { state: this.roll, x: +this.tyre.at.x.toFixed(2), y: +this.tyre.at.y.toFixed(2), vx: +this.tyre.v.x.toFixed(1) },
      rope: this.nextRope(), singe: +this.singe.toFixed(2),
      fires: this.fires.map(f => ({ x: +f.x.toFixed(2), dir: f.dir, speed: f.speed, left: +f.left.toFixed(2), wait: +Math.max(0, f.wait).toFixed(3) })),
      waves: c.waves.map(w => ({ id: w.id, age: +w.age.toFixed(2), kind: w.kind, x: +w.x.toFixed(2), dir: w.dir, speed: +w.speed.toFixed(1), height: w.height, width: w.width, returns: w.returns, met: w.met, due: w.due })),
      acts: { l: this.lash.act, r: this.torch.act, b: this.brute.act },
      hog: { over: this.over_, parked: this.parked, slung: +(this.bottle.at.x - this.brute.hog.at.x).toFixed(1), x: +this.brute.hog.at.x.toFixed(2), vx: +this.hogV.toFixed(1), bottle: this.bottle.shown && !this.burst },
      ball: { state: this.flailing, x: +this.ball.at.x.toFixed(2), y: +this.ball.at.y.toFixed(2), vx: +this.ballV.x.toFixed(1), vy: +this.ballV.y.toFixed(1), locks: +this.locks.toFixed(3), poised: +this.poised.toFixed(3), pace: +this.pace.toFixed(1), heat: +this.ball.heat.toFixed(2), cold: +this.ball.cold.toFixed(2) },
      bared: this.bared, brute: { mode: this.brute.mode, x: +this.brute.self.at.x.toFixed(2), head: [+this.lump.at.x.toFixed(2), +this.lump.top.toFixed(2)] },
      whirl: { on: this.whirl.on, turn: +this.whirl.turn.toFixed(2), rate: +this.whirl.rate.toFixed(2), spins: this.whirl.spins },
    };
  }

  // ---- the rider -------------------------------------------------------------------------------------------------

  interact(dt: number, rider: EncounterRider): void {
    rider.frame(0, 0, dt); // (what he was thrown back with is spent once he lands: it does not wait for his next jump)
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
    this.riderDead = false; this.down = rider.guarded && !rider.immune;
    if (this.defeated) return;
    if (this.doom) { this.doom = false; rider.kill('crush', _v.set(p.x - 1, 1, 0)); this.riderDown(); return; }
    this.meetWaves(rider);
    this.meetTyre(rider);
    this.meetString(dt, rider);
    this.meetHead(rider);
    this.meetFire(rider);
    this.meetWhirl(dt, rider);
    if (rider.alive) this.meetHog(dt, rider);
    if (rider.alive) this.meetBall(rider);
    if (rider.alive) this.burn(dt, rider);
    if (!rider.alive) this.riderDown();
  }

  private riderDown(): void {
    if (this.riderDead) return;
    this.riderDead = true;
    if (this.defeated) return;
    let last: Throat = 'brute';
    for (const a of this.sides) if (a.act !== 'fly' && a.act !== 'gone') { a.play('laugh'); last = this.name(a); }
    this.brute.play('laugh'); voice.laugh(this.fx.random() < .5 ? 'brute' : last);
    // (their hands come down, and so does the chain)
    if (this.hold === 'sides' || this.hold === 'haul') { this.tasks.length = 0; this.script = this.drops(); }
  }
  private *drops(): Script {
    this.rope.rate = this.first.rate = 0; this.rope.held = false; this.chainView.foresee = 0;
    while (this.hitStop > 0) yield;
    const w = this.twin, wl = w.level, wz = w.side, wh = w.heat;
    const c = this.chain, l0 = c.level, t0 = c.tilt, z0 = c.side, s0 = c.slack, b0 = c.belly, h0 = c.heat, k0 = c.cold, a0 = c.ring.amp;
    yield* this.over(clamp(Math.sqrt(Math.max(0, l0)) * .17, .1, .5), k => {
      c.level = lerp(l0, LINK_HALF, k * k); c.tilt = t0 * (1 - k * k); c.side = z0 * (1 - k); c.slack = lerp(s0, 1, k); c.belly = b0 * (1 - k); c.cold = k0 * (1 - k); c.ring.amp = a0 * (1 - k); c.bow.k *= 1 - k;
      w.level = lerp(wl, LINK_HALF, k * k); w.side = lerp(wz, .45, k); w.slack = c.slack; w.belly = c.belly;
    });
    voice.clank(.7, .5); c.shiver = .5; this.fx.puff('dust', 0, .1, 0, 5, { size: .6, spread: 16 });
    // (what burned him goes on glowing for a while where it lies)
    const r0 = c.ring.heat;
    yield* this.over(.9, k => { c.heat = h0 * (1 - k); w.heat = wh * (1 - k); c.ring.heat = r0 * (1 - k); });
  }

  /** The knots against the rider: a spin sends one back the way it came; one that gets to him knocks him down. It flares
   * from the moment a spin would catch it. */
  private meetWaves(rider: EncounterRider): void {
    const p = rider.position;
    for (const wave of this.chain.waves) {
      if (wave.kind !== 'cold') continue;
      const d = wave.x - p.x, reach = wave.height / 2 + SPUN, coming = d * wave.dir < .7 && !wave.arrived && wave.speed > 0;
      if (Math.abs(d) > reach + .5) wave.struck = false;
      const due = coming && !wave.struck && !wave.met && Math.abs(d) < reach + wave.speed * .27 && p.y < wave.height;
      if (due && !wave.due) voice.ripe();
      wave.due = due;
      if (!coming || wave.struck) continue;
      if (rider.spinning && Math.abs(d) < reach && p.y < wave.height + .3) {
        voice.parry(wave.returns); this.chain.turn(wave, 17 + 2 * wave.returns);
        this.hitStop = Math.max(this.hitStop, .07); this.shake = Math.max(this.shake, .32);
        this.fx.burst('cold', wave.x, p.y + 1, .3, 26, 13, { size: .13, up: 2, vx: wave.dir * 7 });
        this.fx.ring('#8ff4ff', wave.x, p.y + 1, .4, 3.4, .3);
        continue;
      }
      if (!wave.met && Math.abs(d) < wave.height * .5 - DEEP && p.y < wave.height - .3) {
        wave.met = true;
        if (!rider.guarded && rider.tumble(-wave.dir * 9)) {
          this.shake = Math.max(this.shake, .3);
          this.fx.burst('cold', p.x, p.y + 1, .3, 12, 8); voice.clank(.8);
        }
      }
    }
  }

  /** The spare tyre against the rider: a spin sends it back where it came from; it bowls him over. */
  private meetTyre(rider: EncounterRider): void {
    if (this.roll !== 'roll') return;
    const p = rider.position, t = this.tyre, d = t.at.x - p.x;
    if (rider.spinning && Math.abs(d) < SENT && p.y < 1.4) {
      const back = -Math.sign(t.v.x);
      this.roll = 'back'; this.rollT = 0;
      t.v.set(back * 23, 2.2, 0); t.w = -back * 30;
      this.hitStop = Math.max(this.hitStop, .07); this.shake = Math.max(this.shake, .3);
      this.fx.burst('cold', t.at.x, .8, .3, 26, 12, { size: .13, up: 3, vx: back * 6 });
      this.fx.ring('#8ff4ff', t.at.x, .8, .4, 2.8, .28);
      voice.parry(0); voice.bounce(.5);
    } else if (Math.abs(d) < BOWLED && p.y < 1.25 && !rider.guarded && rider.tumble(-Math.sign(t.v.x) * 9)) {
      this.shake = Math.max(this.shake, .35);
      this.fx.burst('dirt', p.x, .5, .3, 12, 7); voice.bounce(1);
    }
  }

  /** The string while it is cold: his feet come down on it, it goes down to the floor under him and takes them both by
   * the arms; then it throws him. */
  private meetString(dt: number, rider: EncounterRider): void {
    const b = this.bow, c = this.chain, p = rider.position;
    if (b.state === 'armed') {
      const top = c.level + LINK_HALF;
      if (rider.supported || this.riderY < top - .06 || p.y >= top || Math.abs(p.x) > 11.6) return;
      b.state = 'drawn'; b.t = 0;
      c.bow.x = p.x; c.bow.y = p.y; c.bow.z = 0; c.bow.k = .35;
      for (const a of this.sides) { a.play('yank'); a.shove.vx -= a.s * 7; }
      voice.drawn();
    } else if (b.state === 'drawn') {
      b.t += dt;
      c.bow.x = p.x; c.bow.y = Math.max(LINK_HALF, p.y - LINK_HALF * .5); c.bow.k = Math.min(1, c.bow.k + dt / .05);
      if (rider.supported && b.t > .04) {
        b.state = 'loosed';
        rider.launch(b.power); voice.loose(b.power > 30);
        this.fx.ring('#8ff4ff', p.x, .3, .3, 4.2, .4, true);
        this.fx.ring('#c8fbff', p.x, 1, .5, 3.2, .3);
        this.fx.burst('cold', p.x, .3, .2, 30, 13, { size: .14, up: 8 });
      } else if (b.t > .7 || this.riderVel.y > 4) b.state = 'armed'; // (he jumped off it)
    }
  }

  /** The Hog's belly over him, and what hangs from it. */
  private meetHog(dt: number, rider: EncounterRider): void {
    if (!this.over_) return;
    const p = rider.position, h = this.brute.hog.at, d = p.x - h.x;
    if (this.bottle.shown && !this.burst && rider.spinning && p.y < 1 && Math.abs(this.bottle.at.x - p.x) < 2) {
      this.burst = true; this.bottle.away();
      this.fx.burst('cold', this.bottle.at.x, 1.1, 0, 44, 16, { size: .15, up: 5 }); this.fx.puff('frost', this.bottle.at.x, 1, -.6, 12, { size: 1.1, speed: 7, life: .7 });
      this.fx.ring('#c8fbff', this.bottle.at.x, 1.1, .6, 5, .4); voice.nitro();
    }
    if (rider.guarded || Math.abs(d) > HULL + .3) { this.scrape = 0; return; }
    const over = p.y + rider.height - BELLY;
    if (over <= .02) { this.scrape = Math.max(0, this.scrape - dt); return; }
    // Its belly brushing his back throws sparks: a man sliding goes under in a shower of them. One who only squats has a
    // moment to get down on all fours; longer, if it is standing still and only leaning on him.
    if (over < .24) { this.fx.burst('steel', p.x, BELLY, .3, 3, 7, { up: 1 }); return; }
    if (over < .66 && this.scrape < (this.parked ? .7 : .2)) { this.scrape += dt; this.fx.burst('hot', p.x, BELLY, .3, 3, 6, { up: 1 }); return; }
    this.shake = Math.max(this.shake, .6); this.fx.burst('hot', p.x, BELLY, .3, 22, 9);
    rider.kill('crush', _v.set(p.x - Math.sign(this.hogV) * .8, 1.5, 0));
  }

  /** The flail against him; and, stuck fast and gone cold, him against it. */
  private meetBall(rider: EncounterRider): void {
    const b = this.ball, p = rider.position, state = this.flailing;
    if (state === 'stuck') {
      if (b.cold > .55 && rider.spinning && Math.abs(b.at.x - p.x) < 2.3 && p.y < 2) {
        this.flailing = 'back'; this.hitStop = Math.max(this.hitStop, .1); this.shake = Math.max(this.shake, .5);
        this.fx.burst('cold', b.at.x, 1, .5, 40, 14, { size: .14, up: 5, vx: 5 }); this.fx.burst('dirt', b.at.x, .2, .5, 16, 8, { up: 7 }); this.fx.ring('#8ff4ff', b.at.x, 1, .8, 4, .32);
        voice.parry(1); voice.clank(.6);
      }
      return;
    }
    // (on its way up over his head it has done with him, wherever he comes down)
    if (rider.guarded || b.heat < .5 || state === 'off' || state === 'held' || state === 'aim' || state === 'back' || state === 'wedged') return;
    const x = clamp(b.at.x, p.x - SLIM, p.x + SLIM), y = clamp(b.at.y, p.y + (rider.supported ? .12 : TUCK), p.y + rider.height - .1);
    if (Math.hypot(x - b.at.x, y - b.at.y) > BALL_HITS) return;
    this.shake = Math.max(this.shake, .7);
    this.fx.burst('hot', p.x, p.y + 1, .3, 30, 12); voice.hit(1.1);
    rider.kill(state === 'slam' ? 'crush' : 'flick', _v.copy(b.at));
  }

  /** Fire running along the slab: over it, or in it. */
  private meetFire(rider: EncounterRider): void {
    if (rider.guarded) return;
    const p = rider.position, feet = p.y + (rider.supported ? 0 : TUCK);
    for (const f of this.fires) if (f.wait <= 0 && f.left > .7 && Math.abs(f.x - p.x) < FRONT && feet < FIRE) {
      this.fx.burst('hot', p.x, p.y + .6, .3, 26, 10); this.shake = Math.max(this.shake, .45);
      rider.kill('contact', _v.set(f.x, .5, 0)); return;
    }
  }

  /** The big one's head, down on the slab in front of him: it can be run up against, and not through, and the lump on it
   * can only be got at from above. */
  private meetHead(rider: EncounterRider): void {
    if (!this.faced) return;
    const p = rider.position, k = this.brute.koala, lump = this.lump.at, top = this.lump.top, front = this.face.min.x;
    if (this.bared && !rider.supported && this.riderVel.y < 0 && this.riderY >= top - .12 && p.y <= top && p.x > lump.x - 1.7) {
      this.bared = false; this.stomped = true;
      rider.stomped();
      this.hitStop = .14; this.shake = 1;
      this.fx.burst('cold', lump.x, top, .5, 46, 15, { size: .16, up: 6 }); this.fx.ring('#c8fbff', lump.x, top, 1.4, 5.5, .4); this.fx.ring('#ffffff', lump.x, top, 1.4, 3, .25);
      voice.bonk();
      return;
    }
    if (p.y > this.face.max.y) { this.touched = false; return; }
    // (where it comes down it knocks him out from under it; a spin only makes it wobble)
    if (p.x > front + .4) { this.touched = true; rider.rebound(-9, 6); this.shake = Math.max(this.shake, .4); voice.bounce(1); return; }
    const touch = p.x > front - (rider.spinning ? 1.2 : .55);
    if (touch && !this.touched) {
      k.jolt(rider.spinning ? .4 : .16); voice.bounce(rider.spinning ? .7 : .35);
      if (rider.spinning) { this.fx.ring('#ffffff', front, p.y + 1.3, .3, 1.8, .22); this.fx.puff('dust', front, p.y + 1, .4, 4, { size: .5, speed: 4, life: .4 }); }
    }
    this.touched = touch;
  }
  /** His face where it is, or nowhere. */
  private wallOff(): void {
    const h = this.brute.koala.headAt, was = this.faced;
    this.faced = this.brute.down > .3 && h.y < 4.6;
    if (this.faced) { this.face.min.set(h.x - NOSE, h.y - CHIN, -20); this.face.max.set(60, h.y + BROW, 20); if (!was) this.touched = false; }
    else { this.face.min.set(400, -401, 0); this.face.max.set(401, -400, 1); }
  }

  /** The hammer throw: every spin puts more into it. */
  private meetWhirl(dt: number, rider: EncounterRider): void {
    const w = this.whirl, p = rider.position;
    this.hub.lerp(_v.set(p.x, p.y + 1.45, 0), .3);
    if (!w.on) { this.fists = 0; return; }
    if (rider.spinning && !w.spun) {
      w.spins++; w.rate += 1.75;
      this.shake = Math.max(this.shake, .2 + w.spins * .06);
      this.fx.ring('#8ff4ff', p.x, p.y + 1.2, .3, 2.5 + w.spins * .5, .35, true);
      this.fx.burst('cold', p.x, p.y + 1.2, 0, 12 + w.spins * 4, 10 + w.spins * 2, { up: 1 });
      voice.parry(w.spins - 1);
    }
    w.spun = rider.spinning;
    // He has him on the end of it, and leans back against him: harder, the faster he goes round. (While he spins himself
    // the chain has a turn round his middle.)
    const o = this.brute.self, along = _v.set(o.at.x - p.x, 0, o.at.z - p.z), far = along.length() || 1, held = !rider.spinning;
    along.divideScalar(far).setY(clamp((o.at.y - this.hub.y) / far, -.3, .5)).normalize();
    this.fists = clamp(this.fists + (held ? dt / .14 : -dt / .08), 0, 1);
    // (at the end of his arms: the harder it pulls, the further back he leans, and his fists with him)
    const strain = clamp((w.rate - 2) / 8, 0, 1);
    this.handle.set(p.x, p.y + lerp(1.38, 1.5, strain), 0).addScaledVector(along, lerp(.42, .11, strain));
    if (held) { rider.face(along.x, along.z, 20 * dt); rider.hold(this.handle, along, strain); }
    this.handle.lerp(this.hub, 1 - this.fists);
  }

  /** Hot steel against the rider's body, as he holds it. */
  private burn(dt: number, rider: EncounterRider): void {
    this.afoot = rider.supported ? this.afoot + dt : 0;
    if (rider.guarded) { this.singe = 0; return; }
    // (in the air his legs are tucked up under him: it is the body that has to clear it; and a rope that goes by just as he
    // comes down has gone by)
    const p = rider.position, up = !rider.supported || this.chain.belly > 0 && this.afoot < .06, low = up ? .36 : .06, half = up ? .28 : .4, top = p.y + rider.height - .04;
    let hit = this.chain.touch(p.x - half, p.x + half, p.y + low, top);
    if (this.first.on && !(hit && hit.hot >= HOT_BURNS)) hit = this.twin.touch(p.x - half, p.x + half, p.y + low, top) ?? hit;
    if (!hit || hit.hot < HOT_BURNS) { this.singe = Math.max(0, this.singe - dt * 1.5); return; }
    // A string resting on the top of his head smokes before it burns: down, now.
    if (this.chain.slack < .5 && this.chain.belly <= 0 && top - (hit.y - LINK_HALF) < .85 && this.singe < SINGE) {
      this.singe += dt;
      this.fx.burst('hot', p.x, hit.y, .3, 2, 6, { size: .08, up: 4, life: .4 });
      if (this.fx.random() < .4) this.fx.puff('smoke', p.x, hit.y, .4, 1, { size: .3, speed: .6, life: .5 });
      return;
    }
    this.fx.burst('hot', p.x, hit.y, .3, 22, 9); voice.crack(hit.y > p.y + 1);
    this.shake = Math.max(this.shake, .45);
    // (for a moment it stands where it caught him, as hot as it was; a string rings too fast to be seen there otherwise)
    this.hitStop = Math.max(this.hitStop, .13);
    if (this.chain.ring.amp > 0) this.chain.arrest(p.x, p.y + rider.height * .6);
    rider.kill('contact', _v.set(hit.x, hit.y, 0));
  }

  // ---- the fixed step --------------------------------------------------------------------------------------------

  update(dt: number): void {
    this.dt = dt; this.time += dt;
    this.shake = Math.max(0, this.shake - dt * 1.6);
    this.speed += (this.speedWant - this.speed) * (1 - Math.exp(-dt * 1.4));
    this.road.update(dt, this.speed);
    // Thunder comes after its lightning: at once if it was close, later and only the roll of it if it was far off.
    if (this.road.light.strokes !== this.strokes) { this.strokes = this.road.light.strokes; if (!this.close) this.rumble = .5 + .6 * this.fx.random(); }
    if (this.rumble > 0) { this.rumble -= dt; if (this.rumble <= 0) { voice.thunder(this.close ? 1 : 0); this.close = false; } }
    this.fx.wind = this.speed; this.fx.earth.copy(this.road.dust);
    for (const a of this.sides) a.step(dt);
    this.brute.step(dt); this.stepFires(dt);
    this.stepTyre(dt); this.tow.keep();
    for (const prop of this.props) if (prop !== this.tyre) prop.update(0);
    this.colours.time = this.time;
    _v.copy(this.ball.at); const hogX = this.brute.hog.at.x;
    if (this.script?.next().done) this.script = null;
    for (const task of this.tasks.splice(0)) if (!task.next().done) this.tasks.push(task); // (one may set off another)
    this.poseAll(dt);
    this.hogV = (this.brute.hog.at.x - hogX) / dt; this.ballV.copy(this.ball.at).sub(_v).divideScalar(dt);
    this.lump.sit(this.brute.koala.crown, this.brute.koala.headAt); this.wallOff();
    this.tyre.invite(this.roll === 'roll' ? 1 : 0, this.time); this.ball.invite(this.flailing === 'stuck' && this.ball.cold > .5 ? 1 : 0, this.time);
    this.air();
    // (his lamps are lit from the tunnel to the end of the storm)
    this.lamps.update(dt, this.brute.mode === 'saddle' && this.over_ || this.brute.act === 'charge' || this.brute.act === 'peek' ? this.road.light.now.storm : 0, this.backing, this.riderPos, this.road.light.now.lamp);
    this.holdChain(); this.holdTow();
    this.chain.step(dt); if (this.first.on) this.twin.step(dt);
    for (let i = this.chain.waves.length - 1; i >= 0; i--) {
      const w = this.chain.waves[i];
      if (w.kind !== 'cold' && w.dir * w.x > RUN_HALF + w.width) this.chain.waves.splice(i, 1);
    }
    this.dressing(dt); this.engines(dt);
    this.fx.update(dt);
    for (const cp of this.checkpoints) { if (cp.art) cp.art.root.visible = false; if (!cp.box.isEmpty()) cp.box.makeEmpty(); }
  }

  /** The country's air in front of the big one while he stands back from the slab, and the dust of the road round his wheels:
   * they lift his blacks, so that the rider reads against him. (While he shows his colours, he is what there is to read.) */
  private air(): void {
    const { fog } = this.road.light.now, far = ease((-this.brute.hog.at.z - 5) / 8), off = this.brute.mode === 'ski' || this.brute.mode === 'air', him = this.skins[2].material;
    this.clear += clamp((this.brute.act === 'show' ? 1 : 0) - this.clear, -this.dt * 1.5, this.dt * 4);
    // (off it, he is as near as the rider is, with a little of the road on him)
    for (const paint of [...this.brute.hog.coats, him]) { const k = paint !== him ? far : off ? .16 : far * (1 - .85 * this.clear); paint.haze.set(fog.r, fog.g, fog.b, .06 * k); paint.dust.x = .3 * k; }
    utuDust.value.copy(this.road.dust).lerp(fog, .45);
  }

  /** The chain's ends are where the fists are, or what else holds them. */
  private holdChain(): void {
    const c = this.chain, { l, r } = c.fist, big = this.brute.koala.fist, o = c.loose, over = this.first.on ? this.first.apart : 0;
    this.handed += clamp(over - this.handed, -this.dt * 4, this.dt * 8);
    o.on = this.hold === 'flail' || this.hold === 'whirl' || this.hold === 'thrown';
    switch (this.hold) {
      case 'sides': for (const a of this.sides) {
        if (this.snagged) c.fist[a.end].lerp(_v.copy(a.loose.bike).setY(Math.max(S.road + .5, a.loose.bike.y + .6)), .35);
        else if (a.act === 'fly' || a.act === 'gone') c.fist[a.end].lerp(_v.set(a.s * 13.6, a.s < 0 ? .3 : S.road + .3, .5), .12); // (its end lies where it fell)
        else c.fist[a.end].lerpVectors(a.koala.fist[a.near], a.koala.fist[a.far], clamp(this.handed, 0, 1));
        this.twin.fist[a.end].copy(a.act === 'fly' || a.act === 'gone' ? c.fist[a.end] : a.koala.fist[a.near]);
        if (this.grip < 1) c.fist[a.end].lerpVectors(_v.set(a.s < 0 ? -12.9 : 13.1, a.s < 0 ? .25 : -.3, .5), c.fist[a.end], ease(this.grip));
      } break;
      case 'away': l.set(-90, S.road, 0); r.set(-80, S.road, 0); break;
      case 'flail': {
        // The line from his fist to the weight, bellied out behind its flight; slack while it waits at the far end, and then
        // drawn tight with a snap.
        r.copy(big.l); l.copy(this.ball.at); l.z -= .15;
        const pull = Math.exp(-this.dt * (this.poised > 0 && !this.sag ? 27 : 9)), v = this.ballV;
        o.x = lerp(clamp(-v.x * .035, -1.6, 1.6), o.x, pull); o.y = lerp(clamp(-v.y * .035, -1.6, 1.6) - .25 - this.sag, o.y, pull); o.z = -.5;
        break;
      }
      case 'haul': l.copy(big.r); r.set(12.9, .8, .2); break;
      case 'whirl': l.copy(big.l).lerp(big.r, .5); r.copy(this.handle); o.x = 0; o.y = -.4; o.z = 0; this.slip = l.distanceTo(r); break;
      case 'thrown': {
        // Let go: it goes where he goes, its loose end last, and after him through the hole he makes.
        const gone = this.brute.mode === 'gone';
        if (gone) { l.copy(this.sign.at); this.slip -= this.dt * 34; } else l.copy(big.l).lerp(big.r, .5);
        if (this.slip <= .2) { this.hold = 'away'; c.still(); break; }
        const d = _v.copy(r).sub(l), far = d.length() || 1;
        if (far > this.slip) r.copy(l).addScaledVector(d, this.slip / far);
        o.x = 0; o.z = 0; o.y = Math.sin(this.time * 13) * .5;
      } break;
    }
  }

  /** The tow: from whoever is out in front to the slab. */
  private holdTow(): void {
    const t = this.tow; t.to.set(S.half + .3, -.62, 0);
    if (this.brute.mode === 'tail') this.brute.hog.point([-5.9, 2.5, 0], t.from); else this.torch.bike.point([-2.9, .62, 0], t.from);
  }

  /** The engines, and four tonnes of concrete on the road under them. */
  private engines(dt: number): void {
    const v = clamp(this.speed / 22, 0, 1.4), slow = this.slow, h = this.brute.hog, T = this.time;
    this.rev = Math.max(0, this.rev - dt * 1.9);
    for (const a of this.sides) {
      const on = a.act !== 'gone' && a.act !== 'fly', far = Math.abs(a.entry.x), busy = a.act === 'cock' || a.act === 'heave' || a.act === 'hurl' || far > 3 ? .16 : 0;
      sfx.setLoop(`utu-twin-${a.end}`, 'utuTwin', on, .13 / (1 + far / 14), (a.s < 0 ? .84 : .74) * (.8 + .22 * v + busy + .02 * Math.sin(T * 2 + a.s)) * slow);
    }
    const near = Math.hypot(h.at.x, h.at.z), rolling = h.root.visible && this.brute.mode !== 'ski' && this.brute.mode !== 'gone';
    sfx.setLoop('utu-hog', 'utuEight', rolling, Math.min(.4, .06 + .32 / (1 + near * near / 150)) * (1 + .7 * this.rev), (.7 + .2 * v + .65 * this.rev + Math.abs(this.hogV) * .012) * slow);
    sfx.setLoop('utu-slab', 'utuDrag', this.speed > .4, .04 + .11 * v, (.62 + .3 * v) * slow);
    sfx.setLoop('utu-ski', 'utuDrag', this.brute.mode === 'ski', .16, 1.35 * slow);
  }
  private quiet(): void { for (const id of ['utu-twin-l', 'utu-twin-r', 'utu-hog', 'utu-slab', 'utu-ski']) sfx.setLoop(id, 'utuTwin', false, 0); }

  private name(a: Actor): Throat { return a.end === 'l' ? 'lash' : 'torch'; }
  /** Their faces as the plate has them. */
  private bruise(): void { this.lash.koala.face.bruise = this.hurt.l / 3; this.torch.koala.face.bruise = this.hurt.r / 3; this.brute.koala.face.bruise = this.hurt.b / 3; }
  /** The big one is hit: how badly he is hurt now. */
  private wound(to: Hurt): void { this.hurt.b = to; this.bruise(); this.brute.koala.face.glow = .85; voice.hit(1.15); voice.yelp('brute'); }

  // ---- choreography ----------------------------------------------------------------------------------------------

  /** A stroke of lightning, in clear sky to one side of what stands at x. */
  private lightning(x: number): void { this.close = true; this.rumble = .14; this.road.light.strike((x > 0 ? -1 : 1) * (.08 + .13 * this.fx.random()), this.fx.random() * 90); }

  private actor(end: ChainEnd): Actor { return end === 'l' ? this.lash : this.torch; }

  private *wait(seconds: number): Script { for (let t = 0; t < seconds; t += this.dt) yield; }
  /** Something eased from 0 to 1 over a while (`even`: at an even pace). */
  private *over(seconds: number, f: (k: number) => void, even?: (k: number) => void): Script { for (let t = 0; t < seconds; t += this.dt) { f(ease(t / seconds)); even?.(t / seconds); yield; } f(1); even?.(1); }

  /** Something, after a while. */
  private *later(seconds: number, script: Script): Script { yield* this.wait(seconds); yield* script; }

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

  private *fight(enter: boolean): Script {
    this.beat = 'ready';
    if (enter) yield* this.arrival(); else yield* this.wait(1);
    if (this.round === 1) { yield* this.roundOne(); yield* this.crossing(2); }
    if (this.round === 2) { yield* this.roundTwo(); yield* this.crossing(3); }
    if (!this.finale) yield* this.roundThree();
    yield* this.haul();
    yield* this.hammer();
    yield* this.aftermath();
    for (;;) yield;
  }

  /** A piece of a broken skatepark by an empty road, and him on it. Nobody else yet. */
  private waiting(): void {
    this.arriving = true; this.speed = this.speedWant = 0; this.grip = 0; this.tow.on = false;
    Object.assign(this.torch.entry, { x: -62, z: -6.4, wheelie: 1, turned: 0 }); Object.assign(this.lash.entry, { x: -44, z: 0, wheelie: 0 });
    this.brute.jump(-58, -13);
    this.frame(-1.2, 3.4, 12.6, 22.5, .1);
  }

  /** They come for it: the slab is hooked on, and they are away with him. */
  private *arrival(): Script {
    const t = this.torch, l = this.lash, b = this.brute;
    this.beat = 'arrival'; this.arrived = true;
    // Heard before they are seen.
    for (let at = 0; at < 1.15; at += this.dt) { this.shake = Math.max(this.shake, .22 * ease(at / 1.1)); if (this.fx.random() < .12) this.fx.puff('dust', -11 + this.fx.random() * 22, .05, 1.5, 1, { size: .3, speed: .5, life: .5 }); yield; }
    this.frame(0, 5.5, 22.4, 40, .11, 1.9);
    const ride = (a: Actor, seconds: number, from: number, shape: (k: number) => number): Script => this.over(seconds, () => {}, k => { a.entry.x = from * (1 - shape(k)); if (this.fx.random() < .8) this.fx.puff('dust', a.bike.at.x - 3, S.road + .3, a.bike.at.z, 1, { size: 1.1, speed: 2.4, life: 1.1, vx: 3, vy: 1.2 }); });
    // Torch on one wheel behind him and round to the front; Lash up to the back of it; and the Hog.
    this.tasks.push((function* (this: UtuEncounter): Script { yield* this.both(ride(t, 1.75, -62, k => 1 - Math.pow(1 - k, 1.7)), this.over(1.75, () => {}, k => { t.entry.z = -6.4 * (1 - ease((k - .62) / .36)); t.entry.wheelie = 1 - ease((k - .5) / .3); })); t.entry.x = t.entry.z = 0; t.shove.vx = 5; yield* this.over(1, k => { t.entry.turned = k; }); }).call(this));
    yield* this.wait(.5); voice.roar('torch');
    this.tasks.push((function* (this: UtuEncounter): Script { yield* ride(l, 1.35, -44, k => 1 - Math.pow(1 - k, 2.2)); l.entry.x = 0; l.shove.vx = 4; l.shove.vt = -2; this.fx.puff('dust', -16, S.road + .3, .5, 8, { size: 1.5, speed: 5 }); }).call(this));
    b.pull = 1.05; b.abreast = true; this.rev = .8;
    yield* this.wait(1.9);
    // Down to the chain, both together...
    l.play('heave', .5); t.play('heave', .5); voice.grunt('lash');
    yield* this.wait(.34); voice.clank(.9); yield* this.over(.2, k => { this.grip = k; });
    // ...and away.
    l.play('hurl'); t.play('hurl'); this.tow.on = true; this.tow.tight = 0;
    voice.tighten(); this.rev = 1;
    yield* this.over(.2, k => { this.tow.tight = k; });
    voice.slam(.7); voice.clank(.7, .8);
    this.speed = 4; this.speedWant = 22; this.shake = .75; this.chain.shiver = 1;
    this.fx.burst('steel', S.half + .4, -.7, .4, 26, 11, { up: 4 }); this.fx.puff('dust', 0, S.road + .5, S.deep, 14, { size: 1.3, speed: 5, spread: 22 }); this.fx.burst('dirt', 0, S.road + .4, S.deep, 26, 8, { up: 5, spread: 22 });
    this.arriving = false;
    // And who they are: he turns his back on all of us, so that it can be read; then his face.
    b.play('show'); this.frame(3.9, 6.5, 13.6, 23.6, .05, 3); voice.grunt('brute');
    yield* this.wait(SHOW); voice.roar('brute'); this.shake = Math.max(this.shake, .3);
    yield* this.wait(1.2); this.frame();
    yield* this.wait(.4);
  }

  /** Between rounds: the next one is reached, and banked. */
  private *crossing(to: number): Script {
    this.beat = `crossing ${to}`; this.road.enter(to as Chapter, false);
    this.round = to; this.bankDue = true;
    // (his colours first, then his teeth: and everybody gets his breath back)
    this.brute.play('show'); voice.grunt('brute'); this.rev = 1;
    yield* this.wait(SHOW); voice.roar('brute'); this.rev = 1;
    yield* this.wait(1.45);
  }

  /** Swing the chain's run round the far side of the slab, from the floor to overhead or back. */
  private *swing(over: boolean, seconds = .7): Script {
    const mid = (LINK_HALF + OVERHEAD) / 2, radius = (OVERHEAD - LINK_HALF) / 2;
    for (const a of this.sides) a.play(over ? 'over' : 'ride');
    voice.whup(seconds * 1.4);
    for (let t = 0; t < seconds; t += this.dt) {
      const k = ease(t / seconds), phi = Math.PI * (over ? k : 1 - k);
      this.chain.level = mid - radius * Math.cos(phi); this.chain.side = -2.1 * Math.sin(phi);
      yield;
    }
    this.chain.level = over ? OVERHEAD : LINK_HALF; this.chain.side = 0; voice.clank(over ? 1.3 : .8, .45);
  }

  /** One hot wave, from the windup to the whip. */
  private *send(note: Note): Script {
    const a = this.actor(note.end), dip = note.kind === 'dip', tall = !!note.tall, windup = note.windup ?? (tall ? HEAVE : COCK);
    a.play(dip ? 'dipcock' : tall ? 'heave' : 'cock', tall ? windup : windup * RAISED); voice.windup(dip, windup); this.brute.call(a.s, dip, windup);
    if (tall) { voice.grunt(this.name(a)); yield* this.kindle('hot', windup, () => a.koala.fist[a.near]); } else yield* this.wait(windup);
    a.play(dip ? 'dipsnap' : tall ? 'hurl' : 'snap');
    const height = dip ? OVERHEAD - SAG : tall ? TALL : HUMP, width = dip ? SAG_WIDE : tall ? TALL_WIDE : HUMP_WIDE;
    const whip = (): void => { this.chain.whip(note.kind, note.end, note.speed ?? WAVE, height, width); voice.crack(dip); this.fx.burst('hot', a.s * 13.4, dip ? 4.4 : .8, .3, 14, 7); };
    whip();
    if (note.twice) { a.play('cock', PAIR); yield* this.wait(PAIR); a.play('snap'); whip(); }
  }

  /** Two hands on the chain, and what is coming already in it: orange or cyan sparks, for as long as he winds up. */
  private *kindle(kind: 'hot' | 'cold', seconds: number, fist: () => THREE.Vector3): Script {
    for (let t = 0; t < seconds; t += this.dt) { if (t > .1) { const f = fist(); this.fx.burst(kind, f.x, f.y - .2, .5, 2, 4 + 3 * t / seconds, { up: 2, life: .35 }); } yield; }
  }

  /** How far he is from an end of the chain's run. */
  private away(end: ChainEnd): number { return RUN_HALF + (end === 'l' ? 1 : -1) * this.riderPos.x; }

  /** A phrase of hot waves on the beat, and the beat is where he stands: one from the far end leaves that much sooner, one
   * from the near end that much later, so that it is the same phrase all along the slab. Done once the last has gone by. */
  private *phrase(notes: Note[]): Script {
    const due = (n: Note): number => n.at - (this.away(n.end) - RUN_HALF) / (n.speed ?? WAVE);
    const left = [...notes], sending: Partial<Record<ChainEnd, Script>> = {};
    for (let t = Math.min(...left.map(due)); left.length || sending.l || sending.r; t += this.dt) {
      for (const end of ['l', 'r'] as const) {
        const i = sending[end] ? -1 : left.findIndex(n => n.end === end);
        if (i >= 0 && due(left[i]) <= t) sending[end] = this.send(left.splice(i, 1)[0]);
        if (sending[end]?.next().done) delete sending[end];
      }
      yield;
    }
    while (this.chain.waves.some(w => w.kind !== 'cold' && (w.x - this.riderPos.x) * w.dir < 1.5)) yield;
  }

  /** A knot wound up in somebody's fists, bigger and brighter as he winds. It lies there until it is given a speed. */
  private *knot(end: ChainEnd, seconds: number, size: number, fist: () => THREE.Vector3): Script<ChainWave> {
    const wave = this.chain.whip('cold', end, 0, size, size);
    wave.wound = 0;
    yield* this.both(this.kindle('cold', seconds, fist), this.over(seconds, () => {}, k => { wave.wound = Math.min(1, k * 1.15) * (1 + .12 * Math.sin(Math.PI * Math.min(1, k * 1.15))); }));
    wave.wound = 1;
    return wave;
  }
  /** With another on its way to him, one is held back until it will be there together with that, so that one spin does for
   * both, or a good while after it: never hard on its heels. `pace`: how fast it will be thrown. */
  private *apart(wave: ChainWave, pace: number): Script {
    for (;;) {
      const x = this.riderPos.x, other = this.chain.waves.find(w => w !== wave && w.kind === 'cold' && w.speed > 0 && (x - w.x) * w.dir > 0);
      const gap = other ? Math.abs(Math.abs(x - wave.x) / pace - Math.abs(x - other.x) / other.speed) : 0;
      if (gap < .1 || gap > .75) return;
      yield;
    }
  }
  /** One that has come undone, in the hands it came to. */
  private *undo(wave: ChainWave): Script { wave.speed = 0; yield* this.over(.3, k => { wave.wound = 1 - k; }); this.chain.remove(wave); }

  /** A knot from one end, sent back and forth until the last return lands (true), or it dies unanswered. `meddled`:
   * the other one will not just watch, and puts a hot one in before it, and another behind the first return. `gentle`: it
   * is in no hurry when it gets to him, and can be looked at. */
  private *rally(end: ChainEnd, need: number, speed: number, land = true, meddled = false, gentle = false): Script<boolean> {
    const from = this.actor(end), other: ChainEnd = end === 'l' ? 'r' : 'l';
    if (meddled) {
      // (it gets to him a jump and a breath before the knot does, wherever he stands)
      const first = HEAVE + this.away(end) / speed - .8 - (COCK + this.away(other) / WAVE);
      this.tasks.push(this.later(first, this.send({ at: 0, end: other, kind: 'hump' })));
      yield* this.wait(-first);
    }
    from.play('heave', HEAVE); voice.grunt(this.name(from)); this.brute.call(from.s, false, HEAVE);
    const wave = yield* this.knot(end, HEAVE, KNOT, () => from.koala.fist[from.near]);
    yield* this.apart(wave, speed);
    from.play('hurl'); wave.speed = speed;
    voice.cold(0);
    let sent = 0, passes = 0;
    for (;;) {
      while (!wave.arrived) {
        if (gentle && wave.returns === 0) { const d = (this.riderPos.x - wave.x) * wave.dir; wave.speed = speed * (d > -1.2 ? lerp(.52, 1, clamp((d - 2.4) / 4, 0, 1)) : 1); }
        yield;
      }
      const at: ChainEnd = wave.dir > 0 ? 'r' : 'l', who = this.actor(at);
      const returned = wave.returns > sent;
      if (returned) {
        sent = wave.returns;
        if (sent >= need) {
          this.chain.remove(wave);
          if (land) this.landHit(who);
          else { who.play('wobble'); who.koala.jolt(.7); who.shove.vx += who.s * 4; voice.hit(.6); this.shake = Math.max(this.shake, .5); this.fx.burst('cold', who.s * 13.4, 2.2, .5, 24, 11, { up: 4 }); this.fx.ring('#8ff4ff', who.s * 13.6, 2.2, .8, 3.4, .3); }
          return true;
        }
      } else if (++passes >= 2) { this.tasks.push(this.undo(wave)); who.play('laugh'); voice.laugh(this.name(who)); return false; }
      // He takes it on his fist and whips it back.
      const pace = returned ? speed * (1 + .24 * sent) : speed;
      wave.speed = 0;
      who.play('caught', CAUGHT); voice.clank(1, .5);
      if (meddled && returned && sent === 1) {
        const far: ChainEnd = at === 'l' ? 'r' : 'l';
        this.tasks.push(this.later(CAUGHT + this.away(at) / pace + .62 - (.6 + this.away(far) / WAVE), this.send({ at: 0, end: far, kind: 'hump', windup: .6 })));
      }
      yield* this.wait(CAUGHT); yield* this.apart(wave, pace);
      who.play('hurl'); voice.cold(sent);
      wave.dir = -wave.dir; wave.speed = pace; wave.met = wave.struck = false; wave.arrived = false; wave.age = 0; // (it comes anew: he who stands right by that end can spin it again)
      this.fx.burst('cold', who.s * 13, 1.4, .3, 12, 8);
    }
  }

  private landHit(...who: Actor[]): void {
    this.volley = who;
    this.health = Math.max(0, this.health - 1);
    this.hitStop = .12; this.shake = Math.max(this.shake, .85);
    voice.hit();
    this.tasks.push(this.furious());
    for (const a of who) {
      a.play('hurt'); voice.yelp(this.name(a));
      this.hurt[a.end] = this.round === 1 ? 1 : 2; this.bruise(); a.koala.face.glow = .85;
      a.koala.jolt(1);
      a.shove.vx += a.s * 9; a.shove.vr += 3; a.shove.vt += 1.4;
      const f = a.koala.headAt;
      this.fx.burst('cold', f.x, f.y, 1, 34, 14, { size: .16, up: 4 });
      this.fx.ring('#c8fbff', f.x, f.y, 1.4, 4.6, .35);
    }
  }

  /** The big one, when one of his two has been hit: he takes it out on the engine. */
  private *furious(): Script {
    yield* this.wait(.45);
    if (!this.bruteIs('cruise') || this.brute.mode !== 'saddle') return;
    this.brute.play('thump'); voice.grunt('brute');
    for (const blow of [.42, .44, .43]) { yield* this.wait(blow); if (!this.bruteIs('thump')) return; const h = this.brute.hog.at; this.rev = 1; this.shake = Math.max(this.shake, .16); voice.clank(.5, .5); for (let i = 0; i < 4; i++) { this.brute.hog.point([1.1 + i * .62, 4.4, 1.5], _v); this.fx.puff('flame', _v.x - .6, _v.y + .5, _v.z, 1, { size: .7, speed: 3, life: .35, vy: 4 }); } this.fx.puff('smoke', h.x + 1, h.y + 5, h.z + 1.4, 2, { size: 1, speed: 3, life: .9, vy: 3 }); }
  }

  private *roundOne(): Script {
    let misses = 0;
    while (this.health > ROUND_HEALTH[1]) {
      const stage = MAX_HEALTH - this.health;
      let won: boolean;
      this.beat = `rope ${stage + 1}`;
      const brief = this.past.has(this.beat);
      if (stage === 0) {
        yield* this.phrase(misses % 2 || brief ? [{ at: 0, end: 'l', kind: 'hump' }, { at: 1.55, end: 'r', kind: 'hump', twice: brief }]
          : [{ at: 0, end: 'r', kind: 'hump' }, { at: 2.25, end: 'l', kind: 'hump' }, { at: 4.25, end: 'r', kind: 'hump', twice: true }]);
        won = yield* this.rally(misses % 2 ? 'l' : 'r', 1, 7.5, true, false, !brief);
      } else if (stage === 1) {
        yield* this.swing(true);
        yield* this.wait(.25);
        yield* this.phrase(misses % 2 ? [{ at: 0, end: 'r', kind: 'dip' }, { at: 1.45, end: 'l', kind: 'dip' }] : brief ? [{ at: 0, end: 'l', kind: 'dip' }, { at: 1.45, end: 'l', kind: 'dip', speed: 9.9 }, { at: 1.45, end: 'r', kind: 'dip', speed: 9.9 }]
          : [{ at: 0, end: 'l', kind: 'dip' }, { at: 1.9, end: 'r', kind: 'dip' }, { at: 3.2, end: 'l', kind: 'dip' }, { at: 4.05, end: 'l', kind: 'dip', windup: .6 }, { at: 5.1, end: 'l', kind: 'dip', speed: 9.9 }, { at: 5.1, end: 'r', kind: 'dip', speed: 9.9 }]);
        yield* this.swing(false);
        won = yield* this.rally(misses % 2 ? 'r' : 'l', 2, 8.3, true, !misses);
      } else {
        // Everything at once: and one that is thrown like a cold one, and is not.
        yield* this.phrase([{ at: 0, end: 'r', kind: 'hump', speed: 9.4 }, { at: .95, end: 'l', kind: 'hump', speed: 9.4 }, { at: 1.9, end: 'r', kind: 'hump', speed: 9.4, twice: true }, { at: 3.6, end: 'l', kind: 'hump', tall: true, speed: 9 }]);
        yield* this.swing(true, .6);
        yield* this.phrase([{ at: 0, end: 'l', kind: 'dip', speed: 9.4 }, { at: .85, end: 'r', kind: 'dip', speed: 9.4 }, { at: 2.1, end: 'l', kind: 'dip', speed: 10.3 }, { at: 2.1, end: 'r', kind: 'dip', speed: 10.3 }]);
        yield* this.swing(false, .6);
        yield* this.phrase([{ at: 0, end: 'l', kind: 'hump', speed: 9.4 }, { at: 0, end: 'r', kind: 'hump', speed: 9.4 }, { at: 1.45, end: 'r', kind: 'hump', tall: true, speed: 9 },
          { at: 2.85, end: 'l', kind: 'hump', speed: 9.4 }, { at: 3.6, end: 'r', kind: 'hump', speed: 9.4 }, { at: 4.35, end: 'l', kind: 'hump', speed: 9.4 }]);
        const [a, b] = yield* this.both(this.rally('l', 3, 7.8, false), this.rally('r', 3, 7.8, false));
        won = a && b;
        if (won) this.landHit(this.lash, this.torch);
      }
      misses = won ? 0 : misses + 1; if (won) this.past.add(this.beat);
      yield* this.wait(won ? 1.8 : .95);
    }
  }

  // ---- round two: the string -----------------------------------------------------------------------------------

  /** The string's run to a height (and a slope) over a while. */
  private *string(level: number, seconds: number, tilt = 0): Script {
    const c = this.chain, l0 = c.level, t0 = c.tilt;
    if (seconds > .3) voice.creak(seconds, level < l0);
    yield* this.over(seconds, k => { c.level = lerp(l0, level, k); c.tilt = lerp(t0, tilt, k); });
  }

  /** The chain off the floor and drawn tight between them. */
  private *draw(level: number): Script {
    const c = this.chain, l0 = c.level;
    for (const a of this.sides) a.play('taut');
    c.belly = 0; voice.tighten();
    yield* this.over(.42, k => { c.slack = 1 - Math.min(1, k * 1.5); c.side = -.8 * Math.sin(Math.PI * Math.min(1, k)); c.level = lerp(l0, level, k); });
    c.shiver = 1; this.shake = Math.max(this.shake, .25);
    this.fx.burst('steel', -11, level, 0, 10, 6); this.fx.burst('steel', 11, level, 0, 10, 6);
  }

  /** The heat runs along the string from one end of it (Torch's, whose pipes are on it) to the other. */
  private *heatUp(seconds: number, from: ChainEnd = 'r'): Script {
    const c = this.chain, s = from === 'l' ? -1 : 1;
    c.heat = 1; c.creep = 0; c.creepFrom = from; voice.windup(true, seconds);
    for (let t = 0; t < seconds; t += this.dt) { c.creep = t / seconds; if (t < seconds * .6 && this.fx.random() < .5) this.fx.puff('flame', s * 15.5, c.level + c.tilt * s, .4, 1, { size: .5, speed: 2, life: .35, vx: s * -4 }); yield; }
    c.creep = 1; c.creepFrom = 'r';
  }

  /** The string gone cold in their hands: it can be jumped on for a while. True once it has thrown him. */
  private *bowWindow(seconds: number, power: number): Script<boolean> {
    const c = this.chain, b = this.bow, l0 = c.level, t0 = c.tilt, z0 = c.side, s0 = c.slack, h0 = c.heat;
    for (const a of this.sides) a.play('dizzy');
    c.belly = 0;
    b.state = 'armed'; b.t = 0; b.power = power;
    // (the string is loosed by the rider's step, between two of these)
    const now = (): string => b.state;
    let t = 0, state = now(), gives = false;
    for (; state !== 'loosed'; state = now()) {
      const k = ease(t / .4);
      if (state === 'armed') { t += this.dt; if (t > seconds) break; }
      c.level = lerp(l0, BOW, k) + Math.sin(t * 7) * .07 * k; c.tilt = lerp(t0, 0, k); c.side = lerp(z0, -.42, k); c.slack = lerp(s0, 0, k);
      c.heat = lerp(h0, 0, Math.min(1, t / .2)); c.cold = Math.min(1, t / .25) * (.85 + .15 * Math.sin(t * 9));
      if (state === 'armed') {
        c.bow.k = Math.max(0, c.bow.k - this.dt * 6);
        // (while it waits, ripples run out from it right next to him, two at a time: come down here. The tyre shows him what
        // happens to a thing that does; and once the tyre has gone the string gives and springs back by itself, under his nose)
        const beat = (t - .45) % .85, free = this.roll === 'off' || this.roll === 'away';
        if (t > .45) {
          if (beat < this.dt) { gives = free; if (free) c.bow.x = this.riderPos.x; }
          if (beat < this.dt || (beat >= .14 && beat < .14 + this.dt)) this.fx.ring('#a8f8ff', this.riderPos.x, c.level + .05, -.42, 2.5, .6, true);
          if (gives && free) { c.bow.y = c.level - .7; c.bow.z = -.42; c.bow.k = beat < .34 ? .55 * Math.sin(Math.PI * Math.pow(beat / .34, .7)) : 0; }
        }
      }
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
    this.shake = 1; this.hitStop = .15; voice.slam(.7);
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
      const brief = this.past.has(this.beat), open = stage === 0 ? yield* this.limbo(misses, brief) : stage === 1 ? yield* this.chords(misses, brief) : yield* this.skipping(misses);
      const won = open && (yield* this.bowWindow(stage === 0 ? 6.5 : 5, stage === 2 ? 38 : 27));
      if (won) { misses = 0; this.past.add(this.beat); if (stage < 2) { yield* this.twang(); yield* this.wait(1.45); } else yield* this.pileUp(); }
      else misses++;
    }
  }

  /** Under the string: down to a crouch, over to whichever end is high, then down to a crawl with a tyre coming. */
  private *limbo(misses: number, brief: boolean): Script<boolean> {
    const c = this.chain;
    if (!misses && !brief) yield* this.spare();
    this.brute.lead = 'string';
    if (c.slack > .5) { yield* this.draw(HIGH); yield* this.wait(.36); }
    else for (const a of this.sides) a.play('taut');
    yield* this.string(HIGH, .3);
    c.side = 0;
    if (c.heat < 1) yield* this.heatUp(misses ? .6 : 1);
    if (!misses) {
      yield* this.string(CROUCH, .8); yield* this.wait(.7);
      yield* this.string(HIGH, .36); yield* this.wait(.42);
      const s = this.riderPos.x < 0 ? -1 : 1; // (his own end goes up: this once he has only to look)
      if (brief) { yield* this.string(PIVOT, 1.36, LEAN * s); yield* this.wait(.48); }
      else {
        // The first time, the heat goes out of it: it leans behind him, plain steel, and can be looked at. Then the heat
        // comes along it, from the low end up to the high one.
        yield* this.over(.36, k => { c.heat = 1 - k; c.side = -.8 * k; });
        yield* this.string(PIVOT, 1.06, LEAN * s); yield* this.wait(.24);
        yield* this.both(this.heatUp(1, s > 0 ? 'l' : 'r'), this.later(.36, this.over(.47, k => { c.side = -.8 * (1 - k); }))); yield* this.wait(.36);
      }
      // (quicker each time; and not in time, so that it has to be watched)
      // (how long it rattles, how long it takes to tip, how long it rests)
      for (const [i, [warns, tips, rests]] of (brief ? [[.52, 1.06, .36], [.45, .88, .55], [.4, .71, .36]] : [[.71, 1.3, .43], [.62, 1.14, .36], [.52, 1, .34], [.48, .88, .6], [.43, .78, .24], [.41, .72, .52], [.4, .68, .2], [.39, .66, .36]]).entries()) {
        if (i === 3 && !brief) this.tasks.push(this.stray());
        while (this.down) yield; // (bowled over by the stray: they let him get up)
        yield* this.seesaw(tips, warns); yield* this.wait(rests);
      }
      yield* this.string(HIGH, .47); yield* this.wait(.24);
    }
    while (!this.rollIs('off')) yield;
    const s = this.riderPos.x > 0 ? -1 : 1;
    this.lone = false; this.tasks.push(this.serve(s));
    yield* this.wait(.42);
    yield* this.string(CROUCH, .72);
    while (this.roll === 'thrown' || this.brute.act === 'lift') yield;
    yield* this.string(CRAWL, 1);
    while (this.roll === 'roll' && !this.down) yield;
    this.brute.lead = 'bars'; this.brute.abreast = true;
    // (missed: whoever sends it back now, late, only throws it away, for the string will not wait for it)
    if (this.roll === 'roll' || this.roll === 'away' || this.roll === 'off') { this.lone = true; this.brute.play('laugh'); voice.laugh('brute'); yield* this.string(HIGH, .3); yield* this.wait(.7); return false; }
    // (sent back: the string goes cold when it lands. If he went to meet it, it has landed already, and is about to come down)
    const met = this.roll !== 'back';
    while (this.roll === 'back') yield;
    c.shiver = 1;
    yield* this.over(met ? .12 : .3, k => { c.heat = 1 - k; c.level = lerp(CRAWL, BOW, k); });
    return true;
  }

  /** The sloping string tipped the other way. It leans further into the slope first, and rattles all along its length, over
   * his head too, louder and louder; and whoever's end is going to come down is already getting down to it, while the other
   * one gets under his. (It is a long way over from right out at the high end: the further out he is, the longer it rattles, and
   * the slower it goes.) */
  private *seesaw(seconds: number, warning: number): Script {
    const c = this.chain, t0 = c.tilt, way = Math.sign(t0), far = clamp((way * this.riderPos.x - 4) / 7, 0, 1);
    seconds += .5 * far; warning += .25 * far;
    for (const a of this.sides) a.brace = -way * a.s;
    this.tipping = true; voice.rattle(warning);
    yield* this.over(warning, k => { c.tilt = t0 * (1 + .18 * k); c.shiver = .5 + 1.1 * k; });
    c.shiver = .5; this.tipping = false;
    yield* this.string(c.level, seconds, -t0);
    for (const a of this.sides) a.brace = 0;
  }

  /** The first of the spares comes by itself, before there is a string to look out for: what it is, and what can be done
   * about it. */
  private *spare(): Script {
    this.lone = true;
    yield* this.serve(this.riderPos.x > 0 ? -1 : 1);
    while (this.roll === 'thrown' || this.roll === 'roll' || this.roll === 'back') yield;
    if (Math.abs(this.tyre.at.x) > S.half && this.tyre.v.y < 5) { this.brute.play('laugh'); voice.laugh('brute'); }
    this.brute.abreast = true; this.lone = false;
    yield* this.wait(.95);
  }

  /** Another in the middle of it, onto the end he is at: he will be gone from there by the time it lands, and back again to
   * meet it, with the string over his head. */
  private *stray(): Script {
    this.lone = true;
    yield* this.serve(this.riderPos.x < 0 ? -1 : 1);
    while (this.roll !== 'off') yield;
    this.lone = false; this.brute.abreast = true;
  }

  /** The big one picks up a spare and throws it onto the slab's end. */
  private *serve(s: number): Script {
    this.brute.claw.set(s * 11.2, 0, 0); this.brute.lane.x = s > 0 ? 7.5 : 5; this.brute.abreast = false;
    this.brute.play('lift', .71); voice.grunt('brute');
    this.roll = 'off'; this.rollT = 0;
    for (let t = 0; t < .71; t += this.dt) { this.carryTyre(t > this.dt); yield; }
    this.brute.play('lob'); voice.thrown();
    const T = .85, t = this.tyre;
    t.v.set((s * 11.2 - t.at.x) / T, (TYRE_R - t.at.y) / T + .5 * 30 * T, (0 - t.at.z) / T); t.w = -s * 6;
    this.roll = 'thrown'; this.rollT = 0;
  }
  private carryTyre(shown: boolean): void {
    const k = this.brute.koala, y = (k.fist.l.y + k.fist.r.y) / 2 + .7, x = (k.fist.l.x + k.fist.r.x) / 2, z = (k.fist.l.z + k.fist.r.z) / 2;
    if (!shown) { this.tyre.put(x, y, z); this.tyre.spent(false); } else this.tyre.at.set(x, y, z);
  }

  /** Fire knocked out of the slab at a point, to run along it this way or that: at once, or when it has gathered. */
  private ignite(x: number, dirs: readonly number[], speed: number, reach: number, wait = 0): void {
    for (const dir of dirs) this.fires.push({ x: x + dir * .9, dir, speed, left: reach - .9, wait, place: this.fx.kindled(x + dir * .9) });
    this.fx.burst('hot', x, .3, .3, 26, 12, { up: 6 }); this.fx.ring('#ffb266', x, .1, 0, 3.4, .35, true); voice.flames(reach / speed);
  }
  private stepFires(dt: number): void {
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i];
      if ((f.wait -= dt) > 0) {
        // (it licks up round the crater, higher and higher)
        const k = clamp(1 - f.wait / GATHERS, 0, 1);
        this.fx.crest(f.place, f.x - f.dir * .3 * (1 - k), f.dir, .12 + .5 * k);
        if (this.fx.random() < .5) this.fx.puff('flame', f.x - f.dir * (.2 + .5 * this.fx.random()), .2 + .3 * k, .4 - .8 * this.fx.random(), 1, { size: .3 + .35 * k, speed: .8, life: .3, vy: 2 + 3.5 * k });
        continue;
      }
      f.x += f.dir * f.speed * dt; f.left -= f.speed * dt;
      if (f.left <= 0 || Math.abs(f.x) > S.half + .2) { this.fires.splice(i, 1); continue; }
      // (a front of flame, and what it leaves behind it already going out; it burns low as it runs out)
      const burns = clamp(f.left / 2.2, .25, .85);
      this.fx.crest(f.place, f.x - f.dir * .2, f.dir, burns);
      this.fx.puff('flame', f.x - f.dir * (.7 + .5 * this.fx.random()), .3 * burns, -.2, 1, { size: .42 * burns, speed: .9, life: .28, vx: f.dir * f.speed * .3, vy: 2 * burns });
      this.fx.burst('hot', f.x, .15, .2, 2, 5, { up: 4 * burns, life: .35, vx: f.dir * 3 });
    }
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
          this.roll = 'roll'; t.at.y = TYRE_R; t.at.z = 0; t.v.set(-s * ROLLS, 0, 0); t.w = s * ROLLS / TYRE_R;
          this.shake = Math.max(this.shake, .3); this.fx.puff('dust', t.at.x, .2, 0, 6, { size: .8, speed: 4 });
          voice.bounce();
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
          voice.hit(.6); voice.bounce(.6); voice.yelp(this.name(who)); who.koala.face.glow = .5;
          if (this.lone) { this.roll = 'away'; t.v.set(s * -5, 17, -7); t.w = s * 11; break; }
          // Off his wheel, up, and down onto the string.
          const T = .95, to = s * 4.2;
          this.roll = 'drop'; this.rollT = 0; this.hops = HOPS; t.spent(true); t.v.set((to - t.at.x) / T, (BOW + TYRE_R - t.at.y) / T + .5 * 34 * T, 0); t.w = s * 9;
        }
        break;
      }
      case 'drop':
        t.update(dt, 34);
        if (t.v.y < 0 && t.at.y <= c.level + TYRE_R) {
          if (this.hops < HOPS && this.bow.state !== 'armed') { this.roll = 'away'; t.v.set(0, 11, -9); break; } // (someone else is on it)
          this.roll = 'drawn'; this.rollT = 0; t.v.set(0, 0, 0);
          if (this.bow.state === 'armed') for (const a of this.sides) { a.shove.vx -= a.s * 7; a.shove.vt += 1.5; a.koala.jolt(.5); } // (and both of them feel it)
          c.bow.x = t.at.x; c.bow.z = 0; voice.drawn();
        }
        break;
      case 'drawn': {
        if (this.hops < HOPS && this.bow.state !== 'armed') { this.roll = 'away'; t.v.set(0, 14, -9); break; }
        const q = this.rollT / .17, y = lerp(BOW, .62, Math.sin(Math.min(1, q) * Math.PI * .5));
        t.update(dt); t.at.y = y + TYRE_R; c.bow.x = t.at.x; c.bow.y = y; c.bow.k = Math.min(1, q * 2.5);
        if (q >= 1) {
          c.shiver = .8; this.fx.ring('#8ff4ff', t.at.x, .7, .3, 2.6, .3, true); voice.loose(); this.rollT = 0; t.w = -t.w || 9;
          if (--this.hops > 0) { this.roll = 'drop'; t.v.set(Math.sign(t.at.x) * -.8, this.hops > 1 ? 17 : 14, 0); }
          else { this.roll = 'away'; t.v.set(Math.sign(t.at.x) * -3, 17, -9); }
        }
        break;
      }
      case 'away': t.update(dt, 26); if (this.bow.state !== 'drawn') c.bow.k = Math.max(0, c.bow.k - dt * 9); 
        // (behind the slab it comes down on the road, and the road takes it)
        if (t.at.z < -3.4 && t.at.y < S.road + TYRE_R && t.v.y < 0) { t.at.y = S.road + TYRE_R; t.v.y *= -.5; t.v.x = -this.speed * .9; t.w = 12; this.fx.puff('dust', t.at.x, S.road + .2, t.at.z, 3, { size: .7, speed: 3, vx: -8 }); }
        if (t.at.y < S.road - 2 || t.at.y > 17 || t.at.x < -36) { this.roll = 'off'; t.away(); }
        break;
    }
  }

  /** The big one plays it: each pluck sets the whole string ringing, hot in its loops and still at the points between. */
  private *chords(misses: number, brief: boolean): Script<boolean> {
    const c = this.chain, b = this.brute;
    yield* this.draw(HIGH - .2);
    c.side = 0;
    b.lane.set(0, 0, -7.1); b.abreast = false; b.pull = 2.3; // (near enough to get a claw to it)
    yield* this.wait(.6);
    // (how long each is shown before it sounds, how long it rings, and whether he has to move for it: now and then he is
    // standing in the right place already, and it is the one who panics that burns)
    // (never less than it takes to see it, and to slide five metres. What gets shorter is the breath between two of them.)
    const run: readonly (readonly [number, number, boolean])[] = misses ? [[1.12, .7, true], [1, .52, false], [.93, .42, true], [.88, .4, true]]
      : brief ? [[1.16, .7, true], [1.02, .5, true], [.93, .38, true], [.88, .36, false], [.84, .31, true], [.81, .33, true]]
      : [[1.3, .94, true], [1.16, .7, true], [1.07, .54, true], [1, .47, false], [.95, .4, true], [.92, .36, true], [.89, .33, false], [.87, .31, true], [.85, .28, true], [.83, .26, true], [.81, .26, false], [.8, .24, true], [.79, .24, true], [.79, .33, true]];
    for (const [lead, rings, moves] of run) yield* this.chord(lead, rings, moves);
    // The last one: his claw stays in it.
    const xa = c.bow.x;
    b.claw.set(xa, c.level, 0); b.play('hook', .5); voice.bend(2, .45);
    yield* this.over(.45, k => { c.bow.k = k; c.bow.y = c.level + 1.25 * k; c.bow.z = -1.5 * k; b.claw.set(xa, c.bow.y + .45, c.bow.z - .5); });
    b.play('stuck'); c.shiver = .8; voice.clank(1.2);
    yield* this.wait(.55);
    b.play('ouch'); voice.yelp('brute'); b.koala.face.glow = .5; b.lane.set(0, 0, -13); b.abreast = true; c.bow.k = 0; c.shiver = 1.2;
    this.fx.burst('cold', xa, c.level + 1, 0, 20, 9);
    return true;
  }

  private *chord(lead: number, rings: number, moves: boolean): Script {
    const c = this.chain, b = this.brute, x = this.riderPos.x;
    const n = this.pick(x, moves);
    // (he takes hold of whichever loop is handy, the rider's own if he can)
    let xa = 0, near = 99;
    for (let k = 0; k < n; k++) { const at = -RUN_HALF + 2 * RUN_HALF * (k + .5) / n, d = Math.abs(at - x) + 1.4 * Math.abs(at - b.hog.at.x); if (d < near) { near = d; xa = at; } }
    c.ring.n = n; c.ring.amp = 0; c.ring.heat = 0; c.ring.reach = CHORD[n];
    // (four loops: smaller ones, as a string has them, and a little longer to find the places between them)
    if (n === 4) lead += .15;
    b.lane.x = xa * .84; b.claw.set(xa, c.level, 0); b.play('hook');
    c.bow.x = xa; c.bow.z = -.1; voice.bend(n, lead);
    const l0 = c.level;
    yield* this.over(lead, k => { c.level = lerp(l0, 2.62, k); c.bow.k = Math.min(1, k * 1.6); c.bow.y = c.level + 1.25 * k; c.bow.z = -1.5 * k; b.claw.set(xa, c.bow.y + .45, c.bow.z - .5); this.chainView.foresee = Math.min(1, k * 2.2); c.ring.heat = .42 * k; });
    b.play('pluck');
    c.bow.k = 0; c.ring.t = .25 / c.ring.hz; c.ring.heat = 1; this.shake = Math.max(this.shake, .3);
    this.fx.burst('hot', xa, c.level + 1, .2, 24, 10);
    voice.chord(n);
    const amp = c.ring.reach;
    for (let t = 0; t < rings; t += this.dt) { c.ring.amp = amp * Math.min(1, t / .06); this.chainView.foresee = Math.max(0, this.chainView.foresee - this.dt * 5); yield; }
    const rests = clamp(rings * .5, .17, .29);
    yield* this.over(rests, k => { c.ring.amp = amp * (1 - k); c.ring.heat = 1 - k; });
    c.ring.amp = 0; c.ring.heat = 0;
    yield* this.string(HIGH - .3, rests);
  }

  /** How many loops. To move him: the chord that swings widest where he stands, and has a still point one slide away from
   * there (a slide is a slide: it does not do two metres). If not: one that is still where he is, and he may stay. */
  private pick(x: number, moves: boolean): number {
    let n = 3, best = -9;
    for (const k of [2, 3, 4]) {
      const off = chordNodes(k).map(at => Math.abs(at - x)), near = Math.min(...off), slide = (d: number): boolean => d > 3.2 && d < 5.7;
      const v = (moves ? Math.abs(chordShape(k, x)) - (slide(near) ? 0 : off.some(slide) ? .3 : .9) : -near) - (k === this.chain.ring.n ? .3 : 0) + this.fx.random() * .1;
      if (v > best) { best = v; n = k; }
    }
    return n;
  }

  /** Sparks shaken out of the chain, all along it. */
  private shed(count: number, speed: number, up: number, life = .7, kind: 'hot' | 'steel' = 'hot'): void { const c = this.chain; for (let i = 14; i < c.samples - 12; i += 12) this.fx.burst(kind, c.x[i], c.y[i], c.z[i], count, speed, { up, life }); }

  /** How long until a rope next passes under him, let go from the top or turning (s). */
  private ropeDue(r: { phi: number; rate: number }, falls: boolean): number { return r.rate <= 0 ? 0 : falls ? Math.PI / ((1 - LET_GO) * this.rope.full) * Math.log(this.rope.full / r.rate) : (Math.PI * 2 - r.phi) / r.rate; }
  /** The rope he has to jump next, as the diagnostics have it: of two, the one that goes first, until it has been. */
  private nextRope(): Record<string, unknown> {
    const o = this.rope, two = this.first.on && !this.first.passed, r = two ? this.first : o;
    return { phi: +r.phi.toFixed(2), rate: +r.rate.toFixed(2), passes: o.passes, held: o.held, twice: two, due: +this.ropeDue(r, two || o.held).toFixed(3), ropes: this.first.on ? 2 : 1 };
  }

  /** The rope stopped at the top of its turn. They only hold it there, straining, to see whether he jumps; or they pull it
   * dead straight, bring it down on his head, and throw it up again; or (`twice`) they make two of it. */
  private *holdUp(seconds: number, low: number, twice: boolean, cold = false): Script {
    const c = this.chain, top = c.level;
    c.shiver = .4;
    if (twice) { yield* this.split(seconds, cold); return; }
    if (!low) { yield* this.wait(seconds); this.turnOn(); return; }
    const round = c.belly;
    yield* this.over(seconds, k => { c.belly = c.slack = round * (1 - k); c.level = lerp(top, OVERHEAD, k); });
    c.shiver = 1; voice.tighten();
    yield* this.string(CROUCH, .55); yield* this.wait(.47);
    if (low < CROUCH) { yield* this.string(low, .76); yield* this.wait(.53); }
    yield* this.over(.43, k => { c.belly = c.slack = k; c.level = lerp(low, top, k); });
    this.turnOn();
  }
  private turnOn(): void { for (const a of this.sides) a.play('turn'); this.brute.lead = 'clap'; }

  /** Double dutch. The big one claps, one, and there are two ropes up there, one under the other; two, and they let the
   * lower one go, and the other after it: as many ropes, as many jumps. The first time they let the fire go out of them for
   * that (`cold`). Ends as the second one is let go. */
  private *split(seconds: number, cold: boolean): Script {
    const c = this.chain, w = this.twin, f = this.first, r = this.rope, b = this.brute, one = Math.max(.05, seconds - CLAPS);
    for (const a of this.sides) a.play('dipcock', one);
    b.lead = 'clap'; if (cold) voice.quench();
    for (let t = 0, claps = 0; t < one + CLAPS + .05; t += this.dt) {
      const beat = (t - one) / CLAPS;
      b.count = beat * Math.PI * 2;
      if (cold) { c.heat = Math.max(0, 1 - t / .3); if (t < .5 && this.fx.random() < .5) { const i = 14 + Math.floor(this.fx.random() * (c.samples - 28)); this.fx.puff('steam', c.x[i], c.y[i], c.z[i], 1, { size: .7, speed: 1, life: .8, vy: 2 }); } }
      if (claps < 2 && beat >= claps) {
        claps++; voice.clap(); c.shiver = w.shiver = 1; this.shake = Math.max(this.shake, .14); this.shed(2, 4, 1, .7, cold ? 'steel' : 'hot');
        if (claps === 1) {
          Object.assign(f, { on: true, phi: Math.PI, rate: 0, held: true, apart: 0, passed: false, fire: 1 }); voice.clank(1.2, .5);
          for (const a of this.sides) a.play('dutch');
          w.still(); this.hang(); this.holdChain(); w.settle();
        }
        for (const a of this.sides) for (const h of [a.near, a.far]) { const at = a.koala.fist[h]; this.fx.burst(cold ? 'steel' : 'hot', at.x, at.y, .5, 8, 9, { up: 3, life: .45 }); }
      }
      // (they spring apart, and hang there a moment to be counted)
      if (f.on) { const q = clamp(beat / .5, 0, 1); f.apart = ease(q) + .22 * Math.sin(q * Math.PI) * (1 - q); this.hang(); }
      yield;
    }
    b.count = null; voice.whup(.7);
    this.tasks.push(this.leads(r.full));
    yield* this.wait(AFTER); voice.whup(.7);
  }
  /** The ropes as they stand at the top or on their way round: the one that goes first hangs lower until it has been. */
  private hang(): void {
    const c = this.chain, w = this.twin, f = this.first, r = this.rope, high = (phi: number, top: number): number => lerp(LINK_HALF, top, (1 - Math.cos(phi)) / 2);
    c.level = high(r.phi, ROPE_TOP + .3 * f.apart); c.side = -2.5 * Math.sin(r.phi);
    w.level = high(f.phi, ROPE_TOP - (f.passed ? 0 : 1.7 * f.apart)); w.side = -2.5 * Math.sin(f.phi);
    w.belly = c.belly; w.slack = c.slack; w.heat = c.heat * f.fire;
  }
  /** The first of the two goes: down, under him, and up behind him, where it waits for the other. */
  private *leads(full: number): Script {
    const f = this.first;
    for (let turned = 0; turned < Math.PI * 2;) {
      f.held = false; f.rate = lerp(full * LET_GO, full, Math.min(1, turned / Math.PI));
      if (turned > Math.PI) f.rate = full * lerp(1, .25, ease((turned - Math.PI * 1.35) / (Math.PI * .65)));
      const step = f.rate * this.dt, over = turned < Math.PI && turned + step >= Math.PI; turned += step;
      f.phi = (Math.PI + Math.min(turned, Math.PI * 2)) % (Math.PI * 2);
      if (over) { f.passed = true; this.slapped(this.twin.heat < HOT_BURNS); }
      if (f.passed && !over) f.fire = Math.max(0, f.fire - this.dt / .3);
      this.hang(); yield;
      if (!f.on) return;
    }
    f.phi = Math.PI; f.rate = 0;
  }
  /** The other one is up there again: one rope. */
  private join(): void { this.first.on = false; voice.clank(1.1, .35); this.turnOn(); for (const a of this.sides) { const at = a.koala.fist[a.near]; this.fx.burst('steel', at.x, at.y, .5, 6, 6, { up: 2, life: .4 }); } }
  /** A rope has just been under him. */
  private slapped(cold: boolean): void {
    this.rope.passes++;
    this.shake = Math.max(this.shake, .16);
    this.shed(1, 5, 3, .4, cold ? 'steel' : 'hot');
    this.fx.puff('dust', this.riderPos.x, .1, -.4, 4, { size: .5, spread: 14, life: .5 });
    voice.slap();
  }

  /** The two of them turn it: over his head, and under his feet, quicker each time; and now and then not. */
  private *skipping(misses: number): Script<boolean> {
    const c = this.chain, r = this.rope;
    this.turnOn(); this.brute.aside = 2.7;
    r.phi = 0; r.passes = 0; r.rate = 0; r.held = r.twice = false;
    const l0 = c.level, s0 = c.slack;
    yield* this.over(.47, k => { c.level = lerp(l0, LINK_HALF, k); c.slack = lerp(s0, 1, k); c.belly = k; });
    // (the first turn is plain steel all the way round, to be looked at, unless he has seen it already; each has its length, how
    // long it is held at the top, how low they bring it down from there, whether they make two of it up there, and whether they
    // show him that cold first. After that they need a breath, and so does he.)
    const asked = misses ? [[1.54], [1.24], [1.07], [.97, .31, CROUCH], [.95], [.76, .62, 0, 1]]
      : [[1.71], [1.36], [1.18], [1.06], [.97, .71], [.97], [.9], [.95, .31, CROUCH], [.97], [.9, .78, 0, 1, 1], [.94, .62, 0, 1], [1.46], [.95], [.9, .31, CRAWL], [.85], [.78], [.76], [.83, .29, CROUCH], [.78], [.73], [.73], [.72, .56, 0, 1]];
    for (const [i, [beat, held = 0, low = 0, twice = 0, cold = 0]] of asked.entries()) {
      const lights = !i ? misses && 2.6 : i === 1 && !misses || asked[i - 1][4] && !cold ? .9 : 0; // (how far round it is when it takes fire)
      let rate = Math.PI * 2 / beat;
      let from = i ? r.rate : 0, since = 0, stopped = false, warned = false;
      for (let turned = 0; turned < Math.PI * 2;) {
        if (held && !stopped && turned >= Math.PI) {
          r.rate = 0; r.held = stopped = true; r.twice = !!twice; since = turned;
          if (twice) rate = Math.PI * 2 / DUTCH;
          from = rate * LET_GO; r.full = rate;
          yield* this.holdUp(held, low, !!twice, !!cold);
          continue;
        }
        // (let go from up there, it falls: slowly at first)
        r.rate = lerp(from, rate, Math.min(1, stopped ? (turned - since) / Math.PI : (turned - since) / 1.2 + .25));
        // (it has to lose its way to stop up there, and that can be seen, and heard, from the moment it leaves the floor.
        // Arms up and wide: it only stops, and what comes down is the rope. Hauled at from both ends, and straightening as it
        // goes up: what comes down is the string)
        if (held && !stopped) {
          if (!warned && turned > .3) { warned = true; voice.creak(.5, false); if (low) this.brute.lead = 'string'; for (const a of this.sides) a.play(low ? 'taut' : 'over'); }
          if (low) c.belly = c.slack = 1 - .72 * ease((turned - .3) / 2.5);
          r.rate *= lerp(1, .3, ease((turned - .25) / 1.9));
        }
        const step = Math.min(r.rate * this.dt, Math.PI * 2 - turned + 1e-6);
        const down = r.phi < 4.1; turned += step; r.phi = (r.phi + step) % (Math.PI * 2); if (down && r.phi >= 4.1) voice.whup(beat);
        if (this.first.on && this.first.passed && r.phi > 2.8 && r.phi < 4) this.join();
        if (lights) c.heat = ease((turned - lights) / 1.6);
        this.hang(); yield;
      }
      r.phi = 0; r.held = r.twice = false;
      this.slapped(c.heat < HOT_BURNS);
    }
    // Round once more by itself, and they have had enough.
    for (let turned = 0; turned < Math.PI;) { const step = r.rate * .8 * this.dt; turned += step; r.phi = Math.min(Math.PI, turned); if (this.first.on && r.phi > 2.8) this.join(); c.heat = 1 - turned / Math.PI; this.hang(); yield; }
    this.first.on = false;
    r.rate = 0; this.brute.lead = 'bars'; this.brute.aside = 0;
    return true;
  }

  /** The last twang: it pulls the two of them clean off the road, and into each other. */
  private *pileUp(): Script {
    const c = this.chain;
    this.bow.state = 'off';
    this.health = ROUND_HEALTH[2];
    this.hitStop = .16; this.shake = 1; this.tow.on = false; voice.slam(1); voice.yelp('lash'); voice.yelp('torch');
    this.brute.lane.set(-5.5, 0, -18); this.brute.abreast = false; this.brute.pull = 1.9;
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
    // Together, and all of it in one tangle.
    this.snagged = true;
    this.hitStop = .2; this.slow = .42; this.shake = 1;
    const x = (this.torch.loose.bike.x + this.lash.loose.bike.x) / 2, y = this.torch.loose.bike.y + 2.4;
    this.fx.ring('#fff3c8', x, y, 1, 9, .5); this.fx.ring('#8ff4ff', x, y, 1.2, 6, .4);
    this.fx.burst('hot', x, y, .5, 60, 20, { size: .2, up: 6, life: 1.1 }); this.fx.burst('steel', x, y, .5, 40, 17, { up: 6, life: 1 });
    this.fx.puff('flame', x, y, .4, 16, { size: 1.6, speed: 8, life: .7, spread: 2 }); this.fx.puff('smoke', x, y + .5, 0, 12, { size: 1.8, speed: 5, life: 1.6, spread: 2 });
    voice.hit(1.2); voice.nitro(); this.hurt.l = this.hurt.r = 3; this.bruise();
    for (const a of this.sides) {
      const o = a.loose;
      a.koala.face.glow = .85; o.apart = true; a.koala.jolt(1.5);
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

  // ---- round three: the big one, and the flail -----------------------------------------------------------------

  private *roundThree(): Script {
    const seen = this.past.has('hogs');
    this.hold = 'away'; this.chain.still(); this.chain.settle();
    if (seen) { this.speedWant = 26; this.brute.hog.lame = 2; }
    else { yield* this.overTheTop(); this.past.add('hogs'); }
    yield* this.flail(seen);
    yield* this.blowUp();
  }

  /** He drives over the top of it, with a bottle slung under him. When that has gone he backs over it again, and stops
   * on top of him to have a look; and there is another bottle, at the other end of it. */
  private *overTheTop(): Script {
    const b = this.brute, tr = b.track;
    this.speedWant = 26;
    // First he draws up beside the slab and shows it, side on: what is slung under it, and how the whole flat of it lights
    // up from below, at the height of a man's head.
    b.mode = 'saddle'; b.pull = 1.5; b.lane.set(4.5, 0, -8); b.abreast = false;
    const slings = (): void => { this.bottle.at.set(b.hog.at.x + .5, 1.04 + Math.sin(this.time * 13) * .03, b.hog.at.z - .55); };
    yield* this.wait(1.1);
    b.play('charge'); this.rev = 1; voice.pipes(.9); this.bottle.put(b.hog.at.x + .5, 1.04, b.hog.at.z - .55);
    yield* this.over(.5, k => {
      b.hog.sizzle = k; slings();
      this.fx.puff('flame', b.hog.at.x + lerp(-4.6, 4.6, k), 1.35, b.hog.at.z + 2, 2, { size: .5, speed: 1.5, life: .3, vx: -6 });
    });
    voice.flames(.9); this.shake = Math.max(this.shake, .25);
    yield* this.over(.7, slings);
    // Then he drops back, and in behind it.
    b.pull = 1.25; b.lane.set(-OFF - 5, 0, -8);
    while (b.hog.at.x > -OFF + 1) { slings(); yield; }
    let dir = 1;
    for (let pass = 0, blown = 0; blown < 2; pass++, dir = -dir) {
      const parks = blown === 1, hang = parks ? -dir * SLUNG : .5;
      this.beat = `hog ${blown + 1}`; this.burst = false;
      // Lined up behind it (or in front), his nose in the frame: twice on the throttle, and each time it lets him roll a
      // little further in, until one can see under him; but never up against a man who stands at that end.
      const wait = -dir * 20.8; let rolls = 0;
      this.backing = dir < 0;
      tr.on = true; tr.x = -dir * (OFF + 6); tr.y = 0; tr.z = 0; tr.pitch = 0;
      this.bottle.put(tr.x + hang, 1, -.55);
      b.hog.ghost = 1; b.play('charge');
      this.frame(0, 4.9, 20.5, 38, .07);
      const slung = (): void => { if (dir < 0 && !this.burst && !this.parked) { this.beep -= this.dt; if (this.beep <= 0) { this.beep = .44; voice.reverse(); } } this.bottle.at.set(tr.x + hang, 1.04 + Math.sin(this.time * 13) * .03, -.55); this.bottle.turn = Math.sin(this.time * 9) * .08; this.bottle.pulse(this.time); };
      const x0 = tr.x; let spat = !(parks && dir < 0);
      yield* this.over(.9, k => { tr.x = lerp(x0, wait, k); b.hog.sizzle = Math.max(b.hog.sizzle, k); slung(); });
      rolls = clamp((dir * (this.riderPos.x - wait) - HULL - 6.5) / 2, 0, 1.3);
      for (let rev = 0; rev < 2; rev++) {
        this.fx.puff('smoke', tr.x - dir * 5, S.road + 1.2, 2.5, 5, { size: 1.4, speed: 4, vx: -dir * 6 });
        this.shake = Math.max(this.shake, .3);
        this.rev = .8 + rev * .2;
        // (his pipes are at the back, and that is what is coming: flame in them, before they spit it)
        if (!spat) { const tail = tr.x + dir * HULL; for (let k = 0; k < 4; k++) this.fx.puff('flame', tail + dir * k * .5, 1.7 - k * .12, .9, 2, { size: .5 + .3 * rev, speed: 1.5, life: .35, vx: dir * (5 + 4 * rev) }); voice.pipes(.5 + .3 * rev); }
        yield* this.over(pass ? .43 : .54, k => { tr.pitch = dir * .05 * Math.sin(Math.PI * k); tr.x = wait + dir * (rolls * (rev + k) - .5 * Math.sin(Math.PI * k)); slung(); });
      }
      this.over_ = true;
      let v = 2.8, brakes = false, stood = 0, dive = 0, idles = 0;
      const top = Math.min(10.8, 8.5 + pass * .9), pull = 13;
      while (dir * tr.x < OFF && !this.burst) {
        // Backing up, his pipes come first: they spit fire along the slab ahead of him. Over it, and then down.
        const tail = tr.x + dir * HULL, still = dir * (this.riderPos.x - tail);
        if (!spat && still < 18) {
          spat = true; voice.backfire(); this.rev = 1; this.shake = Math.max(this.shake, .4);
          const from = clamp(tail, -S.half - .1, S.half + .1), gap = Math.abs(this.riderPos.x - from);
          for (let k = 0; k < 5; k++) this.fx.puff('flame', lerp(tail, from, k / 4), lerp(1.5, .5, k / 4), .4, 2, { size: 1, speed: 2, life: .4, vx: dir * 12 });
          const speed = clamp(gap / .74, 7, 21);
          this.ignite(from, [dir], speed, gap + 5, Math.max(0, .74 - (gap - .9) / speed)); // (as long for someone close by as for anyone)
          // (and he gives it time to get there: for someone close to him, that much longer before he comes on)
          idles = Math.max(0, (18 - still) / 9);
        }
        if (idles > 0) { idles -= this.dt; v = 1.5; }
        if (parks && stood < PARKED) {
          // On to the brakes, so that the middle of it stops over him.
          if (!brakes && dir * (clamp(this.riderPos.x, -7.5, 7.5) - tr.x) < v * v / 52) { brakes = true; voice.squeal(); }
          if (brakes) {
            v = Math.max(0, v - 26 * this.dt);
            if (v > 0) this.fx.puff('smoke', tr.x - dir * 4 + this.fx.random() * 2, S.road + .5, -5, 1, { size: 1.5, speed: 3, life: .9, vx: dir * 5 });
            else {
              if (!this.parked) { this.parked = true; b.play('peek'); dive = 1; voice.puzzled(); this.shake = Math.max(this.shake, .4); this.lightning(tr.x); }
              stood += this.dt;
              if (stood > PARKED - .6 && b.act === 'peek') { b.play('charge'); this.rev = 1; this.fx.puff('smoke', tr.x - dir * 5, S.road + 1.2, 2.5, 6, { size: 1.4, speed: 4, vx: -dir * 6 }); }
            }
          } else v = Math.min(top, v + pull * this.dt);
        } else { this.parked = false; v = Math.min(top, v + pull * this.dt); }
        dive = Math.max(0, dive - this.dt * 1.1);
        tr.x += dir * v * this.dt; tr.pitch = dir * (.012 - .05 * dive * Math.cos(dive * 14)); slung();
        this.shake = Math.max(this.shake, this.parked ? .05 : .14);
        yield;
      }
      this.over_ = this.parked = false;
      if (!this.burst) continue;
      b.hog.sizzle = 0;
      // Up from underneath: the whole thing jumps, and comes down lame.
      blown++; b.hog.lame = blown;
      this.health = Math.max(0, this.health - 1); this.hitStop = .15; this.shake = 1;
      b.play('hurt'); b.koala.jolt(1.4); this.wound(1); this.rev = 1;
      // (thrown far enough for that wheel to come down well clear of him, wherever under it he was)
      const x = tr.x, away = Math.max(Math.max(11, v) + 3, (dir * (this.riderPos.x - x) + 3.9 + 7.3) / .68);
      let landed = false;
      for (let t = 0; dir * tr.x < OFF + 8; t += this.dt) {
        const up = Math.max(0, 1 - Math.pow((t - .36) / .36, 2));
        tr.y = 2.9 * up; tr.pitch = dir * (.22 * Math.sin(Math.min(1, t / .72) * Math.PI) + .02); tr.x += dir * away * this.dt;
        // (what goes up is his own bottle, and that is cold: the only thing here that burns is what he knocks out of the slab)
        if (t < .1) this.fx.puff('frost', x + this.fx.random() * 6 - 3, 1.7, -.8, 3, { size: 1.2, speed: 6, life: .6 });
        this.fx.puff('smoke', tr.x - dir * 3, S.road + 5.5 + tr.y, -1, 1, { size: 1.5, speed: 2, life: 1.2, vx: -8 });
        if (!landed && t > .68) {
          // It lands on the wheel nearest to him, all of it, and knocks the fire out of the slab.
          landed = true; voice.slam(.9);
          const wheel = tr.x - dir * 3.9;
          this.shake = Math.max(this.shake, .7); this.fx.puff('dust', tr.x, S.road + .3, -4.5, 16, { size: 1.6, speed: 6 });
          const fire = dir * Math.max(dir * wheel, dir * this.riderPos.x + 5.3); // (nor does it break out at his feet, if he has run after it)
          if (Math.abs(fire) < S.half) this.ignite(fire, [-dir], 9, 12);
        }
        yield;
      }
    }
    b.hog.ghost = b.hog.sizzle = 0;
    // Round to the front of it, by the far lane if he has to.
    tr.on = false; tr.y = tr.pitch = 0;
    this.frame();
    if (b.hog.at.x < 0) { b.jump(-OFF - 4, -14); b.lane.set(OFF + 8, 0, -14); b.pull = 1; while (b.hog.at.x < OFF - 3) yield; }
  }

  /** On the Hog's tail, ahead of the slab, with the wreck of two motorbikes on the end of the chain. */
  private *flail(seen = false): Script {
    const b = this.brute, ball = this.ball;
    this.frame(.5, 5.9, 23.4, 41.5, .11);
    b.jump(OFF + 6, 0); b.mode = 'tail'; b.play('cruise'); b.pull = 1; b.lane.set(22, 0, 0);
    // The chain goes off the slab to him.
    this.beat = 'flail';
    yield* this.wait(seen ? .3 : .9);
    const f = b.koala.fist.l;
    ball.put(f.x - .6, f.y - 2.4, .1); ball.heat = 0; ball.cold = 0; this.flailing = 'held'; this.hold = 'flail'; this.chain.heat = this.chain.cold = 0;
    this.fx.puff('dust', 13, 0, 0, 6, { size: 1, speed: 4 }); this.tow.on = true; this.tow.tight = 1; voice.clank(.7, .9);
    b.play('roar'); voice.roar('brute'); this.lightning(12);
    yield* this.dangle(seen ? .95 : 1.75, 1);
    for (let misses = 0; ; misses++) {
      this.beat = `flail ${misses + 1}`;
      // (how quick; what lines; how much quicker each is than the one before it: the last time he works himself up; and how
      // long it hangs there first)
      const casts: [number, readonly number[], number?, number?][] = misses ? [[.95, [LOW, OVER, LOW, OVER]]] : [[.92, [LOW, LOW], 0, .44], [1.08, [OVER, LOW, OVER, OVER]], [1.19, [LOW, OVER, LOW, LOW, OVER, LOW, OVER, OVER], .03]];
      for (const [quick, lines, gain, hangs] of seen && !misses ? casts.slice(1) : casts) yield* this.cast(quick, lines, gain, hangs);
      // One; then two in a breath; and the one that sticks.
      for (const [aim, speed] of misses ? [[.95, 9.4]] : [[1.05, 9], [.93, 9.8], [.83, 10.2], [.79, 11], [.75, 11.5]]) yield* this.slam(false, speed, aim);
      yield* this.slam(true, 10.2);
      if (this.flailIs('back') && (yield* this.faceful(misses))) return;
      yield* this.dangle(.6, 1);
    }
  }

  /** (These can change between two steps of a script.) */
  private bruteIs(act: BruteActor['act']): boolean { return this.brute.act === act; }
  private flailIs(state: UtuEncounter['flailing']): boolean { return this.flailing === state; }
  private rollIs(state: UtuEncounter['roll']): boolean { return this.roll === state; }

  /** The weight hangs from his fist and swings. */
  private *dangle(seconds: number, heat: number): Script {
    const ball = this.ball, f = this.brute.koala.fist.l, from = ball.at.clone(), h0 = ball.heat, c0 = ball.cold;
    this.flailing = 'held';
    for (let t = 0; t < seconds; t += this.dt) {
      const k = ease(t / .4), a = Math.sin(this.time * 3.4) * .35;
      ball.at.set(lerp(from.x, f.x + 2.6 * Math.sin(a), k), lerp(from.y, f.y - 2.6 * Math.cos(a), k), .1); ball.heat = lerp(h0, heat, ease(t / Math.max(.3, seconds * .8))); ball.cold = lerp(c0, 0, k); ball.turn += this.dt * a * 2;
      yield;
    }
  }

  /** From where it is to somewhere else, and his fist after it. `bend` bows the line upward. */
  private *carry(seconds: number, x: number, y: number, shape: 'even' | 'both' | 'in' | 'out' = 'both', bend = 0): Script {
    const at = this.ball.at, x0 = at.x, y0 = at.y;
    for (let t = this.dt; ; t += this.dt) {
      const u = Math.min(1, t / seconds), k = shape === 'even' ? u : shape === 'in' ? u * u : shape === 'out' ? 1 - (1 - u) * (1 - u) : ease(u);
      at.set(lerp(x0, x, k), lerp(y0, y, k) + bend * 4 * u * (1 - u), 0); this.brute.claw.copy(at); this.ball.turn -= (x - x0) / seconds * this.dt / BALL_R;
      yield;
      if (u >= 1) return;
    }
  }

  /** Out along the slab on one line, back along it on the next, and so on for as many as he has a mind to. */
  private *cast(quick: number, lines: readonly number[], gain = 0, hangs = .3): Script {
    const b = this.brute, ball = this.ball, at = ball.at, hx = 15.8, hy = 10.2, r = 3.4;
    // Round and round over his shoulder.
    b.claw.copy(at); b.play('swing'); this.flailing = 'held';
    const a0 = Math.atan2(at.y - hy, at.x - hx), r0 = Math.hypot(at.x - hx, at.y - hy), turns = Math.PI * 2 * 1.25;
    const span = .74 / quick;
    let whoosh = 0;
    for (let t = 0; t < span; t += this.dt) {
      if (t >= whoosh * span * .42) { voice.swing(whoosh, quick); whoosh++; }
      const k = t / span, a = a0 - turns * k * (.6 + .4 * k), rr = lerp(r0, r, ease(k * 2));
      at.set(hx + Math.cos(a) * rr, hy + Math.sin(a) * rr, .2); b.claw.copy(at); ball.turn += this.dt * 9; ball.heat = Math.max(ball.heat, ease(k * 3));
      yield;
    }
    // Down to the line it will take, and a breath there: that is the warning.
    b.play('cast'); this.flailing = 'tell'; voice.ready(lines[0] > 2); ball.pass = lines[0] > 2 ? -1 : 1;
    yield* this.carry(.26 / quick, 12.6, lines[0], 'both');
    const legs = (i: number): number => (i % 2 ? 1.02 : 1.12) / (quick * (1 + gain * i));
    yield* this.poise(1, hangs / quick, 24.9 / legs(0));
    for (const [i, line] of lines.entries()) {
      const out = i % 2 === 0, side = out ? -1 : 1, span = legs(i);
      this.flailing = 'mow'; if (out) b.play('tow'); voice.mow(line > 2, span);
      yield* this.trail(span, side * 12.3, line);
      if (i === lines.length - 1) break;
      // At the end of it, it goes straight up or down to the line it will take next, his fist with it, and hangs there. (For
      // as long however quick he is about it, and longest out there at the end of its chain: that much there always is to
      // go by.)
      const next = lines[i + 1], turn = out ? .27 : .25, hang = out ? .31 : .26; ball.pass = next > 2 ? -1 : 1; b.play('cast'); this.sag = out ? 1.2 : 0;
      yield* this.carry(turn, side * 13.1, line === next ? line + (line > 2 ? .3 : .12) : lerp(line, next, .8), 'out');
      yield* this.carry(turn, side * 12.6, next, 'both'); voice.ready(next > 2);
      yield* this.poise(side, hang, 24.9 / legs(i + 1));
    }
    this.flailing = 'held'; ball.pass = 0;
  }
  /** It hangs on its line at one end of the slab, draws back a little and flares up, and then it comes, at that pace: the
   * same sign at the far end of its chain as in front of him; and from out there it does not come before he has reached
   * for it and the slack has gone out of the chain with a snap. Someone who stands nearer to it than the middle of the
   * slab is, has as long to see all this as he would have there: the beat is where he stands, as it is with the waves. */
  private *poise(side: number, seconds: number, pace: number): Script {
    const b = this.brute, at = this.ball.at, x0 = at.x, long = seconds + Math.max(0, 12.6 - Math.abs(side * 12.6 - this.riderPos.x)) / pace;
    this.fx.burst('hot', at.x, at.y, 0, 14, 7); this.fx.ring('#ffb266', at.x, at.y, .4, 2.7, .3); this.pace = pace;
    for (this.poised = long; this.poised > 0; this.poised -= this.dt) {
      const k = 1 - this.poised / long;
      if (side < 0 && this.poised < .16 && this.sag > 0) { this.sag = 0; b.play('tug'); voice.clank(1.4, .4); }
      at.x = x0 + side * .6 * ease(k); b.claw.copy(at);
      this.fx.burst('hot', at.x, at.y, .3, 3, 4 + 5 * k, { up: 2, life: .4 });
      this.fx.puff('flame', at.x + side * .3, at.y + .3, .4, 1, { size: .3 + .35 * k, speed: 2.4, life: .24, vx: side * 3, vy: 3 + 3 * k, spread: 1.3 });
      yield;
    }
    this.poised = 0;
  }
  /** Along the slab, throwing sparks off it if it is down there. */
  private *trail(seconds: number, x: number, y: number): Script {
    const run = this.carry(seconds, x, y, 'even');
    while (!run.next().done) {
      if (y < 1.2) { this.fx.burst('hot', this.ball.at.x, .1, 0, 3, 8, { up: 5, life: .4 }); this.shake = Math.max(this.shake, .16); } else if (this.fx.random() < .5) this.fx.burst('hot', this.ball.at.x, y, 0, 1, 3, { life: .4 });
      yield;
    }
  }

  /** Up over his head, after him, and down: `aim` seconds up there, following him for all but the last third of one. The
   * last one stays where it lands. */
  private *slam(stays: boolean, speed: number, aim = 1.15): Script {
    const b = this.brute, ball = this.ball, at = ball.at;
    b.claw.copy(at); b.play('swing'); this.flailing = 'aim'; voice.swing(2, .8); voice.grunt('brute');
    const x0 = at.x, y0 = at.y;
    let x = clamp(this.riderPos.x, -10.6, 10.6);
    const up = aim * .59;
    for (let t = 0; t < aim; t += this.dt) {
      this.locks = aim - .31 - t;
      if (this.locks > 0) x = clamp(this.riderPos.x + clamp(this.riderVel.x * .1, -1, 1), -10.6, 10.6);
      const k = ease(t / up);
      at.set(lerp(at.x, lerp(x0, x, k), t < up ? 1 : .2), lerp(y0, 9.2, k) + 2.4 * Math.sin(Math.PI * Math.min(1, t / up)), 0); b.claw.copy(at); ball.turn += this.dt * 10;
      this.road.mark(x, ease(t / aim / .82));
      yield;
    }
    this.flailing = 'slam'; b.play('cast'); voice.swing(4, 1.6);
    yield* this.carry(.17, x, BALL_R - .12, 'in');
    this.road.mark(x, 0);
    this.shake = Math.max(this.shake, .75);
    this.fx.burst('dirt', x, .2, 0, 22, 10, { up: 8 }); this.fx.puff('dust', x, .2, 0, 9, { size: 1.1, speed: 7 });
    voice.slam(1); if (stays) this.lightning(x);
    // What was in it runs out along the slab, both ways.
    this.ignite(x, [-1, 1], speed, BURNT, GATHERS);
    this.flailing = 'stuck';
    if (!stays) {
      // He hauls it home, along the slab: whoever ran his way has it coming up behind him, and its fire with it.
      const span = (12.6 - x) / HOME;
      yield* this.wait(.34); b.play('tug'); yield* this.wait(.26); this.flailing = 'mow'; voice.mow(false, span); ball.pass = 1;
      yield* this.trail(span, 12.6, LOW);
      this.flailing = 'held'; ball.pass = 0;
      return;
    }
    // Stuck fast; and out of heat.
    ball.at.y = BALL_R - .32; b.play('tug'); voice.quench();
    for (let t = 0; t < 3.7 && this.flailIs('stuck'); t += this.dt) {
      const k = ease((t - .2) / .4);
      ball.heat = 1 - k; ball.cold = k * (.85 + .15 * Math.sin(this.time * 9)); ball.at.x = x + (t > 2.8 ? Math.sin(this.time * 50) * .05 : 0);
      if (t < .7 && this.fx.random() < .5) this.fx.puff('steam', x, 1.2, 0, 1, { size: .8, speed: 2.5, life: .8, vy: 3 });
      yield;
    }
    if (this.flailIs('back')) return;
    this.flailing = 'held'; ball.cold = 0; ball.heat = 1;
    this.fx.burst('dirt', x, .2, 0, 14, 8, { up: 6 }); b.play('laugh'); voice.laugh('brute');
    yield* this.carry(.4, 13, 6, 'both', 2);
  }

  /** Back where it came from: into his face; and his head comes down over the slab's end. True once it has been jumped on. */
  private *faceful(misses: number): Script<boolean> {
    const b = this.brute, ball = this.ball, k = b.koala;
    ball.heat = 0; ball.cold = 1;
    yield* this.carry(.3, k.headAt.x - 1.4, k.headAt.y - .3, 'even', .6);
    this.hitStop = .14; this.shake = 1;
    this.fx.burst('cold', ball.at.x, ball.at.y, .5, 40, 15, { size: .15, up: 4 }); this.fx.burst('steel', ball.at.x, ball.at.y, .5, 24, 14); this.fx.ring('#c8fbff', ball.at.x, ball.at.y, 1, 5, .35);
    voice.hit(1.2); voice.yelp('brute'); k.face.glow = .85;
    k.jolt(1.6); b.play('bonk'); this.beat = 'bared';
    this.lump.put(k.crown.x, k.crown.y, 0);
    const x0 = ball.at.x, y0 = ball.at.y;
    this.stomped = false; b.droop = Math.min(1, misses / 2);
    const last = 7 + Math.min(3, misses);
    let won = false, birds = .5, rings = .75, down = false;
    for (let t = 0; t < last; t += this.dt) {
      const u = Math.min(1, t / .8);
      if (t > birds) { birds += 1.35; voice.dizzy(); }
      ball.at.set(lerp(x0, 19.5, u), lerp(y0, S.road + 1, u * u) + 3 * 4 * u * (1 - u) * .5, -3 * u); ball.cold = Math.max(0, 1 - t * 2); ball.turn -= this.dt * 6 * (1 - u);
      this.bared = t > .42 && !this.stomped; this.lump.grow(ease((t - .2) / .3) * 1.3 * (1 + .1 * Math.sin(this.time * 9)), Math.sin(this.time * 9));
      // (his chin comes down on the concrete, and the whole slab jumps)
      if (!down && (k.headAt.y < CHIN + .5 || t > .6)) { down = true; this.shake = Math.max(this.shake, .8); voice.slam(.75); this.fx.puff('dust', k.headAt.x - .8, .15, .6, 12, { size: 1, speed: 7, life: .7, spread: 3 }); this.fx.ring('#e9dcc6', k.headAt.x - .8, .12, .6, 4.6, .35, true); }
      // (rings coming in on the top of it, from above: here)
      if (t > rings) { rings += .62; this.fx.ring('#8ff4ff', this.lump.at.x - Math.sin(this.lump.turn) * .8, this.lump.top + .15, .4, 2.6, .55, true); }
      if (this.stomped) { won = true; break; }
      yield;
    }
    this.bared = false;
    this.lump.away();
    if (won) return true;
    b.play('laugh'); voice.laugh('brute');
    return false;
  }

  /** The Hog has had enough. It goes up, and he goes over: off the front of the slab, and down on his heels behind it. */
  private *blowUp(): Script {
    const b = this.brute, k = b.koala, o = b.self, ball = this.ball, tr = b.track, h = b.hog.at;
    this.health = 1; this.beat = 'blow up';
    b.play('stomped'); k.jolt(2); this.wound(2); this.rev = 1;
    tr.on = true; tr.x = h.x; tr.y = 0; tr.z = 0; tr.pitch = 0;
    for (let t = 0; t < .7; t += this.dt) {
      tr.x += Math.sin(this.time * 60) * .06; if (this.fx.random() < .5) this.fx.puff('flame', h.x - 3 + this.fx.random() * 5, .8, 1.5, 1, { size: 1 + t, speed: 3 });
      yield;
    }
    this.frame(-1, 7.4, 27.5, 47, .11, 3);
    this.hitStop = .16; this.slow = .55; this.shake = 1; this.tow.on = false; voice.blast(); voice.yelp('brute');
    this.road.enter(4, false); // (and it blows the storm away)
    this.fx.ring('#fff3c8', h.x - 2, 2, 1, 14, .6); this.fx.burst('hot', h.x - 2, 2, 0, 80, 24, { size: .22, up: 8, life: 1.3 }); this.fx.burst('steel', h.x - 2, 2, 0, 50, 20, { up: 9, life: 1.2 });
    this.fx.puff('flame', h.x - 2, 2, 0, 26, { size: 2.6, speed: 12, life: .9, spread: 4 }); this.fx.puff('smoke', h.x - 1, 3, -1, 18, { size: 2.8, speed: 7, life: 2, spread: 4 });
    // The weight goes one way and wedges in the slab's end; he goes the other, with the chain still in his fists.
    const bx = ball.at.x, by = ball.at.y, bz = ball.at.z, from = k.pose.hips.clone(), T = 1.35;
    b.mode = 'air'; o.at.copy(from); o.yaw = -1.3; o.pitch = 0; o.roll = 0; b.tethered = false;
    this.hold = 'flail'; this.flailing = 'wedged';
    for (let t = 0; t < T; t += this.dt) {
      const u = t / T, v = Math.min(1, t / .55);
      ball.at.set(lerp(bx, 12.9, v), lerp(by, .8, v) + 5 * 4 * v * (1 - v), lerp(bz, .2, v)); ball.heat = Math.max(0, 1 - v * 2); ball.cold = 0; ball.turn += this.dt * 8 * (1 - v);
      if (v >= 1 && t - this.dt < .55) { this.shake = Math.max(this.shake, .6); this.fx.burst('steel', 12.6, .8, .4, 26, 12); this.fx.puff('dust', 12.6, .4, .4, 6, { size: 1, speed: 5 }); voice.slam(.6); voice.clank(.6, .9); }
      o.at.set(lerp(from.x, -18.5, u), lerp(from.y, S.road + 3.4, u) + 10.5 * 4 * u * (1 - u), 0); o.roll = -u * Math.PI * 2; o.yaw = lerp(-1.3, 1.28, ease(u));
      tr.x += 6 * this.dt; tr.y = 9 * 4 * u * (1 - u) * .5 - 3 * u; tr.z = -30 * u; tr.pitch = u * 5;
      if (u < .8) this.fx.puff('smoke', h.x, h.y + 2, h.z, 1, { size: 2.4, speed: 2, life: 1.3 });
      if (t > .35) this.slow = Math.min(1, this.slow + this.dt * 1.4);
      yield;
    }
    this.slow = 1; tr.on = false;
    this.behind(-18.5);
    this.shake = 1; this.fx.puff('dust', -18, S.road + .4, 0, 14, { size: 2, speed: 9 }); this.fx.burst('steel', -17, S.road + .4, 0, 40, 14, { up: 5 });
    this.fx.puff('dust', 12, .1, 0, 6, { size: .7, spread: 20 });
    voice.slam(1.1); voice.roar('brute');
    this.finale = true; this.bankDue = true;
  }

  /** On his heels behind the slab, at the end of a chain whose other end is wedged fast in the front of it. */
  private behind(x: number): void {
    const b = this.brute;
    b.mode = 'ski'; b.play('roar'); b.self.at.set(x, S.road + 3.3, 0); b.tethered = false;
    b.hog.root.visible = false; b.hog.ghost = 0;
    this.ball.put(12.9, .8, .2); this.ball.heat = this.ball.cold = 0; this.flailing = 'wedged';
    this.hold = 'haul'; this.chain.level = LINK_HALF; this.chain.slack = 1; this.chain.side = 0; this.chain.heat = this.chain.cold = 0;
    this.frame(-3.4, 5.7, 24.5, 44, .11);
    this.speedWant = 30;
  }

  // ---- the finale: the haul, and the hammer throw --------------------------------------------------------------

  /** He hauls himself in along the chain, hand over hand, whipping it as he comes. Every wave that is sent back takes
   * him back with it; and the third takes him off his feet. */
  private *haul(): Script {
    const b = this.brute, at = b.self.at;
    this.beat = 'haul';
    yield* this.wait(2);
    let back = 0, tries = 0;
    for (;;) {
      this.beat = `haul ${back + 1}`;
      // (how long after the last one he winds up for it, and for how long; how fast it runs; whether it is one of his big ones)
      const notes = back === 0 ? [[0, .74, 9.6, 0], [.32, .74, 9.6, 0], [0, PAIR, 9.6, 0], [.33, .74, 9.6, 0]] : back === 1 ? [[0, .64, 10.5, 0], [0, PAIR, 10.5, 0], [.41, .64, 10.5, 0], [.39, .8, 9.6, 1], [.58, .62, 10.5, 0], [.13, .6, 10.5, 0]]
        : [[0, .6, 11.4, 0], [0, PAIR, 11.4, 0], [.33, .6, 11.4, 0], [.14, .58, 11.4, 0], [.13, .58, 11.4, 0], [.3, .78, 9.9, 1], [.61, .6, 11.4, 0], [0, PAIR, 11.4, 0], [.33, .6, 11.4, 0], [.14, .58, 11.4, 0], [.13, .58, 11.4, 0], [0, PAIR, 11.4, 0]];
      yield* this.pullIn(.85);
      for (const [after, windup, speed, tall] of tries % 2 ? notes.slice(0, 1) : notes) {
        yield* this.wait(after);
        b.play(tall ? 'heave' : 'cock', tall ? windup : windup * RAISED); voice.windup(false, windup); if (tall) voice.grunt('brute');
        yield* tall ? this.kindle('hot', windup, () => b.koala.fist.r) : this.wait(windup);
        b.play(tall ? 'hurl' : 'snap'); this.cracks(speed, !!tall);
      }
      yield* this.wait(.55);
      b.play('heave', .85); voice.grunt('brute');
      const wave = yield* this.knot('l', .85, KNOT_BIG, () => b.koala.fist.r), bats = tries ? Math.min(1, back) : back;
      b.play('hurl'); wave.speed = 9.2 + back * 1.4; voice.cold(back);
      let sent = 0, clear = 0; // (clear: when the rider can have come down from the last hot one)
      for (;;) {
        while (!wave.arrived) yield;
        if (wave.returns === sent || wave.returns > bats) break;
        // He has seen how that goes: he bats it back, with a hot one on its heels; the last time, twice. (A rider close to him
        // has it back with him before the hot one has left: it waits in his fist for that, and then for the rider to be clear.)
        sent = wave.returns; wave.speed = 0; const pace = 10.7 + 1.1 * sent;
        b.play('cock', CAUGHT); b.koala.jolt(.5); voice.clank(1.1, .5); this.shake = Math.max(this.shake, .3); this.fx.burst('cold', -13.2, 2.4, .3, 18, 10);
        yield* this.wait(Math.max(CAUGHT, clear - this.away('l') / pace - this.time));
        b.play('hurl'); voice.cold(sent);
        Object.assign(wave, { dir: 1, speed: pace, met: false, struck: false, arrived: false, age: 0 });
        for (let t = 0; t < .66; t += this.dt) { if (wave.arrived) wave.speed = 0; yield; }
        b.play('snap'); this.cracks(11.4); clear = this.time + this.away('l') / 11.4 + .8;
      }
      if (wave.returns === sent) this.tasks.push(this.undo(wave)); else this.chain.remove(wave);
      if (wave.returns === sent) {
        // It ran out at the far end, past him. He laughs, and is nearer.
        tries++;
        b.play('laugh'); voice.laugh('brute'); yield* this.wait(.6);
        yield* this.pullIn(1.1);
        if (at.x > -15.2) { yield* this.aboard(); return; }
        continue;
      }
      tries = 0;
      b.koala.jolt(1.2); this.wound(2); this.hitStop = .12; this.shake = Math.max(this.shake, .85);
      const f = b.koala.headAt;
      this.fx.burst('cold', f.x + 1, f.y - 1, .8, 40, 15, { size: .16, up: 4 }); this.fx.ring('#c8fbff', f.x + 1, f.y - 1, 1.2, 5, .35);
      if (++back === 3) return;
      b.play('hurt');
      const x = at.x, to = Math.max(-20.5, x - 3.2);
      yield* this.over(.6, k => { at.x = lerp(x, to, k); if (this.fx.random() < .7) this.fx.burst('steel', at.x + 1.5, S.road + .3, .5, 3, 9, { up: 5, vx: -8 }); });
      yield* this.wait(.75);
    }
  }
  /** A hot one of his, or one with both hands. */
  private cracks(speed: number, tall = false): void { this.chain.whip('hump', 'l', speed, tall ? TALL : BIG_HUMP, tall ? TALL_WIDE : BIG_WIDE); voice.crack(false); this.fx.burst('hot', -13.4, .9, .3, tall ? 30 : 16, 8); }
  /** Hand over hand. The chain comes up off the slab as he takes the weight on it, tight from his fists down to where it
   * is wedged; and the heat runs down it from him. The nearer to him, the more room there is under it. */
  private *pullIn(metres: number): Script {
    const b = this.brute, c = this.chain, x = b.self.at.x;
    b.play('haul'); voice.grunt('brute'); voice.tighten();
    yield* this.over(.55, k => { c.slack = 1 - Math.min(1, k * 1.5); c.side = -.8 * Math.sin(Math.PI * k); c.level = lerp(LINK_HALF, TOW, k); c.tilt = -FALL * k; });
    c.shiver = .9; this.shake = Math.max(this.shake, .25); this.fx.burst('steel', 12.4, .9, .2, 12, 8);
    c.heat = 1; c.creepFrom = 'l'; voice.windup(true, .3);
    yield* this.over(metres / 1.05 + .15, k => { b.self.at.x = x + metres * k; }, k => { c.creep = Math.min(1, k * 1.3); if (this.fx.random() < .3) this.fx.burst('steel', b.self.at.x + 1.5, S.road + .3, .5, 2, 7, { up: 4, vx: -8 }); });
    // (the heat goes out of it before it comes down)
    b.play('cruise'); yield* this.over(.18, k => { c.heat = 1 - k; }); voice.clank(.8, .4);
    yield* this.over(.42, k => { c.slack = k; c.level = lerp(TOW, LINK_HALF, k * k); c.tilt = -FALL * (1 - k); });
    c.creep = 1; c.creepFrom = 'r';
  }
  /** Hand over hand all the way: he has the slab. */
  private *aboard(): Script {
    const b = this.brute;
    b.play('grab'); yield* this.wait(.28);
    voice.slam(1.2); this.shake = 1; this.fx.puff('dust', -11, .2, 0, 12, { size: 1.6, speed: 9 }); this.fx.burst('dirt', -11, .2, 0, 30, 14, { up: 9 });
    this.doom = true;
    for (;;) yield;
  }
  /** He has him: the next step of the rider's is his last. */
  private doom = false;

  /** The chain round both his wrists, and the rider at the middle of it: every spin whirls him faster. */
  private *hammer(): Script {
    const b = this.brute, w = this.whirl, o = b.self, c = this.chain;
    this.beat = 'hammer';
    this.frame(-1, 6.6, 28, 48, .13, 3);
    b.mode = 'air'; b.tethered = true; this.hold = 'whirl'; c.still(); c.cold = 1;
    const from = o.at.clone();
    this.ball.away(); this.flailing = 'off';
    w.on = true; w.turn = Math.PI; w.rate = 2.1; w.r = 10; w.spins = 0; w.spun = true;
    this.slow = .7;
    const place = (k: number): void => {
      const lift = clamp((w.rate - 2) / 8, 0, 1), cs = Math.cos(w.turn), sn = Math.sin(w.turn), r = w.r, hub = this.hub;
      // (left to himself he drags his belly along the road, and bumps over the ends of the slab; every spin has him up off
      // it again, higher and faster)
      const bump = 1.7 * (1 - lift) * (1 - THREE.MathUtils.smoothstep(Math.abs(r * sn), 3.5, 9));
      o.at.set(lerp(from.x, hub.x + r * cs, k), lerp(from.y, hub.y + .3 + 4.6 * lift + sn * -1.1 + bump, k), lerp(from.z, r * sn, k));
      if (o.at.y < 2 && this.fx.random() < .8) this.fx.puff('dust', o.at.x, S.road + .5, o.at.z, 1, { size: 1.5, speed: 3, life: .8, vx: -8 });
      this.turnabout.show(Math.min(1, k * 2) * (.75 + .25 * Math.sin(this.time * 9)), this.time, 5 + w.rate);
      // Laid out along the chain: his fists to the middle, his boots to the outside, face down.
      const dx = hub.x - o.at.x, dy = hub.y - o.at.y, dz = -o.at.z, d = Math.hypot(dx, dy, dz) || 1;
      o.yaw = unwrap(Math.atan2(dx, dz), o.yaw); o.pitch = lerp(.3, Math.PI / 2 - Math.asin(dy / d), ease(k)); o.roll = 0;
      b.tether.set(o.at.x + dx / d * 9.4, o.at.y + dy / d * 9.4, o.at.z + dz / d * 9.4);
      c.cold = .75 + .25 * Math.sin(this.time * 14);
    };
    for (let t = 0; ; t += this.dt) {
      w.r = lerp(w.r, 13.4, .05);
      const lap = Math.floor((w.turn - 1) / (Math.PI * 2));
      w.rate = Math.max(2, w.rate - this.dt * .55); w.turn += w.rate * this.dt;
      if (Math.floor((w.turn - 1) / (Math.PI * 2)) !== lap) voice.whirl(w.rate, w.spins);
      place(ease(t / .45));
      this.slow = Math.min(1, this.slow + this.dt);
      if (this.fx.random() < .3 + w.rate * .05) this.fx.burst('cold', o.at.x, o.at.y, o.at.z, 2, 3, { life: .5 });
      // Enough: let him go at the far side, on his way across.
      const turn = ((w.turn % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2), aim = Math.PI * 1.5 - 1.2;
      if (w.spins >= 5 && t > 1 && turn <= aim + .02 && turn + w.rate * this.dt > aim) break;
      yield;
    }
    // Away.
    w.on = false; b.tethered = false; this.defeated = true; this.turnabout.show(0, 0);
    this.hold = 'thrown';
    const x = o.at.x, y = o.at.y, z = o.at.z, T = 1.15, sx = this.hub.x + 5, sy = 13.5, sz = -46;
    this.hitStop = .1; this.shake = .8; this.slow = .5; this.speedWant = 24; this.speed = 24;
    this.sign.put(sx + this.speed * T, sy, sz); this.sign.punch(false);
    this.frame(1.5, 8.4, 27, 46, .11, 2);
    this.fx.ring('#ffffff', x, y, z, 6, .4); voice.loose(true); voice.yelp('brute');
    for (let t = 0; t < T; t += this.dt) {
      const u = t / T;
      o.at.set(lerp(x, sx, u), lerp(y, sy, u) + 3.4 * 4 * u * (1 - u), lerp(z, sz, u)); o.yaw = lerp(o.yaw, 0, .1); o.pitch = lerp(o.pitch, 0, .08); o.roll += this.dt * 9 * (1 - u);
      this.sign.at.x = sx + this.speed * (T - t);
      if (t > .3) this.slow = Math.min(1, this.slow + this.dt * 1.2);
      if (this.fx.random() < .6) this.fx.puff('frost', o.at.x, o.at.y, o.at.z, 1, { size: 1.2, speed: 1, life: .8 });
      yield;
    }
    // Through it: a hole the shape of him.
    this.health = 0; this.hitStop = .2; this.slow = .6; this.shake = 1;
    this.sign.at.x = sx; this.sign.punch(true);
    b.mode = 'gone'; b.koala.root.visible = false;
    const plate = this.sign.plate;
    plate.put(sx, sy, sz - 1); plate.v.set(6, 16, -16); plate.w = 7; plate.root.scale.setScalar(1); plate.root.rotation.y = 0;
    this.fx.burst('steel', sx, sy, sz + 1, 60, 30, { size: .4, up: 6, life: 1.4 }); this.fx.puff('dust', sx, sy, sz + 1, 12, { size: 3, speed: 12, life: 1.2 }); this.fx.ring('#fff6d0', sx, sy, sz + 2, 16, .6);
    voice.gong(); this.hurt.b = 3; this.tasks.push(this.unpatched());
  }

  /** He has been knocked clean out of his cut. It comes back at the lens, patch first, and away over the top of the picture. */
  private *unpatched(): Script {
    const c = this.colours, a = this.sign.at.clone().add(_v.set(-2, 1, 3)), b = new THREE.Vector3(1.8, 13, 42.5), T = 1.6;
    c.put(a.x, a.y, a.z); c.root.scale.setScalar(1); c.blow = 1.3; c.hung = 0; c.tip = 0; c.turn = 1.2;
    for (let t = 0; t < T; t += this.dt) {
      const u = t / T, k = 1 - Math.pow(1 - Math.min(1, u / .66), 2.4), out = Math.max(0, (u - .74) / .26), far = 1 - k;
      c.at.lerpVectors(a, b, k); c.at.y += 2.5 * 4 * k * far + out * out * 9; c.at.x -= out * out * 4;
      c.yaw = far * far * 13; c.turn = 1.2 * far + .12 * Math.sin(t * 5) + out * .9; c.tip = -.12 + .5 * far - out * .8;
      yield;
    }
    c.away();
  }
  /** And down again, from side to side, on to the only koala still standing. */
  private *settles(on: UtuProp): Script {
    const c = this.colours, T = 1.9, top = 11, x = on.at.x, y = on.at.y - .12, z = on.at.z + .34, yaw = on.root.rotation.y;
    c.turn = 0; c.put(x + 2, y + top, z); c.root.scale.setScalar(.8); c.hung = 0;
    for (let t = 0; t < T; t += this.dt) {
      const u = t / T, sway = Math.sin(t * 5.2 + .6) * (1 - u * u);
      c.at.set(x + sway * 2.6, y + top * (1 - u) * (1 - .12 * Math.abs(sway)), z + .5 * (1 - u)); c.turn = sway * -.55; c.yaw = lerp(yaw + 1.4 * Math.cos(t * 3.1), yaw, u * u); c.tip = .5 * (1 - u) * Math.cos(t * 6); c.blow = lerp(1.2, .7, u);
      if (Math.floor(t / .6) !== Math.floor((t - this.dt) / .6)) voice.whup(.8);
      yield;
    }
    voice.clank(.6, .35); this.fx.puff('dust', x, y + 1, z, 4, { size: .4, speed: 2 }); const lean = on.turn;
    for (let t = 0; t < 1.3; t += this.dt) { const e = Math.exp(-t * 4.5), s = Math.sin(t * 15) * e; c.at.set(x, y - .12 * s, z); c.turn = lean + .1 * s; on.turn = lean + .05 * s; c.tip = -.05 * s; c.hung = Math.min(1, t / .22); c.blow = .06 + .5 * e; yield; }
  }

  /** The slab grinds to a stop. Something falls out of the sky. */
  private *aftermath(): Script {
    this.beat = 'aftermath';
    const plate = this.sign.plate;
    this.speedWant = 0;
    let landed = false, t = 0, due = 0;
    // (a stride away from him, and never west of the middle: the results are taken from there, looking east)
    const r = this.riderPos.x, x = r <= -1 ? 3.2 : r <= 4.8 ? r + 4.2 : r < 6.1 ? 9 : 3.2;
    for (; ; t += this.dt) {
      this.sign.at.x -= this.speed * this.dt;
      this.slow = Math.min(1, this.slow + this.dt);
      if (this.speed > .15) { this.speed = Math.max(0, this.speed - this.dt * 9.5); this.shake = Math.max(this.shake, .1 + this.speed * .008); if (this.fx.random() < .8) this.fx.burst('steel', S.half * (this.fx.random() * 2 - 1), S.road + .1, S.deep, 2, 7, { up: 4, vx: -this.speed * .5 }); }
      else { this.speed = 0; due ||= t + .45; }
      if (t < 1.5) { plate.v.y -= 22 * this.dt; plate.at.addScaledVector(plate.v, this.dt); plate.turn += plate.w * this.dt; }
      else if (due && t >= due && !landed) {
        if (plate.v.x !== 0) { plate.root.rotation.y = -.42; plate.put(x, 24, -1.7); plate.turn = .5; plate.v.set(0, -12, 0); plate.root.scale.setScalar(.62); }
        plate.v.x = 0; plate.v.y -= 60 * this.dt; plate.at.y += plate.v.y * this.dt; plate.turn = lerp(plate.turn, -.1, .08);
        if (plate.at.y < 2.1) {
          // (and closer, to see what is left standing)
          this.frame((x + this.riderPos.x) / 2, 4.1, 13.4, 23, .07, 1.5);
          landed = true; plate.at.y = 2.1; this.shake = .6; due = t;
          this.fx.burst('dirt', x, .1, -1.7, 18, 8, { up: 6 }); this.fx.puff('dust', x, .1, -1.7, 7, { size: .8, speed: 4 }); this.fx.burst('steel', x, .2, -1.7, 14, 8);
          voice.plate();
        }
      } else if (landed) {
        const q = t - due; if (q < .7) plate.turn = -.1 + Math.sin(q * 34) * .06 * Math.exp(-q * 5);
        else { yield* this.settles(plate); yield* this.wait(.5); this.canFinish = true; for (;;) yield; }
      }
      yield;
    }
  }

  // ---- bodies ----------------------------------------------------------------------------------------------------

  private poseAll(dt: number): void {
    const scene = this.scene;
    scene.time = this.time; scene.speed = this.speed; scene.rope = this.rope.phi; scene.first = this.first.phi;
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
    if (this.brute.mode === 'ski' && n % 2 === 1) { const at = this.brute.self.at; this.fx.burst('steel', at.x + 1.8, S.road + .25, 1, 2, 7, { up: 4, vx: -12 * v, life: .5 }); if (n % 4 === 1) this.fx.puff('dust', at.x + 1, S.road + .3, .6, 1, { size: 1.3, speed: 2, life: 1, vx: -12 * v, vy: 1.6 }); }
    if (this.brute.hog.lame && this.brute.hog.root.visible && n % (this.brute.hog.lame > 1 ? 3 : 6) === 0) { this.brute.hog.point([1.6, 4.6, 0], _v); this.fx.puff('smoke', _v.x, _v.y, _v.z, 1, { size: 1.3, speed: 1.2, life: 1.4, vx: -9 * v, vy: 2.4 }); }
    // (none of it between the lens and whoever is under him)
    if (n % 5 === 2 && this.brute.hog.root.visible) this.fx.puff('dust', this.brute.hog.at.x - 6, S.road + .5, this.brute.hog.at.z + (this.over_ ? -4 : 3), 1, { size: 1.7, speed: 2, life: 1.3, vx: -10 * v, vy: this.over_ ? .4 : 1.4 });
    void dt;
  }
}

/** An angle, by the turn of it nearest to another. */
function unwrap(a: number, near: number): number { return a + Math.PI * 2 * Math.round((near - a) / (Math.PI * 2)); }

const _v = new THREE.Vector3();

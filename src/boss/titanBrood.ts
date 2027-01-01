import * as THREE from 'three';
import type { EncounterRider } from './encounter';
import type { LukeActing } from './lukeActing';
import { LukeSlime } from './lukeSlime';
import type { TitanRig } from './titanRig';

// The brood still runs entirely on the pipe's surface. Only their entrance
// behind it follows the wiping hand. Once in reach, their feet are always at
// the interpolated position used for a lunge, spin or stomp.

const MAX_IMPS = 10;
/** The body's top over its feet (a stomp lands on it), and the half width and height of what a touch kills. */
const IMP_TOP = 1.02, HARM_HALF = .42, HARM_Y0 = .1, HARM_Y1 = .9;
/** How far each side of a spinning rider an imp is caught, and how far apart a stomp may land. */
const SPIN_REACH = 1.75, STOMP_HALF = .95;
/** The nearest to the rider an ordinary hop lands: well clear of a touch (HARM_HALF and his half width). */
const HOP_CLEAR = 1;
const GRAVITY = 30;
// Release times in finger order, index to little finger. The last wave
// still alternates between the two ends, outside pair first.
export const THROW_DELAYS = [0,.07,.14] as const;
export const SCATTER_DELAYS = [.2,.65,.45,0] as const;

export interface ImpPace {
  /** Metres per hop, seconds in the air, seconds on the ground between hops. */
  hop: number; air: number; ground: number;
  /** How close it comes before it crouches to lunge, how long it crouches, and the lunge's reach. */
  reach: number; crouch: number; lunge: number;
}

export interface BroodBounds {
  /** The pipe's lips (|x|) and the decks' ends (|x|): an imp never stands on the pipe's upright top, or off the stage. */
  lip: number; end: number;
}

type ImpState = 'off' | 'drop' | 'ground' | 'air' | 'crouch' | 'daze' | 'cheer' | 'flung' | 'squash';

interface Imp {
  state: ImpState;
  t: number;
  x: number; y: number; z: number;
  px: number; py: number; pz: number;
  /** The flight under way (a drop, a hop or a lunge): from, to, how long, how high over the line. */
  x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; T: number; lift: number;
  lunging: boolean;
  /** Before a drop begins (s). */
  delay: number;
  vx: number; vy: number; vz: number;
  face: number;
  /** Squash (1 rest, <1 squashed, >1 stretched) and its spring rate. */
  squash: number; squashRate: number;
  spin: number; spinRate: number;
  /** Surface roll (rad) and the eyes' heat. */
  tilt: number; heat: number;
  /** Seconds until it may hop again. */
  wait: number;
  /** Pitch toward where it is going (rad): into a hop, back as it lands, back as it crouches. */
  lean: number;
  /** Turn and scale carried across a render between two fixed steps. */
  yaw: number; prevYaw: number; prevLean: number; prevRoll: number; prevSquash: number; prevHeat: number;
  finger: number;
}

const _q = new THREE.Quaternion(), _p = new THREE.Vector3();
const _s = new THREE.Vector3(), _e = new THREE.Euler(), _v = new THREE.Vector3();
const smooth = THREE.MathUtils.smoothstep, mix = THREE.MathUtils.lerp;

export class TitanBrood {
  private readonly slime = new LukeSlime(MAX_IMPS);
  readonly group = this.slime.group;
  readonly feet = this.slime.feet;
  private readonly imps: Imp[] = [];
  private dt = 0;
  private pace: ImpPace = { hop: 1.25, air: .34, ground: .16, reach: 3, crouch: .45, lunge: 3.4 };
  private soundGate = 0;
  private riderX = 0;
  private riderY = 0;
  private riderAlive = true;
  private riderGuarded = false;

  constructor(private readonly surface: (x: number) => number, private readonly acting: LukeActing,
    private readonly bounds: BroodBounds) {
    for (let i = 0; i < MAX_IMPS; i++) {
      this.imps.push({ state: 'off', t: 0, x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0,
        T: 1, lift: 0, lunging: false, delay: 0, vx: 0, vy: 0, vz: 0, face: 1, squash: 1, squashRate: 0, spin: 0, spinRate: 0,
        tilt: 0, heat: .6, wait: 0, lean: 0, yaw: 0, prevYaw: 0, prevLean: 0, prevRoll: 0, prevSquash: 1, prevHeat: .6, finger: 0 });
    }
    this.present(1);
  }

  /** Imps still to be beaten (dropping in counts). */
  get alive(): number {
    let n = 0;
    for (const imp of this.imps) if (imp.state !== 'off' && imp.state !== 'flung' && imp.state !== 'squash') n++;
    return n;
  }

  setPace(pace: ImpPace): void { this.pace = pace; }

  private free(): Imp | null { return this.imps.find(imp => imp.state === 'off') ?? null; }

  /** Keep the original arc from behind the stage to the deck. The finger
   * sets the delay, the drawn point of release and the note of the pluck. */
  drop(kind: 'throw' | 'scatter', x: number, y: number, z: number, toX: number, finger: number): void {
    const imp = this.free();
    if (!imp) return;
    const scatter = kind === 'scatter', tx = this.clampX(toX), ty = this.surface(tx);
    this.fly(imp,x,y,z,tx,ty,0,scatter ? .62 : .75+.1*finger,scatter ? 1.4 : 1.6+Math.max(0,(y-ty)*.05));
    imp.state = 'drop'; imp.delay = (scatter ? SCATTER_DELAYS : THROW_DELAYS)[finger];
    imp.face = Math.sign(this.riderX - tx) || (scatter ? -Math.sign(tx) : 1) || 1;
    imp.spinRate = scatter ? 0 : -imp.face*11; imp.spin = 0;
    imp.heat = .6; imp.squash = 1; imp.squashRate = 0; imp.tilt = 0; imp.lean = 0;
    imp.x = x; imp.y = y; imp.z = z;
    imp.finger = finger; imp.yaw = .51 * imp.face;
    this.remember(imp);
  }

  /** All of them gone at once (a reset). */
  clear(): void {
    this.slime.clear();
    this.soundGate = 0;
    for (const imp of this.imps) imp.state = 'off';
    this.present(1);
  }

  /** Every imp left pops (a wave that ran far too long). */
  burst(): void {
    for (const imp of this.imps) if (imp.state !== 'off' && imp.state !== 'flung') this.pop(imp);
  }

  /** Where an imp may stand: never on the pipe's upright top, but on a deck or low enough in the pipe. A hop
   * `from` one side of that band to a mark in it carries over it (else a rider stood just past a coping held an
   * imp hopping on the spot below it); anything else lands on the band's nearer edge. */
  private clampX(x: number, from?: number): number {
    const { lip, end } = this.bounds;
    let tx = THREE.MathUtils.clamp(x, -end + .75, end - .75);
    const a = Math.abs(tx), lo = lip - 1.1, hi = lip + .3;
    if (a > lo && a < hi) {
      const f = from === undefined || Math.sign(from) !== Math.sign(tx) ? -1 : Math.abs(from);
      const out = f >= 0 && f <= lo ? true : f >= hi ? false : a > lip - .4;
      tx = Math.sign(tx) * (out ? lip + .45 : lip - 1.25);
    }
    return tx;
  }

  private fly(imp: Imp, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, T: number, lift: number): void {
    imp.x0 = x0; imp.y0 = y0; imp.z0 = z0; imp.x1 = x1; imp.y1 = y1; imp.z1 = z1; imp.T = T; imp.lift = lift; imp.t = 0;
  }

  private play(name: 'plip' | 'plop' | 'pluck', volume: number, pitch: number): void {
    if (this.soundGate > 0) return;
    this.soundGate = .07;
    this.acting.wet(name, volume, pitch);
  }

  private remember(imp: Imp): void {
    imp.px = imp.x; imp.py = imp.y; imp.pz = imp.z;
    imp.prevYaw = imp.yaw; imp.prevRoll = imp.tilt + imp.spin;
    imp.prevLean = imp.lean; imp.prevSquash = imp.squash; imp.prevHeat = imp.heat;
  }

  // ---- the fixed step ------------------------------------------------------------------------

  /** `riderGuarded`: the rider is down in a bail, or otherwise can't be struck; they back off him meanwhile. */
  update(dt: number, riderX: number, riderY: number, riderAlive: boolean, riderGuarded: boolean): void {
    this.dt = dt;
    this.slime.step(dt);
    this.riderX = riderX; this.riderY = riderY; this.riderGuarded = riderGuarded;
    if (riderAlive !== this.riderAlive) {
      this.riderAlive = riderAlive;
      // The rider is down: they cheer, hopping on the spot.
      if (!riderAlive) for (const imp of this.imps) if (imp.state === 'ground' || imp.state === 'crouch' || imp.state === 'daze') {
        imp.state = 'cheer'; imp.t = 0; imp.wait = .1 + (this.imps.indexOf(imp) % 3) * .1;
      }
    }
    this.soundGate = Math.max(0, this.soundGate - dt);
    for (const imp of this.imps) {
      if (imp.state === 'off') continue;
      this.remember(imp);
      imp.t += dt;
      this.stepImp(imp, dt);
      imp.yaw += (.51 * imp.face - imp.yaw) * (1 - Math.exp(-dt * 18));
      // The squash spring: every squash comes back, past rest and home (stretch, compression, rebound).
      imp.squashRate += (-160 * (imp.squash - 1) - 2 * .32 * 12.6 * imp.squashRate) * dt;
      imp.squash = THREE.MathUtils.clamp(imp.squash + imp.squashRate * dt, .35, 1.6);
    }
  }

  private stepImp(imp: Imp, dt: number): void {
    switch (imp.state) {
      case 'drop': {
        if (imp.t < imp.delay) { imp.px = imp.x = imp.x0; imp.py = imp.y = imp.y0; imp.pz = imp.z = imp.z0; return; }
        if (imp.t - dt < imp.delay || imp.t === dt) this.acting.wet('pluck', .47, .92 + imp.finger*.113);
        // Complete the somersault before touching down. Never reset part way through a turn.
        const u = (imp.t - imp.delay)/imp.T;
        imp.spin = Math.sign(imp.spinRate)*Math.PI*2*smooth(u,0,.954);
        imp.tilt = this.slope(imp.x1)*smooth(u,.7,1);
        if (this.flight(imp, imp.t - imp.delay)) {
          imp.spin = 0; imp.spinRate = 0;
          this.land(imp, .45);
          imp.state = 'ground'; imp.wait = .35;
        }
        return;
      }
      case 'ground': {
        imp.lean *= Math.exp(-dt * 10);
        imp.wait -= dt;
        if (imp.wait > 0 || !this.riderAlive) return;
        const dx = this.riderX - imp.x;
        if (this.riderGuarded) {
          // He is down: they keep their distance (a lunge's reach) until he is up, rather than wait on top of him.
          if (Math.abs(dx) < this.pace.reach && !this.backOff(imp, dx)) imp.wait = .15;
          return;
        }
        // (up or down a coping too: a rider stood at one is in reach of an imp in the pipe below it)
        if (Math.abs(dx) < this.pace.reach && Math.abs(this.riderY - imp.y) < 3.4) {
          imp.state = 'crouch'; imp.t = 0; imp.face = Math.sign(dx) || imp.face;
          this.play('pluck', .27, .88);
          return;
        }
        if (Math.abs(dx) > .3) imp.face = Math.sign(dx);
        let tx = imp.x + imp.face * Math.min(this.pace.hop, Math.max(.4, Math.abs(dx) - this.pace.reach * .6));
        // Keep a body's width from the next imp along: wait behind it rather than climb it.
        for (const other of this.imps) {
          if (other === imp || (other.state !== 'ground' && other.state !== 'crouch' && other.state !== 'daze')) continue;
          const ahead = (other.x - imp.x) * imp.face;
          if (ahead > 0 && ahead < Math.abs(tx - imp.x) + .9) tx = other.x - imp.face * .95;
        }
        const want = tx;
        tx = this.clampX(want, imp.x);
        // (a hop never lands on him, over a coping or not: closing in is the lunge's, after its crouch)
        if (Math.abs(this.riderX - tx) < HOP_CLEAR) tx = this.clampX(want);
        if (Math.abs(this.riderX - tx) < HOP_CLEAR || Math.abs(tx - imp.x) < .25) { imp.wait = .2; return; }
        this.hop(imp, tx);
        return;
      }
      case 'crouch': {
        // He went down: the lunge is off.
        if (this.riderGuarded) { imp.state = 'ground'; imp.wait = .1; imp.heat = .6; return; }
        // Down and quivering, eyes white hot: the lunge is coming.
        const k = Math.min(1, imp.t / this.pace.crouch);
        imp.squash += (.58 - imp.squash) * Math.min(1, dt * 18); imp.squashRate = 0;
        imp.x += Math.sin(imp.t * 70) * .012;
        imp.heat = .6 + .9 * k;
        imp.lean = -.25 * k;
        if (imp.t < this.pace.crouch) return;
        const dx = THREE.MathUtils.clamp(this.riderX - imp.x, -this.pace.lunge, this.pace.lunge);
        if (Math.abs(dx) > .2) imp.face = Math.sign(dx);
        const tx = this.clampX(imp.x + (Math.abs(dx) < .6 ? imp.face * .6 : dx)), ty = this.surface(tx), rise = ty - imp.y;
        this.fly(imp, imp.x, imp.y, 0, tx, ty, 0, .42 + .05 * Math.abs(rise), 1.25 + Math.max(0, rise) * .6);
        imp.state = 'air'; imp.lunging = true;
        imp.squash = .7; imp.squashRate += 16;
        this.play('plip', .42, 1.32);
        return;
      }
      case 'air': {
        const u = imp.t / imp.T;
        imp.tilt = mix(this.slope(imp.x0),this.slope(imp.x1),smooth(u,.15,.91));
        imp.lean += ((imp.lunging ? .55 : .25) * (1 - 2 * u) - imp.lean) * Math.min(1, dt * 14);
        if (this.flight(imp, imp.t)) {
          this.land(imp, imp.lunging ? .55 : .7);
          if (imp.lunging) { imp.state = 'daze'; imp.t = 0; imp.heat = .15; }
          else { imp.state = 'ground'; imp.wait = this.pace.ground; imp.heat = .6; }
        }
        return;
      }
      case 'daze': {
        // Landed from a lunge: dizzy a moment, eyes dim. (It can be kicked over now.)
        imp.lean = Math.sin(imp.t * 13) * .18 * (1 - imp.t / .85);
        if (imp.t > .85) { imp.state = 'ground'; imp.wait = .05; imp.heat = .6; }
        return;
      }
      case 'cheer': {
        imp.wait -= dt;
        if (imp.wait <= 0) { imp.squashRate += 8; imp.wait = .45; }
        imp.y = this.surface(imp.x) + Math.max(0, Math.sin(imp.t * 7)) * .25;
        return;
      }
      case 'flung': {
        imp.vy -= GRAVITY * dt;
        imp.x += imp.vx * dt; imp.y += imp.vy * dt; imp.z += imp.vz * dt;
        imp.spin += imp.spinRate * dt;
        if (imp.t > .05 && imp.t < .7 && Math.floor(imp.t*28) !== Math.floor((imp.t-dt)*28))
          this.slime.burst(imp.x, imp.y+.5, imp.z, 1, 1.4, .118);
        if (imp.t > 2 || imp.y < -40) imp.state = 'off';
        return;
      }
      case 'squash': {
        imp.squash = Math.max(.22, imp.squash - dt * 9); imp.squashRate = 0;
        if (imp.t > .16) this.pop(imp);
        return;
      }
      default: return;
    }
  }

  /** An ordinary hop to x on the stage. */
  private hop(imp: Imp, tx: number): void {
    const ty = this.surface(tx), rise = ty - imp.y;
    this.fly(imp, imp.x, imp.y, 0, tx, ty, 0, this.pace.air + .07 * Math.abs(rise), .5 + Math.max(0, rise) * .62 + Math.max(0, -rise) * .1);
    imp.state = 'air'; imp.lunging = false;
    imp.squashRate += 9; // off the ground: stretch
    this.play('plip', .178, 1.116 + imp.finger*.079);
  }

  /** A hop away from the rider, `dx` off (rider less imp); false when there is no room to go. */
  private backOff(imp: Imp, dx: number): boolean {
    const away = -(Math.sign(dx) || imp.face);
    const tx = this.clampX(imp.x + away * this.pace.hop, imp.x);
    if (Math.abs(tx - imp.x) < .25) return false;
    imp.face = -away; // (it backs off facing him)
    this.hop(imp, tx);
    return true;
  }

  /** Along the flight under way, `t` seconds in; true when it has landed. */
  private flight(imp: Imp, t: number): boolean {
    const u = Math.min(1, t / imp.T);
    imp.x = imp.x0 + (imp.x1 - imp.x0) * u;
    imp.z = imp.z0 + (imp.z1 - imp.z0) * u;
    imp.y = imp.y0 + (imp.y1 - imp.y0) * u + 4 * imp.lift * u * (1 - u);
    if (u < 1) return false;
    imp.x = imp.x1; imp.y = imp.y1; imp.z = imp.z1;
    return true;
  }

  private land(imp: Imp, squash: number): void {
    imp.squash = squash; imp.squashRate = 0;
    imp.tilt = this.slope(imp.x);
    const hard = squash < .6;
    this.play('plop', hard ? .36 : .17, (hard ? .92 : 1.18) + .074*imp.finger);
    this.slime.burst(imp.x,imp.y+.11,imp.z,hard ? 6 : 2,hard ? 2.9 : 1.92,hard ? .11 : .068);
  }

  /** The surface's roll under level x (the pipe's walls lean an imp standing on them). */
  private slope(x: number): number {
    const h = .05, d = (this.surface(x + h) - this.surface(x - h)) / (2 * h);
    return Math.atan(THREE.MathUtils.clamp(d, -3, 3));
  }

  private pop(imp: Imp): void {
    this.slime.burst(imp.x, imp.y + .21, imp.z, 15, 5.39, .15);
    imp.state = 'off';
  }

  // ---- the rider -----------------------------------------------------------------------------

  /** The rider against every imp, after the rider's own step: a spin flings, a fall from above squashes and
   * bounces, a touch kills. `prevY` is the rider's foot height a step ago. */
  contact(rider: EncounterRider, prevY: number): void {
    if (!rider.alive) return;
    const p = rider.position, falling = p.y < prevY - 1e-4;
    for (const imp of this.imps) {
      if (imp.state === 'off' || imp.state === 'flung' || imp.state === 'squash') continue;
      // Still in his hand, or tumbling in from behind the stage: out of reach.
      if (imp.state === 'drop' && (imp.t < imp.delay || imp.z < -.9)) continue;
      const dx = imp.x - p.x, top = imp.y + IMP_TOP * Math.min(1, imp.squash);
      if (rider.spinning && Math.abs(dx) < SPIN_REACH && imp.y < p.y + 1.9 && top > p.y - .3) {
        this.fling(imp, dx, 1);
        rider.takedown(false);
        continue;
      }
      // (a stomp is a fall onto one from the air: rolling down a wall over one is not)
      if (falling && !rider.supported && prevY >= top - .18 && p.y <= top + .3 && Math.abs(dx) < STOMP_HALF) {
        imp.state = 'squash'; imp.t = 0; imp.squash = .4; imp.squashRate = 0;
        this.acting.swatted(imp.x,0);
        this.acting.wet('splat', .71, 1.17 + .05*imp.finger);
        this.slime.burst(imp.x, imp.y + .34, imp.z, 9, 4.6, .168);
        rider.stomped();
        rider.takedown(true);
        continue;
      }
      const height = rider.onBoard ? 1.5 : 1.65;
      if (Math.abs(dx) < HARM_HALF + .32 && imp.y + HARM_Y0 < p.y + height && imp.y + HARM_Y1 > p.y + .15) {
        // He can't be struck now: one on him hops clear instead, so none waits on him for his guard to end.
        if (rider.guarded) {
          if ((imp.state === 'ground' || imp.state === 'crouch' || imp.state === 'daze' || imp.state === 'cheer') && !this.backOff(imp, -dx)) {
            imp.state = 'ground'; imp.wait = .15;
          }
          continue;
        }
        // A dizzy imp, or one still tumbling in from his hand (its arc is his throw, not its attack), is only
        // knocked away; any other one is a death.
        if (imp.state === 'daze' || imp.state === 'drop') { this.fling(imp, dx, .55); rider.takedown(false); continue; }
        rider.kill('contact', _v.set(imp.x, imp.y + .5, 0));
        return;
      }
    }
  }

  /** Spun (or kicked) away: off the stage and out toward the lens, tumbling. */
  private fling(imp: Imp, dx: number, power: number): void {
    const away = Math.sign(dx) || imp.face;
    imp.state = 'flung'; imp.t = 0;
    imp.vx = away * 15 * power; imp.vy = 9 + 3 * power; imp.vz = 7 * power;
    imp.spinRate = -away * 18; imp.heat = .2;
    this.acting.swatted(imp.x,imp.vx);
    this.acting.wet('splat', .62, .93 + .1*imp.finger);
    this.slime.burst(imp.x, imp.y + .54, imp.z, 13, 5.7, .154);
  }

  // ---- drawing -------------------------------------------------------------------------------

  present(alpha: number, wipe?: TitanRig['wipe'], drops: readonly number[] = THROW_DELAYS): void {
    this.slime.begin(alpha,this.dt);
    if (wipe) this.slime.wiping(wipe,drops);
    for (const imp of this.imps) {
      if (imp.state === 'off' || (imp.state === 'drop' && imp.t < imp.delay)) continue;
      _p.set(mix(imp.px,imp.x,alpha),mix(imp.py,imp.y,alpha),mix(imp.pz,imp.z,alpha));
      const yaw = mix(imp.prevYaw,imp.yaw,alpha);
      const spin = imp.spin + imp.tilt - imp.prevRoll;
      const roll = imp.prevRoll + alpha * Math.atan2(Math.sin(spin),Math.cos(spin));
      _q.setFromEuler(_e.set(mix(imp.prevLean,imp.lean,alpha),yaw,roll,'ZYX'));
      const sq = mix(imp.prevSquash,imp.squash,alpha);
      const width = (imp.state === 'squash' ? 1.5 : 1) / Math.sqrt(sq);
      _s.set(width,sq,width);
      if (imp.state === 'drop' && wipe && wipe.time >= -.1) {
        const t = imp.t - imp.delay - (1-alpha)*this.dt;
        this.slime.release(imp.finger, t, imp.T, imp.x1-imp.x0, _p, _s);
      }
      // Tumble about the centre. Settle back over the soles before contact.
      const flung = imp.state === 'flung';
      if (flung || imp.state === 'drop') {
        const pivot = .52 * _s.y * (flung ? 1 : 1 - smooth((imp.t - imp.delay)/imp.T,.69,.99));
        _p.y += pivot;
        _p.sub(_v.set(0,pivot,0).applyQuaternion(_q));
      }
      this.slime.body(_p,_q,_s,mix(imp.prevHeat,imp.heat,alpha),imp.squashRate,yaw/.51,!flung,imp.finger);
    }
    this.slime.finish();
  }

  get diagnostics(): { state: string; x: number; y: number }[] {
    return this.imps.filter(imp => imp.state !== 'off').map(imp => ({ state: imp.state, x: +imp.x.toFixed(2), y: +imp.y.toFixed(2) }));
  }

  dispose(): void { this.slime.dispose(); }
}

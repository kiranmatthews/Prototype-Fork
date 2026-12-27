import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sfx } from '../audio';
import type { EncounterRider } from './encounter';
import type { TitanEmbers } from './titanMagma';

// THE BROOD: the titan's imps, the beat between his rounds. Little basalt devils with hot eyes, dropped from
// his hand or crawling out of his grip onto the stage. They hop along the stage's surface after the rider and,
// close enough, crouch and lunge. A touch kills; a spin flings one off the stage and a jump onto one squashes
// it and bounces the rider up, as every enemy of the game does. They live in the level's own space, on the
// stage, and move only along it (x, with y on its surface): the fight is read from the side.
//
// One instanced draw for their crust and one for their glow. Every hop squashes before it leaves, stretches in
// the air and squashes again as it lands: their whole animation is that spring and a lean.

const MAX_IMPS = 10;
/** The body's top over its feet (a stomp lands on it), and the half width and height of what a touch kills. */
const IMP_TOP = 1.02, HARM_HALF = .42, HARM_Y0 = .1, HARM_Y1 = .9;
/** How far each side of a spinning rider an imp is caught, and how far apart a stomp may land. */
const SPIN_REACH = 1.75, STOMP_HALF = .95;
/** The nearest to the rider an ordinary hop lands: well clear of a touch (HARM_HALF and his half width). */
const HOP_CLEAR = 1;
const GRAVITY = 30;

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
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _p = new THREE.Vector3();
const _s = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color(), _v = new THREE.Vector3();
const EYE_COLD = new THREE.Color(.45, .12, .03), EYE_WARM = new THREE.Color(1, .62, .16), EYE_HOT = new THREE.Color(1.6, 1.4, 1);

export class TitanBrood {
  readonly group = new THREE.Group();
  private readonly imps: Imp[] = [];
  private readonly crust: THREE.InstancedMesh;
  private readonly glow: THREE.InstancedMesh;
  private pace: ImpPace = { hop: 1.25, air: .34, ground: .16, reach: 3, crouch: .45, lunge: 3.4 };
  private soundGate = 0;
  private riderX = 0;
  private riderY = 0;
  private riderAlive = true;
  private riderGuarded = false;

  constructor(private readonly surface: (x: number) => number, private readonly embers: TitanEmbers,
    private readonly bounds: BroodBounds) {
    this.group.name = 'Titan brood';
    const crustMaterial = basalt();
    const glowMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.crust = new THREE.InstancedMesh(impCrust(), crustMaterial, MAX_IMPS);
    this.glow = new THREE.InstancedMesh(impGlow(), glowMaterial, MAX_IMPS);
    this.crust.name = 'Imp crust'; this.glow.name = 'Imp glow';
    for (const mesh of [this.crust, this.glow]) {
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    this.crust.castShadow = true;
    for (let i = 0; i < MAX_IMPS; i++) {
      this.glow.setColorAt(i, EYE_WARM);
      this.imps.push({ state: 'off', t: 0, x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0,
        T: 1, lift: 0, lunging: false, delay: 0, vx: 0, vy: 0, vz: 0, face: 1, squash: 1, squashRate: 0, spin: 0, spinRate: 0,
        tilt: 0, heat: .6, wait: 0, lean: 0 });
    }
    this.glow.instanceColor!.setUsage(THREE.DynamicDrawUsage);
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

  /** Thrown out of his hand at level (x, y, z): lands at x on the stage, after `delay`, `flight` seconds on. */
  release(x: number, y: number, z: number, toX: number, delay: number, flight: number): void {
    const imp = this.free();
    if (!imp) return;
    const tx = this.clampX(toX);
    this.fly(imp, x, y, z, tx, this.surface(tx), 0, flight, 1.6 + Math.max(0, (y - this.surface(tx)) * .05));
    imp.state = 'drop'; imp.delay = delay; imp.t = 0;
    imp.face = Math.sign(this.riderX - tx) || 1;
    imp.spinRate = (imp.face > 0 ? -1 : 1) * 11; imp.spin = 0;
    imp.heat = .6; imp.squash = 1; imp.squashRate = 0; imp.tilt = 0; imp.lean = 0;
    imp.px = imp.x = x; imp.py = imp.y = y; imp.pz = imp.z = z;
  }

  /** Out of his grip at a deck's end (from, behind the stage) and onto the deck at x, after `delay`. */
  emerge(x: number, y: number, z: number, toX: number, delay: number): void {
    const imp = this.free();
    if (!imp) return;
    const tx = this.clampX(toX);
    this.fly(imp, x, y, z, tx, this.surface(tx), 0, .62, 1.4);
    imp.state = 'drop'; imp.delay = delay; imp.t = 0;
    imp.face = Math.sign(this.riderX - tx) || -Math.sign(tx) || 1;
    imp.spinRate = 0; imp.spin = 0;
    imp.heat = .6; imp.squash = 1; imp.squashRate = 0; imp.tilt = 0; imp.lean = 0;
    imp.px = imp.x = x; imp.py = imp.y = y; imp.pz = imp.z = z;
  }

  /** All of them gone at once (a reset). */
  clear(): void {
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

  private play(name: string, volume: number, pitch: number): void {
    if (this.soundGate > 0) return;
    this.soundGate = .07;
    sfx.play(name, volume, pitch, .08);
  }

  // ---- the fixed step ------------------------------------------------------------------------

  /** `riderGuarded`: the rider is down in a bail, or otherwise can't be struck; they back off him meanwhile. */
  update(dt: number, riderX: number, riderY: number, riderAlive: boolean, riderGuarded: boolean): void {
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
      imp.px = imp.x; imp.py = imp.y; imp.pz = imp.z;
      if (imp.state === 'off') continue;
      imp.t += dt;
      this.stepImp(imp, dt);
      // The squash spring: every squash comes back, past rest and home (stretch, compression, rebound).
      imp.squashRate += (-160 * (imp.squash - 1) - 2 * .32 * 12.6 * imp.squashRate) * dt;
      imp.squash = THREE.MathUtils.clamp(imp.squash + imp.squashRate * dt, .35, 1.6);
    }
  }

  private stepImp(imp: Imp, dt: number): void {
    switch (imp.state) {
      case 'drop': {
        if (imp.t < imp.delay) { imp.px = imp.x = imp.x0; imp.py = imp.y = imp.y0; imp.pz = imp.z = imp.z0; return; }
        imp.spin += imp.spinRate * dt;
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
          this.play('broodLaunch', .35, 1.9);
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
        this.play('broodLaunch', .45, 1.45);
        return;
      }
      case 'air': {
        const u = imp.t / imp.T;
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
        if (imp.t > .05 && imp.t < .7) this.embers.trail(imp.x, imp.y + .5, imp.z, .16);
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
    this.play('broodLaunch', .22, 1.75);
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
    this.play('broodLanding', .22, 1.6);
  }

  /** The surface's roll under level x (the pipe's walls lean an imp standing on them). */
  private slope(x: number): number {
    const h = .05, d = (this.surface(x + h) - this.surface(x - h)) / (2 * h);
    return Math.atan(THREE.MathUtils.clamp(d, -3, 3));
  }

  private pop(imp: Imp): void {
    this.embers.burst(imp.x, imp.y + .45, imp.z, 16, 6, .2, 3, .8);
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
        sfx.play('crunch', .7, 1.3, .05);
        sfx.play('enemyOrganicDown', .55, 1.25, .06);
        this.embers.burst(imp.x, imp.y + .4, imp.z, 8, 4, .16, 1.5, .5);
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
    sfx.play('fruitSpun', .8, 1.1, .05);
  }

  // ---- drawing -------------------------------------------------------------------------------

  present(alpha: number): void {
    let any = false;
    for (let i = 0; i < MAX_IMPS; i++) {
      const imp = this.imps[i];
      const hidden = imp.state === 'off' || (imp.state === 'drop' && imp.t < imp.delay);
      if (hidden) { _m.makeScale(0, 0, 0); this.crust.setMatrixAt(i, _m); this.glow.setMatrixAt(i, _m); continue; }
      any = true;
      _p.set(imp.px + (imp.x - imp.px) * alpha, imp.py + (imp.y - imp.py) * alpha, imp.pz + (imp.z - imp.pz) * alpha);
      // Turned three quarters to the lens, toward where it is going; rolled to the surface; leaning into a hop.
      const sq = imp.squash, side = 1 / Math.sqrt(Math.max(.2, sq));
      _q.setFromEuler(_e.set(0, imp.face * .95, 0, 'YXZ'));
      if (imp.state === 'flung' || imp.state === 'drop') _q2.setFromAxisAngle(_v.set(0, 0, 1), imp.spin);
      else _q2.setFromAxisAngle(_v.set(0, 0, 1), imp.tilt);
      _q.premultiply(_q2);
      _q2.setFromAxisAngle(_v.set(1, 0, 0), imp.lean);
      _q.multiply(_q2);
      _s.set(side * (imp.state === 'squash' ? 1.5 : 1), sq, side * (imp.state === 'squash' ? 1.5 : 1));
      _m.compose(_p, _q, _s);
      this.crust.setMatrixAt(i, _m);
      this.glow.setMatrixAt(i, _m);
      const heat = imp.heat;
      if (heat < .6) _c.copy(EYE_COLD).lerp(EYE_WARM, heat / .6); else _c.copy(EYE_WARM).lerp(EYE_HOT, Math.min(1, (heat - .6) / .9));
      this.glow.setColorAt(i, _c);
    }
    this.crust.instanceMatrix.needsUpdate = true;
    this.glow.instanceMatrix.needsUpdate = true;
    this.glow.instanceColor!.needsUpdate = true;
    this.group.visible = any;
  }

  get diagnostics(): { state: string; x: number; y: number }[] {
    return this.imps.filter(imp => imp.state !== 'off').map(imp => ({ state: imp.state, x: +imp.x.toFixed(2), y: +imp.y.toFixed(2) }));
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const mesh of [this.crust, this.glow]) { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); mesh.dispose(); }
  }
}

/** The imps are often only twenty pixels high. Give the existing horns
 * a hot tip, with a cool edge where the dark shell crosses the copper fur. */
function basalt(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    toneMapped: false,
    vertexShader: /* glsl */`
      attribute float part;
      varying float horn;
      varying vec3 p, face;
      void main() {
        #include <beginnormal_vertex>
        #include <defaultnormal_vertex>
        face = transformedNormal;
        p = position;
        horn = part;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
      }
    `,
    fragmentShader: /* glsl */`
      varying float horn;
      varying vec3 p, face;
      void main() {
        vec3 n = normalize(face);
        float lit = dot(n,vec3(-.64,.66,.38));
        float rim = pow(1.-abs(n.z),2.);
        float glare = pow(max(0.,dot(n,normalize(vec3(-.42,.52,.74)))),12.);
        vec3 col = mix(vec3(.009,.002,.012),vec3(.115,.064,.103),smoothstep(-.48,1.,lit));
        col += vec3(.34,.23,.17)*glare;
        col += mix(vec3(.14,.41,.68),vec3(.96,.34,.05),smoothstep(-.54,.56,lit))*rim;
        vec3 q = vec3(abs(p.x),p.yz);
        float socket = length(q - vec3(.18,.66,.406));
        col *= .36+.64*smoothstep(.12,.28,socket);
        col += vec3(.55,.052,.006)*(1.-smoothstep(.086,.207,socket));
        if (horn>.5) {
          col = mix(vec3(.42,.019,.001),vec3(1.7,.76,.16),smoothstep(.938,1.16,p.y));
          col *= .76 + .47*max(0.,lit);
        }
        gl_FragColor = vec4(col,1.);
        #include <colorspace_fragment>
      }
    `,
  });
}

/** The crust: a squat round body, two horns and two feet. Its feet are at y 0, its face toward +Z. */
function impCrust(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const body = new THREE.SphereGeometry(.5, 18, 12);
  body.scale(1.05, 1, .95); body.translate(0, .52, 0);
  parts.push(body);
  const brow = new THREE.SphereGeometry(.36, 20, 10);
  brow.scale(1.25, .235, .75); brow.translate(0, .856, .197);
  const arch = brow.attributes.position;
  for (let i = 0; i < arch.count; i++) {
    const x = Math.abs(arch.getX(i));
    arch.setY(i, arch.getY(i) - .09*Math.exp(-45*x*x) - .49*x*x + .135*x);
    arch.setZ(i, arch.getZ(i) - .38*x*x);
  }
  brow.computeVertexNormals();
  parts.push(brow);
  for (const sx of [-1, 1]) {
    const horn = new THREE.ConeGeometry(.085, .34, 7);
    horn.translate(0, .17, 0); horn.rotateZ(-sx * .5); horn.translate(sx * .22, .9, .02);
    parts.push(horn);
    const foot = new THREE.SphereGeometry(.16, 10, 6);
    foot.scale(1, .55, 1.35); foot.translate(sx * .21, .07, .1);
    parts.push(foot);
    const arm = new THREE.SphereGeometry(.12, 8, 6);
    arm.scale(.8, 1.3, .8); arm.translate(sx * .5, .42, .08);
    parts.push(arm);
  }
  for (const part of parts) {
    const horn = part.type === 'ConeGeometry';
    const labels = new Float32Array(part.attributes.position.count).fill(horn ? 1 : 0);
    part.setAttribute('part', new THREE.BufferAttribute(labels,1));
  }
  const merged = mergeGeometries(parts, false)!;
  for (const part of parts) part.dispose();
  return merged;
}

/** The glow: two big eyes and a grin. */
function impGlow(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    const eye = new THREE.SphereGeometry(.13, 12, 8);
    eye.scale(.935, 1.15, .7); eye.rotateZ(-sx*.216); eye.translate(sx * .18, .636, 0);
    parts.push(eye);
  }
  const grin = new THREE.TorusGeometry(.17, .04, 6, 12, Math.PI);
  grin.rotateZ(Math.PI); grin.translate(0, .44, 0);
  parts.push(grin);
  // Set the glowing marks into the shell, even in three-quarter view.
  const merged = mergeGeometries(parts,false)!;
  const p = merged.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)/.525, y = (p.getY(i)-.52)/.5;
    p.setZ(i,.475*Math.sqrt(Math.max(0,1-x*x-y*y)) + p.getZ(i)*.594);
  }
  merged.computeVertexNormals();
  for (const part of parts) part.dispose();
  return merged;
}

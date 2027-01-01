import type { BossCast, BossPlate } from './plate';

export interface Impact {
  /** In units of one segment. Luke's last one also breaks in thirds. */
  pip: number;
  from: number;
  to: number;
  at: number;
}

// Sheet order, left to right. Each Utu cel is a single painting of all three brothers.
const luke = { grin: 0, wince: 1, weak: 2, out: 3, blink: 4, rage: 5, weakBlink: 6, fury: 7, dazed: 8 };
const petra = { shades: 0, rage: 1, weak: 2, stone: 3, shadesHit: 4, hit: 5, tears: 6, panic: 7 };
const utu = { grin: 0, blink: 1, impact: 2, bruteHit: 3, lash: 4, torch: 5, bruised: 6, exhausted: 7,
  furious: 8, battered: 9, panic: 10, out: 11 };
// Taken of his own rig (tools/king-tide/portraits.mjs). Calm holds for the first round, angry for the second, sore for the third and fury for the five bounces that end it.
// Wince and dazed are put in front of more than one of those, so his crown is the bare band in every cell: a piece that has been
// knocked off must not be back for a third of a second.
const tide = { calm: 0, blink: 1, wince: 2, angry: 3, sore: 4, fury: 5, dazed: 6, out: 7 };

// The hat goes with the fourth hit from the end, so what he does on either side of that is drawn twice.
const hank = { sly: 0, blink: 1, gloat: 2, struck: 3, worried: 4, furious: 5, spent: 6, flying: 7,
  bareGloat: 8, bareStruck: 9, worriedBlink: 10, out: 11 };

function pose(cast: BossCast, hp: number): number {
  if (cast.id === 'utu') {
    const { b, l, r } = cast.hurt;
    if (hp <= 0) return utu.out;
    // They are still conscious when the fourth pip is reached. Their bikes
    // collide a beat later, with no further change in health.
    if (l === 3 && r === 3) return b === 2 ? utu.panic : b === 1 ? utu.battered : utu.furious;
    if (l === 2 || r === 2) return utu.exhausted;
    if (l && r) return utu.bruised;
    return l ? utu.lash : r ? utu.torch : utu.grin;
  }
  if (cast.id === 'petra') {
    if (hp <= 0) return petra.stone;
    if (hp <= 1) return petra.panic;
    return cast.glasses() ? petra.shades : hp <= 4 ? petra.weak : petra.rage;
  }
  if (cast.id === 'tide') {
    if (hp <= 0) return tide.out;
    return hp <= 5 ? tide.fury : hp <= 8 ? tide.sore : hp <= 11 ? tide.angry : tide.calm;
  }
  if (cast.id === 'hank') {
    if (hp <= 0) {
      const fate = cast.fate?.() ?? 'perched';
      return fate === 'aloft' ? hank.flying : fate === 'landed' ? hank.spent : hank.out;
    }
    // On the end of the rider's wire he has other things to do than laugh.
    if (hp <= 1) return hank.flying;
    if (cast.gloat?.()) return hp <= 4 ? hank.bareGloat : hank.gloat;
    return hp <= 2 ? hank.spent : hp <= 4 ? hank.worried : hp <= 7 ? hank.furious : hank.sly;
  }
  if (hp <= 0) return cast.knockedOut?.() === false ? luke.dazed : luke.out;
  if (hp <= 1) return luke.fury;
  return hp <= 3 ? luke.weak : hp <= 6 ? luke.rage : luke.grin;
}

function recoil(cast: BossCast, hp: number, cel: number): number {
  if (cast.id === 'utu') {
    if (hp < 4) return utu.bruteHit;
    // Either of the smaller brothers can be struck twice in a row.
    const left = cast.struck('l'), right = cast.struck('r');
    return hp === 4 || left === right ? utu.impact : left ? utu.lash : utu.torch;
  }
  if (cast.id === 'petra') {
    if (hp <= 0) return petra.panic; // The last lock is already gone.
    return cel === petra.shades ? petra.shadesHit : cel === petra.rage ? petra.hit : petra.tears;
  }
  // (from his throne on he comes down on hard things, on his own weight)
  if (cast.id === 'tide') return hp < 8 ? tide.dazed : tide.wince;
  // The one that takes his hat off is still to be seen on his head.
  if (cast.id === 'hank') return hp <= 0 ? hank.flying : hp < 4 ? hank.bareStruck : hank.struck;
  // Keep his bruises and tooth gaps during the flinch. The last few
  // hits roll his eyes back before he can yell again.
  return hp <= 1 ? luke.dazed : hp <= 3 ? luke.weakBlink : luke.wince;
}

/** One presentation clock. Advancing it never writes to the fight or consumes its random numbers. */
export class BossMeter {
  readonly impacts: Impact[] = [];
  time = 0;
  breath = 0;
  intro: boolean;
  lastHit = -Infinity;
  changed = -Infinity;
  cel: number;
  health: number;
  private reaction = -1;
  private restart: number;

  constructor(readonly plate: BossPlate, readonly maxHealth: number, health: number) {
    this.health = health;
    this.restart = plate.restart;
    this.intro = (plate.cast.id === 'utu' || plate.cast.id === 'tide') && health === maxHealth;
    this.cel = pose(plate.cast, health);
  }

  update(health: number, dt: number): void {
    this.time += dt;
    // Faster breathing when hurt, without jumping to another point in the cycle.
    if (!this.down) this.breath += dt * (this.tired ? 4.9 : 3.3);
    const delta = this.health - health;
    const cel = pose(this.plate.cast, health);
    while (this.impacts.length && this.time - this.impacts[0].at >= .7) this.impacts.shift();
    if (this.restart !== this.plate.restart || delta < 0 || delta > 1) {
      // Restores and checkpoint skips are changes of scene, not hits.
      this.restart = this.plate.restart;
      this.impacts.length = 0;
      this.lastHit = this.changed = -Infinity;
      this.intro = false;
    } else {
      if (cel !== this.cel) this.changed = this.time;
      if (delta > 0) {
        this.intro = false;
        this.lastHit = this.time;
        this.reaction = recoil(this.plate.cast, health, cel);
        const pip = Math.ceil(this.health) - 1;
        this.impacts.push({ pip, from: this.health - pip, to: health - pip, at: this.time });
      }
    }
    this.cel = cel;
    this.health = health;
  }

  /** The last pip can break while the boss is still on his feet. */
  get down(): boolean {
    if (this.health > 0) return false;
    const { id } = this.plate.cast;
    if (id === 'luke') return this.cel === luke.out;
    if (id === 'hank') return this.cel === hank.out;
    return true;
  }

  /** What moves Hank besides his breath: laughter, or the wind. */
  get antic(): 'laugh' | 'flutter' | null {
    if (this.plate.cast.id !== 'hank') return null;
    return this.cel === hank.gloat || this.cel === hank.bareGloat ? 'laugh' : this.cel === hank.flying ? 'flutter' : null;
  }

  get tired(): boolean {
    const { id } = this.plate.cast;
    if (id === 'hank') return this.cel === hank.worried || this.cel === hank.spent;
    if (id === 'utu') return this.cel === utu.exhausted || this.cel === utu.battered || this.cel === utu.panic;
    if (id === 'petra') return this.cel === petra.weak || this.cel === petra.panic;
    if (id === 'tide') return this.cel === tide.sore || this.cel === tide.fury;
    return this.cel === luke.weak || this.cel === luke.fury;
  }

  /** Blink and impact drawings are inserts. Reduced motion holds the standing expression. */
  portrait(motion: boolean): number {
    const age = this.time - this.lastHit;
    if (!motion) return this.cel;
    // A hand strike has a longer follow-through than a returned ball.
    // Show the glare while he is still seeing stars. Save the grin for
    // when he has his hand back under control.
    const ape = this.plate.cast.id === 'luke';
    if (age < (ape && this.health >= 1 ? .49 : .31)) return this.reaction;
    if (ape && this.cel === luke.grin && age < 1.44) return luke.rage;
    const phase = this.time % 6.7;
    if (age > .7 && ((phase > 2.21 && phase < 2.34) || (phase > 5 && phase < 5.11))) {
      const { id } = this.plate.cast;
      if (id === 'utu' && this.cel === utu.grin) return utu.blink;
      if (id === 'tide' && this.cel === tide.calm) return tide.blink;
      if (id === 'luke' && this.cel === luke.grin) return luke.blink;
      if (id === 'luke' && this.cel === luke.weak) return luke.weakBlink;
      if (id === 'hank' && this.cel === hank.sly) return hank.blink;
      if (id === 'hank' && this.cel === hank.worried) return hank.worriedBlink;
    }
    return this.cel;
  }
}

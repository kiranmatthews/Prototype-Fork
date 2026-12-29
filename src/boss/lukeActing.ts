import * as THREE from 'three';
import { sfx } from '../audio';
import { colossusVoice } from './calderaVoice';
import type { Side } from './titanRig';

/** Time from the board leaving the hand to the palm reaching his face. */
export const SLAP_DELAY = .5;
/** Keep the death shot through both laughs and the breath at the end. */
export const LUKE_LAUGH_TIME = 5.35;

// Cuts in reactions.mp3 in seconds. The silences between cuts keep codec padding
// out of the transients. Decode only for this encounter, including on a cold start.
const clips = {
  roar: [ .1, 2.375], bark: [2.6, .94], snarl: [3.7, 1.96], growl: [5.8, 2.18],
  chuckle: [8.1, 2.265], cackle: [10.5, 2.797],
  sniff: [13.4, 1.055], wipe: [14.6, 1.15],
  pluck: [15.9, .42], plip: [16.4, .35], plop: [16.9, .42], splat: [17.4, 1.425],
} as const;
const breaths = { hitch: [.05,1.221], blast: [1.319,1.686], volley: [3.05,1.077] } as const;
type Call = 'roar' | 'bark' | 'snarl' | 'growl' | 'chuckle' | 'cackle';
type Effect = Exclude<keyof typeof clips, Call>;
let recordings: Promise<AudioBuffer | null> | undefined;

let nasal: Promise<AudioBuffer | null> | undefined;

async function load(name: string): Promise<AudioBuffer | null> {
  try {
    const file = await fetch(import.meta.env.BASE_URL + 'enemies/monkey-luke/' + name + '.mp3');
    if (file.ok) return await new OfflineAudioContext(1, 1, 48000).decodeAudioData(await file.arrayBuffer());
  } catch { /* A missing sound bank must never stop the round from starting. */ }
  return null;
}

// Envelopes follow the vowels of each take in source time, including the uneven
// spacing between individual laughs. Playback pitch changes both clocks together.
const ease = THREE.MathUtils.smoothstep;
function pulse(t: number, a: number, b: number, c: number, d: number): number {
  return ease(t, a, b) * (1 - ease(t, c, d));
}
function vowel(call: Call, t: number): number {
  const beat = (at: number, length: number) => pulse(t, at-.067, at+.03, at+length*.58, at+length+.064);
  switch (call) {
    case 'bark': return pulse(t, 0, .115, .314, .61);
    case 'snarl': return Math.max(.44*beat(.105,.292), pulse(t,.303,.487,.916,1.49), .52*beat(1.44,.14));
    case 'roar': return pulse(t,.02,.59,1.37,1.99) *
      (.956+.044*Math.sin(18*t)-.268*pulse(t,.651,.81,.832,1.013));
    case 'growl': return Math.max(.24*pulse(t,0,.22,.75,.95),pulse(t,.47,.94,1.225,1.891));
    case 'chuckle': return Math.max(.66*beat(.16,.52),beat(.882,.176),.9*beat(1.21,.174),.44*beat(1.563,.185),.31*beat(1.94,.083));
    case 'cackle': return Math.max(.89*beat(.127,.313),beat(.586,.126),beat(.812,.127),
      .94*beat(1.115,.134),.92*beat(1.413,.14),.76*beat(1.742,.205),.851*pulse(t,1.923,2.111,2.294,2.622));
  }
}

export interface LukePose {
  /** Anger, amusement, nose compression, vocal effort. */
  readonly face: THREE.Vector4;
  /** Sustained anger, black eye, last point, knockout. */
  readonly damage: THREE.Vector4;
  /** Weight and offsets for the two briefly unfocused pupils. */
  readonly dizzy: THREE.Vector3;
  /** A glance through the good eye before he doubles over again. */
  peek: number;
  /** Seconds either side of the cheek strike, independent of the next move. */
  slap: number;
  hand: Side;
  /** Deck-space contact, before either the board or wrist leaves it. */
  readonly stomp: THREE.Vector3;
  /** Which pose the striking hand needs to reach next. */
  recovery: 'free' | 'flick' | 'carry';
  hp: number;
  restart: number;
  time: number;
  pitch: number;
  yaw: number;
  roll: number;
  gape: number;
  flare: number;
  /** Hold the bite partway shut on a blast, almost closed on a shot. */
  snort: number;
  /** Signed left/right pressure of a fist planted in the bowl. */
  press: number;
  shoulders: number;
  drawBack: number;
  /** Time from the first release. Later rounds let go in two pairs. */
  wipe: number;
  drops: readonly number[];
  lastDrop: number;
}

/** A performance on the drawn bones. Mouth and knuckle motion can steer
 * the lens and effects, while all hit volumes stay on the fixed step. */
export class LukeActing {
  readonly ready: Promise<void>;
  private buffer: AudioBuffer | null = null;
  private nose: AudioBuffer | null = null;
  private readonly pose: LukePose = {
    damage: new THREE.Vector4(), hp: 9, restart: 0, time: 0,
    dizzy: new THREE.Vector3(), stomp: new THREE.Vector3(), peek: 0, slap: 10, hand: 'l', recovery: 'free',
    face: new THREE.Vector4(), pitch: 0, yaw: 0, roll: 0, gape: 0, flare: 0, snort: 0, shoulders: 0, drawBack: 0,
    wipe: -10, drops: [], lastDrop: 0, press: 0,
  };
  private call: Call = 'roar';
  private since = -Infinity;
  private carry = 0;
  private hurtAt = -Infinity;
  private slapAt = -Infinity;
  private laughAt = -Infinity;
  private breathAt = 0;
  private secondLaugh = false;
  private lastLaugh = false;
  private lens = false;
  private cries = 0;
  private rate = 1;
  private stop: (() => void) | null = null;
  private now = 0;
  private step = 0;

  constructor() {
    this.ready = typeof OfflineAudioContext === 'undefined' ? Promise.resolve() :
      Promise.all([recordings ??= load('reactions'), nasal ??= load('sneezes')]).then(([voice, nose]) => {
        this.buffer = voice; this.nose = nose;
      });
  }

  reset(): void {
    this.stop?.(); this.stop = null;
    this.since = this.hurtAt = this.slapAt = this.laughAt = -Infinity;
    this.breathAt = -Infinity;
    this.secondLaugh = false;
    this.lens = false;
    this.pose.restart++;
    this.pose.slap = 10;
    this.carry = 0;
    this.step = 0;
  }

  /** Same interpolated performance the lens and skin see this frame. */
  get reaction(): Readonly<LukePose> { return this.pose; }

  /** A pop earns the rebound immediately. His portrait, meter and
   * injuries all change on the second beat, when his hand lands. */
  shownHealth(hp: number): number {
    return this.now < this.slapAt-1e-7 ? hp+1 : hp;
  }

  pop(hand: Side, recovery: LukePose['recovery'], x: number, y: number): void {
    this.pose.stomp.set(x,y+.246,.66);
    this.pose.hand = hand;
    this.pose.recovery = recovery;
    this.slapAt = this.now + SLAP_DELAY;
  }

  /** Return the struck hand exactly once, on the step its palm lands.
   * The release into a new windup may overlap the tail of the recoil. */
  update(dt: number): Side | null {
    const last = this.now;
    this.now += dt; this.step = dt;
    if (last < this.slapAt-1e-7 && this.now >= this.slapAt-1e-7) {
      this.hurt();
      return this.pose.hand;
    }
    if (this.secondLaugh && this.now >= this.breathAt+.116) {
      this.secondLaugh = false;
      this.sing(this.call === 'chuckle' ? 'cackle' : 'chuckle', this.lens ? 1.027 : 1.061, .933);
    }
    return null;
  }

  private play(name: keyof typeof clips | keyof typeof breaths, volume: number, rate: number, voice: boolean, delay = 0): void {
    const nasal = name === 'hitch' || name === 'blast' || name === 'volley';
    const buf = nasal ? this.nose : this.buffer;
    if (!buf) return;
    const [offset, length] = nasal ? breaths[name] : clips[name];
    sfx.synth('luke-' + name, (ctx, out, now) => {
      const source = ctx.createBufferSource();
      source.buffer = buf;
      source.playbackRate.value = rate;
      source.connect(out);
      source.start(now + delay, offset, length);
      if (voice) this.stop = () => {
        const t = ctx.currentTime;
        out.gain.cancelScheduledValues(t);
        out.gain.setTargetAtTime(0, t, .023);
        source.stop(t + .1);
      };
      source.onended = () => source.disconnect();
      return delay + length / rate;
    }, volume);
  }

  wet(name: Effect, volume: number, pitch = 1): void { this.play(name, volume, pitch, false); }

  breath(name: keyof typeof breaths, pitch = 1): void {
    if (this.laughing && this.now-this.laughAt < LUKE_LAUGH_TIME) return;
    if (this.nose) this.play(name, name === 'hitch' ? .465 : name === 'blast' ? .83 : .746, pitch, false);
    else if (name === 'hitch') colossusVoice.inhale(1.1 / pitch);
    else colossusVoice.kick();
  }

  private get laughing(): boolean { return this.call === 'cackle' || this.call === 'chuckle'; }

  /** A call can be interrupted with the jaw wide open. Sample the outgoing
   * effort on the simulation clock, even if no frame was drawn that step. */
  private effort(time: number): number {
    const age = Math.max(0, time-this.since);
    return this.carry*(1-ease(age,0,.16));
  }

  /** One throat. Damage and a kill interrupt a wind-up, never the reverse. */
  private sing(name: Call, rate: number, volume: number, delay = 0): void {
    this.stop?.(); this.stop = null;
    const t = (this.now-this.since)*this.rate;
    const open = this.laughing || t >= clips[this.call][1] ? 0 : vowel(this.call,t);
    this.carry = open + (1-open)*this.effort(this.now);
    this.call = name; this.since = this.now; this.rate = rate;
    if (this.buffer) this.play(name, volume, rate, true, delay);
    else if (this.laughing) colossusVoice.laugh();
    else if (name === 'bark') colossusVoice.grunt();
    else colossusVoice.roar(clips[name][1] / rate);
  }

  roar(name: 'roar' | 'bark' | 'snarl' | 'growl', rate = 1): void {
    const t = (this.now - this.since) * this.rate;
    if (this.laughing && this.now-this.laughAt < LUKE_LAUGH_TIME) return;
    if (t < clips[this.call][1] - .31 && (this.now-this.hurtAt < 1.18 || name === 'bark')) return;
    this.sing(name, rate, name === 'bark' ? .63 : .91);
  }

  // The defeat howl follows the final yelp while normal calls are still held.
  howl(): void { this.sing('roar', .85, .96); }

  hurt(final = false): void {
    this.hurtAt = this.now;
    const hit = this.cries++;
    // The hit rings during hit-stop. The first consonant breaks through it
    // as the frozen pose releases. A final short yelp hands off to the howl.
    this.sing(final ? 'bark' : (['snarl', 'growl', 'roar'] as const)[hit%3], final ? .83 : 1.04-.036*(hit%5), 1, final ? .276 : .105);
  }

  laugh(lens: boolean): void {
    this.hurtAt = this.slapAt = -Infinity;
    this.laughAt = this.now;
    this.lens = lens;
    // Take a breath between two different reads. Save the big open
    // cackle for the reveal as Bone Man slides down the glass.
    this.lastLaugh = !lens && !this.lastLaugh;
    this.secondLaugh = true;
    this.sing(this.lastLaugh ? 'cackle' : 'chuckle', this.lastLaugh ? 1.048 : 1.096, .99);
    this.breathAt = this.now+clips[this.call][1]/this.rate;
  }

  sample(alpha: number, wipe: number, defeat: number, drops: readonly number[],
    sneeze = -10, small = false, hp = 9): LukePose {
    const pose = this.pose, time = this.now-(1-alpha)*this.step;
    // A held contact frame can be displayed with alpha zero. Start
    // the visual strike with its sound even then, never a frame later.
    const slap = pose.slap = this.now >= this.slapAt-1e-7 ?
      THREE.MathUtils.clamp(time-this.slapAt,0,10) : time-this.slapAt;
    const side = pose.hand === 'l' ? 1 : -1;
    hp = this.shownHealth(hp);
    const t = Math.min(3, Math.max(0, time-this.since)*this.rate);
    const age = Math.min(3, time-this.hurtAt);
    const live = t < clips[this.call][1];
    const open = live ? vowel(this.call, t) : 0;
    const gloat = Math.min(LUKE_LAUGH_TIME,time-this.laughAt);
    pose.peek = this.laughing ? pulse(time-this.breathAt,-.234,-.041,.103,.296) : 0;
    const laugh = this.laughing ? Math.max(.724*pulse(gloat,0,.192,4.78,5.24),
      pulse(t,0,.163,clips[this.call][1]-.42,clips[this.call][1])) : 0;
    const vowelIn = this.laughing ? 0 : open;
    const voice = vowelIn+(1-vowelIn)*this.effort(time);
    const fury = pulse(age,.042,.246,1.814,2.731)*(1-ease(defeat,.32,1.024));
    // Read the clenched wince on the impact frame itself, while the hit
    // pause holds the jaw spring. Let the following roar open the mouth.
    const sting = 1-ease(age,.081,.239);
    const tension = Math.max(fury,voice*.58,sting) * (1-laugh);
    // Laughter rocks him back on each vowel. On a hit his first recoil is
    // the authored flinch, followed by a short shake and a long, low glare.
    const shudder = pulse(age,.186,.34,.61,.97);
    const clench = fury*pulse(age,1.272,1.566,1.67,2.08);
    pose.pitch = -.164*voice - laugh*(.102+.092*open) + .111*fury + .034*shudder*Math.sin(32*age) + .043*clench + .063*sting;
    // One continuous sway across both takes, even when the local
    // syllable clock (t) resets for the second laugh.
    pose.yaw = .097*shudder*Math.sin(23*age) + .079*laugh*Math.sin(6*gloat);
    pose.roll = .042*shudder*Math.sin(23*age+.61) + .086*laugh*Math.sin(5*gloat+.41);
    pose.gape = Math.max(voice*.692, laugh*(.099+.504*open), clench*.116);
    pose.shoulders = laugh*(.116+.884*open)+.42*voice+.29*fury+.34*clench;
    pose.drawBack = this.laughing && this.lens ? pulse(gloat,.647,1.363,2.293,2.965) : 0;
    pose.yaw += .129*laugh*Math.sin(gloat*2.57);
    pose.pitch += .116*pose.peek+.097*laugh*pulse(gloat,1.81,2.31,2.44,2.86);
    pose.wipe = wipe - (1-alpha)*this.step;
    pose.drops = drops;
    pose.lastDrop = Math.max(...drops);
    const scrub = pulse(pose.wipe,-.868,-.677,-.419,-.206);
    const snuff = pulse(pose.wipe,-1.34,-1.,-.931,-.664);
    pose.pitch += -.092*snuff + .048*scrub;
    pose.roll += .104*scrub;
    // A double hitch of the breath, a few frames of anticipation with his
    // eyes pinched shut, then a snap forward and the delayed jaw follow.
    const s = sneeze-(1-alpha)*this.step;
    const hitch = small ? pulse(s,-.68,-.3,-.148,-.006) :
      .57*pulse(s,-1.34,-.97,-.92,-.61) + pulse(s,-.71,-.34,-.12,-.018);
    const blow = pulse(s,-.056,.096,.147,small ? .37 : .53);
    const settle = pulse(s,.196,.405,.453,.716);
    const power = (small ? .67 : 1)*(1-laugh);
    pose.flare = power*(blow-.28*hitch);
    pose.pitch += power*(-.176*hitch+.155*blow-.062*settle);
    pose.roll += power*(.098*hitch-.081*blow+.022*settle);
    pose.gape = Math.max(pose.gape, power*(.38*hitch+.96*blow));
    pose.shoulders += power*(1.72*hitch-.54*blow+.26*settle);
    const pinch = pulse(s,-.238,-.039,.108,small ? .24 : .45);
    // The pressure goes through the nose in the final exchange. Lead
    // with the chin, bite down into the blast and let go on the rebound.
    pose.snort = (small ? pulse(s,-.838,-.289,.142,.397) : .626*pulse(s,-.25,-.015,.173,.485))*(1-laugh);
    if (small) pose.pitch -= (.206*pulse(s,-.92,-.457,-.14,.104)+.046*pinch)*(1-laugh);
    pose.face.set(tension, laugh, Math.min(1,scrub+.24*snuff+(.38*hitch+pinch)*(1-laugh)), Math.max(open,voice));
    // A new bruise comes up under the palm. Earlier ones stay put.
    // Scrubbing back to a checkpoint restores the whole expression.
    const show = ease(slap,.006,.147);
    const anger = hp <= 6 && hp > 3 ? (hp === 6 ? show : 1) : 0;
    const bruised = hp <= 3 ? (hp === 3 ? show : 1) : 0;
    const last = hp <= 1 ? (hp === 1 ? show : 1) : 0;
    const ko = ease(defeat,.171,.494);
    pose.time = time; pose.hp = hp;
    pose.damage.set(anger,bruised,last,ko);
    // His eyes lead the incoming hand. The head turns away from the
    // blow, rebounds once and lowers into a sustained teeth-baring glare.
    const anticipate = pulse(slap,-.487,-.291,-.141,.046);
    const flatten = pulse(slap,-.052,.037,.074,.213);
    const throwBack = pulse(slap,-.026,.115,.145,.443);
    const overshoot = pulse(slap,.179,.362,.423,.692);
    // Keep both eyes unfocused until the departing fingers have
    // cleared them. Then pick up the board in one quick look.
    const daze = pulse(slap,.104,.209,.556,.717);
    const turn = throwBack - .41*overshoot;
    pose.yaw += side*(.161*anticipate-.382*turn);
    pose.roll += side*(.218*turn-.068*anticipate-.069*daze)-ko*(.31-.07*Math.sin(time*7.4));
    pose.pitch += -.14*throwBack+.105*overshoot-.07*anticipate;
    pose.shoulders += .46*anticipate - .39*flatten;
    pose.face.z = Math.max(pose.face.z,.92*flatten);
    pose.dizzy.set(daze,-.42*Math.sin(19*slap),.057+.32*Math.cos(19*slap));
    const glare = hp < 9 ? .57+.14*anger+.273*bruised+.11*last : 0;
    const rage = Math.max(glare,anticipate,pose.face.x)*(1-.63*daze);
    pose.face.x = Math.min(1,rage*(1-laugh)*(1-.81*scrub)*(1-ko));
    const grit = pose.face.x*(1-scrub)*(1-pose.snort);
    pose.gape = Math.max(pose.gape,.14*grit+.321*daze);
    pose.flare += .25*grit*(.6+.4*Math.sin(7.6*time));
    pose.shoulders += .181*grit;
    return pose;
  }
}

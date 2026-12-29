import { sfx } from '../audio';
import { clamp, Dice, follow, lerp, smooth } from './gorgonKit';
import { AIMED, FLIGHT, ROPE, type Death, type HankFight, type Note, type Red } from './hankFight';
import type { Part, Stage } from './hankStage';
import { aside, bake, caws, choke, crickets, LINES, live, mouth, rumble, says, semis, SOUND, squawk, strain, tumble, wheat, whirl, wind, wings, wire, type Caw, type Goes, type Going, type Manner, type Sound, type Word } from './hankSounds';

// WHEN ALL OF IT IS HEARD. How each thing sounds is told in hankSounds; this reads the fight and says which, how loud and from where.
//
// Three rules hold all through it.
// HE HAS ONE MOUTH. Whatever he says stops whatever he was saying, unless that mattered more; straining and gurgling are the same
//   mouth held open, and wait while he speaks.
// HIS HEAD STOPS, AND SO DOES HE. He strains before every blow, higher and higher, and .55 s before it he is quiet, there is one dry
//   knock of wood, and the wind holds its breath. It is the same knock in every round. Whoever shuts his eyes has that to go by.
// THE LINE TELLS THE RIDER HOW HE SWINGS. It hums as high and as loud as he goes fast, and where he tops out it has a note, a step up
//   for every fifteen degrees. Nothing is laid over it for long.
//
// What goes on sounding is asked for at every step, and if nobody asks for it, it is gone within the second: by a pause (the game
// silences everything there is), by the end of the level, or by anything else that stops the steps.

type Dials<K extends string> = Record<K, number>;
/** How long one of them is taken out for (s). It is made afresh before that is up. */
const LEASE = 120;

/** Something that goes on sounding for as long as it is asked for. */
class Held<K extends string> {
  private on: { ctx: AudioContext; out: GainNode; loud: number; going: Going<K>; level: number; at: Partial<Dials<K>>; born: number; seen: number; beat: number } | null = null;
  private idle = 0; private retry = 0;
  constructor(private readonly id: string, private readonly vol: number, private readonly make: () => Goes<K>) {}

  /** Once a step: so loud, with its dials so; `quick` is how soon it gets there (s). */
  play(dt: number, level: number, dials: Dials<K>, quick = .03): void {
    // (a pause has been at it, or it has run its time: that one is done with)
    if (this.on) { const { ctx, out, loud, seen, born } = this.on, now = ctx.currentTime; if (now - seen > .25 || out.gain.value < loud * .5 || now - born > LEASE - 5) this.stop(); }
    if (!this.on) {
      if (level <= .003 || (this.retry -= dt) > 0) return;
      this.retry = .4; this.begin(dials); if (!this.on) return; this.retry = 0;
    }
    const on = this.on as NonNullable<typeof this.on>, now = on.ctx.currentTime; on.seen = now;
    for (const key in dials) { const v = dials[key], was = on.at[key] as number; if (Math.abs(v - was) > Math.abs(was) * .004 + .0008) { on.at[key] = v; for (const [param, k] of on.going.dials[key]) param.setTargetAtTime(v * k, now, quick); } }
    if (Math.abs(level - on.level) > .003 || (on.beat -= dt) <= 0) {
      const p = on.going.level; p.cancelScheduledValues(now); p.setTargetAtTime(level, now, quick); p.setTargetAtTime(0, now + .7, .08); on.level = level; on.beat = .25;
    }
    if (level > .003) this.idle = 0; else if ((this.idle += dt) > .8) this.stop();
  }
  private begin(dials: Dials<K>): void {
    sfx.synth(this.id, (ctx, out, now) => {
      const going = this.make()(ctx, out); for (const key in dials) for (const [param, k] of going.dials[key]) param.setValueAtTime(dials[key] * k, now);
      going.level.setValueAtTime(0, now); for (const s of going.sources) s.start(now); going.sources[0].onended = () => { try { out.disconnect(); } catch { /* gone already */ } };
      this.on = { ctx, out, loud: out.gain.value, going, level: 0, at: { ...dials }, born: now, seen: now, beat: 0 }; this.idle = 0; return LEASE;
    }, this.vol);
  }
  stop(): void {
    const on = this.on; if (!on) return; this.on = null; this.idle = this.retry = 0;
    try { const now = on.ctx.currentTime, p = on.going.level; p.cancelScheduledValues(now); p.setTargetAtTime(0, now, .014); for (const s of on.going.sources) s.stop(now + .1); } catch { /* it had stopped */ }
  }
}

/** Where a sound is: so far to one side, and going to so far over so many seconds; after so long; and no sooner after the last of its kind than that. */
interface Place { x?: number; to?: number; over?: number; wait?: number; gap?: number }

export class HankVoice implements Part {
  /** For how he puts it, and nothing that matters. */
  private readonly dice = new Dice(0x4a7);
  /** Seconds since the stop began; and how long ago each thing was last heard. */
  private t = 0; private readonly last = new Map<string, number>();
  private readonly later: { at: number; what: () => void }[] = [];
  /** What is in the air at the moment, so that it can be taken out of it. */
  private flying: { ctx: AudioContext; out: GainNode; until: number }[] = [];
  /** What he is saying: until when, and how much it matters. */
  private talk: { ctx: AudioContext; out: GainNode; until: number; rank: number } | null = null; private talking = 0;
  private hollow = 0;

  // What there is that goes on.
  private readonly wire = new Held('hankWire', .8, () => wire);
  private readonly wind = new Held('hankWind', 1, () => wind);
  private readonly wheat = new Held('hankWheat', 1, () => wheat);
  private readonly strain = new Held('hankStrain', .62, () => strain(this.hollow));
  private readonly whirl = new Held('hankWhirl', .9, () => whirl);
  private readonly live = new Held('hankLive', 1.1, () => live);
  private readonly rumble = new Held('hankRumble', .9, () => rumble);
  private readonly tumble = new Held('hankTumble', .55, () => tumble);
  private readonly crickets = new Held('hankCrickets', .4, () => crickets);
  private readonly all = [this.wire, this.wind, this.wheat, this.strain, this.whirl, this.live, this.rumble, this.tumble, this.crickets];

  // How it stood a step ago.
  private act = ''; private actT = 0; private angle = 0; private pass = 0; private wound = 0; private readonly knocked = new WeakSet<Red>(); private readonly crowZ: number[] = [];
  /** What he had to do and how far on with it he is (0..1): it may be hurried, and never goes back. */
  private from = 1; private strained = 0;
  /** He has got him: there is nothing to say now but that. */
  private got = false;
  /** How hard it blows, and a gust on top of that; and how much of everything that is not the blow is let through (1: all of it). */
  private blow = 0; private gust = 0; private hush = 1; private hushed = 0;
  /** What he has said, so that he says something else. These go on from one try to the next. */
  private turn = { ride: 0, shout: 0, hup: 0, laugh: 0, crow: 0 }; private remark = 0;

  constructor(readonly stage: Stage) {}

  reset(fight: HankFight): void {
    this.quiet(); this.t = 0; this.last.clear(); this.dice.reset(0x4a7 + fight.stop * 31); this.act = this.beat = ''; this.actT = this.angle = this.pass = this.wound = 0; this.crowZ.length = 0; this.from = 1; this.strained = this.gust = this.hushed = 0; this.hush = 1; this.remark = 1.1; this.got = false;
    // (the first of these is behind the curtain: what has to be worked out beforehand is worked out there)
    sfx.synth('hankBake', ctx => { bake(ctx); return .05; }, .01); this.blow = BLOW[fight.stop] * .6; this.hollow = clamp(fight.lost / 9, 0, 1);
  }
  present(_alpha: number): void { /* nothing to see */ }
  dispose(): void { this.quiet(); }
  /** Not another sound. */
  private quiet(): void {
    for (const one of this.all) one.stop(); this.later.length = 0;
    for (const { ctx, out, until } of this.flying.splice(0)) if (until > ctx.currentTime) fade(ctx, out, .03); this.talk = null; this.talking = this.stage.mouth = 0;
  }

  // ------------------------------------------------------------- one at a time --

  private shot(id: string, vol: number, sound: Sound, o: Place = {}): number {
    if (this.t - (this.last.get(id) ?? -99) < (o.gap ?? .06)) return 0; this.last.set(id, this.t); let long = 0;
    sfx.synth(`hank${id}`, (ctx, out, now) => {
      const at = now + (o.wait ?? 0), x = o.x ?? 0; long = (o.wait ?? 0) + sound(ctx, aside(ctx, out, at, x, o.to ?? x, o.over ?? 0), at);
      this.flying = this.flying.filter(one => one.until > now); this.flying.push({ ctx, out, until: now + long }); return long;
    }, vol);
    return long;
  }
  /** He says something, from where he is; if he is in the middle of something that matters more, he does not. */
  private say(id: string, line: readonly Word[] | Sound, rank: number, vol = 1, o: Place & { manner?: Manner; near?: number } = {}): void {
    if (this.talk && this.talking > 0) { if (rank < this.talk.rank) return; fade(this.talk.ctx, this.talk.out, .012); }
    const sound = typeof line === 'function' ? line : says(line, { hollow: this.hollow, ...o.manner }), long = this.shot(id, vol * VOICE * (1 + .4 * this.hollow) * (o.near ?? this.near), sound, { x: this.side, gap: 0, ...o });
    const last = this.flying[this.flying.length - 1]; if (long && last) { this.talk = { ...last, rank }; this.talking = long; this.line = typeof line === 'function' ? null : line; this.into = -(o.wait ?? 0); }
  }
  /** What he is in the middle of saying, and how far into it he is (s). How wide his mouth is, is in the words. */
  private line: readonly Word[] | null = null; private into = 0;
  private wide(): number {
    let t = this.into; if (this.talking <= 0 || t < 0) return 0; if (!this.line) return .7 * Math.min(1, this.talking * 6);
    for (const [seconds, , , lip, into, loud = 1, after = .03] of this.line) { if (t < seconds) return lerp(lip, into, t / seconds) * (.45 + .45 * Math.min(1, loud)); if ((t -= seconds) < after) return .04; t -= after; }
    return 0;
  }
  private crow(list: readonly Caw[], vol: number, x: number, o: Place = {}): void { this.shot('Crow', vol, caws(list), { x, gap: .3, ...o }); }
  private after(seconds: number, what: () => void): void { this.later.push({ at: this.t + seconds, what }); }
  /** Everything but the blow is held down to so much for so long. */
  private hold(to: number, seconds: number): void { this.hush = Math.min(this.hush, to); this.hushed = Math.max(this.hushed, seconds); }
  private beat = '';
  /** How far to the side he is heard, and how near. */
  private side = 0; private near = 1;
  private place(fight: HankFight): void {
    const h = fight.hank, r = fight.rider, home = fight.act === 'pole'; this.side = home ? .12 : clamp((h.x - r.x * .2) / 14, -.75, .75);
    this.near = home || fight.act === 'thrown' ? 1 : 1 / (1 + (Math.hypot(h.x - r.x, h.y - r.y, h.z) / 21) ** 2);
  }

  // ------------------------------------------------------------------- a step --

  step(dt: number, fight: HankFight, notes: readonly Note[]): void {
    this.t += dt; this.talking = Math.max(0, this.talking - dt); this.into += dt; this.hollow = clamp(fight.lost / 9, 0, 1); this.place(fight);
    this.hushed -= dt; if (this.hushed <= 0) this.hush += (1 - this.hush) * follow(6, dt);
    for (let i = 0; i < this.later.length;) if (this.later[i].at <= this.t) this.later.splice(i, 1)[0].what(); else i++;
    const begun = fight.act !== this.act || fight.actT < this.actT; this.act = fight.act; this.actT = fight.actT;
    for (const note of notes) this.hears(note, fight);
    if (begun && !this.got) this.begins(fight);
    // (left alone, he goes over what there is left of him, and is not pleased with it)
    if (fight.beat !== this.beat) { this.beat = fight.beat; if (this.beat === 'rest') this.after(.7, () => this.say('Mutter', this.turn.ride++ % 2 ? LINES.sizes : LINES.mutter, 1, .85)); }
    this.aims(fight); this.meanwhile(dt, fight); this.goes(dt, fight); this.stage.mouth = this.wide();
  }

  /** He has begun on something. */
  private begins(fight: HankFight): void {
    const { act, side } = fight, turn = this.turn;
    if (act === 'draw' || act === 'whirl' || act === 'conduct') { this.from = Math.max(AIMED + .2, fight.due > 90 ? 1.5 : fight.due); this.strained = 0; if (this.talk && this.talking > 0 && this.talk.rank < 2) { fade(this.talk.ctx, this.talk.out, .02); this.talking = 0; } }
    switch (act) {
      case 'post':
        // (stiff as a post, with a crow on each arm; or up on his wire, looking somebody over)
        if (fight.beat === 'overture') { this.after(.3, () => this.crow([{ throat: .92, for: .34 }], .5, .3)); this.after(.95, () => this.crow([{ throat: 1.95, for: .1, bend: 1.2, loud: .7 }], .5, .42)); }
        else this.after(.45, () => this.say('Sizes', LINES.sizes, 1, .9));
        break;
      case 'notice': this.say('Notice', LINES.notice, 2); this.after(.62, () => { this.shot('Wings', .5, wings(.7, 13, 17), { x: .4 }); this.crow([{ throat: 1.1, for: .16 }, { throat: 1.2, for: .16, at: .2 }, { throat: 1.9, for: .08, at: .33, bend: 1.3 }], .42, .45); }); break;
      case 'ride': this.remark = .75; break;
      case 'wind': this.say('Whoa', LINES.whoa, 2, 1, { to: this.side * .3 }); this.shot('Winding', .62, SOUND.winding(.85), { x: this.side }); break;
      case 'free': this.say('Free', LINES.free, 2); this.shot('Shaken', .3, wings(.35, 19, 11), { x: this.side }); break;
      case 'gloat': this.laughs(1); break;
      case 'serve': this.say('Serve', LINES.serve, 1, .9); break;
      case 'return': if (fight.rally) this.say('Bat', LINES.bat, 1, .85, { wait: .42 }); break;
      case 'swipe': this.say('Late', LINES.late, 2, 1, { wait: .12 }); this.shot('Swipe', .4, SOUND.whoosh(.42), { x: this.side + side * .2, to: this.side - side * .3, over: .4, wait: .12 }); break;
      // (he has first to finish what he had to say about the boots)
      case 'cut': this.after(.44, () => this.say('Sly', LINES.sly, 2, 1.1)); this.after(.72, () => this.shot('Draw', .5, SOUND.draw, { x: .1 })); break;
      case 'draw': this.shot('Draw', .4, SOUND.draw, { x: side * .6 }); break;
      case 'whirl': turn.hup++; break;
    }
  }

  /** The one cue there is: whatever it is that is about to come, his head stops first. */
  private aims(fight: HankFight): void {
    for (const red of fight.reds) {
      const left = red.left - (red.by === 'pumpkin' ? FLIGHT : 0); if (left > AIMED + 1e-4 || this.knocked.has(red)) continue;
      this.knocked.add(red); if (left < .2 || red.done) continue;
      this.shot('Knock', .95, SOUND.knock, { gap: .15 }); this.hold(.3, .42);
    }
  }

  /** The fight has said so. */
  private hears(note: Note, fight: HankFight): void {
    const { side, n } = note, turn = this.turn, r = fight.rider, x = clamp(note.x / 13, -.8, .8), here = clamp(r.x / 16, -.55, .55);
    switch (note.say) {
      case 'pop': case 'pop-big': this.shot('Ramp', .6, SOUND.ramp(note.say === 'pop-big'), { x: here }); break;
      case 'lift': this.shot('Twang', .5, SOUND.twang(.2), { x: here }); this.gust = 1; break;
      case 'land': this.shot('Land', .5, SOUND.land, { x: here }); break;
      // (a note for how far he got: a step up for every fifteen degrees)
      case 'top': if (r.alive && n > 16) this.shot('Top', .12 + .1 * smooth((n - 16) / 80), SOUND.ting(semis(STEPS[clamp(Math.floor(n / 15), 1, STEPS.length) - 1])), { x: side * .5, gap: .35 }); break;
      case 'reap': this.say('Shout', LINES.shout[turn.shout++ % LINES.shout.length], 3, 1, { x: side * .75, to: 0, over: .6 }); this.shot('Whoosh', .6, SOUND.whoosh(1.15), { x: side * .9, to: -side * .12, over: 1.1 }); this.hold(.7, .5); break;
      case 'sling': this.say('Hup', LINES.hup[turn.hup % LINES.hup.length], 2); this.shot('Sling', .5, SOUND.twang(.8), { x: this.side, to: side * .6, over: .3 }); break;
      case 'whiz': this.shot('Pass', fight.beat === 'green one' ? .5 : .8, SOUND.pass, { x: side * .8 }); break;
      case 'near': this.shot('Near', .42, SOUND.near, { x, gap: .5 }); break;
      case 'open': this.shot('Open', .42, SOUND.open, { x }); break;
      case 'shut': this.shot('Shut', .5, SOUND.shut, { x: side * .5 }); if (turn.crow++ % 2) this.after(.7, () => this.jeer(.4, -side * .5)); break;
      case 'tock': {
        const lost = fight.lost;
        if (fight.act === 'capped') { this.shot('Splat', .95, SOUND.splat, { x: this.side }); this.say('Squawk', squawk(lost), 4, 1.15, { wait: .2 }); }
        else { this.shot('Thump', 1, SOUND.thump(n / 4.5, (lost - 1) / 8), { x: x * .7 }); this.say('Squawk', squawk(lost), 4, 1.1, { wait: .07, to: this.side + side * .2, over: .7, near: 1 }); }
        this.hold(.45, .25); if (lost % 2) this.after(.55, () => this.crow([{ throat: 1.06, for: .2, bend: 1.15 }, { throat: .9, for: .26, at: .17 }], .34, -side * .6)); break;
      }
      case 'bat': this.shot('Bat', .6, SOUND.bat(n), { x: this.side }); break;
      case 'boot': this.shot('Tock', .85, SOUND.tock(n), { x }); this.hold(.6, .12); break;
      case 'wire': this.crow([{ throat: 1.05, for: .2, bend: .9 }, { throat: .88, for: .24, at: .26, bend: .9 }], .26, -.4); break;
      // (it is let go at him with a twang; and a cold one goes by like any old rope, and gives somebody an idea)
      case 'let-go': this.shot('Loose', n ? .62 : .34, SOUND.twang(n ? .95 : .3)); if (n) this.shot('Whoosh', .3, SOUND.whoosh(.7)); break;
      case 'wire-by': if (n) this.shot('Zip', .6, SOUND.zip); else { this.shot('Pass', .5, SOUND.near); if (r.alive) this.after(.25, () => this.say('Sly', LINES.sly, 2, 1)); } break;
      case 'tyre': this.shot('Tyre', .7, SOUND.tyre, { x }); this.say('Comfy', LINES.comfy, 1, .8, { wait: .72 }); this.remark = 2.4; break;
      case 'boing': this.shot('Boing', .85, SOUND.boing, { x }); this.after(.32, () => this.laughs(2, 0)); break;
      case 'ping': this.shot('Ping', .62, SOUND.ping(n), { x: [-.35, .35, -.15, .15][n] ?? 0, gap: .02 }); break;
      case 'twang': this.shot('Own', .85, SOUND.own); this.say('Uhoh', LINES.uhoh, 3, 1, { wait: .1 }); this.hold(.15, .4); break;
      case 'whump': this.shot('Whump', .95, SOUND.whump); this.say('Filled', LINES.filled, 3, 1.1, { wait: .1 }); this.gust = 1.5; break;
      // (his head goes round to look: there is a cloud over there)
      case 'aimed': if (fight.cut) { this.say('Eep', LINES.eep, 1, .7); if (turn.crow++ % 2) this.crow([{ throat: 1.15, for: .14, bend: 1.1 }, { throat: 1.22, for: .14, at: .18, bend: 1.1 }], .3, side * .6); } break;
      case 'bolt': this.shot('Thunder', .95, SOUND.thunder, { x: side * .6, gap: .5 }); this.hold(.35, .5); break;
      case 'stair': this.shot('Stair', .7, SOUND.stair(n), { x }); this.crow([{ throat: [1.3, 1.05, 1.95][clamp(n, 0, 2)], for: .2, bend: .6 }], .5, x, { wait: .02 }); break;
      case 'gust': this.gust = 1 + .16 * n; this.shot('Whoosh', .22 + .05 * n, SOUND.whoosh(.8), { x: -side * .5, to: side * .6, over: .7 }); break;
      case 'over': this.shot('Lash', .9, SOUND.lash(n)); this.say('Choke', choke(n), 3, 1, { wait: .05 }); this.hold(.5, .2); break;
      case 'throw':
        this.shot('Throw', 1, SOUND.throw, { x: 0, to: .35, over: 1.2 }); this.say('Terror', LINES.terror, 4, 1.35, { wait: .12, x: 0, to: .3, over: 1.2, manner: { shaken: [11, 1.3] } }); this.hold(.4, 1.5); this.gust = 1;
        // (and half way there it comes to him that he is flying)
        this.after(1.06, () => { this.say('Joy', LINES.joy, 4, 1, { x: .3 }); this.crow([{ throat: 1, for: .2 }, { throat: 1.25, for: .16, at: .15 }, { throat: .85, for: .24, at: .32 }], .2, .4); }); break;
      case 'thunk': this.shot('Thunk', 1, SOUND.thunk, { x: .1 }); this.say('Quiver', LINES.quiver, 4, .8, { wait: .06, manner: { flap: [9, 16], hollow: .8 } }); break;
      case 'perch': this.sits(1.02, -.12, .9); this.after(.62, () => this.sits(.82, .36, .9)); break;
      // (and the littlest of them has the last word)
      case 'sigh': this.say('Sigh', LINES.sigh, 4, .9, { manner: { straw: .75, hollow: .7 } }); this.shot('Leak', .42, SOUND.leak(1.7), { x: .12 }); this.after(2.15, () => this.sits(2.1, .02, .6)); break;
      case 'skim': this.shot('Wings', .5, wings(.9, 9, 15), { x }); this.crow([1.12, .9, 1.9].slice(0, clamp(n, 1, 3)).map((throat, i) => ({ throat, for: throat > 1.5 ? .1 : .19, at: i * .13, bend: 1.12 })), .42, x); break;
      case 'bonk': this.shot('Bonk', .75, SOUND.bonk, { x: side * .4 }); this.crow([{ throat: 1.35, for: .26, bend: .5 }], .5, side * .5, { gap: .1, to: side * .9, over: .3 }); break;
      case 'clip': this.shot('Clip', .8, SOUND.clip, { x: -side * .2 }); this.after(.4, () => this.jeer(.42, side * .4)); break;
      case 'bale': this.shot('Bale', .42, SOUND.bale); break;
      case 'round': this.gust = 1.4; break;
      case 'struck-him': this.got = true; if (this.talk && this.talking > 0) fade(this.talk.ctx, this.talk.out, .05); this.talking = 0; const how = ended(fight); this.shot('Struck', .9, SOUND.struck(how === 'bale' ? 'pumpkin' : how), { x: here }); this.hold(.25, .7); break;
      case 'dead': this.hold(.3, .5); this.after(.42, () => this.laughs(4)); this.after(1.5, () => this.jeer(.4, -.4)); break;
    }
  }

  /** What there is to say when nothing is being done. */
  private meanwhile(dt: number, fight: HankFight): void {
    const r = fight.rider, f = fight;
    if (r.alive && (f.act === 'ride' && f.view === 'road' || f.act === 'tyre') && (this.remark -= dt) <= 0 && this.talking <= 0) {
      if (f.act === 'tyre') { this.remark = 3; this.say('Sizes', LINES.sizes, 0, .8); } else { const [id, line] = REMARKS[this.turn.ride++ % REMARKS.length]; this.remark = this.dice.range(2.3, 3.4); this.say(id, line, 0, .85); }
    }
    // Unwound: a turn at a time, sooner and sooner.
    if (f.act === 'wound') { const half = Math.floor(f.hank.wound * 2); if (half < this.wound) this.shot('Tick', .26, SOUND.tick(1 - f.hank.wound / 6), { x: this.side, gap: .1 }); this.wound = half; if (f.green && f.green.left < 4.1 && !this.last.has('Hic')) this.say('Hic', LINES.hic, 0, .8); } else { this.wound = 99; this.last.delete('Hic'); }
    // A better swing than the last, as he goes through the bottom of it.
    const a = r.angle - Math.round(r.angle / (Math.PI * 2)) * Math.PI * 2, v = Math.abs(r.spin);
    if (r.flying && r.alive && a * this.angle < 0 && Math.abs(a) < 1 && v > 1) { if (v > this.pass * 1.08 && this.pass) this.shot('Ting', .1 + .035 * v, SOUND.ting(this.hum(v, f)), { x: 0, gap: .45 }); this.pass = v; } if (!r.flying) this.pass = 0; this.angle = a;
    for (const crow of f.crows) { const before = this.crowZ[crow.i] ?? -99; this.crowZ[crow.i] = crow.mode === 'skim' ? crow.z : -99; if (crow.mode === 'skim' && before > -90 && before < -3 && crow.z >= -3) this.shot(`Wings${crow.i % 3}`, .55, wings(.34, 18, 15), { x: clamp((crow.x - r.x) / 5, -.85, .85), gap: .2 }); }
  }

  /** How high the line hums at such a speed (rad/s): two octaves from hanging to over the top, and higher the shorter it is. */
  private hum(speed: number, fight: HankFight): number { return 124 * 2 ** (Math.min(1.15, speed / 4.7) * 2.05) * Math.sqrt(ROPE / Math.max(2.5, fight.line.rope ?? ROPE)) * (fight.cut ? 1.26 : 1); }

  /** Everything that goes on sounding, as it is to sound now. */
  private goes(dt: number, fight: HankFight): void {
    const f = fight, r = f.rider, { act, side, due } = f, T = this.t, alive = r.alive, hush = this.hush;

    // The wind. It gets up from one round to the next, and is gone when there is nobody left to fly.
    const home = act === 'pole'; this.gust *= Math.exp(-dt * .9); this.blow += (((home ? lerp(.3, .045, smooth(f.actT / 2.6)) : BLOW[f.stop] * (f.view === 'road' ? .8 : 1) + (act === 'thrown' ? .16 : 0))) - this.blow) * follow(home ? 3 : .7, dt);
    const g = .5 * Math.sin(T * .61) + .3 * Math.sin(T * 1.37 + 1) + .2 * Math.sin(T * 2.9 + 2), much = this.blow * (1 + .3 * g + .5 * this.gust);
    this.wind.play(dt, much * lerp(1, hush, .85), { body: 280 + 900 * this.blow + 110 * g + 160 * this.gust, note: 640 + 900 * this.blow + 150 * g, sing: clamp(this.blow * 2.2 + .15 * g, 0, 1), pan: .22 * Math.sin(T * .43) }, .12);

    // His line, and the air going by.
    const v = r.flying ? Math.abs(r.spin) : 0, s = Math.min(1.15, v / 4.7), hz = r.flying ? this.hum(v, f) : 108 + 1.1 * r.pace, taut = !alive || f.gone || !r.started ? 0 : r.flying ? .075 + .54 * s ** 1.25 : .055;
    this.wire.play(dt, taut * lerp(1, hush, .5), { hz, open: hz * (2.7 + 3.4 * s), air: .06 + .5 * s * s, rush: 380 + 1500 * s, pan: clamp(r.x / 22, -.45, .45) }, .026);

    // Hank on his plank, in the wheat.
    const rides = act === 'ride' || act === 'cheer' && f.view === 'road' || act === 'notice' || act === 'post' && f.view === 'road'; this.wheat.play(dt, rides && r.started ? .3 * clamp(r.pace / 18, 0, 1.2) * this.near * hush : 0, { rate: 1 + .02 * r.pace, swish: 2 + .11 * r.pace, pan: this.side }, .06);

    // His mouth, when it is not words. Straining, it stops as if it had been cut.
    const busy = act === 'draw' || act === 'whirl' || act === 'conduct', strains = busy && alive && due < 90 && due > AIMED + 1e-4;
    if (strains) this.strained = Math.max(this.strained, clamp((this.from - due) / (this.from - AIMED), 0, 1)); const u = this.strained, w = f.green ? clamp(f.green.left / f.green.of, 0, 1) : 0, near = this.near;
    if (act === 'wound' && f.green && alive) {
      // (round and round goes everything, slower and slower)
      const rate = lerp(1.9, 10.5, w), roll = Math.sin(this.reel += rate * dt * Math.PI * 2 * .5), [f1, f2, lid] = mouth(.36 + .22 * roll), at = semis(lerp(2, 8, w) + 1.5 * roll);
      this.strain.play(dt, this.talking > 0 ? 0 : .8 * near, { hz: at, f1, f2, lid, wob: rate * 1.5, sway: 260, bend: at * .07, growl: rate * 2, rough: .5, straw: .34, pan: this.side }, .02);
    } else {
      const sung = act === 'conduct', note = sung ? BATON[Math.min(BATON.length - 1, Math.floor(u * BATON.length))] : act === 'whirl' ? lerp(-1, 15, u ** 1.15) + .9 * Math.sin(this.reel += lerp(2.4, 9.5, u * u) * dt * Math.PI * 2) : lerp(-4, 18, u ** 1.2), beat = sung ? 1 - (u * BATON.length) % 1 : 0, lip = sung ? .3 + .55 * Math.sin(Math.PI * Math.min(1, beat * 1.2)) : .1 + .75 * u + .05 * Math.sin(T * 43), [f1, f2, lid] = mouth(lip), at = semis(note);
      this.strain.play(dt, strains && this.talking < .05 ? (sung ? .5 + .4 * beat : .34 + .66 * u) * near : 0, { hz: at, f1, f2, lid, wob: sung ? 5.6 : 7, sway: sung ? 60 : 90, bend: at * (sung ? .012 : .006 + .016 * u), growl: 18 + 26 * u, rough: sung ? .1 : .16 + .2 * u, straw: .14 + .3 * u, pan: this.side }, strains ? .018 : .0035);
    }

    // Round and round go the pumpkins; and the last of them, end over end.
    const spins = act === 'whirl' && alive, k = spins ? clamp(1 - due / Math.max(.6, this.from), 0, 1) : 0; this.whirl.play(dt, spins ? (.42 + .58 * k) * near * lerp(1, hush, .25) : 0, { rate: 2.4 + 7.4 * k * k, hz: 82 + 46 * k, open: 700 + 1300 * k, pan: this.side * .6 + side * .15 }, spins ? .03 : .02);
    const ball = f.rally, out = ball ? clamp(ball.t, 0, 1) : 0; this.tumble.play(dt, ball?.live && alive ? .22 + .7 * out : 0, { hz: 165 + 170 * out, rate: 7 + 6 * out, pan: clamp((ball ? ball.x : 0) * out / 13, -.8, .8) }, .03);

    // The wire the crows have; or a cloud with his name on it.
    const z = f.wire ? f.wire.z : 99, bolt = f.reds.find(one => one.by === 'bolt' && !one.faint), nears = f.wire ? .12 + .88 / (1 + (Math.abs(z) / 10) ** 1.7) : 0, c = bolt ? 1 - bolt.left / bolt.of : 0;
    if (bolt) this.live.play(dt, alive ? (.07 + .4 * c * c) : 0, { hz: 118 + 110 * c, open: 700 + 3600 * c, spark: .5 + .9 * c, buzz: .12 + .2 * c, pan: bolt.side * .6 }, .03); else this.live.play(dt, alive && f.wire?.live ? nears * (z > 0 ? Math.exp(-z * .22) : 1) : 0, { hz: 99 * (1 - .17 * Math.tanh(z / 3)), open: 700 + 6000 * nears, spark: .25 + 1.1 * nears, buzz: .7, pan: 0 }, .02);

    // Whatever is rolling.
    let bale = 99; for (const lump of f.lumps) if (lump.kind === 'bale' && Math.abs(lump.z) < Math.abs(bale)) bale = lump.z; const by = bale < 90 ? 1 / (1 + (bale / 11) ** 2) : 0; this.rumble.play(dt, alive && bale < 12 ? .1 + .85 * by : 0, { rate: (r.pace + 4) / 3.7, open: 105 + 130 * by, pan: 0 }, .04);

    this.crickets.play(dt, home ? .5 * smooth((f.actT - 2.9) / 2.2) : 0, { pace: 1 }, .1);
  }
  private reel = 0;

  // ------------------------------------------------------------ and the others --

  /** At the end of him; or at him. Never the same way twice running. */
  private laughs(rank: number, which = this.turn.laugh++ % LINES.laughs.length): void { this.say('Laugh', LINES.laughs[which], rank, 1, { near: Math.max(.85, this.near) }); }
  private jeer(vol: number, x: number): void { const d = this.dice, throat = d.pick([.86, 1.02, 1.18]); this.crow([0, .15, .3].map(at => ({ throat: throat * (1 - at * .25), for: .12, at, bend: .7 })), vol, x); if (d.next() < .5) this.after(.62, () => this.crow([{ throat: 1.95, for: .09, loud: .7 }], vol, -x)); }
  /** One comes down to sit, and has something to say about it. */
  private sits(throat: number, x: number, vol: number): void { const small = throat > 1.5; this.shot('Wings', .5 * vol, wings(small ? .28 : .5, small ? 22 : 15, small ? 16 : 9), { x: x + .3, to: x, over: .4 }); this.after(small ? .42 : .34, () => this.crow([{ throat, for: small ? .09 : .27, bend: small ? 1.35 : .72, loud: small ? .8 : 1 }], .5 * vol, x, { gap: .05 })); }
}

/** What it was that got him. */
const ended = (fight: HankFight): Death => { for (const order of fight.orders) if (order.do === 'kill') return order.how; return 'scythe'; };
const fade = (ctx: AudioContext, out: GainNode, seconds: number): void => { try { const now = ctx.currentTime; out.gain.cancelScheduledValues(now); out.gain.setTargetAtTime(0, now, seconds); } catch { /* it has gone */ } };
/** How loud he is, to everything else. */
const VOICE = .62;
/** How hard it blows at each stop. */
const BLOW = [.13, .19, .26, .38] as const;
/** The notes of the line for how far out he got: G, B, D, E over the low G and up. */
const STEPS = [12, 16, 19, 24, 28, 31, 36] as const;
/** What he conducts, as the wire comes. */
const BATON = [7, 12, 7, 12, 16, 19, 24] as const;
const REMARKS: readonly (readonly [string, readonly Word[]])[] = [['Gerroff', LINES.gerroff], ['Mutter', LINES.mutter], ['Land', LINES.land], ['Scorn', LINES.scorn], ['Mutter', [...LINES.mutter, ...LINES.gerroff]], ['Sizes', LINES.sizes]];

import { sfx } from '../audio';
import { HOP_GATHER } from './tideGromMoves';
import { BOUNCES, FLIGHT, ROUND } from './tideTimes';
import { cue, dice, RUSH, WASH, type Cue } from './tideVoiceKit';
import type { GromState, KingAct, KingState, TideEvent, TideEventKind, TideScene } from './tideTypes';

// WHO PLAYS WHAT, AND WHEN. The fight is listened to once a fixed step: what happened in it, what the king and each of his
// groms have begun to do, and how the water stands. Every wind-up is heard from its first instant to the blow, so the ear
// is warned with the eye, and knows how long it has. He has one throat: what he says next cuts off what he was saying.
// Nothing here is asked for by the fight, and with no sound to be had nothing here is worked out.

/** A sound that is still going. */
interface Sound { out: GainNode; /** By this voice's own clock. */ ends: number; }
type Name = keyof typeof cue;

/** The band of washed-up things: how loud (half of its notes stand clear of the fight, and all of it lies far under that; 0 for none of it), and the pace of a hop (s). */
const BAND = 1.9, PULSE = .84;
/** Blows whose act begins as they land. Should the step not say so as well, they are heard all the same. (Not a pat: for the first of them his hand has to
 * get there, and the step says when it has.) */
const BLOW: Partial<Record<KingAct, TideEventKind>> = { slam: 'slam', boom: 'boom', sitBoom: 'boom', floatBoom: 'boom', bounced: 'boom', spun: 'boom', land: 'land', thud: 'thud' };
/** Acts he goes on making a noise in for as long as they last: cut short, so is that. */
const HELD: ReadonlySet<KingAct> = new Set<KingAct>(['heap', 'squeeze', 'slamUp', 'sweepUp', 'boomUp', 'sitUp', 'floatUp', 'crouch', 'lobUp', 'wedged', 'winded', 'flounder', 'afloat', 'topple']);
/** Not a fight yet, or not one any more. */
const CALM: ReadonlySet<KingAct> = new Set<KingAct>(['heap', 'wake', 'rise', 'laugh', 'topple', 'swept', 'marooned']);
/** How long after it is so his chance is told (s), by what he is about then: once most of the noise he has made is over, and long before the rider can be there. */
const CHANCE: Partial<Record<KingAct, number>> = { land: .4, throne: .5, bounced: .25, afloat: .2 };
/** How near the middle of the rock he has to be to hear the surf on it, and to hear it as loud as it gets (m). */
const SURF = [12, 9] as const;
/** A hop that takes less than this is only a step to one side (s). */
const STEP = .6;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v)), TURN = Math.PI * 2;
/** Every grom has a voice of its own, and an urchin's is an older one. */
const pitch = (g: GromState): number => (.86 + .068 * (g.id * 5 % 6)) * (g.kind === 'urchin' ? .82 : 1);

/** There is something to be had: a part of him that is open, or the log at the bottom of his throne. */
const has = (scene: TideScene): boolean => scene.king.open !== 'no' || scene.stools.some(s => s.arcs > 0);
/** The rider has set foot on the rock while there is surf over it, and it throws him back: that is a throw and a splash in one place. */
const washed = (e: TideEvent, { marks, events }: TideScene): boolean => marks.some(m => m.kind === 'foam' && m.heat > 0) && (['throw', 'splash'] as const).every(kind => events.some(o => o.kind === kind && o.at.distanceTo(e.at) < .1));

/** What King Tide's fight sounds like. */
export class TideVoice {
  private clock = 0; private fresh = true;
  private readonly last = new Map<string, number>();
  private live: Sound[] = [];
  private roll = dice(0x3a91);
  // The king: which act we have heard begin, when in it he has something to say again, and how often he has.
  private serial = -1; private act: KingAct = 'idle'; private did: KingAct = 'idle'; private next = 0; private times = 0;
  private throat: Sound | null = null;
  /** The whistle of something falling, which is over when it lands. */
  private fall: Sound | null = null;
  /** The bell that says that something of him is open, or that a log can be spun out from under him. */
  private chance: Sound | null = null;
  private open = false; private aimed = false; private over = false; private skips = 0;
  private readonly groms = new Map<number, number>(); private readonly warned = new Map<number, Sound>();
  private readonly waves = new Map<number, Sound | null>(); private readonly nuts = new Map<number, Sound | null>();
  /** Whose tops are under water. */
  private readonly under = new Map<number, boolean>();
  private rolling: Sound | null = null; private wash: Sound | null = null;
  // By the audio's own clock, so that they are as even as it is.
  private surfAt = 0; private rushAt = 0; private washAt = 0; private gullAt = 0; private pulseAt = 0; private pulse = 0;

  /** `beds`: the surf, the gulls, the race and the band under it all. */
  constructor(private readonly beds = true) {}

  hear(dt: number, scene: TideScene): void {
    this.clock += dt;
    const audio = sfx.voice;
    if (audio?.ctx.state !== 'running') { this.fresh = true; return; }
    if (this.fresh) this.join(scene);
    for (let i = this.live.length - 1; i >= 0; i--) if (this.live[i].ends < this.clock) this.live.splice(i, 1);
    const { king, events } = scene;
    const began = king.serial !== this.serial;
    if (began) {
      if (HELD.has(this.act)) this.throat = this.stop(this.throat, .035);
      this.fall = this.stop(this.fall, .012); this.serial = king.serial; this.did = this.act; this.act = king.act; this.next = 0; this.times = 0;
    }
    for (const e of events) this.happened(e, scene);
    if (began) {
      const blow = BLOW[king.act];
      if (blow && !events.some(e => e.kind === blow)) this.happened({ kind: blow, at: king.at, power: 1 }, scene);
      this.begins(king, scene);
    }
    this.goesOn(king);
    for (const g of scene.groms) this.grom(g, events);
    this.things(scene);
    if (this.beds) this.bed(audio.ctx.currentTime, scene);
  }

  /** Start again from silence: a round begins, or the level is left. */
  hush(): void {
    for (const s of this.live) this.stop(s, .03);
    this.live = []; this.throat = this.fall = this.chance = this.rolling = this.wash = null;
    this.last.clear(); this.groms.clear(); this.warned.clear(); this.waves.clear(); this.nuts.clear(); this.under.clear();
    this.skips = 0; this.fresh = true; this.pulseAt = this.rushAt = this.washAt = 0; this.pulse = 0;
  }

  /** We come in on what is already going on: nothing that began before is heard. */
  private join(scene: TideScene): void {
    this.fresh = false;
    const { king } = scene; this.serial = king.t > .1 ? king.serial : -1; this.act = king.act; this.next = 0; this.times = 0;
    this.open = has(scene); this.aimed = scene.plumb.on; this.over = scene.plumb.over;
    for (const g of scene.groms) if (g.t > .1) this.groms.set(g.id, g.serial);
    for (const w of scene.waves) this.waves.set(w.id, null);
    for (const s of scene.stools) this.under.set(s.id, s.at.y < scene.water.level);
  }

  /** `after`: seconds from now. (Two that are asked for at once and heard one after the other are not too near each other.) */
  private say(name: Name, c: Cue, loud = 1, after = 0): Sound | null {
    if (Math.abs(this.clock + after - (this.last.get(name) ?? -99)) < c.gap || this.live.length >= 32) return null;
    this.last.set(name, this.clock + after);
    let sound: Sound | null = null;
    sfx.synth('tide' + name[0].toUpperCase() + name.slice(1), (ctx, out, now) => {
      const seconds = after + c.build(ctx, out, now + after);
      this.live.push(sound = { out, ends: this.clock + seconds }); return seconds;
    }, c.vol * loud);
    return sound;
  }
  /** Out of his mouth: whatever else was in it stops. */
  private speak(name: Name, c: Cue, loud = 1, after = 0): void {
    const said = this.say(name, c, loud, after);
    if (said) { this.stop(this.throat, .025, after); this.throat = said; }
  }
  private stop(s: Sound | null, tau = .03, after = 0): null {
    if (s && s.ends > this.clock + after) { const at = s.out.context.currentTime + after; s.out.gain.cancelScheduledValues(at); s.out.gain.setTargetAtTime(0, at, tau); s.ends = this.clock + after + tau * 6; }
    return null;
  }

  // ---- what happened in this step ----------------------------------------------------------------------------------

  private happened(e: TideEvent, scene: TideScene): void {
    const { king } = scene, k = clamp(e.power || 1, .1, 1.4), wet = scene.water.level > .3, who = (): number => { let near = 9, p = 1; for (const g of scene.groms) { const d = g.act === 'off' ? 9 : g.at.distanceTo(e.at); if (d < near) { near = d; p = pitch(g); } } return p; };
    switch (e.kind) {
      case 'boom':
        if (king.act === 'marooned') { this.say('farBoom', cue.farBoom()); this.speak('farHm', cue.farHm(), 1, 1.1); }
        else if (king.act === 'bounced') this.say('bounce', cue.bounce(clamp(king.count, 1, BOUNCES), BOUNCES));
        else this.say('boom', cue.boom(k, 1.45 - .45 * Math.min(1, k)));
        break;
      // (somebody small, jumping up and down on him, is a pat too)
      case 'pat': if (king.act === 'heap') this.say('boom', cue.boom(.34, 1.3)); else if (king.act !== 'laugh') this.say('pat', cue.pat(king.act === 'pat' ? king.count : 1)); break;
      case 'slam': this.say('slam', cue.slam(k)); break;
      case 'wedge': this.say('wedge', cue.wedge(), 1, .06); break;
      case 'whoosh': if (king.act !== 'sweep' && king.act !== 'leap') this.say('whoosh', cue.whoosh(k)); break;
      case 'land': this.say('land', cue.land(k, wet)); this.speak('oof', cue.oof(1), .75); break;
      case 'thud': { const n = king.act === 'thud' ? clamp(king.count, 1, 3) : k > .8 ? 2 : 1; this.say('thud', cue.thud(n), king.act === 'thud' ? 1 : k); break; }
      case 'kick': this.say('up', cue.up(wet), .5 + .5 * k); break;
      case 'toe': this.say('kick', cue.kick()); this.speak('toe', cue.toe(), 1, .04); break;
      case 'throw': if (!washed(e, scene)) this.say('fling', cue.fling(k), king.act === 'bounced' ? .5 : 1); break;
      case 'bounce': this.say('dull', cue.dull()); break;
      case 'knock': this.say('knock', cue.knock()); break;
      case 'hit': {
        // (nine for the nine pieces of his crown, one of which goes at each; and on from there)
        const n = king.act === 'bounced' ? 8 + king.count : 8 - king.crown;
        this.say('chime', cue.chime(n), 1, .05); this.speak('ow', cue.ow(n), 1, .09);
        // (a body slam on his belly counts for no more than a bounce: it only sounds it)
        if (king.act === 'bounced' && k > 1.2) this.say('thud', cue.thud(1)); break;
      }
      case 'crownOff': this.say('crownOff', cue.crownOff()); break;
      case 'sink': this.say('sink', cue.sink(k)); break;
      case 'break': this.say('break', cue.break()); break;
      case 'splash': if (washed(e, scene)) this.say('slap', cue.slap()); else this.say('splash', cue.splash(k)); break;
      case 'plunge': this.say('plunge', cue.plunge(k)); break;
      case 'boil': this.say('bubbles', cue.bubbles(6, .45), .55 + .45 * k); break;
      // (or it has only gone into the sea)
      case 'nutBurst': if (e.at.y > scene.water.level + .5) this.say('crack', cue.crack()); else this.say('splash', cue.splash(.3)); break;
      case 'spunOut': this.skips = 0; this.say('cork', cue.cork()); break;
      case 'skip': this.say('skip', cue.skip(this.skips++)); break;
      case 'gromSpun': this.say('spun', cue.spun(who())); break;
      case 'gromFlat': this.say('flat', cue.flat(who())); break;
      // (those a landing of his throws up are heard as they go: `tossed`)
      case 'gromYelp': if (k > .8) this.say('yelp', cue.yelp(who())); break;
      case 'gulp': this.say('gulp', cue.gulp()); break;
      case 'bandDrop': this.say('bandDrop', cue.bandDrop(scene.band.state === 'worn')); break;
      case 'pip': this.say('pip', cue.pip()); break;
      case 'tideIn': this.say('tideIn', cue.tideIn(king.count)); break;
      case 'tideOut': this.say('tideOut', cue.tideOut(king.count, BOUNCES)); break;
      // (through between two of them; or a log he had driven down, let go of)
      case 'squeezePop': if (king.act === 'squeeze') this.say('squeezed', cue.squeezed()); else this.say('up', cue.up(wet)); break;
    }
  }

  // ---- the king ----------------------------------------------------------------------------------------------------

  private begins(king: KingState, scene: TideScene): void {
    const s = king.span > .05 ? king.span : 1, hurt = scene.events.some(e => e.kind === 'hit');
    switch (king.act) {
      case 'wake': this.say('pour', cue.pour(Math.min(1.4, s))); this.speak('yawn', cue.yawn(clamp(s * .62, .7, 1.5)), 1, s * .22); break;
      case 'rise': this.speak('tug', cue.tug(0), .8); this.say('freed', cue.freed(), .7, s * .3); this.speak('horn', cue.horn(clamp(s * .56, .55, 1.25)), 1, s * .42); break;
      case 'squeeze': this.speak('squeeze', cue.squeeze(s * .9)); break;
      // (straight out of the last one, if that has not stuck)
      case 'slamUp': this.speak('heave', cue.heave(s, this.did === 'slam')); break;
      case 'sweepUp': this.speak('wind', cue.wind(s)); break;
      case 'boomUp': case 'sitUp': case 'floatUp': this.speak('fill', cue.fill(s)); if (king.act === 'floatUp') this.say('bubbles', cue.bubbles(5, s * .8), .6); break;
      case 'crouch': this.speak('squat', cue.squat(s)); break;
      case 'lobUp': this.speak('hold', cue.hold(s, king.count > 1)); break;
      case 'sweep': { const { at } = scene.rider, round = (Math.atan2(at.x - king.at.x, at.z - king.at.z) - king.swing) * king.side / TURN; this.say('sweep', cue.sweep(s, ROUND * (round - Math.floor(round)))); this.speak('hah', cue.hah(), .8); break; }
      case 'leap': this.speak('hup', cue.hup()); this.fall = this.say('whistle', cue.whistle(s * .78), 1, s * .22); break;
      case 'lob': this.speak('hah', cue.hah(), .85); break;
      case 'freed': this.speak('tug', cue.tug(5)); this.speak('freed', cue.freed(), 1, .3); break;
      case 'spun': this.speak('giddy', cue.giddy(), 1, hurt ? .8 : .1); break;
      case 'giveUp': this.speak('sulk', cue.sulk()); break;
      case 'sit': this.speak('oof', cue.oof(2)); this.say('seat', cue.seat()); break;
      // (home at last, and everybody is to know; but a coconut is as good as in his hand)
      case 'throne': if (this.did === 'sitBoom') this.speak('horn', cue.horn(.3)); else if (this.did === 'thud') this.speak('sulk', cue.sulk()); else this.speak('smug', cue.smug(), .8, .25); break;
      case 'peek': this.speak('hm', cue.hm(king.side)); break;
      case 'dropped': this.speak('dropped', cue.dropped(s)); break;
      case 'thud': if (king.count < 2) this.speak('hm', cue.hm(1), 1, hurt ? .95 : .45); else if (!hurt) this.speak('oof', cue.oof(king.count)); break;
      case 'topple': this.speak('topple', cue.topple(s)); break;
      case 'swept': this.speak('swept', cue.swept(clamp(s, 1.5, 3.8)), 1, .5); break;
      case 'laugh': this.speak('rimshot', cue.rimshot()); break;
      default: break;
    }
  }

  /** What he keeps doing for as long as an act lasts. */
  private goesOn(king: KingState): void {
    if (king.t < this.next) return;
    const n = this.times;
    switch (king.act) {
      // (with nothing to do he can still be heard to be there)
      case 'idle': if (!n) { this.next = 2.6; break; } this.next = king.t + 3.5 + 3 * this.roll(); this.speak('hm', cue.hm(n % 2 ? 1 : -1), .45); break;
      case 'heap': if (!n) { this.next = .1; break; } this.next = king.t + 2.4; this.speak('snore', cue.snore()); break;
      case 'wedged': if (!n) { this.next = .4; break; } this.next = king.t + (n < 4 ? 1 : 1.8); this.speak('tug', cue.tug(n - 1), king.open === 'no' ? .7 : 1); break;
      case 'winded': if (!n) { this.next = .5; break; } this.next = king.t + 1.15; this.speak('wheeze', cue.wheeze(n - 1)); break;
      case 'flounder': this.next = king.t + .62; if (n % 2) this.speak('gargle', cue.gargle(.6)); else this.say('splash', cue.splash(.35), .8); break;
      case 'afloat': if (!n) { this.next = .7; break; } this.next = king.t + 1.3; if (n % 2) this.speak('gargle', cue.gargle(.55), .75); else this.say('splash', cue.splash(.2), .7); break;
      default: this.next = Infinity;
    }
    this.times++;
  }

  // ---- his groms ---------------------------------------------------------------------------------------------------

  private grom(g: GromState, events: readonly TideEvent[]): void {
    if (this.groms.get(g.id) === g.serial) return;
    this.groms.set(g.id, g.serial);
    // (a lunge that has been thought better of)
    const warned = this.warned.get(g.id); if (warned) { this.stop(warned, .02); this.warned.delete(g.id); }
    const p = pitch(g), told = (kind: TideEventKind): boolean => events.some(e => e.kind === kind);
    switch (g.act) {
      case 'perch': this.say('squeak', cue.squeak(p)); break;
      case 'climb': this.say('climb', cue.climb(p)); break;
      // (its feet are down for the first of it: heard as they leave, or not at all if it is knocked off them before)
      case 'hop': { const s = this.say('hop', cue.hop(p, g.span > STEP), 1, HOP_GATHER * g.span); if (s) this.warned.set(g.id, s); break; }
      case 'crouch': { const s = this.say('ready', cue.ready(Math.max(.3, g.span), p, g.kind === 'urchin')); if (s) this.warned.set(g.id, s); break; }
      case 'lunge': this.say('lunge', cue.lunge(p)); break;
      case 'dizzy': this.say('dizzy', cue.dizzy(p)); break;
      case 'tossed': this.say('whee', cue.whee(p)); break;
      case 'spun': if (!told('gromSpun')) this.say('spun', cue.spun(p)); break;
      case 'flat': if (!told('gromFlat')) this.say('flat', cue.flat(p)); break;
      case 'yelp': if (!told('gromYelp')) this.say('yelp', cue.yelp(p)); break;
      case 'gulped': if (!told('gulp')) this.say('gulp', cue.gulp()); break;
      case 'cheer': this.say('giggle', cue.giggle(p), 1, .9 + .23 * (g.id % 3)); break;
      default: break;
    }
  }

  // ---- things ------------------------------------------------------------------------------------------------------

  private things(scene: TideScene): void {
    const { king, plumb, water, band, rider } = scene;
    // His chance, for as long as he lives to take it: whoever has been crushed by that same blow is not told.
    const open = has(scene); if (open && !this.open && rider.alive) this.chance = this.say('open', cue.open(), 1.4 + .2 * water.race, king.act === 'throne' && king.t > .1 ? 0 : CHANCE[king.act]);
    else if (this.chance && !(open && rider.alive)) this.chance = this.stop(this.chance); this.open = open;
    // (thrown from right under it is no news)
    if (plumb.on && this.aimed && plumb.over && !this.over) this.say('tick', cue.tick()); this.aimed = plumb.on; this.over = plumb.over;
    if (band.state === 'rolling') this.rolling ??= this.say('rolling', cue.rolling(2)); else if (this.rolling) this.rolling = this.stop(this.rolling, .02);

    // A ring is heard for as long as it runs, and loudest as it comes to where the rider is.
    for (const w of scene.waves) {
      if (this.waves.has(w.id) || w.kind === 'splash') continue;
      const seconds = clamp((w.reach - w.r) / Math.max(1, w.speed), .3, 3), pass = (Math.hypot(rider.at.x - w.x, rider.at.z - w.z) - w.r) / Math.max(1, w.speed);
      this.waves.set(w.id, this.say(w.kind === 'sand' ? 'sand' : 'swell', w.kind === 'sand' ? cue.sand(seconds, pass) : cue.swell(seconds, pass), w.hurts ? 1 : .6));
    }
    for (const id of this.waves.keys()) if (!scene.waves.some(w => w.id === id)) this.waves.delete(id);

    for (const n of scene.nuts) {
      if (n.state !== 'air') { if (this.nuts.has(n.id)) { this.stop(this.nuts.get(n.id) ?? null, .012); this.nuts.delete(n.id); } }
      // (one that is for nobody does not whistle: there is no mark for it either)
      else if (!this.nuts.has(n.id)) this.nuts.set(n.id, scene.marks.some(m => m.kind === 'aim' && m.at.distanceTo(n.to) < .5) ? this.say('nut', cue.nut(FLIGHT - n.t, king.act === 'lob' && king.side > 0)) : null);
    }

    // A log's top goes under, or comes up again. (Out at the ends of the race they do so all day long.)
    for (const s of scene.stools) {
      const under = s.at.y < water.level, was = this.under.get(s.id); this.under.set(s.id, under);
      if (was === undefined || was === under || s.state !== 'whole' || Math.abs(s.at.x) > 11 || water.level < 0) continue;
      const loud = (name: Name): boolean => this.clock - (this.last.get(name) ?? -9) < .35;
      if (!under) this.say('bob', cue.bob()); else if (!loud('plunge') && !loud('sink') && !loud('land')) this.say('sink', cue.sink(.7));
    }
  }

  // ---- under it all ------------------------------------------------------------------------------------------------

  private bed(now: number, scene: TideScene): void {
    const { king, water, rider } = scene, run = clamp(water.race / 2.8, 0, 1), roll = this.roll;
    if (now >= this.surfAt) { const size = clamp(.25 + .35 * water.deep, .2, .7) * (.8 + .4 * roll()); this.say('surf', cue.surf(size), (.8 + .3 * roll()) * (1 - .45 * run)); this.surfAt = now + 2.7 + 1.9 * roll(); }
    if (water.race > .15 && now > this.rushAt - .1) { const at = Math.max(now, this.rushAt); this.say('rush', cue.rush(run), 1, at - now); this.rushAt = at + RUSH / 2; }
    // Surf over the rock he sits on: heard for as long as it throws people back, and louder the nearer the rider is to that. Once it has drawn off it is quiet.
    const foam = scene.marks.find(m => m.kind === 'foam'), surf = foam && rider.alive ? Math.min(foam.heat, clamp((SURF[0] - Math.hypot(rider.at.x - foam.at.x, rider.at.z - foam.at.z)) / (SURF[0] - SURF[1]), 0, 1)) : 0;
    if (surf < .12) this.wash = this.stop(this.wash, .1);
    else if (now > this.washAt - .1) { const at = Math.max(now, this.washAt); this.wash = this.say('wash', cue.wash(surf), (.8 + .4 * roll()) * (1 + run), at - now); this.washAt = at + WASH / 2; }
    // Gulls by daylight, few at dusk, none by the moon; and back when the sea has gone.
    if (this.gullAt <= 0) this.gullAt = now + 2 + 3 * roll();
    if (now >= this.gullAt) { const day = king.act === 'marooned' || king.act === 'swept' ? 1 : [1, .5, 0, 0][clamp(scene.round, 1, 4) - 1]; if (roll() < day) this.say('gull', cue.gull(2 + Math.floor(roll() * 4)), .7 + .5 * roll()); this.gullAt = now + 7 + 9 * roll(); }
    if (BAND) this.band(now, scene, rider.alive && king.shown && !CALM.has(king.act));
  }

  /** The band: a bottle, two bits of driftwood, a halyard, a buoy. It stands back while he is open, and while a grom gathers for a lunge, which is quiet at first; and it stops when the rider does. */
  private band(now: number, scene: TideScene, playing: boolean): void {
    if (!playing) { this.pulseAt = 0; this.pulse = 0; return; }
    if (!this.pulseAt || this.pulseAt < now - .1) this.pulseAt = now + .15;
    if (now < this.pulseAt - .12) return;
    const at = this.pulseAt - now, n = this.pulse++, thin = scene.king.open !== 'no' || scene.groms.some(g => g.act === 'crouch'), roll = this.roll, loud = BAND * (1 + .3 * scene.water.race);
    this.pulseAt += PULSE;
    const root = 196 * [1, 1, 4 / 3, 1, 1, 9 / 8, 4 / 3, 1.5][(n >> 2) % 8];
    if (!thin) { this.say('bottle', cue.bottle(n % 2 ? root * .75 : root), loud, at); if (roll() < .85) this.say('clack', cue.clack(n % 4 === 3 ? 880 : 740), loud * (.7 + .3 * roll()), at + PULSE / 2); }
    if (n % 2 || thin) this.say('halyard', cue.halyard(), loud * (.6 + .4 * roll()), at + (thin ? 0 : PULSE * .75));
    if (scene.round > 1 && n % 8 === 0) this.say('buoy', cue.buoy(), loud, at);
  }
}

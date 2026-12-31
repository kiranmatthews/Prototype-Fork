import * as THREE from 'three';
import { KING } from '../levels/king-tide';
import type { EncounterShot } from './encounter';
import { acts, BOUNCES, NEXT as DOOR } from './tideTimes';
import type { TideScene } from './tideTypes';

// THE LENS. It looks due north from the first frame to the last, so the stick never changes its meaning, and it never cuts
// while the rider has control: each part of the fight only says how steeply to look down, how large the rider is to be and
// what else must be in the picture, and the nearest place from which all of it can be seen is worked out exactly
// (`settle`), for a screen of any shape. Everything that goes into that (what is held and how firmly, the angle, the
// limits) is on a critically damped spring, so that a leap across the ring or a new round moves the lens and never jerks it.

const FOV = 38, HALF = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
/** Shares of the picture kept clear of what is held: over it, under it, beside it. */
const PAD = { top: .065, bottom: .075, side: .045 };
const { clamp, lerp, smoothstep } = THREE.MathUtils;

/** How a part of the fight is filmed: how far down the lens looks (degrees), the least and the most metres the picture is high at
 * the rider's stool, and how much air there is over that stool. */
interface View { pitch: number; min: number; max: number; room: number; }
const VIEWS = {
  sand: { pitch: 38, min: 15, max: 19, room: 5.4 },
  /** The sea comes in: every stool, and him drumming. */
  tide: { pitch: 34, min: 17.5, max: 22, room: 5.4 },
  flood: { pitch: 38, min: 15.5, max: 20, room: 5.4 },
  /** From his first pat until the rider is down again. Steep, for a metre of height then looks like less of a metre of depth. */
  leap: { pitch: 48, min: 15.5, max: 17.6, room: 6.6 },
  /** On his way up to his throne, and drumming on it: every stool, and him. */
  climb: { pitch: 26, min: 17.5, max: 22, room: 5.4 },
  /** Both rows, and him up on his throne. */
  race: { pitch: 26, min: 15, max: 22, room: 5.4 },
  /** What he sits on has been spun out, and the rider can jump back to either row. */
  back: { pitch: 26, min: 15, max: 34, room: 12 },
  /** On his back. After each bounce lower and wider, so that the sea is seen to have fallen; and there is room for the next one. */
  belly: { pitch: 34, min: 15, max: 23, room: 9 }, belly2: { pitch: 30, min: 16, max: 26, room: 12.5 }, belly3: { pitch: 26, min: 22.5, max: 30, room: 8 },
} satisfies Record<string, View>;
export type TideView = keyof typeof VIEWS;
/** The first picture and the last look almost level. */
const OPENING: View = { pitch: 12, min: 11.5, max: 19, room: 4 }, ENDING: View = { pitch: 13, min: 14, max: 24, room: 5.4 };
/** Room for the throw off the last leap of a chain: while he is on his way, and from the moment he is down. */
const THROW = { soon: 8, now: 13, next: 9 };
/** How long after he has come down on the rock it throws whoever is on it (s). */
const THROWS = .2;
const QUICK = 6;
/** The rider (m), and the least share of the picture's height he is to stand. */
const MAN = 2.55, LEAST = .1;
/** Stools this near the rider are the ones he may go to next (m, middle to middle). */
const NEXT = DOOR + .8;
/** What takes his speed off a rider going up (m/s²). */
const PULL = 33.9;
/** On the sand, look over the crown when the rider is close behind the king. */
const OVER = 52, CLOSE = 84;

/** His crown over his soles, his crown over his seat, and what of him is over the water when he floats (m). */
const TALL = 6.9, SEATED = 5.1, LYING = 2.3;
const LYING_ACTS = acts(a => a.rests === 'back' && !a.goes), SITTING = acts(a => a.rests === 'seat' && !a.leaps), ON_THRONE = acts(a => a.throne), LEAPING = acts(a => a.leaps);
/** On his way somewhere: it is where he is going that is filmed. */
const GOING = acts(a => a.goes);
/** How he gets on to his throne, once the third round has begun: in the water, through the air, on his backside. */
const CLIMBS = acts(a => a.loose && a.goes || a.rests === 'seat' && !a.throne && !a.leaps);

/** Critically damped, stepped with the fight and drawn between its steps. */
class Eased {
  x = 0; private v = 0; private was = 0;
  constructor(private readonly w = 3.6) {}
  step(to: number, dt: number, w = this.w): void {
    this.was = this.x;
    const off = this.x - to, push = (this.v + w * off) * dt, fade = Math.exp(-w * dt);
    this.v = (this.v - w * push) * fade; this.x = to + (off + push) * fade;
  }
  set(to: number): void { this.x = this.was = to; this.v = 0; }
  /** Go there at once: somebody else has eased it already. */
  follow(to: number): void { this.was = this.x; this.x = to; }
  at(alpha: number): number { return this.was + (this.x - this.was) * alpha; }
}

/** Something to be kept in the picture: a level disc, held as firmly as its weight says. At 0 it lies in the rider's middle, where
 * it asks for nothing. */
interface Held { readonly at: THREE.Vector3; r: number; readonly weight: Eased; want: number; readonly stool: boolean; }

export class TideShot {
  /** The opening's low wide picture, 0, turns into the one play has, 1. */
  opening = 1;
  /** And that into the ending's, 1. */
  ending = 0;
  /** How far between the last two fixed steps the frame being drawn is. */
  alpha = 1;
  view: TideView = 'sand';
  readonly launchFraming = { pullback: 0, bounds: new THREE.Box3() };
  /** Just cut to: for this many steps yet everything is looked at with no motion behind it. */
  private fresh = SETTLE;
  private readonly held: Record<string, Held> = {};
  private readonly stools: Held[] = [];
  private readonly all: Held[] = [];
  private readonly pitch = new Eased(3.2); private readonly min = new Eased(); private readonly max = new Eased();
  private readonly deck = new Eased(3); private readonly lane = new Eased(3); private readonly room = new Eased(4.4); private readonly dead = new Eased(4);
  private readonly spot = [new Eased(2.8), new Eased(2.8), new Eased(2.8)] as const;
  /** Where the rider is for everything but his own place in the picture; and the top of the air he is in, from the step it begins. */
  private readonly his = [new Eased(7), new Eased(7)] as const; private readonly peak = new Eased();
  /** Whether he is down on a stool. */
  private readonly down = new Eased(3);
  private readonly begun = new Eased(); private readonly done = new Eased();

  /** `touch`: there are controls drawn over the lower part of an upright picture. */
  constructor(private readonly touch = false) {}

  /** The start of a round. The rider is not on it yet, and the scene learns of him a step later still. */
  cut(scene: TideScene): void { this.fresh = SETTLE; this.view = 'sand'; this.view = this.choose(scene); }

  update(dt: number, scene: TideScene): void {
    this.aim(scene, scene.rider.at, dt);
    if (this.fresh > 0) this.fresh--;
  }

  /** What this part of the fight is filmed as. */
  private choose(s: TideScene): TideView {
    const k = s.king, { act } = k;
    if (s.round >= 4 || act === 'topple' || LYING_ACTS.has(act)) {
      const bounces = act === 'swept' || act === 'marooned' ? BOUNCES : act === 'bounced' ? k.count : this.view === 'belly2' ? 2 : this.view === 'belly3' ? BOUNCES : 1;
      return bounces >= BOUNCES ? 'belly3' : bounces > 1 ? 'belly2' : 'belly';
    }
    if (act === 'dropped' || act === 'thud' && (k.t < THROWS || s.rider.thrown > 0 && this.view === 'back')) return 'back';
    if (ON_THRONE.has(act)) return 'race';
    if (s.round === 3 && CLIMBS.has(act)) return 'climb';
    if (act === 'sit' || act === 'sitUp' || act === 'sitBoom' || act === 'flounder') return 'tide';
    if (LEAPING.has(act) || (s.rider.thrown > 0 && this.view === 'leap')) return 'leap';
    return s.round === 3 ? 'race' : s.round === 2 ? 'flood' : 'sand';
  }

  private slot(stool = false): Held { const held = { at: new THREE.Vector3(), r: 0, weight: new Eased(3), want: 0, stool }; this.all.push(held); return held; }

  /** Say what is wanted of the picture, and go `dt` seconds of the way there. */
  private aim(s: TideScene, rider: THREE.Vector3, dt: number): void {
    const k = s.king, { act } = k, view = this.view = this.choose(s), look = VIEWS[view];
    const go = (e: Eased, to: number, w?: number): void => { if (this.fresh) e.set(to); else e.step(to, dt, w); };
    // The stools' own height, never that of the one that is sinking under him: a lens that went down with it would hide it.
    const deck = Math.max(0, s.water.level) + KING.stool.out;
    const going = view === 'climb' ? this.throne(s) : GOING.has(act) ? k.target : k.at, floats = LYING_ACTS.has(act), stool = LEAPING.has(act) && act !== 'pat' && view !== 'climb';
    const top = floats ? k.at.y + LYING : SITTING.has(act) && !(act === 'thud' && k.count < 2) ? k.at.y + SEATED : (stool ? deck : going.y) + TALL;
    go(this.deck, deck); go(this.spot[0], going.x); go(this.spot[1], top); go(this.spot[2], going.z);
    // (he is not to stand between the lens and the rider; when the rider has gone round him, it looks down over him)
    const dx = Math.abs(rider.x - k.at.x), behind = k.at.z - rider.z;
    const hid = view === 'sand' && s.rider.alive ? (1 - smoothstep(dx, 1.6, 4)) * smoothstep(behind, 0, 1.4) * (1 - smoothstep(behind, 9, 11.5)) : 0;
    const over = lerp(CLOSE, OVER, smoothstep(behind, 1.5, 7.5));
    go(this.pitch, lerp(look.pitch, over, hid)); go(this.min, look.min); go(this.max, look.max, view === 'back' ? QUICK : undefined);
    go(this.dead, s.rider.alive ? 0 : 1);
    if (this.fresh) { this.begun.set(this.opening); this.done.set(this.ending); } else { this.begun.follow(this.opening); this.done.follow(this.ending); }
    const feet = Math.max(rider.y, s.water.level - .3), rise = s.rider.alive && !s.rider.supported ? Math.max(0, s.rider.v.y) : 0;
    go(this.his[0], rider.x); go(this.his[1], rider.z);
    // (the lens is up there with him, and in no hurry down)
    const peak = feet + rise * rise / 2 / PULL;
    if (this.fresh) this.peak.set(peak); else this.peak.step(peak, dt, peak > this.peak.x ? 9 : 5.5);
    go(this.down, view !== 'back' && peak - deck < 2 ? 1 : 0);
    // Room for a throw is made while the king is still in the air, and is there when it comes.
    const last = k.count < 2;
    go(this.room, view !== 'leap' ? look.room : act === 'land' ? last ? THROW.now : THROW.next : last || act === 'winded' ? THROW.soon : look.room);
    go(this.lane, view.startsWith('belly') ? KING.lane.near : KING.race.near);

    for (const held of this.all) held.want = 0;
    const every = view === 'tide' || view === 'climb' || view === 'flood', some = view === 'sand' || view === 'leap';
    for (let i = 0; i < s.stools.length; i++) {
      const o = s.stools[i], held = this.stools[i] ??= this.slot(true);
      if (!every && !some || o.kind !== 'log' || o.state !== 'whole' || Math.abs(o.at.x) > 12) continue; // (one that is let go of may be anywhere by the next step)
      held.want = every || Math.hypot(o.at.x - rider.x, o.at.z - rider.z) < NEXT ? 1 : .6;
      held.at.set(o.at.x, deck, o.at.z); held.r = o.r;
    }
    const run = view === 'race' || view === 'climb' || view === 'back' || view.startsWith('belly'), gone = act === 'swept' || act === 'marooned';
    this.want('king', gone ? 0 : 1, 1.3); this.want('feet', !gone && (view === 'sand' || floats) ? 1 : 0, floats ? 2.4 : 2); this.want('ball', act === 'leap' || view === 'climb' && act === 'flounder' ? .8 : 0, 1.6);
    this.want('far', run ? 1 : 0, 2.4); this.want('near', run ? 1 : 0, 2.4); this.want('ledge', run && !floats ? 1 : 0, 0);
    this.want('fall', view === 'belly2' ? .6 : view === 'belly3' ? 1 : 0, 0); this.want('band', s.band.state === 'off' ? 0 : 1, 1);
    for (const held of this.all) if (this.fresh) held.weight.set(held.want); else held.weight.step(held.want, dt);
  }

  /** The top of what he is about to sit on. */
  private throne(s: TideScene): THREE.Vector3 { _seat.set(KING.rock.x, KING.rock.top, KING.rock.z); for (const o of s.stools) if (o.kind === 'throne' && o.state === 'whole' && o.at.y > _seat.y) _seat.copy(o.at); return _seat; }

  private want(name: string, weight: number, r: number): void { const held = this.held[name] ??= this.slot(); held.want = weight; held.r = r; }

  solve(scene: TideScene, rider: THREE.Vector3, eye: THREE.Vector3, target: THREE.Vector3, aspect: number): EncounterShot {
    if (this.fresh) this.aim(scene, rider, 0);
    const a = this.alpha, deck = this.deck.at(a), dead = this.dead.at(a), squeeze = 1 - .1 * dead, pitch = this.pitch.at(a), { held, spot } = this;
    const x = this.his[0].at(a), z = this.his[1].at(a), feet = Math.max(rider.y, scene.water.level - .3); // (a body that sinks is not followed down)
    const near = this.lane.at(a), along = clamp(x, -12, 12);
    held.king.at.set(spot[0].at(a), spot[1].at(a), spot[2].at(a)); held.feet.at.set(held.king.at.x, Math.max(scene.king.at.y, scene.water.level), held.king.at.z);
    held.ball.at.copy(scene.king.at).y += 3.4;
    held.far.at.set(along, deck, KING.race.far); held.near.at.set(along, deck, near); held.fall.at.set(x, deck - 4.5, near + 2.4);
    held.ledge.at.set(x, KING.rock.top, KING.rock.z + KING.rock.r - KING.rock.ledge);
    // During a net crossing leave room above his throne for the coconut. As the
    // throne falls, trade that headroom for the near rim of the landing below.
    const crossing = held.ledge.weight.at(a), { bounds } = this.launchFraming;
    this.launchFraming.pullback = lerp(5.5, 8, crossing);
    bounds.min.set(rider.x, Math.min(deck - .1, feet), rider.z);
    bounds.max.set(rider.x, feet + MAN + .6, rider.z + lerp(KING.stool.r, .2, crossing));
    if (crossing > 0) {
      _seat.copy(held.king.at).y += .8;
      bounds.expandByPoint(_seat.lerp(rider, 1 - crossing));
    }
    // A narrow picture holds the stools next to the rider in place of all of them.
    const wide = smoothstep(aspect, .8, 1.15), beside = lerp(8.4, 3, wide), begun = 1 - ease(this.begun.at(a)), done = ease(this.done.at(a));

    // Over the crown, favour the sand behind the king over the far side of the ring.
    // The portrait touch frame already places the rider lower in the picture.
    const overhead = smoothstep(pitch, OVER, CLOSE), ring = wide * (1 - overhead);
    this.look(pitch - (this.touch ? 7 * overhead * (1 - wide) : 0), aspect, rider.x, feet, rider.z);
    if (overhead > 0) this.take(x, deck, z - 7 * wide * overhead, 0);
    this.take(x - beside, deck, z, 0); this.take(x + beside, deck, z, 0); this.take(x, deck, z + 2.2, 0); this.take(x, deck + this.room.at(a), z, .4); this.take(x, this.peak.at(a) + 3.3, z, .5);
    for (const o of this.all) if (o !== held.band) this.keep(o, x, feet + 1.3, z, o.stool ? ring : 1);
    // (up in the air he is nearer the lens: the picture may be higher and he no smaller)
    this.settle(eye, target, x * .35, this.min.at(a) * squeeze, this.max.at(a) * squeeze, deck, z, LEAST * ring * this.down.at(a), Math.max(0, .4 * (this.peak.at(a) - deck - 4), .5 * (this.room.at(a) - 9)));
    if (begun > 0) {
      // The sleeper next to the rider, and behind the two of them what he will sit on.
      this.look(OPENING.pitch, aspect, rider.x, feet, rider.z);
      this.take(x, deck + OPENING.room, z, 0); this.take(held.king.at.x, TALL, held.king.at.z, 1.5); this.take(KING.rock.x, KING.rock.top + KING.throne.count * KING.throne.tall + 1.5, KING.rock.z, KING.throne.r);
      this.settle(_eye, _target, lerp(x, held.king.at.x, .6), OPENING.min, OPENING.max, deck, z);
      eye.lerp(_eye, begun); target.lerp(_target, begun);
    }
    if (done > 0) {
      this.look(ENDING.pitch, aspect, rider.x, feet, rider.z);
      this.take(x - 3, deck, z, 0); this.take(x + 3, deck, z, 0); this.take(x, deck + ENDING.room, z, 0);
      this.take(held.king.at.x, held.king.at.y, held.king.at.z, 1.5);
      held.band.at.copy(scene.band.at).y = Math.min(scene.band.at.y, 5); this.keep(held.band, x, feet + 1.3, z, 1);
      this.settle(_eye, _target, x * .35, ENDING.min, ENDING.max, deck, z);
      eye.lerp(_eye, done); target.lerp(_target, done);
    }
    SHOT.response = lerp(8, 3, dead);
    return SHOT;
  }

  // THE FIT. The lens looks along (0, -s, -k): `up` is a point's height across that line and `far` its distance along it. With
  // the lens `back` along the line, at height `y` across it, a point is under the top edge if up - y <= tt (back + far), and so for
  // the other three. For each edge only the point that asks for the most counts.
  private s = 0; private k = 1; private tt = 1; private tb = 1; private tx = 1;
  private top = 0; private bottom = 0; private left = 0; private right = 0;
  /** The same for the rider alone: he is in the picture, whatever is not. */
  private readonly alone = { top: 0, bottom: 0, left: 0, right: 0 };

  private look(pitch: number, aspect: number, x: number, feet: number, z: number): void {
    this.s = Math.sin(pitch * RAD); this.k = Math.cos(pitch * RAD);
    // On an upright touch screen the lens is widened by its shape after this, and the picture moved up (CameraPortraitFraming).
    const upright = this.touch && aspect < 1, tall = upright ? HALF / aspect : HALF, off = upright ? .6 * (1 - aspect) : 0;
    this.tt = tall * (1 - 2 * PAD.top - off); this.tb = tall * (1 - 2 * PAD.bottom + off); this.tx = (upright ? HALF : HALF * aspect) * (1 - 2 * PAD.side);
    this.top = this.bottom = this.left = this.right = -1e9;
    this.take(x, feet, z, .8); this.take(x, feet + 2.8, z, .5);
    const { alone: his } = this; his.top = this.top; his.bottom = this.bottom; his.left = this.left; his.right = this.right;
  }

  /** A level disc is to be in the picture. */
  private take(x: number, y: number, z: number, r: number): void {
    const { s, k, tt, tb, tx } = this, up = y * k - z * s, far = -y * s - z * k, across = r * Math.hypot(1 / tx, k);
    this.top = Math.max(this.top, up / tt - far + r * Math.abs(k - s / tt)); this.bottom = Math.max(this.bottom, -up / tb - far + r * (s / tb + k));
    this.left = Math.max(this.left, -x / tx - far + across); this.right = Math.max(this.right, x / tx - far + across);
  }
  private keep(o: Held, x: number, y: number, z: number, share: number): void {
    const w = o.weight.at(this.alpha) * share;
    if (w > .001) this.take(lerp(x, o.at.x, w), lerp(y, o.at.y, w), lerp(z, o.at.z, w), o.r * w);
  }

  /** The nearest place all of it can be seen from; or, where the picture would be higher there than it may be at the rider's stool
   * (`max`, metres), the best at that distance. It stands `over` this x if it may. Low in a steep picture he is seen from almost
   * straight above: it goes nearer, until he stands `least` of its height. `more`: what the picture may be higher for his being up in the air. */
  private settle(eye: THREE.Vector3, target: THREE.Vector3, over: number, min: number, max: number, deck: number, z: number, least = 0, more = 0): void {
    const { s, k, tx, alone: his } = this, him = -deck * s - z * k, up = deck * k - z * s, tall = 2 * HALF * least;
    const want = Math.max((this.top * this.tt + this.bottom * this.tb) / (this.tt + this.tb), (this.left + this.right) / 2);
    let most = max / 2 / HALF;
    // Near overhead his projected height can vanish. Keep the arena distance there.
    for (let i = 0; tall > 0 && i < 3; i++) {
      const back = clamp(want, min / 2 / HALF - him, most - him), far = back + him, y = this.rise(back), size = (up + MAN * k - y) / (far - MAN * s) - (up - y) / far;
      if (size > 0 && size < tall) most = far * size / tall;
    }
    const back = clamp(want, Math.min(min / 2 / HALF, most) - him, most + more / 2 / HALF - him), y = this.rise(back);
    const from = tx * (this.right - back), to = tx * (back - this.left);
    const mid = clamp(from <= to ? clamp(over, from, to) : (from + to) / 2, tx * (his.right - back), tx * (back - his.left));
    eye.set(mid, y * k + back * s, back * k - y * s); target.set(mid, eye.y - s * (back + him), eye.z - k * (back + him));
  }
  /** How high across its own line the lens is, that far back. Room to spare is shared between the top and the bottom; of what does not
   * go in, most is lost at the bottom, where he has come from. */
  private rise(back: number): number {
    const { tt, tb, alone: his } = this, low = tt * (this.top - back), high = tb * (back - this.bottom);
    return clamp(lerp(low, high, low < high ? .5 : .28), tt * (his.top - back), tb * (back - his.bottom));
  }
}

const SETTLE = 3;
const ease = (t: number): number => THREE.MathUtils.smootherstep(t, 0, 1);
const RAD = Math.PI / 180, _eye = new THREE.Vector3(), _target = new THREE.Vector3(), _seat = new THREE.Vector3();
const SHOT: EncounterShot = { fov: FOV, response: 8 };

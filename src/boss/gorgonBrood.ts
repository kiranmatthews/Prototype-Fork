import * as THREE from 'three';
import type { EncounterRider } from './encounter';
import { backOut, clamp, follow, lerp, smooth, steady } from './gorgonKit';
import { crestHeight, Snake, type SnakeKit } from './gorgonSnake';
import { LANE_GAP, laneOf, laneX } from './gorgonLanes';
import { RAIL_Y } from './gorgonTrack';
import { glowAhead, type HitRing, type Motes, type RippleGlow } from './gorgonFx';
import { gorgonVoice as voice } from './gorgonVoice';

// SLITHERLINGS: locks cut from her head, come back down the line for him. They come at him, they rear, they lunge,
// and that is all they do. One is out from under her wagon teeth first; within reach its neck comes up off the line, its
// hood spreads, its mouth opens red, and it turns to wherever he is; then down it comes and at him.
//
// Nothing kills one but the way anything here is killed: he grinds it, from the snout to the tail, its beads bursting
// under him one by one and the last of it going off like a cork. Off the ground when it gets to him, it has missed, and
// he comes down on its back. Grinding, its jaws shut on his trucks: that is a knock, and his thumb's to meet, but he is
// up over its snout and on his way. On his feet, or rolling, he is floored, and it comes again. Its mouth shut, it is a rail like any other.
//
// The colours say so. What he is to hop is red, and so is the shock of its jaws; down on its back is gold, and is the win. Whoever lets a couple
// of them go by is shown that much: from then on their backs blaze, till he has been on one.

export const SLITHER = { beads: 8, length: 10.5, radius: .44 } as const;
const BEAD = SLITHER.length / SLITHER.beads;
/** Where its spine lies, over the line. */
const LIES = RAIL_Y + SLITHER.radius * .62;
/** How far its snout is in front of its neck's joint (m), and the top of its skull: m in front of the joint, m over the spine. */
const NOSE = 1.6;
const SKULL: readonly (readonly [number, number])[] = [[-.2, .433], [.05, .45], [.32, .5], [.61, .485], [.9, .368], [1.24, .268], [1.5, .167], [1.62, .1]];
const skullTop = (d: number): number => { const i = clamp(SKULL.findIndex(([at]) => d <= at), 1, SKULL.length - 1), [a, y] = SKULL[i - 1], [b, z] = SKULL[i]; return lerp(y, z, clamp((d - a) / (b - a), 0, 1)); };
/** How much of it rears (m), and how far that bends back at the most (rad): past upright, drawn to strike. */
const NECK = 2.9, BEND = 1.75;
/** How fast the two of them close at the least: a man who stands still is not left waiting. How fast it still comes while it is up;
 * the least and the most it makes in a lunge; and what it does once that is over, and over a man it has floored, who is not to get up
 * in the middle of it (m/s). */
const CLOSING = 14, CREEP = 1, LUNGE = [4, 24] as const, SPENT = 1.5, OVER = 7;
/** A lunge at someone in the air gets to him this long after he left the ground (s): on foot at the top of the shortest hop there is, on his board at the end of it. He comes down on its neck.
 * And how long a tap of a hop off a rail would have him in the air if there were no snake under it (s). */
const UNDER = .38, AIR = .58;
/** The pace one draws a grind along it to (m/s). */
const DRIVE = 13.5;
/** In a run, how far the next one's snout keeps from the end of the one before (m): there to be hopped to as he runs out of snake, and far enough
 * for its lunge to take its whole time if he only runs off the end. */
const apart = (wave: Wave): number => wave.strike * (DRIVE + LUNGE[0]) + .3;
/** How long one who has been floored is let be once he is up (s). */
const BREATH = .9;
/** How far over the needle goes when its jaws shut on his trucks. */
const KNOCK = .45;

/** How a wave of them goes about it: how many there are in each run of them (in a run the next one lies ready at the tail of the last; the next
 * run waits till he is on the last of this one), how long one is up before it strikes and how long it is then in coming (s), and how fast it comes down the line (m/s). */
export interface Wave { runs: readonly number[]; tell: number; strike: number; speed: number; }

/** What they know of him: where he is (m, across from the middle, up, along) and how fast he goes there; how long he has been in the
 * air (s, 0 when he is not); whether he is down, and how long he has been up again (s); and the one he is on. */
interface Him { x: number; y: number; s: number; v: number; vx: number; air: number; down: boolean; up: number; on: Slitherling | null; }

export type SlitherState = 'off' | 'come' | 'rear' | 'lunge' | 'spent' | 'ridden' | 'dying';

export class Slitherling {
  readonly snake: Snake;
  state: SlitherState = 'off';
  /** How long that has been so (s). */
  t = 0;
  /** The lane it lies in. Where its neck's joint is: across from the middle, up the side of the track, along the line; how fast it comes. */
  lane = 1; x = 0; y = 0; s = 0; v = 0;
  /** Where its tail ends along the line. */
  end = 0;
  /** How far up its neck is, 0 to 1. */
  private up = 0;
  /** Across: where its tail lies, and where it means to strike; and how far up. */
  private tailX = 0; private aimX = 0; private aimY = 0;
  /** How it lies and holds its head: its bends and where they have got to, how far its head is tipped, and how long it lies stunned. */
  private wriggle = 1; private phase = 0; private nod = 0; private stun = 0;
  /** The kick there is in its jaws as they shut on him or his trucks, 1 to 0. */
  jerk = 0;
  /** Up, how long it has had him to itself (s); how long its lunge is to take (s), and whether its jaws have shut. */
  private free = 0; private due = 0; private shut = true;
  /** The one that went before it. */
  private lead: Slitherling | null = null;
  /** Beads gone when he got on: the line he rides starts after them, and holds still under him. */
  private trimmed = 0;
  /** How many beads have burst under him in this ride, and how soon the next may; and whether it is the last of the wave that is going. */
  popped = 0; private popIn = 0; private last = false;

  constructor(kit: SnakeKit, index: number) {
    this.snake = new Snake(kit, { name: `Slitherling ${index}`, radius: SLITHER.radius, nodes: 22, rings: SLITHER.beads * 7, beads: SLITHER.beads, root: .5, neck: .9, head: .95 });
    this.snake.shown = false; this.phase = index * 1.7;
    const { rail } = this.snake; steady(rail, .4); rail.slopeGravity = 0; rail.drive = DRIVE; rail.magnet = 1; rail.flush = true; rail.walkable = false;
    // (a hop on its back comes down on its back, for as long as there is any of it to come down on)
    rail.hopsTo = () => [rail];
  }

  get alive(): boolean { return this.state !== 'off' && this.state !== 'dying'; }
  /** Its snout. */
  get nose(): number { return this.s - NOSE; }
  private get gone(): number { return SLITHER.beads - this.snake.beadsLeft; }
  private set(state: SlitherState): void { this.state = state; this.t = 0; }

  /** Out from under her wagon, teeth first. */
  emerge(origin: number, lane: number, s: number, speed: number, lead: Slitherling | null): void {
    this.lane = lane; this.x = this.tailX = laneX(lane); this.y = 0; this.s = s; this.v = speed; this.lead = lead; this.up = this.free = this.nod = this.stun = this.jerk = this.popped = this.trimmed = 0; this.wriggle = 1; this.shut = true;
    this.snake.mend(); this.snake.shown = true; this.set('come'); this.pose(origin); this.snake.snap();
  }
  hide(): void { this.state = 'off'; this.snake.shown = false; this.snake.rail.grindable = false; }

  /** Its spine, from the head back: down its neck, as far as that is up, and from there along the line. */
  private pose(origin: number): void {
    const { nodes } = this.snake, last = nodes.length - 1, step = SLITHER.length / last / 4;
    const bend = (d: number): number => this.up * BEND * Math.sin(Math.PI * clamp(d / NECK, 0, 1));
    let s = this.s, y = LIES; for (let d = step / 2; d < NECK; d += step) y += Math.sin(bend(d)) * step;
    for (let i = last; i >= 0; i--) {
      const d = (last - i) * step * 4, near = 1 - smooth(d / 4);
      // (it slithers through its own bends, as a snake does: they stay where they are on the line)
      const x = lerp(this.x, this.tailX, smooth(d / 6.5)) + Math.sin(s * 1.15 + this.phase) * .55 * lerp(1, .35, near) * this.wriggle + Math.sin(this.t * 6.5) * .13 * this.up * near;
      nodes[i].set(origin + x, y + (this.y + .16 * this.wriggle * (1 - this.up)) * near, -s);
      for (let k = 0; k < 4; k++) { const a = bend(d + (k + .5) * step); s += Math.cos(a) * step; y -= Math.sin(a) * step; }
    }
    this.end = -nodes[0].z;
  }

  /** `gilt`: he is to be shown what it is there for. */
  step(dt: number, origin: number, him: Him, wave: Wave, motes: Motes, ring: HitRing, gilt: boolean): void {
    if (this.state === 'off') return;
    const { snake } = this; this.t += dt; snake.step(dt); snake.remember();
    if (this.state === 'dying') { this.burn(dt, him, motes, ring); return; }
    const gap = this.nose - him.s, lead = this.lead && this.lead.alive && this.lead.s < this.s && this.lead.end > him.s ? this.lead : null;
    if (this.state === 'come') this.come(dt, gap, him, wave, lead);
    else if (this.state === 'rear') this.rear(dt, gap, him, wave, lead);
    else if (this.state === 'lunge') this.lunge(dt, gap, him);
    else if (this.state === 'spent') { this.v += ((him.down ? OVER : this.stun > 0 ? .3 : this.t < 1 ? SPENT : wave.speed) - this.v) * follow(14, dt); this.y *= 1 - follow(5, dt); }
    else this.v = 0;
    this.s -= this.v * dt; this.stun = Math.max(0, this.stun - dt); this.jerk = Math.max(0, this.jerk - dt * 3.2);
    this.look(dt, gap, him, gilt); this.pose(origin); this.bake();
    // (a glitter runs down its back, from behind its head to its tail)
    if (gilt && this.state !== 'ridden') { this.snake.nodeAt(.85 - this.t * 1.7 % .85, _at); motes.burst(_at.x, _at.y + .4, _at.z, { count: 2, speed: 2.5, size: .22, up: 3, color: 0xfff0a0, to: 0xffa21e, life: .5, gravity: 6, spread: .7, along: -this.v }); }
  }

  /** Down the line at him: the lane he is in is its lane. One that has another before it keeps close behind that one, in a lane beside it. */
  private come(dt: number, gap: number, him: Him, wave: Wave, lead: Slitherling | null): void {
    if (!lead) this.lane = laneOf(him.x); else if (Math.abs(lead.lane - this.lane) !== 1) this.lane = lead.lane !== 1 ? 1 : him.x > 0 ? 0 : 2;
    // (nothing goes at a man who is down or only just up: it waits, not far off, and there it is a back to get on like any other)
    const waits = him.up < BREATH, pace = waits && gap < 20 ? CREEP : lead ? clamp(lead.v + (this.nose - lead.end - apart(wave)) * 2.5, .6, wave.speed + 7) : Math.max(wave.speed, CLOSING - him.v);
    this.v += (pace - this.v) * follow(8, dt);
    this.x += clamp(laneX(this.lane) - this.x, -4 * dt, 4 * dt); this.tailX += (this.x - this.tailX) * follow(1.6, dt); this.y *= 1 - follow(5, dt);
    // It is up in time to be over him when he gets there, or it is not up at all: he is never bitten by one he was not shown.
    const shown = wave.tell * (him.v + CREEP), clear = !lead || lead.end - him.s < him.v * (wave.tell + .1);
    if (gap < 0 || !waits && clear && gap < shown * .8) this.set('spent');
    else if (!waits && clear && gap < shown + wave.strike * (him.v + 8)) { this.set('rear'); this.aimX = this.x; this.aimY = 0; voice.rear(wave.tell + .1); }
  }

  /** Up, and turning to wherever he is, until it has made up its mind. */
  private rear(dt: number, gap: number, him: Him, wave: Wave, lead: Slitherling | null): void {
    this.v += (CREEP - this.v) * follow(12, dt); this.up = backOut(this.t / .32);
    // (while he is on another, or that one is still before it, it looks at him, and keeps to its own lane: that is where he is to go next. And one who is in the air is let come down first)
    this.free = him.on || lead ? 0 : him.air ? this.free : this.free + dt;
    if (this.free && (this.t < wave.tell * .6 || this.free < .2)) { this.aimX = clamp(him.x, -4.5 - him.y, 4.5 + him.y); if (!him.air) this.aimY = clamp(him.y, 0, 1.6); }
    this.x += clamp(this.aimX - this.x, -9 * dt, 9 * dt); this.y += (this.aimY - this.y) * follow(9, dt);
    if (him.down) { this.set('come'); return; }
    const under = this.t > .4 && this.hopped(gap, him);
    if (!under && (him.air || him.on || gap > him.v * .15 && (this.t < wave.tell || this.free < .1))) return;
    this.set('lunge'); this.shut = false; voice.strike(); this.strike(gap, him, under ? UNDER - him.air : wave.strike);
  }
  /** At him, to be there in so many seconds. */
  private strike(gap: number, him: Him, seconds: number): void { this.due = this.t + seconds; this.v = clamp(gap / Math.max(.03, seconds) - him.v, ...LUNGE); }
  /** Whether he has just left the ground in front of it. Then it goes for where he will come down. */
  private hopped(gap: number, him: Him): boolean {
    if (!him.air || him.air > .1 || gap < 0 || gap > (him.v + LUNGE[1]) * UNDER) return false;
    // (one who is on his way to its own lane is waited for there; but a stick that is only half over does not get him there)
    const own = laneX(this.lane), lands = him.x + him.vx * (AIR - him.air);
    this.aimX = Math.abs(lands - own) < LANE_GAP / 2 ? own : clamp(him.x + him.vx * (UNDER - him.air), -4.5, 4.5); return true;
  }

  /** Down on to the line, and along it at him; and its jaws shut a tenth of a second before it is there. */
  private lunge(dt: number, gap: number, him: Him): void {
    if (this.hopped(gap, him)) this.strike(gap, him, Math.min(this.due - this.t, UNDER - him.air));
    this.up = 1 - smooth(this.t / (this.due * .45));
    this.x += (this.aimX - this.x) * follow(16, dt); this.y += (this.aimY - this.y) * follow(16, dt);
    const late = this.t > this.due + .35;
    if (!this.shut && (gap < (him.v + this.v) * .1 || late)) { this.shut = true; voice.clack(.7); }
    if (gap < -1.5 || late) this.set('spent');
  }

  /** Its face, its hood, and how much it wriggles. */
  private look(dt: number, gap: number, him: Him, gilt: boolean): void {
    const { snake, state } = this, up = state === 'rear', open = up || state === 'lunge' && !this.shut, low = 1 - clamp(this.up, 0, 1);
    const ease = (now: number, want: number, rate: number): number => now + (want - now) * follow(rate, dt);
    if (!up && state !== 'lunge') this.up = ease(this.up, 0, 18);
    // It goes straight as it comes at him, and rigid under him.
    const [writhe, soon] = state === 'ridden' ? [0, 34] : state === 'lunge' ? [0, 14] : [this.stun > 0 ? .15 : state === 'spent' ? .3 : 1, 5];
    this.wriggle = ease(this.wriggle, writhe, soon); this.phase += dt * (up ? 7 : .6);
    // (up, it looks down its nose at him; low down its head goes back for its jaws to be open: its chin stays off the ties)
    snake.gape = ease(snake.gape, open ? lerp(1, .68, low) : state === 'ridden' ? .16 : .06, open ? 20 : 70);
    this.nod = ease(this.nod, open ? lerp(-.42, .5, low) : 0, open ? 20 : 50);
    snake.headPitch = this.nod + this.jerk * Math.sin(this.jerk * 26) * .7; snake.headRoll = this.jerk * Math.sin(this.jerk * 19) * .8;
    snake.headYaw = Math.atan2(him.x - this.x, Math.max(2, gap)) * (1 - low);
    snake.headScale = ease(snake.headScale, HEAD * (up ? 1.45 : open ? 1.25 : 1), open ? 12 : 30);
    snake.hood = clamp(this.up, 0, 1.1); snake.fire = ease(snake.fire, open ? 1 : 0, 26); snake.glow = ease(snake.glow, gilt ? 2.5 + 1.5 * Math.sin(this.t * 14) : open ? .25 : 1, 12);
  }

  /** The line along it: over the skull in six short steps, down the back in the rest, and from the first of it that is left. */
  private bake(): void {
    if (this.state !== 'ridden') this.trimmed = this.gone;
    const { rail } = this.snake, n = rail.points.length, from = this.trimmed ? this.trimmed * BEAD : -NOSE, crest = crestHeight(SLITHER.radius);
    for (let i = 0; i < n; i++) {
      const d = from < 0 && i < 6 ? from * (1 - i / 5) : from < 0 ? (SLITHER.length - .1) * (i - 5) / (n - 6) : lerp(from, SLITHER.length - .1, i / (n - 1)), at = rail.points[i];
      this.snake.nodeAt(1 - d / SLITHER.length, at); at.y += d < .2 ? skullTop(-d) : crest; if (d < 0) at.z -= d;
    }
    rail.rebake(); rail.grindable = this.up < .5;
  }

  /** What becomes of one step of his against it. */
  meet(rider: EncounterRider, him: Him, prevY: number): 'none' | 'on' | 'killed' | 'jolt' | 'floored' | 'bounce' | 'along' {
    if (!this.alive) return 'none';
    const { rail } = this.snake, gap = this.nose - him.s;
    if (him.on === this) { if (this.state !== 'ridden') { this.ride(); return 'on'; } return rider.railDistance > rail.totalLength - .9 ? 'killed' : 'none'; }
    // (hopped off with most of it gone, the rest of it goes too; with most of it still there it holds still for as long as he is in the air over it: he may be coming down on it again)
    if (this.state === 'ridden') { if (this.popped > 4) return 'killed'; if (!him.air || him.down || him.s > this.end) this.set('spent'); }
    if (gap > .4 || him.s > this.end + .2) return 'none';
    // (one who walks a bare rail is on it as a grind is: there is nothing there for him to be floored on)
    if (this.state === 'lunge' && gap > -1.5 && !him.air && Math.abs(him.x - this.x) < 1 && him.y - this.y < .75) return rider.rail ?? rider.walking ? 'jolt' : rider.guarded ? 'none' : 'floored';
    if (him.air) {
      this.snake.nodeAt(clamp(1 - (him.s - this.s) / (this.end - this.s), 0, 1), _at); const top = _at.y + crestHeight(SLITHER.radius);
      return rider.verticalSpeed < -1 && Math.abs(rider.position.x - _at.x) < 1 && prevY >= top - .25 && him.y <= top + .15 ? 'bounce' : 'none';
    }
    return this.state === 'lunge' ? 'none' : 'along';
  }

  /** He is on it: it goes rigid with the shock, and all the gold there is along it blazes up. `jolted`: up over a snout that has just had hold of his trucks, and there is no gold in that. */
  ride(jolted = false): void { this.set('ridden'); this.popped = this.popIn = 0; if (jolted) this.jerk = 1; else this.snake.glow = 3; }
  /** Come down on without a grind. */
  bounce(): void { this.stun = 1.2; this.snake.flash = .5; if (this.state === 'lunge') { this.shut = true; this.set('spent'); } }
  /** It has had him over: on over the spot it goes. */
  pass(): void { this.shut = true; this.jerk = 1; this.set('spent'); }

  /** Burst each bead his trucks have passed, from the head down, one at a time; the last keeps for the end. */
  chew(him: Him, motes: Motes, onPop: (n: number) => void): void {
    if (him.on !== this || (this.popIn -= 1 / 60) > 0 || this.gone >= SLITHER.beads - 1 || him.s < this.s + (this.gone + .5) * BEAD + .35) return;
    this.popIn = .04; this.popped++; this.pop(him, motes); onPop(this.popped);
  }
  /** The next bead goes, and leaves where it was in `_at`. */
  private pop(him: Him, motes: Motes): void {
    const bead = SLITHER.beads - 1 - this.gone; this.snake.popBead(bead); this.snake.nodeAt((bead + .5) / SLITHER.beads, _at);
    motes.burst(_at.x, _at.y, _at.z, { count: 9, speed: 7, size: .2, up: 4, color: 0x7dffb0, to: 0x127a55, along: him.v * .4 });
    motes.burst(_at.x, _at.y + .3, _at.z, { count: 5, speed: 5, size: .13, up: 5, color: 0xffe08a, to: 0xff8a2a, along: him.v * .4 });
  }

  /** `last`: there are no more of them after it. */
  die(last: boolean): void { this.set('dying'); this.last = last; this.popIn = 0; this.snake.rail.grindable = false; this.snake.glow = this.snake.hood = 0; this.snake.fire = 0; }
  /** What is left of it goes like a fuse to its tail, and there, under his nose, the last of it goes off: the last of the last of them twice as big. */
  private burn(dt: number, him: Him, motes: Motes, ring: HitRing): void {
    if (this.snake.beadsLeft && (this.popIn -= dt) <= 0) {
      this.popIn = .035; this.pop(him, motes);
      if (!this.snake.beadsLeft) {
        const z = -Math.max(this.end, him.s + 1), k = this.last ? 2 : 1;
        motes.burst(_at.x, _at.y + .4, z, { count: 30 * k, speed: 10 + 3 * (k - 1), size: .24, up: 7, color: 0xfff0a0, to: 0xffa21e, life: 1, along: him.v * .75 });
        ring.fire(_at.x, _at.y + .5, z, 3 * k, .32 + .13 * (k - 1)); voice.cork();
      }
    }
    if (this.t > .6) this.hide();
  }
}
const _at = new THREE.Vector3();
const HEAD = .95 * SLITHER.radius / .5;

/** A wave of them, and the rule that every one comes again until it is ground. */
export class Brood {
  readonly all: Slitherling[];
  private wave: Wave = { runs: [], tell: 1, strike: 1, speed: 4 };
  /** How many of this run are still to come out from under her wagon, whether none of them has yet, and the runs that are to follow it; and how soon the next one may (s). */
  private toCome = 0; private opens = true; private readonly runs: number[] = []; private wait = 0;
  /** Which side of the middle lane the next of a run lies on: by turns. And where the middle lane is. */
  private side = 1; private origin = 0;
  killed = 0;
  /** How many have gone by him since he was last on one. */
  private shunned = 0;
  private readonly him: Him = { x: 0, y: 0, s: 0, v: 0, vx: 0, air: 0, down: false, up: 9, on: null };

  constructor(kit: SnakeKit, parent: THREE.Object3D, count: number, private readonly motes: Motes, private readonly ring: HitRing) {
    this.all = Array.from({ length: count }, (_, i) => new Slitherling(kit, i));
    for (const one of this.all) parent.add(one.snake.group);
  }

  get rails() { return this.all.map(one => one.snake.rail); }
  get busy(): boolean { return this.left > 0 || this.all.some(one => one.state !== 'off'); }
  get left(): number { return this.runs.reduce((n, run) => n + run, this.toCome) + this.all.filter(one => one.alive).length; }

  start(wave: Wave): void { this.wave = wave; this.runs.push(...wave.runs); this.toCome = this.killed = this.wait = this.shunned = 0; this.him.up = 9; this.side = 1; this.opens = true; }

  /** `pace` is how fast he goes down the line, `limit` where her wagon is. Nothing is sent at a man who is `down`. */
  update(dt: number, origin: number, pace: number, limit: number, down: boolean): void {
    const { him, wave } = this; him.v = pace; him.down ||= down; this.origin = origin;
    let last: Slitherling | null = null, loose = false;
    for (const one of this.all) {
      one.step(dt, origin, him, wave, this.motes, this.ring, this.shunned > 1); if (!one.alive) continue;
      // One he has gone past dives, and comes again.
      if (one.state !== 'ridden' && one.end < him.s - 4) { one.hide(); this.toCome++; this.shunned++; continue; }
      if (one.state !== 'ridden') loose = true; if (one.end > him.s - 1 && (!last || one.s > last.s)) last = one;
    }
    // (a run sets out as soon as he is on the last of the one before it)
    if (!this.toCome && !loose) { this.toCome = this.runs.shift() ?? 0; this.opens = true; }
    if (!this.toCome || him.down) return;
    const lead = this.opens ? null : last, free = this.all.find(one => one.state === 'off');
    if (!free || (lead ? limit - 1.5 - NOSE < lead.end + apart(wave) : (this.wait -= dt) > 0)) return;
    const lane = !lead ? laneOf(him.x) : lead.lane !== 1 ? 1 : 1 + (this.side = -this.side);
    this.toCome--; this.opens = false; this.wait = .45; free.emerge(origin, lane, limit - 1.5, wave.speed, lead); voice.hiss(.5, .9); voice.rattle(.7);
  }

  /** The rider's step against all of them. `onClean`: he has come down on the back of one, and it never had hold of him. */
  meet(rider: EncounterRider, origin: number, hooks: { onKill(last: boolean): void; onPop(n: number): void; onClean(): void; onBite(): void; onAlong(one: Slitherling): void }): void {
    const { him } = this, x = rider.position.x - origin, prevY = him.y, flew = him.air;
    him.vx = (x - him.x) * 60; him.x = x; him.y = rider.position.y; him.s = -rider.position.z; him.down = rider.guarded && !rider.immune; him.up = him.down ? 0 : him.up + 1 / 60;
    him.air = rider.supported || rider.holding || rider.walking ? 0 : him.air + 1 / 60; him.on = rider.rail && this.all.find(one => one.snake.rail === rider.rail) || null; if (him.on) this.shunned = 0;
    for (const one of this.all) {
      const what = one.meet(rider, him, prevY);
      if (what === 'on') { voice.squeal(.6); if (flew > .15) hooks.onClean(); }
      else if (what === 'killed') { const last = this.left === 1; one.die(last); this.killed++; hooks.onKill(last); }
      else if (what === 'jolt') { if (rider.carryOnto(one.snake.rail)) { one.ride(true); rider.unsettle(KNOCK); voice.clack(1, true); hooks.onBite(); } }
      else if (what === 'floored') { if (rider.tumble(-3)) { one.pass(); voice.bite(.7); hooks.onBite(); } }
      else if (what === 'bounce') { one.bounce(); rider.stomped(); voice.boing(); }
      else if (what === 'along') hooks.onAlong(one);
      one.chew(him, this.motes, hooks.onPop);
    }
  }

  clear(): void { this.toCome = this.killed = this.runs.length = 0; for (const one of this.all) one.hide(); }
  present(alpha: number, pulse: number, glow: RippleGlow): void {
    for (const one of this.all) {
      one.snake.present(alpha, pulse); if (!one.alive) continue;
      // (the light of its mouth stands behind it, on the deck: it has a face, and that is to be seen. Once it has shut on him the light is all round him, for as long as it takes to shake him)
      glow.at(one.snake.joint(_at), 2.6, one.snake.fire * glowAhead(one.nose - this.him.s), -1.3, 0);
      if (one.jerk) glow.at(_at.set(this.origin + this.him.x, this.him.y + .7, -this.him.s), 2.6, one.jerk, -.8, 0);
    }
  }
  dispose(): void { for (const one of this.all) one.snake.dispose(); }
}

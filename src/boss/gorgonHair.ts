import * as THREE from 'three';
import type { Rail } from '../rails';
import { clamp, follow, lerp, smooth, steady } from './gorgonKit';
import { LOCKS, type GorgonRig } from './gorgonRig';
import { crestHeight, humpOf, Snake, type SnakeKit } from './gorgonSnake';
import { laneX } from './gorgonLanes';

// A LOCK OF HER HAIR: a great snake with its root in her scalp. At rest it curls and watches. Roused, it
// rears out over the line, hangs over the lane it means to hit, and comes down on it; its teeth go into the
// sleepers and it is stuck, taut from the line to her head, and that is a rail. All of its poses are one
// curve from the root to the head, so it is never in two places: only the ends and the pull on them change.
//
// One caught in her own stare goes to stone in mid-strike. It is still a rail, but a rotten one: pieces are
// out of it already, and it falls away from its near end while he makes up his mind.

export type LockMode = 'hair' | 'rear' | 'strike' | 'stuck' | 'stone' | 'back' | 'torn' | 'gone';

/** A hump travelling down a taut neck from her end to its teeth, and how red it is. */
export interface Whip { s: number; v: number; height: number; live: boolean; heat: number; }

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();
const HAIR_GIRTH = .7;
export const LOCK_RADIUS = .52;
/** How far past the edge of a break it still carries him (m): a thumb that means to let go at the edge is as often a little after it as before. */
const LATE = 1;
/** The height a stuck snake's own middle lies at, by its teeth. */
export const STUCK_Y = .5;

export class Lock {
  readonly snake: Snake;
  mode: LockMode = 'hair';
  /** Seconds in this mode. */
  t = 0;
  lane = 1;
  /** Where its teeth are, or are going, along the line. */
  headS = 0;
  readonly whips: Whip[] = [];
  /** How far it reaches out over the line as it rears (m back from the wagon), and how high. */
  reach = 9; high = 8.4;
  private readonly root = new THREE.Vector3();
  private readonly rootDir = new THREE.Vector3(0, 1, 0);
  readonly head = new THREE.Vector3();
  private readonly headDir = new THREE.Vector3(0, 0, 1);
  private readonly from = new THREE.Vector3();
  private readonly fromDir = new THREE.Vector3();
  private rootPull = 1.5;
  private headPull = 1.2;
  private girth = HAIR_GIRTH;
  private strikeFor = .24;
  private fresh = true;
  private limpFor = 0;
  /** In stone: the pieces missing (m from its teeth), how much of its near end has fallen away, and when that starts. */
  readonly gaps: { from: number; to: number }[] = [];
  gone = 0;
  private stands = 2.4;
  private uppers: readonly Rail[] = [];
  /** He has run off the edge of a break, and is under what stands beyond it. */
  missed = false;
  /** Told of each piece as it falls. */
  onCrumble: ((at: THREE.Vector3) => void) | null = null;
  private fell = 0;

  constructor(kit: SnakeKit, readonly index: number) {
    this.snake = new Snake(kit, { name: `Lock ${index}`, radius: LOCK_RADIUS, nodes: 30, rings: 54, root: .82, neck: .74, head: 1.02 });
    // (it hauls him up to her: a climb costs nothing, and a slow start is not a slow ride)
    this.snake.rail.slopeGravity = 0; this.snake.rail.drive = 14.5; this.snake.rail.drivePull = 11; steady(this.snake.rail, .3);
    // (and it is what he wants, when there is a plain rail under it)
    this.snake.rail.magnet = 1;
    this.snake.rail.hopsTo = () => [this.snake.rail, ...this.uppers];
  }

  get rail() { return this.snake.rail; }

  private set(mode: LockMode): void { this.mode = mode; this.t = 0; this.from.copy(this.head); this.fromDir.copy(this.headDir); }

  // ----------------------------------------------------------- her orders --

  rear(lane: number, reach = 9, high = 8.4): void { this.lane = lane; this.reach = reach; this.high = high; this.set('rear'); }
  /** Down on `lane` at `s`, there in `seconds`. */
  strike(lane: number, s: number, seconds = .24): void { this.lane = lane; this.headS = s; this.strikeFor = seconds; this.set('strike'); }
  /** Teeth in the sleepers. It is not there to be ridden until it is `caught`: a feint is out again at once, and whoever got on one would tear it out
   * from under the strike that was to stay, which then would stay for good. */
  stick(): void { this.set('stuck'); this.whips.length = 0; this.caught = false; }
  caught = false;
  /** Its place is taken by a tress (gorgonTress): nothing of it to draw, but no bald patch either. */
  lend(): void { this.free(); this.mode = 'gone'; this.snake.shown = false; this.snake.rail.grindable = false; }
  /** Let go, and home. */
  recoil(): void { this.whips.length = 0; this.set('back'); }
  whip(s: number, v: number, height = 1): void { this.whips.push({ s, v, height, live: true, heat: 0 }); }
  /** Her own stare has it. `gaps` are the parts of its length (0 at its teeth) already missing; `uppers` are rails for what stands beyond each. */
  petrify(gaps: readonly (readonly [number, number])[], uppers: readonly Rail[], stands = 2.4): void {
    this.set('stone'); this.whips.length = 0; this.gone = this.fell = 0; this.missed = false; this.stands = stands; this.uppers = uppers; for (const rail of uppers) rail.hopsTo = this.snake.rail.hopsTo;
    const length = this.length; this.gaps.length = 0; for (const [a, b] of gaps) this.gaps.push({ from: a * length, to: b * length });
  }
  /** The shell breaks off what is left, and it is hair again. */
  thaw(): void { this.free(); this.snake.stone = 0; this.snake.holes.length = 0; this.snake.headless = false; this.head.lerpVectors(this.root, this.head, .35); this.snake.flash = .6; this.recoil(); }
  private free(): void { for (const rail of this.uppers) { rail.grindable = false; for (const p of rail.points) p.y = -900; rail.rebake(); } this.uppers = []; this.gaps.length = 0; }

  private get length(): number { return Math.max(6, this.head.distanceTo(this.root)); }
  /** Its whole length out (m), and the pieces missing from it as places along the line. */
  get reachOut(): number { return this.length; }
  gapsAlong(): [number, number][] {
    if (this.mode !== 'stone') return [];
    const run = (-this.root.z - this.headS) / this.length;
    return this.gaps.map(gap => [this.headS + gap.from * run, this.headS + gap.to * run]);
  }
  /** How high his trucks go on it, in stone, at a place along the line. */
  heightAt(s: number): number { return lerp(this.head.y, this.root.y, clamp((s - this.headS) / Math.max(1, -this.root.z - this.headS), 0, 1)) + crestHeight(LOCK_RADIUS) + .15; }
  owns(rail: Rail | null): boolean { return !!rail && (rail === this.snake.rail || this.uppers.includes(rail)); }
  /** Its rail, or the piece of it, that passes nearest a place: whatever there is to ride there. */
  near1(at: THREE.Vector3): Rail | null {
    let best: Rail | null = null, reach = 1e9;
    for (const rail of [this.snake.rail, ...this.uppers]) { if (!rail.grindable) continue; const d = rail.closestDistance(at); if (d < reach) { reach = d; best = rail; } }
    return best;
  }
  /** What is left to ride from a place on one of its rails to her scalp (m). */
  leftFrom(rail: Rail, at: number): number {
    if (this.mode !== 'stone') return rail.totalLength - at;
    const i = rail === this.snake.rail ? 0 : 1 + this.uppers.indexOf(rail);
    return i >= this.gaps.length ? rail.totalLength - at : rail.totalLength - at + (this.length - this.gaps[i].from);
  }

  /** Pulled out by the root: it falls where it lies. */
  tear(dt: number, vx: number, vy: number, vz: number): void {
    this.free(); this.whips.length = this.snake.humps.length = 0; this.snake.slacken(dt, vx, vy, vz); this.limpFor = 0; this.set('torn');
  }
  /** Gone all at once: a stone one breaks to pieces where it stands. */
  shatter(each: (at: THREE.Vector3) => void): void {
    for (let i = 2; i < this.snake.count; i += 2) { const u = i / (this.snake.count - 1); if (!this.snake.holes.some(hole => u > hole.a && u < hole.b)) each(this.snake.nodes[i]); }
    this.free(); this.mode = 'gone'; this.snake.shown = false; this.snake.rail.grindable = false;
  }

  /** On her head as she was at the start of a round, or torn out long ago. */
  settle(rig: GorgonRig, there: boolean): void {
    this.free(); this.snake.mend(); this.whips.length = 0; this.set(there ? 'hair' : 'gone'); this.snake.shown = there;
    this.snake.rail.grindable = false; this.fresh = true; this.girth = HAIR_GIRTH;
    if (there) { this.step(0, rig, 0, 0, () => -900, 0); this.snake.snap(); }
    rig.bald(this.index, !there);
  }

  // ------------------------------------------------------------ the step --

  /** `moved` is how far the wagon has come this step; her frame is the rig's. */
  step(dt: number, rig: GorgonRig, moved: number, clock: number, floor: (x: number, z: number) => number, riderS: number): void {
    if (this.mode === 'gone') return;
    this.t += dt; this.snake.step(dt); this.snake.remember();
    if (this.mode === 'torn') {
      this.limpFor += dt;
      this.snake.dangle(dt, 30, this.limpFor > 1.5 ? () => -900 : floor);
      this.snake.glow *= Math.exp(-dt * 8); this.snake.gape = .5; this.snake.rail.grindable = false;
      if (this.limpFor > 3) { this.mode = 'gone'; this.snake.shown = false; }
      return;
    }
    rig.socket(this.index, this.root, this.rootDir);
    const stone = this.mode === 'stone', stuck = this.mode === 'stuck' || stone;
    if (!stuck) { this.head.z -= moved; this.from.z -= moved; }
    // (stone does not stretch: its teeth plough along the line after the train)
    if (stone) this.headS += moved;
    const [lx, ly] = LOCKS[this.index], side = Math.sign(lx) || (this.index % 2 ? 1 : -1);
    let rate = 7, girth = HAIR_GIRTH, rootPull = 1.5, headPull = 1.15, glow = 0, gape = .1 + .06 * Math.sin(clock * 2.3 + this.index);
    const wantHead = _a, wantDir = _b;
    if (this.mode === 'hair') {
      // Curled round her head, each to its own time, faces to the rider.
      const p = clock * (1.1 + this.index * .07) + this.index * 1.9, long = 2.9 + (ly > 1.4 ? .7 : 0);
      wantHead.copy(this.root).addScaledVector(this.rootDir, long * .72);
      wantHead.x += side * (.9 + .35 * Math.sin(p)); wantHead.y += .35 + .45 * Math.sin(p * .83 + 1); wantHead.z += 1.15 + .4 * Math.cos(p * .7);
      wantDir.set(side * .22 + .25 * Math.sin(p * .6), -.22 + .2 * Math.sin(p * 1.1), 1).normalize();
      rate = 6; rootPull = 1.9; headPull = 1.5;
    } else if (this.mode === 'rear') {
      // Out over the line, above the lane it has chosen; a last pull back before it goes.
      const k = smooth(this.t / .5), back = smooth((this.t - .55) / .4) * 1.6;
      wantHead.set(rig.at.x + laneX(this.lane) * .92 + Math.sin(clock * 6 + this.index) * .22, this.high + back * .7 + Math.sin(clock * 5) * .14, rig.at.z + this.reach * k - back);
      wantDir.set(0, -.42, 1).normalize();
      rate = 9; girth = 1; rootPull = 4.2; headPull = 3.4; glow = .55; gape = .35 + .5 * k;
    } else if (this.mode === 'strike') {
      const u = clamp(this.t / this.strikeFor, 0, 1), k = u * u * (1.6 - .6 * u);
      this.head.set(lerp(this.from.x, rig.at.x + laneX(this.lane), Math.min(1, u * 1.5)), lerp(this.from.y, STUCK_Y + .1, k), lerp(this.from.z, -this.headS, k));
      this.headDir.copy(this.fromDir).lerp(_d.set(0, -.6, 1).normalize(), k).normalize();
      girth = 1; rootPull = lerp(4.2, 5, u); headPull = lerp(3.4, 9, u); glow = .7; gape = 1; rate = 60;
    } else if (stuck) {
      // Flat along the lane from its teeth, then up to her.
      const length = Math.max(8, -this.root.z - this.headS);
      const alive = stone ? 0 : 1;
      this.head.set(rig.at.x + laneX(this.lane) + Math.sin(clock * 38) * .035 * alive, STUCK_Y + Math.sin(clock * 31) * .025 * alive, -this.headS);
      this.headDir.set(0, -.05, 1).normalize();
      // (it hangs: low for most of its length, so that a rider beside it has time to make up his mind, then up to her)
      girth = lerp(1, .94, clamp((length - 30) / 16, 0, 1)); rootPull = length * .3; headPull = length * .5;
      glow = 1; gape = .25; rate = 14;
      // (stone hangs in no curve: one hard ramp from its teeth to her)
      if (stone) { this.headDir.subVectors(this.head, this.root).normalize(); rootPull = headPull = length / 3; }
    } else if (this.mode === 'back') {
      const k = smooth(this.t / .7);
      _d.copy(this.root).addScaledVector(this.rootDir, 2.4); _d.z += 1.4;
      this.head.lerpVectors(this.from, _d, k); this.head.y += Math.sin(k * Math.PI) * 3.4;
      this.headDir.copy(this.fromDir).lerp(_d.set(side * .2, -.2, 1), k).normalize();
      rootPull = lerp(5, 1.9, k); headPull = lerp(7, 1.5, k); girth = lerp(1, HAIR_GIRTH, k); rate = 12;
      if (this.t >= .7) this.set('hair');
    }
    if (this.mode === 'hair' || this.mode === 'rear') {
      if (this.fresh) { this.head.copy(wantHead); this.headDir.copy(wantDir); }
      const k = follow(rate, dt); this.head.lerp(wantHead, k); this.headDir.lerp(wantDir, k).normalize();
    }
    const ease = this.fresh ? 1 : follow(rate, dt);
    this.rootPull += (rootPull - this.rootPull) * ease; this.headPull += (headPull - this.headPull) * ease; this.girth += (girth - this.girth) * (this.fresh ? 1 : follow(10, dt));
    this.fresh = false;
    this.snake.girth = this.girth; this.snake.gape += (gape - this.snake.gape) * follow(18, dt); this.snake.glow += (glow - this.snake.glow) * follow(12, dt);
    // The way it leaves her: out of her scalp at rest, straight at its teeth when it is taut.
    if (stuck || this.mode === 'strike') {
      const k = this.mode === 'strike' ? smooth(this.t / this.strikeFor) * .7 : lerp(.7, 1, smooth(this.t / .2));
      _d.subVectors(this.head, this.root).normalize(); if (!stone) _d.y *= 1.6; this.rootDir.lerp(_d, k).normalize();
    }
    this.snake.arc(this.root, this.rootDir, this.rootPull, this.head, this.headDir, this.headPull);
    if (this.mode === 'hair') this.snake.sway(.22, .16, 1.1, clock * 1.7 + this.index);
    else if (this.mode === 'rear') this.snake.sway(.5, .4, 1.4, clock * 3 + this.index);
    else if (this.mode === 'stuck' && this.t < .4) this.snake.sway(0, Math.exp(-this.t * 9) * 1.1, 1.5, this.t * 40);
    this.stepWhips(dt, stuck, riderS);
    if (stone) { this.stepStone(dt, riderS); return; }
    if (stuck) this.snake.bakeRail(.9, .5);
    this.snake.rail.grindable = stuck && this.caught && this.t > .1;
  }

  /** Stone: the light runs down it, and after a while it starts to go from the near end. `ridden` holds the line under him still. */
  ridden = false;
  private stepStone(dt: number, riderS: number): void {
    const { snake } = this, length = this.length;
    snake.stone = clamp(this.t / .22, 0, 1); snake.gape = 1;
    if (this.t > this.stands) this.gone = Math.min(length - 3, this.gone + dt * 8.5);
    // Drawn from its teeth back; the line is measured the same way.
    const u = (d: number): number => 1 - clamp(d / length, 0, 1), { holes } = snake; holes.length = 0;
    // (whoever has missed it runs into the broken end from below, and so much of that comes away round him: it is no more than stone, and rotten)
    if (this.missed) { const at = (riderS - this.headS) / Math.max(1, -this.root.z - this.headS) * length, gap = this.gaps.find(one => at > one.from && at < one.to + 2);
      while (gap && gap.to < Math.min(at + 1.4, length - 3)) { gap.to += .6; this.onCrumble?.(snake.nodeAt(u(gap.to), _a)); } }
    for (const gap of this.gaps) holes.push({ a: u(gap.to), b: u(gap.from) });
    if (this.gone > .2) { holes.push({ a: u(this.gone), b: 1.01 }); snake.headless = true; }
    while (this.fell < this.gone) { snake.nodeAt(u(this.fell), _a); if (!this.gaps.some(gap => this.fell > gap.from && this.fell < gap.to)) this.onCrumble?.(_a); this.fell += 1.1; }
    if (!this.ridden) {
      let from = .9; const rails = [snake.rail, ...this.uppers];
      rails.forEach((rail, i) => {
        const gap = this.gaps[i], to = gap ? gap.from + LATE : i <= this.gaps.length ? length - .5 : 0, near = Math.max(from, this.gone + .3), stands = i <= this.gaps.length && near < to - 1.5;
        // (a break is hopped, and come down beyond: Grind held down, it had him up from under it, and there was nothing to it)
        rail.grindable = stands && this.t > .12 && !(i && this.missed);
        if (stands) snake.bakeSpan(rail, u(near), u(to));
        from = gap ? gap.to : length;
      });
    } else {
      // (it still moves with the train under him: the same pieces, laid where they are now)
      const rails = [snake.rail, ...this.uppers]; let from = .9;
      rails.forEach((rail, i) => { const gap = this.gaps[i]; if (i > this.gaps.length) return; const to = gap ? gap.from + LATE : length - .5; if (rail.grindable) snake.bakeSpan(rail, u(Math.max(from, this.near[i] ?? from)), u(to)); from = gap ? gap.to : length; });
      return;
    }
    let from = .9; this.near.length = 0;
    for (let i = 0; i <= this.gaps.length; i++) { this.near.push(Math.max(from, this.gone + .3)); from = this.gaps[i]?.to ?? length; }
  }
  /** Where each standing piece began when he got on (m from its teeth). */
  private readonly near: number[] = [];

  private stepWhips(dt: number, stuck: boolean, riderS: number): void {
    const humps = this.snake.humps; humps.length = 0;
    if (!stuck) { this.whips.length = 0; return; }
    // (where a stone neck breaks off he has to hop as well: the edge he leaves is red, for as long as it is there, and what he comes down on is gold)
    if (this.mode === 'stone') { this.gapsAlong().forEach(([edge], i) => { if (this.gaps[i].from > this.gone) humps.push({ s: edge - .3, was: edge - .3, height: 0, width: .5, heat: this.snake.stone }); }); return; }
    for (let i = this.whips.length - 1; i >= 0; i--) {
      const whip = this.whips[i]; whip.s -= whip.v * dt;
      if (whip.s < this.headS + 1.4) { this.whips.splice(i, 1); this.snake.flash = .25; continue; }
      humps.push(humpOf(whip, whip.height * clamp((-this.root.z - whip.s) / 2.5, 0, 1), 1.25, riderS, dt));
    }
  }

  dispose(): void { this.snake.dispose(); }
}

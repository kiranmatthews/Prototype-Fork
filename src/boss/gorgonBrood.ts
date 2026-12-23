import * as THREE from 'three';
import type { EncounterRider } from './encounter';
import { clamp, follow, lerp, smooth, steady } from './gorgonKit';
import { crestHeight, Snake, type SnakeKit } from './gorgonSnake';
import { LANES, laneX } from './gorgonLanes';
import { RAIL_Y } from './gorgonTrack';
import type { HitRing, Motes } from './gorgonFx';
import { gorgonVoice as voice } from './gorgonVoice';

// SLITHERLINGS: locks cut from her head, come back down the line on their own. A rider kills one the only
// way anything here is killed: he gets on its back and grinds it. It goes rigid with the shock, its beads
// burst one by one under his trucks, and at the far end the last of it goes off like a cork. One going his
// way is taken from the tail; one coming at him has its mouth first, and is hopped before it is ridden.

export const SLITHER = { beads: 8, length: 10.5, radius: .44 } as const;
const HURT = { x: 1.0, s: 1.0, y: .95 };

export type SlitherState = 'off' | 'arrive' | 'slither' | 'ridden' | 'shaken' | 'dying';

export class Slitherling {
  readonly snake: Snake;
  state: SlitherState = 'off';
  lane = 1;
  /** The nearer end of it to where it began, and its length left. */
  tail = 0;
  /** +1 going the rider's way, -1 coming at him. */
  way = 1;
  speed = 4;
  t = 0;
  private wriggle = 1;
  private phase = 0;
  private from = new THREE.Vector3();
  private stun = 0;
  /** Beads gone from its nearer end when he last got on: the line he rides starts there, and holds still under him. */
  private trimmed = 0;
  /** Which burst this is of the run: its note. */
  popped = 0;

  constructor(kit: SnakeKit, index: number) {
    this.snake = new Snake(kit, { name: `Slitherling ${index}`, radius: SLITHER.radius, nodes: 22, rings: SLITHER.beads * 7, beads: SLITHER.beads, root: .5, neck: .9, head: .95 });
    this.snake.shown = false; this.phase = index * 1.7; steady(this.snake.rail, .4);
  }

  get alive(): boolean { return this.state !== 'off' && this.state !== 'dying'; }
  get ridable(): boolean { return this.state === 'slither' || this.state === 'ridden' || this.state === 'shaken'; }
  /** The ends of what is left of it, near and far along the line. */
  get near(): number { return this.tail + (this.way > 0 ? this.gone : 0) * SLITHER.length / SLITHER.beads; }
  get far(): number { return this.tail + SLITHER.length - (this.way < 0 ? 0 : 0); }
  get headS(): number { return this.way > 0 ? this.tail + SLITHER.length : this.tail; }
  private get gone(): number { let n = 0; while (n < SLITHER.beads && this.snake.burst[n]) n++; return n; }

  /** Up over the viaduct's side and into its lane, `s` metres down the line. */
  arrive(origin: number, lane: number, s: number, way: number, speed: number): void {
    const side = lane === 0 ? -1 : lane === 2 ? 1 : this.phase % 2 < 1 ? -1 : 1;
    this.lane = lane; this.tail = s; this.way = way; this.speed = speed; this.t = 0; this.popped = 0; this.wriggle = 1; this.stun = 0; this.trimmed = 0;
    this.from.set(origin + side * 8.5, -5, 0);
    this.snake.mend(); this.snake.shown = true; this.state = 'arrive';
    this.pose(origin, 0); this.snake.snap();
  }

  /** Out from under her wagon, teeth first, down the lane he is in. */
  emerge(origin: number, lane: number, s: number, speed: number): void {
    this.lane = lane; this.tail = s; this.way = -1; this.speed = speed; this.t = 0; this.popped = 0; this.wriggle = 1; this.stun = 0; this.trimmed = 0;
    this.snake.mend(); this.snake.shown = true; this.state = 'slither'; this.pose(origin, 1); this.snake.snap();
  }

  private pose(origin: number, arrived: number): void {
    const n = this.snake.count, x = origin + laneX(this.lane), y = RAIL_Y + SLITHER.radius * .62;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), s = this.way > 0 ? this.tail + u * SLITHER.length : this.tail + (1 - u) * SLITHER.length;
      const calm = lerp(1, .35, smooth((u - .6) / .4));
      const node = this.snake.nodes[i];
      node.set(x + Math.sin(s * .95 - this.phase * this.way) * .58 * calm * this.wriggle, y + (u > .86 ? (u - .86) * 1.6 * this.wriggle : 0), -s);
      if (arrived < 1) {
        // (it comes over the side head first, the rest of it following the same way)
        const k = smooth(clamp(arrived * 2.1 - (1 - u) * 1.1, 0, 1)), arch = Math.sin(k * Math.PI) * 2.6;
        node.x = lerp(this.from.x, node.x, k); node.y = lerp(this.from.y, node.y, k) + arch;
      }
    }
  }

  /** One step; `limit` is where her wagon is. */
  step(dt: number, origin: number, limit: number): void {
    if (this.state === 'off') return;
    this.t += dt; this.snake.step(dt); this.snake.remember();
    if (this.state === 'dying') {
      if (this.t > 1.2) { this.state = 'off'; this.snake.shown = false; }
      return;
    }
    this.phase += dt * 5.2;
    if (this.state === 'arrive') {
      this.pose(origin, this.t / .95);
      if (this.t >= .95) { this.state = 'slither'; this.t = 0; }
    } else if (this.state === 'slither' || this.state === 'shaken') {
      this.stun = Math.max(0, this.stun - dt);
      this.wriggle += ((this.stun > 0 ? .15 : 1) - this.wriggle) * follow(9, dt);
      // (one going his way waits for him short of her wagon, however long he stands about)
      const room = this.way > 0 ? clamp((limit - SLITHER.length - 1 - this.tail) / 2, 0, 1) : 1;
      this.tail += this.way * this.speed * room * (this.stun > 0 ? .2 : 1) * dt;
      this.pose(origin, 1);
      this.snake.gape = this.way < 0 ? .72 + .2 * Math.sin(this.t * 9) : .15 + .1 * Math.sin(this.t * 6);
    } else if (this.state === 'ridden') {
      // Rigid: it holds dead still under him.
      this.wriggle *= Math.exp(-dt * 34); this.pose(origin, 1); this.snake.gape = 1;
    }
    this.snake.rail.grindable = this.ridable;
    this.snake.glow = lerp(this.snake.glow, this.ridable ? 1 : .2, follow(10, dt));
    this.bake();
  }

  /** The line along its back, from its nearer end to its farther one, as much of it as is left. */
  bake(): void {
    if (this.state !== 'ridden') this.trimmed = this.gone;
    this.snake.bakeRail(this.way < 0, this.way < 0 ? 1.0 : this.trimmed / SLITHER.beads * SLITHER.length + .1, .1);
  }

  /** One step of a rider against it: ridden, bitten, bumped or bounced on. Returns what happened. */
  meet(rider: EncounterRider, origin: number, prevY: number): 'none' | 'mounted' | 'left' | 'killed' | 'bite' | 'trip' | 'bounce' | 'aboard' {
    if (!this.alive || this.state === 'arrive') return 'none';
    const on = rider.rail === this.snake.rail, s = -rider.position.z, x = rider.position.x - origin, y = rider.position.y;
    if (on) {
      const first = this.state !== 'ridden';
      if (first) { this.state = 'ridden'; this.t = 0; }
      return rider.railDistance >= this.snake.rail.totalLength - .85 ? 'killed' : first ? 'mounted' : 'none';
    }
    if (this.state === 'ridden') { this.state = 'shaken'; this.t = 0; return 'left'; }
    if (!rider.alive) return 'none';
    // The mouth of one that is coming at him.
    const mouth = this.way < 0 ? this.tail - .5 : this.headS + .4;
    if (this.way < 0 && !rider.guarded && Math.abs(x - laneX(this.lane)) < HURT.x && Math.abs(s - mouth) < HURT.s && y < HURT.y) return 'bite';
    // Its back, met any way but on the trucks.
    if (s > this.near - .2 && s < this.tail + SLITHER.length + .2 && Math.abs(x - laneX(this.lane)) < 1.0) {
      const top = RAIL_Y + SLITHER.radius * .62 + crestHeight(SLITHER.radius);
      if (!rider.supported && !rider.holding && rider.verticalSpeed < -1 && prevY >= top - .25 && y <= top + .15) { this.stun = 1.2; this.snake.flash = .5; return 'bounce'; }
      if (rider.supported && !rider.guarded && y < .5) return 'trip';
      // (it lies on the rail: a grind that runs into it runs up on to it, and so does a man who walks the rail)
      if ((rider.rail ?? rider.walking) && y < .7 && s > this.near + .25 && s < this.far - 1.4) return 'aboard';
    }
    return 'none';
  }

  /** Burst every bead the rider's trucks have passed; true for each new one. */
  chew(rider: EncounterRider, motes: Motes, onPop: (at: THREE.Vector3, n: number) => void): void {
    if (this.state !== 'ridden') return;
    const s = -rider.position.z, each = SLITHER.length / SLITHER.beads;
    for (let i = 0; i < SLITHER.beads - 1; i++) {
      const bead = this.way > 0 ? i : SLITHER.beads - 1 - i;
      const at = this.tail + (i + .5) * each;
      if (s < at + .35 || this.snake.burst[bead]) continue;
      // (the ends keep their head till the very last: a cork stays in the bottle)
      if (this.way < 0 && bead === SLITHER.beads - 1) continue;
      this.snake.popBead(bead); this.popped++;
      this.snake.nodeAt((bead + .5) / SLITHER.beads, _at);
      motes.burst(_at.x, _at.y, _at.z, { count: 9, speed: 7, size: .2, up: 4, color: 0x7dffb0, to: 0x127a55 });
      motes.burst(_at.x, _at.y + .3, _at.z, { count: 5, speed: 5, size: .13, up: 5, color: 0xffe08a, to: 0xff8a2a });
      onPop(_at, this.popped);
    }
  }

  die(motes: Motes, ring: HitRing): void {
    this.state = 'dying'; this.t = 0; this.snake.rail.grindable = false; this.snake.glow = 0;
    for (let i = 0; i < SLITHER.beads; i++) if (this.snake.popBead(i)) {
      this.snake.nodeAt((i + .5) / SLITHER.beads, _at); motes.burst(_at.x, _at.y, _at.z, { count: 7, speed: 8, size: .2, up: 5, color: 0x7dffb0, to: 0x127a55 });
    }
    const h = this.snake.headAt;
    motes.burst(h.x, h.y + .3, h.z, { count: 26, speed: 11, size: .24, up: 7, color: 0xfff0a0, to: 0xff4f9e, life: 1 });
    ring.fire(h.x, h.y + .6, h.z, 3.4, .32);
    voice.cork();
  }

  hide(): void { this.state = 'off'; this.snake.shown = false; this.snake.rail.grindable = false; this.snake.glow = 0; }
}
const _at = new THREE.Vector3();

/** A wave of them, and the rules for keeping one in front of the rider until every one is ground. */
export class Brood {
  readonly all: Slitherling[];
  /** Lane, way and lead of each still to come, in order. */
  private queue: { lane: number; way: number; lead: number; speed: number }[] = [];
  private wait = 0;
  total = 0; killed = 0;
  private prevY = 0;

  constructor(kit: SnakeKit, parent: THREE.Object3D, count: number, private readonly motes: Motes, private readonly ring: HitRing) {
    this.all = Array.from({ length: count }, (_, i) => new Slitherling(kit, i));
    for (const one of this.all) parent.add(one.snake.group);
  }

  get rails() { return this.all.map(one => one.snake.rail); }
  get busy(): boolean { return this.queue.length > 0 || this.all.some(one => one.state !== 'off'); }
  get left(): number { return this.queue.length + this.all.filter(one => one.alive).length; }

  start(wave: readonly { lane: number; way: number; lead: number; speed?: number }[]): void {
    this.queue = wave.map(entry => ({ speed: 4, ...entry })); this.total = wave.length; this.killed = 0; this.wait = 0;
  }

  update(dt: number, origin: number, riderS: number, limit: number, riderLane: number): void {
    this.wait -= dt;
    for (const one of this.all) {
      one.step(dt, origin, limit);
      // One he has gone past dives over the side, and comes up ahead of him again.
      if (one.alive && one.state !== 'ridden' && one.state !== 'arrive' && Math.max(one.tail, one.tail + SLITHER.length) < riderS - 7) {
        this.queue.push({ lane: one.lane, way: one.way, lead: 34, speed: one.speed }); one.hide();
      }
    }
    if (this.wait > 0 || !this.queue.length) return;
    const free = this.all.find(one => one.state === 'off'); if (!free) return;
    const next = this.queue[0], s = riderS + next.lead;
    if (next.way < 0) {
      // (one at a time, and always at him)
      if (this.all.some(one => one.alive && one.way < 0 && one.tail + SLITHER.length > riderS - 1)) return;
      this.queue.shift(); this.wait = .35; free.emerge(origin, riderLane, limit - 1.5, next.speed); voice.hiss(.5, .9); voice.rattle(.7); return;
    }
    // (kept short of her wagon, and off a lane another one is in)
    const at = Math.min(s, limit - SLITHER.length - 2);
    const lane = this.all.some(one => one.alive && one.lane === next.lane && Math.abs(one.tail - at) < SLITHER.length + 3)
      ? [0, 1, 2].find(l => !this.all.some(one => one.alive && one.lane === l)) ?? next.lane : next.lane;
    this.queue.shift(); this.wait = .55;
    free.arrive(origin, clamp(lane, 0, LANES - 1), at, next.way, next.speed);
    voice.rattle(.5);
  }

  /** The rider's step against all of them. */
  meet(rider: EncounterRider, origin: number, hooks: { onKill(one: Slitherling): void; onPop(at: THREE.Vector3, n: number): void; onBite(one: Slitherling): void }): void {
    for (const one of this.all) {
      const what = one.meet(rider, origin, this.prevY);
      if (what === 'mounted') voice.squeal(.6);
      else if (what === 'killed') { one.chew(rider, this.motes, hooks.onPop); one.die(this.motes, this.ring); this.killed++; hooks.onKill(one); }
      else if (what === 'bite') hooks.onBite(one);
      else if (what === 'trip') rider.tumble(-3);
      else if (what === 'aboard') rider.carryOnto(one.snake.rail);
      else if (what === 'bounce') { rider.stomped(); voice.boing(); }
      one.chew(rider, this.motes, hooks.onPop);
    }
    this.prevY = rider.position.y;
  }

  clear(): void { this.queue.length = 0; for (const one of this.all) one.hide(); this.total = this.killed = 0; }
  present(alpha: number, pulse: number): void { for (const one of this.all) one.snake.present(alpha, pulse); }
  dispose(): void { for (const one of this.all) one.snake.dispose(); }
}

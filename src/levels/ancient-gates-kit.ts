import type { CustomComponent, CustomGroup, CustomLevelData } from '../level';
import { createLoopMeshData } from '../loopRide';
import { cubeIndices, cubeVertices } from './unit-cube';
import { offering } from './ancient-gates-crates';
import { dressAncientGates, stone, type Court } from './ancient-gates-art';

export interface Section {
  name: string;
  a: number;
  b: number;
  y: number;
  court: Court;
}
export interface Bowl {
  name: string;
  west: number;
  east: number;
  floor: number;
  westY: number;
  eastY: number;
  cross: number;
  left: number;
  right: number;
}
type Point = [number, number, number];
type Lift = { amp: number; speed: number; phase: number };
type Crossing = { intoPipe?: boolean; lift?: Lift; hurdle?: number; landingRise?: number };
const DEPTH = 6;
const VIEW = 80;
const ART = 90;
const r = (n: number): number => Math.round(n * 1000) / 1000;

/**
 * Build the two runs the way they're ridden, from left to right. x,y is the
 * next joint at wheel height. A zero-deck east lip and the following west lip
 * consequently meet at exactly the same point, even on a lift.
 */
export class GateRun {
  x = -15;
  y = 0;
  readonly parts: CustomComponent[] = [];
  readonly sections: Section[] = [];
  readonly checkpoints: Point[] = [];
  readonly decks: { a: number; b: number; y: number; name: string }[] = [];
  readonly groups: CustomGroup[] = [];
  readonly rings: { x: number; reach: number }[] = [];
  private court: Court = 'sun';

  constructor(private readonly bonus = false) {}

  add(c: CustomComponent): void {
    c.p = c.p.map(r) as Point;
    this.parts.push({ grp: this.sections.length, ...c });
  }

  // There is always a piece of real floor between two rides. Even if the
  // player coasts in from a long air, the checkpoint comes after touchdown.
  section(name: string, court: Court, runway = 10, runout = 12): void {
    const start = this.sections.length ? this.x + runout : 0;
    if (this.sections.length) this.sections[this.sections.length - 1].b = start;
    this.court = court;
    this.sections.push({ name, court, a: start, b: start, y: this.y });
    this.groups.push({ id: this.sections.length, nm: `${this.sections.length}. ${name}`, editorOnly: true });
    this.flat(name + ' · arrival', start + runway - this.x);
    if (!this.bonus && this.sections.length > 1) {
      const p: Point = [start, this.y, 0];
      this.checkpoints.push(p);
      this.add({ t: 'checkpoint', p, nm: name, boards: true });
    }
  }

  platform(name: string, a: number, b: number, y: number, thick = 1.2): void {
    this.decks.push({ a, b, y, name });
    this.add({ t: 'platform', p: [(a + b) / 2, y - thick / 2, 0], s: [r(b - a), thick, DEPTH],
      tex: 'pavement', color: '#f2cf87', paint: stone[this.court].deck, nm: name });
  }

  flat(name: string, length: number): number {
    const a = this.x;
    this.x = r(a + length);
    this.platform(name, a, this.x, this.y);
    return a;
  }

  pit(a: number, b: number, low: number, nm: string): void {
    this.add({ t: 'pit', p: [(a + b) / 2, low - 6.5, 0], s: [r(b - a), 1, DEPTH + 1], invisible: true, nm });
  }

  fruit(x: number, y: number): void {
    this.add({ t: 'wumpa', p: [x, y, 0] });
  }

  // A stack of fruit means "stay in the hang". A bent line marks a pop.
  plume(x: number, lip: number, height: number, side = 0): void {
    const count = Math.max(2, Math.round(height / 1.55));
    for (let i = 1; i <= count; ++i) {
      const u = i / count;
      this.fruit(x + side * u * u * 2.7, lip + height * Math.sin(u * 1.28));
    }
  }

  cache(x: number, y: number, name: string, pattern: Parameters<typeof offering>[3] = 'triangle', life = false): void {
    for (const c of offering(x, y, name, pattern, life ? 'life' : 'wood')) this.add(c);
  }

  /** A reward for staying in the pipe through its first east air. */
  backswing(pipe: Bowl, height: number, name: string, life = false): void {
    this.plume(pipe.west, pipe.westY, height - 1.25);
    this.cache(pipe.west + .12, pipe.westY + height, name, 'pair', life);
  }

  pipe(name: string, left: number, right: number, flat: number, decks: [number, number], lift?: Lift): Bowl {
    const start = this.x, west = r(start + decks[0]), westY = this.y, floor = r(westY - left);
    const cross = r(west + left + flat / 2), east = r(cross + flat / 2 + right), eastY = r(floor + right);
    this.x = r(east + decks[1]);
    this.y = eastY;
    const size: Point = [r(this.x - start), 1.1 + 2 * (lift?.amp ?? 0), DEPTH];
    const motion = lift ? { axis: 'y' as const, ...lift } : {};
    // The plinth is buried under the entire section. Its edges are inside the
    // pipe and must never be offered as a rail instead of the over-lip catch.
    this.add({ t: lift ? 'mover' : 'platform', p: [(start + this.x) / 2, floor - (lift ? .06 : .61), 0],
      s: size, ...motion, edgeGrinding: false, tex: 'pavement', color: this.court === 'crown' ? '#503568' : '#22746c',
      ...(!lift ? { paint: stone[this.court].base } : {}), nm: name + ' · plinth' });
    this.add({ t: 'vertramp', vkind: 'half', sideOn: true, yaw: 0, len: DEPTH, w: flat / 2,
      rise: Math.max(left, right), p: [cross, floor, 0], wallRise: [left, right], wallDeck: decks,
      ...motion, tex: 'pavement', color: '#ebae58', paint: decks[1] ? stone[this.court].bowl : stone[this.court].ridge, nm: name });

    if (!lift) {
      for (const side of [-1, 1]) {
        const radius = side < 0 ? left : right;
        if (radius < 2 || (side < 0 && !decks[0])) continue;
        const n = Math.max(2, Math.floor(radius * .72));
        for (let i = 1; i <= n; ++i) {
          const angle = i / (n + .7) * Math.PI / 2;
          this.fruit(cross + side * (flat / 2 + (radius - .85) * Math.sin(angle)),
            floor + radius - (radius - .85) * Math.cos(angle) + .15);
        }
      }
      if (right && decks[1]) this.plume(east, eastY, 3.2, 1);
      // A bare shared coping has one high bead for the airborne transfer.
      if (!decks[0] && left >= 2) this.fruit(west, westY + 2.1);
    }
    return { name, west, east, floor, westY, eastY, cross, left, right };
  }

  /** The key hangs over the entry. Skip the forward exit, come back up the
   * near wall, and head the key. It builds a permanent floor for this life. */
  lock(bowl: Bowl, name: string, id: number, height: number, span: number): void {
    this.groups.push({ id, nm: name });
    this.add({ t: 'crate', kind: 'bang', p: [bowl.west + .08, bowl.westY + height, 0], grp: id, nm: name + ' · key' });
    this.plume(bowl.west, bowl.westY, height - 1.1);
    this.add({ t: 'mesh', p: [this.x + span / 2, this.y - .5, 0], s: [span, 1, DEPTH],
      vertices: cubeVertices, indices: cubeIndices, tex: 'pavement', color: '#f3b638', outline: true, grp: id, nm: name + ' · drawbridge' });
    this.pit(this.x + .8, this.x + span, this.y, name + ' · moat');
    this.x += span;
  }

  /** Bars catch the rider above the coping. The steep tip quickly turns
   * the last of the upward hang into speed along the rail. */
  private bar(bowl: Bowl, name: string, span: number, fall: number, midFall: number, { lift, hurdle }: Crossing) {
    const top = r(bowl.eastY + 3.1), start = r(bowl.east - .25);
    const path: [number, number][] = [[0, 0], [3, -2.6], [r(span * .6), -midFall], [span, -fall]];
    this.add({ t: 'rail', p: [start, top, 0], color: '#ffb42e', nm: name,
      ...(lift ? { axis: 'y', ...lift } : {}), pts: path.map(([x, y]) => [x, 0, 0, y]) });
    // Crate soles, trolley wheels and fruit all use the same segments as
    // the collision line. x is horizontal distance from the near tip.
    const onBar = (x: number, height = 0): Point => {
      const i = path.findIndex(([dx], k) => k > 0 && x <= dx);
      const [a, from] = path[i - 1], [b, to] = path[i];
      return [start + x, top + from + (to - from) * (x - a) / (b - a) + height, 0];
    };
    if (lift) return onBar;
    this.fruit(bowl.east, bowl.eastY + 1.1);
    for (let i = 1; i < path.length; ++i) {
      const [a] = path[i - 1], [b] = path[i], n = Math.ceil((b - a) / 4);
      for (let k = 1; k <= n; ++k) {
        const x = a + (b - a) * k / n;
        if (hurdle && x > hurdle - 8 && x < hurdle + 11) continue;
        this.fruit(start + x, onBar(x, .85)[1]);
      }
    }
    if (hurdle) {
      // Release six metres short of the obstacle. The board rises a
      // metre, crests over it and re-catches on the shallower grade.
      const pop = hurdle - 6;
      const y = onBar(pop)[1];
      for (const [dx, dy] of [[0, .85], [3, 1.65], [6, 1.9], [9, 1.6], [12, .45], [15, -2.2]])
        this.fruit(start + pop + dx, y + dy);
    }
    return onBar;
  }

  // Stay above the middle spine and let go three metres before the last
  // lip. Riders taking the lower line need a clear air over that lip.
  shortcut(bowl: Bowl, name: string, span: number, lift?: Lift): void {
    this.bar(bowl, name, span, 8, 3.2, { lift });
  }

  // Measure the landing from the last tip at rest. Fixed rails can
  // overlap the deck, but the lift needs room to pass below its lip.
  crossing(bowl: Bowl, name: string, span: number, fall: number, options: Crossing = {}) {
    const { intoPipe, lift, landingRise = intoPipe ? -.3 : -1.3 } = options;
    const onBar = this.bar(bowl, name, span, fall, r(fall * .8), options);
    const [tip, endY] = onBar(span);
    this.x = r(tip + (intoPipe ? -1.5 : lift ? 1.8 : -4));
    this.y = r(endY + landingRise);
    // A low exit at 20 m/s can still carry the rider under the deck.
    // Catch that fall here, before the next checkpoint or pipe.
    const low = Math.min(this.y - 1, endY - (lift?.amp ?? 0));
    this.pit(bowl.east + .8, this.x + (lift && !intoPipe ? 15 : 0), low, name + ' · abyss');
    return onBar;
  }

  /** The only depth changes are the automatic two lanes of the upright
   * ring. Input stays left/right. Give its feet room to split and rejoin. */
  ring(name: string, radius: number): void {
    const x = this.flat(name + ' · causeway', 54) + 23;
    // Leave a metre beyond the automatic lane's 1 m margin and 8 m ease.
    this.rings.push({ x, reach: radius + 10 });
    this.add({ t: 'speedpad', p: [x - radius - 4, this.y + .06, 0], s: [5, .12, 4], yaw: -90, speed: 24 + radius * 3, cycle: .6,
      boards: true, nm: name + ' · accelerator' });
    // A second pad beyond the merge lets a rider who has braked or hit
    // cargo still clear the tall wall. An open pipe has no return swing.
    this.add({ t: 'speedpad', p: [this.x - 3, this.y + .06, 0], s: [5, .12, 4], yaw: -90, speed: 36, cycle: .6,
      boards: true, nm: name + ' · catapult' });
    this.add({ t: 'mesh', p: [x, this.y + .02, -1.6], yaw: -90, ...createLoopMeshData(radius, 2, 3.2, 128),
      loopRadius: radius, loopOffset: 3.2, loopSide: true, w: 2, tex: 'pavement', color: '#efc951',
      paint: 'check-gold', doubleSided: true, edgeGrinding: false, nm: name });
    for (let i = 1; i < 10; ++i) {
      const a = i * Math.PI / 5;
      this.add({ t: 'wumpa', p: [x + (radius - .9) * Math.sin(a), this.y + radius - (radius - .9) * Math.cos(a), -1.6 + i * .32] });
    }
  }

  finish(name: string): CustomLevelData {
    const gate = this.flat('Sanctuary', 39) + 27, end = this.x;
    this.sections[this.sections.length - 1].b = end;
    this.add({ t: 'gate', p: [gate, this.y, 0], yaw: 90, nm: name });
    this.groups.push({ id: VIEW, nm: 'Side view and containment', editorOnly: true },
      { id: ART, nm: 'Carved gates and jungle', editorOnly: true });
    const mid = (end - 15) / 2, span = end + 80;
    this.add({ t: 'zone', p: [mid, 0, 0], s: [span, 1, 18], dir: 'E', sideOn: true, grp: VIEW, nm: 'One line to the sanctuary' });
    let start = -24;
    for (const { x, reach } of [...this.rings, { x: end + 6, reach: 0 }]) {
      const right = x - reach;
      for (const z of [-.83, .83]) this.add({ t: 'wall', p: [(start + right) / 2, -150, z], s: [r(right - start), 350, .6],
        invisible: true, containment: true, grp: VIEW, nm: 'Play plane' });
      start = x + reach;
    }
    for (const x of [-15.3, end + .3]) this.add({ t: 'wall', p: [x, -150, 0], s: [.6, 350, DEPTH], invisible: true,
      containment: true, grp: VIEW, nm: 'End stop' });
    // The bonus camera has its own shared, south-facing composition.
    if (!this.bonus) this.add({ t: 'camnode', p: [mid, 0, 0], s: [span, 350, 24], grp: VIEW, nm: 'Temple panorama',
      cameraView: true, cameraPresentationOnly: true, cameraKeepDistance: true, cameraTelephoto: true,
      cameraPosition: [mid, 8.4, 47.65], cameraTarget: [mid, 2.65, 0], cameraFollowDistance: 48,
      cameraFollowTargetHeight: 2.65, cameraFollowLead: .23, cameraFov: 26, cameraAspect: 16 / 9, radius: 2 });
    const art = dressAncientGates(this.parts, this.sections, this.bonus);
    return {
      v: 1, name: this.bonus ? 'Bonus: The Gatekeeper’s Hoard' : 'The Ancient Gates',
      spawn: [0, .12, 0], alwaysSkate: true, killY: art.killY, components: this.parts, groups: this.groups,
      crateLayoutRevision: 1, ledgeAssist: 1, cameraAirLift: 1, ...art.look,
      ...(this.bonus ? { hudMode: 'bonus' } : { medalTimes: { gold: 200, silver: 250, bronze: 325 } }),
    };
  }
}

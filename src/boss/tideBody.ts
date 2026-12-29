import * as THREE from 'three';
import type { Stool } from './tideStools';
import type { KingAct, KingState } from './tideTypes';

// THE KING AS THE FIGHT KNOWS HIM: what he is doing and since when, where he stands, which way he is turning, and what of him
// the rider meets. No bone of him is known here: his body is drawn from this, never the other way about.
//
// Nothing of him hurts. He is as solid as a post to walk into, and whoever comes down on him is bounced off: off his
// shoulders, or off the crown of his head, which is a hit when it is open.

/** How far over his soles (over his seat, when he sits) the top of his head is held. */
const TALL = 5.9;
const HEAD: Partial<Record<KingAct, number>> = {
  heap: 1.7, wake: 3.1, slam: 4.9, wedged: 5.2, spun: 5.3, giveUp: 5.5, pat: 5.7, crouch: 4.4, land: 4.4, winded: 4.5, crowned: 4.2, flounder: 3.4,
  sit: 3.9, sitUp: 3.9, sitBoom: 3.8, throne: 3.9, lobUp: 3.9, lob: 3.8, peek: 3.5, dropped: 3.9, thud: 3.9, marooned: 3.9,
};
/** He is off the ground, or under water, or not all there: nobody comes down on him now. */
const LOOSE: ReadonlySet<KingAct> = new Set<KingAct>(['leap', 'topple', 'swept', 'marooned', 'flounder']);
const LIES: ReadonlySet<KingAct> = new Set<KingAct>(['afloat', 'floatUp', 'floatBoom', 'bounced']);
/** Half of him, for whoever walks into him, and how much of him there is to walk into (m); and where that is while there is nothing to. */
const STOUT = 1.12, CHEST = 3.8, SUNK = -200;
/** How fast he turns on his feet (rad/s). */
const TURNS = 3.4;

const turnTo = (from: number, to: number, most: number): number => from + THREE.MathUtils.clamp(Math.atan2(Math.sin(to - from), Math.cos(to - from)), -most, most);

export interface ActWith { target?: THREE.Vector3; side?: 1 | -1; count?: number; }

export class KingBody implements KingState {
  readonly at = new THREE.Vector3(); yaw = 0; act: KingAct = 'idle'; t = 0; span = 1; serial = 0;
  readonly from = new THREE.Vector3(); readonly target = new THREE.Vector3(); side: 1 | -1 = 1; count = 0; swing = 0;
  readonly look = new THREE.Vector3(); open: KingState['open'] = 'no'; readonly openAt = new THREE.Vector3(); openFor = 0; crown = 9;
  staff: KingState['staff'] = 'hand'; readonly staffHead = new THREE.Vector3(); wade = 0; shown = true;
  /** The stool he is on: he goes up and down with it. */
  seat: Stool | null = null;
  /** What he turns to; null, and he stays as he is. */
  readonly facing = new THREE.Vector3(); turns = true;
  /** What the rider walks into. */
  readonly wall = new THREE.Box3();

  /** He begins something, from where he is. */
  play(act: KingAct, span: number, o: ActWith = {}): void {
    this.act = act; this.t = 0; this.span = span; this.serial++; this.from.copy(this.at);
    if (o.target) this.target.copy(o.target); if (o.side) this.side = o.side; if (o.count !== undefined) this.count = o.count;
  }
  /** On his feet at a place, with nothing behind him. */
  stand(at: THREE.Vector3, yaw: number, seat: Stool | null): void {
    this.at.copy(at); this.from.copy(at); this.target.copy(at); this.yaw = yaw; this.seat = seat; this.swing = 0; this.open = 'no'; this.openFor = 0; this.turns = true; this.shown = true; this.wade = 0; this.count = 0; this.side = 1; this.openAt.copy(at);
  }

  /** The act goes on. */
  tick(dt: number): void { this.t += dt; }
  /** Once the stools are where they are: he is on his, and has turned a little further. */
  follow(dt: number, sea: number, rider: THREE.Vector3): void {
    if (this.seat) this.at.copy(this.seat.at);
    this.look.copy(rider).y += 1.3;
    if (this.turns) { const x = this.facing.x - this.at.x, z = this.facing.z - this.at.z; if (x * x + z * z > .3) this.yaw = turnTo(this.yaw, Math.atan2(x, z), TURNS * dt); }
    this.wade = Math.max(0, sea - this.at.y);
    // (out of the way it is far under him, and never to one side: a wall that comes from there takes along whatever it passes)
    const { x, z } = this.at, y = this.stands && this.open !== 'crown' ? this.at.y : SUNK;
    this.wall.min.set(x - STOUT, y - .2, z - STOUT * .9); this.wall.max.set(x + STOUT, y + CHEST, z + STOUT * .9);
  }
  /** He is somewhere to be walked into. */
  get stands(): boolean { return this.shown && !LOOSE.has(this.act) && !LIES.has(this.act) && this.act !== 'heap'; }

  /** What of him is under a rider who has just come down through it: what he is there to hit; some other part of him, which gives and no more; or nothing. */
  under(before: THREE.Vector3, p: THREE.Vector3, falling: boolean): 'open' | 'back' | null {
    if (!falling || !this.shown || LOOSE.has(this.act)) return null;
    const d = Math.hypot(p.x - this.at.x, p.z - this.at.z), through = (y: number): boolean => before.y > y - .5 && p.y <= y + .05;
    if (LIES.has(this.act)) {
      const { x, y, z } = this.openAt; if (this.open === 'navel' && through(y) && Math.hypot(p.x - x, p.z - z) < 1.7) return 'open';
      // (he lies along the lane)
      return through(y - .5) && Math.hypot((p.x - x) / 1.9, p.z - z) < 1.75 ? 'back' : null;
    }
    if (this.open === 'crown') { const { y } = this.openAt; if (through(y) && d < 1.5) return 'open'; return through(y - .9) && d < 2.1 ? 'back' : null; }
    const top = this.at.y + (HEAD[this.act] ?? TALL);
    return through(top + .3) && d < 1.2 || through(top - 1) && d < 1.8 ? 'back' : null;
  }
}

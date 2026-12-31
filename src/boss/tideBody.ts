import * as THREE from 'three';
import type { Stool } from './tideStools';
import { ACT, FLOATS } from './tideTimes';
import type { KingAct, KingState } from './tideTypes';

// THE KING AS THE FIGHT KNOWS HIM: what he is doing and since when, where he stands, which way he is turning, and what of him
// the rider meets. No bone of him is known here: his body is drawn from this, never the other way about.
//
// Nothing of him hurts. He is as solid as a post to walk into, and whoever comes down on him is bounced off: off his
// shoulders, or off the crown of his head, which is a hit when it is open.

/** How far over his soles (over his seat, when he sits) the top of his head is held, where his act says nothing of it (m). */
const TALL = 5.9;
export const STOMP_RADIUS = { crown: 1.5, navel: 1.7 };
/** Half of him, for whoever walks into him, and how much of him there is to walk into (m); and where that is while there is nothing to. (No wider: whoever hangs from
 * the rim of the stool he stands on climbs up at its corners, too.) */
const STOUT = 1, CHEST = 3.8, SUNK = -200;
/** How fast he turns on his feet (rad/s). */
const TURNS = 3.4;

const turnTo = (from: number, to: number, most: number): number => from + THREE.MathUtils.clamp(Math.atan2(Math.sin(to - from), Math.cos(to - from)), -most, most);

export interface ActWith { target?: THREE.Vector3; side?: 1 | -1; count?: number; }

export class KingBody implements KingState {
  readonly at = new THREE.Vector3(); yaw = 0; act: KingAct = 'idle'; t = 0; span = 1; serial = 0;
  readonly from = new THREE.Vector3(); readonly target = new THREE.Vector3(); side: 1 | -1 = 1; count = 0; swing = 0;
  readonly look = new THREE.Vector3(); open: KingState['open'] = 'no'; readonly openAt = new THREE.Vector3(); openFor = 0; crown = 9;
  staff: KingState['staff'] = 'hand'; readonly staffHead = new THREE.Vector3(); shown = true;
  /** The stool he is on: he goes up and down with it. */
  seat: Stool | null = null;
  /** What he turns to; null, and he stays as he is. */
  readonly facing = new THREE.Vector3(); turns = true;
  /** What the rider walks into. */
  readonly wall = new THREE.Box3();

  /** He begins something, from where he is. It takes as long as it always does, if nothing else is said. */
  play(act: KingAct, span: number = ACT[act].span, o: ActWith = {}): void {
    this.act = act; this.t = 0; this.span = span; this.serial++; this.from.copy(this.at);
    if (o.target) this.target.copy(o.target); if (o.side) this.side = o.side; if (o.count !== undefined) this.count = o.count;
  }
  /** On his feet at a place, with nothing behind him. */
  stand(at: THREE.Vector3, yaw: number, seat: Stool | null): void {
    this.at.copy(at); this.from.copy(at); this.target.copy(at); this.yaw = yaw; this.seat = seat; this.swing = 0; this.open = 'no'; this.openFor = 0; this.turns = true; this.shown = true; this.count = 0; this.side = 1; this.openAt.copy(at);
  }

  /** The act goes on. */
  tick(dt: number): void { this.t += dt; }
  /** How far he has yet to turn to face a place (rad). */
  off(at: THREE.Vector3): number { const d = Math.atan2(at.x - this.at.x, at.z - this.at.z) - this.yaw; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); }
  /** Once the stools are where they are: he is on his, and has turned a little further. `alive`: there is somebody to walk into him. (What is left of a man he came down on flies out from under him, and
   * would be shut in there.) */
  follow(dt: number, rider: THREE.Vector3, alive = true): void {
    if (this.seat) this.at.copy(this.seat.at);
    this.look.copy(rider).y += 1.3;
    if (this.turns) { const x = this.facing.x - this.at.x, z = this.facing.z - this.at.z; if (x * x + z * z > .3) this.yaw = turnTo(this.yaw, Math.atan2(x, z), TURNS * dt); }
    // (out of the way it is far under him, and never to one side: a wall that comes from there takes along whatever it passes)
    const { x, z } = this.at, y = alive && this.stands && this.open !== 'crown' ? this.at.y : SUNK;
    this.wall.min.set(x - STOUT, y - .2, z - STOUT * .9); this.wall.max.set(x + STOUT, y + CHEST, z + STOUT * .9);
  }
  /** He is somewhere to be walked into. */
  get stands(): boolean { return this.shown && !ACT[this.act].loose && !FLOATS.has(this.act) && this.act !== 'heap'; }

  /** The yellow X uses the same live target and footprint as a hit. */
  landingAt(x: number, z: number): number | null {
    const { open, openAt } = this;
    if (!this.shown || (open !== 'crown' && open !== 'navel')) return null;
    return Math.hypot(x - openAt.x, z - openAt.z) < STOMP_RADIUS[open] ? openAt.y : null;
  }

  /** What of him is under a rider who has just come down through it: what he is there to hit; some other part of him, which gives and no more; or nothing. */
  under(before: THREE.Vector3, p: THREE.Vector3, falling: boolean): 'open' | 'back' | null {
    const { loose, head = TALL } = ACT[this.act]; if (!falling || !this.shown || loose) return null;
    const d = Math.hypot(p.x - this.at.x, p.z - this.at.z), through = (y: number): boolean => before.y > y - .5 && p.y <= y + .05;
    const target = this.landingAt(p.x, p.z);
    if (target !== null && through(target)) return 'open';
    if (FLOATS.has(this.act)) {
      const { x, y, z } = this.openAt;
      // (he lies along the lane)
      return through(y - .5) && Math.hypot((p.x - x) / 1.9, p.z - z) < 1.75 ? 'back' : null;
    }
    if (this.open === 'crown') return through(this.openAt.y - .9) && d < 2.1 ? 'back' : null;
    const top = this.at.y + head;
    return through(top + .3) && d < 1.2 || through(top - 1) && d < 1.8 ? 'back' : null;
  }
}

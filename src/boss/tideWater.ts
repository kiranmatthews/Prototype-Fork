import * as THREE from 'three';
import type { Level } from '../level';
import { KING } from '../levels/king-tide';
import type { WaterState, WaveState } from './tideTypes';

// THE SEA: how high it stands, how fast it runs, and what runs over it or over the sand.
//
// It goes where his belly tells it to, a step at each boom, and is as level as a table: one height for the whole of it,
// but for the moment in which it comes in over the sand, when there is water only behind its front. Whoever is a hand
// under it drowns (the game sees to that, by `at`). Once the sand lies deep it is taken away from under it: a landing mark, a
// ledge and a fall all look for ground, and there is to be none.

const { sea: SEA, bar: BAR } = KING;
/** The ring that his belly sends out, over dry land and over the sea, and over the stools' tops both times: it is the same thing, and jumped the same way. (Any slower, and whoever runs from it
 * could not jump it.) And the hump that runs out from a stool he has come down on. */
const WAVES = {
  sand: { speed: 12, deep: .4, tall: .5, reach: 14, hurts: true },
  swell: { speed: 12, deep: .4, tall: .5, reach: 21, hurts: true },
  splash: { speed: 34, deep: 1.4, tall: .7, reach: 9.5, hurts: false },
} as const satisfies Record<WaveState['kind'], unknown>;
/** Under this much water nobody stands on the sand any more (m). */
const DROWNED = .3;

const { clamp, lerp } = THREE.MathUtils;
const ease = (t: number): number => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };

export class TideWater {
  readonly state: WaterState = { level: SEA.low, before: SEA.low, race: 0, deep: 0, fins: 0, front: null };
  /** Those running now. */
  readonly waves: WaveState[] = [];
  /** The ones he has been met by. */
  private readonly met = new Set<number>();
  private ids = 0;
  /** From one height to another, and how far on its way. */
  private from: number = SEA.low; private to: number = SEA.low; private t = 1; private span = 1;
  /** How fast it is to run, how plainly its fins are to show, and how fast its front comes in. */
  flow = 0; fins = 0; private comes = 0;
  /** Drawn back for a moment: his belly has gone off without him. */
  private pull = 0; private pulled = 0;
  private readonly bar: Level['movers'][number] | null;
  private dry = true;
  /** On its way out for good. */
  private leaves = false;

  constructor(level: Level) {
    // (a plain box of a mover has no name of its own: it is the widest of them, whatever else is put on the beach in the editor)
    const wide = ({ mesh: { geometry: g } }: Level['movers'][number]): number => { if (!g.boundingBox) g.computeBoundingBox(); return g.boundingBox!.max.x - g.boundingBox!.min.x; };
    this.bar = level.movers.filter(m => m.mesh.name === 'moving platform').sort((a, b) => wide(b) - wide(a))[0] ?? null;
  }

  get sand(): THREE.Object3D | null { return this.bar?.mesh ?? null; }
  /** Top of the sand while it can be stood on. */
  get top(): number | null { return this.dry ? 0 : null; }

  /** As a round has it, at once. */
  cut(level: number, flow: number): void {
    this.from = this.to = this.state.level = this.state.before = level; this.t = this.span = 1; this.pull = this.pulled = 0;
    this.flow = this.state.race = flow; this.state.front = null; this.waves.length = 0; this.met.clear(); this.leaves = false;
    this.fins = this.state.fins = this.state.deep = level > 1 ? 1 : 0; this.ground(level < DROWNED);
  }

  /** On its way to another height, for so long. */
  rise(to: number, seconds: number): void { this.from = this.to = this.now(); this.to = to; this.t = 0; this.span = seconds; }
  /** Out, and the sand is there from this moment on, whatever stands over it yet: whoever comes down now comes down on that, and nobody drowns any more. */
  leave(seconds: number): void { this.rise(SEA.low, seconds); this.flow = 0; this.leaves = true; this.ground(true); }
  /** As it is, and no further. */
  halt(): void { this.from = this.to = this.now(); this.t = this.span; this.flow = 0; }
  /** The height it is on its way to. */
  get goal(): number { return this.to; }
  private now(): number { return lerp(this.from, this.to, ease(this.t / this.span)); }
  /** In over the sand, from the far side to the near, in so many seconds. */
  come(seconds: number): void { this.state.front = -BAR.z - 2; this.comes = (BAR.z + 2) * 2 / seconds; }
  /** Drawn back, and in again. */
  draw(): void { this.pulled = -3.4; }

  /** A ring from here, its front already `r` out, and no further than `reach`. */
  ring(kind: WaveState['kind'], x: number, z: number, r = 1, reach: number = WAVES[kind].reach): void { this.waves.push({ id: ++this.ids, kind, x, z, r, ...WAVES[kind], reach }); }
  /** Has this one's front reached a body so wide, this far from where it began, and has not been spent on him yet. (Whoever is met by it, or has let it by, spends it: `spend`.) */
  meets(w: WaveState, d: number, half: number): boolean {
    if (!w.hurts || this.met.has(w.id) || w.r < d - half || w.r - w.deep > d + half) return false;
    return true;
  }
  spend(w: WaveState): void { this.met.add(w.id); }

  update(dt: number): void {
    const s = this.state; s.before = s.level; this.t = Math.min(this.span, this.t + dt);
    this.pulled += (-34 * this.pull - 7 * this.pulled) * dt; this.pull += this.pulled * dt;
    s.level = this.now() + (this.to < 0 ? this.pull : 0);
    s.race += clamp(this.flow - s.race, -2.2 * dt, 1.4 * dt); s.fins += clamp(this.fins - s.fins, -dt, dt * .7);
    if (s.front !== null && (s.front += this.comes * dt) > BAR.z + 2) s.front = null;
    s.deep = clamp(s.deep + clamp((s.level > DROWNED ? 1 : 0) - s.deep, -dt * .8, dt * .6), 0, 1);
    for (let i = this.waves.length - 1; i >= 0; i--) { const w = this.waves[i]; w.r += w.speed * dt; if (w.r > w.reach) { this.waves.splice(i, 1); this.met.delete(w.id); } }
    if (this.leaves) return; if (s.level > DROWNED && s.front === null) this.ground(false); else if (s.level < 0) this.ground(true);
  }

  /** The surface at a place, or null where it has not come to yet, or is as good as gone. */
  at(_x: number, z: number): number | null { const { level, front } = this.state; return this.leaves || front !== null && z > front ? null : level; }

  private ground(dry: boolean): void {
    const m = this.bar; this.dry = dry; if (!m) return;
    const y = dry ? -1 : -90; if (m.base.y === y && m.mesh.position.y === y) return;
    // (put there, not moved there: it takes nobody with it)
    m.base.setY(y); m.mesh.position.copy(m.base); m.lastDelta.set(0, 0, 0); m.mesh.updateWorldMatrix(true, false);
  }
}

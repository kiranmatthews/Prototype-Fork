import { sfx } from './audio';
import {contactMaterial, type ContactMaterial} from './playerSound';
import { MATERIALS } from './soundRoutes';
import type { SurfaceKind } from './puffs';

export type FootSide = 'left' | 'right';
export type FootstepSurface = ContactMaterial | 'generic';
export type FootstepGait = 'walk' | 'run';

/** Sound IDs registered in audio.ts. Missing surface/gait banks use generic.
 * Boardwalk foley belongs to wood; rock foley belongs to stone. Keep samples
 * trimmed to their attack: cadence belongs to the feet, never playback rate. */
export const FOOTSTEP_BANKS: Partial<Record<FootstepSurface, Partial<Record<FootstepGait, readonly string[]>>>> = {
  generic: { walk: ['concrete.walk0','concrete.walk1','concrete.walk2'], run: ['concrete.run0','concrete.run1','concrete.run2'] },
};
for (const surface of MATERIALS) {
  FOOTSTEP_BANKS[surface] = {
    walk: [0,1,2].map(i=>surface+'.walk'+i),
    run: [0,1,2].map(i=>surface+'.run'+i),
  };
}

export function footstepSound(surface: FootstepSurface, gait: FootstepGait, index: number): string {
  const bank = FOOTSTEP_BANKS[surface]?.[gait];
  const samples = bank?.length ? bank : FOOTSTEP_BANKS.generic![gait]!;
  return samples[index % samples.length];
}

export function footstepSurface(surface: SurfaceKind, materialName: string): FootstepSurface {
  return contactMaterial({surface,name:materialName});
}

interface FootContact {
  previous: number;
  drop: number;
  /** The sole with the body's own bounce taken off. */
  leg: number;
  peak: number;
  trough: number;
  armed: boolean;
  descending: boolean;
}

/** Observes the FINAL rendered soles, including blends, elasticity and seating.
 * A lifted foot fires once as it meets the floor or finishes its downstroke.
 * The latter also covers the authored jog's small clearance above the floor.
 * Relative foot height rearms it; torso bounce cannot repeat a planted step. */
export class FootstepContacts {
  private feet: [FootContact, FootContact] | null = null;
  private scuffing = false;

  reset(): void { this.feet = null; }

  /** `bounce` is how far the whole body has been lifted, the soles with it. */
  sample(heights: readonly [number, number], scuffing = false, running = false, bounce = 0): FootSide[] {
    if (!heights.every(Number.isFinite)) { this.reset(); return []; }
    if (this.scuffing !== scuffing) this.reset();
    this.scuffing = scuffing;
    // Ice has asymmetric gliding legs: its recovering foot can stay above the
    // other even at contact. Relative lift removes the shared torso bounce;
    // a fresh rise and completed fall identify each small corrective scuff.
    const signals = scuffing ? [heights[0] - heights[1], heights[1] - heights[0]] : heights;
    this.feet ??= signals.map(height => ({ previous: height, drop: 0, leg: height - bounce, peak: height, trough: height, armed: false, descending: false })) as [FootContact, FootContact];
    const landed: FootSide[] = [];
    for (const index of [0, 1] as const) {
      const foot = this.feet[index], height = heights[index], other = heights[1 - index];
      const signal = signals[index];
      foot.trough = Math.min(foot.trough, signal);
      const lifted = scuffing ? signal - foot.trough > .025 : height > .03 && height - other > .045;
      if (!foot.armed && lifted) {
        foot.armed = true;
        foot.peak = signal;
        foot.descending = false;
      }
      foot.peak = Math.max(foot.peak, signal);
      if (signal < foot.previous - .0003) foot.descending = true;
      const atFloor = !scuffing && height <= .012 && height <= foot.previous + .0003;
      // The floating jog never crosses the ground plane. Waiting for the
      // first upward sample costs a frame. On a braking downstroke recognise
      // the low point while the sole is still descending. Always require a
      // full relative lift and fall. Glides and hand plants use their own cues.
      // The starter suite's run also bounces the whole body, on a clock of its
      // own. Where that turns upward under a leg still swinging down, the sole
      // brakes just the same, two frames or more before its low. So the leg must
      // have slowed as well. (The game's own scheme has no bounce: there this asks nothing.)
      const drop = foot.previous - signal, leg = signal - bounce;
      const settling = running && !scuffing && signal < .115 && drop >= 0 &&
        foot.drop > .008 && drop <= Math.min(.008, foot.drop * .48) && foot.peak - signal > .14 &&
        foot.leg - leg < .018;
      const bottomOfStride = foot.descending && signal >= foot.previous - .0003;
      if (foot.armed && foot.peak - signal >= .025 && (scuffing || height <= other + .006) && (atFloor || settling || bottomOfStride)) {
        landed.push(index === 0 ? 'left' : 'right');
        foot.armed = false;
        foot.descending = false;
        foot.peak = foot.trough = signal;
      }
      foot.drop = drop;
      foot.leg = leg;
      foot.previous = signal;
    }
    return landed;
  }
}

/** Per-player variation: multiple players never share a cadence or sample cursor. */
let nextFootstepEmitter = 0;
export class FootstepAudio {
  readonly contacts = new FootstepContacts();
  private index = 0;
  private palmIndex = 0;
  readonly hands = new FootstepContacts();

  reset(): void {
    this.contacts.reset();
    this.hands.reset();
  }

  palm(side: FootSide, material: ContactMaterial, swimming: boolean): void {
    const take = this.palmIndex++ % 2;
    const sound = swimming ? 'stroke'+(1+take) : material+'.palm'+take;
    sfx.withGain(1, () => sfx.play(sound, swimming ? .39 : .32, 1, .035), this.emitter+'-hand-'+side);
  }
  private readonly emitter = `footsteps-${nextFootstepEmitter++}`;

  play(side: FootSide, surface: FootstepSurface, normalizedSpeed: number): void {
    const speed = Math.max(0, Math.min(1, normalizedSpeed));
    const gait: FootstepGait = speed > .55 ? 'run' : 'walk';
    // Distinct feet must not steal one another's attack through one-shot debounce.
    sfx.withGain(1, () => sfx.play(footstepSound(surface, gait, this.index++), .24 + .16 * speed, 1, .025), `${this.emitter}-${side}`);
  }
}

import * as THREE from 'three';
import type { EncounterMood } from './encounter';

// THE LIGHT OF EACH ROUND: a pale late afternoon, dusk, the moon, and the first of the morning as the sea runs out. The key
// stands high in all of them, so that a shadow falls under what throws it. None of them has an orange or a cyan in it: those
// are what the fight says "danger" and "now" in, and it says them in every light.

interface Look {
  /** From above and from below. */
  sky: string; ground: string; ambient: number;
  key: string; keyFrom: readonly [number, number, number]; keyed: number;
  /** From behind, off the sky: it finds the edges of whoever stands in the dark. */
  fill: string; fillFrom: readonly [number, number, number]; filled: number;
  /** The haze, which is the sky as well. */
  fog: string; near: number; far: number;
}
const LOOKS: readonly Look[] = [
  { sky: '#dfe9ec', ground: '#93897a', ambient: 1.3, key: '#fff4e0', keyFrom: [-.22, .94, .26], keyed: 2.1, fill: '#a9c4d8', fillFrom: [.5, .4, -.75], filled: .55, fog: '#c6d5d6', near: 90, far: 420 },
  { sky: '#b9aede', ground: '#5d5068', ambient: 1.25, key: '#f0dcee', keyFrom: [-.3, .92, .24], keyed: 1.75, fill: '#a884c8', fillFrom: [.55, .38, -.74], filled: .9, fog: '#8d80ad', near: 74, far: 380 },
  { sky: '#8b9ad6', ground: '#30304c', ambient: 1.34, key: '#dfe7ff', keyFrom: [.2, .94, .26], keyed: 1.95, fill: '#7d8cd8', fillFrom: [-.55, .4, -.73], filled: .95, fog: '#252c4e', near: 62, far: 340 },
  { sky: '#e6e6f4', ground: '#8d8288', ambient: 1.32, key: '#fff3ee', keyFrom: [.3, .9, .32], keyed: 2.05, fill: '#c3b4dc', fillFrom: [-.5, .4, -.76], filled: .8, fog: '#d8d3e2', near: 90, far: 430 },
];
/** The morning: nobody's round, and what the last one ends in. */
const MORNING = 3;
/** How long one light takes to turn into the next (s): about as long as he drums the sea in. */
const SPAN = 4.5;

const COLORS = ['sky', 'ground', 'key', 'fill', 'fog'] as const, NUMBERS = ['ambient', 'keyed', 'filled', 'near', 'far'] as const;
const blank = (): EncounterMood => ({ sky: new THREE.Color(), ground: new THREE.Color(), key: new THREE.Color(), fill: new THREE.Color(), fog: new THREE.Color(), ambient: 1, keyed: 1, filled: 1, near: 90, far: 420, keyFrom: new THREE.Vector3(), fillFrom: new THREE.Vector3() });
const lit = (look: Look): EncounterMood => { const m = blank(); for (const c of COLORS) m[c].set(look[c]); for (const n of NUMBERS) m[n] = look[n]; m.keyFrom.set(...look.keyFrom); m.fillFrom.set(...look.fillFrom); return m; };
/** Between two of them. (`out` may be either.) */
function blend(out: EncounterMood, a: EncounterMood, b: EncounterMood, k: number): void {
  for (const c of COLORS) out[c].lerpColors(a[c], b[c], k);
  for (const n of NUMBERS) out[n] = a[n] + (b[n] - a[n]) * k;
  out.keyFrom.lerpVectors(a.keyFrom, b.keyFrom, k); out.fillFrom.lerpVectors(a.fillFrom, b.fillFrom, k);
}
const smooth = (x: number): number => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

export class TideMood {
  readonly mood: EncounterMood = blank();
  private readonly looks = LOOKS.map(lit);
  /** The round's own light, on its way from what it was, before any of the morning is in it. */
  private readonly from = blank(); private readonly now = blank();
  private look = 0; private t = SPAN;
  /** How much of the sea has run out, and how much of the morning has come of it. */
  private ending = 0; private dawn = 0;

  constructor() { this.cut(1, 0); }

  /** The light to go to: the round's (the finale keeps the third's moon), and `ending` 0..1 of the way to the morning. */
  set(round: number, ending: number): void {
    const look = Math.min(2, Math.max(0, Math.round(round) - 1));
    if (look !== this.look) { blend(this.from, this.now, this.now, 0); this.look = look; this.t = 0; }
    this.ending = Math.min(1, Math.max(0, ending));
  }

  /** The same, at once. */
  cut(round: number, ending = 0): void { this.set(round, ending); this.t = SPAN; this.dawn = this.ending; this.update(0); }

  update(dt: number): void {
    this.t = Math.min(SPAN, this.t + dt);
    blend(this.now, this.t < SPAN ? this.from : this.looks[this.look], this.looks[this.look], smooth(this.t / SPAN));
    // (the sea goes in three big steps; the light goes after it, without any)
    const gap = this.ending - this.dawn; this.dawn += Math.sign(gap) * Math.min(Math.abs(gap), dt * .3);
    blend(this.mood, this.now, this.looks[MORNING], smooth(this.dawn));
  }
}

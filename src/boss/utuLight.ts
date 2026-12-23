import * as THREE from 'three';
import type { EncounterMood } from './encounter';
import { utuRim } from './utuPaint';

// THE LIGHT OF EACH ROUND: dusk on the open road, the canyon after dark, a dry storm over the salt pan, and dawn at the
// end of it. No round's palette uses the two colours the fight speaks in, a hot orange and a cyan.

/** 1 dusk, 2 the canyon, 3 the storm, 4 dawn. */
export type Chapter = 1 | 2 | 3 | 4;

interface Look {
  /** The sky at the top of the frame, half way, and on the horizon. */
  top: string; mid: string; low: string;
  /** The sun's disc: colour, where it stands (level x at the slab's distance, and how much of it has risen: 0 none). */
  disc: string; discX: number; risen: number;
  fog: string; near: number; far: number;
  ambient: string; bounce: string; lift: number;
  key: string; keyFrom: readonly [number, number, number]; keyed: number;
  fill: string; fillFrom: readonly [number, number, number]; filled: number;
  rim: string; rimmed: number;
  sand: string; sand2: string; road: string;
  clouds: number; stars: number; storm: number;
  /** The light kept on the rider: as much of it as it takes to find him. */
  lamp: number;
}
const LOOKS: Record<Chapter, Look> = {
  1: { top: '#3b2f72', mid: '#a9558c', low: '#ffb58f', disc: '#fff2c2', discX: 9.5, risen: .62, fog: '#d79390', near: 78, far: 520,
    ambient: '#d3b1d2', bounce: '#5b3548', lift: 1.2, key: '#ffe2b8', keyFrom: [-.5, .62, .6], keyed: 2.1, fill: '#ff9b78', fillFrom: [.75, .35, -.6], filled: .95, rim: '#ffab86', rimmed: .62,
    sand: '#8d5a5e', sand2: '#5e3b55', road: '#3a3546', clouds: .75, stars: 0, storm: 0, lamp: 6 },
  2: { top: '#120f2b', mid: '#241a44', low: '#46305f', disc: '#ffffff', discX: 0, risen: 0, fog: '#2b1b3c', near: 58, far: 300,
    ambient: '#9b93d6', bounce: '#34203c', lift: 1.12, key: '#dfe0ff', keyFrom: [-.35, .8, .5], keyed: 1.55, fill: '#c56a9a', fillFrom: [.7, .3, -.6], filled: .8, rim: '#9d8cff', rimmed: .5,
    sand: '#4a2a42', sand2: '#331f38', road: '#29243a', clouds: 0, stars: 1, storm: 0, lamp: 24 },
  3: { top: '#161831', mid: '#3a4470', low: '#c9c792', disc: '#ffffff', discX: 0, risen: 0, fog: '#667187', near: 62, far: 560,
    ambient: '#b2bfdc', bounce: '#3a3442', lift: 1.1, key: '#f4f2dc', keyFrom: [-.45, .72, .52], keyed: 1.8, fill: '#8aa6d8', fillFrom: [.7, .35, -.6], filled: .95, rim: '#d2dcf0', rimmed: .62,
    sand: '#6d6659', sand2: '#474455', road: '#262838', clouds: 1, stars: 0, storm: 1, lamp: 22 },
  4: { top: '#3c6cb4', mid: '#8cbcdc', low: '#ffe3ac', disc: '#fffde8', discX: 0, risen: 1, fog: '#edc9a0', near: 74, far: 540,
    ambient: '#dcebfb', bounce: '#8c6c58', lift: 1.22, key: '#fff0d0', keyFrom: [-.45, .62, .62], keyed: 2.05, fill: '#ffd49a', fillFrom: [.5, .4, -.75], filled: 1.15, rim: '#ffe4ac', rimmed: .7,
    sand: '#b48a62', sand2: '#8d6a50', road: '#4c4752', clouds: .55, stars: 0, storm: 0, lamp: 4 },
};
const COLORS = ['top', 'mid', 'low', 'disc', 'fog', 'ambient', 'bounce', 'key', 'fill', 'rim', 'sand', 'sand2', 'road'] as const;
const NUMBERS = ['discX', 'risen', 'near', 'far', 'lift', 'keyed', 'filled', 'rimmed', 'clouds', 'stars', 'storm', 'lamp'] as const;
type Mix = Record<typeof COLORS[number], THREE.Color> & Record<typeof NUMBERS[number], number> & { keyFrom: THREE.Vector3; fillFrom: THREE.Vector3 };
const mix = (l: Look): Mix => { const m = { keyFrom: new THREE.Vector3(...l.keyFrom), fillFrom: new THREE.Vector3(...l.fillFrom) } as Mix; for (const c of COLORS) m[c] = new THREE.Color(l[c]); for (const n of NUMBERS) m[n] = l[n]; return m; };

/** The light now, on its way from one look to the next. */
export class UtuLight {
  readonly now: Mix = mix(LOOKS[1]);
  readonly mood: EncounterMood = { sky: new THREE.Color(), ground: new THREE.Color(), key: new THREE.Color(), fill: new THREE.Color(), fog: new THREE.Color(), ambient: 1, keyed: 1, filled: 1, near: 60, far: 400,
    keyFrom: new THREE.Vector3(), fillFrom: new THREE.Vector3() };
  /** Lightning: how much it lights up (0..1), the stroke itself (gone well before its light is), where on the horizon it
   * comes down, and which way it goes there. */
  flash = 0; stroke = 0; flashX = 0; seed = 0;
  /** How many there have been. */
  strokes = 0;
  private from: Mix = mix(LOOKS[1]); private to: Mix = mix(LOOKS[1]);
  private t = 1; private span = 1; private wait = 4; private struck = 9;

  /** Turn to a chapter's light over `span` seconds (0: at once). */
  turn(chapter: Chapter, span = 0): void { this.from = structuredCloneMix(this.now); this.to = mix(LOOKS[chapter]); this.t = 0; this.span = Math.max(.001, span); if (span === 0) { this.t = this.span; this.update(0, .5); } }

  /** A stroke of lightning, `x` radians along the horizon from the middle of the picture. */
  strike(x: number, seed: number): void { if (this.now.storm < .5) return; this.struck = 0; this.flashX = x; this.seed = seed; this.strokes++; this.wait = Math.max(this.wait, 5); }

  update(dt: number, chance: number): void {
    const n = this.now, m = this.mood;
    if (this.t < this.span || dt === 0) {
      this.t = Math.min(this.span, this.t + dt); const q = this.t / this.span, k = q * q * (3 - 2 * q);
      for (const c of COLORS) n[c].lerpColors(this.from[c], this.to[c], k);
      for (const v of NUMBERS) n[v] = THREE.MathUtils.lerp(this.from[v], this.to[v], k);
      n.keyFrom.lerpVectors(this.from.keyFrom, this.to.keyFrom, k); n.fillFrom.lerpVectors(this.from.fillFrom, this.to.fillFrom, k);
    }
    // Lightning, far off: one soft stroke and its echo, never a strobe.
    this.wait -= dt; this.struck += dt;
    if (this.wait < 0) { this.wait = 6 + chance * 7; if (n.storm > .5) this.strike((chance - .5) * .62, chance * 97.3); }
    this.flash = n.storm * (Math.exp(-this.struck * 5) + .55 * Math.exp(-Math.abs(this.struck - .34) * 9)) * (this.struck < 1.6 ? 1 : 0);
    this.stroke = n.storm * Math.min(1, this.struck < .12 ? 1 : Math.exp(-(this.struck - .12) * 9) + .5 * Math.exp(-Math.abs(this.struck - .34) * 14)) * (this.struck < 1 ? 1 : 0);
    m.sky.copy(n.ambient); m.ground.copy(n.bounce); m.key.copy(n.key); m.fill.copy(n.fill); m.fog.copy(n.fog);
    m.ambient = n.lift * (1 + .18 * this.flash); m.keyed = n.keyed; m.filled = n.filled * (1 + .8 * this.flash); m.near = n.near; m.far = n.far;
    m.keyFrom.copy(n.keyFrom); m.fillFrom.copy(n.fillFrom);
    utuRim.value.copy(n.rim).multiplyScalar(n.rimmed * (1 + .5 * this.flash));
  }
}
function structuredCloneMix(m: Mix): Mix { const o = { keyFrom: m.keyFrom.clone(), fillFrom: m.fillFrom.clone() } as Mix; for (const c of COLORS) o[c] = m[c].clone(); for (const n of NUMBERS) o[n] = m[n]; return o; }

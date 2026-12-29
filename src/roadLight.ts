import * as THREE from 'three';
import { ATMOSPHERE_NUMBERS, atmosphereColor, type AtmosphereColor, type ResolvedAtmosphere } from './levelAtmosphere';

// THE LIGHT OF A LEVEL, WRITTEN ALONG ITS ROAD, and what lightning does to it. A chase course gives keyframes
// (`boulderChase.light`): each scene its own haze, moon and sky, eased from one to the next as the rider goes. A bolt
// (storm.ts) then lights all of it at once for a moment. The scene's own lights are reused: nothing is made in a frame.

/** One keyframe. What it leaves out is the level's own `atmosphere`. */
export interface LightKey {
  at: [number, number, number];
  fogNear?: number; fogFar?: number; fogColor?: AtmosphereColor;
  ambientSky?: AtmosphereColor; ambientGround?: AtmosphereColor; ambientIntensity?: number;
  sunColor?: AtmosphereColor; sunIntensity?: number; fillColor?: AtmosphereColor; fillIntensity?: number;
  /** Brightness of the sky behind everything, 0 to 3 (default 1), and what colour lightning gives it (default a middle
   * lilac: pale bone still stands out before it, and so does a black shape). */
  sky?: number;
  flashColor?: AtmosphereColor;
  /** Share of the level's rain, 0 to 1 (default 1). */
  rain?: number;
  /** How often it lightens by itself, far off and without a stroke: 0 never (default), 1 about every five seconds. */
  distant?: number;
  /** A soft light that goes with the rider, 0 to 1 (default 0): for places that are as dark behind him as he is. */
  rider?: number;
  /** Metres to where nothing is drawn any more (default: the level's `drawDistance`). A course that is closed in for most of its
   * length and opens on a view in one place need not draw all of itself in the others. */
  far?: number;
}
const COLORS = ['fogColor', 'ambientSky', 'ambientGround', 'sunColor', 'fillColor', 'flashColor'] as const;
const NUMBERS = ['fogNear', 'fogFar', 'ambientIntensity', 'sunIntensity', 'fillIntensity', 'sky', 'rain', 'distant', 'rider', 'far'] as const;
const OWN = { sky: { min: 0, max: 3 }, rain: { min: 0, max: 1 }, distant: { min: 0, max: 1 }, rider: { min: 0, max: 1 }, far: { min: 20, max: 12000 } };
const OWN_DEFAULTS = { sky: 1, rain: 1, distant: 0, rider: 0, far: 0 }, FLASH_COLOR = '#6c70c6';

/** Its place on the road is checked by the chase. */
export function validLightKey(value: unknown): value is LightKey {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const key = value as Record<string, unknown>, known = new Set<string>(['at', ...COLORS, ...NUMBERS]);
  if (Object.keys(key).some(name => !known.has(name))) return false;
  for (const name of COLORS) if (key[name] !== undefined && !(typeof key[name] === 'string' && /^#[0-9a-f]{6}$/i.test(key[name] as string) ||
    Array.isArray(key[name]) && (key[name] as unknown[]).length === 3 && (key[name] as unknown[]).every(n => typeof n === 'number' && n >= 0 && n <= 1))) return false;
  for (const name of NUMBERS) {
    const { min, max } = name in OWN ? OWN[name as keyof typeof OWN] : ATMOSPHERE_NUMBERS[name as 'fogNear'];
    if (key[name] !== undefined && !(typeof key[name] === 'number' && Number.isFinite(key[name]) && (key[name] as number) >= min && (key[name] as number) <= max)) return false;
  }
  return key.fogNear === undefined || key.fogFar === undefined || (key.fogNear as number) < (key.fogFar as number);
}

type Look = Record<typeof COLORS[number], THREE.Color> & Record<typeof NUMBERS[number], number>;
export interface RoadLightRig {
  hemi: THREE.HemisphereLight; sun: THREE.DirectionalLight; fill: THREE.DirectionalLight; fog: THREE.Fog | null;
  background?: THREE.Color; haze?: THREE.Color;
  /** The light that goes with the rider. It is in the scene only where a key asks for it (`lightsRider`). */
  rider?: THREE.PointLight;
  /** Brightness of the sky, the colour lightning adds to it, and a glow in its clouds towards an azimuth. */
  sky(brightness: number, flash: THREE.Color, amount: number, glow: number, azimuth: number): void;
  /** A far roll of thunder. */
  thunder(gain: number, rate: number): void;
}
const STROKE = new THREE.Color('#dfe9ff'), ABOVE = new THREE.Color('#c9d8ff'), BELOW = new THREE.Color('#6f7fa6');
const chance = (n: number): number => { const v = Math.sin(n * 91.73 + 28.61) * 14375.42; return v - Math.floor(v); };

export class RoadLight {
  private readonly keys: { at: number; look: Look }[];
  private readonly now: Look;
  /** Some key says how far is drawn: only then is the lens touched. */
  private readonly reaches: boolean;
  private clock = 0; private next = 3; private glowAge = 9; private azimuth = 0; private count = 0; private roll = Infinity;
  constructor(private readonly rig: RoadLightRig, private readonly base: ResolvedAtmosphere, keys: readonly { at: number; key: LightKey }[]) {
    this.keys = keys.map(({ at, key }) => ({ at, look: this.look(key) }));
    this.now = this.look({}); this.reaches = keys.some(({ key }) => key.far !== undefined);
  }
  private look(key: Partial<LightKey>): Look {
    const look = {} as Look;
    for (const name of COLORS) look[name] = atmosphereColor(key[name] ?? (name === 'flashColor' ? FLASH_COLOR : this.base[name]));
    for (const name of NUMBERS) look[name] = key[name] ?? (name in OWN_DEFAULTS ? OWN_DEFAULTS[name as keyof typeof OWN_DEFAULTS] : this.base[name as 'fogNear']);
    if (key.far === undefined) look.far = this.base.drawDistance;
    look.fogNear = Math.min(look.fogNear, look.fogFar - 1); // (a key may give one of the two, and the level's own atmosphere the other)
    return look;
  }
  get lightsRider(): boolean { return this.keys.some(key => key.look.rider > 0); }
  /** The look at a station of the road, before any lightning. */
  at(station: number): Look {
    const { keys, now } = this; if (!keys.length) return now;
    let i = 0; while (i < keys.length - 1 && keys[i + 1].at <= station) i++;
    const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)], span = b.at - a.at, t = span > 0 ? THREE.MathUtils.smoothstep(station, a.at, b.at) : 0;
    for (const name of COLORS) now[name].lerpColors(a.look[name], b.look[name], t);
    for (const name of NUMBERS) now[name] = THREE.MathUtils.lerp(a.look[name], b.look[name], t);
    return now;
  }
  /** Share of the level's rain here. */
  get rain(): number { return this.now.rain; }

  update(station: number, flash: number, lens: THREE.Camera, dt: number, at?: THREE.Vector3): void {
    const look = this.at(station), { hemi, sun, fill, fog, background, haze } = this.rig, f = THREE.MathUtils.clamp(flash, 0, 1);
    hemi.color.copy(look.ambientSky).lerp(ABOVE, f * .7); hemi.groundColor.copy(look.ambientGround).lerp(BELOW, f * .5); hemi.intensity = look.ambientIntensity + f * .55;
    sun.color.copy(look.sunColor).lerp(STROKE, f * .85); sun.intensity = look.sunIntensity + f * .95;
    fill.color.copy(look.fillColor); fill.intensity = look.fillIntensity * (1 + f);
    for (const colour of [fog?.color, background, haze]) colour?.copy(look.fogColor).lerp(look.flashColor, f * .85);
    if (fog) { fog.near = look.fogNear; fog.far = look.fogFar; }
    if (this.reaches && lens instanceof THREE.PerspectiveCamera && Math.abs(lens.far - look.far) > .5) { lens.far = look.far; lens.updateProjectionMatrix(); }
    // (between him and the lens, and over his head: it falls on the side of him that is seen)
    if (this.rig.rider && at) { this.rig.rider.intensity = 34 * look.rider; this.rig.rider.position.copy(lens.position).sub(at).setY(0).setLength(2.8).add(at).y += 3; }
    if (f > 0) { this.glowAge = 9; this.next = Math.max(this.next, this.clock + 1.2); } // one light at a time
    const glow = this.distance(look.distant, lens, dt);
    // The air and the clouds take most of it, and never turn white: that is kept for the stroke itself.
    this.rig.sky(look.sky, look.flashColor, f * .92, glow, this.azimuth);
  }

  /** Lightning beyond the horizon: a slow glow in the clouds behind the picture, and its thunder some seconds later. */
  private distance(often: number, lens: THREE.Camera, dt: number): number {
    this.clock += dt; this.glowAge += dt;
    if (often > 0 && this.clock >= this.next) {
      const n = ++this.count, way = lens.getWorldDirection(new THREE.Vector3());
      this.next = this.clock + (3.2 + 4.4 * chance(n)) / Math.max(.15, often);
      this.glowAge = 0; this.azimuth = Math.atan2(way.x, way.z) + (chance(n + 40) - .5) * 1.3; this.roll = this.clock + 1.6 + 2.2 * chance(n + 80);
    }
    if (this.clock >= this.roll) { this.roll = Infinity; if (often > 0) this.rig.thunder(.16 + .16 * chance(this.count + 7), .8 + .25 * chance(this.count + 17)); }
    return this.glowAge < 1.1 ? Math.sin(Math.PI * this.glowAge / 1.1) ** 2 * Math.min(1, often * 1.6) : 0;
  }
}

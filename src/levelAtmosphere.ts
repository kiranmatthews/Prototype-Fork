import * as THREE from "three";
import { isNightworksSurface } from "./nightworksRocks";
import type { CustomLevelData, SkyPreset, Theme } from "./level";
import type {RainProfile} from './rainWeather';

/** Hex colors are convenient to author; linear RGB tuples retain the exact
 * preset-blended native light values across JSON capture. */
export type AtmosphereColor = string | [number, number, number];
export interface CustomAtmosphereData {
  /** Optional authored section lighting; static atmosphere remains the default. */
  profile?: 'drowned-crown';
  fogEnabled?: boolean;
  fogNear?: number;
  fogFar?: number;
  fogColor?: AtmosphereColor;
  heightFog?: {height:number;density:number;falloff:number;slope?:[number,number];
    /** Optional [world Z, fog datum Y] contour, sorted by Z. The end slopes
     * extend beyond the knots; density remains a continuous volume. */
    contour?:[number,number][]};
  rain?: RainProfile;
  ambientSky?: AtmosphereColor;
  ambientGround?: AtmosphereColor;
  ambientIntensity?: number;
  sunColor?: AtmosphereColor;
  sunIntensity?: number;
  /** World direction toward the sun; normalized by the renderer. */
  sunDirection?: [number,number,number];
  fillColor?: AtmosphereColor;
  fillIntensity?: number;
  shadowStrength?: number;
  drawDistance?: number;
  /** How high the haze over the horizon of a painted sky reaches: the sine of the angle where the painting is clear.
   * Left out it is the sky's own, and stays out of the resolved values: it goes with the sky when that is changed. */
  hazeElevation?: number;
  backdrop?: "sky" | "painted sky" | "fog";
  fallbackTop?: AtmosphereColor;
  fallbackBottom?: AtmosphereColor;
  fallbackFog?: AtmosphereColor;
  fallbackStars?: boolean;
  /** Distant land silhouettes in the generated sky; an ocean horizon can omit them. */
  fallbackRidges?: boolean;
  fallbackSunColor?: AtmosphereColor | null;
  fallbackSunU?: number;
  fallbackSunV?: number;
}
export type ResolvedAtmosphere = Required<Omit<CustomAtmosphereData,'sunDirection'|'profile'|'heightFog'|'rain'|'hazeElevation'>> & Pick<CustomAtmosphereData,'sunDirection'|'profile'|'heightFog'|'rain'|'hazeElevation'>;

export const ATMOSPHERE_NUMBERS = {
  fogNear: { label: "fog start", min: 0, max: 4999.99, step: 1 },
  fogFar: { label: "fog end", min: 0.01, max: 5000, step: 1 },
  ambientIntensity: { label: "ambient intensity", min: 0, max: 8, step: 0.05 },
  sunIntensity: { label: "sun intensity", min: 0, max: 8, step: 0.05 },
  fillIntensity: { label: "fill intensity", min: 0, max: 8, step: 0.05 },
  shadowStrength: { label: "shadow strength", min: 0, max: 1, step: 0.05 },
  drawDistance: { label: "draw distance", min: 25, max: 2000, step: 10 },
  hazeElevation: { label: "sky haze height", min: 0.02, max: 1, step: 0.01 },
  fallbackSunU: { label: "fallback sun horizontal", min: 0, max: 1, step: 0.01 },
  fallbackSunV: { label: "fallback sun vertical", min: 0, max: 1, step: 0.01 },
} as const;
export const ATMOSPHERE_COLORS = {
  fogColor: "fog color", ambientSky: "ambient sky", ambientGround: "ambient ground",
  sunColor: "sun color", fillColor: "fill color", fallbackTop: "fallback sky top",
  fallbackBottom: "fallback sky bottom", fallbackFog: "fallback horizon color", fallbackSunColor: "fallback sun color",
} as const;
const ATMOSPHERE_KEYS = new Set([...Object.keys(ATMOSPHERE_NUMBERS), ...Object.keys(ATMOSPHERE_COLORS),
  "fogEnabled", "fallbackStars", "fallbackRidges", "backdrop", "sunDirection", "profile", "heightFog", "rain"]);
const validColor = (value: unknown): boolean =>
  typeof value === "string" ? /^#[0-9a-fA-F]{6}$/.test(value) : Array.isArray(value) && value.length === 3 &&
    value.every(component => typeof component === "number" && Number.isFinite(component) && component >= 0 && component <= 1);
export function validAtmosphere(value: unknown): value is CustomAtmosphereData {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const data = value as Record<string, unknown>;
  if(data.profile!==undefined&&data.profile!=='drowned-crown')return false;
  if (Object.keys(data).some(key => !ATMOSPHERE_KEYS.has(key))) return false;
  if(data.rain!==undefined){
    const rain=data.rain as Record<string,unknown>;
    if(!rain||typeof rain!=='object'||Array.isArray(rain)||Object.keys(rain).some(k=>!['intensity','wind','lens','shelter'].includes(k))||
      typeof rain.intensity!=='number'||!Number.isFinite(rain.intensity)||rain.intensity<0||rain.intensity>1||
      !Array.isArray(rain.wind)||rain.wind.length!==2||rain.wind.some(v=>typeof v!=='number'||!Number.isFinite(v)||Math.abs(v)>15)||
      rain.lens!==undefined&&(typeof rain.lens!=='number'||!Number.isFinite(rain.lens)||rain.lens<0||rain.lens>1))return false;
    if(rain.shelter!==undefined){
      const shelter=rain.shelter as Record<string,unknown>;
      if(!shelter||typeof shelter!=='object'||Array.isArray(shelter)||Object.keys(shelter).some(k=>!['min','max'].includes(k)))return false;
      for(const key of ['min','max'])if(!Array.isArray(shelter[key])||shelter[key].length!==3||
        shelter[key].some(v=>typeof v!=='number'||!Number.isFinite(v)||Math.abs(v)>10000))return false;
      if((shelter.min as number[]).some((v,i)=>v>=(shelter.max as number[])[i]))return false;
    }
  }
  if(data.heightFog!==undefined){
    const fog=data.heightFog as Record<string,unknown>;
    if(!fog||typeof fog!=='object'||Array.isArray(fog)||Object.keys(fog).some(k=>!['height','density','falloff','slope','contour'].includes(k))||
      typeof fog.height!=='number'||!Number.isFinite(fog.height)||Math.abs(fog.height)>10000||
      typeof fog.density!=='number'||!Number.isFinite(fog.density)||fog.density<0||fog.density>1||
      typeof fog.falloff!=='number'||!Number.isFinite(fog.falloff)||fog.falloff<.001||fog.falloff>2)return false;
    if(fog.slope!==undefined&&(!Array.isArray(fog.slope)||fog.slope.length!==2||fog.slope.some(v=>typeof v!=='number'||!Number.isFinite(v)||Math.abs(v)>.5)))return false;
    if(fog.contour!==undefined){
      if(!Array.isArray(fog.contour)||fog.contour.length<2||fog.contour.length>16)return false;
      const knots=fog.contour;
      if(knots.some((p,i)=>!Array.isArray(p)||p.length!==2||p.some(v=>typeof v!=='number'||!Number.isFinite(v)||Math.abs(v)>10000)||
        i>0&&(p[0]-knots[i-1][0]<.01||Math.abs((p[1]-knots[i-1][1])/(p[0]-knots[i-1][0]))>.5)))return false;
    }
  }
  if(data.sunDirection!==undefined&&(!Array.isArray(data.sunDirection)||data.sunDirection.length!==3||
    !data.sunDirection.every(v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1)||
    Math.hypot(...data.sunDirection as [number,number,number])<.01))return false;
  for (const [key, limits] of Object.entries(ATMOSPHERE_NUMBERS)) {
    const field = data[key];
    if (field !== undefined && (typeof field !== "number" || !Number.isFinite(field) || field < limits.min || field > limits.max)) return false;
  }
  for (const key of Object.keys(ATMOSPHERE_COLORS))
    if (data[key] !== undefined && !(key === "fallbackSunColor" && data[key] === null) && !validColor(data[key])) return false;
  for (const key of ["fogEnabled", "fallbackStars", "fallbackRidges"])
    if (data[key] !== undefined && typeof data[key] !== "boolean") return false;
  if (data.backdrop !== undefined && data.backdrop !== "sky" && data.backdrop !== "painted sky" && data.backdrop !== "fog") return false;
  return data.fogNear === undefined || data.fogFar === undefined || (data.fogNear as number) < (data.fogFar as number);
}
export function atmosphereColor(value: AtmosphereColor): THREE.Color {
  return Array.isArray(value) ? new THREE.Color().setRGB(...value) : new THREE.Color(value);
}
export function atmosphereColorHex(value: AtmosphereColor): string { return `#${atmosphereColor(value).getHexString()}`; }

export const SKY_BRIDGE_FOG_NEAR = 5;
export const SKY_BRIDGE_FOG_FAR = 24;

export const CUSTOM_LEVEL_THEME: Theme = {
  skyTop: "#159ecd", skyBottom: "#c9f0e4", sunColorHex: "#fff8dc", sunU: 0.68, sunV: 0.14,
  stars: false, fog: 0xbee8dd, fogNear: 90, fogFar: 380,
  hemiSky: 0xeafcff, hemiGround: 0x94a294, hemiI: 1.2, sunColor: 0xfff6dc, sunI: 1.55,
};
export const JUNGLE_THEME_OVERRIDES = { fog: 0x537d70, fogNear: 38, fogFar: 150,
  hemiSky: 0xaed8c2, hemiGround: 0x634a2e, hemiI: 1.04, sunColor: 0xffdea0, sunI: 1.65 };
/** Nightworks rock owners opt into the upstream floating-island atmosphere.
 * Keep these defaults shared with the editor's inherited-value display. */
export const NIGHTWORKS_THEME_OVERRIDES = {
  skyTop: "#03060f", skyBottom: "#0b1226", stars: true,
  fog: 0x081123, fogNear: 18, fogFar: 88, hemiSky: 0x526b9c, hemiGround: 0x221723,
  hemiI: 0.92, sunColor: 0xa0b6e7, sunI: 0.82,
};
export function usesNightworksAtmosphere(data: CustomLevelData): boolean {
  return data.components.some(component =>
    (["platform", "mover", "phasepad"].includes(component.t) && isNightworksSurface(component.dkind)) ||
    (component.t === "rail" && component.dkind === "nightrockridge") ||
    (component.t === "ropeswing" && component.dkind === "nightanchorrock"));
}


export interface SkyPresetDef {
  file: string; // painted backdrop in public/
  /** HDR sun disk and occluded flare, independent of the painted panorama. */
  bloomSun?: [number, number, number];
  label: string; // what the editor dropdown shows
  fog: number; // the colour the world fades into
  fogFarCap: number; // clamp on the level's own fogFar — how far you can see
  sunTint: number;
  sunK: number; // key light pulled this far toward sunTint
  sunMul: number; // ...then scaled
  groundTint: number;
  groundK: number; // hemisphere bounce off the ground
  hemiTint: number;
  hemiK: number; // hemisphere sky colour
  hemiMul: number;
  fillTint: number;
  fillK: number; // the cool counter-light opposite the key
  fillMul: number; // as a fraction of the hemisphere intensity
  top: string;
  bottom: string; // procedural fallback gradient
  stars: boolean; // fallback only: scatter a starfield
  // fallback only: the disc in the sky. A hex overrides the level's own sun,
  // undefined keeps it, null paints NONE — the disc drags a 185px halo behind
  // it, which is exactly what a night sky must not have.
  sunHex: string | null | undefined;
  // Paintings that DON'T share the classic 887px/600px geometry declare their
  // own; absent = the shared constants.
  imgH?: number;
  horizonPx?: number;
  // A painted sea panorama: omit the foreground cloud-mist overlay.
  // The renderer aligns its shoreline at infinity and layers real sea below.
  seaHorizon?: boolean;
  // Play-mode draw distance override (default 400). The coast pushes it way
  // out so the bay's water is actually DRAWN when you look down from the
  // road 430m up — with fog stripped off the level itself (level.ts), only
  // the sea fades, so the long view stays crisp.
  farPlane?: number;
  /** Fraction of an ocean painting above its actual waterline. */
  oceanContentFraction?: number;
  /** Full 360-degree panorama with a single horizontal wrap. */
  equirectangular?: boolean;
  /** Sine of the elevation where painted cloud detail clears horizon haze. */
  hazeElevation?: number;
  /** Horizontal turn of an authored panorama, in texture turns. */
  longitudeOffset?: number;
  tint?: string;
}
export const SKY_PRESETS: Record<SkyPreset, SkyPresetDef> = {
  'coastal-storm': {
    file:'rooftop-kook/storm-sky-v1.webp',label:'Coastal cyclone brewing',fog:0xaebdca,fogFarCap:380,
    sunTint:0xe3edf2,sunK:1,groundTint:0x87939b,groundK:1,
    hemiTint:0xc7d8e8,hemiK:1,hemiMul:1,sunMul:1,fillTint:0x9fbdd5,fillK:1,fillMul:.4,
    top:'#677d94',bottom:'#bdc9d1',stars:false,sunHex:null,imgH:887,horizonPx:400,
    farPlane:680,equirectangular:true,hazeElevation:.065,oceanContentFraction:.5,
  },
  'waterslide-island': {
    file:'waterslide/island-sky.webp',label:'Waterpark tropical daylight',fog:0x9bc9cc,fogFarCap:620,
    sunTint:0xffe3ac,sunK:1,sunMul:1,groundTint:0x69704d,groundK:1,
    hemiTint:0xc0e5e7,hemiK:1,hemiMul:1,fillTint:0x8fcbd4,fillK:1,fillMul:.3,
    top:'#278cce',bottom:'#c8e8dd',stars:false,sunHex:null,imgH:724,horizonPx:706,
    seaHorizon:true,farPlane:2000,equirectangular:true,oceanContentFraction:706/724,
  },
  'country-club': {
    file:'country-club-art/sky.webp',label:'Country Club sunshine',fog:0xa8cee4,fogFarCap:1100,
    sunTint:0xffefcf,sunK:1,sunMul:1,groundTint:0x8eac64,groundK:1,
    hemiTint:0xc9e5ff,hemiK:1,hemiMul:1,fillTint:0xb8dce9,fillK:1,fillMul:.35,
    top:'#248be2',bottom:'#c4eaf2',stars:false,sunHex:null,imgH:887,horizonPx:444,farPlane:1400,equirectangular:true,
  },
  'bryce-golden-hour': {
    file:'desert-canyon/golden-hour-sky.png',label:'Bryce late afternoon',fog:0xd7b4a7,fogFarCap:2800,
    sunTint:0xffdab0,sunK:1,sunMul:1,groundTint:0x9d6137,groundK:1,
    hemiTint:0x9aaece,hemiK:1,hemiMul:1,fillTint:0x98aad0,fillK:1,fillMul:.26,
    top:'#7aa7d5',bottom:'#f4d4bd',stars:false,sunHex:null,imgH:887,horizonPx:444,
    farPlane:3000,equirectangular:true,hazeElevation:.065,
  },
  pirate: {
    file:'drowned-crown/sky.webp',label:'Caribbean lantern dusk',fog:0x526d76,fogFarCap:520,
    sunTint:0xffd2a0,sunK:1,sunMul:1,groundTint:0x485967,groundK:1,
    hemiTint:0xbbd5d7,hemiK:1,hemiMul:1,fillTint:0xa9d7e3,fillK:1,fillMul:.45,
    top:'#36546d',bottom:'#d5ac88',stars:false,sunHex:null,imgH:887,horizonPx:592,farPlane:650,equirectangular:true,longitudeOffset:.17,oceanContentFraction:592/887,
  },
  carlisle: {
    file:'carlisle-bonus/sky.webp',label:'Carlisle canyon',fog:0xc3bdac,fogFarCap:240,
    sunTint:0xffe1ae,sunK:1,sunMul:1,groundTint:0x796a48,groundK:1,
    hemiTint:0xd5dcc5,hemiK:1,hemiMul:1,fillTint:0xc1cbbb,fillK:1,fillMul:.3,
    top:'#91aaa9',bottom:'#e5dbc6',stars:false,sunHex:null,imgH:887,horizonPx:444,farPlane:300,
  },
  'tropical-clouds': {
    file:'banana-bay/cloud-sky-v1.png',label:'Tropical clouds',fog:0xb8e7ed,fogFarCap:620,
    sunTint:0xfff9ec,sunK:1,sunMul:1,groundTint:0xead2a0,groundK:1,
    hemiTint:0xd5efff,hemiK:1,hemiMul:1,fillTint:0xc7edff,fillK:1,fillMul:.3,
    top:'#1489ec',bottom:'#83dcea',stars:false,sunHex:null,
    // This painting contains sky only, right down to its clear horizon row.
    imgH:724,horizonPx:724,oceanContentFraction:1,seaHorizon:true,farPlane:720,
    bloomSun:[.42,.52,-.74],
  },
  clouds: {
    file: 'sky-bridge/cloud-sea.webp', label: 'cloud sea', fog: 0xeef4f6, fogFarCap: 160,
    sunTint: 0xfff3dc, sunK: .5, sunMul: 1, groundTint: 0x99a7b2, groundK: .5,
    hemiTint: 0xe3f4ff, hemiK: .5, hemiMul: 1, fillTint: 0xc5e5f4, fillK: .5, fillMul: .3,
    top: '#d4e7f1', bottom: '#f4f6f5', stars: false, sunHex: null,
    imgH: 887, horizonPx: 455,
  },
  haunted: {
    file:'blockworks-art/sky-v2.png',label:'haunted island dusk',fog:0x547687,fogFarCap:430,
    sunTint:0xffd3a1,sunK:.4,sunMul:1,groundTint:0x37314b,groundK:.8,
    hemiTint:0xb1c6ed,hemiK:.6,hemiMul:1,fillTint:0x9cd7de,fillK:.7,fillMul:.3,
    top:'#302854',bottom:'#568899',stars:false,sunHex:null,
    imgH:887,horizonPx:465,farPlane:700,equirectangular:true,tint:'#e1d1f4',
  },
  'coastal-town': {
    file: 'coastal-town/sky.webp', label: 'Coastal town', fog: 0xb9dfe8, fogFarCap: 600,
    sunTint: 0xffefd4, sunK: 1, sunMul: 1, groundTint: 0xc6ad85, groundK: 1,
    hemiTint: 0xd8eeff, hemiK: 1, hemiMul: 1, fillTint: 0xb8dfe8, fillK: 1, fillMul: .32,
    top: '#399beb', bottom: '#d1f3f0', stars: false, sunHex: null,
    imgH: 887, horizonPx: 519, seaHorizon: true, farPlane: 650, oceanContentFraction: 519/887,
  },
  // Bright and open: neutral key, cool skylight, air you can see a long way
  // through. The haze is the pale blue-white of the cloud sea at noon.
  day: {
    file: "sky-day.png",
    label: "day",
    fog: 0xdfe9f2,
    fogFarCap: 340,
    sunTint: 0xfff4e0,
    sunK: 0.25,
    sunMul: 1.15,
    groundTint: 0xb9c2c8,
    groundK: 0.25,
    hemiTint: 0xdcebff,
    hemiK: 0.45,
    hemiMul: 1.15,
    fillTint: 0xcfe2ff,
    fillK: 0.5,
    fillMul: 0.26,
    top: "#3f8fd8",
    bottom: "#e9f0f4",
    stars: false,
    sunHex: "#fffdf2", // high white noon sun
  },
  // EXACTLY the look the game shipped with — these numbers are the constants
  // that used to sit inline in applyTheme, moved not changed. Switching to
  // sunset must be pixel-identical to the old build.
  sunset: {
    file: "skybox.png",
    label: "sunset",
    fog: 0xd08a7e,
    fogFarCap: 260,
    sunTint: 0xffc46a,
    sunK: 0.15,
    sunMul: 1.1,
    groundTint: 0xc79a62,
    groundK: 0.3,
    hemiTint: 0xffffff,
    hemiK: 0, // sunset left the sky colour to the level's own theme
    hemiMul: 1,
    fillTint: 0xffffff,
    fillK: 0,
    fillMul: 0.22,
    top: "#0fa3c2",
    bottom: "#ffe6ae",
    stars: false,
    sunHex: undefined, // sunset keeps the level theme's own sun, as it always did
  },
  // Moonlight. The trap here is making it pretty and unplayable: this is a
  // platformer, so a deck edge and a crate face still have to read. Measured
  // against the sunset build, a lit deck lands near half its brightness — dark
  // enough to be unmistakably night, bright enough to platform on. Most of the
  // work is done by COLOUR (deep navy haze, hard blue tints on every light)
  // rather than by darkness, which is what keeps it readable. The key stays
  // brighter than a pure-ambient scene would allow so cast shadows survive:
  // without them the world goes flat and edges stop reading at all.
  night: {
    file: "sky-night.png",
    label: "night",
    fog: 0x1b2540,
    fogFarCap: 200,
    sunTint: 0x9dbcff,
    sunK: 0.85,
    sunMul: 0.26,
    groundTint: 0x1b2540,
    groundK: 0.8,
    hemiTint: 0x40598c,
    hemiK: 0.85,
    hemiMul: 0.5,
    fillTint: 0x5f7fc4,
    fillK: 0.8,
    fillMul: 0.34,
    top: "#080f28",
    bottom: "#22345c",
    stars: true,
    sunHex: null, // no disc: its halo washes the whole sky out, and the
    // painted night reference has no moon in it either
  },
  // The Descent's own painting: a daytime tropical bay (islands, cumulus,
  // turquoise sea) with its shoreline on row 630. Only the sky/islands
  // above that row are used when a real ocean is present.
  coast: {
    file: "sky-coast.png",
    label: "coast",
    fog: 0x94c9e0,
    fogFarCap: 780,
    sunTint: 0xffe8bd,
    sunK: 1,
    sunMul: 1,
    groundTint: 0x3d4d57,
    groundK: 1,
    hemiTint: 0x7ab0d1,
    hemiK: 1,
    hemiMul: 1,
    fillTint: 0x7a9694, // Unity's equator ambient term
    fillK: 1,
    fillMul: 0.32,
    top: "#3f8fd8",
    bottom: "#e9f0f4",
    stars: false,
    sunHex: "#fffdf2",
    imgH: 941,
    horizonPx: 630,
    seaHorizon: true,
    farPlane: 900,
  },
};

interface AtmosphereSource {
  theme: Theme;
  skyPreset: SkyPreset;
  jungleAtmosphere: boolean;
  isCampaignMap: boolean;
  skyBackdrop?: "sky" | "fog";
  atmosphere?: CustomAtmosphereData;
}
/** Resolve defaults first, then final authored overrides. The result is shared
 * by rendering, native capture and editor controls, including fallback skies. */
export function resolveLevelAtmosphere(source: AtmosphereSource): ResolvedAtmosphere {
  const t = source.theme, preset = SKY_PRESETS[source.skyPreset] ?? SKY_PRESETS.sunset;
  const blend = (base: number, tint: number, amount: number): [number, number, number] =>
    new THREE.Color(base).lerp(new THREE.Color(tint), amount).toArray() as [number, number, number];
  const linear = (hex: number): [number, number, number] => new THREE.Color(hex).toArray() as [number, number, number];
  const ambientIntensity = t.hemiI * preset.hemiMul;
  const defaults: ResolvedAtmosphere = {
    fogEnabled: true, fogNear: t.fogNear, fogFar: Math.min(t.fogFar, preset.fogFarCap),
    fogColor: linear(source.jungleAtmosphere ? t.fog : preset.fog),
    ambientSky: blend(t.hemiSky, preset.hemiTint, preset.hemiK),
    ambientGround: blend(t.hemiGround, preset.groundTint, preset.groundK), ambientIntensity,
    sunColor: blend(t.sunColor, preset.sunTint, preset.sunK), sunIntensity: t.sunI * preset.sunMul,
    fillColor: blend(t.hemiSky, preset.fillTint, preset.fillK), fillIntensity: ambientIntensity * preset.fillMul,
    shadowStrength: source.skyPreset === "coast" ? 0.62 : 1,
    drawDistance: source.jungleAtmosphere ? 175 : preset.farPlane ?? 400,
    backdrop: source.skyBackdrop ?? "sky", fallbackTop: preset.top, fallbackBottom: preset.bottom, fallbackFog: linear(preset.fog),
    fallbackRidges: true, fallbackStars: preset.stars, fallbackSunColor: preset.sunHex === null ? null : (preset.sunHex ?? t.sunColorHex) || null,
    fallbackSunU: t.sunU, fallbackSunV: t.sunV,
  };
  if (source.isCampaignMap) Object.assign(defaults, {
    fogEnabled: true, fogNear: 185, fogFar: 380, fogColor: linear(0xb1cbd7), drawDistance: 900,
    ambientSky: linear(0xc7dcf1), ambientGround: linear(0x7d8964), ambientIntensity: 1.05,
    sunColor: linear(0xffe6bf), sunIntensity: 2.55, shadowStrength: 0.82,
    fillColor: linear(0xb4d2ef), fillIntensity: 0.3,
  });
  const result = { ...defaults };
  for (const [key, value] of Object.entries(source.atmosphere ?? {}))
    if (value !== undefined) (result as unknown as Record<string, unknown>)[key] = value;
  // Sparse range overrides still describe a valid fog interval. Only the
  // inherited counterpart may move; two authored endpoints validate strictly.
  if (result.fogNear >= result.fogFar) {
    if (source.atmosphere?.fogFar === undefined) result.fogFar = result.fogNear + 0.01;
    else result.fogNear = Math.max(0, result.fogFar - 0.01);
  }
  return result;
}
export function resolveDataAtmosphere(data: CustomLevelData, levelId?: string): ResolvedAtmosphere {
  return resolveLevelAtmosphere({ theme: { ...CUSTOM_LEVEL_THEME,
      ...(levelId === "sky" ? { fogNear: SKY_BRIDGE_FOG_NEAR, fogFar: SKY_BRIDGE_FOG_FAR } : {}),
      ...(data.jungleAtmosphere ? JUNGLE_THEME_OVERRIDES : {}),
      ...(usesNightworksAtmosphere(data) ? NIGHTWORKS_THEME_OVERRIDES : {}) },
    skyBackdrop: levelId === "sky" ? "fog" : "sky",
    skyPreset: data.sky ?? "sunset", jungleAtmosphere: !!data.jungleAtmosphere,
    isCampaignMap: data.components.some(component => component.t === "worldmap"), atmosphere: data.atmosphere });
}


/** Explicit cross-ID copies/exports retain the authored behavior of old
 * data-backed Sky Bridge overrides without rewriting a read-only open. */
export function withPortableAtmosphere(data: CustomLevelData, sourceId?: string): CustomLevelData {
  if (sourceId !== "sky") return data;
  return { ...data, keepPlayFog: data.keepPlayFog ?? true, atmosphere: resolveDataAtmosphere(data, sourceId) };
}

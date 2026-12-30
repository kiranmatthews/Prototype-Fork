import { PARK_FRAGMENT, PARK_VERTEX } from './shopifyParkShaders';

// WHAT OUR OWN PARKS ADD TO THE TOON PARKS' SURFACE SHADER (shopifyParkShaders.ts): weather, what a fire left, the colour of the
// evening, and surfaces that move. Each is behind a switch of its own: a look that asks for none of them is drawn by the very same shader.
//
//   TOON_WORN   paint that has flaked off what is under it, grime, and rust that has run down
//   TOON_BURN   a map of where it once burnt: whatever stands there, in whatever paint, is singed, then charred, then coal, with a ragged
//               edge. It has been cold for years: rain and salt have washed the char off again in places, and the wood there has gone silver
//   TOON_LIT    the light of the look's own sun
//   TOON_REST   a surface that moves carries where it lay at rest: its boards, its flakes and its soot stay on it. And it can be a ghost
//
// All of it is flat colour with hard edges: a flake is a shape with a rim, soot is a shape with tongues.

const put = (source: string, what: string, at: string, to: string): string => {
  const parts = source.split(at); if (parts.length !== 2) throw new Error(`toon surface: the park's shader has ${parts.length - 1} places for ${what}`);
  return parts.join(to);
};

const DECLARED = /* glsl */`
vec3 pkGlow;
#ifdef TOON_REST
varying vec3 vRestN;
uniform vec3 uGhostColour;
uniform float uGhost;
#endif
#ifdef TOON_LIT
uniform vec3 uSunlight;
#endif
#ifdef TOON_BURN
uniform sampler2D uBurn;
uniform vec4 uBurnBox;        // its box on the map: x, z, 1 / width, 1 / depth (level metres)
uniform float uBurnScale;     // level metres in one of the look's
#endif
`;
const FUNCTIONS = /* glsl */`
#if defined(TOON_WORN) || defined(TOON_BURN)
float tkEdge(float at, float v) { float w = max(fwidth(v) * .8, 1e-4); return smoothstep(at - w, at + w, v); }
#endif
#ifdef TOON_WORN
// (no patch comes again where one could see both: three scales that share no measure, each turned against the last)
float tkFlake(vec2 q) { return texture2D(uNoise, q).r * .60 + texture2D(uNoise, pkRot(q, .7) * 2.63 + .37).b * .27 + texture2D(uNoise, pkRot(q, 1.9) * 7.1 + .11).r * .13; }
// a: what is under the paint, and how much of it shows (0 to 1); b: grime (0 to 1), rust (0 to 1), how large a patch is (the look's metres)
vec3 tkWorn(vec3 v, vec3 paint, vec2 d, vec3 N, vec4 a, vec4 b) {
  float detail = clamp(pkLuma(v) / max(pkLuma(paint), 1e-3), .3, 1.7);
  bool wall = abs(N.y) < .7;
  vec2 q = d / (b.z * 4.3);
  float broad = texture2D(uNoise, pkRot(d, 2.3) / (b.z * 15.) + .61).b - .5;       // (some stretches are far gone, others hardly)
  if (b.x > .001) {
    // grime: broad and dark; on a wall it hangs down in tongues
    float g = texture2D(uNoise, (wall ? q * vec2(2.3, .5) : pkRot(q, .4) * 1.3) + .53).r * .66 + texture2D(uNoise, pkRot(q, 1.1) * 4.7 + .19).b * .34;
    v *= mix(vec3(1.), vec3(.78, .765, .75), tkEdge(mix(.80, .42, b.x) - broad * .3, g));
  }
  if (b.y > .001 && wall) {
    // rust: it starts at a seam and runs straight down
    float r = texture2D(uNoise, vec2(q.x * 9.7, q.y * .5) + .71).b * .72 + texture2D(uNoise, q * vec2(31., 2.7) + .23).r * .28;
    v = mix(v, vec3(.30, .095, .04) * mix(1., detail, .5), tkEdge(mix(.84, .56, b.y) - broad * .25, r) * .78);
  }
  if (a.w > .001) {
    // flakes: a hard edge, the paint's own thickness pale along its lower side, a thin shadow under its upper one
    float at = mix(.72, .40, a.w) - broad * .34, n = tkFlake(q), lift = .016 / (b.z * 4.3);
    float off = tkEdge(at, n), low = tkEdge(at, tkFlake(q + vec2(lift * .6, lift))), high = tkEdge(at, tkFlake(q - vec2(lift * .6, lift)));
    float near = 1. - smoothstep(.0016, .007, length(fwidth(q)));
    vec3 bare = a.rgb * detail * mix(1., .72, clamp(off - high, 0., 1.) * near);
    v = mix(v * mix(vec3(1.), vec3(1.16, 1.15, 1.12), clamp(low - off, 0., 1.) * near), bare, off);
  }
  return v;
}
#endif
#ifdef TOON_BURN
// (boards: whether this is a deck of planks, which burnt and weathered one by one; e: where on it this is)
vec3 tkBurnt(vec3 v, vec3 P, vec3 N, bool boards, vec2 e) {
  vec2 at = (P.xz * uBurnScale - uBurnBox.xy) * uBurnBox.zw;
  float burn = texture2D(uBurn, clamp(at, 0., 1.)).r;
  if (burn < .015) return v;
  vec3 an = abs(N);
  bool wall = an.y < .7;
  vec2 d = wall ? (an.x > an.z ? P.zy : P.xy) : P.xz;
  float lum = pkLuma(v), one = .5, two = .5, crack, scale;
  // (fire goes up: on a wall its edge is drawn out into tongues, and what stands high burnt more than what lies under it)
  vec2 q = wall ? d * vec2(1., .36) : d;
  float n = texture2D(uNoise, q / 17.).r * .56 + texture2D(uNoise, pkRot(q, .8) / 6.3 + .31).b * .30 + texture2D(uNoise, pkRot(q, 2.) / 2.3 + .73).r * .14;
  float k = burn + (n - .5) * .78 + clamp(P.y * .02, -.05, .14);
  // Char keeps the joints and the grain of what it was, and splits into scales, as a log does: a board across its grain, anything else into pieces no two of
  // which are alike.
  if (boards) {
    float a = floor(e.x / .28), along = e.y + PK_PLANKS[int(a - floor(a / 18.) * 18.)].x;
    vec2 piece = vec2(a, floor(along / 4.6)); one = pkHash(piece, 3.); two = pkHash(piece, 7.);
    k += (one - .5) * .20;
    float y = along / mix(.42, .95, two) + texture2D(uNoise, vec2(e.x / 1.9, piece.y * .37 + one)).r * .8, w = max(fwidth(y), 1e-4);
    crack = (1. - smoothstep(.030, .030 + w * 1.4, abs(fract(y) - .5))) * (1. - smoothstep(.10, .34, w)); scale = pkHash(vec2(floor(y + .5), a), 11.) * .3;
    q = vec2(e.x * .8, e.y * .20) + vec2(one, two) * 9.;
  } else {
    vec2 s = (wall ? d * vec2(1.7, .62) : pkRot(d, .35)) / 8.3;
    float c = texture2D(uNoise, s).b, f = texture2D(uNoise, s.yx * 1.37 + .41).r, near = 1. - smoothstep(.0035, .012, length(fwidth(s))), w = max(fwidth(c) + fwidth(f), 1e-4);
    crack = (1. - smoothstep(.007, .007 + w, min(abs(c - .5), abs(f - .5)))) * near; scale = step(.5, c) * .16 + step(.5, f) * .12;
    q = wall ? d * vec2(1., .16) : pkRot(d, 1.3) * .62;
  }
  float singed = tkEdge(.30, k), charred = tkEdge(.47, k), coal = tkEdge(.86, k);
  v = mix(v, mix(v, vec3(lum), .42) * vec3(.66, .55, .47), singed);
  float grain = clamp(lum * 2.4, 0., 1.);
  vec3 black = mix(vec3(.066, .056, .060), vec3(.036, .030, .035), coal) * (.80 + scale) * mix(.62, 1.35, grain);
  // Years of rain, sun and salt since: what lies open is washed the most, a wall in streaks that run down it. The wood under it is silver, and keeps its grain.
  float rain = texture2D(uNoise, q / 8.7 + .17).r * .62 + texture2D(uNoise, q * 1.83 / 3.1 + .57).b * .38, from = (boards ? .66 - .16 * two : wall ? .60 : .64) + .08 * coal;
  float washed = tkEdge(from, rain), rim = tkEdge(from - .035, rain);
  vec3 silver = vec3(.250, .234, .228) * mix(.74, 1.2, grain) * (.94 + scale * .4);
  v = mix(v, mix(mix(black, black * 1.7 + .012, rim), silver, washed) * (1. - (boards ? .5 : .36) * crack), charred);
  return v;
}
#endif
`;

export const TOON_VERTEX = put(put(PARK_VERTEX, 'where a moving surface lay', 'flat varying vec4 vInk;\n#if defined(PARK_UNIFORM)', /* glsl */`flat varying vec4 vInk;
#ifdef TOON_REST
attribute vec3 _rest;
attribute vec3 _restN;
varying vec3 vRestN;
#endif
#if defined(PARK_UNIFORM)`), 'the place its paint is laid by', '  vPark = (uParkInverse * worldPosition).xyz;\n  #include <shadowmap_vertex>', /* glsl */`  #ifdef TOON_REST
  vPark = (uParkInverse * vec4(_rest, 1.)).xyz; vRestN = _restN;
  #else
  vPark = (uParkInverse * worldPosition).xyz;
  #endif
  #include <shadowmap_vertex>`);

const SURFACE = '  if (kind < .5) { albedo = pkSurface(slot, vPark, N, vUv, vMetres) * vColor; emissive = pkGlow; }\n  else if (kind > 2.5 && kind < 3.5) albedo = pkTiles(slot, vPark, N, vUv);';
const steps: readonly (readonly [what: string, at: string, to: string])[] = [
  ['what is declared', '\nvec3 pkGlow;\n', DECLARED],
  ['the functions', '// One look of the level\'s table over the fragment', `${FUNCTIONS}// One look of the level's table over the fragment`],
  ['worn paint', '  if (overlay > 1.5) v = pkChevron(v, lum, uv, s5, s6, s7);', /* glsl */`  #ifdef TOON_WORN
  if (overlay > 19.5) v = tkWorn(v, s0.rgb * (s1.z > 5.5 && s1.z < 6.5 ? vec3(.273, .127, .0525) : mean), d, N, s5, s6);
  else
  #endif
  if (overlay > 1.5) v = pkChevron(v, lum, uv, s5, s6, s7);`],
  ['the way a surface looked at rest', SURFACE, /* glsl */`#ifdef TOON_REST
  vec3 laid = normalize(vRestN);
  #else
  vec3 laid = N;
  #endif
${SURFACE.split('vPark, N,').join('vPark, laid,')}`],
  ['what a fire left', '  // The archive\'s light: full colour in the sun', /* glsl */`  #ifdef TOON_BURN
  // (what was put there since is told by its paint: the last of a slot, or the number of a flat colour)
  if (kind < 3.5 && pkLuma(emissive) < .2 && !(kind < .5 ? texelFetch(uSlots, ivec2(7, slot), 0).w > .5 : kind < 1.5 && slot == 1)) {
    bool own = kind < .5 && texelFetch(uSlots, ivec2(0, slot), 0).w > 1.5; float sheet = kind < .5 ? texelFetch(uSlots, ivec2(1, slot), 0).z : 0.;
    albedo = tkBurnt(albedo, vPark, laid, sheet > 5.5 && sheet < 6.5, own ? vUv : abs(laid.y) > max(abs(laid.x), abs(laid.z)) ? vPark.xz : abs(laid.x) > abs(laid.z) ? vPark.zy : vPark.xy);
  }
  #endif
  // The archive's light: full colour in the sun`],
  ['its light', '  gl_FragColor = vec4(mix(cool, albedo, lit) + emissive, alpha);', /* glsl */`  #ifdef TOON_LIT
  albedo *= uSunlight;
  #endif
  gl_FragColor = vec4(mix(cool, albedo, lit) + emissive, alpha);
  #ifdef TOON_REST
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uGhostColour * (.75 + .5 * lit), uGhost);
  #endif`],
];
export const TOON_FRAGMENT = steps.reduce((source, [what, at, to]) => put(source, what, at, to), PARK_FRAGMENT);

/** Where it once burnt: rounds on the map, each with how badly (1 is coal in its middle). */
export type Burn = readonly [x: number, z: number, radius: number, burnt: number];
export const validBurns = (value: unknown): value is Burn[] => Array.isArray(value) && value.length <= 96 && value.every(b => Array.isArray(b) && b.length === 4 &&
  b.every(n => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 1e5) && b[2] > 0 && b[3] >= 0 && b[3] <= 2);
/** The map of it, as the shader reads one: how burnt each place is, over the box the rounds lie in. Rounds that meet run together. */
export function burnMap(burns: readonly Burn[], size = 256): { data: Uint8Array<ArrayBuffer>; size: number; box: readonly [number, number, number, number] } {
  const x0 = Math.min(...burns.map(b => b[0] - b[2])) - 2, x1 = Math.max(...burns.map(b => b[0] + b[2])) + 2, z0 = Math.min(...burns.map(b => b[1] - b[2])) - 2, z1 = Math.max(...burns.map(b => b[1] + b[2])) + 2;
  const data = new Uint8Array(size * size * 4);
  for (let j = 0, i = 0; j < size; j++) for (let k = 0; k < size; k++, i += 4) {
    const x = x0 + (k + .5) / size * (x1 - x0), z = z0 + (j + .5) / size * (z1 - z0); let burnt = 0;
    for (const [cx, cz, r, b] of burns) { const d = Math.hypot(x - cx, z - cz) / r; if (d >= 1) continue; const v = 1 - d * d * (3 - 2 * d); burnt = burnt + b * v - burnt * Math.min(1, b * v); }
    data[i] = Math.round(Math.min(1, burnt) * 255); data[i + 3] = 255;
  }
  return { data, size, box: [x0, z0, 1 / (x1 - x0), 1 / (z1 - z0)] };
}

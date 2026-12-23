// The surface looks of the archived Shopify skate build's parks, for the main
// game's renderer.
//
// That build draws its level with node materials on its own renderer: one
// merged mesh whose every vertex names a look (a concrete, a paint, a tile
// pattern, a flat colour, a metal) in a table the level file carries, lit by a
// two-tone toon light. None of that runs on this renderer, so the looks are
// written again here from the same tables and the same numbers: the mapping,
// slab joints, grain and stains of its concrete, its checker and chevron
// paints, its plank and plywood decks, its bricks and steel panels, its sway
// for palms, and the toon light itself, which here takes the main game's sun
// and shadow map.

/** How much of the sun's shadow box, from each edge in, a shadow takes to come to its full strength: a metre of the
 * archive's forty. */
export const PARK_SHADOW_FADE = 1 / 40;

export const PARK_VERTEX = /* glsl */`
#include <common>
#include <shadowmap_pars_vertex>
#include <fog_pars_vertex>
uniform mat4 uParkInverse;
uniform float uParkScale;
uniform float uTime;
varying vec3 vPark;
varying vec3 vNormalV;
varying vec3 vViewPos;
varying vec2 vUv;
varying vec3 vColor;
varying vec3 vEmissive;
varying vec2 vMetres;
flat varying float vCode;
#if defined(PARK_FALL) || defined(PARK_GLOBE)
varying vec3 vLocal;
#endif
// The surface a vertex belongs to, as a colour of its own (the archive's "color_1"), and its line flags: what the ink
// lines are found from (shopifyToon.ts).
attribute vec4 color_1;
uniform float uInkFlags;
flat varying vec4 vInk;
#if defined(PARK_UNIFORM)
uniform vec3 uColor;
uniform vec3 uEmissive;
uniform float uCode;
#elif defined(PARK_SWAY)
attribute vec4 _palm_sway;
attribute vec3 _palm_origin;
#elif defined(PARK_DECAL)
attribute float _decal_mask;
attribute vec3 color;
varying float vMask;
#elif defined(PARK_CLOTH)
// A point of a cloth: where on its sheet (metres along its top edge, and up it, which is negative), how far it hangs
// (a sail's), and which cloth; the cloths' rows are a table (shopifyParkCloth.ts).
attribute vec4 _cloth;
uniform sampler2D uCloths;
varying vec2 vClothAt;
flat varying vec4 vClothFg;
flat varying vec4 vClothBg;
#elif defined(PARK_LEAF)
// A leaf's corner: its colour, its kind, how far up the leaf, and which leaf; and how far its tip may flutter.
attribute vec4 _leaf;
attribute float _leaf_sway;
uniform vec3 uLeafColours[4];
flat varying float vLeafKind;
#else
attribute vec3 _uber_color;
attribute vec4 _uber_emissive;
#endif

#if defined(PARK_CLOTH) || defined(PARK_LEAF)
const float PK_TAU = 6.2831853;
// The archive's wind (its World chunk, _u): a breeze from the park's north (+z) of 1.25 strength, gusting every five
// seconds as it runs down the park, veering by up to fourteen degrees. Its strength (x) and heading (y) at a point.
vec2 pkWind(vec2 at) {
  float a = -at.y * .2, mu = PK_TAU / 5.;
  float o0 = mod(uTime * mu, PK_TAU) - a * mu, o1 = mod(uTime * mu * .405, PK_TAU) - a * mu * .405;
  float o2 = mod(uTime * 5.3, PK_TAU) - a * 5.3, o3 = mod(uTime * 8.9, PK_TAU) - a * 8.9;
  float o4 = mod(uTime * .27, PK_TAU) - a * .27, o5 = mod(uTime * .71, PK_TAU) - a * .71;
  float l = pow(sin(o0) * .5 + .5, 1.7) * (sin(o1 + 1.7) * .3 + .7);
  float u = (sin(o2 + at.x * .9) + sin(o3 + at.y * 1.3)) * .5;
  float w = clamp(1.25 * (l * .85 - .22 + u * .07 + .5), 0., 2.2);
  float p = sin(o4 + .4 - .8 * .27) * .62 + sin(o5 + 2.1 - .8 * .71) * .38;
  return vec2(w, radians(14.) * p + (l - .3) * .12);
}
float pkNoise1(float x) { return fract(sin(x * 12.9898) * 43758.5453); }
#endif

#ifdef PARK_CLOTH
vec3 pkTurn3(vec4 q, vec3 v) { vec3 t = cross(q.xyz, v) * 2.; return v + t * q.w + cross(q.xyz, t); }
// The archive's cloth in the wind (X6e, Y6e): a banner hangs from its top edge, sags between its ends, bellies out
// with the wind across it and ripples in waves that run along it; a sail is held at its corners and only ripples.
vec3 pkCloth(out vec3 facing) {
  int row = int(_cloth.w + .5);
  vec4 d0 = texelFetch(uCloths, ivec2(0, row), 0), turn = texelFetch(uCloths, ivec2(1, row), 0);
  vec4 d2 = texelFetch(uCloths, ivec2(2, row), 0), d3 = texelFetch(uCloths, ivec2(3, row), 0);
  vec4 d4 = texelFetch(uCloths, ivec2(4, row), 0), d5 = texelFetch(uCloths, ivec2(5, row), 0);
  vec3 origin = d0.xyz;
  float width = d2.x, height = abs(d2.y), sag = d2.z, seed = d2.w;
  bool sail = d2.y < 0.;
  float t = d3.x * .75;
  float first = fract(uTime * t * 1.45), second = fract(uTime * t * 2.35);
  float swell = fract(uTime * t * 1.3 / PK_TAU), breath = fract(uTime * t * 2.1 / PK_TAU);
  float r = _cloth.x, i = _cloth.y, s = r / width, c = -i / height, l = min(width, height);
  vec3 u = origin + pkTurn3(turn, vec3(r, i, 0.));
  vec3 along = pkTurn3(turn, vec3(1., 0., 0.));
  vec2 yaw = dot(along.xz, along.xz) > 1e-10 ? normalize(vec2(along.x, -along.z)) : vec2(1., 0.);
  vec2 wind = pkWind(sail ? u.xz : vec2(origin.x + r * yaw.x, origin.z - r * yaw.y));
  float p = wind.x, m = wind.y;
  float lx = sin(m) * yaw.x + cos(m) * yaw.y, lz = sin(m) * yaw.y - cos(m) * yaw.x;
  vec3 flow = pkTurn3(vec4(-turn.xyz, turn.w), vec3(sin(m), 0., -cos(m)));
  float v = sail ? flow.x * r + flow.y * i : clamp(lx * 3., -1., 1.) * r;
  float gust = (pow(clamp(p / .9, 0., 1.), 1.2) * .8 + .2) * 1.5;
  float a1 = (v / d3.w - first) * PK_TAU + seed + c * 1.6, a2 = (v / (d3.w * .53) - second) * PK_TAU + seed * 1.7 - c * 2.3;
  float wave = sin(a1) * .8 * (sin(swell * PK_TAU + seed * 2.7 + s * 2.2) * .2 + .8) + sin(a2) * .45;
  facing = pkTurn3(turn, vec3(0., 0., 1.));
  vClothAt = vec2(r * d4.w, -i * d5.w);
  vClothFg = vec4(d4.rgb, sail ? 1. : 0.);
  vClothBg = vec4(d5.rgb, d0.w);
  if (sail) {
    float n = _cloth.z, k = clamp(n / max(sag, 1e-4), 0., 1.);
    return u + facing * (k * (2. - k) * d3.z * l * gust * wave) - vec3(0., n, 0.);
  }
  float o = clamp(1. - (1. - max(sin(s * PI), 0.)) * (1. - max(sin(c * PI), 0.)), 0., 1.) * mix(.55, 1., smoothstep(0., .3, min(c, 1. - c)));
  float belly = lz * p * (sin(breath * PK_TAU + seed) * .15 + .85);
  float out_ = o * d3.y * l * belly + o * d3.z * l * gust * wave;
  float down = i - sag * (1. - clamp(p, 0., 1.) * .55) * 4. * max(s * (1. - s), 0.);
  return origin + pkTurn3(turn, vec3(vec2(r, down) + uv, out_)); // (uv: how far a point of a cloth that is no rectangle hangs from its place in one. The archive's are all rectangles, and carry none)
}
#endif

#ifdef PARK_LEAF
// The archive's ivy in the wind (its att/ttt/p9): each leaf flutters on its own beats, out of the wall and across the
// wind, as far as its tip may and as hard as the wind blows where it grows.
float pkFlutter(float leaf, float k, vec2 f) {
  float r = leaf * 6. + k * 2.;
  float i = floor(pkNoise1(r) * f.y + f.x) / 16.;
  return sin((mod(uTime * 1.6, 16.) * i + pkNoise1(r + 1.)) * PK_TAU);
}
vec3 pkLeafSway(vec3 at, vec3 n) {
  vec2 wind = pkWind(at.xz);
  float s = clamp((wind.x + .3125) / (1.5 + .3125), 0., 1.);
  float f = pkFlutter(_leaf.w, 0., vec2(12., 9.)) * .65 + pkFlutter(_leaf.w, 1., vec2(26., 9.)) * .35;
  vec3 across = vec3(cos(wind.y), 0., sin(wind.y));
  return (n * (f * .75) + across * (pkFlutter(_leaf.w, 2., vec2(14., 9.)) * .25)) * (s * _leaf_sway);
}
#endif

#ifdef PARK_SWAY
float pkTurn(float rate) { return uTime * rate * 6.2831853; }
float pkIdHash(float n) { return fract(sin(mod(n, 4096.) * 12.9898 + floor(n / 4096.) * 78.233) * 43758.5453); }
// A palm rocks from its foot (anchor) and its fronds flutter along their length; a bush flutters only; seaweed waves.
vec3 pkSway(vec4 sway, vec3 origin, vec3 at, vec4 id) {
  float anchor = sway.x, along = sway.y;
  float i = pkIdHash(floor(origin.x) + 2048. + (floor(origin.z) + 2048.) * 4096.) * 6.2831853;
  float wind = .55 + .25 * sin(uTime * .23 + origin.x * .013 + origin.z * .017);
  float psi = .6 + .35 * sin(uTime * .07 + origin.x * .004);
  vec3 s = vec3(sin(psi), 0., -cos(psi)), c = vec3(cos(psi), 0., sin(psi));
  float l = wind * 1.25;
  float u = pkTurn(.1) + i, d = pkTurn(.083) + i * .83;
  vec3 rock = (s * (wind * .1 + sin(u) * .05 * l) + c * (sin(d + 1.3) * .05 * l * .6)) * (anchor * anchor);
  float palm = step(1e-4, anchor);
  vec2 e = at.xz - origin.xz;
  vec2 t = e / max(length(e), .5);
  vec3 code = floor(id.xyz * 255. + .5);
  float phase = mix(t.x * 1.2 + t.y * .9, pkIdHash(code.x + code.y * 256. + code.z * 65536.) * 6.2831853, step(.5, sway.z));
  float m = mix(pkTurn(.5), pkTurn(.4), palm) + phase + i * .37 - along * 1.6;
  float h = mix(.08, .1, palm) * l;
  float g = sin(m) * h, g2 = sin(m + 1.9) * h;
  vec3 frond = vec3(0., g, 0.) + c * (g2 * .3);
  vec3 bush = c * g + s * (g2 * .4);
  vec3 flutter = (mix(bush, frond, palm) + s * (.05 * wind)) * (along * along);
  float seaweed = step(abs(sway.z - 128. / 255.), .25);
  float w = pkTurn(.12) + anchor * 6.2831853 + i - along * 4.5;
  return mix(rock + flutter, vec3(cos(w), 0., sin(w)) * (along * .38), seaweed);
}
#endif

void main() {
  vUv = uv;
  #if defined(PARK_FALL) || defined(PARK_GLOBE)
  vLocal = position;
  #endif
  vec4 local = vec4(position, 1.);
  vec3 objectNormal = normal;
  #if defined(PARK_CLOTH)
  local.xyz = pkCloth(objectNormal);
  #elif defined(PARK_LEAF)
  local.xyz += pkLeafSway(position, normal);
  #endif
  #ifdef USE_INSTANCING
  local = instanceMatrix * local;
  objectNormal = mat3(instanceMatrix) * objectNormal;
  #endif
  vec4 worldPosition = modelMatrix * local;
  #if defined(PARK_UNIFORM)
  vColor = uColor; vEmissive = uEmissive; vCode = uCode; vMetres = vec2(0.);
  #elif defined(PARK_SWAY)
  vec3 origin = (uParkInverse * (modelMatrix * vec4(_palm_origin, 1.))).xyz;
  vec3 at = (uParkInverse * worldPosition).xyz;
  worldPosition.xyz += pkSway(_palm_sway, origin, at, color_1) * uParkScale;
  vColor = vec3(1.); vEmissive = vec3(0.); vCode = floor(_palm_sway.w * 255. + .5); vMetres = vec2(0.);
  #elif defined(PARK_DECAL)
  vColor = color; vEmissive = vec3(0.); vCode = 1000.; vMetres = vec2(0.); vMask = _decal_mask;
  #elif defined(PARK_CLOTH)
  vColor = vec3(1.); vEmissive = vec3(0.); vCode = 1000.; vMetres = vec2(0.);
  #elif defined(PARK_LEAF)
  // (the archive's four leaf greens, each kind of leaf a shade off its own)
  int tone = int(clamp(_leaf.x, 0., 3.) + .5);
  vColor = uLeafColours[tone] + (pkNoise1(_leaf.y + float(tone) * 17.) * .12 - .06);
  vEmissive = vec3(0.); vCode = 1000.; vMetres = vec2(0.); vLeafKind = _leaf.y;
  #else
  vColor = _uber_color; vCode = floor(_uber_emissive.w + .5); vMetres = _uber_emissive.xy;
  vEmissive = vCode < 999.5 ? vec3(0.) : _uber_emissive.xyz;
  #endif
  vInk = vec4(color_1.rgb, uInkFlags / 16.);
  vec3 transformedNormal = normalize(normalMatrix * objectNormal);
  vNormalV = transformedNormal;
  vec4 mvPosition = viewMatrix * worldPosition;
  vViewPos = mvPosition.xyz;
  gl_Position = projectionMatrix * mvPosition;
  vPark = (uParkInverse * worldPosition).xyz;
  #include <shadowmap_vertex>
  #include <fog_vertex>
}
`;

export const PARK_FRAGMENT = /* glsl */`
#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
uniform float uShadowFade;
uniform sampler2D uSlots;
uniform sampler2D uTiles;
uniform sampler2D uConcrete;
uniform sampler2D uNoise;
uniform sampler2D uStains;
uniform sampler2D uAtlas;
uniform sampler2D uLogos;
uniform sampler2D uPlywood;
uniform vec3 uShade;
uniform vec3 uStain;
uniform vec3 uSunFallback;
uniform float uTime;
#ifdef PARK_MAP
uniform sampler2D uMap;
#endif
#ifdef PARK_DECAL
uniform sampler2D uDecal;
uniform sampler2D uDecalMask;
varying float vMask;
#endif
#ifdef PARK_SCREEN
uniform vec3 uScreenA;
#endif
varying vec3 vPark;
varying vec3 vNormalV;
varying vec3 vViewPos;
varying vec2 vUv;
varying vec3 vColor;
varying vec3 vEmissive;
varying vec2 vMetres;
flat varying float vCode;
flat varying vec4 vInk;
// Beside the colour: the surface, and its line flags. Read only where the frame is drawn the archive's way.
layout(location = 1) out highp vec4 pkInkId;
layout(location = 2) out highp vec4 pkInkInfo;

vec3 pkGlow;

float pkLuma(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }

// The sun's shadow, as the archive keeps it: it reaches a little way from the rider and thins out over the last of
// its box rather than stop at a line, and a face the sun does not reach anyway never reads the map.
float pkShadow(float facing) {
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  if (!receiveShadow || facing < .18) return 1.;
  DirectionalLightShadow light = directionalLightShadows[0];
  vec4 at = vDirectionalShadowCoord[0];
  vec2 inside = min(at.xy / at.w, 1. - at.xy / at.w);
  float reach = clamp(min(inside.x, inside.y) / uShadowFade, 0., 1.);
  if (reach <= 0.) return 1.;
  return mix(1., getShadow(directionalShadowMap[0], light.shadowMapSize, light.shadowIntensity, light.shadowBias, light.shadowRadius, at), reach);
  #else
  return 1.;
  #endif
}
vec2 pkRot(vec2 e, float t) { float c = cos(t), s = sin(t); return vec2(e.x * c - e.y * s, e.x * s + e.y * c); }
float pkHash(vec2 e, float t) {
  vec2 n = e + t;
  vec3 r = fract(vec3(n.x, n.y, n.x) * .1031);
  r += dot(r, r.yzx + 33.33);
  return fract((r.x + r.y) * r.z);
}
float pkHashSeed(vec2 e, float t) {
  vec3 n = fract(vec3(e.x, e.y, e.x) * .1031 + t * .017);
  n += dot(n, n.yzx + 33.33);
  return fract((n.x + n.y) * n.z);
}
// A staggered grid of halftone dots.
float pkDots(vec2 e, float t, float n) {
  float r = floor(e.y / t);
  vec2 i = vec2(e.x + mod(r, 2.) * (t * .5), e.y) / t;
  return mix(1., n, 1. - smoothstep(.26, .34, length(i - floor(i) - .5)));
}
// A checker filtered over the pixel's footprint.
float pkChecker(vec2 e, vec2 t) {
  vec2 a = abs(fract((e - t * .5) * .5) - .5), b = abs(fract((e + t * .5) * .5) - .5);
  vec2 r = (a - b) * 2. / t;
  return .5 - r.x * r.y * .5;
}
// A bowl's paint: one colour or a checker round its period, and the seam under its coping.
vec3 pkPaint(vec3 base, float lum, vec2 r, vec4 a, vec4 b, vec4 c) {
  float period = c.x;
  float x = r.x - floor(r.x / period) * period;
  float o = max(floor(period / (b.w * 2.) + .5), 1.);
  float s = period / (o * 2.);
  vec2 w = abs(dFdx(r)) + abs(dFdy(r));
  float l = pkChecker(vec2(x, r.y) / s, w / s + 1e-4);
  vec3 u = mix(a.rgb, mix(a.rgb, b.rgb, l), step(.5, a.w)) * mix(1., lum / .57, .5);
  float seam = (1. - smoothstep(0., max(c.z, 1e-5), abs(r.y - c.y))) * step(0., c.y) * step(1e-6, c.z);
  return mix(mix(base, u, .97), base * .55, seam * c.w);
}
vec3 pkChevron(vec3 base, float lum, vec2 i, vec4 a, vec4 b, vec4 c) {
  float v = (i.y - abs(i.x) * b.w) / a.w;
  float o = mod(floor(v), 4.);
  vec3 s = o < .5 ? a.rgb : (o < 1.5 ? b.rgb : (o < 2.5 ? c.rgb : b.rgb));
  // (stripes thinner than a pixel settle to their mean)
  float fine = smoothstep(.5, 1.5, fwidth(v));
  s = mix(s, (a.rgb + b.rgb * 2. + c.rgb) * .25, fine);
  return mix(base, s * mix(1., lum / .57, .45), .96);
}

const vec3 PK_PLANKS[18] = vec3[18](
  vec3(2.875439, .122179, .48896), vec3(4.127183, -.284691, -.339788), vec3(3.568154, .11254, -.456058),
  vec3(1.035953, -.46432, .014889), vec3(1.380765, -.033794, .417168), vec3(4.018346, .129226, .014118),
  vec3(.02422, -.003127, -.252485), vec3(3.777651, -.488206, -.307598), vec3(3.666519, .192032, -.299393),
  vec3(2.152501, -.130464, -.496266), vec3(1.393949, .330048, -.345539), vec3(1.280758, -.232401, .380332),
  vec3(1.1724, .009791, .34715), vec3(2.047351, .139717, .241771), vec3(2.320922, -.408504, .041144),
  vec3(2.546088, .007772, .371339), vec3(4.579301, -.138736, .098184), vec3(3.646245, -.440748, -.112368));
float pkGap(float e, float t, float n) {
  float r = abs(fract(e / t + .5) - .5) * t, i = n * .5;
  return max(min(r + i, .006) - max(r - i, -.006), 0.) / n;
}
// A deck of boards: each its own length offset and tone, gaps between them, and a nail by each joist.
vec3 pkPlanks(vec2 e, vec2 t) {
  const float board = .28, run = 4.6, joist = .575, least = 5.04 / 768.;
  float n = max(t.x, least), r = max(t.y, least);
  float i = e.x / board, a = floor(i);
  vec3 o = PK_PLANKS[int(a - floor(a / 18.) * 18.)];
  float s = e.y + o.x, c = s / run;
  float l = floor(c) - floor(c * .5) * 2.;
  float u = mix(o.y, o.z, l) * (1. - smoothstep(.3, 1., n / board));
  vec3 d = vec3(.273133, .126756, .052449) * (vec3(.14, .12, .08) * u + 1.);
  float f = max(mix(pkGap(e.x, board, n), .012 / board, smoothstep(.5, 1., n / board)), pkGap(s, run, r));
  d *= 1. - f * .55;
  float p = abs(fract(e.y / joist) - .5) * joist, m = abs(fract(i) - .5) * board - board * .28;
  float g = max(length(t), least);
  float nail = clamp((.011 * .011 - (p * p + m * m)) / (max(g, .004) * .022), 0., 1.) * clamp(1. - (g - .006) / .02, 0., 1.) * .8;
  return d * (1. - nail * .45);
}
// Sheets of plywood, each its own tone, with the seams between them.
vec3 pkPlywood(vec3 e, vec2 t, vec2 n) {
  const vec2 sheet = vec2(2.44, 1.22);
  vec2 c = floor(t / sheet);
  vec3 l = e * ((pkHashSeed(c, 11.) - .5) * .07 + 1.);
  vec2 d = t - c * sheet;
  vec2 edge = sheet * .5 - abs(d - sheet * .5);
  vec2 w = max(n, vec2(1e-6));
  vec2 seam = (1. - smoothstep(vec2(0.), w * 1.5, edge)) * smoothstep(vec2(3.), vec2(7.), sheet / w);
  return mix(l, l * .6, max(seam.x, seam.y));
}
// Bricks in running bond, each with its own tone.
vec3 pkBricks(vec2 e) {
  const float row = .16, aspect = 2.25, mortar = .14;
  const vec3 clay = vec3(.3712, .1144, .0666), lime = vec3(.6724, .5711, .4179);
  vec2 r = vec2(e.x / (row * aspect), e.y / row);
  vec2 w = fwidth(r) * 1.5;
  float line = floor(r.y);
  float x = r.x + mod(line, 2.) * .5;
  vec2 cell = vec2(fract(x), fract(r.y));
  float tone = pkHash(vec2(floor(x), line), 23.);
  vec3 brick = clay * (1. + (tone < .18 ? -.36 : (tone > .86 ? .16 : 0.)));
  float mx = mortar / aspect * .5, my = mortar * .5;
  float inside = smoothstep(mx - w.x, mx + w.x, min(cell.x, 1. - cell.x)) * smoothstep(my - w.y, my + w.y, min(cell.y, 1. - cell.y));
  vec3 mean = mix(lime, clay * .958, (1. - mortar / aspect) * (1. - mortar));
  return mix(mix(lime, brick, inside), mean, smoothstep(.375, .6, max(w.x, w.y)));
}
// Ribbed steel sheets: each panel its own tone, a lit rib and its shadow line, and the seams between panels.
vec3 pkSteel(vec2 e, vec3 colour, float screws) {
  const float rib = .225, wide = 1.73, tall = 3.4;
  vec2 w = max(fwidth(e), vec2(1e-6));
  vec2 panel = vec2(floor(e.x / wide), floor(e.y / tall));
  float l = pkHashSeed(panel, 7.);
  vec3 u = colour * ((floor(l * 3.) - 1.) * .0217 + 1.) * (fract(l * 7.13) < .18 ? .88 : 1.);
  vec3 d = u;
  float m = abs(fract(e.x / rib) - .5) * rib;
  float ribs = smoothstep(3., 7., rib / w.x) * .5658;
  float lit = 1. - smoothstep(rib * .07 - w.x * .6, rib * .07 + w.x * .6, m);
  d = mix(d, u * vec3(2.35, 2.35, 2.17), lit * ribs * .6);
  float edge = abs(m - rib * .07);
  d = mix(d, vec3(.0331), (1. - smoothstep(w.x * .05, w.x * 1.15, edge)) * ribs * min(1.2 * w.x / .75, 1.) * .8);
  vec2 seam = vec2(abs(fract(e.x / wide + .5) - .5) * wide, abs(fract(e.y / tall + .5) - .5) * tall);
  vec2 seams = (1. - smoothstep(w * .15, w * 1.25, seam)) * smoothstep(vec2(3.), vec2(7.), vec2(wide, tall) / w);
  d = mix(d, vec3(.0331), max(seams.x, seams.y) * .85);
  if (screws > .5) {
    vec2 at = vec2(abs(fract(e.x / .9) - .5) * .9, abs(fract(e.y / tall + .5) - .5) * tall - .05);
    float pix = length(w) * .75 + 1e-5;
    d = mix(d, vec3(.0331), (1. - smoothstep(.011 - pix * .6, .011 + pix * .6, length(at))) * step(pix * .8, .011));
  }
  return d;
}
// A rack of servers: dark units with rows of status lights that blink.
vec3 pkRack(vec2 uv, vec3 frame, vec3 led, vec3 accent) {
  vec2 unit = vec2(uv.x / .6, uv.y / .1);
  vec2 id = floor(unit), f = fract(unit);
  float h = pkHash(id, 3.);
  vec3 body = frame * (.85 + .12 * step(.5, h)) * (1. - .45 * step(f.y, .08));
  vec2 lamp = vec2(f.x * 12., f.y);
  float column = floor(lamp.x);
  float on = step(.3, pkHash(id + column, 9.)) * step(.5, fract(pkHash(id + column, 5.) * 7. + uTime * (.25 + h)));
  float bulb = step(.25, fract(lamp.x)) * step(fract(lamp.x), .75) * step(.4, f.y) * step(f.y, .62) * step(column, 3.5);
  vec3 colour = mix(led, accent, step(.7, pkHash(id + column, 13.)));
  pkGlow = colour * bulb * on * 2.2;
  return mix(body, colour * .35, bulb);
}

#ifdef PARK_PATTERN
// One of the archive's four cloth patterns (below) painted on its concrete, for a course dressed as a park
// (shopifySet.ts): its shapes' colour and which pattern, its ground's colour and how wide a cell is, and its phase.
float pkPatternIn(vec2 r, vec4 weights, float phase, float w);
vec3 pkPrint(vec3 base, float lum, vec2 at, vec4 a, vec4 b, vec4 c) {
  vec2 r = vec2(at.x, at.y) / b.w;
  float w = max(max(length(dFdx(r)), length(dFdy(r))), 1e-6);
  vec4 weights = max(1. - abs(vec4(a.w) - vec4(0., 1., 2., 3.)), 0.);
  return mix(base, mix(b.rgb, a.rgb, pkPatternIn(r, weights, c.x, w)) * mix(1., lum / .57, .45), .97);
}
#endif

// One look of the level's table over the fragment: the archive's concrete, with whatever it carries.
vec3 pkSurface(int slot, vec3 P, vec3 N, vec2 uv, vec2 metres) {
  vec4 s0 = texelFetch(uSlots, ivec2(0, slot), 0), s1 = texelFetch(uSlots, ivec2(1, slot), 0);
  vec4 s2 = texelFetch(uSlots, ivec2(2, slot), 0), s3 = texelFetch(uSlots, ivec2(3, slot), 0);
  vec4 s4 = texelFetch(uSlots, ivec2(4, slot), 0), s5 = texelFetch(uSlots, ivec2(5, slot), 0);
  vec4 s6 = texelFetch(uSlots, ivec2(6, slot), 0), s7 = texelFetch(uSlots, ivec2(7, slot), 0);
  float flags = floor(s1.w + .5);
  float joints = mod(flags, 2.), grain = mod(floor(flags / 2.), 2.), stains = mod(floor(flags / 4.), 2.);
  float overlay = floor(s4.w + .5);
  if (overlay > 2.5 && overlay < 3.5) return pkRack(uv, s5.rgb, s6.rgb, s7.rgb);
  // Flat ground is laid out over the map, a wall up its face; a look made for its own coordinates takes those.
  vec3 an = abs(N);
  vec2 d = an.y > max(an.x, an.z) ? P.xz : (an.x > an.z ? P.zy : P.xy);
  vec2 f = fwidth(d);
  if (s0.w > 1.5) { d = uv; f = vec2(length(dFdx(P)) + length(dFdy(P))); }
  float fine = texture2D(uConcrete, d / 4.5).r;
  float coarse = texture2D(uConcrete, pkRot(d, .61) / (4.5 * 1.37) + vec2(.37, .71)).r;
  float blend = smoothstep(-.25, .25, texture2D(uNoise, d / 34.4).r * 2. - 1.);
  const vec3 mean = vec3(.701, .546, .402);
  vec3 v = mean + (vec3(mix(fine, coarse, blend)) * vec3(1.2334, .96, .7085) - mean) * grain;
  float lum = pkLuma(v);
  v *= s0.rgb;
  if (s1.z > .5) {
    vec2 t = d / s3.xy;
    vec2 gx = dFdx(t) * s2.zw, gy = dFdy(t) * s2.zw, tw = fwidth(t);
    vec3 image;
    if (s1.z > 6.5) {
      image = vec3(.9403, .5831, .3008) * ((texture2D(uPlywood, t).r * .4 - .2) * 2. + 1.);
      vec2 size = metres.x > 1e-4 ? metres / vec2(4.88, 2.44) : vec2(1.);
      image = pkPlywood(image, t * vec2(2.44, 1.22) / size, tw * vec2(2.44, 1.22) / size);
    } else if (s1.z > 4.5) {
      image = pkPlanks(t * vec2(5.04, 9.2), tw * vec2(5.04, 9.2));
    } else if (s1.z > 2.5) {
      vec4 print = textureGrad(uLogos, t * vec2(1., -1.), gx * vec2(1., -1.), gy * vec2(1., -1.));
      image = print.rgb * print.a;
    } else {
      image = textureGrad(uAtlas, s2.xy + fract(t) * s2.zw, gx, gy).rgb;
    }
    v = mod(floor(s1.z + .5), 2.) < .5 ? image * v : image * s0.rgb * mean;
    lum = .57;
  }
  v *= (texture2D(uNoise, pkRot(d, 1.1) / 88. + vec2(.31, .17)).g * 2. - 1.) * (.06 * grain) + 1.;
  float lineWidth = s4.x < 0. ? .018 : s4.x;
  float lineDark = (s4.y < 0. ? .42 : s4.y) * joints;
  float slabTint = (s4.z < 0. ? .035 : s4.z) * joints;
  vec2 slab = d / s1.xy;
  float tone = (pkHash(floor(slab), 41.) - .5) * 2. * slabTint;
  v *= vec3(tone + 1., tone * .8 + 1., tone * .6 + 1.);
  #ifdef PARK_PATTERN
  if (overlay > 3.5) v = pkPrint(v, lum, uv, s5, s6, s7);
  else
  #endif
  if (overlay > 1.5) v = pkChevron(v, lum, uv, s5, s6, s7);
  else if (overlay > .5) v = pkPaint(v, lum, uv, s5, s6, s7);
  if (s3.w < .999) v *= pkDots(d, s3.z, s3.w);
  float stain = max(texture2D(uStains, d / 5.6).r, texture2D(uStains, (d + vec2(13.7, 5.3)) / 18.9).g) * (.6 * stains);
  v = mix(v, v * uStain * 1.25, stain);
  vec2 edge = abs(fract(slab + .5) - .5) * s1.xy;
  vec2 w = max(f, vec2(1e-5));
  float half_ = lineWidth * .5;
  float line = max(1. - smoothstep(half_ - w.x, half_ + w.x, edge.x), 1. - smoothstep(half_ - w.y, half_ + w.y, edge.y));
  line *= clamp(lineWidth / ((w.x + w.y) * .5), 0., 1.) * .6 + .4;
  return mix(v, v * (1. - lineDark), line);
}

vec3 pkTiles(int slot, vec3 P, vec3 N, vec2 uv) {
  vec4 a = texelFetch(uTiles, ivec2(0, slot), 0), b = texelFetch(uTiles, ivec2(1, slot), 0);
  vec3 an = abs(N);
  if (a.w < 2.5) return pkBricks(an.y > max(an.x, an.z) ? P.xz : vec2(an.x > an.z ? P.z : P.x, P.y));
  return pkSteel(b.x > .5 ? uv.yx : vec2(an.x > an.z ? P.z : P.x, P.y), a.rgb, b.y);
}

float pkBand(float e, float y) { float n = max(fwidth(y) * .75, 1e-4); return smoothstep(e - n, e + n, y); }
// Polished metal: bands of sky and ground off the way the face turns the eye.
vec3 pkMetal(vec3 e, float plain, vec3 normalView, vec3 at) {
  vec3 n = reflect(normalize(at), normalView);
  float r = .36;
  r = mix(r, .08, pkBand(-.22, n.y)); r = mix(r, .52, pkBand(.06, n.y)); r = mix(r, .8, pkBand(.62, n.y));
  r = mix(r, .47, plain);
  vec3 dark = e * .14 + vec3(.004, .004, .012), mid = e * .85, bright = mix(e, vec3(1.), .6);
  return r < .5 ? mix(dark, mid, r * 2.) : mix(mid, bright, (r - .5) * 2.);
}

#if defined(PARK_FALL) || defined(PARK_GLOBE)
varying vec3 vLocal;
#endif
#if defined(PARK_GLOBE) || defined(PARK_SCREEN)
// A sheet of the archive's words, white on black, a row each from the bottom: its globe's SHOPIFY and BFCM, a row left
// empty, and its ring's slogan, the slogan's dot green.
uniform sampler2D uWords;
#endif
#ifdef PARK_FALL
// The archive's waterfall (its World chunk, lRe): value noise run down the sheet, foam where it is thick, at the lip, at
// the foot and along the sides, cut clean at its edges. Its look and its shape are uniforms (shopifyParkVisual.ts).
uniform vec4 uFallLook0;  // (unused), foam power, foam amount, streak amount
uniform vec4 uFallLook1;  // band at, band width, band power, foot power
uniform vec4 uFallLook2;  // edge foam, edge wobble, edge clip, foot's y - z
uniform vec4 uFallShape0; // along the sheet, radial a, radial b, along the uv
uniform vec4 uFallShape1; // along at, turn a, turn b, turn k
uniform vec4 uFallShape2; // twist, spin, u scale, fine fade
uniform vec4 uFallShape3; // flow, band foam, lap, wobble
uniform vec3 uFallWrap;
uniform vec3 uFallDeep;
uniform vec3 uFallShallow;
uniform vec3 uFallFoam;
float pkFallHash(vec2 e) {
  vec3 t = fract(vec3(e.x, e.y, e.x) * .1031);
  t += dot(t, t.yzx + 33.33);
  return fract((t.x + t.y) * t.z);
}
float pkFallValue(vec2 e, float wrap) {
  vec2 n = floor(e), r = fract(e);
  r = r * r * (3. - 2. * r);
  float i = mod(n.y, 256.), a = mod(n.y + 1., 256.), o = n.x + 1., s = o - wrap * step(wrap, o);
  return mix(mix(pkFallHash(vec2(n.x, i)), pkFallHash(vec2(s, i)), r.x), mix(pkFallHash(vec2(n.x, a)), pkFallHash(vec2(s, a)), r.x), r.y);
}
float pkFallOctave(vec2 e, float t, float wrap, float fine) { return mix(pkFallValue(e * t, wrap), .5, smoothstep(.2 / t, .7 / t, fine)); }
float pkFallStep(float e, float t) { float w = max(fwidth(t), 1e-5) * .75; return smoothstep(e - w, e + w, t); }
#endif
#ifdef PARK_GLOBE
// The archive's BFCM globe (its VirtualShadows chunk, pw and _w): the land as blue plates with a lilac coast, over a black
// sea written round in rings of its words that turn about a tipped pole, the land's shadow cast on them.
uniform sampler2D uLand;
uniform mat3 uPole;
uniform vec3 uGlobeTime; // the rings' emergence, and their two turns
uniform vec3 uGlobeLand;
uniform vec3 uGlobeCoast;
uniform vec3 uGlobePaper;
float pkLand(vec2 st, vec2 dx, vec2 dy) { return 1. - textureGrad(uLand, st, dx, dy).r; }
#endif
#if defined(PARK_CLOTH) || defined(PARK_SCREEN) || defined(PARK_PATTERN)
// The archive's four patterns (its VirtualShadows chunk: Tx, Ex, Nx and kx), each as how much of a point is the shapes'
// colour rather than the ground's, in its own cells, its edges as soft as the point is wide; its S-curves are a field
// the archive keeps in a file (its "stills").
uniform sampler2D uStills;
float pkMod(float x, float m) { return x - floor(x / m) * m; }
float pkCover(float d, float w) { return clamp(d / w + .5, 0., 1.); }
float pkBrick(float col, vec2 p, float phase, float w) {
  float shift = (pkMod(col, 2.) > .5 ? .26 : -.26) * cos(phase * 6.2831853), a = (w + 1.) * .5;
  float o = pkMod(p.y - shift - a + 1., 2.) - 1.;
  return min(a - abs(o), min(p.x - col, col + 1. + w - p.x));
}
float pkPatBricks(vec2 p, float phase, float w) {
  float col = floor(p.x);
  return pkCover(max(pkBrick(col, p, phase, w), max(pkBrick(col - 1., p, phase, w), pkBrick(col + 1., p, phase, w))), w);
}
float pkPatWavy(vec2 p, float phase, float w) {
  const float amp = .389, h = .6605, rowOff = -.05284;
  float period = 4. * h, a = p.y / period * 6.2831853 + phase * 6.2831853 + .126;
  float o = p.x - sin(a) * amp, s = floor(o), slope = cos(a) * (amp * 6.2831853 / period);
  float l = min(o - s, s + 1. - o) / sqrt(slope * slope + 1.);
  float u = p.y - rowOff, d = floor(u / h), f = min(u - d * h, (d + 1.) * h - u);
  float across = (pkMod(s, 2.) < .5 ? 1. : -1.) * clamp(l * 2. / w, 0., 1.);
  float down = (pkMod(d, 2.) < .5 ? 1. : -1.) * clamp(f * 2. / w, 0., 1.);
  return .5 - across * down * .5;
}
float pkPatScurve(vec2 p, float phase, float w) {
  float field = textureLod(uStills, vec2(p.x, p.y / (66.3851 / 31.9128) - phase), 0.).b;
  return pkCover((field * 2. - 1.) * .3, w);
}
float pkDiagonalCell(vec2 e, float col, float row, vec3 band, float phase, float w) {
  const float gW = .464811;
  float l = w * .75, u = e.x - col, d = e.y - row;
  float f = min(min(u + l, l + 1. - u), min(d + l, band.x + l - d));
  float p = pkMod(pkMod(u - band.y * d - (1. - gW) - pkMod(phase * band.z, band.z), band.z) - gW * .5 + band.z * .5, band.z) - band.z * .5;
  return pkCover(min((gW * .5 - abs(p)) / sqrt(band.y * band.y + 1.), f), w);
}
float pkPatDiagonal(vec2 e, float phase, float w) {
  const vec3 tall = vec3(1.836074, .378243, 1.22968), short_ = vec3(1.272209, .544937, 1.22852);
  float a = tall.x + short_.x, c = floor(e.y / a) * a, u = floor(e.x);
  bool l = e.y - c < tall.x;
  vec3 d = l ? tall : short_, f = l ? short_ : tall;
  float row = l ? c : c + tall.x, below = l ? c - short_.x : c, above = l ? c + tall.x : c + a;
  float h = pkDiagonalCell(e, u, row, d, phase, w);
  float g = e.x - u, q = e.y - row, v = w * 1.25;
  if (g < v || g > 1. - v || q < v || q > d.x - v) {
    for (int k = -1; k <= 1; k++) {
      float col = u + float(k);
      if (k != 0) h = max(h, pkDiagonalCell(e, col, row, d, phase, w));
      h = max(h, max(pkDiagonalCell(e, col, below, f, phase, w), pkDiagonalCell(e, col, above, f, phase, w)));
    }
  }
  return h;
}
// The archive's r8e: the pattern its weights pick, at a point in its cells as wide as w; where a cell is near a pixel or
// less, its mean.
float pkPatternIn(vec2 r, vec4 weights, float phase, float w) {
  float c = 0., mean = .5;
  bool near = w < .6;
  if (weights.x > .5) { if (near) c = pkPatBricks(r, phase, w); }
  else if (weights.y > .5) { if (near) c = pkPatWavy(vec2(r.x, r.y - .05284), phase, w); }
  else if (weights.z > .5) { mean = .4966895; if (near) c = pkPatScurve(r, phase, w); }
  else if (weights.w > .5) { mean = .3112968; if (near) c = pkPatDiagonal(r, phase, w); }
  return mix(c, mean, smoothstep(.25, .6, w));
}
#endif
#ifdef PARK_CLOTH
varying vec2 vClothAt;
flat varying vec4 vClothFg;
flat varying vec4 vClothBg;
#endif
#ifdef PARK_LEAF
// The archive's four leaf shapes, a field each, in the corners of one sheet.
uniform sampler2D uLeaves;
flat varying float vLeafKind;
#endif
#ifdef PARK_SCREEN
// How a screen's uvs lie on it: the map from them to its heights across it (to its right as it is seen from in front)
// and up it, and where it starts.
uniform vec4 uScreenAxes;
uniform vec2 uScreenStart;
// What it shows: how many looks it runs through (none for the globe's ring, which runs the slogan), the seconds each
// holds, its pattern's cells and its width (both in its heights); each look's ground, shapes and pattern (0 bricks,
// 1 wavy, 2 S-curves, 3 diagonal).
uniform vec4 uScreenCard;
uniform vec3 uScreenGround[4];
uniform vec3 uScreenShapes[4];
uniform vec4 uScreenPattern;
// The slogan: a copy's length round the ring, how far its words shrink to fit it, its line's length (in the ring's
// heights) and how fast it runs (heights a second); where its line starts on the words' sheet, and the sheet's u and v
// to one of the ring's heights.
uniform vec4 uSlogan;
uniform vec3 uSloganSheet;
// How it runs its looks: its patterns' loop (seconds), its rows of lights to a height, and how much larger than its
// cell it draws an S-curve (a card half as large again).
uniform vec3 uScreenRun;
// (a card's look in its pattern, which drifts as the archive's do)
vec3 pkCardLook(float look, vec2 sc, float px) {
  int k = int(look + .5);
  float pattern = uScreenPattern[k], cell = uScreenCard.z * (abs(pattern - 2.) < .5 ? uScreenRun.z : 1.);
  vec4 weights = max(1. - abs(vec4(pattern) - vec4(0., 1., 2., 3.)), 0.);
  return mix(uScreenGround[k], uScreenShapes[k], pkPatternIn(vec2(sc.x, 1. - sc.y) / cell, weights, fract(uTime / uScreenRun.x), px / cell));
}
float pkCardHash(float turn, float k) { return fract(sin(turn * 91.7 + k * 13.1) * 43758.5453); }
#endif
#ifdef PARK_WASH
uniform vec3 uWashFoam;
uniform vec3 uWashFilm;
#endif

void main() {
  vec3 normalView = normalize(vNormalV);
  #ifdef DOUBLE_SIDED
  if (!gl_FrontFacing) normalView = -normalView;
  #endif
  vec3 N = inverseTransformDirection(normalView, viewMatrix);
  float kind = floor(vCode / 1000. + .001);
  int slot = int(vCode - kind * 1000. + .5);
  vec3 albedo = vColor, emissive = vEmissive;
  float alpha = 1.;
  pkGlow = vec3(0.);
  #if defined(PARK_DECAL)
  vec4 print = mix(texture2D(uDecal, vUv), vec4(1., 1., 1., texture2D(uDecalMask, vUv).r), vMask);
  albedo = print.rgb * vColor; alpha = print.a;
  if (alpha < .004) discard;
  #elif defined(PARK_SCREEN)
  // A screen of lights, drawn as the archive draws its own (its World chunk: x0e's cards, X0e's ring and C1's lights),
  // measured in heights of the screen, across to its right and up it. With no shop open a card runs the patterns of
  // its stats' looks, wiping from each to the next; the globe's ring runs its slogan between rims of S-curves.
  vec2 sc = vec2(dot(uScreenAxes.xy, vUv), dot(uScreenAxes.zw, vUv)) + uScreenStart;
  float px = max(max(length(dFdx(sc)), length(dFdy(sc))), 1e-6), rows;
  vec3 lights;
  if (uScreenCard.x < .5) {
    // (copies of the line round the ring, shrunk if they must be to fit, running round it)
    rows = 42.;
    float copy = uSlogan.x, shrink = uSlogan.y, line = uSlogan.z;
    float m = (fract(sc.x / copy + fract(uTime * uSlogan.w / copy)) - .5) * copy / shrink + line * .5;
    vec2 st = vec2(uSloganSheet.x + m * uSloganSheet.y, .875 + (sc.y - .5) / shrink * uSloganSheet.z);
    vec2 gx = vec2(dFdx(sc.x) * uSloganSheet.y, dFdx(sc.y) * uSloganSheet.z) / shrink;
    vec2 gy = vec2(dFdy(sc.x) * uSloganSheet.y, dFdy(sc.y) * uSloganSheet.z) / shrink;
    vec2 ink = m < 0. || m > line || abs(st.y - .875) > .12 ? vec2(0.) : textureGrad(uWords, st, gx, gy).rg;
    vec3 ground = uScreenGround[0], dark = uScreenShapes[0];
    lights = mix(ground, dark, ink.x);
    // (its dot, lit red for three fifths of each second)
    lights = mix(lights, vec3(.694, .023, .005), clamp(ink.y - ink.x, 0., 1.) * step(fract(uTime), .6));
    float edge = min(sc.y, 1. - sc.y), rim = clamp(.5 - (edge - .21) / px, 0., 1.);
    if (rim > .001) lights = mix(lights, mix(dark, ground, pkPatternIn(vec2(sc.x, edge) / .15, vec4(0., 0., 1., 0.),
      fract(uTime / 5.5), px / .15)), rim);
  } else {
    rows = uScreenRun.y;
    float turn = floor(uTime / uScreenCard.y), wipe = uScreenCard.x > 1.5 ? clamp((uTime - turn * uScreenCard.y) / .9, 0., 1.) : 1.;
    lights = pkCardLook(mod(turn, uScreenCard.x), sc, px);
    if (wipe < 1.) {
      // (the next look opens out from somewhere on the card over the last)
      vec2 from = vec2((pkCardHash(turn, 1.) * .7 + .15) * uScreenCard.w, pkCardHash(turn, 2.) * .6 + .2);
      float reach = wipe * length(max(from, vec2(uScreenCard.w, 1.) - from));
      lights = mix(pkCardLook(mod(turn - 1., uScreenCard.x), sc, px), lights, clamp(.5 - (length(sc - from) - reach) / px, 0., 1.));
    }
  }
  // Its lights, a dot each where they stand far enough apart to be seen, an even glow beyond.
  float spread = max(px * rows * .7, .02), core = 1. - smoothstep(.36 - spread, .36 + spread, length(fract(sc * rows) - .5));
  float near = 1. - smoothstep(.22, .5, px * rows);
  albedo = uScreenA; emissive = min(lights / .89, vec3(1.)) * mix(1., mix(.8, mix(.66, 1., core), near), .55);
  #elif defined(PARK_CLOTH)
  // The archive's cloth: its pattern in its two colours, still on a sail and drifting slowly on a banner.
  vec4 weights = max(1. - abs(vec4(vClothBg.w) - vec4(0., 1., 2., 3.)), 0.);
  vec2 r = vClothAt * vec2(dot(weights, vec4(2., 2., 1., 1.)), dot(weights, vec4(2., 2.642, 66.3851 / 31.9128, 3.108283)));
  float w = max(max(length(dFdx(r)), length(dFdy(r))), 1e-6);
  albedo = mix(vClothBg.rgb, vClothFg.rgb, pkPatternIn(r, weights, fract(uTime / 8.) * (1. - vClothFg.w), w));
  emissive = vec3(0.);
  #elif defined(PARK_LEAF)
  // (a leaf's shape is where its field passes the half)
  float leafKind = clamp(floor(vLeafKind + .5), 0., 3.);
  vec2 st = (vec2(mod(leafKind, 2.), floor(leafKind * .5)) + (vUv * vec2(.5, 1.) + vec2(.5, 0.)) * (120. / 128.) + 4. / 128.) * .5;
  if (texture2D(uLeaves, st).r < .5) discard;
  #elif defined(PARK_GLOBE)
  vec3 p = normalize(vLocal);
  float turnU = atan(p.z, -p.x) / (2. * PI);
  vec2 st = vec2(fract(turnU), 1. - acos(clamp(p.y, -1., 1.)) / PI);
  // (the seam where the turn wraps reads the sheet with the finer of its two measures)
  float a = fract(turnU), b = fract(turnU + .5);
  vec2 dx = vec2(abs(dFdx(a)) < abs(dFdx(b)) ? dFdx(a) : dFdx(b), dFdx(st.y));
  vec2 dy = vec2(abs(dFdy(a)) < abs(dFdy(b)) ? dFdy(a) : dFdy(b), dFdy(st.y));
  float landR = pkLand(st, dx, dy), fw = max(fwidth(landR), 1e-4), aa = max(fw * 1.25, .002);
  float land = smoothstep(.42 - aa, .58 + aa, landR), underlay = smoothstep(.24 - aa, .46 + aa, landR);
  vec3 plate = uGlobeLand * mix(1., mix(.48, 1., smoothstep(.4, .9, landR)), .36)
    + uGlobeLand * smoothstep(.56, .7, landR) * (1. - smoothstep(.8, .94, landR)) * (.36 * .16);
  vec3 v = uPole * p;
  float ringF = degrees(acos(clamp(v.y, -1., 1.))) / 24.15 - uGlobeTime.x, ring = floor(ringF);
  bool alt = mod(ring, 2.) < 1.;
  // (SHOPIFY twice round its ring and BFCM three times, each stretched to its share of the ring less a gap of 6%; the
  // sheet's slope is taken where the ring runs on, not where its words wrap)
  float turn = atan(v.x, v.z) / (2. * PI), around = turn * 2. + ring * .47 + (alt ? uGlobeTime.z : -uGlobeTime.y);
  float reps = alt ? 3. : 2., inWord = (fract(fract(around * .5) * reps) - .03) / .94, across = reps / .94 * (1. - 24. / 2048.);
  float line = clamp((fract(ringF) + .02) / 1.04, 0., 1.), wa = fract(turn), wb = fract(turn + .5);
  vec2 wdx = vec2((abs(dFdx(wa)) < abs(dFdx(wb)) ? dFdx(wa) : dFdx(wb)) * across, dFdx(ringF) * -.96 / 1.04 / 4.);
  vec2 wdy = vec2((abs(dFdy(wa)) < abs(dFdy(wb)) ? dFdy(wa) : dFdy(wb)) * across, dFdy(ringF) * -.96 / 1.04 / 4.);
  float word = inWord < 0. || inWord > 1. ? 0. : textureGrad(uWords,
    vec2(12. / 2048. + inWord * (1. - 24. / 2048.), ((alt ? 1. : 0.) + .02 + .96 * (1. - line)) / 4.), wdx, wdy).r;
  vec3 sea = uGlobePaper * word;
  float shade = pkLand(st - vec2(43. / 4608., -43. / 2304. * .72) * .59, dx * 4., dy * 4.);
  sea *= 1. - clamp(smoothstep(.06, .9, shade) * (1. - land) + landR * (1. - land) * .2, 0., .9);
  albedo = mix(mix(mix(sea, plate * .42, underlay), plate, land), uGlobeCoast,
    clamp(.625 - abs(landR - .5) / fw, 0., 1.));
  #elif defined(PARK_FALL)
  vec3 P = vLocal;
  float turn = vUv.x * uFallShape1.y + uFallShape1.z;
  vec2 dir = vec2(cos(turn), sin(turn));
  float s = vUv.x + (dir.x * P.z - dir.y * P.x) / max(dir.x * P.x + dir.y * P.z, 1e-4) * uFallShape1.w;
  float c = max((P.y - P.z - uFallLook2.w) / 15.4, 0.) * uFallShape0.x + log2(vUv.y * uFallShape0.y + uFallShape0.z) * uFallShape0.w + uFallShape1.x;
  float u = s + c * uFallShape2.x + uFallShape2.y;
  float d = fract(u) * uFallShape2.z, fine = length(vec2(fwidth(u) * uFallShape2.z, fwidth(c) * .1)) * uFallShape2.w;
  vec2 e = vec2(d, (c + uFallShape3.x) * .1);
  float noise = pkFallOctave(e, 250., uFallWrap.x, fine) * .125 + pkFallOctave(e, 125., uFallWrap.y, fine) * .25
    + pkFallOctave(e, 62.5, uFallWrap.z, fine) * .5;
  float m = pow(noise, uFallLook0.y);
  float h = pow(max(1. - (abs(c - uFallLook1.x) - uFallLook1.y), 0.), uFallLook1.z);
  float g = pow(max(1. - c + uFallShape3.z, 0.), uFallLook1.w);
  float total = m + (m + uFallShape3.y) * h + g;
  float side = s + sin(c * 10.5 + uFallShape3.w) * uFallLook2.y;
  float sides = 1. - pkFallStep(uFallLook2.x, side) * pkFallStep(side, 1. - uFallLook2.x);
  if (step(uFallLook2.z, side) * step(side, 1. - uFallLook2.z) < .5) discard;
  albedo = mix(mix(uFallDeep, uFallShallow, pkFallStep(uFallLook0.w, total)), uFallFoam, max(pkFallStep(uFallLook0.z, total), sides));
  emissive = vec3(0.);
  #elif defined(PARK_WASH)
  // The archive's shoreline wash: a thin film of sea that runs up the sand and back, a lace of foam at its edge.
  float m = 1. - vUv.y + 2. * floor(vUv.y * .5 + .25);
  float grain = texture2D(uNoise, vPark.xz * .045 + vec2(0., uTime * .01)).r;
  float reach = .8 + .085 * cos(uTime * 1.15 + vUv.x * .35 + grain * 1.5) + (grain - .5) * .05;
  float film = smoothstep(0., .5, m) * (1. - smoothstep(reach - .01, reach + .01, m));
  float lace = texture2D(uNoise, vPark.xz * .21 + vec2(uTime * .02, -uTime * .015)).r;
  float edge = smoothstep(reach - .07, reach - .005, m) * (1. - smoothstep(reach - .005, reach + .005, m));
  float foam = max(edge, smoothstep(.62, .78, lace) * film * .8);
  albedo = mix(uWashFilm, uWashFoam, foam); emissive = vec3(0.);
  alpha = max(film * .28, foam * .95);
  if (alpha < .004) discard;
  #else
  if (kind < .5) { albedo = pkSurface(slot, vPark, N, vUv, vMetres) * vColor; emissive = pkGlow; }
  else if (kind > 2.5 && kind < 3.5) albedo = pkTiles(slot, vPark, N, vUv);
  else if (kind > 3.5) albedo = pkMetal(vColor, clamp(vCode - 4000., 0., 1.), normalView, vViewPos);
  #ifdef PARK_MAP
  vec4 texel = texture2D(uMap, vUv);
  albedo *= texel.rgb; alpha *= texel.a;
  #endif
  #endif

  // The archive's light: full colour in the sun, and one cool, slightly richer tone everywhere out of it.
  #if NUM_DIR_LIGHTS > 0
  vec3 sun = inverseTransformDirection(directionalLights[0].direction, viewMatrix);
  #else
  vec3 sun = uSunFallback;
  #endif
  float facing = dot(N, sun);
  float soft = max(fwidth(facing) * .5, 1e-4);
  float lit = smoothstep(.18 - soft, .18 + soft, facing) * pkShadow(facing + soft);
  vec3 cool = albedo * uShade;
  cool = max(mix(vec3(pkLuma(cool)), cool, 1.15), vec3(0.));
  #if defined(PARK_FALL) || defined(PARK_WASH)
  // (the archive draws its water's own colours, out of its light)
  lit = 1.;
  #endif
  gl_FragColor = vec4(mix(cool, albedo, lit) + emissive, alpha);
  pkInkId = vec4(vInk.rgb, 1.);
  pkInkInfo = vec4(.5, .5, vInk.a, 1.);
  #include <fog_fragment>
  #include <colorspace_fragment>
}
`;

export const WATER_VERTEX = /* glsl */`
#include <common>
#include <fog_pars_vertex>
uniform mat4 uParkInverse;
varying vec3 vPark;
varying vec3 vEye;
void main() {
  vec4 worldPosition = modelMatrix * vec4(position, 1.);
  vec4 mvPosition = viewMatrix * worldPosition;
  gl_Position = projectionMatrix * mvPosition;
  vPark = (uParkInverse * worldPosition).xyz;
  vEye = (uParkInverse * vec4(cameraPosition, 1.)).xyz;
  #include <fog_vertex>
}
`;

// The archive's sea is a flat sheet painted in bands: pale over the shallows, deep further out, with drifting
// streaks of foam and sparkle, and it goes to the sky's own colour as it nears the horizon. This keeps its
// colours, its depths and its fade; its shoreline wash is not drawn.
export const WATER_FRAGMENT = /* glsl */`
#include <common>
uniform sampler2D uNoise;
uniform vec3 uShallow;
uniform vec3 uDeep;
uniform vec3 uFoam;
uniform vec3 uHorizon;
uniform vec4 uShore;
uniform float uReach;
uniform float uTime;
varying vec3 vPark;
varying vec3 vEye;
layout(location = 1) out highp vec4 pkInkId;
layout(location = 2) out highp vec4 pkInkInfo;
void main() {
  // (the archive draws no line on its sea, nor against it: that is what this surface colour says)
  pkInkId = vec4(0., 1., 0., 1.);
  pkInkInfo = vec4(0.);
  vec2 at = vPark.xz;
  float range = distance(at, vEye.xz);
  // (the bed falls away out from the shore: x the line it is measured from, y and z where it is shallow and deep)
  float bed = clamp((uShore.x - at.y - uShore.y) / (uShore.z - uShore.y), 0., 1.);
  vec3 colour = mix(uShallow, uDeep, bed * bed * (3. - 2. * bed));
  vec2 drift = vec2(uTime * .012, uTime * .007);
  float a = texture2D(uNoise, at / 46. + drift).r, b = texture2D(uNoise, at / 31. - drift * 1.3 + .37).g;
  float band = a * .6 + b * .4;
  float w = max(fwidth(band) * 1.2, 1e-4);
  float streak = smoothstep(.58 - w, .58 + w, band) * (1. - smoothstep(200., 500., range));
  colour = mix(colour, mix(colour, uFoam, .35), streak);
  float c = texture2D(uNoise, at / 9. + drift * 4.).b, e = texture2D(uNoise, at / 7. - drift * 5. + .61).r;
  float glint = smoothstep(.71, .74, c * e + .42 * c) * (1. - smoothstep(60., 260., range));
  colour = mix(colour, uFoam, glint * .5);
  gl_FragColor = vec4(colour, 1.);
  #include <colorspace_fragment>
  // (the level's own haze is the horizon it fades to, so it is mixed in as the haze is: after the screen's curve)
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uHorizon, smoothstep(60., uReach, range));
}
`;

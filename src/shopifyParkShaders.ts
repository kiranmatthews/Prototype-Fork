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
#else
attribute vec3 _uber_color;
attribute vec4 _uber_emissive;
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
uniform vec3 uScreenB;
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

// One look of the level's table over the fragment: the archive's concrete, with whatever it carries.
vec3 pkSurface(int slot, vec3 P, vec3 N, vec2 uv, vec2 metres) {
  vec4 s0 = texelFetch(uSlots, ivec2(0, slot), 0), s1 = texelFetch(uSlots, ivec2(1, slot), 0);
  vec4 s2 = texelFetch(uSlots, ivec2(2, slot), 0), s3 = texelFetch(uSlots, ivec2(3, slot), 0);
  vec4 s4 = texelFetch(uSlots, ivec2(4, slot), 0), s5 = texelFetch(uSlots, ivec2(5, slot), 0);
  vec4 s6 = texelFetch(uSlots, ivec2(6, slot), 0), s7 = texelFetch(uSlots, ivec2(7, slot), 0);
  float flags = floor(s1.w + .5);
  float joints = mod(flags, 2.), grain = mod(floor(flags / 2.), 2.), stains = mod(floor(flags / 4.), 2.);
  float overlay = floor(s4.w + .5);
  if (overlay > 2.5) return pkRack(uv, s5.rgb, s6.rgb, s7.rgb);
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
// A sheet of the archive's words, white on black, a row each: SHOPIFY, BFCM, and a ticker's line of both.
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
#ifdef PARK_SCREEN
uniform vec4 uScreenGrid; // lights to a unit of the uvs, the screen's lowest and highest v, lights to a line of words
uniform float uScreenSpeed; // lights a second
uniform vec3 uScreenText;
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
  // A screen of lights running a line of the archive's words, as its tickers run theirs.
  vec2 cell = vUv * uScreenGrid.x, at = floor(cell);
  float led = 1. - smoothstep(.3, .47, length(fract(cell) - .5));
  float up = ((at.y + .5) / uScreenGrid.x - uScreenGrid.y) / max(uScreenGrid.z - uScreenGrid.y, 1e-4);
  float word = texture2D(uWords, vec2(fract((at.x + .5 - uTime * uScreenSpeed) / uScreenGrid.w), (2. + clamp(up, .02, .98)) / 3.)).r;
  albedo = uScreenA; emissive = led * mix(uScreenB * .45, uScreenText * 1.6, word);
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
  float around = atan(v.x, v.z) / (2. * PI) * 2. + ring * .47 + (alt ? uGlobeTime.z : -uGlobeTime.y);
  float line = clamp((fract(ringF) + .02) / 1.04, 0., 1.);
  float word = texture2D(uWords, vec2(fract(-around), ((alt ? 1. : 0.) + .04 + .92 * line) / 3.)).r;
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
  #include <colorspace_fragment>
  #include <fog_fragment>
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

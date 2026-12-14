// The screen passes of the archived Shopify skate build's picture, for the main
// game's renderer (shopifyToon.ts runs them).
//
// That build draws its world once, into three images at a time: the lit colour,
// a flat colour per surface (its "id"), and a few flags per pixel. An ink pass
// then finds the borders between ids and draws a line there, a bloom is laid
// over, and the picture is anti-aliased at the end. Its node shaders run on its
// own renderer only, so they are written again here in GLSL from the same
// numbers: its line width, wobble and fade, its tile test that lets most of the
// screen skip the search for a border, its bloom's taps and weights.

import {PARK_SHADOW_FADE} from './shopifyParkShaders';

export const SCREEN_VERTEX = /* glsl */`
precision highp float;
in vec3 position;
in vec2 uv;
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0., 1.);
}
`;

const INK_COMMON = /* glsl */`
precision highp float;
precision highp int;
precision highp sampler2D;
uniform vec4 uDepthCoeffs;
// How many of the level's metres make one of the archive's: its park is drawn larger here, the eye as much further
// off, and every length below is the archive's own.
uniform float uWorld;
// A surface no line is drawn on or against (the sea), and one that only takes a line where the depth breaks.
bool inkNone(vec4 e) { return e.r + e.b < .5 / 255. && e.g > 1. - .5 / 255.; }
bool inkDepthOnly(vec4 e) { return e.r + e.g < .5 / 255. && e.b > 1. - .5 / 255.; }
float inkFlags(vec4 info) { return floor(info.z * 16. + .5); }
// Character lines (6) with depth breaks (8) pick out the overlapping ribs.
const float RIB_FLAGS = 14.;
/** The archive's metres in front of the eye, from the depth image. */
float inkDepth(float stored) {
  float r = stored * 2. - 1.;
  return -(uDepthCoeffs.x * r + uDepthCoeffs.y) / (uDepthCoeffs.z * r + uDepthCoeffs.w) / uWorld;
}
// What a tile of four pixels by four may hold for no line to be near it: one surface, and (where leaves are drawn,
// whose lines follow depth) hardly any spread of depth.
const float INK_CREASE = 1.46 * .12, INK_CREASE_SLOPE = .06 * .4;
bool inkQuiet(vec4 tile) { return tile.x != -1. && tile.w - tile.z <= max(INK_CREASE, INK_CREASE_SLOPE * tile.z) * .999; }
`;

/** One texel per four pixels by four: the one surface they hold (or -1 for several, -2 for none that takes a line),
 * whether any is drawn with a steady or a character's line, and the nearest and farthest depth where leaves are. */
export const TILE_SUMMARY_FRAGMENT = INK_COMMON + /* glsl */`
uniform sampler2D tId;
uniform sampler2D tInfo;
uniform sampler2D tDepth;
uniform ivec2 uFull;
out vec4 outColor;
void main() {
  ivec2 corner = ivec2(gl_FragCoord.xy) * 4, last = uFull - 1;
  vec4 first = vec4(-1.);
  bool same = true;
  float steady = 0., leaves = 0.;
  for (int i = 0; i < 16; i++) {
    ivec2 at = min(corner + ivec2(i & 3, i >> 2), last);
    vec4 id = texelFetch(tId, at, 0);
    if (!inkNone(id)) {
      if (first.a < 0.) first = id;
      vec3 e = id.rgb - first.rgb;
      same = same && id.a > .5 && dot(e, e) == 0.;
    }
    float flags = inkFlags(texelFetch(tInfo, at, 0));
    if (flags == RIB_FLAGS) same = false; // A rib gap can be smaller than the foliage depth threshold.
    steady = max(steady, step(1.5, mod(flags, 8.)));
    leaves = max(leaves, step(7.5, flags));
  }
  float surface = first.a < 0. ? -2. : (same ? dot(floor(first.rgb * 255. + .5), vec3(65536., 256., 1.)) : -1.);
  float near = 1e30, far = 0.;
  if (leaves > .5) {
    float least = 1., most = 0.;
    for (int i = 0; i < 16; i++) {
      float stored = texelFetch(tDepth, min(corner + ivec2(i & 3, i >> 2), last), 0).r;
      least = min(least, stored); most = max(most, stored);
    }
    float a = inkDepth(least), b = inkDepth(most);
    near = min(a, b); far = max(a, b);
  }
  outColor = vec4(surface, steady, near, far);
}
`;

/** A tile and the eight round it: still one surface only if they all hold the same one. */
export const TILE_DILATE_FRAGMENT = /* glsl */`
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D tTiles;
uniform ivec2 uTiles;
out vec4 outColor;
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy), last = uTiles - 1;
  vec4 tile = texelFetch(tTiles, at, 0);
  float surface = tile.x, steady = tile.y, near = tile.z, far = tile.w;
  bool same = tile.x != -1.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    if (x == 0 && y == 0) continue;
    vec4 other = texelFetch(tTiles, clamp(at + ivec2(x, y), ivec2(0), last), 0);
    surface = surface == -2. ? other.x : surface;
    same = same && other.x != -1. && (other.x == -2. || other.x == surface);
    steady = max(steady, other.y); near = min(near, other.z); far = max(far, other.w);
  }
  outColor = vec4(same ? surface : -1., steady, near, far);
}
`;

/** The inked picture with its bloom over it: what the anti-aliasing is given. */
export const INK_FRAGMENT = INK_COMMON + /* glsl */`
uniform sampler2D tColor;
uniform sampler2D tBloom;
uniform sampler2D tId;
uniform sampler2D tInfo;
uniform sampler2D tDepth;
uniform sampler2D tTiles0;
uniform sampler2D tTiles1;
uniform ivec2 uFull;
uniform vec2 uTanHalf;
uniform mat4 uCamWorld;
uniform float uWidth;
uniform float uFloor;
uniform float uWobble;
uniform float uReachMax;
uniform float uTiled;
uniform vec2 uFade;
in vec2 vUv;
out vec4 outColor;

// A line thins with distance from this many metres out, and its width and place wander by a noise fixed in the world.
const float INK_NEAR = 5.2, INK_SPREAD = 1.57, INK_WIDTH_NOISE = .57, INK_NOISE_SCALE = 1.95, INK_CHARACTER = .8;
// How far apart in depth two surfaces of the depth-only kind must be for a line: more, the flatter the eye looks.
const float INK_DEPTH_STEP = .03, INK_DEPTH_GRAZE = .15;
const vec2 INK_ROUND[8] = vec2[8](vec2(1., 0.), vec2(-1., 0.), vec2(0., 1.), vec2(0., -1.),
  vec2(.70710678, .70710678), vec2(-.70710678, .70710678), vec2(.70710678, -.70710678), vec2(-.70710678, -.70710678));

float inkNoise(vec3 e) {
  vec3 cell = floor(e), n = fract(e);
  vec3 r = n * n * (3. - 2. * n);
  float i = dot(cell, vec3(1., 57., 113.));
  vec4 a = fract(sin(vec4(i, i + 1., i + 57., i + 58.)) * 43758.5453);
  vec4 b = fract(sin(vec4(i + 113., i + 114., i + 170., i + 171.)) * 43758.5453);
  vec4 o = mix(a, b, r.z);
  vec2 s = mix(o.xy, o.zw, r.y);
  return mix(s.x, s.y, r.x);
}
ivec2 inkPixel(vec2 at) { return clamp(ivec2(floor(at)), ivec2(0), uFull - 1); }
float inkDepthAt(ivec2 at) { return inkDepth(texelFetch(tDepth, at, 0).r); }

// Whether any of eight pixels a radius away is another surface (or, among leaves, a step in depth).
bool inkBorder(vec2 at, float radius, vec4 id, vec4 info, float depth, bool depthOnly, bool crease, float tolerance) {
  for (int i = 0; i < 8; i++) {
    ivec2 there = inkPixel(at + INK_ROUND[i] * radius);
    vec4 other = texelFetch(tId, there, 0);
    bool otherDepthOnly = inkDepthOnly(other), otherNone = inkNone(other);
    bool differs = distance(other.rgb, id.rgb) > 0. && !otherNone;
    float otherDepth = 0.;
    if ((differs && (depthOnly || otherDepthOnly)) || crease) otherDepth = inkDepthAt(there);
    bool edge = differs && !((depthOnly || otherDepthOnly) && abs(otherDepth - depth) < min(otherDepth, depth) * tolerance);
    if (crease && !edge) {
      float least = inkFlags(info) == RIB_FLAGS ? .04 :
        max(1.46 * mix(.12, 1., info.x * info.x), INK_CREASE_SLOPE * min(otherDepth, depth));
      edge = inkFlags(texelFetch(tInfo, there, 0)) >= 7.5 && other.a > .5 && !otherDepthOnly && !otherNone
        && abs(otherDepth - depth) > least;
    }
    if (edge) return true;
  }
  return false;
}

float inkAlpha() {
  ivec2 pixel = ivec2(gl_FragCoord.xy), tile = pixel / 4;
  // Most of the screen is the inside of one surface: its tile says so, and nothing more is read.
  if (uTiled > .5 && uReachMax <= 4. && inkQuiet(texelFetch(tTiles0, tile, 0))) return 0.;
  if (uTiled > .5 && uReachMax > 4. && uReachMax <= 8. && inkQuiet(texelFetch(tTiles1, tile, 0))) return 0.;
  if (inkNone(texelFetch(tId, pixel, 0))) return 0.;
  vec2 ndc = vUv * 2. - 1.;
  vec3 ray = vec3(ndc * uTanHalf, 1.);
  float range = inkDepthAt(pixel) * length(ray);
  float thin = clamp(INK_NEAR / max(range, .001), 0., 1.);
  float width = max(uWidth * thin, uFloor);
  float reach = max(width * INK_SPREAD, 1.) + 1.;
  float reachWobbled = reach + uWobble * thin;
  vec4 around = vec4(-1., 1., 0., 0.);
  if (uTiled > .5 && reachWobbled <= 4.) around = texelFetch(tTiles0, tile, 0);
  if (uTiled > .5 && reachWobbled > 4. && reachWobbled <= 8. && uReachMax > 4.) around = texelFetch(tTiles1, tile, 0);
  if (inkQuiet(around)) return 0.;
  // A character's line is steady and a little thinner, and so is any line that touches one.
  float steady = 0., character = 0.;
  if (around.y > .5) {
    float flags = inkFlags(texelFetch(tInfo, pixel, 0));
    steady = step(.5, mod(floor(flags / 2.), 2.)); character = step(.5, mod(floor(flags / 4.), 2.));
    for (int i = 0; i < 16; i++) {
      float other = inkFlags(texelFetch(tInfo, inkPixel(gl_FragCoord.xy + INK_ROUND[i & 7] * (reach * (i < 8 ? .5 : 1.))), 0));
      steady = max(steady, step(.5, mod(floor(other / 2.), 2.))); character = max(character, step(.5, mod(floor(other / 4.), 2.)));
    }
  }
  vec2 wander = vec2(0.);
  float swell = 1.;
  if (steady < .5) {
    vec3 seen = vec3(ndc * uTanHalf, -1.) * (min(range, 5000.) / length(ray));
    // (the place in the world, back in the archive's metres and the hand of its axes)
    vec3 world = (uCamWorld * vec4(seen * uWorld, 1.)).xyz * vec3(1., 1., -1.) / uWorld * INK_NOISE_SCALE;
    swell = 1. + (inkNoise(world * .6 + 41.7) - .5) * 2. * INK_WIDTH_NOISE;
    wander = (vec2(inkNoise(world), inkNoise(world + 17.3)) - .5) * 2. * uWobble * thin;
  }
  vec2 at = gl_FragCoord.xy + wander;
  ivec2 here = inkPixel(at);
  vec4 id = texelFetch(tId, here, 0), info = texelFetch(tInfo, here, 0);
  if (inkNone(id)) return 0.;
  float depth = inkDepthAt(here);
  bool depthOnly = inkDepthOnly(id);
  bool crease = inkFlags(info) >= 7.5 && id.a > .5 && !depthOnly;
  float drawn = width * swell * (character > .5 ? INK_CHARACTER : 1.);
  float radius = max(drawn, 1.);
  float steep = abs((uCamWorld * vec4(normalize(ray * vec3(1., 1., -1.)), 0.)).y);
  float tolerance = INK_DEPTH_STEP * max(INK_DEPTH_GRAZE / max(steep, INK_DEPTH_GRAZE / 15.), 1.);
  if (!inkBorder(at, radius, id, info, depth, depthOnly, crease, tolerance)) return 0.;
  float cover = clamp(radius * .25 + .5, 0., 1.);
  if (radius > 1.) {
    float inner = max(radius * .5, 1.);
    if (inkBorder(at, inner, id, info, depth, depthOnly, crease, tolerance))
      cover = max(cover, clamp(radius - max(inner - radius * .25, 0.) + .5, 0., 1.));
  }
  return cover * clamp(drawn / radius, 0., 1.) * (1. - clamp((range - uFade.x) / (uFade.y - uFade.x), 0., 1.));
}

// The archive anti-aliases the picture as a screen takes it, not as light adds up: it leaves here on that curve.
vec3 toDisplay(vec3 v) {
  v = clamp(v, 0., 1.);
  return mix(pow(v, vec3(.41666)) * 1.055 - vec3(.055), v * 12.92, vec3(lessThanEqual(v, vec3(.0031308))));
}
// The archive's grade, on the picture as a screen takes it (its VirtualShadows chunk, bm with pm): the faintest tint,
// a little less contrast and a third again of saturation.
vec3 grade(vec3 v) {
  vec3 r = (v * vec3(.998, .992, 1.002) - .5) * .93 + .5;
  return clamp(mix(vec3(dot(r, vec3(.2126, .7152, .0722))), r, 1.35), 0., 1.);
}
void main() {
  vec3 colour = texelFetch(tColor, ivec2(gl_FragCoord.xy), 0).rgb;
  if (any(isnan(colour)) || any(isinf(colour))) colour = vec3(0.);
  vec3 inked = max(colour, 0.) * (1. - inkAlpha());
  vec3 bloom = texture(tBloom, vUv).rgb * 1.1;
  outColor = vec4(grade(toDisplay(inked + bloom - min(inked * bloom, 1.))), 1.);
}
`;

const BLOOM_HEAD = /* glsl */`
precision highp float;
precision highp sampler2D;
uniform sampler2D tSource;
in vec2 vUv;
out vec4 outColor;
float inside(vec2 at) { return step(0., at.x) * step(at.x, 1.) * step(0., at.y) * step(at.y, 1.); }
`;

/** The picture to a quarter of its size each way, keeping only what is bright. */
export const BLOOM_FIRST_FRAGMENT = BLOOM_HEAD + /* glsl */`
vec4 bright(vec2 offset, vec2 texel) {
  vec2 at = vUv + offset * texel;
  vec4 e = texture(tSource, at);
  if (any(isnan(e)) || any(isinf(e))) e = vec4(0.);
  return e * smoothstep(.7, 1.7, dot(e.rgb, vec3(.2126729, .7151522, .072175))) * inside(at) * .25;
}
void main() {
  vec2 texel = 1. / vec2(textureSize(tSource, 0));
  outColor = bright(vec2(-1., 1.), texel) + bright(vec2(1., 1.), texel) + bright(vec2(-1., -1.), texel) + bright(vec2(1., -1.), texel);
}
`;

/** Each further halving: thirteen taps. */
export const BLOOM_DOWN_FRAGMENT = BLOOM_HEAD + /* glsl */`
vec4 tap(vec2 offset, vec2 texel, float weight) {
  vec2 at = vUv + offset * texel;
  return texture(tSource, at) * (inside(at) * weight);
}
void main() {
  vec2 texel = 1. / vec2(textureSize(tSource, 0));
  vec4 sum = texture(tSource, vUv) * .05556;
  sum += tap(vec2(-1., 1.), texel, .125) + tap(vec2(1., 1.), texel, .125) + tap(vec2(-1., -1.), texel, .125) + tap(vec2(1., -1.), texel, .125);
  sum += tap(vec2(-2., 2.), texel, .05556) + tap(vec2(0., 2.), texel, .05556) + tap(vec2(2., 2.), texel, .05556)
    + tap(vec2(-2., 0.), texel, .05556) + tap(vec2(2., 0.), texel, .05556)
    + tap(vec2(-2., -2.), texel, .05556) + tap(vec2(0., -2.), texel, .05556) + tap(vec2(2., -2.), texel, .05556);
  outColor = sum;
}
`;

/** Back up a size: the smaller image spread by four taps, over the one of this size from the way down. */
export const BLOOM_UP_FRAGMENT = BLOOM_HEAD + /* glsl */`
uniform sampler2D tSupport;
void main() {
  vec2 texel = 1. / vec2(textureSize(tSource, 0));
  vec4 spread = (texture(tSource, vUv + vec2(-.5, .5) * texel) + texture(tSource, vUv + vec2(.5, .5) * texel)
    + texture(tSource, vUv + vec2(-.5, -.5) * texel) + texture(tSource, vUv + vec2(.5, -.5) * texel)) * .25;
  outColor = mix(texture(tSupport, vUv), spread, .7);
}
`;

/** The anti-aliased picture as light again, where the last pass hands it on to the game's own screen effects. */
export const LINEAR_TAIL = /* glsl */`
vec3 toLight(vec3 v) {
  v = clamp(v, 0., 1.);
  return mix(pow(v * .9478672986 + vec3(.0521327014), vec3(2.4)), v * .0773993808, vec3(lessThanEqual(v, vec3(.04045))));
}
void main() {
  smaaMain();
  outColor = vec4(toLight(outColor.rgb), 1.);
}
`;

// The archive's light on a material of the main game's own (its rider): full colour in the sun, one cool tone out of
// it, and the surface's id and line flags beside the colour.
export const TOON_PARS = /* glsl */`
uniform float shopifyInkIndex;
uniform float shopifyInkFlags;
uniform float shopifyShadowed;
#ifdef SHOPIFY_TORSO
uniform vec3 shopifyBoneColor;
#endif
flat varying float vShopifyPart;
layout(location = 1) out highp vec4 shopifyInkId;
layout(location = 2) out highp vec4 shopifyInkInfo;
// A colour apart from its neighbours' for each number: hues a golden ratio apart, every other one darker.
vec3 shopifySurface(float n) {
  float t = floor(n + .5);
  float hue = fract(t * .61803398875);
  vec3 full = clamp(abs(fract(vec3(hue) + vec3(1., 2. / 3., 1. / 3.)) * 6. - 3.) - 1., 0., 1.);
  return mix(vec3(1.), full, .85) * (mod(t, 2.) < .5 ? 1. : .55);
}
vec3 shopifyToon(vec3 albedo, float facing, float shadow) {
  float soft = max(fwidth(facing) * .5, 1e-4);
  #ifdef SHOPIFY_SKULL
    // The orange eyes and dark sockets have very little blue. Lift the
    // ivory midtones more than those details.
    albedo = mix(albedo, sqrt(albedo), .55 * smoothstep(.02, .25, albedo.b)) * 1.18;
  #endif
  #ifdef SHOPIFY_RIDER
    soft = max(soft, .08);
  #endif
  float lit = smoothstep(.18 - soft, .18 + soft, facing) * shadow;
  vec3 cool = albedo * vec3(.3277781, .3915725, .6866853);
  cool = max(mix(vec3(dot(cool, vec3(.2126, .7152, .0722))), cool, 1.15), vec3(0.));
  #ifdef SHOPIFY_RIDER
    cool = mix(cool, albedo, .27);
  #endif
  return mix(cool, albedo, lit);
}
`;

export const TOON_LIGHT = /* glsl */`
{
  float toonFacing = 1., toonShadow = 1.;
  #if NUM_DIR_LIGHTS > 0
  toonFacing = dot(nonPerturbedNormal, directionalLights[ 0 ].direction);
  #endif
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  // (a face the sun does not reach anyway never reads the map, and a shadow thins out over the last of its box)
  if (receiveShadow && shopifyShadowed > .5 && toonFacing + max(fwidth(toonFacing) * .5, 1e-4) > .18) {
    DirectionalLightShadow toonLight = directionalLightShadows[ 0 ];
    vec4 toonAt = vDirectionalShadowCoord[ 0 ];
    vec2 toonInside = min(toonAt.xy / toonAt.w, 1. - toonAt.xy / toonAt.w);
    toonShadow = mix(1., getShadow(directionalShadowMap[ 0 ], toonLight.shadowMapSize, toonLight.shadowIntensity, toonLight.shadowBias,
      toonLight.shadowRadius, toonAt), clamp(min(toonInside.x, toonInside.y) / ${PARK_SHADOW_FADE}, 0., 1.));
  }
  #endif
  float ink = shopifyInkFlags;
  #ifdef SHOPIFY_TORSO
    if (vShopifyPart > .5) {
      diffuseColor.rgb = shopifyBoneColor;
      ink += 8.; // Depth breaks where a rib hides another on the same connected piece.
    }
  #endif
  outgoingLight = shopifyToon(diffuseColor.rgb, toonFacing, toonShadow) + totalEmissiveRadiance;
  shopifyInkId = vec4(shopifySurface(shopifyInkIndex + vShopifyPart), 1.);
  shopifyInkInfo = vec4(.5, .5, ink / 16., 1.);
}
`;

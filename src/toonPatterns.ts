import { PARK_FRAGMENT } from './shopifyParkShaders';

// PATTERNS OF OUR OWN, for paint on the ground and for cloth, in the toon parks' light.
//
// They come from beaten bark cloth, carved wood and woven mats: rows of teeth, turtle shell, swells, lozenges, a mat's
// weave, a flower. Each is drawn from its own cells by the shader, at any size and on any curve, so nothing repeats as a
// picture would and nothing is loaded.

export const TOON_PATTERNS = ['teeth', 'shell', 'swell', 'surf', 'rays', 'lozenge', 'weave', 'stripes', 'flowers', 'arrows', 'mosaic', 'masonry'] as const;
export type ToonPattern = typeof TOON_PATTERNS[number];

/** `tkPatternIn(kind, p, w)`: at a point `p` in cells, a pixel being `w` cells wide: how much of it is the figure's colour
 * rather than the ground's, how much of it is the accent's over that, and how much lighter or darker its piece is. */
export const TOON_PATTERN_GLSL = /* glsl */`
float tkCover(float d, float w) { return clamp(d / max(w, 1e-5) + .5, 0., 1.); }   // (d: how far inside)
float tkHash(vec2 e) { vec3 r = fract(vec3(e.xyx) * .1031); r += dot(r, r.yzx + 33.33); return fract((r.x + r.y) * r.z); }
vec3 tkPatternIn(float kind, vec2 p, float w) {
  vec3 o = vec3(0.), mean = vec3(.5, 0., 0.);
  if (kind < .5) {          // teeth: rows of points standing on their bases, every other row half a tooth along
    float row = floor(p.y), y = p.y - row, x = abs(fract(p.x + mod(row, 2.) * .5) - .5) * 2.;
    o.x = tkCover(min((.97 - y - x) / 2.236, y - .05), w); mean = vec3(.45, 0., 0.);
  } else if (kind < 1.5) {  // shell: a turtle's scutes, a ring in each
    const vec2 s = vec2(1., 1.7320508); vec2 a = mod(p, s) - s * .5, b = mod(p + s * .5, s) - s * .5; bool first = dot(a, a) < dot(b, b); vec2 g = first ? a : b, q = abs(g);
    float r = .5 - max(q.x, dot(q, vec2(.5, .8660254)));
    o = vec3(tkCover(r - .05, w), tkCover(r - .17, w) * (1. - tkCover(r - .225, w)), (tkHash(floor((p - g) * 2. + .5)) - .5) * .14); mean = vec3(.81, .16, 0.);
  } else if (kind < 2.5) {  // swell: rows of overlapping scallops, a ring and a heart in each
    for (int k = 1; k >= 0; k--) {
      float row = floor(p.y * 2.) + float(k); vec2 q = vec2(p.x + mod(row, 2.) * .5, p.y - row * .5); q.x = fract(q.x) - .5;
      float r = length(q); if (r < .5 && q.y > 0.) o = vec3(tkCover(.5 - r, w) * (1. - tkCover(.41 - r, w)) + tkCover(.32 - r, w) * (1. - tkCover(.23 - r, w)), tkCover(.12 - r, w), 0.);
    }
    mean = vec3(.42, .08, 0.);
  } else if (kind < 3.5) {  // surf: wavy stripes, a thin line riding on each
    float y = fract(p.y + .16 * sin(p.x * 6.2831853)) - .5; o = vec3(tkCover((.25 - abs(y)) * .8, w), tkCover((.035 - abs(y - .35)) * .8, w), 0.); mean = vec3(.5, .07, 0.);
  } else if (kind < 4.5) {  // rays: a sun in each cell
    vec2 q = fract(p) - .5; float r = length(q), ray = (abs(fract(atan(q.y, q.x) / 6.2831853 * 12.) - .5) - .25) * r * 6.2831853 / 12.;
    o = vec3(tkCover(min(ray, min(r - .22, .46 - r)), w), tkCover(.17 - r, w), 0.); mean = vec3(.25, .09, 0.);
  } else if (kind < 5.5) {  // lozenge: one inside another
    vec2 q = abs(fract(p) - .5); float r = (.5 - q.x - q.y) * .7071; o = vec3(tkCover(r - .03, w), tkCover(r - .15, w) * (1. - tkCover(r - .25, w)), 0.); mean = vec3(.42, .11, 0.);
  } else if (kind < 6.5) {  // weave: three strands over, three under
    vec2 c = floor(p), f = p - c; bool across = mod(c.x + c.y, 2.) < .5; vec2 g = across ? f : f.yx;
    float gap = min((.5 - abs(fract(g.y * 3.) - .5)) / 3., min(g.x, 1. - g.x)); o = vec3(across ? 1. : 0., 1. - tkCover(gap - .022, w), (tkHash(c * 3. + floor(g.y * 3.)) - .5) * .12); mean = vec3(.5, .14, 0.);
  } else if (kind < 7.5) {  // stripes
    o.x = tkCover(.25 - abs(fract(p.x) - .5), w);
  } else if (kind < 8.5) {  // flowers: five petals, every other row half a cell along
    float row = floor(p.y); vec2 q = vec2(fract(p.x + mod(row, 2.) * .5) - .5, p.y - row - .5); float r = length(q), a = atan(q.x, q.y);
    o = vec3(tkCover(.29 + .12 * cos(a * 5.) - r, w) * tkCover(abs(sin(a * 2.5)) * r - .008, w), tkCover(.085 - r, w), 0.); mean = vec3(.27, .02, 0.);
  } else if (kind < 9.5) {  // arrows: chevrons that point up the surface
    o.x = tkCover((.25 - abs(fract(p.y + abs(fract(p.x) - .5)) - .5)) * .7071, w);
  } else if (kind < 10.5) { // mosaic: squares cut corner to corner, a colour to each half
    vec2 c = floor(p), f = p - c; bool turned = tkHash(c + 7.) > .5; float side = turned ? step(1., f.x + f.y) : step(f.x, f.y), h = tkHash(c * 2. + side + .5);
    o = vec3(step(.36, h), step(.72, h), (fract(h * 17.) - .5) * .16); mean = vec3(.64, .28, 0.);
  } else {                  // masonry: courses of stones of many lengths
    float row = floor(p.y), x = p.x * .5 + tkHash(vec2(row, 3.)) * 7., c = floor(x), left = c + (tkHash(vec2(c, row)) - .5) * .5, right = c + 1. + (tkHash(vec2(c + 1., row)) - .5) * .5;
    if (x < left) { c -= 1.; right = left; left = c + (tkHash(vec2(c, row)) - .5) * .5; } else if (x > right) { c += 1.; left = right; right = c + 1. + (tkHash(vec2(c + 1., row)) - .5) * .5; }
    float y = p.y - row; o = vec3(tkCover(min(min(x - left, right - x) * 2., min(y, 1. - y)) - .045, w), 0., (tkHash(vec2(c * 3.1, row * 1.7)) - .5) * .26); mean = vec3(.86, 0., 0.);
  }
  return mix(o, mean, smoothstep(.22, .55, w));   // (cells near a pixel wide settle to their mean)
}
`;

const HOOK = 'if (overlay > 1.5) v = pkChevron(v, lum, uv, s5, s6, s7);', BEFORE = "// One look of the level's table over the fragment";
const PRINT = 'vec4 print = mix(texture2D(uDecal, vUv), vec4(1., 1., 1., texture2D(uDecalMask, vUv).r), vMask);';
/** The parks' surface shader with these patterns as further things a look may have painted on it (a look's `pattern`), and
 * pictures read from a sheet that holds its colours times their alpha (toonScenery.ts). */
export const TOON_FRAGMENT = PARK_FRAGMENT
  .replace(BEFORE, `${TOON_PATTERN_GLSL}
// (run.x: metres a second the pattern moves up the surface; run.y: how much light of its own it has)
vec3 tkPaint(vec3 base, float lum, vec2 at, vec4 a, vec4 b, vec4 c, vec2 run, float kind) {
  vec2 p = (at - vec2(0., uTime * run.x)) / b.w * vec2(1., a.w); float w = max(max(length(dFdx(p)), length(dFdy(p))), 1e-6);
  vec3 o = tkPatternIn(kind, p, w), v = mix(mix(b.rgb, a.rgb, o.x), c.rgb, o.y) * (1. + o.z);
  pkGlow = v * run.y;
  return mix(base, v * mix(1., lum / .57, .45), .97);
}
${BEFORE}`)
  .replace(PRINT, `vec4 print = texture2D(uDecal, vUv); print.rgb /= max(print.a, 1e-4);
  print.rgb = mix(pow((print.rgb + .055) / 1.055, vec3(2.4)), print.rgb / 12.92, vec3(lessThanEqual(print.rgb, vec3(.04045))));`)
  .replace(HOOK, `if (overlay > 9.5) v = tkPaint(v, lum, d, s5, s6, s7, s2.xy, overlay - 10.);\n  else ${HOOK}`);
/** (for checks) Whether the surface shader still has the places this puts its own in. */
export const toonPatternsFit = (): boolean => [HOOK, BEFORE, PRINT].every(place => PARK_FRAGMENT.split(place).length === 2);

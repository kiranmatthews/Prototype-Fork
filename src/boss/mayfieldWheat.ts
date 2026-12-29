import * as THREE from 'three';
import { clamp, Dice, lerp, smooth } from './gorgonKit';
import { NOISE_GLSL, type MayfieldSky } from './mayfieldSky';

// THE GROUND AT MAYFIELD, AND WHAT GROWS ON IT. One road, dead straight and dead level; a verge; and wheat, up to a man's waist, with
// the wind going over it. All of it is drawn by where it is in the world, and nothing of it is ever moved: what is here goes along
// with the lens a few whole rows at a time, and every ear that comes up again at the same place is the same ear.
//
// The wheat is two things: a mat, which is what a field looks like from further off than you can count, and the ears that stand up
// out of it, which is what it looks like from the road. What walks through it, or sweeps low over it, lays it down, and it stays down.

/** The tarmac is level to here, and the wheat begins here (m from the middle of the road). */
export const TARMAC = 6.6, WHEAT = 7.9;
/** The first ridge of the pumpkin patch, and from each to the next. */
export const FIRST_RIDGE = 9, RIDGES = 2.2;
/** Metres along the road from one row of ears to the next, and from ear to ear in it. */
const GAP = .96, PITCH = .2;
/** The land rises on both sides of the road, out past the first hedge: it all runs down to where the road goes. */
export function rise(x: number, z: number): number {
  const ax = Math.abs(x), k = smooth((ax - 46) / 254); return k * (13 + 4.5 * Math.sin(z * .0091 + Math.sign(x) * 1.3) + 3 * Math.sin(z * .021 + ax * .017));
}
/** Hedges cross the land every so many metres, the first of them so far down the road. */
export const FIELD = 224, FIRST_HEDGE = -150;
export const YARDS = 10;
/** A place where no wheat stands: the middle of it, and how far it goes each way. `of`: 0 stubble, 1 trodden earth, 2 a cut swathe. */
export interface Yard { x: number; z: number; hx: number; hz: number; of: 0 | 1 | 2 }

const lin = (hex: number): string => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };

const LAND_GLSL = /* glsl */`${NOISE_GLSL}
  uniform float uTime, uBlown, uGusty, uOut, uBare; uniform vec2 uPatch; uniform vec3 uLens, uPole, uGold, uShade, uSheen; uniform vec4 uYard[${YARDS}]; uniform float uYardOf[${YARDS}]; uniform sampler2D uMarks;
  // The way the wind goes: along the road with him, and across it.
  const vec2 WAY = vec2(.3219, -.9468);
  float rise(vec2 p){ float ax = abs(p.x), k = smoothstep(46., 300., ax); return k * (13. + 4.5 * sin(p.y * .0091 + sign(p.x) * 1.3) + 3. * sin(p.y * .021 + ax * .017)); }
  // 0 in a lull, 1 as a gust goes over: long across the wind, and short along it.
  float gust(vec2 p){ vec2 q = vec2(dot(p, WAY) - uBlown, dot(p, vec2(-WAY.y, WAY.x)));
    float broad = n1(vec2(q.x / 30. + .9 * n1(vec2(q.y / 36., q.x / 90.)), q.y / 74.)), quick = n1(vec2(q.x / 10.5 + 7., q.y / 17.)); return smoothstep(.34, .66, broad * .74 + quick * .26); }
  float patchOf(vec2 p){ return (1. - smoothstep(26.4, 27., abs(p.x))) * step(p.y, uPatch.x) * step(uPatch.y, p.y); }
  // Which yard, and how far into it (m, + inside).
  vec2 yardOf(vec2 p){ vec2 best = vec2(-9., 0.); for (int i = 0; i < ${YARDS}; i++) { vec2 q = uYard[i].zw - abs(p - uYard[i].xy); float d = min(q.x, q.y); if (d > best.x) best = vec2(d, uYardOf[i]); } return best; }
  // How far from the hedge, or the fence, that crosses the road next to here (m).
  float hedgeAt(float z){ float q = (z - (${FIRST_HEDGE.toFixed(1)})) / ${(FIELD / 2).toFixed(1)}; return abs(q - floor(q + .5)) * ${(FIELD / 2).toFixed(1)}; }
  float bare(vec2 p){ vec2 q = (p - uPole.xz) * vec2(1., .8); return length(q) + .7 * (n1(p * .9) - .5); }
  // How much wheat stands here: none where there is a road, a yard, a rut, a pumpkin, or his pole.
  float wheat(vec2 p){ float ax = abs(p.x), w = smoothstep(${(WHEAT - .25).toFixed(2)}, ${WHEAT.toFixed(2)}, ax); if (ax < 66.) { float rut = abs(mod(ax - 5.9, 24.) - 12.); w *= smoothstep(.10, .26, abs(rut - .92)); }
    w *= smoothstep(.35, -.25, yardOf(p).x + .8 * (n1(p * .7) - .5)); return w * (1. - patchOf(p)) * mix(1., smoothstep(5.4, 6.4, bare(p)), uBare) * smoothstep(1.1, 1.7, hedgeAt(p.y)); }
  // What has been laid down: how flat, and which way.
  vec3 laid(vec2 p, float ahead){ if (abs(p.x) > 15.6 || ahead > 52.) return vec3(0.); vec4 m = texture2D(uMarks, vec2(p.x / 32. + .5, p.y / 64.)); return vec3(m.x, (m.yz * 255. - 128.) / 127.); }
  // 1 where the ears leave off and the mat has to do for them.
  float mat_(float ahead, float ax){ return max(smoothstep(60., 106., ahead), smoothstep(-7., -1., ax - (ahead * uOut + 3.))); }
  vec3 blown(vec3 c, float g){ float k = clamp(uGusty * 1.15, .3, 1.15); return mix(c * mix(1. - .27 * k, 1. + .10 * k, g), uSheen, .50 * k * g * g * g); }`;

const PROFILE = /* glsl */`
  // The lie of it across the road: tarmac, a crumbled edge, a verge, and a low bank up to the field.
  float bank(float ax){ return ax < ${(TARMAC + .01).toFixed(2)} ? 0. : ax < 6.8 ? mix(0., -.04, (ax - 6.6) / .2) : ax < 7.1 ? -.04 : ax < 7.6 ? mix(-.04, .15, (ax - 7.1) / .5) : ax < 7.9 ? mix(.15, .12, (ax - 7.6) / .3) : .12; }`;

/** What the lens sees of the ground, one sheet: it goes along with the lens, sixteen metres at a time. */
function sheetGeometry(): THREE.BufferGeometry {
  const half = [0, 6.6, 6.8, 7.1, 7.6, 7.75, 7.9, 8.6, 9.4, 10.3, 11.3, 12.5, 14, 16.5, 20.5, 26.4, 27, 34, 46, 66, 90, 122, 165, 225, 310, 540], xs = [...half.slice(1).reverse().map(x => -x), ...half], zs: number[] = [];
  for (let z = 16; z > -48; z -= 1) zs.push(z); for (let z = -48; z > -112; z -= 4) zs.push(z); for (let z = -112; z > -240; z -= 8) zs.push(z); for (let z = -240; z >= -832; z -= 16) zs.push(z);
  const p: number[] = [], index: number[] = [], w = xs.length; for (const z of zs) for (const x of xs) p.push(x, 0, z);
  for (let j = 0; j + 1 < zs.length; j++) for (let i = 0; i + 1 < w; i++) {
    // (near by, only as far out as it is seen)
    if (Math.min(Math.abs(xs[i]), Math.abs(xs[i + 1])) > 26 + Math.max(0, 16 - zs[j + 1]) * 1.7) continue;
    const a = j * w + i, b = a + w; index.push(a, a + 1, b, a + 1, b + 1, b);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(index); return g;
}

export interface LandUniforms { [name: string]: THREE.IUniform }
type Shader = Parameters<THREE.Material['onBeforeCompile']>[0];
/** A plain matt material of the game's own (its lamps, its shadows, its haze), told where it is and what colour. */
function lambert(u: LandUniforms, name: string, vertex: { head: string; normal: string; at: string }, fragment: { head: string; color: string }): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff }); m.name = name;
  m.onBeforeCompile = (s: Shader) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${vertex.head}`).replace('#include <beginnormal_vertex>', vertex.normal).replace('#include <begin_vertex>', vertex.at);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${fragment.head}`).replace('#include <color_fragment>', `#include <color_fragment>\n${fragment.color}`);
  };
  m.customProgramCacheKey = () => name; return m;
}

const sheetMaterial = (u: LandUniforms): THREE.MeshLambertMaterial => lambert(u, 'Mayfield ground', {
  head: `${LAND_GLSL}${PROFILE}\nvarying vec3 vAt;`,
  normal: /* glsl */`
    vec3 at = (modelMatrix * vec4(position, 1.)).xyz; float ax = abs(at.x), ahead = uLens.z - at.z, h = rise(at.xz);
    vec3 objectNormal = ax < 46. ? vec3(0., 1., 0.) : normalize(vec3((h - rise(at.xz + vec2(3., 0.))) / 3., 1., (h - rise(at.xz + vec2(0., 3.))) / 3.));
    at.y = bank(ax) + h + wheat(at.xz) * mix(.40, .76, mat_(ahead, ax)) * (1. - .82 * laid(at.xz, ahead).x); vAt = at;`,
  at: 'vec3 transformed = vec3(position.x, at.y, position.z);',
}, {
  head: /* glsl */`${LAND_GLSL}
    varying vec3 vAt;
    const vec3 ROAD = ${lin(0x8f8b82)}, DUST = ${lin(0xd2bf98)}, BANK = ${lin(0xb09058)}, SOIL = ${lin(0x6d5140)}, RIDGE = ${lin(0x92704f)}, VINE = ${lin(0x74602f)}, STUBBLE = ${lin(0xe2c988)}, EARTH = ${lin(0xb59d78)}, PLOUGH = ${lin(0x80604a)}, FALLOW = ${lin(0xa08a52)}, BARLEY = ${lin(0xe6cf94)}, DEAD = ${lin(0xcab795)};
    // A stroke so wide (m), d off the middle of it, with w metres to a pixel: it thins out with distance, and never flickers.
    float stroke(float d, float wide, float w){ return clamp((wide - d) / max(w, 1e-4) + .5, 0., 1.) * min(1., 2. * wide / max(w, 1e-4)); }
    vec3 road(vec2 p, vec2 w){
      float ax = abs(p.x), lane = step(0., p.x), L = 6.5, s = p.y / L + lane * .5, id = floor(s), f = (s - id) * L; vec3 c = ROAD * (.90 + .17 * h1(vec2(id, lane + 3.)));
      // Two pairs of wheels have gone down each side of it for years, and nobody's down the middle.
      float wob = .16 * (n1(vec2(lane * 9., p.y * .11)) - .5), t = min(abs(ax - 1.72 - wob), abs(ax - 3.62 - wob)); c *= 1. - .17 * smoothstep(.46, .10, t); c = mix(c, DUST * .86, .30 * exp(-p.x * p.x / .55) + .34 * smoothstep(5.3, 6.6, ax + .7 * (n1(p * vec2(1.3, .35)) - .5)));
      // The slabs of it, and the tar between them.
      c *= 1. - .50 * stroke(min(f, L - f), .055, w.y); c *= 1. - .34 * stroke(ax, .04, w.x);
      // Here and there one has been mended.
      float mended = step(.80, h1(vec2(id, lane + 9.))); vec2 q = abs(vec2(ax - 2.2 - 2. * h1(vec2(id, 5.)), f - 3.1)) - vec2(1.1, 1.7 * (.6 + .5 * h1(vec2(id, 7.)))); c *= 1. - .20 * mended * smoothstep(.03, -.03, max(q.x, q.y));
      // Straw, blown on to it off the fields.
      vec2 g = p / vec2(.62, .85), i = floor(g), o = g - i - .5; float k = h1(i + 17.), turn = k * 40.; o = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * o; float near_ = clamp(1.6 - w.y * 14., 0., 1.);
      c = mix(c, STUBBLE, .8 * near_ * step(.985 - .33 * smoothstep(2.6, 6.6, ax), h1(i + 3.)) * smoothstep(.06, .02, abs(o.y)) * smoothstep(.36, .28, abs(o.x))); return c; }
    vec3 ground(vec3 at, vec2 w){
      vec2 p = at.xz; float ax = abs(p.x), ahead = uLens.z - at.z, near_ = clamp(1.4 - w.y * 3., 0., 1.);
      if (ax < 6.52 + .22 * n1(p * vec2(2.1, 1.3)) && ax < ${TARMAC.toFixed(1)}) { vec3 c = road(p, w); float cross_ = hedgeAt(p.y); c = mix(c, DUST * .92, .55 * smoothstep(2.7, 1.9, cross_ + .8 * (n1(p * .8) - .5))); return mix(c, EARTH, .85 * uBare * smoothstep(4.4, 2.6, bare(p))); }
      vec3 c; float g = gust(p), mat = mat_(ahead, ax);
      // The verge, and the bank.
      vec3 side = mix(DUST, BANK, smoothstep(6.8, 7.7, ax + .5 * (n1(p * vec2(1.7, .8)) - .5))) * (.90 + .2 * n1(p * 2.2)); side *= 1. - .42 * smoothstep(7.4, 7.85, ax);
      // The mat: dark down between the ears; and from so far off that they are not drawn, what they come to all together.
      vec3 all_ = blown(mix(uShade, uGold, .80), g); all_ *= 1. + .10 * (n1(p / vec2(5., 1.6)) - .5) + .12 * (n1(p / vec2(38., 24.)) - .5);
      vec3 crop = mix(blown(uShade, g) * .88, all_, max(mat, smoothstep(14., 60., ahead)));
      // Laid over, it shines.
      vec3 l = laid(p, ahead); crop = mix(crop, mix(uGold, uSheen, .55) * (.88 + .24 * n1(p * vec2(9., 1.4))), l.x * .9);
      // Beyond the first hedge there are other people's fields.
      if (ax > 66.) { float row = ax < 150. ? 1. : ax < 280. ? 2. : 3., k = h1(vec2(floor((p.y - (${FIRST_HEDGE.toFixed(1)}) - row * 71.) / ${FIELD.toFixed(1)}) * 3. + row, step(0., p.x) * 5. + 2.));
        vec3 f = k < .30 ? all_ : k < .48 ? BARLEY * mix(.88, 1.06, g) : k < .66 ? STUBBLE * (.9 + .12 * step(.5, fract(ax / 9.))) : k < .82 ? PLOUGH * (.92 + .14 * step(.5, fract(ax / 5.))) : FALLOW; crop = f; }
      c = mix(side, crop, smoothstep(${(WHEAT - .2).toFixed(2)}, ${WHEAT.toFixed(2)}, ax));
      // Where none stands: stubble in its rows, a yard that has been walked on, a swathe with what was cut lying down the middle of it.
      if (ax > ${(WHEAT + .1).toFixed(1)} && ax < 66.) {
        vec2 y = yardOf(p); float in_ = smoothstep(-.35, .25, y.x + .8 * (n1(p * .7) - .5)); vec3 stub = STUBBLE * (.86 + .22 * mix(.5, step(.5, fract(p.x / .55)), near_)) * (.94 + .12 * n1(p * .33));
        vec3 yard = y.y > .5 && y.y < 1.5 ? EARTH * (.88 + .24 * n1(p * .5)) : y.y > 1.5 ? mix(stub, uGold, smoothstep(.8, .4, abs(fract(p.x / 6.) * 6. - 3.) + .5 * (n1(p * 1.3) - .5))) : stub; c = mix(c, yard, in_);
        float rut = abs(mod(ax - 5.9, 24.) - 12.); c = mix(c, mix(EARTH, uShade, .45), .8 * stroke(abs(rut - .92), .17, w.x) * (1. - in_)); }
      // The patch: earth thrown up in ridges down the length of it, and a vine along each.
      float pat = patchOf(p) * smoothstep(7.5, 8.1, ax); if (pat > 0.) {
        float r = (ax - ${FIRST_RIDGE.toFixed(1)}) / ${RIDGES.toFixed(1)}, lane = floor(r + .5), off = (r - lane) * ${RIDGES.toFixed(1)}, run = .34 * sin(p.y * .7 + lane * 2.1) + .16 * sin(p.y * 1.9 + lane * 5.); vec3 e = mix(SOIL, RIDGE, smoothstep(1., .25, abs(off))) * (.88 + .24 * n1(p * vec2(1.6, .9)));
        e = mix(e, VINE, .9 * stroke(abs(off - run), .10, w.x)); e = mix(e, VINE * (.8 + .6 * h1(floor(p * 2.6))), .75 * step(.60, n1(p * 1.15 + lane)) * smoothstep(1.05, .75, abs(off))); c = mix(c, e, pat); }
      // Round his pole nothing would ever grow.
      float b = bare(p); vec3 dead = DEAD * (.92 + .16 * n1(p * 1.1)); dead *= 1. - .22 * smoothstep(.05, .0, abs(n1(p * .8 + 4.) - .5)); c = mix(c, dead, uBare * smoothstep(6.4, 5., b));
      return c * (1. - .35 * smoothstep(1.4, .4, hedgeAt(p.y)) * smoothstep(9., 14., ax)); }`,
  color: /* glsl */`{ vec2 w = vec2(fwidth(vAt.x), fwidth(vAt.z)); diffuseColor.rgb = ground(vAt, w); }`,
});

/** Ears of wheat, `N` to a piece. `aSlot`: how many rows (or, along the edge, pieces) on from the first; how many pieces out; the side; and how far off it is still drawn (m). */
function pieces(N: number, stalks: boolean, slots: readonly number[]): THREE.InstancedBufferGeometry {
  const g = new THREE.InstancedBufferGeometry(), p: number[] = [], part: number[] = [], index: number[] = [];
  const quad = (i: number, kind: number, at: readonly (readonly [number, number])[]): void => { const o = p.length / 3; for (const [u, v] of at) { p.push(u, v, i); part.push(kind); } index.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); };
  for (let i = 0; i < N; i++) { if (stalks) quad(i, 1, [[-1, 0], [1, 0], [-.55, 1], [.55, 1]]); quad(i, 0, [[0, 0], [1, .40], [-1, .40], [0, 1]]); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1)); g.setIndex(index);
  g.setAttribute('aSlot', new THREE.InstancedBufferAttribute(new Float32Array(slots), 4)); g.instanceCount = slots.length / 4; return g;
}
/** Ears to a piece, stalks to a piece of the edge, and metres from stalk to stalk along it. */
const EARS = 20, STALKS = 16, ALONG = .15;
/** How far out there are ears, for every metre they are ahead: in most pictures, and in a very wide one. */
const OUT = [1.12, 1.5] as const;
const outTo = (ahead: number, much: number): number => Math.max(0, Math.ceil((ahead * much + 3 - WHEAT) / (EARS * PITCH)));
/** The first few pieces out from the road are kept apart: where there are pumpkins there is none of those. */
const FIRST_FEW = 4;
/** Rows across the field, as far out as the lens sees at that distance (`wide`: what only a very wide picture sees besides). Every other one leaves off half way, and every other of those further on. */
function rowSlots(from: number, to: number, wide: 0 | 1): number[] {
  const s: number[] = []; for (let r = 0; r * GAP < 119; r++) { const reach = r % 4 === 0 ? 104 : r % 4 === 2 ? 68 : 41, ahead = r * GAP; if (ahead > reach + 4) continue; for (let c = Math.max(from, wide ? outTo(ahead, OUT[0]) : 0); c < Math.min(to, outTo(ahead, OUT[wide])); c++) for (const side of [-1, 1]) s.push(r, c, side, reach); } return s;
}
/** ...and along the edge of the road, where they are seen from top to toe. */
function edgeSlots(): number[] { const s: number[] = []; for (let r = 0; r * STALKS * ALONG < 112; r++) for (const side of [-1, 1]) for (let line = 0; line < 3; line++) { const reach = line === 1 ? 104 : line ? 38 : 66; if (r * STALKS * ALONG < reach + 3) s.push(r, line, side, reach); } return s; }

const EAR_HEAD = (N: number): string => /* glsl */`${LAND_GLSL}${PROFILE}
  attribute vec4 aSlot; attribute float part; uniform float uRow, uPiece; varying vec3 vTone; varying vec2 vEar;
  vec4 h4(vec2 p){ return vec4(h1(p), h1(p + 19.7), h1(p + 47.3), h1(p + 83.1)); }
  const float N = ${N.toFixed(1)};`;
const EAR_NORMAL = (edge: boolean): string => /* glsl */`
    float side = aSlot.z, u = position.x, v = position.y; vec4 h; vec2 p; float show;
    ${edge ? `float n = (uPiece - aSlot.x) * N - position.z; h = h4(vec2(n, side * 3. + aSlot.y * 7.)); p = vec2(side * (${(WHEAT - .16).toFixed(2)} + aSlot.y * .20 + (h.x - .5) * .30), (n + (h.y - .5) * .8) * ${ALONG.toFixed(3)});`
    : `float n = uRow - aSlot.x, k = aSlot.y * N + position.z; h = h4(vec2(k * side, n)); p = vec2(side * (${(WHEAT + .22).toFixed(2)} + (k + .5 + (h.x - .5) * .95) * ${PITCH.toFixed(3)}), (n + (h.y - .5) * .98) * ${GAP.toFixed(3)});`}
    float ahead = uLens.z - p.y, g = gust(p), w = wheat(${edge ? `vec2(side * max(${(WHEAT + .05).toFixed(2)}, abs(p.x)), p.y)` : 'p'}); vec3 l = laid(p, ahead); show = smoothstep(.30, .85, w + .3 * (h.z - .5)) * (1. - smoothstep(aSlot.w * .74, aSlot.w, ahead + 8. * h.w));
    float floor_ = bank(abs(p.x)) + rise(p);
    // It leans with the wind, further as a gust goes over; and each of them has its own way of coming back up.
    float lean = (.07 + .50 * g * uGusty + .09 * sin(uTime * (4.6 + 3.4 * h.w) + h.x * 40.) * (.35 + g) * min(uGusty, 1.)) * (1. - l.x);
    vec3 up = normalize(vec3(WAY.x * lean + (h.z - .5) * .26 ${edge ? '- side * (.10 + .32 * h.w * h.w)' : ''}, 1., WAY.y * lean + (h.w - .5) * .2)); up = normalize(mix(up, vec3(l.y + (h.x - .5) * .5, .16, l.z + (h.y - .5) * .5), l.x));
    vec2 to = uLens.xz - p; float yaw = atan(to.x, to.y) + (h.z - .5) * 1.2; vec3 right = normalize(cross(up, vec3(sin(yaw), 0., cos(yaw))));
    float stem = ${edge ? '.60 + .16 * h.y' : '.43 + .13 * h.y'}, ear = (.32 + .15 * h.z) * mix(.6, 1., show) * step(.04, show); stem *= mix(1., .32, l.x);
    vec3 root = vec3(p.x, floor_, p.y), head = root + up * stem * show - vec3(0., .30 * (1. - show), 0.), earAt; ${edge ? 'if (part > .5) earAt = mix(root, head, v) + right * u * .019; else' : ''} earAt = head + up * v * ear + right * u * (.080 + .034 * h.w) - vec3(0., .10 * v * v * lean, 0.);
    // Dark at the foot of it, light where it takes the sun; a gust turns the pale side of it over.
    vec3 body = mix(uShade, uGold, smoothstep(.0, .42, v)); body = mix(body, uSheen, .34 * smoothstep(.45, 1., v)); ${edge ? 'if (part > .5) body = mix(uShade * .55, mix(uShade, uGold, .7), v);' : ''}
    float calm = smoothstep(26., 92., ahead); body = mix(body, mix(uShade, uGold, .80), calm * .75); body = blown(body * mix(.88 + .24 * h.x, .95 + .1 * h.x, calm), g); body = mix(body, mix(uGold, uSheen, .6), l.x * .7); vTone = body; vEar = vec2(u, part > .5 ? -1. : v);
    vec3 objectNormal = normalize(vec3(0., 1., .12) + .25 * right * (h.y - .5));`;
const earMaterial = (u: LandUniforms, edge: boolean): THREE.MeshLambertMaterial => {
  const m = lambert(u, edge ? 'Wheat at the edge' : 'Wheat', { head: EAR_HEAD(edge ? STALKS : EARS), normal: EAR_NORMAL(edge), at: 'vec3 transformed = earAt;' }, {
    head: 'varying vec3 vTone; varying vec2 vEar;',
    // (close to, the grains of it: two rows, set like a herringbone)
    color: /* glsl */`{ float q = vEar.y * 7. + abs(vEar.x) * 1.5, fine = clamp(1.5 - fwidth(q) * 2.2, 0., 1.); diffuseColor.rgb = vTone * (vEar.y < 0. ? 1. : 1. + fine * (.16 * sign(vEar.x) * .6 + .20 * (smoothstep(.25, .5, abs(fract(q) - .5)) - .5))); }` });
  m.side = THREE.DoubleSide; return m;
};

/** What the wind has off the top of the field, going by the lens. */
function chaffMesh(u: LandUniforms): THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
  const N = 150, g = new THREE.InstancedBufferGeometry(), dice = new Dice(0xc4aff), seeds = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) seeds[i] = dice.next();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 0, -.34, 0, 0, .34, 0, 1, 0, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4)); g.instanceCount = N;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, fog: false, uniforms: u,
    vertexShader: /* glsl */`attribute vec4 aSeed; uniform float uTime, uBlown, uChaff; uniform vec3 uLens; varying float vLit; varying float vFar;
      void main(){ vec3 box = vec3(34., 13., 46.), way = vec3(.3219, 0., -.9468) * uBlown * (.62 + .3 * aSeed.w);
        vec3 at = aSeed.xyz * box + way; at.x += 1.6 * sin(uTime * 1.7 + aSeed.y * 30.); at.y += 1.3 * sin(uTime * 2.3 + aSeed.x * 40.);
        vec3 from = uLens - vec3(box.x * .5, 0., box.z - 4.); at.xz = mod(at.xz - from.xz, box.xz) + from.xz; at.y = .8 + mod(at.y, box.y);
        float spin = uTime * (5. + 7. * aSeed.w) + aSeed.z * 40., size = (.045 + .075 * aSeed.w * aSeed.w) * step(aSeed.w * .98, uChaff); vec4 v = viewMatrix * vec4(at, 1.); vFar = -v.z; size *= smoothstep(.8, 3., vFar);
        vec2 q = position.xy * size * vec2(1.5, .55 + .9 * abs(sin(spin * 1.7))); v.xy += mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * q; vLit = .75 + .35 * sin(spin * 2.1); gl_Position = projectionMatrix * v; }`,
    fragmentShader: /* glsl */`uniform vec3 uSheen, uGold, uHaze; uniform float uDay; varying float vLit; varying float vFar; void main(){ gl_FragColor = vec4(mix(mix(uGold, uSheen, .6) * vLit * uDay, uHaze, smoothstep(24., 60., vFar) * .5), 1.);
      #include <colorspace_fragment>
    }` }));
  m.name = 'Chaff'; m.frustumCulled = false; m.userData.noShadow = true; return m;
}

/** What has lain the wheat down: a map of the last sixty metres of it, half a metre to a cell, that goes round and round as he goes on. */
const CELL = .5, WIDE = 64, LONG = 128;
class Marks {
  private readonly data = new Uint8Array(WIDE * LONG * 4);
  readonly map = new THREE.DataTexture(this.data, WIDE, LONG, THREE.RGBAFormat, THREE.UnsignedByteType);
  private front = 0;
  constructor() { this.map.wrapT = THREE.RepeatWrapping; this.map.magFilter = this.map.minFilter = THREE.LinearFilter; this.map.colorSpace = THREE.NoColorSpace; this.map.name = 'Laid wheat'; this.clear(0); }
  clear(z: number): void { this.data.fill(0); for (let i = 0; i < this.data.length; i += 4) this.data[i + 1] = this.data[i + 2] = 128; this.front = Math.floor((z - 46) / CELL); this.map.needsUpdate = true; }
  /** He is here now: what comes up ahead has not been trodden on yet. */
  roll(z: number): void {
    const to = Math.floor((z - 46) / CELL); if (this.front - to > LONG) { this.clear(z); return; }
    for (; this.front > to; this.front--) { const row = THREE.MathUtils.euclideanModulo(this.front - 1, LONG) * WIDE * 4; for (let i = 0; i < WIDE * 4; i += 4) { this.data[row + i] = this.data[row + i + 3] = 0; this.data[row + i + 1] = this.data[row + i + 2] = 128; } this.map.needsUpdate = true; }
  }
  /** Laid down round (x, z), so flat (0..1), and pointing so. */
  press(x: number, z: number, r: number, flat: number, dx: number, dz: number): void {
    const long = Math.hypot(dx, dz) || 1, reach = r + .5;
    for (let j = Math.floor((z - reach) / CELL); j <= Math.floor((z + reach) / CELL); j++) for (let i = Math.floor((x - reach) / CELL); i <= Math.floor((x + reach) / CELL); i++) {
      const col = i + WIDE / 2; if (col < 1 || col >= WIDE - 1) continue; const cx = (i + .5) * CELL - x, cz = (j + .5) * CELL - z, d = Math.hypot(cx, cz), k = flat * (1 - smooth((d - r + .3) / .75)); if (k <= 0) continue;
      const at = (THREE.MathUtils.euclideanModulo(j, LONG) * WIDE + col) * 4; if (k * 255 <= this.data[at]) continue;
      // (it goes over the way it was pushed, and out to the sides of that)
      const px = dx / long + cx / Math.max(.3, d) * .5, pz = dz / long + cz / Math.max(.3, d) * .3, l = Math.hypot(px, pz) || 1; this.data[at] = Math.round(k * 255); this.data[at + 1] = Math.round(128 + px / l * 127); this.data[at + 2] = Math.round(128 + pz / l * 127); this.map.needsUpdate = true;
    }
  }
}

export class MayfieldWheat {
  readonly root = new THREE.Group();
  readonly marks = new Marks();
  readonly u: LandUniforms;
  /** Where the pumpkins begin and leave off (world z). */
  readonly patch = new THREE.Vector2(-1e6, -1e6);
  private readonly sheet: THREE.Mesh; private readonly near: THREE.Mesh; private readonly ears: THREE.Mesh; private readonly edge: THREE.Mesh; private readonly chaff: THREE.Mesh;
  private readonly yard: THREE.Vector4[] = Array.from({ length: YARDS }, () => new THREE.Vector4(0, 1e6, 0, 0)); private readonly yardIs = new Array<number>(YARDS).fill(0);
  private time = 0; private timeWas = 0; private blown = 0; private blownWas = 0;
  private few = 0; private all = 0;

  constructor(parent: THREE.Object3D, sky: MayfieldSky) {
    const n = sky.now, v = (value: unknown): THREE.IUniform => ({ value });
    this.u = { uTime: v(0), uBlown: v(0), uGusty: v(1), uPatch: v(this.patch), uLens: v(new THREE.Vector3()), uPole: v(new THREE.Vector3(0, 0, -1e5)), uGold: v(n.gold), uShade: v(n.shade), uSheen: v(n.sheen), uYard: v(this.yard), uYardOf: v(this.yardIs), uMarks: v(this.marks.map), uHaze: v(sky.mood.fog), uRow: v(0), uPiece: v(0), uOut: v(OUT[0]), uBare: v(1), uChaff: v(0), uDay: v(1) };
    this.sheet = new THREE.Mesh(sheetGeometry(), sheetMaterial(this.u)); this.sheet.name = 'Ground'; const usual = rowSlots(FIRST_FEW, 99, 0), extra = rowSlots(FIRST_FEW, 99, 1), wheat = earMaterial(this.u, false); this.few = usual.length / 4; this.all = this.few + extra.length / 4;
    this.near = new THREE.Mesh(pieces(EARS, false, [...rowSlots(0, FIRST_FEW, 0), ...rowSlots(0, FIRST_FEW, 1)]), wheat); this.near.name = 'Wheat by the road'; this.ears = new THREE.Mesh(pieces(EARS, false, [...usual, ...extra]), wheat); this.ears.name = 'Wheat'; this.edge = new THREE.Mesh(pieces(STALKS, true, edgeSlots()), earMaterial(this.u, true)); this.edge.name = 'Edge of the wheat'; this.chaff = chaffMesh(this.u);
    // (none of it throws a shadow: what the wheat throws on itself is in its colour. And only the sheet is there for anybody to fall on)
    for (const m of [this.sheet, this.near, this.ears, this.edge, this.chaff]) { m.frustumCulled = false; m.userData.castShadow = false; if (m !== this.sheet) m.raycast = () => { /* it gives way */ }; this.root.add(m); }
    this.root.name = 'Wheat, and the road through it'; parent.add(this.root);
  }

  /** As it is at `z`, with nobody having been there. */
  clear(z: number, seed: number): void { this.marks.clear(z); this.time = this.timeWas = seed * 13; this.blown = this.blownWas = seed * 300; }

  step(dt: number, wind: number, z: number): void { this.timeWas = this.time; this.time += dt; this.blownWas = this.blown; this.blown += wind * dt; this.marks.roll(z); }

  yards(list: readonly Yard[]): void { for (let i = 0; i < YARDS; i++) { const y = list[i]; if (y) this.yard[i].set(y.x, y.z, y.hx, y.hz); else this.yard[i].set(0, 1e6, 0, 0); this.yardIs[i] = y?.of ?? 0; } }

  /** `bare`: how much of the ground round his pole is (0..1). */
  present(alpha: number, sky: MayfieldSky, lens: THREE.Vector3, pole: THREE.Vector3, bare: number, aspect: number): void {
    const u = this.u, n = sky.now; u.uTime.value = lerp(this.timeWas, this.time, alpha); u.uBlown.value = lerp(this.blownWas, this.blown, alpha); u.uGusty.value = n.gusty; u.uChaff.value = n.chaff; this.chaff.visible = n.chaff > .02; u.uDay.value = clamp((sky.mood.ambient + sky.mood.keyed) / 3.1, .4, 1.15);
    const wide = aspect > 1.92 ? 1 : 0; u.uOut.value = OUT[wide]; this.near.visible = this.edge.visible = !(this.patch.x > lens.z + 6 && this.patch.y < lens.z - 125); (this.ears.geometry as THREE.InstancedBufferGeometry).instanceCount = wide ? this.all : this.few;
    (u.uLens.value as THREE.Vector3).copy(lens); (u.uPole.value as THREE.Vector3).copy(pole); u.uBare.value = bare;
    this.sheet.position.z = Math.ceil(lens.z / 16) * 16; u.uRow.value = Math.ceil(lens.z / GAP / 4) * 4; u.uPiece.value = Math.ceil(lens.z / (STALKS * ALONG)) + 1;
  }
}

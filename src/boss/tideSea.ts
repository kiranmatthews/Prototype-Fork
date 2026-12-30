import * as THREE from 'three';
import { KING } from '../levels/king-tide';
import type { StoolState, TidePart, TideScene, WaveState } from './tideTypes';

// THE SEA. One sheet of water out to the haze, that knows every stool and the rock by their circles and lays its foam round
// them; the sand it comes in over; the rings that run out over the one or the other; and the fins. Four draws at the most.
//
// Its colours stay well away from cyan and from orange, which are what the fight talks in: the shallows are a grey green, the
// deep is slate. The only orange here is what hurts: the lip of a ring that knocks a rider down, and the fins.

const STOOLS = 13, RINGS = 8, WAVES = 8, FINS = 9;
const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const smooth = (x: number): number => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };

/** The beach outside of the bar: flat as far as it is stood on, then down to the seabed. The foam is laid by it, so the sand has to be too. */
const BAR = { x: KING.bar.x - 3, z: KING.bar.z - 3, round: 3, fall: .3, bed: -3.6 } as const;
function barEdge(x: number, z: number): number {
  const qx = Math.abs(x) - BAR.x, qz = Math.abs(z) - BAR.z;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - BAR.round
    - .7 - .5 * Math.sin(x * .41 + 1.3) * Math.sin(z * .53 + .4) - .2 * Math.sin(x * .93 - z * .71);
}
/** How high the sand lies at (x, z): 0 on the bar, and sloping away under the water all round it. */
export function sandHeight(x: number, z: number): number {
  const d = barEdge(x, z);
  return d <= 0 ? 0 : Math.max(BAR.bed, -BAR.fall * d * d / (d + 1.5));
}
/** How deep the water stands at (x, z): none where it has not come to yet, while its front (`front`, z) is still on its way over the bar. (The shader's `depthAt`, but for its waves.) */
function depthAt(x: number, z: number, level: number, front: number | null): number {
  const deep = level - sandHeight(x, z); return front === null ? deep : Math.min(deep, Math.max(front - z - 1.2, barEdge(x, z)) * .34);
}
const f = (v: number): string => v.toFixed(3);
/** The same in the shader; and `depthAt`: how deep the water stands there, a hair more round the edges of the bar than in the middle of it, so that it comes and goes over the flat as a line and not as a flash. */
const SAND_GLSL = /* glsl */`
  uniform float uLevel, uFront;
  float barEdge(vec2 p) { vec2 q = abs(p) - vec2(${f(BAR.x)}, ${f(BAR.z)});
    return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - ${f(BAR.round)} - .7 - .5 * sin(p.x * .41 + 1.3) * sin(p.y * .53 + .4) - .2 * sin(p.x * .93 - p.y * .71); }
  float sandAt(float d) { return d <= 0. ? 0. : max(${f(BAR.bed)}, -${f(BAR.fall)} * d * d / (d + 1.5)); }
  float depthAt(vec2 p, float d) {
    float t = uLevel - sandAt(d) - .24 * smoothstep(0., 9., -d);
    // (while it is coming in over the sand it has got no further than its front, and round the ends of the bar)
    float reach = max(uFront - p.y + .9 * sin(p.x * .37 + 2.) + .45 * sin(p.x * .83), d);
    return min(t, reach * .34);
  }`;

/** What the surface is drawn with: r the walls between cells of light, g broad clouds, b long streaks, a the crumbs that foam breaks into. It repeats, and is filtered. */
function seaMap(): THREE.DataTexture {
  const size = 256, data = new Uint8Array(size * size * 4);
  let seed = 90127;
  const dice = (): number => { seed = Math.imul(1664525, seed) + 1013904223 >>> 0; return seed / 4294967296; };
  const cells = 9, px = Float32Array.from({ length: cells * cells }, () => .12 + .76 * dice()), py = Float32Array.from({ length: cells * cells }, () => .12 + .76 * dice());
  const field = (nx: number, ny: number): ((u: number, v: number) => number) => {
    const knots = Float32Array.from({ length: nx * ny }, dice);
    return (u, v) => { const x = u * nx, y = v * ny, i = Math.floor(x), j = Math.floor(y), k = smooth(x - i), h = smooth(y - j), i1 = (i + 1) % nx, j1 = (j + 1) % ny;
      return lerp(lerp(knots[i % nx + (j % ny) * nx], knots[i1 + (j % ny) * nx], k), lerp(knots[i % nx + j1 * nx], knots[i1 + j1 * nx], k), h); };
  };
  const broad = field(5, 5), broad2 = field(11, 11), streak = field(6, 40), streak2 = field(13, 61), crumb = field(30, 30), crumb2 = field(67, 67);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, cx = u * cells, cy = v * cells, i = Math.floor(cx), j = Math.floor(cy);
    let near = 9, next = 9;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const n = (i + a + cells) % cells + (j + b + cells) % cells * cells, d = Math.hypot(i + a + px[n] - cx, j + b + py[n] - cy);
      if (d < near) { next = near; near = d; } else if (d < next) next = d;
    }
    const k = (y * size + x) * 4;
    data[k] = 255 * clamp((next - near) * 1.6, 0, 1);
    data[k + 1] = 255 * (.66 * broad(u, v) + .34 * broad2(u, v));
    data[k + 2] = 255 * (.6 * streak(u, v) + .4 * streak2(u, v));
    data[k + 3] = 255 * (.62 * crumb(u, v) + .38 * crumb2(u, v));
  }
  const map = new THREE.DataTexture(data, size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 8; map.needsUpdate = true;
  return map;
}

/** Even squares over the arena and, for the sea, ever bigger ones out to the haze; nudged so that no two rows of facets line up. */
function sheet(x0: number, x1: number, z0: number, z1: number, far = 0): THREE.BufferGeometry {
  const ticks = (from: number, to: number, step: number): number[] => {
    const out: number[] = []; for (let v = from; v <= to + 1e-6; v += step) out.push(v);
    for (let v = to, s = step; v < far;) { s *= 1.42; v += s; out.push(Math.min(v, far)); }
    for (let v = from, s = step; v > -far;) { s *= 1.42; v -= s; out.unshift(Math.max(v, -far)); }
    return out;
  };
  const xs = ticks(x0, x1, .9), zs = ticks(z0, z1, .9), at: number[] = [], index: number[] = [];
  let seed = 4111; const dice = (): number => { seed = Math.imul(1664525, seed) + 1013904223 >>> 0; return seed / 4294967296 - .5; };
  for (const z of zs) for (const x of xs) { const inner = x > x0 + .1 && x < x1 - .1 && z > z0 + .1 && z < z1 - .1 ? .5 : 0; at.push(x + dice() * inner, 0, z + dice() * inner); }
  const w = xs.length;
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; if ((i + j) % 2) index.push(a, c, b, b, c, d); else index.push(a, c, d, a, d, b); }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index);
  g.setAttribute('normal', new THREE.Float32BufferAttribute(at.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  return g;
}

/** So much under the surface (m) the water is not drawn yet, wherever it laps to just then (`seaColour`), and a hand's breadth to spare. */
const LAPS = .17;
/** As long as the sea is no higher than this (m), and there is sand it does not get to: in round one, and while he drums it in. */
const LOWS = [-.7, -.1] as const;
interface Reach { readonly level: number; readonly from: number; readonly count: number; }
/** What of its triangles is to be drawn for each of those, and all of them above that. On the dry bar every dot of the sheet would be worked out and thrown away. (They follow the whole of it in the
 * index, each lot in the same order: where one lies behind another, the picture depends on that.) */
function tidal(g: THREE.BufferGeometry): readonly Reach[] {
  const at = g.getAttribute('position'), whole = Array.from(g.getIndex()!.array), low: number[] = [], steps = 4;
  for (let i = 0; i < whole.length; i += 3) { // (how high the sand of it lies where it lies lowest)
    const [a, b, c] = whole.slice(i, i + 3); let least = Infinity;
    for (let j = 0; j <= steps; j++) for (let k = 0; k <= steps - j; k++) {
      const u = j / steps, v = k / steps, w = 1 - u - v, x = at.getX(a) * u + at.getX(b) * v + at.getX(c) * w, z = at.getZ(a) * u + at.getZ(b) * v + at.getZ(c) * w;
      least = Math.min(least, sandHeight(x, z) + .24 * smooth(-barEdge(x, z) / 9));
    }
    low.push(least);
  }
  const lots = LOWS.map(level => whole.filter((_, i) => low[Math.floor(i / 3)] < level + LAPS)), out: Reach[] = []; let from = whole.length;
  for (const [i, lot] of lots.entries()) { out.push({ level: LOWS[i], from, count: lot.length }); from += lot.length; }
  g.setIndex([...whole, ...lots.flat()]); return [...out, { level: Infinity, from: 0, count: whole.length }];
}

export type Uniforms = Record<string, THREE.IUniform>;
/** The engine's own flat paint (so it takes the light of the hour, the shadows and the haze like everything else), with more said in it. */
export function painted(name: string, uniforms: Uniforms, parts: { head: string; vertex: string; fragment: string; colour: string; normal?: string; last?: string; vertexNormal?: string; placed?: string }, options: THREE.MeshLambertMaterialParameters = {}): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff, ...options });
  m.name = name; m.customProgramCacheKey = () => name;
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${parts.head}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${parts.vertexNormal ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${parts.vertex}`).replace('#include <project_vertex>', `#include <project_vertex>\n${parts.placed ?? ''}`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${parts.head}\n${parts.fragment}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${parts.colour}`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\n${parts.normal ?? ''}`)
      .replace('#include <opaque_fragment>', `${parts.last ?? ''}\n#include <opaque_fragment>`);
  };
  return m;
}

const seaVertex = /* glsl */`
  float edge = barEdge(position.xz), bed = sandAt(edge), column = depthAt(position.xz, edge);
  float calm = smoothstep(.1, 1.4, column) * (1. - smoothstep(60., 220., length(position.xz)));
  float lift = (.055 + .03 * uDeep + .05 * uRun) * calm * (sin(position.x * .52 + position.z * .23 + uTime * 1.15) + .7 * sin(position.z * .61 - position.x * .31 + uTime * .93) + .5 * sin(position.x * 1.07 - position.z * .83 - uTime * 1.6));
  // Over the sand it is never in the same plane with it: it thins out to a skin that lies a finger over it, and ends.
  transformed.y = max(bed + .03, min(uLevel, bed + .03 + 3. * column) + lift);
  vAt = position.xz; vLift = lift; vSeen = (modelMatrix * vec4(transformed, 1.)).xyz;`;

/** The colour of the water. `ISLE`: where the little bank he ends on lies (x, z), and how far out from its middle the sea stands on it at low tide (m; its shape is `bank` in tidePropRock.ts). */
const seaColour = /* glsl */`
  const vec3 ISLE = vec3(${f(KING.bank[0])}, ${f(KING.bank[2])}, 3.73);
  float edge = barEdge(vAt), bed = sandAt(edge);
  vec4 cloud = texture2D(uMap, vAt * .021 + vec2(uTime * .006, uTime * .004));
  float lap = .035 * sin(uTime * .8 + cloud.g * 9.) + .06 * (cloud.a - .5);
  float column = depthAt(vAt, edge) + lap;
  if (column < -.05) discard;
  // The water goes one way this side of the shear and the other way beyond it.
  float side = smoothstep(-.7, .7, vAt.y - uShear + .5 * sin(vAt.x * .4 + uTime * .6));
  float range = length(vAt);
  vec2 flowA = vAt - vec2(uDrift, 0.), flowB = vAt + vec2(uDrift, 0.);
  vec4 cellA = texture2D(uMap, flowA / 10.5 + (cloud.ga - .5) * .05), cellB = texture2D(uMap, flowB / 10.5 + (cloud.ag - .5) * .05);
  vec4 cell = mix(cellB, cellA, side);
  float cell2 = mix(texture2D(uMap, flowB / 17. + vec2(-.011, .007) * uTime).r, texture2D(uMap, flowA / 17. + vec2(.009, -.012) * uTime).r, side);
  // Its body: over sand you see to the bottom; three soft bands of it, wandering.
  float band = cloud.g + .16 * (cell2 - .5); band = .34 * smoothstep(.36, .4, band) + .33 * smoothstep(.49, .53, band) + .33 * smoothstep(.62, .66, band);
  float dark = uDeep;
  vec3 c = mix(mix(uShallow, uMid, smoothstep(.1, 2.4, column)), uAbyss, dark);
  c *= mix(vec3(.93, .95, .96), vec3(1.06, 1.05, 1.04), band);
  c *= 1. + vLift * 1.1;
  // A net of light over the sand, and hardly any of it over the deep.
  float net = (1. - smoothstep(.03, .15, cell.r)) * .62 + (1. - smoothstep(.02, .10, cell2)) * .5;
  net *= smoothstep(.3, .62, cloud.g) * (1. - smoothstep(35., 110., range));
  c += net * mix(vec3(.16, .17, .15), vec3(.045, .06, .075), dark) * (1. - .4 * uRun);
  float alpha = mix(.24 + .72 * (1. - exp(-column * .95)), 1., max(dark, smoothstep(1.5, 2.7, column)));
  alpha = max(alpha, net * .3);
  float foam = 0.;
  // Along the edge of it: a line, a second one going back down after it, and the wet it leaves.
  float shore = 1. - smoothstep(.03, .085 + .05 * cell.a, column);
  float back_ = .10 + .24 * fract(uTime * .11 + cloud.g * .8), wash = 1. - smoothstep(.0, .022, abs(column - back_)); wash *= smoothstep(.36, .5, cell.a) * (1. - fract(uTime * .11 + cloud.g * .8));
  float edgy = 1. - smoothstep(2., 7., abs(edge - 1.)) * step(1., edge);
  foam = max(foam, max(shore * smoothstep(.26, .4, cell.a + .2), wash * .7) * edgy);
  // While it comes in, its front is all foam.
  float head = uFront - vAt.y + .9 * sin(vAt.x * .37 + 2.) + .45 * sin(vAt.x * .83), coming = step(edge, 0.) * step(uFront, 500.);
  foam = max(foam, coming * (1. - smoothstep(.5, 3.6, head + 3.4 * (cell.a - .5) + 1.6 * (cell.r - .5))));
  // Round whatever stands in it: a line that never leaves it, and one that goes out from it and is gone.
  float shade = 0.;
  for (int i = 0; i < ${STOOLS}; i++) {
    vec4 s = uStool[i]; if (s.z <= 0.) continue;
    vec2 q = vAt - s.xy; float bare = length(q), past = q.x * uTail[i]; if (past > 0.) q.x /= 1. + 1.1 * abs(uTail[i]); // (what the race runs past has a tail)
    float d = length(q); if (d > s.z + 2.6) continue;
    float under = uLevel - s.w, gone = smoothstep(0., .5, under), rim = s.z * sqrt(max(0., 1. - gone));
    float turn = atan(q.y, q.x), wob = .07 * sin(turn * 5. + uTime * 1.3 + float(i) * 2.) + .05 * sin(turn * 9. - uTime * 1.9);
    float far = d - rim - wob, there = 1. - smoothstep(.45, .55, under);
    shade = max(shade, (1. - smoothstep(-.2, 1.1, d - s.z)) * (under > 0. ? .55 * (1. - smoothstep(.2, 2.6, under)) : .5));
    float go = fract(uTime * .33 + float(i) * .37), ringed = (1. - smoothstep(.02, .055, abs(far - .3 - 1.05 * go))) * (1. - go) * smoothstep(.38, .52, cell.a + .12);
    float hug = 1. - smoothstep(.13, .2 + .1 * cell.a, bare - rim - wob);
    // (one that is about to go under boils all round, further and further out)
    float tired = uTired[i]; if (tired > 0.) hug = max(hug, step(-.35, bare - rim) * smoothstep(.62 - .3 * tired, .70 - .3 * tired, cellB.a * .5 + .5 * textureLod(uMap, q * .19 + vec2(0., uTime * .22), 1.).a + .16 * (1. - (bare - rim) / (.25 + .75 * tired))) * (1. - smoothstep(.1 + .8 * tired, .25 + .95 * tired, bare - rim - wob)) * smoothstep(0., .15, tired));
    float lee = step(far, 0.) * smoothstep(rim + .1, rim + .5, bare) * smoothstep(.40, .5, cell.a - .13 * (bare - rim) + .1);
    foam = max(foam, there * max(max(hug * step(-.35, bare - rim), lee * .8), ringed * .8));
    // (and white water shuts over one that goes under, from the side that is under first, and over one that is about to come up through it: never a hole in the sea with a rim round it)
    float shut = smoothstep(-.6, -.15, under) * (1. - smoothstep(.45, 1.15, under)) * (1. - smoothstep(s.z - .35, s.z + .1, bare));
    foam = max(foam, shut * smoothstep(.36, .50, .5 * cell.a + .5 * textureLod(uMap, q * .16 + vec2(0., uTime * .2), 1.).a + .1));
  }
  c *= 1. - shade * mix(.3, .42, dark);
  // Where things have come down in it.
  for (int i = 0; i < ${RINGS}; i++) {
    vec4 g = uRing[i]; if (g.w <= 0.) continue;
    float d = length(vAt - g.xy) - g.z, w = .07 + .16 * g.w;
    foam = max(foam, (1. - smoothstep(w * .6, w, abs(d + .16 * (cell.a - .5)))) * smoothstep(.02, .3, g.w + (cell.a - .5) * .6) * min(1., g.w * 1.8));
    foam = max(foam, step(d, 0.) * smoothstep(.4, 1., g.w) * smoothstep(.62 - .2 * g.w, .72 - .17 * g.w, cell.a) * .62);
  }
  // The race: long lines with the current in them, and the seam where the two halves of it rub along each other.
  if (uRun > .01) {
    vec2 gA = flowA * vec2(.040, .30), gB = flowB * vec2(.040, .30);
    float streak = mix(texture2D(uMap, gB * .5 + .37).b, texture2D(uMap, gA * .5).b, side), body = mix(cellB.g, cellA.g, side);
    float line = smoothstep(.68, .72, streak) * smoothstep(.40, .56, body) * (1. - smoothstep(20., 60., range));
    float seam = (1. - smoothstep(.1, .5, abs(vAt.y - uShear + .5 * sin(vAt.x * .4 + uTime * .6)) + .5 * (cell.a - .35))) * smoothstep(.35, .5, cell.a);
    foam = max(foam, uRun * max(line * .62, seam * .5 * (1. - smoothstep(14., 30., abs(vAt.x)))));
  }
  // The little bank far out has a shore of its own, once it is out of the water: pale over the sand of it, and a line where the sea breaks on it.
  vec2 off = (vAt - ISLE.xy) / vec2(1.15, .85); float way = atan(off.x, off.y), isle = length(off) / (1. + .1 * sin(way * 2. + .6) + .05 * sin(way * 5.)) - ISLE.z, bare_ = 1. - smoothstep(-.7, -.35, uLevel);
  c = mix(c, uShallow * 1.12, .8 * bare_ * (1. - smoothstep(-.5, 4.5, isle))); foam = max(foam, bare_ * (1. - smoothstep(.16, .3, abs(isle - .12 - .14 * sin(uTime * .9)))));
  foam *= 1. - smoothstep(60., 160., range) * .7;
  foam = clamp(foam, 0., 1.);
  c = mix(c, vec3(.93, .96, .95), foam);
  float wet = smoothstep(.02, -.03, column); // (past the last of it the sand is only dark)
  c = mix(c, vec3(.24, .21, .17), wet); foam *= 1. - wet;
  alpha = mix(max(alpha, foam * .96), .26 * smoothstep(-.05, -.02, column), wet);
  // Low down it gives back the sky.
  vec3 look = normalize(cameraPosition - vSeen); float glance = pow(1. - clamp(look.y, 0., 1.), 5.) * (1. - foam);
  #ifdef USE_FOG
    float sky = .62 * glance;
  #else
    float sky = 0.;
  #endif
  alpha = max(alpha, sky);
  diffuseColor = vec4(c, alpha);`;

const TEXT = {
  head: /* glsl */`varying vec2 vAt; varying float vLift; varying vec3 vSeen; uniform float uTime, uDeep, uRun; ${SAND_GLSL}`,
  fragment: /* glsl */`uniform sampler2D uMap; uniform vec3 uShallow, uMid, uAbyss; uniform float uDrift, uShear; uniform vec4 uStool[${STOOLS}], uRing[${RINGS}]; uniform float uTail[${STOOLS}], uTired[${STOOLS}];`,
  // Each facet lies its own way, a good deal steeper than it does: that is what shows there is a swell on.
  normal: /* glsl */`{ vec3 up = normalize(cross(dFdx(vSeen), dFdy(vSeen))); up *= sign(up.y); up = normalize(vec3(up.x * 1.6, up.y, up.z * 1.6)); up = normalize(mix(up, vec3(0., 1., 0.), foam)); normal = normalize((viewMatrix * vec4(up, 0.)).xyz); }`,
  last: /* glsl */`
    #ifdef USE_FOG
      outgoingLight = mix(outgoingLight, fogColor, sky);
    #endif`,
};

const sandColour = /* glsl */`
  float edge = barEdge(vAt); vec4 cloud = texture2D(uMap, vAt * .031 + .2), fine = texture2D(uMap, vAt * .11);
  vec3 c = uSand * mix(.955, 1.045, .5 * smoothstep(.42, .46, cloud.g) + .5 * smoothstep(.56, .60, cloud.g));
  // The wind has combed it where it is dry, and the last tide where it goes down to the water.
  float comb = sin((vAt.y * .92 + vAt.x * .24) * 5.2 + cloud.g * 13. + fine.g * 2.5), low = smoothstep(-3.5, 1.5, edge);
  c *= 1. - .055 * smoothstep(.35, .95, comb) * smoothstep(.40, .62, cloud.b + low * .2);
  c *= mix(1., .74, smoothstep(-.20, -.04, depthAt(vAt, edge)));
  // Pressed dark round the foot of whatever stands in it.
  float shade = 0.; for (int i = 0; i < ${STOOLS}; i++) { vec4 s = uStool[i]; if (s.z <= 0. || uFoot[i] > .3) continue; shade = max(shade, (1. - smoothstep(-.05, .75, length(vAt - s.xy) - s.z)) * smoothstep(.3, -.1, uFoot[i])); }
  diffuseColor = vec4(c * (1. - .34 * shade * shade), 1.);`;

/** A breaking ring, cut across: metres in from its front, how high (of its height), and which way it faces there. */
const CREST: readonly (readonly [number, number])[] = [[-1.5, 0], [-1.05, .16], [-.7, .46], [-.42, .84], [-.24, 1], [-.1, .96], [-.02, .74], [0, .42], [.1, .12], [.3, 0]];
const HUMP: readonly (readonly [number, number])[] = [[-2.5, 0], [-2, .12], [-1.5, .44], [-1, .82], [-.6, 1], [-.25, .93], [.1, .64], [.42, .3], [.72, .08], [1, 0]];
function crest(): THREE.InstancedBufferGeometry {
  const n = 192, rows = CREST.length, at: number[] = [], soft: number[] = [], index: number[] = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j < rows; j++) { const a = i / n * Math.PI * 2; at.push(a, CREST[j][0], CREST[j][1]); soft.push(HUMP[j][0], HUMP[j][1], j / (rows - 1)); if (i < n && j < rows - 1) { const v = i * rows + j; index.push(v, v + 1, v + rows, v + 1, v + rows + 1, v + rows); } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(at.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('aSoft', new THREE.Float32BufferAttribute(soft, 3)); g.setIndex(index);
  return g;
}
const WAVE_HEAD = /* glsl */`varying vec4 vWave; varying vec4 vRing; uniform float uTime, uLevel;`;
const waveNormal = /* glsl */`
  float angle = position.x; vec2 ray = vec2(sin(angle), cos(angle));
  bool isSoft = aKind.x > 1.5; vec2 shape = isSoft ? aSoft.xy : position.yz;
  float jag = isSoft ? 0. : .10 * sin(angle * floor(aWave.z * 2.3) + aKind.z * 9.) + .06 * sin(angle * floor(aWave.z * 4.1 + 3.) - uTime * 3.);
  float across = aWave.z + shape.x; vec2 place = aWave.xy + ray * max(0., across);
  // Where it meets a stool it goes up the side of it and on over the top: that is the height it has to be jumped at. (There it is no more than its crest, and lies closer to the wood.)
  // All of it at once, from face to back, by where its crest is: or for a moment, as it steps up or down, it would be as broad as the stool is high.
  float base = aKind.x < .5 ? .02 : uLevel - .03, onto = 0.; vec2 peak = aWave.xy + ray * max(0., aWave.z - .24);
  if (!isSoft) for (int i = 0; i < ${STOOLS - 1}; i++) { vec4 s = uStool[i]; if (s.z > 0. && s.w > base && length(peak - s.xy) < s.z) { base = s.w; onto = 1.; } }
  float high = shape.y * aWave.w * (1. + jag * smoothstep(.3, 1., shape.y)) * (1. - .5 * onto) * (isSoft ? .6 : 1.);
  objectNormal = normalize(vec3(ray.x * (aSoft.z - .45) * 2.2, .9, ray.y * (aSoft.z - .45) * 2.2));`;
const waveColour = /* glsl */`
  if (vRing.w > .001 && vRing.z < .66) discard;
  float top_ = vRing.z, hurts = vWave.z, soft_ = step(1.5, vWave.x);
  vec4 crumbs = texture2D(uMap, vRing.xy * mix(.23, .13, soft_));
  float sandy = step(vWave.x, .5);
  vec3 low = mix(mix(uMid, uAbyss, uDeep), uSand * .62, sandy), high = mix(mix(uShallow * 1.02, vec3(.20, .34, .42), uDeep), uSand * 1.3, sandy);
  float lip = mix(smoothstep(.62, .84, top_), smoothstep(.93, .96, top_ + (crumbs.a - .5) * .12), soft_);
  vec3 c = mix(low, high, smoothstep(.05, .8, top_));
  float froth = smoothstep(.52, .60, crumbs.a + top_ * .3 - .14 - .11 * soft_) * mix(.85, .2 * smoothstep(.45, .8, top_), soft_) * (1. - sandy * .8);
  c = mix(c, mix(vec3(.93, .96, .95), uSand * 1.3, sandy), froth);
  // (what harms nobody is only the swell of it: no crest, no edge, and hardly there)
  diffuseColor = vec4(c, smoothstep(0., .22, top_) * vWave.w * mix(1., .5, soft_));
  float hot = hurts * lip;`;

/** The surface, the rings and the fins. */
export class TideSea implements TidePart {
  readonly root = new THREE.Group();
  private readonly map = seaMap();
  private readonly uniforms = {
    uMap: { value: this.map }, uTime: { value: 0 }, uLevel: { value: KING.sea.low as number }, uFront: { value: 1e3 }, uDeep: { value: 0 }, uRun: { value: 0 }, uDrift: { value: 0 }, uShear: { value: -3.2 },
    uShallow: { value: new THREE.Color('#9fbfae') }, uMid: { value: new THREE.Color('#5f8e89') }, uAbyss: { value: new THREE.Color('#2b4657') }, uSand: { value: new THREE.Color('#bba883') },
    uStool: { value: Array.from({ length: STOOLS }, () => new THREE.Vector4(0, 0, 0, 0)) }, uTail: { value: new Float32Array(STOOLS) }, uTired: { value: new Float32Array(STOOLS) }, uFoot: { value: new Float32Array(STOOLS).fill(9) }, uRing: { value: Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, 0, 0)) },
  };
  private readonly surface: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  /** What of it there is to draw, by how high it stands. */
  private readonly reach: readonly Reach[];
  private readonly sand: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  private readonly waves: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.MeshLambertMaterial>;
  private readonly aWave = new THREE.InstancedBufferAttribute(new Float32Array(WAVES * 4), 4).setUsage(THREE.DynamicDrawUsage);
  private readonly aKind = new THREE.InstancedBufferAttribute(new Float32Array(WAVES * 4), 4).setUsage(THREE.DynamicDrawUsage);
  private readonly fins = new Fins();
  /** Where each stool was a step ago (x, z, top), and the front of each ring. */
  private readonly was = new Float32Array(STOOLS * 3); private readonly wasR = new Map<number, { r: number; was: number; seen: boolean }>();
  /** Rings of foam that are running: x, z, front, how fast, strength left, how fast it goes. */
  private readonly rings = Array.from({ length: RINGS }, () => ({ x: 0, z: 0, r: 0, was: 0, v: 0, left: 0, fade: 1 }));
  private nextRing = 0;
  private clock = 0; private dt = 0; private front = 1e3; private frontWas = 1e3;
  private deep = 0; private run = 0; private drift = 0; private driftWas = 0; private shear = -3.2;

  constructor() {
    const u = this.uniforms;
    this.root.name = 'King Tide sea';
    this.surface = new THREE.Mesh(sheet(-27, 27, -26, 19, 950), painted('tide-sea', u, { ...TEXT, vertex: seaVertex, colour: seaColour }, { transparent: true }));
    this.surface.name = 'Sea'; this.surface.renderOrder = -10; this.surface.receiveShadow = true; this.surface.material.userData.waterSurface = true;
    this.reach = tidal(this.surface.geometry);
    const beach = sheet(-31, 31, -26, 24, 90), at = beach.getAttribute('position'); for (let i = 0; i < at.count; i++) at.setY(i, sandHeight(at.getX(i), at.getZ(i))); beach.computeVertexNormals();
    this.sand = new THREE.Mesh(beach, painted('tide-sand', u, { head: `varying vec2 vAt; ${SAND_GLSL}`, vertex: 'vAt = position.xz;', fragment: `uniform sampler2D uMap; uniform vec3 uSand; uniform vec4 uStool[${STOOLS}]; uniform float uFoot[${STOOLS}];`, colour: sandColour }));
    this.sand.name = 'Sand'; this.sand.receiveShadow = true;
    const ring = crest(); ring.setAttribute('aWave', this.aWave); ring.setAttribute('aKind', this.aKind); ring.instanceCount = 0;
    this.waves = new THREE.Mesh(ring, painted('tide-wave', u, {
      head: WAVE_HEAD, vertexNormal: waveNormal, vertex: 'transformed = vec3(place.x, base + high, place.y); vWave = vec4(aKind.x, position.y, aKind.y, aKind.w); vRing = vec4(place, shape.y, onto);',
      // (over the ropes round a stool, where it climbs that)
      placed: 'if (aKind.x < 1.5) { mvPosition.xyz *= 1. + .3 / min(-1., mvPosition.z); gl_Position = projectionMatrix * mvPosition; }',
      fragment: 'uniform sampler2D uMap; uniform vec3 uShallow, uMid, uAbyss, uSand; uniform float uDeep;', colour: waveColour,
      // (white hot along the very top of it, and orange down its face: lit by nothing but itself)
      last: 'outgoingLight = mix(outgoingLight, mix(vec3(1., .20, .02), vec3(1., .86, .62), smoothstep(.93, 1.02, top_)), hot);',
    }, { transparent: true, side: THREE.DoubleSide }));
    const vertex = this.waves.material.onBeforeCompile; this.waves.material.onBeforeCompile = (shader, renderer) => { vertex.call(this.waves.material, shader, renderer); shader.vertexShader = `attribute vec4 aWave, aKind; attribute vec3 aSoft; uniform vec4 uStool[${STOOLS}];\n${shader.vertexShader}`; };
    this.waves.name = 'Rings that run'; this.waves.renderOrder = -9;
    this.root.add(this.sand, this.surface, this.waves, this.fins.mesh);
    this.root.traverse(o => { o.frustumCulled = false; o.userData.visualOnly = true; });
  }

  /** A ring of foam that runs out from a place in the water and fades. */
  private ring(x: number, z: number, power: number, from = .4): void { const g = this.rings[this.nextRing]; this.nextRing = (this.nextRing + 1) % RINGS; g.x = x; g.z = z; g.r = g.was = from; g.v = 3.2 + 3.4 * power; g.left = clamp(.35 + .65 * power, 0, 1); g.fade = .95 - .35 * Math.min(1, power); }

  update(dt: number, scene: TideScene): void {
    this.clock += dt; this.dt = dt;
    const w = scene.water;
    for (const [i, s] of scene.stools.entries()) if (i < STOOLS) this.keep(i, s);
    this.frontWas = this.front; this.front = w.front ?? 1e3; if (this.frontWas > 500) this.frontWas = this.front;
    const ease = 1 - Math.exp(-dt * 2.4);
    this.deep += (w.deep - this.deep) * (1 - Math.exp(-dt * 5)); this.run += (smooth(w.race / 1.2) - this.run) * ease;
    this.driftWas = this.drift; this.drift += w.race * dt; this.shear += ((scene.round > 3 ? KING.lane.z : -3.2) - this.shear) * ease;
    for (const g of this.rings) { g.was = g.r; if (g.left <= 0) continue; g.r += g.v * dt; g.v *= Math.exp(-dt * .5); g.left -= g.fade * dt; }
    for (const e of scene.events) {
      const wet = w.level > sandHeight(e.at.x, e.at.z) + .1; if (!wet) continue;
      if (e.kind === 'land' || e.kind === 'plunge' || e.kind === 'splash' || e.kind === 'break' || e.kind === 'skip' || e.kind === 'gulp') { this.ring(e.at.x, e.at.z, e.power); if (e.power > .6) this.ring(e.at.x, e.at.z, e.power * .5, .1); }
      else if (e.kind === 'boom') this.ring(e.at.x, e.at.z, .7, 1.4);
    }
    for (const h of this.wasR.values()) h.seen = false;
    for (const v of scene.waves) { const h = this.wasR.get(v.id); if (h) { h.was = h.r; h.r = v.r; h.seen = true; } else this.wasR.set(v.id, { r: v.r, was: Math.max(0, v.r - v.speed * dt), seen: true }); }
    for (const [id, h] of this.wasR) if (!h.seen) this.wasR.delete(id);
    this.fins.update(dt, scene);
  }

  /** (where it is drawn from: the encounter only says where it is) */
  private keep(i: number, s: StoolState): void { const now = this.uniforms.uStool.value[i], k = i * 3; this.was[k] = this.now[k]; this.was[k + 1] = this.now[k + 1]; this.was[k + 2] = this.now[k + 2];
    const there = s.state === 'whole' || s.state === 'flying'; if (!there || now.z <= 0) { this.was[k] = s.at.x; this.was[k + 1] = s.at.z; this.was[k + 2] = s.at.y; }
    // (come round from one side of the picture to the other: not across it)
    if (Math.hypot(s.at.x - this.was[k], s.at.z - this.was[k + 1]) > 3) { this.was[k] = s.at.x; this.was[k + 1] = s.at.z; }
    this.now[k] = s.at.x; this.now[k + 1] = s.at.z; this.now[k + 2] = s.at.y; now.z = there ? s.r : 0; }
  private readonly now = new Float32Array(STOOLS * 3);

  present(alpha: number, scene: TideScene): void {
    const u = this.uniforms, w = scene.water, a = clamp(alpha, 0, 1);
    u.uTime.value = this.clock - (1 - a) * this.dt; u.uLevel.value = lerp(w.before, w.level, a); u.uFront.value = lerp(this.frontWas, this.front, a);
    u.uDeep.value = this.deep; u.uRun.value = this.run; u.uDrift.value = lerp(this.driftWas, this.drift, a); u.uShear.value = this.shear;
    for (let i = 0; i < Math.min(STOOLS - 1, scene.stools.length); i++) {
      const s = scene.stools[i], v = u.uStool.value[i], k = i * 3;
      v.x = lerp(this.was[k], this.now[k], a); v.y = lerp(this.was[k + 1], this.now[k + 1], a); v.w = lerp(this.was[k + 2], this.now[k + 2], a);
      const foot = v.w - s.tall; u.uFoot.value[i] = foot; if (foot > u.uLevel.value + .3 && foot > .2) v.z = 0; // (clear out of the water: his throne)
      u.uTired.value[i] = s.kind === 'log' && s.state === 'whole' ? s.tired ?? 0 : 0;
      const own = this.dt > 0 ? (this.now[k] - this.was[k]) / this.dt : 0, past = (v.y > this.shear ? w.race : -w.race) - own; u.uTail.value[i] = clamp(past / 2.4, -1, 1);
    }
    // (the last place is the rock's)
    u.uStool.value[STOOLS - 1].set(KING.rock.x, KING.rock.z, KING.rock.r, KING.rock.top); u.uFoot.value[STOOLS - 1] = -6; u.uTail.value[STOOLS - 1] = clamp(-w.race / 2.4, -1, 1);
    for (const [i, g] of this.rings.entries()) u.uRing.value[i].set(g.x, g.z, lerp(g.was, g.r, a), Math.max(0, g.left));
    const { from, count } = this.reach.find(o => u.uLevel.value <= o.level)!; this.surface.geometry.setDrawRange(from, count);
    this.sand.visible = this.deep < .97 || u.uFront.value < 500 || u.uLevel.value < 1; // (nobody sees to the bottom of the deep)
    this.lay(scene.waves, a); this.fins.present(a, u.uLevel.value, u.uTime.value, this.deep);
  }

  private lay(waves: readonly WaveState[], a: number): void {
    let n = 0;
    for (const v of waves) {
      if (n >= WAVES) break; const h = this.wasR.get(v.id), r = h ? lerp(h.was, h.r, a) : v.r;
      // It rises out of the slap that made it, and is spent by the time it dies.
      const k = smooth((r + .3) / 1.4) * smooth((v.reach - r) / 1.8 + .12);
      this.aWave.setXYZW(n, v.x, v.z, r, v.tall * k); this.aKind.setXYZW(n, v.kind === 'sand' ? 0 : v.kind === 'swell' ? 1 : 2, v.hurts ? 1 : 0, v.id % 7, Math.min(1, k * 3)); n++;
    }
    this.waves.geometry.instanceCount = n; this.waves.visible = n > 0; if (n) this.aWave.needsUpdate = this.aKind.needsUpdate = true;
  }

  cut(scene: TideScene): void {
    const w = scene.water;
    this.front = this.frontWas = w.front ?? 1e3; this.deep = w.deep; this.run = smooth(w.race / 1.2); this.shear = scene.round > 3 ? KING.lane.z : -3.2;
    for (const g of this.rings) { g.left = 0; g.r = g.was = 0; } this.wasR.clear();
    for (const [i, s] of scene.stools.entries()) if (i < STOOLS) { this.uniforms.uStool.value[i].z = 0; this.keep(i, s); }
    this.driftWas = this.drift; this.fins.cut(scene);
  }

  dispose(): void {
    for (const o of [this.sand, this.surface]) { o.geometry.dispose(); o.material.dispose(); } this.waves.geometry.dispose(); this.waves.material.dispose(); this.fins.dispose(); this.map.dispose(); this.root.removeFromParent();
  }
}

/** A fin as tall as a boy's leg, with a fish under it no longer than his forearm. In dark water nobody sees the fish. */
function finShape(): THREE.BufferGeometry {
  const at: number[] = [], normal: number[] = [], paint: number[] = [], part: number[] = [], c = new THREE.Color();
  const add = (g: THREE.BufferGeometry, color: THREE.ColorRepresentation, kind: number): void => {
    const o = g.index ? g.toNonIndexed() : g; o.computeVertexNormals(); const p = o.getAttribute('position'), n = o.getAttribute('normal'); c.set(color);
    for (let i = 0; i < p.count; i++) { at.push(p.getX(i), p.getY(i), p.getZ(i)); normal.push(n.getX(i), n.getY(i), n.getZ(i)); paint.push(c.r, c.g, c.b); part.push(kind); }
    o.dispose(); if (o !== g) g.dispose();
  };
  const s = new THREE.Shape(); s.moveTo(-.46, -.06); s.lineTo(.42, -.06); s.quadraticCurveTo(.1, .62, -.44, .98); s.quadraticCurveTo(-.56, 1, -.5, .88); s.quadraticCurveTo(-.24, .42, -.46, -.06);
  // (nose toward +Z)
  add(new THREE.ExtrudeGeometry(s, { depth: .1, bevelEnabled: true, bevelThickness: .05, bevelSize: .035, bevelSegments: 1, curveSegments: 7 }).translate(0, 0, -.05).rotateY(-Math.PI / 2), '#ffffff', 0);
  add(new THREE.IcosahedronGeometry(1, 1).scale(.15, .17, .38).translate(0, -.17, .03), '#cfd8d6', 1);
  add(new THREE.IcosahedronGeometry(1, 1).scale(.125, .09, .32).translate(0, -.26, .05), '#f4f3ec', 1);
  const tail = new THREE.Shape(); tail.moveTo(-.27, -.17); tail.lineTo(-.58, .06); tail.lineTo(-.49, -.17); tail.lineTo(-.58, -.4); tail.closePath();
  add(new THREE.ExtrudeGeometry(tail, { depth: .03, bevelEnabled: false }).translate(0, 0, -.015).rotateY(-Math.PI / 2), '#a9b6bb', 1);
  for (const x of [1, -1]) { add(new THREE.IcosahedronGeometry(.078, 1).translate(x * .118, -.13, .25), '#fbfaf4', 1); add(new THREE.IcosahedronGeometry(.04, 0).translate(x * .18, -.13, .275), '#20252c', 1); }
  // What it draws behind it over the water.
  for (const x of [1, -1]) add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([x * .12, .035, .38, x * .66, .035, -1.5, x * .42, .035, -1.15, x * .12, .035, .38, x * .42, .035, -1.15, x * .2, .035, -.1], 3)), '#eef3f1', 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(paint, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  return g;
}

/** Evenly round their loops: three round the middle stool, the rest round all of them. (Those of a loop keep one pace, or they would end in a bunch.) */
const start = (i: number): number => i % 3 ? (i - Math.floor(i / 3) - 1) / 6 * Math.PI * 2 + .4 : i / 9 * Math.PI * 2 + .8;
/** They keep this far from one another (m): a heap of fins is a heap, and says nothing. */
const APART = 2.2;
interface Fin { x: number; z: number; y: number; vx: number; vz: number; yaw: number; roll: number; shown: number; loop: number; at: number; size: number; hop: number; beat: number; side: number; dry: boolean; bite: number;
  px: number; pz: number; py: number; pyaw: number; proll: number; pshown: number; }
class Fins {
  readonly mesh: THREE.InstancedMesh;
  private readonly aLive = new THREE.InstancedBufferAttribute(new Float32Array(FINS * 4), 4).setUsage(THREE.DynamicDrawUsage);
  private readonly time = { value: 0 };
  private readonly all: Fin[] = [];
  private seed = 77231; private round = 1;

  constructor() {
    const shape = finShape(); shape.setAttribute('aLive', this.aLive);
    const material = painted('tide-fin', { uTime: this.time }, {
      head: 'varying vec4 vLive; varying float vPart, vFar; uniform float uTime;',
      vertex: `vLive = aLive; vPart = aPart; vFar = position.z;
        if (aPart > 1.5) transformed *= aLive.y; else transformed.x += .10 * sin(uTime * 9. + aLive.z + transformed.z * 5.) * smoothstep(.2, -.45, transformed.z) * (aPart > .5 ? 1. : .35);`,
      // (what it draws behind it lies on the swell, whatever that does)
      placed: 'if (aPart > 1.5) { mvPosition.xyz *= 1. + .45 / min(-1., mvPosition.z); gl_Position = projectionMatrix * mvPosition; }',
      fragment: '', colour: 'if (vPart < .5) diffuseColor.rgb = mix(vec3(.30, .36, .42), vec3(1., .17, .02), vLive.x); else if (vPart > 1.5) diffuseColor.a = .75 * smoothstep(-1.5, .3, vFar) * smoothstep(-1.5, .3, vFar);',
      // (it is seen in any light, but less plainly than anything that is meant for this very moment)
      last: 'if (vPart < .5) outgoingLight = mix(outgoingLight, vec3(1., .20, .02), .3 * vLive.x);',
    }, { vertexColors: true, side: THREE.DoubleSide, transparent: true });
    const compile = material.onBeforeCompile; material.onBeforeCompile = (shader, renderer) => { compile.call(material, shader, renderer); shader.vertexShader = `attribute vec4 aLive; attribute float aPart;\n${shader.vertexShader}`; };
    this.mesh = new THREE.InstancedMesh(shape, material, FINS); this.mesh.name = 'Fins'; this.mesh.castShadow = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < FINS; i++) { this.mesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); this.all.push({ x: 0, z: 0, y: -9, vx: 0, vz: 0, yaw: 0, roll: 0, shown: 0, loop: i % 3 ? 1 : 0, at: 0, size: .84 + .4 * this.dice(), hop: 0, beat: .4 + .6 * this.dice(), side: 1, dry: false, bite: 9, px: 0, pz: 0, py: -9, pyaw: 0, proll: 0, pshown: 0 }); }
  }
  private dice(): number { this.seed = Math.imul(1664525, this.seed) + 1013904223 >>> 0; return this.seed / 4294967296; }

  /** Where the track of a loop has got to at an angle: round the middle stool and round all of them, and once the race is on, round each of the rows. */
  private track(loop: number, a: number, scene: TideScene, out: THREE.Vector2): THREE.Vector2 {
    const c = Math.cos(a), s = Math.sin(a);
    if (scene.round < 3 || scene.water.level < 0) return loop ? out.set(c * 13, s * 10.1) : out.set(c * 3.6, s * 3.6);
    const flat = (v: number): number => Math.sign(v) * Math.pow(Math.abs(v), .4), near = scene.round > 3 ? KING.lane.near : KING.race.near;
    return loop ? out.set(17 * c, KING.race.far - .1 + 3.1 * flat(s)) : out.set(-17 * c, near + 3.15 * flat(s));
  }

  update(dt: number, scene: TideScene): void {
    const w = scene.water, turned = this.round !== scene.round; this.round = scene.round;
    // Something left on the sand: one of them comes out of the water beside it, over it, and down.
    for (const e of scene.events) if (e.kind === 'gulp') { const o = this.all[0], yaw = this.dice() * 1.4 - .7; o.x = e.at.x - Math.sin(yaw) * 2.6; o.z = e.at.z - Math.cos(yaw) * 2.6; o.yaw = yaw; o.y = w.level - 1.2; o.bite = 0; o.dry = false; o.roll = 0; }
    for (const [i, o] of this.all.entries()) {
      o.px = o.x; o.pz = o.z; o.py = o.y; o.pyaw = o.yaw; o.proll = o.roll; o.pshown = o.shown;
      if (turned) o.at = this.nearest(o, scene);
      if (o.bite < .7) {
        if (o.bite === 0) { o.px = o.x; o.pz = o.z; o.py = o.y; o.pyaw = o.yaw; o.proll = 0; o.pshown = 1; }
        o.bite += dt; const k = Math.min(1, o.bite / .7); o.shown = o.bite < .7 ? 1 : 0; o.vx = Math.sin(o.yaw) * 7.4; o.vz = Math.cos(o.yaw) * 7.4; o.x += o.vx * dt; o.z += o.vz * dt; o.y = Math.max(w.level, sandHeight(o.x, o.z)) - 1.2 + 1.9 * Math.sin(Math.PI * k); continue;
      }
      const bed = sandHeight(o.x, o.z), depth = depthAt(o.x, o.z, w.level, w.front);
      if (o.dry ? depth < .45 : depth < .16 && o.shown > .4) { this.flop(o, dt, bed); continue; }
      if (o.dry) { o.dry = false; o.roll = 0; }
      const speed = (o.loop ? 3.1 : 2.4) * (1 + .3 * smooth(w.race / 2));
      this.track(o.loop, o.at, scene, _a); const gap = Math.hypot(_a.x - o.x, _a.y - o.z);
      if (gap < 2.4) o.at += speed * dt / Math.max(2.5, Math.hypot(_a.x, _a.y) * .8) * (w.race > .1 ? .8 : 1);
      let dx = (_a.x - o.x) / Math.max(.4, gap) * speed, dz = (_a.y - o.z) / Math.max(.4, gap) * speed;
      for (const s of scene.stools) if (s.state === 'whole' && s.kind === 'log') { const ox = o.x - s.at.x, oz = o.z - s.at.z, d = Math.hypot(ox, oz), room = s.r + .75; if (d < room && d > .01) { const push = (room - d) * 15; dx += ox / d * push; dz += oz / d * push; } }
      for (const other of this.all) if (other !== o && other.shown > .2) { const ox = o.x - other.x, oz = o.z - other.z, d = Math.hypot(ox, oz); if (d < APART && d > .01) { const push = (APART - d) * 4; dx += ox / d * push; dz += oz / d * push; } }
      if (scene.king.at.y < w.level + .5) { const ox = o.x - scene.king.at.x, oz = o.z - scene.king.at.z, d = Math.hypot(ox, oz); if (d < 4 && d > .01) { dx += ox / d * (4 - d) * 6; dz += oz / d * (4 - d) * 6; } }
      const k = 1 - Math.exp(-dt * 3); o.vx += (dx - o.vx) * k; o.vz += (dz - o.vz) * k; o.x += o.vx * dt; o.z += o.vz * dt;
      const want = Math.atan2(o.vx, o.vz), turn = Math.atan2(Math.sin(want - o.yaw), Math.cos(want - o.yaw)); o.yaw += turn * (1 - Math.exp(-dt * 7)); o.roll += (clamp(-turn * .6, -.35, .35) - o.roll) * (1 - Math.exp(-dt * 6));
      // Shown as far as they are asked for, and only where there is water to hide the rest of them in.
      const show = depth > .75 || o.shown > .5 && depth > .3 ? clamp(w.fins * FINS - i, 0, 1) : 0;
      o.shown += clamp(show - o.shown, -dt * 1.6, dt * .9);
      o.y = Math.max(w.level - 1.15 * (1 - smooth(o.shown)) * o.size - .03 + .05 * Math.sin(this.time.value * 1.7 + i * 2), bed + .18);
    }
  }

  /** The sea has gone from under it. It lies on its side with that enormous fin, and jumps, and lies on the other. */
  private flop(o: Fin, dt: number, bed: number): void {
    if (!o.dry) { o.dry = true; o.hop = 0; o.side = this.dice() < .5 ? 1 : -1; o.beat = .5 + .5 * this.dice(); }
    o.hop += dt; const air = .34, floor = bed + .16;
    if (o.hop < o.beat) { // lying there, gasping
      o.roll += (o.side * 1.38 - o.roll) * (1 - Math.exp(-dt * 16)); o.y += (floor - o.y) * (1 - Math.exp(-dt * 18)); return;
    }
    const k = (o.hop - o.beat) / air; if (k >= 1) { o.hop = 0; o.side = -o.side; o.beat = .16 + .9 * this.dice() * this.dice(); o.y = floor; o.roll = o.side * 1.38; return; }
    o.y = floor + .42 * 4 * k * (1 - k); o.roll = lerp(o.side, -o.side, smooth(k)) * 1.38; o.yaw += dt * 2.6 * o.side; o.x += Math.sin(o.yaw) * dt * .5; o.z += Math.cos(o.yaw) * dt * .5;
  }

  private nearest(o: Fin, scene: TideScene): number { let best = 1e9, at = 0; for (let j = 0; j < 32; j++) { const a = j / 32 * Math.PI * 2; this.track(o.loop, a, scene, _a); const d = Math.hypot(_a.x - o.x, _a.y - o.z); if (d < best) { best = d; at = a; } } return at; }

  cut(scene: TideScene): void {
    this.round = scene.round;
    for (const [i, o] of this.all.entries()) {
      o.at = start(i); this.track(o.loop, o.at, scene, _a); o.x = _a.x; o.z = _a.y; o.vx = o.vz = 0; o.roll = 0; o.dry = false; o.hop = 0; o.bite = 9;
      const deep = scene.water.level - sandHeight(o.x, o.z) > .75; o.shown = deep || scene.water.fins > .9 ? clamp(scene.water.fins * FINS - i, 0, 1) : 0;
      this.track(o.loop, o.at + .05, scene, _a); o.yaw = Math.atan2(_a.x - o.x, _a.y - o.z); o.y = scene.water.level - 1.15 * (1 - o.shown) * o.size;
      o.px = o.x; o.pz = o.z; o.py = o.y; o.pyaw = o.yaw; o.proll = 0; o.pshown = o.shown;
    }
  }

  present(a: number, level: number, time: number, deep: number): void {
    this.time.value = time; let any = false;
    for (const [i, o] of this.all.entries()) {
      const shown = lerp(o.pshown, o.shown, a);
      if (shown < .02) { this.mesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); continue; }
      any = true; const y = lerp(o.py, o.y, a), turn = Math.atan2(Math.sin(o.yaw - o.pyaw), Math.cos(o.yaw - o.pyaw));
      _q.setFromEuler(_e.set(0, o.pyaw + turn * a, lerp(o.proll, o.roll, a), 'YXZ'));
      this.mesh.setMatrixAt(i, _m.compose(_p.set(lerp(o.px, o.x, a), y, lerp(o.pz, o.z, a)), _q, _s.setScalar(o.size)));
      // Orange while it means something, and drawing a wake while it swims.
      this.aLive.setXYZW(i, o.dry ? 0 : deep, o.dry || Math.abs(y - level) > .5 ? 0 : clamp((shown - .5) * 2, 0, 1), i * 1.7, 0);
    }
    this.mesh.visible = any; if (any) this.mesh.instanceMatrix.needsUpdate = this.aLive.needsUpdate = true;
  }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _a = new THREE.Vector2();

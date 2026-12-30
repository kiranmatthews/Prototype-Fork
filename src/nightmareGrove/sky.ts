import * as THREE from 'three';
import { PLACE, RIVER, RIVER_FROM, RIVER_TO } from '../levels/nightmare-grove/land';
import type { Storm } from '../storm';
import { Dice, lerp, noise3, smooth } from './model';

// THE SKY OVER THE GROVE, AND THE MOUNTAINS UNDER IT. The course is closed by leaves; where they open he sees what lies ahead
// of him: hills, a range behind them, and out of it one volcano with a broken rim. By itself all that is black on black. It
// is there when it lightens: then the clouds behind it are lit from within, and the whole range stands before them, cut out
// of black paper, for as long as a breath.
//
// Two things light it. The level's own strokes (storm.ts) light the clouds wherever they come from. And far behind the
// mountains it lightens by itself, without a stroke (`farLightning`): that is worked out from the level's clock, so the same
// second always gives the same picture. The two are never seen together.
//
// It takes four draw calls, reads no picture, and hangs behind the level: whatever the level draws stands in front of it.
// Places are in the course's own metres: s from the start, x to his right (z = -s).

/** What the level's own air ought to be where the sky is open, by itself and in the light of a stroke (`fogColor` and
 * `flashColor` of its light keys): its ground then runs out into this night, and not into another one. */
export const NIGHT_AIR = '#050708', FLASH_AIR = '#1e2833';
/** The leaves are open from one station of the course to another. */
type Stretch = readonly [from: number, to: number];
/** Where they are if the level does not say: from just before the bridge to the end. The sky comes and goes over so many metres. */
const OPEN: readonly Stretch[] = [[PLACE.bridge[0] - 25, Infinity]], EASE = 23;
/** The ranges are measured from here, straight down the course. */
const FROM = PLACE.bridge[0];
/** The river: a little wider than its bed, and how far it goes to either side of the bridge. */
const WATER = { from: RIVER_FROM - 3, to: RIVER_TO + 2, half: 160 } as const;
/** THE VOLCANO: metres off, metres to his right of the line he walks on, metres high; half the width of its mouth, left and right. */
const CONE = { away: 5000, right: 700, high: 1015, mouth: [282, 252] } as const;

// ---------------------------------------------------------------------------------------------------- the far lightning
/** Light in the clouds beyond the mountains. `strength` 0 to 1; `aside`: radians to the right of straight ahead (-Z); `up`: radians
 * over the horizon; `began`: the second it began in; `heard`: the second its thunder comes in. */
export interface FarLight { strength: number; aside: number; up: number; began: number; heard: number }
/** Seconds from one to the next: this many, and up to half of the second number more or less (so 4 to 9). */
const BEAT = 6.5, UNEVEN = 2.5;
/** Where it lightens, in turn (degrees): about the volcano every second time, so that it is the one he comes to know. */
const WAYS = [6, -19, 11, 27, 3, -31, 14, -8, 9, 35, -3, 19] as const;
/** A number from 0 to 1 for the `k`-th of them. */
function chance(k: number, salt: number): number { let n = Math.imul(k + 71, 374761393) ^ Math.imul(salt + 13, 668265263); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; }
const swell = (age: number, up: number, down: number): number => age <= 0 ? 0 : age < up ? smooth(age / up) : smooth(1 - (age - up) / down) ** 1.6;
/** Two soft swells, one weaker than the other, and dark again: about two seconds. They are at least .9 s apart, and a stroke of
 * the level, which has two pulses of its own, puts this light out (FarStorm): so there are never more than three pulses in any one
 * second, whatever the storm does. Do not bring them closer together. */
export function farLightning(time: number): FarLight {
  let k = Math.floor(time / BEAT); if (time < start(k)) k--;
  const began = start(k), age = time - began, second = .9 + .3 * chance(k, 2), first = chance(k, 3) < .5, weak = .4 + .25 * chance(k, 4), loud = .72 + .28 * chance(k, 5);
  return {
    strength: loud * Math.max((first ? 1 : weak) * swell(age, .15, .8), (first ? weak : 1) * swell(age - second, .15, 1.15)),
    aside: THREE.MathUtils.degToRad(WAYS[((k % WAYS.length) + WAYS.length) % WAYS.length] + 5 * chance(k, 6) - 2.5), up: .07 + .1 * chance(k, 7), began, heard: began + 2 + 2 * chance(k, 8),
  };
}
const start = (k: number): number => BEAT * k + UNEVEN * chance(k, 1);
/** The far lightning as it is seen and heard: while a stroke of the level lights the picture, and for a moment after it, there is none. */
export class FarStorm {
  private struck = -Infinity;
  at(time: number, flash: number): FarLight {
    if (flash > 0) this.struck = time; else if (this.struck > time) this.struck = -Infinity; // (the clock begins anew with the level)
    const far = farLightning(time); if (far.began < this.struck + 1.2) { far.strength = 0; far.heard = Infinity; }
    return far;
  }
}

// ---------------------------------------------------------------------------------------------------- what the shaders share
const SHARED = /* glsl */`
uniform float time, fade;
uniform vec4 light;          // the light in the clouds: radians to the right, radians up, how strong, how old (s)
uniform float wide;          // 0: one place in the clouds; 1: the whole sky has some of it
uniform vec3 air;            // what the level's own ground fades into
uniform vec2 reach;          // and from where to where it does (metres)
uniform float mid;           // where the bridge crosses the river: metres to the right
uniform float along;         // and how much further down the course than here (0: a copy of an older course may have it elsewhere)
uniform sampler2D marks;     // puffs, two slopes of a ripple, soft cloud
const vec3 COLD = vec3(.60, .77, 1.0), NIGHT = vec3(${new THREE.Color(NIGHT_AIR).toArray().map(v => v.toFixed(5))});
// smoothstep that may also run downward
float ease(float a, float b, float x) { x = clamp((x - a) / (b - a), 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
/** Radians to the right of straight ahead; and how far that is from the light. */
float aside(vec2 way) { return atan(way.x, -way.y); }
float off(float az) { az -= light.x; return az - 6.2831853 * floor(az / 6.2831853 + .5); }
/** How much light there is in the air over the horizon, that way. */
float glow(vec2 way) { float az = off(aside(way)); return light.z * (exp(-az * az * 5.0) + .10 + .35 * wide); }
/** The air just over the horizon. */
vec3 dusk(vec2 way) { return air * (1.0 - .35 * wide * light.z) + COLD * glow(way) * .030; }
/** The country before the mountains, so many metres off: a sea of leaves, and mist in its hollows. As far as the level's own ground
 * goes it fades as that does. */
vec3 country(vec2 way, float far_) {
  vec2 at = cameraPosition.xz + way * far_;
  float tops = texture2D(marks, at / 210.0).r * .6 + texture2D(marks, at / 57.0).r * .4, mist = ease(.50, .72, texture2D(marks, at / vec2(2300.0, 900.0) + time * .0002).a);
  vec3 land = NIGHT * .16 + COLD * (glow(way) + .5 * wide * light.z) * .008 * tops, back = mix(land, dusk(way), clamp(1.0 - exp(-far_ / 3800.0) + .38 * mist * ease(300.0, 1400.0, far_), 0.0, 1.0));
  return mix(land, mix(air, back, ease(reach.y * .6, reach.y * 3.0, far_)), mix(.6, 1.0, ease(reach.y, reach.y * 3.0, far_)) * clamp((far_ - reach.x) / (reach.y - reach.x), 0.0, 1.0));
}
`;
const FINISH = /* glsl */`
  // Under one step of fixed grain: long dark slopes of colour would show their steps in eight bits.
  gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) * sqrt(max(gl_FragColor.rgb, 0.0)) * (1.6 / 255.0);
  #include <colorspace_fragment>
  gl_FragColor.rgb *= cover * fade; gl_FragColor.a = solid * fade;`;

// ---------------------------------------------------------------------------------------------------- the clouds, the smoke, the country
const NIGHT_VERTEX = /* glsl */`
uniform mat4 cameraWorld; uniform float fade;
varying vec3 ray;
void main() {
  // The view ray of each corner, from the projection itself (so an off-centre view stays right). A parallel view has one ray.
  vec3 v = projectionMatrix[2][3] < -.5
    ? vec3((position.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (position.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.0)
    : vec3(0.0, 0.0, -1.0);
  ray = mat3(cameraWorld) * v;
  gl_Position = fade > 0.0 ? vec4(position.xy, 1.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;
const NIGHT_FRAGMENT = /* glsl */`
${SHARED}
uniform vec3 mouth;          // the middle of the crater
varying vec3 ray;
/** How thick the cloud is, 0 to 1. */
float cloud(vec2 p) {
  vec4 a = texture2D(marks, p), b = texture2D(marks, p * 2.0 + .37), c = texture2D(marks, p * 5.0 + .71), e = texture2D(marks, p * 11.0 + .19);
  return a.a * .40 + a.r * .12 + b.r * .16 + b.a * .12 + c.r * .11 + e.a * .09;
}
void main() {
  vec3 d = normalize(ray);
  float level = max(length(d.xz), 1e-4), up = d.y / level, az = aside(d.xz / level); vec2 way = d.xz / level;
  vec3 c = dusk(way);
  if (up > 0.0) {
    // Over the mountains the cloud stands like a wall; further up it comes toward him as a ceiling, and all of it is larger.
    vec2 wall = vec2(az, .95 * log(1.0 + up / .36)) * .7957747, p = wall + time * vec2(.0011, .0002);
    p += (texture2D(marks, p * .5 + .13).gb - .5) * .025;
    float body = cloud(p);
    c = NIGHT * mix(1.5, .45, ease(.0, .34, up)) * (.55 + .85 * body);
    if (light.z > 0.0) {
      // Lit from within: thin cloud before the light glows, thick cloud stands dark in it, and its edges catch it. The light runs
      // on through the cloud while it lasts.
      vec2 to = vec2(off(az), (up - light.y) * 1.6); float far_ = length(to);
      float edge = body - cloud(p - to / max(far_, .02) * .022);
      float sheet = texture2D(marks, wall * .8 + vec2(light.w * .05, .31 - light.w * .03)).a, inner = ease(.34, .64, sheet - .10 * far_);
      float core = exp(-far_ * far_ * 13.0), halo = exp(-far_ * 3.0) + .30 * wide;
      float thick = ease(.36, .62, body), lit = core * (.16 + .84 * inner) * mix(1.0, .10, thick) + halo * (.03 + .13 * inner + 1.1 * max(0.0, edge)) * mix(1.0, .35, thick);
      c += COLD * light.z * lit * .6;
    }
    c = mix(dusk(way), c, ease(.0, .05, up));
    // The smoke of the volcano: it leans with the wind, and spreads under the lid.
    vec3 to = mouth - cameraPosition; float reach = length(to.xz); vec2 fw = to.xz / reach; float ahead = dot(way, fw);
    if (ahead > .8) {
      float x = (way.x * -fw.y + way.y * fw.x) / ahead * reach, h = up / ahead * reach - to.y;
      float line = -h * h * .00062 - 40.0, half_ = 120.0 + .40 * max(h, 0.0);
      vec2 q = vec2(x - line, h) / 900.0; q.y -= time * .004; q += (texture2D(marks, q * .6 + time * .0007).gb - .5) * .10;
      float puff = texture2D(marks, q * vec2(1.0, .8)).r * .6 + texture2D(marks, q * 2.3 + .4).r * .4;
      float thick = ease(1.15, .25, abs(x - line) / half_ - (puff - .5) * 1.1) * ease(-60.0, 30.0, h) * ease(760.0, 160.0, h);
      vec3 smoke = NIGHT * .45 + COLD * glow(way) * .035 * (.35 + 1.3 * puff);
      // From below there is the least red on it. One is not sure.
      smoke += vec3(1.0, .20, .05) * (.0076 + .0016 * sin(time * .7) + .0010 * sin(time * 1.9)) * exp(-max(h, 0.0) / 85.0) * exp(-(x - line) * (x - line) / 26000.0) * (.3 + 1.2 * puff);
      c = mix(c, smoke, thick * .85);
    }
  } else c = country(way, cameraPosition.y / max(-up, .002));
  float cover = 1.0, solid = 1.0;
  gl_FragColor = vec4(c, 1.0);
  ${FINISH}
}`;

// ---------------------------------------------------------------------------------------------------- the mountains
const RANGE_VERTEX = /* glsl */`
${SHARED}
attribute vec4 ridge;        // metres along it, height of its skyline here, how much air is before it, 1: the volcano
varying vec4 vRidge; varying float vHigh; varying vec2 vWay;
void main() {
  vRidge = ridge; vHigh = position.y; vWay = position.xz - cameraPosition.xz;
  gl_Position = fade > 0.0 ? projectionMatrix * viewMatrix * vec4(position, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
  gl_Position.z = 0.0;       // (no lens is too short for it: it is drawn before all the rest, without depth)
}`;
const RANGE_FRAGMENT = /* glsl */`
${SHARED}
varying vec4 vRidge; varying float vHigh; varying vec2 vWay;
void main() {
  vec2 way = normalize(vWay); vec3 dim = dusk(way); float under = vRidge.y - vHigh;
  // Black, and the air before it: the further, the more, and most of it lies in the valleys.
  float mist = exp(-max(vHigh, 0.0) / (110.0 + 520.0 * vRidge.z)) * (.55 + .7 * texture2D(marks, vec2(vRidge.x / 2600.0 + time * .0004, vHigh / 1400.0)).a);
  vec3 c = mix(NIGHT * .10, dim, clamp(vRidge.z + mist * (.34 + vRidge.z), 0.0, 1.0));
  if (light.z > 0.0) {
    float cut;
    if (vRidge.w > .5) {
      // Gullies run down a cone from its rim, and the further down the more of them. (On a cone they are lines of one bearing.)
      float x = vRidge.x, wide_ = (x < 0.0 ? ${CONE.mouth[0].toFixed(1)} : ${CONE.mouth[1].toFixed(1)}) + 1650.0 * log(${CONE.high.toFixed(1)} / clamp(vHigh, 60.0, ${CONE.high.toFixed(1)}));
      float turn = asin(clamp(x / wide_, -1.0, 1.0)), down = 1.0 - vHigh / ${CONE.high.toFixed(1)};
      float a = texture2D(marks, vec2(turn * .55, .2 + down * .10)).a, b = texture2D(marks, vec2(turn * 1.7 + .3, .6 + down * .22)).a;
      cut = ease(.40, .62, mix(a, b, .35 + .4 * down)) * (.35 + .65 * ease(0.0, 90.0, under)) * ease(1.0, .5, down);
    } else cut = ease(.46, .70, texture2D(marks, vec2((vRidge.x + under * .5) / 900.0, under / 1500.0)).a) * ease(400.0, 60.0, under) * .7;
    c += COLD * glow(way) * cut * .0038 * (.35 + 2.0 * vRidge.z);
  }
  float solid = ease(-30.0, 45.0, vHigh), cover = solid;
  gl_FragColor = vec4(c, 1.0);
  ${FINISH}
}`;

/** One mountain in a skyline: where it stands (metres along it), how high, how far it goes down to the left and to the right. */
type Peak = readonly [x: number, high: number, left: number, right: number];
/** The skyline over a row of them: steep at the top, flatter further down, each notched by the weather. */
function skyline(peaks: readonly Peak[], x: number, rough: number, seed: number): number {
  let top = 0; for (const [at, high, left, right] of peaks) { const q = Math.abs(x - at) / (x < at ? left : right); if (q < 1) top = Math.max(top, high * (1 - q) ** 1.3); }
  const crag = (long: number, n: number): number => Math.abs(noise3(x / long, seed + n));
  return top - rough * (.55 * crag(310, 1) + .3 * crag(120, 2) + .15 * crag(47, 3)) * Math.min(1, top / rough / 2);
}
/** The volcano: metres from its middle, metres up. Flanks that hollow toward the foot; the wall of an older crater as a shoulder on
 * its left, a small cone on its right; and a rim that has fallen in toward us. */
const RIM: readonly (readonly [number, number])[] = [[-282, 952], [-258, 990], [-232, 1015], [-208, 1012], [-186, 985], [-156, 981], [-130, 942], [-104, 936], [-78, 903], [-46, 897], [-22, 909], [0, 905], [17, 868], [44, 852], [70, 866], [84, 893], [106, 911], [134, 906], [160, 921], [192, 928], [216, 919], [236, 917], [252, 893]];
export function cone(x: number): number {
  const [l, r] = CONE.mouth, flank = (from: number, high: number, long: number): number => high * (.46 * Math.exp(-Math.max(0, from) / (.36 * long)) + .54 * Math.exp(-Math.max(0, from) / long));
  const crag = 13 * noise3(x / 88, 3) + 7 * noise3(x / 33, 5) + 3 * noise3(x / 14, 8);
  if (x > -l && x < r) { let i = 1; while (RIM[i][0] < x) i++; const [a, b] = [RIM[i - 1], RIM[i]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]) + crag * .55; }
  const out = x < 0 ? -x - l : x - r, body = x < 0 ? flank(out, RIM[0][1], 2350) : flank(out, RIM[RIM.length - 1][1], 2150);
  const shoulder = x < -610 ? flank(-x - 900, 640 - .14 * Math.min(0, x + 610), 2500) : 0, young = 430 * Math.max(0, 1 - Math.abs(x - 1640) / 900) ** 1.15;
  return (Math.max(body, shoulder, young) + crag * smooth(out / 60) * (1 - .5 * smooth(out / 2500))) * (1 - smooth((out - 2300) / 1500)); // (its feet are under the other ranges)
}

function buildRanges(x0: number, from0: number): THREE.BufferGeometry {
  const place: number[] = [], ridge: number[] = [], index: number[] = [], FOOT = -60, dice = new Dice(5150);
  // Each range stands on a ring round the bridge: it is as fine at the side of the picture as in the middle.
  const range = (away: number, from: number, to: number, step: number, haze: number, top: (x: number) => number, mid = 0, volcano = 0): void => {
    const n = Math.ceil((to - from) / step), first = place.length / 3;
    for (let i = 0; i <= n; i++) {
      const a = from + (to - from) * i / n, x = a * away - mid, y = Math.max(top(x), FOOT + 1);
      for (const h of [FOOT, y]) { place.push(x0 + Math.sin(a) * away, h, -from0 - Math.cos(a) * away); ridge.push(x, y, haze, volcano); }
      if (i) { const k = first + i * 2; index.push(k - 2, k, k + 1, k - 2, k + 1, k - 1); }
    }
  };
  /** Mountains about so far apart, lower toward the volcano: nothing stands before it. */
  const row = (away: number, apart: number, low: number, high: number, slope: number, dip: number): Peak[] => {
    const peaks: Peak[] = []; for (let x = -1.45 * away; x < 1.45 * away; x += apart * dice.range(.55, 1.5)) {
      const near = Math.exp(-(((x / away - CONE.right / CONE.away) / .26) ** 2)), up = dice.range(low, high) * (1 - dip * near) * (1 + .22 * smooth(Math.abs(x) / away - .3)); peaks.push([x, up, up * slope * dice.range(.8, 1.7), up * slope * dice.range(.8, 1.7)]);
    }
    return peaks;
  };
  const back = row(6400, 900, 330, 690, 2.6, .25), middle = row(3700, 620, 130, 330, 2.7, .45), front = row(2500, 520, 60, 150, 4.2, .5), SIDE = 1.4;
  range(6400, -SIDE, SIDE, .0030, .34, x => skyline(back, x, 90, 11));
  range(CONE.away, -.68, .92, .0016, .12, cone, CONE.right, 1);
  range(3700, -SIDE, SIDE, .0026, .11, x => skyline(middle, x, 46, 47) + 22);
  // The nearest are hills under leaves: round, with the crowns of the trees against what is behind them.
  range(2500, -SIDE, SIDE, .0020, .035, x => .8 * skyline(front, x, 8, 71) + 26 + 16 * noise3(x / 260, 5) + 4.5 * noise3(x / 23, 2) + 3 * Math.abs(noise3(x / 9, 7)));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(place, 3)); g.setAttribute('ridge', new THREE.Float32BufferAttribute(ridge, 4)); g.setIndex(index);
  return g;
}

// ---------------------------------------------------------------------------------------------------- the river under the bridge
const RIVER_VERTEX = /* glsl */`
${SHARED}
varying vec3 vAt;
void main() { vAt = position; gl_Position = fade > 0.0 ? projectionMatrix * viewMatrix * vec4(position, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`;
const RIVER_FRAGMENT = /* glsl */`
${SHARED}
varying vec3 vAt;
void main() {
  vec3 to = vAt - cameraPosition; float flat_ = max(length(to.xz), .5), down = max(-to.y, .1) / flat_, side = abs(vAt.x - mid), s = -vAt.z - along; vec2 way = to.xz / flat_;
  // The edge of the water is never a straight line.
  float shore = (texture2D(marks, vec2((vAt.x - mid) / 260.0, .37)).a - .5) * 2.0;
  if (min(${WATER.to.toFixed(1)} - s, s - ${WATER.from.toFixed(1)}) < (3.5 + 6.0 * shore) * ease(18.0, 60.0, side)) discard;
  // A slow ripple: long low waves that come across, and small ones on them.
  vec2 slope = (texture2D(marks, vAt.xz / vec2(44.0, 19.0) + time * vec2(.0032, .0105)).gb - .5) * 1.25 + (texture2D(marks, vAt.xz / vec2(17.0, 8.5) + time * vec2(-.012, .021) + .4).gb - .5) * 1.05;
  // It is black. When it lightens the clouds stand in it, broken: the flatter he looks, the more of them.
  vec3 c = air * (.22 + .9 * exp(-down * 7.0)) * (1.0 + .8 * slope.y);
  c += COLD * glow(way) * (.012 + .13 * ease(.02, .34, slope.y + .5 * slope.x)) * exp(-down * 1.6);
  c = mix(mix(c, air, clamp((flat_ - reach.x) / (reach.y - reach.x), 0.0, 1.0)), country(way, flat_), ease(${(WATER.half * .6).toFixed(1)}, ${WATER.half.toFixed(1)}, side)); // (at the sides it goes off into the dark)
  float cover = 1.0, solid = 1.0;
  gl_FragColor = vec4(c, 1.0);
  ${FINISH}
}`;
const HAZE_FRAGMENT = /* glsl */`
${SHARED}
varying vec3 vAt;
void main() {
  vec3 to = vAt - cameraPosition; vec2 way = to.xz / max(length(to.xz), .5); float up = vAt.y - ${RIVER.toFixed(1)}, s = -vAt.z - along;
  float body = texture2D(marks, vAt.xz / vec2(120.0, 64.0) + vec2(time * .0021, up * .23)).a * .7 + texture2D(marks, vAt.xz / vec2(37.0, 23.0) - vec2(time * .004, up * .41)).a * .3;
  float solid = ease(.40, .74, body) * .30 * ease(${WATER.from.toFixed(1)}, ${(WATER.from + 14).toFixed(1)}, s) * ease(${WATER.to.toFixed(1)}, ${(WATER.to - 12).toFixed(1)}, s) * ease(${(WATER.half * .9).toFixed(1)}, ${(WATER.half * .45).toFixed(1)}, abs(vAt.x - mid)) * ease(0.0, 9.0, length(to));
  vec3 c = dusk(way) * 1.15; float cover = solid;
  gl_FragColor = vec4(c, 1.0);
  ${FINISH}
}`;

// ---------------------------------------------------------------------------------------------------- one small tile of marks
/** Puffs of cloud (red), the two slopes of a ripple (green, blue) and soft cloud (alpha), on a tile that closes on itself. */
function buildMarks(): THREE.DataTexture {
  const size = 128, data = new Uint8Array(size * size * 4), dice = new Dice(1968), fade = (t: number): number => t * t * t * (t * (6 * t - 15) + 10);
  const layers = (cells: number, octaves: number, by: number, one: (cells: number) => (u: number, v: number) => number): Float32Array => {
    const out = new Float32Array(size * size); let loud = 1;
    for (let o = 0; o < octaves; o++, cells *= 2, loud *= by) { const at = one(cells); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) out[y * size + x] += loud * at(x / size * cells, y / size * cells); }
    let low = Infinity, high = -Infinity; for (const v of out) { low = Math.min(low, v); high = Math.max(high, v); }
    for (let i = 0; i < out.length; i++) out[i] = (out[i] - low) / (high - low);
    return out;
  };
  const soft = (cells: number): ((u: number, v: number) => number) => {
    const way = Float32Array.from({ length: cells * cells }, () => dice.next() * Math.PI * 2);
    return (u, v) => { const i = Math.floor(u), j = Math.floor(v), x = u - i, y = v - j, slope = (a: number, b: number): number => { const w = way[((j + b) % cells) * cells + (i + a) % cells]; return Math.cos(w) * (x - a) + Math.sin(w) * (y - b); }; return .5 + .72 * lerp(lerp(slope(0, 0), slope(1, 0), fade(x)), lerp(slope(0, 1), slope(1, 1), fade(x)), fade(y)); };
  };
  // (round heads side by side, as cloud and smoke have them: the nearer to a middle, the higher)
  const heads = (cells: number): ((u: number, v: number) => number) => {
    const x = Float32Array.from({ length: cells * cells }, () => dice.next()), y = Float32Array.from({ length: cells * cells }, () => dice.next());
    return (u, v) => { let near = 0; const i = Math.floor(u), j = Math.floor(v); for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) { const k = ((b + cells) % cells) * cells + (a + cells) % cells; near += Math.exp(-7 * ((a + x[k] - u) ** 2 + (b + y[k] - v) ** 2)); } return Math.log(near + .01); };
  };
  const puff = layers(5, 3, .5, heads), wave = layers(8, 3, .45, soft), cloud = layers(5, 5, .55, soft), byte = (v: number): number => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, right = y * size + (x + 1) % size, on = ((y + 1) % size) * size + x;
    data[i * 4] = byte(puff[i]); data[i * 4 + 1] = byte(.5 + (wave[right] - wave[i]) * 5); data[i * 4 + 2] = byte(.5 + (wave[on] - wave[i]) * 5); data[i * 4 + 3] = byte(cloud[i]);
  }
  const marks = new THREE.DataTexture(data, size, size); marks.name = 'Nightmare Grove · cloud and ripple';
  marks.wrapS = marks.wrapT = THREE.RepeatWrapping; marks.magFilter = THREE.LinearFilter; marks.minFilter = THREE.LinearMipmapLinearFilter; marks.generateMipmaps = true; marks.anisotropy = 4; marks.needsUpdate = true;
  return marks;
}

/** The night over the course, the mountains it leads to, and the river under the bridge. `view` is asked for every picture. */
export class GroveSky {
  private readonly root = new THREE.Group();
  private readonly far = new FarStorm();
  private readonly shared;
  private readonly own: { dispose(): void }[] = [];
  /** When the light that is seen now began. */
  private lit = 0; private bolt = 0;
  /** It is drawn once, with nothing in it, as soon as the level is looked at: then the shaders are there when he comes up. */
  private ready = false;

  /** `x`: where the bridge crosses the river. `open`: from where to where along the course the sky is seen (s of both ends). `from`: where the
   * bridge begins. */
  constructor(parent: THREE.Object3D, x = 0, private readonly open: readonly Stretch[] = OPEN, private readonly from = FROM) {
    this.root.name = 'Nightmare Grove · night and mountains';
    const marks = buildMarks(), cameraWorld = { value: new THREE.Matrix4() }, mouth = { value: new THREE.Vector3(x + Math.sin(CONE.right / CONE.away) * CONE.away, CONE.high - 145, -from - Math.cos(CONE.right / CONE.away) * CONE.away) };
    this.shared = { time: { value: 0 }, fade: { value: 0 }, light: { value: new THREE.Vector4() }, wide: { value: 0 }, air: { value: new THREE.Color(NIGHT_AIR) }, reach: { value: new THREE.Vector2(24, 230) }, mid: { value: x }, along: { value: from - FROM }, marks: { value: marks } };
    this.own.push(marks);
    const look = { depthTest: false, depthWrite: false, fog: false, toneMapped: false, transparent: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
    const night = this.sheet('sky', -100, new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...look, vertexShader: NIGHT_VERTEX, fragmentShader: NIGHT_FRAGMENT, uniforms: { ...this.shared, cameraWorld, mouth } }));
    this.sheet('mountains', -99, buildRanges(x, from), new THREE.ShaderMaterial({ ...look, vertexShader: RANGE_VERTEX, fragmentShader: RANGE_FRAGMENT, uniforms: this.shared }));
    this.sheet('river', -98, this.flat(x, [0]), new THREE.ShaderMaterial({ ...look, depthTest: true, depthWrite: true, vertexShader: RIVER_VERTEX, fragmentShader: RIVER_FRAGMENT, uniforms: this.shared }));
    this.sheet('haze on the river', -50, this.flat(x, [.6, 1.5, 2.6]), new THREE.ShaderMaterial({ ...look, depthTest: true, transparent: true, vertexShader: RIVER_VERTEX, fragmentShader: HAZE_FRAGMENT, uniforms: this.shared }));
    // Asked for at the draw itself, so that a mirror or an editor's second camera gets its own rays.
    night.onBeforeRender = (_renderer, scene, camera) => {
      this.ready = true; cameraWorld.value.copy(camera.matrixWorld); night.material.uniformsNeedUpdate = true;
      const { fog } = scene as THREE.Scene; if (fog instanceof THREE.Fog) { this.shared.air.value.copy(fog.color); this.shared.reach.value.set(fog.near, fog.far); }
    };
    parent.add(this.root);
  }
  /** Level sheets over the river, so many metres over its water. */
  private flat(x: number, ups: readonly number[]): THREE.BufferGeometry {
    const sheets: number[] = [], index: number[] = [], { half } = WATER, shift = this.from - FROM, from = WATER.from + shift, to = WATER.to + shift;
    for (const [i, up] of ups.entries()) { const y = RIVER + up; sheets.push(x - half, y, -from, x + half, y, -from, x + half, y, -to, x - half, y, -to); index.push(...[0, 1, 2, 0, 2, 3].map(n => n + i * 4)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(sheets, 3)); g.setIndex(index);
    return g;
  }

  private sheet(name: string, order: number, geometry: THREE.BufferGeometry, material: THREE.ShaderMaterial): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
    const mesh = new THREE.Mesh(geometry, material); mesh.name = material.name = `Nightmare Grove · ${name}`;
    mesh.renderOrder = order; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.raycast = () => {};
    Object.assign(mesh.userData, { noShadow: true, solidSurface: 'none', visualOnly: true, edgeGrinding: false });
    this.root.add(mesh); this.own.push(geometry, material);
    return mesh;
  }

  /** How open the sky is at a station, 0 to 1. A short opening opens faster. */
  private openAt(s: number): number {
    let most = 0; for (const [from, to] of this.open) { const soft = Math.min(EASE, (to - from) / 3); if (s > from && s < to) most = Math.max(most, smooth((s - from) / soft) * (to < Infinity ? smooth((to - s) / soft) : 1)); }
    return most;
  }
  /** `s`: how far the player has come. `storm`: the level's own; its strokes light the clouds. */
  view(time: number, camera: THREE.Camera, s: number, storm?: Pick<Storm, 'flash' | 'flashAt'>): void {
    const { shared } = this, flash = storm?.flash ?? 0, far = this.far.at(time, flash), { value: light } = shared.light;
    // (a new pulse of the storm is a new light: it is brighter than what was there)
    if (flash > this.bolt + .2 || flash > 0 && this.bolt === 0) this.lit = time; this.bolt = flash;
    shared.fade.value = this.openAt(s);
    this.root.visible = shared.fade.value > 0 || !this.ready;
    if (!this.root.visible) return;
    shared.time.value = time; shared.wide.value = flash > 0 ? 1 : 0;
    if (flash > 0 && storm) {
      // Where a stroke comes from is near him: what counts is which way. (Right over him it is ahead of him.)
      const x = storm.flashAt.x - camera.position.x, z = storm.flashAt.z - camera.position.z - 12;
      light.set(Math.atan2(x, -z), .16, flash * 1.5, Math.max(0, time - this.lit));
    } else light.set(far.aside, far.up, far.strength * 1.25, time - far.began);
  }

  dispose(): void { this.root.removeFromParent(); for (const thing of this.own) thing.dispose(); this.own.length = 0; }
}

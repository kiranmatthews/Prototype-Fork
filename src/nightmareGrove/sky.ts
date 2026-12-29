import * as THREE from 'three';
import { Dice, noise3, smooth } from './model';

// THE ONE LOOK AT THE SKY, AND AT THE CITY. The course is closed by leaves until he comes up on to the bridge; there the roof
// opens, once, and what he has been walking to for the whole level lies in front of him: Saigon under curfew, some hundreds of
// lamps in straight lines, two spires, a mast, and far behind it flares that sink over the country. Everything here is dark but
// the points themselves. It is worked out from one clock (the same second always gives the same picture), it takes four draw
// calls, reads no picture, and hangs behind the level: whatever the level draws stands in front of it.
//
// Places are in the course's own metres: `s` from the start, x to his right (z = -s).

/** He sees nothing of it before the first of these, and all of it from the second on. */
const OPENS: readonly [number, number] = [725, 748];
/** The river under the bridge: where it begins and ends along the course, how far it goes to either side, and its height. */
const RIVER = { from: 735, to: 800, half: 160, y: 6 } as const;
/** It bends: past the landing ground it comes round once more, and the town begins on its far side. */
const REACH = { from: 956, to: 1072, half: 900, y: -1 } as const;
/** The town: the quay, and where the last lamps are. */
const QUAY = 1076, TOWN_ENDS = 1700, STREET = .8;
/** What the level's own air ought to be from the bridge on, so that its ground runs out into this night: black, a little brown. */
export const NIGHT_AIR = '#080706';
/** Height of the lid of cloud. */
const LID = 360;
/** A new flare about this often (s), and how long one burns: never more than three. */
const EVERY = 20, BURNS = 54;

/** Lamps that stand again in the water: they are put into rows, each at one distance, and across each row they lie in a strip
 * of light that the water reads. (s of the row, metres to a side) */
const ROWS = [QUAY - 1, 1130, 1215, 1350] as const, ROW_HALF = 700, ROW_CELLS = 1024;

// ---------------------------------------------------------------------------------------------------- what the shaders share
const SHARED = /* glsl */`
uniform float time, fade;
uniform vec4 flares[3];      // where each hangs, and how bright it is (0: none)
uniform vec3 air;            // what the level's own ground fades into
uniform sampler2D marks;     // cloud, two slopes of a ripple, fine grain
uniform vec2 pixel;          // one pixel of the picture, in its own measure (-1 to 1)
const vec3 DUSK = vec3(1.24, 1.0, .74);      // brown-grey: lamps and smoke under cloud
const vec3 FLARE = vec3(1.0, .90, .70);
// smoothstep that may also run downward
float ease(float a, float b, float x) { x = clamp((x - a) / (b - a), 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
/** The light of the town in the air: widest over the town itself, nothing behind him. */
float over(vec2 way) { float az = atan(way.x, -way.y); return .10 + .90 * exp(-az * az * 1.25); }
/** How bright the air is just over the horizon. */
vec3 dusk(vec2 way) { return DUSK * .0062 * over(way); }
`;
const FINISH = /* glsl */`
  // Under one step of fixed grain: long dark slopes of colour would show their steps in eight bits.
  gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) * sqrt(max(gl_FragColor.rgb, 0.0)) * (1.6 / 255.0);
  #include <colorspace_fragment>
  gl_FragColor.rgb *= cover * fade; gl_FragColor.a = solid * fade;`;

// ---------------------------------------------------------------------------------------------------- the night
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
varying vec3 ray;
void main() {
  vec3 d = normalize(ray);
  float px = max(length(dFdx(ray)), length(dFdy(ray))) / length(ray) + 1e-6;
  float level = max(length(d.xz), 1e-4), up = d.y / level; vec2 way = d.xz / level;
  vec3 c = dusk(way);
  if (up > 0.0) {
    // The lid: a flat ceiling of cloud not far up, seen from below. What light there is on it comes from under it.
    float off = (${LID.toFixed(1)} - cameraPosition.y) / max(up, .014); vec2 at = cameraPosition.xz + way * off, uv = at / 1500.0 + time * vec2(.00035, .0002);
    float body = texture2D(marks, uv).r * .56 + texture2D(marks, uv * 2.7 + .37).r * .29 + texture2D(marks, uv * 7.3 + .71).r * .15;
    float fold = mix(.55, ease(.34, .68, body), ease(.03, .16, up));
    c = DUSK * over(way) * (.0057 * exp(-up * 8.5) + .0006) * (.42 + 1.05 * fold) + vec3(.00052, .00050, .00046);
    for (int i = 0; i < 3; i++) if (flares[i].w > 0.0) {
      float under = ${LID.toFixed(1)} - flares[i].y; vec2 to = at - flares[i].xz;
      c += FLARE * flares[i].w * min(1.5, 9000.0 * under / pow(under * under + dot(to, to), 1.5)) * (.0045 + .036 * fold * fold) * ease(.0, .06, up);
    }
  } else c = mix(c * ease(-.05, .0, up), air, ease(-.012, -.10, up));
  // The flares, each with the smoke it leaves over it: that hangs where the flare has been, so it is as crooked as its way down.
  for (int i = 0; i < 3; i++) if (flares[i].w > 0.0) {
    vec3 to = flares[i].xyz - cameraPosition; float dist = length(to), near = length(d - to / dist);
    if (near > .30) continue;
    float power = flares[i].w, r = near / max(px, .00135);
    c += FLARE * power * (.0085 * exp(-near * 20.0) + .055 * exp(-near * 150.0));
    c = mix(c, vec3(1.35, 1.24, 1.0), min(1.0, power) * exp(-r * r * .42));
    vec3 p = d * dist / max(dot(d, to / dist), .2) - to; float h = p.y, x = dot(p.xz, normalize(vec2(-to.z, to.x)));
    if (h > -4.0 && h < 190.0) {
      float line = h * h * .0010 + 52.0 * (texture2D(marks, vec2(h / 520.0 - time * .005 + float(i) * .31, .13 + .27 * float(i))).r - .5) * ease(0.0, 70.0, h);
      float wide = 2.4 + .11 * h, thick = exp(-(x - line) * (x - line) / (wide * wide)) * ease(-3.0, 5.0, h) * ease(190.0, 70.0, h);
      thick *= .55 + .9 * texture2D(marks, vec2(x / 160.0 + .3 * float(i), h / 150.0 - time * .006)).a;
      c += FLARE * power * thick * (.24 / (1.0 + h * h / 420.0) + .012);
    }
  }
  float cover = 1.0, solid = 1.0;
  gl_FragColor = vec4(c, 1.0);
  ${FINISH}
}`;

// ---------------------------------------------------------------------------------------------------- the town
/** What a corner of the town belongs to. */
const WALL = 0, LAMP = 1, BLINK = 2, POOL = 3, WIRE = 4;
/** How much wider than its bright middle a lamp's square is. */
const HALO = 5;
const TOWN_VERTEX = /* glsl */`
${SHARED}
attribute vec3 ink; attribute vec4 shape; attribute vec4 road;
varying vec3 vInk; varying vec4 vShape; varying float vFar; varying vec2 vWay;
void main() {
  vec3 at = position; if (road.w > 0.0) at += road.xyz * fract(time / road.w);
  vec2 to = at.xz - cameraPosition.xz; vFar = length(to); vWay = to / max(vFar, 1.0);
  vInk = ink; vShape = shape;
  gl_Position = fade > 0.0 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
  float kind = shape.w, scale = max(1.0, 2.0 / (pixel.y * 900.0));
  if (kind > .5 && kind < 2.5) gl_Position.xy += shape.xy * shape.z * ${HALO.toFixed(1)} * scale * pixel * gl_Position.w;
  if (kind > 3.5) gl_Position.x += shape.x * max(shape.z * projectionMatrix[0][0], .62 * pixel.x * gl_Position.w);
  gl_Position.z = 0.0;   // (no lens is too short for it: it is drawn before all the rest, without depth)
}`;
const TOWN_FRAGMENT = /* glsl */`
${SHARED}
varying vec3 vInk; varying vec4 vShape; varying float vFar; varying vec2 vWay;
void main() {
  float kind = vShape.w, cover = 1.0, solid = 1.0; vec3 c = vInk;
  if (kind > .5 && kind < 3.5) {
    solid = 0.0;
    float r = length(vShape.xy);
    if (r > 1.0) discard;
    if (kind > 2.5) c *= exp(-r * r * 4.0) * (1.0 - r);
    else {
      float q = r * ${HALO.toFixed(1)};
      c *= exp(-q * q * .95) + .05 * exp(-q * 1.1) * (1.0 - r);
      if (kind > 1.5) c *= .03 + pow(max(0.0, cos((time + 1.3) * 1.9)), 22.0);
      else c *= .93 + .07 * sin(time * (2.0 + fract(vShape.z * 97.0) * 3.0) + vShape.z * 400.0);
    }
    c *= exp(-vFar / 1900.0);
  } else {
    // The air between him and it, which is where the light of the town is: the further, the paler.
    float veil = 1.0 - exp(-vFar / (kind > 3.5 || vShape.z > 1.5 ? 4200.0 : 2100.0));
    c = mix(c, dusk(vWay), veil);
    // A flare behind a roof draws its edge.
    if (kind < .5 && vShape.y > 0.0) {
      float edge = ease(1.0 - 1.6 * fwidth(vShape.y), 1.0, vShape.y);
      if (edge > 0.0) for (int i = 0; i < 3; i++) if (flares[i].w > 0.0) {
        vec2 to = normalize(flares[i].xz - cameraPosition.xz); float side = to.x * vWay.y - to.y * vWay.x;
        c += FLARE * flares[i].w * edge * (vShape.z > .5 && vShape.z < 1.5 ? .003 : .010) * exp(-side * side * 60.0);
      }
    }
  }
  gl_FragColor = vec4(c, 1.0);
  ${FINISH}
}`;

/** Builds the town: every piece is written down with its distance, and the farthest is drawn first. */
class Town {
  private readonly pieces: { s: number; draw: () => void }[] = [];
  private readonly place: number[] = []; private readonly ink: number[] = []; private readonly shape: number[] = []; private readonly road: number[] = []; private readonly index: number[] = [];
  readonly lamps: { x: number; s: number; tint: THREE.Color }[] = [];
  readonly dice = new Dice(19680131);
  points = 0;

  private corner(x: number, y: number, s: number, c: THREE.Color, a: number, b: number, size: number, kind: number, road?: readonly number[]): void {
    this.place.push(x, y, -s); this.ink.push(c.r, c.g, c.b); this.shape.push(a, b, size, kind); this.road.push(...(road ?? [0, 0, 0, 0]));
  }
  private quad(): void { const n = this.place.length / 3 - 4; this.index.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  /** Four corners round, the first two at the foot; `edge`: its top is a skyline (`kind`: 1 of leaves, 2 of what stands out from the rest). */
  sheet(p: readonly (readonly [number, number, number])[], foot: THREE.Color, head = foot, edge = false, kind = 0): void {
    p.forEach(([x, y, s], i) => this.corner(x, y, s, i < 2 ? foot : head, 0, edge ? (i < 2 ? .001 : 1) : 0, kind, WALL)); this.quad();
  }
  /** Something flat with a skyline of its own: heights at equal steps from `x0` to `x1`. */
  ridge(x0: number, x1: number, s: number, foot: number, tops: readonly number[], c: THREE.Color): void {
    const step = (x1 - x0) / (tops.length - 1);
    for (let i = 0; i < tops.length - 1; i++) this.sheet([[x0 + i * step, foot, s], [x0 + (i + 1) * step, foot, s], [x0 + (i + 1) * step, tops[i + 1], s], [x0 + i * step, tops[i], s]], c, c, true, 1);
  }
  add(s: number, draw: () => void): void { this.pieces.push({ s, draw }); }

  lamp(x: number, y: number, s: number, colour: string, loud: number, size = 1, kind = LAMP, road?: readonly number[], before = 0): void {
    const tint = new THREE.Color(colour).multiplyScalar(loud), big = size * this.dice.range(.92, 1.08); this.points++;
    if (kind === LAMP && y > 4 && !road) this.lamps.push({ x, s, tint });
    this.add(s - before, () => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.corner(x, y, s, tint, a, b, big, kind, road); this.quad(); });
  }
  /** What a lamp shows of the ground under it. */
  pool(x: number, s: number, wide: number, deep: number, colour: string, loud: number): void {
    const tint = new THREE.Color(colour).multiplyScalar(loud);
    this.add(s + deep * .5, () => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.corner(x + a * wide, STREET, s + b * deep, tint, a, b, 0, POOL); this.quad(); });
  }
  wire(x0: number, y0: number, w0: number, x1: number, y1: number, w1: number, s: number, c: THREE.Color): void {
    this.add(s, () => { this.corner(x0, y0, s, c, -1, 0, w0, WIRE); this.corner(x0, y0, s, c, 1, 0, w0, WIRE); this.corner(x1, y1, s, c, 1, 0, w1, WIRE); this.corner(x1, y1, s, c, -1, 0, w1, WIRE); this.quad(); });
  }

  /** A house or a block of them, seen from the river: its front, the side he can see, its roof. */
  block(x: number, s: number, wide: number, high: number, deep: number, roof: 'flat' | 'hip' | 'gable', lit = 0): void {
    const { dice } = this, l = x - wide / 2, r = x + wide / 2, y = STREET, back = s + deep, tone = dice.range(.7, 1.25), near = s < QUAY + 40 ? 1.7 : 1;
    const foot = wall(.0019 * tone * near), head = wall(.00075 * tone), flank = wall(.00055), top = wall(roof === 'flat' ? .00062 * tone : .00042), top2 = wall(.0009);
    const extra = roof === 'flat' && dice.next() < .7 ? { x: x + dice.range(-.3, .3) * wide, w: dice.range(2.5, 5), h: dice.range(2, 3.4), d: s + deep * dice.range(.3, .6) } : null;
    const aerial = dice.next() < .4 && s < 1250 ? { x: x + dice.range(-.4, .4) * wide, h: dice.range(2.5, 4) } : null;
    this.add(s, () => {
      const h = y + high;
      if (roof === 'flat') this.sheet([[l, h - .2, s], [r, h - .2, s], [r, h - .2, back], [l, h - .2, back]], top, top2);
      if (extra) this.sheet([[extra.x - extra.w / 2, h - .3, extra.d], [extra.x + extra.w / 2, h - .3, extra.d], [extra.x + extra.w / 2, h + extra.h, extra.d], [extra.x - extra.w / 2, h + extra.h, extra.d]], head, head, true);
      if (l > 0) this.sheet([[l, y, back], [l, y, s], [l, h, s], [l, h, back]], flank); else if (r < 0) this.sheet([[r, y, s], [r, y, back], [r, h, back], [r, h, s]], flank);
      if (roof === 'hip') { const i = Math.min(wide * .3, 5), k = h + Math.min(5.5, wide * .22); this.sheet([[l - .5, h - .3, s], [r + .5, h - .3, s], [r - i, k, s + deep * .5], [l + i, k, s + deep * .5]], top, top2, true); }
      if (roof === 'gable') { const k = h + wide * .3; this.sheet([[l - .3, h - .2, s], [r + .3, h - .2, s], [x + .1, k, s], [x - .1, k, s]], top, top, true); }
      this.sheet([[l, y, s], [r, y, s], [r, h, s], [l, h, s]], foot, head, roof === 'flat');
    });
    if (aerial) this.wire(aerial.x, y + high, .09, aerial.x, y + high + aerial.h, .09, s, wall(.0012));
    // A lamp behind a shutter, here and there: it is curfew, and nobody sleeps.
    const floors = Math.max(1, Math.floor(high / 3.5)), bays = Math.max(1, Math.floor(wide / 3.8));
    for (let i = 0; i < lit; i++) this.lamp(l + (dice.range(0, bays) | 0) * (wide / bays) + wide / bays / 2, y + 2.2 + (dice.range(.3, floors) | 0) * 3.5, s - .3, dice.pick([WARM, BULB, '#ffb868', WARM, TUBE]), dice.range(.16, .5), dice.range(.72, .95), LAMP, undefined, .2);
  }
  /** One of the tall trees that stand along the boulevards. */
  tree(x: number, s: number, high: number): void {
    const { dice } = this, wide = high * dice.range(.3, .5), low = high * dice.range(.38, .55), n = 9, c = wall(.00045), seed = dice.range(0, 90);
    const tops = Array.from({ length: n }, (_, i) => { const t = i / (n - 1) * 2 - 1; return STREET + low + (high - low) * Math.sqrt(Math.max(0, 1 - t * t)) * (.86 + .22 * noise3(i * 1.7, seed)); });
    this.add(s, () => {
      this.sheet([[x - .5, STREET, s], [x + .5, STREET, s], [x + .4, STREET + low + 1, s], [x - .4, STREET + low + 1, s]], c);
      this.ridge(x - wide, x + wide, s, STREET + low - 1, tops, c);
    });
  }
  geometry(): THREE.BufferGeometry {
    this.pieces.sort((a, b) => b.s - a.s); for (const { draw } of this.pieces) draw();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.place, 3)); g.setAttribute('ink', new THREE.Float32BufferAttribute(this.ink, 3));
    g.setAttribute('shape', new THREE.Float32BufferAttribute(this.shape, 4)); g.setAttribute('road', new THREE.Float32BufferAttribute(this.road, 4)); g.setIndex(this.index);
    return g;
  }
}
/** Plaster in the dark, that bright (linear). */
const wall = (light: number): THREE.Color => new THREE.Color().setRGB(light * 1.16, light, light * .8);

/** A boulevard: where it leaves the quay, which way it runs (metres to the right for each metre on), and how it is lit. */
interface Boulevard { x: number; from: number; to: number; lean: number; half: number; every: number; colour: string; dark: readonly (readonly [number, number])[] }
// (paler than the lamps themselves are close by: that small and that dim, a warm lamp would look like the orange street light of later years)
const COLD = '#bfe3dd', TUBE = '#d6f2e4', BULB = '#ffd9a6', WARM = '#ffcd90';
const BOULEVARDS: readonly Boulevard[] = [
  { x: 38, from: QUAY + 14, to: TOWN_ENDS, lean: .03, half: 11, every: 33, colour: COLD, dark: [[1300, 1350]] },
  { x: -112, from: QUAY + 14, to: 1660, lean: -.20, half: 8, every: 23, colour: COLD, dark: [[1190, 1235], [1450, 1500]] },
  { x: 164, from: QUAY + 18, to: 1600, lean: .32, half: 7, every: 25, colour: BULB, dark: [[1310, 1400]] },
  { x: -238, from: QUAY + 18, to: 1560, lean: -.50, half: 7, every: 25, colour: BULB, dark: [[1230, 1300]] },
  { x: 300, from: QUAY + 22, to: 1500, lean: .70, half: 7, every: 27, colour: COLD, dark: [[1170, 1215], [1370, 1410]] },
  { x: -388, from: QUAY + 22, to: 1440, lean: -.92, half: 7, every: 27, colour: COLD, dark: [[1140, 1185]] },
  { x: -46, from: 1222, to: 1560, lean: -.03, half: 5, every: 27, colour: WARM, dark: [[1340, 1380]] },
  { x: 112, from: 1222, to: 1500, lean: .17, half: 5, every: 29, colour: WARM, dark: [] },
];
/** Streets that cross them: how far on, from where to where, metres from lamp to lamp. */
const CROSSINGS: readonly (readonly [s: number, x0: number, x1: number, every: number, colour: string])[] = [[1214, -330, -40, 19, COLD], [1214, 58, 290, 19, BULB], [1352, -330, 30, 21, BULB], [1352, 130, 430, 22, COLD], [1520, -380, -40, 26, COLD], [1520, 70, 380, 28, BULB]];
/** The cathedral's square, and the mast. */
const CATHEDRAL = { x: -84, s: 1404 } as const, MAST = { x: 206, s: 1550, high: 132 } as const;

function buildTown(): Town {
  const town = new Town(), { dice } = town;
  const along = (b: Boulevard, s: number): number => b.x + (s - b.from) * b.lean;
  const free = (x: number, s: number, wide: number): boolean => !BOULEVARDS.some(b => s > b.from - 30 && s < b.to && Math.abs(x - along(b, s)) < b.half + 4 + wide / 2) && !(Math.abs(x - CATHEDRAL.x) < 34 + wide / 2 && s > CATHEDRAL.s - 50 && s < CATHEDRAL.s + 60);

  // The quay: a street lamp every 24 m, two stretches without current, and what each shows of the stones and of the wall under it.
  for (let x = -640; x <= 660; x += 24) {
    if ((x > -178 && x < -128) || (x > 214 && x < 290) || (x < -330 && dice.next() < .4) || (x > 400 && dice.next() < .5) || dice.next() < .07) continue;
    const at = x + dice.range(-1, 1); town.lamp(at, 7.6, QUAY - 1, COLD, dice.range(.62, .95), 1.12); town.pool(at, QUAY + 2, 15, 7, COLD, .010);
  }
  for (const b of BOULEVARDS) for (let s = b.from; s < b.to; s += b.every * (1 + ((s - QUAY) / 205) ** 1.5)) { // (the further, the wider apart: they stay points)
    if (b.dark.some(([from, to]) => s > from && s < to)) continue;
    const thin = smooth((s - 1290) / 520);
    for (const side of [-1, 1]) if (dice.next() > .05 + .25 * thin) town.lamp(along(b, s) + side * b.half, 9, s + (side > 0 ? b.every * .5 : 0), b.colour, dice.range(.55, .9) * (1 - .5 * thin), 1 - .16 * thin);
    if (s < 1330) town.pool(along(b, s), s + 6, b.half * 1.15, b.every * .7, b.colour, .011);
  }
  for (const [s, x0, x1, every, colour] of CROSSINGS) for (let x = x0; x <= x1; x += every) if (dice.next() > .16) town.lamp(x + dice.range(-1.5, 1.5), 9, s, colour, dice.range(.4, .72), .92);
  // Bulbs in the lanes between: few, warm, in no order.
  for (let i = 0; i < 90; i++) { const s = dice.range(1100, 1690), x = dice.range(-1, 1) * (s - 700) * .75; if (free(x, s, 0)) town.lamp(x, dice.range(3, 6), s, dice.pick([WARM, BULB, WARM, TUBE]), dice.range(.22, .5), .85); }
  // A patrol, alone, up the middle street: two headlamps that come down to the river, and are gone.
  { const b = BOULEVARDS[0], from = 1600, to = b.from + 4, run = [(to - from) * b.lean, 0, from - to, 47]; for (const side of [-.8, .8]) town.lamp(along(b, from) - 3 + side, STREET + .9, from, '#ffe2b0', .75, 1, LAMP, run, from - to - 2); }

  // The houses, street behind street. In front the long row on the quay, with the customs house and an hotel in it.
  for (let x = -660; x < 680;) {
    const wide = dice.range(9, 24), at = x + wide / 2; x += wide + (dice.next() < .2 ? dice.range(4, 12) : .3);
    if (!free(at, QUAY + 12, wide)) continue;
    town.block(at, QUAY + dice.range(10, 16), wide, dice.pick([6.5, 7, 7.5, 8, 10, 11.5]), dice.range(12, 20), wide > 17 ? 'hip' : dice.pick(['flat', 'flat', 'gable']), dice.next() < .42 ? 1 : 0);
  }
  for (let s = QUAY + 46; s < TOWN_ENDS + 60; s += dice.range(26, 36) * (1 + (s - QUAY) / 900)) for (let half = (s - 740) * 1.12, x = -half; x < half;) {
    const wide = dice.range(12, 34) * (1 + (s - QUAY) / 1500), at = x + wide / 2, tall = dice.next() < .07; x += wide + (dice.next() < .3 ? dice.range(5, 16) : .5);
    if (dice.next() < .1 || !free(at, s, wide)) continue;
    town.block(at, s + dice.range(-4, 4), wide * (tall ? .8 : 1), tall ? dice.range(13, 18) : dice.range(4.5, 8.5), dice.range(14, 24), tall ? 'flat' : dice.pick(['flat', 'flat', 'hip', 'gable', 'hip']), tall ? dice.range(1, 4) | 0 : dice.next() < .13 ? 1 : 0);
  }
  // The few that stand over the rest: hotels and offices, ten floors at the most.
  for (const [x, s, wide, high, lit] of [[94, 1262, 24, 30, 5], [-34, 1330, 20, 25, 3], [262, 1290, 30, 24, 3], [-226, 1376, 34, 27, 4], [140, 1450, 28, 34, 3], [-372, 1262, 26, 22, 2], [22, 1500, 24, 30, 2]] as const) {
    town.block(x, s, wide, high, 18, 'flat', lit); town.block(x + wide * .16, s + 4, wide * .3, high + 5, 6, 'flat');
  }
  // Trees along the boulevards, thirty metres high, and about the cathedral.
  for (const b of BOULEVARDS.slice(0, 6)) for (let s = b.from + 70; s < 1500; s += dice.range(40, 95)) town.tree(along(b, s) + Math.sign(b.x) * (b.half + 7), s, dice.range(12, 19));
  for (const [x, s] of [[-31, -18], [-26, 26], [30, -14], [36, 20], [22, 40]]) town.tree(CATHEDRAL.x + x, CATHEDRAL.s + s, dice.range(16, 22));

  // THE CATHEDRAL: two square towers of brick with a long spire on each, the nave between and behind them.
  {
    const { x, s } = CATHEDRAL, brick = (l: number): THREE.Color => new THREE.Color().setRGB(l * 1.5, l * .92, l * .7), low = brick(.0030), high = brick(.0009), dark = brick(.0005), y = STREET;
    town.add(s + 14, () => { // the nave and its roof
      town.sheet([[x - 10, y, s + 14], [x + 10, y, s + 14], [x + 10, y + 21, s + 14], [x - 10, y + 21, s + 14]], low, high, false, 2);
      town.sheet([[x - 11.5, y + 20.5, s + 14], [x + 11.5, y + 20.5, s + 14], [x + 5, y + 31, s + 30], [x - 5, y + 31, s + 30]], dark, dark, true, 2);
    });
    town.add(s + 1, () => { // the front between the towers, with its gable
      town.sheet([[x - 8, y, s + 1], [x + 8, y, s + 1], [x + 8, y + 25, s + 1], [x - 8, y + 25, s + 1]], low, high, false, 2);
      town.sheet([[x - 8, y + 25, s + 1], [x + 8, y + 25, s + 1], [x + .3, y + 34, s + 1], [x - .3, y + 34, s + 1]], high, high, true, 2);
    });
    for (const side of [-1, 1]) town.add(s, () => {
      const m = x + side * 12.5, w = 5, box = (a: number, from: number, to: number, c0: THREE.Color, c1: THREE.Color, edge = false): void => town.sheet([[m - a, y + from, s], [m + a, y + from, s], [m + a, y + to, s], [m - a, y + to, s]], c0, c1, edge, 2);
      town.sheet([[m - side * w, y, s], [m - side * w, y, s + 10], [m - side * w, y + 43, s + 10], [m - side * w, y + 43, s]], dark, dark, false, 2);
      // the spire, eight-sided: a lit and a dark half
      town.sheet([[m - w + .6, y + 43, s], [m, y + 43, s], [m + .1, y + 76, s + 4], [m - .1, y + 76, s + 4]], high, high, false, 2); town.sheet([[m, y + 43, s], [m + w - .6, y + 43, s], [m + .1, y + 76, s + 4], [m - .1, y + 76, s + 4]], dark, dark, false, 2);
      box(w, 0, 42, low, high); box(w + .9, 41.4, 43.6, high, high, true); box(w + .7, 24, 25, high, high); // the shaft and two ledges
      for (const c of [-1, 1]) town.sheet([[m + c * (w - .2) - 1, y + 43, s], [m + c * (w - .2) + 1, y + 43, s], [m + c * (w - .2) + .1, y + 50, s], [m + c * (w - .2) - .1, y + 50, s]], high, high, false, 2); // small ones at its corners
      for (const c of [-1.7, 1.7]) town.sheet([[m + c - .8, y + 29, s], [m + c + .8, y + 29, s], [m + c + .8, y + 38, s], [m + c - .8, y + 38, s]], wall(.0002), wall(.0002), false, 2); // the openings before the bells
    });
    for (const [dx, tone] of [[-20, .4], [17, .5], [0, .3]]) town.lamp(x + dx, 6, s - 24, WARM, tone, .95);
    town.pool(x, s - 14, 26, 14, WARM, .010);
  }
  // THE MAST: a steel lattice with stays, and a white lamp on its top that comes and goes.
  {
    const { x, s, high } = MAST, c = wall(.0009), y = STREET;
    town.wire(x - 3, y, .35, x - .5, y + high * .7, .3, s, c); town.wire(x + 3, y, .35, x + .5, y + high * .7, .3, s, c); town.wire(x, y + high * .66, .9, x, y + high, .35, s, c);
    for (let i = 0; i < 7; i++) { const a = 3 - i * .42, h = high * .1 * i; town.wire(x - a, y + h, .2, x + a - .4, y + h + high * .1, .2, s, c); town.wire(x + a, y + h, .2, x - a + .4, y + h + high * .1, .2, s, c); }
    town.lamp(x, y + high + 1, s - 1, '#ffffff', 1.1, 1.5, BLINK); town.lamp(x, y + high * .52, s - 1, WARM, .22, .8);
  }
  return town;
}

// ---------------------------------------------------------------------------------------------------- the water
const NEAR = 0, BEND = 1, BANK = 2;
const WATER_VERTEX = /* glsl */`
${SHARED}
attribute float part;
varying vec3 vAt; varying float vPart;
void main() {
  vAt = position; vPart = part;
  gl_Position = fade > 0.0 ? projectionMatrix * viewMatrix * vec4(position, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
  if (part > .5) gl_Position.z = gl_Position.w * (part > 1.5 ? .99997 : .99999);   // (the far bend lies behind all the level has, however short the lens)
}`;
const WATER_FRAGMENT = /* glsl */`
${SHARED}
uniform sampler2D rows;      // the lamps of the town, row behind row
uniform float rowAt[${ROWS.length}];
varying vec3 vAt; varying float vPart;
void main() {
  vec3 to = vAt - cameraPosition; float flat_ = max(length(to.xz), .5), high = max(cameraPosition.y - vAt.y, .1), down = high / flat_; vec2 way = to.xz / flat_;
  float cover = 1.0, solid = 1.0; vec3 c;
  if (vPart > 1.5) c = mix(air, mix(vec3(.00036, .00038, .00030), dusk(way), .5 * (1.0 - exp(-flat_ / 1700.0))), ease(-3.0, 1.2, vAt.y));
  else {
    float bend = step(.5, vPart), s = -vAt.z;
    // The edge of the water is never a straight line, except along the quay.
    float shore = (texture2D(marks, vec2(vAt.x / 260.0, .37)).r - .5) * 2.0;
    if (bend > .5 ? s < ${REACH.from.toFixed(1)} + 9.0 + 16.0 * shore : min(${RIVER.to.toFixed(1)} - s, s - ${RIVER.from.toFixed(1)}) < (3.5 + 6.0 * shore) * ease(18.0, 60.0, abs(vAt.x))) discard;
    // A slow ripple: long low waves that come across, and small ones on them.
    vec2 g = vAt.xz / mix(vec2(1.0), vec2(1.7, 5.2), bend);
    vec2 slope = (texture2D(marks, g / vec2(44.0, 19.0) + time * vec2(.0032, .0105)).gb - .5) * 1.25 + (texture2D(marks, g / vec2(17.0, 8.5) + time * vec2(-.012, .021) + .4).gb - .5) * 1.05;
    // What it gives back of the sky: next to nothing, a little more the flatter he looks.
    c = DUSK * (.00045 + .0034 * over(way) * exp(-down * 7.0)) * (1.0 + .8 * slope.y);
    // The lamps of the town stand in it. A row is a line across the picture: where his look, thrown back by the water, meets it.
    if (way.y < -.2) for (int i = 0; i < ${ROWS.length}; i++) {
      float reach = (-rowAt[i] - cameraPosition.z) / way.y; if (reach < flat_) continue;
      float tilt = abs(down - (high + 9.0) / reach) * mix(.26, .5, bend);
      float x = cameraPosition.x + way.x * reach + slope.x * reach * (.004 + .05 * tilt);
      float broken = ease(-.02 + 1.1 * tilt, .24 + 1.6 * tilt, slope.y + .10);
      c += texture2D(rows, vec2(x / ${(ROW_HALF * 2).toFixed(1)} + .5, (float(i) + .5) / ${ROWS.length.toFixed(1)})).rgb * broken * exp(-tilt / .05) * (i == 0 ? .34 : .085);
    }
    for (int i = 0; i < 3; i++) if (flares[i].w > 0.0) {
      vec3 f = flares[i].xyz - cameraPosition; float reach = length(f.xz); vec2 fw = f.xz / reach; if (dot(fw, way) < .5) continue;
      float tilt = abs(down - (f.y + 2.0 * high) / reach) * mix(.30, .5, bend), wide = .0045 + .055 * tilt, side = fw.x * way.y - fw.y * way.x + slope.x * (.004 + .05 * tilt);
      float broken = ease(-.16 + .9 * tilt, .30 + 1.3 * tilt, slope.y + .06);
      c += FLARE * flares[i].w * exp(-side * side / (wide * wide)) * exp(-tilt / .075) * (.018 + mix(.36, .50, bend) * broken);
      c += FLARE * flares[i].w * exp(-side * side * 90.0) * exp(-tilt / .09) * .0016 * (1.0 + 1.6 * slope.y);
    }
    // Mist lies on the far bend; at the sides the river goes off into the dark.
    c = mix(c, dusk(way), bend * .22 * ease(${REACH.from.toFixed(1)}, ${REACH.to.toFixed(1)}, s));
    if (bend < .5) c = mix(c, air, ease(${(RIVER.half * .72).toFixed(1)}, ${RIVER.half.toFixed(1)}, abs(vAt.x)));
  }
  gl_FragColor = vec4(c, 1.0);
  ${FINISH}
}`;

function buildWater(): THREE.BufferGeometry {
  const place: number[] = [], part: number[] = [], index: number[] = [], dice = new Dice(735);
  const quad = (kind: number, p: readonly (readonly [number, number, number])[]): void => { const n = place.length / 3; for (const [x, y, s] of p) { place.push(x, y, -s); part.push(kind); } index.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  const flat = (kind: number, half: number, from: number, to: number, y: number): void => quad(kind, [[-half, y, from], [half, y, from], [half, y, to], [-half, y, to]]);
  flat(BEND, REACH.half, REACH.from, REACH.to, REACH.y);
  // The near bank of the bend: brush, and the palms that say whose country it is.
  const s = REACH.from + 2, foot = REACH.y - 2, top = (x: number): number => REACH.y + 2.3 + .9 * noise3(x / 37, 4) + 1.1 * noise3(x / 9.3, 9) + 1.5 * Math.abs(noise3(x / 2.7, 2)) + 1.2 * smooth((Math.abs(x) - 20) / 60);
  for (let x = -420; x < 420; x += 1.6) quad(BANK, [[x, foot, s], [x + 1.6, foot, s], [x + 1.6, top(x + 1.6), s], [x, top(x), s]]);
  const strip = (x0: number, y0: number, w0: number, x1: number, y1: number, w1: number): void => { // a thin thing from one point to another
    const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l, ny = (x1 - x0) / l; quad(BANK, [[x0 - nx * w0, y0 - ny * w0, s - 1], [x0 + nx * w0, y0 + ny * w0, s - 1], [x1 + nx * w1, y1 + ny * w1, s - 1], [x1 - nx * w1, y1 - ny * w1, s - 1]]);
  };
  for (const at of [-206, -198, -151, -147, -118, -96, -91, -84, -52, -44, 41, 63, 69, 74, 109, 133, 139, 176, 190, 238]) {
    const areca = dice.next() < .5, high = areca ? dice.range(10, 14) : dice.range(9, 13), lean = areca ? dice.range(-.3, .3) : dice.range(-3, 3), n = areca ? 9 : 11, long = areca ? 2 : dice.range(3.6, 4.6), x = at + dice.range(-2, 2), y = foot + 2, hx = x + lean, hy = y + high;
    strip(x, y, .22, x + lean * .4, y + high * .55, .17); strip(x + lean * .4, y + high * .55, .17, hx, hy, .13);
    for (let i = 0; i < n; i++) { // each frond goes out and falls over
      const a = (i + dice.range(-.3, .3)) / (n - 1) * Math.PI * 1.24 - .38, mx = hx + Math.cos(a) * long * .55, my = hy + Math.sin(a) * long * .5 + long * .1, ex = hx + Math.cos(a) * long, ey = my - long * dice.range(.12, .4) + Math.sin(a) * long * .2;
      strip(hx, hy, .1, mx, my, .3); strip(mx, my, .3, ex, ey, .05);
    }
  }
  flat(NEAR, RIVER.half, RIVER.from, RIVER.to, RIVER.y);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(place, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1)); g.setIndex(index);
  return g;
}

// ---------------------------------------------------------------------------------------------------- what lies over it
const HAZE_VERTEX = /* glsl */`
${SHARED}
varying vec3 vAt;
void main() { vAt = position; gl_Position = fade > 0.0 ? projectionMatrix * viewMatrix * vec4(position, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`;
const HAZE_FRAGMENT = /* glsl */`
${SHARED}
varying vec3 vAt;
void main() {
  vec3 to = vAt - cameraPosition; vec2 way = to.xz / max(length(to.xz), .5); float up = vAt.y - ${RIVER.y.toFixed(1)}, s = -vAt.z;
  float body = texture2D(marks, vAt.xz / vec2(120.0, 64.0) + vec2(time * .0021, up * .23)).r * .7 + texture2D(marks, vAt.xz / vec2(37.0, 23.0) - vec2(time * .004, up * .41)).r * .3;
  float solid = ease(.40, .74, body) * .30 * ease(${RIVER.from.toFixed(1)}, ${(RIVER.from + 14).toFixed(1)}, s) * ease(${RIVER.to.toFixed(1)}, ${(RIVER.to - 12).toFixed(1)}, s) * ease(${(RIVER.half * .9).toFixed(1)}, ${(RIVER.half * .45).toFixed(1)}, abs(vAt.x)) * ease(0.0, 9.0, length(to));
  vec3 c = dusk(way) * .85;
  for (int i = 0; i < 3; i++) if (flares[i].w > 0.0) { vec2 f = normalize(flares[i].xz - cameraPosition.xz); c += FLARE * flares[i].w * .0035 * pow(max(0.0, dot(f, way)), 14.0); }
  float cover = solid;
  gl_FragColor = vec4(c, 1.0);
  ${FINISH}
}`;

// ---------------------------------------------------------------------------------------------------- one small tile of marks
/** Cloud (red), the two slopes of a ripple (green, blue) and fine grain (alpha), on a tile that closes on itself. */
function buildMarks(): THREE.DataTexture {
  const size = 128, data = new Uint8Array(size * size * 4), dice = new Dice(1968), fade = (t: number): number => t * t * t * (t * (6 * t - 15) + 10);
  const field = (cells: number, octaves: number, by: number): Float32Array => {
    const out = new Float32Array(size * size); let loud = 1, total = 0;
    for (let o = 0; o < octaves; o++, cells *= 2, loud *= by) {
      const at = Float32Array.from({ length: cells * cells }, () => dice.next()); total += loud;
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const u = x / size * cells, v = y / size * cells, i = Math.floor(u), j = Math.floor(v), a = fade(u - i), b = fade(v - j), i1 = (i + 1) % cells, j1 = (j + 1) % cells;
        out[y * size + x] += loud * ((at[j * cells + i] * (1 - a) + at[j * cells + i1] * a) * (1 - b) + (at[j1 * cells + i] * (1 - a) + at[j1 * cells + i1] * a) * b);
      }
    }
    for (let i = 0; i < out.length; i++) out[i] /= total;
    return out;
  };
  const cloud = field(5, 5, .55), wave = field(8, 3, .45), grain = field(24, 2, .6), byte = (v: number): number => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, right = y * size + (x + 1) % size, on = ((y + 1) % size) * size + x;
    data[i * 4] = byte(cloud[i]); data[i * 4 + 1] = byte(.5 + (wave[right] - wave[i]) * 5); data[i * 4 + 2] = byte(.5 + (wave[on] - wave[i]) * 5); data[i * 4 + 3] = byte(grain[i]);
  }
  const marks = new THREE.DataTexture(data, size, size); marks.name = 'Nightmare Grove · cloud and ripple';
  marks.wrapS = marks.wrapT = THREE.RepeatWrapping; marks.magFilter = THREE.LinearFilter; marks.minFilter = THREE.LinearMipmapLinearFilter; marks.generateMipmaps = true; marks.anisotropy = 4; marks.needsUpdate = true;
  return marks;
}
/** The strips of light that the water reads: each lamp is put into the row nearest to it, where he would see it from the bridge. */
function buildRows(lamps: Town['lamps']): THREE.DataTexture {
  const light = new Float32Array(ROW_CELLS * ROWS.length * 3), data = new Uint8Array(ROW_CELLS * ROWS.length * 4), eye = 790;
  for (const { x, s, tint } of lamps) {
    if (s > 1420) continue;
    let row = 0; ROWS.forEach((at, i) => { if (Math.abs(at - s) < Math.abs(ROWS[row] - s)) row = i; });
    const at = (x * (ROWS[row] - eye) / (s - eye) / (ROW_HALF * 2) + .5) * ROW_CELLS, wide = 1.0;
    for (let i = Math.max(0, Math.floor(at - 4)); i <= Math.min(ROW_CELLS - 1, at + 4); i++) { const k = Math.exp(-(((i + .5 - at) / wide) ** 2)); for (const [j, v] of [tint.r, tint.g, tint.b].entries()) light[(row * ROW_CELLS + i) * 3 + j] += v * k; }
  }
  for (let i = 0; i < ROW_CELLS * ROWS.length; i++) { for (let j = 0; j < 3; j++) data[i * 4 + j] = Math.min(255, Math.round(light[i * 3 + j] * 255)); data[i * 4 + 3] = 255; }
  const rows = new THREE.DataTexture(data, ROW_CELLS, ROWS.length); rows.name = 'Nightmare Grove · lamps in the water';
  rows.magFilter = rows.minFilter = THREE.LinearFilter; rows.wrapS = rows.wrapT = THREE.ClampToEdgeWrapping; rows.needsUpdate = true;
  return rows;
}

// ---------------------------------------------------------------------------------------------------- the flares
/** A number from 0 to 1 for the `k`-th flare. */
function chance(k: number, salt: number): number { let n = Math.imul(k + 71, 374761393) ^ Math.imul(salt + 13, 668265263); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; }
/** How far to the side each of them hangs, in turn (degrees, from the bridge). */
const ASIDE = [-17, 9, 21, -27, 3.5, -6, 16] as const;
/** Where the flares are at that time: x, y, z and how bright. Not one of them comes nearer than a thousand metres behind the quay. */
function hangFlares(time: number, out: THREE.Vector4[]): void {
  for (const f of out) f.set(0, 0, 0, 0);
  const now = Math.floor(time / EVERY);
  for (let k = now - 3; k <= now + 1; k++) {
    const age = time - k * EVERY - 4 * chance(k, 1) + 2; if (age < 0 || age >= BURNS) continue;
    const slot = ((k % 3) + 3) % 3, away = 1420 + 520 * chance(k, 2), side = THREE.MathUtils.degToRad(ASIDE[((k % 7) + 7) % 7] + 4 * chance(k, 3) - 2);
    // It lights up with a flash, burns with a slight shake, and dies in a few red seconds.
    const flash = smooth(age / .5) * (1 + .5 * Math.exp(-age * 1.6)), dying = smooth((BURNS - age) / 6), shake = 1 + .05 * Math.sin(time * 11 + k) + .04 * Math.sin(time * 17.3 + k * 2);
    out[slot].set(Math.tan(side) * away + 5 * Math.sin(time * 1.75 + slot) + 1.6 * age, 292 - 30 * chance(k, 4) - 2.6 * age, -765 - away, flash * dying * shake);
  }
}

/** The night over the last of the course, the town under it, and the river. `view` is asked for every picture. */
export class GroveSky {
  private readonly root = new THREE.Group();
  private readonly flares = [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()];
  private readonly shared = {
    time: { value: 0 }, fade: { value: 0 }, flares: { value: this.flares }, air: { value: new THREE.Color(NIGHT_AIR) }, marks: { value: null as THREE.Texture | null }, pixel: { value: new THREE.Vector2(2 / 1280, 2 / 720) },
  };
  private readonly own: { dispose(): void }[] = [];
  /** It is drawn once, with nothing in it, as soon as the level is looked at: then the shaders are there when he comes up. */
  private ready = false;

  constructor(parent: THREE.Object3D) {
    this.root.name = 'Nightmare Grove · night and town';
    const town = buildTown(), marks = this.shared.marks.value = buildMarks(), rows = buildRows(town.lamps), cameraWorld = { value: new THREE.Matrix4() };
    this.own.push(marks, rows);
    const look = { depthTest: false, depthWrite: false, fog: false, toneMapped: false, transparent: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
    const night = this.sheet('sky', -100, new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...look, vertexShader: NIGHT_VERTEX, fragmentShader: NIGHT_FRAGMENT, uniforms: { ...this.shared, cameraWorld } }));
    this.sheet('town', -99, town.geometry(), new THREE.ShaderMaterial({ ...look, vertexShader: TOWN_VERTEX, fragmentShader: TOWN_FRAGMENT, uniforms: this.shared }));
    this.sheet('river', -98, buildWater(), new THREE.ShaderMaterial({ ...look, depthTest: true, depthWrite: true, vertexShader: WATER_VERTEX, fragmentShader: WATER_FRAGMENT, uniforms: { ...this.shared, rows: { value: rows }, rowAt: { value: [...ROWS] } } }));
    const sheets: number[] = [], index: number[] = [];
    for (const [i, up] of [.6, 1.5, 2.6].entries()) { const h = RIVER.half, y = RIVER.y + up; sheets.push(-h, y, -RIVER.from, h, y, -RIVER.from, h, y, -RIVER.to, -h, y, -RIVER.to); index.push(...[0, 1, 2, 0, 2, 3].map(n => n + i * 4)); }
    const haze = new THREE.BufferGeometry(); haze.setAttribute('position', new THREE.Float32BufferAttribute(sheets, 3)); haze.setIndex(index);
    this.sheet('haze on the river', -50, haze, new THREE.ShaderMaterial({ ...look, depthTest: true, transparent: true, vertexShader: HAZE_VERTEX, fragmentShader: HAZE_FRAGMENT, uniforms: this.shared }));
    // Asked for at the draw itself, so that a mirror or an editor's second camera gets its own rays, and its own size of a pixel.
    const size = new THREE.Vector4();
    night.onBeforeRender = (renderer, scene, camera) => {
      this.ready = true; cameraWorld.value.copy(camera.matrixWorld); night.material.uniformsNeedUpdate = true; renderer.getCurrentViewport(size); this.shared.pixel.value.set(2 / Math.max(1, size.z), 2 / Math.max(1, size.w));
      const fog = (scene as THREE.Scene).fog; if (fog) this.shared.air.value.copy(fog.color);
    };
    parent.add(this.root);
  }

  private sheet(name: string, order: number, geometry: THREE.BufferGeometry, material: THREE.ShaderMaterial): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
    const mesh = new THREE.Mesh(geometry, material); mesh.name = material.name = `Nightmare Grove · ${name}`;
    mesh.renderOrder = order; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.raycast = () => {};
    Object.assign(mesh.userData, { noShadow: true, solidSurface: 'none', visualOnly: true, edgeGrinding: false });
    this.root.add(mesh); this.own.push(geometry, material);
    return mesh;
  }

  /** `s`: how far the player has come. */
  view(time: number, _camera: THREE.Camera, s: number): void {
    const { shared } = this;
    shared.fade.value = smooth((s - OPENS[0]) / (OPENS[1] - OPENS[0]));
    this.root.visible = shared.fade.value > 0 || !this.ready;
    if (!this.root.visible) return;
    shared.time.value = time; hangFlares(time, this.flares);
  }

  dispose(): void { this.root.removeFromParent(); for (const thing of this.own) thing.dispose(); this.own.length = 0; }
}

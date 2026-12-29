import * as THREE from 'three';
import type { EncounterMood } from './encounter';
import { clamp, Dice, lerp, smooth } from './gorgonKit';

// THE SKY OVER MAYFIELD, AND THE HOUR. Every stop of the fight has an hour of its own: a late morning, a low sun, a storm coming up
// ahead, and the inside of it; and when it is over there is an evening. An hour is one row of a table, and everything that is lit
// or tinted by it asks for it here: the sky, the lamps of the game, the haze, the wheat, how hard it blows.
//
// The middle of the sky is where the fight is seen against, so there is next to nothing in it. What there is to look at is low down,
// out at the sides, or right overhead. The brightest of it is always over the end of the road, because that is where his pole is.

/** 0 to 3: the hours of the four stops. 4: what comes after. */
export type Hour = 0 | 1 | 2 | 3 | 4;

interface Look {
  /** The sky overhead, half way, over the hills; and the haze that the land goes off into. */
  top: string; mid: string; low: string; haze: string;
  hills: string; woods: string;
  /** Cloud, on the side the sun is and on the other. */
  lit: string; dim: string;
  /** Where the sun is seen (degrees from the way he goes, + to the right; degrees up), its colour, how much of it is there, and how much of its glow. */
  sun: readonly [number, number]; disc: string; seen: number; glow: number;
  /** How much there is of each kind of cloud: a few white ones; one great one ahead; one overhead. */
  fair: number; head: number; lid: number;
  /** The light over the end of the road. */
  beacon: number;
  ambient: string; bounce: string; lift: number;
  key: string; keyFrom: readonly [number, number, number]; keyed: number;
  fill: string; fillFrom: readonly [number, number, number]; filled: number;
  near: number; far: number;
  /** Wheat: as it is, down between the ears, and where a gust has turned it over. */
  gold: string; shade: string; sheen: string;
  /** How fast the gusts go (m/s), how hard they are, and how much of the harvest is in the air. */
  wind: number; gusty: number; chaff: number;
}
const LOOKS: Record<Hour, Look> = {
  // Late morning. The sun is behind him and to the right, so that whoever hangs ahead of him has it in the face.
  0: { top: '#1c6fc6', mid: '#58abe8', low: '#b4dcf2', haze: '#d9e8e8', hills: '#8db4d2', woods: '#6f96b4', lit: '#ffffff', dim: '#b3cbe0', sun: [62, 50], disc: '#fff6dc', seen: 0, glow: .1, fair: 1, head: 0, lid: 0, beacon: .55,
    ambient: '#e2eefa', bounce: '#b0924e', lift: 1.25, key: '#fff0cc', keyFrom: [.52, .80, .34], keyed: 2.25, fill: '#bcd2ff', fillFrom: [-.6, .4, .5], filled: .45, near: 150, far: 800,
    gold: '#e2b54c', shade: '#a67a31', sheen: '#f9e39c', wind: 27, gusty: .72, chaff: 0 },
  // The sun low on the right, and everything that stands has a shadow twice its height.
  1: { top: '#5a6da6', mid: '#b9a9b4', low: '#ffd8a4', haze: '#efc794', hills: '#b08a92', woods: '#8d6a72', lit: '#ffe4bb', dim: '#b58c92', sun: [37, 9.5], disc: '#fff2c8', seen: 1, glow: 1, fair: .8, head: 0, lid: 0, beacon: .5,
    ambient: '#ecd6cf', bounce: '#96704a', lift: .95, key: '#ffd29a', keyFrom: [.74, .56, .22], keyed: 2.6, fill: '#9fb2e6', fillFrom: [-.6, .5, .45], filled: .6, near: 120, far: 660,
    gold: '#e6b254', shade: '#96703a', sheen: '#ffe4a8', wind: 23, gusty: .5, chaff: .1 },
  // One cloud, as big as everything else. The sun is still on the field in front of it.
  2: { top: '#23223a', mid: '#47446a', low: '#b7a48f', haze: '#dcc590', hills: '#6f6880', woods: '#514c66', lit: '#c2aaae', dim: '#37344f', sun: [-70, 24], disc: '#ffe9b8', seen: 0, glow: .3, fair: 0, head: 1, lid: 0, beacon: 1,
    ambient: '#aeadd0', bounce: '#8a6a34', lift: .95, key: '#ffdc94', keyFrom: [-.76, .60, .38], keyed: 3.0, fill: '#8d93c8', fillFrom: [.7, .3, .4], filled: .5, near: 130, far: 700,
    gold: '#f0bb42', shade: '#96682a', sheen: '#ffe694', wind: 36, gusty: 1, chaff: .8 },
  // Under it. What light there is comes down through the eye of it.
  3: { top: '#1b1a2a', mid: '#39364f', low: '#77728c', haze: '#6b6980', hills: '#454259', woods: '#34324a', lit: '#a5a1bf', dim: '#26243a', sun: [0, 24], disc: '#dfe0ff', seen: 0, glow: 0, fair: 0, head: 0, lid: 1, beacon: .7,
    ambient: '#9599c0', bounce: '#5a4a30', lift: .80, key: '#dcdcee', keyFrom: [.10, 1, .24], keyed: 1.66, fill: '#9a9fd8', fillFrom: [-.4, .3, .8], filled: .5, near: 90, far: 520,
    gold: '#c4943f', shade: '#5f431f', sheen: '#f2d58c', wind: 42, gusty: 1.15, chaff: 1 },
  // It is over.
  4: { top: '#3f7cc2', mid: '#bcd6e2', low: '#ffdf98', haze: '#f8d68c', hills: '#b3a0a0', woods: '#8f7c78', lit: '#fff1cc', dim: '#dcab8c', sun: [24, 13], disc: '#ffeeb8', seen: 1, glow: .7, fair: .9, head: 0, lid: 0, beacon: .5,
    ambient: '#f0e2cc', bounce: '#a88244', lift: 1.15, key: '#ffd48c', keyFrom: [.56, .60, .42], keyed: 2.4, fill: '#c6bbe6', fillFrom: [-.6, .4, .3], filled: .5, near: 130, far: 740,
    gold: '#e2b050', shade: '#9a7038', sheen: '#ffe4a2', wind: 6, gusty: .22, chaff: 0 },
};
const COLORS = ['top', 'mid', 'low', 'haze', 'hills', 'woods', 'lit', 'dim', 'disc', 'ambient', 'bounce', 'key', 'fill', 'gold', 'shade', 'sheen'] as const;
const NUMBERS = ['seen', 'glow', 'fair', 'head', 'lid', 'beacon', 'lift', 'keyed', 'filled', 'near', 'far', 'wind', 'gusty', 'chaff'] as const;
export type Mix = Record<typeof COLORS[number], THREE.Color> & Record<typeof NUMBERS[number], number> & { keyFrom: THREE.Vector3; fillFrom: THREE.Vector3; sun: THREE.Vector2 };
const mixOf = (l: Look): Mix => {
  const m = { keyFrom: new THREE.Vector3(...l.keyFrom).normalize(), fillFrom: new THREE.Vector3(...l.fillFrom).normalize(), sun: new THREE.Vector2(...l.sun) } as Mix;
  for (const c of COLORS) m[c] = new THREE.Color(l[c]); for (const n of NUMBERS) m[n] = l[n]; return m;
};
const HOURS = [0, 1, 2, 3, 4].map(h => mixOf(LOOKS[h as Hour]));
function copyMix(a: Mix, b: Mix): void { for (const c of COLORS) a[c].copy(b[c]); for (const n of NUMBERS) a[n] = b[n]; a.keyFrom.copy(b.keyFrom); a.fillFrom.copy(b.fillFrom); a.sun.copy(b.sun); }

/** Numbers out of a place, for whatever is drawn by the pixel. */
export const NOISE_GLSL = /* glsl */`
  float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float n1(vec2 p){ vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + 1.), f.x), f.y); }`;

/** The great cloud: four banks of it, one behind the other, each of round heads shoulder to shoulder and solid underneath, and all of them coming down at the left, where the sun is. What
 * is kept is how far inside of each a place is (degrees), so that their edges are sharp however large the picture; and it is worked out once, for it is a good deal of work. */
const BANKS = { wide: 132, high: 54, deep: 5, cols: 384, rows: 160 } as const;
function banks(): THREE.DataTexture {
  const { wide, high, deep, cols, rows } = BANKS, data = new Uint8Array(cols * rows * 4), f = (v: number): number => v - Math.floor(v);
  const h1 = (x: number, y: number): number => { let a = f(x * .1031), b = f(y * .1031), c = f(x * .1031); const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return f((a + b) * c); };
  const shoulder = (a: number): number => 1.1 * Math.min(a + 24, 0) - .20 * Math.max(a - 34, 0);
  // (each head once: its middle and how big it is)
  const row = (top: number, w: number, s: number): { w: number; base: number; at: Map<number, readonly [number, number, number]> } => { const at = new Map<number, readonly [number, number, number]>(); for (let n = Math.floor(-wide / 2 / w) - 2; n * w < wide / 2 + w * 2; n++) { const r = w * (.56 + .22 * h1(n, s)), x = (n + .5 + .5 * (h1(n, s + 9) - .5)) * w; at.set(n, [x, top + shoulder(x) - r - w * .6 * h1(n, s + 4), r]); } return { w, base: top - w * .95, at }; };
  const all = [0, 1, 2, 3].map(k => { const w = 14.5 - 2.9 * k, top = 42 - 10.2 * k, s = 3 + k * 17; return [row(top, w, s), row(top - w * .16, w * .46, s + 5)]; });
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = ((i + .5) / cols - .5) * wide, y = (j + .5) / rows * high;
    for (let k = 0; k < 4; k++) { let in_ = -deep; for (const r of all[k]) { const n = Math.floor(x / r.w); in_ = Math.max(in_, r.base + shoulder(x) - y); for (let q = n - 1; q <= n + 1; q++) { const c = r.at.get(q)!; in_ = Math.max(in_, c[2] - Math.hypot(x - c[0], y - c[1])); } } data[(j * cols + i) * 4 + k] = Math.round(clamp(in_ / deep / 2 + .5, 0, 1) * 255); }
  }
  const map = new THREE.DataTexture(data, cols, rows, THREE.RGBAFormat, THREE.UnsignedByteType); map.magFilter = map.minFilter = THREE.LinearFilter; map.colorSpace = THREE.NoColorSpace; map.name = 'The great cloud'; map.needsUpdate = true; return map;
}

const SKY_GLSL = /* glsl */`
  varying vec3 vWay; ${NOISE_GLSL}
  uniform vec3 uTop, uMid, uLow, uHaze, uHills, uWoods, uLit, uDim, uDisc, uDayTop, uDayMid, uDayLow; uniform vec4 uSun, uKind, uFlash; uniform float uTime, uBeacon, uPoleAt, uTear; uniform sampler2D uBanks;
  #define DEG 57.29578
  // How far inside of each of the four banks of the great cloud p is (degrees).
  vec4 bank(vec2 p){ return (texture2D(uBanks, vec2(p.x / ${BANKS.wide.toFixed(1)} + .5, p.y / ${BANKS.high.toFixed(1)})) - .5) * ${(BANKS.deep * 2).toFixed(1)}; }
  // A heap of cloud, flat underneath: how far outside of it q is, in its own size.
  float heap(vec2 q){ float d = length(q - vec2(-.66, .08)) - .22; d = min(d, length(q - vec2(-.34, .24)) - .34); d = min(d, length(q - vec2(.10, .38)) - .46); d = min(d, length(q - vec2(.50, .20)) - .32); d = min(d, length(q - vec2(.82, .06)) - .18); return max(d, -q.y); }
  void fair(inout vec3 c, vec2 p, vec3 at, float much){
    vec2 q = vec2(p.x - at.x, p.y - at.y) / at.z; if (abs(q.x) > 1.1 || q.y < -.1 || q.y > 1.) return;
    float soft = .012 + .012 / at.z, d = heap(q), in_ = 1. - smoothstep(-soft, soft, d); if (in_ <= 0.) return;
    float under = 1. - smoothstep(-soft, soft, heap(q + vec2(uSun.x < p.x ? -.09 : .09, .17))), belly = smoothstep(.42, .0, q.y);
    c = mix(c, mix(uLit, mix(uLit, uDim, .45 + .55 * belly), under), in_ * much); }
  float ridge(float a, float s){ return .5 + .26 * sin(a * .093 + s) + .15 * sin(a * .21 + s * 2.3) + .09 * sin(a * .47 + s * 4.1); }
  void main(){
    vec3 d = normalize(vWay); float e = asin(clamp(d.y, -1., 1.)) * DEG, a = atan(d.x, -d.z) * DEG; vec2 p = vec2(a, e);
    vec3 c = mix(uLow, uMid, smoothstep(1., 14., e)); c = mix(c, uTop, smoothstep(10., 38., e)); c = mix(uHaze, c, smoothstep(-.4, 5.5, e));
    vec2 s = vec2((a - uSun.x) * cos(e / DEG), e - uSun.y); float r = length(s);
    c += uDisc * uSun.w * (.30 * exp(-r * r / 90.) + .17 * exp(-r / 15.)); c = mix(c, uDisc * 1.06, uSun.z * uSun.z * (1. - smoothstep(1.75, 1.87, r)));
    float o = a - uPoleAt;

    if (uKind.x > .01) { vec2 q = p - vec2(uTime * .02, 0.);
      fair(c, q, vec3(-39., 6.4, 9.5), uKind.x); fair(c, q, vec3(-24.5, 3.5, 4.8), uKind.x); fair(c, q, vec3(28.5, 5.2, 7.2), uKind.x); fair(c, q, vec3(45., 13.5, 8.5), uKind.x);
      fair(c, q, vec3(14.5, 3.2, 3.2), uKind.x); fair(c, q, vec3(-55., 17., 11.), uKind.x); fair(c, q, vec3(62., 5., 9.), uKind.x); }

    if (uKind.y > .01) {
      // One cloud, from end to end of the country, bank behind bank of it; the sun is on it from the left. Open sky is left over its shoulder there, and a strip along the ground, which is highest over the end of the road.
      float plain = mix(.30, 1., smoothstep(10., 30., abs(a + 3.))), boil = uTime * .036; c = mix(c, mix(uHaze * 1.06, vec3(.42, .50, .62), smoothstep(12., 40., e)), uKind.y);
      for (int i = 0; i < 4; i++) { float k = float(i), wide = 14.5 - 2.9 * k; vec2 q = p - vec2(0., boil * (4. - k)); vec4 pick = vec4(i == 0, i == 1, i == 2, i == 3);
        float in_ = dot(bank(q), pick), edge = smoothstep(-.10, .10, in_); if (edge <= 0.) continue;
        float sunny = 1. - smoothstep(-.12, .05 * wide, dot(bank(q + vec2(-.10, .105) * wide), pick)), dusk = 1. - .13 * k;
        vec3 body = mix(uMid, mix(uDim, uTop, .5), .30 + .23 * k); body = mix(body, uLit * .62, (.15 - .045 * k) * smoothstep(4.8, 0., in_));
        c = mix(c, mix(body, mix(uLit, uMid * 1.5, .22 * k) * dusk * (1.18 - .12 * k), sunny * plain * .92), edge * uKind.y); }
      // Flat underneath, and the darkest of it is there; and here and there it has begun to come down.
      float under = 3.6 + .7 * sin(a * .061 + 2.) + .6 * n1(vec2(a * .21 + uTime * .01, 3.)) + 2.3 * exp(-o * o / 170.); c = mix(c, uDim * .74, uKind.y * .80 * smoothstep(under + 7., under + .4, e));
      vec3 strip = mix(uHaze, uLow, .30 * smoothstep(0., 6., e)); float fall_ = smoothstep(.56, .74, n1(vec2((a + e * 1.1) * .085, 5.))) * (.55 + .45 * n1(vec2((a + e * 1.1) * 1.3, 9.))) * smoothstep(9., 22., abs(o)); strip = mix(strip, mix(uDim, uLow, .35), .62 * fall_);
      c = mix(c, strip, uKind.y * (1. - smoothstep(under - .22, under + .22, e)));
    }

    if (uKind.z > .01) {
      // From underneath: as it lies on a level overhead, going round an eye that is out ahead of him.
      vec2 q = d.xz / max(d.y, .012) - vec2(sin(uPoleAt / DEG), -1.) * 2.35; q.x *= .82; float R = length(q), turn = uTime * .16 * exp(-R * .22) + 1.25 * log(R + .35); mat2 m = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)); vec2 w = m * q;
      float fine = exp(-R * .16), band = (n1(w * .95) * .62 + n1(w * 2.3 + 5.) * .30 * fine + n1(w * 5.6 + 9.) * .16 * fine * fine) / (.62 + .30 * fine + .16 * fine * fine), eye = 1. - smoothstep(.35, 1.5, R + .5 * (band - .5));
      vec3 b = mix(uDim, uMid, smoothstep(.26, .66, band)); b = mix(b, uLit, .34 * smoothstep(.55, .82, band)); b = mix(b, uLit * (.86 + .22 * band), eye * .92);
      b = mix(b, uTop, .45 * smoothstep(2.6, 7., R) * (1. - smoothstep(9., 3., e)));
      // (once it is torn it goes from the eye out, and what is torn has the sun on the edge of it)
      float torn = step(.0005, uTear), hole = R + 1.1 * (band - .5) - (uTear * 5. + uTear * uTear * uTear * 30.) + .3, gone = torn * (1. - smoothstep(-.16, .16, hole)), over = smoothstep(1.6, 7.5, e + 1.6 * (band - .5));
      b = mix(b, uDayLow * 1.18, torn * (exp(-abs(hole) * 1.3) * .95 + .12 * uTear));
      vec3 day = mix(mix(uDayLow, uDayMid, smoothstep(2., 15., e)), uDayTop, smoothstep(12., 40., e)) + vec3(1., .86, .56) * .22 * exp(-max(0., R - .4) * .9) * (1. - uTear);
      c = mix(c, mix(b, mix(day, c, smoothstep(.6, 1., uTear)), gone), uKind.z * over);
    }

    // Lightning behind it: one place in the cloud lit up from inside, softly.
    { vec2 f = p - uFlash.xy; float g = exp(-dot(f, f) / 210.) + .22 * exp(-dot(f, f) / 1500.), k = .45 + .8 * n1(p / vec2(6., 4.) + uFlash.xy); c += vec3(.62, .62, .92) * uFlash.z * g * k * smoothstep(1.5, 6., e) * .62; c = mix(c, vec3(.86, .88, 1.), uFlash.w * (.34 + .3 * exp(-dot(f, f) / 900.))); }

    // The light over the end of the road.
    c += (vec3(1., .96, .84) - c) * uBeacon * .62 * exp(-o * o / 95. - max(e, 0.) * max(e, 0.) / 13.);

    // Hills, lower and lower to where the road goes through, and the woods at the foot of them.
    float gap = smoothstep(1.2, 24., abs(o)), far_ = .35 + 2.5 * ridge(a, 1.) * gap, near_ = .16 + 1.55 * ridge(a * 1.7, 4.) * gap * gap + .10 * abs(sin(a * 2.9)) * gap;
    c = mix(c, uHills, 1. - smoothstep(far_ - .035, far_ + .035, e)); c = mix(c, uWoods, .85 * (1. - smoothstep(near_ - .03, near_ + .03, e)));
    c = mix(c, uHaze, smoothstep(.55, -.12, e) * .9 + .1 * step(e, 0.));
    gl_FragColor = vec4(c, 1.);
    #include <colorspace_fragment>
  }`;

const FLASH = new THREE.Color('#dfe3ff');

export class MayfieldSky {
  /** The hour as it stands, on its way from one to the next. */
  readonly now: Mix = mixOf(LOOKS[0]);
  readonly mood: EncounterMood = { sky: new THREE.Color(), ground: new THREE.Color(), key: new THREE.Color(), fill: new THREE.Color(), fog: new THREE.Color(), ambient: 1, keyed: 1, filled: 1, near: 100, far: 600, keyFrom: new THREE.Vector3(0, 1, 0), fillFrom: new THREE.Vector3(0, 1, 0) };
  readonly dome: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  hour: Hour = 0;
  /** How far the cloud has torn open (0..1). */
  tear = 0;
  private readonly from: Mix = mixOf(LOOKS[0]); private t = 1; private span = 1;
  private readonly dice = new Dice(0x5c1);
  /** Lightning: seconds since the last sheet of it and since the last bolt, how bright, where, and how long till the next. */
  private sheet = 9; private bolt = 9; private power = 1; private readonly at = new THREE.Vector2(0, 20); private wait = 3;
  private time = 0; private was = 0;
  private readonly cloud = banks(); private readonly u;

  constructor(parent: THREE.Object3D) {
    const n = this.now;
    this.u = { uTop: { value: n.top }, uMid: { value: n.mid }, uLow: { value: n.low }, uHaze: { value: this.mood.fog }, uHills: { value: n.hills }, uWoods: { value: n.woods }, uLit: { value: n.lit }, uDim: { value: n.dim }, uDisc: { value: n.disc }, uDayTop: { value: HOURS[4].top }, uDayMid: { value: HOURS[4].mid }, uDayLow: { value: HOURS[4].low },
      uSun: { value: new THREE.Vector4() }, uKind: { value: new THREE.Vector4() }, uFlash: { value: new THREE.Vector4() }, uTime: { value: 0 }, uBeacon: { value: 0 }, uPoleAt: { value: 0 }, uTear: { value: 0 }, uBanks: { value: this.cloud } };
    // (round the lens wherever that is, and behind everything. A box will do: which way each point of it is, is worked out by the pixel)
    this.dome = new THREE.Mesh(new THREE.BoxGeometry(600, 600, 600), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: this.u, fragmentShader: SKY_GLSL,
      vertexShader: 'varying vec3 vWay; void main(){ vWay = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = vec4(p.xy, p.w * .99999, p.w); }' }));
    this.dome.name = 'Sky over Mayfield'; this.dome.frustumCulled = false; this.dome.renderOrder = -20; this.dome.userData.noShadow = true; this.dome.raycast = () => { /* nobody falls on the sky */ };
    parent.add(this.dome); this.set(0);
  }

  /** This hour, at once. */
  set(hour: Hour): void {
    this.hour = hour; copyMix(this.now, HOURS[hour]); this.t = this.span = 1; this.tear = 0; this.sheet = this.bolt = 9; this.dice.reset(0x5c1 + hour * 71); this.wait = 1.4; this.time = this.was = hour * 40; this.light();
  }
  /** ...or in so many seconds. */
  turn(hour: Hour, seconds: number): void { this.hour = hour; copyMix(this.from, this.now); this.t = 0; this.span = seconds; }
  /** The whole sky at once, from over there (degrees). */
  strike(x: number): void { this.bolt = 0; this.sheet = 9; this.wait = Math.max(this.wait, 1.2); this.at.set(x, 17); }

  step(dt: number): void {
    this.was = this.time; this.time += dt;
    if (this.t < this.span) {
      this.t = Math.min(this.span, this.t + dt); const k = smooth(this.t / this.span), n = this.now, a = this.from, b = HOURS[this.hour];
      for (const c of COLORS) n[c].lerpColors(a[c], b[c], k); for (const v of NUMBERS) n[v] = lerp(a[v], b[v], k);
      n.keyFrom.lerpVectors(a.keyFrom, b.keyFrom, k).normalize(); n.fillFrom.lerpVectors(a.fillFrom, b.fillFrom, k).normalize(); n.sun.lerpVectors(a.sun, b.sun, k);
      if (this.tear > 0) n.lid = a.lid;
    }
    this.sheet += dt; this.bolt += dt; const stormy = Math.max(this.now.head * .55, this.now.lid * (1 - this.tear));
    // Soft, one at a time, and never two in the same third of a second.
    if ((this.wait -= dt) < 0 && stormy > .3) { const lid = this.now.lid > .5; this.sheet = 0; this.power = this.dice.range(.45, 1) * stormy; this.at.set(this.dice.sign() * this.dice.range(lid ? 8 : 16, 40), this.dice.range(9, 26)); this.wait = lid ? this.dice.range(.9, 3.4) : this.dice.range(2.4, 6); }
    this.light();
  }

  /** What there is of the one kind and of the other just now. */
  private get glow(): number { const t = this.sheet; return this.power * smooth(t / .07) * Math.exp(-Math.max(0, t - .07) / .26) * (t < 2 ? 1 : 0); }
  private get blaze(): number { const t = this.bolt; return t < .09 ? 1 : Math.exp(-(t - .09) / .11) * (t < 1 ? 1 : 0); }

  private light(): void {
    const n = this.now, m = this.mood, s = this.glow, b = this.blaze;
    m.sky.copy(n.ambient).lerp(FLASH, clamp(b * .8 + s * .2, 0, 1)); m.ground.copy(n.bounce); m.key.copy(n.key).lerp(FLASH, b * .6); m.fill.copy(n.fill); m.fog.copy(n.haze).lerp(FLASH, clamp(b * .42 + s * .10, 0, 1));
    m.ambient = n.lift * (1 + .16 * s + .75 * b); m.keyed = n.keyed * (1 + .35 * b); m.filled = n.filled * (1 + .5 * s); m.near = n.near; m.far = n.far; m.keyFrom.copy(n.keyFrom); m.fillFrom.copy(n.fillFrom);
  }

  dispose(): void { this.cloud.dispose(); }

  /** `pole`: how far to the right of straight ahead his pole is seen (degrees). */
  present(alpha: number, pole: number): void {
    const u = this.u, n = this.now; u.uTime.value = lerp(this.was, this.time, alpha); u.uPoleAt.value = pole; u.uBeacon.value = n.beacon; u.uTear.value = this.tear;
    u.uSun.value.set(n.sun.x, n.sun.y, n.seen, n.glow); u.uKind.value.set(n.fair, n.head, n.lid, 0); u.uFlash.value.set(this.at.x, this.at.y, this.glow, this.blaze);
  }
}

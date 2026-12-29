import * as THREE from 'three';
import type { TideMark, TidePart, TideScene } from './tideTypes';

// WHAT THE FIGHT SAYS TO THE RIDER, drawn flat where it is meant. Orange: get off, it hurts. Cyan: now. White: when. Rings that run
// outward: come down on it. Arcs going round: spin it. Nothing else in the picture has either colour, and these are lit by nothing: they
// are the same at noon and by the moon. Three draws: everything flat, everything that circles, and the plumb line.

const MARKS = 20, ARCS = 12;
const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const KINDS: Record<Exclude<TideMark['kind'], 'arcs'>, number> = { danger: 0, ripples: 1, edge: 2, foam: 3, aim: 4 };
/** What goes round the king goes round all of him (m). */
const GIRTH = 2.5;
/** The ring under him is white for so long at first (s): he is thrown off a stool a moment before that is marked for the next blow, and it is not to say of that one that it is the place. And it turns
 * white again at once: what is marked is not good for as long as that would take. */
const SURE = .06;
/** How fast foam becomes orange, and white again (per second). */
const WARMS = 5;
/** How far toward the lens a mark is drawn from where it lies (m): over the rope round a stool, and not over the feet of who stands there. */
const NEARER = .36;

const flatVertex = /* glsl */`
attribute vec4 aAt; attribute vec4 aSay; attribute vec2 aLean;
varying vec2 vAt; varying vec4 vSay; varying float vR; varying vec2 vPlace;
void main() {
  float grow = aSay.x > 3.5 ? 2.3 : 1.06;
  vAt = position.xz * grow; vSay = aSay; vR = aAt.w;
  vec3 p = aAt.xyz + vec3(vAt.x * aAt.w, vAt.y * aAt.w * -sin(aLean.x) + vAt.x * aAt.w * sin(aLean.y), vAt.y * aAt.w);
  vPlace = p.xz;
  vec4 c = modelViewMatrix * vec4(p, 1.); c.xyz *= 1. + ${NEARER.toFixed(2)} / min(-1., c.z); gl_Position = projectionMatrix * c;
}`;
// (all of it in metres from the middle: a line is as wide on a coconut's ring as it is on the king's)
const flatFragment = /* glsl */`
varying vec2 vAt; varying vec4 vSay; varying float vR; varying vec2 vPlace;
uniform float uTime; uniform vec4 uTops[12];
float h1(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + vec2(1., 1.)), f.x), f.y); }
// (the bubble a place is in: how far from the middle of it, and how light it is)
vec2 froth(vec2 p, float t) { vec2 i = floor(p), f = fract(p), best = vec2(9., 0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)); float h = h1(i + g), wide = .62 + .5 * fract(h * 7.3), d = length(g + .5 + .3 * vec2(sin(t * 1.6 + h * 6.3), cos(t * 1.9 + h * 17.)) - f) / wide; if (d < best.x) best = vec2(d, h); } return best; }
float line(float d, float w) { float s = fwidth(d) * .75; return 1. - smoothstep(w - s, w + s, abs(d)); }
float inside(float d) { float s = fwidth(d) * .75; return 1. - smoothstep(-s, s, d); }
const vec3 ORANGE = vec3(1., .17, .006), HOT = vec3(1., .84, .55), CYAN = vec3(.016, .62, .87), ICE = vec3(.72, 1., 1.), INK = vec3(.018, .012, .035);
void main() {
  float kind = vSay.x, heat = vSay.y, last = vSay.z, own = uTime + vSay.w;
  float r = length(vAt) * vR, R = vR, a = 0.; vec3 c = ORANGE;
  if (kind < .5) {
    // The whole of what will be hit, tinted from the first moment; and it fills from its rim to its middle: full is now.
    float in_ = inside(r - R), front = R * (1. - heat);
    float full = in_ * smoothstep(-.03, .03, r - front);
    a = in_ * .34; a = max(a, full * .8);
    a = max(a, line(r - front, .055) * step(.04, heat) * in_);
    float beat = .5 + .5 * sin(own * 34.);
    float rim = line(r - R + .13, .12 + .05 * last); a = max(a, rim);
    c = mix(c, vec3(1., .36, .03), last * full * beat * .6); c = mix(c, HOT, last * rim * (.75 + .25 * beat));
    c = mix(c, vec3(1., .42, .12), line(r - front, .055) * (1. - last) * in_);
  } else if (kind < 1.5) {
    // Rings that run outward over something to come down on.
    float in_ = inside(r - R), go = fract(own * .95), k = 0.; c = CYAN;
    for (int i = 0; i < 3; i++) { float t = fract(own * .95 + float(i) / 3.), at = R * (.08 + .92 * t); k = max(k, line(r - at, .05 + .085 * sin(3.1416 * min(1., t * 1.05))) * smoothstep(0., .12, t) * (1. - smoothstep(.86, 1., t))); }
    float rim = line(r - R + .07, .065), eye = 1. - smoothstep(.0, .34, r);
    a = max(in_ * .30, max(k, rim)); c = mix(c, ICE, max(k * .75, eye * .5)); a = max(a, eye * .7);
  } else if (kind < 2.5) {
    // A blade of white on a bearing, ahead of what comes round after it: plain over what stands up, less so over the gaps. (White on white sand is seen by the dark that is round it and
    // that it draws after it.)
    float ang = atan(vAt.x, vAt.y) - vSay.y; ang = atan(sin(ang), cos(ang)) * (vSay.z < 0. ? -1. : 1.); // (over nought: where it is going)
    float on = 0.; for (int i = 0; i < 12; i++) on = max(on, 1. - smoothstep(uTops[i].z - .06, uTops[i].z + .02, length(vPlace - uTops[i].xy) + (uTops[i].z <= 0. ? 1e3 : 0.)));
    float edge = abs(ang) * r, reach = smoothstep(.9, 1.6, r) * inside(r - R);
    float core = 1. - smoothstep(.17, .19 + fwidth(edge), edge), ink = 1. - smoothstep(.27, .34 + fwidth(edge), edge), tail = step(ang, 0.) * smoothstep(-.7, 0., ang);
    a = reach * max(max(core, ink * .62), tail * tail * .5) * mix(.62, 1., on); c = mix(INK, vec3(1.), core);
  } else if (kind < 3.5) {
    // Water that has gone over it and is not done: a boiling mat of foam, white as foam is; and what hurts about it, its edge and what runs out to it, orange. While nobody is near
    // enough for it to hurt it is no more than surf: the colour that has in this light, and as quiet.
    vec2 p = vAt * vR; float n = n2(p * 1.1 + vec2(own * .6, -own * .45)), d = r - R + .5 * n, in_ = inside(d);
    vec2 big = froth(p * 1.25 + vec2(own * .5, own * .2), own), small = froth(p * 2.9 - vec2(own * .7, -own * .35), own * 1.4);
    float round_ = 1. - smoothstep(.50, .56, big.x), tiny = 1. - smoothstep(.44, .54, small.x);
    a = in_ * .94; c = mix(vec3(.05, .15, .22), vec3(.27, .40, .48), tiny * .8); c = mix(c, vec3(.50, .62, .70) + .16 * big.y, round_);
    c = mix(c, vec3(.86, .94, 1.), round_ * smoothstep(.36, .46, big.x) * .8);
    vec3 surf = mix(vec3(.31, .29, .39), vec3(.39, .36, .48), tiny * .8); surf = mix(surf, vec3(.47, .43, .55) + .08 * big.y, round_); surf = mix(surf, vec3(.60, .55, .69), round_ * smoothstep(.36, .46, big.x) * .7);
    float go = fract(own * .85), runs = line(d + R * .8 * (1. - go), .13) * smoothstep(0., .25, go), rim = in_ * (1. - inside(d + .30)), edge_ = in_ * (1. - inside(d + .11));
    c = mix(mix(surf, vec3(.60, .55, .69), max(rim * .8, runs * .3)), mix(mix(c, ORANGE, max(rim, runs * .85)), HOT, edge_ * .8), heat); a = max(a, rim) * last;
  } else {
    // A ring that closes on the one that lies there, and what is inside of that fills as it does. (Of two, the one that comes later is only edged, and has no ring yet.)
    float stay = line(r - R + .08, .06 + .05 * heat), at = R * mix(2.15, 1., heat), come = line(r - at, .05 + .08 * heat);
    float cross_ = max(inside(abs(vAt.x * R) - .08) * inside(abs(vAt.y * R) - .42), inside(abs(vAt.y * R) - .08) * inside(abs(vAt.x * R) - .42));
    a = max(max(stay, come * smoothstep(0., .1, heat)), max(inside(r - R) * (.16 + .56 * heat), cross_));
    c = mix(c, HOT, last * max(stay, come) * (.75 + .25 * sin(own * 34.)));
  }
  if (a < .004) discard;
  gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
}`;

const arcVertex = /* glsl */`
attribute float along; attribute vec4 aAt; attribute vec2 aTurn; varying float vA, vY, vPower; uniform float uTime;
mat3 about(vec3 k, float a) { float c = cos(a), s = sin(a), t = 1. - c; return mat3(t * k.x * k.x + c, t * k.x * k.y + s * k.z, t * k.x * k.z - s * k.y, t * k.x * k.y - s * k.z, t * k.y * k.y + c, t * k.y * k.z + s * k.x, t * k.x * k.z + s * k.y, t * k.y * k.z - s * k.x, t * k.z * k.z + c); }
void main() {
  vA = along; vY = position.y; vPower = aTurn.y; float i = aTurn.x, tilt = i > .5 ? -.2 : .34, a = uTime * 7.5 * (1. + i * .18) + i * 2.6;
  vec3 p = about(vec3(1., 0., 0.), .3) * about(vec3(0., 0., 1.), tilt) * about(vec3(0., 1., 0.), a) * position + vec3(0., tilt * .55, 0.);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(aAt.xyz + p * aAt.w, 1.);
}`;
const arcFragment = /* glsl */`
varying float vA, vY, vPower;
void main() {
  float k = pow(vA, 1.6) * smoothstep(1., .93, vA) * pow(max(0., 1. - abs(vY) * 7.), 1.4) * vPower; if (k < .004) discard;
  gl_FragColor = vec4(mix(vec3(.016, .62, .87), vec3(.8, 1., 1.), pow(vA, 7.)) * k * 1.5, 1.);
  #include <colorspace_fragment>
  gl_FragColor.a = min(1., k * 1.2);
}`;
/** Arcs of light that go round a thing, as they go round the rider when he spins: spin it. One draw for all of them. Asked for
 * every frame with `put`, then drawn. */
export class TideArcs {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly at: THREE.InstancedBufferAttribute; private readonly turn: THREE.InstancedBufferAttribute;
  private count = 0;
  constructor(private readonly most: number) {
    const n = 44, long = Math.PI * 1.15, at: number[] = [], along: number[] = [], index: number[] = [];
    for (let i = 0; i <= n; i++) { const a = i / n * long; for (const y of [-.19, 0, .19]) { at.push(Math.cos(a), y, -Math.sin(a)); along.push(i / n); } if (i < n) for (const k of [0, 1]) { const v = i * 3 + k; index.push(v, v + 3, v + 1, v + 1, v + 3, v + 4); } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('along', new THREE.Float32BufferAttribute(along, 1)); g.setIndex(index);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(most * 8), 4).setUsage(THREE.DynamicDrawUsage); this.turn = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 2).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aAt', this.at); g.setAttribute('aTurn', this.turn); g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ name: 'tide-arcs', vertexShader: arcVertex, fragmentShader: arcFragment, uniforms: { uTime: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    this.mesh.material.forceSinglePass = true; this.mesh.name = 'Arcs'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.userData.visualOnly = true;
  }
  /** Round a point, `r` metres from it, and how plainly (0..1). */
  put(x: number, y: number, z: number, r: number, power = 1): void {
    if (power < .01 || this.count >= this.most * 2) return;
    for (const i of [0, 1]) { this.at.setXYZW(this.count, x, y, z, r); this.turn.setXY(this.count++, i, power); }
  }
  draw(time: number): void {
    this.mesh.material.uniforms.uTime.value = time; this.mesh.geometry.instanceCount = this.count; this.mesh.visible = this.count > 0;
    if (this.count) this.at.needsUpdate = this.turn.needsUpdate = true; this.count = 0;
  }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}

// The plumb: a ring at the height of what he should come down on, straight under him, and a line up to his feet. Height reads
// as depth from up here, so this is the only thing in the picture that says where he really is. It is seen through anything.
const plumbVertex = /* glsl */`
attribute float aLine; varying vec2 vAt; varying float vLine; uniform vec4 uFoot; uniform float uTop, uSize, uPixel;
void main() {
  vAt = position.xy; vLine = aLine; vec4 c;
  if (aLine < .5) c = modelViewMatrix * vec4(uFoot.xyz + vec3(position.x, 0., position.y) * uSize * 1.3, 1.);
  else { // (always a line's width across, whichever way he is seen from)
    c = modelViewMatrix * vec4(uFoot.x, mix(uFoot.y, uTop, position.y * .5 + .5), uFoot.z, 1.); c.x += position.x * max(.085, -c.z * uPixel);
  }
  gl_Position = projectionMatrix * c;
}`;
const plumbFragment = /* glsl */`
varying vec2 vAt; varying float vLine; uniform float uOver, uTime, uSize, uShow;
float band(float d, float w) { float s = fwidth(d) * .8; return 1. - smoothstep(w - s, w + s, abs(d)); }
void main() {
  vec3 ink = vec3(.018, .012, .035), c; float a, light;
  if (vLine < .5) {
    float r = length(vAt) * uSize * 1.3, R = uSize, ring = band(r - R, .085 + .03 * uOver);
    float dot_ = 1. - smoothstep(.10, .10 + fwidth(r) * 1.5, r);
    light = max(ring, dot_); a = max(light, max(band(r - R, .17 + .03 * uOver) * .62, (1. - smoothstep(.16, .2, r)) * .62)); a = max(a, step(r, R) * mix(.16, .34, uOver));
    c = mix(ink, vec3(1.), light); c = mix(c, vec3(.016, .62, .87), uOver * (1. - light) * step(r, R - .16));
  } else {
    float x = abs(vAt.x), s = fwidth(vAt.x); light = 1. - smoothstep(.42 - s, .42 + s, x); a = max(light, (1. - smoothstep(1. - s, 1., x)) * .5) * mix(1., .55, vAt.y * .5 + .5);
    c = mix(ink, vec3(1.), light);
  }
  float beat = .5 + .5 * sin(uTime * 15.);
  c = mix(c, mix(vec3(.016, .66, .92), vec3(.62, 1., 1.), beat * .6), uOver * light);
  gl_FragColor = vec4(c, a * uShow);
  #include <colorspace_fragment>
}`;

interface Held { kind: TideMark['kind']; x: number; y: number; z: number; r: number; heat: number; turn: number; px: number; py: number; pz: number; pr: number; pheat: number; pturn: number;
  /** How fast its time is running out (1/s), how white it is (or foam: how far it has come up), which way it goes round, how far it has come up, and when it was first seen. */
  rate: number; last: number; way: number; shown: number; since: number; tiltX: number; tiltZ: number; ptiltX: number; ptiltZ: number; seen: boolean; }

export class TideMarks implements TidePart {
  readonly root = new THREE.Group();
  private readonly flat: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly aAt = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * 4), 4).setUsage(THREE.DynamicDrawUsage);
  private readonly aSay = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * 4), 4).setUsage(THREE.DynamicDrawUsage);
  private readonly aLean = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * 2), 2).setUsage(THREE.DynamicDrawUsage);
  private readonly tops = Array.from({ length: 12 }, () => new THREE.Vector4());
  private readonly arcs = new TideArcs(ARCS);
  private readonly plumb: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly held = new Map<string, Held>();
  private clock = 0; private dt = 0;
  /** The plumb now and a step ago: where he is, and the height it lies at, which goes to a new one quickly but not at once. */
  private readonly foot = new THREE.Vector4(); private readonly footWas = new THREE.Vector4();
  private hung = false; private hangs = 0; private over = 0; private overWas = 0; private show = 0; private showWas = 0;

  constructor() {
    this.root.name = 'King Tide marks';
    const card = new THREE.InstancedBufferGeometry(); card.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1], 3)); card.setIndex([0, 1, 2, 0, 2, 3]);
    card.setAttribute('aAt', this.aAt); card.setAttribute('aSay', this.aSay); card.setAttribute('aLean', this.aLean); card.instanceCount = 0;
    this.flat = new THREE.Mesh(card, new THREE.ShaderMaterial({ name: 'tide-marks', vertexShader: flatVertex, fragmentShader: flatFragment, uniforms: { uTime: { value: 0 }, uTops: { value: this.tops } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }));
    this.flat.material.forceSinglePass = true; this.flat.name = 'Marks'; this.flat.renderOrder = 6;
    const rod = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0, -1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)).setAttribute('aLine', new THREE.Float32BufferAttribute([1, 1, 1, 1, 0, 0, 0, 0], 1)); rod.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    this.plumb = new THREE.Mesh(rod, new THREE.ShaderMaterial({ name: 'tide-plumb', vertexShader: plumbVertex, fragmentShader: plumbFragment, uniforms: { uFoot: { value: new THREE.Vector4() }, uTop: { value: 0 }, uSize: { value: .82 }, uPixel: { value: .0021 }, uOver: { value: 0 }, uShow: { value: 0 }, uTime: { value: 0 } },
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }));
    this.plumb.material.forceSinglePass = true; this.plumb.name = 'Plumb'; this.plumb.renderOrder = 40;
    this.root.add(this.flat, this.arcs.mesh, this.plumb);
    this.root.traverse(o => { o.frustumCulled = false; o.userData.visualOnly = true; });
    this.flat.visible = this.plumb.visible = false;
  }

  update(dt: number, scene: TideScene): void {
    this.clock += dt; this.dt = dt;
    for (const h of this.held.values()) h.seen = false;
    for (const m of scene.marks) this.take(m, scene, dt);
    for (const [key, h] of this.held) if (!h.seen) this.held.delete(key);
    const p = scene.plumb; this.footWas.copy(this.foot); this.overWas = this.over; this.showWas = this.show;
    this.hangs = p.on ? this.hangs + dt : 0; const over = p.over && this.hangs > SURE;
    if (p.on) {
      this.foot.set(p.at.x, this.hung ? this.foot.y + (p.y - this.foot.y) * (1 - Math.exp(-dt * 26)) : p.y, p.at.z, p.at.y);
      if (!this.hung) { this.footWas.copy(this.foot); this.over = this.overWas = 0; }
    }
    this.hung = p.on; this.over += clamp((over ? 1 : 0) - this.over, -dt * 40, dt * 14); this.show += clamp((p.on ? 1 : 0) - this.show, -dt * 9, dt * 20);
  }

  private take(m: TideMark, scene: TideScene, dt: number): void {
    let h = this.held.get(m.key); const foam = m.kind === 'foam', fresh = !h || h.kind !== m.kind || m.kind !== 'edge' && !foam && m.heat < h.heat - .25; // (the next blow, under the same name)
    if (!h) { h = { since: this.clock, way: 1 } as Held; this.held.set(m.key, h); }
    if (fresh) { h.kind = m.kind; h.since = this.clock; h.shown = 0; h.rate = 0; h.last = 0; h.way = 1; }
    h.seen = true;
    // (what lies on a stool leans with it)
    let tiltX = 0, tiltZ = 0; if (m.kind !== 'edge' && m.kind !== 'arcs') for (const s of scene.stools) if (Math.hypot(s.at.x - m.at.x, s.at.z - m.at.z) < .6 && Math.abs(s.at.y - m.at.y) < .6) { tiltX = s.tiltX; tiltZ = s.tiltZ; }
    if (fresh || Math.hypot(m.at.x - h.x, m.at.z - h.z) > 4) { h.px = m.at.x; h.py = m.at.y; h.pz = m.at.z; h.pr = m.r; h.pheat = m.heat; h.pturn = m.turn; h.ptiltX = tiltX; h.ptiltZ = tiltZ; }
    else { h.px = h.x; h.py = h.y; h.pz = h.z; h.pr = h.r; h.pheat = h.heat; h.pturn = h.turn; h.ptiltX = h.tiltX; h.ptiltZ = h.tiltZ; const turned = Math.atan2(Math.sin(m.turn - h.turn), Math.cos(m.turn - h.turn)); if (Math.abs(turned) > 1e-4) h.way = Math.sign(turned); }
    if (!fresh && dt > 0 && m.heat > h.heat) h.rate += ((m.heat - h.heat) / dt - h.rate) * (h.rate ? .2 : 1);
    // (surf turns into what hurts, and back, and never at once; and it comes up as quietly as it lies there)
    const heat = foam && !fresh ? h.heat + clamp(m.heat - h.heat, -dt * WARMS, dt * WARMS) : m.heat;
    h.x = m.at.x; h.y = m.at.y; h.z = m.at.z; h.r = m.r; h.heat = heat; h.turn = m.turn; h.tiltX = tiltX; h.tiltZ = tiltZ;
    // White hot for the last three tenths of a second of it.
    h.last = clamp((.3 - (h.rate > .01 ? (1 - m.heat) / h.rate : 9)) / .08, 0, 1); h.shown = Math.min(1, h.shown + dt * (foam ? lerp(1.2, 12, m.heat) : 12)); if (foam) h.last = h.shown;
  }

  present(alpha: number, scene: TideScene): void {
    const a = clamp(alpha, 0, 1), time = this.clock - (1 - a) * this.dt; let n = 0;
    for (const [i, v] of this.tops.entries()) { const s = scene.stools[i]; if (s && s.kind === 'log' && s.state === 'whole') v.set(s.at.x, s.at.z, s.r, s.at.y); else v.set(0, 0, 0, 0); }
    for (const h of this.held.values()) {
      const x = lerp(h.px, h.x, a), y = lerp(h.py, h.y, a), z = lerp(h.pz, h.z, a), r = lerp(h.pr, h.r, a);
      if (h.kind === 'arcs') { // (right round him, not round what is open of him: from behind it would be hidden, and a spin gets at it from every side)
        const { at } = scene.king, mine = Math.hypot(scene.king.openAt.x - h.x, scene.king.openAt.z - h.z) < .1;
        this.arcs.put(mine ? lerp(x, at.x, .7) : x, y, mine ? lerp(z, at.z, .7) : z, mine ? GIRTH : r, h.shown * this.closing(x, z, scene, time)); continue;
      }
      if (n >= MARKS) continue;
      const turned = Math.atan2(Math.sin(h.turn - h.pturn), Math.cos(h.turn - h.pturn)), pop = 1 - .12 * (1 - h.shown);
      this.aAt.setXYZW(n, x, y + .05, z, h.kind === 'edge' || h.kind === 'foam' ? r : r * pop);
      this.aSay.setXYZW(n, KINDS[h.kind], h.kind === 'edge' ? h.pturn + turned * a : clamp(lerp(h.pheat, h.heat, a), 0, 1), h.kind === 'edge' ? h.way : h.last, -h.since);
      this.aLean.setXY(n, lerp(h.ptiltX, h.tiltX, a), lerp(h.ptiltZ, h.tiltZ, a)); n++;
    }
    this.flat.geometry.instanceCount = n; this.flat.visible = n > 0; this.flat.material.uniforms.uTime.value = time; if (n) this.aAt.needsUpdate = this.aSay.needsUpdate = this.aLean.needsUpdate = true;
    this.arcs.draw(time);
    const show = lerp(this.showWas, this.show, a), u = this.plumb.material.uniforms; this.plumb.visible = show > .01; if (!this.plumb.visible) return;
    (u.uFoot.value as THREE.Vector4).lerpVectors(this.footWas, this.foot, a); u.uTop.value = u.uFoot.value.w; u.uFoot.value.y += .04; u.uTime.value = time; u.uShow.value = show;
    const over = lerp(this.overWas, this.over, a); u.uOver.value = over; u.uSize.value = .82 + over * (.1 + .07 * Math.sin(time * 15));
  }

  /** What is open to be spun says so to the end, and flickers when the end is near. */
  private closing(x: number, z: number, scene: TideScene, time: number): number {
    const k = scene.king; if (k.open === 'no' || Math.hypot(k.openAt.x - x, k.openAt.z - z) > 1.5 || k.openFor > .6) return 1;
    return .62 + .38 * Math.sin(time * 30);
  }

  cut(scene: TideScene): void {
    this.held.clear(); this.hung = false; this.hangs = 0; this.show = this.showWas = this.over = this.overWas = 0;
    for (const m of scene.marks) this.take(m, scene, 0);
    for (const h of this.held.values()) { h.shown = 1; if (h.kind === 'foam') h.last = 1; }
  }
  dispose(): void { this.flat.geometry.dispose(); this.flat.material.dispose(); this.arcs.dispose(); this.plumb.geometry.dispose(); this.plumb.material.dispose(); this.root.removeFromParent(); }
}

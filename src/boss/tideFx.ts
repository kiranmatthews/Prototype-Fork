import * as THREE from 'three';
import { KING } from '../levels/king-tide';
import { painted, sandHeight } from './tideSea';
import { acts } from './tideTimes';
import type { StoolState, TideEvent, TidePart, TideScene } from './tideTypes';

// WHAT FLIES when something lands: sand, water, dust, chips, stars. Everything is thrown by the events of the step and by what the
// scene shows (a stool that sinks bubbles, a ring that runs throws spray), stepped with the fight, so that a hit-stop holds the
// drops in the air, and drawn between steps. Four draws, whatever happens, and no lights. None of it is orange or cyan: it is
// only what comes of a thing, never a warning.

const PUFFS = 150, BITS = 280, GLINTS = 40, CROWNS = 7;
const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;

type PuffKind = 'sand' | 'dust' | 'spray' | 'mist';
const PUFF: Record<PuffKind, { from: THREE.Color; to: THREE.Color; alpha: number; rise: number; drag: number; grow: number }> = {
  sand: { from: new THREE.Color('#e4d6b4'), to: new THREE.Color('#b9a67e'), alpha: .82, rise: -1.2, drag: 2.6, grow: 2.1 },
  dust: { from: new THREE.Color('#d6d0c4'), to: new THREE.Color('#b8b2a6'), alpha: .62, rise: .5, drag: 2.8, grow: 2.3 },
  spray: { from: new THREE.Color('#f7fbfa'), to: new THREE.Color('#d6e4e2'), alpha: .9, rise: -3.2, drag: 1.7, grow: 1.9 },
  mist: { from: new THREE.Color('#f2f6f5'), to: new THREE.Color('#dfe8e8'), alpha: .42, rise: .3, drag: 2.2, grow: 2.6 },
};
type BitKind = 'sand' | 'drop' | 'chip' | 'shell' | 'flesh' | 'stone' | 'bubble';
/** Its colour, how long and how thick it is, how it falls, and what it does where it comes down: gone, lies there, or floats. */
const BIT: Record<BitKind, { color: THREE.Color; shape: readonly [number, number, number]; fall: number; drag: number; ends: 'gone' | 'lies' | 'floats' }> = {
  sand: { color: new THREE.Color('#bba67c'), shape: [1, .8, 1], fall: 17, drag: .7, ends: 'gone' },
  drop: { color: new THREE.Color('#eef6f4'), shape: [.6, .6, 1.5], fall: 17, drag: .35, ends: 'gone' },
  chip: { color: new THREE.Color('#9c8a6d'), shape: [.55, .3, 1.7], fall: 15, drag: .6, ends: 'floats' },
  shell: { color: new THREE.Color('#5f4836'), shape: [1.1, .4, .9], fall: 16, drag: .5, ends: 'lies' },
  flesh: { color: new THREE.Color('#f6f1e2'), shape: [.9, .4, .8], fall: 16, drag: .5, ends: 'lies' },
  stone: { color: new THREE.Color('#77777f'), shape: [1, .8, .9], fall: 20, drag: .3, ends: 'gone' },
  bubble: { color: new THREE.Color('#ffffff'), shape: [1, 1, 1], fall: 0, drag: 2.5, ends: 'gone' },
};
type GlintKind = 'star' | 'ring' | 'flat' | 'puffring';
const BODILY: ReadonlySet<TideEvent['kind']> = new Set(['boom', 'pat', 'hit', 'crownOff', 'squeezePop'] as const);
const LYING = acts(a => a.rests === 'back'), SITTING = acts(a => a.rests === 'seat' && !a.leaps);
const GLINT: Record<GlintKind, number> = { star: 0, ring: 1, flat: 2, puffring: 3 };

// (each is drawn as far nearer the lens as it is big, and no bigger for it: a card that stands in the ground is cut off by it in a straight line)
const puffVertex = /* glsl */`
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), nearer = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  float c_ = cos(aLook.y), s_ = sin(aLook.y); vec2 corner = mat2(c_, s_, -s_, c_) * position.xy;
  vPuff = position.xy; vPuffTint = aTint; vPuffLook = aLook.zw;
  objectNormal = normalize(right * corner.x * .5 + up * (.55 + corner.y * .55) + nearer * .35 + vec3(0., .5, 0.));`;
const puffColour = /* glsl */`
  float turn = atan(vPuff.y, vPuff.x), r = length(vPuff), lobes = .76 + .15 * abs(sin(turn * 2.5 + 1.3)) + .06 * abs(sin(turn * 4.5 + 4.1));
  // (a cartoon puff has an edge, and draws in on itself as it goes)
  lobes *= 1. - .62 * smoothstep(.38, 1., vPuffLook.y);
  float body = 1. - smoothstep(lobes - .12, lobes, r); if (body < .01) discard;
  diffuseColor = vec4(vPuffTint, body * vPuffLook.x);`;

/** What is thrown up is lit from above whichever way it is turned: nothing that small has a dark side. */
const UPWARD = 'normal = normalize(mix(normal, (viewMatrix * vec4(0., 1., 0., 0.)).xyz, .72));';

const crownVertex = /* glsl */`
  float age = aCrown.x, turn_ = position.x, up_ = position.y, tooth = .5 + .5 * sin(turn_ * 9. + aCrown.z) * sin(turn_ * 4. + aCrown.z * 2.3), open = 1. - (1. - age) * (1. - age);
  float tall = aCrown.y * (.55 + .75 * tooth) * 4. * age * (1. - age) * 1.05, wide = mix(.72, 1.35, open) + up_ * up_ * mix(.10, .46, open);
  vec2 ray = vec2(sin(turn_), cos(turn_)); vCrown = vec3(turn_, up_, age); vCrownSand = aCrown.w;
  objectNormal = normalize(vec3(-ray.x * .5, .8, -ray.y * .5));`;
const crownColour = /* glsl */`
  float tooth = .5 + .5 * sin(vCrown.x * 27.) * sin(vCrown.x * 11. + 1.7), eat = vCrown.z * 1.1 - .28;
  float body = 1. - smoothstep(.72, .80, vCrown.y + eat * .8 + (tooth - .5) * .45 * vCrown.y); if (body < .01) discard;
  vec3 c = mix(mix(vec3(.60, .72, .72), vec3(.96, .98, .97), smoothstep(.1, .55, vCrown.y)), mix(vec3(.50, .41, .26), vec3(.70, .60, .41), smoothstep(.0, .6, vCrown.y)), vCrownSand);
  diffuseColor = vec4(c, body * mix(.55, .95, smoothstep(0., .4, vCrown.y)) * (1. - smoothstep(.8, 1., vCrown.z)));`;

const glintVertex = /* glsl */`
attribute vec4 aAt; attribute vec4 aLook; varying vec2 vAt; varying vec4 vLook;
void main() {
  vAt = position.xy; vLook = aLook; float c = cos(aLook.y), s = sin(aLook.y); vec4 mv;
  if (aLook.x > 1.5) mv = modelViewMatrix * vec4(aAt.xyz + vec3(position.x, 0., position.y) * aAt.w, 1.);
  else { mv = modelViewMatrix * vec4(aAt.xyz, 1.); mv.xy += mat2(c, s, -s, c) * position.xy * aAt.w; }
  mv.xyz *= 1. + max(.8, aLook.x > .5 && aLook.x < 1.5 || aLook.x > 2.5 ? aAt.w : 0.) / min(-1., mv.z); gl_Position = projectionMatrix * mv;
}`;
const glintFragment = /* glsl */`
varying vec2 vAt; varying vec4 vLook;
void main() {
  float r = length(vAt), age = vLook.z, a; vec3 c = vec3(1.);
  if (vLook.x < .5) { // a star with four points, and four small ones between them
    vec2 q = abs(vAt), d = abs(vec2(vAt.x + vAt.y, vAt.x - vAt.y)) * .7071;
    float k = max(1. - smoothstep(.0, .05, q.x * q.y * 1.7 - .012 + max(0., r - .86) * .3), 1. - smoothstep(0., .03, d.x * d.y * 2.6 - .004 + max(0., r - .5) * .4));
    a = clamp(k + (1. - smoothstep(.1, .34, r)), 0., 1.) * (1. - smoothstep(.55, 1., age)); c = mix(vec3(1., .985, .90), vec3(1.), 1. - r);
  } else { // a ring of pressed air: sharp in front, soft behind
    float w = mix(.30, .05, age), front = .97; a = smoothstep(front - w, front - .012, r) * (1. - smoothstep(front - .012, front + .012, r)) * (1. - age) * (1. - age * .3);
    if (vLook.x > 2.5) a *= .8 + .2 * sin(atan(vAt.y, vAt.x) * 11.);
    a *= .95;
  }
  if (a < .004) discard;
  gl_FragColor = vec4(c, a * vLook.w);
  #include <colorspace_fragment>
}`;

interface Throw { count: number; speed: number; up?: number; size?: number; life?: number; spread?: number; vx?: number; vz?: number; /** All of it outward and level, from this far out. */ round?: number; }

export class TideFx implements TidePart {
  readonly root = new THREE.Group();
  private seed = 0x1c3f9a5d;
  private readonly puffs: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.MeshLambertMaterial>;
  private readonly p = pool(PUFFS); private readonly pKind: PuffKind[] = new Array<PuffKind>(PUFFS).fill('dust'); private readonly pTurn = new Float32Array(PUFFS); private pNext = 0;
  private readonly bits: THREE.InstancedMesh;
  private readonly b = pool(BITS); private readonly bKind: BitKind[] = new Array<BitKind>(BITS).fill('sand'); private readonly bSpin = new Float32Array(BITS); private readonly bDown = new Uint8Array(BITS); private readonly bOn = new Int8Array(BITS).fill(-1); private bNext = 0; private bitsShown = true;
  private readonly glints: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly g = pool(GLINTS); private readonly gKind = new Uint8Array(GLINTS); private readonly gTurn = new Float32Array(GLINTS); private readonly gBright = new Float32Array(GLINTS); private gNext = 0;
  private readonly crowns: THREE.InstancedMesh;
  private readonly c = Array.from({ length: CROWNS }, (_, i) => ({ x: 0, y: 0, z: 0, wide: 1, tall: 1, t: 1, was: 1, span: 1, sand: 0, turn: i * 1.7 })); private cNext = 0;
  private readonly attr: Record<'centre' | 'look' | 'tint' | 'glintAt' | 'glintLook' | 'crown', THREE.InstancedBufferAttribute>;
  /** Where the stools are, and were a step ago (x, top, z): what lies on one goes with it. */
  private stools: readonly StoolState[] = []; private readonly stood = new Float32Array(16 * 3).fill(NaN);
  private level = -1; private dry = true;
  /** How far the sea has risen in this step (m). */
  private rose = 0;

  constructor() {
    this.root.name = 'King Tide effects';
    const attr = (count: number, size: number): THREE.InstancedBufferAttribute => new THREE.InstancedBufferAttribute(new Float32Array(count * size), size).setUsage(THREE.DynamicDrawUsage);
    this.attr = { centre: attr(PUFFS, 3), look: attr(PUFFS, 4), tint: attr(PUFFS, 3), glintAt: attr(GLINTS, 4), glintLook: attr(GLINTS, 4), crown: attr(CROWNS, 4) };
    const card = (): THREE.InstancedBufferGeometry => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0; return g; };
    const puff = card(); puff.setAttribute('aCentre', this.attr.centre); puff.setAttribute('aLook', this.attr.look); puff.setAttribute('aTint', this.attr.tint);
    this.puffs = new THREE.Mesh(puff, declared(painted('tide-puff', {}, { head: 'varying vec2 vPuff, vPuffLook; varying vec3 vPuffTint;', vertexNormal: puffVertex, vertex: 'transformed = aCentre + (right * corner.x + up * corner.y) * aLook.x; vec3 off = transformed - cameraPosition; transformed -= off * min(.6, aLook.x * 1.3 / length(off));', fragment: '', colour: puffColour }, { transparent: true, depthWrite: false }), 'attribute vec3 aCentre, aTint; attribute vec4 aLook;'));
    this.puffs.name = 'Puffs'; this.puffs.renderOrder = 10;
    this.bits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), painted('tide-bit', {}, { head: '', vertex: '', fragment: '', colour: '', normal: UPWARD }), BITS); this.bits.name = 'Bits'; this.bits.renderOrder = 2;
    this.bits.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < BITS; i++) { this.bits.setMatrixAt(i, ZERO); this.bits.setColorAt(i, BIT.sand.color); } this.bits.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    const glint = card(); glint.setAttribute('aAt', this.attr.glintAt); glint.setAttribute('aLook', this.attr.glintLook);
    this.glints = new THREE.Mesh(glint, new THREE.ShaderMaterial({ name: 'tide-glint', vertexShader: glintVertex, fragmentShader: glintFragment, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false })); this.glints.material.forceSinglePass = true; this.glints.name = 'Glints'; this.glints.renderOrder = 12;
    const wall = crownShape(); wall.setAttribute('aCrown', this.attr.crown);
    this.crowns = new THREE.InstancedMesh(wall, declared(painted('tide-crown', {}, { head: 'varying vec3 vCrown; varying float vCrownSand;', vertexNormal: crownVertex, vertex: 'transformed = vec3(ray.x * wide, up_ * tall, ray.y * wide);', fragment: '', colour: crownColour, normal: UPWARD }, { transparent: true, side: THREE.DoubleSide, depthWrite: false }), 'attribute vec4 aCrown;'), CROWNS);
    (this.crowns.material as THREE.Material).forceSinglePass = true; this.crowns.name = 'Splash crowns'; this.crowns.renderOrder = 9; this.crowns.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < CROWNS; i++) this.crowns.setMatrixAt(i, ZERO);
    this.root.add(this.puffs, this.bits, this.glints, this.crowns);
    this.root.traverse(o => { o.frustumCulled = false; o.userData.visualOnly = true; });
  }

  private dice(): number { this.seed ^= this.seed << 13; this.seed ^= this.seed >>> 17; this.seed ^= this.seed << 5; return ((this.seed >>> 0) % 100003) / 100003; }

  puff(kind: PuffKind, x: number, y: number, z: number, o: Throw): void {
    const { count, speed, up = .6, size = .5, life = .8, spread = .3, vx = 0, vz = 0, round } = o;
    for (let n = 0; n < count; n++) {
      const i = this.pNext; this.pNext = (i + 1) % PUFFS; const a = round === undefined ? this.dice() * 6.2832 : (n + this.dice() * .7) / count * 6.2832, v = speed * (.45 + .55 * this.dice()), out = round ?? 0, sx = Math.sin(a), sz = Math.cos(a);
      put(this.p, i, x + sx * out + (this.dice() - .5) * spread, y + (this.dice() - .3) * spread * .6, z + sz * out + (this.dice() - .5) * spread, sx * v + vx, up * (.4 + .9 * this.dice()), sz * v + vz, life * (.65 + .6 * this.dice()), size * (.65 + .7 * this.dice()));
      this.pKind[i] = kind; this.pTurn[i] = this.dice() * 6.28;
    }
  }
  bit(kind: BitKind, x: number, y: number, z: number, o: Throw): void {
    const { count, speed, up = 4, size = .1, life = 1.4, spread = .3, vx = 0, vz = 0, round } = o;
    for (let n = 0; n < count; n++) {
      const i = this.bNext; this.bNext = (i + 1) % BITS; const a = round === undefined ? this.dice() * 6.2832 : (n + this.dice() * .8) / count * 6.2832, v = speed * (.3 + .7 * this.dice()), out = round ?? 0, sx = Math.sin(a), sz = Math.cos(a);
      put(this.b, i, x + sx * out + (this.dice() - .5) * spread, y + this.dice() * spread * .5, z + sz * out + (this.dice() - .5) * spread, sx * v + vx, up * (.45 + .75 * this.dice()), sz * v + vz, life * (.7 + .5 * this.dice()), size * (.55 + .9 * this.dice()));
      this.bKind[i] = kind; this.bSpin[i] = (this.dice() - .5) * 24; this.bDown[i] = 0; this.bOn[i] = -1; this.bits.setColorAt(i, _c.copy(BIT[kind].color).multiplyScalar(.88 + .24 * this.dice())); this.bits.instanceColor!.needsUpdate = true;
    }
  }
  glint(kind: GlintKind, x: number, y: number, z: number, size: number, life: number, bright = 1, vx = 0, vy = 0, vz = 0): void {
    const i = this.gNext; this.gNext = (i + 1) % GLINTS; put(this.g, i, x, y, z, vx, vy, vz, life, size); this.gKind[i] = GLINT[kind]; this.gTurn[i] = kind === 'star' ? (this.dice() - .5) * .8 : 0; this.gBright[i] = bright;
  }
  /** A wall of water (or of sand) thrown up all round a place. */
  crown(x: number, z: number, wide: number, tall: number, sand = false, span = .62): void { const c = this.c[this.cNext]; this.cNext = (this.cNext + 1) % CROWNS; c.x = x; c.z = z; c.y = this.floor(x, z); c.wide = wide; c.tall = tall; c.t = c.was = 0; c.span = span; c.sand = sand ? 1 : 0; c.turn = this.dice() * 6.28; }

  /** What a thing comes down on here: the water, the sand or the rock. */
  private floor(x: number, z: number): number { return onRock(x, z) ? KING.rock.top : Math.max(this.level, sandHeight(x, z)); }
  private stars(x: number, y: number, z: number, count: number, size: number, speed: number): void { for (let n = 0; n < count; n++) { const a = (n + this.dice() * .6) / count * 6.2832, v = speed * (.6 + .5 * this.dice()); this.glint('star', x + Math.sin(a) * .3, y + .1, z + Math.cos(a) * .3, size * (.5 + .7 * this.dice()), .34 + .3 * this.dice(), 1, Math.sin(a) * v, 1.2 + 2.6 * this.dice(), Math.cos(a) * v); } }

  private splash(x: number, z: number, power: number, wide = .5 + 1.1 * power): void {
    const y = this.floor(x, z), k = clamp(power, .05, 1.6), from = wide > 2.2 ? wide + .2 : wide * .75; // (round a stool: not out of the wood of it)
    if (k > .22) this.crown(x, z, wide, .7 + 2.1 * k, false, .5 + .22 * k);
    this.bit('drop', x, y + .1, z, { count: Math.round(6 + 26 * k), speed: 1.2 + 3.2 * k, up: 3.4 + 5.4 * k, size: .055 + .045 * k, life: 1.5, round: from });
    this.puff('spray', x, y + .15, z, { count: Math.round(3 + 9 * k), speed: 1 + 2 * k, up: 1.4 + 3.2 * k, size: .3 + .34 * k, life: .5 + .3 * k, round: from });
  }
  private sand(x: number, y: number, z: number, power: number, wide = .3 + .9 * power): void {
    const k = clamp(power, .05, 1.6), from = wide > 2.2 ? wide + .1 : wide * .75;
    if (k > .45) this.crown(x, z, wide * .9, .4 + 1.1 * k, true, .44 + .16 * k);
    this.bit('sand', x, y + .05, z, { count: Math.round(5 + 22 * k), speed: 1.4 + 3.4 * k, up: 2.6 + 3.8 * k, size: .06 + .06 * k, life: 1.1, round: from });
    this.puff('sand', x, y + .12, z, { count: Math.round(3 + 9 * k), speed: 1.4 + 3.2 * k, up: .8 + 1.2 * k, size: .3 + .38 * k, life: .55 + .35 * k, round: from });
  }

  private happen(e: TideEvent, scene: TideScene): void {
    const { x, z } = e.at, k = clamp(e.power, .1, 1.5), bed = sandHeight(x, z), rock = onRock(x, z), wet = !rock && this.level > bed + .08, dry = !rock && !wet, king = scene.king;
    // (told of as where he stands: it happens on his belly, or on what was open of him)
    const his = (BODILY.has(e.kind) && e.at.distanceToSquared(king.at) < .4), y = !his ? e.at.y : king.open !== 'no' && king.openAt.y > king.at.y && (e.kind === 'hit' || e.kind === 'crownOff') ? king.openAt.y : king.at.y + (LYING.has(king.act) ? .9 : SITTING.has(king.act) ? 1.4 : 2.7);
    switch (e.kind) {
      case 'boom': { // the slap itself, and what it shakes loose under him. (A blow of the rider's flashes wide. One of his own does not: what runs out from that is orange, and nothing white may come before it.)
        const blow = king.act === 'spun' || king.act === 'bounced'; this.glint('puffring', x, y, z, blow ? 1.9 + 1.2 * k : 1.7, .28); if (blow) this.glint('ring', x, y, z, 3.4 + 2.4 * k, .42);
        if (dry) { this.sand(x, bed, z, .55 * k, 2); this.bit('sand', x, bed, z, { count: 26, speed: .7, up: 4.2, size: .06, spread: 9, life: .8 }); } else if (wet) this.splash(x, z, (blow ? .3 : .5) * k, 2.1);
        break; }
      case 'pat': this.glint('ring', x, y, z, 1.5 * k + .5, .26, .9); break;
      case 'slam': case 'land': {
        this.puff('dust', x, y + .15, z, { count: 11, speed: 5.4 * k, up: .7, size: .48, life: .6, round: 1.7 }); this.bit('chip', x, y + .1, z, { count: e.kind === 'slam' ? 12 : 7, speed: 3.6, up: 5, size: .1, life: 2.6, round: .7 }); this.glint('flat', x, y + .1, z, 3.6 + k, .34, .9);
        if (dry) this.sand(x, bed, z, .85 * k, 2.6); else if (wet) this.splash(x, z, 1.05 * k, 2.55);
        break; }
      case 'wedge': this.bit('chip', x, y + .1, z, { count: 7, speed: 2.4, up: 3.6, size: .085, life: 2 }); this.puff('dust', x, y + .1, z, { count: 4, speed: 1.6, size: .34, life: .5 }); break;
      case 'whoosh': this.puff('mist', x, y, z, { count: 4, speed: 1.2, up: .3, size: .5, life: .4, spread: 1.2 }); break;
      case 'thud': this.puff('dust', x, y + .15, z, { count: 14, speed: 6 * k, up: .8, size: .6, life: .7, round: 1.6 }); this.bit('stone', x, y + .1, z, { count: 14, speed: 4.4, up: 6, size: .12, life: 1.6, round: 1.8 }); this.glint('flat', x, y + .15, z, 5 + k, .42); this.splash(x, KING.rock.z + KING.rock.r + 1, .8 * k, 1.7); break;
      case 'kick': // a stool, thrown up by what came down next door
        if (dry) this.sand(x, bed, z, .3 * k, 2.4); else { this.bit('drop', x, this.level + .1, z, { count: 18, speed: 1.4, up: 6.4 * k, size: .085, round: 2.6 }); this.puff('spray', x, this.level + .15, z, { count: 9, speed: 1.4, up: 2.6 * k, size: .36, life: .5, round: 2.6 }); }
        break;
      case 'bounce': this.puff('dust', x, y, z, { count: 6, speed: 2.8, up: .8, size: .3, life: .4, round: .4 }); this.glint('flat', x, y + .06, z, 1.6, .28, .8); break;
      case 'knock': this.stars(x, y + 1.2, z, 5, .4, 3); this.puff('dust', x, y + .1, z, { count: 5, speed: 2.2, up: .6, size: .3, life: .4, round: .3 }); break;
      case 'throw': this.glint('flat', x, y + .08, z, 2.6, .34); this.puff('dust', x, y + .1, z, { count: 7, speed: 2.6, up: 3.4, size: .34, life: .5, round: .8 }); if (wet) this.bit('drop', x, y, z, { count: 12, speed: 1.6, up: 7, size: .09, round: 2.3 }); break;
      case 'hit': this.stars(x, y, z, 9, .62, 5.4); this.glint('star', x, y + .1, z, 1.7, .26); this.glint('ring', x, y, z, 3.6, .36); this.puff('mist', x, y, z, { count: 5, speed: 3, up: 1.2, size: .45, life: .4 }); break;
      case 'crownOff': this.stars(x, y, z, 4, .4, 3.4); this.bit('chip', x, y, z, { count: 6, speed: 3, up: 4.6, size: .08, life: 2 }); break;
      case 'sink': { const s = scene.stools.find(o => Math.hypot(o.at.x - x, o.at.z - z) < 1); if (s) this.seethe(s, .8, .3); break; } // (all at once, what comes up round it for the next third of a second)
      case 'break':
        this.bit('chip', x, y - .1, z, { count: 34, speed: 5, up: 6.6, size: .19, life: 3.6, round: 1.3 }); this.puff('dust', x, y, z, { count: 9, speed: 3.4, up: 1.4, size: .52, life: .6, round: 1.4 }); if (dry) this.sand(x, bed, z, .8, 2.2); else if (wet) { this.splash(x, z, 1, 2.2); this.bubble(x, z, 2, 16); }
        break;
      case 'splash': this.splash(x, z, k); break;
      case 'plunge': this.splash(x, z, 1.3 * k, 2.6); this.bubble(x, z, 2.2, 14); break;
      case 'nutBurst':
        // (as wide as it hits: over the whole of the log's top)
        this.bit('shell', x, y + .1, z, { count: 13, speed: 8.5, up: 5.4, size: .15, life: 1.7, round: .3 }); this.bit('flesh', x, y + .1, z, { count: 9, speed: 7.5, up: 5, size: .12, life: 1.7, round: .3 }); this.bit('drop', x, y + .15, z, { count: 14, speed: 6, up: 4.4, size: .075, life: 1, round: .3 });
        this.puff('mist', x, y + .2, z, { count: 9, speed: 6, up: .8, size: .5, life: .4, round: .8 }); this.glint('flat', x, y + .08, z, 2.7, .3); if (wet && y < this.level + .3) this.splash(x, z, .4);
        break;
      case 'spunOut': this.bit('chip', x, y, z, { count: 12, speed: 5, up: 3.2, size: .11, life: 2, round: 1.8 }); this.puff('dust', x, y, z, { count: 10, speed: 5, up: .6, size: .5, life: .6, round: 1.8 }); this.glint('ring', x, y, z, 3.2, .34); this.stars(x, y, z, 5, .5, 5); break;
      case 'skip': this.splash(x, z, .6 * k, 1.5); break;
      case 'gromSpun': this.stars(x, y + .5, z, 3, .42, 3); this.puff('mist', x, y + .4, z, { count: 5, speed: 3, up: .9, size: .34, life: .4 }); this.glint('ring', x, y + .5, z, 1.6, .26); break;
      case 'gromFlat': this.stars(x, y + .3, z, 3, .36, 2.6); this.puff('dust', x, y + .1, z, { count: 8, speed: 3.6, up: .5, size: .3, life: .45, round: .4 }); this.glint('flat', x, y + .08, z, 1.5, .26); break;
      case 'gromYelp': this.stars(x, y + .9, z, 3, .3, 2.2); break;
      case 'gulp': this.splash(x, z, .85, 1.1); break;
      case 'bandDrop': if (dry) this.sand(x, bed, z, .25); else if (wet) this.splash(x, z, .3); break;
      case 'pip': this.glint('ring', x, y, z, .55, .26); break;
      case 'tideIn': this.puff('mist', x, y + .2, z, { count: 8, speed: 3, up: 1.2, size: .8, life: .9, spread: 3 }); break;
      case 'tideOut': { const all = k ** 3; this.puff('mist', x, this.level + .3, z, { count: Math.round(3 + 15 * all), speed: 3 + all, up: .8 + .8 * all, size: .4 + .6 * all, life: .5 + .7 * all, spread: 4 + 6 * all }); break; } // (only the last of them is a cloud: after the others he has to see where he comes down)
      case 'squeezePop': this.glint('ring', x, y, z, 1.7, .26, .8); if (dry) this.sand(x, bed, z, .4, 1.1); break;
      case 'toe': this.stars(x, y + .2, z, 5, .4, 2.6); this.glint('star', x, y + .25, z, .9, .3); break;
      case 'boil': // his way under water: it comes up white over him, and higher the nearer he is to coming up himself
        for (let n = 0; n < 9; n++) { const a = this.dice() * 6.2832, out = (.7 + .7 * k) * Math.sqrt(this.dice()); this.bit('bubble', x + Math.sin(a) * out, this.level - .1, z + Math.cos(a) * out, { count: 1, speed: .3, up: .5 + .7 * k, size: .13 + .12 * k, life: .8, spread: .05 }); }
        this.puff('spray', x, this.level + .1, z, { count: 3, speed: .8, up: .6 + 1.5 * k, size: .28 + .22 * k, life: .6, spread: 1 + .5 * k }); break;
    }
  }

  /** Air coming up round something that goes under. */
  private bubble(x: number, z: number, r: number, count: number): void { const y = this.floor(x, z); for (let n = 0; n < count; n++) { const a = this.dice() * 6.2832, out = r + .1 + .5 * this.dice(); this.bit('bubble', x + Math.sin(a) * out, y - .16, z + Math.cos(a) * out, { count: 1, speed: .12, up: .5, size: .13, life: .75, spread: .05 }); } }
  /** And round a log that is about to, from the first of it: it takes them along, bigger ones and more of them the nearer it is, and most of them on this side of it, where they are seen. */
  private seethe(s: StoolState, tired: number, dt: number): void {
    for (let due = dt * (18 + 42 * tired) + this.dice(); due >= 1; due--) {
      const a = (this.dice() + this.dice() - 1) * Math.PI * 1.1, out = s.r + .12 + (.2 + .55 * tired) * this.dice(), i = this.bNext;
      this.bit('bubble', s.at.x + Math.sin(a) * out, this.level - .12, s.at.z + Math.cos(a) * out, { count: 1, speed: .15, up: .7 + 1.3 * tired, size: .11 + .08 * tired, life: .7, spread: .05 }); this.bOn[i] = s.id;
    }
  }

  update(dt: number, scene: TideScene): void {
    this.rose = scene.water.level - this.level; this.level = scene.water.level; this.dry = this.level < .1;
    for (const e of scene.events) this.happen(e, scene);
    // A stool that is going down slowly says so before it is under: it bubbles all round. (Into the water: not with it, as the tide goes out.)
    for (const s of scene.stools) {
      const was = this.stood[Math.min(15, s.id) * 3 + 1]; if (Number.isNaN(was) || dt <= 0 || s.kind !== 'log' || s.state !== 'whole' || this.dry) continue;
      if (s.tired) { this.seethe(s, s.tired, dt); continue; }
      const down = (was - s.at.y + this.rose) / dt; if (down > .22 && down < 2.6 && s.at.y > this.level - 1.6 && this.dice() < dt * 34) this.bubble(s.at.x, s.at.z, s.r, 2);
    }
    // What a running ring tears off its own top.
    for (const w of scene.waves) if (w.r > .8 && w.r < w.reach - .6 && w.kind !== 'splash') for (let n = 0; n < 3; n++) {
      const a = this.dice() * 6.2832, x = w.x + Math.sin(a) * (w.r - .2), z = w.z + Math.cos(a) * (w.r - .2), sandy = w.kind === 'sand'; if (Math.abs(x) > 20 || z > 14 || z < -20 || sandy && sandHeight(x, z) < -.5) continue;
      const y = (sandy ? sandHeight(x, z) : this.level) + w.tall * .8; this.bit(sandy ? 'sand' : 'drop', x, y, z, { count: 1, speed: .8, up: 2.6, size: .07, life: .7, vx: Math.sin(a) * w.speed * .45, vz: Math.cos(a) * w.speed * .45, spread: .1 });
      if (n === 0) this.puff(sandy ? 'sand' : 'spray', x, y - .1, z, { count: 1, speed: .4, up: .6, size: .26, life: .34, vx: Math.sin(a) * w.speed * .5, vz: Math.cos(a) * w.speed * .5, spread: .1 });
    }
    // And the front of the tide, coming in over the sand.
    if (scene.water.front !== null) for (let n = 0; n < 2; n++) { const x = (this.dice() - .5) * 34, z = scene.water.front; if (sandHeight(x, z) > -.5) { this.puff('spray', x, .2, z, { count: 1, speed: .5, up: 1.4, size: .34, life: .42, vz: 2.4 }); this.bit('drop', x, .3, z, { count: 2, speed: .8, up: 3, size: .07, life: .7, vz: 2.4 }); } }
    this.stools = scene.stools; this.step(dt); for (const s of scene.stools) if (s.id < 16) s.at.toArray(this.stood, s.id * 3);
  }

  private step(dt: number): void {
    const p = this.p, b = this.b, g = this.g;
    for (let i = 0; i < PUFFS; i++) { if (!ageing(p, i, dt)) continue; const k = PUFF[this.pKind[i]]; fly(p, i, dt, -k.rise, k.drag); this.pTurn[i] += dt * (i % 2 ? .6 : -.6); }
    for (let i = 0; i < BITS; i++) {
      if (!ageing(b, i, dt)) continue; const k = BIT[this.bKind[i]], j = i * 3; if (this.bDown[i]) { if (this.bDown[i] === 2) b.at[j + 1] = this.level + .02; else if (this.bOn[i] >= 0) this.carry(i, j); continue; }
      fly(b, i, dt, k.fall, k.drag); if (this.bKind[i] === 'bubble') { b.at[j + 1] += this.rose; if (this.bOn[i] >= 0) this.drift(i, j); if (this.level < sandHeight(b.at[j], b.at[j + 2]) + .05) b.left[i] = 0; continue; }
      let floor = this.floor(b.at[j], b.at[j + 2]); if (b.v[j + 1] < 0) for (const s of this.stools) if (s.state === 'whole' && s.at.y > floor && b.was[j + 1] > s.at.y - .25 && (b.at[j] - s.at.x) ** 2 + (b.at[j + 2] - s.at.z) ** 2 < s.r * s.r) { floor = s.at.y; this.bOn[i] = s.id; }
      if (b.v[j + 1] < 0 && b.at[j + 1] < floor) {
        const wet = this.level >= floor - .001, ends = k.ends === 'gone' || k.ends === 'lies' && wet ? 0 : wet ? 2 : 1;
        if (wet) this.bOn[i] = -1; if (!ends) { b.left[i] = 0; continue; } b.at[j + 1] = floor + .03; b.v[j] = b.v[j + 1] = b.v[j + 2] = 0; this.bDown[i] = ends;
      }
    }
    for (let i = 0; i < GLINTS; i++) if (ageing(g, i, dt)) fly(g, i, dt, 5, 2.2);
    for (const c of this.c) { c.was = c.t; c.t = Math.min(1, c.t + dt / c.span); }
  }

  /** A bubble goes along with the log it came up at. */
  private drift(i: number, j: number): void { const s = this.stools.find(o => o.id === this.bOn[i]), k = this.bOn[i] * 3; if (!s || Math.abs(s.at.x - this.stood[k]) > 2) { this.bOn[i] = -1; return; } this.b.at[j] += s.at.x - this.stood[k]; this.b.at[j + 2] += s.at.z - this.stood[k + 2]; }
  /** What lies on a stool goes where that goes, and is gone when it is. */
  private carry(i: number, j: number): void {
    const s = this.stools.find(o => o.id === this.bOn[i]), b = this.b, k = this.bOn[i] * 3; if (!s || s.state !== 'whole' || s.at.y < this.level || Math.abs(s.at.x - this.stood[k]) > 2) { b.left[i] = 0; return; }
    b.at[j] += s.at.x - this.stood[k]; b.at[j + 1] = s.at.y + .03; b.at[j + 2] += s.at.z - this.stood[k + 2];
  }

  present(alpha: number): void {
    const a = clamp(alpha, 0, 1), { centre, look, tint, glintAt, glintLook, crown } = this.attr; let n = 0;
    for (let i = 0; i < PUFFS; i++) {
      if (this.p.left[i] <= 0) continue; const k = PUFF[this.pKind[i]], age = 1 - this.p.left[i] / this.p.span[i]; at(this.p, i, a, _p);
      centre.setXYZ(n, _p.x, _p.y, _p.z); look.setXYZW(n, this.p.size[i] * (1 + (k.grow - 1) * Math.sqrt(age)), this.pTurn[i], k.alpha * Math.min(1, age * 14 + .3) * Math.min(1, (1 - age) * 5), age); _c.lerpColors(k.from, k.to, age); tint.setXYZ(n++, _c.r, _c.g, _c.b);
    }
    this.puffs.geometry.instanceCount = n; this.puffs.visible = n > 0; if (n) centre.needsUpdate = look.needsUpdate = tint.needsUpdate = true;
    let any = false;
    for (let i = 0; i < BITS; i++) {
      const left = this.b.left[i]; if (left <= 0) { if (this.bitsShown) this.bits.setMatrixAt(i, ZERO); continue; }
      any = true; const kind = this.bKind[i], k = BIT[kind], age = 1 - left / this.b.span[i], j = i * 3, v = this.b.v; at(this.b, i, a, _p);
      let s = this.b.size[i] * Math.min(1, left * 6); _s.set(k.shape[0], k.shape[1], k.shape[2]);
      if (kind === 'drop' || kind === 'sand') { _d.set(v[j], v[j + 1], v[j + 2]); const speed = _d.length(); if (speed > .01) _q.setFromUnitVectors(Z, _d.divideScalar(speed)); else _q.identity(); if (kind === 'drop') _s.z = 1.1 + Math.min(2, speed * .18); }
      else if (kind === 'bubble') { _q.identity(); s *= .4 + .8 * Math.min(1, age * 2.2); if (age > .92) s *= 1.35; }
      else if (this.bDown[i]) _q.setFromEuler(_e.set(0, this.bSpin[i], 0)); else _q.setFromEuler(_e.set(this.bSpin[i] * age * 1.3, this.bSpin[i], this.bSpin[i] * age));
      this.bits.setMatrixAt(i, _m.compose(_p, _q, _s.multiplyScalar(s)));
    }
    if (any || this.bitsShown) this.bits.instanceMatrix.needsUpdate = true; this.bitsShown = any; this.bits.visible = any;
    n = 0;
    for (let i = 0; i < GLINTS; i++) {
      if (this.g.left[i] <= 0) continue; const age = 1 - this.g.left[i] / this.g.span[i], star = this.gKind[i] === 0, k = 1 - (1 - age) ** 3; at(this.g, i, a, _p);
      glintAt.setXYZW(n, _p.x, _p.y, _p.z, this.g.size[i] * (star ? Math.min(1, age * 7) * (1 - age * .55) : .18 + .82 * k)); glintLook.setXYZW(n++, this.gKind[i], this.gTurn[i] + (star ? age * .9 : 0), age, this.gBright[i]);
    }
    this.glints.geometry.instanceCount = n; this.glints.visible = n > 0; if (n) glintAt.needsUpdate = glintLook.needsUpdate = true;
    any = false;
    for (const [i, c] of this.c.entries()) {
      if (c.t >= 1) { this.crowns.setMatrixAt(i, ZERO); continue; } any = true;
      this.crowns.setMatrixAt(i, _m.makeScale(c.wide, 1, c.wide).setPosition(c.x, c.y - .06, c.z)); crown.setXYZW(i, lerp(c.was, c.t, a), c.tall, c.turn, c.sand);
    }
    this.crowns.visible = any; this.crowns.instanceMatrix.needsUpdate = crown.needsUpdate = true;
  }

  cut(scene: TideScene): void { this.level = scene.water.level; this.p.left.fill(0); this.b.left.fill(0); this.g.left.fill(0); for (const c of this.c) c.t = c.was = 1; this.stood.fill(NaN); }

  dispose(): void { for (const o of [this.puffs, this.bits, this.glints, this.crowns]) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } this.bits.dispose(); this.crowns.dispose(); this.root.removeFromParent(); }
}

const onRock = (x: number, z: number): boolean => Math.hypot(x - KING.rock.x, z - KING.rock.z) < KING.rock.r;
interface Pool { at: Float32Array; was: Float32Array; v: Float32Array; left: Float32Array; span: Float32Array; size: Float32Array; }
const pool = (n: number): Pool => ({ at: new Float32Array(n * 3), was: new Float32Array(n * 3), v: new Float32Array(n * 3), left: new Float32Array(n), span: new Float32Array(n).fill(1), size: new Float32Array(n) });
function put(o: Pool, i: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, span: number, size: number): void { const j = i * 3; o.at[j] = o.was[j] = x; o.at[j + 1] = o.was[j + 1] = y; o.at[j + 2] = o.was[j + 2] = z; o.v[j] = vx; o.v[j + 1] = vy; o.v[j + 2] = vz; o.left[i] = o.span[i] = span; o.size[i] = size; }
/** One step older; and whether there is anything left of it. */
function ageing(o: Pool, i: number, dt: number): boolean { const j = i * 3; o.was[j] = o.at[j]; o.was[j + 1] = o.at[j + 1]; o.was[j + 2] = o.at[j + 2]; if (o.left[i] <= 0) return false; o.left[i] -= dt; return o.left[i] > 0; }
function fly(o: Pool, i: number, dt: number, fall: number, drag: number): void { const j = i * 3, d = Math.exp(-dt * drag); o.v[j] *= d; o.v[j + 2] *= d; o.v[j + 1] = o.v[j + 1] * d - fall * dt; o.at[j] += o.v[j] * dt; o.at[j + 1] += o.v[j + 1] * dt; o.at[j + 2] += o.v[j + 2] * dt; }
function at(o: Pool, i: number, a: number, out: THREE.Vector3): void { const j = i * 3; out.set(lerp(o.was[j], o.at[j], a), lerp(o.was[j + 1], o.at[j + 1], a), lerp(o.was[j + 2], o.at[j + 2], a)); }
/** What a paint's shader has to be told of before anything else is said in it. */
function declared(m: THREE.MeshLambertMaterial, attributes: string): THREE.MeshLambertMaterial { const before = m.onBeforeCompile; m.onBeforeCompile = (shader, renderer) => { before.call(m, shader, renderer); shader.vertexShader = `${attributes}\n${shader.vertexShader}`; }; return m; }
/** Once round (x: the angle), and from its foot to its top (y: 0..1). */
function crownShape(): THREE.InstancedBufferGeometry {
  const around = 72, up = 7, points: number[] = [], index: number[] = [];
  for (let i = 0; i <= around; i++) for (let j = 0; j <= up; j++) { points.push(i / around * Math.PI * 2, j / up, 0); if (i < around && j < up) { const v = i * (up + 1) + j; index.push(v, v + 1, v + up + 1, v + 1, v + up + 2, v + up + 1); } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(points.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(index); return g;
}
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0), Z = new THREE.Vector3(0, 0, 1);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color();

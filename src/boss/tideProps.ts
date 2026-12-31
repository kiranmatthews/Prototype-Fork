import * as THREE from 'three';
import { TideNets } from './tideNets';
import { TideArcs } from './tideMarks';
import { LogBody, NutBody, NUT_RIG, STOOL_RIG, THRONE_RIG, poise } from './tidePropRigs';
import type { RigSpec } from './tideProxy';
import { TideSet } from './tideSet';
import type { NutState, Rim, StoolState, TidePart, TideScene } from './tideTypes';

// WHAT IS STOOD ON, SAT ON AND THROWN: the logs, the three of his throne, his coconuts. (The rock, and what the tide has left, are in tideSet.ts.)
//
// A log is only wood until its rim lights up. Orange, and it is about to be come down on; cyan, and it is about to throw whoever
// is on it; white, coming and going: be on one of these. A plain rim says nothing. What says it is a band of light round the
// edge and down over it, lit by nothing else, so that it is seen from above and from the side, by day and by the moon.
// A coconut that bursts hits the whole of the top it comes down on, and its milk runs out over all of that: in the same draw.

export const RIGS: readonly RigSpec[] = [STOOL_RIG, THRONE_RIG, NUT_RIG];

const LOGS = 12, NUTS = 3;
/** The milk of a coconut is dry again after so long (s). */
const DRY = .75;
const SAYS: Record<Rim, number> = { plain: 0, danger: 1, chance: 2, call: 3 };
const { lerp, clamp } = THREE.MathUtils;

const rimVertex = /* glsl */`
attribute float aPart; attribute vec4 aAt; attribute vec4 aWay; attribute vec4 aSay; varying float vAcross, vPart, vRound; varying vec2 vFlat; varying vec4 vSay;
void main() {
  // aPart 0: flat on the edge, from inside to the rim (for what is spilt: from the middle); 1: from the rim down the bark.
  vAcross = position.y; vPart = aPart; vRound = position.x; vSay = aSay; float r = aAt.w, grow = mix(.9, 1., aSay.w);
  float out_ = aPart < .5 ? mix(aSay.x > 3.5 ? 0. : r - .44, r + .02, vAcross) : r + mix(.02, .12, vAcross), y = aPart < .5 ? .035 : mix(.035, -.36, vAcross);
  vec3 p = vec3(sin(position.x) * out_ * grow, y, cos(position.x) * out_ * grow); vFlat = p.xz / r;
  p += 2. * cross(aWay.xyz, cross(aWay.xyz, p) + aWay.w * p); gl_Position = projectionMatrix * modelViewMatrix * vec4(aAt.xyz + p, 1.);
}`;
const rimFragment = /* glsl */`
varying float vAcross, vPart, vRound; varying vec2 vFlat; varying vec4 vSay; uniform float uTime;
void main() {
  float kind = vSay.x, heat = vSay.y, shown = vSay.w, k, a; vec3 c;
  // Brightest along the very edge, thinning out over the top and down the side.
  float edge = vPart < .5 ? smoothstep(0., .55, vAcross) : 1. - smoothstep(.5, 1., vAcross), line = vPart < .5 ? smoothstep(.62, .7, vAcross) : 1. - smoothstep(.25, .34, vAcross);
  if (kind < 1.5) { float beat = .5 + .5 * sin(uTime * mix(9., 30., heat * heat)); k = mix(.55, 1., heat); c = mix(vec3(1., .17, .006), vec3(1., .62, .25), line * heat * beat * .8); a = max(line, edge * mix(.35, .8, heat)) * k; }
  // (it comes round from under the rim: something is being wound up)
  else if (kind < 2.5) { float run = .5 + .5 * sin(vRound * 6. + uTime * 5.); k = mix(.5, 1., heat); c = mix(vec3(.016, .62, .87), vec3(.62, 1., 1.), line * mix(.15, .75, run * heat)); a = max(line, edge * mix(.25, .7, heat)) * k; }
  // Milk: over the rim before one can blink, bright where it runs, and then it dries in patches.
  else if (kind > 3.5) {
    float seed = vSay.z, turn = atan(vFlat.x, vFlat.y), d = vPart < .5 ? length(vFlat) : 1. + .17 * vAcross, lobe = .5 + .28 * sin(turn * 5. + seed) + .22 * sin(turn * 9. - seed * 1.7);
    float front = (1. - pow(1. - min(1., heat / .22), 3.)) * (1.02 + .2 * lobe), runs = 1. - smoothstep(.16, .42, heat);
    float patches = .5 + .5 * sin(vFlat.x * 10. + seed + 2. * sin(vFlat.y * 6.)) * sin(vFlat.y * 11. - seed + 2. * sin(vFlat.x * 5.)), dries = smoothstep(.16, .95, heat) * 1.15, lip = runs * smoothstep(front - .3, front - .05, d);
    c = mix(vec3(.50, .53, .58), vec3(.93, .94, .90), max(lip, .2 * runs)); a = (1. - smoothstep(front - .04, front, d)) * smoothstep(dries - .15, dries, patches) * mix(.62, .92, lip);
  }
  else { k = mix(.12, 1., heat); c = vec3(.94, .97, 1.); a = max(line, edge * .5) * k; }
  a *= shown; if (a < .01) discard; gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
}`;

interface Light { kind: number; heat: number; was: number; shown: number; shownWas: number; arcs: number; arcsWas: number; readonly at: THREE.Vector3; readonly atWas: THREE.Vector3; readonly way: THREE.Quaternion; readonly wayWas: THREE.Quaternion }

export class TideProps implements TidePart {
  readonly root = new THREE.Group();
  readonly ready: Promise<void>;
  private readonly logs: LogBody[]; private readonly nuts: NutBody[];
  readonly set = new TideSet();
  private readonly rims: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>; private readonly arcs = new TideArcs(LOGS);
  private readonly aAt = attr(); private readonly aWay = attr(); private readonly aSay = attr();
  private readonly lights: Light[] = Array.from({ length: LOGS }, () => ({ kind: 0, heat: 0, was: 0, shown: 0, shownWas: 0, arcs: 0, arcsWas: 0, at: new THREE.Vector3(), atWas: new THREE.Vector3(), way: new THREE.Quaternion(), wayWas: new THREE.Quaternion() }));
  /** What each coconut has spilt: over which log (-1: none), and how long ago. */
  private readonly spilt = Array.from({ length: NUTS }, () => ({ log: -1, t: 0, was: 0, burst: false }));
  private time = 0; private dt = 0;

  private readonly nets: TideNets;

  constructor(pads: readonly (THREE.Mesh | null)[] = []) {
    this.nets = new TideNets(pads);
    this.root.add(...this.nets.beds.map(b => b.net.group));
    this.root.name = 'King Tide props';
    this.logs = Array.from({ length: LOGS }, (_, i) => new LogBody(i, i < LOGS - 3 ? 'log' : 'throne')); this.nuts = Array.from({ length: NUTS }, (_, i) => new NutBody(i));
    const n = 56, at: number[] = [], part: number[] = [], index: number[] = []; for (const p of [0, 1]) for (let i = 0; i <= n; i++) for (const k of [0, 1]) { at.push(i / n * Math.PI * 2, k, 0); part.push(p); if (i < n && k === 0) { const v = p * (n + 1) * 2 + i * 2; index.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1)); g.setIndex(index); g.setAttribute('aAt', this.aAt); g.setAttribute('aWay', this.aWay); g.setAttribute('aSay', this.aSay); g.instanceCount = 0;
    this.rims = new THREE.Mesh(g, new THREE.ShaderMaterial({ name: 'tide-rims', vertexShader: rimVertex, fragmentShader: rimFragment, uniforms: { uTime: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false })); this.rims.material.forceSinglePass = true;
    this.rims.name = 'Rims'; this.rims.frustumCulled = false; this.rims.renderOrder = 5; this.rims.visible = false; this.rims.userData.visualOnly = true;
    this.root.add(this.set.root, ...this.logs.map(l => l.thing.set.object), ...this.nuts.map(o => o.thing.set.object), this.rims, this.arcs.mesh);
    this.ready = Promise.all([this.set.ready, ...[...this.logs, ...this.nuts].map(o => o.thing.slot.ready)]).then(() => undefined);
  }

  update(dt: number, scene: TideScene): void { this.time += dt; this.dt = dt; this.step(dt, scene, false); }
  private step(dt: number, scene: TideScene, cut: boolean): void {
    const sea = scene.water.level;
    for (const [i, l] of this.logs.entries()) { const s = scene.stools[i]; if (!s) continue; l.step(dt, s, sea); this.light(this.lights[i], s, dt, sea, cut); }
    for (const [i, n] of this.nuts.entries()) { const o = scene.nuts[i]; if (o) { n.step(dt, o, sea); this.spill(this.spilt[i], o, scene); } }
    this.nets.step(dt, scene.stools, cut);
    this.set.step(dt, scene, cut);
  }

  private spill(k: { log: number; t: number; was: number; burst: boolean }, nut: NutState, { stools }: TideScene): void {
    const burst = nut.state === 'burst'; if (burst && !k.burst) { k.t = 0; k.log = stools.findIndex(s => s.state === 'whole' && Math.hypot(s.at.x - nut.at.x, s.at.z - nut.at.z) < s.r && Math.abs(s.at.y - nut.at.y) < .8); }
    k.burst = burst; k.was = k.t; k.t = nut.t; if (!burst || k.t > DRY || k.log >= 0 && stools[k.log].state !== 'whole') k.log = -1;
  }
  /** What its rim says; it comes up in a tenth of a second and is gone in one. (One that can be spun away has a bright rim to its arcs: from up here they are thin.) */
  private light(l: Light, s: StoolState, dt: number, sea: number, cut: boolean): void {
    const loose = s.arcs > 0 && s.rim === 'plain', says = s.state === 'whole' && s.at.y > sea - .1 ? SAYS[loose ? 'chance' : s.rim] : 0, heat = loose ? s.arcs : s.heat, there = s.state === 'whole' || s.state === 'flying', far = cut || l.at.distanceToSquared(s.at) > 6;
    l.was = l.heat; l.shownWas = l.shown; l.arcsWas = l.arcs; l.atWas.copy(l.at); l.wayWas.copy(l.way); l.at.copy(s.at); poise(s, l.way); if (far) { l.atWas.copy(l.at); l.wayWas.copy(l.way); }
    if (says) { if (l.kind !== says) { l.kind = says; l.was = heat; if (l.shown > .5) l.shown = l.shownWas = .5; } l.heat = heat; }
    const step = (from: number, to: number): number => cut ? to : from + clamp(to - from, -dt * 11, dt * 14); l.shown = step(l.shown, says ? 1 : 0); l.arcs = step(l.arcs, there && s.state === 'whole' ? s.arcs : 0); if (cut) { l.was = l.heat; l.shownWas = l.shown; l.arcsWas = l.arcs; }
  }

  present(alpha: number, scene: TideScene): void {
    const a = clamp(alpha, 0, 1), time = this.time - (1 - a) * this.dt; let n = 0;
    for (const l of this.logs) l.present(a); for (const o of this.nuts) o.present(a); this.set.present(a);
    for (const { net, id } of this.nets.beds) if (id >= 0) {
      const l = this.lights[id];
      net.group.position.lerpVectors(l.atWas, l.at, a);
      net.group.quaternion.slerpQuaternions(l.wayWas, l.way, a);
    }
    for (const [i, k] of this.spilt.entries()) if (k.log >= 0) { const l = this.lights[k.log]; this.put(n++, l, scene.stools[k.log].r, a); this.aSay.setXYZW(n - 1, 4, lerp(k.was, k.t, a) / DRY, i * 2.3 + this.lights.indexOf(l), 1); }
    for (const [i, l] of this.lights.entries()) {
      const shown = lerp(l.shownWas, l.shown, a), arcs = lerp(l.arcsWas, l.arcs, a), s = scene.stools[i]; if (!s || shown < .01 && arcs < .01) continue; _p.lerpVectors(l.atWas, l.at, a);
      // (round his throne they are wider, and come and go: they are to be seen from the other end of both rows)
      if (arcs > .01) this.arcs.put(_p.x, _p.y - s.tall / 2, _p.z, s.r * (s.kind === 'log' ? 1.28 : 1.52 + .1 * Math.sin(time * 6)), arcs);
      if (shown < .01) continue; this.put(n, l, s.r, a); this.aSay.setXYZW(n++, l.kind, lerp(l.was, l.heat, a), i, shown);
    }
    this.rims.visible = n > 0; this.rims.geometry.instanceCount = n; this.rims.material.uniforms.uTime.value = time; if (n) this.aAt.needsUpdate = this.aWay.needsUpdate = this.aSay.needsUpdate = true;
    this.arcs.draw(time);
  }

  private put(n: number, l: Light, r: number, a: number): void { _p.lerpVectors(l.atWas, l.at, a); _q.slerpQuaternions(l.wayWas, l.way, a); this.aAt.setXYZW(n, _p.x, _p.y, _p.z, r); this.aWay.setXYZW(n, _q.x, _q.y, _q.z, _q.w); }

  cut(scene: TideScene): void { this.dt = 0; for (const l of this.logs) l.forget(); for (const o of this.nuts) o.forget(); this.step(0, scene, true); }
  dispose(): void {
    this.nets.dispose();
    for (const o of [...this.logs, ...this.nuts]) o.dispose(); this.arcs.dispose(); this.rims.geometry.dispose(); this.rims.material.dispose(); this.set.dispose(); this.root.removeFromParent();
  }
}

function attr(): THREE.InstancedBufferAttribute { return new THREE.InstancedBufferAttribute(new Float32Array((LOGS + NUTS) * 4), 4).setUsage(THREE.DynamicDrawUsage); }
const _p = new THREE.Vector3(), _q = new THREE.Quaternion();

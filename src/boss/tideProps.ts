import * as THREE from 'three';
import { TideArcs } from './tideMarks';
import { LogBody, NutBody, NUT_RIG, STOOL_RIG, THRONE_RIG, poise } from './tidePropRigs';
import { Buoy, shore } from './tidePropRock';
import { tideGrey, type RigSpec } from './tideProxy';
import type { Rim, StoolState, TidePart, TideScene } from './tideTypes';

// WHAT IS STOOD ON, SAT ON AND THROWN: the logs, the three of his throne, his coconuts; the rock, and what the tide has left.
//
// A log is only wood until its rim lights up. Orange, and it is about to be come down on; cyan, and it is about to throw whoever
// is on it; white, coming and going: be on one of these. A plain rim says nothing. What says it is a band of light round the
// edge and down over it, lit by nothing else, so that it is seen from above and from the side, by day and by the moon.

export const RIGS: readonly RigSpec[] = [STOOL_RIG, THRONE_RIG, NUT_RIG];

const LOGS = 12, NUTS = 3;
const SAYS: Record<Rim, number> = { plain: 0, danger: 1, chance: 2, call: 3 };
const { lerp, clamp } = THREE.MathUtils;

const rimVertex = /* glsl */`
attribute float aPart; attribute vec4 aAt; attribute vec4 aWay; attribute vec4 aSay; varying float vAcross, vPart, vRound; varying vec4 vSay;
void main() {
  // aPart 0: flat on the edge, from inside to the rim; 1: from the rim down the bark.
  vAcross = position.y; vPart = aPart; vRound = position.x; vSay = aSay; float r = aAt.w, grow = mix(.9, 1., aSay.w);
  float out_ = aPart < .5 ? mix(r - .44, r + .02, vAcross) : r + mix(.02, .12, vAcross), y = aPart < .5 ? .035 : mix(.035, -.36, vAcross);
  vec3 p = vec3(sin(position.x) * out_ * grow, y, cos(position.x) * out_ * grow);
  p += 2. * cross(aWay.xyz, cross(aWay.xyz, p) + aWay.w * p); gl_Position = projectionMatrix * modelViewMatrix * vec4(aAt.xyz + p, 1.);
}`;
const rimFragment = /* glsl */`
varying float vAcross, vPart, vRound; varying vec4 vSay; uniform float uTime;
void main() {
  float kind = vSay.x, heat = vSay.y, shown = vSay.w, k, a; vec3 c;
  // Brightest along the very edge, thinning out over the top and down the side.
  float edge = vPart < .5 ? smoothstep(0., .55, vAcross) : 1. - smoothstep(.5, 1., vAcross), line = vPart < .5 ? smoothstep(.62, .7, vAcross) : 1. - smoothstep(.25, .34, vAcross);
  if (kind < 1.5) { float beat = .5 + .5 * sin(uTime * mix(9., 30., heat * heat)); k = mix(.55, 1., heat); c = mix(vec3(1., .17, .006), vec3(1., .62, .25), line * heat * beat * .8); a = max(line, edge * mix(.35, .8, heat)) * k; }
  // (it comes round from under the rim: something is being wound up)
  else if (kind < 2.5) { float run = .5 + .5 * sin(vRound * 6. + uTime * 5.); k = mix(.5, 1., heat); c = mix(vec3(.016, .62, .87), vec3(.62, 1., 1.), line * mix(.15, .75, run * heat)); a = max(line, edge * mix(.25, .7, heat)) * k; }
  else { k = mix(.12, 1., heat); c = vec3(.94, .97, 1.); a = max(line, edge * .5) * k; }
  a *= shown; if (a < .01) discard; gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
}`;

interface Light { kind: number; heat: number; was: number; shown: number; shownWas: number; arcs: number; arcsWas: number; readonly at: THREE.Vector3; readonly atWas: THREE.Vector3; readonly way: THREE.Quaternion; readonly wayWas: THREE.Quaternion }

export class TideProps implements TidePart {
  readonly root = new THREE.Group();
  readonly ready: Promise<void>;
  private readonly logs: LogBody[]; private readonly nuts: NutBody[];
  private readonly paint = tideGrey(); private readonly shore: THREE.Mesh; private readonly buoy: Buoy;
  private readonly rims: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>; private readonly arcs = new TideArcs(LOGS);
  private readonly aAt = attr(); private readonly aWay = attr(); private readonly aSay = attr();
  private readonly lights: Light[] = Array.from({ length: LOGS }, () => ({ kind: 0, heat: 0, was: 0, shown: 0, shownWas: 0, arcs: 0, arcsWas: 0, at: new THREE.Vector3(), atWas: new THREE.Vector3(), way: new THREE.Quaternion(), wayWas: new THREE.Quaternion() }));
  private time = 0; private dt = 0;

  constructor() {
    this.root.name = 'King Tide props';
    this.logs = Array.from({ length: LOGS }, (_, i) => new LogBody(i, i < LOGS - 3 ? 'log' : 'throne')); this.nuts = Array.from({ length: NUTS }, (_, i) => new NutBody(i));
    this.paint.name = 'tide-shore'; this.shore = shore(this.paint); this.buoy = new Buoy(this.paint);
    const n = 56, at: number[] = [], part: number[] = [], index: number[] = []; for (const p of [0, 1]) for (let i = 0; i <= n; i++) for (const k of [0, 1]) { at.push(i / n * Math.PI * 2, k, 0); part.push(p); if (i < n && k === 0) { const v = p * (n + 1) * 2 + i * 2; index.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1)); g.setIndex(index); g.setAttribute('aAt', this.aAt); g.setAttribute('aWay', this.aWay); g.setAttribute('aSay', this.aSay); g.instanceCount = 0;
    this.rims = new THREE.Mesh(g, new THREE.ShaderMaterial({ name: 'tide-rims', vertexShader: rimVertex, fragmentShader: rimFragment, uniforms: { uTime: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false })); this.rims.material.forceSinglePass = true;
    this.rims.name = 'Rims'; this.rims.frustumCulled = false; this.rims.renderOrder = 5; this.rims.visible = false; this.rims.userData.visualOnly = true;
    this.root.add(this.shore, this.buoy.mesh, ...this.logs.map(l => l.thing.set.object), ...this.nuts.map(o => o.thing.set.object), this.rims, this.arcs.mesh);
    this.ready = Promise.all([...this.logs, ...this.nuts].map(o => o.thing.slot.ready)).then(() => undefined);
  }

  update(dt: number, scene: TideScene): void { this.time += dt; this.dt = dt; this.step(dt, scene, false); }
  private step(dt: number, scene: TideScene, cut: boolean): void {
    const sea = scene.water.level;
    for (const [i, l] of this.logs.entries()) { const s = scene.stools[i]; if (!s) continue; l.step(dt, s, sea); this.light(this.lights[i], s, dt, sea, cut); }
    for (const [i, n] of this.nuts.entries()) if (scene.nuts[i]) n.step(dt, scene.nuts[i], sea);
    this.buoy.step(dt, scene, cut);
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
    for (const l of this.logs) l.present(a); for (const o of this.nuts) o.present(a); this.buoy.present(a);
    for (const [i, l] of this.lights.entries()) {
      const shown = lerp(l.shownWas, l.shown, a), arcs = lerp(l.arcsWas, l.arcs, a), s = scene.stools[i]; if (!s || shown < .01 && arcs < .01) continue; _p.lerpVectors(l.atWas, l.at, a);
      if (arcs > .01) this.arcs.put(_p.x, _p.y - s.tall / 2, _p.z, s.r * 1.28, arcs);
      if (shown < .01) continue; _q.slerpQuaternions(l.wayWas, l.way, a); this.aAt.setXYZW(n, _p.x, _p.y, _p.z, s.r); this.aWay.setXYZW(n, _q.x, _q.y, _q.z, _q.w); this.aSay.setXYZW(n++, l.kind, lerp(l.was, l.heat, a), i, shown);
    }
    this.rims.visible = n > 0; this.rims.geometry.instanceCount = n; this.rims.material.uniforms.uTime.value = time; if (n) this.aAt.needsUpdate = this.aWay.needsUpdate = this.aSay.needsUpdate = true;
    this.arcs.draw(time);
  }

  cut(scene: TideScene): void { this.dt = 0; for (const l of this.logs) l.forget(); for (const o of this.nuts) o.forget(); this.step(0, scene, true); }
  dispose(): void {
    for (const o of [...this.logs, ...this.nuts]) o.dispose(); this.arcs.dispose(); this.rims.geometry.dispose(); this.rims.material.dispose(); this.shore.geometry.dispose(); this.buoy.mesh.geometry.dispose(); this.paint.dispose(); this.root.removeFromParent();
  }
}

function attr(): THREE.InstancedBufferAttribute { return new THREE.InstancedBufferAttribute(new Float32Array(LOGS * 4), 4).setUsage(THREE.DynamicDrawUsage); }
const _p = new THREE.Vector3(), _q = new THREE.Quaternion();

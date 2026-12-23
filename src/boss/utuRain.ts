import * as THREE from 'three';
import { UTU_SLAB } from '../levels/utu-boys';

const S = UTU_SLAB, STREAKS = 520, SPLASHES = 190;

/** The storm's rain: streaks behind the play plane (and a few well in front of it), thrown back by the speed of the road,
 * and where each drop ends on the slab and the tarmac. One draw, moved in the vertex shader. */
export class UtuRain {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly u = { t: { value: 0 }, x: { value: 0 }, much: { value: 0 }, lean: { value: .4 }, tint: { value: new THREE.Color('#c4d6e6') } };
  constructor() {
    const n = STREAKS + SPLASHES, corner = new Float32Array(n * 8), seed = new Float32Array(n * 16), pos = new Float32Array(n * 12), index: number[] = []; let s = 0x51ab7; const rnd = (): number => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
    for (let i = 0; i < n; i++) {
      const splash = i >= STREAKS, on = rnd() < .5, near = rnd() < .1, z = splash ? on ? (rnd() * 2 - 1) * S.deep * .92 : rnd() < .5 ? -4 - rnd() * 15 : 3.4 + rnd() * 5 : near ? 7 + rnd() * 6 : -1.4 - rnd() * rnd() * 46;
      const v = [rnd(), rnd(), splash ? (on ? 1.02 : 2.02) : 0, z];
      for (let c = 0; c < 4; c++) { corner[(i * 4 + c) * 2] = c % 2 ? 1 : -1; corner[(i * 4 + c) * 2 + 1] = c > 1 ? 1 : 0; seed.set(v, (i * 4 + c) * 4); }
      index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('corner', new THREE.BufferAttribute(corner, 2)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4)); g.setIndex(index);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, toneMapped: false,
      vertexShader: /* glsl */`
attribute vec2 corner; attribute vec4 seed; uniform float t, x, much, lean; varying vec3 vR;
void main() {
  vec3 p; float a;
  if (seed.z < .5) {
    float tall = 27., far = clamp(-seed.w / 46., 0., 1.), v = 30. + 8. * seed.y, y = tall - mod(seed.y * 91.7 + t * v, tall), wide = 74. + 50. * far;
    float X = mod(seed.x * wide - x * .9 + (y - tall) * -lean, wide) - wide * .5, l = 1.1 + 1.3 * seed.x;
    vec2 along = normalize(vec2(lean, 1.)), side = vec2(along.y, -along.x);
    p = vec3(vec2(X, y - 3.) + along * corner.y * l + side * corner.x * (.018 + .02 * far), seed.w); a = (.34 - .16 * far) * (.6 + .4 * seed.y); vR = vec3(corner, 0.);
  } else {
    float life = fract(t * (2.6 + seed.y) + seed.x * 7.), turn = floor(t * (2.6 + seed.y) + seed.x * 7.), r = fract(sin(turn * 12.9 + seed.x * 78.2) * 43758.5), q = min(1., life * 3.4), slab = step(seed.z, 1.5);
    float half_ = mix(34., ${(S.half - .2).toFixed(2)}, slab), h = .1 + .24 * q;
    p = vec3((r * 2. - 1.) * half_ + corner.x * (.05 + .17 * q), mix(${S.road.toFixed(2)}, 0., slab) + .02 + corner.y * h, seed.w); a = step(life, .294) * (1. - q) * .5; vR = vec3(corner, 1.);
  }
  vR.z += 2. * a * much; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
}`,
      fragmentShader: /* glsl */`
varying vec3 vR; uniform vec3 tint;
void main() {
  float splash = step(1., mod(vR.z + 1e-4, 2.)), a = (vR.z - splash) * .5, u = abs(vR.x);
  a *= mix(smoothstep(0., .5, vR.y) * (1. - u * .6), 1. - smoothstep(.06, .2, abs(u - vR.y * .86 - .06)), splash);
  if (a < .004) discard;
  gl_FragColor = vec4(tint, a);
  #include <colorspace_fragment>
}` }));
    this.mesh.name = 'Utu rain'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 7;
  }
  /** `much`: 0 dry, 1 the storm; `speed`: the road's; `travelled`: how far it has come. */
  present(t: number, travelled: number, speed: number, much: number): void { const u = this.u; u.t.value = t % 997; u.x.value = travelled % 6200; u.lean.value = speed / 48; u.much.value = much; this.mesh.visible = much > .01; }
}

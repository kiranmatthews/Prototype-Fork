import * as THREE from 'three';
import { UTU_SLAB as S } from '../levels/utu-boys';

// THE LIGHTS OF THE FIGHT: the Hog's lamps, which reach the slab before the Hog does (two white eyes when he comes at
// you nose first, a white lamp at the back when he comes at you the other way), and the light that is kept on the rider.

/** How far ahead of the lamp its beam is drawn, and where it comes down on the ground (m). */
const REACH = 19, FAR = 15;

const VERTEX = 'varying vec3 vAt; varying vec3 vWorld; void main() { vAt = position; vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
/** The beam in the wet air: bright at the lamp, wider and thinner the farther it goes. */
const AIR = `uniform float power; varying vec3 vAt; varying vec3 vWorld;
void main() {
  float u = vAt.x / ${REACH.toFixed(1)}, half_ = mix(.22, 3.1, u), mid = -4.6 * u, v = (vAt.y - mid) / half_;
  float k = pow(max(0., 1. - u), 1.7) * pow(max(0., 1. - v * v), 1.5);
  gl_FragColor = vec4(vec3(1., .93, .74) * k * power * .62, 1.);
#include <colorspace_fragment>
}`;
/** Where it falls: on the road, or on the slab and nowhere beyond its edges. */
const GROUND = `uniform float power; uniform float slab; varying vec3 vAt; varying vec3 vWorld;
void main() {
  if (slab > .5 ? abs(vWorld.x) > ${S.half.toFixed(1)} || abs(vWorld.z) > ${S.deep.toFixed(1)} : false) discard;
  vec2 q = vec2((vAt.x - ${(FAR * .62).toFixed(2)}) / ${(FAR * .62).toFixed(2)}, vAt.z / 4.2);
  float k = pow(max(0., 1. - dot(q, q)), 1.6);
  gl_FragColor = vec4(vec3(1., .92, .72) * k * power * (slab > .5 ? .55 : .3), 1.);
#include <colorspace_fragment>
}`;

const material = (fragmentShader: string, slab = 0): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  uniforms: { power: { value: 0 }, slab: { value: slab } }, vertexShader: VERTEX, fragmentShader,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
});

export class UtuLamps {
  readonly group = new THREE.Group();
  /** The light on the rider. It is always there (a light that comes and goes would have every material made again). */
  readonly spot = new THREE.PointLight('#fff1dd', 0, 13, 1.25);
  private readonly beams: { air: THREE.Mesh; road: THREE.Mesh; slab: THREE.Mesh; dir: number; power: number }[];
  private readonly shape = new THREE.PlaneGeometry(REACH, 12).translate(REACH / 2, -2.4, 0);
  private readonly pool = new THREE.PlaneGeometry(FAR * 1.3, 8.6).rotateX(-Math.PI / 2).translate(FAR * .62, 0, 0);
  private readonly from = new THREE.Vector3();
  private readonly was = new THREE.Vector3(0, 3.3, 4.4); private readonly is = new THREE.Vector3(0, 3.3, 4.4);

  constructor() {
    this.group.name = 'Utu lamps';
    this.beams = [1, -1].map(dir => {
      const mesh = (g: THREE.BufferGeometry, m: THREE.Material, name: string): THREE.Mesh => { const o = new THREE.Mesh(g, m); o.name = name; o.visible = false; o.renderOrder = 3; this.group.add(o); return o; };
      return { dir, power: 0, air: mesh(this.shape, material(AIR), 'beam'), road: mesh(this.pool, material(GROUND), 'light on the road'), slab: mesh(this.pool, material(GROUND, 1), 'light on the slab') };
    });
    this.group.add(this.spot);
  }

  /** How much the Hog's lamps do (nothing by day), at the back of it while he is backing up; and the light on the rider. */
  update(dt: number, on: number, back: boolean, rider: THREE.Vector3, lamp: number): void {
    for (const b of this.beams) {
      const want = on * ((b.dir > 0) !== back ? 1 : 0);
      b.power += (want - b.power) * Math.min(1, dt * (want > b.power ? 9 : 5));
      if (b.power < .01 && want === 0) b.power = 0;
    }
    // Over his shoulder on the lens's side, a little ahead of him.
    const k = Math.min(1, dt * 14);
    this.was.copy(this.is); this.is.x += (rider.x - .9 - this.is.x) * k; this.is.y += (Math.max(0, rider.y) + 3.3 - this.is.y) * k;
    this.spot.intensity = lamp;
  }

  /** Where they are in this picture: the Hog's go with the Hog. */
  present(alpha: number, hog: THREE.Object3D): void {
    this.spot.position.lerpVectors(this.was, this.is, alpha);
    for (const b of this.beams) {
      const { from } = this, on = b.power > 0 && hog.visible;
      from.set(b.dir > 0 ? 5.9 : -5.4, b.dir > 0 ? 5.2 : 4.6, 0).applyQuaternion(hog.quaternion).add(hog.position);
      for (const o of [b.air, b.road, b.slab]) { o.visible = on; o.position.copy(from); o.rotation.y = hog.rotation.y + (b.dir > 0 ? 0 : Math.PI); (o.material as THREE.ShaderMaterial).uniforms.power.value = b.power; }
      b.road.position.y = S.road + .07; b.slab.position.y = .045; b.air.position.z += 1.4;
    }
  }

  dispose(): void {
    this.shape.dispose(); this.pool.dispose(); this.spot.dispose();
    for (const b of this.beams) for (const o of [b.air, b.road, b.slab]) (o.material as THREE.Material).dispose();
    this.group.removeFromParent();
  }
}

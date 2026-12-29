import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BoulderLook } from './boulderChase';

// A SKULL THAT ROLLS. Still a ball, because it has to roll and its collider is one: the hollows are pressed into it and
// nothing stands out of it. It looks along +Z, with +Y up.

const smooth = (from: number, to: number, x: number): number => THREE.MathUtils.smoothstep(x, from, to);
const EYES = [-1, 1].map(side => new THREE.Vector3(side * .43, .1, .9).normalize());
const eyeFloor = .76;

/** How deep the surface lies in at a direction, and how dark it is there. */
function hollow(p: THREE.Vector3): { depth: number; dark: number } {
  let depth = 0, dark = 0;
  const press = (by: number, amount: number, shade: number): void => { depth = Math.max(depth, by * amount); dark = Math.max(dark, shade * amount); };
  const front = smooth(.12, .3, p.z);
  for (const eye of EYES) {
    // Round below, cut off by an angry brow above: the lids slope down towards the nose.
    const dx = p.x - eye.x, dy = p.y - eye.y, brow = dy - .17 + Math.abs(p.x) * .3 - .12;
    press(1 - eyeFloor, (1 - smooth(.235, .3, Math.hypot(dx, dy * 1.08))) * (1 - smooth(-.02, .04, brow)) * front, 1);
  }
  const ny = p.y + .3, nose = Math.abs(p.x) - (ny < -.02 ? .115 + ny * .3 : .1 - ny * .5) * smooth(-.13, -.06, ny) ;
  press(.12, (1 - smooth(-.02, .02, nose)) * smooth(-.14, -.1, ny) * (1 - smooth(.12, .2, ny)) * front, 1);
  // The cheeks fall in, and the temples.
  for (const side of [-1, 1]) {
    press(.1, 1 - smooth(.1, .3, Math.hypot(p.x - side * .8, (p.y + .42) * .9, p.z - .42)), .35);
    press(.05, 1 - smooth(.12, .34, Math.hypot(p.x - side * .95, p.y - .16, p.z - .24)), .2);
  }
  // Two rows of teeth in a black mouth.
  const mouth = (1 - smooth(.5, .56, Math.abs(p.x))) * smooth(-.8, -.76, p.y) * (1 - smooth(-.5, -.46, p.y)) * front;
  const across = Math.atan2(p.x, p.z), gap = Math.abs(((across / .135) % 1 + 1) % 1 - .5) * 2, bite = 1 - smooth(.012, .03, Math.abs(p.y + .63)), root = 1 - smooth(.03, .06, Math.min(Math.abs(p.y + .48), Math.abs(p.y + .78)));
  press(.05, mouth * Math.max(smooth(.76, .9, gap), bite, root), .95); press(.015, mouth, .06);
  return { depth, dark };
}
/** One old crack from the crown into the left socket. */
const crack = (p: THREE.Vector3): number => {
  const along = smooth(.12, .3, p.y) * smooth(-.4, .1, p.z), line = p.x + .3 - .16 * Math.sin(p.y * 7) - .05 * Math.sin(p.y * 23);
  return along * (1 - smooth(.006, .022, Math.abs(line)));
};

export function createSkullGeometry(look: BoulderLook, detail = 34): THREE.BufferGeometry {
  const source = new THREE.IcosahedronGeometry(1, detail); source.deleteAttribute('uv'); source.deleteAttribute('normal');
  const geometry = mergeVertices(source, 1e-6); source.dispose();
  const position = geometry.getAttribute('position'), colors = new Float32Array(position.count * 3), p = new THREE.Vector3(), colour = new THREE.Color();
  const bone = new THREE.Color(look.color), deep = new THREE.Color(look.band ?? '#15111a');
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).normalize();
    const { depth, dark } = hollow(p), split = crack(p), r = 1 - depth - split * .03;
    position.setXYZ(i, p.x * r, p.y * r, p.z * r);
    const worn = .5 + .5 * Math.sin(p.x * 9.1 + p.y * 4.3) * Math.cos(p.z * 7.7 - p.y * 5.9);
    colour.copy(bone).multiplyScalar(.9 + .1 * worn).lerp(deep, Math.min(1, Math.max(dark, split * .8))).toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals(); geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  return geometry;
}

/** Two coals at the bottom of the sockets. They need no light to be seen. */
export function createSkullEyes(look: BoulderLook): { geometry: THREE.BufferGeometry; material: THREE.ShaderMaterial } {
  const points: number[] = [], middle: number[] = [], index: number[] = [], out = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
  EYES.forEach((eye, k) => {
    out.copy(eye).multiplyScalar(eyeFloor + .035); right.set(0, 1, 0).cross(eye).normalize(); up.copy(eye).cross(right);
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const v = out.clone().addScaledVector(right, x * .2).addScaledVector(up, y * .2 - .02); points.push(v.x, v.y, v.z); middle.push(x, y); }
    index.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
  });
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); geometry.setAttribute('aAt', new THREE.Float32BufferAttribute(middle, 2)); geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    uniforms: { uGlow: { value: new THREE.Color(look.glow ?? '#ff7a1c') } },
    vertexShader: 'attribute vec2 aAt; varying vec2 vAt; void main(){vAt=aAt;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 uGlow; varying vec2 vAt; void main(){float r=length(vAt),coal=1.-smoothstep(.2,.34,r),halo=pow(max(0.,1.-r),2.2);gl_FragColor=vec4(mix(uGlow,vec3(1.,.93,.7),coal*.75)*(coal*2.4+halo*1.1),1.);}' });
  material.name = 'Skull boulder eyes';
  return { geometry, material };
}

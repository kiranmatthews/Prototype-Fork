import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BowlerSkull } from './character/bowlerSkull';
import type { BoulderChase, BoulderLook } from './boulderChase';

// A SKULL THAT ROLLS. Still a ball, because it has to roll and its collider is one: the hollows are pressed into it and
// nothing stands out of it. It looks along +Z, with +Y up.

const smooth = (from: number, to: number, x: number): number => THREE.MathUtils.smoothstep(x, from, to);
const EYES = [-1, 1].map(side => new THREE.Vector3(side * .43, .1, .9).normalize());
const eyeFloor = .76;

/** How deep the surface lies in at a direction, and how dark it is there. `open`: how far the lower teeth have gone down. */
function hollow(p: THREE.Vector3, open = 0): { depth: number; dark: number } {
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
  const between = -.63, y = p.y > between ? p.y : p.y < between - open ? p.y + open : between, wide = 1 - open * .5 * smooth(0, .3, between - p.y);
  const mouth = (1 - smooth(.5 * wide, .56 * wide, Math.abs(p.x))) * smooth(-.8, -.76, y) * (1 - smooth(-.5, -.46, y)) * front;
  const across = Math.atan2(p.x, p.z), gap = Math.abs(((across / .135) % 1 + 1) % 1 - .5) * 2, bite = 1 - smooth(.012, .03, Math.abs(y + .63)), root = 1 - smooth(.03, .06, Math.min(Math.abs(y + .48), Math.abs(y + .78)));
  if (open && y === between) press(.2, mouth, 1);
  press(.05, mouth * Math.max(smooth(.76, .9, gap), bite, root), .95); press(.015, mouth, .06);
  return { depth, dark };
}
/** One old crack from the crown into the left socket. */
const crack = (p: THREE.Vector3): number => {
  const along = smooth(.12, .3, p.y) * smooth(-.4, .1, p.z), line = p.x + .3 - .16 * Math.sin(p.y * 7) - .05 * Math.sin(p.y * 23);
  return along * (1 - smooth(.006, .022, Math.abs(line)));
};

export function createSkullGeometry(look: BoulderLook, open = 0, detail = 34): THREE.BufferGeometry {
  const source = new THREE.IcosahedronGeometry(1, detail); source.deleteAttribute('uv'); source.deleteAttribute('normal');
  const geometry = mergeVertices(source, 1e-6); source.dispose();
  const position = geometry.getAttribute('position'), colors = new Float32Array(position.count * 3), p = new THREE.Vector3(), colour = new THREE.Color();
  const bone = new THREE.Color(look.color), deep = new THREE.Color(look.band ?? '#15111a');
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).normalize();
    const { depth, dark } = hollow(p, open), split = crack(p), r = 1 - depth - split * .03;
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

/** What a skull does while it rolls: its eyes light the road before it whenever they come round, and it opens its mouth when it
 * looks at the rider. Stuck in its shelter it lies still, drops its jaw, and shuts it again just before it breaks. */
export class SkullShow {
  /** One lamp for the level, made with it: it only ever changes its place and strength. */
  private readonly lamp = new THREE.PointLight('#ff8a3a', 0, 90, 1.15);
  private readonly look = new THREE.Vector3();
  constructor(root: THREE.Object3D) { this.lamp.name = 'light of the skull'; root.add(this.lamp); }
  update(chase: BoulderChase): void {
    let light = 0;
    for (const actor of chase.actors) {
      if (!actor.faced || !actor.stone.mesh.visible) continue;
      const mesh = actor.stone.mesh, skull = mesh.userData.bowlerSkull as BowlerSkull | undefined;
      const face = mesh.userData.skull as { visual: THREE.Mesh; shut: THREE.BufferGeometry; open: THREE.BufferGeometry } | undefined;
      if (!face && !skull) continue;
      const free = skull?.roll(actor.phase === 'dropping' && actor.flight ? actor.aloft / actor.flight : 1);
      this.look.set(0, 0, 1);
      if (skull) this.look.applyQuaternion(skull.mesh.quaternion);
      const ahead = this.look.applyQuaternion(mesh.quaternion).dot(chase.tangentBoulder(actor.progress));
      const stuck = actor.phase === 'jammed', turned = actor.stuck - actor.turns;
      const open = stuck ? turned > .55 && actor.stuck < actor.breaks - 1.1 : ahead > .3;
      if (face) {
        const geometry = open ? face.open : face.shut;
        if (face.visual.geometry !== geometry) face.visual.geometry = geometry;
      }
      if (skull) {
        const crush = THREE.MathUtils.smoothstep(ahead, .24, .94);
        const gasp = THREE.MathUtils.smoothstep(turned, .3, .9)
          * THREE.MathUtils.smoothstep(actor.breaks - actor.stuck, .85, 1.35);
        skull.pose(2 + (stuck ? 27 * gasp : 17 * crush), 0, 1.2 + 1.6 * crush, free);
      }
      if (actor.phase === 'waiting' || actor.phase === 'gone') continue;
      light = (skull ? 233 : 420) * (.12 + .88 * Math.max(0, ahead)); this.lamp.position.copy(mesh.position).addScaledVector(this.look, actor.stone.r * 1.3);
    }
    this.lamp.intensity = light;
  }
}

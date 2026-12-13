import * as THREE from 'three';
import {sfx} from './audio';
import type {Player} from './player';
import {RIDER_SCALE} from './shopifySkate/riderScale';
import type {HedgeField} from './shopifyHedgeContact';
import {HEDGE_COLOURS} from './shopifyHedgeShaders';

const TAU = 2 * Math.PI, CAPACITY = 512;
const SHADE = new THREE.Color(0x9ba8d8);
type Rider = Pick<Player, 'pos' | 'grounded' | 'skateCameraHeading' | 'skateCameraUp' | 'renderSnapVersion'>;

// The little leaf mask is the archive's embedded 64px WebP (World, Hye).
// One instanced draw, with the archive's drag, terminal fall and tumble.
const vertexShader = /* glsl */ `
attribute vec4 aFrom, aLaunch, aSeed, aTint;
uniform float uTime;
varying vec2 vUv;
varying vec3 vTint;
void main() {
  float t = uTime - aFrom.w;
  if (t < 0. || t >= aLaunch.w) { gl_Position = vec4(2.,2.,2.,1.); return; }
  float age = t / aLaunch.w;
  float ease = 1. - exp(-2.5 * t);
  float side = aSeed.x < .5 ? -1. : 1.;
  float rate = mix(.7,1.3,aSeed.w);
  float flutter = (aSeed.z + t*.2*rate*side)*6.28319;
  vec3 fall = vec3(0.,-.75,0.);
  vec3 p = aFrom.xyz + t*fall + (aLaunch.xyz-fall) * (ease/2.5);
  p.xz += vec2(cos(flutter),sin(flutter)) * (.2 * mix(.3,1.,aSeed.y) * ease);
  float size = .24 * (.8 + aSeed.y*.4) * (1. - pow(smoothstep(.85,1.,age),3.));
  size *= smoothstep(0., size*1.5, p.y - aTint.w);
  float spin = 6.28319 * (aSeed.y + (.35*t + 1.5*ease/2.5)*mix(.6,1.4,aSeed.x)*side);
  float y = 2.*aSeed.z - 1., r = sqrt(max(0., 1.-y*y)), phase = aSeed.w * 6.28319;
  vec3 axis = vec3(r*cos(phase),y,r*sin(phase));
  vec3 flatLeaf = position + vec3(0.,0.,.105*cos(t*rate*5.02655 + phase + position.y*5.655));
  vec3 leaf = flatLeaf*cos(spin) + cross(axis,flatLeaf)*sin(spin) + axis*dot(axis,flatLeaf)*(1.-cos(spin));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p + size*leaf, 1.);
  vTint = aTint.rgb;
  vUv = vec2((uv.x-.5)/(.85+.3*fract(aSeed.x*5.3+aSeed.z*2.9))+.5, uv.y);
}
`;
const fragmentShader = /* glsl */ `
uniform sampler2D uLeaf;
varying vec2 vUv;
varying vec3 vTint;
void main() {
  if (texture2D(uLeaf, vUv).a < .5) discard;
  gl_FragColor = vec4(vTint, 1.);
  #include <colorspace_fragment>
}
`;

export class HedgeEffects {
  private readonly geometry = new THREE.InstancedBufferGeometry();
  private readonly clock = {value: 0};
  private readonly from = this.attribute('aFrom');
  private readonly launch = this.attribute('aLaunch');
  private readonly seed = this.attribute('aSeed');
  private readonly tint = this.attribute('aTint');
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly last = new THREE.Vector3();
  private readonly points = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  private readonly contact = new THREE.Vector3();
  private readonly surface = new THREE.Vector3();
  private readonly colour = new THREE.Color();
  private slot = 0;
  private randomState = 12345;
  private until = 0;
  private generation = -1;
  private yaw = 0;
  private rise = 0;
  private grounded = false;
  private ground = Infinity;
  private silent = Infinity;
  private level = 0;

  constructor(private readonly fields: HedgeField[], private readonly leaf: THREE.Texture) {
    const plane = new THREE.PlaneGeometry(1, 1, 1, 2);
    this.geometry.setAttribute('position', plane.attributes.position);
    this.geometry.setAttribute('uv', plane.attributes.uv);
    this.geometry.setIndex(plane.index);
    this.geometry.instanceCount = CAPACITY;
    const material = new THREE.ShaderMaterial({vertexShader, fragmentShader, side: THREE.DoubleSide,
      uniforms: {uTime: this.clock, uLeaf: {value: leaf}}});
    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.name = 'hedge-leaves';
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    void sfx.prepare(['hedgeRustle']);
  }

  private attribute(name: string) {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute(name, a);
    return a;
  }

  private random(): number {
    this.randomState = (Math.imul(this.randomState, 1664525) + 1013904223) >>> 0;
    return this.randomState / 4294967296;
  }

  private burst(n: number, field: HedgeField, dt: number): void {
    const time = this.clock.value, floor = Math.min(this.ground, field.box.min.y);
    for (let i = 0; i < n; i++) {
      const k = this.slot;
      if (this.from.getW(k) + this.launch.getW(k) > time) break;
      const y = .5 + .5 * this.random(), radius = Math.sqrt(1 - y*y), angle = TAU * this.random();
      const x = radius * Math.cos(angle), z = radius * Math.sin(angle), speed = 4 + 4 * this.random();
      const birth = time - dt + (i + this.random()) * dt / n, life = 3 * (.8 + .4 * this.random());
      const px = this.surface.x + x * .1, pz = this.surface.z + z * .1;
      this.from.setXYZW(k, px, this.surface.y + y * .1, pz, birth);
      this.launch.setXYZW(k, x * speed, y * speed, z * speed, life);
      this.seed.setXYZW(k, this.random(), this.random(), this.random(), this.random());
      const c = this.colour.copy(HEDGE_COLOURS[field.colour(px, pz)]);
      if (field.shaded) {
        c.multiply(SHADE);
        const luma = c.r*.2126 + c.g*.7152 + c.b*.0722;
        c.multiplyScalar(1.15).addScalar(-.15 * luma);
      }
      this.tint.setXYZW(k, c.r, c.g, c.b, floor);
      this.slot = (k + 1) % CAPACITY;
      this.until = Math.max(this.until, birth + life);
    }
    this.from.needsUpdate = this.launch.needsUpdate = this.seed.needsUpdate = this.tint.needsUpdate = true;
  }

  step(dt: number, rider: Rider): void {
    if (dt <= 0) return;
    this.clock.value += dt;
    const [at, front, back] = this.points;
    at.copy(rider.pos).multiplyScalar(RIDER_SCALE);
    const travel = at.distanceTo(this.last), rise = (at.y - this.last.y) / dt;
    const reset = this.generation !== rider.renderSnapVersion || travel > 4;
    this.last.copy(at);
    this.generation = rider.renderSnapVersion;
    if (reset) this.ground = Infinity;
    if (rider.grounded) this.ground = at.y;
    const forward = rider.skateCameraHeading;
    const yaw = Math.atan2(forward.x, forward.z), change = yaw - this.yaw;
    const turned = Math.abs(change - TAU * Math.round(change / TAU));
    this.yaw = yaw;
    at.addScaledVector(rider.skateCameraUp, .1);
    front.copy(at).addScaledVector(forward, .35);
    back.copy(at).addScaledVector(forward, -.35);

    let touching = false;
    for (const field of this.fields) {
      let depth = -Infinity;
      for (const point of this.points) {
        const d = field.depth(point, this.contact);
        if (d > depth) { depth = d; this.surface.copy(this.contact); }
      }
      const was = field.inside && !reset;
      field.inside = depth > (was ? -.06 : .06);
      if (reset || (!was && !field.inside)) continue;
      touching = true;
      if (field.inside !== was) {
        field.metres = this.random(); field.turns = this.random();
        this.burst(32, field, dt);
      } else {
        field.metres += 10 * travel;
        field.turns += 8 * turned / TAU;
        const count = Math.floor(field.metres) + Math.floor(field.turns);
        if (count) this.burst(count, field, dt);
        field.metres %= 1; field.turns %= 1;
        if (rider.grounded !== this.grounded && (rider.grounded ? -this.rise : rise) > 1) this.burst(32, field, dt);
      }
    }
    this.grounded = rider.grounded;
    this.rise = reset ? 0 : rise;
    this.mesh.visible = this.until > this.clock.value;
    const speed = touching ? (travel + .35 * turned) / dt : 0;
    const target = Math.sqrt(THREE.MathUtils.clamp((speed - .25) / 5.75, 0, 1));
    this.silent = reset ? Infinity : target ? 0 : this.silent + dt;
    this.level = this.silent > 2 ? 0 : THREE.MathUtils.damp(this.level, target, 1 / (target > this.level ? .04 : .15), dt);
    sfx.setLoop('hedge', 'hedgeRustle', this.silent <= 2, this.level * 10**(-5/20), .9 + .15 * this.level);
  }

  dispose(): void {
    sfx.setLoop('hedge', 'hedgeRustle', false, 0);
    this.geometry.dispose(); this.mesh.material.dispose(); this.leaf.dispose();
  }
}

import * as THREE from 'three';
import { clamp, disposeTree, easeOut, Kit, lerp, smooth, Dice } from './gorgonKit';
import type { Motes } from './gorgonFx';
import { laneX } from './gorgonLanes';
import { gorgonVoice as voice } from './gorgonVoice';

// HER STARE, and what stands in the way of it. Light goes out from her eyes over the whole line, and what it
// falls on turns to stone; a thing already stone throws a shadow, and in the shadow a rider is safe. One rule
// makes both the picture and the verdict: a point is in shadow where the line from it to her eyes goes through
// a statue's slab. The masonry's shader asks it of every pixel, the fight asks it of the rider's chest.
//
// The statues are the riders who chased her before, still rolling down the line on their handcars. They come
// from behind him, go by, and hold a little way ahead; each stands up to her once, and breaks.

export const COVERS = 4;

export interface GazeLight {
  /** Where the light comes from: her eyes, in the level. */
  uGazeAt: { value: THREE.Vector3 };
  /** Its colour and strength. */
  uGaze: { value: THREE.Vector3 };
  /** Each slab: x, z, half its width, its top. A top below the line is no slab. */
  uCover: { value: THREE.Vector4[] };
}
export const gazeLight = (): GazeLight => ({
  uGazeAt: { value: new THREE.Vector3(0, 9, -30) }, uGaze: { value: new THREE.Vector3() },
  uCover: { value: Array.from({ length: COVERS }, () => new THREE.Vector4(0, 0, 0, -99)) },
});

/** Let a material be lit by her: what faces her glows with it, but for the shadows. */
export function litByGaze<T extends THREE.Material>(material: T, light: GazeLight, key: string): T {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = function (this: THREE.Material, shader, renderer) {
    before?.call(this, shader, renderer);
    Object.assign(shader.uniforms, light);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGazeP;\nvarying vec3 vGazeN;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec4 gp = vec4(transformed, 1.0); vec3 gn = normal;
        #ifdef USE_INSTANCING
          gp = instanceMatrix * gp; gn = mat3(instanceMatrix) * gn;
        #endif
        vGazeP = (modelMatrix * gp).xyz; vGazeN = mat3(modelMatrix) * gn; }`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vGazeP; varying vec3 vGazeN;
        uniform vec3 uGazeAt, uGaze; uniform vec4 uCover[${COVERS}];
        float gazeShade(vec3 p){
          float open = 1.0;
          for (int i = 0; i < ${COVERS}; i++) {
            vec4 c = uCover[i]; float t = (c.y - p.z) / min(-0.01, uGazeAt.z - p.z);
            vec3 q = mix(p, uGazeAt, t);
            float inside = step(0.004, t) * step(t, 1.0) * (1.0 - smoothstep(c.z - 0.10, c.z + 0.16, abs(q.x - c.x))) * (1.0 - smoothstep(c.w - 0.12, c.w + 0.25, q.y));
            open *= 1.0 - inside;
          }
          return open;
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (uGaze.x + uGaze.y + uGaze.z > 0.002) {
          vec3 toEye = normalize(uGazeAt - vGazeP);
          float facing = 0.34 + 0.66 * max(0.0, dot(normalize(vGazeN), toEye));
          totalEmissiveRadiance += uGaze * gazeShade(vGazeP) * facing * (0.35 + 0.65 * diffuseColor.rgb / max(0.2, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))));
        }`);
  };
  material.customProgramCacheKey = () => `gorgon-gaze-${key}`;
  return material;
}

export type CoverState = 'off' | 'roll' | 'crack' | 'topple';
/** Who it was: a hero with a shield, an admirer with his flowers, a tourist, and a rider like this one. */
export type Figure = 0 | 1 | 2 | 3;
const TALL: readonly number[] = [4.5, 4.7, 4.1, 3.9];
const HALF = 1.32;
/** How far ahead of the rider one holds. */
const HOLD = 7.6;
const PASS = 1.25;

export class Cover {
  readonly group = new THREE.Group();
  state: CoverState = 'off';
  lane = 1;
  /** Metres ahead of the rider. */
  gap = 0;
  s = 0;
  t = 0;
  tall = 4.4;
  private readonly at = new THREE.Vector3(); private readonly was = new THREE.Vector3();
  private readonly figures: THREE.Mesh[] = [];
  private readonly car: THREE.Mesh;
  private readonly wheels: THREE.Mesh[] = [];
  private turn = 0; private fallV = 0; private tilt = 0; private tiltWas = 0; private side = 1;

  constructor(parent: THREE.Object3D, index: number, stone: THREE.Material, paint: THREE.Material, parts: CoverParts) {
    this.group.name = `Stone rider ${index}`; this.group.visible = false; parent.add(this.group);
    this.car = new THREE.Mesh(parts.car, paint); this.car.castShadow = true; this.group.add(this.car);
    for (const x of [-.62, .62]) for (const z of [-.72, .72]) { const wheel = new THREE.Mesh(parts.wheel, paint); wheel.position.set(x, .3, z); this.wheels.push(wheel); this.group.add(wheel); }
    for (const geometry of parts.figures) { const mesh = new THREE.Mesh(geometry, stone); mesh.castShadow = true; mesh.visible = false; mesh.position.y = .74; this.figures.push(mesh); this.group.add(mesh); }
  }

  get shades(): boolean { return this.state === 'roll' || this.state === 'crack'; }

  send(lane: number, figure: Figure, riderS: number): void {
    this.lane = lane; this.tall = TALL[figure]; this.state = 'roll'; this.t = 0; this.gap = -15; this.s = riderS - 15; this.tilt = this.tiltWas = 0; this.fallV = 0;
    this.figures.forEach((mesh, i) => { mesh.visible = i === figure; }); this.group.visible = true; this.group.rotation.set(0, 0, 0);
    this.side = lane === 0 ? -1 : 1;
  }
  crack(): void { if (this.state === 'roll') { this.state = 'crack'; this.t = 0; } }
  hide(): void { this.state = 'off'; this.group.visible = false; }

  step(dt: number, origin: number, riderS: number, dust: Motes): void {
    if (this.state === 'off') return;
    this.t += dt; this.was.copy(this.at); this.tiltWas = this.tilt;
    const from = this.s;
    if (this.state === 'roll' || this.state === 'crack') {
      // It comes by him fast, and brakes to keep just ahead; then he gains on it a little.
      const k = this.state === 'roll' ? easeOut(this.t / PASS) : 1;
      this.gap = this.state === 'roll' ? lerp(-15, HOLD, k) - Math.max(0, this.t - PASS) * .55 : this.gap - dt * .4;
      this.gap = Math.max(this.gap, 5.2); if (this.state === 'roll' && this.t < PASS) this.gap = lerp(-15, HOLD, k);
      this.s = riderS + this.gap;
      this.at.set(origin + laneX(this.lane) + (this.state === 'crack' ? Math.sin(this.t * 90) * .05 : 0), 0, -this.s);
      if (this.state === 'crack' && this.t > .2) this.shatter(dust);
    }
    if (this.t < .03 && this.state === 'roll') this.was.copy(this.at);
    this.turn -= (this.s - from) / .3;
    void this.fallV; void this.side;
  }

  private shatter(dust: Motes): void {
    const { x, z } = this.at;
    dust.burst(x, 2.6, z, { count: 34, speed: 8, size: .34, up: 4, color: 0xaeb4c2, to: 0x6a7088, life: 1.3, spread: 2.2, along: 7 });
    dust.burst(x, .7, z, { count: 10, speed: 7, size: .26, up: 5, color: 0x8a5a34, to: 0x4a3040, life: 1.1, spread: 1.4, along: 7 });
    voice.crumble(1.1); voice.crack(.7);
    this.hide();
  }

  present(alpha: number): void {
    if (this.state === 'off') return;
    this.group.position.lerpVectors(this.was, this.at, alpha);
    this.group.rotation.z = lerp(this.tiltWas, this.tilt, alpha);
    for (const wheel of this.wheels) wheel.rotation.x = this.turn;
  }
}

interface CoverParts { car: THREE.BufferGeometry; wheel: THREE.BufferGeometry; figures: THREE.BufferGeometry[]; }

/** The statue he becomes: it slides on, stands, thinks about it, and goes over the side. */
export class StoneRider {
  readonly mesh: THREE.Mesh;
  private readonly at = new THREE.Vector3(); private readonly was = new THREE.Vector3();
  private t = -1; private v = 0; private vy = 0; private roll = 0; private rollWas = 0; private side = 1; private pitch = 0;
  constructor(parent: THREE.Object3D, geometry: THREE.BufferGeometry, stone: THREE.Material) {
    this.mesh = new THREE.Mesh(geometry, stone); this.mesh.name = 'The rider, in stone'; this.mesh.visible = false; this.mesh.castShadow = true; this.mesh.scale.setScalar(.56); parent.add(this.mesh);
  }
  get busy(): boolean { return this.t >= 0; }
  begin(at: THREE.Vector3, speed: number, side: number): void { this.at.copy(at); this.was.copy(at); this.t = 0; this.v = speed; this.vy = 0; this.roll = this.rollWas = this.pitch = 0; this.side = side || 1; this.mesh.visible = true; }
  clear(): void { this.t = -1; this.mesh.visible = false; }
  step(dt: number, floor: (s: number) => boolean): void {
    if (this.t < 0) return;
    this.t += dt; this.was.copy(this.at); this.rollWas = this.roll;
    this.v = Math.max(0, this.v - 24 * dt); this.at.z -= this.v * dt;
    const tip = this.t - .62;
    if (tip < 0) { this.roll = this.side * Math.sin(this.t * 15) * .1 * (.4 + this.t); return; }
    // (over it goes, slowly and then not)
    this.roll += this.side * (.6 + tip * 9) * dt;
    if (Math.abs(this.roll) > .7 || tip > .3) {
      const stands = floor(-this.at.z) && this.at.y > -.1;
      if (stands && Math.abs(this.roll) >= 1.5) { this.roll = this.side * 1.5; return; }
      if (!stands) { this.vy -= 26 * dt; this.at.y += this.vy * dt; this.at.x += this.side * 2.4 * dt; }
    }
  }
  present(alpha: number): void {
    if (this.t < 0) return;
    this.mesh.position.lerpVectors(this.was, this.at, alpha); this.mesh.rotation.set(this.pitch, 0, -lerp(this.rollWas, this.roll, alpha));
  }
}

const _p = new THREE.Vector3();

export class Gaze {
  readonly light: GazeLight = gazeLight();
  readonly covers: Cover[];
  readonly rider: StoneRider;
  private readonly root = new THREE.Group();
  private readonly glow: THREE.Mesh[] = [];
  /** How bright, 0..1: a promise while it charges, 1 and over as it is let go. */
  power = 0;
  /** Seconds left of the flare itself. */
  flare = 0;
  private hot = 0;
  /** He has been one of them: the next to go by may be himself. */
  knows = false;
  private seen = 0;

  constructor(parent: THREE.Object3D) {
    this.root.name = 'Her stare'; parent.add(this.root);
    const stone = litByGaze(new THREE.MeshLambertMaterial({ vertexColors: true }), this.light, 'stone');
    const paint = litByGaze(new THREE.MeshLambertMaterial({ vertexColors: true }), this.light, 'car');
    const parts: CoverParts = { car: carGeometry(), wheel: wheelGeometry(), figures: [heroGeometry(), admirerGeometry(), touristGeometry(), riderGeometry()] };
    this.covers = Array.from({ length: COVERS }, (_, i) => new Cover(this.root, i, stone, paint, parts));
    this.rider = new StoneRider(this.root, parts.figures[3], stone);
    // The light itself, round each eye and across them both.
    const material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { uPower: { value: 0 }, uTime: { value: 0 } },
      vertexShader: `varying vec2 vAt; void main(){ vAt = uv * 2.0 - 1.0; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy * vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); gl_Position = projectionMatrix * c; }`,
      fragmentShader: `varying vec2 vAt; uniform float uPower, uTime;
        void main(){ float r = length(vAt), a = atan(vAt.y, vAt.x);
          float core = exp(-r * r * 26.0), halo = exp(-r * 5.5) * 0.55, ray = pow(0.5 + 0.5 * cos(a * 6.0 + uTime * 0.7), 26.0) * exp(-r * 3.2) * 0.8;
          float streak = exp(-abs(vAt.y) * 46.0) * exp(-abs(vAt.x) * 2.6) * 0.9;
          vec3 c = vec3(1.0, 0.94, 0.97) * core * 1.6 + vec3(1.0, 0.16, 0.5) * (halo + ray + streak);
          gl_FragColor = vec4(c * uPower * smoothstep(1.0, 0.75, r), 1.0); }` });
    for (let i = 0; i < 2; i++) { const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material); mesh.renderOrder = 8; mesh.frustumCulled = false; mesh.visible = false; mesh.name = 'Eye light'; this.glow.push(mesh); this.root.add(mesh); }
  }

  get figure(): Figure { const figure = (this.knows && this.seen % 3 === 1 ? 3 : this.seen % 3) as Figure; this.seen++; return figure; }

  send(lane: number, riderS: number, figure = this.figure): Cover | null {
    const free = this.covers.find(cover => cover.state === 'off'); if (!free) return null;
    free.send(lane, figure, riderS); return free;
  }

  clear(): void { for (const cover of this.covers) cover.hide(); this.power = this.flare = this.hot = 0; this.rider.clear(); this.apply(); }

  /** How much of her light falls on (x, y, z) in the level: 1 out in it, 0 in a shadow. */
  open(x: number, y: number, z: number): number {
    const eye = this.light.uGazeAt.value; let open = 1;
    for (const c of this.light.uCover.value) {
      const t = (c.y - z) / Math.min(-.01, eye.z - z); if (t < .004 || t > 1) continue;
      _p.set(x, y, z).lerp(eye, t);
      const inside = (1 - smooth((Math.abs(_p.x - c.x) - (c.z - .1)) / .26)) * (1 - smooth((_p.y - (c.w - .12)) / .37)); open *= 1 - inside;
    }
    return open;
  }

  private apply(): void {
    this.covers.forEach((cover, i) => { this.light.uCover.value[i].set(cover.group.position.x, cover.group.position.z, HALF, cover.shades ? cover.tall : -99); });
  }

  /** `eye` is the point between her eyes. */
  step(dt: number, origin: number, riderS: number, eye: THREE.Vector3, dust: Motes, floor: (s: number) => boolean): void {
    this.light.uGazeAt.value.copy(eye);
    this.flare = Math.max(0, this.flare - dt);
    const want = this.flare > 0 ? 1 : 0; this.hot += (want - this.hot) * (1 - Math.exp(-dt * (want ? 40 : 7)));
    const p = this.power, h = this.hot;
    this.light.uGaze.value.set(p * p * .95 + h * 2.4, p * p * .1 + h * 1.35, p * p * .42 + h * 1.9);
    for (const cover of this.covers) {
      cover.step(dt, origin, riderS, dust);
      // (the slab is where the statue is this step, not where it is drawn)
      const i = this.covers.indexOf(cover); this.light.uCover.value[i].set(origin + laneX(cover.lane), -cover.s, HALF, cover.shades ? cover.tall : -99);
    }
    this.rider.step(dt, floor);
  }

  /** The light let go of, as the sky sees it. */
  get flash(): number { return this.hot; }

  present(alpha: number, eyes: readonly [THREE.Vector3, THREE.Vector3], clock: number): void {
    for (const cover of this.covers) cover.present(alpha);
    this.rider.present(alpha);
    const power = clamp(this.power * .9 + this.hot * 1.6, 0, 2.2), uniforms = (this.glow[0].material as THREE.ShaderMaterial).uniforms;
    uniforms.uPower.value = power; uniforms.uTime.value = clock;
    this.glow.forEach((mesh, i) => { mesh.visible = power > .01; mesh.position.copy(eyes[i]); mesh.scale.setScalar(2.4 + this.power * 5 + this.hot * 15); });
  }

  dispose(): void { this.root.removeFromParent(); disposeTree(this.root); }
}

// ------------------------------------------------------------ the statues --
// Cut from blocks, larger than life, facing up the line (-z) at her.

const PALE = 0xb4bac8, MID = 0x99a0b2, DARK = 0x7c8398;

function carGeometry(): THREE.BufferGeometry {
  const kit = new Kit(new Dice(3)), wood = 0x6a4438, iron = 0x39425c;
  kit.block(1.9, .22, 2.3, .05, wood, { y: .58 }).block(2.05, .12, .2, .03, iron, { y: .6, z: 1.14 }).block(2.05, .12, .2, .03, iron, { y: .6, z: -1.14 });
  for (const x of [-.62, .62]) kit.box(.12, .3, 1.9, iron, { x, y: .4 });
  // The pump handle nobody is pumping.
  kit.tube(.06, .06, .9, 6, iron, { y: 1.1, z: .85 }).box(1.3, .09, .09, iron, { y: 1.52, z: .85, rz: .16 });
  return kit.build();
}
function wheelGeometry(): THREE.BufferGeometry {
  const kit = new Kit(); kit.tube(.3, .3, .1, 14, 0x4a5574, { rz: Math.PI / 2 }).tube(.08, .08, .16, 8, 0xc9963f, { rz: Math.PI / 2 });
  for (let i = 0; i < 4; i++) kit.box(.12, .5, .06, 0x2c344c, { rx: i / 4 * Math.PI }); return kit.build();
}

/** Two legs, a trunk and a head, posed: the common block of all four. */
function man(kit: Kit, o: { stride: number; lean: number; crouch?: number; belly?: number }): { chest: number; head: number } {
  const c = o.crouch ?? 0, hip = 1.72 - c * .5;
  for (const k of [-1, 1]) {
    kit.block(.44, hip * .56, .5, .1, k > 0 ? MID : PALE, { x: k * .3, y: hip * .72, z: k * o.stride * .5 - c * .2, rx: k * o.stride * .5 - c * .45 }, .05);
    kit.block(.38, hip * .56, .42, .09, k > 0 ? PALE : MID, { x: k * .32, y: hip * .26, z: k * o.stride * .85 + c * .12, rx: k * o.stride * .2 + c * .4 }, .05);
    kit.block(.44, .2, .78, .07, DARK, { x: k * .33, y: .1, z: k * o.stride * .9 - .12 }, .05);
  }
  const b = o.belly ?? 0;
  kit.block(1.02 + b * .3, .46, .66 + b * .4, .12, MID, { y: hip + .14, z: -.03 - b * .12, rx: -o.lean * .4 }, .04);
  kit.block(1.26 + b * .2, 1.0, .74 + b * .5, .16, PALE, { y: hip + .78, z: -.08 - o.lean * .3 - b * .1, rx: -o.lean }, .04);
  return { chest: hip + .95, head: hip + 1.62 };
}

function heroGeometry(): THREE.BufferGeometry {
  const kit = new Kit(new Dice(11)), { chest, head } = man(kit, { stride: .7, lean: .12 });
  // Kilt, greaves, a crested helmet; a round shield up before him, a sword he never got to use.
  for (let i = 0; i < 7; i++) kit.block(.2, .5, .1, .03, MID, { x: -.54 + i * .18, y: 1.72, z: -.38, rx: -.14 }, .1);
  kit.block(.56, .62, .62, .16, PALE, { y: head + .1, z: -.2 }).block(.62, .2, .7, .08, MID, { y: head + .42, z: -.18 }).block(.13, .52, 1.15, .06, DARK, { y: head + .72, z: -.02, rx: -.12 }).block(.13, .7, .2, .05, DARK, { y: head + .36, z: .5, rx: .35 });
  kit.block(.12, .44, .1, .03, DARK, { y: head + .08, z: -.53 });
  kit.tube(1.05, 1.05, .16, 22, PALE, { x: -.62, y: chest + .02, z: -.78, rx: Math.PI / 2, rz: 0 }).ring(.98, .1, MID, { x: -.62, y: chest + .02, z: -.87 }, [6, 24]).ball(.26, MID, { x: -.62, y: chest + .02, z: -.86, sz: .6 }, [10, 8]);
  kit.block(.32, .95, .34, .09, MID, { x: .82, y: chest + .52, z: .02, rz: -.42, rx: .2 }).block(.3, .34, .3, .08, PALE, { x: 1.04, y: chest + 1.05, z: .1 });
  kit.block(.17, 1.5, .06, .03, PALE, { x: 1.1, y: chest + 1.72, z: -.34, rx: -.55 }).block(.52, .1, .14, .03, DARK, { x: 1.06, y: chest + 1.12, z: -.02, rx: -.55 });
  return kit.build();
}

function admirerGeometry(): THREE.BufferGeometry {
  const kit = new Kit(new Dice(12)), { chest, head } = man(kit, { stride: .34, lean: .2 });
  // Tails, a top hat held on, and an armful of roses thrust out.
  for (const k of [-1, 1]) kit.block(.5, 1.1, .1, .04, MID, { x: k * .28, y: 1.6, z: .42, rx: .2 }, .05);
  kit.block(.54, .64, .58, .16, PALE, { y: head + .08, z: -.26 }).tube(.62, .62, .08, 18, MID, { y: head + .44, z: -.24 }).tube(.44, .39, .78, 18, PALE, { y: head + .84, z: -.22 }).tube(.45, .45, .13, 18, DARK, { y: head + .56, z: -.22 });
  kit.block(.34, .13, .1, .04, DARK, { y: head - .06, z: -.56, rz: .06 });
  for (const k of [-1, 1]) kit.block(.3, .3, 1.05, .08, MID, { x: k * .52, y: chest + .1, z: -.78, ry: k * .34, rx: .1 });
  kit.tube(.62, .1, 1.05, 12, PALE, { y: chest + .16, z: -1.28, rx: -.35 });
  const dice = new Dice(5); for (let i = 0; i < 15; i++) kit.ball(.21, i % 3 ? PALE : MID, { x: dice.range(-.55, .55), y: chest + .78 + dice.range(-.14, .3), z: -1.46 + dice.range(-.36, .36) }, [7, 6], .1);
  return kit.build();
}

function touristGeometry(): THREE.BufferGeometry {
  const kit = new Kit(new Dice(13)), { chest, head } = man(kit, { stride: .2, lean: .05, belly: 1 });
  // Shorts, a sun hat, a pack, and one last photograph.
  for (const k of [-1, 1]) kit.block(.62, .62, .72, .1, MID, { x: k * .33, y: 1.44, z: k * .08 - .04 }, .05);
  kit.block(.95, 1.05, .48, .15, MID, { y: chest + .02, z: .55 }).block(.7, .4, .22, .08, DARK, { y: chest - .14, z: .84 }).tube(.18, .18, 1.05, 10, PALE, { y: chest + .68, z: .56, rz: Math.PI / 2 });
  kit.block(.58, .6, .6, .18, PALE, { y: head + .02, z: -.16 }).tube(.4, .52, .34, 16, PALE, { y: head + .5, z: -.14 }).tube(.98, 1.05, .09, 20, MID, { y: head + .34, z: -.16, rx: -.06 });
  for (const k of [-1, 1]) kit.block(.27, .27, .95, .08, PALE, { x: k * .56, y: chest + .3, z: -.62, ry: k * .38, rx: .42 });
  kit.block(.8, .5, .36, .07, DARK, { y: head + .02, z: -.72 }).tube(.2, .23, .36, 14, MID, { y: head + .02, z: -1.02, rx: Math.PI / 2 }).block(.22, .14, .2, .03, MID, { x: .22, y: head + .33, z: -.72 });
  return kit.build();
}

/** Low over a board, arms out, a crown of bone: he would know himself anywhere. */
function riderGeometry(): THREE.BufferGeometry {
  const kit = new Kit(new Dice(14));
  kit.block(.72, .12, 3.0, .05, DARK, { y: .34 }).block(.7, .12, .5, .05, DARK, { y: .46, z: -1.58, rx: .5 }).block(.7, .12, .5, .05, DARK, { y: .46, z: 1.58, rx: -.5 });
  for (const z of [-1.0, 1.0]) for (const x of [-.26, .26]) kit.tube(.15, .15, .14, 10, MID, { x, y: .15, z, rz: Math.PI / 2 });
  for (const k of [-1, 1]) {
    kit.block(.4, .22, .72, .07, DARK, { y: .52, z: k * .72, ry: Math.PI / 2 });
    kit.block(.3, .86, .32, .08, PALE, { x: .04, y: .98, z: k * .62, rx: k * .24 }, .05).block(.42, .84, .46, .1, MID, { x: .08, y: 1.62, z: k * .36, rx: k * -.5 }, .05);
    kit.block(.28, .28, 1.0, .08, PALE, { y: 2.62 - k * .1, z: k * .98, rx: k * .16 }).block(.24, .24, .7, .07, MID, { y: 2.5 + k * .02, z: k * 1.72, rx: k * -.12 }).block(.34, .36, .34, .1, PALE, { y: 2.52, z: k * 2.14 });
  }
  kit.block(.7, .5, .8, .12, MID, { y: 1.98 }).block(.74, .9, 1.06, .18, PALE, { x: -.05, y: 2.5, rz: .12 });
  kit.block(.84, .82, .8, .22, PALE, { x: -.14, y: 3.32, z: -.2 }).block(.5, .32, .5, .08, MID, { x: -.24, y: 2.92, z: -.32 });
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; kit.tube(.01, .17, .55, 5, MID, { x: -.14 + Math.cos(a) * .32, y: 3.86, z: -.2 + Math.sin(a) * .3, rx: Math.sin(a) * .7, rz: -Math.cos(a) * .7 }); }
  return kit.build();
}

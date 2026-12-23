import * as THREE from 'three';
import { puffs } from '../puffs';
import { backOut, clamp, Dice, disposeTree, Kit, lerp, smooth } from './gorgonKit';
import type { Motes } from './gorgonFx';
import { laneX } from './gorgonLanes';
import { gorgonVoice as voice } from './gorgonVoice';

// HER STARE, and what stands in the way of it. Light goes out from her eyes over the whole line, and what it
// falls on turns to stone; but whatever stands up to it throws a shadow, and in the shadow a rider is safe. One
// rule makes both the picture and the verdict: a point is in shadow where the line from it to her light goes
// through a barricade's slab. The masonry's shader asks it of every pixel, the fight asks it of the rider's chest.
// (For shadows her light is a long way behind her, or one that stands near her would throw its shade over the side
// of the line and not down its lane: what is gold is dark, from the foot of the barricade to the rider and past him.)
//
// The barricades are part of the line: a leaf of its own sleepers strapped in iron and hinged at the foot. One
// springs up ahead of him, always with its back to him: the side to hide behind, props, gilt edge and all. The
// light breaks on the other side of it, and it slams down flat before he gets there, and he goes over it.

/** Slabs the masonry's shader holds: all that can be standing at once, and one for luck. */
export const COVERS = 4;
/** What is no further than this behind a slab is the barricade's own far side (m). */
const SKIN = .07;

export interface GazeLight {
  /** Where the light comes from: her eyes, in the level. And where it comes from as far as shadows go. */
  uGazeAt: { value: THREE.Vector3 }; uGazeFrom: { value: THREE.Vector3 };
  /** Its colour and strength. */
  uGaze: { value: THREE.Vector3 };
  /** Each slab: x, z, half its width, its top. A top below the line is no slab. */
  uCover: { value: THREE.Vector4[] };
}
export const gazeLight = (): GazeLight => ({
  uGazeAt: { value: new THREE.Vector3(0, 9, -30) }, uGazeFrom: { value: new THREE.Vector3(0, 9, -30) }, uGaze: { value: new THREE.Vector3() },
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
        uniform vec3 uGazeAt, uGazeFrom, uGaze; uniform vec4 uCover[${COVERS}];
        float gazeShade(vec3 p){
          float open = 1.0;
          for (int i = 0; i < ${COVERS}; i++) {
            vec4 c = uCover[i]; float behind = p.z - c.y, t = behind / max(0.01, p.z - uGazeFrom.z);
            vec3 q = mix(p, uGazeFrom, t);
            float inside = step(${SKIN}, behind) * step(t, 1.0) * (1.0 - smoothstep(c.z - 0.10, c.z + 0.16, abs(q.x - c.x))) * (1.0 - smoothstep(c.w - 0.12, c.w + 0.25, q.y));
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

/** A leaf: half its width, and how high it stands (m). */
const WIDE = 1.5, TALL = 3.2;
/** Up on its spring, and down flat again (s). */
const RISE = .34;
export const FALL = .12;
/** However fast he comes, it is down flat with this much of the line still between them (m): a quarter of a second of it at a grind's pace. */
export const CLEAR = 3.4;
/** Where its props are pinned to it, how long they are, and how far out from the middle. */
const PIN = 2.3, PROP = 2.8, APART = .8;
/** How far behind him one is let go of. */
const PASSED = 9;
/** So many times as far beyond a barricade as he is short of it: that is where her light comes from, as far as shadows go. */
const FAR = 9;

/** Something to hide behind. */
export class Barricade {
  readonly group = new THREE.Group();
  /** Not there; standing (or on its way up); down flat (or on its way). */
  state: 'off' | 'up' | 'down' = 'off';
  lane = 1;
  /** Where it stands along the line. */
  s = -1e9;
  /** Since it sprang up, or since it was let fall (s). */
  t = 0;
  /** How far over it is: 0 upright, 1 flat. And a step ago. */
  private lie = 1; private lieWas = 1;
  /** How far her light has got into it. */
  private readonly stone = { value: 0 };
  private readonly leaf = new THREE.Group();
  private readonly props: THREE.Mesh;
  private readonly gilt: THREE.MeshBasicMaterial;

  constructor(parent: THREE.Object3D, index: number, light: GazeLight, parts: BarricadeParts) {
    this.group.name = `Barricade ${index + 1}`; parent.add(this.group);
    const material = leafMaterial(light, this.stone); this.gilt = new THREE.MeshBasicMaterial({ color: GILT, toneMapped: false });
    const boards = new THREE.Mesh(parts.leaf, material), edge = new THREE.Mesh(parts.edge, this.gilt); this.props = new THREE.Mesh(parts.props, material);
    boards.castShadow = this.props.castShadow = true; this.leaf.add(boards, edge); this.group.add(this.leaf, this.props);
    for (const mesh of [boards, edge, this.props]) mesh.frustumCulled = false;
  }

  /** How high it stands just now (m). */
  get top(): number { return this.state === 'off' ? 0 : TALL * Math.cos(clamp(this.lie, -1, 1) * Math.PI / 2); }

  raise(origin: number, lane: number, s: number): void {
    this.lane = lane; this.s = s; this.state = 'up'; this.t = 0; this.lie = this.lieWas = 1; this.stone.value = 0;
    this.group.position.set(origin + laneX(lane), 0, -s);
  }
  lower(): void { if (this.state === 'up') { this.state = 'down'; this.t = 0; } }
  /** Under the sea, and at the next step not drawn at all. (The loading screen comes before the first step, and makes ready what it finds there: the first of them springs up without a hitch.) */
  hide(): void { this.state = 'off'; this.s = -1e9; this.group.position.y = -60; }

  step(dt: number, riderS: number, pace: number, lit: boolean, dust: Motes): void {
    this.group.visible = this.state !== 'off'; if (!this.group.visible) return;
    // (whatever else is going on, it is out of his way before he comes to it)
    if (this.state === 'up' && this.s - riderS < CLEAR + pace * FALL) this.lower();
    this.t += dt; this.lieWas = this.lie; if (lit) this.stone.value = Math.min(1, this.stone.value + dt / .2);
    if (this.state === 'up') this.lie = 1 - backOut(this.t / RISE);
    else { this.lie = clamp(this.t / FALL, 0, 1) ** 2; if (this.lie >= 1 && this.lieWas < 1) this.slam(dust); }
    if (this.s < riderS - PASSED) this.hide();
  }

  /** The light goes by it on both sides and over the top: a point on the outline of it, `k` (0..1) of the way round. */
  rim(k: number, out: THREE.Vector3): THREE.Vector3 {
    const along = k * (TALL * 2 + WIDE * 2), over = along - TALL, { x, z } = this.group.position;
    return over < 0 ? out.set(x - WIDE, along, z) : over < WIDE * 2 ? out.set(x - WIDE + over, TALL, z) : out.set(x + WIDE, TALL - (over - WIDE * 2), z);
  }

  private slam(dust: Motes): void {
    const { x, z } = this.group.position;
    for (const along of [.8, 2.6]) dust.burst(x, .2, z - along, { count: 9, speed: 7, size: .2, up: 4, color: 0xaeb4c2, to: 0x6a7088, life: .8, spread: 2.4 });
    puffs.burst('dustRing', x, .1, z - TALL * .6, { strength: 1, count: 6, surface: 'wood', groundY: 0, ambient: true });
    voice.slam();
  }

  present(alpha: number, pulse: number, hot: number): void {
    if (this.state === 'off') return;
    const over = lerp(this.lieWas, this.lie, alpha) * Math.PI / 2, up = PIN * Math.cos(over);
    this.leaf.rotation.x = -over;
    // (pinned to the leaf at one end, and with the other on the ground)
    this.props.position.set(0, up, -PIN * Math.sin(over)); this.props.rotation.x = -Math.acos(clamp(up / PROP, -1, 1));
    // Its edge is gold as a rail's is; the light behind it burns round it white; and then it is stone too.
    this.gilt.color.copy(GILT).multiplyScalar(pulse).lerp(PALE_EDGE, this.stone.value).lerp(HOT, clamp(hot, 0, 1));
  }
}
const GILT = new THREE.Color(0xffb93e), PALE_EDGE = new THREE.Color(0x8e95a8), HOT = new THREE.Color(1.6, 1.25, 1.45);

interface BarricadeParts { leaf: THREE.BufferGeometry; edge: THREE.BufferGeometry; props: THREE.BufferGeometry; }

/** Timber and iron, which her light turns to pale stone: it comes round the edges from the side she sees. */
function leafMaterial(light: GazeLight, stone: { value: number }): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = shader => {
    shader.uniforms.uStone = stone;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLeaf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLeaf = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLeaf;\nuniform float uStone;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float inward = min(${WIDE.toFixed(2)} - abs(vLeaf.x), ${TALL.toFixed(2)} - vLeaf.y) + max(0.0, vLeaf.z + 0.18) + 0.09 * sin(vLeaf.x * 9.0 + vLeaf.y * 5.0) * sin(vLeaf.y * 13.0 - vLeaf.x * 4.0);
          float hard = step(0.0, vLeaf.y) * (1.0 - smoothstep(-0.04, 0.04, inward - uStone * 0.62));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.60, .63, .70) * (.62 + dot(diffuseColor.rgb, vec3(.3, .55, .15)) * .9), hard); }`);
  };
  return litByGaze(material, light, 'leaf');
}

/** The statue he becomes: it slides on, stands, thinks about it, and goes over the side. */
export class StoneRider {
  readonly mesh: THREE.Mesh;
  private readonly at = new THREE.Vector3(); private readonly was = new THREE.Vector3();
  private t = -1; private v = 0; private vy = 0; private roll = 0; private rollWas = 0; private side = 1;
  constructor(parent: THREE.Object3D, geometry: THREE.BufferGeometry, stone: THREE.Material) {
    this.mesh = new THREE.Mesh(geometry, stone); this.mesh.name = 'The rider, in stone'; this.mesh.visible = false; this.mesh.castShadow = true; this.mesh.scale.setScalar(.56); parent.add(this.mesh);
  }
  begin(at: THREE.Vector3, speed: number, side: number): void { this.at.copy(at); this.was.copy(at); this.t = 0; this.v = speed; this.vy = 0; this.roll = this.rollWas = 0; this.side = side || 1; this.mesh.visible = true; }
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
    this.mesh.position.lerpVectors(this.was, this.at, alpha); this.mesh.rotation.set(0, 0, -lerp(this.rollWas, this.roll, alpha));
  }
}

const _p = new THREE.Vector3();

export class Gaze {
  readonly light: GazeLight = gazeLight();
  /** Two stands of them at once, and a third while the first is still going by under him. */
  readonly barricades: Barricade[];
  readonly rider: StoneRider;
  private readonly root = new THREE.Group();
  private readonly glow: THREE.Mesh[] = [];
  /** How bright, 0..1: a promise while it charges, 1 and over as it is let go. */
  power = 0;
  /** Seconds left of the flare itself. */
  flare = 0;
  private hot = 0;
  private streaks = 0;

  constructor(parent: THREE.Object3D) {
    this.root.name = 'Her stare'; parent.add(this.root);
    const parts: BarricadeParts = { leaf: leafGeometry(), edge: edgeGeometry(), props: propsGeometry() };
    this.barricades = Array.from({ length: 6 }, (_, i) => new Barricade(this.root, i, this.light, parts));
    this.rider = new StoneRider(this.root, riderGeometry(), litByGaze(new THREE.MeshLambertMaterial({ vertexColors: true }), this.light, 'stone'));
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

  /** One springs up in each of `lanes`, `s` along the line. */
  raise(origin: number, lanes: readonly number[], s: number, dust: Motes): void {
    for (const lane of lanes) {
      // (the one furthest behind him, or that is nowhere; and never one that stands, or he who has not moved is shown a lane with nothing in it)
      this.barricades.filter(one => one.state !== 'up').reduce((a, b) => b.s < a.s ? b : a).raise(origin, lane, s);
      dust.burst(origin + laneX(lane), .2, -s, { count: 12, speed: 6, size: .17, up: 6, color: 0x9a6a44, to: 0x4a3546, life: .8, spread: 2.2 });
      puffs.burst('dustRing', origin + laneX(lane), .1, -s, { strength: .8, count: 5, surface: 'wood', groundY: 0, ambient: true });
    }
    voice.barricade(lanes.length);
  }
  /** They have stood there long enough. */
  lower(): void { for (const one of this.barricades) one.lower(); }
  /** Those that stand between him and her. */
  get standing(): Barricade[] { return this.barricades.filter(one => one.state === 'up'); }

  clear(): void { for (const one of this.barricades) one.hide(); this.power = this.flare = this.hot = 0; this.rider.clear(); this.shade(0); }

  /** How much of her light falls on (x, y, z) in the level: 1 out in it, 0 in a shadow. */
  open(x: number, y: number, z: number): number {
    const from = this.light.uGazeFrom.value; let open = 1;
    for (const c of this.light.uCover.value) {
      const behind = z - c.y, t = behind / Math.max(.01, z - from.z); if (behind < SKIN || t > 1) continue;
      _p.set(x, y, z).lerp(from, t);
      const inside = (1 - smooth((Math.abs(_p.x - c.x) - (c.z - .1)) / .26)) * (1 - smooth((_p.y - (c.w - .12)) / .37)); open *= 1 - inside;
    }
    return open;
  }

  /** Each that is up off the ground takes a slab, on the side of it that she sees. (A touch wider than the leaf: what gets between two of them is a chink, and turns nobody to stone.)
   * And its shade comes back to him however far off he is: his lane is gold from under his feet to the foot of it, and wherever he stops in that he is behind it. */
  private shade(riderS: number): void {
    const from = this.light.uGazeFrom.value.copy(this.light.uGazeAt.value), up = this.barricades.filter(one => one.top > .3);
    this.light.uCover.value.forEach((slab, i) => {
      const one = up[i]; if (!one) { slab.set(0, 0, 0, -99); return; }
      const z = one.group.position.z - .2; slab.set(one.group.position.x, z, WIDE + .06, one.top); from.z = Math.min(from.z, z - FAR * (-riderS - z));
    });
  }

  /** `eye` is the point between her eyes. */
  step(dt: number, riderS: number, pace: number, eye: THREE.Vector3, sparks: Motes, dust: Motes, floor: (s: number) => boolean): void {
    this.light.uGazeAt.value.copy(eye);
    this.flare = Math.max(0, this.flare - dt);
    const lit = this.flare > 0; this.hot += ((lit ? 1 : 0) - this.hot) * (1 - Math.exp(-dt * (lit ? 40 : 34)));
    const p = this.power * (.35 + .65 * this.power), h = this.hot;
    this.light.uGaze.value.set(p * .95 + h * 2.4, p * .1 + h * 1.35, p * .42 + h * 1.9);
    for (const one of this.barricades) {
      one.step(dt, riderS, pace, lit, dust);
      if (lit && one.state === 'up') for (let i = 0; i < 3; i++) { one.rim(this.streaks = (this.streaks + .618) % 1, _p); sparks.burst(_p.x, _p.y, _p.z, { count: 1, speed: 1.5, size: .13, up: 0, along: -24, gravity: 0, color: 0xfff0f8, to: 0xff4f98, life: .4 }); }
    }
    this.shade(riderS); this.rider.step(dt, floor);
  }

  /** The light let go of, as the sky sees it. */
  get flash(): number { return this.hot; }

  present(alpha: number, eyes: readonly [THREE.Vector3, THREE.Vector3], clock: number): void {
    for (const one of this.barricades) one.present(alpha, .78 + .22 * Math.sin(clock * 9), this.hot);
    this.rider.present(alpha);
    const power = clamp(this.power * .9 + this.hot * 1.6, 0, 2.2), uniforms = (this.glow[0].material as THREE.ShaderMaterial).uniforms;
    uniforms.uPower.value = power; uniforms.uTime.value = clock;
    this.glow.forEach((mesh, i) => { mesh.visible = power > .01; mesh.position.copy(eyes[i]); mesh.scale.setScalar(2.4 + this.power * 5 + this.hot * 15); });
  }

  dispose(): void { this.root.removeFromParent(); disposeTree(this.root); }
}

// --------------------------------------------------------- the barricades --
// Standing, the foot at the origin and the side he sees toward +z.

const WOOD = 0x8f5f3c, WOOD_DARK = 0x744a32, RAW = 0xb98550, IRON = 0x3b4560, BOLT = 0x8793b4;

function leafGeometry(): THREE.BufferGeometry {
  const kit = new Kit(new Dice(3)), rows = 7, high = TALL / rows;
  for (let i = 0; i < rows; i++) kit.block(WIDE * 2 - .05 - (i * 5 % 3) * .03, high - .03, .26, .05, i % 2 ? WOOD : WOOD_DARK, { y: (i + .5) * high, z: -.09 }, .1);
  for (const x of [-APART, APART]) for (const z of [.05, -.23]) {
    kit.block(.3, TALL - .06, .06, .02, IRON, { x, y: TALL / 2, z });
    for (let i = 0; i < rows; i++) kit.ball(.06, BOLT, { x, y: (i + .5) * high, z: z + Math.sign(z) * .03, sz: .6 }, [7, 5]);
  }
  // The hinge it turns on, and the eyes its props are pinned to.
  kit.tube(.1, .1, WIDE * 2 - .1, 10, IRON, { rz: Math.PI / 2, z: -.06 });
  for (const x of [-APART, APART]) kit.block(.4, .3, .16, .04, IRON, { x, y: PIN, z: .1 });
  return kit.build();
}

function edgeGeometry(): THREE.BufferGeometry {
  const kit = new Kit();
  kit.box(WIDE * 2 + .1, .1, .3, 0xffffff, { y: TALL + .03, z: -.07 });
  for (const k of [-1, 1]) kit.box(.1, TALL, .3, 0xffffff, { x: k * WIDE, y: TALL / 2, z: -.07 });
  return kit.build();
}

/** The pair of them, hung from their pins. */
function propsGeometry(): THREE.BufferGeometry {
  const kit = new Kit(new Dice(8));
  for (const x of [-APART, APART]) kit.block(.24, PROP - .1, .24, .05, RAW, { x, y: -PROP / 2, z: .1 }, .06).block(.34, .3, .34, .05, IRON, { x, y: -.22, z: .1 }).block(.4, .16, .42, .05, IRON, { x, y: -PROP + .06, z: .1 });
  return kit.build();
}

// ------------------------------------------------------------ the statue --

const PALE = 0xb4bac8, MID = 0x99a0b2, DARK = 0x7c8398;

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

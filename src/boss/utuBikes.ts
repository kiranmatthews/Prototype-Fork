import * as THREE from 'three';
import { UtuKit, utuMaterial, utuMesh, type Paint, type UtuMaterial } from './utuPaint';

// THE GANG'S MACHINES. Lash's long chopper, Torch's burner, and the Hog: four tractor wheels, a boar's face and a belly
// just high enough to lie under. Built by hand from simple solids, one mesh for the frame and one for each wheel.

export type BikeKind = 'torch' | 'lash' | 'hog';
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;

/** Where things are on a bike, in its own frame: forward +X, up +Y, the ground at 0 midway between the wheels. */
export interface BikePlan { wheel: number; tyre: number; front: number; rear: number; seat: readonly [number, number, number]; bars: readonly [number, number, number]; peg: readonly [number, number, number]; track: number; belly: number; }
export const BIKE_PLANS: Record<BikeKind, BikePlan> = {
  torch: { wheel: 1.35, tyre: .5, front: 2.9, rear: -2.5, seat: [-1.0, 2.2, 0], bars: [1.35, 3.3, .95], peg: [.3, .75, .8], track: 0, belly: .7 },
  lash: { wheel: 1.42, tyre: .4, front: 3.5, rear: -2.3, seat: [-1.05, 2.05, 0], bars: [1.5, 3.7, 1.0], peg: [1.1, .8, .7], track: 0, belly: .7 },
  hog: { wheel: 2.35, tyre: 1.25, front: 3.9, rear: -3.9, seat: [-1.7, 5.3, 0], bars: [1.3, 7.4, 1.7], peg: [.6, 4.5, 1.7], track: 3.75, belly: 3.32 },
};

const CHROME = '#dfe4ea', STEEL = '#8d939d', IRON = '#3a383f', RUBBER = '#1d1b20', LEATHER = '#3a2520', GOLD = '#ffb629';
/** Paint with flames licking back from the front: `base` with `hot` and `tip` on it, over x from `front` back `length`. */
const flamed = (base: string, hot: string, tip: string, front: number, length: number, waves: number): Paint => {
  const a = new THREE.Color(base), b = new THREE.Color(hot), c = new THREE.Color(tip);
  return (x, y, z, out) => { const lick = Math.abs(Math.sin((y * 2.1 + Math.abs(z) * 1.4) * waves)), k = (front - x) / length - .2 - .75 * lick; out.copy(k < -.22 ? c : k < 0 ? b : a); };
};
/** Pipes blued by heat near the engine, straw further down. */
const heated = (x0: number, x1: number): Paint => { const a = new THREE.Color('#5a6cae'), b = new THREE.Color('#c79a5e'), c = new THREE.Color(CHROME); return (x, _y, _z, out) => { const k = clamp((x0 - x) / (x0 - x1), 0, 1); out.copy(k < .3 ? a : b).lerp(k < .3 ? b : c, k < .3 ? k / .3 : clamp((k - .3) / .35, 0, 1)); }; };

/** A tyre with blocks round it. */
function tread(k: UtuKit, r: number, half: number, blocks: number, deep: number, wide: number, side: Paint = RUBBER, block: Paint = '#2a282e'): void {
  k.turned([[r * .62, -half * .7], [r * .78, -half], [r * .93, -half * .96], [r - deep, -half * .55], [r - deep, half * .55], [r * .93, half * .96], [r * .78, half], [r * .62, half * .7]], side, 'cloth', [0, 0, 0], 36);
  for (let i = 0; i < blocks; i++) for (const s of [1, -1]) {
    const a = (i + (s > 0 ? 0 : .5)) / blocks * Math.PI * 2, q = r - deep * .55;
    k.add(new THREE.BoxGeometry(deep * 1.7, r * 3.4 / blocks, half * wide), block, 'cloth', [Math.cos(a) * q, Math.sin(a) * q, s * half * (1 - wide * .5) * .92], [0, s * -.22, a]);
  }
}
const WHEEL: Record<BikeKind, () => UtuKit> = {
  lash: () => {
    const k = new UtuKit(), r = 1.42, h = .3; tread(k, r, h, 32, .05, .95);
    k.turned([[r * .66, -h * .5], [r * .7, -h * .62], [r * .74, -h * .5], [r * .74, h * .5], [r * .7, h * .62], [r * .66, h * .5]], CHROME, 'chrome');
    for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2, b = a + (i % 2 ? .32 : -.32), z = i % 4 < 2 ? .16 : -.16; k.rod([Math.cos(b) * .16, Math.sin(b) * .16, z], [Math.cos(a) * r * .68, Math.sin(a) * r * .68, 0], .022, CHROME, 'chrome', .022, 5); }
    k.turned([[0, -.42], [.06, -.4], [.1, -.26], [.2, -.2], [.2, .2], [.1, .26], [.06, .4], [0, .62]], CHROME, 'chrome', [0, 0, 0], 14).turned([[.24, .13], [.52, .13], [.52, .17], [.24, .17]], STEEL, 'steel');
    return k;
  },
  torch: () => {
    const k = new UtuKit(), r = 1.35, h = .44; tread(k, r, h, 24, .08, 1);
    k.turned([[0, h * .5], [.24, h * .62], [.4, h * .42], [r * .6, h * .5], [r * .66, h * .8], [r * .7, h * .5]], '#c23a12', 'gloss').turned([[r * .7, -h * .5], [r * .66, -h * .8], [r * .6, -h * .5], [.4, -h * .42], [.24, -h * .62], [0, -h * .5]], '#c23a12', 'gloss');
    for (const s of [1, -1]) { k.turned([[r * .66, s * h * .74], [r * .73, s * h * .86], [r * .76, s * h * .62]], CHROME, 'chrome'); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; k.add(new THREE.CylinderGeometry(.13, .13, .06, 12), '#140f12', 'cloth', [Math.cos(a) * .58, Math.sin(a) * .58, s * h * .5], [Math.PI / 2, 0, 0]); } k.add(new THREE.ConeGeometry(.17, .34, 10), CHROME, 'chrome', [0, 0, s * (h * .6 + .12)], [s * Math.PI / 2, 0, 0]); }
    return k;
  },
  hog: () => {
    const k = new UtuKit(), r = 2.35, h = 1; tread(k, r, h, 18, .24, 1.02, '#4b413e', '#5a4d47'); // (caked with the road: he has to be seen in front of them)
    k.turned([[0, .5], [.5, .55], [.62, .34], [r * .56, .42], [r * .6, .86], [r * .66, .8]], '#8f1c18', 'gloss').turned([[r * .66, -.8], [r * .6, -.86], [r * .5, -.3], [0, -.3]], IRON, 'steel').turned([[r * .57, .8], [r * .63, .98], [r * .67, .78]], CHROME, 'chrome', [0, 0, 0], 32);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; k.add(new THREE.ConeGeometry(.2, .75, 8), CHROME, 'chrome', [Math.cos(a) * .95, Math.sin(a) * .95, .72], [Math.PI / 2, 0, 0]).add(new THREE.CylinderGeometry(.2, .24, .12, 10), IRON, 'steel', [Math.cos(a) * .95, Math.sin(a) * .95, .42], [Math.PI / 2, 0, 0]); }
    k.add(new THREE.ConeGeometry(.36, .95, 10), GOLD, 'chrome', [0, 0, .95], [Math.PI / 2, 0, 0]);
    return k;
  },
};

/** Two finned cylinders in a V over their case, the lid of the drive and a chrome pan of an air filter on the lens's side. */
function vTwin(k: UtuKit, x: number, y: number, size: number, cover: string): void {
  k.turned([[0, -.45 * size], [.5 * size, -.42 * size], [.56 * size, 0], [.5 * size, .42 * size], [0, .45 * size]], STEEL, 'steel', [x, y, 0], 20);
  for (const s of [1, -1]) {
    const lean = s * .42, u = -Math.sin(lean) * -1, v = Math.cos(lean);
    for (let i = 0; i < 6; i++) { const d = (.5 + i * .105) * size; k.add(new THREE.CylinderGeometry((i % 2 ? .3 : .37) * size, (i % 2 ? .3 : .37) * size, .1 * size, 14), i % 2 ? IRON : STEEL, 'steel', [x + u * d, y + v * d, 0], [0, 0, -lean]); }
    k.add(new THREE.SphereGeometry(.36 * size, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), cover, 'chrome', [x + u * 1.1 * size, y + v * 1.1 * size, 0], [0, 0, -lean], [1, .72, 1]);
  }
  k.turned([[0, .16], [.32 * size, .14], [.35 * size, .05], [.3 * size, 0]], CHROME, 'chrome', [x + .05 * size, y + .78 * size, .3 * size], 18).turned([[0, .17], [.12 * size, .17]], GOLD, 'chrome', [x + .05 * size, y + .78 * size, .31 * size], 12);
  k.add(new THREE.CapsuleGeometry(.36 * size, .8 * size, 6, 14).rotateZ(Math.PI / 2), CHROME, 'chrome', [x - .5 * size, y - .06, .46 * size], [0, 0, 0], [1, 1, .3]);
}
const lamp = (k: UtuKit, x: number, y: number, r: number, light: string): void => { k.add(new THREE.SphereGeometry(r, 16, 12), CHROME, 'chrome', [x, y, 0], [0, 0, 0], [1.05, 1, 1]).add(new THREE.SphereGeometry(r * .84, 14, 8, 0, Math.PI * 2, 0, 1.1).rotateZ(-Math.PI / 2), light, 'glow', [x + r * .42, y, 0]); };

/** The Hog's two legs on one side of it (+1 the lens's). */
const legs = (k: UtuKit, s: number): UtuKit => { for (const x of [3.9, -3.9]) k.add(new THREE.CapsuleGeometry(.5, 2.0, 5, 12), IRON, 'steel', [x, 3.35, s * 2.62], [0, 0, 0], [1, 1, .3]).rod([x, 4.3, s * 1.6], [x, 4.3, s * 2.7], .3, STEEL, 'steel').rod([x - .9, 5.2, s * 1.9], [x, 2.7, s * 2.68], .11, GOLD, 'steel').rod([x + .9, 5.2, s * 1.9], [x, 2.7, s * 2.68], .11, GOLD, 'steel'); return k; };

/** The pipe along the Hog's sill, the lowest thing on it: it glows like the chain does, and what is under it is as safe as
 * what is under the chain. */
class HotSill {
  readonly group = new THREE.Group();
  /** 0..1. */
  heat = 0;
  private readonly pipe: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly glow: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  constructor(y: number, half: number, z: number) {
    const path = new THREE.CatmullRomCurve3([[-half, .9], [-half + .1, .3], [-half + .5, .1], [0, .1], [half - .5, .1], [half - .1, .3], [half, .9]].map(([a, b]) => new THREE.Vector3(a, y + b, z)), false, 'catmullrom', .1);
    this.pipe = new THREE.Mesh(new THREE.TubeGeometry(path, 60, .1, 7), new THREE.MeshBasicMaterial({ color: '#000', fog: false, toneMapped: false }));
    // (its light is all above it: what is clear below it, is clear)
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(half * 2 + .8, 1.5).translate(0, y + .1 + .45, z + .12), new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vG; void main() { vG = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec2 vG; uniform float heat; void main() { float y = (vG.y - .2) * 1.5, k = (y > 0. ? pow(max(0., 1. - y / 1.1), 2.6) : pow(max(0., 1. + y / .24), 2.)) * smoothstep(0., .06, vG.x) * smoothstep(1., .94, vG.x) * heat; gl_FragColor = vec4(vec3(1., .3, .03) * k, 1.);\n#include <colorspace_fragment>\ngl_FragColor.a = min(1., k * .6); }',
      uniforms: { heat: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, toneMapped: false }));
    this.glow.renderOrder = 6; this.pipe.name = this.glow.name = 'Utu sill'; this.group.add(this.pipe, this.glow);
  }
  present(): void { const h = this.heat; this.pipe.material.color.setRGB(.05 + 1.1 * h, .035 + .42 * h * h, .03 + .09 * h * h); this.glow.visible = h > .01; this.glow.material.uniforms.heat.value = h; }
  dispose(): void { this.pipe.geometry.dispose(); this.pipe.material.dispose(); this.glow.geometry.dispose(); this.glow.material.dispose(); }
}

const FRAME: Record<BikeKind, () => UtuKit> = {
  lash: () => {
    const k = new UtuKit(), purple = flamed('#5b1c86', '#ff4f8a', '#ffd0dc', 1.55, 1.5, 2.4);
    k.tube([[2.05, 3, 0], [1.35, 1.6, 0], [1.1, .72, 0], [-.9, .66, 0], [-2.3, 1.42, .26]], .085, '#2a1238', 'gloss').tube([[-.9, .66, 0], [-2.3, 1.42, -.26]], .085, '#2a1238', 'gloss').tube([[2.05, 3.05, 0], [.3, 2.3, 0], [-1.1, 1.9, 0], [-2.3, 1.42, .3]], .09, '#2a1238', 'gloss');
    vTwin(k, .12, 1.12, 1.06, CHROME);
    k.add(new THREE.SphereGeometry(1, 24, 16), purple, 'gloss', [.62, 2.68, 0], [0, 0, .24], [1.02, .42, .46]).turned([[0, .06], [.13, .05], [.14, 0]], CHROME, 'chrome', [.75, 3.05, 0], 10);
    // The fender hugs the back wheel; the seat steps down to him.
    k.add(new THREE.TorusGeometry(1.52, .3, 8, 22, 2.5), purple, 'gloss', [-2.3, 1.42, 0], [0, 0, .35], [1, 1, 1.25]);
    k.add(new THREE.CapsuleGeometry(.24, .9, 6, 12).rotateZ(Math.PI / 2), LEATHER, 'leather', [-1.0, 2.0, 0], [0, 0, -.1], [1, .8, 1.9]).add(new THREE.SphereGeometry(.42, 14, 10), LEATHER, 'leather', [-1.85, 2.98, 0], [0, 0, .3], [.4, 1, 1.1]);
    k.pair(s => {
      k.rod([3.5, 1.42, s * .36], [1.95, 3.32, s * .28], .075, CHROME, 'chrome').rod([3.5, 1.42, s * .36], [2.65, 2.46, s * .32], .11, CHROME, 'chrome');
      k.tube([[1.95, 3.25, s * .22], [1.86, 4.2, s * .55], [1.7, 4.42, s * .85], [1.38, 3.72, s * 1.02], [1.12, 3.5, s * 1.08]], .062, CHROME, 'chrome').rod([1.5, 3.92, s * .98], [1.12, 3.5, s * 1.08], .11, LEATHER, 'leather');
      k.rod([-2.3, 1.42, s * .42], [-2.62, 4.7, s * .36], .055, CHROME, 'chrome').rod([1.1, .8, s * .3], [1.1, .8, s * 1.0], .07, CHROME, 'chrome');
    });
    k.tube([[-2.62, 4.7, .36], [-2.68, 5.15, .2], [-2.7, 5.5, 0], [-2.68, 5.15, -.2], [-2.62, 4.7, -.36]], .055, CHROME, 'chrome');
    k.rod([1.95, 3.18, -.36], [1.95, 3.18, .36], .1, CHROME, 'chrome'); lamp(k, 2.3, 2.92, .27, '#ffe9b0');
    // Two pipes drawn out past the wheel, cut like quills.
    for (const [y, z, end] of [[0, 0, -4.1], [.26, .03, -3.5]] as const) { k.tube([[.62, 2.0, .3], [.95, 1.5, .66], [.55, .82 + y, .74 + z], [-1, .74 + y, .78 + z], [end + .8, 1.0 + y * 1.4, .82 + z], [end, 1.22 + y * 1.5, .84 + z]], .115, heated(.9, -2), 'chrome', 9, 34); k.add(new THREE.ConeGeometry(.2, .5, 10, 1, true).rotateZ(-Math.PI / 2), CHROME, 'chrome', [end - .08, 1.24 + y * 1.5, .84 + z], [0, 0, -.12]); }
    k.add(new THREE.BoxGeometry(.1, .34, .5), '#d8202f', 'glow', [-3.72, 2.0, 0], [0, 0, .5]);
    return k;
  },
  torch: () => {
    const k = new UtuKit(), hot = flamed('#c4310f', '#ff9a1e', '#ffe27a', 1.6, 1.5, 2);
    k.tube([[1.95, 2.95, 0], [1.3, 1.5, 0], [1.05, .68, 0], [-1, .66, 0], [-2.5, 1.35, .4]], .11, IRON, 'steel').tube([[-1, .66, 0], [-2.5, 1.35, -.4]], .11, IRON, 'steel').tube([[1.95, 3, 0], [.2, 2.4, 0], [-1.2, 2.0, 0], [-2.5, 1.4, .42]], .11, IRON, 'steel');
    vTwin(k, .1, 1.12, 1.16, '#b8321a');
    k.add(new THREE.SphereGeometry(1, 24, 16), hot, 'gloss', [.55, 2.72, 0], [0, 0, .12], [1.12, .5, .6]).turned([[0, .08], [.17, .06], [.18, 0]], CHROME, 'chrome', [.6, 3.18, 0], 10);
    k.add(new THREE.CapsuleGeometry(.28, .8, 6, 12).rotateZ(Math.PI / 2), LEATHER, 'leather', [-1.0, 2.14, 0], [0, 0, 0], [1, .8, 2.1]);
    k.add(new THREE.TorusGeometry(1.5, .34, 8, 20, 1.5), hot, 'gloss', [-2.5, 1.35, 0], [0, 0, .75], [1, 1, 1.4]);
    k.pair(s => {
      k.rod([2.9, 1.35, s * .56], [1.86, 3.1, s * .42], .1, IRON, 'steel').rod([1.86, 3.1, s * .42], [1.7, 3.4, s * .42], .1, CHROME, 'chrome');
      for (let i = 0; i < 7; i++) k.add(new THREE.TorusGeometry(.15, .035, 5, 12).rotateX(Math.PI / 2), CHROME, 'chrome', [2.36 - i * .055, 2.26 + i * .092, s * .5], [0, 0, .54]);
      k.tube([[1.72, 3.35, s * .3], [1.7, 3.75, s * .5], [1.5, 3.72, s * .85], [1.12, 3.42, s * 1.12]], .075, IRON, 'steel').rod([1.42, 3.62, s * .92], [1.1, 3.4, s * 1.13], .125, LEATHER, 'leather');
      k.rod([.3, .75, s * .3], [.3, .75, s * 1.05], .08, STEEL, 'steel').rod([-2.05, .82, s * .5], [-2.05, .82, s * 1.2], .08, STEEL, 'steel');
      // The burners: one along each side, blackened, open mouths pointing back at the slab.
      k.tube([[.7, 1.9, s * .34], [1.0, 1.3, s * .72], [.4, 1.02, s * .86], [-1.2, 1.04, s * .9], [-3.0, 1.3, s * .92]], .17, heated(1, -1.5), 'steel', 10, 30);
      k.add(new THREE.CylinderGeometry(.4, .2, 1.05, 14, 1, true).rotateZ(Math.PI / 2), '#4a3a34', 'steel', [-3.45, 1.36, s * .92], [0, 0, -.12]).add(new THREE.CylinderGeometry(.34, .16, 1.0, 14, 1, true).rotateZ(Math.PI / 2).scale(1, -1, 1), '#1a0d0a', 'cloth', [-3.44, 1.36, s * .92], [0, 0, -.12]).add(new THREE.CircleGeometry(.2, 12).rotateY(-Math.PI / 2), '#ff8a26', 'glow', [-3.2, 1.33, s * .92]).add(new THREE.TorusGeometry(.4, .05, 6, 16).rotateY(Math.PI / 2), '#2a201e', 'steel', [-3.97, 1.42, s * .92]);
      // A gas bottle on each flank.
      k.add(new THREE.CapsuleGeometry(.27, .8, 6, 12).rotateZ(Math.PI / 2), '#d9d2c2', 'gloss', [-1.35, 1.62, s * .72]).add(new THREE.CylinderGeometry(.285, .285, .1, 14).rotateZ(Math.PI / 2), '#b8321a', 'gloss', [-1.2, 1.62, s * .72]);
    });
    k.rod([1.9, 3.0, -.5], [1.9, 3.0, .5], .11, IRON, 'steel'); lamp(k, 2.32, 2.72, .38, '#fff0c0');
    for (let i = -2; i <= 2; i++) k.rod([2.72, 2.42, i * .13], [2.72, 3.02, i * .13], .02, IRON, 'steel', .02, 5);
    return k;
  },
  hog: () => {
    const k = new UtuKit(), red = '#8c1a18', dark = '#241f25', B = 3.32;
    // Underneath: a flat steel pan, striped along its edge so its height can be judged, hung with hooks.
    k.add(new THREE.BoxGeometry(10.2, .5, 4.3), IRON, 'steel', [0, B + .27, 0]);
    k.pair(s => { for (let i = 0; i < 17; i++) k.add(new THREE.BoxGeometry(.6, .34, .08), i % 2 ? '#e8c23a' : '#1c191d', 'gloss', [-4.8 + i * .6, B + .19, s * 2.17], [0, 0, 0]); });
    for (let i = 0; i < 9; i++) k.add(new THREE.ConeGeometry(.12, .34, 6).rotateX(Math.PI), STEEL, 'steel', [-4.4 + i * 1.1, B - .05, i % 2 ? .9 : -.9]);
    // The wheels hang on legs that keep clear of what it drives over.
    legs(k, -1); // (the near ones: see UtuBike)
    // The hull: red plates on a dark frame, riveted, higher at the shoulders.
    k.add(new THREE.BoxGeometry(9.6, 1.0, 3.5), dark, 'leather', [-.1, B + 1.0, 0]);
    k.pair(s => {
      for (const [x, y, w, h, lean] of [[2.9, 4.75, 3.5, 1.15, .1], [-.5, 4.62, 3.0, 1.0, 0], [-3.5, 4.75, 2.8, 1.1, -.1]] as const) {
        k.add(new THREE.BoxGeometry(w, h, .22), red, 'gloss', [x, y, s * 1.86], [s * -.12, 0, lean]).add(new THREE.BoxGeometry(w * .92, .1, .26), GOLD, 'chrome', [x, y + h * .32, s * 1.84], [s * -.12, 0, lean]);
        for (let i = 0; i < 4; i++) for (const q of [-.42, .2]) k.add(new THREE.SphereGeometry(.07, 7, 5), CHROME, 'chrome', [x + (i / 3 - .5) * w * .86, y + q * h, s * 2.0]);
      }
      // Mudguards over each wheel.
      for (const x of [3.9, -3.9]) k.add(new THREE.TorusGeometry(2.75, .3, 6, 20, 1.9), red, 'gloss', [x, 2.35, s * 3.6], [0, 0, .62], [1, 1, 3.2]).add(new THREE.TorusGeometry(2.86, .09, 5, 20, 1.9), CHROME, 'chrome', [x, 2.35, s * 4.5], [0, 0, .62]);
      // Four pipes a side, up and back, hot at the lip.
      for (let i = 0; i < 4; i++) { const x = 3.4 - i * .72; k.tube([[x, 5.6, s * .9], [x - .05, 5.5, s * 1.6], [x - .35, 6.2, s * 2.1], [x - 1.0, 7.5, s * 2.3]], .19, heated(x, x - 1.2), 'chrome', 9, 18).add(new THREE.TorusGeometry(.19, .045, 6, 12).rotateX(Math.PI / 2), '#ff7a2a', 'glow', [x - 1.0, 7.52, s * 2.3], [0, 0, .5]); }
      k.tube([[1.7, 6.0, s * .4], [1.75, 7.2, s * .9], [1.6, 7.75, s * 1.5], [1.1, 7.35, s * 2.0]], .13, CHROME, 'chrome').rod([1.45, 7.62, s * 1.66], [1.0, 7.25, s * 2.1], .22, LEATHER, 'leather');
      k.rod([.6, 4.5, s * 1.5], [.6, 4.5, s * 2.3], .16, STEEL, 'steel');
    });
    // The engine: a V8 with a blower and three trumpets on it.
    k.add(new THREE.BoxGeometry(3.4, 1.1, 1.5), STEEL, 'steel', [2.3, 5.4, 0]).pair(s => k.add(new THREE.CapsuleGeometry(.36, 2.5, 5, 12).rotateZ(Math.PI / 2), CHROME, 'chrome', [2.3, 6.0, s * .72], [s * .5, 0, 0]));
    k.add(new THREE.BoxGeometry(2.2, .7, .9), CHROME, 'chrome', [2.3, 6.35, 0]); for (let i = 0; i < 7; i++) k.add(new THREE.BoxGeometry(.1, .76, .98), STEEL, 'steel', [1.4 + i * .3, 6.35, 0]);
    k.turned([[.55, -.2], [.55, .2], [.45, .22]], RUBBER, 'cloth', [3.62, 6.2, 0], 18);
    for (let i = 0; i < 3; i++) k.add(new THREE.CylinderGeometry(.34, .16, .75, 12, 1, true), CHROME, 'chrome', [1.6 + i * .7, 7.05, 0], [0, 0, -.18]).add(new THREE.CylinderGeometry(.3, .13, .72, 12, 1, true).scale(-1, 1, 1), dark, 'cloth', [1.6 + i * .7, 7.05, 0], [0, 0, -.18]);
    // Seat, tail deck and its rail.
    k.add(new THREE.BoxGeometry(2.4, .5, 2.6), LEATHER, 'leather', [-1.7, 5.15, 0]).add(new THREE.CapsuleGeometry(.3, 2.0, 5, 12).rotateX(Math.PI / 2), LEATHER, 'leather', [-2.95, 5.7, 0], [0, 0, .2], [.9, 2.1, 1]);
    k.add(new THREE.BoxGeometry(2.6, .34, 3.4), IRON, 'steel', [-4.7, 5.25, 0]).add(new THREE.BoxGeometry(1.7, .3, 2.4), LEATHER, 'leather', [-4.7, 5.5, 0]);
    k.pair(s => k.add(new THREE.CapsuleGeometry(.3, .4, 5, 10), '#d8202f', 'glow', [-5.35, 4.6, s * 1.35], [0, 0, 0], [.4, .7, .8]));
    k.rod([4.45, 4.6, -1.95], [4.2, 11.7, -1.95], .09, CHROME, 'chrome', .06).add(new THREE.SphereGeometry(.17, 10, 8), GOLD, 'chrome', [4.2, 11.8, -1.95]);
    // The boar: brow, snout, tusks, small mean eyes that are its lamps.
    k.add(new THREE.SphereGeometry(1, 20, 14), red, 'gloss', [5.0, 4.75, 0], [0, 0, -.1], [1.35, 1.05, 1.5]).add(new THREE.CylinderGeometry(.62, .92, 1.35, 18).rotateZ(-Math.PI / 2), red, 'gloss', [6.25, 4.45, 0], [0, 0, -.12]).add(new THREE.CylinderGeometry(.72, .72, .24, 18).rotateZ(-Math.PI / 2), CHROME, 'chrome', [6.95, 4.36, 0], [0, 0, -.12]).add(new THREE.CylinderGeometry(.6, .6, .1, 18).rotateZ(-Math.PI / 2), '#c98a84', 'skin', [7.08, 4.35, 0], [0, 0, -.12]);
    k.pair(s => {
      k.add(new THREE.SphereGeometry(.15, 10, 8), dark, 'cloth', [7.12, 4.36, s * .24], [0, 0, 0], [.5, 1.25, .8]);
      k.tube([[6.0, 3.86, s * .7], [6.65, 3.72, s * 1.05], [7.15, 4.15, s * 1.25], [7.2, 4.95, s * 1.2]], .17, '#fff0cf', 'gloss', 8, 16).add(new THREE.ConeGeometry(.17, .5, 8), '#fff0cf', 'gloss', [7.17, 5.18, s * 1.18], [0, 0, .06]);
      k.add(new THREE.SphereGeometry(.3, 12, 9), '#ffdf7a', 'glow', [5.86, 5.22, s * .74], [0, 0, 0], [.8, .7, .8]).add(new THREE.CapsuleGeometry(.17, .7, 4, 8).rotateX(Math.PI / 2), dark, 'gloss', [5.86, 5.52, s * .72], [s * .5, 0, 0]);
      k.add(new THREE.ConeGeometry(.42, 1.15, 10), red, 'gloss', [4.55, 5.95, s * 1.05], [s * .55, 0, .35], [1, 1, .5]).add(new THREE.ConeGeometry(.26, .8, 8), '#c98a84', 'skin', [4.72, 5.93, s * 1.1], [s * .55, 0, .35], [1, 1, .5]);
    });
    k.add(new THREE.BoxGeometry(.5, .7, 3.9), IRON, 'steel', [5.6, 3.72, 0]); for (let i = -3; i <= 3; i++) k.add(new THREE.ConeGeometry(.17, .7, 7).rotateZ(-Math.PI / 2), CHROME, 'chrome', [6.1, 3.7, i * .55]);
    return k;
  },
};

/** The gang's colours, streaming from the Hog's mast. (null with no page to draw on) */
function warFlag(): THREE.Mesh | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 384; c.height = 256; const g = c.getContext('2d')!, W = 384, H = 256;
  g.fillStyle = '#17141c'; g.beginPath(); g.moveTo(W, 0); g.lineTo(26, 8); for (let i = 0; i <= 10; i++) g.lineTo(i % 2 ? 34 + (i * 37) % 23 : 2 + (i * 53) % 17, 8 + i * 24); g.lineTo(W, H); g.fill();
  g.fillStyle = '#b3202a'; g.fillRect(40, 18, W - 40, 9); g.fillRect(40, H - 27, W - 40, 9);
  // A koala's skull over two crossed con rods.
  const x = 205, y = 122, bone = '#efe6d2'; g.strokeStyle = bone; g.lineCap = 'round'; g.lineWidth = 17; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x - 88 * s, y + 74); g.lineTo(x + 88 * s, y - 34); g.stroke(); for (const e of [-1, 1]) { g.fillStyle = bone; g.beginPath(); g.arc(x + 90 * s * e, y + 20 - 55 * e, 17, 0, 7); g.fill(); g.fillStyle = '#17141c'; g.beginPath(); g.arc(x + 90 * s * e, y + 20 - 55 * e, 7, 0, 7); g.fill(); } }
  const disc = (X: number, Y: number, a: number, b: number, color: string): void => { g.fillStyle = color; g.beginPath(); g.ellipse(X, Y, a, b, 0, 0, 7); g.fill(); };
  for (const s of [-1, 1]) { disc(x + s * 62, y - 48, 34, 34, '#17141c'); disc(x + s * 62, y - 48, 29, 29, bone); disc(x + s * 62, y - 48, 15, 15, '#17141c'); } disc(x, y, 72, 62, '#17141c'); disc(x, y, 66, 57, bone); for (const s of [-1, 1]) disc(x + s * 29, y - 8, 17, 15, '#17141c'); disc(x, y + 14, 12, 21, '#17141c'); for (let i = -2; i <= 2; i++) { g.fillStyle = bone; g.fillRect(x + i * 15 - 6, y + 50, 12, 20); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.7, 16, 6).translate(-2.1, 0, 0), new THREE.MeshStandardMaterial({ map, alphaTest: .5, side: THREE.DoubleSide, roughness: .95 })); mesh.position.set(4.22, 10.2, -1.95); mesh.castShadow = true; mesh.name = 'Utu flag'; mesh.frustumCulled = false; return mesh;
}
function wave(g: THREE.BufferGeometry, t: number): void {
  const a = g.getAttribute('position') as THREE.BufferAttribute; for (let i = 0; i < a.count; i++) { const col = i % 17, u = 1 - col / 16, y = (3 - Math.floor(i / 17)) * .45, w = Math.sin(t - u * 6.5 + y * .35); a.setXYZ(i, -u * 4.2 * (1 - .04 * w), y - u * u * .35 + u * .16 * Math.sin(t * .7 - u * 4), u * .55 * w); }
  a.needsUpdate = true; g.computeVertexNormals();
}

/** A motorbike (or the Hog): placed each step, drawn between steps. */
export class UtuBike {
  readonly root = new THREE.Group();
  readonly plan: BikePlan;
  /** Level space: the ground under its middle; its heading (0 faces east), wheelie (+ nose up) and lean (+ away from the lens). */
  readonly at = new THREE.Vector3();
  heading = 0; pitch = 0; roll = 0;
  /** 0..1: how far its near wheels are faded out, so what is between them can be seen. */
  ghost = 0;
  /** How many of its axles have been bent: the front wheels wobble, then the back ones too. */
  lame = 0;
  readonly material: UtuMaterial = utuMaterial();
  private readonly faded: UtuMaterial | null = null;
  /** Every coat of paint on it. */
  get coats(): readonly UtuMaterial[] { return this.faded ? [this.material, this.faded] : [this.material]; }
  private readonly flag: THREE.Mesh | null = null;
  private readonly sill: HotSill | null = null;
  /** The Hog: how hot the pipe along the bottom of it is. */
  set sizzle(k: number) { if (this.sill) this.sill.heat = k; }
  get sizzle(): number { return this.sill?.heat ?? 0; }
  private readonly prev = { p: new THREE.Vector3(), h: 0, t: 0, r: 0 };
  private readonly now = { p: new THREE.Vector3(), h: 0, t: 0, r: 0 };
  private readonly wheels: THREE.Object3D[] = [];
  private spin = 0; private spinPrev = 0; private blown = 0;
  readonly matrix = new THREE.Matrix4();

  constructor(readonly kind: BikeKind) {
    const p = this.plan = BIKE_PLANS[kind];
    this.root.name = `${kind} bike`;
    this.root.add(utuMesh(FRAME[kind](), this.material, `${kind} frame`));
    // (the Hog's near wheels fade while it is over the slab, and the legs they hang on: a material of their own, always
    // ready to be seen through)
    if (p.track) this.faded = utuMaterial({ transparent: true });
    if (kind === 'hog') {
      this.flag = warFlag(); if (this.flag) this.root.add(this.flag);
      this.root.add(utuMesh(legs(new UtuKit(), 1), this.faded!, 'hog legs'));
      this.sill = new HotSill(p.belly + .02, 5.05, 2.24); this.root.add(this.sill.group);
    }
    const rear = WHEEL[kind]().build();
    for (const x of [p.front, p.rear]) for (const z of p.track ? [-p.track, p.track] : [0]) {
      const wheel = new THREE.Mesh(rear, z > 0 && this.faded ? this.faded : this.material);
      wheel.castShadow = wheel.receiveShadow = true; wheel.position.set(x, p.wheel, z); if (z < 0) wheel.rotation.y = Math.PI;
      this.root.add(wheel); this.wheels.push(wheel);
    }
  }

  /** A point of the bike's own frame in level space, as of this step. */
  point(p: readonly [number, number, number], out: THREE.Vector3, mirror = 1): THREE.Vector3 {
    return out.set(p[0], p[1], p[2] * mirror).applyMatrix4(this.matrix);
  }

  snap(): void { this.update(0, 0); this.keep(this.prev); this.spinPrev = this.spin; }
  private keep(to: { p: THREE.Vector3; h: number; t: number; r: number }): void { to.p.copy(this.now.p); to.h = this.now.h; to.t = this.now.t; to.r = this.now.r; }

  /** `speed`: the road's, under its wheels. */
  update(dt: number, speed: number): void {
    this.keep(this.prev); this.spinPrev = this.spin;
    this.now.p.copy(this.at); this.now.h = this.heading; this.now.t = this.pitch; this.now.r = this.roll;
    this.spin -= speed / this.plan.wheel * dt; this.blown += dt * (2 + Math.abs(speed) * .4);
    this.compose(this.now.p, this.now.h, this.now.t, this.now.r, this.matrix);
  }
  private compose(p: THREE.Vector3, h: number, t: number, r: number, out: THREE.Matrix4): void {
    // (a wheelie turns about the wheel that stays down)
    const pivot = t >= 0 ? this.plan.rear : this.plan.front;
    _q.setFromEuler(_e.set(r, h, t, 'YZX'));
    _v.set(pivot, 0, 0).applyQuaternion(_q);
    _u.set(pivot * Math.cos(h), 0, -pivot * Math.sin(h)).add(p).sub(_v);
    out.compose(_u, _q, _one);
  }

  present(alpha: number): void {
    const a = clamp(alpha, 0, 1), A = this.prev, B = this.now;
    _p.lerpVectors(A.p, B.p, a);
    this.compose(_p, lerp(A.h, B.h, a), lerp(A.t, B.t, a), lerp(A.r, B.r, a), _m);
    _m.decompose(this.root.position, this.root.quaternion, this.root.scale);
    for (const [i, w] of this.wheels.entries()) {
      const far = this.plan.track > 0 && i % 2 === 0, turn = lerp(this.spinPrev, this.spin, a) * (far ? -1 : 1), bent = this.lame > (i >> 1) && this.plan.track > 0 ? .13 : 0;
      w.rotation.set(bent * Math.cos(turn + i), (far ? Math.PI : 0) + bent * Math.sin(turn + i), turn);
    }
    if (this.flag) wave(this.flag.geometry, this.blown);
    if (this.faded) { this.faded.opacity = 1 - .82 * this.ghost; this.faded.depthWrite = this.ghost < .5; }
    this.sill?.present();
  }

  dispose(): void { this.root.removeFromParent(); this.root.traverse(o => (o as THREE.Mesh).geometry?.dispose()); this.sill?.dispose(); if (this.flag) { const m = this.flag.material as THREE.MeshStandardMaterial; m.map?.dispose(); m.dispose(); } this.material.dispose(); this.faded?.dispose(); }
}
const _v = new THREE.Vector3(), _u = new THREE.Vector3(), _p = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1);
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4();

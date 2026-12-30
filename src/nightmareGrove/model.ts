import * as THREE from 'three';
import { lerp, smooth } from '../boss/gorgonKit';
import { lampLit, type GroveLight } from './lamplight';

export { Dice, Kit, blockGeometry, clamp, lerp, smooth } from '../boss/gorgonKit';

/** NIGHTMARE GROVE, made of code: no picture and no model file is read for any of it. Each piece is a merged solid with
 * its colours in its corners, in metres, standing on y = 0 at the middle of its foot, its face toward +Z (where the
 * camera comes from). Colours are given in sRGB and kept linear, as THREE.Color does it.
 *
 * The place has no name. An old road runs through the jungle to a town that everybody left many years ago; it is warm and wet, and it
 * could be anywhere. What people made there rots, rusts, leans and is grown over. Colours are those of daylight, and of what is left
 * of paint when nobody has renewed it: what makes the picture dark is that there is no light but that of fires and lamps (lamplight.ts). Red belongs
 * to TNT and a green glow to Nitro: nothing else here may wear them. */
export const INK = {
  // ground
  mud: '#59452f', mudDark: '#2b2017', laterite: '#94552f', lateriteDark: '#5a3320', dust: '#a08a64', scorch: '#141110', ash: '#837f7c', litter: '#6d5228',
  // growing things
  leaf: '#4b8a2c', leafLight: '#86b43c', leafDark: '#24552a', leafBlue: '#2f6a4a', leafDry: '#a8843c', leafDead: '#6b4a26', bamboo: '#8fa044', bambooDry: '#bd9a55', bambooDark: '#55642e',
  moss: '#5b7a35', bark: '#66503b', barkDark: '#3a2d21', barkPale: '#97815f', root: '#7d654a', flower: '#d98aa8',
  // cloth, rope, wood and iron: the road, and whoever has mined it
  olive: '#666b3c', oliveDark: '#41462a', olivePale: '#8c9060', canvas: '#9a9166', canvasDark: '#6c6546', sack: '#ab9767', sackDark: '#7f6e4c', rope: '#bda06c', cloth: '#e9dfc6', clothShade: '#c2b595',
  timber: '#8f6c45', timberPale: '#bb9563', timberDark: '#533d28', iron: '#61676b', ironPale: '#989fa3', ironDark: '#33383b', rust: '#8f4d2a', brass: '#b8933f', bone: '#ddd3bd', chalk: '#f4ead0',
  // the shacks and the town, as they once were (`faded` in town.ts says what is left of it)
  straw: '#d8b45c', strawDark: '#9c7a38', thatchDark: '#6b5229', clay: '#a4603a', clayDark: '#6d3d26', stone: '#a5a192', stoneDark: '#6b685d',
  ochre: '#cf9f4c', cream: '#ddd0a8', plasterGreen: '#93b39c', plasterBlue: '#8ea9b4', plasterRose: '#c8957f', damp: '#5e5a48', shutterGreen: '#3f6650', shutterBlue: '#41637c', shutterBrown: '#6d4a30',
  tile: '#a8583a', tileDark: '#6b3525', concrete: '#969287', asphalt: '#2f3032', kerb: '#aca897', chrome: '#c4c9cc', rubber: '#1f1f20', glass: '#1a2529',
  // light: for `glow`, drawn as it is
  flame: '#ffb04a', ember: '#ff7a2a', bulb: '#ffdf9e', window: '#e8a24a', amber: '#ffb52e', pale: '#eaf4e4',
  // explosives
  tnt: '#cf3a22', tntDark: '#8e2417', tntCap: '#a82d18', strap: '#b18b52', nitro: '#63d23a', nitroDark: '#2f8a2c', nitroCap: '#a4f06a', hazard: '#e9b41f', hazardInk: '#20262a',
} as const;

export interface GroveModel {
  /** What is solid: position, normal, colour (linear). Closed, its faces outward: it is drawn from one side. */
  geometry?: THREE.BufferGeometry;
  /** What is thin (leaves, cloth, nets): position, normal, colour, and `aSway`, metres that each corner stirs in the air. One
   * sheet of triangles is enough: it is drawn from both sides, and firelight shines through it. */
  leaf?: THREE.BufferGeometry;
  /** What has a light of its own (a lamp's glass, a tube, embers): position, normal, colour. Drawn as it is, from both sides. */
  glow?: THREE.BufferGeometry;
  /** The light it throws about it: where the lamp is in the piece's own metres, its colour, and how strong (a torch of the
   * Fire Lab has 7; a hurricane lantern 3; a candle .8). `reach` is where nothing is left of it (default 21 m). */
  lamps?: readonly GroveLamp[];
}
export interface GroveLamp { at: readonly [number, number, number]; colour: string; power: number; reach?: number; /** false: light that is seen on things only; no lamp stands there, and no wet ground gives it back. */ seen?: boolean }
export interface GroveModelSpec {
  /** Name in the editor's list. */
  label: string;
  /** How many shapes there are of it (a placement's `vr` picks one, and wraps). */
  variants: number;
  /** Across, up, along, of variant 0: metres, for the editor's box and for culling. */
  size: readonly [number, number, number];
  build(variant: number): GroveModel;
  /** Small things on the ground throw no shadow: it would only be noise under the player's feet. */
  castShadow?: boolean;
}

/** Smooth value noise in two and three dimensions, -1..1, the same on every machine. */
export function noise3(x: number, y: number, z = 0): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), u = fade(x - xi), v = fade(y - yi), w = fade(z - zi);
  const at = (a: number, b: number, c: number): number => {
    let n = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 2147483647 - 1274126177);
    n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 2147483648 - 1;
  };
  return lerp(
    lerp(lerp(at(xi, yi, zi), at(xi + 1, yi, zi), u), lerp(at(xi, yi + 1, zi), at(xi + 1, yi + 1, zi), u), v),
    lerp(lerp(at(xi, yi, zi + 1), at(xi + 1, yi, zi + 1), u), lerp(at(xi, yi + 1, zi + 1), at(xi + 1, yi + 1, zi + 1), u), v), w);
}
const fade = (t: number): number => t * t * t * (t * (6 * t - 15) + 10);
/** Four octaves of it. */
export function fbm(x: number, y: number, z = 0): number {
  return .53 * noise3(x, y, z) + .27 * noise3(x * 2.03 + 11, y * 2.03 + 7, z * 2.03) + .13 * noise3(x * 4.1 + 3, y * 4.1 + 19, z * 4.1) + .07 * noise3(x * 8.2, y * 8.2 + 5, z * 8.2);
}

/** Darkens a colour toward the foot of what it is painted on, where things meet the ground: `reach` metres up, by up to `by`. */
export function contact(c: THREE.Color, height: number, reach = .8, by = .5): void { c.multiplyScalar(1 - by * (1 - smooth(height / reach))); }

export interface SweepRing { at: THREE.Vector3; radius: number }
/** A limb swept along a line of rings: smooth sides, `sides` round. `lobe(t, w)` pushes its skin in and out (1 = as given) and
 * `paint(p, t, w, c)` colours it. The ends are closed with a low cone. For trunks, roots, branches, horns and rope. */
export function sweep(rings: readonly SweepRing[], sides: number, color: THREE.ColorRepresentation,
  lobe: (t: number, w: number) => number = () => 1, paint?: (p: THREE.Vector3, t: number, w: number, c: THREE.Color) => void): THREE.BufferGeometry {
  const n = rings.length, position: number[] = [], colors: number[] = [], index: number[] = [];
  const tangent = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color(), base = new THREE.Color(color);
  // One frame carried along the line, turned as little as it must be: no twist at a bend.
  tangent.subVectors(rings[1].at, rings[0].at).normalize();
  side.set(Math.abs(tangent.y) > .9 ? 1 : 0, Math.abs(tangent.y) > .9 ? 0 : 1, 0).cross(tangent).normalize();
  for (let i = 0; i < n; i++) {
    tangent.subVectors(rings[Math.min(n - 1, i + 1)].at, rings[Math.max(0, i - 1)].at).normalize();
    side.addScaledVector(tangent, -side.dot(tangent)).normalize(); up.crossVectors(tangent, side);
    const t = i / (n - 1);
    for (let j = 0; j < sides; j++) {
      const w = j / sides * Math.PI * 2, r = rings[i].radius * lobe(t, w);
      p.copy(rings[i].at).addScaledVector(side, Math.cos(w) * r).addScaledVector(up, Math.sin(w) * r);
      c.copy(base); paint?.(p, t, w, c);
      position.push(p.x, p.y, p.z); colors.push(c.r, c.g, c.b);
      if (i < n - 1) { const a = i * sides + j, b = i * sides + (j + 1) % sides; index.push(a, b, a + sides, b, b + sides, a + sides); }
    }
  }
  for (const end of [0, n - 1]) {
    const at = position.length / 3, out = tangent.subVectors(rings[end].at, rings[end ? n - 2 : 1].at).normalize().multiplyScalar(rings[end].radius * .35);
    p.copy(rings[end].at).add(out); c.copy(base); paint?.(p, end ? 1 : 0, 0, c);
    position.push(p.x, p.y, p.z); colors.push(c.r, c.g, c.b);
    for (let j = 0; j < sides; j++) { const a = end * sides + j, b = end * sides + (j + 1) % sides; index.push(...(end ? [a, b, at] : [b, a, at])); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(index); g.computeVertexNormals();
  return g;
}

/** Puts solids that already carry normals and colours together (an index is spread out). The parts are disposed. */
export function join(parts: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = parts.map(part => part.index ? part.toNonIndexed() : part), total = flat.reduce((sum, part) => sum + part.getAttribute('position').count, 0);
  const g = new THREE.BufferGeometry();
  // (`aSway` comes along if any part has it)
  if (flat.some(part => part.hasAttribute('aSway'))) {
    const data = new Float32Array(total); let to = 0;
    for (const part of flat) { const from = part.getAttribute('aSway'); if (from) data.set(from.array as Float32Array, to); to += part.getAttribute('position').count; }
    g.setAttribute('aSway', new THREE.BufferAttribute(data, 1));
  }
  for (const name of ['position', 'normal', 'color'] as const) {
    const data = new Float32Array(total * 3); let to = 0;
    for (const part of flat) { const from = part.getAttribute(name); if (from) data.set(from.array as Float32Array, to); to += part.getAttribute('position').count * 3; }
    g.setAttribute(name, new THREE.BufferAttribute(data, 3));
  }
  for (const part of new Set([...parts, ...flat])) part.dispose();
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}
/** How much each corner of something thin stirs: `at` answers in metres, for a leaf's tip .05 to .12, nothing at its foot. */
export function sway(g: THREE.BufferGeometry, at: (p: THREE.Vector3) => number): THREE.BufferGeometry {
  const p = g.getAttribute('position'), data = new Float32Array(p.count), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) data[i] = at(v.fromBufferAttribute(p as THREE.BufferAttribute, i));
  g.setAttribute('aSway', new THREE.BufferAttribute(data, 1));
  return g;
}
/** Moves a finished solid; returns it. */
export function put(g: THREE.BufferGeometry, x = 0, y = 0, z = 0, ry = 0, scale: number | readonly [number, number, number] = 1, rx = 0, rz = 0): THREE.BufferGeometry {
  const s = typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale);
  return g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), s));
}

/** One material for everything lit: corner colours, the light of the grove, and a slow stir for what has `aSway`. */
export function groveMaterial(clock: { value: number }, light: GroveLight, leaf = false): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: leaf ? THREE.DoubleSide : THREE.FrontSide });
  material.name = 'Nightmare Grove · painted corners';
  if (leaf) material.defines = { GROVE_LEAF: '' };
  material.onBeforeCompile = shader => {
    lampLit(shader, light);
    if (!leaf) return;
    shader.uniforms.groveClock = clock;
    shader.vertexShader = `uniform float groveClock; attribute float aSway;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      {
        vec3 grovePlace = vec3(0.0);
        #ifdef USE_INSTANCING
        grovePlace = instanceMatrix[3].xyz;
        #endif
        float beat = groveClock * 1.35 + grovePlace.x * .37 + grovePlace.z * .23;
        transformed.x += aSway * (sin(beat) * .7 + sin(beat * 2.3 + position.y * 1.7) * .3);
        transformed.z += aSway * (cos(beat * .81 + 1.3) * .5 + sin(beat * 2.9 + position.x * 2.1) * .2);
      }`);
  };
  material.customProgramCacheKey = () => `nightmare-grove-v2:${leaf}`;
  return material;
}

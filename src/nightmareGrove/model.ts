import * as THREE from 'three';
import { lerp, smooth } from '../boss/gorgonKit';

export { Dice, Kit, blockGeometry, clamp, lerp, smooth } from '../boss/gorgonKit';

/** NIGHTMARE GROVE, made of code: no picture and no model file is read for any of it. Each piece is a merged solid with
 * its colours in its corners, in metres, standing on y = 0 at the middle of its foot, its face toward +Z (where the
 * camera comes from). Colours are given in sRGB and kept linear, as THREE.Color does it.
 *
 * Three bands of value hold everywhere: the ground one walks on is the lightest thing, what stands beside it is
 * middling and cool, the wood behind is dark. Red belongs to TNT, green light to Nitro, orange to fire: nothing else
 * here may wear them. */
export const INK = {
  // ground
  path: '#a2947a', pathWarm: '#b3a07c', kerb: '#cfc7b2', dug: '#6a4a35', dugDark: '#472f22', mound: '#5a3a28', scorch: '#1a1312', ash: '#8b8790',
  // growing things
  moss: '#5d7b46', mossDark: '#38543a', mossBlue: '#3d6257', fern: '#4f7a52', leaf: '#2c5249', leafViolet: '#54466f', grass: '#6b8453', dry: '#8f8460',
  cap: '#8f86d8', capPale: '#d9d4f4', stem: '#cfc6b4',
  // wood that stands and wood that fell
  bark: '#54475a', barkDark: '#2d2635', barkPale: '#8b7a86', heart: '#b08f6c', bone: '#ddd3bd',
  // what the sappers left
  canvas: '#ece2ca', canvasShade: '#c9bb99', sack: '#a99468', sackDark: '#7f6d4b', rope: '#bfa06a', timber: '#80603f', timberPale: '#a98459', timberDark: '#503b2a',
  iron: '#4a525e', ironPale: '#7d8794', brass: '#b08c45', cloth: '#4d5a6b', chalk: '#f4ead0',
  // explosives
  tnt: '#cf3a22', tntDark: '#8e2417', tntCap: '#a82d18', strap: '#b18b52', nitro: '#63d23a', nitroDark: '#2f8a2c', nitroCap: '#a4f06a', hazard: '#e9b41f', hazardInk: '#20262a',
  // night
  fog: '#1b2a47', zenith: '#070d22', moon: '#eef1e4', eye: '#cfe4ff',
} as const;

export interface GroveModel {
  /** position, normal, colour (linear). Drawn with groveMaterial(). */
  geometry: THREE.BufferGeometry;
  /** Parts with a light of their own (eyes, caps, embers of paint): position, normal, colour. Drawn unlit. */
  glow?: THREE.BufferGeometry;
}
export interface GroveModelSpec {
  /** Name in the editor's list. */
  label: string;
  /** How many shapes there are of it (a placement's `vr` picks one, and wraps). */
  variants: number;
  /** Across, up, along, of variant 0: metres, for the editor's box and for culling. */
  size: readonly [number, number, number];
  build(variant: number): GroveModel;
  /** Stirs in the air: the higher a corner stands over the foot, the more. Leaves, cloth, rope; not timber or stone. */
  sway?: number;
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
  for (const name of ['position', 'normal', 'color'] as const) {
    const data = new Float32Array(total * 3); let to = 0;
    for (const part of flat) { const from = part.getAttribute(name); if (from) data.set(from.array as Float32Array, to); to += part.getAttribute('position').count * 3; }
    g.setAttribute(name, new THREE.BufferAttribute(data, 3));
  }
  for (const part of new Set([...parts, ...flat])) part.dispose();
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}
/** Moves a finished solid; returns it. */
export function put(g: THREE.BufferGeometry, x = 0, y = 0, z = 0, ry = 0, scale: number | readonly [number, number, number] = 1, rx = 0, rz = 0): THREE.BufferGeometry {
  const s = typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale);
  return g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), s));
}

const RIM = new THREE.Color('#9fc4ff').multiplyScalar(.24);
/** One material for everything lit: corner colours, a thin cold edge of moonlight on what turns away from the eye, and a
 * slow stir for what has `aSway`. The level's own lights do the rest. */
export function groveMaterial(clock: { value: number }): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.name = 'Nightmare Grove · painted corners';
  material.onBeforeCompile = shader => {
    shader.uniforms.groveClock = clock; shader.uniforms.groveRim = { value: RIM };
    shader.vertexShader = `uniform float groveClock; attribute float aSway;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef GROVE_SWAY
      {
        vec3 grovePlace = vec3(0.0);
        #ifdef USE_INSTANCING
        grovePlace = instanceMatrix[3].xyz;
        #endif
        float beat = groveClock * 1.35 + grovePlace.x * .37 + grovePlace.z * .23;
        transformed.x += aSway * (sin(beat) * .7 + sin(beat * 2.3 + position.y * 1.7) * .3);
        transformed.z += aSway * (cos(beat * .81 + 1.3) * .5 + sin(beat * 2.9 + position.x * 2.1) * .2);
      }
      #endif`);
    shader.fragmentShader = `uniform vec3 groveRim;\n${shader.fragmentShader}`.replace('#include <opaque_fragment>', `
      float groveEdge = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
      outgoingLight += groveRim * groveEdge * (.3 + .7 * saturate(normal.y * .7 + .35));
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `nightmare-grove-v1:${'GROVE_SWAY' in (material.defines ?? {})}`;
  return material;
}

import * as THREE from 'three';
import { inkDeclared, inkLaid, type ArtUniforms } from './utuInk';

// ONE COAT OF PAINT for the Utu Boys, their bikes, the slab and everything else on that road. The colour is in the
// points: rgb the colour, with the light in the creases already in it; alpha says how the surface takes light. So each
// thing is one mesh and one draw, whatever it is made of.

/** Alpha: nothing is a light of its own, under .3 is metal (and how rough a metal), the rest is roughness. */
export const SURFACE = { glow: 0, chrome: .06, steel: .2, gloss: .42, leather: .62, skin: .8, cloth: .95, fur: 1 } as const;
export type Surface = keyof typeof SURFACE;

/** The light that catches every edge: its colour (dark for none), and how much of it comes from above. Set by the
 * fight's light; shared by all of them. */
export const utuRim = { value: new THREE.Color('#ffb98a').multiplyScalar(.55) };
/** The colour of the dust that hangs over the road. */
export const utuDust = { value: new THREE.Color('#b98f8f') };

let sheen: THREE.DataTexture | null = null;
/** What chrome sees: a pale sky, a hard bright horizon and dark ground. */
function chromeSky(): THREE.DataTexture {
  if (sheen) return sheen;
  const w = 64, h = 32, data = new Uint8Array(w * h * 4), c = new THREE.Color(), sky = new THREE.Color('#dfe6f4'), high = new THREE.Color('#6f7fa6'), line = new THREE.Color('#fff4df'), ground = new THREE.Color('#3b2a2c');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = (y + .5) / h * 2 - 1; // -1 the ground, 1 the zenith
    if (v < -.04) c.copy(ground).lerp(_black, Math.min(1, -v * .8)); else if (v < .1) c.copy(line); else c.copy(sky).lerp(high, Math.min(1, v * 1.2));
    const k = (y * w + x) * 4; c.convertLinearToSRGB();
    data[k] = c.r * 255; data[k + 1] = c.g * 255; data[k + 2] = c.b * 255; data[k + 3] = 255;
  }
  sheen = new THREE.DataTexture(data, w, h);
  sheen.mapping = THREE.EquirectangularReflectionMapping; sheen.colorSpace = THREE.SRGBColorSpace; sheen.minFilter = sheen.magFilter = THREE.LinearFilter; sheen.needsUpdate = true;
  return sheen;
}
const _black = new THREE.Color('#0d0a10');

export type UtuMaterial = THREE.MeshStandardMaterial & {
  /** A whole body lit up for a moment: rgb, and how much of it (w). */
  flash: THREE.Vector4;
  /** The air between it and the lens: rgb, and how much of it (w). What stands back from the slab is seen through it. */
  haze: THREE.Vector4;
  /** The road's dust in front of it: how thick it is on the ground, and the heights it thins out between. */
  dust: THREE.Vector3;
  /** How fur lies on this body at rest: past x, within z of the height y, it runs along the arm; w is the size of a tuft. */
  lie: THREE.Vector4;
  /** The drawings laid on this body, if there are any (see utuInk.ts). */
  art: ArtUniforms | null;
};

export function utuMaterial(options: THREE.MeshStandardMaterialParameters = {}, art: ArtUniforms | null = null): UtuMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMap: chromeSky(), envMapIntensity: 1, ...options }) as UtuMaterial;
  m.flash = new THREE.Vector4(1, 1, 1, 0);
  m.haze = new THREE.Vector4(1, 1, 1, 0);
  m.dust = new THREE.Vector3(0, -1.7, 5);
  m.lie = new THREE.Vector4(0, 0, 1e3, 1);
  m.art = art; if (art) m.defines = { ...m.defines, UTU_ART: '' };
  m.onBeforeCompile = shader => {
    shader.uniforms.utuRim = utuRim; shader.uniforms.utuFlash = { value: m.flash }; shader.uniforms.utuLie = { value: m.lie }; shader.uniforms.utuHaze = { value: m.haze }; shader.uniforms.utuDust = utuDust; shader.uniforms.utuLow = { value: m.dust }; if (m.art) Object.assign(shader.uniforms, m.art);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; varying float vHigh;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvHigh = (modelMatrix * vec4(transformed, 1.)).y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec3 utuRim; uniform vec4 utuFlash; uniform vec4 utuLie; uniform vec4 utuHaze; uniform vec3 utuDust; uniform vec3 utuLow; varying vec3 vRest; varying float vHigh;${inkDeclared}
float utuHash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float utuNoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(utuHash(i), utuHash(i + vec3(1., 0., 0.)), f.x), mix(utuHash(i + vec3(0., 1., 0.)), utuHash(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(utuHash(i + vec3(0., 0., 1.)), utuHash(i + vec3(1., 0., 1.)), f.x), mix(utuHash(i + vec3(0., 1., 1.)), utuHash(i + vec3(1.)), f.x), f.y), f.z); }`)
      // The grain close up: fur lies down the body and out along the arms; cloth and leather are worn.
      .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.a = opacity;
{ vec3 q = vRest / utuLie.w; float g = 1.;
  if (vColor.a > .985) { bool out_ = abs(vRest.x) > utuLie.x && abs(vRest.y - utuLie.y) < utuLie.z; vec3 l = out_ ? vec3(q.x * 2.2, q.yz * 9.) : vec3(q.x * 9., q.y * 2.2, q.z * 9.); float a = utuNoise(l), b = utuNoise(l * 2.3 + 7.); g = .72 + .4 * a + .26 * b * b; }
  else if (vColor.a > .3 && vColor.a < .99) g = .88 + .24 * utuNoise(q * 7.) * (.6 + .4 * utuNoise(q * 23.));
  diffuseColor.rgb *= g;${inkLaid}
}`)
      .replace('#include <roughnessmap_fragment>', 'float utuGlow = 1. - step(.03, vColor.a), utuMetal = step(vColor.a, .3) * (1. - utuGlow); float roughnessFactor = utuMetal > .5 ? .1 + vColor.a * 1.4 : max(.12, (vColor.a - .3) / .7);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = utuMetal * .9;')
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n#if defined(USE_ENVMAP) && defined(STANDARD)\niblIrradiance = vec3(0.); radiance *= .1 + .9 * utuMetal;\n#endif')
      .replace('#include <opaque_fragment>', `float utuEdge = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.);
outgoingLight += utuRim * utuEdge * (.35 + .65 * saturate(normal.y * .8 + .3));
outgoingLight = mix(outgoingLight, vColor.rgb * 1.5, utuGlow);
outgoingLight = mix(outgoingLight, utuHaze.rgb, utuHaze.w);
outgoingLight = mix(outgoingLight, utuDust, utuLow.x * (1. - smoothstep(utuLow.y, utuLow.z, vHigh)));
outgoingLight = mix(outgoingLight, utuFlash.rgb, utuFlash.w);
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'utu-paint';
  return m;
}

export type V3 = readonly [number, number, number];
/** A colour, or one for every point. */
export type Paint = THREE.ColorRepresentation | ((x: number, y: number, z: number, out: THREE.Color) => void);

/** Hard things put together from simple solids, each with its own colour and surface, into one mesh. */
export class UtuKit {
  private readonly parts: THREE.BufferGeometry[] = [];
  /** Lit from above, a little: undersides are darker than tops. */
  shade = .3;

  add(g: THREE.BufferGeometry, color: Paint, surface: Surface, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0], scale: V3 | number = 1): this {
    const s = typeof scale === 'number' ? [scale, scale, scale] : scale;
    const geometry = g.index ? g.toNonIndexed() : g.clone(); g.dispose();
    for (const name of Object.keys(geometry.attributes)) if (name !== 'position' && name !== 'normal') geometry.deleteAttribute(name);
    geometry.applyMatrix4(_m.compose(_p.set(at[0], at[1], at[2]), _q.setFromEuler(_e.set(turn[0], turn[1], turn[2])), _s.set(s[0], s[1], s[2])));
    if (s[0] * s[1] * s[2] < 0) flip(geometry);
    const p = geometry.getAttribute('position'), n = geometry.getAttribute('normal'), c = new Float32Array(p.count * 4), a = SURFACE[surface];
    for (let i = 0; i < p.count; i++) {
      if (typeof color === 'function') color(p.getX(i), p.getY(i), p.getZ(i), _c); else _c.set(color);
      const k = 1 - this.shade * (.5 - .5 * n.getY(i));
      c[i * 4] = _c.r * k; c[i * 4 + 1] = _c.g * k; c[i * 4 + 2] = _c.b * k; c[i * 4 + 3] = a;
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(c, 4));
    this.parts.push(geometry);
    return this;
  }
  /** The same on both sides (z mirrored: `make` gets +1 for the lens's side, then -1). */
  pair(make: (s: number) => void): this { make(1); make(-1); return this; }
  /** A straight bar from a to b, tapering from r to r1. */
  rod(a: V3, b: V3, r: number, color: Paint, surface: Surface, r1 = r, sides = 8): this {
    _a.set(...a); _b.set(...b).sub(_a); const l = _b.length();
    const g = new THREE.CylinderGeometry(r1, r, l, sides); g.translate(0, l / 2, 0); g.applyQuaternion(_q.setFromUnitVectors(_up, _b.divideScalar(l))); g.translate(a[0], a[1], a[2]);
    return this.add(g, color, surface);
  }
  /** A bent pipe through some points. */
  tube(points: readonly V3[], r: number, color: Paint, surface: Surface, sides = 8, steps = points.length * 5): this {
    return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, 'centripetal'), steps, r, sides), color, surface);
  }
  /** Something turned on Z: a wheel, a lamp, a drum. `profile`: radius, z. */
  turned(profile: readonly (readonly [number, number])[], color: Paint, surface: Surface, at: V3 = [0, 0, 0], sides = 28): this {
    return this.add(new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), sides).rotateX(Math.PI / 2), color, surface, at);
  }

  build(): THREE.BufferGeometry {
    let count = 0; for (const g of this.parts) count += g.getAttribute('position').count;
    const out = new THREE.BufferGeometry(), P = new Float32Array(count * 3), N = new Float32Array(count * 3), C = new Float32Array(count * 4);
    let o = 0;
    for (const g of this.parts) { P.set(g.getAttribute('position').array, o * 3); N.set(g.getAttribute('normal').array, o * 3); C.set(g.getAttribute('color').array, o * 4); o += g.getAttribute('position').count; g.dispose(); }
    this.parts.length = 0;
    out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setAttribute('color', new THREE.BufferAttribute(C, 4));
    out.computeBoundingSphere(); out.computeBoundingBox();
    return out;
  }
}
function flip(g: THREE.BufferGeometry): void {
  for (const name of ['position', 'normal', 'color']) { const a = g.getAttribute(name) as THREE.BufferAttribute | undefined; if (!a) continue; for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) { const x = a.array[(i + 1) * a.itemSize + k]; a.array[(i + 1) * a.itemSize + k] = a.array[(i + 2) * a.itemSize + k]; a.array[(i + 2) * a.itemSize + k] = x; } }
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _c = new THREE.Color();

/** One mesh of it, casting and catching shadows. */
export function utuMesh(kit: UtuKit, material: THREE.Material, name = ''): THREE.Mesh {
  const mesh = new THREE.Mesh(kit.build(), material); mesh.name = name; mesh.castShadow = mesh.receiveShadow = true; return mesh;
}

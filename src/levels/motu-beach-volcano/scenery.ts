import * as THREE from 'three';
import { WATER_VERTEX } from '../../shopifyParkShaders';
import { createShopifyParkSky, type CloudCard, type ShopifyParkSky } from '../../shopifyParkSky';
import { shopifyClothGeometry, type ShopifyCloth } from '../../shopifyParkCloth';
import { PARK_SCALE } from '../../shopifySkate/riderScale';
import { cloudSheet, seeded } from '../../toonSheets';
import { picture, type SurfaceId, type ToonPaints, type ToonPart } from './paint';
import { TOON_PATTERNS, TOON_PATTERN_GLSL, type ToonPattern } from './patterns';

// SKY, SEA, CLOTH, PLANTS AND PICTURES OF OUR OWN, in the toon parks' light and ink.
//
// How they move and how they are lit is the archive's (its cloth in the wind, its palms' sway, its two-tone light). What
// is drawn is ours: the clouds, the patterns on the cloth, the palm, the shape of the coast and its foam.
// Everything takes and gives the LEVEL's metres; what has to be in the look's own is turned here.

// ---- sky ----------------------------------------------------------------------------------------------------------
export interface SkyColours { horizon?: string; zenith?: string; sun?: string; clouds?: readonly [string, string, string]; /** Where its clouds stand. */ ring: readonly CloudCard[] }
/** The parks' dome and cloud cards, in our colours, with our clouds where the look puts them. `frame` is told each time it is drawn, once a frame. */
export function toonSky(sun: THREE.Vector3, colours: SkyColours, frame: () => void): { root: THREE.Group; horizon: THREE.Color; sky: ShopifyParkSky } {
  const sky = createShopifyParkSky(cloudSheet(colours.clouds), sun, frame, colours.ring), root = new THREE.Group();
  const dome = ((sky.group.children[0] as THREE.Mesh).material as THREE.ShaderMaterial).uniforms;
  if (colours.horizon) (dome.uHorizon.value as THREE.Color).set(colours.horizon);
  if (colours.zenith) (dome.uZenith.value as THREE.Color).set(colours.zenith);
  if (colours.sun) (dome.uSun.value as THREE.Color).set(colours.sun);
  root.name = 'Toon sky'; root.scale.setScalar(PARK_SCALE); root.add(sky.group); // (its distances are the look's metres)
  // (nothing lands on the sky: the editor lays a part where its pointer meets the level)
  root.traverse(node => { node.userData.castShadow = node.userData.receiveShadow = false; node.raycast = () => {}; });
  return { root, horizon: dome.uHorizon.value as THREE.Color, sky };
}

// ---- sea ----------------------------------------------------------------------------------------------------------
const SEA_FRAGMENT = /* glsl */`
#include <common>
uniform sampler2D uNoise, uCoast;
uniform vec4 uCoastBox;                 // the field's box: x, z, 1 / width, 1 / depth (level metres)
uniform vec3 uShallow, uDeep, uFoam, uHorizon;
uniform vec2 uDepths;                   // level metres out from the shore where it is still pale, and where it is deep
uniform float uReach, uTime, uParkScale;
varying vec3 vPark, vEye;
layout(location = 1) out highp vec4 pkInkId;
layout(location = 2) out highp vec4 pkInkInfo;
void main() {
  pkInkId = vec4(0., 1., 0., 1.); pkInkInfo = vec4(0.);     // (no line on the sea, nor against it)
  vec2 at = vPark.xz, level = at * uParkScale;
  float range = distance(at, vEye.xz);
  // How far out from the shore this is; past the field's box, as much further as it is from the box.
  vec2 st = (level - uCoastBox.xy) * uCoastBox.zw, off = max(abs(st - .5) - .5, 0.);
  float shore = texture2D(uCoast, clamp(st, 0., 1.)).r + length(off / uCoastBox.zw);
  if (shore < -8.) discard;                                  // (no sea under the land: a bowl may be dug below its level)
  vec3 colour = mix(uShallow, uDeep, smoothstep(uDepths.x, uDepths.y, shore));
  // The archive's streaks and sparkle, over whatever bed is under them.
  vec2 drift = vec2(uTime * .012, uTime * .007);
  float a = texture2D(uNoise, at / 46. + drift).r, b = texture2D(uNoise, at / 31. - drift * 1.3 + .37).g, band = a * .6 + b * .4, w = max(fwidth(band) * 1.2, 1e-4);
  colour = mix(colour, mix(colour, uFoam, .35), smoothstep(.58 - w, .58 + w, band) * (1. - smoothstep(200., 500., range)));
  float c = texture2D(uNoise, at / 9. + drift * 4.).b, e = texture2D(uNoise, at / 7. - drift * 5. + .61).r;
  colour = mix(colour, uFoam, smoothstep(.71, .74, c * e + .42 * c) * (1. - smoothstep(60., 260., range)) * .5);
  // The shore: a lace of foam that breathes with the swell, and two lines that roll in, broken by the noise.
  float n = texture2D(uNoise, level / 11. + vec2(0., uTime * .015)).r, m = texture2D(uNoise, level / 3.7 - vec2(uTime * .02, 0.)).b;
  float swash = .55 + .35 * sin(uTime * .9 + n * 5.), wide = max(fwidth(shore), 1e-3);
  float foam = (1. - smoothstep(swash - wide, swash + wide, shore + (m - .5) * .9)) * smoothstep(-7., -4., shore);
  for (int k = 0; k < 2; k++) {
    float turn = fract(uTime * .07 + float(k) * .5 + n * .25), line = mix(9., .8, turn), thick = .22 * smoothstep(0., .3, turn) * (1. - .3 * turn);
    foam = max(foam, (1. - smoothstep(thick - wide, thick + wide, abs(shore - line + (m - .5) * 1.1))) * step(.42, n * .5 + m * .5) * .9);
  }
  colour = mix(colour, uFoam, foam * (1. - smoothstep(90., 220., range)));
  gl_FragColor = vec4(colour, 1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uHorizon, smoothstep(60., uReach, range));
}`;
/** How far a point is from the shore (level metres), more than nothing at sea and less than nothing on land. */
export type Coast = (x: number, z: number) => number;
export interface SeaOptions { y: number; coast: Coast; /** Where the coast is drawn from: x0, z0, x1, z1. */ box: readonly [number, number, number, number]; horizon: THREE.Color; shallow?: string; deep?: string; foam?: string; depths?: readonly [number, number] }
/** A sheet of sea to the horizon, pale and laced with foam along a coast of any shape. */
export function toonSea(paints: ToonPaints, options: SeaOptions): THREE.Mesh {
  const { y, coast, box: [x0, z0, x1, z1], horizon, shallow = '#45cdd0', deep = '#1c8cc2', foam = '#eefcfb', depths = [2, 70] } = options, size = 256, data = new Uint16Array(size * size);
  for (let j = 0, i = 0; j < size; j++) for (let k = 0; k < size; k++, i++) data[i] = THREE.DataUtils.toHalfFloat(coast(x0 + (k + .5) / size * (x1 - x0), z0 + (j + .5) / size * (z1 - z0)));
  const field = paints.own(new THREE.DataTexture(data, size, size, THREE.RedFormat, THREE.HalfFloatType));
  field.minFilter = field.magFilter = THREE.LinearFilter; field.needsUpdate = true;
  const { uParkInverse, uParkScale } = paints.shared, material = paints.own(new THREE.ShaderMaterial({
    name: 'Toon sea', vertexShader: WATER_VERTEX, fragmentShader: SEA_FRAGMENT,
    uniforms: { uParkInverse, uParkScale, uTime: paints.time, uNoise: { value: paints.noise }, uCoast: { value: field }, uCoastBox: { value: new THREE.Vector4(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0)) },
      uShallow: { value: new THREE.Color(shallow) }, uDeep: { value: new THREE.Color(deep) }, uFoam: { value: new THREE.Color(foam) }, uHorizon: { value: new THREE.Color() },
      uDepths: { value: new THREE.Vector2(...depths) }, uReach: { value: 1400 } },
  }));
  material.userData.shopifyInk = true;
  const mesh = picture(paints.own(new THREE.PlaneGeometry(9600, 9600).rotateX(-Math.PI / 2)), material, 'Toon sea', false);
  mesh.position.y = y; mesh.userData.receiveShadow = false; mesh.receiveShadow = false; mesh.frustumCulled = false;
  // It goes to the sky's colour at the horizon where the level stops drawing. (That is mixed in after the screen's curve,
  // so it is wanted in the space the picture is being drawn in: a target's, or the screen's.)
  mesh.onBeforeRender = (renderer, _scene, camera) => {
    horizon.getRGB(material.uniforms.uHorizon.value as THREE.Color, renderer.getRenderTarget() === null ? renderer.outputColorSpace as THREE.ColorSpace : THREE.ColorManagement.workingColorSpace);
    material.uniforms.uReach.value = Math.min(1400, (camera as THREE.PerspectiveCamera).far / PARK_SCALE);
  };
  return mesh;
}

// ---- cloth --------------------------------------------------------------------------------------------------------
/** The two-tone light, for a fragment of our own that comes from the park's vertex shader. */
const LIT_HEAD = /* glsl */`
#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
uniform vec3 uShade;
uniform float uShadowFade, uTime;
varying vec3 vNormalV;
flat varying vec4 vInk;
layout(location = 1) out highp vec4 pkInkId;
layout(location = 2) out highp vec4 pkInkInfo;
float sunShadow(float facing) {
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  if (!receiveShadow || facing < .18) return 1.;
  DirectionalLightShadow l = directionalLightShadows[0]; vec4 at = vDirectionalShadowCoord[0];
  vec2 inside = min(at.xy / at.w, 1. - at.xy / at.w); float reach = clamp(min(inside.x, inside.y) / uShadowFade, 0., 1.);
  if (reach <= 0.) return 1.;
  return mix(1., getShadow(directionalShadowMap[0], l.shadowMapSize, l.shadowIntensity, l.shadowBias, l.shadowRadius, at), reach);
  #else
  return 1.;
  #endif
}
void toonOut(vec3 albedo) {
  vec3 n = normalize(vNormalV); if (!gl_FrontFacing) n = -n;
  float facing = dot(n, directionalLights[0].direction), soft = max(fwidth(facing) * .5, 1e-4);
  float lit = smoothstep(.18 - soft, .18 + soft, facing) * sunShadow(facing + soft);
  vec3 cool = albedo * uShade; cool = max(mix(vec3(dot(cool, vec3(.2126, .7152, .0722))), cool, 1.15), vec3(0.));
  gl_FragColor = vec4(mix(cool, albedo, lit), 1.);
  pkInkId = vec4(vInk.rgb, 1.); pkInkInfo = vec4(.5, .5, vInk.a, 1.);
}`;
const CLOTH_FRAGMENT = LIT_HEAD + TOON_PATTERN_GLSL + /* glsl */`
varying vec2 vClothAt; flat varying vec4 vClothFg, vClothBg;
void main() {
  float w = max(max(length(dFdx(vClothAt)), length(dFdy(vClothAt))), 1e-6);
  vec3 o = vClothBg.w < -.5 ? vec3(0.) : tkPatternIn(vClothBg.w, vClothAt, w);
  toonOut(mix(mix(vClothBg.rgb, vClothFg.rgb, o.x), mix(vClothBg.rgb, vClothFg.rgb, .5), o.y) * (1. + o.z));
  #include <fog_fragment>
  #include <colorspace_fragment>
}`;
export interface ToonCloth {
  /** Its top left corner as it is seen from in front; which way its face looks, degrees (0 = +z). */
  at: readonly [number, number, number]; yaw?: number; width: number; height: number;
  /** Or how it is turned; and, where it is no rectangle, its corners from that one, round by the right: metres along it and up it. */
  frame?: THREE.Quaternion; shape?: readonly (readonly [number, number])[];
  /** Or a sail: three corners, pulled tight, its pattern on its underside too. */
  corners?: readonly [readonly [number, number, number], readonly [number, number, number], readonly [number, number, number]];
  pattern: ToonPattern | 'plain'; figure: string; ground: string; /** How wide a cell of the pattern is. */ cell?: number;
}
const clamp = THREE.MathUtils.clamp;
/** Banners hung from their top edge, and sails, all as one mesh that moves in the wind. */
export function toonCloths(paints: ToonPaints, list: readonly ToonCloth[]): THREE.Mesh | null {
  if (!list.length) return null;
  const S = PARK_SCALE, data = new Float32Array(list.length * 24), up = new THREE.Vector3(0, 1, 0);
  const made = list.map((c, i): ShopifyCloth => {
    let origin = new THREE.Vector3(...c.at).divideScalar(S), quaternion = c.frame ?? new THREE.Quaternion().setFromAxisAngle(up, (c.yaw ?? 0) * Math.PI / 180), width = c.width / S, height = c.height / S, apex: number | undefined;
    if (c.corners) { // (its shortest side is its top edge, and its third corner hangs below that)
      const q = c.corners.map(p => new THREE.Vector3(...p).divideScalar(S)), side = (k: number) => q[(k + 1) % 3].distanceTo(q[(k + 2) % 3]), k = [0, 1, 2].reduce((a, b) => side(b) < side(a) ? b : a, 0);
      let a = q[(k + 1) % 3], b = q[(k + 2) % 3]; const tip = q[k], normal = b.clone().sub(a).cross(tip.clone().sub(a)); if (normal.y > 0) { [a, b] = [b, a]; normal.negate(); }
      const along = b.clone().sub(a).normalize(), out = normal.normalize().negate(), rise = out.clone().cross(along), to = tip.clone().sub(a);
      origin = a; quaternion = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(along, rise, out)); width = a.distanceTo(b); height = -to.dot(rise); apex = to.dot(along);
    }
    const sail = apex !== undefined, least = Math.min(width, height), longest = Math.max(width, height), sag = sail ? .07 * longest : .023 * width;
    const columns = Math.max(1, Math.round(width * S / (c.cell ?? .9))), cell = width / columns, figure = new THREE.Color(c.figure), ground = new THREE.Color(c.ground), tempo = clamp(Math.sqrt(3 / height), .6, 1.4) * (sail ? 1.5 : 1);
    data.set([origin.x, origin.y, origin.z, c.pattern === 'plain' ? -1 : TOON_PATTERNS.indexOf(c.pattern), quaternion.x, quaternion.y, quaternion.z, quaternion.w, width, sail ? -height : height, sag, i * 7.3 + .4,
      tempo, sail ? 0 : .12 + .1 * clamp((1 - width / height) / .66, 0, 1), sail ? .01 : .055, clamp(Math.max(.2 * width, .8 * least), .6, 4), figure.r, figure.g, figure.b, 1 / cell, ground.r, ground.g, ground.b, 1 / cell], i * 24);
    return { name: `cloth ${i}`, origin, quaternion, width, height, ...(sail ? { apex } : {}), spec: { sag } as ShopifyCloth['spec'] }; // (the geometry asks a spec for nothing but its sag)
  });
  const rows = paints.own(new THREE.DataTexture(data, 6, list.length, THREE.RGBAFormat, THREE.FloatType)); rows.minFilter = rows.magFilter = THREE.NearestFilter; rows.needsUpdate = true;
  const geometry = paints.own(shopifyClothGeometry(made, () => [...paints.nextId()])), on = geometry.getAttribute('_cloth'), place = geometry.getAttribute('position'), off = geometry.getAttribute('uv'), p = new THREE.Vector3();
  for (let i = 0; i < on.count; i++) { // (one that is no rectangle moves as if it were, so that its corners stay tied; how far each point of it hangs from there goes with it)
    const k = on.getW(i), shape = list[k].shape; if (!shape) continue;
    const { width, height, quaternion } = made[k], r = on.getX(i), d = on.getY(i), u = r / width, w = -d / height, [x, y] = [0, 1].map(j => ((shape[0][j] * (1 - u) + shape[1][j] * u) * (1 - w) + (shape[3][j] * (1 - u) + shape[2][j] * u) * w) / S);
    off.setXY(i, x - r, y - d); p.set(x - r, y - d, 0).applyQuaternion(quaternion); place.setXYZ(i, place.getX(i) + p.x, place.getY(i) + p.y, place.getZ(i) + p.z);
  }
  geometry.computeBoundingSphere(); geometry.boundingSphere!.radius += 2; // (room for the wind)
  const mesh = picture(geometry, paints.material('cloth', { defines: { PARK_CLOTH: '' }, uniforms: { uCloths: { value: rows } }, fragmentShader: CLOTH_FRAGMENT, double: true }), 'Toon cloths', true);
  mesh.receiveShadow = mesh.userData.receiveShadow = false; // (it throws its shadow from where it hangs in still air: on itself that would be a stain)
  mesh.scale.setScalar(PARK_SCALE); // (the cloth's own numbers are the look's metres)
  return mesh;
}

// ---- plants -------------------------------------------------------------------------------------------------------
export interface PalmShape { height?: number; lean?: number; fronds?: number; reach?: number; seed?: number; /** Its paints: the trunk's, then the fronds' in turn. Concrete looks only (a number under 256). */ trunk: string; leaves: readonly string[] }
/** A palm in the look's metres, its foot at nothing. Its corners say how far up the palm they are and how far out a frond. */
function palm(paints: ToonPaints, { height = 6.2, lean = .9, fronds = 13, reach = 2.7, seed = 3, trunk, leaves }: PalmShape): THREE.BufferGeometry {
  const V = THREE.Vector3, rand = seeded(seed), P: number[] = [], N: number[] = [], S: number[] = [], I: number[] = [];
  type Corner = [number, number, number, number];
  const push = (corners: THREE.Vector3[], sway: Corner[], id: SurfaceId, normals?: THREE.Vector3[]): void => {
    const flat = corners[1].clone().sub(corners[0]).cross(corners[2].clone().sub(corners[0])).normalize();
    corners.forEach((p, i) => { const n = normals?.[i] ?? flat; P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); S.push(...sway[i]); I.push(id[0], id[1], id[2], 255); });
  };
  const code = (name: string): number => { const c = paints.paint(name).code; return (c < 256 ? c : 0) / 255; }, at = (t: number) => new V(lean * t * t, height * t, 0), rings = 9, sides = 7, bark = paints.nextId();
  const ring = (i: number, flare = 0) => { const t = i / rings, r = .21 * (1 - .45 * t) + (i ? 0 : .1) + flare; return Array.from({ length: sides + 1 }, (_, k) => { const a = k / sides * Math.PI * 2, d = new V(Math.cos(a), 0, Math.sin(a)); return { p: at(t).addScaledVector(d, r), d, s: [t, 0, 0, code(trunk)] as Corner }; }); };
  for (let i = 0; i < rings; i++) { const lo = ring(i), hi = ring(i + 1, .035); // (each length of trunk flares a little over the next)
    for (let k = 0; k < sides; k++) for (const q of [[lo[k], hi[k], hi[k + 1]], [lo[k], hi[k + 1], lo[k + 1]]]) push(q.map(c => c.p), q.map(c => c.s), bark, q.map(c => c.d)); }
  const crown = at(1);
  for (let f = 0; f < fronds; f++) {
    const upper = f < fronds * .4, a = f * 2.39996 + rand() * .3, long = reach * (upper ? .86 : 1) * (.9 + rand() * .2), rise = upper ? .62 + rand() * .25 : .12 + rand() * .22, droop = upper ? .8 : 1.05, id = paints.nextId(), green = code(leaves[f % leaves.length]), n = 9;
    const out = new V(Math.cos(a), 0, Math.sin(a)), side = new V(-Math.sin(a), 0, Math.cos(a));
    const rib = (t: number) => crown.clone().addScaledVector(out, long * (t - .12 * t * t)).add(new V(0, long * (rise * t - droop * .62 * t * t), 0));
    const half = (t: number) => .46 * Math.sin(Math.PI * Math.min(1, .1 + t * .93)) ** .75 * (1 - .25 * t);
    for (let k = 0; k < n; k++) for (const s of [-1, 1]) { // (leaflets: blades from the rib with their tips swept outward, so the frond has teeth)
      const t0 = k / n, t1 = (k + 1) / n, mid = half((t0 + t1) / 2), r0 = rib(t0), r1 = rib(t1), c0: Corner = [1, t0, 0, green], c1: Corner = [1, t1, 0, green];
      const tip = rib(Math.min(1, t1 + .06)).addScaledVector(side, s * mid).add(new V(0, -.42 * mid, 0)), root = r0.clone().addScaledVector(side, s * half(t0) * .55).add(new V(0, -.2 * half(t0), 0));
      for (const [q, c] of [[[r0, r1, tip], [c0, c1, c1]], [[r0, tip, root], [c0, c1, c0]]] as [THREE.Vector3[], Corner[]][]) if (s > 0) push([q[0], q[2], q[1]], [c[0], c[2], c[1]], id); else push(q, c, id);
    }
  }
  const g = new THREE.BufferGeometry(), set = (name: string, list: number[], size: number) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  set('position', P, 3); set('normal', N, 3); set('uv', new Array(P.length / 3 * 2).fill(0), 2); set('_palm_sway', S, 4); g.setAttribute('color_1', new THREE.BufferAttribute(Uint8Array.from(I), 4, true));
  return g;
}
export interface PlantPlace { at: readonly [number, number, number]; yaw?: number; scale?: number }
/** One plant stood in many places, in one draw. */
function planted(paints: ToonPaints, geometry: THREE.BufferGeometry, places: readonly PlantPlace[], name: string, reach: number): THREE.InstancedMesh {
  const mesh = paints.own(new THREE.InstancedMesh(paints.own(geometry), paints.material('plants', { defines: { PARK_SWAY: '' }, double: true }), places.length));
  const feet = new Float32Array(places.length * 3), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  places.forEach(({ at, yaw = 0, scale = 1 }, i) => { mesh.setMatrixAt(i, m.compose(new THREE.Vector3(...at), q.setFromAxisAngle(up, yaw * Math.PI / 180), new THREE.Vector3().setScalar(scale * PARK_SCALE))); feet.set(at, i * 3); });
  geometry.setAttribute('_palm_origin', new THREE.InstancedBufferAttribute(feet, 3));
  mesh.name = name; mesh.castShadow = mesh.receiveShadow = true; mesh.userData.visualOnly = true; mesh.computeBoundingSphere();
  if (mesh.boundingSphere) mesh.boundingSphere.radius += reach; // (they rock out of their rest)
  return mesh;
}
export const toonPalms = (paints: ToonPaints, places: readonly PlantPlace[], shape: PalmShape): THREE.InstancedMesh | null =>
  places.length ? planted(paints, palm(paints, shape), places, 'Toon palms', 3) : null;

export interface ClumpShape { /** How many leaves, how long and how wide (the look's metres). */ leaves?: number; length?: number; width?: number; /** How steeply they leave the ground (0 flat to 1 upright) and how far they bow over. */ rise?: number; bow?: number; seed?: number; paints: readonly string[] }
/** A clump of broad leaves from one root: an agave (stiff: bow .1), a fern or a banana (bow .6), beach grass (many, narrow). */
function clump(paints: ToonPaints, { leaves = 11, length = .9, width = .2, rise = .75, bow = .35, seed = 5, paints: names }: ClumpShape): THREE.BufferGeometry {
  const V = THREE.Vector3, rand = seeded(seed), P: number[] = [], N: number[] = [], S: number[] = [], I: number[] = [], n = 4;
  for (let f = 0; f < leaves; f++) {
    const a = f * 2.39996 + rand() * .5, inner = f / leaves, long = length * (.75 + .35 * rand()), up = clamp(rise * (.55 + .6 * (1 - inner)) + rand() * .12, .05, 1.2), id = paints.nextId(), code = paints.paint(names[f % names.length]).code, row = (code < 256 ? code : 0) / 255;
    const out = new V(Math.cos(a), 0, Math.sin(a)), side = new V(-Math.sin(a), 0, Math.cos(a));
    const rib = (t: number) => out.clone().multiplyScalar(long * t * (1 - .25 * up)).add(new V(0, long * (up * t - bow * t * t), 0)), half = (t: number) => width * .5 * Math.sin(Math.PI * (.12 + .88 * t) ** .8);
    // (each leaf is folded along its rib, so its two halves take the light apart)
    for (let k = 0; k < n; k++) for (const s of [-1, 1]) {
      const t0 = k / n, t1 = (k + 1) / n, r0 = rib(t0), r1 = rib(t1), e0 = r0.clone().addScaledVector(side, s * half(t0)).add(new V(0, half(t0) * .45, 0)), e1 = r1.clone().addScaledVector(side, s * half(t1)).add(new V(0, half(t1) * .45, 0));
      for (const q of [[[r0, t0], [r1, t1], [e1, t1]], [[r0, t0], [e1, t1], [e0, t0]]] as [THREE.Vector3, number][][]) {
        if (s > 0) [q[1], q[2]] = [q[2], q[1]];
        const flat = q[1][0].clone().sub(q[0][0]).cross(q[2][0].clone().sub(q[0][0])); if (flat.lengthSq() < 1e-12) continue; flat.normalize();
        for (const [v, t] of q) { P.push(v.x, v.y, v.z); N.push(flat.x, flat.y, flat.z); S.push(0, t, 1, row); I.push(id[0], id[1], id[2], 255); }
      }
    }
  }
  const g = new THREE.BufferGeometry(), set = (name: string, list: number[], size: number) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  set('position', P, 3); set('normal', N, 3); set('uv', new Array(P.length / 3 * 2).fill(0), 2); set('_palm_sway', S, 4); g.setAttribute('color_1', new THREE.BufferAttribute(Uint8Array.from(I), 4, true));
  return g;
}
export const toonClumps = (paints: ToonPaints, places: readonly PlantPlace[], shape: ClumpShape, name = 'Toon plants'): THREE.InstancedMesh | null =>
  places.length ? planted(paints, clump(paints, shape), places, name, .5) : null;

// ---- pictures ------------------------------------------------------------------------------------------------------
/** A picture: so many metres wide and tall, drawn in those metres from its upper left. */
export interface ToonPicture { wide: number; tall: number; draw(c: CanvasRenderingContext2D): void }
/** A part laid on what is under it (2 or 3 cm off it), in one of the look's pictures: its uv runs 0 to 1 across the
 * picture and up it. */
export interface ToonPicturePart { part: ToonPart; picture: string }
type Boxes = ReadonlyMap<string, readonly [number, number, number, number]>;
/** The sheet last painted: a level that is built again (each edit does that) takes it as it is. */
let kept: { key: string; pictures: unknown; canvas: HTMLCanvasElement; at: Boxes } | null = null;
/** So many pixels to a metre at the most, and as few as this before the sheet is made larger. */
const FINEST = 160, COARSEST = 128, GAP = 8;
/** The pictures a park uses, painted once into one sheet, and parts that wear them as meshes. They take the light and the
 * shadows, may be cut out by their alpha, and draw no line of their own. */
export class ToonPictures {
  private readonly material: THREE.ShaderMaterial | null = null;
  private readonly at: Boxes = new Map();
  private readonly size = new THREE.Vector2();
  constructor(private readonly paints: ToonPaints, pictures: Readonly<Record<string, ToonPicture>>, used: Iterable<string>) {
    const names = [...new Set(used)].sort((a, b) => pictures[b].tall - pictures[a].tall || (a < b ? -1 : 1)), key = names.join();
    if (!names.length) return;
    if (kept?.key !== key || kept.pictures !== pictures) {
      const canvas = document.createElement('canvas'), at = ToonPictures.lay(canvas, names, pictures), c = canvas.getContext('2d');
      if (!at || !c) return;
      for (const [name, [x, y, w, h]] of at) {
        c.save(); c.beginPath(); c.rect(x - GAP / 2, y - GAP / 2, w + GAP, h + GAP); c.clip(); c.translate(x, y); c.scale(w / pictures[name].wide, h / pictures[name].tall); pictures[name].draw(c); c.restore();
      }
      kept = { key, pictures, canvas, at };
    }
    const texture = paints.own(new THREE.CanvasTexture(kept.canvas)); texture.anisotropy = 8; texture.generateMipmaps = true; texture.minFilter = THREE.LinearMipmapLinearFilter;
    // (its colours times its alpha, as it stands: so what is clear lends no colour to the edges beside it. The shader turns both back.)
    texture.premultiplyAlpha = true; texture.colorSpace = THREE.NoColorSpace;
    this.at = kept.at; this.size.set(kept.canvas.width, kept.canvas.height);
    this.material = paints.material('pictures', { decal: true, defines: { PARK_DECAL: '' }, uniforms: { uDecal: { value: texture }, uDecalMask: { value: paints.shared.uAtlas.value } } });
  }
  /** Rows of pictures, the tallest first, in the smallest sheet that leaves them sharp. */
  private static lay(canvas: HTMLCanvasElement, names: readonly string[], pictures: Readonly<Record<string, ToonPicture>>): Boxes | null {
    for (const [wide, tall] of [[2048, 2048], [4096, 2048], [4096, 4096]]) for (let k = FINEST; k > 4; k *= .94) {
      if (k < COARSEST && wide * tall < 4096 * 4096) break;
      const at = new Map<string, readonly [number, number, number, number]>(); let x = GAP, y = GAP, high = 0;
      for (const name of names) {
        const w = Math.round(pictures[name].wide * k), h = Math.round(pictures[name].tall * k); if (w + GAP * 2 > wide) break;
        if (x + w + GAP > wide) { x = GAP; y += high + GAP; high = 0; }
        if (y + h + GAP > tall) break;
        at.set(name, [x, y, w, h]); x += w + GAP; high = Math.max(high, h);
      }
      if (at.size === names.length) { canvas.width = wide; canvas.height = tall; return at; }
    }
    return null;
  }
  mesh(parts: readonly ToonPicturePart[], name = 'Toon pictures'): THREE.Mesh | null {
    if (!parts.length || !this.material) return null;
    const P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = [];
    for (const { part, picture: worn } of parts) {
      const [x, y, w, h] = this.at.get(worn)!, first = P.length / 3, v = Array.from(part.vertices), f = Array.from(part.indices), g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(f); g.computeVertexNormals();
      P.push(...v); N.push(...Array.from(g.getAttribute('normal').array)); for (const i of f) I.push(first + i);
      for (let i = 0; i < v.length / 3; i++) U.push((x + (part.uvs?.[i * 2] ?? 0) * w) / this.size.x, 1 - (y + (1 - (part.uvs?.[i * 2 + 1] ?? 0)) * h) / this.size.y);
    }
    const g = new THREE.BufferGeometry(), count = P.length / 3, set = (key: string, list: number[], size: number) => g.setAttribute(key, new THREE.Float32BufferAttribute(list, size));
    set('position', P, 3); set('normal', N, 3); set('uv', U, 2); set('_decal_mask', new Array(count).fill(0), 1); set('color', new Array(count * 3).fill(1), 3);
    g.setAttribute('color_1', new THREE.BufferAttribute(new Uint8Array(count * 4).fill(255), 4, true)); g.setIndex(I);
    return picture(this.paints.own(g), this.material, name, false);
  }
}

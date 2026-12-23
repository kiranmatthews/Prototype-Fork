/**
 * Unity coastline/ocean port.
 *
 * Provenance: this module is a clean Three.js implementation from the audited
 * MatrixRex Unity material and OceanPlaneGenerator values.  It deliberately
 * does not reuse the former four-wave/swash/wet-sand CoastWater simulation.
 * Tidewater-inspired analytic swells and depth-limited surf extend the shared
 * renderer. The small fixed wave stack is shared by GPU and gameplay queries.
 */
import * as THREE from "three";
import { OceanPrimaryPass } from "./oceanPrimaryPass";
import type { SceneRenderCallback } from './frozenScenePass';
import { SEA_BACKDROP_RADIUS, seaBackdropRadius, createSeaDiskGeometry } from "./seaBackdrop";
import { SURF_DEFAULTS, SURF_GLSL, SWELL_GLSL, sampleSurf, sampleRunup, createShoreField, type ShoreField, type SurfParams } from './coastalSurf';

const TAU = Math.PI * 2;
const GRAVITY = 9.8;
const SHORE_SAMPLE_METRES = 2;
const SHORE_OVERLAP = 6;
const OCEAN_WIDTH = 120;
const LATERAL_SEGMENTS = 128;
const UNITY_SOURCE_TO_THREE_Z = -1;
const UNITY_BEACHFRONT_PLAYABLE_SHORE_SAMPLES = 371;
const RIBBON_Y_OFFSET = 0;

export interface ShoreSample {
  x: number;
  z: number;
  sx: number;
  sz: number;
  beachSlope: number;
  bedSlope: number;
}

export interface CoastWaterOpts {
  /** Surrounding sea by default; shoreline confines it to the authored seaward side. */
  horizonMode?: "surround" | "shoreline";
  /** Independent far-sea start for a finite indoor basin joined to the ocean. */
  horizonOffset?: number;
  shore: ShoreSample[];
  seaLevel: number;
  shoreDirX: number;
  shoreDirZ: number;
  course: { x: number; z: number }[];
  /** Retained only for drop-in constructor compatibility; shading uses depth. */
  terrainHeight: (x: number, z: number) => number;
  quality?: OceanQuality;
  /** Optional pixel-height budget for opaque refraction; scene and reflection sizes are unaffected. */
  prepassMaxHeight?: number;
  /** Synchronous reflection-only scene scope; restore all temporary changes even if draw throws. */
  withReflectionScene?: (draw: () => void) => void;
  /** Separate refraction-capture scope; shared primary colour always keeps native detail. */
  withRefractionScene?: (draw: () => void) => void;
  /** Unity Beachfront's exact 50×2m pre-tail and 400×2m post-tail. */
  extendUnityTails?: boolean;
  /**
   * Marks source-authored Unity world coordinates for the Z-handedness
   * conversion. Native Three.js courses may still request the same ocean
   * tails without having their waves, textures, or reflection mirrored.
   */
  sourceCoordinates?: "unity" | "three";
  /** Source plane width measured seaward from the nominal shoreline. */
  oceanWidth?: number;
  /** Small landward overlap that hides the seam under shore geometry. */
  shoreOverlap?: number;
  /** Longitudinal spacing used when resampling a simple shoreline. */
  shoreSampleMetres?: number;
  /** Across-water subdivisions; source quality uses 128. */
  lateralSegments?: number;
  /** Fixed world-XZ extrusion for wide concave coasts whose normal offsets fold. */
  ribbonDirection?: readonly [number, number];
  /** Fixed projected-XZ interval retaining 2m cells; outer cells grow offshore. */
  ribbonFocus?: readonly [number, number];
  /** The most that its rows drift apart outside the focus, in metres. */
  ribbonStep?: number;
  /** [x0, x1, before, after]: waves and surf are `before` times as high seen from world X x0 or less, `after` times from x1 on. */
  swell?: readonly [number, number, number, number];
}

export type OceanQuality = "full" | "lite";

export interface OceanColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

export interface UnityOceanParams extends SurfParams {
  wave1Length: number;
  wave1Height: number;
  wave1Speed: number;
  wave1DirX: number;
  wave1DirZ: number;
  wave1Sharpness: number;
  wave2Length: number;
  wave2Height: number;
  wave2Speed: number;
  wave2DirX: number;
  wave2DirZ: number;
  wave2Sharpness: number;
  shallow: OceanColor;
  deep: OceanColor;
  depthDistance: number;
  distanceStart: number;
  distanceFade: number;
  shoreFadeSmoothness: number;
  peak: OceanColor;
  normalStrength: number;
  normalPan: number;
  normalScale: number;
  normalDistanceStrength: number;
  shadow: OceanColor;
  specular: OceanColor;
  specularSpread: number;
  specularHardness: number;
  specularSize: number;
  refractionStrength: number;
  refractionDistance: number;
  refractionFade: number;
  reflectionStrength: number;
  reflectionFresnel: number;
  reflectionDistortion: number;
  causticsDepth: number;
  causticsPan: number;
  causticsScale: number;
  causticsStrength: number;
  causticsDistortion: number;
  causticsDistortionScale: number;
  causticsStart: number;
  causticsFade: number;
  intersection: OceanColor;
  intersectionWidth: number;
  intersectionDissolve: number;
  intersectionScale: number;
  intersectionTile: number;
  intersectionPanX: number;
  intersectionPanY: number;
  intersectionDistortion: number;
  intersectionSmoothness: number;
  intersectionInvert: number;
  intersectionGradient: number;
  intersectionEdgeFade: number;
  shorelineEnabled: number;
  shorelineAlpha: number;
}

export const UNITY_OCEAN_DEFAULTS: UnityOceanParams = {
  ...SURF_DEFAULTS,
  wave1Length: 59.3,
  wave1Height: 0.28,
  wave1Speed: 0.48,
  wave1DirX: 1,
  wave1DirZ: 0,
  wave1Sharpness: 1,
  wave2Length: 45.8,
  wave2Height: 0.16,
  wave2Speed: 0.57,
  wave2DirX: -0.49,
  wave2DirZ: 1,
  wave2Sharpness: 0.699,
  shallow: { r: 0.02352938, g: 0.82328343, b: 0.9882353, a: 0.688 },
  deep: { r: 0, g: 0.2462014, b: 0.503, a: 1 },
  depthDistance: 0.9,
  distanceStart: 0,
  distanceFade: 10,
  shoreFadeSmoothness: 0.033,
  peak: { r: 0.542453, g: 0.850634, b: 1, a: 0.47 },
  normalStrength: 2.4,
  normalPan: 0.31,
  normalScale: 0.32,
  normalDistanceStrength: 2.1,
  shadow: { r: 0, g: 0, b: 0, a: 0.649 },
  specular: { r: 14.27, g: 22.6274, b: 24.66, a: 1 },
  specularSpread: 0.145,
  specularHardness: 0.928,
  specularSize: 0.288,
  refractionStrength: 0.63,
  refractionDistance: 0.53,
  refractionFade: 0.01,
  reflectionStrength: 1,
  reflectionFresnel: 17.8,
  reflectionDistortion: 1.42,
  causticsDepth: -4,
  causticsPan: 1.11,
  causticsScale: 2,
  causticsStrength: 1.28,
  causticsDistortion: 1,
  causticsDistortionScale: 3,
  causticsStart: 0,
  causticsFade: 32.01,
  intersection: { r: 1, g: 1, b: 1, a: 1 },
  intersectionWidth: 0.95,
  intersectionDissolve: 2,
  intersectionScale: 4.16,
  intersectionTile: 1,
  intersectionPanX: 0.4,
  intersectionPanY: 0.02,
  intersectionDistortion: 0,
  intersectionSmoothness: 1,
  intersectionInvert: 0,
  intersectionGradient: 1,
  intersectionEdgeFade: 1,
  shorelineEnabled: 1,
  shorelineAlpha: 0,
};

/** Compatibility names for integrations that previously imported these. */
export type WaterParams = UnityOceanParams;
export const WATER_DEFAULTS = UNITY_OCEAN_DEFAULTS;

export interface SurfaceSample {
  height: number;
  nx: number;
  ny: number;
  nz: number;
  depth: number;
  shorePhase: number;
  shoreInfluence: number;
  displacementX: number;
  displacementZ: number;
}

export interface OceanDebug {
  water: boolean;
  horizon: boolean;
  reflection: boolean;
  prepass: boolean;
  refraction: boolean;
  caustics: boolean;
  intersection: boolean;
  freeze: boolean;
  wireframe: boolean;
}

export interface OceanStats {
  shoreContourSegments: number;
  shoreFieldBuildMs: number;
  verts: number;
  tris: number;
  shoreSamples: number;
  /** Effective scene/pre-CRT pixel width used by all ocean passes. */
  sceneWidth: number;
  /** Effective scene/pre-CRT pixel height used by all ocean passes. */
  sceneHeight: number;
  /** Latest physical drawing-buffer width reported by the renderer. */
  nativeDrawingBufferWidth: number;
  /** Latest physical drawing-buffer height reported by the renderer. */
  nativeDrawingBufferHeight: number;
  /** True while sceneWidth/sceneHeight come from setPreCrtRenderSize. */
  preCrtSizeOverride: boolean;
  reflectionWidth: number;
  reflectionHeight: number;
  prepassWidth: number;
  prepassHeight: number;
  reflectionRenders: number;
  prepassRenders: number;
  occludedPassFrames: number;
  primaryReuseRenders: number;
  primaryReuseFallbacks: number;
  primaryReuseFallbackReason: string | null;
  quality: OceanQuality;
}

export interface OceanRenderSize {
  width: number;
  height: number;
}

interface DenseShoreSample extends ShoreSample {
  arc: number;
}

interface WaveEvaluation {
  height: number;
  dx: number;
  dz: number;
  nx: number;
  ny: number;
  nz: number;
}

const OCEAN_VERTEX = /* glsl */ `
uniform float uLandRunup;
attribute float aShoreDistance;
attribute float aOceanAlong;
attribute vec4 aOceanTangent;
uniform float uTime;
uniform float uSeaLevel;
uniform vec4 uWave1;
uniform vec2 uWave1Dir;
uniform vec4 uWave2;
uniform vec2 uWave2Dir;
varying vec3 vWorld;
varying vec3 vWaveNormal;
varying vec3 vOceanTangent;
varying float vOceanTangentW;
varying float vShoreDistance;
varying float vOceanAlong;
varying float vViewDepth;
varying vec4 vClipPosition;
varying vec2 vBaseXZ;
varying vec4 vCoast;
uniform sampler2D uCoastMap;
uniform vec4 uCoastBounds;
uniform float uHasCoastMap;
#include <common>
#include <shadowmap_pars_vertex>
${SURF_GLSL}
${SWELL_GLSL}

void main() {
  vec4 baseWorld = modelMatrix * vec4(position, 1.0);
  vec3 displacement = vec3(0.0);
  vec4 coast = vec4(32.0, 1.0, 0.0, 8.0);
  if (uHasCoastMap > 0.5) coast = texture2D(uCoastMap,
    clamp((baseWorld.xz - uCoastBounds.xy) / uCoastBounds.zw, 0.0, 1.0));
  vec2 slope = vec2(0.0);
  float bedFade = smoothstep(0.035, 1.2, coast.w);
  coastSwells(baseWorld.xz, coast.x, uTime, uWave1 * vec4(1.0, bedFade, 1.0, 1.0), uWave1Dir,
    uWave2 * vec4(1.0, bedFade, 1.0, 1.0), uWave2Dir, displacement, slope);
  vec3 surf = surfProfileDepth(coast.x, coast.w, baseWorld.xz, uTime);
  displacement.y += surf.x;
  slope -= coast.yz * surf.y;
  vec3 normalSum = vec3(slope.x, 1.0, slope.y);
  vBaseXZ = baseWorld.xz;
  vCoast = coast;
  vec4 world = baseWorld;
  world.xyz += displacement;
  // A few centimetres of swash run onto the local beach slope. Steep walls
  // retain the ordinary water intersection instead of growing a water sheet.
  float wetFront = coast.x + surfRunup(baseWorld.xz, uTime);
  float beachSlope = abs(coast.w) / max(abs(coast.x), 0.25);
  float film = smoothstep(-0.15, 0.15, wetFront) * (1.0 - smoothstep(0.5, 0.8, beachSlope));
  if (coast.x < 0.0) world.y += max(-coast.w + 0.028, 0.0) * film * uLandRunup;
  // Meshes are authored at sea level. Keep the uniform in the interface for
  // reflection/depth consumers and protect against transformed authoring.
  world.y += uSeaLevel - (modelMatrix * vec4(0.0, uSeaLevel, 0.0, 1.0)).y;
  vWorld = world.xyz;
  // Leave normalization to the fragment/sample consumers.
  vWaveNormal = mat3(modelMatrix) * normalSum;
  vOceanTangent = normalize(mat3(modelMatrix) * aOceanTangent.xyz);
  vOceanTangentW = aOceanTangent.w;
  vShoreDistance = aShoreDistance;
  vOceanAlong = aOceanAlong;
  vec4 mvPosition = viewMatrix * world;
  vViewDepth = -mvPosition.z;
  gl_Position = projectionMatrix * mvPosition;
  vClipPosition = gl_Position;

  // Three's shadow chunk expects the same intermediates as its stock vertex
  // path. Feed it the displaced world position and wave normal.
  vec3 transformedNormal = normalize(normalMatrix * normalSum);
  vec4 worldPosition = world;
  #include <shadowmap_vertex>
}
`;

const OCEAN_FRAGMENT = /* glsl */ `
uniform float uLandRunup;
uniform float uOceanWidth;
uniform float uHasHorizonSky;
uniform sampler2D uNormalMap;
uniform sampler2D uShoreNoise;
uniform sampler2D uIntersectionNoise;
uniform sampler2D uCausticsDistortionMap;
uniform sampler2D uCausticsMap;
uniform sampler2D uSceneColor;
uniform sampler2D uSceneDepth;
uniform sampler2D uReflection;
uniform float uCameraNear;
uniform float uCameraFar;
uniform mat4 uInverseProjection;
uniform mat4 uInverseView;
uniform float uTime;
uniform float uHasPrepass;
uniform float uHasReflection;
uniform sampler2D uCoastMap;
uniform vec4 uCoastBounds;
uniform float uHasCoastMap;
uniform float uRefractionOn;
uniform float uCausticsOn;
uniform float uIntersectionOn;
uniform vec4 uWave1;
uniform vec2 uWave1Dir;
uniform vec4 uWave2;
uniform vec2 uWave2Dir;

uniform vec4 uShallow;
uniform vec4 uDeep;
uniform float uDepthDistance;
uniform float uDistanceStart;
uniform float uDistanceFade;
uniform float uShoreFadeSmoothness;
uniform vec4 uPeak;
uniform float uNormalStrength;
uniform float uNormalPan;
uniform float uNormalScale;
uniform float uNormalDistanceStrength;
uniform vec4 uShadow;
uniform vec4 uSpecular;
uniform float uSpecularSpread;
uniform float uSpecularHardness;
uniform float uSpecularSize;
uniform float uRefractionStrength;
uniform float uRefractionDistance;
uniform float uRefractionFade;
uniform float uReflectionStrength;
uniform float uReflectionFresnel;
uniform float uReflectionDistortion;
uniform float uCausticsDepth;
uniform float uCausticsPan;
uniform float uCausticsScale;
uniform float uCausticsStrength;
uniform float uCausticsDistortion;
uniform float uCausticsDistortionScale;
uniform float uCausticsStart;
uniform float uCausticsFade;
uniform vec4 uIntersection;
uniform float uIntersectionWidth;
uniform float uIntersectionDissolve;
uniform float uIntersectionScale;
uniform float uIntersectionTile;
uniform vec2 uIntersectionPan;
uniform float uIntersectionDistortion;
uniform float uIntersectionSmoothness;
uniform float uIntersectionInvert;
uniform float uIntersectionGradient;
uniform float uIntersectionEdgeFade;
uniform float uShorelineEnabled;
uniform float uShorelineAlpha;
uniform vec3 uMainLightDirection;
uniform float uSourceZSign;
uniform float uReflectionFlipX;

varying vec3 vWorld;
varying vec3 vWaveNormal;
varying vec3 vOceanTangent;
varying float vOceanTangentW;
varying float vShoreDistance;
varying float vOceanAlong;
varying float vViewDepth;
varying vec4 vClipPosition;
varying vec2 vBaseXZ;
varying vec4 vCoast;
uniform float uFogWithSky;
uniform vec3 fogColor;
uniform float fogNear;
uniform float fogFar;
#include <common>
#include <packing>
#include <shadowmap_pars_fragment>
${SURF_GLSL}
${SWELL_GLSL}
vec4 pixelCoast;

float distanceMask(float start, float fade) {
  return saturate((distance(cameraPosition, vWorld) - start)
    / max(fade, 0.000001));
}

vec3 sceneWorldPosition(vec2 uv) {
  float sampledDepth = texture2D(uSceneDepth, uv).x;
  vec4 sceneClip = vec4(uv * 2.0 - 1.0, sampledDepth * 2.0 - 1.0, 1.0);
  vec4 sceneView = uInverseProjection * sceneClip;
  sceneView /= max(abs(sceneView.w), 0.000001);
  return (uInverseView * sceneView).xyz;
}

float sceneEyeDepth(vec2 uv) {
  return -perspectiveDepthToViewZ(
    texture2D(uSceneDepth, uv).x,
    uCameraNear,
    uCameraFar
  );
}

// MatrixRex DepthFadeWorldPosition with _WorldSpaceDepth enabled.
float waterDepth01(vec2 uv) {
  if (uHasPrepass < 0.5) return exp(-max(pixelCoast.w, 0.0) / max(uDepthDistance, 0.001));
  float vertical = sceneWorldPosition(uv).y - vWorld.y;
  return saturate(exp(vertical / max(uDepthDistance, 0.000001)));
}

vec3 unpackUnityNormal(vec4 packedNormal) {
  // PC normal-map import uses BC5/RG. This is Unity's UnpackNormalMapRGorAG
  // result after texture decompression.
  vec2 xy = packedNormal.rg * 2.0 - 1.0;
  float z = sqrt(max(0.0000000000000001, 1.0 - saturate(dot(xy, xy))));
  return vec3(xy, z);
}

vec4 colorLayerAlpha(vec4 base, vec4 layer, float layerMask) {
  return mix(base, layer, layerMask * layer.a);
}

vec2 parallaxUv(float parallaxDepth, vec3 viewTs) {
  vec3 v = normalize(viewTs);
  v.z += 0.42;
  float amplitude = parallaxDepth * 0.1;
  float height = -amplitude * 0.5; // the Shader Graph heightmap is black
  vec2 unityWorldXZ = vec2(vWorld.x, vWorld.z * uSourceZSign);
  return unityWorldXZ * 0.1 + height * (v.xy / max(abs(v.z), 0.000001))
    * sign(v.z);
}

void main() {
  // Sampling per pixel keeps lite's broad triangles from exposing the seabed
  // or drawing angular foam across small islets and concave shorelines.
  pixelCoast = vCoast;
  if (uHasCoastMap > 0.5) pixelCoast = texture2D(uCoastMap,
    clamp((vBaseXZ - uCoastBounds.xy) / uCoastBounds.zw, 0.0, 1.0));
  vec2 screenUv = vClipPosition.xy / max(abs(vClipPosition.w), 0.0001);
  screenUv = screenUv * 0.5 + 0.5;

  // Exact MatrixRex two-way normal panners and Normal Strength node.
  // Preserve MatrixRex's Unity-world XZ texture phase after the source scene's
  // Z axis is mirrored into Three's right-handed -Z course convention.
  vec2 worldUv = vec2(vWorld.x, vWorld.z * uSourceZSign) * 0.1;
  vec2 uvA = worldUv * (uNormalScale * 0.5)
    + vec2(-uNormalPan * 0.05 * uTime);
  vec2 uvB = worldUv * uNormalScale
    + vec2(uNormalPan * 0.1 * uTime);
  vec3 mapA = unpackUnityNormal(texture2D(uNormalMap, uvA));
  vec3 mapB = unpackUnityNormal(texture2D(uNormalMap, uvB));
  vec3 rawNormalTs = mix(mapA, mapB, 0.5);
  float cameraDistance = distance(cameraPosition, vWorld);
  float normalStrength = mix(
    uNormalStrength,
    uNormalDistanceStrength,
    distanceMask(uDistanceStart, uDistanceFade)
  );
  vec3 normalTs = vec3(
    rawNormalTs.xy * normalStrength,
    mix(1.0, rawNormalTs.z, saturate(normalStrength))
  );
  vec3 fragmentDisplacement = vec3(0.0);
  vec2 fragmentSlope = vec2(0.0);
  float bedFade = smoothstep(0.035, 1.2, pixelCoast.w);
  coastSwells(vBaseXZ, pixelCoast.x, uTime, uWave1 * vec4(1.0, bedFade, 1.0, 1.0), uWave1Dir,
    uWave2 * vec4(1.0, bedFade, 1.0, 1.0), uWave2Dir, fragmentDisplacement, fragmentSlope);
  vec3 surf = surfProfileDepth(pixelCoast.x, pixelCoast.w, vBaseXZ, uTime);
  fragmentSlope -= pixelCoast.yz * surf.y;
  vec3 geometricN = normalize(vec3(fragmentSlope.x, 1.0, fragmentSlope.y));
  vec3 T = normalize(vOceanTangent);
  vec3 B = normalize(vOceanTangentW * cross(geometricN, T));
  vec3 detailN = normalize(T * normalTs.x + B * normalTs.y + geometricN * normalTs.z);
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 viewTs = vec3(dot(T, V), dot(B, V), dot(geometricN, V));

  // Exact shore-fade alpha is evaluated at the undistorted screen position.
  float directDepth = waterDepth01(screenUv);
  float shoreAlpha = smoothstep(
    0.0,
    max(uShoreFadeSmoothness, 0.000001),
    saturate(1.0 - directDepth)
  );
  // A thin draining film at the shore; no opaque straight cut at sea level.
  float front = pixelCoast.x + surfRunup(vBaseXZ, uTime);
  shoreAlpha *= smoothstep(-0.15, 0.35, front);

  // MatrixRex screen refraction: camera-distance strength, raw tangent normal,
  // and a depth validity test that rejects foreground-crossing offsets.
  float refractionDistanceMask = saturate((cameraDistance - uRefractionFade) / 5.0);
  float refractionAmount = 0.1 * mix(
    shoreAlpha * uRefractionStrength,
    uRefractionDistance,
    refractionDistanceMask
  );
  vec2 candidateUv = screenUv + rawNormalTs.xy * refractionAmount;
  float candidateDepth = sceneEyeDepth(candidateUv);
  float validRefraction = step(vViewDepth - candidateDepth, 0.0);
  vec2 refractedUv = clamp(
    screenUv + rawNormalTs.xy * refractionAmount * validRefraction,
    0.001,
    0.999
  );

  // MatrixRex world-space exponential depth, sampled at the refracted UV.
  float depthValue = waterDepth01(refractedUv);
  vec4 waterColor = mix(uDeep, uShallow, depthValue);

  // Exact projected caustics subgraph: view parallax, anisotropic Noise4
  // distortion, two counter-panning Caustic1 samples, component minimum, HDR
  // white layer, shallow-depth mask and camera-distance fade.
  float causticParallaxDepth = (1.0 - depthValue) * uCausticsDepth;
  vec2 causticBase = parallaxUv(causticParallaxDepth, viewTs);
  vec2 causticDistortionUv = causticBase * uCausticsDistortionScale
    + vec2(-uCausticsPan * 0.1 * uTime, 0.0);
  float causticDistortionSample =
    texture2D(uCausticsDistortionMap, causticDistortionUv).r * 2.0 - 1.0;
  vec2 causticDistortion = causticDistortionSample * vec2(
    uCausticsDistortion * 0.0001,
    uCausticsDistortion * 0.02
  );
  vec2 causticUvA = causticBase * uCausticsScale
    + vec2(uCausticsPan * 0.1 * uTime) + causticDistortion;
  vec2 causticUvB = causticBase * (uCausticsScale * 1.3)
    - vec2(uCausticsPan * 0.1 * uTime) + causticDistortion;
  float causticPattern = min(
    texture2D(uCausticsMap, causticUvA).r,
    texture2D(uCausticsMap, causticUvB).r
  ) * uCausticsStrength;
  float causticMask = depthValue * causticPattern
    * (1.0 - distanceMask(uCausticsStart, uCausticsFade));
  if (uHasPrepass > 0.5 && uCausticsOn > 0.5) {
    waterColor = colorLayerAlpha(
      waterColor,
      vec4(4.0, 4.0, 4.0, 1.0),
      causticMask
    );
  }

  // Exact current IntersectionFoamGenerator path. Surface distortion is
  // retained even though the approved profile authors its amount to zero.
  float intersectionParallaxDepth = (1.0 - depthValue) * -4.0;
  vec2 intersectionBase = parallaxUv(intersectionParallaxDepth, viewTs);
  float surfaceDistortion = texture2D(
    uCausticsDistortionMap,
    worldUv + vec2(0.1 * uTime)
  ).r * 2.0 - 1.0;
  vec2 intersectionUv = intersectionBase * (uIntersectionTile * uIntersectionScale)
    + uIntersectionPan * (0.1 * uTime)
    + vec2(surfaceDistortion * uIntersectionDistortion * 0.1);
  float intersectionNoise = texture2D(uIntersectionNoise, intersectionUv).r;
  float gradientControl = mix(0.1, 1.0, uIntersectionGradient);
  float widthScale = mix(0.7, 1.0, gradientControl);
  float intersectionEdge = 1.0 - uIntersectionWidth * widthScale;
  float depthBand = smoothstep(
    intersectionEdge,
    intersectionEdge + gradientControl,
    depthValue
  );
  float selectedNoise = mix(
    1.0 - intersectionNoise,
    intersectionNoise,
    uIntersectionInvert
  );
  float dissolveScale = mix(2.5, 1.0, gradientControl);
  float combined = depthBand * (
    depthBand + 1.0 - selectedNoise * uIntersectionDissolve * dissolveScale
  );
  float foamBody = smoothstep(
    0.1,
    0.1 + max(uIntersectionSmoothness, 0.000001),
    combined
  );
  float foamEdge = smoothstep(intersectionEdge, intersectionEdge + 1.0, depthValue);
  float intersectionMask = saturate(mix(
    foamBody,
    foamBody * foamEdge,
    uIntersectionEdgeFade
  ));
  if (uHasPrepass > 0.5 && uIntersectionOn > 0.5) {
    waterColor = colorLayerAlpha(waterColor, uIntersection, intersectionMask);
  } else {
    intersectionMask = 0.0;
  }

  // Shoreline is enabled in Unity but its approved color alpha is exactly 0,
  // so the entire subgraph is mathematically inert in the active variant.

  // Keep the authored peak tint, bounded to the visible swell crests.
  float fragmentWaveHeight = fragmentDisplacement.y + surf.x;
  waterColor = colorLayerAlpha(waterColor, uPeak, saturate(fragmentWaveHeight * 1.8));

  // Refraction layer alpha is the depth-color alpha after intersection. It is
  // separate from the final material opacity, which is shoreAlpha below.
  float refractionLayerAlpha = mix(uDeep.a, uShallow.a, depthValue);
  refractionLayerAlpha = mix(
    refractionLayerAlpha,
    uIntersection.a,
    intersectionMask * uIntersection.a
  );
  vec3 refractedScene = texture2D(uSceneColor, refractedUv).rgb;
  vec3 finalColor = waterColor.rgb;
  if (uHasPrepass > 0.5 && uRefractionOn > 0.5) {
    finalColor = mix(finalColor, refractedScene, 1.0 - refractionLayerAlpha);
  }

  // Planar reflection samples the mirrored render with current-camera screen
  // UV plus the scaled tangent normal; it does not reproject world position.
  vec2 reflectionUv = clamp(
    screenUv + normalTs.xy * uReflectionDistortion * 0.1,
    0.001,
    0.999
  );
  // Reflecting the camera changes handedness. The proper-handed Three
  // camera reverses screen X for every source-coordinate convention; undo
  // that reversal so a reflected object stays below the original object.
  reflectionUv.x = mix(reflectionUv.x, 1.0 - reflectionUv.x, uReflectionFlipX);
  vec3 reflectionColor = texture2D(uReflection, reflectionUv).rgb;
  float fresnel = pow(
    1.0 - saturate(dot(geometricN, V)),
    uReflectionFresnel
  );
  if (uHasReflection > 0.5) {
    finalColor = mix(
      finalColor,
      reflectionColor,
      saturate(fresnel * uReflectionStrength)
    );
  }

  // Exact MatrixRex main-light reflect-vector specular and hardening graph.
  float specRaw = pow(
    saturate(dot(-reflect(normalize(uMainLightDirection), detailN), V)),
    exp2((1.0 - uSpecularSpread) * 10.0 + 1.0)
  );
  float specCut = smoothstep(
    1.0 - uSpecularSize,
    1.0 - uSpecularSize + 0.15,
    specRaw
  );
  float specularMask = mix(specRaw, specCut, uSpecularHardness);
  finalColor += uSpecular.rgb * specularMask;
  // Reuse our existing noise map for patchy breaker foam and trailing lace.
  // Foam is applied after reflections/specular so whitewater stays diffuse.
  float laceNoise = texture2D(uShoreNoise, vBaseXZ * 0.38
    + vec2(uTime * 0.024, -uTime * 0.018)).r;
  float surfMask = surfFoamDepth(pixelCoast.x, pixelCoast.w, vBaseXZ, uTime, laceNoise);
  float whitecap = smoothstep(0.22, 0.4, fragmentWaveHeight)
    * smoothstep(0.57, 0.78, laceNoise) * smoothstep(8.0, 24.0, pixelCoast.x) * 0.28;
  finalColor = mix(finalColor, uIntersection.rgb, max(surfMask, whitecap) * uIntersection.a);
  shoreAlpha = max(shoreAlpha, surfMask * 0.88);
  // A zero-overlap coast deliberately excludes landward water. Clip foam
  // against the real bed too, so broad endcap cells cannot flash on dry sand.
  shoreAlpha *= mix(smoothstep(0.0, 0.06, pixelCoast.w), 1.0, uLandRunup);

  // Main-light shadow attenuation, with Unity's authored translucent black
  // overlay. Three supplies the live directional shadow map to this material.
  float shadowAttenuation = 1.0;
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    DirectionalLightShadow shadowData = directionalLightShadows[0];
    shadowAttenuation = getShadow(
      directionalShadowMap[0],
      shadowData.shadowMapSize,
      shadowData.shadowIntensity,
      shadowData.shadowBias,
      shadowData.shadowRadius,
      vDirectionalShadowCoord[0]
    );
  #endif
  finalColor = mix(
    finalColor,
    uShadow.rgb,
    (1.0 - shadowAttenuation) * uShadow.a
  );

  // Unity linear fog (Three's stock Fog chunk uses smoothstep instead).
  #ifdef USE_FOG
    float fogFactor = saturate((vViewDepth - fogNear) / max(fogFar - fogNear, 0.000001));
    if (uHasHorizonSky < 0.5 || uFogWithSky > 0.5) finalColor = mix(finalColor, fogColor, fogFactor);
  #endif

  // With refraction enabled, MatrixRex outputs shore fade alone as material
  // alpha—not the shallow/deep color alpha multiplied by it.
  // Feather the detailed ribbon into the continuous far surface. These are
  // presentation edges only; the shoreline, waves and swim sampler stay exact.
  float outerFade = 1.0 - smoothstep(uOceanWidth * 0.72, uOceanWidth, vShoreDistance);
  float tailFade = smoothstep(0.0, 0.06, vOceanAlong) * (1.0 - smoothstep(0.94, 1.0, vOceanAlong));
  shoreAlpha *= outerFade * tailFade;
  gl_FragColor = vec4(finalColor, shoreAlpha);
  #include <colorspace_fragment>
}
`;

// The far sea disk and the cropped sky dome share the same edge vertices,
// world height and projection. There is no separately positioned horizon band.
const HORIZON_VERTEX = /* glsl */ `
uniform mat4 uHorizonCameraWorld;
varying vec3 vSeaOrigin;
varying vec3 vSeaRay;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  vSeaOrigin = isOrthographic
    ? (uHorizonCameraWorld * vec4(view.xy, 0.0, 1.0)).xyz : uHorizonCameraWorld[3].xyz;
  vSeaRay = world.xyz - vSeaOrigin;
  // Exactly the same transform as the sky's shared edge vertices.
  gl_Position = projectionMatrix * view;
  gl_Position.z = gl_Position.w;
}
`;

const HORIZON_FRAGMENT = /* glsl */ `
uniform sampler2D uCoastMap;
uniform vec4 uCoastBounds;
uniform float uHasCoastMap;
uniform vec3 uNearColor;
uniform vec3 uFarFogColor;
uniform float uTime;
uniform float uSeaLevel;
uniform mat4 uHorizonProjection;
uniform mat4 uHorizonCameraWorld;
uniform float uBackdropRadius;
uniform sampler2D uHorizonSky;
uniform mat3 uHorizonSkyTransform;
uniform float uHasHorizonSky;
varying vec3 vSeaOrigin;
varying vec3 vSeaRay;
uniform float uFogWithSky;
uniform vec3 fogColor;
uniform float fogNear;
uniform float fogFar;
uniform vec4 uWave1;
uniform vec2 uWave1Dir;
uniform vec4 uWave2;
uniform vec2 uWave2Dir;
uniform vec4 uPeak;
${SWELL_GLSL}
void main() {
  vec3 ray = normalize(vSeaRay);
  if (abs(ray.y) < 0.000001) discard;
  float travel = (uSeaLevel - vSeaOrigin.y) / ray.y;
  if (travel <= 0.0) discard;
  vec3 world = vSeaOrigin + ray * travel;
  // The far-sea fill must not paint an opaque mirror over the shallow seabed
  // revealed by the main water's transparent shore. Share its real bed field.
  float bedAlpha = 1.0;
  vec2 coastUv = (world.xz - uCoastBounds.xy) / uCoastBounds.zw;
  if (uHasCoastMap > 0.5 && all(greaterThanEqual(coastUv, vec2(0.0)))
      && all(lessThanEqual(coastUv, vec2(1.0)))) {
    bedAlpha = smoothstep(0.03, 0.12, texture2D(uCoastMap, coastUv).w);
  }
  vec4 view = viewMatrix * vec4(world, 1.0);
  vec4 clip = uHorizonProjection * view;
  // The plane can reach beyond the geometry draw distance. Keep correct depth
  // against nearby land; clamp only the distant continuation to the far plane.
  gl_FragDepth = clamp(clip.z / clip.w * 0.5 + 0.5, 0.0, 0.9999999);
  float viewDepth = -view.z;
  float horizon = smoothstep(180.0, 650.0, viewDepth);
  vec3 farColor = uFarFogColor;
  float reflectance = horizon;
  if (uHasHorizonSky > 0.5) {
    // Reflect the real sky and islands in the sea. At the horizon these rays
    // meet the same painted shoreline; no colour mask or fog hides the join.
    // Intersect the mirrored camera ray with the same physical sky dome.
    // Its Y=seaLevel cut and this plane share an exact boundary.
    vec3 reflectedRay = vec3(ray.x, -ray.y, ray.z);
    vec3 origin = vec3(vSeaOrigin.x - uHorizonCameraWorld[3].x,
      uSeaLevel - vSeaOrigin.y, vSeaOrigin.z - uHorizonCameraWorld[3].z);
    float b = dot(origin, reflectedRay);
    float exitDistance = -b + sqrt(max(0.0, b*b - dot(origin, origin) + uBackdropRadius*uBackdropRadius));
    vec3 hit = origin + reflectedRay * exitDistance;
    float longitude = dot(hit.xz, hit.xz) > 0.00000001 ? atan(hit.z, -hit.x) / 6.28318530718 : 0.0;
    vec2 skyUv = (uHorizonSkyTransform * vec3(longitude,
      0.5 + asin(clamp(hit.y / uBackdropRadius, 0.0, 1.0)) / 3.14159265359, 1.0)).xy;
    vec2 dx = dFdx(skyUv), dy = dFdy(skyUv);
    float wrap = max(abs(uHorizonSkyTransform[0][0]), 1.0);
    dx.x -= round(dx.x / wrap) * wrap; dy.x -= round(dy.x / wrap) * wrap;
    farColor = textureGrad(uHorizonSky, skyUv, dx, dy).rgb;
    reflectance = 0.02 + 0.98 * pow(clamp(1.0 - abs(ray.y), 0.0, 1.0), 5.0);
  }
  vec3 color = mix(uNearColor, farColor, reflectance);
  if (horizon < 1.0) {
    vec3 swell = vec3(0.0); vec2 slope = vec2(0.0);
    coastSwells(world.xz,32.0,uTime,uWave1,uWave1Dir,uWave2,uWave2Dir,swell,slope);
    color = mix(color,uPeak.rgb,clamp(swell.y*1.8,0.0,1.0)*uPeak.a*(1.0-horizon));
    color *= 1.0 + clamp(dot(slope,vec2(-0.8,0.3)),-0.08,0.08)*(1.0-horizon);
  }
  #ifdef USE_FOG
    float fogFactor = clamp((viewDepth - fogNear) / max(fogFar - fogNear, 0.000001), 0.0, 1.0);
    if (uHasHorizonSky < 0.5 || uFogWithSky > 0.5) color = mix(color, fogColor, fogFactor);
  #endif
  gl_FragColor = vec4(color, bedAlpha);
  #include <colorspace_fragment>
}
`;

function cloneParams(source: UnityOceanParams): UnityOceanParams {
  return {
    ...source,
    shallow: { ...source.shallow },
    deep: { ...source.deep },
    peak: { ...source.peak },
    shadow: { ...source.shadow },
    specular: { ...source.specular },
    intersection: { ...source.intersection },
  };
}

function unit2(x: number, z: number, fallbackX = 1, fallbackZ = 0): [number, number] {
  const length = Math.hypot(x, z);
  if (length < 1e-7) return [fallbackX, fallbackZ];
  return [x / length, z / length];
}

function evaluateWavePair(
  x: number,
  z: number,
  time: number,
  p: UnityOceanParams,
  sourceZSign = 1,
  attenuation = 1,
): WaveEvaluation {
  let height = 0;
  let dx = 0;
  let dz = 0;
  let nx = 0;
  let ny = 0;
  let nz = 0;
  const waves: [number, number, number, number, number, number][] = [
    [p.wave1Length, p.wave1Height, p.wave1Speed, p.wave1DirX, p.wave1DirZ, p.wave1Sharpness],
    [p.wave2Length, p.wave2Height, p.wave2Speed, p.wave2DirX, p.wave2DirZ, p.wave2Sharpness],
    [17, (Math.abs(p.wave1Height) + Math.abs(p.wave2Height)) * 0.16, 0.65, 0.8, 0.6 * sourceZSign, 0.45],
    [7.1, (Math.abs(p.wave1Height) + Math.abs(p.wave2Height)) * 0.072, 0.82, -0.4, 0.9165 * sourceZSign, 0.35],
  ];
  for (const [length, waveHeight, speed, rawX, rawSourceZ, sharpness] of waves) {
    const k = TAU / Math.max(length, 0.01);
    const rawZ = rawSourceZ * sourceZSign;
    const directionLength=Math.hypot(rawX,rawZ);
    const [dirX, dirZ] = directionLength<0.00001?[1,0]:[rawX/directionLength,rawZ/directionLength];
    const phi = (x * dirX + z * dirZ) * k - Math.sqrt(GRAVITY * k) * time * speed;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    const amplitude = waveHeight * attenuation;
    height += amplitude * cosPhi;
    const q = Math.min(Math.max(sharpness, 0), 0.75, 0.35/Math.max(k*Math.abs(amplitude),0.001));
    dx -= dirX * amplitude * q * sinPhi;
    dz -= dirZ * amplitude * q * sinPhi;
    nx += dirX * k * amplitude * sinPhi / Math.max(1 - q * k * amplitude * cosPhi, 0.35);
    nz += dirZ * k * amplitude * sinPhi / Math.max(1 - q * k * amplitude * cosPhi, 0.35);
  }
  ny = 1;
  const normalLength = Math.hypot(nx, ny, nz) || 1;
  return {
    height,
    dx,
    dz,
    nx: nx / normalLength,
    ny: ny / normalLength,
    nz: nz / normalLength,
  };
}

function resampleShore(
  coarse: ShoreSample[],
  fallbackX: number,
  fallbackZ: number,
  sampleMetres = SHORE_SAMPLE_METRES,
): DenseShoreSample[] {
  if (coarse.length === 0) {
    return [
      { x: -1, z: 0, sx: fallbackX, sz: fallbackZ, beachSlope: 0, bedSlope: 0, arc: 0 },
      { x: 1, z: 0, sx: fallbackX, sz: fallbackZ, beachSlope: 0, bedSlope: 0, arc: 2 },
    ];
  }
  if (coarse.length === 1) {
    const c = coarse[0];
    const tangentX = -fallbackZ;
    const tangentZ = fallbackX;
    return [
      { ...c, x: c.x - tangentX, z: c.z - tangentZ, sx: fallbackX, sz: fallbackZ, arc: 0 },
      { ...c, x: c.x + tangentX, z: c.z + tangentZ, sx: fallbackX, sz: fallbackZ, arc: 2 },
    ];
  }
  const cumulative = [0];
  for (let i = 1; i < coarse.length; i++) {
    cumulative.push(cumulative[i - 1] + Math.hypot(
      coarse[i].x - coarse[i - 1].x,
      coarse[i].z - coarse[i - 1].z,
    ));
  }
  const total = cumulative[cumulative.length - 1];
  const count = Math.max(2, Math.ceil(total / sampleMetres) + 1);
  const dense: DenseShoreSample[] = [];
  let segment = 0;
  for (let i = 0; i < count; i++) {
    const arc = (i / (count - 1)) * total;
    while (segment < cumulative.length - 2 && cumulative[segment + 1] < arc) segment++;
    const a = coarse[segment];
    const b = coarse[Math.min(segment + 1, coarse.length - 1)];
    const segmentLength = cumulative[segment + 1] - cumulative[segment] || 1;
    const t = THREE.MathUtils.clamp((arc - cumulative[segment]) / segmentLength, 0, 1);
    dense.push({
      x: THREE.MathUtils.lerp(a.x, b.x, t),
      z: THREE.MathUtils.lerp(a.z, b.z, t),
      sx: THREE.MathUtils.lerp(a.sx, b.sx, t),
      sz: THREE.MathUtils.lerp(a.sz, b.sz, t),
      beachSlope: THREE.MathUtils.lerp(a.beachSlope, b.beachSlope, t),
      bedSlope: THREE.MathUtils.lerp(a.bedSlope, b.bedSlope, t),
      arc,
    });
  }
  // Recompute local seaward normals from the resampled curve, choosing the
  // perpendicular that agrees with the authored/global sea direction.
  for (let i = 0; i < dense.length; i++) {
    const before = dense[Math.max(0, i - 1)];
    const after = dense[Math.min(dense.length - 1, i + 1)];
    const [tx, tz] = unit2(after.x - before.x, after.z - before.z, -fallbackZ, fallbackX);
    let sx = tz;
    let sz = -tx;
    const authored = unit2(dense[i].sx, dense[i].sz, fallbackX, fallbackZ);
    const refX = Math.abs(authored[0]) + Math.abs(authored[1]) > 0 ? authored[0] : fallbackX;
    const refZ = Math.abs(authored[0]) + Math.abs(authored[1]) > 0 ? authored[1] : fallbackZ;
    if (sx * refX + sz * refZ < 0) {
      sx = -sx;
      sz = -sz;
    }
    dense[i].sx = sx;
    dense[i].sz = sz;
  }
  return dense;
}

/**
 * Preserve Unity Beachfront's authored rows one-for-one. Its playable ribbon
 * deliberately alternates 5/3m and 5/2m intervals so every original 5m
 * course frame remains a vertex; uniformly resampling those rows moves the
 * shoreline and no longer reproduces the source mesh.
 */
function preserveShoreRows(
  coarse: ShoreSample[],
  fallbackX: number,
  fallbackZ: number,
): DenseShoreSample[] {
  const dense: DenseShoreSample[] = coarse.map((sample) => ({ ...sample, arc: 0 }));
  for (let index = 1; index < dense.length; index++) {
    dense[index].arc = dense[index - 1].arc + Math.hypot(
      dense[index].x - dense[index - 1].x,
      dense[index].z - dense[index - 1].z,
    );
  }
  for (let index = 0; index < dense.length; index++) {
    const before = dense[Math.max(0, index - 1)];
    const after = dense[Math.min(dense.length - 1, index + 1)];
    const [tx, tz] = unit2(
      after.x - before.x,
      after.z - before.z,
      -fallbackZ,
      fallbackX,
    );
    let sx = tz;
    let sz = -tx;
    const [authoredX, authoredZ] = unit2(
      dense[index].sx,
      dense[index].sz,
      fallbackX,
      fallbackZ,
    );
    if (sx * authoredX + sz * authoredZ < 0) {
      sx = -sx;
      sz = -sz;
    }
    dense[index].sx = sx;
    dense[index].sz = sz;
  }
  return dense;
}

function extendUnityShoreTails(coarse: ShoreSample[]): ShoreSample[] {
  if (coarse.length < 2) return coarse;
  const first = coarse[0];
  // The 371-row playable ribbon retains 149 exact 5m course frames among its
  // alternating 3/2 subdivisions. Unity derives tail headings from those
  // source frames (indices 3 and length-3), not the immediately adjacent
  // dense rows.
  const exactBeachfront = coarse.length === UNITY_BEACHFRONT_PLAYABLE_SHORE_SAMPLES;
  const second = coarse[exactBeachfront ? 3 : 1];
  const last = coarse[coarse.length - 1];
  const beforeLast = coarse[coarse.length - (exactBeachfront ? 3 : 2)];
  const [firstTx, firstTz] = unit2(second.x - first.x, second.z - first.z);
  const [lastTx, lastTz] = unit2(last.x - beforeLast.x, last.z - beforeLast.z);
  const extended: ShoreSample[] = [];
  for (let index = 50; index > 0; index--) {
    extended.push({
      ...first,
      x: first.x - firstTx * index * 2,
      z: first.z - firstTz * index * 2,
    });
  }
  extended.push(...coarse);
  for (let index = 1; index <= 400; index++) {
    extended.push({
      ...last,
      x: last.x + lastTx * index * 2,
      z: last.z + lastTz * index * 2,
    });
  }
  return extended;
}

function setOceanAttributes(
  geometry: THREE.BufferGeometry,
  shoreDistances: Float32Array,
  tangents: Float32Array,
): void {
  geometry.setAttribute("aShoreDistance", new THREE.BufferAttribute(shoreDistances, 1));
  geometry.setAttribute("aOceanTangent", new THREE.BufferAttribute(tangents, 4));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  if (geometry.boundingSphere) geometry.boundingSphere.radius += 16;
}

function makeRibbonGeometry(
  shore: DenseShoreSample[],
  seaLevel: number,
  lateralSegments = LATERAL_SEGMENTS,
  tangentW = -1,
  oceanWidth = OCEAN_WIDTH,
  shoreOverlap = SHORE_OVERLAP,
): THREE.BufferGeometry {
  const rows = lateralSegments + 1;
  const count = shore.length * rows;
  const positions = new Float32Array(count * 3);
  const shoreDistances = new Float32Array(count);
  const along = new Float32Array(count);
  const tangents = new Float32Array(count * 4);
  for (let i = 0; i < shore.length; i++) {
    const sample = shore[i];
    for (let r = 0; r < rows; r++) {
      // Unity columns run offshore -> land overlap in its right-vector
      // coordinate. `d` is positive seaward here. Reversing that order flips
      // every triangle down and Cull Back silently removes the ribbon.
      const d = oceanWidth
        - (r / lateralSegments) * (oceanWidth + shoreOverlap);
      const vertex = i * rows + r;
      positions[vertex * 3] = sample.x + sample.sx * d;
      positions[vertex * 3 + 1] = seaLevel + RIBBON_Y_OFFSET;
      positions[vertex * 3 + 2] = sample.z + sample.sz * d;
      shoreDistances[vertex] = d;
      along[vertex] = i / Math.max(1, shore.length - 1);
      // The tangent points landward; handedness follows the actual row
      // orientation so either shore side and mirrored courses face upward.
      tangents[vertex * 4] = -sample.sx;
      tangents[vertex * 4 + 1] = 0;
      tangents[vertex * 4 + 2] = -sample.sz;
      tangents[vertex * 4 + 3] = tangentW;
    }
  }
  const indices: number[] = [];
  for (let i = 0; i < shore.length - 1; i++) {
    for (let r = 0; r < lateralSegments; r++) {
      const a = i * rows + r;
      const b = a + rows;
      if (tangentW > 0) {
        // C=diag(1,1,-1) has negative determinant, so source triangle order
        // must reverse when the Unity Beachfront rows enter Three space.
        indices.push(a, a + 1, b, a + 1, b + 1, b);
      } else {
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  setOceanAttributes(geometry, shoreDistances, tangents);
  geometry.setAttribute("aOceanAlong", new THREE.BufferAttribute(along, 1));
  return geometry;
}

/** Fixed columns prevent a wide headland turn from shearing whole rows across
 * the beach. Only its clipped boundary moves; interior cells remain aligned. */
function makeParallelRibbonGeometry(
  shore: DenseShoreSample[], seaLevel: number, direction: readonly number[],
  focus: readonly number[], oceanWidth: number, spacing: number, tangentW: number, widest = Infinity,
): THREE.BufferGeometry {
  const [sx,sz]=direction;
  const lateral=shore.map(p=>p.x*sx+p.z*sz);
  const min=Math.min(...lateral),max=Math.max(...lateral)+oceanWidth;
  const focusMin=THREE.MathUtils.clamp(focus[0],min,max),focusMax=THREE.MathUtils.clamp(focus[1],min,max);
  const columns:number[]=[];
  let step=spacing;
  for(let x=focusMin-step;x>min;x-=step){columns.unshift(x);step=Math.min(widest,step*1.35);}
  for(let x=focusMin;x<=focusMax&&x<max;x+=spacing)columns.push(x);
  step=spacing;
  for(let x=focusMax+step;x<max;x+=step){columns.push(x);step=Math.min(widest,step*1.35);}
  columns.push(max);
  const positions:number[]=[],distances:number[]=[],along:number[]=[],tangents:number[]=[],indices:number[]=[];
  let previous:{x:number;index:number}[]=[];
  for(let row=0;row<shore.length;row++){
    const s=shore[row],start=lateral[row],current:{x:number;index:number}[]=[];
    for(const x of [start,...columns.filter(x=>x>start+1e-5)]){
      const d=x-start,index=distances.length;
      positions.push(s.x+sx*d,seaLevel+RIBBON_Y_OFFSET,s.z+sz*d);
      distances.push(d);along.push(row/(shore.length-1));tangents.push(-sx,0,-sz,tangentW);
      current.push({x,index});
    }
    // Zipper the two clipped rows. Interior columns coincide, so triangles
    // stay small at every actual shore, including the end of the headland.
    let a=0,b=0;
    const triangle=(x:number,y:number,z:number)=>tangentW>0?indices.push(x,z,y):indices.push(x,y,z);
    while(previous.length&&(a<previous.length-1||b<current.length-1)){
      if(b===current.length-1||(a<previous.length-1&&previous[a+1].x<=current[b+1].x)){
        triangle(previous[a].index,previous[a+1].index,current[b].index);a++;
      }else{
        triangle(previous[a].index,current[b+1].index,current[b].index);b++;
      }
    }
    previous=current;
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  setOceanAttributes(geometry,new Float32Array(distances),new Float32Array(tangents));
  geometry.setAttribute('aOceanAlong',new THREE.Float32BufferAttribute(along,1));
  return geometry;
}


function rgbaUniform(color: OceanColor): THREE.Vector4 {
  return new THREE.Vector4(color.r, color.g, color.b, color.a);
}

function solidTexture(r: number, g: number, b: number, a = 255): THREE.DataTexture {
  const texture = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1, THREE.RGBAFormat);
  texture.needsUpdate = true;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  return texture;
}

export class UnityOcean {
  readonly group = new THREE.Group();
  readonly params = cloneParams(UNITY_OCEAN_DEFAULTS);
  readonly debug: OceanDebug;
  readonly stats: OceanStats;
  readonly seaLevel: number;
  readonly shore: DenseShoreSample[];
  private readonly sourceZSign: number;

  quality: OceanQuality;
  reflectionScale = 0.3;
  prepassScale = 1;
  private readonly prepassMaxHeight: number | undefined;
  private readonly withReflectionScene: CoastWaterOpts["withReflectionScene"];
  private readonly withRefractionScene: CoastWaterOpts["withRefractionScene"];
  private primaryPrepassSize = false;

  private readonly oceanMaterial: THREE.ShaderMaterial;
  private readonly horizonMaterial: THREE.ShaderMaterial;
  private readonly ribbon: THREE.Mesh;
  private readonly horizon: THREE.Mesh;
  private readonly ownedTextures: THREE.Texture[] = [];
  private readonly fallbackColor = solidTexture(0, 63, 128);
  private readonly fallbackDepth = solidTexture(255, 255, 255);
  private readonly reflectionMatrix = new THREE.Matrix4();
  private reflectionCamera: THREE.PerspectiveCamera | THREE.OrthographicCamera | null = null;
  private reflectedSource: THREE.Camera | null = null;
  private reflectionRenderTarget: THREE.WebGLRenderTarget | null = null;
  private prepassRenderTarget: THREE.WebGLRenderTarget | null = null;
  private nativeBufferWidth = 1;
  private nativeBufferHeight = 1;
  private nativePixelRatio = 1;
  private bufferWidth = 1;
  private bufferHeight = 1;
  private preCrtWidth: number | null = null;
  private preCrtHeight: number | null = null;
  private time = 0;
  private readonly swell: CoastWaterOpts["swell"];
  /** Times the authored wave height in force now. */
  private waveScale = 1;
  private disposed = false;
  private currentSkyUrl = "";
  private pendingTextureLoads = 0;
  private textureLoadFailed = false;
  private visibilityGl:WebGL2RenderingContext|null=null;
  private visibilityQuery:WebGLQuery|null=null;
  private visibilityQueryActive=false;
  private waterOccluded=false;
  private visibilityCamera=new THREE.Vector3(Infinity,Infinity,Infinity);
  private readonly prepassHidden: THREE.Object3D[] = [];
  private primaryPass: OceanPrimaryPass | null = null;
  private readonly primarySizeScratch = new THREE.Vector2();
  private shoreField: ShoreField | null = null;
  private readonly landRunup: boolean;

  constructor(opts: CoastWaterOpts) {
    if (opts.prepassMaxHeight !== undefined &&
      (!Number.isSafeInteger(opts.prepassMaxHeight) || opts.prepassMaxHeight < 1))
      throw new RangeError("Ocean refraction height limit must be a positive integer");
    this.prepassMaxHeight = opts.prepassMaxHeight;
    this.withReflectionScene = opts.withReflectionScene;
    this.withRefractionScene = opts.withRefractionScene;
    this.seaLevel = opts.seaLevel;
    this.swell = opts.swell;
    if (this.swell) this.waveScale = this.swell[2];
    this.landRunup = (opts.shoreOverlap ?? SHORE_OVERLAP) > 0;
    this.quality = opts.quality ?? detectQuality();
    const lite = this.quality === "lite";
    const exactUnitySource = opts.sourceCoordinates === "unity";
    // The source Beachfront is converted with C=diag(1,1,-1). Native web
    // levels keep their existing Three coordinate convention even when they
    // reuse Unity's finite ocean-tail layout.
    this.sourceZSign = exactUnitySource ? UNITY_SOURCE_TO_THREE_Z : 1;
    const fallbackDirection = unit2(opts.shoreDirX, opts.shoreDirZ);
    const shoreSampleMetres = Math.max(
      0.25,
      opts.shoreSampleMetres ?? SHORE_SAMPLE_METRES,
    );
    const requestedLateralSegments = Math.max(
      1,
      Math.round(opts.lateralSegments ?? LATERAL_SEGMENTS),
    );
    const ribbonLateralSegments = lite
      ? Math.min(64, requestedLateralSegments)
      : requestedLateralSegments;
    const sourceShore = opts.extendUnityTails
      ? extendUnityShoreTails(opts.shore)
      : opts.shore;
    this.shore = exactUnitySource && opts.extendUnityTails && !lite
      ? preserveShoreRows(sourceShore, fallbackDirection[0], fallbackDirection[1])
      : resampleShore(
          sourceShore,
          fallbackDirection[0],
          fallbackDirection[1],
          lite ? Math.max(4, shoreSampleMetres) : shoreSampleMetres,
        );
    const renderShore = lite
      ? this.shore.filter(
          (_, index) => index % 2 === 0 || index === this.shore.length - 1,
        )
      : this.shore;
    this.debug = {
      water: true,
      horizon: true,
      reflection: !lite,
      prepass: !lite,
      refraction: !lite,
      caustics: !lite,
      intersection: !lite,
      freeze: false,
      wireframe: false,
    };
    if (lite) {
      this.reflectionScale = 0.15;
      this.prepassScale = 0.5;
    }

    this.ownedTextures.push(this.fallbackColor, this.fallbackDepth);
    const normalMap = this.loadTexture("normal-2.png", false);
    const shoreNoise = this.loadTexture("noise-1.png", false);
    const intersectionNoise = this.loadTexture("noise-3.png", false);
    const causticsDistortion = this.loadTexture("noise-4.png", false);
    const caustics = this.loadTexture("caustic-1.png", false);

    this.oceanMaterial = new THREE.ShaderMaterial({
      name: "Unity MatrixRex ocean",
      vertexShader: OCEAN_VERTEX,
      fragmentShader: OCEAN_FRAGMENT,
      fog: true,
      lights: true,
      transparent: true,
      // MatrixRex's transparent beach forward pass is SrcAlpha blend,
      // ZWrite Off, Cull Back.
      depthWrite: false,
      side: THREE.FrontSide,
      uniforms: {
        ...THREE.UniformsUtils.merge([
          THREE.UniformsLib.fog,
          THREE.UniformsLib.lights,
        ]),
        // UniformsUtils.merge clones Texture wrappers. These samplers must
        // reference our owned textures directly: otherwise dispose() frees
        // unused originals while the rendered clones retain GPU allocations
        // on every editor rebuild (and every coastal level switch).
        uTime: { value: 0 },
        uSurf: { value: new THREE.Vector4() },
        uLandRunup: { value: this.landRunup ? 1 : 0 },
        uCoastMap: { value: this.fallbackColor },
        uCoastBounds: { value: new THREE.Vector4(0, 0, 1, 1) },
        uHasCoastMap: { value: 0 },
        uSeaLevel: { value: this.seaLevel },
        uOceanWidth: { value: Math.max(1, opts.oceanWidth ?? OCEAN_WIDTH) },
        uHasHorizonSky: { value: 0 },
        uFogWithSky: { value: 0 },
        uWave1: { value: new THREE.Vector4() },
        uWave1Dir: { value: new THREE.Vector2() },
        uWave2: { value: new THREE.Vector4() },
        uWave2Dir: { value: new THREE.Vector2() },
        uNormalMap: { value: normalMap },
        uShoreNoise: { value: shoreNoise },
        uIntersectionNoise: { value: intersectionNoise },
        uCausticsDistortionMap: { value: causticsDistortion },
        uCausticsMap: { value: caustics },
        uSceneColor: { value: this.fallbackColor },
        uSceneDepth: { value: this.fallbackDepth },
        uReflection: { value: this.fallbackColor },
        uReflectionMatrix: { value: this.reflectionMatrix },
        uViewport: { value: new THREE.Vector2(1, 1) },
        uCameraNear: { value: 0.1 },
        uCameraFar: { value: 1000 },
        uInverseProjection: { value: new THREE.Matrix4() },
        uInverseView: { value: new THREE.Matrix4() },
        uHasPrepass: { value: 0 },
        uHasReflection: { value: 0 },
        uRefractionOn: { value: 0 },
        uCausticsOn: { value: 0 },
        uIntersectionOn: { value: 0 },
        uShallow: { value: rgbaUniform(this.params.shallow) },
        uDeep: { value: rgbaUniform(this.params.deep) },
        uDepthDistance: { value: this.params.depthDistance },
        uDistanceStart: { value: this.params.distanceStart },
        uDistanceFade: { value: this.params.distanceFade },
        uShoreFadeSmoothness: { value: this.params.shoreFadeSmoothness },
        uPeak: { value: rgbaUniform(this.params.peak) },
        uNormalStrength: { value: this.params.normalStrength },
        uNormalPan: { value: this.params.normalPan },
        uNormalScale: { value: this.params.normalScale },
        uNormalDistanceStrength: { value: this.params.normalDistanceStrength },
        uShadow: { value: rgbaUniform(this.params.shadow) },
        uSpecular: { value: rgbaUniform(this.params.specular) },
        uSpecularSpread: { value: this.params.specularSpread },
        uSpecularHardness: { value: this.params.specularHardness },
        uSpecularSize: { value: this.params.specularSize },
        uRefractionStrength: { value: this.params.refractionStrength },
        uRefractionDistance: { value: this.params.refractionDistance },
        uRefractionFade: { value: this.params.refractionFade },
        uReflectionStrength: { value: this.params.reflectionStrength },
        uReflectionFresnel: { value: this.params.reflectionFresnel },
        uReflectionDistortion: { value: this.params.reflectionDistortion },
        uCausticsDepth: { value: this.params.causticsDepth },
        uCausticsPan: { value: this.params.causticsPan },
        uCausticsScale: { value: this.params.causticsScale },
        uCausticsStrength: { value: this.params.causticsStrength },
        uCausticsDistortion: { value: this.params.causticsDistortion },
        uCausticsDistortionScale: { value: this.params.causticsDistortionScale },
        uCausticsStart: { value: this.params.causticsStart },
        uCausticsFade: { value: this.params.causticsFade },
        uIntersection: { value: rgbaUniform(this.params.intersection) },
        uIntersectionWidth: { value: this.params.intersectionWidth },
        uIntersectionDissolve: { value: this.params.intersectionDissolve },
        uIntersectionScale: { value: this.params.intersectionScale },
        uIntersectionTile: { value: this.params.intersectionTile },
        uIntersectionPan: {
          value: new THREE.Vector2(this.params.intersectionPanX, this.params.intersectionPanY),
        },
        uIntersectionDistortion: { value: this.params.intersectionDistortion },
        uIntersectionSmoothness: { value: this.params.intersectionSmoothness },
        uIntersectionInvert: { value: this.params.intersectionInvert },
        uIntersectionGradient: { value: this.params.intersectionGradient },
        uIntersectionEdgeFade: { value: this.params.intersectionEdgeFade },
        uShorelineEnabled: { value: this.params.shorelineEnabled },
        uShorelineAlpha: { value: this.params.shorelineAlpha },
        uSourceZSign: { value: this.sourceZSign },
        uReflectionFlipX: {
          value: 1,
        },
        uMainLightDirection: {
          value: new THREE.Vector3(
            -0.7557116095,
            0.6441236771,
            0.1183413868 * this.sourceZSign,
          ),
        },
      },
    });

    this.horizonMaterial = new THREE.ShaderMaterial({
      name: "Unity ocean horizon fill",
      vertexShader: HORIZON_VERTEX,
      fragmentShader: HORIZON_FRAGMENT,
      fog: true,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uTime: { value: 0 },
          uSourceZSign: { value: this.sourceZSign },
          uNearColor: {
            value: new THREE.Color(this.params.deep.r, this.params.deep.g, this.params.deep.b),
          },
          uFarFogColor: { value: new THREE.Color(0.58, 0.79, 0.88) },
          uSeaLevel: { value: this.seaLevel },
          uHorizonCameraWorld: { value: new THREE.Matrix4() },
          uBackdropRadius: { value: 4096 },
          uHorizonProjection: { value: new THREE.Matrix4() },
          uHorizonSky: { value: this.fallbackColor },
          uHorizonSkyTransform: { value: new THREE.Matrix3() },
        },
      ]),
    });

    for(const key of ['uWave1','uWave1Dir','uWave2','uWave2Dir','uPeak','uHasHorizonSky','uFogWithSky','uCoastMap','uCoastBounds','uHasCoastMap'])
      this.horizonMaterial.uniforms[key]=this.oceanMaterial.uniforms[key];

    // Inland routes may descend below an elevated opening lagoon. Keep their
    // far sea on the authored side of the shore instead of under the whole level.
    const shorelineHorizon = opts.horizonMode === "shoreline";
    const direction = opts.ribbonDirection && unit2(...opts.ribbonDirection);
    const geometryShore = direction ? renderShore.map(row=>({...row,sx:direction[0],sz:direction[1]})) : renderShore;
    const horizonShore = opts.horizonOffset ? geometryShore.map(row=>({...row,x:row.x+row.sx*opts.horizonOffset!,z:row.z+row.sz*opts.horizonOffset!})) : geometryShore;
    this.horizon = new THREE.Mesh(
      shorelineHorizon
        ? makeRibbonGeometry(horizonShore, this.seaLevel, 1, -1, SEA_BACKDROP_RADIUS * 2, 0)
        : createSeaDiskGeometry(),
      this.horizonMaterial,
    );
    this.horizon.name = "Unity ocean horizon fill";
    this.horizon.frustumCulled = false;
    this.horizon.renderOrder = -20;
    this.horizon.onBeforeRender = (_renderer, _scene, view) => {
      (this.horizonMaterial.uniforms.uHorizonCameraWorld.value as THREE.Matrix4).copy(view.matrixWorld);
      (this.horizonMaterial.uniforms.uHorizonProjection.value as THREE.Matrix4).copy(view.projectionMatrix);
      const e = view.matrixWorld.elements;
      const radius = seaBackdropRadius(e[13], this.seaLevel, view);
      this.horizonMaterial.uniforms.uBackdropRadius.value = radius;
      if (!shorelineHorizon) {
        this.horizon.matrixWorld.makeScale(radius, radius, radius);
        this.horizon.matrixWorld.setPosition(e[12], this.seaLevel, e[14]);
      }
    };

    // Winding and tangent handedness follow the actual shoreline, including
    // courses reflected in X. Shader source coordinates alone cannot tell
    // which side of an arbitrarily authored shore contains the ocean.
    const firstRow = geometryShore[0];
    const secondRow = geometryShore[1] ?? firstRow;
    const shoreHandedness = firstRow && secondRow
      ? (secondRow.z - firstRow.z) * firstRow.sx - (secondRow.x - firstRow.x) * firstRow.sz
      : 0;
    const ribbonTangentW = Math.abs(shoreHandedness) > 1e-8
      ? Math.sign(shoreHandedness)
      : -this.sourceZSign;
    this.ribbon = new THREE.Mesh(
      direction && opts.ribbonFocus ? makeParallelRibbonGeometry(
        geometryShore, this.seaLevel, direction, opts.ribbonFocus,
        Math.max(1,opts.oceanWidth??OCEAN_WIDTH),
        Math.max(lite?4:2,(opts.ribbonFocus[1]-opts.ribbonFocus[0])/ribbonLateralSegments),ribbonTangentW,opts.ribbonStep,
      ) : makeRibbonGeometry(
        geometryShore,
        this.seaLevel,
        ribbonLateralSegments,
        ribbonTangentW,
        Math.max(1, opts.oceanWidth ?? OCEAN_WIDTH),
        Math.max(0, opts.shoreOverlap ?? SHORE_OVERLAP),
      ),
      this.oceanMaterial,
    );
    this.ribbon.name = "Unity curved shoreline ocean ribbon";
    this.ribbon.frustumCulled = false;
    // Query the real wave surface against the completed opaque depth buffer.
    // Hidden sea under a level must not cause two additional world renders.
    // Keep drawing the ribbon: its next query detects exposure without waiting
    // for a CPU guess about terrain/shoreline occlusion.
    this.ribbon.onBeforeRender=renderer=>{
      const gl=renderer.getContext() as WebGL2RenderingContext;
      if(this.visibilityQuery||gl.isContextLost()||!(this.debug.reflection||this.debug.prepass))return;
      this.visibilityGl=gl;this.visibilityQuery=gl.createQuery();
      if(this.visibilityQuery){gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE,this.visibilityQuery);this.visibilityQueryActive=true;}
    };
    this.ribbon.onAfterRender=()=>{
      if(this.visibilityQueryActive){this.visibilityGl!.endQuery(this.visibilityGl!.ANY_SAMPLES_PASSED_CONSERVATIVE);this.visibilityQueryActive=false;}
    };
    this.ribbon.receiveShadow = true;
    this.ribbon.renderOrder = 0;
    this.group.name = "Unity MatrixRex ocean";
    this.group.userData.noShadow = true;
    this.group.userData.editorGhost = true;
    this.group.add(this.horizon, this.ribbon);
    this.group.visible = this.pendingTextureLoads === 0;

    const geometries = [this.horizon.geometry, this.ribbon.geometry];
    this.stats = {
      shoreContourSegments: 0,
      shoreFieldBuildMs: 0,
      occludedPassFrames:0,
      primaryReuseRenders: 0,
      primaryReuseFallbacks: 0,
      primaryReuseFallbackReason: null,
      verts: geometries.reduce((sum, geometry) => sum + geometry.getAttribute("position").count, 0),
      tris: geometries.reduce((sum, geometry) => sum + (geometry.getIndex()?.count ?? 0) / 3, 0),
      shoreSamples: this.shore.length,
      sceneWidth: 1,
      sceneHeight: 1,
      nativeDrawingBufferWidth: 1,
      nativeDrawingBufferHeight: 1,
      preCrtSizeOverride: false,
      reflectionWidth: 0,
      reflectionHeight: 0,
      prepassWidth: 0,
      prepassHeight: 0,
      reflectionRenders: 0,
      prepassRenders: 0,
      quality: this.quality,
    };
    this.syncUniforms();
  }

  private loadTexture(file: string, srgb: boolean): THREE.Texture {
    const base = (import.meta.env.BASE_URL || "/").replace(/\/?$/, "/");
    this.pendingTextureLoads++;
    const texture = new THREE.TextureLoader().load(
      `${base}water/matrixrex/${file}`,
      () => this.settleTextureLoad(),
      undefined,
      () => {
        this.textureLoadFailed = true;
        this.settleTextureLoad();
      },
    );
    texture.name = `MatrixRex ${file}`;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapNearestFilter;
    texture.generateMipmaps = true;
    texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    this.ownedTextures.push(texture);
    return texture;
  }

  private settleTextureLoad(): void {
    this.pendingTextureLoads = Math.max(0, this.pendingTextureLoads - 1);
    if (
      !this.disposed &&
      !this.textureLoadFailed &&
      this.pendingTextureLoads === 0
    )
      this.group.visible = true;
  }

  private syncUniforms(): void {
    const p = this.params;
    const uniforms = this.oceanMaterial.uniforms;
    uniforms.uTime.value = this.time;
    uniforms.uSurf.value.set(p.surfHeight * this.waveScale, p.surfPeriod, p.surfWidth * Math.max(1, this.waveScale * .8), p.foamStrength * Math.min(Math.sqrt(this.waveScale), 1.8));
    uniforms.uSeaLevel.value = this.seaLevel;
    (uniforms.uWave1.value as THREE.Vector4).set(
      p.wave1Length, p.wave1Height * this.waveScale, p.wave1Speed, p.wave1Sharpness,
    );
    (uniforms.uWave1Dir.value as THREE.Vector2).set(
      p.wave1DirX,
      p.wave1DirZ * this.sourceZSign,
    );
    (uniforms.uWave2.value as THREE.Vector4).set(
      p.wave2Length, p.wave2Height * this.waveScale, p.wave2Speed, p.wave2Sharpness,
    );
    (uniforms.uWave2Dir.value as THREE.Vector2).set(
      p.wave2DirX,
      p.wave2DirZ * this.sourceZSign,
    );
    (uniforms.uShallow.value as THREE.Vector4).set(
      p.shallow.r, p.shallow.g, p.shallow.b, p.shallow.a,
    );
    (uniforms.uDeep.value as THREE.Vector4).set(p.deep.r, p.deep.g, p.deep.b, p.deep.a);
    (uniforms.uPeak.value as THREE.Vector4).set(p.peak.r, p.peak.g, p.peak.b, p.peak.a);
    (uniforms.uShadow.value as THREE.Vector4).set(
      p.shadow.r, p.shadow.g, p.shadow.b, p.shadow.a,
    );
    (uniforms.uSpecular.value as THREE.Vector4).set(
      p.specular.r, p.specular.g, p.specular.b, p.specular.a,
    );
    (uniforms.uIntersection.value as THREE.Vector4).set(
      p.intersection.r, p.intersection.g, p.intersection.b, p.intersection.a,
    );
    uniforms.uDepthDistance.value = p.depthDistance;
    uniforms.uDistanceStart.value = p.distanceStart;
    uniforms.uDistanceFade.value = p.distanceFade;
    uniforms.uShoreFadeSmoothness.value = p.shoreFadeSmoothness;
    uniforms.uNormalStrength.value = p.normalStrength;
    uniforms.uNormalPan.value = p.normalPan;
    uniforms.uNormalScale.value = p.normalScale;
    uniforms.uNormalDistanceStrength.value = p.normalDistanceStrength;
    uniforms.uSpecularSpread.value = p.specularSpread;
    uniforms.uSpecularHardness.value = p.specularHardness;
    uniforms.uSpecularSize.value = p.specularSize;
    uniforms.uRefractionStrength.value = p.refractionStrength;
    uniforms.uRefractionDistance.value = p.refractionDistance;
    uniforms.uRefractionFade.value = p.refractionFade;
    uniforms.uReflectionStrength.value = p.reflectionStrength;
    uniforms.uReflectionFresnel.value = p.reflectionFresnel;
    uniforms.uReflectionDistortion.value = p.reflectionDistortion;
    uniforms.uCausticsDepth.value = p.causticsDepth;
    uniforms.uCausticsPan.value = p.causticsPan;
    uniforms.uCausticsScale.value = p.causticsScale;
    uniforms.uCausticsStrength.value = p.causticsStrength;
    uniforms.uCausticsDistortion.value = p.causticsDistortion;
    uniforms.uCausticsDistortionScale.value = p.causticsDistortionScale;
    uniforms.uCausticsStart.value = p.causticsStart;
    uniforms.uCausticsFade.value = p.causticsFade;
    uniforms.uIntersectionWidth.value = p.intersectionWidth;
    uniforms.uIntersectionDissolve.value = p.intersectionDissolve;
    uniforms.uIntersectionScale.value = p.intersectionScale;
    uniforms.uIntersectionTile.value = p.intersectionTile;
    (uniforms.uIntersectionPan.value as THREE.Vector2).set(
      p.intersectionPanX, p.intersectionPanY,
    );
    uniforms.uIntersectionDistortion.value = p.intersectionDistortion;
    uniforms.uIntersectionSmoothness.value = p.intersectionSmoothness;
    uniforms.uIntersectionInvert.value = p.intersectionInvert;
    uniforms.uIntersectionGradient.value = p.intersectionGradient;
    uniforms.uIntersectionEdgeFade.value = p.intersectionEdgeFade;
    uniforms.uShorelineEnabled.value = p.shorelineEnabled;
    uniforms.uShorelineAlpha.value = p.shorelineAlpha;
    uniforms.uRefractionOn.value = this.debug.refraction ? 1 : 0;
    uniforms.uCausticsOn.value = this.debug.caustics ? 1 : 0;
    uniforms.uIntersectionOn.value = this.debug.intersection ? 1 : 0;
    this.oceanMaterial.wireframe = this.debug.wireframe;
    this.horizonMaterial.wireframe = this.debug.wireframe;
    this.ribbon.visible = this.debug.water;
    this.horizon.visible = this.debug.horizon;
    this.horizonMaterial.uniforms.uTime.value = this.time;
    (this.horizonMaterial.uniforms.uNearColor.value as THREE.Color).setRGB(
      p.deep.r, p.deep.g, p.deep.b,
    );
  }

  update(dt: number, camera: THREE.Camera): void {
    if (this.disposed) return;
    if (!this.debug.freeze) this.time += dt;
    if (camera instanceof THREE.PerspectiveCamera || camera instanceof THREE.OrthographicCamera) {
      this.oceanMaterial.uniforms.uCameraNear.value = camera.near;
      this.oceanMaterial.uniforms.uCameraFar.value = camera.far;
      camera.updateMatrixWorld(true);
      (this.oceanMaterial.uniforms.uInverseProjection.value as THREE.Matrix4)
        .copy(camera.projectionMatrixInverse);
      (this.oceanMaterial.uniforms.uInverseView.value as THREE.Matrix4)
        .copy(camera.matrixWorld);
    }
    if (this.swell) {
      const [from, to, before, after] = this.swell;
      this.waveScale = THREE.MathUtils.lerp(before, after, THREE.MathUtils.smoothstep(camera.matrixWorld.elements[12], from, to));
    }
    this.syncUniforms();
  }

  /** The look with the waves as high as they are now. */
  private get waves(): UnityOceanParams {
    const p = this.params, k = this.waveScale;
    return k === 1 ? p : { ...p, wave1Height: p.wave1Height * k, wave2Height: p.wave2Height * k, surfHeight: p.surfHeight * k, surfWidth: p.surfWidth * Math.max(1, k * .8) };
  }

  sampleWaterSurface(x: number, z: number, time = this.time): SurfaceSample {
    const params = this.waves;
    // Resolve the displaced surface at a fixed world point, rather than
    // sampling the undisplaced parameter coordinate (swimming and ripples).
    let bx=x,bz=z;
    for(let i=0;i<3;i++) {
      const coast=this.shoreField?.sample(bx,bz) ?? {distance:32,depth:8};
      const a=THREE.MathUtils.smoothstep(coast.distance,0,12)*THREE.MathUtils.smoothstep(coast.depth,.035,1.2);
      const w=evaluateWavePair(bx,bz,time,params,this.sourceZSign,a);
      bx=x-w.dx;bz=z-w.dz;
    }
    const coast=this.shoreField?.sample(bx,bz) ?? {distance:32,nx:1,nz:0,slope:0.25,depth:8};
    const wave = evaluateWavePair(bx, bz, time, params, this.sourceZSign,
      THREE.MathUtils.smoothstep(coast.distance,0,12)*THREE.MathUtils.smoothstep(coast.depth,.035,1.2));
    const surf=sampleSurf(coast.distance,bx,bz,time,params,coast.depth);
    const film=THREE.MathUtils.smoothstep(coast.distance+sampleRunup(bx,bz,time,params),-.15,.15)
      *(1-THREE.MathUtils.smoothstep(coast.slope,.5,.8));
    const swashHeight=this.landRunup&&coast.distance<0?Math.max(-coast.depth+.028,0)*film:0;
    const nx=wave.nx/Math.max(wave.ny,0.001)-coast.nx*surf.slope;
    const nz=wave.nz/Math.max(wave.ny,0.001)-coast.nz*surf.slope;
    const norm=Math.hypot(nx,1,nz);
    return {
      height: this.seaLevel + wave.height + surf.height + swashHeight,
      nx: nx/norm,
      ny: 1/norm,
      nz: nz/norm,
      depth: Math.max(coast.depth,0),
      shorePhase: surf.phase,
      shoreInfluence: surf.influence,
      displacementX: wave.dx,
      displacementZ: wave.dz,
    };
  }

  /** Rebuild only after authored geometry changes, never per animation frame. */
  setShoreGeometry(meshes: readonly THREE.Mesh[]): void {
    if(this.disposed)return;
    const started=performance.now();
    this.ribbon.geometry.computeBoundingBox();
    const bounds=this.ribbon.geometry.boundingBox!.clone().applyMatrix4(this.ribbon.matrixWorld);
    const field=createShoreField(meshes,this.seaLevel,bounds);
    this.shoreField?.texture.dispose();this.shoreField=field;
    const u=this.oceanMaterial.uniforms;
    u.uCoastMap.value=field.texture;u.uCoastBounds.value.copy(field.bounds);u.uHasCoastMap.value=field.segments>0||field.hasBed?1:0;
    this.stats.shoreContourSegments=field.segments;this.stats.shoreFieldBuildMs=performance.now()-started;
    const materials=new Set(meshes.flatMap(mesh=>Array.isArray(mesh.material)?mesh.material:[mesh.material]));
    for(const material of materials) {
      if(!material.userData.unitySandTileMetres || material.userData.mapBeachClock || material.userData.coastalWetSand)continue;
      material.userData.coastalWetSand=true;
      const previous=material.onBeforeCompile,cacheKey=material.customProgramCacheKey();
      material.onBeforeCompile=(shader,renderer)=>{
        previous.call(material,shader,renderer);
        shader.uniforms.uSurf=u.uSurf;shader.uniforms.uSandTime=u.uTime;
        shader.uniforms.uSandCoast=u.uCoastMap;shader.uniforms.uSandBounds=u.uCoastBounds;
        shader.uniforms.uSandSea={value:this.seaLevel};
        // Banana Bay's painted sand darkens when damp, but must not become
        // a polished coating under its lower sun. Other coasts retain their look.
        shader.uniforms.uSandWetRoughness={value:material.userData.texKind==='sunny-sand'?0.92:0.24};
        shader.vertexShader='varying vec3 vSandWorld;\n'+shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nvSandWorld=(modelMatrix*vec4(transformed,1.0)).xyz;');
        shader.fragmentShader=`varying vec3 vSandWorld; uniform float uSandTime; uniform float uSandSea; uniform float uSandWetRoughness;
          uniform sampler2D uSandCoast; uniform vec4 uSandBounds;\n${SURF_GLSL}\n`+shader.fragmentShader;
        shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          float sandShore=texture2D(uSandCoast,clamp((vSandWorld.xz-uSandBounds.xy)/uSandBounds.zw,0.0,1.0)).r;
          float runup=surfRunup(vSandWorld.xz,uSandTime);
          float freshWet=1.0-smoothstep(runup-0.15,runup+0.35,-sandShore);
          float damp=(1.0-smoothstep(1.5,3.2,-sandShore))*0.42;
          float sandWet=max(freshWet,damp)*(1.0-smoothstep(uSandSea+0.7,uSandSea+1.4,vSandWorld.y));
          diffuseColor.rgb*=mix(vec3(1.0),vec3(0.58,0.67,0.71),sandWet*0.8);`);
        shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,uSandWetRoughness,sandWet);');
      };
      material.customProgramCacheKey=()=>cacheKey+'-coastal-wet-sand-v2';material.needsUpdate=true;
    }
  }

  heightAt(x: number, z: number, time = this.time): number {
    return this.sampleWaterSurface(x, z, time).height;
  }

  /** Uniforms are synchronized each frame; retained for old studio callers. */
  markWavesDirty(): void {
    this.syncUniforms();
  }

  setQuality(quality: OceanQuality): void {
    if (quality === this.quality) return;
    this.quality = quality;
    this.stats.quality = quality;
    if (quality === "lite") {
      this.reflectionScale = 0.15;
      this.prepassScale = 0.5;
      this.debug.reflection = false;
      this.debug.prepass = false;
      this.debug.refraction = false;
      this.debug.caustics = false;
      this.debug.intersection = false;
    } else {
      this.reflectionScale = 0.3;
      this.prepassScale = 1;
      this.debug.reflection = true;
      this.debug.prepass = true;
      this.debug.refraction = true;
      this.debug.caustics = true;
      this.debug.intersection = true;
    }
    this.disposeTargets();
  }

  resize(width: number, height: number, pixelRatio = 1): void {
    if (this.disposed) return;
    const ratio = finitePixelScale(pixelRatio);
    this.setNativeBufferSize(width * ratio, height * ratio, ratio);
    this.syncPassSize();
  }

  resizeFromRenderer(renderer: THREE.WebGLRenderer): void {
    if (this.disposed) return;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    this.setNativeBufferSize(size.x, size.y, renderer.getPixelRatio());
    this.syncPassSize();
  }

  /**
   * Pin every ocean render pass to the scene size feeding CRT/post-processing.
   * Width and height are physical pixels, not CSS pixels, and are deliberately
   * independent of the renderer's final high-DPR drawing buffer.
   */
  setPreCrtRenderSize(width: number, height: number): void {
    if (this.disposed) return;
    const nextWidth = finitePixelDimension(width, "width");
    const nextHeight = finitePixelDimension(height, "height");
    this.preCrtWidth = nextWidth;
    this.preCrtHeight = nextHeight;
    this.syncPassSize();
  }

  /** Resume native drawing-buffer sizing after setPreCrtRenderSize. */
  clearPreCrtRenderSize(): void {
    if (this.disposed) return;
    this.preCrtWidth = null;
    this.preCrtHeight = null;
    this.syncPassSize();
  }

  /** The configured fixed scene size, or null while native sizing is active. */
  get preCrtRenderSize(): OceanRenderSize | null {
    if (this.preCrtWidth === null || this.preCrtHeight === null) return null;
    return { width: this.preCrtWidth, height: this.preCrtHeight };
  }

  private setNativeBufferSize(
    width: number,
    height: number,
    pixelRatio: number,
  ): void {
    const nextWidth = finitePixelDimension(width, "width");
    const nextHeight = finitePixelDimension(height, "height");
    const nextPixelRatio = finitePixelRatio(pixelRatio);
    this.nativeBufferWidth = nextWidth;
    this.nativeBufferHeight = nextHeight;
    this.nativePixelRatio = nextPixelRatio;
    this.stats.nativeDrawingBufferWidth = this.nativeBufferWidth;
    this.stats.nativeDrawingBufferHeight = this.nativeBufferHeight;
  }

  private syncPassSize(): void {
    if (this.disposed) return;
    const width = this.preCrtWidth ?? this.nativeBufferWidth;
    const height = this.preCrtHeight ?? this.nativeBufferHeight;
    this.bufferWidth = width;
    this.bufferHeight = height;
    this.stats.sceneWidth = width;
    this.stats.sceneHeight = height;
    this.stats.preCrtSizeOverride = this.preCrtWidth !== null;
    (this.oceanMaterial.uniforms.uViewport.value as THREE.Vector2).set(
      width,
      height,
    );

    // Disabled ocean passes stay allocation-free. If a debug/presentation
    // caller re-enables them after a resize, the concrete target dimensions
    // below detect the stale allocation even though the effective size is
    // already current.
    if (
      (this.debug.reflection || this.debug.prepass)
      && !this.targetsMatchPassSize()
    ) {
      this.allocateTargets();
    }
  }

  private targetsMatchPassSize(): boolean {
    const {
      reflectionWidth,
      reflectionHeight,
      prepassWidth,
      prepassHeight,
    } = this.passTargetDimensions();
    return this.reflectionRenderTarget?.width === reflectionWidth
      && this.reflectionRenderTarget.height === reflectionHeight
      && this.prepassRenderTarget?.width === prepassWidth
      && this.prepassRenderTarget.height === prepassHeight;
  }

  private passTargetDimensions(): {
    reflectionWidth: number;
    reflectionHeight: number;
    prepassWidth: number;
    prepassHeight: number;
  } {
    const reflectionWidth = Math.max(
      1,
      Math.round(this.bufferWidth * this.reflectionScale),
    );
    const reflectionHeight = Math.max(
      1,
      Math.round(this.bufferHeight * this.reflectionScale),
    );
    const prepassScale = Math.min(this.prepassScale,
      this.primaryPrepassSize || this.prepassMaxHeight === undefined ? Infinity : this.prepassMaxHeight / this.bufferHeight);
    const prepassWidth = Math.max(1, Math.round(this.bufferWidth * prepassScale));
    const prepassHeight = Math.max(1, Math.round(this.bufferHeight * prepassScale));
    return {
      reflectionWidth,
      reflectionHeight,
      prepassWidth,
      prepassHeight,
    };
  }

  private allocateTargets(): void {
    if (this.disposed) return;
    // Unity scales from the actual camera pixel target. bufferWidth/Height are
    // native drawing-buffer pixels by default, or the explicitly supplied
    // scene/pre-CRT pixels while fixed-resolution presentation is active.
    const {
      reflectionWidth,
      reflectionHeight,
      prepassWidth,
      prepassHeight,
    } = this.passTargetDimensions();
    if (!this.reflectionRenderTarget) {
      this.reflectionRenderTarget = new THREE.WebGLRenderTarget(reflectionWidth, reflectionHeight, {
        type: THREE.HalfFloatType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        wrapS: THREE.ClampToEdgeWrapping,
        wrapT: THREE.ClampToEdgeWrapping,
        depthBuffer: true,
      });
      this.reflectionRenderTarget.texture.name = "Unity ocean planar reflection 30 percent";
      this.reflectionRenderTarget.texture.generateMipmaps = true;
    } else {
      this.reflectionRenderTarget.setSize(reflectionWidth, reflectionHeight);
    }
    if (!this.prepassRenderTarget) {
      this.prepassRenderTarget = new THREE.WebGLRenderTarget(prepassWidth, prepassHeight, {
        type: THREE.HalfFloatType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        wrapS: THREE.ClampToEdgeWrapping,
        wrapT: THREE.ClampToEdgeWrapping,
        depthBuffer: true,
      });
      this.prepassRenderTarget.texture.name = "Unity ocean opaque color prepass";
      this.prepassRenderTarget.depthTexture = new THREE.DepthTexture(
        prepassWidth, prepassHeight, THREE.UnsignedIntType,
      );
      this.prepassRenderTarget.depthTexture.name = "Unity ocean opaque depth prepass";
      this.prepassRenderTarget.depthTexture.minFilter = THREE.NearestFilter;
      this.prepassRenderTarget.depthTexture.magFilter = THREE.NearestFilter;
    } else {
      this.prepassRenderTarget.setSize(prepassWidth, prepassHeight);
    }
    this.stats.reflectionWidth = reflectionWidth;
    this.stats.reflectionHeight = reflectionHeight;
    this.stats.prepassWidth = prepassWidth;
    this.stats.prepassHeight = prepassHeight;
    const uniforms = this.oceanMaterial.uniforms;
    uniforms.uViewport.value.set(
      this.bufferWidth,
      this.bufferHeight,
    );
    uniforms.uReflection.value = this.reflectionRenderTarget.texture;
    uniforms.uSceneColor.value = this.prepassRenderTarget.texture;
    uniforms.uSceneDepth.value = this.prepassRenderTarget.depthTexture;
  }

  private ensureSize(renderer: THREE.WebGLRenderer): void {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const width = finitePixelDimension(size.x, "width");
    const height = finitePixelDimension(size.y, "height");
    const pixelRatio = finitePixelRatio(renderer.getPixelRatio());
    if (
      width !== this.nativeBufferWidth
      || height !== this.nativeBufferHeight
      || pixelRatio !== this.nativePixelRatio
    ) {
      this.setNativeBufferSize(width, height, pixelRatio);
    }
    this.syncPassSize();
  }

  private makeReflectionCamera(source: THREE.Camera): THREE.PerspectiveCamera | THREE.OrthographicCamera | null {
    let reflected: THREE.PerspectiveCamera | THREE.OrthographicCamera;
    if (source instanceof THREE.PerspectiveCamera) {
      if (!(this.reflectionCamera instanceof THREE.PerspectiveCamera) || this.reflectedSource !== source) {
        this.reflectionCamera = new THREE.PerspectiveCamera();
      }
      reflected = this.reflectionCamera as THREE.PerspectiveCamera;
      reflected.copy(source, false);
    } else if (source instanceof THREE.OrthographicCamera) {
      if (!(this.reflectionCamera instanceof THREE.OrthographicCamera) || this.reflectedSource !== source) {
        this.reflectionCamera = new THREE.OrthographicCamera();
      }
      reflected = this.reflectionCamera as THREE.OrthographicCamera;
      reflected.copy(source, false);
    } else {
      return null;
    }
    this.reflectedSource = source;
    const position = source.getWorldPosition(new THREE.Vector3());
    const forward = source.getWorldDirection(new THREE.Vector3());
    const quaternion = source.getWorldQuaternion(new THREE.Quaternion());
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion);
    position.y = this.seaLevel * 2 - position.y;
    forward.y = -forward.y;
    up.y = -up.y;
    reflected.position.copy(position);
    reflected.up.copy(up).normalize();
    reflected.lookAt(position.clone().add(forward));
    reflected.layers.mask = source.layers.mask;
    reflected.updateMatrixWorld(true);
    reflected.matrixWorldInverse.copy(reflected.matrixWorld).invert();

    // Unity clips with an oblique projection plane, not per-material shader
    // clipping. This catches custom/Basic materials too and prevents anything
    // below the sea from leaking into the mirrored capture.
    const waterPlane = new THREE.Plane(
      new THREE.Vector3(0, 1, 0),
      -this.seaLevel,
    ).applyMatrix4(reflected.matrixWorldInverse);
    const clip = new THREE.Vector4(
      waterPlane.normal.x,
      waterPlane.normal.y,
      waterPlane.normal.z,
      waterPlane.constant,
    );
    const projection = reflected.projectionMatrix;
    const elements = projection.elements;
    const q = new THREE.Vector4(
      (Math.sign(clip.x) + elements[8]) / elements[0],
      (Math.sign(clip.y) + elements[9]) / elements[5],
      -1,
      (1 + elements[10]) / elements[14],
    );
    const denominator = clip.dot(q);
    if (Math.abs(denominator) > 1e-6) {
      clip.multiplyScalar(2 / denominator);
      elements[2] = clip.x;
      elements[6] = clip.y;
      elements[10] = clip.z + 1;
      elements[14] = clip.w;
      reflected.projectionMatrixInverse.copy(projection).invert();
    }
    this.reflectionMatrix.multiplyMatrices(
      reflected.projectionMatrix,
      reflected.matrixWorldInverse,
    );
    return reflected;
  }

  /**
   * Render the audited 30%-scale planar reflection. Call before the main scene
   * render. This is a direct scene pass, so post-processing is intentionally
   * absent; ocean objects, fog, shadows, and geometry below sea level are
   * excluded for the pass and all renderer/scene state is restored.
   */
  renderReflection(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
  ): void {
    if (this.disposed || !this.debug.reflection) {
      this.oceanMaterial.uniforms.uHasReflection.value = 0;
      return;
    }
    this.ensureSize(renderer);
    const target = this.reflectionRenderTarget;
    const reflected = this.makeReflectionCamera(camera);
    if (!target || !reflected) {
      this.oceanMaterial.uniforms.uHasReflection.value = 0;
      return;
    }
    const oldTarget = renderer.getRenderTarget();
    const oldXr = renderer.xr.enabled;
    const oldAutoClear = renderer.autoClear;
    const oldShadowEnabled = renderer.shadowMap.enabled;
    const oldShadowAutoUpdate = renderer.shadowMap.autoUpdate;
    const oldFog = scene.fog;
    const oldVisible = this.group.visible;
    try {
      this.group.visible = false;
      scene.fog = null;
      renderer.xr.enabled = false;
      // Clear once explicitly; render() would otherwise clear the target again.
      renderer.autoClear = false;
      renderer.shadowMap.enabled = false;
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target);
      renderer.clear(true, true, true);
      if (this.withReflectionScene) this.withReflectionScene(() => renderer.render(scene, reflected));
      else renderer.render(scene, reflected);
      this.stats.reflectionRenders++;
      this.oceanMaterial.uniforms.uHasReflection.value = 1;
    } finally {
      renderer.setRenderTarget(oldTarget);
      renderer.xr.enabled = oldXr;
      renderer.autoClear = oldAutoClear;
      renderer.shadowMap.enabled = oldShadowEnabled;
      renderer.shadowMap.autoUpdate = oldShadowAutoUpdate;
      scene.fog = oldFog;
      this.group.visible = oldVisible;
    }
  }

  /** Match the renderer's visible-tree pruning without allocating per mesh. */
  private hidePrepassTransparents(object: THREE.Object3D): void {
    if (!object.visible) return;
    const renderable = object as THREE.Object3D & { material?: THREE.Material | THREE.Material[] };
    const material = renderable.material;
    if (material && !object.userData.oceanOpaqueBackdrop) {
      let transparent = false;
      if (Array.isArray(material)) {
        for (let i = 0; i < material.length; i++) {
          if (material[i].transparent || material[i].opacity < 1) {
            transparent = true;
            break;
          }
        }
      } else transparent = material.transparent || material.opacity < 1;
      if (transparent) {
        this.prepassHidden.push(object);
        object.visible = false;
        return;
      }
    }
    for (let i = 0; i < object.children.length; i++)
      this.hidePrepassTransparents(object.children[i]);
  }

  /**
   * Render opaque scene color plus hardware depth for refraction, depth tint,
   * caustics and intersection foam. Transparent drawables are omitted and the
   * ocean group is excluded. Call after renderReflection and before the main
   * scene render.
   */
  renderPrepass(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
  ): void {
    if (this.disposed || !this.debug.prepass) {
      this.oceanMaterial.uniforms.uHasPrepass.value = 0;
      return;
    }
    this.ensureSize(renderer);
    const target = this.prepassRenderTarget;
    if (!target) {
      this.oceanMaterial.uniforms.uHasPrepass.value = 0;
      return;
    }
    const oldTarget = renderer.getRenderTarget();
    const oldXr = renderer.xr.enabled;
    const oldAutoClear = renderer.autoClear;
    const oldShadowAutoUpdate = renderer.shadowMap.autoUpdate;
    const oldShadowNeedsUpdate = renderer.shadowMap.needsUpdate;
    const oldVisible = this.group.visible;
    try {
      // Hiding the root lets the walk skip the entire ocean subtree without
      // a recursive getObjectById search for every object in the world.
      this.group.visible = false;
      this.hidePrepassTransparents(scene);
      renderer.xr.enabled = false;
      renderer.autoClear = false;
      // Unity copies the opaque buffer; it does not rerender its shadow map.
      // Reuse the previous/main shadow texture for this extra scene pass.
      renderer.shadowMap.autoUpdate = false;
      // A pending main-pass refresh overrides autoUpdate=false in Three.
      // Leave that request for the primary view, which includes all casters.
      renderer.shadowMap.needsUpdate = false;
      renderer.setRenderTarget(target);
      renderer.clear(true, true, true);
      if (this.withRefractionScene) this.withRefractionScene(() => renderer.render(scene, camera));
      else renderer.render(scene, camera);
      this.stats.prepassRenders++;
      this.oceanMaterial.uniforms.uHasPrepass.value = 1;
    } finally {
      renderer.setRenderTarget(oldTarget);
      renderer.xr.enabled = oldXr;
      renderer.autoClear = oldAutoClear;
      renderer.shadowMap.autoUpdate = oldShadowAutoUpdate;
      renderer.shadowMap.needsUpdate = oldShadowNeedsUpdate;
      this.group.visible = oldVisible;
      for (const object of this.prepassHidden) object.visible = true;
      this.prepassHidden.length = 0;
    }
  }

  /** Reuse one current-shadow opaque draw for primary color and refraction.
   * A false result leaves the caller on the established renderPasses + scene
   * path. It is also used by FrozenScenePass only when the world needs a draw. */
  renderPrimary(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    target: THREE.WebGLRenderTarget | null,
    renderRemaining?: SceneRenderCallback,
  ): boolean {
    if (this.disposed || this.quality !== "full" || !this.debug.prepass || this.prepassScale !== 1)
      return this.rejectPrimary("opaque prepass is disabled or reduced");
    if (!target || target === this.prepassRenderTarget || target === this.reflectionRenderTarget ||
      target.samples !== 0 || !target.depthBuffer || target.stencilBuffer ||
      target.texture.type !== THREE.HalfFloatType || target.texture.format !== THREE.RGBAFormat ||
      target.texture.colorSpace !== THREE.NoColorSpace || target.textures.length !== 1 ||
      (target.depthTexture !== null && target.depthTexture.type !== THREE.UnsignedIntType))
      return this.rejectPrimary("primary target is not compatible linear HDR plus depth");
    if (renderer.getScissorTest() || target.scissorTest ||
      target.viewport.x !== 0 || target.viewport.y !== 0 ||
      target.viewport.z !== target.width || target.viewport.w !== target.height ||
      renderer.xr.isPresenting || scene.overrideMaterial ||
      !(camera instanceof THREE.PerspectiveCamera || camera instanceof THREE.OrthographicCamera))
      return this.rejectPrimary("primary camera, viewport or material override requires the original path");
    const size = renderer.getDrawingBufferSize(this.primarySizeScratch);
    const width = this.preCrtWidth ?? size.x;
    const height = this.preCrtHeight ?? size.y;
    if (target.width !== width || target.height !== height)
      return this.rejectPrimary("primary and opaque dimensions differ");
    this.primaryPass ??= new OceanPrimaryPass();
    if (!this.primaryPass.prepare(scene, camera, this.group))
      return this.rejectPrimary("remaining opaque groups require original depth ordering");
    // Sharing an already-rendered primary saves the entire opaque scene draw.
    // Keep that exact-size policy between frames so ordinary size sync does
    // not reallocate twice per frame. Fallback/failed draws clear the policy.
    this.primaryPrepassSize = true;
    try {
      this.ensureSize(renderer);
      const opaque = this.prepassRenderTarget;
      if (!opaque || opaque.width !== target.width || opaque.height !== target.height)
        return this.rejectPrimary("opaque allocation does not match primary dimensions");
      // Check motion once allocation/compatibility are settled: a teleport that
      // invalidates the occlusion result must not lose its refresh to fallback.
      if (!this.preparePasses(camera)) return this.rejectPrimary("water is occluded");
      this.renderReflection(renderer, scene, camera);
      const previousHasPrepass = this.oceanMaterial.uniforms.uHasPrepass.value;
      this.oceanMaterial.uniforms.uHasPrepass.value = 1;
      try {
        this.primaryPass.render(renderer, scene, camera, target, opaque, renderRemaining);
      } catch (error) {
        this.oceanMaterial.uniforms.uHasPrepass.value = previousHasPrepass;
        throw error;
      }
      this.stats.prepassRenders++;
      this.stats.primaryReuseRenders++;
      this.stats.primaryReuseFallbackReason = null;
      return true;
    } catch (error) {
      this.primaryPrepassSize = false;
      throw error;
    }
  }

  private rejectPrimary(reason: string): false {
    this.primaryPrepassSize = false;
    this.stats.primaryReuseFallbacks++;
    this.stats.primaryReuseFallbackReason = reason;
    return false;
  }

  renderPasses(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
  ): void {
    this.primaryPrepassSize = false;
    if (!this.preparePasses(camera)) return;
    this.renderReflection(renderer, scene, camera);
    this.renderPrepass(renderer, scene, camera);
  }

  private preparePasses(camera: THREE.Camera): boolean {
    // Paused/editor/model-studio frames bypass the normal water update but can
    // still move the camera. Refresh matrices without advancing wave time.
    this.update(0, camera);
    const gl=this.visibilityGl,q=this.visibilityQuery;
    if(gl&&q&&!this.visibilityQueryActive){
      if(!gl.isQuery(q)){this.visibilityQuery=null;this.waterOccluded=false;}
      else if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)){
        this.waterOccluded=!gl.getQueryParameter(q,gl.QUERY_RESULT);
        gl.deleteQuery(q);this.visibilityQuery=null;
      }
    }
    // Teleports/new shots need fresh buffers immediately. Ordinary motion
    // refreshes them as soon as the non-blocking visibility result is ready.
    const moved=this.visibilityCamera.distanceToSquared(camera.position)>16;
    this.visibilityCamera.copy(camera.position);
    if(this.waterOccluded&&!moved){this.stats.occludedPassFrames++;return false;}
    return true;
  }

  get reflectionTarget(): THREE.WebGLRenderTarget | null {
    return this.reflectionRenderTarget;
  }

  get prepassTarget(): THREE.WebGLRenderTarget | null {
    return this.prepassRenderTarget;
  }

  /** Optional authored light direction; the original ocean default is unchanged. */
  setMainLightDirection(direction:THREE.Vector3):void {
    (this.oceanMaterial.uniforms.uMainLightDirection.value as THREE.Vector3).copy(direction).normalize();
  }

  /** Fallback colour follows the atmosphere when no visible sky is available. */
  setSkyUrl(url: string, fogColor: THREE.ColorRepresentation, _horizonV = 1 - 600 / 887): void {
    this.currentSkyUrl = url;
    (this.horizonMaterial.uniforms.uFarFogColor.value as THREE.Color).set(fogColor);
  }

  /** Map lens: haze the sea even while borrowing the painted horizon. */
  setDistantFogWithSky(enabled:boolean):void {
    this.oceanMaterial.uniforms.uFogWithSky.value=enabled?1:0;
  }

  /** Borrow the active backdrop texture. Its lifetime remains owned by the sky. */
  setHorizonSky(texture: THREE.Texture | null): void {
    const u = this.horizonMaterial.uniforms;
    u.uHasHorizonSky.value = texture ? 1 : 0;
    u.uHorizonSky.value = texture ?? this.fallbackColor;
    if (texture) {
      if (texture.matrixAutoUpdate) texture.updateMatrix();
      (u.uHorizonSkyTransform.value as THREE.Matrix3).copy(texture.matrix);
    }
  }

  get skyUrl(): string {
    return this.currentSkyUrl;
  }

  get skyReady(): boolean {
    return true;
  }

  /** Shared clock/settings keep sand and authored foam on the same uprush. */
  get surfUniforms(): {time: THREE.IUniform<number>; surf: THREE.IUniform<THREE.Vector4>} {
    return {time:this.oceanMaterial.uniforms.uTime,surf:this.oceanMaterial.uniforms.uSurf};
  }

  /** The driver's visibility query and captured colours belong to the lost context. */
  resetGraphicsContext(): void {
    this.visibilityQuery=null;this.visibilityGl=null;this.visibilityQueryActive=false;
    this.waterOccluded=false;
    this.oceanMaterial.uniforms.uHasReflection.value=0;
    this.oceanMaterial.uniforms.uHasPrepass.value=0;
  }

  private disposeTargets(): void {
    this.reflectionRenderTarget?.dispose();
    this.prepassRenderTarget?.depthTexture?.dispose();
    this.prepassRenderTarget?.dispose();
    this.reflectionRenderTarget = null;
    this.prepassRenderTarget = null;
    this.oceanMaterial.uniforms.uReflection.value = this.fallbackColor;
    this.oceanMaterial.uniforms.uSceneColor.value = this.fallbackColor;
    this.oceanMaterial.uniforms.uSceneDepth.value = this.fallbackDepth;
    this.oceanMaterial.uniforms.uHasReflection.value = 0;
    this.oceanMaterial.uniforms.uHasPrepass.value = 0;
    this.stats.reflectionWidth = 0;
    this.stats.reflectionHeight = 0;
    this.stats.prepassWidth = 0;
    this.stats.prepassHeight = 0;
  }

  dispose(): void {
    if(this.visibilityQuery)this.visibilityGl?.deleteQuery(this.visibilityQuery);
    this.visibilityQuery=null;
    if (this.disposed) return;
    this.disposed = true;
    this.disposeTargets();
    this.primaryPass?.dispose();
    this.primaryPass = null;
    this.ribbon.geometry.dispose();
    this.horizon.geometry.dispose();
    this.oceanMaterial.dispose();
    this.shoreField?.texture.dispose();this.shoreField=null;
    this.horizonMaterial.dispose();
    for (const texture of this.ownedTextures) texture.dispose();
    this.group.clear();
  }
}

/** Drop-in class name for the old `CoastWater` import. */
export { UnityOcean as CoastWater };

function detectQuality(): OceanQuality {
  if (typeof window === "undefined") return "full";
  return new URLSearchParams(window.location.search).has("lite") ? "lite" : "full";
}

function finitePixelDimension(value: number, label: string): number {
  if (!Number.isFinite(value)) {
    throw new RangeError(`Ocean render ${label} must be finite.`);
  }
  return Math.max(1, Math.floor(value));
}

function finitePixelRatio(value: number): number {
  return Math.max(1, finitePixelScale(value));
}

function finitePixelScale(value: number): number {
  if (!Number.isFinite(value)) {
    throw new RangeError("Ocean render pixel ratio must be finite.");
  }
  return value;
}

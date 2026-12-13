import * as THREE from 'three';

export const HEDGE_COLOURS = [0x93b85e, 0x8fc265, 0x86a872, 0x5fa564, 0x6e9d4c, 0x7f9c4e, 0x5e8f58, 0x7a9a52]
  .map(hex => new THREE.Color(hex));

const vertexShader = /* glsl */ `
#include <fog_pars_vertex>
uniform float uTime;
attribute vec4 aCap, aAxis, aPlant, aMask;
varying vec4 vCap, vAxis, vPlant, vMask;
varying vec3 vLocal, vDetail;
#ifdef CARDS
  attribute vec3 aOffset;
  attribute vec4 aData;
  flat varying float vColour;
#else
  attribute float aLow;
#endif

void main() {
  vCap = aCap;
  vAxis = aAxis;
  vPlant = aPlant;
  vMask = aMask;
  vLocal = position;
  #ifdef CARDS
    vec3 root = position - aOffset;
    float phase = aData.z * 6.2831;
    float x = sin(uTime*1.6 + root.x*1.1 + root.z*.6)*.65 + sin(uTime*3.3 + phase)*.35;
    float z = cos(uTime*1.25 + root.x*.8 - root.z*.9)*.6 + cos(uTime*2.7 + phase)*.3;
    vLocal.xz += vec2(x,z) * .06 * aData.w * (1. + aData.x*.8);
    vec3 eye = normalize(cameraPosition - (modelMatrix * vec4(vLocal, 1.)).xyz);
    vDetail = vec3(aData.yz, abs(dot(normalize(mat3(modelMatrix)*normal), eye)));
    vColour = aPlant.w;
  #else
    vDetail = vec3(aLow, .5, 1.);
  #endif
  vec4 mvPosition = modelViewMatrix * vec4(vLocal, 1.);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const fragmentShader = /* glsl */ `
#include <fog_pars_fragment>
uniform mat4 modelMatrix;
uniform sampler2D uPuffs;
uniform vec3 uColours[8], uBlossom, uShade, uSun;
varying vec4 vCap, vAxis, vPlant, vMask;
varying vec3 vLocal, vDetail;
#ifdef CARDS
  flat varying float vColour;
#endif
layout(location = 1) out highp vec4 pkInkId;
layout(location = 2) out highp vec4 pkInkInfo;

// Blend the normal of the whole hedge capsule with one ellipsoid per
// plant. The flat faces of the individual cards never catch the light.
vec3 hedgeNormal(vec3 axis) {
  vec3 q = vLocal - vCap.xyz;
  vec3 radii = vAxis.zwz * vAxis.zwz;
  vec3 whole = (q - axis * clamp(dot(q, axis), -vCap.w, vCap.w)) / radii;
  vec3 local = q - axis * vPlant.x;
  vec3 along = axis * dot(local, axis);
  vec3 plant = along / (vPlant.y * vPlant.y) + (local - along) / radii;
  return normalize(normalize(mix(normalize(whole), normalize(plant), .85)) + vec3(0.,.3,0.));
}
void main() {
  #ifdef CARDS
    vec2 puff = texture2D(uPuffs, vMask.xy).rg;
    if (puff.x <= .5 || puff.y < 1. - smoothstep(.4, .92, vDetail.z)) discard;
  #endif
  #ifdef DEPTH_ONLY
    gl_FragColor = vec4(0.);
  #else
    vec3 axis = normalize(vec3(vAxis.x, 0., vAxis.y));
    float light = max(dot(hedgeNormal(axis), uSun), 0.) * vMask.w;
    light += vMask.z * .45 * step(.001, light);
    float jitter = 1. + (vPlant.z - .5)*.1 + (vDetail.y - .5)*.08;
    #ifdef CARDS
      light -= .45 * (1. - smoothstep(.60,.90,puff.y)) * (1. - smoothstep(.35,.75,fract(vMask.y*2.)));
      int colour = int(vColour + .5);
    #else
      int colour = int(vPlant.w + .5);
    #endif
    float cut = .18 + (vPlant.z - .5)*.12;
    float width = max(fwidth(light)*.5, .004);
    float lit = smoothstep(cut-width, cut+width, light) * step(.42, vDetail.x);
    vec3 albedo = uColours[colour];
    #ifdef CARDS
      if (colour == 5 && puff.y >= .5 && vDetail.z >= .6) {
        vec2 p = vMask.xy * 5. + vDetail.y * 7.3;
        float h = fract(sin(dot(floor(p), vec2(12.9898,78.233))) * 43758.5453);
        float g = fract(h * 17.13 + .31);
        vec2 delta = fract(p) - .5 - (vec2(h,g) - .5)*.35;
        if (h >= .45 && length(delta) < g*.12 + .2) albedo = uBlossom;
      }
    #endif
    vec3 cool = albedo * uShade;
    cool = max(mix(vec3(dot(cool, vec3(.2126,.7152,.0722))), cool, 1.15), vec3(0.));
    gl_FragColor = vec4(mix(cool,albedo,lit) * jitter, 1.);
    vec3 ray = normalize((modelMatrix * vec4(vLocal, 1.)).xyz - cameraPosition);
    float facing = abs(dot(ray, normalize(mat3(modelMatrix) * axis)));
    pkInkId = vec4(0., 0., 1., 1.);
    pkInkInfo = vec4(facing, .5, 8./16., 1.);
    #include <fog_fragment>
    #include <colorspace_fragment>
  #endif
}
`;

export function hedgeMaterials(puffs: THREE.Texture, time: THREE.IUniform) {
  const uniforms = {...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: time, uPuffs: {value: puffs},
    uColours: {value: HEDGE_COLOURS}, uBlossom: {value: new THREE.Color(0xe8866a)}, uShade: {value: new THREE.Color(0x9ba8d8)},
    uSun: {value: new THREE.Vector3(-.4005, .4067 + .6, .8211).normalize()}};
  const create = (name: string, cards: boolean, depth = false) => {
    const material = new THREE.ShaderMaterial({
      name, uniforms, vertexShader, fragmentShader, fog: true,
      defines: cards ? (depth ? {CARDS: 1, DEPTH_ONLY: 1} : {CARDS: 1}) : {},
      side: cards ? THREE.DoubleSide : THREE.FrontSide, colorWrite: !depth, depthWrite: !cards || depth,
      polygonOffset: depth, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
    });
    material.userData.shopifyInk = !depth;
    return material;
  };
  return [create('toon-hedge-cores', false), create('toon-hedge-depth', true, true), create('toon-hedge-cards', true)];
}

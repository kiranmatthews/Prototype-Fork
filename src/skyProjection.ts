import { SKYSTREAM_SUN } from './skystreamSun';
import * as THREE from 'three';
import { createSeaSkyGeometry, seaBackdropRadius } from './seaBackdrop';
import {DESERT_PAINTED_SUN_UV} from './desertLighting';

type Scalar = { value: number };

/** Sea views use a real upper dome whose cut stays on the world sea plane.
 * Other skies retain a directional background. Each pass uses its own camera,
 * including reflected and orthographic views. */
export function installSkyProjection(
  sky: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>,
  hazeColor: THREE.IUniform<THREE.Color>,
  hazeStrength: Scalar,
  opaque: Scalar,
  sea: Scalar,
): { setDesertSun:(direction:readonly number[]|null)=>void;setCloudRoadSky:(enabled:boolean)=>void; setSeaLevel: (height: number | null) => void;setHazeElevation:(elevation:number,start?:number)=>void;setStormFlash:(color:THREE.Color,amount:number)=>void;setStormGlow:(strength:number,azimuth:number)=>void } {
  const flatGeometry = sky.geometry;
  const seaGeometry = createSeaSkyGeometry();
  let seaLevel: number | null = null;
  const material = sky.material;
  material.fog = false;
  const cameraWorld = { value: new THREE.Matrix4() };
  const textureTransform = { value: new THREE.Matrix3() };
  const poleColor = { value: new THREE.Color() };
  const hazeStart = { value: .01 }, hazeElevation = { value: .26 };
  const cloudRoadSky={value:0},cloudSun={value:SKYSTREAM_SUN};
  const desertSun={value:new THREE.Vector4(0,1,0,0)};
  const stormGlow = { value: new THREE.Vector4(0,.27,-1,0) }, stormFlash = { value: new THREE.Vector4(0,0,0,0) };
  let lastMap: THREE.Texture | null = null;
  sky.name = 'Distant sky backdrop';
  // Transparent water must draw after the background, including the far fill.
  sky.renderOrder = -100;
  sky.frustumCulled = false;
  sky.onBeforeRender = (_renderer, _scene, camera) => {
    cameraWorld.value.copy(camera.matrixWorld);
    if (seaLevel !== null) {
      const e = camera.matrixWorld.elements;
      const radius = seaBackdropRadius(e[13], seaLevel, camera);
      // The renderer computes modelViewMatrix after this callback. Only X/Z
      // follow the active camera; the image cut remains at the real sea Y.
      sky.matrixWorld.makeScale(radius, radius, radius);
      sky.matrixWorld.setPosition(e[12], seaLevel, e[14]);
    }
    const map = material.map;
    if (!map) return;
    if (map.matrixAutoUpdate) map.updateMatrix();
    textureTransform.value.copy(map.matrix);
    if (map === lastMap) return;
    lastMap = map;
    poleColor.value.copy(hazeColor.value);
    // Resolve the zenith once per texture, never on the frame clock. The
    // original paintings are panoramas, not pole-safe spherical photographs.
    const canvas = map.source.data;
    if (typeof HTMLCanvasElement !== 'undefined' && canvas instanceof HTMLCanvasElement) {
      const row = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, 1).data;
      if (row) {
        let r = 0, g = 0, b = 0;
        for (let i = 0; i < row.length; i += 4) { r += row[i]; g += row[i + 1]; b += row[i + 2]; }
        poleColor.value.setRGB(r / (canvas.width * 255), g / (canvas.width * 255),
          b / (canvas.width * 255), THREE.SRGBColorSpace);
      }
    }
  };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {
      uSkyCameraWorld: cameraWorld, uSkyTextureTransform: textureTransform,
      uSkyHazeColor: hazeColor, uSkyHazeStrength: hazeStrength,
      uSkyOpaqueBackdrop: opaque, uSkySea: sea, uSkyPoleColor: poleColor,
      uSkyHazeStart:hazeStart, uSkyHazeElevation:hazeElevation,
      uSkyStorm:stormGlow,uSkyFlash:stormFlash,uCloudRoadSky:cloudRoadSky,uCloudSun:cloudSun,
      uDesertSun:desertSun,
    });
    shader.vertexShader = 'uniform mat4 uSkyCameraWorld; uniform float uSkySea; varying vec3 vSkyRay;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
      // Only the X/Y projection terms determine the ray. This also works with
      // the ocean reflection's oblique near plane and off-centre viewports.
      vec4 mvPosition;
      if (uSkySea > 0.5) {
        // Actual world geometry, cropped at the sea plane. The far-depth
        // override affects culling only, never the projected position/height.
        vSkyRay = position;
        mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_Position.z = gl_Position.w;
      } else {
        vec3 eyeRay = isOrthographic ? vec3(0.0, 0.0, -1.0) : vec3(
          (position.x + projectionMatrix[2][0]) / projectionMatrix[0][0],
          (position.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.0);
        vSkyRay = mat3(uSkyCameraWorld) * eyeRay;
        mvPosition = vec4(eyeRay, 1.0);
        gl_Position = vec4(position.xy, 1.0, 1.0);
      }
    `);
    shader.fragmentShader = `
      varying vec3 vSkyRay;
      uniform mat3 uSkyTextureTransform;
      uniform vec3 uSkyHazeColor, uSkyPoleColor;
      uniform float uSkyHazeStrength, uSkyOpaqueBackdrop, uSkySea, uSkyHazeStart, uSkyHazeElevation;
      uniform float uCloudRoadSky;uniform vec3 uCloudSun;
      uniform vec4 uDesertSun;
      uniform vec4 uSkyStorm,uSkyFlash;
    ` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      vec3 skyRay = normalize(vSkyRay);
      #ifdef USE_MAP
        // Analytic longitude/latitude prevents a low-poly dome from bending
        // the waterline or pinching it at its triangle boundaries.
        vec2 skyUv;
        if (uSkySea > 0.5) {
          skyUv = vMapUv;
        } else {
          float longitude = dot(skyRay.xz, skyRay.xz) > 0.00000001
            ? atan(skyRay.z, -skyRay.x) / (2.0 * PI) : 0.0;
          skyUv = (uSkyTextureTransform * vec3(longitude,
            0.5 + asin(clamp(skyRay.y, -1.0, 1.0)) / PI, 1.0)).xy;
        }
        // Explicit gradients remain continuous through the atan wrap. The
        // hardware's implicit derivative otherwise selects the coarsest mip.
        vec2 dx = dFdx(skyUv), dy = dFdy(skyUv);
        float wrap = max(abs(uSkyTextureTransform[0][0]), 1.0);
        dx.x -= round(dx.x / wrap) * wrap;
        dy.x -= round(dy.x / wrap) * wrap;
        diffuseColor *= textureGrad(map, skyUv, dx, dy);
        if(uDesertSun.w>.5){
          // Retain the exact cloud painting and horizon. Reconstruct only its
          // tiny old disc from adjacent sky, then draw the sun at the physical
          // light's direction. No panorama stretch or duplicate low sun.
          vec2 discUv=vec2(${DESERT_PAINTED_SUN_UV[0]},${DESERT_PAINTED_SUN_UV[1]});
          float oldDisc=1.0-smoothstep(.0075,.012,length((skyUv-discUv)*vec2(2.0,1.0)));
          if(oldDisc>0.001){
            vec4 skyAround=(textureGrad(map,skyUv+vec2(.009,0),dx,dy)+textureGrad(map,skyUv-vec2(.009,0),dx,dy)
              +textureGrad(map,skyUv+vec2(0,.018),dx,dy)+textureGrad(map,skyUv-vec2(0,.018),dx,dy))*.25;
            diffuseColor=mix(diffuseColor,skyAround,oldDisc);
          }
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, uSkyPoleColor,
          smoothstep(0.6, 0.96, skyRay.y));
      #endif
      // Lightning: the whole sky takes its colour, deeper overhead, and the painted clouds and hills stay in it.
      diffuseColor.rgb=mix(diffuseColor.rgb,uSkyFlash.rgb*mix(1.12,.6,smoothstep(-.02,.75,skyRay.y))*(.72+min(.6,3.5*dot(diffuseColor.rgb,vec3(.3,.55,.15)))),uSkyFlash.a);
      float stormCone=pow(max(0.0,dot(skyRay,normalize(uSkyStorm.xyz))),10.0);
      float stormCloud=smoothstep(.035,.18,skyRay.y)*(1.0-smoothstep(.55,.9,skyRay.y));
      diffuseColor.rgb+=(uSkyFlash.b>0.0?uSkyFlash.rgb*1.15:vec3(.22,.28,.36))*uSkyStorm.w*stormCone*stormCloud*(1.0-uSkySea);
      float horizonAir = smoothstep(uSkyHazeStart, uSkyHazeElevation, skyRay.y);
      diffuseColor.rgb = mix(diffuseColor.rgb, uSkyHazeColor,
        (1.0 - horizonAir) * uSkyHazeStrength * (1.0 - uSkySea));
      if (uSkyOpaqueBackdrop > 0.5 || uSkySea > 0.5) {
        diffuseColor.rgb = mix(uSkyHazeColor, diffuseColor.rgb, diffuseColor.a);
        diffuseColor.a = 1.0;
      }
      if(uCloudRoadSky>.5){
        // Preserve the panorama; deepen the lower atmosphere and gently carry
        // its blue above the equator, fading out at 64% of the sky image.
        float skyHeight=.5+asin(clamp(skyRay.y,-1.0,1.0))/PI;
        float bottomTint=pow(1.0-smoothstep(.06,.64,skyHeight),.75)*.92;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.025,.135,.42),bottomTint);
        float d=length(skyRay-uCloudSun);
        float disk=1.0-smoothstep(.014,.018,d);
        vec3 bloom=vec3(1.1,.86,.52)*exp(-d*d*530.0)+vec3(.22,.19,.14)*exp(-d*d*45.0);
        diffuseColor.rgb+=bloom+vec3(9.0,7.8,5.8)*disk;
      }
      if(uDesertSun.w>.5){
        float d=length(skyRay-normalize(uDesertSun.xyz));
        float disk=1.0-smoothstep(.017,.022,d);
        diffuseColor.rgb+=vec3(.42,.23,.075)*exp(-d*d*380.0)
          +vec3(.12,.058,.018)*exp(-d*d*40.0)+vec3(3.6,3.35,2.65)*disk;
      }

    `);
  };
  material.customProgramCacheKey = () => 'sea-level-hemisphere-v13-haze-range';
  return {setDesertSun(direction){if(direction)desertSun.value.set(direction[0],direction[1],direction[2],1);else desertSun.value.w=0;},setCloudRoadSky(enabled){cloudRoadSky.value=enabled?1:0;},setStormFlash(color,amount){stormFlash.value.set(color.r,color.g,color.b,THREE.MathUtils.clamp(amount,0,1));},setStormGlow(strength,azimuth){stormGlow.value.set(Math.sin(azimuth),.27,Math.cos(azimuth),THREE.MathUtils.clamp(strength,0,1));},
  setHazeElevation(elevation,start=.01) {
    hazeStart.value=start;
    hazeElevation.value=THREE.MathUtils.clamp(elevation,start+.01,1);
  },setSeaLevel(height) {
    const enabled = height !== null;
    seaLevel = height; sea.value = enabled ? 1 : 0;
    sky.name = enabled ? 'Sea-level sky backdrop' : 'Distant sky backdrop';
    const geometry = enabled ? seaGeometry : flatGeometry;
    if (sky.geometry !== geometry) {
      sky.geometry = geometry;
      material.side = enabled ? THREE.BackSide : THREE.FrontSide;
      material.needsUpdate = true;
    }
  } };
}

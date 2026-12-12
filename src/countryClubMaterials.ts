import * as THREE from 'three';
import type { CustomComponent } from './level';

/** Rooftop lawns blend sand detail into the turf according to vertex colour. */
export function createTurfSurface(c: CustomComponent, map: THREE.Texture, sand: THREE.Texture) {
  const material = new THREE.MeshStandardMaterial({
    color: c.color ?? '#ffffff', vertexColors: !!c.colors, map, roughness: .94, metalness: 0,
    side: c.doubleSided ? THREE.DoubleSide : THREE.FrontSide, fog: c.fog !== false,
  });
  material.onBeforeCompile=shader=>{
    shader.uniforms.uCountrySand={value:sand};
    shader.fragmentShader='uniform sampler2D uCountrySand;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #ifdef USE_MAP
        vec3 turfSample=texture2D(map,vMapUv).rgb;
        float bladeValue=dot(turfSample,vec3(.24,.62,.14));
        vec3 detail=vec3(.69+bladeValue*.62);
        #ifdef USE_COLOR
          float sandWeight=smoothstep(.99,1.08,vColor.r/max(vColor.g,.001));
          vec3 sandSample=texture2D(uCountrySand,vMapUv*.7).rgb;
          detail=mix(detail,vec3(.72+dot(sandSample,vec3(.3,.6,.1))*.35),sandWeight);
        #endif
        diffuseColor.rgb*=detail;
      #endif
    `);
  };
  material.customProgramCacheKey=()=> 'country-club-turf-sand-v1';
  return material;
}

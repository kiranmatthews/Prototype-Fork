import * as THREE from 'three';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';
import { SURF_GLSL, SWELL_GLSL } from './coastalSurf';
import { SPILLWAY, type PoolFlow } from './poolTide';

/** Old published editor snapshots carry these names rather than a material
 * tag. Recognize registered old water surfaces, never arbitrary blue geometry. */
export function isStandingWater(c: { t: string; solid?: boolean; materialStyle?: string; nm?: string; tex?: string }): boolean {
  return c.t === 'mesh' && c.solid === false && (c.materialStyle === 'water' ||
    (c.materialStyle===undefined && (c.tex??'solid')==='solid' &&
      ['Still luminous underground sea','Standing service-well water','Standing water in closed service well','Custard Creek water ribbon'].includes(c.nm ?? '')));
}

/** Rectangular, horizontal authored water gets enough vertices to show the
 * same wave stack. Other shapes retain their exact authoring geometry. */
export function refineStandingWater(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  geometry.computeBoundingBox();
  const b=geometry.boundingBox!,size=b.getSize(new THREE.Vector3());
  const refineTriangles=()=>{const refined=new TessellateModifier(2,4).modify(geometry);geometry.dispose();return refined;};
  if(size.x<0.01 || size.z<0.01)return geometry;
  if(geometry.hasAttribute('color'))return refineTriangles();
  if(size.y>0.001)return refineTriangles();
  const positions=geometry.getAttribute('position');
  const corners=new Set<string>();
  // Restrict replacement to rectangles: arbitrary custom water outlines must
  // never become their bounding rectangle or grow across a playable floor.
  for(let i=0;i<positions.count;i++) {
    const x=positions.getX(i),z=positions.getZ(i);
    if(Math.min(Math.abs(x-b.min.x),Math.abs(x-b.max.x))>0.001 ||
      Math.min(Math.abs(z-b.min.z),Math.abs(z-b.max.z))>0.001)return refineTriangles();
    corners.add(`${x.toFixed(3)},${z.toFixed(3)}`);
  }
  if(corners.size!==4)return refineTriangles();
  const indices=geometry.getIndex();let area=0;
  for(let i=0,n=indices?.count??positions.count;i<n;i+=3){
    const a=indices?indices.getX(i):i,c=indices?indices.getX(i+1):i+1,d=indices?indices.getX(i+2):i+2;
    area+=Math.abs((positions.getX(c)-positions.getX(a))*(positions.getZ(d)-positions.getZ(a))-
      (positions.getZ(c)-positions.getZ(a))*(positions.getX(d)-positions.getX(a)))*.5;
  }
  if(Math.abs(area-size.x*size.z)>0.001)return refineTriangles();
  const grid=new THREE.PlaneGeometry(size.x,size.z,Math.min(128,Math.ceil(size.x/2)),Math.min(256,Math.ceil(size.z/2)));
  grid.rotateX(-Math.PI/2);grid.translate((b.min.x+b.max.x)/2,b.min.y,(b.min.z+b.max.z)/2);
  geometry.dispose();return grid;
}

/** When water overtops a low bank the player can see the flood edge-on.
 * Extract its perimeter before tessellation so shared triangle seams never
 * become walls. Only the horizontal surface participates in swimming. */
export function createTideSides(surface: THREE.BufferGeometry, color: string, depth: number,
  overflow?: THREE.Vector4): THREE.Mesh {
  const outline = new THREE.EdgesGeometry(surface);
  const ends = outline.getAttribute('position');
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const water = new THREE.Color(color);
  const lip = water.clone().lerp(new THREE.Color(0xffffff), .62);
  const deep = water.clone().multiplyScalar(.24);
  for (let i = 0; i < ends.count; i += 2) {
    const start = positions.length / 3;
    for (const j of [i, i + 1]) {
      const x = ends.getX(j), y = ends.getY(j), z = ends.getZ(j);
      positions.push(x, y, z, x, y - .12, z, x, y - depth, z);
      colors.push(lip.r, lip.g, lip.b, water.r, water.g, water.b, deep.r, deep.g, deep.b);
    }
    for (const v of [0, 1, 3, 3, 1, 4, 1, 2, 4, 4, 2, 5]) indices.push(start + v);
  }
  outline.dispose();
  const sides = new THREE.BufferGeometry();
  sides.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  sides.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  sides.setIndex(indices);
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: overflow ? .96 : .8,
    depthWrite: false, forceSinglePass: true,
  });
  if (overflow) {
    // Leave the top welded to the pool. The lower two rows clear the
    // rock at the outlet, with the rest of the perimeter buried in clay.
    const top = surface.getAttribute('position').getY(0);
    material.onBeforeCompile = shader => {
      shader.uniforms.uSpill = { value: overflow };
      shader.uniforms.uWaterTop = { value: top };
      const shared = 'uniform vec4 uSpill; varying vec2 vSheet;\n';
      shader.vertexShader = shared + 'uniform float uWaterTop;\n' + shader.vertexShader.replace(
        '#include <project_vertex>', `
        vec4 bank = modelMatrix * vec4(transformed, 1.0);
        float drop = max(0.0, uWaterTop - position.y);
        vSheet = vec2(dot(bank.xz, vec2(-uSpill.y, uSpill.x)), drop * length(modelMatrix[1].xyz));
        bank.xz += uSpill.xy * (.10 * uSpill.z * step(.001, drop));
        vec4 mvPosition = viewMatrix * bank;
        gl_Position = projectionMatrix * mvPosition;`);
      // Map streaks to travel time so the foam accelerates as it falls.
      shader.fragmentShader = shared + shader.fragmentShader.replace(
        '#include <color_fragment>', `#include <color_fragment>
        float fallTime = (sqrt(4.0 + 19.62 * vSheet.y) - 2.0) / 9.81;
        float t = fallTime - uSpill.w;
        float lane = vSheet.x * 3.8 + .15 * sin(t * 7.0 + vSheet.x * 2.1);
        float seed = sin(floor(lane) * 15.3);
        float stripe = 1.0 - smoothstep(.025, .17, abs(fract(lane) - .5));
        float foam = stripe * smoothstep(.36, .94, sin(t * (11.0 + seed * 3.0) + seed * 9.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.83, 1., .99), uSpill.z * (.09 + .81 * foam));
        diffuseColor.a *= uSpill.z;`);
    };
    material.customProgramCacheKey = () => 'spillway-v1';
  }
  const mesh = new THREE.Mesh(sides, material);
  mesh.userData.visualOnly = mesh.userData.noWaterShore = true;
  mesh.raycast = () => {};
  return mesh;
}

/** A horizontal jet clearing each rocky lip. The surface cuts the sheet
 * at its current height, so the spray travels back towards the rock as
 * the pool fills. Vertices store travel time, not distance down the fall. */
export function createPoolFalls(flow: PoolFlow, low: number, clock: {value:number}, rider: THREE.Vector3): THREE.Mesh {
  const vertices: number[] = [], indices: number[] = [], sheet: number[] = [];
  const {x:dx, y:dz, z:forward, w:reverse} = flow.jets;
  for (const [i, lip] of flow.falls.entries()) {
    const speed = i ? reverse : forward;
    for (let j = 0; j <= 18; j++) {
      const t = j / 18 * Math.sqrt(2 * (lip.z + .2) / 9.81);
      const n = vertices.length / 3;
      for (const side of [-1, 1]) {
        const half = lip.w * (.5 + .06 * t) * side;
        vertices.push(lip.x + dx * speed * t - dz * half, low + lip.z - 4.905 * t * t,
          lip.y + dz * speed * t + dx * half);
        sheet.push(side, t, i);
      }
      if (j) indices.push(n - 2, n - 1, n, n, n - 1, n + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('sheet', new THREE.Float32BufferAttribute(sheet, 3));
  geometry.setIndex(indices);
  const material = new THREE.MeshBasicMaterial({
    side: THREE.DoubleSide, transparent: true, forceSinglePass: true, depthWrite: false,
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.uPower = {value:flow.power};
    shader.uniforms.uPhase = {value:flow.phase};
    shader.uniforms.uRunner = {value:rider};
    shader.uniforms.uLow = {value:low};
    shader.uniforms.uClock = clock;
    const common = 'varying vec3 vFall, vPoint; varying float vLift;\n';
    shader.vertexShader = common + 'attribute vec3 sheet; uniform float uLow;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>
      vFall = sheet;
      vPoint = position;
      vLift = position.y - uLow;`);
    shader.fragmentShader = common + 'uniform vec4 uPower; uniform vec3 uPhase, uRunner; uniform float uClock;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', `
      // Let the surge propagate from the rock lip down to the pool.
      float fall = max(0.,vLift + 4.905*vFall.y*vFall.y - uPower.w);
      float ahead = max(0.,sqrt(2.*fall/9.81) - vFall.y);
      float feed = max(0.,uPhase.z*(1.-2.*vFall.z)) *
        smoothstep(-1.,0.,uPhase.x+ahead) * (1.-smoothstep(-.5,0.,uPhase.y+ahead));
      float t = uClock - vFall.y;
      float u = vFall.x + .032 * sin(10.0*t + 4.0*vFall.z);
      float edge = .065 + .88*feed - abs(u);
      if (edge < 0.0 || vLift < uPower.w - .06) discard;
      float strand = sin(32.0*u + .6*sin(11.0*t));
      float foam = smoothstep(.16,.92,strand)*smoothstep(-.35,.74,sin(17.0*t + 9.0*u));
      float jet = max(foam,1.0-smoothstep(.01,.085,edge));
      float froth = 1.0-smoothstep(.0,.65,vLift-uPower.w-.15*strand);
      diffuseColor.rgb = mix(vec3(.045,.52,.68),vec3(.88,1.,.97),max(froth,max(jet,.13+.09*strand)));
      // The bank trail can pass underneath a jet. Keep the rider
      // visible through spray that crosses the line of sight.
      vec3 axis = uRunner+vec3(0.,1.,0.)-cameraPosition;
      vec3 ray = vPoint-cameraPosition;
      float along = clamp(dot(ray,axis)/max(.001,dot(axis,axis)),0.,1.);
      diffuseColor.a *= mix(.12,.96,smoothstep(1.25,3.3,length(ray-along*axis)));
      `);
  };
  material.customProgramCacheKey = () => 'pool-cascades-v1';
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Pool feeders';
  mesh.userData.visualOnly = mesh.userData.noWaterShore = true;
  mesh.raycast = () => {};
  return mesh;
}

/** Pools stay flat and quiet. Only a flowing surface opts into wave shaders. */
export function createStandingWaterMaterial(clock: {value:number}, color: string, emissive: string | undefined,
  geometry: THREE.BufferGeometry, flowing = false, tide?: THREE.Vector4, flow?: PoolFlow): THREE.MeshStandardMaterial {
  geometry.computeBoundingBox();const b=geometry.boundingBox!;
  const material=new THREE.MeshStandardMaterial({color,emissive:emissive??'#000000',roughness:0.38,
    metalness:0.04,side:THREE.DoubleSide});
  material.userData.waterSurface=true;material.userData.noWaterShore=true;
  if(!flowing)return material;
  material.onBeforeCompile=shader=>{
    shader.uniforms.uStillTime=clock;
    shader.uniforms.uStillBounds={value:new THREE.Vector4(b.min.x,b.min.z,b.max.x,b.max.z)};
    shader.uniforms.uSurf={value:new THREE.Vector4(0.06,7.2,3.0,0.32)};
    const shared=`uniform float uStillTime; uniform vec4 uStillBounds;
      varying vec2 vStillXZ; varying float vStillShore;
      ${SURF_GLSL}\n${SWELL_GLSL}\n
      float stillShore(vec2 xz) {return min(min(xz.x-uStillBounds.x,uStillBounds.z-xz.x),
        min(xz.y-uStillBounds.y,uStillBounds.w-xz.y));}
      void stillWave(vec2 xz, float shore, out vec3 disp, out vec2 slope) {
        disp=vec3(0.0);slope=vec2(0.0);
        coastSwells(xz,shore*4.0,uStillTime,vec4(18.0,0.075,0.45,0.5),vec2(0.85,0.53),
          vec4(8.0,0.035,0.5,0.4),vec2(-0.3,0.954),disp,slope);
      }\n`;
    // A tide already moves the whole mesh. Keep its perimeter flush with
    // the sides and use the wave slopes for light on the moving water.
    const swell = tide ? '' : `
      vec3 waterDisp;vec2 waterSlope;stillWave(vStillXZ,vStillShore,waterDisp,waterSlope);
      transformed.y+=waterDisp.y;`;
    shader.vertexShader=shared+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vStillXZ=(modelMatrix*vec4(position,1.0)).xz;vStillShore=stillShore(position.xz);
      ${swell}`);
    shader.fragmentShader=shared+shader.fragmentShader
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 waterDisp;vec2 waterSlope;stillWave(vStillXZ,vStillShore,waterDisp,waterSlope);
        normal=normalize(mat3(viewMatrix)*vec3(waterSlope.x,1.0,waterSlope.y));`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        float noise=0.5+0.24*sin(vStillXZ.x*2.4+uStillTime*0.4)*sin(vStillXZ.y*3.1-uStillTime*0.3);
        float foam=surfFoam(vStillShore,vStillXZ,uStillTime,noise);
        diffuseColor.rgb=mix(diffuseColor.rgb*mix(0.78,1.08,smoothstep(0.0,2.5,vStillShore)),
          vec3(0.83,0.94,0.94),foam);`);
    if (tide) {
      // Stagger the ripples across the stream. Their pointed ends face
      // downstream and the foam travels at the speed of the current.
      shader.uniforms.uTide = {value:tide};
      shader.fragmentShader = 'uniform vec4 uTide;\n' + shader.fragmentShader.replace(
        '#include <alphamap_fragment>', `
        vec2 stream = vec2(dot(vStillXZ,uTide.xy)-uTide.w, dot(vStillXZ,vec2(-uTide.y,uTide.x)));
        float lane = floor(stream.y / 3.1);
        float along = mod(stream.x+sin(lane*17.2)*18.0,6.4)-3.2;
        float across = mod(stream.y,3.1)-1.55;
        float edge = along + 0.86*abs(across) + 0.055*sin(stream.y*7.0+uStillTime);
        float lip = 1.0-smoothstep(.07,.16,abs(edge));
        float trail = 1.0-smoothstep(.04,.11,abs(edge+.52));
        float wake = max(lip,trail*.8)*(1.0-smoothstep(.49,.91,abs(across)));
        float streak = (1.0-smoothstep(.01,.09,abs(across-1.17)))*(1.0-smoothstep(.55,1.35,abs(along+1.2)));
        vec3 calm = diffuseColor.rgb;
        diffuseColor.rgb=mix(calm,vec3(.9,1.0,.93),max(wake,streak)*uTide.z);
        #include <alphamap_fragment>`);
      if (flow) {
        shader.uniforms.uOutlet = { value: flow.outlet };
        shader.uniforms.uPower = { value: flow.power };
        shader.uniforms.uFalls = { value: flow.falls };
        shader.uniforms.uJets = { value: flow.jets };
        shader.fragmentShader = 'uniform vec4 uOutlet, uPower, uJets, uFalls[2];\n' + shader.fragmentShader.replace(
          '#include <alphamap_fragment>', `
          vec2 outDir = normalize(uOutlet.zw);
          vec2 toLip = uOutlet.xy - vStillXZ;
          float run = dot(toLip,outDir);
          float side = dot(toLip,vec2(-outDir.y,outDir.x));
          float w = length(uOutlet.zw);
          float draw = (1.0-smoothstep(1.,${SPILLWAY.reach},run))*(1.0-smoothstep(.7*w,w+${SPILLWAY.flank},abs(side))) * uPower.z;
          diffuseColor.rgb = mix(diffuseColor.rgb, calm, smoothstep(0.,.55,draw));
          float rush = run + uStillTime*${SPILLWAY.speed} + .65*abs(side);
          float tongue = smoothstep(.64,.98,cos(rush*2.5+.12*sin(6.0*side)));
          float lipFoam = 1.0-smoothstep(.2,1.2,run-.23*sin(5.*side+uStillTime*8.));
          diffuseColor.rgb = mix(diffuseColor.rgb,mix(vec3(.04,.52,.64),vec3(.96,1.,1.),max(lipFoam,tongue)),draw);
          for (int i=0;i<2;i++) {
            vec4 ledge = uFalls[i];
            float power = i == 0 ? uPower.x : uPower.y;
            vec2 dir = uJets.xy;
            float reach = (i == 0 ? uJets.z : uJets.w)*sqrt(2.0*max(0.,ledge.z-uPower.w)/9.81);
            vec2 at = vStillXZ - ledge.xy - dir*reach;
            float row = dot(at,vec2(dir.y,-dir.x));
            float d = length(vec2(dot(at,dir),max(0.,abs(row)-ledge.w*(.05+.46*power))));
            float boil = 1.0-smoothstep(.45,1.75,d+.25*sin(row*5.+uStillTime*6.));
            float ring = smoothstep(.55,.98,sin(d*5.-uStillTime*6.))*(1.0-smoothstep(1.,3.1,d));
            diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.86,1.,1.),max(boil,ring)*(.13+.81*power));
          }
          #include <alphamap_fragment>`);
      }
    }
  };
  material.customProgramCacheKey=()=> flow ? 'pool-flow-v1' : tide ? 'tidal-water-v1' : 'sheltered-coastal-water-v1';
  return material;
}

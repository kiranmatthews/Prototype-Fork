import * as THREE from 'three';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';

/** A compact, seeded density volume with baked sun transmittance. The box is
 * only the ray-march domain; it is never a visible slab or a contact surface.
 * All views use the same density field and sampling budget, including captures.
 * Conceptual references: Guerrilla's 2015 cloud presentation and GPU Gems 39.
 * Implementation is original; SimplexNoise is the existing MIT Three.js addon. */
export function createCloudPlatform(width: number, depth: number, seed: number, landing = true, padding = 0, shape: 'platform'|'island' = 'platform'): THREE.Mesh {
  let state=seed|0;
  const random=()=>{state=Math.imul(state,1664525)+1013904223|0;return (state>>>0)/4294967296;};
  const noise=new SimplexNoise({random});
  // Free-floating scenery needs room for curls beyond the nominal footprint.
  // Padding expands only the sampling domain, never the density itself.
  const min=new THREE.Vector3(-width/2-.5-padding,-6.2,-depth/2-1.3-padding);
  const size=new THREE.Vector3(width+1+padding*2,8.6,depth+2.6+padding*2);
  const nx=Math.ceil(size.x/.16),ny=shape==='island'?96:56,nz=Math.ceil(size.z/.16);
  const count=nx*ny*nz,data=new Uint8Array(count*4),density=new Float32Array(count);
  const smoothMin=(a:number,b:number,k:number)=>{
    const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;
  };
  const lobes:{x:number;y:number;z:number;rx:number;ry:number;rz:number}[]=[];
  if(shape==='island'){
    // A single connected island body: large peripheral billows, a supported
    // crown and a deep cloud underside. Bake their union and sunlight together
    // so the silhouette has no overlapping transparent-volume seams.
    for(let i=0;i<10;i++){
      const a=i*Math.PI*2/10,r=7.1+(random()-.5)*.8;
      const x=Math.cos(a)*r,z=Math.sin(a)*r,rx=2.9+random()*.7,rz=2.9+random()*.7;
      lobes.push({x,y:-2.2+(random()-.5)*.3,z,rx,ry:2.65+random()*.5,rz});
      for(let j=0;j<3;j++){
        const curl=a+(random()-.5)*1.5,s=0.7+random()*.6;
        lobes.push({x:x+Math.cos(curl)*rx*.7,y:-2.3+(random()-.5)*2.4,
          z:z+Math.sin(curl)*rz*.7,rx:s,ry:s*.9,rz:s});
      }
    }
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      lobes.push({x:Math.cos(a)*3.4,y:-1.5,z:Math.sin(a)*3.4,rx:3.8,ry:2.2,rz:3.8});
    }
  }else{
  const columns=Math.max(3,Math.ceil(width/2.2));
  for(let i=0;i<columns;i++)for(let row=-1;row<=1;row++){
    const x=(i/(columns-1)-.5)*(width-2.7)+(random()-.5)*.55;
    const z=row*depth*.34+(random()-.5)*.7;
    const y=-2+(random()-.5)*.8;
    const rx=1.6+random()*.9,ry=1.8+random()*.85,rz=1.45+random()*.8;
    lobes.push({x,y,z,rx,ry,rz});
    // Smaller curls merge into the large billows instead of separate spheres.
    for(let j=0;j<2;j++){
      const a=random()*Math.PI*2,r=.65+random()*.5;
      lobes.push({x:x+Math.cos(a)*rx*.65,y:y-.25+(random()-.5)*ry,
        z:z+Math.sin(a)*rz*.8,rx:r,ry:r*.9,rz:r});
    }
  }
  }
  const volumes=lobes.map(b=>{
    const m=Math.min(b.rx,b.ry,b.rz);
    return {...b,m,limit:(1+1.5/m)**2,xz:0};
  });
  const nearby:typeof volumes=[];
  for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){
    const px=min.x+x/(nx-1)*size.x,pz=min.z+z/(nz-1)*size.z;
    // Cull contributors outside this column's entire iso-surface influence.
    // This changes construction cost only, never the density/render fidelity.
    nearby.length=0;
    for(const b of volumes){
      b.xz=((px-b.x)/b.rx)**2+((pz-b.z)/b.rz)**2;
      if(b.xz<b.limit)nearby.push(b);
    }
    for(let y=0;y<ny;y++){
      const py=min.y+y/(ny-1)*size.y;
      let d=(Math.sqrt((px/(width*.47))**2+((py+2)/1.7)**2+(pz/(depth*(shape==='island'?.47:.29)))**2)-1)*1.7;
      for(const b of nearby){
        const e=(Math.sqrt(b.xz+((py-b.y)/b.ry)**2)-1)*b.m;
        d=smoothMin(d,e,.52);
      }
      if(d>.85)continue;
      const detail=noise.noise3d(px*.78,py*.78,pz*.78)*.32+
        noise.noise3d(px*1.9,py*1.9,pz*1.9)*.14+noise.noise3d(px*4.7,py*4.7,pz*4.7)*.055;
      d+=detail;
      // The broad crown reads as cloud but meets the separate landing plane.
      // Keep the travelling corridor clear; taller curls live along the shoulders.
      const shoulder=THREE.MathUtils.smoothstep(Math.abs(pz),1.25,depth*.43);
      const cap=.09+shoulder*.95+noise.noise3d(px*.65,2,pz*.65)*.055;
      if(shape==='island'){
        const crown=.22+noise.noise3d(px*.55,2,pz*.55)*.07+
          THREE.MathUtils.smoothstep(Math.hypot(px,pz),6.9,9.2)*.9;
        d=Math.max(d,py-crown);
      }else if(landing)d=Math.max(d,py-cap);
      // Visible top ends at the authored edge; the underside may softly overhang.
      if(landing)d=Math.max(d,Math.abs(px)-width/2-Math.max(0,-py)*.13);
      density[x+nx*(y+ny*z)]=THREE.MathUtils.smoothstep(-d,-.14,.32);
    }
  }
  // All sun rays use the same offsets from integer grid positions. Reuse
  // those trilinear weights across the entire volume.
  const sun=new THREE.Vector3(-.34,.38,-.86).normalize();
  const taps=[];
  for(let s=.24;s<8;s+=.48){
    const x=sun.x*s/size.x*(nx-1),y=sun.y*s/size.y*(ny-1),z=sun.z*s/size.z*(nz-1);
    const dx=Math.floor(x),dy=Math.floor(y),dz=Math.floor(z);
    taps.push({dx,dy,dz,offset:dx+nx*(dy+ny*dz),fx:x-dx,fy:y-dy,fz:z-dz});
  }
  const lerp=THREE.MathUtils.lerp;
  const layer=(i:number,fx:number,fy:number)=>lerp(
    lerp(density[i],density[i+1],fx),lerp(density[i+nx],density[i+nx+1],fx),fy);
  for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
    const i=x+nx*(y+ny*z),v=density[i];if(v===0)continue;
    let opticalDepth=0;
    for(const tap of taps){
      // Once this ray exits the grid, all later samples are empty.
      if(x+tap.dx<0||x+tap.dx>=nx-1||y+tap.dy<0||y+tap.dy>=ny-1||z+tap.dz<0||z+tap.dz>=nz-1)break;
      const j=i+tap.offset;
      opticalDepth+=lerp(layer(j,tap.fx,tap.fy),layer(j+nx*ny,tap.fx,tap.fy),tap.fz)*.48;
    }
    data[i*4]=Math.round(v*255);
    data[i*4+1]=Math.round(Math.exp(-opticalDepth*.72)*255);
    data[i*4+2]=Math.round(Math.exp(-opticalDepth*.16)*255);
  }
  // Store a conservative Manhattan distance to density in the spare alpha
  // channel, in quarter-voxel units. Crossing row/slice boundaries in these
  // two sweeps only shortens the bound, so needs no special edge handling.
  const row=4*nx,slice=row*ny;
  for(let i=3;i<data.length;i+=4){
    if(data[i-3])continue;
    data[i]=Math.min(255,4+Math.min(i>=4?data[i-4]:255,
      i>=row?data[i-row]:255,i>=slice?data[i-slice]:255));
  }
  for(let i=data.length-1;i>=0;i-=4){
    if(!data[i])continue;
    data[i]=Math.min(data[i],4+Math.min(i+4<data.length?data[i+4]:255,
      i+row<data.length?data[i+row]:255,i+slice<data.length?data[i+slice]:255));
  }
  const texture=new THREE.Data3DTexture(data,nx,ny,nz);
  texture.format=THREE.RGBAFormat;texture.type=THREE.UnsignedByteType;
  texture.minFilter=texture.magFilter=THREE.LinearFilter;texture.unpackAlignment=1;texture.needsUpdate=true;
  const material=new THREE.ShaderMaterial({
    name:'Cumulus density · sun extinction and multiple scattering',glslVersion:THREE.GLSL3,
    transparent:true,depthWrite:true,side:THREE.BackSide,fog:true,
    uniforms:{...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),uVolume:{value:texture},uMin:{value:min},uSize:{value:size},uLightScale:{value:1}},
    vertexShader:`varying vec3 vOrigin;varying vec3 vDirection;
void main(){
  vOrigin=(inverse(modelMatrix)*vec4(cameraPosition,1.0)).xyz;
  vDirection=position-vOrigin;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
}`,
    fragmentShader:`precision highp sampler3D;
out vec4 cloudOutput;
#define gl_FragColor cloudOutput
uniform sampler3D uVolume;uniform vec3 uMin;uniform vec3 uSize;uniform float uLightScale;
uniform mat4 modelViewMatrix;uniform mat4 projectionMatrix;
varying vec3 vOrigin;varying vec3 vDirection;
#include <fog_pars_fragment>
void main(){
  vec3 ray=normalize(vDirection),inv=1.0/ray;
  vec3 a=(uMin-vOrigin)*inv,b=(uMin+uSize-vOrigin)*inv;
  vec3 near=min(a,b),far=max(a,b);
  float start=max(0.0,max(max(near.x,near.y),near.z));
  float end=min(min(far.x,far.y),far.z);
  if(end<=start)discard;
  float ds=(end-start)/80.0;
  float stride=dot(abs(ray)*vec3(textureSize(uVolume,0))/uSize,vec3(ds));
  float stepsPerVoxel=1.0/max(.0001,stride);
  float jitter=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
  vec4 sum=vec4(0.0);float first=end;bool hit=false;
  for(int i=0;i<80;i++){
    float t=start+(float(i)+jitter)*ds;
    vec3 point=vOrigin+ray*t;
    vec3 uv=(point-uMin)/uSize;
    vec4 cloud=texture(uVolume,uv);
    if(cloud.r<.006){
      // Reserve three cells for trilinear support and one for rounding.
      // Skip whole steps so the jittered samples in cloud stay identical.
      i+=int(max(0.0,cloud.a*63.75-4.0)*stepsPerVoxel);
      continue;
    }
    float alpha=1.0-exp(-cloud.r*ds*2.5);
    vec3 light=vec3(.30,.40,.56)*.65+vec3(1.0,.97,.91)*(cloud.g*.49+cloud.b*.27);
    // A low-density sunward fringe has a soft silver lining, without specular.
    light+=vec3(.09,.10,.12)*(1.0-cloud.r)*cloud.g;
    float weight=(1.0-sum.a)*alpha;
    sum.rgb+=weight*light;sum.a+=weight;
    // Locate the opacity threshold inside the step. Using the first
    // jittered sample directly makes a solid cutting the cloud look serrated.
    if(!hit&&sum.a>.08){first=t+ds*(.5-(sum.a-.08)/weight);hit=true;}
    if(sum.a>.995)break;
  }
  if(sum.a<.015)discard;
  vec4 view=modelViewMatrix*vec4(vOrigin+ray*first,1.0);
  vec4 clip=projectionMatrix*view;
  gl_FragDepth=clip.z/clip.w*.5+.5;
  gl_FragColor=vec4(sum.rgb/max(sum.a,.001)*uLightScale,sum.a);
  #ifdef USE_FOG
    float cloudFog=smoothstep(fogNear,fogFar,-view.z);
    gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,cloudFog);
  #endif
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  material.addEventListener('dispose',()=>texture.dispose());
  const geometry=new THREE.BoxGeometry(size.x,size.y,size.z);
  geometry.translate(min.x+size.x/2,min.y+size.y/2,min.z+size.z/2);
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='Volumetric cumulus platform';
  mesh.userData.visualOnly=true;mesh.userData.cloudPlatformVisual=true;mesh.userData.cloudRoadVisual=true;
  mesh.userData.castShadow=false;mesh.userData.edgeGrinding=false;
  mesh.userData.densityResolution=[nx,ny,nz];mesh.userData.densityBytes=data.byteLength;
  return mesh;
}

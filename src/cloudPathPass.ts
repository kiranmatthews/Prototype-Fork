import * as THREE from 'three';
import {FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js';

export const CLOUD_PATH_HEIGHT = 360;
// Reserved only during this pass. Ordinary mesh/camera masks are restored.
const CLOUD_LAYER = 1 << 29;

export function cloudPathSize(width:number,height:number){
  const h=Math.max(1,Math.min(CLOUD_PATH_HEIGHT,Math.round(height)));
  return {width:Math.max(1,Math.round(width*h/Math.max(1,height))),height:h};
}

// Read the same surface up to a metre away (or 2% of the distance).
// Convert the cutoff back to projected depth once before comparing taps.
const surfaceDepth=`
uniform vec2 depthProjection;
float viewDistance(float d){
  return depthProjection.y/(2.0*d-1.0+depthProjection.x);
}
float surfaceLimit(float d){
  float z=viewDistance(d);
  return .5*(depthProjection.y/(z+max(1.0,z*.02))-depthProjection.x+1.0);
}
`;

/** Low-resolution cloud colour/depth, composited against the full-resolution
 * scene depth. Opaque silhouettes stay crisp; only the cloud image is filtered.
 * The density field, geometry and ray spacing are independent of this target. */
export class CloudPathPass {
  enabled=true;
  featherEdges=true;
  private target:THREE.WebGLRenderTarget|null=null;
  private featherTarget:THREE.WebGLRenderTarget|null=null;
  private readonly clouds:THREE.Object3D[]=[];
  private readonly masks:number[]=[];
  private readonly frustum=new THREE.Frustum();
  private readonly projectionView=new THREE.Matrix4();
  private readonly viewport=new THREE.Vector4();
  private readonly scissor=new THREE.Vector4();
  private readonly physicalViewport=new THREE.Vector4();
  private readonly targetViewport=new THREE.Vector4();
  private readonly clearColor=new THREE.Color();
  private frames=0;
  private readonly depthProjection=new THREE.Vector2();
  private readonly featherMaterial=new THREE.ShaderMaterial({
    name:'Cloud edge feather · 360p',depthTest:false,depthWrite:false,toneMapped:false,blending:THREE.NoBlending,
    glslVersion:THREE.GLSL3,
    uniforms:{tCloud:{value:null},tDepth:{value:null},texel:{value:new THREE.Vector2()},depthProjection:{value:this.depthProjection}},
    vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}`,
    fragmentShader:`uniform sampler2D tCloud,tDepth;uniform vec2 texel;varying vec2 vUv;
layout(location=0) out vec4 feather;
layout(location=1) out vec4 surface;
${surfaceDepth}
void main(){
  vec4 c=texture2D(tCloud,vUv);
  vec4 l=texture2D(tCloud,vUv-vec2(texel.x,0.0)),r=texture2D(tCloud,vUv+vec2(texel.x,0.0));
  vec4 b=texture2D(tCloud,vUv-vec2(0.0,texel.y)),t=texture2D(tCloud,vUv+vec2(0.0,texel.y));
  float cZ=texture(tDepth,vUv).r;
  vec4 d=vec4(texture(tDepth,vUv-vec2(texel.x,0)).r,texture(tDepth,vUv+vec2(texel.x,0)).r,
    texture(tDepth,vUv-vec2(0,texel.y)).r,texture(tDepth,vUv+vec2(0,texel.y)).r);
  // Carry depth out as far as the feather. At the join of two clouds
  // filter each separately to keep intervening solids visible.
  float depth=cZ<1.0?cZ:min(min(d.x,d.y),min(d.z,d.w));
  float z=viewDistance(depth);
  vec4 separation=abs(depthProjection.y/(2.0*d-1.0+depthProjection.x)-z)/max(1.0,z*.02);
  vec4 same=max(step(separation,vec4(1)),step(1.0,d));
  l=mix(c,l,same.x);r=mix(c,r,same.y);b=mix(c,b,same.z);t=mix(c,t,same.w);
  // Suppress small depth fluctuations where a solid pierces the mist.
  // Do not pull the outline toward clear sky or another cloud.
  vec4 weight=(1.0-smoothstep(.30,.85,separation))*(1.0-step(1.0,d));
  depth+=dot(d-depth,weight)/(1.8+dot(weight,vec4(1)));
  // Mark the lower-left corner of each 2x2 footprint that could need
  // two depth tests. RGB holds 24-bit depth. Using RGBA8 here keeps
  // this pass available on devices with only half-float colour buffers.
  float diag=texture(tDepth,vUv+texel).r;
  float lo=min(min(cZ,d.y),min(d.w,diag)),hi=max(max(cZ,d.y),max(d.w,diag));
  uvec3 bits=uvec3(uint(round(depth*16777215.0)));
  vec3 rgb=vec3((bits>>uvec3(16,8,0))&255u)/255.0;
  // A steep, continuous face can also cut through a wall between
  // samples. Mark a relative change of 0.3% without two extra divides.
  float steep=step(.003*(.5-.5*depthProjection.x-lo),hi-lo);
  float separate=float(hi>=1.0||hi>surfaceLimit(lo));
  surface=vec4(rgb,lo>=1.0 ? 0.0 : max(.5*steep,separate));
  vec4 change=max(max(abs(c-l),abs(c-r)),max(abs(c-b),abs(c-t)));
  float edge=smoothstep(.025,.14,max(max(change.r,change.g),max(change.b,change.a)));
  // One low-resolution pixel of gradient at coverage/shading discontinuities.
  // Smooth cloud interiors pass through unchanged. Colour stays premultiplied.
  feather=mix(c,(c*4.0+l+r+b+t)/8.0,edge);
}`,
  });
  private readonly featherQuad=new FullScreenQuad(this.featherMaterial);
  private readonly material=new THREE.ShaderMaterial({
    name:'Cloud path · smooth 360p composite',glslVersion:THREE.GLSL3,
    uniforms:{tCloud:{value:null},tDepth:{value:null},feathered:{value:true},depthProjection:{value:this.depthProjection}},
    transparent:true,premultipliedAlpha:true,depthTest:true,depthWrite:true,
    vertexShader:`varying vec2 vUv;flat out int behind;
void main(){
  vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0,1);
  behind=gl_VertexID<3?1:0;
}`,
    fragmentShader:`out vec4 cloudOutput;
#define gl_FragColor cloudOutput
uniform sampler2D tCloud,tDepth;uniform bool feathered;varying vec2 vUv;flat in int behind;
${surfaceDepth}
float readDepth(vec4 sampleDepth){
  // Each stored byte arrives normalized. 16777215 / 255 = 65793.
  return feathered?dot(sampleDepth.rgb,vec3(65536,256,1))/65793.0:sampleDepth.r;
}
void main(){
  ivec2 last=textureSize(tDepth,0)-1;
  vec2 p=clamp(vUv*vec2(last+1)-.5,vec2(0),vec2(last)),f=fract(p);
  ivec2 a=ivec2(p),b=min(a+1,last);
  vec4 first=texelFetch(tDepth,a,0);
  // Clear sky and ordinary faces reject the second depth test in one fetch.
  if(behind!=0&&feathered&&first.a==0.0)discard;
  vec4 cloud=texture(tCloud,vUv);
  if(cloud.a<.001)discard;
  vec4 d=vec4(readDepth(first),readDepth(texelFetch(tDepth,ivec2(b.x,a.y),0)),
    readDepth(texelFetch(tDepth,ivec2(a.x,b.y),0)),readDepth(texelFetch(tDepth,b,0)));
  vec4 w=vec4(1.0-f.x,f.x,1.0-f.x,f.x)*vec4(1.0-f.y,1.0-f.y,f.y,f.y);
  // Exclude the clear value from depth interpolation at the boundary.
  float nearest=min(min(d.x,d.y),min(d.z,d.w));
  w*=1.0-step(1.0,d);
  if(!feathered||first.a>.75){
    vec4 front=w*step(d,vec4(surfaceLimit(nearest))),back=w-front;
    if(dot(back,vec4(1))>0.0){
      // Resolve only the split footprint manually. Divide out the later
      // foreground blend so both layers still sum to the filtered colour.
      vec4 c0=texelFetch(tCloud,a,0),c1=texelFetch(tCloud,ivec2(b.x,a.y),0),
           c2=texelFetch(tCloud,ivec2(a.x,b.y),0),c3=texelFetch(tCloud,b,0);
      mat4 taps=mat4(c0,c1,c2,c3);
      cloud=taps*front;
      if(behind!=0)cloud=taps*back/max(1.0-cloud.a,.0001);
      else if(cloud.a<.001)discard;
      w=behind!=0?back:front;
    }else if(behind!=0)discard;
  }
  float support=dot(w,vec4(1));
  if(support<=0.0)discard;
  float depth=nearest+dot(d-nearest,w)/support;
  if(feathered&&first.a>0.0&&first.a<.75){
    // On a steep face, test half the opacity on each side of a contact.
    // Bound both depths to the four taps so a post in front stays sharp.
    vec2 slope=abs(vec2(mix(d.y-d.x,d.w-d.z,f.y),mix(d.z-d.x,d.w-d.y,f.x)));
    float radius=max(slope.x,slope.y)*.22;
    depth=clamp(depth+(behind!=0?radius:-radius),nearest,max(max(d.x,d.y),max(d.z,d.w)));
    cloud*=behind!=0 ? 1.0/(2.0-cloud.a) : .5;
  }
  gl_FragDepth=depth;
  // Filtering premultiplied colour avoids dark fringes at the cloud outline.
  gl_FragColor=vec4(cloud.rgb/max(cloud.a,.0001),cloud.a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <premultiplied_alpha_fragment>
}`,
  });
  // Ordered fullscreen triangles in a single draw. One for split pixels
  // behind the front layer, then the normal cloud composite for all pixels.
  private readonly composite=new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',
    new THREE.Float32BufferAttribute([-1,-1,0, 3,-1,0, -1,3,0, -1,-1,0, 3,-1,0, -1,3,0],3)),this.material);

  constructor(){
    this.composite.name='Cloud path · 360p layer';
    this.composite.frustumCulled=false;
    // Opaque scene geometry has already written its full-resolution depth.
    // Then clouds, then ordinary transparent effects, followed by post/UI.
    this.composite.renderOrder=-90;
    this.composite.matrixAutoUpdate=false;
    this.composite.userData.cloudPathComposite=true;
  }

  get diagnostics(){return {enabled:this.enabled,featherEdges:this.featherEdges,heightLimit:CLOUD_PATH_HEIGHT,
    width:this.target?.width??0,height:this.target?.height??0,
    clouds:this.clouds.length,frames:this.frames,
    targetBytes:this.target?this.target.width*this.target.height*(12+(this.featherTarget?12:0)):0};}

  render(renderer:THREE.WebGLRenderer,scene:THREE.Scene,camera:THREE.Camera,target:THREE.WebGLRenderTarget|null):boolean {
    this.clouds.length=this.masks.length=0;
    if(!this.enabled){this.release();return false;}
    const cameraMask=camera.layers.mask;
    scene.traverseVisible(object=>{
      if(object.userData.cloudRoadVisual&&(object as THREE.Mesh).isMesh&&(object.layers.mask&cameraMask)!==0){
        this.clouds.push(object);this.masks.push(object.layers.mask);
      }
    });
    if(!this.clouds.length){this.release();return false;}
    // The world frame has already updated these matrices. When the camera
    // goes below the bank and faces away, skip even the fullscreen work.
    // Keep the targets for a turn back. Standalone renders can still have
    // pending scene transforms, so let Three handle their culling.
    if(!scene.matrixWorldAutoUpdate){
      if(!camera.parent&&camera.matrixWorldAutoUpdate)camera.updateMatrixWorld();
      this.frustum.setFromProjectionMatrix(this.projectionView.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      if(!this.clouds.some(m=>!m.frustumCulled||this.frustum.intersectsObject(m)))return false;
    }
    const previousTarget=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel();
    renderer.getViewport(this.viewport);renderer.getScissor(this.scissor);renderer.getCurrentViewport(this.physicalViewport);
    const scissorTest=renderer.getScissorTest(),autoClear=renderer.autoClear;
    const background=scene.background,shadowAuto=renderer.shadowMap.autoUpdate,shadowNeeds=renderer.shadowMap.needsUpdate;
    renderer.getClearColor(this.clearColor);const clearAlpha=renderer.getClearAlpha();
    const view=target&&target!==previousTarget?target.viewport:this.physicalViewport;
    const size=cloudPathSize(view.z,view.w);this.ensureTarget(size.width,size.height);
    let mainRendered=false;
    try{
      for(const mesh of this.clouds)mesh.layers.mask=CLOUD_LAYER;
      camera.layers.mask=CLOUD_LAYER;scene.background=null;
      renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;
      // Let the renderer reset colour/depth write masks before clearing. The
      // preceding fullscreen/effect pass may have disabled depth writes.
      renderer.autoClear=true;renderer.setRenderTarget(this.target);renderer.setScissorTest(false);
      renderer.setClearColor(0,0);renderer.render(scene,camera);

      this.depthProjection.set(camera.projectionMatrix.elements[10],camera.projectionMatrix.elements[14]);
      if(this.featherEdges){
        this.featherMaterial.uniforms.tDepth.value=this.target!.depthTexture;
        this.featherMaterial.uniforms.tCloud.value=this.target!.texture;
        this.featherMaterial.uniforms.texel.value.set(1/size.width,1/size.height);
        renderer.setRenderTarget(this.featherTarget);this.featherQuad.render(renderer);
      }

      for(const mesh of this.clouds)mesh.layers.mask=0;
      camera.layers.mask=cameraMask;scene.background=background;
      renderer.shadowMap.autoUpdate=shadowAuto;renderer.shadowMap.needsUpdate=shadowNeeds;
      renderer.setClearColor(this.clearColor,clearAlpha);
      this.bindTarget(renderer,target,target===previousTarget?face:0,target===previousTarget?mip:0,target===previousTarget?this.physicalViewport:undefined);
      if(target===null){renderer.setViewport(this.viewport);renderer.setScissor(this.scissor);renderer.setScissorTest(scissorTest);}
      this.material.uniforms.tCloud.value=(this.featherEdges?this.featherTarget!:this.target!).texture;
      this.material.uniforms.tDepth.value=this.featherEdges?this.featherTarget!.textures[1]:this.target!.depthTexture;
      this.material.uniforms.feathered.value=this.featherEdges;
      this.composite.layers.mask=cameraMask;scene.add(this.composite);
      // An ocean primary may already own the opaque colour/depth beneath us.
      // Clear the cloud target above, but preserve the caller's main-pass policy.
      renderer.autoClear=autoClear;
      renderer.render(scene,camera);mainRendered=true;this.frames++;
      return true;
    }finally{
      scene.remove(this.composite);
      for(let i=0;i<this.clouds.length;i++)this.clouds[i].layers.mask=this.masks[i];
      camera.layers.mask=cameraMask;scene.background=background;
      renderer.shadowMap.autoUpdate=shadowAuto;
      if(!mainRendered)renderer.shadowMap.needsUpdate=shadowNeeds;
      renderer.autoClear=autoClear;renderer.setClearColor(this.clearColor,clearAlpha);
      renderer.setViewport(this.viewport);renderer.setScissor(this.scissor);renderer.setScissorTest(scissorTest);
      this.bindTarget(renderer,previousTarget,face,mip,this.physicalViewport);
    }
  }

  private bindTarget(renderer:THREE.WebGLRenderer,target:THREE.WebGLRenderTarget|null,face:number,mip:number,viewport?:THREE.Vector4){
    // getViewport is the renderer's logical screen viewport; an already-bound
    // offscreen target can have a different physical viewport. Preserve both
    // without applying the screen size/DPR to an offscreen framebuffer.
    if(target&&viewport){
      this.targetViewport.copy(target.viewport);target.viewport.copy(viewport);
      try{renderer.setRenderTarget(target,face,mip);}finally{target.viewport.copy(this.targetViewport);}
    }else renderer.setRenderTarget(target,face,mip);
  }

  private ensureTarget(width:number,height:number){
    if(!this.target){
      this.target=new THREE.WebGLRenderTarget(width,height,{type:THREE.HalfFloatType,
        minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:true,stencilBuffer:false});
      this.target.texture.name='Cloud path · 360p linear colour';
      this.target.depthTexture=new THREE.DepthTexture(width,height,THREE.UnsignedIntType);
      this.target.depthTexture.name='Cloud path · 360p depth';
      // Keep depth filtering explicit and portable. Opaque object silhouettes
      // always use the native scene depth.
      this.target.depthTexture.minFilter=this.target.depthTexture.magFilter=THREE.NearestFilter;
    }else if(this.target.width!==width||this.target.height!==height)this.target.setSize(width,height);
    if(this.featherEdges&&!this.featherTarget){
      this.featherTarget=new THREE.WebGLRenderTarget(width,height,{count:2,type:THREE.HalfFloatType,
        minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false,stencilBuffer:false});
      this.featherTarget.texture.name='Cloud path · feathered 360p colour';
      const depth=this.featherTarget.textures[1];
      depth.name='Cloud path · edge depth';depth.type=THREE.UnsignedByteType;
      depth.minFilter=depth.magFilter=THREE.NearestFilter;
    }else if(this.featherTarget&&(this.featherTarget.width!==width||this.featherTarget.height!==height))this.featherTarget.setSize(width,height);
  }
  release(){this.target?.dispose();this.featherTarget?.dispose();this.target=this.featherTarget=null;this.material.uniforms.tCloud.value=this.material.uniforms.tDepth.value=this.featherMaterial.uniforms.tCloud.value=this.featherMaterial.uniforms.tDepth.value=null;this.clouds.length=this.masks.length=0;}
  dispose(){this.release();this.composite.geometry.dispose();this.material.dispose();this.featherMaterial.dispose();this.featherQuad.dispose();}
}

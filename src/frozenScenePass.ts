import * as THREE from 'three';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js';
import {CopyShader} from 'three/examples/jsm/shaders/CopyShader.js';

export type SceneRenderCallback = (
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  target: THREE.WebGLRenderTarget | null,
) => boolean;

/** Retain a scene only while its owner explicitly guarantees a frozen world.
 * Post effects and UI keep rendering at their normal resolution and cadence. */
export class FrozenScenePass extends RenderPass {
  sceneRender: SceneRenderCallback | undefined;
  private key:string|null=null;
  private captured:string|null=null;
  private snapshot:THREE.WebGLRenderTarget|null=null;
  private strokes:THREE.WebGLRenderTarget|null=null;
  private smoothInk=false;
  private supportsInkSamples?:boolean;
  private readonly copyMaterial=new THREE.ShaderMaterial({
    name:'Frozen scene copy',uniforms:THREE.UniformsUtils.clone(CopyShader.uniforms),
    vertexShader:CopyShader.vertexShader,fragmentShader:CopyShader.fragmentShader,
    depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:false,
  });
  private readonly quad=new FullScreenQuad(this.copyMaterial);
  setFrozen(key:string|null):void {
    this.key=key;
    if(key===null)this.release();
  }
  release():void {this.snapshot?.dispose();this.snapshot=null;this.captured=null;}
  setSmoothInk(enabled:boolean):void {
    this.smoothInk=enabled;
    if(!enabled)this.releaseInk();
  }
  private releaseInk():void {
    this.strokes?.dispose();
    this.strokes=null;
  }
  // Short, inked portraits have moving strands finer than one scene pixel.
  // Resolve the world before the existing SMAA, grade and overlay. Leave the
  // two regular composer buffers at one sample. Cap the temporary allocation
  // at about 144 MiB including multisampled depth and the resolved texture.
  private inkTarget(renderer:THREE.WebGLRenderer,read:THREE.WebGLRenderTarget) {
    if(!this.smoothInk)return null;
    if(this.renderToScreen||this.key!==null||read.samples||read.stencilBuffer||
      (read.depthTexture && read.depthTexture.type!==THREE.UnsignedIntType)||
      read.texture.type!==THREE.HalfFloatType||read.width*read.height>2500000) {
      this.releaseInk();
      return null;
    }
    if(this.supportsInkSamples===undefined) {
      const gl=renderer.getContext() as WebGL2RenderingContext;
      this.supportsInkSamples=[gl.RGBA16F,gl.DEPTH_COMPONENT24].every(format=>
        gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES)?.includes(4));
    }
    if(!this.supportsInkSamples)return null;
    if(!this.strokes) {
      this.strokes=read.clone();
      // OceanPrimaryPass may already have attached a readable depth map
      // to either composer buffer. With MSAA the water uses its own
      // prepass. Keep the original attachment for the next gameplay frame.
      this.strokes.depthTexture=null;
      this.strokes.samples=4;
      this.strokes.resolveDepthBuffer=false;
      this.strokes.texture.name='Portrait ink';
    }
    this.strokes.setSize(read.width,read.height);
    return this.strokes;
  }
  render(renderer:THREE.WebGLRenderer,write:THREE.WebGLRenderTarget,read:THREE.WebGLRenderTarget,delta=0,mask=false):void {
    if(this.key===null){this.renderScene(renderer,write,read,delta,mask);return;}
    if(this.snapshot&&(this.snapshot.width!==read.width||this.snapshot.height!==read.height||this.snapshot.texture.type!==read.texture.type))this.release();
    if(this.snapshot&&this.captured===this.key){this.copy(renderer,this.snapshot.texture,read);return;}
    this.renderScene(renderer,write,read,delta,mask);
    this.snapshot??=read.clone();
    this.snapshot.depthBuffer=false;this.snapshot.stencilBuffer=false;this.snapshot.depthTexture=null;
    this.copy(renderer,read.texture,this.snapshot);this.captured=this.key;
  }
  private renderScene(renderer:THREE.WebGLRenderer,write:THREE.WebGLRenderTarget,read:THREE.WebGLRenderTarget,delta:number,mask:boolean):void {
    const ink=this.inkTarget(renderer,read);
    const target=this.renderToScreen?null:ink??read;
    if(!this.sceneRender?.(renderer,this.scene,this.camera,target))
      super.render(renderer,write,ink??read,delta,mask);
    if(ink)this.copy(renderer,ink.texture,read);
  }
  private copy(renderer:THREE.WebGLRenderer,texture:THREE.Texture,target:THREE.WebGLRenderTarget):void {
    const previous=renderer.getRenderTarget(),autoClear=renderer.autoClear;
    try{
      renderer.autoClear=false;renderer.setRenderTarget(target);
      this.copyMaterial.uniforms.tDiffuse.value=texture;this.quad.render(renderer);
    }finally{this.copyMaterial.uniforms.tDiffuse.value=null;renderer.setRenderTarget(previous);renderer.autoClear=autoClear;}
  }
  dispose():void {this.releaseInk();this.release();this.copyMaterial.dispose();this.quad.dispose();super.dispose();}
}

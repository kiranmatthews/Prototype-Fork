import * as THREE from 'three';
import type {ShopifyHost} from './host';
import {VertexColours} from './vertexColours';

/** The archive and BoneMan use different Three versions. Share authored vertex
 * arrays and animated transforms, never renderer-owned objects or GPU caches. */
export class ShopifyRenderProxy {
  readonly root: any;
  private objects = new Map<THREE.Object3D,any>();
  private geometries = new WeakMap<THREE.BufferGeometry,any>();
  private attributes = new WeakMap<object,{target:any;version:number}>();
  private textures = new WeakMap<THREE.Texture,{target:any;version:number}>();
  private materials = Array.from({length:4},()=>new WeakMap<THREE.Material,any>());
  private colours = new VertexColours();
  private clothMasks = new WeakMap<object,any>();
  private skeletons = new WeakMap<THREE.Skeleton,any>();
  windMeshes = 0;
  vertexColourMeshes = 0;
  pendingColourMeshes = 0;

  /** `scale` draws the whole source scene smaller: park metres per source metre. */
  constructor(private host:ShopifyHost,private source:THREE.Group,private scale=1){
    this.root=new host.renderTypes.Group();
    this.root.name='BoneMan · Shopify renderer';
    this.root.scale.setScalar(scale);
    this.objects.set(source,this.root);
  }

  private attribute(source:any):any{
    let cached=this.attributes.get(source);
    if(!cached){
      let array=source.array;
      if(source.isInterleavedBufferAttribute){
        array=new source.data.array.constructor(source.count*source.itemSize);
        for(let i=0;i<source.count;i++)for(let j=0;j<source.itemSize;j++)
          array[i*source.itemSize+j]=source.data.array[i*source.data.stride+source.offset+j];
      }
      const Type=source.isInstancedBufferAttribute?this.host.renderTypes.InstancedBufferAttribute:this.host.renderTypes.BufferAttribute;
      const target=new Type(array,source.itemSize,source.normalized);
      target.setUsage(source.usage??source.data?.usage);
      cached={target,version:source.version??source.data?.version};this.attributes.set(source,cached);
    }
    const version=source.version??source.data?.version;
    if(cached.version!==version){
      if(source.isInterleavedBufferAttribute){
        for(let i=0;i<source.count;i++)for(let j=0;j<source.itemSize;j++)
          cached.target.array[i*source.itemSize+j]=source.data.array[i*source.data.stride+source.offset+j];
      }
      cached.target.needsUpdate=true;cached.version=version;
    }
    return cached.target;
  }

  private geometry(source:THREE.BufferGeometry):any{
    let target=this.geometries.get(source);
    if(!target){target=new this.host.renderTypes.BufferGeometry();this.geometries.set(source,target);source.addEventListener('dispose',()=>target.dispose());}
    for(const [name,attribute] of Object.entries(source.attributes))target.setAttribute(name,this.attribute(attribute));
    for(const name of Object.keys(target.attributes))if(!source.attributes[name])target.deleteAttribute(name);
    target.setIndex(source.index?this.attribute(source.index):null);
    for(const [name,attributes] of Object.entries(source.morphAttributes))
      target.morphAttributes[name]=(attributes as THREE.BufferAttribute[]).map(attribute=>this.attribute(attribute));
    target.morphTargetsRelative=source.morphTargetsRelative;
    target.groups=source.groups;target.drawRange=source.drawRange;
    // Source bounds can change with BoneMan's authored elastic deformation.
    target.boundingBox=source.boundingBox;target.boundingSphere=source.boundingSphere;
    return target;
  }

  private texture(source:THREE.Texture|null):any{
    // TextureLoader exposes a Texture before its asynchronous image arrives.
    // Shopify's newer renderer must never receive an upload with a null image.
    if(!source?.image)return null;
    let cached=this.textures.get(source);
    if(!cached){
      const target=(source as THREE.DataTexture).isDataTexture?new this.host.renderTypes.DataTexture():new this.host.renderTypes.Texture();
      cached={target,version:-1};this.textures.set(source,cached);
      source.addEventListener('dispose',()=>target.dispose());
    }
    const target=cached.target;
    if(cached.version!==source.version){
      target.image=source.image;target.mipmaps=source.mipmaps;
      for(const key of ['mapping','channel','wrapS','wrapT','magFilter','minFilter','anisotropy','format','type','flipY','premultiplyAlpha','unpackAlignment','colorSpace','generateMipmaps'] as const)
        target[key]=source[key];
      target.needsUpdate=true;cached.version=source.version;
    }
    target.offset.copy(source.offset);target.repeat.copy(source.repeat);target.center.copy(source.center);target.rotation=source.rotation;
    return target;
  }

  private weightCloth(geometry:any,tank:boolean):void {
    // Shopify packs wind into COLOR_1.a, from 0 at a seam to 127 at a free
    // edge. Its upper byte range has a different meaning in the outfit shader.
    const position=geometry.getAttribute('position'),colour=geometry.getAttribute('color');
    // The tank and exposed ribs share one textured skin. VertexColours
    // replaces its paint attribute when the source image finishes loading.
    const key=tank&&colour?colour:position;
    let cloth=this.clothMasks.get(key);
    if(!cloth){
      let bottom=Infinity,top=-Infinity;
      for(let i=0;i<position.count;i++){const y=position.getY(i);bottom=Math.min(bottom,y);top=Math.max(top,y);}
      const bytes=new Uint8Array(position.count*4);
      for(let i=0;i<position.count;i++){
        const frac=(top-position.getY(i))/(top-bottom||1);
        // Heavy denim shorts stay almost still (only a faint whisper on the bottom cuff);
        // the tank top flows freely below the pinned shoulders/neck straps.
        const loose=tank
          ? THREE.MathUtils.smoothstep(frac,.22,.94)
          : THREE.MathUtils.smoothstep(frac,.68,.98)*.12;
        let fabric=1;
        if(tank){
          const red=colour?.getX(i)??0,other=colour?Math.max(colour.getY(i),colour.getZ(i)):0;
          fabric=THREE.MathUtils.smoothstep((red-other)/Math.max(.003,red),.30,.72);
        }
        bytes[i*4+3]=Math.round(127*loose*fabric);
      }
      if(!geometry.hasAttribute('normal'))geometry.computeVertexNormals();
      cloth={mask:new this.host.renderTypes.BufferAttribute(bytes,4,true),normal:geometry.getAttribute('normal')};
      this.clothMasks.set(key,cloth);
    }
    geometry.setAttribute('color_1',cloth.mask);
    geometry.setAttribute('normal',cloth.normal);
  }

  private material(source:THREE.Material,wind:boolean,vertexColours:boolean):any{
    const cache=this.materials[Number(wind)+Number(vertexColours)*2];let target=cache.get(source);
    if(!target){target=this.host.material(source,wind);cache.set(source,target);source.addEventListener('dispose',()=>target.dispose());}
    const value=source as THREE.MeshStandardMaterial;
    if(vertexColours)target.color.setRGB(1,1,1);
    else if(value.color)target.color.copy(value.color);
    target.vertexColors=vertexColours||value.vertexColors===true;
    const map=vertexColours?null:this.texture(value.map??null);
    if(target.map!==map){target.map=map;target.needsUpdate=true;}
    for(const key of ['opacity','transparent','alphaTest','depthTest','depthWrite','side','blending','polygonOffset','polygonOffsetFactor','polygonOffsetUnits','visible'] as const)
      target[key]=source[key];
    return target;
  }

  private object(source:THREE.Object3D):any{
    let target=this.objects.get(source);
    if(target)return target;
    const types=this.host.renderTypes,mesh=source as THREE.Mesh;
    if((mesh as THREE.SkinnedMesh).isSkinnedMesh)target=new types.SkinnedMesh();
    else if((mesh as THREE.InstancedMesh).isInstancedMesh)target=new types.InstancedMesh(undefined,undefined,(mesh as THREE.InstancedMesh).count);
    else if(mesh.isMesh)target=new types.Mesh();
    else if((source as THREE.Sprite).isSprite) {
      const material = new types.SpriteMaterial();
      target = new types.Sprite(material);
      (source as THREE.Sprite).material.addEventListener('dispose',()=>material.dispose());
    }
    else target=(source as THREE.Bone).isBone?new types.Bone():new types.Group();
    target.name=source.name;target.matrixAutoUpdate=false;
    this.objects.set(source,target);return target;
  }

  /** What the park draws for a source object, as of the last `sync`. */
  drawn(source:THREE.Object3D):any{return this.objects.get(source);}

  sync(wind:number):void{
    this.source.updateMatrixWorld(true);
    const present=new Set<THREE.Object3D>();this.windMeshes=this.vertexColourMeshes=this.pendingColourMeshes=0;
    this.source.traverse(source=>{
      present.add(source);const target=this.object(source);
      if(source!==this.source&&source.parent){const parent=this.object(source.parent);if(target.parent!==parent)parent.add(target);}
      if(source!==this.source)target.matrix.copy(source.matrix);
      target.matrixWorldNeedsUpdate=true;
      if(source!==this.source)target.visible=source.visible;
      target.renderOrder=source.renderOrder;target.frustumCulled=source.frustumCulled;
      target.userData=source.userData;
      const sprite = source as THREE.Sprite;
      if (sprite.isSprite) {
        target.geometry = this.geometry(sprite.geometry);
        target.center.copy(sprite.center);
        const ink = sprite.material, material = target.material, map = this.texture(ink.map);
        if (material.map !== map) { material.map = map; material.needsUpdate = true; }
        material.color.copy(ink.color);
        for (const key of ['alphaTest','opacity','transparent','depthTest','depthWrite','blending','rotation','sizeAttenuation','toneMapped','fog'] as const)
          material[key] = ink[key];
        return;
      }
      // Mark descendants as well, so baked animation trails and discarded
      // copies inherit the same colour/ink treatment when they leave the rig.
      if(source.parent?.userData.vertexColourCharacter)source.userData.vertexColourCharacter=true;
      if(source.parent?.userData.noShadow)source.userData.noShadow=true;
      const mesh=source as THREE.Mesh;
      if(!mesh.isMesh)return;
      const tank=mesh.userData.characterPart==='torso-surface';
      const cloth=tank || mesh.userData.characterPart==='shorts-surface';
      const vertexColours=source.userData.vertexColourCharacter===true;
      const painted=vertexColours?this.colours.get(mesh.geometry,mesh.material):null;
      if(painted){this.vertexColourMeshes++;if(!painted.ready)this.pendingColourMeshes++;}
      target.geometry=this.geometry(painted?.geometry??mesh.geometry);
      if(cloth)this.weightCloth(target.geometry,tank);
      target.material=Array.isArray(mesh.material)?mesh.material.map(material=>this.material(material,cloth,vertexColours)):this.material(mesh.material,cloth,vertexColours);
      if(vertexColours){target.userData.inkCharacter=true;target.userData.inkWobble=false;target.userData.inkFlags=6;}
      target.castShadow=!source.userData.noShadow;target.receiveShadow=false;
      if(cloth){
        target.userData.clothWind=wind;
        // Larger, broader cloth ripples (~1.4x wave size) and slight tank fullness.
        target.userData.clothRippleFreq=1/1.4;
        // The outfit shader displaces in model units. This garment is smaller
        // in the park's world than its authoring mesh.
        const amp=tank?.85:1;
        target.userData.clothMetres=amp/(this.scale*Math.hypot(source.matrixWorld.elements[0],source.matrixWorld.elements[1],source.matrixWorld.elements[2])||1);
        this.windMeshes++;
      }
      if(mesh.morphTargetInfluences){target.morphTargetInfluences=mesh.morphTargetInfluences;target.morphTargetDictionary=mesh.morphTargetDictionary;}
      const instance=mesh as THREE.InstancedMesh;
      if(instance.isInstancedMesh){target.count=instance.count;target.instanceMatrix=this.attribute(instance.instanceMatrix);target.instanceColor=instance.instanceColor?this.attribute(instance.instanceColor):null;}
    });
    for(const [source,target] of this.objects){
      if(!present.has(source)){target.removeFromParent();this.objects.delete(source);continue;}
      const mesh=source as THREE.SkinnedMesh;
      if(!mesh.isSkinnedMesh||!mesh.skeleton)continue;
      let skeleton=this.skeletons.get(mesh.skeleton);
      if(!skeleton){
        skeleton=new this.host.renderTypes.Skeleton(mesh.skeleton.bones.map(bone=>this.object(bone)),mesh.skeleton.boneInverses.map(matrix=>new this.host.renderTypes.Matrix4().copy(matrix)));
        this.skeletons.set(mesh.skeleton,skeleton);
      }
      target.skeleton=skeleton;target.bindMode=mesh.bindMode;
      target.bindMatrix.copy(mesh.bindMatrix);target.bindMatrixInverse.copy(mesh.bindMatrixInverse);
    }
    this.root.updateMatrixWorld(true);
  }
}

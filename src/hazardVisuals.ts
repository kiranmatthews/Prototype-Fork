import * as THREE from 'three';
import {createRoundBoulderGeometry,createRoundBoulderMaterial,roundBoulderSurface} from './roundBoulder';
import type {BowlerSkull} from './character/bowlerSkull';
import type {BoulderLook} from './boulderChase';
import {createSkullEyes,createSkullGeometry} from './skullBoulder';
import {createJungleAssetScope, GREYBOX_SCENERY_COLOUR, type JungleAssetKind, type Template} from './jungleAssets';

type RoundTemplate={geometry:THREE.BufferGeometry;map:THREE.Texture|null;material:THREE.MeshStandardMaterial;eyes?:{geometry:THREE.BufferGeometry;material:THREE.Material};open?:THREE.BufferGeometry};

/** Two above and one below, where a skull has its eyes and its nose. */
const FINGER_HOLES=[[-.3,.2,.93],[.3,.2,.93],[0,-.3,.95]].map(([x,y,z])=>new THREE.Vector3(x,y,z).normalize());

/** Cosmetic attachments only: the Level owns every motion curve and collider. */
export class HazardVisuals {
  private assets=createJungleAssetScope();
  private jobs:Promise<void>[]=[];
  private roots:THREE.Object3D[]=[];
  private materials=new Map<string,THREE.MeshStandardMaterial>();
  private ownedGeometries=new Set<THREE.BufferGeometry>();
  private ownedTextures=new Set<THREE.Texture>();
  private hiddenMaterials=new Set<THREE.Material>();
  private ownedMaterials=new Set<THREE.Material>();
  private disposed=false;
  private errors:string[]=[];
  private loaded=0;
  /** One for every look a stone may have; the ordinary one goes by no name. */
  private readonly roundTemplates=new Map<string,Promise<RoundTemplate|null>>();
  /** A greybox level keeps every hazard's shape but draws it in the scenery's one flat grey, with no texture. */
  constructor(private readonly greybox=false){}

  private grey():THREE.MeshStandardMaterial {
    let m=this.materials.get('greybox');
    if(!m){m=new THREE.MeshStandardMaterial({color:GREYBOX_SCENERY_COLOUR,roughness:.9,metalness:0});m.name='Greybox hazard';this.materials.set('greybox',m);}
    return m;
  }

  private material(kind:JungleAssetKind,template:Template,color='#ffffff'):THREE.MeshStandardMaterial {
    if(this.greybox)return this.grey();
    const key=kind+color,existing=this.materials.get(key);if(existing)return existing;
    const iron=kind.startsWith('hazardiron');
    const m=new THREE.MeshStandardMaterial({color,map:template.map,normalMap:template.normalMap,
      roughnessMap:template.roughnessMap,roughness:iron?.82:.94,metalness:iron?.62:0,
      normalScale:new THREE.Vector2().setScalar(iron?.4:.3)});
    m.name=iron?'Weathered forged iron / Meshy':'Mossy sandstone / Meshy';
    this.materials.set(key,m);return m;
  }

  private visual(template:Template,material:THREE.Material,matrices?:THREE.Matrix4[]):THREE.Mesh {
    const mesh=matrices?new THREE.InstancedMesh(template.geometry,material,matrices.length):new THREE.Mesh(template.geometry,material);
    if(mesh instanceof THREE.InstancedMesh){
      matrices!.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));
      mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingBox();mesh.computeBoundingSphere();
    }
    mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.hazardVisual=true;
    mesh.userData.solidSurface='none';return mesh;
  }

  /** The stand-in body stays as the collider and parent of its visual but is no longer drawn. It gets a hidden
   * copy of its material, because a rolling stone's material is shared with the stones that have no visual. */
  private hideBody(body:THREE.Mesh):void {
    const hide=(m:THREE.Material)=>{const copy=m.clone();copy.visible=false;this.hiddenMaterials.add(copy);return copy;};
    body.material=Array.isArray(body.material)?body.material.map(hide):hide(body.material);
  }

  private queue(owner:THREE.Object3D,work:()=>Promise<void>):void {
    this.jobs.push(work().catch(error=>{
      if(this.disposed)return;
      const message=String(error instanceof Error?error.message:error);
      this.errors.push(message);owner.userData.hazardAssetError=message;
      console.error('Hazard asset failed; retaining its visible fallback',error);
    }));
  }

  crusher(body:THREE.Mesh,size:[number,number,number],kind:JungleAssetKind='custardboulder',color?:string):void {
    body.userData.hazardAsset=kind;
    this.queue(body,async()=>{
      const template=await this.assets.load(kind);if(this.disposed)return;
      const visual=this.visual(template,this.material(kind,template,color));
      visual.name='Meshy crusher boulder';visual.position.y=-size[1]/2;visual.scale.fromArray(size);
      body.add(visual);this.roots.push(visual);
      for(const m of Array.isArray(body.material)?body.material:[body.material])m.visible=false;
      body.userData.hazardAssetReady=true;this.loaded++;
    });
  }

  rollingBoulder(body:THREE.Mesh,radius:number,look?:BoulderLook,skull?:BowlerSkull):void {
    if(skull){
      // The encounter owns this skin. Keep the same invisible ball, radius
      // and rolling transform used by every collision and chase camera.
      skull.fit(radius);
      body.userData.bowlerSkull=skull;
      body.userData.hazardAsset='boneman-skull';
      body.add(skull.mesh);
      this.hideBody(body);
      this.queue(body,async()=>{body.userData.hazardAssetReady=true;this.loaded++;});
      return;
    }
    body.userData.hazardAsset='round-custard-boulder';
    // Separate physical stones share one texture/material and the complete sphere geometry.
    const key=this.greybox&&look?JSON.stringify([look.color,look.band,look.face,look.glow]):'';
    const template=this.roundTemplates.get(key)??(async():Promise<RoundTemplate|null>=>{
      if(this.greybox){
        const geometry=look?.face==='skull'?createSkullGeometry(look):look?paintedStone(look):createRoundBoulderGeometry(28);this.ownedGeometries.add(geometry);
        let material=this.grey();
        if(look){material=this.materials.get('greybox-stone')??new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92,metalness:0});material.name='Painted greybox stone';this.materials.set('greybox-stone',material);}
        const eyes=look?.face==='skull'?createSkullEyes(look):undefined;if(eyes){this.ownedGeometries.add(eyes.geometry);this.ownedMaterials.add(eyes.material);}
        const open=look?.face==='skull'?createSkullGeometry(look,.17):undefined;if(open)this.ownedGeometries.add(open);
        return{geometry,map:null,material,eyes,open};
      }
      const map=await new THREE.TextureLoader().loadAsync(import.meta.env.BASE_URL+'custard-creek/sandstone-albedo.webp');
      if(this.disposed){map.dispose();return null;}
      this.ownedTextures.add(map);
      const geometry=createRoundBoulderGeometry(28);
      this.ownedGeometries.add(geometry);
      const material=createRoundBoulderMaterial(map);this.materials.set('round-custard-boulder',material);
      return{geometry,map,material};
    })();
    this.roundTemplates.set(key,template);
    this.queue(body,async()=>{
      const stone=await template;if(!stone||this.disposed)return;
      const visual=this.visual(stone,stone.material);
      if(stone.eyes){const eyes=new THREE.Mesh(stone.eyes.geometry,stone.eyes.material);eyes.name='Skull eyes';eyes.userData.visualOnly=true;visual.add(eyes);}
      if(stone.open){let face:THREE.Mesh|undefined;visual.traverse(part=>{if((part as THREE.Mesh).geometry===stone.geometry)face=part as THREE.Mesh;});if(face)body.userData.skull={visual:face,shut:stone.geometry,open:stone.open};}
      visual.name='Round cracked mossy pursuit boulder';visual.scale.setScalar(radius);
      body.add(visual);this.roots.push(visual);
      this.hideBody(body);
      body.userData.hazardAssetReady=true;this.loaded++;
    });
  }

  pendulum(pivot:THREE.Group,len:number,fallback:THREE.Object3D[]):void {
    pivot.userData.hazardAsset='meshy-iron-pendulum';
    this.queue(pivot,async()=>{
      const [weight,link]=await Promise.all([this.assets.load('hazardironweight'),this.assets.load('hazardironlink')]);
      if(this.disposed)return;
      const root=new THREE.Group();root.name='Meshy iron ball and interlocking chain';
      const bob=this.visual(weight,this.material('hazardironweight',weight));
      bob.name='Meshy iron weight';bob.scale.set(1.9,2.25,1.8);bob.position.y=-len-.95;root.add(bob);
      // Repeated links retain their thickness and alternate by 90 degrees.
      // Fit the whole chain between its overhead anchor and the weight's eye.
      const span=Math.max(.15,len-1.08),count=Math.max(1,Math.round((span-.54)/.39)+1);
      const scale=span/(.54+(count-1)*.39),matrices:THREE.Matrix4[]=[];
      for(let i=0;i<count;i++)matrices.push(new THREE.Matrix4().compose(
        new THREE.Vector3(0,.08-(i*.39+.54)*scale,0),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),(i%2)*Math.PI/2),
        new THREE.Vector3(.3,.54,.1).multiplyScalar(scale)));
      const chain=this.visual(link,this.material('hazardironlink',link),matrices);chain.name='Meshy interlocking chain';root.add(chain);
      pivot.add(root);this.roots.push(root);fallback.forEach(object=>object.visible=false);
      pivot.userData.hazardAssetReady=true;pivot.userData.chainLinks=count;this.loaded++;
    });
  }

  async ready():Promise<void>{await Promise.all(this.jobs);}
  get diagnostics(){return {requested:this.jobs.length,ready:this.loaded,errors:[...this.errors]};}
  dispose():void {
    this.disposed=true;
    for(const root of this.roots){
      root.removeFromParent();root.traverse(object=>{if(object instanceof THREE.InstancedMesh)object.dispose();});
      root.clear();
    }
    this.roots.length=0;this.jobs.length=0;
    for(const material of this.materials.values())material.dispose();this.materials.clear();
    for(const material of [...this.hiddenMaterials,...this.ownedMaterials])material.dispose();this.hiddenMaterials.clear();this.ownedMaterials.clear();
    for(const geometry of this.ownedGeometries)geometry.dispose();this.ownedGeometries.clear();
    for(const texture of this.ownedTextures)texture.dispose();this.ownedTextures.clear();
    this.assets.dispose();
  }
}

/** A grey box may paint its stones: one flat colour, and a broad ring set askew so that every turn of the rock shows. */
export function paintedStone(look: BoulderLook): THREE.BufferGeometry {
  const geometry=createRoundBoulderGeometry(28),position=geometry.getAttribute('position'),colors=geometry.getAttribute('color');
  const stone=new THREE.Color(look.color),band=new THREE.Color(look.band??look.color),pit=new THREE.Color('#0b0912'),holes=look.face==='holes'?FINGER_HOLES:[],axis=new THREE.Vector3(.42,.86,.29).normalize(),p=new THREE.Vector3(),c=new THREE.Color();
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i).normalize();
    c.copy(Math.abs(p.dot(axis))<.17&&!holes.some(hole=>p.angleTo(hole)<.42)?band:stone).multiplyScalar(1-roundBoulderSurface(p).crack*.4);
    // Two fingers and a thumb: pressed in, black, with a worn pale rim.
    for(const hole of holes){const off=p.angleTo(hole);if(off<.17){c.copy(pit);position.setXYZ(i,p.x*.86,p.y*.86,p.z*.86);}else if(off<.23)c.lerp(band,.55);}
    colors.setXYZ(i,c.r,c.g,c.b);
  }
  if(holes.length)geometry.computeVertexNormals();
  return geometry;
}

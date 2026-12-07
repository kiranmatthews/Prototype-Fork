import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as THREE from 'three';
import { trampolineSurfacePresentations } from './trampolineSurface';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { AssetCache, disposeTextures } from './assetLifetime';
import { sceneryLoads } from './assetLoadQueue';
import type { CustomComponent, CustomLevelData } from './level';
import { levelSources, type LevelSources } from './levelSources';
import '#level-sources';
import { harbourSurface, harbourOcean, harbourSky, harbourContactFoam } from './carlisleShipyardMaterials';
import { CarlisleMarineNet, marineFrameHeight } from './carlisleMarineNet';
import { CarlisleBoardwalk, carlisleDeckBoundary, type DeckTriangle } from './carlisleBoardwalk';
import { CarlisleCoastalBanks } from './carlisleCoastalBanks';
import { CarlisleFishingFleet } from './carlisleFishingFleet';
import { CarlislePierTimber } from './carlislePierTimber';
import { CarlisleSteelDecks } from './carlisleSteelDecks';
import { CarlisleHarbourSound } from './carlisleHarbourSound';
import { CarlisleRigging } from './carlisleRigging';
import { CarlisleBeaconLights } from './carlisleBeaconLights';
import { CarlisleDeckMachinery } from './carlisleDeckMachinery';
import { sfx } from './audio';

type P = [number, number, number];
// Carlisle Coast's route comes from its level source, attached by the main game.
const carlislePoint: LevelSources['carlislePoint'] = (...args) => levelSources().carlislePoint(...args);
const v = (p: P) => new THREE.Vector3(...p);
const names = ['net-housing','dock-winch','rotary-hub','work-skiff','cargo-crane','counterweight-hoist',
  'piling-fender','boathouse','cable-spool','dredger-pump','harbour-beacon','dock-lantern','fish-market','repair-shed'] as const;
type Kit = typeof names[number];
type Building = 'fish-market'|'repair-shed';
const isBuilding=(name:Kit):name is Building=>name==='fish-market'||name==='repair-shed';
const cache=new AssetCache<Kit,GLTF>(async (name,_dependency,wanted)=>{
  const path=isBuilding(name)?`carlisle-buildings/${name}`:`carlisle-shipyard/${String(names.indexOf(name)+1).padStart(2,'0')}-${name}`;
  const url=`${import.meta.env.BASE_URL}props/${path}.glb`;
  const gltf=await sceneryLoads.run(()=>new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url),wanted);
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(n=>{const m=n as THREE.Mesh;if(!m.isMesh)return;
    m.geometry.userData.shared=true;
    for(const material of Array.isArray(m.material)?m.material:[m.material]) {
      material.userData.shared=true;
      for(const texture of Object.values(material))if(texture?.isTexture){texture.userData.shared=true;texture.anisotropy=8;}
      const pbr=material as THREE.MeshStandardMaterial;
      if(pbr.isMeshStandardMaterial){
        pbr.roughness=Math.max(.55,pbr.roughness);pbr.metalness=Math.min(.38,pbr.metalness);
        if(['boathouse','harbour-beacon','dock-lantern'].includes(name)){
          // Use the painted glass itself as the emissive mask, retaining its exact shape.
          pbr.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
            float glassMask=smoothstep(.25,.50,diffuseColor.g/max(diffuseColor.r,.001))*smoothstep(.15,.4,diffuseColor.r)*(1.-smoothstep(.35,.75,diffuseColor.b/max(diffuseColor.g,.001)));
            totalEmissiveRadiance+=vec3(1.,.21,.025)*glassMask*.85;
          `);};
          pbr.customProgramCacheKey=()=>`carlisle-glass-${name}`;
        }
      }
    }
  });return gltf;
},gltf=>{
  const geometry=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>(),textures=new Set<THREE.Texture>();
  gltf.scene.traverse(n=>{const m=n as THREE.Mesh;if(!m.isMesh)return;geometry.add(m.geometry);
    for(const a of Array.isArray(m.material)?m.material:[m.material])materials.add(a);});
  for(const m of materials){for(const t of Object.values(m))if(t?.isTexture)textures.add(t);m.dispose();}
  geometry.forEach(g=>g.dispose());disposeTextures(textures);
});

export function isCarlisleShipyard(data?: CustomLevelData) {
  return !!data && (data.name==='Carlisle Coast' && data.components.some(c=>c.nm==='Carlisle Coast · 4 km') || data.name==='Bonus: Springtide Skippers');
}
/** Reuse the exact authored housing without loading the rest of the harbour. */
export const acquireCarlisleNetHousing=()=>cache.acquire('net-housing');
/** These old visual-only massing blocks are replaced by piers and harbour buildings. */
export function isCarlisleMassing(c: CustomComponent) {
  return c.solid===false && !c.lethal && (c.nm==='Grey sea'||c.nm==='Coastal strata'||c.nm==='Outer sea stack'||
    c.nm==='Beacon tower buttress'||/ · cliff$|^Act \d · sea stack/.test(c.nm??''));
}

type Placement={kind:Kit;p:P;size:P;yaw:number;parent?:THREE.Object3D};
type Batch={geometry:THREE.BufferGeometry;material:THREE.Material;matrices:THREE.Matrix4[];chunk:number;parent?:THREE.Object3D};

/** Presentation owns no collision, support, travel, input, or camera state. */
export class CarlisleShipyard {
  readonly ready:Promise<void>;
  readonly group=new THREE.Group();
  private readonly boardwalk=new CarlisleBoardwalk();
  private readonly coast=new CarlisleCoastalBanks();
  private readonly fleet=new CarlisleFishingFleet();
  private readonly piers=new CarlislePierTimber();
  private readonly steelDecks=new CarlisleSteelDecks();
  private readonly deckMachinery=new CarlisleDeckMachinery(this.steelDecks.machineryMaterials);
  private readonly rigging=new CarlisleRigging();
  private readonly beacons=new CarlisleBeaconLights();
  private readonly sound:CarlisleHarbourSound;
  readonly diagnostics={status:'loading',sections:0,models:0,props:0,nets:0,mountedMovers:0,decorativeColliders:0,buildings:{markets:0,repairs:0,openYards:0},timber:this.boardwalk.diagnostics,coast:this.coast.diagnostics,fleet:this.fleet.diagnostics,piers:this.piers.diagnostics,steelDecks:this.steelDecks.diagnostics,deckMachinery:this.deckMachinery.diagnostics,rigging:this.rigging.diagnostics,beacons:this.beacons.diagnostics,ambience:null as CarlisleHarbourSound['diagnostics']|null,water:{staticWash:0,movingWash:0},errors:[] as string[]};
  private readonly assets=cache.scope();
  private disposed=false;
  private readonly placements:Placement[]=[];
  private readonly attached:THREE.Object3D[]=[];
  private readonly restored:{mesh:THREE.Mesh;material:THREE.Material|THREE.Material[]}[]=[];
  private readonly chunks=new Map<number,THREE.Group>();
  private readonly batches=new Map<string,Batch>();
  private readonly geometries=new Set<THREE.BufferGeometry>();
  private readonly materials=new Set<THREE.Material>();
  private readonly lights:THREE.PointLight[]=[];
  private readonly lamps:THREE.Vector3[]=[];
  private readonly nets:{mesh:THREE.Object3D;net:CarlisleMarineNet;impact:number}[]=[];
  private readonly wood=this.own(harbourSurface('wood'));
  private readonly frameWood=this.own(harbourSurface('wood'));
  private readonly boatDeck=this.own(harbourSurface('wood',true));
  private readonly wet=this.own(harbourSurface('wet'));
  private readonly navy=this.own(new THREE.MeshStandardMaterial({color:0x183047,roughness:.66,metalness:.35}));
  private readonly orange=this.own(new THREE.MeshStandardMaterial({color:0xd94f15,roughness:.68,metalness:.18}));
  private readonly glow=this.own(new THREE.MeshBasicMaterial({color:0xff782b,toneMapped:false}));
  private readonly foam=this.own(harbourContactFoam());
  private readonly hidden=this.own(new THREE.MeshBasicMaterial({visible:false}));
  private readonly shapes={box:this.geom(new THREE.BoxGeometry(1,1,1)),pole:this.geom(new THREE.CylinderGeometry(.5,.56,1,10)),
    bolt:this.geom(new THREE.SphereGeometry(.5,8,6)),ring:this.geom(new THREE.TorusGeometry(.5,.12,8,20)),
    wash:this.geom(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2))};
  private readonly sky=harbourSky();
  private readonly ocean:ReturnType<typeof harbourOcean>;
  private readonly bonus:boolean;
  private time=0;
  private lightingCooldown=0;
  private lightingPosition=new THREE.Vector3(Infinity,Infinity,Infinity);
  constructor(root:THREE.Group,private data:CustomLevelData,ground:THREE.Mesh[]) {
    this.bonus=data.name==='Bonus: Springtide Skippers';
    this.sound=new CarlisleHarbourSound(sfx,this.bonus);this.diagnostics.ambience=this.sound.diagnostics;
    this.frameWood.color.set(0xffb36c);
    this.group.name='Carlisle shipyard art';this.group.userData.visualOnly=true;root.add(this.group);
    this.group.add(this.sky);this.geometries.add(this.sky.geometry);this.materials.add(this.sky.material);
    this.ocean=harbourOcean(this.makeSea());this.group.add(this.ocean.mesh);this.materials.add(this.ocean.mesh.material);
    const source=new Map(ground.map(mesh=>[mesh.userData.editorIdx,mesh]));
    data.components.forEach((c,index)=>{
      const mesh=source.get(index);
      if(mesh && ['mesh','platform','mover','trampoline'].includes(c.t) && !c.invisible) this.surface(c,mesh);
      if(this.bonus && c.nm==='Springtide harbour water') {
        root.children.filter(n=>n.userData.editorIdx===index).forEach(n=>{const m=n as THREE.Mesh;if(m.isMesh)this.replace(m,this.hidden);});
      }
    });
    if(this.bonus)this.bonusYard();else this.mainYard();
    this.flushPrimitives();
    for(let i=0;i<6;i++){const light=new THREE.PointLight(0xff692c,0,27,1.6);this.group.add(light);this.lights.push(light);}
    this.ready=Promise.all([Promise.all(names.map(name=>this.assets.load(name as Kit))),this.boardwalk.load(),this.fleet.load(),this.piers.load(),this.steelDecks.load(),
      this.bonus?Promise.resolve():this.coast.load(this.ocean.mesh.geometry,z=>this.chunk(z)),sfx.prepare(['carlisleWater','carlisleWind'])]).then(([assets])=>{
      if(this.disposed)return;
      assets.forEach((gltf,i)=>this.install(names[i] as Kit,gltf));
      // Level dresses and batches its native rails after this constructor.
      // Install once that synchronous pass has finished, preserving our own
      // materials and hiding the final chrome batches rather than stale pieces.
      data.components.forEach((c,index)=>{
        if(c.t!=='rail'||!c.pts||c.pts.length<2||c.invisible||c.closed||c.amp||!/cable/.test(c.nm??''))return;
        const rail=root.children.find(n=>n.userData.editorIdx===index&&n.userData.sourceName===c.nm);
        if(rail){rail.traverse(n=>{const m=n as THREE.Mesh;if(m.isMesh)this.replace(m,this.hidden);});this.rigging.add(c,rail);}
      });
      this.diagnostics.models=assets.length;this.diagnostics.props=this.placements.length;this.diagnostics.status='ready';
    }).catch(error=>{if(!this.disposed){this.diagnostics.status='error';this.diagnostics.errors.push(String(error));}});
  }
  private own<T extends THREE.Material>(material:T):T{this.materials.add(material);return material;}
  private geom<T extends THREE.BufferGeometry>(geometry:T):T{this.geometries.add(geometry);return geometry;}
  private replace(mesh:THREE.Mesh,material:THREE.Material) {this.restored.push({mesh,material:mesh.material});mesh.material=material;}
  private chunk(z:number) {
    const id=Math.floor(-z/180);let group=this.chunks.get(id);
    if(!group){group=new THREE.Group();group.name=`Harbour scenery ${id}`;this.group.add(group);this.chunks.set(id,group);}
    return group;
  }
  private part(shape:keyof CarlisleShipyard['shapes'],p:P,size:P,mat:THREE.Material,yaw=0,parent?:THREE.Object3D,quaternion?:THREE.Quaternion) {
    const matrix=new THREE.Matrix4().compose(v(p),quaternion??new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),yaw),v(size));
    const chunk=Math.floor(-p[2]/180),key=`${shape}:${mat.uuid}:${parent?.uuid??chunk}`;
    let batch=this.batches.get(key);if(!batch){batch={geometry:this.shapes[shape],material:mat,matrices:[],chunk,parent};this.batches.set(key,batch);}
    batch.matrices.push(matrix);
  }
  private beam(a:P,b:P,width:number,material:THREE.Material,parent?:THREE.Object3D,round=false) {
    const delta=v(b).sub(v(a)),length=delta.length();if(length<.02)return;
    const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
    this.part(round?'pole':'box',v(a).add(v(b)).multiplyScalar(.5).toArray() as P,[width,length,width],material,0,parent,q);
  }
  private prop(kind:Kit,p:P,size:P,yaw=0,parent?:THREE.Object3D) {
    this.placements.push({kind,p,size,yaw,parent});
    if(kind==='harbour-beacon')this.beacons.add(p,size,parent??this.chunk(p[2]));
    if(isBuilding(kind))this.diagnostics.buildings[kind==='fish-market'?'markets':'repairs']++;
  }
  private building(kind:Building,p:P,footprint:P,side:number) {
    // Fronts face the course. Swap the fitting envelope for the quarter turn,
    // retaining the previous building's world-space footprint and uniform scale.
    this.prop(kind,p,[footprint[2],footprint[1],footprint[0]],side>0?-Math.PI/2:Math.PI/2);
  }
  private lamp(p:P,height=4,parent?:THREE.Object3D) {
    this.prop('dock-lantern',p,[height*.44,height,height*.83],0,parent);
    const bulb:P=[p[0],p[1]+height*.78,p[2]+height*.21];
    this.part('bolt',bulb,[height*.13,height*.24,height*.13],this.glow,0,parent);
    if(!parent)this.lamps.push(v(bulb));
  }
  private waterlineWash(p:P,width:number,depth:number,yaw=0) {
    const slope=(this.seaY(p[2]+.5)-this.seaY(p[2]-.5));
    const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(0,1,-slope).normalize());
    q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),yaw));
    this.part('wash',[p[0],this.seaY(p[2])+.04,p[2]],[width,1,depth],this.foam,0,undefined,q);
    this.diagnostics.water.staticWash++;
  }
  private pile(p:P,height:number,parent?:THREE.Group) {
    // Full authored fender prop at the water-facing cap, timber continues below.
    this.prop('piling-fender',[p[0],p[1]-3.9,p[2]],[2.25,4.1,2],0,parent);
    this.piers.pile(p,height,this.seaY(p[2]),parent??this.chunk(p[2]));
    if(!parent) {
      for(const y of [p[1]-1.2,p[1]-1.45])this.part('ring',[p[0],y,p[2]],[1.4,1.4,1.4],this.orange,0,undefined,new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),Math.PI/2));
      this.waterlineWash(p,5.4,6.5);
    }
  }
  private surface(c:CustomComponent,mesh:THREE.Mesh) {
    const spring=c.t==='trampoline'||c.t==='mover'&&c.bounce!==undefined;
    const mover=c.t==='mover';
    if(spring){this.replace(mesh,this.hidden);this.net(c,mesh);}
    else this.replace(mesh,c.slip?this.wet:mover?(this.bonus?this.boatDeck:this.hidden):/foot|piling|buoy/i.test(c.nm??'')?this.navy:this.wood);
    if(mover){this.diagnostics.mountedMovers++;this.movingDress(c,mesh,spring);return;}
    if(c.t==='mesh'&&c.solid&&c.grindTopTriangles){
      if(!c.slip){
        mesh.material=this.hidden;
        const triangles=this.deckTriangles(c,mesh),s=this.station(c.p[2]);
        const direction=v(carlislePoint(s+5,0)).sub(v(carlislePoint(s-5,0)));
        this.boardwalk.add(triangles,direction,this.chunk(c.p[2]));
      }
      this.dockEdges(c,mesh);
    }
    else if(c.t==='platform'&&c.s&&!/foot|piling|buoy/i.test(c.nm??'')){
      const [w,h,d]=c.s,holder=new THREE.Group();holder.name='Dock edge fittings';mesh.add(holder);this.attached.push(holder);
      if(!c.slip){
        mesh.material=this.hidden;
        const points=[v([-w/2,h/2,-d/2]),v([w/2,h/2,-d/2]),v([w/2,h/2,d/2]),v([-w/2,h/2,d/2])];
        this.boardwalk.add([[points[0],points[2],points[1]],[points[0],points[3],points[2]]],new THREE.Vector3(this.bonus?1:0,0,this.bonus?0:1),holder);
      }
      for(const x of [-w/2,w/2])this.beam([x,h/2-.2,-d/2],[x,h/2-.2,d/2],.32,this.navy,holder);
      for(const x of [-w/2+.3,w/2-.3])for(const z of [-d/2+.3,d/2-.3])this.part('box',[x,h/2-.12,z],[.8,.24,.8],this.orange,0,holder);
    }
  }
  private deckTriangles(c:CustomComponent,mesh:THREE.Mesh):DeckTriangle[] {
    mesh.updateMatrixWorld(true);const point=(i:number)=>v(c.vertices!.slice(i*3,i*3+3) as P).applyMatrix4(mesh.matrixWorld),triangles:DeckTriangle[]=[];
    for(let i=0;i<c.grindTopTriangles!*3;i+=3)triangles.push(c.indices!.slice(i,i+3).map(point) as DeckTriangle);
    return triangles;
  }
  private net(c:CustomComponent,mesh:THREE.Mesh) {
    const [w,h,d]=c.s!,mount=new THREE.Group();mount.name='Orange marine spring';mesh.add(mount);this.attached.push(mount);
    const frameH=marineFrameHeight(w,d),top=h/2,lip=Math.min(.15,Math.min(w,d)*.012);
    this.prop('net-housing',[0,top+lip-frameH*.87,0],[w,frameH,d],0,mount);
    const net=new CarlisleMarineNet(w,d,frameH);net.group.position.y=top+lip;mount.add(net.group);
    mesh.userData.marineNet=net.diagnostics;
    trampolineSurfacePresentations.set(mesh,net);
    this.nets.push({mesh,net,impact:mesh.userData.trampolineVisualImpact?.id??0});this.diagnostics.nets++;
    // Under-deck mooring legs, never posts in the landing area.
    if(c.t==='trampoline'&&!this.bonus)for(const x of [-w*.37,w*.37])for(const z of [-d*.37,d*.37])
      this.part('pole',[x,top-5.5,z],[.7,9,.7],this.navy,0,mount);
  }
  private movingDress(c:CustomComponent,mesh:THREE.Mesh,spring:boolean) {
    const [w,h,d]=c.s!,group=new THREE.Group();group.name='Machinery riding native deck';mesh.add(group);this.attached.push(group);
    const top=h/2;
    if(this.bonus){
      // The visible top remains the native outline; the generated hull fits below it.
      this.prop('work-skiff',[0,top-1.88,0],[w,2.05,d],0,group);
      const wash=new THREE.Mesh(this.shapes.wash,this.foam);wash.name='Moving hull wash';wash.scale.set(w*1.35,1,d*1.8);
      // Bonus hulls translate along X at a fixed Y. Parenting the wash retains
      // native render interpolation instead of following one simulation tick late.
      mesh.updateWorldMatrix(true,false);wash.position.copy(mesh.worldToLocal(v([c.p[0],this.seaY(c.p[2])+.04,c.p[2]])));
      wash.renderOrder=2;wash.userData.visualOnly=true;mesh.add(wash);this.attached.push(wash);this.diagnostics.water.movingWash++;
      return;
    }
    if(!spring)this.steelDecks.add(c.s!,group);
    if(!spring&&this.deckMachinery.add(c,mesh,this.chunk(c.p[2]),this.seaY(c.p[2])))return;
    // The hub and cross bracing remain below the contact plane throughout motion.
    const springClearance=spring?Math.min(3,Math.min(w,d)*.2):0;
    this.prop(c.spin?'rotary-hub':/winch/i.test(c.nm??'')?'dock-winch':'counterweight-hoist',
      [0,-Math.min(w,d)*.38-h/2-springClearance,0],[Math.min(w,d)*.75,Math.min(w,d)*.35,Math.min(w,d)*.75],0,group);
    for(const side of [-1,1])this.beam([side*w*.4,-h/2-springClearance,-d*.4],[-side*w*.4,-h/2-2-springClearance,d*.4],.45,this.navy,group);
    if(spring)for(const x of [-w*.4,w*.4])for(const z of [-d*.4,d*.4])
      this.beam([x,-h/2,z],[x,-h/2-springClearance,z],.38,this.navy,group);
  }
  private dockEdges(c:CustomComponent,mesh:THREE.Mesh) {
    const boundary=carlisleDeckBoundary(this.deckTriangles(c,mesh));
    for(const {a,b} of boundary){
      const pa=a.clone(),pb=b.clone();pa.y-=c.slip?.22:.55;pb.y-=c.slip?.22:.55;
      this.beam(pa.toArray() as P,pb.toArray() as P,c.slip?.28:.48,c.slip?this.navy:this.frameWood);
    }
    const box=new THREE.Box3().setFromBufferAttribute(mesh.geometry.attributes.position as THREE.BufferAttribute).applyMatrix4(mesh.matrixWorld);
    const length=box.max.z-box.min.z;
    if(length<7)return;
    // Select real outer boundary samples, so supports never bridge authored cut-outs.
    for(let z=box.min.z+3;z<box.max.z-2;z+=11){
      const cuts:P[]=[];
      for(const e of boundary){const a=e.a,b=e.b;if((a.z<=z&&b.z>z)||(b.z<=z&&a.z>z)){
        const t=(z-a.z)/(b.z-a.z);cuts.push(a.clone().lerp(b,t).toArray() as P);}}
      cuts.sort((a,b)=>a[0]-b[0]);
      if(cuts.length<2)continue;
      for(const p of [cuts[0],cuts[cuts.length-1]]){
        const sea=this.seaY(p[2]),h=Math.max(5,p[1]-sea+1);
        this.pile([p[0],p[1]-.9,p[2]],h);
        this.part('box',[p[0],p[1]-.12,p[2]],[.75,.24,.85],this.orange);
      }
      if(Math.round(z/11)%3===0){const p=cuts[cuts.length-1];this.lamp([p[0]+1.6,p[1]-1,p[2]],3.8);}
      this.beam([cuts[0][0],cuts[0][1]-1.8,z],[cuts[cuts.length-1][0],cuts[cuts.length-1][1]-1.8,z],.5,this.wood);
    }
  }
  private seaY(z:number) {
    if(this.bonus)return -.05;
    // Follow the already-authored descending reset water, not the player/camera.
    const s=this.station(z);return carlislePoint(s,-8)[1];
  }
  private station(z:number) {let a=-150,b=4200;for(let i=0;i<15;i++){const m=(a+b)/2;if(carlislePoint(m,0)[2]>z)a=m;else b=m;}return(a+b)/2;}
  private makeSea() {
    const vertices:number[]=[],indices:number[]=[];
    if(this.bonus){vertices.push(-1200,-.05,-1200,1400,-.05,-1200,-1200,-.05,1200,1400,-.05,1200);indices.push(0,2,1,1,2,3);}
    else for(let i=0;i<=210;i++){
      const p=carlislePoint(-500+i*25,-8);vertices.push(-4400,p[1],p[2],4400,p[1],p[2]);
      if(i){const k=(i-1)*2;indices.push(k,k+1,k+2,k+1,k+3,k+2);}
    }
    const geo=this.geom(new THREE.BufferGeometry());geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setIndex(indices);geo.computeVertexNormals();return geo;
  }
  private quay(p:P,w:number,d:number,yaw=0) {
    // Decorative quays are built to whole-module dimensions. Their boards
    // retain the generated proportions and the same full geometry in reflections.
    const moduleWidth=24*.56/.954;w=Math.ceil(w/moduleWidth)*moduleWidth;d=Math.ceil(d/24)*24;
    const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),yaw);
    const points=[[-w/2,0,-d/2],[w/2,0,-d/2],[w/2,0,d/2],[-w/2,0,d/2]].map(a=>v(a as P).applyQuaternion(q).add(v(p)));
    this.boardwalk.add([[points[0],points[2],points[1]],[points[0],points[3],points[2]]],new THREE.Vector3(0,0,1).applyQuaternion(q),this.chunk(p[2]),true);
    const posts:P[]=[],rows:P[][]=[];
    for(const x of [-w/2+1,w/2-1]){
      const row:P[]=[];
      for(let z=-d/2+1;z<=d/2;z+=Math.max(5,(d-2)/5)){
        const at=v([x,0,z]).applyQuaternion(q).add(v(p)).toArray() as P;
        this.pile(at,Math.max(7,at[1]-this.seaY(at[2])+2));posts.push(at);row.push(at);
      }rows.push(row);
    }
    // Braced bays stay within one scenery quay; they never connect route gaps.
    rows.forEach((row,side)=>{for(let i=1;i<row.length;i++){
      const a=row[i-1],b=row[i];this.piers.bay(a,b,[this.seaY(a[2]),this.seaY(b[2])],this.chunk((a[2]+b[2])/2),i,side?-1:1);
    }});
    const transform=(local:P)=>v(local).applyQuaternion(q).add(v(p)).toArray() as P;
    for(const side of [-1,1]) {
      this.beam(transform([side*w/2,-.45,-d/2]),transform([side*w/2,-.45,d/2]),.8,this.navy);
      this.beam(transform([-w/2,-.45,side*d/2]),transform([w/2,-.45,side*d/2]),.8,this.navy);
      // Scenery handrails live on the off-course wharves only.
      this.beam(transform([side*w/2,2,-d/2]),transform([side*w/2,2,d/2]),.12,this.orange,undefined,true);
    }
    for(const at of posts)this.beam(at,[at[0],at[1]+2.2,at[2]],.18,this.navy);
  }
  private landmark(kind:Kit,s:number,y:number,u:number,size:P,yaw=0) {
    const p=carlislePoint(s,y,u);this.prop(kind,p,size,yaw);return p;
  }
  private mainYard() {
    // Each section is authored as an identifiable working yard, not a repeated backdrop.
    const { CARLISLE_RELAY_SECTIONS, CARLISLE_RELAY_STOPS } = levelSources();
    const motifs:Kit[][]=[['boathouse','cargo-crane'],['cargo-crane','rotary-hub'],['counterweight-hoist','work-skiff'],
      ['boathouse','piling-fender'],['dock-winch','dock-winch'],['harbour-beacon','cargo-crane'],
      ['dredger-pump','rotary-hub'],['rotary-hub','cargo-crane'],['dredger-pump','dredger-pump'],
      ['cargo-crane','work-skiff'],['counterweight-hoist','dock-winch'],['cargo-crane','rotary-hub'],
      ['piling-fender','boathouse'],['rotary-hub','dredger-pump'],['cargo-crane','counterweight-hoist'],
      ['dock-winch','cable-spool'],['cargo-crane','harbour-beacon'],['harbour-beacon','boathouse']];
    const sizes:Record<Kit,P>={'net-housing':[13,2,14],'dock-winch':[15,15,28],'rotary-hub':[29,12,29],
      'work-skiff':[27,7.5,12.4],'cargo-crane':[18,38,45],'counterweight-hoist':[14,42,26],
      'piling-fender':[5,9,4.4],'boathouse':[35,22,31],'cable-spool':[13,13,12],
      'dredger-pump':[21,33,37],'harbour-beacon':[26,64,26],'dock-lantern':[2,4,3],
      'fish-market':[35,22,31],'repair-shed':[24,15,22]};
    CARLISLE_RELAY_SECTIONS.forEach(([name,a,b],i)=>{
      const y=CARLISLE_RELAY_STOPS[i].y,side=i%2?-1:1,mid=(a+b)/2;
      const title=this.chunk(carlislePoint(mid,0)[2]);title.userData.sections??=[];title.userData.sections.push(name);
      for(let j=0;j<2;j++){
        const kind=motifs[i][j],s=a+(b-a)*(j?.75:.3),u=side*(j?-84:76),p=carlislePoint(s,y-3,u),size=sizes[kind];
        p[1]=Math.max(p[1],this.seaY(p[2])+4);
        this.quay(p,Math.max(24,size[0]+8),Math.max(26,size[2]+8));
        if(kind==='boathouse'&&(i===0||i===17))this.building('fish-market',p,size,u);
        else this.prop(kind,p,size,kind==='boathouse'?(u>0?Math.PI:0):j?Math.PI:0);
        this.lamp([p[0]-size[0]/2-2,p[1],p[2]+size[2]/2],6);
        this.lamp([p[0]+size[0]/2+2,p[1],p[2]+size[2]/2],6);
        if(kind!=='boathouse'&&i<12){
          const shed:P=[p[0]+side*26,p[1],p[2]-22];this.quay(shed,30,28);
          const outward=shed[0]>carlislePoint(s,0)[0]?1:-1;
          if(i===2||i===4||i>=6&&j===i%2)this.building('repair-shed',shed,[24,15,22],outward);
          else this.prop('boathouse',shed,[24,15,22],outward>0?Math.PI:0);
        }
        this.prop('cable-spool',[p[0]+size[0]/2+4,p[1],p[2]+3],[5,5,4.7]);
      }
      // Separate moorings leave dark lanes between the wharf and playable route.
      const density=i<6?4:i<12?3:2;
      for(let j=0;j<density;j++){
        const s=a+18+j*(b-a-35)/density,p=carlislePoint(s,y-1,-side*(28+(j%2)*7));
        this.pile(p,Math.max(8,p[1]-this.seaY(p[2])));if(j%2===0)this.lamp([p[0],p[1]+.4,p[2]],5);
      }
      if([0,2,3,9,12,17].includes(i)){
        // The lift and crane yards have extra side sheds. Their boats need an
        // outboard berth to keep the complete hull clear of the quay piles.
        const mooring=carlislePoint(mid,0,side*([2,9].includes(i)?156:122));mooring[1]=this.seaY(mooring[2])-3;
        // The crane yard's long western quay also extends across the course
        // normal. Shift along world X to clear it without leaving level water.
        if(i===9)mooring[0]-=28;
        this.fishingBoat(mooring,i*.6);
      }
      if(i<6)this.receivingWharf(a+18,b-20,y,-side,i);
      this.diagnostics.sections++;
    });
    // Signature assemblies tie the machinery silhouette to the unique native challenge.
    this.landmark('harbour-beacon',1160,8,47,[34,84,34]);
    const dial=carlislePoint(1390,9,-57);this.part('pole',[dial[0],dial[1]-3,dial[2]],[54,6,54],this.navy);
    this.prop('dredger-pump',dial,[19,39,34]);
    for(const s of [1566,1605,1644,2626])this.landmark('rotary-hub',s,(s>2000?24:16)-14,0,[14,12,14]);
    for(const s of [1817,1858,1890]){const p=carlislePoint(s,14,-48);this.prop('dredger-pump',p,[19,34,32],Math.PI/2);}
    const turbine=carlislePoint(3020,3,35);this.part('pole',[turbine[0],turbine[1]+24,turbine[2]],[7,48,7],this.navy);
    for(let j=0;j<4;j++)this.prop('rotary-hub',[turbine[0],turbine[1]+j*13,turbine[2]],[19,6,19],j*.5);
    // Sparse rigging: cables are outlined by winches on their endpoints, never a false bridge.
    for(const c of this.data.components.filter(c=>c.t==='rail'&&c.pts&&/cable/.test(c.nm??''))){
      for(const q of [c.pts![0],c.pts![c.pts!.length-1]]){
        const p:P=[c.p[0]+q[0],c.p[1]+(q[3]??0),c.p[2]+q[1]];
        this.beam([p[0],this.seaY(p[2])-2,p[2]],[p[0],p[1]-1.2,p[2]],1.3,this.navy);
        this.prop('cable-spool',[p[0],p[1]-4.5,p[2]],[3.8,3.1,3.5]);
        this.lamp([p[0]+2,p[1]-3,p[2]],2.8);
      }
    }
  }
  private fishingBoat(p:P,yaw:number) {
    if(!this.bonus){
      // Moor long boats in a level reach of the authored water profile.
      let best=p[2],score=Infinity;
      for(let dz=-65;dz<=65;dz+=2){const z=p[2]+dz,span=18*Math.abs(Math.sin(yaw))+8*Math.abs(Math.cos(yaw));
        const a=this.seaY(z-span),b=this.seaY(z+span),candidate=Math.abs(a-b)+Math.abs(dz)*.001;
        if(candidate<score){best=z;score=candidate;}}
      p=[p[0],this.seaY(best)-3,best];
    }
    this.lamps.push(this.fleet.add([p[0],this.seaY(p[2]),p[2]],yaw,this.chunk(p[2]),this.foam));
  }
  private receivingWharf(a:number,b:number,y:number,side:number,section:number) {
    const frontage:('boathouse'|Building|'open')[][]=[
      ['fish-market','boathouse','repair-shed','open'],
      ['open','repair-shed','boathouse','open'],
      ['repair-shed','open','repair-shed','boathouse'],
      ['boathouse','fish-market','open','boathouse'],
      ['open','repair-shed','open','boathouse'],
      ['fish-market','boathouse','open','repair-shed','boathouse'],
    ];
    for(let s=a,index=0;s<b;s+=46,index++) {
      const p=carlislePoint(s,y-4,side*134);p[1]=Math.max(p[1],this.seaY(p[2])+4);
      this.quay(p,46,40);
      const kind=frontage[section][index],house:P=[p[0]+side*5,p[1],p[2]-5],footprint:P=[30+(s%3)*4,19,29];
      if(kind==='open'){
        this.diagnostics.buildings.openYards++;
        this.prop('dock-winch',[p[0]+side*3,p[1],p[2]-9],[8,7,14]);
        this.prop('cable-spool',[p[0]-side*8,p[1],p[2]-9],[7,7,6.5]);
        this.prop('work-skiff',[p[0]+side*4,p[1]+1.3,p[2]+4],[15,4.17,6.89],side>0?Math.PI:0);
        // The curved hull rises above its global low point at these two stations.
        // Its measured undersides are 1.84–2.02m above the quay, including lift.
        for(const x of [-4,4])this.part('box',[p[0]+side*4+x,p[1]+1.05,p[2]+4],[1.1,2.1,7.1],this.frameWood);
      }else if(isBuilding(kind))this.building(kind,house,footprint,side);
      else this.prop(kind,house,footprint,side>0?Math.PI:0);
      this.lamp([p[0]-side*20,p[1],p[2]+12],5.5);
      this.prop('cable-spool',[p[0]-side*16,p[1],p[2]-12],[4,4,3.8]);
      for(const z of [4,9])this.prop('cable-spool',[p[0]-side*16,p[1],p[2]+z],[3.2,3.2,3],Math.PI/2);
    }
  }
  private bonusYard() {
    this.diagnostics.sections=1;
    for(const [i,x] of [-12,37,82,136].entries()){
      const p:P=[x,1.1,-22-i%2*5];this.quay(p,25,14);
      if(i===0||i===3)this.prop(i===0?'fish-market':'repair-shed',p,[18,13,20]);
      else this.prop(i===2?'cargo-crane':'boathouse',p,i===2?[7,15,18]:[20,13,18],-Math.PI/2);
      this.lamp([x-10,1.2,-13],4);this.lamp([x+9,1.2,-13],4);
      this.prop('cable-spool',[x+9,1.2,-19],[3,3,2.8]);
    }
    for(let x=-15;x<146;x+=14){this.pile([x,.5,-8],5);if(x%28===13)this.lamp([x,1,-8],3.6);}
    this.fishingBoat([42,-1.8,-62],.2);this.fishingBoat([114,-1.8,-73],-.4);
  }
  private install(kind:Kit,gltf:GLTF) {
    const bounds=new THREE.Box3().setFromObject(gltf.scene,true),sourceSize=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
    const normalization=new THREE.Matrix4().makeScale(1/sourceSize.x,1/sourceSize.y,1/sourceSize.z).multiply(new THREE.Matrix4().makeTranslation(-center.x,-center.y,-center.z));
    const staticBatches=new Map<string,{original:THREE.Mesh;matrices:THREE.Matrix4[];placements:Placement[];chunk:number}>();
    for(const placement of this.placements.filter(p=>p.kind===kind)){
      const {p,size,yaw,parent}=placement;
      const rotation=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),yaw);
      const scale=Math.min(size[0]/sourceSize.x,size[1]/sourceSize.y,size[2]/sourceSize.z);
      const transform=isBuilding(kind)
        ?new THREE.Matrix4().compose(v(p),rotation,new THREE.Vector3(scale,scale,scale)).multiply(new THREE.Matrix4().makeTranslation(-center.x,-bounds.min.y,-center.z))
        :new THREE.Matrix4().compose(v([p[0],p[1]+size[1]/2,p[2]]),rotation,v(size)).multiply(normalization);
      gltf.scene.traverse(n=>{
        const original=n as THREE.Mesh;if(!original.isMesh)return;
        const matrix=transform.clone().multiply(original.matrixWorld);
        if(parent){const mesh=new THREE.Mesh(original.geometry,original.material);mesh.name=kind;mesh.applyMatrix4(matrix);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);}
        else {const chunk=Math.floor(-p[2]/180),key=`${original.uuid}:${chunk}`;let batch=staticBatches.get(key);
          if(!batch){batch={original,matrices:[],placements:[],chunk};staticBatches.set(key,batch);}batch.matrices.push(matrix);batch.placements.push(placement);}
      });
    }
    for(const {original,matrices,placements,chunk} of staticBatches.values()){
      const material=kind==='harbour-beacon'?this.beacons.material(original.material):original.material;
      const mesh=new THREE.InstancedMesh(original.geometry,material,matrices.length);mesh.name=kind;
      if(isBuilding(kind))mesh.userData.harbourBuildings=placements.map(p=>({at:p.p,envelope:p.size,yaw:p.yaw}));
      matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.castShadow=true;mesh.receiveShadow=true;mesh.computeBoundingSphere();this.chunk(-chunk*180).add(mesh);
    }
  }
  private flushPrimitives() {
    for(const {geometry,material,matrices,chunk,parent} of this.batches.values()){
      const mesh=new THREE.InstancedMesh(geometry,material,matrices.length);matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));
      const wash=material===this.foam;
      mesh.castShadow=!wash;mesh.receiveShadow=!wash;if(wash){mesh.name='Tidal contact wash';mesh.renderOrder=2;mesh.userData.visualOnly=true;}
      mesh.computeBoundingSphere();(parent??this.chunk(-chunk*180)).add(mesh);
    }this.batches.clear();
  }
  update(dt:number,player:THREE.Vector3) {
    this.time+=dt;this.ocean.uniforms.time.value=this.time;this.foam.uniforms.time.value=this.time;this.sky.material.uniforms.time.value=this.time;
    this.sound.update(dt,player,this.seaY(player.z));
    this.coast.update(this.time);
    this.fleet.update(this.time);
    this.beacons.update(this.time);
    for(const [id,group] of this.chunks)group.visible=Math.abs(player.z+id*180)<800;
    this.lightingCooldown-=dt;
    if(this.lightingCooldown<=0||this.lightingPosition.distanceToSquared(player)>400){
      this.lightingCooldown=.2;this.lightingPosition.copy(player);
      const lamps=[...this.lamps].sort((a,b)=>a.distanceToSquared(player)-b.distanceToSquared(player));
      for(let i=0;i<24;i++)this.ocean.uniforms.lamps.value[i].copy(lamps[i]??new THREE.Vector3(1e6,0,1e6));
      this.lights.forEach((light,i)=>{const p=lamps[i];light.intensity=p&&p.distanceToSquared(player)<10000?85:0;if(p)light.position.copy(p);});
    }
    for(const entry of this.nets){
      const impact=entry.mesh.userData.trampolineVisualImpact;
      if(impact&&impact.id!==entry.impact){entry.impact=impact.id;entry.net.impact(impact.x,impact.z,impact.speed);}
      entry.net.update(dt);
    }
  }
  dispose() {
    this.disposed=true;
    this.boardwalk.dispose();
    this.coast.dispose();
    this.fleet.dispose();
    this.piers.dispose();
    this.steelDecks.dispose();
    this.deckMachinery.dispose();
    this.rigging.dispose();
    this.beacons.dispose();
    this.sound.dispose();
    for(const {mesh,net}of this.nets){delete mesh.userData.marineNet;trampolineSurfacePresentations.delete(mesh);net.dispose();}this.nets.length=0;
    for(const node of [...this.attached,this.group])node.traverse(n=>{if((n as THREE.InstancedMesh).isInstancedMesh)(n as THREE.InstancedMesh).dispose();});
    this.attached.forEach(n=>n.removeFromParent());this.group.removeFromParent();
    this.restored.forEach(({mesh,material})=>mesh.material=material);
    const textures=new Set<THREE.Texture>();for(const m of this.materials){for(const t of Object.values(m))if(t?.isTexture)textures.add(t);m.dispose();}
    this.geometries.forEach(g=>g.dispose());disposeTextures(textures);this.assets.dispose();
  }
}

export function createCarlisleShipyard(root:THREE.Group,data:CustomLevelData,ground:THREE.Mesh[]) {
  return isCarlisleShipyard(data)?new CarlisleShipyard(root,data,ground):null;
}

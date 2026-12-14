import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {legacyBonusLandingReplay} from './footMovementPolicy';

export const BONUS_PLATFORM_HEIGHT=1.05;
export const BONUS_PLATFORM_RADIUS=1.6;
export const BONUS_LANDING_RADIUS=BONUS_PLATFORM_RADIUS;
/** Catch a capsule grazing the rim, not a player passing beside the stone. */
export const BONUS_ASSIST_RADIUS=2.2;
export const BONUS_ASSIST_ABOVE=.25;
export const BONUS_ASSIST_BELOW=.35;

export interface BonusLandingSample { x:number; z:number; height:number }

/** Sweep the descending feet through the shallow catch band. This prevents a
 * fast ollie from skipping the trigger between two fixed simulation samples. */
export function bonusLandingCatch(from:BonusLandingSample,to:BonusLandingSample):boolean {
  // The sweep forgives a small overshoot, never a fall down beside the base.
  if(to.height< -BONUS_ASSIST_BELOW-.2||Math.hypot(to.x,to.z)>BONUS_ASSIST_RADIUS)return false;
  if(to.height>from.height+.02)return false;
  const drop=from.height-to.height;
  let lo=0,hi=1;
  if(drop>.0001){
    lo=Math.max(0,(from.height-BONUS_ASSIST_ABOVE)/drop);
    hi=Math.min(1,(from.height+BONUS_ASSIST_BELOW)/drop);
  }else if(to.height> BONUS_ASSIST_ABOVE||to.height< -BONUS_ASSIST_BELOW)return false;
  if(lo>hi)return false;
  const dx=to.x-from.x,dz=to.z-from.z,length2=dx*dx+dz*dz;
  const t=length2>.0001?Math.max(lo,Math.min(hi,-(from.x*dx+from.z*dz)/length2)):lo;
  return Math.hypot(from.x+dx*t,from.z+dz*t)<=BONUS_ASSIST_RADIUS;
}

/** Supported contact opens the bonus once. Only a jump can claim the wider rim. */
export class BonusJumpGate {
  private armed=false;
  private consumed=false;
  private previous:BonusLandingSample|null=null;
  reset(){this.armed=false;this.consumed=false;this.previous=null;}
  step(state:{enabled:boolean;grounded:boolean;jump:boolean;rising:boolean;near:boolean;onTop:boolean;landing?:BonusLandingSample}):boolean {
    if(!state.enabled){this.reset();return false;}
    if(this.consumed){
      // A rim catch and its subsequent touchdown are the same visit.
      if(state.grounded ? state.onTop : state.near&&!state.rising)return false;
      this.reset();
    }
    if(!state.grounded&&state.jump&&state.rising&&state.near)this.armed=true;
    const onDeck=state.grounded&&state.onTop&&(this.armed||!legacyBonusLandingReplay());
    const {landing}=state;
    // Let a centered jump touch down normally. Only a descending graze
    // needs the airborne catch before the feet reach the deck.
    const grazing=landing&&Math.hypot(landing.x,landing.z)>BONUS_PLATFORM_RADIUS-.1;
    const assisted=this.armed&&landing&&this.previous&&(state.grounded||(!state.rising&&grazing))&&
      bonusLandingCatch(this.previous,landing);
    if(onDeck||assisted){
      this.reset();
      this.consumed=true;
      return true;
    }
    if(state.grounded)this.reset();
    else this.previous=landing?{...landing}:null;
    return false;
  }
}

type StoneModel='question-masonry'|'stone-circle';
type Template={geometry:THREE.BufferGeometry;map:THREE.Texture|null};
const pending:Partial<Record<StoneModel,Promise<Template>>>={};
function template(model:StoneModel){
  return pending[model]??=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${import.meta.env.BASE_URL}props/bonus-platform/${model}.glb`).then(gltf=>{
    let source:THREE.Mesh|undefined;gltf.scene.updateMatrixWorld(true);gltf.scene.traverse(o=>{if((o as THREE.Mesh).isMesh)source=o as THREE.Mesh;});
    if(!source)throw new Error('Bonus platform GLB contains no mesh');
    // Meshy's source faces diagonally; put the question-mark dot toward +Z,
    // where the normal negative-Z course approach sees it upright.
    const geometry=source.geometry.clone().applyMatrix4(source.matrixWorld).rotateY(Math.PI/3);geometry.computeBoundingBox();
    const box=geometry.boundingBox!,size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
    geometry.translate(-center.x,-box.min.y,-center.z);geometry.scale(2*BONUS_PLATFORM_RADIUS/size.x,BONUS_PLATFORM_HEIGHT/size.y,2*BONUS_PLATFORM_RADIUS/size.z);
    geometry.computeBoundingBox();geometry.computeBoundingSphere();geometry.userData.shared=true;
    const original=source.material as THREE.MeshStandardMaterial,map=original.map;
    if(map){map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;map.userData.shared=true;}
    source.geometry.dispose();original.dispose();return{geometry,map};
  }).catch(error=>{
    delete pending[model];
    throw error;
  });
}

const loadingStone=new THREE.CylinderGeometry(BONUS_PLATFORM_RADIUS,BONUS_PLATFORM_RADIUS,BONUS_PLATFORM_HEIGHT,20)
  .translate(0,BONUS_PLATFORM_HEIGHT/2,0);
loadingStone.userData.shared=true;

/** Only swap the artwork. The level owns the same solid deck in both states. */
export function attachBonusStone(group:THREE.Group):(spent:boolean)=>void {
  const material=new THREE.MeshLambertMaterial();
  const stone=new THREE.Mesh<THREE.BufferGeometry>(loadingStone,material);
  stone.castShadow=stone.receiveShadow=true;
  group.add(stone);

  function setSpent(spent:boolean){
    group.userData.bonusLocked=spent;
    group.userData.bonusStoneReady=false;
    // The gold question mark is part of the mesh. Retire it immediately,
    // even if the plain stone is still loading on the first successful exit.
    stone.name='Bonus stone loading';
    stone.geometry=loadingStone;
    material.map=null;
    material.color.setHex(spent?0x454d58:0x8c8575);
    material.needsUpdate=true;
    void template(spent?'stone-circle':'question-masonry').then(({geometry,map})=>{
      if(group.userData.bonusStoneDisposed||group.userData.bonusLocked!==spent)return;
      stone.name=spent?'Spent bonus stone':'Meshy masonry question mark bonus platform';
      stone.geometry=geometry;
      material.map=map;
      material.color.setHex(spent?0x98a6b8:0xffffff);
      material.needsUpdate=true;
      group.userData.bonusStoneReady=true;
    }).catch(error=>console.warn('[bonus] GLB stone platform failed',error));
  }
  setSpent(false);
  return setSpent;
}

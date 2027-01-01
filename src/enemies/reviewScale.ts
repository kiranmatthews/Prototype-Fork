import * as T from 'three';
import type { RigKind } from './types';
import type { ReferencePose } from './bonemanReference';
import type { Enemy, Grindosaurus } from '../level';
import { SPINE_RAIL } from './grindosaurus';

// Clear the whole movement without zooming as the pose changes. The
// tripwire pays out to the right of its post, the sweeps to both sides.
const clearance:Partial<Record<RigKind,number>>={
  airlane:3.9,dropper:5.3,swoop:4.8,antiAir:4.2,bounder:4.9,pounce:3.8, nest:3.6,
};
const spacing:Partial<Record<RigKind,number>>={
  roadblock:3,grindosaurus:3.35,spinner:3.05,sweeper:2.9,jet:3.4,nest:3.65,cable:2.5,swoop:2.6,
};

type Reference=Awaited<ReturnType<typeof import('./bonemanReference').createBonemanReference>>;
const byId=(id:string)=>document.getElementById(id)!;
const label=(id:string,s:string)=>{const node=byId(id);if(node.textContent!==s)node.textContent=s;};
const metres=(x:number)=>x.toFixed(2)+' m';

/** Measure before the renderer runs. Root and Proxy are siblings under
 * Bearing. Refresh both, including the skinned mesh's inverse bind matrix. */
export function posedSkinBounds(mesh:T.Object3D,out:T.Box3){
  const rig=mesh.parent??mesh;
  rig.parent?.updateWorldMatrix(true,false);
  rig.updateMatrixWorld(true);
  return out.setFromObject(mesh,true);
}

/** Orthographic elevation. Only translate the observer and the reference,
 * never reparent, rescale or otherwise disturb the actor under test. */
export class ScaleReview {
  readonly camera=new T.OrthographicCamera(-4,4,3,-1,.02,120);
  private hero?:Reference;
  private loading=false;
  private readonly bounds=new T.Box3();
  private readonly dims=new T.Vector3();
  private readonly guide=byId('scale-guide');
  private readonly ruler=byId('ruler');
  private readonly ticks:HTMLElement[]=[];
  private readonly avoid=new T.Vector3();
  private disposed=false;
  readonly stance=byId('reference-pose') as HTMLSelectElement;
  private requested=0;

  constructor(private readonly scene:T.Scene){
    this.stance.onchange=()=>void this.updatePose();
    const requested=new URLSearchParams(location.search).get('reference');
    if(requested==='ride'||requested==='charge')this.stance.value=requested;
    for(let i=-1;i<=6;i++){
      const tick=document.createElement('span');
      tick.textContent=i+' m';
      this.ruler.append(tick);
      this.ticks.push(tick);
    }
  }

  private async updatePose(){
    const hero=this.hero, key=this.stance.value as ReferencePose;
    if(!hero)return;
    const ticket=++this.requested;
    this.syncLink();
    label('hero-size','Loading…');
    try{
      await hero.change(key);
    }catch{
      if(this.disposed||ticket!==this.requested)return;
      this.stance.value='idle';
      this.syncLink();
      await hero.change('idle');
      label('view-help','Board capture unavailable. Showing the standing pose. Select a board pose to retry.');
    }
    if(ticket===this.requested&&!this.disposed)label('hero-size',metres(hero.height));
  }

  syncLink(url?:URL){
    const target=url??new URL(location.href);
    if(!this.guide.hidden&&this.stance.value!=='idle')target.searchParams.set('reference',this.stance.value);
    else target.searchParams.delete('reference');
    if(!url)history.replaceState(null,'',target);
  }

  async show(enabled:boolean){
    this.guide.hidden=!enabled;
    if(this.hero)this.hero.group.visible=enabled;
    if(!enabled||this.loading||this.hero)return;
    this.loading=true;
    try{
      const { createBonemanReference }=await import('./bonemanReference');
      const hero=await createBonemanReference();
      if(this.disposed){hero.dispose();return;}
      this.hero=hero;
      hero.group.visible=!this.guide.hidden;
      this.scene.add(hero.group);
      if(this.stance.value!=='idle')await this.updatePose();
      else label('hero-size',metres(hero.height));
    }catch{
      label('hero-size','Unavailable');
    }finally{
      this.loading=false;
    }
  }

  dispose(){
    this.disposed=true;
    this.hero?.dispose();
  }

  draw(kind:RigKind,actor:Enemy|Grindosaurus,mesh:T.Object3D,bind:boolean,width:number,height:number){
    const hero=this.hero, real=hero?.height??2.72, camera=this.camera;
    // Measure only the skin, excluding reticles, projectiles, boxes and
    // gameplay helpers. A drone and its launcher do share one skin.
    const box=posedSkinBounds(mesh,this.bounds);
    if(box.isEmpty())return;
    const dims=box.getSize(this.dims);
    const p=bind?this.avoid.setScalar(0):actor.group.position;
    const rail=kind==='railRider'&&!bind?.8:0;
    const water=kind==='skimmer'&&!bind;
    const high=bind?3.3:clearance[kind]??3.3;
    const low=water?-1:0;
    // Leave room for swinging arms and a stationary character on the
    // left. Keep the scale stable through normal breaths and footfalls.
    const spread=(spacing[kind]??2.3)+Math.max(0,(hero?.width??1)-1)*.5;
    const shift=kind==='cable'&&!bind?2.25:0;
    const x=p.x-spread*.5+shift;
    const left=p.x-spread;
    const span=Math.max(high,real+.36)-low;
    const narrow=width<650;
    const topPad=narrow?101:124,bottomPad=narrow?98:120;
    const room=Math.max(85,height-topPad-bottomPad);
    const vSpan=Math.max(span*height/room,(spread*2+1.45+shift*2)*height/width);
    const unit=height/vSpan;
    const horizon=topPad+(room+(span+2*low)*unit)/2;
    const lateral=vSpan*width/height/2;
    camera.left=-lateral;camera.right=lateral;
    camera.bottom=(horizon-height)/unit;camera.top=horizon/unit;
    camera.position.set(x,0,p.z+48);camera.updateProjectionMatrix();
    if(hero)hero.group.position.set(left,0,p.z);
    const rightPx=width/2+(spread*.5-shift)*unit;
    this.guide.style.setProperty('--floor',horizon+'px');
    this.guide.style.setProperty('--actor',rightPx+'px');
    this.guide.style.setProperty('--hero',rightPx-spread*unit+'px');
    this.guide.style.setProperty('--heroTop',horizon-real*unit+'px');
    this.guide.style.setProperty('--actorTop',horizon-box.max.y*unit+'px');
    this.ticks.forEach((tick,i)=>{
      const y=horizon-(i-1)*unit;
      tick.hidden=y<topPad+7||y>height-bottomPad+7;
      tick.style.top=y+'px';
    });
    const ratio=Math.round(100*dims.y/real);
    label('enemy-size',metres(dims.y));
    label('relative-size',hero&&byId('hero-size').textContent?.includes(' m')?ratio+'% of Boneman':'Measuring…');
    label('span-size',metres(dims.x)+' across');
    const surface=water?'water':rail?'rail':'floor';
    const body='mind' in actor ? actor.shell?.box??actor.box : actor.body;
    const contactHeight=kind==='grindosaurus' ? SPINE_RAIL.height : body.max.y-rail;
    label('contact-size',bind?'Unposed skin':kind==='grindosaurus'?'Rail at '+metres(contactHeight):
      (water?'Top at ':kind==='carrier'?'Body at ':'Contact top at ')+metres(contactHeight)+' above '+surface);
  }
}

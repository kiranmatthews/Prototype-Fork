import * as T from 'three';
import type { Enemy, Level } from '../level';
import { firstEnemyLanding } from './combat';
import { enemySurfaceAt } from './landing';

// Read-only samples of a paused simulation. The coloured part marks where
// the CENTRE of the test player's feet causes contact, including the inset
// damage core. It is intentionally wider than the actual weapon.
const spacing=.05;
const colours={
  body:[255,202,68],
  attack:[255,97,85],
  push:[84,222,246],
  pad:[187,133,255],
  toe:[93,242,195],
} as const;
const palette=(hit:string)=>!hit?undefined:hit==='Body contact'?colours.body:
  hit==='Landing'?colours.pad:hit==='Toe catch'?colours.toe:
  hit==='Attack contact'||hit==='Projectile contact'||hit==='Spikes'?colours.attack:colours.push;

const above=new T.Vector3(),below=new T.Vector3();
/** Fixed XZ through the live actor's most recent tick. This is a vertical
 * descent through the lid, not a full jump or a prediction of the next tick. */
export function dropTest(enemies:Enemy[],point:T.Vector3){
  const e=enemies[0];
  if(!e||!e.alive&&!e.shell)return '';
  const y=(e.shell?.box??e.box).max.y;
  if(!Number.isFinite(y))return '';
  above.copy(point).y=Math.max(y,e.shell?y:e.mind.previousBox.max.y)+.12;
  below.copy(point).y=y-.12;
  if(firstEnemyLanding(enemies,above,below,false)<0)return '';
  if(e.kind==='spiker')return e.touchHurt?'Spikes':'';
  return typeof enemySurfaceAt(enemies,above,-Infinity,false)==='number'?'Landing':'Toe catch';
}

export class ContactMap {
  private material=new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  });
  private surface=new T.Mesh(new T.PlaneGeometry(1,1),this.material);
  private centre=new T.Mesh(new T.RingGeometry(.062,.10,24),
    new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide}));
  private point=new T.Vector3();
  private pick=new T.Raycaster();
  private plane=new T.Plane(new T.Vector3(0,1,0));
  private stamp='';
  private level?:Level;

  constructor(scene:T.Scene){
    this.centre.rotation.x=this.surface.rotation.x=-Math.PI/2;
    this.surface.renderOrder=2;
    this.centre.visible=this.surface.visible=false;
    scene.add(this.surface,this.centre);
  }

  /** Use the inspection plane rather than the actor as a picking target. */
  place(camera:T.Camera,canvas:HTMLCanvasElement,x:number,y:number){
    if(!this.surface.visible)return;
    const rect=canvas.getBoundingClientRect();
    this.pick.setFromCamera(new T.Vector2((x-rect.left)*2/rect.width-1,1-(y-rect.top)*2/rect.height),camera);
    this.plane.constant=-this.surface.position.y;
    return this.pick.ray.intersectPlane(this.plane,this.point);
  }

  hide(){
    this.level=undefined;
    this.centre.visible=this.surface.visible=false;
  }

  update(level:Level,stamp:string,feet:T.Vector3,drop:boolean,test:(at:T.Vector3)=>string){
    // Place the display a few centimetres over the floor or rail to avoid
    // z-fighting. Keep the logical height exact, even below the water.
    this.surface.visible=this.centre.visible=true;
    this.centre.position.copy(feet).y+=.045;
    if(level===this.level&&this.stamp===stamp)return;
    this.level=level;
    this.stamp=stamp;
    const e=level.enemies[0];
    const area=new T.Box3().copy(e?.shell?.box??e?.box??level.grindosauri[0].body);
    if(e&&!drop){
      if(e.attackBox)area.union(e.attackBox);
      area.union(e.mind.otherHand).union(e.mind.contactBox);
      for(const shot of level.projectiles)if(shot.mode!=='return')area.union(shot.box);
    }
    if(area.isEmpty())area.setFromCenterAndSize((e??level.grindosauri[0]).group.position,new T.Vector3(1,1,1));

    // Include a clear border and align cell centres to the lane sliders.
    // Long beams need extra rows but are only a few columns wide.
    const x0=Math.floor((area.min.x-1)/spacing),z0=Math.floor((area.min.z-1)/spacing);
    const w=Math.ceil((area.max.x+1)/spacing)-x0+1,h=Math.ceil((area.max.z+1)/spacing)-z0+1;
    const pixels=new Uint8Array(w*h*4);
    let count=0;
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const point=this.point.set((x0+i)*spacing,feet.y,(z0+h-j-1)*spacing);
      const tint=palette(test(point));
      if(!tint)continue;
      const p=4*(j*w+i);
      pixels.set(tint,p);
      pixels[p+3]=104;
      count++;
    }
    // Opaque boundary pixels make the edge legible over both floor and
    // warning stripes. A change from body to weapon also has a boundary.
    for(let p=0;p<pixels.length;p+=4){
      if(!pixels[p+3])continue;
      const r=pixels[p+1];
      if(r!==pixels[p-3]||r!==pixels[p+5]||r!==pixels[p+1-4*w]||r!==pixels[p+1+4*w])pixels[p+3]=247;
    }
    const map=new T.DataTexture(pixels,w,h);
    map.colorSpace=T.SRGBColorSpace;
    map.needsUpdate=true;
    this.material.map?.dispose();
    this.material.map=map;
    this.material.needsUpdate=true;
    this.surface.scale.set(w*spacing,h*spacing,1);
    this.surface.position.set((x0+(w-1)/2)*spacing,feet.y+.033,(z0+(h-1)/2)*spacing);
    const note=document.getElementById('map-height')!;
    note.textContent=drop?(count?'Vertical drop · '+feet.y.toFixed(2)+' m':'No landing this frame'):
      (count?'Foot positions':'No contact')+' at '+feet.y.toFixed(2)+' m';
  }
}

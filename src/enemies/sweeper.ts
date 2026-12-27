import { Box3, Vector3 } from 'three';
import type { Enemy, Level } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { frame, shell, metal, pad, hazard, tool, light, type Joints, type Part, type Joint } from './proxy';
import type { EnemyAnimationFrame } from './types';

type World=Pick<Level,'walls'|'crates'|'nearbyFloorY'|'groundMeshes'>;
const {size:[width,height]}=ENEMY_ROSTER.sweeper;
const CYCLE=5.2, LIFT=1.06, ARM=.11, EXTEND=.22, FOLD=.18, BRAKE=.2, SAMPLE=.32, EPS=1e-6;
const HUB=width/2, HALF=.1, LOW=.27, HIGH=.70;
// A tap jump can clear the entire low disc on foot. The higher pass
// reaches farther, but still fits comfortably inside one running slide.
const reach=(high:boolean)=>high?1.22:1.02;
const period=(cycle?:number)=>Math.max(2.8,cycle??CYCLE);
const passing=(state:string)=>state==='low'||state==='high';
const raised=(state:string,t:number,transfer:number)=>{
  const u=ease((t/transfer-.10)/.8);
  return state==='high'?1:state==='rise'?u:state==='lower'?1-u:0;
};
const spread=(t:number,pass:number)=>ease((t-ARM)/EXTEND)*ease((pass-t)/FOLD);
const radius=(e:Enemy)=>HUB+(reach(e.state==='high')-HUB)*e.mind.blades;

// Cache one short stretch of grade. The boot must still have support
// beyond its leading edge when the low pass comes to rest.
function support(e:Enemy,world:World){
  const k=e.axis??'x',p=e.group.position,m=e.mind,a=m.origin,b=m.target;
  if(m.firstPass||m.pathDirection!==e.dir||e.dir*(b[k]-p[k])<EPS){
    m.firstPass=false;
    m.pathDirection=e.dir;
    a.copy(p).y=e.baseY;
    const step=Math.min(SAMPLE,e.dir>0?e.x1-p[k]:p[k]-e.x0);
    b.copy(a)[k]+=step*e.dir;
    if(!e.aloft&&step>EPS){
      const floor=world.nearbyFloorY(b.x,b.z,e.baseY);
      const lip=world.nearbyFloorY(b.x+(k==='x'?e.dir*HUB:0),b.z+(k==='z'?e.dir*HUB:0),floor??e.baseY);
      if(floor===null||lip===null||Math.abs(floor-e.baseY)>(e.terrainSupports?.12:.06)||
          Math.abs(lip-floor)>(e.terrainSupports?.18:.08))b.copy(a);
      else if(e.terrainSupports)b.y=floor;
    }
  }
  return e.dir*(b[k]-p[k]);
}

/** Stop the boot short of a wall even when the blade can pass overhead.
 * Allow space for the entire height change at either end of the pass. */
function runway(e:Enemy,box:Box3,d:number){
  const p=e.group.position,k=e.axis??'x',side=k==='x'?'z':'x';
  if(box.min.y>=e.baseY+LIFT+height||box.max.y<=e.baseY+.01||
      box.min[side]>=p[side]+HUB||box.max[side]<=p[side]-HUB)return d;
  if(e.dir>0?box.max[k]<=p[k]:box.min[k]>=p[k])return d;
  const ahead=e.dir>0?box.min[k]-p[k]:p[k]-box.max[k];
  const high=e.state==='high',cy=e.baseY+(high?LIFT+HIGH:LOW);
  const radius=box.max.y>cy-HALF&&box.min.y<cy+HALF?reach(high):HUB;
  return Math.min(d,Math.max(0,ahead-radius));
}

function traverse(e:Enemy,world:World,dt:number,remaining:number){
  const m=e.mind,k=e.axis??'x',p=e.group.position;
  if(dt<=0||e.speed<=0||e.x1<=e.x0)return;
  let d=e.dir>0?e.x1-p[k]:p[k]-e.x0;
  for(const wall of world.walls)d=runway(e,wall,d);
  for(const c of world.crates)if(c.alive&&!c.pending)d=runway(e,c.box,d);
  // Ease into the turn and into a completely stationary transfer.
  const brake=e.speed/BRAKE;
  const speed=Math.min(e.speed,Math.abs(m.velocity[k])+brake*dt,brake*remaining,Math.sqrt(2*brake*d));
  const step=Math.min(d,speed*dt);
  let remainingStep=step;
  while(remainingStep>EPS){
    const advance=Math.min(remainingStep,support(e,world));
    if(advance<=EPS)break;
    p[k]+=advance*e.dir;
    const a=m.origin,b=m.target;
    e.baseY=a.y+(b.y-a.y)*(p[k]-a[k])/(b[k]-a[k]);
    remainingStep-=advance;
  }
  m.velocity[k]=step*e.dir/dt;
  if(remainingStep>EPS||d-step<=EPS){
    e.dir*=-1;
    m.velocity[k]=0;
  }
}

function clearance(box:Box3,p:Vector3,cy:number,r:number){
  if(box.max.y<=cy-HALF||box.min.y>=cy+HALF)return r;
  const dx=Math.max(0,box.min.x-p.x,p.x-box.max.x),dz=Math.max(0,box.min.z-p.z,p.z-box.max.z);
  return dx<r&&dz<r?Math.min(r,Math.sqrt(dx*dx+dz*dz)):r;
}
const bounds=new Box3();
function clip(e:Enemy,crates:World['crates'],solids?:World){
  const p=e.group.position,high=e.state==='high',cy=p.y+(high?HIGH:LOW);
  let r=radius(e);
  for(const c of crates)if(c.alive&&!c.pending)r=clearance(c.box,p,cy,r);
  if(solids){
    for(const wall of solids.walls)r=clearance(wall,p,cy,r);
    for(const mesh of solids.groundMeshes){
      if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
      bounds.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld);
      // A graded support can have a tall enclosing box around the hub.
      if(bounds.min.x<=p.x&&bounds.max.x>=p.x&&bounds.min.z<=p.z&&bounds.max.z>=p.z)continue;
      r=clearance(bounds,p,cy,r);
    }
  }
  if(r>=radius(e)-EPS)return false;
  e.mind.blades=Math.max(0,(r-HUB)/(reach(high)-HUB));
  return true;
}

/** A falling crate can arrive after the enemy tick. Keep the rim and
 * contact radius identical, even on that frame. */
export function reclipSweeperCrates(e:Enemy,world:Pick<World,'crates'>){
  if(!e.alive||!e.touchHurt||!e.mind.blades||!clip(e,world.crates))return false;
  fitSweeperBoxes(e);
  return true;
}

export function stepSweeper(e:Enemy,world:World,dt:number){
  const m=e.mind,cycle=period(e.cycle),pass=cycle*.32,transfer=cycle*.18;
  const duration=passing(e.state)?pass:transfer;
  e.stateT+=dt;
  if(dt>0&&e.stateT>=duration-EPS){
    e.stateT=Math.max(0,e.stateT-duration);
    e.state=e.state==='low'?'rise':e.state==='rise'?'high':e.state==='high'?'lower':'low';
    m.velocity.setScalar(0);
    m.blades=0;
  }
  const t=e.stateT,active=passing(e.state);
  if(active)traverse(e,world,dt,pass-t);
  e.group.position.y=e.baseY+LIFT*raised(e.state,t,transfer);
  m.warning=active?(t<ARM?1:0):ease((t-transfer+.34)/.34);
  e.touchHurt=m.locked=active&&t>=ARM;
  e.spinKill=e.stompKill=e.meleeKill=!e.touchHurt;
  if(!e.touchHurt)m.blades=0;
  else{
    // Only the outward stroke can add reach. Moving away from a wall or
    // destroying a crate never restores the whole blade mid-crossing.
    const want=spread(t,pass);
    m.blades=Math.min(want,m.blades+Math.max(0,want-spread(t-dt,pass)));
    if(m.blades>0)clip(e,world.crates,world);
  }
  m.pathPhase+=dt*(.65+6.4*m.blades+2.1*m.warning);
}

const centre=new Vector3(),size=new Vector3();
// A proxy pin has twelve sides. Inscribe the round test so even between
// two corners the dangerous part never projects outside the visible rim.
const INSIDE=Math.cos(Math.PI/12);
export function fitSweeperBoxes(e:Enemy){
  const m=e.mind,p=e.group.position;
  m.radius=0;
  if(!e.touchHurt||e.asleep||!e.alive){
    e.attackBox?.makeEmpty();
    m.contactBox.makeEmpty();
    return;
  }
  m.contactBox.copy(e.box);
  m.radius=radius(e)*INSIDE;
  centre.copy(p).y+=e.state==='high'?HIGH:LOW;
  (e.attackBox??=new Box3()).setFromCenterAndSize(centre,size.set(2*m.radius,2*HALF,2*m.radius));
}
export function touchesSweeper(e:Enemy,hurt:Box3){
  if(!e.mind.contactBox.intersectsBox(hurt))return false;
  const p=e.group.position;
  const end=hurt.min.y<=p.y+.13*height||hurt.max.y>=p.y+.79*height;
  const r=HUB*INSIDE*(end?1:.9*e.visual.joints.Spring.scale.x);
  const dx=Math.max(0,hurt.min.x-p.x,p.x-hurt.max.x),dz=Math.max(0,hurt.min.z-p.z,p.z-hurt.max.z);
  return dx*dx+dz*dz<=r*r;
}

const sides=['Front','Left','Back','Right'] as const;
/** A sliding collar on the outside of the hub carries a solid cutter.
 * The four chevrons stay readable while the cutter spins independently. */
export function buildSweeper(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const boot=joint('Boot',j.Root);
  part(boot,'pin',frame,[w,.13*h,w],[0,.065*h,0]);
  part(boot,'pin',metal,[.84*w,.82*h,.84*w],[0,.48*h,0]);
  const spring=joint('Spring',boot,0,.5*h);
  part(spring,'pin',frame,[.9*w,.66*h,.9*w]);
  part(spring,'pin',shell,[.885*w,.78*h,.885*w]);
  const cap=joint('Cap',boot,0,h);
  part(cap,'pin',frame,[.985*w,.13*h,.985*w],[0,-.145*h,0]);
  const lid=joint('Pad',cap,0,-.15);
  part(lid,'box',pad,[w,.086*h,w],[0,-.043*h,0]);
  const lock=joint('Lock',cap);
  part(lock,'pin',hazard,[w,.08*h,w],[0,-.046*h,0]);
  part(lock,'pin',frame,[.64*w,.09*h,.64*w],[0,-.045*h,0]);
  const collar=joint('Collar',boot,0,LOW);
  const rim=joint('Rim',collar);
  part(rim,'pin',hazard,[2,2*HALF,2]);
  part(rim,'pin',frame,[1.78,2*HALF+.004,1.78]);
  const arrows=joint('Arrows',boot,0,.65*h);
  for(const [i,side] of sides.entries()){
    const spoke=joint(side+'Spoke',rim);
    spoke.rotation.y=i*Math.PI/2;
    part(spoke,'box',tool,[.145,2*HALF+.008,.48],[0,0,.68]);
    part(spoke,'box',light,[.148,2*HALF+.012,.065],[0,0,.82]);
    const mount=joint(side+'Mount',arrows);
    mount.rotation.y=i*Math.PI/2;
    const mark=joint(side+'Arrow',mount,0,0,.45*w);
    for(const sign of [-1,1]){
      const wing=joint(side+(sign>0?'A':'B'),mark,.066*sign);
      wing.rotation.z=-sign*.71;
      part(wing,'box',tool,[.207,.071,.039]);
    }
  }
}

export function poseSweeper(j:Joints,f:EnemyAnimationFrame){
  const state=f.state,t=f.stateTime,transfer=.18*period(f.cycle),high=raised(state,t,transfer);
  const active=passing(state),armed=active&&(f.locked??t>=ARM);
  const wind=active?1-ease((t-ARM)/.08):ease((t-transfer+.34)/.34);
  const r=armed?HUB+(reach(state==='high')-HUB)*(f.blades??1):HUB*.78;
  const pulse=active?-enemyElasticPulse(t-ARM,.36):enemyElasticPulse(t,.36);
  const extension=flex.impulse[0]*(pulse-.66*wind);
  j.Spring.scale.set(1-.45*extension,1+extension,1-.45*extension);
  j.Collar.position.y=LOW+(HIGH-LOW)*high;
  j.Rim.rotation.y=f.flight??f.time*7;
  j.Rim.scale.set(r,1,r);
  j.Pad.position.y=armed?-.15:0;
  j.Lock.position.y=armed?0:-.15;
  j.Pad.scale.setScalar(armed?.5:1);
  j.Lock.scale.setScalar(armed?1:.7);
  j.Arrows.position.y=height*(.65-.35*high);
  for(const side of sides){
    const arrow=j[side+'Arrow'];
    arrow.position.z=width*(.36+.09*(armed?1:wind));
    arrow.rotation.z=high*Math.PI;
  }
}

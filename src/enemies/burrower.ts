import { Box3, Vector3, type Object3D } from 'three';
import type { Enemy, Level } from '../level';
import { TUNING } from '../tuning';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { frame, metal, shell, pad, tool, hazard, type Part, type Joint, type Joints } from './proxy';
import { BEATS, enter } from './tactics';
import type { EnemyAnimationFrame } from './types';

type World=Pick<Level,'playerPos'|'enemyTargetLive'|'projectilePathBlocked'>;
const beat=BEATS.burrower, [width,height]=ENEMY_ROSTER.burrower.size;
const from=new Vector3(),to=new Vector3(),opening=new Box3();
const foot=.085, neck=.48, lid=.26, spike=1-neck-lid, band=.39, cover=.14;
const ring=.343, tooth=.122, drill=.19, count=6, turn=Math.PI*2/count;
const teeth=Array.from({length:count},(_,i)=>({x:Math.sin(i*turn),z:Math.cos(i*turn)}));
const kick=.2*height;

/** Listen for an actual crossing. A still player can bait it close up.
 * On a fresh run include the part of the walk ramp still to come. Ignore
 * warps and do not project far enough to ambush a fast board off camera. */
function approaching(e:Enemy,world:World,dt:number){
  const m=e.mind,p=e.group.position,q=world.playerPos;
  const vx=(q.x-m.origin.x)/dt,vz=(q.z-m.origin.z)/dt;
  const previous=m.velocity.length(),speed=Math.hypot(vx,vz);
  const valid=!m.firstPass&&speed<=40;
  m.firstPass=false;
  m.origin.copy(q);
  m.velocity.set(valid?vx:0,0,valid?vz:0);
  if(m.cooldown>1e-6||!world.enemyTargetLive||Math.abs(q.y-p.y)>.52)return false;
  const x=p.x-q.x,z=p.z-q.z,d=Math.hypot(x,z);
  if(d>1.75){
    if(!valid||speed<.1||d>14||x*vx+z*vz<=0||Math.abs(x*vz-z*vx)>1.35*speed)return false;
    const lead=beat.tremor+beat.erupt+.47;
    const accel=previous>0?Math.min((speed-previous)/dt,TUNING.walkSpeed/Math.max(dt,TUNING.walkRampTime)):0;
    const ramp=accel>0?Math.max(0,Math.min(lead,(TUNING.walkSpeed-speed)/accel)):0;
    if(d>1+speed*lead+accel*ramp*(lead-ramp/2))return false;
  }
  from.copy(p).y+=.33;
  to.copy(q).y+=.33;
  if(world.projectilePathBlocked(from,to)){m.cooldown=.1;return false;}
  return true;
}

export function stepBurrower(e:Enemy,world:World,dt:number){
  const m=e.mind;
  if(dt>0){
    e.stateT+=dt;
    if(e.state==='buried'){
      if(approaching(e,world,dt))enter(e,'tremor');
    }else if(e.state==='tremor'&&e.stateT>=beat.tremor-1e-6)enter(e,'erupt');
    else if(e.state==='erupt'&&e.stateT>=beat.erupt-1e-6)enter(e,'exposed');
    else if(e.state==='exposed'&&e.stateT>=beat.expose-1e-6)enter(e,'sink');
    else if(e.state==='sink'&&e.stateT>=beat.sink-1e-6){
      enter(e,'buried');
      m.firstPass=true;
      m.cooldown=beat.rest;
    }
  }
  m.locked=e.state==='erupt'||e.state==='tremor'&&e.stateT>=beat.tremor-.2-1e-6;
  m.warning=e.state==='tremor'?.2+.8*ease(e.stateT/beat.tremor):0;
  e.meleeKill=e.state==='exposed';
  e.touchHurt=e.meleeKill||e.state==='erupt'&&e.stateT>=.1-1e-6;
  e.spinKill=e.stompKill=e.slamKill=false;
}

/** The housing sits on the deck. Its sleeve covers the low target until
 * it pulls up under the cap. The centre bit and tooth ring have separate
 * strokes and wind in opposite directions. All sockets face local +Y. */
export function buildBurrower(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const shoe=joint('Shoe',j.Root),shaft=joint('Shaft',j.Root);
  part(shoe,'pin',frame,[.96*w,h*foot,.96*w],[0,h*foot/2,0]);
  part(shoe,'pin',metal,[.9*w,.036*h,.9*w],[0,.082*h,0]);
  part(shaft,'pin',frame,[.61*w,h*neck,.61*w],[0,h*neck/2,0]);
  part(shaft,'pin',pad,[2*w*band,(neck-foot)*h,2*w*band],[0,h*(neck+foot)/2,0]);
  const sleeve=joint('Sleeve',j.Root,0,h*neck);
  part(sleeve,'pin',frame,[.85*w,cover*h,.85*w],[0,h*cover/2,0]);
  part(sleeve,'pin',tool,[.88*w,.019*h,.88*w],[0,.01*h,0]);
  const cap=joint('Cap',j.Root,0,h*neck);
  part(cap,'pin',frame,[w,.067*h,w],[0,.0335*h,0]);
  part(cap,'pin',shell,[.945*w,.12*h,.945*w],[0,.119*h,0]);
  part(cap,'pin',hazard,[w,.088*h,w],[0,h*(lid-.044),0]);
  const crown=joint('Crown',j.Root,0,h*(neck+lid));
  const bit=joint('Bit',crown),rim=joint('Teeth',crown);
  part(bit,'tip',hazard,[2*w*drill,h*spike,2*w*drill],[0,h*spike/2,0]);
  for(let i=0;i<count;i++){
    const {x,z}=teeth[i];
    const socket=joint('Tooth'+i,rim,x*w*ring,0,z*w*ring);
    part(socket,'tip',hazard,[2*w*tooth,h*spike*.8,2*w*tooth],[0,h*spike*.4,0]);
  }
}

/** No buried geometry, including in shadows and views from beneath a
 * floating path. The spikes break the surface first, the sleeve follows
 * the piston and the shoe remains planted through the rebound. */
export function poseBurrower(j:Joints,f:EnemyAnimationFrame,mesh:Object3D){
  const t=f.stateTime,rise=f.state==='erupt',down=f.state==='sink',up=f.state==='exposed';
  mesh.visible=rise||down||up;
  if(!mesh.visible)return;
  const {Shoe,Shaft,Cap,Crown,Bit,Teeth,Sleeve}=j;
  const stroke=rise?ease((t-.04)/.14):down?1-ease((t-.08)/.27):1;
  const impact=rise?-enemyElasticPulse(t-.16,beat.erupt-.16):0;
  const retract=up?ease((t-beat.expose+.2)/.2):down?1:0;
  Shaft.scale.y=Math.max(.001,stroke*(1+flex.impulse[0]*(impact-.46*retract)));
  Shoe.scale.y=Math.max(.001,stroke);
  Cap.position.y=height*neck*Shaft.scale.y;
  Cap.scale.y=Math.max(.001,(rise?ease((t-.02)/.1):down?1-ease((t-.13)/.22):1)*
    (1-flex.impulse[1]*impact));
  Crown.position.y=Cap.position.y+height*lid*Cap.scale.y;
  Bit.scale.y=Math.max(.001,rise?ease(t/.089):down?1-ease(t/.15):1);
  Teeth.scale.y=Math.max(.001,(rise?ease((t-.02)/.1):down?1-ease(t/.21):1)*
    (1+flex.impulse[2]*impact));
  const twist=rise?ease(t/.27):down?1-ease(t/.33):1;
  Teeth.rotation.y=turn*(twist+.23*impact-.31*retract);
  Bit.rotation.y=-turn*(twist+.5*impact);
  // A short closing tell leaves the foot strike clear to the last tick.
  const pull=rise?ease((t-beat.erupt+.04)/.12):up?ease((t+.04)/.12):down?1-ease(t/.09):0;
  const lift=pull*(1-.46*retract);
  Sleeve.position.y=height*Shaft.scale.y*(foot+(neck-foot)*lift);
  Sleeve.scale.y=Math.max(.001,Shaft.scale.y*(1-lift)*(neck-foot)/cover);
}

export function fitBurrowerBoxes(e:Enemy){
  const m=e.mind;
  if(!e.touchHurt){
    e.box.makeEmpty();m.contactBox.makeEmpty();m.targetBox.makeEmpty();
    return;
  }
  const {Crown,Bit}=e.visual.joints;
  const top=e.baseY+Crown.position.y+height*spike*Bit.scale.y;
  m.targetBox.max.y+=top-e.box.max.y;
  m.contactBox.max.y=e.box.max.y=top;
}

/** Discard the empty corners of the broad phase. Above the moving rim
 * each tapered point has its own footprint, including between teeth. */
export function touchesBurrower(e:Enemy,hurt:Box3){
  const box=e.mind.contactBox;
  if(!hurt.intersectsBox(box))return false;
  const {Crown,Teeth,Cap}=e.visual.joints,p=e.group.position;
  const x=(hurt.min.x+hurt.max.x)/2-p.x,z=(hurt.min.z+hurt.max.z)/2-p.z;
  const player=(hurt.max.x-hurt.min.x)/2,y=hurt.min.y-p.y-Crown.position.y;
  if(y<=0){
    const r=player+(box.max.x-box.min.x)/2-(hurt.max.y<p.y+Cap.position.y?(.5-band)*width:0);
    return x*x+z*z<=r*r;
  }
  const r=player+width*drill*(1-y/(box.max.y-p.y-Crown.position.y));
  if(x*x+z*z<=r*r)return true;
  const u=y/(height*spike*.8*Teeth.scale.y);
  if(u>1)return false;
  const a=Teeth.rotation.y+e.group.rotation.y,s=Math.sin(a),c=Math.cos(a);
  const reach=player+width*tooth*(1-u);
  for(const point of teeth){
    const dx=x-width*ring*(point.x*c+point.z*s),dz=z-width*ring*(point.z*c-point.x*s);
    if(dx*dx+dz*dz<=reach*reach)return true;
  }
  return false;
}

/** Only the exposed band can take a slide. Preserve the full, padded
 * target for invincibility, independent of the player's counter window. */
export function burrowerOpening(e:Enemy,out:Box3){
  if(!e.meleeKill)return out.makeEmpty();
  const {Shaft,Sleeve}=e.visual.joints,trim=(.5-band)*width;
  out.copy(e.mind.targetBox);
  out.min.x+=trim;out.max.x-=trim;
  out.min.z+=trim;out.max.z-=trim;
  out.min.y+=height*foot*Shaft.scale.y;
  out.max.y+=e.baseY+Sleeve.position.y-e.box.max.y;
  return out;
}

/** Sweep the kicking shin along the translated part of the slide. A
 * previous life, a different deck or the last closed tick grants no reach. */
export function slideHitsBurrower(e:Enemy,feet:Box3,before:Vector3,after:Vector3,
    world:Pick<Level,'projectilePathBlocked'>){
  const box=burrowerOpening(e,opening),p=e.group.position,y=feet.min.y+kick;
  if(y<box.min.y||y>box.max.y)return false;
  const r=(box.max.x-box.min.x+feet.max.x-feet.min.x)/2;
  const x=after.x-p.x,z=after.z-p.z;
  let t=0;
  if(x*x+z*z>r*r){
    if(e.stateT<=0||e.mind.previousBox.isEmpty()||before.distanceToSquared(after)>4)return false;
    const dx=before.x-after.x,dz=before.z-after.z,dy=before.y-after.y;
    const length=dx*dx+dz*dz;
    if(length<1e-12)return false;
    const end=dy>0?(box.max.y-y)/dy:dy<0?(box.min.y-y)/dy:1;
    t=Math.min(1,end,Math.max(0,-(x*dx+z*dz)/length));
    if((x+t*dx)**2+(z+t*dz)**2>r*r)return false;
  }
  from.copy(after).lerp(before,t).y+=kick;
  to.copy(p).y+=kick;
  return !world.projectilePathBlocked(from,to);
}

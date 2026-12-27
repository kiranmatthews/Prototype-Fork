import { frame, metal, pad, hazard, tool, light, type Part, type Joint, type Joints } from './proxy';
import { Box3, Vector3 } from 'three';
import type { Enemy, Level } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { enter, faceYaw, sees } from './tactics';
import type { EnemyAnimationFrame } from './types';

// A straight 9 m/s crossing takes .75 s from ignition to the far rim.
// A player who holds full speed clears with nine simulation ticks to spare.
export const FUSE={trigger:3.75,wind:.9,radius:3,height:1.3,fade:.25} as const;
const {size:[w,h]}=ENEMY_ROSTER.fuse;
const EPS=1e-6, CELL=.24, EYE=.56*h;
const next=new Vector3(), probe=new Vector3(), sweep=new Box3();
type World=Pick<Level,'playerPos'|'enemyTargetLive'|'projectilePathBlocked'|'nearbyFloorY'|'walls'|'crates'>;

/** Survey one short stride at a time. Stop before the outside foot can
 * leave the deck. Check live boxes again on every step between samples. */
function footing(e:Enemy,world:World,along:'x'|'z',distance:number){
  const m=e.mind,p=e.group.position,k=along==='x'?'z':'x';
  m.target.copy(p)[along]+=distance*e.dir;
  if(e.aloft)return true;
  const y=world.nearbyFloorY(m.target.x,m.target.z,p.y);
  if(y===null||Math.abs(p.y-y)>.13)return false;
  m.target.y=y;
  probe.copy(m.target)[along]+=e.dir*w*.51;
  for(let side=-1;side<=1;side++){
    probe[k]=p[k]+w*.34*side;
    const lip=world.nearbyFloorY(probe.x,probe.z,y);
    if(lip===null||Math.abs(lip-y)>.3)return false;
  }
  return true;
}

function patrol(e:Enemy,world:World,dt:number){
  if(e.x0===e.x1||!e.speed)return;
  const k=e.axis??'x',p=e.group.position,m=e.mind;
  const yaw=k==='x'?e.dir*Math.PI/2:e.dir>0?0:Math.PI;
  if(Math.cos(yaw-e.group.rotation.y)<1-EPS){
    faceYaw(e,yaw,dt,6);
    return;
  }
  const left=e.dir>0?e.x1-p[k]:p[k]-e.x0;
  let reverse=left<EPS;
  if(!reverse&&(m.firstPass||Math.abs(m.target[k]-p[k])<EPS)){
    m.firstPass=false;
    reverse=!footing(e,world,k,Math.min(CELL,left));
  }
  if(!reverse){
    const acceleration=e.speed/.13;
    const speed=Math.min(e.speed,Math.abs(m.velocity[k])+acceleration*dt,Math.sqrt(2*acceleration*left));
    m.velocity[k]=speed*e.dir;
    next.copy(p).lerp(m.target,Math.min(1,speed*dt/Math.abs(m.target[k]-p[k])));
    sweep.min.set(next.x-w/2,Math.min(p.y,next.y)+.025,next.z-w/2);
    sweep.max.set(next.x+w/2,Math.max(p.y,next.y)+h,next.z+w/2);
    (e.dir>0?sweep.max:sweep.min)[k]+=.2*w*e.dir;
    for(const wall of world.walls)if(sweep.intersectsBox(wall)){reverse=true;break;}
    for(const crate of world.crates)if(crate.alive&&!crate.pending&&sweep.intersectsBox(crate.box)){reverse=true;break;}
    if(!reverse){
      p.copy(next);
      e.baseY=p.y;
    }
  }
  if(reverse){
    e.dir*=-1;
    m.firstPass=true;
    m.velocity.setScalar(0);
  }
}

/** No touch damage, no tracking after ignition and no reward for waiting.
 * Once the wick runs out only the ground flash survives the first tick. */
export function stepFuse(e:Enemy,world:World,dt:number){
  const m=e.mind,p=e.group.position;
  if(dt>0&&!e.asleep){
    e.stateT+=dt;
    if(e.state==='patrol'){
      if(world.enemyTargetLive&&m.cooldown<=EPS&&p.distanceToSquared(world.playerPos)<=FUSE.trigger**2){
        if(sees(e,world,FUSE.trigger,1.8,EYE)){
          m.target.copy(p);
          m.origin.copy(p).y+=EYE;
          m.velocity.setScalar(0);
          enter(e,'charge');
        }else m.cooldown=.1;
      }
      if(e.state==='patrol')patrol(e,world,dt);
    }else if(e.state==='charge'&&e.stateT>=FUSE.wind-EPS){
      enter(e,'burst');
      e.group.visible=false;
    }else if(e.state==='burst'&&e.stateT>=FUSE.fade-EPS){
      enter(e,'spent');
      e.alive=false;
    }
  }
  m.locked=e.state==='charge';
  m.warning=m.locked?e.stateT/FUSE.wind:0;
  m.radius=e.state==='burst'&&e.stateT===0&&world.enemyTargetLive?FUSE.radius:0;
  e.touchHurt=false;
  e.spinKill=e.stompKill=e.meleeKill=e.slamKill=e.state==='patrol'||m.locked;
}

export function fitFuseBox(e:Enemy){
  const m=e.mind,p=e.group.position;
  if(e.alive&&e.state!=='burst'){
    // Match the travelling pad and preserve the common counter margins.
    const dy=p.y+e.visual.joints.Back.position.y-e.box.max.y;
    e.box.max.y+=dy;
    m.contactBox.max.y+=dy;
    m.targetBox.max.y+=dy;
    return;
  }
  e.box.makeEmpty();
  m.contactBox.makeEmpty();
  m.targetBox.makeEmpty();
  m.previousBox.makeEmpty();
  if(!m.radius)return;
  const box=e.attackBox??=new Box3();
  box.min.set(p.x-m.radius,p.y,p.z-m.radius);
  box.max.set(p.x+m.radius,p.y+FUSE.height,p.z+m.radius);
}

/** The marked circumference measures to the player's centreline. A toe
 * over the rim is safe. Sample cover at contact, after both actors moved. */
export function fuseHits(e:Enemy,player:Box3,world?:Pick<World,'projectilePathBlocked'>,origin?:Vector3){
  const m=e.mind;
  if(!e.alive||!m.radius||!e.attackBox?.intersectsBox(player))return false;
  player.getCenter(probe);
  const dx=probe.x-m.origin.x,dz=probe.z-m.origin.z;
  if(dx*dx+dz*dz>m.radius*m.radius)return false;
  probe.y=Math.max(m.origin.y,player.min.y);
  if(world?.projectilePathBlocked(m.origin,probe))return false;
  origin?.copy(m.origin);
  return true;
}
const length=.68*w;

/** Run the cord in an open channel between two landing rails. Its burning
 * end rides on an independent joint so it never shrinks with the wick. */
export function buildFuse(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const lid=joint('Back',j.Root,0,h);
  part(lid,'pin',metal,[.63*w,.27*h,.64*w],[0,-.27*h,0]);
  part(lid,'box',frame,[.96*w,.16*h,.88*w],[0,-.21*h,0]);
  for(const s of [-1,1]){
    const shoe=joint(s>0?'LeftRail':'RightRail',lid,s*.32*w);
    part(shoe,'box',metal,[.24*w,.15*h,.86*w],[0,-.11*h,0]);
    part(shoe,'box',pad,[.24*w,.05*h,.86*w],[0,-.025*h,0]);
    part(lid,'box',hazard,[.018*w,.10*h,.75*w],[s*.48*w,-.21*h,0]);
  }
  const seat=joint('Igniter',lid,0,-.084*h,length*.5);
  part(seat,'pin',metal,[.21*w,.1*w,.16*h],[0,0,0],Math.PI/2);
  const wick=joint('Wick',seat);
  part(wick,'pin',tool,[.13*w,length,.13*h],[0,0,-length/2],Math.PI/2);
  const ember=joint('Ember',seat,0,0,-length);
  part(ember,'round',light,[.2*w,.15*h,.19*w],[0,0,0]);
  for(const s of [-1,1]){
    part(wick,'box',tool,[.026*w,.074*h,length],[s*.492*w,-.126*h,-length/2]);
    part(ember,'box',light,[.033*w,.11*h,.05*w],[s*.493*w,-.126*h,0]);
  }
}

export function poseFuse(j:Joints,f:EnemyAnimationFrame){
  const live=f.state==='charge', u=live?Math.min(1,Math.max(0,f.warning??f.stateTime/FUSE.wind)):0;
  const plant=live?enemyElasticPulse(f.stateTime,.34):0;
  const squeeze=ease((u-.64)/.36);
  const pulse=live?Math.sin(2*Math.PI*(2*u+3*u*u)):0;
  const stretch=flex.impulse[0]*(.68*plant-.64*squeeze+.18*pulse);
  j.Pelvis.position.y+=h*flex.impulse[3]*(.36*plant-.23*squeeze);
  j.Chest.scale.set(1-.45*stretch,1+stretch,1-.45*stretch);
  j.Spine.rotation.x+=.33*u;
  j.Neck.rotation.x+=.34*u+.12*plant;
  j.Head.rotation.x+=.08*pulse;
  j.Back.position.y=h*(1+.33*flex.impulse[4]*plant-.065*u-.079*squeeze+.012*pulse);
  const slide=.32+.055*ease(u/.18)-.02*squeeze;
  j.LeftRail.position.x=slide*w;
  j.RightRail.position.x=-slide*w;
  const lengthLeft=live?Math.max(.001,1-u):f.state==='patrol'?1:.001;
  j.Wick.scale.z=lengthLeft;
  j.Ember.position.z=-length*lengthLeft;
  j.Ember.scale.setScalar(live?1:.001);
  j.Ember.scale.z*=1+.32*pulse;
}

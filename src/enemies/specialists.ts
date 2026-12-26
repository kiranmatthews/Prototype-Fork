import * as THREE from 'three';
import type {Enemy, Level} from '../level';
import {ease} from './motion';
import {enter, faceYaw, withinPost} from './tactics';

const {clamp} = THREE.MathUtils;
const target = new THREE.Vector3(), origin = new THREE.Vector3(), step = new THREE.Vector3();
const distance = (a: THREE.Vector3, b: THREE.Vector3) => Math.hypot(a.x-b.x,a.z-b.z);

export const FIN = {warning:.71, rush:.6, recovery:.73, rearm:1.18, reach:6.2};

type World = Pick<Level,'playerPos'|'nearbyFloorY'|'projectilePathBlocked'|'swimmingSurfaceAt'>;

/** Traverse two lobes of a figure eight. Tangent length, not the phase,
 * sets the swim speed. After a rush the fish swims back to its departure
 * point, so neither a turn nor a miss can teleport it across the pool. */
export function stepSkimmer(e:Enemy, world:World, dt:number):void {
  const p=e.group.position, home=e.homePosition!, m=e.mind, player=world.playerPos;
  const previous=e.state;
  if(m.firstPass) m.hoverFrom=-.12;
  const r=(e.x1-e.x0)*.5, along=e.axis??'x', across=along==='x'?'z':'x';
  e.stateT+=dt;
  if(e.state==='swim'){
    const a=m.pathPhase;
    const pace=Math.hypot(Math.cos(a),.86*Math.cos(2*a));
    const next=r>0?(a+m.pathDirection*dt*e.speed/(r*pace))%(2*Math.PI):0;
    const x=home[along]+r*Math.sin(next), z=home[across]+r*.43*Math.sin(2*next);
    let up=world.swimmingSurfaceAt(along==='x'?x:z,along==='x'?z:x);
    // An irregular pool may clip a lobe. Retrace the curve at that bank
    // instead of carrying a live contact onto the dry walkway.
    if(up===null && world.swimmingSurfaceAt(home.x,home.z)!==null){
      m.pathDirection*=-1;
      up=e.baseY;
    }else{
      m.pathPhase=next;
      p[along]=x;
      p[across]=z;
      e.baseY=up??home.y;
    }
    const q=m.pathPhase;
    step[along]=m.pathDirection*Math.cos(q);
    step[across]=m.pathDirection*.86*Math.cos(2*q);
    const yaw=Math.atan2(step.x,step.z);
    if (m.firstPass) { e.group.rotation.y=yaw; m.firstPass=false; }
    else faceYaw(e,yaw,dt,7);
    if(dt && !m.cooldown && e.speed>0 && e.stateT>.65 && distance(player,p)<7.5 &&
       Math.abs(player.y-e.baseY)<2.6 && distance(player,p)>.85){
      // Use sight over the surface. Swim roots can be well below it.
      origin.copy(p).y=e.baseY+.28;
      target.copy(player).y=e.baseY+.28;
      if(!world.projectilePathBlocked(origin,target)){
        target.addScaledVector(m.playerVelocity,.34);
        withinPost(e,target,r);
        target.sub(origin).clampLength(0,FIN.reach).add(origin);
        if(up!==null){
          // Stay in a real pool, including a bank curving across the rush.
          for(let i=1;i<=8;i++){
            step.lerpVectors(origin,target,i/8);
            const water=world.swimmingSurfaceAt(step.x,step.z);
            if(water===null||Math.abs(water-e.baseY)>.48){
              target.lerp(origin,1-(i-1)/8);
              break;
            }
          }
        }
        if(distance(p,target)>.8 && !world.projectilePathBlocked(origin,target)){
          m.origin.copy(p).y=e.baseY;
          m.target.copy(target).y=e.baseY;
          enter(e,'flare');
        }else m.cooldown=.25;
      }else m.cooldown=.2;
    }
  }else if(e.state==='flare'){
    faceYaw(e,Math.atan2(m.target.x-p.x,m.target.z-p.z),dt,8);
    m.warning=ease(e.stateT/FIN.warning);
    if(e.stateT>=FIN.warning)enter(e,'rush');
  }else if(e.state==='rush'){
    const u=Math.min(1,e.stateT/FIN.rush);
    p.lerpVectors(m.origin,m.target,ease(u));
    if(u>=1)enter(e,'recover');
  }else if(e.state==='recover'){
    faceYaw(e,Math.atan2(m.origin.x-p.x,m.origin.z-p.z),dt,5.5);
    if(e.stateT>=FIN.recovery) enter(e,'return');
  }else if(e.state==='return'){
    const d=distance(p,m.origin), stride=e.speed*dt;
    if(d<=stride+.001){p.copy(m.origin);m.cooldown=FIN.rearm;enter(e,'swim');}
    else p.lerp(m.origin,stride/d);
  }
  if(previous!==e.state)m.hoverFrom=p.y-e.baseY;
  p.y=e.baseY+finLift(e.state,e.stateT,m.hoverFrom);
  e.touchHurt=e.state!=='recover'&&e.state!=='return';
  e.stompKill=e.meleeKill=false;
  e.spinKill=true;
}

export function finLift(state:string,t:number,from=-.12):number{
  if(state==='flare')return THREE.MathUtils.lerp(from,.14,ease(t/FIN.warning));
  if(state==='rush')return .14+.22*Math.sin(Math.PI*clamp(t/FIN.rush,0,1));
  if(state==='recover')return .14-.37*ease(t/FIN.recovery);
  if(state==='return')return -.23;
  return THREE.MathUtils.lerp(from,-.12,ease(t/.36))+.075*Math.sin(t*4.15);
}

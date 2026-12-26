import * as THREE from 'three';
import type {Enemy, Level} from '../level';
import {ease} from './motion';
import {enter, faceYaw, sees, withinPost} from './tactics';

const {clamp} = THREE.MathUtils;
const target = new THREE.Vector3(), origin = new THREE.Vector3(), step = new THREE.Vector3();
const heading = new THREE.Vector3();
const distance = (a: THREE.Vector3, b: THREE.Vector3) => Math.hypot(a.x-b.x,a.z-b.z);

export const FIN = {warning:.71, rush:.6, recovery:.73, rearm:1.18, reach:6.2};
export const SHADE = {stir:.54, alert:11, hold:.25, flight:1.1};
export const IDOL = {reach:17, acquire:.64, windup:.88, lock:.52, recoil:.23, rest:1.45,
  stun:2.65, outbound:8.5, inbound:18, eye:1.35, mouth:.87, tip:1.17};

type World = Pick<Level,'playerPos'|'playerFacing'|'nearbyFloorY'|'projectilePathBlocked'|'swimmingSurfaceAt'>;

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
  e.stompKill=e.state!=='rush';
  e.spinKill=e.meleeKill=true;
}

export function finLift(state:string,t:number,from=-.12):number{
  if(state==='flare')return THREE.MathUtils.lerp(from,.14,ease(t/FIN.warning));
  if(state==='rush')return .14+.22*Math.sin(Math.PI*clamp(t/FIN.rush,0,1));
  if(state==='recover')return .14-.37*ease(t/FIN.recovery);
  if(state==='return')return -.23;
  return THREE.MathUtils.lerp(from,-.12,ease(t/.36))+.075*Math.sin(t*4.15);
}

/** Face it and its motor locks immediately. Read the character's bearing
 * (never camera yaw, spin animation, or a live input from another viewport).
 * Two sight thresholds keep a small turn at the boundary from chattering. */
export function stepShade(e:Enemy, world:World, dt:number):void {
  const p=e.group.position, home=e.homePosition!, m=e.mind, player=world.playerPos;
  const d=distance(player,p), atHome=distance(home,p)<.08;
  const previous=e.state;
  const dot=((p.x-player.x)*world.playerFacing.x+(p.z-player.z)*world.playerFacing.z)/Math.max(d,.001);
  const watched=dot>(e.state==='frozen'?.20:.42);
  const inRange=d<SHADE.alert && distance(home,player)<(e.x1-e.x0)*.5+4;
  const visible=inRange && sees(e,world,SHADE.alert,3.15,0);
  e.stateT+=dt;
  if(dt){
    if(visible){
      m.lost=0;
      if(watched){
        if(e.state!=='frozen')enter(e,'frozen');
      }else if(e.state==='roost'||e.state==='return'||e.state==='frozen'&&e.stateT>=SHADE.hold){
        enter(e,'stir');
      }
    }else{
      m.lost+=dt;
      if(m.lost>.36 && e.state!=='return' && e.state!=='roost')enter(e,'return');
    }
    if(e.state==='stir'){
      m.warning=ease(e.stateT/SHADE.stir);
      if(visible&&!watched&&e.stateT>=SHADE.stir)enter(e,'follow');
    }
    if(e.state==='return'&&atHome){p.x=home.x;p.z=home.z;enter(e,'roost');}
    const chasing=e.state==='follow'&&visible, returning=e.state==='return';
    if(e.state!=='frozen'&&(visible||returning)){
      target.copy(returning?home:player);
      if(distance(target,p)>.04)faceYaw(e,Math.atan2(target.x-p.x,target.z-p.z),dt,9);
      if((chasing||returning)&&e.speed){
        const speed=returning?e.speed*.64:e.speed*(.35+.65*ease(e.stateT/.34));
        step.subVectors(target,p).setY(0).clampLength(0,speed*dt).add(p);
        withinPost(e,step);
        origin.copy(p).y+=.28;
        target.copy(step).y=origin.y;
        target.addScaledVector(heading.subVectors(step,p).setY(0).normalize(),.54);
        if(!world.projectilePathBlocked(origin,target)){
          p.x=step.x; p.z=step.z;
        }else if(returning)enter(e,'roost');
      }
    }
  }
  if (previous!==e.state) m.hoverFrom=p.y-e.baseY;
  p.y=e.baseY+shadeLift(e.state,e.stateT,m.hoverFrom);
  e.stompKill=e.state==='frozen';
  e.spinKill=e.meleeKill=true;
  e.touchHurt=e.state==='follow';
}

export function shadeLift(state:string, t:number, from=state==='stir'?.61:SHADE.flight):number {
  // The player can turn at any height, even during the last inch of a dive.
  if(state==='frozen')return THREE.MathUtils.lerp(from,.61,ease(t/.2));
  if(state==='stir')return THREE.MathUtils.lerp(from,SHADE.flight,ease(t/SHADE.stir));
  if(state==='follow')return SHADE.flight-.56*ease(t/.4);
  return THREE.MathUtils.lerp(from,SHADE.flight+.085*Math.sin(t*3),ease(t/.22));
}

/** The idol has two stages. The first hit must be its own ringed ember.
 * A landed return creates one unshielded opening. A missed shot may not
 * leave it permanently exposed, and a second shot cannot enter the lane
 * until the first one has retired. */
export function stepKeeper(e:Enemy,world:World,dt:number):boolean {
  const p=e.group.position,m=e.mind,player=world.playerPos;
  let fire=false;
  e.stateT+=dt;
  if(e.state==='watch'||e.state==='charge'){
    const see=distance(p,player)<IDOL.reach&&sees(e,world,IDOL.reach,3.5,IDOL.eye);
    if(!m.locked&&see){
      m.target.copy(player).y+=.73;
      faceYaw(e,Math.atan2(player.x-p.x,player.z-p.z),dt,8);
    }
    // Acquire only counts time with a clear lane. A player emerging from
    // behind a box gets the same warning as one present on the first tick.
    if(e.state==='watch'&&!see)e.stateT=0;
    if(e.state==='watch'&&dt&&see&&e.stateT>=IDOL.acquire)enter(e,'charge');
    else if(e.state==='charge'){
      if(!m.locked&&!see)enter(e,'watch');
      else {
        m.locked=e.stateT>=IDOL.lock;
        m.warning=ease(e.stateT/IDOL.windup);
        if(e.stateT>=IDOL.windup){enter(e,'fire');fire=true;}
      }
    }
  }else if(e.state==='fire'&&e.stateT>=IDOL.recoil)enter(e,'flight');
  else if(e.state==='stunned'&&e.stateT>=IDOL.stun)enter(e,'recover');
  else if(e.state==='recover'&&e.stateT>=IDOL.rest)enter(e,'watch');
  syncKeeperGuard(e);
  return fire;
}

/** Shot collisions can happen after the actor step. Change the armour and
 * the state on the same tick, even on a blocked shot or a point-blank hit. */
export function syncKeeperGuard(e:Enemy):void {
  if(e.state==='recover'||e.state==='watch')e.mind.locked=false;
  e.touchHurt=e.state!=='stunned'&&e.state!=='recover';
  e.spinRecoil=e.state!=='stunned';
  e.stompKill=e.spinKill=e.meleeKill=e.state==='stunned';
}

export function idolMouth(e:Enemy,out:THREE.Vector3):THREE.Vector3 {
  if(e.visual.getMuzzlePosition(out))return out;
  return out.set(0,IDOL.mouth,IDOL.tip).applyQuaternion(e.group.quaternion).add(e.group.position);
}

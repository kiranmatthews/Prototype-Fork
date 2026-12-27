import * as T from 'three';
import type { Enemy, Level } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { frame, shell, metal, pad, hazard, tool, light, type Joints, type Joint, type Part } from './proxy';
import { enter } from './tactics';
import type { EnemyAnimationFrame } from './types';

type World=Pick<Level,'playerPos'|'enemyTargetLive'|'projectilePathBlocked'|'enemyMuzzle'>;
const {clamp}=T.MathUtils;
// Preserve the effective fixed-step beats, including the authored rounds
// in Pier Pressure. The last fourteen ticks of the tell are a true hold.
export const DIRECT={lock:20/60,charge:34/60,slot:15/60,kick:10/60,pivot:.61} as const;
const {lock:LOCK,charge:CHARGE,slot:SLOT,kick:KICK,pivot:PIVOT}=DIRECT;
const TRACK=78/60, RANGE=32, HEIGHT=10, EPS=1e-6;
// A metre of barrel and at least 4.8 m of clear approach. At 10.5 m/s
// a stationary player has over .6 s from lock to first possible contact.
const MIN=5.8, CLEARANCE=4.8;
const pivot=new T.Vector3(), aim=new T.Vector3(), delta=new T.Vector3();

function cancel(e:Enemy,dt:number){
  const m=e.mind;
  m.blades=Math.max(0,e.stateT-dt);
  m.warning=0;
  m.locked=false;
  enter(e,'cooldown');
}

/** Test the release pose even if the previous slot was obstructed. Only
 * the successful pose reaches the audio driver and starts a recoil. */
function release(e:Enemy,world:World):boolean {
  const m=e.mind, state=e.state, t=e.stateT;
  enter(e,'fire');
  m.volley++;
  const muzzle=world.enemyMuzzle(e);
  const depth=delta.subVectors(m.target,muzzle).dot(m.velocity);
  const valid=depth>=CLEARANCE && depth<RANGE && Math.abs(delta.y)<HEIGHT &&
    delta.addScaledVector(m.velocity,-depth).lengthSq()<EPS*EPS &&
    delta.subVectors(aim,muzzle).lengthSq()>=CLEARANCE**2 &&
    delta.x*m.velocity.x+delta.z*m.velocity.z>EPS &&
    !world.projectilePathBlocked(pivot,muzzle) && !world.projectilePathBlocked(muzzle,m.target);
  if(!valid){
    e.state=state;
    e.stateT=t;
    m.volley--;
    return false;
  }
  m.origin.copy(muzzle);
  return true;
}

/** Direct and burst share one physical line from trunnion to target.
 * pathPhase counts scheduled slots, volley counts real discharges, and
 * stateT in fire is always the age of the last real shot. */
export function stepSentry(e:Enemy,world:World,dt:number,canAim=true):boolean {
  const m=e.mind, p=e.group.position, burst=e.kind==='burst';
  if(dt<=0){
    if(e.state==='charge')m.warning=ease(e.stateT/CHARGE);
    return false;
  }
  e.stateT+=dt;
  if(e.roundT!==undefined)e.roundT+=dt;
  if(e.state==='cooldown'){
    if(e.stateT>=(burst?74/60:42/60)-EPS){
      m.volley=m.pathPhase=m.blades=0;
      enter(e,'track');
    }
    return false;
  }
  pivot.copy(p).y+=PIVOT*ENEMY_ROSTER[e.kind].size[1];
  aim.copy(world.playerPos).y+=.7;
  const dx=aim.x-p.x, dz=aim.z-p.z, dy=aim.y-pivot.y, d=Math.hypot(dx,dz);
  const close=!canAim||!world.enemyTargetLive||d<.01||aim.distanceToSquared(pivot)<MIN**2;
  if(e.state==='fire'){
    m.lost+=dt;
    if(burst && m.pathPhase<3){
      // A rush past the post spends the rest of the volley. Cover only
      // spends the current slot. Neither banks a shot for the next tick.
      if(close||dx*m.velocity.x+dz*m.velocity.z<=0)m.spent=true;
      if(m.lost<SLOT-EPS)return false;
      m.pathPhase++;
      m.lost=0;
      return !m.spent&&release(e,world);
    }
    if(m.lost>=KICK-EPS){
      m.locked=false;
      enter(e,'cooldown');
    }
    return false;
  }
  const charging=e.state==='charge';
  if(close || (!m.locked && (Math.abs(dy)>=HEIGHT+1 || d>RANGE+1))){
    if(charging)cancel(e,dt);
    return false;
  }
  if(!m.locked){
    const yaw=Math.atan2(dx,dz)-e.body.rotation.y;
    const turn=Math.atan2(Math.sin(yaw),Math.cos(yaw)), pitch=Math.atan2(dy,d)-m.pitch;
    e.body.rotation.y+=clamp(turn,-12*dt,12*dt);
    m.pitch+=clamp(pitch,-6*dt,6*dt);
    m.target.copy(aim);
    m.origin.copy(pivot);
    m.velocity.subVectors(aim,pivot).normalize();
    if(!charging){
      const ready=e.cycle&&e.roundT!==undefined?e.roundT>e.cycle-CHARGE-.5/60:e.stateT>=TRACK-EPS;
      if(!ready||m.cooldown>EPS)return false;
      if(world.projectilePathBlocked(pivot,aim)){m.cooldown=.08;return false;}
      enter(e,'charge');
      return false;
    }
    if(e.stateT>=LOCK-EPS){
      // A discontinuous target cannot pull the barrel across the whole
      // stage on the commitment frame.
      if(Math.abs(turn)>12*dt+EPS||Math.abs(pitch)>6*dt+EPS||world.projectilePathBlocked(pivot,aim)){
        cancel(e,dt);
        return false;
      }
      m.locked=true;
    }
  }
  if(e.stateT<CHARGE-EPS){
    m.warning=ease(e.stateT/CHARGE);
    return false;
  }
  m.pathPhase=1;
  if(!release(e,world)){
    m.pathPhase=0;
    cancel(e,dt);
    return false;
  }
  m.lost=0;
  m.spent=false;
  if(e.roundT!==undefined)e.roundT=0;
  return true;
}

const REST=.62, DRAW=.45, RELEASE=.745;
const sights=['TopSight','LeftSight','BottomSight','RightSight'] as const;

/** A single telescopic barrel. Four radial sight blades turn from a
 * diagonal to a cross at lock. The landing pad is fixed to the yoke. */
export function buildSentry(j:Joints,part:Part,w:number,h:number,joint:Joint){
  part(j.Root,'pin',frame,[w,.16*h,w],[0,.08*h,0]);
  const yaw=joint('Turntable',j.Root,0,.2*h);
  part(yaw,'pin',metal,[.82*w,.095*h,.82*w]);
  part(yaw,'pin',frame,[.76*w,.17*h,.76*w],[0,.09*h,0]);
  const cap=joint('Pad',yaw,0,.8*h);
  part(cap,'pin',frame,[.94*w,.085*h,.86*w],[0,-.0925*h,0]);
  part(cap,'pin',pad,[.83*w,.05*h,.76*w],[0,-.025*h,0]);
  for(const sign of [-1,1]){
    const side=joint(sign>0?'LeftYoke':'RightYoke',yaw,.355*sign*w,.37*h,0);
    part(side,'box',shell,[.22*w,.64*h,.47*w]);
    part(side,'round',frame,[.26*w,.29*h,.35*w],[.015*sign*w,.04*h,0]);
    part(side,'box',tool,[.14*w,.08*h,.045*w],[0,.04*h,.235*w]);
  }
  const mount=joint('Trunnion',yaw,0,(PIVOT-.2)*h);
  part(mount,'round',shell,[.64*w,.54*h,.68*w]);
  part(mount,'pin',metal,[.53*w,.33*w,.53*w],[0,0,.18*w],Math.PI/2);
  const barrel=joint('Barrel',mount);
  part(barrel,'pin',frame,[.405*w,REST*w,.405*w],[0,0,.5*REST*w],Math.PI/2);
  const muzzle=joint('Muzzle',barrel,0,0,REST*w);
  part(muzzle,'pin',tool,[.54*w,.14*w,.54*w],[0,0,-.092*w],Math.PI/2);
  part(muzzle,'pin',frame,[.46*w,.05*w,.46*w],[0,0,-.045*w],Math.PI/2);
  part(muzzle,'pin',hazard,[.38*w,.03*w,.38*w],[0,0,-.03*w],Math.PI/2);
  part(joint('Lens',muzzle),'pin',light,[.24*w,.024*w,.24*w],[0,0,-.012*w],Math.PI/2);
  const collar=joint('Collar',muzzle);
  collar.rotation.z=Math.PI*.25;
  for(let i=0;i<4;i++){
    const angle=i*Math.PI/2;
    const blade=joint(sights[i],collar,.185*w*Math.sin(angle),.185*w*Math.cos(angle));
    blade.rotation.z=-angle;
    part(blade,'box',frame,[.105*w,.17*w,.12*w],[0,.085*w,-.062*w]);
    part(blade,'box',tool,[.084*w,.14*w,.036*w],[0,.09*w,-.014*w]);
    part(blade,'box',light,[.06*w,.045*w,.044*w],[0,.0225*w,-.016*w]);
  }
}

export function poseSentry(j:Joints,f:EnemyAnimationFrame){
  const t=f.stateTime, fire=f.state==='fire', abort=f.state==='cooldown'&&!f.volley;
  const wind=fire?CHARGE:abort?f.blades??0:f.state==='charge'?t:0;
  const hold=fire?1-ease(t/.12):abort?1-ease(t/.24):1;
  const draw=ease(wind/LOCK)*hold, shove=ease((wind-CHARGE+.13)/.13)*hold;
  const kick=fire?enemyElasticPulse(t,KICK):0, [w]=ENEMY_ROSTER.sentry.size;
  const reach=REST+(DRAW-REST)*draw+(RELEASE-DRAW)*shove+.15*kick;
  const strain=flex.impulse[2]*(draw-shove-kick);
  j.Trunnion.rotation.x=-(f.aimPitch??0);
  j.Barrel.scale.set(1+.5*strain,1+.5*strain,reach/REST);
  j.Muzzle.scale.setScalar(1).divide(j.Barrel.scale);
  j.Lens.scale.setScalar(.24+.48*draw+.56*shove+.15*kick);
  j.Collar.rotation.z=Math.PI*.25*(1-draw);
  const r=w*(.185-.111*draw+.154*shove-.022*kick);
  j.TopSight.position.y=r;
  j.LeftSight.position.x=r;
  j.BottomSight.position.y=-r;
  j.RightSight.position.x=-r;
  const squeeze=flex.impulse[0]*(.68*draw-kick);
  j.LeftYoke.scale.z=j.RightYoke.scale.z=1+squeeze;
  j.LeftYoke.scale.x=j.RightYoke.scale.x=1-.48*squeeze;
}

import * as T from 'three';
import type { Enemy, Level } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { enemyFacing, shortestTurn } from './direction';
import { LASER, laserHasSight, laserVisible, traceLaser } from './laser';
import { orbPathBlocked } from './orbPath';
import { frame, shell, metal, pad, hazard, tool, light, type Joints, type Joint, type Part } from './proxy';
import { enter, PlayerApproach } from './tactics';
import { fireReach, GUN } from './ranges';
import type { EnemyAnimationFrame } from './types';

type World=Pick<Level,'playerPos'|'enemyTargetLive'|'projectilePathBlocked'|'enemyMuzzle'|'walls'|'crates'|'groundMeshes'>
  & Partial<Pick<Level,'enemyTargetBoard'|'enemyTargetGrounded'|'enemyBoardVelocity'>>;
const {clamp}=T.MathUtils;
const {lock:LOCK,pivot:PIVOT,tracking:TRACK,charge:CHARGE,inner:MIN}=GUN;
// Direct fire keeps the fixed-step beats in Pier Pressure. Its orb's
// travel supplies the rest of the dodge window after the 14-tick hold.
const KICK=10/60, HEIGHT=11, EPS=1e-6, CLEARANCE=4.8, SLEW=12, TILT=6;
const pivot=new T.Vector3(), aim=new T.Vector3(), delta=new T.Vector3();
const approach=new PlayerApproach(), travel=new T.Vector3();

/** A fresh unphased post can spend its entire tracking interval watching
 * a runner get inside the barrel. Begin the first tell when the approach
 * would reach the inner ring within one charge plus one tracking beat.
 * This only advances the start. The tell and the locked hold stay whole. */
function ready(e:Enemy,world:World,charge:number):boolean {
  if(e.cycle&&e.roundT!==undefined)return e.roundT>e.cycle-charge-.5/60;
  if(e.stateT>=TRACK-EPS)return true;
  if(!e.mind.firstPass||e.headStart!==undefined)return false;
  const v=travel.copy(approach.read(e,world));
  // The first sample on wake has no displacement. Remove its weight
  // so a full-speed runner is recognised on the next observation.
  if(!world.enemyTargetBoard&&e.mind.velocityWeight)v.divideScalar(e.mind.velocityWeight);
  const speedSq=v.lengthSq();
  if(speedSq<EPS)return false;
  const nearest=-delta.subVectors(aim,pivot).dot(v)/speedSq;
  if(nearest<=0)return false;
  const t=Math.min(nearest,approach.leadTime(charge+LOCK));
  return delta.addScaledVector(v,t).lengthSq()<MIN*MIN;
}

function cancel(e:Enemy,dt:number){
  const m=e.mind;
  m.blades=Math.max(0,e.stateT-dt);
  m.warning=m.pathPhase=0;
  m.locked=false;
  enter(e,'cooldown');
}

function levelBarrel(e:Enemy,dt:number){
  const m=e.mind;
  m.pitch+=clamp(-m.pitch,-TILT*dt,TILT*dt);
}

/** Check the actual release pose on both sides of the socket. Obstructed
 * shots return to rest without firing, recoiling or making a sound. */
function release(e:Enemy,world:World):boolean {
  const m=e.mind, t=e.stateT;
  enter(e,'fire');
  const muzzle=world.enemyMuzzle(e);
  const depth=delta.subVectors(m.target,muzzle).dot(m.velocity);
  const valid=depth>=CLEARANCE &&
    delta.addScaledVector(m.velocity,-depth).lengthSq()<EPS*EPS &&
    delta.subVectors(aim,muzzle).lengthSq()>=CLEARANCE**2 &&
    delta.x*m.velocity.x+delta.z*m.velocity.z>EPS &&
    !orbPathBlocked(world,pivot,muzzle) && !orbPathBlocked(world,muzzle,m.target);
  if(!valid){
    e.stateT=t;
    return false;
  }
  m.origin.copy(muzzle);
  return true;
}

/** Both posts have a limited slew rate and freeze the barrel at lock.
 * Only a direct-fire release asks the level to spawn a projectile. */
export function stepSentry(e:Enemy,world:World,dt:number,canAim=true,rearReach=Infinity):boolean {
  const m=e.mind, p=e.group.position, laser=e.kind==='burst';
  const charge=laser?LASER.charge:CHARGE, facing=enemyFacing(e);
  e.group.rotation.y=facing.yaw;
  if(dt<=0){
    if(e.state==='charge')m.warning=ease(e.stateT/charge);
    return false;
  }
  e.stateT+=dt;
  if(e.roundT!==undefined)e.roundT+=dt;
  if(e.state==='cooldown'){
    // Let the barrel finish its return stroke before restoring the lid.
    if(e.stateT>=.30)levelBarrel(e,dt);
    if(e.stateT>=(laser?LASER.rest:42/60)-EPS){
      m.volley=m.pathPhase=m.blades=0;
      enter(e,'track');
    }
    return false;
  }
  if(e.state==='fire'){
    if(e.stateT>=(laser?LASER.live:KICK)-EPS||!world.enemyTargetLive){
      m.locked=false;
      enter(e,'cooldown');
    }else if(laser)traceLaser(e,world,m.pathPhase);
    return false;
  }
  pivot.copy(p).y+=PIVOT*ENEMY_ROSTER[e.kind].size[1];
  aim.copy(world.playerPos).y+=.7;
  const dx=aim.x-p.x, dz=aim.z-p.z, dy=aim.y-pivot.y, d=Math.hypot(dx,dz);
  const charging=e.state==='charge', depth=aim.distanceTo(pivot), reach=fireReach(e.kind,e.fireRange);
  const behind=!e.omni&&(aim[facing.forward]-p[facing.forward])*facing.sign<=0;
  const close=!canAim||!world.enemyTargetLive||d<.01||depth<MIN;
  // At a 1:2 downslope the drawn lens just clears the plinth. The lid
  // can retract for a steeper 2:1 climb on the high ladders.
  const steep=2*dy < -d || dy > 2*d;
  if(close||!m.locked&&(behind||steep||Math.abs(dy)>=HEIGHT||depth>reach)){
    if(charging)cancel(e,dt);
    else {
      if(!e.omni)e.body.rotation.y+=clamp(-e.body.rotation.y,-SLEW*dt,SLEW*dt);
      levelBarrel(e,dt);
    }
    return false;
  }
  const tracking=!m.locked;
  let aligned=false;
  if(tracking){
    if(m.cooldown>EPS){levelBarrel(e,dt);return false;}
    const starts=!charging&&ready(e,world,charge);
    // A disappearing sightline must cost the lock. Otherwise a screen
    // can hide all but the last tick of a charge and still let it fire.
    const blocked=laser
      ? world.projectilePathBlocked(pivot,aim)||starts&&!laserHasSight(e,world,pivot,aim)
      : orbPathBlocked(world,pivot,aim);
    if(blocked){
      if(charging)cancel(e,dt);
      else m.cooldown=.08;
      return false;
    }
    const turn=shortestTurn(Math.atan2(dx,dz)-facing.yaw-e.body.rotation.y);
    const pitch=Math.atan2(dy,d)-m.pitch;
    aligned=Math.abs(turn)<=SLEW*dt+EPS&&Math.abs(pitch)<=TILT*dt+EPS;
    e.body.rotation.y+=clamp(turn,-SLEW*dt,SLEW*dt);
    m.pitch+=clamp(pitch,-TILT*dt,TILT*dt);
    const bore=facing.yaw+e.body.rotation.y;
    m.velocity.set(Math.sin(bore)*Math.cos(m.pitch),Math.sin(m.pitch),Math.cos(bore)*Math.cos(m.pitch));
    m.target.copy(aim);
    m.origin.copy(pivot);
    if(!charging){
      if(!starts)return false;
      m.firstPass=false;
      enter(e,'charge');
    }else if(e.stateT>=LOCK-EPS){
      // Reject a discontinuous target instead of snapping to it.
      if(!aligned){
        cancel(e,dt);
        return false;
      }
      m.locked=true;
    }
  }else if(!laser&&e.stateT<charge-EPS&&orbPathBlocked(world,pivot,m.target)){
    cancel(e,dt);
    return false;
  }
  if(laser){
    const limit=m.velocity.z<0?Math.min(reach,-rearReach/m.velocity.z):reach;
    traceLaser(e,world,tracking?limit:m.pathPhase);
    if(tracking&&aligned&&m.pathPhase<depth-EPS){
      cancel(e,dt);
      return false;
    }
  }
  if(e.stateT<charge-EPS){
    m.warning=ease(e.stateT/charge);
    return false;
  }
  if(laser){
    if(!laserVisible(e)){cancel(e,dt);return false;}
    enter(e,'fire');
  }else if(!release(e,world)){
    cancel(e,dt);
    return false;
  }
  m.volley=1;
  if(e.roundT!==undefined)e.roundT=0;
  return !laser;
}

const LID={
  sentry:{centre:0,    rim:[.94,.085,.86], face:[.83,.05,.76]},
  burst: {centre:-.12, rim:[.92,.088,.65], face:[.84,.055,.61]},
} as const;

/** The full-circle variant exposes a striped bearing around the entire
 * pedestal. On directional posts it sits inside the dark housing. */
export function buildTurretBase(j:Joints,part:Part,w:number,h:number,joint:Joint,kind:keyof typeof LID){
  part(j.Root,'pin',frame,[w,.16*h,w],[0,.08*h,0]);
  const ring=joint('Azimuth',j.Root,0,.083*h);
  for(let i=0;i<12;i++){
    const a=(i+.5)*Math.PI/6;
    const stripe=joint('Marker'+i,ring,.481*w*Math.sin(a),0,.481*w*Math.cos(a));
    stripe.rotation.y=a;
    part(stripe,'box',tool,[.18*w,.078*h,.05*w]);
    part(stripe,'box',light,[.054*w,.078*h,.055*w]);
  }
  const yaw=joint('Turntable',j.Root,0,.2*h);
  part(yaw,'pin',metal,[.82*w,.095*h,.82*w]);
  part(yaw,'pin',frame,[.76*w,.17*h,.76*w],[0,.09*h,0]);
  const {centre,rim,face}=LID[kind];
  const cap=joint('Pad',yaw,0,.8*h,centre*w);
  part(cap,'pin',frame,[rim[0]*w,rim[1]*h,rim[2]*w],[0,-(.05+rim[1]/2)*h,0]);
  part(cap,'pin',pad,[face[0]*w,face[1]*h,face[2]*w],[0,-face[1]*h/2,0]);
  return yaw;
}

export function poseTurretBase(j:Joints,f:EnemyAnimationFrame,kind:keyof typeof LID){
  const radius=f.omni?1:.8;
  j.Azimuth.scale.set(radius,1,radius);
  // Pull the front lip back as the sight rises. Keep the rear edge and
  // landing height fixed. A fully drawn lens must still see past the pad.
  const [w,h]=ENEMY_ROSTER[kind].size, lid=LID[kind];
  const pitch=f.aimPitch??0, span=lid.rim[2]*w, centre=lid.centre*w;
  const underside=(.95-lid.rim[1]-PIVOT)*h;
  const retreat=pitch>0?clamp(centre+span/2-(underside*Math.cos(pitch)-.124*w)/Math.sin(pitch),0,span/2):0;
  j.Pad.position.z=centre-retreat/2;
  j.Pad.scale.z=1-retreat/span;
}

const REST=.62, DRAW=.45, RELEASE=.745;
const sights=['TopSight','LeftSight','BottomSight','RightSight'] as const;

/** A single telescopic barrel. Four radial sight blades turn from a
 * diagonal to a cross at lock. */
export function buildSentry(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const yaw=buildTurretBase(j,part,w,h,joint,'sentry');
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
  poseTurretBase(j,f,'sentry');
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

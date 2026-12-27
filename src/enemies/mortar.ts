import { Box3, MathUtils, Vector3 } from 'three';
import type { Enemy, Level, Projectile } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { frame, shell, metal, pad, hazard, tool, light, type Joints, type Joint, type Part } from './proxy';
import { enter } from './tactics';
import type { EnemyAnimationFrame } from './types';

// The last 29 ticks of the draw and the entire flight are committed.
// Even on the shortest arc that leaves over 1.3 s to clear the landing.
export const MORTAR={
  track:1.25, charge:50/60, lock:21/60, kick:9/60, blast:14/60, rest:1.15,
  grow:5/60, radius:1.55, height:.87, min:3, max:22, lead:.35,
} as const;
export const LOB_GRAVITY=30;
const t=MORTAR, {clamp}=MathUtils;
const [width,height]=ENEMY_ROSTER.mortar.size;
const AXLE=.39, REST=.48, DRAW=.32, RELEASE=.6, PARK=1.02;
const EPS=1e-6, IMPACT=.45;
const aim=new Vector3(), pivot=new Vector3(), socket=new Vector3(), direction=new Vector3();
const from=new Vector3(), to=new Vector3();
type World=Pick<Level,'enemyTargetLive'|'playerPos'|'enemyMuzzle'|'nearbyFloorY'|'projectilePathBlocked'|'walls'|'crates'>;
const distance=(a:Vector3,b:Vector3)=>Math.hypot(a.x-b.x,a.z-b.z);

export function lobDuration(range:number){
  return clamp(.7+range*.03,.84,1.36);
}

export function aimLob(velocity:Vector3,muzzle:Vector3,target:Vector3,duration:number){
  velocity.subVectors(target,muzzle).divideScalar(duration);
  velocity.y+=IMPACT/duration+.5*LOB_GRAVITY*duration;
}

function supported(at:Vector3,world:Pick<World,'nearbyFloorY'>){
  const y=world.nearbyFloorY(at.x,at.z,at.y);
  return y!==null&&Math.abs(y-at.y)<.04;
}

/** Time inside a solid's XZ footprint. Test the entire parabolic height
 * interval there, including the apex and the width of the fireball. */
function clips(box:Box3,start:Vector3,v:Vector3,duration:number){
  let begin=0,end=duration;
  for(const axis of horizontal){
    const a=box.min[axis]-.32-start[axis],b=box.max[axis]+.32-start[axis];
    if(Math.abs(v[axis])<EPS){
      if(a>0||b<0)return false;
    }else{
      const u=a/v[axis],w=b/v[axis];
      begin=Math.max(begin,Math.min(u,w));
      end=Math.min(end,Math.max(u,w));
      if(begin>end)return false;
    }
  }
  const top=clamp(v.y/LOB_GRAVITY,begin,end);
  return altitude(start,v,top)>=box.min.y-.32&&
    Math.min(altitude(start,v,begin),altitude(start,v,end))<=box.max.y+.32;
}
const horizontal=['x','z'] as const;
const altitude=(start:Vector3,v:Vector3,s:number)=>start.y+s*(v.y-.5*LOB_GRAVITY*s);

/** Only trace the entire arc on acquisition, commitment and release.
 * A low barricade can break direct sight and leave the lob clear. */
function clearArc(world:World,start:Vector3,velocity:Vector3,duration:number){
  if(world.projectilePathBlocked(pivot,start))return false;
  for(const wall of world.walls)if(clips(wall,start,velocity,duration))return false;
  for(const c of world.crates)if(c.alive&&!c.pending&&clips(c.box,start,velocity,duration))return false;
  // Chords at most 80 ms long stay within 2.4 cm of the parabola.
  const count=Math.ceil(duration/.08);
  from.copy(start);
  for(let i=1;i<=count;i++){
    const s=duration*i/count;
    to.copy(start).addScaledVector(velocity,s).y=altitude(start,velocity,s);
    if(world.projectilePathBlocked(from,to))return false;
    from.copy(to);
  }
  return true;
}

function cancel(e:Enemy,dt:number){
  const m=e.mind;
  m.blades=Math.max(0,e.stateT-dt);
  m.locked=false;
  m.warning=m.volley=m.pathPhase=0;
  enter(e,'cooldown');
  return 0;
}

/** Gravity compensation puts the hinge, fire socket and initial tangent
 * on one line. A shortened charge pose cannot move the landing mark. */
function target(e:Enemy,world:World,dt:number){
  const m=e.mind,p=e.group.position,charging=e.state==='charge';
  aim.copy(world.playerPos).addScaledVector(m.playerVelocity,t.lead);
  const range=distance(aim,p);
  if(range<t.min||range>t.max)return false;
  const yaw=Math.atan2(aim.x-p.x,aim.z-p.z)-e.body.rotation.y;
  const turn=Math.atan2(Math.sin(yaw),Math.cos(yaw));
  e.body.rotation.y+=clamp(turn,-10*dt,10*dt);
  if(!charging){
    const track=e.cycle?Math.max(.45,e.cycle-t.charge-t.rest-t.blast-lobDuration(range)):t.track;
    if(e.stateT<track-EPS||m.cooldown>EPS)return false;
  }
  const y=world.nearbyFloorY(aim.x,aim.z,e.baseY);
  if(y===null){m.cooldown=.15;return false;}
  aim.y=y;
  const duration=lobDuration(range);
  aimLob(direction,pivot,aim,duration);
  direction.normalize();
  const pitch=Math.asin(direction.y)-m.pitch;
  m.pitch+=clamp(pitch,-4*dt,4*dt);
  const lock=charging&&e.stateT>=t.lock-EPS;
  if(lock&&(Math.abs(turn)>10*dt+EPS||Math.abs(pitch)>4*dt+EPS))return false;
  if(!charging||lock){
    socket.copy(pivot).addScaledVector(direction,width*RELEASE);
    aimLob(m.velocity,socket,aim,duration);
    if(!clearArc(world,socket,m.velocity,duration)){m.cooldown=.15;return false;}
  }
  m.target.copy(aim);
  m.locked=lock;
  return true;
}

/** Returns a flight time only for a real release. A late obstacle,
 * disappearing deck or rush inside the bore spends the entire charge. */
export function stepMortar(e:Enemy,world:World,dt:number,canAim=true):number{
  const m=e.mind,p=e.group.position;
  if(e.state==='track'&&!e.stateT)m.pitch=PARK;
  if(dt<=0){
    if(e.state==='charge')m.warning=ease(e.stateT/t.charge);
    if(e.state==='burst')m.radius=t.radius*ease(e.stateT/t.grow);
    return 0;
  }
  e.stateT+=dt;
  if(e.state==='cooldown'){
    m.locked=false;
    m.pitch+=clamp(PARK-m.pitch,-2*dt,2*dt);
    if(e.stateT>=t.rest-EPS){
      m.volley=m.pathPhase=m.blades=0;
      enter(e,'track');
    }
    return 0;
  }
  if(e.state==='burst'){
    if(!world.enemyTargetLive||e.stateT>=t.blast-EPS){
      m.locked=false;
      enter(e,'cooldown');
    }else m.radius=t.radius*ease(e.stateT/t.grow);
    return 0;
  }
  if(e.state==='fire'||e.state==='flight'){
    m.pathPhase=Math.min(1,m.pathPhase+dt/lobDuration(distance(p,m.target)));
    if(e.state==='fire'&&e.stateT>=t.kick-EPS)enter(e,'flight');
    return 0;
  }
  pivot.copy(p).y+=AXLE*height;
  const d=distance(world.playerPos,p),charging=e.state==='charge';
  if(!canAim||!world.enemyTargetLive||d<t.min||(!m.locked&&(d>t.max||Math.abs(world.playerPos.y-e.baseY)>=4))){
    return charging?cancel(e,dt):0;
  }
  if(!m.locked&&!target(e,world,dt)){
    if(charging)return cancel(e,dt);
    return 0;
  }
  if(!charging)enter(e,'charge');
  if(e.stateT<t.charge-EPS){
    m.warning=ease(e.stateT/t.charge);
    return 0;
  }
  if(!supported(m.target,world))return cancel(e,dt);
  const duration=lobDuration(distance(p,m.target)),draw=e.stateT;
  enter(e,'fire');
  m.volley=1;
  const muzzle=world.enemyMuzzle(e);
  aimLob(direction,muzzle,m.target,duration);
  if(direction.distanceToSquared(m.velocity)>EPS*EPS||!clearArc(world,muzzle,direction,duration)){
    e.stateT=draw;
    return cancel(e,dt);
  }
  m.origin.copy(muzzle);
  m.pathPhase=dt/duration;
  return duration;
}

export function mortarLands(pr:Projectile,world:Pick<World,'enemyTargetLive'|'nearbyFloorY'>){
  const e=pr.owner,m=e.mind;
  return e.alive&&e.state==='flight'&&m.locked&&world.enemyTargetLive&&
    pr.mesh.position.distanceToSquared(to.copy(m.target).setY(m.target.y+IMPACT))<1e-8&&supported(m.target,world);
}

export function fitMortarBox(e:Enemy){
  const {target:at,radius:r}=e.mind;
  if(!r||e.state!=='burst')return;
  const box=e.attackBox??=new Box3();
  box.min.set(at.x-r,at.y,at.z-r);
  box.max.set(at.x+r,at.y+t.height,at.z+r);
}

export function mortarHits(e:Enemy,player:Box3,world?:Pick<World,'projectilePathBlocked'>,origin?:Vector3){
  const {target:at,radius:r}=e.mind;
  if(!r||e.state!=='burst'||!e.alive||!e.attackBox?.intersectsBox(player))return false;
  player.getCenter(to);
  const sole=.5*Math.min(player.max.x-player.min.x,player.max.z-player.min.z);
  if(distance(at,to)>r+sole||player.min.y<at.y-.12)return false;
  from.copy(at).y+=IMPACT;
  to.y=clamp(from.y,player.min.y,player.max.y);
  if(world?.projectilePathBlocked(from,to))return false;
  origin?.copy(from);
  return true;
}

/** The split landing pad leaves a clear channel for the high shot.
 * Two counterweights run up separate guides as the bellows compresses.
 * The firing rim stays circular even at full extension. */
export function buildMortar(j:Joints,part:Part,w:number,h:number,joint:Joint){
  part(j.Root,'pin',frame,[w,.13*h,w],[0,.065*h,0]);
  const yaw=joint('Turntable',j.Root,0,.16*h);
  part(yaw,'pin',metal,[.91*w,.09*h,.91*w]);
  part(yaw,'pin',frame,[.76*w,.12*h,.76*w],[0,.09*h,0]);
  const padTop=joint('Pad',yaw,0,.84*h);
  part(padTop,'box',frame,[.566*w,.10*h,.22*w],[0,-.097*h,-.315*w]);
  part(padTop,'box',pad,[.604*w,.047*h,.18*w],[0,-.0235*h,-.32*w]);
  for(const sign of [-1,1]){
    const side=sign===1?'Left':'Right',x=sign*.387*w;
    const guide=joint(side+'Guide',yaw,x,.07*h,-.1*w);
    part(guide,'box',shell,[.19*w,.29*h,.47*w],[0,.11*h,.045*w]);
    part(guide,'round',frame,[.225*w,.245*h,.251*w],[0,.16*h,.10*w]);
    part(guide,'pin',metal,[.114*w,.52*h,.114*w],[0,.38*h,-.10*w]);
    part(guide,'pin',frame,[.102*w,.49*h,.102*w],[0,.39*h,.145*w]);
    part(padTop,'box',frame,[.21*w,.095*h,.615*w],[x,-.0945*h,-.07*w]);
    part(padTop,'box',pad,[.17*w,.047*h,.568*w],[x,-.0235*h,-.066*w]);
    const weight=joint(side+'Weight',guide,0,.345*h,.023*w);
    part(weight,'box',frame,[.21*w,.152*h,.365*w]);
    part(weight,'box',tool,[.221*w,.082*h,.382*w]);
    part(weight,'box',light,[.136*w,.025*h,.023*w],[0,0,.19*w]);
  }
  const hinge=joint('Trunnion',yaw,0,(AXLE-.16)*h);
  hinge.rotation.x=-PARK;
  part(hinge,'round',shell,[.64*w,.45*w,.45*w]);
  part(hinge,'pin',frame,[.505*w,.175*w,.505*w],[0,0,.073*w],Math.PI/2);
  const tube=joint('Barrel',hinge);
  part(tube,'pin',metal,[.345*w,REST*w,.345*w],[0,0,.5*REST*w],Math.PI/2);
  for(let i=1;i<=3;i++){
    part(tube,'pin',shell,[.419*w,.05*w,.419*w],[0,0,(.07+i*.091)*w],Math.PI/2);
  }
  const lip=joint('Muzzle',tube,0,0,REST*w);
  part(lip,'pin',frame,[.505*w,.147*w,.505*w],[0,0,-.088*w],Math.PI/2);
  part(lip,'pin',tool,[.546*w,.082*w,.546*w],[0,0,-.05*w],Math.PI/2);
  part(lip,'pin',frame,[.457*w,.047*w,.457*w],[0,0,-.0235*w],Math.PI/2);
  part(lip,'pin',hazard,[.407*w,.018*w,.407*w],[0,0,-.008*w],Math.PI/2);
  part(joint('Aperture',lip,0,0,.002*w),'pin',light,[.38*w,.016*w,.38*w],[0,0,-.004*w],Math.PI/2);
}

export function poseMortar(j:Joints,f:EnemyAnimationFrame){
  const s=f.stateTime,fire=f.state==='fire',abort=f.state==='cooldown'&&!f.volley;
  const wind=fire?t.charge:abort?f.blades??0:f.state==='charge'?s:0;
  const hold=fire?1-ease(s/.10):abort?1-ease(s/.24):1;
  const draw=ease(wind/t.lock)*hold,thrust=ease((wind-t.charge+.14)/.14)*hold;
  const kick=fire?enemyElasticPulse(s,t.kick):0;
  const load=draw-thrust,reach=REST+(DRAW-REST)*draw+(RELEASE-DRAW)*thrust+.143*kick;
  const strain=flex.impulse[2]*(load-kick);
  j.Trunnion.rotation.x=-(f.aimPitch??PARK);
  j.Barrel.scale.set(1+.5*strain,1+.5*strain,reach/REST);
  j.Muzzle.scale.setScalar(1).divide(j.Barrel.scale);
  j.Aperture.scale.setScalar(.15+.46*draw+.39*thrust);
  const lift=.345+.195*load+.056*kick;
  const stretch=flex.impulse[0]*(kick-.65*load);
  j.LeftWeight.position.y=j.RightWeight.position.y=height*lift;
  j.LeftWeight.scale.set(1-.4*stretch,1+stretch,1-.4*stretch);
  j.RightWeight.scale.copy(j.LeftWeight.scale);
}

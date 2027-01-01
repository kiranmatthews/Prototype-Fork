import { frame, shell, metal as seam, pad, tool, hazard, type Part, type Joint, type Joints } from './proxy';
import * as T from 'three';
import type { Enemy, Level } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { enter } from './tactics';
import type { EnemyAnimationFrame } from './types';

type World=Pick<Level,'playerPos'|'enemyTargetLive'|'zoneAt'|'cameraDirAt'|'projectilePathBlocked'|
  'nearbyFloorY'|'walls'|'crates'|'groundMeshes'>;
const {clamp,lerp,damp}=T.MathUtils;
const HATCH=.50, CHASE=2.65, ARC=.65, LOCK=.37, DIVE=.40, FOLD=.23, REST=1.4;
export const NEST_NEAR=3;
const RANGE=18, LEASH=19.5, SPEED=8.5, ACCEL=38, ORBIT=2.38, PARK=.77, HOVER=2.02;
export { RANGE as NEST_SIGHT };
const HEIGHT=.44, RADIUS=.34, EPS=1e-6;
const forward=new T.Vector3(), goal=new T.Vector3(), next=new T.Vector3(), delta=new T.Vector3();
const impact=new T.Vector3(), hit=new T.Vector3(), ray=new T.Ray(), bounds=new T.Box3(), sweep=new T.Box3();
const clearance=new T.Vector3();
const distance=(a:T.Vector3,b:T.Vector3)=>Math.hypot(a.x-b.x,a.z-b.z);
const ahead=(a:T.Vector3,b:T.Vector3)=>(a.x-b.x)*forward.x+(a.z-b.z)*forward.z;
const lockTime=(e:Enemy)=>Math.max(.3,e.windup??LOCK);
export const droneActive=(state:string)=>state==='pursue'||state==='orbit'||state==='lock'||state==='dive';
const spread=(state:string,t:number,windup=LOCK)=>state==='hatch'?ease((t-.32)/.18):
  state==='pursue'||state==='orbit'?1:state==='lock'?1-ease(t/Math.max(.3,windup)):0;

function approach(e:Enemy,world:World){
  const p=world.playerPos, zone=world.zoneAt(p.x,p.z)?.dir;
  if(zone)forward.set(zone==='E'?1:zone==='W'?-1:0,0,zone==='N'?1:zone==='S'?-1:0);
  else{
    const dir=world.cameraDirAt(p.x,p.y,p.z);
    if(dir)forward.set(dir.x,0,dir.z).normalize();
    else if(e.axis==='z')forward.set(-1,0,0);
    else forward.set(0,0,-1);
  }
}

// The drone and launcher share one rig, never a projectile or second
// scoring body. Only the pod moves. Its centre stays in world space.
function park(e:Enemy){
  const m=e.mind;
  m.origin.copy(e.group.position).y+=PARK;
  m.pathDirection=e.axis==='z'?Math.PI/2:0;
  m.pitch=m.blades=m.pathPhase=0;
  m.velocity.set(0,0,0);
  m.firstPass=false;
}

function retire(e:Enemy){
  const m=e.mind;
  m.locked=false;
  m.radius=m.warning=m.cooldown=0;
  // Fold from the actual position when a spin interrupts an open wing.
  m.pathPhase=spread(e.state,e.stateT,e.windup);
  e.attackBox?.makeEmpty();
  e.signal?.hide();
  e.dir*=-1;
  enter(e,'recover');
}

function acquire(e:Enemy,world:World){
  const p=e.group.position, m=e.mind, player=world.playerPos, d=distance(p,player);
  if(!world.enemyTargetLive||e.asleep||m.cooldown>EPS||d<NEST_NEAR||d>RANGE||Math.abs(player.y-p.y)>2.5)return;
  approach(e,world);
  if(ahead(p,player)<2)return;
  m.cooldown=.16;
  goal.copy(p).y+=1.2;
  if(world.projectilePathBlocked(goal,next.copy(player).setY(player.y+.64))||
      world.projectilePathBlocked(goal,next.copy(p).setY(p.y+HOVER)))return;
  m.target.copy(player).y=p.y;
  enter(e,'hatch');
}

/** Both the sweep and the rig use the outrigger extension. The folded
 * dive checks the entire remaining line, even after the crate update. */
function intersects(box:T.Box3,length:number){
  if(!sweep.intersectsBox(box))return false;
  bounds.copy(box).expandByVector(clearance);
  return bounds.containsPoint(ray.origin)||!!ray.intersectBox(bounds,hit)&&hit.distanceTo(ray.origin)<=length;
}

function setSweep(from:T.Vector3,to:T.Vector3,wings:number){
  const width=lerp(RADIUS,.80,wings);
  clearance.set(width,lerp(RADIUS,.64,wings),width);
  ray.origin.copy(from);
  const length=ray.direction.subVectors(to,from).length();
  if(length>EPS)ray.direction.divideScalar(length);
  sweep.min.copy(from).min(to).sub(clearance);
  sweep.max.copy(from).max(to).add(clearance);
  return length;
}

function clipsCrate(world:Pick<World,'crates'>,length:number){
  for(const c of world.crates)if(c.alive&&!c.pending&&intersects(c.box,length))return true;
  return false;
}

function blocked(world:World,from:T.Vector3,to:T.Vector3,wings=0){
  const length=setSweep(from,to,wings);
  if(clipsCrate(world,length))return true;
  for(const wall of world.walls)if(intersects(wall,length))return true;
  // No full terrain ray over an ordinary flat deck.
  for(const mesh of world.groundMeshes){
    if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
    bounds.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld);
    if(sweep.intersectsBox(bounds))return world.projectilePathBlocked(from,to);
  }
  return false;
}

export function reclipNestCrates(e:Enemy,world:Pick<World,'crates'>){
  if(!e.alive||!droneActive(e.state)&&e.state!=='hatch')return false;
  const m=e.mind, to=m.locked?impact.copy(m.target).setY(m.target.y+HEIGHT):m.origin;
  const wings=spread(e.state,e.stateT,e.windup);
  const clipped=clipsCrate(world,setSweep(m.origin,to,m.locked?0:wings))||
    m.locked&&wings>0&&clipsCrate(world,setSweep(m.origin,m.origin,wings));
  if(!clipped)return false;
  retire(e);
  return true;
}

/** Pursue a moving station in front of the player. Tangential motion has
 * to spend the same acceleration and speed budget as closing the distance.
 * Never circle behind the runner to rescue a missed approach. */
function pursue(e:Enemy,world:World,dt:number){
  const m=e.mind, p=m.origin, player=world.playerPos, orbit=e.state==='orbit';
  const u=orbit?ease(e.stateT/ARC):0, angle=e.dir*(.4-1.18*u);
  const across=ORBIT*Math.sin(angle);
  // The mark can read at most one walking step. A continuous run beats it.
  const lead=orbit?Math.min(.42,.92/Math.max(EPS,m.playerVelocity.length()))*ease(e.stateT/.25):0;
  m.target.x=player.x+m.playerVelocity.x*lead;
  m.target.z=player.z+m.playerVelocity.z*lead;
  const commit=orbit&&e.stateT>=ARC-EPS;
  if(commit||m.cooldown<=EPS){
    m.cooldown=.15;
    const floor=world.nearbyFloorY(m.target.x,m.target.z,e.baseY);
    if(floor===null&&commit)return retire(e);
    if(floor!==null)m.target.y=floor;
    if(world.projectilePathBlocked(p,impact.copy(m.target).setY(m.target.y+HEIGHT)))return retire(e);
  }
  goal.copy(m.target).addScaledVector(forward,ORBIT*Math.cos(angle));
  goal.x-=forward.z*across;
  goal.z+=forward.x*across;
  goal.y+=HOVER+(orbit?.26*Math.sin(Math.PI*u):.09*Math.sin(e.stateT*8));
  delta.subVectors(goal,p).multiplyScalar(orbit?12:4.4).add(m.playerVelocity).clampLength(0,SPEED);
  m.velocity.add(delta.sub(m.velocity).clampLength(0,ACCEL*dt));
  next.copy(p).addScaledVector(m.velocity,dt);
  if(blocked(world,p,next,1))return retire(e);
  p.copy(next);
  m.blades=damp(m.blades,-.057*(m.velocity.x*forward.z-m.velocity.z*forward.x),12,dt);
  if(commit){
    if(distance(p,m.target)>3.35||ahead(p,player)<1||blocked(world,p,impact))return retire(e);
    enter(e,'lock');
  }else if(!orbit){
    if(distance(p,goal)<.38||distance(p,player)<ORBIT)enter(e,'orbit');
    else if(e.stateT>=CHASE-EPS)retire(e);
  }
}

function strike(e:Enemy,world:World,dt:number){
  const m=e.mind, p=m.origin;
  impact.copy(m.target).y+=HEIGHT;
  if(blocked(world,p,impact))return retire(e);
  if(e.state==='lock'){
    m.velocity.multiplyScalar(Math.exp(-16*dt));
    next.copy(p).addScaledVector(m.velocity,dt);
    if(blocked(world,p,next,spread(e.state,e.stateT,e.windup)))return retire(e);
    p.copy(next);
    m.blades=damp(m.blades,0,14,dt);
    if(e.stateT>=lockTime(e)-EPS){
      if(world.projectilePathBlocked(p,impact))return retire(e);
      // Store a fixed displacement. The player can change direction or
      // jump from this point without bending the descending stroke.
      m.velocity.subVectors(impact,p);
      m.pitch=Math.atan2(p.y-impact.y,distance(p,impact));
      m.pathDirection=Math.atan2(m.velocity.x,m.velocity.z);
      m.blades=0;
      enter(e,'dive');
    }
  }else{
    if(m.pathPhase>=1-EPS)return retire(e);
    const u=Math.min(1,e.stateT/DIVE), phase=u*(.35+.65*u);
    p.addScaledVector(m.velocity,phase-m.pathPhase);
    m.pathPhase=phase;
  }
}

function fly(e:Enemy,world:World,dt:number){
  const m=e.mind, p=m.origin, player=world.playerPos;
  approach(e,world);
  if(!world.enemyTargetLive||ahead(e.group.position,player)<1||distance(e.group.position,player)>LEASH||
      Math.abs(player.y-e.baseY)>5)return retire(e);
  if(e.state==='hatch'){
    next.copy(p).y=e.baseY+lerp(PARK,HOVER,ease((e.stateT-.13)/(HATCH-.13)));
    if(blocked(world,p,next,spread(e.state,e.stateT,e.windup)))return retire(e);
    p.copy(next);
    if(e.stateT>=HATCH-EPS)enter(e,'pursue');
  }else if(m.locked)strike(e,world,dt);
  else pursue(e,world,dt);
  if(e.state==='recover')return;
  if(distance(e.group.position,p)>LEASH||ahead(p,player)<(e.state==='dive'?-.02:.6))return retire(e);
  if(e.state==='dive')return;
  const yaw=Math.atan2(m.target.x-p.x,m.target.z-p.z)-m.pathDirection;
  m.pathDirection+=clamp(Math.atan2(Math.sin(yaw),Math.cos(yaw)),-9*dt,9*dt);
  const pitch=e.state==='lock'?Math.atan2(p.y-m.target.y-HEIGHT,distance(p,m.target)):
    e.state==='orbit'?.36:.027*m.velocity.length();
  m.pitch=damp(m.pitch,pitch,12,dt);
}

export function stepNest(e:Enemy,world:World,dt:number){
  const m=e.mind;
  if(m.firstPass)park(e);
  if(dt>0){
    e.stateT+=dt;
    if(e.state==='idle')acquire(e,world);
    else if(e.state==='recover'){
      if(e.stateT>=FOLD&&e.stateT-dt<FOLD)park(e);
      if(e.stateT>=Math.max(FOLD,e.recovery??REST)-EPS){
        enter(e,'idle');
      }
    }else fly(e,world,dt);
  }
  e.touchHurt=false;
  m.locked=e.state==='lock'||e.state==='dive';
  m.warning=e.state==='hatch'?.45*Math.sin(Math.PI*e.stateT/HATCH):
    e.state==='orbit'?.72*ease(e.stateT/ARC):e.state==='lock'?.72+.28*ease(e.stateT/lockTime(e)):
    e.state==='dive'?1-m.pathPhase:0;
}

export function fitNestBox(e:Enemy){
  const m=e.mind;
  if(!e.alive||e.asleep||e.state!=='dive'){
    e.attackBox?.makeEmpty();
    return;
  }
  m.radius=RADIUS;
  const box=e.attackBox??=new T.Box3();
  box.min.copy(m.origin).addScalar(-RADIUS);
  box.max.copy(m.origin).addScalar(RADIUS);
}

export function spinDrone(e:Enemy,world:Pick<Level,'projectilePathBlocked'>,spin:T.Box3,token:object,at:T.Vector3){
  const m=e.mind;
  if(!e.alive||e.asleep||!droneActive(e.state)||m.blockedSpin===token||spin.distanceToPoint(m.origin)>RADIUS+.08||
      world.projectilePathBlocked(spin.getCenter(goal),m.origin))return false;
  at.copy(m.origin);
  retire(e);
  return true;
}
const sides=['Left','Right'] as const;

/** A split lift between fixed landing rails. The pod has its own bearing,
 * lens, hinged outriggers and counter-rotating screws within the same skin. */
export function buildNest(j:Joints,part:Part,w:number,h:number,joint:Joint){
  part(j.Root,'box',frame,[w,.18*h,w],[0,.09*h,0]);
  part(j.Root,'box',seam,[.95*w,.21*h,.92*w],[0,.265*h,0]);
  const lift=joint('Lift',j.Root,0,.18*h);
  part(lift,'pin',seam,[.49*w,.21*h,.49*w],[0,.105*h,0]);
  part(lift,'pin',tool,[.63*w,.06*h,.63*w],[0,.21*h,0]);
  joint('Muzzle',lift,0,.24*h);
  const drone=joint('Drone',j.Root,0,PARK);
  const core=joint('Core',drone);
  part(core,'round',frame,[.64,.58,.64],[0,0,0]);
  part(core,'round',tool,[.65,.43,.58],[0,.095,-.022]);
  const eye=joint('Optic',core,0,-.024,.243);
  part(eye,'pin',shell,[.356,.119,.356],[0,0,0],Math.PI/2);
  part(eye,'pin',frame,[.294,.043,.294],[0,0,.067],Math.PI/2);
  part(eye,'pin',hazard,[.221,.023,.221],[0,0,.1],Math.PI/2);
  for(const side of sides){
    const s=side==='Left'?1:-1;
    part(j.Root,'box',shell,[.18*w,.73*h,.87*w],[s*.397*w,.54*h,0]);
    part(j.Root,'box',frame,[.19*w,.12*h,.97*w],[s*.4*w,.90*h,0]);
    part(j.Root,'box',pad,[.19*w,.04*h,.97*w],[s*.4*w,.98*h,0]);
    const lid=joint(side+'Lid',j.Root,s*.15*w,h);
    part(lid,'box',frame,[.30*w,.16*h,.92*w],[0,-.10*h,0]);
    part(lid,'box',pad,[.30*w,.04*h,.92*w],[0,-.02*h,0]);
    part(lid,'box',tool,[.05*w,.08*h,.94*w],[-s*.11*w,-.092*h,0]);
    const boom=joint(side+'Boom',drone,s*.185,.06);
    part(boom,'box',shell,[.33,.094,.112],[s*.165,0,0]);
    const hub=joint(side+'Hub',boom,s*.326);
    part(hub,'pin',frame,[.179,.24,.179],[0,.04,0]);
    part(hub,'pin',tool,[.193,.046,.193],[0,.093,0]);
    const rotor=joint(side+'Rotor',hub,0,.174);
    part(rotor,'box',seam,[.435,.043,.07],[0,0,0]);
    for(const end of [-1,1])part(rotor,'box',tool,[.079,.044,.083],[.213*end,0,0]);
  }
}

export function poseNest(j:Joints,f:EnemyAnimationFrame){
  const t=f.stateTime, state=f.state, hatch=state==='hatch', lock=state==='lock', dive=state==='dive';
  const fold=state==='recover'&&t<FOLD, deployed=droneActive(state)||hatch||fold;
  const open=hatch?ease(t/.13)*(1-ease((t-.37)/.13)):0;
  const shove=hatch?ease((t-.13)/.135)*(1-ease((t-.285)/.20)):0;
  const recoil=hatch?enemyElasticPulse(t,HATCH):state==='recover'?enemyElasticPulse(t,.4):0;
  const wings=fold?(f.flight??0)*(1-ease(t/.13)):spread(state,t,f.windup);
  const force=lock?1-wings:dive?1-ease(t/.085):0;
  const arm=dive?1:lock?force:fold?(1-wings)*(1-ease(t/.08)):0;
  const shock=fold?enemyElasticPulse(t,FOLD):0;
  const collapse=fold?1-ease((t-.055)/(FOLD-.055)):state==='recover'?ease((t-FOLD)/.32):1;
  const extension=flex.impulse[0]*(hatch?recoil:shock-force);
  const pull=flex.impulse[2]*(dive?Math.sin(Math.PI*(f.flight??0)):0);
  const [w,h]=ENEMY_ROSTER.nest.size;
  j.Lift.scale.y=1+flex.impulse[0]*recoil+.76*shove;
  if(deployed&&f.drone)j.Drone.position.copy(f.drone);
  else j.Drone.position.set(0,PARK,0);
  j.Drone.rotation.set(deployed?f.aimPitch??0:0,f.droneYaw??0,deployed?f.blades??0:0,'YXZ');
  j.Core.scale.set(1-.4*(extension+pull),1+extension-.4*pull,1+pull-.4*extension).multiplyScalar(collapse);
  j.Optic.scale.set(1+.27*arm,1+.27*arm,1+.16*arm);
  j.Optic.rotation.x=.19*wings;
  for(const side of sides){
    const s=side==='Left'?1:-1;
    const lid=j[side+'Lid'], boom=j[side+'Boom'], hub=j[side+'Hub'], rotor=j[side+'Rotor'];
    lid.position.set(s*w*(.15+.24*open),h*(1-.17*open**4),0);
    lid.scale.x=1-.47*open;
    boom.position.set(.185*s,.06,0).multiplyScalar(collapse);
    boom.rotation.set(0,s*1.34*(1-wings),s*(.13*wings+.19*recoil-.28*force));
    boom.scale.set(.67+.33*wings+flex.impulse[1]*shock,1,1).multiplyScalar(collapse);
    hub.rotation.x=-.78*j.Drone.rotation.x*wings;
    rotor.rotation.y=deployed?s*f.time*34:0;
    rotor.scale.x=.22+.78*wings;
  }
}

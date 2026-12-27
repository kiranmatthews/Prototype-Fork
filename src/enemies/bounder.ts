import { frame, metal as steel, pad, tool as brass, type Part, type Joint, type Joints } from './proxy';
import type { Box3 } from 'three';
import type { Enemy, Level } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { enter } from './tactics';
import type { EnemyAnimationFrame } from './types';

type World = Pick<Level,'nearbyFloorY'|'walls'|'crates'>;
const height=3.05, hang=.38;
function lift(u:number){
  const v=2*u-1;
  return height*(1-v*v)*(1+hang*v*v);
}

/** Check the whole width against a wall or crate. The arch is concave, so
 * its lower bound over the overlap lies at one of the two ends. */
function blocked(e:Enemy,box:Box3){
  const {origin,target}=e.mind, [w,h]=ENEMY_ROSTER.bounder.size;
  const axis=e.axis??'x', across=axis==='x'?'z':'x';
  if(origin[across]+w/2<box.min[across]||origin[across]-w/2>box.max[across])return false;
  const d=target[axis]-origin[axis];
  const a=(box.min[axis]-w/2-origin[axis])/d, b=(box.max[axis]+w/2-origin[axis])/d;
  const start=Math.max(0,Math.min(a,b)),end=Math.min(1,Math.max(a,b));
  if(start>end)return false;
  const dy=target.y-origin.y;
  const low=origin.y+Math.min(start*dy+lift(start),end*dy+lift(end));
  const high=Math.max(origin.y,target.y)+lift(Math.min(end,Math.max(start,.5)))+h*1.14;
  return low<box.max.y && high>box.min.y;
}

/** Seat both boots above the high side of a slight incline. */
function support(e:Enemy,world:World,x:number,z:number){
  if(e.aloft)return e.baseY;
  const floor=world.nearbyFloorY(x,z,e.baseY);
  if(floor===null)return null;
  let top=floor;
  for(const dx of [-.37,.37])for(const dz of [-.37,.37]){
    const y=world.nearbyFloorY(x+dx,z+dz,floor);
    if(y===null||Math.abs(y-floor)>.12)return null;
    top=Math.max(top,y);
  }
  return top;
}

/** A new obstacle during the windup cancels the vault at its source.
 * Once committed the actor follows the marked arc, even over open space. */
function clear(e:Enemy,world:World){
  const {origin,target}=e.mind;
  if(target.equals(origin))return false;
  const y=support(e,world,target.x,target.z);
  if(y===null||e.state==='gather'&&Math.abs(y-target.y)>1e-6)return false;
  target.y=y;
  return !world.walls.some(w=>blocked(e,w)) &&
    !world.crates.some(c=>c.alive&&!c.pending&&blocked(e,c.box));
}

export function stepBounder(e:Enemy,world:World,dt:number){
  const m=e.mind, p=e.group.position, axis=e.axis??'x', wind=e.windup??.45;
  if(m.firstPass){
    p.y=e.baseY=support(e,world,p.x,p.z)??e.baseY;
    m.firstPass=false;
  }
  e.stateT+=dt;
  if(e.state==='plant' && dt && e.speed>0 && e.stateT>=(e.recovery??.70)-1e-6){
    m.origin.copy(p);
    m.target.copy(p)[axis]=e.dir>0?e.x1:e.x0;
    if(clear(e,world))enter(e,'gather');
    else e.stateT=m.pathPhase=0;
  }else if(e.state==='gather' && e.stateT>=wind-1e-6){
    m.pathPhase=0;
    enter(e,clear(e,world)?'vault':'plant');
  }
  if(e.state==='vault'){
    // Keep a full beat of air even for the first half-lane crossing.
    const duration=Math.max(1,Math.abs(m.target[axis]-m.origin[axis])/e.speed);
    const u=m.pathPhase=Math.min(1,e.stateT/duration), v=2*u-1;
    p.lerpVectors(m.origin,m.target,u);
    e.baseY=p.y;
    p.y+=lift(u);
    e.vy=(m.target.y-m.origin.y-4*height*v*(1-hang+2*hang*v*v))/duration;
    // Pivot while tucked, so the two soles plant facing back down the lane.
    const yaw=axis==='x'?e.dir*Math.PI/2:e.dir>0?0:Math.PI;
    e.group.rotation.y=yaw+Math.PI*ease((u-.32)/.42);
    if(e.stateT>=duration-1e-6){
      p.copy(m.target);
      e.baseY=p.y;
      e.vy=0;
      m.pathPhase=1;
      e.dir*=-1;
      enter(e,'plant');
    }
  }
  m.locked=e.state==='gather'||e.state==='vault';
  m.warning=e.state==='gather'?e.stateT/wind:0;
}
const sides=['Left','Right'] as const;

export function buildBounder(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const crown=joint('Crown',j.Root,0,h);
  part(crown,'pin',frame,[w,.05*h,w],[0,-.053*h,0]);
  part(crown,'pin',pad,[.97*w,.028*h,.97*w],[0,-.015*h,0]);
  for(const sign of [-1,1])
    part(crown,'box',frame,[.08*w,.008*h,.52*w],[sign*.11*w,-.004*h,0]);

  // A pair of exposed springs behind the knees. Rigid stops sit on the
  // hip and heel. Only the rod and spacing between coils change length.
  for(const side of sides){
    const x=j[side+'Hip'].position.x, z=-.135*w;
    const spring=joint(side+'Spring',j.Root,x,.06*h,z);
    const length=.41*h;
    part(spring,'pin',steel,[.109*w,length,.109*w],[0,length/2,0]);
    for(let i=1;i<=4;i++)
      part(spring,'pin',brass,[.21*w,.04*h,.21*w],[0,length*i/5,0]);
    part(j.Pelvis,'pin',frame,[.24*w,.07*h,.24*w],[x,0,z]);
    part(j[side+'Ankle'],'box',frame,[.255*w,.119*h,.41*w],[0,0,-.063*w]);
    part(j[side+'Ankle'],'pin',brass,[.24*w,.046*h,.24*w],[0,.035*h,z]);
  }
}

/** Both boots follow the same vertical stroke. Solving the two equal links
 * in the sagittal plane keeps the soles flat through takeoff and impact. */
export function poseBounder(j:Joints,f:EnemyAnimationFrame){
  const [,h]=ENEMY_ROSTER.bounder.size, t=f.stateTime;
  const air=f.state==='vault', u=f.flight??0;
  const wind=f.state==='gather'?f.warning??0:0;
  const drive=ease((wind-.80)/.20);
  const load=ease(wind/.72)*(1-drive);
  const launch=air?1-ease(t/.23):drive;
  const tuck=air?ease((u-.06)/.24)*(1-ease((u-.68)/.29)):0;
  const land=f.state==='plant'&&u===1?enemyElasticPulse(t,Math.min(.43,f.recovery??.7)):0;
  const stroke=.48*launch-.96*load+.83*land;
  const extension=flex.impulse[0]*(stroke-.53*tuck);
  const hip=h*(.47+flex.impulse[3]*stroke);
  const ankle=h*(.06+.165*tuck);
  j.Pelvis.position.set(0,hip,0);
  j.Spine.scale.set(1-.45*extension,1+extension,1-.45*extension);
  const lean=.26*load-.13*launch+.15*tuck-.17*land;
  j.Spine.rotation.set(lean,0,0);
  j.Neck.rotation.set(-lean,0,0);
  j.Head.rotation.x=0;
  j.Crown.position.y=hip+h*(.53+.41*extension);
  const bend=Math.acos(Math.min(1,(hip-ankle)/(-2*j.LeftKnee.position.y)));
  for(const side of sides){
    j[side+'Hip'].rotation.set(-bend,0,0);
    j[side+'Knee'].rotation.set(2*bend,0,0);
    j[side+'Ankle'].rotation.set(-bend,0,0);
    j[side+'Toe'].rotation.x=0;
    const spring=j[side+'Spring'];
    spring.position.y=ankle;
    spring.scale.y=(hip-ankle)/(.41*h);
    const swing=.43+.95*load-.62*launch+.3*tuck-.46*land;
    const fold=-1.41-.72*tuck-.22*load;
    j[side+'Shoulder'].rotation.set(swing,0,(side==='Left'?1:-1)*(.09+.31*tuck));
    j[side+'Elbow'].rotation.set(fold,0,0);
    j[side+'Wrist'].rotation.set(-swing-fold,0,0);
  }
}

/** Apply before the normal hurt inset and attack padding. The moving top
 * and clear space below a tuck both come straight from the rendered pose. */
export function fitBounderBox(e:Enemy){
  const {Crown,LeftSpring}=e.visual.joints;
  const [,h]=ENEMY_ROSTER.bounder.size;
  e.box.min.y=e.group.position.y+LeftSpring.position.y-.06*h;
  e.box.max.y=e.group.position.y+Crown.position.y;
}

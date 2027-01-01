import { Box3, Matrix4, Quaternion, Vector3, type Group } from 'three';
import type { Enemy, Level } from '../level';
import { TUNING } from '../tuning';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { enemyFacing } from './direction';
import { touchesRoundBody } from './contact';
import { limitShove } from './shover';
import { frame, metal, pad, tool, type Joints, type Joint, type Part, type Solve } from './proxy';
import { BEATS, canReachEnemy, faceYaw, sees } from './tactics';
import type { EnemyAnimationFrame } from './types';

const {size:[w,h]}=ENEMY_ROSTER.guard;
const width=.45*w,height=.52*h,depth=.24;
type World=Pick<Level,'playerPos'|'enemyTargetLive'|'walls'|'crates'|'projectilePathBlocked'|'nearbyFloorY'>;
const clamp=(v:number,limit:number)=>Math.max(-limit,Math.min(limit,v));
export const GUARD_SIGHT=18;
const ACCEL=60,EDGE=w/2;

/** A shuffle stops at a solid or the edge under the outside foot. Test the
 * leading face only, so the guard can always move away from an obstruction. */
function canStep(e:Enemy,world:World,delta:number){
  const p=e.group.position,{side:k,forward:c}=enemyFacing(e);
  const next=p[k]+delta,lead=next+Math.sign(delta)*EDGE;
  const blocked=(b:Box3)=>b.max.y>p.y+.05&&b.min.y<p.y+h&&
    b.max[c]>p[c]-EDGE&&b.min[c]<p[c]+EDGE&&
    (delta>0?b.max[k]>p[k]&&b.min[k]<lead:b.min[k]<p[k]&&b.max[k]>lead);
  for(const wall of world.walls)if(blocked(wall))return false;
  for(const crate of world.crates)if(crate.alive&&!crate.pending&&blocked(crate.box))return false;
  if(e.aloft)return true;
  const floor=world.nearbyFloorY(k==='x'?next:p.x,k==='z'?next:p.z,p.y);
  if(floor===null||Math.abs(floor-p.y)>.28)return false;
  const foot=world.nearbyFloorY(k==='x'?lead:p.x,k==='z'?lead:p.z,floor);
  if(foot===null||Math.abs(foot-floor)>.32)return false;
  p.y=e.baseY=floor;
  return true;
}

/** Always on guard. Match the runner across the strip from either direction,
 * braking into their line instead of committing to a predicted strike. */
export function stepGuard(e:Enemy,world:World,dt:number){
  e.touchHurt=false;
  e.spinRecoil=true;
  const {side:k,yaw}=enemyFacing(e),p=e.group.position,m=e.mind,player=world.playerPos;
  if(!dt){if(!m.seen)e.group.rotation.y=yaw;return;}
  e.stateT+=dt;
  const visible=sees(e,world,GUARD_SIGHT,4);
  const goal=visible?player[k]:(e.x0+e.x1)/2;
  const offset=Math.min(e.x1,Math.max(e.x0,goal))-p[k];
  const speed=Math.min(e.speed,Math.sqrt(2*ACCEL*Math.abs(offset)));
  const delta=clamp(speed*Math.sign(offset)-m.velocity[k],ACCEL*dt);
  m.velocity[k]+=delta;
  let dx=m.velocity[k]*dt;
  if(dx*offset>=0&&Math.abs(dx)>=Math.abs(offset)){
    dx=offset;
    m.velocity[k]=0;
  }
  dx=Math.max(e.x0-p[k],Math.min(e.x1-p[k],dx));
  if(Math.abs(dx)>1e-7&&canStep(e,world,dx)){
    p[k]+=dx;
    e.dir=Math.sign(dx);
  }else m.velocity[k]=0;
  const x=player.x-p.x,z=player.z-p.z;
  if(!visible)faceYaw(e,yaw,dt,7);
  else if(x*x+z*z>.01)faceYaw(e,Math.atan2(x,z),dt,12);
}

export const GUARD_LIFT=3.5;

/** Drive the player back to their side of the shield even if a side hit
 * arrives before the feet can finish turning. The shield stays live. */
export function guardShove(e:Enemy,world:Pick<Level,'walls'|'crates'>,body:Box3,out:Vector3){
  e.mind.recoil=BEATS.parry;
  body.getCenter(out).sub(e.group.position).setY(0);
  if(out.lengthSq()<.0001)out.set(Math.sin(e.group.rotation.y),0,Math.cos(e.group.rotation.y));
  // Reverse a full run. Exceeding foot speed on touchdown would auto-mount
  // the board and turn a short shove into a long, uncontrolled ride.
  return limitShove(e,world,body,out.normalize(),Math.min(9,TUNING.walkSpeed),GUARD_LIFT);
}

const sides=['Right','Left'] as const;

export function buildGuard(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const crown=joint('Crown',j.Root,0,h);
  part(crown,'pin',frame,[.58*w,.071*h,.49*w],[0,-.048*h,0]);
  part(crown,'pin',pad,[.55*w,.031*h,.47*w],[0,-.0155*h,0]);
  part(j.Chest,'pin',pad,[.26*w,.058*w,.26*w],[0,0,.24*w],Math.PI/2);
  for(const side of sides){
    const hand=j[side+'Hand'],sign=side==='Left'?1:-1;
    // Both hand sockets carry one continuous bar across the centre seam.
    part(hand,'box',frame,[width,height,depth-.02],[0,0,-.01]);
    part(hand,'box',metal,[width*.78,height*.83,.014],[0,0,depth*.5-.014]);
    part(hand,'box',tool,[width,.102,.015],[0,0,depth*.5-.0075]);
    part(hand,'box',tool,[.056,height*.71,.014],[-sign*width*.42,0,depth*.5-.008]);
  }
}

/** Transfer weight over the planted boot. The elbows absorb each impact
 * together so the shield stays closed through the rebound and the turn. */
export function createGuard(group:Group,j:Joints,arm:number,solve:Solve){
  const {Pelvis,Spine,Chest,Neck,Head,Crown}=j;
  const toChest=new Matrix4(),up=new Quaternion(),goal=new Vector3(),pole=new Vector3();
  return (f:EnemyAnimationFrame,sway:number,motion:number,turn:number,drop:number)=>{
    const impact=enemyElasticPulse(BEATS.parry-(f.guardRecoil??0),BEATS.parry);
    const idle=Math.sin(f.time*3.6)*(1-motion),load=motion-Math.abs(sway);
    const stretch=flex.idle[0]*idle+flex.walk[0]*(.42*motion-1.12*load)+flex.impulse[0]*.65*impact;
    Pelvis.position.set(.045*sway,h*(.426+.005*idle-.017*load+.025*impact)-drop,-.12+.043*impact);
    Spine.rotation.set(.144+.035*motion+.12*impact,0,-.085*sway);
    Spine.scale.set(1-.45*stretch,1+stretch,1-.45*stretch);
    // Keep the shield rigid. Remove the spine's compression from the
    // shoulder frame, then counter-rotate both wrists after the IK solve.
    Chest.rotation.set(0,0,0);
    Chest.scale.set(1,1,1).divide(Spine.scale);
    up.copy(Spine.quaternion).invert();
    Neck.quaternion.copy(up);
    Neck.rotateY(turn);
    Head.rotation.x=.036*idle+.07*load+.11*impact;
    Crown.position.copy(group.worldToLocal(Head.getWorldPosition(goal)));
    Crown.position.y+=.13*h;
    toChest.copy(Chest.matrixWorld).invert().multiply(group.matrixWorld);
    const y=h*(.5+.006*idle-.01*load+.014*impact)-drop,z=.65+.039*impact;
    for(const side of sides){
      const sign=side==='Left'?1:-1,wrist=j[side+'Wrist'];
      goal.set(sign*width*.5,y,z);
      goal.sub(j[side+'Hand'].position).applyMatrix4(toChest);
      pole.set(sign*(.96-.14*impact),-.76,-.46);
      solve(j[side+'Shoulder'],j[side+'Elbow'],wrist,goal,arm,sign,true,pole);
      wrist.quaternion.multiply(up);
    }
  };
}

export function fitGuardBox(e:Enemy){
  e.box.max.y=e.group.position.y+e.visual.joints.Crown.position.y;
}

const tip=new Vector3(),size=new Vector3(),centre=new Vector3();
export function fitGuardBoxes(e:Enemy){
  const m=e.mind;
  m.sweeping=true;
  const yaw=e.group.rotation.y,c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw));
  size.set(c*width+s*depth,height,s*width+c*depth);
  for(const side of sides){
    if(!e.visual.getAttackPosition(tip,side))continue;
    const box=side==='Right'?(e.attackBox??=new Box3()):m.otherHand;
    box.setFromCenterAndSize(tip,size);
  }
}

/** The plates turn as the guard tracks the player. Check their local
 * axes too, so a diagonal approach can just clear a visible corner.
 * The body behind them pushes even while the guard is pivoting. */
export function guardHits(e:Enemy,player:Box3,origin?:Vector3,world?:Pick<Level,'projectilePathBlocked'>){
  if(!e.alive)return false;
  if(touchesRoundBody(e,player)&&canReachEnemy(e,player,world)){
    if(origin)e.mind.contactBox.getCenter(origin);
    return true;
  }
  for(const side of sides){
    const box=side==='Right'?e.attackBox:e.mind.otherHand;
    if(!box?.intersectsBox(player))continue;
    box.getCenter(tip);
    player.getCenter(centre);
    const yaw=e.group.rotation.y,c=Math.cos(yaw),s=Math.sin(yaw);
    const x=centre.x-tip.x,z=centre.z-tip.z,rx=player.max.x-centre.x,rz=player.max.z-centre.z;
    if(Math.abs(x*c-z*s)>width/2+rx*Math.abs(c)+rz*Math.abs(s)||
        Math.abs(x*s+z*c)>depth/2+rx*Math.abs(s)+rz*Math.abs(c))continue;
    if(world?.projectilePathBlocked(tip,centre.setY(tip.y)))continue;
    origin?.copy(tip);
    return true;
  }
  return false;
}

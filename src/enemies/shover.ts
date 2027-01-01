import { Box3, Matrix4, Quaternion, Vector3, type Group } from 'three';
import type { Enemy, Level } from '../level';
import { CONST, TUNING } from '../tuning';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { isMeleeLive, MELEE_WINDOW } from './highPunch';
import { ease } from './motion';
import { frame, metal, pad, tool, type Joints, type Joint, type Part, type Solve } from './proxy';
import { reach, SHOVE_HAND } from './tactics';
import type { EnemyAnimationFrame } from './types';

const {size:[,h]}=ENEMY_ROSTER.shover;
const {width,depth,spread,loaded}=SHOVE_HAND;
const height=.34*h,resting=.405,raised=.671;
const sides=['Right','Left'] as const;
export const SHOVER={halfWidth:spread+width/2,reach:SHOVE_HAND.reach,lift:4.2} as const;

/** The hand socket is the centre of the open palm. The wrist bears its
 * heel and the thumb and fingers fold independently of the forearm. */
export function buildShover(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const crown=joint('Crown',j.Root,0,h);
  part(crown,'pin',frame,[.50*w,.065*h,.45*w],[0,-.044*h,0]);
  part(crown,'pin',pad,[.48*w,.030*h,.43*w],[0,-.015*h,0]);
  for(const side of sides){
    const sign=side==='Left'?1:-1,hand=j[side+'Hand'];
    hand.position.set(0,.068*h,.039);
    const fingers=joint(side+'Fingers',hand,0,.08*height);
    const thumb=joint(side+'Thumb',hand,-sign*.385*width,-.29*height);
    part(hand,'box',frame,[.8*width,.58*height,depth-.026],[sign*.1*width,-.21*height,-.013]);
    part(hand,'pin',tool,[.65*width,.03,.65*width],[sign*.1*width,-.19*height,depth/2-.015],Math.PI/2);
    part(hand,'pin',metal,[.54*width,.035,.54*width],[sign*.1*width,-.19*height,-depth/2+.0175],Math.PI/2);
    for(let i=0;i<3;i++){
      const length=(i===1?.42:.35)*height, x=sign*(.1+.28*(i-1))*width;
      part(fingers,'box',tool,[.235*width,length,.125],[x,length/2,0]);
    }
    part(thumb,'box',tool,[.23*width,.41*height,.135],[0,.205*height,.008]);
  }
}

/** The weight arrives at the lead foot ahead of the hands. Both wrists
 * square up at lock, then peel away only after the last live tick. */
export function createShover(group:Group,j:Joints,arm:number,solve:Solve){
  const {Pelvis,Spine,Chest,Neck,Head,Crown}=j;
  const toChest=new Matrix4(),upright=new Quaternion(),tilt=new Quaternion();
  const goal=new Vector3(),pole=new Vector3(),offset=new Vector3();
  const beat=reach.shover;
  return (f:EnemyAnimationFrame)=>{
    const {state,stateTime:t}=f,brace=state==='brace',strike=state==='strike',rest=state==='recover';
    const wind=Math.max(beat.wind,f.windup??0),duration=Math.min(.48,f.recovery??beat.rest);
    const clock=strike?t:rest?beat.active+t:0;
    const release=ease((clock-MELEE_WINDOW.end)/(beat.active-MELEE_WINDOW.end+duration*.72));
    const open=brace?ease(t*beat.wind/(wind*beat.track)):strike||rest?1-release:0;
    const load=brace?ease((t/wind-.12)/.82):open;
    const coil=load*(1-ease(clock/.13)),drive=load*ease(clock/SHOVE_HAND.drive);
    const peel=4*release*(1-release),curl=1-open;
    const rebound=rest?enemyElasticPulse(t,duration):0;
    const idle=Math.sin(f.time*3.6)*(1-open);
    const pitch=.052-.23*coil+.25*drive-.102*rebound;
    const stretch=flex.idle[0]*idle+flex.impulse[0]*(-.89*coil+.72*drive+.67*rebound);
    Pelvis.position.set(-.071*coil+.055*drive,h*(.47+.009*idle-.088*coil-.021*drive+.034*rebound),
      -.112*coil+.145*drive+.052*rebound);
    Spine.rotation.set(pitch,0,.056*coil-.049*drive);
    Spine.scale.set(1-.45*stretch,1+stretch,1-.45*stretch);
    Chest.scale.set(1,1,1).divide(Spine.scale);
    Chest.rotation.set(0,0,0);
    Neck.rotation.set(-pitch,Neck.rotation.y*(1-open),-Spine.rotation.z);
    Head.rotation.x=.04*idle+.092*coil-.092*rebound;
    Crown.position.copy(group.worldToLocal(Head.getWorldPosition(goal)));
    Crown.position.y+=.13*h;
    toChest.copy(Chest.matrixWorld).invert().multiply(group.matrixWorld);
    upright.copy(Spine.quaternion).invert();
    for(const side of sides){
      const sign=side==='Left'?1:-1,wrist=j[side+'Wrist'];
      j[side+'Fingers'].rotation.x=.92*curl;
      j[side+'Thumb'].rotation.z=-sign*.65*curl;
      // Rotate the wrist offset as well as the hand before the IK solve.
      tilt.setFromAxisAngle(pole.set(0,1,0),sign*(-.74*curl+.72*peel));
      offset.copy(j[side+'Hand'].position).applyQuaternion(tilt);
      goal.set(sign*(spread+.204*curl+.124*(open-load)+.13*peel),
        .775+.016*idle+.323*open-.164*load+.11*drive-.135*peel+.043*rebound,
        resting+(raised-resting)*open+(loaded-raised)*load+(SHOVER.reach-depth/2-loaded)*drive);
      goal.sub(offset).applyMatrix4(toChest);
      pole.set(sign*(.98+.31*coil),-.89+.44*coil,-.52);
      solve(j[side+'Shoulder'],j[side+'Elbow'],wrist,goal,arm,sign,true,pole);
      wrist.quaternion.multiply(upright).multiply(tilt);
    }
  };
}

export function fitShoverBox(e:Enemy){
  e.box.max.y=e.group.position.y+e.visual.joints.Crown.position.y;
}

const tip=new Vector3(),size=new Vector3(),centre=new Vector3();
export function fitShoverBoxes(e:Enemy){
  const m=e.mind;
  m.sweeping=!m.spent&&isMeleeLive(e.state,e.stateT);
  if(!m.sweeping)return;
  const yaw=e.group.rotation.y,c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw));
  size.set(c*width+s*depth,height,s*width+c*depth);
  for(const side of sides){
    if(!e.visual.getAttackPosition(tip,side))continue;
    const box=side==='Right'?(e.attackBox??=new Box3()):m.otherHand;
    box.setFromCenterAndSize(tip,size);
  }
}

/** The locked palms are thin. Check the axes along and across each
 * palm as well as the world bounds, then test the last reach to the
 * player. One blocked hand never spends or occludes the other. */
export function shoverHits(e:Enemy,player:Box3,origin?:Vector3,world?:Pick<Level,'projectilePathBlocked'>){
  if(!e.mind.sweeping||e.mind.spent)return false;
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

const axes=['x','z'] as const;
function room(body:Box3,dir:Vector3,solid:Box3,rise:number,limit:number){
  if(solid.max.y<=body.min.y||solid.min.y>=body.max.y+rise)return limit;
  let near=0,far=limit;
  for(const k of axes){
    const v=dir[k],lo=solid.min[k]-body.max[k],hi=solid.max[k]-body.min[k];
    if(Math.abs(v)<1e-7){
      if(lo>=0||hi<=0)return limit;
    }else{
      near=Math.max(near,(v>0?lo:hi)/v);
      far=Math.min(far,(v>0?hi:lo)/v);
      if(near>=far)return limit;
    }
  }
  return near;
}

/** Spend both hands on the first touch. Carry the player along the
 * signalled bearing, even for a glancing contact. Reserve space for
 * the whole movement hull through the short hop and the landing coast. */
export function shoveVelocity(e:Enemy,world:Pick<Level,'walls'|'crates'>,body:Box3,out:Vector3){
  e.mind.spent=true;
  e.mind.sweeping=false;
  e.attackBox?.makeEmpty();
  e.mind.otherHand.makeEmpty();
  e.signal?.hide();
  out.set(Math.sin(e.group.rotation.y),0,Math.cos(e.group.rotation.y));
  return limitShove(e,world,body,out,5.6,SHOVER.lift);
}

/** Shorten the impulse before solid scenery. Pits and hazards deliberately
 * leave the travel unconstrained. */
export function limitShove(e:Enemy,world:Pick<Level,'walls'|'crates'>,body:Box3,out:Vector3,speed:number,lift:number){
  const rise=lift**2/(2*TUNING.riseGravity);
  const drop=rise+Math.max(0,body.min.y-e.baseY);
  const air=lift/TUNING.riseGravity+Math.sqrt(2*drop/TUNING.fallGravity)+CONST.fixedStep;
  const stop=air+.5*speed*TUNING.walkSlowdownTime/Math.max(.01,TUNING.walkSpeed);
  const gap=.045;
  let distance=speed*stop+gap;
  for(const b of world.walls)distance=room(body,out,b,rise,distance);
  for(const c of world.crates)if(c.alive&&!c.pending)distance=room(body,out,c.box,rise,distance);
  return out.multiplyScalar(Math.max(0,distance-gap)/stop);
}

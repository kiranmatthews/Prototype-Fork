import { Box3, Matrix4, Quaternion, Vector3, type Group } from 'three';
import type { Enemy, Level } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { isMeleeLive, MELEE_WINDOW } from './highPunch';
import { ease } from './motion';
import { frame, metal, pad, tool, type Joints, type Joint, type Part, type Solve } from './proxy';
import { BEATS, guardsFront, reach } from './tactics';
import type { EnemyAnimationFrame } from './types';

const {size:[w,h]}=ENEMY_ROSTER.guard;
const width=.45*w,height=.52*h,depth=.24;
export const GUARD={halfWidth:width,reach:1.28} as const;

/** Combat runs after the player moves. A sidestep across the rim of the
 * shield counts on that step. A slide that already met the front cannot
 * score a second contact on its way out through the back. */
export function guardContact(e:Enemy,point:Vector3,sliding:boolean){
  const front=guardsFront(e,point),m=e.mind;
  if(sliding&&front&&!m.blockedSlide)m.recoil=BEATS.parry;
  m.blockedSlide=sliding&&(front||m.blockedSlide);
  e.spinRecoil=front;
  e.spinKill=e.slamKill=!front;
  e.meleeKill=!front&&!m.blockedSlide;
}

const sides=['Right','Left'] as const;

export function buildGuard(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const crown=joint('Crown',j.Root,0,h);
  part(crown,'pin',frame,[.58*w,.071*h,.49*w],[0,-.048*h,0]);
  part(crown,'pin',pad,[.55*w,.031*h,.47*w],[0,-.0155*h,0]);
  part(j.Chest,'pin',pad,[.26*w,.058*w,.26*w],[0,0,.24*w],Math.PI/2);
  for(const side of sides){
    const hand=j[side+'Hand'],sign=side==='Left'?1:-1;
    // Two separate leaves. Their bars line up across the seam at lock.
    part(hand,'box',frame,[width,height,depth-.02],[0,0,-.01]);
    part(hand,'box',metal,[width*.78,height*.83,.014],[0,0,depth*.5-.014]);
    part(hand,'box',tool,[width,.102,.015],[0,0,depth*.5-.0075]);
    part(hand,'box',tool,[.056,height*.71,.014],[-sign*width*.42,0,depth*.5-.008]);
  }
}

/** Load the rear foot and close the centre seam before the turn locks.
 * Between the last live tick and recovery the hands are already peeling
 * apart. The follow-through carries on across the state boundary. */
export function createGuard(group:Group,j:Joints,arm:number,solve:Solve){
  const {Pelvis,Spine,Chest,Neck,Head,Crown}=j;
  const toChest=new Matrix4(),up=new Quaternion(),goal=new Vector3(),pole=new Vector3();
  const beat=reach.guard;
  return (f:EnemyAnimationFrame)=>{
    const {state,stateTime:t}=f,brace=state==='brace',strike=state==='strike',open=state==='recover';
    const wind=Math.max(beat.wind,f.windup??beat.wind),rest=f.recovery??beat.rest;
    const reset=open?ease((t-rest)/Math.min(.34,.51*rest)+1):0;
    const load=brace?ease(t/wind):strike||open?1-reset:0;
    const lock=brace?ease(t/(wind*beat.track/beat.wind)):strike||open?1-reset:0;
    const drive=strike?ease(t/.15):open?1:0;
    const release=strike?t-MELEE_WINDOW.end:open?t+beat.active-MELEE_WINDOW.end:0;
    const split=ease(release/.16)*(1-reset),back=ease(release/.24)*(1-reset);
    const coil=load*(1-drive),push=load*drive-back;
    const impact=enemyElasticPulse(BEATS.parry-(f.guardRecoil??0),BEATS.parry)*(1-push);
    const settle=open?enemyElasticPulse(t,Math.min(.42,rest)):0;
    const idle=Math.sin(f.time*3.6)*(1-load);
    const pitch=.045-.20*coil+.21*push+.24*back+.13*impact-.12*settle;
    const stretch=flex.idle[0]*idle+flex.impulse[0]*
      (-.78*coil+.62*push-.31*back+.45*impact+.61*settle);
    Pelvis.position.set(-.064*coil+.062*push+.044*back,
      h*(.47+.007*idle-.084*coil-.024*push-.056*back+.03*impact+.03*settle),
      -.084*coil+.135*push+.064*back+.04*impact);
    Spine.rotation.set(pitch,0,-.07*back);
    Spine.scale.set(1-.45*stretch,1+stretch,1-.45*stretch);
    // Keep the shield rigid. Remove the spine's compression from the
    // shoulder frame, then counter-rotate both wrists after the IK solve.
    Chest.rotation.set(0,0,0);
    Chest.scale.set(1,1,1).divide(Spine.scale);
    Neck.rotation.set(-pitch+.18*back,Neck.rotation.y*(1-lock),.07*back);
    Head.rotation.x=.036*idle+.19*back-.12*settle;
    Crown.position.copy(group.worldToLocal(Head.getWorldPosition(goal)));
    Crown.position.y+=.13*h;
    toChest.copy(Chest.matrixWorld).invert().multiply(group.matrixWorld);
    up.copy(Spine.quaternion).invert();
    for(const side of sides){
      const sign=side==='Left'?1:-1,wrist=j[side+'Wrist'];
      goal.set(sign*(width*.5+.036*(1-lock)+.47*split),
        .895+.018*idle-.046*coil-.19*back+sign*.042*back+.037*impact-.06*settle,
        .61-.053*coil+(GUARD.reach-depth*.5-.61)*push-.32*back+.055*impact);
      goal.sub(j[side+'Hand'].position).applyMatrix4(toChest);
      pole.set(sign*(.91+.26*coil),-.72-.21*back,-.46);
      solve(j[side+'Shoulder'],j[side+'Elbow'],wrist,goal,arm,sign,true,pole);
      wrist.quaternion.multiply(up);
      wrist.rotateY(sign*(.13*(1-lock)+.98*split));
    }
  };
}

export function fitGuardBox(e:Enemy){
  e.box.max.y=e.group.position.y+e.visual.joints.Crown.position.y;
}

const tip=new Vector3(),size=new Vector3(),centre=new Vector3();
export function fitGuardBoxes(e:Enemy){
  const m=e.mind;
  m.sweeping=isMeleeLive(e.state,e.stateT)&&!m.spent;
  if(!m.sweeping)return;
  const yaw=e.group.rotation.y,c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw));
  size.set(c*width+s*depth,height,s*width+c*depth);
  for(const side of sides){
    if(!e.visual.getAttackPosition(tip,side))continue;
    const box=side==='Right'?(e.attackBox??=new Box3()):m.otherHand;
    box.setFromCenterAndSize(tip,size);
  }
}

/** The hands stay square to the locked bearing while live. The broad
 * boxes test world X/Y/Z and cover independently. Check both remaining
 * axes of the plates so a diagonal dodge can clear a visible corner. */
export function guardHits(e:Enemy,player:Box3,origin?:Vector3,world?:Pick<Level,'projectilePathBlocked'>){
  if(!e.mind.sweeping)return false;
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

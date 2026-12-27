import { frame, pad, tool, type Joints, type Part, type Joint, type Solve } from './proxy';
import { Box3, Matrix4, Vector3, type Group } from 'three';
import type { Enemy, Level } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { BEATS, enter, faceYaw } from './tactics';
import type { EnemyAnimationFrame } from './types';

// On foot from rest, starting a sidestep after a full spin gets the player
// 1.11 m sideways by tick 52. Keep that margin on the shortest setting.
export const DUELIST = {
  chamber:48/60, counter:18/60, open:1, arm:.66,
  start:4/60, end:12/60, reach:1.68, radius:.28,
} as const;
const {size:[w,h]}=ENEMY_ROSTER.duelist;
const EPS=1e-6;
const wind=(duration?:number)=>Math.max(DUELIST.chamber,duration??0);
const rest=(duration?:number)=>Math.max(.65,duration??DUELIST.open);
const from=new Vector3(),to=new Vector3();

/** The block owns the bearing. A second spin can clang off the guard but
 * cannot restart the chamber, correct the aim or defer the opening. */
export function provokeDuelist(e:Enemy){
  if(e.state!=='watch')return;
  const m=e.mind,yaw=e.group.rotation.y;
  m.target.set(Math.sin(yaw),0,Math.cos(yaw))
    .multiplyScalar(DUELIST.reach+DUELIST.radius).add(e.group.position);
  m.locked=true;
  m.spent=m.firstPass=e.touchHurt=false;
  enter(e,'chamber');
}

function live(e:Enemy){
  return e.state==='counter'&&e.stateT>=DUELIST.start-EPS&&e.stateT<=DUELIST.end+EPS;
}

export function stepDuelist(e:Enemy,world:Pick<Level,'playerPos'|'projectilePathBlocked'>,dt:number){
  const m=e.mind,p=e.group.position,player=world.playerPos;
  const dx=player.x-p.x,dz=player.z-p.z;
  if(dt>0){
    const separation=Math.max(Math.abs(dx),Math.abs(dz));
    e.stateT+=dt;
    if(e.state==='watch'){
      // A player passing through the guard as it closes must first clear
      // the shoulders. Do not turn underneath somebody at point blank.
      if(separation>w/2+.5)m.firstPass=true;
      const d=Math.hypot(dx,dz);
      if(d>1.1&&d<7&&Math.abs(player.y-p.y)<2.4)
        faceYaw(e,Math.atan2(dx,dz),dt,4.2);
    }else if(e.state==='chamber'&&e.stateT>=wind(e.windup)-EPS){
      enter(e,'counter');
    }else if(e.state==='counter'&&e.stateT>=DUELIST.counter-EPS){
      enter(e,'recover');
    }else if(e.state==='recover'&&e.stateT>=rest(e.recovery)-EPS){
      enter(e,'watch');
    }
    // Cover can lie between the leading edge of the glove and the player
    // even when the hand socket itself is still on our side of the wall.
    if(live(e)&&!m.spent&&separation<DUELIST.reach+DUELIST.radius+.5&&world.projectilePathBlocked(
      from.copy(p).setY(p.y+1.25),to.copy(player).setY(player.y+.9)))m.spent=true;
  }
  m.locked=e.state==='chamber'||e.state==='counter';
  m.warning=e.state==='chamber'?ease(e.stateT/wind(e.windup)):0;
  e.touchHurt=e.state==='watch'&&m.firstPass;
  e.spinKill=e.state==='recover';
  e.spinRecoil=!e.spinKill;
  e.stompKill=e.meleeKill=true;
}

const sides=['Right','Left'] as const;

export function buildDuelist(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const d=2*DUELIST.radius;
  const crown=joint('Crown',j.Root,0,h);
  part(crown,'pin',pad,[.55*w,.04*h,.49*w],[0,-.02*h,0]);
  for(const side of sides)
    part(j[side+'Ankle'],'box',pad,[.26*w,.068*h,.27*w],[0,.014*h,0]);
  // A round striking mitt and a flat catching palm read differently in
  // silhouette. Lowering both reveals the centre of the chest.
  part(j.RightHand,'round',tool,[d,d,d]);
  part(j.RightHand,'pin',frame,[d*1.02,d*.17,d*1.02]);
  part(j.LeftHand,'pin',frame,[.41*w,.16*w,.41*w],[0,0,.065],Math.PI/2);
  part(j.LeftHand,'pin',tool,[.31*w,.03*w,.31*w],[0,0,.17],Math.PI/2);
  part(j.LeftHand,'pin',frame,[.21*w,.034*w,.21*w],[0,0,.18],Math.PI/2);
  part(j.Chest,'pin',pad,[.22*w,.055*w,.22*w],[0,-.012*h,.24*w],Math.PI/2);
}

/** Catch with the lead palm, sink onto the rear leg, then drive the
 * opposite shoulder through a rising cross. The mitt clears the low lane
 * before it becomes live. The shared stride plants the feet afterwards. */
export function createDuelist(group:Group,j:Joints,arm:number,solve:Solve){
  const {Pelvis,Spine,Chest,Neck,Head,Crown}=j;
  const toChest=new Matrix4(),goal=new Vector3(),pole=new Vector3();
  return (f:EnemyAnimationFrame)=>{
    const {state,stateTime:t}=f;
    const load=state==='chamber',punch=state==='counter',open=state==='recover';
    const caught=load?enemyElasticPulse(Math.max(t,BEATS.parry-(f.guardRecoil??0)),BEATS.parry):0;
    const settle=open?enemyElasticPulse(t,.38):0;
    const release=open?1-ease((t/rest(f.recovery)-.55)/.45):0;
    const guard=load?ease(t/(wind(f.windup)*.83)):punch?1:release;
    const drive=punch?ease(t/.13):release;
    const back=punch?ease((t-.175)/(DUELIST.counter-.175)):release;
    const cock=guard-drive,extend=drive-back;
    const idle=Math.sin(f.time*3.6)*(1-guard);
    const twist=-.21-.33*cock+.91*extend+.54*back-.12*caught;
    const pitch=.04-.18*cock+.29*extend+.26*back+.16*caught-.09*settle;
    const stretch=flex.idle[0]*idle+flex.impulse[0]*
      (.42*caught-.58*cock+.65*extend-.36*back+.45*settle);
    Pelvis.position.set(-.072*cock+.072*extend+.045*back,
      h*(.461+.006*idle-.081*cock-.023*extend-.068*back+.034*caught+.032*settle),
      -.07*cock+.14*extend+.075*back+.04*caught);
    Spine.scale.set(1-.45*stretch,1+stretch,1-.45*stretch);
    Spine.rotation.set(pitch,.4*twist,.09*cock-.12*extend);
    Chest.rotation.set(0,.6*twist,0);
    Neck.rotation.set(-.94*pitch,Neck.rotation.y-twist,.09*extend-.06*cock);
    Head.rotation.x=.035*idle+.14*back-.11*settle;
    Crown.position.copy(group.worldToLocal(Head.getWorldPosition(goal)));
    Crown.position.y+=h*.13;
    toChest.copy(Chest.matrixWorld).invert().multiply(group.matrixWorld);

    // Lift and centre the glove ahead of extension, then pull it outside
    // the guard on the way down. Resolve goals in the posed chest frame.
    const lift=punch?ease(t/.085):release;
    const tuck=punch?ease(t/.081):release;
    for(const side of sides){
      const right=side==='Right',sign=right?-1:1;
      if(right){
        goal.set(-.35-.3*guard+.65*lift-.77*back+.09*caught,
          1.32-.50*guard+.50*lift+.14*drive-.71*back+.035*idle-.07*settle,
          .53-.28*guard+(DUELIST.reach-.25)*drive-1.19*back+.075*caught);
      }else{
        goal.set(.22+.04*guard+.48*tuck+.12*caught,
          1.31-.095*guard-.11*tuck-.22*back+.024*idle+.045*caught,
          .69+.04*guard-.45*tuck+.15*caught);
      }
      goal.applyMatrix4(toChest).sub(j[side+'Hand'].position);
      pole.set(sign*.87,-1,-.51);
      solve(j[side+'Shoulder'],j[side+'Elbow'],j[side+'Wrist'],goal,arm,sign,true,pole);
    }
  };
}

export function fitDuelistBox(e:Enemy){
  e.box.max.y=e.group.position.y+e.visual.joints.Crown.position.y;
}

const tip=new Vector3(),size=new Vector3().setScalar(2*DUELIST.radius);
export function fitDuelistBoxes(e:Enemy){
  const m=e.mind;
  m.sweeping=live(e)&&!m.spent&&e.visual.getAttackPosition(tip,'Right');
  // The round mitt cannot catch a sidestep in a corner of its bounds.
  m.radius=m.sweeping?DUELIST.radius:0;
  if(m.sweeping)(e.attackBox??=new Box3()).setFromCenterAndSize(tip,size);
}

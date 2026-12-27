import { Box3, Matrix4, Quaternion, Vector3 } from 'three';
import type { Enemy, Level } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { frame, hazard, light, metal, pad, tool, type Joint, type Joints, type Part, type Solve } from './proxy';
import { BEATS, enter, faceYaw, sees } from './tactics';
import type { EnemyAnimationFrame } from './types';

/** The hands put their full weight on the deck. Before the break they
 * land together. Afterwards the right one hangs back for another beat,
 * on the SAME bearing. Times are measured from the end of the hoist. */
export const HEAVY={
  track:12/60, windup:48/60, start:12/60, end:21/60, delay:18/60,
  pound:30/60, recovery:1.15, crack:30/60, expose:1.65,
  spread:.46, reach:1.35, radius:.35, halfHeight:.30,
} as const;
const {size:[w,h]}=ENEMY_ROSTER.heavy;
const EPS=1e-6, sides=['Left','Right'] as const;
const wind=(value?:number)=>Math.max(HEAVY.windup,value??0);
const rest=(value?:number)=>Math.max(.62,value??HEAVY.recovery);
const delay=(broken:boolean)=>broken?HEAVY.delay:0;
const coreRadius=.53,coreHeight=.34,coreY=-.07;
const core=new Vector3(),tip=new Vector3(),size=new Vector3();

function phase(state:string,t:number,duration:number,broken:boolean){
  if(state==='hoist')return t-duration;
  if(state==='pound')return t;
  if(state==='recover')return HEAVY.pound+delay(broken)+t;
  return HEAVY.pound+HEAVY.delay+1;
}

/** The first landing spends the lid, never the actor. Save the instant
 * of interruption so a stomp while a weight is raised, falling or planted
 * starts the break from that pose. Respawn installs a fresh mind. */
export function landHeavy(e:Enemy,token:object){
  const m=e.mind;
  if(!e.alive||m.volley||!e.stompKill)return;
  m.pathPhase=phase(e.state,e.stateT,wind(e.windup),false);
  m.volley=1;
  m.blockedSpin=token;
  m.locked=m.sweeping=false;
  m.warning=m.recoil=0;
  m.otherHand.makeEmpty();
  e.attackBox?.makeEmpty();
  m.contactBox.makeEmpty();
  e.signal?.hide();
  e.stompKill=e.touchHurt=e.spinKill=false;
  e.spinRecoil=true;
  enter(e,'crack');
}

function lock(e:Enemy){
  const yaw=e.group.rotation.y,c=Math.cos(yaw),s=Math.sin(yaw);
  const m=e.mind,p=e.group.position,{spread,reach}=HEAVY;
  m.origin.set(c*spread+s*reach,0,c*reach-s*spread).add(p);
  m.target.set(-c*spread+s*reach,0,c*reach+s*spread).add(p);
  m.locked=true;
}

/** Start early enough for a runner, but do not swing at a parallel
 * bypass. The velocity estimate decides when to lift, never where to hit. */
export function stepHeavy(e:Enemy,world:Pick<Level,'playerPos'|'projectilePathBlocked'|'nearbyFloorY'>,dt:number){
  const m=e.mind,p=e.group.position,broken=!!m.volley;
  const duration=wind(e.windup);
  if(dt>0){
    e.stateT+=dt;
    if(e.state==='watch'||e.state==='hoist'&&!m.locked){
      const dx=world.playerPos.x-p.x,dz=world.playerPos.z-p.z;
      const d=Math.hypot(dx,dz);
      if(sees(e,world,12,2.8)){
        const yaw=Math.atan2(dx,dz);
        if(d>.8)faceYaw(e,yaw,dt,3.8);
        if(e.state==='watch'&&Math.cos(yaw-e.group.rotation.y)>.84){
          const {x,z}=m.playerVelocity;
          const lead=Math.min(.94,Math.max(0,-(x*dx+z*dz)/Math.max(.01,x*x+z*z)));
          if(Math.hypot(dx+lead*x,dz+lead*z)<=2.25)enter(e,'hoist');
        }
      }
      if(e.state==='hoist'&&e.stateT>=HEAVY.track-EPS)lock(e);
    }else if(e.state==='hoist'&&e.stateT>=duration-EPS){
      enter(e,'pound');
    }else if(e.state==='pound'&&e.stateT>=HEAVY.pound+delay(broken)-EPS){
      m.locked=false;
      enter(e,'recover');
    }else if(e.state==='recover'&&e.stateT>=rest(e.recovery)-EPS){
      enter(e,'watch');
    }else if(e.state==='crack'&&e.stateT>=HEAVY.crack-EPS){
      enter(e,'expose');
    }else if(e.state==='expose'&&e.stateT>=HEAVY.expose-EPS){
      enter(e,'watch');
    }
  }
  m.warning=e.state==='hoist'?ease(e.stateT/duration):0;
  e.stompKill=e.touchHurt=!broken;
  e.spinKill=broken&&e.state!=='crack';
  e.spinRecoil=!e.spinKill;
  e.meleeKill=e.slamKill=false;
}

const leaves=['LeftFrontPlate','RightFrontPlate','LeftRearPlate','RightRearPlate'] as const;
export function buildHeavy(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const lid=joint('Crown',j.Root,0,h);
  // The square pad splits along two seams and folds into a pack. The
  // cyan faces finish against one another, out of sight from both sides.
  for(let i=0;i<leaves.length;i++){
    const side=i%2?-1:1,front=i<2?1:-1;
    const leaf=joint(leaves[i],lid,side*w/4,-.058,front*w/4);
    part(leaf,'box',frame,[w*.5,.096,w*.5],[0,-.01,0]);
    part(leaf,'box',pad,[w*.47,.02,w*.47],[side*.015*w,.048,front*.015*w]);
    const strut=joint(leaves[i]+'Post',j.Root,side*w/4,h-.56,front*w/4);
    part(strut,'pin',metal,[.082,.5,.082],[0,.25,0]);
  }
  const hub=joint('Core',j.Pelvis,0,coreY);
  part(hub,'pin',pad,[2*coreRadius,coreHeight,2*coreRadius]);
  part(hub,'pin',light,[2*coreRadius+.018,.048,2*coreRadius+.018]);
  for(const sign of [-1,1]){
    const ring=joint(sign>0?'UpperBand':'LowerBand',j.Pelvis,0,coreY+sign*.093);
    const diameter=1.16+sign*.035;
    part(ring,'pin',frame,[diameter,.19,diameter]);
    part(ring,'pin',sign>0?metal:hazard,[diameter+.012,.055,diameter+.012],[0,sign*.048,0]);
  }
  const diameter=HEAVY.radius*2;
  for(const side of sides){
    const hand=j[side+'Hand'];
    // The hand socket is the centre of the striking cylinder. The grip
    // is a rigid offset from the wrist, independent of both arm links.
    hand.position.set(0,-.30,.34);
    part(hand,'pin',frame,[.18,.46,.18],[0,.15,-.17],-Math.atan2(.34,.30));
    part(hand,'pin',tool,[diameter,HEAVY.halfHeight*2,diameter]);
    part(hand,'pin',frame,[diameter+.015,.09,diameter+.015],[0,.11,0]);
    part(hand,'pin',hazard,[diameter+.01,.07,diameter+.01],[0,-.235,0]);
  }
}

const goal=new Vector3(),pole=new Vector3(),toChest=new Matrix4(),up=new Quaternion(),axis=new Vector3(0,1,0);
const release=.46;
function weight(clock:number,duration:number){
  return ease(1+clock/duration)*(1-ease((clock-HEAVY.end)/release));
}

/** Shared stride owns the turning footprints. Both boots are down by the
 * plunge. The two wrists solve in the chest frame after pelvic transfer,
 * then undo the chest pitch to keep each sole flat through the impact. */
export function poseHeavy(j:Joints,f:EnemyAnimationFrame,solve:Solve){
  const {state,stateTime:t}=f,breaking=state==='crack',broken=!!f.volley;
  const duration=wind(f.windup),clock=breaking?f.flight??2:phase(state,t,duration,broken);
  const right=broken&&!breaking&&clock>0?Math.max(0,clock-HEAVY.delay):clock;
  const open=breaking?ease(t/.38):broken?1:0;
  const hold=breaking?1-open:1;
  const lift=weight(clock,duration)*hold,late=weight(right,duration)*hold;
  const leftDown=lift*ease(clock/HEAVY.start),rightDown=late*ease(right/HEAVY.start);
  const press=Math.max(leftDown,rightDown),high=Math.max(lift,late)-press;
  const impact=enemyElasticPulse(clock-HEAVY.start,.34)*lift;
  const follow=broken&&!breaking?enemyElasticPulse(right-HEAVY.start,.34)*late:0;
  const crack=breaking?enemyElasticPulse(t,HEAVY.crack):0;
  const block=enemyElasticPulse(BEATS.parry-(f.guardRecoil??0),BEATS.parry);
  const idle=Math.sin(f.time*3.1)*(1-Math.max(lift,late));
  const drive=impact+follow,lean=leftDown-rightDown;
  const {Pelvis,Spine,Chest,Neck,Head,Crown}=j;
  const pitch=.055-.21*high+.39*press+.17*open-.09*crack+.055*block;
  const stretch=flex.idle[0]*idle+flex.impulse[0]*(.34*high-.44*press+.43*drive+.74*crack+.42*block);
  Pelvis.position.set(Pelvis.position.x*.65+.066*lean,
    h*(.434-.065*open+.007*idle-.067*press+.017*high+.018*drive+.045*crack+.017*block),
    .03+.19*press-.055*high-.04*open);
  Spine.scale.set(1-.45*stretch,1+stretch,1-.45*stretch);
  Spine.rotation.set(pitch,0,-.085*lean);
  Chest.rotation.set(0,0,0);
  Chest.scale.set(1,1,1).divide(Spine.scale);
  Neck.rotation.set(-.77*pitch,Neck.rotation.y*(1-Math.max(lift,late)),.065*lean);
  Head.rotation.x=.03*idle-.15*drive-.22*crack;
  j.UpperBand.position.y=coreY+.093+.38*open;
  j.LowerBand.position.y=coreY-.093+.566*open;
  // Keep the whole landing plane square to its world-space bounds.
  // Uncouple only on the stomp. Each telescoping post follows its leaf.
  j.Root.getWorldQuaternion(up);
  const yaw=2*Math.atan2(up.y,up.w);
  const fold=breaking?ease(t/HEAVY.crack):open;
  Crown.rotation.y=-Math.atan2(Math.sin(yaw),Math.cos(yaw))*(1-fold);
  const flare=Math.sin(Math.PI*fold);
  for(let i=0;i<leaves.length;i++){
    const leaf=j[leaves[i]],side=i%2?-1:1,front=i<2?1:-1;
    leaf.position.set(side*(w/4+.55*flare),-.058*(1-fold)+(Pelvis.position.y+.52-h)*fold+.19*flare+.10*crack,
      front*w/4*(1-fold)+(Pelvis.position.z-.64+.065*front)*fold);
    leaf.rotation.set(-front*fold*Math.PI*.5,0,side*.25*flare);
    const post=j[leaves[i]+'Post'];
    post.position.set(Pelvis.position.x+side*.17*fold,Pelvis.position.y+.44,Pelvis.position.z-.14*fold);
    goal.copy(leaf.position).applyQuaternion(Crown.quaternion).add(Crown.position).sub(post.position);
    post.scale.y=goal.length()*2;
    post.quaternion.setFromUnitVectors(axis,goal.normalize());
  }
  Chest.updateWorldMatrix(true,false);
  toChest.copy(Chest.matrixWorld).invert().multiply(j.Root.matrixWorld);
  up.copy(Spine.quaternion).invert();
  for(const side of sides){
    const left=side==='Left',sign=left?1:-1,down=left?leftDown:rightDown;
    const raised=(left?lift:late)-down,loose=1-raised-down;
    const wrist=j[side+'Wrist'],hand=j[side+'Hand'];
    goal.set(sign*((.94+.05*open)*loose+1.07*raised+HEAVY.spread*down),
      (.70+.023*idle-.145*open+.12*crack+.05*block)*loose+(1.46-.25*press)*raised+HEAVY.halfHeight*down,
      (.54+.07*open-.08*crack)*loose+.72*raised+HEAVY.reach*down);
    goal.sub(hand.position).applyMatrix4(toChest);
    pole.set(sign*1.3,-.24,-1);
    solve(j[side+'Shoulder'],j[side+'Elbow'],wrist,goal,h*.255,sign,true,pole);
    wrist.quaternion.multiply(up);
  }
}

/** The armour has an inset body under the broad flat lid. Once opened,
 * only the low hub accepts a spin, never either hand or the folded plates. */
export function fitHeavyBoxes(e:Enemy){
  const m=e.mind,j=e.visual.joints;
  j.Core.getWorldPosition(core);
  if(m.volley){
    m.contactBox.makeEmpty();
    m.targetBox.setFromCenterAndSize(core,size.set(2*coreRadius+.24,coreHeight+.13,2*coreRadius+.24));
    e.box.max.y=j.Head.getWorldPosition(tip).y+.115*h;
  }else{
    m.contactBox.setFromCenterAndSize(core,size.set(1.01,1.16,1.01));
    m.contactBox.min.y=e.group.position.y+.14;
  }
  m.sweeping=false;
  if(e.state!=='pound')return;
  for(const side of sides){
    const t=e.stateT-(side==='Left'?0:delay(!!m.volley));
    if(t<HEAVY.start-EPS||t>HEAVY.end+EPS||!e.visual.getAttackPosition(tip,side))continue;
    const box=side==='Left'?m.otherHand:(e.attackBox??=new Box3());
    box.setFromCenterAndSize(tip,size.set(2*HEAVY.radius,2*HEAVY.halfHeight,2*HEAVY.radius));
    m.sweeping=true;
  }
}

/** A low cylinder cannot nick the torso above a jump or the empty
 * corner of its box. Cover can also fall between a weight and the player. */
export function heavyHits(e:Enemy,player:Box3,origin?:Vector3,world?:Pick<Level,'projectilePathBlocked'>){
  if(!e.mind.sweeping)return false;
  for(const side of sides){
    const box=side==='Left'?e.mind.otherHand:e.attackBox;
    if(!box?.intersectsBox(player))continue;
    box.getCenter(tip);
    const dx=Math.max(0,player.min.x-tip.x,tip.x-player.max.x);
    const dz=Math.max(0,player.min.z-tip.z,tip.z-player.max.z);
    if(dx*dx+dz*dz>HEAVY.radius**2||world?.projectilePathBlocked(tip,player.getCenter(core).setY(tip.y)))continue;
    origin?.copy(tip);
    return true;
  }
  return false;
}

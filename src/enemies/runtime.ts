import * as T from 'three';
import { createRig } from './rig';
import { createCarrierGrip } from './carrierGrip';
import { createHighPunch } from './highPunch';
import { createSpring } from './spring';
import { poseShutters } from './shutters';
import { poseRam } from './ram';
import { poseBounder } from './bounder';
import { poseBurst } from './burst';
import { poseSentry } from './sentry';
import { poseSweeper } from './sweeper';
import { poseSpinner } from './spinner';
import { posePulse } from './pulse';
import { poseDropper } from './dropper';
import { poseBurrower } from './burrower';
import { createHunter } from './hunter';
import { createShover } from './shover';
import { poseAirlane } from './airlane';
import { createGuard } from './guard';
import { poseSlider } from './slider';
import { poseSpiker } from './spiker';
import { poseStompOnly } from './stompOnly';
import { createDuelist } from './duelist';
import { poseFuse } from './fuse';
import { poseNest } from './nest';
import { poseClamps } from './clamps';
import { poseCable } from './cable';
import { poseSeeker } from './seeker';
import { poseMortar } from './mortar';
import { poseDisc } from './disc';
import { createPounce } from './pounce';
import { createIntercept } from './intercept';
import { poseSwoop } from './swoop';
import { createRunner } from './runner';
import { createOrbit } from './orbit';
import { createPursuer } from './pursuer';
import { poseCrossing } from './crossing';
import { poseAntiAir } from './antiAir';
import { poseJet } from './jet';
import { poseHeavy } from './heavy';
import { posePress } from './press';
import type { EnemyAnimationFrame, EnemyVisual, RigKind } from './types';
import { flex, enemyElasticPulse } from './elasticity';
import { ease } from './motion';
import { poseGrindosaurus } from './grindosaurus';
import { poseLeaper } from './leaper';
import { poseSkimmer } from './skimmer';
import { createStride } from './stride';

const down=new T.Vector3(0,-1,0);
const {damp,clamp}=T.MathUtils;
const axis=new T.Vector3(), bend=new T.Vector3(), dir=new T.Vector3();
const q=new T.Quaternion();
const target=new T.Vector3();
const sides=['Left','Right'] as const;

/** Two equal rigid links. The goal and pole are in the parent's frame.
 * A small knee bend avoids the straight-limb singularity. */
function solve(a:T.Bone,b:T.Bone,end:T.Bone,goal:T.Vector3,length:number,pole:number,arm=false,armPole?:T.Vector3){
  axis.subVectors(goal,a.position);
  const d=clamp(axis.length(),.001,length*1.999);
  axis.normalize();
  if(armPole)bend.copy(armPole);
  else if(arm)bend.set(pole,-1,-.35);
  else bend.set(0,0,pole);
  bend.addScaledVector(axis,-bend.dot(axis));
  if(bend.lengthSq()<1e-8)bend.set(1,0,0);
  bend.setLength(Math.sqrt(Math.max(0,length*length-d*d/4)));
  a.quaternion.setFromUnitVectors(down,dir.copy(axis).multiplyScalar(d/2).add(bend).normalize());
  q.setFromUnitVectors(down,dir.copy(axis).multiplyScalar(d/2).sub(bend).normalize());
  b.quaternion.copy(a.quaternion).invert().multiply(q);
  end.quaternion.copy(q).invert();
}

export function createEnemyVisual(kind:RigKind):EnemyVisual {
  const {group,body,mesh,skeleton,joints:j,legs,rig,w,h,hipY,ankleY,boneLength,armLength}=createRig(kind);
  const grip=kind==='carrier'?createCarrierGrip(group,j,w):undefined;
  const hunter=kind==='hunter'?createHunter(group,j,armLength,solve):undefined;
  const guard=kind==='guard'?createGuard(group,j,armLength,solve):undefined;
  const shover=kind==='shover'?createShover(group,j,armLength,solve):undefined;
  const duelist=kind==='duelist'?createDuelist(group,j,armLength,solve):undefined;
  const punch=kind==='striker'?createHighPunch(group,j):undefined;
  const planted:Record<string,boolean>={};
  const specialist=kind==='runner'?createRunner(group,j,planted,solve):
    kind==='intercept'?createIntercept(group,j,planted,solve):
    kind==='orbit'?createOrbit(group,j,planted,solve):
    kind==='pursuer'?createPursuer(group,j,planted,solve):
    kind==='pounce'?createPounce(group,j,planted,solve):undefined;
  const stride=legs.length&&!specialist?createStride(kind,group,j,legs,planted,solve,w,h,hipY,ankleY,boneLength):undefined;
  let gaze=0;
  // Only the mobile spring needs this second gameplay form.
  const spring=kind==='turtle'?createSpring(j,h):undefined;
  if(spring)group.add(spring.group);
  function reset(){
    skeleton.pose();
    stride?.reset();gaze=0;
    body.rotation.set(0,0,0);
    mesh.visible=true;
    spring?.reset();
    specialist?.reset();
    mesh.material.emissive.set(0);
  }

  function walk(dt:number,f:EnemyAnimationFrame,wind:number,impulse:number){
    const {wave,sway,motion,drop,turn}=stride!.sample(dt,f);
    const idle=Math.sin(f.time*3.6);
    const compression=.105*wind+.035*(motion-Math.abs(sway));
    j.Pelvis.position.y=hipY+h*(.012*idle-compression+.03*impulse)-drop;
    j.Pelvis.position.x=sway*w*.025;
    const extension=flex.idle[0]*idle*(1-motion)+flex.walk[0]*wave*motion+flex.impulse[0]*impulse-.09*wind;
    j.Spine.scale.set(1-extension*.45,1+extension,1-extension*.45);
    j.Spine.rotation.set(-.21*wind+.1*motion+.18*(f.guardRecoil??0),sway*.10,-sway*.05);
    const attack=!punch&&(f.state==='strike'||f.state==='swipe');
    const drive=attack?ease(f.stateTime/.105)*(1-ease((f.stateTime-.184)/.156)):0;
    j.Chest.rotation.set(.29*drive+(!punch&&f.state==='recover'?.2*(1-ease(f.stateTime/.58)):0),0,0);
    const look=f.locked?0:f.lookYaw??0;
    gaze=damp(gaze,clamp(Math.atan2(Math.sin(look),Math.cos(look)),-.72,.72)*(f.alert??0),10,dt);
    j.Neck.rotation.set(-.12*motion+.22*wind,gaze*(1-drive),-.07*sway);
    j.Head.rotation.x=.045*idle+.08*impulse;
    if(kind==='press')posePress(j,f);
    if(kind==='heavy')poseHeavy(j,f,solve);
    punch?.pose(f);
    spring?.alignPad();

    if(kind==='fuse')poseFuse(j,f);
    if(kind==='stompOnly')poseStompOnly(j,f);
    if(kind==='slider')poseSlider(j,f,solve,wave,sway,motion,turn);
    guard?.(f);
    hunter?.(f,wave,sway,motion,turn,drop);
    shover?.(f);
    duelist?.(f);
    if(kind==='grindosaurus')poseGrindosaurus(j,f);
    stride!.plant(f);
    if(duelist||guard||shover||hunter||kind==='slider'||kind==='heavy')return;
    if(rig==='quadruped')return;
    if(kind==='shutters')return poseShutters(j,f,solve);
    for(const side of sides){
      const a=j[side+'Shoulder'], b=j[side+'Elbow'], hand=j[side+'Wrist'];
      const sign=side==='Left'?1:-1;
      const power=side==='Right'?drive:0;
      target.copy(a.position);
      target.x+=sign*(power*-.23+wind*.09);
      target.y+=armLength*(-1.34+.55*wind);
      target.z+=armLength*(.17+.59*wave*motion*sign-.33*wind);
      target.y=T.MathUtils.lerp(target.y,a.position.y-.18,power);
      target.z=T.MathUtils.lerp(target.z,1.93*armLength,power);
      const held=grip?.(f,side,target)??punch?.arm(side,target)??0;
      solve(a,b,hand,target,armLength,sign,true,punch?.pole(side));
      hand.rotation.y+=sign*.1*(1-power)*(1-held);
    }
  }

  function update(dt:number,f:EnemyAnimationFrame){
    const t=f.stateTime, state=f.state, wind=f.warning??0;
    const impulse=state==='grounded'||state==='recover'||state==='reel'||state==='fire'?
      enemyElasticPulse(t,state==='fire'?.21:.4):0;
    if(spring){
      spring.group.visible=state==='shell';mesh.visible=!spring.group.visible;
      if(spring.group.visible){spring.update(t);return;}
    }
    const flash=wind*.45+Math.max(0,(f.guardRecoil??0)*2.4);
    mesh.material.emissive.setRGB(flash,flash*.32,flash*.04);
    if(specialist)return specialist.update(dt,f);
    if(legs.length){
      walk(dt,f,punch?0:wind,punch?0:impulse);
      if(kind==='spiker')poseSpiker(j,f);
      if(kind==='ram')poseRam(j,f);
      if(kind==='bounder'&&state!=='patrol'){
        poseBounder(j,f);
        planted.LeftAnkle=planted.RightAnkle=state!=='vault';
      }
    }
    else if(kind==='crossing')poseCrossing(j,f,planted);
    else if(kind==='antiAir')poseAntiAir(j,f);
    else if(kind==='jet')poseJet(j,f);
    else if(kind==='cable')poseCable(j,f);
    else if(kind==='clamps')poseClamps(j,f);
    else if(kind==='nest')poseNest(j,f);
    else if(kind==='disc')poseDisc(j,f);
    else if(kind==='seeker')poseSeeker(j,f);
    else if(kind==='sentry')poseSentry(j,f);
    else if(kind==='burst')poseBurst(j,f);
    else if(kind==='mortar')poseMortar(j,f);
    else if(kind==='spinner'){
      poseSpinner(j,f);
    }else if(kind==='sweeper'){
      poseSweeper(j,f);
    }else if(kind==='burrower'){
      poseBurrower(j,f,mesh);
    }else if(kind==='dropper'){
      poseDropper(j,f);
    }else if(kind==='pulse'){
      posePulse(j,f);
    }else if(kind==='airlane'){
      poseAirlane(j,f);
    }else if(kind==='swoop'){
      poseSwoop(j,f);
    }else if(kind==='leaper'){
      poseLeaper(j,f);
    }else if(kind==='skimmer'){
      poseSkimmer(j,f);
    }
  }
  function sample(name:string,at:T.Vector3) {
    const socket=j[name];
    if(!socket)return false;
    socket.getWorldPosition(at);
    return true;
  }
  return {group,body,joints:j,skeleton,planted,reset,update,ready:Promise.resolve(),
    getMuzzlePosition:at=>sample('Muzzle',at),
    getAttackPosition:(at,side='Right')=>sample(hunter&&side==='Right'?'Club':side+'Hand',at),
    dispose(){
      skeleton.dispose();
      group.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();o.material.dispose();}});
      group.removeFromParent();
    },
  };
}

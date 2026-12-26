import * as T from 'three';
import { createRig } from './rig';
import type { EnemyAnimationFrame, EnemyVisual, RigKind } from './types';
import { flex, enemyElasticPulse } from './elasticity';
import { ease } from './motion';
import { leaperPitch } from './leaper';

const tau=Math.PI*2;
const down=new T.Vector3(0,-1,0);
const {damp,clamp}=T.MathUtils;
const axis=new T.Vector3(), bend=new T.Vector3(), dir=new T.Vector3();
const q=new T.Quaternion(), inv=new T.Quaternion();
const target=new T.Vector3(), origin=new T.Vector3();
const sides=['Left','Right'] as const;

/** Two equal rigid links. The goal and pole are in the parent's frame.
 * A small knee bend avoids the straight-limb singularity. */
function solve(a:T.Bone,b:T.Bone,end:T.Bone,goal:T.Vector3,length:number,pole:number,arm=false){
  axis.subVectors(goal,a.position);
  const d=clamp(axis.length(),.001,length*1.999);
  axis.normalize();
  if(arm)bend.set(pole,-1,-.35);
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
  const planted:Record<string,boolean>={};
  const steps=legs.map(leg=>({...leg,anchor:new T.Vector3(),valid:false}));
  let phase=0, motion=0, gaze=0, lastYaw=0, started=false;
  const stride=boneLength*1.92;
  // Only the mobile spring needs this second gameplay form.
  const spring=kind==='turtle'?new T.Group():undefined;
  if(spring){
    group.add(spring);spring.visible=false;
    for(const [y,sy,colour] of [[.11,.22,0x263651],[.68,1,0x617b98],[1.26,.28,0x39e1ce]]){
      const block=new T.Mesh(new T.BoxGeometry(sy===1?1.24:1.65,sy,sy===1?1.5:2),new T.MeshStandardMaterial({color:colour}));
      block.position.y=y;block.castShadow=true;spring.add(block);
    }
  }
  function reset(){
    skeleton.pose();
    phase=motion=gaze=0;started=false;
    body.rotation.set(0,0,0);
    mesh.visible=true;
    if(spring)spring.visible=false;
    mesh.material.emissive.set(0);
    for(const step of steps){step.valid=false;planted[step.ankle.name]=true;}
  }

  function walk(dt:number,f:EnemyAnimationFrame,wind:number,impulse:number){
    const yaw=group.rotation.y, delta=started?yaw-lastYaw:0;
    lastYaw=yaw;started=true;
    const turn=Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)));
    const travel=f.speed*dt+turn*w*.31;
    const pace=dt?Math.min(1,travel/dt/1.2):0;
    motion=damp(motion,pace,18,dt);
    phase=(phase+travel/stride)%1;
    const wave=Math.sin(phase*tau), sway=Math.cos(phase*tau)*motion;
    const idle=Math.sin(f.time*3.6);
    const crouch=f.state==='tuck'?ease(f.stateTime/.13)*(1-ease((f.stateTime-.57)/.27)):0;
    const compression=.105*wind+.105*crouch+.035*(1-Math.abs(wave))*motion;
    j.Pelvis.position.y=hipY+h*(.012*idle-compression+.03*impulse);
    j.Pelvis.position.x=sway*w*.025;
    const extension=flex.idle[0]*idle*(1-motion)+flex.walk[0]*wave*motion+flex.impulse[0]*impulse-.09*wind;
    j.Spine.scale.set(1-extension*.45,1+extension,1-extension*.45);
    j.Spine.rotation.set(-.21*wind+.1*motion+.18*(f.guardRecoil??0),sway*.10,-sway*.05);
    const attack=f.state==='strike'||f.state==='swipe';
    const drive=attack?ease(f.stateTime/.105)*(1-ease((f.stateTime-.184)/.156)):0;
    j.Chest.rotation.set(.29*drive+(f.state==='recover'?.2*(1-ease(f.stateTime/.58)):0),kind==='striker'?.36*drive:0,0);
    const look=f.lookYaw??0;
    gaze=damp(gaze,clamp(Math.atan2(Math.sin(look),Math.cos(look)),-.72,.72)*(f.alert??0),10,dt);
    j.Neck.rotation.set(-.12*motion+.22*wind,gaze*(1-drive),-.07*sway);
    j.Head.rotation.x=.045*idle+.08*impulse;

    // Record the planted target in world space. Turns and sidesteps transform
    // it into the new pelvis frame instead of dragging the sole with the root.
    inv.copy(group.quaternion).invert();
    for(const leg of steps){
      const u=(phase+leg.phase)%1, swing=u>.53 && travel>1e-6;
      const lift=swing?Math.sin(Math.PI*(u-.53)/.47):0;
      const strideZ=swing?ease((u-.53)/.47)-.5:.5-u/.53;
      origin.copy(j.Pelvis.position).add(leg.hip.position);
      target.set(leg.hip.position.x,ankleY,leg.hip.position.z+strideZ*stride*.53*motion);
      if(!leg.valid || swing){
        leg.anchor.copy(target).applyQuaternion(group.quaternion).add(group.position);
        leg.valid=true;
      }
      target.copy(leg.anchor).sub(group.position).applyQuaternion(inv);
      // No long-distance stretching during teleports or a turn on the spot.
      if(Math.hypot(target.x-origin.x,target.z-origin.z)>boneLength*1.04){
        target.set(leg.hip.position.x,ankleY,leg.hip.position.z);
        leg.anchor.copy(target).applyQuaternion(group.quaternion).add(group.position);
      }
      target.y=ankleY+h*.115*lift;
      target.sub(j.Pelvis.position);
      solve(leg.hip,leg.knee,leg.ankle,target,boneLength,leg.hip.name.startsWith('Hind')?-1:1);
      leg.toe.rotation.x=.31*lift;
      planted[leg.ankle.name]=!swing;
    }
    if(rig==='quadruped')return;
    for(const side of sides){
      const a=j[side+'Shoulder'], b=j[side+'Elbow'], hand=j[side+'Wrist'];
      const sign=side==='Left'?1:-1;
      const both=kind==='shover'||kind==='guard';
      const power=both||side==='Right'?drive:0;
      const ready=kind==='guard'&&f.state!=='recover';
      const reach=ready?.58:f.holding?.86:.17;
      target.copy(a.position);
      target.x+=sign*(f.holding?.14:power*-.23+wind*.09);
      target.y+=armLength*(f.holding?-.3:ready?-.35:(both?-.78:-1.34)+.55*wind);
      target.z+=armLength*(reach+.59*wave*motion*sign-.33*wind);
      target.y=T.MathUtils.lerp(target.y,a.position.y+(kind==='striker'?.50:-.18),power);
      target.z=T.MathUtils.lerp(target.z,1.93*armLength,power);
      solve(a,b,hand,target,armLength,sign,true);
      hand.rotation.y+=sign*.1*(1-power);
    }
  }

  function update(dt:number,f:EnemyAnimationFrame){
    const t=f.stateTime, state=f.state, wind=f.warning??0;
    const impulse=state==='grounded'||state==='recover'||state==='reel'||state==='fire'?
      enemyElasticPulse(t,state==='fire'?.21:.4):0;
    if(spring){
      spring.visible=state==='shell';mesh.visible=!spring.visible;
      if(spring.visible){
        const pulse=enemyElasticPulse(t,.45);
        spring.children[1].scale.y=1+pulse*.19;
        spring.children[1].position.y=.68+pulse*.095;
        spring.children[2].position.y=1.26+pulse*.19;
        return;
      }
    }
    const flash=wind*.45+Math.max(0,(f.guardRecoil??0)*2.4);
    mesh.material.emissive.setRGB(flash,flash*.32,flash*.04);
    if(legs.length)walk(dt,f,wind,impulse);
    else if(rig==='turret'){
      j.Trunnion.rotation.x=-(f.aimPitch??0);
      j.Barrel.position.z=w*(.26-.095*wind+.18*impulse);
      j.Turntable.position.y=h*(.32-.05*wind+.035*impulse);
    }else if(rig==='rotor'){
      j.Hub.rotation.y=f.time*11;
      for(let i=0;i<4;i++)j['Arm'+i].scale.z=.02+.98*(f.blades??0);
    }else if(rig==='piston'){
      const compression=1-.39*wind+.2*impulse;
      j.Shaft.scale.y=compression;
      j.Cap.scale.y=1/compression;
      j.Cap.rotation.y=f.time*.62+wind*1.6;
    }else{
      const flutter=Math.sin(f.time*(rig==='glider'?10:5));
      j.Centre.rotation.x=kind==='leaper'?-leaperPitch(f.verticalVelocity):-.16*wind;
      j.LeftFin.rotation.z=.56*flutter;j.RightFin.rotation.z=-.56*flutter;
      if(j.Tail){j.Tail.rotation.y=.41*flutter;j.TailTip.rotation.y=.55*Math.sin(f.time*5-.9);}
      else j.Centre.position.y=h*.5+.042*flutter;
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
    getAttackPosition:(at,side='Right')=>sample(side+'Hand',at),
    dispose(){
      skeleton.dispose();
      group.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();o.material.dispose();}});
      group.removeFromParent();
    },
  };
}

import { frame, metal as steel, pad, hazard, tool, light, type Part, type Joint, type Joints, type Solve } from './proxy';
import { Matrix4, Vector3 } from 'three';
import type { Enemy } from '../level';
import type { EnemyAnimationFrame } from './types';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';

const tell=.6;

/** The lane and the armour clock run independently. The warning is part
 * of the opening, so a jump started as the walker braces can still land. */
export function stepShutters(e:Enemy,dt:number){
  const cycle=Math.max(2.4,e.cycle??3.2), sealed=cycle*5/16;
  const duration=e.state==='open'?cycle-sealed-tell:e.state==='brace'?tell:sealed;
  e.stateT+=dt;
  if(e.stateT>=duration-1e-6){
    e.stateT=Math.max(0,e.stateT-duration);
    e.state=e.state==='open'?'brace':e.state==='brace'?'sealed':'open';
  }
  e.spinKill=e.stompKill=e.meleeKill=e.slamKill=e.state!=='sealed';
  e.touchHurt=true;
  e.spinRecoil=false;
  e.mind.warning=e.state==='brace'?ease(e.stateT/tell):0;
  // Only retract after actually sealing. A fresh patrol starts unfolded.
  e.mind.blades=e.state==='sealed'?1:Math.max(0,e.mind.blades-dt/.22);
}

const sides=['Left','Right'] as const;
const point=.19, tooth=.17;

/** Each gauntlet carries a folded front and back plate. They meet down the
 * centre as the walker braces. The crown and all four faces spring out on
 * the same tick. The hands stay on the inner handles throughout the stride. */
export function buildShutters(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const cap=joint('Helmet',j.Root,0,.955*h);
  part(cap,'pin',frame,[.43*w,.106*h,.43*w],[0,-.055*h,0]);
  part(cap,'pin',steel,[.66*w,.08*h,.66*w],[0,-.045*h,0]);
  part(cap,'pin',frame,[.76*w,.046*h,.76*w],[0,-.023*h,0]);
  const lid=joint('LandingPad',j.Root,0,h);
  part(lid,'pin',pad,[.71*w,.045*h,.71*w],[0,-.025*h,0]);
  part(lid,'pin',frame,[.4*w,.006*h,.4*w],[0,-.004*h,0]);
  part(lid,'pin',pad,[.245*w,.006*h,.245*w],[0,-.003*h,0]);

  const crown=joint('CrownSpikes',j.Root,0,h);
  part(crown,'pin',hazard,[.83*w,.044*h,.83*w],[0,-(point+.004)*h,0]);
  for(const x of [-1,1])for(const z of [-1,1]){
    part(crown,'tip',hazard,[.24*w,point*h,.24*w],[x*.195*w,-point*.5*h,z*.195*w]);
    part(crown,'tip',light,[.085*w,point*.33*h,.085*w],[x*.195*w,-point*.165*h,z*.195*w]);
  }

  for(const side of sides){
    const sign=side==='Left'?1:-1;
    const plate=joint(side+'Shutter',j.Root,sign*.31*w,.56*h);
    part(plate,'box',frame,[.106*w,.48*h,.706*w]);
    part(plate,'box',steel,[.05*w,.397*h,.628*w],[sign*.038*w,0,0]);
    for(const y of [-1,1])
      part(plate,'box',tool,[.13*w,.036*h,.71*w],[0,y*.182*h,0]);
    const grip=joint(side+'Grip',plate,-sign*.093*w);
    part(grip,'pin',tool,[.067*w,.25*h,.067*w]);
    const strip=joint(side+'Band',plate,sign*.064*w);
    part(strip,'box',pad,[.012*w,.125*h,.62*w]);

    const spikes=joint(side+'Spikes',plate,sign*.06*w);
    spikes.rotation.z=-sign*Math.PI/2;
    part(spikes,'box',hazard,[.203*h,.023*w,.635*w]);
    for(const z of [-1,1]){
      part(spikes,'pin',frame,[.246*w,.036*w,.246*w],[0,.002*w,z*.153*w]);
      part(spikes,'tip',hazard,[.25*w,.13*w,.25*w],[0,.065*w,z*.153*w]);
      part(spikes,'tip',light,[.086*w,.043*w,.086*w],[0,.1085*w,z*.153*w]);
    }

    const leaves=joint(side+'Plates',plate,sign*.05*w);
    const teeth=joint(side+'Teeth',leaves);
    for(const z of [-1,1]){
      part(leaves,'box',frame,[.36*w,.47*h,.075*w],[-sign*.18*w,0,z*.312*w]);
      part(leaves,'box',steel,[.30*w,.40*h,.03*w],[-sign*.18*w,0,z*.347*w]);
      part(leaves,'box',tool,[.032*w,.47*h,.033*w],[-sign*.326*w,0,z*.349*w]);
      part(teeth,'pin',hazard,[.26*w,.04*w,.26*w],[-sign*.18*w,0,z*.368*w],z*Math.PI/2);
      part(teeth,'tip',hazard,[.29*w,tooth*w,.29*w],[-sign*.18*w,0,z*(.5-tooth/2)*w],z*Math.PI/2);
      part(teeth,'tip',light,[.1*w,.055*w,.1*w],[-sign*.18*w,0,z*.4725*w],z*Math.PI/2);
    }
  }
}

const toChest=new Matrix4(), wrist=new Vector3(), elbow=new Vector3();
export function poseShutters(j:Joints,f:EnemyAnimationFrame,solve:Solve){
  const [w,h]=ENEMY_ROSTER.shutters.size;
  const t=f.stateTime, sealed=f.state==='sealed', brace=f.state==='brace';
  const fold=sealed?1:brace?ease(t/tell):ease(f.blades??0);
  const settle=sealed||f.blades?enemyElasticPulse(t,.22):0;
  const duck=flex.impulse[0]*(fold-.45*settle);
  j.Spine.scale.y-=duck;
  j.Spine.scale.x+=.45*duck;
  j.Spine.scale.z+=.45*duck;
  j.Chest.scale.set(1-.33*fold,1,1-.13*fold);
  j.Neck.position.set(0,h*(.065-.117*fold),h*(.045-.035*fold));

  // Keep a flat target up to and including the last warning frame. The
  // helmet sinks under the rising tips, leaving the same contact height.
  const points=sealed?.65+.35*ease(t/.09):.001;
  j.LandingPad.scale.setScalar(sealed?.001:1);
  j.LandingPad.position.y=h*(sealed?.7:1);
  j.CrownSpikes.scale.set(sealed?1:.001,points,sealed?1:.001);
  j.CrownSpikes.position.y=sealed?h:.91*h;
  j.Helmet.position.y=h*(sealed?1-point*points:.955);
  const width=1+.19*fold;
  j.Helmet.scale.set(width,1+.4*fold,width);

  j.Chest.updateWorldMatrix(true,false);
  toChest.copy(j.Chest.matrixWorld).invert().multiply(j.Root.matrixWorld);
  for(const side of sides){
    const sign=side==='Left'?1:-1, plate=j[side+'Shutter'];
    // Carry the folded guards opposite the swinging feet. Pull them
    // together before the teeth can emerge from their sockets.
    const stride=j.Root.worldToLocal(j[side+'Ankle'].getWorldPosition(wrist)).z;
    plate.position.set(sign*w*(.38-.07*fold),h*(.41+.15*fold+.012*settle),
      (.04*w-.52*stride)*(1-fold));
    plate.scale.set(1,.6+.4*fold,.5+.5*fold);
    j[side+'Plates'].scale.x=.001+.999*ease((fold-.35)/.65);
    j[side+'Band'].scale.setScalar(sealed?.001:1);
    j[side+'Teeth'].scale.setScalar(sealed?1:.001);
    j[side+'Spikes'].scale.setScalar(sealed?1:.001);

    const shoulder=j[side+'Shoulder'], forearm=j[side+'Elbow'];
    wrist.copy(j[side+'Grip'].position).add(plate.position)
      .applyMatrix4(toChest).sub(j[side+'Hand'].position);
    elbow.set(-.48*sign,-.58,-1);
    solve(shoulder,forearm,j[side+'Wrist'],wrist,-forearm.position.y,sign,true,elbow);
  }
}

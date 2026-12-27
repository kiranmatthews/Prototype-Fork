import { frame, metal as steel, pad, hazard, tool, type Part, type Joint, type Joints, type Solve } from './proxy';
import { Matrix4, Vector3 } from 'three';
import type { Enemy } from '../level';
import type { EnemyAnimationFrame } from './types';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';

const transfer=.3, tell=.22;

/** The turn at the end of the lane and the armour clock are independent.
 * Even a very short authored cycle leaves time to jump or run into a slide. */
export function stepShutters(e:Enemy,dt:number){
  const hold=Math.max(.85,(e.cycle??3.2)/2-transfer);
  const fixed=e.state==='pad'||e.state==='feet', duration=fixed?hold:transfer;
  e.stateT+=dt;
  if(e.stateT>=duration-1e-6){
    e.stateT=Math.max(0,e.stateT-duration);
    e.state=e.state==='pad'?'lift':e.state==='lift'?'feet':e.state==='feet'?'lower':'pad';
  }

  // Check the resulting pose. Both counters work during the entire handover.
  e.stompKill=e.state!=='feet';
  e.meleeKill=e.state!=='pad';
  e.touchHurt=e.spinRecoil=true;
  e.spinKill=false;
  const moving=e.state==='lift'||e.state==='lower';
  e.mind.warning=.48*(moving?1-ease(e.stateT/.13):ease((e.stateT-hold+tell)/tell));
}
const reach=.45, thickness=.056, pivot=.455, bottom=.11;

/** The hinge runs across the short end of the plate. Its outside face becomes
 * the top of the roof. The recessed centre of the roof receives the pad. */
export function buildShutters(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const lid=joint('LandingPad',j.Root,0,h);
  part(lid,'pin',frame,[.51*w,.19*h,.51*w],[0,-.15*h,0]);
  part(lid,'pin',frame,[.82*w,.046*h,.82*w],[0,-.071*h,0]);
  part(lid,'pin',pad,[.8*w,.046*h,.8*w],[0,-.025*h,0]);
  part(lid,'pin',frame,[.45*w,.008*h,.45*w],[0,-.005*h,0]);
  part(lid,'pin',pad,[.27*w,.008*h,.27*w],[0,-.004*h,0]);

  const d=thickness*h, length=reach*w;
  for(const sign of [1,-1]){
    const side=sign>0?'Left':'Right';
    const plate=joint(side+'Shutter',j.Root,sign*pivot*w,bottom*h);
    part(plate,'box',frame,[d*1.55,length*.98,w*.79],[0,length*.49,0]);
    part(plate,'box',steel,[d*.36,length*.67,w*.7],[sign*.78*d,length*.55,0]);
    part(plate,'box',hazard,[d*.43,length*.21,w*.79],[sign*.785*d,length*.895,0]);
    // The folded ends protect the approaches from the front and back.
    for(const z of [-.39*w,.39*w]){
      part(plate,'box',frame,[.19*w,length*.98,.06*w],[-sign*.05*w,length*.49,z]);
      part(plate,'box',hazard,[.197*w,length*.21,.069*w],[-sign*.05*w,length*.895,z]);
    }
    part(plate,'pin',tool,[2*d,w*.88,2*d],[0,d,0],Math.PI/2);
    part(plate,'pin',frame,[d,w*.9,d],[0,d,0],Math.PI/2);
    const grip=joint(side+'Grip',plate,-sign*.116*w,.32*length,.18*w);
    part(grip,'box',tool,[.115*w,.088*h,.106*w],[sign*.047*w,0,0]);

    // Extend the cyan cuffs out of the boots. The ankle solve keeps them
    // clear of the ground through the deepest crouch and the turn.
    const cuff=joint(side+'Cuff',j[side+'Ankle']);
    part(cuff,'pin',pad,[.286*w,.163*h,.286*w],[0,.073*h,0]);
    part(cuff,'pin',frame,[.292*w,.024*h,.292*w],[0,.023*h,0]);
  }
}

const toChest=new Matrix4(), wrist=new Vector3(), elbow=new Vector3();
function arm(j:Joints,left:boolean,rise:number,solve:Solve){
  const plate=left?j.LeftShutter:j.RightShutter, grip=left?j.LeftGrip:j.RightGrip;
  const shoulder=left?j.LeftShoulder:j.RightShoulder, forearm=left?j.LeftElbow:j.RightElbow;
  const end=left?j.LeftWrist:j.RightWrist, hand=left?j.LeftHand:j.RightHand, sign=left?1:-1;
  // The shared solve leaves the wrist upright in chest space. Compensate
  // for the hand offset after removing the spine's lean and compression.
  wrist.copy(grip.position).applyQuaternion(plate.quaternion).add(plate.position)
    .applyMatrix4(toChest).sub(hand.position);
  elbow.set((.22+.48*rise)*sign,-.41-.7*rise,-1+.96*rise);
  solve(shoulder,forearm,end,wrist,-forearm.position.y,sign,true,elbow);
}

export function poseShutters(j:Joints,f:EnemyAnimationFrame,solve:Solve){
  const {size:[w,h]}=ENEMY_ROSTER.shutters;
  const t=f.stateTime, rise=f.state==='feet'?1:f.state==='lift'?ease(t/transfer):
    f.state==='lower'?1-ease(t/transfer):0;
  // Swing out first to clear the torso, then slide the two leaves together.
  // Follow the outermost corner so even a tilted leaf stays below the lid.
  const angle=Math.PI/2*ease((rise-.2)/.8);
  const high=h-thickness*h*Math.sin(angle)-reach*w*Math.cos(angle);
  const x=w*(pivot+.29*4*rise*(1-rise)), y=bottom*h+(high-bottom*h)*ease(rise/.55);
  j.LeftShutter.position.set(x,y,0);
  j.RightShutter.position.set(-x,y,0);
  j.LeftShutter.rotation.z=angle;
  j.RightShutter.rotation.z=-angle;
  const open=.32+.68*ease(rise/.32);
  j.LeftCuff.scale.setScalar(open);
  j.RightCuff.scale.setScalar(open);
  const close=ease((rise-.55)/.29), radius=1-.58*close;
  j.LandingPad.scale.set(radius,1,radius);
  j.LandingPad.position.y=h*(1-.126*close);
  const settle=f.state==='feet'||f.state==='pad'?enemyElasticPulse(t,.25):0;
  const duck=flex.impulse[0]*(.73*rise-.36*settle);
  j.Spine.scale.y-=duck;
  j.Spine.scale.x+=.45*duck;
  j.Spine.scale.z+=.45*duck;
  j.Neck.position.set(0,h*(.09-.079*rise),h*(.041+.064*rise));
  j.Chest.updateWorldMatrix(true,false);
  toChest.copy(j.Chest.matrixWorld).invert().multiply(j.Root.matrixWorld);
  arm(j,true,rise,solve);
  arm(j,false,rise,solve);
}

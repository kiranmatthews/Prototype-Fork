import { frame, metal, pad, hazard, tool, type Part, type Joint, type Joints } from './proxy';
import type { Enemy } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { BEATS, enter } from './tactics';
import type { EnemyAnimationFrame } from './types';

const duration=.5;

/** A bounced player can break the plate immediately, even before it
 * springs back. Neither the impact nor a blocked spin stops the patrol. */
export function landPress(e:Enemy){
  // Under a low ceiling the next bounce can arrive mid-stroke. Finish
  // the current motion so the plate cannot snap back through the feet.
  if(e.state!=='compress')enter(e,'compress');
}

export function stepPress(e:Enemy,dt:number){
  e.stateT+=dt;
  if(e.state==='compress'&&e.stateT>=duration-1e-6)enter(e,'patrol');
  e.touchHurt=e.spinRecoil=true;
}
const stops=['LeftStop','HindStop','RightStop','FrontStop'] as const;

export function buildPress(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const lid=joint('Back',j.Root,0,h);
  // The running gear turns beneath the square plate on a circular bearing.
  part(lid,'pin',metal,[.71*w,.22*h,.71*w],[0,-.32*h,0]);
  part(lid,'box',frame,[.94*w,.21*h,.94*w],[0,-.16*h,0]);
  part(lid,'box',metal,[w,.05*h,w],[0,-.045*h,0]);
  part(lid,'pin',pad,[.67*w,.03*h,.67*w],[0,-.028*h,0]);
  part(lid,'pin',frame,[.48*w,.03*h,.48*w],[0,-.021*h,0]);
  part(lid,'pin',pad,[.28*w,.03*h,.28*w],[0,-.015*h,0]);
  for(const x of [-1,1])for(const z of [-1,1]){
    part(lid,'box',frame,[.16*w,.055*h,.16*w],[x*.42*w,-.0275*h,z*.42*w]);
  }

  // The stops slide inside the lip. A downward chevron shows the attack
  // direction on all four faces, including during a side-on approach.
  for(const [i,name] of stops.entries()){
    const stop=joint(name,lid,0,-.18*h);
    stop.rotation.y=i*Math.PI/2;
    part(stop,'box',hazard,[.04*w,.064*h,.9*w],[.466*w,-.081*h,0]);
    for(const sign of [-1,1]){
      part(stop,'box',tool,[.03*w,.056*h,.19*w],[.477*w,.026*h,sign*.081*w],-sign*.38);
    }
  }
}

export function posePress(j:Joints,f:EnemyAnimationFrame){
  const [,h]=ENEMY_ROSTER.press.size;
  const stroke=f.state==='compress'?enemyElasticPulse(f.stateTime,duration):0;
  const block=enemyElasticPulse(BEATS.parry-(f.guardRecoil??0),BEATS.parry);
  const load=stroke+.32*block;
  j.Root.getWorldQuaternion(j.Back.quaternion).invert();
  j.Back.position.y=h*(1+(flex.impulse[4]+.4*flex.impulse[3])*stroke);
  for(const name of stops)j[name].position.y=h*(-.18+.035*stroke-.06*block);

  // Bend before the walker's planted-foot solve. The legs absorb the load
  // and the bearing takes the longer return stroke without lifting a sole.
  const stretch=flex.impulse[0]*load;
  j.Pelvis.position.y+=h*(-.022+.4*flex.impulse[3]*Math.min(0,load));
  j.Spine.scale.y+=stretch;
  j.Spine.scale.x-=.45*stretch;
  j.Spine.scale.z-=.45*stretch;
  j.Neck.rotation.x-=.26*load;
  j.Head.rotation.x+=.28*block;
}

export function fitPressBox(e:Enemy){
  e.box.max.y=e.group.position.y+e.visual.joints.Back.position.y;
}

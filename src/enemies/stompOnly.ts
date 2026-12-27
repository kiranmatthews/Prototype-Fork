import { frame, metal, pad, hazard, type Part, type Joint, type Joints } from './proxy';
import type { Enemy } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { BEATS, enter } from './tactics';
import type { EnemyAnimationFrame } from './types';

/** deflectSpin starts one pause per hit. Another spin can rattle the
 * armour during the pause, but cannot delay the restart. */
export function stepStompOnly(e:Enemy,dt:number){
  e.stateT+=dt;
  if(e.state==='tuck'&&e.stateT>=BEATS.tuck-1e-6)enter(e,'patrol');
  e.touchHurt=e.state==='patrol';
  e.spinRecoil=true;
  return e.touchHurt;
}
const guards=['FrontLeftGuard','HindRightGuard','FrontRightGuard','HindLeftGuard'] as const;

export function buildStompOnly(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const lid=joint('Back',j.Root,0,h);
  // The square lid rides a circular bearing. Its outer edges stay aligned
  // with the landing footprint even while the walker turns underneath.
  part(lid,'pin',metal,[.64*w,.32*h,.64*w],[0,-.288*h,0]);
  part(lid,'box',frame,[w,.09*h,w],[0,-.103*h,0]);
  part(lid,'box',frame,[.05*w,.058*h,w],[0,-.029*h,0]);
  for(const sign of [-1,1]){
    part(lid,'box',pad,[.475*w,.058*h,w],[sign*.2625*w,-.029*h,0]);
  }
  // Leave a slot for the head on each approach. The four red bands
  // disappear up inside their graphite sleeves when contact is safe.
  for(const [i,name] of guards.entries()){
    const x=(i===0||i===3?1:-1)*.38*w, z=(i%2?-1:1)*.38*w;
    part(lid,'box',frame,[.23*w,.226*h,.23*w],[x,-.25*h,z]);
    part(lid,'box',metal,[.24*w,.043*h,.24*w],[x,-.365*h,z]);
    const guard=joint(name,lid,x,-.478*h,z);
    part(guard,'box',frame,[.218*w,.187*h,.218*w],[0,.041*h,0]);
    part(guard,'box',hazard,[.223*w,.071*h,.223*w],[0,.019*h,0]);
  }
}

export function poseStompOnly(j:Joints,f:EnemyAnimationFrame){
  const [w,h]=ENEMY_ROSTER.stompOnly.size;
  const t=f.state==='tuck'?f.stateTime:BEATS.tuck;
  const left=BEATS.tuck-t;
  // Lower once, hold flat, ease back up. Keep even the lowest point
  // within the combined 9 cm shell and 6 cm player hurt insets so a toe
  // at the lowered plane is still clear when the sides rearm.
  const sink=ease(t/.12)*ease(left/.2);
  j.Root.getWorldQuaternion(j.Back.quaternion).invert();
  j.Back.position.y=h*(1-.11*sink);
  const retract=ease(t/.085)*ease(left/.095);
  for(const name of guards)j[name].position.y=h*(-.478+.166*retract);

  // The head leads the return. The shoulders absorb a second deflection
  // independently, without jolting the landing plane or the planted feet.
  const hide=ease(t/.105)*ease(left/.285);
  const block=enemyElasticPulse(BEATS.parry-(f.guardRecoil??0),BEATS.parry);
  const brace=flex.impulse[0]*(.58*hide-.8*block);
  // A late second hit may still be rebounding at the next pivot. Give
  // its remaining extension to the spine once the knees are upright.
  j.Pelvis.position.y+=h*(-.098*sink+.24*flex.impulse[3]*Math.min(block,sink));
  j.Spine.scale.y-=brace;
  j.Spine.scale.x+=.45*brace;
  j.Spine.scale.z+=.45*brace;
  j.Neck.position.z=w*(1.15*.38-.226*hide);
  j.Neck.rotation.x+=.31*hide-.25*block;
  j.Head.rotation.x+=.34*block-.15*hide;
}

export function fitStompOnlyBox(e:Enemy){
  e.box.max.y=e.group.position.y+e.visual.joints.Back.position.y;
}

import { frame, metal as steel, pad, hazard, type Part, type Joint, type Joints, type Solve } from './proxy';
import { Box3, Matrix4, Vector3 } from 'three';
import type { Enemy, Level } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { flex } from './elasticity';
import type { EnemyAnimationFrame } from './types';

// A rigid guard rides above the walking gear. The slide tests the height
// of the kicking shin against the opening, never the player's entire body.
const rim=.49, shin=.2;
const from=new Vector3(),to=new Vector3(),was=new Vector3(),opening=new Box3();

export function sliderOpening(e:Enemy,out:Box3){
  out.copy(e.mind.targetBox);
  if(!out.isEmpty())out.max.y-=(1-rim)*(e.box.max.y-e.box.min.y);
  return out;
}

export function fitSliderBox(e:Enemy){
  // Keep the usual side inset. On a landing the inset in the player's
  // soles is sufficient. The red cap itself is flush with the danger plane.
  e.mind.contactBox.max.y=e.box.max.y;
}

export function touchesSlider(e:Enemy,hurt:Box3){
  const box=e.mind.contactBox;
  if(!hurt.intersectsBox(box))return false;
  const p=e.group.position,dx=(hurt.min.x+hurt.max.x)/2-p.x,dz=(hurt.min.z+hurt.max.z)/2-p.z;
  const r=(box.max.x-box.min.x+hurt.max.x-hurt.min.x)/2;
  return dx*dx+dz*dz<=r*r;
}

/** Round in both lane directions, including a reversal. Sweep the actual
 * step in the moving stance's frame so a tangent between ticks can count.
 * Keep the full padded target available to invincibility and thrown foes. */
export function slideHitsSlider(e:Enemy,feet:Box3,before:Vector3,after:Vector3,
    world:Pick<Level,'projectilePathBlocked'>){
  const box=sliderOpening(e,opening),old=e.mind.previousBox,p=e.group.position;
  const kick=(e.box.max.y-e.box.min.y)*shin;
  const low=box.min.y-p.y,high=box.max.y-p.y;
  const y=feet.min.y+kick-p.y;
  if(y<low||y>high||box.isEmpty())return false;
  const r=(box.max.x-box.min.x+feet.max.x-feet.min.x)/2;
  const x=after.x-p.x,z=after.z-p.z;
  let t=0;
  if(x*x+z*z>r*r){
    // Never cast from a previous life, a warp or an earlier floor.
    if(old.isEmpty()||before.distanceToSquared(after)>4)return false;
    old.getCenter(was).y=old.min.y;
    const dx=before.x-was.x-x,dz=before.z-was.z-z,dy=before.y+kick-was.y-y;
    const lengthSq=dx*dx+dz*dz;
    if(lengthSq<1e-12)return false;
    const end=dy>0?Math.min(1,(high-y)/dy):dy<0?Math.min(1,(low-y)/dy):1;
    t=Math.min(end,Math.max(0,-(x*dx+z*dz)/lengthSq));
    if((x+t*dx)**2+(z+t*dz)**2>r*r)return false;
  }
  from.copy(after).lerp(before,t).y+=kick;
  to.copy(p);
  if(t)to.lerp(was,t);
  to.y+=kick;
  return !world.projectilePathBlocked(from,to);
}
const sides=['Left','Right'] as const;

/** The two grips belong to the heavy upper guard, not the swaying chest.
 * A clear slot leaves the head free to look out between the struts. */
export function buildSlider(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const guard=joint('Guard',j.Root);
  part(guard,'pin',frame,[.91*w,.15*h,.91*w],[0,(rim+.092)*h,0]);
  part(guard,'pin',hazard,[w,.055*h,w],[0,(rim+.0275)*h,0]);
  part(guard,'pin',steel,[.86*w,.034*h,.86*w],[0,(rim+.18)*h,0]);
  part(guard,'pin',frame,[w,.095*h,w],[0,.905*h,0]);
  part(guard,'pin',hazard,[w,.052*h,w],[0,.974*h,0]);
  part(j.Head,'box',hazard,[.30*w,.061*h,.052*w],[0,.01*h,.185*w]);
  for(const side of sides){
    const sign=side==='Left'?1:-1;
    const grip=joint(side+'Grip',guard,sign*.26*w,.813*h,.26*w);
    part(grip,'pin',steel,[.1*w,.223*h,.1*w],[0,-.057*h,0]);
    part(guard,'box',frame,[.14*w,.23*h,.13*w],[sign*.26*w,.766*h,-.26*w]);
    // The moving knees and heels carry the same colour as the kicking
    // target. In particular the rear boot stays visible on the return.
    part(j[side+'Knee'],'pin',pad,[.224*w,.159*h,.224*w],[0,-.126*h,0]);
    part(j[side+'Ankle'],'box',pad,[.285*w,.085*h,.295*w],[0,.008*h,0]);
  }
}

const toChest=new Matrix4(),wrist=new Vector3(),pole=new Vector3();
export function poseSlider(j:Joints,f:EnemyAnimationFrame,solve:Solve,wave:number,sway:number,motion:number,turn=0){
  const [w,h]=ENEMY_ROSTER.slider.size;
  const {Pelvis,Spine,Chest,Neck,Guard}=j;
  // Load the new support leg, extend as the other knee comes through.
  // On a turn the head leads, then the shoulders, then the heavy guard.
  const load=motion-Math.abs(sway),twist=.13*wave*motion;
  const stretch=flex.walk[0]*(.55*motion-1.65*load)+flex.idle[0]*(1-motion)*Math.sin(f.time*3.6);
  Pelvis.position.x=w*.047*sway;
  Pelvis.position.y-=h*(.012+.012*load);
  Spine.scale.set(1-.45*stretch,1+stretch,1-.45*stretch);
  Spine.rotation.set(.045*motion,-twist,-.055*sway);
  Chest.rotation.y=-.26*turn;
  Guard.rotation.y=-.75*turn-.45*twist;
  Neck.position.y=.023*h;
  Neck.rotation.y+=twist+turn;
  Neck.rotation.x+=.16*(f.alert??0)-.08*load;

  Chest.updateWorldMatrix(true,false);
  toChest.copy(Chest.matrixWorld).invert().multiply(j.Root.matrixWorld);
  for(const side of sides){
    const sign=side==='Left'?1:-1;
    const a=j[side+'Shoulder'],b=j[side+'Elbow'];
    wrist.copy(j[side+'Grip'].position).applyQuaternion(Guard.quaternion)
      .applyMatrix4(toChest).sub(j[side+'Hand'].position);
    pole.set(-.38*sign,-.6,.62);
    solve(a,b,j[side+'Wrist'],wrist,-b.position.y,sign,true,pole);
  }
}

import { frame, pad, hazard, type Part, type Joint, type Joints } from './proxy';
import type { Box3, Vector3 } from 'three';
import type { Enemy } from '../level';
import { CONST } from '../tuning';
import { ENEMY_ROSTER } from './catalog';
import { flex } from './elasticity';
import type { EnemyAnimationFrame } from './types';

// Fractions of the same width and height used to build the combat hull.
// The tips, including the centre one, stay at full height through a stride.
const rim=.29, seat=.735, socket=.025, bandLow=.40, bandHigh=.575;

export function fitSpikerBoxes(e:Enemy){
  const h=e.box.max.y-e.box.min.y;
  // Retain the normal attack padding on both edges of the exposed strip.
  e.mind.targetBox.min.y+=h*bandLow;
  e.mind.targetBox.max.y-=h*(1-bandHigh);
}

/** Sample both axes at actual tip contact in the moving walker's frame.
 * A spin can reach in from outside the ring. A player already descending
 * on the points cannot skip through them to the strip in one fast tick. */
export function spikerTopTime(e:Enemy,before:Vector3,after:Vector3,sideInset:number){
  const box=e.box, m=e.mind;
  if(box.isEmpty()||after.y>=before.y)return Infinity;
  const old=m.previousBox.isEmpty()?box:m.previousBox;
  const a=before.y-old.max.y, b=after.y-box.max.y;
  if(b>0||b>=a||a<=m.targetBox.max.y-box.max.y)return Infinity;
  const t=Math.max(0,a/(a-b));
  const x=before.x-(old.min.x+old.max.x)/2, z=before.z-(old.min.z+old.max.z)/2;
  const dx=x*(1-t)+(after.x-e.group.position.x)*t, dz=z*(1-t)+(after.z-e.group.position.z)*t;
  const r=rim*(box.max.x-box.min.x)+CONST.playerHalf.x-sideInset;
  return dx*dx+dz*dz<r*r?t:Infinity;
}

/** A diagonal graze of the square bounds misses the round chassis. Above
 * the band only the tighter ring can hurt, even after missing the landing. */
export function touchesSpiker(e:Enemy,hurt:Box3){
  const box=e.mind.contactBox;
  if(!hurt.intersectsBox(box))return false;
  const p=e.group.position;
  const dx=(hurt.min.x+hurt.max.x)/2-p.x, dz=(hurt.min.z+hurt.max.z)/2-p.z;
  const high=hurt.min.y>p.y+bandHigh*(e.box.max.y-p.y);
  const radius=high?rim*(e.box.max.x-e.box.min.x):(box.max.x-box.min.x)/2;
  const r=radius+(hurt.max.x-hurt.min.x)/2;
  return dx*dx+dz*dz<r*r;
}
const spikes=['Front','FrontLeft','Left','HindLeft','Hind','HindRight','Right','FrontRight','Centre']
  .map((side,i)=>({name:'Spike'+side,x:i===8?0:Math.sin(i*Math.PI/4),z:i===8?0:Math.cos(i*Math.PI/4)}));

export function buildSpiker(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const band=joint('SpinBand',j.Root,0,h*(bandLow+bandHigh)/2);
  const strip=h*(bandHigh-bandLow);
  part(band,'pin',frame,[.98*w,strip+.08*h,.98*w],[0,0,0]);
  part(band,'pin',pad,[w,strip,w],[0,0,0]);
  // A horizontal chevron on every other flat reads from either lane axis.
  for(let i=0;i<6;i++){
    const mark=joint('Chevron'+i,band);
    mark.rotation.y=Math.PI/12+i*Math.PI/3;
    for(const sign of [-1,1])
      part(mark,'box',frame,[.02*w,.036*h,.096*w],[.48*w,sign*.026*h,0],sign*.56);
  }
  const back=joint('Back',j.Root,0,h*seat);
  part(back,'pin',frame,[.85*w,.16*h,.85*w],[0,-.086*h,0]);
  part(back,'pin',hazard,[.88*w,.065*h,.88*w],[0,-.0325*h,0]);
  const length=h*(1-seat+socket);
  for(const {name,x,z} of spikes){
    const tip=joint(name,back,x*w*rim,h*(1-seat),z*w*rim);
    const d=w*(name==='SpikeCentre'?.30:.20);
    part(tip,'tip',hazard,[d,length,d],[0,-length/2,0]);
  }
}

/** The shoulder plate rides the torso. Each socket follows the weight
 * transfer underneath its point so the red silhouette never ducks below
 * the lethal plane. Keep the legs and their planted contacts independent. */
export function poseSpiker(j:Joints,f:EnemyAnimationFrame){
  const [,h]=ENEMY_ROSTER.spiker.size;
  const sway=j.Spine.rotation.z, load=j.Spine.scale.y-1;
  const lift=.45*load+.5*flex.idle[0]*Math.sin(3.6*f.time-.4);
  j.Chest.position.y=.065*h;
  // Nest the shoulder mass under the bearing through the full turn.
  j.Chest.scale.set(.85,.61+load,.85);
  j.Neck.scale.y=1/j.Chest.scale.y;
  j.SpinBand.rotation.y=-j.Spine.rotation.y;
  j.Back.position.y=h*(seat+lift);
  const extension=(1-seat+socket-lift)/(1-seat+socket);
  const fan=flex.walk[0]*(f.alert??0);
  for(const {name,x,z} of spikes){
    const tip=j[name];
    tip.position.y=h-j.Back.position.y;
    tip.rotation.set(.5*j.Spine.rotation.x+fan*z,0,sway-fan*x);
    const length=extension/(Math.cos(tip.rotation.x)*Math.cos(tip.rotation.z));
    const width=1-.45*(length-1);
    tip.scale.set(width,length,width);
  }
}

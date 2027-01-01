import type { Box3 } from 'three';
import type { Enemy } from '../level';

/** Upright bodies and the player's vulnerable core are round in plan.
 * Keep the inset height and the full head-on contact distance. Lids,
 * weapons and the player's attacks each have their own footprint. */
export function touchesRoundBody(e:Enemy,hurt:Box3):boolean {
  const box=e.mind.contactBox;
  if(!hurt.intersectsBox(box))return false;
  const p=e.group.position;
  const dx=(hurt.min.x+hurt.max.x)/2-p.x,dz=(hurt.min.z+hurt.max.z)/2-p.z;
  const r=(box.max.x-box.min.x+hurt.max.x-hurt.min.x)/2;
  if(dx*dx+dz*dz>r*r)return false;
  // The counter fighter leans forward. Keep the short back at the hip
  // and taper each shoulder by 10 cm over the upper 40 cm. This
  // only affects body damage, so a falling sole still gets the full pad.
  if(e.kind==='duelist'){
    const depth=r-.15;
    const width=Math.min(r,r-.1+(box.max.y-hurt.min.y)*.25);
    const yaw=e.group.rotation.y,sin=Math.sin(yaw),cos=Math.cos(yaw);
    const side=dx*cos-dz*sin,forward=dx*sin+dz*cos;
    return (side/width)**2+(forward/(forward<0?depth:width))**2<=1;
  }
  return true;
}

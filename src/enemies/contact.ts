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
  // The counter fighter leans forward. Shape the back to the hip,
  // keeping full shoulder width at the sides and the full landing pad.
  if(e.kind==='duelist'){
    const yaw=e.group.rotation.y;
    const behind=-(dx*Math.sin(yaw)+dz*Math.cos(yaw));
    if(behind>0){
      const side=dx*Math.cos(yaw)-dz*Math.sin(yaw);
      const depth=r-.15;
      return (side/r)**2+(behind/depth)**2<=1;
    }
  }
  return true;
}

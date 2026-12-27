import { MathUtils, Matrix4, Vector3, type Bone, type Group } from 'three';
import { CRATE_SIZE } from '../crateDimensions';
import { CARRIER } from './carrier';
import { ease } from './motion';
import type { EnemyAnimationFrame } from './types';

/** Pin the inside of each palm to the near quarter of its cargo side.
 * The two-link solve expects a wrist target in the shoulder parent's frame.
 * Apply the full inverse so torso squash, lean and sway cannot drag the grip. */
export function createCarrierGrip(group:Group,joints:Readonly<Record<string,Bone>>,width:number) {
  const chest=joints.Chest, toChest=new Matrix4(), wrist=new Vector3();
  const half=CRATE_SIZE/2, palmRadius=width*.164*1.45/2;
  return (frame:EnemyAnimationFrame,side:'Left'|'Right',target:Vector3):number=>{
    if(!frame.holding && frame.state!=='reel')return 0;
    const sign=side==='Left'?1:-1;
    // A shove is fast backwards travel. Peel both palms out and up together,
    // then blend back to the walk cycle only after the shove has stopped.
    const t=frame.holding?0:frame.stateTime;
    const release=ease(t/CARRIER.shove), arc=4*release*(1-release);
    const grip=1-ease((t-CARRIER.shove)/(CARRIER.reel-CARRIER.shove));
    chest.updateWorldMatrix(true,false);
    toChest.copy(chest.matrixWorld).invert().multiply(group.matrixWorld);
    wrist.set(
      sign*(MathUtils.lerp(half,width*.3,release)+.16*arc),
      CARRIER.lift+half*(1-release)+.25*arc,
      MathUtils.lerp(CARRIER.lead-half/2,.11,release),
    ).applyMatrix4(toChest);
    // The solved wrist is upright in chest space. Account for the hand's
    // bind offset and the radius of its round proxy.
    wrist.sub(joints[side+'Hand'].position);
    wrist.x+=sign*palmRadius;
    target.lerp(wrist,grip);
    return grip;
  };
}

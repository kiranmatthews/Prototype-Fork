import type { Enemy } from '../level';

export function isDirectionalEnemy(kind?:string){
  return kind==='disc'||kind==='seeker'||kind==='intercept'||kind==='clamps'||kind==='cable'||kind==='pursuer'||kind==='orbit'||kind==='jet';
}

/** Preserve the original 45° and 135° lane boundaries, including negative yaw. */
export function enemyQuarter(yaw=0){
  const quarter=Math.floor((yaw+45)/90);
  return ((quarter%4)+4)%4;
}

// Local +Z is the attack. Local +X is the leading foot or left jaw.
// The wire follows the authored lane itself, so its old 0° and 90° are +X and +Z.
const bearings=[
  {forward:'z',sign: 1,side:'x',sideSign: 1,yaw:0,         label:'+Z'},
  {forward:'x',sign: 1,side:'z',sideSign:-1,yaw:Math.PI/2, label:'+X'},
  {forward:'z',sign:-1,side:'x',sideSign:-1,yaw:Math.PI,   label:'-Z'},
  {forward:'x',sign:-1,side:'z',sideSign: 1,yaw:-Math.PI/2,label:'-X'},
] as const;
const wire=[bearings[1],bearings[0],bearings[3],bearings[2]];
// A rear pursuer travels into the course as the player passes its mark.
const chase=[bearings[2],bearings[3],bearings[0],bearings[1]];
const headings=(kind:string)=>kind==='cable'?wire:kind==='pursuer'?chase:bearings;
export type EnemyFacing=typeof bearings[number];

export function enemyFacingLabel(kind:string,yaw=0){
  return headings(kind)[enemyQuarter(yaw)].label;
}

export function enemyFacing(e:Pick<Enemy,'kind'|'axis'|'attackSign'>):EnemyFacing{
  return headings(e.kind)[(e.axis==='z'?1:0)+(e.attackSign===-1?2:0)];
}

/** Aiming across -Z passes through atan2's ±π seam. */
export function shortestTurn(delta:number){
  return Math.atan2(Math.sin(delta),Math.cos(delta));
}

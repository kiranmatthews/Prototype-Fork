import type * as THREE from 'three';

export const ENEMY_KINDS = [
  'grunt','spiker','stompOnly','slider','turtle','airlane',
  'guard','shover','striker','hunter','burrower','dropper',
  'sentry','burst','mortar','pulse','spinner','sweeper',
  'carrier','leaper','skimmer',
] as const;
export type EnemyKind = typeof ENEMY_KINDS[number];
export type RigKind = EnemyKind | 'grindosaurus';
export interface EnemyAnimationFrame {
  state:string;
  stateTime:number;
  time:number;
  speed:number;
  verticalVelocity:number;
  warning?:number;
  guardRecoil?:number;
  aimPitch?:number;
  blades?:number;
  holding?:boolean;
  lookYaw?:number;
  alert?:number;
}
export interface EnemyVisual {
  group:THREE.Group;
  body:THREE.Group;
  ready:Promise<void>;
  skeleton:THREE.Skeleton;
  joints:Readonly<Record<string,THREE.Bone>>;
  planted:Record<string,boolean>;
  getMuzzlePosition(target:THREE.Vector3):boolean;
  getAttackPosition(target:THREE.Vector3,side?:'Left'|'Right'):boolean;
  update(dt:number,frame:EnemyAnimationFrame):void;
  reset():void;
  dispose():void;
}

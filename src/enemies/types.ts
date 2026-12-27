import type * as THREE from 'three';

export const ENEMY_KINDS = [
  'grunt','spiker','stompOnly','slider','turtle','airlane',
  'guard','shover','striker','hunter','burrower','dropper',
  'sentry','burst','mortar','pulse','spinner','sweeper',
  'carrier','leaper','skimmer',
  'shutters','ram','bounder','press','runner','swoop','intercept','pounce',
  'disc','seeker','cable','clamps','nest','fuse','duelist',
  'orbit','pursuer','heavy',
  'crossing','jet','antiAir',
] as const;
export type EnemyKind = typeof ENEMY_KINDS[number];
export type RigKind = EnemyKind | 'grindosaurus';
// One-based debug input IDs are persisted in Enemy Lab takes. Keep the
// roster append-only, with a reserved slot for the independent rail.
export const labRoleId=(kind:RigKind)=>kind==='grindosaurus'?63:ENEMY_KINDS.indexOf(kind)+1;
export interface EnemyAnimationFrame {
  state:string;
  stateTime:number;
  time:number;
  speed:number;
  verticalVelocity:number;
  warning?:number;
  guardRecoil?:number;
  aimPitch?:number;
  railYaw?:number;
  railLoad?:number; // signed landing compression and rebound
  blades?:number;
  holding?:boolean;
  aloft?:boolean;
  recovery?:number;
  windup?:number;
  cycle?:number;
  flight?:number;
  locked?:boolean;
  volley?:number;
  lookYaw?:number;
  alert?:number;
  drone?:Readonly<THREE.Vector3>;
  droneYaw?:number;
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

import type * as THREE from 'three';

// One-based input IDs are persisted in Enemy Lab takes. Keep retired
// slots vacant so an old retry can never select an unrelated opponent.
const labSlots = [
  'grunt','spiker','stompOnly','slider','turtle','airlane',
  'guard','shover','striker',null,null,'dropper',
  'sentry','burst','mortar','pulse','spinner','sweeper',
  'carrier',null,'skimmer',
  'shutters',null,'bounder','press','runner','swoop','intercept','pounce',
  'disc','seeker','cable',null,'nest','fuse','duelist',
  'orbit',null,null,'crossing','jet','antiAir',
  'roadblock','sideswipe','railRider',
] as const;
export type EnemyKind = NonNullable<typeof labSlots[number]>;
export const ENEMY_KINDS:readonly EnemyKind[]=labSlots.filter((k): k is EnemyKind=>k!==null);
export type RigKind = EnemyKind | 'grindosaurus';
const extraLessons = {patrolGroup:60,sentry360:61,laser360:62,grindosaurus:63} as const;
export type LabLesson = EnemyKind | keyof typeof extraLessons;
export const labRoleId=(kind:LabLesson)=>kind in extraLessons?
  extraLessons[kind as keyof typeof extraLessons]:labSlots.indexOf(kind as EnemyKind)+1;
export interface EnemyAnimationFrame {
  state:string;
  stateTime:number;
  time:number;
  speed:number;
  verticalVelocity:number;
  groundNormal?:Readonly<THREE.Vector3>; // World normal from the accepted patrol support.
  warning?:number;
  guardRecoil?:number;
  aimPitch?:number;
  omni?:boolean;
  alive?:boolean;
  flung?:boolean;
  burning?:boolean;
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
  overlapsBody?(hurt:THREE.Box3):boolean;
  getMuzzlePosition(target:THREE.Vector3):boolean;
  getAttackPosition(target:THREE.Vector3,side?:'Left'|'Right'):boolean;
  update(dt:number,frame:EnemyAnimationFrame):void;
  reset():void;
  dispose():void;
}

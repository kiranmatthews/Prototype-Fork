import type { Bone, Object3D, Vector3 } from 'three';

/** Shared skinning contract. Local +Z faces forward. The root sits on the
 * ground, and each primitive is rigidly weighted to the indicated bone. */
export type XYZ = [number,number,number];
export type Form = 'round'|'box'|'pin'|'tip';
export type Joints = Readonly<Record<string,Bone>>;
export type Joint = (name:string,parent:Object3D,x?:number,y?:number,z?:number)=>Bone;
export type Part = (bone:Bone,form:Form,colour:number,size:XYZ,offset?:XYZ,pitch?:number)=>void;
export type Solve = (a:Bone,b:Bone,end:Bone,goal:Vector3,length:number,pole:number,
  arm?:boolean,armPole?:Vector3)=>void;

// A familiar surface keeps the same meaning between silhouettes. Use a
// raised plate, points, or a separate moving tool as a second, non-colour cue.
export const frame=0x263651, shell=0xe0e7ef, metal=0x647a95, pad=0x39e1ce,
  hazard=0xf14b3d, tool=0xffb632, light=0xfff6ba;

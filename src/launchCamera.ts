import * as THREE from 'three';
import type { LaunchPresentation } from './animation/launchJump';

/** Metres/seconds. The boss longfall camera inspires the vertical lag, but Roo
 * needs more horizontal clearance and a bounded pullback for platform landings. */
export const LAUNCH_CAMERA = {
  enterSeconds: .6, exitSeconds: .5,
  height: 10.5, distance: 4.6, aimHeight: 1.25, lookAhead: 1.4,
  descentDeadband: 3.2, descentCatchRate: 2.4, maxExtraHeight: 9,
  orbitRadiansPerSecond: 1.05, orbitDeadzone: .16,
} as const;

/** Restores the underlying camera before its next update. It never writes the
 * input heading, character transform, physics state or field of view. */
export class LaunchCamera {
  private weight=0;
  private launchId=-1;
  private side=false;
  private sideOrigin=0;
  private sideHigh=0;
  private sideRelease=0;
  private sideReleaseFrom=0;
  private sideOffset=0;
  private yaw=0;
  private height=0;
  private saved=false;
  private activeLastFrame=false;
  private readonly basePosition=new THREE.Vector3();
  private readonly baseRotation=new THREE.Quaternion();
  private readonly shotPosition=new THREE.Vector3();
  private readonly shotRotation=new THREE.Quaternion();
  private readonly aim=new THREE.Vector3();
  private readonly matrix=new THREE.Matrix4();
  private readonly up=new THREE.Vector3(0,1,0);
  get diagnostics(){return {side:this.side,sideOffset:this.sideOffset,weight:this.weight,launchId:this.launchId,height:this.height,yaw:this.yaw,position:this.shotPosition.toArray()};}
  /** The periodic world rebases the subject and every persistent camera anchor together. */
  shiftY(offset:number):void {
    this.sideOrigin+=offset;this.sideHigh+=offset;
    this.height+=offset;this.basePosition.y+=offset;this.shotPosition.y+=offset;this.aim.y+=offset;
  }
  transformWorld(matrix:THREE.Matrix4,rotation:THREE.Quaternion,yaw:number):void {
    this.sideOrigin+=matrix.elements[13];this.sideHigh+=matrix.elements[13];
    this.height+=matrix.elements[13];this.yaw+=yaw;
    this.basePosition.applyMatrix4(matrix);this.shotPosition.applyMatrix4(matrix);this.aim.applyMatrix4(matrix);
    this.baseRotation.premultiply(rotation);this.shotRotation.premultiply(rotation);
  }
  restore(camera:THREE.PerspectiveCamera):void {
    if(!this.saved)return;
    camera.position.copy(this.basePosition);camera.quaternion.copy(this.baseRotation);
    this.saved=false;
  }
  /** The course already tracks the rider. Let him rise through the side
   * shot, then lift it only as he runs out of headroom. Hold that height
   * across the apex so he falls back through the frame toward his landing.
   * All offsets are relative to the live course camera, including on exit. */
  private frameSide(camera:THREE.PerspectiveCamera,subject:THREE.Vector3,active:boolean,dt:number):void {
    if(active){
      this.sideRelease=0;
      const depth = camera.getWorldDirection(this.aim).dot(this.shotPosition.subVectors(subject,camera.position));
      const half = Math.max(.5,depth*Math.tan(THREE.MathUtils.degToRad(camera.fov)*.5));
      const room = Math.max(.2,Math.min(.62*half,.83*half-1.35));
      const rise = Math.max(0,subject.y-this.sideOrigin);
      this.sideHigh = Math.max(this.sideHigh,subject.y-room*Math.tanh(rise/room));
      const down = .43*half;
      const offset = this.sideHigh-subject.y;
      // On a linked bounce let the rider come back up to the previous
      // framing before following again. Applying the descent curve twice
      // would tug the camera down at each change of direction.
      this.sideOffset = offset>0 && this.sideHigh>this.sideOrigin
        ? down*Math.tanh(offset/down) : Math.min(down,offset);
    }else{
      // Ease from rest at touchdown. A frame of full-speed recentring
      // would jolt the picture even when the rider lands on a high shelf.
      if(this.activeLastFrame) this.sideReleaseFrom=this.sideOffset;
      this.sideRelease+=dt;
      this.sideOffset=this.sideReleaseFrom*(1-THREE.MathUtils.smoothstep(this.sideRelease,0,LAUNCH_CAMERA.exitSeconds));
    }
    this.shotPosition.copy(camera.position);
    this.shotPosition.y+=this.sideOffset;
    this.height=this.shotPosition.y;
    camera.position.copy(this.shotPosition);
    camera.updateMatrixWorld();
  }
  apply(camera:THREE.PerspectiveCamera,subject:THREE.Vector3,launch:LaunchPresentation|null,dt:number,snap:boolean,lookX=0,sideView=false):void {
    const t=Math.max(0,Math.min(.1,dt));
    if(snap){this.weight=0;this.launchId=-1;this.activeLastFrame=false;this.side=false;this.sideOffset=0;}
    const active=!!launch;
    if(launch && launch.id!==this.launchId){
      // Chained pads retain their current shot; fresh takeoffs inherit the
      // actual view direction so entry cannot spin around the character.
      if(sideView){
        this.sideOrigin=this.sideHigh=subject.y+this.sideOffset;
      }else if(this.side||this.weight<.01){
        this.yaw=Math.atan2(camera.position.x-subject.x,camera.position.z-subject.z);
        this.height=subject.y+LAUNCH_CAMERA.height;
      }
      this.side=sideView;
      if(!this.side)this.sideOffset=0;
      this.launchId=launch.id;
    }
    const target=launch?.strength??0;
    const duration=target>this.weight?LAUNCH_CAMERA.enterSeconds:LAUNCH_CAMERA.exitSeconds;
    this.weight=THREE.MathUtils.damp(this.weight,target,4.6/duration,t);
    if(!active&&this.weight<.001&&(!this.side||this.sideRelease>=LAUNCH_CAMERA.exitSeconds)){
      this.weight=0;this.activeLastFrame=false;this.side=false;this.sideOffset=0;return;
    }
    this.basePosition.copy(camera.position);this.baseRotation.copy(camera.quaternion);this.saved=true;
    if(this.side){
      this.frameSide(camera,subject,active,t);
      this.activeLastFrame=active;
      return;
    }
    if(launch){
      const stick=Math.abs(lookX)>LAUNCH_CAMERA.orbitDeadzone
        ?Math.sign(lookX)*(Math.abs(lookX)-LAUNCH_CAMERA.orbitDeadzone)/(1-LAUNCH_CAMERA.orbitDeadzone):0;
      this.yaw-=stick*LAUNCH_CAMERA.orbitRadiansPerSecond*t;
      const desired=subject.y+LAUNCH_CAMERA.height;
      if(desired>=this.height)this.height=desired;
      else {
        const extra=this.height-desired;
        const gather=THREE.MathUtils.smoothstep(launch.gather,0,1);
        const deadband=LAUNCH_CAMERA.descentDeadband*(1-gather);
        this.height-=Math.max(0,extra-deadband)*(1-Math.exp(-LAUNCH_CAMERA.descentCatchRate*t));
        this.height=Math.min(this.height,desired+LAUNCH_CAMERA.maxExtraHeight*(1-gather));
      }
      const x=Math.sin(this.yaw),z=Math.cos(this.yaw);
      this.shotPosition.set(subject.x+x*LAUNCH_CAMERA.distance,this.height,subject.z+z*LAUNCH_CAMERA.distance);
      this.aim.set(subject.x-x*LAUNCH_CAMERA.lookAhead,subject.y+LAUNCH_CAMERA.aimHeight,subject.z-z*LAUNCH_CAMERA.lookAhead);
      this.matrix.lookAt(this.shotPosition,this.aim,this.up);this.shotRotation.setFromRotationMatrix(this.matrix);
    }else if(this.activeLastFrame){
      // Exit begins from the last launch shot; the live base keeps updating
      // underneath during the half-second release.
      this.activeLastFrame=false;
    }
    camera.position.lerpVectors(this.basePosition,this.shotPosition,this.weight);
    camera.quaternion.slerpQuaternions(this.baseRotation,this.shotRotation,this.weight);
    camera.updateMatrixWorld();
    this.activeLastFrame=active;
  }
}

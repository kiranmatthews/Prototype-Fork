import * as THREE from 'three';
import type { LaunchPresentation } from './animation/launchJump';
import { CameraHeroFraming } from './cameraHeroFraming';

/** Metres/seconds. The boss longfall camera inspires the vertical lag, but Roo
 * needs more horizontal clearance and a bounded pullback for platform landings. */
export const LAUNCH_CAMERA = {
  enterSeconds: .6, exitSeconds: .5,
  height: 10.5, distance: 4.6, aimHeight: 1.25, lookAhead: 1.4,
  descentDeadband: 3.2, descentCatchRate: 2.4, maxExtraHeight: 9,
  orbitRadiansPerSecond: 1.05, orbitDeadzone: .16,
  craneRate: 6.4, // 1/s of the critically damped lift a side view makes: all but there in .7 s
} as const;

/** What a course asks of this camera on its own trampolines (`trampolineCamera` in the level data). Absent, the
 * shot comes in with the height of the launch: a tenth of it under 12 m, all of it from 55 m. */
export interface AuthoredLaunchCamera {
  /** 0…1: at least this much of the shot, however low the net throws. */
  weight: number;
  /** Degrees a side view is lifted over him by, at full weight. It looks down at him and his landing from there,
   * still square to the line he is on, so left and right are where they were. Absent, a side view keeps its angle. */
  sideTilt?: number;
}

/** A wide arena can provide the space needed to see both a launch and the action around it. */
export interface LaunchFraming {
  /** Extra distance behind the rider at full weight, in metres. */
  readonly pullback: number;
  /** The vertical extent to keep in shot, in level coordinates. */
  readonly bounds: THREE.Box3;
}

export type LaunchCameraFrame = Pick<LaunchPresentation, 'id' | 'strength' | 'gather' | 'regular'>;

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
  private tilt=0;
  private tiltSpeed=0;
  private yaw=0;
  private height=0;
  private saved=false;
  private activeLastFrame=false;
  private readonly basePosition=new THREE.Vector3();
  private readonly baseRotation=new THREE.Quaternion();
  private readonly shotPosition=new THREE.Vector3();
  private readonly shotRotation=new THREE.Quaternion();
  private readonly aim=new THREE.Vector3();
  private readonly arm=new THREE.Vector3();
  private readonly framing=new CameraHeroFraming();
  private readonly matrix=new THREE.Matrix4();
  private readonly up=new THREE.Vector3(0,1,0);
  private readonly crane=new THREE.Quaternion();
  private sideAnchor = 0;
  private sideDeck = NaN;
  private eyeY = NaN;
  private eyeSpeed = 0;
  private targetY = NaN;
  private follow = 0;
  private sideRoom = 0;
  private bounceOffset = 0;

  private softenBounce(camera: THREE.PerspectiveCamera, subject: THREE.Vector3,
    deck: number | undefined, amount: number, dt: number, snap: boolean): void {
    const y = camera.position.y;
    if (snap || !Number.isFinite(this.eyeY) || Math.abs(this.eyeY - y) > 30) {
      this.eyeY = this.targetY = y;
      this.eyeSpeed = this.follow = this.bounceOffset = 0;
    }
    if (amount === 0 || deck === undefined) {
      // Ease back relative to the live shot even on a catch or second pop.
      this.follow = Math.max(0, this.follow - dt / .28);
      camera.position.y += this.bounceOffset * THREE.MathUtils.smoothstep(this.follow, 0, 1);
      if (dt > 0) this.eyeSpeed = (camera.position.y - this.eyeY) / dt;
      this.eyeY = this.targetY = camera.position.y;
      return;
    }
    // Let the rider travel through the frame on both sides of net contact.
    // On the long side lens the existing side shot already provides room.
    const wide = this.side ? this.sideRoom : 0;
    const rise = subject.y - deck;
    const give = .4 + (rise < 0 ? .4 * Math.tanh(rise / .45) : 1.15 * Math.tanh(rise / 1.3));
    const target = y - (give + this.sideOffset) * (1 - wide);
    // Critically damp the remaining movement of the composed shot. Use the
    // midpoint of the interval so a different render rate doesn't shift it.
    const rate = 68;
    const mid = (this.targetY + target) * .5;
    const error = this.eyeY - mid;
    const step = (this.eyeSpeed + rate * error) * dt;
    const decay = Math.exp(-rate * dt);
    this.eyeY = mid + (error + step) * decay;
    this.eyeSpeed = (this.eyeSpeed - rate * step) * decay;
    this.targetY = target;
    this.bounceOffset = this.eyeY - y;
    this.follow = amount;
    camera.position.y += this.bounceOffset * THREE.MathUtils.smoothstep(amount, 0, 1);
  }

  get diagnostics(){return {side:this.side,sideOffset:this.sideOffset,tilt:this.tilt,weight:this.weight,launchId:this.launchId,height:this.height,yaw:this.yaw,position:this.shotPosition.toArray()};}
  /** The periodic world rebases the subject and every persistent camera anchor together. */
  shiftY(offset:number):void {
    this.sideOrigin+=offset;this.sideHigh+=offset;
    this.eyeY+=offset;this.targetY+=offset;this.sideAnchor+=offset;this.sideDeck+=offset;
    this.height+=offset;this.basePosition.y+=offset;this.shotPosition.y+=offset;this.aim.y+=offset;
  }
  transformWorld(matrix:THREE.Matrix4,rotation:THREE.Quaternion,yaw:number):void {
    this.sideOrigin+=matrix.elements[13];this.sideHigh+=matrix.elements[13];
    this.eyeY+=matrix.elements[13];this.targetY+=matrix.elements[13];this.sideAnchor+=matrix.elements[13];this.sideDeck+=matrix.elements[13];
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
  private frameSide(camera:THREE.PerspectiveCamera,subject:THREE.Vector3,active:boolean,dt:number,regular:boolean):void {
    if(active){
      this.sideRelease=0;
      const depth = camera.getWorldDirection(this.aim).dot(this.shotPosition.subVectors(subject,camera.position));
      const half = Math.max(.5,depth*Math.tan(THREE.MathUtils.degToRad(camera.fov)*.5));
      const room = Math.max(.2,Math.min(.62*half,.83*half-1.35));
      const rise = Math.max(0,subject.y-this.sideOrigin);
      this.sideHigh = Math.max(this.sideHigh,subject.y-room*Math.tanh(rise/room));

      this.sideRoom = THREE.MathUtils.smoothstep(half, 3.4, 6);
      let down = .43 * half;
      if (regular) {
        // A short side lens can already frame the feet near the bottom.
        const feet = this.aim.set(0, 1, 0).applyQuaternion(camera.quaternion).dot(this.shotPosition);
        down = Math.min(down, Math.max(.01, feet + .84 * half));
      }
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
  }
  /** Lift a side view round him, about the line he is on: he stays where he is in the picture, at the same distance. */
  private craneSide(camera:THREE.PerspectiveCamera,subject:THREE.Vector3,degrees:number,dt:number):void {
    const target=THREE.MathUtils.degToRad(degrees),rate=LAUNCH_CAMERA.craneRate;
    const error=this.tilt-target,step=(this.tiltSpeed+rate*error)*dt,decay=Math.exp(-rate*dt);
    this.tilt=target+(error+step)*decay;
    this.tiltSpeed=(this.tiltSpeed-rate*step)*decay;
    if(target===0&&Math.abs(this.tilt)<1e-4&&Math.abs(this.tiltSpeed)<1e-3)this.tilt=this.tiltSpeed=0;
    if(this.tilt===0)return;
    const across=this.aim.set(1,0,0).applyQuaternion(camera.quaternion);
    this.crane.setFromAxisAngle(across,-this.tilt);
    camera.position.sub(subject).applyQuaternion(this.crane).add(subject);
    camera.quaternion.premultiply(this.crane);
  }
  apply(camera:THREE.PerspectiveCamera,subject:THREE.Vector3,launch:LaunchCameraFrame|null,dt:number,snap:boolean,lookX=0,sideView=false,authored?:AuthoredLaunchCamera,arena?:LaunchFraming):void {
    const t=Math.max(0,Math.min(.1,dt));
    if(snap){this.weight=0;this.launchId=-1;this.activeLastFrame=false;this.side=false;this.sideOffset=this.tilt=this.tiltSpeed=0;}
    const active=!!launch;
    const soft = launch?.regular?.rounding ?? 0;
    if(launch && launch.id!==this.launchId){
      // Chained pads retain their current shot; fresh takeoffs inherit the
      // actual view direction so entry cannot spin around the character.
      if(sideView){
        // Keep the high-water mark on a repeated bounce. Rebasing from the
        // last offset at the new subject height loses a full frame of travel.
        const linked = this.side && this.activeLastFrame;
        const deck = launch.regular?.deckY;
        const sameNet = linked && soft > 0 && deck !== undefined && Math.abs(deck - this.sideDeck) < .1;
        if (!sameNet) {
          const entry = soft && deck !== undefined ? deck : subject.y + this.sideOffset;
          this.sideOrigin = this.sideHigh = linked && (soft || this.follow) ? this.sideAnchor : entry;
        }
        this.sideDeck = soft && deck !== undefined ? deck : NaN;
      }else if(this.side||this.weight<.01){
        this.yaw=Math.atan2(camera.position.x-subject.x,camera.position.z-subject.z);
        this.height=subject.y+LAUNCH_CAMERA.height;
      }
      this.side=sideView;
      if(!this.side)this.sideOffset=this.tilt=this.tiltSpeed=0;
      this.launchId=launch.id;
    }
    const target=launch?Math.max(launch.strength,authored?.weight??0):0;
    const duration=target>this.weight?LAUNCH_CAMERA.enterSeconds:LAUNCH_CAMERA.exitSeconds;
    this.weight=THREE.MathUtils.damp(this.weight,target,4.6/duration,t);
    if(!active&&this.weight<.001&&!this.follow&&this.tilt===0&&(!this.side||this.sideRelease>=LAUNCH_CAMERA.exitSeconds)){
      this.softenBounce(camera,subject,undefined,0,t,snap);
      this.framing.reset();
      this.weight=0;this.activeLastFrame=false;this.side=false;this.sideOffset=0;return;
    }
    this.basePosition.copy(camera.position);this.baseRotation.copy(camera.quaternion);this.saved=true;
    if(this.side){
      this.frameSide(camera,subject,active,t,!!launch?.regular);
      this.sideAnchor = subject.y + this.sideOffset;
      this.softenBounce(camera,subject,launch?.regular?.deckY,soft,t,snap);
      this.craneSide(camera,subject,active?(authored?.sideTilt??0)*target:0,t);
      camera.updateMatrixWorld();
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
      const shotY = THREE.MathUtils.lerp(this.height, desired, soft);
      const x=Math.sin(this.yaw),z=Math.cos(this.yaw);
      this.shotPosition.set(subject.x+x*LAUNCH_CAMERA.distance,shotY,subject.z+z*LAUNCH_CAMERA.distance);
      this.aim.set(subject.x-x*LAUNCH_CAMERA.lookAhead,subject.y+LAUNCH_CAMERA.aimHeight,subject.z-z*LAUNCH_CAMERA.lookAhead);
      this.matrix.lookAt(this.shotPosition,this.aim,this.up);this.shotRotation.setFromRotationMatrix(this.matrix);
    }else if(this.activeLastFrame){
      // Exit begins from the last launch shot; the live base keeps updating
      // underneath during the half-second release.
      this.activeLastFrame=false;
    }
    camera.quaternion.slerpQuaternions(this.baseRotation,this.shotRotation,this.weight);
    if (arena) {
      // The arena lens is low and much farther away. Interpolating the eyes in
      // world space while pitching down can sweep straight past his head.
      // Mix the two eye offsets in their own camera axes, then turn with him.
      this.arm.subVectors(this.basePosition,subject).applyQuaternion(this.crane.copy(this.baseRotation).invert());
      this.aim.subVectors(this.shotPosition,subject).applyQuaternion(this.crane.copy(this.shotRotation).invert());
      this.aim.z+=arena.pullback;
      camera.position.lerpVectors(this.arm,this.aim,this.weight).applyQuaternion(camera.quaternion).add(subject);
    } else camera.position.lerpVectors(this.basePosition,this.shotPosition,this.weight);
    this.softenBounce(camera,subject,launch?.regular?.deckY,soft,t,snap);
    if (arena) this.framing.apply(camera,arena.bounds,t,snap);
    camera.updateMatrixWorld();
    this.activeLastFrame=active;
  }
}

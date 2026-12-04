import {MathUtils, PerspectiveCamera, Vector2, Vector3} from 'three';
import {SkateChaseCamera} from '../skateChaseCamera';
import {CameraLookOffset} from '../cameraLook';
import {CameraPortraitFraming} from '../cameraPortraitFraming';
import {speedSkateFovTarget,stepSpeedSkateFov} from '../cameraSpeedEffect';
import {TUNING} from '../tuning';
import type {Player} from '../player';
import type {Level} from '../level';
import type {Input} from '../input';

/** Render the same park camera as BoneMan after the host has composed its own
 * shot. The two games have different Three builds and different camera axes. */
export class ParkCamera {
  private rig=new SkateChaseCamera();
  private lens=new PerspectiveCamera();
  private portrait=new CameraPortraitFraming();
  private look=new CameraLookOffset();
  private drag=new Vector2();
  private snap=-1;
  private boost=0;
  private target:PerspectiveCamera|null=null;
  private previousView:PerspectiveCamera['view']=null;
  readonly heading=new Vector3(0,0,-1);
  ready=false;
  pointer(dx:number,dy:number){this.drag.x=MathUtils.clamp(this.drag.x+dx*.018,-1,1);this.drag.y=MathUtils.clamp(this.drag.y-dy*.018,-1,1);}
  reset(){
    if(this.target){this.target.view=this.previousView;this.target.updateProjectionMatrix();this.target=null;}
    this.ready=false;this.snap=-1;this.boost=0;this.drag.set(0,0);this.look.reset();
  }
  draw(target:PerspectiveCamera,dt:number,subject:Vector3,p:Player,level:Level,input:Input){
    if(!this.target){this.target=target;this.previousView=target.view;}
    this.portrait.restore(this.lens);this.lens.aspect=target.aspect;this.lens.near=target.near;this.lens.far=target.far;
    const snap=this.snap!==p.renderSnapVersion;this.snap=p.renderSnapVersion;
    if(snap)this.look.reset();
    const speed=p.cameraSkateSpeed;
    this.boost=stepSpeedSkateFov(this.boost,speedSkateFovTarget(speed,speed>0,TUNING.cruiseSpeed,TUNING.maxSpeed,TUNING.parkCamSpeedFovBoost),dt,snap);
    this.rig.update(this.lens,{position:subject,heading:p.skateCameraHeading,up:p.skateCameraUp,
      vertAir:p.vertAir,vertNormal:p.vertNormal,verticalSpeed:p.vVel,speed,grounded:p.skateCameraSupported,bailing:p.skateCameraBailing},
      dt,snap,level.parkSurfaces?.nearby(subject.x,subject.z,30)??level.groundMeshes,
      {camDist:TUNING.parkCamDist,camHeight:TUNING.parkCamHeight,camPitch:TUNING.parkCamPitch,camFov:TUNING.parkCamFov+this.boost});
    this.look.step(input.lookX||this.drag.x,input.lookY||this.drag.y,dt);
    this.drag.multiplyScalar(Math.exp(-5*dt));this.look.apply(this.lens,this.rig.aim);
    this.portrait.apply(this.lens,true);
    target.position.copy(this.lens.position);target.quaternion.copy(this.lens.quaternion);
    const view=this.lens.view;
    if(target.fov!==this.lens.fov||target.view!==view||view?.enabled){target.fov=this.lens.fov;target.view=view;target.updateProjectionMatrix();}
    target.updateMatrixWorld();
    // Looking straight down during the hang must not turn a held travel stick
    // sideways. Keep the last horizontal control heading through that shot.
    if(Math.hypot(this.rig.forward.x,this.rig.forward.z)>.05)this.heading.copy(this.rig.forward).setY(0).normalize();
    else if(!this.ready)this.heading.copy(p.skateCameraHeading).setY(0).normalize();
    this.ready=true;
  }
}

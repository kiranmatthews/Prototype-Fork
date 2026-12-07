import {MathUtils, PerspectiveCamera, Vector2, Vector3} from 'three';
import {SkateChaseCamera} from '../skateChaseCamera';
import {CameraLookOffset} from '../cameraLook';
import type {Player} from '../player';
import type {Level} from '../level';
import type {Input} from '../input';
import {RIDER_SCALE} from './riderScale';
import {TUNING} from '../tuning';

/** Shopify's chase arm as its client builds it: 2.95 m out, 28 degrees above
 * a point 0.4 m over the feet, aimed 1 m over the feet. */
const SHOPIFY_ARM = {distance: 2.95, elevation: 28, base: .4, look: 1};

/** Where Shopify's arm stands for BoneMan. His vert swing was made to meet his
 * own park camera, which stands `parkCamDist` behind and `parkCamHeight` above
 * his feet and looks down `parkCamPitch` at his head. The arm is moved there,
 * in park metres, and keeps its collision, orbit, speed response and lens.
 * Shopify's client scales its distance and height cap and lifts its elevation
 * and aim by these while they are set on the arm. */
export function boneManArmFraming() {
  const back = TUNING.parkCamDist * RIDER_SCALE, eye = TUNING.parkCamHeight * RIDER_SCALE;
  const look = eye - back * Math.tan(MathUtils.degToRad(TUNING.parkCamPitch));
  const elevation = Math.atan2(eye - SHOPIFY_ARM.base, back);
  const distance = back / Math.cos(elevation) / SHOPIFY_ARM.distance;
  return {distance, height: distance, look: look / SHOPIFY_ARM.look,
    elevation: MathUtils.radToDeg(elevation) - SHOPIFY_ARM.elevation};
}

/** The host has composed its chase shot, orbit, collision arm and viewport
 * lens before draw runs. Only banks and vert air need BoneMan's wall frame. */
export class ParkCamera {
  private rig = new SkateChaseCamera();
  private lens = new PerspectiveCamera();
  private look = new CameraLookOffset();
  private drag = new Vector2();
  private direction = new Vector3();
  private parkPosition = new Vector3();
  private snap = -1;
  private swing = 0;
  private trackingBoard = false;
  readonly heading = new Vector3(0,0,-1);
  ready = false;

  pointer(dx:number,dy:number) {
    this.drag.x = MathUtils.clamp(this.drag.x + dx*.018,-1,1);
    this.drag.y = MathUtils.clamp(this.drag.y - dy*.018,-1,1);
  }

  reset() {
    this.ready = this.trackingBoard = false;
    this.snap = -1; this.swing = 0;
    this.look.reset(); this.drag.set(0,0);
  }

  /** `subject` and `level` are in rider space; `target` is the host's camera. */
  draw(target:PerspectiveCamera, dt:number, subject:Vector3, p:Player, level:Level, input:Input) {
    const snap = this.snap !== p.renderSnapVersion;
    this.snap = p.renderSnapVersion;
    const wanted = p.parkVertCameraWeight;
    if (snap) { this.swing = wanted; this.trackingBoard = false; this.look.reset(); }
    else this.swing = MathUtils.lerp(this.swing,wanted,1-Math.exp(-(wanted>this.swing?16:7)*Math.min(dt,.1)));
    if (this.swing < .001 && wanted === 0) this.swing = 0;
    this.look.step(input.lookX||this.drag.x,input.lookY||this.drag.y,dt);
    this.drag.multiplyScalar(Math.exp(-5*dt));
    const tracking = p.boardRolling || this.swing > 0;
    if (tracking) {
      this.lens.aspect = target.aspect;
      // A low air off a rounded coping has only a fraction of a second
      // to show the landing. Advance the wall swing slightly during that air.
      const swingStep = p.vertAir && !p.grounded ? dt * 1.12 : dt;
      this.rig.update(this.lens,{position:subject,heading:p.skateCameraHeading,up:p.skateCameraUp,
        vertAir:p.vertAir,vertNormal:p.vertNormal,verticalSpeed:p.vVel,speed:p.cameraSkateSpeed,
        grounded:p.skateCameraSupported,bailing:p.skateCameraBailing},swingStep,!this.trackingBoard,
        this.swing>0 ? level.parkSurfaces?.nearby(subject.x,subject.z,30) ?? level.groundMeshes : []);
    }
    if (this.swing > 0) {
      this.look.apply(this.lens,this.rig.aim);
      // The rig frames him in rider space. The host's camera is the park's.
      target.position.lerp(this.parkPosition.copy(this.lens.position).multiplyScalar(RIDER_SCALE),this.swing);
      target.quaternion.slerp(this.lens.quaternion,this.swing);
      target.updateMatrixWorld();
    }
    this.trackingBoard = tracking;
    // Preserve BoneMan's damped travel frame through curved faces. Using the
    // instantaneous surface tangent here steers a straight push across a wall.
    // At a standstill the pivot itself sets the line of the next push.
    if (p.parkBoardStanding) this.direction.copy(p.skateCameraHeading);
    else if (tracking) this.direction.copy(this.rig.forward);
    else target.getWorldDirection(this.direction);
    this.direction.y = 0;
    if (this.direction.lengthSq() > .0025) this.heading.copy(this.direction).normalize();
    else if (!this.ready) this.heading.copy(p.camDir);
    this.ready = true;
  }
}

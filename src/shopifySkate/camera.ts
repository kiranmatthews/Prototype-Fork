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

/** Where Shopify's arm stands for BoneMan: Shopify's own low shot, further
 * out. The arm keeps Shopify's elevation, with its speed and air changes, its
 * aim, collision, orbit and lens, and stands as far from him as his own park
 * camera does, `parkCamDist` behind and `parkCamHeight` above his feet in park
 * metres. Shopify's client scales its distance and height cap by these while
 * they are set on the arm. With `clear` set, its collision lets it see
 * through what is between it and him: he is going over a rail, and the rail's
 * thin tube would pull it in against his back for a moment. */
export function boneManArmFraming() {
  const back = TUNING.parkCamDist * RIDER_SCALE, eye = TUNING.parkCamHeight * RIDER_SCALE;
  const distance = Math.hypot(back, eye - SHOPIFY_ARM.base) / SHOPIFY_ARM.distance;
  return {distance, height: distance, look: 1, elevation: 0, clear: false};
}

/** Keep Shopify's chase arm horizontally aligned with its free-look orbit while
 * the player is looking around at a standstill. When they start moving in any
 * direction (screen-forward, sideways, or directly into the camera), the chase
 * arm begins from their chosen look angle instead of whipping 100°–280° back to
 * the stale pre-look arm, and running into the camera engages the arm's natural
 * slack/pass-by behavior before normal chase follow resumes. */
export function syncChaseArmToFreeOrbit(cam: any): void {
  const arm = cam?.arm, free = cam?.free;
  if (!arm || !free || !free.active || free.returning) return;
  const pivot = arm.lookPoint, ground = arm.ground;
  if (!pivot || !ground || !Number.isFinite(free.yaw)) return;
  const rad = MathUtils.degToRad(free.yaw);
  const curDist = Math.hypot(ground.x - pivot.x, ground.z - pivot.z);
  const dist = Number.isFinite(curDist) && curDist > 1.0 && curDist < 12.0 ? curDist : 3.5;
  const gx = pivot.x + Math.sin(rad) * dist;
  const gz = pivot.z + Math.cos(rad) * dist;
  ground.x = gx;
  ground.y = 0;
  ground.z = gz;
  if (arm.trk) { arm.trk.x = gx; arm.trk.z = gz; }
  if (arm.trkVel) { arm.trkVel.x = 0; arm.trkVel.z = 0; }
  if (arm.lastDesired) { arm.lastDesired.x = gx; arm.lastDesired.z = gz; }
  arm.lastWantYaw = NaN;
  arm.slack = false;
  arm.standing = 0;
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

  /** `subject` and `level` are in rider space; `target` is the host's camera.
   * `vertNormal`, when given, is the wall the vert frame keeps in place of his
   * own (a spine crossing keeps the wall he left until he lands). */
  draw(target:PerspectiveCamera, dt:number, subject:Vector3, p:Player, level:Level, input:Input, vertNormal?:Vector3|null) {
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
        vertAir:p.vertAir,vertNormal:vertNormal??p.vertNormal,verticalSpeed:p.vVel,speed:p.cameraSkateSpeed,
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
    // Preserve BoneMan's damped travel frame through curved vert/bank faces.
    // On flat ground, read the live rendered camera direction so board carving
    // and pull-back braking always match what is on screen.
    if (p.parkBoardStanding) this.direction.copy(p.skateCameraHeading);
    else if (this.swing > .25) this.direction.copy(this.rig.forward);
    else target.getWorldDirection(this.direction);
    this.direction.y = 0;
    if (this.direction.lengthSq() > .0025) this.heading.copy(this.direction).normalize();
    else if (!this.ready) this.heading.copy(p.camDir);
    this.ready = true;
  }
}

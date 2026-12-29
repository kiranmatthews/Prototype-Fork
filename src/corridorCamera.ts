import * as THREE from 'three';
import { TUNING } from './tuning';
import { CameraFallHold, CameraJumpAnchor, cameraRigFraming, setCameraRigAim } from './cameraRig';
import { CameraHeroFraming } from './cameraHeroFraming';
import { CameraLookOffset } from './cameraLook';
import { speedSkateFovTarget, stepSpeedSkateFov } from './cameraSpeedEffect';
import type { Level } from './level';
import type { Player } from './player';

/**
 * The game's ordinary camera, for a lab that wants a fall seen as it is in play.
 *
 * It is the course rig of `updateCamera` and `updateBaseCamera` in `src/main.ts`, as that rig stands on
 * a plain course: one that runs one way, with no camera lane, turn zone, boulder, loop or authored
 * view. Read off the same tuner values (Camera: height, distance, tilt, lens, speed lens, jump follow,
 * roll) with the same shared pieces (`cameraRigFraming`, `setCameraRigAim`, `CameraFallHold`, the speed
 * lens, the hero fit, the look offset) and the same easing, step for step:
 *
 * - the eye trails the rider down the course, hard along it and gently across it, and backs off and
 *   lifts while he travels at the lens;
 * - its height is anchored to the ground under him, so a jump rises through the frame, and it rides a
 *   rail, a followed drop and deep water with him;
 * - the shot follows the live rider, then holds for a fatal pit plunge;
 * - the lens widens with board speed, and the horizon rolls with the grind needle.
 *
 * Not here, because a plain course has none of them: the chase camera (skate parks, and the tuner's
 * Chase camera), lanes and their look-ahead, side-scroll zones, the boulder shot, loop and launch
 * shots, and views authored into a level. A change to the course rig in `src/main.ts` is made here too.
 */
export class CorridorCamera {
  /** The horizontal direction the shot looks along: the frame the controls are read in. */
  readonly control = new THREE.Vector3(0, 0, -1);
  private readonly forward = new THREE.Vector3(0, 0, -1);
  private readonly target = new THREE.Vector3();
  private readonly aim = new THREE.Vector3();
  private readonly previous = new THREE.Vector3();
  private readonly look = new CameraLookOffset();
  private readonly hero = new CameraHeroFraming();
  private fallHold = new CameraFallHold();
  private readonly jumpAnchor = new CameraJumpAnchor();
  private snapVersion = -1;
  private anchorY = 0;
  private back = 0;
  private lensPush = 0;
  private roll = 0;

  /** `course` is the way the course runs (the game's is down -Z). */
  constructor(course: { x: number; z: number } = { x: 0, z: -1 }) {
    this.forward.set(course.x, 0, course.z).normalize();
    this.control.copy(this.forward);
  }

  /** Once a drawn frame, after the rider's drawn position is set. `dt` is the play time the frame covers
   * (none while paused); `snap` puts the shot straight where it belongs, as a respawn does. */
  update(camera: THREE.PerspectiveCamera, player: Player, level: Level, dt: number,
    lookX = 0, lookY = 0, snap = false): void {
    if (snap) this.fallHold = new CameraFallHold();
    if (this.fallHold.shouldHold(player, level.killY, () => player.cameraLandingAhead(level),
      () => player.cameraCanRecoverFall(level)) && !snap) return;
    const subject = player.renderPosition;
    const values = level.cameraRig ?? TUNING;
    const snapped = snap || this.snapVersion !== player.renderSnapVersion;
    if (snapped) {
      this.snapVersion = player.renderSnapVersion;
      this.previous.copy(subject);
      this.look.reset();
    }
    const f = this.forward;

    // The lens: the course's own, pushed wider with board speed.
    const skateSpeed = player.cameraSkateSpeed;
    this.lensPush = stepSpeedSkateFov(this.lensPush,
      speedSkateFovTarget(skateSpeed, skateSpeed > 0, TUNING.cruiseSpeed, TUNING.maxSpeed, TUNING.camSpeedFovBoost),
      dt, snapped);
    const fov = values.camFov + this.lensPush;
    if (Math.abs(camera.fov - fov) > 0.005) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    // Travelling at the lens, the rig backs off and lifts.
    const along = dt > 0
      ? ((subject.x - this.previous.x) * f.x + (subject.z - this.previous.z) * f.z) / dt
      : 0;
    this.previous.copy(subject);
    const movingBack = along < -2.5 || (player.grounded && player.speed < -1.5);
    this.back += ((movingBack ? 1 : 0) - this.back) * (snapped ? 1 : Math.min(1, 3 * dt));
    const framing = cameraRigFraming(values, 0, this.back, 0, false, TUNING);

    // Height is anchored to the ground under him and not to him: a jump rises through the frame. How far
    // it may rise before the rig lifts goes with the lens.
    const frameHalf = Math.tan((camera.fov * Math.PI) / 360) * Math.max(0.5, Math.abs(values.camDist));
    const maxRise = THREE.MathUtils.clamp(frameHalf * 1.5, 1.5, 7);
    const waterDeath = player.waterDeathSurface;
    const swimmingView = player.swimming || player.waterJumping;
    const railFollow = player.state === 'grind';
    const followingDrop = this.fallHold.followingDrop;
    const floorY = waterDeath ?? (railFollow ? subject.y : player.groundBelowY);
    const anchorGoal = waterDeath ?? (swimmingView || followingDrop ? subject.y
      : floorY !== null ? Math.max(floorY, subject.y - maxRise)
        : Math.max(this.anchorY, subject.y - maxRise));
    const kickFollow = (player.wallPlantCameraLift ?? 0) > 0.98;
    this.anchorY += (anchorGoal - this.anchorY) *
      (snapped || railFollow || kickFollow || followingDrop ? 1 : Math.min(1, 4.5 * dt));
    // (a spring launch is followed all the way up. Its own shot is not this rig's.)
    const springFollow = player.launchCameraPresentation !== null;
    const airLift = swimmingView || waterDeath !== null || springFollow ? 1
      : Math.max(level.cameraAirLift ?? TUNING.camAirLift, player.wallPlantCameraLift ?? 0);
    const poseYOffset = level.cameraAirLift === 1 ? (player.cameraPoseYOffset ?? 0) : 0;
    const effY = level.cameraRig?.holdJumpHeight ? this.jumpAnchor.step(player, airLift, dt, snapped) :
      THREE.MathUtils.lerp(this.anchorY, waterDeath ?? subject.y, airLift) + poseYOffset;
    this.target.set(subject.x - f.x * framing.distance, effY + framing.height, subject.z - f.z * framing.distance);

    if (snapped || camera.position.distanceTo(this.target) > 30) {
      camera.position.copy(this.target);
      this.anchorY = anchorGoal;
    } else {
      // Hard along the course, gentle across it: a strafe pans the view and does not slide the world.
      const perpX = -f.z, perpZ = f.x;
      const dx = this.target.x - camera.position.x, dz = this.target.z - camera.position.z;
      const ahead = dx * f.x + dz * f.z, across = dx * perpX + dz * perpZ;
      const kAlong = 1 - Math.exp(-9 * dt), kAcross = 1 - Math.exp(-3.2 * dt);
      const kY = 1 - Math.exp(-THREE.MathUtils.lerp(6, 9, airLift) * dt);
      camera.position.x += f.x * ahead * kAlong + perpX * across * kAcross;
      camera.position.z += f.z * ahead * kAlong + perpZ * across * kAcross;
      if (level.cameraRig?.holdJumpHeight || level.cameraAirLift === 1 || springFollow || railFollow || followingDrop) camera.position.y = this.target.y;
      else camera.position.y += (this.target.y - camera.position.y) * kY;
    }

    // Tilt is its own control: built from the eye as it now stands, never from a point looked at.
    setCameraRigAim(this.aim, camera.position, f, framing.pitch);
    this.control.subVectors(this.aim, camera.position);
    this.control.y = 0;
    if (this.control.lengthSq() > 1e-6) this.control.normalize();
    else this.control.copy(f);
    camera.up.set(0, 1, 0);
    camera.lookAt(this.aim);
    // A body followed down a drop is kept in the frame by tilt alone.
    const dropCourse = level.fallRecoveryDrop !== undefined;
    if ((level.cameraAirLift === 1 || followingDrop || dropCourse) &&
        (player.state === 'air' || player.alignPose > 0.05 || dropCourse)) {
      this.hero.apply(camera, player.cameraPoseBounds, dt, snapped);
      camera.getWorldDirection(this.aim).add(camera.position);
    } else this.hero.reset();
    this.look.step(lookX, lookY, dt);
    this.look.apply(camera, this.aim);

    // The horizon leans with the grind needle, eased on and off the rail.
    const meter = player.balanceMeter;
    const rollGoal = meter && meter.mode === 'grind'
      ? -meter.bal * THREE.MathUtils.degToRad(TUNING.camBalanceRoll) : 0;
    this.roll += (rollGoal - this.roll) * (snapped ? 1 : 1 - Math.exp(-7 * dt));
    if (Math.abs(this.roll) > 1e-4) camera.rotateZ(this.roll);
  }
}

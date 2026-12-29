import * as THREE from 'three';
import type { BossEncounter } from './encounter';

// A boss fight is filmed in the WORLD: the lens hangs in front of the arena and
// the stage tilts, heaves and is carried about in front of it. The level's own
// space is the stage's, so the solved shot is carried into it through the
// stage's pose for the frame being drawn. Restore before the ordinary rig updates.

const UP = new THREE.Vector3(0, 1, 0);

export class ColossusCamera {
  private applied = false;
  private readonly basePosition = new THREE.Vector3();
  private readonly baseQuaternion = new THREE.Quaternion();
  private readonly baseUp = new THREE.Vector3();
  private baseFov = 49;
  private baseNear = .1;
  private active: BossEncounter | null = null;
  // The shot, in the world.
  private readonly eye = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private fov = 62;
  private near = .1;
  private readonly wantEye = new THREE.Vector3();
  private readonly wantTarget = new THREE.Vector3();
  /** Where the shot's anchor was a frame ago: what it has moved since, the lens has too. */
  private readonly anchor = new THREE.Vector3();
  private anchored = false;
  private readonly riderWorld = new THREE.Vector3();
  private readonly shakenEye = new THREE.Vector3();
  private readonly shakenTarget = new THREE.Vector3();
  private readonly levelEye = new THREE.Vector3();
  private readonly levelTarget = new THREE.Vector3();
  private readonly inverse = new THREE.Quaternion();
  private readonly travel = new THREE.Vector3();
  private clock = 0;

  restore(camera: THREE.PerspectiveCamera): void {
    if (!this.applied) return;
    camera.position.copy(this.basePosition); camera.quaternion.copy(this.baseQuaternion); camera.up.copy(this.baseUp);
    if (camera.fov !== this.baseFov || camera.near !== this.baseNear) {
      camera.fov = this.baseFov; camera.near = this.baseNear;
      camera.updateProjectionMatrix();
    }
    this.applied = false;
  }

  /** Solve this frame's shot round the rider (given in the level's own space) and take over the lens. */
  apply(camera: THREE.PerspectiveCamera, boss: BossEncounter | null, subject: THREE.Vector3, dt: number, snap = false): void {
    if (!boss) { this.active = null; return; }
    const cut = snap || this.active !== boss || boss.consumeCameraCut();
    this.active = boss;
    this.save(camera);
    const seconds = Math.max(0, Math.min(dt, 0.1));
    this.clock += seconds;
    this.riderWorld.copy(subject).applyMatrix4(boss.frameMatrix);
    this.followShot(boss, camera.aspect, seconds, cut);
    this.write(camera, boss);
  }

  private followShot(boss: BossEncounter, aspect: number, seconds: number, cut: boolean): void {
    const shot = boss.shot(this.riderWorld, this.wantEye, this.wantTarget, aspect);
    this.near = shot.near ?? this.baseNear;
    if (cut) { this.eye.copy(this.wantEye); this.target.copy(this.wantTarget); this.fov = shot.fov; }
    else {
      if (shot.anchor && this.anchored) { this.travel.subVectors(shot.anchor, this.anchor); this.eye.add(this.travel); this.target.add(this.travel); }
      const k = 1 - Math.exp(-shot.response * seconds);
      this.eye.lerp(this.wantEye, k); this.target.lerp(this.wantTarget, k);
      this.fov += (shot.fov - this.fov) * k;
    }
    this.anchored = !!shot.anchor;
    if (shot.anchor) this.anchor.copy(shot.anchor);
  }

  /** Hold in world space while the ordinary rig is suspended. A flick can
   * reveal the boss again after the rider slides away. Never follow the
   * body on the lens, and keep its near-plane allowance until respawn. */
  hold(camera: THREE.PerspectiveCamera, boss: BossEncounter | null, dt: number, nearLimit = Infinity): void {
    if (!boss || this.active !== boss) return;
    if (!this.applied) this.save(camera);
    const seconds = Math.max(0, Math.min(dt, 0.1));
    this.clock += seconds;
    if (boss.deathWatch && Number.isFinite(nearLimit)) this.followShot(boss, camera.aspect, seconds, false);
    this.write(camera, boss, Math.min(this.near, nearLimit));
  }

  private save(camera: THREE.PerspectiveCamera): void {
    this.basePosition.copy(camera.position); this.baseQuaternion.copy(camera.quaternion); this.baseUp.copy(camera.up);
    this.baseFov = camera.fov; this.baseNear = camera.near; this.applied = true;
  }

  private write(camera: THREE.PerspectiveCamera, boss: BossEncounter, near = this.near): void {
    // Impacts shake the lens, never the simulation.
    const trauma = boss.shake * boss.shake, t = this.clock;
    this.shakenEye.copy(this.eye); this.shakenTarget.copy(this.target);
    if (trauma > 1e-4) {
      this.shakenEye.x += Math.sin(t * 47.1) * trauma * 0.9; this.shakenEye.y += Math.sin(t * 61.7 + 1.3) * trauma * 1.1;
      this.shakenTarget.x += Math.sin(t * 39.3 + 2.1) * trauma * 1.4; this.shakenTarget.y += Math.sin(t * 53.9 + 0.4) * trauma * 1.6;
    }
    this.levelEye.copy(this.shakenEye).applyMatrix4(boss.frameInverse);
    this.levelTarget.copy(this.shakenTarget).applyMatrix4(boss.frameInverse);
    this.inverse.copy(boss.frameQuaternion).invert();
    camera.position.copy(this.levelEye);
    // The horizon stays the world's: the stage tilts in frame, the arena does not.
    camera.up.copy(UP).applyQuaternion(this.inverse);
    camera.lookAt(this.levelTarget);
    if (Math.abs(camera.fov - this.fov) > 1e-3 || camera.near !== near) {
      camera.fov = this.fov; camera.near = near;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld(true);
  }

  get diagnostics() {
    return { active: !!this.active, eye: this.eye.toArray(), target: this.target.toArray(), fov: this.fov };
  }
}

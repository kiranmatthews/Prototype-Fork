import * as THREE from 'three';
import type { CalderaColossusEncounter } from './calderaColossus';

// The fight is filmed in the WORLD: the lens hangs over the lake and the pipe
// heaves, see-saws and is carried about in front of it. The level's own space
// is the pipe's, so the solved shot is carried into it through the hull's pose
// for the frame being drawn. Restore before the ordinary rig updates.

const UP = new THREE.Vector3(0, 1, 0);

export class ColossusCamera {
  private applied = false;
  private readonly basePosition = new THREE.Vector3();
  private readonly baseQuaternion = new THREE.Quaternion();
  private readonly baseUp = new THREE.Vector3();
  private baseFov = 49;
  private active: CalderaColossusEncounter | null = null;
  // The shot, in the world.
  private readonly eye = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private fov = 62;
  private readonly wantEye = new THREE.Vector3();
  private readonly wantTarget = new THREE.Vector3();
  private readonly riderWorld = new THREE.Vector3();
  private readonly shakenEye = new THREE.Vector3();
  private readonly shakenTarget = new THREE.Vector3();
  private readonly levelEye = new THREE.Vector3();
  private readonly levelTarget = new THREE.Vector3();
  private readonly inverse = new THREE.Quaternion();
  private clock = 0;

  restore(camera: THREE.PerspectiveCamera): void {
    if (!this.applied) return;
    camera.position.copy(this.basePosition); camera.quaternion.copy(this.baseQuaternion); camera.up.copy(this.baseUp);
    if (camera.fov !== this.baseFov) { camera.fov = this.baseFov; camera.updateProjectionMatrix(); }
    this.applied = false;
  }

  /** Solve this frame's shot round the rider (given in the level's own space) and take over the lens. */
  apply(camera: THREE.PerspectiveCamera, boss: CalderaColossusEncounter | null, subject: THREE.Vector3, dt: number, snap = false): void {
    if (!boss) { this.active = null; return; }
    const cut = snap || this.active !== boss || boss.consumeCameraCut();
    this.active = boss;
    this.save(camera);
    const seconds = Math.max(0, Math.min(dt, 0.1));
    this.clock += seconds;
    this.riderWorld.copy(subject).applyMatrix4(boss.frameMatrix);
    const shot = boss.shot(this.riderWorld, this.wantEye, this.wantTarget, camera.aspect);
    if (cut) { this.eye.copy(this.wantEye); this.target.copy(this.wantTarget); this.fov = shot.fov; }
    else {
      const k = 1 - Math.exp(-shot.response * seconds);
      this.eye.lerp(this.wantEye, k); this.target.lerp(this.wantTarget, k);
      this.fov += (shot.fov - this.fov) * k;
    }
    this.write(camera, boss);
  }

  /** Keep the last shot fixed in the world while the ordinary rig is not running (a death watch). */
  hold(camera: THREE.PerspectiveCamera, boss: CalderaColossusEncounter | null, dt: number): void {
    if (!boss || this.active !== boss) return;
    if (!this.applied) this.save(camera);
    this.clock += Math.max(0, Math.min(dt, 0.1));
    this.write(camera, boss);
  }

  private save(camera: THREE.PerspectiveCamera): void {
    this.basePosition.copy(camera.position); this.baseQuaternion.copy(camera.quaternion); this.baseUp.copy(camera.up);
    this.baseFov = camera.fov; this.applied = true;
  }

  private write(camera: THREE.PerspectiveCamera, boss: CalderaColossusEncounter): void {
    // Impacts shake the lens, never the simulation.
    const trauma = boss.shake * boss.shake, t = this.clock;
    this.shakenEye.copy(this.eye); this.shakenTarget.copy(this.target);
    if (trauma > 1e-4) {
      this.shakenEye.x += Math.sin(t * 47.1) * trauma * 0.9; this.shakenEye.y += Math.sin(t * 61.7 + 1.3) * trauma * 1.1;
      this.shakenTarget.x += Math.sin(t * 39.3 + 2.1) * trauma * 1.4; this.shakenTarget.y += Math.sin(t * 53.9 + 0.4) * trauma * 1.6;
    }
    boss.setEye(this.shakenEye);
    this.levelEye.copy(this.shakenEye).applyMatrix4(boss.frameInverse);
    this.levelTarget.copy(this.shakenTarget).applyMatrix4(boss.frameInverse);
    this.inverse.copy(boss.frameQuaternion).invert();
    camera.position.copy(this.levelEye);
    // The horizon stays the world's: the pipe tilts in frame, the lake does not.
    camera.up.copy(UP).applyQuaternion(this.inverse);
    camera.lookAt(this.levelTarget);
    if (Math.abs(camera.fov - this.fov) > 1e-3) { camera.fov = this.fov; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld(true);
  }

  get diagnostics() {
    return { active: !!this.active, eye: this.eye.toArray(), target: this.target.toArray(), fov: this.fov };
  }
}

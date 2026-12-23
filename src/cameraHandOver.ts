import * as THREE from 'three';

const eased = (t: number): number => { const x = THREE.MathUtils.clamp(t, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
const reduced = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

/** Swings the picture from one camera rig to another around the runner.
 *
 * Both shots are held relative to the runner, so a change made at full speed
 * orbits them instead of dragging the frame across the course. The rig that
 * takes over starts settled on its own shot; this layer only bends the
 * published picture and gives the rig's own pose back before its next step. */
export class CameraHandOver {
  private readonly eye = new THREE.Vector3();
  private readonly aim = new THREE.Vector3();
  private fov = 48;
  private known = false;
  private age = 1;
  private seconds = 0;
  private applied = false;
  private readonly position = new THREE.Vector3();
  private readonly orientation = new THREE.Quaternion();
  private readonly up = new THREE.Vector3();
  private lens = 48;
  private readonly toEye = new THREE.Vector3();
  private readonly toAim = new THREE.Vector3();
  private readonly flat = new THREE.Vector3();

  get active(): boolean { return this.seconds > 0 && this.age < this.seconds; }

  /** Takes the picture of the last frame as the start of a swing. */
  begin(seconds: number): void { if (!this.known) return; this.seconds = seconds; this.age = 0; this.started = false; }
  cancel(): void { this.seconds = 0; this.known = false; }

  restore(camera: THREE.PerspectiveCamera): void {
    if (!this.applied) return;
    camera.position.copy(this.position); camera.quaternion.copy(this.orientation); camera.up.copy(this.up);
    if (camera.fov !== this.lens) { camera.fov = this.lens; camera.updateProjectionMatrix(); }
    this.applied = false;
  }

  private started = false;
  private readonly fromEye = new THREE.Vector3();
  private readonly fromAim = new THREE.Vector3();
  private fromFov = 48;

  apply(camera: THREE.PerspectiveCamera, subject: THREE.Vector3, dt: number, snap: boolean): void {
    if (snap) this.seconds = 0;
    if (this.active) {
      if (!this.started) { this.fromEye.copy(this.eye); this.fromAim.copy(this.aim); this.fromFov = this.fov; this.started = true; }
      this.age += dt;
      const t = eased(this.age / this.seconds);
      this.position.copy(camera.position); this.orientation.copy(camera.quaternion); this.up.copy(camera.up); this.lens = camera.fov; this.applied = true;
      this.toEye.copy(camera.position).sub(subject); this.reach(camera, this.toEye, this.toAim);
      // Turn the arm round the runner by the short way, then blend its reach and height.
      const start = Math.atan2(this.fromEye.x, this.fromEye.z), end = Math.atan2(this.toEye.x, this.toEye.z);
      const angle = start + Math.atan2(Math.sin(end - start), Math.cos(end - start)) * t;
      const arm = THREE.MathUtils.lerp(Math.hypot(this.fromEye.x, this.fromEye.z), Math.hypot(this.toEye.x, this.toEye.z), t);
      camera.position.set(subject.x + Math.sin(angle) * arm, subject.y + THREE.MathUtils.lerp(this.fromEye.y, this.toEye.y, t), subject.z + Math.cos(angle) * arm);
      camera.up.set(0, 1, 0); camera.lookAt(this.flat.copy(this.fromAim).lerp(this.toAim, t).add(subject));
      camera.fov = THREE.MathUtils.lerp(this.fromFov, this.lens, t); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    }
    this.eye.copy(camera.position).sub(subject); this.reach(camera, this.eye, this.aim); this.fov = camera.fov; this.known = true;
  }

  /** The point beside the runner that this shot looks at. */
  private reach(camera: THREE.PerspectiveCamera, eye: THREE.Vector3, out: THREE.Vector3): void {
    camera.getWorldDirection(out);
    const depth = Math.max(1, -(out.x * eye.x + out.y * eye.y + out.z * eye.z));
    out.multiplyScalar(depth).add(eye);
  }
}

/** A short rumble of the picture when something heavy lands. It never touches
 * the rig underneath, and stays still for players who ask for reduced motion. */
export class CameraQuake {
  private level = 0;
  private time = 0;
  private applied = false;
  private readonly position = new THREE.Vector3();
  private readonly orientation = new THREE.Quaternion();
  private readonly shift = new THREE.Vector3();

  restore(camera: THREE.PerspectiveCamera): void {
    if (!this.applied) return;
    camera.position.copy(this.position); camera.quaternion.copy(this.orientation); this.applied = false;
  }

  apply(camera: THREE.PerspectiveCamera, hit: number, distance: number, dt: number, snap: boolean): void {
    if (snap) this.level = 0;
    this.level = Math.min(1, Math.max(this.level, hit)); this.time += dt;
    if (this.level <= .004 || reduced?.matches) { this.level = 0; return; }
    this.position.copy(camera.position); this.orientation.copy(camera.quaternion); this.applied = true;
    const t = this.time, reach = this.level * this.level * Math.min(1.1, .012 * distance + .12);
    this.shift.set(Math.sin(t * 47) + .6 * Math.sin(t * 83 + 1), Math.sin(t * 59 + 2) + .6 * Math.sin(t * 97), 0)
      .multiplyScalar(reach * .5).applyQuaternion(camera.quaternion);
    camera.position.add(this.shift); camera.rotateZ(Math.sin(t * 41 + .5) * this.level * this.level * .012);
    camera.updateMatrixWorld();
    this.level *= Math.exp(-3.4 * dt);
  }
}

import * as THREE from 'three';

/** Something flying into the lens and cracking it: what CrackedDisplay reads (a chase boulder's run, a rider
 * flicked out of a boss's stage). */
export interface LensImpactRun {
  readonly duration: number;
  readonly cameraPosition: THREE.Vector3;
  readonly cameraDirection: THREE.Vector3;
  readonly elapsed: number;
  readonly hit: boolean;
  readonly hitAge: number;
  readonly watchSeconds: number;
  /** The loop heard on the way in (none for a silent approach) and the hits heard at the glass, one per
   * crack variant. Left out, the boulder's own. */
  readonly sounds?: { readonly rush: string | null; readonly hits: readonly string[] };
  /** The camera's owner places it afresh every frame (a boss's held shot moves with his stage): the impact's
   * kick and shake go on top of where it is now, and the run is told where that is. */
  track?(camera: THREE.Camera): void;
}

const BODY_MIDDLE = .9;
/** Head over heels on the way in (whole turns, so it arrives the way it is meant to), and the roll it lands with. */
const TURNS = 2, LAND_ROLL = .22;
const _view = new THREE.Vector3(), _end = new THREE.Vector3(), _q = new THREE.Quaternion(), _mid = new THREE.Vector3();
const _up = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
const _axis = new THREE.Vector3(), _m = new THREE.Matrix4(), _face = new THREE.Quaternion(), _turn = new THREE.Quaternion();
const _land = new THREE.Quaternion();
const IDENTITY = new THREE.Quaternion();

/** A rider flicked out of the play plane at the lens: from where he was struck, up and straight at the
 * camera, tumbling head over heels, to stop a few metres short of the glass (a body nearly fills the frame
 * there) face first and spread on it, crack it and slide down it. The end of the flight follows the camera,
 * so a body on the glass stays on the glass while the shot moves with a boss's stage. */
export class BodyLensRun implements LensImpactRun {
  readonly cameraPosition = new THREE.Vector3();
  readonly cameraDirection = new THREE.Vector3(0, 0, -1);
  /** The shot's own up (a boss's held shot keeps the world's horizon while his stage tilts in it). */
  readonly cameraUp = new THREE.Vector3(0, 1, 0);
  readonly sounds = { rush: null, hits: ['boulderCameraHit1', 'boulderCameraHit2', 'boulderCameraHit3'] } as const;
  readonly duration: number;
  elapsed = 0;
  hit = false;
  private readonly from = new THREE.Vector3();

  /** `from`: the body's root (his feet) when struck. `stop`: how far short of the eye the body's middle
   * comes to rest. */
  constructor(from: THREE.Vector3, eye: THREE.Vector3, view: THREE.Vector3, private readonly stop = 6.2) {
    this.from.copy(from);
    this.cameraPosition.copy(eye);
    this.cameraDirection.copy(view).normalize();
    this.duration = THREE.MathUtils.clamp(this.end(_end).distanceTo(from) / 95, .55, .9);
  }

  get hitAge(): number { return Math.max(0, this.elapsed - this.duration); }
  get watchSeconds(): number { return this.duration + 2.3; }

  track(camera: THREE.Camera): void {
    this.cameraPosition.copy(camera.position);
    this.cameraDirection.copy(camera.getWorldDirection(_view));
    this.cameraUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
  }

  /** Where the body's root rests on the glass. */
  private end(out: THREE.Vector3): THREE.Vector3 {
    return out.copy(this.cameraPosition).addScaledVector(this.cameraDirection, this.stop).setY(out.y - BODY_MIDDLE);
  }

  /** One fixed step: the body's root (`out`) along the flight, then down the glass. */
  step(dt: number, out: THREE.Vector3): void {
    this.elapsed += dt;
    this.end(_end);
    if (this.elapsed < this.duration) {
      const u = this.elapsed / this.duration, w = 1 - u;
      // A quadratic arc whose top is lifted a little over the straight line.
      const lift = Math.max(3, this.from.distanceTo(_end) * .1);
      _mid.copy(this.from).lerp(_end, .5); _mid.y += lift;
      out.set(0, 0, 0).addScaledVector(this.from, w * w).addScaledVector(_mid, 2 * w * u).addScaledVector(_end, u * u);
      return;
    }
    this.hit = true;
    // Flattened on the glass, a breath, then sliding down it.
    const t = Math.max(0, this.hitAge - .35);
    out.copy(_end).addScaledVector(this.cameraDirection, .25 * (1 - Math.exp(-this.hitAge * 9)));
    out.addScaledVector(this.cameraUp, -Math.min(2.4, 1.6 * t * t)); // (down the shot, which a stage's tilt rolls)
  }

  /** Turn the drawn body (its root group) about its own middle and carry that middle along the flight, from
   * `root` (where his feet would be) up by a body's middle. `body` is the drawn body's orientation without the
   * run (x its left, y from its hips to its head, z its front) and `middle` where its middle is drawn without
   * the run: head over heels on the way in, turning to face the lens as it comes, and on the glass face first,
   * upright in the shot and rolled a little, however it was lying when struck. */
  pose(group: THREE.Object3D, root: THREE.Vector3, body: THREE.Quaternion, middle: THREE.Vector3): void {
    const u = Math.min(1, this.elapsed / this.duration);
    if (u <= 0) return;
    // The landing: its front at the lens and its head up the shot.
    _z.copy(this.cameraDirection).negate();
    _y.copy(this.cameraUp).addScaledVector(_z, -this.cameraUp.dot(_z)).normalize();
    _x.crossVectors(_y, _z);
    _face.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
    _face.premultiply(_turn.setFromAxisAngle(_z, LAND_ROLL));
    // What takes the body from how it is drawn to that, eased in over the flight...
    _land.copy(body).invert().premultiply(_face);
    _q.slerpQuaternions(IDENTITY, _land, u * u * (3 - 2 * u));
    // ...under whole turns forward about the shot's horizontal (with a little twist), quick off the finger
    // and run down to nothing at the glass.
    const spin = 1 - (1 - u) * (1 - u);
    _axis.copy(_x).addScaledVector(_z, .3).normalize();
    _q.premultiply(_turn.setFromAxisAngle(_axis, Math.PI * 2 * TURNS * spin));
    // Turned about its middle, and that middle on the flight.
    _mid.copy(middle).sub(group.position).applyQuaternion(_q);
    group.quaternion.premultiply(_q);
    group.position.copy(root).add(_up.set(0, BODY_MIDDLE, 0)).sub(_mid);
  }
}

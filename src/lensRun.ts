import * as THREE from 'three';
import { characterElasticityAmplitudes } from './animation/elasticity';
import type { CartoonGlovePose } from './character/cartoonGlove';
import type { CharacterProportionSettingsValue } from './character/settings';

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
  /** Ease the fracture out of focus when the subject behind it takes over the shot. */
  readonly glassOpacity?: number;
  /** Where the face breaks the glass, in frame heights below the optical centre. */
  readonly fractureOffset?: number;
  /** The loop heard on the way in (none for a silent approach) and the hits heard at the glass, one per
   * crack variant. Left out, the boulder's own. */
  readonly sounds?: { readonly rush: string | null; readonly hits: readonly string[] };
  /** How hard the hit knocks the camera, as a share of a boulder's: both its kick back along the view (1.8 m
   * before the kick's shaping, which peaks at about three quarters of that 50 ms after the hit) and its shake.
   * Left out, 1. */
  readonly knock?: number;
  /** The camera's owner places it afresh every frame (a boss's held shot moves with his stage): the impact's
   * kick and shake go on top of where it is now, and the run is told where that is. */
  track?(camera: THREE.Camera): void;
}

/** The rider's skull, measured off his drawn head as he is struck (metres, along the head's own axes). */
export interface LensSkull {
  /** From the bottom of its jaw to its crown. */
  readonly height: number;
  /** From side to side. */
  readonly width: number;
  /** How far its face stands out in front of its visual centre. */
  readonly front: number;
  /** How far the middle of its height is above its visual centre. */
  readonly middle: number;
}

/** The body as it is drawn this frame without the run (world): what BodyLensRun.pose turns and places. */
export interface LensBody {
  /** Its hips: it tumbles off the stage about them. */
  readonly hips: THREE.Vector3;
  /** Its skull's visual centre: it arrives on the glass by it. */
  readonly head: THREE.Vector3;
  /** Its head's own axes: x its left, y its crown, z out of its face. */
  readonly headOrientation: THREE.Quaternion;
}

/** How much of the frame's height the skull fills as it lands on the glass, and how far above the middle of
 * the frame its middle lands (a share of half the frame's height). */
const FILL = .65, LIFT = .07;
/** ...and the most of the frame's width it may fill once it has settled on the glass, flattened a little wider
 * (a narrow, upright frame: the skull fills that instead). */
const FILL_ACROSS = .8;
/** However small a skull measures or wide a shot is, the glass is never nearer the eye than this (metres). */
const NEAREST = 1;
const SPLAT = characterElasticityAmplitudes('bail');
/** Head over heels on the way in (whole turns, so it arrives the way it is meant to), and the roll it lands with. */
const TURNS = 2, LAND_ROLL = .1;
/** The camera's knock as the face hits, a twelfth of a boulder's (a kick back of 0.15 m). The face on the glass
 * goes with the lens (holdToShot), so the knock jolts the world behind it; a boulder's would throw the whole shot
 * about under it. */
const KNOCK = 1 / 12;
/** On the glass: the breath held there, then the slide down it, a frame's height in SLIDE seconds (and on). */
const HOLD = .5, SLIDE = 1.5;
/** The face on the glass: how quickly it flattens, how flat (1 at the most), how its spring back rings out
 * (seconds to fall by e, radians a second) and how flat it stays. */
const SQUASH_IN = .035, SQUASH_DECAY = .1, SQUASH_RING = 24, SQUASH_SETTLE = .35;
/** ...and what that flattening is, at the most, along the head's axes: wider, a little taller, shallower. */
const SQUASH_WIDE = .3, SQUASH_TALL = .12, SQUASH_FLAT = .42;
const _view = new THREE.Vector3(), _end = new THREE.Vector3(), _q = new THREE.Quaternion(), _mid = new THREE.Vector3();
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _pivot = new THREE.Vector3();
const _axis = new THREE.Vector3(), _m = new THREE.Matrix4(), _face = new THREE.Quaternion(), _turn = new THREE.Quaternion();
const _land = new THREE.Quaternion(), _squash = new THREE.Vector3();
const _placedShot = new THREE.Matrix4(), _drawnShot = new THREE.Matrix4(), _change = new THREE.Matrix4();
const _eye = new THREE.Vector3(), _look = new THREE.Vector3(), _up = new THREE.Vector3(), _moved = new THREE.Vector3();
const _changeTurn = new THREE.Quaternion(), _heldTurn = new THREE.Quaternion(), _changeScale = new THREE.Vector3();
const _bx = new THREE.Vector3(), _by = new THREE.Vector3(), _bz = new THREE.Vector3();
const IDENTITY = new THREE.Quaternion();

/** The shot a step placed the body against (its eye, which way it looked, its up) and how far along its flight
 * the body was then. */
interface PlacedShot { readonly eye: THREE.Vector3; readonly view: THREE.Vector3; readonly up: THREE.Vector3; flight: number }

/** A shot's frame, as a camera's world matrix: x its right, y its up, z back out of it, at its eye. */
function shotFrame(out: THREE.Matrix4, eye: THREE.Vector3, view: THREE.Vector3, up: THREE.Vector3): THREE.Matrix4 {
  _bz.copy(view).normalize().negate();
  _by.copy(up).addScaledVector(_bz, -up.dot(_bz)).normalize();
  _bx.crossVectors(_by, _bz);
  return out.makeBasis(_bx, _by, _bz).setPosition(eye);
}

/** A rider flicked out of the play plane at the lens: from where he was struck, up and straight at the
 * camera, tumbling head over heels, to land face first on the glass, so close his skull fills most of the
 * frame (spread on it: the pose is the player's), crack it, flatten against it, hold and slide down it. The
 * end of the flight follows the camera, and the body is held to the shot as it is drawn (holdToShot), so a
 * body on the glass stays on the glass while a boss's shot sways with his stage and shakes with his blows. */
export class BodyLensRun implements LensImpactRun {
  readonly cameraPosition = new THREE.Vector3();
  readonly cameraDirection = new THREE.Vector3(0, 0, -1);
  /** The shot's own up (a boss's held shot keeps the world's horizon while his stage tilts in it). */
  readonly cameraUp = new THREE.Vector3(0, 1, 0);
  readonly sounds = { rush: null, hits: ['boulderCameraHit1', 'boulderCameraHit2', 'boulderCameraHit3'] } as const;
  readonly knock = KNOCK;
  readonly duration: number;
  /** Where the body's pivot is this step: its hips as it leaves the stage, its skull's centre on the glass. */
  readonly point = new THREE.Vector3();
  elapsed = 0;
  hit = false;
  /** The shot's vertical field of view, in degrees, and its width over its height. */
  private fov: number;
  private aspect: number;
  /** How far along its flight the body is (1 on the glass). */
  private flight = 0;
  private readonly from = new THREE.Vector3();
  private readonly rootOffset = new THREE.Vector3();
  /** The shots the last two steps placed the body against, the earlier first (what holdToShot moves it from). */
  private readonly placed: readonly [PlacedShot, PlacedShot];
  /** Whether the skull has been measured again as the splat stands it up (resize). */
  resized = false;

  /** `root`: the body's root (his feet) when struck, and `hips` where his hips are drawn then. `skull`: his
   * skull's size (the glass is where its face stands out to). `fov` and `aspect`: the shot's vertical field
   * of view (degrees) and its width over its height as the run begins; track() keeps them. */
  constructor(root: THREE.Vector3, hips: THREE.Vector3, eye: THREE.Vector3, view: THREE.Vector3,
    public skull: LensSkull, fov: number, aspect = 16 / 9, private readonly minWatch = 0) {
    this.from.copy(hips);
    this.point.copy(hips);
    this.rootOffset.copy(root).sub(hips);
    this.cameraPosition.copy(eye);
    this.cameraDirection.copy(view).normalize();
    const shot = (): PlacedShot => ({ eye: eye.clone(), view: this.cameraDirection.clone(), up: this.cameraUp.clone(), flight: 0 });
    this.placed = [shot(), shot()];
    this.fov = fov;
    this.aspect = aspect;
    this.duration = THREE.MathUtils.clamp(this.glass(_end).distanceTo(hips) / 95, .55, .9);
  }

  /** The skull measured again as the splat stands it up on the way in (the player does, once it has spread):
   * struck crouched or crawling, his head was pitched through his body's stretch and measured smaller than it
   * is drawn on the glass. The glass moves a few centimetres to it, mid-flight. */
  resize(skull: LensSkull): void {
    this.skull = skull;
    this.resized = true;
  }

  get hitAge(): number { return Math.max(0, this.elapsed - this.duration); }
  readonly fractureOffset = .032;
  get glassOpacity(): number { return 1 - .647 * THREE.MathUtils.smootherstep(this.hitAge, .687, 1.388); }
  get slideAge(): number { return Math.max(0, this.hitAge - HOLD); }

  /** Work in the rider's presentation proportions, before the two-bone
   * arm solves. Bring the shoulders round the ribs, tuck the chin into
   * the collar and let the chest catch up with the face on impact. */
  private fitted?: CharacterProportionSettingsValue;
  fit(body: Readonly<CharacterProportionSettingsValue>): Readonly<CharacterProportionSettingsValue> {
    const w = this.spread;
    if (!w) return body;
    const t = this.elapsed - this.duration;
    const ease = THREE.MathUtils.smoothstep;
    const throwOut = ease(t,-.329,-.145)*(1-ease(t,-.109,.009));
    const thump = ease(t,-.012,.064)*(1-ease(t,.067,.178));
    const echo = ease(t,.102,.212)*(1-ease(t,.233,.427));
    const slide = ease(this.slideAge,.006,.341)*(1-ease(this.slideAge,.434,.685));
    const [chest,arm,fore,thigh,shin] = SPLAT;
    const fit = this.fitted ??= { ...body };
    Object.assign(fit,body);
    fit.shoulderWidth *= 1 - .306*w;
    fit.shortsWidth *= 1 - .102*w;
    fit.shortsHeight *= 1 + .047*w;
    fit.neckLength -= (.718 + .268*thump - .092*echo)*w;
    fit.headForwardOffset += .078*w;
    const force = .656*throwOut - thump + .436*echo;
    fit.torsoLength *= 1 + chest*force*w;
    fit.upperArmLength *= 1 + arm*(1.451 + .544*force + .876*slide)*w;
    fit.forearmLength *= 1 + fore*(1.274 + .365*throwOut + 1.216*slide)*w;
    fit.thighLength *= 1 + thigh*force*w;
    fit.shinLength *= 1 + shin*(.475*throwOut - .631*thump + .36*echo)*w;
    return fit;
  }

  /** Lead with one knee, then throw both boots back as the palms
   * meet the glass. Keep the thighs inside the wide denim cuffs. */
  splay(joint: THREE.Object3D, w: number): void {
    const name = joint.name;
    if (!name.startsWith('hip-') && !name.startsWith('knee-') && !name.startsWith('ankle-')) return;
    const sign = name.endsWith('left') ? 1 : -1;
    const t = this.elapsed - this.duration - (sign < 0 ? .056 : 0);
    const ease = THREE.MathUtils.smoothstep;
    const kick = Math.sin(19*t + (sign > 0 ? 1.67 : -.27)) * (1 - ease(t,-.082,.112));
    const check = ease(t,-.124,.006) * (1 - ease(t,.102,.322));
    if (name.startsWith('hip-')) {
      joint.rotateX(w * (.288*kick - .115*check));
      joint.rotateZ(w * sign * (.062*check + .066*kick));
    } else if (name.startsWith('knee-')) joint.rotateX(w * (.53*kick + .37*check));
    else joint.rotateX(w * (-.284*kick + .242*check));
  }

  /** The first glove comes off with the start of the slide. The other
   * stays behind as the arm stretches, then lets go a digit at a time. */
  gloveSlip(catching: boolean): number {
    return this.slideAge - (catching ? .413 : .047);
  }

  fingers(catching: boolean): CartoonGlovePose {
    const t = this.elapsed - this.duration - (catching ? .007 : -.011);
    const fall = this.gloveSlip(catching);
    const ease = THREE.MathUtils.smoothstep;
    // Reach with the index first. Press flat from palm to tips, spread
    // from the impact, then try to catch the glass on the way down.
    const slap = ease(t,-.18,.041) - .397*ease(t,.074,.244);
    const tug = ease(fall,-.099,.073) * (1-ease(fall,.104,.286));
    const curl = (lead: number) => (.24+.88*lead)*(1-ease(t,-.33+lead,-.129+lead))
      + (.31+1.09*lead)*ease(fall+lead,.117,.307)*(1-.427*ease(fall+lead,.319,.61));
    return {
      indexCurl: curl(0),
      middleCurl: curl(.032),
      outerCurl: curl(.067),
      thumbCurl: curl(.018),
      thumbOpposition: .291*(1-ease(t,-.242,-.061))+.327*ease(fall,.071,.233),
      spread: .162+.635*slap-.254*tug-.463*ease(fall,.076,.295),
      cup: .093*(1-ease(t,-.291,-.067))+.358*ease(fall,.081,.204),
    };
  }

  /** Distance down the glass in metres. The palms use the same travel
   * as the skull so a planted glove can hang on as the head slides. */
  get slideDistance(): number {
    const s = this.slideAge / SLIDE;
    return 2 * this.stop * this.halfHeight * (s < 1 ? s * s : 2 * s - 1);
  }

  get watchSeconds(): number { return Math.max(this.duration + 2.3, this.minWatch); }
  /** How far into its splat on the glass the body has spread: none as it leaves the stage, all of it before it
   * lands (the player poses it). */
  get spread(): number { return this.hit ? 1 : THREE.MathUtils.smoothstep(this.flight, .12, .8); }

  /** Half the frame's height a metre out from the eye. */
  private get halfHeight(): number { return Math.tan(THREE.MathUtils.degToRad(this.fov) / 2); }
  /** How far from the eye the skull's centre comes to rest: where the skull fills FILL of the frame's height
   * (and, settled, no more than FILL_ACROSS of its width). */
  get stop(): number {
    const frame = 2 * this.halfHeight;
    return Math.max(NEAREST, this.skull.height / (frame * FILL),
      this.skull.width * (1 + SQUASH_WIDE * SQUASH_SETTLE) / (frame * this.aspect * FILL_ACROSS));
  }

  track(camera: THREE.Camera): void {
    this.cameraPosition.copy(camera.position);
    this.cameraDirection.copy(camera.getWorldDirection(_view));
    this.cameraUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const lens = camera as THREE.PerspectiveCamera;
    if (lens.isPerspectiveCamera && lens.fov > 0) this.fov = lens.fov;
    if (lens.isPerspectiveCamera && lens.aspect > 0) this.aspect = lens.aspect;
  }

  /** Where the skull's centre rests on the glass: `stop` out along the view, its middle a little above the
   * middle of the frame. */
  private glass(out: THREE.Vector3): THREE.Vector3 {
    const stop = this.stop;
    return out.copy(this.cameraPosition).addScaledVector(this.cameraDirection, stop)
      .addScaledVector(this.cameraUp, LIFT * stop * this.halfHeight - this.skull.middle);
  }

  /** The face against the glass, as scales along the head's own axes (x across, y up, z out of the face):
   * none before the hit, flattened as it hits, sprung back and settled a little flat. */
  faceSquash(out: THREE.Vector3): THREE.Vector3 {
    if (!this.hit) return out.set(1, 1, 1);
    const t = this.hitAge, after = t - SQUASH_IN;
    const k = after < 0 ? t / SQUASH_IN
      : SQUASH_SETTLE + (1 - SQUASH_SETTLE) * Math.exp(-after / SQUASH_DECAY) * Math.cos(after * SQUASH_RING);
    return out.set(1 + SQUASH_WIDE * k, 1 + SQUASH_TALL * k, 1 - SQUASH_FLAT * k);
  }

  /** One fixed step: the body's pivot along the flight, then on the glass and down it; `root`, the body's root
   * (where it was drawn from when struck, carried along with the pivot). */
  step(dt: number, root: THREE.Vector3): void {
    this.elapsed += dt;
    this.glass(_end);
    // It lands a step before it hits: frames are drawn between the last two steps, so the first one that
    // shows the crack shows the face on the glass, not on its way there.
    this.flight = Math.min(1, this.elapsed / Math.max(dt, this.duration - dt));
    if (this.elapsed < this.duration) {
      const u = this.flight, w = 1 - u;
      // A quadratic arc whose top is lifted a little over the straight line.
      const lift = Math.max(3, this.from.distanceTo(_end) * .1);
      _mid.copy(this.from).lerp(_end, .5); _mid.y += lift;
      this.point.set(0, 0, 0).addScaledVector(this.from, w * w).addScaledVector(_mid, 2 * w * u).addScaledVector(_end, u * u);
    } else {
      this.hit = true;
      // Pressed to the glass: as the face flattens its centre comes up to it, so the face stays on it...
      this.faceSquash(_squash);
      this.point.copy(_end).addScaledVector(this.cameraDirection, -this.skull.front * (1 - _squash.z));
      // ...a breath, and then down it, slowly at first, a frame's height in SLIDE seconds (down the shot,
      // which a stage's tilt rolls).
      this.point.addScaledVector(this.cameraUp, -this.slideDistance);
    }
    root.copy(this.point).add(this.rootOffset);
    // (the shot this step placed it against)
    const [earlier, last] = this.placed;
    earlier.eye.copy(last.eye); earlier.view.copy(last.view); earlier.up.copy(last.up); earlier.flight = last.flight;
    last.eye.copy(this.cameraPosition); last.view.copy(this.cameraDirection); last.up.copy(this.cameraUp);
    last.flight = this.flight;
  }

  /** Hold the body, as it is drawn this frame, to the shot as it is drawn. Each step placed it against the shot
   * as the frame before had left it (track), and it is drawn `alpha` of the way from the last step but one to
   * the last; but a boss's held shot has moved on since (it sways with his stage and shakes with his blows), and
   * the glass has moved with it. So the drawn body (`group`) is moved by the shot's change since: all of it on
   * the glass, where the face stays put under the crack; on the way in as much as the flight has come (where it
   * is headed is the shot's), and none as it leaves the stage. `camera` is the shot as drawn, its knock and
   * shake on, and the face on the glass goes with it. For the frame only: the player puts the body back. */
  holdToShot(group: THREE.Object3D, camera: THREE.Camera, alpha: number): void {
    const [earlier, last] = this.placed;
    const weight = THREE.MathUtils.lerp(earlier.flight, last.flight, alpha);
    if (!(weight > 0)) return;
    shotFrame(_placedShot, _eye.lerpVectors(earlier.eye, last.eye, alpha), _look.lerpVectors(earlier.view, last.view, alpha),
      _up.lerpVectors(earlier.up, last.up, alpha));
    shotFrame(_drawnShot, camera.position, camera.getWorldDirection(_look), _up.set(0, 1, 0).applyQuaternion(camera.quaternion));
    // (from the shot as placed to the shot as drawn)
    _change.copy(_placedShot).invert().premultiply(_drawnShot).decompose(_eye, _changeTurn, _changeScale);
    _moved.copy(group.position).applyQuaternion(_changeTurn).add(_eye);
    group.position.lerp(_moved, weight);
    group.quaternion.premultiply(_heldTurn.slerpQuaternions(IDENTITY, _changeTurn, weight));
  }

  /** Turn the drawn body (its root group) and carry it along the flight. `body` is how it is drawn without
   * the run: head over heels on the way in, about its hips as it leaves the stage and about its skull as it
   * arrives, turning to face the lens as it comes; on the glass, its face square to the lens, its crown up
   * the shot and rolled a little, however it was lying when struck. */
  pose(group: THREE.Object3D, body: LensBody): void {
    const u = this.flight;
    if (u <= 0) return;
    // The landing: its face at the lens and its crown up the shot.
    _z.copy(this.cameraDirection).negate();
    _y.copy(this.cameraUp).addScaledVector(_z, -this.cameraUp.dot(_z)).normalize();
    _x.crossVectors(_y, _z);
    _face.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
    _face.premultiply(_turn.setFromAxisAngle(_z, LAND_ROLL));
    // What takes the head from how it is drawn to that, eased in over the flight...
    _land.copy(body.headOrientation).invert().premultiply(_face);
    _q.slerpQuaternions(IDENTITY, _land, u * u * (3 - 2 * u));
    // ...under whole turns forward about the shot's horizontal (with a little twist), quick off the finger
    // and run down to nothing at the glass.
    const spin = 1 - (1 - u) * (1 - u);
    _axis.copy(_x).addScaledVector(_z, .3).normalize();
    _q.premultiply(_turn.setFromAxisAngle(_axis, Math.PI * 2 * TURNS * spin));
    // Turned about its pivot, which goes from its hips to its skull, and that pivot on the flight.
    _pivot.copy(body.hips).lerp(body.head, THREE.MathUtils.smoothstep(u, .25, .9));
    _mid.copy(_pivot).sub(group.position).applyQuaternion(_q);
    group.quaternion.premultiply(_q);
    group.position.copy(this.point).sub(_mid);
  }
}

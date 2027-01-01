import * as THREE from 'three';
import { launchRiseProgress, type LaunchPresentation } from '../animation/launchJump';
import type { EncounterRider } from './encounter';
import { solveTwoBoneIk } from '../animation/ik';
import { stroke } from './lukeRecoil';
import { SLAP_DELAY } from './lukeSlap';
import { CharacterInteractionBounds } from '../character/interactionBounds';
import { TITAN_DECK_Y as DECK, TITAN_LIP_X as LIP, TITAN_STAGE as STAGE } from '../levels/caldera-vert';

// Seconds since landing. Follow the back of the hand during the hit
// hold. The knees bottom out after the wheels, then push off into the
// existing launch. Give the whole displacement back before the apex.
const drop = stroke([0,0],[.016,.312],[.034,.586],[.046,.634],[.064,.467],[.103,0]);
const across = stroke([0,0],[.02,.119],[.05,.535],[.07,.698],[.129,.203],[.178,0]);
const knees = stroke([0,0],[.019,.475],[.04,1],[.056,.791],[.073,.378],[.103,0]);

/** The board and both shoes are already posed. Lower the pelvis and
 * fold the legs in its own space, before the rider's nonuniform scale. */
function braceForLanding(root: THREE.Object3D) {
  const hips = root.getObjectByName('hips'), waist = hips?.getObjectByName('torso-root');
  const neck = waist?.getObjectByName('neck');
  if (!hips || !waist || !neck) return;
  const legs: {
    root: THREE.Object3D; mid: THREE.Object3D; end: THREE.Object3D;
    target: THREE.Vector3; pole: THREE.Vector3; shoe: THREE.Quaternion;
  }[] = [];
  for (const side of ['right','left']) {
    const hip = hips.getObjectByName('hip-'+side), knee = hip?.getObjectByName('knee-'+side);
    const ankle = knee?.getObjectByName('ankle-'+side);
    if (!hip || !knee || !ankle) return;
    legs.push({ root: hip, mid: knee, end: ankle,
      target: new THREE.Vector3(), pole: new THREE.Vector3(), shoe: new THREE.Quaternion() });
  }
  const joints = [waist,neck,...legs.flatMap(leg => [leg.root,leg.mid,leg.end])]
    .map(bone => ({ bone, rotation: new THREE.Quaternion() }));
  const pivot = new THREE.Vector3(), chain = new THREE.Quaternion();
  let applied = false;
  return {
    root,
    bend(amount: number, side: number) {
      applied = true;
      pivot.copy(hips.position);
      for (const joint of joints) joint.rotation.copy(joint.bone.quaternion);
      for (const leg of legs) {
        leg.end.getWorldPosition(leg.target);
        leg.mid.getWorldPosition(leg.pole);
        leg.shoe.copy(leg.root.quaternion).multiply(leg.mid.quaternion).multiply(leg.end.quaternion);
      }
      hips.position.y -= .22*amount;
      hips.position.z -= .063*amount;
      waist.rotateX(.34*amount);
      waist.rotateZ(-side*.137*amount);
      neck.rotateX(-.192*amount);
      // Refresh the common parent before either chain-only solve.
      hips.updateWorldMatrix(true,false);
      for (const leg of legs) {
        solveTwoBoneIk({ ...leg, solveSpace: hips, chainOnly: true });
        chain.copy(leg.root.quaternion).multiply(leg.mid.quaternion).invert();
        leg.end.quaternion.copy(chain.multiply(leg.shoe));
      }
    },
    restore() {
      if (!applied) return;
      hips.position.copy(pivot);
      for (const joint of joints) joint.bone.quaternion.copy(joint.rotation);
      applied = false;
    },
  };
}

// The swipe catches him across the shoulders. Let the skull lead
// and carry the boots up behind it. Keep the fall clip underneath,
// including its independent length tracks, foot release and settle.
const sweepBend = stroke([0,0],[.029,1],[.053,.676],[.106,0]);
const sweepLow = stroke([0,0],[.031,.27],[.063,.25],[.151,.368],[.233,.343],[.365,.137],[.46,0]);
const sweepRoll = stroke([0,0],[.028,.174],[.111,.668],[.198,1.099],[.333,1.39],
  [.406,1.224],[.494,.624],[.553,.133],[.61,-.046],[.735,.037],[.829,0]);
const sweepKick = stroke([0,0],[.046,.12],[.153,1],[.227,.816],[.327,.21],
  [.396,-.295],[.524,.44],[.625,.032],[.72,-.114],[.845,0]);
const sweepFlail = stroke([0,0],[.072,.671],[.173,.94],[.274,.328],[.426,-.517],
  [.526,-.414],[.599,.232],[.694,-.143],[.854,0]);

/** Nominal landing on the east platform. Leave room for his skull above the lip. */
export function swatTravel(x: number): number {
  return Math.min(2.763,Math.max(.567,x-LIP-.923));
}

function sweptFromFeet(root: THREE.Object3D) {
  const rider = root.getObjectByName('procedural-rider');
  const hips = rider?.getObjectByName('hips');
  if (!hips || !rider) return;
  const joints = [root, ...['neck','torso-root','hip-left','knee-left','hip-right','knee-right',
    'shoulder-left','elbow-left','shoulder-right','elbow-right'].map(id => hips.getObjectByName(id))];
  const turns = joints.map(() => new THREE.Quaternion());
  const pivot = new THREE.Vector3(), next = pivot.clone(), at = pivot.clone();
  const roll = new THREE.Quaternion(), axis = new THREE.Vector3(0,0,1);
  const up = new THREE.Vector3(0,1,0), deck = new THREE.Vector3(0,DECK,0);
  let applied = false;
  const [,neck,waist,legL,kneeL,legR,kneeR,armL,elbowL,armR,elbowR] = joints;
  return {
    root,
    apply(t: number, skin: CharacterInteractionBounds) {
      at.copy(root.position);
      applied = true;
      for (let i=0;i<joints.length;i++) {
        const bone = joints[i];
        if (bone) turns[i].copy(bone.quaternion);
      }
      const drive = 1-Math.pow(1-Math.min(t/.793,1),2.7);
      const travel = swatTravel(at.x);
      const spin = -.808*THREE.MathUtils.smoothstep(t,.311,.644);
      if (t < .96) {
        const kick = sweepKick(t);
        const flail = sweepFlail(t);
        const bend = sweepBend(t);
        waist?.rotateX(.288*kick+.196*bend);
        neck?.rotateX(-.42*sweepKick(t-.033));
        armL?.rotateZ(.933*flail);
        armR?.rotateZ(-.71*sweepFlail(t-.054));
        elbowL?.rotateX(-.512*sweepFlail(t-.041));
        elbowR?.rotateX(-.74*sweepFlail(t-.087));
        legL?.rotateX(-1.13*sweepKick(t-.057)-.48*bend);
        legR?.rotateX(.69*kick-.554*bend);
        kneeL?.rotateX(.88*sweepKick(t-.098)+.97*bend);
        kneeR?.rotateX(.464*sweepKick(t-.035)+1.013*bend);
      }
      // Steer the arc through the pelvis. Banking around the origin
      // at his soles instead would throw his body through the deck.
      hips.getWorldPosition(pivot);
      root.quaternion.premultiply(roll.setFromAxisAngle(axis,sweepRoll(t)));
      root.quaternion.premultiply(roll.setFromAxisAngle(up,spin));
      hips.getWorldPosition(next);
      root.position.x += pivot.x-next.x-travel*drive;
      root.position.z += pivot.z-next.z+(.392+.321*(2.763-travel))*drive;
      root.position.y += pivot.y-next.y;
      if (t < .96) {
        const arc = .93+t*(5.83-13.06*t)-sweepLow(t);
        const weight = THREE.MathUtils.smoothstep(t,0,.023)*(1-THREE.MathUtils.smoothstep(t,.46,.573));
        root.position.y += (at.y+arc-pivot.y)*weight;
        if (t < .136 || t > .34) {
          root.updateMatrixWorld(true);
          root.position.y -= skin.sampledPlaneDistance(rider,up,deck,undefined,undefined,false,0);
        }
      }
    },
    restore() {
      if (!applied) return;
      root.position.copy(at);
      for (let i=0;i<joints.length;i++) joints[i]?.quaternion.copy(turns[i]);
      applied = false;
    },
  };
}

/**
 * A low hop can leave the pipe following its last slope while the board is
 * already lining up with the opposite wall. Accumulating that difference
 * rolls the rider under the stone. Follow the tangent below the wheels on
 * low approaches, blending back into the flight pose higher in the air.
 * Replace just the tilt in two draw samples, keeping the animation,
 * the camera, the fixed-step pose and all contacts intact.
 */
export class TitanPipePose {
  /** The rim light follows the animated rider, including a sideways bail. */
  readonly head = new THREE.Vector3();
  private readonly prior = new THREE.Quaternion();
  private readonly current = new THREE.Quaternion();
  private readonly turn = new THREE.Quaternion();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private corrected = false;
  private drawing = false;
  private snap = -1;
  private fallen?: THREE.Object3D | null;
  private readonly before = new THREE.Vector3();
  private readonly after = new THREE.Vector3();
  private readonly delta = new THREE.Vector3();
  private readonly normal = new THREE.Vector3();
  private readonly floor = new THREE.Vector3();
  private readonly skin = new CharacterInteractionBounds();
  gust: LaunchPresentation | null = null;
  private gustSpeed = 0;
  private load?: ReturnType<typeof braceForLanding>;
  readonly wheelOffset = new THREE.Vector3();
  onBoard = false;

  private swept?: ReturnType<typeof sweptFromFeet>;
  constructor(private readonly slapTime: (alpha: number) => number,
    private readonly swatTime: (alpha: number) => number) {}

  /** The fixed-step interpolator only restores moving tracks. A planted
   * pelvis can be entirely still in both samples, so restore it here. */
  restore(): void {
    this.swept?.restore();
    this.load?.restore();
    this.wheelOffset.set(0,0,0);
  }

  /** Reuse the keyed kick, pedal and gather from a spring launch. Sample
   * them from the actual flight. The mounted take keeps both feet on deck. */
  blowAway(rider: EncounterRider): void {
    if (rider.verticalSpeed <= 0 || rider.vertAir) return;
    this.gustSpeed = rider.verticalSpeed;
    this.gust = { id: -1, board: rider.onBoard, strength: 1, elapsed: 0,
      rise: 0, gather: 0, verticalSpeed: this.gustSpeed };
  }

  followGust(rider: EncounterRider, dt: number, floor: number): void {
    const launch = this.gust;
    if (!launch) return;
    if (rider.supported || rider.holding || rider.vertAir || rider.slamming || rider.spinning || !rider.alive) {
      this.gust = null;
      return;
    }
    launch.elapsed += dt;
    const speed = launch.verticalSpeed = rider.verticalSpeed;
    const gravity = Math.max(1,rider.airGravity);
    launch.rise = launchRiseProgress(launch.elapsed,speed,this.gustSpeed,this.gustSpeed/gravity);
    if (speed < 0) {
      const drop = Math.max(0,rider.position.y-floor);
      const untilLanding = 2*drop/(Math.sqrt(speed*speed+2*gravity*drop)-speed);
      launch.gather = THREE.MathUtils.clamp(1-untilLanding/.15,0,1);
    }
  }

  capture(root: THREE.Object3D, surface: THREE.Quaternion, air: THREE.Vector3 | null,
    landing: THREE.Vector3 | null, snap: number, bail?: THREE.Object3D | null): void {
    this.prior.copy(this.current);
    this.current.copy(root.quaternion);
    const held = this.corrected && this.snap === snap;
    let normal = air ?? (held ? landing : null);
    if (air && root.position.y < DECK && Math.abs(root.position.x) < LIP) {
      // The board may still be level in the step before a 30° landing.
      // Point it along the approaching arc before the wheels touch.
      const { x, y } = root.position;
      const run = Math.sign(x) * Math.max(0, Math.abs(x) - STAGE.flatHalf);
      const radius = Math.hypot(run, DECK-y);
      const gap = STAGE.wall - radius;
      const flight = THREE.MathUtils.smoothstep(gap, .84, 2.58);
      normal = this.normal.set(-run, DECK-y, 0).normalize().lerp(air, flight).normalize();
    }
    if (normal) {
      this.current.premultiply(this.turn.copy(surface).invert());
      this.current.premultiply(this.turn.setFromUnitVectors(this.up, normal));
    }
    this.corrected = !!normal && Math.abs(root.quaternion.dot(this.current)) < .999999;
    this.drawing = held || this.corrected;
    if (snap !== this.snap) this.prior.copy(this.current);
    if (bail) {
      this.before.copy(this.after);
      this.offset(root, bail, this.after);
      this.seat(root, bail);
      if (bail !== this.fallen || this.snap !== snap) this.before.copy(this.after);
    }
    this.fallen = bail;
    this.snap = snap;
  }

  /** Offset of the animated body in the pipe's frame, independent of
   * interpolation of the parent axes as the ragdoll starts getting up. */
  private offset(root: THREE.Object3D, body: THREE.Object3D, out: THREE.Vector3): void {
    out.set(0, 0, 0);
    for (let node: THREE.Object3D | null = body; node; node = node.parent) {
      out.multiply(node.scale).applyQuaternion(node.quaternion);
      if (node === root) break;
      out.add(node.position);
    }
  }

  present(root: THREE.Object3D, alpha: number, moving: boolean, head?: THREE.Object3D | null): void {
    const t = THREE.MathUtils.clamp(alpha, 0, 1);
    if (moving && this.drawing) root.quaternion.slerpQuaternions(this.prior, this.current, t);
    const body = this.fallen;
    if (body) {
      // On the catch the body can land across the curved wall with the
      // nearest foot a whole radius above the other. Interpolate the supported
      // body position independently of the turn of the parent axes.
      // The loose board and the simulation continue on their own trajectories.
      this.offset(root, body, this.delta);
      root.position.addScaledVector(this.before, 1-t).addScaledVector(this.after, t).sub(this.delta);
    }
    const age = this.slapTime(t)+SLAP_DELAY;
    if (!body && age > 0 && age < .178) {
      const side = root.position.x < 0 ? -1 : 1;
      this.wheelOffset.set(side*across(age),-drop(age),0);
      root.position.add(this.wheelOffset);
      if (this.onBoard && age < .103) {
        if (this.load?.root !== root) this.load = braceForLanding(root);
        this.load?.bend(knees(age),side);
      }
    }
    const flight = this.swatTime(t);
    if (flight > 0) {
      if (this.swept?.root !== root) this.swept = sweptFromFeet(root);
      this.swept?.apply(flight,this.skin);
    }
    if (head) head.getWorldPosition(this.head);
    else this.head.set(0,1.65,0).add(root.position);
  }

  // Resolve the support at both ends of the draw interval. During the recovery
  // two joints can exchange 130° of rotation in a single step. Re-fitting at
  // the interpolated pose would pull the body down, then spring it back up.
  private seat(root: THREE.Object3D, body: THREE.Object3D): void {
    const { x, y } = root.position;
    if (y >= DECK || Math.abs(x) >= LIP) return;
    root.updateMatrixWorld(true);
    const side = x < 0 ? -1 : 1;
    const angle = Math.atan2(Math.max(0, Math.abs(x) - STAGE.flatHalf), Math.max(.945, DECK - y));
    const rise = Math.min(1.21, angle);
    let push = 0;
    // Include the tangent high up the wall where the toe can land,
    // as well as the lower contact under the shoulder.
    let previous = -1;
    for (let i = 0; i < 5; i++) {
      const a = THREE.MathUtils.clamp(angle - .33 + .255*i, 0, Math.PI/2);
      if (a === previous) continue;
      previous = a;
      this.normal.set(-side*Math.sin(a), Math.cos(a), 0);
      this.floor.set(side*STAGE.flatHalf, DECK, 0).addScaledVector(this.normal, -STAGE.wall);
      const d = this.skin.sampledPlaneDistance(body, this.normal, this.floor, undefined, undefined, false, 0, belowLip);
      push = Math.max(push, -d / Math.cos(a - rise));
    }
    const amount = push * THREE.MathUtils.smoothstep(DECK - y, 0, .72);
    this.after.x -= side * Math.sin(rise) * amount;
    this.after.y += Math.cos(rise) * amount;
  }
}

function belowLip(point: THREE.Vector3): boolean { return point.y < DECK; }

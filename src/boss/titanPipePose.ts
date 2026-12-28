import * as THREE from 'three';
import { launchRiseProgress, type LaunchPresentation } from '../animation/launchJump';
import type { EncounterRider } from './encounter';
import { CharacterInteractionBounds } from '../character/interactionBounds';
import { TITAN_DECK_Y as DECK, TITAN_LIP_X as LIP, TITAN_STAGE as STAGE } from '../levels/caldera-vert';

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

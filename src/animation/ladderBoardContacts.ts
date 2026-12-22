import * as THREE from 'three';
import type { Ladder, LadderGrip } from '../ladder';
import { skateShoeLift } from '../skateAnimation';
import type { SkateboardSettingsValue } from '../skateboard/settings';
import { CARTOON_GLOVE_POSES, blendCartoonGlovePose, setCartoonGlovePose, type CartoonGloveRig } from '../character/cartoonGlove';
import type { PlayerAnimationRig } from './bridge';
import { poseLimb, reaches } from './ladderReach';
import { pulse } from './ladderTraverse';

const { clamp, smoothstep } = THREE.MathUtils;
const up = new THREE.Vector3(0, 1, 0);
const base = new THREE.Vector3(), guide = new THREE.Vector3(), axis = new THREE.Vector3();
const at = new THREE.Vector3(), mid = new THREE.Vector3(), end = new THREE.Vector3();
const across = new THREE.Vector3(), normal = new THREE.Vector3(), along = new THREE.Vector3();
const swing = new THREE.Quaternion(), frame = new THREE.Quaternion(), live = new THREE.Quaternion();
const basis = new THREE.Matrix4();
const direction = new THREE.Vector3(), projected = new THREE.Vector3(), offset = new THREE.Vector3();

function orient(y: THREE.Vector3, z: THREE.Vector3, result: THREE.Quaternion): void {
  y.normalize();
  axis.crossVectors(y, z).normalize();
  z.crossVectors(axis, y);
  result.setFromRotationMatrix(basis.makeBasis(axis, y, z));
}

// Wrist or ankle rotation and bend travel, in radians per fixed step.
// A spin can free the elbow in seven ticks. Let the rising fist lead.
const turnLimits = {
  grip: [.70, .49], spin: [.59, .587], backing: [.49, .285],
  shoe: [.59, .372], switch: [.374, .315],
} as const;

// A switch approach can wind the ankles through opposite half-turns.
// Keep the contacts in the moving player frame and solve each bend
// from the socket trajectory instead of easing three local rotations.
class Contact {
  readonly offset = new THREE.Vector3();
  readonly bend = new THREE.Vector3();
  readonly rotation = new THREE.Quaternion();
  readonly turn = new THREE.Quaternion();
  readonly last = new THREE.Quaternion();
  readonly steer = new THREE.Vector3();
  readonly rail = new THREE.Vector3();

  constructor(readonly limb: typeof reaches[number]) {}

  read(rig: PlayerAnimationRig): boolean {
    const { ids, socketName } = this.limb;
    const node = rig.jointsById.get(ids[2])?.node;
    const socket = node?.getObjectByName(socketName);
    if (!node?.parent?.parent || !socket) return false;
    node.parent.parent.getWorldPosition(base);
    node.parent.getWorldPosition(mid);
    socket.getWorldPosition(end);
    node.getWorldQuaternion(live).normalize();
    return true;
  }

  start(rig: PlayerAnimationRig, feet: THREE.Vector3, centre: THREE.Vector3, q: THREE.Quaternion): void {
    if (!this.read(rig)) return;
    this.offset.subVectors(end, this.limb.hand ? base : feet);
    this.bend.subVectors(mid, base).normalize();
    this.rotation.copy(live);
    this.last.copy(live);
    this.steer.copy(this.bend);
    this.rail.subVectors(end, centre).applyQuaternion(swing.copy(q).invert());
    this.turn.copy(swing).multiply(live);
  }

  solve(rig: PlayerAnimationRig, motion: keyof typeof turnLimits): void {
    const { limb } = this;
    const [rotate, bend] = turnLimits[motion];
    const node = rig.jointsById.get(limb.ids[2])!.node;
    // Preserve the bend as the travelling wrist or heel passes under
    // the joint. Linearly blending poles can make a folded knee reverse.
    this.last.rotateTowards(frame, rotate);
    frame.copy(this.last);
    node.getWorldPosition(at);
    offset.subVectors(end, at).applyQuaternion(swing.copy(live).invert()).applyQuaternion(frame);
    direction.subVectors(limb.target, base).sub(offset);
    const soften = motion === 'backing' || motion === 'spin';
    if (soften) {
      // Backing over the lip or spinning out of a catch can straighten
      // the arm in one step. Ease into extension and let the deck follow.
      node.parent!.getWorldPosition(mid);
      const span = mid.distanceTo(base) + mid.distanceTo(at);
      const reach = direction.length();
      const extra = reach - span * .833;
      at.copy(limb.target);
      if (extra > 0 && span) {
        const band = span * .167;
        limb.target.addScaledVector(direction, (band * (1 - Math.exp(-extra / band)) - extra) / reach);
      }
    }
    direction.normalize();
    projected.subVectors(limb.pole, base).projectOnPlane(direction).normalize();
    this.steer.projectOnPlane(direction).normalize();
    if (this.steer.lengthSq() < .01) this.steer.copy(projected);
    const angle = Math.atan2(axis.crossVectors(this.steer, projected).dot(direction), this.steer.dot(projected));
    this.steer.applyAxisAngle(direction, clamp(angle, -bend, bend));
    limb.pole.copy(base).add(this.steer);
    limb.up.copy(up).applyQuaternion(frame);
    limb.forward.set(0, 0, 1).applyQuaternion(frame);
    poseLimb(limb, rig, 1);
    if (soften) limb.target.copy(at);
  }
}

export class LadderBoardContacts {
  private readonly contacts = reaches.map(limb => new Contact(limb));
  private ladder!: Ladder;
  private held = false;
  private guiding = false;

  begin(rig: PlayerAnimationRig, ladder: Ladder, feet: THREE.Vector3, centre: THREE.Vector3, q: THREE.Quaternion): void {
    this.ladder = ladder;
    this.guiding = false;
    at.copy(centre).add(feet);
    for (const limb of this.contacts) limb.start(rig, feet, at, q);
  }

  // Hook the near rail below the high truck, drive it behind the
  // shoulder, then lead the open glove around the post to its hold.
  guide(rig: PlayerAnimationRig, board: THREE.Object3D, grip: LadderGrip | null, glove: CartoonGloveRig | null,
      t: number, side: number, nose: number, airborne = false): void {
    const { right, out } = grip?.ladder ?? this.ladder;
    // If he reverses before letting go, carry through the change of
    // direction without a token swipe at the side post.
    let prep = 0;
    if (grip && t > .728) {
      if (grip.direction > 0) prep = smoothstep(grip.pull, .795, .979);
      if (grip.direction < 0 && grip.mount < 1)
        prep = this.held ? 1 : 1 - smoothstep(grip.mount, .041, .56);
    }
    const backing = grip?.entry === 'deck' && !grip.spin && !prep;
    const take = grip ? (backing ? smoothstep(t, 0, .459) : smoothstep(t, .025, .428))
      : this.held ? 1 : smoothstep(t, 0, .304);
    const peel = backing ? smoothstep(t, .686, 1.288) : smoothstep(t, .728, 1.126);
    // An early spin peels the glove straight off the rail. Once the
    // board is rising, give the elbow time to clear the top truck.
    const stowing = grip?.airborneCatch && grip.stowing && !prep;
    const spin = grip?.spin ?? 0;
    const release = stowing ? smoothstep(spin, .072 * smoothstep(t, .32, .65), .293)
      : smoothstep(spin, .05, .25);
    const coil = stowing ? smoothstep(grip.charge, 0, .162) : 0;
    const free = grip ? Math.max(peel, release, coil * smoothstep(t, .585, 1.056)) : smoothstep(t, .354, .857);
    const depart = free * (1 - prep);
    if (grip) this.held = t > .428 && depart < .19 && !grip.spin;
    const startReach = prep > 0 && !this.guiding;
    this.guiding = depart < 1 && take > 0;
    if (!this.guiding) return;
    const hand = this.contacts[side < 0 ? 0 : 1];
    const socket = glove?.gripSocket;
    const initial = socket?.position.z ?? 0;
    // The ride measures the back of the glove. Keep measuring from
    // inside the fingers while handling the rail, even on a remount.
    const contact = take * (1 - depart);
    if (socket) socket.position.z = THREE.MathUtils.lerp(initial, -.045, contact);
    if (!hand.read(rig)) {
      if (socket) socket.position.z = initial;
      return;
    }
    if (startReach) {
      // Several steps may have passed since the catch. Start the new
      // sweep at the wrist on the rung, including its current elbow.
      hand.last.copy(live);
      hand.steer.subVectors(mid, base).normalize();
    }
    const { limb } = hand;
    const { target, pole } = limb;
    const settings: SkateboardSettingsValue = board.userData.settings;
    const scale = settings.overallScale;
    across.setFromMatrixColumn(board.matrixWorld, 0).multiplyScalar(side * nose);
    normal.setFromMatrixColumn(board.matrixWorld, 1);
    along.setFromMatrixColumn(board.matrixWorld, 2).multiplyScalar(nose);
    target.setFromMatrixPosition(board.matrixWorld)
      .addScaledVector(normal, settings.boardToGroundDistance * scale + .075)
      .addScaledVector(across, settings.deckHalfWidth * scale + .037)
      .addScaledVector(along, scale * .48);
    // Rotate with the sidewall. The thumb stays on the grip and
    // the curled fingertips follow the edge as the deck banks.
    guide.addVectors(along, across.multiplyScalar(-.83)).normalize().addScaledVector(normal, .57);
    at.crossVectors(guide, normal).multiplyScalar(side);
    orient(guide, at, frame);
    if (take < 1 && !prep) {
      // Scoop low on the way up. A jump peels off the rung in a
      // higher arc so the wrist can get behind the rail in time.
      const arc = Math.sin(Math.PI * take);
      const width = backing ? .085 : grip ? .135 : airborne ? .16 : .30;
      target.lerp(at.copy(base).add(hand.offset), 1 - take).addScaledVector(right, side * width * arc);
      target.y -= (backing ? .030 : grip ? .105 : .06) * arc;
      frame.slerp(hand.rotation, 1 - take);
    }
    if (depart > 0) {
      const arc = Math.sin(Math.PI * depart);
      const width = backing ? -.04 : grip ? .197 + .11 * coil : .246;
      target.lerp(end, depart).addScaledVector(right, side * width * arc);
      if (backing) {
        target.addScaledVector(normal, .043 * pulse(depart, 0, .289, .596)).addScaledVector(out, .02 * arc);
      } else if (grip) {
        const peel = pulse(depart, 0, .355, .779);
        target.addScaledVector(normal, .177 * peel).addScaledVector(out, .080 * arc);
        if (!prep && grip.planar) target.addScaledVector(right, -side * .103 * pulse(depart, .53, .882, 1));
      }
      target.y += (backing ? -.091 : grip ? .052 : -.116) * arc;
      if (coil) {
        // The crouch rolls the wrist nearly half a turn from its grip
        // on the board. Lead with the thumb around the shoulder before
        // closing on the bar, even if the player is already aiming away.
        guide.copy(out).addScaledVector(right, -side * 1.24).addScaledVector(up, .02);
        at.copy(right).multiplyScalar(-side);
        orient(guide, at, swing);
        frame.slerp(swing, coil * smoothstep(t, .52, .81));
      }
      frame.slerp(live, depart * THREE.MathUtils.lerp(1, smoothstep(depart, .144, .87), coil));
    }
    // On takeoff the launch pose already wraps around the post.
    // Follow that glove out of the grip before sweeping to the rail.
    if (!grip && airborne && !this.held && t < .187) {
      const launch = 1 - smoothstep(t, .054, .187);
      target.lerp(end, launch);
      frame.slerp(live, launch);
    }
    guide.copy(right).multiplyScalar(side * (backing ? .695 : .77)).addScaledVector(out, backing ? .262 : .19);
    guide.y = backing ? -.27 : -.18;
    if (stowing) guide.y += .79 * pulse(t, .54, .797, 1.058);
    if (!prep && !this.held && take < 1) guide.lerp(hand.bend, 1 - take);
    pole.copy(base).add(guide.lerp(mid.sub(base).normalize(), depart));
    if (backing) pole.y -= .59 * Math.sin(Math.PI * depart);
    // From a sideways catch the rising fist can pass the shoulder
    // just as it leaves the rail. Swing its elbow under the wrist
    // instead of rolling it up and over the deck.
    if (grip?.planar && grip.spin && grip.spinSide === side && !stowing) {
      const tuck = Math.sqrt(depart * (1 - depart));
      pole.addScaledVector(out, 1.5 * tuck);
      pole.y -= 2.5 * tuck;
    }
    if (coil) {
      const lead = coil * pulse(t, .39, .737, 1.034);
      pole.y -= .45 * lead;
      pole.addScaledVector(out, 1.48 * lead).addScaledVector(right, -side * .27 * lead);
    }
    if (stowing && spin) {
      const lift = smoothstep(spin, 0, .086) * pulse(depart, 0, .38, .92);
      pole.y += THREE.MathUtils.lerp(-1.1, 1.22, smoothstep(t, .36, .51)) * lift;
      pole.addScaledVector(out, 1.39 * lift);
    }
    hand.solve(rig, grip?.spin ? 'spin' : backing ? 'backing' : 'grip');
    const latch = grip ? smoothstep(t, .25, .453) : 0;
    if (latch > 0 && depart < 1 && !prep && board.parent) {
      const wrist = rig.jointsById.get(limb.ids[2])?.node;
      const socket = wrist?.getObjectByName(limb.socketName);
      if (socket) {
        // As the fingers close, let the arm own the rail. The board
        // follows the real glove even when the elbow is straight.
        socket.getWorldPosition(at).sub(target).clampLength(0, backing ? .329 : .236);
        board.getWorldPosition(guide).addScaledVector(at, latch * (1 - depart));
        board.position.copy(board.parent.worldToLocal(guide));
        board.updateWorldMatrix(false, false);
      }
    }
    if (socket) socket.position.z = initial;
    if (stowing) {
      // Uncurl in line with the moving forearm only after the thumb
      // leaves the board. A spin or jump can bring that moment forward.
      const open = Math.max(pulse(t, .75, .966, 1.107), spin || coil ? 1.10 * pulse(depart, 0, .52, .992) : 0);
      const wrist = rig.jointsById.get(limb.ids[2])?.node;
      if (wrist && open > 0) {
        axis.copy(up).applyQuaternion(wrist.quaternion);
        direction.copy(wrist.position).normalize().negate();
        swing.setFromUnitVectors(axis, direction);
        wrist.quaternion.slerp(swing.multiply(wrist.quaternion), .34 * open);
        wrist.updateWorldMatrix(false, true);
      }
    }
    if (glove && (prep || depart < .89)) {
      const open = prep ? .62 * Math.sin(Math.PI * prep) : grip
        ? 1 - smoothstep(t, .27, .476) + pulse(t, .713, .888, 1.11)
        : (this.held ? 0 : pulse(t, 0, .12, .269)) + smoothstep(t, .39, .552);
      setCartoonGlovePose(glove, blendCartoonGlovePose(CARTOON_GLOVE_POSES.grab, CARTOON_GLOVE_POSES.open, open));
    }
  }

  kick(rig: PlayerAnimationRig, board: THREE.Object3D, grip: LadderGrip | null, feet: THREE.Vector3,
      t: number, nose: number, scale: number, grounded: boolean): void {
    if (grip && t > .72) return;
    const { right, out } = this.ladder;
    const settings: SkateboardSettingsValue = board.userData.settings;
    const top = settings.boardToGroundDistance * settings.overallScale;
    const backing = grip?.entry === 'deck';
    const unwind = grip?.entry === 'air' && grip.planar && nose !== grip.catchSide;
    for (const foot of this.contacts) {
      const { limb } = foot;
      if (limb.hand || !foot.read(rig)) continue;
      const { target, pole, side } = limb;
      // At rest one shoe can already be beside the rail, with the other
      // pressing down on the kicktail. Keep that support until push-off.
      const planted = backing && Math.abs(foot.rail.x) > settings.deckHalfWidth * settings.overallScale + .072;
      const tailPop = backing && foot.rail.z * nose < -.60 * settings.overallScale && !planted;
      const flick = backing ? foot.rail.z * nose < 0 : nose * side > 0;
      const lift = !grip ? smoothstep(t, .044, .564) : planted ? smoothstep(t, .14, .538)
        : flick ? smoothstep(t, tailPop ? .057 : .093, .46) : smoothstep(t, .024, .385);
      const land = grip ? smoothstep(t, .265, .712) : smoothstep(t, flick ? .454 : .401, .927);
      if (land === 1 && (grip || !grounded)) continue;
      board.getWorldQuaternion(swing).normalize();
      normal.copy(up).applyQuaternion(swing);
      if (grip && !planted) {
        // Keep the scooping shoe on the tail through the pop.
        const ride = 1 - smoothstep(t, tailPop ? .052 : flick ? .115 : .02, flick ? .237 : .15);
        at.copy(foot.rail).applyQuaternion(swing).add(normal.multiplyScalar(top)).add(guide.setFromMatrixPosition(board.matrixWorld));
        target.copy(foot.offset).add(feet).lerp(at, ride);
        frame.copy(foot.rotation).slerp(swing.multiply(foot.turn), ride);
      } else {
        target.copy(foot.offset).add(feet);
        frame.copy(foot.rotation);
      }
      at.copy(base).addScaledVector(right, side * .128).addScaledVector(out, -.022);
      at.y -= planted ? .742 : grip ? (flick ? .64 : .50) : (flick ? .60 : .50);
      target.lerp(at, lift).lerp(end, land);
      target.y += (planted ? .055 : grip ? .124 : .101) * Math.sin(Math.PI * lift) * scale;
      // Switching sides brings the inside heel underneath the turning
      // hip. Extend it through the turn, then gather it over the rung.
      if (unwind && !flick) {
        const arc = pulse(t, .052, .276, .576);
        target.y -= .182 * arc;
        target.addScaledVector(right, side * .113 * pulse(t, .026, .19, .48))
          .addScaledVector(out, -.107 * arc - .072 * pulse(t, .339, .473, .636));
      } else if (unwind) {
        target.y -= .072 * pulse(t, .132, .268, .455);
      }
      if (tailPop) {
        const arc = pulse(t, .073, .23, .389);
        target.addScaledVector(right, side * .106 * arc).addScaledVector(out, .06 * arc);
      }
      if (!grip && grounded) {
        const stamp = pulse(t, flick ? .527 : .482, .714, .915) * scale;
        guide.set(0, top + .018, -.288 * side).applyMatrix4(board.matrixWorld);
        guide.sub(feet);
        guide.addScaledVector(right, -.3 * guide.dot(right)).add(feet);
        target.lerp(guide, stamp);
      }
      guide.copy(up).addScaledVector(out, -.45);
      at.copy(out).negate().addScaledVector(right, side * .28);
      orient(guide, at, swing);
      frame.slerp(swing, lift).slerp(live, land);
      // Keep the last tread under the driving toe. Gather the legs
      // over the board only after both shoes have cleared the bars.
      if (!grip && !grounded && t < .49) {
        const peel = 1 - smoothstep(t, .14, .40);
        target.lerp(end, peel);
        frame.slerp(live, peel);
        const clear = pulse(t, .054, .191, .49);
        const depth = target.dot(out) - this.ladder.anchor.dot(out);
        target.addScaledVector(out, Math.max(0, clear * .48 - Math.max(0, depth)));
      }
      guide.copy(right).multiplyScalar(side * .42).addScaledVector(out, -.73);
      guide.y = .36;
      guide.lerp(foot.bend, 1 - lift);
      if (unwind && flick) guide.addScaledVector(out, -.52 * pulse(t, 0, .2, .42));
      if (unwind && !flick) {
        // A circular path keeps the knee clear of the opposite leg.
        const turn = .66 + 4.91 * t;
        at.copy(right).multiplyScalar(-side * Math.sin(turn)).addScaledVector(out, Math.cos(turn));
        guide.lerp(at, smoothstep(t, 0, .12));
      }
      pole.copy(base).add(guide.lerp(mid.sub(base).normalize(), land));
      foot.solve(rig, unwind ? 'switch' : 'shoe');
      // Check the curved grip in its actual tilted frame. Ignore an
      // inverted deck in a trick interrupted halfway through release.
      normal.setFromMatrixColumn(board.matrixWorld, 1);
      if (normal.y <= .24) continue;
      const ankle = rig.jointsById.get(limb.ids[2])?.node;
      const sole = ankle?.getObjectByName(side < 0 ? 'sole-left' : 'sole-right') as THREE.Mesh | undefined;
      if (!sole) continue;
      const rise = skateShoeLift(sole, board.matrixWorld, settings, .004);
      if (rise > .001) {
        target.addScaledVector(normal, clamp(rise, 0, .215));
        poseLimb(limb, rig, 1);
      }
    }
  }
}

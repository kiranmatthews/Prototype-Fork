import * as THREE from 'three';
import type { LadderGrip } from '../ladder';
import type { PlayerAnimationRig } from './bridge';
import { reaches } from './ladderReach';
import { pulse } from './ladderTraverse';

const { clamp, smoothstep, lerp } = THREE.MathUtils;
const { sin, cos, PI } = Math;
const at = new THREE.Vector3(), path = new THREE.Vector3(), axis = new THREE.Vector3();
const pose = new THREE.Euler(), rotation = new THREE.Quaternion();

/** A miss to the side hooks the nearer end of the bar. On a long
 * drop reach for the bar above the usual pair, keeping a real row
 * under the hand even at the foot of a hanging net. */
export function hookRung(g: LadderGrip, first: boolean, point: THREE.Vector3): THREE.Vector3 {
  const { ladder, caughtStride, caughtAcross, catchGap, catchSide, catchEdge } = g;
  const low = catchGap / ladder.pitch;
  const save = g.entry === 'save';
  const high = save && first && low < .4 ? .27 : 0;
  const row = Math.round(caughtStride + 2.55 + high - low) + Number(!first && low > 1.28);
  const near = save ? smoothstep(Math.abs(catchEdge), .49, 1)
    : g.board && g.planar ? .44 * smoothstep(Math.abs(catchEdge), .21, .61) : 0;
  const x = catchSide * (first ? .35 - .345 * near : -.35);
  return ladder.at(clamp(row, ladder.rigging ? 0 : 1, ladder.count) * ladder.pitch, point, caughtAcross + x);
}

/** The balancing glove leads with the fingertips. Carry the wrist
 * along its existing arc, then roll the open palm over the knuckles
 * as it comes up to the bar. The contact point is inside the glove. */
export function fanTrailingHand(g: LadderGrip, limb: typeof reaches[number], loose = 1, hold = 1): void {
  const { up, forward, side, target } = limb;
  const { out, right } = g.ladder;
  const wave = sin(PI * loose);
  const yaw = 1.96 * smoothstep(loose, .12, .87) + .44 * wave * smoothstep(loose, .33, .75);
  const pitch = -.30 * loose + 1.08 * wave;
  const roll = -side * 1.84 * smoothstep(loose, .065, .69);
  const weight = hold * smoothstep(loose, 0, .152);
  const pivot = .207 * weight;
  target.addScaledVector(up.normalize(), pivot);
  axis.copy(out).multiplyScalar(cos(yaw)).addScaledVector(right, -side * sin(yaw))
    .multiplyScalar(cos(pitch)).setY(-sin(pitch));
  up.lerp(axis, weight).normalize();
  axis.copy(out).multiplyScalar(-sin(yaw)).addScaledVector(right, -side * cos(yaw));
  forward.lerp(axis.applyAxisAngle(up, roll), weight);
  target.addScaledVector(up, -pivot);
}

export function catchPose(g: LadderGrip) {
  const { age, pull, catchSpeed, board } = g;
  const save = g.entry === 'save', low = smoothstep(g.catchGap, .25, 1.5);
  const free = g.airborneCatch ? (1 - smoothstep(pull, 0, .18)) * (1 - smoothstep(g.charge, .075, .93))
    * (1 - smoothstep(g.spin, 0, .185)) : 0;
  const hold = free * (1 - smoothstep(age, save ? .363 : .17, save ? .59 + .1 * low : .36));
  // The belt can rise while the trailing hand is still putting the
  // board away. Wait for that hand to return before taking a new rung.
  const bearing = g.stowing ? Math.max(hold, free * (1 - smoothstep(age, .417, .62))) : hold;
  const drop = save ? pulse(age, 0, .16, .38) : pulse(age, .016, .124, .29);
  const kick = save ? pulse(age, .012, .21, .47) : pulse(age, .026, .14, .316);
  const recoil = save ? pulse(age, .265, .412, .56) : pulse(age, .189, .268, .36);
  const force = (.66 + .34 * smoothstep(-catchSpeed, 0, 11)) * (save ? 1 : .67);
  const weight = hold * (drop - .42 * recoil) * force;
  // A net has handholds across the whole face. No need for the
  // extra sweep around a rigid upright on a quick two-hand recovery.
  const net = g.ladder.rigging;
  const loose = save ? 1 - smoothstep(age, net ? .114 : .136, net ? .326 : .358)
    : 1 - smoothstep(age, .02, board ? .176 : .124);
  return { save, hold, bearing, drop, kick, recoil, weight, loose };
}

type Catch = ReturnType<typeof catchPose>;

/** Let the belt travel under the bearing shoulder. The head takes
 * the hit one beat later, then spots the other hand's new hold. */
export function catchBody(g: LadderGrip, c: Catch, hips: THREE.Vector3, rig: PlayerAnimationRig): void {
  const { ladder, age, catchSide: sign, catchEdge } = g;
  const { hold, drop, kick, recoil, save, loose } = c;
  const sway = clamp(g.approach / 8, -1, 1);
  // On a crossing jump the upper hand has to brake the body before
  // it can swing underneath. Leave the bearing arm silhouetted against
  // the gap until his spare hand (possibly holding the board) is free.
  const crossing = g.planar ? smoothstep(Math.abs(catchEdge), .2, .6) : 0;
  const brake = crossing * (save
    ? smoothstep(age, .05, .24) * (1 - smoothstep(age, g.stowing ? .422 : .28, g.stowing ? .59 : .47))
    : pulse(age, .022, .157, .30));
  const load = drop * (save ? 1 : .66);
  const hanging = save ? loose : .32 * loose;
  const roll = sign * (.28 * hanging + .16 * load - .12 * recoil - .179 * brake);
  const twist = sign * (.45 * hanging - .24 * kick) - sway * .18 * kick;
  const chin = save ? pulse(age, .07, .18, .35) : pulse(age, .03, .14, .25);
  const curl = .08 - .32 * load + .29 * recoil;
  const joint = (id: string, x: number, y: number, z: number) =>
    rig.jointsById.get(id)?.node.quaternion.slerp(rotation.setFromEuler(pose.set(x, y, z)), hold);
  joint('hips', -.135 + .25 * kick, -.62 * twist, -.74 * roll);
  joint('torsoRoot', .02, .32 * twist, .39 * roll);
  joint('spine', .56 * curl, .56 * twist, .58 * roll);
  joint('chest', .44 * curl, .50 * twist, .65 * roll);
  joint('neck', -.38 * curl, -.23 * twist, -.32 * roll);
  joint('head', -.23 - .59 * curl + .44 * chin, -.26 * twist + .19 * sign * hanging - .54 * sign * kick,
    -.57 * roll + .16 * sway * chin);
  for (const side of [-1, 1]) {
    const hook = side === sign;
    joint(side < 0 ? 'clavicleLeft' : 'clavicleRight', 0, side * (.18 - .27 * Number(!hook) * loose),
      -side * (hook ? .16 + .40 * load : .13 + .12 * kick - .28 * loose));
  }

  const edge = catchEdge * (1 - smoothstep(age, .005, save ? .245 : .155) + (save ? .21 : .24) * brake);
  const travel = sway * (.23 * kick * (1 - .82 * crossing) - .08 * recoil);
  const bank = save ? .34 * catchEdge * kick - sign * .095 * recoil : sign * (.06 * kick - .07 * recoil);
  const skirt = g.board && g.planar ? .115 * smoothstep(Math.abs(catchEdge), .41, .91) * kick : 0;
  const depth = .705 - .255 * load + .109 * kick + .08 * recoil + skirt;
  ladder.at(g.caughtStride * ladder.pitch, at, g.caughtAcross + edge + travel + bank).addScaledVector(ladder.out, depth);
  const bar = hookRung(g, true, path);
  const height = at.y + 1.05 - g.catchGap + .086 * recoil;
  // Keep a soft elbow at full extension. A high catch slips no
  // farther than the extra length in the shoulder and forearm.
  const low = Math.max(g.catchFloor + .73, bar.y - (save ? 1.69 : 1.36), height - (save ? .95 : .29));
  at.y = lerp(height, low, drop);
  hips.lerp(at, hold);
}

/** The free hand trails the swing, sweeps over the stile and takes
 * the load before the supporting glove advances. The knees counter
 * that swing on unequal arcs and arrive a shoe at a time. */
export function catchLimb(g: LadderGrip, c: Catch, limb: typeof reaches[number], rig: PlayerAnimationRig): void {
  const { ladder, catchSide, age } = g;
  const { right, out } = ladder;
  const { save, loose, drop, kick, recoil } = c;
  const { hand, side, target, up, forward, pole } = limb;
  const first = side === catchSide;
  const hold = hand && first ? c.bearing : c.hold;
  if (!hold) return;
  const root = rig.jointsById.get((hand ? 'shoulder' : 'hip') + (side < 0 ? 'Left' : 'Right'))?.node;
  if (!root) return;
  path.setFromMatrixPosition(root.matrixWorld);
  if (hand) {
    hookRung(g, first, at);
    const wave = sin(PI * loose);
    if (!first) {
      path.addScaledVector(right, side * (.52 - .17 * kick)).addScaledVector(out, .22 + .14 * kick);
      path.y -= .24 + .32 * kick;
      // Recover around the outside of the shoulder. Passing straight
      // across the collarbone would fold the forearm onto the biceps.
      at.lerp(path, loose).addScaledVector(out, (save ? .095 : .21) * wave)
        .addScaledVector(right, side * (save ? .286 : .13) * wave);
      if (save) {
        // Round the front of the post before closing the palm.
        const round = wave * (1 - loose) ** 3;
        const cap = 1 - smoothstep(ladder.anchor.y - at.y, .26, 1.28);
        at.addScaledVector(out, .205 * round).addScaledVector(right, -side * (.16 + .269 * cap) * round);
      }
      at.y += (save ? .313 : .26) * wave;
    }
    const change = sin(PI * hold) * smoothstep(target.distanceTo(at), .08, .53);
    // Release around the front of a rung rather than cutting through
    // it as the full climbing stroke takes over.
    target.lerp(at, hold).addScaledVector(out, .101 * change);
    axis.copy(out);
    axis.y = (first ? -(save ? 1.7 : .91) * drop : .7 * loose - .18 * drop) - .36 * change;
    if (!first) axis.addScaledVector(right, -side * .57 * loose);
    up.lerp(axis.normalize(), hold);
    forward.lerp(axis.copy(right).multiplyScalar(-side), hold);
    if (!first && save && !g.board && loose) fanTrailingHand(g, limb, loose, hold);
    if (!first && !save && loose && !g.stowing) {
      // Meet the upstroke of the trailing hand on a crossing. Turn the
      // thumb in before the palm settles so the elbow can follow it.
      const reach = lerp(-.20, .78, smoothstep(loose, .36, .957));
      axis.copy(out).multiplyScalar(.37).addScaledVector(right, -side * reach).setY(-1.23);
      up.lerp(axis, hold * smoothstep(loose, .075, .85));
    }
    const fan = hold * (first ? .52 : sin(PI * loose) + .29);
    pole.addScaledVector(out, hold * .123).addScaledVector(right, side * .48 * fan);
    pole.y += .31 * fan;
    if (save && !first) {
      pole.addScaledVector(out, .37 * wave * hold);
      pole.y -= .72 * wave * hold;
    }
  } else {
    const fromFloor = g.catchFloor > -Infinity && !g.board ? smoothstep(g.catchSpeed, 2, 12) : 0;
    const drive = save ? .95 : .68 - .31 * fromFloor;
    const late = save ? pulse(age, .072, .265, .53) : pulse(age, .06, .175, .34);
    const trail = (first ? kick : late) * drive;
    const sweep = clamp(g.approach / 8, -1, 1) * (.12 * kick - .23 * late);
    // On a long crossing save, start unwinding the leading knee while
    // the trailing leg is still in flight. It has farther to go home.
    const cross = save && first && g.planar ? smoothstep(Math.abs(g.catchEdge), .29, .83) : 0;
    const wide = save ? -.40 + .152 * cross : .15;
    const carry = catchSide * wide * (first ? kick : late) + sweep * (1 - .56 * cross)
      + (save ? catchSide * (.25 - .111 * cross) * recoil : 0);
    at.copy(path).addScaledVector(right, carry + side * (.13 + (first ? .10 : .17) * trail))
      .addScaledVector(out, first ? .19 + .43 * trail : .15 + .17 * trail);
    at.y -= first ? .72 - .22 * trail + .11 * recoil : .77 + .065 * trail;
    const plant = first ? smoothstep(age, save ? .28 - .034 * cross : .12, save ? .491 + .032 * cross : .309)
      : smoothstep(age, save ? .386 : .181, save ? .592 : .375);
    const w = Math.min(1 - plant, first ? hold : Math.min(1, hold * 1.31));
    // Raise the shoe before drawing it in. A straight path back to
    // the foothold would hit the front of the bar with the toes.
    const step = target.y;
    const upstroke = smoothstep(w, .30, 1);
    const over = 4 * w * (1 - w);
    target.lerp(at, w);
    target.y = lerp(step, at.y, upstroke) + .142 * over;
    // On a high catch or a deep wind-up the belt drops into the
    // returning heel. Sweep under the hip with the knee out, then
    // lift the toe over the bar as the ankle comes forward.
    if (over) {
      const away = target.dot(out) - ladder.anchor.dot(out);
      const under = over * smoothstep(away, .067, .454);
      target.y -= clamp(target.y - path.y + .49, 0, .305) * under;
      target.addScaledVector(right, side * .12 * under);
    }
    const toe = (first ? .47 : .24) + .58 * trail;
    up.lerp(axis.copy(out).multiplyScalar(-toe).setY(1).normalize(), upstroke).addScaledVector(out, .096 * over);
    forward.lerp(axis.copy(out).negate().addScaledVector(right, side * .18), w);
    pole.addScaledVector(out, -.41 * w).addScaledVector(right, (carry * .4 - side * .36) * w);
    pole.y -= .46 * w;
    if (target.y < g.catchFloor + .32 && !g.board) {
      const weight = 1 - smoothstep(target.y, g.catchFloor, g.catchFloor + .29);
      target.y = Math.max(g.catchFloor + .003, target.y);
      const y = target.y;
      const plant = (1 - smoothstep(age, .249, .39)) * (1 - smoothstep(y, g.catchFloor + .024, g.catchFloor + .29));
      at.copy(g.start).addScaledVector(right, .17 * side).addScaledVector(out, -.073);
      target.lerp(at, plant).setY(y);
      up.lerp(axis.set(0, 1, 0), weight);
      pole.addScaledVector(out, -.16 * weight).addScaledVector(right, side * .27 * weight);
    }
  }
}

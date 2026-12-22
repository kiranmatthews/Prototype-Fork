import * as THREE from 'three';
import type { LadderGrip } from '../ladder';
import type { PlayerAnimationBridge, PlayerAnimationRig } from './bridge';
import { ELASTIC_LENGTH_CONTROLS, characterElasticityAmplitudes } from './elasticity';
import { reaches, solveReaches } from './ladderReach';
import { climbPhase, pulse } from './ladderTraverse';

const profile = characterElasticityAmplitudes('ladder');
const { clamp, smoothstep, lerp } = THREE.MathUtils;
const { PI, cos, sin } = Math;

// A side deck can come into reach only after traversing the net. Keep
// the original climbing rhythm, but send the nearer shoe around the post.
function leading(grip: LadderGrip, side: number): boolean {
  return side === (grip.traverse.active && grip.exitSide ? grip.exitSide : grip.leadingSide);
}

function release(grip: LadderGrip, side: number): number {
  if (grip.mount < 1) {
    const high = climbPhase(grip, side, true) === 1;
    return 1 - smoothstep(grip.mount, high ? 0 : .08, high ? .78 : .93);
  }
  const delay = leading(grip, side) ? 0 : .095;
  return smoothstep(grip.pull, .06 + delay, .39 + delay);
}

function catchPose({ age, entry, catchSpeed, catchGap, pull }: LadderGrip) {
  const save = entry === 'save', air = entry === 'air' || save;
  const low = smoothstep(catchGap, .25, 1.5);
  const hold = air ? (1 - smoothstep(age, save ? .34 - .08 * low : .17, save ? .55 + .10 * low : .32))
    * (1 - smoothstep(pull, 0, .18)) : 0;
  const drop = air ? catchGap * (1 - smoothstep(age, save ? .2 : .09, save ? .52 + .07 * low : .30)) : 0;
  const load = save ? pulse(age, .02, .175, .35) - .32 * pulse(age, .29, .39, .55)
    : air ? pulse(age, 0, .105, .22) - .36 * pulse(age, .16, .235, .32) : 0;
  const force = (.55 + .45 * smoothstep(-catchSpeed, 0, 10)) * (save ? 1 : .62);
  return { save, hold, drop, weight: load * force, loose: 1 - smoothstep(age, save ? .115 : 0, save ? .34 : .115) };
}

function spinFree({ spin, spinSide }: LadderGrip, side: number): number {
  const delay = side === spinSide ? 0 : .045;
  return smoothstep(spin, .03 + delay, .205 + delay) - smoothstep(spin, .69 + delay, .87 + delay);
}

export function ladderHandOpen(grip: LadderGrip, side: number): number {
  const { pull, age } = grip;
  const { lift } = grip.traverse.hold(grip, side, true);
  const letGo = release(grip, side);
  let open = lerp(.95 * lift * (1 - smoothstep(grip.charge, .08, .89)), .42 + .42 * sin(PI * pull), letGo) + .35 * sin(PI * letGo);
  const { hold, loose } = catchPose(grip);
  const first = side === grip.catchSide;
  open = lerp(open, first ? 1 - smoothstep(age, .015, .09) : loose, hold);
  const fling = spinFree(grip, side);
  return clamp(open * (1 - fling) + .9 * sin(PI * fling), 0, 1);
}

function movement(grip: LadderGrip) {
  const { age, spin, pull, mount, intent, crossIntent, traverse } = grip;
  const q = Math.min(grip.stride, grip.ladder.count - 2);
  const drive = -cos(2 * PI * (q - .09)) * (.44 + .56 * Math.abs(intent));
  const grab = catchPose(grip);
  const coil = smoothstep(grip.charge, 0, .89) + .08 * pulse(grip.charge, .6, .82, 1);
  const wind = pulse(spin, 0, .118, .24);
  // Push away while the first arm opens. Spreading the kick over eight
  // ticks keeps the head on a single arc as the deck clears the net.
  const sweep = smoothstep(spin, .06, .34) - smoothstep(spin, .60, .90);
  const brake = pulse(spin, .68, .855, .955) - .27 * pulse(spin, .89, .945, 1);
  const step = smoothstep(mount, .1, .8) * (1 - smoothstep(pull, 0, .28)) * (1 - sweep);
  const stride = lerp(drive, 1.38 * Math.abs(traverse.reach) - .64, Math.abs(crossIntent)) * step;
  const lay = pulse(mount, 0, .33, .72) - .44 * pulse(mount, .51, .8, 1);
  const press = pulse(pull, 0, .21, .55);
  const land = pulse(pull, .57, .77, .92) - .24 * pulse(pull, .82, .91, 1);
  const approach = clamp(grip.approach / 6, -1, 1) * (1 - smoothstep(age, .1, grab.save ? .52 : .34));
  const quiet = traverse.rest * step * (1 - grab.hold) * (1 - Math.min(1, coil));
  const breath = quiet * sin(2.7 * age);
  return { q, grab, coil, wind, sweep, brake, step, stride, lay, press, land, approach, quiet, breath };
}

/** Independent compression, extension and recoil on top of the editable
 * character tracks. A caught glove takes the weight before its partner. */
export function ladderElasticity(grip: LadderGrip): Record<string, number> {
  const { pull, traverse } = grip;
  const { grab, coil, wind, sweep, brake, step, stride, lay, press, land, breath } = movement(grip);
  const push = pulse(pull, .17, .43, .68);
  const load = lay + .83 * press + .94 * land + 1.27 * coil + wind + brake;
  const values: Record<string, number> = {};
  for (const [name, part] of ELASTIC_LENGTH_CONTROLS) {
    const hand = part === 1 || part === 2;
    const side = name.includes('right') ? 1 : -1;
    const u = climbPhase(grip, side, hand), reach = -cos(PI * u);
    const lift = hand ? traverse.hold(grip, side, true).lift : 0;
    const beat = hand ? .34 + .63 * reach + .45 * lift
      : -.50 * reach + 1.14 * pulse(u < .5 ? u : u - 2, -.3, .13, .41);
    const brace = leading(grip, side) ? 0 : hand
      ? 1.20 * pulse(pull, .05, .28, .46) : .88 * pulse(pull, .39, .60, .77);
    const caught = side === grip.catchSide ? 1 : 1 - grab.loose;
    const amount = part === 0 ? .93 * stride + .96 * push - load + 1.32 * grab.weight + .72 * sweep + .095 * breath
      : hand ? step * beat + brace + .48 * push + 1.9 * grab.weight * caught + .42 * load + 1.1 * sweep
      : step * beat + brace + .75 * push - .77 * load - .72 * grab.weight - .8 * sweep;
    values[name] = 1 + profile[part] * amount;
  }
  return values;
}

const up = new THREE.Vector3(0, 1, 0);
const at = new THREE.Vector3(), hips = new THREE.Vector3(), goal = new THREE.Vector3();
const right = new THREE.Vector3(), out = new THREE.Vector3();

/** Work from measured rope coordinates even during a catch or a reversal.
 * Animation may move the pelvis around the controller, never the reverse. */
export function placeOnLadder(grip: LadderGrip, feet: THREE.Vector3, body: THREE.Object3D,
  rig: PlayerAnimationRig, bridge?: PlayerAnimationBridge, refit?: (factors: Record<string, number>) => void): void {
  const { ladder, landing, pull, mount, intent, crossIntent, spin, spinSide, catchSide, exitSide } = grip;
  const joints = rig.jointsById;
  const pelvis = joints.get('hips')?.node, parent = body.parent;
  if (!pelvis || !parent) return;
  const { q, grab, coil, wind, sweep, brake, step, stride, lay, press, land, approach, quiet, breath } = movement(grip);
  const side = grip.leadingSide * (ladder.count % 2 ? -1 : 1);
  const climb = step * (1 - Math.abs(crossIntent));
  const high = -side * cos(PI * q) * climb;
  const shift = side * cos(PI * (q - .34)) * climb;
  const cross = sin(PI * pull) ** 2;
  const twist = exitSide * cross;
  const crab = grip.traverse.reach * step;
  const travel = crossIntent * step;
  const aim = grip.aim * coil;
  const down = Math.max(0, -intent);
  const lean = -ladder.line.theta * (1 - smoothstep(pull, 0, .65)) * smoothstep(mount, 0, .9) * (1 - sweep);
  const hang = grab.hold * (grab.save ? 1 : .32);
  const swing = hang * catchSide;
  const yaw = spinSide * (.27 * wind - 2 * PI * smoothstep(spin, .145, .795) - .13 * pulse(spin, .71, .815, .96));
  right.copy(ladder.right).multiplyScalar(cos(yaw)).addScaledVector(ladder.out, -sin(yaw));
  out.copy(ladder.out).multiplyScalar(cos(yaw)).addScaledVector(ladder.right, sin(yaw));

  // Shift over the driving knee. Let the shoulders wind against the belt,
  // with eyes already on the landing or the next hold on the way down.
  const turn = .15 * high - .40 * twist - .21 * travel + .16 * swing + spinSide * (.28 * wind - .19 * sweep);
  const curl = .14 * step - .11 * stride + .34 * press + .24 * land + (exitSide ? .06 : .22) * cross
    + .26 * lay + .41 * coil - .23 * grab.weight + .19 * wind - .09 * sweep - .026 * breath;
  const roll = .12 * swing + .085 * travel - .085 * crab + .085 * approach;
  joints.get('root')?.node.rotation.set(0, ladder.yaw - body.rotation.y + yaw, lean);
  pelvis.rotation.set(-.06 - .10 * coil, -.12 * high - .33 * twist + .11 * crab, .09 * high + roll);
  joints.get('torsoRoot')?.node.rotation.set(.05, .43 * turn, -.09 * high);
  joints.get('spine')?.node.rotation.set(.55 * curl, .52 * turn, -.065 * high - .055 * shift + .32 * roll);
  joints.get('chest')?.node.rotation.set(.45 * curl, .33 * turn, -.055 * high - .14 * swing + .08 * crab);
  joints.get('neck')?.node.rotation.set(-.45 * curl, -.2 * turn - .23 * aim, .09 * high - .25 * roll);
  joints.get('head')?.node.rotation.set((.14 * down - .29 * intent) * step - .54 * curl + .23 * cross + .18 * down * press
    - .32 * coil - .18 * hang - .04 * breath, -.34 * twist - .13 * shift - .25 * down * high - .38 * travel
      - .64 * aim + .33 * down * exitSide * cross + .09 * quiet * sin(1.75 * grip.age),
    .09 * high - .36 * lean - .41 * roll);
  for (const name of ['Left', 'Right'] as const) {
    const sign = name === 'Left' ? -1 : 1;
    joints.get(`clavicle${name}`)?.node.rotation.set(0, sign * (.12 * step + .12 * coil),
      -sign * (.10 * step + .22 * sign * high + .20 * sign * swing + .15 * sign * crab));
  }

  const biasY = grip.traverse.verticalBias(q) * ladder.pitch * .73 * step;
  const height = .975 + biasY + .064 * stride - .085 * lay - .10 * press + .055 * cross - .136 * land
    - .25 * grab.weight - .208 * coil - .116 * wind + .215 * sweep - .102 * brake + .014 * breath;
  const depth = .54 + .041 * down * step - .044 * stride + .055 * lay + .112 * coil + .089 * hang + (grip.board ? .71 : .63) * sweep;
  const centre = grip.traverse.centre ?? grip.across;
  const bias = clamp(centre - grip.across, -.285, .285) * step;
  ladder.at(q * ladder.pitch + height, at, grip.across + bias)
    .addScaledVector(ladder.out, depth)
    .addScaledVector(ladder.right, .092 * shift + .052 * crab - .095 * swing + .089 * approach - .06 * aim);
  // The foot of a net can be above the jump apex. The first glove stays
  // on that low rope as the body swings underneath and draws itself up.
  at.y -= grab.drop;
  if (mount < 1) {
    at.lerp(goal.copy(feet).addScaledVector(up, height), 1 - smoothstep(mount, 0, 1));
  } else if (pull > 0) {
    const y = feet.y + height;
    at.lerp(feet, smoothstep(pull, 0, .37));
    at.y = y;
  }
  pelvis.getWorldPosition(hips);
  body.position.add(parent.worldToLocal(at).sub(parent.worldToLocal(hips)));
  body.updateWorldMatrix(true, true);

  for (const limb of reaches) {
    const { hand, side: sign, target, pole } = limb;
    const lead = leading(grip, sign), first = sign === catchSide;
    const hold = grip.traverse.hold(grip, sign, hand);
    const free = hand ? release(grip, sign) : 0;
    let rise = hold.row, lift = hold.lift;
    if (coil > 0 && !grip.traverse.active) {
      // Close the reaching hand beside the planted glove before takeoff.
      // Bring the free shoe in too so both knees can take the load.
      const brace = Math.min(1, coil) * smoothstep(lift, 0, .2);
      rise = lerp(rise, Math.min(ladder.count, Math.floor(q) + (hand ? 3 : 1)), brace);
      lift *= 1 - brace;
    }
    if (!hand && mount < 1 && rise > 0) {
      rise *= smoothstep(mount, .23, 1);
      lift = lerp(lift, .65, smoothstep(1 - mount, 0, .36)) * smoothstep(mount, .22, .64);
    } else if (!hand && pull > 0 && !lead) {
      rise = lerp(rise, ladder.count, smoothstep(pull, .02, .445));
      lift = lerp(lift, 1, smoothstep(pull, .015, .23)) * (1 - smoothstep(pull, .23, .445));
    }
    const scuttle = Math.abs(travel);
    const width = hand ? .365 + (.135 - .080 * scuttle) * lift : (ladder.rigging ? .301 : .20) + .096 * lift;
    const x = clamp(hold.across + sign * width, .12 - ladder.halfWidth, ladder.halfWidth - .12);
    const clearance = hand ? (.16 - .068 * scuttle) * lift : .055 + (.32 - .14 * scuttle) * lift;
    ladder.at(rise * ladder.pitch, target, x).addScaledVector(ladder.out, clearance);
    target.y += (hand ? .106 : .235) * scuttle * lift;
    limb.anchor(rig);
    const balance = lead ? pulse(pull, .12, .49, .94) : pulse(pull, .28, .67, 1);
    const fly = spinFree(grip, sign);
    if (hand) {
      at.copy(pole).addScaledVector(ladder.right, sign * (.11 + .45 * balance))
        .addScaledVector(ladder.out, -.16 + (lead ? -.07 : .12) * balance);
      at.y -= .74 - (lead ? .39 : .63) * balance;
      target.lerp(at, free).addScaledVector(ladder.right, sign * .21 * sin(PI * free));
      target.y += .085 * sin(PI * free);

      // Hang by one glove on a marginal save. The far arm flails, then
      // comes forward to close again before the knees recover.
      if (grab.hold > 0) {
        const low = grip.catchGap / ladder.pitch;
        const row = Math.round(grip.caughtStride + 2.55 - low) + Number(!first && low > 1.28);
        ladder.at(clamp(row, ladder.rigging ? 0 : 1, ladder.count) * ladder.pitch, at, grip.caughtAcross + sign * .35);
        if (!first) {
          goal.copy(pole).addScaledVector(ladder.right, sign * (.46 + .13 * grab.loose))
            .addScaledVector(ladder.out, .20 + .18 * grab.loose);
          goal.y -= .22 + .16 * grab.loose;
          at.lerp(goal, grab.loose).addScaledVector(ladder.right, sign * .23 * sin(PI * grab.loose));
        }
        target.lerp(at, grab.hold);
      }
      if (fly > 0) {
        at.copy(pole).addScaledVector(right, sign * (.57 + .222 * sweep)).addScaledVector(out, .08 * sign * spinSide);
        at.y += .14 * sign * spinSide - .10 * wind;
        target.lerp(at, fly);
      }
      const loose = free + (first ? 0 : grab.loose * grab.hold);
      limb.up.copy(out).addScaledVector(up, -.75 * lift * (1 - grab.hold)).lerp(up, loose)
        .addScaledVector(right, -sign * 1.3 * balance * free)
        .multiplyScalar(1 - fly).addScaledVector(right, -sign * fly);
      limb.forward.copy(right).multiplyScalar(-sign * (1 - fly)).addScaledVector(out, -fly);
    } else {
      target.y += .061 * (ladder.rigging ? 1 : smoothstep(rise, 0, .48));
      if (!ladder.rigging) target.addScaledVector(ladder.out, .17 * (1 - smoothstep(rise, 0, .62)));
      if (mount < 1) {
        const flat = 1 - smoothstep(mount, .12, hold.row > .5 ? .55 : 1);
        target.lerp(at.copy(feet).addScaledVector(ladder.right, sign * .2), flat);
      }
      if (landing && pull > 0) {
        const across = lead ? smoothstep(pull, exitSide ? .31 : .42, .74) : smoothstep(pull, .485, .89);
        // From a sideways stance the lead shoe has a full extra rope
        // to clear. Start lifting it while the belt rises over the lip.
        const start = grip.traverse.active ? .14 : .28;
        const level = lead ? smoothstep(pull, start, exitSide ? .55 : .46) : across;
        const y = lerp(target.y, landing.y, level);
        target.lerp(at.copy(landing).addScaledVector(ladder.right, sign * .2), across);
        target.y = y + .235 * sin(PI * across);
        // Step around a side post. Straight ahead, clear the lip first
        // and then set the leading shoe down before the other follows.
        if (exitSide) target.addScaledVector(ladder.out, lead
          ? .37 * pulse(pull, .26, .465, .705) : .19 * pulse(pull, .53, .72, .89));
      }
      if (grab.hold > 0) {
        const kick = first ? .42 : .11;
        const carry = .42 * approach - .24 * swing;
        at.copy(pole).addScaledVector(ladder.right, sign * (.24 + kick * .3) + carry)
          .addScaledVector(ladder.out, kick + .18 * hang);
        at.y -= .83 - kick - .095 * grab.weight;
        target.lerp(at, grab.hold);
      }
      if (fly > 0) {
        const kick = sign === spinSide ? .34 : .09;
        at.copy(pole).addScaledVector(right, sign * (.21 + kick)).addScaledVector(out, .31 - kick);
        at.y -= .76 - kick;
        target.lerp(at, fly);
      }
      limb.up.copy(up).addScaledVector(out, -.22 * lift - .58 * hang - .43 * fly);
      limb.forward.copy(out).negate();
    }
    // Keep the bend direction clear of the wrist/ankle line as the
    // knee comes up. Crossing it flips the limb on a tight reversal.
    pole.addScaledVector(right, sign * (hand ? .49 - .32 * free : .68))
      .addScaledVector(out, hand ? .055 + .57 * free : -.105 + .23 * lift);
    pole.y += hand ? -.47 + .22 * free : .46;
  }
  solveReaches(rig, bridge, refit);
}

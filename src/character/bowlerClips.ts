import * as THREE from 'three';

/** Staged in metres, +Z down the lane, +X his left. Key the contacts and
 * silhouettes, not Euler angles on stretched limbs. An arm's second target
 * is its bend pole. The rig solves the intervening joints at each sample. */
export type Point = [x: number, y: number, z: number];
export interface Arm {
  wrist: Point;
  pole: Point;
  curl: number;
  // Explicit elbow for the running swing, where the silhouette matters
  // more than a neutral bend. Otherwise let the chain follow the pole.
  elbow?: Point;
  fingers?: Point;
  palm?: Point;
  release?: number;
  point?: number;
  support?: number;
  grip?: { weight: number; curls: FingerCurls };
  size?: number;
  taps?: [number, number, number, number];
  gesture?: 'pinch' | 'thumb' | 'point' | 'splay';
}
export type InsertArm = Arm & { shoulder: Point };
export interface Leg {
  ankle: Point;
  angles: Point;
  pole?: Point;
  knee?: Point;
}
interface Body {
  hips: Point;
  neck: Point;
  twist: number;
  left: Arm;
  right: Arm;
  legL?: Leg;
  legR?: Leg;
}
export interface BowlerPose {
  body?: Body;
  face?: Point;
  jaw?: number;
  // The skull follows the neck unless explicitly placed, e.g. on a palm.
  head?: Point;
  radius?: number;
  wink?: number;
  heat?: number;
  shadow?: boolean;
  ball?: Point;
  spare?: Point;
  // Time and intensity of the compression, extension and recoil accents.
  accent?: number;
  carryThrough?: boolean;
  scatter?: number;
}

// Finite, eased beats. Timing lives on the bolt's clock, even when the
// camera cuts to a different actor or the same pose plays on a retry.
const ease = THREE.MathUtils.smoothstep;
function beat(t: number, start: number, peak: number, end: number): number {
  return ease(t, start, peak) - ease(t, peak, end);
}
const arm = (wrist: Point, pole: Point, curl: number, fingers?: Point, palm?: Point, gesture?: Arm['gesture']): Arm =>
  ({ wrist, pole, curl, fingers, palm, gesture });
const foot = (x: number, z: number, yaw: number, y = 4.2, pitch = 0, roll = 0, pole?: Point): Leg =>
  ({ ankle: [x, y, z], angles: [pitch, yaw, roll], pole });

// The toe is rounded. Pitching a planted shoe around the ankle would bury
// it. Roll on the front cap of Boneman's outsole, then add airborne lift.
function onToe(pitch: number): number {
  const theta = THREE.MathUtils.degToRad(pitch), c = Math.cos(theta), s = Math.sin(theta);
  return (4.2 / .05) * (.0325 * c + .1325 * s + .0675 * Math.hypot(.26 * c, s));
}
const up: Point = [0, 1, 0], down: Point = [0, -1, 0], ahead: Point = [0, 0, 1];

// Measured against Boneman’s skinned glove. The vector from the wrist
// to the centre has three components, across the palm, out of it and
// along the fingers. A closing thumb displaces a stone towards the outer
// digit. A single curl for all four digits pushes the thumb through it.
type FingerCurls = [thumb: number, index: number, middle: number, outer: number];
interface Grip { seat: Point; curls: FingerCurls }
const lane: Grip = { seat: [1.4, 9.62, 8.14], curls: [.126, .383, .246, .199] };
const high: Grip = { seat: [1.31, 9.32, 8.08], curls: [.125, .39, .254, .21] };
const running: Grip = { seat: [.71, 7.92, 8.45], curls: [.124, .353, .236, .215] };
const fire: Grip = { seat: [.38, 7.37, 8.57], curls: [.122, .338, .216, .231] };

function cup(hand: Arm, center: Point, grip: Grip, weight = 1, left = false): Arm {
  if (weight <= 0) return hand;
  const [across, height, length] = grip.seat;
  const reach = new THREE.Vector3(...hand.fingers!).normalize();
  const edge = new THREE.Vector3(...hand.palm!).cross(reach).normalize();
  const normal = new THREE.Vector3().crossVectors(reach, edge);
  const seat = new THREE.Vector3(...center).addScaledVector(edge, left ? across : -across)
    .addScaledVector(normal, -height).addScaledVector(reach, -length);
  hand.wrist = new THREE.Vector3(...hand.wrist).lerp(seat, weight).toArray();
  hand.grip = { weight, curls: grip.curls };
  return hand;
}

function carry(center: Point, grip: Grip, pole: Point, dx: number, dz: number, left = false): Arm {
  return cup(arm(center, pole, .25, [dx, 0, dz], up), center, grip, 1, left);
}

function aim(face: Point): THREE.Euler {
  const [x, y, z] = face.map(THREE.MathUtils.degToRad);
  return new THREE.Euler(x, y, z, 'YXZ');
}

// Keep the heel of the hand under the skull as it turns. The fingertips
// under the jaw give way as the mouth opens, even in the backswing.
function carryHead(center: Point, face: Point, jaw: number, pole: Point, tilt = 0): Arm {
  const open = ease(jaw, 0, 19);
  const rotation = aim(face);
  const direction = (p: Point): Point => new THREE.Vector3(...p).applyEuler(rotation).toArray();
  // Rotate the grip from the side of the head to the underside of
  // the chin without sending the wrist through the neck.
  const a = Math.PI / 3 * tilt, c = Math.cos(a), s = Math.sin(a);
  const hand = arm(center, pole, .27, direction([.27 * c, -.27 * s, .96]), direction([s, c, 0]));
  const shift = tilt * (1 - tilt);
  return cup(hand, center, {
    seat: [3.91 - .75 * open - 3.76 * tilt - .35 * shift,
      12.35 + 1.33 * open + 1.05 * tilt - 2.6 * shift,
      6.72 - 1.05 * open - 2.94 * tilt + 6.5 * shift],
    curls: [.14 + .069 * open + .09 * tilt, .33 + .11 * open + .37 * tilt,
      .05 + .02 * open + .47 * tilt ** 3, .01 + .44 * tilt ** 4],
  });
}

function pin(t: number): BowlerPose {
  // His face drops into the gap between wrist and thumb. After a moment
  // of recognition he cocks his head, then pulls back from the lens.
  const peer = ease(t, 0, .38), recoil = ease(t, .49, .91), squint = beat(t, .18, .28, .46);
  return {
    face: [37 - 7 * peer + 4 * recoil, -15 + 11 * peer, -14 + 20 * ease(t, .13, .62)],
    jaw: 13 - 10 * peer + 17 * recoil, heat: 1.3 + 2 * squint, radius: 12.75,
    body: {
      hips: [-8, 1.3, -73], neck: [12 - 2 * peer, 38 - 6 * peer + 4 * recoil, -64 + 7 * peer - 5 * recoil], twist: 16,
      left: arm([29, 0, -32], [42, 8, -48], .36, [.3, -1, .25], [-1, 0, .12]),
      right: arm([2, 10.48, -8.38], [-16, 21, -23], .35, [-.616, -.543, .57], [.514, -.826, -.231], 'pinch'),
      legL: foot(17, -66, 15, -43), legR: foot(-17, -87, -24, -43),
    },
  };
}

function windup(t: number, waiting: boolean): BowlerPose {
  // A low counterbalance and high backswing, with the weight on his
  // trailing leg. If you wait, he drops his guard and beckons instead.
  const load = beat(t, 0, .19, .44), lift = ease(t, .15, .55), flick = beat(t, .26, .58, .84);
  const swing = waiting ? -beat(t, .03, .4, .86) : lift - .2 * load;
  const ball: Point = [-44 - 6 * swing, 79 + 14 * swing, -10 - 9 * swing];
  return {
    ball, face: [36 + 6 * load, -5 + 9 * lift, 9 + (waiting ? -24 * lift : 5 * swing)],
    jaw: waiting ? 4 + 15 * flick : 16 - 12 * lift, accent: .32,
    body: {
      hips: [-5 - 3 * swing, 40 - 4 * load, -4], neck: [-1 - 6 * swing, 72 + 6 * swing - 5 * load, 7],
      twist: -27 - 12 * swing,
      right: carry(ball, lane, [-34, 55 + 9 * swing, -23], -.9, -.43),
      left: waiting
        ? arm([24, 68 + 4 * flick, 29], [26, 51, 16], .16 + .6 * flick, [-.1, .3 + flick, 1], up, 'point')
        : arm([26 + 4 * lift, 55 - 12 * swing, 28 - 5 * swing], [23, 48, 20], .16, [.6, -.49, .62], down, 'splay'),
      legL: foot(19, 14, 26), legR: foot(-20, -12, -29),
    },
  };
}

function bowl(t: number, headless: boolean): BowlerPose {
  // At t=0 the rolling actor is already travelling out of the hand.
  // Continue on a circular arc about the shoulder, lead with the elbow,
  // cross behind the sliding leg and brake with the free arm.
  const sink = beat(t, 0, .13, .4), rise = ease(t, .14, .61), settle = beat(t, .43, .59, .84);
  const sweep = ease(t, .025, .57), follow = ease(t, .11, .68);
  const a = THREE.MathUtils.degToRad(-52 + 101 * sweep);
  const swingY = Math.sin(a) + Math.sin(THREE.MathUtils.degToRad(52));
  const swingZ = Math.cos(a) - Math.cos(THREE.MathUtils.degToRad(52));
  const x = headless ? -6 : -3, y = headless ? 12 : 13, z = headless ? 50 : 42;
  const heel = ease(t, .09, .56);
  const pose: BowlerPose = {
    face: headless ? undefined : [26 - 10 * rise, 3 + 6 * follow, -15 + 12 * sweep],
    jaw: 9 + 17 * sweep - 13 * follow, accent: .22,
    body: {
      hips: [2 + 4 * rise, 32 - 4 * sink + (headless ? 3 : 1) * rise, 8 + 5 * rise],
      neck: [4 + 5 * follow, 54 - 4 * sink + (headless ? 7 : 3) * rise + 2 * settle, 30 - 5 * rise],
      twist: 22 + 24 * follow,
      right: arm([x - 12 * Math.sin(sweep * Math.PI) - 14 * follow,
        y + 31 * swingY + (headless ? 6.2 : 2.2) * follow, z + 34 * swingZ - 7.37 * follow],
        [-26, 24 + 35 * sweep, 29 + 16 * sweep], .06 + .27 * follow,
        [.12 + .18 * follow, -.1 + 1.1 * sweep, 1 - .52 * sweep], [.3 + .7 * sweep, 1 - sweep, -.5 * sweep], 'splay'),
      left: arm([44 - 6 * follow, 61 + 12 * sink - 11 * follow, 8 - 15 * follow], [30, 72 - 21 * follow, 3], .16 + .06 * follow),
      legL: foot(10, 24, -6, 4.2, 0, 0, [12, 20, 48]),
      legR: foot(-13 + 30 * heel, -21 + 6 * heel, -28 - 30 * heel, onToe(28 + 15 * heel) + 6 * heel, 28 + 15 * heel, -14 * heel),
    },
  };
  if (!headless) {
    // Trail the ball with the heel of the hand. Unroll the fingers as
    // the wrist swings outside the launch line, then lift at the elbow.
    const side = beat(t, 0, .21, .53);
    const hand = pose.body!.right, cradle = 1 - ease(t, 0, .28);
    hand.wrist[0] -= 12 * side;
    hand.wrist[2] -= 6 * side;
    hand.fingers![0] -= .06 * cradle;
    hand.fingers![1] -= .73 * cradle;
    hand.palm![0] -= .52 * cradle;
    hand.palm![2] += .93 * cradle;
    cup(hand, [-2.944, 24, 48.676], lane, 1 - ease(t, 0, .18));
  }
  return pose;
}

function balance(t: number, name: string): BowlerPose {
  const finish = name === 'finish', won = name === 'strike';
  // Freeze the bowler's high crossed-leg finish, then try to steer the
  // ball with a full-body lean. Only the planted left sole takes weight.
  const lean = ease(t, .02, .43) + .17 * beat(t, .26, .44, .68);
  const recover = ease(t, .5, .88), punch = ease(t, .11, .38) - .11 * ease(t, .43, .7);
  if (finish) {
    // Pick up the very last frame of the release. The next flash can
    // strike while the first one still lights his fingers and the shoe.
    const pose = bowl(1, false), b = pose.body!, right = b.right;
    pose.carryThrough = true;
    pose.face = [16 + 9 * lean, 9 - 15 * lean, -3 - 14 * lean + 15 * recover];
    pose.jaw = 13 - 9 * lean;
    b.hips[1] += 3 * recover;
    b.neck[0] -= 4 * lean;
    b.neck[1] += 9 * recover - 4 * lean;
    b.neck[2] += 8 * lean - 5 * recover;
    b.twist -= 7 * lean;
    right.wrist[0] -= 4 * lean;
    right.wrist[1] += 4 * lean - 9 * recover;
    right.wrist[2] += 8 * lean;
    right.fingers![0] += .36 * recover;
    right.fingers![1] -= .88 * recover;
    right.fingers![2] += .34 * lean;
    right.point = ease(t, .03, .24);
    b.left.wrist = [38 - 4 * lean, 50 - 5 * lean, -7];
    b.legR!.ankle[0] += 5 * lean;
    b.legR!.ankle[1] -= 5 * recover;
    return pose;
  }
  if (won) return {
    face: [19 - 42 * punch, -12, -18 + 22 * recover], jaw: 6 + 23 * punch, accent: .23,
    body: {
      hips: [-6 + 6 * punch, 37 + 10 * punch, 0], neck: [-8 + 15 * punch, 67 + 16 * punch, 12 - 19 * punch], twist: -18,
      right: arm([-31 + 13 * punch, 68 + 37 * punch, 11], [-36, 65 + 27 * punch, 6], 1),
      left: arm([26, 63 - 7 * punch, 19 - 20 * punch], [37, 73, -7], .98),
      legL: foot(4, 6, 10), legR: foot(-19 - 5 * punch, -11, -16, onToe(28) + 13 * punch, 28, 0, [-25, 54, 21]),
    },
  };
  const shift = 18 * lean - 6 * recover;
  return {
    face: [18, -8, 2 + 31 * lean - 13 * recover], jaw: 3 + 16 * lean - 12 * recover,
    body: {
      hips: [3 - 6 * lean, 42 - 3 * lean, -2], neck: [3 + shift, 76 - 3 * lean, 8], twist: 12,
      right: arm([-31 + shift, 79 + 7 * lean, 10], [-23 + shift, 68, -1], .14, [-.7, .8, 0], [1, .4, 0]),
      left: arm([32 + shift, 73 - 20 * lean, 9], [30 + shift, 68, 0], .08, [1, -.65, 0], down, 'splay'),
      legL: foot(6, 2, 10), legR: foot(-19 - 12 * lean, -10, -22, onToe(28) + 7 * lean, 28),
    },
  };
}

function rack(t: number, name: string, flight?: number): BowlerPose {
  const drop = beat(t, 0, .29, .69), reach = ease(t, .04, .45), returnToGuard = ease(t, .49, .86);
  if (name === 'astride') {
    // Look through the door, then bear down on the two jambs.
    return {
      face: [27 - 11 * reach, -16 + 29 * reach, 6 - 11 * returnToGuard], jaw: 4 + 19 * drop,
      body: {
        hips: [1, 36 - 4 * drop, -5], neck: [-2 + 4 * reach, 63 - 9 * drop, 18 + 8 * reach], twist: -5,
        right: arm([-26, 38, 24], [-34, 55, -3], .31, [-.35, -.45, 1], down),
        left: arm([26, 38, 24], [36, 52, 4], .31, [.35, -.45, 1], down),
        legL: foot(24, 0, 21), legR: foot(-24, 0, -21),
      },
    };
  }
  if (name === 'overhead') {
    // The second ball is released just after the reveal. Gather it behind
    // the crown, stretch onto the front foot and whip both arms through.
    const raise = ease(t, 0, .2), aloft = flight ?? (t - .33) * 1.1;
    // His left hand has to clear the diagonal path of the ball before
    // either wrist sweeps forwards. Let the elbows lead the follow-through.
    const release = ease(aloft, 0, .42), spread = ease(aloft, .01, .22);
    const whip = ease(aloft, .075, .45);
    const ball: Point = [0, 115 + 8.4 * raise, -10 + 16 * raise];
    const throwArm = (s: number) => cup(arm([s * (11.5 + 14 * spread), ball[1] - 8 - 48 * release, ball[2] + 41 * whip],
      [s * 29, 94 - 17 * release, 12 + 12 * release], .29 - .25 * spread,
      [-.13 * s, 1 - 1.3 * whip, 1.3 * whip], [-s, .4 - release, .99 * (1 - whip)], 'splay'),
      ball, high, 1 - ease(aloft, .035, .27), s > 0);
    return {
      ball, face: [-25 + 42 * release, -8 + 14 * release, -7 + 12 * release], jaw: 7 + 20 * release,
      accent: .13, body: {
        hips: [0, 43 + 5 * raise - 9 * release, -2 + 9 * release],
        neck: [0, 79 + 7 * raise - 20 * release, -11 + 6 * raise + 33 * release], twist: -9 + 16 * release,
        left: throwArm(1), right: throwArm(-1), legL: foot(12, -12, 20), legR: foot(-11, 13, -7),
      },
    };
  }
  if (name === 'one eye') return {
    // Hold out a giant thumb as a sight. The chin stays on the ridge.
    face: [11, -4 + 18 * reach, 10 - 12 * reach], jaw: 3 - 3 * reach,
    wink: .12 + .88 * ease(t, .04, .24), radius: 13.1,
    body: {
      hips: [-6, 31, -43], neck: [-1, 62, -6], twist: 13,
      right: arm([-25 + 4 * reach - 2 * returnToGuard, 64 + 8 * reach, 16 + 6 * reach], [-27, 42, 6],
        .93, [.95, -.33 + .24 * reach, .16], [.19, -.05, -1], 'thumb'),
      left: arm([21, 43, 17], [34, 42, 1], .37, [.37, -.1, 1], down),
      legL: foot(9, -35, 14, -9), legR: foot(-21, -53, -21, -9),
    },
  };
  // Fold at the waist. The hands brace outside the feet instead of
  // following the head through the knees.
  return {
    face: [7 + 6 * drop, 8 - 17 * reach + 10 * returnToGuard, -169 - 18 * reach],
    jaw: 3 + 22 * beat(t, .21, .48, .79), radius: 14,
    body: {
      hips: [0, 52 - 4 * drop, -6], neck: [1 - 5 * reach, 43 - 5 * drop, 19], twist: 2,
      left: arm([36, 4, 14], [40, 24, 25], .02, [.5, 0, 1], down),
      right: arm([-36, 4, 14], [-40, 23, 19], .02, [-.5, 0, 1], down),
      legL: foot(21, -5, 12, 4.2, 0, 0, [26, 30, 1]), legR: foot(-21, -5, -12, 4.2, 0, 0, [-26, 30, 1]),
    },
  };
}

function portrait(t: number, name: string): BowlerPose {
  // Small close-ups need a leading eye-line, a deliberate pause, and a
  // catch-up on the jaw. The head never swaps surfaces between cuts.
  const tilt = ease(t, .02, .4), catchUp = ease(t, .36, .73), lean = beat(t, 0, .4, .86);
  switch (name) {
    case 'bends down': return {
      head: [-3 + 3 * tilt, 6 - 8 * tilt + catchUp, 6 * tilt], face: [34 - 14 * tilt, -13 + 16 * tilt, -16 + 10 * catchUp],
      jaw: 22 - 19 * catchUp, heat: 1.5 + lean, radius: 14,
    };
    case 'palm': return {
      head: [-3 + 4 * tilt, -1 + 3 * lean, 1], face: [44 - 17 * tilt, 16 - 28 * tilt, 15 - 7 * catchUp],
      jaw: 3 + 11 * lean, wink: .42 * lean, radius: 12,
      body: {
        hips: [-5, -39, -8], neck: [-4 + 4 * tilt, -8 + 3 * lean, -5], twist: -12 + 27 * tilt,
        left: arm([29, -42, -5], [27, -24, -21], .57),
        right: { ...arm([3 - 2 * tilt, -24 + 3 * tilt - lean, 14 + 2 * tilt], [-23, -33, 0],
          .42 + .33 * tilt, [-.28, .47, .84], [0, -.86, .5]), size: 1.56 },
      },
    };
    case 'ear': return {
      head: [3 * lean, -3 * lean, 2 * tilt], face: [-6 + 9 * tilt, 8 - 32 * tilt, 15 + 22 * lean],
      jaw: 11 - 10 * tilt + 4 * catchUp, wink: .82 * beat(t, .1, .28, .68), radius: 12,
    };
    default: return {
      head: [3 - 5 * tilt, 2 - 3 * lean, 3 * tilt], face: [1 + 14 * tilt, 45 - 53 * tilt + 11 * catchUp, -21 + 24 * tilt],
      jaw: 1 + 29 * ease(t, .16, .49) - 10 * catchUp, heat: 1 + 2 * tilt, radius: 12,
      body: {
        hips: [4, -41, -11], neck: [2 - 4 * tilt, -7 - 3 * lean, -4], twist: 24 - 42 * tilt,
        left: arm([31, -23, 16], [27, -23, -7], .2),
        right: { ...arm([-25, 10, 10], [-39, -6, -5], .14 + .26 * catchUp,
          [.42, -.4, .95], [-.25, .94, .33]), size: 1.64 },
      },
    };
  }
}

function house(t: number, name: string): BowlerPose {
  const pull = ease(t, .04, .41), wobble = beat(t, .31, .46, .75);
  if (name === 'lid') return {
    face: [28 + 16 * pull, -18 + 34 * pull, -14 + 7 * wobble], jaw: 7 + 15 * pull - 10 * wobble, radius: 13.5,
    body: {
      hips: [-3, 39, -16], neck: [-4 + 5 * pull, 69 + 4 * pull, 5 + 4 * pull], twist: 19,
      left: arm([21, 71, 39], [29, 67, 23], .58, [-.5, -.4, .8], down),
      right: arm([-30 - 9 * pull, 62 + 21 * pull - 4 * wobble, 20], [-37, 55, 1], .24, [.15, .87, .5], ahead),
    },
  };
  // The fist plants on the beam first. Drive the shoulder and torso
  // into the braced hand, then ease them back while the rider flies.
  const hit = beat(t, 0, .16, .56);
  return {
    face: [24 - 26 * pull, -27 - 13 * pull, -16 + 14 * pull], jaw: 4 + 21 * hit + 6 * pull,
    body: {
      hips: [-5, 41 - 8 * hit, 5], neck: [-7 - 8 * hit, 63 - 8 * hit, 24 + 5 * hit], twist: 28,
      right: { ...arm([-24.9, 67.6, 60.2], [-42, 73, 37], 1, [0, -1, .1], [-1, 0, 0]),
        elbow: [-39 + 6 * pull, 76 - 12 * hit + 19 * ease(t, .47, .86), 41], size: 1.28 },
      left: arm([38, 78 + 12 * hit, 3], [31, 56, 1], .22, [.9, .7, -.42], down),
      legL: foot(16, -10, 23), legR: foot(-14, 22, -12),
    },
  };
}

/** One weight transfer per lightning shot. The stance foot stays nailed
 * in stage space while the pelvis travels over it. The other toes tuck,
 * the knee passes, then the heel unfolds. The arms counter-rotate. */
function stride(t: number, n: number): BowlerPose {
  const sign = n % 2 === 1 ? 1 : -1;
  const step = ease(t, .01, .64);
  const takeoff = beat(t, 0, .14, .35), flight = beat(t, .15, .33, .57);
  const impact = beat(t, .45, .56, .79);
  const z = -8 + 33 * step, height = 43 - 5 * takeoff + 4 * flight - 2 * step - 4 * impact;
  const knees = ease(t, .02, .4), extend = ease(t, .27, .53);
  const support = foot(sign * 6, 6, sign * 6);
  const free = foot(-sign * 7, -29 + 36 * knees + 34 * extend, -sign * 5,
    onToe(15) + 14 * takeoff + 12 * flight - (onToe(15) - 4.2) * extend, 15 + 39 * takeoff - 27 * flight - 15 * extend, 0,
    [-sign * 9, height - 16 + 12 * flight, z + 12 + 11 * knees]);

  // In profile an open lead hand would merge with the face. Pump the
  // elbows through a lower arc and snap each fist forward past the chin.
  const swing = ease(t, .045, .56), phase = 1 - 2 * swing;
  const pump = (side: number, v: number): Arm => {
    const pass = 1 - v * v, reach = n === 4 && v > 0 ? 7 * v * extend : 0;
    const elbow: Point = [side * (19 + 3 * pass), height + 15 - 5 * v - 6 * pass, z + 3 + 20 * v - 5 * pass];
    return {
      wrist: [side * 14, height + 20 + 10 * v - 18 * pass + reach, z + 10 + 31 * v + 11 * pass + reach],
      elbow, pole: elbow, curl: .7 + .12 * v - .09 * reach,
      fingers: [-.08 * side, .9 * v - .55 * pass, .57 + .17 * v], palm: [-side, 0, .1],
    };
  };
  const front = pump(-sign, phase), back = pump(sign, -phase);
  if (n === 1) {
    // Hold the last frame of the throw until the stone actually leaves.
    const leave = ease(t, .06, .4);
    const blend = (a: Point, b: Point): Point => new THREE.Vector3(...a).lerp(new THREE.Vector3(...b), leave).toArray();
    front.wrist = blend([-14, 94, 49], front.wrist);
    front.elbow = blend([-22, 81, 32], front.elbow!);
    front.fingers = blend([-.25, -.29, 1], front.fingers!);
    front.palm = blend([-.86, .55, .04], front.palm!);
    front.curl *= leave;
    cup(front, [-14, 99, 59], running, 1 - ease(t, .06, .24));
  }
  return {
    shadow: true, face: [11 - 10 * flight, -33 - 11 * swing, 6 * sign * phase], jaw: 14 + 9 * flight, accent: .21,
    body: {
      hips: [sign * 2, height, z], neck: [0, height + 31 - 2 * takeoff, z + 15 + 4 * flight],
      twist: sign * 21 * phase, left: sign > 0 ? back : front, right: sign > 0 ? front : back,
      legL: sign > 0 ? support : free, legR: sign > 0 ? free : support,
    },
  };
}

function wall(t: number, name: string): BowlerPose {
  const load = beat(t, 0, .15, .39), smash = ease(t, .15, .51), kick = beat(t, .35, .52, .79);
  if (name === 'slap') {
    // A windmill, with the palm opening before the shoulder turns over.
    const a = (147 - 178 * smash) * Math.PI / 180;
    return {
      shadow: true, face: [1 + 24 * smash, 38, 12 * kick], jaw: 23 - 14 * smash, accent: .4,
      body: {
        hips: [-2, 44 + 2 * load - 10 * smash, 1 + 8 * smash],
        neck: [4 + 5 * smash, 78 + 6 * load - 24 * smash - 5 * kick, -4 + 36 * smash], twist: 31 - 56 * smash,
        left: arm([18 + 26 * smash, 75 - 19 * smash + 34 * Math.sin(a), 12 + 26 * smash + 25 * Math.cos(a)],
          [28, 92 - 25 * smash, 6 + 32 * smash], .18 * load, [.4, Math.sin(a), Math.cos(a)], [1, -smash, .2], 'splay'),
        right: arm([-31, 69 - 15 * load + 11 * smash, 24 - 38 * smash], [-28, 63, 0], .45),
        legL: foot(12, 21, 14), legR: foot(-10, -15, -18),
      },
    };
  }
  if (name === 'his hand') return {
    face: [38 - 13 * smash, 42, -18 + 18 * smash], jaw: 21 - 19 * smash, radius: 14,
    body: {
      hips: [-7, 35 - 3 * load, -6], neck: [-3 + 9 * smash, 68 - 4 * load, 21 + 6 * smash], twist: -32,
      left: arm([23, 48, 36], [26, 44, 23], .15, [0, 0, 1], down),
      right: arm([-28 + 9 * smash, 28 + 8 * kick, 19], [-31, 33, 0], .2 + .5 * smash),
      legL: foot(15, 11, 13), legR: foot(-16, -11, -19),
    },
  };
  // Nurse the crushed hand, then throw the head and chest back in pain.
  const lift = ease(t, .06, .38), rest = ease(t, .53, .87);
  const y = 59 + 28 * lift - 9 * rest, z = 36 - 15 * lift;
  return {
    shadow: true, face: [33 - 86 * lift + 24 * rest, 19, 8 - 21 * kick], jaw: 3 + 27 * lift - 5 * rest, accent: .19,
    body: {
      hips: [-3, 36 + 10 * lift - 4 * rest, 2], neck: [-1, 63 + 19 * lift - 6 * rest, 17 - 31 * lift + 6 * rest], twist: 16,
      left: arm([4, y, z], [24, y - 13, z - 14], .06, [.3, 1, -.23], ahead, 'splay'),
      right: arm([-7, y - 4, z - 2], [-19, y - 16, z - 15], .6, [1, .25, 0], up),
      legL: foot(10, 6, 15, onToe(12) + 16 * lift, 12 + 23 * lift, 0, [12, 59, 25]), legR: foot(-8, -4, -8),
    },
  };
}

function tower(t: number, name: string): BowlerPose {
  const peek = beat(t, .04, .38, .81), toss = ease(t, .22, .61);
  if (name === 'rim') return {
    face: [22 + 23 * peek, 22 - 41 * toss, -6 + 16 * peek], jaw: 3 + 11 * peek, radius: 13,
    body: {
      hips: [0, 28, -23], neck: [4 - 7 * toss, 53 + 5 * peek, -2 + 4 * peek], twist: 8,
      left: arm([23, 56, 13], [30, 36 + 5 * peek, 0], .46, [-.1, .2, 1], down),
      right: arm([-23, 56, 13], [-34, 36 + 5 * peek, -1], .46, [.1, .2, 1], down),
    },
  };
  if (name === 'two stones') {
    const weigh = beat(t, .03, .29, .68), show = ease(t, 0, .65);
    const turn = ease(t, .35, .82);
    const ball: Point = [-40 - 5 * weigh, 113 - 14 * weigh, 8 - 8 * weigh];
    const spare: Point = [41 - show, 96 + 17 * show + 8 * weigh, 6 + 2 * show];
    return {
      ball, spare, face: [15, -24 + 47 * show, 14 - 26 * show], jaw: 7 + 12 * weigh,
      body: {
        hips: [-2 + 4 * show, 48, 0], neck: [4 - 7 * show, 85 - 3 * weigh, 2], twist: -12 + 21 * show,
        left: carry(spare, fire, [32, 68, -2], .86, .5, true),
        right: cup(arm(ball, [-34, 73 - 7 * weigh, 4], .25,
          [-.86, .15 * turn, .5 - .16 * turn], [.32 * turn, 1 - 1.14 * turn, turn]), ball, lane),
        legL: foot(17, 8, 16), legR: foot(-17, -8, -18),
      },
    };
  }
  if (name === 'cheers') {
    const punch = ease(t, .07, .32) - .14 * ease(t, .37, .68);
    const other = ease(t, .17, .46) - .16 * ease(t, .52, .82);
    return {
      face: [16 - 40 * punch + 10 * other, 11, -13 + 21 * other], jaw: 4 + 25 * punch, accent: .15,
      body: {
        hips: [0, 41 + 10 * punch, 0], neck: [-5 + 9 * other, 73 + 15 * punch, 8 - 10 * punch], twist: 17 - 24 * other,
        right: arm([-30 + 4 * punch, 74 + 36 * punch, 13 - 9 * punch], [-35, 56 + 43 * punch, 1], 1),
        left: arm([34 - 3 * other, 76 + 34 * other, 13 - 6 * other], [35, 63 + 39 * other, 2], 1),
      },
    };
  }
  const shock = ease(t, .06, .28), grab = ease(t, .21, .53), wilt = ease(t, .46, .84);
  return {
    face: [10 - 16 * shock + 32 * wilt, 12 - 11 * grab, -8 + 16 * wilt], jaw: 5 + 25 * shock - 6 * wilt,
    body: {
      hips: [1, 48 - 8 * wilt, 0], neck: [0, 83 + 3 * shock - 13 * wilt, 5 - 6 * shock + 14 * wilt], twist: 5,
      left: arm([30 - 14 * grab, 79 + 20 * grab - 11 * wilt, 16 - 12 * grab + 15 * wilt],
        [36, 73 + 10 * grab, 5], .12 + .32 * grab, [-.35, 1, -.4], [-1, 0, 0]),
      right: arm([-34 + 18 * grab, 85 + 15 * grab - 12 * wilt, 10 - 9 * grab + 17 * wilt],
        [-35, 72 + 9 * grab, -3], .13 + .3 * grab, [.35, 1, -.4], [1, 0, 0]),
    },
  };
}

function headTrick(t: number, name: string, flight = 0): BowlerPose {
  // One continuous performance. At each cut, reuse the last mark of the
  // preceding beat, including the size of the head and both planted feet.
  const radius = 11.5;
  const stance = { legL: foot(16, 3, 14), legR: foot(-15, -10, -17) };
  const ready: Point = [13, -4, -8], collar: Point = [-1, 81, 6];
  const lean = beat(t, 0, .29, .67);
  if (name === 'puzzled') {
    // Two unequal scratches. Key the contact in the moving temple's
    // frame. The eyes widen a beat before he reaches around the jaw.
    const scratch = beat(t, .04, .18, .3) + .67 * beat(t, .27, .4, .55);
    const idea = ease(t, .47, .64), take = ease(t, .53, .93);
    const face: Point = [34 - 21 * idea, 21 - 25 * ease(t, .04, .41), 14 + 4 * scratch - 22 * idea];
    const neck: Point = [1 - 4 * lean - 2 * take, 78 - 4 * lean + 3 * idea, 6 + 5 * lean];
    const turn = aim(face);
    const center = new THREE.Vector3(0, radius * .66, 2).applyEuler(turn).add(new THREE.Vector3(...neck));
    const head = center.toArray(), jaw = 2 + 15 * idea - 14 * take;
    const right = carryHead(head, face, jaw, [-36, 69 + 5 * take, 5], 1);
    const from = new THREE.Vector3(-20.75 - 1.13 * scratch, 2.5 - 3 * scratch, 8).applyEuler(turn).add(center);
    right.wrist = from.lerp(new THREE.Vector3(...right.wrist), take).toArray();
    right.wrist[0] -= 7 * Math.sin(take * Math.PI);
    // Swing the palm through the short arc, keeping the index extended
    // until the hand has moved away from the spikes.
    const grasp = (f: Point, p: Point) => new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().lookAt(new THREE.Vector3(...f), new THREE.Vector3(), new THREE.Vector3(...p)));
    const roll = new THREE.Quaternion().setFromEuler(turn).multiply(grasp([1, .28, 0], [0, -1, .5]))
      .slerp(grasp(right.fingers!, right.palm!), take);
    right.fingers = new THREE.Vector3(0, 0, 1).applyQuaternion(roll).toArray();
    right.palm = new THREE.Vector3(0, 1, 0).applyQuaternion(roll).toArray();
    right.grip!.weight = take;
    right.curl = .42;
    right.point = 1 - take;
    return {
      head, radius, face, jaw, heat: 1 + 2.3 * idea - 1.2 * take, accent: .45,
      body: {
        ...stance, hips: [4 - 4 * take, 44, 2 * take], neck, twist: -13 + 21 * take, right,
        left: { ...arm([16 + 4 * take, 55 + 26 * take, 16 - 3 * take], [31, 64, 4],
          .29 - .02 * take, [-1 + .58 * take, -.1 + .6 * take, .2 + .54 * take], [-take, 1 - 1.17 * take, -.1 * take]),
          elbow: [31, 56 + 8 * take, 4] },
      },
    };
  }
  const offered: Point = [-18, 65, 49], look: Point = [9, -1, 5];
  if (name === 'offer') {
    // Start seated on the neck. Peel up and out to clear the shoulder
    // while the hand slides underneath, then push the face towards camera.
    const free = ease(t, .025, .27), present = ease(t, .18, .69);
    const start = new THREE.Vector3(0, radius * .66, 2).applyEuler(aim(ready)).add(new THREE.Vector3(...collar));
    const head = start.lerp(new THREE.Vector3(-19, 104, 26), free).lerp(new THREE.Vector3(...offered), present).toArray();
    const face: Point = [13 + 18 * free - 22 * present, -4 + 25 * free - 22 * present, -8 - 21 * free + 34 * present];
    const jaw = 3 + 16 * lean + 4 * present;
    const right = carryHead(head, face, jaw, [-36, 74 - 25 * present, 5 + 12 * free + 19 * present], 1 - free);
    return {
      head, face, radius, jaw, heat: 2.1, carryThrough: true,
      body: {
        ...stance, right, hips: [0, 44 - 4 * present, 2], neck: [-1 - 3 * present, 81 - 14 * present, 6 + 17 * present],
        twist: 8 + 15 * present,
        left: { ...arm([20 + 14 * present, 81 + 7 * lean - 29 * present, 13 - 19 * present], [31, 64, 4],
          .27 - .12 * free, [-.42 + .42 * present, .5 - 1.42 * present, .74 - .32 * present], [-1, -.17 - .33 * present, -.1 + .1 * present]),
          elbow: [31, 64 - 2 * present, 4 - 13 * present] },
      },
    };
  }
  // Draw the palm back without changing hands. End at the physical
  // skull's launch position, matching its orientation and open jaw.
  const pull = ease(t, 0, .68), cock = beat(t, .22, .49, .74);
  const head: Point = [offered[0] - 32 * pull, offered[1] + 41 * pull + 3 * cock, offered[2] - 36 * pull];
  const face: Point = [look[0] + 2.31 * pull, look[1] + pull, look[2] - 5 * pull];
  const jaw = 7 + 12 * pull;
  const right = carryHead(head, face, jaw, [-36 - 5 * pull, 49 + 25 * pull, 36 - 52 * pull]);
  if (flight > 0) {
    const follow = 1 - (1 - Math.min(1, flight / .42)) ** 2;
    right.wrist[0] += 8 * follow;
    right.wrist[1] -= 16 * follow;
    right.wrist[2] += 7 * follow;
    right.curl = .04;
    right.grip!.weight = 1 - ease(flight, 0, .15);
  }
  return {
    head, face, radius, jaw, heat: 2.1 + .3 * pull, accent: .36, carryThrough: true,
    body: {
      ...stance, right, hips: [-8 * pull, 40 + 4 * pull - 5 * cock, 2 + pull],
      neck: [-4 - 7 * pull, 67 + 11 * pull, 23 - 24 * pull], twist: 23 - 66 * pull,
      left: { ...arm([34 - 5 * pull, 52 + 19 * pull, -6 + 34 * pull], [31, 62, -9],
        .15 - .03 * pull, [.4 * pull, -.92 + 1.22 * pull, .42 + .58 * pull], [-1 + pull, -.5 - .5 * pull, 0]),
        elbow: [31 - 2 * pull, 62 - 6 * pull, -9 + 16 * pull] },
    },
  };
}

function lost(t: number, name: string): BowlerPose {
  const grope = beat(t, .02, .29, .62), pass = ease(t, .16, .71);
  if (name === 'fours') {
    // Search with one hand while the other palm and both knees hold.
    const pat = beat(t, .18, .36, .54), reach = ease(t, .18, .54);
    const planted = (x: number, z: number, side: number, lift: number): Arm => ({
      wrist: [x, 3.70 + 12 * lift, z], pole: [side * 30, 12 + 7 * lift, 7],
      fingers: [side * .2, -.204, 1], palm: [-side * .068, -1, -.2], curl: .03 + .41 * lift, support: 1 - lift,
    });
    return { body: {
      hips: [4 - 4 * pass, 22, -14], neck: [5 - 13 * pass, 26 - 6 * grope, 20], twist: 8 - 16 * pass,
      left: planted(19, 29, 1, 0),
      right: planted(-8 - 20 * reach, 27 + 8 * pat, -1, pat),
      legL: { ...foot(12, -33, 9, onToe(60), 60), knee: [11, 2, -12] },
      legR: { ...foot(-14, -38, -6, onToe(62), 62), knee: [-12, 2, -16] },
    } };
  }
  if (name === 'blind') return { body: {
    hips: [-6 + 12 * pass, 41 - 6 * grope, -4 + 16 * pass], neck: [-4 + 13 * pass, 74 - 4 * grope, 5 + 22 * pass], twist: 26 - 41 * pass,
    left: arm([19 + 13 * grope, 67 + 10 * pass, 34 + 22 * pass], [29, 56, 18 + 14 * pass], .12 + .31 * grope, [.24, .4, 1], down),
    right: arm([-11 - 19 * pass, 78 - 19 * pass, 47 - 9 * pass], [-27, 69, 19], .19 + .37 * pass, [-.32, .46, 1], down),
    legL: foot(9, -13 + 38 * ease(t, .1, .6), 18, 4.2 + 13 * grope, 38 * grope), legR: foot(-10, 6, -16),
  } };
  // The bowler becomes the tenth pin. Hold the narrow stance for a beat
  // before the joints separate. The fragments then disappear into the heap.
  const end = name === 'apart', burst = end ? THREE.MathUtils.clamp((t - .39) / .6, 0, 1) : 0;
  const find = end ? 1 : ease(t, .02, .4), shrug = end ? 0 : beat(t, .27, .49, .78);
  const clutch = (s: number) => arm([s * (21 - 9 * find), 62 + 20 * find + 3 * shrug, 9 - 6 * find],
    [s * 32, 59 + 8 * find, -2], .43 + .14 * shrug, [-s, .21, -.3], [0, 0, -1]);
  return {
    scatter: burst, carryThrough: end,
    body: {
      hips: [0, 43 - 7 * grope, 0], neck: [0, 81 - 9 * grope + 5 * shrug, 2], twist: 0,
      left: clutch(1), right: clutch(-1), legL: foot(6, 0, 4), legR: foot(-6, 0, -4),
    },
  };
}

export function bowlerClip(name: string, time: number, flight?: number): BowlerPose {
  switch (name) {
    case 'the break': case 'window 2': case 'palm outside': return {};
    case 'towers': return {
      shadow: true, body: {
        hips: [0, 71 - 6 * ease(time, .05, .64), -6], neck: [0, 108, -2], twist: 0,
        left: arm([39, 88, 0], [23, 95, 0], .2), right: arm([-39, 88, 0], [-23, 95, 0], .2),
        legL: foot(21, -5, 12, 4.2, 0, 0, [31, 31, 4]), legR: foot(-21, -5, -12, 4.2, 0, 0, [-31, 31, 4]),
      },
    };
    case 'eye': return {
      head: [0, -2 + 4 * ease(time, .05, .69), 0], radius: 17.8,
      face: [6 - 12 * ease(time, .05, .67), 2, -7], heat: 2.4,
    };
    case 'setter': return pin(time);
    case 'waits': case 'arm back': return windup(time, name === 'waits');
    // The runner may pause on the edge of the trigger. Keep the grip
    // closed until the boulder has actually left, then catch the beat.
    case 'let go': return bowl(Math.min(time, flight ?? time), false);
    case 'it lands': return bowl(time, true);
    case 'finish': case 'english': case 'strike': return balance(time, name);
    case 'astride': case 'overhead': case 'one eye': case 'upside down': return rack(time, name, flight);
    case 'bends down': case 'palm': case 'ear': case 'turned': return portrait(time, name);
    case 'lid': case 'fist': return house(time, name);
    case 'stride 1': return stride(Math.min(time, (flight ?? time) * 1.4), 1);
    case 'stride 2': case 'stride 3': case 'stride 4': return stride(time, Number(name.slice(-1)));
    case 'slap': case 'his hand': case 'howl': return wall(time, name);
    case 'rim': case 'two stones': case 'cheers': case 'spare': return tower(time, name);
    case 'puzzled': case 'offer': case 'his arm': return headTrick(time, name, flight);
    case 'fours': case 'blind': case 'like a pin': case 'apart': return lost(time, name);
    default: throw new Error('Unknown bowler shot ' + name);
  }
}

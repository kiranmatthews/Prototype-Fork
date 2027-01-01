import * as THREE from 'three';
import { sampleScalarKeys } from '../animation/sampling';
import type { ScalarKeyframe } from '../animation/types';
import type { LukePose } from './lukeActing';

/** Time to the first slip and between hands on the knockout, in seconds.
 * The finger pads leave each corner as the stage loses its support. */
export const DROP_SLIP = .55, DROP_LETGO = .1;

// Times are seconds either side of contact. Preserve velocity through a
// passing pose, but arrive at a hold or a reversal with zero velocity.
// In particular, a hold on the skin must never overshoot into the skull.
export function stroke(...points: [number, number][]): (time: number) => number {
  const keys: ScalarKeyframe[] = points.map(([time,value],i) => {
    const l = points[i-1], r = points[i+1];
    const a = l ? (value-l[1])/(time-l[0]) : 0;
    const b = r ? (r[1]-value)/(r[0]-time) : 0;
    const speed = a*b > 0 ? 2*a*b/(a+b) : 0;
    return { id: String(i), time, value, interpolation: 'cubic', inTangent: speed, outTangent: speed };
  });
  return t => sampleScalarKeys(keys,t)!;
}

const ease = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;

/** Ease in, hold, then release. Times are in the same units as the stroke. */
export const pulse = (t: number, start: number, on: number, off: number, end: number) =>
  ease(t,start,on)*(1-ease(t,off,end));

// The palm packs the cheek, then carries the jaw sideways. Maximum head
// turn falls between the end of contact and the weight arriving at the
// shoulders. The chin continues past the turn on both changes of direction.
const pressure = stroke([-.056,0],[0,.76],[.041,1],[.069,.97],[.134,.24],[.172,0]);
const turn = stroke([-.133,0],[-.026,.061],[0,.101],[.064,.652],[.149,1],[.226,.927],
  [.369,.478],[.534,.148],[.657,-.105],[.779,.036],[1.021,0]);
const rock = stroke([-.101,0],[0,.017],[.087,.81],[.184,1],[.263,.865],[.479,-.324],
  [.61,-.282],[.794,.088],[1.084,0]);
const nod = stroke([-.237,0],[-.054,.064],[.021,.062],[.158,-.149],[.28,-.113],
  [.458,.132],[.604,.063],[.703,-.047],[.827,.036],[1.048,0]);
const body = stroke([-.43,0],[-.182,-.27],[.018,-.111],[.135,.578],[.242,1],[.365,.867],
  [.598,-.16],[.717,-.094],[.895,.049],[1.122,0]);
const hinge = stroke([-.5,.061],[-.443,.127],[-.378,.084],[-.213,.183],[-.128,.236],[-.031,.079],[.02,.048],
  [.081,.113],[.134,.283],[.209,.446],[.286,.42],[.404,.239],[.524,.296],[.674,.102]);
const drag = stroke([-.02,0],[.056,-.65],[.096,-.597],[.197,.953],[.293,.54],
  [.417,-.57],[.557,-.179],[.684,.204],[.877,0]);
const flesh = stroke([-.037,0],[.049,-1],[.092,-.876],[.181,.805],[.287,-.304],
  [.424,.137],[.563,0]);
const follow = stroke([0,0],[.098,1],[.151,.833],[.279,-.601],[.443,.265],
  [.562,.179],[.683,-.22],[.78,.086],[.947,0]);

// Catch the hand out of the corner of one eye. The struck lid closes
// first and is the last to open. The eyes find the board before he turns.
const sting = stroke([-.5,0],[-.468,.776],[-.434,1],[-.371,.307],[-.31,0]);
const brace = stroke([-.5,0],[-.481,.398],[-.442,.841],[-.308,.991],[-.163,.706],[-.112,.738],[-.027,1],[.037,1],[.147,0]);
const farLid = stroke([-.07,0],[.009,1],[.08,1],[.182,0],[.577,0],[.639,.73],[.698,0]);
const nearLid = stroke([-.092,0],[-.009,1],[.129,1],[.241,.092],[.31,0],
  [.594,0],[.657,1],[.748,0]);
const arch = stroke([.103,0],[.217,.939],[.279,.741],[.366,1],[.421,.843],[.517,-.112],[.64,0]);
const cross = stroke([.09,.388],[.246,.46],[.337,.417],[.449,-.121],[.53,-.079],[.653,0]);
const swim = stroke([.082,-.218],[.278,.196],[.445,.055],[.552,-.067],[.668,-.123],[.759,0]);

// The same hand can be hit several times in a row. The second pass
// glances off the brow. At a round break the heel catches him lower,
// with a much stronger upward kick on the last one before the throw.
const rollUnder = stroke([-.207,0],[-.132,-.36],[-.051,.176],[.018,.496],[.095,1],
  [.158,.947],[.247,.16],[.39,-.387],[.58,.12],[.781,0]);
const recoilJaw = stroke([-.096,0],[.023,.186],[.103,1],[.211,.844],[.299,.343],
  [.422,-.176],[.58,.042],[.83,0]);
const eyeTest = stroke([.134,0],[.203,.58],[.27,.803],[.318,.777],[.429,0],[.55,0],
  [.63,.21],[.701,0]);

// A returned projectile drives the muzzle straight back instead of
// rolling across one cheek. The catch on the last exchange is a much
// shorter bite, with no injury, just before Luke spits it out again.
const jolt = stroke([-.064,0],[0,.154],[.081,.896],[.151,1],[.259,.796],
  [.451,-.294],[.57,-.169],[.72,.103],[.981,0]);
const bite = stroke([-.273,.61],[-.13,.638],[-.042,.514],[.041,.207],[.077,.215],
  [.203,.545],[.316,.409],[.465,.177],[.634,.349]);

/** Channels shared by the rig and its fitted skin. All are evaluated
 * from the display clock, including scrubs, pauses and checkpoint cuts. */
export class LukeRecoil {
  /** Signed cheek pressure, lip travel, loose hair, frontal compression. */
  readonly tissue = new THREE.Vector4();
  /** Left and right lid closure, unequal gaze, control of the idle blink. */
  readonly lids = new THREE.Vector4();
  /** Separate eyebrow arches. The unstruck brow lifts first. */
  readonly brows = new THREE.Vector2();
  /** Pitch, yaw and roll in the local space of the upper spine and neck. */
  readonly chest = new THREE.Vector3();
  readonly neck = new THREE.Vector3();
  /** Regain eye contact first, then turn the head towards the rider. */
  focus = 0;
  pursuit = 0;
  shoulder = 0;
  bite = 0;
  jawWeight = 0;
  chin = 0;
  /** Signed palm placement from a high graze (-1) to a low blow (+1). */
  heel = 0;
  /** The blast runs through the arms a few frames after the muzzle. */
  blast = 0;
  blastAge = 0;
  /** Seconds from the bite that returns the last shot to the rider. */
  catchTime = -10;

  sample(pose: LukePose, age: number, reply: number, catchShot: boolean): void {
    const t = pose.slap;
    this.tissue.set(0,0,0,0);
    this.lids.set(0,0,0,0);
    this.brows.set(0,0);
    this.chest.set(0,0,0);
    this.neck.set(0,0,0);
    this.focus = this.pursuit = this.shoulder = this.bite = this.jawWeight = this.chin = 0;
    this.heel = this.blast = this.blastAge = 0;
    this.catchTime = catchShot ? reply : -10;
    pose.dizzy.set(0,0,0);
    if (t >= -.5 && t < 1.464) this.cheek(pose,t);
    else if (reply > -.41) {
      // Choose the side and force from where the meter will land.
      // The approach and the first frame of hit-stop share a pose.
      this.mouth(pose,reply,catchShot,catchShot ? pose.hp : pose.hp-1/3);
    } else if (pose.hp < 1 && age < 1.13) this.mouth(pose,Math.max(0,age),false,pose.hp);
  }

  private cheek(pose: LukePose, t: number): void {
    const side = pose.hand === 'l' ? 1 : -1;
    const left = pose.hand === 'l';
    // Use the same take on either side of the meter change.
    const remaining = pose.hp - (t < 0 ? 1 : 0);
    const heel = this.heel = remaining === 1 ? 1 : remaining === 6 || remaining === 3 ? .596 :
      remaining === 7 || remaining === 4 ? -.748 : 0;
    const under = Math.max(0,heel);
    const glance = Math.max(0,-heel);
    const arc = recoilJaw(t)*heel;
    const spring = rollUnder(t)*heel;
    const heavy = remaining === 6 || remaining === 3 || remaining === 1;
    const amount = heavy ? 1.13 : remaining % 2 ? .94 : 1;
    const lead = ease(t,-.474,-.267)*(1-ease(t,-.149,.038));
    const flinch = sting(t);
    const press = pressure(t), sweep = turn(t), tilt = rock(t), carry = body(t);
    const daze = ease(t,.118,.215)*(1-ease(t,.596,.741));
    const sign = side*amount;
    // Open the far eye first to look past his fingers. On the last
    // hit he tries to open the sore one, winces and tries again.
    const blink = eyeTest(t);
    const near = Math.max(nearLid(t)+.486*flinch,under*blink);
    const far = farLid(t+.024*under*pulse(t,.067,.143,.192,.291))+.229*flinch;
    this.lids.set(left ? near : far,left ? far : near,sign*daze,ease(t,-.5,-.459)*(1-ease(t,.74,.959)));
    // The far brow releases before the dazed pupils drift apart.
    // Keep the struck brow dragging, then sharpen both on refocus.
    const surprise = pulse(t,.107,.22,.316,.451);
    const good = arch(t)+.549*surprise+.169*blink*under;
    const stunned = .455*arch(t-.068)+.179*pulse(t,.223,.307,.371,.476)-.446*blink*heel;
    this.brows.set(left ? stunned : good,left ? good : stunned);
    this.tissue.set(side*press,sign*flesh(t)*(1+.211*under),sign*follow(t)*(1+.184*heel),0);
    // A glancing hit tips the head down. Let the shoulders carry
    // through that nod instead of turning back with him.
    const roll = .092*sign*carry+side*arc*(heel < 0 ? .019 : .047);
    this.chest.set(-.056*carry-.058*heel*body(t-.047),-.099*sign*carry,roll);
    this.neck.set(-.051*tilt-.039*spring,-.093*sign*sweep,.063*sign*tilt+.058*side*arc);
    this.shoulder = side*(.82*lead-.96*press+.81*carry-.274*flinch+.465*spring);
    pose.pitch += amount*nod(t)-.067*lead+.066*flinch-.119*spring;
    pose.yaw += side*(.102*lead+.035*flinch-.091*glance*tilt)-.452*sign*sweep;
    pose.roll += .182*sign*tilt-side*(.068*lead+.052*flinch-.183*arc);
    pose.shoulders += .39*lead-.42*press+.192*carry;

    const chase = pose.recovery === 'free' ? 1 : .62;
    this.focus = ease(t,.347,.488)*(1-ease(t,1.064,1.464));
    this.pursuit = chase*ease(t,.572,.857)*(1-ease(t,.939,1.341));
    // Keep the teeth together while the heel is taking the load.
    // The mouth swings open only as the palm peels off the cheek.
    this.bite = hinge(t)+(heavy ? .091 : 0)*daze+.082*arc*ease(t,.073,.155);
    this.jawWeight = ease(t,-.5,-.434)*(1-ease(t,.35,.725));
    this.chin = sign*drag(t)+.42*side*arc;
    pose.face.z = Math.max(pose.face.z,.955*press);
    pose.face.x = Math.max(pose.face.x,brace(t));
    pose.dizzy.set(daze,cross(t),swim(t));
  }

  private mouth(pose: LukePose, t: number, catchShot: boolean, remaining: number): void {
    const final = remaining < 1e-6;
    const side = remaining > .5 ? 1 : -1;
    const power = catchShot ? .46 : final ? 1.17 : 1;
    const time = catchShot ? Math.max(t,1.93*t) : t;
    this.blast = power;
    this.blastAge = time;
    const thrust = power*jolt(time), rear = power*body(time)*ease(time,-.327,-.07);
    const crush = pressure(time);
    const wind = ease(t,-.38,-.096)*(1-ease(t,0,.085));
    const fade = 1-ease(time,.728,1.021);
    const weight = ease(t,-.4,-.212)*fade;
    const stun = catchShot || final ? 0 : ease(t,.089,.228)*(1-ease(t,.346,.507));
    const squeeze = nearLid(Math.min(time,.308)), other = farLid(Math.min(time,.324));
    this.lids.set(side > 0 ? squeeze : other,side > 0 ? other : squeeze,side*stun,weight);
    this.brows.set((side < 0 ? .758 : .211)*stun,(side > 0 ? .758 : .211)*stun);
    this.tissue.set(0,.38*side*flesh(time),side*.61*power*follow(time),crush);
    this.chest.set(-.087*rear,side*.025*rear,-side*.048*rear);
    this.neck.set(-.092*thrust,.045*side*thrust,-.041*side*thrust);
    pose.pitch += .078*wind-.231*thrust;
    pose.roll -= side*.096*thrust;
    pose.yaw += .104*side*thrust;
    pose.shoulders += .48*wind+.79*rear;
    pose.face.z = Math.max(pose.face.z,.837*crush);
    pose.face.x = Math.max(pose.face.x,squeeze);
    pose.dizzy.set(stun,cross(t),swim(t));
    if (!catchShot && !final) {
      this.focus = ease(t,.319,.492)*(1-ease(t,.692,1.084));
      this.pursuit = .61*ease(t,.473,.694)*(1-ease(t,.747,1.061));
    }
    this.chin = .37*side*drag(time)*power;
    this.bite = catchShot ? mix(.612,.054,ease(t,-.21,0)) : bite(time);
    this.jawWeight = weight*(1-ease(time,catchShot ? 0 : .273,catchShot ? .252 : .657));
  }
}

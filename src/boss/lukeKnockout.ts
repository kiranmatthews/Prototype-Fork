import * as THREE from 'three';
import type { LukePose } from './lukeActing';
import { SPLASH_AT } from './lukeLagoon';
import { DROP_LETGO, DROP_SLIP, pulse, stroke } from './lukeRecoil';
import { blendHandShape, HAND_SHAPES, type Side } from './titanRig';
import type { HandIntent } from './titanEncounter';

const ease = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;

// The free hand falls behind his head for an instant. His other hand
// makes one last attempt to catch him. The fingers trail each reversal.
const clampHead = stroke([1.117,0],[1.602,1],[1.714,.861],[1.827,.982],[2.365,0]);
const spread = stroke([1.968,0],[2.431,1],[2.748,.76],[3.117,1.11],[3.47,.893],
  [3.739,1.177],[4.387,.982],[4.799,.412]);
const lift = stroke([2.013,0],[2.291,-2.71],[2.606,4.276],[2.923,1.68],[3.266,-1.368],
  [3.784,5.117],[4.136,3.7],[4.511,-4.918],[4.95,-6.427]);
const roll = stroke([2.161,0],[2.697,.755],[3.208,1],[3.911,.367],[4.547,.713]);
const reach = stroke([2.031,0],[2.726,.66],[3.424,1],[3.936,.644],[4.671,.337]);
const uncoil = stroke([1.973,0],[2.261,.263],[2.705,1],[2.994,.681],
  [3.322,.821],[3.792,1],[4.03,.75],[4.19,.643],[4.573,.355]);

// His bruised side is slow to react. That hand slides down from his
// temple, takes one blind grab at the air, and comes away empty.
const scrabble = stroke([2.384,0],[2.793,.273],[3.109,.953],[3.273,.974],
  [3.442,.681],[3.772,.138],[4.094,0]);
const miss = stroke([2.716,0],[3.092,.192],[3.423,1],[3.551,.852],[3.956,.064],[4.117,0]);
const wheel = stroke([2.256,0],[2.626,-.136],[3.052,.604],[3.476,1],
  [3.952,-.133],[4.176,-.221],[4.576,.162],[4.891,0]);
const wilt = stroke([2.178,0],[2.571,-3.692],[2.894,-1.157],[3.216,1.45],
  [3.764,-5.328],[4.178,-6.735],[4.568,-1.232],[4.956,0]);

/** The two wrists are on the stage clock until they release. Keep
 * the same spring, elbow and finger controls through the entire fall. */
export function reel(hand: HandIntent, side: Side, head: THREE.Vector3, time: number, dropping: boolean): void {
  const k = side === 'l' ? 1 : -1;
  if (dropping && time < DROP_SLIP + (side === 'l' ? 0 : DROP_LETGO)) return;
  const lead = side === 'l';
  const delay = lead ? 0 : .136 + .241*ease(time,2.196,3.213);
  const t = time-delay*(1-ease(time,3.746,4.797));
  const hurry = pulse(t,.668,1.046,1.38,1.795);
  const clamp = clampHead(t+(lead ? .157 : -.036)*hurry);
  const fan = spread(t), turn = roll(t);
  const sink = ease(time,SPLASH_AT+.106,SPLASH_AT+1.02);
  const release = ease(t,2.17,3.08);
  const grab = lead ? 0 : scrabble(time);
  const drop = lead ? wheel(time) : 0;
  const fist = lead ? 0 : miss(time);
  const up = lift(t) + (lead ? -7.16*drop : wilt(time)-7.21*pulse(time,2.292,2.689,2.827,3.089));
  // Tuck his wrists as he passes the overhang. One palm stays high.
  // The other opens back out just before he goes under so the tongue
  // and the airborne skater read between the two hands.
  const tuck = pulse(time,3.457,3.932,4.492,5.092);
  const fold = tuck*(lead ? .313 : 1-.724*ease(time,4.067,4.594));
  const trail = lead ? 0 : pulse(t,.571,.862,1.103,1.505);
  hand.stage = false;
  hand.pin = false;
  hand.follow = mix(2.2,1.93,release)+.291*grab;
  hand.fingerFollow = mix(4,2.94,release)+.93*fist;
  hand.damping = .65;
  // Lead with his left elbow. By the time the other thumb pulls
  // away from the falling stone, the first hand is over his eye.
  hand.at.set(
    head.x+k*(15.4-9.9*clamp+5.49*fan-1.642*sink-5.714*grab+1.89*drop+1.372*trail-4.946*fold),
    head.y-4.8+3.3*clamp+up+.8*Math.sin(time*5+k)*(1-release)-7.21*sink-5.657*trail+1.781*k*hurry-1.941*fold,
    head.z+6+5.17*reach(t)-1.91*fan-4.31*sink+8.76*grab-4.22*drop+2.636*trail+3.21*fold,
  );
  hand.aim.set(k*(-.16-.54*clamp+.532*fan-.582*grab+.524*drop-.218*trail-.496*fold),
    .85-.35*clamp-.732*turn-.938*sink-.305*drop+.19*grab+.136*fold,
    -.4+1.37*turn+.193*trail-.362*drop).normalize();
  hand.dorsal.set(k*(.3+.544*turn+.65*grab),-.919*turn+.61*grab-.686*drop,1-1.084*turn-.37*sink-.514*grab+.293*drop).normalize();
  // Get one palm round early while the other still shows its
  // knuckles. As the tongue drops, avoid two edge-on silhouettes.
  const twist = lead ? .389*pulse(time,2.396,2.759,3.469,3.981) :
    .927*pulse(time,2.384,2.747,3.056,3.47);
  hand.dorsal.applyAxisAngle(hand.aim,twist);
  const open = uncoil(t)+.481*(lead ? hurry : -trail);
  const shape = blendHandShape(hand.shape,HAND_SHAPES.claw,HAND_SHAPES.open,open);
  if (fist) blendHandShape(shape,shape,HAND_SHAPES.fist,.835*fist);
  // The little finger closes first, the index hooks the air a beat
  // late. Keep some bend in the outer fingers on the upswing.
  const hook = lead ? .19*pulse(t,2.869,3.251,3.431,3.773) : .225*trail;
  shape.curl.index[1] -= .356*fist+.198*trail;
  shape.curl.index[2] -= .184*fist;
  shape.curl.pinky[0] += hook+.096*fist;
  shape.curl.pinky[1] += hook+.123*fist;
  shape.curl.ring[1] += hook*.736;
  shape.spread += .08*hurry-.197*trail-.087*fold;
  shape.curl.pinky[0] += .281*fold;
  shape.curl.ring[0] += .135*fold;
}

// Stagger towards the hand that comes loose first. The hips miss
// the second step and the head keeps tipping after the chest checks.
const sway = stroke([.247,0],[.627,.71],[1.112,-.405],[1.389,-.313],[1.764,.34],
  [2.15,-.87],[2.621,.81],[3.306,-.61],[3.859,.479],[4.19,.287],[4.47,-.56],
  [4.876,.32],[5.532,-.23],[6.21,.108],[7.242,0]);
const slump = stroke([.268,0],[.577,.576],[.916,-.47],[1.194,-.31],[1.511,.31],
  [1.732,-.142],[1.98,.617],[2.265,1],[2.661,-1],[2.857,-.91],
  [3.378,.339],[3.932,-.44],[4.291,.821],[4.47,-.715],[4.786,.185],
  [5.051,-.201],[5.572,.181],[6.36,-.063],[7.069,.034],[7.734,0]);
const howl = stroke([.453,.518],[.587,.466],[.989,.812],[1.287,.761],
  [1.442,.632],[1.7,.879],[1.86,.793],[2.219,.216],[2.552,.853],[2.744,.712],[3.146,.574],
  [3.694,.731],[4.214,.664],[4.383,.276],[4.675,.603],[4.981,.499],[5.468,.57],
  [5.98,.523],[6.617,.541],[7.714,.522]);

// He nearly gulps the howl back down when the heat passes. The jaw
// catches, springs wide again, then rattles twice under the hands.
const gulp = stroke([.71,0],[.861,.051],[.969,-.039],[1.119,-.277],[1.27,.071],
  [1.391,-.092],[1.489,.036],[1.583,-.079],[1.704,.016],[1.933,0]);
const shudder = stroke([.682,0],[.859,-.175],[.97,.166],[1.076,.427],[1.232,-.136],
  [1.371,.228],[1.529,-.201],[1.683,.071],[1.814,0]);

// He tries to focus while the final shot is still lighting his mouth.
// The exertion closes his eyes a beat before his hands cover them.
// Save the crosses and the loose tongue for the reveal on the way out.
const swim = stroke([.167,.021],[.329,.384],[.493,.215],[.721,-.181],
  [.878,-.116],[1.132,.312],[1.369,.033],[1.664,.021],[2.139,-.122]);
const tilt = stroke([.17,0],[.389,-.169],[.583,.223],[.794,.163],[1.013,-.246],
  [1.207,-.176],[1.38,.126],[1.823,.156],[2.128,-.14]);
const thaw = stroke([.26,0],[.646,.091],[.905,.844],[1.029,.126],[1.12,.107],
  [1.35,.978],[1.54,.874],[1.701,1],[1.856,.659],[2.08,.972],[2.253,.087],[2.496,0]);
const loll = stroke([2.219,0],[2.323,.146],[2.469,.917],[2.552,1.047],[2.671,.963],
  [2.814,1.018],[2.987,1]);
const tongueDrop = stroke([2.234,.62],[2.423,.972],[2.627,-.687],[2.818,.337],[3.149,-.123],[3.376,0]);

function stun(p: LukePose, t: number): void {
  const { recoil: r, gesture: g } = p;
  g.crosses = ease(t,2.185,2.47);
  g.loll = loll(t);
  const drift = pulse(t,.166,.338,2.244,2.516);
  if (!drift) return;
  const squeeze = pulse(t,1.164,1.493,1.908,2.293);
  const brow = pulse(t,.18,.421,.691,.866);
  p.dizzy.set(drift,swim(t),tilt(t));
  r.lids.x = mix(r.lids.x,thaw(t),drift);
  r.lids.y = mix(r.lids.y,thaw(t-.068),drift);
  r.lids.z = mix(r.lids.z,.726*Math.sin(12.16*t-.74),drift);
  r.lids.w = mix(r.lids.w,1,drift);
  r.brows.x += .701*brow-.483*squeeze;
  r.brows.y += .354*brow-.538*squeeze+.52*pulse(t,.847,1.022,1.048,1.269);
  p.face.x += (.526*squeeze+.227*thaw(t))*drift;
  g.eyes.z += .138*brow;
  g.pressure += .576*squeeze;
}

/** Let the final hit carry through to the splash, and lose the last
 * of the recoil over two smaller ripples. */
export function topple(p: LukePose, t: number): void {
  const { recoil: r, gesture: g } = p;
  const side = sway(t), behind = sway(t-.133);
  const bow = slump(t), drag = slump(t-.119);
  const squeeze = clampHead(t);
  const bob = ease(t,SPLASH_AT+.28,SPLASH_AT+1.73);
  stun(p,t);
  const slack = ease(t,1.856,2.625);
  g.steady = .936*ease(t,.337,1.369);
  g.shift += .512*side;
  g.arch += .443*bow;
  r.chest.x += .165*bow;
  r.chest.z -= .199*side;
  r.chest.y -= .087*behind;
  r.shoulder += .96*side;
  r.neck.x += .109*(drag-bow);
  p.shoulders += .561*bow+.538*squeeze;
  p.pitch += .184*drag-.109*bow+.107*bob;
  p.yaw += .203*behind;
  p.roll -= .294*slack-.105*side-.11*behind+.136*bob;
  p.flare += .177*squeeze;
  r.chin += .655*(behind-side)+.412*side;
  const voice = ease(t,.437,.753);
  const swallow = gulp(t);
  r.bite = mix(r.bite,howl(t)+swallow,voice);
  r.chin += shudder(t);
  r.neck.x -= .19*swallow;
  p.pitch += .276*gulp(t-.056);
  g.pressure -= .671*swallow;
  r.jawWeight = mix(r.jawWeight,1,voice);
  r.brows.x += .313*slack+.317*drag;
  r.brows.y += .202*slack-.291*behind;
  // The diadem knocks against the brow before the crest and tongue
  // catch up. Keep some weight in the blade as the last swell dies.
  const delayed = slump(t-.243), swing = sway(t-.301);
  r.tissue.z += .636*(behind-side);
  g.hair.set(.791*(behind-side),.901*(drag-bow),-.561*drag+.375*bow);
  // The free end trails the splash, hangs low over the chin,
  // then slowly takes the sideways cant of his floating head.
  g.tip.set(.487*(delayed-drag)-.258*delayed-.754*bob+tongueDrop(t),
    .783*(swing-behind)-.176*side+.287*bob);
}

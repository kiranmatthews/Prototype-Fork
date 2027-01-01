import * as THREE from 'three';
import { pulse, stroke } from './lukeRecoil';
import { LukeLifting } from './lukeLifting';
import type { LukePose } from './lukeActing';
import type { Side } from './titanRig';
import type { LukeMove } from './titanEncounter';

const ease = THREE.MathUtils.smoothstep;

// He sees the board first, hooks one eyebrow, then hauls himself
// up between his arms. The head leads the bellow on both accents.
const rise = stroke([.89,0],[1.348,-.48],[1.793,.72],[2.173,1],[2.448,.723],
  [2.82,.936],[3.05,.471],[3.359,-.192],[3.6,0]);
const chin = stroke([.96,0],[1.396,.118],[1.646,-.036],[1.927,.038],[2.257,-.104],
  [2.517,.094],[2.852,-.143],[3.036,-.065],[3.316,.127],[3.474,.083],[3.6,0]);
const challenge = stroke([1.06,0],[1.47,-.104],[1.8,-.052],[2.208,.054],
  [2.563,.103],[2.971,-.043],[3.314,-.075],[3.6,0]);
const shout = stroke([1.415,0],[1.634,.032],[1.852,.237],[2.222,.76],[2.373,.676],
  [2.467,.57],[2.68,.911],[2.822,.845],[2.973,.774],[3.186,.357],[3.46,0]);

// The scapula starts the downswing. His chin holds high until
// just before the fingers land. The crest is the last thing to stop.
const cock = stroke([-.822,0],[-.592,.187],[-.376,.907],[-.284,1],[-.191,.942],
  [-.11,.463],[-.041,0]);
// He continues to draw his fist clear as the next move begins.
const liftOut = stroke([.035,0],[.087,.148],[.209,1.117],[.338,1.582],[.574,1.524],
  [.682,1.397],[.828,.74],[.946,.109],[1.058,0]);
const lift = stroke([-1.3,0],[-.779,.334],[-.452,.674],[-.271,1],[-.147,.836],
  [-.034,.214],[.093,-.937],[.272,.176],[.484,-.119],[.78,0]);
const drive = stroke([-1.131,0],[-.684,-.323],[-.271,-.673],[-.193,-.527],[-.012,.593],
  [.107,1],[.256,.506],[.41,.661],[.704,.176],[1.055,0]);
const nod = stroke([-.693,0],[-.243,-.524],[-.083,-.304],[.079,1],[.228,-.42],
  [.392,.38],[.56,.016],[.892,0]);
const crest = stroke([-.359,0],[-.14,.19],[-.042,.551],[.061,.744],[.176,-1],
  [.307,.409],[.467,-.173],[.613,0]);

const tug = stroke([1.669,0],[1.958,-.237],[2.198,.8],[2.265,.914],[2.441,-.252],[2.684,.112],[3.012,0]);

// Chin and wrist pull in opposite directions through the wipe. A little
// double take follows the strand as it stretches and breaks.
const sniff = stroke([-1.465,0],[-1.242,.61],[-1.144,1],[-1.032,.214],[-.936,.698],
  [-.819,.31],[-.713,-.441],[-.572,-.285],[-.431,.31],[-.192,0]);
const drag = stroke([-1.29,0],[-.952,.282],[-.749,.339],[-.563,.17],[-.39,-.722],
  [-.278,-.961],[-.171,-.657],[-.009,.346],[.089,.077],[.34,0]);
const follow = stroke([-.318,0],[-.198,-.247],[-.037,1],[.191,.761],[.419,-.151],[.624,.059],[.781,0]);
const twitch = stroke([-.154,0],[-.047,.463],[.059,1],[.14,-.229],[.226,.059],[.322,0]);

// The first intake catches in his nose. He gets further back on
// the second one. The chin changes direction first, then the ribs.
const breathe = stroke([-1.426,0],[-1.317,-.111],[-1.014,.79],[-.927,.831],[-.684,.135],
  [-.561,.216],[-.339,.891],[-.179,1],[-.127,.939],[-.054,.608],[.1,-.286],
  [.184,-.249],[.346,.256],[.439,.213],[.557,-.043],[.794,.201],[1.097,0]);
const bluff = stroke([-1.398,0],[-1.075,.16],[-.84,.67],[-.539,-.48],[-.181,-.67],
  [.07,.334],[.273,.116],[.599,-.253],[.883,.486],[1.057,0]);
const gasp = stroke([-1.472,.16],[-1.24,.059],[-.994,.467],[-.848,.38],[-.698,.134],
  [-.527,.278],[-.311,.643],[-.239,.724],[-.094,.246],[-.042,.084],
  [.087,.45],[.204,.793],[.318,.69],[.493,.323],[.573,.261],[.651,.325],[.877,.131],[1.06,.116]);
const whip = stroke([-.361,0],[-.151,-.22],[-.036,-.077],[.048,.631],[.113,.897],
  [.23,-.637],[.339,.353],[.465,-.14],[.607,.04],[.723,0]);

// In the growl take the first breath is coarse and low. He turns
// the open bite into the louder vowel, just under a second into the cry.
const swell = stroke([.037,0],[.144,.117],[.273,-.564],[.397,.561],[.491,.299],
  [.551,.381],[.653,1],[.708,.868],[.777,.619],[.913,-.293],[.996,0]);
const bellow = stroke([.189,.107],[.251,.068],[.303,.097],[.39,.516],[.434,.486],
  [.507,.358],[.552,.584],[.631,.9],[.666,.836],[.703,.882],[.757,.743],
  [.807,.636],[.878,.301],[.959,.12]);
const throwChin = stroke([.023,0],[.21,-.683],[.317,-.579],[.425,.373],
  [.556,.492],[.645,-.415],[.746,-.367],[.906,.213],[1,0]);

const sweepBack = stroke([.027,0],[.097,-.036],[.217,.169],[.385,.842],[.548,1],
  [.728,.914],[.979,.464],[1.173,.054],[1.267,0]);

// Long arcs carry across the syllables. He folds forward for a look
// through the good eye, then pitches back on the second take.
const heave = stroke([-.139,0],[.096,-.285],[.391,1],[.613,.84],[.803,.124],
  [1.027,.409],[1.513,-.112],[1.856,.181],[2.621,0],[5.35,0]);
const check = stroke([-.688,0],[-.402,-.231],[-.094,1],[.086,.93],[.269,-.321],
  [.454,-.973],[.729,-.47],[1.014,-.084],[1.332,.395],[1.553,.056],[1.919,-.287],[2.677,0]);
const sway = stroke([0,0],[.172,.087],[.568,.792],[.994,.491],[1.722,-.746],
  [2.318,-.28],[2.764,.618],[3.422,.873],[4.092,-.403],[4.716,-.727],[5.276,0]);

/** Small poses between the large actions. These are absolute samples,
 * never springs advanced by a draw call. The stage, hit volumes and
 * planted wrists stay on the fixed simulation. */
export class LukeGestures {
  readonly lifting = new LukeLifting();
  /** Opening, left/right difference, iris contraction, eyelid closure. */
  readonly eyes = new THREE.Vector4(0,0,0,0);
  /** Sideways drag, lift and forward swing of the hair tips. */
  readonly hair = new THREE.Vector3();
  /** Reveal the X eyes and the tongue after his hands part. */
  crosses = 0;
  loll = 0;
  /** Lift and lateral swing of the free tongue on the knockout. */
  readonly tip = new THREE.Vector2();
  readonly glance = new THREE.Vector3();
  track = 0;
  /** Break the skater's pull on the neck to play a pose in chest space. */
  steady = 0;
  /** Rise and lean back from the waist while the wrists stay planted. */
  arch = 0;
  shift = 0;
  /** Air held in the cheeks, negative on an intake. */
  pressure = 0;
  fist = 0;
  unfurl = 0;
  readonly mark = new THREE.Vector2();
  flickTime = 10;
  flickWeight = 0;
  flickFollow = -1;

  sample(p: LukePose, m: LukeMove, time: number, laughAge: number, sneeze: number, small: boolean): void {
    this.eyes.set(0,0,0,0);
    this.hair.set(0,0,0);
    this.tip.set(0,0);
    this.crosses = this.loll = 0;
    this.glance.set(0,0,0);
    this.track = this.steady = this.arch = this.shift = this.pressure = 0;
    this.fist = 0;
    this.unfurl = 0;
    this.flickWeight = 0;
    this.flickFollow = -1;
    const alive = (1-ease(laughAge,0,.215))*(1-ease(p.damage.w,0,1));
    const free = alive*(1-pulse(p.slap,-.5,-.416,.601,1.153));
    const t = time-m.windup;
    const rubbing = pulse(p.wipe,-1.459,-1.162,p.lastDrop+.271,p.lastDrop+.764);
    const snort = pulse(sneeze,small ? -.78 : -1.361,-.482,.284,.711);
    const clear = free*(1-rubbing)*(1-snort);
    // Two different closures. Suppress idle blinks across a sight
    // line change, and give the hit and the laugh their own lids.
    const cycle = p.time % 8.35;
    this.eyes.w = clear*(pulse(cycle,1.72,1.786,1.83,1.946)+pulse(cycle,6.857,6.935,6.977,7.113));
    this.lifting.sample(p,m,time,free);
    if (m.kind === 'intro') this.entrance(p,time);
    if (m.kind === 'fury') this.fury(p,time/m.windup,clear);
    const breath = pulse(sneeze,small ? -.802 : -1.448,small ? -.51 : -1.218,
      small ? .226 : .847,small ? .395 : 1.104);
    if (breath > 0) this.sneeze(p,sneeze,small,breath*free*ease(time,0,.194));
    if (m.kind === 'volley') {
      const sent = m.extra ? p.recoil.catchTime : t;
      this.followShot(p,m,sent,free);
    }
    if (rubbing > 0) this.wipe(p,p.wipe,rubbing*free);
    if (m.kind === 'hammer' || m.kind === 'grab' || m.kind === 'punch') {
      const strike = m.kind === 'hammer' ? .16 : m.kind === 'grab' ? .2 : .18;
      const fade = m.beat === 3 ? 1-ease(time-m.since,0,.235) : 1;
      this.strike(p,t-strike,m,fade*clear*ease(time,0,.398));
    } else if (m.kind === 'toss' && m.caught !== undefined) {
      // The body stays loaded after an early stomp. Release into
      // the cheek strike without cutting off the previous pose.
      const fade = m.beat === 6 ? 1-ease(time-m.since,0,.235) : 1;
      this.strike(p,t-m.caught-.16,m,fade*clear*ease(time-m.caught,0,.356));
    } else if (m.kind === 'brood') this.watch(p,m,time,clear);
    else if (m.kind === 'ready') this.challenge(p,time,clear);
  }

  private fury(p: LukePose, t: number, weight: number): void {
    const { recoil } = p;
    const shock = pulse(t,.207,.311,.325,.406)*weight;
    const draw = weight*pulse(t,.078,.235,.309,.522);
    const speak = weight*pulse(t,.168,.286,.861,.979);
    const lean = swell(t)*weight;
    const tail = swell(t-.041)*weight*(1-ease(t,.897,1));
    const tilt = throwChin(t)*weight;
    const drive = pulse(t,.489,.612,.715,.91)*weight;
    recoil.chest.x -= .124*tail;
    recoil.chest.y += .135*tilt;
    recoil.chest.z += .092*tilt;
    recoil.neck.x += .074*(tail-lean);
    recoil.shoulder += .919*tilt;
    recoil.chin += .521*tilt;
    recoil.bite = bellow(t);
    recoil.jawWeight = speak;
    p.shoulders += .721*lean+.362*draw;
    p.pitch += .126*draw+.075*lean-.082*drive;
    p.yaw += .157*tilt;
    p.roll += .176*tilt+.068*(lean-tail);
    p.flare += .313*shock+.296*drive;
    this.pressure = .343*shock-.163*drive;
    this.eyes.x += .117*drive-.076*draw;
    this.eyes.y -= .108*tilt;
    this.eyes.z += .149*shock+.091*drive;
    this.eyes.w = Math.max(this.eyes.w*(1-speak),.61*shock);
    this.track = weight*pulse(t,.051,.14,.221,.376);
    recoil.brows.x += .276*drive-.139*draw;
    recoil.brows.y -= .202*tilt;
    this.hair.x += .964*(throwChin(t-.053)*weight-tilt)*(1-ease(t,.914,1));
    this.hair.y += .72*(tail-lean);
    this.hair.z += .379*lean+.369*(lean-tail);
  }

  private sneeze(p: LukePose, t: number, small: boolean, weight: number): void {
    const { recoil } = p;
    const hit = pulse(t,-.082,.082,.128,.318)*weight;
    const scrunch = pulse(t,-.331,-.061,.069,.277)*weight;
    const lift = breathe(t)*weight;
    const tail = whip(t)*weight;
    const cross = bluff(t)*weight;
    const delay = breathe(t-.092)*weight;
    const side = small ? (p.hp < 1 && p.hp > .4 ? -1 : 1) : 1;
    const strength = small ? .59 : 1;
    const h = lift*strength, ribs = delay*strength;
    recoil.chest.x -= .139*ribs;
    recoil.chest.z += .076*cross*strength;
    recoil.chest.y += .054*ribs*side;
    recoil.shoulder += .247*cross*strength;
    recoil.neck.x -= .072*h;
    p.pitch -= (small ? -.071 : .229)*h;
    p.pitch += .031*hit;
    p.yaw += .111*cross*strength;
    p.roll -= .166*cross*strength;
    p.shoulders += .783*ribs;
    recoil.chin += .41*cross*strength-.173*hit*side;
    if (!small) {
      this.arch += .312*ribs;
      recoil.bite = gasp(t);
      recoil.jawWeight = weight;
    }
    const first = pulse(t,-1.36,-1.086,-.907,-.643)*weight;
    const gaspIn = pulse(t,-.718,-.467,-.241,-.104)*weight;
    const peek = pulse(t,.215,.391,.519,.893)*weight;
    this.glance.set(.161*cross,-.264+.148*h,Math.max(first,gaspIn));
    // The good eye springs open first when the hitch catches. The
    // swollen one pinches shut a few frames before the blow.
    const promise = Math.max(first,gaspIn);
    p.face.z *= 1-.864*promise;
    this.track = (small ? 0 : .962)*peek;
    this.eyes.x += .318*first+.421*gaspIn+.137*peek;
    this.eyes.y += .098*first+.164*peek;
    this.eyes.z += .197*gaspIn+.16*first;
    recoil.brows.y += .544*first+.548*gaspIn-.123*scrunch;
    recoil.brows.x += .426*first+.967*gaspIn-.241*scrunch+.345*peek;
    p.flare += .209*first+.231*gaspIn+.227*scrunch-.371*tail;
    this.pressure = .92*scrunch-.414*tail-.324*first-.217*gaspIn;
    this.hair.x += .81*(bluff(t-.104)-bluff(t))*weight*strength;
    this.hair.y += (.87*tail+.349*hit)*strength;
    this.hair.z += (-.713*tail+.761*(ribs-h))*strength;
  }

  /** The force of a sneeze carries him off the line of the shot.
   * His eyes stay on it while the face settles, leaving a clean
   * read on the rising glob before a spin brings it back. */
  private followShot(p: LukePose, m: LukeMove, t: number, weight: number): void {
    const speed = m.extra ? 1.773 : 1.05/m.windup;
    const u = t*speed;
    if (u <= 0 || u >= 1.27) return;
    const side = m.x < 0 ? 1 : -1;
    const pull = sweepBack(u)*weight;
    const lean = side*pull;
    const { recoil } = p;
    this.shift = 1.326*lean;
    this.arch += .594*pull;
    this.steady = .453*pull;
    recoil.chest.z -= .183*lean;
    recoil.chest.y += .157*lean;
    recoil.neck.x += .076*pull;
    recoil.neck.z += .108*lean;
    recoil.shoulder -= .633*lean;
    p.roll += .113*lean;
    p.pitch += .102*pull;
    p.yaw += .044*lean;
    p.shoulders += .173*pull;
    recoil.brows.x += .378*pull;
    this.hair.x += .679*side*weight*(sweepBack(u-.097)-sweepBack(u))*(1-ease(u,1.104,1.267));
  }

  private wipe(p: LukePose, t: number, weight: number): void {
    const { recoil } = p;
    const sniffle = sniff(t)*weight;
    const rub = drag(t)*weight;
    const look = follow(t)*weight;
    const drop = twitch(t-p.lastDrop)*weight;
    const arch = pulse(t,-1.412,-.917,-.212,.36)*weight;
    this.steady = pulse(t,-1.379,-.954,-.198,.466)*weight;
    this.arch = arch;
    recoil.chest.x -= .278*arch+.049*sniffle-.068*look;
    recoil.neck.x -= .084*arch;
    recoil.chest.y += .075*rub+.068*look;
    recoil.chest.z -= .116*rub+.074*look;
    recoil.shoulder += .313*rub-.137*look;
    p.shoulders += .617*sniffle+.461*arch+.34*look;
    p.pitch += .427*arch-.061*sniffle+.071*rub+.068*drop;
    p.yaw += .138*rub+.172*look;
    p.roll += .121*rub-.061*sniffle-.095*look;
    p.flare += .368*sniffle-.211*rub;
    p.gape = Math.max(p.gape,.225*sniffle,.262*look+.096*drop);
    recoil.chin += .317*rub;
    const sniffUp = pulse(t,-1.44,-1.174,-.985,-.698)*weight;
    this.glance.set(.424,.07,.817*sniffUp);
    this.eyes.x += .193*sniffUp+.214*look;
    this.eyes.y -= .142*sniffUp-.087*look;
    this.eyes.z += .176*look;
    recoil.brows.y += .507*sniffUp+.329*look;
    recoil.brows.x -= .254*look+.153*drop;
    this.hair.x += (drag(t-.127)-drag(t))*.617*weight;
    this.hair.y += .24*sniffle-.314*look;
    this.hair.z += .521*(sniff(t-.081)-sniff(t))*weight+.317*look;
  }

  /** Drive the jaw from the recorded vowel. The ribcage and then the
   * shoulders answer it. In the gap between calls the smile holds while
   * the neck dips close to the lens. */
  gloat(p: LukePose, t: number, breath: number, cackle: boolean,
    mouth: number, chest: number, lag: number): void {
    const laugh = p.face.y, { recoil } = p;
    const lean = (check(breath)-heave(t)) * laugh;
    const side = sway(t)*laugh;
    const spring = (mouth-lag)*laugh;
    const peek = p.peek;
    const gasp = pulse(breath,-.091,.101,.18,.353);
    recoil.chest.x += .115*lean-.059*chest*laugh+.066*spring;
    recoil.chest.y += .104*side;
    recoil.chest.z += .072*side;
    recoil.neck.x += .073*lean-.041*spring;
    recoil.neck.z += .057*peek;
    recoil.shoulder += .528*side-.177*spring;
    p.shoulders += (.135+.719*lag+.363*chest)*laugh+.373*gasp+.338*lean;
    p.pitch += .082*lean-.061*laugh-.099*mouth*laugh+.067*peek;
    p.yaw += .154*side-.184*peek;
    p.roll += .106*side-.094*peek-.041*spring;
    p.gape = Math.max(p.gape, laugh*(.064+(cackle ? .604 : .511)*mouth+.136*chest));
    recoil.chin += .378*side+.29*spring;
    p.flare += .283*gasp+.157*chest*laugh;
    recoil.brows.x += .456*peek+.193*spring;
    recoil.brows.y += .143*chest*laugh-.157*peek;
    this.eyes.x += .182*peek;
    this.eyes.z -= .08*peek;
    this.hair.x += .44*(sway(t-.135)-sway(t))*laugh;
    this.hair.y += .438*spring-.324*gasp;
    this.hair.z += .727*spring-.179*lean;
  }

  /** Sight along the finger. Hold the narrow eye until the thumb
   * releases, then watch the space the skater escapes into. */
  flick(p: LukePose, t: number, elapsed: number, aiming: boolean): void {
    const peel = p.recovery === 'flick' && p.slap < .8;
    const enter = aiming ? ease(elapsed,peel ? .091 : 0,peel ? .268 : .184) : 1;
    this.flickWeight = enter*(1-ease(t,1.084,1.271));
    this.flickTime = t;
    const effort = (1-p.face.y)*enter*ease(p.slap,.542,.942);
    const sizeUp = effort*pulse(t,-1.836,-1.223,-1.137,-.528);
    const cock = effort*pulse(t,-1.427,-.95,-.876,-.61);
    const squint = effort*pulse(t,-.72,-.319,-.079,.043);
    p.yaw += .081*sizeUp;
    p.roll += .106*sizeUp;
    p.pitch += .081*sizeUp-.121*cock;
    p.shoulders += .394*cock;
    p.recoil.brows.x += .412*sizeUp;
    p.recoil.chest.z += .077*cock;
    p.recoil.chest.y -= .088*sizeUp;
    this.hair.x += .263*(cock-sizeUp);
    this.track = .885*sizeUp;
    const push = effort*pulse(t,-.162,.074,.093,.339);
    const miss = effort*pulse(t,.199,.403,.461,.811);
    p.roll += .126*squint-.09*push-.067*miss;
    p.pitch += -.104*squint+.083*push;
    const lean = effort*pulse(t,-.489,-.131,.634,.994);
    const stretch = ease(-this.mark.x,4.51,7.96)*lean;
    p.recoil.chest.x -= .088*lean+.193*stretch;
    p.recoil.chest.z += .117*stretch;
    p.pitch += .074*lean+.027*stretch;
    p.recoil.chest.z += .076*squint-.093*push;
    p.recoil.shoulder += -.47*squint+.861*push;
    p.recoil.neck.x -= .073*push;
    this.eyes.x += .132*miss;
    this.eyes.y += .073*miss;
    this.eyes.z += .193*miss;
    this.eyes.w *= 1-Math.max(squint,push,miss);
    if (miss > 0) this.track = .964*miss;
    if (squint > 0) p.recoil.lids.set(.697,.006,0,squint);
    p.recoil.brows.y += .24*squint;
    p.recoil.brows.x += .499*miss;
    this.hair.x -= .581*push;
    this.hair.z += .316*miss;
  }

  liftFist(t: number, side: Side): void {
    const s = side === 'l' ? 1 : -1;
    this.fist = s*liftOut(t);
    this.unfurl = pulse(t,.127,.372,.65,1.055);
  }

  private entrance(p: LukePose, t: number): void {
    const { recoil } = p;
    const show = pulse(t,.96,1.33,3.376,3.6);
    const notice = pulse(t,1.28,1.491,1.689,1.929);
    const inhale = pulse(t,1.36,1.624,1.714,1.901);
    const glare = pulse(t,2.887,3.226,3.396,3.6);
    const turn = challenge(t);
    this.eyes.w *= 1-show;
    this.eyes.x += .162*notice-.077*glare;
    this.eyes.y -= .106*notice;
    this.eyes.z += .14*notice+.072*inhale;
    this.track = .91*pulse(t,1.246,1.48,1.778,2.028)+.983*pulse(t,2.877,3.075,3.444,3.6);
    recoil.brows.y += .64*notice+.137*glare;
    recoil.brows.x -= .146*notice;
    recoil.chest.set(-.079*rise(t),.349*turn,-.261*turn);
    recoil.neck.x = -.057*rise(t-.059)*show;
    recoil.shoulder = turn*3.95;
    p.shoulders += .586*inhale+.539*rise(t);
    p.pitch += chin(t);
    p.roll += turn;
    p.yaw += .784*turn;
    p.gape = Math.max(p.gape,shout(t));
    p.face.x = Math.max(p.face.x,.719*glare,.31*inhale);
    p.flare += .292*inhale+.217*glare;
    this.hair.set(3.82*(challenge(t-.136)-turn),.72*crest(t-2.599)-.41*inhale,
      2.41*(chin(t-.126)-chin(t))).multiplyScalar(show);
  }

  /** He sizes the rider up, draws breath and barks on a restart. */
  private challenge(p: LukePose, t: number, weight: number): void {
    const side = p.hp <= 3 ? -1 : 1;
    const set = pulse(t,0,.306,.33,.569)*weight;
    const lunge = pulse(t,.351,.568,.712,1.337)*weight;
    const turn = side*(set-.71*lunge);
    p.shoulders += .481*set;
    p.flare += .387*set;
    p.pitch -= .056*set-.089*lunge;
    p.roll += .123*turn;
    p.recoil.chest.x += .117*lunge-.071*set;
    p.recoil.chest.z += .087*turn;
    p.recoil.brows.x += .487*set;
    p.recoil.shoulder += .462*turn;
    this.track = pulse(t,0,.179,1.076,1.469)*weight;
    this.eyes.z += .154*lunge;
    this.hair.z += .547*(lunge-set);
  }

  /** Keep the rider in sight as the slime lands. Take the loss
   * of the last one on the inhale of the ensuing snarl. */
  private watch(p: LukePose, m: LukeMove, time: number, weight: number): void {
    const side = m.x === 0 ? 1 : -1;
    const end = m.beat === 2 ? time-m.since : -1;
    const t = time-1.43;
    const hold = ease(t,0,.61)*weight*(1-ease(end,0,.369));
    const lean = pulse(t,.379,1.097,1.448,2.564);
    const shift = .681*Math.sin(1.73*t)+.293*Math.sin(3.691*t);
    const hunch = hold*(.36*shift+.6*lean);
    const glance = hold*side*shift;
    const stop = side < 0 ? weight : 0;
    const double = pulse(end,.047,.213,.27,.436)*stop;
    const shout = pulse(end,.238,.493,.747,1.333)*stop;
    const drag = pulse(end,.317,.654,.868,1.389)*stop;
    p.pitch += .033*hunch+.083*double-.106*shout;
    p.yaw += .056*glance-.102*double+.089*shout;
    p.roll += .127*glance-.173*double+.109*shout;
    p.shoulders += .197*hunch+.661*drag;
    p.flare += .137*hold+.216*double;
    p.face.x = Math.max(p.face.x,.903*shout);
    p.recoil.chest.x += .063*hunch-.107*drag;
    p.recoil.chest.z += .046*glance+.065*double-.081*drag;
    p.recoil.shoulder += .266*glance-.434*double+.389*drag;
    p.recoil.brows.x += .276*glance+.374*double;
    p.recoil.brows.y -= .176*glance+.234*shout;
    this.eyes.x += .058*hunch+.141*double;
    this.eyes.y += .102*glance;
    this.eyes.z += .1*double;
    this.track = .743*hold;
    this.hair.x += .47*(double-shout);
    this.hair.z += .58*(shout-drag);
  }

  /** Eyes dart after the tumbling slime. The near brow follows a
   * beat later. A stomp draws a shorter, downward look. */
  swatted(p: LukePose, t: number, x: number, vx: number): void {
    const weight = (1-p.face.y)*(1-pulse(p.wipe,-1.73,-1.463,p.lastDrop+.126,p.lastDrop+.578));
    const start = pulse(t,.022,.103,.188,.413)*weight;
    const tip = pulse(t,.062,.192,.296,.627)*weight;
    const side = Math.sign(vx || x);
    const tilt = side*tip;
    const look = pulse(t,.07,.145,.261,.437)*weight;
    this.track *= 1-pulse(t,0,.07,.437,.575);
    if (look > 0) {
      this.glance.set(THREE.MathUtils.clamp(.036*(x+vx*t),-.434,.434),vx ? -.316+.487*t : -.432,.964*look);
    }
    this.eyes.x += .226*start;
    this.eyes.y -= .101*side*start;
    this.eyes.z += .157*tip;
    this.eyes.w *= 1-start;
    p.roll -= .117*tilt;
    p.yaw += .116*tilt;
    p.pitch += (vx ? -.123 : .072)*tip;
    p.gape = Math.max(p.gape,.322*tip);
    p.recoil.chin -= .413*tilt;
    p.recoil.brows.x += (side > 0 ? .512 : .231)*tip;
    p.recoil.brows.y += (side > 0 ? .231 : .487)*tip;
    this.hair.z += .582*(start-tip);
  }

  /** Looks from the trapped palm to the board and tests his weight
   * against it. Only the shoulder comes up. The actual hand is pinned. */
  private stuck(p: LukePose, t: number, side: number, weight: number): void {
    const pull = weight*tug(t);
    const eye = weight*pulse(t,1.249,1.804,2.392,2.774);
    const test = weight*pulse(t,2.744,3.173,3.472,4.253);
    const second = weight*pulse(t,3.649,3.881,3.993,4.319);
    const rider = weight*pulse(t,2.653,2.934,4.073,4.514);
    const { recoil } = p;
    p.shoulders += .441*pull;
    p.roll += side*(.074*eye+.107*pull-.093*test);
    p.yaw += side*(.139*eye-.157*test);
    p.pitch += .082*eye-.077*pull+.042*test-.114*second;
    p.gape = Math.max(p.gape,.17*eye+.179*pull,.243*second);
    p.flare += .171*eye+.232*second;
    p.face.x = Math.max(p.face.x,.76*eye,.812*test);
    this.track = Math.max(this.track,.938*rider);
    this.eyes.x += .119*test+.146*second;
    this.eyes.y += side*(.114*eye-.084*test);
    this.eyes.w = Math.max(this.eyes.w,weight*pulse(t,2.116,2.228,2.274,2.393));
    recoil.chest.x -= .061*pull;
    recoil.chest.z += side*(.074*pull-.051*eye+.056*test);
    recoil.chest.y += side*(.095*eye-.076*test);
    recoil.shoulder += side*(.886*pull-.209*test);
    recoil.chin += .313*side*(eye-pull-.75*test);
    recoil.brows.x += .412*test+.163*second;
    this.hair.z += .447*(pull-weight*tug(t-.094));
  }

  private strike(p: LukePose, t: number, m: LukeMove, weight: number): void {
    const side = m.side === 'l' ? 1 : -1;
    const fist = m.kind === 'punch';
    const load = lift(t)*weight, hit = drive(t)*weight, lag = nod(t)*weight;
    const press = weight*pulse(t,-.152,.097,fist ? 1.132 : .48,fist ? 1.613 : .96);
    const aim = weight*pulse(t,-.948,-.56,-.237,-.059);
    const scan = weight*pulse(t,.247,.52,fist ? 1.58 : 1.92,fist ? 1.916 : 2.254);
    const wide = fist ? side*weight*cock(t) : 0;
    this.fist = wide;
    p.recoil.shoulder += side*(.82*load+.37*hit-.26*press);
    p.recoil.chest.z += .079*wide-side*(.073*hit+.042*press);
    p.recoil.chest.y -= side*.104*hit;
    p.recoil.chest.x += .086*hit;
    p.recoil.neck.x += .056*lag;
    p.shoulders += .33*load;
    p.pitch += .094*lag-.05*hit;
    p.roll += .052*wide+side*(.065*load-.072*lag);
    p.yaw += side*(.077*hit-.064*scan);
    const effort = weight*pulse(t,-.678,-.313,.107,.35);
    p.face.x = Math.max(p.face.x,.67*aim,.93*press,.59*scan,(fist ? .942 : .764)*effort);
    p.gape = Math.max(p.gape,.146*press,.136*effort);
    p.flare += .196*press;
    this.hair.set(side*(.54*lag-.312*hit),crest(t)*weight,.408*lag);
    this.track = .922*scan;
    this.eyes.x += .109*scan-.106*aim;
    this.eyes.y -= .137*side*aim;
    this.eyes.w *= 1-Math.max(aim,press,scan);
    p.recoil.brows.x += .257*scan-.18*side*aim;
    p.recoil.brows.y += .146*scan+.18*side*aim;
    if (!fist && t > 1.236) this.stuck(p,t,side,weight);
  }
}

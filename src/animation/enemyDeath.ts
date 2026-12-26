import {Euler, Quaternion} from 'three';
import type {EnemyImpact,FatalHit} from '../enemies/deaths';
import {throughKeys} from '../vertRunUp';
import {arm, leg, pose, trunk, type Pose} from './vertRunUp';
import {characterElasticityAmplitudes,ELASTIC_LENGTH_CONTROLS} from './elasticity';
import type {PoseBuffer,QuaternionTuple,Vec3Tuple} from './types';

/**
 * Finite performances on the existing rider. All turns pivot around hips,
 * never the ground origin. Limbs are independent and the side of the strike
 * chooses the leading shoulder and foot. Local +Z is forward, +X is left.
 * Times below are seconds on the fatal clock, before the 1.35 s pose hold.
 */
type Leg = [hip:number, knee:number, ankle:number, out:number];
type Arm = [swing:number, spread:number, elbow:number, wrist:number, twist?:number];
type Spine = [pitch:number,bend:number,chest:number,neck:number,head:number,
  roll?:number,yaw?:number,look?:number,tilt?:number];
interface Drawing {
  joints: Pose;
  /** Pelvis height above the soles (rig units), then lateral and forward offset. */
  y:number;
  x:number;
  z:number;
  strain:number;
}

const feet:Leg=[-.11,.2,-.09,.15], stamp:Leg=[-.98,1.63,-.65,.32],
  plant:Leg=[-.33,.56,-.23,.17], kick:Leg=[-1.48,.22,.15,.32], heel:Leg=[.21,1.46,.34,.19],
  fold:Leg=[-1.72,2.06,-.13,.46], loose:Leg=[-.27,.43,.31,.42], straight:Leg=[.02,.1,.22,.22];
const rest:Arm=[.09,.29,.31,.13], reach:Arm=[-1.5,.41,.22,.27], high:Arm=[-2.93,.42,.26,.22],
  guard:Arm=[-.88,.44,1.93,-.36,.48], sweep:Arm=[-.25,1.44,.22,.26], drag:Arm=[.73,.64,.61,-.33],
  floppy:Arm=[.41,1.13,.46,.51], back:Arm=[.66,.32,.15,-.29];
function draw(y:number, spine:Spine, near:Leg, far:Leg, a:Arm,b:Arm,
              strain=0,x=0,z=0):Drawing {
  const joints=pose(trunk(...spine),leg('Left',...near),leg('Right',...far),arm('Left',...a),arm('Right',...b));
  joints.hips=joints.root;
  joints.root=[0,0,0];
  joints.torsoRoot=[0,0,0];
  return {joints,x,y,z,strain};
}

// The two hands have different jobs even when both feet leave the ground.
const neutral=draw(.71,[0,.04,-.04,0,0],feet,feet,rest,rest);
const compress=draw(.40,[.05,.34,.26,.13,.17],stamp,[-.84,1.47,-.62,.38],drag,[-.27,.78,1.22,.24],-1,0,-.03);
const crunch=draw(.29,[.27,.43,.34,.22,.26,.13,-.2],fold,stamp,guard,[-1.07,.21,1.55,.22,.46],-1.14);
const recoil=draw(.77,[-.17,-.21,-.18,-.21,-.26,.13,-.21],plant,feet,sweep,drag,.52,-.04,-.12);
const fling=draw(1.09,[-.42,-.18,-.2,-.14,-.27,-.19,.34],[-.73,.41,.23,.68],heel,high,[-1.72,1.44,.41,.53],1.05,0,-.19);
const star=draw(1.19,[-.1,-.14,-.12,-.21,-.17],[-.17,.12,.31,.96],[.07,.16,.33,.96],[-.11,1.97,.15,.48],[.35,1.97,.21,.34],1.12);
const foldUp=draw(1.07,[-.49,.41,.43,.28,.31,.12,.41],fold,[-1.96,2.3,-.27,.46],[-.61,.45,1.32,-.41,.74],guard,-.88,.04,-.23);
const shield=draw(.50,[-.18,.17,.36,.18,.29,.27,-.55,.64,-.18],plant,stamp,guard,[-1.74,.62,1.31,-.49,.44],-.77,-.09,-.09);
const stagger=draw(.62,[.14,.17,.1,-.14,-.17,.22,.32,-.45],heel,plant,reach,drag,-.23,-.14,.07);
const tipped=draw(.58,[.59,.22,.11,-.29,-.19,-.1,.29],heel,[-.17,1.14,-.07,.45],[-2.01,.54,.42,.16],reach,.43,-.04,.23);
const feetUp=draw(.82,[-.86,.12,.19,.17,.21,.08,-.25],kick,[-1.18,.33,.17,.43],reach,floppy,.69,-.09,-.21);
const windmill=draw(.64,[-.47,.13,-.05,-.08,.08,.26,-.51],kick,plant,high,[.97,1.32,.23,-.32],.47,-.17,-.1);
const twist=draw(.78,[-.21,.06,.24,.08,-.12,.34,1.17,-.89,-.3],[-.72,.43,.09,.43],heel,drag,reach,.5,-.15);
const clutch=draw(.49,[.16,.33,.25,.25,.12,.33,-.64,.59,.18],stamp,plant,[-.53,.15,1.48,.15,1.2],[-.82,.19,1.58,.11,1.29],-.86,-.08);
const chin=draw(.89,[-.23,-.19,-.16,-.26,-.38,.24,-.89,.68,.34],heel,loose,[.58,.31,.66,.34],[-.13,1.15,.2,.48],1,-.1,-.17);
const split=draw(.75,[-.21,-.03,.27,.19,.25],[-1.38,.18,-.04,1.15],[-.73,.16,.42,1.31],sweep,[-.08,1.79,.49,.61],.73);
const shock=draw(.79,[-.18,-.09,-.11,-.21,-.25,-.11],feet,straight,[-2.67,.86,.14,.73],[-2.47,.95,.2,.66],.87);
const holdHead=draw(.55,[.16,.25,.12,.18,.21],stamp,plant,[-1.93,.66,1.67,-.27,.91],[-2.16,.49,1.42,-.24,.98],-.72);
const wince=draw(.62,[.09,.27,.12,.25,.19,.36,.16,.31],plant,[-.63,1.19,-.4,.19],guard,[-.29,.82,1.05,.27],-.65,-.08);
const chilled=draw(.63,[.09,.24,.15,.19,.32,.08],plant,plant,[-.93,.28,1.72,.08,1.1],[-.81,.28,1.86,.17,1.1],-.55);
const heelUp=draw(.71,[.05,.1,.27,.24,.34,.26,.28,.5],[-1.42,1.82,.39,.5],feet,[-.48,.26,.45,.08,.4],sweep,-.35,-.05);
const ankle=draw(.61,[.17,.42,.31,.31,.33,.18,.17,.31],[-1.56,2.14,.11,.32],plant,[-.62,.31,.35,.14],[-.55,.29,.47,.13,.84],-.72,-.12);
const brace=draw(.41,[.21,.09,.22,.21,-.03,.09],stamp,stamp,[-1.84,.51,.55,-.39],[-1.53,.66,.76,-.48],-.83);
const splay=draw(.21,[-.31,.12,.29,.17,.24,.12],[-1.18,.42,.03,.59],[-1.25,.22,.13,.56],back,[.73,.29,.24,-.29],-.9,0,-.2);
const scull=draw(.98,[-.28,.17,.04,.08,-.25,.18,.16],heel,kick,[-2.26,.68,.67,.23],sweep,.63);
const gulp=draw(.94,[.02,.24,.24,.09,.27,-.12,-.23],fold,loose,[.04,1.6,.55,.27],[-2.13,.51,.52,-.42],-.65);

// Rest poses keep a small asymmetry after the last bounce. They make no
// assumptions about skull size. Player seats the visible surface on support.
const flat=draw(.17,[-1.5,-.04,.05,.05,.12],straight,loose,floppy,[-.08,1.38,.5,.15],0,0,-.38);
const faceDown=draw(.18,[1.49,.02,-.07,-.09,.02,.04,0,.98],loose,straight,[-2.47,.72,.77,.13],[-1.86,.93,.96,-.16],0,0,.46);
const curl=draw(.24,[-.18,.34,.43,.22,.36,1.5,-.18],fold,[-1.15,1.57,.11,.18],guard,[-1.35,.23,1.1,-.12],0,-.27);
const side=draw(.2,[-.04,.11,.19,.03,.25,1.46,.14],[-.76,.84,.17,.22],straight,[-2.53,.24,.35,-.19],[-1.03,.33,.46,.22],0,-.44);
const flop=draw(.14,[-1.37,.07,.1,.07,.03,.31],[-.17,.38,.38,.61],[-.68,1.18,.45,.75],sweep,[-2.23,.34,.25,.4],0,-.1,-.39);
const sit=draw(.19,[-.13,.31,.44,.33,.37,.11],[-1.36,.23,.11,.56],[-1.46,.11,.14,.57],[.23,.36,.43,.1],[.11,.44,.49,.26],0,0,-.25);
const bowed=draw(.21,[.72,.34,.28,.19,.16,.08],[-1.54,2.4,.43,.26],[-1.36,2.3,.38,.19],[-.48,.52,.41,.12],[-.51,.52,.67,.19],0,0,.15);
const deck=draw(.13,[1.54,0,0,-.05,-.06,.02,.04,-.88],straight,straight,[-.14,1.49,.14,.06],[.04,1.46,.21,.06],0,0,.31);
const rise=draw(.38,[-1.29,.11,.31,.14,.15,.15],[-.92,.51,.26,.54],loose,sweep,[-1.25,1.12,.53,.48],.39,0,-.32);
const catchAir=draw(.38,[1.28,.06,.13,-.22,-.14,.21,.1,.42],heel,loose,[-1.13,.47,.93,-.28],[-.97,.55,1.28,-.32],.29,0,.38);
const land=draw(.12,[-1.58,-.07,.03,.14,.08],[-.43,.28,.17,.5],[-.3,.48,.52,.41],floppy,sweep,-.93,0,-.35);
const trip=draw(.15,[1.56,.11,.16,.09,.11,.14,.05,.65],heel,straight,[-1.35,.74,1.19,-.29],[-1.48,.75,.97,-.23],-.86,0,.38);
const roll=draw(.17,[-.24,.26,.16,.26,.25,1.26,.19],[-1.26,1.9,.19,.33],[-.66,.88,.24,.37],guard,sweep,-.78,-.38);
const bent=draw(.36,[-.29,.38,.28,.31,.14,.31],fold,kick,[-.69,.63,.41,.28],back,.43,-.16,-.26);
const square=draw(.73,[-.04,-.08,-.05,-.06,-.14],straight,straight,[-.18,.24,.14,.18],[-.18,.24,.14,.18],.48);
const cartwheel=draw(.84,[-.26,.11,-.12,.1,.31,1.1,.16],[-.79,.21,.05,.89],[.21,.22,.06,.48],[-1.48,1.12,.21,.38],[-.27,1.94,.28,.41],.75,-.21);
const thrown=draw(1.4,[-.92,-.12,-.18,-.12,-.16,.14,-.14],loose,[-.94,1.12,.05,.63],[-2.67,.36,.22,.49],high,1.17,0,-.44);

function adjust(d:Drawing, fields:Partial<Omit<Drawing,'joints'>>, joints:Pose={}):Drawing {
  return {...d,...fields,joints:{...d.joints,...joints}};
}
type Beat=[at:number,drawing:Drawing];
type Strip=readonly Beat[];
const jolt=adjust(chilled,{y:.75,strain:.61},{hips:[-.04,.12,-.11],head:[-.36,-.24,.3]});
const secondKick=adjust(heelUp,{y:.83,strain:.66},{hipLeft:[.18,0,.26],kneeLeft:[1.44,0,0],hipRight:[-1.44,0,-.47],head:[.39,-.42,.24]});
const skid=adjust(splay,{z:-.36,strain:.37},{hipRight:[-.93,.14,-.96],spine:[-.21,0,0],head:[-.31,.16,.08]});
const recoilLow=adjust(recoil,{y:.57,strain:-.45},{hipLeft:[-.84,0,.29],kneeLeft:[1.51,0,0]});
const handsOut=adjust(star,{y:.88,strain:.64},{hipLeft:[.12,0,.31],hipRight:[-.08,0,-.28],head:[-.12,.42,-.12]});
const thumb=adjust(sit,{y:.27,strain:.23},{head:[.03,.68,.26],shoulderLeft:[-.72,.35,.77],elbowLeft:[-1.26,0,0]});

// Each line is a complete, timed piece of acting. The held poses and
// delayed second beats differentiate attacks even without colour or sound.
const strips:Record<FatalHit,Strip>={
  grunt: [[.09,heelUp],[.24,ankle],[.37,heelUp],[.52,windmill],[.71,splay],[.83,thumb],[1.07,sit]],
  spiker: [[.07,compress],[.19,star],[.31,secondKick],[.43,heelUp],[.56,split],[.78,land],[.89,rise],[1.14,flop]],
  turtle: [[.13,stagger],[.32,tipped],[.46,brace],[.61,trip],[.72,catchAir],[.93,faceDown]],
  charger: [[.08,crunch],[.2,chin],[.43,thrown],[.53,adjust(thrown,{y:1.32,z:-.56})],[.68,feetUp],[.84,land],[.95,rise],[1.17,flat]],
  hopper: [[.09,wince],[.21,windmill],[.34,split],[.5,feetUp],[.65,splay],[.78,skid],[1.04,flop]],
  floater: [[.12,shield],[.23,twist],[.42,cartwheel],[.59,roll],[.7,bent],[.96,side]],
  sentry: [[.07,guardHot()],[.24,adjust(guardHot(),{strain:.49},{wristLeft:[.69,.23,0]})],[.35,wince],[.51,clutch],[.7,splay],[.96,bowed]],
  spinner: [[.1,twist],[.32,handsOut],[.47,stagger],[.63,tipped],[.77,trip],[.86,catchAir],[1.04,deck]],
  moa: [[.09,shield],[.25,chin],[.47,recoilLow],[.6,compress],[.77,splay],[1.05,flop]],
  carrier: [[.1,brace],[.27,adjust(brace,{y:.58,strain:.49},{shoulderLeft:[-2.33,.12,.42],shoulderRight:[-2.21,-.06,-.5]})],
    [.42,crunch],[.59,splay],[.72,bent],[.95,sit]],
  leaper: [[.08,compress],[.18,shock],[.37,fling],[.54,cartwheel],[.73,roll],[.88,bent],[1.12,side]],
  snapper: [[.09,shield],[.26,recoil],[.39,clutch],[.58,windmill],[.76,splay],[.88,skid],[1.04,sit]],
  ironback: [[.07,heelUp],[.23,ankle],[.4,clutch],[.51,brace],[.69,trip],[.84,catchAir],[1.07,bowed]],
  burrower: [[.09,secondKick],[.19,heelUp],[.32,secondKick],[.45,split],[.63,splay],[.76,bent],[1.09,sit]],
  hunter: [[.11,wince],[.26,twist],[.42,stagger],[.62,roll],[.77,bent],[1.02,curl]],
  mortar: [[.11,clutch],[.27,shield],[.38,recoilLow],[.56,feetUp],[.72,land],[.82,rise],[1.05,flat]],
  diver: [[.08,holdHead],[.16,crunch],[.28,compress],[.4,tipped],[.58,trip],[.69,catchAir],[.93,deck]],
  sweeper: [[.08,windmill],[.21,feetUp],[.38,land],[.51,rise],[.77,flat]],
  pouncer: [[.08,compress],[.24,star],[.41,foldUp],[.59,splay],[.72,bent],[.97,flop]],
  skimmer: [[.12,scull],[.31,gulp],[.48,scull],[.63,adjust(gulp,{y:.72})],[.82,splay],[1.13,side]],
  shade: [[.08,chilled],[.14,jolt],[.2,chilled],[.27,jolt],[.36,chilled],[.5,square],[.59,square],[.86,roll],[1.14,curl]],
  keeper: [[.09,shield],[.27,square],[.46,square],[.67,recoil],[.88,land],[.99,rise],[1.22,flat]],
  guardian: [[.09,brace],[.24,twist],[.36,cartwheel],[.56,roll],[.71,adjust(roll,{y:.33,strain:.5})],[.98,side]],
  grindosaurus: [[.1,stagger],[.29,split],[.43,foldUp],[.62,tipped],[.76,trip],[.89,catchAir],[1.13,faceDown]],
  angryball: [[.07,splay],[.24,feetUp],[.4,foldUp],[.56,skid],[.72,rise],[.85,land],[1.08,flop]],
  wave: [[.1,compress],[.2,split],[.32,feetUp],[.5,land],[.66,rise],[.8,land],[.99,flat]],
  lob: [[.08,crunch],[.18,fling],[.34,star],[.49,adjust(star,{y:1.16,strain:.42})],[.64,foldUp],[.83,roll],[.97,bent],[1.18,curl]],
  ember: [[.08,clutch],[.18,shock],[.3,guardHot()],[.42,shock],[.57,recoil],[.7,land],[.82,rise],[1.06,flop]],
  'return-fire': [[.11,clutch],[.27,twist],[.46,adjust(star,{y:1.21})],[.57,folddown()],[.74,splay],[.88,bent],[1.16,bowed]],
  'high-cut': [[.08,chin],[.23,twist],[.39,handsOut],[.56,cartwheel],[.78,roll],[.92,adjust(roll,{y:.28,strain:.26})],[1.08,side]],
  peck: [[.08,crunch],[.2,holdHead],[.34,shock],[.47,holdHead],[.65,compress],[.78,splay],[1.07,bowed]],
  pinch: [[.08,clutch],[.21,crunch],[.29,clutch],[.41,crunch],[.52,handsOut],[.73,roll],[1,curl]],
  hook: [[.08,wince],[.2,chin],[.35,adjust(chin,{y:1.11,strain:.7})],[.54,cartwheel],[.75,roll],[.9,adjust(roll,{y:.33,strain:.31})],[1.12,side]],
  eruption: [[.09,compress],[.21,star],[.36,split],[.51,adjust(heelUp,{y:.9})],[.71,trip],[.81,catchAir],[1.12,faceDown]],
};
function guardHot(){
  return adjust(wince,{y:.74,strain:.49},{shoulderLeft:[-1.19,.38,.79],elbowLeft:[-1.4,0,0],head:[.27,.56,-.32]});
}
function folddown(){
  return adjust(foldUp,{y:.96,strain:-.73},{hipRight:[-1.35,.14,-.63],head:[.42,-.12,-.32]});
}

const lengths=characterElasticityAmplitudes('enemy-death');
const euler=new Euler(),q=new Quaternion();
const ids=Object.keys(neutral.joints);
const mirror=(id:string)=>id.endsWith('Left')?id.slice(0,-4)+'Right':id.endsWith('Right')?id.slice(0,-5)+'Left':id;
const bySide=ids.map(mirror);
const twistBy:Partial<Record<FatalHit,number>>={
  spinner:Math.PI*2, 'high-cut':Math.PI*1.33, 'return-fire':Math.PI*2,
  floater:.85, hook:-1.38, hunter:1.04, leaper:-.62, shade:-.6, guardian:1.35, skimmer:.91,
};

function curves(strip:Strip){
  const keys:Strip=[[0,neutral],...strip];
  const at=keys.map(b=>b[0]), values=keys.map(b=>b[1]);
  const points=ids.map(id=>[0,1,2].map(i=>values.map(v=>v.joints[id]?.[i]??0)));
  return {at,points,x:values.map(v=>v.x),y:values.map(v=>v.y),z:values.map(v=>v.z),force:values.map(v=>v.strain)};
}
const paths=new Map<FatalHit,ReturnType<typeof curves>>();
const ease=(v:number)=>{const u=Math.max(0,Math.min(v,1));return u*u*(3-2*u);};
export function deathRestTime(hit:FatalHit):number{return strips[hit][strips[hit].length-1][0]+.076;}

/** Sample just the current pose. No pose caches, textures, gameplay roots
 * or editor keys are written by this sampler. Both the live rig and the
 * motion studio ask for the same frame, including mirroring and follow-through. */
export function sampleEnemyDeath(impact:Readonly<EnemyImpact>):PoseBuffer{
  const {hit,bearing,elapsed:t,overWater}=impact;
  let track=paths.get(hit);
  if(!track){track=curves(strips[hit]); paths.set(hit,track);}
  const {at,points,x,y,z,force}=track;
  const hand=Math.sin(bearing)<-.03?-1:1;
  const tilt=throughKeys(at,x,t)*hand;
  const launch=throughKeys(at,z,t);
  const yaw=bearing*ease(t/.39)*.64;
  const spin=(twistBy[hit]??0)*hand*ease((t-.08)/.64);
  const turn=spin+yaw;
  const lift=throughKeys(at,y,t)-.71;
  const pos:Vec3Tuple=[tilt*Math.cos(yaw)+launch*Math.sin(yaw),lift,launch*Math.cos(yaw)-tilt*Math.sin(yaw)];
  if(overWater){
    // Break the surface with the hands, once. The real body keeps its
    // own fall and immersion, including a subsequent drowning.
    pos[1]+=.32*Math.sin(Math.PI*ease(t/.54));
  }
  const joints:PoseBuffer['joints']={};
  for(let i=0;i<ids.length;i++){
    const id=ids[i],channels=points[i];
    q.setFromEuler(euler.set(throughKeys(at,channels[0],t),
      id==='root'?turn:hand*throughKeys(at,channels[1],t),hand*throughKeys(at,channels[2],t)));
    const value=q.toArray() as QuaternionTuple;
    joints[hand===1?id:bySide[i]]=id==='root'?{quaternion:value,position:pos}:{quaternion:value};
  }
  const scalars:Record<string,number>={};
  for(const [id,part] of ELASTIC_LENGTH_CONTROLS){
    const near=hand===1?id.includes('.left.'):id.includes('.right.');
    const delay=[0,.014,.038,.01,.031][part]+(part && !near ? .022 : 0);
    const impulse=throughKeys(at,force,t-delay);
    scalars[id]=1+lengths[part]*impulse;
  }
  return {joints,scalars};
}

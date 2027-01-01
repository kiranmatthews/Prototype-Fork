import { skateGrabTweak } from '../skateGrabMotion';
import type { GrabTrickKind } from '../skateTricks';
import { createProceduralDriver } from './document';
import type { AnimationClip, AnimationTrack, RigDefinition } from './types';
import type { GroundSpinMotion } from '../skateGroundSpin';
import { sampleSkateRevert } from '../skateBodyMotion';
import { sampleBackflip, sampleFootFlip, sampleImpossible, tornadoTuck } from '../skateTricks';
import { RAIL_VAULT_ELASTIC_BEATS } from './railVault';
import { BOX_CLAMBER_ELASTIC_BEATS } from './boxClamber';
import { pitFallElasticity } from './pitFall';
import { BOARD_CLAMBER_ELASTIC_BEATS, BOARD_LEDGE_GRAB_ELASTIC_BEATS, CLAMBER_REACH, GRAB_REACH } from './boardLedge';
import type { SpineTransferMotion, VertAirPose } from '../vertSkateMotion';

export const CHARACTER_ELASTICITY_REVISION = 1;
/** Torso, upper arm, forearm, thigh and shin. Zero protects a planted grip. */
type Amplitudes = readonly [number,number,number,number,number];
const PROFILES:Record<string,Amplitudes> = {
  idle:[.022,.012,.022,.008,.010], walk:[.040,.020,.035,.035,.048], run:[.070,.025,.050,.055,.080],
  'ice-skate':[.040,.020,.045,0,0], // independent upper-body rebound; feet retain deck contact
  'skate-spin':[.085,.13,.16,0,0],
  'downhill':[.11,.10,.13,0,0], // folded, laid over a glove on the road and thrown up again; the deck keeps both leg lengths
  'skate-crate':[.14,.11,.16,.08,.105], // impact, extension and catch with both soles solved to the deck
  'skate-air':[.075,.09,.12,0,0], // open on the pop, fold into the tuck, keep both soles on the deck
  'vert-pump':[.055,.025,.045,0,0],
  'bowler':[.064,.10,.14,.065,.09], // lightning poses, with planted soles and supported stones solved last
  'storm-avatar':[.075,.12,.14,0,0], // expressive cartoon rib-cage squash/stretch and raised-arm reach; planted feet stay fixed
  'coconut-joe':[.092,.34,.29,.24,0], // shell, lateral and fore-aft plume bend, then tip recoil
  'spine-transfer':[.065,.035,.055,0,0], // planted deck contacts keep both leg lengths
  'vert-air':[.045,.055,.085,0,0], // a thrown arm lengthens and the trunk gives with the tuck; the deck keeps both leg lengths
  'ice-walk':[.045,.025,.055,.008,.012], // delayed balance arms, restrained leg lengths keep low scuffs
  'sticky-walk':[.060,.035,.055,0,0], // chest and working arms; the clip keys its own leg lengths (the stuck leg's stretch and snap)
  'run-to-sticky':[0,.060,.085,0,0], 'sticky-to-run':[0,.045,.075,0,0], // keyed torso and planted legs, spring through the arms
  'ice-glide':[.035,.030,.055,0,0], // the chest and the balancing arms give and rebound; both gliding shoes keep their lengths
  'slope-slide':[.030,.025,.035,0,0], // upper-body rebound; both sliding shoes retain their lengths
  'swim-idle':[.025,.035,.045,.015,.022], swim:[.055,.060,.090,.045,.060],
  'slam-plunge':[.135,.10,.14,.10,.13],
  paddleboard:[.065,.055,.085,.018,.028],
  'jump-charge':[.06,.04,.06,.035,.045], 'run-stop':[.05,.035,.05,.025,.04],
  jump:[.12,.08,.12,.12,.15], 'double-jump':[.12,.08,.12,.12,.15], 'slide-jump':[.12,.08,.12,.12,.15],
  // Local D authoring profiles multiply the source's existing segment keys.
  // The source double-jump torso already stretches strongly; legs need more.
  'jak-flip':[.18,.10,.18,.16,.22], 'jak-jump':[.06,.10,.18,.16,.22], 'jak-double-jump':[.06,.10,.18,.16,.22],
  // Keyed D slide: a whip onto the hip, a spring to the feet and a loose split jump.
  'jak-slide':[.12,.10,.16,.12,.16], 'jak-slide-jump':[.12,.10,.18,.16,.22],
  // Compress into the rim and reach past the hips with both hands.
  'step-off':[.29,.61,.69,.12,.16],
  // Keyed D skid to a halt and standing jump charge: loose arms over legs that are working.
  'jak-skid':[.10,.10,.16,.07,.10], 'jak-charge':[.12,.08,.14,.08,.12],
  'bail-ledge-reach':[.13,.30,.37,.10,.14], // wall kick, staggered reach and recoil
  'jak-ledge-catch':[.065,0,0,.035,.045], // hands stay planted while the hanging body rebounds
  'jak-ledge-climb':[.10,.03,.04,0,0], // supported feet retain their lengths during the settle
  fall:[.08,.06,.08,.08,.10], land:[.10,.06,.08,.10,.12],
  'roll-land':[.18,.08,.12,.12,.15],
  // Running up a vert on foot: he loads over the planted leg and stretches for the coping; the
  // leap folds right down and goes off the toes at full length; the miss does that, then lands on it.
  'vert-climb':[.12,.06,.09,.10,.13], 'vert-leap':[.15,.09,.14,.14,.18], 'vert-miss':[.15,.09,.14,.12,.16],
  'box-clamber':[.11,.05,.08,.09,.12],
  // Over a bar: he squashes onto the take-off leg, goes long off it and over the planted hand, reaches long for
  // the ground, squashes again as the landing leg gives and comes back a little past his length. On the board the
  // deck owns both feet before he takes it up and after he is back on it, so there the legs keep their lengths.
  'rail-vault':[.14,.08,.12,.12,.15], 'rail-vault-board':[.12,.08,.12,0,0],
  // Up a ledge with the board. The clamber: the sink on the deck, all but his own length as the foot he steps onto is
  // loaded (its knee is what gives), long going up off it, folded over the hand, and opening down for the deck. The
  // grab hangs his whole weight off one arm at the catch, so its arms go
  // longer; it is squashed against the face and long again up it. Back on the deck the deck owns both feet, so the
  // landing's give and rebound there keep the legs' lengths.
  'board-clamber':[.165,.21,.26,.10,.13], 'board-ledge-grab':[.18,.18,.23,.12,.15], 'board-ledge-board':[.145,.09,.14,0,0],
  'launch-rise':[.14,.10,.15,.08,.10], 'launch-float':[.045,.05,.075,.045,.065],
  'launch-gather':[.05,.035,.05,.025,.035],
  'launch-board-rise':[.12,.10,.15,0,0], 'launch-board-float':[.04,.05,.075,0,0],
  'launch-board-gather':[.04,.035,.05,0,0],
  crouch:[.028,.008,.014,.010,.015], crawl:[.028,0,0,.022,.028],
  'crouch-enter':[.035,0,.012,.016,.016], 'crouch-exit':[.035,0,.012,.016,.016],
  slide:[.050,.025,.035,.020,.035], skate:[.020,.012,.020,.010,.015],
  teeter:[.060,.035,.080,0,0], // chest/arms rebound; planted legs keep their lengths
  tightrope:[.075,.065,.11,0,0], // balancing/flailing torso and wide arms stretch/rebound; planted shoes keep rail-top lengths
  // Wall plant: the whole body loads into the face and springs off it. On the
  // board the deck owns both foot contacts, so the legs keep their lengths.
  'wall-plant':[.16,.07,.12,.20,.26], 'wall-plant-board':[.12,.07,.12,0,0],
  grind:[.024,.020,.040,.015,.025], grab:[.030,0,0,.018,.020],
  'kite-grab':[.045,.035,.055,.018,.020],
  // Knocks and catches on a kite route: the pull goes down his arms and through his trunk. The deck owns both soles.
  'kite-jolt':[.13,.12,.17,.05,.07],
  // Hung from the bar: long through the arms and the back at the ends of the swing, short in the tuck.
  'kite-flight':[.12,.11,.15,.07,.09],
  // What ends a run there: flattened, dragged out or pressed flat, each part by its own share.
  'kite-wreck':[.34,.26,.34,.24,.32],
  hang:[0,0,0,.035,.050], climb:[0,0,0,.030,.050],
  rope:[.025,0,0,.035,.050], 'rope-climb':[.025,0,0,.040,.050],
  // Live hang: arms and torso give as the weight comes onto a caught rope, then rebound; the grip solve runs afterward.
  'rope-catch':[.055,.070,.090,.030,.040],
  // Catch, pull and step over the lip. The rung solve uses the stretched chains.
  'ladder':[.105,.100,.145,.070,.085],
  'rope-release':[.080,.070,.10,.070,.10], 'rope-release-charged':[.080,.070,.10,.070,.10],
  slam:[.065,.030,.050,.045,.060], 'pancake-slam':[.28,.12,.18,.18,.25],
  'pancake-slam-impact':[0,.28,.40,.30,.40], // limbs spread longer at contact; never shorten into the floor
  bail:[.045,.045,.060,.060,.080],
  death:[.040,.020,.030,.025,.035], spin:[.045,.030,.045,.025,.040],
  'pit-fall':[.48,.37,.49,.36,.48],
};
/** Shared segment amplitudes for imported creature rigs as well as player clips.
 * Callers receive a copy so per-character tuning cannot change player defaults. */
export function characterElasticityAmplitudes(profile:string):Amplitudes {
  return [...(PROFILES[profile]??PROFILES.idle)];
}
export const ELASTIC_LENGTH_CONTROLS = [
  ['deform.torso.length',0],
  ['deform.arm.upper.left.length',1],['deform.arm.upper.right.length',1],
  ['deform.arm.lower.left.length',2],['deform.arm.lower.right.length',2],
  ['deform.leg.upper.left.length',3],['deform.leg.upper.right.length',3],
  ['deform.leg.lower.left.length',4],['deform.leg.lower.right.length',4],
] as const;

/** An editable default for every player clip, including new Studio clips.
 * Existing scalar keys/drivers own their targets: never double their squash,
 * replace user keys, or put a perpetual oscillator on a settled death. */
export function withCharacterElasticity(clip:AnimationClip,rig?:RigDefinition):AnimationClip {
  if(clip.metadata?.elasticityRevision===CHARACTER_ELASTICITY_REVISION)return clip;
  if(rig&&!rig.controls.some(c=>c.id==='deform.torso.length'))return clip;
  const name=clip.id.replace(/^player\./,''),amplitudes=PROFILES[name]??PROFILES.idle;
  const owned=new Set(clip.tracks.filter(t=>t.kind==='scalar'&&t.keys.length>0).map(t=>t.target));
  for(const driver of clip.proceduralDrivers)if(driver.target.kind==='scalar')owned.add(driver.target.target);
  const tracks=[...clip.tracks],drivers=[...clip.proceduralDrivers];
  const loop=clip.loop.mode!=='once';
  for(const [target,part] of ELASTIC_LENGTH_CONTROLS){
    const amplitude=amplitudes[part];
    if(!amplitude||owned.has(target)||rig&&!rig.controls.some(c=>c.id===target))continue;
    const id=`${clip.id}:elasticity:${target}`;
    if(loop){
      const cycles=name==='run'||name==='walk'||name==='ice-walk'||name==='crawl'?2:1;
      drivers.push(createProceduralDriver('oscillator',{kind:'scalar',target,baseValue:1},{
        id,name:`Elasticity · ${target}`,order:700+drivers.length,blend:'multiply',source:'time',
        frequency:cycles/Math.max(.001,clip.duration),phase:part===2?.10:part===1?.05:0,
        amplitude:-amplitude,bias:1,clamp:[1-amplitude,1+amplitude],
      }));
    }else{
      const span=name==='death'?Math.min(1,clip.duration):clip.duration;
      const beats=name==='launch-rise'||name==='launch-board-rise'?[[0,0],[.065,-1],[.22,.75],[.46,.25],[.72,-.2],[1,0]]
        :name==='launch-gather'||name==='launch-board-gather'?[[0,0],[.5,-.4],[1,0]]
        :name==='roll-land'?[[0,0],[.10,-.75],[.34,-1],[.53,-.8],[.68,.45],[.84,-.12],[1,0]]
        :name==='vert-climb'?[[0,0],[.09,-.85],[.18,.75],[.26,.2],[.42,-.9],[.58,.55],[.73,-.65],[.87,.7],[1,0]]
        :name==='box-clamber'?BOX_CLAMBER_ELASTIC_BEATS.map(([phase,value])=>[phase,value])
        :name==='pit-fall'?pitFallElasticity(part)
        :name==='rail-vault'?RAIL_VAULT_ELASTIC_BEATS.map(([phase,value])=>[phase,value])
        :name==='board-clamber'?(part===1||part===2?CLAMBER_REACH:BOARD_CLAMBER_ELASTIC_BEATS).map(([phase,value])=>[phase,value])
        :name==='board-ledge-grab'?(part===1||part===2?GRAB_REACH:BOARD_LEDGE_GRAB_ELASTIC_BEATS).map(([phase,value])=>[phase,value])
        :name==='vert-leap'?[[0,0],[.10,-.35],[.25,-1],[.36,.2],[.47,1],[.66,.7],[.86,1],[1,0]]
        :name==='vert-miss'?[[0,0],[.023,-.35],[.058,-1],[.084,.2],[.109,1],[.153,.8],[.20,1],[.222,.5],[.262,.15],[.30,-.6],[.367,.3],[.434,-1],[.524,-.6],[.602,-.85],[.658,.6],[.72,.2],[.793,-.5],[.86,-.3],[.93,.4],[1,0]]
        :name==='slam'?[[0,0],[.60,.35],[.84,-1],[.94,.5],[1,0]]
        :[[0,0],[.24,-1],[.55,.55],[.78,-.15],[1,0]];
      tracks.push({id,kind:'scalar',target,keys:beats.map(([phase,value],i)=>({
        id:`${id}:${i}`,time:phase*span,value:1+amplitude*value,interpolation:'cubic',
      }))} as AnimationTrack);
    }
  }
  return {...clip,tracks,proceduralDrivers:drivers,metadata:{...clip.metadata,
    elasticityRevision:CHARACTER_ELASTICITY_REVISION,
    elasticityPrinciple:'independent segment compression, extension and rebound',
    elasticityProfile:PROFILES[name]?name:'idle',
  }};
}

/** The gameplay skate pose remains contact-owned, so its restrained rolling
 * breath is sampled here rather than playing the old Skate Push joint keys. */
export function skateRestElasticity(time:number):Record<string,number> {
  const values:Record<string,number>={};
  for(const [target,part] of ELASTIC_LENGTH_CONTROLS)
    values[target]=1-PROFILES.skate[part]*Math.sin(2*Math.PI*(time*.85+(part===2?.10:part===1?.05:0)));
  return values;
}

/** Use the shared per-segment profiles for the loaded crouch and finite
 * transfer rebound. Deck contact still owns the feet; never scale the rig. */
export function skateVertElasticity(pump:number,transfer:SpineTransferMotion|null):Record<string,number>{
  const values:Record<string,number>={};
  for(const [target,part]of ELASTIC_LENGTH_CONTROLS){
    const load=PROFILES['vert-pump'][part]*Math.max(0,Math.min(1,pump));
    const air=PROFILES['spine-transfer'][part]*((transfer?.tuck??0)-.45*(transfer?.rebound??0));
    values[target]=1-load-air;
  }
  return values;
}

/** A vert air nobody is steering: the trunk shortens into the tuck at the top
 * and lengthens into the reach, and each arm lengthens as it is thrown about.
 * Deck contact still owns the feet, so the legs keep their lengths. */
export function skateVertAirElasticity(air:VertAirPose):Record<string,number>{
  const values:Record<string,number>={},profile=PROFILES['vert-air'];
  const fold=Math.max(-1,Math.min(1,air.knee/.38));
  for(const [target,part]of ELASTIC_LENGTH_CONTROLS)
    values[target]=part===0?1-profile[0]*air.weight*fold:1+profile[part]*air.weight*air.fling;
  return values;
}

/** Maximum independent arm-shaft reach multiplier used by Tornado Twist and Kite Grab. */
export const SKATE_ARM_REACH_LIMIT = 2.5;

/** The shoulder takes part of the Weddle reach as the knees gather. */
export function skate900Elasticity(weight:number,stance:number):Record<string,number> {
  const reach=tornadoTuck(weight),side=stance>0?'right':'left';
  return {[`deform.arm.upper.${side}.length`]:1+.88*reach,[`deform.arm.lower.${side}.length`]:1+.98*reach};
}

/** One independently stretched hanging arm and a finite torso rebound.
 * Final bar, board and sole solves retain their planted contacts. */
export function kiteGrabElasticity(hang:number,pose:number,stance:number,returnAge:number):Record<string,number> {
  const side=stance>0?'right':'left',grabSide=stance>0?'left':'right',profile=characterElasticityAmplitudes('kite-grab');
  const settle=returnAge>0?Math.sin(returnAge*22)*Math.max(0,1-returnAge/.5):0;
  return {
    'deform.torso.length':1-profile[0]*pose+profile[0]*settle,
    [`deform.arm.upper.${side}.length`]:1+.90*hang+profile[1]*settle,
    [`deform.arm.lower.${side}.length`]:1+1.10*hang+profile[2]*settle,
    [`deform.arm.upper.${grabSide}.length`]:1+.55*pose,
    [`deform.arm.lower.${grabSide}.length`]:1+.65*pose,
  };
}

/** The crouch on the deck before he goes for a bar, and the give and rebound as he comes down on it after
 * (the player's rail clamber): the vault's own squash-and-stretch curve (`amount`: -1 the full squash, +1 the
 * full stretch) on his trunk and arms. The deck owns both feet then, so the legs keep their lengths. */
export function skateRailVaultElasticity(amount:number):Record<string,number>{
  const values:Record<string,number>={},profile=PROFILES['rail-vault-board'],a=Math.max(-1,Math.min(1,amount));
  for(const [target,part] of ELASTIC_LENGTH_CONTROLS)values[target]=1+profile[part]*a;
  return values;
}

/** Back on the deck on top of a ledge he has gone up with the board (the player's board clamber and board ledge
 * grab): the landing's give and its rebound (`amount`: -1 the full squash, +1 the full stretch) on his trunk and
 * arms. The deck owns both feet then, so the legs keep their lengths. */
export function skateBoardLedgeElasticity(amount:number):Record<string,number>{
  const values:Record<string,number>={},profile=PROFILES['board-ledge-board'],a=Math.max(-1,Math.min(1,amount));
  for(const [target,part] of ELASTIC_LENGTH_CONTROLS)values[target]=1+profile[part]*a;
  return values;
}

/** Independent segment reach supports each conventional grab silhouette;
 * a finite gather/rebound pulse resolves before the held pose. */
export function skateGrabTweakElasticity(kind:GrabTrickKind,weight:number,stance:number):Record<string,number> {
  const pose=skateGrabTweak(kind);if(!pose)return {};
  const t=Math.max(0,Math.min(1,weight)),w=t*t*(3-2*t),pulse=.025*Math.sin(Math.PI*w);
  const side=(kind==='stalefish'?stance<0:stance>0)?'right':'left',values:Record<string,number>={};
  for(const leg of ['left','right']){
    values[`deform.leg.upper.${leg}.length`]=1+(pose.upperLeg-1)*w+pulse;
    values[`deform.leg.lower.${leg}.length`]=1+(pose.lowerLeg-1)*w+pulse;
  }
  values[`deform.arm.upper.${side}.length`]=1+(pose.upperArm-1)*w+pulse;
  values[`deform.arm.lower.${side}.length`]=1+(pose.lowerArm-1)*w+pulse;
  return values;
}

/** Blend from the live ollie lengths, rather than multiplying two squashes. */
export function skateBackflipElasticity(motion:ReturnType<typeof sampleBackflip>,stance:number,ollie:Record<string,number>):Record<string,number> {
  const gripping=stance>0?'right':'left',values={...ollie};
  for(const [id,part] of ELASTIC_LENGTH_CONTROLS){
    const target=part===0?.60:part===3?.60:part===4?.62:
      id.includes(`.${gripping}.`)?(part===1?1.10:1.16):(part===1?.68:.70);
    const base=ollie[id]??1;
    values[id]=(base+(target-base)*motion.compression)*(1+motion.rebound*(part===0?.04:.08));
  }
  return values;
}

/** Gather the legs above a freely turning board without folding the pelvis down. */
export function skateFootFlipElasticity(motion:ReturnType<typeof sampleFootFlip>,ollie:Record<string,number>,stance:number):Record<string,number> {
  const values={...ollie};
  for(const [id,part] of ELASTIC_LENGTH_CONTROLS){
    if(part===1||part===2){
      if(motion.scoopFlip){const base=ollie[id]??1;values[id]=base+((part===1?1.16:1.22)-base)*motion.arms;}
      continue;
    }
    const target=part===0?.94:part===3?.88:.84,base=ollie[id]??1;
    values[id]=base+(target-base)*motion.tuck;
    // The heel pushes farther sideways: extend only that leading leg, then
    // let it gather again as the shoe retracts above the freely turning deck.
    if(part>=3){
      const leading=id.includes(`.${stance>0?'right':'left'}.`);
      values[id]+=leading?.14*motion.heelLead:.18*motion.scoop;
    }
  }
  return values;
}

/** Gather the free leg, keep reach in the wrapping leg, and let the arms
 * extend into their broad balance sweep using independent segment controls. */
export function skateImpossibleElasticity(motion:ReturnType<typeof sampleImpossible>,ollie:Record<string,number>,stance:number):Record<string,number> {
  const values={...ollie};
  for(const [id,part] of ELASTIC_LENGTH_CONTROLS){
    const leading=id.includes(`.${stance>0?'right':'left'}.`);
    const target=part===0?.88:part===1?1.20:part===2?1.26:leading?(part===3?.60:.56):(part===3?1.02:1.04);
    const base=ollie[id]??1;values[id]=base+(target-base)*motion.wrap;
  }
  return values;
}

/** Let the reaching arm stretch independently while both legs stay planted. */
export function skateGroundSpinElasticity(m: GroundSpinMotion): Record<string, number> {
  const profile = PROFILES['skate-spin'], values: Record<string, number> = {};
  for (const [target, part] of ELASTIC_LENGTH_CONTROLS) {
    if (!profile[part]) continue;
    const reach = m.dragHand && target.includes(m.dragHand) ? 1 : .55;
    const amount = part === 0
      ? -.65 * m.load + (m.dragHand ? -.65 : .68) * m.shape + .44 * m.rebound
      : reach * m.arms - .24 * m.load - .22 * m.rebound;
    values[target] = 1 + profile[part] * amount;
  }
  return values;
}

/** Down a hill road at speed (src/downhill/pose.ts), each part on its own: how far he is folded, how far he is laid
 * into a slide, how far each arm works (reaching for the road or flung up), and the knock of the moment (+ long,
 * - short). The deck owns both feet, so the legs keep their lengths. */
export interface DownhillStretch { fold: number; slide: number; left: number; right: number; knock: number }
export function downhillElasticity(m: DownhillStretch): Record<string, number> {
  const profile = PROFILES['downhill'], values: Record<string, number> = {};
  for (const [target, part] of ELASTIC_LENGTH_CONTROLS) {
    if (!profile[part]) continue;
    values[target] = 1 + profile[part] * (part === 0 ? -.8 * m.fold - .35 * m.slide + m.knock
      : .8 * (target.includes('.left.') ? m.left : m.right) - .3 * m.fold + .4 * m.knock);
  }
  return values;
}

/** Charge-like gathering and a visibly lengthening downward balance arm. */
export function skateRevertElasticity(motion:ReturnType<typeof sampleSkateRevert>,enteringStance:number):Record<string,number> {
  const side=enteringStance>0?'left':'right',values:Record<string,number>={
    'deform.torso.length':1-.09*motion.compression+.05*motion.rebound,
    [`deform.arm.upper.${side}.length`]:1+(.30+.10*motion.rebound)*motion.reach,
    [`deform.arm.lower.${side}.length`]:1+(.24+.08*motion.rebound)*motion.reach,
  };
  for(const leg of ['left','right'])for(const part of ['upper','lower'])
    values[`deform.leg.${part}.${leg}.length`]=1-(part==='upper'?.10:.08)*motion.compression+.06*motion.rebound;
  return values;
}

/** How long each part of him is through a kite route's knocks, swings and wrecks: +1 is as long as `profile` lets it
 * go and -1 as short. Arms and legs are given right then left, so a limb that is caught can stretch by itself. */
export function kiteDramaElasticity(profile:'kite-jolt'|'kite-flight'|'kite-wreck',torso:number,
  arms:readonly [number,number],legs:readonly [number,number]):Record<string,number>{
  const values:Record<string,number>={},parts=PROFILES[profile];
  for(const [target,part] of ELASTIC_LENGTH_CONTROLS){
    const side=target.includes('.left.')?1:0;
    values[target]=1+parts[part]*(part===0?torso:part<3?arms[side]:legs[side]);
  }
  return values;
}

import type {EnemyKind} from './types';
import {TRIBAL_GUARDIAN} from './tribalGuardian';

/** 17 frames to double over before the separate roast prop takes over. */
export const MOA_ROAST_AT = 17/60;

export type OpponentKey = EnemyKind | 'guardian' | 'grindosaurus' | 'angryball';
/** Contact, travelling weapons and area attacks do not necessarily hit the same body part. */
export type FatalHit = OpponentKey | 'wave' | 'lob' | 'ember' | 'return-fire' | 'high-cut' | 'peck' | 'pinch' | 'hook' | 'eruption';
export interface EnemyImpact {
  readonly hit: FatalHit;
  /** Direction to the contact in the rider's upright frame. */
  readonly bearing: number;
  readonly overWater: boolean;
  elapsed: number;
}

interface Finish {
  name: string;
  seconds: number;
  /** Rotation rates in radians/sec. Ballistic velocity is owned by gameplay. */
  tumble: readonly [number, number, number];
  /** Most expressive direct attack for the studio. */
  attack?: FatalHit;
}
function finish(name:string, seconds:number, tumble:Finish['tumble'], attack?:FatalHit):Finish {
  return {name,seconds,tumble,attack};
}

/** The model outlives its damage. A positive clock bounds the final pose.
 * Persistent remains, including usable shells, own their lifetime separately. */
export const TAKEDOWNS = {
  grunt:        finish('Pincers up', .47, [6, 3.5, -12]),
  spiker:       finish('Quill recoil', .59, [-9, 0, 5]),
  turtle:       finish('Belly spring', .76, [8, -4, 4]),
  charger:      finish('Knees buckle', .81, [-5.25, 3, -1.45]),
  hopper:       finish('Splayed landing', .58, [11, -3, 2]),
  floater:      finish('Corkscrew stall', .69, [2, 16, -3]),
  sentry:       finish('Misfire', .64, [-7, 8.4, 3], 'ember'),
  spinner:      finish('Jammed rotor', .52, [1, 19, 4]),
  moa:          finish('Steaming roast', .75, [0, 0, 0], 'peck'),
  carrier:      finish('Spring collapse', .78, [9, 5, 0]),
  leaper:       finish('Belly flop', .62, [7, 2, 5]),
  snapper:      finish('Crossed claws', .66, [-6, 7, 9], 'pinch'),
  ironback:     finish('Armour rattle', .8, [5, -7, 3]),
  burrower:     finish('Back underground', .57, [4, 14, -4], 'eruption'),
  hunter:       finish('Missed catch', .99, [-4, -7, 2], 'hook'),
  mortar:       finish('Pressure release', .76, [-5, -6, -4], 'lob'),
  diver:        finish('Nose plant', .64, [13, 3, 0]),
  sweeper:      finish('Blade wobble', .72, [3, -17, -5], 'high-cut'),
  pouncer:      finish('Last little hop', .77, [7, 1.75, -3], 'wave'),
  skimmer:      finish('Tail slap', .64, [2, -4, 12]),
  shade:        finish('Lights out', .63, [1.5, -14, 7]),
  keeper:       finish('Falling idol', .84, [-4.7, 2, 1], 'return-fire'),
  guardian:     finish('Shoulder fall', TRIBAL_GUARDIAN.defeatSeconds, [7.1, 2, -2.8]),
  grindosaurus: finish('Spine release', .93, [0, 0, 0]),
  angryball:    finish('Last ricochet', .83, [0, 0, 0]),
} satisfies Record<OpponentKey, Finish>;

export const HIT_NAMES:Record<FatalHit,string>={
  grunt:'Pinched ankle', spiker:'Quill hop', turtle:'Shell trip', charger:'Horn toss',
  hopper:'Frog kick', floater:'Rotor gust', sentry:'Hot barrel', spinner:'Whirlwind',
  moa:'Neck check', carrier:'Dropped load', leaper:'Bill launch', snapper:'Claw block',
  ironback:'Shin check', burrower:'Prickle feet', hunter:'Shoulder barge', mortar:'Barrel bump',
  diver:'Downstroke', sweeper:'Low sweep', pouncer:'Heavy landing', skimmer:'Undertow',
  shade:'Cold shiver', keeper:'Stone stare', guardian:'Hip check', grindosaurus:'Spine spill',
  angryball:'Rolling strike', wave:'Shockwave', lob:'Mortar blast', ember:'Hot shot',
  'return-fire':'Ring of fire', 'high-cut':'High sweep', peck:'Peck on the head',
  pinch:'Pincer squeeze', hook:'Hook to the chin', eruption:'Up through the sand',
};

export function bodyOrWeapon(source:OpponentKey,state:string,weapon:boolean):FatalHit {
  switch(source){
    case 'moa': return weapon?'peck':source;
    case 'snapper':return weapon?'pinch':source;
    case 'hunter':return weapon?'hook':source;
    case 'sweeper':return state==='high'?'high-cut':source;
    case 'pouncer':return weapon&&state==='impact'?'wave':source;
    case 'mortar':return weapon&&state==='burst'?'lob':source;
    case 'burrower':return state==='erupt'?'eruption':source;
    default:return source;
  }
}

export function projectileHit(source?:EnemyKind):FatalHit|undefined {
  if(source==='keeper')return 'return-fire';
  if(source==='mortar')return 'lob';
  if(source==='sentry')return 'ember';
  return source;
}

// A single secondary effect belongs to the *pose*, not a second strike.
// [seconds from contact, height, tint]. Unlisted reactions play clean.
export const REACTION_ACCENTS:Partial<Record<FatalHit,
  readonly [number,'steam'|'spark'|'vapourMagic'|'dustLand'|'groundPound',number,number]>>={
  grunt:[.09,'spark',.23,0xffd087], spiker:[.12,'spark',.21,0xffbb63],
  charger:[.84,'dustLand',.07,0xd7aa73], sentry:[.22,'steam',1.2,0xffce95],
  ironback:[.08,'spark',.3,0xbbeafe], burrower:[.18,'dustLand',.08,0xeabc81],
  diver:[.09,'spark',1.45,0xb5efff], sweeper:[.38,'dustLand',.07,0xd7aa73],
  shade:[.28,'vapourMagic',1.1,0x8dbdff], keeper:[.33,'vapourMagic',1.24,0xffbf68],
  grindosaurus:[.16,'spark',.08,0xf4ffbe], angryball:[.56,'dustLand',.06,0xddad77],
  wave:[.51,'groundPound',.045,0xe8cda7], lob:[.2,'steam',.41,0xffba69],
  ember:[.23,'steam',1.06,0xffdea0], 'return-fire':[.25,'spark',1.02,0xffb54e],
  'high-cut':[.085,'spark',1.43,0xb1e7ff], peck:[.17,'spark',1.66,0xffefab],
  pinch:[.27,'spark',1.04,0xffb871], hook:[.14,'spark',1.5,0xffcd8a],
  eruption:[.12,'dustLand',.08,0xffc669],
};

// Intervals in which the pose is allowed to rise off a supporting plane.
// The first and last 70 ms release and reacquire it. A missing interval
// keeps a supporting foot, hand or shoulder down for the entire reaction.
// This never affects the fall of an airborne player or a swimming death.
type Flight = readonly [number,number];
const FLIGHT:Partial<Record<FatalHit, readonly Flight[]>>={
  spiker:[[.08,.42],[.45,.76]], turtle:[[.23,.6],[.64,.83]],
  charger:[[.085,.84],[.85,1.07]], hopper:[[.1,.65]],
  floater:[[.12,.59]], spinner:[[.16,.46],[.52,.78],[.78,.96]],
  moa:[[.11,.46]], leaper:[[.11,.74]], burrower:[[.03,.23],[.25,.64]],
  hunter:[[.14,.63]], mortar:[[.41,.72],[.73,.95]], diver:[[.32,.59]],
  sweeper:[[.06,.38],[.39,.65]], pouncer:[[.08,.6]], skimmer:[[0,.81]],
  shade:[[.55,.88]], keeper:[[.47,.88],[.89,1.09]], guardian:[[.13,.57]],
  grindosaurus:[[.15,.76],[.78,1]], angryball:[[.06,.56],[.58,.84]],
  wave:[[.1,.5],[.52,.81]], lob:[[.085,.85]], ember:[[.09,.33],[.34,.65]],
  'return-fire':[[.12,.74]], 'high-cut':[[.05,.79]], pinch:[[.42,.73]],
  hook:[[.11,.76]], eruption:[[.09,.7]],
};
export function deathSupportWeight(hit:FatalHit, elapsed:number):number {
  const windows=FLIGHT[hit];
  if(windows)for(const [start,end] of windows){
    if(elapsed<=start || elapsed>=end)continue;
    const k=Math.min(1,(elapsed-start)/.07,(end-elapsed)/.07);
    return 1-k*k*(3-2*k);
  }
  return 1;
}

import { clamp, poses, type Weights } from './controls';
import { blinks, gaze, gestures, layer } from './curves';
import { DIALOGUE_LENGTH, speech } from './oneLittlePop';
import { challenge } from './bumbaMan';
import type { CoconutJoe } from './index';

const {Welcome, Listening, Doubt, Concern, Wink, Laugh} = poses;
const attentive:Weights = {Face_Smile:.29,browInnerUp:.33,browOuterUpLeft:.32,cheekSquintRight:.14};
const peaceful:Weights = {Face_Smile:.24,browInnerUp:.23,mouthSmileLeft:.09};
const patient:Weights = {Face_Smile:.44,browInnerUpRight:.5,eyeSquintLeft:.25,mouthSmileRight:.14};
const watch:Weights = {browInnerUp:.2,browOuterUpRight:.64,eyeWideLeft:.38,eyeWideRight:.59,Face_Smile:.34};
const wow:Weights = {browInnerUp:.85,browOuterUpLeft:.56,browOuterUpRight:.83,eyeWideLeft:.86,eyeWideRight:1};
const amused:Weights = {Face_Smile:.73,browOuterUpRight:.42,eyeSquintLeft:.58,eyeSquintRight:.32,cheekSquintRight:.4};
const beam:Weights = {Face_Smile:.93,eyeSquintLeft:1,eyeSquintRight:.95,cheekSquintLeft:.94,
  cheekSquintRight:.79,browOuterUpLeft:.63,browOuterUpRight:.59};

const coach = layer([
  [0,Welcome],[.32,attentive],[.69,{...attentive,browInnerUp:.84,mouthFunnel:.19,mouthSmileLeft:.21}],
  [1.31,{...patient,Face_Smile:.26,mouthFunnel:.14,mouthSmileLeft:.13}],
  [1.68,{...patient,browOuterUpRight:.52,eyeSquintLeft:.11}],[2.12,attentive],
  [2.42,{...peaceful,Face_Smile:.53}],[2.8,peaceful],[3.34,{Face_Smile:.072,browInnerUp:.69,mouthFrownRight:.15,mouthFrownLeft:.12}],
  [3.93,peaceful],[4.34,patient],[4.74,{Face_Smile:.14,browKnit:.16,browInnerUpRight:.24}],
  [5.06,{Face_Smile:.36,cheekSquintLeft:.44,eyeSquintRight:.29,browDownRight:.32}],
  [5.47,{Face_Smile:.25,browDownLeft:.25,browInnerUpRight:.29}],
  [5.78,{...attentive,browOuterUpLeft:.55}],[6.43,patient],
  [6.83,{...patient,Face_Smirk:.21}],[7.15,attentive],[7.48,{...attentive,browInnerUp:.7}],
  [7.92,{Face_Smile:.12,browOuterUpRight:.48}],[8.24,attentive],
  [8.58,{Face_Smirk:.26,Face_Smile:.31,eyeSquintRight:.34}],
  [8.935,{Face_Smile:.11,Face_Compressed:.35,browKnit:.4,eyeSquintLeft:.41,eyeSquintRight:.35}],
  [9.083,{Face_Smile:.27,browOuterUpRight:.77,eyeWideLeft:.67,eyeWideRight:.55}],
  [9.298,{Face_Smile:.51,eyeSquintLeft:.31}],
  // The near brow sees the board pass before the head can catch up.
  // Stay in the same suspended shape through the intake before “Oh”.
  [9.373,{...Welcome,browOuterUpRight:.28}],
  [9.463,{Face_Smile:.38,browOuterUpRight:.91,browInnerUpRight:.44,eyeWideRight:.75,eyeWideLeft:.13}],
  [9.565,{...watch,Face_Smile:.13,eyeWideLeft:.62,eyeWideRight:.93}],
  [9.756,{...wow,Face_Scared:.34,jawOpen:.071,mouthFunnel:.29}],
  [9.94,{...wow,Face_Scared:.42,mouthFunnel:.35}],
  [10.239,{...wow,browOuterUpLeft:.28,mouthFunnel:.39,jawOpen:.17,mouthFrownLeft:.22,mouthFrownRight:.16}],
  [10.406,{...wow,jawOpen:.106,mouthFunnel:.26,mouthFrownLeft:.15,mouthFrownRight:.12}],
  [10.55,wow],[10.971,{...watch,Face_Smile:0,browInnerUpRight:.89}],[11.365,attentive],
  [11.82,{Face_Smirk:.61,browOuterUpRight:.84,cheekSquintLeft:.21}],
  [12.145,amused],[12.4,beam],[12.55,{...beam,cheekSquintRight:.52,browOuterUpLeft:.45}],[12.65,beam],
  [12.918,amused],[13.293,{...patient,browOuterUpRight:.44}],[13.74,attentive],
  [13.985,{...attentive,browInnerUpLeft:.69}],[14.392,{Face_Smile:.29,browInnerUp:.42}],
  [14.694,patient],[14.957,{Face_Smile:.22,browOuterUpRight:.73,browInnerUpLeft:.55}],
  [15.239,attentive],[15.528,{...patient,Face_Smirk:.18}],
  [15.88,{...Welcome,Face_Smile:.88,browOuterUpRight:.32}],[16.314,Welcome],[16.6,Welcome],
]);
const coachEyes = gaze([
  [0,0,0],[.14,0,0],[.28,-.54,-.12],[.52,-.18,-.1],[1.28,-.1,0],[1.61,-.17,.13],
  [1.895,-.31,-.22],[2.43,-.14,0],[3.68,0,0],[4.32,0,.16],[4.54,-.28,-.78],
  [5.15,-.21,-.46],[5.42,-.22,-.57],[5.615,-.17,.16],[6.215,0,.05],
  [6.8,-.12,.06],[7.349,-.44,-.55],[7.725,-.16,-.25],[8.188,-.31,-.39],
  [8.45,-.04,.17],[8.821,-.16,-.46],[9.135,.09,.4],[9.336,-.14,-.46],[9.404,-.3,.15],
  [9.517,-.56,.88],[9.756,-.22,.97],[10.186,-.02,.33],[10.435,-.12,.28],
  [11.29,.15,.40],[11.492,.51,.02],[11.94,.14,.06],[12.95,0,0],
  [13.266,-.18,.18],[13.477,-.34,.76],[13.728,-.04,.27],[14.34,.12,.23],
  [14.57,-.21,.51],[15.17,0,.2],[15.482,.12,-.06],[15.892,0,0],
]);
const coachBlink = blinks([
  [.394,.477,.655], [2.554,2.711,3.805,-.02,.592], [4.52,4.602,4.793], [6.528,6.605,6.794,-.012],
  [8.862,8.933,9.061,.008], [11.398,11.484,11.683,.017], [13.18,13.262,13.465,-.015],
]);
const coachWink = layer([
  [0,{}],[15.548,{}],[15.698,{eyeBlinkLeft:1,cheekSquintLeft:.55,browDownLeft:.22,browOuterUpRight:.56}],
  [15.894,{eyeBlinkLeft:1,cheekSquintLeft:.42,browOuterUpRight:.36}],[16.208,{}],
]);

// Seconds, yaw, nod, bank (degrees), local vertical travel, shell load.
const delivery = gestures([
  [0,0,0,0,0,0],[.303,-4,3,-1,-.031,.09],[.54,-7,4,-2,-.039,.12],
  [.858,-8,-3,-4,.044,-.16],[1.31,-6,-1,-3.4,.021,-.06],
  [1.603,-5,-2,-1,.029,-.08],[1.998,-8,5,2.5,-.04,.22],
  [2.33,-8,2,2.1,-.013,.035],[2.61,-6,1,1.6,-.021,.052],
  [3.106,-4,-5,.5,.055,-.12],[3.336,-3,-6,0,.06,-.18],
  [3.9,-2,5,.5,-.05,.21],[4.278,-3,3,-1,-.035,.044],
  [4.566,-4,.4,-2,.012,-.055],[4.881,-7,4,-2.6,-.028,.09],
  [5.111,-8.6,10.2,-3,-.155,.58],[5.34,-9,8.7,-2.3,-.13,.37],
  [5.633,-9,5,-.8,-.024,-.03],[5.92,-6,-.6,1,.042,-.22],
  [6.286,-5,1,1.8,.027,-.08],[6.675,-5,2.4,2.6,-.008,.08],
  [7.123,-6,1,3,.021,-.036],[7.47,-10,4,3,-.025,.13],
  [7.813,-11,7,1.1,-.062,.22],[8.086,-9,4,.6,-.025,.071],
  [8.35,-7,1,-1,.016,-.044],[8.654,-5,1,-4,.035,-.075],
  [8.968,-4,8,-4.8,-.138,.61],[9.135,-1,-5,-1,.123,-.61],
  [9.345,-2,4,1,-.03,.27],[9.453,-5,2,.5,-.027,.16],
  [9.568,-9,-4.3,1.1,.009,-.02],[9.76,-14.5,-14.8,5.5,.097,-.39],
  [9.97,-14,-13.6,6,.077,-.077],
  [10.169,-13,-10,5,.04,.122],[10.401,-12,-12.3,4,.057,-.06],
  [10.642,-11,-11.2,3,.072,-.115],[11.22,-9,-11,2,.025,.034],
  [11.477,-7,-9.6,2.5,.005,.09],[11.805,4,1,6,-.042,.24],
  [12.069,2,-1,4,-.008,-.03],[12.296,0,4,2.5,-.066,.32],
  [12.41,-1,-4.6,1,.048,-.32],[12.532,-1.5,3.9,-.9,-.061,.39],
  [12.649,-2.3,-2.9,-2.2,.031,-.19],[12.821,-3,2.5,-2.8,-.011,.13],
  [13.099,-3,1.5,-2,.012,-.012],[13.332,-4,1,-1,.005,.04],
  [13.811,-8,-10,1,.04,-.081],[14.029,-8,-10,2,-.013,.13],
  [14.409,-9,-11,3,.039,-.14],[14.7,-9,-11,2,.006,.11],
  [14.972,-8,-11.5,1,.065,-.19],[15.29,-7,-10,-.3,.048,-.06],
  [15.53,-5,-8,-1,.025,.047],[15.783,0,3,-4.8,-.067,.298],
  [16.076,1,-1.2,-1.8,.016,-.103],[16.36,0,0,0,0,0],[16.6,0,0,0,0,0],
]);

const brace:Weights = {Face_Compressed:.84,browKnit:.84,mouthClose:1,cheekPuff:.72,mouthShrugLower:.56};
const puff:Weights = {cheekPuff:1,mouthPucker:.82,mouthClose:.77,jawForward:.52,browInnerUp:.57};
const expect:Weights = {Face_Smirk:.35,browOuterUpRight:.94,mouthDimpleLeft:.46,eyeWideRight:.23};
const alarm:Weights = {...wow,Face_Scared:.95,mouthFunnel:.64,jawOpen:.56};
const delight:Weights = {...beam,jawOpen:.42};
const reaction = layer([
  [0,Welcome],[.36,attentive],[.71,Listening],[1.07,expect],
  [1.255,{...Listening,eyeSquintLeft:.61}],[1.54,Doubt],[1.97,{...Doubt,Face_Annoyed:.59}],
  [2.128,{...Doubt,Face_Compressed:.35,mouthClose:.86}],
  [2.336,{...wow,mouthFunnel:.45,jawOpen:.4}],[2.51,watch],
  [2.727,{...Concern,browInnerUpRight:1,eyeWideLeft:.28}],[2.981,Concern],
  [3.14,{...brace,cheekPuff:.29}],[3.343,alarm],
  [3.563,{...alarm,jawOpen:.14,mouthFunnel:.81}],[3.796,{...wow,viseme_F:.87}],
  [4.167,{...poses.Whistle,eyeWideRight:.79}],[4.506,puff],
  [4.819,{...puff,jawLeft:.85,mouthDimpleLeft:.56,eyeSquintLeft:.64,browOuterUpRight:.91}],
  [5.026,{...puff,jawRight:.69,mouthDimpleRight:.4,eyeSquintRight:.49,browOuterUpLeft:.86}],
  [5.321,brace],[5.47,brace],[5.667,Laugh],
  [5.858,{...amused,cheekPuff:.47,mouthClose:.56}],
  [6.035,delight],[6.21,{...beam,mouthClose:.16}],[6.387,{...delight,jawOpen:.23}],
  [6.697,amused],[7.13,patient],[7.537,{...Listening,eyeSquintLeft:.14}],
  [7.793,{...Welcome,browOuterUpLeft:.72}],[7.951,Wink],[8.181,{...Wink,Face_Smirk:.73}],
  [8.458,{...Welcome,Face_Smile:.94}],[8.924,Welcome],[9.2,Welcome],
]);
const reactionEyes = gaze([
  [0,0,0],[.23,0,0],[.376,.77,.23],[.652,.26,.3],[1.041,.19,.1],
  [1.331,.11,-.36],[1.96,.06,-.18],[2.11,-.74,.22],[2.353,-.41,.28],
  [2.65,-.16,-.31],[2.989,-.15,-.48],[3.132,.28,.65],[3.461,.07,.41],
  [3.93,.08,.19],[4.437,.03,-.13],[4.743,.62,-.38],[4.955,-.58,-.29],
  [5.204,-.1,0],[5.501,0,0],[6.888,0,0],[7.042,.49,.37],[7.437,.13,.09],[7.89,0,0],
]);
const reactionBlink = blinks([
  [1.099,1.182,1.331],[2.063,2.132,2.289,-.011],[3.02,3.107,3.256],
  [5.22,5.337,5.658],[6.777,6.859,7.043,-.02],
]);
const doubleTake = gestures([
  [0,0,0,0,0,0],[.253,0,1,0,-.01,.05],[.443,1,3,2,-.031,.19],
  [.724,17,-4,-6,.066,-.22],[.912,13,-2,-5,.038,.084],
  [1.148,14,-3,-4,.034,0],[1.515,21,5,8,-.037,.23],[1.9,19,3,7,-.021,.043],
  [2.144,23,5,9,-.078,.38],[2.39,-21,-6,-8,.088,-.45],
  [2.578,-16,1,-4,.007,.14],[2.803,-18,7,-2,-.047,.18],
  [3.004,-16,7,-3,-.036,.055],[3.14,-19,12,-5,-.17,.69],
  [3.361,4,-13.6,3,.137,-.82],[3.55,1,-8,2,.066,.36],[3.781,2,-10,1,.079,-.18],
  [4.151,3,-5,-1,.043,.037],[4.505,1,1,-3,.014,-.026],
  [4.82,9,2,-8,-.023,.154],[5.032,-7,4,5,-.041,.22],
  [5.331,-1,11,2,-.166,.61],[5.467,1,13,1.5,-.198,.78],
  [5.714,4,-10.8,4.4,.134,-.69],[5.875,3,7,3,-.096,.64],
  [6.06,-1,-9,-2,.089,-.46],[6.23,-2,4,-5,-.072,.48],
  [6.411,-3,-5,-5,.052,-.28],[6.678,-5,2,-2,-.016,.14],
  [6.908,-4,3,-1,-.023,.093],[7.234,0,-2,3,.052,-.156],
  [7.572,6,.5,6,.022,.047],[7.783,4,-2,3,.044,-.04],
  [8.01,-4,6,-7.5,-.087,.37],[8.204,-3,3,-6,-.019,.05],
  [8.463,1,-1.8,-1.4,.042,-.19],[8.794,0,.61,.5,-.006,.048],
  [8.971,0,0,0,0,0],[9.2,0,0,0,0,0],
]);

export const TAKES = {
  dialogue: { label:'One Little Pop', duration:DIALOGUE_LENGTH, head:delivery,
    layers:[coach,coachEyes,coachBlink,coachWink,speech] },
  reactions: { label:'Double Take', duration:9.2, head:doubleTake, layers:[reaction,reactionEyes,reactionBlink] },
  challenge,
} as const;
export type Take = keyof typeof TAKES;

export function sampleJoe(clip:Take, time:number) {
  const take = TAKES[clip];
  const t = clamp(time,0,take.duration);
  const weights:Weights = {};
  for (const add of take.layers) add(t,weights);
  return {...take.head(t),weights};
}

const radians = Math.PI/180;
export function performJoe(joe:CoconutJoe, clip:Take, time:number, overrides?:Weights) {
  const pose = sampleJoe(clip,time);
  const {yaw,pitch,roll,flex,y,weights} = pose;
  if (overrides) Object.assign(weights,overrides);
  joe.pivot.rotation.set(pitch*radians,yaw*radians,roll*radians,'YXZ');
  joe.pivot.position.y = y;
  joe.apply(weights,flex);
  return pose;
}

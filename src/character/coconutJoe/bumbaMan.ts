import { poses, type Weights } from './controls';
import { blinks, gaze, gestures, layer } from './curves';

/** Seconds on the Denzel take. The decoded voice starts 450 ms into
 * the mix. All holds, breaths, laughs and cuts use this clock. */
export const BUMBA_VOICE = 'characters/coconut-joe/bumba-man-voice.mp3';
export const BUMBA_LENGTH = 10.6;
export const BUMBA_CAPTIONS = [
  [.48,3.17,'Me thought your name was Bone Man,'],
  [3.26,5.41,'not BUMBA Man!'],
  [5.88,6.95,'Pick up your board'],
  [6.95,8.147,'and show them Utu boys'],
  [8.147,9.54,'who run things!'],
] as const;

// Keep the closed shapes separate. M holds some width, while the B in
// BUMBA compresses both cushions against the shell before the release.
const m:Weights = {viseme_A:1,mouthStretchLeft:.29,mouthPressRight:.33,mouthPressLeft:.19};
const b:Weights = {viseme_A:1,mouthPressRight:.62,mouthPressLeft:.68,mouthStretchLeft:.28,mouthStretchRight:.21};
const p:Weights = {viseme_A:1,mouthPressLeft:.81,mouthPressRight:.69,mouthShrugUpper:.35,mouthStretchRight:.25};
const n:Weights = {viseme_B:.78,viseme_H:.22,mouthRollUpper:.17,mouthUpperUpLeft:.12};
const s:Weights = {viseme_B:1,mouthStretchRight:.19,mouthRollLower:.23};
const ee:Weights = {viseme_C:.68,viseme_B:.32,mouthStretchLeft:.23,mouthUpperUpRight:.16};
const eh:Weights = {viseme_C:.64,viseme_D:.36,jawLeft:.13};
const ah:Weights = {viseme_D:.81,viseme_C:.19,mouthLowerDownLeft:.24,jawRight:.16};
const uh:Weights = {viseme_C:.86,viseme_B:.14,mouthShrugLower:.16};
const oh:Weights = {viseme_E:.91,viseme_H:.09,jawForward:.22};
const oo:Weights = {viseme_F:1,mouthPucker:.10,jawForward:.16};
const th:Weights = {viseme_H:.62,viseme_B:.38,mouthShrugLower:.34,mouthUpperUpLeft:.2};
const seal:Weights = {mouthClose:1,mouthDimpleRight:.42};

const words = layer([
  [0,{}],[.21,{}],[.379,{...m,viseme_A:.54}],[.512,m],[.689,m],
  // Mi thought yuh name was Bone Man,
  [.804,ee],[.897,{...ee,viseme_C:.53}],[.972,th],[1.096,{...ah,viseme_E:.23,viseme_D:.41}],
  [1.209,n],[1.299,{...uh,mouthFunnel:.16}],[1.415,n],[1.536,eh],[1.61,ee],
  [1.676,m],[1.718,{...m,mouthFunnel:.19}],[1.796,{...oo,viseme_F:.52,mouthPucker:.081}],[1.884,{...uh,mouthFunnel:.073}],[1.965,s],
  [2.027,{...b,mouthFunnel:.13}],[2.224,{...b,mouthFunnel:.39,mouthShrugUpper:.22}],
  [2.345,{...oh,jawOpen:.15}],[2.443,{...oh,viseme_E:.69,viseme_F:.31}],
  [2.534,{...n,mouthPucker:.25}],[2.614,m],[2.685,m],
  [2.801,{...eh,viseme_C:.39,viseme_D:.61}],[2.871,uh],[2.96,n],[3.132,seal],
  // not BUMBA Man! Sustain both B's. The cheek leads the second release.
  [3.301,n],[3.445,{...ah,viseme_D:.57,viseme_C:.43}],[3.557,th],
  [3.641,b],[3.804,{...b,cheekPuff:.27}],[3.902,{...p,cheekPuff:.44,mouthStretchLeft:.19}],
  [3.997,{...ah,jawOpen:.083,mouthFunnel:.28}],[4.055,{...uh,viseme_D:.23}],
  [4.137,{...m,cheekPuff:.16}],[4.213,{...b,cheekPuff:.27}],
  [4.302,{...ah,viseme_C:.31,viseme_D:.69}],[4.392,m],[4.439,m],
  [4.54,{...ah,viseme_D:.63,viseme_C:.37}],[4.63,eh],[4.733,n],
  // The first chuckle catches. Three pulses die away into a quick inhale.
  [4.838,{...seal,mouthClose:.74}],[4.915,{viseme_C:.67,mouthSmileLeft:.27}],
  [5.013,{...n,viseme_B:.57}],[5.146,{...ah,viseme_D:.743,jawLeft:.15}],
  [5.291,uh],[5.438,{...ah,viseme_D:.58,viseme_C:.41,jawLeft:.11}],
  [5.545,{...n,viseme_B:.41}],[5.655,{...eh,viseme_D:.347}],
  [5.753,n],[5.927,{viseme_E:.58,viseme_C:.4,jawOpen:.17,mouthUpperUpLeft:.32}],
  // Pick up yuh board. His second sentence is much quicker.
  [6.076,p],[6.127,p],[6.19,ee],[6.238,n],[6.29,uh],[6.353,p],[6.381,m],
  [6.459,{viseme_C:.69,mouthUpperUpRight:.22}],[6.529,b],[6.587,{...b,mouthFunnel:.33}],
  [6.682,{...oh,jawOpen:.107}],[6.766,{...th,mouthFunnel:.113}],
  // an’ show dem Utu boys
  [6.829,{...eh,viseme_C:.75,viseme_D:.23}],[6.919,{...n,mouthFunnel:.127}],[6.973,{...s,mouthFunnel:.49}],[7.051,{...oh,viseme_E:.73}],
  [7.098,{...oo,viseme_F:.91,mouthPucker:.052}],[7.212,{...th,mouthFunnel:.111}],[7.271,eh],[7.355,m],[7.416,{...m,mouthFunnel:.4}],
  [7.523,oo],[7.606,{...oh,viseme_E:.72,viseme_F:.26}],[7.648,{...th,mouthPucker:.51}],
  [7.728,{...oo,viseme_F:.83,mouthPucker:.067,jawForward:.21}],[7.813,{...b,mouthFunnel:.316}],[7.856,{...b,mouthFunnel:.397}],
  [7.932,{...oh,viseme_E:.748,jawOpen:.08}],[8.013,{...ee,mouthFunnel:.105}],[8.066,{...s,mouthFunnel:.148}],
  // who run tings!
  [8.177,{...oo,viseme_F:.854}],[8.211,{...oo,viseme_F:.902,jawOpen:.04}],
  [8.32,{...uh,mouthFunnel:.313}],[8.419,{...ah,viseme_D:.57,viseme_C:.43}],
  [8.525,n],[8.629,th],[8.722,{...ee,viseme_C:.92,jawOpen:.088}],
  [8.828,{...ee,mouthStretchLeft:.35,viseme_C:.71}],[8.91,n],[9.044,s],
  // A low, warm answering laugh. Finish through a soft closed grin.
  [9.153,{...seal,mouthClose:.81}],[9.333,{...eh,jawOpen:.13}],
  [9.44,n],[9.583,{...ah,viseme_C:.38,viseme_D:.59,jawRight:.19}],
  [9.728,{...n,viseme_B:.56}],[9.853,uh],[10.084,{...seal,mouthClose:.967}],
  [10.411,{}],[10.6,{}],
]);

// The near brow rises before Joe leans in. Let his brows carry the question.
// The squeezes are paired. Save the wink for the end of the reply.
const tease:Weights = {Face_Smirk:.46,browInnerUpRight:.57,browOuterUpRight:.76,eyeSquintLeft:.054,eyeSquintRight:.085,cheekSquintLeft:.34};
const wait:Weights = {Face_Smile:.13,eyeWideRight:.23,eyeWideLeft:.21,browInnerUp:.38,browOuterUpLeft:.29};
const daring:Weights = {Face_Smile:.42,browDownLeft:.21,browOuterUpRight:.58,mouthDimpleRight:.46,eyeSquintLeft:.09,eyeSquintRight:.07};
const beam:Weights = {Face_Smile:.85,eyeSquintRight:.88,eyeSquintLeft:.82,cheekSquintRight:.79,cheekSquintLeft:.79};
const doubt:Weights = {Face_Annoyed:.168,browDownLeft:.084,browKnit:.14,browOuterUpRight:.85,
  browInnerUpRight:.37,mouthFrownRight:.55,mouthDimpleRight:.24,eyeSquintLeft:.068,eyeSquintRight:.048};
const question = layer([
  [0,poses.Welcome],[.265,{...doubt,Face_Annoyed:.19,browInnerUpRight:.17}],
  [.582,{...doubt,Face_Annoyed:.36,eyeSquintRight:.18,mouthFrownRight:.61}],
  [1.027,{...doubt,browInnerUpRight:.77,eyeSquintLeft:.11}],[1.39,{...wait,eyeSquintLeft:.06,browOuterUpRight:.61,Face_Concerned:.14}],
  [1.729,{...doubt,browInnerUp:.22}],
  [2.109,{Face_Smile:.1,eyeSquintLeft:.31,eyeSquintRight:.19,browInnerUp:.21}],
  [2.361,{...wait,browOuterUpLeft:.71}],[2.791,{...tease,Face_Smile:.22}],
  [3.119,{...tease,browOuterUpRight:.94,eyeSquintLeft:.088,eyeSquintRight:.177}],
  [3.446,{...tease,Face_Smirk:.41,browKnit:.29}],
  [3.671,{...daring,Face_Smile:.23,browDownLeft:.39,browKnit:.33}],
  [3.842,{Face_Compressed:.58,browKnit:.38,browDownLeft:.41,eyeSquintLeft:.735,eyeSquintRight:.735}],
  [4.012,{...wait,eyeWideRight:.945,eyeWideLeft:.915,browOuterUpRight:.91,browInnerUp:.62}],
  [4.175,{...wait,eyeWideRight:.68,eyeWideLeft:.67,browOuterUpRight:.88}],
  [4.31,{...wait,eyeWideRight:.6,eyeWideLeft:.51,browOuterUpRight:.54,Face_Smile:.23}],
  [4.474,{...daring,browOuterUpRight:.8}],[4.644,{...beam,Face_Smile:.51,eyeSquintRight:.52,eyeSquintLeft:.52}],
  [4.873,{...beam,Face_Smile:.74}],[5.182,{...beam,Face_Smile:.98,mouthSmileLeft:.18}],
  [5.412,{...beam,browOuterUpLeft:.54}],[5.702,{...beam,Face_Smile:.78,eyeSquintRight:.69}],
  [5.909,{...wait,Face_Smile:.49,browInnerUp:.63,eyeWideLeft:.21}],
  [6.112,{...daring,eyeLookDownRight:.21,eyeLookDownLeft:.21}],[6.297,{...wait,browDownLeft:.26}],
  [6.506,{...tease,Face_Smirk:.27}],
  [6.754,{Face_Smile:.26,browOuterUpLeft:.84,eyeWideRight:.25,eyeWideLeft:.26,browInnerUp:.21}],
  [6.971,{...wait,Face_Smile:.34}],[7.143,{browOuterUpRight:.45,eyeSquintLeft:.12}],
  [7.313,daring],[7.547,{...wait,browOuterUpLeft:.76,browInnerUpRight:.37}],
  [7.847,{browKnit:.33,eyeSquintLeft:.16,eyeSquintRight:.14,browDownRight:.21}],
  [8.084,{...daring,browOuterUpRight:.24}],
  [8.244,{...wait,browOuterUpRight:.78,eyeWideRight:.38,eyeWideLeft:.33}],
  [8.449,{...daring,browDownRight:.29,browKnit:.4}],
  [8.603,{Face_Compressed:.145,browDownLeft:.37,eyeSquintLeft:.15,eyeSquintRight:.15,browDownRight:.27}],
  [8.756,{...beam,Face_Smile:.52,browInnerUp:.47,eyeSquintRight:.23,eyeSquintLeft:.23}],
  [9.046,{...beam,Face_Smile:.62,mouthSmileLeft:.18}],
  [9.338,{...beam,browOuterUpRight:.31}],[9.594,{...beam,Face_Smile:.95}],
  [9.893,{Face_Smile:.66,browOuterUpRight:.59,eyeSquintRight:.19,eyeSquintLeft:.18}],
  [10.016,{...poses.Wink,Face_Smirk:.59,Face_Smile:.49,browOuterUpRight:.73}],
  [10.115,{...poses.Wink,Face_Smirk:.52,Face_Smile:.53,browOuterUpRight:.69}],
  [10.424,poses.Welcome],[10.6,poses.Welcome],
]);
const attention = gaze([
  [0,0,0],[.128,-.42,-.53],[.352,-.45,-.5],[.472,-.83,.041],[1.081,-.41,.059],
  [1.807,-.58,.13],[2.857,-.53,.12],[3.563,-.52,.12],[4.054,-.24,.19],
  [4.58,-.51,0],[5.241,-.31,.19],[5.718,-.41,.08],[5.841,-.73,-.51],
  [6.101,-.74,-.97],[6.484,-.61,-.65],[6.702,-.42,-.11],
  [6.83,-.56,0],[6.93,.63,.07],[7.163,.47,.1],[7.629,.6,.05],[7.81,.48,.04],
  [8.002,-.71,0],[8.316,-.52,.1],[9.248,-.34,.14],[9.883,-.45,.07],[10.4,0,0],[10.6,0,0],
]);
const punctuate = blinks([
  [.277,.36,.518,0],[1.902,1.976,2.077,0,.024],
  [3.716,3.793,3.931,0,.047],
  // The laugh bends both sockets, then Joe checks the deck.
  [5.049,5.133,5.392,0,.103,.56],
  [6.824,6.891,7.043,0],
  [7.923,7.99,8.136,0],
]);
const acting = gestures([
  [0,0,0,0,0,0],[.275,-3,11,-1,-.081,.27],[.589,3,1,-9,.043,-.18],
  [1.049,-4,2,-7,.014,.13],[1.545,-2,-5,-4,.093,-.14],
  [1.96,-6,2,-1,.017,.054],[2.351,-7,-4,1.5,.097,-.22],
  [2.704,-4,3,4,-.04,.22],[2.914,-3,-1,6,.016,-.083],[3.216,3,-1,6,.04,.072],
  [3.43,7,-4,8,.066,-.1],[3.654,8,-3,7,.038,.038],[3.837,7,5,4,-.128,.49],
  [4.026,-5,-6,-4,.152,-.51],[4.181,-7,3,-6,-.079,.39],
  [4.314,-4,-4,-4,.089,-.31],[4.483,-3,4,2,-.04,.206],
  [4.677,-2,-4,4,.079,-.136],[4.896,-2,3,3,.013,.289],
  [5.18,1,-10,-3,.132,-.385],[5.323,0,3,-4,-.055,.391],
  [5.456,-2,-5,-3,.076,-.261],[5.58,-3,3,-1,-.027,.193],
  [5.692,-4,-1,1,.024,-.123],[5.791,-4,2,1,-.021,.093],
  [5.915,-5,-5,2,.084,-.192],[6.095,-6,14,-3,-.138,.39],
  [6.295,-5,9,-2,-.011,-.21],[6.481,-7,11,-5,-.04,.167],[6.701,-4,0,-2,.094,-.117],
  [6.868,-2,1,2,.032,.15],[7.082,11,-3,0,.088,-.127],
  [7.317,14,1,-3,.026,.116],[7.561,17,-3,-5,.092,-.14],[7.726,15,1,-4,.05,.07],
  [7.886,8,3,-2,-.029,.124],[8.142,-4,1,3,.018,-.14],
  [8.299,-6,-4,6,.076,.061],[8.411,-4,-6,2,.115,-.139],
  [8.574,-6,5,-2,-.081,.337],[8.755,-7,-3,-5,.102,-.332],
  [8.976,-3,3,-3,-.017,.184],[9.17,-1,-3.5,1,.048,-.108],
  [9.357,-2,-5,4,.083,-.178],[9.445,-2,3,4,-.016,.187],
  [9.586,-3,-6,3,.093,-.219],[9.744,-2,2,4,-.021,.143],
  [9.87,-4,-1,5,.021,-.081],[10.091,-7,4,8,-.017,.167],
  [10.276,-1,-.73,1,.014,-.079],[10.382,0,0,0,0,0],[10.6,0,0,0,0,0],
]);

export const challenge = {
  label:'BUMBA Man!', duration:BUMBA_LENGTH, head:acting,
  layers:[question,attention,punctuate,words],
} as const;

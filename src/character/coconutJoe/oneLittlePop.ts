import { layer } from './curves';
import type { Control, Weights } from './controls';

export const VOICE = 'characters/coconut-joe/one-little-pop.mp3';
export const DIALOGUE_LENGTH = 16.6;
export const CAPTIONS = [
  [.61,2.46,'Easy, Bone Man.'],
  [2.95,4.16,'Breathe.'],
  [4.81,6.63,'Bend your knees,'],
  [7.06,9.69,'and give the board a little pop.'],
  [10.46,11.38,'Oh!'],
  [12.24,13.05,'[chuckles]'],
  [13.71,15.99,'Say hello to the moon for me.'],
] as const;

/** Hand-timed against the released 48 kHz line. The stops lead the sound.
 * Each is a contact interval, including the final P that releases on air.
 * Give adjacent vowels different decompressions and favour one corner. */
const M:Weights = {viseme_A:1, mouthPressLeft:.29, mouthPressRight:.42, mouthStretchRight:.26};
const B:Weights = {viseme_A:1, mouthPressLeft:.58, mouthPressRight:.57, mouthStretchLeft:.29, mouthStretchRight:.27};
const roundedB:Weights = {...B,mouthStretchLeft:.13,mouthStretchRight:.09,mouthFunnel:.32,jawForward:.09};
const roundedM:Weights = {...M,mouthStretchRight:0,mouthFunnel:.67,jawForward:.17};
const P:Weights = {viseme_A:1, mouthPressLeft:.72, mouthPressRight:.8, jawForward:.34, cheekPuff:.64, mouthShrugLower:.22};
const ee:Weights = {viseme_C:.72, viseme_B:.28, mouthStretchLeft:.17, mouthUpperUpRight:.16};
const warm:Weights = {viseme_C:.61, viseme_B:.26, mouthDimpleLeft:.22, mouthRollLower:.23, jawRight:.12};
const air:Weights = {viseme_C:.53, viseme_B:.47, mouthFunnel:.22, mouthShrugLower:.09};
const s:Weights = {viseme_B:1, mouthRollLower:.19, mouthStretchRight:.13};
const n:Weights = {viseme_B:.78, viseme_H:.22, mouthRollUpper:.11};
const eh:Weights = {viseme_C:.7, viseme_D:.3, jawRight:.15};
const uh:Weights = {viseme_C:.64, viseme_B:.36, mouthShrugLower:.11};
const oh:Weights = {viseme_E:.89, viseme_H:.11, jawForward:.19};
const oo:Weights = {viseme_F:.95, viseme_E:.05, mouthPucker:.086, jawForward:.16};
const ell:Weights = {viseme_H:.91, viseme_B:.09, mouthUpperUpLeft:.18};
const v:Weights = {
  viseme_G:1, mouthUpperUpLeft:.08, mouthUpperUpRight:.12, mouthPressLeft:.32,
  mouthPressRight:.51, mouthShrugLower:.35, jawRight:.23, jawForward:.09,
};
const rest:Weights = {mouthClose:.55, mouthSmileLeft:.095};

const articulate = layer([
  [0,{}], [.27,{}], [.535,rest],
  // Easy. Let the vowel breathe before coming in for the Z.
  [.67,{...warm,jawOpen:.09}], [.83,{...warm,jawOpen:.13}],
  [1.148,warm], [1.274,{...warm,viseme_B:.58,viseme_C:.38}],
  [1.337,s], [1.38,s], [1.445,ee], [1.482,ee],
  // Bone Man. Soft M against a separate short B.
  [1.56,B], [1.6,roundedB], [1.716,oh], [1.754,{...oh,viseme_F:.10}],
  [1.804,{...n,mouthFunnel:.41}], [1.866,{...M,mouthFunnel:.19}], [1.922,M],
  [2.026,{...eh,viseme_D:.41}], [2.108,uh], [2.245,n],
  [2.38,rest], [2.715,{mouthClose:.30}], [2.884,{viseme_E:.24,mouthClose:.38}],
  // Breathe. The second half is the airy unvoiced release.
  [2.973,B], [3.046,B], [3.146,{viseme_H:.67,viseme_F:.33}],
  [3.324,air], [3.485,{...air,jawOpen:.043}], [3.602,{...air,mouthFunnel:.14}],
  [3.701,{...ell,viseme_H:.55,viseme_B:.45}], [3.82,n], [4.088,rest],
  [4.44,{mouthClose:.17}], [4.728,rest],
  // Bend your knees.
  [4.867,B], [4.92,B], [5.055,{...eh,viseme_D:.297,mouthLowerDownRight:.084}],
  [5.146,eh], [5.256,n], [5.343,s], [5.426,{viseme_H:.67,viseme_E:.33}],
  [5.506,{...oh,viseme_E:.52,viseme_H:.48}], [5.597,n], [5.655,ee],
  [5.842,{...ee,jawOpen:.135}], [6.122,ee], [6.256,s], [6.505,s],
  [6.641,rest], [6.868,{mouthClose:.29}],
  // And give the board a little...
  [7.048,rest], [7.166,uh], [7.244,uh], [7.332,n], [7.39,{viseme_H:.5,viseme_B:.5}],
  [7.466,{...warm,jawOpen:.1}], [7.517,warm], [7.574,{...v,mouthRollLower:.55}], [7.651,{...v,mouthRollLower:.52}],
  [7.685,n], [7.733,uh], [7.798,B], [7.843,roundedB],
  [7.965,{...oh,viseme_D:.08}], [8.126,oh], [8.256,{...oh,viseme_E:.45,viseme_H:.55}],
  [8.32,n], [8.398,uh], [8.509,ell], [8.605,{...warm,mouthFunnel:.147}], [8.683,n],
  [8.752,ell], [8.81,{...ell,mouthFunnel:.25}],
  // POP. Hold and load the lips, hit the AH, catch the last P.
  [8.911,P], [8.969,P], [9.104,{viseme_D:.76,viseme_E:.24,jawForward:.16}],
  [9.145,{viseme_D:.54,viseme_C:.46}], [9.25,P], [9.348,P],
  [9.441,{viseme_B:.53,mouthPucker:.11}], [9.645,{}],
  // Eyes catch the skater first. A quiet, almost whispered, Oh.
  [10.325,{}], [10.467,{viseme_E:.67}], [10.59,{...oh,viseme_D:.15}],
  [10.824,oh], [11.037,oo], [11.2,{...oo,mouthClose:.24}], [11.54,rest],
  [11.945,{mouthClose:.85}],
  // The two laughs are at 12.39 and 12.62, followed by a short inhale.
  [12.19,{mouthClose:.52}], [12.31,{}],
  [12.405,{jawOpen:.54,mouthLowerDownLeft:.13}], [12.518,{mouthClose:.39}],
  [12.628,{jawOpen:.198,jawLeft:.18}], [12.73,{mouthClose:.27}],
  [12.966,{jawOpen:.175,mouthFunnel:.12}], [13.248,{}], [13.58,rest],
  // Say hello to the moon for me. This tail is much quicker than the setup.
  [13.76,s], [13.871,s], [13.955,eh], [14.083,{...warm,mouthStretchRight:.27}],
  [14.19,uh], [14.257,{...ell,mouthFunnel:.19}], [14.353,oh], [14.423,oh],
  [14.494,{...n,mouthFunnel:.51}], [14.554,{viseme_F:.58,viseme_H:.42}],
  [14.614,{...n,mouthFunnel:.29}], [14.643,{...uh,mouthFunnel:.21}], [14.718,{...M,mouthFunnel:.34}], [14.785,roundedM],
  [14.885,oo], [15.045,{...oo,jawOpen:.075}], [15.128,{...oo,viseme_F:.50,viseme_H:.50}],
  [15.204,{...n,mouthFunnel:.37}], [15.267,{...v,mouthFunnel:.11}], [15.333,v], [15.413,{viseme_E:.63,viseme_H:.37}],
  [15.469,{viseme_H:.55,viseme_F:.31,viseme_B:.14}], [15.551,M], [15.607,M],
  [15.686,ee], [15.773,{...ee,jawOpen:.084}], [16.11,{}], [16.6,{}],
]);

/** The tissue around a contact anticipates and carries past the sound.
 * Only the A and Close channels own exact contact. Do not soften them
 * along with the surrounding muscles, especially in the fast last line. */
const support = [[-.048,.1],[-.024,.24],[0,.32],[.024,.24],[.048,.1]] as const;
export function speech(t:number, weights:Weights) {
  for (const [offset,part] of support) {
    const sample:Weights = {};
    articulate(t+offset,sample);
    for (const key of Object.keys(sample) as Control[]) {
      const stop = key==='viseme_A'||key==='mouthClose';
      const amount = stop ? Number(!offset) : part;
      weights[key] = Math.min(1,(weights[key]??0) + amount*sample[key]!);
    }
  }
}

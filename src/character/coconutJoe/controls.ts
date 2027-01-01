/** All 48 published Storm names work without a take conversion. Joe has
 * no eyeballs. Gaze leads a turn by shifting / aiming the cutouts themselves. */
export const CONTROL_GROUPS = {
  Expressions: ['Face_Smile','Face_Smirk','Face_Concerned','Face_Scared','Face_Annoyed','Face_Angry','Face_Compressed'],
  Brows: ['browInnerUp','browDownLeft','browDownRight','browOuterUpLeft','browOuterUpRight',
    'browInnerUpLeft','browInnerUpRight','browKnit'],
  Eyes: ['eyeBlinkLeft','eyeBlinkRight','eyeWideLeft','eyeWideRight','eyeSquintLeft','eyeSquintRight',
    'eyeLookInLeft','eyeLookInRight','eyeLookOutLeft','eyeLookOutRight',
    'eyeLookUpLeft','eyeLookUpRight','eyeLookDownLeft','eyeLookDownRight'],
  Cheeks: ['cheekSquintLeft','cheekSquintRight','cheekPuff','mouthDimpleLeft','mouthDimpleRight'],
  Jaw: ['jawOpen','jawForward','jawLeft','jawRight','mouthClose','mouthFunnel','mouthPucker'],
  Corners: ['mouthSmileLeft','mouthSmileRight','mouthFrownLeft','mouthFrownRight','mouthStretchLeft','mouthStretchRight'],
  Lips: ['mouthUpperUpLeft','mouthUpperUpRight','mouthLowerDownLeft','mouthLowerDownRight',
    'mouthRollUpper','mouthRollLower','mouthPressLeft','mouthPressRight','mouthShrugLower','mouthShrugUpper'],
  Speech: ['viseme_A','viseme_B','viseme_C','viseme_D','viseme_E','viseme_F','viseme_G','viseme_H'],
} as const;
export const CONTROLS = Object.values(CONTROL_GROUPS).flat();
export type Control = typeof CONTROLS[number];
export type Weights = Partial<Record<Control, number>>;

export const poses = {
  Welcome: {Face_Smile: .82, jawOpen: .184, browInnerUp: .24, mouthSmileRight: .14, browOuterUpLeft: .19},
  Listening: {Face_Smirk: .8, browOuterUpRight: .7, eyeSquintLeft: .28, eyeLookUpLeft: .2, eyeLookUpRight: .2},
  Concern: {Face_Concerned: 1, browInnerUpRight: .45, mouthFrownRight: .4, eyeWideRight: .13},
  Doubt: {Face_Annoyed: .8, browOuterUpRight: 1, mouthFrownRight: .56, mouthDimpleLeft: .93, jawLeft: .49},
  Steady: {browInnerUp: .35, eyeBlinkLeft: 1, eyeBlinkRight: 1, mouthClose: 1, mouthSmileLeft: .34, mouthSmileRight: .34},
  Wink: {Face_Smirk: 1, eyeBlinkLeft: 1, browOuterUpRight: .91, mouthSmileLeft: .55, jawOpen: .2},
  Whistle: {viseme_F: 1, mouthFunnel: .45, eyeWideLeft: .45, eyeWideRight: .55, browInnerUp: .53},
  Surprise: {Face_Scared: .8, mouthFunnel: .7, jawOpen: .36, browInnerUp: .6},
  Laugh: {Face_Smile: 1, jawOpen: .57, eyeSquintLeft: .98, eyeSquintRight: 1, cheekSquintLeft: 1, cheekSquintRight: 1, browOuterUpLeft: .44, browOuterUpRight: .55},
  Squeeze: {Face_Compressed: 1, mouthClose: 1, browKnit: 1, mouthShrugLower: .65},
} as const satisfies Record<string, Weights>;

export const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value));
export const mix = (a: number, b: number, t: number) => a + (b-a)*t;
export const smooth = (min: number, max: number, value: number) => {
  const x = clamp((value-min)/(max-min));
  return x*x*(3-2*x);
};

export function resolveFace(weights: Weights) {
  const w = (key: Control) => clamp(weights[key] || 0);
  const happy = w('Face_Smile'), wry = w('Face_Smirk'), tense = w('Face_Compressed');
  const fear = w('Face_Scared'), cross = w('Face_Angry'), irked = w('Face_Annoyed');
  const worry = w('Face_Concerned');
  // Rhubarb A-H. Closure, width, jaw and roll can peak at different times.
  // An A (M, B, P) is a constraint, even under a full laugh.
  const seal = Math.max(w('viseme_A'), w('mouthClose'));
  const b = w('viseme_B'), c = w('viseme_C'), d = w('viseme_D'), e = w('viseme_E');
  const f = w('viseme_F'), g = w('viseme_G'), h = w('viseme_H');
  const open = 1-seal;
  const round = clamp(.83*w('mouthFunnel') + w('mouthPucker') + .74*e + .96*f + .17*fear) * (1-.13*seal);
  const speak = clamp(seal + b + c + d + e + f + g + h);
  const openJaw = .87*w('jawOpen') + .50*fear + .14*worry + .08*cross + .044*wry
    + .54*happy*(1-speak) + .065*b + .39*c + .95*d + .60*e + .31*f + .055*g + .29*h;
  // Start decelerating before the hard stop. This removes a second
  // burst of speed on the final few millimetres of an M, B or P.
  const jaw = clamp(openJaw*(1-seal*seal),0,open);
  const spread = (.09*b + .11*c + .045*d + .018*h - .03*g);
  const shove = .11*(w('jawLeft') - w('jawRight')) - .039*wry;
  const puff = w('cheekPuff');
  const press = .5*(w('mouthPressLeft') + w('mouthPressRight'));
  const rollTop = clamp(w('mouthRollUpper') + .34*b + .28*h + .24*seal);
  const rollBot = clamp(w('mouthRollLower') + .9*g + .15*b + .15*seal);
  const push = .12*w('jawForward') + .20*w('mouthPucker') + .095*round;
  function side(which: 'Left' | 'Right') {
    const isLeft = which === 'Left';
    const smile = w('mouthSmile' + which as Control);
    const dimple = w('mouthDimple' + which as Control);
    const frown = w('mouthFrown' + which as Control);
    const grin = clamp(.8*happy + smile + (isLeft ? .86 : -.21)*wry, -.3, 1.2);
    const cheek = clamp(w('cheekSquint' + which as Control) + .53*grin + .33*puff + .26*dimple + .65*tense);
    const wide = clamp(w('eyeWide' + which as Control) + .86*fear + .18*worry);
    const squint = clamp(w('eyeSquint' + which as Control) + .22*cheek + .88*tense
      + .45*irked + .31*cross + (isLeft ? .079 : 0)*wry);
    const blink = w('eyeBlink' + which as Control);
    const crescent = smooth(.29,.94,squint)*smooth(.24,.88,cheek)*(1-blink);
    const lookX = w('eyeLookOut' + which as Control) - w('eyeLookIn' + which as Control);
    const lookY = w('eyeLookUp' + which as Control) - w('eyeLookDown' + which as Control);
    const down = clamp(w('browDown' + which as Control) + .84*cross + (isLeft ? .77 : .35)*irked + .55*tense);
    const inner = clamp(.7*w('browInnerUp') + .67*w('browInnerUp' + which as Control)
      + .8*worry + .68*fear - down - .13*blink, -1, 1);
    const outer = clamp(w('browOuterUp' + which as Control) + (isLeft ? -.1 : .6)*wry
      + .64*fear - .38*worry - .18*down - .13*blink, -1, 1);
    const width = mix(clamp(.569 + .099*grin + .08*dimple + spread + .147*w('mouthStretch' + which as Control)
      - .045*fear - .06*seal - .064*tense, .43, .827), .14, round*(1+.53*round*(1-round)));
    const lift = clamp((.149 + .153*grin + .052*dimple - .24*frown - .145*worry - .15*cross
      - .079*irked - .125*fear - .082*tense - .06*seal - .054*d - .028*b - .133*g)*(1-round)*(1-.83*smooth(.22,.76,round)), -.22, .259);
    return {
      width, lift, dimple, cheek, wide, squint, blink, crescent, lookX, lookY, down, inner, outer,
      press: w('mouthPress' + which as Control),
      upper: w('mouthUpperUp' + which as Control)*open,
      lower: w('mouthLowerDown' + which as Control)*open,
    };
  }
  const left = side('Left'), right = side('Right');
  // The gathered fibres above each temple pull on the tie. Keep the
  // pin rigid and carry less of this lift through to the free ends.
  const tug = (p:typeof left) => clamp(.093*p.wide+.052*p.inner+.038*p.outer+.028*p.lookY,0,.151);
  const knotLift = .68*Math.max(tug(left),tug(right))+.32*Math.min(tug(left),tug(right));
  return {
    left, right, knotLift, jaw, round, shove, puff, rollTop, rollBot, push,
    knit: clamp(w('browKnit') + .57*cross + .26*tense), seal, tense,
    aperture: open * (1 - .9*press), shrugLower: w('mouthShrugLower'), shrugUpper: w('mouthShrugUpper'),
    purse: w('mouthPucker'), bite: g, trill: h, funnel: w('mouthFunnel'),
  };
}

export type Face = ReturnType<typeof resolveFace>;
export type Side = Face['left'];

import * as THREE from 'three';
import { createAnimationClip } from './document';
import type { AnimationClip, PoseBuffer, RigDefinition, QuaternionTuple, Vec3Tuple } from './types';

/** Presentation tuning only. Launch impulse, gravity and steering stay in Player. */
export const LAUNCH_JUMP = {
  pushSeconds: .24,
  slamSeconds: .84,
  riseLoopAt: .94,
  gatherSeconds: .42,
  loopSeconds: 1.8,
  minimumCameraWeight: .12,
  waistPivot: .78,
  pedalHipSwing: .44,
  pedalKneeSwing: .56,
  pedalKneeLag: .13,
  pedalRiseCycles: .70,
  pedalRiseBlend: .56,
  pedalRiseStart: .22,
} as const;
export const LAUNCH_CLIPS = {
  rise: 'player.launch-rise', float: 'player.launch-float', gather: 'player.launch-gather',
  boardRise: 'player.launch-board-rise', boardFloat: 'player.launch-board-float', boardGather: 'player.launch-board-gather',
  slam: 'player.launch-slam',
} as const;
export type LaunchClipId = typeof LAUNCH_CLIPS[keyof typeof LAUNCH_CLIPS];
export interface LaunchPresentation {
  id: number;
  strength: number;
  elapsed: number;
  rise: number;
  gather: number;
  verticalSpeed: number;
  board: boolean;
  /** Ordinary contact without a held jump, slam or subsequent air pop. */
  regular?: {deckY: number; rounding: number};
  /** Only the first rise after a belly-first impact. */
  slamProgress?: number;
}
export function launchRiseProgress(elapsed: number, speed: number, initialSpeed: number, riseSeconds = Infinity, variableRate = false): number {
  // Let the knees load with the ropes before the full extension.
  const push = Math.max(.001, Math.min(LAUNCH_JUMP.pushSeconds, .22 * riseSeconds));
  if (elapsed < push) {
    const t = Math.max(0, elapsed / push);
    return .22 * t * (.65 + .35 * t);
  }
  // On a retimed arc, speed changes fastest just as the turn enters the
  // float. Keep both halves on the same clock without delaying a bonk.
  const ascent = variableRate && speed > 0 ? elapsed / riseSeconds : Math.max(0, 1 - speed / Math.max(1, initialSpeed));
  const pushFraction = ascent * push / elapsed;
  return Math.min(1, .22 + .78 * Math.max(0, ascent - pushFraction) / Math.max(.01, LAUNCH_JUMP.riseLoopAt - pushFraction));
}
export function launchClip(p: LaunchPresentation): LaunchClipId {
  if (p.gather > 0) return p.board ? LAUNCH_CLIPS.boardGather : LAUNCH_CLIPS.gather;
  if (p.slamProgress !== undefined) return LAUNCH_CLIPS.slam;
  if (p.rise < 1) return p.board ? LAUNCH_CLIPS.boardRise : LAUNCH_CLIPS.rise;
  return p.board ? LAUNCH_CLIPS.boardFloat : LAUNCH_CLIPS.float;
}
export const isLaunchClip = (id: string | null): boolean => !!id?.startsWith('player.launch-');

/** Live pose adjustment leaves saved animation curves intact. */
export function tuneLaunchBackLean(pose:PoseBuffer,amount:number,rig:RigDefinition):PoseBuffer {
  const joints={...pose.joints},scale=THREE.MathUtils.clamp(amount,0,1);
  for(const semantic of ['root','spine','chest','neck','head']){
    const canonical=rig.joints.find(j=>j.id===semantic||j.aliases?.includes(semantic))?.id??semantic;
    const id=joints[canonical]?canonical:semantic,source=joints[id];
    if(!source?.quaternion)continue;
    const e=new THREE.Euler().setFromQuaternion(new THREE.Quaternion(...source.quaternion),'XYZ');
    if(e.x>=0)continue;
    const previous=e.x;e.x*=scale;
    const joint={...source,quaternion:new THREE.Quaternion().setFromEuler(e).toArray() as QuaternionTuple};
    if(semantic==='root'&&source.position)joint.position=[source.position[0],
      source.position[1]+LAUNCH_JUMP.waistPivot*(Math.cos(previous)-Math.cos(e.x)),
      source.position[2]+LAUNCH_JUMP.waistPivot*(Math.sin(previous)-Math.sin(e.x))];
    joints[id]=joint;
  }
  return {...pose,joints};
}

/** Keep even crossed live sliders inside a finite turn window. */
export function launchSomersaultWindow(startPercent:number,deadlinePercent:number,endPercent:number) {
  const end=THREE.MathUtils.clamp(endPercent/100,.05,1);
  return {start:THREE.MathUtils.clamp(startPercent/100,0,end-.05),
    deadline:THREE.MathUtils.clamp(deadlinePercent/100,0,end-.05),end};
}

const smooth = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t*t*(3-2*t); };

/** Carry the full-length turn through the apex. The rise pose stops at the
 * float, so continue its clock there without retiming the pedal or flight. */
export function launchSomersaultPose(launch: LaunchPresentation, riseSeconds: number,
  start: number, end: number, easing: number) {
  const push = Math.min(LAUNCH_JUMP.pushSeconds, .22 * riseSeconds);
  const floatAt = LAUNCH_JUMP.riseLoopAt * riseSeconds;
  const secondsPerRise = Math.max(.01, (floatAt - push) / .78);
  // Hitting the underside of a ledge can zero the vertical speed mid-tuck.
  // The float clip can start then, but the mounted turn must still reach
  // its apex on its own clock so a grab inherits the actual rotation.
  const sinceFloat = (launch.elapsed - floatAt) / secondsPerRise;
  const rise = launch.rise + (launch.board && launch.rise === 1 ? sinceFloat : Math.max(0, sinceFloat));
  const span = Math.max(.05, end - start);
  // Earlier finishes are explicit rise cues. The full window gets up to
  // ten extra frames, leaving room for a small counter-swing before landing.
  const duration = span * secondsPerRise;
  const finish = duration + (end === 1 ? Math.min(.17, .22 * duration) : 0);
  const elapsed = (rise - start) * secondsPerRise;
  const progress = THREE.MathUtils.clamp(elapsed / finish, 0, 1);
  const after = elapsed - finish;
  const ease = THREE.MathUtils.clamp(easing, 0, 1);
  // Keep progress monotone for the action clock. Only the posed angle rocks
  // past upright and back, with zero velocity at both reversals and rest.
  const overshoot = 11 - 12.75 * smooth(after / .16) + 1.75 * smooth((after - .16) / .1);
  const angle = 2 * Math.PI * THREE.MathUtils.lerp(progress, smooth(progress), ease) +
    THREE.MathUtils.degToRad(overshoot) * ease * smooth(progress) * (1 - smooth(launch.gather));
  return { progress, angle };
}

/** A vertical spring opens up through the shoulders. Keep the authored load,
 * push and per-segment stretch, but carry the chest over the feet instead of
 * throwing it into the traveling somersault. One clock spans all three clips. */
export function balanceVerticalBounce(pose: PoseBuffer, rig: RigDefinition, weight: number,
  rise: number, gather: number, elapsed: number): PoseBuffer {
  const joints = {...pose.joints};
  const land = smooth(gather);
  const open = smooth((rise - .07) / .35) * (1 - land);
  const float = smooth((rise - .25) / .68) * (1 - land);
  const phase = 2 * Math.PI * elapsed / LAUNCH_JUMP.loopSeconds;
  const sway = Math.sin(phase);
  const bend = (name: string, angle: number, strength = 1) => {
    if (!strength) return;
    const id = joints[name] ? name : rig.joints.find(j => j.aliases?.includes(name))?.id;
    if (!id) return;
    const source = joints[id];
    if (!source?.quaternion) return;
    const q = new THREE.Quaternion(...source.quaternion);
    const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');
    const before = e.x;
    e.x = THREE.MathUtils.lerp(before, angle, strength * weight);
    const joint = {...source, quaternion: q.setFromEuler(e).toArray() as QuaternionTuple};
    if (name === 'root' && source.position) {
      const [x, y, z] = source.position;
      joint.position = [x, y + LAUNCH_JUMP.waistPivot * (Math.cos(before) - Math.cos(e.x)),
        z + LAUNCH_JUMP.waistPivot * (Math.sin(before) - Math.sin(e.x))];
    }
    joints[id] = joint;
  };
  bend('root', .05 - .09 * open + float * (.04 + .025 * sway));
  bend('hips', -.025 * float, .75);
  bend('spine', .11 * (1 - open) - .045 * (open - float), .88);
  bend('chest', .05 * (1 - open) + .025 * float * Math.sin(phase - .4), .84);
  bend('neck', -.055 * (1 - open), .88);
  bend('head', -.09 * (1 - open) + .045 * float * Math.sin(phase - .85), .9);
  // Let the two knees trail the push at slightly different times. Board
  // launches only supply upper-body channels, leaving both shoes to deck IK.
  for (const side of ['Left', 'Right']) {
    const lead = side === 'Left' ? 1 : -1;
    bend('shoulder' + side, -.24 - lead * .24 * Math.sin(phase + .3), .69 * open);
    bend('elbow' + side, -.68 + .15 * Math.sin(phase - .6 - lead * .45), .52 * open);
    bend('hip' + side, -.30 - .21 * lead * Math.sin(phase + .52), .8 * float);
    bend('knee' + side, .70 + .23 * lead * Math.sin(phase - .08), .8 * float);
    bend('ankle' + side, -.10 - .14 * lead * Math.sin(phase - .45), .74 * float);
  }
  return {...pose, joints};
}

const PHASE = [0, .065, .22, .46, .72, 1];
/** Monotone Hermite: rounded arcs without stops at every key or angular overshoot. */
function curve(values: number[], p: number): number {
  let i=0; while(i<PHASE.length-2 && p>PHASE[i+1])i++;
  const span=PHASE[i+1]-PHASE[i],t=Math.max(0,Math.min(1,(p-PHASE[i])/span));
  const slope=(n:number)=>{
    if(n===0||n===PHASE.length-1)return 0;
    const a=(values[n]-values[n-1])/(PHASE[n]-PHASE[n-1]), b=(values[n+1]-values[n])/(PHASE[n+1]-PHASE[n]);
    return a*b<=0?0:2*a*b/(a+b);
  };
  return (2*t*t*t-3*t*t+1)*values[i]+(t*t*t-2*t*t+t)*span*slope(i)+
    (-2*t*t*t+3*t*t)*values[i+1]+(t*t*t-t*t)*span*slope(i+1);
}

/** Authored reconstruction from the boss footage, not copied asset curves.
 * Each board variant deliberately contains no root/hips/leg keys: deck IK owns them. */
function build(rigId: string, phase: 'rise' | 'float' | 'gather', board: boolean, includeTorsoRoot: boolean): AnimationClip {
  const id = phase==='rise' ? (board?LAUNCH_CLIPS.boardRise:LAUNCH_CLIPS.rise) : phase==='float'
    ? (board?LAUNCH_CLIPS.boardFloat:LAUNCH_CLIPS.float) : (board?LAUNCH_CLIPS.boardGather:LAUNCH_CLIPS.gather);
  const clip=createAnimationClip({id, rigId, name:`Launch · ${board?'Board ':''}${phase==='rise'?'Load / Extend / Open':phase==='float'?'Airborne Float':'Landing Gather'}`,
    duration:phase==='float'?LAUNCH_JUMP.loopSeconds:1});
  clip.loop.mode=phase==='float'?'loop':'once';
  const samples=Array.from({length:65},(_,i)=>i/64);
  const rotation=(joint:string,fn:(p:number)=>Vec3Tuple)=>{
    const trackId=`${id}:${joint}:rotation`;
    clip.tracks.push({id:trackId,kind:'quaternion',target:joint,keys:samples.map((p,i)=>({
      id:`${trackId}:${i}`,time:p*clip.duration,interpolation:'linear',
      value:new THREE.Quaternion().setFromEuler(new THREE.Euler(...fn(p),'XYZ')).toArray() as QuaternionTuple,
    }))});
  };
  const position=(joint:string,fn:(p:number)=>Vec3Tuple)=>{
    const trackId=`${id}:${joint}:position`;
    clip.tracks.push({id:trackId,kind:'position',target:joint,keys:samples.map((p,i)=>({
      id:`${trackId}:${i}`,time:p*clip.duration,interpolation:'linear',value:fn(p),
    }))});
  };
  const wave=(p:number,lag=0)=>Math.sin(2*Math.PI*(p-lag));
  const beat=(p:number,keys:number[],idle:number,amp=0,lag=0,catchValue=idle)=>phase==='rise'
    ?curve(keys,p):phase==='float'?idle+amp*wave(p,lag):THREE.MathUtils.lerp(idle,catchValue,smooth(p));
  const pedal=(p:number,keys:number[],idle:number,amp:number,lag:number,catchValue:number)=>{
    // One broad exchange of the leading leg through the turn. Keep the
    // ankle following the knee across the seam, wherever the pedal ends.
    const span=LAUNCH_JUMP.pedalRiseCycles;
    const start=(1-span)/2;
    if(phase==='float')return idle+amp*wave(start+span+p,lag);
    if(phase==='gather')return beat(p,keys,idle,amp,lag,catchValue);
    const cycle=Math.max(0,(p-LAUNCH_JUMP.pedalRiseStart)/(1-LAUNCH_JUMP.pedalRiseStart));
    return THREE.MathUtils.lerp(curve(keys,p),idle+amp*wave(start+cycle*span,lag),
      smooth(cycle/LAUNCH_JUMP.pedalRiseBlend));
  };
  const pitch=(p:number)=>beat(p,[.04,.15,-.18,-.64,.08,.64],.64,.065,0,.02);
  if(!board){
    rotation('root',p=>[pitch(p),0,phase==='float'?.055*wave(p,.18):0]);
    position('root',p=>{
      const a=pitch(p),load=phase==='rise'?curve([0,-.22,.05,.02,0,0],p):phase==='gather'?-.06*smooth(p):0;
      return [0,LAUNCH_JUMP.waistPivot*(1-Math.cos(a))+load,-LAUNCH_JUMP.waistPivot*Math.sin(a)];
    });
    rotation('hips',p=>[beat(p,[0,-.12,.02,.06,-.02,-.06],-.06,.04,.18,0),0,phase==='float'?.045*wave(p,.3):0]);
  }
  if(includeTorsoRoot)rotation('torsoRoot',()=>[0,0,0]);
  rotation('spine',p=>[beat(p,[.05,.24,-.16,-.25,-.10,.10],.10,.07,.07,.18)*(board?.65:1),
    phase==='float'?.08*wave(p,.2):0,phase==='float'?.06*wave(p,.1):0]);
  rotation('chest',p=>[beat(p,[.02,.12,-.08,-.16,.02,.06],.06,.045,.14,.05),
    phase==='float'?-.06*wave(p,.27):0,0]);
  rotation('neck',p=>[beat(p,[-.04,.10,-.08,-.16,-.12,-.18],-.18,.035,.18,-.08),0,0]);
  rotation('head',p=>[beat(p,[0,.12,-.18,-.30,-.18,-.26],-.26,.055,.23,-.12),
    phase==='float'?.10*wave(p,.34):0,phase==='float'?-.045*wave(p,.12):0]);
  for(const [side,sign,lag] of [['Left',1,0],['Right',-1,.28]] as const){
    rotation(`clavicle${side}`,p=>[0,0,sign*beat(p,[0,-.04,.04,.15,.12,.10],.10,.045,lag)]);
    rotation(`shoulder${side}`,p=>[
      beat(p,[-.20,-.70,.35,-.35,-1.2+(sign>0?.3:0),-.55],-.55,.30,lag,.10),
      sign*beat(p,[.05,.05,.08,.15,.10,.12],.12,.08,lag+.15,.05),
      sign*beat(p,[.20,.30,.22,1.30,1.15,1.08],1.08,.22,lag+.08,.45),
    ]);
    rotation(`elbow${side}`,p=>[beat(p,[-.55,-1.30,-.18,-.70,-1.35,-1.04],-1.04,.30,lag+.10,-.62),0,sign*.12]);
    rotation(`wrist${side}`,p=>[beat(p,[.10,.24,-.22,-.05,.32,.20],.20,.20,lag+.19,.04),
      sign*.12,sign*beat(p,[0,.08,-.12,-.22,.12,.05],.05,.12,lag+.23,0)]);
    for(const [finger,delay] of [['Index',0],['Middle',.035],['Outer',.07]] as const)
      for(const [segment,scale] of [['Proximal',1],['Middle',1.2],['Distal',.9]] as const)
        rotation(`finger${finger}${segment}${side}`,p=>[
          scale*beat(p,[.18,.45,.08,.18,.32,.24],.24,.10,lag+.23+delay,.20),0,0]);
    if(!board){
      // Half a cycle between legs; the delayed knee fold makes each shoe
      // sweep an oval through push, recovery and lift instead of kicking.
      const pedalLag=side==='Left'?0:.5;
      rotation(`hip${side}`,p=>[pedal(p,[-.18,-1.05,.04,.20,-.35,-.27],-.38,LAUNCH_JUMP.pedalHipSwing,pedalLag,-.43),
        sign*.06,sign*beat(p,[.05,.08,.03,.12,.18,.18],.18,.055,lag,.08)]);
      rotation(`knee${side}`,p=>[pedal(p,[.35,1.75,.10,.48,1.30,1.12],1.06,LAUNCH_JUMP.pedalKneeSwing,pedalLag+LAUNCH_JUMP.pedalKneeLag,.85),0,0]);
      rotation(`ankle${side}`,p=>[pedal(p,[-.17,-.48,.28,.18,-.12,-.20],-.20,.20,pedalLag+.24,-.37),0,sign*.04]);
      rotation(`toe${side}`,p=>[pedal(p,[0,.10,-.15,-.08,0,.02],.02,.09,pedalLag+.30,0),0,0]);
    }
  }
  clip.tags=['player','launch','trampoline','squash-stretch',phase];
  clip.metadata={progressSource:phase==='float'?'elapsed-time':'gameplay-actionProgress',
    rootMotion:'presentation waist pivot only; world translation belongs to gameplay',
    motionDesign:'footage reconstruction: load, extend, backward opening, asymmetric float, landing gather',
    ...(board?{launchUpperBodyOnly:true}:{}),
    ...(!board&&phase!=='gather'?{launchPedalRevision:2}:{}),
  };
  if(phase==='rise')clip.markers=[['compression',.065],['push',.22],['open',.46],['float',1]].map(([name,p])=>({id:`${id}:${name}`,name:String(name),time:Number(p)}));
  return clip;
}
export function buildLaunchClips(rigId:string,includeTorsoRoot=true):AnimationClip[]{
  return [false,true].flatMap(board=>(['rise','float','gather'] as const).map(phase=>build(rigId,phase,board,includeTorsoRoot)));
}

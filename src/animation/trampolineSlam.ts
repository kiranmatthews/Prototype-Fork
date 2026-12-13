import * as THREE from 'three';
import { createAnimationClip } from './document';
import { characterElasticityAmplitudes, CHARACTER_ELASTICITY_REVISION, ELASTIC_LENGTH_CONTROLS } from './elasticity';
import { LAUNCH_CLIPS, LAUNCH_JUMP } from './launchJump';
import { curve, type Key } from './pancakeSlam';
import type { AnimationClip, QuaternionTuple, Vec3Tuple } from './types';

/** Continuation of the pancake dive. The net pushes through the belly first.
 * The hands and feet slap down behind it, then fold in to finish the forward
 * rotation in the air. Keep pitch unwrapped until sampling the joint keys. */
export function buildTrampolineSlamClip(rigId: string, hipsY = .908): AnimationClip {
  const id = LAUNCH_CLIPS.slam, duration = LAUNCH_JUMP.slamSeconds;
  const clip = createAnimationClip({id, rigId, name:'Trampoline · belly flop and spring flip', duration});
  clip.loop.mode = 'once';
  clip.loop.seamless = false;
  clip.tags = ['player','launch','trampoline','slam','squash-stretch'];
  clip.metadata = {progressSource:'gameplay-actionProgress', elasticityProfile:'pancake-slam',
    elasticityRevision:CHARACTER_ELASTICITY_REVISION};
  const beats = {contact:0, spread:.085, recoil:.19, tuck:.41, inverted:.505, open:.72, settle:1};
  clip.markers = Object.entries(beats).map(([name,phase])=>({id:id+':'+name, name, time:phase*duration}));

  const samples = Array.from({length:101}, (_,i)=>i/100);
  type Channel = (t:number)=>number;
  const zero = ()=>0;
  const keys = (...points:Key[])=>curve(points);
  const rotation = (target:string, x:Channel, y:Channel=zero, z:Channel=zero, lag=0) => {
    const rad = THREE.MathUtils.degToRad;
    clip.tracks.push({kind:'quaternion', id:id+':'+target, target, keys:samples.map((phase,i)=>{
      const t=phase-lag;
      const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(rad(x(t)),rad(y(t)),rad(z(t))));
      return {id:target+':'+i, time:phase*duration, interpolation:'linear' as const, value:q.toArray() as QuaternionTuple};
    })});
  };

  // The pelvis stays low through the spread. Lift the centre of the tuck,
  // then give that lift back as the legs unroll. The web owns world travel.
  const pelvis=keys([0,.49,'out'],[.067,.058],[.117,.043],[.23,.40],[.36,.72],[.54,.85],[.73,.86],[.85,.93],[1,hipsY]);
  const drift=keys([0,0],[.18,0],[.41,-.08],[.58,.045],[.8,.02],[1,0]);
  clip.tracks.push({id:id+':height',kind:'position',target:'root',keys:samples.map((p,i)=>({
    id:'height:'+i,time:p*duration,interpolation:'linear' as const,value:[0,pelvis(p)-hipsY,drift(p)] as Vec3Tuple,
  }))});
  rotation('root',zero);
  rotation('hips',keys([0,91],[.075,89],[.19,84],[.31,101],[.41,137],[.51,204],[.63,294],[.74,350],[.835,368],[.94,358],[1,360]));
  rotation('spine',keys([0,0],[.08,3],[.21,-11],[.37,13],[.5,22],[.65,16],[.8,-7],[1,0]));
  rotation('chest',keys([0,-6],[.085,2],[.22,-15],[.37,17],[.51,29],[.64,21],[.82,-9],[1,0]));
  rotation('neck',keys([0,-40],[.085,-24],[.225,-43],[.39,14],[.54,27],[.69,6],[.85,-13],[1,-6]));
  rotation('head',keys([0,0],[.105,6],[.23,-5],[.405,12],[.63,5],[.83,-11],[1,-4]));

  for (const [side,s] of [['Left',1],['Right',-1]] as const) {
    const delay=s*.009;
    const mirror=(f:Channel)=>(t:number)=>s*f(t);
    // Broad flat palms, a backward sweep, then elbows around the shins.
    rotation('shoulder'+side,
      keys([0,0],[.11,3],[.215,25],[.36,-16],[.48,-23],[.6,-22],[.77,-83],[.875,-42],[1,-34]),
      mirror(keys([0,27],[.09,-4,'hit'],[.19,14],[.36,1],[.49,-32],[.605,-31],[.78,15],[1,6])),
      mirror(keys([0,118],[.09,112],[.205,125],[.37,56],[.5,28],[.61,27],[.79,91],[.91,74],[1,63])),delay);
    rotation('elbow'+side,keys([0,-20],[.105,-4,'hit'],[.225,-23],[.36,-42],[.49,-56],[.605,-63],[.8,-31],[1,-58]),zero,zero,.012+delay);
    rotation('wrist'+side,keys([0,0],[.11,-9],[.24,24],[.49,0],[.79,-16],[1,8]),
      mirror(keys([0,90],[.19,90],[.43,18],[.73,2],[1,7])),zero,.024+delay);
    // The heels flick up after the slap. One shoe leads on exit so the
    // ordinary launch's alternating leg sweep has already started.
    rotation('hip'+side,
      keys([0,14],[.094,-7],[.218,16],[.355,-43],[.49,-111],[.58,-117],[.72,-72+s*12],[.86,-13+s*20],[1,-19+s*16]),
      zero,mirror(keys([0,26],[.10,30],[.24,23],[.445,12],[.61,11],[.84,14],[1,10])),-delay);
    rotation('knee'+side,keys([0,26],[.095,4],[.235,53],[.39,106],[.53,145],[.64,137],[.81,44-s*16],[1,59-s*20]),zero,zero,.015-delay);
    rotation('ankle'+side,keys([0,70],[.095,79],[.24,43],[.395,-6],[.55,-22],[.77,9],[1,-12]),zero,zero,.029-delay);
  }

  // As on the floor slam, the torso compresses while the limbs reach.
  const squash=characterElasticityAmplitudes('pancake-slam');
  const reach=characterElasticityAmplitudes('pancake-slam-impact');
  const torso=keys([0,.2],[.065,-1],[.205,.45],[.49,-.78],[.615,-.67],[.82,.53],[.955,-.09],[1,0]);
  const arms=keys([0,.55],[.09,.72],[.22,.4],[.485,-.52],[.61,-.5],[.82,.43],[1,0]);
  const legs=keys([0,.51],[.10,.72],[.23,.25],[.51,-.64],[.62,-.55],[.86,.44],[1,0]);
  for (const [target,part] of ELASTIC_LENGTH_CONTROLS) {
    const beat=part===0?torso:part<3?arms:legs;
    clip.tracks.push({id:id+':'+target,kind:'scalar',target,keys:samples.map((p,i)=>{
      const load=beat(p);
      return {id:target+':'+i,time:p*duration,interpolation:'linear' as const,
        value:1+load*(part===0||load<0?squash[part]:reach[part])};
    })});
  }
  return clip;
}

import { characterElasticityAmplitudes } from '../animation/elasticity';
import { sampleFrogHop } from './frogHop';
import { ENEMY_LEGS, type EnemyAnimationFrame, type EnemyKind, type EnemyLeg } from './types';
import { ENEMY_MOTION } from './motion';
import { BULL } from './bull';

export interface EnemyElasticityProfile {
  idle: number;
  walk: number;
  anticipation: number;
  rebound: number;
  landing: number;
  defeat: number;
  defeatDuration?: number;
}
/** Editable per-species strengths applied to the shared character profiles.
 * Mechanical foes flex mounts and joints; their metal shells stay rigid. */
export const ENEMY_ELASTICITY_PROFILES: Record<EnemyKind,EnemyElasticityProfile> = {
  moa:     {idle:1.2,walk:1.65,anticipation:1.3,rebound:1.4,landing:1,defeat:1.2},
  grunt:   {idle:1,walk:1,anticipation:1,rebound:1,landing:1,defeat:1},
  spiker:  {idle:.7,walk:.8,anticipation:.8,rebound:.8,landing:.8,defeat:.8},
  turtle:  {idle:.45,walk:.6,anticipation:.7,rebound:.7,landing:.6,defeat:.7},
  charger: {idle:.8,walk:.9,anticipation:1.35,rebound:1.2,landing:1,defeat:1.1},
  hopper:  {idle:1.25,walk:1.2,anticipation:1.7,rebound:1.7,landing:1.6,defeat:1.3},
  floater: {idle:.55,walk:.6,anticipation:.8,rebound:.9,landing:.4,defeat:.7},
  sentry:  {idle:.3,walk:0,anticipation:.55,rebound:.65,landing:0,defeat:.5},
  spinner: {idle:.2,walk:0,anticipation:.35,rebound:.5,landing:0,defeat:.4},
  carrier: {idle:.7,walk:.9,anticipation:1,rebound:1.4,landing:1,defeat:1},
  leaper:  {idle:1,walk:1,anticipation:1.3,rebound:1.5,landing:1.2,defeat:1.2},
  snapper: {idle:1,walk:0,anticipation:1.6,rebound:1.5,landing:.8,defeat:1.35},
  ironback:{idle:.35,walk:.55,anticipation:.85,rebound:.9,landing:.6,defeat:.85},
  burrower:{idle:.9,walk:0,anticipation:1.2,rebound:1.6,landing:1.25,defeat:1},
  hunter:  {idle:1,walk:1.15,anticipation:1.45,rebound:1.3,landing:1,defeat:1.35,defeatDuration:.65},
  mortar:  {idle:.3,walk:0,anticipation:.65,rebound:1.1,landing:0,defeat:.55},
  diver:   {idle:.6,walk:0,anticipation:.75,rebound:1.1,landing:1.4,defeat:.9},
  sweeper: {idle:.2,walk:0,anticipation:.45,rebound:.65,landing:0,defeat:.5},
  pouncer: {idle:1.1,walk:0,anticipation:1.9,rebound:1.8,landing:1.85,defeat:1.4,defeatDuration:.215},
  skimmer: {idle:1,walk:0,anticipation:1.2,rebound:1.6,landing:1,defeat:1.2},
  shade:   {idle:.55,walk:0,anticipation:.75,rebound:1.3,landing:.9,defeat:.85},
  keeper:  {idle:.35,walk:0,anticipation:1.25,rebound:1.2,landing:1.1,defeat:.8},
};
const LANDINGS: Partial<Record<EnemyKind,number>> = {
  grunt:.2, snapper:.29, spiker:.25, charger:.46, hopper:.23, pouncer:.35,
  floater:.34, shade:.43, diver:.33, hunter:.55, keeper:.50, burrower:.17,
};
/** The guardian's arm/leg segments share the editable character curves. */
export const TRIBAL_GUARDIAN_ELASTICITY_PROFILE: EnemyElasticityProfile = {
  idle:1.15,walk:1.4,anticipation:1,rebound:1.3,landing:1.2,defeat:1.35,defeatDuration:.65,
};
export interface EnemyElasticitySample {
  torso: number;
  legs: Record<EnemyLeg,{upper:number;lower:number}>;
}
const clamp01=(v:number)=>Math.max(0,Math.min(1,v));
const smooth=(v:number)=>{const t=clamp01(v);return t*t*(3-2*t);};
const SHARED={idle:characterElasticityAmplitudes('idle'),walk:characterElasticityAmplitudes('walk'),
  jump:characterElasticityAmplitudes('jump'),death:characterElasticityAmplitudes('death')};
/** Finite compression, rebound and settle. Exactly zero at and past duration. */
export function enemyElasticPulse(time:number,duration:number):number {
  if(time<=0||time>=duration)return 0;
  const t=time/duration;
  const keys:readonly (readonly [number,number])[]=[[0,0],[.24,-1],[.55,.55],[.78,-.15],[1,0]];
  for(let i=1;i<keys.length;i++)if(t<=keys[i][0]){
    const a=keys[i-1],b=keys[i],u=smooth((t-a[0])/(b[0]-a[0]));
    return a[1]+(b[1]-a[1])*u;
  }
  return 0;
}
/** One impact, an overshoot and a smaller after-wobble; settles exactly. */
export const TURTLE_SHELL_BOUNCE = {duration:.70, squash:2.6, upper:1.5, lower:1.6,
  head:.34, flail:.72, rock:.095};
export function sampleTurtleShellBounce(time=-1):{pulse:number;wiggle:number} {
  if(time<0||time>=TURTLE_SHELL_BOUNCE.duration)return {pulse:0,wiggle:0};
  const pulse=enemyElasticPulse(time,.34)+.18*enemyElasticPulse(time-.32,.36);
  const envelope=smooth(time/.045)*(1-smooth(time/TURTLE_SHELL_BOUNCE.duration));
  return {pulse,wiggle:Math.sin(time*Math.PI*12)*envelope};
}
/** Segment ratios only. Never returns a scale for the actor or whole rig. */
export function sampleEnemyElasticity(kind:EnemyKind,frame:EnemyAnimationFrame,
  phase:number,planted:Partial<Record<EnemyLeg,boolean>>={},defeatTime=0,
  profile=ENEMY_ELASTICITY_PROFILES[kind]):EnemyElasticitySample {
  // Landing still reports the last airborne horizontal displacement. A frog
  // never walks: that one frame must retain its idle/landing deformation.
  const moving=frame.speed>.05&&frame.grounded&&frame.alive&&kind!=='hopper'&&kind!=='pouncer';
  const amplitudes=moving?SHARED.walk:SHARED.idle;
  const strength=moving?profile.walk:profile.idle;
  const idleHz=kind==='moa'?.9:ENEMY_MOTION[kind].breathHz;
  const wave=-Math.sin(Math.PI*2*(moving?phase*2:frame.time*idleHz));
  let torso=1+amplitudes[0]*strength*wave;
  let transient=0;
  if(!frame.alive){
    // Complete the settle even while gameplay flies the defeated actor away.
    const duration=profile.defeatDuration??.12;
    transient=enemyElasticPulse(defeatTime,frame.flung?Math.max(.45,duration):duration)*profile.defeat;

    if(!frame.flung){
      // A late compression at ground contact, after the initial blow.
      // Persistent shell bounces have their own, independently retriggered pulse.
      const impact=LANDINGS[kind];
      if(impact!==undefined && frame.state==='defeated')transient+=
        .64*enemyElasticPulse(defeatTime-impact,.23)*profile.defeat;
    }
    torso=1+SHARED.death[0]*transient*3;
  }else if(kind==='moa'&&frame.state==='windup'){
    transient=-smooth(frame.stateTime/.62)*profile.anticipation;
  }else if(kind==='moa'&&frame.state==='recover'){
    transient=enemyElasticPulse(frame.stateTime,.9)*profile.rebound;
  }else if(kind==='moa'&&frame.state==='squawk'){
    transient=enemyElasticPulse(frame.stateTime,1.65)*profile.rebound;
  }else if(kind==='charger'&&frame.state==='telegraph'){
    transient=-smooth(frame.stateTime/BULL.windupSeconds)*profile.anticipation;
  }else if(kind==='charger'&&frame.state==='recover'){
    transient=enemyElasticPulse(frame.stateTime,.75)*profile.rebound;
  }else if(kind==='hopper'||kind==='pouncer'){
    const hop=sampleFrogHop(frame);
    transient=-hop.load*profile.anticipation+.65*hop.kick*profile.rebound
      -.18*hop.tuck*profile.anticipation-hop.land*profile.landing;
  }else if((kind==='sentry'||kind==='mortar')&&frame.state==='fire'){
    transient=enemyElasticPulse(frame.stateTime,.15)*profile.rebound;
  }else if(kind==='floater'&&frame.state==='swoop'){
    transient=enemyElasticPulse(frame.stateTime,.8)*profile.rebound;
  }else if(frame.state==='snap'||frame.state==='swipe'||frame.state==='erupt'){
    transient=-enemyElasticPulse(frame.stateTime,.32)*profile.rebound;
  }else if(frame.state==='impact'||frame.state==='tuck'){
    transient=enemyElasticPulse(frame.stateTime,.42)*profile.landing;
  }else if(frame.state==='recover'){
    transient=enemyElasticPulse(frame.stateTime,.48)*profile.rebound;
  }else if(frame.warning){
    transient=-frame.warning*profile.anticipation;
  }
  if(frame.alive)torso+=SHARED.jump[0]*transient;
  const shellPulse=(kind==='turtle'||kind==='ironback')&&!frame.alive&&frame.state==='shell'
    ?sampleTurtleShellBounce(frame.shellBounceTime).pulse:0;
  torso+=SHARED.jump[0]*TURTLE_SHELL_BOUNCE.squash*shellPulse;
  const legs={} as EnemyElasticitySample['legs'];
  for(const leg of ENEMY_LEGS){
    if(!frame.alive){legs[leg]={upper:1+transient*.05+SHARED.jump[3]*TURTLE_SHELL_BOUNCE.upper*shellPulse,
      lower:1+transient*.075+SHARED.jump[4]*TURTLE_SHELL_BOUNCE.lower*shellPulse};continue;}
    if(planted[leg]){legs[leg]={upper:1,lower:1};continue;}
    const front=leg.startsWith('front'),diagonal=leg==='frontLeft'||leg==='hindRight';
    const legWave=-Math.sin(Math.PI*2*(phase+(diagonal?0:.5)));
    const limbWave=(kind==='hopper'||kind==='pouncer')&&frame.state==='leap'?0:moving?legWave:wave;
    const upper=amplitudes[front?1:3],lower=amplitudes[front?2:4];
    legs[leg]={upper:1+upper*strength*limbWave+transient*.05,
      lower:1+lower*strength*limbWave+transient*.075};
  }
  return {torso,legs};
}

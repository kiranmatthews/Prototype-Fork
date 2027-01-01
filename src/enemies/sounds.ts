import type {Enemy} from '../level';
import type {EnemyKind} from './types';
import type {Vector3} from 'three';
import {sfx} from '../audio';
import {CARRIER} from './carrier';
import {CARGO_ALARM_HZ} from './carrierVisual';

type Actor=Pick<Enemy,'kind'|'group'|'state'|'stateT'|'alive'> & {mind?:Pick<Enemy['mind'],'volley'>};
const cargoCues:Record<string,readonly [string,number,number]>={
  step:['enemyCrabStep',.13,.78], turn:['enemySpinnerOpen',.15,.75],
  reel:['broodLaunch',.36,1.25], dizzy:['carrierDizzy',.22,1.35],
  alarm:['enemySentryCharge',.15,2.2], overboard:['broodLaunch',.36,.7],
  defeat:['enemyMachineDown',.5,1.1],
};
const cues:Record<string,string>={
  guard:'enemyArmour',block:'enemyOpenBlades',sealed:'enemyOpenBlades',stagger:'enemyArmour',load:'enemyBrace',cut:'enemySwipe',glance:'enemyClockwork',vault:'enemyBreach',notice:'enemyClockwork',brace:'enemyBrace',gather:'enemyBrace',
  dive:'enemyDive',pounce:'broodLaunch',live:'enemyOpenBlades',closed:'enemyArmour',compress:'enemyArmour',
  chamber:'enemyBrace',counter:'enemySwipe',strike:'enemySwipe',swipe:'enemySwipe',charge:'enemySentryCharge',fire:'enemySentryFire',
  burst:'enemyBurst',wave:'enemyGroundPound',grounded:'enemyGroundPound',lock:'enemyClockwork',
  flare:'enemyBubbles',rush:'enemyBreach',
  out:'enemyOpenBlades',in:'enemySpinnerClose',tuck:'enemyShellTuck',defeat:'enemyDown',
};
// These one-shots are decoded on demand. Prepare the actual state
// transitions for this level before an enemy first commits to a move.
const beats:Partial<Record<EnemyKind, readonly string[]>>={
  guard:['block'], stompOnly:['tuck'], striker:['notice','brace','strike'],
  shover:['brace','strike'], intercept:['load','cut'], duelist:['chamber','counter'],
  bounder:['gather','vault'], dropper:['lock','grounded'], pounce:['gather','pounce','recover'],
  swoop:['lock','dive'], nest:['lock','dive'], antiAir:['lock','cut'], skimmer:['flare','rush'],
  sentry:['charge','fire'], burst:['charge','fire'], disc:['charge','fire'], seeker:['charge','fire'],
  mortar:['charge','fire','burst'], pulse:['brace','wave'], fuse:['charge','burst'],
  cable:['charge','live'], jet:['charge','live'], runner:['glance'], spinner:['in','out'],
  shutters:['brace','sealed'], roadblock:['lock','block'], sideswipe:['lock','cut'], railRider:['lock','rush'],
};
function soundFor(kind:EnemyKind,event:string){
  if(event==='fire'&&kind==='mortar')return 'enemyLob';
  if(event==='plant'&&kind==='intercept')return 'enemyArmour';
  if(event==='recover'&&kind==='pounce')return 'broodLanding';
  return cues[event];
}
const last=new WeakMap<Actor,{state:string;time:number;distance:number;stepWait:number}>();
export function resetEnemySounds(e:Actor){last.delete(e);}
export function prepareEnemySounds(actors:readonly {kind:EnemyKind}[]){
  const names=new Set(['enemyDown','footstep2','enemyArmour']);
  for(const {kind} of actors){
    if(kind==='carrier')for(const [name] of Object.values(cargoCues))names.add(name);
    for(const event of beats[kind]??[])names.add(soundFor(kind,event));
  }
  return sfx.prepare([...names]);
}
export function playEnemySound(e:Actor,event:string,player:Vector3){
  const distance=e.group.position.distanceTo(player);
  if(e.kind==='carrier'){
    const bot=cargoCues[event],gain=Math.max(0,1-distance/(event==='step'?13:28))**2;
    if(bot&&gain>.006)sfx.play(bot[0],gain*bot[1],bot[2],.035);
    return;
  }
  const sound=soundFor(e.kind,event);
  if(!sound)return;
  // A mounted approach can trigger a lock 32–40 m away. Carry only that cue,
  // leaving the scrape, passing rush and impact local to the obstacle.
  const pitch=event!=='lock'?0:e.kind==='roadblock'?.84:e.kind==='sideswipe'?1.07:e.kind==='railRider'?1.29:0;
  const ranged=event==='charge'&&(e.kind==='sentry'||e.kind==='burst');
  const longLock=pitch>0||event==='lock'&&e.kind==='swoop';
  const reach=longLock?54:ranged?42:23;
  const gain=Math.max(0,1-distance/reach);
  if(gain)sfx.play(sound,gain*.62,pitch||1,.025);
}
export function updateEnemySounds(e:Actor,dt:number,speed:number,player:Vector3){
  if(!dt||!e.alive)return;
  const prev=last.get(e)??{state:'',time:0,distance:0,stepWait:0};
  const changed=prev.state!==e.state||prev.time>e.stateT;
  if(e.kind==='carrier'&&e.state==='chase'){
    if(changed||Math.floor(e.stateT*CARGO_ALARM_HZ)!==Math.floor((e.stateT-dt)*CARGO_ALARM_HZ))
      playEnemySound(e,'alarm',player);
  }else if(e.kind==='carrier'&&e.state==='reel'&&e.stateT>=CARRIER.shove&&e.stateT-dt<CARRIER.shove)
    playEnemySound(e,'dizzy',player);
  else if(changed)playEnemySound(e,e.state,player);
  prev.state=e.state;prev.time=e.stateT;
  if(e.kind==='carrier'){
    // The bot's tread driver publishes its step phase after each pose.
    // Follow the contact even at the different loaded and chase speeds.
    const phase=e.group.userData.enemyVisual?.gaitPhase??0;
    prev.stepWait=Math.max(0,prev.stepWait-dt);
    if(speed>.15&&Math.floor(phase*2)!==Math.floor(prev.distance*2)&&prev.stepWait===0){
      playEnemySound(e,'step',player);
      prev.stepWait=.12;
    }
    prev.distance=phase;
  }else if(speed && (e.state==='patrol'||e.state==='chase'||e.state==='sprint'||e.kind==='guard') && e.kind!=='airlane'){
    prev.distance+=speed*dt;
    if(prev.distance>.89){
      prev.distance%=.89;
      const gain=Math.max(0,1-e.group.position.distanceTo(player)/12);
      if(gain)sfx.play('footstep2',.28*gain,.82,.035);
    }
  }
  last.set(e,prev);
}

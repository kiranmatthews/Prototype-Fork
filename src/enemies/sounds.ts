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
const last=new WeakMap<Actor,{state:string;time:number;distance:number;stepWait:number}>();
export function resetEnemySounds(e:Actor){last.delete(e);}
export function prepareEnemySounds(actors:readonly {kind:EnemyKind}[]){
  const names=new Set(['enemyDown','footstep2','enemyArmour']);
  for(const actor of actors){
    if(actor.kind==='carrier')for(const [name] of Object.values(cargoCues))names.add(name);
    if(actor.kind==='mortar')names.add('enemyLob');
    if(['sentry','burst','disc','seeker','mortar'].includes(actor.kind)){
      names.add('enemySentryFire');names.add('enemySentryCharge');
    }
    if(actor.kind==='antiAir'){names.add('enemyClockwork');names.add('enemySwipe');names.add('enemyShellTuck');}
    if(actor.kind==='jet'){names.add('enemySentryCharge');names.add('enemyOpenBlades');}
    if(actor.kind==='swoop')names.add('enemyDive');
    if(actor.kind==='pounce'){names.add('broodLaunch');names.add('broodLanding');}
  }
  return sfx.prepare([...names]);
}
export function playEnemySound(e:Actor,event:string,player:Vector3){
  const sound=event==='fire'&&e.kind==='mortar'?'enemyLob':
    event==='plant'&&e.kind==='intercept'?'enemyArmour':
    event==='recover'&&e.kind==='pounce'?'broodLanding':cues[event];
  const distance=e.group.position.distanceTo(player);
  if(e.kind==='carrier'){
    const bot=cargoCues[event],gain=Math.max(0,1-distance/(event==='step'?13:28))**2;
    if(bot&&gain>.006)sfx.play(bot[0],gain*bot[1],bot[2],.035);
    return;
  }
  const gain=Math.max(0,1-distance/23);
  if(sound&&gain)sfx.play(sound,gain*.62,1,.025);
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

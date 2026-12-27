import type {Enemy} from '../level';
import type {EnemyKind} from './types';
import type {Vector3} from 'three';
import {sfx} from '../audio';
import { HEAVY } from './heavy';

type Actor=Pick<Enemy,'kind'|'group'|'state'|'stateT'|'alive'> & {mind?:Pick<Enemy['mind'],'volley'>};
const cues:Record<string,string>={
  guard:'enemyArmour',stagger:'enemyArmour',load:'enemyBrace',cut:'enemySwipe',glance:'enemyClockwork',vault:'enemyBreach',notice:'enemyClockwork',brace:'enemyBrace',gather:'enemyBrace',
  dive:'enemyDive',pounce:'broodLaunch',live:'enemyOpenBlades',closed:'enemyArmour',compress:'enemyArmour',
  chamber:'enemyBrace',counter:'enemySwipe',strike:'enemySwipe',swipe:'enemySwipe',charge:'enemySentryCharge',fire:'enemySentryFire',
  hoist:'enemyBrace',pound:'enemyGroundPound',crack:'enemyArmour',brake:'enemyShellTuck',
  burst:'enemyBurst',wave:'enemyGroundPound',grounded:'enemyGroundPound',lock:'enemyClockwork',
  tremor:'enemySand',erupt:'enemyQuills',flare:'enemyBubbles',leap:'enemyBreach',rush:'enemyBreach',
  out:'enemyOpenBlades',in:'enemySpinnerClose',tuck:'enemyShellTuck',defeat:'enemyDown',
};
const last=new WeakMap<Actor,{state:string;time:number;distance:number}>();
export function resetEnemySounds(e:Actor){last.delete(e);}
export function prepareEnemySounds(actors:readonly {kind:EnemyKind}[]){
  const names=new Set(['enemyDown','footstep2','enemyArmour']);
  for(const actor of actors){
    if(actor.kind==='mortar')names.add('enemyLob');
    if(['sentry','burst','disc','seeker','mortar'].includes(actor.kind)){
      names.add('enemySentryFire');names.add('enemySentryCharge');
    }
    if(actor.kind==='pursuer'||actor.kind==='heavy'){names.add('enemyBrace');names.add('enemyGroundPound');}
    if(actor.kind==='antiAir'){names.add('enemyClockwork');names.add('enemySwipe');names.add('enemyShellTuck');}
    if(actor.kind==='jet'){names.add('enemySentryCharge');names.add('enemyOpenBlades');}
    if(actor.kind==='swoop')names.add('enemyDive');
    if(actor.kind==='pounce'){names.add('broodLaunch');names.add('broodLanding');}
  }
  return sfx.prepare([...names]);
}
export function playEnemySound(e:Actor,event:string,player:Vector3){
  const sound=event==='fire'&&e.kind==='mortar'?'enemyLob':
    event==='chase'&&e.kind==='pursuer'?'enemyGroundPound':
    event==='rush'&&e.kind==='ram'?'enemySwipe':
    event==='plant'&&e.kind==='intercept'?'enemyArmour':
    event==='recover'&&e.kind==='pounce'?'broodLanding':cues[event];
  const gain=Math.max(0,1-e.group.position.distanceTo(player)/23);
  if(sound && gain)sfx.play(sound,gain*.62,1,.025);
}
export function updateEnemySounds(e:Actor,dt:number,speed:number,player:Vector3){
  if(!dt||!e.alive)return;
  const prev=last.get(e)??{state:'',time:0,distance:0};
  const changed=prev.state!==e.state||prev.time>e.stateT;
  if(e.kind==='heavy'&&e.state==='pound'){
    const before=changed?-1:prev.time+1e-6,after=e.stateT+1e-6;
    if(before<HEAVY.start&&after>=HEAVY.start)playEnemySound(e,'pound',player);
    const second=HEAVY.start+HEAVY.delay;
    if(e.mind?.volley&&before<second&&after>=second)playEnemySound(e,'pound',player);
  }else if(changed)playEnemySound(e,e.state,player);
  prev.state=e.state;prev.time=e.stateT;
  if(speed && (e.state==='patrol'||e.state==='chase'||e.state==='sprint') && e.kind!=='airlane'){
    prev.distance+=speed*dt;
    if(prev.distance>.89){
      prev.distance%=.89;
      const gain=Math.max(0,1-e.group.position.distanceTo(player)/12);
      if(gain)sfx.play('footstep2',.28*gain,.82,.035);
    }
  }
  last.set(e,prev);
}

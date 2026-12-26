import type {Enemy} from '../level';
import type {EnemyKind} from './types';
import type {Vector3} from 'three';
import {sfx} from '../audio';

type Actor=Pick<Enemy,'kind'|'group'|'state'|'stateT'|'alive'>;
const cues:Record<string,string>={
  guard:'enemyArmour',notice:'enemyClockwork',brace:'enemyBrace',gather:'enemyBrace',
  strike:'enemySwipe',swipe:'enemySwipe',charge:'enemySentryCharge',fire:'enemySentryFire',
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
    if(actor.kind==='sentry'||actor.kind==='burst')names.add('enemySentryFire');
  }
  return sfx.prepare([...names]);
}
export function playEnemySound(e:Actor,event:string,player:Vector3){
  const sound=event==='fire'&&e.kind==='mortar'?'enemyLob':cues[event];
  const gain=Math.max(0,1-e.group.position.distanceTo(player)/23);
  if(sound && gain)sfx.play(sound,gain*.62,1,.025);
}
export function updateEnemySounds(e:Actor,dt:number,speed:number,player:Vector3){
  if(!dt||!e.alive)return;
  const prev=last.get(e)??{state:'',time:0,distance:0};
  if(prev.state!==e.state||prev.time>e.stateT)playEnemySound(e,e.state,player);
  prev.state=e.state;prev.time=e.stateT;
  if(speed && (e.state==='patrol'||e.state==='chase') && e.kind!=='airlane'){
    prev.distance+=speed*dt;
    if(prev.distance>.89){
      prev.distance%=.89;
      const gain=Math.max(0,1-e.group.position.distanceTo(player)/12);
      if(gain)sfx.play('footstep2',.28*gain,.82,.035);
    }
  }
  last.set(e,prev);
}

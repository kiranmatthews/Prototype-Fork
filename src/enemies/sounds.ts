import {sfx} from '../audio';
import {ENEMY_LEGS,type EnemyKind,type EnemyVisual} from './types';

type Point={x:number;y:number;z:number};
type Cue='step'|'idle'|'windup'|'attack'|'burst'|'recover'|'land'|'defeat';
type Sound={name:string;volume:number;rate?:number;and?:Sound};
const sound=(name:string,volume:number,rate=1,and?:Sound):Sound=>({name,volume,rate,and});
const BANK:Record<Exclude<EnemyKind,'moa'>,Partial<Record<Cue,Sound>>>={
  grunt:{step:sound('enemyCrabStep',.22),idle:sound('enemyCrabClack',.30),defeat:sound('enemyOrganicDown',.55)},
  spiker:{step:sound('enemySpikerStep',.20),idle:sound('enemySpikerSnuffle',.28),defeat:sound('enemyOrganicDown',.55,.85)},
  turtle:{step:sound('enemyTurtleStep',.27),idle:sound('enemyTurtleGrumble',.30),defeat:sound('enemyOrganicDown',.55,.72)},
  charger:{step:sound('enemyBullStep',.32),idle:sound('enemyBullSnort',.30),windup:sound('enemyBullSnort',.56),
    attack:sound('enemyBullCharge',.56),recover:sound('enemyBullBrake',.48),defeat:sound('enemyOrganicDown',.60,.8)},
  hopper:{idle:sound('enemyFrogCroak',.26),attack:sound('enemyFrogHop',.42),land:sound('enemyFrogLand',.42),defeat:sound('enemyOrganicDown',.50,1.2)},
  floater:{idle:sound('enemyDroneHover',.19),attack:sound('enemyDroneSwoop',.40),defeat:sound('enemyMachineDown',.48,1.2)},
  sentry:{windup:sound('enemySentryCharge',.34),attack:sound('enemySentryFire',.55),recover:sound('enemySentryCool',.26),defeat:sound('enemyMachineDown',.55)},
  spinner:{attack:sound('enemySpinnerOpen',.40),recover:sound('enemySpinnerClose',.34),defeat:sound('enemyMachineDown',.55,.8)},
  carrier:{defeat:sound('enemyMachineDown',.5,1.1)},
  // Its spout gurgles and swells for one beat exactly: the ear's warning. A swish as it leaps, and it bursts through; then it plops in.
  leaper:{windup:sound('enemyTurtleGrumble',.6,1.4,sound('enemyDroneSwoop',.5,1.65)),attack:sound('woosh',.8,.9),
    burst:sound('slideJump',.4,.8,sound('woosh2',.45,.8)),land:sound('waterPlop',.8),
    recover:sound('bouncyBounce',.5,1.5,sound('enemyFrogHop',.5,1.7)),defeat:sound('enemyOrganicDown',.5,1.15)},
};

export function enemySoundGain(distance:number,range=28):number {
  if(!Number.isFinite(distance)||distance>=range)return 0;
  return (1-Math.max(0,distance)/range)**2;
}

interface SoundActor {
  kind:EnemyKind;state:string;stateT:number;alive:boolean;
  group:{position:Point;visible:boolean;userData:Record<string,any>};
  visual:EnemyVisual;
}
/** Seconds after its leap began that a marlin comes through the top of its spout. */
const BURST=.19;
interface Memory {state:string;stateT:number;phase:number;feet:number;footWait:number;voiceWait:number;}
const memories=new WeakMap<SoundActor,Memory>();
export function resetEnemySounds(actor:SoundActor):void {memories.delete(actor);}

export function playEnemySound(actor:SoundActor,cue:Cue,listener:Point):void {
  if(actor.kind==='moa')return;
  let clip=BANK[actor.kind][cue];
  const guardian=actor.visual.diagnostics.appearance==='tribal';
  if(cue==='step'&&guardian)clip=sound('footstep2',.24,.85);
  if(cue==='idle'&&guardian)clip=undefined;
  if(!clip)return;
  // (a marlin sets out far below him, but its spout comes up to where he is)
  const p=actor.group.position,d=Math.hypot(p.x-listener.x,(p.y-listener.y)*(actor.kind==='leaper'?.35:1),p.z-listener.z);
  const gain=enemySoundGain(d,cue==='step'?13:cue==='idle'?17:28);
  // The larger living bull has heavier footfalls and a deeper warning snort.
  const pitch=actor.kind==='charger'?.84:1;
  if(gain>.006)for(let part:Sound|undefined=clip;part;part=part.and){
    const volume=part.volume*gain;
    if(part.name==='waterPlop')sfx.withGain(volume,()=>sfx.waterPlop());
    else sfx.play(part.name,volume,(part.rate??1)*pitch,.035);
  }
}

/** One-shots are keyed to actual FSM transitions and source foot contacts.
 * No managed loop can survive a death, checkpoint, menu or unloaded level. */
export function updateEnemySounds(actor:SoundActor,dt:number,speed:number,listener:Point):void {
  if(actor.kind==='moa'||dt<=0)return;
  const diag=actor.visual.diagnostics,phase=diag.gaitPhase;
  const feet=ENEMY_LEGS.reduce((mask,leg,i)=>mask|(diag.plantedFeet?.[leg]?1<<i:0),0);
  let memory=memories.get(actor);
  if(!memory){
    const p=actor.group.position;
    memory={state:actor.state,stateT:actor.stateT,phase,feet,footWait:0,voiceWait:2.5+Math.abs(Math.sin(p.x*1.7+p.z*.63))*4};
    memories.set(actor,memory);
  }
  memory.footWait=Math.max(0,memory.footWait-dt);memory.voiceWait-=dt;
  if(actor.alive&&actor.group.visible){
    if(actor.state!==memory.state){
      const cue:Cue|undefined=actor.state==='telegraph'||actor.state==='charge'||actor.state==='spout'?'windup'
        :actor.state==='dash'||actor.state==='leap'||actor.state==='swoop'||actor.state==='fire'||actor.state==='out'?'attack'
        :actor.state==='recover'||actor.state==='cooldown'||actor.state==='in'?'recover'
        :actor.state==='crouch'&&memory.state==='leap'||actor.state==='under'&&(memory.state==='leap'||memory.state==='bonk')?'land':undefined;
      if(cue){playEnemySound(actor,cue,listener);memory.voiceWait=Math.max(memory.voiceWait,3);}
    }
    if(actor.kind==='leaper'){
      const before=actor.state===memory.state?memory.stateT:-1;
      if(actor.state==='leap'&&actor.stateT>=BURST&&before<BURST||actor.state==='under'&&memory.state==='bonk')playEnemySound(actor,'burst',listener);
    }
    const contact=diag.plantedFeet?Boolean(feet&~memory.feet):Math.floor(phase*2)!==Math.floor(memory.phase*2);
    if(speed>.15&&contact&&memory.footWait===0){playEnemySound(actor,'step',listener);memory.footWait=.12;}
    if(memory.voiceWait<=0){
      if(['patrol','idle','crouch','hover','display'].includes(actor.state))playEnemySound(actor,'idle',listener);
      memory.voiceWait=5.5+Math.abs(Math.sin(actor.group.position.z*.7+phase*5))*3;
    }
  }
  memory.state=actor.state;memory.stateT=actor.stateT;memory.phase=phase;memory.feet=feet;
}

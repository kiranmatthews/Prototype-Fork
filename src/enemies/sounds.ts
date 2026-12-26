import {MOA_ROAST_AT,type OpponentKey} from './deaths';
import {sfx} from '../audio';
import {CARRIER} from './carrier';
import {ENEMY_ROSTER} from './catalog';
import {CARGO_ALARM_HZ} from './carrierVisual';
import {ENEMY_LEGS,type EnemyKind,type EnemyVisual} from './types';

type Point={x:number;y:number;z:number};
type Cue='guard'|'notice'|'step'|'idle'|'windup'|'attack'|'burst'|'recover'|'land'|'defeat'|'turn'|'lost'|'dizzy'|'alarm'|'overboard';
type Sound={name:string;volume:number;rate?:number;and?:Sound};
const sound=(name:string,volume:number,rate=1,and?:Sound):Sound=>({name,volume,rate,and});
const BANK:Record<Exclude<EnemyKind,'moa'>,Partial<Record<Cue,Sound>>>={
  grunt:{step:sound('enemyCrabStep',.22),notice:sound('enemyClawRattle',.38),idle:sound('enemyCrabClack',.30),defeat:sound('enemyOrganicDown',.55)},
  spiker:{step:sound('enemySpikerStep',.20),notice:sound('enemyQuills',.42),idle:sound('enemySpikerSnuffle',.28),defeat:sound('enemyOrganicDown',.55,.85)},
  turtle:{step:sound('enemyTurtleStep',.27),notice:sound('enemyShellTuck',.29,.87),idle:sound('enemyTurtleGrumble',.30),defeat:sound('enemyOrganicDown',.55,.72)},
  charger:{step:sound('enemyBullStep',.32),idle:sound('enemyBullSnort',.30),windup:sound('enemyBullBreath',.57),
    attack:sound('enemyBullCharge',.56),recover:sound('enemyBullBrake',.48),defeat:sound('enemyOrganicDown',.60,.8)},
  hopper:{idle:sound('enemyFrogCroak',.26),attack:sound('enemyFrogHop',.42),land:sound('enemyFrogLand',.42),defeat:sound('enemyOrganicDown',.50,1.2)},
  snapper:{guard:sound('enemyArmour',.52,1.22),idle:sound('enemyCrabClack',.25,.72),windup:sound('enemyClawRattle',.48,.77),
    attack:sound('enemyClawRattle',.58,1.65,sound('enemySwipe',.34,1.35)),defeat:sound('enemyOrganicDown',.55,.84)},
  ironback:{guard:sound('enemyArmour',.55,.87),step:sound('enemyTurtleStep',.32,.83),idle:sound('enemyTurtleGrumble',.31,.76),
    recover:sound('enemyShellTuck',.26,.72),defeat:sound('enemyOrganicDown',.62,.64)},
  burrower:{windup:sound('enemyQuills',.46,.95,sound('enemyTurtleGrumble',.21,1.24)),
    attack:sound('enemySand',.57,1.14),recover:sound('enemySpikerStep',.36,.61),defeat:sound('enemyOrganicDown',.51,1.22)},
  hunter:{step:sound('footstep2',.3,.86),alarm:sound('enemySpikerSnuffle',.42,1.12),
    windup:sound('enemyBrace',.43,.95),attack:sound('enemySwipe',.75,1.08),defeat:sound('enemyOrganicDown',.52,.79)},
  mortar:{windup:sound('enemyClockwork',.48,.94),attack:sound('enemyLob',.62),
    burst:sound('enemyBurst',.68),recover:sound('enemySentryCool',.23,.76),defeat:sound('enemyMachineDown',.58,.68)},
  diver:{idle:sound('enemyDroneHover',.21,.66),windup:sound('enemySentryCharge',.34,1.18),
    attack:sound('enemyDive',.56,1.08),land:sound('enemyBullBrake',.44,1.4),recover:sound('enemyDroneHover',.24,1.55),defeat:sound('enemyMachineDown',.48,.94)},
  sweeper:{attack:sound('enemyOpenBlades',.5,1.14),recover:sound('enemySpinnerClose',.38,1.3),defeat:sound('enemyMachineDown',.46,1.45)},
  pouncer:{windup:sound('enemyHeavyCroak',.54,.95),attack:sound('enemyFrogHop',.52,.62),
    land:sound('enemyGroundPound',.75),defeat:sound('enemyOrganicDown',.52,.86)},
  floater:{windup:sound('enemyDroneHover',.28,1.62),idle:sound('enemyDroneHover',.19),attack:sound('enemyDroneSwoop',.40),defeat:sound('enemyMachineDown',.48,1.2)},
  sentry:{windup:sound('enemySentryCharge',.34),attack:sound('enemySentryFire',.55),recover:sound('enemySentryCool',.26),defeat:sound('enemyMachineDown',.55)},
  spinner:{attack:sound('enemySpinnerOpen',.40),recover:sound('enemySpinnerClose',.34),defeat:sound('enemyMachineDown',.55,.8)},
  carrier:{step:sound('enemyCrabStep',.13,.78),turn:sound('enemySpinnerOpen',.15,.75),lost:sound('enemyFrogHop',.36,1.25),dizzy:sound('enemyDroneHover',.22,1.35),
    alarm:sound('enemySentryCharge',.15,2.2),overboard:sound('enemyFrogHop',.36,.7),defeat:sound('enemyMachineDown',.5,1.1)},
  skimmer:{windup:sound('enemyBubbles',.56,1.12),attack:sound('enemyBreach',.5,1.25),
    recover:sound('waterPlop',.38),defeat:sound('enemyOrganicDown',.47,1.38)},
  shade:{windup:sound('enemyDroneHover',.32,1.26),attack:sound('enemyDroneSwoop',.4,.77),
    guard:sound('enemyShellTuck',.45,1.52),recover:sound('enemySentryCool',.22,.74),defeat:sound('enemyMachineDown',.53,1.32)},
  keeper:{windup:sound('enemyClockwork',.57,.64),attack:sound('enemyLob',.74,.64),
    guard:sound('enemyArmour',.57,.68),burst:sound('enemyBurst',.65,.82),recover:sound('enemyBullBrake',.46,.62),
    defeat:sound('enemyMachineDown',.6,.55)},
  // Its spout gurgles and swells for one beat exactly: the ear's warning. A swish as it leaps, and it bursts through; then it plops in.
  leaper:{windup:sound('enemyBubbles',.65),attack:sound('woosh',.62,.9),
    burst:sound('enemyBreach',.58),land:sound('waterPlop',.8),
    recover:sound('bouncyBounce',.5,1.5,sound('enemyFrogHop',.5,1.7)),defeat:sound('enemyOrganicDown',.5,1.15)},
};

// A second, softer sound belongs to the moment the moving part stops.
// One crossing of this time, even when a long frame spans the contact.
const FOLLOW:Partial<Record<OpponentKey,readonly [number,Sound]>>={
  grunt:[.24,sound('enemyCrabClack',.23,.72)],
  moa:[MOA_ROAST_AT+.19,sound('enemyDown',.28,1.62)],
  guardian:[.54,sound('enemyFrogLand',.29,.72)],
  charger:[.53,sound('enemyBullStep',.47,.68)],
  spiker:[.29,sound('enemyQuills',.22,.78)],
  snapper:[.27,sound('enemyClawRattle',.39,.8)],
  hopper:[.28,sound('enemyFrogLand',.27,1.35)],
  pouncer:[.37,sound('enemyFrogLand',.48,.71)],
  diver:[.4,sound('enemyBullBrake',.27,1.6)],
  floater:[.41,sound('enemySpinnerClose',.19,1.1)],
  shade:[.44,sound('enemySentryCool',.31,.68)],
  spinner:[.29,sound('enemySpinnerClose',.35,.85)],
  sweeper:[.39,sound('enemySpinnerClose',.27,1.31)],
  burrower:[.27,sound('enemySand',.3,.73)],
  keeper:[.56,sound('enemyGroundPound',.46,.86)],
  sentry:[.31,sound('enemySentryCool',.22,1.38)],
  mortar:[.4,sound('enemySentryCool',.28,.62)],
  turtle:[.36,sound('enemyTurtleStep',.26,.87)],
  ironback:[.36,sound('enemyArmour',.31,.66)],
  hunter:[.52,sound('enemyFrogLand',.32,.91)],
  carrier:[.36,sound('enemySpinnerClose',.33,1.21)],
  skimmer:[.28,sound('waterPlop',.37)],
  leaper:[.49,sound('waterPlop',.53)],
  grindosaurus:[.55,sound('enemyTurtleStep',.45,.69)],
  angryball:[.457,sound('crateBounce',.31,.67)],
};
export function finishSound(key:OpponentKey, now:number, dt:number, at:Point, listener:Point):void{
  const part=FOLLOW[key];
  if(!part || dt<=0 || now<part[0] || now-dt>=part[0])return;
  const {name,volume,rate}=part[1];
  const level=volume*enemySoundGain(Math.hypot(listener.x-at.x,listener.y-at.y,listener.z-at.z),19);
  if(level<=.006)return;
  if(name==='waterPlop')sfx.withGain(level,()=>sfx.waterPlop());
  else sfx.play(name,level,rate,.025);
}

/** Only request deferred clips used by this particular roster. */
export function prepareEnemySounds(actors: readonly {kind:EnemyKind}[]): Promise<void> {
  const names = new Set<string>();
  for (const kind of new Set(actors.map(actor=>actor.kind))) {
    if (kind === 'moa') continue;
    const landing=FOLLOW[kind];
    if(landing)names.add(landing[1].name);
    for (const cue of Object.values(BANK[kind])) {
      for (let part: Sound | undefined = cue; part; part = part.and) names.add(part.name);
    }
  }
  return sfx.prepare([...names]);
}

export function enemySoundGain(distance:number,range=28):number {
  if(!Number.isFinite(distance)||distance>=range)return 0;
  return (1-Math.max(0,distance)/range)**2;
}

interface SoundActor {
  kind:EnemyKind;state:string;stateT:number;alive:boolean;
  group:{position:Point;visible:boolean;userData:Record<string,any>};
  visual:EnemyVisual;
  mind?:{target:Point};
}
interface Memory {state:string;clip:string|null;phase:number;feet:number;footWait:number;voiceWait:number;}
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
  const p=actor.kind==='mortar'&&cue==='burst'&&actor.mind?actor.mind.target:actor.group.position;
  const d=Math.hypot(p.x-listener.x,(p.y-listener.y)*(actor.kind==='leaper'?.35:1),p.z-listener.z);
  const gain=enemySoundGain(d,cue==='step'?13:cue==='idle'?17:28);
  // The larger living bull has heavier footfalls and a deeper warning snort.
  const pitch=actor.kind==='charger'?.84:1;
  if(gain>.006)for(let part:Sound|undefined=clip;part;part=part.and){
    const volume=part.volume*gain;
    if(part.name==='waterPlop')sfx.withGain(volume,()=>sfx.waterPlop());
    else sfx.play(part.name,volume,(part.rate??1)*pitch,.035);
  }
}

/** A cargo bot is heard in what happens to it: its servo as it turns, a cry as its box goes, another as it goes over the
 * edge, and an alarm at every flash of its lamp while it has a fire in its arms. */
function cargoBotCue(state:string,before:string,t:number,dt:number):Cue|undefined {
  if(state==='chase')return state!==before||Math.floor(t*CARGO_ALARM_HZ)!==Math.floor((t-dt)*CARGO_ALARM_HZ)?'alarm':undefined;
  if(state==='reel'&&t>=CARRIER.shove&&t-dt<CARRIER.shove)return 'dizzy';
  return state===before?undefined:state==='turn'?'turn':state==='reel'?'lost':state==='overboard'?'overboard':undefined;
}

const transitions: Partial<Record<string,Cue>> = {
  flare:'windup', rush:'attack', stir:'windup', follow:'attack', frozen:'guard', stunned:'burst',
  clack:'notice', bristle:'notice', peek:'notice',
  telegraph:'windup', charge:'windup', spout:'windup', raise:'windup', tremor:'windup', bank:'windup',
  gather:'windup', lock:'windup', notice:'alarm', impact:'land', burst:'burst',
  dash:'attack', leap:'attack', swoop:'attack', fire:'attack', out:'attack', low:'attack', high:'attack',
  snap:'attack', swipe:'attack', erupt:'attack', drop:'attack',
  recover:'recover', cooldown:'recover', in:'recover', lower:'recover', rise:'recover', lift:'recover',
  tuck:'recover', sink:'recover',
};

/** One-shots are keyed to actual FSM transitions and source foot contacts.
 * No managed loop can survive a death, checkpoint, menu or unloaded level. */
export function updateEnemySounds(actor:SoundActor,dt:number,speed:number,listener:Point):void {
  if(actor.kind==='moa'||dt<=0)return;
  const diag=actor.visual.diagnostics,phase=diag.gaitPhase;
  const feet=ENEMY_LEGS.reduce((mask,leg,i)=>mask|(diag.plantedFeet?.[leg]?1<<i:0),0);
  let memory=memories.get(actor);
  if(!memory){
    const p=actor.group.position;
    memory={state:actor.stateT===0?ENEMY_ROSTER[actor.kind].start:actor.state,clip:diag.activeClip,phase,feet,footWait:0,voiceWait:2.5+Math.abs(Math.sin(p.x*1.7+p.z*.63))*4};
    memories.set(actor,memory);
  }
  memory.footWait=Math.max(0,memory.footWait-dt);memory.voiceWait-=dt;
  if(actor.alive&&actor.group.visible){
    if(actor.state!==memory.state){
      const landing=actor.state==='crouch'&&memory.state==='leap'||
        actor.state==='under'&&(memory.state==='leap'||memory.state==='bonk');
      const cue=landing?'land':actor.kind==='pouncer'&&actor.state==='crouch'?'windup':transitions[actor.state];
      if(cue){playEnemySound(actor,cue,listener);memory.voiceWait=Math.max(memory.voiceWait,3);}
    }
    if(actor.kind==='carrier'){const cue=cargoBotCue(actor.state,memory.state,actor.stateT,dt);if(cue)playEnemySound(actor,cue,listener);}
    // (a marlin comes through the top of its spout a while after it leapt: the look says when)
    if(actor.kind==='leaper'&&(memory.clip==='Spout'&&diag.activeClip==='Leap'||actor.state==='under'&&memory.state==='bonk'))playEnemySound(actor,'burst',listener);
    const contact=diag.plantedFeet?Boolean(feet&~memory.feet):Math.floor(phase*2)!==Math.floor(memory.phase*2);
    if(speed>.15&&contact&&memory.footWait===0){playEnemySound(actor,'step',listener);memory.footWait=.12;}
    if(memory.voiceWait<=0){
      if(['patrol','idle','crouch','hover','display','perch','watch'].includes(actor.state))playEnemySound(actor,'idle',listener);
      memory.voiceWait=5.5+Math.abs(Math.sin(actor.group.position.z*.7+phase*5))*3;
    }
  }
  memory.state=actor.state;memory.clip=diag.activeClip;memory.phase=phase;memory.feet=feet;
}

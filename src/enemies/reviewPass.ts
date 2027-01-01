import type { CustomComponent, Enemy, Grindosaurus } from '../level';
import { ENEMY_LAB_LEVEL, LAB_APPROACHES } from '../levels/enemy-lab';
import { TUNING, CONST } from '../tuning';
import { SWIMMING } from '../swimming';
import { ENEMY_ROSTER } from './catalog';
import { fireReach, GUN } from './ranges';
import { MORTAR } from './mortar';
import { STRIKER } from './highPunch';
import { reach, SHOVE_HAND } from './tactics';
import { CABLE_REACH } from './cable';
import { GUARD_SIGHT } from './guard';
import { RAIL_TRAVEL } from './railRider';
import { BARRIER_SIGHT } from './roadblock';
import { SHOULDER_SIGHT } from './sideswipe';
import { JET_REACH } from './jet';
import { DISC_SIGHT } from './disc';
import { SEEKER_SIGHT, SEEKER_NEAR } from './seeker';
import { NEST_SIGHT } from './nest';
import { RUNNER_SIGHT } from './runner';
import { CUT_SIGHT } from './intercept';
import { PULSE } from './pulse';
import { FUSE } from './fuse';
import { SPINNER } from './spinner';
import { FIN } from './skimmer';
import { DROPPER } from './dropper';
import { DUELIST } from './duelist';
import type { RigKind } from './types';

const el=(id:string)=>document.getElementById(id)!;
const set=(id:string,text:string)=>{const node=el(id);if(node.textContent!==text)node.textContent=text;};
const metres=(m:number)=>+m.toFixed(2)+' m';

// Travel, weapon reach and the start of an animation are different
// measurements. Never present patrol travel as a perception radius.
function reachText(kind:RigKind,config?:CustomComponent){
  if(kind==='grindosaurus')return 'Travel ±'+metres(config?.range??2.35);
  const role=ENEMY_ROSTER[kind];
  const range=config?.range??role.range,speed=config?.speed??role.speed;
  switch(kind){
    case 'sentry':case 'burst':return 'Pivot '+GUN.inner+'–'+fireReach(kind,config?.fireRange)+' m'+(config?.omni?' · 360°':'');
    case 'striker':return 'Sight '+metres(STRIKER.sight)+' on foot · glove '+metres(STRIKER.reach);
    case 'shover':return 'Brace within '+metres(reach.shover.sight)+' · palms '+metres(SHOVE_HAND.reach);
    case 'guard':return 'Sight '+metres(GUARD_SIGHT)+' · block ±'+metres(range);
    case 'cable':return 'Wire '+metres(CABLE_REACH);
    case 'disc':return 'Aim '+DISC_SIGHT.min+'–'+DISC_SIGHT.max+' m';
    case 'seeker':return 'Aim '+SEEKER_NEAR+'–'+SEEKER_SIGHT+' m';
    case 'nest':return 'Launch within '+metres(NEST_SIGHT);
    case 'jet':return 'Jet '+metres(JET_REACH);
    case 'railRider':return 'On the same rail · travel '+metres(RAIL_TRAVEL);
    case 'roadblock':return 'Track up to '+metres(BARRIER_SIGHT)+' · on board';
    case 'sideswipe':return 'Pace up to '+metres(SHOULDER_SIGHT)+' · on board';
    case 'runner':return 'Flee within '+metres(RUNNER_SIGHT)+' · travel ±'+metres(range);
    case 'intercept':return 'Front '+metres(CUT_SIGHT)+' · cut ±'+metres(range);
    case 'antiAir':return 'Rising targets · travel ±'+metres(range);
    case 'mortar':return 'Aim '+MORTAR.min+'–'+MORTAR.max+' m · blast '+metres(MORTAR.radius);
    case 'spinner':return 'Extended radius '+metres(SPINNER.radius);
    case 'pulse':return 'Sense '+metres(PULSE.sense)+' · full disk '+metres(PULSE.radius);
    case 'fuse':return 'Trigger '+metres(FUSE.trigger)+' · blast '+metres(FUSE.radius);
    case 'duelist':return 'After a spin · glove '+metres(DUELIST.reach);
    case 'dropper':return 'Trigger radius '+metres(DROPPER.trigger);
    case 'skimmer':return 'Rush up to '+metres(FIN.reach);
    default:return (role.movement==='lane'?'Travel ±':'Radius ')+metres(range)+' · '+speed+' m/s';
  }
}

type Mark='lock'|'change'|'touch';
const colours={lock:'#ffd278',change:'#9fc2ff',touch:'#ff937e'};
const finish=-5;
// Keep the nearest lesson in front of the origin. Use the authored
// placement and its lab start, without importing the rest of the level
// into this isolated simulation.
function wharf(kind:RigKind,omni:boolean){
  const key=omni?(kind==='sentry'?'sentry360':'laser360'):kind;
  const start=LAB_APPROACHES.find(a=>a.kind===key)!;
  const component=ENEMY_LAB_LEVEL.components.find(c=>kind==='grindosaurus'?c.t===kind:
    c.t==='enemy'&&c.foe===kind&&!!c.omni===omni)!;
  return { start:-component.p[2]-start.distance, lane:start.x, component, key };
}

/** One reproducible, fixed-step, straight pass. The probe is passive:
 * no spin, no player response to a hit and no generated velocity from
 * rounding the range input to its display step. */
export class PassReview {
  readonly select=el('pace') as HTMLSelectElement;
  readonly setup=el('setup') as HTMLSelectElement;
  private start=30;
  private readonly trace=el('trace');
  private readonly dot=el('probe-dot');
  private readonly events:Partial<Record<Mark,number>>={};
  private readonly ticks:HTMLElement[]=[];
  private initial='';
  private outcome='';
  private z=this.start;
  private frame=0;
  active=false;
  get speed(){
    return this.select.value==='run'?TUNING.walkSpeed:
      this.select.value==='charge'?TUNING.maxSpeed:
      this.select.value==='swim'?SWIMMING.fastSpeed:Math.min(TUNING.cruiseSpeed,TUNING.maxSpeed);
  }
  get mounted(){return this.select.value==='ride'||this.select.value==='charge';}

  configure(k:RigKind,entering:boolean){
    const riding=k==='roadblock'||k==='railRider'||k==='sideswipe'||k==='grindosaurus';
    const chosen=entering?'':this.select.value;
    this.select.replaceChildren();
    const add=(name:string,key:string,n:number)=>this.select.add(new Option(name+' · '+n+' m/s',key));
    if(k==='skimmer')add('Swim','swim',SWIMMING.fastSpeed);
    else{
      add('Run','run',TUNING.walkSpeed);
      add('Cruise','ride',Math.min(TUNING.cruiseSpeed,TUNING.maxSpeed));
      add('Charged','charge',TUNING.maxSpeed);
      this.select.value=chosen&&chosen!=='swim'?chosen:riding?'ride':'run';
    }
    const last=this.setup.value;
    this.setup.replaceChildren(new Option('Default lane','flat'),new Option('Wharf settings','wharf'));
    if(k==='sentry'||k==='burst')this.setup.add(new Option('Wharf · 360°','omni'));
    this.setup.value=last==='omni'&&this.setup.options.length===2?'wharf':last||'flat';
  }

  prepare(k:RigKind){
    const lab=this.setup.value==='flat'?undefined:wharf(k,this.setup.value==='omni');
    const cfg=lab?.component;
    this.start=lab?.start??(k==='roadblock'||k==='sideswipe'?42:30);
    const details=reachText(k,cfg);
    set('travel',details);
    const timing=[lab?'Wharf':'Default',metres(this.start)+' to post'];
    if(cfg?.wake)timing.push('wake '+metres(cfg.wake));
    if(cfg?.phase)timing.push('phase '+cfg.phase+' s');
    set('setup-info',timing.join(' · '));
    return lab;
  }

  get startZ(){return this.start;}

  private fraction(z:number){return 100*(this.start-z)/(this.start-finish)+'%';}
  private mark(key:Mark){
    if(this.events[key]!==undefined)return;
    this.events[key]=this.frame;
    const tick=document.createElement('i');
    tick.style.left=this.fraction(this.z);
    tick.style.background=colours[key];
    this.trace.append(tick);
    this.ticks.push(tick);
    const text=this.z.toFixed(1)+' m';
    set(key,text);
    el(key).title='Tick '+this.frame+' · '+(this.frame*CONST.fixedStep).toFixed(3)+' s';
  }
  begin(actor:Enemy|Grindosaurus){
    this.active=true;
    this.z=this.start;
    this.frame=0;
    this.initial=actor.state;
    this.outcome='';
    for(const t of this.ticks)t.remove();
    this.ticks.length=0;
    for(const k of ['lock','change','touch'] as const){
      delete this.events[k];set(k,'—');el(k).title='';
    }
    this.dot.style.left='0%';
    set('to-post',metres(this.start));
    set('pass','Restart');
    set('observation','Constant speed · positive distances are before the post. Sidestep to test a dodge.');
  }
  advance(){
    this.z=Math.max(finish,this.start-++this.frame*CONST.fixedStep*this.speed);
    return this.z;
  }
  observe(actor:Enemy|Grindosaurus,overlap:string){
    if(!this.active)return;
    this.dot.style.left=this.fraction(this.z);
    set('to-post',this.z.toFixed(1)+' m');
    if(this.initial!==actor.state&&this.events.change===undefined){
      this.mark('change');
      el('change').title+=' · '+actor.state;
    }
    if('mind' in actor&&actor.mind.locked)this.mark('lock');
    if(overlap&&this.events.touch===undefined){
      this.mark('touch');
      const lock=this.events.lock;
      this.outcome=overlap+(lock===undefined?' · '+this.frame+' ticks into pass':
        ' · '+((this.frame-lock)*CONST.fixedStep).toFixed(2)+' s after lock ('+(this.frame-lock)+' ticks)');
      set('observation',this.outcome);
    }
    if(this.z<=finish){
      this.active=false;
      set('observation',this.outcome||'Clear through 5 m past the post. Try a different speed or lane.');
      set('pass','Replay');
    }
  }
}

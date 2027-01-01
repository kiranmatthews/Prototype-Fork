import type { Enemy, Grindosaurus, CustomComponent } from '../level';
import { ENEMY_LAB_LEVEL, LAB_APPROACHES } from '../levels/enemy-lab';
import { TUNING, CONST } from '../tuning';
import { SWIMMING } from '../swimming';
import { reachText, metres } from './placementGuide';
import type { RigKind } from './types';
import { corridorLane, editorSettings, laneHeading } from './corridor';

const el=(id:string)=>document.getElementById(id)!;
// Sample the same speeds as the current movement tuner. In these passes
// the speed is held throughout, including on the flat inspection deck.
export const approachSpeeds=()=>({
  run:TUNING.walkSpeed,ride:Math.min(TUNING.cruiseSpeed,TUNING.maxSpeed),
  charge:TUNING.maxSpeed,downhill:TUNING.downhillMax,grind:TUNING.perfectGrindSpeed,swim:SWIMMING.fastSpeed,
});
type Pace=keyof ReturnType<typeof approachSpeeds>;
const set=(id:string,text:string)=>{const node=el(id);if(node.textContent!==text)node.textContent=text;};

type Mark='lock'|'change'|'touch';
const colours={lock:'#ffd278',change:'#9fc2ff',touch:'#ff937e'};
// Several actors also use mind.locked to display a floor projection,
// announce an ongoing sweep or identify a valid outlet. Those cues are
// not an aim decision. Only record locks that commit to an attack.
export const commits=new Set<RigKind>([
  'striker','shover','antiAir','intercept','pounce','swoop','skimmer','duelist',
  'sentry','burst','mortar','disc','seeker','nest','dropper','fuse',
  'sideswipe','roadblock','railRider',
]);
// Keep the nearest lesson in front of the origin. Use the authored
// placement and its lab start, without importing the rest of the level
// into this isolated simulation.
function wharf(kind:RigKind,omni:boolean,group:boolean){
  const key=group?'patrolGroup':omni?(kind==='sentry'?'sentry360':'laser360'):kind;
  const start=LAB_APPROACHES.find(a=>a.kind===key)!;
  const component=ENEMY_LAB_LEVEL.components.find(c=>kind==='grindosaurus'?c.t===kind:
    c.t==='enemy'&&c.foe===kind&&!!c.omni===omni&&(!group||c.p[0]===0&&-c.p[2]>start.distance))!;
  return { start:-component.p[2]-start.distance, lane:start.x, component, key };
}

/** One reproducible, fixed-step, straight pass. The probe is passive:
 * no spin, no player response to a hit and no generated velocity from
 * rounding the range input to its display step. */
export class PassReview {
  private post='';
  private editor?:CustomComponent;
  readonly select=el('pace') as HTMLSelectElement;
  readonly setup=el('setup') as HTMLSelectElement;
  private start=30;
  private finish=-5;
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
    return approachSpeeds()[this.select.value as Pace];
  }
  get mounted(){return this.select.value!=='run'&&this.select.value!=='swim';}

  configure(k:RigKind,query:URLSearchParams){
    const riding=k==='roadblock'||k==='railRider'||k==='sideswipe'||k==='grindosaurus';
    this.select.replaceChildren();
    const speeds=approachSpeeds();
    const add=(name:string,key:Pace)=>this.select.add(new Option(name+' · '+speeds[key]+' m/s',key));
    if(k==='skimmer')add('Swim','swim');
    else{
      add('Run','run');
      add('Cruise','ride');
      add('Charged','charge');
      add('Downhill','downhill');
      add('Rail exit','grind');
      this.select.value=riding?'ride':'run';
    }
    const last=this.setup.value;
    this.editor=editorSettings(k,query);
    const post=Number(query.get('post'));
    this.post=this.editor&&query.has('course')&&Number.isSafeInteger(post)&&post>=0?'Course · '+String(post+1).padStart(2,'0'):'';
    this.setup.replaceChildren(new Option('Default lane','flat'),new Option('New placement','corridor'),new Option('Wharf settings','wharf'));
    if(k==='sentry'||k==='burst')this.setup.add(new Option('Wharf · 360°','omni'));
    if(k==='striker')this.setup.add(new Option('Wharf group · centre only','group'));
    if(this.editor)this.setup.add(new Option(this.post||'Editor settings','editor'));
    this.setup.value=Array.from(this.setup.options).some(o=>o.value===last)?last:last==='omni'||last==='group'?'wharf':'flat';
  }

  prepare(k:RigKind){
    const setup=this.setup.value;
    const lab=setup==='wharf'||setup==='omni'||setup==='group'?wharf(k,setup==='omni',setup==='group'):undefined;
    const fresh:CustomComponent|undefined=setup!=='corridor'?undefined:k==='grindosaurus'?
      {t:k,p:[0,0,0],range:4,speed:1.5,coverage:.65}:
      {t:'enemy',foe:k,p:[0,0,0],...corridorLane(k),yaw:laneHeading(k,k==='runner')};
    const cfg=lab?.component??fresh??(setup==='editor'?this.editor:undefined);
    this.start=lab?.start??Math.max(k==='roadblock'||k==='sideswipe'?42:30,(cfg?.fireRange??0)+4,Math.min(60,(cfg?.wake??0)+2));
    // The shoulder cut travels down-course with the rider. Its lock and
    // impact can both come after the original placement.
    this.finish=k==='sideswipe'?-25:-5;
    const details=reachText(k,cfg);
    set('travel',details);
    const timing=[lab?'Wharf':fresh?'New placement':cfg?this.post||'Editor':'Default',metres(this.start)+' to post'];
    if(cfg?.speed&&!details.includes('m/s'))timing.push(cfg.speed+' m/s');
    if(cfg?.aloft&&k==='airlane')timing.push('fixed height');
    if(cfg?.carry)timing.push(cfg.carry);
    if(cfg?.wake)timing.push('wake '+metres(cfg.wake));
    if(cfg?.phase)timing.push('phase '+cfg.phase+' s');
    set('setup-info',timing.join(' · '));
    return {lab,component:cfg};
  }

  get startZ(){return this.start;}
  get endZ(){return this.finish;}
  get durationTicks(){return Math.ceil((this.start-this.finish)/(this.speed*CONST.fixedStep));}

  private fraction(z:number){return 100*(this.start-z)/(this.start-this.finish)+'%';}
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
    el('post-mark').style.left=this.fraction(0);
    set('to-post',metres(this.start));
    set('pass','Restart');
    set('observation','Constant speed · positive distances are before the post. Sidestep to test a dodge.');
  }
  advance(){
    this.z=Math.max(this.finish,this.start-++this.frame*CONST.fixedStep*this.speed);
    return this.z;
  }
  observe(actor:Enemy|Grindosaurus,overlap:string){
    if(!this.active)return false;
    this.dot.style.left=this.fraction(this.z);
    set('to-post',this.z.toFixed(1)+' m');
    if(this.initial!==actor.state&&this.events.change===undefined){
      this.mark('change');
      el('change').title+=' · '+actor.state;
    }
    const firstLock=this.events.lock===undefined&&'mind' in actor&&commits.has(actor.kind)&&actor.mind.locked;
    if(firstLock)this.mark('lock');
    if(!overlap&&!this.outcome&&this.events.lock!==undefined){
      const age=this.frame-this.events.lock;
      set('observation',age?'After lock · '+age+' ticks · '+(age*CONST.fixedStep).toFixed(2)+' s':
        'Locked on tick '+this.frame+' · Change lanes or crouch to test the response.');
    }
    if(overlap&&this.events.touch===undefined){
      this.mark('touch');
      const lock=this.events.lock;
      this.outcome=overlap+(lock===undefined?' · '+this.frame+' ticks into pass':
        ' · '+((this.frame-lock)*CONST.fixedStep).toFixed(2)+' s after lock ('+(this.frame-lock)+' ticks)');
      set('observation',this.outcome);
    }
    if(this.z<=this.finish){
      this.active=false;
      set('observation',this.outcome||'Clear through '+metres(-this.finish)+' past the post. Try a different speed or lane.');
      set('pass','Replay');
    }
    return firstLock;
  }
}

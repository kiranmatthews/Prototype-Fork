import {runAncientGates} from './ancient-gates-pilot.mjs';
import {runAncientGatesBonus} from './ancient-gates-bonus-pilot.mjs';
import {approachAncientHoard} from './ancient-gates-entrance-pilot.mjs';
import {JUNGLE_GATE_RUN_LEVEL} from '../src/levels/ancient-gates-route';
import {ANCIENT_GATES_BONUS} from '../src/levels/ancient-gates-bonus';

/** Inject device samples into real fixed steps; restore normal input on exit. */
export function installAncientPilot(kind,options={}){
 const g=window.__game,p=g.player,l=g.getLevel(),source=kind==='bonus'?ANCIENT_GATES_BONUS:JUNGLE_GATE_RUN_LEVEL;
 const report=window.ancientPilotReport={done:false,failure:null,frame:0,stage:'start',actions:[],evidence:[],bonusEntries:0,
  sourceMatches:JSON.stringify(g.getCurrentLevel().data)===JSON.stringify(source)};
 const r={p,l,source,report,TUNING:g.TUNING,get frame(){return report.frame;}};
 const pilot=kind==='bonus'?runAncientGatesBonus(r,options):kind==='entrance'?approachAncientHoard(r):runAncientGates(r,options);
 let next=pilot.next(),last={},advanced=false;
 if(options.record&&!g.launchReview)throw Error('Replay recording requires the development review clock');
 const original={step:p.step,commit:p.commitRenderStep,landing:l.consumeBonusLanding,before:g.launchReview?.beforeStep};
 // The swept landing can start the transition a frame before the rider's
 // centre gets inside the pad. Observe the actual entry exactly once.
 if(options.stopAtBonus)l.consumeBonusLanding=function(...args){
  const entered=original.landing.apply(this,args);
  if(entered)report.bonusEntries++;
  return entered;
 };
 const restore=()=>{
  p.step=original.step;p.commitRenderStep=original.commit;
  if(options.record)g.launchReview.beforeStep=original.before;
  if(options.stopAtBonus)l.consumeBonusLanding=original.landing;
 };
 const sample=input=>{
  const s=next.value??{};input.moveX=s.moveX??0;input.moveY=s.moveY??0;
  const n=Math.hypot(input.moveX,input.moveY);if(n>1){input.moveX/=n;input.moveY/=n;}
  input.moveX=Math.round(input.moveX*100)/100;input.moveY=Math.round(input.moveY*100)/100;
  for(const h of ['jumpHeld','spinHeld','grabHeld','grindHeld','transferHeld']){
   input[h]=s[h]??false;const e=h.replace('Held','Pressed');input[e]=s[e]??(input[h]&&!last[h]);
  }
  input.jumpReleased=s.jumpReleased??(!input.jumpHeld&&!!last.jumpHeld);input.restartPressed=false;
  last={...s};advanced=true;
 };
 // The replay recorder samples before Player.step. Send the actual
 // controls through that capture point, on the live camera clock.
 if(options.record)g.launchReview.beforeStep=()=>{
  original.before?.();
  if(!report.done)sample(g.input);
 };
 else p.step=function(dt,input,level){
  if(!report.done)sample(input);
  return original.step.call(this,dt,input,level);
 };
 p.commitRenderStep=function(...args){
  original.commit.apply(this,args);if(!advanced||report.done)return;advanced=false;report.frame++;
  try{next=pilot.next();if(next.done){report.result=next.value;report.done=true;}}
  catch(e){report.failure=String(e);report.done=true;}
  report.position=p.pos.toArray();report.state=p.state;report.deaths=p.totalDeaths;
  if(report.done)restore();
 };
 return report;
}

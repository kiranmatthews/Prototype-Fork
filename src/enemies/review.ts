import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createEnemyVisual } from './runtime';
import { sfx } from '../audio';
import {ENEMY_KINDS, type EnemyAnimationFrame} from './types';
import {BOARD_OPPONENTS, ENEMY_ROSTER, TRIBAL_VARIANT} from './catalog';
import {CARGO_BOT_FILE} from './carrierVisual';
import {HIT_NAMES, TAKEDOWNS, type FatalHit} from './deaths';
import {BoardPreview} from './reviewBoard';
import {TRIBAL_GUARDIAN} from './tribalGuardian';
import {updateCombatBoxes, type CombatActor} from './combat';
import {EnemyMind, BEATS, bladeTravel, burrowHeight, diveHeight, sweepHeight} from './tactics';
import {FIN, IDOL, SHADE, finLift, shadeLift} from './specialists';
import {EnemySignal} from './signals';
import {updateMoaAttack} from './moaBehavior';
import {newLeaper} from './leaper';
import {ease} from './motion';
import {finishSound,playEnemySound,playReactionSounds,prepareEnemySounds,resetEnemySounds,updateEnemySounds} from './sounds';
import {BULL} from './bull';
import {ENEMY_REVIEW_CYCLES, type ReviewKey} from './reviewCycles';

const required=<T extends HTMLElement>(id:string):T=>{
  const element=document.getElementById(id);if(!element)throw new Error(`Enemy review element missing: ${id}`);
  return element as T;
};
const stage=required<HTMLDivElement>('review-stage');
const timeline=required<HTMLInputElement>('timeline'),frameInput=required<HTMLInputElement>('frame-input');
const kindInput=required<HTMLSelectElement>('enemy-kind'),stateInput=required<HTMLSelectElement>('enemy-state');
const speedInput=required<HTMLSelectElement>('playback-speed'),playButton=required<HTMLButtonElement>('play-pause');
const diagnosticsElement=required<HTMLPreElement>('review-diagnostics');
const query=new URLSearchParams(location.search);
if(import.meta.env.PROD)document.querySelector('[data-design-reference]')?.remove();
const FPS=60;
const ROSTER:readonly ReviewKey[]=[...ENEMY_KINDS,'guardian','grindosaurus','angryball'];
const entries={...ENEMY_ROSTER,guardian:TRIBAL_VARIANT,...BOARD_OPPONENTS};
const CYCLES=ENEMY_REVIEW_CYCLES;
type View='front'|'quarter'|'side'|'back'|'top'|'orbit';
const initialKind=query.get('kind');
const review={kind:ROSTER.includes(initialKind as ReviewKey)?initialKind as ReviewKey:'all' as ReviewKey|'all',
  motion:query.get('state')??'cycle',frame:0,playing:query.get('paused')!=='1',speed:1,
  camera:(['front','quarter','side','back','top'].includes(query.get('view')??'')?query.get('view'):'front') as View,
  showBounds:false,showSkeleton:false,trackTarget:true,sound:false};
const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.domElement.setAttribute('aria-label','Generated enemy models and animation states');stage.prepend(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color(0x0f1b23);
// Both passes share the lights, floor and WebGL context. These parents
// only switch visibility. Pose and contact coordinates stay in metres.
const enemyStage=new THREE.Group(),riderStage=new THREE.Group();
scene.add(enemyStage,riderStage);
const camera=new THREE.PerspectiveCamera(35,1,.03,160);
const partner=camera.clone();
const homeTarget=new THREE.Vector3(),partnerTarget=new THREE.Vector3();
let heightRatio=1;
function comparing():boolean{return review.motion==='compare'||review.motion==='compare-contact';}
function stacked():boolean{return window.matchMedia('(max-width:680px)').matches||stage.clientWidth<stage.clientHeight*1.05;}
function enemyMotion():string{return comparing()?'defeat':review.motion;}
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;
controls.dampingFactor=.12;controls.minDistance=1.1;controls.maxDistance=132;controls.maxPolarAngle=Math.PI*.49;
const hemi=new THREE.HemisphereLight(0xe9f5ff,0x7a7970,1.5);scene.add(hemi);
const key=new THREE.DirectionalLight(0xfff4dd,2.5);key.position.set(-5,9,7);key.castShadow=true;
key.shadow.mapSize.set(2048,2048);key.shadow.camera.left=key.shadow.camera.bottom=-18;
key.shadow.camera.right=key.shadow.camera.top=18;key.shadow.camera.far=40;key.shadow.normalBias=.015;scene.add(key);
const rim=new THREE.DirectionalLight(0xb6d7ff,1.4);rim.position.set(5,4,-6);scene.add(rim);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(50,50),new THREE.MeshStandardMaterial({color:0x1b2c32,roughness:.95}));
floor.rotation.x=-Math.PI/2;floor.position.y=-.04;floor.receiveShadow=true;scene.add(floor);
const grid=new THREE.GridHelper(40,40,0x48636b,0x2b4049);grid.position.y=-.035;scene.add(grid);
interface Actor extends CombatActor {
  id:ReviewKey;home:THREE.Vector3;label:HTMLButtonElement;status:HTMLTableCellElement;
  alive:boolean; signal?:EnemySignal; helpers:THREE.Box3Helper[];
  skeleton:THREE.SkeletonHelper|null;frame:EnemyAnimationFrame;
}
const actors:Actor[]=[], boards:BoardPreview[]=[];
kindInput.options[0].textContent=`Full roster · ${ROSTER.length} enemies`;
const siteRoot=new URL('../../',location.href);
// The studio is two directories below the game. The shared player rig
// resolves its authored textures using the game's relative production base.
if(import.meta.env.PROD){
  for(const link of document.querySelectorAll<HTMLAnchorElement>('a[href]'))link.href=link.href;
  const base=document.createElement('base');base.href=siteRoot.href;document.head.prepend(base);
}
let preview:Awaited<ReturnType<typeof import('./reviewPlayer').preparePlayerPreview>>|undefined;
let preparing=false,previewError='';
const reverse=required<HTMLInputElement>('reverse-hit');
const compareButton=required<HTMLButtonElement>('compare-outcomes');
reverse.checked=query.get('side')==='right';
function playerHit():FatalHit|null {
  if(review.kind==='all')return null;
  if(review.motion==='player-contact'||review.motion==='compare-contact')return review.kind;
  return review.motion==='player-hit'||review.motion==='compare'?TAKEDOWNS[review.kind].attack??review.kind:null;
}
function previewPlayer(hit:FatalHit,frame:number):void{
  if(preview){preview.sample(hit,frame/FPS,reverse.checked,review.showSkeleton);return;}
  if(preparing||previewError)return;
  preparing=true;
  void import('./reviewPlayer').then(m=>m.preparePlayerPreview(riderStage)).then(value=>{
    if(disposed){value.dispose();return;}
    preview=value;
    const selection=playerHit();
    if(selection)previewPlayer(selection,review.frame);
    updateDiagnostics();
  }).catch(error=>{
    previewError=String(error);
    console.error('Player preview failed',error);
    updateDiagnostics();
  });
}
// Put tall silhouettes behind short ones, including the marlin's apex.
const lineup:ReviewKey[][]=[
  ['leaper','diver','moa','charger','grindosaurus','pouncer','floater'],
  ['guardian','hunter','keeper','shade','hopper','burrower'],
  ['sentry','mortar','spinner','carrier','sweeper','skimmer'],
  ['grunt','snapper','spiker','ironback','turtle','angryball'],
];
const ordered=lineup.flat();
for(const [index,id] of ordered.entries()){
  const rowIndex=lineup.findIndex(row=>row.includes(id)), slots=lineup[rowIndex];
  const home=new THREE.Vector3((slots.indexOf(id)-(slots.length-1)/2)*4.34,0,(rowIndex-1.5)*5.05);
  const number=String(index+1).padStart(2,'0');
  const option=document.createElement('option');
  option.value=id;option.textContent=`${number} · ${entries[id].name} · ${id}`;kindInput.append(option);
  const label=document.createElement('button');label.className='actor-label';
  label.textContent=entries[id].name;label.dataset.number=number;
  label.setAttribute('aria-label',`Inspect ${entries[id].name}`);
  label.addEventListener('click',()=>setKind(id));stage.append(label);
  const row=document.createElement('tr'),name=document.createElement('td'),status=document.createElement('td');
  name.textContent=id;status.textContent='Loading…';row.append(name,status);required('roster-status').append(row);
  if(id==='angryball'||id==='grindosaurus'){
    const board=new BoardPreview(id,siteRoot,enemyStage,label,status);
    board.home.copy(home);enemyStage.add(board.root);boards.push(board);
    continue;
  }
  const kind=id==='guardian'?'grunt':id;
  const file=kind==='carrier'?CARGO_BOT_FILE:`enemies/${entries[id].rig}.glb`;
  const visual=createEnemyVisual(kind,{url:new URL(file,siteRoot).href,appearance:id==='guardian'?'tribal':undefined});
  enemyStage.add(visual.group);
  const mind=new EnemyMind(),box=new THREE.Box3(),attackBox=new THREE.Box3();
  const helpers=[new THREE.Box3Helper(box,0xefba74),new THREE.Box3Helper(mind.targetBox,0x78fff1),
    new THREE.Box3Helper(mind.contactBox,0xff635e),new THREE.Box3Helper(attackBox,0xff4061),
    new THREE.Box3Helper(mind.otherClaw,0xff4061)];
  for(const helper of helpers){helper.visible=false;enemyStage.add(helper);}
  const signal=['burrower','mortar','diver','pouncer','skimmer'].includes(kind)?new EnemySignal(enemyStage):undefined;
  actors.push({id,kind,visual,group:visual.group,state:entries[id].start,stateT:0,alive:true,home,label,status,helpers,
    box,mind,attackBox,signal,vy:0,baseY:0,touchHurt:true,
    fish:kind==='leaper'?newLeaper(4.6,4.6,2):undefined,axis:'z',skeleton:null,
    frame:{state:CYCLES[id][0].state,stateTime:0,time:0,speed:0,verticalVelocity:0,grounded:kind!=='floater',alive:true,flung:false}});
}

function cycleFrames(kind:ReviewKey):number{return CYCLES[kind].reduce((sum,part)=>sum+part.frames,0);}
function durationFrames():number {
  if(playerHit())return 96;
  if(review.motion==='defeat')return review.kind==='all'||review.kind==='burrower'?86:Math.ceil(TAKEDOWNS[review.kind].seconds*FPS)+18;
  if(review.motion==='flung'||review.motion==='shell-flung'||review.motion==='crab-carcass-flung')return 96;
  if(review.motion==='idle')return 180;
  if(review.motion==='shell')return 108;
  if(review.motion==='roast')return Math.ceil(TAKEDOWNS.moa.seconds*FPS)+34;
  if(review.motion==='cycle')return review.kind==='all'?Math.max(...ROSTER.map(cycleFrames)):cycleFrames(review.kind);
  if(review.kind==='all')return 180;
  return CYCLES[review.kind].find(part=>part.state===review.motion)?.frames??180;
}
function selectedSegment(kind:ReviewKey,frame:number):{state:string;speed:number;time:number} {
  if(review.motion!=='cycle'){
    const part=CYCLES[kind].find(value=>value.state===review.motion);
    return {state:review.motion,speed:part?.speed??0,time:frame/FPS};
  }
  // In the ensemble, start on each silhouette, including the marlin at
  // the top of its arc. The solo scrubber starts on frame zero of the round.
  const offset=review.kind!=='all'?0:kind==='leaper'?82:kind==='burrower'?84:
    kind==='spinner'||kind==='sweeper'?32:0;
  let local=(frame+offset)%cycleFrames(kind);
  for(const part of CYCLES[kind]){if(local<part.frames)return {state:part.state,speed:part.speed,time:local/FPS};local-=part.frames;}
  return {state:CYCLES[kind][0].state,speed:CYCLES[kind][0].speed,time:0};
}
function sampleActor(actor:Actor,frame:number):EnemyAnimationFrame {
  const part=selectedSegment(actor.id,frame),time=frame/FPS;
  const {kind}=actor;
  const flung=review.motion==='flung'||review.motion.endsWith('-flung');
  const alive=!flung&&!['defeat','shell','roast','crab-carcass'].includes(enemyMotion());
  // Use the game's persistent model handoffs, including in the ensemble.
  let {state,time:t}=part;
  if(enemyMotion()==='defeat'||review.motion==='flung')state='defeated';
  if(kind==='turtle'||kind==='ironback'){
    if(!alive)state=flung?'shell-flung':'shell';
    if(flung)t+=.46;
  }else if(kind==='moa'&&!alive){state='roast';}
  const shellBounceTime=state==='shell'&&t>=.65?t-.65:undefined;
  const leap=state==='leap', up=1-2*t/BEATS.pouncer.air;
  const verticalVelocity=!leap?0:kind==='leaper'?48*(1-2*t):kind==='pouncer'?9*up/BEATS.pouncer.air:8.6-24*t;
  const firstPass=kind==='spinner'&&review.motion==='cycle'&&frame<CYCLES.spinner[0].frames;
  const blades=firstPass?1:bladeTravel(state==='out'||state==='low'||state==='high',t);
  const charge=state==='charge'?ease(t/(kind==='keeper'?IDOL.windup:BEATS.mortar.charge)):['fire','flight','burst'].includes(state)?1:0;
  const warning=state==='stir'?ease(t/SHADE.stir):state==='bank'?ease(t/.42):state==='flare'?ease(t/FIN.warning):state==='tremor'?ease(t/BEATS.burrower.tremor):state==='lock'?ease(t/BEATS.diver.lock):
    state==='crouch'?ease(t/BEATS.pouncer.gather):state==='gather'?ease(t/BEATS.hunter.gather):
    state==='raise'?ease(t/BEATS.snapper.raise):charge;
  return {kind,state,stateTime:t,time,speed:part.speed,verticalVelocity,shellBounceTime,
    grounded:kind!=='floater'&&kind!=='diver'&&kind!=='skimmer'&&kind!=='shade'&&!leap,alive,flung,warning,blades,aimPitch:.5+.46*charge};
}
function tumbleHeight(id:ReviewKey):number{
  if(id==='charger')return 4.85;
  if(id==='hunter'||id==='guardian'||id==='hopper'||id==='pouncer')return 3.35;
  if(id==='grunt')return 2.3;
  return 2.64;
}

function layoutActor(actor:Actor):void {
  const {visual,kind,frame,mind}=actor, solo=review.kind!=='all',shown=!solo||review.kind===actor.id;
  visual.group.visible=shown;
  actor.label.hidden=solo;
  if(actor.skeleton)actor.skeleton.visible=review.showSkeleton&&shown;
  if(!shown){
    actor.signal?.hide();
    for(const helper of actor.helpers)helper.visible=false;
    return;
  }
  const p=visual.group.position, {state,stateTime:t}=frame;
  if(solo)p.set(0,0,0);else p.copy(actor.home);
  visual.group.rotation.set(0,0,0);
  if(actor.id==='guardian'){
    if(state==='turn')visual.group.rotation.y=Math.PI*THREE.MathUtils.clamp(t/TRIBAL_GUARDIAN.turnSeconds,0,1);
  }
  mind.target.copy(p);
  if(kind==='mortar')mind.target.z+=solo?1.65:1.2;
  mind.blades=frame.blades??0;
  mind.warning=frame.warning??0;
  mind.radius=state==='impact'&&kind==='pouncer'?BEATS.pouncer.radius*t/BEATS.pouncer.impact:
    state==='burst'?BEATS.mortar.radius*ease(t/.08):0;
  actor.touchHurt=kind==='burrower'?state==='exposed'||state==='erupt'&&t>=.13:
    kind==='spinner'||kind==='sweeper'?['out','low','high'].includes(state)&&mind.blades>=.45:
    kind==='moa'?['patrol','peck','windup'].includes(state):
    kind==='shade'?state==='follow':kind==='leaper'?state==='leap':!['stunned','impact','recover','tuck','return','reel','lift'].includes(state);
  if(kind==='hopper'&&state==='leap')p.y=Math.max(0,8.6*t-12*t**2);
  if(kind==='pouncer'&&state==='leap')p.y=9*(t/BEATS.pouncer.air)*(1-t/BEATS.pouncer.air);
  if(kind==='burrower'&&frame.alive&&state!=='idle')p.y=burrowHeight(state,t);
  if(kind==='diver')p.y=frame.alive?diveHeight(state,t):.36;
  if(kind==='shade'||kind==='skimmer'){
    const y=kind==='skimmer'?.71:0;
    if(review.motion==='cycle'){
      if(frame.time===0)mind.hoverFrom=kind==='skimmer'?-.12:1.1;
      else if(state!==actor.state)mind.hoverFrom=actor.baseY;
    }
    const from=review.motion==='cycle'?mind.hoverFrom:undefined;
    actor.baseY=kind==='shade'?shadeLift(state,t,from):finLift(state,t,from);
    p.y=y+actor.baseY;
    if(kind==='skimmer')mind.target.z+=1.23;
  }
  if(kind==='sweeper')p.y=sweepHeight(state,t);
  if(kind==='floater'){
    const u=Math.min(1,t/.8);
    if(state==='swoop')p.y=1.65-Math.sin(u*Math.PI)*1.3+.2*(1-ease(2*u));
    else if(state==='bank')p.y=1.65+THREE.MathUtils.lerp(.18*Math.sin(CYCLES.floater[0].frames*3/FPS),.2,mind.warning);
    else p.y=1.65+Math.sin(t*3)*.18;
  }
  if(!frame.alive){
    if(kind==='floater')p.y=1.65;
    if(kind==='diver')p.y=2.97;
    if(kind==='sweeper')p.y=.49;
    if(kind==='shade')p.y=1.1;
    if(kind==='skimmer')p.y=1.21;
    frame.defeatAboveFloor=p.y;
    if(frame.flung&&kind!=='moa'){
      p.y=tumbleHeight(actor.id);
      const [x,y,z]=TAKEDOWNS[actor.id].tumble;
      visual.group.rotation.set(frame.time*x,frame.time*y,frame.time*z);
    }
  }
  if(frame.alive&&(kind==='sentry'||kind==='mortar'))visual.body.rotation.y=review.trackTarget?Math.sin(frame.time*1.1)*.75:0;
}
function showBounds(actor:Actor):void {
  for(const [i,helper] of actor.helpers.entries()){
    const active=i!==2||actor.touchHurt;
    helper.visible=review.showBounds&&actor.group.visible&&actor.alive&&active&&!helper.box.isEmpty();
  }
}
function applyFrame(dt:number,frame:number,audible=false):void {
  const hit=playerHit();
  if(hit&&!comparing()){
    for(const actor of actors){
      actor.group.visible=false;actor.label.hidden=true;actor.signal?.hide();
      if(actor.skeleton)actor.skeleton.visible=false;
      for(const box of actor.helpers)box.visible=false;
    }
    for(const board of boards){board.sample(false,true,0,'',false);board.bounds(false,false);}
  }
  if(hit){
    previewPlayer(hit,frame);
    if(audible&&review.sound&&preview){
      if(frame===1)sfx.play('death',.9);
      playReactionSounds(hit,(frame-1)/FPS,frame/FPS,hit!=='skimmer');
    }
    if(!comparing())return;
    // Keep one sound perspective in a comparison. The live rider supplies
    // the attack, impact and landing, while the two poses share a timeline.
    audible=false;
  }else preview?.hide();
  for(const board of boards){
    board.sample(review.kind==='all'||review.kind===board.id,review.kind!=='all',frame,enemyMotion(),audible&&review.sound);
    board.bounds(review.showBounds,review.showSkeleton);
  }
  for(const actor of actors){
    if(review.kind==='all'||review.kind===actor.id)actor.frame=sampleActor(actor,frame);
    layoutActor(actor);
    if(!actor.group.visible)continue;
    actor.state=actor.frame.state;actor.stateT=actor.frame.stateTime;actor.alive=actor.frame.alive;
    actor.vy=actor.frame.verticalVelocity;
    actor.visual.update(dt,actor.frame);
    if(actor.alive){
      updateCombatBoxes(actor);
      if(actor.kind==='moa')updateMoaAttack(actor);
    }else for(const box of actor.helpers)box.box.makeEmpty();
    if(actor.fish&&actor.state==='leap'){
      const lift=4*4.6*actor.stateT*(1-actor.stateT);
      for(const volume of [actor.box,actor.mind.contactBox,actor.mind.targetBox]){
        volume.min.y+=lift;volume.max.y+=lift;
      }
    }
    showBounds(actor);
    if(actor.kind==='burrower'&&!actor.alive&&!actor.frame.flung)actor.signal?.closeBurrow(actor);
    else actor.signal?.update(actor);
    if(audible&&review.sound){
      if(actor.alive)updateEnemySounds(actor,dt,actor.frame.speed,camera.position);
      else if(!actor.frame.flung){
        if(frame===1){
          if(actor.kind==='moa')sfx.play('enemyDown',.7,.9);
          else playEnemySound(actor,'defeat',camera.position);
        }
        if(!review.motion.includes('carcass'))finishSound(actor.id,actor.stateT,dt,actor.group.position,camera.position);
      }
    }
  }
}
function updateTransport():void {
  const max=durationFrames()-1;timeline.max=frameInput.max=String(max);
  timeline.value=String(review.frame);
  // A focused number field owns its draft, including a temporary empty value
  // or a number beyond the range. Playback/readiness refreshes must not erase it.
  if(document.activeElement!==frameInput)frameInput.value=String(review.frame);
  required('time-readout').textContent=`${(review.frame/FPS).toFixed(2)} / ${(max/FPS).toFixed(2)} s`;
  playButton.textContent=review.playing?'Pause':'Play';playButton.setAttribute('aria-pressed',String(review.playing));
}
function seekFrame(frame:number):void {
  review.frame=THREE.MathUtils.clamp(Math.round(Number.isFinite(frame)?frame:0),0,durationFrames()-1);
  if(playerHit()&&!comparing()){
    applyFrame(0,review.frame);
    updateTransport();updateDiagnostics();
    return;
  }
  // Replaying the adapter owns mixer time and state transitions. Setting the
  // frame metadata alone would leave imported AnimationActions at stale times.
  for(const actor of actors){
    if(review.kind==='all'||review.kind===actor.id){actor.visual.reset();resetEnemySounds(actor);}
  }
  applyFrame(0,0);
  for(let index=1;index<=review.frame;index++)applyFrame(1/FPS,index);
  updateTransport();updateDiagnostics();
}
function refreshStateOptions():void {
  const states=review.kind==='all'?[]:[...new Set(CYCLES[review.kind].map(part=>part.state))].filter(s=>s!=='idle');
  const board=review.kind==='angryball'||review.kind==='grindosaurus';
  const shell=review.kind==='turtle'||review.kind==='ironback';
  const finish=review.kind!=='all'?TAKEDOWNS[review.kind]:null;
  const label=finish?'Defeat · '+finish.name:'Defeat';
  const endings=board||review.kind==='all'?[['defeat',label]]:shell?[['shell',label],['shell-flung','Shell · airborne tumble']]:
    review.kind==='moa'?[['roast',label]]:
    [['defeat',label],['flung','Defeat · airborne tumble']];
  if(review.kind==='grunt')endings.push(['crab-carcass','Stomped crab · X eyes'],['crab-carcass-flung','Stomped crab · flung']);
  if(review.kind!=='all'){
    endings.push(['player-hit','Player death · '+HIT_NAMES[finish?.attack??review.kind]]);
    if(finish?.attack)endings.push(['player-contact','Player death · '+HIT_NAMES[review.kind]]);
    endings.push(['compare','Compare · '+HIT_NAMES[finish?.attack??review.kind]]);
    if(finish?.attack)endings.push(['compare-contact','Compare · '+HIT_NAMES[review.kind]]);
  }
  const options=[['cycle','Combat cycle'],...(board?[]:[['idle','Idle / settle']]),
    ...states.map(value=>[value,value[0].toUpperCase()+value.slice(1)]),...endings];
  // Browsing the roster in comparison mode keeps the nearest equivalent.
  if(!finish?.attack&&review.motion==='compare-contact')review.motion='compare';
  if(!finish?.attack&&review.motion==='player-contact')review.motion='player-hit';
  if(!options.some(([value])=>value===review.motion))review.motion='cycle';
  stateInput.replaceChildren(...options.map(([value,label])=>{const option=document.createElement('option');option.value=value;option.textContent=label;return option;}));
  stateInput.value=review.motion;
  const hit=playerHit();
  compareButton.hidden=review.kind==='all';
  compareButton.textContent=comparing()?'Show rider only':'Compare both defeats';
  stage.classList.toggle('comparison',comparing());
  if(finish&&hit&&comparing()){
    required('enemy-outcome').textContent=finish.name;
    required('rider-outcome').textContent=HIT_NAMES[hit];
  }
  required('reverse-label').style.display=hit?'flex':'none';
  required<HTMLInputElement>('show-bounds').disabled=!!hit;
  required<HTMLInputElement>('track-target').disabled=!!hit;
  required('motion-hint').textContent=comparing()?
    'Both outcomes start at impact. Drag either view to orbit both. Sound follows the rider.':hit?
    HIT_NAMES[hit]+' · '+(hit==='skimmer'?'The motion is isolated here. In water the rider sinks after the second stroke.':'Inspect the impact, rebound and final pose. Mirror the hit to compare the other side.'):
    review.kind!=='all'&&review.motion==='cycle'?entries[review.kind].counter:
    review.motion==='cycle'?'Cycle through each enemy’s combat states and vulnerable windows.'
    :review.motion==='shell'?'The first landing flips the shell. A second landing at 0.65 s compresses the belly and starts a rebound.'
    :review.motion==='roast'?'The defeated Moa settles into a harmless roast. A fresh spin clears it without awarding points.'
    :review.motion==='defeat'||review.motion==='flung'?'The model stays visible after defeat to reveal any animation that fails to settle.'
    :`Inspect ${review.motion} throughout its full motion, including compression and rebound.`;
}
function setKind(kind:ReviewKey|'all'):void {
  if(kind!=='all'&&!ROSTER.includes(kind))return;
  review.kind=kind;kindInput.value=kind;refreshStateOptions();seekFrame(0);setCamera(review.camera==='orbit'?'quarter':review.camera);
  required('view-title').textContent=kind==='all'?'Full roster':`${entries[kind].name} · ${kind}`;
}
function setMotion(motion:string):void {
  review.motion=motion;refreshStateOptions();seekFrame(0);
  setCamera(review.camera==='orbit'?'quarter':review.camera);
}
function setPlaying(playing:boolean):void {review.playing=playing;updateTransport();updateDiagnostics();}
function setSpeed(speed:number):void {review.speed=THREE.MathUtils.clamp(speed,.1,3);speedInput.value=String(review.speed);updateDiagnostics();}
/** Size the frame for the complete action, not just its first pose.
 * Cases with moving silhouettes reserve room for landing, recovery or
 * an outstretched limb. Fixed targets avoid camera motion while scrubbing. */
function framing(view:View,enemy=false) {
  const kind=review.kind;
  const motion=enemy&&comparing()?(kind==='turtle'||kind==='ironback'?'shell':kind==='moa'?'roast':'defeat'):review.motion;
  const top=view==='top';
  const shot=(targetY:number,halfWidth:number,halfHeight:number,targetZ=0,targetX=0)=>
    ({target:new THREE.Vector3(targetX,targetY,targetZ),halfWidth,halfHeight});
  if(kind==='all')return shot(1.47,15.8,10.1);
  const hit=enemy?null:playerHit();
  if(hit){
    const high=['charger','skimmer','spiker','eruption','pouncer','return-fire','lob','hook'].includes(hit);
    const forward=['turtle','ironback','grindosaurus','spinner','diver'].includes(hit);
    if(forward)return shot(1.36,2.5,top?2.96:2.48,.23);
    return high?shot(1.78,2.5,top?2.91:2.69):shot(1.5,2.37,top?2.68:2.24,-.1);
  }
  if(motion==='shell')return shot(1.34,2.44,2.17);
  if(motion==='defeat'){
    if(kind==='diver')return shot(2.4,2.7,3.02);
    if(kind==='floater')return shot(1.79,2.48,2.42);
    if(kind==='charger')return shot(2.08,4.07,top?3.98:3.64);
    if(kind==='carrier')return shot(1.52,2.46,2.17);
    if(kind==='grunt')return shot(1.54,2.81,2.51);
    if(kind==='keeper'||kind==='shade')return shot(1.42,2.54,2.08);
    if(kind==='snapper')return shot(1.27,2.94,2.32);
    if(kind==='spiker')return shot(1.25,2.35,2);
    if(kind==='burrower')return shot(1,2.54,2.17);
    if(kind==='leaper'||kind==='skimmer')return shot(.82,2.79,2.21);
    if(kind==='grindosaurus')return shot(1.51,3.23,top?2.96:2.42);
    if(kind==='hopper'||kind==='pouncer')return shot(1.41,2.87,2.31);
    if(kind==='angryball')return shot(1.13,2.04,1.67);
  }
  if(motion==='flung'||motion.endsWith('-flung')){
    const size=tumbleHeight(kind);
    return shot(size,size*1.24,size*1.16);
  }
  if(motion==='defeat'&&(kind==='hunter'||kind==='guardian'))return shot(1.25,2.85,2.36,0,.95);
  if(motion==='roast')return shot(2.04,2.62,2.9,.35);
  if(motion==='crab-carcass')return shot(.43,2.35,1.82);
  const jump=motion==='cycle'||motion==='leap';
  switch(kind){
    case 'hunter':case 'guardian':return shot(1.32,2.35,1.85);
    case 'grindosaurus':return shot(1.33,3.2,2.7);
    case 'mortar':return shot(.88,2.75,top?2.95:2.12,.7);
    case 'pouncer':
      if(motion==='cycle'||motion==='impact')return shot(jump?1.75:1.05,4.55,top?4.65:jump?3.5:2.55);
      if(jump)return shot(2.1,3.4,2.9);
      break;
    case 'hopper':if(jump)return shot(2.1,3.4,2.9);break;
    case 'moa':return shot(2.05,3,3.1);
    case 'diver':
      if(motion==='impact')return shot(1.02,2.35,1.76);
      if(motion==='perch')return shot(4.05,2.35,1.9);
      return shot(2.62,3.1,3.59);
    case 'leaper':return shot(2.85,3.1,3.56);
    case 'sweeper':return shot(1.3,2.35,1.82);
    case 'charger':return shot(1.3*BULL.sizeMultiplier,2*BULL.sizeMultiplier,1.8*BULL.sizeMultiplier);
    case 'shade':return shot(1.47,2.35,1.82);
    case 'floater':return motion==='cycle'||motion==='swoop'?shot(1.45,2.35,2.15):shot(2,2.35,1.82);
    case 'spinner':case 'snapper':return shot(1.05,3,top?2.55:1.82);
  }
  return shot(1.05,2.35,1.82);
}

function setCamera(view:Exclude<View,'orbit'>):void {
  review.camera=view;
  const solo=review.kind!=='all';
  const closeToGround=!!playerHit()||['defeat','crab-carcass','roast'].includes(review.motion);
  const {target,halfWidth,halfHeight}=framing(view,comparing());
  const split=comparing();
  stage.classList.toggle('stacked',stacked());
  const width=stage.clientWidth,height=stage.clientHeight;
  const aspect=width/Math.max(1,height)*(split?(stacked()?2:.5):1);
  camera.aspect=partner.aspect=aspect;
  camera.updateProjectionMatrix();partner.updateProjectionMatrix();
  const direction=view==='front'?new THREE.Vector3(0,solo?.045:1.12,1):view==='side'?new THREE.Vector3(1,solo?.045:.9,0)
    :view==='back'?new THREE.Vector3(0,solo?.045:.9,-1):view==='top'?new THREE.Vector3(0,1,.001):new THREE.Vector3(.643,closeToGround?.55:solo?.18:.8,.766);
  const distance=Math.max(halfHeight,halfWidth/Math.max(.4,camera.aspect))/Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
  if(split){
    const other=framing(view);
    heightRatio=Math.max(other.halfHeight,other.halfWidth/Math.max(.4,aspect))/
      Math.max(halfHeight,halfWidth/Math.max(.4,aspect));
    homeTarget.copy(target);partnerTarget.copy(other.target);
  }
  controls.target.copy(target);camera.position.copy(target).addScaledVector(direction.normalize(),distance);controls.update();
  document.querySelectorAll<HTMLButtonElement>('[data-camera]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.camera===view)));
}
const all=[...actors,...boards];
function info(actor:Actor|BoardPreview){
  return actor instanceof BoardPreview?{status:actor.assetStatus,error:undefined}:actor.visual.diagnostics;
}
function count(status:string){return all.filter(actor=>info(actor).status===status).length;}
function diagnostics():Record<string,unknown> {
  return {kind:review.kind,motion:review.motion,frame:review.frame,time:review.frame/FPS,totalFrames:durationFrames(),playing:review.playing,
    playbackSpeed:review.speed,camera:review.camera,cameraPosition:camera.position.toArray(),
    loaded:count('ready'),
    playerDeath:playerHit()?preview?.diagnostics??{ready:false,error:previewError}:null,
    comparison:comparing(),assets:playerHit()&&!comparing()?[]:all.filter(actor=>review.kind==='all'||actor.id===review.kind).map(actor=>actor instanceof BoardPreview?actor.diagnostics():({
      ...actor.visual.diagnostics,kind:actor.id,state:actor.frame.state,stateTime:actor.frame.stateTime,grounded:actor.frame.grounded,
      alive:actor.frame.alive,rootPosition:actor.visual.group.position.toArray(),rootScale:actor.visual.group.scale.toArray(),
    }))};
}
function updateDiagnostics():void {
  const ready=count('ready'), failed=count('error');
  required('asset-status').textContent=`${ready} / ${ROSTER.length} models ready${failed?` · ${failed} missing`:''}`;
  required('loading-message').textContent=failed?`${failed} asset${failed===1?' is':'s are'} unavailable. Place the baked GLBs in public/enemies/ and reload assets.`
    :ready<ROSTER.length?'Loading generated enemy models…':'';
  if(playerHit()&&!preview)required('loading-message').textContent=previewError?'Player unavailable. Reload assets to retry.':'Preparing player rig…';
  for(const actor of all){
    const {status,error}=info(actor);
    actor.status.textContent=status==='ready'?'Ready':status==='error'?'Missing / failed':'Loading…';
    actor.label.dataset.status=status;
    actor.label.title=`${entries[actor.id].name} · ${actor.id} · ${status}${error?` · ${error}`:''}`;
  }
  diagnosticsElement.textContent=JSON.stringify(diagnostics(),null,2);
  document.body.dataset.readyCount=String(ready);document.body.dataset.reviewKind=review.kind;
}
const projected=new THREE.Vector3();
function positionLabels():void {
  if(review.kind!=='all')return;
  const width=stage.clientWidth,height=stage.clientHeight;
  const small=width<900||height<536||review.camera!=='front';
  stage.classList.toggle('numbered',small);
  for(const actor of all){
    if(actor.label.hidden)continue;
    projected.copy(actor.home);
    if(small)projected.y-=.36;
    // Project from each actor's feet towards the viewer, including in
    // the rear and side views. This keeps the button below its owner.
    const front=actor.id==='charger'||actor.id==='grindosaurus'?2.42:1.78;
    const offset=small?1.94:front;
    const azimuth=controls.getAzimuthalAngle();
    projected.x+=Math.sin(azimuth)*offset;
    projected.z+=Math.cos(azimuth)*offset;
    projected.project(camera);
    actor.label.style.left=`${(projected.x*.5+.5)*width}px`;
    actor.label.style.top=`${(-projected.y*.5+.5)*height}px`;
    actor.label.style.visibility=projected.z<1&&projected.z>-1?'visible':'hidden';
  }
}
compareButton.addEventListener('click',()=>{
  const contact=review.motion==='player-contact'||review.motion==='compare-contact';
  const frame=playerHit()||['defeat','shell','roast'].includes(review.motion)?review.frame:0;
  setMotion(comparing()?(contact?'player-contact':'player-hit'):(contact?'compare-contact':'compare'));
  if(frame)seekFrame(frame);
});
reverse.addEventListener('change',()=>seekFrame(review.frame));
kindInput.addEventListener('change',()=>setKind(kindInput.value as ReviewKey|'all'));
stateInput.addEventListener('change',()=>setMotion(stateInput.value));speedInput.addEventListener('change',()=>setSpeed(Number(speedInput.value)));
playButton.addEventListener('click',()=>setPlaying(!review.playing));
required('previous-frame').addEventListener('click',()=>{setPlaying(false);seekFrame(review.frame-1);});
required('next-frame').addEventListener('click',()=>{setPlaying(false);seekFrame(review.frame+1);});
required('restart').addEventListener('click',()=>seekFrame(0));
for(const input of [timeline,frameInput]){
  input.addEventListener('focus',()=>setPlaying(false));
  input.addEventListener('pointerdown',()=>setPlaying(false));
}
// Capture the user's edit before setPlaying refreshes the transport values.
timeline.addEventListener('input',()=>{const frame=Number(timeline.value);setPlaying(false);seekFrame(frame);});
function applyFrameEdit():void {
  const frame=frameInput.valueAsNumber;setPlaying(false);
  if(Number.isFinite(frame))seekFrame(frame);
}
frameInput.addEventListener('input',applyFrameEdit);
frameInput.addEventListener('change',applyFrameEdit);
frameInput.addEventListener('blur',()=>{applyFrameEdit();frameInput.value=String(review.frame);});
required<HTMLInputElement>('show-bounds').addEventListener('change',event=>{review.showBounds=(event.target as HTMLInputElement).checked;actors.forEach(showBounds);for(const board of boards)board.bounds(review.showBounds,review.showSkeleton);});
required<HTMLInputElement>('show-skeleton').addEventListener('change',event=>{review.showSkeleton=(event.target as HTMLInputElement).checked;if(playerHit())seekFrame(review.frame);for(const actor of actors)if(actor.skeleton)actor.skeleton.visible=actor.group.visible&&review.showSkeleton;for(const board of boards)board.bounds(review.showBounds,review.showSkeleton);});
required<HTMLInputElement>('track-target').addEventListener('change',event=>{review.trackTarget=(event.target as HTMLInputElement).checked;seekFrame(review.frame);});
required<HTMLInputElement>('play-sounds').addEventListener('change',event=>{review.sound=(event.target as HTMLInputElement).checked;if(review.sound)void prepareEnemySounds(actors);for(const actor of actors)resetEnemySounds(actor);});
required('reload-assets').addEventListener('click',()=>location.reload());
document.querySelectorAll<HTMLButtonElement>('[data-camera]').forEach(button=>button.addEventListener('click',()=>setCamera(button.dataset.camera as Exclude<View,'orbit'>)));
controls.addEventListener('start',()=>{review.camera='orbit';document.querySelectorAll<HTMLButtonElement>('[data-camera]').forEach(button=>button.setAttribute('aria-pressed','false'));});
window.addEventListener('keydown',event=>{
  if((event.target as HTMLElement)?.matches('input,select,textarea,button'))return;
  if(event.code==='Space'){event.preventDefault();setPlaying(!review.playing);}
  if(event.code==='ArrowRight'||event.code==='ArrowLeft'){event.preventDefault();setPlaying(false);seekFrame(review.frame+(event.code==='ArrowRight'?1:-1));}
});
const resize=new ResizeObserver(()=>{
  renderer.setSize(stage.clientWidth,stage.clientHeight,false);
  if(review.camera!=='orbit')setCamera(review.camera);
  else if(comparing())setCamera('quarter');
  else{camera.aspect=stage.clientWidth/Math.max(1,stage.clientHeight);camera.updateProjectionMatrix();}
});resize.observe(stage);
const canvasSize=new THREE.Vector2();
function drawReview():void {
  if(!comparing()){renderer.render(scene,camera);return;}
  renderer.getSize(canvasSize);
  const {x:w,y:h}=canvasSize, vertical=stacked();
  const split=Math.floor((vertical?h:w)*.5);
  // Copy the orbit, zoom and pan expressed in each framing's own units.
  partner.quaternion.copy(camera.quaternion);
  partner.position.subVectors(camera.position,homeTarget).multiplyScalar(heightRatio).add(partnerTarget);
  renderer.setScissorTest(true);
  try{
    riderStage.visible=false;
    const a=vertical?0:split,b=vertical?split:0;
    renderer.setScissor(0,b,vertical?w:a,h-b);
    renderer.setViewport(0,b,vertical?w:a,h-b);
    renderer.render(scene,camera);
    enemyStage.visible=false;riderStage.visible=true;
    renderer.setScissor(a,0,w-a,vertical?b:h);
    renderer.setViewport(a,0,w-a,vertical?b:h);
    renderer.render(scene,partner);
  }finally{
    enemyStage.visible=riderStage.visible=true;
    renderer.setScissorTest(false);
    renderer.setViewport(0,0,w,h);
  }
}
let disposed=false,animationHandle=0,lastNow=performance.now(),accumulator=0,lastDiagnostics=0;
function render(now:number):void {
  if(disposed)return;
  const elapsed=Math.min(.1,Math.max(0,(now-lastNow)/1000));lastNow=now;
  if(review.playing&&(!playerHit()||preview)){
    accumulator+=elapsed*review.speed;
    while(accumulator>=1/FPS){
      accumulator-=1/FPS;
      if(review.frame>=durationFrames()-1)seekFrame(0);else{review.frame++;applyFrame(1/FPS,review.frame,true);}
    }
    updateTransport();
  }else accumulator=0;
  controls.update();drawReview();positionLabels();
  if(now-lastDiagnostics>200){updateDiagnostics();lastDiagnostics=now;}
  animationHandle=requestAnimationFrame(render);
}
setKind(review.kind);seekFrame(Number(query.get('frame')??0));
for(const actor of actors)void actor.visual.ready.then(()=>{
  if(disposed)return;
  if(actor.visual.diagnostics.status==='ready'){
    actor.skeleton=new THREE.SkeletonHelper(actor.visual.group);actor.skeleton.visible=review.showSkeleton&&actor.group.visible;enemyStage.add(actor.skeleton);
    const material=actor.skeleton.material as THREE.LineBasicMaterial;material.depthTest=false;actor.skeleton.renderOrder=10;
  }
  if(review.kind==='all'||review.kind===actor.id)seekFrame(review.frame);
});
for(const board of boards)void board.ready.then(()=>{
  if(!disposed&&(review.kind==='all'||review.kind===board.id))seekFrame(review.frame);
});
(window as unknown as {__enemyReview:Record<string,unknown>}).__enemyReview={review,actors,boards,scene,camera,renderer,sfx,
  setKind,setMotion,seekFrame,setCamera,setPlaying,setSpeed,drawReview,getDiagnostics:diagnostics};
animationHandle=requestAnimationFrame(render);
window.addEventListener('beforeunload',()=>{
  disposed=true;cancelAnimationFrame(animationHandle);resize.disconnect();controls.dispose();
  for(const actor of actors){actor.visual.dispose();actor.signal?.dispose();}
  for(const board of boards)board.dispose();
  preview?.dispose();
  const geometry=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();
  scene.traverse(object=>{const mesh=object as THREE.Mesh;if(mesh.geometry)geometry.add(mesh.geometry);
    if(mesh.material)for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])materials.add(material);});
  for(const value of geometry)value.dispose();for(const value of materials)value.dispose();key.shadow.map?.dispose();renderer.dispose();
});

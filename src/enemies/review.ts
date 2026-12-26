import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createEnemyVisual } from './runtime';
import { sfx } from '../audio';
import { ENEMY_KINDS, type EnemyKind, type EnemyAnimationFrame } from './types';
import {ENEMY_NAMES, ENEMY_ROSTER} from './catalog';
import {updateCombatBoxes, type CombatActor} from './combat';
import {EnemyMind, BEATS, bladeTravel, burrowHeight, diveHeight, sweepHeight} from './tactics';
import {EnemySignal} from './signals';
import {updateMoaAttack} from './moaBehavior';
import {newLeaper} from './leaper';
import {ease} from './motion';
import {prepareEnemySounds,resetEnemySounds,updateEnemySounds} from './sounds';
import {BULL} from './bull';
import {ENEMY_REVIEW_CYCLES} from './reviewCycles';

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
const ROSTER:readonly EnemyKind[]=ENEMY_KINDS;
const NAMES=ENEMY_NAMES;
const CYCLES=ENEMY_REVIEW_CYCLES;
type View='front'|'quarter'|'side'|'back'|'top'|'orbit';
const initialKind=query.get('kind');
const review={kind:ROSTER.includes(initialKind as EnemyKind)?initialKind as EnemyKind:'all' as EnemyKind|'all',
  motion:query.get('state')??'cycle',frame:0,playing:query.get('paused')!=='1',speed:1,
  camera:(['front','quarter','side','back','top'].includes(query.get('view')??'')?query.get('view'):'front') as View,
  showBounds:false,showSkeleton:false,trackTarget:true,sound:false};
const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.domElement.setAttribute('aria-label','Generated enemy models and animation states');stage.prepend(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color(0x0f1b23);
const camera=new THREE.PerspectiveCamera(35,1,.03,160);
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;
controls.dampingFactor=.12;controls.minDistance=1.1;controls.maxDistance=68;controls.maxPolarAngle=Math.PI*.49;
const hemi=new THREE.HemisphereLight(0xe9f5ff,0x7a7970,1.5);scene.add(hemi);
const key=new THREE.DirectionalLight(0xfff4dd,2.5);key.position.set(-5,9,7);key.castShadow=true;
key.shadow.mapSize.set(2048,2048);key.shadow.camera.left=key.shadow.camera.bottom=-18;
key.shadow.camera.right=key.shadow.camera.top=18;key.shadow.camera.far=40;key.shadow.normalBias=.015;scene.add(key);
const rim=new THREE.DirectionalLight(0xb6d7ff,1.4);rim.position.set(5,4,-6);scene.add(rim);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(50,50),new THREE.MeshStandardMaterial({color:0x1b2c32,roughness:.95}));
floor.rotation.x=-Math.PI/2;floor.position.y=-.04;floor.receiveShadow=true;scene.add(floor);
const grid=new THREE.GridHelper(40,40,0x48636b,0x2b4049);grid.position.y=-.035;scene.add(grid);
interface Actor extends CombatActor {
  home:THREE.Vector3;label:HTMLButtonElement;status:HTMLTableCellElement;
  alive:boolean; signal?:EnemySignal; helpers:THREE.Box3Helper[];
  skeleton:THREE.SkeletonHelper|null;frame:EnemyAnimationFrame;
}
const actors:Actor[]=[];
kindInput.options[0].textContent=`Full roster · ${ROSTER.length} enemies`;
const siteRoot=new URL('../../',location.href);
// Put tall silhouettes behind short ones, including the marlin's apex.
const lineup:EnemyKind[]=['leaper','diver','moa','charger','pouncer','floater','hunter','sweeper','hopper','burrower',
  'sentry','mortar','spinner','carrier','spiker','grunt','snapper','ironback','turtle'];
for(const kind of ROSTER){
  const index=lineup.indexOf(kind);
  const option=document.createElement('option');option.value=kind;option.textContent=`${NAMES[kind]} · ${kind}`;kindInput.append(option);
  const visual=createEnemyVisual(kind,{url:new URL(`enemies/${ENEMY_ROSTER[kind].rig}.glb`,siteRoot).href});
  scene.add(visual.group);
  const label=document.createElement('button');label.className='actor-label';label.textContent=NAMES[kind];
  label.addEventListener('click',()=>setKind(kind));stage.append(label);
  const row=document.createElement('tr'),name=document.createElement('td'),status=document.createElement('td');
  name.textContent=kind;status.textContent='Loading…';row.append(name,status);required('roster-status').append(row);
  const mind=new EnemyMind(),box=new THREE.Box3(),attackBox=new THREE.Box3();
  const helpers=[new THREE.Box3Helper(box,0xefba74),new THREE.Box3Helper(mind.targetBox,0x78fff1),
    new THREE.Box3Helper(mind.contactBox,0xff635e),new THREE.Box3Helper(attackBox,0xff4061),
    new THREE.Box3Helper(mind.otherClaw,0xff4061)];
  for(const helper of helpers){helper.visible=false;scene.add(helper);}
  const signal=['burrower','mortar','diver','pouncer'].includes(kind)?new EnemySignal(scene):undefined;
  const home=new THREE.Vector3((index%5-2+(index>=15?.5:0))*4.42,0,(Math.floor(index/5)-1.5)*5);
  actors.push({kind,visual,group:visual.group,state:ENEMY_ROSTER[kind].start,stateT:0,alive:true,home,label,status,helpers,
    box,mind,attackBox,signal,vy:0,baseY:0,touchHurt:true,
    fish:kind==='leaper'?newLeaper(4.6,4.6,2):undefined,axis:'z',skeleton:null,
    frame:{state:CYCLES[kind][0].state,stateTime:0,time:0,speed:0,verticalVelocity:0,grounded:kind!=='floater',alive:true,flung:false}});
}

function cycleFrames(kind:EnemyKind):number{return CYCLES[kind].reduce((sum,part)=>sum+part.frames,0);}
function durationFrames():number {
  if(review.motion==='defeat')return 60;if(review.motion==='flung')return 96;if(review.motion==='idle')return 180;
  if(review.motion==='cycle')return review.kind==='all'?Math.max(...ROSTER.map(cycleFrames)):cycleFrames(review.kind);
  if(review.kind==='all')return 180;
  return CYCLES[review.kind].find(part=>part.state===review.motion)?.frames??180;
}
function selectedSegment(kind:EnemyKind,frame:number):{state:string;speed:number;time:number} {
  if(review.motion==='idle'||review.motion==='defeat'||review.motion==='flung'||review.motion==='crab-carcass'||review.motion==='crab-carcass-flung')return {state:review.motion,speed:0,time:frame/FPS};
  if(review.motion!=='cycle'){
    const part=CYCLES[kind].find(value=>value.state===review.motion)??CYCLES[kind][0];
    return {state:part.state,speed:part.speed,time:frame/FPS};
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
  const part=selectedSegment(actor.kind,frame),time=frame/FPS;
  const flung=review.motion==='flung'||review.motion==='crab-carcass-flung';
  const alive=review.motion!=='defeat'&&review.motion!=='crab-carcass'&&!flung;
  const {kind}=actor, {state,time:t}=part;
  const leap=state==='leap', up=1-2*t/BEATS.pouncer.air;
  const verticalVelocity=!leap?0:kind==='leaper'?48*(1-2*t):kind==='pouncer'?9*up/BEATS.pouncer.air:8.6-24*t;
  const blades=bladeTravel(state==='out'||state==='low'||state==='high',t);
  const charge=state==='charge'?ease(t/BEATS.mortar.charge):['fire','flight','burst'].includes(state)?1:0;
  const warning=state==='tremor'?ease(t/BEATS.burrower.tremor):state==='lock'?ease(t/BEATS.diver.lock):
    state==='crouch'?ease(t/BEATS.pouncer.gather):state==='gather'?ease(t/BEATS.hunter.gather):
    state==='raise'?ease(t/BEATS.snapper.raise):charge;
  return {kind,state,stateTime:t,time,speed:part.speed,verticalVelocity,
    grounded:kind!=='floater'&&kind!=='diver'&&!leap,alive,flung,warning,blades,aimPitch:.5+.46*charge};
}
function layoutActor(actor:Actor):void {
  const {visual,kind,frame,mind}=actor, solo=review.kind!=='all',shown=!solo||review.kind===kind;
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
  mind.target.copy(p);
  if(kind==='mortar')mind.target.z+=solo?1.65:1.2;
  mind.blades=frame.blades??0;
  mind.warning=frame.warning??0;
  mind.radius=state==='impact'&&kind==='pouncer'?BEATS.pouncer.radius*t/BEATS.pouncer.impact:
    state==='burst'?BEATS.mortar.radius*ease(t/.08):0;
  actor.touchHurt=kind==='burrower'?state==='exposed'||state==='erupt'&&t>=.13:
    kind==='spinner'||kind==='sweeper'?['out','low','high'].includes(state)&&mind.blades>=.45:
    kind==='leaper'?state==='leap':!['impact','recover','tuck','return','reel','lift'].includes(state);
  if(kind==='hopper'&&state==='leap')p.y=Math.max(0,8.6*t-12*t**2);
  if(kind==='pouncer'&&state==='leap')p.y=9*(t/BEATS.pouncer.air)*(1-t/BEATS.pouncer.air);
  if(kind==='burrower'&&frame.alive&&state!=='idle')p.y=burrowHeight(state,t);
  if(kind==='diver')p.y=diveHeight(state,t);
  if(kind==='sweeper')p.y=sweepHeight(state,t);
  if(kind==='floater')p.y=state==='swoop'?1.65-Math.sin(Math.min(1,t/.8)*Math.PI)*1.3:1.65+Math.sin(frame.time*3)*.18;
  if(frame.flung){p.y+=.65;visual.group.rotation.x=t*9;visual.group.rotation.y=t*5;}
  if(kind==='sentry'||kind==='mortar')visual.body.rotation.y=review.trackTarget?Math.sin(frame.time*1.1)*.75:0;
}
function showBounds(actor:Actor):void {
  for(const [i,helper] of actor.helpers.entries()){
    const active=i!==2||actor.touchHurt;
    helper.visible=review.showBounds&&actor.group.visible&&actor.alive&&active&&!helper.box.isEmpty();
  }
}
function applyFrame(dt:number,frame:number,audible=false):void {
  for(const actor of actors){
    actor.frame=sampleActor(actor,frame);
    layoutActor(actor);
    if(!actor.group.visible)continue;
    actor.state=actor.frame.state;actor.stateT=actor.frame.stateTime;actor.alive=actor.frame.alive;
    actor.vy=actor.frame.verticalVelocity;
    actor.visual.update(dt,actor.frame);
    updateCombatBoxes(actor);
    if(actor.kind==='moa')updateMoaAttack(actor);
    if(actor.fish&&actor.state==='leap'){
      const lift=4*4.6*actor.stateT*(1-actor.stateT);
      for(const volume of [actor.box,actor.mind.contactBox,actor.mind.targetBox]){
        volume.min.y+=lift;volume.max.y+=lift;
      }
    }
    showBounds(actor);
    actor.signal?.update(actor);
    if(audible&&review.sound)updateEnemySounds(actor,dt,actor.frame.speed,camera.position);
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
  // Replaying the adapter owns mixer time and state transitions. Setting the
  // frame metadata alone would leave imported AnimationActions at stale times.
  for(const actor of actors){actor.visual.reset();resetEnemySounds(actor);}
  applyFrame(0,0);
  for(let index=1;index<=review.frame;index++)applyFrame(1/FPS,index);
  updateTransport();updateDiagnostics();
}
function refreshStateOptions():void {
  const states=review.kind==='all'?[]:[...new Set(CYCLES[review.kind].map(part=>part.state))].filter(s=>s!=='idle');
  const carcass=review.kind==='grunt'?[["crab-carcass","Stomped crab · X eyes"],["crab-carcass-flung","Stomped crab · flung"]]:[];
  const options=[['cycle','Combat cycle'],['idle','Idle / settle'],...states.map(value=>[value,value[0].toUpperCase()+value.slice(1)]),['defeat','Defeat · compression'],['flung','Defeat · airborne tumble'],...carcass];
  if(!options.some(([value])=>value===review.motion))review.motion='cycle';
  stateInput.replaceChildren(...options.map(([value,label])=>{const option=document.createElement('option');option.value=value;option.textContent=label;return option;}));
  stateInput.value=review.motion;
  required('motion-hint').textContent=review.kind!=='all'&&review.motion==='cycle'?ENEMY_ROSTER[review.kind].counter:
    review.motion==='cycle'?'Cycle through each enemy’s combat states and vulnerable windows.'
    :review.motion==='defeat'||review.motion==='flung'?'The model stays visible after defeat to reveal any animation that fails to settle.'
    :`Inspect ${review.motion} throughout its full motion, including compression and rebound.`;
}
function setKind(kind:EnemyKind|'all'):void {
  if(kind!=='all'&&!ENEMY_KINDS.includes(kind))return;
  review.kind=kind;kindInput.value=kind;refreshStateOptions();seekFrame(0);setCamera(review.camera==='orbit'?'quarter':review.camera);
  required('view-title').textContent=kind==='all'?'Full roster':`${NAMES[kind]} · ${kind}`;
}
function setMotion(motion:string):void {
  review.motion=motion;refreshStateOptions();seekFrame(0);
  if(review.camera!=='orbit')setCamera(review.camera);
}
function setPlaying(playing:boolean):void {review.playing=playing;updateTransport();updateDiagnostics();}
function setSpeed(speed:number):void {review.speed=THREE.MathUtils.clamp(speed,.1,3);speedInput.value=String(review.speed);updateDiagnostics();}
function setCamera(view:Exclude<View,'orbit'>):void {
  review.camera=view;
  const solo=review.kind!=='all',jumpingHopper=(review.kind==='hopper'||review.kind==='pouncer')&&(review.motion==='cycle'||review.motion==='leap');
  const swoopingFloater=review.kind==='floater'&&(review.motion==='cycle'||review.motion==='swoop');
  const stompedCrab=review.kind==='grunt'&&review.motion.startsWith('crab-carcass');
  const high=review.kind==='leaper'||review.kind==='diver';
  const targetY=high?2.85:review.kind==='sweeper'?1.3:review.kind==='hunter'?1.32:stompedCrab?.43:review.kind==='moa'?2.05:swoopingFloater?1.45:review.kind==='floater'?2.0:jumpingHopper?2.1:review.kind==='charger'?1.3*BULL.sizeMultiplier:1.05;
  const target=new THREE.Vector3(0,solo?targetY:1.47,jumpingHopper?(view==='side'?-1.8:view==='quarter'?-1.1:0):0);
  const direction=view==='front'?new THREE.Vector3(0,solo?.045:1.12,1):view==='side'?new THREE.Vector3(1,solo?.045:.9,0)
    :view==='back'?new THREE.Vector3(0,solo?.045:.9,-1):view==='top'?new THREE.Vector3(0,1,.001):new THREE.Vector3(.643,stompedCrab?.55:solo?.18:.8,.766);
  const halfWidth=solo?(high?3.1:jumpingHopper?(view==='front'||view==='back'?2.1:3.4):review.kind==='charger'?2*BULL.sizeMultiplier:review.kind==='moa'||review.kind==='spinner'||review.kind==='snapper'?3:2.35):14.5,
    halfHeight=solo?(high?3.56:review.kind==='moa'?3.1:jumpingHopper?2.9:review.kind==='charger'?1.8*BULL.sizeMultiplier:swoopingFloater?2.15:1.82):9.6;
  const distance=Math.max(halfHeight,halfWidth/Math.max(.4,camera.aspect))/Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
  controls.target.copy(target);camera.position.copy(target).addScaledVector(direction.normalize(),distance);controls.update();
  document.querySelectorAll<HTMLButtonElement>('[data-camera]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.camera===view)));
}
function diagnostics():Record<string,unknown> {
  return {kind:review.kind,motion:review.motion,frame:review.frame,time:review.frame/FPS,totalFrames:durationFrames(),playing:review.playing,
    playbackSpeed:review.speed,camera:review.camera,cameraPosition:camera.position.toArray(),
    loaded:actors.filter(actor=>actor.visual.diagnostics.status==='ready').length,
    assets:actors.filter(actor=>review.kind==='all'||actor.kind===review.kind).map(actor=>({
      ...actor.visual.diagnostics,state:actor.frame.state,stateTime:actor.frame.stateTime,grounded:actor.frame.grounded,
      alive:actor.frame.alive,rootPosition:actor.visual.group.position.toArray(),rootScale:actor.visual.group.scale.toArray(),
    }))};
}
function updateDiagnostics():void {
  const ready=actors.filter(actor=>actor.visual.diagnostics.status==='ready').length;
  const failed=actors.filter(actor=>actor.visual.diagnostics.status==='error').length;
  required('asset-status').textContent=`${ready} / ${ROSTER.length} models ready${failed?` · ${failed} missing`:''}`;
  required('loading-message').textContent=failed?`${failed} asset${failed===1?' is':'s are'} unavailable. Place the baked GLBs in public/enemies/ and reload assets.`
    :ready<ROSTER.length?'Loading generated enemy models…':'';
  for(const actor of actors){const info=actor.visual.diagnostics;actor.status.textContent=info.status==='ready'?'Ready':info.status==='error'?'Missing / failed':'Loading…';
    actor.label.dataset.status=info.status;actor.label.title=`${actor.kind} · ${info.status}${info.error?` · ${info.error}`:''}`;}
  diagnosticsElement.textContent=JSON.stringify(diagnostics(),null,2);
  document.body.dataset.readyCount=String(ready);document.body.dataset.reviewKind=review.kind;
}
const projected=new THREE.Vector3();
function positionLabels():void {
  for(const actor of actors){
    if(actor.label.hidden)continue;
    projected.copy(actor.home);
    projected.z+=actor.kind==='charger'?2.42:1.78;
    projected.project(camera);
    actor.label.style.left=`${(projected.x*.5+.5)*stage.clientWidth}px`;
    actor.label.style.top=`${(-projected.y*.5+.5)*stage.clientHeight}px`;
    actor.label.style.visibility=projected.z<1&&projected.z>-1?'visible':'hidden';
  }
}
kindInput.addEventListener('change',()=>setKind(kindInput.value as EnemyKind|'all'));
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
required<HTMLInputElement>('show-bounds').addEventListener('change',event=>{review.showBounds=(event.target as HTMLInputElement).checked;actors.forEach(showBounds);});
required<HTMLInputElement>('show-skeleton').addEventListener('change',event=>{review.showSkeleton=(event.target as HTMLInputElement).checked;for(const actor of actors)if(actor.skeleton)actor.skeleton.visible=actor.group.visible&&review.showSkeleton;});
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
const resize=new ResizeObserver(()=>{renderer.setSize(stage.clientWidth,stage.clientHeight,false);camera.aspect=stage.clientWidth/Math.max(1,stage.clientHeight);camera.updateProjectionMatrix();
  if(review.camera!=='orbit')setCamera(review.camera);});resize.observe(stage);
let disposed=false,animationHandle=0,lastNow=performance.now(),accumulator=0,lastDiagnostics=0;
function render(now:number):void {
  if(disposed)return;
  const elapsed=Math.min(.1,Math.max(0,(now-lastNow)/1000));lastNow=now;
  if(review.playing){
    accumulator+=elapsed*review.speed;
    while(accumulator>=1/FPS){
      accumulator-=1/FPS;
      if(review.frame>=durationFrames()-1)seekFrame(0);else{review.frame++;applyFrame(1/FPS,review.frame,true);}
    }
    updateTransport();
  }else accumulator=0;
  controls.update();renderer.render(scene,camera);positionLabels();
  if(now-lastDiagnostics>200){updateDiagnostics();lastDiagnostics=now;}
  animationHandle=requestAnimationFrame(render);
}
setKind(review.kind);seekFrame(Number(query.get('frame')??0));
for(const actor of actors)void actor.visual.ready.then(()=>{
  if(disposed)return;
  if(actor.visual.diagnostics.status==='ready'){
    actor.skeleton=new THREE.SkeletonHelper(actor.visual.group);actor.skeleton.visible=review.showSkeleton;scene.add(actor.skeleton);
    const material=actor.skeleton.material as THREE.LineBasicMaterial;material.depthTest=false;actor.skeleton.renderOrder=10;
  }
  if(review.kind==='all'||review.kind===actor.kind)seekFrame(review.frame);
});
(window as unknown as {__enemyReview:Record<string,unknown>}).__enemyReview={review,actors,scene,camera,renderer,sfx,
  setKind,setMotion,seekFrame,setCamera,setPlaying,setSpeed,getDiagnostics:diagnostics};
animationHandle=requestAnimationFrame(render);
window.addEventListener('beforeunload',()=>{
  disposed=true;cancelAnimationFrame(animationHandle);resize.disconnect();controls.dispose();
  for(const actor of actors){actor.visual.dispose();actor.signal?.dispose();}
  const geometry=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();
  scene.traverse(object=>{const mesh=object as THREE.Mesh;if(mesh.geometry)geometry.add(mesh.geometry);
    if(mesh.material)for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])materials.add(material);});
  for(const value of geometry)value.dispose();for(const value of materials)value.dispose();key.shadow.map?.dispose();renderer.dispose();
});

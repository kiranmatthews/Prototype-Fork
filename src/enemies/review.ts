import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { Level } from '../level';
import { CONST, TUNING } from '../tuning';
import { SWIMMING } from '../swimming';
import { AIR_CLEARANCE } from './airlane';
import { characterCollisionHeight } from '../character/collisionDimensions';
import { characterProportionSettings } from '../character/settings';
import { ContactMap, dropTest } from './reviewContact';
import { ScaleReview } from './reviewScale';
import { PassReview, commits } from './reviewPass';
import { reachText } from './placementGuide';
import { sampleCarrierPose } from './carrierVisual';
import { createRig } from './rig';
import { deflectSpin, enemyAttackHits, enemyBodyHits, enemyHurtBox, enemyProjectileHits, enemyTorsoHeight } from './combat';
import { landPress } from './press';
import { describeEncounter, closestShot } from './labHud';
import { droneActive } from './nest';
import { sliderOpening } from './slider';
import { BOARD_OPPONENTS, ENEMY_ROSTER } from './catalog';
import { ENEMY_KINDS, type RigKind } from './types';

const roles:RigKind[]=[...ENEMY_KINDS,'grindosaurus'];
const info=(kind:RigKind)=>kind==='grindosaurus'
  ? {...BOARD_OPPONENTS.grindosaurus,movement:'lane',rig:'quadruped',range:2.35,speed:1.5}
  : ENEMY_ROSTER[kind];
const actor=()=>level.enemies[0]??level.grindosauri[0];

const el=(id:string)=>document.getElementById(id)!;
const input=(id:string)=>el(id) as HTMLInputElement;
const menu=el('role') as HTMLSelectElement;
for(const kind of roles)menu.add(new Option(info(kind).name,kind));
let params=new URLSearchParams(location.search);
const query=params.get('kind') as RigKind;
type View='motion'|'scale'|'range';
const views:View[]=['motion','scale','range'];
const requested=params.get('view') as View;
let view:View=views.includes(requested)?requested:'motion';
menu.value=roles.includes(query)?query:'striker';
const reaction=el('reaction') as HTMLButtonElement;
const actions:Partial<Record<RigKind,string>>={
  guard:'Block spin',duelist:'Provoke counter',stompOnly:'Block spin',press:'Bounce on plate',
  antiAir:'Jump in lane',railRider:'Grind past',roadblock:'Ride past',sideswipe:'Ride past',turtle:'Convert to spring',disc:'Return disc',seeker:'Break ring',grindosaurus:'Load rail',
};
const stage=el('stage');
const scene=new T.Scene(), camera=new T.PerspectiveCamera(43,1,.06,110);
const scaleReview=new ScaleReview(scene), pass=new PassReview();
const contactMap=new ContactMap(scene);
const rangeCamera=new T.OrthographicCamera(-18,18,6,-6,.02,120);
const renderer=new T.WebGLRenderer({antialias:true});
stage.append(renderer.domElement);
renderer.setPixelRatio(devicePixelRatio);
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
const controls=new OrbitControls(camera,renderer.domElement);
controls.maxPolarAngle=Math.PI*.51;
controls.minDistance=2;controls.maxDistance=31;
const resize=()=>{
  camera.aspect=stage.clientWidth/stage.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(stage.clientWidth,stage.clientHeight,false);
};
new ResizeObserver(resize).observe(stage);resize();
const key=new T.DirectionalLight(0xffedd6,2.6);
key.position.set(4,10,6);key.castShadow=true;
Object.assign(key.shadow.camera,{left:-10,right:10,top:10,bottom:-10});
key.shadow.mapSize.set(1536,1536);
const rim=new T.DirectionalLight(0xa7d9ff,2);
rim.position.set(-2,3,-4);
const floor=new T.Mesh(new T.PlaneGeometry(100,112),new T.MeshStandardMaterial({color:0x283748}));
floor.rotation.x=-Math.PI/2;floor.position.y=-.005;floor.receiveShadow=true;
const grid=new T.GridHelper(96,96,0x6c8fac,0x425468);
const surface=new T.Mesh(new T.PlaneGeometry(96,96),new T.MeshBasicMaterial({
  color:0x33b2d6,opacity:.22,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
}));
surface.rotation.x=-Math.PI/2;
scene.add(surface);
const half=CONST.playerHalf, lower=characterCollisionHeight(characterProportionSettings.value);
const stature=lower/(2*half.y), upper=enemyTorsoHeight(false,false,stature);
const shoulders=()=>enemyTorsoHeight(level.enemyTargetBoard,input('low').checked,stature);
const probe=new T.Mesh(new T.CapsuleGeometry(.40,upper-.80,6,18),new T.MeshStandardMaterial({
  transparent:true,opacity:.44,color:0x8ab4ff,depthWrite:false,
}));
const cover=new T.Mesh(new T.BoxGeometry(2.8,1.5,.42),new T.MeshStandardMaterial({color:0x57677f}));
cover.position.set(0,.75,3);cover.castShadow=true;
const wall=new T.Box3().setFromObject(cover);
const opening=new T.Box3(), landingPlane=new T.Box3();
const probeBody=new T.Box3(), probeHurt=new T.Box3(), feet=new T.Vector3(), previousFeet=new T.Vector3();
const contact=el('contact');
const pointer=new T.Vector3(),dropPoint=new T.Vector3();
const immersion=()=>view==='range'?SWIMMING.strokeImmersion:SWIMMING.idleImmersion;
let lastHit=false,passContact:string|undefined;
scene.add(key,rim,new T.HemisphereLight(0xffffff,0xc6d0e5,1.65),floor,grid,probe,cover);
const helpers=[0x74fbe1,0xf4ca4f,0xff7861,0xff7861,0xd999ff].map(color=>{
  const helper=new T.Box3Helper(new T.Box3(),color);
  scene.add(helper);
  return helper;
});
let level:Level, kind:RigKind, bones:T.SkeletonHelper;
let preview:ReturnType<typeof createRig>;
let time=0, accumulator=0, running=true, railLoad=false;
let runZ:number|undefined, cameraZ=0, jumpTime=-1;
const riding=()=>kind==='roadblock'||kind==='sideswipe'||kind==='railRider';
function stopRun(){
  runZ=undefined;
  if(riding())reaction.textContent=actions[kind]!;
}
function replay(){
  build({x:input('x').value,y:input('y').value,low:input('low').checked});
}
function build(previous?:{x:string;y:string;low:boolean}){
  pass.active=false;
  if(level){
    bones.dispose();bones.removeFromParent();
    preview.group.removeFromParent();
    preview.mesh.geometry.dispose();preview.mesh.material.dispose();preview.skeleton.dispose();
    actor().group.parent?.removeFromParent();
    level.dispose();
  }
  time=accumulator=0;
  jumpTime=-1;
  kind=menu.value as RigKind;
  const role=info(kind);
  const aquatic=kind==='skimmer';
  const setup=view==='range'?pass.prepare(kind):undefined;
  const lab=setup?.lab, cfg=setup?.component;
  // Only the first encounter is reproduced. The test floor stays flat,
  // with +Z facing the player and the post centred at Z=0.
  const px=lab?.component.p[0]??(kind==='sideswipe'?Math.min(2.6,cfg?.range??role.range):0);
  const fixedFlight=kind==='airlane'&&(cfg?cfg.aloft:params.get('kind')===kind&&params.get('aloft')==='1'&&view!=='range');
  const py=kind==='railRider'?.8:fixedFlight?AIR_CLEARANCE:0;
  const practiceRail=lab?{z:8,len:38}:{z:5,len:54};
  floor.position.y=aquatic?-2.8:-.005;
  surface.visible=aquatic;
  railLoad=false;
  cameraZ=0;
  stopRun();
  reaction.removeAttribute('aria-pressed');
  if(kind==='grindosaurus')reaction.setAttribute('aria-pressed','false');
  reaction.hidden=!actions[kind];
  reaction.textContent=actions[kind]??'';
  const lesson=lab?.key??(cfg?.omni?(kind==='sentry'?'sentry360':'laser360'):kind);
  (el('play-encounter') as HTMLAnchorElement).href='./?playtest&level=enemy-lab&foe='+encodeURIComponent(lesson);
  // Run the actual level simulation in a separate scene. Show its live objects
  // on a neutral inspection floor, without course lighting, HUD or scenery.
  const world=new T.Scene();
  level=new Level(world,{id:lab?'enemy-lab':'enemy-test',name:'Inspection',data:{
    // This detached scene has no player or trial. Omit the automatic
    // stopwatch and its asset request on every role change.
    v:1,name:'Inspection',gentle:true,spawn:[0,.1,8],killY:-18,components:[
      {t:'platform',p:[0,aquatic?-3.3:-.5,0],s:[42,1,136]},
      ...(kind==='railRider'?[{t:'rail' as const,p:[0,.8,practiceRail.z] as [number,number,number],len:practiceRail.len}]:[]),
      cfg?{...cfg,p:[px,py,0],aloft:aquatic||cfg.aloft||undefined}:kind==='grindosaurus'?
        {t:'grindosaurus',p:[0,0,0],range:role.range,speed:role.speed,coverage:.65}:
        {t:'enemy',foe:kind,p:[px,py,0],range:role.range,speed:role.speed,
          aloft:aquatic||fixedFlight,yaw:kind==='runner'?90:kind==='sideswipe'?180:0},
      {t:'gate',p:[0,0,-17]},
    ],
  }});
  world.updateMatrixWorld(true);
  const e=actor(), parent=e.group.parent!;
  cover.scale.y=aquatic?2:1;
  cover.position.set(kind==='cable'?px+2.8:0,aquatic?0:.75,kind==='cable'?0:3);
  cover.rotation.y=kind==='cable'?Math.PI/2:0;
  wall.setFromObject(cover);
  for(const node of parent.children){
    if(node===level.rails[0]?.object||node===e.group||node.name==='Enemy ground signal'||node===level.enemies[0]?.cargo?.mesh||node===level.grindosauri[0]?.rail.object)continue;
    node.visible=false;
  }
  scene.add(parent);
  scene.background=new T.Color(0x192739);
  preview=createRig(kind);scene.add(preview.group);
  bones=new T.SkeletonHelper(preview.joints.Root);
  scene.add(bones);
  el('number').textContent=String(roles.indexOf(kind)+1).padStart(2,'0')+' / '+roles.length+'   ·   '+role.movement;
  el('name').textContent=role.name;
  el('hint').textContent=role.counter;
  el('rig').textContent=role.rig+' / '+preview.skeleton.bones.length+' joints / '+(preview.mesh.geometry.index!.count/3).toLocaleString()+' triangles';
  input('x').step=lab||view==='motion'?'.05':'.1';
  input('z').step=view==='motion'?'.05':'.1';
  input('x').value=previous?.x??String(lab?.lane??(kind==='cable'?2:0));
  el('height-label').textContent=aquatic?'Feet relative to water':'Feet above floor';
  input('y').min=aquatic?'-2.5':'0';
  input('y').step=aquatic?'.01':'.05';
  const rideHeight=py+(view==='range'&&pass.mounted?CONST.railRideHeight:0);
  input('y').value=kind==='railRider'?String(rideHeight):previous?.y??String(aquatic?-immersion():0);
  input('low').checked=previous?.low??false;
  lastHit=false;passContact=undefined;
  const distances:Partial<Record<RigKind,number>>={
    sentry:6,burst:6,mortar:7,disc:10,seeker:10,nest:6,runner:5,pounce:4.5,intercept:3.2,
    crossing:0,jet:4,antiAir:0,roadblock:22,sideswipe:21,railRider:22,orbit:0,dropper:1.2,swoop:4.5,grindosaurus:4,cable:3,duelist:1.4,
  };
  input('z').max=view==='range'?String(pass.startZ):riding()?'22':'32';
  input('z').min=view==='range'?String(pass.endZ):riding()?'-25':'-12';
  input('z').value=String(distances[kind]??1.7);
  if(view==='motion'&&input('drop').checked&&level.enemies[0]){
    input('x').value=String(e.group.position.x);
    input('z').value=String(e.group.position.z);
  }
  const wide=['sentry','burst','disc','seeker','nest','mortar','pounce','swoop','bounder','cable','runner','grindosaurus','orbit','crossing','antiAir'].includes(kind);
  const along=['disc','seeker','swoop','nest','mortar','jet'].includes(kind);
  const scale=wide?1.82:Math.max(['pulse','dropper'].includes(kind)?1.55:1,role.movement==='lane'?role.range/3:1);
  controls.target.set(0,kind==='skimmer'?0:kind==='dropper'||kind==='swoop'||kind==='bounder'||kind==='airlane'||kind==='antiAir'?2:1,along?2.8:kind==='runner'?-2.5:0);
  camera.position.set(along?6.3:4,3.1,along?3.2:5.2).multiplyScalar(scale).add(controls.target);
  if(riding())camera.position.set(12,6,3).add(controls.target);
  controls.update();
  toggleBind();
  setCover();
  applyView();
  if(view==='range')startPass();
}
function applyView(){
  const compare=view==='scale',range=view==='range';
  document.body.dataset.view=view;
  for(const k of views)el(k).setAttribute('aria-pressed',String(k===view));
  controls.enabled=view==='motion';
  (el('step') as HTMLButtonElement).disabled=false;
  el('approach').hidden=!range;
  el('finish-pass').hidden=!range;
  el('map-option').hidden=el('drop-option').hidden=view!=='motion';
  if(view==='motion'&&(input('map').checked||input('drop').checked))pause(true);
  el('lock-option').hidden=!range||!commits.has(kind);
  input('z').disabled=range;
  input('bind').disabled=range;
  for(const id of ['near','far'])(el(id) as HTMLButtonElement).disabled=range;
  if(range&&riding())reaction.hidden=true;
  probe.visible=!compare&&!input('bind').checked;
  void scaleReview.show(compare);
  el('view-help').textContent=compare?'Same scale, measured from the posed skin. The test player is hidden.':
    range?'One opponent on flat ground at constant speed. Direct approach, no hit reactions.':'Drag to orbit. Scroll to zoom.';
  const url=new URL(location.href);
  // Keep a copied URL self-contained without attaching this actor's fields to another role.
  url.search=range&&pass.setup.value==='editor'?params.toString():'';
  url.searchParams.set('kind',kind);
  if(!range&&kind==='airlane'&&level.enemies[0].aloft)url.searchParams.set('aloft','1');
  if(view==='motion')url.searchParams.delete('view');
  else url.searchParams.set('view',view);
  if(range)url.searchParams.set('pace',pass.select.value);
  else url.searchParams.delete('pace');
  if(range&&pass.setup.value!=='flat')url.searchParams.set('setup',pass.setup.value);
  else url.searchParams.delete('setup');
  if(view==='motion'&&(input('map').checked||input('drop').checked))
    url.searchParams.set('map',input('drop').checked?'landing':'contact');
  else url.searchParams.delete('map');
  scaleReview.syncLink(url);
  history.replaceState(null,'',url);
}

function startPass(){
  const e=actor();
  pass.begin(e);
  input('z').value=String(pass.startZ);
  level.enemyTargetBoard=pass.mounted;
  level.playerPos.copy(placeProbe());
  previousFeet.copy(feet);
  (el('finish-pass') as HTMLButtonElement).disabled=false;
  (el('step') as HTMLButtonElement).disabled=false;
  pause(false);
}

function drawPass(){
  const aspect=stage.clientWidth/stage.clientHeight;
  const p=actor().group.position;
  // Frame both actors between the name plate and the trace. Keep the
  // contact large enough to read once they are within a jump of each other.
  const height=stage.clientHeight,top=el('card').offsetHeight+26;
  const bottom=el('approach').offsetHeight+25;
  const room=Math.max(110,height-bottom-top);
  const vertical=kind==='skimmer'?4.6:Math.max(5.6,feet.y+3.5,p.y+3.35);
  const halfWidth=Math.max(4.7,Math.abs(feet.z-p.z)*.54+2.1,vertical*aspect*height/room*.5);
  const halfHeight=halfWidth/aspect;
  const z=(feet.z+p.z)*.5;
  const y=(feet.y+p.y)*.5+1+(top-bottom)*halfHeight/height;
  const x=(feet.x+p.x)*.5;
  rangeCamera.position.set(x+42,y+13,z);
  rangeCamera.lookAt(x,y,z);
  rangeCamera.left=-halfWidth;rangeCamera.right=halfWidth;
  rangeCamera.top=halfHeight;rangeCamera.bottom=-halfHeight;
  rangeCamera.updateProjectionMatrix();
  renderer.render(scene,rangeCamera);
}

function setCover(){
  cover.visible=input('cover').checked&&!input('bind').checked;
  const i=level.walls.indexOf(wall);
  if(i>=0)level.walls.splice(i,1);
  if(cover.visible)level.walls.push(wall);
  if(kind==='jet'||kind==='burst')level.refreshJetCover(level.enemies[0]);
}
function toggleBind(){
  const bind=input('bind').checked;
  input('map').disabled=input('drop').disabled=bind;
  preview.group.visible=bind;
  if(kind==='carrier'&&bind){
    // The live overlay drives our proxy. Recreate its neutral bind before showing it.
    preview.group.removeFromParent();
    preview.mesh.geometry.dispose();preview.mesh.material.dispose();preview.skeleton.dispose();
    preview=createRig(kind);scene.add(preview.group);
  }
  const e=actor();
  e.group.parent!.visible=!bind;
  probe.visible=!bind&&view!=='scale';
  bones.dispose();bones.removeFromParent();
  bones=new T.SkeletonHelper(bind||kind==='carrier'?preview.joints.Root:e.visual.joints.Root);
  (bones.material as T.LineBasicMaterial).depthTest=false;bones.renderOrder=10;
  scene.add(bones);
  setCover();
}
function placeProbe(){
  return feet.set(input('x').valueAsNumber,input('y').valueAsNumber,input('z').valueAsNumber);
}
// Inspect passive overlaps only. The probe never attacks, scores, dies or
// changes a target's guard, so a frame can be compared at different heights.
function probeOverlap(a=view==='range'?feet:placeProbe(),torso=shoulders()){
  const e=level.enemies[0];
  probeBody.min.set(a.x-half.x,a.y,a.z-half.z);
  probeBody.max.set(a.x+half.x,a.y+lower,a.z+half.z);
  const hurt=enemyHurtBox(probeHurt,probeBody);
  // The same shoulders reach surface hazards on the swimming route.
  if(kind==='skimmer'&&a.y<0)hurt.max.y=a.y+immersion()+.12;
  if(!e)return level.grindosauri[0].touches(hurt)?'Body contact':'';
  if(!e.alive)return '';
  if(e.kind==='railRider'&&Math.abs(a.x)>=.1)return '';
  // The always-blocking guard shoves the short movement hull. Like
  // Player.collide, bypass the extension for raised punches here.
  if(enemyAttackHits(e,hurt,e.kind==='guard'?0:torso,undefined,level)){
    return e.kind==='railRider'?'Grind interrupted':e.kind==='roadblock'?'Speed cut':e.kind==='sideswipe'?'Sideways shove':e.kind==='shover'||e.kind==='guard'?'Push without damage':'Attack contact';
  }
  if(enemyBodyHits(e,hurt))return 'Body contact';
  for(const shot of level.projectiles)if(enemyProjectileHits(hurt,shot,view==='range'&&a===feet?previousFeet:undefined,a))return 'Projectile contact';
  return '';
}
function tick(){
  // Feed the same mounted velocity used by the traffic AI during play.
  const straight=view==='range'&&pass.active;
  const z=straight?pass.advance():undefined;
  if(z!==undefined)input('z').value=String(z);
  level.enemyTargetBoard=straight?pass.mounted:runZ!==undefined;
  level.enemyBoardVelocity.set(0,0,level.enemyTargetBoard?(straight?-pass.speed:-14):0);
  if(runZ!==undefined){
    runZ=Math.max(-25,runZ+level.enemyBoardVelocity.z*CONST.fixedStep);
    input('z').value=String(runZ);
    if(runZ<=-25)stopRun();
  }
  if(jumpTime>=0){
    // The interceptor reacts to a rise, so sweep the probe through a
    // held jump instead of teleporting it into the detection band.
    jumpTime+=CONST.fixedStep;
    const up=TUNING.jumpVelocity/TUNING.riseGravity;
    const y=jumpTime<up?jumpTime*(TUNING.jumpVelocity-.5*TUNING.riseGravity*jumpTime):
      .5*TUNING.jumpVelocity*up-.5*TUNING.fallGravity*(jumpTime-up)**2;
    input('y').value=String(Math.max(0,y));
    if(y<=0)jumpTime=-1;
  }
  previousFeet.copy(feet);
  placeProbe();
  if(z!==undefined)feet.z=z;
  // Player.step moves and resolves contact against the current enemy pose.
  // Level.update then advances the enemy using the player's starting pose.
  // An extra enemy tick here flips near misses to hits at riding speed.
  level.playerPos.copy(straight?previousFeet:feet);
  level.enemyTargetGrounded=feet.y<=0&&kind!=='skimmer';
  level.enemyGrindRail=kind==='railRider'&&level.enemyTargetBoard&&Math.abs(feet.x)<.1&&Math.abs(feet.y-.8-(straight?CONST.railRideHeight:0))<.1?
    level.rails[0]:null;
  if(railLoad)level.grindosauri[0].loadRail();
  passContact=straight?probeOverlap():undefined;
  level.update(CONST.fixedStep);time+=CONST.fixedStep;
  if(straight){
    const justLocked=pass.observe(actor(),passContact!);
    if(justLocked&&input('freeze-lock').checked){pause(true);accumulator=0;}
    if(!pass.active){
      pause(true);
      (el('step') as HTMLButtonElement).disabled=true;
      (el('finish-pass') as HTMLButtonElement).disabled=true;
    }
  }
  if(input('freeze').checked){
    const hit=!!(passContact??probeOverlap());
    if(hit&&!lastHit){pause(true);accumulator=0;}
    lastHit=hit;
  }
}
function pause(paused:boolean){
  running=!paused;
  el('play').textContent=running?'Pause':'Play';
}
const clock=new T.Clock();
function draw(){
  const bind=input('bind').checked;
  const dt=clock.getDelta();
  if(!bind && running){
    accumulator+=Math.min(dt,.1)*Number(input('rate').value);
    while(running&&accumulator>=CONST.fixedStep){accumulator-=CONST.fixedStep;tick();}
  }
  const e=actor(), foe=level.enemies[0], m=foe?.mind;
  bones.visible=input('bones').checked;
  if(kind==='carrier'&&(bones.visible||view==='scale')&&!bind)sampleCarrierPose(preview,e.visual);
  for(const axis of ['x','y','z']){
    if(axis==='y'&&input('y').disabled)continue;
    const distance=axis==='z'&&view==='range'?feet.z:input(axis).valueAsNumber;
    const node=el('read-'+axis),value=distance.toFixed(
      axis==='y'||input(axis).step==='.05'?2:1)+' m';
    if(node.textContent!==value)node.textContent=value;
  }
  reaction.disabled=bind||(!e.alive&&!foe?.shell)||
    (kind==='antiAir'&&(jumpTime>=0||e.state!=='perch'))||
    (kind==='duelist'&&e.state!=='watch')||
    (riding()&&runZ===undefined&&e.state!=='idle'&&e.state!=='rest')||
    (kind==='disc'||kind==='seeker')&&!level.projectiles.some(pr=>pr.mode&&pr.mode!=='return')||
    (kind==='duelist'||kind==='guard'||kind==='stompOnly')&&!foe?.spinRecoil;
  if(foe?.shell)reaction.textContent='Bounce on spring';
  const target=foe?.kind==='slider'?sliderOpening(foe,opening):
    foe?.shell?.box??m?.targetBox;
  // A receptive top and a hittable body are independent. Keep the nominal
  // lid separate from the forgiving sweep of the player's feet.
  const lid=foe?.shell?.box??(foe?.alive&&(foe.stompKill||foe.kind==='press')?foe.box:null);
  const landing=lid&&!lid.isEmpty()?landingPlane.copy(lid):null;
  if(landing)landing.min.y=landing.max.y-.014;
  const open=foe?.alive&&(foe.spinKill||foe.meleeKill||foe.slamKill);
  const shapes=foe?[foe.shell||open?target:null,foe.alive&&(foe.touchHurt||kind==='guard')?m.contactBox:null,
    foe.attackBox,m.otherHand,landing]:[null,level.grindosauri[0].body,null,null,null];
  for(const pr of level.projectiles)if(pr.mode!=='return')shapes.push(pr.box);
  while(helpers.length<shapes.length){
    const helper=new T.Box3Helper(new T.Box3(),0xff7861);
    scene.add(helper);
    helpers.push(helper);
  }
  helpers.forEach((helper,i)=>{
    const box=shapes[i];
    helper.visible=!bind && input('boxes').checked && !!box && !box.isEmpty();
    if(box)helper.box.copy(box);
  });
  el('keys').hidden=!helpers.some(h=>h.visible);
  el('keys').style.display=el('keys').hidden?'none':'flex';
  // Dragging a slider while paused previews a new position. Preserve
  // the two simulation samples for the next projectile sweep.
  const range=view==='range';
  const pos=range?pointer.set(input('x').valueAsNumber,input('y').valueAsNumber,feet.z):placeProbe();
  const overlap=bind?'':range&&feet.equals(pos)&&passContact!==undefined?passContact:probeOverlap(pos);
  const height=kind==='skimmer'&&pos.y<0?immersion()+.12:shoulders()||lower;
  const showMap=view==='motion'&&!bind&&!running&&(input('map').checked||input('drop').checked);
  const drop=showMap&&input('drop').checked;
  const mark=drop?dropTest(level.enemies,pos):overlap;
  el('map-key').hidden=!showMap;
  el('landing-key').hidden=!drop;
  el('contact-key').hidden=drop;
  const plane=foe?.shell?.box??foe?.box;
  const displayed=drop&&plane&&!plane.isEmpty()?dropPoint.copy(pos).setY(plane.max.y):pos;
  if(input('y').disabled!==drop)input('y').disabled=drop;
  if(drop){
    if(el('height-label').textContent!=='Drop through top')el('height-label').textContent='Drop through top';
    const h=displayed.y.toFixed(2)+' m';
    if(el('read-y').textContent!==h)el('read-y').textContent=h;
  }else if(el('height-label').textContent==='Drop through top'){
    el('height-label').textContent=kind==='skimmer'?'Feet relative to water':'Feet above floor';
  }
  if(showMap){
    const torso=shoulders();
    const stamp=[drop,time,displayed.y,torso,cover.visible,!!level.enemyGrindRail].join('/');
    contactMap.update(level,stamp,displayed,drop,at=>drop?dropTest(level.enemies,at):probeOverlap(at,torso));
  }else contactMap.hide();
  probe.position.copy(displayed).y+=height/2;
  probe.scale.y=height/upper;
  const safe=mark==='Landing'||mark==='Toe catch';
  probe.material.color.setHex(safe?0x5df2c3:mark?0xff6d56:0x8ab4ff);
  const hit=String(!!mark&&!safe);
  if(contact.dataset.hit!==hit)contact.dataset.hit=hit;
  const verdict=bind?'Bind pose':(mark||(drop?'No landing':'Clear'))+'  ·  frame '+Math.round(time/CONST.fixedStep);
  if(!range)lastHit=!!overlap;
  if(contact.textContent!==verdict)contact.textContent=verdict;
  const status=railLoad?'  ·  loaded':m?.locked&&commits.has(kind)?'  ·  locked':'';
  const action=bind?'Bind pose':foe?.asleep?'Waiting for approach':e.state+status+'   '+e.stateT.toFixed(2)+' s';
  if(el('state').textContent!==action)el('state').textContent=action;
  const stamp=time.toFixed(2)+' s';
  if(el('time').textContent!==stamp)el('time').textContent=stamp;
  // The same call supplies the bottom card and this frame's description.
  // Keep the complete core move list here, separate from remote targets.
  const hint=bind?info(kind).counter:describeEncounter(e,closestShot(level,e,pos.z,pos.x),level.enemyTargetBoard).hint;
  if(el('hint').textContent!==hint)el('hint').textContent=hint;
  const onFoot=!level.enemyTargetBoard;
  const moves=bind?'—':!foe?'Grind '+Math.round(100*level.grindosauri[0].requiredCoverage)+'% of the rail':
    foe.shell?onFoot?'Bounce · Spin · Slam':'Bounce · Spin':
    kind==='crossing'?'Jump · Wait':m.targetBox.isEmpty()?'Out of reach':
    [foe.spinKill&&'Spin',foe.stompKill&&'Stomp',onFoot&&foe.meleeKill&&'Slide',onFoot&&foe.slamKill&&'Slam'].filter(Boolean).join(' · ')||'Evade';
  const counters=kind==='nest'&&!bind&&droneActive(e.state)?'Drone · Spin  /  Post · '+moves:moves;
  if(el('moves').textContent!==counters)el('moves').textContent=counters;
  if(view==='motion'&&riding()){
    // Follow the actor while leaving the user's orbit and zoom alone.
    // Bring the inspection camera home for the bind pose and after reset.
    const z=bind?0:e.group.position.z;
    controls.target.z+=z-cameraZ;
    camera.position.z+=z-cameraZ;
    cameraZ=z;
    controls.update();
  }
  if(view==='scale'){
    const subject=bind||kind==='carrier'?preview.mesh:
      foe?.shell?e.group.getObjectByName('Spring')!:e.group.getObjectByName('Proxy')!;
    scaleReview.draw(kind,e,subject,bind,stage.clientWidth,stage.clientHeight);
    renderer.render(scene,scaleReview.camera);
  }else if(view==='range'){
    drawPass();
  }else renderer.render(scene,camera);
}
// Apply a specific impulse to inspect an otherwise player-triggered response.
// Free camera and frame stepping remain available during the response.
reaction.onclick=()=>{
  const e=level.enemies[0];
  if(reaction.disabled)return;
  if(kind==='grindosaurus'){
    railLoad=!railLoad;
    reaction.setAttribute('aria-pressed',String(railLoad));
    reaction.textContent=railLoad?'Release rail':'Load rail';
  }else if(kind==='antiAir'){
    jumpTime=0;
    if(view!=='range')for(const axis of ['x','y','z'])input(axis).value='0';
    input('low').checked=false;
    if(running)tick();
  }else if(riding()){
    if(runZ!==undefined)stopRun();
    else{
      if(e.state==='rest')build();
      runZ=kind==='sideswipe'?21:22;
      input('x').value='0';
      input('z').value=String(runZ);
      if(kind==='railRider')input('y').value='.8';
      reaction.textContent='Stop ride';
    }
  }else if(e.kind==='press')landPress(e);
  else if(e.shell)e.shell.bounceT=0;
  else if(e.kind==='turtle')level.killEnemy(e);
  else if(e.kind==='disc'||e.kind==='seeker'){
    const i=level.projectiles.findIndex(pr=>pr.mode&&pr.mode!=='return');
    if(i>=0)level.parryProjectile(i);
  }else if(e.spinRecoil)deflectSpin(e,{});
  if(!running)tick();
};
for(const mode of views)el(mode).onclick=()=>{
  if(mode===view)return;
  const wasRange=view==='range';
  view=mode;
  if(view==='range'||wasRange){
    input('bind').checked=false;
    build();
  }else applyView();
};
el('pass').onclick=replay;
pass.select.onchange=replay;
pass.setup.onchange=()=>build();
const courses=el('courses') as HTMLDialogElement;
el('browse-courses').onclick=async()=>{
  const resume=running;
  pause(true);
  courses.onclose=()=>{if(resume)pause(false);};
  // Disable the old selection synchronously. A cached import can still
  // resolve after a keyboard change on a newly reopened dialog.
  el('course-status').textContent='Loading courses…';
  el('play-course').hidden=true;
  el('practise-placement').hidden=true;
  el('practise-placement').removeAttribute('href');
  el('post-card').hidden=true;
  (el('course') as HTMLSelectElement).disabled=true;
  (el('placement') as HTMLSelectElement).disabled=true;
  (el('test-placement') as HTMLButtonElement).disabled=true;
  courses.showModal();
  try{
    const {browse}=await import('./reviewCourses');
    if(!courses.open)return;
    (el('course') as HTMLSelectElement).disabled=false;
    el('play-course').hidden=false;
    browse(params,q=>{
      courses.onclose=null;
      courses.close();
      params=q;
      menu.value=q.get('kind')!;
      view='range';
      pass.configure(menu.value as RigKind,q);
      pass.setup.value='editor';
      input('bind').checked=input('cover').checked=false;
      build();
      window.scrollTo(0,0);
    });
  }catch{
    el('course-status').textContent='Could not load courses. Reopen to retry.';
  }
};
menu.onchange=()=>{
  pass.configure(menu.value as RigKind,params);
  build();
};
el('play').onclick=()=>{if(view==='range'&&!pass.active)return replay();if(input('bind').checked){input('bind').checked=false;toggleBind();pause(false);}else pause(running);};
el('step').onclick=()=>{
  if(view==='range'&&!pass.active)return;
  pause(true);
  if(input('bind').checked){input('bind').checked=false;toggleBind();}
  tick();
};
el('finish-pass').onclick=()=>{
  if(view!=='range'||!pass.active)return;
  // Replay all fixed steps, honouring either requested breakpoint.
  pause(false);
  const budget=pass.durationTicks+1;
  for(let i=0;i<budget&&running&&pass.active;i++)tick();
  pause(true);
};
el('reset').onclick=()=>build();
input('bind').onchange=toggleBind;
input('cover').onchange=setCover;
for(const id of ['map','drop']){
  input(id).onchange=()=>{
    if(input(id).checked)input(id==='map'?'drop':'map').checked=false;
    applyView();
  };
}
const start=new T.Vector2();
renderer.domElement.addEventListener('pointerdown',e=>start.set(e.clientX,e.clientY));
renderer.domElement.addEventListener('pointerup',e=>{
  if(e.button!==0||el('map-key').hidden||Math.hypot(start.x-e.clientX,start.y-e.clientY)>4)return;
  const at=contactMap.place(camera,renderer.domElement,e.clientX,e.clientY);
  if(at){
    input('x').value=String(at.x);
    input('z').value=String(at.z);
  }
});
input('z').oninput=stopRun;
input('y').oninput=()=>{jumpTime=-1;};
el('near').onclick=()=>{stopRun();input('x').value='0';input('z').value=kind==='guard'?'1':'1.4';};
el('dodge').onclick=()=>{input('x').value=Number(input('x').value)>0?'-3':'3';};
el('far').onclick=()=>{stopRun();input('z').value=input('z').max;};
const saveOne=el('export') as HTMLButtonElement, saveAll=el('export-all') as HTMLButtonElement;
const archiveTitle='All '+roles.length+' · ZIP';
saveAll.textContent=archiveTitle;
const filename=(k:RigKind)=>k+'-bind.glb';

function saveFile(name:string,blob:Blob){
  const link=document.createElement('a');
  link.download=name;
  link.href=URL.createObjectURL(blob);
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}

// Generate each armature independently of the viewer. This keeps
// the active pose, the test player, helper geometry and cover out of the GLB.
async function exportRigs(all:boolean){
  const error=el('export-error');
  error.hidden=true;
  saveOne.disabled=saveAll.disabled=true;
  try{
    const exporter=new GLTFExporter();
    const files:Record<string,Uint8Array>={},rigs=[];
    const selected=all?roles:[kind];
    for(const [i,k] of selected.entries()){
      if(all)saveAll.textContent=(i+1)+' / '+roles.length;
      const rig=createRig(k);
      try{
        const bytes=await exporter.parseAsync(rig.group,{binary:true,onlyVisible:false}) as ArrayBuffer;
        if(!all){
          saveFile(filename(k),new Blob([bytes],{type:'model/gltf-binary'}));
          return;
        }
        files[filename(k)]=new Uint8Array(bytes);
        const role=info(k);
        rigs.push({
          kind:k,name:role.name,file:filename(k),rig:role.rig,movement:role.movement,counter:role.counter,
          width:rig.w,height:rig.h,reach:reachText(k),
          triangles:rig.mesh.geometry.index!.count/3,
          joints:rig.skeleton.bones.map((bone,index)=>({index,name:bone.name,parent:bone.parent?.name})),
        });
      }finally{
        rig.mesh.geometry.dispose();
        rig.mesh.material.dispose();
        rig.skeleton.dispose();
      }
    }
    const {zipSync,strToU8}=await import('three/examples/jsm/libs/fflate.module.js');
    files['rigs.json']=strToU8(JSON.stringify({units:'metres',up:'+Y',forward:'+Z',rigs},null,2)+'\n');
    files['README.txt']=strToU8([
      'Enemy Lab   /   Bind poses for skinning','',
      'Each GLB holds one original skeleton and its weighted Proxy mesh.',
      'The game animates the joints at runtime. Each file opens in the bind pose.',
      'Units are metres. Local +Y points up, +Z forward and +X to the character’s left.','',
      'Keep the outer group and Bearing transform. Root is the first bone.',
      'Preserve joint names, local axes, hierarchy and inverse bind matrices.',
      'Bind your new surface to these bones. Use Proxy for clearance and remove it once the new skin fits.',
      'Check feet, wrists, muzzle and landing pads through a full cycle before changing any contacts.',
      'The tracked carrier exports its mechanical joints. The game supplies the screen, cargo and effects.',
      'Use rigs.json to match each joint index to its parent and each rig to its encounter.',
      'Width and height are nominal gameplay dimensions in metres. Aerial height is body thickness.',
      'Measure the visible skin and changing landing plane against Boneman in Size vs Boneman.','',
    ].join('\n'));
    saveFile('enemy-lab-rigs.zip',new Blob([zipSync(files,{level:4})],{type:'application/zip'}));
  }catch(err){
    error.textContent='Could not export the bind pose. '+(err instanceof Error?err.message:String(err));
    error.hidden=false;
  }finally{
    saveOne.disabled=saveAll.disabled=false;
    saveAll.textContent=archiveTitle;
  }
}
if(view==='motion'){
  input('map').checked=params.get('map')==='contact';
  input('drop').checked=params.get('map')==='landing';
}
saveOne.onclick=()=>exportRigs(false);
saveAll.onclick=()=>exportRigs(true);
pass.configure(menu.value as RigKind,params);
if(Array.from(pass.setup.options).some(o=>o.value===params.get('setup')))pass.setup.value=params.get('setup')!;
if(params.get('pace')&&Array.from(pass.select.options).some(o=>o.value===params.get('pace')))
  pass.select.value=params.get('pace')!;
build();
window.addEventListener('pagehide',e=>{if(!e.persisted)scaleReview.dispose();});
renderer.setAnimationLoop(draw);
if(params.has('browse'))el('browse-courses').click();

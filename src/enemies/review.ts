import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { Level } from '../level';
import { CONST } from '../tuning';
import { createRig } from './rig';
import { ENEMY_ROSTER } from './catalog';
import { ENEMY_KINDS, type EnemyKind } from './types';

const el=(id:string)=>document.getElementById(id)!;
const input=(id:string)=>el(id) as HTMLInputElement;
const menu=el('role') as HTMLSelectElement;
for(const kind of ENEMY_KINDS)menu.add(new Option(ENEMY_ROSTER[kind].name,kind));
const query=new URLSearchParams(location.search).get('kind') as EnemyKind;
menu.value=ENEMY_KINDS.includes(query)?query:'hunter';
const stage=el('stage');
const scene=new T.Scene(), camera=new T.PerspectiveCamera(43,1,.06,110);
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
const floor=new T.Mesh(new T.PlaneGeometry(80,80),new T.MeshStandardMaterial({color:0x283748}));
floor.rotation.x=-Math.PI/2;floor.position.y=-.005;floor.receiveShadow=true;
const grid=new T.GridHelper(44,44,0x6c8fac,0x425468);
const probe=new T.Mesh(new T.CapsuleGeometry(.39,1,6,18),new T.MeshStandardMaterial({
  transparent:true,opacity:.44,color:0x8ab4ff,depthWrite:false,
}));
const cover=new T.Mesh(new T.BoxGeometry(2.8,1.5,.42),new T.MeshStandardMaterial({color:0x57677f}));
cover.position.set(0,.75,3);cover.castShadow=true;
const wall=new T.Box3().setFromObject(cover);
scene.add(key,rim,new T.HemisphereLight(0xffffff,0xc6d0e5,1.65),floor,grid,probe,cover);
const helpers=[0x74fbe1,0xf4ca4f,0xff7861,0xff7861].map(color=>{
  const helper=new T.Box3Helper(new T.Box3(),color);
  scene.add(helper);
  return helper;
});
let level:Level, kind:EnemyKind, bones:T.SkeletonHelper;
let preview:ReturnType<typeof createRig>;
let time=0, accumulator=0, running=true;
function build(){
  if(level){
    bones.dispose();bones.removeFromParent();
    preview.group.removeFromParent();
    preview.mesh.geometry.dispose();preview.mesh.material.dispose();preview.skeleton.dispose();
    level.enemies[0].group.parent?.removeFromParent();
    level.dispose();
  }
  time=accumulator=0;
  kind=menu.value as EnemyKind;
  const role=ENEMY_ROSTER[kind];
  // Run the actual level simulation in a separate scene. Show its live objects
  // on a neutral inspection floor, without course lighting, HUD or scenery.
  const world=new T.Scene();
  level=new Level(world,{id:'enemy-test',name:'Inspection',data:{
    v:1,name:'Inspection',spawn:[0,.1,8],killY:-18,components:[
      {t:'platform',p:[0,-.5,0],s:[42,1,42]},
      {t:'enemy',foe:kind,p:[0,kind==='leaper'?2.6:0,0],amp:kind==='leaper'?2.6:undefined,
        range:Math.min(role.range,3.5),speed:role.speed,aloft:kind==='skimmer'},
      {t:'gate',p:[0,0,-17]},
    ],
  }});
  world.updateMatrixWorld(true);
  const e=level.enemies[0], parent=e.group.parent!;
  for(const node of parent.children){
    if(node===e.group||node.name==='Enemy ground signal'||node===e.cargo?.mesh)continue;
    node.visible=false;
  }
  scene.add(parent);
  scene.background=new T.Color(0x192739);
  preview=createRig(kind);scene.add(preview.group);
  bones=new T.SkeletonHelper(e.visual.joints.Root);
  scene.add(bones);
  el('number').textContent=String(ENEMY_KINDS.indexOf(kind)+1).padStart(2,'0')+' / '+ENEMY_KINDS.length+'   ·   '+role.movement;
  el('name').textContent=role.name;
  el('hint').textContent=role.counter;
  el('rig').textContent=role.rig+' / '+e.visual.skeleton.bones.length+' joints / '+(preview.mesh.geometry.index!.count/3).toLocaleString()+' triangles';
  input('x').value='0';
  input('z').value=['mortar','sentry','burst'].includes(kind)?'6':kind==='dropper'?'1.2':'1.7';
  controls.target.set(0,kind==='dropper'?2:1,0);
  camera.position.set(4,3.3,5.2).multiplyScalar(['mortar','sentry','burst','pulse','dropper'].includes(kind)?1.55:1);
  controls.update();
  toggleBind();
  setCover();
  history.replaceState(null,'',location.pathname+'?kind='+kind);
}
function setCover(){
  cover.visible=input('cover').checked&&!input('bind').checked;
  const i=level.walls.indexOf(wall);
  if(i>=0)level.walls.splice(i,1);
  if(cover.visible)level.walls.push(wall);
}
function toggleBind(){
  const bind=input('bind').checked;
  preview.group.visible=bind;
  const e=level.enemies[0];
  e.group.parent!.visible=!bind;
  probe.visible=!bind;
  bones.dispose();bones.removeFromParent();
  bones=new T.SkeletonHelper(bind?preview.joints.Root:e.visual.joints.Root);
  (bones.material as T.LineBasicMaterial).depthTest=false;bones.renderOrder=10;
  scene.add(bones);
  setCover();
}
function tick(){
  level.playerPos.set(Number(input('x').value),0,Number(input('z').value));
  level.update(CONST.fixedStep);time+=CONST.fixedStep;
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
    while(accumulator>=CONST.fixedStep){tick();accumulator-=CONST.fixedStep;}
  }
  const e=level.enemies[0], m=e.mind;
  bones.visible=input('bones').checked;
  const shapes=[m.targetBox,e.touchHurt?m.contactBox:null,e.attackBox,m.otherHand];
  helpers.forEach((helper,i)=>{
    const box=shapes[i];
    helper.visible=!bind && input('boxes').checked && !!box && !box.isEmpty();
    if(box)helper.box.copy(box);
  });
  el('keys').hidden=!helpers.some(h=>h.visible);
  el('keys').style.display=el('keys').hidden?'none':'flex';
  probe.position.set(Number(input('x').value),.89,Number(input('z').value));
  el('state').textContent=bind?'Bind pose':e.state+(m.locked?'  ·  locked':'')+'   '+e.stateT.toFixed(2)+' s';
  el('time').textContent=time.toFixed(2)+' s';
  el('moves').textContent=bind?'—':m.targetBox.isEmpty()?'Out of reach':
    [e.spinKill&&'Spin',e.stompKill&&'Stomp',e.meleeKill&&'Slide',e.slamKill&&'Slam'].filter(Boolean).join(' · ')||'Evade';
  renderer.render(scene,camera);
}
menu.onchange=build;
el('play').onclick=()=>{if(input('bind').checked){input('bind').checked=false;toggleBind();pause(false);}else pause(running);};
el('step').onclick=()=>{pause(true);input('bind').checked=false;toggleBind();tick();};
el('reset').onclick=build;
input('bind').onchange=toggleBind;
input('cover').onchange=setCover;
el('near').onclick=()=>{input('x').value='0';input('z').value='1.35';};
el('dodge').onclick=()=>{input('x').value=Number(input('x').value)>0?'-3':'3';};
el('far').onclick=()=>{input('z').value='11';};
el('export').onclick=async()=>{
  const filename=kind+'-bind.glb';
  const bytes=await new GLTFExporter().parseAsync(preview.group,{binary:true,onlyVisible:false}) as ArrayBuffer;
  const a=document.createElement('a');
  a.download=filename;
  a.href=URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}));
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
build();
renderer.setAnimationLoop(draw);

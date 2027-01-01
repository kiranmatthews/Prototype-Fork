// Bundled into the offline handoff with the rig library in PACK.
import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {bindNodes,pose} from './pose.mjs';

const get=id=>document.getElementById(id);
const label=(id,text)=>{if(get(id).textContent!==text)get(id).textContent=text;};
const base='https://kiranmatthews.github.io/Prototype-Fork/';
const el=get('viewport'), stage=get('stage'), roles=get('roles'), scrub=get('scrub');
const play=get('play'), bone=get('bone'), bones=get('bones'), path=get('path'), follow=get('follow');
const camera=new T.OrthographicCamera(-3,3,3,-3,.01,300);
const scene=new T.Scene();
const renderer=new T.WebGLRenderer({canvas:el,alpha:true,antialias:true});
renderer.setPixelRatio(devicePixelRatio);
renderer.outputColorSpace=T.SRGBColorSpace;
const controls=new OrbitControls(camera,el);
controls.enablePan=false;
controls.minZoom=.35;controls.maxZoom=8;
const grid=new T.GridHelper(90,180,0x799bb7,0x547494);
grid.material.transparent=true;grid.material.opacity=.43;grid.material.depthWrite=false;
scene.add(grid,new T.HemisphereLight(0xdbf5ff,0xc5b7a7,1.95));
for(const [x,y,z,p] of [[3,6,5,2.55],[-6,3,-3,2.1]]) {
  const light=new T.DirectionalLight(0xfff5e7,p);
  light.position.set(x,y,z);
  scene.add(light);
}
const dot=new T.Mesh(new T.SphereGeometry(1,20,10),new T.MeshBasicMaterial({
  color:0xffcf57,depthTest:false,transparent:true}));
dot.renderOrder=5;
scene.add(dot);
const centre=new T.Vector3(), aim=new T.Vector3(), local=new T.Vector3();
let current,view='angle',frame=0,ticket=0,playing=false,dirty=false;
let lastTime=0,phase=0,mark=-1,previousURL='';
function repaint(){dirty=true;}
controls.addEventListener('change',repaint);
controls.addEventListener('start',()=>setActive(''));
const views={angle:[.65,.32,1],front:[0,.02,1],side:[1,.02,0],top:[0,1,.0001]};
function setActive(name) {
  for(const b of document.querySelectorAll('[data-view]')) {
    b.classList.toggle('selected',b.dataset.view===name);
    b.setAttribute('aria-pressed',String(b.dataset.view===name));
  }
}
function look(name) {
  view=name;
  setActive(name);
  camera.position.copy(centre).addScaledVector(aim.fromArray(views[name]).normalize(),55);
  controls.target.copy(centre);
  camera.zoom=1;
  camera.updateProjectionMatrix();
  controls.update();
  repaint();
}
function resize() {
  const w=stage.clientWidth,h=stage.clientHeight;
  if(!w||!h)return;
  renderer.setSize(w,h,false);
  const r=current?(follow.checked?current.close:current.wide).radius:2;
  const room=r*Math.max(1.38,1.18*h/w);
  camera.top=room; camera.bottom=-room; camera.left=-room*w/h; camera.right=-camera.left;
  camera.updateProjectionMatrix();
  repaint();
}
new ResizeObserver(resize).observe(stage);
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>look(b.dataset.view);

async function unpack(str){
  const data=Uint8Array.from(atob(str),c=>c.charCodeAt(0));
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
function dispose(c) {
  if (!c) return;
  for(const obj of [c.model,c.skeleton,c.line]) {
    scene.remove(obj);
    obj.traverse(o=>{o.skeleton?.dispose(); o.geometry?.dispose(); o.material?.dispose();});
  }
}
function playback(on){
  playing=!!current&&on;
  label('play',playing?'Pause':'Play');
  phase=0;lastTime=performance.now();
}
function update() {
  if(!current)return;
  const {r,nodes,model,data,skin}=current;
  pose(nodes,data,frame);
  model.updateMatrixWorld(true);
  const show=bone.value;
  current.skeleton.visible=bones.checked;
  current.line.visible=path.checked;
  dot.visible=!!show;
  if (show) {
    const joint=nodes.find(o=>o.name===show);
    joint.getWorldPosition(dot.position);
    dot.scale.setScalar(.028*current.close.radius);
    label('position',joint.parent.name+' → '+show+'\nXYZ    '+dot.position.toArray().map(v=>v.toFixed(3)).join('   ')+' m');
  } else label('position','Pick a joint to see its parent and world position in metres.');
  const sphere=follow.checked?current.close:current.wide;
  local.copy(sphere.center);
  if(follow.checked)local.add(nodes[0].position);
  camera.position.add(local).sub(centre);
  controls.target.copy(local);
  centre.copy(local);
  controls.update();
  scrub.value=frame;
  const n=r.marks.findLastIndex(([at])=>frame>=at);
  if(n!==mark) {
    mark=n;
    for(const [i,b] of Array.from(get('markers').children).entries())b.classList.toggle('current',i===n);
    label('pose',r.marks[n][1].replaceAll('_',' '));
  }
  const pad=n=>String(n).padStart(3,'0');
  label('frame',pad(frame)+' / '+r.last+'   ·   '+(frame/60).toFixed(2)+' s');
  label('metrics',nodes[0].position.toArray().map(v=>v.toFixed(2)).join('   ')+' m   ·   Root position');
  skin.frustumCulled=false;
  repaint();
}
function go(to) {
  if(!current)return;
  playback(false);
  frame=T.MathUtils.clamp(to,0,current.r.last);
  update();
}
function render(time) {
  if(playing) {
    phase+=Math.max(0,Math.min(.1,(time-lastTime)/1000))*60*Number(get('speed').value);
    const skip=Math.floor(phase);
    phase-=skip;
    if (skip) {
      frame+=skip;
      if(frame>current.r.last) {
        if(get('loop').checked)frame=1+(frame-1)%current.r.last;
        else { frame=current.r.last; playback(false); }
      }
      update();
    }
  }
  lastTime=time;
  if(dirty) {renderer.render(scene,camera); dirty=false;}
  requestAnimationFrame(render);
}
function fit(nodes,data,last,skin,model) {
  const route=new T.Box3(), relative=new T.Box3(), tick=new T.Box3(), points=[];
  const down=new T.Vector3();
  for(let i=0;i<=last;i++) {
    pose(nodes,data,i);
    if(i)points.push(nodes[0].position.clone());
    if (i%5&&i!==last) continue;
    model.updateMatrixWorld(true);
    tick.setFromObject(skin,true);
    route.union(tick);
    relative.union(tick.translate(down.copy(nodes[0].position).negate()));
  }
  const close=relative.getBoundingSphere(new T.Sphere()),wide=route.getBoundingSphere(new T.Sphere());
  const line=new T.Line(new T.BufferGeometry().setFromPoints(points),
    new T.LineBasicMaterial({color:0x8cfdd6,depthWrite:false}));
  return {close,wide,line};
}
async function choose(k){
  const id=++ticket;
  playback(false);
  const r=PACK.find(row=>row.kind===k)??PACK[0];
  roles.value=r.kind;
  history.replaceState(null,'','#'+r.kind);
  get('problem').hidden=true;
  get('stage').setAttribute('aria-busy','true');
  try {
    const [raw,take]=await Promise.all([unpack(r.glb),unpack(r.take)]);
    if(id!==ticket)return;
    const {scene:model}=await new GLTFLoader().parseAsync(raw,'');
    const skin=model.getObjectByName('Proxy'), nodes=bindNodes(model,r.names);
    const skeleton=new T.SkeletonHelper(nodes[2]);
    const attr=skeleton.geometry.getAttribute('color');
    for(let i=0;i<attr.count;i++)attr.setXYZ(i,...(i%2?[1,.95,.4]:[.22,1,.9]));
    skeleton.material.transparent=true;
    skeleton.material.depthTest=false;
    skeleton.material.depthWrite=false;
    skeleton.renderOrder=4;
    skeleton.frustumCulled=false;
    const data=new Float32Array(take);
    const next={model,skin,nodes,skeleton,r,data,...fit(nodes,data,r.last,skin,model)};
    if(id!==ticket){dispose(next);return;}
    dispose(current);
    current=next;
    scene.add(model,skeleton,current.line);
    label('title',r.name);
    label('tag',String(1+PACK.indexOf(r)).padStart(2,'0')+' / '+PACK.length+'    ·    '+r.rig);
    label('facts',(r.names.length-2)+' joints    ·    '+r.triangles.toLocaleString('en')+' triangles');
    label('counter',r.counter);
    label('reach',r.reach);
    get('playgame').href=base+'?playtest&level=enemy-lab&foe='+r.kind;
    get('inspect').href=base+'tools/enemies/motion-review.html?kind='+r.kind;
    if(previousURL)URL.revokeObjectURL(previousURL);
    previousURL=URL.createObjectURL(new Blob([raw],{type:'model/gltf-binary'}));
    get('glb').href=previousURL;
    get('glb').download=r.kind+'-bind.glb';
    label('location','Blender files in the full kit\nBind/'+r.kind+'.blend\nMotion/'+r.kind+'.blend');
    bone.replaceChildren(new Option('Choose a joint…',''));
    for (const name of r.names.slice(2))bone.add(new Option(name,name));
    get('markers').replaceChildren();
    for(const [at,name]of r.marks){
      const b=document.createElement('button'),n=document.createElement('span');
      n.textContent=at;b.append(n,name.replaceAll('_',' '));
      b.onclick=()=>go(at);
      get('markers').append(b);
    }
    scrub.max=r.last;mark=-1;
    const cue=r.marks.find(([at,name])=>/^(strike|cut|rush|wave|block|pass|fire|vault|lock|counter)$/i.test(name));
    frame=Math.min(r.last,cue?cue[0]+5:35);
    resize();
    update();
    look(view);
  }catch(e) {
    get('problem').hidden=false;
    label('problem','Cannot open this take. '+e.message);
    console.error(e);
  }finally{
    if(id===ticket)get('stage').setAttribute('aria-busy','false');
  }
}
function advance(by){choose(PACK[(roles.selectedIndex+by+PACK.length)%PACK.length].kind);}
for(const r of PACK)roles.add(new Option(r.name,r.kind));
roles.onchange=()=>choose(roles.value);
get('previous').onclick=()=>advance(-1);
get('next').onclick=()=>advance(1);
play.onclick=()=>{
  if(!playing&&current&&frame===current.r.last)go(0);
  playback(!playing);
};
get('bind').onclick=()=>go(0);
get('step').onclick=()=>go(frame+1);
get('back').onclick=()=>go(frame-1);
scrub.oninput=()=>go(Number(scrub.value));
bone.onchange=path.onchange=bones.onchange=update;
follow.onchange=()=>{resize();update();};
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||/^(SELECT|INPUT|BUTTON|A)$/.test(e.target.tagName))return;
  if(e.key===' '){e.preventDefault();play.click();}
  if(e.key==='ArrowLeft')go(frame-1);
  if(e.key==='ArrowRight')go(frame+1);
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)playback(false);});
window.addEventListener('hashchange',()=>choose(location.hash.slice(1)));
requestAnimationFrame(render);
choose(location.hash.slice(1)||'striker');

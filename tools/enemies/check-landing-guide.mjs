// node tools/enemies/check-landing-guide.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const id='landing-guide';
const platform=(x,y,z,w=6,len=6)=>({t:'platform',p:[x,y-.5,z],s:[w,1,len]});
const foe=(kind,x,z,extra={})=>({t:'enemy',foe:kind,p:[x,0,z],range:0,speed:0,...extra});
const levelEntry={id,name:id,data:{v:1,name:id,spawn:[0,.02,6],killY:-20,components:[
  platform(0,0,-12,20,44),
  foe('turtle',0,0,{range:2,speed:1.9}),foe('spiker',0,-5),
  foe('shutters',0,-10),foe('press',0,-15),foe('stompOnly',0,-20),
  foe('guard',0,-25),foe('slider',0,-30),
  foe('grunt',5,0),platform(5,3,0,3),foe('grunt',5,-5),{t:'crate',kind:'wood',p:[5,2,-5]},
  foe('turtle',0,-38),{t:'gate',p:[0,0,-31]},
]}};
const vitePlugins=[{name:'no-hmr',config:()=>({cacheDir:'node_modules/.vite-landing',server:{hmr:false,ws:false},optimizeDeps:{noDiscovery:true,include:[]}})}];
await withSkateRuntime(async({THREE:T,level,player:p,step,CONST})=>{
  p.competitionMode=false;
  p.rawInput=makeInput();
  const [spring,spike,armour,press,pad,guard,slider,belowDeck,belowCrate,overGap]=level.enemies;
  const marker=p.floorX,at=new T.Vector3(),up=new T.Vector3(0,1,0);
  const close=(a,b,msg)=>assert.ok(Math.abs(a-b)<1e-5,msg+' expected '+b+' got '+a);
  const tick=()=>{level.time+=CONST.fixedStep;level.updateEnemies(CONST.fixedStep);};
  let samples=0;
  function check(feet,surface,where){
    samples++;
    assert.equal(marker.visible,surface!==null,where+' visibility');
    if(surface===null)return;
    close(marker.position.x,feet.x,where+' x');
    close(marker.position.y,surface+.05,where+' height');
    close(marker.position.z,feet.z,where+' z');
    close(at.set(0,0,1).applyQuaternion(marker.quaternion).distanceTo(up),0,where+' normal');
  }
  function air(x,y,z){
    p.state='air';p.grounded=false;p.groundHit=null;p.vVel=-5;
    p.pos.set(x,y,z);p.prevPos.copy(p.pos);
    p.commitRenderStep(level);
  }
  function above(e,y=5){
    const {x,z}=(e.shell?.box??e.box).getCenter(at);
    air(x,y,z);
  }
  const lid=e=>(e.shell?.box??e.box).max.y;
  tick();
  for(let n=0;n<140;n++){
    tick();above(spring);
    check(p.pos,lid(spring),'moving pad');
    close(p.shadowGroundY,0,'camera must keep the floor');
  }
  const border=marker.children.find(c=>c.isGroup);
  assert.ok(border?.visible&&border.children.length&&border.children.every(c=>c.material.depthTest&&!c.material.depthWrite),'pad ink respects solid geometry');
  const {x,z}=p.pos;
  const side=new T.Vector3(spring.box.max.x+.02,4,z);
  p.landingX.interpolate(level,side);
  check(side,0,'sole forgiveness does not project into space');
  assert.ok(!border.visible);
  p.landingX.restore(p.pos);
  check(p.pos,lid(spring),'restored fixed step');
  assert.ok(border.visible);
  air(x,lid(spring)-.1,z);check(p.pos,0,'rising into plate');
  above(guard);check(p.pos,lid(guard),'guard');
  above(press);check(p.pos,lid(press),'bounce before slam');
  above(pad);check(p.pos,lid(pad),'stomp pad');
  p.slamActive=true;
  above(pad);check(p.pos,null,'stomp pad rejects a slam');
  above(press);check(p.pos,lid(press),'breakable by slam');
  p.slamActive=false;
  above(spike);check(p.pos,null,'spiked crown');
  above(slider);check(p.pos,null,'slide-only');
  const states=new Set();
  for(let i=0;i<240;i++){
    tick();above(armour);states.add(armour.state);
    check(p.pos,armour.stompKill?lid(armour):null,'changing armour '+armour.state);
  }
  assert.ok(states.has('sealed')&&states.has('open'));
  above(belowDeck);check(p.pos,3,'higher deck');
  above(belowDeck,2);check(p.pos,lid(belowDeck),'underpass');
  above(belowCrate);check(p.pos,level.crates[0].box.max.y,'higher crate');

  // A safe target over open space must never become a phantom platform
  // once the player moves off it. Even the gap reference stays on the lip.
  air(0,4,-33);check(p.pos,0,'lip');
  above(overGap);check(p.pos,lid(overGap),'spring over open space');
  air(4,4,-38);check(p.pos,0,'gap beyond the spring');
  p.landingX.reset();
  above(overGap);check(p.pos,lid(overGap),'no previous ground height');
  air(4,4,-38);check(p.pos,null,'void beyond the spring');

  // Drop by way of the real controller, then ride through the deck stroke.
  const input=makeInput();
  p.respawn(level,true,false,{position:new T.Vector3(0,4,0),heading:new T.Vector3(0,0,-1)});
  p.invulnTimer=0;
  air(spring.group.position.x,2,0);
  let bounces=0;
  for(let i=0;i<130&&bounces<2;i++){
    const v=p.vVel;
    step(input);p.commitRenderStep(level);
    assert.equal(p.state,'air','a valid landing cannot become a side hit');
    if(v<0&&p.vVel>0)bounces++;
    if(!spring.shell)continue;
    const deck=spring.group.getObjectByName('SpringDeck');
    if(!deck.geometry.boundingBox)deck.geometry.computeBoundingBox();
    const height=deck.localToWorld(at.copy(deck.geometry.boundingBox.max)).y;
    if(height<=p.pos.y+.0001)check(p.pos,height,'rendered spring surface');
    p.applyRenderInterpolation(.35);
    p.restoreRenderPose();
    if(height<=p.pos.y+.0001)check(p.pos,height,'restored bounce');
  }
  assert.equal(bounces,2);
  p.spinTimer=.1;
  p.debrisSpinToken={};
  above(spring);check(p.pos,null,'a new spin will kick the spring');
  spring.shell.lastSpin=p.debrisSpinToken;
  above(spring);check(p.pos,spring.group.getObjectByName('SpringDeck').localToWorld(at.copy(spring.group.getObjectByName('SpringDeck').geometry.boundingBox.max)).y,'same spin can bounce');
  console.log('Landing guide passed',samples,'surface checks and',bounces,'controller bounces.');
},{levelEntry,vitePlugins});

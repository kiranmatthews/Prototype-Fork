import assert from 'node:assert/strict';
import {withSkateRuntime,makeInput} from './jungle-cup-harness.mjs';

// A headbutt is the head coming up through a box's underside. The posed
// skull sets how high the head reaches; only the body's own column says
// whether it is under the box. Reported case (Haunted Hassle): jumping beside
// a three-crate stack broke its top crate "from below", and the crate above
// then broke on the rider's head as it dropped into the gap, with the body's
// centre 0.54 m outside the stack and only the posed limbs reaching over it.
const switches=[{x:20,kind:'bang'},{x:30,kind:'nitrobang'}];
const others=['wood','empty','life','multihit','bouncy','metalbounce','metal','strapped','tnt','nitro','checkpoint']
 .map((kind,i)=>({kind,x:40+10*i}));
function target(kind,x,y,z){
 if(kind==='checkpoint')return {t:'checkpoint',p:[x,y,z]};
 if(kind==='strapped')return {t:'crate',kind:'wood',strapped:true,exactCrateY:true,p:[x,y,z]};
 return {t:'crate',kind,p:[x,y,z],exactCrateY:true,...(kind.endsWith('bang')?{grp:1}:{})};
}
const data={v:1,name:'Crate headbutt from under',spawn:[0,.1,12],killY:-20,groups:[{id:1}],components:[
 {t:'platform',p:[55,-.5,0],s:[200,1,80]},
 // [0..3] a four-crate stack standing on the floor
 ...[0,1,2,3].map(n=>({t:'crate',p:[-10,n*1.152,0],kind:'wood'})),
 // [4] a crate floating over open floor, its base above the posed head
 {t:'crate',p:[0,2.8,0],kind:'wood'},
 // [5] a crate resting on a thin plank at the same height
 {t:'platform',p:[10,2.725,0],s:[3,.15,3]},
 {t:'crate',p:[10,2.8,0],kind:'wood'},
 {t:'crate',p:[-20,0,0],kind:'wood',outline:true,grp:1},
 {t:'crate',p:[-30,0,0],kind:'nitro'},
 // The high row can only be reached with the posed head on a single jump.
 ...[...switches,...others].flatMap(({kind,x})=>[
  target(kind,x,4.5,0),
  {t:'platform',p:[x,4.425,10],s:[3,.15,3]},
  target(kind,x,4.5,10),
  target('metal',x,4.5-1.152,-10),
  target(kind,x,4.5,-10),
  target(kind,x,1.6,20),
 ]),
 {t:'gate',p:[0,0,-30]},
]};
await withSkateRuntime(async({player:p,level,CONST})=>{
 p.competitionMode=false;p.endlessDeaths=true;
 // The posed silhouette the reported take measured: limbs about 0.8 m out
 // from the body's centre and 2.6 m tall (the movement collider is 1 m wide).
 p.interactionMeasure.measure=(rig,out,ready,bail,support,head,skull)=>{
  const g=p.group.position;
  // In the high row a raised hand extends above the skull.
  out.min.set(g.x-.8,g.y,g.z-.8);out.max.set(g.x+.8,g.y+(g.x>15?3.5:2.6),g.z+.8);
  if(skull){skull.min.set(g.x-.3,g.y+2,g.z-.3);skull.max.set(g.x+.3,g.y+2.6,g.z+.3);}
  return true;
 };
 const crates=level.crates;
 const stand=(x,z)=>{
  p.respawn(level,true);p.freeSkate=p.airFromSkate=false;p.speed=0;
  p.pos.set(x,0,z);p.prevPos.copy(p.pos);p.state='ride';p.grounded=true;p.groundHit=p.queryGround(level);
  for(let i=0;i<8;i++){const input=makeInput();p.rawInput=input;p.step(CONST.fixedStep,input,level);level.update(CONST.fixedStep);}
 };
 const jump=untilHit=>{
  for(let f=0;f<50;f++){
   const input=makeInput({jumpPressed:f===0,jumpHeld:f<20,jumpReleased:f===20});p.rawInput=input;
   p.step(CONST.fixedStep,input,level);level.update(CONST.fixedStep);
   if(untilHit?.())break;
  }
 };
 const alive=()=>crates.map(c=>c.alive);
 let checks=0;
 // Beside the stack, pressed against its side (+x face), and against a corner.
 for(const [x,z] of [[-10+.576+.52,0],[-10+.576+.52,.576+.3],[-10,.576+.52]]){
  level.reset(true);stand(x,z);
  assert.ok(Math.abs(p.pos.x-x)<.2&&Math.abs(p.pos.z-z)<.2,`fixture drifted ${p.pos.toArray()}`);
  const before=alive();jump();
  assert.deepEqual(alive().slice(0,4),before.slice(0,4),`a jump beside the stack at ${x},${z} broke a crate from beside it`);
  checks++;
 }
 // A crate dropping down the stack beside the body does not land on its head.
 level.reset(true);stand(-10+.576+.52,0);
 p.smashCrate(level,crates[0]);
 for(let f=0;f<90;f++){const input=makeInput();p.rawInput=input;p.step(CONST.fixedStep,input,level);level.update(CONST.fixedStep);}
 assert.ok(crates[1].alive&&crates[2].alive&&crates[3].alive,'crates settling down the stack beside the rider broke on the head');
 checks++;
 // Squarely under the floating crate, the headbutt still breaks it.
 level.reset(true);stand(0,0);assert.ok(crates[4].alive);jump();
 assert.equal(crates[4].alive,false,'a jump under a floating crate must still headbutt it');
 checks++;
 // Partly under it (0.25 m of the body's centre past its edge) still counts.
 level.reset(true);stand(.576+.25,0);assert.ok(crates[4].alive);jump();
 assert.equal(crates[4].alive,false,'a headbutt with most of the head under the crate must still break it');
 checks++;
 // The same crate resting on a plank: the plank is what the head meets.
 level.reset(true);stand(10,0);assert.ok(crates[5].alive);jump();
 assert.equal(crates[5].alive,true,'a headbutt must not reach a crate through the plank it rests on');
 checks++;
 const outline=crates.find(c=>c.wasOutline),nitro=crates.find(c=>c.nitro);
 for(const {x,kind} of switches){
  const at=z=>crates.find(c=>c.mesh.position.x===x&&c.mesh.position.z===z&&(c.bang||c.nitroBang));
  const target=at(0);
  stand(x,0);
  assert.ok(!target.bangUsed&&outline.pending&&nitro.alive);
  jump(()=>target.bangUsed);
  assert.ok(target.bangUsed&&p.vVel<0&&!p.spinning,kind+' missed a rising head');
  assert.ok(p.playerBox.max.y<target.box.min.y,'waited for the movement hull');
  assert.ok(p.characterHeadBounds.max.y>=target.box.min.y,'a raised hand fired the switch');
  assert.equal(outline.pending,kind==='nitrobang');
  assert.equal(nitro.alive,kind==='bang');
  checks++;
  stand(x,20);jump(()=>at(20).bangUsed);
  assert.ok(at(20).bangUsed&&p.vVel<0,kind+' missed a low ceiling hit');
  checks++;
  for(const [dx,z,label] of [[.75,0,'beside'],[0,10,'through a plank'],[0,-10,'through steel']]){
   stand(x+dx,z);jump();
   assert.ok(!at(z).bangUsed&&outline.pending&&nitro.alive,kind+' triggered '+label);
   checks++;
  }
 }
 for(const {kind,x} of others){
  const at=z=>(kind==='checkpoint'?level.checkpoints:crates)
   .find(c=>c.mesh.position.x===x&&c.mesh.position.z===z&&(z!==-10||c.box.min.y>4));
  const changed=c=>kind==='checkpoint'?c.active:!c.alive||c.fuse!==undefined||c.hitsRemaining<5;
  const checkHit=(c,label)=>{
   if(kind==='checkpoint')assert.ok(c.active,label);
   else if(['wood','life','empty'].includes(kind))assert.ok(!c.alive,label);
   else {
    assert.ok(c.alive&&p.vVel<0,label+' should stop the jump without breaking');
    if(kind==='multihit')assert.equal(c.hitsRemaining,4,label);
    if(kind==='tnt')assert.ok(c.fuse>0,label);
   }
  };
  for(const z of (kind==='nitro'?[0]:[0,20])){
   stand(x,z);
   const c=at(z);
   assert.ok(c&&!changed(c),kind+' fixture');
   jump(()=>changed(c)||p.vVel<0||(!z&&p.characterHeadBounds.max.y>=c.box.min.y));
   const label=kind+' '+(z?'low':'high');
   if(kind==='nitro'){
    // A bare hand touching Nitro is enough, even before the skull arrives.
    assert.ok(!c.alive&&p.characterHeadBounds.max.y<c.box.min.y,label);
   }else{
    if(z)assert.ok(p.playerBox.intersectsBox(c.box),label+' missed the low ceiling');
    else assert.ok(p.characterHeadBounds.intersectsBox(c.box)&&p.playerBox.max.y<c.box.min.y,label+' missed skull contact');
    checkHit(c,label);
   }
   checks++;
  }
  for(const [dx,z,label] of [[kind==='nitro'?1.45:1.1,0,'beside'],[0,10,'through a plank'],[0,-10,'through steel']]){
   stand(x+dx,z);
   const c=at(z);
   let peak=0;
   jump(()=>{peak=Math.max(peak,p.pos.y+2.6);});
   assert.ok(!changed(c),kind+' activated '+label);
   // Even an indestructible crate would cut the jump short on a false hit.
   if(z===-10)assert.ok(peak<c.box.min.y,kind+' missed the lower steel');
   else assert.ok(peak>c.box.min.y+.25,kind+' stopped the jump '+label);
   checks++;
  }
  // Sample the same contacts during a steered board air. A raised hand
  // reaches first, then the skull. Steering usually smashes wooden sides.
  const boardContact=(height,vy)=>{
   p.state='air';p.grounded=false;p.freeSkate=p.airFromSkate=true;
   p.pos.y=height;p.prevPos.copy(p.pos);p.prevPos.y-=vy*CONST.fixedStep;
   p.speed=9;p.vVel=vy;p.rawInput=makeInput({moveX:1});
   p.collide(level);
  };
  for(const z of [0,10,-10]){
   stand(x,z);
   const c=at(z);
   boardContact(1.1,10);
   if(kind==='nitro'&&!z){
    assert.ok(!c.alive,'mounted Nitro contact');
   }else{
    assert.ok(!changed(c),kind+' took a board hit from a raised hand');
    if(z!==-10)boardContact(1.95,10);
    if(z){
     if(z===10)boardContact(2.7,-.5); // still separated from the box near the apex
     assert.ok(!changed(c),kind+' took a board hit through cover');
    }else{
     checkHit(c,kind+' mounted');
     assert.ok(p.vVel<10,kind+' was treated as a side smash');
     if(c.alive){
      boardContact(1.93,-1);
      checkHit(c,kind+' leaving the underside');
     }
    }
   }
   checks++;
  }
 }
 console.log(`PASS ${checks} headbutt checks across all crate types, checkpoints, side misses and blocked undersides`);
},{levelEntry:{id:'__crate_headbutt_under',name:data.name,data}});

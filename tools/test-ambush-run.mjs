// Run with node tools/test-ambush-run.mjs for all the main-course boxes.
// Use --fast to stay on the board through the market and take the bowl.
// Use --bonus to take the Quayside detour and collect the gem at 205.
import assert from 'node:assert/strict';
import {normalizeGameInput,withBlockworksRuntime} from './blockworks-runner.mjs';
import {runAmbushRail,runAmbushCrossing,runQuaysideBonus} from './ambush-pilot.mjs';
import {runInputPilot} from './test-puzzle-trilogy.mjs';

const clamp=x=>Math.max(-1,Math.min(1,x));
function balance(p){
 const lean=p.balance+p.balanceVel*.12;
 return p.balanceAge<.08||Math.abs(lean)<.05?0:-Math.sign(lean);
}

function* tour(r,fast,bonus=false){
 const {p,l}=r;
 const d=()=>-p.pos.z;

 // A path is a list of [until this distance down the valley, aim for this X].
 // Lead the turn on a board. In flight, let the board carry its line.
 function* go(end,{path=[],spins=[],jumps=[],charges=[],grinds=[],steer}={}){
  let spin=0,jump=0,last=p.pos.x;
  for(let frame=1;d()<end&&p.state!=='finished';frame++){
   const x=p.pos.x,a=d(),target=path.find(([until])=>a<until)?.[1]??0;
   if(a>=jumps[0]&&frame>jump){jump=frame+3;jumps.shift()}
   if(a>=spins[0]&&frame>spin){spin=frame+3;spins.shift()}
   const drift=p.freeSkate?(x-last)*11:0;
   const u={moveY:1,moveX:clamp((target-x-drift)*.64),spinHeld:frame<spin,
    jumpHeld:frame<jump||charges.some(([from,to])=>a>=from&&a<to),
    grindHeld:grinds.some(([from,to])=>a>=from&&a<to)};
   if(p.state==='grind')u.moveX=balance(p);
   else if(!p.grounded&&p.freeSkate){u.moveX=0;u.spinHeld=false}
   if(steer)Object.assign(u,steer(x,a));
   last=x;
   yield u;
  }
 }
 function* dismount(){
  for(let i=0;p.freeSkate;i++){
   if(i>=175)throw Error('Missed dismount at '+d());
   yield p.speed>9?{moveY:-1}:{grabHeld:true};
  }
 }
 function* pause(n=8){for(let i=0;i<n;i++)yield {}}
 function* walkTo(x,a,{jump=[],spin}={}){
  let tap=0;
  for(;;){
   const dx=x-p.pos.x,dz=a-d();
   if(p.grounded&&Math.hypot(dx,dz)<.2)return;
   if(p.grounded&&jump[0]?.(p.pos.x)){jump.shift();tap=3}
   yield {moveX:clamp(dx*.94),moveY:clamp(dz*.82),jumpHeld:tap-- > 0,spinHeld:spin?.(p.pos.x,d())??false};
  }
 }

 yield* pause(16);
 yield* go(168.5,{charges:[[0,80],[134,151]],grinds:[[18,75]],jumps:[101.3],
  spins:[5.7,87,116.6],path:[[74,0],[99,2.5]]});
 yield* dismount();
 yield* go(222,{path:[[185,0],[198,3.35],[223,3.55]],jumps:[188.8,197,205.1,213.2],spins:[182.9,193.3,217.9]});
 yield* runAmbushRail(r,{entry:222,end:314});

 // Either ollie both valleys or stop to take the hoist and catwalk.
 if(fast){
  yield* go(820,{charges:[[314,323],[390,443.7],[452,472.7],[488,528.8],[539,835]],
   grinds:[[340,412],[564,657]],spins:[422.5,436.5,449,550.8,666.6,675.6,733.6,784.6],
   path:[[710,0],[751,1.3],[767,0],[799,-1.3]]});
 }else{
  yield* go(423.1,{charges:[[314,323]],grinds:[[340,412]],spins:[422.5]});
  yield* dismount();
  yield* go(560,{path:[[450,-1.8],[497,0],[525,-3.28],[547,.4]],
   jumps:[443.35,453.45,473.35,501.65,529.6,538.3],spins:[436.45,448.7,516.35,552.2]});
  yield* go(820,{charges:[[558,835]],grinds:[[564,657]],spins:[666.6,675.6,733.6,784.6],
   path:[[710,0],[751,1.3],[767,0],[799,-1.3]]});
 }
 yield* runAmbushRail(r,{entry:832,end:924,spinAt:838.5,turns:[[853,-1],[882,1]],charge:true});
 yield* go(fast?1018:1013.9,{path:[[937,0],[966,1.8],[987,-1.8],[1019,0]],spins:[934],charges:[[946,997.5]]});
 if(fast){
  yield* go(1143,{spins:[1027,1139],charges:[[1018,1036],[1081,1133]],path:[[1053,.6],[1090,.4],[1126,0],[1149,1]]});
  yield* go(1236.8,{spins:[1174.2,1207.5],charges:[[1145,1157.7],[1228,1239]],path:[[1156,1.1],[1186,-1.1],[1239,2.35]]});
 }else{
  // Cut back for the first stall. Grind the bridge out from underfoot.
  yield* dismount();
  if(d()<1033)yield* walkTo(1,1028.85);
  yield* go(1083.75,{path:[[1041,1],[1053,1.25],[1062,.5],[1074,-1.2],[1086,-2.8]],
   jumps:[1036.65,1051.5,1073.1,1080.9],spins:[Math.max(d()+.15,1028.45)]});
  yield* go(1123.8,{spins:[1085.9,1111.9],jumps:[1090.7,1096.7,1106.9],grinds:[[1097,1107.4]],
   path:[[1124,-2.8]],steer:(_,a)=>a>1097&&p.state!=='grind'?{moveX:0}:{}});
  yield* dismount();
  yield* go(1143,{path:[[1143,1.1]],spins:[1139]});
  if(bonus){
   // Send the guard down the centre, then jump left onto the stone.
   yield* go(1182,{spins:[1174.2],jumps:[1157.5,1165.9],path:[[1156,1.1],[1187,-1.1]]});
   yield* go(1192,{path:[[1192,-3.95]],jumps:[1183.3]});
   assert.equal(p.bonusCrates,l.bonusCrateTotal,'return from Quayside');
   yield* go(1236.8,{spins:[1207.5,1226.85],charges:[[1228,1239]],path:[[1218,2.35],[1227.2,.7],[1239,2.35]]});
  }else{
   yield* go(1236.8,{spins:[1174.2,1207.5,1226.85],charges:[[1228,1239]],jumps:[1157.5,1165.9],
    path:[[1156,1.1],[1186,-1.1],[1218,2.35],[1227.2,.7],[1239,2.35]]});
  }
 }
 yield* runAmbushRail(r,{entry:1237,end:1408,turns:[[1297,-1],[1338,1]],charge:true});
 yield* go(1552,{spins:[1412.5,1465.7,1524.9,1537.3],charges:[[1426,1440],[1456,1553]],grinds:[[1487,1517]],
  path:[[1442,1.5],[1474,-1.6],[1517,-2.3],[1530,-1.2],[1538,-2.55],[1553,-1.7]]});

 if(fast){
  yield* go(1599,{jumps:[1585],path:[[1578,0],[1600,-1]]});
  yield* go(1708,{path:[[1609,0],[1619,4],[1626,5],[1671,3],[1709,0]],
   spins:[1605.2,1619.4,1689.9],jumps:[1609.4]});
 }else{
  // Spring on the right, bank the checkpoint, then circle back to the lift.
  yield* go(1602.7,{jumps:[1585],path:[[1578,0],[1603,-1]]});
  yield* dismount();
  yield* walkTo(3.55,1606.95,{spin:(_,a)=>a>1609.6&&a<1611.2});
  yield* go(1623.55,{path:[[1611,4.8],[1625,5]],spins:[1619.4],jumps:[1608.55]});
  yield* pause(5);
  yield* walkTo(.4,1627.75);
  yield* walkTo(-4,1628.4,{spin:x=>x< -1.3});
  yield* walkTo(-.5,1622);
  yield* walkTo(-1.8,1616.7);
  yield* walkTo(-5,1616.8);
  yield* rideLift(p,l);
  yield* go(1708,{path:[[1641,-4.4],[1649,-2.85],[1709,0]],
   spins:[1689.9],jumps:[1633.6,1642,1650.4,1665.7]});
 }
 // Carry the speed out of the bowl and charge into the turn. The high
 // path arrives on foot and takes two steps to reach the same spring.
 // Same arch and high balcony. On the collection run steer onto the
 // kicker at the far bend and rejoin the usual line before the presses.
 let prior=p.pos.x;
 for(const input of runAmbushCrossing(r,{route:fast?'board':'rail',hill:true})){
  if(fast&&!p.freeSkate)throw Error('Lost the board on the crossing at '+p.pos.toArray());
  const a=d(),x=p.pos.x;
  if(!fast&&a>1732&&a<1800){
   const aim=a<1760?156:154.7;
   input.moveX=p.state==='grind'?balance(p):clamp((aim-x-(x-prior)*11)*.74);
   input.grindHeld=a>=1753.5&&a<=1796;
  }
  prior=x;
  yield input;
 }
 yield* go(1862.8,{path:[[1863,155.15]]});
 yield* runAmbushRail(r,{entry:1863,end:1978,turns:[[1905,0]],spinAt:1969});
 yield* go(2034.6,{path:[[1992,152],[2008.8,155.8],[2031.5,148.4],[2043,152]],
  spins:[1982,1998,2010,2030],charges:[[1986,2015.3]]});
 yield* dismount();
 const bank=(x,a)=>a<2050&&a>2047&&x<151.4?{moveX:1,moveY:.16,spinHeld:x>149.4}:{};
 if(fast){
  yield* go(2169,{path:[[2050.2,152],[2145,157.5],[2170,152]],
   spins:[2049.48,2098.3,2133.3,2162.3],jumps:[2081.5,2105.4,2123.3],steer:bank});
 }else{
  // Both sides of the broken dock. Two short hops across the near
  // catwalk, then out and back over the far one before it drops.
  yield* go(2075.6,{path:[[2050.3,152],[2077,146.5]],spins:[2049.48,2063.3],steer:bank});
  yield* pause();
  yield* walkTo(157.5,2075.6,{jump:[x=>x>=148.5,x=>x>=153.75]});
  yield* pause();
  yield* go(2122.4,{path:[[2125,157.5]],spins:[2098.3],jumps:[2081.5,2105.4]});
  yield* pause();
  yield* walkTo(146.5,2122.4,{jump:[x=>x<=156.6]});
  yield* pause();
  yield* walkTo(146.5,2113,{spin:(_,a)=>a<2117.3&&a>2116.6});
  yield* pause();
  yield* walkTo(146.5,2122.4);
  yield* pause();
  yield* walkTo(157.5,2122.4,{jump:[x=>x>=150.4]});
  yield* pause();
  yield* go(2169,{path:[[2145,157.5],[2170,152]],spins:[2133.3,2162.3],jumps:[2123.3]});
 }
 yield* go(2242,{path:[[2189,149.5],[2243,152]],grinds:[[2186.5,2236]]});
 if(bonus){
  // Take the gem at speed. Brake late on the shoulder, then come
  // back for the pad. Narrowing the stone here used to lose the run.
  yield* go(2303,{path:[[2271,152],[2312,155.25]],spins:[2244,2286.4]});
  assert.ok(p.gemEarned&&p.freeSkate&&p.speed>14,'rolling pickup beside the finish');
  yield* dismount();
  yield* walkTo(154.7,2295);
  for(let i=0;i<150&&p.state!=='finished';i++)yield {moveX:-1,jumpHeld:i<3};
 }else{
  yield* go(2311,{path:[[2272,152],[2287,154.1],[2312,152]],spins:[2244,2286.4],jumps:[2289.2]});
 }
}

// Watch the direction of the platform, so either arrival phase works.
function* rideLift(p,l){
 const lift=l.movers.find(m=>Math.abs(m.base.z+1623)<1);
 let last=lift.mesh.position.y,phase='wait',tap=0;
 while(-p.pos.z<1633.6){
  const a=-p.pos.z,up=lift.mesh.position.y>last,top=lift.mesh.position.y+.4;
  last=lift.mesh.position.y;
  let moveY=1;
  if(phase==='wait'){
   if(!up&&top< -15.85&&top> -16.3){phase='board';tap=3}
   else moveY=0;
  }
  if(phase==='board'&&p.groundHit?.moverId!=null&&p.grounded)phase='ride';
  if(phase==='ride'){
   if(top>-10&&up)phase='leave';
   else moveY=clamp((1622.8-a)*.55);
  }
  if(phase==='leave'&&a>=1624.3){phase='land';tap=3}
  yield {moveY,moveX:clamp(.64*(-5-p.pos.x)),spinHeld:a>=1628.8&&a<1629.4,jumpHeld:tap-- > 0};
 }
}

// The browser normally suspends the course during the transfer. Run the
// linked room on the same player and bank only the boxes actually broken.
async function visitQuayside({p,l,server,scene,Level,dt}){
 const {resolveBonusLevel}=await server.ssrLoadModule('/src/levels/themed-bonuses.ts');
 const {mergeCompletedBonusInventory}=await server.ssrLoadModule('/src/campaign.ts');
 const source=resolveBonusLevel('test');
 p.bankFlyingFruit();
 const state=p.captureRunState(),fruit=p.captureIdleFruit(),back=l.bonusReturnPoint();
 l.setActive(false);
 const room=new Level(scene,{id:'bonus:test',name:source.name,data:source});
 let previous={},frames=0;
 try{
  p.respawn(room,true,true);
  p.bonusMode=true;p.uberTimer=state.uberTimer??0;p.lives=0;p.fruit=0;
  const result=runInputPilot({p,l:room,source,frame:0,tick(sample){
   const input=normalizeGameInput(sample,previous);
   previous={...input};
   p.step(dt,input,room);room.update(dt);p.flushLevelCrateRewards(room);p.commitRenderStep(room);
   this.frame++;
   assert.ok(!p.warpedThisStep&&!p.isBailing&&p.state!=='dead','Quayside interrupted');
  }},runQuaysideBonus);
  assert.equal(result.state,'finished');assert.equal(result.deaths,0);
  assert.equal(p.cratesBroken,l.bonusCrateTotal);
  p.bankFlyingFruit();
  Object.assign(state,mergeCompletedBonusInventory(state,p),{bonusCrates:p.cratesBroken});
  frames=result.frames;
 }finally{
  room.dispose(l);l.setActive(true);
 }
 p.resumeSuspendedLevel(l,back,state);p.restoreIdleFruit(fruit);
 l.activateBonusCheckpoint(back,state.cratesBroken,state.fruit,state.points);
 return frames;
}

const fast=process.argv.includes('--fast'),bonus=process.argv.includes('--bonus');
assert.ok(!(fast&&bonus),'Choose either the fast route or the full collection route');
await withBlockworksRuntime(async r=>{
 const {p,l}=r;
 const {camYawOf}=await r.server.ssrLoadModule('/src/replay.ts');
 const rails=new Set(),yaw=camYawOf({x:0,z:-1});
 let bonusFrames=0;
 for(const input of tour(r,fast,bonus)){
  p.camDir.set(Math.sin(yaw),0,Math.cos(yaw));
  const frame=r.tick(input);
  if(frame.rail!==null)rails.add(frame.rail);
  if(p.warpedThisStep||p.isBailing||p.state==='dead'||p.state==='hang')
   throw Error('Interrupted at '+JSON.stringify(frame));
  if(l.consumeBonusLanding(p.pos,{enabled:true,grounded:p.grounded,rising:p.vVel>.2,
   jump:frame.input.jumpPressed||frame.input.jumpReleased})){
   assert.ok(bonus&&!bonusFrames,'unexpected bonus landing');
   bonusFrames=await visitQuayside(r);
  }
 }
 const banks=l.checkpoints.filter(c=>c.active).length;
 assert.equal(p.state,'finished');
 assert.equal(p.totalDeaths,0);
 assert.ok(rails.size>=(fast?13:15));
 if(fast){
  assert.ok(r.frame*r.dt<l.medalTimes.gold);
  assert.ok(p.cratesBroken>=154);
 }else{
  assert.ok(p.hasCrystal);
  assert.equal(banks,l.checkpoints.length);
  assert.equal(p.cratesBroken,l.totalCrates-l.bonusCrateTotal);
 }
 if(bonus){
  assert.ok(bonusFrames>0&&p.gemEarned);
  assert.equal(p.cratesBroken+p.bonusCrates,l.totalCrates);
 }
 const frames=r.frame+bonusFrames;
 console.log('PASS Uga Ambush',JSON.stringify({frames,seconds:frames*r.dt,rails:rails.size,
  checkpoints:banks,boxes:p.cratesBroken,crystal:p.hasCrystal,deaths:p.totalDeaths,
  ...(bonus?{bonusFrames,bonusBoxes:p.bonusCrates,total:l.totalCrates,gem:p.gemEarned}:{})}));
},{modulePath:'/src/levels/carlisle-coast.ts',source:m=>m.CARLISLE_COAST_LEVEL,
 levelId:'test',endlessDeaths:false,controlFrame:()=>({x:0,z:-1}),maxFrames:16000});

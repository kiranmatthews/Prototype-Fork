// A kite handed to him partway through a course (kiteRoute.pickup): ordinary play up to its bar, the kite from there to
// the release, and ordinary play again. A small course of its own, in the real player and level code.
// Usage: node tools/test-kite-pickup.mjs [group ...]
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {withSkateRuntime,makeInput} from './jungle-cup-harness.mjs';

const TOP=10,deck=(x,z,w,l,y=TOP,more={})=>({t:'platform',p:[x,y-.5,z],s:[w,1,l],tex:'solid',color:'#8a8f99',...more});
const piece=(grp,trigger)=>({id:`piece ${trigger}`,grp,pivot:[0,40,-80],trigger,keys:[{t:.4,p:[0,-1,0]}]});
// Ledge (z 22 to -66), a swing of 44 m, a pad, a swing of 46 m round to +X, a deck he is let go over, and on.
const course={v:1,name:'Kite pickup bench',spawn:[0,TOP+.1,14],killY:-14,kiteTow:true,startWarpPad:false,
  cameraRig:{camDist:8.5,camHeight:6.2,camPitch:16,camFov:60},
  kiteRoute:{path:[[0,TOP,-60],[0,TOP,-110],[35.355,TOP,-145.355],[95.355,TOP,-145.355]],pickup:4,release:134,wind:.45,
    flights:[{at:[2,46]},{at:[66,112]},{at:[124,142]}],shots:[{at:[0,134],camDist:11,camPitch:9,look:10,follow:.8}],
    setPieces:[piece(1,20),piece(2,90),piece(3,150)]},
  components:[deck(0,-22,24,88),deck(8,-119,44,28),deck(98,-145.355,104,24),deck(0,-84,16,20,0),
    deck(-9,-4,6,8,TOP+2.6),{t:'rail',p:[8,TOP+.8,-20],pts:[[0,0,0],[0,-14,0],[0,-28,0]]},{t:'crate',p:[-6,TOP,-24],kind:'wood'},
    ...[1,2,3].map(grp=>({t:'mesh',grp,p:[0,40,-80],vertices:[-1,0,0,1,0,0,0,1,0],indices:[0,1,2],solid:false,tex:'solid',color:'#888888'})),
    {t:'checkpoint',p:[-9,TOP,-40]},{t:'checkpoint',p:[0,0,-86]},{t:'checkpoint',p:[6,TOP,-116]},{t:'checkpoint',p:[124,TOP,-138]},
    ...[[0,12,20],[0,12,-110],[35.4,12,-145.4],[150,12,-145.4]].map(p=>({t:'camnode',p,radius:0})),
    {t:'gate',p:[144,TOP,-145.355],yaw:-90}]};
const [BEFORE,BELOW,INSIDE,AFTER]=[1,2,3,4],groups=process.argv.slice(2),wants=g=>!groups.length||groups.includes(g);
const lcg=s=>()=>(s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32,random=Math.random;

await withSkateRuntime(async({THREE,server,scene,Level,Player,level:l,player:p,CONST,TUNING})=>{
  p.competitionMode=p.endlessDeaths=false;
  const r=l.kiteRoute,dt=CONST.fixedStep,V=THREE.Vector3;assert.ok(r?.handed);
  const tick=(o={},q=p,w=l)=>{q.step(dt,makeInput(o),w);w.update(dt);};
  const away=(q=p)=>q.kiteDiagnostics.away,pieces=()=>l.kiteSetPieces.pieces.map(q=>q.age<0?'waits':q.age>.4?'done':'moves');
  const start=(z=-50,x=0,board=false)=>{p.respawn(l,true);p.lives=9;p.resetPosition(l,new V(x,TOP+.05,z),new V(0,0,-1),!board);if(board)p.speed=12;tick();};
  const tap=(i,at,n=6)=>({jumpPressed:i===at,jumpHeld:i>=at&&i<at+n,jumpReleased:i===at+n});
  const middle=()=>Math.max(-1,Math.min(1,(-r.project(p.pos.x,p.pos.z,p.kiteRouteDistance).lateral*5-p.kiteMotion.wind*1.9)/9));
  // Steered down the middle of whatever he is on: the path under tow, the ledge to its bar and the deck beyond on foot.
  const on=()=>tick(p.kiteTowing?{moveX:p.kiteFlying?0:middle()}:{moveY:1,moveX:p.pos.z>-60?Math.max(-1,Math.min(1,-p.pos.x*.4)):0});
  const until=(done,most=700,drive=on)=>{let i=0;for(;i<most&&!done();i++)drive(i);assert.ok(done(),`in ${most} steps: ${p.state} at ${p.pos.toArray().map(v=>v.toFixed(1))}, d ${p.kiteRouteDistance.toFixed(1)}`);return i;};
  const moored=label=>{const k=p.kiteVisual;assert.ok(away()&&!p.kiteTowing&&k.moored&&k.root.visible,`${label}: the kite waits`);
    assert.ok(k.root.position.distanceTo(new V(r.mooring.x,r.mooring.y,r.mooring.z))<1e-6,`${label}: at its mooring`);};

  if(wants('data')){
    const [{validKiteRoute},{parseCustomLevelJson}]=await Promise.all(['kiteRoute','level'].map(m=>server.ssrLoadModule(`/src/${m}.ts`)));
    const said=pickup=>validKiteRoute({...course.kiteRoute,pickup});
    for(const d of [0,4,133.9])assert.ok(said(d),`${d}`);for(const d of [-1,134,140,1e9,NaN,'4',null])assert.equal(said(d),false,`${d}`);
    const kept=parseCustomLevelJson(JSON.stringify(course));assert.deepEqual(kept?.kiteRoute,course.kiteRoute,'the editor accepts it and keeps it');
    // The shot is the course's own before and after, the route's while it has him, and there is no step between.
    const rig=course.cameraRig,shot=(d,snap=false)=>r.shot(d,rig,.2,dt,snap);let last=rig.camDist,most=0;
    assert.equal(shot(-1,true),null);
    for(let i=0;i<70;i++){const s=shot(10);most=Math.max(most,Math.abs(s.camDist-last));last=s.camDist;}assert.deepEqual(shot(10),r.framing(10,rig,.2));
    for(let i=0;i<59;i++){const s=shot(-1);most=Math.max(most,Math.abs(s.camDist-last));last=s.camDist;}
    shot(-1);shot(-1);assert.equal(shot(-1),null);assert.ok(most<.08,`${most}`);assert.deepEqual(shot(10,true),r.framing(10,rig,.2));shot(-1,true);
    console.log('data ok');
  }
  if(wants('before')){
    // The same inputs on the same course with no kite in it: the same run to the last bit, his drawn pose included.
    const {kiteTow:_,kiteRoute:__,...bare}=course,runs=[];
    // Set down in turn to run, to grind the rail, to go up the ledge and to walk off the side, and left to the dice between.
    const spots=[[0,14,()=>({moveY:1})],[8,-12,t=>({moveY:1,grindHeld:t<50,jumpHeld:t>=50&&t<60}),true],[-9,4,t=>({moveY:1,jumpHeld:t>=30&&t<36})],[10.5,-4,()=>({moveX:1})]];
    for(const data of [course,bare]){
      Math.random=lcg(99);const own=new THREE.Scene(),w=new Level(own,{id:'kite-pickup',name:data.name,data}),q=new Player(own),next=lcg(7),out=[];
      own.updateMatrixWorld(true);q.respawn(w,true);q.lives=9;let hold={},was={},left=0;
      for(let i=0;i<1120;i++){
        const t=i%140,[x,z,first,board]=spots[Math.floor(i/140)%4];
        if(q.state!=='dead'&&(t===0||q.pos.z<-40))q.resetPosition(w,new V(x,TOP+.05,z),new V(0,0,-1),!board); // (short of the bar)
        if(t<70){hold=first(t);left=0;}else if(--left<=0){left=8+Math.floor(next()*50);hold={moveX:next()<.5?0:next()*2-1,moveY:next()<.15?-1:next()<.2?0:1,jumpHeld:next()<.5,grindHeld:next()<.3,grabHeld:next()<.15,spinHeld:next()<.12};}
        const now={...hold};for(const b of ['jump','grind','grab','spin']){now[b+'Pressed']=!!now[b+'Held']&&!was[b+'Held'];if(b==='jump')now.jumpReleased=!now.jumpHeld&&!!was.jumpHeld;}
        was=now;tick(now,q,w);const pose=[];q.bodyGroup.traverse(n=>pose.push(...n.position.toArray(),...n.quaternion.toArray()));
        out.push([q.state,q.grounded,q.freeSkate,q.lives,q.points,q.simSeed,q.speed,q.vVel,...q.pos.toArray(),createHash('sha1').update(pose.join()).digest('hex')].join());}
      runs.push(out);w.dispose();
    }
    Math.random=random;const [a,b]=runs,seen=new Set(a.map(s=>s.split(',').slice(0,3).join(' ')));
    a.forEach((s,i)=>assert.equal(s,b[i],`step ${i} goes as on a course with no kite`));for(const s of ['ride true false','ride true true','air false true','grind','hang','dead'])assert.ok([...seen].some(t=>t.startsWith(s)),`${s}: ${[...seen]}`);
    // On the board and off it, up a ledge, and a kite that hangs there all the while.
    start(14);until(()=>p.freeSkate,120,i=>tick({moveY:1,jumpHeld:true,jumpPressed:i===0}));until(()=>!p.freeSkate,240,()=>tick({grabHeld:true}));
    start(4,-9);until(()=>p.state==='hang',160,i=>tick({moveY:1,...tap(i,30)}));moored('in a hang');
    console.log('before ok',[...seen].join(' | '));
  }
  if(wants('catch')){
    const both=(...o)=>Object.assign({},...o.map(x=>Object.fromEntries(Object.entries(x).filter(([,v])=>v))));
    const ways={run:[()=>({moveY:1})],jump:[i=>({moveY:1,...tap(i,85)})],'jump too early':[i=>({moveY:1,...tap(i,74)})],'double jump':[i=>both({moveY:1},tap(i,75),tap(i,95))],
      roll:[()=>({moveY:1}),-40,true],ollie:[i=>({moveY:1,...tap(i,85,12)}),-40,true]};
    for(const [name,[drive,z=-50,board=false]] of Object.entries(ways)){
      start(z,0,board);moored(name);
      let before,pace,climb,mounted,i=0;const from=new V(),last=new V().copy(p.pos),sail=new V(),sailWas=new V();
      for(;i<200&&!p.kiteTowing;i++){before=p.pos.clone().sub(last).divideScalar(dt);last.copy(p.pos);from.copy(p.pos);pace=p.speed;climb=p.vVel;mounted=p.freeSkate;p.kiteVisual?.sail.getWorldPosition(sailWas);tick(drive(i));}
      assert.ok(p.kiteTowing,`${name}: he has it`);assert.equal(mounted,board);if(/jump|ollie/.test(name))assert.ok(from.y>TOP+.5,`${name}: out of the air`);
      const now=p.pos.clone().sub(from).divideScalar(dt);
      assert.ok(p.kiteFlying,`${name}: straight into the swing`);assert.ok(p.freeSkate);
      // (a fall is stopped by the time he is as low as the path: the ledge is under him still)
      const held=Math.max(climb,-3.1*(from.y-TOP));before.y+=held-climb;if(name==='jump too early')assert.ok(held>climb+4,`${climb}`);
      assert.ok(now.distanceTo(before)<1.7,`${name}: no jump in place or pace (${before.toArray()} to ${now.toArray()})`);assert.ok(p.speed>=pace-.7&&-now.z>=-before.z-.01,`${name}: nothing lost`);
      assert.ok(Math.abs(p.vVel-held)<2.2,`${name}: his climb goes on (${climb} to ${p.vVel})`);assert.ok(p.kiteVisual.sail.getWorldPosition(sail).distanceTo(sailWas)<.6,`${name}: the canopy is where it was`);
      let step=0,low=Infinity;last.copy(p.pos);for(i=0;i<60;i++){tick();step=Math.max(step,p.pos.distanceTo(last));last.copy(p.pos);low=Math.min(low,p.pos.y);}
      assert.ok(p.kiteFlying&&p.speed>14&&step<.5&&low>TOP-.05&&p.pos.y<TOP+4,`${name}: flown on, with no press`);assert.ok(Math.max(...p.kiteVisual.gripErrors)<.02);
    }
    // Past it with the bar out of reach: a cliff like any other, and an ordinary fall.
    start(-50,2.8);until(()=>p.state==='dead',400,()=>{tick({moveY:1});assert.ok(!p.kiteTowing);});assert.equal(p.lives,8);assert.notEqual(p.breakApart?.diagnostics.style,'kite-collapse');
    until(()=>p.state!=='dead',300,()=>tick());moored('after an ordinary fall');
    console.log('catch ok');
  }
  if(wants('stretch')){
    start();assert.deepEqual(pieces(),['waits','waits','waits']);until(()=>p.kiteTowing);
    until(()=>l.kiteDistance>19);assert.deepEqual(pieces(),['waits','waits','waits']);until(()=>p.grounded);assert.ok(p.kiteTowing&&p.kiteRouteDistance>45.5,'down on his wheels, the kite still on');assert.deepEqual(pieces(),['done','waits','waits']);
    until(()=>p.kiteFlying);until(()=>p.grounded);until(()=>p.kiteFlying);
    const release=new V();until(()=>{if(p.kiteTowing)release.copy(p.pos);return p.kiteReleased;});
    assert.ok(!p.grounded&&p.vVel>6&&!p.freeSkate,'let go of in the air: thrown up, off the board');assert.equal(p.kiteRouteDistance,-1);assert.equal(p.kiteDrama.closeKind,'dismount');
    // The throw carries him with nothing held.
    until(()=>p.grounded,60,()=>tick());const thrown=p.pos.distanceTo(release);assert.ok(thrown>2.5&&thrown<3.1&&p.speed>8.5,`${thrown} m, still running`);
    until(()=>!p.kiteReleased,40);assert.ok(away()&&!p.boardMountBlocked);assert.equal(pieces()[2],'done','what is left of the scenery has happened');
    // From here it is a course like any other: the board, a ledge's rules, the gate. The kite goes back to its mooring.
    until(()=>p.freeSkate,120,i=>tick({moveY:1,jumpHeld:true,jumpPressed:i===0}));assert.ok(!p.kiteTowing&&p.pos.x>release.x+4,'on the board again, along the lane');
    tick({jumpReleased:true});until(()=>p.state==='finished',500,()=>tick({moveY:1,moveX:Math.max(-1,Math.min(1,(-145.355-p.pos.z)*.4))}));for(let i=0;i<330;i++)tick();moored('once it has flown off');
    console.log('stretch ok',`${thrown.toFixed(2)} m thrown`);
  }
  if(wants('air')){
    // In the air under it nothing holds him: a bend drawn with few points does not, and what is solid and in his way ends
    // the run (or, beside him, is kicked off) instead of stopping him there for good.
    const slab=(x0,x1,y0,y1,z0,z1)=>({t:'mesh',p:[0,0,0],vertices:[x0,y0,z1,x1,y0,z1,x1,y1,z1,x0,y1,z1,x0,y0,z0,x1,y0,z0,x1,y1,z0,x0,y1,z0],
      indices:[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,3,7,6,3,6,2,0,4,7,0,7,3,1,2,6,1,6,5],solidSides:true,tex:'solid'});
    const straight=[[0,TOP,40],[0,TOP,-200]],bend=[[0,TOP,40],...Array.from({length:12},(_,i)=>[30-30*Math.cos(i*Math.PI/12),TOP,-30*Math.sin(i*Math.PI/12)]),[60,TOP,120]];
    const fly=(path,things,right)=>{
      const own=new THREE.Scene(),w=new Level(own,{id:'kite-air',name:'Air',data:{v:1,name:'Air',spawn:[0,TOP+.1,39],killY:-40,kiteTow:true,kiteRoute:{path,pickup:0,release:170,speeds:[[0,18]],wind:0,flights:[{at:[12,165]}]},
        components:[deck(0,34,12,16),...things,{t:'gate',p:[0,TOP,30]}]}}),q=new Player(own);
      try{own.updateMatrixWorld(true);q.respawn(w,true);q.lives=9;let kicks=0,was=0,still=0;const at=new V();
        for(let i=0;i<700&&q.state!=='dead'&&q.kiteRouteDistance<150;i++){at.copy(q.pos);tick({spinPressed:i===0,moveX:right(q.kiteRouteDistance)},q,w);const {knock}=q.kiteSwingDiagnostics;if(knock>was+.3)kicks++;was=knock;if(i>9&&q.pos.distanceTo(at)<.02)still++;}
        return [q.state==='dead'?q.kiteDrama.fatalKind:q.kiteRouteDistance>=150?'through':'held',kicks>0,still>3];
      }finally{w.dispose();}};
    for(const side of [1,-1])assert.deepEqual(fly(bend,[],()=>side),['through',false,false],'round a bend with a point every 8 m, swung right out');
    const ahead=()=>0,beside=d=>d>70?1:0;
    for(const [name,thing,drive,end] of [['steel crate',{t:'crate',p:[0,TOP,-60],kind:'metal'},ahead,['wall',false,false]],['mover',{t:'mover',p:[0,TOP+1.5,-60],s:[4,1,4],axis:'x',amp:0,speed:1},ahead,['wall',false,false]],
      ['mesh with sides',slab(-3,3,TOP-6,TOP+9,-60,-64),ahead,['wall',false,false]],['low sill',{t:'wall',p:[0,TOP-3,-60],s:[6,3.08,4]},ahead,['through',false,false]],
      ['mesh beside him',slab(5,9,TOP-6,TOP+12,-20,-90),beside,['through',true,false]]])assert.deepEqual(fly(straight,[thing],drive),end,name);
    console.log('air ok');
  }
  if(wants('again')){
    const spots=[l.spawnPos,...l.checkpoints.map(c=>c.spawnPos)],die=()=>{const lives=p.lives;p.die('contact');assert.equal(p.state,'dead');assert.equal(p.lives,lives-1);until(()=>p.state!=='dead',300,()=>tick());};
    const waits=label=>{assert.ok(p.kiteTowing&&!p.kiteDiagnostics.started&&!away(),`${label}: under tow`);const at=p.pos.clone();for(let i=0;i<50;i++)tick({moveX:.4,moveY:1});assert.ok(p.pos.distanceTo(at)<.3,`${label}: until he presses`);
      tick({spinPressed:true});for(let i=0;i<40;i++)on();assert.ok(p.speed>7,`${label}: then off`);};
    const free=label=>{moored(label);for(let i=0;i<40;i++)tick();assert.ok(away()&&p.grounded&&Math.abs(p.speed)<.1,`${label}: nothing takes him`);};
    assert.deepEqual(spots.map(s=>r.startAt(s)>=0),[false,false,false,true,false],'which places the kite has him at');
    // Before it, under it, on it and past it, by dying there.
    for(const [stop,kite] of [[BEFORE,0],[BELOW,0],[INSIDE,1],[AFTER,0]]){start();const cp=l.checkpoints[stop-1];p.pos.copy(cp.spawnPos);p.resetPosition(l,p.pos.clone(),new V(0,0,-1),true);l.activateCheckpoint(cp,0);die();(kite?waits:free)(`from checkpoint ${stop}`);}
    // Killed in the first swing, he is back before it and so is the kite. He takes it again, and it blows the same.
    const swing=()=>{until(()=>p.kiteTowing);const out=[];for(let i=0;i<150;i++){tick({moveX:Math.sin(i/20)});out.push(p.kiteMotion.wind,...p.pos.toArray());}return out;};
    start();const cp=l.checkpoints[BEFORE-1];l.activateCheckpoint(cp,0);const [one]=[swing()];die();free('killed in the swing');const two=swing();assert.equal(one[0],two[0]);assert.equal(one[300],two[300],'the same gusts on every try');
    // K and L, and what each leaves of the scenery.
    p.respawn(l,true);const seen=[];for(let i=0;i<4;i++){tick({warpForwardPressed:true});seen.push([p.kiteTowing,pieces().join(' ')]);}
    assert.deepEqual(seen,[[false,'waits waits waits'],[false,'waits waits waits'],[true,'done waits waits'],[false,'done done done']]);
    tick({warpBackPressed:true});waits('stepped back onto it');tick({warpBackPressed:true});tick({warpBackPressed:true});free('stepped back before it');assert.deepEqual(pieces(),['waits','waits','waits']);
    // A checkpoint taken after the release keeps what happened. A restart from the top forgets it.
    p.respawn(l,true);for(let i=0;i<4;i++)tick({warpForwardPressed:true});die();free('past the release');assert.deepEqual(pieces(),['done','done','done']);tick({restartPressed:true});assert.deepEqual(pieces(),['waits','waits','waits']);free('a new run');
    // What stands beside the flights and waits for him (an ordinary cue) has been passed as well: up to where he is put down, for good, and nothing beyond.
    {const wall=(at,zone)=>({t:'mesh',p:at,vertices:[-1,0,0,1,0,0,0,1,0],indices:[0,1,2],solid:false,tex:'solid',color:'#888888',cue:{by:'runner',zone,seconds:.1,to:{move:[0,-9,0]},gone:true}});
      const w=new Level(scene,{id:'kite-pickup-cues',name:'Cues',data:{...course,components:[...course.components,wall([0,20,-90],[0,16,-90,24,8,2]),wall([28,20,-138],[28.3,16,-138.3,24,8,24]),wall([115,20,-145],[115,12,-145,4,6,12])]}});
      const q=new Player(scene);q.competitionMode=q.endlessDeaths=false;q.respawn(w,true);q.lives=9;const press=o=>tick(o,q,w),cues=()=>w.setPieces.bodies.map(b=>b.phase==='ready'?'waits':b.phase).join(' '),end=()=>{q.die('contact');for(let i=0;i<500&&q.state==='dead';i++)press({});};
      assert.equal(cues(),'waits waits waits');for(let i=0;i<INSIDE;i++)press({warpForwardPressed:true});assert.equal(cues(),'done waits waits','skipped into the stretch: only the flight before it');
      press({warpForwardPressed:true});assert.equal(cues(),'done done waits','skipped past the release: both flights, and not what comes after');end();assert.equal(cues(),'done done waits','and a death there puts nothing back');
      press({warpBackPressed:true});assert.equal(cues(),'done waits waits','stepped back into the stretch: the second flight stands again');end();assert.equal(cues(),'done waits waits');
      press({warpBackPressed:true});assert.equal(cues(),'waits waits waits','stepped back before it');press({restartPressed:true});assert.equal(cues(),'waits waits waits');w.dispose();}
    // Out of a bonus room, before it and after it; the world he left is as it was.
    const state=p.captureRunState(),resume=stop=>{p.resumeSuspendedLevel(l,spots[stop].clone(),state);p.prepareStartPresentation(l,dt);};
    resume(BEFORE);free('back from a bonus room');l.kiteDistance=Infinity;resume(AFTER);free('back from a later one');assert.deepEqual(pieces(),['done','done','done']);
    // Endless deaths count and cost no life. A trial's clock runs on through the catch.
    start();p.endlessDeaths=true;const {lives,totalDeaths}=p;until(()=>p.kiteTowing);p.die('contact');assert.deepEqual([p.lives,p.totalDeaths],[lives,totalDeaths+1]);p.endlessDeaths=false;until(()=>p.state!=='dead',300,()=>tick());
    start();p.ttActive=true;l.setTimeTrial(true);let steps=0;until(()=>p.kiteTowing,200,()=>{on();steps++;});for(let i=0;i<30;i++,steps++)on();assert.ok(Math.abs(p.ttTime-steps*dt)<1e-6,'the clock misses nothing');
    console.log('again ok');
  }
  if(wants('replay')){
    // The first run's inputs, given again: the same run, whatever dice the pictures roll.
    const inputs=[],runs=[3,71].map((seed,again)=>{Math.random=lcg(seed);start();const out=[];
      for(let i=0;i<760;i++){
        const t=i%150,o=again?inputs[i]:p.kiteTowing?{moveX:p.kiteFlying?Math.sin(i/17)*.6:middle(),...tap(t,110,20),grabHeld:t>120,grabPressed:t===121}:{moveY:1,moveX:p.pos.z>-60?Math.max(-1,Math.min(1,-p.pos.x*.4)):0,...tap(t,60,14)}; // (a jump now and then)
        inputs[i]=o;tick(o);out.push([p.state,p.grounded,p.freeSkate,p.kiteTowing,p.speed,p.vVel,...p.pos.toArray(),p.lives,p.points].join());}
      return out;});
    Math.random=random;runs[0].forEach((s,i)=>assert.equal(s,runs[1][i],`step ${i} plays back`));
    const met=k=>runs[0].some((s,i)=>i&&s.split(',')[3]===k&&runs[0][i-1].split(',')[3]!==k);assert.ok(met('true')&&met('false'),'taken and let go of on the way');
    console.log('replay ok');
  }
  if(wants('near')){
    // Points a few metres apart, as a drawn route has them: a checkpoint 4 m short of the bar or 4 m past the release is still off the kite.
    const fine=[];course.kiteRoute.path.forEach((b,i,all)=>{const a=all[i-1];if(a){const n=Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/3);for(let k=1;k<=n;k++)fine.push(a.map((v,j)=>v+(b[j]-v)*k/n));}else fine.push(b);});
    const own=new THREE.Scene(),data={...course,components:[...course.components,{t:'checkpoint',p:[0,TOP,-60]},{t:'checkpoint',p:[73.355,TOP,-145.355]}],kiteRoute:{...course.kiteRoute,path:fine}},w=new Level(own,{id:'kite-near',name:'Near',data}),q=new Player(own);
    try{own.updateMatrixWorld(true);const by=(x,z)=>w.checkpoints.find(c=>Math.hypot(c.spawnPos.x-x,c.spawnPos.z-z)<1);
      for(const cp of [by(0,-60),by(73.355,-145.355)]){q.respawn(w,true);q.lives=9;w.activateCheckpoint(cp,0);q.die('contact');for(let i=0;i<400&&q.state==='dead';i++)tick({},q,w);
        assert.equal(w.kiteRoute.startAt(cp.spawnPos),-1);assert.ok(q.state==='ride'&&!q.kiteTowing&&away(q)&&!q.freeSkate,`${cp.spawnPos.toArray()}: on foot`);const at=q.pos.clone();for(let i=0;i<60;i++)tick({moveY:-1},q,w);assert.ok(q.pos.distanceTo(at)>1,'and free to walk');}
      q.respawn(w,true);w.activateCheckpoint(by(6,-116),0);q.respawn(w,false);assert.ok(q.kiteTowing,'the one on the pad between two flights still hands it to him');
    }finally{w.dispose();}
    // It takes nobody before it is home again, ten seconds after he let it go.
    start();until(()=>p.kiteTowing);until(()=>p.kiteReleased,1200);let t=0;for(;t<70;t++)tick();p.pos.set(0,TOP,-63);p.prevPos.copy(p.pos);p.speed=p.vVel=0;p.walkVelocity.set(0,0,0);for(;t<900&&!p.kiteTowing;t++)tick();assert.ok(p.kiteTowing&&t>590&&t<640,`taken ${(t/60).toFixed(1)} s after the release`);
    // Back with K to a checkpoint before the kite: what stands along its way falls again.
    p.respawn(l,true);p.lives=9;for(let i=0;i<4;i++)tick({warpForwardPressed:true});for(let i=0;i<3;i++)tick({warpBackPressed:true});p.die('contact');for(let i=0;i<400&&p.state==='dead';i++)tick();
    assert.deepEqual(pieces(),['waits','waits','waits']);assert.ok(l.kiteDistance<0&&!p.kiteTowing);assert.equal(l.checkpoints.indexOf(l.activeCheckpoint),3);
    console.log('near ok',`home after ${(t/60).toFixed(1)} s`);
  }
  if(wants('pulse')){
    // One that keeps the level's beat holds him at the bar till its moment, free to swing. However and whenever he came,
    // and from a restart too, he then passes every place at the same moment of the clock.
    const own=new THREE.Scene(),w=new Level(own,{id:'kite-pulse',name:'Pulse',data:{v:1,name:'Pulse',spawn:[0,TOP+.1,14],killY:-14,kiteTow:true,startWarpPad:false,
      kiteRoute:{path:[[0,TOP,-60],[0,TOP,-460]],pickup:4,release:390,wind:0,pulse:[3.2,.8],speeds:[[0,18]],flights:[{at:[2,150]},{at:[166,380],canopy:[36,44]}]},
      components:[deck(0,-22,5,88),deck(0,-218,12,20),deck(0,-310,8,14),deck(0,-450,20,40),{t:'checkpoint',p:[3,TOP,-214]},{t:'checkpoint',p:[2,TOP,-310]},
        {t:'camnode',p:[0,12,20],radius:0},{t:'camnode',p:[0,12,-470],radius:0},{t:'gate',p:[0,TOP,-465]}]}}),q=new Player(own),met=[];
    try{own.updateMatrixWorld(true);q.lives=9;const step=o=>tick(o,q,w),held=()=>q.kiteDiagnostics.hold;
      const passes=()=>{let last=q.kiteRouteDistance;for(let i=0;i<1600&&last<360;i++){step();const d=q.kiteRouteDistance;assert.notEqual(q.state,'dead');if(last<360&&d>=360)met.push(w.enemyTime%3.2);last=d;}assert.ok(last>=360);};
      for(const [idle,z,board,jump] of [[0,-50],[70,-50],[150,-50,false,75],[40,-38,true]]){
        q.respawn(w,true);for(let i=0;i<idle;i++)step();q.resetPosition(w,new V(0,TOP+.05,z),new V(0,0,-1),!board);if(board)q.speed=14;
        let i=0,out=0;for(;i<300&&!q.kiteTowing;i++)step({moveY:1,...(jump?tap(i,jump):{})});assert.ok(q.kiteTowing&&held()<=3.21);
        for(i=0;held()>=0;i++){assert.ok(i<200);step({moveX:1});out=Math.max(out,q.pos.x);assert.ok(Math.abs(q.pos.z+64)<2&&q.pos.y>TOP-.05,'he hangs at the mooring');}
        if(i>60)assert.ok(out>5,`free to swing: ${out}`);const beat=(w.enemyTime-.8+3.2)%3.2;assert.ok(Math.min(beat,3.2-beat)<.03,`it pulls on the beat: ${beat}`);passes();}
      for(const [k,idle] of [[0,5],[0,90],[1,5],[1,120]]){q.respawn(w,true);w.activateCheckpoint(w.checkpoints[k],0);q.respawn(w,false);for(let i=0;i<idle;i++)step();
        const at=q.pos.clone();step({jumpPressed:true,jumpHeld:true});assert.ok(held()<=3.21);for(let i=0;held()>=0;i++){assert.ok(i<200);step();assert.ok(Math.abs(q.pos.z-at.z)<.3,'he stays where he stood');}passes();}
      const spread=Math.max(...met)-Math.min(...met);assert.ok(met.length===8&&spread<.06,`${met}`);assert.deepEqual(w.kiteRoute.canopyAt(200),[36,44]);assert.equal(w.kiteRoute.canopyAt(90),undefined);
      console.log('pulse ok',`${spread.toFixed(3)} s apart after 300 m`);
    }finally{w.dispose();}
    const {validKiteRoute}=await server.ssrLoadModule('/src/kiteRoute.ts'),bad=o=>validKiteRoute({...course.kiteRoute,...o});
    assert.ok(bad({pulse:[3.2,0]}));for(const pulse of [[3.2],[0,0],[3.2,4],[3.2,-1],'x'])assert.equal(bad({pulse}),false);assert.equal(validKiteRoute({path:course.kiteRoute.path,release:134,pulse:[3.2,0]}),false);
  }
  if(wants('whole')){
    // With no pickup nothing has changed: under tow from the start, waiting for a press, and no board after the release.
    const {pickup:_,...route}=course.kiteRoute,own=new THREE.Scene(),w=new Level(own,{id:'kite-whole',name:'Whole',data:{...course,spawn:[0,TOP+.1,-61],kiteRoute:route}}),q=new Player(own);
    try{own.updateMatrixWorld(true);q.respawn(w,true);q.lives=9;q.kiteMotion.reset(17);assert.ok(!w.kiteRoute.handed&&q.kiteTowing&&!away(q));const at=q.pos.clone();for(let i=0;i<40;i++)tick({moveX:.3},q,w);assert.ok(q.pos.distanceTo(at)<.3);
      tick({spinPressed:true},q,w);let i=0;for(;i<900&&!q.kiteReleased;i++)tick({moveX:q.kiteFlying?0:-w.kiteRoute.project(q.pos.x,q.pos.z,q.kiteRouteDistance).lateral*.5},q,w);
      for(i=0;i<120;i++)tick({moveY:1,jumpHeld:i>40},q,w);assert.ok(q.kiteReleased&&!q.freeSkate&&!away(q)&&q.kiteRouteDistance>134&&q.boardMountBlocked);
    }finally{w.dispose();}
    console.log('whole ok');
  }
},{levelEntry:{id:'kite-pickup',name:course.name,data:course}});

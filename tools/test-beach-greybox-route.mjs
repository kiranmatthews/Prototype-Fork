// Beach Street (Grey Box): the turning, flying, two-part course in the real player and level code.
// Usage: node tools/test-beach-greybox-route.mjs [group ...]   (groups run separately, so in parallel)
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {withSkateRuntime,makeInput} from './jungle-cup-harness.mjs';
const data=JSON.parse(await readFile(new URL('../src/levels/beach-street-greybox.json',import.meta.url),'utf8'));
const groups=process.argv.slice(2),wants=g=>!groups.length||groups.includes(g);
await withSkateRuntime(async({THREE,server,level:l,player:p,CONST})=>{
  p.competitionMode=false;p.endlessDeaths=false;
  const {validKiteRoute}=await server.ssrLoadModule('/src/kiteRoute.ts');
  const r=l.kiteRoute;assert.ok(r,'the level builds with its route');
  const tick=(o={})=>{const i=makeInput(o);p.step(CONST.fixedStep,i,l);l.update(CONST.fixedStep);return i;};
  const lat=()=>r.project(p.pos.x,p.pos.z,p.kiteRouteDistance).lateral;
  const place=(d,side=0,up=.2)=>{const f=r.sample(d);l.reset(true);l.currentSpawn.set(f.x-f.fz*side,f.y+up,f.z+f.fx*side);p.lives=9;p.respawn(l,false);p.kiteMotion.reset(17);};
  const start=()=>tick({spinPressed:true});
  const hold=target=>Math.max(-1,Math.min(1,((target-lat())*5-p.kiteMotion.wind*1.9)/9));
  if(wants('data')){
    assert.ok(r.length>=1.5*3020,`one and a half times the old street: ${r.length}`);
    assert.ok(data.components.filter(c=>c.t==='gate').length===1&&data.components.filter(c=>c.t==='crystal').length===1);
    const {parseCustomLevelJson}=await server.ssrLoadModule('/src/level.ts');
    const kept=parseCustomLevelJson(JSON.stringify(data));assert.ok(kept,'the editor accepts the file');
    assert.deepEqual(kept.kiteRoute,data.kiteRoute);assert.ok(kept.components.length>=data.components.length);
    const bad=change=>{const c=structuredClone(data.kiteRoute);change(c);return validKiteRoute(c);};
    assert.ok(validKiteRoute(data.kiteRoute));
    assert.equal(bad(c=>{c.path[3]=[0,NaN,0];}),false);assert.equal(bad(c=>{c.release=1e9;}),false);
    assert.equal(bad(c=>{c.setPieces[0].asset='../x.glb';}),false);assert.equal(bad(c=>{c.extra=1;}),false);
    for(const s of data.kiteRoute.setPieces){
      const own=data.components.filter(c=>c.grp===s.grp);assert.ok(own.length,s.id);
      assert.ok(own.every(c=>c.t==='mesh'&&c.solid===false),`${s.id} is picture only`);
    }
    // finished behind a restart, waiting ahead of it
    place(1400);const at=id=>l.kiteSetPieces.pieces.find(q=>q.data.id===id);
    assert.ok(at('scaffold ramp').age>100);assert.ok(at('big wheel').age<0);
    console.log('data ok',Math.round(r.length));
  }
  if(wants('checkpoints')){
    for(const cp of l.checkpoints){
      p.respawn(l,true);l.currentSpawn.copy(cp.spawnPos);p.lives=9;p.respawn(l,false);p.kiteMotion.reset(17);
      const d=p.kiteRouteDistance,foot=d>=data.kiteRoute.release;
      for(let i=0;i<40;i++)tick();
      assert.ok(p.grounded&&p.state==='ride',`checkpoint ${d.toFixed(0)} is supported`);
      assert.equal(p.kiteReleased,foot,`checkpoint ${d.toFixed(0)} resumes ${foot?'on foot':'on the kite'}`);
      if(!foot){start();for(let i=0;i<75;i++)tick({moveX:hold(0)});assert.notEqual(p.state,'dead',`checkpoint ${d.toFixed(0)} leaves time to react`);assert.ok(p.kiteRouteDistance>d+8);}
    }
    console.log('checkpoints ok',l.checkpoints.length);
  }
  if(wants('sand')){
    for(const d of [642,3660]){
      place(d,4);start();let onSand=0,i=0;
      for(;i<400&&p.state!=='dead';i++){tick({moveX:1});if(l&&p.groundHit?.beachSand)onSand++;}
      assert.equal(p.state,'dead','staying on the beach wipes out');assert.equal(p.kiteDrama.fatalKind,'sand');assert.ok(onSand>40&&onSand<70,`${onSand}`);
      for(i=0;i<400&&p.state==='dead';i++)tick();assert.equal(p.state,'ride','and comes back');
      place(d,4);start();let touched=0,back=false;
      for(i=0;i<220;i++){if(p.groundHit?.beachSand)touched++;if(touched>8)back=true;tick({moveX:back?hold(2):1});}
      assert.ok(touched>8);assert.notEqual(p.state,'dead','steering straight back to the road saves it');assert.ok(!p.groundHit?.beachSand);
    }
    console.log('sand ok');
  }
  if(wants('flight')){
    const [a]=data.kiteRoute.flights[0].at;
    for(const side of [-1,1]){
      place(a-20);start();let reach=0,jump=0,last=null;
      for(let i=0;i<220&&p.state!=='dead';i++){tick({moveX:p.kiteFlying?side:hold(0)});
        if(p.kiteFlying){reach=Math.max(reach,lat()*side);if(last)jump=Math.max(jump,p.pos.distanceTo(last));last=p.pos.clone();}}
      assert.ok(reach>5.5&&reach<9.5,`swing reach ${reach}`);assert.ok(jump<.8,`no steps in the swing ${jump}`);
    }
    place(a-20);start();let low=0,high=0;
    for(let i=0;i<200;i++){const up=i>110;tick({moveX:p.kiteFlying?0:hold(0),jumpHeld:up,jumpPressed:i===111});if(p.kiteFlying){const h=p.pos.y-r.sample(p.kiteRouteDistance).y;if(up)high=Math.max(high,h);else low=Math.max(low,h);}}
    assert.ok(high>2.6,`Jump lifts him ${high}`);
    console.log('flight ok');
  }
  if(wants('dismount')){
    place(data.kiteRoute.release-70);start();let aloft=false;
    for(let i=0;i<900&&!(p.kiteReleased&&p.grounded);i++){tick({moveX:p.kiteReleased?0:hold(0),moveY:p.kiteReleased?1:0});if(p.kiteReleased&&!p.grounded)aloft=true;assert.notEqual(p.state,'dead');}
    assert.ok(aloft&&p.kiteReleased&&p.grounded&&!p.freeSkate,'he lets go in the air and lands on his feet');
    // walk: gate finishes the run on foot
    const gate=data.components.find(c=>c.t==='gate').p;
    l.currentSpawn.set(gate[0],gate[1]+.2,gate[2]+8);p.respawn(l,false);assert.ok(p.kiteReleased);
    for(let i=0;i<900&&p.state!=='finished';i++)tick({moveY:1,jumpPressed:i%60===20,jumpHeld:i%60>=20&&i%60<26,jumpReleased:i%60===26});
    assert.equal(p.state,'finished');
    // the bonus stone is an ordinary one here
    const b=data.components.find(c=>c.t==='bonusplatform').p;
    p.respawn(l,true);l.currentSpawn.set(b[0],b[1]+.2,b[2]+6);p.respawn(l,false);
    let entered=false;
    for(let i=0;i<360&&!entered;i++){
      const jump={jumpPressed:i===24,jumpHeld:i>=24&&i<34,jumpReleased:i===34};tick({moveY:1,...jump});
      if(process.env.DEBUG&&i%20===0)console.log(i,p.state,p.grounded,p.pos.toArray(),p.speed,p.kiteReleased,p.kiteTowing);
      entered=l.consumeBonusLanding(p.pos,{enabled:true,grounded:p.grounded,jump:jump.jumpPressed||jump.jumpReleased,rising:p.vVel>.2});
    }
    assert.ok(entered,'a jump onto the stone opens the bonus');console.log('dismount ok');
  }
  if(wants('leftwall')){
    // pressing into the fronts on his left scrapes him along them: there is no slot to drop into
    for(const d of[1140,1160,1180,1212,1410,1560,1620,1790,1880,1960]){
      const q=l.kiteRoute.sample(d);l.currentSpawn.set(q.x,q.y+.2,q.z);p.lives=99;p.respawn(l,false);p.kiteMotion.reset(17);
      for(let i=0;i<100&&p.state!=='dead';i++)tick({spinPressed:i===1,moveX:-.35});
      assert.notEqual(p.kiteDrama.fatalKind,'fall',`fell beside the fronts from ${d}`);
    }
    console.log('leftwall ok');
  }
  if(wants('crystal')){
    const steps=data.components.filter(c=>/gondola step|wheel hub perch/.test(c.nm??''));
    const s=steps[0];l.currentSpawn.set(s.p[0]+4.4,14.8,s.p[2]);p.respawn(l,true);l.currentSpawn.set(s.p[0]+4.4,14.8,s.p[2]);p.respawn(l,false);
    let k=0,t=0;
    for(let i=0;i<2400&&!p.hasCrystal;i++){
      const g=steps[Math.min(k,3)],dx=g.p[0]-p.pos.x,dz=g.p[2]-p.pos.z,n=Math.hypot(dx,dz)||1,top=g.p[1]+g.s[1]/2;
      if(p.grounded&&Math.abs(p.pos.y-top)<.3&&k<4&&n<2.4){k++;t=0;continue;}
      t++;const near=n<1;tick({moveX:near?0:dx/n,moveY:near?0:-dz/n,jumpPressed:t===12,jumpHeld:t>=12&&t<30,jumpReleased:t===30});if(t>110)t=0;
      if(p.state==='dead')break;
    }
    assert.ok(p.hasCrystal,`the gondolas climb to the crystal (step ${k}, ${p.pos.toArray()})`);
    console.log('crystal ok');
  }
},{levelEntry:{id:'beach-street-greybox',name:data.name,data}});

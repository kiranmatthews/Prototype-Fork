// node tools/enemies/check-bowling.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const enemy=(x,z,foe='grunt')=>({t:'enemy',p:[x,0,z],foe,range:0,speed:0});
const crate=(x,z,kind='wood')=>({t:'crate',p:[x,0,z],kind});
const data={v:1,name:'Spin follow-up',spawn:[-10,.1,6],killY:-12,crateLayoutRevision:1,components:[
  {t:'platform',p:[8,-.5,-16],s:[56,1,56]},
  enemy(0,0),enemy(2.5,0),enemy(4,0),
  enemy(0,-8,'turtle'),enemy(5,-8),
  crate(2,-8),crate(3.3,-8),crate(7.3,-8),crate(10,-8,'tnt'),
  enemy(0,-16),crate(2,-16,'metal'),crate(3.3,-16,'nitro'),
  enemy(0,-24),enemy(3,-24,'guard'),enemy(5,-24),
  enemy(0,-32),enemy(9.51,-32,'striker'),
  {t:'gate',p:[-10,0,-40]},
]};
const vitePlugins=[{name:'no-hmr',config:()=>({publicDir:false,server:{hmr:false,ws:false},optimizeDeps:{noDiscovery:true}})}];
await withSkateRuntime(async ({THREE:T,level,player,CONST,step,server})=>{
  const dt=CONST.fixedStep,velocity=new T.Vector3(42,10,0);
  const [actor,near,far,spring,behindWood,steelLane,guardLane,guard,behindGuard,longLane,last]=level.enemies;
  const [wood,second,third,tnt,steel,nitro]=level.crates;
  const {stepFlungEnemy}=await server.ssrLoadModule('/src/enemies/bowling.ts');
  const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
  const barrier=(x,z)=>new T.Box3(new T.Vector3(x,0,z-2),new T.Vector3(x+.1,4,z+2));
  function reset(hard=true){
    player.respawn(level,hard);
    level.playerPos.copy(player.pos);
    for(const e of level.enemies){
      assert.ok(e.alive&&e.group.visible&&!e.mind.bowling&&e.flungT===undefined&&!e.flungVel);
      assert.ok(e.group.position.equals(e.homePosition));
    }
    assert.equal(level.consumeBowlingHits(),0);
    assert.deepEqual(level.consumeBlastBroken(),[]);
  }
  function launch(e){
    assert.ok(level.killEnemy(e,velocity,{}));
    if(e===spring)level.flingTurtleShell(e,velocity);
    assert.ok(e.mind.bowling&&e.flungT===0&&!e.alive);
  }
  function tick(count=1){
    for(let i=0;i<count;i++)level.update(dt);
  }

  // The second tick reaches x=1.40. Padding starts at 1.39. A line which
  // ends at that first contact misses the solid wall at 1.75..1.85.
  for(const cover of ['none','behind','wall','mesh']){
    reset();
    if(cover==='wall')level.walls.push(barrier(1.75,0));
    if(cover==='behind')level.walls.push(barrier(3.2,0));
    let surface;
    if(cover==='mesh'){
      const mesh=new T.Mesh(new T.BoxGeometry(.1,4,4));
      mesh.position.set(1.8,2,0);
      surface=level.worldSolids.add(mesh);
    }
    player.pos.set(-1,0,0);
    player.prevPos.copy(player.pos);
    step(makeInput({spinPressed:true,spinHeld:true}));
    close(actor.group.position.x,.7);
    const stopped=cover==='wall'||cover==='mesh';
    tick();close(actor.group.position.x,1.4);
    assert.equal(near.alive,stopped,cover);
    tick(6);
    assert.equal(level.consumeBowlingHits(),stopped?0:1);
    assert.equal(level.consumeBowlingHits(),0);
    assert.ok(far.alive&&!actor.mind.bowling);
    if(stopped)assert.ok(!actor.group.visible&&!actor.flungVel&&actor.group.position.x<1.75);
    if(cover==='wall'||cover==='behind')level.walls.pop();
    if(surface){level.worldSolids.remove(surface);surface.mesh.geometry.dispose();surface.mesh.material.dispose();}
  }

  // Shell through two woods, one takedown, then wood and TNT. The wall
  // can intercept the shell after the takedown or after the third wood.
  for(const x of [6.5,9.2,Infinity]){
    reset();
    if(Number.isFinite(x))level.walls.push(barrier(x,-8));
    launch(spring);
    tick(8);
    assert.ok(!behindWood.alive&&!spring.mind.bowling);
    assert.equal(level.consumeBowlingHits(),1);
    tick(12);
    assert.ok(!wood.alive&&!second.alive);
    assert.equal(third.alive,x===6.5);
    assert.equal(tnt.alive,Number.isFinite(x));
    assert.equal(level.explosions.length,Number(!Number.isFinite(x)));
    const rewards=level.consumeBlastBroken();
    assert.equal(rewards.length,x===6.5?2:x===9.2?3:4);
    assert.equal(new Set(rewards).size,rewards.length);
    assert.equal(level.consumeBlastBroken().length,0);
    if(Number.isFinite(x))level.walls.pop();
  }

  reset();launch(steelLane);tick(12);
  assert.ok(steel.alive&&nitro.alive&&!steelLane.group.visible);
  assert.equal(level.explosions.length,0);
  assert.equal(level.consumeBlastBroken().length,0);
  for(const front of [true,false]){
    reset();guard.group.rotation.y=front?-Math.PI/2:Math.PI/2;
    launch(guardLane);tick(8);
    assert.equal(guard.alive,front);
    assert.ok(behindGuard.alive&&!guardLane.mind.bowling);
    assert.equal(level.consumeBowlingHits(),front?0:1);
  }

  // An upright target's near padded face lies exactly at 8.40 m.
  for(const extra of [0,.001]){
    reset();
    longLane.group.position.x-=extra;
    launch(longLane);
    assert.ok(!stepFlungEnemy(level,longLane,0,[]));
    assert.ok(longLane.flungT===0&&longLane.mind.bowling);
    tick(11);assert.ok(last.alive);
    tick();close(longLane.group.position.x+extra,8.4);
    assert.equal(last.alive,!!extra);
    tick(34);
    assert.ok(!longLane.flungVel&&!longLane.group.visible&&longLane.group.position.y>-.1,'floor');
    assert.equal(level.consumeBowlingHits(),extra?0:1);
  }
  // Past the 12th tick, a wall on the other axis still shields TNT.
  // No enemy or crate is close enough for extra sight tests in flight.
  reset();
  longLane.group.position.set(10,0,-18.5);
  level.killEnemy(longLane,new T.Vector3(0,10,42),{});
  const queries=level.worldSolids.diagnostics.queries;
  for(let i=0;i<12;i++)stepFlungEnemy(level,longLane,dt,[]);
  assert.equal(level.worldSolids.diagnostics.queries-queries,12);
  assert.ok(!longLane.mind.bowling&&longLane.flungVel);
  level.walls.push(new T.Box3(new T.Vector3(8,0,-8.8),new T.Vector3(12,4,-8.7)));
  tick(6);
  assert.ok(tnt.alive&&!longLane.flungVel&&!level.explosions.length);
  level.walls.pop();
  reset();level.activateBonusCheckpoint(player.pos,0,0,0);
  launch(actor);tick(2);assert.ok(!near.alive);
  reset(false);tick(3);assert.ok(near.alive);
  console.log('PASS spin follow-up, padded wall and mesh, one takedown, shield facing, shell, wood, TNT, steel, nitro, 8.400/8.401 m, floor and checkpoint');
},{levelEntry:{id:'bowling-test',name:data.name,data},vitePlugins});

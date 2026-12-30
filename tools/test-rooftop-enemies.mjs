// Pig retirement must preserve old levels and the ordinary enemy runtime.
import assert from 'node:assert/strict';
import {withSkateRuntime} from './jungle-cup-harness.mjs';
await withSkateRuntime(async({server,THREE,Level})=>{
 const {normalizeCustomLevelData}=await server.ssrLoadModule('/src/level.ts');
 const ground={t:'platform',p:[0,-.5,0],s:[40,1,40]},ordinary={t:'enemy',p:[-8,0,0],range:3,speed:1};
 const legacy={v:1,name:'Retired pig import',spawn:[0,1,0],killY:-20,components:[ground,ordinary,
  {t:'enemy',p:[0,0,0],range:3,speed:1,foe:'grunt',kookRole:'lookout',alertGroup:1},
  {t:'enemy',p:[8,0,0],range:3,speed:1,foe:'sentry',kookRole:'gunner',alertGroup:1},
  {t:'gate',p:[0,0,-15]}]};
 const normalized=normalizeCustomLevelData(legacy);
 assert.ok(normalized,'Old saves remain importable');
 assert.equal(normalized.components.filter(c=>c.t==='enemy').length,1,'Only retired actors are removed');
 assert.deepEqual(normalized.components.find(c=>c.t==='platform'),ground);
 assert.deepEqual(normalized.components.find(c=>c.t==='enemy'),ordinary);
 assert.equal(legacy.components.length,5,'Import leaves caller data unchanged');
 const level=new Level(new THREE.Scene(),{id:'pig-retirement',name:legacy.name,data:legacy});
 try{
  assert.equal(level.enemies.length,1,'Direct fixtures also cannot revive deleted actors');
  level.playerPos.set(1000,0,1000);
  const enemy=level.enemies[0],start=enemy.group.position.x;
  for(let frame=0;frame<60;frame++)level.update(1/60);
  assert.ok(enemy.group.position.x!==start,'Ordinary patrol still moves');
  level.reset(true);assert.equal(level.enemies.length,1);assert.ok(enemy.alive);
 }finally{level.dispose();}
 console.log('PASS old enemy imports retain the level, ordinary patrols and resets');
});

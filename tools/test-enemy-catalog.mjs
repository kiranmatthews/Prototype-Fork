import assert from 'node:assert/strict';
export async function checkCatalog({server,ENEMY_KINDS,ENEMY_ROSTER,data}){
  const {normalizeCustomLevelData}=await server.ssrLoadModule('/src/level.ts');
  const {ENEMY_LAB_LEVEL:lab,LAB_APPROACHES}=await server.ssrLoadModule('/src/levels/enemy-lab.ts');
  assert.ok(normalizeCustomLevelData(lab));
  assert.equal(lab.components.filter(c=>c.t==='checkpoint').length,20);
  assert.equal(lab.components.filter(c=>c.t==='gate').length,1);
  assert.ok(!lab.components.some(c=>c.t==='crystal'));
  const kinds=new Set(ENEMY_KINDS);
  assert.equal(LAB_APPROACHES.length,kinds.size+4);
  assert.deepEqual(new Set(LAB_APPROACHES.map(a=>a.kind)),new Set([...kinds,'patrolGroup','sentry360','laser360','grindosaurus']));
  assert.equal(new Set(LAB_APPROACHES.map(a=>a.name)).size,LAB_APPROACHES.length);
  assert.deepEqual(new Set(Object.keys(ENEMY_ROSTER)),kinds);
  assert.deepEqual(new Set(lab.components.filter(c=>c.t==='enemy').map(c=>c.foe)),kinds);
  const {labRoleId}=await server.ssrLoadModule('/src/enemies/types.ts');
  const ids=LAB_APPROACHES.map(a=>labRoleId(a.kind));
  assert.equal(new Set(ids).size,ids.length);
  assert.equal(labRoleId('antiAir'),42);
  assert.equal(labRoleId('grindosaurus'),63);
  assert.ok(!ids.some(id=>[0,10,11,20,23,33,38,39].includes(id)),'retired replay numbers stay empty');
  const old=['charger','hopper','pouncer','floater','diver','shade','keeper','burrower','hunter','leaper','ram','clamps','pursuer','heavy'];
  const migrated=normalizeCustomLevelData({...data,components:[...data.components,
    ...old.map(foe=>({t:'enemy',foe,p:[0,0,0]})),{t:'angryball',p:[0,0,0]},
    {t:'enemy',foe:'grunt',tex:'tribal-weave',p:[2,0,0]},{t:'enemy',foe:'moa',p:[4,0,0]},
  ]});
  assert.ok(migrated,'retired saves import cleanly');
  assert.deepEqual(migrated.components.filter(c=>c.t!=='clock').map(c=>c.foe??c.t),['platform','gate','grunt','striker']);
  assert.equal(migrated.components[2].tex,undefined);
  for(const windup of [.1,-2,6]){
    assert.equal(normalizeCustomLevelData({...data,components:[...data.components,{t:'enemy',foe:'guard',p:[0,0,0],windup}]}),null);
  }
  console.log('PASS training coverage, round-trip and save migration');
}

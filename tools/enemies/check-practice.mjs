// node tools/enemies/check-practice.mjs
import assert from 'node:assert/strict';
import { Box3, Vector3 } from 'three';
import { withEnemyModules } from './role-harness.mjs';

await withEnemyModules(async server=>{
  const {practicePlacements,practiceOpponent}=await server.ssrLoadModule('/src/enemies/practice.ts');
  const {practiceReadout}=await server.ssrLoadModule('/src/enemies/labHud.ts');
  const node=p=>({t:'camnode',p}),stop=p=>({t:'checkpoint',p});
  const post=(p,foe='grunt')=>({t:'enemy',p,foe});
  const data={v:1,name:'Overpass',spawn:[0,.05,0],killY:-8,components:[
    ...[[0,0,0],[0,0,-80],[25,6,-80],[25,12,0],[0,12,0],[0,12,-80]].map(node),
    stop([0,0,-18]),stop([24,8,-52]),stop([0,12,-16]),stop([0,12,-35]),
    post([0,0,-47]),{t:'grindosaurus',p:[0,12,-46]},post([0,12,-47]),
    post([0,12,-47],'roadblock'),post([0,12,-47],'sentry'),
    {t:'gate',p:[0,12,-74]},
  ]};
  const original=structuredClone(data),rows=practicePlacements(data);
  assert.deepEqual(data,original,'must not write through to editor data');
  assert.deepEqual(rows.map(r=>r.actor),[0,0,1,2,3]);
  assert.deepEqual(rows.map(r=>r.stop),[1,3,4,2,3],'the upper crossing has its own approaches');
  assert.equal(new Set(rows.map(p=>p.key)).size,rows.length);
  assert.deepEqual(practicePlacements(structuredClone(data)),rows);
  const pending=structuredClone(data);
  pending.components.find(c=>c.foe==='sentry').fireRange=14;
  assert.notEqual(practicePlacements(pending).at(-1).key,rows.at(-1).key);
  const position=new Vector3(0,12,-47);
  const box=new Box3().setFromCenterAndSize(position.clone().setY(13),new Vector3(1,2,1));
  const enemy={kind:'grunt',alive:true,group:{position},homePosition:position.clone(),box};
  const rail={kind:'grindosaurus',alive:true,home:new Vector3(0,12,-46),position};
  const level={enemies:[null,enemy],grindosauri:[rail],checkpoints:Array(4)};
  assert.equal(practiceOpponent(level,rows[1]),rail);
  assert.equal(practiceOpponent(level,rows[2]),enemy);
  assert.equal(practiceOpponent({...level,checkpoints:[]},rows[2]),undefined);
  assert.equal(practiceOpponent({...level,enemies:[null,{...enemy,kind:'turtle'}]},rows[2]),undefined);
  assert.equal(practiceOpponent({...level,enemies:[null,{...enemy,homePosition:new Vector3()}]},rows[2]),undefined);
  assert.match(practiceReadout(enemy,3,12,-43),/5\.0 m away.*2\.0 m above/);
  assert.match(practiceReadout(enemy,3,15,-43),/1\.0 m below/);
  enemy.alive=false;
  assert.equal(practiceReadout(enemy,3,15,-43),'');
  enemy.shell={box};
  assert.match(practiceReadout(enemy,3,15,-43),/1\.0 m below/);
  assert.match(practiceReadout(rail,0,0,0),/Rail/);

  const partial={spawn:[-120,0,0],components:[
    stop([0,0,0]),stop([0,0,-80]),node([0,0,0]),node([0,0,-200]),node([-120,0,-90]),
    {t:'camnode',p:[0,0,-130],cameraView:true,s:[4,1,4]},
    post([-65,0,0]),post([0,0,-49]),post([0,0,-120]),
    {t:'returnportal',p:[0,0,-160],to:[300,0,-160],nm:'Adit'},
    post([330,0,-160]),{t:'gate',p:[-120,0,-90]},
  ]};
  const linked=practicePlacements(partial);
  assert.deepEqual(linked.map(p=>p.stop),[0,1,2,2]);
  assert.ok(linked.every(p=>p.approach>=10));
  assert.equal(linked[3].via,'Adit');
  assert.equal(linked[3].approach,110);
  const bare={spawn:[0,0,0],components:[post([0,0,-10]),{t:'gate',p:[0,0,-16]}]};
  assert.equal(practicePlacements(bare)[0].stop,0);
  assert.deepEqual(practicePlacements({...bare,components:[]}),[]);
  console.log('PASS practice links, partial and stacked routes, return portal, rail indices, edited posts and live height.');
});

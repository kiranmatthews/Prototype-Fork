// node tools/enemies/check-warning-sounds.mjs
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { Vector3 } from 'three';
import { withEnemyModules } from './role-harness.mjs';

globalThis.window={addEventListener(){}};
await withEnemyModules(async server=>{
  const {sfx,FILES}=await server.ssrLoadModule('/src/audio.ts');
  const {updateEnemySounds,prepareEnemySounds,resetEnemySounds}=await server.ssrLoadModule('/src/enemies/sounds.ts');
  const player=new Vector3(),dt=1/60,frequencies=new Set();
  const recorded=[];
  sfx.play=(name,gain,rate)=>recorded.push({name,gain,rate});
  let loaded;
  sfx.prepare=async names=>{loaded=names;};
  for(const [kind,stage,distance] of [
    ['roadblock','block',40],['sideswipe','cut',36],['railRider','rush',32],
    ['dropper','grounded',5],['swoop','dive',35],['antiAir','cut',6],
    ['skimmer','rush',4],['shutters','sealed',8],['intercept','cut',9],
    ['striker','strike',3],['shover','strike',2],['pulse','wave',4],['bounder','vault',6],
    ['sentry','fire',32],['burst','fire',32],['mortar','fire',10],
  ]){
    const warning=({skimmer:'flare',shutters:'brace',striker:'brace',shover:'brace',intercept:'load',
      pulse:'brace',bounder:'gather',sentry:'charge',burst:'charge',mortar:'charge'})[kind]??'lock';
    const position=new Vector3(0,0,distance);
    const e={kind,group:{position},state:warning,stateT:0,alive:true};
    await prepareEnemySounds([e,e]);
    assert.equal(loaded.length,new Set(loaded).size,'duplicate cue');
    for(const sound of loaded){
      assert.ok(FILES[sound]&&existsSync(new URL('../../public/sfx/'+FILES[sound],import.meta.url)),kind+' missing '+sound);
    }
    recorded.length=0;
    updateEnemySounds(e,0,0,player);
    assert.equal(recorded.length,0,'paused');
    for(let i=0;i<15;i++){updateEnemySounds(e,dt,0,player);e.stateT+=dt;}
    assert.equal(recorded.length,1,kind+' must play the warning once');
    const alert=recorded[0];
    assert.ok(alert.gain>.1&&alert.gain<.62,kind+' range '+distance);
    if(distance>23&&warning==='lock'&&kind!=='swoop')frequencies.add(alert.rate);
    e.state=stage;e.stateT=0;position.z=1;
    updateEnemySounds(e,dt,0,player);
    assert.equal(recorded.length,2,kind+' missing action');
    assert.ok(recorded.every(s=>loaded.includes(s.name)),kind+' first use without preload');
    resetEnemySounds(e);position.z=distance;e.state=warning;
    updateEnemySounds(e,dt,0,player);
    assert.equal(recorded.length,3,kind+' retry');
    resetEnemySounds(e);position.z=60;
    updateEnemySounds(e,dt,0,player);
    assert.equal(recorded.length,3,kind+' distant lesson');
  }
  assert.equal(frequencies.size,3,'the three skating cues should be distinguishable');
  console.log('PASS warning and action preload, level distance, repeat suppression, pause and retry.');
});

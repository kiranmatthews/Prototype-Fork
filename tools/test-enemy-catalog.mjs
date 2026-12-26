import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createServer} from 'vite';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const server=await createServer({appType:'custom',logLevel:'silent',cacheDir:join(tmpdir(),`enemy-catalog-test-${process.pid}`),server:{middlewareMode:true}});
try{
 const {ENEMY_KINDS}=await server.ssrLoadModule('/src/enemies/types.ts');
 const {ENEMY_NAMES,ENEMY_ROSTER,enemyThumbnail}=await server.ssrLoadModule('/src/enemies/catalog.ts');
 const models=JSON.parse(await readFile(new URL('../public/enemies/manifest.json',import.meta.url),'utf8'));
 const thumbs=JSON.parse(await readFile(new URL('../public/enemies/icons/manifest.json',import.meta.url),'utf8'));
 assert.deepEqual(Object.keys(ENEMY_NAMES),[...ENEMY_KINDS]);
 assert.deepEqual(models.enemies.map(row=>row.kind),[...ENEMY_KINDS]);
 const installed=new Map();
 assert.deepEqual(thumbs.icons.map(row=>row.kind),[...ENEMY_KINDS]);
 for(const kind of ENEMY_KINDS){
  const model=models.enemies.find(row=>row.kind===kind),thumb=thumbs.icons.find(row=>row.kind===kind);
  const png=await readFile(new URL(`../public/enemies/icons/${thumb.file??kind+'.png'}`,import.meta.url));
  assert.equal(ENEMY_NAMES[kind],model.name);
  assert.ok(ENEMY_ROSTER[kind].counter.length>15);
  assert.ok(model.triangles>0&&model.triangles<=30000,kind+' triangle budget');
  if(model.file){
    assert.equal(model.file,ENEMY_ROSTER[kind].rig+'.glb');
    const bytes=await readFile(new URL('../public/enemies/'+model.file,import.meta.url));
    assert.equal(bytes.length,model.bytes);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),model.sha256,kind+' model digest');
    const gltf=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
    const faces=gltf.meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+gltf.accessors[p.indices??p.attributes.POSITION].count/3,0);
    assert.equal(faces,model.triangles,kind+' measured faces');
    installed.set(model.file,model.bytes);
  }
  if(model.provider==='Original procedural'){
    const source=await readFile(new URL('../'+model.source,import.meta.url));
    assert.equal(createHash('sha256').update(source).digest('hex'),model.sha256,'procedural model changed; regenerate thumbnail');
  }
  if(kind==='carrier'){
    const {CARGO_BOT_FILE}=await server.ssrLoadModule('/src/enemies/carrierVisual.ts');
    assert.equal(model.base.file,CARGO_BOT_FILE);
    const bytes=await readFile(new URL('../public/'+model.base.file,import.meta.url));
    assert.equal(model.base.bytes,bytes.length);
    assert.equal(model.base.sha256,createHash('sha256').update(bytes).digest('hex'));
    installed.set(model.base.file,model.base.bytes);
  }
  assert.ok(enemyThumbnail(kind).endsWith(`/enemies/icons/${thumb.file??kind+'.png'}`));
  assert.equal(png.readUInt32BE(16),256);assert.equal(png.readUInt32BE(20),256);
  assert.equal(thumb.modelSha256,model.sha256,'thumbnail source model changed; regenerate icons');
  assert.equal(thumb.pngSha256,createHash('sha256').update(png).digest('hex'));
 }
 const guardian=thumbs.variants.find(row=>row.kind==='guardian');
 const guardianPng=await readFile(new URL('../public/enemies/icons/guardian.png',import.meta.url));
 assert.ok(enemyThumbnail('grunt',true).endsWith('/enemies/icons/guardian.png'));
 assert.equal(guardian.modelSha256,models.enemies.find(e=>e.file==='tribal-guardian.glb').sha256);
 assert.equal(guardian.pngSha256,createHash('sha256').update(guardianPng).digest('hex'));
 assert.equal(guardianPng.readUInt32BE(16),256);assert.equal(guardianPng.readUInt32BE(20),256);
 for(const [kind,model] of [['grindosaurus','enemies/turtle.glb'],['angryball','moonbone-vault/moonbone-skull.glb']]){
   const thumb=thumbs.variants.find(row=>row.kind===kind);
   const png=await readFile(new URL('../public/enemies/icons/'+kind+'.png',import.meta.url));
   assert.ok(enemyThumbnail(kind).endsWith('/enemies/icons/'+kind+'.png'));
   const bytes=await readFile(new URL('../public/'+model,import.meta.url));
   const gltf=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
   const triangles=gltf.meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+gltf.accessors[p.indices??p.attributes.POSITION].count/3,0);
   assert.ok(triangles>0&&triangles<=30000);
   assert.equal(thumb.modelSha256,createHash('sha256').update(bytes).digest('hex'));
   assert.equal(thumb.pngSha256,createHash('sha256').update(png).digest('hex'));
   assert.equal(png.readUInt32BE(16),256);assert.equal(png.readUInt32BE(20),256);
 }
 assert.equal([...installed.values()].reduce((a,b)=>a+b,0),models.runtimeBytes,'shared geometry counted once');
 console.log(`PASS all ${ENEMY_KINDS.length} roles, the Tribal Guardian, both board foes and their thumbnails match the shipped model manifest.`);
}finally{await server.close();}

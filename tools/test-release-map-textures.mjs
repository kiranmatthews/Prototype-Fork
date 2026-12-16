// The world map's compact texture batch: applied to the release only, exact
// outside the replaced images, and never a reason for a build to fail when a
// landmark model changes after the batch was prepared.
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,rm,copyFile,appendFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseNativeGlb} from './release-native-geometry.mjs';
import {prepareMapTextures} from './release-map-textures.mjs';
import {inspectWebp,textureDigest as hash} from './release-textures.mjs';

const root=fileURLToPath(new URL('..',import.meta.url)),batch=path.join(root,'release-textures/map-compact');
const manifest=JSON.parse(await readFile(path.join(batch,'manifest.json')));
assert.equal(manifest.v,1);assert.ok(manifest.models.length>0);

// The committed batch describes the landmark models as they are now.
const stale=[];
for(const model of manifest.models){
 const source=await readFile(path.join(root,'public',model.file)).catch(()=>null);
 if(!source||hash(source)!==model.sourceSha256)stale.push(model.file);
 for(const image of model.images){
  const limit=manifest.limits[image.role];
  assert.ok(image.width<=limit&&image.height<=limit,`${model.file} image ${image.index} exceeds ${limit}`);
  assert.ok(image.width<=image.sourceWidth&&image.height<=image.sourceHeight,'The batch never enlarges an image');
 }
}
assert.deepEqual(stale,[],'Landmark models changed: run python3 tools/prepare-map-textures.py');

// Apply three models in a scratch release. One changes afterwards, one is removed.
const scratch=await mkdtemp(path.join(tmpdir(),'map-textures-'));
try{
 const chosen=[...manifest.models].sort((a,b)=>a.images.length-b.images.length||a.file.localeCompare(b.file)).filter(m=>m.images.length).slice(0,3);
 assert.equal(chosen.length,3);
 const [kept,changed,removed]=chosen;
 for(const dir of ['public/map-landmarks','dist/map-landmarks','release-textures/map-compact/encoded'])await mkdir(path.join(scratch,dir),{recursive:true});
 for(const model of chosen){
  await copyFile(path.join(root,'public',model.file),path.join(scratch,'public',model.file));
  await copyFile(path.join(root,'public',model.file),path.join(scratch,'dist',model.file));
  for(const image of model.images)await copyFile(path.join(batch,'encoded',image.sha256+'.webp'),path.join(scratch,'release-textures/map-compact/encoded',image.sha256+'.webp'));
 }
 await writeFile(path.join(scratch,'release-textures/map-compact/manifest.json'),JSON.stringify({...manifest,models:chosen}));
 await appendFile(path.join(scratch,'public',changed.file),Buffer.alloc(4));
 await rm(path.join(scratch,'public',removed.file));
 const before=await readFile(path.join(scratch,'dist',kept.file));
 const result=await prepareMapTextures({root:scratch,outDir:path.join(scratch,'dist')});
 assert.equal(result.models,1);assert.equal(result.images,kept.images.length);assert.ok(result.savedBytes>0);
 assert.deepEqual(result.skipped,[{file:changed.file,reason:'changed'},{file:removed.file,reason:'removed'}].sort((a,b)=>chosen.findIndex(m=>m.file===a.file)-chosen.findIndex(m=>m.file===b.file)));
 // Skipped models are left exactly as the earlier steps made them.
 for(const model of [changed,removed])assert.ok((await readFile(path.join(scratch,'dist',model.file))).equals(await readFile(path.join(root,'public',model.file))));
 // The compacted model carries exactly the batch's images and is otherwise unchanged.
 const after=await readFile(path.join(scratch,'dist',kept.file)),a=parseNativeGlb(before),b=parseNativeGlb(after);
 assert.ok(after.length<before.length);
 const replaced=new Map(kept.images.map(image=>[image.index,image])),view=(glb,index)=>{const v=glb.doc.bufferViews[index];return glb.binary.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength);};
 for(const [index,image] of b.doc.images.entries()){
  const row=replaced.get(index),data=view(b,image.bufferView);
  if(!row){assert.ok(data.equals(view(a,a.doc.images[index].bufferView)),'An image outside the batch changed');continue;}
  assert.equal(image.mimeType,'image/webp');assert.equal(hash(data),row.sha256);
  assert.deepEqual(inspectWebp(data),{width:row.width,height:row.height,lossless:row.lossless});
 }
 const imageViews=new Set(a.doc.images.map(image=>image.bufferView));
 for(const index of a.doc.bufferViews.keys())if(!imageViews.has(index))assert.ok(view(a,index).equals(view(b,index)),'Geometry or animation bytes changed');
 assert.deepEqual(b.doc.meshes,a.doc.meshes);assert.deepEqual(b.doc.accessors,a.doc.accessors);assert.deepEqual(b.doc.materials,a.doc.materials);assert.deepEqual(b.doc.nodes,a.doc.nodes);
 const evidence=JSON.parse(await readFile(path.join(scratch,'dist/provenance/map-textures.json')));
 assert.equal(evidence.models.length,1);assert.equal(evidence.models[0].sha256,hash(after));assert.equal(evidence.skipped.length,2);
}finally{await rm(scratch,{recursive:true,force:true});}
const images=manifest.models.reduce((n,m)=>n+m.images.length,0);
console.log(`PASS world map texture batch: ${images} images in ${manifest.models.length} current landmark models; changed and removed models keep their earlier images; geometry untouched.`);

// Apply the world map's compact texture batch (tools/prepare-map-textures.py)
// to the generated release only. The map shows every landmark at once, each at
// a few hundred pixels, so its images are sized for that view. Runs after the
// reviewed batches and before sharing and geometry packing. No image codecs.
import assert from 'node:assert/strict';
import {readFile,writeFile,realpath,lstat,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {parseNativeGlb} from './release-native-geometry.mjs';
import {inspectWebp,textureDigest as hash} from './release-textures.mjs';
import {replaceEmbeddedImages} from './release-top40-textures.mjs';

const safeFile=file=>typeof file==='string'&&file.split('/').every(part=>/^[a-zA-Z0-9_.-]+$/.test(part)&&part!=='.'&&part!=='..');
async function regular(root,file){
 assert.ok(safeFile(file),'Invalid image/model path');
 const target=path.join(root,file),stat=await lstat(target);
 assert.ok(stat.isFile()&&!stat.isSymbolicLink()&&(await realpath(target)).startsWith(root+path.sep),'Expected contained regular file');
 return readFile(target);
}

/** A model whose authoring file changed since the batch was prepared keeps the
 * images the earlier steps gave it: larger, never wrong. The summary names it
 * so the batch can be prepared again. */
export async function prepareMapTextures({root,outDir}){
 const source=await realpath(path.join(root,'public')),output=await realpath(outDir),batch=await realpath(path.join(root,'release-textures/map-compact'));
 assert.ok(source!==output&&!output.startsWith(source+path.sep)&&!source.startsWith(output+path.sep),'Output overlaps authoring models');
 const manifest=JSON.parse(await regular(batch,'manifest.json'));
 assert.equal(manifest.v,1);assert.ok(Array.isArray(manifest.models));
 const models=[],skipped=[];
 for(const model of manifest.models){
  assert.ok(safeFile(model.file)&&model.file.startsWith('map-landmarks/')&&model.file.endsWith('.glb'),'Invalid map model path');
  let original;
  try{original=await regular(source,model.file);}catch(error){if(error.code!=='ENOENT')throw error;skipped.push({file:model.file,reason:'removed'});continue;}
  if(hash(original)!==model.sourceSha256){skipped.push({file:model.file,reason:'changed'});continue;}
  const before=await regular(output,model.file),glb=parseNativeGlb(before),replacements=new Map();
  for(const image of model.images){
   assert.ok(Number.isSafeInteger(image.index)&&glb.doc.images[image.index]&&!replacements.has(image.index),'Invalid image index');
   const limit=manifest.limits[image.role];assert.ok(Number.isSafeInteger(limit)&&image.width<=limit&&image.height<=limit,'Image exceeds its role limit');
   assert.match(image.sha256,/^[a-f0-9]{64}$/);
   const bytes=await regular(batch,'encoded/'+image.sha256+'.webp');assert.equal(hash(bytes),image.sha256);assert.equal(bytes.length,image.bytes);
   assert.deepEqual(inspectWebp(bytes),{width:image.width,height:image.height,lossless:image.lossless});
   replacements.set(image.index,{bytes,mimeType:'image/webp'});
  }
  const packed=replaceEmbeddedImages(before,replacements);
  if(packed.length>=before.length){skipped.push({file:model.file,reason:'no saving'});continue;}
  await writeFile(path.join(output,model.file),packed);
  models.push({file:model.file,sourceBytes:before.length,bytes:packed.length,sha256:hash(packed),images:replacements.size});
 }
 const evidence=Buffer.from(JSON.stringify({v:1,scope:manifest.scope,limits:manifest.limits,resampling:manifest.resampling,encoding:manifest.encoding,models,skipped})+'\n');
 await mkdir(path.join(output,'provenance'),{recursive:true});
 await writeFile(path.join(output,'provenance/map-textures.json'),evidence);
 return{models:models.length,images:models.reduce((n,m)=>n+m.images,0),savedBytes:models.reduce((n,m)=>n+m.sourceBytes-m.bytes,0)-evidence.length,skipped};
}

// Optional authoring output. Keep the viewer and captures out of the hosted build.
// Read the exact GLBs imported by Blender, including its validated joint ordering.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Vector3 } from 'three';
import { pose, bindNodes } from './pose.mjs';

const file = name => fileURLToPath(new URL(name, import.meta.url));
const read = async path => JSON.parse(await readFile(path,'utf8'));
const encode = bytes => gzipSync(bytes,{level:8}).toString('base64');

// A change of bind matrices, transforms or joint order should fail at export,
// before an artist sees a different animation in the browser and in Blender.
async function verify(bytes, take, data) {
  assert.equal(bytes.toString('utf8',0,4),'glTF');
  const header = JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
  assert.equal(header.buffers.length,1);
  assert.ok(!header.buffers[0].uri && !header.images && !header.extensionsUsed);
  const {scene} = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
  const nodes = bindNodes(scene,take.names);
  const skin = scene.getObjectByName('Proxy');
  const p=new Vector3(),expect=new Vector3();
  let peak=0, samples=0;
  for (const [frame,points] of take.probes) {
    pose(nodes,data,frame);
    scene.updateMatrixWorld(true);
    for (const [index,x,y,z] of points) {
      skin.getVertexPosition(index,p);
      skin.localToWorld(p);
      peak=Math.max(peak,expect.set(x,y,z).distanceTo(p));
      samples++;
    }
  }
  assert.ok(samples && peak<.00008,take.kind+' vertex mismatch '+peak+' m');
  return {peak,samples};
}

export async function writeViewer(takes,output) {
  // esbuild ships with the project's Vite. Build a standalone script with
  // the local copy of Three.js. Opening a file URL needs no server or CDN.
  const require = createRequire(import.meta.resolve('vite'));
  const {build} = require('esbuild');
  const {outputFiles} = await build({entryPoints:[file('viewer.mjs')],bundle:true,format:'iife',
    write:false,minify:true,legalComments:'inline',target:'es2022'});
  const template=await readFile(file('page.template'),'utf8');
  const license=await readFile(new URL('../LICENSE',import.meta.resolve('three')),'utf8');
  const {rigs}=await read(join(output,'rigs.json'));
  const index=[];
  let probes=0, maximum=0;
  for (const r of rigs) {
    const k=r.kind;
    assert.match(k,/^[a-zA-Z0-9]+$/);
    assert.equal(r.file,k+'-bind.glb');
    const raw=await readFile(join(takes,r.file));
    const t=await read(join(takes,k+'.json'));
    assert.equal(t.kind,k);
    assert.deepEqual(t.names,[k,'Bearing',...r.joints.map(j=>j.name)]);
    const data=new Float32Array((t.frames.length+1)*t.names.length*10);
    for (const [i,frame] of [t.bind,...t.frames].entries()) {
      assert.equal(frame.length,t.names.length);
      for (const [j,transform] of frame.entries()) {
        assert.equal(transform.length,10);
        data.set(transform,(i*t.names.length+j)*10);
      }
    }
    assert.ok(data.every(Number.isFinite));
    const {samples,peak}=await verify(raw,t,data);
    probes+=samples; maximum=Math.max(peak,maximum);
    index.push({kind:k,name:r.name,rig:r.rig,reach:r.reach,triangles:r.triangles,counter:r.counter,
      names:t.names,last:t.frames.length,marks:[[0,'Bind'],...t.state],glb:encode(raw),take:encode(data)});
  }
  const source='/*\n'+license+'\n*/\n'+outputFiles[0].text;
  const html=template.replace('__RECORDS__',()=>JSON.stringify(index).replaceAll('<','\\u003c'))
    .replace('__ENGINE__',()=>source.replace(/<\/script/ig,'<\\/script'));
  await writeFile(join(output,'Motion viewer.html'),html,{flag:'wx'});
  console.log('PASS offline viewer',index.length,'motion studies,',probes,'vertex samples, max error',maximum,'m');
}

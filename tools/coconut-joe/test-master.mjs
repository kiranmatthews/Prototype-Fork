// Optional integration test. Needs Blender 4.3 and the authoring checkout.
// Sample every frame with JOE_FRAME_STEP=1. The transfer files always
// include the complete motion, including the final resting pose.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Texture } from 'three';
import { createServer } from 'vite';

const directory = mkdtempSync(join(tmpdir(),'joe-transfer-'));
const asset = name => join(directory,name);
const loadJson = name => JSON.parse(readFileSync(asset(name),'utf8'));
const save = (name, value) => writeFileSync(asset(name),JSON.stringify(value));
const server = await createServer({
  appType:'custom', configFile:false, logLevel:'silent',
  optimizeDeps:{noDiscovery:true}, server:{middlewareMode:true,watch:null},
});
try {
  const { CoconutJoe, CONTROLS, poses } = await server.ssrLoadModule('/src/character/coconutJoe/index.ts');
  const { TAKES, performJoe } = await server.ssrLoadModule('/src/character/coconutJoe/performance.ts');
  const { readTake } = await server.ssrLoadModule('/src/coconutJoeLab/transfer.ts');
  const joe = new CoconutJoe(new Int8Array(readFileSync('public/characters/coconut-joe/husk.bin')),new Texture());
  const { geometry } = joe.skin;
  const step = Number(process.env.JOE_FRAME_STEP || 37);
  assert.ok(Number.isSafeInteger(step) && step > 0);
  const frames = [], takes = [];
  let start = 1;
  for (const [clip, {duration,label}] of Object.entries(TAKES)) {
    const last = Math.round(duration * 60);
    takes.push({ clip, label, start, end:start+last });
    for (let f=0; f<last; f+=step) frames.push({ clip, f, frame:start+f });
    start += last;
  }
  frames.push({ clip:takes.at(-1).clip, f:takes.at(-1).end-takes.at(-1).start, frame:start });
  const edits = [poses.Listening, poses.Whistle];
  edits.forEach((weights,i)=>save('pose'+i+'.json',{character:'Coconut Joe',version:1,weights}));
  save('plan.json',{ takes, frames, controls:CONTROLS, triangles:joe.triangles });
  // A packed master must work in isolation, with no loose audio or art.
  copyFileSync('art/coconut-joe/Coconut-Joe.blend',asset('Joe.blend'));
  execFileSync(process.env.BLENDER_BIN || 'blender',[
    '-t','2','--factory-startup','--disable-autoexec','-b',asset('Joe.blend'),
    '--python-exit-code','1','-P','tools/coconut-joe/test_master.py','--',directory,
  ],{stdio:'inherit'});
  const imported = {};
  for (const {clip, label} of takes) {
    const take = imported[clip] = readTake(loadJson(clip+'.json'));
    assert.equal(take.label,label);
    assert.equal(take.duration,TAKES[clip].duration);
    assert.equal(!!take.sound,clip==='dialogue' || clip==='challenge');
    if (take.sound) {
      const samples = new Int16Array(await take.sound.arrayBuffer(),44);
      assert.ok(samples.some(x=>Math.abs(x)>1000),'The packed voice track is silent');
    }
  }
  const pos = geometry.attributes.position.array;
  const used = [...new Set(geometry.index.array)].sort((a,b)=>a-b);
  let worst = 0;
  for (const {clip, f, frame} of frames) {
    // Imported GLBs can omit unreferenced vertices at the hair tips.
    const baked = new Float32Array(Uint8Array.from(readFileSync(asset(frame+'.bin'))).buffer);
    assert.ok(baked.length===pos.length || baked.length===used.length*3);
    joe.pivot.position.set(0,0,0);
    performJoe(joe,clip,f/60);
    const position = joe.pivot.position.clone(), rotation = joe.pivot.quaternion.clone();
    for (let i=0; i<baked.length; i+=3) {
      const j = baked.length===pos.length ? i : 3*used[i/3];
      const delta = Math.hypot(pos[j]-baked[i],pos[j+1]-baked[i+1],pos[j+2]-baked[i+2]);
      worst = Math.max(worst,delta);
    }
    assert.ok(worst<.001,'Blender vertex drift on frame '+frame);
    const direct = pos.slice();
    imported[clip].apply(joe,f/60);
    assert.ok(position.distanceTo(joe.pivot.position)<1e-5 && rotation.angleTo(joe.pivot.quaternion)<1e-5);
    for (let i=0; i<pos.length; i++) {
      if (!(Math.abs(direct[i]-pos[i])<.001)) assert.fail('Take changed the face on frame '+frame);
    }
  }
  const keyed = readTake(loadJson('keys.json'));
  edits.forEach((pose,i)=>{
    const result = keyed.apply(joe,i*keyed.duration);
    for (const key of CONTROLS) assert.ok(Math.abs((result[key]??0)-(pose[key]??0))<1e-5,key);
  });
  joe.dispose();
  console.log('Blender ⇄ Face Lab passed',frames.length,'poses, maximum local vertex error',worst);
} finally {
  await server.close();
  rmSync(directory,{recursive:true,force:true});
}

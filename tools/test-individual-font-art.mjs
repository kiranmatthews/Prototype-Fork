import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const root = new URL('../',import.meta.url);
const read = path => readFile(new URL(path,root));
const parse = async path => JSON.parse(await read(path));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const metrics = await parse('src/roo-type/individual-metrics.json');
assert.deepEqual(metrics,await parse('public/fonts/roo-locales/individual.json'));
const core = await parse('public/fonts/roo-counter-v10.json');
assert.equal(metrics.cap,core.capPixels);
assert.deepEqual(metrics.columns,['neutral','left','right']);
assert.deepEqual(metrics.rows,['counter','bonus']);
const reviewed = await parse('art/roo-locale-font/individual/approved.json');
assert.equal(Object.keys(reviewed).length, Object.keys(metrics.glyphs).length);
const records = (await read('art/roo-locale-font/individual/selected-renders.jsonl')).toString().trim().split('\n').map(line=>JSON.parse(line));
const byFile = new Map(records.map(record=>[record.file,record]));
assert.equal(byFile.size,records.length);
assert.equal(new Set(records.map(({source})=>source)).size,records.length,'Each painting must have its own ImageGen result');
assert.equal(records.length,Object.keys(metrics.glyphs).length*6);
function sizeWebP(bytes) {
  assert.equal(bytes.toString('ascii',0,4),'RIFF');
  assert.equal(bytes.toString('ascii',8,12),'WEBP');
  for(let p=12;p+8<bytes.length;){
    const size=bytes.readUInt32LE(p+4);
    if(bytes.toString('ascii',p,p+4)==='VP8L'){
      assert.equal(bytes[p+8],0x2f);
      const bits=bytes.readUInt32LE(p+9);
      return [(bits&16383)+1,((bits>>>14)&16383)+1];
    }
    p+=8+size+(size&1);
  }
  throw Error('Individual painting must have lossless WebP pixels');
}
for(const [key,[file,w,h,left,top,advance,byteCount,digest]] of Object.entries(metrics.glyphs)){
  const [region,char]=key.split('/');
  assert.equal(Array.from(char).length,1);
  const id=region+'-u'+char.codePointAt(0).toString(16).padStart(4,'0');
  assert.ok(file.startsWith('painted-'+id+'-'));
  assert.ok(w>0 && h>0 && advance>0 && Number.isFinite(left+top));
  const review = reviewed[id];
  assert.equal(review?.registration.length, 6, id);
  const selected = [];
  const neutralPixels = byFile.get('gold/neutral/' + id + '.png').size[0];
  for(const palette of ['gold','bonus']) for(const light of metrics.columns){
    const name=palette+'/'+light+'/'+id+'.png',record=byFile.get(name);
    assert.ok(record, name);
    assert.deepEqual([record.character,record.region,record.palette,record.lighting],[char,region,palette,light]);
    const master = await read('art/roo-locale-font/individual/'+name);
    assert.equal(hash(master),record.sha256);
    const size=[master.readUInt32BE(16),master.readUInt32BE(20)];
    assert.deepEqual(size,record.size);
    assert.equal(size[0],size[1],'Square source canvas '+name);
    assert.ok(size[0]>=1254,'Native source resolution '+name);
    const registration = review.registration[selected.length];
    assert.ok(registration.overlap >= .92 && registration.overlap <= 1, name);
    assert.ok(registration.edge99 >= 0 && registration.edge99 <= .014*neutralPixels+.01, name);
    selected.push(record.sha256);
  }
  assert.deepEqual(selected, review.sources, 'Reviewed originals for '+id);
  for(const cap of [128,256,512]){
    const name=cap===512?file:file.replace('.webp','-cap'+cap+'.webp');
    const texture=await read('art/roo-locale-font/runtime/'+name);
    if(cap===512){assert.equal(texture.length,byteCount);assert.equal(hash(texture),digest);}
    const [width,height]=sizeWebP(texture);
    assert.equal(width%3,0);assert.equal(height%2,0);
    assert.ok(Math.abs(width/3-2*metrics.gutter-w*cap/512)<=.5);
    assert.ok(Math.abs(height/2-2*metrics.gutter-h*cap/512)<=.5);
  }
}
for(const [word, entry] of Object.entries(metrics.loadingWords ?? {})){
  const bytes=await read('art/roo-locale-font/runtime/'+entry.file);
  assert.equal(bytes.length,entry.bytes);
  assert.equal(hash(bytes),entry.sha256);
  assert.deepEqual(sizeWebP(bytes),[entry.width,entry.height]);
  assert.equal(Array.from(word).length,entry.rects.length);
  for(const [x,y,w,h] of entry.rects) assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=entry.width&&y+h<=entry.height,word);
}
console.log('PASS',Object.keys(metrics.glyphs).length,'individual glyphs,',records.length,'distinct native ImageGen paintings and three lossless display resolutions');

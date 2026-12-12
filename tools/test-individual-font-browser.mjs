import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL(process.argv[2] || 'http://127.0.0.1:5675/');
const library = JSON.parse(await readFile(new URL('../src/roo-type/individual-metrics.json', import.meta.url)));
assert.deepEqual(library, JSON.parse(await readFile(new URL('../public/fonts/roo-locales/individual.json', import.meta.url))));
const examples = Object.keys(library.glyphs).filter(key => ['É','か','简','語','の','骨','直','返','肩','読','载','シ','ツ','ッ','ソ','ン','？','！','，','／','³','½','は','決','新','戏','フ','ブ','プ','・','·','：','⏱','ペ','同','品','夢'].includes(key.split('/')[1]));
const menuForms = [
  {char: 'フ', language: 'ja', parts: 1},
  {char: 'ブ', language: 'ja', parts: 3},
  {char: 'プ', language: 'ja', counters: 1},
  {char: 'ペ', language: 'ja', counters: 1},
  {char: 'び', language: 'ja', dakuten: 2},
  {char: 'ず', language: 'ja', dakuten: 2},
  {char: 'だ', language: 'ja', dakuten: 2},
  {char: '同', language: 'ja', parts: 3, counters: 1},
  {char: '品', language: 'ja', counters: 3},
  {char: '品', language: 'zh-Hans', counters: 3},
].filter(form => library.glyphs['jp/' + form.char]);

async function readMenuForms(forms) {
  const side = 96;
  const samples = [];
  for (const size of [32, 48]) {
    for (const {char, language} of forms) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = side;
      const ctx = canvas.getContext('2d', {willReadFrequently: true});
      const options = {size, language, palette: 'counter', lightPosition: 0, align: 'center'};
      const deadline = performance.now() + 60000;
      while (!window.rooTypeLab.painter.draw(ctx, char, side / 2, side / 2, options)) {
        if (performance.now() > deadline) throw Error('Painting did not load for ' + char);
        await new Promise(requestAnimationFrame);
      }
      const pixels = ctx.getImageData(0, 0, side, side).data;
      const ink = Uint8Array.from({length: side * side}, (_, i) => pixels[4 * i + 3] >= 112);
      const seen = new Uint8Array(ink.length);
      const parts = [];
      const counters = [];
      for (let start = 0; start < ink.length; start++) {
        if (seen[start]) continue;
        const queue = [start];
        seen[start] = 1;
        let touchesEdge = false;
        for (let i = 0; i < queue.length; i++) {
          const pos = queue[i], x = pos % side, y = Math.floor(pos / side);
          if (!x || !y || x === side - 1 || y === side - 1) touchesEdge = true;
          for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            const nx = x + dx, ny = y + dy, next = ny * side + nx;
            if (nx < 0 || nx >= side || ny < 0 || ny >= side) continue;
            if (seen[next] || ink[next] !== ink[start]) continue;
            seen[next] = 1;
            queue.push(next);
          }
        }
        if (ink[start] && queue.length >= 3) {
          const xs = queue.map(pixel => pixel % side);
          const ys = queue.map(pixel => Math.floor(pixel / side));
          parts.push({area: queue.length, left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys)});
        } else if (!ink[start] && !touchesEdge && queue.length >= 3) {
          counters.push(queue.length);
        }
      }
      const left = Math.min(...parts.map(part => part.left)), top = Math.min(...parts.map(part => part.top));
      const width = Math.max(...parts.map(part => part.right)) - left + 1;
      const height = Math.max(...parts.map(part => part.bottom)) - top + 1;
      const dakuten = parts.filter(part => {
        const cx = (part.left + part.right) / 2, cy = (part.top + part.bottom) / 2;
        return cx >= left + width * .54 && cy <= top + height * .32 &&
          part.right - part.left + 1 <= width * .32 && part.bottom - part.top + 1 <= height * .35;
      }).length;
      samples.push({char, language, size, parts: parts.map(part => part.area), counters, dakuten});
    }
  }
  return samples;
}

const browser = await chromium.launch({channel:'chrome',headless:true});
try {
  for(const [dpr, cap] of [[1,128],[2,256],[3,512]]) {
    const page = await browser.newPage({viewport:{width:1400,height:900},deviceScaleFactor:dpr,reducedMotion:'reduce'});
    const errors = [], responses = new Map();
    let transientRequests = 0;
    if (dpr === 1 && library.glyphs['common/É']) {
      const file = library.glyphs['common/É'][0].replace('.webp', '-cap128.webp');
      await page.route('**/' + file, route => ++transientRequests === 1
        ? route.fulfill({status:200, contentType:'image/webp', headers:{'Access-Control-Allow-Origin':'*'}, body:'interrupted image body'})
        : route.continue());
    }
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type()==='error') errors.push(msg.text()); });
    page.on('response', res => { const file = new URL(res.url()).pathname.split('/').pop(); if(file.startsWith('painted-')) responses.set(file,res); });
    await page.goto(new URL('roo-type-lab.html',base).href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.rooTypeLab?.ready,null,{timeout:90000});
    if (dpr === 1) {
      const samples = await page.evaluate(readMenuForms, menuForms);
      for (const sample of samples) {
        const form = menuForms.find(form => form.char === sample.char && form.language === sample.language);
        if (form.parts !== undefined) assert.equal(sample.parts.length, form.parts, JSON.stringify(sample));
        if (form.counters !== undefined) assert.equal(sample.counters.length, form.counters, JSON.stringify(sample));
        if (form.dakuten !== undefined) assert.equal(sample.dakuten, form.dakuten, JSON.stringify(sample));
      }
      console.log('PASS painted kana marks and open character counters at menu size', samples);
    }
    const stats = await page.evaluate(async examples => {
      const painter = window.rooTypeLab.painter;
      const read = async (char, language, palette, lightPosition) => {
        const canvas=document.createElement('canvas');canvas.width=320;canvas.height=320;
        const ctx=canvas.getContext('2d',{willReadFrequently:true});
        const deadline=performance.now()+60000;
        while(!painter.draw(ctx,char,160,160,{size:170,language,palette,lightPosition,align:'center'})){
          if(performance.now()>deadline) throw Error('Painting did not load for '+char);
          await new Promise(requestAnimationFrame);
        }
        return ctx.getImageData(0,0,320,320).data;
      };
      const results=[];
      for(const key of examples){
        const [region,char]=key.split('/'),language=region==='sc'?'zh-Hans':region==='jp'?'ja':'fr';
        const frames=[];
        for(const palette of ['counter','bonus']) for(const light of [0,-1,1]) frames.push(await read(char,language,palette,light));
        const edgeSamples=frames.slice(1);
        for(const palette of ['counter','bonus']) for(const light of [-.5,.5]) edgeSamples.push(await read(char,language,palette,light));
        let area=0,drift=0,light=0,colour=0;
        for(let i=0;i<frames[0].length;i+=4){
          if(frames[0][i+3]>96)area++;
          if(edgeSamples.some(frame=>Math.abs(frame[i+3]-frames[0][i+3])>1))drift++;
          if(frames[0][i+3]>96 && Math.abs(frames[1][i+2]-frames[2][i+2])>4)light++;
          if(frames[0][i+3]>96 && Math.abs(frames[0][i]-frames[3][i])>30)colour++;
        }
        results.push({key,area,drift,light,colour});
      }
      return results;
    },examples);
    for(const sample of stats){
      const fine = ['？','！','，','／','³','½','・','·','：'].includes(sample.key.split('/')[1]);
      assert.ok(sample.area > (fine ? 120 : 1000) && sample.light > (fine ? 8 : 25) &&
        sample.colour > (fine ? 64 : 400), JSON.stringify(sample));
      assert.equal(sample.drift,0,JSON.stringify(sample));
      const canonical=library.glyphs[sample.key][0];
      const filename=cap===512?canonical:canonical.replace('.webp','-cap'+cap+'.webp');
      const response=responses.get(filename);
      assert.ok(response && response.ok(),'native asset request '+filename);
      const actual=await response.body(), original=await readFile(new URL('../art/roo-locale-font/runtime/'+filename,import.meta.url));
      assert.equal(createHash('sha256').update(actual).digest('hex'),createHash('sha256').update(original).digest('hex'));
    }
    assert.deepEqual(errors,[]);
    if (dpr === 1 && library.glyphs['common/É']) assert.ok(transientRequests >= 2, 'transient image failure recovered while online');
    console.log('PASS',cap,'pixels per cap',JSON.stringify(stats));
    await page.context().close();
  }
} finally { await browser.close(); }

// Play a Shopify Skate take (a replay saved with F8 or Save replay in the park)
// in the packaged page, and report where BoneMan went, what he did, and whether
// playback kept to the position trail the run recorded.
//
//   node tools/shopify-replay.mjs <take.json> [site] [--out dir] [--every frames] [--shots frame,frame]
//
// `site` is the site root: dist/ served at /Prototype-Fork/ (the default,
// http://127.0.0.1:4173/Prototype-Fork/) or the published Pages site. Set
// PLAYWRIGHT_MODULE, CHROMIUM_PATH and SOFTWARE_GL as for test-shopify-browser.mjs.
// Playback runs in real time on the park's own clock.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {basename,join} from 'node:path';

const args=process.argv.slice(2);
function option(name,fallback){
  const index=args.indexOf(name);
  if(index<0)return fallback;
  const [,value]=args.splice(index,2);
  return value;
}
const out=option('--out',join(tmpdir(),'shopify-replay'));
const every=Math.max(1,Number(option('--every','30'))|0);
const shots=option('--shots','').split(',').filter(Boolean).map(Number).filter(Number.isFinite).sort((a,b)=>a-b);
const [file,site='http://127.0.0.1:4173/Prototype-Fork/']=args;
if(!file){
  console.error('Usage: node tools/shopify-replay.mjs <take.json> [site] [--out dir] [--every frames] [--shots frame,frame]');
  process.exit(2);
}
const take=JSON.parse(await readFile(file,'utf8'));
if(typeof take?.shopify?.map!=='string')
  throw new Error(`${file} is not a Shopify Skate take${typeof take?.level==='string'?`: it was recorded in the main game's ${take.level}`:''}`);
const base=site.replace(/\/?$/,'/');
await mkdir(out,{recursive:true});

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),
  args:['--no-sandbox',...(process.env.SOFTWARE_GL?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[])]});
const errors=[];
try{
  const page=await (await browser.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1})).newPage();
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  const url=`${base}skate/?webgl=true&player=boneman&level=${encodeURIComponent(take.shopify.map)}`;
  console.log('Opening',url);
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>window.shopifyBoneMan?.native?.active&&shopifyBoneMan.native.steps>30,null,{timeout:420000,polling:250});
  await page.evaluate(every=>{
    const n=shopifyBoneMan.native,p=n.player,step=p.step.bind(p),scale=n.diagnostics.riderScale;
    const park=v=>v.toArray().map(value=>+(value*scale).toFixed(3));
    const report=window.__replay={samples:[],events:[]},before=p.pos.clone();
    let last=null;
    // A picture holds his ticks after its frame until it has been taken: a
    // software renderer takes seconds to draw one. Playback is fed by input
    // frame, so it carries on exactly where it was held.
    const advance=n.advancePlayer.bind(n);
    window.__hold=null;
    n.advancePlayer=(time,input)=>window.__hold!==null&&n.takes.replaying&&n.takes.frame-1>=window.__hold?1:advance(time,input);
    // One reading per fixed step, by the input frame playback fed it.
    p.step=(dt,input,level)=>{
      before.copy(p.pos);
      step(dt,input,level);
      const takes=n.takes;
      if(!takes.replaying)return;
      const frame=takes.frame-1,seconds=+(frame/60).toFixed(2);
      const now={state:p.state,grounded:p.grounded,board:p.boardRolling,lip:p.lipStallT>0?p.lipStyle:null,bailing:Boolean(p.isBailing),vertAir:Boolean(p.vertAir)};
      // A respawn or a placement: a step no movement could make.
      if(p.pos.distanceTo(before)*scale>3)report.events.push({frame,seconds,event:'moved',to:park(p.pos)});
      if(last)for(const key of Object.keys(now))if(now[key]!==last[key])report.events.push({frame,seconds,event:key,value:now[key]});
      last=now;
      if(frame%every===0)report.samples.push({frame,seconds,position:park(p.pos),speed:+(p.speed*scale).toFixed(2),...now,stick:[input.moveX,input.moveY]});
    };
  },every);
  await page.evaluate(take=>shopifyBoneMan.loadReplay(take),take);
  await page.waitForFunction(()=>shopifyBoneMan.native.takes.replaying,null,{timeout:60000,polling:100});
  console.log(`Playing ${take.frames} frames (${(take.frames/60).toFixed(1)} s) recorded ${take.date} on ${take.shopify.map}`);
  const pictures=[];
  for(const frame of shots){
    await page.evaluate(frame=>{window.__hold=frame;},frame);
    const reached=await page.waitForFunction(frame=>{const t=shopifyBoneMan.native.takes;return !t.replaying?{end:true}:t.frame-1>=frame?{frame:t.frame-1}:null;},
      frame,{timeout:take.frames/60*1000*10+120000,polling:16}).then(handle=>handle.jsonValue());
    if(reached.end)break;
    const path=join(out,`${basename(file,'.json')}-frame-${reached.frame}.png`);
    await page.screenshot({path});
    await page.evaluate(()=>{window.__hold=null;});
    pictures.push({asked:frame,frame:reached.frame,path});
    console.log('Picture at frame',reached.frame,path);
  }
  await page.evaluate(()=>{window.__hold=null;});
  await page.waitForFunction(()=>!shopifyBoneMan.native.takes.replaying,null,{timeout:take.frames/60*1000*10+120000,polling:250});
  const played=await page.evaluate(()=>({...window.__replay,divergence:shopifyBoneMan.native.takes.divergence,maxDistance:shopifyBoneMan.native.takes.maxDistance}));
  const report={file,site:base,map:take.shopify.map,date:take.date,frames:take.frames,seconds:+(take.frames/60).toFixed(2),truncated:take.truncated,
    placements:take.shopify.placements.length,tuningChanges:take.tuningChanges.length,movingParts:take.shopify.moving,
    trail:{points:take.shopify.trail.length,divergence:played.divergence,maxDistance:played.maxDistance},
    pictures,events:played.events,samples:played.samples,errors};
  const path=join(out,`${basename(file,'.json')}-report.json`);
  await writeFile(path,JSON.stringify(report,null,1));
  const counts={};for(const {event,value} of played.events)if(value!==false&&value!==null)counts[event]=(counts[event]??0)+1;
  console.log(played.divergence
    ?`Playback left the recorded run at frame ${played.divergence.frame} (${(played.divergence.frame/60).toFixed(2)} s), ${played.divergence.distance.toFixed(3)} m off.`
      +(take.shopify.moving?` The park had ${take.shopify.moving} moving parts, which run on Shopify's clock.`:'')
    :`Playback kept to the recorded trail (largest gap ${(played.maxDistance*1000).toFixed(2)} mm over ${take.shopify.trail.length} points).`);
  console.log('Changes during the take:',JSON.stringify(counts));
  if(errors.length)console.log('Console errors:',errors.length,JSON.stringify(errors.slice(0,5)));
  console.log('Report:',path);
}finally{
  await browser.close();
}

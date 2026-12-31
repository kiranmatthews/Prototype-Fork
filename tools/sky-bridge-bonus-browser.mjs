// Run against the development server. Use its review clock to group fixed
// steps between draws on software WebGL. The pilot only supplies controls.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { chromium } = process.env.PLAYWRIGHT_MODULE
  ? await import(process.env.PLAYWRIGHT_MODULE) : createRequire(import.meta.url)('playwright');
const base = process.argv[2] || 'http://127.0.0.1:5217/';
const out = process.env.SKY_BONUS_OUTPUT || join(tmpdir(), 'sky-bridge-bonus-review');
await mkdir(out,{recursive:true});
const browser = await chromium.launch({
  headless:true,
  ...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {channel:'chrome'}),
  args:process.env.SOFTWARE_GL ? ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'] : [],
});
const errors=[], views=[];
const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
page.setDefaultTimeout(900000);
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});

async function start() {
  const g=window.__game, p=g.player, l=g.getLevel(), clock=g.launchReview;
  const {runSkyBridgeBonus}=await import('/tools/sky-bridge-bonus-pilot.mjs');
  const {id,data:source}=g.getCurrentLevel();
  const report=window.skyReview={frame:0,stage:'arrival',actions:[],evidence:[]};
  const pilot=runSkyBridgeBonus({id,source,p,l,report,get frame(){return report.frame;}});
  let next=pilot.next(), last={};
  const before=clock.beforeStep, commit=p.commitRenderStep;
  clock.rate=0;
  clock.beforeStep=()=>{
    before?.();
    const input=g.input, sample=next.value;
    input.moveX=Math.round((sample.moveX??0)*100)/100;
    input.moveY=Math.round((sample.moveY??0)*100)/100;
    for(const held of ['jumpHeld','spinHeld','grabHeld','grindHeld','transferHeld']){
      input[held]=sample[held]??false;
      const pressed=held.replace('Held','Pressed');
      input[pressed]=sample[pressed]??(input[held]&&!last[held]);
    }
    input.jumpReleased=sample.jumpReleased??(!input.jumpHeld&&!!last.jumpHeld);
    last=sample;
  };
  p.commitRenderStep=function(...args){
    commit.apply(this,args);
    report.frame++;
    try {
      next=pilot.next();
      if(next.done) report.result=next.value;
    } catch(error) {report.failure=String(error);}
    if(report.failure||report.result){clock.beforeStep=before;p.commitRenderStep=commit;}
  };
  return {id,sky:l.skyPreset,quality:g.renderQualitySettings.regularResolution,
    size:[g.renderer.domElement.width,g.renderer.domElement.height],crates:l.totalCrates};
}

async function advance(frames) {
  const g=window.__game;
  g.launchReview.advance=frames/60;
  await new Promise(requestAnimationFrame);
  await new Promise(requestAnimationFrame);
  const {frame,stage,result,failure}=window.skyReview;
  return {frame,stage,result,failure,position:g.player.pos.toArray(),crates:g.player.cratesBroken,
    contextLost:g.renderer.getContext().isContextLost()};
}

try{
  await page.goto(new URL('?playtest&level=bonus-sky-bridge&launchReview',base).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__game&&!__game.gameFlow.blocksGameplay&&__game.player.grounded);
  const arrival=await page.evaluate(start);
  assert.equal(arrival.id,'bonus-sky-bridge');
  assert.equal(arrival.sky,'clouds');
  assert.equal(arrival.quality,'max');
  assert.deepEqual(arrival.size,[1280,720]);
  await page.screenshot({path:join(out,'arrival.png')});
  for(let i=0;i<24;i++){
    const view=await page.evaluate(advance,300);
    views.push(view);
    console.log(view);
    assert.ok(!view.contextLost&&!view.failure&&view.frame>0,view.failure);
    await page.screenshot({path:join(out,'step-'+view.frame+'.png')});
    if(view.result)break;
  }
  const {result}=views.at(-1);
  assert.equal(result?.state,'finished');
  assert.equal(result.deaths,0);
  assert.equal(result.cratesBroken,arrival.crates);
  assert.ok(result.gemEarned);
  assert.deepEqual(await page.evaluate(()=>__game.getLoadingDiagnostics().failed),[]);
  assert.deepEqual(errors,[]);
} finally {
  await writeFile(join(out,'review.json'),JSON.stringify({views,errors},null,2)+'\n');
  await browser.close();
}

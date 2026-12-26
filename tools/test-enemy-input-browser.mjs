// Local QA origin only. Exercise real page controls at the normal game resolution.
// Run with the Vite server at port 5291. This test is independent of publication.
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({
  headless:true,executablePath:process.env.CHROMIUM_PATH,
  ...(process.env.SOFTWARE_GL?{args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']}
    :process.env.CHROMIUM_PATH?{}:{channel:'chrome'}),
});
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1});
  page.setDefaultTimeout(process.env.SOFTWARE_GL?1200000:420000);
  page.on('pageerror',error=>{errors.push(String(error));console.error(error.message);});
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  await page.goto('http://127.0.0.1:5291/tools/enemies/gameplay-review.html',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>{
    const g=document.querySelector('#game').contentWindow.__game;
    return g?.getCurrentLevel().id==='enemy-lab'&&!g.gameFlow.blocksGameplay&&g.player.grounded&&
      document.querySelector('#connection-status').textContent.includes('27/27');
  });
  await page.evaluate(()=>{
    const w=document.querySelector('#game').contentWindow;
    if(w.__game.renderQualitySettings.enabled)throw Error('Expected native resolution');
    window.keys=[];
    for(const type of ['keydown','keyup'])w.addEventListener(type,event=>{
      window.keys.push([event.code,type,event.target instanceof w.HTMLElement,w.__game.frameStats.totalFixedSteps]);
    });
  });
  const run=async selector=>{
    const button=page.locator(selector);
    await page.waitForFunction(selector=>!document.querySelector(selector).disabled,selector);
    await button.click();
    await page.waitForFunction(selector=>!document.querySelector(selector).disabled&&
      JSON.parse(document.getElementById('result').textContent).status!=='running',selector);
    const result=await page.evaluate(()=>JSON.parse(document.getElementById('result').textContent));
    assert.equal(result.status,'observed',result.error||JSON.stringify(result.after?.player));
    console.log('PASS',result.probe,result.after.player.state,result.after.player.reaction||'');
    return result;
  };
  // Cancel during takeoff. A callback remaining from this sequence must not
  // press Spin, release a newer key or overwrite a later result.
  await page.evaluate(()=>{
    document.querySelector('[data-action="jump-spin"]').click();
    document.querySelector('[data-action="stop"]').click();
  });
  const first=await run('[data-action="reset"]');
  await page.waitForFunction(()=>document.querySelector('#game').contentWindow.__game.player.grounded);
  const jump=await run('[data-action="jump"]');
  assert.ok(!jump.after.player.grounded&&jump.after.player.verticalVelocity!==0);
  const keys=await page.evaluate(()=>window.keys);
  assert.deepEqual(keys.map(e=>e.slice(0,3)),[
    ['Space','keydown',true],['Space','keyup',true],['Space','keydown',true],['Space','keyup',true],
  ]);
  assert.ok(keys[3][3]-keys[2][3]>=11,'jump must be held for at least 180 ms of simulation');
  await page.waitForFunction(()=>document.querySelector('#game').contentWindow.__game.player.grounded);
  await run('[data-kind="grunt"]');
  const contact=await run('[data-action="approach"]');
  const death=contact.events.find(e=>e.type==='onDeath');
  assert.equal(death?.reaction,'grunt');
  assert.equal(contact.after.player.lives,first.after.player.lives-1);
  const href=await page.locator('#last-hit:visible').getAttribute('href');
  const replay=new URL(href,page.url());
  assert.equal(replay.pathname,'/tools/enemies/motion-review.html');
  assert.equal(replay.searchParams.get('state'),'compare');
  assert.equal(replay.searchParams.get('kind'),'grunt');
  await page.waitForFunction(()=>{
    const g=document.querySelector('#game').contentWindow.__game;
    return g.player.grounded&&g.player.state==='ride'&&!g.player.enemyDeath&&g.player.pos.z>-1;
  });
  assert.equal(await page.locator('#last-hit:visible').getAttribute('href'),href);
  assert.equal(await page.evaluate(()=>document.querySelector('#game').contentWindow.__game.renderer.getContext().getError()),0);
  assert.deepEqual(errors,[]);
  console.log('PASS keyboard targets, fixed-step hold, cancelled input, real contact, checkpoint and persistent replay link.');
} finally {await browser.close();}

// Run with a local Vite server or BASE_URL for the production bundle.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:process.env.SOFTWARE_GL?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']:[]});
const page=await browser.newPage({viewport:{width:1600,height:900}}),errors=[];
page.setDefaultTimeout(160000);
page.on('pageerror',e=>{console.error(e);errors.push(e.message);});
page.on('console',m=>{if(m.type()==='error'){console.error(m.text());errors.push(m.text());}});
try{
  await page.goto(new URL('tools/enemies/motion-review.html',process.env.BASE_URL??'http://127.0.0.1:5291/').href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#time')?.textContent.includes(' s'));
  const kinds=await page.locator('#role option').evaluateAll(options=>options.map(o=>o.value));
  assert.equal(kinds.length,21);
  await page.click('#play');
  for(const k of kinds){
    await page.selectOption('#role',k);
    await page.click('#step');
    await page.waitForFunction(()=>document.querySelector('#time').textContent!=='0.00 s');
    if(k==='hunter'||k==='guard'||k==='spiker'||k==='burst'){
      await page.locator('#bones').setChecked(k==='hunter');
      await page.locator('#boxes').setChecked(k==='hunter');
      if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+'-'+k+'.png'});
    }
    if(k==='shover'){
      await page.click('#near');
      await page.click('#play');
      await page.waitForFunction(()=>document.querySelector('#state').textContent.includes('locked'));
      await page.click('#dodge');
      assert.equal(await page.inputValue('#x'),'3');
      await page.waitForFunction(()=>document.querySelector('#state').textContent.includes('recover'));
      await page.click('#play');
      await page.click('#reset');
      await page.check('#bones');
      await page.check('#boxes');
      await page.check('#bind');
      await page.waitForFunction(()=>document.querySelector('#state').textContent==='Bind pose');
      if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+'-bind.png'});
      await page.uncheck('#bind');
    }
    if(k==='sentry'){
      await page.check('#cover');
      await page.click('#play');
      await page.waitForFunction(()=>parseFloat(document.querySelector('#time').textContent)>1.65);
      assert.match(await page.textContent('#state'),/^track/,'the wall cuts the shot');
      await page.uncheck('#cover');
      await page.waitForFunction(()=>document.querySelector('#state').textContent.includes('charge'));
      await page.click('#play');
    }
    const [download]=await Promise.all([page.waitForEvent('download'),page.click('#export')]);
    const bytes=await readFile(await download.path());
    const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
    const skin=scene.getObjectByName('Proxy');
    assert.ok(skin.isSkinnedMesh&&skin.skeleton.bones.length>=3);
    assert.ok(skin.geometry.index.count/3<=30000);
    console.log(k,skin.skeleton.bones.length,skin.geometry.index.count/3);
    await download.delete();
  }
  assert.deepEqual(errors,[]);
  console.log('PASS native review and GLB round trip for all roles');
}finally{await browser.close();}

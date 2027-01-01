// Run with a local Vite server or BASE_URL for the production bundle.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {unzipSync,strFromU8} from 'three/examples/jsm/libs/fflate.module.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:process.env.SOFTWARE_GL?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']:[]});
const page=await browser.newPage({viewport:{width:1600,height:900}}),errors=[];
page.setDefaultTimeout(160000);
page.on('pageerror',e=>{console.error(e);errors.push(e.message);});
page.on('console',m=>{if(m.type()==='error'){console.error(m.text());errors.push(m.text());}});
try{
  const root=new URL('./',process.env.BASE_URL??'http://127.0.0.1:5291/');
  page.on('response',response=>{
    if(response.status()>=400)errors.push(response.status()+' '+new URL(response.url()).pathname);
  });
  await page.goto(new URL('tools/enemies/motion-review.html',root).href,{waitUntil:'domcontentloaded'});
  assert.equal(await page.evaluate(()=>document.baseURI),root.href);
  await page.waitForFunction(()=>document.querySelector('#time')?.textContent.includes(' s'));
  const kinds=await page.locator('#role option').evaluateAll(options=>options.map(o=>o.value));
  assert.equal(kinds.length,39);
  assert.ok(kinds.includes('grindosaurus'));
  await page.click('#play');
  // Batch export is a single download. Compare every entry byte for byte
  // with that role's export after the viewer has moved away from rest.
  const [all]=await Promise.all([page.waitForEvent('download'),page.click('#export-all')]);
  assert.equal(all.suggestedFilename(),'enemy-lab-rigs.zip');
  const files=unzipSync(await readFile(await all.path()));
  if(process.env.ARCHIVE)await all.saveAs(process.env.ARCHIVE);
  await all.delete();
  const index=JSON.parse(strFromU8(files['rigs.json']));
  assert.match(strFromU8(files['README.txt']),/Root/);
  assert.equal(Object.keys(files).length,kinds.length+2);
  assert.deepEqual(index.rigs.map(r=>r.kind),kinds);
  assert.equal(index.units,'metres');
  assert.equal(await page.textContent('#play'),'Play');
  assert.equal(await page.locator('#export-error').isVisible(),false);
  for(const k of kinds){
    console.log('Reviewing',k);
    await page.selectOption('#role',k);
    assert.equal(await page.locator('#play-encounter').evaluate(link=>link.href),
      new URL('?playtest&level=enemy-lab&foe='+k,root).href);
    await page.click('#step');
    await page.waitForFunction(()=>document.querySelector('#time').textContent!=='0.00 s');
    const overflow=await page.locator('aside').evaluate(node=>node.scrollHeight-node.clientHeight);
    assert.ok(overflow<=1,k+' controls overflow '+overflow+' px at 1600×900');
    if(k==='striker'||k==='guard'||k==='spiker'||k==='carrier'||k==='shutters'||k==='burst'||k==='orbit'){
      await page.locator('#bones').setChecked(k==='striker');
      await page.locator('#boxes').setChecked(k==='striker');
      if(k==='striker')assert.match(await page.innerText('#keys'),/Landing/);
      if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+'-'+k+'.png'});
    }
    if(k==='cable'){
      // The post is to the left of a standing probe. Break the first
      // active frame, then clear it by ducking and by lifting the feet.
      await page.locator('#z').fill('0');
      await page.check('#freeze');
      await page.click('#play');
      await page.waitForFunction(()=>document.querySelector('#play').textContent==='Play'&&document.querySelector('#contact').dataset.hit==='true');
      assert.match(await page.textContent('#state'),/^live/);
      assert.match(await page.textContent('#contact'),/^Attack contact/);
      const freeze=await page.textContent('#time');
      await page.check('#low');
      await page.waitForFunction(()=>document.querySelector('#contact').dataset.hit==='false');
      await page.uncheck('#low');
      await page.locator('#y').fill('1.65');
      await page.waitForFunction(()=>document.querySelector('#contact').dataset.hit==='false');
      assert.equal(await page.textContent('#time'),freeze);
      await page.locator('#y').fill('0');
      await page.waitForFunction(()=>document.querySelector('#contact').dataset.hit==='true');
      if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+'-cable.png'});
      await page.uncheck('#freeze');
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
    if(k==='duelist'||k==='stompOnly'||k==='turtle'||k==='press'){
      await page.click('#reaction');
      const state={duelist:'chamber',stompOnly:'tuck',turtle:'shell',press:'compress'}[k];
      await page.waitForFunction(s=>document.querySelector('#state').textContent.startsWith(s),state);
      if(k==='duelist')assert.ok(await page.isDisabled('#reaction'));
      if(k==='turtle'){
        assert.match(await page.textContent('#moves'),/Bounce/);
        await page.click('#reaction');
      }
    }
    if(k==='grindosaurus'){
      await page.click('#reaction');
      assert.equal(await page.getAttribute('#reaction','aria-pressed'),'true');
      await page.waitForFunction(()=>document.querySelector('#state').textContent.includes('loaded'));
      await page.click('#reaction');
      assert.equal(await page.getAttribute('#reaction','aria-pressed'),'false');
    }
    if(k==='roadblock'||k==='sideswipe'||k==='railRider'){
      await page.check('#freeze');
      await page.click('#reaction');
      await page.click('#play');
      await page.waitForFunction(()=>document.querySelector('#play').textContent==='Play'&&document.querySelector('#contact').dataset.hit==='true');
      assert.match(await page.textContent('#state'),k==='railRider'?/^rush/:k==='roadblock'?/^block/:/^cut/);
      assert.match(await page.textContent('#contact'),k==='railRider'?/^Grind interrupted/:k==='roadblock'?/^Speed cut/:/^Sideways shove/);
      if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+'-'+k+'.png'});
      await page.uncheck('#freeze');
      await page.click('#reset');
      assert.equal(await page.inputValue('#z'),k==='sideswipe'?'21':'22');
    }
    if(k==='guard'){
      assert.match(await page.textContent('#state'),/^block/);
      await page.click('#reaction');
      assert.match(await page.textContent('#state'),/^block/);
      assert.equal(await page.textContent('#moves'),'Stomp · Slide');
    }
    if(k==='crossing'){
      assert.equal(await page.textContent('#moves'),'Jump · Wait');
      if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+'-crossing.png'});
    }
    if(k==='antiAir'||k==='jet'){
      if(k==='antiAir')await page.click('#reaction');
      await page.check('#freeze');
      await page.click('#play');
      await page.waitForFunction(()=>document.querySelector('#play').textContent==='Play'&&document.querySelector('#contact').dataset.hit==='true');
      assert.match(await page.textContent('#state'),k==='jet'?/^live/:/^cut/);
      if(k==='jet'){
        const now=await page.textContent('#time');
        await page.check('#cover');
        await page.waitForFunction(()=>document.querySelector('#contact').dataset.hit==='false');
        assert.equal(await page.textContent('#time'),now,'cover advances the simulation');
        await page.uncheck('#cover');
      }
      if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+'-'+k+'.png'});
      await page.uncheck('#freeze');
      await page.click('#reset');
    }
    if(k==='burst'){
      await page.check('#freeze');
      await page.click('#play');
      await page.waitForFunction(()=>document.querySelector('#play').textContent==='Play'&&document.querySelector('#contact').dataset.hit==='true');
      assert.match(await page.textContent('#state'),/^fire/);
      if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+'-live-beam.png'});
      await page.check('#cover');
      await page.waitForFunction(()=>document.querySelector('#contact').dataset.hit==='false');
      await page.uncheck('#cover');
      // Receding cover must not extend an already warned beam.
      await page.click('#step');
      await page.waitForFunction(()=>document.querySelector('#contact').dataset.hit==='false');
      await page.click('#play');
      await page.waitForFunction(()=>document.querySelector('#play').textContent==='Play'&&document.querySelector('#contact').dataset.hit==='true');
      await page.uncheck('#freeze');
    }
    if(k==='skimmer'){
      assert.equal(await page.inputValue('#y'),'-1.65');
      await page.check('#freeze');
      await page.click('#play');
      await page.waitForFunction(()=>document.querySelector('#play').textContent==='Play'&&document.querySelector('#contact').dataset.hit==='true');
      const stopped=await page.textContent('#time');
      await page.locator('#y').fill('-2.5');
      await page.waitForFunction(()=>document.querySelector('#contact').dataset.hit==='false');
      await page.locator('#y').fill('-1.65');
      await page.waitForFunction(()=>document.querySelector('#contact').dataset.hit==='true');
      assert.equal(await page.textContent('#time'),stopped);
      if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+'-skimmer.png'});
      await page.uncheck('#freeze');
    }
    if(k==='disc'||k==='seeker'){
      await page.click('#play');
      await page.waitForFunction(()=>!document.querySelector('#reaction').disabled);
      await page.click('#play');
      if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+'-'+k+'.png'});
      await page.click('#reaction');
      await page.waitForFunction(()=>document.querySelector('#reaction').disabled);
      if(k==='disc')assert.match(await page.textContent('#hint'),/safe now/);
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
    const record=index.rigs.find(r=>r.kind===k);
    assert.equal(download.suggestedFilename(),record.file);
    assert.ok(bytes.equals(files[record.file]),k+' differs between batch and individual exports');
    const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
    const skin=scene.getObjectByName('Proxy');
    assert.ok(skin.isSkinnedMesh&&skin.skeleton.bones.length>=3);
    assert.ok(skin.geometry.index.count/3<=30000);
    const {bones,boneInverses}=skin.skeleton;
    assert.equal(bones.length,new Set(bones.map(b=>b.name)).size,k+' unique sockets');
    assert.equal(bones.length,boneInverses.length);
    assert.equal(record.triangles,skin.geometry.index.count/3);
    assert.deepEqual(record.joints,bones.map((bone,index)=>({index,name:bone.name,parent:bone.parent?.name})));
    scene.updateMatrixWorld(true);
    for(const [i,bone] of bones.entries()){
      assert.ok(bone.name&&bone.matrixWorld.elements.every(Number.isFinite)&&boneInverses[i].elements.every(Number.isFinite));
      assert.ok(bone.scale.toArray().every(n=>Math.abs(n-1)<1e-6),k+' non-unit bind scale at '+bone.name);
      const identity=bone.matrixWorld.clone().multiply(boneInverses[i]).elements;
      assert.ok(identity.every((n,index)=>Math.abs(n-(index%5===0?1:0))<1e-5),k+' bind mismatch at '+bone.name);
    }
    const {skinWeight:weights,skinIndex:indices,position}=skin.geometry.attributes;
    assert.equal(weights.count,position.count);
    for(let i=0;i<position.count;i++){
      let total=0;
      for(let axis=0;axis<4;axis++){
        const weight=weights.getComponent(i,axis),index=indices.getComponent(i,axis);
        assert.ok(weight>=0&&index>=0&&index<bones.length&&Number.isInteger(index));
        total+=weight;
      }
      assert.ok(Math.abs(total-1)<1e-5);
    }
    console.log(k,skin.skeleton.bones.length,skin.geometry.index.count/3);
    await download.delete();
  }
  // The two maps sample one frozen pose. Changing mode or trying a
  // close miss cannot wind the clock or retrigger a counter.
  await page.goto(new URL('tools/enemies/motion-review.html?kind=turtle&map=landing',root).href,
    {waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#map-height')?.textContent.includes('Vertical drop'));
  const mark=async (x,z)=>{
    await page.locator('#x').fill(String(x));
    await page.locator('#z').fill(String(z));
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    return page.textContent('#contact');
  };
  assert.equal(await page.textContent('#play'),'Play');
  const at=await page.textContent('#time');
  assert.match(await mark(0,0),/^Landing/);
  assert.match(await mark(0,.9),/^Toe catch/);
  assert.match(await mark(0,2),/^No landing/);
  assert.equal(await page.textContent('#time'),at);
  await page.selectOption('#role','spiker');
  assert.match(await mark(0,0),/^Spikes/);
  await page.check('#map');
  assert.equal(await page.isChecked('#drop'),false);
  assert.equal(new URL(page.url()).searchParams.get('map'),'contact');
  await page.selectOption('#role','guard');
  assert.match(await mark(0,0),/^Push without damage/);
  await page.locator('#y').fill('3');
  await page.waitForFunction(()=>document.querySelector('#map-height')?.textContent.includes('No contact'));
  assert.match(await page.textContent('#contact'),/^Clear/);
  await page.check('#bind');
  await page.waitForFunction(()=>document.querySelector('#map-key').hidden);
  assert.deepEqual(errors,[]);
  console.log('PASS native review, passive and landing samples, archive and GLB round trip for all roles');
}finally{await browser.close();}

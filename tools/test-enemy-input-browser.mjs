// Local QA origin only. Exercise real page controls at the normal game resolution.
// Run with the Vite server at port 5291. This test is independent of publication.
import assert from 'node:assert/strict';
import {createServer} from 'vite';

// The same approach list drives the menu and these controller checks.
// Measure the player's actual landing independently of the picker.
const server=await createServer({configFile:false,publicDir:false,
  server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true,include:[]}});
const {lessons,roles}=await (async()=>{
  try{
    const {LAB_APPROACHES}=await server.ssrLoadModule('/src/levels/enemy-lab.ts');
    const {ENEMY_KINDS,labRoleId}=await server.ssrLoadModule('/src/enemies/types.ts');
    return {lessons:new Map(LAB_APPROACHES.map(a=>[a.kind,{...a,value:String(labRoleId(a.kind))}])),roles:ENEMY_KINDS};
  }finally{await server.close();}
})();
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({
  headless:true,executablePath:process.env.CHROMIUM_PATH,
  ...(process.env.SOFTWARE_GL?{args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']}
    :process.env.CHROMIUM_PATH?{}:{channel:'chrome'}),
});
const page=await browser.newPage({viewport:{width:1600,height:900}});
const errors=[];
page.on('requestfailed',request=>{
  const url=new URL(request.url());
  if(url.protocol==='https:'||url.protocol==='http:')console.warn(request.failure()?.errorText,url.origin+url.pathname);
});
await page.addInitScript(()=>localStorage.setItem('solProtoDebugChrome','hidden'));
page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,180));}});
page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
page.setDefaultTimeout(720000);
const progress=setInterval(async()=>{
  try{console.log('Loading',await page.evaluate(()=>{
    const g=window.__game;
    return [g?.getCurrentLevel().id,g?.gameFlow.blocksGameplay,g?.player.state,g?.player.grounded,g?.player.pos.z,g?.gameFlow.developerChromeVisible];
  }));}catch{}
},40000);
try {
  await page.goto(new URL('?playtest&level=enemy-lab',process.env.BASE_URL??'http://127.0.0.1:5291/').href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>{
    const g=window.__game;
    return g?.getCurrentLevel().id==='enemy-lab' && !g.gameFlow.blocksGameplay && g.player.grounded;
  });
  const initial=await page.evaluate(()=>{
    const g=window.__game,l=g.getLevel();
    return {native:!g.renderQualitySettings.enabled,gl:g.renderer.getContext().getError(),
      stamp:document.querySelector('.hud-build')?.textContent,
      kinds:[...new Set(l.enemies.map(e=>e.kind))],rigs:l.enemies.every(e=>e.visual.skeleton.bones.length>2),
      panel:document.querySelector('#enemy-lab-hud')?.getAttribute('aria-label'),
      visible:g.gameFlow.developerChromeVisible,z:g.player.pos.z};
  });
  console.log('Loaded',initial);
  assert.equal(await page.evaluate(async()=>{
    const bot=window.__game.getLevel().enemies.find(e=>e.kind==='carrier');
    await bot.visual.ready;
    return bot.group.userData.enemyVisual.status;
  }),'ready');
  assert.ok(initial.native && initial.rigs);
  assert.equal(initial.gl,0);assert.deepEqual(new Set(initial.kinds),new Set(roles));assert.match(initial.stamp,/Codex\/sol fork/);
  assert.match(initial.panel,/Walker.*Patrol.*Any attack/i);
  assert.ok(!initial.visible);
  const panel=page.locator('#enemy-lab-hud');
  const readPanel=()=>panel.getAttribute('aria-label');
  await page.keyboard.press('KeyL');
  if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE});
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
  assert.ok(await page.evaluate(()=>Math.abs(window.__game.player.pos.z)<2));
  assert.ok(await panel.evaluate(node=>node.width>0&&node.style.display==='block'&&node.getContext('2d').getImageData(200,125,1,1).data[3]>0));
  console.log('PASS normal-play teaching card, M hidden and L gated');
  await page.keyboard.down('ArrowUp');
  await page.waitForFunction(z=>window.__game.player.pos.z<z-.12,initial.z);
  await page.keyboard.up('ArrowUp');
  const spring=await page.evaluate(()=>{
    const g=window.__game,l=g.getLevel(),p=g.player,e=l.enemies.find(e=>e.kind==='turtle');
    p.invulnTimer=p.uberTimer=p.spinTimer=p.slideTimer=0;
    const land=(box,margin)=>{
      // Freeze a single descent on the receding lip in the live level.
      p.state='air';p.grounded=false;p.vVel=-14;p.airJumpUsed=true;
      box.getCenter(p.pos);p.pos.z=box.max.z+margin;p.pos.y=box.max.y-.18;
      p.prevPos.copy(p.pos);p.prevPos.y+=.24;
      p.collide(l);
      return p.state==='air'&&p.vVel>0&&!p.airJumpUsed;
    };
    e.box.getCenter(p.pos);
    p.pos.y=e.box.max.y+1.2;
    p.prevPos.copy(p.pos);
    p.state='air';p.grounded=false;p.vVel=-3;
    p.commitRenderStep(l);
    const mark=p.floorX.visible&&Math.abs(p.floorX.position.y-e.box.max.y-.05)<1e-5&&
      p.floorX.children.some(c=>c.isGroup&&c.visible&&c.children.every(m=>m.material.depthTest));
    const first=land(e.box,.36);
    const again=!!e.shell&&land(e.shell.box,.44);
    return {mark,first,again,converted:!e.alive&&!!e.shell};
  });
  assert.deepEqual(spring,{mark:true,first:true,again:true,converted:true});
  console.log('PASS spring landing marker, mobile spring edge conversion and repeat bounce');
  const result=await page.evaluate(()=>{
    const g=window.__game,l=g.getLevel(),p=g.player;
    const e=l.enemies.find(e=>e.kind==='grunt');
    p.pos.copy(e.group.position);p.prevPos.copy(p.pos);p.playerBox.copy(e.mind.contactBox);
    p.invulnTimer=1;p.uberTimer=0;p.collide(l);
    const safe=p.state!=='dead';
    p.invulnTimer=0;p.collide(l);
    return {safe,dead:p.state==='dead'};
  });
  assert.deepEqual(result,{safe:true,dead:true});
  console.log('Contact protection and damage passed');
  await page.waitForFunction(()=>{const p=window.__game.player;return p.state==='ride' && p.grounded && p.pos.z>-1;});
  if(!await page.evaluate(()=>window.__game.gameFlow.developerChromeVisible))
    await page.keyboard.press('KeyM');
  await page.waitForFunction(()=>window.__game.gameFlow.developerChromeVisible);
  await page.keyboard.press('KeyL');
  await page.waitForFunction(()=>window.__game.player.pos.z < -50);
  await page.waitForFunction(()=>window.__game.player.grounded);
  console.log('Checkpoint reached',await readPanel());
  assert.match(await readPanel(),/stomp only/i);
  await page.keyboard.press('KeyM');
  await page.waitForFunction(()=>!window.__game.gameFlow.developerChromeVisible);
  assert.match(await readPanel(),/stomp only/i);
  await page.keyboard.press('KeyM');
  await page.waitForFunction(()=>window.__game.gameFlow.developerChromeVisible);
  await page.evaluate(()=>{
    const g=window.__game,p=g.player;
    p.pos.y=g.getLevel().killY-2;p.prevPos.copy(p.pos);p.grounded=false;p.vVel=-6;
  });
  await page.waitForFunction(()=>window.__game.player.state==='dead');
  await page.waitForFunction(()=>{const p=window.__game.player;return p.state==='ride' && p.grounded && p.pos.z<-50;});
  console.log('Pit respawned at checkpoint');
  const menu=page.locator('#debug-tab-menu');
  if(await menu.getAttribute('aria-expanded')!=='true')await menu.click();
  const picker=page.locator('#enemy-lab-picker');
  const options=await picker.locator('option').evaluateAll(rows=>rows.map(o=>o.value));
  assert.deepEqual(options,[...lessons.values()].map(a=>a.value));
  assert.match(await picker.locator('option:checked').textContent(),/stomp only/i);
  async function links(kind,setup='wharf'){
    for(const view of ['scale','range']){
      const a=page.locator('#enemy-lab-'+view);
      const url=new URL(await a.getAttribute('href'));
      assert.ok(url.pathname.endsWith('/tools/enemies/motion-review.html'));
      assert.equal(url.searchParams.get('kind'),kind);
      assert.equal(url.searchParams.get('view'),view);
      assert.equal(url.searchParams.get('setup'),view==='range'?setup:null);
    }
  }
  await links('stompOnly');
  await page.waitForFunction(()=>document.querySelector('#enemy-lab-hud').getBoundingClientRect().left>=
    document.querySelector('.side-wrap.left').getBoundingClientRect().right);
  if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE.replace(/\.png$/,'-chooser.png')});
  async function choose(kind) {
    const {name:label,distance,mounted=false,value}=lessons.get(kind);
    if(await menu.getAttribute('aria-expanded')!=='true')await menu.click();
    await picker.selectOption({value});
    await page.waitForFunction(({distance,mounted,label})=>{
      const p=window.__game.player;
      return Math.abs(p.pos.z+distance)<.1&&p.grounded&&p.boardCombat===mounted&&
        document.querySelector('#enemy-lab-hud').getAttribute('aria-label').includes(label);
    },{distance,mounted,label},{timeout:240000});
    assert.equal(await menu.getAttribute('aria-expanded'),'false');
    console.log('PASS approach',label,await readPanel());
    if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE.replace(/\.png$/,'-'+distance+'.png')});
  }
  await choose('guard');
  await choose('patrolGroup');
  await links('striker','group');
  await choose('sentry360');
  await links('sentry','omni');
  await choose('laser360');
  await links('burst','omni');
  await choose('roadblock');
  const before=await page.evaluate(()=>{const p=window.__game.player;return [p.bumps,p.lives];});
  await page.keyboard.down('ArrowUp');
  await page.waitForFunction(bumps=>window.__game.player.bumps>bumps,before[0],{timeout:480000});
  await page.keyboard.up('ArrowUp');
  assert.deepEqual(await page.evaluate(()=>{
    const p=window.__game.player;
    return [p.boardCombat,p.state!=='dead',p.bumps,p.lives];
  }),[true,true,before[0]+1,before[1]]);
  await menu.click();
  await page.locator('#enemy-lab-retry').click();
  await page.waitForFunction(distance=>{
    const p=window.__game.player;
    return Math.abs(p.pos.z+distance)<.1&&p.grounded&&p.boardCombat;
  },lessons.get('roadblock').distance,{timeout:240000});
  console.log('PASS skate into a block, lose speed, keep life and repeat mounted');
  await choose('sideswipe');
  await choose('railRider');
  await page.evaluate(()=>{
    const g=window.__game,p=g.player,b=g.getLevel().finishGlow;
    b.getCenter(p.pos);p.prevPos.copy(p.pos);p.grounded=false;p.vVel=-1;
  });
  await page.waitForFunction(()=>window.__game.player.state==='finished');
  await page.waitForFunction(()=>document.querySelector('#enemy-lab-hud').style.display==='none');
  assert.deepEqual(errors,[]);
  console.log('PASS native gameplay, movement, collision, respawn, checkpoint, pit and finish');
}finally{clearInterval(progress);await browser.close();}

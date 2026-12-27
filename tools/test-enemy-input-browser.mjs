// Local QA origin only. Exercise real page controls at the normal game resolution.
// Run with the Vite server at port 5291. This test is independent of publication.
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({
  headless:true,executablePath:process.env.CHROMIUM_PATH,
  ...(process.env.SOFTWARE_GL?{args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']}
    :process.env.CHROMIUM_PATH?{}:{channel:'chrome'}),
});
const page=await browser.newPage({viewport:{width:1600,height:900}});
const errors=[];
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
      z:g.player.pos.z};
  });
  console.log('Loaded',initial);
  assert.ok(initial.native && initial.rigs);
  assert.equal(initial.gl,0);assert.equal(initial.kinds.length,21);assert.match(initial.stamp,/Codex\/sol fork/);
  if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE});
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
    const first=land(e.box,.36);
    const again=!!e.shell&&land(e.shell.box,.44);
    return {first,again,converted:!e.alive&&!!e.shell};
  });
  assert.deepEqual(spring,{first:true,again:true,converted:true});
  console.log('PASS mobile spring edge conversion and repeat bounce');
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
  console.log('Checkpoint reached');
  await page.evaluate(()=>{
    const g=window.__game,p=g.player;
    p.pos.y=g.getLevel().killY-2;p.prevPos.copy(p.pos);p.grounded=false;p.vVel=-6;
  });
  await page.waitForFunction(()=>window.__game.player.state==='dead');
  await page.waitForFunction(()=>{const p=window.__game.player;return p.state==='ride' && p.grounded && p.pos.z<-50;});
  console.log('Pit respawned at checkpoint');
  await page.evaluate(()=>{
    const g=window.__game,p=g.player,b=g.getLevel().finishGlow;
    b.getCenter(p.pos);p.prevPos.copy(p.pos);p.grounded=false;p.vVel=-1;
  });
  await page.waitForFunction(()=>window.__game.player.state==='finished');
  assert.deepEqual(errors,[]);
  console.log('PASS native gameplay, movement, collision, respawn, checkpoint, pit and finish');
}finally{clearInterval(progress);await browser.close();}

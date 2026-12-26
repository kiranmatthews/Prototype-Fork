// Native-resolution smoke and motion review. Works against Vite or a Pages build.
// Usage: node tools/test-enemy-polish-browser.mjs URL [--studio-only|--game-only] [--video]
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base=process.argv.find(v=>/^https?:/.test(v)) || 'http://127.0.0.1:5291/';
const output=process.env.ENEMY_POLISH_OUTPUT || join(tmpdir(),'enemy-polish-review');
await mkdir(output,{recursive:true});
const manifest=JSON.parse(await readFile(new URL('../public/enemies/manifest.json',import.meta.url)));
const kinds=manifest.enemies.map(e=>e.kind);
const viewport={width:1600,height:900};
const browser=await chromium.launch({
  headless:true,executablePath:process.env.CHROMIUM_PATH,
  ...(process.env.SOFTWARE_GL?{args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']}
    :process.env.CHROMIUM_PATH?{}:{channel:'chrome'}),
});
const rows=[],errors=[];
const peak={
  grunt:['clack',10],spiker:['bristle',21],turtle:['peek',24],charger:['dash',21],hopper:['leap',19],
  floater:['swoop',23],sentry:['charge',30],spinner:['out',26],moa:['peck',10],carrier:['chase',27],
  leaper:['leap',30],snapper:['snap',9],ironback:['tuck',19],burrower:['erupt',15],hunter:['swipe',8],
  mortar:['charge',40],diver:['drop',16],sweeper:['high',24],pouncer:['leap',21],
};
try {
  const context=await browser.newContext({viewport,deviceScaleFactor:1,
    ...(process.argv.includes('--video')?{recordVideo:{dir:output,size:viewport}}:{})});
  const page=await context.newPage();
  page.setDefaultTimeout(240000);
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('sfx: failed to load enemies/'))errors.push(m.text());});
  const go=route=>page.goto(new URL(route,base).href,{waitUntil:'domcontentloaded'});
  if(!process.argv.includes('--game-only')){
    await go('tools/enemies/motion-review.html?paused=1');
    await page.waitForFunction(()=>window.__enemyReview?.getDiagnostics().assets.every(a=>a.status!=='loading'));
    assert.equal(await page.evaluate(()=>window.__enemyReview.getDiagnostics().loaded),kinds.length);
    await page.locator('#play-sounds').check();
    await page.evaluate(async()=>{
      const {sfx}=window.__enemyReview;
      await sfx.prepare();
      window.__enemyAudio=[];
      sfx.onSound=e=>window.__enemyAudio.push(e);
    });
    await page.screenshot({path:join(output,'roster.png')});
    for(const kind of kinds){
      const [state,at]=peak[kind];
      // Seek replays every intermediate simulation sample, including clip
      // transitions. Also check actual playback below, with sound enabled.
      const cycle=await page.evaluate(({kind,state,at})=>{
        const r=window.__enemyReview;
        r.setPlaying(false);r.setKind(kind);r.setMotion('cycle');
        const length=r.getDiagnostics().totalFrames;
        r.seekFrame(length-1);
        const cycle=r.getDiagnostics().assets[0];
        r.setMotion('idle');r.seekFrame(42);
        r.setMotion(state);r.seekFrame(at);
        return {length,cycle,action:r.getDiagnostics().assets[0]};
      },{kind,state,at});
      assert.equal(cycle.action.state,state);
      assert.equal(cycle.action.status,'ready');
      assert.deepEqual(cycle.action.rootScale,[1,1,1]);
      assert.deepEqual(cycle.cycle.rootScale,[1,1,1]);
      rows.push({phase:'studio',kind,...cycle});
      for(const view of ['front','quarter','side']){
        const shot=await page.evaluate(view=>{
          const r=window.__enemyReview;
          r.setCamera(view);r.renderer.render(r.scene,r.camera);
          const error=r.renderer.getContext().getError();
          return {error,png:r.renderer.domElement.toDataURL('image/png').split(',')[1]};
        },view);
        assert.equal(shot.error,0);
        await writeFile(join(output,kind+'-'+view+'.png'),Buffer.from(shot.png,'base64'));
      }
      console.log('Reviewed '+kind+' from three angles, '+cycle.length+' frames.');
    }
    for(const [kind,sound] of [['sentry','enemySentryFire'],['mortar','enemyLob'],['pouncer','enemyGroundPound']]){
      await page.evaluate(kind=>{
        const r=window.__enemyReview;
        r.setKind(kind);r.setMotion('cycle');r.setSpeed(1.5);r.setPlaying(true);
      },kind);
      await page.waitForFunction(sound=>window.__enemyAudio.some(e=>e.sound===sound&&e.status==='play'),sound,{timeout:45000});
      await page.evaluate(()=>window.__enemyReview.setPlaying(false));
    }
    const audio=await page.evaluate(()=>({
      events:window.__enemyAudio,state:window.__enemyReview.sfx.ctx.state,
      decoded:[...window.__enemyReview.sfx.buffers.keys()].filter(k=>k.startsWith('enemy')),
    }));
    assert.equal(audio.state,'running');assert.ok(audio.decoded.length>=39);
    rows.push({phase:'studio audio',...audio});
  }
  if(!process.argv.includes('--studio-only')){
    for(const id of ['enemy-lab','jungle']){
      await go('?playtest&level='+id);
      await page.waitForFunction(id=>{
        const g=window.__game,l=g?.getLevel();
        return g?.getCurrentLevel().id===id&&!g.gameFlow.blocksGameplay&&l.enemies.length&&
          l.enemies.every(e=>e.visual.diagnostics.status!=='loading')&&g.player.grounded;
      },id);
      const game=await page.evaluate(()=>{
        const g=window.__game;
        return {id:g.getCurrentLevel().id,stamp:document.querySelector('.hud-build')?.textContent,
          native:!g.renderQualitySettings.enabled,gl:g.renderer.getContext().getError(),
          actors:g.getLevel().enemies.map(e=>({kind:e.kind,status:e.visual.diagnostics.status})),
          checkpoints:g.getLevel().checkpoints.length};
      });
      assert.equal(game.native,true);assert.equal(game.gl,0);assert.match(game.stamp,/Codex\/sol fork/);
      assert.ok(game.actors.every(a=>a.status==='ready'));
      if(id==='enemy-lab'){
        assert.deepEqual(new Set(game.actors.map(a=>a.kind)),new Set(kinds));
        assert.equal(game.checkpoints,6);
      }
      await page.screenshot({path:join(output,id+'.png')});
      rows.push({phase:'game',...game});
    }
  }
  await context.close();assert.deepEqual(errors,[]);
  console.log('PASS native enemy review. '+rows.length+' records, no browser or GL errors.');
}finally{
  await writeFile(join(output,'results.json'),JSON.stringify({base,rows,errors},null,2));
  await browser.close();
}

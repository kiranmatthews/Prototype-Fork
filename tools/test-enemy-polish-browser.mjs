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
const roster=[...kinds,'guardian','grindosaurus','angryball'];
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
  skimmer:['flare',32],shade:['stir',23],keeper:['charge',41],
  guardian:['turn',9],grindosaurus:['turn',10],angryball:['wake',16],
};
try {
  const context=await browser.newContext({viewport,deviceScaleFactor:1,
    ...(process.argv.includes('--video')?{recordVideo:{dir:output,size:viewport}}:{})});
  const page=await context.newPage();
  // Software WebGL also compiles the complete Jungle Ruins scene at native resolution.
  page.setDefaultTimeout(process.env.SOFTWARE_GL?1200000:480000);
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('sfx: failed to load enemies/'))errors.push(m.text());});
  const go=route=>page.goto(new URL(route,base).href,{waitUntil:'domcontentloaded'});
  if(!process.argv.includes('--game-only')){
    await go('tools/enemies/motion-review.html?paused=1');
    await page.waitForFunction(()=>window.__enemyReview?.getDiagnostics().assets.every(a=>a.status!=='loading'));
    assert.equal(await page.evaluate(()=>window.__enemyReview.getDiagnostics().loaded),roster.length);
    await page.locator('#play-sounds').check();
    await page.evaluate(async()=>{
      const {sfx}=window.__enemyReview;
      await sfx.prepare();
      window.__enemyAudio=[];
      sfx.onSound=e=>window.__enemyAudio.push(e);
    });
    await page.screenshot({path:join(output,'roster.png')});
    for(const kind of roster){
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
      assert.equal(cycle.action.kind,kind);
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
    // Persistent forms can be entered directly, then scrubbed back to a
    // living patrol. Check both handoffs rather than only the first pose.
    for(const [kind,motion,at,state] of [
      ['turtle','shell',49,'shell'],['ironback','shell-flung',19,'shell-flung'],
      ['moa','roast',47,'roast'],['guardian','defeat',50],['hunter','defeat',50],['burrower','defeat',49],
      ['grunt','crab-carcass',32],['grunt','crab-carcass-flung',13],
    ]){
      const {after,before,restored}=await page.evaluate(({kind,motion,at})=>{
        const r=window.__enemyReview;
        r.setKind(kind);r.setMotion(motion);r.seekFrame(at);
        const after=r.getDiagnostics();
        if(kind==='burrower'){
          const sand=r.actors.find(a=>a.kind===kind).signal;
          if(!sand.visible)throw Error('Missing closing burrow');
          const geometry=sand.mesh.geometry;
          const count=geometry.drawRange.count;
          const start=geometry.attributes.position.array.slice(0,count*3);
          r.seekFrame(82);
          if(sand.visible)throw Error('The burrow never closed');
          r.seekFrame(at);
          if(!sand.visible||geometry.drawRange.count!==count||
            !start.every((v,i)=>v===geometry.attributes.position.array[i]))throw Error('Grains changed on scrub');
        }
        r.setMotion('cycle');r.seekFrame(0);
        const before=r.getDiagnostics().assets[0];
        r.setMotion(motion);r.seekFrame(at);
        const restored=r.getDiagnostics().assets[0];
        return {after,before,restored};
      },{kind,motion,at});
      assert.equal(after.motion,motion);assert.equal(after.frame,at);
      assert.equal(before.alive,true);
      assert.equal(restored.alive,false);
      if(state)assert.equal(restored.state,state);
      assert.deepEqual(restored.rootScale,[1,1,1]);
      assert.deepEqual(restored.rootPosition,after.assets[0].rootPosition);
      rows.push({phase:'defeat',kind,motion,at,state:restored.state});
    }
    const board=await page.evaluate(()=>{
      const r=window.__enemyReview;
      r.review.showBounds=true;r.review.showSkeleton=true;
      r.setKind('grindosaurus');r.setMotion('turn');r.seekFrame(14);
      r.scene.updateMatrixWorld(true);
      const shell=r.boards.find(v=>v.id==='grindosaurus');
      const aligned=shell.skeleton.visible&&shell.contact.visible&&shell.skeleton.matrixWorld.equals(shell.body.matrixWorld);
      r.setKind('angryball');r.setMotion('brake');r.seekFrame(7);
      const stopped=r.getDiagnostics().assets[0];
      const oneAtATime=!shell.skeleton.visible;
      r.review.showBounds=false;r.review.showSkeleton=false;
      return {aligned,oneAtATime,stopped};
    });
    assert.ok(board.aligned&&board.oneAtATime);
    assert.equal(board.stopped.state,'brake');assert.ok(board.stopped.arc>0);
    rows.push({phase:'board overlays',...board});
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
    await page.evaluate(()=>{
      const r=window.__enemyReview;
      r.setPlaying(false);r.setKind('charger');r.setMotion('player-hit');r.seekFrame(21);
    });
    await page.waitForFunction(()=>window.__enemyReview?.getDiagnostics().playerDeath?.ready);
    const reactions=await page.evaluate(roster=>{
      const r=window.__enemyReview, start=window.__enemyAudio.length, samples=[];
      r.setCamera('quarter');
      const reverse=document.querySelector('#reverse-hit'), overlay=document.querySelector('#show-skeleton');
      for(const kind of roster){
        r.setKind(kind);
        const list=Array.from(document.querySelector('#enemy-state').options,o=>o.value);
        const death=list.includes('shell')?'shell':list.includes('roast')?'roast':'defeat';
        if(!list.includes(death)||!list.includes('player-hit'))throw Error('Missing defeat on '+kind);
        r.setMotion(death);r.seekFrame(22);
        const ko=r.getDiagnostics().assets[0];
        if(ko.alive||!ko.rootPosition.every(Number.isFinite))throw Error('Bad knockout on '+kind);
        for(const state of list.filter(v=>v.startsWith('player-'))){
          r.setMotion(state);r.seekFrame(18);
          const first=r.getDiagnostics().playerDeath;
          const peak={...first};
          if(!first.ready||first.joints<15||!Number.isFinite(first.top)||first.top<.65)throw Error('Bad body on '+kind);
          reverse.click();overlay.click();
          const second=r.getDiagnostics().playerDeath;
          if(second.bearing!==-peak.bearing)throw Error('Mirrored strike is wrong for '+kind);
          if(r.actors.some(a=>a.group.visible||a.signal?.mesh.visible)||r.boards.some(b=>b.root.visible))throw Error('Actor leak on '+kind);
          r.seekFrame(92);
          const end={...r.getDiagnostics().playerDeath};
          if(!(end.bottom>-.01&&end.bottom<.09&&end.top>.27))throw Error('Not on the ground '+kind);
          overlay.click();reverse.click();r.seekFrame(18);
          if(Math.abs(r.getDiagnostics().playerDeath.top-peak.top)>.005)throw Error('Replay drift on '+kind);
          samples.push({kind,state,hit:peak.hit,top:peak.top,final:end.top});
        }
      }
      r.setMotion('cycle');r.setKind('all');
      if(r.getDiagnostics().playerDeath||r.scene.getObjectByName('Enemy reaction study').visible)throw Error('Player remained on stage');
      return {samples,extraSounds:window.__enemyAudio.length-start};
    },roster);
    assert.equal(new Set(reactions.samples.map(r=>r.hit)).size,34);
    assert.equal(reactions.extraSounds,0,'scrubbing is silent');
    rows.push({phase:'fatal reactions',...reactions});
    // Cover normal, persistent, mounted, and paired special vs body outcomes.
    const paired=await page.evaluate(roster=>{
      const r=window.__enemyReview, button=document.querySelector('#compare-outcomes');
      const start=window.__enemyAudio.length,entries=[];
      for(const id of roster){
        r.setKind(id);
        for(const motion of Array.from(document.querySelector('#enemy-state').options,o=>o.value).filter(m=>m.startsWith('compare'))){
          r.setMotion(motion);r.seekFrame(24);
          const d=r.getDiagnostics(), enemy=d.assets[0], rider=d.playerDeath;
          if(!d.comparison||enemy?.kind!==id||enemy.alive||!rider?.ready||Math.abs(rider.elapsed-.4)>1e-5)
            throw Error('Wrong comparison frame on '+id);
          if(id==='moa'&&enemy.state!=='roast'||['ironback','turtle'].includes(id)&&enemy.state!=='shell')
            throw Error('Lost persistent form on '+id);
          entries.push([id,rider.hit]);
        }
      }
      r.setKind('hunter');r.setMotion('player-contact');r.seekFrame(25);
      button.click();
      const paired=r.getDiagnostics();
      if(!paired.comparison||paired.frame!==25||paired.playerDeath.hit!=='hunter')throw Error('Lost contact on compare');
      r.drawReview();
      if(r.renderer.getScissorTest()||r.renderer.getContext().getError())throw Error('Comparison did not restore the viewport');
      button.click();
      const solo=r.getDiagnostics();
      if(solo.comparison||solo.frame!==25||solo.motion!=='player-contact'||solo.assets.length)throw Error('Lost rider on compare exit');
      if(window.__enemyAudio.length!==start)throw Error('Comparison seek must be silent');
      return entries;
    },roster);
    assert.equal(new Set(paired.map(a=>a[1])).size,34);
    rows.push({phase:'paired finishes',paired});
    console.log('PASS paired views of all '+paired.length+' reactions and contact toggles.');
    const start=await page.evaluate(()=>{
      const r=window.__enemyReview;
      r.setKind('charger');r.setMotion('player-hit');r.setSpeed(1);r.setPlaying(true);
      return window.__enemyAudio.length;
    });
    await page.waitForFunction(start=>window.__enemyAudio.slice(start).some(e=>e.sound==='enemyBullStep'&&e.status==='play'),start,{timeout:90000});
    const sounds=await page.evaluate(start=>{
      window.__enemyReview.setPlaying(false);
      return window.__enemyAudio.slice(start).filter(e=>e.status==='play').map(e=>e.sound);
    },start);
    assert.deepEqual(sounds.slice(0,3),['death','woosh','enemyBullStep']);
    rows.push({phase:'fatal playback',sounds});
    await page.evaluate(()=>{
      const r=window.__enemyReview;
      r.setMotion('compare');r.seekFrame(21);r.setCamera('quarter');
    });
    await page.screenshot({path:join(output,'paired-defeats.png')});
    for(const [kind,frame] of [['charger',21],['hunter',20],['grunt',61],['pouncer',21]]){
      await page.evaluate(({kind,frame})=>{
        const r=window.__enemyReview;
        r.setKind(kind);r.setMotion('player-hit');r.setCamera('quarter');r.seekFrame(frame);
      },{kind,frame});
      await page.screenshot({path:join(output,kind+'-reaction.png')});
    }
  }
  if(!process.argv.includes('--studio-only')){
    for(const id of ['enemy-lab','jungle']){
      console.log('Opening '+id+' at native resolution.');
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
          checkpoints:g.getLevel().checkpoints.length,
          spines:g.getLevel().grindosauri.map(e=>e.visual.diagnostics.status),
          balls:g.getLevel().angryBalls.map(e=>e.mesh.userData.assetReady)};
      });
      assert.equal(game.native,true);assert.equal(game.gl,0);assert.match(game.stamp,/Codex\/sol fork/);
      assert.ok(game.actors.every(a=>a.status==='ready'));
      if(id==='enemy-lab'){
        assert.deepEqual(new Set(game.actors.map(a=>a.kind)),new Set(kinds));
        assert.equal(game.checkpoints,9);
        assert.deepEqual(game.spines,['ready']);assert.deepEqual(game.balls,[true]);
      }
      await page.screenshot({path:join(output,id+'.png')});
      rows.push({phase:'game',...game});
      console.log('Ready '+id+' at native resolution with '+game.actors.length+' regular actors and build '+game.stamp);
      if(id==='enemy-lab'){
        // Use a real body on the wharf. The approach is staged to remove
        // differences in browser frame rate and the crab's patrol phase.
        const collision=await page.evaluate(()=>{
          const g=window.__game,p=g.player,l=g.getLevel(),crab=l.enemies.find(e=>e.kind==='grunt');
          const at=crab.mind.contactBox.getCenter(crab.group.position.clone());
          p.pos.copy(at);p.pos.y=crab.baseY;p.prevPos.copy(p.pos);
          p.playerBox.copy(crab.mind.contactBox);
          p.invulnTimer=1;p.uberTimer=0;
          p.collide(l);
          const protectedHit=p.state!=='dead'&&!p.enemyDeath;
          p.invulnTimer=0;
          p.collide(l);
          return {protectedHit,state:p.state,hit:p.enemyDeath?.hit};
        });
        assert.deepEqual(collision,{protectedHit:true,state:'dead',hit:'grunt'});
        await page.waitForFunction(()=>window.__game.player.enemyDeath?.elapsed>.29);
        const result=await page.evaluate(()=>{
          const p=window.__game.player;
          return {...p.deathPresentationDiagnostics,hit:p.enemyDeath?.hit,
            fade:Number(getComputedStyle(document.querySelector('.hud-fade')).opacity)};
        });
        assert.equal(result.hit,'grunt');
        assert.equal(result.fade,0,'a slow GPU cannot hide the impact early');
        await page.screenshot({path:join(output,'pinched-ankle.png')});
        await page.waitForFunction(()=>{
          const p=window.__game.player;
          return !p.enemyDeath&&p.state==='ride'&&p.grounded&&p.pos.z>-1;
        });
        assert.equal(await page.evaluate(()=>window.__game.player.deathPresentationDiagnostics.enemy),null);
        await page.waitForFunction(()=>Number(getComputedStyle(document.querySelector('.hud-fade')).opacity)<.001);
        rows.push({phase:'crab impact and reset',...result});
        console.log('PASS visible Pinched ankle and checkpoint respawn.');
      }
    }
  }
  await context.close();assert.deepEqual(errors,[]);
  console.log('PASS native enemy review. '+rows.length+' records, no browser or GL errors.');
}finally{
  await writeFile(join(output,'results.json'),JSON.stringify({base,rows,errors},null,2));
  await browser.close();
}

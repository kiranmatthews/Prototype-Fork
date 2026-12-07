import assert from 'node:assert/strict';

export async function checkPad(page, root, start, atStart) {
  const hint = page.locator('.storm-replay-ui button');
  const onPad = () => page.waitForFunction(() => {
    const hint = document.querySelector('.storm-replay-ui');
    return hint && !hint.hidden && !hint.firstChild.disabled && Number(hint.style.opacity) >= .98;
  });
  await onPad();
  for (const [family, label] of [['DualSense Wireless Controller','Triangle'],['Xbox Wireless Controller','Y'],
    ['Nintendo Switch Pro Controller','X'],['Steam Deck Controller','Y'],[null,'E']]) {
    await page.evaluate(pad => { window.stormTestPad = pad; }, family);
    await page.waitForFunction(label => document.querySelector('.storm-replay-ui .input-glyph')?.getAttribute('aria-label') === label, label);
  }
  await page.evaluate(() => { window.stormTestVoice = false; });
  await page.keyboard.press('e');
  await start.waitFor({state:'visible'});
  await page.keyboard.press('Escape');
  await atStart('beachfront');
  await onPad();
  // Watch the rendered alpha while walking off the physical pad.
  await page.evaluate(() => {
    window.stormPadAlpha = [];
    const record = () => {
      const hint = document.querySelector('.storm-replay-ui');
      window.stormPadAlpha.push(Number(hint.style.opacity));
      if (!hint.hidden && window.stormPadAlpha.length < 600) requestAnimationFrame(record);
    };
    requestAnimationFrame(record);
  });
  await page.keyboard.down('w');
  try { await hint.waitFor({state:'hidden', timeout:12000}); } finally { await page.keyboard.up('w'); }
  const departure = await page.evaluate(() => {
    const g = window.__game, p = g.player.pos, pad = g.getLevel().startWarpPosition;
    return {distance: Math.hypot(p.x-pad.x,p.z-pad.z), faded: window.stormPadAlpha.some(a=>a>.01 && a<.99)};
  });
  assert.ok(departure.distance > 1.6 && departure.faded, JSON.stringify(departure));
  await page.keyboard.press('e');
  assert.equal(await root.count(), 0);
  await page.evaluate(() => { const g=window.__game; g.player.respawn(g.getLevel(),true,true); window.stormTestPad='DualSense Wireless Controller'; });
  await onPad();
  if (process.env.STORM_PAD_CAPTURE) await page.screenshot({path:process.env.STORM_PAD_CAPTURE});
  await page.evaluate(() => {window.stormTestNorth=true;});
  await start.waitFor({state:'visible'});
  await page.evaluate(() => {window.stormTestNorth=false;});
  await page.waitForFunction(()=>!window.__game.input.grindHeld);
  await page.evaluate(() => {window.stormTestNorth=true;});
  await atStart('beachfront');
  await onPad();
  // Holding the same button after Skip cannot reopen the scene.
  assert.equal(await root.count(), 0);
  await page.evaluate(() => {window.stormTestNorth=false;window.stormTestPad=null;});
  return departure;
}

export async function checkComparison(page, url, root, start, atStart) {
  await page.evaluate(async () => {window.stormTestVoice=false;await window.__game.openCharacterLab();});
  await page.getByRole('button',{name:'Compare takes'}).click();
  await start.waitFor({state:'visible'});
  assert.equal(await root.getAttribute('data-take'),'avatar');
  await page.keyboard.press('Escape');
  await atStart('beachfront');
  const link=new URL(url);link.searchParams.set('take','avatar');
  await page.goto(link.href,{waitUntil:'commit'});
  await start.waitFor({state:'visible',timeout:180000});
  assert.equal(await root.getAttribute('data-take'),'avatar');
  await start.click();
  await page.waitForFunction(()=>{const a=document.querySelector('.storm-dialogue-ui audio');if(a.currentTime>.08){a.pause();return true}return false});
  const result=await page.evaluate(async ()=>{
    const g=window.__game, root=document.querySelector('.storm-dialogue-ui'), audio=root.querySelector('audio');
    const head=await g.player.loadStormHead(), skin=head.root.getObjectByName('Storm-head'), neck=g.player.riderRef.getObjectByName('neck');
    const ears=['L','R'].map(s=>head.root.getObjectByName('Storm-ear-'+s));
    const v=g.player.pos.clone(), world=n=>n.getWorldPosition(v.clone());
    const mid=()=>neck.worldToLocal(world(ears[0]).lerp(world(ears[1]),.5));
    const ref=mid(), clock=audio.currentSrc, cam=g.camera.matrixWorld.toArray().join(',');
    const wait=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    const next=root.querySelector('[aria-label="Next take"]');
    const stats={};
    for(const name of ['avatar','audio','kling','avatar']){
      if(root.dataset.take!==name)throw Error('unexpected take '+root.dataset.take);
      const wrist=s=>g.player.riderRef.getObjectByName('wrist-'+s), shoulder=s=>g.player.riderRef.getObjectByName('shoulder-'+s);
      const rel=(from,to)=>world(to).sub(world(from));
      const home=shoulder('left').parent.parent.parent.parent;
      const measures={};let drift=0,minSmile=1,high=-10,cross=0,maxAbove=0,settledHands=-10;
      for(let i=0;i<277;i++){
        audio.currentTime=i/30;await wait();
        const rootMid=mid();drift=Math.max(drift,rootMid.distanceTo(ref));
        for(const s of ['left','right']){
          const a=home.worldToLocal(world(wrist(s))), b=home.worldToLocal(world(shoulder(s)));
          high=Math.max(high,a.y-b.y);
          if(i>264)settledHands=Math.max(settledHands,a.y-b.y);
          if(s==='left')cross=Math.max(cross,-a.x);
        }
        if(i===55)maxAbove=Math.min(rel(shoulder('left'),wrist('left')).y,rel(shoulder('right'),wrist('right')).y);
        if(i<15||i>264)minSmile=Math.min(minSmile,skin.morphTargetInfluences[skin.morphTargetDictionary.Face_Smile]);
        if(i===55||i===197||i===211)measures[i]=[...skin.morphTargetInfluences,...wrist('left').quaternion.toArray(),...neck.parent.quaternion.toArray()];
      }
      if(cam!==g.camera.matrixWorld.toArray().join(',')||audio.currentSrc!==clock)throw Error('camera or voice changed');
      if(stats[name]){
        for(const i of [55,197,211])if(measures[i].some((n,k)=>Math.abs(n-stats[name].measures[i][k])>.0001))throw Error('previous take leaked into '+name);
      }
      stats[name]={drift,minSmile,high,cross,maxAbove,settledHands,measures};
      const saved=audio.currentTime;next.click();
      if(audio.currentTime!==saved||!audio.paused)throw Error('switching moved the playhead');
    }
    const difference=(a,b)=>Math.max(...[55,197,211].flatMap(i=>stats[a].measures[i].slice(0,skin.morphTargetInfluences.length).map((w,k)=>Math.abs(w-stats[b].measures[i][k]))));
    const facialDifferences=[difference('audio','kling'),difference('audio','avatar'),difference('kling','avatar')];
    for(const v of Object.values(stats))delete v.measures;
    return {takes:stats,facialDifferences};
  });
  for(const stats of Object.values(result.takes))assert.ok(stats.drift<1e-5 && stats.minSmile>.6,JSON.stringify(result));
  assert.ok(result.takes.avatar.maxAbove>.16 && result.takes.avatar.cross>.06,JSON.stringify(result));
  assert.ok(result.takes.avatar.settledHands<-.28,'both hands settle below the rib cage during the closing smile');
  assert.ok(result.takes.avatar.high > result.takes.audio.high + .25,JSON.stringify(result));
  assert.ok(result.facialDifferences.every(n=>n>.10),JSON.stringify(result));
  await page.keyboard.press('ArrowLeft');
  assert.equal(await root.getAttribute('data-take'),'avatar');
  await page.keyboard.press('r');
  await page.waitForFunction(()=>{const a=document.querySelector('.storm-dialogue-ui audio');return !a.paused && a.currentTime>.12 && a.currentTime<1});
  await page.keyboard.press('Escape');
  await atStart('beachfront');
  await page.waitForFunction(()=>!document.querySelector('.storm-replay-ui')?.hidden);
  await page.locator('.storm-replay-ui button').click();
  await root.waitFor();
  assert.equal(await root.getAttribute('data-take'),'avatar');
  await page.keyboard.press('Escape');
  await atStart('beachfront');
  return result;
}

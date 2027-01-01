// Goal changes, copying a park and resuming the source in a fresh profile.
import assert from 'node:assert/strict';
import { withPlatformCourse } from './editor-platform-browser.mjs';

const data = {v:1,name:'Exit goal lab',spawn:[0,.1,4],killY:-30,components:[
  {t:'platform',p:[0,-.5,-7],s:[24,1,44]}, {t:'gate',p:[0,0,-22]},
  {t:'clock',p:[5,0,1]}, {t:'comboorb',p:[-5,0,1]},
  {t:'wumpa',p:[-4,1,-6]}, {t:'wumpa',p:[-4,1,-12]},
  {t:'crystal',p:[3,0,-9]},
]};

await withPlatformCourse(data,{visible:true}, async ({page,panel,button,api,frame,ready,id}) => {
  await panel.waitFor();
  await api('view','player');
  const initial = await api('context');
  assert.equal(initial.level,id);
  assert.ok(initial.courseOptions.copyAsPark);
  assert.equal(initial.courseSettings.objective,'standard');
  await assert.rejects(api('copyAsPark'));
  await assert.rejects(api('copyAsPark',id+'-stale'),/Course changed/);
  const project = async () => {
    await button('PROJECT').click();
    const env = panel.locator('.ed-environment');
    if (!await env.evaluate(el=>el.open)) await env.locator('summary').click();
  };
  const choice = label => panel.getByLabel(label,{exact:true});
  await project();
  assert.ok(initial.courseOptions.sky.includes('sunset'));
  const trial = await api('editCourse',{goldTime:36, silverTime:45, bronzeTime:53,gasTorches:true},id);
  assert.ok(trial.courseSettings.customMedals);
  assert.equal(await choice('Gold medal time (seconds)').inputValue(),'36');
  assert.equal(await choice('gas flames on torches').inputValue(),'on');
  await assert.rejects(api('editCourse',{silverTime:50,bronzeTime:40,gasTorches:false},id));
  assert.equal((await api('context')).courseSettings.gasTorches,true);
  await api('undo');
  assert.equal((await api('context')).courseSettings.customMedals,false);
  await choice('beginner rules').selectOption('on');
  await frame();
  assert.equal(await page.evaluate(()=>__game.getLevel().gentle),true);
  await choice('exit goal').selectOption('archive');
  await frame();
  const extra = await api('create',{type:'crystal',x:4,y:0,z:-14},id);
  assert.equal(extra.courseSettings.objective,'archive');
  const status = () => page.evaluate(()=>{
    const level=__game.getLevel(), g=level.skateCollectathon;
    return [level.skatepark,g?.mode,g?.tokens.length,g?.exitReady];
  });
  assert.deepEqual(await status(),[false,'archive',2,true]);
  assert.ok(!extra.courseOptions.objective.includes('standard'));
  await assert.rejects(api('editCourse',{objective:'standard',spawnX:5},id));
  const locked = await api('editCourse',{objective:'challenge',gentle:false},id);
  assert.equal(locked.courseSettings.spawnX,0);
  await frame();
  assert.deepEqual(await status(),[false,'crystals',2,false]);
  await api('undo');
  assert.deepEqual(await status(),[false,'archive',2,true]);
  await api('undo');
  await api('editCourse',{objective:'standard',gentle:false},id);
  assert.ok((await api('save')).saved);
  console.log('PASS independent crystal goals, safe transitions and undo');

  const left=(await api('create',{type:'rail',x:-3,y:1,z:-9},id)).index;
  const right=(await api('duplicate',left,[6,0,0],id)).index;
  await api('view','y');
  await api('inspect',[left,right],true);
  await project();
  await button('fork selected rails').click();
  await frame();
  const branches=await api('railForks',id);
  assert.deepEqual(branches.forks[0].paths,[[left],[right]]);
  assert.equal((await api('context')).railForkCount,1);
  assert.ok(await page.evaluate(()=>__game.editor.forkGuide?.parent?.visible &&
    __game.getLevel().railChoices.paths.length===2));
  await assert.rejects(api('editRailFork',{index:0,remove:true},id+'-stale'),/Course changed/);
  await assert.rejects(api('editRailFork',{index:0,paths:[[left],[left]]},id));
  await assert.rejects(api('remove',right,id));
  assert.deepEqual(await api('railForks',id),branches);
  await api('editRailFork',{index:0,from:[0,0,1],to:[0,0,-19]},id);
  assert.deepEqual((await api('railForks',id)).forks[0].from,[0,0,1]);
  if (process.env.EDITOR_SCREENSHOT) {
    await choice('branch').scrollIntoViewIfNeeded();
    await page.screenshot({path:process.env.EDITOR_SCREENSHOT.replace(/\.png$/,'-fork.png')});
  }
  await api('editRailFork',{index:0,remove:true},id);
  await api('undo');
  assert.equal((await api('context')).railForkCount,1);
  await api('redo');
  assert.equal(await api('railForks',id),null);
  await api('remove',[left,right],id);
  await api('view','player');
  console.log('PASS rail fork, steering guide, link protection, history and assembly removal');

  await project();
  await button('add chase').click();
  await frame();
  assert.equal((await api('chase',id)).path.length,2);
  await assert.rejects(api('editChase',{speed:10,radius:15},id));
  assert.equal((await api('chase',id)).speed,8);
  const chase=await api('editChase',{path:[[0,0,16],[0,0,-60],[6,1,-145]],speed:9},id);
  assert.equal(chase.chaseNodes,3);
  await api('view','y');
  await frame();
  assert.ok(await page.evaluate(()=>{
    const editor=__game.editor;
    return editor.pursuitGuide?.parent?.visible && __game.getLevel().boulder?.course?.actors.length===1;
  }));
  await project();
  await button('add refuge').click();
  await frame();
  assert.equal((await api('chase',id)).shelters.length,1);
  await choice('pace per run').selectOption('on');
  await api('editChase',{paces:[8,12]},id);
  await frame();
  assert.deepEqual(await page.evaluate(()=>__game.getLevel().boulder.course.actors.map(a=>a.pace)),[8,12]);
  if (process.env.EDITOR_SCREENSHOT) {
    await choice('pace per run').scrollIntoViewIfNeeded();
    await page.screenshot({path:process.env.EDITOR_SCREENSHOT.replace(/\.png$/,'-chase.png')});
  }
  await api('editChase',{remove:true},id);
  assert.equal(await api('chase',id),null);
  await api('undo');
  assert.deepEqual((await api('chase',id)).paces,[8,12]);
  await api('redo');
  assert.equal(await api('chase',id),null);
  await api('view','player');
  console.log('PASS pursuit placement, work-view path, refuges, validation and history');

  await project();
  await button('add kite route').click();
  await frame();
  const first = await api('kite',id);
  assert.ok(first.pickup>0 && first.release>first.pickup);
  assert.ok(await page.evaluate(()=>__game.player.kiteVisual.moored));
  await assert.rejects(api('editKite',{remove:true},id+'-stale'),/Course changed/);
  await assert.rejects(api('editKite',{release:first.pickup},id));
  assert.deepEqual(await api('kite',id),first);
  await button('add flight').click();
  await choice('wait for beat').selectOption('on');
  const timed = await api('kite',id);
  assert.equal(timed.flights.length,1);
  assert.equal(timed.pulse[0],2);
  const flight=await api('editKite',{speeds:[[0,12],[17,15]],wind:.2},id);
  assert.ok(flight.kiteTow && flight.kiteNodes===2 && !flight.courseOptions.copyAsPark);
  await api('view','y');
  await project();
  await frame();
  assert.ok(await page.evaluate(()=>__game.editor.towGuide?.parent?.visible &&
    __game.getLevel().kiteRoute.cruise(17)===15));
  if (process.env.EDITOR_SCREENSHOT) {
    await choice('kite start').scrollIntoViewIfNeeded();
    await page.screenshot({path:process.env.EDITOR_SCREENSHOT.replace(/\.png$/,'-kite.png')});
  }
  await api('editKite',{remove:true},id);
  await api('undo');
  assert.deepEqual((await api('kite',id)).speeds,[[0,12],[17,15]]);
  await api('redo');
  assert.equal(await api('kite',id),null);
  await api('view','player');
  console.log('PASS kite pickup, flight, speed profile, guide, stale protection and history');

  await project();
  const jump=() => choice('Jump to course settings');
  await jump().selectOption('DOWNHILL ROAD');
  await button('add downhill road').click();
  await frame();
  const lane = await api('context');
  assert.equal(lane.roadNodes.length,3);
  assert.ok(lane.downhill && lane.roadLength>0);
  await assert.rejects(api('editDownhill',{halfWidth:1},id));
  await assert.rejects(api('editDownhill',{remove:true},id+'-stale'),/Course changed/);
  const middle = lane.roadNodes[1];
  await api('edit',{roadWidth:14},middle,id);
  assert.equal(await page.evaluate(()=>{
    const road=__game.getLevel().downhillRoad;
    return road.halfWidthAt(road.length/2);
  }),7);
  await api('view','y');
  await project();
  await button('add golf cart').click();
  await choice('cart direction').selectOption('down');
  await button('add rockfall').click();
  await button('add road cones').click();
  await frame();
  const road=await api('downhill',id);
  assert.deepEqual(road.traffic.map(m=>m.kind),['cart','stones','cones']);
  assert.equal(road.traffic[0].way,'down');
  assert.ok(await page.evaluate(async ()=>{
    const v=__game.getLevel().roadTraffic;
    await v.ready;
    return !!__game.editor.roadGuide?.parent?.visible && v.rules.carts.length===1 &&
       v.rules.stones.length===1 && v.rules.cones.length>0 && v.carts.length===1;
  }));
  if (process.env.EDITOR_SCREENSHOT) {
    await choice('traffic').scrollIntoViewIfNeeded();
    await page.screenshot({path:process.env.EDITOR_SCREENSHOT.replace(/\.png$/,'-road.png')});
  }
  await api('editDownhill',{remove:true},id);
  assert.equal(await api('downhill',id),null);
  assert.deepEqual((await api('context')).roadNodes,lane.roadNodes);
  for (let i=0;i<8 && (await api('context')).roadNodes.length;i++) await api('undo');
  assert.equal((await api('context')).roadNodes.length,0);
  await api('view','player');
  console.log('PASS downhill nodes, width override, traffic models, guide, validation and history');

  const park = await api('copyAsPark',id);
  assert.notEqual(park.level,id);
  assert.equal(park.courseOptions.copyAsPark,false);
  assert.ok(park.courseOptions.objective.includes('tokens'));
  await assert.rejects(api('editCourse',{objective:'tokens'},id),/Course changed/);
  await api('editCourse',{objective:'tokens'},park.level);
  await frame();
  assert.deepEqual(await status(),[true,'tokens',2,false]);
  const saved = await api('save');
  assert.ok(saved.saved && saved.storageHealthy);
  const reopen = async level => {
    const url = new URL(page.url());
    url.searchParams.set('level',level);
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    await ready();
    assert.equal((await api('context')).level,level);
    return page.evaluate(()=>__game.editor.data.components.map(c=>c.t));
  };
  const parkTypes = await reopen(park.level);
  assert.ok(!parkTypes.includes('clock') && !parkTypes.includes('comboorb'));
  assert.deepEqual(await status(),[true,'tokens',2,false]);
  await project();
  assert.equal(await choice('exit goal').inputValue(),'tokens');
  if (process.env.EDITOR_SCREENSHOT) {
    await choice('exit goal').scrollIntoViewIfNeeded();
    await page.screenshot({path:process.env.EDITOR_SCREENSHOT});
  }
  assert.deepEqual(await reopen(id),data.components.map(c=>c.t));
  assert.equal((await api('context')).courseSettings.objective,'standard');
  assert.equal(await page.evaluate(()=>__game.getLevel().skatepark),false);
  console.log('PASS park copy, token goal, stale edits, storage and independent source reload');
});

// Actual debug toggle, DOM/CRT announcement policy and ordinary loop-course exit.
// Fixture placement isolates finish admission; test-loop-ride covers traversal.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.argv[2]||'http://127.0.0.1:5187/';
const output=process.env.ANNOUNCEMENTS_OUTPUT||'/private/tmp/gameplay-announcements';
const full=process.env.ANNOUNCEMENTS_FULL!=='0';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const report={base,full,errors:[]};
try {
  const page=await browser.newPage({viewport:{width:1600,height:1000},deviceScaleFactor:1});
  page.setDefaultTimeout(120000);
  await page.addInitScript(()=>localStorage.setItem('solProtoDebugChrome','hidden'));
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
  await page.goto(new URL(`?playtest&level=waterpark${full?'':'&lite'}`,base).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__game?.getCurrentLevel().id==='waterpark'&&!window.__game.gameFlow.blocksGameplay);
  if(full)await page.evaluate(()=>window.__game.renderQualitySettings.setRegularResolution(null));
  report.hidden=await page.evaluate(()=>{
    const {ui,gameFlow}=window.__game;
    ui.showDebugMessage('editor','DIAGNOSTIC NOTICE','Hidden during normal play',0);
    ui.restoreMessage({source:'editor',generation:0,title:'RESTORED NOTICE',sub:'Still hidden',remainingMs:2000});
    ui.showDeathScreen(true);
    return {debug:gameFlow.developerChromeVisible,message:ui.captureMessage(),timer:ui.msgTimer??null,
      display:getComputedStyle(document.querySelector('.hud-msg')).display,
      legacyDeath:getComputedStyle(document.querySelector('.hud-death')).display};
  });
  assert.deepEqual(report.hidden,{debug:false,message:null,timer:null,display:'none',legacyDeath:'none'});
  // The Canvas painter must also refuse explicit frames that bypass the DOM.
  report.canvas=await page.evaluate(()=>{
    const surface=window.__game.ui.gameHudSurface,draw=surface.drawRooInRect;
    const titles=[];surface.drawRooInRect=function(ctx,text,...args){titles.push(text);return draw.call(this,ctx,text,...args);};
    try {
      const probe=debugMessages=>{
        titles.length=0;
        surface.paintMessage(surface.context,new Map(),1600,1000,{debugMessages,message:{title:'EXPLICIT NOTICE',sub:''}});
        surface.paintDeath(surface.context,new Map(),1600,1000,{debugMessages,death:{title:'LEGACY NOTICE',sub:''}});
        return [...titles];
      };
      return {default:probe(undefined),hidden:probe(false),debug:probe(true)};
    }finally{surface.drawRooInRect=draw;}
  });
  assert.deepEqual(report.canvas.default,[]);assert.deepEqual(report.canvas.hidden,[]);
  assert.ok(report.canvas.debug.includes('EXPLICIT NOTICE')&&report.canvas.debug.includes('LEGACY NOTICE'));
  await page.keyboard.press('KeyM');
  await page.waitForFunction(()=>window.__game.gameFlow.developerChromeVisible);
  await page.evaluate(()=>{
    const ui=window.__game.ui,show=ui.showDebugMessage;
    window.__debugActions=[];
    ui.showDebugMessage=function(source,...args){
      window.__debugActions.push(source);
      return show.call(this,source,...args);
    };
  });
  await page.keyboard.press('KeyL');
  // (the warp is carried out by the next fixed step, which a replay records: its plate is asked for there, a
  // frame away however slowly the page draws; at full render without a GPU that is seconds)
  assert.ok(await page.waitForFunction(()=>window.__debugActions.includes('checkpoint-skip'),null,{timeout:60000}).then(()=>true,()=>false),'A real debug checkpoint skip can request a plate');
  await page.evaluate(()=>{
    const {ui}=window.__game,surface=ui.gameHudSurface,draw=surface.drawRooInRect;
    window.__noticeDraws=0;window.__restoreNoticePainter=()=>{surface.drawRooInRect=draw;};
    surface.drawRooInRect=function(ctx,text,...args){if(text==='DIAGNOSTIC NOTICE')window.__noticeDraws++;return draw.call(this,ctx,text,...args);};
    ui.showDebugMessage('editor','DIAGNOSTIC NOTICE','Only visible with debug enabled',60000);
    window.__savedNotice=ui.captureMessage();
  });
  // RooLabel commits its text on the next animation frame. Lite exposes that
  // live DOM; exercise the equivalent UI-owned CRT frame after the commit.
  await page.waitForFunction(()=>document.querySelector('.hud-msg-title')?.textContent==='DIAGNOSTIC NOTICE');
  await page.evaluate(()=>window.__game.ui.drawGameHud(window.__game.renderer,{width:1600,height:1000},null));
  report.debug=await page.evaluate(()=>({state:window.__game.ui.captureMessage(),painted:window.__noticeDraws,display:getComputedStyle(document.querySelector('.hud-msg')).display,
    enabled:window.__game.ui.debugMessagesEnabled,title:document.querySelector('.hud-msg-title')?.textContent,
    rect:document.querySelector('.hud-msg').getBoundingClientRect().toJSON()}));
  assert.equal(report.debug.state.title,'DIAGNOSTIC NOTICE');assert.equal(report.debug.display,'block');
  await page.screenshot({path:`${output}/debug-only.png`});
  assert.ok(report.debug.painted>0,JSON.stringify(report.debug));
  await page.keyboard.press('KeyM');
  await page.waitForFunction(()=>!window.__game.gameFlow.developerChromeVisible);
  report.cleared=await page.evaluate(()=>{
    const {ui}=window.__game;window.__restoreNoticePainter();
    ui.restoreMessage(window.__savedNotice);
    return {state:ui.captureMessage(),timer:ui.msgTimer??null,display:getComputedStyle(document.querySelector('.hud-msg')).display};
  });
  assert.deepEqual(report.cleared,{state:null,timer:null,display:'none'});
  await page.keyboard.press('KeyM');
  assert.equal(await page.evaluate(()=>{
    const ui=window.__game.ui;
    ui.restoreMessage(window.__savedNotice);
    return ui.captureMessage();
  }),null,'A snapshot from an earlier debug session cannot replay when debug reopens');
  await page.keyboard.press('KeyM');
  await page.keyboard.press('KeyP');
  await page.waitForFunction(()=>window.__game.gameFlow.currentScreen==='pause');
  report.pause=await page.evaluate(()=>window.__game.gameFlow.currentScreen);
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!window.__game.gameFlow.blocksGameplay);
  await page.screenshot({path:`${output}/normal-play.png`});
  await page.evaluate(()=>{
    const {player:p,getLevel}=window.__game,l=getLevel();
    window.__courseHints=[];const hint=p.onCourseHint;
    p.onCourseHint=(title,sub)=>{window.__courseHints.push(title);hint(title,sub);};
    // Approach the real finish on its supported deck without riding any loop.
    p.respawn(l,true,false,{position:p.pos.clone().set(60,-164.9,-1052),heading:p.camDir.clone().set(0,0,-1)});
    p.snapRenderInterpolation();
  });
  await page.keyboard.down('Space');await page.keyboard.down('ArrowUp');
  try{await page.waitForFunction(()=>window.__game.player.state==='finished',null,{timeout:15000});}
  finally{await page.keyboard.up('ArrowUp');await page.keyboard.up('Space');}
  report.finish=await page.evaluate(()=>({state:window.__game.player.state,loops:window.__game.player.loopStatus.completed,hints:window.__courseHints}));
  assert.deepEqual(report.finish,{state:'finished',loops:0,hints:[]});
  await page.waitForFunction(()=>window.__game.gameFlow.currentScreen==='results'&&!window.__game.gameFlow.transitionActive);
  report.results=await page.evaluate(()=>({screen:window.__game.gameFlow.currentScreen,message:window.__game.ui.captureMessage(),stamp:document.querySelector('.hud-build')?.textContent}));
  assert.equal(report.results.message,null);assert.match(report.results.stamp,/Codex\/sol fork/);
  await page.screenshot({path:`${output}/ordinary-results.png`});
  // Import an actual legacy loop through the file UI and inspect its saved/editor forms.
  report.legacy=await page.evaluate(()=>{
    const g=window.__game,level=g.getLevel(),data=level.captureData();
    const loop=data.components.find(c=>c.loopRadius!==undefined);
    const gate=data.components.find(c=>c.t==='gate');
    const {x,y,z}=level.spawnPos;
    data.name='Legacy riding loop';
    data.components=[{t:'platform',p:[x,y-1,z],s:[18,2,18]}, {...loop,loopRequired:true},gate];
    g.ui.onLevelImport(JSON.stringify(data),'legacy-loop.json');
    const entry=g.getCurrentLevel();
    const saved=JSON.parse(localStorage.getItem('solProtoUserLevels')||'[]').find(e=>e.id===entry.id);
    const imported=saved?.data.components.find(c=>c.loopRadius!==undefined);
    if (!imported) throw Error('Loop missing from imported library entry');
    return {id:entry.id,name:entry.name,radius:imported.loopRadius,locked:'loopRequired' in imported,
      geometryPreserved:loop.vertices.length>0&&JSON.stringify(imported.vertices)===JSON.stringify(loop.vertices)};
  });
  assert.equal(report.legacy.name,'Legacy riding loop');
  assert.ok(report.legacy.radius>0&&report.legacy.geometryPreserved);
  assert.equal(report.legacy.locked,false);
  await page.evaluate(id=>{
    const entries=JSON.parse(localStorage.getItem('solProtoUserLevels'));
    entries.find(e=>e.id===id).data.components.find(c=>c.loopRadius!==undefined).loopRequired=true;
    localStorage.setItem('solProtoUserLevels',JSON.stringify(entries));
  },report.legacy.id);
  await page.goto(new URL('?playtest&level='+report.legacy.id,base).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(id=>window.__game?.getCurrentLevel().id===id,report.legacy.id);
  await page.evaluate(()=>window.__game.openEditor());
  await page.waitForFunction(()=>window.__game.editor.active);
  report.editor=await page.evaluate(()=>{
    const ed=window.__game.editor;
    const index=ed.data.components.findIndex(c=>c.loopRadius!==undefined);
    ed.select(index);
    return {properties:ed.propsEl.textContent,locked:'loopRequired' in ed.data.components[index]};
  });
  assert.match(report.editor.properties,/loop radius/i);
  assert.doesNotMatch(report.editor.properties,/loop required|require.*loop|unlock.*exit|lock.*exit/i);
  assert.equal(report.editor.locked,false,'Opening a legacy browser save also discards the lock');

  await page.waitForFunction(()=>!window.__game.gameFlow.blocksGameplay);
  assert.ok(await page.evaluate(()=>window.__game.switchLevel('waterpark-cup')));
  await page.waitForFunction(()=>window.__game?.getCompetition()&&!window.__game.gameFlow.blocksGameplay);
  report.cupStart=await page.evaluate(()=>{
    const g=window.__game;
    g.competitionAction('start');
    g.competitionUI.render(g.getCompetition());
    const host=g.competitionUI.element,clock=host.querySelector('.comp-run-hud');
    const bounds=clock.getBoundingClientRect();
    return {hud:host.classList.contains('is-running'),role:host.getAttribute('role'),
      label:clock.getAttribute('aria-label'),corner:bounds.right<innerWidth/2&&bounds.bottom<innerHeight/2};
  });
  assert.deepEqual(report.cupStart,{hud:true,role:'status',label:'Run countdown',corner:true});
  await page.waitForFunction(()=>window.__game.getCompetition().simulating);
  report.returns=[];
  for (const debug of [false,true]) {
    if(debug)await page.keyboard.press('KeyM');
    await page.waitForFunction(flag=>window.__game.gameFlow.developerChromeVisible===flag,debug);
    await page.evaluate(()=>{
      const g=window.__game,p=g.player;
      window.__cupReturn=null;
      const observer=p.onCourseHint;
      p.onCourseHint=(title,sub)=>{
        observer(title,sub);
        if(title==='OUT OF BOUNDS'){
          window.__cupReturn={banked:p.points,combo:p.comboPoints,notice:g.ui.captureMessage(),
            display:getComputedStyle(document.querySelector('.hud-msg')).display};
          p.onCourseHint=observer;
        }
      };
      p.pos.set(160,-2,-90);p.prevPos.copy(p.pos);
      p.grounded=false;p.state='air';p.vVel=-4;
      p.points=4567;p.comboPoints=800;p.comboMult=3;p.comboHasTrick=true;p.comboTimer=2;
    });
    await page.waitForFunction(()=>window.__cupReturn!==null);
    const returned=await page.evaluate(()=>window.__cupReturn);
    assert.deepEqual(returned,{banked:4567,combo:0,notice:null,display:'none'});
    report.returns.push({debug,...returned});
  }
  assert.ok(await page.evaluate(()=>window.__game.switchLevel('slipstream-race')));
  await page.waitForFunction(()=>window.__game?.getSkateRace()?.phase==='grid'&&!window.__game.gameFlow.blocksGameplay);
  await page.locator('[data-race-action="race"]').click();
  const countdown=page.locator('[aria-label="Race countdown"]');
  await countdown.waitFor();
  assert.ok(await countdown.evaluate(node=>{
    const bounds=node.getBoundingClientRect();
    return node.closest('.is-running')&&bounds.right<innerWidth/2&&bounds.bottom<innerHeight/2;
  }),'Race countdown occupies the corner clock HUD');
  await page.waitForFunction(()=>document.querySelector('.comp-run-hud [data-race-go]')?.hidden===false);
  await page.waitForFunction(()=>document.querySelector('.comp-run-hud [data-race-go]')?.hidden===true);
  assert.deepEqual(report.errors,[]);
  console.log(`PASS ${full?'full/native':'lite'}: explicit debug plates, silent Cup returns with debug on and off, corner starts, legacy loop import/editor, zero-loop finish/results`);
} finally {
  await writeFile(`${output}/report.json`,JSON.stringify(report,null,2));
  await browser.close();
}

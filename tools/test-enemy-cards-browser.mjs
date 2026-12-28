// Launch a bookmarked approach in the full game at native resolution. Exercise
// the actual DOM and pre-CRT canvas with every actor and both touch layouts.
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({
  headless:true,executablePath:process.env.CHROMIUM_PATH,
  args:process.env.SOFTWARE_GL?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']:[],
});
const page=await browser.newPage({viewport:{width:1600,height:900}});
page.setDefaultTimeout(420000);
const errors=[];
page.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,150));}});
await page.addInitScript(()=>localStorage.setItem('solProtoDebugChrome','hidden'));
try{
  await page.goto(new URL('?playtest&level=enemy-lab&foe=disc&touch',process.env.BASE_URL??'http://127.0.0.1:5291/').href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>{
    const g=window.__game;
    return g?.getCurrentLevel().id==='enemy-lab'&&!g.gameFlow.blocksGameplay&&g.player.grounded;
  });
  await page.evaluate(()=>window.__game.getLevel().enemies.find(e=>e.kind==='carrier').visual.ready);
  const start=await page.evaluate(()=>{
    const g=window.__game;
    return [g.player.pos.z,g.getLevel().currentSpawn.z,g.renderQualitySettings.enabled,
      g.gameFlow.developerChromeVisible,document.querySelector('#enemy-lab-hud')?.getAttribute('aria-label')];
  });
  console.log('Bookmarked start',start);
  assert.equal(start[1],-892);
  assert.ok(Math.abs(start[0]+892)<.01&&!start[2]&&!start[3]);
  assert.match(start[4],/Return shot/);
  for(const [width,height] of [[1600,900],[844,390],[390,844],[320,640]]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(()=>document.body.classList.contains('tc-on')&&!!document.querySelector('.tc-cluster'));
    const result=await page.evaluate(()=>{
      const g=window.__game,l=g.getLevel(),hud=g.ui.enemyLabHud;
      const ctx=hud.canvas.getContext('2d'), text=ctx.fillText;
      const actors=[...new Map([...l.enemies,...l.grindosauri].map(e=>[e.kind,e])).values()];
      const bad=[],names=[];
      // Isolate render states on snapshots. The moving actors, live
      // shots and spring conversion in the real level stay untouched.
      const poses=[
        ['burst','fire','Beam live',{locked:true,pathPhase:1,spent:false}],
        ['sentry','fire','Shot in flight',{},'direct'],
        ['disc','fire','Spin to return',{},'disc'],
        ['disc','fire','Returning',{},'return'],
        ['seeker','fire','Ring locked',{},'straight'],
        ['mortar','charge','Target marked',{locked:true}],
        ['pulse','wave','Wave moving'],['press','compress','Slam now'],
        ['striker','strike','Duck · Slide'],['carrier','reel','Shield broken'],
        ['intercept','cut','Passed',{spent:true}],
        ['guard','block','Blocking'],['striker','brace','Punch locked'],
        ['shover','recover','Shove spent',{spent:true}],
        ['shutters','open','Exposed'],['shutters','brace','Arming'],['shutters','sealed','Spikes out'],
        ['skimmer','flare','Rush locked',{locked:true}],
        ['nest','dive','Spin the drone'],['cable','live','Line live'],
        ['fuse','burst','Detonated'],['intercept','cut','Lane locked'],
        ['duelist','chamber','Counter ready'],['dropper','lock','Drop marked'],
        ['roadblock','block','Waiting for a board',{},null,'Bar extended'],
        ['roadblock','lock','Waiting for a board',{},null,'Line locked'],
        ['sideswipe','lock','Waiting for a board',{},null,'Cut locked'],
        ['sideswipe','cut','Waiting for a board',{spent:false},null,'Checking'],
        ['sideswipe','coast','Pass complete'],
        ['railRider','lock','Rail locked'],['railRider','rush','Closing in'],
        ['crossing','turn','Jump · Wait'],['antiAir','lock','Jump spotted'],['antiAir','cut','Cutting across'],
        ['jet','charge','Jet priming',{locked:true}],['jet','live','Sweeping',{locked:true}],
        ['jet','live','Blocked',{locked:false}],['jet','recover','Nozzle down'],
      ];
      let current;
      ctx.fillText=function(s,x,y,limit){
        const m=ctx.measureText(s);
        if(y+m.actualBoundingBoxDescent>ctx.canvas.height/2-2||y-m.actualBoundingBoxAscent<2)
          bad.push([current,'text clipped',s,y]);
        return text.call(ctx,s,x,y,limit);
      };
      try{
        for(const e of actors){
          current=e.kind;
          hud.update({enemies:e.rail?[]:[e],grindosauri:e.rail?[e]:[],projectiles:[]},1e4,0);
          const lesson=e.omni?(e.kind==='burst'?'laser360':'sentry360'):current;
          if(hud.currentLesson!==lesson)bad.push([current,'wrong lesson',hud.currentLesson]);
          const icon=hud.portraits.get(current)??(current==='shutters'&&hud.portraits.get('shutters-sealed'));
          if(!icon)bad.push([current,'missing portrait']);
          else {
            const data=icon.getContext('2d').getImageData(0,0,icon.width,icon.height).data;
            let visible=0;
            for(let a=3;a<data.length;a+=4)if(data[a])visible++;
            if(visible<120)bad.push([current,'empty portrait',visible]);
          }
          names.push(hud.canvas.getAttribute('aria-label').split(' · ')[0]);
        }
        for(const [kind,state,expected,mind,mode,mountedAction] of poses){
          const actor=actors.find(e=>e.kind===kind);
          const e={...actor,state,asleep:false,mind:{...actor.mind,...mind}};
          if(kind==='carrier')e.cargo={held:true,alive:false};
          const projectiles=mode?[{owner:e,mode,mesh:e.group,vel:{x:0,z:10.5}}]:[];
          current=kind+' / '+state;
          hud.update({enemies:[e],grindosauri:[],projectiles},1e4,0);
          const card=hud.canvas.getAttribute('aria-label');
          if(!card.includes(expected))bad.push([current,'missing action',expected,card]);
          hud.update({enemies:[e],grindosauri:[],projectiles},1e4,0,true);
          const mounted=hud.canvas.getAttribute('aria-label');
          if(mountedAction&&!mounted.includes(mountedAction))bad.push([current,'missing rider action',mountedAction,mounted]);
          if(kind==='press'&&!mounted.includes('Bounce · Pass'))bad.push([current,'missing mounted action',mounted]);
          if(/\b(duck|slide|slam|crouch)\b/i.test(mounted.slice(mounted.indexOf(' · ')+3)))
            bad.push([current,'unavailable move on board',mounted]);
        }
        const base=hud.portraits.get('shutters'),covered=hud.portraits.get('shutters-sealed');
        if(!base||!covered||base.toDataURL()===covered.toDataURL())bad.push(['armour pose unchanged']);
        hud.update({enemies:[],grindosauri:[],projectiles:[]});
        if(!hud.canvas.getAttribute('aria-label').includes('End of the wharf'))bad.push(['missing finish card']);
      }finally{
        ctx.fillText=text;
        hud.update(l,g.player.pos.z,g.player.pos.x);
      }
      // Full-game balance art is laid out from this element even when
      // rendered into the pre-CRT canvas. Keep it clear of the rail.
      const balance=g.player.balanceMeter;
      try{
        g.ui.updateBalance({mode:'grind',bal:0,crit:false});
        const track=document.querySelector('.hud-balance').getBoundingClientRect();
        if(track.top<0||track.width<135||track.bottom>innerHeight*.3)bad.push(['balance over the rail',track]);
      }finally{g.ui.updateBalance(balance);}
      const r=hud.canvas.getBoundingClientRect();
      for(const b of document.querySelectorAll('.tc-btn,.tc-trigger')){
        const rect=b.getBoundingClientRect();
        if(rect.width&&rect.x<r.right&&rect.right>r.x&&rect.top<r.bottom&&rect.bottom>r.y)bad.push(['button overlap',b.textContent]);
      }
      const feet={x:innerWidth/2,y:innerHeight*.68};
      if(r.x<feet.x&&r.right>feet.x&&r.y<feet.y&&r.bottom>feet.y)bad.push(['player overlap',r]);
      const mirror=document.createElement('canvas');
      mirror.width=innerWidth;mirror.height=innerHeight;
      const pen=mirror.getContext('2d');
      hud.paint(pen,mirror);
      const alpha=pen.getImageData(r.x+r.width/2,r.y+r.height/2,1,1).data[3];
      if(r.x<0||r.y<0||r.right>innerWidth||r.bottom>innerHeight||alpha<200)bad.push(['placement',r,alpha]);
      return {count:actors.length,states:poses.length,bad,box:[r.x,r.y,r.width,r.height],native:!g.renderQualitySettings.enabled};
    });
    console.log(width+'×'+height,result);
    assert.equal(result.count,39);
    assert.ok(result.native);
    assert.deepEqual(result.bad,[]);
    if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+'-'+width+'.png'});
  }
  assert.deepEqual(errors,[]);
  console.log('PASS 39 rig portraits, live counters, text bounds, pre-CRT mirror and direct lesson bookmark');
}finally{await browser.close();}

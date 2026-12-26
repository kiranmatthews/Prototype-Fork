// Native Playwright coverage of the real ADD palette, editor preview, play
// and import. Pass --all-source on a Vite URL to inspect other source levels too.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.argv.find(v=>/^https?:/.test(v))||'http://127.0.0.1:5291/';
const output=process.env.ENEMY_COVERAGE_OUTPUT||join(tmpdir(),'enemy-coverage');
await mkdir(output,{recursive:true});
const {enemies}=JSON.parse(await readFile(new URL('../public/enemies/manifest.json',import.meta.url)));
const roster=enemies.map(({name,kind})=>({name,kind})).concat([{name:'Tribal Guardian',kind:'grunt'}]);
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,
  ...(process.env.SOFTWARE_GL?{args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']}
    :process.env.CHROMIUM_PATH?{}:{channel:'chrome'})});
const rows=[],errors=[];
const assetFor=actor=>actor.tribal?'tribal-guardian.glb':enemies.find(entry=>entry.kind===actor.kind)?.file?.split('/').pop()??'GroundCargoBot-DSmrdwhB.glb';
function checkAssets(actors){
  for(const actor of actors){
    assert.equal(actor.status,'ready',actor.kind);
    assert.equal(actor.url,assetFor(actor),actor.kind);
  }
}
try{
  const page=await browser.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1});
  page.setDefaultTimeout(480000);
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(new URL('?playtest&level=enemy-lab',base).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>{
    const g=window.__game;
    return g?.getCurrentLevel().id==='enemy-lab'&&!g.gameFlow.blocksGameplay&&g.player.grounded&&
      g.getLevel().enemies.every(e=>e.visual.diagnostics.status!=='loading');
  });
  await page.keyboard.press('KeyM');
  await page.waitForFunction(()=>document.getElementById('enemy-lab-hud')?.style.display==='block');
  const lab=await page.evaluate(()=>{
    const g=window.__game,l=g.getLevel();
    return {native:!g.renderQualitySettings.enabled,gl:g.renderer.getContext().getError(),
      hint:document.getElementById('enemy-lab-hud').getAttribute('aria-label'),
      actors:l.enemies.map(e=>({kind:e.kind,status:e.visual.diagnostics.status,
        tribal:e.visual.diagnostics.appearance==='tribal',url:e.visual.diagnostics.url.split('/').pop()}))};
  });
  assert.ok(lab.native);assert.equal(lab.gl,0);assert.match(lab.hint,/Coral Crab/);checkAssets(lab.actors);
  assert.deepEqual(new Set(lab.actors.map(a=>a.kind)),new Set(enemies.map(a=>a.kind)));
  rows.push({route:'enemy-lab',...lab});

  if(process.argv.includes('--all-source')){
    const catalog=await page.evaluate(async()=>{
      const {BUILTIN_LEVELS}=await import('/src/builtinLevels.ts');
      return BUILTIN_LEVELS.map(e=>e.id);
    });
    for(const id of catalog)for(const editor of [false,true]){
      const row=await page.evaluate(async({id,editor})=>{
        const {Level,findLevel,setEditorBuild}=await import('/src/level.ts');
        const g=window.__game,scene=new g.scene.constructor();
        setEditorBuild(editor);let level;
        try{
          level=new Level(scene,findLevel(id));await level.prepareJungleAssets();
          const actors=level.enemies.map(e=>({kind:e.kind,tribal:e.visual.diagnostics.appearance==='tribal',
            url:e.visual.diagnostics.url.split('/').pop(),status:e.visual.diagnostics.status}));
          const data=level.captureData();
          return {id,editor,actors,gl:g.renderer.getContext().getError(),
            captured:data.components.filter(c=>c.t==='enemy').map(c=>c.foe??'grunt')};
        }finally{level?.dispose();setEditorBuild(false);}
      },{id,editor});
      assert.equal(row.gl,0);checkAssets(row.actors);
      assert.deepEqual(row.captured.sort(),row.actors.map(a=>a.kind).sort(),id+' capture');
      rows.push(row);
    }
  }
  // A disposable course inside this browser context keeps the live catalogue unchanged.
  await page.evaluate(()=>{
    const g=window.__game;
    const id=g.saveUserLevel({id:'enemy-coverage-palette',name:'Enemy coverage',data:{v:1,name:'Enemy coverage',spawn:[0,.1,8],killY:-20,components:[{t:'platform',p:[0,-.5,0],s:[110,1,100]},{t:'gate',p:[0,0,-40]}]}});
    if(!g.switchLevel(id))throw new Error('Failed to switch to the test course');
    g.openEditor(id);
    return id;
  });
  await page.waitForFunction(()=>window.__game.editor.active&&document.getElementById('enemy-lab-hud')?.style.display==='none');
  await page.evaluate(async roster=>{
    const g=window.__game, editor=g.editor;
    editor.setPop('add');
    const buttons=[...document.querySelectorAll('button.ed-palbtn')];
    async function place(label,x,z){
      const button=buttons.find(b=>b.textContent===label);
      if(!button)throw new Error('Missing ADD button for '+label);
      const image=button.querySelector('img');
      image.loading='eager';
      button.scrollIntoView({block:'center'});
      await image.decode();
      if(image.naturalWidth!==256)throw new Error('Thumbnail size for '+label+' = '+image.naturalWidth);
      editor.controls.target.set(x,0,z);
      button.click();
    }
    for(const [index,entry] of roster.entries()){
      const label=entry.name+' ('+entry.kind+')';
      await place(label,(index-(roster.length-1)/2)*4.5,-12);
      if(editor.getLevel().enemies.length!==index+1)throw new Error('Placement failed for '+label);
    }
    await place('Grindosaurus',-8,-26);
    await place('Angry Ball',8,-26);
    await editor.getLevel().prepareJungleAssets();
  },roster);
  await page.screenshot({path:join(output,'editor-roster.png')});
  const {editor,play,copy,glError}=await page.evaluate(async ()=>{
    const g=window.__game,preview=g.editor.getLevel();
    const read=async level=>{
      await level.prepareJungleAssets();
      const [saur]=level.grindosauri,[ball]=level.angryBalls;
      if(level.grindosauri.length!==1||saur.visual.diagnostics.status!=='ready'||
         level.angryBalls.length!==1||ball.mesh.userData.assetReady!==true)throw new Error('Board actor failed to load');
      const board=[
        {kind:saur.kind,post:saur.home.toArray(),speed:saur.speed,range:saur.maximum,coverage:saur.requiredCoverage},
        {kind:ball.kind,post:ball.bottom.toArray(),speed:ball.speed,range:ball.activationRadius,offset:ball.spawnU},
      ];
      const actors=level.enemies.map(e=>({
        kind:e.kind,status:e.visual.diagnostics.status,tribal:e.visual.diagnostics.appearance==='tribal',
        url:e.visual.diagnostics.url.split('/').pop(),post:e.homePosition.toArray(),speed:e.speed,range:(e.x1-e.x0)/2,
      }));
      return {actors,board};
    };
    const editor=await read(preview);
    const data=JSON.parse(JSON.stringify(preview.captureData()));
    g.ui.onSideTab();
    const play=await read(g.getLevel());
    const imported=g.saveUserLevel({id:'enemy-coverage-import',name:'Imported enemy coverage',data});
    if(!g.switchLevel(imported))throw new Error('Failed to switch to re-imported course');
    const copy=await read(g.getLevel());
    return {editor,play,copy,glError:g.renderer.getContext().getError()};
  });
  assert.equal(glError,0);
  assert.deepEqual(editor.actors.map(e=>e.kind),roster.map(e=>e.kind));
  assert.equal(editor.actors.filter(e=>e.tribal).length,1);
  assert.ok(editor.actors.at(-1).tribal);
  checkAssets(editor.actors);
  assert.deepEqual(play,editor,'editor commit changed an actor');
  assert.deepEqual(copy,editor,'import changed an actor');
  rows.push({route:'palette, commit and import',...editor});
  assert.deepEqual(errors,[]);
  console.log('PASS native Enemy Lab and '+(roster.length+2)+' palette entries through placement, commit and import.');
}finally{
  await writeFile(join(output,'results.json'),JSON.stringify({base,rows,errors},null,2));
  await browser.close();
}

// Exercise the live editor on a user-created course, in a fresh browser profile.
// node tools/test-enemy-editor-browser.mjs http://localhost:5173/
import assert from 'node:assert/strict';
import {withPlatformCourse} from './editor-platform-browser.mjs';

const patrol={t:'enemy',p:[0,0,-2],foe:'striker',range:2.7,speed:1.92,wake:13};
const gun={t:'enemy',p:[0,0,-18],foe:'sentry',fireRange:16};
const fixture={v:1,name:'Enemy spacing',spawn:[4,.1,4],killY:-10,components:[
  {t:'platform',p:[0,-.5,-10],s:[18,1,58]},patrol,gun,{t:'gate',p:[0,0,-35]},
]};

await withPlatformCourse(fixture,{visible:true},async ({page,api,panel,frame,ready,id})=>{
  await panel.waitFor();
  const help=await api('help');
  assert.ok(help.version);
  assert.equal((await api('context')).level,id);
  await api('view','y');

  // No guide or link from the previous piece should survive a new selection.
  const inspect=async piece=>{
    const state=await api('inspect',fixture.components.indexOf(piece),true);
    await frame();
    assert.equal(state.level,id);
    const data=await page.evaluate(([x,,z])=>{
      const {motionGuide,scene,propsEl}=window.__game.editor;
      const pos=motionGuide.geometry.attributes.position;
      let radius=0;
      for(let i=0;i<pos.count;i++)radius=Math.max(radius,Math.hypot(pos.getX(i)-x,pos.getZ(i)-z));
      return {
        count:scene.children.filter(c=>c.name===motionGuide.name).length,
        visible:motionGuide.visible&&motionGuide.parent===scene,
        radius,links:[...propsEl.querySelectorAll('a')].map(a=>a.href),
      };
    },piece.p);
    assert.equal(data.count,1);
    assert.ok(data.visible);
    const links=data.links.map(href=>new URL(href).searchParams);
    for(const mode of ['scale','range']){
      assert.equal(links.find(q=>q.get('view')===mode)?.get('kind'),piece.foe);
    }
    const params=links.find(q=>q.get('view')==='range');
    assert.equal(params.get('setup'),'editor');
    return {state,params,radius:data.radius};
  };
  const first=await inspect(patrol);
  assert.equal(Number(first.params.get('wake')),patrol.wake);
  assert.equal(Number(first.params.get('range')),patrol.range);
  assert.equal(Number(first.params.get('speed')),patrol.speed);
  const check=async expected=>{
    const {state,params,radius}=await inspect(gun);
    assert.equal(state.fields.fireRange,expected);
    assert.equal(Number(params.get('fireRange')),expected);
    assert.equal(params.has('wake'),false);
    assert.ok(Math.abs(radius-expected)<.001,'Guide and saved shot reach disagree');
  };
  const target=fixture.components.indexOf(gun),edited=26.5;
  await check(gun.fireRange);
  await api('edit',{fireRange:edited},target,id);
  await frame();
  await check(edited);
  await api('undo');
  await check(gun.fireRange);
  await api('redo');
  await check(edited);
  const saved=await api('save');
  assert.ok(saved.saved&&saved.storageHealthy);
  await page.reload({waitUntil:'domcontentloaded'});
  await ready();
  assert.equal((await api('context')).level,id);
  await api('view','y');
  await check(edited);
  await api('view','player');
  await frame();
  assert.equal(await page.evaluate(()=>!!window.__game.editor.motionGuide),false);
  console.log('PASS enemy links, guides, reach, undo, redo, save, reload and player view');
});

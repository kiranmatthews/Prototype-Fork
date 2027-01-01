// node tools/enemies/check-authoring.mjs
import assert from 'node:assert/strict';
import { withSkateRuntime } from '../jungle-cup-harness.mjs';

// Parallel lanes on the same 1:4 ramp and a pair of fuses on flat ground.
// Each sleeping actor should resume at the same step as its unphased twin.
const foe=(kind,z,options)=>({t:'enemy',foe:kind,p:[0,0,z],...options});
const data={v:1,name:'Enemy authoring',spawn:[0,.1,-1020],killY:-12,components:[
  {t:'ramp',p:[0,-2,-6],w:20,len:16,rise:4,yaw:-90},
  {t:'platform',p:[0,-.5,-1040],s:[20,1,60]},
  foe('grunt',0,{terrainSupports:true}),
  foe('grunt',-4,{terrainSupports:true,phase:1,wake:10}),
  foe('carrier',-8,{terrainSupports:true}),
  foe('carrier',-12,{terrainSupports:true,phase:1,wake:10}),
  foe('fuse',-1044),
  foe('fuse',-1058,{phase:.5,wake:17}),
  {t:'gate',p:[0,0,-1066]},
]};
const vitePlugins=[{name:'no-hmr',config:()=>({publicDir:false,server:{hmr:false,ws:false},optimizeDeps:{noDiscovery:true}})}];
const near=(actual,expected,label)=>assert.ok(Math.abs(actual-expected)<1e-6,`${label}: ${actual} vs ${expected}`);

// Give the headless runtime's elements the input events and simple container
// operations used by the real palette and inspector. Keep canvas drawing intact.
function installEditorInputs(){
  const make=document.createElement.bind(document);
  document.createElement=tag=>{
    const el=make(tag),events=new Map();
    Object.assign(el,{
      dataset:{},blur(){},
      setAttribute(name,value){this[name]=value;},
      querySelector(tag){return this.children.find(child=>child.tagName===tag.toUpperCase());},
      replaceChildren(...children){this.children=children;},
      addEventListener(type,fn){events.set(type,[...(events.get(type)??[]),fn]);},
      dispatch(type){for(const fn of events.get(type)??[])fn({target:this});},
    });
    Object.defineProperty(el,'innerHTML',{set(html){
      const tag=html.match(/^<(\w+)/)?.[1];
      this.firstElementChild=tag?document.createElement(tag):null;
      this.replaceChildren(...(tag?[this.firstElementChild]:[]));
    }});
    return el;
  };
  return ()=>{document.createElement=make;};
}

await withSkateRuntime(async({server,level,CONST,THREE:T})=>{
  const {Editor}=await server.ssrLoadModule('/src/editor.ts');
  const {ENEMY_ROSTER:roles}=await server.ssrLoadModule('/src/enemies/catalog.ts');
  const {enemyGuide,reachText}=await server.ssrLoadModule('/src/enemies/placementGuide.ts');
  const {corridorLane,reviewPath,editorSettings}=await server.ssrLoadModule('/src/enemies/corridor.ts');
  const {Rail}=await server.ssrLoadModule('/src/rails.ts');
  const rail=new Rail([new T.Vector3(-7,-.7,0),new T.Vector3(2,.2,0)],false);
  const guide=enemyGuide(foe('railRider',0),0,{rails:[rail]});
  const bounds=new T.Box3().setFromBufferAttribute(guide.geometry.attributes.position);
  assert.ok(bounds.min.x< -3.3&&bounds.max.x<1.67&&bounds.max.x>1.6,'stop a carriage short of the near end');
  assert.ok(bounds.max.y-bounds.min.y>.48,'guide follows the pitch');
  guide.geometry.dispose();guide.material.dispose();
  const cross=new Rail([new T.Vector3(0,0,-9),new T.Vector3(0,0,9)],false);
  const invalid=enemyGuide(foe('railRider',0),0,{rails:[rail,cross]});
  near(new T.Box3().setFromBufferAttribute(invalid.geometry.attributes.position).max.z,.4,'ambiguous perch');
  invalid.geometry.dispose();invalid.material.dispose();
  const limits=component=>{
    const g=enemyGuide(component,2);
    assert.ok(g,component.foe);
    const a=g.geometry.attributes.position;
    assert.equal(g.geometry.attributes.color.count,a.count);
    assert.ok(a.array.every(Number.isFinite));
    const bounds=new T.Box3().setFromBufferAttribute(a);
    near(bounds.min.y,2.055,'snapped base');
    near(bounds.max.y,2.055,'plan view');
    g.geometry.dispose();g.material.dispose();
    return bounds;
  };
  assert.equal(enemyGuide(data.components[0]),undefined);
  const spine=limits({t:'grindosaurus',p:[0,0,0],yaw:45});
  near(spine.max.x,4.27/Math.sqrt(2),'continuous yaw on moving spine');
  near(spine.max.z,spine.max.x,'diagonal lane');
  for(const kind in roles){
    const c=foe(kind,0);
    const before=JSON.stringify(c);
    limits(c);
    assert.ok(!/undefined|NaN/.test(reachText(kind,c)),kind);
    assert.equal(JSON.stringify(c),before);
  }
  for(const [yaw,axis,side,sign] of [[0,'z','x',1],[45,'x','z',1],[135,'z','x',-1],[-90,'x','z',-1]]){
    const front=limits(foe('burst',0,{yaw,fireRange:22}));
    near(front.max[axis],sign===1?22:0,'front positive');
    near(front.min[axis],sign===1?0:-22,'front negative');
    near(front.max[side],22,'front width');
    near(limits(foe('cable',0,{yaw}))[sign===1?'max':'min'][side],sign*5.6,'wire bearing');
    near(limits(foe('grunt',0,{yaw,range:3})).max[side],3,'travel cap');
    near(limits(foe('sideswipe',0,{yaw}))[sign===1?'min':'max'][axis],-sign*36,'board approach');
  }
  near(limits(foe('sentry',0,{omni:true})).min.z,-18,'omni rear');
  near(limits(foe('sentry',0,{wake:24})).min.z,-24,'wake');
  near(limits(foe('pounce',0,{range:8,speed:4})).max.z,3.8,'leap is speed limited');
  near(limits(foe('duelist',0)).max.z,1.96,'counter includes the padded glove');
  assert.match(reachText('roadblock',foe('roadblock',0,{range:5})),/shift ±2.3 m/);
  assert.match(reachText('runner',foe('runner',0,{range:8,speed:3})),/travel ±4.65 m/);
  assert.match(reachText('runner',foe('runner',0,{range:12,speed:9})),/travel ±9 m/);
  assert.match(reachText('grunt',foe('grunt',0,{range:2,speed:0})),/Travel ±0 m/);
  assert.match(reachText('skimmer',foe('skimmer',0,{range:1.25})),/up to 2.5 m/);
  for(const [key,mode] of [['swoop','Hover only'],['antiAir','Perch only'],['sideswipe','No cut'],['pounce','No jump'],['skimmer','No rush']])
    assert.ok(reachText(key,foe(key,0,{range:.24,speed:1})).includes(mode));
  const {SKY_SIGHT,SKY_BOARD_SIGHT}=await server.ssrLoadModule('/src/enemies/antiAir.ts');
  const rise=foe('antiAir',0,{range:3.2});
  const airborne=enemyGuide(rise,2),points=airborne.geometry.attributes.position;
  for(const distance of [SKY_SIGHT,SKY_BOARD_SIGHT])for(const end of [distance,-distance]){
    assert.ok(Array.from({length:points.count},(_,i)=>points.getZ(i)).some(z=>Math.abs(z-end)<1e-5),
      'jump interceptor marks both on-foot and mounted approaches');
  }
  airborne.geometry.dispose();airborne.material.dispose();
  assert.match(reachText('antiAir',foe('antiAir',0,{range:3.2})),/fly ±2.58 m/);
  const [walker,phased,bot,carrier,live,fuse]=level.enemies;
  const editor=Object.assign(Object.create(Editor.prototype),{
    data:structuredClone(data),targetId:level.id,getLevel:()=>level,hooks:{},
    sel:[data.components.findIndex(c=>c.foe==='fuse'&&c.wake)],selVtxs:new Set(),resizeIdx:-1,
    controls:{target:new T.Vector3()},camera:new T.PerspectiveCamera(),onPointerCancel(){},
    numberGetters:new WeakMap(),viewBtns:{},injectStyle(){},commit(){return true;},
  });
  function checkFrame(){
    const box=editor.selectionBounds(),body=new T.Box3().setFromObject(fuse.group);
    assert.ok(box?.equals(body),'selection includes a transient ground projection');
    assert.ok(box.getSize(new T.Vector3()).z<3,'selection extends outside the fuse');
    editor.frameSelection();
    near(editor.controls.target.z,-1058,'frame target');
    assert.ok(editor.camera.position.distanceTo(editor.controls.target)<20,'camera framed the course');
  }
  function tick(n){
    for(let i=0;i<n;i++){level.time+=CONST.fixedStep;level.updateEnemies(CONST.fixedStep);}
  }
  function compare(a,b){
    assert.equal(a.state,b.state,a.kind);
    assert.equal(a.dir,b.dir,a.kind);
    near(a.stateT,b.stateT,a.kind+' clock');
    near(a.baseY,b.baseY,a.kind+' floor');
    near(a.group.position.x,b.group.position.x,a.kind+' patrol');
    near(a.group.position.y,b.group.position.y,a.kind+' height');
    if(a.cargo){
      near(a.cargo.box.min.y,b.cargo.box.min.y,'held crate floor');
      near(a.cargo.mesh.position.x,b.cargo.mesh.position.x,'held crate lead');
    }
  }
  assert.equal(CONST.fixedStep,1/60);
  for(const hard of [false,true]){
    level.playerPos.copy(level.spawnPos);
    level.reset(hard);
    assert.ok(phased.asleep&&carrier.asleep&&fuse.asleep&&!fuse.signal.visible);
    near(phased.stateT,1,'initial walker clock');
    near(fuse.stateT,.5,'initial fuse clock');
    near(carrier.cargo.lastDelta.lengthSq(),0,'crate starts at rest');
    checkFrame();
    tick(30);
    assert.ok(fuse.asleep&&live.group.position.x>.5,'fuse must wait partway along its patrol');
    compare(fuse,live);
    level.playerPos.copy(fuse.homePosition).z+=6;
    tick(1);
    assert.ok(!fuse.asleep);
    compare(fuse,live);
    tick(29);
    assert.ok(phased.asleep&&carrier.asleep);
    near(walker.group.position.x,3,'live patrol');
    near(walker.group.position.y,.75,'live grade');
    compare(phased,walker);
    compare(carrier,bot);
    level.playerPos.set(0,0,-7);
    tick(1);
    assert.ok(!phased.asleep&&!carrier.asleep);
    compare(phased,walker);
    compare(carrier,bot);
    near(carrier.cargo.lastDelta.x,carrier.speed*CONST.fixedStep,'crate rider movement');
    level.playerPos.copy(fuse.group.position).z+=2;
    tick(1);
    assert.ok(fuse.signal.visible,'expected the blast warning');
    checkFrame();
  }

  const restore=installEditorInputs();
  try {
    let added;
    editor.addComponent=c=>{added=c;};
    editor.buildPanel();
    const search=editor.popAdd.children.find(c=>c.type==='search');
    const buttons=editor.popAdd.children.flatMap(row=>row.children.filter(c=>c.tagName==='BUTTON'));
    function results(query){
      search.value=query;
      search.dispatch('input');
      return buttons.filter(b=>b.style.display!=='none');
    }
    const byKind=new Map();
    for(const b of results('enemy')){
      added=undefined;
      b.dispatch('click');
      assert.ok(added,'palette click must add a component');
      const c=added,kind=c.foe??c.t;
      byKind.set(kind,b);
      if(c.t==='enemy'){
        if(kind==='railRider')assert.equal(c.p[1],editor.controls.target.y,'place on the selected rail');
        const lane=corridorLane(kind);
        assert.equal(c.range,lane.range,kind);
        assert.equal(c.speed,lane.speed,kind);
        if(kind==='sideswipe')assert.equal(c.yaw,180);
        if(kind==='grunt')assert.deepEqual(lane,{range:2,speed:1.8});
        if(kind==='striker')assert.deepEqual(lane,{range:2.5,speed:2});
        const url=new URL(reviewPath({...c,nm:'DO NOT SHARE'},'range'),'https://example.com/');
        assert.ok(!url.search.includes('SHARE')&&!url.searchParams.has('p'));
        const config=editorSettings(kind,url.searchParams);
        assert.equal(config.speed,c.speed);
        assert.equal(config.range,c.range);
      }
    }
    for(const c of [
      {t:'grindosaurus',p:[0,0,0],yaw:-32,coverage:.4},foe('orbit',0,{yaw:180}),
      foe('airlane',0,{aloft:true,range:42,speed:41,wake:.001,cycle:.005}),
    ]){
      const q=new URL(reviewPath(c,'range'),'https://example.com/').searchParams;
      const cfg=editorSettings(c.foe??c.t,q);
      for(const key of ['yaw','coverage','aloft','range','speed','wake','cycle'])
        if(key in c)assert.equal(cfg[key],c[key],key);
    }
    const kinds=[...Object.keys(roles),'grindosaurus'];
    assert.equal(results('enemy').length,kinds.length);
    for(const kind of kinds)assert.ok(results('FOES '+kind).includes(byKind.get(kind)),'missing '+kind);

    // Inspector-only edits use a separate working copy, without a preview rebuild.
    editor.selectionBounds=()=>null;
    function inspect(...components){
      editor.data.components=components;
      editor.sel=components.map((_,i)=>i);
      const before=structuredClone(components);
      editor.renderProps();
      assert.deepEqual(components,before,'opening the inspector wrote defaults');
    }
    const field=label=>editor.propsEl.children.find(c=>c.children[0]?.textContent===label)?.children[1];
    const runner=foe('runner',0,{yaw:90});
    inspect(runner);
    assert.deepEqual(editor.handleDefsFor(runner).map(h=>h.pos.z).sort((a,b)=>a-b),[-8,8]);
    editor.applyScaleNoCommit(3,1,2,new T.Vector3());
    assert.equal(runner.range,16,'runner span scaled along the authored axis');
    for(const [kind,role] of Object.entries(roles)){
      if(role.movement==='post')assert.equal(editor.handleDefsFor(foe(kind,0)).length,0,kind);
    }
    for(const yaw of [0,90,180,270]){
      const guard=foe('guard',0,{yaw});
      inspect(guard);
      const z=yaw%180===90, r=roles.guard.range;
      assert.equal(Number(field(z?'block ±z':'block ±x').value),r);
      const h=editor.handleDefsFor(guard);
      assert.deepEqual(h.map(f=>f.pos[z?'z':'x']).sort((a,b)=>a-b),[-r,r]);
      editor.applyScaleNoCommit(3,1,2,new T.Vector3());
      near(guard.range,(z?2:3)*r,'shield patrol follows the authored lane');
    }
    for(const kind of ['sentry','burst']){
      const gun=foe(kind,0);
      inspect(gun);
      const reach=field('fire reach (m)');
      const link=()=>editor.propsEl.children.flatMap(row=>row.children).find(a=>a.textContent?.startsWith('Test approach')).href;
      assert.equal(Number(reach.value),kind==='sentry'?18:20);
      for(const [value,stored] of [[12.5,12.5],[50,32],[1,8],[0,undefined]]){
        reach.value=String(value);reach.dispatch('change');
        assert.equal(gun.fireRange,stored);
        assert.equal(editorSettings(kind,new URL(link(),'https://example.com').searchParams).fireRange,stored);
      }
      const aim=field('360° aim');
      assert.ok(aim&&!aim.checked);
      aim.checked=true;aim.dispatch('change');
      assert.equal(gun.omni,true);
      assert.equal(editorSettings(kind,new URL(link(),'https://example.com').searchParams).omni,true);
      aim.checked=false;aim.dispatch('change');
      assert.ok(!('omni' in gun));
    }
    const patrol=foe('striker',0);
    inspect(patrol);
    assert.ok(!field('fire reach (m)'));
    editor.propsEl.children.find(b=>b.textContent==='Patrol along X').dispatch('click');
    assert.equal(patrol.yaw,90);
    assert.equal(Number(field('chase radius (m)').value),roles.striker.range);
    assert.ok(!field('360° aim'));
    inspect(foe('orbit',0));
    assert.equal(Number(field('loop radius (m)').value),roles.orbit.range);
    for(const k of ['striker','roadblock','sideswipe','railRider','antiAir']){
      inspect(foe(k,0));
      assert.ok(field('windup s (0 = default)')&&field('recovery s (0 = default)'));
    }
    inspect(foe('jet',0));
    assert.ok(field('round s')&&!field('speed'));
    const pair=[foe('grunt',0),foe('runner',3)];
    inspect(...pair);
    for(const [key,label] of [['speed','speed'],['range','range (m)']]){
      const input=field(label);
      assert.equal(Number(input.value),roles.runner[key]);
      input.value='0';input.dispatch('change');
      assert.ok(pair.every(c=>c[key]===0),label+' should accept zero');
    }
    inspect(runner,foe('disc',1));
    assert.ok(!field('speed')&&!field('range (m)'));
    for(const kind of ['grunt','carrier','airlane','sweeper']){
      const c=foe(kind,0);
      inspect(c);
      const slopes=field('follow slopes');
      slopes.checked=true;slopes.dispatch('change');
      assert.equal(c.terrainSupports,true,kind);
    }
    inspect(foe('skimmer',0));
    assert.ok(!field('keeps its height'));
    for(const kind of ['disc','seeker','intercept','sentry','burst','roadblock','sideswipe','cable','orbit','guard','jet']){
      const c=foe(kind,0);
      inspect(c);
      const labels=kind==='cable'?['+X','+Z','-X','-Z']:['+Z','+X','-Z','-X'];
      const prefix=kind==='orbit'?'Starts at ':'Faces ';
      for(const label of labels){
        const button=editor.propsEl.children.find(b=>b.textContent===prefix+label);
        assert.ok(button,kind+' '+label);
        button.dispatch('click');
      }
      assert.equal(c.yaw,0,kind);
    }
    const disc=foe('disc',-3,{yaw:0}),wire=foe('cable',3,{yaw:0});
    inspect(disc,wire);
    editor.rotateSelection(90);
    assert.deepEqual([disc.p,disc.yaw,wire.p,wire.yaw],[[-3,0,0],90,[3,0,0],270]);
    editor.rotateSelection(-90);
    assert.deepEqual([disc.p,disc.yaw,wire.p,wire.yaw],[[0,0,-3],0,[0,0,3],0]);
    console.log(`PASS ${kinds.length} searchable presets, inspector and group turns, phased ramp and fuse retries, signal framing`);
  } finally { restore(); }
},{levelEntry:{id:'enemy-authoring',name:data.name,data},vitePlugins,
  prepareRuntime(){window.location.search='';window.location.href='http://headless.invalid/';}});

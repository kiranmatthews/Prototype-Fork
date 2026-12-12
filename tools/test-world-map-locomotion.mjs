import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {runInThisContext} from 'node:vm';
import {createServer} from 'vite';
import * as THREE from 'three';
const harness=await readFile(new URL('./test-crouch-jump-slam.mjs',import.meta.url),'utf8');
runInThisContext('const noop=()=>{};'+harness.slice(harness.indexOf('function installHeadlessDom()'),harness.indexOf('\nconst held'))+'\ninstallHeadlessDom();');
const server=await createServer({logLevel:'silent',server:{middlewareMode:true}});
const warn=console.warn,error=console.error;
const asset=v=>/GLB|failed|skateboard trucks|spin model/.test(String(v??''));
console.warn=(...a)=>{if(!asset(a[0]))warn(...a);};console.error=(...a)=>{if(!asset(a[0]))error(...a);};
try{
  const {Player}=await server.ssrLoadModule('/src/player.ts');
  const {Level,findLevel}=await server.ssrLoadModule('/src/level.ts');
  const {WorldMapController}=await server.ssrLoadModule('/src/worldMapController.ts');
  const {CAMPAIGN_MAP_ROUTES,campaignLevelByKey}=await server.ssrLoadModule('/src/campaign.ts');
  const {islandViewAngle}=await server.ssrLoadModule('/src/mapView.ts');
  const a=await server.ssrLoadModule('/src/animation/index.ts');
  const {createCharacterAnimationRuntime}=await server.ssrLoadModule('/src/characterAnimationRuntime.ts');
  const replay=JSON.parse(await readFile(new URL('./fixtures/world-map-skid-inputs.json',import.meta.url),'utf8'));
  const scene=new THREE.Scene(),level=new Level(scene,findLevel(replay.level)),p=new Player(scene);
  for(const edge of CAMPAIGN_MAP_ROUTES){
    assert.equal(level.campaignMapNeighbor(edge.from,1,0,()=>true),edge.to,'Next hub must use right');
    assert.equal(level.campaignMapNeighbor(edge.to,-1,0,()=>true),edge.from,'Previous hub must use left');
    assert.equal(level.campaignMapNeighbor(edge.from,1,0,()=>false),null,'Direction must not bypass locks');
    if(campaignLevelByKey(edge.from).islandId===campaignLevelByKey(edge.to).islandId){
      for(let i=0;i<=40;i++){
        const sample=level.campaignMapTravel(edge.from,edge.to,i/40),centre=level.campaignMapIslandCentre(edge.from);
        const angle=islandViewAngle(sample.position,centre),right=new THREE.Vector3(Math.cos(angle),0,-Math.sin(angle));
        assert.ok(sample.tangent.dot(right)>.2,`${edge.from} → ${edge.to} travels screen-left at ${i}/40`);
      }
    }
  }
  p.enterLevel(replay.level);p.respawn(level,true);
  const rig=a.RigBinding.fromSculptRuntime(p.animationRig.root).definition;
  let document=a.createPlayerStarterAnimationSuite(rig),presentation=null,ink=null;
  if(process.env.GAMEPLAY_ANIMATION_SCHEME==='D'){
    const {GameplayAnimationPresentation,gameplayAnimationDocument}=await server.ssrLoadModule('/src/gameplayAnimationScheme.ts');
    const [jak,skate]=await Promise.all(['jak','skate'].map(async name=>JSON.parse(gunzipSync(await readFile(new URL(`../public/motion-study/${name}/motion.json.gz`,import.meta.url))))));
    document=gameplayAnimationDocument(document,rig,jak);ink=new THREE.Texture();
    presentation=new GameplayAnimationPresentation(p,scene,{jak,skate,ink});
  }
  const runtime=createCharacterAnimationRuntime(p,document);
  const input={moveX:0,moveY:0,mapDirectionX:0,mapDirectionY:0,consumeEdges(){}};
  // A fresh page activates the map before Player.step has received input.
  // Keep that cold-start path intact; seeding rawInput here hides boot crashes.
  assert.equal(p.rawInput,undefined,'startup must precede the first gameplay input');
  const campaign={recommendedMapLevelKey:()=> 'jungle',levelUnlocked:()=>true,setMapFocus(){},levelProgress:()=>null};
  const map=new WorldMapController(campaign,p,{onSelection(){},onEnterLevel(){},onOpenSection(){}});
  assert.doesNotThrow(()=>map.activate(level,'jungle'),'fresh world-map activation must render before input polling');
  await map.preparePresentation();
  assert.equal(map.active,true);
  assert.equal(runtime.activeClipId,'player.idle');
  assert.doesNotThrow(()=>p.prepareStartPresentation(level),'startup frame preparation must also work without gameplay input');
  const forbidden=[],visited=new Set();let moving=0;
  for(let frame=0;frame<replay.frames;frame++){
    const pulse=replay.pulses.find(s=>frame>=s.start&&frame<s.end);
    input.moveX=pulse?.x??0;input.moveY=pulse?.y??0;
    map.step(1/60,input);level.update(1/60);
    if(map.moving)moving++;
    visited.add(map.selectedKey);
    if(runtime.activeClipId==='player.run-stop')forbidden.push(frame);
  }
  for(let frame=0;frame<120;frame++){input.moveX=input.moveY=0;map.step(1/60,input);}
  assert.ok(moving>200&&visited.size>1,'recorded map taps did not exercise navigation');
  console.log({moving,visited:[...visited],skidFrames:forbidden.length,firstSkid:forbidden[0],finalClip:runtime.activeClipId});
  assert.equal(forbidden.length,0,'map navigation entered the gameplay skid pose');
  assert.equal(runtime.activeClipId,'player.idle','map did not settle to Idle');
  // Island transfers keep both endpoint skaters occupied throughout the pan.
  // The hidden gameplay rider hands over in place without a gameplay one-shot.
  map.activate(level,'jungle-cup');await map.preparePresentation();assert.ok(map.travelTo('custard-creek'));
  let hidden=0;
  for(let f=0;f<170;f++){
    map.step(1/60,input);level.update(1/60);
    if(!p.group.visible)hidden++;
    const counts=new Map();for(const skater of map.diagnostics.skaters)if(skater.visible)counts.set(skater.island,(counts.get(skater.island)??0)+1);
    if(p.group.visible){const id=campaignLevelByKey(map.selectedKey).islandId;counts.set(id,(counts.get(id)??0)+1);}
    assert.ok([...counts.values()].every(n=>n===1),'More than one skater on an island');
    if(map.moving)for(const key of ['jungle-cup','custard-creek'])assert.ok(map.diagnostics.skaters.find(s=>s.key===key)?.visible, 'Empty hub during island pan: '+key);
    assert.notEqual(p.animationClipHint,'player.grind','island pan entered an ocean boardslide');
    assert.equal(runtime.diagnostics.transientClipId,null,'map inherited a gameplay one-shot');
  }
  assert.ok(hidden>20);assert.equal(map.selectedKey,'custard-creek');
  assert.equal(map.moving,false);assert.equal(p.group.visible,true);assert.equal(runtime.activeClipId,'player.idle');
  assert.ok(map.travelTo('jungle-cup'));
  for(let f=0;f<170;f++){map.step(1/60,input);level.update(1/60);}
  assert.equal(map.selectedKey,'jungle-cup');assert.equal(map.moving,false);assert.equal(p.group.visible,true);
  map.deactivate();
  assert.equal(scene.getObjectByName('world-map-hub-skaters'),undefined);
  const flat=new Level(scene,{id:'map-reentry-test',name:'Map reentry',data:{v:1,name:'Map reentry',spawn:[0,.02,0],killY:-20,
    components:[{t:'platform',p:[0,-.5,0],s:[100,1,100]},{t:'gate',p:[0,0,-45]}]}});
  const startGameplaySkid=()=>{
    p.enterLevel('map-reentry-test');p.respawn(flat,true);input.moveX=0;input.moveY=1;
    for(let f=0;f<140;f++){p.step(1/60,input,flat);flat.update(1/60);}
    input.moveY=0;p.step(1/60,input,flat);
    assert.equal(runtime.activeClipId,'player.run-stop','ordinary gameplay lost its skid');
  };
  startGameplaySkid();
  map.activate(level,'jungle');
  assert.equal(p.animationIntent.presentation,'world-map');
  assert.equal(runtime.activeClipId,'player.idle','entry carried an active skid into the map');
  assert.equal(runtime.diagnostics.transitionBlendWeight,null,'entry kept a frozen outgoing skid pose');
  for(let f=0;f<300;f++){map.step(1/60,input);assert.equal(runtime.activeClipId,'player.idle');}
  map.deactivate();assert.equal(p.animationIntent.presentation,'gameplay');
  startGameplaySkid();
  // D's skid digs in, teeters and stands up: a second and a quarter from a
  // full run (74 frames), where the starter suite's is over in two thirds of one.
  for(let f=0;f<90;f++){p.step(1/60,input,flat);flat.update(1/60);}
  assert.equal(runtime.activeClipId,'player.idle','the restored skid did not settle to Idle');
  presentation?.dispose();ink?.dispose();runtime.dispose();flat.dispose();level.dispose();
  console.log('PASS fresh startup without gameplay input, recorded map taps, island pan visibility and endings, active-skid entry, idle hold and restored gameplay skids');
}finally{await server.close();console.warn=warn;console.error=error;}

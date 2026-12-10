import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {checkShopifyMap} from './shopify-map-browser-checks.mjs';
import {checkShopifyRolling} from './shopify-rolling-browser-checks.mjs';
import {checkShopifyTricks} from './shopify-trick-browser-checks.mjs';
import {checkShopifyPark} from './shopify-park-browser-checks.mjs';
import {checkShopifyTouchVerts} from './shopify-touch-vert-browser-checks.mjs';
import {checkShopifyRider,checkShopifyStopTransitions,checkShopifyWindPixels} from './shopify-rider-browser-checks.mjs';
import {checkShopifySound} from './shopify-sound-browser-checks.mjs';
import {checkShopifyBalanceMeters} from './shopify-meter-browser-checks.mjs';
import {checkShopifyReplay} from './shopify-replay-browser-checks.mjs';
import {checkShopifyStick} from './shopify-stick-browser-checks.mjs';
import {checkShopifyFraming} from './shopify-framing-browser-checks.mjs';
import {checkShopifyBoardWalls} from './shopify-board-wall-browser-checks.mjs';
import {checkShopifySpineTransfer,checkShopifyLandings,checkShopifyGrindSlideBack,checkShopifyAirTurn,checkShopifyAngledAir,checkShopifyAirAttitude} from './shopify-transfer-browser-checks.mjs';
import {checkShopifyRailHop} from './shopify-rail-hop-browser-checks.mjs';
import {checkShopifyTightrope} from './shopify-tightrope-browser-checks.mjs';
import {checkShopifyOwnDefaults,checkShopifyBoardBrake} from './shopify-defaults-browser-checks.mjs';
import {checkShopifyWallRollBack} from './shopify-rollback-browser-checks.mjs';
import {checkShopifyClamber} from './shopify-clamber-browser-checks.mjs';
import {checkShopifyGrindSparks,checkShopifyBoardTrail} from './shopify-spark-browser-checks.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=(process.argv[2]||'http://127.0.0.1:4173/Prototype-Fork/').replace(/\/?$/,'/');
const output=process.env.SHOPIFY_REVIEW_OUTPUT||join(tmpdir(),'shopify-boneman-review');
await mkdir(output,{recursive:true});
const report={base,cases:[],errors:[],http:[],external:[]};
const only=process.env.SHOPIFY_CASE;
const launch={headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'}),
 args:['--no-sandbox',...(process.env.SOFTWARE_GL?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[])]};

async function run(name,url,check,options={}){
 if(only&&name!==only)return;
 const browser=await chromium.launch(launch),context=await browser.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1,...options});
 await context.addInitScript(()=>{window.__testPads=[];navigator.getGamepads=()=>window.__testPads;});
 // How far the archive had run when the page first asked for BoneMan's runtime
 // chunk, and when the adapter, which adds its panel as it starts, started.
 await context.addInitScript(()=>{new MutationObserver(records=>{
  const added=records.flatMap(record=>[...record.addedNodes]);
  if(window.__runtimePreloadedAtStep===undefined&&added.some(node=>node.rel==='modulepreload'&&/\/assets\/native-/.test(node.href)))
   window.__runtimePreloadedAtStep=window.sim?.stepCount??0;
  if(window.__adapterStartedAtStep===undefined&&added.some(node=>node.id==='boneman-controls'))
   window.__adapterStartedAtStep=window.sim?.stepCount??0;
 }).observe(document,{childList:true,subtree:true});});
 const page=await context.newPage();page.setDefaultTimeout(30000);
 page.on('pageerror',error=>report.errors.push({name,error:error.message}));
 page.on('console',message=>{if(message.type()==='error'||message.text().startsWith('sfx: failed to load'))report.errors.push({name,error:message.text()});});
 page.on('response',response=>{if(response.status()>=400)report.http.push({name,status:response.status(),url:response.url()});});
 page.on('request',request=>{if(/^https?:/.test(request.url())&&new URL(request.url()).origin!==new URL(base).origin)report.external.push(request.url());});
 // Every path the page asked for, relative to the site, in order.
 const asked=[];page.on('request',request=>{if(request.url().startsWith(base))asked.push(request.url().slice(base.length).replace(/[?#].*$/,''));});
 const wait=(code,arg=null)=>page.waitForFunction(code,arg,{timeout:180000,polling:100});
 try{
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});console.log('Loading',name);
  await check(page,wait,asked);await page.screenshot({path:join(output,name+'.png'),timeout:60000});
  report.cases.push({name,pass:true});console.log('PASS',name);
 }catch(error){report.cases.push({name,pass:false,error:error.message});
  await page.screenshot({path:join(output,name+'-failed.png'),timeout:10000}).catch(()=>{});
  console.log('FAIL',name,error.message,await Promise.race([page.evaluate(()=>({text:document.body.innerText.slice(-1200),step:window.sim?.stepCount,diag:window.shopifyBoneMan?.diagnostics,
   controls:window.shopifyBoneMan&&{guarded:shopifyBoneMan.controls.guarded,focused:shopifyBoneMan.controls.focused,edge:shopifyBoneMan.controls.pressedButtons,
    held:shopifyBoneMan.controls.input.jumpHeld,released:shopifyBoneMan.controls.input.jumpReleased,cancelled:shopifyBoneMan.controls.input.jumpCancelled},jump:window.__nativeJump,
   buttons:[...document.querySelectorAll('button')].filter(b=>b.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})).map(b=>({label:b.getAttribute('aria-label'),text:b.innerText,pointer:getComputedStyle(b).pointerEvents}))})).catch(()=>null),new Promise(resolve=>setTimeout(()=>resolve('Browser unresponsive'),10000))]));
  throw error;
 }finally{await writeFile(join(output,'report.json'),JSON.stringify(report,null,2));await browser.close();}
}

// BoneMan's runtime: the chunk the adapter imports, and the level toolkit's chunk under it.
const runtimeChunk=/^assets\/(native|level)-[^/]+\.js$/,motionFile=/^motion-study\/.+\.json\.gz$/;
// Every built-in level's source (src/builtinLevels.ts) is bundled with the main
// game's own chunk. BoneMan builds his park with the toolkit and loads neither.
const levelSourcesChunk=/^assets\/(main|builtinLevels)-[^/]+\.js$/;
await run('controller',base+'skate/?webgl=true',async(page,wait,asked)=>{
 await wait(()=>window.shopifyBoneMan?.diagnostics.ready);console.log('Ready: original skater');
 assert.equal(await page.evaluate(()=>shopifyBoneMan.native),null);
 // A visit that did not ask for BoneMan fetches none of his runtime.
 assert.deepEqual(asked.filter(path=>runtimeChunk.test(path)||motionFile.test(path)||path.endsWith('boneman-preload.json')),[]);
 await page.evaluate(()=>{__testPads=[null,{id:'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)',index:1,connected:true,mapping:'standard',axes:[.7,0,0,0],buttons:Array.from({length:18},()=>({pressed:false,value:0,touched:false}))}];});
 await wait(()=>shopifyBoneMan.controls.input.claimedSlot===1);
 const neutral=async()=>{await page.evaluate(()=>{__testPads[1].axes.fill(0);__testPads[1].buttons.forEach(b=>{b.pressed=false;b.value=0;});});await wait(()=>Boolean(shopifyBoneMan.controls.gamepad)&&!shopifyBoneMan.controls.input.menuReleaseGuard&&shopifyBoneMan.controls.previousButtons.every(value=>!value));};
 const press=button=>page.evaluate(button=>{__testPads[1].buttons[button].pressed=true;__testPads[1].buttons[button].value=1;},button);
 await neutral();
 await page.evaluate(()=>{__testPads[1].axes[1]=-.8;});
 await wait(()=>!sim.ctrl.StandingOff&&sim.ctrl.Speed>2);await neutral();
 // Pushed off the spawn platform, Shopify's skater can fly off the drop in front of it, where Cross is not
 // read, and fall back to a standing start. Cross is pressed with his wheels down, after a fresh push if need be.
 const pressRiding=async button=>{
  for(let tries=0;tries<5;tries++){
   await wait(()=>sim.ctrl.State==='Riding'||sim.ctrl.StandingOff);
   if(await page.evaluate(button=>{if(sim.ctrl.State!=='Riding'||sim.ctrl.StandingOff)return false;
    __testPads[1].buttons[button].pressed=true;__testPads[1].buttons[button].value=1;return true;},button))return;
   await page.evaluate(()=>{__testPads[1].axes[1]=-.8;});await wait(()=>!sim.ctrl.StandingOff&&sim.ctrl.Speed>2);await neutral();
  }
  throw new Error('Shopify\'s skater never rode on the ground to press Cross');
 };
 await pressRiding(0);await wait(()=>sim.ctrl.CrouchHeld);
 const pop=await page.evaluate(()=>sim.ctrl.popCount);await neutral();await wait(pop=>sim.ctrl.popCount>pop,pop);console.log('Original controller jump');
 await press(17);await wait(()=>shopifyBoneMan.native?.active);await neutral();console.log('Touchpad selected BoneMan');
 assert.equal(await page.evaluate(()=>rider.root.visible),false);
 await press(9);await wait(()=>!shopifyBoneMan.host.playing());await neutral();console.log('Options paused');
 await wait(()=>[...document.querySelectorAll('button')].some(b=>b.getAttribute('aria-label')==='Play the BFCM game'&&b.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})));
 await press(9);await wait(()=>shopifyBoneMan.host.playing());await neutral();console.log('Options resumed');
 await press(9);await wait(()=>shopifyBoneMan.host.mode()==='menu');await neutral();
 await page.screenshot({path:join(output,'controller-menu.png'),timeout:60000});
 await press(0);await wait(()=>shopifyBoneMan.host.playing());await neutral();console.log('Cross resumed');
 await page.evaluate(()=>{
  sim.teleported({x:65,y:7.58,z:-10,yawDeg:90});
  const p=shopifyBoneMan.native.player,step=p.step.bind(p);p.speed=0;
  window.__nativeJump={launched:false,releases:[]};
  // Software rendering can fit takeoff AND landing into one render frame.
  // Observe the actual physics transition, rather than sampling airborne UI.
  p.step=(dt,input,level)=>{
   const release=input.jumpReleased,charged=p.charging;
   step(dt,input,level);
   if(release){__nativeJump.releases.push({charged,state:p.state,grounded:p.grounded,velocity:p.vVel});
    __nativeJump.launched||=charged&&!p.grounded&&p.vVel>0;}
  };
 });
 await press(0);await wait(()=>shopifyBoneMan.native.player.grounded&&shopifyBoneMan.native.player.chargeTimer>=.2);
 await neutral();await wait(()=>window.__nativeJump.launched);console.log('Native controller jump');
 await page.evaluate(()=>{window.__jumpAtDisconnect=shopifyBoneMan.native.player.pos.y;__testPads=[];});
 await wait(()=>shopifyBoneMan.controls.input.claimedSlot===null);
 assert.equal(await page.evaluate(()=>shopifyBoneMan.controls.input.jumpHeld),false);
 await page.evaluate(()=>shopifyBoneMan.setMode(false));await wait(()=>!shopifyBoneMan.native.active&&rider.root.visible);
 await page.evaluate(()=>shopifyBoneMan.setMode(true));await wait(()=>shopifyBoneMan.native.active&&!rider.root.visible);
 const wind=await page.evaluate(()=>{const values=[];shopifyBoneMan.native.visual.traverse(o=>{if(o.isMesh&&/meshy-(torso|shorts)-surface$/.test(o.name))values.push({name:o.name,wind:!!o.material.positionNode,sun:!!o.material.sunNode,skinned:!!o.skeleton});});return values;});
 // Motion trails contain baked, unskinned copies; inspect the live rig itself.
 const riggedCloth=wind.filter(value=>value.skinned);
 console.log('Live cloth materials',riggedCloth);
 assert.equal(new Set(riggedCloth.map(value=>value.name)).size,2);assert.ok(riggedCloth.every(v=>v.wind&&v.sun));
 await wait(()=>shopifyBoneMan.native.diagnostics.vertexColourMeshes>0&&shopifyBoneMan.native.diagnostics.pendingColourMeshes===0);
 const paint=await page.evaluate(()=>{const meshes=[];shopifyBoneMan.native.visual.traverse(o=>{
  if(o.isMesh&&o.userData.vertexColourCharacter)meshes.push({name:o.name,colours:!!o.geometry.attributes.color,
   materials:(Array.isArray(o.material)?o.material:[o.material]).map(m=>({map:!!m.map,vertex:m.vertexColors,
    ink:!!m.mrtNode?.outputNodes?.inkInfo,id:!!m.mrtNode?.outputNodes?.idMask})),flags:o.userData.inkFlags});
 });return meshes;});
 assert.ok(paint.length>10);assert.ok(paint.every(o=>o.colours&&o.flags===6&&o.materials.every(m=>!m.map&&m.vertex&&m.ink&&m.id)));
 console.log('Vertex colours and character outline:',paint.length,'meshes; no colour maps');
 assert.equal(await page.evaluate(async()=>{try{await fetch('/not-a-static-asset');return false;}catch{return true;}}),true);
 console.log('Mode return, skinned toon/wind, and network guard',wind);
 report.map=await checkShopifyMap(page);console.log('Real map rails, vert, lips, jump and respawn passed');
});

await run('rolling',base+'skate/?webgl=true&player=boneman',async(page)=>{
 await page.waitForFunction(()=>window.shopifyBoneMan?.native?.active&&shopifyBoneMan.native.steps>30,
  null,{timeout:process.env.SOFTWARE_GL?360000:180000});
 report.rolling=await checkShopifyRolling(page);
 console.log('Matched rolling, camera and wheel contact', JSON.stringify(report.rolling));
 report.map=await checkShopifyMap(page);
 console.log('Real rails, vert, lips, jump and respawn passed');
});

await run('tricks',base+'skate/?webgl=true&player=boneman',async(page)=>{
 await page.waitForFunction(()=>window.shopifyBoneMan?.native?.steps>30,null,{timeout:process.env.SOFTWARE_GL?360000:180000});
 assert.ok(await page.locator('.score-root').evaluateAll(roots=>roots.length>0&&roots.every(el=>getComputedStyle(el).opacity==='0')),
   'the original auto-trick labels must never show over a BoneMan trick, including animated children');
 report.tricks=await checkShopifyTricks(page);
 console.log('Native flips, grab handoffs, perches and vert exits',JSON.stringify(report.tricks));
});

await run('sound',base+'skate/?webgl=true&player=boneman&level=beach',async(page,wait)=>{
 await wait(()=>window.shopifyBoneMan?.native?.steps>30);
 report.sound=await checkShopifySound(page);
 console.log('Board sounds on the board only, footsteps and the sound switch',JSON.stringify(report.sound));
});

await run('meters',base+'skate/?webgl=true&player=boneman&level=beach',async(page,wait,asked)=>{
 await wait(()=>window.shopifyBoneMan?.native?.steps>30);
 report.meters=await checkShopifyBalanceMeters(page,asked);
 console.log('Balance meters drawn from the site\'s art for grinds and manuals',JSON.stringify(report.meters));
});

await run('replay',base+'skate/?webgl=true&player=boneman&level=beach',async(page,wait)=>{
 await wait(()=>window.shopifyBoneMan?.native?.steps>30);
 report.replay=await checkShopifyReplay(page,output);
 console.log('Recorded, saved, loaded and retraced a take',JSON.stringify(report.replay));
});

await run('stick',base+'skate/?webgl=true&player=boneman&level=beach',async(page,wait)=>{
 await wait(()=>window.shopifyBoneMan?.native?.steps>30);
 report.stick=await checkShopifyStick(page);
 console.log('On foot a stick held to one side comes round with the camera, and one held forward or back keeps its line',JSON.stringify(report.stick));
});

await run('framing',base+'skate/?webgl=true&player=boneman&level=beach',async(page,wait)=>{
 await wait(()=>window.shopifyBoneMan?.native?.steps>30);
 report.framing=await checkShopifyFraming(page);
 console.log('Shopify\'s arm keeps its own low angle for BoneMan, further out',JSON.stringify(report.framing));
});

await run('walls',base+'skate/?webgl=true&player=boneman&level=beach',async(page,wait)=>{
 await wait(()=>window.shopifyBoneMan?.native?.steps>30);
 report.walls=await checkShopifyBoardWalls(page);
 console.log('Cross plants him on a wall from the board, and bumps glance him off',JSON.stringify(report.walls));
});

await run('spine',base+'skate/?webgl=true&player=boneman&level=beach',async(page,wait)=>{
 await wait(()=>window.shopifyBoneMan?.native?.steps>30);
 report.spine=await checkShopifySpineTransfer(page);
 console.log('The Side Pipe Lab release flies him across the Beach spines and out over lips with no spine, never by itself',JSON.stringify(report.spine));
});

await run('airturn',base+'skate/?webgl=true&player=boneman&level=beach',async(page,wait)=>{
 await wait(()=>window.shopifyBoneMan?.native?.steps>30);
 report.airturn=await checkShopifyAirTurn(page);
 console.log('Through a vert air he turns half round as Shopify\'s skater does and lands facing down the wall',JSON.stringify(report.airturn));
});

await run('angledair',base+'skate/?webgl=true&player=boneman&level=beach',async(page,wait)=>{
 await wait(()=>window.shopifyBoneMan?.native?.steps>30);
 report.angledair=await checkShopifyAngledAir(page);
 // (each run's stance, heading and body turn in every tick are in the report file)
 const brief=Object.fromEntries(Object.entries(report.angledair).map(([name,run])=>[name,{drift:run.drift,takeoff:run.takeoff,stanceKept:run.stanceKept,jump:run.jump,sharpest:run.sharpest,skeleton:run.skeleton,carried:run.carried}]));
 console.log('A vert air taken at an angle lands him facing the way he rides away, his stance kept, and nothing turns him on the wall',JSON.stringify(brief));
});

await run('attitude',base+'skate/?webgl=true&player=boneman&level=beach',async(page,wait)=>{
 await wait(()=>window.shopifyBoneMan?.native?.steps>30);
 report.attitude=await checkShopifyAirAttitude(page);
 console.log('Through a board air his board lines up with its flight and lands flush, as Shopify\'s does',JSON.stringify(report.attitude));
});

await run('landings',base+'skate/?webgl=true&player=boneman&level=beach',async(page,wait)=>{
 await wait(()=>window.shopifyBoneMan?.native?.steps>30);
 report.landings=await checkShopifyLandings(page);
 console.log('Grabs and spins held into touchdown bail honestly on flat ollies and vert airs, while a big drop on foot still lands',JSON.stringify(report.landings));
});

await run('slideback',base+'skate/?webgl=true&player=boneman&level=beach',async(page,wait)=>{
 await wait(()=>window.shopifyBoneMan?.native?.steps>30);
 report.slideback=await checkShopifyGrindSlideBack(page);
 console.log('A grind that stalls on a climb slides back down',JSON.stringify(report.slideback));
});

await run('defaults',base+'skate/?webgl=true',async(page,wait)=>{
 await wait(()=>window.shopifyBoneMan?.diagnostics.ready);
 report.defaults=await checkShopifyOwnDefaults(page);
 console.log('Shopify\'s skater reads the pad and frames the camera as the original game does',JSON.stringify(report.defaults));
});

await run('brake',base+'skate/?webgl=true&player=boneman&level=beach',async(page,wait)=>{
 await wait(()=>window.shopifyBoneMan?.native?.steps>30);
 report.brake=await checkShopifyBoardBrake(page);
 console.log('L2 brakes the board to a stop as Circle does, and starts no grab in the air',JSON.stringify(report.brake));
});

await run('clamber',base+'skate/?webgl=true&player=boneman&level=beach',async(page,wait)=>{
 await wait(()=>window.shopifyBoneMan?.native?.steps>30);
 report.clamber=await checkShopifyClamber(page);
 console.log('On foot he clambers up blocks, boxes and platforms too high to step onto and too low to catch',JSON.stringify(report.clamber));
});

await run('rollback',base+'skate/?webgl=true&player=boneman&level=beach',async(page,wait)=>{
 await wait(()=>window.shopifyBoneMan?.native?.steps>30);
 report.rollback=await checkShopifyWallRollBack(page);
 console.log('Too slow for a wall, he stops on it and rolls back down backwards',JSON.stringify(report.rollback));
});

await run('railhop',base+'skate/?webgl=true&player=boneman&level=beach',async(page,wait)=>{
 await wait(()=>window.shopifyBoneMan?.native?.steps>30);
 report.railhop=await checkShopifyRailHop(page);
 console.log('He goes over a freestanding rail hand to it, run at, hopped into or rolled at on the board, and the handrails at his chest too',JSON.stringify(report.railhop));
});

await run('tightrope',base+'skate/?webgl=true&player=boneman&level=beach',async(page,wait)=>{
 await wait(()=>window.shopifyBoneMan?.native?.steps>30);
 report.tightrope=await checkShopifyTightrope(page);
 console.log('BoneMan tightrope-walks freestanding skinny rails, grinds out of hops, wrecks on foot re-land, spin-glides in foot air, and hangs under high rails',JSON.stringify(report.tightrope));
});

await run('sparks',base+'skate/?webgl=true&player=boneman&level=beach',async(page,wait)=>{
 await wait(()=>window.shopifyBoneMan?.native?.steps>30);
 report.sparks=await checkShopifyGrindSparks(page);
 console.log('Shopify\'s grind sparks come off his board where it meets the rail, from the contact his grind loads',JSON.stringify(report.sparks));
});

// Shopify's fire trail, chosen as its deck shop leaves it.
const fireTrail={storageState:{cookies:[],origins:[{origin:new URL(base).origin,localStorage:[{name:'skate.trail',value:'1'}]}]}};
await run('trail',base+'skate/?webgl=true&player=boneman&level=beach',async(page,wait)=>{
 await wait(()=>window.shopifyBoneMan?.native?.steps>30);
 report.trail=await checkShopifyBoardTrail(page);
 console.log('Shopify\'s board trail throws its sparks from his wheels',JSON.stringify(report.trail));
},fireTrail);

for(const map of ['beach','atlantis']) {
 await run('rider-'+map,base+'skate/?webgl=true&player=boneman&level='+map,async(page,wait)=>{
  await wait(()=>window.shopifyBoneMan?.native?.steps>30);
  report['rider-'+map]=await checkShopifyRider(page);
  if(map==='beach')report['stop-transitions-'+map]=await checkShopifyStopTransitions(page);
  report['wind-'+map]=await checkShopifyWindPixels(page);
 },{viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await run('park-'+map,base+'skate/?webgl=true&player=boneman&level='+map,async(page,wait)=>{
  await wait(()=>window.shopifyBoneMan?.native?.steps>30);
  report['park-'+map]=await checkShopifyPark(page);
 });
 await run('touch-vert-'+map,base+'skate/?webgl=true&player=boneman&level='+map,async(page,wait)=>{
  await wait(()=>window.shopifyBoneMan?.native?.steps>30);
  report['touch-vert-'+map]=await checkShopifyTouchVerts(page);
 },{viewport:{width:390,height:844},isMobile:true,hasTouch:true});
}

await run('atlantis',base+'skate/?webgl=true&level=atlantis&player=boneman',async(page,wait,asked)=>{
 // A visit that asks for BoneMan fetches his runtime while the archive
 // starts, and runs the main game's part of it then. The adapter still
 // starts when the archive is ready for it.
 await wait(()=>window.shopifyBoneMan?.native?.active&&shopifyBoneMan.native.diagnostics.steps>20);
 const early=await page.evaluate(async()=>{
  const list=await (await fetch(new URL('assets/boneman-preload.json',location.href))).json();
  return {list,links:[...document.querySelectorAll('link[rel=modulepreload]')].map(link=>link.href),
   ran:await window.boneManEarly.runtime.then(count=>count,error=>String(error)),
   left:Object.keys(window.boneManEarly.motion),preloadedAtStep:window.__runtimePreloadedAtStep,adapterAtStep:window.__adapterStartedAtStep};
 });
 const {modules,early:ranEarly}=early.list;
 assert.ok(modules.length>10&&modules.includes('boneman-runtime.js')&&modules.some(file=>/\/native-/.test(file)),JSON.stringify(early.list));
 assert.ok(ranEarly.some(file=>/\/level-/.test(file))&&ranEarly.every(file=>modules.includes(file)),'the level toolkit\'s chunk runs early: '+JSON.stringify(ranEarly));
 assert.ok(!ranEarly.some(file=>/boneman-runtime|\/native-/.test(file)),'neither the adapter nor its runtime runs early: '+JSON.stringify(ranEarly));
 const listed=modules.map(file=>new URL(file,base+'skate/').href);
 assert.deepEqual(listed.filter(href=>!early.links.includes(href)),[],'every listed chunk is preloaded');
 for(const href of listed){
  const path=href.slice(base.length),count=asked.filter(each=>each===path).length;
  assert.equal(count,1,`${path} was fetched ${count} times`);
 }
 // The list is all of the site's code he loads, and the level sources are not on it.
 const scripts=asked.filter(path=>/^assets\/[^/]+\.js$/.test(path));
 assert.deepEqual(scripts.filter(path=>!listed.includes(base+path)),[],'every script the visit fetched is listed');
 assert.deepEqual([...listed.map(href=>href.slice(base.length)),...scripts].filter(path=>levelSourcesChunk.test(path)),[],'the main game\'s level sources stay out of BoneMan\'s runtime');
 assert.equal(early.preloadedAtStep,0,'the runtime is asked for before the archive has taken a step');
 assert.equal(early.ran,ranEarly.length,'the loader ran every early chunk');
 assert.ok(early.adapterAtStep>120,`the adapter started at step ${early.adapterAtStep}, before the archive had settled`);
 // His recorded motion is fetched once, by the loader, and taken over.
 assert.deepEqual(asked.filter(path=>motionFile.test(path)).sort(),['motion-study/jak/motion.json.gz','motion-study/skate/gameplay.json.gz'],'each motion file is fetched once');
 assert.deepEqual(early.left,[],'the adapter took the early motion downloads');
 console.log('Early runtime',JSON.stringify({chunks:listed.length,ranEarly:early.ran,preloadedAtStep:early.preloadedAtStep,adapterAtStep:early.adapterAtStep}));
 const state=await page.evaluate(()=>shopifyBoneMan.native.diagnostics);
 assert.equal(state.level,'atlantis');assert.ok(state.colliders>100&&state.rails>10);assert.ok(state.position.every(Number.isFinite));
 console.log('Atlantis map',JSON.stringify({pos:state.position,colliders:state.colliders,rails:state.rails,verts:state.vertMeshes}));
 await page.keyboard.down('w');
 await wait(()=>Math.abs(shopifyBoneMan.native.player.speed)>2);
 await page.keyboard.down('Space');
 await wait(()=>shopifyBoneMan.native.player.boardRolling&&shopifyBoneMan.native.player.grounded);
 const mounted=await page.evaluate(()=>shopifyBoneMan.native.player.pos.toArray());
 // The spawn faces a ramp eight metres off. Under slow frames he reaches its
 // lip before × lands and sets the tail there, with × and the stick already
 // held. The drop-in then waits for a fresh tap, as the controls panel says.
 const outcome=await (await wait(start=>{
  const p=shopifyBoneMan.native.player;
  if(p.boardRolling&&p.grounded&&Math.hypot(p.pos.x-start[0],p.pos.z-start[2])>1)return 'rolled';
  return shopifyBoneMan.native.diagnostics.lip!==null&&p.speed===0?'tail set':null;
 },mounted)).jsonValue();
 if(outcome==='tail set'){
  console.log('Atlantis mount set the tail on the lip first');
  await page.keyboard.up('Space');await wait(()=>!shopifyBoneMan.controls.input.jumpHeld);
  await page.keyboard.down('Space');
  await wait(start=>{
   const p=shopifyBoneMan.native.player;
   return p.boardRolling&&p.grounded&&Math.hypot(p.pos.x-start[0],p.pos.z-start[2])>1;
  },mounted);
 }
 await page.keyboard.up('Space');await page.keyboard.up('w');
 await page.evaluate(()=>shopifyBoneMan.setMode(false));await wait(()=>rider.root.visible&&!shopifyBoneMan.native.active);
 await page.evaluate(()=>shopifyBoneMan.setMode(true));await wait(()=>shopifyBoneMan.native.active&&!rider.root.visible);
},{viewport:{width:390,height:844},isMobile:true,hasTouch:true});

await run('mobile',base+'skate/?webgl=true&player=boneman',async(page,wait)=>{
 await wait(()=>window.shopifyBoneMan?.native?.active&&shopifyBoneMan.native.diagnostics.steps>120);
 // Use the open, flat plaza for a reproducible portrait fit. The default
 // spawn rolls downhill; a software-rendering stall can advance the rider
 // through several physics steps before the original follow camera catches up.
 const placed=await page.evaluate(()=>{sim.teleported({x:65,y:7.58,z:-10,yawDeg:90});shopifyBoneMan.native.player.speed=0;return shopifyBoneMan.native.steps;});
 await wait(step=>shopifyBoneMan.native.steps>step+120,placed);
 assert.equal(await page.locator('#boneman-touch .bm-face').count(),4);
 assert.equal(await page.locator('#boneman-touch .bm-trigger').count(),1);
 assert.ok(await page.locator('#boneman-touch').isVisible());
 const layout=await page.evaluate(()=>({width:innerWidth,panel:document.querySelector('#boneman-controls').getBoundingClientRect().toJSON(),touch:document.querySelector('#boneman-touch').getBoundingClientRect().toJSON()}));
 assert.ok(layout.panel.top<70&&layout.panel.right<=layout.width);assert.ok(layout.touch.right<=layout.width);
 const diamond=await page.evaluate(()=>Object.fromEntries([...document.querySelectorAll('#boneman-touch .bm-face')].map(b=>{
  const r=b.getBoundingClientRect();return [b.dataset.action,{x:r.x+r.width/2,y:r.y+r.height/2,width:r.width}];})));
 assert.ok(diamond.grind.y<diamond.spin.y&&diamond.spin.y===diamond.grab.y&&diamond.jump.y>diamond.grab.y);
 assert.ok(diamond.spin.x<diamond.jump.x&&diamond.jump.x===diamond.grind.x&&diamond.grab.x>diamond.jump.x);
 assert.ok(Object.values(diamond).every(b=>b.width>=48));
 const button=await page.locator('#boneman-touch [data-action=grind]').boundingBox(),cdp=await contextSession(page);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:button.x+button.width/2,y:button.y+button.height/2}]});
 await wait(()=>shopifyBoneMan.controls.input.grindHeld);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await wait(()=>!shopifyBoneMan.controls.input.grindHeld);
 assert.equal(await page.evaluate(()=>shopifyBoneMan.native.player.boardRolling),false,'BoneMan starts on foot');
 await page.evaluate(()=>{const p=shopifyBoneMan.native.player,step=p.step.bind(p);window.__touchMovement={launched:0,taps:0};
  p.step=(dt,input,level)=>{const charged=p.charging,release=input.jumpReleased;
   if(input.jumpPressed&&input.jumpReleased)__touchMovement.taps++;step(dt,input,level);
   if(charged&&release&&!p.grounded&&p.vVel>0)__touchMovement.launched++;
  };
 });
 const cross=diamond.jump;
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:cross.x,y:cross.y}]});
 await wait(()=>shopifyBoneMan.native.player.chargeTimer>=.2);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:cross.x,y:cross.y},{id:2,x:cross.x+5,y:cross.y}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[{id:2,x:cross.x+5,y:cross.y}]});
 assert.equal(await page.evaluate(()=>shopifyBoneMan.controls.input.jumpHeld),true,'one finger cannot release another held Cross');
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await wait(()=>__touchMovement.launched>0);await wait(()=>shopifyBoneMan.native.player.grounded);
 await page.locator('#boneman-touch [data-action=jump]').dispatchEvent('click',{detail:0});
 await wait(()=>__touchMovement.taps>0);await wait(()=>shopifyBoneMan.native.player.grounded);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:3,x:cross.x,y:cross.y}]});
 await wait(()=>shopifyBoneMan.native.player.chargeTimer>=.2);
 const launches=await page.evaluate(()=>__touchMovement.launched);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
 await wait(()=>!shopifyBoneMan.controls.input.jumpHeld&&!shopifyBoneMan.native.player.charging);
 assert.equal(await page.evaluate(()=>__touchMovement.launched),launches,'cancelled touches never jump');
 const settled=await page.evaluate(()=>shopifyBoneMan.native.steps);await wait(n=>shopifyBoneMan.native.steps>n+90,settled);
 console.log('BoneMan diamond: hold/release jump, multi-touch, quick taps and cancellation');
 const framing=await page.evaluate(()=>{
  // His pose bounds are in rider space; the park camera sees them R times smaller.
  const p=shopifyBoneMan.native.player,c=shopifyBoneMan.host.camera(),bounds=p.cameraPoseBounds,V=p.pos.constructor,points=[],R=shopifyBoneMan.native.diagnostics.riderScale;
  for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z])points.push(new V(x,y,z).multiplyScalar(R).project(c));
  return {minX:Math.min(...points.map(v=>v.x)),maxX:Math.max(...points.map(v=>v.x)),minY:Math.min(...points.map(v=>v.y)),maxY:Math.max(...points.map(v=>v.y))};
 });
 console.log('Portrait framing',framing);
 assert.ok(framing.minX>-.98&&framing.maxX<.98&&framing.minY>-.98&&framing.maxY<.98,'the whole posed hero fits the portrait view');
 // Start a roll on the supported plaza, then charge and roll one actual
 // touch contact across the diamond. The lift belongs to Cross and the new
 // press to Square, even when they arrive within a single physics step.
 await page.evaluate(()=>{
   sim.teleported({x:65,y:7.58,z:-10,yawDeg:90});
   const p=shopifyBoneMan.native.player, step=p.step.bind(p);
   window.__thumbFlip={started:false,chord:false,flipped:false,landed:false,events:[]};
   p.step=(dt,input,level)=>{
     // Set the physical approach on the first real contact. Browser/compositor
     // latency before touchStart must not let a staged board coast into a wall.
     if(!__thumbFlip.started&&input.jumpPressed){
       __thumbFlip.started=true;p.pos.set(65,7,-10).divideScalar(shopifyBoneMan.native.diagnostics.riderScale);p.prevPos.copy(p.pos);
       p.axisF.set(0,0,1);p.axisL.set(1,0,0);p.freeSkate=p.grounded=true;p.state='ride';p.speed=4;
       p.groundHit=p.queryGround(level);p.rideNormal.copy(p.groundHit.normal);p.resetRenderInterpolation();
     }
     __thumbFlip.chord||=input.jumpReleased&&input.spinPressed;
     if(input.jumpPressed||input.jumpReleased||input.spinPressed) __thumbFlip.events.push({
       jump:input.jumpPressed,release:input.jumpReleased,square:input.spinPressed,charging:p.charging,
       mounted:p.freeSkate,state:p.state,source:shopifyBoneMan.host.touch()});
     step(dt,input,level);
     __thumbFlip.flipped||=__thumbFlip.chord&&p.flipKind==='kick'&&p.flipT>0;
     __thumbFlip.landed||=__thumbFlip.flipped&&p.grounded&&!p.isBailing&&p.comboLabels.includes('Kickflip');
   };
 });
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:4,x:cross.x,y:cross.y}]});
 await page.waitForFunction(()=>shopifyBoneMan.native.player.chargeTimer>=.2,null,{timeout:40000});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:4,x:diamond.spin.x,y:diamond.spin.y}]});
 await page.waitForFunction(()=>window.__thumbFlip.flipped,null,{timeout:40000}).catch(async error=>{
   throw new Error(error.message+' '+JSON.stringify(await page.evaluate(()=>window.__thumbFlip)));
 });
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await wait(()=>window.__thumbFlip.landed);
 await wait(()=>{
   const p=shopifyBoneMan.native.player,c=shopifyBoneMan.host.camera();
   const centre=p.cameraPoseBounds.getCenter(p.pos.clone()).multiplyScalar(shopifyBoneMan.native.diagnostics.riderScale).project(c);
   return centre.z>-1&&centre.z<1&&Math.abs(centre.x)<.92&&Math.abs(centre.y)<.92;
 });
 console.log('One thumb rolled Cross into Square and kickflipped the board');
 // A turned phone moves the diamond, and its safe areas arrive after the
 // resize event: a status rail appears beside it, then changes sides. Every
 // button must answer where it is drawn, and a held thumb must follow it.
 const rail=async insets=>{
  try{await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets});}
  catch{await page.evaluate(right=>{let style=document.querySelector('#test-rail');if(!style){style=document.createElement('style');style.id='test-rail';document.head.append(style);}
   style.textContent=`#boneman-touch{right:${right}px!important}`;},Math.max(16,insets.right+8));}
  await page.waitForTimeout(400);
 };
 const centre=async action=>{const box=await page.locator(`#boneman-touch [data-action=${action}]`).boundingBox();return {x:box.x+box.width/2,y:box.y+box.height/2};};
 const held=(action,timeout=10000)=>page.waitForFunction(action=>shopifyBoneMan.controls.input[action+'Held'],action,{timeout});
 const answers=async label=>{
  for(const action of ['jump','grab','spin','grind']){
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[await centre(action)]});
   await held(action).catch(()=>{throw new Error(`${label}: ${action} did not answer where it is drawn`);});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await wait(action=>!shopifyBoneMan.controls.input[action+'Held'],action);
  }
 };
 await page.setViewportSize({width:844,height:390});await page.waitForTimeout(400);await answers('Turned on its side');
 await rail({top:0,left:0,bottom:21,right:84});await answers('Rail on the right');
 assert.ok(await page.evaluate(()=>document.querySelector('#boneman-touch').getBoundingClientRect().right<=innerWidth-84),'the diamond stays clear of the rail');
 await rail({top:0,left:84,bottom:21,right:0});await answers('Rail on the left');
 assert.ok(await page.evaluate(()=>document.querySelector('#boneman-hud .bm-hud-fruit').getBoundingClientRect().left>=84),'the HUD stays clear of the rail');
 assert.deepEqual(await page.evaluate(()=>{const r=document.querySelector('#root').getBoundingClientRect();return [r.left,r.top,r.width,r.height];}),[0,0,844,390],'the page reaches every edge');
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:9,...await centre('jump')}]});await held('jump');
 await rail({top:0,left:0,bottom:21,right:84});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:9,...await centre('spin')}]});
 await held('spin').catch(()=>{throw new Error('A held thumb lost Square when the rail moved the diamond');});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await page.setViewportSize({width:390,height:844});await rail({top:59,left:0,bottom:34,right:0});await answers('Upright again');
 console.log('The diamond answers where it is drawn through turns and a moving status rail');
 // A Home Screen app can be told about a viewport that stops short of the
 // screen: here 84 px short on the right, behind a status rail. The game
 // reaches the screen's edge; the controls keep to the viewport and answer.
 const device=async(app,size)=>{await page.evaluate(([app,[width,height]])=>{
  Object.defineProperty(navigator,'standalone',{get:()=>app,configurable:true});
  Object.defineProperty(screen,'width',{get:()=>width,configurable:true});Object.defineProperty(screen,'height',{get:()=>height,configurable:true});
 },[app,size]);};
 const game=()=>page.evaluate(()=>{const box=q=>{const r=document.querySelector(q).getBoundingClientRect();return [r.left,r.top,r.width,r.height].map(Math.round);};
  return {root:box('#root'),canvas:box('#root canvas'),pad:box('#boneman-touch'),inner:[innerWidth,innerHeight]};});
 await device(true,[626,890]);await page.setViewportSize({width:806,height:626});await rail({top:0,left:0,bottom:21,right:84});await page.waitForTimeout(1200);
 let filled=await game();
 if(filled.root.join()!=='0,0,890,626'||filled.canvas.join()!=='0,0,890,626')throw new Error(`The game stopped short of the screen: ${JSON.stringify(filled)}`);
 if(filled.pad[0]+filled.pad[2]>806)throw new Error(`The diamond left the viewport: ${JSON.stringify(filled)}`);
 await answers('Viewport short of the screen');
 // A page the system keeps clear of the rail has the same gap and no safe
 // area beside it. Nothing it draws could reach in, so it keeps its size.
 await rail({top:0,left:0,bottom:21,right:0});await page.waitForTimeout(1200);filled=await game();
 if(filled.root.join()!=='0,0,806,626')throw new Error(`A page kept clear of the rail was sized past it: ${JSON.stringify(filled)}`);
 await device(false,[390,844]);await page.setViewportSize({width:390,height:844});await rail({top:59,left:0,bottom:34,right:0});await answers('Back in the browser');
 console.log('A Home Screen app fills a screen wider than its reported viewport');
},{viewport:{width:390,height:844},isMobile:true,hasTouch:true});

await run('root',base,async(page,wait)=>{
 await wait(()=>document.body.textContent.includes('Codex/sol fork')&&document.body.innerText.includes('NEW GAME'));
 assert.equal(await page.locator('#boneman-controls').count(),0);
});
function contextSession(page){return page.context().newCDPSession(page);}
assert.ok(report.cases.every(value=>value.pass));assert.deepEqual(report.errors,[]);assert.deepEqual(report.http,[]);assert.deepEqual(report.external,[]);
console.log('PASS packaged Shopify/BoneMan checks with clean console, local assets and native-resolution rendering');

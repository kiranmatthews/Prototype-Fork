import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {checkShopifyMap} from './shopify-map-browser-checks.mjs';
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
 const page=await context.newPage();page.setDefaultTimeout(30000);
 page.on('pageerror',error=>report.errors.push({name,error:error.message}));
 page.on('console',message=>{if(message.type()==='error'||message.text().startsWith('sfx: failed to load'))report.errors.push({name,error:message.text()});});
 page.on('response',response=>{if(response.status()>=400)report.http.push({name,status:response.status(),url:response.url()});});
 page.on('request',request=>{if(/^https?:/.test(request.url())&&new URL(request.url()).origin!==new URL(base).origin)report.external.push(request.url());});
 const wait=(code,arg=null)=>page.waitForFunction(code,arg,{timeout:180000,polling:100});
 try{
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});console.log('Loading',name);
  await check(page,wait);await page.screenshot({path:join(output,name+'.png'),timeout:60000});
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

await run('controller',base+'skate/?webgl=true',async(page,wait)=>{
 await wait(()=>window.shopifyBoneMan?.diagnostics.ready);console.log('Ready: original skater');
 assert.equal(await page.evaluate(()=>shopifyBoneMan.native),null);
 await page.evaluate(()=>{__testPads=[null,{id:'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)',index:1,connected:true,mapping:'standard',axes:[.7,0,0,0],buttons:Array.from({length:18},()=>({pressed:false,value:0,touched:false}))}];});
 await wait(()=>shopifyBoneMan.controls.input.claimedSlot===1);
 const neutral=async()=>{await page.evaluate(()=>{__testPads[1].axes.fill(0);__testPads[1].buttons.forEach(b=>{b.pressed=false;b.value=0;});});await wait(()=>Boolean(shopifyBoneMan.controls.gamepad)&&!shopifyBoneMan.controls.input.menuReleaseGuard&&shopifyBoneMan.controls.previousButtons.every(value=>!value));};
 const press=button=>page.evaluate(button=>{__testPads[1].buttons[button].pressed=true;__testPads[1].buttons[button].value=1;},button);
 await neutral();
 await page.evaluate(()=>{__testPads[1].axes[1]=-.8;});
 await wait(()=>!sim.ctrl.StandingOff&&sim.ctrl.Speed>2);await neutral();
 await press(0);await wait(()=>sim.ctrl.CrouchHeld);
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
 assert.equal(await page.evaluate(async()=>{try{await fetch('/not-a-static-asset');return false;}catch{return true;}}),true);
 console.log('Mode return, skinned toon/wind, and network guard',wind);
 report.map=await checkShopifyMap(page);console.log('Real map rails, vert, lips, jump and respawn passed');
});

await run('atlantis',base+'skate/?webgl=true&level=atlantis&player=boneman',async(page,wait)=>{
 await wait(()=>window.shopifyBoneMan?.native?.active&&shopifyBoneMan.native.diagnostics.steps>20);
 const state=await page.evaluate(()=>shopifyBoneMan.native.diagnostics);
 assert.equal(state.level,'atlantis');assert.ok(state.colliders>100&&state.rails>10);assert.ok(state.position.every(Number.isFinite));
 console.log('Atlantis map',JSON.stringify({pos:state.position,colliders:state.colliders,rails:state.rails,verts:state.vertMeshes}));
 await page.keyboard.down('w');await wait(()=>Math.abs(shopifyBoneMan.native.player.speed)>2);await page.keyboard.up('w');
 await page.evaluate(()=>shopifyBoneMan.setMode(false));await wait(()=>rider.root.visible&&!shopifyBoneMan.native.active);
 await page.evaluate(()=>shopifyBoneMan.setMode(true));await wait(()=>shopifyBoneMan.native.active&&!rider.root.visible);
});

await run('mobile',base+'skate/?webgl=true&player=boneman',async(page,wait)=>{
 await wait(()=>window.shopifyBoneMan?.native?.active&&shopifyBoneMan.native.diagnostics.steps>120);
 // Use the open, flat plaza for a reproducible portrait fit. The default
 // spawn rolls downhill; a software-rendering stall can advance the rider
 // through several physics steps before the original follow camera catches up.
 const placed=await page.evaluate(()=>{sim.teleported({x:65,y:7.58,z:-10,yawDeg:90});shopifyBoneMan.native.player.speed=0;return shopifyBoneMan.native.steps;});
 await wait(step=>shopifyBoneMan.native.steps>step+120,placed);
 assert.equal(await page.locator('#boneman-touch button').count(),4);
 assert.ok(await page.locator('#boneman-touch').isVisible());
 const layout=await page.evaluate(()=>({width:innerWidth,panel:document.querySelector('#boneman-controls').getBoundingClientRect().toJSON(),touch:document.querySelector('#boneman-touch').getBoundingClientRect().toJSON()}));
 assert.ok(layout.panel.top<70&&layout.panel.right<=layout.width);assert.ok(layout.touch.right<=layout.width);
 const button=await page.locator('#boneman-touch button').first().boundingBox(),cdp=await contextSession(page);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:button.x+button.width/2,y:button.y+button.height/2}]});
 await wait(()=>shopifyBoneMan.controls.input.grindHeld);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await wait(()=>!shopifyBoneMan.controls.input.grindHeld);
 const framing=await page.evaluate(()=>{
  const p=shopifyBoneMan.native.player,c=shopifyBoneMan.host.camera(),bounds=p.cameraPoseBounds,V=p.pos.constructor,points=[];
  for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z])points.push(new V(x,y,z).project(c));
  return {minX:Math.min(...points.map(v=>v.x)),maxX:Math.max(...points.map(v=>v.x)),minY:Math.min(...points.map(v=>v.y)),maxY:Math.max(...points.map(v=>v.y))};
 });
 console.log('Portrait framing',framing);
 assert.ok(framing.minX>-.98&&framing.maxX<.98&&framing.minY>-.98&&framing.maxY<.98,'the whole posed hero fits the portrait view');
},{viewport:{width:390,height:844},isMobile:true,hasTouch:true});

await run('root',base,async(page,wait)=>{
 await wait(()=>document.body.textContent.includes('Codex/sol fork')&&document.body.innerText.includes('NEW GAME'));
 assert.equal(await page.locator('#boneman-controls').count(),0);
});
function contextSession(page){return page.context().newCDPSession(page);}
assert.ok(report.cases.every(value=>value.pass));assert.deepEqual(report.errors,[]);assert.deepEqual(report.http,[]);assert.deepEqual(report.external,[]);
console.log('PASS packaged Shopify/BoneMan checks with clean console, local assets and native-resolution rendering');

import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

// The Beach plaza, facing forty-five metres of open flat.
const START=[125.324,7.05,14.6],YAW=67.5;
// The run's grab: Circle goes down this many of the park's fixed steps (0.02 s each) after its ollie leaves
// the ground, and comes up this many after. The grab takes 0.15 s to come back (TUNING.grabRelease), so the
// board is under him again a third of a second into an air of 0.6 s on the flat, and of about half a second
// where a slow machine has the run come down on the bank at the end of the flat.
//
// The run had held Q for 0.38 s from 0.1 s after the pop, so its grab was still coming back at touchdown
// (under software rendering, where the keys are read once a drawn frame of half a second, it went down a
// tenth of a second before touchdown). A landing assist let go of a grab in the last quarter second of a
// board air, and the run landed. 4fe4d6e8 (9 December 2026) took the assist out: a grab held into touchdown
// is a wipeout, as in the main game. A take with a wipeout in it does not play back step for step (his rag
// doll starts from how he is drawn, which a take does not hold: a fault of its own, written up apart from
// this check), so playback left the run just after that landing. The grab is now one he lands, keyed
// against the fixed step so that it is the same grab however slowly the page draws.
const GRAB={down:2,up:9};

/** BoneMan's replays in the park: record a varied run with F8, load the saved
 * file with the Load replay button, and require playback to retrace every
 * fixed step the run took, through a Shopify placement and a respawn. */
export async function checkShopifyReplay(page,output) {
  const settle=(code,arg=null,timeout=90000)=>page.waitForFunction(code,arg,{timeout,polling:50});
  const status=()=>page.locator('[data-replay-status]').innerText();
  const place=()=>page.evaluate(([x,y,z,yawDeg])=>{sim.teleported({x,y:y+shopifyBoneMan.host.bodyOffset,z,yawDeg});},[...START,YAW]);
  const standing=()=>settle(()=>{const p=shopifyBoneMan.native.player;return p.grounded&&!shopifyBoneMan.native.boarding&&p.speed<.01;});
  // The plaza, then a fresh take from there: a skater change begins one.
  await place();await standing();
  await page.keyboard.press('b');await settle(()=>!shopifyBoneMan.native.active);
  await page.evaluate(()=>{
    const n=shopifyBoneMan.native,p=n.player,step=p.step.bind(p),tick=n.step.bind(n);
    // Each fixed step's outcome, by the input frame it consumed, and the live steps he spent grabbing or wiped out.
    window.__takes={mode:'live',live:[],play:[],grabbed:0,wipeouts:[],bails:[],grab:null};
    // (and what began each wipeout, and where)
    const bail=p.bail.bind(p);
    p.bail=(...args)=>{
      const trace=window.__takes;
      if(trace.mode==='live'&&!n.takes.replaying)trace.bails.push({frame:n.takes.recorder.frames-1,cause:args[2]??'balance',
        state:p.state,position:[p.pos.x,p.pos.y,p.pos.z].map(v=>+(v*n.diagnostics.riderScale).toFixed(2)),speed:+p.speed.toFixed(2)});
      return bail(...args);
    };
    p.step=(dt,input,level)=>{
      step(dt,input,level);
      const t=n.takes,trace=window.__takes;
      if(trace.mode==='live'&&!t.replaying){
        trace.live[t.recorder.frames-1]=[p.pos.x,p.pos.y,p.pos.z,p.state,p.speed];
        if(p.grabPhase!=='none')trace.grabbed++;
        if(p.isBailing)trace.wipeouts.push(t.recorder.frames-1);
      }
      if(trace.mode==='play'&&t.replaying)trace.play[t.frame-1]=[p.pos.x,p.pos.y,p.pos.z,p.state,p.speed];
    };
    // Circle for the run's grab, in the first air to begin once `grab` is set: a key event on the page and a
    // reading of the devices between two fixed steps of that air, as both fall when the page draws every step.
    const circle=type=>{
      (document.activeElement??document.body).dispatchEvent(new KeyboardEvent(type,{code:'KeyQ',key:'q',bubbles:true}));
      shopifyBoneMan.controls.update(shopifyBoneMan.host.touch());
    };
    n.step=input=>{
      const grab=window.__takes.grab;
      if(grab&&!grab.done){
        if(p.state!=='air'){grab.ready=true;grab.air=0;}else if(grab.ready)grab.air++;
        if(grab.air===grab.down)circle('keydown');
        if(grab.air===grab.up){circle('keyup');grab.done=true;}
      }
      tick(input);
    };
  });
  await page.keyboard.press('b');await settle(()=>shopifyBoneMan.native.active&&shopifyBoneMan.native.takes.frames>0);
  const frames=()=>page.evaluate(()=>shopifyBoneMan.native.takes.frames);
  const hold=async(keys,ms)=>{for(const key of keys)await page.keyboard.down(key);await page.waitForTimeout(ms);for(const key of [...keys].reverse())await page.keyboard.up(key);};
  // The park's own orbit, as its mouse look drives it (x, y, wheel, playing,
  // driving): on foot he runs where it looks.
  const turn=dx=>page.evaluate(dx=>sim.cam.drag(dx,0,0,true,false),dx);

  // A run on foot, a mount, carves under a moving camera, an ollie with a
  // flip, a grab, a respawn and a Shopify placement.
  await hold(['w'],500);await turn(120);await hold(['w'],500);
  await page.keyboard.down('w');await page.keyboard.down('Space');
  await settle(()=>shopifyBoneMan.native.boarding&&shopifyBoneMan.native.player.grounded&&shopifyBoneMan.native.diagnostics.speed>3,null,30000);
  await page.keyboard.up('Space');
  await turn(70);await hold(['a'],350);await turn(-90);await hold(['d'],350);
  await hold(['Space'],450);await page.waitForTimeout(100);await page.keyboard.press('f');
  // (the grab is set for the next ollie while the run rolls on from this one, so that it takes no time of its own)
  await Promise.all([page.waitForTimeout(1000),page.evaluate(grab=>{window.__takes.grab={...grab,ready:false,air:0,done:false};},GRAB)]);
  await hold(['Space'],450);await settle(()=>window.__takes.grab.done,null,30000);await page.waitForTimeout(600);
  await page.keyboard.up('w');
  await page.keyboard.press('r');await page.waitForTimeout(600);
  await hold(['w'],500);
  await place();await page.waitForTimeout(400);await hold(['s'],400);
  const recorded=await frames();
  assert.ok(recorded>360,`the run was recorded fixed step by fixed step: ${recorded}`);
  const ran=await page.evaluate(()=>{const {live,grabbed,wipeouts,bails}=window.__takes;
    return {air:live.filter(s=>s&&s[3]==='air').length,traced:live.filter(Boolean).length,grabbed,wipeouts:wipeouts.length,wipeout:wipeouts[0]??null,bail:bails[0]??null};});
  assert.ok(ran.air>=20,`the run left the ground: ${JSON.stringify(ran)}`);
  assert.ok(ran.grabbed>=GRAB.up-GRAB.down,`he grabbed the board in the air: ${JSON.stringify(ran)}`);
  // (playback of a take with a wipeout in it is not this check's: see GRAB)
  assert.equal(ran.wipeouts,0,`the run is one he stays up through: ${JSON.stringify(ran)}`);

  // F8 saves the take as the main game saves its takes.
  const [download]=await Promise.all([page.waitForEvent('download'),page.keyboard.press('F8')]);
  await page.evaluate(()=>{window.__takes.mode='off';});
  const name=download.suggestedFilename(),file=join(output,name);
  assert.match(name,/^replay-ShopifySkate-beach-\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d\.json$/);
  await download.saveAs(file);
  const take=JSON.parse(await readFile(file,'utf8'));
  assert.match(await status(),/Replay saved · \d+\.\d s of input\. Drop the file into the chat/);
  assert.equal(take.v,2);assert.equal(take.level,'shopify-skate:beach');assert.equal(take.shopify.map,'beach');
  assert.ok(take.frames>=recorded&&take.mx.length===take.frames&&take.cy.length===take.frames,'every stream has a value per frame');
  assert.equal(take.shopify.placements.length,1,'the Shopify placement is part of the take');
  assert.ok(take.shopify.directions.length>=1,'the flip brought its own direction');
  assert.equal(take.shopify.trail.length,Math.floor(take.frames/30));
  assert.ok(new Set(take.cy).size>2,'the camera turned during the take');
  const restarts=take.b.filter(mask=>mask&(1<<9)).length;
  assert.ok(restarts>=1,'the respawn is an input of the take');

  // Load replay plays the file from its start, through the placement.
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.locator('[data-replay=load]').click()]);
  await page.evaluate(()=>{window.__takes.mode='play';});
  await chooser.setFiles(file);
  await settle(()=>shopifyBoneMan.native.takes.replaying,null,20000);
  assert.equal(await page.locator('[data-replay=save]').innerText(),'Stop replay');
  assert.match(await status(),/^Replay \d+\.\d \/ \d+\.\d s/);
  await settle(()=>!shopifyBoneMan.native.takes.replaying,null,take.frames/60*1000*8+60000);
  await page.evaluate(()=>{window.__takes.mode='off';});
  assert.equal(await status(),'Replay done');
  assert.equal(await page.locator('[data-replay=save]').innerText(),'Save replay');
  const result=await page.evaluate(()=>{
    const {live,play}=window.__takes,t=shopifyBoneMan.native.takes;
    return {live,play,divergence:t.divergence,maxDistance:t.maxDistance};
  });
  let first=-1,largest=0,states=0;
  for(let i=0;i<take.frames;i++){
    const a=result.live[i],b=result.play[i];
    assert.ok(a&&b,`frame ${i} ran live and in playback`);
    const distance=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
    if(distance>largest)largest=distance;
    if((distance>0||a[3]!==b[3]||a[4]!==b[4])&&first<0)first=i;
    if(a[3]!==b[3])states++;
  }
  await writeFile(join(output,'replay-trace.json'),JSON.stringify({file:name,frames:take.frames,first,largest,live:result.live.slice(0,take.frames),play:result.play.slice(0,take.frames)}));
  assert.equal(first,-1,`playback left the run at frame ${first}: live ${JSON.stringify(result.live[first])} playback ${JSON.stringify(result.play[first])}`);
  // The trail is stored to a tenth of a millimetre.
  assert.equal(result.divergence,null);assert.ok(result.maxDistance<1e-4,`the trail agrees: ${result.maxDistance}`);

  // A dropped file: the main game's take, and something else.
  const drop=(text,fileName)=>page.evaluate(([text,fileName])=>{
    const data=new DataTransfer();data.items.add(new File([text],fileName,{type:'application/json'}));
    dispatchEvent(new DragEvent('drop',{dataTransfer:data,bubbles:true,cancelable:true}));
  },[text,fileName]);
  const mainTake={...take,level:'jungle-cup'};delete mainTake.shopify;
  await drop(JSON.stringify(mainTake),'replay-JungleCup.json');
  await settle(()=>/from the main game \(jungle-cup\)/.test(document.querySelector('[data-replay-status]').textContent),null,10000);
  await drop('not json','notes.txt');
  await settle(()=>document.querySelector('[data-replay-status]').textContent==='That file is not a replay',null,10000);
  // A dropped take plays too, and Stop replay hands control back mid-take.
  await drop(JSON.stringify(take),name);
  await settle(()=>shopifyBoneMan.native.takes.replaying&&shopifyBoneMan.native.takes.frame>60,null,20000);
  await page.locator('[data-replay=save]').click();
  await settle(()=>!shopifyBoneMan.native.takes.replaying&&document.querySelector('[data-replay-status]').textContent==='Replay stopped',null,10000);
  await page.waitForTimeout(300);
  assert.ok(await frames()>0,'a stopped replay hands control back in a fresh take');
  return {file:name,frames:take.frames,placements:take.shopify.placements.length,directions:take.shopify.directions.length,
    restarts,cameraYaws:new Set(take.cy).size,moving:take.shopify.moving,largest};
}

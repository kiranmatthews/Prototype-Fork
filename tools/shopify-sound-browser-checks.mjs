import assert from 'node:assert/strict';

// The Beach plaza, facing forty-five metres of open flat.
const START=[125.324,7.05,14.6],YAW=67.5;

/** Shopify's board sounds follow its controller, which BoneMan drives on foot
 * as well as on the board. Read what its sound system is told, and what both
 * mixers start, while he runs, jumps, mounts and rides on the Beach. */
export async function checkShopifySound(page) {
  const place=()=>page.evaluate(([x,y,z,yawDeg])=>{sim.teleported({x,y:y+shopifyBoneMan.host.bodyOffset,z,yawDeg});},[...START,YAW]);
  // Both mixers wait for a gesture before they make sound, and the park's ignores modifier keys.
  await page.keyboard.press('w');
  await page.waitForFunction(()=>window.skateSfx?.engine?.ctx,null,{timeout:30000});
  await page.evaluate(()=>{
    const {native:n,host}=shopifyBoneMan,engine=skateSfx.engine;
    const sound=window.__sound={plays:[],starts:[],samples:[]};
    if(!engine.__heard){
      const play=engine.play.bind(engine);engine.__heard=true;
      engine.play=(name,options)=>{window.__sound.plays.push({name,gain:options?.gain??1});return play(name,options);};
      const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...args){
        window.__sound.starts.push({own:this.context!==skateSfx.engine.ctx,seconds:this.buffer?.duration??0});return start.apply(this,args);
      };
    }
    // One reading a drawn frame: BoneMan, and what the park's sound system last heard.
    const read=()=>{
      const p=n.player,last=skateSfx.last??{},roll=[...skateSfx.loops].filter(([name])=>name.startsWith('roll.')).reduce((sum,[,loop])=>sum+loop.level,0);
      sound.samples.push({boarding:n.boarding,grounded:p.grounded,clip:p.animationClipHint,speed:n.diagnostics.speed,
        told:last.state,toldSpeed:last.speed,roll,pops:sim.ctrl.popCount,landings:sim.ctrl.landingCount});
      if(window.__sound===sound)requestAnimationFrame(read);
    };
    requestAnimationFrame(read);
  });
  const take=()=>page.evaluate(()=>{const s=window.__sound;return {samples:s.samples.splice(0),plays:s.plays.splice(0),starts:s.starts.splice(0)};});
  const settle=(code,arg=null)=>page.waitForFunction(code,arg,{timeout:60000,polling:50});
  const standing=()=>settle(()=>{const p=shopifyBoneMan.native.player;return p.grounded&&!shopifyBoneMan.native.boarding&&p.animationClipHint==='player.idle';});
  const board=s=>/^(pop|land|wheels|seam|rattle|push)/.test(s.name);
  await place();await standing();await take();

  // A run on foot.
  await page.keyboard.down('w');
  await settle(()=>window.__sound.samples.filter(s=>!s.boarding&&s.grounded&&s.clip==='player.run'&&s.speed>5).length>=8);
  const run=await take();await page.keyboard.up('w');
  const running=run.samples.filter(s=>!s.boarding&&s.grounded&&s.clip==='player.run'&&s.speed>5);
  assert.ok(running.length>=5,'he ran on foot: '+JSON.stringify(run.samples.slice(-3)));
  assert.ok(running.every(s=>s.told==='ride'&&s.toldSpeed===0&&s.roll===0),
    'no wheels roll under a run on foot: '+JSON.stringify(running.find(s=>s.toldSpeed!==0||s.roll!==0)));
  assert.deepEqual(run.plays.filter(board),[],'no board sound under a run on foot');

  // A jump on foot, from a stand.
  await place();await standing();
  const before=(await take()).samples.at(-1);
  await page.keyboard.press('Space',{delay:60});
  await settle(()=>window.__sound.samples.some(s=>!s.grounded));
  await standing();await page.waitForTimeout(200);
  const jump=await take(),after=jump.samples.at(-1);
  assert.ok(jump.samples.some(s=>!s.grounded)&&jump.samples.every(s=>!s.boarding),'he jumped on foot');
  assert.deepEqual([after.pops,after.landings],[before.pops,before.landings],'a jump on foot is no pop and no landing of the board');
  assert.deepEqual(jump.plays.filter(board),[],'no board sound from a jump on foot');
  assert.ok(jump.samples.every(s=>s.told==='ride'&&s.toldSpeed===0),'no wheels spin in the air of a jump on foot');
  assert.ok(jump.starts.some(s=>s.own),'his own jump is heard');

  // Onto the board: a pop, a landing as hard as it was, and wheels that roll.
  await place();await standing();await take();
  await page.keyboard.down('w');await page.keyboard.down('Space');
  await settle(()=>shopifyBoneMan.native.boarding&&shopifyBoneMan.native.player.grounded&&shopifyBoneMan.native.diagnostics.speed>3);
  await page.keyboard.up('Space');
  await settle(landings=>sim.ctrl.landingCount>landings&&
    window.__sound.samples.filter(s=>s.landings>landings&&s.boarding&&s.grounded&&s.speed>3&&s.clip==='player.skate'&&s.roll>.05).length>=6,after.landings);
  const ride=await take();await page.keyboard.up('w');
  const rolling=ride.samples.filter(s=>s.landings>after.landings&&s.boarding&&s.grounded&&s.speed>3&&s.clip==='player.skate');
  assert.ok(rolling.length>=6&&rolling.slice(-3).every(s=>s.told==='ride'&&s.toldSpeed>3&&s.roll>.05),
    'wheels roll under the board: '+JSON.stringify(rolling.slice(-2)));
  const mounted=ride.samples.at(-1);
  assert.ok(mounted.pops>after.pops&&mounted.landings>after.landings,'the hop onto the board pops and lands');
  const impact=await page.evaluate(()=>({adapter:shopifyBoneMan.native.diagnostics.landingImpact,controller:sim.ctrl.lastLandingImpact}));
  assert.ok(impact.controller>1&&impact.controller===impact.adapter,'the park hears how hard he landed: '+JSON.stringify(impact));
  assert.ok(ride.plays.some(s=>s.name.startsWith('pop'))&&ride.plays.some(s=>s.name.startsWith('land')),JSON.stringify(ride.plays));

  // His footsteps, at a full frame rate: one drawn frame a tick.
  const steps=await page.evaluate(([x,y,z,yawDeg])=>{
    const {native:n,host,controls}=shopifyBoneMan,p=n.player;
    const input=Object.assign(Object.create(controls.input),{moveX:0,moveY:0,jumpHeld:false,jumpPressed:false,grabHeld:false});
    sim.teleported({x,y:y+host.bodyOffset,z,yawDeg});n.frame(input,0);
    const tick=count=>{for(let i=0;i<count;i++){n.step(input);n.frame(input,0);}};
    tick(20);input.moveY=1;tick(30);window.__sound.starts.length=0;
    let ran=0;for(let i=0;i<120;i++){tick(1);if(!n.boarding&&p.grounded&&p.animationClipHint==='player.run')ran++;}
    const heard=window.__sound.starts.filter(s=>s.own).length;
    // The park's sound switch silences his own mixer too.
    skateSfx.engine.setMuted(true);tick(2);const muted=n.diagnostics.ownSoundQuiet;window.__sound.starts.length=0;tick(60);
    const whileMuted=window.__sound.starts.filter(s=>s.own&&s.seconds<.35).length;
    skateSfx.engine.setMuted(false);tick(2);const unmuted=n.diagnostics.ownSoundQuiet;
    input.moveY=0;tick(30);
    return {ran,heard,muted,unmuted,whileMuted};
  },[...START,YAW]);
  assert.ok(steps.ran>100&&steps.heard>=4,'his footsteps are heard on foot: '+JSON.stringify(steps));
  assert.ok(steps.muted===true&&steps.unmuted===false&&steps.whileMuted===0,'his own sounds follow the park\'s sound switch: '+JSON.stringify(steps));
  await page.evaluate(()=>{window.__sound=null;});
  return {running:running.length,rolling:rolling.length,roll:rolling.at(-1).roll,impact:impact.controller,steps};
}

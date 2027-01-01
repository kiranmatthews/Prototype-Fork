// Play the editor's pieces with the normal input, camera, collision and
// animation update. Only the gamepad is virtual. No warps or speed writes.
import assert from 'node:assert/strict';
import {withPlatformCourse} from './editor-platform-browser.mjs';

async function connect(page) {
  await page.evaluate(() => {
    const pad=window.testPad={index:0, mapping:'standard', connected:true, id:'Standard gamepad',
      axes:[0,0,0,0], buttons:Array.from({length:18},()=>({value:0,pressed:false,touched:false}))};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
  });
}

function play(page,action) {
  return page.evaluate(async action => {
    const g=window.__game, p=g.player, pad=window.testPad, button=pad.buttons[0];
    const start=g.getLevel().time;
    const state=() => ({
      position:p.pos.toArray(), state:p.state, ground:p.grounded, sticky:p.groundHit?.sticky,
      ladder:!!p.heldLadder, swing:g.getLevel().ropeSwings.includes(p.ropeObj), loop:p.loopStatus,
      stick:g.input.moveY, elapsed:g.getLevel().time-start,
    });
    pad.axes[1]=action==='swing'?0:-1;
    try {
      for (let i=0;i<1200;i++) {
        button.pressed=action==='swing' && i<3;
        button.value=button.pressed?1:0;
        await new Promise(requestAnimationFrame);
        const s=state();
        if (action==='climb' && s.ladder && p.pos.y>1.1) return s;
        if (action==='exit' && !s.ladder && p.grounded && p.pos.z< -1) return s;
        if (action==='swing' && s.swing) return s;
        if (action==='turn' && s.loop.active && s.loop.progress>.18) return s;
        if (action==='land' && s.loop.completed && p.grounded && p.pos.z< -3) return s;
        if (s.elapsed>12 || p.state==='dead' || p.state==='finished') break;
      }
      throw new Error('Could not '+action+' '+JSON.stringify(state()));
    } finally {
      pad.axes[1]=0; button.pressed=false; button.value=0;
    }
  },action);
}

const climb={v:1,name:'Ladder approach',startWarpPad:false,spawn:[0,.05,5],killY:-40,components:[
  {t:'platform',p:[0,-.5,4],s:[12,1,18]}, {t:'gate',p:[0,4,-8]},
]};
await withPlatformCourse(climb,{visible:true}, async ({page,api,frame,id}) => {
  await connect(page);
  await api('view','player');
  const floor = await api('edit',{surface:'sticky',pace:2.5},0,id);
  assert.equal(floor.preset,'sticky');
  const top = await api('create',{type:'platform',x:0,y:3.5,z:-4.8},id);
  await api('edit',{width:6,height:1,depth:9},top.index,id);
  const rungs = await api('create',{type:'ropeladder',x:0,y:4,z:.3},id);
  await api('edit',{length:4},rungs.index,id);
  await frame();
  assert.ok(await page.evaluate(()=>__game.player.groundHit?.sticky));
  const grip=await play(page,'climb');
  assert.ok(grip.ladder && grip.stick>0);
  assert.equal((await api('context')).here,rungs.index);
  await api('create',{type:'suspensionBridge',x:18,y:4,z:-8},id);
  await frame();
  assert.ok(await page.evaluate(()=>__game.player.heldLadder===__game.getLevel().ladders[0]));
  await api('inspect',rungs.index,true);
  if (process.env.EDITOR_SCREENSHOT) await page.screenshot({path:process.env.EDITOR_SCREENSHOT});
  const topStep=await play(page,'exit');
  assert.ok(Math.abs(topStep.position[1]-4)<.1);
  assert.equal((await api('context')).here,top.index);
  console.log('PASS sticky floor, live grip, continued climb and upper landing');
  const [x,y,z]=(await api('context')).rider.position;
  const rope=await api('create',{type:'ropeswing',x,y:y+7.6,z:z-.25},id);
  await api('edit',{swing:.1,length:6},rope.index,id);
  assert.ok((await play(page,'swing')).swing);
  await api('edit',{width:7},top.index,id);
  await frame();
  assert.equal((await api('context')).here,rope.index);
  assert.ok((await api('save')).saved);
  console.log('PASS gamepad jump to rope swing, structural edit while hanging and save');
});

const ride={v:1,name:'Loop approach',startWarpPad:false,alwaysSkate:true,spawn:[0,.06,16],killY:-40,components:[
  {t:'platform',p:[0,-.5,10],s:[6,1,20]}, {t:'gate',p:[7,0,-30]},
]};
await withPlatformCourse(ride,{visible:true}, async ({page,api,frame,id}) => {
  await connect(page);
  await api('view','player');
  const loop=await api('create',{type:'loop',x:0,y:0,z:0},id);
  const exit=await api('create',{type:'platform',x:loop.fields.loopExitOffset,y:-.5,z:-17},id);
  await api('edit',{width:6,height:1,depth:36},exit.index,id);
  await api('create',{type:'speedpad',x:0,y:.055,z:7},id);
  await api('inspect',loop.index,true);
  await frame();
  const turn=await play(page,'turn');
  assert.ok(turn.loop.active);
  const continued=await page.evaluate(async ([loop,id])=>{
    const g=__game, api=g.editorApi;
    const before=g.player.loopStatus;
    await api.create({type:'ladder',x:-12,y:5,z:4},id);
    const after=g.player.loopStatus;
    return before.active && before.progress===after.progress && after.active &&
      (await api.context()).here===loop;
  },[loop.index,id]);
  assert.ok(continued,'edit keeps board on the same part of the loop');
  const landing=await play(page,'land');
  assert.equal(landing.loop.completed,1);
  assert.ok(Math.abs(landing.position[1])<.1 && !landing.loop.active);
  assert.equal((await api('context')).here,exit.index);
  assert.ok((await api('save')).saved);
  console.log('PASS board approach, speed pad, live loop rebuild and exit onto the offset deck');
});

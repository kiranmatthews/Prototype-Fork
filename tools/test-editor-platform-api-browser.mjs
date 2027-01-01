// Skydive client regression. Keep the inspector hidden and use only the
// public methods to author this course. Read the runtime to verify contact.
import assert from 'node:assert/strict';
import { withPlatformCourse } from './editor-platform-browser.mjs';

const fixture = {
  v:1, name:'Skydive course', spawn:[0,.1,6], killY:-30,
  components:[
    {t:'platform',p:[0,-.5,4],s:[14,1,14]},
    {t:'wall',p:[5,1,-17],s:[5,2,4],nm:'Bank',yaw:24},
    {t:'platform',p:[0,2,-10],s:[6,2,3],nm:'Landing'},
    {t:'platform',p:[18,-.5,0],s:[6,1,6],lk:true},
    {t:'gate',p:[0,0,-60]},
  ],
};

await withPlatformCourse(fixture, {visible:false}, async ({page, api, panel, frame, ready, id}) => {
  const help = await api('help'), initial = await api('context');
  assert.equal(help.version,2);
  assert.ok(help.platforms.switches.includes('walkableTop'));
  assert.equal(initial.level,id);
  assert.equal(initial.here,0);
  const hidden = async () => {
    const state = await api('context');
    assert.equal(state.view,'player');
    assert.equal(state.here,0);
    assert.equal(state.rider.grounded,true);
    assert.equal(await panel.isVisible(),false);
  };
  const make = async (type,x) => (await api('create',{type,x,y:3,z:-24},id)).index;
  const inspect = index => api('inspect',index);
  const change = (index,values) => api('edit',values,index,id);
  const supportsLanding = index => page.evaluate(i =>
    __game.getLevel().groundMeshes.some(mesh => mesh.userData.editorIdx === i),index);
  const verify = async (index,want) => {
    await frame();
    const got = await inspect(index);
    for (const [key,value] of Object.entries(want))
      assert.equal(got.fields[key],value,'#'+index+' '+key);
    return got;
  };
  await hidden();
  assert.equal(initial.ahead,2);
  const ahead = await inspect('ahead');
  assert.equal(ahead.index,2);
  assert.equal(ahead.name,'Landing');
  await hidden();
  const a = await make('mover',-12), b = await make('lift',0);
  const pad = await make('phasepad',12), path = await make('wallpath',24), belt = await make('conveyor',36);
  const initialDeck = await inspect(a);
  assert.deepEqual(initialDeck.options.axis,['x','y','z']);
  assert.equal(initialDeck.fields.orbit,false);
  // The axis and orbit must apply before the newly available numeric fields,
  // even if the caller supplied the radii first.
  await change(a,{radiusZ:3,speed:-.5,radiusX:2,orbit:true,axis:'y',reverseTravel:true});
  await verify(a,{radiusX:2,radiusZ:3,phase:0,axis:'y',orbit:true,speed:-.5,reverseTravel:true});
  assert.deepEqual(await page.evaluate(i => {
    const mover = __game.getLevel().movers.find(m => m.mesh.userData.editorIdx === i);
    return [mover.axisV.y,mover.orbit,mover.speed];
  },a),[-1,[2,3],-.5]);
  await api('undo');
  assert.deepEqual((await inspect(a)).fields,initialDeck.fields);
  // A rejected structural edit must preserve the redo stack and the old values.
  await assert.rejects(change(a,{axis:'z',orbit:true,radiusZ:5}),/radiusZ/);
  await assert.rejects(change(a,{axis:'x',orbit:'yes'}),/true or false/);
  await assert.rejects(change(a,{axis:'x',travelAxis:'z'}),/Duplicate/);
  assert.deepEqual((await inspect(a)).fields,initialDeck.fields);
  assert.ok((await api('context')).canRedo);
  await api('redo');
  await verify(a,{radiusX:2,radiusZ:3,speed:-.5});
  await assert.rejects(change(a,{pickupLift:true}),/pickupLift/);
  await change(a,{pickupPanels:true,travel:4,pickupFloorY:1,orbit:false});
  const lift = await verify(a,{pickupLift:true,pickupFloorY:1,speed:.5,travel:4});
  assert.equal(lift.position[1],5.5);
  assert.equal(lift.fields.orbit,undefined);
  assert.equal(await page.evaluate(() => __game.getLevel().pickupLifts.length),1);
  await assert.rejects(change(a,{axis:'x'}),/axis/);
  await change(a,{travelAxis:'z',pickupLift:false,phase:1,spin:20});
  await verify(a,{axis:'z',phase:1,spin:20});
  assert.equal(await page.evaluate(() => __game.getLevel().pickupLifts.length),0);
  console.log('PASS axis, orbit, dependent fields, pickup panels and atomic undo/redo');

  assert.equal(await supportsLanding(1),false);
  await change(1,{walkableTop:true});
  await verify(1,{walkableTop:true});
  assert.equal(await supportsLanding(1),true);
  await change(path,{walkableTop:false});
  await verify(path,{walkableTop:false});
  assert.equal(await supportsLanding(path),false);
  await change(path,{solid:false});
  await assert.rejects(change(path,{walkableTop:true}),/walkableTop/);
  await change(path,{walkableTop:true,solid:true});
  await verify(path,{solid:true,walkableTop:true});
  assert.equal(await supportsLanding(path),true);
  await change(belt,{speed:-3,axis:'z',chutes:false});
  await verify(belt,{axis:'z',chutes:false,'speedM/s':-3});
  await assert.rejects(change(belt,{speed:2,axis:'y'}),/axis/);
  await change(belt,{'speedM/s':'+=1'});
  await verify(belt,{'speedM/s':-2});
  await hidden();
  console.log('PASS wall caps, visibility of controls, conveyor axes and legacy speed field');

  const route = [b,a];
  await change(b,{speed:1.25,phase:.25});
  const pair = await inspect(route);
  assert.deepEqual(pair.options.sequence,['syncTravel','spacePhases']);
  const spaced = await api('sequence','spacePhases',route,id);
  assert.deepEqual(spaced.selection,route);
  assert.deepEqual(spaced.selectedPieces.map(p => p.timing.speed),[1.25,1.25]);
  assert.ok(Math.abs(spaced.selectedPieces[1].timing.phase - .25 - Math.PI) < 1e-8);
  await verify(a,{axis:'z',spin:20,speed:1.25});
  await api('undo');
  await verify(a,{speed:.5,phase:1});
  await api('redo');
  await change(route,{sequence:'syncTravel'});
  await verify(a,{speed:1.25,phase:.25});
  await assert.rejects(api('sequence','takeTurns',route,id),/Incompatible/);
  console.log('PASS ordered travel with an explicit list and a shared clock');

  const blocks = [2,1];
  const before = await inspect(blocks);
  assert.ok(before.options.convertTo.includes('slotstep'));
  const stored = () => page.evaluate(() => localStorage.getItem('solProtoUserLevels'));
  const previous = await stored();
  for (const indices of [[2,2],[1,3],[1,4096],[]])
    await assert.rejects(api('convert','slotstep',indices,id),/distinct, unlocked/);
  await assert.rejects(api('convert','slotstep',[2,path],id),/Incompatible/);
  await assert.rejects(api('convert','slotstep',blocks,'wrong-course'),/Course changed/);
  await assert.rejects(api('sequence','syncTravel',[a,pad],id),/Incompatible/);
  await assert.rejects(change(blocks,{convertTo:'phasepad',speed:3}),/alone/);
  assert.equal(await stored(),previous);
  assert.deepEqual((await api('context')).selection,blocks);
  const converted = await api('convert','slotstep','selected',id);
  assert.deepEqual(converted.selection,blocks);
  assert.deepEqual(converted.selectedPieces.map(p => p.type),['slotstep','slotstep']);
  assert.deepEqual(converted.selectedPieces.map(p => p.position[1]),[3,3]);
  assert.equal(converted.fields.yaw,24);
  assert.equal(converted.name,'Bank');
  await api('undo');
  assert.deepEqual((await inspect(blocks)).selectedPieces.map(p => p.type),['platform','wall']);
  await api('redo');
  await verify(1,{width:5,thickness:2,yaw:24});
  console.log('PASS all-or-nothing conversion, locked and stale targets, undo/redo, sizes and tops');

  await change(2,{cycle:8,turns:4,itsTurn:2,phase:.25,slide:.75});
  await change(pad,{litShare:.65,customLitShare:true});
  const steps = [2,pad,1];
  const together = await api('sequence','inSync',steps,id);
  for (const {timing} of together.selectedPieces) {
    assert.equal(timing.cycle,8);
    assert.equal(timing.turns,4);
    assert.equal(timing.itsTurn,2);
    assert.equal(timing.phase,.25);
  }
  await verify(2,{autoSlide:true,slide:1});
  await verify(pad,{customLitShare:false});
  await api('undo');
  await verify(pad,{customLitShare:true,litShare:.65});
  await verify(2,{autoSlide:false,slide:.75});
  const row = await change(steps,{sequence:'takeTurns'});
  assert.deepEqual(row.selectedPieces.map(p => p.timing.itsTurn),[0,1,2]);
  assert.deepEqual(row.selectedPieces.map(p => p.timing.turns),[3,3,3]);
  await assert.rejects(change(1,{autoSlide:true,slide:1}),/automatic/);
  await hidden();
  const saved = await api('save');
  assert.ok(saved.saved && saved.storageHealthy);
  console.log('PASS mixed step clock, turn order, removal and restoration of custom durations');

  await page.reload({waitUntil:'domcontentloaded'});
  await ready();
  await hidden();
  await verify(a,{axis:'z',spin:20,speed:1.25,phase:.25});
  await verify(path,{solid:true,walkableTop:true});
  assert.equal(await supportsLanding(path),true);
  const restored = await inspect(steps);
  assert.deepEqual(restored.selectedPieces.map(p => p.timing.itsTurn),[0,1,2]);
  assert.deepEqual(restored.selectedPieces.map(p => p.type),['slotstep','phasepad','slotstep']);
  assert.equal(restored.level,id);
  const convertedBack = await change(1,{convertTo:'wall'});
  assert.equal(convertedBack.type,'wall');
  assert.equal(convertedBack.position[1],1);
  assert.equal(convertedBack.here,0,'the conversion result must already refer to the rebuilt support');
  await frame();
  await hidden();
  // Change the rider's actual floor with the public "here" target. Contact
  // must transfer before the next simulation step, then follow the ferry.
  const ferry = await api('convert','mover','here',id);
  assert.equal(ferry.index,0);
  assert.equal(ferry.here,0);
  await page.waitForFunction(x => Math.abs(__game.player.pos.x-x) > .25, ferry.rider.position[0], {timeout:90000});
  await hidden();
  assert.equal((await api('undo')).here,0);
  assert.equal((await inspect('here')).type,'platform');
  console.log('PASS saved course reload, immediate support, live rider carry and undo with the inspector hidden');
});

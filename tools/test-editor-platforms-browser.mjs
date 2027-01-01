// End-to-end placement, composite history, export and re-import at native resolution.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = new URL(process.argv[2] || 'http://127.0.0.1:5173/').href;
const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
  args: ['--enable-unsafe-swiftshader','--disable-dev-shm-usage','--use-angle=swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.setDefaultTimeout(360000);
const errors = [];
page.on('pageerror', e => { errors.push(e.message); console.error(e); });
page.on('console', m => { if (m.type() === 'error') { errors.push(m.text()); console.error(m.text().slice(0,300)); } });
const api = (method,...args) => page.evaluate(([m,a]) => window.__game.editorApi[m](...a), [method,args]);
// Loading MAX/native shaders twice can be slow under software rendering.
const ready = () => page.waitForFunction(
  () => window.__game && !__game.gameFlow.blocksGameplay && __game.player.grounded,
  null, {timeout:600000},
);
const panel = page.locator('#level-editor-inspector');
const button = name => panel.getByRole('button',{name,exact:true});
const frame = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())));
const fixture = {v:1, name:'Editor motion lab', spawn:[0,.1,6],killY:-30, components:[
  {t:'platform',p:[0,-.5,4],s:[14,1,14]}, {t:'gate',p:[0,0,-60]},
]};
try {
  const id = 'deck-lab';
  await page.addInitScript(entry => {
    if (localStorage.getItem('solProtoUserLevels') === null)
      localStorage.setItem('solProtoUserLevels', JSON.stringify([entry]));
  }, {id,name:fixture.name,data:fixture});
  await page.goto(url + '?playtest&level=' + id + '&tool=editor&section=playtest', {waitUntil:'domcontentloaded'});
  await ready();
  await panel.waitFor();
  assert.ok((await api('help')).placement.includes('slotstep'));
  await api('context');
  console.log('Opened fixture');
  await api('view','player');
  assert.equal((await api('context')).level,id);
  const catalogue = page.locator('#level-editor-add');
  const addTab = page.locator('[aria-controls="level-editor-add"]');
  if (!await catalogue.isVisible()) await addTab.click();
  await catalogue.getByLabel('Find a piece').fill('withdraw');
  await catalogue.getByRole('button',{name:/retracting step/i}).click();
  assert.equal((await api('context')).preview.type,'slotstep');
  if (await catalogue.isVisible()) await addTab.click();
  await button('Cancel').click();
  await button('Add object').click();
  const kind = panel.getByLabel('Object to place');
  await kind.selectOption('wallpath');
  assert.equal((await api('context')).preview.type,'wallpath');
  await kind.selectOption('lift');
  assert.equal((await api('context')).preview.type,'mover');
  await kind.selectOption('phasepad');
  assert.equal((await api('context')).preview.type,'phasepad');
  await button('Cancel').click();
  assert.equal((await api('context')).preview,null);
  const create = async(type,x,z) => {
    await api('preview',{type,x,y:1,z},id);
    const result = await api('create',undefined,id);
    assert.equal(result.level,id);
    assert.ok(result.index >= 2, 'placed ' + type);
    await frame();
    console.log('Placed', type, result.index);
    return result.index;
  };
  const mover = await create('mover',0,-7);
  // Aim via the work camera, then exercise the actual pointer handlers. Stop
  // at the rest position so the deck can't run out from under the double click.
  await api('edit',{speed:0},mover,id);
  await api('view','y');
  await api('inspect',mover,true);
  await frame();
  const aim = which => page.evaluate(which => {
    const editor = __game.editor, camera = editor.camera;
    const rect = editor.dom.getBoundingClientRect();
    const project = v => {
      v.project(camera);
      return {x:rect.left+(v.x+1)*rect.width/2, y:rect.top+(1-v.y)*rect.height/2};
    };
    if (which === 'deck') {
      const p = __game.getLevel().movers[0].mesh.position.clone();
      return [project(p.add({x:-1.25, y:.4, z:1.25}))];
    }
    if (editor.moveParts.length) throw Error('Translation arrows obscure the resize handles');
    const handle = editor.hdlDefs.find(d=>d.motion && d.dir.x * which > 0);
    if (!handle) throw Error('No travel handle after double-clicking the deck');
    return [project(handle.pos.clone()),project(handle.pos.clone().addScaledVector(handle.dir,2))];
  },which);
  const [pick] = await aim('deck');
  await page.mouse.dblclick(pick.x,pick.y);
  await frame();
  await button('Show motion settings').click();
  if (process.env.EDITOR_SCREENSHOT) await page.screenshot({path:process.env.EDITOR_SCREENSHOT.replace(/\.png$/,'-resize.png')});
  for (const end of [1,-1]) {
    if (await page.evaluate(()=>__game.editor.resizeIdx < 0)) {
      await page.mouse.dblclick(pick.x,pick.y);
      await frame();
    }
    const [from,to] = await aim(end);
    await page.mouse.move(from.x,from.y);
    await page.mouse.down();
    await page.mouse.move(to.x,to.y,{steps:4});
    await page.mouse.up();
    await frame();
    const {fields} = await api('inspect',mover);
    assert.ok(Math.abs(fields.travel-6)<.3,'travel must follow the drag');
    assert.equal(fields.width,6,'deck must stay the same size');
    assert.equal(fields.x,0,'centre must stay put');
    await api('undo');
    assert.equal((await api('inspect',mover)).fields.travel,4);
  }
  await api('view','player');
  console.log('PASS work view double-click, both travel handle drags and undo');
  const edit = await api('edit',{travel:2,spin:35,yaw:28,pathYaw:30,speed:.8},mover,id);
  assert.equal(edit.fields.spin,35);
  await api('undo');
  assert.equal((await api('inspect',mover)).fields.spin,0);
  await api('redo');
  assert.equal((await api('inspect',mover)).fields.spin,35);
  await panel.getByLabel('travel axis',{exact:true}).selectOption('z');
  await panel.getByLabel('orbit',{exact:true}).check();
  const wheel = await api('edit',{radiusX:2,radiusY:1,speed:-.45},mover,id);
  assert.equal(wheel.fields.radiusY,1);
  assert.equal(wheel.fields.pathYaw,30);
  console.log('PASS route, deck, spin, axis, orbit and reverse speed');
  const first = await create('phasepad',0,-14);
  await api('edit',{cycle:6,turns:3,yaw:33},first,id);
  const second = await create('phasepad',0,-21);
  const pad = await api('inspect',second);
  assert.equal(pad.fields.cycle,6); assert.equal(pad.fields.turns,3); assert.equal(pad.fields.itsTurn,1);
  await button('Show timing settings').click();
  assert.ok(await panel.locator('.ed-clock').isVisible());
  if (process.env.EDITOR_SCREENSHOT) await page.screenshot({path:process.env.EDITOR_SCREENSHOT.replace(/\.png$/,'-timing.png')});
  await button('Next turn').click();
  assert.equal((await api('context')).fields.itsTurn,2);
  const slot = await create('slotstep',0,-28);
  await api('edit',{yaw:90,slide:1.5},slot,id);
  const adjusted = await api('edit',{turns:4,cycle:2},slot,id);
  assert.equal(adjusted.fields.slide,.5);
  await api('undo');
  assert.equal((await api('inspect',slot)).fields.slide,1.5);
  await api('redo');
  assert.equal((await api('inspect',slot)).fields.slide,.5);
  await button('Auto slide · half a turn').click();
  assert.equal((await api('inspect',slot)).fields.slide,.25);
  await api('undo');
  assert.equal((await api('inspect',slot)).fields.slide,.5);
  const placed = ['orbit','turntable','movingWall','fireLift','fireFerry','pickupLift','conveyor','crumble','spinbridge','wall','invisibleWall','ice','trampoline','speedpad','wallpath','ramp','platform'];
  for (const [i, type] of placed.entries()) {
    const index = await create(type, 18 + i * 16, -8);
    if (type === 'pickupLift') {
      assert.ok(await panel.getByLabel('pickup panels',{exact:true}).isChecked());
      const changed = await api('edit',{pickupFloorY:0,travel:4,thickness:2,width:1},index,id);
      assert.equal(changed.position[1],4.5);
      assert.equal(changed.fields.pickupFloorY,0);
      assert.equal(changed.fields.width,2.4);
      assert.equal(changed.fields.thickness,1);
      assert.equal(await panel.getByLabel('orbit',{exact:true}).count(),0);
    }
    if (type === 'crumble') assert.equal((await api('edit',{returnSeconds:2},index,id)).fields.returnSeconds,2);
    if (type === 'wallpath' || type === 'wall') await button('Show collision settings').click();
    if (type === 'wallpath') {
      const cap = panel.getByLabel('walkable top',{exact:true});
      assert.equal(await cap.isChecked(),true);
      const collision = panel.getByLabel('solid collision',{exact:true});
      await collision.uncheck();
      assert.equal(await cap.count(),0,'decorative walls should not offer a cap');
      await collision.check();
      assert.equal(await cap.isChecked(),true);
    }
    if (type !== 'wall') continue;
    await panel.getByLabel('convert to',{exact:true}).selectOption('crumble');
    const converted = await api('inspect',index);
    assert.equal(converted.type,'crumble');
    assert.equal(converted.position[1],5);
    assert.equal(converted.fields.width,8);
    await api('undo');
    const restored = await api('inspect',index);
    assert.equal(restored.type,'wall');
    assert.equal(restored.position[1],1);
  }
  assert.equal((await api('save')).saved,true);
  const expected = await page.evaluate(() => {
    const l = __game.getLevel();
    return [l.movers.length,l.phasePads.length,l.slotSteps.length,l.conveyors.length,l.crumbles.length,l.spinBridges.length,l.pickupLifts.length];
  });
  assert.deepEqual(expected,[7,2,1,1,1,1,1]);
  assert.equal((await api('nearby','vanishing',100)).pieces.length,2);
  console.log('PASS native placement and mixed transform/structural history');
  await api('view','3d');
  await api('inspect',mover,true);
  if (process.env.EDITOR_SCREENSHOT) await page.screenshot({path:process.env.EDITOR_SCREENSHOT});
  await button('PROJECT').click();
  const [download] = await Promise.all([page.waitForEvent('download'), button('export').click()]);
  const buffer = await readFile(await download.path());
  const file = JSON.parse(buffer.toString());
  assert.equal(file.components[mover].spin,35);
  assert.equal(file.components[mover].axis,'z');
  assert.equal(file.components[mover].pathYaw,30);
  assert.deepEqual(file.components[mover].orbit,[2,1]);
  assert.equal(file.components.find(c=>c.pickupLift).amp,4);
  assert.equal(file.components.filter(c=>c.t==='mover' && c.lit).length,2);
  assert.equal(file.components[first].yaw,33);
  assert.equal(file.components[slot].slide,.5);
  assert.equal(file.components.find(c=>c.t==='crumble').cycle,2);
  assert.equal(file.components.find(c=>c.t==='wallpath').walkableTop,true);
  await panel.locator('input[type=file][accept=".json,application/json"]').setInputFiles({
    name:'deck-export.json',mimeType:'application/json',buffer,
  });
  await page.waitForFunction(before => __game.editor.targetId !== before, id);
  console.log('PASS file export and import');
  const imported = await api('inspect',mover);
  assert.equal(imported.fields.yaw,28);
  await api('view','player');
  await page.reload({waitUntil:'domcontentloaded'});
  await ready();
  const restoredMover = await api('inspect',mover);
  assert.equal(restoredMover.fields.radiusX,2);
  assert.equal(restoredMover.fields.speed,-.45);
  const reopened = await api('inspect',slot);
  assert.equal(reopened.level,imported.level);
  assert.equal(reopened.fields.yaw,90);
  assert.equal(reopened.fields.slide,.5);
  console.log('PASS exported, imported and reloaded native pieces');

  // Convert the actual spawn deck under a stationary player. It must carry
  // the rider, then release them onto a lower deck when it becomes a ghost.
  const course = (await api('context')).level;
  const recovery = await api('create',{type:'platform',x:0,y:-4.5,z:5},course);
  await api('edit',{width:24,depth:16},recovery.index,course);
  await frame();
  const spawn = await api('inspect',0,true);
  assert.equal(spawn.here,0);
  const convert = panel.getByLabel('convert to',{exact:true});
  await convert.selectOption('mover');
  await frame();
  const ride = await api('inspect',0);
  assert.equal(ride.type,'mover');
  assert.equal(ride.here,0);
  const offset = s => s.rider.position[0] - (s.bounds.min[0]+s.bounds.max[0])/2;
  await page.waitForFunction(x => Math.abs(__game.player.pos.x-x)>.4,ride.rider.position[0],{timeout:90000});
  const carried = await api('context');
  assert.equal(carried.here,0);
  assert.ok(Math.abs(offset(carried)-offset(ride))<.08,'player slipped relative to the ferry');
  await convert.selectOption('phasepad');
  const phase = await page.evaluate(()=>.75-(__game.getLevel().platformTime/120)%1);
  await api('edit',{cycle:120,turns:2,itsTurn:0,phase},0,course);
  await page.waitForFunction(()=>__game.player.grounded && __game.player.pos.y < -3,null,{timeout:90000});
  const landed = await api('context');
  assert.equal(landed.here,recovery.index);
  assert.ok(Math.abs(landed.rider.position[1]+4)<.01);
  console.log('PASS live conversion, rider carry, ghost release and recovery landing');
  const clock = await page.evaluate(() => __game.getLevel().platformTime);
  await panel.locator('.ed-test').click();
  await page.waitForFunction(t => !__game.editor.active && __game.getLevel().platformTime > t + .25, clock);
  const game = await page.evaluate(() => {
    const l = __game.getLevel(), p = __game.player;
    return { id: __game.getCurrentLevel().id, riding: p.playtestSupport(l)?.userData.editorIdx,
      active: l.groundMeshes.includes(l.phasePads[0].mesh), lifts: l.pickupLifts.length,
      mechanisms: [l.movers.length,l.phasePads.length,l.slotSteps.length,l.conveyors.length,l.crumbles.length,l.spinBridges.length] };
  });
  assert.equal(game.id,course);
  assert.equal(game.riding,recovery.index);
  assert.equal(game.active,false);
  assert.equal(game.lifts,1);
  assert.deepEqual(game.mechanisms,[7,3,1,1,1,1]);
  assert.deepEqual(errors,[]);
  console.log('PASS TEST kept all native mechanisms in normal gameplay with a clean console');
} catch(error) {
  console.error(error);
  console.error(await panel.innerText({timeout:2000}).catch(()=>null));
  if (process.env.EDITOR_SCREENSHOT) await page.screenshot({path:process.env.EDITOR_SCREENSHOT});
  throw error;
} finally { await browser.close(); }

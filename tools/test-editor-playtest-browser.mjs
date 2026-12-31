// Run against Vite or the release. Exercise real UI events and the normal
// gamepad polling path. Only the physical device is simulated.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = (process.argv.find(value => /^https?:/.test(value)) || 'http://127.0.0.1:5197/').replace(/\/$/, '');
const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
  args: ['--enable-unsafe-swiftshader', '--disable-dev-shm-usage', ...(process.env.CHROME_PATH ? ['--use-angle=swiftshader'] : [])],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
page.on('pageerror', error => errors.push(error.message));
page.setDefaultTimeout(90000);
await page.addInitScript(() => {
  const pad = window.testPad = {
    index: 0, mapping: 'standard', connected: true, id: 'Standard gamepad', axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 18 }, () => ({ value: 0, pressed: false, touched: false })),
  };
  Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] });
});
const example = 'wallplant-lab', inspector = page.locator('#level-editor-inspector');
const fixture = {
  v: 1, name: 'Live inspector fixture', spawn: [0, .12, 8], killY: -15,
  components: [
    { t: 'platform', p: [0, -.5, 5], s: [14, 1, 16], nm: 'Start pad' },
    { t: 'platform', p: [0, -.5, -12], s: [12, 1, 10], nm: 'Landing' },
    { t: 'checkpoint', p: [0, 0, -14] },
    { t: 'pit', p: [0, -4, -19.5], s: [22, 1, 5] },
    { t: 'platform', p: [0, -.5, -29], s: [20, 1, 15], nm: 'Exit deck' },
    { t: 'wall', p: [9, 0, -10], s: [1, 3, 4], nm: 'Locked', lk: true },
    { t: 'gate', p: [0, 0, -32] },
  ],
};
const ready = () => page.waitForFunction(() =>
  window.__game && !__game.gameFlow.blocksGameplay && __game.player.grounded, null, { timeout: 360000 });
const api = (method, ...args) => page.evaluate(([method, args]) => __game.editorApi[method](...args), [method, args]);
const frame = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())));
const press = id => page.evaluate(async id => {
  const button = testPad.buttons[id];
  button.pressed = true;
  button.value = 1;
  await new Promise(requestAnimationFrame);
  await new Promise(requestAnimationFrame);
  button.pressed = false;
  button.value = 0;
}, id);
const storage = () => page.evaluate(() => localStorage.getItem('solProtoUserLevels'));
const menu = page.locator('#debug-tab-menu');
const ensureMenu = async row => {
  if (!await menu.isVisible()) await page.keyboard.press('m');
  if (!await row.isVisible()) await menu.click();
};
const live = async () => {
  assert.ok(await page.evaluate(() => window.sameLevel === __game.getLevel() && window.sameRider === __game.player &&
    __game.camera === window.sameCamera &&
    __game.player.totalDeaths === window.deaths && __game.player.lives === window.initialLives &&
    (!__game.editor.active || __game.editor.inspectingPlaytest) && !__game.gameFlow.blocksGameplay),
  'Editing must preserve the simulation, rider and live input');
};
try {
  await page.goto(base + '/?playtest&level=' + example + '&tool=editor&section=playtest', { waitUntil: 'domcontentloaded' });
  await ready();
  await inspector.waitFor({ state: 'visible' });
  assert.match(await page.locator('.hud-build').textContent(), /Codex\/sol fork/);
  const linked = await api('inspect');
  assert.equal(linked.mode, 'editor');
  assert.equal(linked.view, 'player');
  const help = await api('help');
  assert.equal(help.version, 2);
  assert.match(help.guidance, /Skydive.*window\.__game\.editorApi/);
  for (const method of ['context', 'preview', 'create', 'edit', 'view', 'undo', 'redo', 'save'])
    assert.ok(help.methods.some(example => example.startsWith(method + '(')));
  assert.equal(await inspector.getAttribute('data-editor-api'), 'window.__game.editorApi');
  assert.match(await inspector.locator('.ed-api').textContent(), /Skydive.*editorApi/);
  assert.equal(linked.level, example);
  await inspector.locator('.ed-test').click();
  assert.equal(await storage(), null);
  console.log('Linked inspector opened directly into a running playtest.');

  const level = await page.evaluate(data => {
    __game.ui.onLevelImport(JSON.stringify(data), 'fixture.json');
    const entry = __game.getCurrentLevel();
    if (entry.name !== data.name) throw Error('Failed to import the user level');
    return entry.id;
  }, fixture);
  const baseline = await storage();
  assert.ok(baseline);
  assert.equal(new URL(page.url()).searchParams.get('level'), level, 'Reload should follow the chosen playtest');
  const row = page.locator('.hud-levelitem[data-level-id="' + level + '"]');
  await ready();
  await ensureMenu(row);
  await page.evaluate(() => { window.oldLevel = __game.getLevel(); });
  await row.locator('.hud-levelplay').click();
  await page.waitForFunction(() => window.oldLevel !== __game.getLevel(), null, { timeout: 180000 });
  await ready();
  if (await row.isVisible()) await menu.click();
  console.log('MENU loaded the imported user course at a supported spawn.');
  const markRun = () => page.evaluate(() => {
    window.sameLevel = __game.getLevel();
    window.sameRider = __game.player;
    window.sameCamera = __game.camera;
    window.deaths = __game.player.totalDeaths;
    window.initialLives = __game.player.lives;
  });
  await markRun();
  await press(11);
  await inspector.waitFor({ state: 'visible' });
  const initial = await api('inspect');
  assert.equal(initial.level, level);
  assert.equal(initial.name, 'Landing');
  assert.equal(initial.ahead, initial.index);
  assert.equal(initial.support.name, 'Start pad');
  assert.equal(initial.support.editable, true);
  assert.equal(initial.canUndo, false);
  const nearest = (await api('nearby', 'landing', 1)).pieces[0];
  assert.equal(nearest.index, initial.index);
  assert.ok(nearest.screen && initial.bounds.max[1] === 0);
  const find = inspector.getByLabel('Find component during play');
  await find.fill('here');
  await find.press('Enter');
  assert.equal((await api('inspect')).index, initial.here);
  await page.mouse.click(nearest.screen.x, nearest.screen.y);
  assert.equal((await api('inspect', 'selected')).index, initial.index, 'Pick in the running viewport');
  assert.equal((await api('inspect', nearest.screen)).index, initial.index);
  await live();
  console.log('MENU, R3, support lookup and pointer selection passed.');

  const height = inspector.locator('[data-property="height"]');
  await height.fill('+12.5%');
  await page.evaluate(() => { testPad.axes[0] = .43; });
  await press(0);
  await page.waitForFunction(() => __game.player.state === 'air' && __game.input.moveX > 0);
  assert.equal(await height.evaluate(el => document.activeElement === el), true);
  await height.press('Enter');
  const inAir = await page.evaluate(async () => {
    const g = __game, p = g.player;
    const before = { state: p.state, y: p.pos.y, x: p.pos.x, time: p.runTime };
    const start = performance.now();
    const edited = await g.editorApi.edit({ depth: '*=1.02', width: '+=.5' });
    return { before, edited, state: p.state, y: p.pos.y, ms: performance.now() - start, stick: g.input.moveX };
  });
  assert.equal(inAir.before.state, 'air');
  assert.equal(inAir.state, 'air');
  assert.equal(inAir.y, inAir.before.y);
  assert.ok(inAir.y > 0 && inAir.stick > 0);
  assert.equal(inAir.edited.index, initial.index);
  assert.equal(inAir.edited.fields.height, initial.fields.height * 1.125);
  assert.equal(inAir.edited.fields.width, initial.fields.width + .5);
  assert.equal(inAir.edited.fields.depth, initial.fields.depth * 1.02);
  assert.equal(inAir.edited.pending, true);
  await page.waitForFunction(x => __game.player.pos.x > x, inAir.before.x);
  await page.evaluate(() => { testPad.axes[0] = 0; });
  await ready();
  await live();
  assert.equal(await storage(), baseline);
  console.log('Jump with input focused, live UI and API edits, continued motion and landing passed. API edit ' + inAir.ms.toFixed(2) + ' ms.');

  await assert.rejects(api('edit', { x: 19, notAField: 7 }), /No editable field/);
  await assert.rejects(api('edit', { y: '/=0' }), /Invalid value/);
  await assert.rejects(api('edit', { y: 1 }, initial.index, 'another-course'), /Course changed/);
  await assert.rejects(api('edit', { y: 2 }, fixture.components.findIndex(c => c.lk)), /locked/i);
  await page.evaluate(() => __game.ui.onLevelImport('{', 'invalid.json'));
  assert.equal(await storage(), baseline);
  await live();
  assert.deepEqual((await api('inspect')).fields, inAir.edited.fields);
  const undone = await api('undo');
  assert.deepEqual(undone.fields, { ...initial.fields, height: inAir.edited.fields.height });
  assert.deepEqual((await api('redo')).fields, inAir.edited.fields);
  await page.keyboard.press('m');
  await inspector.waitFor({ state: 'hidden' });
  const supported = await api('edit', { y: '+=.6' }, 'here', level);
  assert.equal(await inspector.isVisible(), false, 'Background API edits respect hidden controls');
  assert.equal(await page.evaluate(() => localStorage.getItem('solProtoEditorOpen')), null);
  assert.equal(supported.index, initial.here);
  assert.ok(await page.evaluate(() => __game.player.grounded && Math.abs(__game.player.pos.y - .6) < .001));
  await press(0);
  await page.waitForFunction(() => __game.player.state === 'air');
  const airborne = await api('inspect');
  assert.equal(airborne.index, initial.here, 'Selection is held across jumps');
  assert.equal(airborne.here, -1, 'No support while airborne');
  await ready();
  await live();
  await api('inspect', 'selected', true);
  await inspector.waitFor({ state: 'visible' });
  const saved = await api('save');
  assert.ok(saved.storageHealthy && !saved.pending);
  const savedData = JSON.parse(await storage()).find(entry => entry.id === level).data;
  assert.equal(savedData.components[initial.index].s[0], inAir.edited.fields.width);
  assert.equal(await page.evaluate(i => __game.getCurrentLevel().data.components[i].s[0], initial.index), inAir.edited.fields.width);
  for (let i = 0; i < 3; i++) await api('undo');
  const pristine = await api('inspect');
  assert.deepEqual(pristine.fields, initial.fields);
  assert.equal(pristine.canUndo, false);
  assert.equal(await api('close'), true);
  assert.equal(await page.evaluate(() => __game.getCurrentLevel().data.components[0].p[1]), -.5);
  await live();
  console.log('Rejected edits, grouped history, rider carry, repeat jump, save and restore passed.');

  await ensureMenu(row);
  await row.locator('.hud-leveleditbtn').click();
  await page.waitForFunction(() => __game.editor.active);
  const orbit = await api('inspect', initial.index);
  assert.equal(orbit.mode, 'editor');
  assert.equal(orbit.view, '3d');
  const follow = page.getByRole('button', { name: 'Player camera', exact: true });
  await press(0);
  await page.waitForFunction(() => __game.player.state === 'air');
  const moving = await follow.evaluate(async button => {
    const {editorApi: e, player: p} = __game;
    const pose = () => p.pos.toArray();
    const before = pose(), state = p.state;
    const changed = await e.edit({width: '+=0.5'});
    button.click();
    const player = await e.context();
    const undone = await e.undo();
    return { before, state, changed, player, undone, after: pose(), active: __game.editor.active };
  });
  assert.equal(moving.state, 'air');
  assert.deepEqual(moving.before, moving.after);
  assert.ok(moving.active);
  assert.equal(moving.changed.view, '3d');
  assert.equal(moving.player.view, 'player');
  assert.equal(moving.player.index, initial.index);
  assert.equal(moving.player.fields.width, initial.fields.width + .5);
  assert.equal(moving.undone.fields.width, initial.fields.width);
  await ready();
  for (const view of ['x', 'y', 'z', '3d', 'player']) {
    const next = await api('view', view);
    assert.equal(next.view, view);
    assert.equal(next.index, initial.index);
    assert.ok(next.canRedo);
    await live();
  }
  assert.equal(await menu.getAttribute('aria-expanded'), 'false');
  console.log('Orbit jump, camera changes, retained selection and shared history passed.');

  // TEST must put the visible art in the very first gameplay render, even
  // when editor ghosts were previously on. Count actual shell submissions
  // independently of inspector status, collision boxes and scene membership.
  await api('close');
  await ensureMenu(row);
  await row.locator('.hud-leveleditbtn').click();
  await page.waitForFunction(() => __game.editor.active);
  const palette = page.locator('#level-editor-add');
  if (!await palette.isVisible()) await page.locator('[aria-controls="level-editor-add"]').click();
  const boxes = [];
  for (const [label, x, z] of [['TNT', -2, 6], ['TNT', 0, 6], ['nitro', 0, 3]]) {
    let piece;
    if (label === 'nitro') {
      // The placement Y is a seating hint. Editing y after creation instead
      // sets an exact physical base and is tested separately below.
      piece = await api('create', {type: 'crate', kind: label, x, y: .5, z}, level);
    } else {
      await palette.getByRole('button', { name: label, exact: true }).click();
      piece = await api('edit', { x, y: .5, z });
      assert.ok(Math.abs(piece.bounds.min[1] - .5) < 1e-6);
    }
    assert.equal(piece.type, 'crate');
    assert.equal(piece.kind, label.toLowerCase());
    boxes.push(piece.index);
  }
  const draws = await inspector.locator('.ed-test').evaluate((button, indices) => {
    button.click();
    const g = __game, level = g.getLevel(), drawn = new Set();
    for (const crate of level.crates) {
      const index = crate.mesh.userData.editorIdx;
      if (!indices.includes(index)) continue;
      const shell = crate.art.shell, before = shell.onBeforeRender;
      shell.onBeforeRender = function (...args) {
        if (args[2] === g.camera) drawn.add(index);
        before.apply(this, args);
      };
    }
    return new Promise(resolve => requestAnimationFrame(() => resolve([...drawn].sort((a,b) => a-b))));
  }, boxes);
  assert.deepEqual(draws, boxes, 'Every new TNT and Nitro mesh draws immediately on TEST');
  await ready();
  await markRun();
  const afterTest = await storage();
  const crates = (await api('nearby', 'crate', 100)).pieces;
  assert.deepEqual(crates.map(c => c.index).sort((a,b) => a-b), boxes);
  const nitro = crates.find(c => c.kind === 'nitro');
  assert.ok(nitro?.screen);
  await page.mouse.move(nitro.screen.x, nitro.screen.y);
  const info = await api('context');
  assert.deepEqual(info.pointer.canvas, nitro.screen);
  assert.ok(info.pointer.overCanvas && info.pointer.editable && info.pointer.point.length === 3);
  assert.equal(info.pointer.index, nitro.index);
  assert.equal(info.pointer.kind, 'nitro');
  assert.ok(info.nearby.some(c => c.index === nitro.index));
  assert.equal((await api('inspect', 'pointer', true)).index, nitro.index);
  await frame();
  const picked = await api('inspect', 'selected');
  assert.ok(picked.applied && picked.rendered && picked.saved);
  assert.deepEqual(picked.position, nitro.position);
  // A crate authored at .5 seats at 0. Relative changes use its real base.
  // Even a lift back to the original authored value must move the collider.
  assert.ok(Math.abs(picked.fields.y - picked.bounds.min[1]) < 1e-6);
  assert.notEqual(picked.position[1], picked.fields.y);
  const lifted = await api('edit', { y: '+=0.5' }, nitro.index, level);
  assert.ok(lifted.applied && !lifted.saved && lifted.renderState === 'pending');
  assert.ok(Math.abs(lifted.bounds.min[1] - picked.bounds.min[1] - .5) < 1e-6);
  await frame();
  assert.ok((await api('inspect')).rendered);
  assert.deepEqual((await api('undo')).bounds, picked.bounds);
  const lowered = await api('edit', { y: '-=0.25' }, nitro.index, level);
  assert.ok(Math.abs(lowered.bounds.min[1] - picked.bounds.min[1] + .25) < 1e-6);
  assert.deepEqual((await api('undo')).position, picked.position);
  // Reproduce the old failure condition. A live collider without its art
  // must never appear as rendered in the inspector.
  const setArt = visible => page.evaluate(([i, visible]) => {
    __game.getLevel().crates.find(c => c.mesh.userData.editorIdx === i).art.root.visible = visible;
  }, [nitro.index, visible]);
  await setArt(false);
  await frame();
  assert.equal((await api('context')).renderState, 'not drawn');
  await setArt(true);
  await frame();
  assert.equal((await api('context')).renderState, 'rendered');
  await live();
  console.log('Full editor TEST drew both TNTs and Nitro on frame one. Pointer, inspector, lift and undo passed.');

  await assert.rejects(api('create', { type: 'crate' }, 'other-level'), /Course changed/);
  await assert.rejects(api('create', { type: 'crate', kind: 'unknown' }), /Invalid placement/);
  await assert.rejects(api('create'), /preview/);
  const atPointer = await api('preview', { type: 'crate', at: 'pointer', snap: false }, level);
  assert.equal(atPointer.preview.position[0], atPointer.pointer.point[0]);
  assert.equal(atPointer.preview.applied, false);
  const snap = inspector.getByRole('checkbox', { name: /snap/i });
  await snap.check();
  const snapped = await api('context');
  assert.equal(snapped.preview.position[2], Math.round(atPointer.pointer.point[2]*2)/2);
  assert.equal(snapped.pointer.overCanvas, false);
  assert.deepEqual(snapped.pointer.canvas, atPointer.pointer.canvas);
  const kindPicker = inspector.getByLabel('Object to place');
  await kindPicker.selectOption('platform');
  const platform = (await api('context')).preview;
  assert.equal(platform.position[1], snapped.preview.position[1] + .5, 'Platform bottom stays at the marked spot');
  await kindPicker.selectOption('wood');
  await snap.uncheck();
  assert.deepEqual((await api('context')).preview.position, atPointer.preview.position);
  await snap.check();
  assert.equal((await api('cancelPreview')).preview, null);
  assert.equal((await api('nearby', 'crate')).pieces.length, boxes.length);
  assert.equal(await storage(), afterTest);
  await inspector.getByRole('button', { name: 'Add object' }).click();
  await inspector.getByLabel('Object to place').selectOption('wood');
  const draft = (await api('context')).preview;
  assert.ok(draft.position[2] < fixture.spawn[2] && draft.position[2] * 2 % 1 === 0);
  const placementX = inspector.getByLabel('Placement X');
  await placementX.fill('3.5');
  await page.evaluate(() => { testPad.axes[0] = .4; });
  await press(0);
  await page.waitForFunction(() => __game.player.state === 'air' && __game.input.moveX > 0);
  assert.equal(await placementX.evaluate(el => el === document.activeElement), true);
  const placement = await inspector.getByRole('button', { name: 'Place', exact: true }).evaluate(async button => {
    const { player, input, editorApi } = __game;
    const before = player.pos.toArray(), start = performance.now();
    button.click();
    const placed = await editorApi.inspect('selected');
    const moved = await editorApi.edit({ z: '-=1' }, placed.index, placed.level);
    return { before, placed, moved, after: player.pos.toArray(), state: player.state,
      stick: input.moveX, ms: performance.now() - start };
  });
  assert.equal(placement.state, 'air');
  assert.deepEqual(placement.after, placement.before);
  assert.ok(placement.stick > 0 && placement.before[1] > 0);
  assert.equal(placement.placed.kind, 'wood');
  assert.equal(placement.placed.fields.x, 3.5);
  assert.equal(placement.placed.fields.z, draft.position[2], 'The preview stays fixed during motion');
  assert.equal(placement.moved.fields.z, draft.position[2] - 1);
  await page.waitForFunction(x => __game.player.pos.x > x, placement.before[0]);
  await page.evaluate(() => { testPad.axes[0] = 0; });
  await ready();
  await live();
  assert.equal((await api('inspect')).rendered, true);
  assert.deepEqual((await api('undo')).position, placement.placed.position);
  await api('undo');
  assert.equal((await api('nearby', 'crate')).pieces.length, boxes.length);
  assert.deepEqual((await api('redo')).position, placement.placed.position);
  assert.deepEqual((await api('redo')).position, placement.moved.position);
  await api('undo');
  await api('undo');
  const ghost = await api('preview', { type: 'crate', kind: 'wood', x: 3, y: 0, z: 4 }, level);
  const created = await api('create', undefined, level);
  assert.deepEqual(created.position, ghost.preview.position);
  assert.equal(created.preview, null);
  const raised = await api('edit', { y: '+=.25' }, created.index, level);
  assert.ok(Math.abs(raised.bounds.min[1] - .25) < .001, 'Small lifts must move the real crate');
  assert.equal(await storage(), afterTest);
  await frame();
  const failedWrite = await page.evaluate(async () => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key === 'solProtoUserLevels') throw new DOMException('Storage full', 'QuotaExceededError');
      return set.call(this, key, value);
    };
    try { return await __game.editorApi.save(); }
    finally { Storage.prototype.setItem = set; }
  });
  assert.ok(failedWrite.applied && !failedWrite.saved && !failedWrite.storageHealthy);
  assert.equal(await storage(), afterTest, 'A failed save leaves the previous library intact');
  assert.ok(await inspector.getByRole('button', {name: 'Save level'}).isEnabled());
  assert.ok((await api('save')).saved);
  await live();
  console.log('Jump with placement field focused, UI placement and API move, landing, undo/redo and save passed. Place + move ' +
    placement.ms.toFixed(2) + ' ms.');

  // Switch a group from wood to TNT, comparing the real art, collider and
  // render submissions independently of the UI and the persistence result.
  const cache = await page.evaluate(async level => {
    const e = __game.editorApi, indices = [];
    for (const [x,y] of [[-4,0],[-2.8,0],[-4,1.15],[-2.8,1.15],[-3.4,2.30]])
      indices.push((await e.create({type:'crate', kind:'wood', x, y, z:2}, level)).index);
    return indices;
  }, level);
  const cacheState = async kind => {
    await frame();
    const results = await page.evaluate(indices => {
      const g = __game, l = g.getLevel();
      const list = g.renderer.renderLists.get(l.pickRoot.parent, 0);
      const submitted = new Set([...list.opaque, ...list.transparent].map(i => i.object));
      return indices.map(i => {
        const c = l.crates.find(box => box.mesh.userData.editorIdx === i);
        return [c.art.kind, !!c.tnt, c.alive && c.box.containsPoint(c.mesh.position), c.art.root.visible,
          submitted.has(l.playtestDraw(c.mesh, c))];
      });
    }, cache);
    assert.deepEqual(results, cache.map(() => [kind, kind === 'tnt', true, true, true]));
  };
  await cacheState('wood');
  await assert.rejects(api('edit', {kind:'tnt'}, [...cache, initial.index], level), /independent crates/);
  await assert.rejects(api('edit', {kind:'tnt'}, cache, 'other-course'), /Course changed/);
  await assert.rejects(api('edit', {kind:'unknown'}, cache, level), /Invalid crate kind/);
  await cacheState('wood');
  await api('inspect', cache[0]);
  await inspector.getByLabel('Crate kind').selectOption('tnt');
  assert.equal((await api('inspect')).kind, 'tnt');
  await api('undo');
  await cacheState('wood');
  const converted = await api('edit', {kind:'tnt'}, cache, level);
  assert.deepEqual(converted.selection, cache);
  assert.ok(converted.selectedPieces.every(c => c.kind === 'tnt' && c.renderState === 'pending'));
  await cacheState('tnt');
  const status = await api('context');
  assert.deepEqual(status.selectedPieces.map(c => c.index), cache);
  assert.ok(status.selectedPieces.every(c => c.rendered));
  assert.equal(await inspector.getByLabel('Crate kind').inputValue(), 'tnt');
  await api('view', '3d');
  await api('undo');
  await api('view', 'player');
  await cacheState('wood');
  await api('redo');
  await cacheState('tnt');
  // A multi-selection in the normal inspector uses the very same transaction.
  await api('edit', {kind:'tnt'}, cache, level);
  await inspector.getByLabel('Crate kind').selectOption('wood');
  await cacheState('wood');
  await api('undo');
  await cacheState('tnt');
  assert.ok((await api('save')).saved);
  const savedCache = JSON.parse(await storage()).find(e => e.id === level).data;
  assert.ok(cache.every(i => savedCache.components[i].kind === 'tnt'));
  await live();
  console.log('Five-crate type change, invalid batches, camera changes, undo, redo, rendering and save passed.');

  // Follow the ordinary checkpoint, death and finish paths with the same panel attached.
  await api('inspect', initial.index);
  await page.keyboard.press('l');
  await page.waitForFunction(() => __game.getLevel().activeCheckpoint && __game.player.pos.z < 0);
  await page.keyboard.press('k');
  await page.waitForFunction(() => __game.player.pos.z > 0);
  await page.keyboard.press('l');
  await page.waitForFunction(() => __game.player.grounded && __game.player.pos.z < 0);
  const checkpoint = await page.evaluate(pit => {
    const g = __game;
    const spawn = g.getLevel().currentSpawn.toArray();
    g.player.pos.fromArray(pit.p);
    g.player.pos.y -= .1;
    g.player.snapRenderInterpolation();
    return spawn;
  }, fixture.components.find(c => c.t === 'pit'));
  // A Classic pit death costs a reserve. Only the endless rule counts deaths.
  await page.waitForFunction(() => __game.player.lives === window.initialLives - 1 &&
    __game.player.grounded && __game.player.state === 'ride');
  const distance = await page.evaluate(spawn => Math.hypot(...__game.player.pos.toArray().map((n, i) => n - spawn[i])), checkpoint);
  assert.ok(distance < 2, 'Death returns to the active checkpoint');
  assert.equal((await api('inspect')).index, initial.index);
  console.log('K/L, Classic pit death, retained selection and checkpoint respawn passed.');
  const kept = await api('edit', { width: '+=.75' }, initial.index, level);
  await api('save');
  await page.evaluate(gate => {
    __game.player.pos.fromArray(gate.p);
    __game.player.pos.z += 3;
    __game.player.pos.y += .05;
    __game.player.snapRenderInterpolation();
    testPad.axes[1] = -1;
  }, fixture.components.find(c => c.t === 'gate'));
  await page.waitForFunction(() => __game.player.state === 'finished');
  assert.ok(await page.evaluate(() => window.sameLevel === __game.getLevel()));
  console.log('Finish gate passed. Loading saved user course in a fresh page.');
  await page.goto(base + '/?playtest&level=' + encodeURIComponent(level), { waitUntil: 'domcontentloaded' });
  await ready();
  await cacheState('tnt');
  const reopened = await api('inspect', initial.index);
  assert.equal(reopened.level, level);
  assert.equal(reopened.fields.width, kept.fields.width);
  const restored = await api('inspect', created.index);
  assert.equal(restored.kind, created.kind);
  assert.deepEqual(restored.position, raised.position);
  assert.deepEqual(restored.bounds, raised.bounds, 'The saved height survives automatic floor seating');
  await frame();
  assert.ok((await api('inspect')).rendered, 'Created crate survives a full reload');
  assert.equal(await api('close'), true);
  await ensureMenu(row);
  await page.getByRole('button', { name: /level editor .*player camera/i }).click();
  await inspector.waitFor({ state: 'visible' });
  assert.equal((await api('inspect')).index, reopened.ahead, 'The newly placed crate is now ahead of the rider');
  assert.ok(boxes.includes(reopened.ahead));
  assert.equal(await menu.getAttribute('aria-expanded'), 'false');
  await api('close');
  await ensureMenu(row);
  await row.locator('.hud-leveleditbtn').click();
  await page.waitForFunction(() => __game.editor.active);
  await inspector.getByRole('button', { name: 'PROJECT', exact: true }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    inspector.getByRole('button', { name: 'export', exact: true }).click(),
  ]);
  const buffer = await readFile(await download.path());
  assert.equal(JSON.parse(buffer.toString()).components[created.index].exactCrateY, true);
  await inspector.locator('input[type=file][accept=".json,application/json"]').setInputFiles({
    name: 'playtest-copy.json', mimeType: 'application/json', buffer,
  });
  await page.waitForFunction(previous => __game.editor.targetId !== previous, level);
  await inspector.locator('.ed-test').click();
  await ready();
  const imported = await api('inspect', created.index);
  assert.notEqual(imported.level, level);
  assert.deepEqual(imported.bounds, raised.bounds, 'Live placement survives file export and import as a new course');
  await frame();
  assert.ok((await api('inspect')).rendered);
  // A visible editor can coexist with a hidden default debug preference.
  // Restore the tools after a refresh without changing the user's default.
  await api('view', 'player');
  await page.evaluate(() => localStorage.setItem('solProtoDebugChrome', 'hidden'));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await ready();
  await inspector.waitFor({ state: 'visible' });
  const resumed = await api('context');
  assert.equal(resumed.level, imported.level);
  assert.equal(resumed.view, 'player');
  assert.equal(await page.evaluate(() => localStorage.getItem('solProtoDebugChrome')), 'hidden');
  assert.deepEqual((await api('inspect', created.index)).bounds, raised.bounds);
  assert.deepEqual(errors, [], 'Browser console');
  console.log('Reloaded edit, MENU inspection, file export/import, player camera restore and browser console passed.');
} catch (error) {
  console.error(error.message);
  console.error(await page.evaluate(() => ({
    course: window.__game?.getCurrentLevel().id, position: window.__game?.player.pos.toArray(),
    state: window.__game?.player.state, active: window.__game?.editor.active,
    inspector: document.querySelector('#level-editor-inspector')?.innerText.slice(0, 550),
  })).catch(() => null), errors);
  if (process.env.EDITOR_SCREENSHOT) await page.screenshot({ path: process.env.EDITOR_SCREENSHOT });
  throw error;
} finally {
  await browser.close();
}

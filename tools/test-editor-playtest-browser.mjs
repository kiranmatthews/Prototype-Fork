// Run against Vite or the release. Exercise real UI events and the normal
// gamepad polling path. Only the physical device is simulated.
import assert from 'node:assert/strict';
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
    __game.player.totalDeaths === window.deaths && __game.player.lives === window.initialLives &&
    !__game.editor.active && !__game.gameFlow.blocksGameplay),
  'Editing must preserve the simulation, rider and live input');
};
try {
  await page.goto(base + '/?playtest&level=' + example + '&tool=editor&section=playtest', { waitUntil: 'domcontentloaded' });
  await ready();
  await inspector.waitFor({ state: 'visible' });
  assert.match(await page.locator('.hud-build').textContent(), /Codex\/sol fork/);
  const linked = await api('inspect');
  assert.equal(linked.mode, 'playtest');
  assert.equal(linked.level, example);
  await inspector.getByRole('button', { name: 'Close inspector' }).click();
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
  const row = page.locator('.hud-levelitem[data-level-id="' + level + '"]');
  await ready();
  await ensureMenu(row);
  await page.evaluate(() => { window.oldLevel = __game.getLevel(); });
  await row.locator('.hud-levelplay').click();
  await page.waitForFunction(() => window.oldLevel !== __game.getLevel(), null, { timeout: 180000 });
  await ready();
  if (await row.isVisible()) await menu.click();
  console.log('MENU loaded the imported user course at a supported spawn.');
  await page.evaluate(() => {
    window.sameLevel = __game.getLevel();
    window.sameRider = __game.player;
    window.deaths = __game.player.totalDeaths;
    window.initialLives = __game.player.lives;
  });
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
  assert.equal((await api('inspect', initial.index)).mode, 'editor');
  await inspector.getByRole('button', { name: 'Inspect during play' }).click();
  await page.waitForFunction(() => __game.editor.inspectingPlaytest);
  assert.equal((await api('inspect')).index, initial.index);
  await live();
  assert.equal(await menu.getAttribute('aria-expanded'), 'false');
  console.log('Full editor returned the selected piece to live play.');

  // Follow the ordinary checkpoint, death and finish paths with the same panel attached.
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
  const reopened = await api('inspect', initial.index);
  assert.equal(reopened.level, level);
  assert.equal(reopened.fields.width, kept.fields.width);
  assert.equal(await api('close'), true);
  await ensureMenu(row);
  await page.getByRole('button', { name: /inspect during play/i }).click();
  await inspector.waitFor({ state: 'visible' });
  assert.equal((await api('inspect')).index, initial.index);
  assert.equal(await menu.getAttribute('aria-expanded'), 'false');
  assert.deepEqual(errors, [], 'Browser console');
  console.log('Reloaded edit, MENU inspection and browser console passed.');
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

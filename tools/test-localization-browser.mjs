import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL(process.argv[2] || 'http://127.0.0.1:5173/');
const languages = ['en', 'ja', 'fr', 'de', 'es', 'pt-BR', 'ko', 'zh-Hans'];
const catalog = {};
const tokens = value => value.match(/\{\w+\}/g)?.sort() ?? [];
for (const code of languages.slice(1)) {
  const data = JSON.parse(await readFile(new URL(`../src/i18n/messages/${code}.json`, import.meta.url), 'utf8'));
  catalog[code] = data;
  for (const key of ['SHOW DEBUG MENUS', 'TUNER', 'ALL LABS & TOOLS ↗', 'Multi-cam', 'Reload game'])
    assert.ok(!(key in data), code + ' contains developer-only copy ' + key);
  assert.deepEqual(Object.keys(data).sort(), Object.keys(catalog.ja).sort(), code);
  for (const [key, value] of Object.entries(data)) {
    assert.ok(value.trim(), code + ' ' + key);
    assert.deepEqual(tokens(value), tokens(key), code + ' ' + key);
  }
}
const cues = JSON.parse(await readFile(new URL('../public/characters/storm-head/dialogue.json', import.meta.url))).subtitles;
for (const cue of cues) for (const code of languages.slice(1)) assert.ok(cue.translations[code]?.trim());

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: 'en-US', reducedMotion: 'reduce' });
  page.setDefaultTimeout(45000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  await page.goto(base.href, { waitUntil: 'commit' });
  const ready = () => page.waitForFunction(() => window.__game && !document.getElementById('game-startup') && !window.__game.gameFlow.transitionActive, null, { timeout: 180000 });
  await ready();
  const stamp = await page.locator('.hud-build').textContent();
  assert.match(stamp, /Codex\/sol fork/);
  const expected = (code, key) => code === 'en' ? key : catalog[code][key].toLocaleUpperCase(code);
  const title = page.locator('.game-screen-launch');
  const options = page.locator('.game-screen-options');
  const picker = page.locator('.game-screen-language');
  const openOptions = code => title.locator('button', { hasText: expected(code, 'OPTIONS') }).click();
  await openOptions('en');
  const resolution = await options.locator('.game-resolution strong').textContent();
  for (const code of languages) {
    await options.locator('.game-language').click();
    const choices = picker.locator('[data-language]');
    assert.deepEqual(await choices.evaluateAll(nodes => nodes.map(node => node.dataset.language)), languages);
    if (code === 'ja') {
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
    } else if (code === 'fr') {
      await page.evaluate(async () => {
        const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
        const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
        const pad = { id: 'Xbox Controller', connected: true, index: 0, mapping: 'standard', buttons, axes: [0, 0, 0, 0] };
        Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] });
        try {
          for (const button of [13, 0]) {
            await frame();
            buttons[button].pressed = true; buttons[button].value = 1;
            await frame(); await frame();
            buttons[button].pressed = false; buttons[button].value = 0;
            await frame(); await frame();
          }
        } finally { delete navigator.getGamepads; }
      });
    } else await picker.locator(`[data-language="${code}"]`).click();
    await options.waitFor();
    assert.equal(await page.locator('html').getAttribute('lang'), code);
    for (const id of ['menu', 'tuner', 'text', 'crt', 'render', 'board', 'spin', 'look']) {
      const tab = page.locator('[data-debug-tab="' + id + '"]');
      assert.equal(await tab.textContent(), id.toUpperCase(), code + ' developer tab ' + id);
      assert.equal(await tab.evaluate(el => el.closest('[lang]').lang), 'en');
    }
    assert.equal(await page.locator('#reset-local-game-data').textContent(), 'RESET LOCAL GAME DATA…');
    assert.ok(await page.locator('.hud-levelplay').evaluateAll(nodes => nodes.length > 0 && nodes.every(node => node.textContent.endsWith(node.title))));
    assert.equal(await page.locator('.hud-capbadge').filter({hasText: 'REPLAY'}).textContent(), '▶ REPLAY');
    assert.equal(await page.evaluate(() => localStorage.getItem('solProtoLanguage')), code);
    assert.equal(await options.locator('.game-panel-title').textContent(), expected(code, 'OPTIONS'));
    assert.equal(await options.locator('.game-progress-head h2').textContent(), expected(code, 'COLLECTIBLES'));
    assert.equal(await options.locator('.game-language').evaluate(node => node.classList.contains('selected')), true);
    await page.keyboard.press('KeyQ');
    assert.ok((await title.textContent()).includes(expected(code, 'NEW GAME')));
    await openOptions(code);
    console.log('Picker, Options, collectibles and home:', code);
  }
  await options.locator('.game-language').click();
  await picker.locator('[data-language="en"]').click();
  assert.equal(await options.locator('.game-resolution strong').textContent(), resolution);
  await options.locator('.game-language').click();
  await picker.locator('[data-language="ja"]').click();
  const playMode = options.locator('.game-play-mode');
  if (await playMode.getAttribute('data-play-mode') === 'classic') await playMode.click();
  assert.equal(await playMode.getAttribute('data-play-mode'), 'modern');
  await page.reload({ waitUntil: 'commit' });
  await ready();
  assert.equal(await page.locator('html').getAttribute('lang'), 'ja');
  await title.locator('button', { hasText: catalog.ja['NEW GAME'] }).click();
  const slots = page.locator('.game-screen-new-slots');
  assert.equal(await slots.locator('.game-panel-subtitle').textContent(), catalog.ja['Choose a slot. Existing progress in that slot will be replaced.']);
  await slots.locator('[data-save-slot="1"]').click();
  await page.waitForFunction(() => document.body.classList.contains('world-map-active') && !window.__game.gameFlow.blocksGameplay, null, { timeout: 180000 });
  assert.equal(await page.locator('.world-map-level-name').textContent(), catalog.ja['Treehouse Trail']);
  await page.locator('.world-map-actions button', { hasText: catalog.ja['OPTIONS'] }).click();
  await options.locator('.game-language').click();
  await picker.locator('[data-language="fr"]').click();
  await page.keyboard.press('KeyQ');
  assert.equal(await page.locator('.world-map-level-name').textContent(), expected('fr', 'Treehouse Trail'));
  assert.equal(await page.evaluate(() => window.__game.campaign.activeSlot), 1);
  await page.locator('.world-map-actions button', { hasText: expected('fr', 'LEVEL STATS') }).click();
  assert.ok((await page.locator('.game-level-list').textContent()).includes(expected('fr', 'Treehouse Trail')));
  console.log('Saved choice, save slots, map and level selection passed.');

  const playtest = new URL(base);
  playtest.searchParams.set('playtest', ''); playtest.searchParams.set('level', 'codex-lab');
  await page.goto(playtest.href, { waitUntil: 'commit' });
  await ready();
  await page.keyboard.press('Escape');
  const pause = page.locator('.game-screen-pause');
  await pause.locator('button', { hasText: expected('fr', 'OPTIONS') }).click();
  await options.locator('.game-language').click();
  await picker.locator('[data-language="zh-Hans"]').click();
  await page.keyboard.press('KeyQ');
  const debug = pause.locator('.game-debug-toggle');
  assert.equal(await debug.textContent(), 'SHOW DEBUG MENUS');
  await debug.click();
  assert.equal(await debug.textContent(), 'HIDE DEBUG MENUS');
  await page.locator('[data-debug-tab="menu"]').click();
  const drawer = page.locator('#debug-panel-menu');
  const unlock = drawer.getByRole('button', { name: /UNLOCK ALL LEVELS/ });
  const previousUnlock = await unlock.getAttribute('aria-pressed') === 'true';
  await unlock.click();
  assert.equal(await unlock.textContent(), 'UNLOCK ALL LEVELS: ' + (previousUnlock ? 'OFF' : 'ON'));
  await unlock.click();
  assert.match(await drawer.textContent(), /⏱ TIME TRIAL \+ COMBO: (ON|OFF)/);
  await page.locator('[data-debug-tab="tuner"]').click();
  await page.locator('#debug-panel-tuner').getByText('TUNING', {exact:true}).waitFor();
  await debug.click();
  assert.equal(await debug.textContent(), 'SHOW DEBUG MENUS');
  await pause.locator('button', { hasText: expected('zh-Hans', 'RESUME') }).click();
  await page.waitForFunction(text => document.querySelector('.hud-lives')?.textContent?.includes(text), catalog['zh-Hans']['{count} DEATHS'].replace('{count}', '0'));
  await page.evaluate(() => window.__game.openStormCutscene('rusty-rails', false));
  await page.waitForFunction(() => window.__game.getCutsceneDiagnostics()?.ready, null, { timeout: 90000 });
  const manifest = await page.evaluate(() => window.__game.exportUnrealCutsceneManifest());
  assert.deepEqual(manifest.subtitles.map(({text, translations}) => ({text, translations})), cues.map(({text, translations}) => ({text, translations})));
  const audio = page.locator('audio[data-storm-dialogue]');
  await audio.evaluate(voice => { voice.pause(); });
  const src = await audio.getAttribute('src');
  const sequence = JSON.parse(await readFile(new URL('../public/characters/storm-head/sequence-rusty-rails.json', import.meta.url)));
  assert.ok(src.includes(sequence.audio[0].src));
  for (const cue of cues) {
    await audio.evaluate((voice, time) => { voice.currentTime = time; }, (cue.start + cue.end) / 2);
    await page.waitForFunction(text => document.querySelector('.storm-subtitle strong')?.firstChild?.textContent === text, cue.translations['zh-Hans']);
  }
  await audio.evaluate(voice => { voice.currentTime = .1; });
  await page.waitForFunction(() => !document.querySelector('.storm-subtitle')?.textContent);
  await page.locator('.storm-cutscene-buttons button', { hasText: catalog['zh-Hans'].Skip }).click();
  await page.waitForSelector('.storm-dialogue-ui', { state: 'detached' });
  await page.evaluate(() => window.__game.openStormCutscene('storm-face-study', false));
  await page.waitForSelector('.storm-face-transport', {timeout:90000});
  const study = page.locator('.storm-face-study');
  assert.equal(await study.getAttribute('lang'), 'en');
  for (const label of ['Original', 'Middle', 'Extreme'])
    assert.ok((await study.locator('.storm-face-label').allTextContents()).includes(label), label);
  await study.getByRole('button', {name:'Exit', exact:true}).click();
  await page.goto(new URL('roo-type-lab.html', base).href, {waitUntil:'domcontentloaded'});
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  assert.equal(await page.evaluate(() => localStorage.getItem('solProtoLanguage')), 'zh-Hans');
  console.log('Developer controls in eight game locales, Chinese pause and English face study and Font Studio passed.');
  assert.deepEqual(errors, []);
  console.log('Native gameplay, pause, HUD, six timed subtitles and original audio passed.', stamp);
} finally {
  await browser.close();
}

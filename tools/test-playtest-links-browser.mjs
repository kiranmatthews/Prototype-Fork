// Exercise the actual page entry and observe the first world, before the loading
// screen can hide an unwanted course change. Run against a production preview.
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL(process.argv[2] || 'http://127.0.0.1:4173/');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(300000);
  const errors = [], requests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('request', request => requests.push(new URL(request.url()).pathname));
  await page.addInitScript(() => {
    localStorage.setItem('solProtoLevelId', 'treehouse-trail');
    let game;
    Object.defineProperty(window, '__game', {
      configurable: true,
      get: () => game,
      set(value) {
        game = value;
        window.firstWorld = game.getLevel();
      },
    });
  });

  const id = 'bonus-uga-ambush-greybox';
  const url = new URL(`?playtest&level=${id}`, base);
  await page.goto(url.href, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game || document.querySelector('#game-startup[data-failed]'));
  assert.deepEqual(errors, []);
  assert.equal(await page.evaluate(() => window.firstWorld.id), id);
  await page.waitForFunction(() => !window.__game.gameFlow.blocksGameplay && window.__game.player.grounded);
  const result = await page.evaluate(() => {
    const game = window.__game;
    return {
      stamp: document.querySelector('.hud-build').textContent,
      level: game.getCurrentLevel().id,
      sameWorld: window.firstWorld === game.getLevel(),
      parentLoaded: !!game.findLevel('uga-ambush-greybox'),
      failed: game.getLoadingDiagnostics().failed,
      resolution: [game.renderer.domElement.width, game.renderer.domElement.height],
    };
  });
  assert.equal(result.level, id);
  assert.equal(result.sameWorld, true);
  assert.equal(result.parentLoaded, false);
  assert.deepEqual(result.failed, []);
  assert.match(result.stamp, /Codex\/sol fork/);
  assert.deepEqual(result.resolution, [1280, 720]);
  assert.equal(page.url(), url.href);
  assert.deepEqual(requests.filter(path => /\/treehouse-[^/]+\//.test(path)), []);
  assert.deepEqual(requests.filter(path => /\/uga-ambush-greybox(?!-bonus)[.-]/.test(path)), []);
  assert.deepEqual(errors, []);
  console.log('PASS direct bonus startup, one world and no Treehouse or parent scenery', result);
} finally {
  await browser.close();
}

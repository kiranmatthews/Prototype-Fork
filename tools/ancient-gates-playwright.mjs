import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { build } from 'esbuild';

export const main = 'jungle-gate-run', bonus = 'bonus:jungle-gate-run';
export const option = key => process.argv.includes('--' + key);
export const number = (key, fallback) => Number(process.argv.find(a => a.startsWith('--' + key + '='))?.split('=')[1] ?? fallback);

// MAX at the native size of the viewport. With the dev server, the game's
// review clock can batch fixed steps between draws on software WebGL.
export async function withBrowser(test, start = main) {
  const { chromium } = process.env.PLAYWRIGHT_MODULE
    ? await import(process.env.PLAYWRIGHT_MODULE) : createRequire(import.meta.url)('playwright');
  const base = (process.argv.find(a => a.startsWith('http')) ?? 'http://127.0.0.1:5278').replace(/\/$/, '');
  const output = process.env.ANCIENT_GATES_OUTPUT || join(tmpdir(), 'ancient-gates-browser');
  await mkdir(output, { recursive: true });
  const fixture = await build({ entryPoints: ['tools/ancient-gates-browser-runtime.mjs'], bundle: true,
    format: 'iife', globalName: 'ancientReview', write: false });
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' }),
    args: process.env.SOFTWARE_GL ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] : [],
  });
  const errors = [], reports = [];
  try {
    const viewport = option('native') ? { width: 2560, height: 1440 } : { width: 1600, height: 900 };
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1, serviceWorkers: 'block' });
    page.setDefaultTimeout(900000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const ready = async id => {
      await page.waitForFunction(id => window.__game?.getCurrentLevel().id === id &&
        !__game.gameFlow.blocksGameplay && !__game.gameFlow.loadingPhase && __game.player.grounded, id, { polling: 250 });
    };
    const menu = option('menu');
    await page.goto(`${base}/?playtest&level=${menu ? 'warproom' : start}&launchReview`, { waitUntil: 'domcontentloaded' });
    if (menu) {
      await page.waitForFunction(() => window.__game && !__game.gameFlow.blocksGameplay);
      const visible = () => page.evaluate(() => __game.gameFlow.developerChromeVisible);
      if (!await visible()) await page.keyboard.press('m');
      const tab = page.locator('#debug-tab-menu');
      if (await tab.getAttribute('aria-expanded') !== 'true') await tab.click();
      await page.locator('button.hud-levelplay[title="The Ancient Gates"]').click();
      if (await visible()) await page.keyboard.press('m');
    }
    await ready(start);
    if (option('trial')) {
      await page.evaluate(id => {
        // Fresh, temporary browser context. Only the prior clear is seeded.
        const g = window.__game;
        g.campaign.commitClear(id, { crystal: false, boxGem: false, comboGem: false });
        if (!g.campaign.runModesUnlocked(id) || !g.switchLevel(id)) throw Error('Trial was not unlocked');
      }, start);
      await ready(start);
    }
    await page.addScriptTag({ content: fixture.outputFiles[0].text });
    const shot = name => page.screenshot({ path: join(output, name + '.png') });
    const state = () => page.evaluate(() => {
      const g = __game, p = g.player, l = g.getLevel();
      return { id: g.getCurrentLevel().id, stamp: document.querySelector('.hud-build')?.textContent,
        position: p.pos.toArray(), grounded: p.grounded, mounted: p.freeSkate, deaths: p.totalDeaths,
        completed: l.bonusRoundCompleted, bonusCrates: p.bonusCrates, crates: p.cratesBroken,
        display: [g.renderer.domElement.width, g.renderer.domElement.height],
        resolution: g.renderQualitySettings.regularResolution, toon: g.getShopifyToonDiagnostics(),
        set: l.shopifySet?.diagnostics, failed: g.getLoadingDiagnostics().failed, camera: g.camera.position.toArray() };
    });
    // On a second visit the spawn can be grounded before the new
    // Shopify set has drawn a frame. Check the new scene once it is live.
    await page.waitForFunction(() => __game.player.freeSkate && __game.player.grounded &&
      __game.getShopifyToonDiagnostics().active && __game.getLevel().shopifySet?.diagnostics?.clad > 0,
      null, { polling: 250 });
    const arrival = await state();
    console.log(arrival);
    assert.equal(arrival.resolution, 'max');
    assert.deepEqual(arrival.display, [viewport.width, viewport.height]);
    assert.ok(arrival.mounted && arrival.grounded && arrival.toon.active && arrival.set?.clad > 0);
    assert.deepEqual(arrival.failed, []);
    const checkpoint = index => page.evaluate(index => {
      const g = __game, l = g.getLevel(), p = g.player;
      for (let i = 0; i < index; i++) if (!p.warpCheckpoint(l, 1)) throw Error('Bad checkpoint index');
      if (index) p.respawn(l, false);
    }, index);
    const ride = async (kind, options = {}) => {
      const report = await page.evaluate(async ({ kind, options, batch }) => {
        const clock = __game.launchReview, r = ancientReview.installAncientPilot(kind, options);
        try {
          if (clock && batch > 0) clock.rate = 0;
          let idle = 0;
          while (!r.done) {
            const was = r.frame;
            if (clock && batch > 0) clock.advance = batch / 60;
            await new Promise(done => requestAnimationFrame(done));
            idle = r.frame === was ? idle + 1 : 0;
            if (idle > 240) throw Error(`Stopped receiving game input during ${r.stage} at step ${r.frame}`);
          }
          return r;
        } finally {
          if (clock) { clock.advance = 0; clock.rate = 1; }
        }
      }, { kind, options, batch: number('batch', 180) });
      reports.push({ kind, ...report });
      console.log(kind, report.result || report.failure);
      assert.equal(report.failure, null);
      assert.equal(report.sourceMatches, true);
      if (!options.expectMiss) assert.equal(report.result.deaths, 0);
      return report.result;
    };
    await test({ page, shot, ready, state, ride, checkpoint });
    assert.deepEqual(errors, []);
  } finally {
    await writeFile(join(output, 'report.json'), JSON.stringify({ reports, errors }, null, 2));
    await browser.close();
  }
}

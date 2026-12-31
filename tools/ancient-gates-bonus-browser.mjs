import assert from 'node:assert/strict';
import { withBrowser, option, main, bonus } from './ancient-gates-playwright.mjs';

await withBrowser(async ({ page, state, shot, ride, ready, checkpoint }) => {
  const full = option('complete-course');
  if (!full) await checkpoint(8);
  await page.evaluate(() => { window.ancientParent = __game.getLevel(); });
  await ride('main', { stopAtBonus: true, requireAllMainBoxes: true });
  await ready(bonus);
  await shot('hoard');
  const parent = await page.evaluate(() => ({ position: ancientParent.bonusReturnPoint().toArray(),
    deaths: __game.player.totalDeaths }));
  const result = await ride('bonus', { expectMiss: option('miss') });
  await ready(main);
  const after = await state();
  assert.equal(await page.evaluate(() => ancientParent === __game.getLevel()), true);
  assert.equal(after.deaths, parent.deaths);
  assert.equal(after.completed, !option('miss'));
  assert.equal(after.bonusCrates, option('miss') ? 0 : result.totalCrates);
  assert.ok(after.grounded && after.position.every((v, i) => Math.abs(v - parent.position[i]) < .3));
  await shot('return');
  if (option('miss')) return;
  assert.equal(result.cratesBroken, result.totalCrates);
  if (full) {
    const finish = await ride('main', { requireAllMainBoxes: true });
    assert.equal(finish.state, 'finished');
    assert.ok(finish.gemEarned);
    assert.equal(finish.cratesBroken + finish.bonusCrates, finish.totalCrates);
    await shot('sanctuary');
  }
});

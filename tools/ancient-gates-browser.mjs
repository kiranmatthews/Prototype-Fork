import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { main, withBrowser, option, number } from './ancient-gates-playwright.mjs';

await withBrowser(async ({ page, shot, checkpoint, ride }) => {
  const section = number('section', 0), to = number('to', 15), trial = option('trial');
  const recording = process.argv.find(arg => arg.startsWith('--record='))?.slice('--record='.length);
  if (recording) {
    assert.ok(!section && to === 15, 'A replay must start at spawn and run to the gate');
    // Start a fresh take after asset loading and the settling steps.
    await page.evaluate(id => {
      const g = __game, clock = g.launchReview;
      if (!clock) throw Error('Use the development server to record a run');
      clock.rate = 0;
      clock.advance = 0;
      if (!g.switchLevel(id) || g.recorder.frames) throw Error('Could not start a new recording');
    }, main);
  } else await checkpoint(section);
  await shot('start');
  const result = await ride('main', { trial, to, record: !!recording, requireAllMainBoxes: !trial && !option('shortcut') });
  if (to === 15) assert.equal(result.state, 'finished');
  if (!section && to === 15 && !trial) assert.equal(result.checkpoints, 15);
  if (trial) assert.ok(result.trialTime > 0 && result.trialTime <= result.medalTimes.gold);
  if (recording) {
    const file = await page.evaluate(() => __game.exportReplay());
    assert.ok(!file.truncated && file.frames === result.frames);
    await writeFile(recording, JSON.stringify(file));
  }
  await shot('end');
});

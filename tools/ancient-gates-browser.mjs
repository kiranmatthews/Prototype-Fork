import assert from 'node:assert/strict';
import { withBrowser, option, number } from './ancient-gates-playwright.mjs';

await withBrowser(async ({ shot, checkpoint, ride }) => {
  const section = number('section', 0), to = number('to', 15), trial = option('trial');
  await checkpoint(section);
  await shot('start');
  const result = await ride('main', { trial, to, requireAllMainBoxes: !trial && !option('shortcut') });
  if (to === 15) assert.equal(result.state, 'finished');
  if (!section && to === 15 && !trial) assert.equal(result.checkpoints, 15);
  if (trial) assert.ok(result.trialTime > 0 && result.trialTime <= result.medalTimes.gold);
  await shot('end');
});

import assert from 'node:assert/strict';
import { main, withBrowser, option } from './ancient-gates-playwright.mjs';
import { sources } from './ancient-gates-sources.mjs';

// Checkpoints and optional detail views come from the same source as play.
const hoard = option('bonus');
const source = hoard ? sources.ANCIENT_GATES_BONUS : sources.JUNGLE_GATE_RUN_LEVEL;
const tour = hoard || option('tour');
const poses = tour
  ? source.components.filter(c => c.t === 'vertramp' && !c.amp).map(c => c.p)
  : source.components.filter(c => c.t === 'checkpoint').map(c => c.p);
await withBrowser(async ({ page, state, shot }) => {
  await shot('arrival');
  for (const [i, point] of poses.entries()) {
    await page.evaluate(async ({ tour, point }) => {
      const g = __game, l = g.getLevel(), p = g.player;
      if (tour) {
        const position = p.pos.clone().set(...point);
        position.y += .12;
        p.respawn(l, true, false, { position });
      } else p.warpCheckpoint(l, 1);
      await l.prepareJungleAssets();
      for (let j = 0; j < 3; j++) await new Promise(resolve => requestAnimationFrame(resolve));
    }, { tour, point });
    const view = await state();
    assert.ok(view.grounded && view.toon.active);
    assert.deepEqual(view.failed, []);
    await shot((hoard ? 'hoard-' : 'gates-') + (i + 1));
    console.log(view.position, view.camera);
  }
}, hoard ? 'bonus-jungle-gate' : main);

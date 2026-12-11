// Smoke the deployed player bundle at MAX/native with a real keyboard event.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.argv[2] || 'http://127.0.0.1:4173/';
const { asphalt } = JSON.parse(readFileSync(new URL('../../src/playerFoley.json', import.meta.url)));
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  headless: true,
  args: [
    '--autoplay-policy=no-user-gesture-required',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
  ],
});
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().startsWith('sfx: failed')) errors.push(m.text());
  });
  await page.goto(new URL('?playtest&level=flats', base).href, {
    waitUntil: 'domcontentloaded',
    timeout: 120000,
  });
  // Software rendering can take several minutes to warm the entire scene.
  const wait = { timeout: 540000, polling: 500 };
  await page.waitForFunction(
    () => {
      const g = window.__game;
      return (
        g?.getCurrentLevel()?.id === 'flats' &&
        !g.gameFlow.blocksGameplay &&
        g.player.grounded &&
        g.frameStats.totalFixedSteps > 0 &&
        !g.input.menuReleaseGuard
      );
    },
    null,
    wait,
  );
  const spawn = await page.evaluate(async () => {
    const g = window.__game;
    await g.sfx.prepare();
    g.sfx.unlock();
    const { player, sfx } = g;
    const trace = (window.__foley = { contacts: [], sounds: [] });
    const play = player.footstepAudio.play.bind(player.footstepAudio);
    player.footstepAudio.play = (side, surface, speed) => {
      trace.contacts.push({ side, surface, speed, frame: g.frameStats.frame });
      play(side, surface, speed);
    };
    const ctx = sfx.ctx,
      create = ctx.createBufferSource.bind(ctx);
    ctx.createBufferSource = () => {
      const node = create(),
        start = node.start.bind(node);
      node.start = (...args) => {
        if (sfx.emitterChannel.startsWith('footsteps-')) {
          trace.sounds.push({
            frame: g.frameStats.frame,
            offset: args[1],
            length: args[2],
            state: ctx.state,
            asphalt: node.buffer === sfx.buffers.get('player/asphalt'),
          });
        }
        return start(...args);
      };
      return node;
    };
    return {
      position: player.pos.toArray(),
      quality: g.renderQualitySettings.regularResolution,
      stamp: document.querySelector('.hud-build')?.textContent,
      triangles: g.getRenderFrameStats().triangles,
      banks: [...sfx.buffers.keys()].filter((k) => k.startsWith('player/')).length,
    };
  });
  console.log(spawn);
  assert.match(spawn.stamp, /Codex\/sol fork/);
  assert.equal(spawn.quality, 'max');
  assert.ok(spawn.triangles > 0);
  assert.equal(spawn.banks, 16);
  await page.keyboard.down('KeyW');
  await page.waitForFunction(
    () => new Set(window.__foley.contacts.map((c) => c.side)).size === 2,
    null,
    wait,
  );
  await page.keyboard.up('KeyW');
  const { contacts, sounds, position } = await page.evaluate(() => ({
    ...window.__foley,
    position: window.__game.player.pos.toArray(),
  }));
  assert.ok(Math.abs(position[2] - spawn.position[2]) > 0.5);
  assert.equal(contacts.length, sounds.length);
  for (const [i, contact] of contacts.entries()) {
    assert.equal(contact.surface, 'asphalt');
    const sound = sounds[i];
    assert.equal(sound.frame, contact.frame);
    assert.ok(sound.asphalt && sound.state === 'running');
    const gait = contact.speed > 0.55 ? 'run' : 'walk';
    assert.ok(
      [0, 1, 2].some((take) => {
        const [at, length] = asphalt['asphalt.' + gait + take];
        return at === sound.offset && length === sound.length;
      }),
      'wrong attack for the current gait',
    );
  }
  assert.deepEqual(errors, []);
  console.log('PASS', { contacts, sounds, position });
} finally {
  await browser.close();
}

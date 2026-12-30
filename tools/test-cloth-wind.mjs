import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');

// The wind in BoneMan's tank top and shorts (src/character/clothWind.ts), as Shopify's skate park blows it:
// from his own travel, in the main game's own materials. It needs a browser and a served copy of the game
// (`npx vite preview` after a build, or the dev server), named by the address its page opens at:
//
//   node tools/test-cloth-wind.mjs http://127.0.0.1:4173
//
// A machine with no graphics card draws in software when SOFTWARE_GL=1.

const base = (process.argv.find(v => v.startsWith('http')) || 'http://127.0.0.1:4173').replace(/\/$/, '');
const args = ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader',
  ...(process.env.SOFTWARE_GL ? ['--use-gl=angle', '--use-angle=swiftshader'] : [])];
const browser = await chromium.launch({ headless: true, args });
const started = Date.now();
const stage = label => { if (process.env.VERBOSE) console.error(`[${((Date.now() - started) / 1000).toFixed(0)} s] ${label}`); };

const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
const errors = [];
page.on('pageerror', error => errors.push(`pageerror: ${error.message}`));
page.on('console', message => { if (message.type() === 'error') errors.push(`console: ${message.text()}`); });
// A flat runway in this isolated browser context keeps the test independent
// of every playable layout. Leave room to move sideways for the warp check.
await page.addInitScript(() => {
  Object.defineProperty(navigator, 'getGamepads', { value: () => [] });
  const data = { v: 1, name: 'Cloth test', spawn: [0, .05, 0], killY: -20, components: [
    { t: 'platform', p: [0, -.5, -120], s: [120, 1, 300] },
    { t: 'gate', p: [0, 0, -250] },
  ] };
  localStorage.setItem('solProtoUserLevels', JSON.stringify([{ id: 'u1', name: data.name, data }]));
});

// Run the actual player steps between samples and let the game present the
// resulting uniforms. A software renderer can take seconds for a single draw.
const advance = async seconds => {
  const frame = await page.evaluate(seconds => {
    const { player, input, getLevel, frameStats } = window.__game;
    const level = getLevel(), frame = frameStats.frame;
    input.update();
    for (let i = 0; i < Math.round(seconds * 60); i++) {
      player.beginFixedStep();
      player.step(1 / 60, input, level);
      level.update(1 / 60);
      player.flushLevelCrateRewards(level);
      player.commitRenderStep(level);
      input.consumeEdges();
    }
    return frame;
  }, seconds);
  await page.waitForFunction(previous => window.__game.frameStats.frame > previous, frame, { timeout: 120000 });
};

/** What the rider's clothes hold, and what the programs drawing them were last sent. */
const read = () => page.evaluate(() => {
  const g = window.__game, player = g.player, gl = g.renderer.getContext();
  const cloth = player.clothWind, out = { speed: player.speed, wind: cloth?.wind ?? null, garments: [] };
  player.group.traverse(node => {
    const part = node.userData.characterPart;
    if (!node.isSkinnedMesh || (part !== 'torso-surface' && part !== 'shorts-surface')) return;
    const weights = node.geometry.getAttribute('clothWeight'), normals = node.geometry.getAttribute('clothNormal');
    let weighted = 0, still = 0, most = 0;
    if (weights) for (let i = 0; i < weights.count; i++) { const w = weights.getX(i); if (w > 0) weighted++; else still++; most = Math.max(most, w); }
    const program = g.renderer.properties.get(node.material).currentProgram;
    const location = program ? gl.getUniformLocation(program.program, 'clothWind') : null;
    out.garments.push({ part, key: node.material.customProgramCacheKey().includes('|cloth-wind'), weighted, still, most,
      normals: normals?.count ?? 0, vertices: node.geometry.getAttribute('position').count,
      sent: location ? gl.getUniform(program.program, location) : null });
  });
  return out;
});

try {
  await page.goto(`${base}/?playtest&level=u1`, { waitUntil: 'domcontentloaded', timeout: 240000 });
  await page.waitForFunction(() => window.__game?.getCurrentLevel().id === 'u1' && !window.__game.gameFlow.blocksGameplay, null, { timeout: 600000, polling: 250 })
    .catch(() => { throw new Error(`the page at ${base} did not start the game`); });
  await advance(.5);
  stage('playing');

  const stood = await read();
  assert.equal(stood.garments.length, 2, 'his tank top and shorts take the wind');
  assert.ok(stood.garments.every(garment => garment.key), 'each garment wears a material of his own that blows');
  assert.equal(stood.wind, 0, 'no wind while he stands');

  // Mount on the runway before judging the cloth at skating speed.
  await page.keyboard.down('ArrowUp');
  await page.keyboard.down('Space');
  await advance(3.5);
  const rolling = await read();
  stage(`rolling at ${rolling.speed.toFixed(1)} m/s, wind ${rolling.wind.toFixed(2)}`);
  assert.ok(rolling.speed > 8, `he rolls (${rolling.speed.toFixed(1)} m/s)`);
  // (his travel over 16 m/s, eased in at four a second)
  assert.ok(Math.abs(rolling.wind - rolling.speed / 16) < .12, `the wind is his travel over 16 m/s (${rolling.wind.toFixed(3)} at ${rolling.speed.toFixed(2)} m/s)`);
  const tank = rolling.garments.find(garment => garment.part === 'torso-surface'), shorts = rolling.garments.find(garment => garment.part === 'shorts-surface');
  assert.ok(tank.weighted > 200 && tank.still > 200, `the tank's cloth moves and the ribs it shows do not (${tank.weighted} and ${tank.still} vertices)`);
  assert.ok(tank.most > .9 && tank.most <= 1, `the tank's hem is free (${tank.most})`);
  assert.ok(shorts.weighted > 0 && shorts.most > 0 && shorts.most <= .12 + 1e-6, `the shorts only stir at the hem (${shorts.most})`);
  for (const garment of [tank, shorts]) {
    assert.equal(garment.normals, garment.vertices, `${garment.part}: a normal for each vertex to billow along`);
    assert.ok(garment.sent !== null && Math.abs(garment.sent - rolling.wind) < .05, `${garment.part}: its program draws with the wind (${garment.sent})`);
  }

  // Rolling switch, the wind blows from behind.
  await page.evaluate(() => { window.__game.player.stance = -window.__game.player.stance; });
  await advance(1.2);
  const fakie = await read();
  stage(`switch: wind ${fakie.wind.toFixed(2)}`);
  assert.ok(fakie.wind < -.3, `the wind turns round while he rolls switch (${fakie.wind.toFixed(3)})`);
  await page.evaluate(() => { window.__game.player.stance = -window.__game.player.stance; });
  await advance(1.2);

  // Check the warp itself. By the next draw the rider can already have
  // taken several ordinary steps at speed and picked up wind again.
  const placed = await page.evaluate(() => {
    const player = window.__game.player;
    player.pos.x += 40; player.prevPos.copy(player.pos); player.resetRenderInterpolation();
    return player.clothWind.wind;
  });
  assert.equal(placed, 0, 'a placement clears wind immediately');
  await page.keyboard.up('Space');
  await page.keyboard.up('ArrowUp');

  assert.deepEqual(errors, [], 'no console or page error');
  console.log(`Cloth wind passed: ${tank.weighted} tank and ${shorts.weighted} shorts vertices blow with a wind of ${rolling.wind.toFixed(2)} at ${rolling.speed.toFixed(1)} m/s, it turns round rolling switch, and a placement blows none.`);
} finally {
  await browser.close();
}

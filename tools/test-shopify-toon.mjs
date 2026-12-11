import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');

// The Shopify beach as the main game draws it: the archived build's own frame (src/shopifyToon.ts) for as long
// as the park is the level, and the game's own drawing everywhere else. It needs a browser and a served copy of
// the game (`npx vite preview` after a build, or the dev server), named by the address its page opens at:
//
//   node tools/test-shopify-toon.mjs http://127.0.0.1:4173
//
// A machine with no graphics card draws in software when SOFTWARE_GL=1.

const base = (process.argv.find(v => v.startsWith('http')) || 'http://127.0.0.1:4173').replace(/\/$/, '');
const OTHER_LEVEL = 'codex-lab';
const args = ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader',
  ...(process.env.SOFTWARE_GL ? ['--use-gl=angle', '--use-angle=swiftshader'] : [])];
const browser = await chromium.launch({ headless: true, args });
const started = Date.now();
/** Where the run has got to (a software renderer takes minutes). */
const stage = label => { if (process.env.VERBOSE) console.error(`[${((Date.now() - started) / 1000).toFixed(0)} s] ${label}`); };

const frames = (page, n) => page.evaluate(count => new Promise(done => {
  let i = 0; const tick = () => (++i >= count ? done() : requestAnimationFrame(tick)); requestAnimationFrame(tick);
}), n);
const playing = page => page.waitForFunction(() => window.__game && !window.__game.gameFlow.blocksGameplay
  && !window.__game.getLevel().parkPending, null, { timeout: 600000, polling: 250 });

/** What the page says of the frame it is drawing. */
const read = page => page.evaluate(() => {
  const g = window.__game, level = g.getLevel();
  const out = { park: level.shopifyPark?.name ?? null, toon: g.getShopifyToonDiagnostics(), canvas: [g.renderer.domElement.width, g.renderer.domElement.height],
    ratio: g.renderer.getPixelRatio(), fog: g.scene.fog ? [g.scene.fog.near, g.scene.fog.far] : null,
    decalFaces: 0, closed: [], plants: [], casters: [], merged: [], sun: null, pieces: level.shopifyPark?.diagnostics?.casters ?? 0,
    rider: { batches: g.player.characterRenderBatchDiagnostics, proxies: 0, hidden: 0, changed: [] } };
  g.scene.traverse(node => {
    if (node.isDirectionalLight && node.castShadow) out.sun = { half: node.shadow.camera.right, map: node.shadow.mapSize.x, held: node.shadow.map?.width ?? null };
    if (!node.isMesh) return;
    const name = node.material?.name ?? '';
    if (name === 'Shopify park decals') {
      const index = node.geometry.index.array; out.decalFaces += index.length / 3;
      for (let i = 0; i < index.length; i += 3) if (index[i] === index[i + 1] && index[i] === index[i + 2]) out.closed.push(i / 3);
    } else if (name === 'Shopify park sway') out.plants.push(node.castShadow);
    else if (node.userData.shopifyShadowOnly) out.casters.push({ batched: node.isBatchedMesh === true, casts: node.castShadow,
      silent: node.material.colorWrite === false && node.material.depthWrite === false && node.material.depthTest === false });
    else if (/^Shopify park uber/.test(name) && (node.userData.bfcm_uber || node.parent?.userData.bfcm_uber)) out.merged.push(node.castShadow);
  });
  g.player.group.traverse(node => {
    if (!node.isMesh) return;
    if (node.userData.characterRenderProxy) { out.rider.proxies++; if (!node.visible) out.rider.hidden++; return; }
    for (const material of Array.isArray(node.material) ? node.material : [node.material])
      if (material?.customProgramCacheKey().includes('|shopify-toon')) out.rider.changed.push(`${node.name}: ${material.name}`);
  });
  return out;
});

/** Over a few frames, how far the camera and the sun held by a program drawing in the archive's light are from this
 * frame's own, read at each of its draws (and how far the camera turned meanwhile). */
const lightLag = (page, count) => page.evaluate(frameCount => new Promise(done => {
  const g = window.__game, gl = g.renderer.getContext(), camera = g.camera;
  let sun = null;
  g.scene.traverse(node => { if (node.isDirectionalLight && node.castShadow) sun = node; });
  const known = new Map(), out = { draws: 0, programs: 0, view: 0, sun: 0, turned: 0 };
  const first = Array.from(camera.matrixWorldInverse.elements);
  const look = () => {
    const program = gl.getParameter(gl.CURRENT_PROGRAM);
    let at = known.get(program);
    if (at === undefined) {
      const entry = g.renderer.info.programs.find(made => made.program === program);
      at = entry && entry.cacheKey.includes('|shopify-toon')
        ? { view: gl.getUniformLocation(program, 'viewMatrix'), sun: gl.getUniformLocation(program, 'directionalLights[0].direction') } : null;
      known.set(program, at);
      if (at) out.programs++;
    }
    if (!at) return;
    const view = camera.matrixWorldInverse.elements;
    out.draws++;
    for (let i = 0; i < 16; i++) out.turned = Math.max(out.turned, Math.abs(view[i] - first[i]));
    if (at.view) { const held = gl.getUniform(program, at.view); for (let i = 0; i < 16; i++) out.view = Math.max(out.view, Math.abs(held[i] - view[i])); }
    if (at.sun && sun) {
      // (as the renderer gives a shader the sun: from its target to it, in the camera's frame)
      const a = sun.matrixWorld.elements, b = sun.target.matrixWorld.elements, d = [a[12] - b[12], a[13] - b[13], a[14] - b[14]];
      const seen = [0, 1, 2].map(i => view[i] * d[0] + view[i + 4] * d[1] + view[i + 8] * d[2]), length = Math.hypot(...seen);
      const held = gl.getUniform(program, at.sun);
      for (let i = 0; i < 3; i++) out.sun = Math.max(out.sun, Math.abs(held[i] - seen[i] / length));
    }
  };
  const names = ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'];
  for (const name of names) { const draw = gl[name]; gl[name] = function (...args) { look(); return draw.apply(this, args); }; }
  let n = 0;
  const tick = () => {
    if (++n <= frameCount) { requestAnimationFrame(tick); return; }
    for (const name of names) delete gl[name];
    done(out);
  };
  requestAnimationFrame(tick);
}), count);

/** The rider's small rigid pieces are still drawn as one mesh a material, each of his own materials as it was made. */
function riderIntact(state, when) {
  assert.deepEqual(state.rider.changed, [], `none of the rider's own materials is changed ${when}`);
  assert.ok(state.rider.proxies > 0, 'the rider has pieces drawn as one mesh');
  assert.equal(state.rider.hidden, 0, `none of them has been broken up again ${when}`);
  assert.equal(state.rider.batches.batches, state.rider.proxies, `every one is whole ${when}`);
}

async function open(query, viewport, deviceScaleFactor) {
  const page = await browser.newPage({ viewport, deviceScaleFactor, serviceWorkers: 'block' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.addInitScript(() => { Object.defineProperty(navigator, 'getGamepads', { value: () => [] }); });
  await page.goto(`${base}/?playtest&level=shopify-beach${query}`, { waitUntil: 'domcontentloaded', timeout: 240000 });
  stage(`opened the beach${query && ` (${query.slice(1)})`}`);
  await page.waitForFunction(() => window.__game, null, { timeout: 240000, polling: 250 }).catch(() => {
    throw new Error(`the page at ${base} did not start the game${errors.length ? `: ${errors.slice(0, 3).join('; ')}` : ''}`);
  });
  await playing(page);
  await frames(page, 6);
  stage('playing');
  return { page, errors };
}

try {
  // ---- At a desk: the archive's frame, its shadows, its haze, and none of its painted hints.
  const desk = await open('', { width: 1280, height: 720 }, 1);
  let state = await read(desk.page);
  assert.equal(state.park, 'beach');
  assert.equal(state.toon.supported, true, 'this browser can draw the archive\'s frame');
  assert.equal(state.toon.active, true, 'the park is drawn the archive\'s way');
  assert.ok(state.toon.frames > 0, 'and frames have been');
  assert.deepEqual([state.toon.width, state.toon.height], state.canvas, 'at the size of the screen, which is under the archive\'s pixel budget');
  assert.equal(state.toon.bloomLevels, 7);
  assert.deepEqual(state.fog, [0, 992], 'the archive\'s haze: from the eye to 620 of its metres');
  assert.deepEqual(state.sun, { half: 32, map: 2048, held: 2048 }, 'the light\'s box is the archive\'s forty metres, in a map half the game\'s own');
  assert.ok(state.casters.length >= 1 && state.casters.every(batch => batch.batched && batch.casts && batch.silent),
    'the pieces the park was modelled as cast its shadows, a batch for each way they face, and are drawn nowhere else');
  assert.ok(state.pieces > 900, `about a thousand of them (${state.pieces})`);
  const pieces = state.pieces;
  assert.ok(state.merged.length >= 1 && state.merged.every(casts => !casts), 'so the park\'s one merged mesh casts none');
  assert.ok(state.plants.length >= 1 && state.plants.every(casts => !casts), 'and neither do its palms and plants, as in the archive');
  assert.ok(state.closed.length >= 28 && state.closed.length < state.decalFaces, `the painted hints are closed up, the keys' set and the touch screen's (${state.closed.length} faces)`);
  riderIntact(state, 'in the park');
  const deskClosed = new Set(state.closed);

  // ---- Walking and turning: every piece lit the archive's way is drawn with this frame's camera and sun. (Pieces
  // of the rider that share a material are told their surfaces one by one; the renderer must still be the one that
  // turns to their program, or it sends that program no camera and no lights.)
  stage('the park is drawn the archive\'s way');
  await desk.page.keyboard.down('ArrowUp'); await desk.page.keyboard.down('ArrowLeft');
  await frames(desk.page, 2);
  const lag = await lightLag(desk.page, 8);
  await desk.page.keyboard.up('ArrowLeft'); await desk.page.keyboard.up('ArrowUp');
  assert.ok(lag.draws > 0 && lag.programs > 1, `pieces are drawn in the archive's light (${lag.draws} draws by ${lag.programs} programs)`);
  assert.ok(lag.turned > .01, `while the camera turns (${lag.turned})`);
  assert.ok(lag.view < 1e-4 && lag.sun < 1e-4, `each with this frame's camera and sun (off by ${lag.view} and ${lag.sun})`);

  // ---- The archive's pixel budget, forced to bite at this size: the world is drawn smaller and fills the screen.
  stage('the rider is lit by this frame\'s camera and sun');
  await desk.page.evaluate(() => { window.__game.shopifyToon.pixelBudget = 300000; });
  await frames(desk.page, 3);
  state = await read(desk.page);
  assert.ok(state.toon.width * state.toon.height <= 300000 * 1.01 && state.toon.width < state.canvas[0], 'a picture over the budget is drawn within it');
  assert.ok(Math.abs(state.toon.width / state.toon.height - state.canvas[0] / state.canvas[1]) < .01, 'in the screen\'s own shape');
  assert.deepEqual(state.canvas, [1280, 720], 'and the screen itself is as large as ever');
  await desk.page.evaluate(() => { window.__game.shopifyToon.pixelBudget = 3840 * 2160; });
  await frames(desk.page, 2);

  // ---- Leaving for another level: the game's own drawing, light and shadow box, and nothing of the park's kept.
  stage('the pixel budget holds');
  await desk.page.evaluate(id => { window.__game.switchLevel(id); }, OTHER_LEVEL);
  await playing(desk.page);
  await frames(desk.page, 6);
  state = await read(desk.page);
  assert.equal(state.park, null);
  assert.equal(state.toon.active, false, 'another level is drawn the game\'s own way');
  assert.deepEqual([state.toon.toonMaterials, state.toon.riderCopies, state.toon.width], [0, 0, 0], 'with nothing of the archive\'s frame left behind');
  assert.deepEqual([state.sun.half, state.sun.map], [96, 4096], 'and the game\'s own shadow box and map');
  riderIntact(state, 'after leaving');

  // ---- And back.
  stage('another level is drawn the game\'s way');
  await desk.page.evaluate(() => { window.__game.switchLevel('shopify-beach'); });
  await playing(desk.page);
  await frames(desk.page, 6);
  state = await read(desk.page);
  assert.equal(state.toon.active, true, 'coming back, it is the archive\'s frame again');
  assert.deepEqual(state.sun, { half: 32, map: 2048, held: 2048 });
  riderIntact(state, 'after coming back');
  assert.deepEqual(desk.errors, [], 'nothing went wrong on the way');
  await desk.page.close();

  // ---- On a touch screen: the archive's smaller picture and shorter bloom, and no painted hints there either.
  stage('and the park again on coming back');
  const touch = await open('&touch', { width: 800, height: 450 }, 2);
  state = await read(touch.page);
  assert.equal(state.ratio, 2);
  assert.deepEqual([state.toon.width, state.toon.height], state.canvas.map(side => Math.round(side * 1.75 / 2)),
    'a touch screen is drawn at 1.75 pixels a point, as the archive draws it');
  assert.equal(state.toon.bloomLevels, 3);
  assert.deepEqual(state.sun, { half: 32, map: 1024, held: 1024 });
  assert.ok(state.closed.length === deskClosed.size && state.closed.every(face => deskClosed.has(face)), 'the same hints are closed up here');
  riderIntact(state, 'on a touch screen');
  assert.deepEqual(touch.errors, [], 'nothing went wrong on a touch screen');
  await touch.page.close();

  console.log(`Shopify beach drawing passed: the archive's frame in the park (${pieces} shadow pieces, `
    + `${deskClosed.size} hint faces closed), its pixel budget, and the game's own drawing on leaving.`);
} finally {
  await browser.close();
}

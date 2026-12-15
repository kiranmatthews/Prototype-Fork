import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');

// The Shopify beach as the main game draws it: the archived build's own frame (src/shopifyToon.ts) for as long
// as the park is the level, what moves in the park (its sky, screens, turbines, rope lines, belts, boxes and ball),
// and the game's own drawing everywhere else. It needs a browser and a served copy of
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
    if (node.userData.meshyHeadRuntime) out.rider.originalHead = node.material.flatShading && !node.geometry.hasAttribute('normal');
    if (node.userData.meshyTorsoRuntime) out.rider.originalTorso = node.material.flatShading &&
      !node.geometry.hasAttribute('shopifyBonePart') && !node.geometry.hasAttribute('normal');
    if (node.userData.meshyShortsRuntime) out.rider.originalShorts = node.material.flatShading && !node.geometry.hasAttribute('normal');
    if (node.material?.name === 'character-bone-clay') out.rider.ivory = node.material.color.toArray().map(Math.fround);
    if (node.userData.characterRenderProxy) { out.rider.proxies++; if (!node.visible) out.rider.hidden++; }
    for (const material of Array.isArray(node.material) ? node.material : [node.material])
      if (material?.customProgramCacheKey().includes('|shopify-toon')) out.rider.changed.push(`${node.name}: ${material.name}`);
  });
  if (out.toon.active) {
    const programs = g.renderer.info.programs, gl = g.renderer.getContext();
    const skull = programs.find(p => p.cacheKey.includes('SHOPIFY_SKULL'))?.program;
    out.rider.skull = !!skull && gl.getAttribLocation(skull, 'normal') >= 0;
    const limbs = programs.find(p => p.cacheKey.includes('SHOPIFY_STRETCH'))?.program;
    out.rider.limbs = !!limbs && gl.getAttribLocation(limbs, 'normal') >= 0 && gl.getAttribLocation(limbs, 'shopifyNormalDelta') >= 0;
    out.rider.flat = [];
    g.player.group.traverseVisible(node => {
      if (!node.isMesh || !node.layers.mask) return;
      const data = node.userData;
      if (!data.characterPart && !data.characterRenderProxy && !data.riggedCartoonHandSurface) return;
      const copy = g.shopifyToon.standIns.get(node.material)?.copy;
      if (!copy?.defines?.SHOPIFY_RIDER || copy.flatShading) out.rider.flat.push(node.name);
    });
    const torso = programs.find(p => p.cacheKey.includes('SHOPIFY_TORSO'))?.program;
    const color = torso && gl.getUniformLocation(torso, 'shopifyBoneColor');
    if (color) out.rider.ribs = Array.from(gl.getUniform(torso, color));
  }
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
  assert.ok(state.rider.originalHead && state.rider.originalTorso && state.rider.originalShorts, `the original Meshy surfaces are restored ${when}`);
  if (state.toon.active) {
    assert.ok(state.rider.skull, `the skull has its own smooth toon program ${when}`);
    assert.ok(state.rider.limbs, `the arm and leg normals follow the live thickness morph ${when}`);
    assert.deepEqual(state.rider.flat, [], `the whole rider has smooth shadows ${when}`);
    assert.ok(state.rider.ivory && state.rider.ribs, `the arm and torso bone colours are available ${when}`);
    assert.deepEqual(state.rider.ribs, state.rider.ivory, `the torso shader receives the arm bone colour ${when}`);
  }
  assert.ok(state.rider.proxies > 0, 'the rider has pieces drawn as one mesh');
  assert.equal(state.rider.hidden, 0, `none of them has been broken up again ${when}`);
  assert.equal(state.rider.batches.batches, state.rider.proxies, `every one is whole ${when}`);
}

/** What moves in the park, as last drawn and stepped (src/shopifyParkVisual.ts and src/shopifyParkMotion.ts): its sky,
 * its screens, its turbines' blades, its rope lines, belts, boxes and ball. */
const sceneOf = page => page.evaluate(() => {
  const g = window.__game, level = g.getLevel(), park = level.shopifyPark;
  const shown = node => { for (let at = node; at; at = at.parent) if (!at.visible) return false; return true; };
  const out = { ...park.scene, screens: [], instanced: [], boxes: null, solids: [], ball: null };
  g.scene.getObjectByName('Shopify park')?.traverse(node => {
    if (node.isInstancedMesh) out.instanced.push(Array.from(node.instanceMatrix.array.slice(0, 16)));
    if (!node.isMesh || node.material?.defines?.PARK_SCREEN === undefined) return;
    const uniforms = node.material.uniforms, colours = [...uniforms.uScreenGround.value, ...uniforms.uScreenShapes.value];
    out.screens.push({ shown: shown(node), glow: Math.max(...colours.map(c => Math.max(c.r, c.g, c.b))) });
  });
  const boxes = g.scene.getObjectByName('Shopify park conveyor boxes'), ball = g.scene.getObjectByName('Shopify park ball');
  if (boxes) out.boxes = { shown: shown(boxes), first: Array.from(boxes.geometry.getAttribute('position').array.slice(0, 3)) };
  out.solids = level.movers.filter(mover => /^Shopify conveyor_belt_\d+ box \d+$/.test(mover.mesh.name)).map(mover => mover.mesh.position.toArray());
  if (ball) out.ball = { shown: shown(ball), at: ball.position.toArray() };
  return out;
});

/** The camera held on a point of the park (in its own metres, the level's being 1.6 of them), or let go of again. */
const aim = (page, view) => page.evaluate(view => {
  const camera = window.__game.camera;
  if (!view) { delete camera.updateMatrixWorld; camera.fov = camera.userData.heldFov; camera.updateProjectionMatrix(); return; }
  const own = Object.getPrototypeOf(camera).updateMatrixWorld, [eye, target] = view.map(point => point.map(v => v * 1.6));
  camera.userData.heldFov = camera.fov;
  camera.updateMatrixWorld = function (force) {
    this.position.set(...eye); this.lookAt(...target);
    if (this.fov !== 60) { this.fov = 60; this.updateProjectionMatrix(); }
    return own.call(this, force);
  };
}, view);

/** How bright the middle of the page is as last shown (0 to 1). */
async function middle(page) {
  const { width, height } = page.viewportSize();
  const shot = await page.screenshot({ clip: { x: width / 2 - 40, y: height / 2 - 80, width: 80, height: 160 } });
  return page.evaluate(async data => {
    const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0)), image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const canvas = new OffscreenCanvas(image.width, image.height), context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, image.width, image.height).data;
    let sum = 0;
    for (let i = 0; i < pixels.length; i += 4) sum += .2126 * pixels[i] + .7152 * pixels[i + 1] + .0722 * pixels[i + 2];
    return sum / (pixels.length / 4) / 255;
  }, shot.toString('base64'));
}

/** Every screen's lights put out (and kept), or lit again as they were. */
const darken = (page, dark) => page.evaluate(dark => {
  window.__game.scene.getObjectByName('Shopify park').traverse(node => {
    if (!node.isMesh || node.material?.defines?.PARK_SCREEN === undefined) return;
    const uniforms = node.material.uniforms, colours = [...uniforms.uScreenGround.value, ...uniforms.uScreenShapes.value];
    if (dark) { node.userData.litColours = colours.map(c => c.toArray()); colours.forEach(c => c.setScalar(0)); }
    else colours.forEach((c, i) => c.fromArray(node.userData.litColours[i]));
  });
}, dark);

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

  // Lighting normals must never replace the fabric's own wind directions.
  const wind = await desk.page.evaluate(() => {
    const g = window.__game, gl = g.renderer.getContext();
    return g.shopifyToon.riderSurfaces
      .filter(({mesh}) => mesh.userData.meshyTorsoRuntime || mesh.userData.meshyShortsRuntime)
      .map(({mesh, toon, source}) => {
        const {clothWeight, clothNormal, shopifyBonePart} = toon.attributes;
        const material = g.shopifyToon.standIns.get(mesh.material).copy;
        const program = g.renderer.properties.get(material).currentProgram.program;
        const wind = gl.getUniformLocation(program, 'clothWind');
        return {
          morphs: toon.morphAttributes.normal.length,
          sent: wind && gl.getUniform(program, wind),
          directions: clothNormal.array.every((n, i) => n === source.attributes.clothNormal.array[i]),
          weights: clothWeight.array.every((w, i) => w === (shopifyBonePart?.getX(i) ? 0 : source.attributes.clothWeight.getX(i))),
        };
      });
  });
  assert.deepEqual(wind.map(g => g.morphs).sort(), [2, 3]);
  assert.ok(wind.every(g => g.directions && g.weights && Math.abs(g.sent) > 0),
    'both garments receive wind with the painted fabric weights and directions, and the ribs stay still');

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

  // ---- What moves in the park: its painted sky drawn, its screens lit, its turbines turning, its rope lines sparkless
  // rope rails that swing as he lands on them, its belts carrying him, the boxes riding round on them, and its ball.
  stage('the pixel budget holds');
  const before = await sceneOf(desk.page);
  await frames(desk.page, 4);
  const scene = await sceneOf(desk.page), { visual, motion } = scene;
  assert.ok(visual && motion, 'the park is drawn and moves');
  assert.ok(visual.sky.dome > before.visual.sky.dome && visual.sky.clouds > before.visual.sky.clouds,
    `its painted sky and clouds are drawn frame after frame (${before.visual.sky.dome} then ${visual.sky.dome} times)`);
  assert.ok(scene.screens.length >= 15 && scene.screens.length === visual.screens, `its screens are drawn as screens (${scene.screens.length})`);
  assert.ok(scene.screens.every(screen => screen.shown && screen.glow > .3), 'every one of them shown, its pictures in colour');
  assert.ok(visual.turbines > 0 && visual.turbineTurn !== before.visual.turbineTurn, `its ${visual.turbines} turbines turn`);
  const turned = scene.instanced.filter((matrix, i) => matrix.some((v, k) => Math.abs(v - before.instanced[i][k]) > 1e-4)).length;
  assert.ok(turned >= 1, `and their blades are seen to (${turned} sets of them)`);
  assert.deepEqual([motion.ropes, motion.ropeRails, motion.buntings, motion.powerlines], [12, 12, 11, 1],
    'its twelve rope lines, eleven of bunting and one power line, are all sparkless rope rails');
  assert.ok(motion.belts === 2 && motion.beltParts > 0 && motion.beltCarry > .01, `its two belts carry a rider on them (${motion.beltCarry} m a step)`);
  assert.ok(motion.boxes >= 7 && motion.solidBoxes >= 1 && scene.solids.length === motion.solidBoxes,
    `boxes ride on them (${motion.boxes}, ${motion.solidBoxes} of them solid)`);
  assert.ok(scene.boxes?.shown && scene.boxes.first.some((v, k) => Math.abs(v - before.boxes.first[k]) > 1e-4), 'and are seen to move');
  assert.ok(motion.boxTravel > before.motion.boxTravel && scene.solids.some((at, i) => at.some((v, k) => Math.abs(v - before.solids[i][k]) > 1e-4)),
    'the solid ones with them');
  assert.ok(motion.ball && scene.ball?.shown && Math.hypot(scene.ball.at[0] - motion.ball.x, scene.ball.at[1] - motion.ball.y, scene.ball.at[2] - motion.ball.z) < .01,
    'and its ball is there, drawn where it is');
  assert.equal(await desk.page.evaluate(() => window.__game.getLevel().shopifyPark.kickRope(0, 5)), true);
  await frames(desk.page, 3);
  const kicked = (await sceneOf(desk.page)).motion;
  assert.ok(kicked.swinging >= 1 && kicked.maxSwing > 0, `a landing on a rope line swings it (${kicked.maxSwing.toFixed(2)} m)`);
  // (held on a kiosk: its screen is lit by its own lights, far brighter than with them put out)
  await aim(desk.page, [[42.9, 14.2, 25.5], [42.9, 13.5, 19.1]]);
  await frames(desk.page, 4);
  const lit = await middle(desk.page);
  await darken(desk.page, true);
  await frames(desk.page, 3);
  const unlit = await middle(desk.page);
  await darken(desk.page, false);
  await aim(desk.page, null);
  await frames(desk.page, 2);
  assert.ok(lit > unlit + .1, `a screen in view glows with its own lights (${lit.toFixed(3)} lit, ${unlit.toFixed(3)} with them out)`);

  // Keep the rider's shader variants through a direct park change.
  stage('the park\'s scene moves');
  await desk.page.evaluate(() => { window.__game.switchLevel('shopify-atlantis'); });
  await playing(desk.page);
  await frames(desk.page, 6);
  state = await read(desk.page);
  assert.equal(state.park, 'atlantis');
  assert.equal(state.toon.active, true, 'Atlantis also draws the rider with the Shopify shaders');
  riderIntact(state, 'in Atlantis');

  // ---- Leaving for another level: the game's own drawing, light and shadow box, and nothing of the park's kept.
  stage('the Shopify rider is shaded in both parks');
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
  assert.equal(state.park, 'beach');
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
    + `${deskClosed.size} hint faces closed), its pixel budget, `
    + `its scene (painted sky, ${scene.screens.length} lit screens, ${visual.turbines} turning turbines, ${motion.ropeRails} rope rails, `
    + `${motion.belts} belts carrying ${motion.boxes} boxes, and the ball), and the game's own drawing on leaving.`);
} finally {
  await browser.close();
}

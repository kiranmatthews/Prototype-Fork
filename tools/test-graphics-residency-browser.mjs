// The sweep after a level change (src/graphicsResidency.ts) on a real WebGL
// context and Three r166: a long-lived material's program for the level left
// behind is deleted on the chip, shared art only that level drew leaves the
// chip, and both come back right when that level returns, with no GL error.
//
// usage: node tools/test-graphics-residency-browser.mjs [base URL of any page on the preview server]
// CHROME_PATH picks a browser binary; CHROME_ARGS adds launch flags (comma separated).
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = (process.argv[2] || 'http://127.0.0.1:5194').replace(/\/$/, '');
const fixture = await build({
  stdin: { contents: "export * as THREE from 'three'; export { GraphicsResidency } from './src/graphicsResidency';", resolveDir: process.cwd() },
  bundle: true, format: 'esm', write: false,
});
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
  args: (process.env.CHROME_ARGS || '').split(',').filter(Boolean),
});
const problems = [];
try {
  const page = await browser.newPage();
  page.on('pageerror', error => problems.push(error.message));
  page.on('console', message => { if (message.type() === 'error' || message.type() === 'warning') problems.push(message.text()); });
  await page.route('**/residency-fixture.js', route => route.fulfill({ contentType: 'application/javascript', body: fixture.outputFiles[0].text }));
  await page.route('**/residency-test.html', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>residency</title>' }));
  await page.goto(`${base}/residency-test.html`);
  const report = await page.evaluate(async () => {
    const { THREE, GraphicsResidency } = await import('/residency-fixture.js');
    const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true });
    renderer.setSize(64, 32, false);
    const gl = renderer.getContext(), scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-2, 2, 1, -1, 0.1, 10); camera.position.z = 5;
    let now = 0;
    const nativeDraw = renderer.renderBufferDirect;
    const residency = new GraphicsResidency(renderer, { roots: () => [scene], frames: 4, settleMs: 100, now: () => now });
    const pixel = (x, y) => { const out = new Uint8Array(4); gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, out); return [...out.slice(0, 3)]; };
    const quad = (material, x) => { const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material); mesh.position.x = x; return mesh; };
    const errors = [];
    const frame = loading => { renderer.render(scene, camera); const error = gl.getError(); if (error) errors.push(error); residency.frameDrawn(loading); now += 50; };

    // Lives across levels, on the right; its fog setting is the level's.
    const rider = new THREE.MeshBasicMaterial({ color: 0xff0000 });
    scene.add(quad(rider, 1));
    // The first level's shared crate art, on the left.
    const crateMap = new THREE.DataTexture(new Uint8Array([0, 255, 0, 255]), 1, 1);
    crateMap.needsUpdate = true; crateMap.userData.shared = true;
    const crate = new THREE.MeshBasicMaterial({ map: crateMap }); crate.userData.shared = true;
    const firstLevel = new THREE.Group(); firstLevel.add(quad(crate, -1));
    const enter = (level, fog) => { scene.add(level); scene.fog = fog ? new THREE.Fog(0xffffff, 100, 200) : null; };
    enter(firstLevel, true);
    frame(false);
    const before = {
      programs: renderer.info.programs.length,
      textures: renderer.info.memory.textures,
      riderProgram: renderer.properties.get(rider).currentProgram,
      crateProgram: renderer.properties.get(crate).currentProgram,
      crateHandle: renderer.properties.get(crateMap).__webglTexture,
      left: pixel(16, 16), right: pixel(48, 16),
    };
    const riderHandle = before.riderProgram.program, crateProgramHandle = before.crateProgram.program;

    // Leave for a level without fog: the rider needs another program there.
    residency.levelChanged();
    firstLevel.removeFromParent();
    const secondLevel = new THREE.Group(); enter(secondLevel, false);
    for (let i = 0; i < 3; i++) frame(true);
    for (let i = 0; i < 6 && residency.diagnostics().pending; i++) frame(false);
    const away = {
      diagnostics: residency.diagnostics(),
      programs: renderer.info.programs.length,
      textures: renderer.info.memory.textures,
      riderPrograms: renderer.properties.get(rider).programs.size,
      riderOldDeleted: !gl.isProgram(riderHandle) && before.riderProgram.program === undefined,
      crateOldDeleted: !gl.isProgram(crateProgramHandle),
      crateTextureDeleted: !gl.isTexture(before.crateHandle) && renderer.properties.get(crateMap).__webglInit === undefined,
      left: pixel(16, 16), right: pixel(48, 16),
      drawWatched: renderer.renderBufferDirect !== nativeDraw,
    };

    // And come back: the crate draws its picture again, the rider its fog program.
    residency.levelChanged();
    secondLevel.removeFromParent();
    enter(firstLevel, true);
    frame(true);
    const back = {
      left: pixel(16, 16), right: pixel(48, 16),
      crateReuploaded: renderer.properties.get(crateMap).__webglInit === true,
    };
    for (let i = 0; i < 6 && residency.diagnostics().pending; i++) frame(false);
    back.diagnostics = residency.diagnostics();
    back.programs = renderer.info.programs.length;
    renderer.dispose();
    return { before, away, back, errors };
  });
  const { before, away, back, errors } = report;
  assert.deepEqual(errors, [], 'no GL error');
  assert.deepEqual(before.left, [0, 255, 0], 'the crate draws its picture');
  assert.deepEqual(before.right, [255, 0, 0]);
  assert.equal(before.programs, 2);
  assert.equal(away.diagnostics.pending, false, 'the sweep ran');
  assert.equal(away.diagnostics.sweeps, 1);
  assert.equal(away.riderPrograms, 1, 'the rider keeps only the program it draws with now');
  assert.equal(away.riderOldDeleted, true, 'its program for the level left behind is deleted on the chip');
  assert.equal(away.crateOldDeleted, true, 'the retired crate material gives up its program');
  assert.equal(away.programs, 1);
  assert.equal(away.crateTextureDeleted, true, 'the shared crate picture leaves the chip');
  assert.equal(away.textures, before.textures - 1);
  assert.deepEqual(away.diagnostics.last && [away.diagnostics.last.programsDeleted, away.diagnostics.last.texturesReleased], [2, 1]);
  assert.deepEqual(away.right, [255, 0, 0], 'the rider still draws');
  assert.equal(away.drawWatched, false, 'nothing is watched after the sweep');
  assert.equal(back.crateReuploaded, true, 'the crate picture uploads again when the level returns');
  assert.deepEqual(back.left, [0, 255, 0], 'with the same pixels');
  assert.deepEqual(back.right, [255, 0, 0]);
  assert.equal(back.diagnostics.sweeps, 2);
  assert.equal(back.programs, 2, 'the fog-free program from the other level is gone again');
  assert.deepEqual(problems, [], 'the console stayed clean');
  console.log(`graphics residency in WebGL: ${JSON.stringify({ before: before.programs, away: away.programs, back: back.programs })} programs; the shared picture left the chip and came back`);
} finally {
  await browser.close();
}

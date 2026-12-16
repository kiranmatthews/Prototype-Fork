// The release of decoded model pictures, in the real game (src/decodedImageRelease.ts):
// every released picture re-uploads the same pixels its first upload gave the
// graphics chip, a graphics reset brings every texture back, and the console
// stays clean.
//
// usage: node tools/test-decoded-image-release-browser.mjs [base URL] [level id]
// CHROME_PATH picks a browser binary; CHROME_ARGS adds launch flags (comma separated).
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.argv[2] || 'http://127.0.0.1:5194/';
const level = process.argv[3] || 'codex-lab';
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
  args: (process.env.CHROME_ARGS || '').split(',').filter(Boolean),
});
const problems = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', error => problems.push(error.message));
  page.on('console', message => {
    // Three reports a texture it could not upload as a warning, not an error.
    if (message.type() === 'error' || /Texture marked for update|image is incomplete|no image data/.test(message.text())) problems.push(message.text());
  });
  await page.goto(`${base}?playtest&level=${level}&lite`, { waitUntil: 'domcontentloaded', timeout: 240000 });
  await page.waitForFunction(() => window.__game && !window.__game.gameFlow.blocksGameplay &&
    !document.body.classList.contains('game-startup-loading'), null, { timeout: 480000 });
  // Uploads happen as textures are first drawn; each replacement then loads on its own.
  await page.waitForFunction(() => {
    const now = window.__game.getDecodedImageDiagnostics();
    const settled = now.released > 0 && now.pending === 0 && now.released === window.__releasedBefore;
    window.__releasedBefore = now.released;
    return settled;
  }, null, { timeout: 240000, polling: 1500 });
  const released = await page.evaluate(() => window.__game.getDecodedImageDiagnostics());
  assert.equal(released.redecoded, 0, 'ordinary play decoded a released picture again');
  assert.equal(released.kept, 0, 'a model picture could not be released');

  // ---- the same pixels from a released picture as from its decoded copy ----
  const compare = remembered => page.evaluate(async remembered => {
    const { renderer, scene } = window.__game, gl = renderer.getContext();
    const bySource = new Map();
    const visit = value => { if (value?.isTexture && !value.isRenderTargetTexture && !bySource.has(value.source)) bySource.set(value.source, value); };
    scene.traverse(object => {
      for (const material of [object.material].flat().filter(Boolean)) {
        Object.values(material).forEach(visit);
        Object.values(material.uniforms ?? {}).forEach(uniform => visit(uniform?.value));
      }
    });
    const framebuffer = gl.createFramebuffer();
    const read = (handle, width, height) => {
      renderer.state.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, handle, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return null;
      const pixels = new Uint8Array(width * height * 4);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      return pixels;
    };
    const digest = async pixels => [...new Uint8Array(await crypto.subtle.digest('SHA-256', pixels))].map(b => b.toString(16).padStart(2, '0')).join('');
    const report = { compared: 0, megapixels: 0, different: [], unread: 0, digests: {}, changed: [] };
    try {
      for (const texture of bySource.values()) {
        const image = texture.image;
        if (!window.__game.standsInForDecodedImage(image)) continue;
        const width = image.naturalWidth, height = image.naturalHeight, key = `${texture.name || 'texture'}#${texture.source.id}`;
        // After a reset a texture returns when it is next drawn. Bring back the
        // ones that are out of view the same way, so every picture is compared.
        if (remembered?.[key] && !renderer.properties.get(texture).__webglTexture) renderer.initTexture(texture);
        const handle = renderer.properties.get(texture).__webglTexture;
        if (!handle) continue; // not drawn yet
        const first = read(handle, width, height);
        if (!first) { report.unread++; continue; }
        report.digests[key] = await digest(first);
        if (remembered) {
          // After a graphics reset: what the chip holds now, against what it held before.
          if (remembered[key] && remembered[key] !== report.digests[key]) report.changed.push(key);
          report.compared++;
          continue;
        }
        // A clone with its own sampling is given its own upload, from the replacement.
        const probe = texture.clone(); probe.anisotropy = texture.anisotropy === 1 ? 2 : 1;
        renderer.initTexture(probe);
        const again = read(renderer.properties.get(probe).__webglTexture, width, height);
        probe.dispose();
        let worst = 0, count = 0;
        for (let i = 0; i < first.length; i++) { const d = Math.abs(first[i] - again[i]); if (d) { count++; if (d > worst) worst = d; } }
        if (count) report.different.push({ key, size: `${width}x${height}`, bytes: count, worst });
        report.compared++; report.megapixels += width * height / 1e6;
      }
    } finally {
      renderer.state.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(framebuffer);
    }
    return report;
  }, remembered);
  const pixels = await compare(null);
  assert.ok(pixels.compared > 0, 'no released picture was found on a drawn texture');
  assert.equal(pixels.unread, 0, 'a released picture\'s texture could not be read back');
  assert.deepEqual(pixels.different, [], 'a released picture uploads different pixels');
  const probed = await page.evaluate(() => window.__game.getDecodedImageDiagnostics().redecoded);
  assert.equal(probed, pixels.compared, 'each probe should have decoded its replacement once');

  // ---- a graphics reset: every texture comes back, from its replacement ----
  await page.evaluate(() => { window.__loseContext = window.__game.renderer.getContext().getExtension('WEBGL_lose_context'); window.__loseContext.loseContext(); });
  await page.waitForFunction(() => window.__game.getGraphicsRecoveryDiagnostics().losses === 1, null, { timeout: 60000 });
  await page.evaluate(() => window.__loseContext.restoreContext());
  await page.waitForFunction(() => window.__game.getGraphicsRecoveryDiagnostics().restores === 1, null, { timeout: 60000 });
  // Textures return as they are next drawn: wait for the re-uploads to stop arriving.
  await page.waitForFunction(() => {
    const now = window.__game.getDecodedImageDiagnostics().redecoded;
    const settled = now > 0 && now === window.__redecodedBefore;
    window.__redecodedBefore = now;
    return settled;
  }, null, { timeout: 240000, polling: 2500 });
  const restored = await compare(pixels.digests);
  assert.equal(restored.compared, pixels.compared, 'a released picture did not come back after the reset');
  assert.equal(restored.unread, 0, 'a restored texture could not be read back');
  assert.deepEqual(restored.changed, [], 'a texture came back from the reset with different pixels');
  const after = await page.evaluate(() => window.__game.getDecodedImageDiagnostics());
  assert.equal(after.released, released.released, 'the reset must not release or lose anything');
  assert.deepEqual(problems, []);
  console.log(`PASS ${level}: ${released.released} decoded pictures released (${(released.releasedBytes / 2 ** 20).toFixed(0)} MiB); ` +
    `${pixels.compared} re-uploaded pixel for pixel (${pixels.megapixels.toFixed(0)} megapixels); ` +
    `all ${restored.compared} identical after a graphics reset; console clean`);
} catch (error) {
  if (problems.length) console.error('Page problems:', problems.slice(0, 12));
  throw error;
} finally {
  await browser.close();
}

// Run against the Vite dev server. Only this comparison loads the V5 sheets.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: process.env.SOFTWARE_GL ? ['--enable-unsafe-swiftshader'] : [],
});

try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  const url = new URL('measure-flow.html', process.argv[2] || 'http://127.0.0.1:5173/').href;
  await page.route(url, route => route.fulfill({
    contentType: 'text/html', body: '<!doctype html><link rel="icon" href="data:,">',
  }));
  await page.goto(url);
  const results = await page.evaluate(async () => {
    const THREE = await import('/@id/three');
    const { SpriteFire } = await import('/src/spriteFire.ts');
    const { ProceduralFire } = await import('/src/fire-lab/procedural-fire.ts');
    const { EXHIBITS } = await import('/src/fire-lab/exhibits.ts');
    const base = '/fire-sprites/v5/';
    const cycles = await (await fetch(base + 'cycles.json')).json();
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    const gl = renderer.getContext();
    const rows = [];
    // The outline can change at the right rate even if nothing rises.
    // Find the upward shift that best aligns the changing part of the light
    // between frames. Subtract the time average at each site so a stationary
    // bright foot cannot dominate the correlation.
    function track(frames, width, scale, fps) {
      const mean = new Float64Array(frames[0].length);
      for (const frame of frames) for (let i = 0; i < mean.length; i++) mean[i] += frame[i] / frames.length;
      for (const frame of frames) for (let i = 0; i < mean.length; i++) frame[i] -= mean[i];
      const start = (32 + Math.round(.15 * scale)) * width;
      const end = (32 + Math.round(.55 * scale)) * width;
      const range = Math.floor(2.5 * scale / fps);
      const corr = [];
      for (let shift = -range; shift <= range; shift++) {
        let aa = 0, ab = 0, bb = 0;
        for (let t = 1; t < frames.length; t++) {
          const prev = frames[t - 1], next = frames[t];
          for (let j = start; j < end; j++) {
            const a = prev[j], b = next[j + shift * width];
            aa += a * a;
            ab += a * b;
            bb += b * b;
          }
        }
        corr.push(ab / Math.sqrt(aa * bb));
      }
      // Interpolate the peak between neighbouring pixel offsets.
      const coherence = Math.max(...corr), k = corr.indexOf(coherence);
      const offset = k > 0 && k < 2 * range
        ? .5 * (corr[k + 1] - corr[k - 1]) / (2 * coherence - corr[k + 1] - corr[k - 1]) : 0;
      return { rise: (k + offset - range) * fps / scale, coherence };
    }
    for (const index of [0, 2, 1]) {
      const spec = EXHIBITS[index], cycle = cycles[spec.family];
      const basin = spec.family === 'basin', broad = spec.family === 'broad';
      const length = basin ? 4.5 : 3.7;
      const textures = await Promise.all(cycle.pages.map(async ({ file }) => {
        const texture = await new THREE.TextureLoader().loadAsync(base + file);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.generateMipmaps = false;
        texture.minFilter = texture.magFilter = THREE.LinearFilter;
        return texture;
      }));
      // Put the fuel at row 32. One burner length spans 256 pixels at z=0.
      const w = basin ? 320 : 192, h = 288, scale = 256;
      renderer.setSize(w, h);
      const pixels = new Uint8Array(w * h * 4);
      const camera = new THREE.PerspectiveCamera(2 * Math.atan(h / (14 * scale)) * 180 / Math.PI, w / h, .025, 140);
      for (const archive of [true, false]) {
        const scene = new THREE.Scene();
        // Isolate one broad inlet and give it the torch's spectrum. This
        // compares the burners without the altar's yellow tint or overlap.
        const single = broad ? { ...spec, arrangement: 'torch', hue: 0 } : spec;
        const fire = archive ? new SpriteFire({ ...cycle, textures }, single) : new ProceduralFire(spec.arrangement, index + 1);
        let baseY = fire.children[0].position.y;
        if (broad && !archive) {
          const centre = fire.children.find(child => child.isInstancedMesh && child.position.x === 0);
          for (const child of fire.children) child.visible = child === centre;
          centre.position.set(0, 0, 0);
          centre.scale.multiplyScalar(length / centre.scale.y);
          const torch = new ProceduralFire('torch', 1);
          fire.uniforms.inks.value = torch.uniforms.inks.value;
          fire.uniforms.grade.value.copy(torch.uniforms.grade.value);
          torch.dispose();
          baseY = 0;
        }
        scene.add(fire);
        camera.position.set(0, (h / 2 - 32) * length / scale + baseY, 7 * length);
        camera.updateMatrixWorld();
        const draw = () => {
          renderer.render(scene, camera);
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        };
        // One complete archived cycle. Give the non-looping simulation at
        // least four seconds to sample successive independent releases.
        const frames = archive ? cycle.frameCount : Math.max(cycle.frameCount, cycle.fps * 4);
        const heights = [], hotCounts = [], light = [], last = new Uint8Array(w * h);
        const shades = new Uint32Array(256);
        let area = 0, hot = 0, core = 0, union = 0, changes = 0;
        for (let i = 0; i < frames; i++) {
          // Sample inside each frame. At the exact boundary, floor(t * fps)
          // in the atlas vertex shader can round down to the previous frame.
          fire.update((i + .5) / cycle.fps, camera);
          draw();
          // Pool four columns horizontally, retaining every vertical sample.
          const frame = new Float32Array(w * h / 4);
          light.push(frame);
          const before = hot;
          let top = 0;
          for (let y = 0; y < h; y++) {
            let count = 0;
            for (let j = y * w; j < (y + 1) * w; j++) {
              frame[j >> 2] += .4 * pixels[4 * j] + .6 * pixels[4 * j + 1];
              const on = Number(pixels[4 * j] > 115);
              if (on) {
                count++;
                const green = pixels[4 * j + 1];
                shades[green]++;
                hot += Number(green > 148);
                core += Number(green > 218);
              }
              if (i) {
                union += on | last[j];
                changes += on ^ last[j];
              }
              last[j] = on;
            }
            area += count;
            if (count >= 4) top = y;
          }
          heights.push((top + 1 - 32) / scale);
          hotCounts.push(hot - before);
        }
        // Separate slow swells in the bright zone from rapid flicker. A fire
        // can have the right average colour but breathe in and out too much.
        const mean = hot / frames;
        const variance = hotCounts.reduce((sum, n) => sum + (n - mean) ** 2, 0) / frames;
        const steps = hotCounts.slice(1).reduce((sum, n, i) => sum + (n - hotCounts[i]) ** 2, 0);
        heights.sort((a, b) => a - b);
        rows.push({
          fire: broad ? 'broad' : spec.arrangement, source: archive ? 'V5' : 'live', fps: cycle.fps, frames,
          area: area / frames / scale ** 2, height: heights[Math.floor(frames / 2)],
          hot: hot / area, core: core / area, peakShade: Math.max(...shades) / area, turnover: changes / union,
          variation: Math.sqrt(variance) / mean, flicker: Math.sqrt(steps / (frames - 1)) / mean,
          ...track(light, w / 4, scale, cycle.fps),
        });
        if (!archive) {
          // A colour change must never carve holes in the plume. Turn off
          // the gas emission at the same instant and read the actual alpha.
          const lit = pixels.slice();
          const grade = fire.uniforms.grade.value, brightness = grade.y;
          grade.y = 0;
          draw();
          grade.y = brightness;
          if (!lit.some((v, i) => i % 4 === 3 && v > 0 && v < 255)) throw Error('Missing partial coverage');
          if (!lit.some((v, i) => i % 4 === 0 && v > 115 && !pixels[i])) throw Error('Gas did not dim');
          if (lit.some((v, i) => i % 4 === 3 && v !== pixels[i])) throw Error(spec.name + ' shading changed coverage');
          // A solid wall through the volume must leave some gas in front.
          const wall = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshBasicMaterial({ color: 0 }));
          scene.add(wall);
          const [back, middle, front] = [-length, 0, length].map(z => {
            wall.position.z = z;
            draw();
            return pixels.reduce((sum, value, i) => i % 4 ? sum : sum + value, 0);
          });
          if (!(front === 0 && middle > 0 && middle < back)) throw Error(spec.name + ' failed solid occlusion');
          wall.geometry.dispose();
          wall.material.dispose();
        }
        fire.dispose();
      }
      textures.forEach(texture => texture.dispose());
    }
    // A slow move past the hearth used to make the cracks in its surface
    // flicker. With the logs removed the entire top is visible, so the glow
    // should cover the same pixels with and without the underlying depth.
    const { FireCourtyard } = await import('/src/fire-lab/courtyard.ts');
    const { coalGlow } = await import('/src/fire-lab/coal-glow.ts');
    const court = new FireCourtyard({ drawSolids: false, includeLights: false });
    const bed = court.coalBeds.embers, fire = new ProceduralFire('embers', 8);
    const overlay = coalGlow(bed, fire.coals, fire.lengthScale, EXHIBITS.find(e => e.arrangement === 'embers').hue);
    const scene = new THREE.Scene();
    scene.add(bed, new THREE.AmbientLight(0xffffff, .4));
    const camera = new THREE.PerspectiveCamera(44, 16 / 9, .1, 400);
    renderer.setSize(1280, 720);
    const pixels = new Uint8Array(1280 * 720 * 4), reference = pixels.slice();
    const drawHearth = (target, depthTest) => {
      overlay.depthTest = depthTest;
      renderer.render(scene, camera);
      gl.readPixels(0, 0, 1280, 720, gl.RGBA, gl.UNSIGNED_BYTE, target);
    };
    for (const frame of [0, 6, 14]) {
      const t = frame / 79;
      camera.position.set(5.58 + .5 * t, 1.92 - .13 * t, 2.1 - .44 * t);
      camera.lookAt(8.71, 1.22, 4.77);
      fire.update(.61 + frame / 30);
      drawHearth(pixels, true);
      drawHearth(reference, false);
      if (!reference.some((v, i) => i % 4 === 0 && v > 90)) throw Error('Hearth glow missing');
      if (pixels.some((v, i) => Math.abs(v - reference[i]) > 2)) throw Error('Hearth depth mismatch at frame ' + frame);
    }
    overlay.dispose();
    fire.dispose();
    court.dispose();
    if (gl.getError() !== gl.NO_ERROR) throw Error('WebGL failure');
    renderer.dispose();
    return rows;
  });
  assert.deepEqual(errors, []);
  console.table(results.map(row => Object.fromEntries(Object.entries(row).map(([key, value]) =>
    [key, typeof value === 'number' ? Number(value.toFixed(4)) : value]))));
  for (const row of results) {
    assert.ok(row.area > 0 && row.hot > 0 && row.turnover > 0 && row.turnover < 1, row.fire);
    assert.ok(row.variation > 0 && row.flicker > 0, row.fire + ' emission changes with time');
    assert.ok(row.rise > 0 && row.coherence > 0, row.fire + ' visible upward motion');
    if (row.source === 'live') {
      const ref = results.find(item => item.fire === row.fire && item.source === 'V5');
      assert.ok(Math.abs(row.area / ref.area - 1) < .08, row.fire + ' visible area');
      assert.ok(Math.abs(row.height / ref.height - 1) < .10, row.fire + ' typical height');
      assert.ok(Math.abs(row.turnover - ref.turnover) < .03, row.fire + ' contour motion');
      // The motion reference is V5. For the shading reference use the
      // first procedural pass (b904b63e3) at these same sample times.
      const [hot, core] = row.fire === 'bonfire' ? [.339, .094] : [.316, .112];
      assert.ok(Math.abs(row.hot - hot) < .03, row.fire + ' hot fraction');
      assert.ok(Math.abs(row.core - core) < .025, row.fire + ' luminous core');
      assert.ok(row.peakShade < .05, row.fire + ' continuous shading');
    }
  }
} finally {
  await browser.close();
}

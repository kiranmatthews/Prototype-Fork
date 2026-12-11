// Run with Vite serving the project root. Uses the browser's actual codecs,
// audio clock and render graph. No scene, camera or drawing is mocked in the game.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.argv[2] || 'http://127.0.0.1:5173/';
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
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().startsWith('sfx: failed')) errors.push(m.text());
  });
  await page.route('**/__foley_test', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<link rel="icon" href="data:,">' }),
  );
  await page.goto(new URL('__foley_test', base).href);
  const report = await page.evaluate(async () => {
    const { sfx, PlayerSound, manifest } = await import('/tools/player-foley/harness.mjs');
    function check(test, id) {
      if (!test) throw Error(id);
    }
    await sfx.prepare();
    sfx.unlock();
    const ctx = sfx.ctx;
    check(ctx.state === 'running', 'audio locked');
    let shots = 0,
      loops = 0,
      peak = 0,
      decodedBytes = 0,
      worstSeam = 0;
    const seen = new Set();
    for (const [bank, entries] of Object.entries(manifest)) {
      const buffer = sfx.buffers.get('player/' + bank);
      check(buffer, 'cannot decode ' + bank);
      const pcm = buffer.getChannelData(0),
        rate = buffer.sampleRate;
      decodedBytes += pcm.byteLength;
      let end = 0;
      for (const [cue, [time, length, loop]] of Object.entries(entries)) {
        const start = Math.round(time * rate),
          stop = Math.round((time + length) * rate);
        check(!seen.has(cue) && start >= end && stop <= pcm.length, 'unexpected region ' + cue);
        seen.add(cue);
        end = stop;
        let energy = 0,
          delta = 0,
          attack = 0;
        for (let j = start; j < stop; j++) {
          const x = pcm[j];
          peak = Math.max(peak, Math.abs(x));
          energy += x * x;
          delta += (x - pcm[j - 1]) ** 2;
          if (j < start + 0.025 * rate) attack = Math.max(attack, Math.abs(x));
        }
        check(energy / (stop - start) > 1e-5 && peak < 1, 'empty, invalid or clipped ' + cue);
        if (loop) {
          const seam = Math.abs(pcm[start] - pcm[stop - 1]) / Math.sqrt(delta / (stop - start));
          check(seam < 6, 'loop discontinuity ' + cue);
          worstSeam = Math.max(worstSeam, seam);
          loops++;
        } else {
          if (/\.(walk|run|palm)/.test(cue)) check(attack > 0.04, 'late contact ' + cue);
          shots++;
        }
      }
    }
    const mix = new PlayerSound();
    const frame = {
      material: 'wood',
      speed: 18,
      roll: true,
      braking: false,
      grind: null,
      scrape: false,
      wall: null,
      swim: false,
      wind: 0,
      kite: false,
      mud: 0,
    };
    mix.mix(frame);
    check(sfx.loops.has('skate'), 'no wheel channel');
    const first = sfx.loops.get('skate').src;
    for (let i = 0; i < 100; i++)
      mix.mix({ ...frame, material: i % 2 === 1 ? null : 'wood', speed: i * 0.1 + 2 });
    check(sfx.loops.get('skate').src === first, 'wheel loop restarted');
    mix.mix({ ...frame, material: 'ice' });
    check(sfx.tails.size === 1 && sfx.loops.get('skate').src !== first, 'missing material crossfade');
    await new Promise((r) => setTimeout(r, 140));
    check(!sfx.tails.size, 'crossfade leaked');
    sfx.setVolumes({ sfxVolume: 0, musicVolume: 1 });
    check(
      sfx.loops.get('skate').name === 'ice.roll' && sfx.sfxBus.gain.value === 0,
      'mute changed playback state',
    );
    for (const cue of Object.keys(manifest.actions).slice(0, 36)) sfx.play(cue, 0.1);
    check(sfx.attacks.size === 16, 'missing polyphony limit');
    mix.reaction(true);
    const voice = sfx.reaction;
    mix.reaction(false);
    check(voice && sfx.reaction === voice && sfx.attacks.size === 16, 'reaction was stolen');
    mix.mix({ ...frame, roll: false, grind: 'rope', wall: 'stone', scrape: true, material: 'sand' });
    check(sfx.loops.get('grind')?.name === 'ropeSlide', 'wrong rope');
    check(sfx.loops.get('wallride')?.name === 'stone.roll', 'wrong wall');
    check(sfx.loops.get('body-drag')?.name === 'sand.scrape', 'wrong body contact');
    for (let i = 0; i < 40; i++) mix.mix({ ...frame, material: i % 2 ? 'grass' : 'water' });
    check(sfx.tails.size <= 6 && sfx.loops.size === 1, 'unbounded surface switches');
    sfx.stopLoops();
    check(!sfx.loops.size && !sfx.tails.size, 'teardown');
    await new Promise((r) => setTimeout(r, 1500));
    check(!sfx.attacks.size && !sfx.reaction, 'one-shot leak');

    // Re-decode at the other common hardware rate. Exercise every actual
    // source region for three periods and compare periods two and three.
    const rates = [44100, 48000];
    let repeatError = 0, repeats = 0;
    for (const [bank, entries] of Object.entries(manifest)) {
      const regions = Object.entries(entries).filter(([, [, , loop]]) => loop);
      if (!regions.length) continue;
      const bytes = await (await fetch('/sfx/player/' + bank + '.flac')).arrayBuffer();
      for (const rate of rates) {
        const decoder = new OfflineAudioContext(1, 1, rate);
        const buffer = await decoder.decodeAudioData(bytes.slice(0));
        for (const [cue, [start, duration]] of regions) {
          sfx.setLoop('audit', cue, true, 0.5, 1);
          const live = sfx.loops.get('audit').src;
          check(live.loopStart === start && live.loopEnd === start + duration, 'wrong region ' + cue);
          check(live.buffer === sfx.buffers.get('player/' + bank), 'wrong bank ' + cue);
          sfx.stopLoops();
          const period = Math.round(duration * rate);
          const offline = new OfflineAudioContext(1, period * 3, rate);
          const node = offline.createBufferSource();
          node.buffer = buffer;
          node.loop = true;
          node.loopStart = live.loopStart;
          node.loopEnd = live.loopEnd;
          node.connect(offline.destination);
          node.start(0, start);
          const rendered = (await offline.startRendering()).getChannelData(0);
          let power = 0, error = 0;
          for (let i = period; i < 2 * period; i++) {
            power += rendered[i] ** 2;
            error += (rendered[i] - rendered[i + period]) ** 2;
          }
          check(power > 1 && error / power < 0.005, 'failed repeated loop ' + cue + ' at ' + rate);
          repeatError = Math.max(repeatError, error / power);
          repeats++;
        }
      }
    }
    check(repeats === loops * rates.length, 'missing loop tests');
    return { shots, loops, peak, worstSeam, decodedBytes, repeats, repeatError };
  });
  console.log(report);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}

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
    const { sfx, FILES, MATERIALS, soundRoutes, resolveSound, attackOffset } = await import('/tools/player-foley/harness.mjs');
    function check(test, id) { if (!test) throw Error(id); }
    await sfx.prepare(Object.keys(FILES));
    sfx.unlock();
    const ctx = sfx.ctx;
    check(ctx.state === 'running', 'audio locked');
    for (const id of Object.keys(FILES)) {
      const buf = sfx.buffers.get(id);
      check(buf && buf.length > 0 && buf.getChannelData(0).some(v => Math.abs(v) > .001), 'empty or missing ' + id);
    }
    check(![...sfx.buffers.keys()].some(id => id.startsWith('player/')), 'replacement bank');
    for (const [id, target] of soundRoutes) {
      check(resolveSound(id) === target && (target === null || sfx.buffers.has(target)), 'unresolved ' + id);
    }
    const trace = [];
    sfx.onSound = e => trace.push(e);
    const onset = {};
    for (const [index, id] of ['footstep1','footstep2','footstep3'].entries()) {
      const buf = sfx.buffers.get(id), pcm = buf.getChannelData(0);
      const peak = pcm.reduce((p, s) => Math.max(p, Math.abs(s)), 0);
      const frame = pcm.findIndex(x => Math.abs(x) >= .1 * peak);
      const ms = 1000 * (frame / buf.sampleRate - (attackOffset[id] ?? 0));
      check(ms >= 0 && ms < 3, id + ' attack at ' + ms);
      onset[id] = ms.toFixed(2);
      const stop = sfx.play('grass.run' + index, .5, 1, 0);
      check(stop && trace.at(-1).sound === id, 'wrong take');
      stop();
    }
    sfx.play('wood.impact');
    check(trace.at(-1).status === 'planned' && !trace.at(-1).sound, 'new layer leaked');
    for (const id of ['crateBreak1', 'crateBreak2', 'yelp1', 'death', 'bridgeStepLeft', 'bridgeStepRight', 'bridgeLand']) {
      const stop = sfx.play(id);
      check(stop && trace.at(-1).sound === (id === 'yelp1' ? 'takeDamage' : id), 'wrong recording ' + id);
      stop();
    }
    sfx.waterPlop();
    sfx.countdownBeep();
    check(trace.slice(-2).map(e => e.sound).join() === 'waterPlop,countdownBeep', 'missing procedural event');
    const rendered = [];
    for (const [channel, suffix, id] of [
      ['skate','roll','skateLoop'], ['grind','scrape','grindLoop'], ['wallride','roll','wallrideLoop'],
    ]) {
      let node;
      for (const material of MATERIALS) {
        sfx.setLoop(channel, material + '.' + suffix, true, .3, 1);
        const live = sfx.loops.get(channel)?.src;
        check(live && live.loop && live.buffer === sfx.buffers.get(id), 'wrong loop ' + channel);
        check(!node || node === live, 'restarted ' + channel + ' at ' + material);
        node = live;
      }
      check(node.loopStart === 0 && node.loopEnd * node.buffer.sampleRate === node.buffer.length-1, 'loop end');
      // Render multiple turns at both common device rates. Compare with the
      // decoded file frame by frame, catching static, frozen tails and wraps.
      const bytes = await (await fetch('/sfx/' + FILES[id])).arrayBuffer();
      for (const rate of [44100, 48000]) {
        const decoder = new OfflineAudioContext(1, 1, rate);
        const buf = await decoder.decodeAudioData(bytes.slice(0));
        const period = buf.length-1;
        const offline = new OfflineAudioContext(buf.numberOfChannels, period*3, rate);
        const src = offline.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        src.loopStart = node.loopStart;
        src.loopEnd = period / rate;
        src.connect(offline.destination);
        src.start();
        const result = await offline.startRendering();
        for (let ch = 0; ch < buf.numberOfChannels; ch++) {
          const input = buf.getChannelData(ch), out = result.getChannelData(ch);
          let worst = 0;
          for (let i = 0; i < out.length; i++) worst = Math.max(worst, Math.abs(out[i] - input[i % period]));
          check(worst < .0001, id + ' playback deviated at ' + rate + ' by ' + worst);
        }
        rendered.push(id + '@' + rate);
      }
    }
    sfx.stopLoops();
    check(!sfx.loops.size && !sfx.tails.size, 'pause leaked loops');
    return { decoded: sfx.buffers.size, aliases: soundRoutes.size, onset, rendered };
  });
  assert.deepEqual(errors, []);
  console.log('PASS', report);
} finally {
  await browser.close();
}

import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

// Run against the Vite dev server. The PNG has inked sides for the flying
// pieces, so only the assembled canvas can tell us if a join is correct.
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(new URL('boss-hud/gauge.png', process.argv[2] || 'http://127.0.0.1:5173/').href);
  await page.evaluate(async () => {
    const { BossMeter } = await import('/src/boss/meter.ts');
    const { paintMeter, portraitWidth } = await import('/src/boss/meterArt.ts');
    const gauge = document.images[0];
    await gauge.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 1800;
    canvas.height = 216;
    const c = canvas.getContext('2d', { willReadFrequently: true });
    c.drawImage(gauge, 0, 0);
    const sample = () => {
      const { data } = c.getImageData(0, 0, canvas.width, canvas.height);
      return (x, y, channel = 0) => data[(y * canvas.width + x) * 4 + channel];
    };
    const source = sample();
    const casts = [{ id: 'petra', glasses: () => true }, { id: 'luke' }, { id: 'hank' },
      { id: 'utu', hurt: { l: 0, r: 0, b: 0 }, struck: () => false }, { id: 'tide' }];
    for (const cast of casts) {
      const luke = cast.id === 'luke', parts = luke ? 3 : cast.id === 'tide' ? 5 : 1, max = luke ? 9 : 10;
      const meter = new BossMeter({ cast, gauge: gauge.cloneNode(), restart: 0 }, max, max);
      await meter.plate.gauge.decode();
      const hits = Array.from({ length: max }, (_, i) => max - i);
      for (let n = parts - 1; n > 0; n--) hits.push(n / parts);
      for (const hp of [...hits, 0, max]) {
        meter.update(hp, 1);
        c.clearRect(0, 0, canvas.width, canvas.height);
        // Align the painted strip to the source pixels, without a portrait.
        const left = portraitWidth(meter);
        c.save();
        c.translate(-left, 43);
        paintMeter(c, meter, left + 180 * max, false);
        c.restore();
        const pixel = sample(), end = Math.ceil(hp) * 180;
        const check = (ok, what, x) => {
          if (!ok) throw Error(`${cast.id} at ${hp} HP, x=${x} — ${what}`);
        };
        if (end) check(pixel(end - 1, 108) < 80 && pixel(end - 1, 108, 3) > 240, 'exposed ink edge', end);
        if (end < canvas.width) check(pixel(end, 108, 3) === 0, 'clear past the end', end);
        for (let x = 180; x < end; x += 180) {
          check(pixel(x, 8, 3) < 10 && pixel(x, 206, 3) < 10, 'transparent notches', x);
          for (let y = 70; y <= 145; y++) for (let k = 0; k < 4; k++) {
            check(Math.abs(pixel(x, y, k) - source(90, y, k)) <= 2, 'continuous gradient', x);
            check(Math.abs(pixel(x - 90, y, k) - source((x - 90) % 900, y, k)) <= 2, 'original colour', x - 90);
          }
        }
        if (parts > 1 && end === 180) {
          const wide = 180 / parts, cuts = Array.from({ length: parts - 1 }, (_, i) => (i + 1) * wide);
          for (const x of cuts) check(pixel(x, 8, 3) < 10 && pixel(x, 206, 3) < 10, 'small notches', x);
          for (const x of [wide / 2, ...cuts.flatMap(x => [x - 1, x, x + wide / 2])]) {
            check(x < Math.round(hp * 180) ? pixel(x, 108) > 200 : pixel(x, 108) < 130, 'what is left of the last panel', x);
          }
        }
      }
    }
  });
  assert.deepEqual(errors, []);
  console.log('PASS boss gauge colours, open joins, final volley and restored edges');
} finally {
  await browser.close();
}

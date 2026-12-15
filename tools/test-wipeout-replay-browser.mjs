// A take that contains a wipeout must retrace its live run on every fixed step
// in a real browser.
//
// A wipeout's rag doll starts from the rider's drawn pose and the spin measured
// on it, so playback follows a wipeout only if it draws him exactly as the live
// run did from the take's first step on. Two things used to stop that, and
// playback left the live run on the step after the falling body first touched
// the ground: the course reveal after a load posed him on the render clock
// before the take's first step, and playback skipped it; and his pose filters,
// clip clocks and the measurements taken on his pose carried over from whatever
// he had been doing before the load. See Recorder.notePose and
// Player.resetPresentationForTake.
//
// Pages run on a virtual frame clock: every animation frame advances
// performance.now() by an amount this test chooses, so the live run and each
// playback draw at different, reproducible cadences (several fixed steps per
// frame, none, interpolation in between). Key presses are real keydown/keyup
// events dispatched in the page at chosen fixed steps.
//
// Page A boots Flats & Pipes, plays a run that ends in the middle of a wipeout
// (the rag doll still live) and loads the course again as a menu does, through
// the loading transition and the course reveal. The take that load starts
// mounts the board, ollies, then grabs too late: the rider bails in the air and
// the body lands and slides. It is played back in page A at other cadences,
// then in a fresh page B that has idled a different number of steps. Position,
// state, speed, fall speed, bail and ground contact must equal the live run's
// on every fixed step.
//
//   node tools/test-wipeout-replay-browser.mjs [base-url]
//
// Without a URL a Vite dev server is started for the run. Environment:
// PLAYWRIGHT_MODULE / PLAYWRIGHT_CHANNEL choose the browser, WIPEOUT_REPLAY_SIZE
// the viewport (default 1280x720), WIPEOUT_REPLAY_LIVE the live frame rate
// (default 20), WIPEOUT_REPLAY_CADENCES page A's playback cadences (default
// "jitter": 4-50 ms frames from a fixed seed; numbers are frame rates) and
// WIPEOUT_REPLAY_FRESH page B's (default 60).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const [width, height] = (process.env.WIPEOUT_REPLAY_SIZE || '1280x720').split('x').map(Number);
const liveCadence = process.env.WIPEOUT_REPLAY_LIVE || '20';
const playbackCadences = (process.env.WIPEOUT_REPLAY_CADENCES || 'jitter').split(',').filter(Boolean);
const freshCadence = process.env.WIPEOUT_REPLAY_FRESH || '60';
const timeout = 1_800_000;

let server = null;
let base = process.argv.slice(2).find((value) => /^https?:/.test(value));
if (!base) {
  server = await createServer({ logLevel: 'silent', server: { host: '127.0.0.1', port: 5390 } });
  await server.listen();
  base = server.resolvedUrls.local[0];
}

// Installed before any page script: requestAnimationFrame and performance.now
// follow a frame clock whose step `__vclock.dtMs(frame)` the test sets.
// Hooks run at the start of a frame, before the game's frame callback.
// Loading screens and level transitions step nothing, so they are drawn in
// 100 ms frames (the game's largest frame step) to keep the test short.
const virtualFrameClock = () => {
  const nativeFrame = window.requestAnimationFrame.bind(window);
  let now = 0, nextId = 1, scheduled = false, pending = new Map();
  const clock = window.__vclock = {
    frame: 0, hooks: [],
    dtMs: () => (window.__game?.gameFlow?.blocksGameplay === false ? 1000 / 60 : 100),
  };
  performance.now = () => now;
  const tick = () => {
    scheduled = false;
    now += clock.dtMs(clock.frame);
    clock.frame++;
    const callbacks = pending;
    pending = new Map();
    for (const hook of clock.hooks.slice()) hook();
    for (const callback of callbacks.values()) {
      try { callback(now); } catch (error) { setTimeout(() => { throw error; }); }
    }
    if (pending.size && !scheduled) { scheduled = true; nativeFrame(tick); }
  };
  window.requestAnimationFrame = (callback) => {
    const id = nextId++;
    pending.set(id, callback);
    if (!scheduled) { scheduled = true; nativeFrame(tick); }
    return id;
  };
  window.cancelAnimationFrame = (id) => { pending.delete(id); };
};

// In the page: a log of every fixed step, the frame cadence, key presses and a
// scripted run (each entry waits for `when`, if any, then `after` more fixed
// steps, then presses and releases keys; checked once a frame, before input is
// polled).
const pageHarness = () => {
  const game = window.__game, player = game.player, step = player.step;
  window.__wipeoutLog = [];
  window.__wipeoutLogging = false;
  player.step = function (...args) {
    const result = step.apply(this, args);
    if (window.__wipeoutLogging) window.__wipeoutLog.push([this.pos.x, this.pos.y, this.pos.z, this.state,
      this.speed, this.vVel, this.isBailing, this.grounded]);
    return result;
  };
  window.__wipeoutCadence = (cadence) => {
    let frame;
    if (cadence === 'jitter') {
      let seed = 12345;
      frame = () => {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        return 4 + (seed / 4294967296) * 46;
      };
    } else {
      const hz = Number(cadence);
      if (!(hz > 0)) throw new Error(`bad cadence ${cadence}`);
      frame = () => 1000 / hz;
    }
    window.__vclock.dtMs = () => (game.gameFlow.blocksGameplay ? 100 : frame());
  };
  // Idle this many fixed steps, then run `then` inside the frame that reaches them.
  window.__wipeoutAfterSteps = (steps, then) => new Promise((resolve) => {
    const target = game.frameStats.totalFixedSteps + steps;
    const hook = () => {
      if (game.frameStats.totalFixedSteps < target) return;
      window.__vclock.hooks.splice(window.__vclock.hooks.indexOf(hook), 1);
      then();
      resolve();
    };
    window.__vclock.hooks.push(hook);
  });
  // From the page body, as a real key press is, so it bubbles to every listener.
  const keyNames = { Space: ' ', KeyQ: 'q' };
  const key = (type, code) => document.body.dispatchEvent(new KeyboardEvent(type, {
    code, key: keyNames[code] ?? code, bubbles: true, cancelable: true,
  }));
  window.__wipeoutRun = (plan) => new Promise((resolve, reject) => {
    let index = 0, since = 0, met = -1;
    const hook = () => {
      const steps = window.__wipeoutLog.length;
      while (index < plan.length) {
        const entry = plan[index];
        if (met < 0) {
          if (entry.when && !entry.when(player)) {
            if (steps - since > 600) {
              window.__vclock.hooks.splice(window.__vclock.hooks.indexOf(hook), 1);
              reject(new Error(`scripted run stalled at entry ${index} (step ${steps}, ${player.state})`));
            }
            return;
          }
          met = steps;
        }
        if (steps - met < (entry.after ?? 0)) return;
        for (const code of entry.down ?? []) key('keydown', code);
        for (const code of entry.up ?? []) key('keyup', code);
        index++; met = -1; since = steps;
      }
      window.__vclock.hooks.splice(window.__vclock.hooks.indexOf(hook), 1);
      resolve(steps);
    };
    window.__vclock.hooks.push(hook);
  });
};

const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}),
  args: ['--enable-unsafe-swiftshader'],
});
const errors = [];
const playable = (page) => page.waitForFunction(() => {
  const game = window.__game;
  return game?.player?.state === 'ride' && !game.gameFlow.blocksGameplay && game.frameStats.totalFixedSteps > 5;
}, null, { polling: 250 });
async function openPage(tag) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(timeout);
  page.on('pageerror', (error) => errors.push(`${tag}: ${error.message}`));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(`${tag}: ${message.text()}`); });
  await page.addInitScript(() => { Object.defineProperty(navigator, 'getGamepads', { value: () => [] }); });
  await page.addInitScript(virtualFrameClock);
  await page.goto(new URL('?playtest&level=flats', base).href, { waitUntil: 'domcontentloaded' });
  await playable(page);
  await page.evaluate(pageHarness);
  return page;
}
// Plans hold functions, so they travel to the page as source.
const run = (page, plan) => page.evaluate((source) => window.__wipeoutRun((0, eval)(source)), `[${plan.map((entry) =>
  `{${Object.entries(entry).map(([name, value]) =>
    `${name}: ${typeof value === 'function' ? value.toString() : JSON.stringify(value)}`).join(', ')}}`).join(', ')}]`);

try {
  const pageA = await openPage('page A');

  // Before the take: a run that is still in the middle of a wipeout when the
  // course is loaded again, so the load starts from a pose the take never had.
  await pageA.evaluate(() => window.__wipeoutCadence('jitter'));
  await pageA.evaluate(() => window.__wipeoutAfterSteps(13, () => {
    window.__game.switchLevel('flats');
    window.__wipeoutLog.length = 0;
    window.__wipeoutLogging = true;
  }));
  await run(pageA, [
    { after: 20, down: ['ArrowUp', 'Space'] },
    { when: (p) => p.freeSkate, after: 35, up: ['Space'] },
    { when: (p) => p.state === 'air' },
    { when: (p) => p.state === 'ride' && p.grounded, after: 45, down: ['Space'] },
    { after: 9, up: ['Space'] },
    { when: (p) => p.state === 'air', after: 3, down: ['KeyQ'] },
    { when: (p) => p.vVel < -0.5, up: ['KeyQ'] },
    { when: (p) => p.isBailing && p.grounded, after: 12, up: ['ArrowUp'] },
  ]);
  assert.ok(await pageA.evaluate(() => window.__game.player.isBailing), 'the run before the take must end mid-wipeout');

  // LIVE: the course loaded as a menu loads it, through the loading transition
  // and the course reveal; the take starts with the load.
  await pageA.evaluate((cadence) => {
    window.__wipeoutLogging = false;
    window.__wipeoutCadence(cadence);
    const game = window.__game;
    void game.gameFlow.transition(() => {
      game.switchLevel('flats', false, true);
      window.__wipeoutLog.length = 0;
      window.__wipeoutLogging = true;
      game.gameFlow.hide();
    });
  }, liveCadence);
  await run(pageA, [
    { after: 30, down: ['ArrowUp', 'Space'] }, // hold X with a direction: the board goes down
    { when: (p) => p.freeSkate, after: 20, up: ['Space'] }, // letting go pops an ollie
    { when: (p) => p.state === 'air' },
    { when: (p) => p.state === 'ride' && p.grounded, after: 60, down: ['Space'] },
    { after: 8, up: ['Space'] },
    { when: (p) => p.state === 'air', after: 4, down: ['KeyQ'] }, // grab...
    { when: (p) => p.vVel < -1, up: ['KeyQ'] }, // ...let go too late: it is still coming out at touchdown
    { when: (p) => p.isBailing && p.grounded, after: 150, up: ['ArrowUp'] },
    { after: 30 },
  ]);
  const take = await pageA.evaluate(() => { window.__wipeoutLogging = false; return window.__game.exportReplay(); });
  const live = await pageA.evaluate(() => window.__wipeoutLog.slice());
  assert.equal(take.frames, live.length, 'the take must hold one frame per live fixed step');
  const bailStart = live.findIndex((row) => row[6]);
  assert.ok(bailStart > 0, 'the scripted run must wipe out');
  assert.equal(live[bailStart][7], false, 'the wipeout must begin in the air');
  const landing = live.findIndex((row, index) => index > bailStart && row[6] && row[7]);
  assert.ok(landing > bailStart && landing - bailStart < 60, 'the bailing body must land');
  assert.ok(live.length - landing >= 150, 'the take must follow the body on the ground');
  console.log(`live @${liveCadence}: ${live.length} steps after ${take.startPoses?.length ?? 0} reveal poses; ` +
    `bail from step ${bailStart} in the air, grounded from step ${landing}`);

  const same = (a, b) => a === b || (Number.isNaN(a) && Number.isNaN(b));
  async function playBack(page, cadence, idleSteps, label) {
    await page.evaluate(({ take, cadence, idleSteps }) => {
      window.__wipeoutCadence(cadence);
      return window.__wipeoutAfterSteps(idleSteps, () => {
        window.__wipeoutLog = [];
        window.__wipeoutLogging = true;
        window.__game.loadReplay(take);
      });
    }, { take, cadence, idleSteps });
    await page.waitForFunction(() => window.__game.replayer.active, null, { polling: 100 });
    await page.waitForFunction(() => !window.__game.replayer.active, null, { polling: 250 });
    // A finished take switches back to a clean level: keep its own steps only.
    const replay = (await page.evaluate(() => { window.__wipeoutLogging = false; return window.__wipeoutLog.slice(); }))
      .slice(0, take.frames);
    assert.equal(replay.length, take.frames, `${label} @${cadence} must run every recorded step`);
    const first = replay.findIndex((row, index) => row.some((value, k) => !same(value, live[index][k])));
    assert.equal(first, -1, first < 0 ? '' :
      `${label} @${cadence} left the live run on step ${first}:\n  live   ${JSON.stringify(live[first])}\n` +
      `  replay ${JSON.stringify(replay[first])}`);
    console.log(`${label} @${cadence}: all ${replay.length} steps equal the live run`);
  }
  for (const [index, cadence] of playbackCadences.entries()) {
    if (index > 0) await playable(pageA);
    await playBack(pageA, cadence, 5 + index, 'playback in the same page');
  }
  await pageA.close();
  const pageB = await openPage('page B');
  await playBack(pageB, freshCadence, 97, 'playback in a fresh page');

  assert.ok(take.startPoses?.length > 0, 'the take must keep the poses the course reveal drew before its first step');
  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS a take with a wipeout retraces the live run on every fixed step');
} finally {
  await browser.close();
  await server?.close();
}

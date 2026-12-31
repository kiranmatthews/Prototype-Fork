import assert from 'node:assert/strict';
import { withBlockworksRuntime } from './blockworks-runner.mjs';

// Source-level tests and the browser feed the same generators into the game.
// The only placement allowed here is an explicit checkpoint practice start.
export function withGates(run, { bonus = false, checkpoint = 0, trial = false } = {}) {
  return withBlockworksRuntime(async r => {
    const { p, l, TUNING } = r;
    const tuning = JSON.stringify(TUNING);
    r.report = { evidence: [], bonusEntries: 0 };
    if (trial) l.setRunModesEnabled(true);
    if (checkpoint) {
      for (let i = 0; i < checkpoint; i++) assert.ok(p.warpCheckpoint(l, 1));
      p.respawn(l, false);
    }
    const ride = generator => {
      let next = generator.next();
      while (!next.done) {
        const previous = r.report.section;
        r.tick(next.value);
        next = generator.next();
        if (previous !== r.report.section) console.log(r.frame, r.report.stage);
      }
      return next.value;
    };
    await run(r, ride);
    assert.equal(JSON.stringify(TUNING), tuning);
  }, {
    modulePath: bonus ? '/src/levels/ancient-gates-bonus.ts' : '/src/levels/ancient-gates-route.ts',
    levelId: bonus ? 'bonus-jungle-gate' : 'jungle-gate-run',
    source: m => bonus ? m.ANCIENT_GATES_BONUS : m.JUNGLE_GATE_RUN_LEVEL,
    endlessDeaths: true, maxFrames: 40000,
    // Server options provided by a Vite plugin are merged and a null watch
    // option can be discarded. A one-shot ride never needs file watchers.
    vitePlugins: [{
      name: 'gates-test',
      config: () => ({ server: { hmr: false, ws: false } }),
      configResolved(config) { config.server.watch = null; },
    }],
    onTick(row, r) {
      const grip = r.p.ladderGrip;
      if (grip) r.trace.at(-1).hold = {
        net: r.l.ladders.indexOf(grip.ladder), height: grip.height, across: grip.across,
      };
      if (!bonus && r.l.consumeBonusLanding(r.p.pos, {
        enabled: !r.p.ttActive && !r.p.comboRun, grounded: row.grounded,
        jump: row.input.jumpPressed || row.input.jumpReleased, rising: row.verticalSpeed > .2,
      })) r.report.bonusEntries++;
    },
  });
}

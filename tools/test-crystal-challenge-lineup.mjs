import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true } });
try {
  const { HISTORICAL_ATTEMPTS } = await server.ssrLoadModule('/src/levels/crystal-trials/rejects.ts');
  const {
    CRYSTAL_TRIALS, CRYSTAL_TRIALS_LEVEL, REJECTED_CRYSTAL_TRIALS, CRYSTAL_REJECTS_LEVEL,
    REJECTED_STREETS, trialLevel, trialOrigins,
  } = await server.ssrLoadModule('/src/levels/crystal-trials.ts');
  const chosen = ['01-a', '02-a', '03-a', '06-p', '07-p', '08-p',
    '04-p', '16-p', '20-p', '13-p', '05-p', '01-s'];
  assert.deepEqual(CRYSTAL_TRIALS.map(trialLevel), chosen.map(attempt => {
    const source = HISTORICAL_ATTEMPTS.find(t => t.attempt === attempt);
    assert.ok(source, attempt);
    return trialLevel(source);
  }), 'promoted geometry or encounter order changed');
  assert.deepEqual(CRYSTAL_TRIALS.filter(t => t.id === 1).map(t => t.name),
    ['1 / Bounce crate', '1 / Bank, gap and landing']);
  assert.equal(REJECTED_STREETS.length, 25);
  assert.ok(REJECTED_STREETS.every(t => REJECTED_CRYSTAL_TRIALS.includes(t)), 'a former street was lost');
  const all = [...CRYSTAL_TRIALS, ...REJECTED_CRYSTAL_TRIALS];
  const key = t => JSON.stringify([t.id, t.name]);
  const keys = new Set(all.map(key));
  assert.equal(keys.size, all.length, 'the picker repeats a number and title');
  assert.ok(HISTORICAL_ATTEMPTS.every(t => keys.has(key(t))), 'an unselected layout disappeared');
  for (const [course, trials] of [[CRYSTAL_TRIALS_LEVEL, CRYSTAL_TRIALS], [CRYSTAL_REJECTS_LEVEL, REJECTED_CRYSTAL_TRIALS]]) {
    const pickups = course.components.filter(c => c.t === 'crystal');
    assert.equal(pickups.length, trials.length);
    const origins = trialOrigins(trials);
    trials.forEach((trial, index) => {
      const crystal = trial.components.find(c => c.t === 'crystal');
      assert.equal(pickups[index].nm, crystal.nm);
      assert.deepEqual(pickups[index].p, crystal.p.map((v, axis) => v + origins[index][axis]));
    });
    assert.equal(new Set(course.groups.map(g => g.id)).size, course.groups.length, 'overlapping switch groups');
    assert.equal(course.components.filter(c => c.t === 'gate').length, 1);
  }
  console.log(`Passed ${CRYSTAL_TRIALS.length} selected layouts, ${REJECTED_CRYSTAL_TRIALS.length} rejects and all 25 archived streets.`);
} finally {
  await server.close();
}

import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { withBlockworksRuntime } from './blockworks-runner.mjs';

const output = process.env.SKYSTREAM_REVIEW_DIR ?? join(tmpdir(), 'skystream-review');
await mkdir(output, { recursive: true });
await withBlockworksRuntime(async r => {
  const { p, l, THREE, sourceModule: m } = r, results = [], road = l.downhillRoad;
  const api = await r.server.ssrLoadModule('/src/level.ts');
  assert.equal(api.normalizeCustomLevelData(r.source).fallRecoveryDrop, 24);
  for (const invalid of [0, 7, 121, NaN, Infinity, '24'])
    assert.equal(api.normalizeCustomLevelData({ ...r.source, fallRecoveryDrop: invalid }), null);
  for (const freeSkate of [true, [[0, 1, 2]], [[0, 0, 1, 0]], [[0, NaN, 1, 2]]])
    assert.equal(api.normalizeCustomLevelData({ ...r.source, downhill: { ...r.source.downhill, freeSkate } }), null);

  // Ride straight out across a deck, starting on the board at rest. A
  // tumble costs one reserve even on the last court or near a lower road.
  const fall = (name, s, side) => {
    const position = road.place(s, 0, new THREE.Vector3()), h = road.heading(s);
    const heading = new THREE.Vector3(side * Math.cos(h), 0, side * Math.sin(h));
    position.y += .1;
    p.respawn(l, true, false, { position, heading });
    p.endlessDeaths = false;
    p.lives = 1;
    let tumble, fade, death, returned;
    for (let i = 0; i < 600; i++) {
      const row = r.tick(tumble ? {} : { moveX: side, jumpHeld: true });
      assert.ok(!p.downhill?.over, name + ' cannot count as a finish');
      if (!tumble && p.downhill?.fall.active && p.isBailing) tumble = row;
      if (!fade && p.downhill?.fall.lost) fade = row;
      if (!death && p.state === 'dead') death = row;
      if (death && p.state === 'ride' && !p.isBailing && p.grounded) { returned = row; break; }
    }
    assert.ok(tumble && fade && death && returned, name + ' must tumble, fade, die and respawn');
    assert.ok(tumble.frame < fade.frame && fade.frame < death.frame && death.frame < returned.frame);
    assert.ok((returned.frame - tumble.frame) * r.dt < 3, name + ' must return promptly');
    assert.equal(p.totalDeaths, 0, 'Classic spends reserves instead of counting endless deaths');
    assert.equal(p.lives, 0, 'The final attempt is playable at zero reserves');
    assert.ok(p.freeSkate && p.speed > 13 && p.pos.distanceTo(l.currentSpawn) < 1);
    results.push({ name, tumble, fade, death, returned });
  };
  fall('Cloudhead left', 8, -1);
  fall('Cloudhead right', 8, 1);
  fall('Middle sanctuary', 2080, 1);
  fall('Aureole runout', 3998, -1);
  fall('Finish court', road.finish - 13, 1);
  for (let i = 0; i < 660 && p.state !== 'gameover'; i++) r.tick({ moveX: 1 });
  assert.equal(p.state, 'gameover', 'The next fatal fall spends the playable last attempt');

  // A missed gap still uses the early pit check. The real lower decks stay
  // eligible until a shortcut lands; test-skystream-shortcuts rides them.
  p.endlessDeaths = true;
  p.respawn(l, true, false, { position: new THREE.Vector3(164, -413.9, -1994), heading: new THREE.Vector3(0, 0, -1) });
  for (let i = 0; i < 500 && p.state !== 'dead'; i++) r.tick({ moveY: 1 });
  assert.ok(p.state === 'dead' && p.pos.y > -460, 'Missing Last Flight returns before the whole-level kill plane');
  for (const cut of m.SKYSTREAM_SHORTCUTS) {
    const position = new THREE.Vector3(...cut.trail.at(-1));
    assert.ok(l.hasReachableFallLanding(position, -30, 32, 31, 52), cut.name + ' retains a reachable landing');
  }
  await writeFile(join(output, 'falls.json'), JSON.stringify(results, null, 2) + '\n');
  console.log('PASS Skystream edge tumbles, fade, rolling final attempts, missed gap and lower ribbons');
}, { modulePath: '/src/levels/skystream.ts', source: m => m.SKYSTREAM_LEVEL, levelId: 'skystream', maxFrames: 5000 });

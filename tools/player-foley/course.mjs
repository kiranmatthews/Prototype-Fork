// Run with node tools/player-foley/course.mjs. Use production physics and
// sample the sound mixer, including the dry structures above the wading pool.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Vector3 } from 'three';
import { withBlockworksRuntime } from '../blockworks-runner.mjs';

const banks = JSON.parse(await readFile(new URL('../../src/playerFoley.json', import.meta.url), 'utf8'));
await withBlockworksRuntime(async ({ p, l, tick, server, sourceModule }) => {
  const { SOUND_BAYS, SOUND_CHECK_LEVEL, BAY_LENGTH } = sourceModule;
  const { normalizeCustomLevelData } = await server.ssrLoadModule('/src/level.ts');
  const { contactMaterial } = await server.ssrLoadModule('/src/playerSound.ts');
  const { sfx } = await server.ssrLoadModule('/src/audio.ts');
  const order = SOUND_BAYS.map(bay => bay.material);
  assert.ok(normalizeCustomLevelData(SOUND_CHECK_LEVEL));
  assert.deepEqual([...order].sort(), Object.keys(banks).filter(key => banks[key][key + '.roll']).sort());
  assert.equal(l.checkpoints.length, order.length - 1);
  assert.equal(l.rails.length, order.length * 4); // two copings, grind rail and trip bar

  for (const [i, material] of order.entries()) {
    tick({ warpForwardPressed: i > 0 });
    assert.ok(p.grounded);
    assert.equal(p.soundContact, material);
    assert.equal(!!p.groundHit.slippy, material === 'ice');
    for (const [x, depth, height] of [[4.8, 14, .625], [4.8, 20, 1.25], [-12.5, 18, .47], [12.5, 18, .47]]) {
      const z = -BAY_LENGTH * i - depth;
      const hit = p.queryGround(l, x - p.pos.x, z - p.pos.z, 6);
      assert.ok(hit && Math.abs(hit.y - height) < .02, material + ' support at ' + [x, z]);
      const expected = material === 'water' ? 'concrete' : material;
      assert.equal(contactMaterial(hit, l.wetsFeet(x, hit.y, z)), expected);
      if (depth === 20) {
        const edges = l.surfaceEdgeRails.filter(rail => l.edgeSupport(rail) === hit.mesh);
        assert.equal(edges.length, 2, material + ' pad edges');
        assert.equal(contactMaterial({ mesh: l.edgeSupport(edges[0]) }), expected);
      }
    }
  }

  const start = (x, z = -3) => p.respawn(l, true, false, { position: new Vector3(x, .08, z) });
  start(0, -35);
  tick({ warpForwardPressed: true });
  assert.equal(p.soundContact, 'asphalt');
  tick({ warpBackPressed: true });
  assert.equal(p.soundContact, 'concrete');
  assert.equal(l.currentSpawn.z, l.spawnPos.z);

  const roll = [];
  const original = sfx.setLoop;
  sfx.setLoop = (channel, name, active) => {
    if (channel === 'skate' && active && roll.at(-1) !== name) roll.push(name);
  };
  try {
    for (const jumpHeld of [false, true]) {
      p.respawn(l, true);
      const contacts = [];
      for (let f = 0; f < 4250 && p.state !== 'finished'; f++) {
        tick({ moveY: 1, jumpHeld });
        p.updateMovementAudio(false, false);
        if (p.pos.z > -order.length * BAY_LENGTH) {
          assert.ok(p.grounded && !p.isBailing, 'clear centre at ' + p.pos.z);
          if (contacts.at(-1) !== p.soundContact) contacts.push(p.soundContact);
        }
      }
      assert.deepEqual(contacts, order);
      assert.equal(p.state, 'finished');
      assert.deepEqual(roll, jumpHeld ? [...order, 'concrete'].map(key => key + '.roll') : []);
    }
  } finally {
    sfx.setLoop = original;
  }

  // Climb the ramp onto the pad in each bay. In particular, never let a
  // transition's flat underside steal support from an obstacle above it.
  for (const [i, material] of order.entries()) {
    const z = -BAY_LENGTH * i;
    start(4.8, z - 3);
    let landed = false;
    for (let f = 0; f < 220 && p.pos.z > z - 26; f++) {
      tick({ moveY: 1, jumpHeld: true });
      assert.ok(!p.isBailing, material + ' ramp');
      if (p.grounded && p.pos.y > 1.2 && p.pos.z < z - 17) {
        assert.equal(p.soundContact, material === 'water' ? 'concrete' : material);
        landed = true;
      }
    }
    assert.ok(landed, material + ' pad');
  }

  for (const side of [-1, 1]) {
    p.respawn(l, true, false, { position: new Vector3(0, .08, -32), heading: new Vector3(side, 0, 0) });
    let peak = 0;
    for (let f = 0; f < 210; f++) {
      tick({ moveX: side, jumpHeld: true });
      peak = Math.max(peak, p.pos.y);
    }
    assert.ok(peak > 4.5 && p.grounded && !p.isBailing, 'clean lip air and return');
  }
  start(-4.5);
  for (let f = 0; f < 105; f++) tick({ moveY: 1, jumpHeld: true, grindHeld: f >= 25 });
  assert.equal(p.state, 'grind');
  assert.equal(p.soundContact, 'metal');
  start(-8.2);
  for (let f = 0; f < 160 && !p.isBailing; f++) tick({ moveY: 1, jumpHeld: true });
  assert.ok(p.isBailing);
  start(8.4, -order.indexOf('rubber') * BAY_LENGTH - 3);
  for (let f = 0; f < 147 && !p.trampolineAir; f++) tick({ moveY: 1, jumpHeld: f < 82 });
  assert.ok(p.trampolineAir, 'landing on the rubber net launches the rider');
  start(2, -BAY_LENGTH + 5);
  // The checkpoint box banks on a board impact. A slow walk only bumps it.
  for (let f = 0; f < 110; f++) tick({ moveY: 1, jumpHeld: true });
  assert.equal(l.currentSpawn.z, l.checkpoints[0].spawnPos.z);
  start(22);
  let fell = false;
  for (let f = 0; f < 220; f++) fell = tick().state === 'dead' || fell;
  assert.ok(fell && p.grounded && p.pos.z === l.spawnPos.z);
  console.log('Sound Check passed all surfaces, obstacles, checkpoint skips, falls and both centre runs.');
}, {
  modulePath: '/src/levels/sound-check.ts',
  source: s => s.SOUND_CHECK_LEVEL,
  levelId: 'sound-check',
  optimizeDeps: { noDiscovery: true },
});

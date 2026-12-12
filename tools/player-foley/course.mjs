// Run with node tools/player-foley/course.mjs. Use production physics and
// sample the sound mixer, including the dry structures above the wading pool.
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { withBlockworksRuntime } from '../blockworks-runner.mjs';

await withBlockworksRuntime(async ({ p, l, tick, server, sourceModule }) => {
  const { MATERIALS } = await server.ssrLoadModule('/src/soundRoutes.ts');
  const { SOUND_STOPS, SOUND_BAYS, SOUND_CHECK_LEVEL, BAY_LENGTH } = sourceModule;
  const { normalizeCustomLevelData } = await server.ssrLoadModule('/src/level.ts');
  const { contactMaterial } = await server.ssrLoadModule('/src/playerSound.ts');
  const { sfx } = await server.ssrLoadModule('/src/audio.ts');
  const order = SOUND_BAYS.map(bay => bay.material);
  assert.ok(normalizeCustomLevelData(SOUND_CHECK_LEVEL));
  assert.deepEqual(order, MATERIALS);
  assert.equal(l.checkpoints.length, SOUND_STOPS.length - 1);
  assert.ok(l.rails.length >= order.length * 4); // two copings, grind rail and trip bar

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
      for (let f = 0; f < 9800 && p.state !== 'finished'; f++) {
        tick({ moveY: 1, jumpHeld });
        p.updateMovementAudio(false, false);
        if (p.pos.z > -order.length * BAY_LENGTH) {
          assert.ok(p.grounded && !p.isBailing, 'clear centre at ' + p.pos.z);
          if (contacts.at(-1) !== p.soundContact) contacts.push(p.soundContact);
        }
      }
      assert.deepEqual(contacts, order);
      assert.equal(p.state, 'finished', JSON.stringify([p.pos, p.state, p.isBailing, jumpHeld]));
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
  // Exercise real interactions. A station label or a successful direct
  // audio preview does not prove that the player can actually reach a cue.
  const a = await server.ssrLoadModule('/src/animation/index.ts');
  const { createCharacterAnimationRuntime } = await server.ssrLoadModule('/src/characterAnimationRuntime.ts');
  const { resolveSound } = await server.ssrLoadModule('/src/soundRoutes.ts');
  await p.preparePresentationAssets();
  const rig = a.RigBinding.fromSculptRuntime(p.animationRig.root);
  const runtime = createCharacterAnimationRuntime(p, a.createPlayerStarterAnimationSuite(rig.definition));
  const play = sfx.play, plop = sfx.waterPlop;
  const calls = [];
  sfx.play = name => { calls.push(name); };
  sfx.waterPlop = () => { calls.push('waterPlop'); };
  function take(id, x, frames, { jump, spin, board = false, render = false } = {}) {
    const index = SOUND_STOPS.findIndex(bay => bay.id === id);
    calls.length = 0;
    assert.ok(index >= 0 && p.warpCheckpoint(l, 1, { index, x }));
    assert.equal(l.currentSpawn.x, x);
    assert.ok(!calls.includes('lifeGet'), 'debug navigation sounded like a checkpoint');
    runtime.restart();
    let launched = false;
    const states = new Set();
    for (let f = 0; f < frames; f++) {
      const d = -index * BAY_LENGTH - p.pos.z;
      const launch = !launched && d > jump;
      if (launch) launched = true;
      tick({ moveY: 1, jumpHeld: board || launch, spinHeld: Math.abs(d-spin) < 1.3, grindHeld: id === 'balance' });
      states.add(p.state);
      if (render) {
        const onDeck = p.groundHit?.mesh.userData.bridgeBoard;
        const count = calls.length;
        p.applyRenderInterpolation(1);
        p.updateFootstepAudio();
        p.restoreRenderPose();
        if (onDeck) assert.ok(!calls.slice(count).some(c => /[.](run|walk)/.test(c)), 'doubled bridge step');
      }
    }
    return states;
  }
  function expect(...ids) {
    for (const id of ids) assert.ok(calls.includes(id), 'missing ' + id + ' in ' + JSON.stringify(calls));
  }
  try {
    assert.equal(l.ropeBridges.diagnostics.decks, 1);
    assert.ok(l.ropeBridges.diagnostics.boards > 1);
    take('bridges', -7, 200, { render: true });
    expect('bridgeStepRight','bridgeStepLeft');
    assert.ok(l.ropeBridges.diagnostics.carried > 0);
    take('bridges', -7, 180, { render: true, jump: 8 });
    expect('bridgeLand');
    assert.equal(calls.filter(c => c === 'bridgeLand').length, 1);
    take('bridges', 7, 160, { spin: 11 });
    expect('woosh2');
    assert.ok(p.grounded && p.pos.z < -SOUND_BAYS.length * BAY_LENGTH - 20);
    assert.ok(take('ledge', -7, 155, { jump: 11 }).has('hang'));
    expect('ledgeGrab');
    assert.ok(take('swing', -7, 145, { jump: 11 }).has('rope'));
    expect('ropeCatch', 'ropeGrip');
    assert.ok(take('swing', 9, 136, { jump: 11 }).has('rope'));
    expect('chainCatch', 'chainGrip');
    assert.ok(take('balance', -7, 110, { board: true }).has('grind'));
    expect('railLand');
    for (let n = 0; n < 2; n++) {
      take('boxes', -7, 115, { spin: 12 });
      assert.equal(calls.filter(key => /^crateBreak[12]$/.test(key)).length, 1, 'wood box or reset failed');
    }
    take('impact', -7, 145, { board: true });
    expect('pad');
    assert.ok(calls.some(key => resolveSound(key) === 'takeDamage'));
    take('props', -7, 120, { board: true });
    expect('trashcanCrush', 'trashcanFall');
    take('props', 7, 150, { board: true });
    expect('crateBreak1', 'crateBreak2');
    assert.ok(take('swim', -7, 160).has('swim'));
    expect('splash');
    assert.ok(take('swim', 7, 150).has('dead'));
    expect('waterPlop');
    take('tricks', 7, 146);
    expect('portal');
    take('pickup', 7, 225, { jump: 21.5 });
    assert.ok(l.crystalPickup?.collected, JSON.stringify([p.pos, calls]));
    expect('crystalGet');
    console.log('PASS Sound Check surfaces, both centre runs, stations, original wood, voice, bridge, ledge, chain, rope, water and props.');
  } finally {
    sfx.play = play;
    sfx.waterPlop = plop;
  }
}, {
  modulePath: '/src/levels/sound-check.ts',
  source: s => s.SOUND_CHECK_LEVEL,
  levelId: 'sound-check',
  optimizeDeps: { noDiscovery: true },
});

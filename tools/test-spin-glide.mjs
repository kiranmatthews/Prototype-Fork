// Exercise the current hold-to-glide controls and replay compatibility on a flat floor.
import assert from 'node:assert/strict';
import { withBlockworksRuntime, normalizeGameInput } from './blockworks-runner.mjs';

const arenaFixture = {
  v: 1,
  name: 'Spin glide physics fixture',
  spawn: [0, 0.1, 40],
  killY: -40,
  components: [
    { t: 'platform', p: [0, -0.5, 0], s: [200, 1, 200], nm: 'Flat arena', edgeGrinding: false },
    { t: 'gate', p: [80, 0, -80] },
  ],
};

await withBlockworksRuntime(async ({ p, l, tick, worldDirectionInput, server, THREE }) => {
  const { Recorder, Replayer, isReplayFile } = await server.ssrLoadModule('/src/replay.ts');
  const toward = (x, z, pace = 1) => worldDirectionInput({ x, z }, pace);
  const place = (x, z, y = 0.08) => {
    p.respawn(l, true, false, { position: new THREE.Vector3(x, y, z), heading: new THREE.Vector3(0, 0, -1) });
    for (let i = 0; i < 18; i++) tick({});
    assert.ok(p.grounded && p.state === 'ride', `fixture start not supported at [${x},${y},${z}]`);
  };

  // Compare against the same player's jump, so tuning the movement doesn't
  // require reauthoring a table of distances.
  function flight(spinFrames) {
    place(0, 30);
    const forward = toward(0, -1);
    for (let i = 0; i < 48; i++) tick(forward);
    for (let i = 0; i < 24; i++) tick({ ...forward, jumpHeld: true });
    tick(forward);
    assert.equal(p.state, 'air');
    let held = 0, frames = 0, glided = false;
    while (!p.grounded && frames < 300) {
      const spinHeld = p.vVel <= .2 && held < spinFrames;
      if (spinHeld) held++;
      tick({ ...forward, spinHeld });
      if (p.airSpinGliding) glided = true;
      frames++;
    }
    assert.ok(p.grounded, 'the glide must eventually end');
    return { frames, glided };
  }

  const ordinary = flight(0);
  assert.equal(ordinary.glided, false);
  assert.equal(flight(1).glided, false, 'a quick attack should use ordinary gravity');
  const held = flight(Infinity);
  assert.ok(held.glided && held.frames > ordinary.frames, 'holding Spin extends the jump');

  // Mounted spin is a deck trick.
  place(0, 30);
  // Charge into skate mode (hold Jump + Forward for > 0.55 s).
  for (let i = 0; i < 48; i++) tick({ ...toward(0, -1), jumpHeld: true });
  assert.ok(p.freeSkate, 'failed to mount skateboard for exclusion test');
  tick(toward(0, -1)); // ollie off the board!
  assert.equal(p.state, 'air');
  assert.equal(p.airFromSkate, true);
  // Wait for apex and hold Spin on the board.
  let boardGlided = false;
  for (let i = 0; i < 60 && p.state === 'air'; i++) {
    tick({ ...toward(0, -1), spinHeld: p.vVel <= 2 });
    if (p.airSpinGliding) boardGlided = true;
  }
  assert.equal(boardGlided, false, 'mid-air spin glide erroneously activated on the skateboard!');

  // Current, immediate-glide and pre-glide recordings still load.
  const recorder = new Recorder();
  recorder.start('arena');
  recorder.record(normalizeGameInput(toward(0, -1)));
  const take = recorder.export();
  assert.equal(take.spinGlidePolicy, 2);
  assert.equal(isReplayFile(take), true);
  assert.equal(isReplayFile({ ...take, spinGlidePolicy: 1 }), true);
  assert.equal(isReplayFile({ ...take, spinGlidePolicy: 3 }), false, 'invalid spinGlidePolicy accepted');
  const legacyTake = { ...take };
  delete legacyTake.spinGlidePolicy;
  assert.equal(isReplayFile(legacyTake), true);
  const replayer = new Replayer();
  for (const [recording, hold, glides] of [[legacyTake, Infinity, false], [{ ...take, spinGlidePolicy: 1 }, 1, true]]) {
    replayer.begin(recording);
    try {
      assert.equal(flight(hold).glided, glides);
    } finally {
      replayer.end();
    }
  }
  console.log('PASS hold-to-glide, mounted exclusion and legacy recordings');
}, { source: () => arenaFixture, levelId: 'spin-glide-fixture' });

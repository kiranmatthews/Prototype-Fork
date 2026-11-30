import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from './jungle-cup-harness.mjs';

const kinds = ['wood', 'mystery', 'life', 'mask', 'multihit', 'bouncy', 'metal', 'tnt', 'nitro'];
const components = [
  { t: 'platform', p: [36, -.5, 0], s: [110, 1, 50], edgeGrinding: false },
  ...kinds.map((kind, i) => ({ t: 'crate', kind, p: [i * 8, 0, 0] })),
  { t: 'checkpoint', p: [72, 0, 0] },
  ...['wood', 'bouncy'].flatMap((kind, i) => [
    { t: 'rail', p: [80 + i * 8, 1, 0], len: 16, yaw: 0 },
    { t: 'crate', kind, p: [80 + i * 8, 1, 0] },
  ]),
  { t: 'gate', p: [40, 0, -20] },
];
const levelEntry = { id: 'skate-crate-contact', name: 'Skate crate contact',
  data: { v: 1, name: 'Skate crate contact', spawn: [0, .02, 4], killY: -12, components } };

await withSkateRuntime(async ({ THREE, player, level, step, CONST }) => {
  const forward = new THREE.Vector3(0, 0, -1);
  const impacts = [];
  const emit = level.crateEffects.emit.bind(level.crateEffects);
  level.crateEffects.emit = (kind, center, size, groundY, explosion, surface) => {
    impacts.push({ kind, surface, explosion });
    emit(kind, center, size, groundY, explosion, surface);
  };
  function assertFullSmash(crate) {
    assert.equal(impacts.length, 1, 'expected one impact for the consumed crate');
    assert.equal(impacts[0].kind, crate.art.kind);
    assert.equal(impacts[0].surface, crate.art.shell.material, 'fracture needs the paint from the impacted crate');
    assert.equal(impacts[0].explosion, false);
    assert.equal(crate.mesh.visible, false, 'intact shell remained visible during its fracture');
  }
  function approach(x, speed, { board = true, y = .02, z = 1.35 } = {}) {
    impacts.length = 0;
    level.reset(true);
    level.update(CONST.fixedStep);
    const start = new THREE.Vector3(x, y, z);
    player.respawn(level, true, true, { position: start, heading: forward });
    player.pos.copy(start);
    player.prevPos.copy(start);
    player.axisF.copy(forward);
    player.axisL.set(-1, 0, 0);
    player.freeSkate = board;
    player.grounded = true;
    player.state = 'ride';
    player.speed = speed;
    player.vVel = 0;
    player.invulnTimer = 0;
    player.masks = 0;
  }
  const ride = (input, frames = 24) => {
    let bailed = false;
    for (let i = 0; i < frames; ++i) {
      step(makeInput(input));
      bailed ||= player.isBailing;
    }
    return bailed;
  };
  const crateAt = x => level.crates.find(c => c.mesh.position.x === x);
  for (const park of [false, true]) {
    level.skatepark = park;
    player.competitionMode = park;
    for (const axis of ['moveX', 'moveY']) for (const amount of [-.01, .01, -1, 1]) {
      approach(0, 3);
      assert.equal(ride({ [axis]: amount }), false, 'steered contact bailed');
      assert.equal(crateAt(0).alive, false, `wood survived ${axis}=${amount}, park=${park}`);
      assertFullSmash(crateAt(0));
    }
  }
  level.skatepark = false;
  player.competitionMode = false;
  for (const kind of ['mystery', 'life', 'mask', 'multihit', 'bouncy']) {
    const x = kinds.indexOf(kind) * 8;
    approach(x, 3);
    ride({ moveX: .01 });
    assert.equal(crateAt(x).alive, false, `slow side contact failed on ${kind}`);
    assertFullSmash(crateAt(x));
  }
  for (const [speed, breaks, trips] of [[3, false, false], [9, false, true], [16, true, false]]) {
    approach(0, speed);
    assert.equal(ride({}), trips, `coasting trip at ${speed}`);
    assert.equal(!crateAt(0).alive, breaks, `coasting smash at ${speed}`);
    if (breaks) assertFullSmash(crateAt(0));
  }
  approach(0, 3);
  ride({ grindHeld: true });
  assert.ok(crateAt(0).alive, 'a button alone counted as directional input');
  approach(0, 0, { board: false, z: 2.8 });
  ride({ moveY: 1 }, 50);
  assert.ok(player.pos.z < 2 && player.pos.z > 0, 'walker did not reach the crate face');
  assert.ok(crateAt(0).alive, 'a walking contact smashed wood');

  const arrow = crateAt(kinds.indexOf('bouncy') * 8);
  approach(arrow.mesh.position.x, 3, { z: 0, y: arrow.box.max.y + .25 });
  player.state = 'air'; player.grounded = false; player.airFromSkate = true; player.vVel = -4;
  ride({ moveX: .01 }, 10);
  assert.ok(arrow.alive && player.vVel > 0, 'steering onto an arrow lid must still bounce');
  const steelX = kinds.indexOf('metal') * 8;
  approach(steelX, 3);
  ride({ moveX: .01 });
  assert.ok(crateAt(steelX).alive, 'steel broke');
  const tntX = kinds.indexOf('tnt') * 8;
  approach(tntX, 6);
  ride({ moveX: .01 });
  assert.ok(crateAt(tntX).alive && crateAt(tntX).fuse !== undefined, 'slow TNT bump must light its fuse');
  const nitroX = kinds.indexOf('nitro') * 8;
  approach(nitroX, 3);
  ride({ moveX: .01 });
  assert.equal(player.state, 'dead', 'a slow steered rider survived Nitro');
  approach(72, 3);
  ride({ moveY: .01 });
  assert.ok(level.checkpoints[0].active, 'slow steered contact missed the checkpoint');
  assert.equal(player.cratesBroken, 1, 'checkpoint must count once');
  const checkpoint = level.checkpoints[0];
  assertFullSmash(checkpoint);
  level.activateCheckpoint(checkpoint, 2, 3, 0, 4, 'smash');
  assertFullSmash(checkpoint);
  assert.equal(checkpoint.savedPoints, 4, 'an explicit repeat save must refresh the snapshot');
  approach(72, 0);
  level.activateCheckpoint(checkpoint, 0);
  assert.equal(impacts.length, 0, 'a checkpoint warp must be quiet');

  for (const x of [80, 88]) {
    approach(x, 8, { y: 1 + CONST.railRideHeight + .05, z: 4 });
    player.state = 'air'; player.grounded = false; player.airFromSkate = true;
    for (let i = 0; i < 16 && player.state !== 'grind'; ++i)
      step(makeInput({ grindPressed: i === 0, grindHeld: true }));
    assert.equal(player.state, 'grind', 'fixture did not catch the rail');
    player.masks = 1;
    ride({ grindHeld: true, moveY: .01 }, 42);
    assert.equal(crateAt(x).alive, false, 'slow steered grind failed to smash rail obstacle');
    assertFullSmash(crateAt(x));
    assert.equal(player.masks, 1, 'steered grind spent a mask to break wood');
    assert.equal(player.state, 'grind', 'steered rider lost the rail');
  }
}, { levelEntry });
console.log('Passed directional board contact, coasting, typed crates, checkpoints and grinding.');

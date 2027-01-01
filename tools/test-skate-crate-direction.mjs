import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from './jungle-cup-harness.mjs';

const kinds = ['wood', 'life', 'multihit', 'bouncy', 'metal', 'tnt', 'nitro'];
const components = [
  { t: 'platform', p: [88, -.5, 0], s: [216, 1, 50], edgeGrinding: false },
  ...kinds.map((kind, i) => ({ t: 'crate', kind, p: [i * 8, 0, 0] })),
  { t: 'checkpoint', p: [72, 0, 0] },
  ...['wood', 'bouncy'].flatMap((kind, i) => [
    { t: 'rail', p: [80 + i * 8, 1, 0], len: 16, yaw: 0 },
    { t: 'crate', kind, p: [80 + i * 8, 1, 0] },
  ]),
  // A raised box can touch the skull while clearing the movement collider.
  ...['wood', 'metal'].map((kind, i) => ({ t: 'crate', kind, p: [96 + 8 * i, 2.15, 0] })),
  ...[.96, 0].map(y => ({ t: 'crate', kind: 'metal', p: [112, y, 0] })),
  ...[0, .96].map(y => ({ t: 'crate', kind: 'metal', p: [120, y, 0] })),
  ...[1.92, .96, 0].map(y => ({ t: 'crate', kind: 'wood', p: [128, y, 0] })),
  { t: 'crate', kind: 'wood', p: [136, 3.45, 0] },
  { t: 'checkpoint', p: [144, 2.15, 0] },
  ...[0, -.96].map(z => ({ t: 'crate', kind: 'metal', p: [152, 0, z] })),
  ...[-.48, .48].map(dx => ({ t: 'crate', kind: 'metal', p: [160 + dx, 0, 0] })),
  ...[168, 176].flatMap(x => [
    { t: 'crate', kind: 'metal', p: [x, 0, 0] },
    { t: 'platform', p: [x, x === 168 ? 3 : 6, -.35], s: [4, .4, 2], edgeGrinding: false },
  ]),
  ...[-.48, .48].map(dx => ({ t: 'crate', kind: 'wood', p: [-10 + dx, 0, 0] })),
  { t: 'gate', p: [40, 0, -20] },
];
const levelEntry = { id: 'skate-crate-contact', name: 'Skate crate contact',
  data: { v: 1, name: 'Skate crate contact', spawn: [0, .02, 4], killY: -12, components } };

await withSkateRuntime(async ({ THREE, player, level, step, CONST, TUNING, server }) => {
  const impacts = [];
  const bails = [];
  const bail = player.bail.bind(player);
  player.bail = (...args) => { bails.push(args[1]); return bail(...args); };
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
    bails.length = 0;
    level.reset(true);
    level.update(CONST.fixedStep);
    const start = new THREE.Vector3(x, y, z);
    const forward = new THREE.Vector3(0, 0, z < 0 ? 1 : -1);
    player.respawn(level, true, true, { position: start, heading: forward });
    player.pos.copy(start);
    player.prevPos.copy(start);
    player.axisF.copy(forward);
    player.axisL.set(forward.z, 0, 0);
    player.freeSkate = board;
    player.grounded = true;
    player.state = 'ride';
    player.speed = speed;
    if (!board) {
      player.walkVelocity.copy(forward).multiplyScalar(speed);
      player.walkRamp = player.walkRampForSpeed(speed);
    }
    player.vVel = 0;
    player.invulnTimer = 0;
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
  for (const kind of ['life', 'multihit', 'bouncy']) {
    const x = kinds.indexOf(kind) * 8;
    approach(x, 3);
    ride({ moveX: .01 });
    assert.equal(crateAt(x).alive, false, `slow side contact failed on ${kind}`);
    assertFullSmash(crateAt(x));
  }
  assert.equal(TUNING.smashSpeed, 8.5);
  assert.equal(TUNING.tntSmashSpeed, 12.5);
  for (const [speed, breaks] of [[4, false], [8, false], [9, true], [10.5, true], [12, true], [16, true]]) {
    approach(0, speed);
    assert.equal(ride({}, 12), false, `wood tripped a coasting rider at ${speed}`);
    assert.equal(!crateAt(0).alive, breaks, `coasting smash at ${speed}`);
    if (breaks) assertFullSmash(crateAt(0));
    else assert.ok(player.speed * player.axisF.z > 0, 'slow board did not turn away from wood');
    assert.equal(player.crateMotion?.kind, breaks ? 'smash' : 'bump');
  }
  for (const [x, z, dx, dz] of [[-.95, 2.6, .37, -.92], [.95, 2.6, -.37, -.92], [0, -2.6, 0, 1]]) {
    approach(x, 7, { z });
    player.axisF.set(dx, 0, dz).normalize();
    player.axisL.set(player.axisF.z, 0, -player.axisF.x);
    assert.equal(ride({}, 17), false);
    assert.ok(crateAt(0).alive && player.crateMotion?.kind === 'bump');
    assert.ok(player.axisF.z * player.speed * z > 0 && player.speed < 7, 'the board must turn away from either face');
    if (dx) assert.ok(player.axisF.x * dx > 0, 'a glancing rebound reversed its along-face motion');
  }
  for (const x of [8, 16, 24, 72]) {
    approach(x, 7, { z: 2.4 });
    assert.equal(ride({}, 16), false, 'coasting rider tripped over wood or checkpoint');
    assert.ok(player.axisF.z * player.speed > 0 && player.crateMotion?.kind === 'bump');
    assert.equal(player.cratesBroken, 0);
    assert.ok(x === 72 ? !level.checkpoints[0].active : crateAt(x).alive);
  }
  approach(0, 3);
  ride({ grindHeld: true });
  assert.ok(crateAt(0).alive, 'a button alone counted as directional input');
  approach(0, 0, { board: false, z: 2.8 });
  ride({ moveY: 1 }, 50);
  assert.ok(player.pos.z < 2 && player.pos.z > 0, 'walker did not reach the crate face');
  assert.ok(crateAt(0).alive, 'a walking contact smashed wood');
  for (const x of [0, 72]) {
    approach(x, 9, { board: false, z: 3 });
    ride({ moveY: 1 }, 24);
    assert.ok(player.pos.z < 1.2 && player.pos.z > 0 && !player.freeSkate, 'runner missed the low box');
    assert.equal(player.cratesBroken, 0, 'on-foot run speed counted as a board smash');
  }

  const arrow = crateAt(kinds.indexOf('bouncy') * 8);
  approach(arrow.mesh.position.x, 3, { z: 0, y: arrow.box.max.y + .25 });
  player.state = 'air'; player.grounded = false; player.airFromSkate = true; player.vVel = -4;
  ride({ moveX: .01 }, 10);
  assert.ok(arrow.alive && player.vVel > 0, 'steering onto an arrow lid must still bounce');
  assert.equal(player.crateMotion?.kind, 'bounce');
  step(makeInput({ jumpPressed: true, jumpHeld: true }));
  step(makeInput({ jumpReleased: true }));
  assert.equal(player.crateMotion?.kind, 'jump');
  assert.ok(player.freeSkate && player.vVel > 0 && player.animationClipHint === 'player.skate',
    'the follow-up jump must keep the deck and mounted pose');
  const steelX = kinds.indexOf('metal') * 8;
  approach(steelX, 3);
  ride({ moveX: .01 });
  assert.ok(crateAt(steelX).alive && !bails.length, 'slow steel contact broke or tripped');
  for (const speed of [9, 18]) {
    approach(steelX, speed, { z: 3 });
    ride({}, 22);
    assert.deepEqual(bails, ['trip'], 'rolling into low steel must trip');
    assert.ok(crateAt(steelX).alive);
  }
  const jumpInto = (x, release, spin = false) => {
    approach(x, 15, { z: 5 });
    let stepped = false, peak = 0, drop = 0;
    for (let i = 0; i < 55; i++) {
      const y = player.pos.y;
      const motion = player.crateMotion;
      step(makeInput({ jumpPressed: i === release - 3, jumpHeld: i >= release - 3 && i < release,
        jumpReleased: i === release, spinPressed: spin && i === release + 1, spinHeld: spin && i > release }));
      if (stepped && player.crateMotion?.kind === 'step') assert.equal(player.crateMotion, motion, 'metal seam restarted the step');
      stepped ||= player.crateMotion?.kind === 'step';
      peak = Math.max(peak, player.pos.y);
      drop = Math.max(drop, y - player.pos.y);
    }
    return { stepped, peak, drop };
  };
  for (const release of [3, 8, 14]) {
    const { stepped, peak, drop } = jumpInto(steelX, release);
    assert.ok(stepped && peak >= crateAt(steelX).box.max.y && player.pos.z < -2, 'short ollie failed to clear metal');
    assert.ok(!bails.length && player.freeSkate && crateAt(steelX).alive && drop < .45, 'step lost the board or snapped to ground');
  }
  assert.ok(jumpInto(steelX, 8, true).stepped, 'a deck trick cancelled the jump over metal');
  assert.equal(jumpInto(steelX + 1.16, 8).stepped, false, 'board nose reach extended sideways');
  assert.deepEqual(bails, []);
  for (const x of [152, 160, 176]) {
    const { stepped, drop } = jumpInto(x, 8);
    assert.ok(stepped && drop < .45 && player.pos.z < -2 && !bails.length, 'clear metal crossing interrupted');
  }
  assert.equal(jumpInto(168, 8).stepped, false, 'step lifted the rider through a low ceiling');
  assert.deepEqual(bails, ['wall']);
  for (const x of [112, 120]) {
    approach(x, 16, { z: 4 });
    ride({}, 18);
    assert.deepEqual(bails, ['wall'], 'stacked metal was treated as a low trip');
    assert.equal(jumpInto(x, 8).stepped, false);
    assert.deepEqual(bails, ['wall'], 'jumping into a tall stack missed the wall bail');
  }
  for (const dir of [1, -1]) {
    for (const x of [96, 144]) {
      const target = x === 96 ? crateAt(x) : level.checkpoints[1];
      for (const [speed, moveY] of [[4, 0], [4, dir], [10.5, 0], [14, 0]]) {
        const breaks = speed > 4 || moveY !== 0;
        approach(x, speed, { z: dir * (speed === 4 ? 1.7 : 3) });
        assert.equal(ride({ moveY }, 20), false, 'raised wood tripped a rider');
        assert.ok(player.freeSkate && !bails.length);
        assert.equal(player.crateMotion?.kind, breaks ? 'smash' : 'bump');
        assert.equal(player.cratesBroken, breaks ? 1 : 0);
        if (breaks) assertFullSmash(target);
        else assert.ok(dir * player.axisF.z * player.speed > 0, 'slow coast did not rebound from raised wood');
      }
    }
    for (const [x, board] of [[96, false], [104, false], [104, true], [144, false]]) {
      const target = x === 144 ? level.checkpoints[1] : crateAt(x);
      const box = target.box;
      approach(x, board ? 14 : 9, { board, z: dir * 4 });
      const face = dir > 0 ? box.max : box.min;
      const normal = new THREE.Vector3(0, 0, dir);
      let closest = Infinity;
      for (let i = 0; i < 45; i++) {
        step(makeInput({ moveY: board ? 0 : dir }));
        assert.ok(!player.isBailing && !player.ragActive, `head graze bailed at x=${x}, board=${board}`);
        assert.equal(player.freeSkate, board);
        const gap = player.interactionMeasure.minimumPlaneDistance(player.headM, normal, face);
        closest = Math.min(closest, gap);
        // Once the board turns away the head can pass below the bottom
        // edge. The plane distance alone only measures the approach.
        if (board && dir * player.axisF.z * player.speed > 0) break;
      }
      assert.ok(closest >= -1e-5 && closest < .045, `head missed the raised face by ${closest} m at x=${x}`);
      if (board) {
        assert.ok(dir * player.axisF.z * player.speed > 0, 'head-height metal did not deflect the board');
      } else {
        const stopped = player.pos.z;
        assert.ok(Math.abs(player.speed) < .25, 'held run pushed through the face');
        ride({ moveY: -dir }, 12);
        assert.ok(dir * (player.pos.z - stopped) > .5, 'could not immediately move away');
      }
      assert.ok(x === 144 ? !target.active : target.alive, 'head graze consumed the box');
      assert.equal(player.cratesBroken, 0);
      assert.deepEqual(bails, []);
    }
  }
  // A running jump can brush a corner on either half of the arc.
  for (const vy of [5, -5]) {
    approach(96, 9, { board: false, y: .45, z: .88 });
    player.state = 'air'; player.grounded = false; player.airFromSkate = false; player.vVel = vy;
    step(makeInput({ moveY: 1 }));
    assert.deepEqual(bails, []);
    assert.ok(player.state === 'air' && player.vVel * vy > 0 && Math.abs(player.speed) < .25,
      'head graze interrupted the jump or passed through wood');
    assert.ok(crateAt(96).alive && player.cratesBroken === 0);
    step(makeInput({ spinPressed: true, spinHeld: true }));
    assertFullSmash(crateAt(96));
  }
  jumpInto(104, 8);
  assert.deepEqual(bails, [], 'rising beside suspended steel caused a mounted bail');
  assert.ok(player.freeSkate);
  assert.ok(crateAt(104).alive);
  jumpInto(96, 8);
  assert.deepEqual(bails, [], 'rising beside raised wood caused a mounted bail');
  assertFullSmash(crateAt(96));
  approach(128, 16, { z: 4 });
  ride({}, 18);
  assert.equal(player.cratesBroken, 3, 'wood stack did not break as one side contact');
  assert.deepEqual(bails, []);
  approach(136, 16, { z: 4 });
  ride({}, 26);
  assert.ok(crateAt(136).alive && !bails.length && player.pos.z < -1, 'clear overhead box blocked travel');
  approach(96 - 4, 16, { z: 0 });
  player.axisF.set(1, 0, 0);
  player.axisL.set(0, 0, -1);
  ride({}, 20);
  assert.deepEqual(bails, [], 'riding along X into raised wood caused a bail');
  assertFullSmash(crateAt(96));
  approach(96 - 4, 16, { z: 0 });
  player.axisF.set(1, 0, 0);
  player.axisL.set(0, 0, -1);
  for (let i = 0; i < 20; ++i) step(makeInput({ spinPressed: i === 5, spinHeld: i >= 5 }));
  assertFullSmash(crateAt(96));
  assert.deepEqual(bails, [], 'mounted spin failed to clear a box at head height');
  // Begin in a moving jump close enough to overlap with the skull itself,
  // even though a spin would ordinarily reach the box first.
  for (const spin of [true, false]) {
    approach(96, 8, { board: false, y: .35, z: .5 });
    player.state = 'air'; player.grounded = false; player.airFromSkate = false; player.vVel = 4;
    const smash = player.smashCrate;
    player.smashCrate = function (l, c) {
      assert.ok(this.characterHeadBounds.intersectsBox(c.box) && this.pos.z < .5, 'attack missed the head contact');
      assert.ok(spin ? this.spinning : this.slamActive);
      return smash.call(this, l, c);
    };
    step(makeInput({ moveY: 1, spinPressed: spin, spinHeld: spin, grabPressed: !spin, grabHeld: !spin }));
    player.smashCrate = smash;
    assertFullSmash(crateAt(96));
    assert.deepEqual(bails, [], 'explicit attack at head height caused a wall bail');
  }
  const tntX = kinds.indexOf('tnt') * 8;
  approach(tntX, 6);
  ride({ moveX: .01 });
  assert.ok(crateAt(tntX).alive && crateAt(tntX).fuse !== undefined, 'slow TNT bump must light its fuse');
  approach(tntX, 10.5);
  ride({}, 12);
  assert.ok(crateAt(tntX).alive && crateAt(tntX).fuse !== undefined, 'wood smash speed detonated TNT');
  approach(tntX, 14);
  ride({}, 12);
  assert.ok(!crateAt(tntX).alive, 'fast board hit failed to detonate TNT');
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
  level.activateCheckpoint(checkpoint, 2, 3, 4, 'smash');
  assertFullSmash(checkpoint);
  assert.equal(checkpoint.savedPoints, 4, 'an explicit repeat save must refresh the snapshot');
  approach(72, 0);
  level.activateCheckpoint(checkpoint, 0);
  assert.equal(impacts.length, 0, 'a checkpoint warp must be quiet');

  for (const x of [80, 88]) for (const moveY of [0, .01]) {
    approach(x, 8, { y: 1 + CONST.railRideHeight + .05, z: 4 });
    player.state = 'air'; player.grounded = false; player.airFromSkate = true;
    for (let i = 0; i < 16 && player.state !== 'grind'; ++i)
      step(makeInput({ grindPressed: i === 0, grindHeld: true }));
    assert.equal(player.state, 'grind', 'fixture did not catch the rail');
    ride({ grindHeld: true, moveY }, 42);
    assert.equal(crateAt(x).alive, false, 'slow grind failed to smash rail obstacle');
    assertFullSmash(crateAt(x));
    assert.equal(player.state, 'grind', 'grinder lost the rail');
  }

  // Jump across the screen with no forward input. The first grind press
  // reaches the end of the row before the rider is over the first lid.
  function jumpToRow(moveX, moveY = 0) {
    approach(-10 - moveX * 3.1, 0, { board: false, z: moveY * 3.1 });
    player.camDir.set(0, 0, -1);
    for (let i = 0; i < 9; i++) step(makeInput({ jumpPressed: i === 0, jumpHeld: true }));
    step(makeInput({ jumpReleased: true, moveX, moveY }));
    ride({ moveX, moveY }, 7);
    assert.ok(player.state === 'air' && !player.freeSkate);
    const incoming = player.walkVelocity.x;
    step(makeInput({ moveX, moveY, grindPressed: true, grindHeld: true }));
    return incoming;
  }
  const { setGeometryReplayPolicy, GEOMETRY_POLICY } = await server.ssrLoadModule('/src/footMovementPolicy.ts');
  try {
    setGeometryReplayPolicy(21);
    jumpToRow(-1);
    assert.equal(player.state, 'air', 'an older recording must retain its missed catch');
  } finally {
    setGeometryReplayPolicy(GEOMETRY_POLICY);
  }
  jumpToRow(0, 1);
  assert.equal(player.state, 'air', 'a perpendicular jump should cross the row');
  for (const dir of [-1, 1]) {
    const incoming = jumpToRow(dir);
    assert.ok(incoming * dir > CONST.grindMinSpeed);
    assert.equal(player.state, 'grind', 'inward catch rejected at the end of the row');
    assert.equal(level.crateRunFor(player.grindRail)?.length, 2);
    assert.equal(player.grindDir, dir, 'sideways jump reversed on the row');
    assert.ok(Math.abs(player.grindVel - Math.abs(incoming)) < 1e-5, 'lost lateral speed');
    assert.equal(ride({ moveX: dir, grindHeld: true }, 24), false);
    assert.ok(player.state === 'air' && player.axisF.x * dir > .99);
    assert.equal(player.cratesBroken, 2, 'the dismount must pay the last crate');
    assert.equal(impacts.length, 2);
  }

  // Catch the same pair from a board just above the leading edge. Mounted
  // catches wait for the landing and must still clear the entire row.
  level.reset(true);
  level.update(CONST.fixedStep);
  const row = level.crateRails.find(rail => rail.points.every(pt => pt.x < -8));
  assert.ok(row, 'missing two-crate row');
  for (const dir of [-1, 1]) {
    const end = dir > 0 ? row.points[0] : row.points.at(-1);
    approach(end.x, 9, { y: end.y + CONST.railRideHeight + .05, z: end.z });
    player.axisF.set(dir, 0, 0);
    player.axisL.set(0, 0, -dir);
    player.grounded = false;
    player.state = 'air';
    player.airFromSkate = true;
    step(makeInput({ grindPressed: true, grindHeld: true }));
    assert.equal(ride({ grindHeld: true }, 5), false);
    assert.equal(player.state, 'grind', 'board missed the leading crate');
    assert.equal(player.grindDir, dir);
    assert.equal(ride({ grindHeld: true }, 20), false);
    assert.equal(player.cratesBroken, 2);
    assert.equal(impacts.length, 2);
  }

  document.body.dataset ??= {};
  const { UI } = await server.ssrLoadModule('/src/ui.ts');
  for (const [__v, defaults, tuning, expected] of [
    [32, { smashSpeed: 12.5 }, { smashSpeed: 12.5 }, [8.5, 12.5]],
    [32, { smashSpeed: 12.5 }, { smashSpeed: 11 }, [11, 11]],
    [33, TUNING, { smashSpeed: 12.5, tntSmashSpeed: 13.5 }, [12.5, 13.5]],
  ]) {
    localStorage.setItem('solProtoTuning', JSON.stringify({ __v, defaults, tuning }));
    const saved = UI.prototype.readSaved.call({ defaults: TUNING });
    assert.deepEqual([saved.smashSpeed, saved.tntSmashSpeed], expected, 'saved smash speeds');
  }
  localStorage.removeItem('solProtoTuning');
}, { levelEntry });
console.log('Passed wood rebounds, head clearance, metal steps and bails, typed launches, checkpoints, rail obstacles and crate grinds.');

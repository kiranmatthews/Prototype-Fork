// Negative cases are separate from the uninterrupted gate runs. Start each
// test at a real checkpoint. Let Player handle every death and every respawn.
import assert from 'node:assert/strict';
import { rider } from './pilot.mjs';
import { plan } from './path.mjs';

export function recoveries(level, player, tick, everyStart = false) {
  function checkpoint(s) {
    if (s === 54) return level.checkpoints[0];
    const { x, z } = plan.at(s);
    const cp = level.checkpoints.find(k => Math.hypot(k.mesh.position.x - x, k.mesh.position.z - z) < 0.25);
    assert(cp, 'Missing checkpoint at ' + s);
    return cp;
  }
  let drive;
  function restart(s, board = false) {
    drive = rider(plan, player, level, { all: true, board, from: s });
  }
  function start(s) {
    player.respawn(level, true);
    level.activateCheckpoint(checkpoint(s), 0, 0, 0, 'silent');
    player.respawn(level, false);
    restart(s);
  }
  function ride(to, change) {
    for (let n = 0; n < 3400; n++) {
      const s = drive.update();
      if (s >= to || player.state === 'finished' || player.state === 'dead') return;
      const q = drive.next();
      change?.(q, s);
      tick(level, q);
    }
    assert.fail('Stalled at ' + drive.s + ' on the way to ' + to);
  }
  function checkBank(s) {
    const cp = checkpoint(s);
    assert.equal(player.state, 'dead', 'Expected a miss before checking the restart at ' + s);
    assert(level.activeCheckpoint === cp, 'Missed checkpoint at ' + s);
    for (let i = 0; i < 300 && (player.state === 'dead' || !player.grounded); i++) tick(level, {});
    for (let i = 0; i < 8; i++) tick(level, {});
    assert(
      player.grounded && !player.isBailing && player.pos.distanceTo(cp.spawnPos) < 0.35,
      'Unsupported restart at ' + s
    );
    assert.equal(player.cratesBroken, cp.savedCratesBroken);
    for (const [i, k] of level.crates.entries()) {
      assert.equal(k.alive, cp.savedAlive[i]);
      assert.equal(!!k.pending, cp.savedPending[i]);
      assert.equal(!!k.bangUsed, cp.savedBangUsed[i]);
    }
    restart(s);
    console.log('Restored the bank at', s);
  }

  if (everyStart) {
    for (const [i, cp] of level.checkpoints.entries()) {
      const station = k => (k === level.checkpoints[0] ? 54 : plan.station(k.mesh.position.x, k.mesh.position.z));
      const from = station(cp),
        next = level.checkpoints[i + 1];
      start(from);
      for (let n = 0; n < 20; n++) tick(level, {});
      assert(player.grounded && !player.isBailing, 'Unsupported checkpoint at ' + from);
      ride(next ? station(next) + 2 : 2793, () => {
        assert(!player.isBailing, 'Bail after checkpoint ' + from);
      });
      assert(next ? next.active : player.state === 'finished', 'Failed restart at ' + from);
      console.log('PASS restart', from, 'to', next ? station(next) : 'gate');
    }
    return;
  }

  start(54);
  let peak = 0,
    returned = false;
  const lip = level.checkpoints[0].spawnPos.y - 28;
  ride(211, (q, s) => {
    if (s < 170) {
      q.moveX = 0;
      q.jumpHeld = false;
      assert(!player.isBailing, 'Bail on the uncharged giant vert');
    }
    if (player.vertAir) peak = Math.max(peak, player.pos.y);
    if (player.grounded && player.groundHit?.name === 'Giant vert right exit chute') returned = true;
  });
  assert(peak > lip + 3 && returned && checkpoint(205).active, 'Hold Up to clear the giant vert');
  // An early release low on the transition is a regular board ollie.
  // Check for a heavy landing, then keep riding past the divider. A
  // single frame on the first piece of the chute isn't a safe exit.
  start(54);
  let release = 0,
    early = false;
  ride(211, q => {
    if (!release && player.groundHit?.vert && player.pos.y >= lip - 26) release = 1;
    if (release) {
      if (release++ <= 24) q.jumpHeld = false;
      if (player.vertAir && player.pos.y < lip - 18) early = true;
    }
    assert(!player.isBailing, 'Bail after the early ollie');
  });
  assert(early && checkpoint(205).active, 'Lost the early return at the divider');

  // Land a grab back on the entry side. Without the angled runout the
  // board can keep returning to the same strip of orange indefinitely.
  start(54);
  let left = 0,
    launches = 0,
    hanging = false,
    retry = false;
  returned = false;
  for (let i = 0; i < 1200 && !returned; i++) {
    const steer = left < 25 && (left > 0 || (player.groundHit?.vert && player.pos.y >= lip - 20));
    tick(level, {
      moveY: 1,
      moveX: steer ? -1 : 0,
      jumpHeld: left === 0 || !steer,
      grabHeld: left >= 5 && left < 22,
    });
    if (steer) left++;
    assert(!player.isBailing && player.state !== 'dead', 'Lost the board on the return to the entry');
    if (player.vertAir && !hanging) launches++;
    hanging = player.vertAir;
    if (launches && player.groundHit?.name === 'Giant vert left runout') retry = true;
    returned = player.grounded && player.groundHit?.name === 'Giant vert right exit chute';
  }
  assert(retry && launches >= 2 && returned, 'Missed the second launch or the right chute');

  // Start from rest, without the extra speed from the previous bend.
  // Both ends of the takeoff window should sweep all four low boxes.
  for (const release of [1682, 1691, Infinity]) {
    start(1626);
    ride(1770, (q, s) => {
      q.moveX = 0;
      q.moveY = 1;
      q.jumpHeld = s < release;
      assert(!player.isBailing, 'Bail through the tipping bucket');
    });
    assert(player.grounded && player.groundHit?.name === 'Across the spillway', 'Missed the Typhoon landing');
    if (Number.isFinite(release)) assert.equal(player.cratesBroken, 4, 'Missed the bullseye from ' + release);
  }

  // A straight input should cross all six seams without steering assistance
  // from the pilot. Leave the ravine prizes for the regular collection run.
  start(2302);
  ride(2793, q => {
    q.moveX = 0;
    q.moveY = 1;
    q.jumpHeld = true;
    assert(!player.isBailing, 'Bail on the coaster');
  });
  assert.equal(player.loopStatus.completed, 3);
  assert.equal(player.state, 'finished');

  start(1358);
  let bailed = false;
  ride(1496, (q, s) => {
    if (s < 1431) return;
    // Drop the second Grind press, recover the board on the lower
    // deck and clear the Nitro by releasing on the same marks.
    q.grindHeld = false;
    if (player.isBailing) bailed = true;
    q.jumpHeld = s > 1442 && s < 1450;
  });
  assert(bailed && !player.hasCrystal && checkpoint(1494).active, 'No low road after a missed catch');
  start(1121);
  // A regular running jump and a second jump near the apex should
  // still come up short. Check the slide and board alternatives below.
  ride(1158, (q, s) => {
    q.grabHeld = false;
    q.jumpHeld = (s >= 1140.5 && s < 1142.5) || (s >= 1147 && s < 1147.6);
  });
  checkBank(1121);
  restart(1121, true);
  let ridden = 0;
  ride(1274, (q, s) => {
    if (player.freeSkate && !player.grounded) {
      if (s > 1147 && s < 1152) ridden |= 1;
      if (s > 1177 && s < 1183) ridden |= 2;
    }
  });
  assert.equal(ridden, 3, 'Missed a board crossing');
  assert(level.crates.find(k => k.bang).bangUsed, 'Missed the prize switch on the board');
  player.die('contact');
  checkBank(1121);
  // Stay on the torn awning until it falls, then try a late jump
  // on the restored awning. Both misses should restart at the desk.
  const canvas = level.crumbles[0];
  let gaveWay = false;
  ride(1198, (q, s) => {
    if (s > 1191) {
      q.moveX = 0;
      q.jumpHeld = false;
    }
    if (canvas.state === 'shake') gaveWay = true;
  });
  assert(gaveWay, 'Missed the torn awning');
  checkBank(1121);
  assert.equal(canvas.state, 'idle');
  let wait = 39;
  ride(1274, q => {
    if (canvas.state === 'shake' && wait > 0) {
      q.moveX = 0;
      wait--;
    }
  });
  assert.equal(wait, 0);
  assert(level.crates.find(k => k.bang).bangUsed, 'Missed the prize switch');
  // Force a death just before banking the striker, then clear it again.
  player.die('contact');
  checkBank(1121);
  ride(1442);
  assert(player.hasCrystal, 'Missed the crown');
  player.die('contact');
  checkBank(1358);
  assert(player.hasCrystal && level.crystalPickup.collected, 'Lost the crystal on a soft death');
  // The bracket must leave clear air through the grind. Before
  // touching it deliberately, pass it once without spinning.
  ride(1840);
  assert(checkpoint(1836).active);
  let grinding = false;
  ride(2030, (q, s) => {
    if (s > 2004) q.spinHeld = false;
    if (Math.abs(s - 2022) < 1 && player.state === 'grind') grinding = true;
  });
  assert(grinding && !level.crates.filter(k => k.bang).at(-1).bangUsed, 'Rail overlaps the switch');
  player.die('contact');
  checkBank(1836);
  // Stay on the rail through the live fuse. Death restores the upper
  // prizes and the local ! even if both were used on this attempt.
  ride(2102, (q, s) => {
    if (s > 2070) {
      q.jumpHeld = true;
      q.grindHeld = true;
    }
  });
  assert(level.crates.filter(k => k.bang).at(-1).bangUsed, 'Missed the live rail switch');
  checkBank(1836);
  ride(2294);
  assert(level.crates.find(k => k.nitroBang).bangUsed, 'Did not hit the green switch');
  assert(!level.crates.some(k => k.nitro && k.alive), 'Surviving Nitro');
  player.die('contact');
  checkBank(2142);
  ride(2793);
  assert.equal(player.state, 'finished');
  assert.equal(player.loopStatus.completed, 3);
  assert(player.hasCrystal);
  console.log(
    'PASS uncharged vert, early ollie, left-side retry, Typhoon releases, straight coaster, missed regrind, both canopy routes, falling awning, switch clearance and rollbacks, crystal and gate'
  );
}

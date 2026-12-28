// Negative cases are separate from the uninterrupted gate runs. Start each
// test at a real checkpoint. Let Player handle every death and every respawn.
import assert from 'node:assert/strict';
import { rider } from './pilot.mjs';
import { plan } from './path.mjs';

export function recoveries(level, player, tick, everyStart = false) {
  function checkpoint(s) {
    const { x, z } = plan.at(s);
    const cp = level.checkpoints.find(k => Math.hypot(k.mesh.position.x - x, k.mesh.position.z - z) < 0.25);
    assert(cp, 'Missing checkpoint at ' + s);
    return cp;
  }
  let drive;
  function restart(s) {
    drive = rider(plan, player, level, { all: true, from: s });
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
    assert(player.grounded && !player.isBailing && player.pos.distanceTo(cp.spawnPos) < 0.35, 'Unsupported restart at ' + s);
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
      const station = k => plan.station(k.mesh.position.x, k.mesh.position.z);
      const from = station(cp),
        next = level.checkpoints[i + 1];
      start(from);
      for (let n = 0; n < 20; n++) tick(level, {});
      assert(player.grounded && !player.isBailing, 'Unsupported checkpoint at ' + from);
      ride(next ? station(next) + 2 : 2655, () => {
        assert(!player.isBailing, 'Bail after checkpoint ' + from);
      });
      assert(next ? next.active : player.state === 'finished', 'Failed restart at ' + from);
      console.log('PASS restart', from, 'to', next ? station(next) : 'gate');
    }
    return;
  }

  start(54);
  let missed = false,
    returning = false;
  ride(211, (q, s) => {
    if (player.vertAir && s > 154) missed = true;
    if (missed && s < 145) returning = true;
    if (!returning) q.jumpHeld = true;
  });
  assert(returning && checkpoint(205).active, 'No second run up the giant vert');
  start(1220);
  let bailed = false;
  ride(1358, (q, s) => {
    if (s < 1293) return;
    // Drop the second Grind press, recover the board on the lower
    // deck and clear the Nitro by releasing on the same marks.
    q.grindHeld = false;
    if (player.isBailing) bailed = true;
    q.jumpHeld = s > 1304 && s < 1312;
  });
  assert(bailed && !player.hasCrystal && checkpoint(1356).active, 'No low road after a missed catch');
  start(1037);
  ride(1050, q => {
    q.jumpHeld = false;
  });
  checkBank(1037);
  // Stay on the second awning until it falls, then try a late jump
  // on the restored awning. Both misses should restart at the desk.
  const canvas = level.crumbles[0];
  let gaveWay = false;
  ride(1060, (q, s) => {
    if (s > 1052) q.moveX = 0;
    if (canvas.state === 'shake') gaveWay = true;
  });
  assert(gaveWay, 'Missed the torn awning');
  checkBank(1037);
  assert.equal(canvas.state, 'idle');
  let wait = 39;
  ride(1136, q => {
    if (canvas.state === 'shake' && wait > 0) {
      q.moveX = 0;
      wait--;
    }
  });
  assert.equal(wait, 0);
  assert(level.crates.find(k => k.bang).bangUsed, 'Missed the prize switch');
  // Force a death just before banking the striker, then clear it again.
  player.die('contact');
  checkBank(1037);
  ride(1304);
  assert(player.hasCrystal, 'Missed the crown');
  player.die('contact');
  checkBank(1220);
  assert(player.hasCrystal && level.crystalPickup.collected, 'Lost the crystal on a soft death');
  // Stay on the rail through the live fuse. Death restores the upper
  // prizes and the local ! even if both were used on this attempt.
  ride(1964, (q, s) => {
    if (s > 1932) {
      q.jumpHeld = true;
      q.grindHeld = true;
    }
  });
  assert(level.crates.filter(k => k.bang).at(-1).bangUsed, 'Missed the live rail switch');
  checkBank(1698);
  ride(2156);
  assert(level.crates.find(k => k.nitroBang).bangUsed, 'Did not hit the green switch');
  assert(!level.crates.some(k => k.nitro && k.alive), 'Surviving Nitro');
  player.die('contact');
  checkBank(2004);
  ride(2655);
  assert.equal(player.state, 'finished');
  assert.equal(player.loopStatus.completed, 3);
  assert(player.hasCrystal);
  console.log('PASS giant vert return, missed regrind, pit, falling awning, three switch rollbacks, crystal and gate');
}

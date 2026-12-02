import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

// A BAR (a rail that draws its own tube, standing over his feet) is never passed through.
//  - Across his travel it is clambered over: on the board he stays on the board and keeps his
//    speed; on foot it is a vault with a hand on the bar.
//  - Along his travel, or met end-on, he has run into it: a fall at the wipeout speed on the
//    board or at a run on foot, a stop or a turn along it otherwise.
//  - An ollie that does not clear it is a fall. One that does is not.
//  - A bar at a brink, a bar over something solid, a bar at his chest and a bar set as a trip
//    hazard are not clambered.
const data = { v: 1, name: 'Rail bars', spawn: [0, .1, 12], killY: -30, components: [
  { t: 'platform', p: [0, -.5, 0], s: [240, 1, 240] },
  { t: 'rail', p: [0, .8, -20], len: 12, yaw: 90 },                 // [0] A: across travel toward -z
  { t: 'rail', p: [40, .8, -30], len: 20, yaw: 0 },                 // [1] B: along it, z -40..-20
  { t: 'rail', p: [-40, .4, -20], len: 12, yaw: 90 },               // [2] C: a low one across
  { t: 'rail', p: [-80, .62, -20], len: 12, yaw: 90, trip: true },  // [3] a trip hazard
  { t: 'rail', p: [80, 1.18, -20], len: 12, yaw: 90 },              // [4] chest high: over the height a bar is hopped at, under his head
  { t: 'rail', p: [60, .8, -20], len: 8, yaw: 90 },                 // [5] over a low wall
  { t: 'wall', p: [60, 0, -20], s: [8, .6, .4] },
  { t: 'platform', p: [0, -.5, 300], s: [20, 1, 20] },              // an island: its -z edge is a brink
  { t: 'rail', p: [0, .8, 290.6], len: 12, yaw: 90 },               // [6] a bar at that brink
  { t: 'gate', p: [0, 0, -100] },
] };
const BAR_Z = -20, TOP = 0.89;

await withSkateRuntime(async ({ THREE, player: p, level, CONST, TUNING }) => {
  p.competitionMode = false; p.endlessDeaths = true;
  const dt = CONST.fixedStep;
  assert.deepEqual(level.rails.map(rail => rail.bar), [true, true, true, false, true, true, true], 'which rails are bars');
  const place = (x, z, hx, hz, skate, speed) => {
    p.respawn(level, true, false, { position: new THREE.Vector3(x, 0.05, z), heading: new THREE.Vector3(hx, 0, hz) });
    p.pos.set(x, 0, z); p.prevPos.copy(p.pos); p.state = 'ride'; p.grounded = true; p.groundHit = p.queryGround(level);
    p.invulnTimer = 0; p.masks = 0;
    const n = Math.hypot(hx, hz);
    p.axisF.set(hx / n, 0, hz / n); p.axisL.set(p.axisF.z, 0, -p.axisF.x);
    p.freeSkate = p.skateOn = skate; p.speed = speed;
    p.walkVelocity.set(skate ? 0 : hx / n * speed, 0, skate ? 0 : hz / n * speed);
  };
  const run = (frames, input) => {
    const seen = { bail: -1, vault: 0, vaulting: false, lift: 0, minX: Infinity, maxX: -Infinity, minZ: Infinity, hints: new Set(), owned: false, deaths: p.totalDeaths };
    for (let i = 0; i < frames; i++) {
      const state = makeInput(typeof input === 'function' ? input(i) : input); p.rawInput = state;
      p.step(dt, state, level); level.update(dt);
      if (p.isBailing && seen.bail < 0) seen.bail = i;
      if (p.railVault && !seen.vaulting) seen.vault++;
      seen.vaulting = !!p.railVault;
      seen.lift = Math.max(seen.lift, p.railVaultLift);
      seen.owned ||= p.railVaultOwnsRide;
      if (seen.bail < 0) { seen.minX = Math.min(seen.minX, p.pos.x); seen.maxX = Math.max(seen.maxX, p.pos.x); seen.minZ = Math.min(seen.minZ, p.pos.z); }
      seen.hints.add(p.animationClipHint);
    }
    seen.died = p.totalDeaths > seen.deaths;
    return seen;
  };
  let checks = 0;

  // ---- across his travel: over it
  for (const speed of [25, 15, 6]) {
    place(0, -8, 0, -1, true, speed);
    const r = run(Math.ceil(22 / speed * 60), {});
    assert.equal(r.bail, -1, `skating at ${speed} across a bar bailed`);
    assert.ok(r.vault === 1 && r.owned && r.lift > 0, `skating at ${speed} across a bar did not clamber it`);
    assert.ok(p.freeSkate && p.state === 'ride' && p.pos.z < BAR_Z - 1.5, `skating at ${speed}: not on the board past the bar (${p.state}, z ${p.pos.z.toFixed(2)})`);
    // He coasts: what the clamber itself costs him is nothing. The same roll down a lane with no bar in it ends as fast.
    const kept = p.speed;
    place(20, -8, 0, -1, true, speed);
    run(Math.ceil(22 / speed * 60), {});
    assert.ok(Math.abs(kept - p.speed) < 0.01 * speed, `skating at ${speed}: the bar cost him speed (${kept.toFixed(2)} against ${p.speed.toFixed(2)} with no bar)`);
    checks++;
  }
  place(0, -14, 0, -1, false, 0);
  let r = run(130, { moveY: 1 });
  assert.ok(r.bail < 0 && r.vault === 1 && r.hints.has('player.rail-vault') && !r.owned, 'a run across a bar is a vault on foot');
  assert.ok(!p.freeSkate && p.pos.z < BAR_Z - 3 && Math.abs(p.speed) > 8.5, `the run goes on past the bar (z ${p.pos.z.toFixed(2)}, ${p.speed.toFixed(2)} m/s)`);
  place(-40, -14, 0, -1, false, 0);
  r = run(130, { moveY: 1 });
  assert.ok(r.bail < 0 && r.vault === 1 && p.pos.z < BAR_Z - 3, 'a low bar is vaulted too');
  place(40.9, -30, 0, -1, false, 0);
  r = run(80, { moveX: -1 });
  assert.ok(r.bail < 0 && r.vault === 1 && p.pos.x < 39, `a sidestep across a bar vaults it (x ${p.pos.x.toFixed(2)})`);
  // A walk that is too slow into it is stopped at it, as it always was.
  place(0, -19, 0, -1, false, 0);
  r = run(90, { moveY: 0.08 });
  assert.ok(r.vault === 0 && r.bail < 0 && p.pos.z > BAR_Z + 0.65 && p.pos.z < BAR_Z + 0.8, `a slow walk is stopped at the bar (z ${p.pos.z.toFixed(2)})`);
  checks += 4;

  // ---- along his travel: run into, never through
  place(40.6, -22, -0.12, -1, true, 15);
  r = run(60, {});
  assert.ok(r.bail >= 0 && r.bail < 20 && r.minX > 40.3, `skating at 15 into a bar's side is a fall on his own side of it (bail ${r.bail}, x ${r.minX.toFixed(2)})`);
  for (const [hx, speed, label] of [[-0.06, 15, 'a graze at 15'], [-0.12, 10, 'a slow roll into its side'], [-0.5, 10, 'a slow roll hard into its side']]) {
    place(40.6, -22, hx, -1, true, speed);
    r = run(Math.floor(15 / speed * 60), {}); // (while he is beside it: it ends at z -40)
    assert.ok(r.bail < 0 && r.vault === 0 && r.minX > 40.3 && p.freeSkate, `${label}: turned along it, on the board (bail ${r.bail}, x ${r.minX.toFixed(2)})`);
    assert.ok(p.speed > speed * 0.85, `${label}: kept his speed along it (${p.speed.toFixed(2)})`);
    checks++;
  }
  place(40.9, -22, 0, -1, false, 0);
  r = run(130, { moveY: 1, moveX: -0.12 });
  assert.ok(r.bail < 0 && r.minX > 40.3, `a run brushing along a bar stays beside it (x ${r.minX.toFixed(2)})`);
  // End-on.
  place(40, -8, 0, -1, true, 15);
  r = run(70, {});
  assert.ok(r.bail >= 0 && r.minZ > BAR_Z + 0.3, `skating at 15 into a bar's end is a fall before it (bail ${r.bail}, z ${r.minZ.toFixed(2)})`);
  place(40, -12, 0, -1, true, 8);
  r = run(110, {});
  assert.ok(r.bail < 0 && r.minZ > BAR_Z + 0.3 && p.freeSkate, `rolling at 8 into a bar's end rebounds, on the board (z ${r.minZ.toFixed(2)})`);
  place(40, -8, 0, -1, false, 0);
  r = run(140, { moveY: 1 });
  assert.ok(r.bail >= 0 && r.minZ > BAR_Z + 0.3, `a run into a bar's end is a fall before it (bail ${r.bail}, z ${r.minZ.toFixed(2)})`);
  place(40, -16, 0, -1, false, 0);
  r = run(140, { moveY: 0.4 });
  assert.ok(r.bail < 0 && r.minZ > BAR_Z + 0.3, `a walk into a bar's end is stopped by it (z ${r.minZ.toFixed(2)})`);
  checks += 6;

  // ---- an ollie into it, and one over it
  const ollie = (press, hold) => { place(0, -12, 0, -1, true, 12); return run(110, i => ({ jumpPressed: i === press, jumpHeld: i >= press && i < press + hold, jumpReleased: i === press + hold })); };
  for (const press of [14, 20]) {
    r = ollie(press, 2);
    assert.ok(r.bail >= 0 && r.minZ > BAR_Z + 0.3, `a tapped ollie at frame ${press} does not clear a 0.8 m bar: a fall before it (bail ${r.bail}, z ${r.minZ.toFixed(2)})`);
    checks++;
  }
  r = ollie(8, 12);
  assert.ok(r.bail < 0 && p.freeSkate && p.pos.z < BAR_Z - 8, `a held ollie clears it (bail ${r.bail}, z ${p.pos.z.toFixed(2)})`);
  checks++;

  // ---- bars that are not clambered
  place(-80, -8, 0, -1, true, 15);
  r = run(70, {});
  assert.ok(r.vault === 0 && r.bail >= 0, 'a bar set as a trip hazard still trips a fast skate');
  assert.ok(1.18 > TUNING.tripMaxHeight && 1.18 < p.hitboxHalf.y * 2 + 0.3, `fixture: the chest-high bar (1.18 m) is no longer between the hop height (${TUNING.tripMaxHeight}) and his head (${(p.hitboxHalf.y * 2 + 0.3).toFixed(2)})`);
  place(80, -8, 0, -1, true, 15);
  r = run(70, {});
  assert.ok(r.vault === 0 && r.bail >= 0, 'a bar at his chest is not hopped: it takes a fast skate off the board');
  place(80, -14, 0, -1, false, 0);
  r = run(130, { moveY: 1 });
  assert.ok(r.vault === 0 && r.bail < 0 && r.minZ > BAR_Z + 0.6, `on foot a bar at his chest stops him (z ${r.minZ.toFixed(2)})`);
  place(60, -14, 0, -1, false, 0);
  r = run(130, { moveY: 1 });
  assert.ok(r.bail < 0 && r.minZ > BAR_Z + 0.5 && r.vault <= 2, `a bar over a wall is not gone through, nor tried again and again (z ${r.minZ.toFixed(2)}, ${r.vault} tries)`);
  place(0, 298, 0, -1, false, 0);
  r = run(160, { moveY: 1 });
  assert.ok(r.vault === 0 && !r.died && p.pos.z > 291.2 && p.pos.y > -0.2, `on foot a bar at a brink holds him back from it (z ${p.pos.z.toFixed(2)}, y ${p.pos.y.toFixed(2)})`);
  place(0, 298, 0, -1, true, 8);
  r = run(160, {});
  assert.ok(r.vault === 0 && !r.died && r.minZ > 291.2, `on the board a bar at a brink is not hopped into the drop (z ${r.minZ.toFixed(2)})`);
  checks += 6;
  console.log(`rail bars: ${checks} rule checks passed (wipeout speed ${TUNING.railTripSpeed} m/s)`);
}, { levelEntry: { id: '__rail_bars', name: data.name, data } });

// The vault on foot, as it is drawn by the game's own animation: both feet and both knees go over
// the top of the bar, and his hand is on it while it bears on it. From a run and from a standing start.
await withSkateRuntime(async ({ THREE, player: p, level, CONST }) => {
  p.competitionMode = false; p.endlessDeaths = true;
  const dt = CONST.fixedStep;
  const at = name => { const node = p.group.getObjectByName(name); assert.ok(node, `rig has no ${name}`); p.group.updateWorldMatrix(true, true); return node.getWorldPosition(new THREE.Vector3()); };
  for (const [label, startZ] of [['run', -12], ['standing start', BAR_Z + 0.75]]) {
    p.respawn(level, true, false, { position: new THREE.Vector3(0, 0.05, startZ), heading: new THREE.Vector3(0, 0, -1) });
    p.pos.set(0, 0, startZ); p.prevPos.copy(p.pos); p.state = 'ride'; p.grounded = true; p.groundHit = p.queryGround(level);
    p.freeSkate = p.skateOn = false; p.speed = 0; p.walkVelocity.set(0, 0, 0);
    const before = {}, crossed = {}; let hand = Infinity, started = false;
    for (let i = 0; i < 260; i++) {
      const state = makeInput({ moveY: 1 }); p.rawInput = state;
      p.step(dt, state, level); level.update(dt);
      started ||= !!p.railVault;
      if (!started) continue;
      for (const name of ['socket-foot-left', 'socket-foot-right', 'knee-left', 'knee-right', 'hips']) {
        const v = at(name);
        if (before[name] !== undefined && before[name] > BAR_Z && v.z <= BAR_Z) crossed[name] = v.y - TOP;
        before[name] = v.z;
      }
      if (p.railVaultReach > 0.95) { const grip = at('socket-grip-left'); hand = Math.min(hand, Math.hypot(grip.z - BAR_Z, grip.y - TOP)); }
      if (!p.railVault && p.pos.z < BAR_Z - 1) break;
    }
    for (const name of ['socket-foot-left', 'socket-foot-right', 'knee-left', 'knee-right', 'hips'])
      assert.ok(crossed[name] > 0.02, `${label}: ${name} goes over the bar's top (${crossed[name]?.toFixed(3)} m over it)`);
    assert.ok(hand < 0.04, `${label}: his hand is on the bar (${hand.toFixed(3)} m off it)`);
    console.log(`rail vault, ${label}: feet ${crossed['socket-foot-left'].toFixed(2)} and ${crossed['socket-foot-right'].toFixed(2)} m over the bar's top, hand ${hand.toFixed(3)} m off it`);
  }
}, { animationScheme: 'D', levelEntry: { id: '__rail_bars', name: data.name, data } });
console.log('rail bars: pass');

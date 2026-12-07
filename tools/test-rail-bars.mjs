import assert from 'node:assert/strict';
import { withBlockworksRuntime } from './blockworks-runner.mjs';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

// A BAR (a rail that draws its own tube, standing over his feet) is never passed through.
//  - Across his travel it is clambered over: a vault with a hand on the bar, which is a move
//    with time and weight in it (a gather, up and over, down, and a landing that gives and comes
//    back up). On the board it is the same vault with the deck in his hand: he stays on the board
//    in every sense but the picture, and is no slower after it.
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
  // (`frames` steps; with `settle`, on past them until a vault that is under way is over, and that many steps more)
  const run = (frames, input, settle = 0) => {
    const seen = { bail: -1, vault: 0, vaulting: false, vaultFrames: 0, carried: 0, minX: Infinity, maxX: -Infinity, minZ: Infinity, hints: new Set(), owned: false, deaths: p.totalDeaths, frames: 0 };
    let after = settle;
    for (let i = 0; i < frames || (settle > 0 && i < 900 && (p.railVault || after-- > 0)); i++) {
      const state = makeInput(typeof input === 'function' ? input(i) : input); p.rawInput = state;
      p.step(dt, state, level); level.update(dt);
      seen.frames++;
      if (p.isBailing && seen.bail < 0) seen.bail = i;
      if (p.railVault && !seen.vaulting) seen.vault++;
      seen.vaulting = !!p.railVault;
      if (p.railVault) seen.vaultFrames++;
      seen.carried = Math.max(seen.carried, p.railVaultCarry);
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
    const r = run(Math.ceil(12 / speed * 60), {}, 12);
    assert.equal(r.bail, -1, `skating at ${speed} across a bar bailed`);
    assert.ok(r.vault === 1 && r.owned && r.carried > 0.95, `skating at ${speed} across a bar did not go over it with the deck in his hand (${r.vault} vaults, deck ${r.carried.toFixed(2)} in hand)`);
    assert.ok(r.vaultFrames >= 51, `skating at ${speed}: the clamber has its time (${r.vaultFrames} steps)`);
    assert.ok(p.freeSkate && p.state === 'ride' && p.pos.z < BAR_Z - 1.5, `skating at ${speed}: not on the board past the bar (${p.state}, z ${p.pos.z.toFixed(2)})`);
    // He coasts: what the clamber itself costs him in speed is nothing. The same roll down a lane with no bar in it, for as long, ends as fast.
    const kept = p.speed;
    place(20, -8, 0, -1, true, speed);
    run(r.frames, {});
    assert.ok(Math.abs(kept - p.speed) < 0.01 * speed, `skating at ${speed}: the bar cost him speed (${kept.toFixed(2)} against ${p.speed.toFixed(2)} with no bar)`);
    checks++;
  }
  place(0, -14, 0, -1, false, 0);
  let r = run(130, { moveY: 1 }, 20);
  assert.ok(r.bail < 0 && r.vault === 1 && r.hints.has('player.rail-vault') && !r.owned, 'a run across a bar is a vault on foot');
  assert.ok(r.vaultFrames >= 51, `the vault has its time (${r.vaultFrames} steps)`);
  assert.ok(!p.freeSkate && p.pos.z < BAR_Z - 3 && Math.abs(p.speed) > 8.5, `the run goes on past the bar (z ${p.pos.z.toFixed(2)}, ${p.speed.toFixed(2)} m/s)`);
  place(-40, -14, 0, -1, false, 0);
  r = run(130, { moveY: 1 }, 20);
  assert.ok(r.bail < 0 && r.vault === 1 && p.pos.z < BAR_Z - 3, 'a low bar is vaulted too');
  place(40.9, -30, 0, -1, false, 0);
  r = run(80, { moveX: -1 }, 20);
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

// The vault as it is drawn by the game's own animation, on foot and on the board.
//  - It has weight in it: his pelvis sinks into the gather, goes well over the bar, and after he is down
//    it sinks again as the landing gives and comes back up past where it was (on foot from a run; on
//    the board onto the deck).
//  - Nothing of him goes through the bar: both feet and both knees go over its top, and his hand is on
//    it while it bears on it. On the board the deck is in his other hand, and neither its nose, its
//    middle nor its tail is under the bar's top as it crosses.
await withSkateRuntime(async ({ THREE, server, player: p, level, CONST }) => {
  p.competitionMode = false; p.endlessDeaths = true;
  const dt = CONST.fixedStep;
  const at = name => { const node = p.group.getObjectByName(name); assert.ok(node, `rig has no ${name}`); p.group.updateWorldMatrix(true, true); return node.getWorldPosition(new THREE.Vector3()); };
  const { RAIL_VAULT_PHASES: P, RAIL_VAULT_OVER_AT: OVER, RAIL_VAULT_DOWN_AT: DOWN, RAIL_VAULT_SECONDS: SECONDS } = await server.ssrLoadModule('/src/animation/railVault.ts');
  assert.ok(SECONDS >= 0.85, `the vault's time budget is a move's, not a hop's (${SECONDS} s)`);
  for (const [label, startZ, skate, speed] of [['run', -12, false, 0], ['standing start', BAR_Z + 0.75, false, 0], ['board', -8, true, 12]]) {
    p.respawn(level, true, false, { position: new THREE.Vector3(0, 0.05, startZ), heading: new THREE.Vector3(0, 0, -1) });
    p.pos.set(0, 0, startZ); p.prevPos.copy(p.pos); p.state = 'ride'; p.grounded = true; p.groundHit = p.queryGround(level);
    p.axisF.set(0, 0, -1); p.axisL.set(-1, 0, 0);
    p.freeSkate = p.skateOn = skate; p.speed = speed; p.walkVelocity.set(0, 0, 0);
    const before = {}, crossed = {}; let hand = Infinity, bearing = 0, started = false, frames = 0, deckLow = Infinity, deckCrossed = 0;
    const hips = []; let began = NaN, ridingBefore = NaN;
    for (let i = 0; i < 400; i++) {
      const state = makeInput(skate ? {} : { moveY: 1 }); p.rawInput = state;
      if (!started) ridingBefore = at('hips').y;
      p.step(dt, state, level); level.update(dt);
      const v = p.railVault;
      if (v && !started) { started = true; began = ridingBefore; }
      if (!started) continue;
      if (v) frames++;
      for (const name of ['socket-foot-left', 'socket-foot-right', 'knee-left', 'knee-right', 'hips']) {
        const q = at(name);
        if (before[name] !== undefined && before[name] > BAR_Z && q.z <= BAR_Z) crossed[name] = q.y - TOP;
        before[name] = q.z;
      }
      hips.push({ t: v ? v.t : Infinity, y: at('hips').y, past: BAR_Z - p.pos.z });
      if (v && v.t > P.gather + 0.07 && v.t < OVER + 0.06) { hand = Math.min(hand, at('socket-grip-left').distanceTo(v.hold)); bearing++; }
      if (skate && v && p.boardG) {
        // The deck against the bar: its nose, its middle and its tail, as each crosses the bar's plane.
        p.boardG.updateWorldMatrix(true, false);
        const middle = p.boardG.getWorldPosition(new THREE.Vector3()), along = new THREE.Vector3(0, 0, 1).transformDirection(p.boardG.matrixWorld);
        for (const [part, reach] of [['nose', 0.85], ['middle', 0], ['tail', -0.85]]) {
          const q = middle.clone().addScaledVector(along, reach * (along.z < 0 ? 1 : -1));
          const key = 'deck ' + part;
          if (before[key] !== undefined && before[key] > BAR_Z && q.z <= BAR_Z) { deckLow = Math.min(deckLow, q.y - TOP); deckCrossed++; }
          before[key] = q.z;
        }
      }
      if (!v && p.pos.z < BAR_Z - 1 && hips.length > frames + 6) break;
    }
    assert.ok(started && !p.isBailing, `${label}: he went over it`);
    for (const name of ['socket-foot-left', 'socket-foot-right', 'knee-left', 'knee-right', 'hips'])
      assert.ok(crossed[name] > 0.02, `${label}: ${name} goes over the bar's top (${crossed[name]?.toFixed(3)} m over it)`);
    assert.ok(bearing >= 6 && hand < 0.14, `${label}: his hand is on the bar while it bears on it (${hand.toFixed(3)} m off its hold, ${bearing} steps)`);
    const low = (from, to) => Math.min(...hips.filter(h => h.t >= from && h.t < to).map(h => h.y));
    const high = (from, to) => Math.max(...hips.filter(h => h.t >= from && h.t < to).map(h => h.y));
    const gather = low(0, P.gather + 0.06), crest = high(P.gather, DOWN), down = hips.findIndex(h => h.t >= OVER && h.past > 0.3 && h.y < crest - 0.2);
    const after = hips.slice(Math.max(0, down)), give = Math.min(...after.map(h => h.y)), giveAt = after.findIndex(h => h.y === give);
    const rebound = Math.max(...after.slice(giveAt).map(h => h.y));
    if (label !== 'standing start') {
      assert.ok(frames >= 51, `${label}: the vault has its time (${frames} steps, ${(frames / 60).toFixed(2)} s)`);
      assert.ok(began - gather > 0.12, `${label}: he sinks into the gather (his pelvis ${(began - gather).toFixed(2)} m under where it rode)`);
      assert.ok(crest - TOP > 0.45, `${label}: his pelvis goes well over the bar (${(crest - TOP).toFixed(2)} m over its top)`);
      assert.ok(began - give > 0.12 && rebound - give > 0.15, `${label}: the landing gives and comes back up (down ${(began - give).toFixed(2)} m under where he rode, back up ${(rebound - give).toFixed(2)} m)`);
    }
    if (skate) {
      assert.ok(p.freeSkate && p.state === 'ride', `${label}: on the board after it (${p.state})`);
      assert.ok(deckCrossed === 3 && deckLow > 0.02, `${label}: the whole of the deck goes over the bar (${deckCrossed} of its nose, middle and tail crossed; lowest ${deckLow.toFixed(2)} m over its top)`);
    }
    console.log(`rail vault, ${label}: ${frames} steps; feet ${crossed['socket-foot-left'].toFixed(2)} and ${crossed['socket-foot-right'].toFixed(2)} m over the bar's top, hand ${hand.toFixed(3)} m off its hold; ` +
      `pelvis ${(began - gather).toFixed(2)} m down in the gather, ${(crest - TOP).toFixed(2)} m over the bar, ${(began - give).toFixed(2)} m down in the landing and ${(rebound - give).toFixed(2)} m back up` +
      (skate ? `; deck ${deckLow.toFixed(2)} m over the bar at its lowest` : ''));
  }
}, { animationScheme: 'D', levelEntry: { id: '__rail_bars', name: data.name, data } });
// Use the published Bone Yard layout too. A trip flag on its low crossbar
// bypasses the vault even when every isolated movement and animation check passes.
await withBlockworksRuntime(async ({ p, l, THREE, tick }) => {
  const approach = (x, mounted) => {
    const heading = new THREE.Vector3(0, 0, -1);
    p.respawn(l, true, true, { position: new THREE.Vector3(x, .05, -49), heading });
    p.freeSkate = p.skateOn = mounted;
    p.speed = mounted ? 15 : 0;
    const input = mounted ? {} : { moveY: 1 };
    let vaulted = false, carried = false;
    for (let frame = 0; frame < 150; frame++) {
      tick(input);
      vaulted ||= !!p.railVault;
      carried ||= p.railVaultCarry > .95;
      if (p.isBailing || (!p.railVault && p.pos.z < -57 && p.grounded)) break;
    }
    return { vaulted, carried, bailed: p.isBailing, crossed: p.pos.z < -57 && p.grounded };
  };
  for (const mounted of [false, true]) {
    const pass = approach(-7, mounted);
    assert.deepEqual(pass, { vaulted: true, carried: mounted, bailed: false, crossed: true },
      `Bone Yard low crossbar, ${mounted ? 'on the board' : 'on foot'}`);
    assert.equal(p.freeSkate, mounted, 'rider keeps the approach mode after landing');
  }
  const clothesline = approach(7, true);
  assert.ok(clothesline.bailed && !clothesline.vaulted, 'Bone Yard high clothesline still causes a wipeout');
}, { modulePath: '/src/levels/bone-yard.ts', source: module => module.BONE_YARD_LEVEL, levelId: 'bone-yard' });
console.log('rail bars: pass');

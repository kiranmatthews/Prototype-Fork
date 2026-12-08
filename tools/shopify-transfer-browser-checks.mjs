import assert from 'node:assert/strict';
import {installShopifyCameraFixture} from './shopify-camera-browser-fixture.mjs';

// The Beach's spines, ridden from the side with a transition: the plaza
// pool's, with coping lines 1.02 m apart, and the spiral bowl's, 0.54 m apart
// with a steep back. Park metres.
const SPINES = {
  long: {x: 13.7, z: 47.39, inward: [-.09, .95], back: 6},
  short: {x: 142.86, z: -39.57, inward: [-.57, .77], back: 6},
};
// Beach lips with no coping behind them: one with a deck at its own height
// behind, and one with the ground 10.7 m below behind it. Ridden from 4 m
// back; `y` is the coping's height, the floor is found under it.
const LIPS = {
  deck: {x: 122.26, z: 65.93, inward: [.62, .78], back: 4, y: 9},
  drop: {x: 186.54, z: -13.11, inward: [-.83, -.55], back: 4, y: 9.04},
};
// The Beach dock corner quarter's fall line, from the plaza.
const QUARTER = {foot: [125.40049, 7, 18.22496], heading: [.553302, 0, .832981]};

/** A page helper: BoneMan stepped at the park's fixed step with its camera,
 * placed on the board rolling at a given pace. */
function installRig() {
  if (window.__rig) return;
  const {native: n, host, controls} = shopifyBoneMan, p = n.player, R = n.diagnostics.riderScale, K = 1 / R;
  const draw = sim.boneManCamera, level = n.level, V = p.pos.constructor;
  const input = Object.assign(Object.create(controls.input), {moveX: 0, moveY: 0, jumpHeld: false, jumpPressed: false, jumpReleased: false,
    grabHeld: false, grabPressed: false, grindHeld: false, grindPressed: false, transferPressed: false, transferHeld: false, lookX: 0, lookY: 0});
  const tick = () => {
    n.step(input); n.frame(input, 0); window.__presentShopifyCamera(draw, host.fixedStep);
    input.jumpPressed = input.jumpReleased = input.grabPressed = input.grindPressed = input.transferPressed = false;
  };
  const ride = (foot, heading, pace) => {
    const at = new V(foot[0] * K, foot[1] * K, foot[2] * K), h = new V(heading[0], 0, heading[2] ?? heading[1]).normalize();
    sim.teleported({x: foot[0], y: foot[1] + host.bodyOffset, z: foot[2], yawDeg: Math.atan2(-h.x, -h.z) * 180 / Math.PI});
    n.frame(input, 0); window.__presentShopifyCamera(draw, host.fixedStep);
    Object.assign(input, {moveX: 0, moveY: 0, grabHeld: false, grindHeld: false}); for (let i = 0; i < 20; i++) tick();
    p.respawn(level, true, true, {position: at, heading: h}); p.pos.copy(at); p.axisF.copy(h); p.axisL.set(h.z, 0, -h.x);
    p.freeSkate = true; p.grounded = true; p.state = 'ride'; p.speed = pace * K;
    p.groundHit = p.queryGround(level, 0, 0, at.y + 1.3 * K); if (p.groundHit) { p.pos.y = p.groundHit.y; p.rideNormal.copy(p.groundHit.normal); }
    p.prevPos.copy(p.pos); p.resetRenderInterpolation(); p.skateMountT = -1; p.sidePose = p.deckPose = p.skatePose = 1; tick();
  };
  window.__rig = {n, p, R, K, input, tick, ride, level, host};
}

/** The Side Pipe Lab's move over a lip, in Shopify's parks. A fresh Cross
 * press and release in a vert hang with the stick over the lip (as it lies on
 * the screen, or straight up) flies BoneMan across a spine onto the far wall,
 * at the plaza pool and at the spiral bowl, early or late in the air; with no
 * spine behind the lip it flies him out onto a deck at the coping's height, or
 * onto ground 10.7 m below. He travels there: no step moves him more than a
 * fifth of a metre. His heading comes round smoothly to the way he lands
 * riding, down the far wall or out over the lip, and he lands so, his stance
 * kept. Without the combo nothing crosses: an air left alone and a release
 * with the stick at rest come back down the wall they left. */
export async function checkShopifySpineTransfer(page) {
  await page.evaluate(installShopifyCameraFixture);
  await page.evaluate(installRig);
  const runs = await page.evaluate(([spines, lips]) => {
    const {n, p, R, input, tick, ride} = window.__rig;
    const run = (S, how, when, pace = 16) => {
      const l = Math.hypot(S.inward[0], S.inward[1]), ix = S.inward[0] / l, iz = S.inward[1] / l;
      const side = () => (p.pos.x * R - S.x) * ix + (p.pos.z * R - S.z) * iz;
      ride([S.x + ix * S.back, S.y ?? 7, S.z + iz * S.back], [-ix, 0, -iz], pace);
      // A trick's score waits in the running combo until the combo is banked.
      const scored = () => p.points + (p.comboPoints ?? 0), count = n.spine.count, exits = n.spine.exits, points = scored();
      const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
      // His drawn heading against the way he lands riding (down the far wall, or out over the lip), and its
      // turn tick by tick from the tick before the release until ten ticks after he lands.
      let pressed = false, aired = 0, landed = null, most = 0, last = '', stance = null, faced = null, aim = null, yaw = null, after = 0, down = 0;
      const turns = [];
      for (let i = 0; i < 420; i++) {
        const air = p.vertAir && !p.grounded;
        if (air) aired++;
        if (air && aired === 1) stance = p.stance;
        const now = !pressed && how !== 'none' && air && (when === 'lip' ? aired === 3 : when === 'top' ? p.vVel < 1.5 : when === 'late' ? p.vVel < -5 : p.vVel < -2);
        if (now) {
          pressed = true;
          const stick = how === 'up' ? {moveX: 0, moveY: 1} : how === 'rest' ? {moveX: 0, moveY: 0} : (() => {
            // Over the lip, read through the camera the player is looking along.
            const tx = -p.vertNormal.x, tz = -p.vertNormal.z, fl = Math.hypot(p.camDir.x, p.camDir.z), fx = p.camDir.x / fl, fz = p.camDir.z / fl;
            const up = tx * fx + tz * fz, right = tz * fx - tx * fz, m = Math.hypot(up, right);
            return {moveX: right / m, moveY: up / m};
          })();
          Object.assign(input, {jumpPressed: true, jumpReleased: true}, stick);
        } else Object.assign(input, {moveX: 0, moveY: 0});
        const before = p.pos.clone();
        tick();
        if (pressed && !landed) most = Math.max(most, Math.hypot(p.pos.x - before.x, p.pos.z - before.z) * R);
        if (n.spine.last) last = n.spine.last;
        const h = n.spine.heading;
        if (pressed && h) aim = Math.atan2(h.x, h.z) - Math.PI;
        if (pressed && after < 10 && yaw !== null) turns.push(wrap(p.visualYaw - yaw));
        yaw = p.visualYaw;
        if (landed) after++;
        if (pressed && aired && !landed && !p.grounded && aim !== null) faced = +Math.abs(wrap(p.visualYaw - aim)).toFixed(2);
        if (aired && p.grounded && !landed) {
          landed = {side: +side().toFixed(2), bail: p.isBailing, ny: +(p.groundHit?.normal.y ?? 1).toFixed(2), stance: p.stance};
          // (the step he lands in is the engine's, which folds a spin into his heading there: it counts toward the settle)
          down = turns.length - 1;
        }
        if (landed && after >= 10) break;
      }
      // Ten ticks after landing: his drawn heading against the way he rides.
      const way = Math.sign(p.speed) || 1, settled = +Math.abs(wrap(p.visualYaw - (Math.atan2(p.axisF.x * way, p.axisF.z * way) - Math.PI))).toFixed(2);
      for (let i = 0; i < 20; i++) tick();
      // (the release can turn him the other way from the half turn he was making: the way round after it, to
      // the landing, is the turn's own and must not go back and forth; after the landing he settles onto the
      // way the board rides, a little)
      const back = turns.slice(1, down), settle = turns.slice(down).reduce((a, t) => a + Math.abs(t), 0);
      return {transfers: n.spine.count - count, exits: n.spine.exits - exits, points: scored() - points, last, most: +most.toFixed(3), settled,
        landed, landErrorDeg: +(n.spine.lastLandingError * 180 / Math.PI).toFixed(1), stanceKept: landed ? landed.stance === stance : null, offBeforeLanding: faced,
        wobble: +(back.reduce((a, t) => a + Math.abs(t), 0) - Math.abs(back.reduce((a, t) => a + t, 0))).toFixed(2),
        sharpest: +Math.max(0, ...turns.map(Math.abs)).toFixed(2), settle: +settle.toFixed(2), out: +side().toFixed(2), bail: p.isBailing, board: n.boarding};
    };
    const {long, short} = spines;
    return {
      stay: run(long, 'none', 'never'), rest: run(long, 'rest', 'top'),
      topScreen: run(long, 'screen', 'top'), lipUp: run(long, 'up', 'lip'), downScreen: run(long, 'screen', 'down'), big: run(long, 'screen', 'top', 19),
      shortTop: run(short, 'screen', 'top'), shortUp: run(short, 'up', 'lip'), lateShort: run(short, 'screen', 'late'),
      deck: run(lips.deck, 'screen', 'top'), drop: run(lips.drop, 'screen', 'top'), lateDeck: run(lips.deck, 'screen', 'late'),
    };
  }, [SPINES, LIPS]);
  const text = JSON.stringify(runs);
  for (const name of ['stay', 'rest']) {
    const run = runs[name];
    assert.ok(run.transfers === 0 && run.exits === 0 && run.landed && run.landed.side > 0 && !run.bail,
      `${name}: without the combo he comes back down the wall he left: ${text}`);
  }
  for (const name of ['topScreen', 'lipUp', 'downScreen', 'big', 'shortTop', 'shortUp', 'lateShort']) {
    const run = runs[name];
    assert.ok(run.transfers === 1 && run.points >= 250, `${name}: the combo takes him over the spine and scores it: ${text}`);
    assert.ok(run.landed && run.landed.side < -.5 && run.out < -1 && !run.landed.bail && !run.bail && run.board,
      `${name}: he lands past the far coping and rides away into the far bowl on his board: ${text}`);
    assert.ok(run.most < .2, `${name}: he flies across, no step a teleport: ${text}`);
    assert.ok(run.stanceKept && run.offBeforeLanding < (name.startsWith('late') ? .3 : .15) && run.settled < .1,
      `${name}: he comes down facing down the far wall, his stance kept, and rides on facing the way he goes: ${text}`);
    assert.ok(run.wobble < .1 && run.sharpest < .5 && run.settle < .3, `${name}: his heading turns onto it smoothly, one way, with no whip: ${text}`);
  }
  for (const name of ['deck', 'drop', 'lateDeck']) {
    const run = runs[name];
    assert.ok(run.exits === 1 && run.transfers === 0, `${name}: with no spine behind the lip the combo takes him out over it: ${text}`);
    assert.ok(run.landed && run.landed.side < -.3 && !run.landed.bail && !run.bail && run.board, `${name}: he lands beyond the lip on his board: ${text}`);
    assert.ok(run.stanceKept && run.offBeforeLanding < (name.startsWith('late') ? .3 : .15) && run.settled < .1,
      `${name}: he comes down facing out over the lip, his stance kept, and rides on facing the way he goes: ${text}`);
    assert.ok(run.wobble < .1 && run.sharpest < .5 && run.settle < .3, `${name}: his heading turns onto it smoothly, one way, with no whip: ${text}`);
  }
  return runs;
}

/** Through a vert air BoneMan turns half round, as Shopify's skater does, and
 * comes back down the wall facing down it: nothing relabels the landing, he
 * does not swing round on the wall after it, and he lands clean. A grab held
 * through the turn keeps it; a spin of the player's own takes it over; an air
 * drifting along the coping is left to the engine. */
export async function checkShopifyAirTurn(page) {
  await page.evaluate(installShopifyCameraFixture);
  await page.evaluate(installRig);
  const runs = await page.evaluate(([Q, S]) => {
    const {n, p, input, tick, ride} = window.__rig;
    const vert = (hold, skew = 0) => {
      if (skew) {
        // Up the plaza pool wall off its fall line: the air drifts along the coping.
        const l = Math.hypot(S.inward[0], S.inward[1]), ix = S.inward[0] / l, iz = S.inward[1] / l;
        const c = Math.cos(skew * Math.PI / 180), s = Math.sin(skew * Math.PI / 180);
        ride([S.x + ix * S.back, 7, S.z + iz * S.back], [-ix * c - iz * s, 0, -iz * c + ix * s], 16);
      } else {
        const foot = [Q.foot[0] - 4 * Q.heading[0], Q.foot[1], Q.foot[2] - 4 * Q.heading[2]];
        ride(foot, Q.heading, 16);
      }
      const count = n.airTurn.count;
      let aired = 0, launchYaw = null, launchStance = null, last = null, landed = null, after = null, grabbing = 0, spin = 0;
      for (let i = 0; i < 400; i++) {
        const air = p.vertAir && !p.grounded;
        if (air && !aired) { launchYaw = p.visualYaw; launchStance = p.stance; if (hold === 'grab') input.grabPressed = true; }
        if (air) aired++;
        if (aired && !landed) {
          input.grabHeld = hold === 'grab';
          input.moveX = hold === 'spin' && aired > 10 && aired < 32 || hold === 'lateSpin' && aired > 30 && aired < 46 ? 1 : 0;
        }
        tick();
        if (aired && !p.grounded) { if (p.grabbing) grabbing++; spin = Math.max(spin, Math.abs(p.grabSpinAngle)); }
        if (aired && !p.grounded) last = {yaw: p.visualYaw, turned: n.airTurn.angle, stance: p.stance,
          // facing down the wall: the drawn heading for travel into the bowl
          off: Math.abs(Math.atan2(Math.sin(p.visualYaw - Math.atan2(p.vertNormal.x, p.vertNormal.z) + Math.PI), Math.cos(p.visualYaw - Math.atan2(p.vertNormal.x, p.vertNormal.z) + Math.PI)))};
        if (aired && p.grounded && !landed) landed = {yaw: p.visualYaw, stance: p.stance, bail: p.isBailing};
        if (landed) break;
      }
      Object.assign(input, {grabHeld: false, moveX: 0});
      const settled = p.visualYaw;
      for (let i = 0; i < 10; i++) tick();
      after = {drift: Math.abs(Math.atan2(Math.sin(p.visualYaw - settled), Math.cos(p.visualYaw - settled)))};
      for (let i = 0; i < 20; i++) tick();
      return {turns: n.airTurn.count - count, turnedBeforeLanding: +(last?.turned ?? 0).toFixed(2), offDownWall: last ? +last.off.toFixed(2) : null,
        stanceKept: landed ? landed.stance === launchStance : null, settleAfter: +after.drift.toFixed(3), grabbing, spin: +spin.toFixed(2),
        landed, bail: p.isBailing, board: n.boarding};
    };
    return {plain: vert('none'), grab: vert('grab'), spin: vert('spin'), lateSpin: vert('lateSpin'), drift: vert('none', 15)};
  }, [QUARTER, SPINES.long]);
  const text = JSON.stringify(runs);
  for (const name of ['plain', 'grab']) {
    const run = runs[name];
    assert.ok(run.turns === 1 && run.turnedBeforeLanding > 2 && run.offDownWall < .1, `${name}: he turns round through the air to face down the wall: ${text}`);
    assert.ok(run.landed && !run.landed.bail && !run.bail && run.board && run.stanceKept, `${name}: he lands facing down the wall, nothing relabelled, clean: ${text}`);
    assert.ok(run.settleAfter < .1, `${name}: he does not swing round on the wall after landing: ${text}`);
  }
  assert.ok(runs.plain.grabbing === 0, 'plain vert air triggers zero automatic grabs: ' + text);
  assert.ok(runs.grab.grabbing > 10, 'the grab he asks for is his through the turned air: ' + text);
  assert.ok(runs.spin.turns === 1 && runs.spin.spin > 1 && runs.spin.turnedBeforeLanding < .05 && runs.spin.landed && !runs.spin.landed.bail && !runs.spin.bail,
    'a spin of his own takes the turn back out and lands as his own: ' + text);
  // (the landing settle lets a late spin go a quarter second before touchdown, and it snaps back to none)
  assert.ok(runs.lateSpin.turns === 1 && runs.lateSpin.spin > .5 && runs.lateSpin.landed && !runs.lateSpin.landed.bail && !runs.lateSpin.bail &&
    runs.lateSpin.offDownWall < .1 && runs.lateSpin.stanceKept && runs.lateSpin.settleAfter < .1,
    'a spin of his own made late in the air lands as his own, facing down the wall, with no swing after: ' + text);
  assert.ok(runs.spin.settleAfter < .1 && runs.spin.stanceKept, 'a half turn of his own lands him riding on, with no swing after: ' + text);
  assert.ok(runs.drift.turns === 1 && runs.drift.turnedBeforeLanding > .15 && runs.drift.landed && !runs.drift.bail && runs.drift.settleAfter < .15,
    'an angled carve drifting along the coping still turns smoothly along its landing parabola: ' + text);
  return runs;
}

/** Through a board air off anything but vert, BoneMan's board lines up with
 * its flight as Shopify's does and turns flush with the ground before his
 * wheels meet it. An ollie's air is all inside Shopify's last 0.6 s, so its
 * board stays flush with the plaza throughout. A long launch up off the plaza
 * pitches nose up as he rises; a long fall onto it noses down as he falls. */
export async function checkShopifyAirAttitude(page) {
  await page.evaluate(installShopifyCameraFixture);
  await page.evaluate(installRig);
  const runs = await page.evaluate(() => {
    const {n, p, K, input, tick, ride} = window.__rig;
    const yaw = 67.5 * Math.PI / 180, heading = [-Math.sin(yaw), 0, -Math.cos(yaw)], plaza = [125.324, 7.05, 14.6];
    const fly = (how) => {
      ride(plaza, heading, how.pace);
      for (let i = 0; i < 6; i++) tick();
      if (how.ollie) { input.jumpHeld = true; input.jumpPressed = true; tick(); input.jumpHeld = false; input.jumpReleased = true; }
      else {
        // Thrown into a board air: up off the plaza, or from high over it.
        p.pos.y += how.height * K; p.vVel = how.up * K;
        p.state = 'air'; p.grounded = false; p.airFromSkate = true; p.airGrav = 'board'; p.floatAir = false;
        p.prevPos.copy(p.pos).addScaledVector(p.axisF, -p.speed * (1 / 60)); p.resetRenderInterpolation();
      }
      const count = n.airAttitude.count;
      let aired = 0, most = 0, least = 0, last = null, landed = null;
      for (let i = 0; i < 240; i++) {
        tick();
        const air = !p.grounded && p.state === 'air';
        if (air) {
          aired++;
          const vx = p.pos.x - p.prevPos.x, vz = p.pos.z - p.prevPos.z, l = Math.hypot(vx, vz) || 1;
          const up = p.alignNormal.clone().normalize();
          // nose up is the up leaning back against his travel
          const pitch = Math.atan2(-(up.x * vx + up.z * vz) / l, up.y) * 180 / Math.PI;
          if (p.vVel > 0) most = Math.max(most, pitch); else least = Math.min(least, pitch);
          last = {up, pose: p.alignPose};
        }
        if (aired && p.grounded && !landed) {
          const ground = (p.groundHit?.normal ?? p.rideNormal).clone().normalize();
          landed = {error: +(last.up.angleTo(ground) * 180 / Math.PI).toFixed(1), pose: last.pose, bail: p.isBailing};
        }
        if (landed) break;
      }
      for (let i = 0; i < 20; i++) tick();
      return {lined: n.airAttitude.count - count, aired, noseUp: +most.toFixed(1), noseDown: +least.toFixed(1), landed, bail: p.isBailing, board: n.boarding};
    };
    return {ollie: fly({pace: 9, ollie: true}), launch: fly({pace: 8, height: .3, up: 9}), fall: fly({pace: 8, height: 12.5, up: 0})};
  });
  const text = JSON.stringify(runs);
  assert.ok(runs.launch.lined === 1 && runs.launch.noseUp > 3, 'launched up off the plaza, his board noses up with the flight: ' + text);
  assert.ok(runs.fall.lined === 1 && runs.fall.noseDown < -2, 'falling onto the plaza, his board noses down with the fall: ' + text);
  for (const name of ['ollie', 'launch', 'fall']) {
    const run = runs[name];
    assert.ok(run.lined === 1 && run.landed && run.landed.error < 4 && !run.landed.bail && !run.bail && run.board, `${name}: his wheels meet the ground flush, and he rides away: ${text}`);
  }
  return runs;
}

/** Coming back down from vert with a grab or a spin still held, the board
 * comes back under him; and on foot he lands a drop of 18 m. */
export async function checkShopifyLandings(page) {
  await page.evaluate(installShopifyCameraFixture);
  await page.evaluate(installRig);
  const runs = await page.evaluate(Q => {
    const {n, p, R, K, input, tick, ride} = window.__rig;
    const vert = hold => {
      const foot = [Q.foot[0] - 4 * Q.heading[0], Q.foot[1], Q.foot[2] - 4 * Q.heading[2]];
      ride(foot, Q.heading, 15);
      let aired = false, landed = null, grabbed = false, spun = 0;
      for (let i = 0; i < 400; i++) {
        const air = p.vertAir && !p.grounded;
        if (air && !aired) { aired = true; if (hold.includes('grab')) input.grabPressed = true; }
        // The player keeps holding through the landing.
        if (aired && !landed) { input.grabHeld = hold.includes('grab'); input.moveX = hold.includes('spin') ? 1 : 0; }
        tick();
        grabbed ||= p.grabbing; if (air) spun = Math.max(spun, Math.abs(p.grabSpinAngle ?? 0));
        if (aired && p.grounded && !landed) landed = {bail: p.isBailing};
        if (landed) break;
      }
      Object.assign(input, {grabHeld: false, moveX: 0}); for (let i = 0; i < 20; i++) tick();
      return {aired, grabbed, spun: Math.round(spun * 180 / Math.PI), landed, bail: p.isBailing};
    };
    const result = {grab: vert('grab'), spin: vert('spin')};
    // On foot, from 18 m above the plaza.
    sim.teleported({x: 125.324, y: 7.05 + window.__rig.host.bodyOffset, z: 14.6, yawDeg: 67.5}); n.frame(input, 0); for (let i = 0; i < 30; i++) tick();
    p.pos.y += 18 * K; p.prevPos.copy(p.pos); p.grounded = false; p.state = 'air'; p.vVel = 0; p.airGrav = 'foot'; p.airFromSkate = false; p.resetRenderInterpolation();
    let landed = null;
    for (let i = 0; i < 300 && !landed; i++) { tick(); if (p.grounded) landed = {bail: p.isBailing}; }
    for (let i = 0; i < 30; i++) tick();
    result.drop = {landed, bail: p.isBailing};
    return result;
  }, QUARTER);
  const text = JSON.stringify(runs);
  assert.ok(runs.grab.aired && runs.grab.grabbed && runs.grab.landed && !runs.grab.bail, 'a grab held into a vert landing lets go in time: ' + text);
  assert.ok(runs.spin.aired && runs.spin.spun >= 180 && runs.spin.landed && !runs.spin.bail, 'a spin held into a vert landing settles onto his line: ' + text);
  assert.ok(runs.drop.landed && !runs.drop.bail, 'on foot he lands a drop of 18 m: ' + text);
  return runs;
}

/** A grind that runs out of speed up a rail slides back down it, backwards. */
export async function checkShopifyGrindSlideBack(page) {
  await page.evaluate(installShopifyCameraFixture);
  await page.evaluate(installRig);
  const run = await page.evaluate(() => {
    const {n, p, R, input, tick} = window.__rig, host = window.__rig.host;
    // The Beach crane boom, a 33 degree climb, from its foot at 6 m/s.
    const rail = n.level.rails.find(r => /crane_boom/.test(r.object?.name ?? ''));
    if (!rail) return null;
    const L = rail.totalLength, start = rail.pointAt(0), end = rail.pointAt(L), up = end.y > start.y;
    const t0 = up ? L * .1 : L * .9, at = rail.pointAt(t0), dir = rail.tangentAt(t0).clone(); if (!up) dir.negate();
    sim.teleported({x: at.x * R, y: (at.y + .18) * R + host.bodyOffset, z: at.z * R, yawDeg: Math.atan2(-dir.x, -dir.z) * 180 / Math.PI});
    n.frame(input, 0); p.mountBoardFromFoot(); p.pos.copy(at); p.pos.y += .18; p.axisF.copy(dir).setY(0).normalize(); p.speed = 6 / R;
    p.grounded = false; p.state = 'air'; p.airFromSkate = true; p.airGrav = 'board'; p.vVel = -1;
    Object.assign(input, {grindHeld: true, grindPressed: true});
    const count = n.slideBack?.count ?? 0;
    let caught = null, peak = -Infinity, slowest = Infinity, back = null, offY = null;
    for (let i = 0; i < 400; i++) {
      tick(); input.grindHeld = p.state === 'grind';
      if (p.state === 'grind') {
        caught ??= p.grindDir; peak = Math.max(peak, p.pos.y * R); slowest = Math.min(slowest, p.grindVel * R);
        if (p.grindDir !== caught && !back) back = {y: +(p.pos.y * R).toFixed(2)};
      } else if (caught !== null) { offY = +(p.pos.y * R).toFixed(2); break; }
    }
    input.grindHeld = false; for (let i = 0; i < 30; i++) tick();
    return {slides: (n.slideBack?.count ?? 0) - count, back, peak: +peak.toFixed(2), slowest: +slowest.toFixed(2), offY, bail: p.isBailing};
  });
  const text = JSON.stringify(run);
  assert.ok(run, 'the Beach has its crane boom rail');
  assert.ok(run.slides === 1 && run.back && run.slowest < 1.5, 'he stalls on the climb and the grind turns back: ' + text);
  assert.ok(run.offY !== null && run.offY < run.peak - 1 && !run.bail, 'he slides back down and leaves the rail at its foot: ' + text);
  return run;
}

import assert from 'node:assert/strict';
import {installShopifyCameraFixture} from './shopify-camera-browser-fixture.mjs';

// The Beach's spines, ridden from the side with a transition: the plaza
// pool's, with coping lines 1.02 m apart, and the spiral bowl's, 0.54 m apart
// with a steep back. Park metres.
const SPINES = {
  long: {x: 13.7, z: 47.39, inward: [-.09, .95], back: 6},
  short: {x: 142.86, z: -39.57, inward: [-.57, .77], back: 6},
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

/** BoneMan crosses the Beach's spines from a vert air: with R2, and with Cross
 * released with the stick toward the far bowl as it lies on screen, as in the
 * main game. In vert air the camera swings out to the side of the wall, so
 * the far bowl seldom lies straight up the stick. He goes over the top and
 * rides out on the far side; on a long air he front flips. */
export async function checkShopifySpineTransfer(page) {
  await page.evaluate(installShopifyCameraFixture);
  await page.evaluate(installRig);
  const runs = await page.evaluate(spines => {
    const {n, p, R, input, tick, ride} = window.__rig;
    const run = (S, how, pace) => {
      const l = Math.hypot(S.inward[0], S.inward[1]), ix = S.inward[0] / l, iz = S.inward[1] / l;
      const side = () => (p.pos.x * R - S.x) * ix + (p.pos.z * R - S.z) * iz;
      ride([S.x + ix * S.back, 7, S.z + iz * S.back], [-ix, 0, -iz], pace);
      // A trick's score waits in the running combo until the combo is banked.
      const scored = () => p.points + (p.comboPoints ?? 0), count = n.spine?.count ?? 0, points = scored();
      let pressed = false, aired = false, landed = null;
      for (let i = 0; i < 400; i++) {
        const air = p.vertAir && !p.grounded;
        if (air) aired = true;
        // Near the top of the rise.
        if (air && !pressed && p.vVel < 6.4) {
          pressed = true;
          if (how === 'r2') input.transferPressed = true;
          else {
            // Over the lip, read through the camera the player is looking along.
            const tx = -p.vertNormal.x, tz = -p.vertNormal.z, fl = Math.hypot(p.camDir.x, p.camDir.z), fx = p.camDir.x / fl, fz = p.camDir.z / fl;
            const up = tx * fx + tz * fz, right = tz * fx - tx * fz, m = Math.hypot(up, right);
            Object.assign(input, {jumpPressed: true, jumpReleased: true, moveX: right / m, moveY: up / m});
          }
        } else Object.assign(input, {moveX: 0, moveY: 0});
        tick();
        if (aired && p.grounded && !landed) landed = {side: +side().toFixed(2), bail: p.isBailing};
        if (landed) break;
      }
      for (let i = 0; i < 30; i++) tick();
      return {transfers: (n.spine?.count ?? 0) - count, points: scored() - points, flipped: n.spine?.flipped ?? false, landed,
        out: +side().toFixed(2), bail: p.isBailing, board: n.boarding};
    };
    const {long, short} = spines;
    return {r2: run(long, 'r2', 16), cross: run(long, 'cross', 16), flip: run(long, 'r2', 20),
      shortR2: run(short, 'r2', 16), shortCross: run(short, 'cross', 16)};
  }, SPINES);
  const text = JSON.stringify(runs);
  for (const [name, run] of Object.entries(runs)) {
    assert.ok(run.transfers === 1 && run.points >= 250, `${name}: he transfers over the spine and scores it: ${text}`);
    assert.ok(run.landed && run.landed.side < -.5 && run.out < -1 && !run.landed.bail && !run.bail && run.board,
      `${name}: he lands beyond the far coping and rides away on his board: ${text}`);
  }
  assert.ok(!runs.r2.flipped && runs.flip.flipped, 'a long air over the spine takes a front flip with it, a short one does not: ' + text);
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

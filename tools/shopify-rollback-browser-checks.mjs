import assert from 'node:assert/strict';
import {installShopifyCameraFixture} from './shopify-camera-browser-fixture.mjs';

// The Beach dock corner quarter's fall line, from the plaza. Park metres.
const QUARTER = {foot: [125.40049, 7, 18.22496], heading: [.553302, 0, .832981]};

/** Rolled up the Beach dock corner quarter too slowly to reach its lip,
 * BoneMan slows to a stop on the wall and rolls back down it riding
 * backwards, as Shopify's skater does, instead of being kicked round at
 * 2 m/s; a stick held up the wall all the while does not brake him on the way
 * down. Stepped at the park's fixed step. */
export async function checkShopifyWallRollBack(page) {
  await page.evaluate(installShopifyCameraFixture);
  const runs = await page.evaluate(Q => {
    const {native: n, host, controls} = shopifyBoneMan, p = n.player, R = n.diagnostics.riderScale, K = 1 / R, draw = sim.boneManCamera, level = n.level, V = p.pos.constructor;
    const input = Object.assign(Object.create(controls.input), {moveX: 0, moveY: 0, jumpHeld: false, jumpPressed: false, jumpReleased: false,
      grabHeld: false, grabPressed: false, grindHeld: false, grindPressed: false, transferPressed: false, transferHeld: false, lookX: 0, lookY: 0});
    const tick = () => { n.step(input); n.frame(input, 0); window.__presentShopifyCamera(draw, host.fixedStep); input.jumpPressed = input.jumpReleased = false; };
    const h = new V(Q.heading[0], 0, Q.heading[2]).normalize();
    const run = (pace, stick = 0) => {
      const foot = [Q.foot[0] - 4 * h.x, Q.foot[1], Q.foot[2] - 4 * h.z], at = new V(foot[0] * K, foot[1] * K, foot[2] * K);
      sim.teleported({x: foot[0], y: foot[1] + host.bodyOffset, z: foot[2], yawDeg: Math.atan2(-h.x, -h.z) * 180 / Math.PI});
      n.frame(input, 0); window.__presentShopifyCamera(draw, host.fixedStep);
      Object.assign(input, {moveX: 0, moveY: 0}); for (let i = 0; i < 20; i++) tick();
      p.respawn(level, true, true, {position: at, heading: h}); p.pos.copy(at); p.axisF.copy(h); p.axisL.set(h.z, 0, -h.x);
      p.freeSkate = true; p.grounded = true; p.state = 'ride'; p.speed = pace * K;
      p.groundHit = p.queryGround(level, 0, 0, at.y + 1.3 * K); if (p.groundHit) { p.pos.y = p.groundHit.y; p.rideNormal.copy(p.groundHit.normal); }
      p.prevPos.copy(p.pos); p.resetRenderInterpolation(); p.skateMountT = -1; p.sidePose = p.deckPose = p.skatePose = 1; tick();
      const floor = p.pos.y, count = n.rollBack?.count ?? 0;
      // His drawn facing: the travel yaw and the quarter turn of his stance.
      const facing = () => p.visualYaw + p.stance * Math.PI / 2 * p.sidePose;
      let peak = 0, slowest = Infinity, jolt = 0, turn = 0, last = null, lastFacing = facing(), down = false, bail = false, out = 0;
      for (let i = 0; i < 160; i++) {
        // Some players hold the stick up the wall throughout.
        input.moveY = stick;
        tick();
        const rise = (p.pos.y - floor) * R, v = n.velocity.clone().multiplyScalar(R), speed = v.length();
        bail ||= p.isBailing;
        if (rise > .05 && p.grounded) {
          peak = Math.max(peak, rise); slowest = Math.min(slowest, speed);
          // How much his velocity changes in one frame round the stop, its
          // direction included: the old turn kicked him round at 1-2 m/s.
          if (last !== null && Math.min(speed, last.length()) < 2.5) jolt = Math.max(jolt, v.distanceTo(last));
          const f = facing(), d = Math.abs(Math.atan2(Math.sin(f - lastFacing), Math.cos(f - lastFacing)));
          turn = Math.max(turn, d);
          last = v;
        } else if (peak > .3) { down = true; out = speed; break; }
        lastFacing = facing();
      }
      input.moveY = 0;
      for (let i = 0; i < 20; i++) tick();
      return {rollBacks: (n.rollBack?.count ?? 0) - count, peak: +peak.toFixed(2), slowest: +slowest.toFixed(2), jolt: +jolt.toFixed(2),
        turn: Math.round(turn * 180 / Math.PI), down, out: +out.toFixed(2), bail: bail || p.isBailing, board: n.boarding};
    };
    return {slow: run(7), steep: run(10), held: run(8, 1)};
  }, QUARTER);
  const text = JSON.stringify(runs);
  for (const [name, run] of Object.entries(runs)) {
    assert.ok(run.rollBacks === 1 && run.slowest < .3, `${name}: he slows to a stop on the wall: ${text}`);
    // One frame of the park can hold two of his steps of slowing; the old
    // turn kicked his velocity round by more than 2 m/s.
    assert.ok(run.jolt < 1.5, `${name}: his velocity changes smoothly through the stop, with no kick back down: ${text}`);
    assert.ok(run.turn < 20, `${name}: he rolls back down riding backwards, without turning round: ${text}`);
    assert.ok(run.down && run.out > 3 && !run.bail && run.board, `${name}: he rolls down off the wall on his board, gathering speed: ${text}`);
  }
  return runs;
}

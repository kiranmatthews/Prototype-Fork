import assert from 'node:assert/strict';
import {installShopifyCameraFixture} from './shopify-camera-browser-fixture.mjs';

// The Beach globe plaza's long freestanding rail, 0.62 m over the plaza at its
// middle, where the plaza is level for 3 m on one side.
const RAIL = {name: 'grind_Skate Rail.011', back: 3};

/** On foot BoneMan goes over a freestanding rail, hand to it: run at, and from
 * a hop that meets it below its top, which carried him through it. On the
 * board the rail keeps its rules. Stepped at the park's fixed step. */
export async function checkShopifyRailHop(page) {
  await page.evaluate(installShopifyCameraFixture);
  const runs = await page.evaluate(S => {
    const {native: n, host, controls} = shopifyBoneMan, p = n.player, R = n.diagnostics.riderScale, K = 1 / R, draw = sim.boneManCamera, level = n.level, V = p.pos.constructor;
    const input = Object.assign(Object.create(controls.input), {moveX: 0, moveY: 0, jumpHeld: false, jumpPressed: false, jumpReleased: false,
      grabHeld: false, grabPressed: false, grindHeld: false, grindPressed: false, transferPressed: false, transferHeld: false, lookX: 0, lookY: 0});
    const tick = () => { n.step(input); n.frame(input, 0); window.__presentShopifyCamera(draw, host.fixedStep); input.jumpPressed = input.jumpReleased = false; };
    const rail = level.rails.filter(r => r.object.name === S.name).sort((a, b) => b.totalLength - a.totalLength)[0];
    if (!rail) return null;
    const L = rail.totalLength, mid = rail.pointAt(L / 2), tangent = rail.tangentAt(L / 2), l = Math.hypot(tangent.x, tangent.z);
    const px = tangent.z / l, pz = -tangent.x / l, heading = new V(-px, 0, -pz);
    const side = () => ((p.pos.x - mid.x) * px + (p.pos.z - mid.z) * pz) * R;
    const stand = () => {
      p.pos.set(mid.x + px * S.back * K, mid.y + 1, mid.z + pz * S.back * K);
      const floor = p.queryGround(level, 0, 0, mid.y + 1).y;
      sim.teleported({x: p.pos.x * R, y: floor * R + host.bodyOffset, z: p.pos.z * R, yawDeg: Math.atan2(-heading.x, -heading.z) * 180 / Math.PI});
      n.frame(input, 0); window.__presentShopifyCamera(draw, host.fixedStep);
      Object.assign(input, {moveX: 0, moveY: 0}); for (let i = 0; i < 40; i++) tick();
      return floor;
    };
    const follow = (floor, ticks) => {
      let vaulted = null, crossed = null;
      for (let i = 0; i < ticks; i++) {
        // Well past it, the stick is let go.
        if (side() < -1.2) Object.assign(input, {moveX: 0, moveY: 0});
        tick();
        if (p.railVault && !vaulted) vaulted = {air: !p.grounded};
        if (crossed === null && side() < 0) crossed = {vaulting: !!p.railVault, feet: +((p.pos.y - floor) * R).toFixed(2), board: n.boarding};
      }
      Object.assign(input, {moveX: 0, moveY: 0}); for (let i = 0; i < 20; i++) tick();
      return {vaulted, crossed, out: +side().toFixed(2), bail: p.isBailing, board: n.boarding};
    };
    const result = {over: +((mid.y - stand()) * R).toFixed(2)};
    // On foot, running at it.
    let floor = stand(); input.moveY = 1;
    result.run = follow(floor, 120);
    // On foot, a hop rising into it with his feet 0.12 m under its top, 0.7 m short of it.
    floor = stand();
    p.pos.set(mid.x + px * .7 * K, floor + .5 * K, mid.z + pz * .7 * K); p.prevPos.copy(p.pos);
    p.axisF.copy(heading); p.speed = 5.6 * K; p.walkVelocity?.set(heading.x * 5.6 * K, 0, heading.z * 5.6 * K);
    p.grounded = false; p.state = 'air'; p.vVel = K; p.airGrav = 'foot'; p.airFromSkate = false; p.resetRenderInterpolation();
    input.moveY = 1;
    result.hop = follow(floor, 90);
    // On the board, rolling at it at 5 m/s.
    floor = stand();
    const at = new V(p.pos.x, floor, p.pos.z);
    p.respawn(level, true, true, {position: at, heading}); p.pos.copy(at); p.axisF.copy(heading); p.axisL.set(heading.z, 0, -heading.x);
    p.freeSkate = true; p.grounded = true; p.state = 'ride'; p.speed = 5 * K;
    p.groundHit = p.queryGround(level, 0, 0, at.y + 1.3 * K); if (p.groundHit) { p.pos.y = p.groundHit.y; p.rideNormal.copy(p.groundHit.normal); }
    p.prevPos.copy(p.pos); p.resetRenderInterpolation(); p.skateMountT = -1; p.sidePose = p.deckPose = p.skatePose = 1;
    result.board = follow(floor, 90);
    result.freeRails = n.freeRails;
    return result;
  }, RAIL);
  const text = JSON.stringify(runs);
  assert.ok(runs, `the Beach has its ${RAIL.name}: ${text}`);
  assert.ok(runs.freeRails > 0, 'some of Shopify\'s rails stand free: ' + text);
  for (const name of ['run', 'hop']) {
    const run = runs[name];
    assert.ok(run.vaulted && run.crossed?.vaulting && !run.crossed.board, `${name}: on foot, he goes over the rail with a hand on it, not through it: ${text}`);
    assert.ok(run.out < -1 && !run.bail && !run.board, `${name}: he lands beyond it on his feet: ${text}`);
  }
  assert.ok(runs.hop.vaulted.air, 'a hop that meets the rail below its top becomes the vault in the air: ' + text);
  assert.ok(!runs.board.vaulted && runs.board.out > 0 && runs.board.board, 'on the board the rail keeps its rules: ' + text);
  return runs;
}

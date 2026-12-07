import assert from 'node:assert/strict';
import {installShopifyCameraFixture} from './shopify-camera-browser-fixture.mjs';

// The Beach globe plaza's long freestanding rail, 0.62 m over the plaza at its
// middle, where the plaza is level for 3 m on one side; and the handrail
// beside the plaza's ramp, 0.93 m over it (1.5 of BoneMan's metres), over his
// hitbox and the engine's own hop. Lengths in Shopify's metres.
const LOW = {name: 'grind_Skate Rail.011', length: 26.5, back: 3};
const TALL = {name: 'grind_Skate Rail.011', length: 25.9, back: 3.5};

/** BoneMan goes over a freestanding rail, hand to it: run at, from a hop that
 * meets it below its top, which carried him through it, and rolled at on the
 * board with the deck in his other hand, as in the main game. The handrails
 * Shopify built for its own rider stand at his chest, higher than the engine
 * looks for a rail in his way: he goes over those too, where he ran through
 * them. Shopify's camera sees through the rail while he does. Stepped at the
 * park's fixed step. */
export async function checkShopifyRailHop(page) {
  await page.evaluate(installShopifyCameraFixture);
  const runs = await page.evaluate(([LOW, TALL]) => {
    const {native: n, host, controls} = shopifyBoneMan, p = n.player, R = n.diagnostics.riderScale, K = 1 / R, draw = sim.boneManCamera, level = n.level, V = p.pos.constructor;
    const input = Object.assign(Object.create(controls.input), {moveX: 0, moveY: 0, jumpHeld: false, jumpPressed: false, jumpReleased: false,
      grabHeld: false, grabPressed: false, grindHeld: false, grindPressed: false, transferPressed: false, transferHeld: false, lookX: 0, lookY: 0});
    const tick = () => { n.step(input); n.frame(input, 0); window.__presentShopifyCamera(draw, host.fixedStep); input.jumpPressed = input.jumpReleased = false; };
    const pick = S => {
      const rail = level.rails.filter(r => r.object.name === S.name).sort((a, b) => Math.abs(a.totalLength * R - S.length) - Math.abs(b.totalLength * R - S.length))[0];
      if (!rail || Math.abs(rail.totalLength * R - S.length) > .3) return null;
      const L = rail.totalLength, mid = rail.pointAt(L / 2), tangent = rail.tangentAt(L / 2), l = Math.hypot(tangent.x, tangent.z);
      return {S, rail, mid, px: tangent.z / l, pz: -tangent.x / l};
    };
    let at = null;
    const side = () => ((p.pos.x - at.mid.x) * at.px + (p.pos.z - at.mid.z) * at.pz) * R;
    const stand = () => {
      const {S, mid, px, pz} = at, heading = new V(-px, 0, -pz);
      p.pos.set(mid.x + px * S.back * K, mid.y + 1, mid.z + pz * S.back * K);
      const floor = p.queryGround(level, 0, 0, mid.y + 1).y;
      sim.teleported({x: p.pos.x * R, y: floor * R + host.bodyOffset, z: p.pos.z * R, yawDeg: Math.atan2(-heading.x, -heading.z) * 180 / Math.PI});
      n.frame(input, 0); window.__presentShopifyCamera(draw, host.fixedStep);
      Object.assign(input, {moveX: 0, moveY: 0}); for (let i = 0; i < 40; i++) tick();
      return floor;
    };
    const roll = (floor, pace) => {
      const heading = new V(-at.px, 0, -at.pz), from = new V(p.pos.x, floor, p.pos.z);
      p.respawn(level, true, true, {position: from, heading}); p.pos.copy(from); p.axisF.copy(heading); p.axisL.set(heading.z, 0, -heading.x);
      p.freeSkate = true; p.grounded = true; p.state = 'ride'; p.speed = pace * K;
      p.groundHit = p.queryGround(level, 0, 0, from.y + 1.3 * K); if (p.groundHit) { p.pos.y = p.groundHit.y; p.rideNormal.copy(p.groundHit.normal); }
      p.prevPos.copy(p.pos); p.resetRenderInterpolation(); p.skateMountT = -1; p.sidePose = p.deckPose = p.skatePose = 1;
    };
    const follow = (floor, ticks) => {
      let vaulted = null, crossed = null, clear = false, highest = 0;
      for (let i = 0; i < ticks; i++) {
        // Well past it, the stick is let go.
        if (side() < -1.2) Object.assign(input, {moveX: 0, moveY: 0});
        tick();
        if (p.railVault && !vaulted) vaulted = {air: !p.grounded, skate: p.railVault.skate, at: +side().toFixed(2)};
        if (p.railVault) { clear ||= n.armFraming.clear; highest = Math.max(highest, (p.pos.y - floor) * R); }
        if (crossed === null && side() < 0) crossed = {vaulting: !!p.railVault, feet: +((p.pos.y - floor) * R).toFixed(2), board: n.boarding};
      }
      Object.assign(input, {moveX: 0, moveY: 0}); for (let i = 0; i < 20; i++) tick();
      return {vaulted, crossed, clear, highest: +highest.toFixed(2), out: +side().toFixed(2), bail: p.isBailing, board: n.boarding, speed: +(Math.abs(p.speed) * R).toFixed(2)};
    };
    const result = {freeRails: n.freeRails};
    at = pick(LOW);
    if (!at) return null;
    result.over = +((at.mid.y - stand()) * R).toFixed(2);
    // On foot, running at it.
    let floor = stand(); input.moveY = 1;
    result.run = follow(floor, 120);
    // On foot, a hop rising into it with his feet 0.12 m under its top, 0.7 m short of it.
    floor = stand();
    const heading = new V(-at.px, 0, -at.pz);
    p.pos.set(at.mid.x + at.px * .7 * K, floor + .5 * K, at.mid.z + at.pz * .7 * K); p.prevPos.copy(p.pos);
    p.axisF.copy(heading); p.speed = 5.6 * K; p.walkVelocity?.set(heading.x * 5.6 * K, 0, heading.z * 5.6 * K);
    p.grounded = false; p.state = 'air'; p.vVel = K; p.airGrav = 'foot'; p.airFromSkate = false; p.resetRenderInterpolation();
    input.moveY = 1;
    result.hop = follow(floor, 90);
    // On the board, rolling at it at 5 m/s.
    floor = stand(); roll(floor, 5);
    result.board = follow(floor, 90);
    at = pick(TALL);
    if (!at) return {...result, tall: null};
    result.tallOver = +((at.mid.y - stand()) * R).toFixed(2);
    // The handrail, run at on foot and rolled at on the board at 6 m/s.
    floor = stand(); input.moveY = 1;
    result.tallRun = follow(floor, 120);
    floor = stand(); roll(floor, 6);
    result.tallBoard = follow(floor, 90);
    return result;
  }, [LOW, TALL]);
  const text = JSON.stringify(runs);
  assert.ok(runs, `the Beach has its ${LOW.name}: ${text}`);
  assert.ok(runs.freeRails > 0, 'some of Shopify\'s rails stand free: ' + text);
  assert.ok(runs.tallOver !== undefined && runs.tallOver > .9, `the Beach has its handrail ${TALL.name}, at BoneMan's chest: ${text}`);
  for (const name of ['run', 'hop', 'tallRun']) {
    const run = runs[name];
    assert.ok(run.vaulted && !run.vaulted.skate && run.crossed?.vaulting && !run.crossed.board, `${name}: on foot, he goes over the rail with a hand on it, not through it: ${text}`);
    assert.ok(run.out < -1 && !run.bail && !run.board, `${name}: he lands beyond it on his feet: ${text}`);
  }
  assert.ok(runs.hop.vaulted.air, 'a hop that meets the rail below its top becomes the vault in the air: ' + text);
  assert.ok(!runs.tallRun.vaulted.air && runs.tallRun.vaulted.at > .5, 'running at the handrail, he goes up for it from the ground, from his run-up: ' + text);
  for (const name of ['board', 'tallBoard']) {
    const run = runs[name];
    assert.ok(run.vaulted && run.vaulted.skate && run.crossed?.vaulting, `${name}: rolled at on the board, he goes over it with the deck in his hand: ${text}`);
    assert.ok(run.out < -1 && !run.bail && run.board && run.highest < .3, `${name}: he comes down on the board beyond it, never stood on the rail: ${text}`);
  }
  assert.ok(runs.tallBoard.speed > 5, 'off the handrail on the board he has his speed: ' + text);
  for (const name of ['run', 'tallRun', 'board', 'tallBoard'])
    assert.ok(runs[name].clear, `${name}: Shopify's camera sees through the rail while he goes over it: ${text}`);
  return runs;
}

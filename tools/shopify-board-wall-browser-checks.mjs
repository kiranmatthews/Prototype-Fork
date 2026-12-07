import assert from 'node:assert/strict';
import {installShopifyCameraFixture} from './shopify-camera-browser-fixture.mjs';

// A long, plumb wall of the Beach logistics roof, facing -Z, unbroken from
// x 160 to 175 with a flat deck at 9.96 m in front of it. Park metres.
const WALL = {x: 166, z: -66.37, out: [0, -1], floor: 9.96};

/** BoneMan meets a wall on the board: Cross plants him on it from an ollie,
 * and a bump on the ground or in the air glances him off without a stop or a
 * bail. Each run is stepped at the park's fixed step with its camera. */
export async function checkShopifyBoardWalls(page) {
  await page.evaluate(installShopifyCameraFixture);
  const runs = await page.evaluate(W => {
    const {native: n, host, controls} = shopifyBoneMan, p = n.player, R = n.diagnostics.riderScale, K = 1 / R;
    const draw = sim.boneManCamera, level = n.level, V = p.pos.constructor, out = {x: W.out[0], z: W.out[1]};
    const input = Object.assign(Object.create(controls.input), {moveX: 0, moveY: 0, jumpHeld: false, jumpPressed: false,
      jumpReleased: false, grabHeld: false, grindHeld: false, grindPressed: false, lookX: 0, lookY: 0});
    const tick = () => { n.step(input); n.frame(input, 0); window.__presentShopifyCamera(draw, host.fixedStep); input.jumpPressed = input.jumpReleased = false; };
    const dist = () => (p.pos.x * R - W.x) * out.x + (p.pos.z * R - W.z) * out.z;
    const speed = () => Math.hypot(n.velocity.x, n.velocity.z) * R;
    // Mounted and rolling at `pace` park m/s from `back` metres out, `angle` degrees off square.
    const ride = (pace, back, angle = 0) => {
      sim.teleported({x: W.x + out.x * back, y: W.floor + host.bodyOffset, z: W.z + out.z * back, yawDeg: Math.atan2(out.x, out.z) * 180 / Math.PI});
      n.frame(input, 0); window.__presentShopifyCamera(draw, host.fixedStep);
      Object.assign(input, {moveX: 0, moveY: 0, jumpHeld: false}); for (let i = 0; i < 20; i++) tick();
      const a = angle * Math.PI / 180, at = new V((W.x + out.x * back) * K, W.floor * K, (W.z + out.z * back) * K);
      const heading = new V(-out.x * Math.cos(a) - out.z * Math.sin(a), 0, -out.z * Math.cos(a) + out.x * Math.sin(a));
      p.respawn(level, true, true, {position: at, heading}); p.pos.copy(at); p.axisF.copy(heading); p.axisL.set(heading.z, 0, -heading.x);
      p.freeSkate = true; p.grounded = true; p.state = 'ride'; p.speed = pace * K;
      p.groundHit = p.queryGround(level, 0, 0, at.y + 1.3 * K); if (p.groundHit) { p.pos.y = p.groundHit.y; p.rideNormal.copy(p.groundHit.normal); }
      p.prevPos.copy(p.pos); p.resetRenderInterpolation(); p.skateMountT = -1; p.sidePose = p.deckPose = p.skatePose = 1; tick();
    };
    // Run on to `after` ticks past the contact, ollieing and pressing Cross as asked.
    const meet = ({pace, angle = 0, ollie = false, lead = null}) => {
      ride(pace, ollie ? 2.4 + pace * .42 : angle ? 2.2 : 4, angle);
      let popped = !ollie, charging = false, pressed = false, contact = null, entry = 0;
      for (let i = 0; i < 300; i++) {
        const d = dist(), v = Math.max(1, speed()), eta = (d - .35) / v;
        if (!popped && !charging && d < 2.2 + pace * .32) { input.jumpPressed = input.jumpHeld = true; charging = true; }
        else if (charging && input.jumpHeld && p.chargeTimer > .1) { input.jumpHeld = false; input.jumpReleased = true; }
        else if (charging && !p.grounded) { charging = false; popped = true; }
        if (popped && ollie && lead !== null && !pressed && eta <= lead) { input.jumpPressed = input.jumpHeld = true; pressed = true; }
        else if (pressed && input.jumpHeld) { input.jumpHeld = false; input.jumpReleased = true; }
        if (contact === null && d < .55) { contact = i; entry = speed(); }
        tick();
        if (p.wallPlantChain > 0 || p.isBailing || !p.freeSkate || (contact !== null && i > contact + 15)) break;
      }
      return {contact: contact !== null, air: contact !== null && !p.grounded, entry: +entry.toFixed(1), speed: +speed().toFixed(1),
        planted: p.wallPlantChain > 0, label: p.lastJumpType, bail: p.isBailing, board: p.freeSkate, gap: +dist().toFixed(2)};
    };
    return {
      plant: meet({pace: 12, ollie: true, lead: .35}),
      airBump: meet({pace: 12, ollie: true}),
      squareBump: meet({pace: 10}),
      glancing: meet({pace: 12, angle: 50}),
    };
  }, WALL);
  const problems = [];
  // An early Cross from an ollie is a plant, not the emergency eject.
  if (!(runs.plant.planted && runs.plant.board && !runs.plant.bail)) problems.push('Cross pressed 0.35 s before the wall plants him on it');
  for (const name of ['airBump', 'squareBump', 'glancing']) {
    const run = runs[name];
    if (!(run.contact && !run.bail && run.board)) problems.push(`the ${name} glances him off without a bail`);
  }
  if (!(runs.airBump.speed > 4)) problems.push('a bump in an ollie turns him along the wall');
  if (!(runs.squareBump.speed > .4 * runs.squareBump.entry)) problems.push('a square bump on the ground keeps some of his speed');
  if (!(runs.glancing.speed > .5 * runs.glancing.entry)) problems.push('a glancing hit keeps most of his speed');
  assert.deepEqual(problems, [], JSON.stringify(runs));
  return runs;
}

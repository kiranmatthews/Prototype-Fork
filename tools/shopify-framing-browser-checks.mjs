import assert from 'node:assert/strict';
import {installShopifyCameraFixture} from './shopify-camera-browser-fixture.mjs';

// Shopify's arm rises from 0.4 m over the feet.
const BASE = .4;
// The Beach plaza, facing open flat.
const SPOT = {x: 125.324, y: 7.05, z: 14.6, yawDeg: 67.5};

/** Shopify's chase arm keeps Shopify's own low angle for BoneMan, on foot and
 * on the board, standing further out than it does for Shopify's skater, and
 * gives Shopify's skater its own shot back. */
export async function checkShopifyFraming(page) {
  await page.evaluate(installShopifyCameraFixture);
  const shots = await page.evaluate(([B, S]) => {
    const {native: n, host, controls} = shopifyBoneMan, p = n.player, R = n.diagnostics.riderScale, camera = host.camera(), draw = sim.boneManCamera;
    const input = Object.assign(Object.create(controls.input), {moveX: 0, moveY: 0, jumpHeld: false, jumpPressed: false,
      jumpReleased: false, grabHeld: false, grindHeld: false, grindPressed: false, lookX: 0, lookY: 0});
    const tick = () => { n.step(input); n.frame(input, 0); window.__presentShopifyCamera(draw, host.fixedStep); input.jumpPressed = input.jumpReleased = false; };
    const read = () => {
      camera.updateMatrixWorld();
      const cam = camera.position, feet = p.pos.clone().multiplyScalar(R), back = Math.hypot(cam.x - feet.x, cam.z - feet.z), rise = cam.y - feet.y - B;
      return {back, eye: cam.y - feet.y, reach: Math.hypot(back, rise), angle: Math.atan2(rise, back) * 180 / Math.PI, board: n.boarding};
    };
    const mean = rows => Object.fromEntries(Object.keys(rows[0]).map(k => [k, typeof rows[0][k] === 'number' ? rows.reduce((s, r) => s + r[k], 0) / rows.length : rows.at(-1)[k]]));
    sim.teleported({x: S.x, y: S.y + host.bodyOffset, z: S.z, yawDeg: S.yawDeg}); n.frame(input, 0); window.__presentShopifyCamera(draw, host.fixedStep);
    for (let i = 0; i < 60; i++) tick();
    const standing = read();
    input.moveY = 1; const run = []; for (let i = 0; i < 90; i++) { tick(); if (i >= 60) run.push(read()); }
    input.moveY = 0; for (let i = 0; i < 30; i++) tick();
    const arm = sim.cam.arm, framing = arm.boneMan && {...arm.boneMan};
    return {standing, running: mean(run), framing};
  }, [BASE, SPOT]);
  // Shopify's own skater on the same spot, its camera settled.
  await page.evaluate(() => shopifyBoneMan.setMode(false));
  await page.waitForFunction(() => !shopifyBoneMan.native?.active && sim.cam.arm && sim.cam.arm.boneMan === undefined, null, {timeout: 60000, polling: 100});
  await page.evaluate(S => sim.teleported({x: S.x, y: S.y + shopifyBoneMan.host.bodyOffset, z: S.z, yawDeg: S.yawDeg}), SPOT);
  await page.waitForTimeout(4000);
  const shopify = await page.evaluate(B => {
    const camera = shopifyBoneMan.host.camera(), foot = sim.ctrl.FootPosition;
    camera.updateMatrixWorld();
    const cam = camera.position, back = Math.hypot(cam.x - foot.x, cam.z + foot.z), rise = cam.y - foot.y - B;
    return {back, eye: cam.y - foot.y, reach: Math.hypot(back, rise), angle: Math.atan2(rise, back) * 180 / Math.PI};
  }, BASE);
  const text = JSON.stringify({...shots, shopify});
  assert.ok(shots.framing && shots.framing.elevation === 0 && shots.framing.distance > 1.2, 'Shopify\'s arm stands further out for BoneMan, at its own angle: ' + text);
  for (const [name, shot] of [['standing', shots.standing], ['running', shots.running]])
    assert.ok(Math.abs(shot.angle - shopify.angle) < 5, `${name}, the arm keeps Shopify's low angle: ${text}`);
  const further = shots.standing.reach / shopify.reach;
  assert.ok(Math.abs(further - shots.framing.distance) < .15, 'standing, it stands as much further out as it is told: ' + text);
  const round = shot => Object.fromEntries(Object.entries(shot).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(2) : v]));
  return {standing: round(shots.standing), running: round(shots.running), shopify: round(shopify), further: +further.toFixed(2)};
}

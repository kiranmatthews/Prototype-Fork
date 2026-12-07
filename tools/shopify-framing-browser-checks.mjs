import assert from 'node:assert/strict';
import {installShopifyCameraFixture} from './shopify-camera-browser-fixture.mjs';

// BoneMan's own park camera (TUNING.parkCamDist and parkCamHeight, 5.05 and
// 5.1 of his metres), in park metres.
const BONEMAN_CAMERA = {back: 5.05 * .625, eye: 5.1 * .625};

/** Shopify's chase arm stands where BoneMan's own park camera would while he
 * plays, on foot and on the board, and keeps Shopify's own shot for Shopify's
 * skater. Stepped at the park's fixed step through the page's own camera. */
export async function checkShopifyFraming(page) {
  await page.evaluate(installShopifyCameraFixture);
  const shots = await page.evaluate(() => {
    const {native: n, host, controls} = shopifyBoneMan, p = n.player, R = n.diagnostics.riderScale, camera = host.camera(), draw = sim.boneManCamera;
    const input = Object.assign(Object.create(controls.input), {moveX: 0, moveY: 0, jumpHeld: false, jumpPressed: false,
      jumpReleased: false, grabHeld: false, grindHeld: false, grindPressed: false, lookX: 0, lookY: 0});
    const tick = () => { n.step(input); n.frame(input, 0); window.__presentShopifyCamera(draw, host.fixedStep); input.jumpPressed = input.jumpReleased = false; };
    const feet = camera.position.clone(), centre = camera.position.clone();
    const read = () => {
      feet.copy(p.pos).multiplyScalar(R); centre.copy(feet); centre.y += .85; camera.updateMatrixWorld();
      const cam = camera.position, onScreen = centre.clone().project(camera).y;
      return {back: Math.hypot(cam.x - feet.x, cam.z - feet.z), eye: cam.y - feet.y, onScreen, swing: n.parkCamera.swing, board: n.boarding};
    };
    const mean = rows => Object.fromEntries(Object.keys(rows[0]).map(k => [k, typeof rows[0][k] === 'number' ? rows.reduce((s, r) => s + r[k], 0) / rows.length : rows.at(-1)[k]]));
    sim.teleported({x: 125.324, y: 7.05 + host.bodyOffset, z: 14.6, yawDeg: 67.5}); n.frame(input, 0); window.__presentShopifyCamera(draw, host.fixedStep);
    for (let i = 0; i < 60; i++) tick();
    const standing = read();
    input.moveY = 1; const run = []; for (let i = 0; i < 90; i++) { tick(); if (i >= 60) run.push(read()); }
    input.moveY = 0; for (let i = 0; i < 30; i++) tick();
    const arm = sim.cam.arm, framing = arm.boneMan && {...arm.boneMan};
    return {standing, running: mean(run), framing};
  });
  const text = JSON.stringify(shots);
  assert.ok(shots.framing, 'Shopify\'s arm carries BoneMan\'s framing while he plays: ' + text);
  for (const [name, shot] of [['standing', shots.standing], ['running', shots.running]]) {
    assert.ok(Math.abs(shot.back - BONEMAN_CAMERA.back) < .25 && Math.abs(shot.eye - BONEMAN_CAMERA.eye) < .25,
      `${name}, the arm stands ${BONEMAN_CAMERA.back.toFixed(2)} m behind and ${BONEMAN_CAMERA.eye.toFixed(2)} m above his feet: ${text}`);
    assert.ok(shot.onScreen < -.2, `${name}, he rides low on the screen, looking ahead as BoneMan's own camera does: ${text}`);
  }
  // Shopify's own skater keeps Shopify's own shot.
  await page.evaluate(() => shopifyBoneMan.setMode(false));
  await page.waitForFunction(() => !shopifyBoneMan.native?.active && sim.cam.arm && sim.cam.arm.boneMan === undefined, null, {timeout: 60000, polling: 100});
  return {standing: {back: +shots.standing.back.toFixed(2), eye: +shots.standing.eye.toFixed(2), onScreen: +shots.standing.onScreen.toFixed(2)},
    running: {back: +shots.running.back.toFixed(2), eye: +shots.running.eye.toFixed(2)}};
}

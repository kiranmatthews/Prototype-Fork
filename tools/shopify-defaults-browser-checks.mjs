import assert from 'node:assert/strict';

/** While Shopify's own skater plays, the page reads the pad and frames the
 * camera exactly as the original game does; BoneMan's pad claim, deadzone and
 * layout belong to BoneMan alone. Runs on a page that did not ask for BoneMan,
 * with the suite's simulated pads. */
export async function checkShopifyOwnDefaults(page) {
  const pad = () => page.evaluate(() => {
    __testPads = [null, {id: 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)', index: 1, connected: true, mapping: 'standard',
      axes: [.7, 0, 0, 0], buttons: Array.from({length: 18}, () => ({pressed: false, value: 0, touched: false}))}];
  });
  await pad();
  // A moved stick claims the pad for BoneMan's controls, as a player's would.
  await page.waitForFunction(() => shopifyBoneMan.controls.input.claimedSlot === 1, null, {timeout: 60000, polling: 100});
  const shopify = await page.evaluate(() => {
    const input = sim.input, own = Object.getPrototypeOf(input), device = __testPads[1];
    const set = (axes, buttons = []) => {
      device.axes = [axes[0], axes[1], 0, 0];
      device.buttons.forEach((button, i) => { button.pressed = buttons.includes(i); button.value = +button.pressed; });
      input.padUp = input.padDown = false; input.doubleHeld?.clear?.();
    };
    const read = () => { const {pad, padJump} = input.readPad(false); return {leftX: +pad.leftX.toFixed(3), a: !!pad.a, b: !!pad.b, padJump}; };
    const rows = {};
    // Shopify's Jump buttons: Circle, Square and the shoulders as well as Cross.
    for (const [name, button] of [['circle', 1], ['square', 2], ['l1', 4], ['r2', 7]]) { set([0, 0], [button]); rows[name] = read(); }
    // Its stick: a 0.12 deadzone passed through as read, push past half the stick.
    set([.1, 0]); rows.drift = read();
    set([.5, 0]); rows.half = read();
    set([0, -.3]); rows.nudge = read();
    set([0, -.6]); rows.push = read();
    set([0, .6]); rows.brake = read();
    set([0, 0]);
    // Its pad: the first connected one, even while BoneMan's controls hold a guard.
    shopifyBoneMan.controls.cancel();
    const first = input.gamepad() === device && own.gamepad.call(input) === device, guarded = shopifyBoneMan.controls.gamepad === null;
    return {rows, first, guarded, arm: sim.cam.arm ? 'boneMan' in sim.cam.arm : null, mode: shopifyBoneMan.diagnostics.mode};
  });
  const text = JSON.stringify(shopify);
  assert.equal(shopify.mode, 'shopify', text);
  for (const name of ['circle', 'square', 'l1', 'r2'])
    assert.ok(shopify.rows[name].padJump, `${name} jumps for Shopify's skater, as in the original game: ${text}`);
  assert.ok(shopify.rows.drift.leftX === 0 && shopify.rows.half.leftX === .5, 'its own stick deadzone, the stick passed through as read: ' + text);
  assert.ok(!shopify.rows.nudge.a && shopify.rows.push.a && shopify.rows.brake.b, 'push and brake past half the stick: ' + text);
  assert.ok(shopify.first && shopify.guarded, 'the first connected pad, whatever BoneMan\'s controls hold: ' + text);
  assert.equal(shopify.arm, false, 'Shopify\'s camera arm carries no BoneMan framing: ' + text);
  // BoneMan's own layout comes back with him.
  await page.evaluate(() => shopifyBoneMan.setMode(true));
  await page.waitForFunction(() => shopifyBoneMan.native?.active && shopifyBoneMan.native.steps > 5, null, {timeout: 600000, polling: 200});
  const boneMan = await page.evaluate(() => {
    const input = sim.input, device = __testPads[1];
    device.buttons.forEach((button, i) => { button.pressed = i === 1; button.value = +button.pressed; });
    return {circleJumps: input.readPad(false).padJump, claimed: input.gamepad() === shopifyBoneMan.controls.gamepad};
  });
  assert.ok(!boneMan.circleJumps && boneMan.claimed, 'while BoneMan plays, Cross alone jumps, on his claimed pad: ' + JSON.stringify(boneMan));
  await page.evaluate(() => shopifyBoneMan.setMode(false));
  return {shopify: shopify.rows, boneMan};
}

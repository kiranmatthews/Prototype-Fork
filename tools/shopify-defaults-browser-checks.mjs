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

// The Beach plaza, facing open flat.
const FLAT = {x: 125.324, y: 7.05, z: 14.6, yawDeg: 67.5};

/** L2 brakes BoneMan's board as Circle does: the pad's L2 reaches his
 * controls, and rolling on the plaza he is braked to a stop where he would
 * otherwise coast on. Held with the stick into an ollie, or as the ground
 * falls away under him, it starts no grab. Stepped at the park's fixed step. */
export async function checkShopifyBoardBrake(page) {
  await page.evaluate(() => {
    __testPads = [null, {id: 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)', index: 1, connected: true, mapping: 'standard',
      axes: [.7, 0, 0, 0], buttons: Array.from({length: 18}, () => ({pressed: false, value: 0, touched: false}))}];
  });
  await page.waitForFunction(() => shopifyBoneMan.controls.input.claimedSlot === 1, null, {timeout: 60000, polling: 100});
  await page.evaluate(() => { __testPads[1].axes.fill(0); });
  // The pad's L2 is the controls' inventory button (both digital press and analog squeeze).
  await page.evaluate(() => { const b = __testPads[1].buttons[6]; b.pressed = false; b.value = .5; });
  await page.waitForFunction(() => shopifyBoneMan.controls.input.brakeHeld === true, null, {timeout: 30000, polling: 50});
  await page.evaluate(() => { const b = __testPads[1].buttons[6]; b.pressed = false; b.value = 0; });
  await page.waitForFunction(() => shopifyBoneMan.controls.input.brakeHeld === false, null, {timeout: 30000, polling: 50});
  await page.evaluate(() => { const b = __testPads[1].buttons[6]; b.pressed = true; b.value = 1; });
  await page.waitForFunction(() => shopifyBoneMan.controls.input.brakeHeld === true, null, {timeout: 30000, polling: 50});
  await page.evaluate(() => { const b = __testPads[1].buttons[6]; b.pressed = false; b.value = 0; });
  const runs = await page.evaluate(S => {
    const {native: n, host, controls} = shopifyBoneMan, p = n.player, R = n.diagnostics.riderScale, K = 1 / R, level = n.level, V = p.pos.constructor;
    const input = Object.assign(Object.create(controls.input), {moveX: 0, moveY: 0, jumpHeld: false, jumpPressed: false, jumpReleased: false,
      grabHeld: false, grabPressed: false, grindHeld: false, grindPressed: false, transferPressed: false, transferHeld: false, brakeHeld: false, lookX: 0, lookY: 0});
    const tick = () => { n.step(input); n.frame(input, 0); input.jumpPressed = input.jumpReleased = false; };
    const roll = pace => {
      sim.teleported({x: S.x, y: S.y + host.bodyOffset, z: S.z, yawDeg: S.yawDeg}); n.frame(input, 0);
      for (let i = 0; i < 20; i++) tick();
      const yaw = S.yawDeg * Math.PI / 180, h = new V(-Math.sin(yaw), 0, -Math.cos(yaw)), at = p.pos.clone();
      p.respawn(level, true, true, {position: at, heading: h}); p.pos.copy(at); p.axisF.copy(h); p.axisL.set(h.z, 0, -h.x);
      p.freeSkate = true; p.grounded = true; p.state = 'ride'; p.speed = pace * K;
      p.groundHit = p.queryGround(level, 0, 0, at.y + 1.3 * K); if (p.groundHit) { p.pos.y = p.groundHit.y; p.rideNormal.copy(p.groundHit.normal); }
      p.prevPos.copy(p.pos); p.resetRenderInterpolation(); p.skateMountT = -1; p.sidePose = p.deckPose = p.skatePose = 1; tick();
    };
    // Every grab the engine starts, counted on every tick.
    let grabs = 0;
    const startGrab = p.startGrab;
    p.startGrab = function (...args) { grabs++; return startGrab.apply(this, args); };
    // (one call of tick() is one host step of Shopify's park)
    const ride = l2 => {
      roll(6);
      input.brakeHeld = l2;
      let stopped = null;
      for (let i = 1; i <= 200; i++) { tick(); if (stopped === null && Math.abs(p.speed) * R < .05) stopped = +(i * host.fixedStep).toFixed(2); }
      input.brakeHeld = false;
      const out = {speed: +(Math.abs(p.speed) * R).toFixed(2), stopped, board: n.boarding, grabbing: !!p.grabbing};
      for (let i = 0; i < 30; i++) tick();
      return out;
    };
    const coast = ride(false), braked = ride(true);
    // Circle held through rest still dismounts to on-foot, unlike L2 which stays mounted.
    roll(6);
    input.grabHeld = true;
    for (let i = 1; i <= 200; i++) tick();
    input.grabHeld = false;
    const circleDismount = {board: n.boarding, state: p.state};
    for (let i = 0; i < 20; i++) tick();
    // An ollie with L2 and the stick held through the run-up, the pop and the air: no grab.
    roll(6); input.brakeHeld = true; input.moveY = 1;
    for (let i = 0; i < 4; i++) tick();
    const before = grabs;
    input.jumpHeld = true; input.jumpPressed = true; tick(); tick(); input.jumpHeld = false; input.jumpReleased = true; tick();
    let aired = false;
    for (let i = 0; i < 60; i++) { aired ||= !p.grounded; tick(); }
    const ollie = {aired, grabs: grabs - before, bail: p.isBailing};
    Object.assign(input, {brakeHeld: false, moveY: 0}); for (let i = 0; i < 30; i++) tick();
    // Rolling off an edge with L2 and the stick held: the ground falls away
    // under him in the step L2 brakes him in, and that step starts no grab.
    roll(6); input.brakeHeld = true; input.moveY = 1; input.moveX = .8;
    for (let i = 0; i < 4; i++) tick();
    const offBefore = grabs;
    p.pos.y += 2 * K; p.prevPos.y += 2 * K; p.resetRenderInterpolation();
    tick();
    let off = !p.grounded;
    for (let i = 0; i < 40; i++) { tick(); off ||= !p.grounded; }
    const rollOff = {aired: off, grabs: grabs - offBefore, bail: p.isBailing};
    Object.assign(input, {brakeHeld: false, moveY: 0, moveX: 0}); for (let i = 0; i < 30; i++) tick();
    p.startGrab = startGrab;
    // Keyboard KeyI also drives L2 brake (the page keeps B for switching BoneMan in and out),
    // and ParkTakes records/replays L2 deterministically.
    window.dispatchEvent(new KeyboardEvent('keydown', {code: 'KeyI', bubbles: true}));
    controls.update();
    const keyIDown = controls.input.brakeHeld;
    window.dispatchEvent(new KeyboardEvent('keyup', {code: 'KeyI', bubbles: true}));
    controls.update();
    const keyIUp = controls.input.brakeHeld;
    sim.teleported({x: S.x, y: S.y + host.bodyOffset, z: S.z, yawDeg: S.yawDeg});
    n.frame(input, 0);
    for (let i = 0; i < 15; i++) tick();
    // Start a fresh take right where sim.teleported placed him on the clear Beach plaza.
    n.enable();
    for (let i = 0; i < 10; i++) tick();
    // Mount board along clear Beach plaza heading (hold X+stick past skateHoldTime=0.55 s),
    // accelerate to rolling speed, then brake to rest on the board with L2.
    input.moveY = 1; input.jumpHeld = true; input.jumpPressed = true;
    for (let i = 0; i < 80; i++) {
      tick();
      input.jumpPressed = false;
      if (n.boarding && p.grounded && Math.abs(p.speed) * R > 5) break;
    }
    for (let i = 0; i < 10; i++) tick();
    input.jumpHeld = false; input.jumpReleased = true; tick(); input.jumpReleased = false;
    for (let i = 0; i < 50; i++) { tick(); if (p.grounded && n.boarding) break; }
    const boardBefore = n.boarding;
    const speedBefore = +(Math.abs(p.speed) * R).toFixed(2);
    input.moveY = 0; input.brakeHeld = true;
    for (let i = 0; i < 110; i++) tick();
    const speedAfter = +(Math.abs(p.speed) * R).toFixed(2);
    const boardAfter = n.boarding;
    input.brakeHeld = false;
    for (let i = 0; i < 10; i++) tick();
    const take = n.exportTake();
    const recordedBrakes = take?.shopify?.brakes?.length ?? 0;
    let replayOk = false, maxDistance = null, divergence = null;
    if (take) {
      n.playFile(take);
      for (let i = 0; i < take.frames + 10 && n.takes.replaying; i++) tick();
      maxDistance = +n.takes.maxDistance.toFixed(5);
      divergence = n.takes.divergence;
      replayOk = !divergence && maxDistance < .01;
    }
    return {coast, braked, circleDismount, ollie, rollOff,
      keyboardAndReplay: {keyIDown, keyIUp, boardBefore, speedBefore, speedAfter, boardAfter, recordedBrakes, replayOk, maxDistance, divergence}};
  }, FLAT);
  const text = JSON.stringify(runs);
  assert.ok(runs.coast.speed > 3 && runs.coast.stopped === null, 'left alone on the board he coasts on: ' + text);
  assert.ok(runs.braked.stopped !== null && runs.braked.stopped < 1.5 && runs.braked.board, 'with L2 held he is braked to a stop within a second and a half and stays on the board: ' + text);
  assert.ok(!runs.circleDismount.board, 'Circle held through rest still dismounts him off the board: ' + text);
  assert.ok(runs.ollie.aired && runs.ollie.grabs === 0, 'L2 and the stick held into an ollie start no grab: ' + text);
  assert.ok(runs.rollOff.aired && runs.rollOff.grabs === 0 && !runs.rollOff.bail, 'rolling off an edge with L2 and the stick held starts no grab: ' + text);
  assert.ok(runs.keyboardAndReplay.keyIDown && !runs.keyboardAndReplay.keyIUp, 'keyboard I toggles the L2 board brake: ' + text);
  assert.ok(runs.keyboardAndReplay.boardBefore && runs.keyboardAndReplay.speedBefore > 3 && runs.keyboardAndReplay.speedAfter < .05 && runs.keyboardAndReplay.boardAfter,
    'L2 brakes a live mounted run to rest on the board: ' + text);
  assert.ok(runs.keyboardAndReplay.recordedBrakes > 0 && runs.keyboardAndReplay.replayOk,
    'ParkTakes records and replays L2 board braking deterministically: ' + text);
  return runs;
}

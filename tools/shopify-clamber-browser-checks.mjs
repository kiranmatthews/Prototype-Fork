import assert from 'node:assert/strict';
import {installShopifyCameraFixture} from './shopify-camera-browser-fixture.mjs';

// Beach blocks, boxes and platforms, each approached across level ground 4 of
// BoneMan's metres out, facing its edge: where to stand (Shopify's metres, as
// the teleport takes them) and how high the top is over the floor in front
// (his metres).
const SPOTS = {
  low: {name: 'grind_pink_box', at: {x: 153.495, y: 7, z: -15.137}, yawDeg: 114.1, rise: .463},
  box: {name: 'grind_pink_box.002', at: {x: 91.731, y: 7, z: 17.174}, yawDeg: 44.5, rise: .866},
  platform: {name: 'Cube.011', at: {x: 130.007, y: 7, z: -38.207}, yawDeg: 176.4, rise: 1.052},
  ledge: {name: 'plaza pool', at: {x: -43.794, y: 13, z: 14.568}, yawDeg: -151.1, rise: 1.77},
};

/** On foot, pushing into a block, box or platform too high to step onto and
 * too low to catch, BoneMan clambers up it with the engine's climb out over a
 * lip, and ends standing on the top: let go of the stick on the way up and he
 * stops there the moment the climb ends; hold it and he runs on across the
 * top. Stepped at the park's fixed step. */
export async function checkShopifyClamber(page) {
  await page.evaluate(installShopifyCameraFixture);
  const runs = await page.evaluate(spots => {
    const {native: n, host, controls} = shopifyBoneMan, p = n.player, draw = sim.boneManCamera;
    const input = Object.assign(Object.create(controls.input), {moveX: 0, moveY: 0, jumpHeld: false, jumpPressed: false, jumpReleased: false,
      grabHeld: false, grabPressed: false, grindHeld: false, grindPressed: false, transferPressed: false, transferHeld: false, inventoryHeld: false, lookX: 0, lookY: 0});
    const tick = () => { n.step(input); n.frame(input, 0); window.__presentShopifyCamera(draw, host.fixedStep); };
    const run = (S, holdOn) => {
      sim.teleported({x: S.at.x, y: S.at.y + host.bodyOffset, z: S.at.z, yawDeg: S.yawDeg});
      n.frame(input, 0); window.__presentShopifyCamera(draw, host.fixedStep);
      Object.assign(input, {moveX: 0, moveY: 0}); for (let i = 0; i < 40; i++) tick();
      const floor = p.pos.y, count = n.clamber.count;
      const speed = () => +Math.hypot(p.walkVelocity?.x ?? 0, p.walkVelocity?.z ?? 0).toFixed(2);
      let began = null, ended = null, clip = null, bail = false, onTop = null;
      input.moveY = 1;
      for (let i = 0; i < 160; i++) {
        // The stick is let go partway up the climb, or held on across the top.
        if (!holdOn && began !== null && i >= began + 8) input.moveY = 0;
        tick();
        bail ||= p.isBailing;
        if (n.clamber.active) { began ??= i; clip = p.animationClipHint; }
        // (his pace the moment the climb hands him back, before the walk's own slowing could tell)
        if (began !== null && !n.clamber.active && ended === null) { ended = i; onTop = speed(); }
        if (ended !== null && i >= ended + 25) break;
      }
      input.moveY = 0;
      const atTop = {rise: +(p.pos.y - floor).toFixed(2), grounded: p.grounded, state: p.state, speed: onTop};
      for (let i = 0; i < 20; i++) tick();
      return {clambers: n.clamber.count - count, last: n.clamber.last, seconds: began === null || ended === null ? null : +((ended - began) * host.fixedStep).toFixed(2),
        clip, atTop, bail: bail || p.isBailing};
    };
    const out = {};
    for (const [name, S] of Object.entries(spots)) out[name] = run(S, false);
    out.runOn = run(spots.box, true);
    return out;
  }, SPOTS);
  const text = JSON.stringify(runs);
  for (const [name, S] of Object.entries(SPOTS)) {
    const run = runs[name];
    assert.ok(run.clambers === 1 && run.clip === 'player.vert-climb' && run.seconds > .3 && run.seconds < 1, `${name}: pushing into the ${S.name}, he clambers up it: ${text}`);
    assert.ok(Math.abs(run.atTop.rise - S.rise) < .1 && run.atTop.grounded && run.atTop.state === 'ride' && !run.bail, `${name}: he ends standing on its top: ${text}`);
    assert.ok(run.atTop.speed < .5, `${name}: let go of the stick on the way up, he stops on the top: ${text}`);
  }
  assert.ok(runs.runOn.clambers === 1 && runs.runOn.atTop.speed > 1, 'holding the stick on, he runs on across the top: ' + text);
  return runs;
}

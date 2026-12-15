import assert from 'node:assert/strict';
import {installShopifyCameraFixture} from './shopify-camera-browser-fixture.mjs';

// Beach blocks, boxes and platforms, each approached across level ground 4 of
// BoneMan's metres out, facing its edge: where to stand (Shopify's metres, as
// the teleport takes them), how high the top is over the floor in front
// (his metres), and the clip he goes up it with (none: he walks up it).
//
// Until 4fe4d6e8 (9 December 2026) he clambered up every one of these, with
// `player.box-clamber` for the four tops up to 1.08 m and the two-hand mantle
// for the two above. That commit made the low ones part of his run:
// - A top under 0.53 m is a step. On foot a riser up to 0.56 m no longer stops
//   him and the clamber leaves it alone, so he runs up it with no clamber.
// - From there the clamber is one long step in the run cycle (`player.run`),
//   while the wall run has no more than 0.92 m of face to take him up (its
//   `boxStep`). The lifeguard hut's deck stands 0.536 m over his feet at its
//   face, just inside this band.
// - `player.box-clamber` is kept for the tops above that, up to 1.12 m.
const SPOTS = {
  low: {name: 'lifeguard_hut', at: {x: 39.547, y: -1.709, z: 82.694}, yawDeg: -105, rise: .518, clip: 'player.run'},
  step: {name: 'grind_pink_box', at: {x: 153.495, y: 7, z: -15.137}, yawDeg: 114.1, rise: .46, clip: null},
  box: {name: 'grind_pink_box.002', at: {x: 91.731, y: 7, z: 17.174}, yawDeg: 44.5, rise: .866, clip: 'player.run'},
  platform: {name: 'Cube.011', at: {x: 130.007, y: 7, z: -38.207}, yawDeg: 176.4, rise: 1.052, clip: 'player.box-clamber'},
  bench: {name: 'mall_bench', at: {x: 61.62, y: 11, z: -29.351}, yawDeg: 60.6, rise: 1.26, clip: 'player.vert-climb'},
  ledge: {name: 'plaza pool', at: {x: -43.794, y: 13, z: 14.568}, yawDeg: -151.1, rise: 1.77, clip: 'player.vert-climb'},
};
// A tall plumb wall of the Beach logistics roof (>1.9 m) that cannot be clambered.
const REFUSED = {
  wall: {name: 'logistics_roof_wall', at: {x: 166, y: 9.96, z: -69.37}, yawDeg: 180},
};

/** On foot, pushing into a block, box or platform too high to step onto and
 * too low to catch, BoneMan clambers up it with the engine's climb out over a
 * lip, and ends standing on the top: let go of the stick on the way up and he
 * stops there the moment the climb ends, nothing putting him back; hold it and
 * he runs on across the top. Where the top has no room for him to stand he
 * does not climb. A step low enough to walk onto he runs up in his stride,
 * with no clamber. Stepped at the park's fixed step. */
export async function checkShopifyClamber(page) {
  await page.evaluate(installShopifyCameraFixture);
  const runs = await page.evaluate(([spots, refused]) => {
    const {native: n, host, controls} = shopifyBoneMan, p = n.player, draw = sim.boneManCamera;
    const input = Object.assign(Object.create(controls.input), {moveX: 0, moveY: 0, jumpHeld: false, jumpPressed: false, jumpReleased: false,
      grabHeld: false, grabPressed: false, grindHeld: false, grindPressed: false, transferPressed: false, transferHeld: false, brakeHeld: false, inventoryHeld: false, lookX: 0, lookY: 0});
    const tick = () => { n.step(input); n.frame(input, 0); window.__presentShopifyCamera(draw, host.fixedStep); };
    const run = (S, holdOn) => {
      sim.teleported({x: S.at.x, y: S.at.y + host.bodyOffset, z: S.at.z, yawDeg: S.yawDeg});
      n.frame(input, 0); window.__presentShopifyCamera(draw, host.fixedStep);
      Object.assign(input, {moveX: 0, moveY: 0}); for (let i = 0; i < 40; i++) tick();
      // (each push is judged on its own outcome, not the one before it)
      const floor = p.pos.y, count = n.clamber.count;
      n.clamber.last = '';
      const speed = () => +Math.hypot(p.walkVelocity?.x ?? 0, p.walkVelocity?.z ?? 0).toFixed(2);
      let began = null, ended = null, clip = null, bail = false, onTop = null, held = null, put = null, walked = null;
      input.moveY = 1;
      for (let i = 0; i < 160; i++) {
        // The stick is let go partway up the climb, or held on across the top.
        if (!holdOn && began !== null && i >= began + 8) input.moveY = 0;
        tick();
        bail ||= p.isBailing;
        if (n.clamber.active) { began ??= i; clip = p.animationClipHint; held = p.pos.clone(); }
        // (a step he runs up with no clamber: how he stands in the tick that puts him on it, where the stick is let go)
        if (began === null && p.grounded && p.pos.y - floor > .2) {
          walked = {rise: +(p.pos.y - floor).toFixed(2), state: p.state, clip: p.animationClipHint, speed: speed()};
          break;
        }
        // (his pace the moment the climb hands him back, before the walk's own slowing could tell, and how far
        // on along the climb he went in that step: a wall holding him off where he stood up puts him back)
        if (began !== null && !n.clamber.active && ended === null) {
          const d = n.clamber.dir;
          ended = i; onTop = speed(); put = held ? +(((p.pos.x - held.x) * d.x + (p.pos.z - held.z) * d.z) * n.diagnostics.riderScale).toFixed(2) : null;
        }
        if (ended !== null && i >= ended + 25) break;
      }
      input.moveY = 0;
      const atTop = {rise: +(p.pos.y - floor).toFixed(2), grounded: p.grounded, state: p.state, speed: onTop, put};
      for (let i = 0; i < 20; i++) tick();
      return {clambers: n.clamber.count - count, last: n.clamber.last, seconds: began === null || ended === null ? null : +((ended - began) * host.fixedStep).toFixed(2),
        clip, atTop, walked, bail: bail || p.isBailing};
    };
    const out = {};
    for (const [name, S] of Object.entries(spots)) out[name] = run(S, false);
    out.runOn = run(spots.box, true);
    for (const [name, S] of Object.entries(refused)) out[name] = run(S, false);
    return out;
  }, [SPOTS, REFUSED]);
  const text = JSON.stringify(runs);
  for (const [name, S] of Object.entries(SPOTS)) {
    const run = runs[name];
    if (!S.clip) {
      // (his run is about 9 m/s here, and the riser takes none of it)
      assert.ok(run.clambers === 0 && run.walked && Math.abs(run.walked.rise - S.rise) < .1 && run.walked.state === 'ride' &&
        run.walked.clip === 'player.run' && run.walked.speed > 6 && !run.bail, `${name}: he runs up the ${S.name} in his stride, with no clamber: ${text}`);
      continue;
    }
    assert.ok(run.clambers === 1 && !run.walked && run.clip === S.clip && run.seconds > .25 && run.seconds < 1, `${name}: pushing into the ${S.name}, he clambers up it with ${S.clip}: ${text}`);
    assert.ok(Math.abs(run.atTop.rise - S.rise) < .1 && run.atTop.grounded && run.atTop.state === 'ride' && !run.bail, `${name}: he ends standing on its top: ${text}`);
    assert.ok(run.atTop.speed < .5, `${name}: let go of the stick on the way up, he stops on the top: ${text}`);
    assert.ok(run.atTop.put > -.02, `${name}: nothing puts him back where he stands up: ${text}`);
  }
  for (const [name, S] of Object.entries(REFUSED)) {
    const run = runs[name];
    assert.ok(run.clambers === 0 && run.atTop.rise < .05 && !run.bail,
      `${name}: at a tall/obstructed face like ${S.name} he does not clamber: ${text}`);
  }
  assert.ok(runs.runOn.clambers === 1 && runs.runOn.atTop.speed > 1, 'holding the stick on, he runs on across the top: ' + text);
  return runs;
}

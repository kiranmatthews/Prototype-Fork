import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

// On foot, a box too high to step onto and too low to hang from is clambered up
// on every level, as BoneMan learned to in Shopify's parks
// (shopifySkate/boxClamber.ts): a box of the same shape plays the same on a
// course and in a park. A step he walks up and a wall too tall to climb are
// left to the engine, and a take recorded before the board rules is not
// clambered at all.

const course = (top, more = {}) => ({ id: 'box-clamber', name: 'Box clamber', data: { v: 1, name: 'Box clamber',
  spawn: [0, .12, 0], killY: -30, sky: 'day', ...more,
  components: [{ t: 'platform', p: [0, -.5, 0], s: [200, 1, 200] }, { t: 'platform', p: [0, top / 2, -5], s: [4, top, 3] },
    { t: 'gate', p: [60, 0, 60] }] } });

await withSkateRuntime(async ({ scene, level: stock, CONST, Level, Player, server }) => {
  stock.dispose();
  const { setLegacyBoardRulesReplay } = await server.ssrLoadModule('/src/boardRulesPolicy.ts');
  const dt = CONST.fixedStep;
  const push = (top, more = {}) => {
    const level = new Level(scene, course(top, more)); scene.updateMatrixWorld(true);
    const p = new Player(scene); p.rawInput = makeInput(); p.respawn(level, true);
    const input = makeInput();
    try {
      const tick = moveY => { Object.assign(input, { moveX: 0, moveY }); p.step(dt, input, level); level.update(dt); input.consumeEdges(); };
      for (let i = 0; i < 30; i++) tick(0);
      if (p.freeSkate) { p.freeSkate = false; p.looseBoard = null; for (let i = 0; i < 30; i++) tick(0); }
      const floor = p.pos.y, rules = p.rideRulesView;
      let began = null, ended = null, clip = null;
      for (let i = 0; i < 260; i++) {
        tick(began !== null && i >= began + 8 ? 0 : 1);
        if (rules?.clamber.active) { began ??= i; clip = p.animationClipHint ?? clip; }
        if (began !== null && !rules.clamber.active && ended === null) ended = i;
        if (ended !== null && i >= ended + 30) break;
        if (began === null && i > 150) break;
      }
      for (let i = 0; i < 20; i++) tick(0);
      return { clambers: rules?.clamber.count ?? 0, last: rules?.clamber.last ?? '', rise: p.pos.y - floor, z: p.pos.z,
        grounded: p.grounded, state: p.state, bail: p.isBailing, clip, seconds: began === null || ended === null ? null : (ended - began) * dt };
    } finally { level.dispose(); }
  };
  const say = r => JSON.stringify({ ...r, rise: +r.rise.toFixed(2), z: +r.z.toFixed(2) });

  for (const top of [.9, 1.5]) {
    const r = push(top);
    assert.equal(r.clambers, 1, `a ${top} m box on a course is clambered (${say(r)})`);
    assert.ok(Math.abs(r.rise - top) < .1 && r.grounded && r.state === 'ride' && !r.bail, `he stands on the ${top} m top (${say(r)})`);
    assert.ok(r.seconds > .25 && r.seconds < 1.2, `the ${top} m clamber takes ${r.seconds} s`);
    assert.ok(r.z < -3.4, `he ends on the box, not before it (${say(r)})`);
    const park = push(top, { skatepark: true, alwaysSkate: false });
    assert.equal(park.clambers, 1, `the same box in a park is clambered the same way (${say(park)})`);
    assert.ok(Math.abs(park.rise - r.rise) < .05 && Math.abs(park.z - r.z) < .3, `and ends in the same place (${say(park)} vs ${say(r)})`);
  }
  const step = push(.35);
  assert.equal(step.clambers, 0, `a step is walked, not clambered (${say(step)})`);
  const tall = push(2.6);
  assert.ok(tall.clambers === 0 && tall.rise < .05, `a wall too tall to climb is not (${say(tall)})`);

  setLegacyBoardRulesReplay(true);
  try {
    const legacy = push(.9);
    assert.equal(legacy.clambers, 0, `a take from before the board rules has no clamber (${say(legacy)})`);
  } finally { setLegacyBoardRulesReplay(false); }
});
console.log('PASS: a box too high to step onto and too low to hang from is clambered on a course as in a park; steps, tall walls and legacy takes are left alone');

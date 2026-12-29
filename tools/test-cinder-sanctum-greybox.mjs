// Drive the editable grey box from spawn to the gate with ordinary inputs.
//   node tools/test-cinder-sanctum-greybox.mjs [--retry] [--record=/path/to/inputs.json]
// The optional miss tests the last bank. No checkpoint skips or clock changes.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { withBlockworksRuntime } from './blockworks-runner.mjs';

const record = process.argv.find(arg => arg.startsWith('--record='))?.slice('--record='.length);
const retry = process.argv.includes('--retry');
const warn = console.warn;
console.warn = (...args) => {
  // This fixture has collision boxes but no server for crate sculptures.
  const response = args[1]?.response;
  if (response?.url !== '' || response.status !== 404) warn(...args);
};

await withBlockworksRuntime(async r => {
  const { l, p } = r;
  const { JAK_DIRECT_PHYSICS } = await r.server.ssrLoadModule('/src/animation/jakDirectMotion.ts');
  p.onFootJumpStudy = { ...JAK_DIRECT_PHYSICS, flip: true };
  r.stepFor(20);
  assert(p.grounded && p.pos.distanceTo(l.spawnPos) < .3);

  // Northbound legs use distance along -Z and a lane relative to the centre.
  // In the galleries the only travel input is screen Right.
  let east = false, centre = 0;
  const along = () => east ? p.pos.x : -p.pos.z;
  const lane = () => east ? 0 : p.pos.x - centre;
  const north = x => { east = false; centre = x; };
  const banked = [];
  function tick(input = {}) {
    const last = l.activeCheckpoint;
    r.tick(input);
    if (last !== l.activeCheckpoint) banked.push(l.checkpoints.indexOf(l.activeCheckpoint) + 1);
    assert(!p.isBailing && p.state !== 'dead', `Lost footing at frame ${r.frame}, ${p.pos.toArray()}`);
  }
  function drive(target) {
    if (east) return { moveX: 1 };
    const moveX = Math.max(-.82, Math.min(.82, (target - lane()) / 2.1));
    return { moveX, moveY: Math.sqrt(1 - moveX * moveX) };
  }
  function go(to, target = 0, buttons = {}) {
    const stop = r.frame + 510;
    while (along() < to && p.state !== 'finished') {
      tick({ ...drive(target), ...buttons });
      assert(r.frame < stop, `Blocked on the way to ${to} at ${p.pos.toArray()}`);
    }
  }
  function spin(at, target = 0) {
    go(at - 2.3, target);
    go(at - 1.4, target, { spinHeld: true });
    go(at + .5, target);
  }
  function jump(at, target = 0, hold = 6, twice = false) {
    // Run at 9 m/s. Aim the change of lane on release.
    go(at - hold * .15, lane());
    go(at, lane(), { jumpHeld: true });
    tick(drive(target));
    for (let i = 0; i < (twice ? 54 : 34); i++)
      tick({ ...drive(target), jumpHeld: twice && i === 20 });
  }
  function wait(cycle, seconds) {
    // Brake on stone, then wait for the approach point in this cycle.
    for (let i = 0; i < 22; i++) tick();
    const remaining = ((seconds - l.time) % cycle + cycle) % cycle;
    for (let i = 0; i < Math.round(remaining / r.dt); i++) tick();
  }
  function shipment(spins) {
    for (let i = 0; i < spins * 32; i++) tick({ moveX: 1, spinHeld: i % 32 < 6 });
  }

  spin(7); spin(17.5); go(28); wait(4.8, 3.45); jump(44.9); spin(62);
  go(65); wait(4.4, 3.82); jump(70); jump(82, -1);
  go(94, -2); wait(4, 1.42); jump(99, -2.9); jump(112, -2.9);
  go(123, -1.5); go(152.55);

  // First the overlapping handoff, then the reverse, then three in a row.
  east = true;
  spin(16); go(20); wait(3.6, 3.05); jump(25); jump(37); jump(48); spin(58);
  go(62); wait(3.2, 2.5); jump(67); jump(78, 0, 6, true); jump(89); go(98);
  go(133); spin(138); go(143); wait(2.7, 1.92);
  jump(148); jump(159); jump(170.4, 0, 6, true); jump(182); spin(194); go(207.8);

  north(208);
  spin(167); go(203, -1.25); spin(223, -1.2); jump(227, -.5, 7, true); go(251, 1); spin(267);
  go(272); wait(3.4, 1.88); go(280, -2.1);
  jump(285, -2.7); jump(297, .25, 8, true); jump(309, .65);
  go(324, 1); wait(3.15, 1.63); go(334, 3);
  jump(336, 3.5); jump(347.2, .15, 9, true); jump(358, -.6); spin(373, -1.4);
  go(375, -1.4); wait(4.2, 3.34);
  jump(380, -1.4); jump(391, .4, 7, true); jump(403, 2.2, 7, true); jump(415, 2.2, 8); go(432.55);

  east = true;
  spin(222); shipment(6); go(270); shipment(4);
  spin(302); go(306); wait(3.6, 2.65);
  jump(311); jump(321); jump(331.5, 0, 6, true); jump(342); spin(354);

  // The high stair is optional. A fall here can still make the gate.
  jump(365, 0, 13); wait(3.75, 3.03);
  jump(373.15, 0, 5, true); jump(384, 0, 6, true);
  jump(395, 0, 6, true); jump(406, 0, 6, true);
  go(461.9);
  assert(p.hasCrystal, 'Missed the crown');
  north(462);
  spin(450); go(481, -2.9); go(521, -.2); spin(529);
  go(530, -2.7); wait(3, 2.5); jump(534, -3.45); jump(545, -3.45); jump(557, -3.45); spin(571);
  assert.deepEqual(banked, Array.from({ length: 12 }, (_, i) => i + 1));
  assert.equal(p.totalDeaths, 0);

  if (retry) {
    const bank = l.activeCheckpoint;
    // Deliberately coast off the feed belt into the melt.
    r.until(() => p.state === 'dead', { moveY: 1, moveX: .42 }, { allowDeath: true, maxFrames: 250 });
    r.until(() => p.grounded && p.state !== 'dead', {}, { allowDeath: true, maxFrames: 360 });
    assert(p.pos.distanceTo(bank.spawnPos) < .4 && p.hasCrystal, 'Last bank failed to restore');
  }
  go(574); wait(3.9, 1.88); jump(588, -2, 6, true);
  jump(598.55, 1.4, 7, true); jump(610, -1.7, 8, true);
  jump(621.5, -.7, 7, true); jump(633, -.65); go(656);
  assert.equal(p.state, 'finished');
  assert.equal(p.totalDeaths, Number(retry));
  assert(p.hasCrystal);
  if (record) writeFileSync(record, JSON.stringify(r.trace.map(t => t.input)));
  console.log('Cinder Sanctum (Grey Box)', r.frame, 'frames,', banked.length,
    'checkpoints, crystal and gate,', p.totalDeaths, p.totalDeaths === 1 ? 'death' : 'deaths');
}, {
  modulePath: '/src/levels/cinder-sanctum-greybox.ts',
  source: module => module.CINDER_SANCTUM_GREYBOX_LEVEL,
  levelId: 'cinder-sanctum-greybox',
  endlessDeaths: true,
}).finally(() => { console.warn = warn; });

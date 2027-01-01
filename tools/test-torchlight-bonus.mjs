import assert from 'node:assert/strict';
import { withThemedBonusRuntime } from './test-themed-bonus-puzzles.mjs';
import { runInputPilot } from './test-puzzle-trilogy.mjs';
import { runThemedBonusJourney, runThemedBonusWrongOrder } from './themed-bonus-pilot.mjs';
import { runTorchlightBonus } from './torchlight-bonus-pilot.mjs';

function checkStones({ l, THREE, dt }) {
  const rocks = l.nightworksRocks.solids;
  assert.equal(rocks.length, 6);
  assert.equal(l.movers.length, 1);
  const [ridge] = l.movers;
  const bar = l.rails.find(rail => rail.object.userData.sourceName === 'Pendulum rail');
  const path = ridge.mesh.geometry.boundingBox.clone().translate(ridge.base);
  path.min.y -= ridge.amp;
  path.max.y += ridge.amp;
  for (const b of l.crates) assert.ok(!path.intersectsBox(b.box), 'moving ridge crosses a crate');

  // Compare actual ground hits with all five landings and the moving grind
  // surface throughout a cycle, including the two reversals.
  const ray = new THREE.Raycaster(undefined, new THREE.Vector3(0, -1, 0), 0, 2);
  for (let i = 0; i < Math.round(2 * Math.PI / (ridge.speed * dt)); i++) {
    l.update(dt);
    for (const { mesh, bounds } of rocks) {
      const top = mesh.position.y + bounds.max.y;
      ray.ray.origin.set(mesh.position.x, top + 1, 0);
      const hit = l.raycastGround(ray).find(h => h.object === mesh);
      assert.ok(hit && Math.abs(hit.point.y - top) < .001, 'floor moved off the rock');
      if (mesh === ridge.mesh) {
        for (const pt of bar.points) assert.ok(Math.abs(pt.y - top) < .001, 'grind detached from stone');
      }
    }
  }
}

await withThemedBonusRuntime('bonus-nightworks', r => {
  const { p, l, source } = r;
  assert.equal(l.totalCrates, 20);
  assert.equal(l.rails.length, 8);
  assert.equal(p.freeSkate, true);
  checkStones(r);
  const box = name => l.crates.find(b => source.components[b.mesh.userData.editorIdx].nm === name);
  const snapshot = () => l.crates.map(b => [b.alive, b.pending, b.bangUsed, b.fuse, b.mesh.position.y]);
  const initial = snapshot();
  function retry() {
    p.respawn(l, true);
    assert.equal(p.cratesBroken, 0);
    assert.equal(l.explosions.length, 0);
    assert.deepEqual(snapshot(), initial);
    assert.ok(p.freeSkate);
  }

  // Keep going to the gate after each mistake. Even jumping at every fork
  // misses the green switch. Firing it without first making the TNT is final.
  for (const [route, count] of Object.entries({ straight: 9, skipWick: 11, shortcut: 10, lowCrown: 17, skipSparks: 18 })) {
    const pilot = route === 'shortcut' ? runThemedBonusWrongOrder : ctx => runTorchlightBonus(ctx, { route });
    const run = runInputPilot(r, pilot);
    assert.equal(run.state, 'finished', route);
    assert.equal(run.deaths, 0);
    assert.ok(run.mounted);
    assert.equal(run.gemEarned, false);
    assert.equal(run.cratesBroken, count, route);
    const armed = route !== 'straight' && route !== 'skipWick', fired = route !== 'shortcut';
    assert.equal(box('Fill the fuse').bangUsed, armed);
    assert.equal(box('Fire the lanterns').bangUsed, fired);
    assert.equal(box('Pilot light').alive, !fired);
    assert.equal(box('Light the crown').bangUsed, armed && fired);
    assert.equal(box('Crown life').pending, !(armed && fired));
    if (route === 'shortcut') assert.ok(run.bars.includes('Cold shortcut'));
    if (route === 'lowCrown') assert.ok(box('Crown life').alive);
    console.log(route, count, 'of', run.totalCrates, 'boxes, gate reached without the gem');
    retry();
  }
  const miss = runInputPilot(r, ctx => runTorchlightBonus(ctx, { route: 'missCatch' }));
  assert.equal(miss.state, 'dead');
  assert.equal(miss.gemEarned, false);
  retry();

  if (!process.argv.includes('--negative-only')) {
    for (const pilot of [runThemedBonusJourney, ctx => runTorchlightBonus(ctx, { offset: -1, start: 124 })]) {
      const before = r.frame;
      const run = runInputPilot(r, pilot);
      assert.equal(run.state, 'finished');
      assert.equal(run.cratesBroken, l.totalCrates);
      assert.equal(run.deaths, 0);
      assert.ok(run.gemEarned && run.mounted);
      assert.ok(run.grindFrames > (r.frame - before) / 2);
      assert.deepEqual(run.bars, ['First climb', 'High wick', 'Torch tongue', 'Firebox', 'Crown run',
        'Lantern crown', 'Pendulum rail', 'Pendulum rail']);
      console.log(run.cratesBroken, 'boxes on board, grinding', run.grindFrames, 'of', r.frame - before, 'frames');
      retry();
    }
  }
  console.log('PASS Torchlight Trouble Bonus', process.argv.includes('--negative-only') ? 'misses and retries' :
    'high, low, high, moving rail recatch, all boxes, misses and retries');
}, { maxFrames: 20000 });

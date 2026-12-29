// Build the whole course. The floor under a pedestal matters because a
// nearby bank can pull a switch down into the shelf during level loading.
import assert from 'node:assert/strict';
import { withSkateRuntime } from './jungle-cup-harness.mjs';
import { prepareCrateModels } from './headless-crate-models.mjs';
import { normalizeGameInput } from './blockworks-runner.mjs';

const sites = [
  ['pier-pressure', 'Bend: the ! beside the rail', 'Bend: the rail into the screen'],
  ['pier-pressure', 'Encore: the ! beside the rail', 'Encore: the rail'],
  ['test', 'Grind · changeover', 'Test Course 119'],
  ['tribal-run-greybox', 'The collar switch', 'Collar string'],
  ['tribal-run-greybox', 'Open the seed pods', 'High bough'],
  ['tribal-run-greybox', 'Final stroke', 'Over the crown'],
  ['haunted-hassle-greybox', 'Ticket punch', 'Exchange · ride the ticket punch'],
  ['deadwater-park-greybox', 'Timing switch', 'Splashdown · the lane rope'],
  ['deadwater-park-greybox', 'Light the tunnel', 'The live rail'],
];

await withSkateRuntime(async ({ server, THREE, scene, Level, level: stock, player: p, CONST }) => {
  const { findLevel } = await server.ssrLoadModule('/src/level.ts');
  const { loadGreyboxLevel } = await server.ssrLoadModule('/src/greyboxLevels.ts');
  stock.setActive(false);
  p.competitionMode = false;
  for (const id of new Set(sites.map(([id]) => id))) {
    const entry = id.endsWith('-greybox') ? (await loadGreyboxLevel(id)).entry : findLevel(id);
    const level = new Level(scene, entry);
    try {
      p.enterLevel(id);
      for (const [course, name, bar] of sites) {
        if (course === id) checkSwitch(level, entry.data, name, bar);
      }
    } finally {
      level.dispose();
    }
  }

  function checkSwitch(level, data, name, bar) {
    const button = data.components.find(k => k.t === 'crate' && k.nm === name);
    const rail = data.components.find(k => k.t === 'rail' && k.nm === bar);
    assert(rail && button && ['bang', 'nitrobang'].includes(button.kind), name);
    const [x, y, z] = button.p;
    const stand = data.components.filter(k => k.nm === name + ' · switch pedestal');
    assert.equal(stand.length, 2, name);
    for (const part of stand) {
      assert(part.solid === false && part.scenerySolid === false, name);
      assert(Math.hypot(part.p[0] - x, part.p[2] - z) < 0.02, name);
    }
    const top = Math.max(...stand.map(k => k.p[1] + Math.max(...k.vertices.filter((_, i) => i % 3 === 1))));
    assert(Math.abs(top - y) < 0.02, name + ' needs support at the box base');
    const rewards = data.components.filter(k => k.t === 'crate' &&
      (button.kind === 'nitrobang' ? k.kind === 'nitro' : k.outline && k.grp === button.grp));
    assert(rewards.length > 0, name + ' needs targets');
    const line = level.rails.find(r => r.object.userData.sourceName === bar);
    const crate = level.crates.find(c => (c.bang || c.nitroBang) &&
      Math.hypot(c.mesh.position.x - x, c.mesh.position.z - z) < 0.02);
    assert(line && crate, name + ' needs the loaded rail and switch');
    assert(Math.abs(crate.box.min.y - top) < 0.02,
      name + ' sits at ' + crate.box.min.y + ' but the shelf is at ' + top);
    const targets = level.crates.filter(c => crate.nitroBang ? c.nitro : c.wasOutline && c.groupIds?.includes(button.grp));
    assert.equal(targets.length, rewards.length, name + ' needs its whole circuit');
    const target = line.closest(new THREE.Vector3(x, y, z)).t;
    const at = Math.max(0.14, target - 5), heading = line.tangentAt(at);
    heading.y = 0;
    heading.normalize();
    const position = line.pointAt(at);
    position.y += CONST.railRideHeight;
    for (const speed of [12, 24]) for (const stance of [-1, 1]) for (const spin of [false, true]) {
      const label = [name, speed, stance, spin ? 'spin' : 'grind'].join(' / ');
      // Drop into the normal catch envelope, before the switch.
      p.respawn(level, true, false, { position, heading });
      level.update(0);
      scene.updateMatrixWorld(true);
      p.pos.copy(position);
      p.prevPos.copy(position);
      p.axisF.copy(heading);
      p.axisL.set(heading.z, 0, -heading.x);
      p.camDir.copy(heading);
      p.state = 'air';
      p.grounded = false;
      p.freeSkate = p.airFromSkate = true;
      p.speed = speed;
      p.vVel = -1;
      p.stance = stance;
      let previous = {};
      for (let i = 0; i < 80; i++) {
        const lead = (target - p.grindT) / p.speed;
        const input = normalizeGameInput({
          grindHeld: true,
          spinHeld: spin && p.state === 'grind' && lead < 0.17 && lead > 0.08,
        }, previous);
        p.beginFixedStep();
        p.step(CONST.fixedStep, input, level);
        level.update(CONST.fixedStep);
        p.flushLevelCrateRewards(level);
        p.commitRenderStep(level);
        input.consumeEdges();
        previous = input;
        if (i < 5 && p.grindRail !== line) continue;
        assert(p.grindRail === line && !p.isBailing, label + ' lost the rail');
        assert(!p.playerBox.intersectsBox(crate.box), label + ' clipped the steel');
        if (p.grindT > target + 0.8) break;
      }
      assert(p.grindT > target + 0.8, label + ' stalled');
      assert(Math.abs(crate.box.min.y - top) < 0.02, label + ' sank into the shelf');
      assert.equal(!!crate.bangUsed, spin, label);
      for (const c of targets) {
        assert.equal(c.nitro ? c.alive : !!c.pending, !spin, label + ' did not match the circuit');
      }
    }
    console.log('PASS', name, 'clears the rail and responds to spin in both stances');
  }
}, { prepareRuntime: prepareCrateModels });

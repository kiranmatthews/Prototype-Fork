import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

await withSkateRuntime(async ({ THREE, server, Player, Level, CONST }) => {
  const { BailTrial, yard, trials } = await server.ssrLoadModule('/src/bailLab/trials.ts');
  const scene = new THREE.Scene(),
    level = new Level(scene, { id: 'bail-yard', name: yard.name, data: yard });
  const p = new Player(scene),
    trial = new BailTrial(p, level, 'rear');
  const input = makeInput({ inventoryHeld: true });
  p.rawInput = input;
  const rows = [];
  const costs = [];
  const { SkaterRagdollRig } = await server.ssrLoadModule('/src/character/skaterRagdollRig.ts');
  const simulate = SkaterRagdollRig.prototype.simulate;
  SkaterRagdollRig.prototype.simulate = function (...args) {
    const start = performance.now();
    const out = simulate.apply(this, args);
    costs.push(performance.now() - start);
    return out;
  };
  for (const physics of ['classic', 'active'])
    for (const name of Object.keys(trials).filter((k) => k !== 'free')) {
      p.bailPhysics = physics;
      trial.reset(name);
      input.moveY = name === 'drop' ? 1 : 0;
      let begin = -1,
        finish = -1,
        active = false,
        deck = false,
        atImpact = 0;
      let contacts = [],
        lastHeight = 0,
        maxHeight = 0,
        biggestStep = 0;
      let releaseSpeed = null,
        exitY = null;
      let lastContact = -1;
      const ankle = new THREE.Vector3(),
        old = new THREE.Vector3();
      for (let frame = 0; frame < 420; frame++) {
        trial.tick(CONST.fixedStep, input);
        const pos = p.pos;
        assert.ok(Number.isFinite(pos.x + pos.y + pos.z), JSON.stringify([physics, name, frame]));
        if (p.isBailing) {
          p.ankleR.getWorldPosition(ankle);
          if (begin < 0) {
            begin = frame;
            atImpact = p.speed;
            old.copy(ankle);
          }
          biggestStep = Math.max(biggestStep, ankle.distanceTo(old));
          old.copy(ankle);
          active ||= !!p.articulated?.active;
          deck ||= p.ragdollDiagnostics.deckLoose;
          if (p.looseBoard && releaseSpeed === null) {
            releaseSpeed = p.looseBoard.velocity.dot(p.axisF);
          }
          if (name === 'drop' && exitY === null && p.ragImpacts) exitY = p.vVel;
          if (active) {
            const body = p.articulated.body;
            assert.ok(body.points.every(Number.isFinite));
            contacts = p.bailContactOrder.slice();
            lastContact = -1;
            for (const id of body.contactOrder) {
              assert.ok(body.contactTimes[id] >= lastContact);
              lastContact = body.contactTimes[id];
            }
            for (let i = 1; i < body.points.length; i += 3)
              maxHeight = Math.max(maxHeight, body.points[i] - pos.y);
          }
          lastHeight = pos.y;
        } else if (begin >= 0) {
          finish = frame;
          break;
        }
      }
      rows.push({
        physics,
        name,
        begin,
        finish,
        ticks: finish - begin,
        active,
        deck,
        contacts,
        atImpact,
        lastHeight,
        maxHeight,
        biggestStep,
        releaseSpeed,
        exitY,
      });
    }
  console.table(
    rows.map(({ physics, name, begin, ticks, active, deck, contacts, biggestStep }) => ({
      physics,
      name,
      begin,
      ticks,
      active,
      deck,
      first: contacts.slice(0, 3).join(', '),
      maxDisplacement: biggestStep.toFixed(2),
    })),
  );
  for (const row of rows) {
    assert.ok(row.begin >= 0 && row.finish > row.begin && row.ticks < 240, JSON.stringify(row));
    if (row.physics === 'active' && row.name !== 'runout') {
      assert.ok(row.active && row.contacts.length > 0 && row.maxHeight < 4, JSON.stringify(row));
      assert.equal(row.deck, row.name !== 'drop', JSON.stringify(row));
    }
  }
  for (const name of ['rear', 'nose']) {
    const [classic, active] = rows.filter((r) => r.name === name);
    assert.equal(active.begin, classic.begin);
    assert.ok(active.ticks + 5 < classic.ticks, JSON.stringify([classic, active]));
  }
  const result = (name) => rows.find((r) => r.name === name && r.physics === 'active');
  assert.ok(result('rear').releaseSpeed > result('rear').atImpact, 'rear slip sends the deck down the line');
  assert.ok(result('nose').releaseSpeed < result('nose').atImpact, 'nose slip leaves the deck behind');
  assert.ok(
    result('rail').releaseSpeed < result('rail').atImpact * 0.6,
    'crossbar catches the travelling board',
  );
  assert.ok(result('rear').biggestStep < 0.5 && result('nose').biggestStep < 0.5, 'manual sole teleported');
  assert.ok(
    result('drop')
      .contacts.slice(0, 2)
      .every((part) => part.endsWith('foot')),
  );
  assert.ok(
    result('drop').exitY !== null && result('drop').exitY < 2,
    'feet-first impact launched the rider',
  );
  assert.ok(result('fling').contacts.length > 0 && result('fling').ticks > result('rear').ticks);
  assert.equal(result('runout').active, false);
  costs.sort((a, b) => a - b);
  console.log('Articulated simulation and surface sampling per tick', {
    samples: costs.length,
    medianMs: costs[Math.floor(costs.length * 0.5)].toFixed(3),
    p95Ms: costs[Math.floor(costs.length * 0.95)].toFixed(3),
  });
  SkaterRagdollRig.prototype.simulate = simulate;
  level.dispose();
});

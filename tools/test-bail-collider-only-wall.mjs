import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

// A wall path that is a collider only (`invisible: true`) is solid to the rider's point and has no mesh in the
// world, so the fallen rider's own simulated body cannot meet it. Where the point is put back from such a wall
// and nothing drawn faces his body there (as here: the collider stands alone), the body has to lose its pace into
// it too (Player.stopFallenBodyAtColliderOnlyPath). When it kept that pace, a supported tumble threw the point at
// the wall again every step: off a deck that ends short of the wall he was struck some dozens of times, and on a
// glancing line he never got up.
await withSkateRuntime(async ({ THREE, Level, Player, CONST }) => {
  const EDGE = 10, RUN_UP = 5, THICK = 1.5; // the deck ends at z = EDGE; he falls RUN_UP short of it, travelling +Z
  const fall = ({ invisible, gap, speed, angle }) => {
    const a = THREE.MathUtils.degToRad(angle);
    const start = [-Math.tan(a) * RUN_UP, 4, EDGE - RUN_UP];
    const scene = new THREE.Scene();
    const level = new Level(scene, { id: 'collider-only-wall', name: 'Collider-only wall', data: { v: 1,
      name: 'Collider-only wall', spawn: start, killY: -20, components: [
        { t: 'platform', p: [0, -.5, 0], s: [160, 1, 120], edgeGrinding: false },
        { t: 'platform', p: [0, 2, 0], s: [140, 4, EDGE * 2], edgeGrinding: false }, // the deck: top at y = 4
        { t: 'wallpath', nm: 'wall past the deck', p: [0, 0, EDGE + gap + THICK / 2], pts: [[-30, 0], [30, 0]],
          w: THICK, rise: 12, collisionHeight: 40, ...(invisible ? { invisible: true } : {}) },
        { t: 'gate', p: [70, 0, -50] }, { t: 'camnode', p: [0, 0, -20] }, { t: 'camnode', p: [0, 0, 30] },
      ] } });
    scene.updateMatrixWorld(true);
    const input = makeInput();
    const player = new Player(scene);
    player.rawInput = input; player.endlessDeaths = true;
    const heading = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    // Respawned AT the place he falls: his body is begun from where he is drawn.
    player.respawn(level, true, true, { position: new THREE.Vector3(...start), heading });
    player.axisF.copy(heading); player.axisL.set(player.axisF.z, 0, -player.axisF.x);
    player.speed = speed; player.freeSkate = true;
    player.groundHit = player.queryGround(level);
    assert.ok(player.groundHit, 'missing actual support');
    player.pos.y = player.groundHit.y; player.prevPos.copy(player.pos);
    player.rideNormal.copy(player.groundHit.normal);
    player.bail();
    assert.equal(player.isBailing, true);
    let up = -1;
    for (let frame = 0; frame < 480 && up < 0; frame++) {
      player.step(CONST.fixedStep, input, level); level.update(CONST.fixedStep); input.consumeEdges();
      assert.ok(player.pos.toArray().every(Number.isFinite), 'nonfinite position');
      if (!player.isBailing) up = (frame + 1) / 60;
    }
    const result = { up, hits: player.ragdollWallImpactCount, deaths: player.totalDeaths, grounded: player.grounded };
    level.dispose();
    return result;
  };
  const cases = [
    // [the wall, the fall, most seconds down]
    ['collider-only', 'straight at it, 0.33 m past the edge', { gap: .33, speed: 26, angle: 0 }, 3],
    ['visible', 'straight at it, 0.33 m past the edge', { gap: .33, speed: 26, angle: 0 }, 3],
    // (past the edge by more than half his own depth he can also drop into the slot in front of the wall, and is
    // slow to get up out of it whatever the wall is: what is asked here is that he does get up)
    ['collider-only', 'glancing, 0.6 m past the edge', { gap: .6, speed: 14, angle: 30 }, 8],
    ['collider-only', 'glancing at speed, 0.6 m past the edge', { gap: .6, speed: 26, angle: 30 }, 8],
  ];
  let longest = 0;
  for (const [wall, label, at, most] of cases) {
    const name = `${wall} wall path, ${label}`;
    const { up, hits, deaths, grounded } = fall({ ...at, invisible: wall === 'collider-only' });
    assert.ok(up > 0, `${name}: still down after eight seconds (${hits} wall hits)`);
    assert.ok(hits <= 3, `${name}: thrown at the wall ${hits} times`);
    assert.ok(up <= most, `${name}: down for ${up.toFixed(2)}s`);
    assert.equal(deaths, 0, `${name}: the fall killed him`);
    assert.equal(grounded, true, `${name}: got up without support`);
    longest = Math.max(longest, up);
  }
  console.log(`PASS A fallen rider is stopped by a collider-only wall path as by a visible one: ${cases.length} falls ` +
    `off a deck that ends short of the wall, at most 3 wall hits each. Longest ${longest.toFixed(2)}s down.`);
});

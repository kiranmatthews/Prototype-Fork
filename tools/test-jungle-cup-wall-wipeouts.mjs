import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

// WIPEOUTS IN THE AIR AT A VERT WALL. The rider skates at the Jungle Cup's south wall, ollies on the way to it or
// up it, and loses it in the air, so that his body is thrown at the wall's face. Every fall has to end with him up
// on his feet in the park (the board where it fell, as on the Shopify page), never:
//  - in under the wall's own deck: the wall is a thin shell, its face is his point's ground, and his point once
//    came out behind it and he got up down there on the foundation (Player.stoppedByOwnFace);
//  - hovering on the face below the coping. There the face is too steep to lie on and he tumbles down it, but his
//    body, lying pressed into it, carried his point back up each time, and he was never still long enough to get
//    up (BAIL_FALL_LINE in src/player.ts). It came of about one fall in forty, and of what earlier falls had left
//    in his body, so the falls here are many and are taken one after another, as a player takes them.
await withSkateRuntime(async ({ THREE, player, level, step }) => {
  const fromAbove = new THREE.Raycaster(), straightDown = new THREE.Vector3(0, -1, 0);
  const underOwnWall = () => {
    fromAbove.set(new THREE.Vector3(player.pos.x, 30, player.pos.z), straightDown); fromAbove.far = 60;
    const top = fromAbove.intersectObjects(level.groundMeshes, false)[0];
    return !!top && top.object.name === 'vertramp' && top.point.y > player.pos.y + 1;
  };
  const approach = () => {
    player.respawn(level, true, true, { position: new THREE.Vector3(0, .1, 10), heading: new THREE.Vector3(0, 0, 1) });
    player.axisF.set(0, 0, 1); player.axisL.set(player.axisF.z, 0, -player.axisF.x);
    player.speed = 15.3; player.freeSkate = true;
    player.groundHit = player.queryGround(level);
    assert.ok(player.groundHit, 'missing actual support');
    player.pos.y = player.groundHit.y; player.prevPos.copy(player.pos);
    player.rideNormal.copy(player.groundHit.normal);
  };
  const ride = frame => makeInput({ jumpHeld: true, jumpPressed: frame === 0 });
  // The first step of the climb: the ollies are let go from a little before it to a little after it.
  approach();
  let foot = -1;
  for (let frame = 0; frame < 300 && foot < 0; frame++) {
    step(ride(frame));
    if (player.grounded && player.groundHit?.vert === true && player.rideNormal.y < .97) foot = frame;
  }
  assert.ok(foot >= 0, 'the wall was not reached');
  let falls = 0, longest = 0;
  for (let release = foot - 24; release <= foot + 12; release += 3) for (const wait of [1, 3, 5, 8, 12, 17]) {
    approach();
    let wentUp = false;
    for (let frame = 0; frame <= release + wait; frame++) {
      step(frame < release ? ride(frame) : makeInput(frame === release ? { jumpReleased: true } : {}));
      if (frame > release && !player.grounded) wentUp = true;
    }
    if (player.grounded || player.isBailing || !wentUp) continue; // only a wipeout in the air is asked about
    const label = `let go ${release - foot} steps from the wall's foot, ${wait} steps up in the air`;
    player.bail();
    assert.equal(player.isBailing, true, `${label}: no wipeout`);
    let up = -1;
    for (let frame = 0; frame < 600; frame++) {
      step(makeInput());
      assert.ok(player.pos.toArray().every(Number.isFinite), `${label}: nonfinite position`);
      assert.ok(!underOwnWall(), `${label}: went through the wall, in under its deck`);
      assert.ok(player.pos.y >= -.05, `${label}: clipped below the foundation`);
      assert.equal(player.totalDeaths, 0, `${label}: fell out of the park`);
      if (!player.isBailing) { up = (frame + 1) / 60; break; }
    }
    const at = player.pos.toArray().map(v => v.toFixed(2)).join(', ');
    assert.ok(up > 0, `${label}: never got up in ten seconds (at ${at}, on ground reading ${player.groundHit?.normal.y.toFixed(2)})`);
    assert.equal(player.grounded, true, `${label}: up without support`);
    // (he gets up on foot, as on the Shopify page, his board where it fell: X with the stick mounts it again)
    assert.equal(player.freeSkate, false, `${label}: the board was handed back`);
    falls++; longest = Math.max(longest, up);
  }
  assert.ok(falls >= 40, `only ${falls} of the placements were wipeouts in the air`);
  console.log(`PASS Jungle Cup wall wipeouts: ${falls} falls in the air at the south wall, taken one after another; each got up on foot in the park, none in under the wall's deck or left on its face. Longest ${longest.toFixed(2)}s down.`);
});

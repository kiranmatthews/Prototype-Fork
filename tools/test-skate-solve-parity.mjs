// BoneMan's limb solve rebuilds only the matrices of the limb it turns
// (src/skateAnimation.ts, `solve`); `solveByWalking` is the same solve with
// every reading taken through a walk to the scene root, as it was first
// written. Through rides, grinds, grabs, flips, backflips and stalls in both
// stances, every solve here is run both ways from one complete state of the
// player, and both must leave the same bits behind: every joint's position,
// quaternion, Euler angles and scale, every local and world matrix (stale
// ones included), the update flags, the shared rotation scratch and the
// distance returned.
import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

await withSkateRuntime(async ({ player: p, level, THREE, server }) => {
  const { SkateAnimation } = await server.ssrLoadModule('/src/skateAnimation.ts');
  const { Rail } = await server.ssrLoadModule('/src/rails.ts');
  const { DECK_TRICKS, GRAB_TRICKS } = await server.ssrLoadModule('/src/skateTricks.ts');
  const proto = SkateAnimation.prototype, fast = proto.solve, walking = proto.solveByWalking;
  assert.equal(typeof walking, 'function', 'the walking solve is the statement of what a solve leaves behind');
  const v = (...xyz) => new THREE.Vector3(...xyz), up = v(0, 1, 0);

  // Everything a solve could touch: the player's subtree and the nodes above it.
  const nodesOf = animation => {
    const nodes = [];
    animation.group.traverse(node => nodes.push(node));
    for (let node = animation.group.parent; node; node = node.parent) nodes.push(node);
    return nodes;
  };
  const NUMBERS = 3 + 4 + 3 + 3 + 16 + 16;
  const snapshot = (animation, nodes) => {
    const out = new Float64Array(nodes.length * NUMBERS + 4), flags = [];
    let at = 0;
    for (const node of nodes) {
      const { position: t, quaternion: q, scale: s, rotation: r } = node;
      out.set([t.x, t.y, t.z, q.x, q.y, q.z, q.w, s.x, s.y, s.z, r.x, r.y, r.z], at); at += 13;
      out.set(node.matrix.elements, at); at += 16;
      out.set(node.matrixWorld.elements, at); at += 16;
      flags.push(`${r.order}${node.matrixWorldNeedsUpdate ? 1 : 0}`);
    }
    const q = animation.q; out.set([q.x, q.y, q.z, q.w], at);
    return { out, flags: flags.join() };
  };
  const restore = (animation, nodes, { out }) => {
    let at = 0;
    for (const node of nodes) {
      node.position.set(out[at], out[at + 1], out[at + 2]);
      // Quaternion and Euler angles are written beneath three.js's mirror
      // between them: through it, each would be recomputed from the other.
      const q = node.quaternion, r = node.rotation;
      q._x = out[at + 3]; q._y = out[at + 4]; q._z = out[at + 5]; q._w = out[at + 6];
      node.scale.set(out[at + 7], out[at + 8], out[at + 9]);
      r._x = out[at + 10]; r._y = out[at + 11]; r._z = out[at + 12];
      at += 13;
      node.matrix.fromArray(out, at); at += 16;
      node.matrixWorld.fromArray(out, at); at += 16;
    }
    animation.q.set(out[at], out[at + 1], out[at + 2], out[at + 3]);
  };
  const restoreFlags = (nodes, flags) => {
    const list = flags.split(',');
    nodes.forEach((node, i) => { node.matrixWorldNeedsUpdate = list[i].endsWith('1'); });
  };

  let solves = 0, fallbacks = 0, alignedBackflipFeet = 0, inFast = false, fastMs = 0, walkingMs = 0;
  const variants = new Map();
  proto.solveByWalking = function (...args) { if (inFast) fallbacks++; return walking.apply(this, args); };
  proto.solve = function (limb, target, rotation, pole, weight = 1, iterations = 64, frame, aligned = false) {
    const nodes = nodesOf(this);
    // Fresh copies of the arguments for each run: a caller may lend scratch
    // that the solve itself overwrites (the rotation scratch is shared).
    const args = () => [limb, target.clone(), rotation.clone(), pole.clone(), weight, iterations, frame, aligned];
    const before = snapshot(this, nodes);
    // Backflips now plant the sole on the rotating deck. Exercise the old
    // body-relative orientation too, from the identical moving target,
    // then put it back before comparing the two live, aligned solves.
    if (aligned && frame === this.body && p.specialFlip?.id === 'backflip' && this.feet.includes(limb)) {
      alignedBackflipFeet++;
      this.solve(limb, target.clone(), rotation.clone(), pole.clone(), weight, iterations, frame, false);
      restore(this, nodes, before);
      restoreFlags(nodes, before.flags);
      assert.deepEqual(snapshot(this, nodes), before, 'the reference backflip leaked into the live pose');
    }
    let t0 = performance.now();
    const expectedValue = walking.apply(this, args());
    walkingMs += performance.now() - t0;
    const expected = snapshot(this, nodes);
    restore(this, nodes, before); restoreFlags(nodes, before.flags);
    assert.deepEqual(snapshot(this, nodes), before, 'the state could not be put back for the second run');
    t0 = performance.now(); inFast = true;
    let value;
    try { value = fast.call(this, ...args()); } finally { inFast = false; }
    fastMs += performance.now() - t0;
    const actual = snapshot(this, nodes);
    const attitude = aligned ? 'laid on a plane' : frame === this.body ? 'against the body' : frame ? 'against another frame' : 'against the world';
    const label = `${limb.root.name.startsWith('hip') ? 'foot' : 'hand'}, ${attitude}, bound ${iterations}`;
    variants.set(label, (variants.get(label) ?? 0) + 1);
    assert.ok(Object.is(value, expectedValue), `${label}: returned ${value}, the walking solve ${expectedValue}`);
    assert.equal(actual.flags, expected.flags, `${label}: update flags or Euler orders differ`);
    for (let i = 0; i < actual.out.length; i++) {
      if (Object.is(actual.out[i], expected.out[i])) continue;
      const node = nodes[Math.floor(i / NUMBERS)], field = i % NUMBERS;
      const what = field < 13 ? ['position', 'quaternion', 'scale', 'rotation'][field < 3 ? 0 : field < 7 ? 1 : field < 10 ? 2 : 3]
        : field < 29 ? 'matrix' : 'matrixWorld';
      assert.fail(`${label}: ${node?.name || node?.type || 'rotation scratch'} ${what} is ${actual.out[i]}, the walking solve left ${expected.out[i]}`);
    }
    solves++;
    return value;
  };

  const tick = () => { p.runTime += 1 / 60; p.syncVisual(makeInput(), 1 / 60); };
  const settle = (count = 30) => { for (let f = 0; f < count; f++) tick(); };
  const reset = (stance = 1, heading = v(0, 0, -1)) => {
    p.respawn(level, true, true, { position: v(0, 5, 0), heading });
    p.freeSkate = p.airFromSkate = true; p.visualYaw = Math.atan2(heading.x, heading.z) - Math.PI;
    p.sidePose = p.deckPose = p.skatePose = 1; p.speed = 10; p.stance = stance; p.skateMountT = -1;
    p.state = 'air'; p.grounded = false; p.balance = 0; p.wallridePose = 0; p.grabPose = 0;
    p.grindPoseX = p.grindPoseZ = p.grindYawPose = p.grindCrossPose = 0;
    p.alignPose = p.slopePose = p.slopeRoll = 0; p.specialGrind = p.specialFlip = p.specialGrab = null;
    p.manualing = 0; p.charging = false; p.chargeTimer = 0; p.flipT = 0; p.grabPhase = 'none';
    p.lipStyle = null; p.lipStallT = 0; p.wallriding = false;
  };

  const heading = v(Math.sin(.4), 0, -Math.cos(.4)).normalize();
  for (const stance of [-1, 1]) {
    // Rolling, loading the legs, and both manuals with the arms balancing.
    reset(stance, heading); p.state = 'ride'; p.grounded = true; p.speed = 6; settle(40);
    p.charging = true; p.chargeTimer = 999; settle(20);
    p.charging = false; p.chargeTimer = 0;
    for (const type of [-1, 1]) { reset(stance, heading); p.state = 'ride'; p.grounded = true; p.manualing = type; p.balance = .5; settle(30); }
    // Grinds on a sloped rail that crosses the world axes.
    for (const style of ['normal', 'nose', 'five0', 'smith', 'crook', 'board']) {
      const rail = new Rail([v(-30, 9, 14), v(30, 3, -14)], false), t = rail.totalLength / 2, tangent = rail.tangentAt(t);
      reset(stance, tangent); p.state = 'grind'; p.grindRail = rail; p.grindT = t; p.grindDir = 1; p.grindStyle = style;
      p.grindApproachSide = stance; p.grindCrossDir = 1; p.grindYawDir = stance;
      p.pos.copy(rail.pointAt(t)).addScaledVector(up, .15); p.prevPos.copy(p.pos); settle(20);
    }
    // Every grab, held and let go: the gripping hand and the free one.
    for (const grab of GRAB_TRICKS) { reset(stance, heading); p.grabKind = grab.kind; p.grabPhase = 'held'; settle(16); p.grabPhase = 'none'; settle(8); }
    // Every deck trick through its cycle, then the Backflip.
    for (const trick of DECK_TRICKS) {
      reset(stance, heading); p.flipKind = trick.kind; p.flipDuration = 1;
      for (let f = 0; f <= 40; f++) { p.flipT = Math.max(.000001, 1 - f / 40); tick(); }
    }
    reset(stance, heading); p.specialFlip = { id: 'backflip' }; p.flipKind = 'kick'; p.flipDuration = 1;
    for (let f = 0; f <= 40; f++) { p.flipT = Math.max(.000001, 1 - f / 40); tick(); }
    // Lip stalls and a Darkslide.
    for (const lip of ['axle', 'rock', 'nose', 'tail']) { reset(stance, heading); p.state = 'ride'; p.grounded = true; p.lipStyle = lip; p.lipStallT = 5; settle(16); }
    const rail = new Rail([v(0, 5, 10), v(0, 5, -10)], false);
    reset(stance); p.state = 'grind'; p.grindRail = rail; p.grindT = 10; p.grindDir = 1; p.grindStyle = 'board'; p.grindCrossDir = 1; p.specialGrind = { id: 'darkslide' }; settle(20);
  }

  // The joints' Euler angles still follow their quaternions once a solve is over.
  for (const limb of [...p.skateAnimation.feet, ...p.skateAnimation.hands]) for (const joint of [limb.root, limb.mid, limb.end]) {
    const turn = new THREE.Quaternion().setFromAxisAngle(v(.3, .8, .5).normalize(), .7);
    joint.quaternion.copy(turn);
    const mirrored = new THREE.Euler().setFromQuaternion(turn, joint.rotation.order);
    assert.ok(Object.is(joint.rotation.x, mirrored.x) && Object.is(joint.rotation.y, mirrored.y) && Object.is(joint.rotation.z, mirrored.z),
      `${joint.name}: its Euler angles no longer follow its quaternion after a solve`);
  }

  assert.equal(fallbacks, 0, 'every limb of this rig is one line of joints, and was solved without walking');
  assert.ok(alignedBackflipFeet >= 100, 'backflip soles did not follow the deck through the turn');
  const count = text => [...variants].filter(([label]) => label.startsWith(text)).reduce((sum, [, n]) => sum + n, 0);
  for (const kind of ['foot, laid on a plane', 'foot, against the body', 'foot, against the world', 'hand, laid on a plane', 'hand, against the world'])
    assert.ok(count(kind) >= 100, `only ${count(kind)} solves compared of the kind "${kind}"`);
  for (const [label, n] of [...variants].sort()) console.log(`  ${String(n).padStart(5)}  ${label}`);
  console.log(`PASS ${solves} limb solves left the same bits as the walking solve (${(walkingMs / solves).toFixed(3)} ms each walking, ${(fastMs / solves).toFixed(3)} ms on the limb's own joints).`);
});

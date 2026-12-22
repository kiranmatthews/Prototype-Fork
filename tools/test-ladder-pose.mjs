// Exercise rendered grips through the same appearance and animation layers as gameplay.
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from './jungle-cup-harness.mjs';

const data = { v: 1, name: 'Ladder contacts', spawn: [0, .1, 3], killY: -12, components: [
  { t: 'platform', p: [0, -.5, 0], s: [20, 1, 18] },
  { t: 'rigging', p: [0, 6.3, 0], len: 6.3, w: 7.2, yaw: 24, amp: .14, speed: 1.64 },
  { t: 'ladder', p: [7, 5.6, 0], len: 5.6 },
  { t: 'gate', p: [0, 0, -6] },
] };

await withSkateRuntime(async ({ player, level, server, CONST, THREE }) => {
  const { ladderHandOpen } = await server.ssrLoadModule('/src/animation/ladderPose.ts');
  const [net, ladder] = level.ladders;
  const rows = net.root.getObjectByName('Ratlines');
  const matrix = new THREE.Matrix4(), centre = new THREE.Vector3();
  const at = name => player.group.getObjectByName(name).getWorldPosition(new THREE.Vector3());
  const side = sign => sign < 0 ? 'left' : 'right';
  const socket = (sign, hand) => at(`socket-${hand ? 'grip' : 'foot'}-${side(sign)}`);
  const tick = (moveX = 0, moveY = 0, extra = {}) => {
    player.step(CONST.fixedStep, makeInput({ moveX, moveY, ...extra }), level);
    level.update(CONST.fixedStep);
    player.commitRenderStep(level);
  };
  const start = (vy, target = net) => {
    player.respawn(level, true);
    player.competitionMode = false;
    for (let i = 0; i < 18; i++) tick();
    target.feet(1.94, player.pos);
    player.prevPos.copy(player.pos);
    player.state = 'air';
    player.grounded = false;
    player.groundHit = null;
    player.vVel = vy;
    tick(0, 1);
    assert.equal(player.heldLadder, target);
    return player.ladderGrip;
  };
  // Read the rendered mesh. Compare transverse rope coordinates on
  // successive frames to catch both drifting along it and changing rows.
  const locate = (sign, hand) => {
    const point = socket(sign, hand);
    if (!hand) {
      point.y -= .061;
      point.addScaledVector(net.out, -.055);
    }
    let best = null;
    for (let row = 0; row < rows.count; row++) {
      rows.getMatrixAt(row, matrix);
      rows.localToWorld(centre.setFromMatrixPosition(matrix));
      const across = centre.sub(point).dot(net.right);
      const error = centre.addScaledVector(net.right, -across).length();
      if (!best || error < best.error) best = { row, across, error };
    }
    return best;
  };

  const waitFor = age => {
    for (let n = 0; n < 60 && player.ladderGrip?.age < age; n++) tick();
    assert.ok(player.ladderGrip?.age >= age, 'still on the net');
  };
  const air = start(-4);
  assert.equal(air.entry, 'air');
  waitFor(.16);
  for (const sign of [-1, 1]) assert.ok(locate(sign, true).error < .003, 'quick two-hand catch');
  const g = start(-11);
  assert.equal(g.entry, 'save');
  waitFor(.16);
  const first = g.catchSide;
  assert.ok(locate(first, true).error < .003 && ladderHandOpen(g, first) < .05);
  assert.ok(locate(-first, true).error > .28 && ladderHandOpen(g, -first) > .7, 'save hangs on one glove');
  const belt = () => at('hips').y - net.at(g.height, centre, g.across).y;
  const low = belt();
  waitFor(.33);
  assert.ok(locate(-first, true).error < .01 && ladderHandOpen(g, -first) < .05, 'the second glove closes');
  waitFor(.65);
  assert.ok(belt() > low + .15, 'recover from the downward catch');

  const pair = sign => [locate(sign, true), locate(-sign, false)];
  const fixed = (a, b) => a.row === b.row && Math.abs(a.across - b.across) < .003 &&
    Math.max(a.error, b.error) < .003;
  const supports = new Set();
  const sides = [-1, 1];
  let last = sides.map(pair), peak = 0;
  const traverse = (frames, x, y) => {
    for (let i = 0; i < frames; i++) {
      const before = sides.flatMap(sign => [socket(sign, true), socket(sign, false)]);
      tick(x, y);
      const both = sides.map(pair);
      let planted = false;
      for (let j = 0; j < 2; j++) {
        if (!both[j].every((point, k) => fixed(point, last[j][k]))) continue;
        // A socket can be on the right bar while the upright cuts
        // through the laces. Check the loaded boot, including turns.
        const along = net.halfWidth + both[j][1].across;
        const knot = Math.round(along / net.cellWidth) * net.cellWidth;
        assert.ok(Math.abs(along - knot) > .18, 'plant the shoe beside the vertical cord');
        supports.add(sides[j]);
        planted = true;
      }
      assert.ok(planted, `lost both diagonal contacts at row ${g.stride}, across ${g.across}`);
      last = both;
      const now = sides.flatMap(sign => [socket(sign, true), socket(sign, false)]);
      peak = Math.max(peak, ...now.map((p, j) => p.distanceTo(before[j])));
    }
  };
  traverse(36, 1, 0);
  const right = g.across;
  traverse(19, -1, 1);
  traverse(4, 1, -1);
  traverse(44, -1, 0);
  assert.ok(right > 1 && g.across < -.4 && supports.size === 2, 'alternate both ways across the net');
  traverse(17, 0, -1);
  traverse(24, 1, 1);
  traverse(30, 0, 0);
  assert.ok(peak < .27, `a socket moved ${peak} m in one tick`);

  // No cut to another animation. The shoulders carry the turn and the
  // hands open to re-grip the moving ropes they left.
  const span = () => at('shoulder-right').sub(at('shoulder-left'));
  const startAxis = span().normalize();
  let widest = 0, turned = false;
  for (let i = 0; i < 35; i++) {
    tick(0, 0, { spinPressed: i === 0 });
    if (g.attacking) {
      turned ||= span().normalize().dot(startAxis) < -.8;
      widest = Math.max(widest, socket(-1, true).distanceTo(socket(1, true)));
    }
  }
  assert.ok(turned && widest > 1.6 && span().normalize().dot(startAxis) > .98);
  for (const sign of sides) assert.ok(pair(sign).every(p => p.error < .003), 'replant after the whirl');

  const rest = belt();
  const torso = () => player.playerAnimationBridge.deformationValue('deform.torso.length');
  const standing = torso();
  const sight = () => at('socket-look').sub(at('socket-head-visual-center')).normalize();
  const gaze = () => sight().dot(net.right);
  const support = sides.flatMap(pair);
  const hold = (aim, pressed = false) => {
    const before = sight();
    tick(aim, 0, { jumpHeld: true, jumpPressed: pressed });
    assert.ok(sight().angleTo(before) < .4, 'turn the head continuously');
    assert.ok(sides.flatMap(pair).every((point, i) => fixed(point, support[i])),
      'keep both hands and both shoes on their original holds through the windup');
  };
  let lowest = rest;
  for (let i = 0; i < 42; i++) {
    hold(1, i === 0);
    lowest = Math.min(lowest, belt());
  }
  const coil = rest - belt();
  assert.ok(g.charge > .95 && coil > .16 && torso() < standing - .08, 'charge sinks the belt and compresses the trunk');
  assert.ok(belt() > lowest + .018, 'rebound into the held crouch');
  assert.ok(gaze() > .65, 'look toward the jump');
  const weight = () => at('hips').sub(socket(1, false)).dot(net.right);
  const loaded = weight();
  for (let i = 0; i < 24; i++) hold(-1);
  assert.ok(gaze() < -.65 && weight() > loaded + .14, 'spot the new target and shift to the other pushing leg');

  // Cross part-way up and again on the uppermost playable row. Gloves
  // can reach up a rope without both shoes folding against the belt.
  tick(0, 0, { jumpCancelled: true });
  for (const [row, direction] of [[4.17, 1], [net.count - 2, -1]]) {
    for (let i = 0; i < 150 && g.stride < row; i++) tick(0, 1);
    assert.ok(Math.abs(g.stride - row) < .04 && !g.pull);
    last = sides.map(pair);
    traverse(26, direction, 0);
    const lifted = new Set(), heights = [], lengths = [];
    for (let i = 0; i < 32; i++) {
      traverse(1, direction, 0);
      const hips = at('hips');
      const [left, right] = sides.map(sign => at('ankle-' + side(sign)));
      assert.ok(hips.y - Math.max(left.y, right.y) > .38, 'keep both heels below the hips');
      const width = right.clone().sub(left).dot(net.right);
      assert.ok(width > .30, 'the trailing shoe clears its partner');
      assert.ok(width < 1.16, 'gather the trailing shoe before the next reach');
      assert.ok(gaze() * direction > .42, 'look along the rope toward the next handhold');
      heights.push(belt());
      lengths.push(torso());
      if (Math.abs(left.y - right.y) > .12) lifted.add(Math.sign(right.y - left.y));
    }
    assert.equal(lifted.size, 2, 'each shoe takes a turn stepping over the rope');
    assert.ok(Math.max(...heights) - Math.min(...heights) > .075, 'push up from each lateral step');
    assert.ok(Math.max(...lengths) - Math.min(...lengths) > .08, 'compress and rebound on the net');
    traverse(30, 0, 0);
    for (const [hand, foot] of last) {
      assert.ok(hand.error < .003 && foot.error < .003);
      assert.equal(foot.row, net.count - Math.round(row), 'stand on the closest ratline');
      assert.equal(hand.row, Math.max(0, net.count - Math.round(row + 2.59)), 'hold the upper rope');
    }
  }
  assert.ok(peak < .27, `a socket moved ${peak} m in one tick`);

  // Follow both knees and both soles through two full steps each way.
  // A one-tick kick at the crown of the swing can leave the plant exact.
  start(-4, ladder);
  waitFor(.6);
  for (const direction of [1, -1]) {
    const sample = () => sides.flatMap(sign => [at('knee-' + side(sign)), socket(sign, false)]);
    let last = sample(), velocity;
    for (let i = 0; i < 75; i++) {
      tick(0, direction);
      assert.equal(player.heldLadder, ladder);
      const now = sample();
      const step = now.map((p, j) => p.clone().sub(last[j]));
      if (i > 10) {
        const change = Math.max(...step.map((v, j) => v.distanceTo(velocity[j])));
        assert.ok(change < .12, `knee or sole changed velocity by ${change} m/tick mid-step`);
      }
      last = now;
      velocity = step;
    }
  }
  console.log(`PASS ladder poses · planted reversals · ${widest.toFixed(2)} m attack span · ${coil.toFixed(2)} m charge`);
}, { animationScheme: process.env.GAMEPLAY_ANIMATION_SCHEME ?? 'D',
  levelEntry: { id: 'ladder-contacts', name: data.name, data } });

// Playback of real input edges with the gameplay clip library and final skate
// presentation installed. Measure inside the pelvis as well as in the level:
// translating or rotating a rigid silhouette must not pass a motion check.
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from './jungle-cup-harness.mjs';

const pool = (x, depth) => ({
  t: 'mesh', p: [x, 0, 0], solid: false, materialStyle: 'water', swimDepth: depth,
  vertices: [-9, 0, -20, -9, 0, 20, 9, 0, 20, 9, 0, -20], indices: [0,1,2,0,2,3],
});
const data = { v: 1, name: 'Flight transitions', spawn: [0, .02, 5], killY: -40, components: [
  { t: 'platform', p: [0, -.5, 0], s: [180, 1, 180], edgeGrinding: false },
  { t: 'platform', p: [65, 12, 0], s: [12, 24, 14], edgeGrinding: false },
  { t: 'platform', p: [-120, -9, 0], s: [60, 2, 80], edgeGrinding: false },
  { t: 'platform', p: [-135, -3, 0], s: [18, 2, 40], edgeGrinding: false },
  pool(-110, 8), pool(-135, 2), { t: 'gate', p: [0, 0, -48] },
] };
await withSkateRuntime(async ({ player: p, level, THREE, CONST, TUNING, server }) => {
  const joints = ['hips', 'head', 'wristLeft', 'wristRight', 'ankleLeft', 'ankleRight', 'kneeLeft', 'kneeRight']
    .map(id => p.animationRig.jointsById.get(id).node);
  const v = (...xyz) => new THREE.Vector3(...xyz);
  let previous;
  const place = (x = 0, y = .02, z = 5) => {
    previous = makeInput();
    p.enterLevel('flight-transitions');
    p.competitionMode = false;
    p.respawn(level, true, true, { position: v(x, y, z), heading: v(0, 0, -1) });
    p.camDir.set(0, 0, -1);
  };
  const step = ({ forward = 0, right = 0, jump = false, grab = false, spin = false, grind = false, transfer = false } = {}) => {
    const input = makeInput({ moveY: forward, moveX: right });
    for (const [key, held] of Object.entries({ jump, grab, spin, grind, transfer })) {
      input[key+'Held'] = held;
      input[key+'Pressed'] = held && !previous[key+'Held'];
      input[key+'Released'] = !held && previous[key+'Held'];
    }
    previous = { ...input };
    p.rawInput = input;
    p.step(CONST.fixedStep, input, level);
    level.update(CONST.fixedStep);
    p.commitRenderStep(level);
    p.group.updateMatrixWorld(true);
    const inverse = joints[0].matrixWorld.clone().invert();
    const points = joints.map(joint => joint.getWorldPosition(v()));
    const local = points.map(point => point.clone().applyMatrix4(inverse));
    const root = points.map(point => point.clone().sub(p.pos));
    assert.ok(points.every(point => Number.isFinite(point.lengthSq())));
    return { root, local, y: p.pos.y, state: p.state, hint: p.animationClipHint, head: points[1].y,
      bottom: p.swimming && p.pos.x < -120 ? p.interactionMeasure.minimumPlaneDistance(p.riderG, v(0, 1, 0), v()) : Infinity,
      grounded: p.grounded };
  };
  const play = (n, buttons) => Array.from({ length: n }, () => step(buttons));
  const cut = (a, b, limit, what) => {
    for (const [i, point] of a.root.entries()) {
      const distance = point.distanceTo(b.root[i]);
      assert.ok(distance < limit, `${what} moved ${joints[i].name} ${distance.toFixed(3)} m on the cut`);
    }
  };
  const moving = (frames, what) => {
    assert.ok(frames.length >= 10, `${what} missing`);
    for (let i = 9; i < frames.length; i++) {
      const start = frames[i-9].local;
      const distance = Math.max(...frames.slice(i-8,i+1).flatMap(frame =>
        frame.local.map((point,j) => point.distanceTo(start[j]))));
      assert.ok(distance > .012, `${what} froze at ${i} (${distance.toFixed(4)} m)`);
    }
  };

  const overWater = x => {
    place(x, 1, 0);
    p.pos.set(x, 1, 0); p.prevPos.copy(p.pos); p.state = 'air'; p.grounded = false;
    p.airGrav = 'foot'; p.vVel = -1;
  };
  for (const x of [-110, -135]) {
    overWater(x);
    const frames = [step({ grab: true }), ...play(155)];
    const i = frames.findIndex(f => f.state === 'swim');
    assert.ok(i > 0 && frames[i-1].hint === 'player.slam');
    cut(frames[i-1], frames[i], .2, 'slam into water');
    const roll = frames.slice(i, i+72);
    moving(roll, 'underwater roll');
    const dip = roll.findIndex(f => f.root[1].y < f.root[0].y - .55);
    assert.ok(dip > 4 && dip < 30 && roll[dip].head < -1, 'head never rolled under the hips');
    assert.ok(roll.slice(dip).some(f => f.root[1].z > .5), 'roll reversed before opening');
    assert.ok(roll[53].root[1].y > roll[53].root[0].y + .7 && frames.at(-1).head > 0, 'did not resurface upright');
    assert.ok(Math.min(...roll.map(f => f.y)) >= (x === -110 ? -3 : -2), 'swam through the bed');
    const low = Math.min(...roll.map(f => f.bottom));
    if (x === -135) assert.ok(Number.isFinite(low) && low > -2.02, `roll clipped the bottom at ${low} m`);
    for (let j = 1; j < roll.length; j++) cut(roll[j-1], roll[j], .32, 'plunge');
  }

  const forward = { forward: 1 };
  // A fresh jump can interrupt the tuck. The next splash is an ordinary
  // return to swimming and must not resume the interrupted roll.
  overWater(-110);
  step({ grab: true });
  for (let i = 0; i < 65 && !p.swimming; i++) step();
  assert.ok(p.swimming);
  play(14, forward);
  const tuck = play(2, { ...forward, jump: true }).at(-1);
  const exit = step(forward);
  assert.equal(p.lastJumpType, 'Water Jump');
  assert.equal(exit.state, 'air');
  cut(tuck, exit, .43, 'interrupted roll');
  const returned = play(105).filter(f => f.state === 'swim');
  assert.ok(returned.length > 30 && returned.slice(-30).every(f => f.head > f.y + f.root[0].y));

  for (const slam of [true, false]) {
    place(65, 24.05, 4);
    let flight = 0;
    const frames = Array.from({ length: 196 }, () => {
      if (p.state === 'air') flight++;
      return step({ ...forward, grab: slam && flight >= 6, jump: !slam && [6,7,17,18].includes(flight) });
    });
    const fall = frames.filter(f => f.state === 'air' && f.y < 19 && f.hint === (slam ? 'player.slam' : 'player.double-jump'));
    moving(fall, slam ? 'extended slam' : 'long second jump');
    if (slam) cut(fall.at(-1), frames[frames.indexOf(fall.at(-1))+1], .2, 'ground contact');
  }

  place(); play(15, forward); play(35, { jump: true, grab: true });
  moving(play(35).slice(12), 'star jump');
  place(); play(15, forward); play(34, { right: 1 });
  const turn = play(6, forward);
  for (let i=1; i<turn.length; i++) cut(turn[i-1], turn[i], .38, 'quarter turn');

  // Older recordings let go of Spin before Jump. Today Spin must stay
  // held through the tap for the second jump to cancel an active glide.
  const { SPIN_GLIDE_POLICY, setSpinGlideReplayPolicy } = await server.ssrLoadModule('/src/spinGlidePolicy.ts');
  try {
    for (const policy of [1, SPIN_GLIDE_POLICY]) {
      setSpinGlideReplayPolicy(policy);
      place(); play(21, forward); play(8, { ...forward, jump: true });
      let outgoing = play(9, forward).at(-1);
      const spin = play(12, { ...forward, spin: true });
      assert.equal(spin[0].hint, 'player.spin');
      cut(outgoing, spin[0], .42, 'glide entry');
      const tapping = { ...forward, spin: policy !== 1 };
      outgoing = play(2, { ...tapping, jump: true }).at(-1);
      assert.ok(p.airSpinGliding);
      const pop = step(tapping);
      assert.equal(pop.hint, 'player.double-jump');
      assert.ok(!p.airSpinGliding);
      cut(outgoing, pop, .42, 'glide release');
    }
  } finally {
    setSpinGlideReplayPolicy(SPIN_GLIDE_POLICY);
  }

  // With the spin sculpture loaded, a tap can end mid-stride or at the
  // apex of a bounce. Only the new pose should be visible on that tick.
  await p.preparePresentationAssets();
  const drawn = () => joints.map(joint => joint.getWorldPosition(v()).sub(p.group.position));
  for (const bounce of [false, true]) {
    place(); play(21, forward);
    if (bounce) {
      p.state = 'air'; p.grounded = false; p.vVel = TUNING.crateBounce; p.bounceRefresh();
      play(6, forward);
    }
    for (let i = 0; i < Math.round(TUNING.spinDuration / CONST.fixedStep); i++) {
      step({ ...forward, spin: i < 5 });
      assert.ok(p.spinning && p.spinEffects.sculptureVisible && !p.bodyGroup.visible);
    }
    const before = p.pos.clone();
    const revealed = step(forward);
    assert.ok(!p.spinning && !p.spinEffects.sculptureVisible && p.bodyGroup.visible);
    assert.equal(p.animationRuntime.activeClipId, bounce ? 'player.native-air-jump' : 'player.run');
    for (const alpha of [0, .25, .5, .75]) {
      p.applyRenderInterpolation(alpha);
      assert.ok(p.group.position.distanceTo(v().lerpVectors(before, p.pos, alpha)) < 1e-5, 'spin release stopped travel');
      cut(revealed, { root: drawn() }, .005, 'hidden spin pose on reveal');
      p.restoreRenderPose();
    }
    play(3, forward);
    const endpoints = play(2, forward);
    p.applyRenderInterpolation(.5);
    const middle = drawn();
    for (const end of endpoints)
      assert.ok(middle.some((point, i) => point.distanceTo(end.root[i]) > .01), 'pose interpolation did not resume');
    p.restoreRenderPose();
  }

  const ride = (stance, ...position) => {
    place(...position);
    p.freeSkate = p.airFromSkate = p.grounded = true;
    p.sidePose = p.deckPose = p.skatePose = 1;
    p.skateMountT = -1; p.stance = stance; p.speed = 12; p.state = 'ride';
  };
  for (const stance of [-1, 1]) {
    // Leave a ledge with the pushing foot still behind the tail. Give
    // the reaching arms time to open and the back foot time to return.
    ride(stance, 65, 24.05, 4);
    p.speed = 13;
    const ledge = play(80, forward);
    const edge = ledge.findIndex(f => f.state === 'air');
    assert.ok(edge > 0 && edge + 10 < ledge.length);
    cut(ledge[edge - 1], ledge[edge], .2, 'rolling off a ledge');
    moving(ledge.slice(edge, edge + 11), 'rolling off a ledge');

    ride(stance);
    step(); // centre the stick before starting the two-part manual flick
    const push = play(14, forward).at(-1);
    const manual = step({ forward: -1 });
    assert.ok(p.manualing);
    cut(push, manual, .2, 'push into a manual');
    play(20); // let the down flick expire before the next forward press

    ride(stance);
    play(20, forward); play(7, { jump: true }); play(4); play(2, { jump: true }); play(4);
    const board = play(7, { ...forward, jump: true }).at(-1);
    assert.equal(p.lastJumpType, 'Board Double Jump');
    const eject = step(forward);
    assert.equal(p.lastJumpType, 'Emergency Eject');
    cut(board, eject, .2, 'eject');
    moving([eject, ...play(20, forward)], 'eject');

    // Touch down before the shove-it has finished. The attack stays
    // live, but the deck's remaining turn must not whip the torso around.
    for (const wait of [23, 26]) {
      ride(stance);
      play(10, forward); play(19, { ...forward, jump: true }); play(wait, forward);
      const shove = { forward: -1, spin: true, grind: true, transfer: true };
      let last = step(shove);
      assert.ok(p.flipT > 0 && p.flipKind === 'shove');
      for (let i = 0; i < 14 && !last.grounded; i++) {
        const next = step(shove);
        if (next.grounded) cut(last, next, .2, 'shove-it catch');
        last = next;
      }
      assert.ok(last.grounded && p.spinning && last.hint === 'player.skate');
      moving([last, ...play(18)], 'shove-it landing');
    }
  }
  for (const stance of [0, -1, 1]) {
    place(0, .02, -35);
    if (stance) {
      p.freeSkate = p.airFromSkate = p.grounded = true;
      p.sidePose = p.deckPose = p.skatePose = 1;
      p.skateMountT = -1; p.stance = stance; p.speed = 13; p.state = 'ride';
    }
    const frames = [];
    for (let i = 0; i < 170 && p.state !== 'finished'; i++)
      frames.push(step({ ...forward, jump: p.pos.z < -38 && p.pos.z >= -42 }));
    const gate = frames.at(-1);
    assert.ok(gate.state === 'finished' && !gate.grounded, 'expected an airborne finish');
    cut(frames.at(-2), gate, .3, 'finish gate');
    const after = play(40);
    assert.ok(!after[0].grounded && after.at(-1).grounded && after.at(-1).state === 'finished');
    moving([frames.at(-2), gate, ...after].slice(0, 10), 'finish gate');
  }
  console.log('Flight transitions passed for water, long drops, star jump, turn, glide, both ejection and shove-it stances and airborne finishes.');
}, { animationScheme: 'D', levelEntry: { id: 'flight-transitions', name: data.name, data } });

// Read the same glove sockets, belt and shoulders that are presented in game.
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from './jungle-cup-harness.mjs';

const data = { v: 1, name: 'Spin and regrip', spawn: [0, .05, 4], killY: -10, components: [
  { t: 'platform', p: [0, -.5, 0], s: [30, 1, 20] },
  { t: 'ladder', p: [0, 5.6, 0], len: 5.6 },
  { t: 'rigging', p: [8, 6.3, 0], len: 6.3, w: 6.4, amp: .14, speed: 1.64 },
  { t: 'gate', p: [0, 0, -6] },
] };

await withSkateRuntime(async ({ player: p, level, CONST, THREE, server }) => {
  const { LADDER } = await server.ssrLoadModule('/src/ladder.ts');
  const dt = CONST.fixedStep;
  const v = () => new THREE.Vector3();
  const at = name => p.group.getObjectByName(name).getWorldPosition(v());
  const tick = keys => {
    p.restoreRenderPose();
    p.beginFixedStep();
    p.rawInput = makeInput(keys);
    p.step(dt, p.rawInput, level);
    level.update(dt);
    p.commitRenderStep(level);
    p.group.updateMatrixWorld(true);
  };
  function start(ladder, board, instant) {
    level.time = 0;
    level.reset(true);
    level.syncLadders();
    p.competitionMode = false;
    const position = ladder.feet(0, v()).setY(.05).setZ(board ? 4.67 : 4.25);
    p.respawn(level, true, false, { position, heading: ladder.out.clone().negate() });
    for (let i = 0; i < 28; i++) tick();
    for (let i = 0; i < (board ? 46 : 23); i++) tick({ jumpHeld: true, jumpPressed: !i, moveY: 1 });
    for (let i = 0; i < 50 && !p.ladderGrip; i++) tick({ jumpReleased: !i, moveY: 1 });
    const g = p.ladderGrip;
    assert.ok(g?.ladder === ladder && g.board === board && g.airborneCatch, 'airborne catch');
    if (!instant) for (let i = 0; i < 38; i++) tick();
    return g;
  }

  const sides = ['left', 'right'];
  const frame = g => {
    const { ladder } = g;
    const belt = at('hips').sub(ladder.at(g.height, v(), g.across));
    const pair = name => sides.map(side => at(name + '-' + side));
    const [a, b] = pair('shoulder'), [left, right] = pair('socket-grip');
    const across = b.sub(a).normalize();
    const gaze = at('socket-look').sub(at('socket-head-visual-center')).normalize();
    const contacts = sides.map((side, index) => {
      const hold = g.traverse.hold(g, index ? 1 : -1, true);
      const offset = at('socket-grip-' + side).sub(ladder.at(hold.row * ladder.pitch, v(), hold.across));
      return Math.hypot(offset.dot(ladder.out), offset.y);
    });
    return {
      t: g.spin, contacts, belt: belt.y, depth: belt.dot(ladder.out),
      gloves: [left, right].map(x => x.clone().sub(p.pos)),
      angle: Math.atan2(across.dot(ladder.out), across.dot(ladder.right)),
      look: gaze.dot(across), span: left.distanceTo(right), high: left.y - right.y,
      trunk: p.playerAnimationBridge.deformationValue('deform.torso.length'),
      scale: Math.max(...Object.values(p.playerAnimationBridge.currentDeformations)),
      elbows: pair('elbow').map(x => x.sub(p.pos)),
      knees: pair('knee').map(x => x.sub(p.pos)),
      wrists: sides.map(side => p.group.getObjectByName('wrist-' + side).getWorldQuaternion(new THREE.Quaternion()).normalize()),
    };
  };
  const max = (frames, key) => Math.max(...frames.map(f => f[key]));
  const min = (frames, key) => Math.min(...frames.map(f => f[key]));
  const ticks = Math.ceil(LADDER.spinTime / dt);
  let peak = 0;
  for (const sign of [-1, 1]) for (const board of [false, true]) for (const instant of [false, true]) {
    const ladder = level.ladders[Number(board === instant)];
    const g = start(ladder, board, instant);
    const frames = [frame(g)];
    let elbow = 0, wrist = 0, glove = 0, knee = 0;
    for (let i = 1; i <= ticks; i++) {
      tick({ spinPressed: i === 1, moveX: i === 1 ? sign : 0 });
      assert.ok(p.ladderGrip === g);
      assert.equal(g.spinSide, sign);
      assert.equal(p.spinning, i * dt >= .16 * LADDER.spinTime && i * dt <= .78 * LADDER.spinTime);
      const f = frame(g), last = frames.at(-1);
      for (const j of [0, 1]) {
        glove = Math.max(glove, f.gloves[j].distanceTo(last.gloves[j]));
        elbow = Math.max(elbow, f.elbows[j].distanceTo(last.elbows[j]));
        knee = Math.max(knee, f.knees[j].distanceTo(last.knees[j]));
        wrist = Math.max(wrist, f.wrists[j].angleTo(last.wrists[j]));
      }
      frames.push(f);
    }
    const mid = frames.filter(f => f.t > .29 && f.t < .7);
    const end = frames.slice(-8);
    const lead = sign === 1 ? 1 : 0;
    const last = frames.at(-1);
    const which = [ladder.root.name, board ? 'board' : 'on foot', sign, instant ? 'immediate' : 'settled'].join(' ');
    assert.ok(elbow < .46 && glove < .68 && wrist < .83, `${which} · jump in elbow ${elbow}, grip ${glove}, wrist ${wrist}`);
    assert.ok(knee < .51, `${which} · jump in knee ${knee}`);
    assert.ok(max(frames, 'scale') < 1.4, which + ' · no overextended arm or leg');
    assert.ok(last.t === 0 && last.contacts.every(x => x < .003), which + ' · replant both gloves');
    assert.ok(end.some(f => f.contacts[lead] < .003 && f.contacts[1 - lead] > .1), 'one glove takes the load first');
    assert.ok(mid.some(f => Math.abs(f.angle) > 2.85) && mid.at(-1).angle * sign < -.5, 'turn in the requested direction');
    assert.ok(max(mid, 'span') > 1.9 && max(mid, 'high') - min(mid, 'high') > .86, 'alternate the two blows');
    assert.ok(max(mid, 'look') - min(mid, 'look') > .47, 'eyes turn ahead of the shoulders');
    assert.ok(max(mid, 'depth') > frames[0].depth + .48, 'leave the frame for the strike');
    if (!instant) assert.ok(frames[0].belt - min(frames.slice(0, 5), 'belt') > .09, 'sink into the wind-up');
    assert.ok(max(mid, 'belt') - min(end, 'belt') > .18 && max(end, 'belt') - min(end, 'belt') > .075,
      'rise into the turn, then take the weight and spring back');
    assert.ok(max(mid, 'trunk') - min(end, 'trunk') > .14, 'stretch and compress the spine');
    peak = Math.max(peak, elbow);
  }
  console.log('PASS ladder spins · both directions · immediate and settled · peak elbow travel', peak.toFixed(3), 'm');
}, { animationScheme: process.env.GAMEPLAY_ANIMATION_SCHEME ?? 'D', levelEntry: { id: 'spin-test', name: data.name, data } });

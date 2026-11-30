import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createServer } from 'vite';

const server = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true } });
try {
  const { BailFallPose } = await server.ssrLoadModule('/src/character/bailFallPose.ts');
  const { QUATERNIUS_DEATH_DURATION: duration, QUATERNIUS_DEATH_ROTATION_KEYS: keys } =
    await server.ssrLoadModule('/src/animation/quaterniusDeath.generated.ts');
  const names = ['spine', 'head', 'shoulderRight', 'elbowRight', 'wristRight', 'shoulderLeft', 'elbowLeft', 'wristLeft',
    'hipRight', 'kneeRight', 'ankleRight', 'hipLeft', 'kneeLeft', 'ankleLeft', 'chest', 'neck'];
  const reflected = [0, 1, 5, 6, 7, 2, 3, 4, 11, 12, 13, 8, 9, 10, 14, 15];
  const root = new THREE.Object3D(), nodes = names.map(() => new THREE.Object3D());
  root.add(...nodes); root.position.set(7, 3, -4); root.rotation.set(.2, .3, -.4);
  const rootBefore = [...root.position.toArray(), ...root.quaternion.toArray()];
  const base = nodes.map((node, i) => { node.rotation.set(i * .01, .1, -.2); return node.quaternion.clone(); });
  const up = new THREE.Vector3(0, 1, 0), identity = new THREE.Quaternion(), step = 1 / 60;
  const expected = new THREE.Quaternion(), next = new THREE.Quaternion();
  let maxSourceError = 0;
  for (const side of [-1, 1]) {
    const pose = new BailFallPose();
    pose.begin(0, side, identity, new THREE.Vector3(5, 0, 0), up, false);
    for (let tick = 1; tick <= 100; tick++) {
      const age = tick * step;
      pose.restore(); pose.apply(nodes, age, -1, step, 1);
      if (tick < 12) continue;
      const frame = Math.min(72, age * 2.4 * 72 / duration), a = Math.min(71, Math.floor(frame));
      for (let i = 0; i < nodes.length; i++) {
        const track = keys[names[side < 0 ? reflected[i] : i]];
        expected.fromArray(track[a][1]); next.fromArray(track[a + 1][1]);
        expected.slerp(next, frame - a).normalize();
        if (side < 0) { expected.y = -expected.y; expected.z = -expected.z; }
        maxSourceError = Math.max(maxSourceError, nodes[i].quaternion.angleTo(expected));
      }
    }
    pose.restore(); pose.apply(nodes, 2, 1, step, 1);
    assert.equal(pose.weight, 0);
    nodes[14].rotation.x += .3; nodes[15].rotation.x -= .1; pose.restore();
    for (let i = 0; i < nodes.length; i++)
      assert.ok(nodes[i].quaternion.angleTo(base[i]) < 1e-7, 'outgoing fall accumulated in the get-up');
  }
  assert.ok(maxSourceError < 1e-6, 'severe resting shape lost the authored chest, neck or extremities');

  // Drive the same rider over opposite edges. A side impact must fold the
  // near knee before the far knee, regardless of the cosmetic mirror seed.
  function tumble(spin, load = [0, 0, 0, 0, 0, 0]) {
    const pose = new BailFallPose();
    pose.begin(0, 1, identity, spin, up, true);
    let early;
    for (let tick = 1; tick <= 20; tick++) {
      pose.restore(); pose.apply(nodes, tick * step, -1, step, 0, load);
      if (tick === 8) early = [nodes[9].rotation.x, nodes[12].rotation.x];
    }
    const result = { early, elbows: [nodes[3].rotation.x, nodes[6].rotation.x],
      shoulder: nodes[2].rotation.x, chest: nodes[14].rotation.x };
    pose.restore();
    return result;
  }
  const left = tumble(new THREE.Vector3(0, 0, 6)), right = tumble(new THREE.Vector3(0, 0, -6));
  assert.ok(left.early[0] - left.early[1] > .4 && right.early[1] - right.early[0] > .4,
    'opposite edge losses pulled both knees up together');
  const loaded = tumble(new THREE.Vector3(0, 0, 6), [0, 0, 1, 0, 0, 0]);
  assert.ok(left.elbows[0] - loaded.elbows[0] > .4, 'supporting palm did not yield through the elbow');
  assert.ok(Math.abs(loaded.elbows[1] - left.elbows[1]) < 1e-6, 'a one-handed catch bent the free elbow');
  const front = tumble(new THREE.Vector3(6, 0, 0)), back = tumble(new THREE.Vector3(-6, 0, 0));
  assert.ok(Math.abs(front.shoulder - back.shoulder) > .45, 'forward and backward reaches were identical');
  assert.deepEqual([...root.position.toArray(), ...root.quaternion.toArray()], rootBefore);
  console.log(JSON.stringify({ passed: true, left, right, loaded, maxSourceError }));
} finally {
  await server.close();
}

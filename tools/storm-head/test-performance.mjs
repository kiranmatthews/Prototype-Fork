import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { createServer } from 'vite';

const repoRoot = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const server = await createServer({
  root: repoRoot,
  appType: 'custom',
  logLevel: 'silent',
  server: { middlewareMode: true },
});

try {
  const { DialoguePerformance } = await server.ssrLoadModule('/src/stormDialogue/performance.ts');
  const [dialogue, audio, kling, avatar] = await Promise.all([
    readFile(resolve(repoRoot, 'public/characters/storm-head/dialogue.json'), 'utf8').then(JSON.parse),
    readFile(resolve(repoRoot, 'public/characters/storm-head/performance.json'), 'utf8').then(JSON.parse),
    readFile(resolve(repoRoot, 'public/characters/storm-head/performance-kling.json'), 'utf8').then(JSON.parse),
    readFile(resolve(repoRoot, 'public/characters/storm-head/performance-avatar.json'), 'utf8').then(JSON.parse),
  ]);

  const perfAudio = new DialoguePerformance(audio, dialogue);
  const perfKling = new DialoguePerformance(kling, dialogue);
  const perfAvatar = new DialoguePerformance(avatar, dialogue);

  // Verify hasBodyMotion reflects bound body tracks rather than hardcoded take IDs.
  const dummyJoints = new Map();
  const fakeBinding = {
    getJoint(name) {
      let joint = dummyJoints.get(name);
      if (!joint) {
        joint = new THREE.Object3D();
        joint.name = name;
        dummyJoints.set(name, joint);
      }
      return joint;
    },
  };
  perfAudio.bindBody(fakeBinding);
  perfKling.bindBody(fakeBinding);
  perfAvatar.bindBody(fakeBinding);
  assert.equal(perfAudio.hasBodyMotion, false);
  assert.equal(perfKling.hasBodyMotion, false);
  assert.equal(perfAvatar.hasBodyMotion, true);

  // 1. Quiet bookends & strong bookend smile (>0.60)
  for (const [label, perf] of [['audio', perfAudio], ['kling', perfKling], ['avatar', perfAvatar]]) {
    for (const t of [0, 0.25, 0.50, 8.75, 9.00, dialogue.metadata.duration - 0.01]) {
      perf.sample(t);
      assert.ok((perf.weights.Face_Smile ?? 0) > 0.60, `${label} bookend smile at ${t}s: ${perf.weights.Face_Smile}`);
      for (const v of 'ABCDEFGH') {
        assert.ok((perf.weights['viseme_' + v] ?? 0) <= 0.001, `${label} quiet bookend viseme_${v} at ${t}s`);
      }
    }
  }

  // 2. Deterministic seeking (forward vs backward vs repeated)
  const probeTimes = [0.3, 1.8333, 3.12, 5.66, 6.57, 7.03, 8.85];
  const firstPass = probeTimes.map(t => {
    perfAvatar.sample(t);
    return { w: { ...perfAvatar.weights }, r: perfAvatar.rotation.toArray() };
  });
  for (let i = probeTimes.length - 1; i >= 0; i--) {
    perfAvatar.sample(probeTimes[i]);
    for (const [k, v] of Object.entries(firstPass[i].w)) {
      assert.ok(Math.abs((perfAvatar.weights[k] ?? 0) - v) < 1e-6, `seek mismatch on ${k} at ${probeTimes[i]}`);
    }
    perfAvatar.rotation.toArray().forEach((c, idx) =>
      assert.ok(Math.abs(c - firstPass[i].r[idx]) < 1e-6, `rot mismatch at ${probeTimes[i]}`)
    );
  }

  // 3. True C1 smoothstep viseme transition across phoneme boundary (4.52s: A -> D, time = 4.498s, half = 34ms)
  const vSamples = [4.468, 4.483, 4.498, 4.513, 4.528].map(t => {
    perfAvatar.sample(t);
    return perfAvatar.weights.viseme_D;
  });
  assert.ok(vSamples[0] < vSamples[1] && vSamples[1] < vSamples[2] && vSamples[2] < vSamples[3] && vSamples[3] < vSamples[4],
    `expected monotonic rise into viseme_D: ${vSamples}`);
  const midSlope = vSamples[3] - vSamples[1];
  const tailSlope = (vSamples[1] - vSamples[0]) + (vSamples[4] - vSamples[3]);
  assert.ok(midSlope > tailSlope * 1.4, `expected S-curve peak slope across boundary, got ${vSamples}`);

  // 4. Lip seal protection & warm cheek-crinkle preservation during M/B/P (t=4.44s "mama")
  perfAvatar.sample(4.44);
  assert.ok(perfAvatar.weights.viseme_A > 0.85, `expected strong viseme_A on 'm' at 4.44s, got ${perfAvatar.weights.viseme_A}`);
  assert.ok((perfAvatar.weights.jawOpen ?? 0) < 0.05, `jawOpen should seal on M/B/P, got ${perfAvatar.weights.jawOpen}`);
  assert.ok((perfAvatar.weights.cheekSquintLeft ?? 0) > 0.40, `warm cheeks should stay alive during lip seal, got ${perfAvatar.weights.cheekSquintLeft}`);

  // 5. Kinematic smoothness audit on avatar track
  const times = avatar.times;
  const dt = times[1] - times[0];
  const qang = (a, b) => THREE.MathUtils.radToDeg(2 * Math.acos(Math.min(1, Math.abs(a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3]))));
  const maxVel = seq => Math.max(...seq.slice(1).map((q, i) => qang(seq[i], q) / dt));
  assert.ok(maxVel(avatar.rotations) < 95, `head too snappy: ${maxVel(avatar.rotations)}`);
  assert.ok(maxVel(avatar.bodyRotations.shoulderLeft) < 215, `shoulderLeft too snappy: ${maxVel(avatar.bodyRotations.shoulderLeft)}`);
  assert.ok(maxVel(avatar.bodyRotations.shoulderRight) < 215, `shoulderRight too snappy: ${maxVel(avatar.bodyRotations.shoulderRight)}`);
  assert.ok(maxVel(avatar.bodyRotations.elbowLeft) < 190, `elbowLeft too snappy: ${maxVel(avatar.bodyRotations.elbowLeft)}`);
  assert.ok(maxVel(avatar.bodyRotations.palmLeft) < 170, `palmLeft too snappy: ${maxVel(avatar.bodyRotations.palmLeft)}`);

  // 6. Expressiveness & cartoon contrast audit during speech (0.88..8.24s)
  const ch = Object.fromEntries(avatar.channels.map((c, i) => [c, i]));
  const speechRows = times.map((t, i) => [t, avatar.weights[i]]).filter(([t]) => t >= 0.88 && t <= 8.24);
  const maxOf = name => Math.max(...speechRows.map(([, r]) => r[ch[name]] ?? 0));
  assert.ok(maxOf('eyeBlinkLeft') > 0.65 && maxOf('eyeBlinkRight') > 0.65, 'must blink naturally during speech');
  assert.ok(maxOf('cheekSquintLeft') > 0.60, 'must have warm Duchenne cheek squint during speech');
  assert.ok(maxOf('browDownRight') > 0.40 && maxOf('browOuterUpLeft') > 0.85, 'must have bold brow contrast');
  assert.ok(maxOf('Face_Smirk') > 0.50 && maxOf('Face_Compressed') > 0.25 && maxOf('Face_Angry') > 0.35 && maxOf('cheekPuff') > 0.50,
    'must use Storm cartoon facial toolkit');
  let maxTotalLid = 0;
  for (const row of avatar.weights) {
    const base = 0.66 * (row[ch.Face_Compressed] ?? 0) + 0.37 * (row[ch.Face_Smirk] ?? 0) +
      0.14 * (row[ch.Face_Angry] ?? 0) + 0.18 * (row[ch.Face_Annoyed] ?? 0);
    const lidL = base + 0.12 * (row[ch.browDownLeft] ?? 0) + 0.14 * (row[ch.cheekSquintLeft] ?? 0) + (row[ch.eyeBlinkLeft] ?? 0);
    const lidR = base + 0.12 * (row[ch.browDownRight] ?? 0) + 0.14 * (row[ch.cheekSquintRight] ?? 0) + (row[ch.eyeBlinkRight] ?? 0);
    maxTotalLid = Math.max(maxTotalLid, lidL, lidR);
  }
  assert.ok(maxTotalLid > 0.90 && maxTotalLid <= 1.02, `eyelid closure must reach full blink without overshoot: ${maxTotalLid}`);

  // 7. Body elasticity bounds & squash/stretch range
  for (let i = 0; i < times.length; i += 5) {
    const def = perfAvatar.bodyDeformations(times[i], {});
    for (const [k, v] of Object.entries(def)) {
      assert.ok(v >= 0.75 && v <= 1.25, `unsafe deformation ${k}=${v} at t=${times[i]}`);
    }
  }
  const torsoVals = avatar.bodyAccents.torso;
  assert.ok(Math.min(...torsoVals) < -0.5 && Math.max(...torsoVals) > 0.40, 'torso elasticity should both squash and stretch');

  // 8. Verify compare-browser arm probes (bilateral lift at i=55, cross-chest sweep, settled hands after 8.80s)
  const qmul = (a, b) => [
    a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],
    a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],
    a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],
    a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2],
  ];
  const qrot = (q, v) => {
    const tx = 2*(q[1]*v[2]-q[2]*v[1]), ty = 2*(q[2]*v[0]-q[0]*v[2]), tz = 2*(q[0]*v[1]-q[1]*v[0]);
    return [v[0]+q[3]*tx+q[1]*tz-q[2]*ty, v[1]+q[3]*ty+q[2]*tx-q[0]*tz, v[2]+q[3]*tz+q[0]*ty-q[1]*tx];
  };
  const br = avatar.bodyRotations;
  const wristRel = (k, side) => {
    const torso = qmul(br.spine[k], br.chest[k]);
    const sh = qmul(qmul(torso, br['clavicle' + side][k]), br['shoulder' + side][k]);
    const el = qmul(sh, br['elbow' + side][k]);
    const u = qrot(sh, [0, -0.30, 0]), l = qrot(el, [0, -0.33, 0]);
    return [u[0]+l[0], u[1]+l[1], u[2]+l[2]];
  };
  const k55 = times.reduce((best, t, i) => Math.abs(t - 55/30) < Math.abs(times[best] - 55/30) ? i : best, 0);
  assert.ok(Math.min(wristRel(k55, 'Left')[1], wristRel(k55, 'Right')[1]) > 0.25, 'bilateral overhead lift at frame 55');
  const maxCross = Math.max(...times.map((_, k) => -wristRel(k, 'Left')[0]));
  assert.ok(maxCross > 0.20, `left cross-chest sweep too weak: ${maxCross}`);
  const maxSettled = Math.max(...times.flatMap((t, k) => t > 8.80 ? [wristRel(k, 'Left')[1], wristRel(k, 'Right')[1]] : []));
  assert.ok(maxSettled < -0.40, `hands must settle cleanly below rib cage after 8.80s: ${maxSettled}`);

  console.log(`PASS Storm dialogue performance suite (head max ${maxVel(avatar.rotations).toFixed(1)}°/s, shoulder max ${Math.max(maxVel(br.shoulderLeft), maxVel(br.shoulderRight)).toFixed(1)}°/s, settledHands ${maxSettled.toFixed(2)}m)`);
} finally {
  await server.close();
}

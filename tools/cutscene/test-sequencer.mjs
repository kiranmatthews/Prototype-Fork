import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { withSkateRuntime } from '../jungle-cup-harness.mjs';

const repoRoot = resolve(fileURLToPath(new URL('../..', import.meta.url)));

await withSkateRuntime(async ({ server }) => {
  const [schema, camEval, actorRig, unreal, { Player }] = await Promise.all([
    server.ssrLoadModule('/src/cutscene/schema.ts'),
    server.ssrLoadModule('/src/cutscene/cameraEvaluator.ts'),
    server.ssrLoadModule('/src/cutscene/actorRig.ts'),
    server.ssrLoadModule('/src/cutscene/unrealExport.ts'),
    server.ssrLoadModule('/src/player.ts'),
  ]);
  const cutscene = { ...schema, ...camEval, ...actorRig, ...unreal };

  const [rustyRails, stormTrio, stormHeads] = await Promise.all([
    readFile(resolve(repoRoot, 'public/characters/storm-head/sequence-rusty-rails.json'), 'utf8').then(JSON.parse),
    readFile(resolve(repoRoot, 'public/characters/storm-head/sequence-storm-trio.json'), 'utf8').then(JSON.parse),
    readFile(resolve(repoRoot, 'public/characters/storm-head/sequence-storm-heads.json'), 'utf8').then(JSON.parse),
  ]);

  // 1. Validate both Unreal-compatible sequence definitions
  assert.deepEqual(cutscene.validateCutsceneSequence(rustyRails), [], 'sequence-rusty-rails.json must validate cleanly');
  assert.deepEqual(cutscene.validateCutsceneSequence(stormTrio), [], 'sequence-storm-trio.json must validate cleanly');
  assert.equal(rustyRails.actors.length, 3, 'Rusty Rails has 3 cast members');
  assert.equal(stormTrio.actors.length, 3, 'Storm Trio has 3 Storm instances');
  assert.ok(stormTrio.actors.every(a => a.appearance.head === 'storm'), 'All 3 actors in Storm Trio must use Storm head');

  // 2. CineCamera filmback math round-trip (36x20.25 mm)
  for (const fov of [24, 30, 34, 42, 55]) {
    const fl = cutscene.fovDegToFocalLengthMm(fov);
    const back = cutscene.focalLengthMmToFovDeg(fl);
    assert.ok(Math.abs(back - fov) < 1e-6, `FOV round-trip drift: ${fov} -> ${fl}mm -> ${back}`);
  }

  // Helper to construct canonical stage frame & anchors for a sequence
  const makeStage = (seq, yawDeg = 0) => {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(yawDeg));
    const origin = new THREE.Vector3(4, 1.5, -7);
    const heroHeadCenter = origin.clone().add(new THREE.Vector3(0, 1.88, 0).applyQuaternion(q));
    const stage = { origin, quaternion: q, heroHeadCenter, heroHeadHeight: 0.656 };
    const anchors = new Map();
    const sum = new THREE.Vector3();
    for (const actor of seq.actors) {
      const s = actor.scale ?? 1;
      const head = origin.clone().add(new THREE.Vector3(actor.offset[0], actor.offset[1] + 1.88 * s, actor.offset[2]).applyQuaternion(q));
      const chest = origin.clone().add(new THREE.Vector3(actor.offset[0], actor.offset[1] + 1.35 * s, actor.offset[2]).applyQuaternion(q));
      anchors.set(`actor:${actor.id}:head`, head);
      anchors.set(`actor:${actor.id}:chest`, chest);
      sum.add(chest);
    }
    sum.divideScalar(seq.actors.length);
    sum.y += 0.14;
    anchors.set('group-center', sum);
    return { stage, anchors };
  };

  // 3. Rusty Rails multi-cam cuts, bookend parity (for compare-browser.mjs), Dutch tilt & determinism
  const rr = makeStage(rustyRails, 25);
  const cam008 = cutscene.evaluateCutsceneCamera(rustyRails, 0.08, rr.stage, rr.anchors, 1440 / 900);
  const cam920 = cutscene.evaluateCutsceneCamera(rustyRails, 9.20, rr.stage, rr.anchors, 1440 / 900);
  assert.equal(cam008.activeCameraId, 'cam_hero');
  assert.equal(cam920.activeCameraId, 'cam_hero');
  assert.ok(cam008.position.distanceTo(cam920.position) < 1e-6, 'Bookend camera positions must match identically');
  assert.ok(cam008.quaternion.angleTo(cam920.quaternion) < 1e-6, 'Bookend camera orientations must match identically');
  assert.ok(Math.abs(cam008.fovDeg - cam920.fovDeg) < 1e-6, 'Bookend FOV must match identically');

  const seenCams = new Set();
  for (const t of [0.1, 1.5, 3.1, 5.0, 6.6, 7.8, 9.0]) {
    const pose = cutscene.evaluateCutsceneCamera(rustyRails, t, rr.stage, rr.anchors, 1440 / 900);
    seenCams.add(pose.activeCameraId);
    const repeat = cutscene.evaluateCutsceneCamera(rustyRails, t, rr.stage, rr.anchors, 1440 / 900);
    assert.ok(pose.position.distanceTo(repeat.position) < 1e-9, `Deterministic camera evaluation at ${t}s`);
  }
  assert.equal(seenCams.size, 6, `Expected all 6 CineCameras visited across Rusty Rails cuts, got ${[...seenCams]}`);

  const shredCam = cutscene.evaluateCutsceneCamera(rustyRails, 6.62, rr.stage, rr.anchors, 1440 / 900);
  assert.equal(shredCam.activeCameraId, 'cam_shred_low');
  assert.ok(shredCam.rollDeg < -3.0, `Expected Dutch tilt on cam_shred_low, got ${shredCam.rollDeg}`);
  assert.ok(shredCam.fovDeg < 30, `Expected tighter telephoto lens on cam_shred_low, got ${shredCam.fovDeg}`);

  const lockedCam = cutscene.evaluateCutsceneCamera(rustyRails, 6.62, rr.stage, rr.anchors, 1440 / 900, { lockedCameraId: 'cam_crew_wide' });
  assert.equal(lockedCam.activeCameraId, 'cam_crew_wide');

  // 4. Storm Trio multi-cam cuts visit all 7 cameras (including dedicated Left Storm & Right Storm close-ups)
  const st = makeStage(stormTrio, -15);
  const trioCams = new Set();
  for (const t of [0.2, 1.5, 2.9, 3.9, 5.1, 6.4, 7.7]) {
    trioCams.add(cutscene.evaluateCutsceneCamera(stormTrio, t, st.stage, st.anchors, 1440 / 900).activeCameraId);
  }
  assert.equal(trioCams.size, 7, `Expected all 7 cameras visited in Storm Trio, got ${[...trioCams]}`);

  // 4b. Head designs: the original, in-the-middle and extreme heads side by side on one performance
  assert.deepEqual(cutscene.validateCutsceneSequence(stormHeads), [], 'sequence-storm-heads.json must validate cleanly');
  const sh = makeStage(stormHeads, 0);
  const headCams = [];
  for (const t of [0.5, 2.9, 4.1, 5.3, 6.6, 8.5]) {
    headCams.push(cutscene.evaluateCutsceneCamera(stormHeads, t, sh.stage, sh.anchors, 16 / 9).activeCameraId);
  }
  assert.deepEqual(headCams, ['cam_lineup', 'cam_original', 'cam_middle', 'cam_extreme', 'cam_extreme_side', 'cam_lineup']);
  for (const actor of stormHeads.actors) {
    const head = sh.anchors.get(`actor:${actor.id}:head`);
    const design = actor.id.replace('storm-', '');
    for (const id of [`cam_${design}`, `cam_${design}_side`]) {
      const pose = cutscene.evaluateCutsceneCamera(stormHeads, 3, sh.stage, sh.anchors, 16 / 9, { lockedCameraId: id });
      assert.equal(pose.activeCameraId, id);
      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(pose.quaternion);
      assert.ok(forward.dot(head.clone().sub(pose.position).normalize()) > 0.99, `${id} frames ${actor.id}`);
    }
  }
  // On a narrow screen the cameras pull back instead of cropping: the row keeps all three heads and a
  // close-up keeps the whole of its own. The stage's head-height unit is the one the game measures for
  // this scene (the in-the-middle head in the framing take's opening pose), and a head is 0.87 m across
  // its hair and ears.
  const fitStage = { ...sh.stage, heroHeadHeight: 1.0762 };
  const headHalfWidth = 0.433;
  const across = new THREE.Vector3(1, 0, 0).applyQuaternion(fitStage.quaternion);
  const frameEdge = (id, aspect, time, anchor) => {
    const pose = cutscene.evaluateCutsceneCamera(stormHeads, time, fitStage, sh.anchors, aspect, { lockedCameraId: id });
    const view = new THREE.PerspectiveCamera(pose.fovDeg, aspect, 0.1, 100);
    view.position.copy(pose.position);
    view.quaternion.copy(pose.quaternion);
    view.updateMatrixWorld(true);
    return Math.max(...[-headHalfWidth, headHalfWidth].map(side =>
      Math.abs(anchor.clone().addScaledVector(across, side).project(view).x)));
  };
  for (const aspect of [16 / 9, 4 / 3, 9 / 19.5]) {
    for (const time of [0, stormHeads.metadata.duration]) {
      for (const actor of stormHeads.actors) {
        const head = sh.anchors.get(`actor:${actor.id}:head`);
        for (const id of ['cam_lineup', 'cam_wide', `cam_${actor.id.replace('storm-', '')}`]) {
          const edge = frameEdge(id, aspect, time, head);
          assert.ok(edge < 0.97, `${id} keeps the whole of ${actor.id} in frame at aspect ${aspect.toFixed(2)} (edge at ${edge.toFixed(2)})`);
        }
      }
    }
  }

  // 5. Supporting Storm facial acting: independent morphs, distinct blinks, zero eyelid over-closure
  const leftActor = stormTrio.actors.find(a => a.id === 'storm-left');
  const rightActor = stormTrio.actors.find(a => a.id === 'storm-right');
  let maxLid = 0;
  let maxPuffLeft = 0;
  let maxSmirkRight = 0;
  let diffPeak = 0;
  for (let frame = 0; frame <= 554; frame++) {
    const t = (frame / 554) * 9.228;
    const fL = cutscene.sampleProceduralFace(leftActor.proceduralActing, t);
    const fR = cutscene.sampleProceduralFace(rightActor.proceduralActing, t);
    maxPuffLeft = Math.max(maxPuffLeft, fL.cheekPuff ?? 0);
    maxSmirkRight = Math.max(maxSmirkRight, fR.Face_Smirk ?? 0);
    diffPeak = Math.max(diffPeak, Math.abs((fL.cheekPuff ?? 0) - (fR.cheekPuff ?? 0)), Math.abs((fL.Face_Smirk ?? 0) - (fR.Face_Smirk ?? 0)));
    for (const f of [fL, fR]) {
      const base = 0.66 * (f.Face_Compressed ?? 0) + 0.37 * (f.Face_Smirk ?? 0) +
        0.14 * (f.Face_Angry ?? 0) + 0.18 * (f.Face_Annoyed ?? 0);
      const lidL = base + 0.12 * (f.browDownLeft ?? 0) + 0.14 * (f.cheekSquintLeft ?? 0) + (f.eyeBlinkLeft ?? 0);
      const lidR = base + 0.12 * (f.browDownRight ?? 0) + 0.14 * (f.cheekSquintRight ?? 0) + (f.eyeBlinkRight ?? 0);
      maxLid = Math.max(maxLid, lidL, lidR);
    }
  }
  assert.ok(maxPuffLeft > 0.75, `Expected Storm Left puff reaction > 0.75, got ${maxPuffLeft}`);
  assert.ok(maxSmirkRight > 0.65, `Expected Storm Right smirk reaction > 0.65, got ${maxSmirkRight}`);
  assert.ok(diffPeak > 0.5, `Expected strongly distinct expressions between Storm Left & Right, got ${diffPeak}`);
  assert.ok(maxLid <= 1.02, `Supporting Storm eyelid closure must never overshoot: ${maxLid}`);

  // 6. Real detached Player actor lifecycle, head-style isolation & palm-orientation regression guard
  const { RigBinding } = await server.ssrLoadModule('/src/animation/index.ts');
  const { DialoguePerformance } = await server.ssrLoadModule('/src/stormDialogue/performance.ts');
  const [avatarTrack, dialogueCues] = await Promise.all([
    readFile(resolve(repoRoot, 'public/characters/storm-head/performance-avatar.json'), 'utf8').then(JSON.parse),
    readFile(resolve(repoRoot, 'public/characters/storm-head/dialogue.json'), 'utf8').then(JSON.parse),
  ]);
  const testScene = new THREE.Scene();
  const primary = new Player(testScene);
  primary.setCharacterHeadStyle('storm', false);
  const detached = new Player(testScene);
  detached.setDetachedHeadStyle('skull');
  assert.equal(primary.characterHeadStyle, 'storm', 'Detached actor must not mutate primary player head style');
  assert.equal(detached.characterHeadStyle, 'skull', 'Detached actor keeps its own skull style');
  primary.setCharacterHeadStyle('storm', false);
  assert.equal(detached.characterHeadStyle, 'skull', 'Global head-style updates must not overwrite detached actor');
  const childBefore = testScene.children.length;
  detached.disposeDetachedActor();
  assert.equal(testScene.children.length, childBefore - 1, 'disposeDetachedActor must detach actor from scene');

  // Verify CutsceneActorInstance binds hand-rest-orientation AFTER syncCharacterAppearance
  // so Storm's raised hands at t=1.55s face palms forward (dorsal +Z pointing away from camera).
  const primaryBinding = RigBinding.fromSculptRuntime(primary.animationRig.root);
  const leadActor = new cutscene.CutsceneActorInstance({
    spec: rustyRails.actors[0],
    scene: testScene,
    primaryPlayer: primary,
    primaryBinding,
  });
  const buddyActor = new cutscene.CutsceneActorInstance({
    spec: rustyRails.actors[1],
    scene: testScene,
    primaryPlayer: primary,
    primaryBinding,
  });
  const perf = new DialoguePerformance(avatarTrack, dialogueCues);
  leadActor.setPerformances(new Map([['avatar', perf]]), 'avatar');
  const testStage = {
    origin: primary.group.position.clone(),
    quaternion: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI),
    heroHeadCenter: new THREE.Vector3(0, 1.88, 0),
    heroHeadHeight: 0.656,
  };
  const liveAnchors = new Map();
  leadActor.sample(1.55, testStage, liveAnchors);
  leadActor.writeAnchors(liveAnchors);
  primary.group.updateMatrixWorld(true);
  // Hero faces -Z world (camera sits in front at -Z), so palm forward means dorsal +Z points toward +Z world (> 0).
  for (const side of ['left', 'right']) {
    const mount = primary.animationRig.root.getObjectByName(`hand-rest-orientation-${side}`);
    const dorsalWorld = new THREE.Vector3(0, 0, 1).transformDirection(mount.matrixWorld);
    assert.ok(dorsalWorld.z > 0.35, `Storm ${side} hand must face palm forward at t=1.55s (dorsal.z=${dorsalWorld.z.toFixed(2)})`);
  }
  buddyActor.sample(1.55, testStage, liveAnchors);
  buddyActor.player.group.updateMatrixWorld(true);
  const buddyForward = new THREE.Vector3(0, 0, 1).transformDirection(buddyActor.player.group.matrixWorld);
  {
    const mount = buddyActor.player.animationRig.root.getObjectByName('hand-rest-orientation-right');
    const dorsalWorld = new THREE.Vector3(0, 0, 1).transformDirection(mount.matrixWorld);
    assert.ok(dorsalWorld.y < -0.6 && dorsalWorld.dot(buddyForward) < -0.25,
      `Supporting buddy right wave palm must open up/forward at t=1.55s (dorsal=[${dorsalWorld.toArray().map(v => v.toFixed(2))}])`);
  }
  buddyActor.sample(7.74, testStage, liveAnchors);
  buddyActor.player.group.updateMatrixWorld(true);
  for (const side of ['left', 'right']) {
    const mount = buddyActor.player.animationRig.root.getObjectByName(`hand-rest-orientation-${side}`);
    const dorsalWorld = new THREE.Vector3(0, 0, 1).transformDirection(mount.matrixWorld);
    assert.ok(dorsalWorld.dot(buddyForward) < -0.85,
      `Supporting buddy ${side} cheer palm must face forward (dorsal·fwd=${dorsalWorld.dot(buddyForward).toFixed(2)})`);
  }
  buddyActor.dispose();
  leadActor.dispose();

  // A head design belongs to the actor: the hero wears it for the cutscene and gets its own head back after.
  assert.equal(primary.stormHeadDesign, 'original');
  const middleActor = new cutscene.CutsceneActorInstance({
    spec: stormHeads.actors.find(a => a.role === 'primary-player'),
    scene: testScene,
    primaryPlayer: primary,
    primaryBinding,
  });
  assert.equal(primary.stormHeadDesign, 'middle-b', 'The hero wears the design its actor asks for');
  const extremeActor = new cutscene.CutsceneActorInstance({
    spec: stormHeads.actors.find(a => a.appearance.stormSculpt === 'extreme-b'),
    scene: testScene,
    primaryPlayer: primary,
    primaryBinding,
  });
  assert.equal(extremeActor.player.stormHeadDesign, 'extreme-b');
  assert.equal(primary.stormHeadDesign, 'middle-b', 'A supporting actor\'s design must not reach the hero');
  extremeActor.dispose();
  middleActor.dispose();
  assert.equal(primary.stormHeadDesign, 'original', 'The hero gets its own head design back');

  // 7. 3-point light track evaluation
  for (const light of rustyRails.lights) {
    const sample = cutscene.sampleLightKey(light, 6.62);
    assert.ok(sample.intensity > 0 && sample.color instanceof THREE.Color, `Light ${light.id} evaluated cleanly`);
  }

  // 8. Unreal Engine 5 coordinate conversion & Python importer syntax validation
  assert.deepEqual(cutscene.threePointToUnrealCm([1, 2, -3]), [300, 100, 200], 'Exact Three RH Y-Up m -> UE LH Z-Up cm conversion');
  const levelForwardRot = cutscene.threeCameraQuatToUnrealRotatorDeg(new THREE.Quaternion());
  assert.ok(Math.abs(levelForwardRot.pitch) < 1e-4 && Math.abs(levelForwardRot.yaw) < 1e-4 && Math.abs(levelForwardRot.roll) < 1e-4,
    `Identity Three camera (-Z) must map to UE +X forward (0,0,0), got ${JSON.stringify(levelForwardRot)}`);

  const tmp = await mkdtemp(join(tmpdir(), 'ue-seq-test-'));
  try {
    for (const [label, seq, ctx] of [['rusty-rails', rustyRails, rr], ['storm-trio', stormTrio, st], ['storm-heads', stormHeads, sh]]) {
      const manifest = cutscene.buildUnrealLevelSequenceManifest(seq, ctx.stage, ctx.anchors);
      assert.equal(manifest.displayRateFps, 60);
      assert.equal(manifest.actors.length, 3);
      assert.equal(manifest.cameras.length, seq.cameras.length);
      assert.equal(manifest.cameraCuts.length, seq.cameraCuts.length);
      assert.equal(manifest.lights.length, 3);
      assert.ok(manifest.cameras.every(c => c.keys.every(k => k.focalLengthMm > 10 && k.focalLengthMm < 120)));
      const py = cutscene.generateUnrealSequencerPython(manifest);
      const pyPath = join(tmp, `${label}.py`);
      await writeFile(pyPath, py, 'utf8');
      execFileSync('python3', ['-m', 'py_compile', pyPath], { stdio: 'pipe' });
    }
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }

  console.log(`PASS Cutscene sequencer & Unreal UE5 export suite (Rusty Rails: 3 actors / 6 cams / 7 cuts; Storm Trio: 3 Storm instances / 7 cams / 7 cuts; Head designs: 3 designs / ${stormHeads.cameras.length} cams / ${stormHeads.cameraCuts.length} cuts; maxLid=${maxLid.toFixed(3)})`);
});

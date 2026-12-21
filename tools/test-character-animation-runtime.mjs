import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createServer } from 'vite';

const server = await createServer({
  appType: 'custom',
  logLevel: 'silent',
  server: { middlewareMode: true },
});

const near = (actual, expected, tolerance = 1e-6) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);
};

try {
  const {
    LAND_IMPACT_CROSSFADE_SECONDS,
    LAND_RUN_BLEND_END_SECONDS,
    LAND_RUN_BLEND_START_SECONDS,
    LOCOMOTION_BLEND_SECONDS,
    ACTION_PROGRESS_TIMELINE_CLIP_IDS,
    LEGACY_GAMEPLAY_PRESENTATION_CLIP_IDS,
    PLAYER_STATE_CLIP_IDS,
    PLAYER_TRANSITION_CLIP_IDS,
    createCharacterAnimationRuntime,
  } = await server.ssrLoadModule('/src/characterAnimationRuntime.ts');
  const {
    UNITY_ROPE_CLIP_IDS,
    UNITY_ROPE_INPUTS,
    UNITY_ROPE_TIMING,
    UNITY_CROUCH_CRAWL_CLIP_IDS,
    UNITY_CRAWL_CONTACT_ADAPTATION,
    UNITY_CROUCH_CRAWL_TIMING,
    LOCOMOTION_WALK_BLEND_INPUT,
  } = await server.ssrLoadModule('/src/animation/index.ts');

  const root = new THREE.Group();
  root.name = 'runtime-rig-root';
  const hips = new THREE.Group();
  hips.name = 'runtime-hips';
  hips.position.y = 2;
  root.add(hips);
  const head = new THREE.Group();
  head.name = 'runtime-head';
  head.position.y = 3;
  hips.add(head);
  root.userData.sculptRuntime = {
    schemaVersion: 2,
    kind: 'procedural-character',
    rigId: 'player-procedural-v1',
    rigName: 'Runtime Test Rider',
    joints: {
      root: root.name,
      hips: hips.name,
      head: head.name,
    },
    jointAliases: {
      hips: ['legacyPelvis'],
    },
    controls: {
      'deform.torso.length': { defaultValue: 1, min: 0.5, max: 1.5 },
    },
    restPose: {
      root: { position: [0, 0, 0], quaternion: [0, 0, 0, 1], scale: [1, 1, 1] },
      hips: { position: [0, 2, 0], quaternion: [0, 0, 0, 1], scale: [1, 1, 1] },
      head: { position: [0, 3, 0], quaternion: [0, 0, 0, 1], scale: [1, 1, 1] },
    },
  };

  const allIds = [...PLAYER_STATE_CLIP_IDS, ...PLAYER_TRANSITION_CLIP_IDS];
  // (40 with the three vert run-up one-shots: docs/VERT_RUN_UP.md; 42 with the ice glide and the sticky walk; 43 with the rail vault;
  // 44 with the low-box clamber: src/animation/boxClamber.ts; 46 with the board clamber and the board ledge grab:
  // src/animation/boardLedge.ts)
  assert.equal(allIds.length, 50);
  assert.equal(new Set(allIds).size, 50);
  for (const id of ['player.swim', 'player.swim-idle', 'player.death', 'player.vert-climb', 'player.vert-leap', 'player.vert-miss', 'player.ice-glide', 'player.sticky-walk', 'player.rail-vault',
    'player.box-clamber', 'player.board-clamber', 'player.board-ledge-grab', 'player.pit-fall'])
    assert.ok(allIds.includes(id), `missing authored ${id} route`);
  assert.deepEqual(LEGACY_GAMEPLAY_PRESENTATION_CLIP_IDS, ['player.skate']);
  assert.deepEqual(ACTION_PROGRESS_TIMELINE_CLIP_IDS, [
    'player.jump-charge',
    'player.jump', 'player.double-jump', 'player.slide-jump', 'player.fall',
    'player.native-air-jump', 'player.native-air-fall', 'player.native-air-double-jump',
    'player.launch-rise', 'player.launch-gather', 'player.launch-board-rise', 'player.launch-board-gather', 'player.launch-slam',
    'player.roll-land', 'player.vert-climb', 'player.vert-leap', 'player.vert-miss', 'player.box-clamber', 'player.rail-vault',
    'player.board-clamber', 'player.board-ledge-grab', 'player.rope-climb',
    'player.rope-release', 'player.slam', 'player.pit-fall',
  ]);

  const actionProgressTimelineIds = new Set(ACTION_PROGRESS_TIMELINE_CLIP_IDS);

  const positionTrack = (clipId, x) => ({
    id: `${clipId}:hips`,
    kind: 'position',
    target: 'hips',
    keys: [
      { id: `${clipId}:a`, time: 0, value: [x, 0, 0], interpolation: 'linear' },
      { id: `${clipId}:b`, time: 1, value: [x + 1, 0, 0], interpolation: 'linear' },
    ],
  });
  const makeClip = (id, x) => ({
    id,
    name: id,
    rigId: 'player-procedural-v1',
    duration: 1,
    playbackSpeed: 1,
    loop: { mode: PLAYER_TRANSITION_CLIP_IDS.includes(id) ? 'once' : 'loop', seamless: !PLAYER_TRANSITION_CLIP_IDS.includes(id) },
    range: { start: 0, end: id === 'player.land' ? 0.45 : 1 },
    rootMotion: { mode: 'in-place' },
    transformSpace: 'rest-local-delta',
    tracks: [positionTrack(id, x)],
    proceduralOrder: 'procedural-then-keyed',
    proceduralDrivers: [],
    markers: [],
    contacts: [],
    events: [],
    metadata: actionProgressTimelineIds.has(id)
      ? { progressSource: 'gameplay-actionProgress' }
      : undefined,
  });
  const clips = allIds.map((id, index) => makeClip(id, index));
  const walkClip = makeClip('player.walk', 50);
  clips.push(walkClip);
  const crawlClip = clips.find((clip) => clip.id === UNITY_CROUCH_CRAWL_CLIP_IDS.crawl);
  crawlClip.metadata = { contactAdaptation: UNITY_CRAWL_CONTACT_ADAPTATION };
  const chargedRopeRelease = makeClip(UNITY_ROPE_CLIP_IDS.chargedRelease, 100);
  chargedRopeRelease.metadata = { progressSource: 'gameplay-actionProgress' };
  clips.push(chargedRopeRelease);
  const ropeReleaseClip = clips.find((clip) => clip.id === UNITY_ROPE_CLIP_IDS.release);
  ropeReleaseClip.metadata = {
    ...ropeReleaseClip.metadata,
    variantBlend: {
      clipId: UNITY_ROPE_CLIP_IDS.chargedRelease,
      source: UNITY_ROPE_INPUTS.releaseCharge,
    },
  };
  const runClip = clips.find((clip) => clip.id === 'player.run');
  runClip.tracks.push({
    id: 'player.run:torso-length',
    kind: 'scalar',
    target: 'deform.torso.length',
    keys: [{ id: 'player.run:torso-length:key', time: 0, value: 1.4, interpolation: 'step' }],
  });
  const suite = {
    schema: 'sol-animation-suite',
    version: 2,
    id: 'runtime-test',
    name: 'Runtime Test',
    rigs: [],
    clips,
  };

  let hint = 'player.idle';
  let grounded = true;
  let normalizedSpeed = 0.5;
  let gaitPhase = 0.25;
  let verticalVelocity = -3;
  let actionProgress = 0.4;
  let motionInputs = { balance: 0.75, charge: 0.2, travelSign: 1 };
  let clipSource = null;
  let overlay = null;
  let overlayRemoved = 0;
  let presentationRestart = null;
  let lowPoseOuterOwnership = null;
  let lowPoseOuterOwnershipRemoved = 0;
  let crawlContactPhase = null;
  let crawlContactWeight = 0;
  let upperArmRestAngleWeight = null;
  let deformationValues = null;
  let hipsXWhenDeformed = null;
  const fakePlayer = {
    get grounded() { return grounded; },
    get animationClipHint() { return hint; },
    get animationIntent() {
      return {
        clipId: hint,
        motion: {
          normalizedSpeed,
          gaitPhase,
          verticalVelocity,
          grounded,
          actionProgress,
          inputs: motionInputs,
        },
      };
    },
    animationRig: { root },
    setAuthoredCrawlContactPhase(phase, weight = 1) {
      crawlContactPhase = phase;
      crawlContactWeight = phase === null ? 0 : weight;
    },
    setAuthoredCrawlPalmWeight() {},
    setLowPoseCarry() {},
    setKeyedSoleFit() {},
    setKeyedSoleHold() {},
    setCharacterUpperArmRestAngleWeight(weight) {
      upperArmRestAngleWeight = weight;
    },
    setAuthoredLowPoseOuterOwnership(next) {
      lowPoseOuterOwnership = next;
      return () => {
        if (lowPoseOuterOwnership === next) lowPoseOuterOwnership = null;
        lowPoseOuterOwnershipRemoved++;
      };
    },
    setAuthoredClipSource(next) {
      clipSource = next;
      return () => { if (clipSource === next) clipSource = null; };
    },
    setAuthoredPoseOverlay(next) {
      overlay = next;
      return () => {
        if (overlay === next) overlay = null;
        overlayRemoved++;
      };
    },
    onPresentationRestart(listener) {
      presentationRestart = listener;
      return () => { if (presentationRestart === listener) presentationRestart = null; };
    },
  };
  const tick = (dt) => {
    assert.ok(overlay, 'runtime overlay was not installed');
    overlay({
      deltaSeconds: dt,
      applyDeformations(values) {
        hipsXWhenDeformed = hips.position.x;
        deformationValues = { ...values };
      },
    });
  };

  const runtime = createCharacterAnimationRuntime(fakePlayer, suite);
  assert.equal(runtime.binding.root, root);
  assert.equal(clipSource('player.run'), suite.clips.find(c => c.id === 'player.run'));
  assert.equal(clipSource('missing'), null);
  assert.equal(typeof lowPoseOuterOwnership, 'function');
  assert.equal(lowPoseOuterOwnership(0.016), 0,
    'ordinary test clips unexpectedly claimed Unity low-pose outer ownership');

  // The authored pose is a final presentation layer. It replaces its tracked
  // hip channel while leaving an untracked legacy head channel untouched.
  hips.position.x = 99;
  head.position.z = 7;
  tick(0.1);
  assert.equal(runtime.activeClipId, 'player.idle');
  near(hips.position.x, allIds.indexOf('player.idle'));
  near(head.position.z, 7);
  near(hipsXWhenDeformed, allIds.indexOf('player.idle'));
  near(upperArmRestAngleWeight, 1);

  // A saved Run without new metadata still discovers the source-matched
  // Quaternius Walk slot. Gentle analogue weight owns Walk, then blends smoothly
  // back to the existing Run without changing the gameplay route ID.
  hint = 'player.run';
  grounded = true;
  motionInputs = { ...motionInputs, [LOCOMOTION_WALK_BLEND_INPUT]: 1 };
  runtime.restart();
  tick(0.001);
  tick(LOCOMOTION_BLEND_SECONDS);
  assert.equal(runtime.activeClipId, 'player.run');
  assert.ok(hips.position.x > 50, 'gentle analogue input did not select Quaternius Walk');
  const walkX = hips.position.x;
  motionInputs = { ...motionInputs, [LOCOMOTION_WALK_BLEND_INPUT]: 0 };
  tick(0.016);
  assert.ok(hips.position.x < 10, 'full input did not restore the existing Run');
  motionInputs = { ...motionInputs, [LOCOMOTION_WALK_BLEND_INPUT]: 0.5 };
  tick(0.016);
  assert.ok(hips.position.x > 20 && hips.position.x < walkX,
    'mid analogue input did not blend Walk and Run');
  hint = 'player.idle';
  motionInputs = { balance: 0.75, charge: 0.2, travelSign: 1 };
  tick(0.016);

  // Every state-owned route resolves to its catalog clip.
  const airborneRoutes = new Set([
    'player.jump', 'player.double-jump', 'player.slide-jump', 'player.fall', 'player.rope-release',
  ]);
  const stateRouteOrder = [
    ...PLAYER_STATE_CLIP_IDS.filter((id) => !airborneRoutes.has(id)),
    ...airborneRoutes,
  ];
  for (const id of stateRouteOrder) {
    hint = id;
    grounded = !airborneRoutes.has(id);
    runtime.restart();
    if (id === 'player.skate') hips.position.x = 99;
    tick(0.016);
    if (id === 'player.skate') {
      assert.equal(runtime.diagnostics.requestedClipId, 'player.skate');
      assert.equal(runtime.activeClipId, null);
      assert.equal(runtime.diagnostics.authoredPoseApplied, false);
      near(hips.position.x, 99, 1e-8);
    } else {
      assert.equal(runtime.activeClipId, id);
      if (actionProgressTimelineIds.has(id))
        near(runtime.diagnostics.timelineTime, actionProgress);
    }
    // Swim-to-idle deliberately blends for 0.3 s; idle rest-angle ownership
    // reaches one after that handoff, not on its first sample.
    if (runtime.diagnostics.transitionBlendWeight !== null) tick(.3);
    near(upperArmRestAngleWeight, id === 'player.idle' ? 1 : 0);
  }

  // The attached rope states crossfade over the suite's own attached blend.
  // Climb phase is gameplay-scrubbed and may run forward or backward without
  // restarting the clip clock.
  hint = UNITY_ROPE_CLIP_IDS.hang;
  grounded = false;
  actionProgress = 0.2;
  motionInputs = { ...motionInputs, [UNITY_ROPE_INPUTS.releaseCharge]: 0 };
  runtime.restart();
  tick(0.001);
  const ropeHangX = hips.position.x;
  hint = UNITY_ROPE_CLIP_IDS.climb;
  actionProgress = 0.5;
  tick(0.016);
  near(hips.position.x, ropeHangX);
  near(runtime.diagnostics.transitionBlendWeight, 0);
  near(upperArmRestAngleWeight, 0);
  tick(UNITY_ROPE_TIMING.attachedBlend);
  near(hips.position.x,
    allIds.indexOf(UNITY_ROPE_CLIP_IDS.climb) + actionProgress);
  near(runtime.diagnostics.transitionBlendWeight, 1);

  // Rope release continuously blends the Unity swing-jump and charged
  // backflip source clips from the fixed-step charge value.
  hint = 'player.idle';
  grounded = true;
  tick(0.016);
  hint = UNITY_ROPE_CLIP_IDS.release;
  grounded = false;
  actionProgress = 0.5;
  motionInputs = { ...motionInputs, [UNITY_ROPE_INPUTS.releaseCharge]: 0 };
  runtime.restart();
  tick(0.001);
  const lowReleaseX = allIds.indexOf(UNITY_ROPE_CLIP_IDS.release) + 0.5;
  near(hips.position.x, lowReleaseX);
  motionInputs = { ...motionInputs, [UNITY_ROPE_INPUTS.releaseCharge]: 1 };
  tick(0.016);
  near(hips.position.x, 100.5);
  motionInputs = { ...motionInputs, [UNITY_ROPE_INPUTS.releaseCharge]: 0.5 };
  tick(0.016);
  near(hips.position.x, (lowReleaseX + 100.5) * 0.5);

  // Unity crouch/crawl uses the same five-frame rapid blend on entry, exit,
  // and between the two low poses.
  hint = 'player.idle';
  grounded = false; // avoid synthesizing an unrelated landing edge in this routing fixture
  tick(0.016);
  hint = UNITY_CROUCH_CRAWL_CLIP_IDS.crouch;
  tick(0.016);
  near(runtime.diagnostics.transitionBlendWeight, 0);
  tick(UNITY_CROUCH_CRAWL_TIMING.rapidBlend);
  near(runtime.diagnostics.transitionBlendWeight, 1);
  hint = UNITY_CROUCH_CRAWL_CLIP_IDS.crawl;
  tick(0.016);
  near(runtime.diagnostics.transitionBlendWeight, 0);
  near(crawlContactWeight, 0);
  tick(UNITY_CROUCH_CRAWL_TIMING.rapidBlend * 0.5);
  near(runtime.diagnostics.transitionBlendWeight, 0.5, 1e-5);
  near(crawlContactWeight, 0.5, 1e-5);
  near(crawlContactPhase, runtime.diagnostics.timelineTime);
  tick(UNITY_CROUCH_CRAWL_TIMING.rapidBlend * 0.5);
  near(runtime.diagnostics.transitionBlendWeight, 1);
  near(crawlContactWeight, 1);
  hint = 'player.idle';
  tick(0.016);
  near(runtime.diagnostics.transitionBlendWeight, 0);
  near(crawlContactWeight, 1);
  tick(UNITY_CROUCH_CRAWL_TIMING.rapidBlend * 0.5);
  near(crawlContactWeight, 0.5, 1e-5);
  tick(UNITY_CROUCH_CRAWL_TIMING.rapidBlend * 0.5);
  near(crawlContactWeight, 0);
  assert.equal(crawlContactPhase, null);

  // Airborne state clips are phase-locked to gameplay actionProgress instead
  // of drifting with frame time. The second pop owns a fresh progress phase.
  hint = 'player.jump';
  grounded = false;
  actionProgress = 0.24;
  runtime.restart();
  tick(0.001);
  near(runtime.diagnostics.timelineTime, 0.24);
  tick(0.24);
  near(runtime.diagnostics.timelineTime, 0.24);
  hint = 'player.double-jump';
  actionProgress = 0;
  tick(0.016);
  assert.equal(runtime.activeClipId, 'player.double-jump');
  near(runtime.diagnostics.timelineTime, 0);
  actionProgress = 0.5;
  tick(0.016);
  near(runtime.diagnostics.timelineTime, 0.5);

  // Studio/manual preview remains ordinary speed-controlled clip playback.
  hint = 'player.slam';
  grounded = false;
  actionProgress = 0.8;
  runtime.setManualClipOverride('player.slam');
  runtime.restart();
  tick(0.001);
  near(runtime.diagnostics.timelineTime, 0);
  tick(0.2);
  near(runtime.diagnostics.timelineTime, 0.2);
  runtime.setManualClipOverride(null);

  // Membership in the known route list is not sufficient: an edited legacy
  // clip remains ordinary time-based playback unless its own metadata opts in.
  const timeBasedLegacyJump = {
    ...clips.find((clip) => clip.id === 'player.jump'),
    metadata: { progressSource: 'clip-traversal' },
  };
  const suiteWithTimeBasedLegacyJump = {
    ...suite,
    clips: suite.clips.map((clip) =>
      clip.id === timeBasedLegacyJump.id ? timeBasedLegacyJump : clip),
  };
  runtime.setDocument(suiteWithTimeBasedLegacyJump);
  hint = 'player.jump';
  grounded = false;
  actionProgress = 0.9;
  runtime.restart();
  tick(0.001);
  near(runtime.diagnostics.timelineTime, 0);
  tick(0.2);
  near(runtime.diagnostics.timelineTime, 0.2);
  runtime.setDocument(suite);

  // Slam impact remains in the authored slam pose; the generic landing
  // transient must not replace its flattened/recovery phase.
  runtime.restart();
  hint = 'player.slam';
  grounded = false;
  actionProgress = 0.66;
  tick(0.016);
  grounded = true;
  actionProgress = 0.83;
  tick(0.016);
  assert.equal(runtime.activeClipId, 'player.slam');
  assert.equal(runtime.diagnostics.landingOneShotActive, false);
  near(runtime.diagnostics.timelineTime, 0.83);

  // The slot remains explicitly previewable/editable; only automatic gameplay
  // routing yields to the proven procedural skate mount and stance.
  hint = 'player.skate';
  grounded = true;
  runtime.setManualClipOverride('player.skate');
  tick(0.016);
  assert.equal(runtime.activeClipId, 'player.skate');
  assert.equal(runtime.diagnostics.authoredPoseApplied, true);
  runtime.setManualClipOverride(null);
  runtime.restart();
  tick(0.016);
  assert.equal(runtime.diagnostics.requestedClipId, 'player.skate');
  assert.equal(runtime.activeClipId, null);

  // Ordinary board takeoff/landing stays in the procedural contact spring,
  // including the exact landing frame: no on-foot Land or Jump overlay.
  grounded = false;
  tick(0.016);
  grounded = true;
  tick(0.016);
  assert.equal(runtime.diagnostics.requestedClipId, 'player.skate');
  assert.equal(runtime.activeClipId, null);
  assert.equal(runtime.diagnostics.landingOneShotActive, false);

  // Landing is a short reaction over the live continued-run base. It blends
  // out by 0.28s and carries the current gait phase into Run without freezing
  // either foot in world space.
  hint = 'player.fall';
  grounded = false;
  runtime.restart();
  tick(0.016);
  hint = 'player.run';
  grounded = true;
  tick(0.016);
  assert.equal(runtime.activeClipId, 'player.land');
  assert.equal(runtime.diagnostics.landingOneShotActive, true);
  near(runtime.diagnostics.motionContext.actionProgress, 0);
  near(runtime.diagnostics.transitionBlendWeight, 0);
  const impactCrossfadeEnd = LAND_IMPACT_CROSSFADE_SECONDS + 0.001;
  tick(impactCrossfadeEnd);
  near(runtime.diagnostics.transitionBlendWeight, 1);
  tick((LAND_RUN_BLEND_START_SECONDS + LAND_RUN_BLEND_END_SECONDS) * 0.5 -
    impactCrossfadeEnd);
  assert.equal(runtime.activeClipId, 'player.land');
  const landingRunInteriorX = hips.position.x;
  tick(LAND_RUN_BLEND_END_SECONDS -
    (LAND_RUN_BLEND_START_SECONDS + LAND_RUN_BLEND_END_SECONDS) * 0.5);
  const runHandoffX = hips.position.x;
  assert.equal(runtime.diagnostics.landingOneShotActive, false);
  assert.notEqual(runHandoffX, landingRunInteriorX,
    'landing reaction never blended toward the moving run pose');
  tick(0.016);
  assert.equal(runtime.activeClipId, 'player.run');
  near(hips.position.x, runHandoffX, 1e-6);

  const resetStateRouting = () => {
    runtime.setManualClipOverride('player.idle');
    hint = 'player.idle';
    grounded = true;
    normalizedSpeed = 0;
    gaitPhase = 0;
    tick(0.001);
    runtime.setManualClipOverride(null);
    runtime.restart();
    tick(0.001);
    assert.equal(runtime.activeClipId, 'player.idle');
  };

  // Diagnostic/manual Run always starts at its own range start. A pending
  // gameplay handoff phase must not leak out of an interrupted landing.
  hint = 'player.fall';
  grounded = false;
  runtime.restart();
  tick(0.016);
  hint = 'player.run';
  grounded = true;
  tick(0.016);
  tick(0.1);
  runtime.setManualClipOverride('player.run');
  tick(0.001);
  near(runtime.diagnostics.timelineTime, 0);
  runtime.setManualClipOverride(null);

  // Studio/Lab close restarts automatic playback. If that happens during a
  // landing, both the Land clock and its companion Run mix rewind together.
  resetStateRouting();
  hint = 'player.fall';
  grounded = false;
  runtime.restart();
  tick(0.016);
  hint = 'player.run';
  grounded = true;
  tick(0.016);
  tick(0.1);
  runtime.restart();
  tick(0.001);
  assert.equal(runtime.activeClipId, 'player.land');
  near(runtime.diagnostics.timelineTime, 0);

  // Crossing the locomotion threshold during Land eases Run in from zero,
  // and crossing back out eases it away; neither direction may inject the
  // absolute-time 71% pose jump the old live-hint branch produced.
  resetStateRouting();
  hint = 'player.fall';
  grounded = false;
  runtime.restart();
  tick(0.016);
  hint = 'player.idle';
  grounded = true;
  tick(0.016);
  tick(0.2);
  const beforeLateRun = hips.position.x;
  hint = 'player.run';
  tick(0.016);
  const afterLateRun = hips.position.x;
  assert.ok(Math.abs(afterLateRun - beforeLateRun) < 2,
    'late Run routing injected an abrupt mostly-Run landing pose');
  hint = 'player.idle';
  tick(0.016);
  assert.ok(Math.abs(hips.position.x - afterLateRun) < 2,
    'idle threshold crossing abruptly removed the landing Run pose');

  // A browser-authored short Land range clamps its pose at the range end but
  // keeps the compositor alive until the phase-matched Run handoff is whole.
  const shortLandSuite = {
    ...suite,
    clips: suite.clips.map((clip) => clip.id === 'player.land'
      ? { ...clip, range: { start: 0, end: 0.1 } }
      : clip),
  };
  runtime.setDocument(shortLandSuite);
  resetStateRouting();
  hint = 'player.fall';
  grounded = false;
  runtime.restart();
  tick(0.016);
  hint = 'player.run';
  grounded = true;
  tick(0.016);
  tick(0.12);
  assert.equal(runtime.activeClipId, 'player.land',
    'short Land range cancelled before its Run blend completed');
  tick(0.2);
  assert.equal(runtime.diagnostics.landingOneShotActive, false);
  tick(0.001);
  assert.equal(runtime.activeClipId, 'player.run');
  runtime.setDocument(suite);

  // Run returns directly to Idle with the ordinary locomotion crossfade. No
  // intermediate transition clip or transient is inserted between states.
  resetStateRouting();
  motionInputs = {
    balance: 0.75,
    charge: 0.2,
    travelSign: 1,
    [LOCOMOTION_WALK_BLEND_INPUT]: 0,
  };
  hint = 'player.run';
  normalizedSpeed = 1;
  tick(0.016);
  tick(LOCOMOTION_BLEND_SECONDS);
  assert.equal(runtime.activeClipId, 'player.run');
  const outgoingRunX = hips.position.x;
  hint = 'player.idle';
  normalizedSpeed = 0;
  tick(0.016);
  assert.equal(runtime.activeClipId, 'player.idle');
  assert.equal(runtime.diagnostics.requestedClipId, 'player.idle');
  assert.equal(runtime.diagnostics.transientClipId, null);
  assert.equal(runtime.diagnostics.landingOneShotActive, false);
  near(runtime.diagnostics.transitionBlendWeight, 0);
  near(upperArmRestAngleWeight, 0);
  near(hips.position.x, outgoingRunX);
  near(deformationValues['deform.torso.length'], 1.4);

  tick(LOCOMOTION_BLEND_SECONDS / 2);
  // smoothstep(0.5) = 0.5. Idle has no scalar channel, so it blends toward
  // the rig default rather than a generic numeric zero.
  near(runtime.diagnostics.transitionBlendWeight, 0.5);
  near(upperArmRestAngleWeight, 0.5);
  near(deformationValues['deform.torso.length'], 1.2);
  near(hips.position.x,
    (outgoingRunX + allIds.indexOf('player.idle') + LOCOMOTION_BLEND_SECONDS / 2) / 2);
  tick(LOCOMOTION_BLEND_SECONDS / 2);
  assert.equal(runtime.activeClipId, 'player.idle');
  assert.equal(runtime.diagnostics.transientClipId, null);
  near(runtime.diagnostics.transitionBlendWeight, 1);
  near(upperArmRestAngleWeight, 1);
  near(deformationValues['deform.torso.length'], 1);

  // The differently timed Quaternius sources retain their native endpoint
  // cadence while sharing one normalized gait phase at intermediate weights.
  const runNativeDuration = 14 / 15;
  const walkNativeDuration = 4 / 3;
  const cadenceTrack = (clipId, x, duration) => ({
    ...positionTrack(clipId, x),
    keys: [
      { id: `${clipId}:cadence-a`, time: 0, value: [x, 0, 0], interpolation: 'linear' },
      { id: `${clipId}:cadence-b`, time: duration, value: [x + 1, 0, 0], interpolation: 'linear' },
    ],
  });
  const cadenceSuite = {
    ...suite,
    clips: suite.clips.map((clip) => {
      if (clip.id === 'player.run') return {
        ...clip,
        duration: runNativeDuration,
        range: { start: 0, end: runNativeDuration },
        tracks: [cadenceTrack(clip.id, allIds.indexOf(clip.id), runNativeDuration)],
      };
      if (clip.id === 'player.walk') return {
        ...clip,
        duration: walkNativeDuration,
        range: { start: 0, end: walkNativeDuration },
        tracks: [cadenceTrack(clip.id, 50, walkNativeDuration)],
      };
      return clip;
    }),
  };
  runtime.setDocument(cadenceSuite);

  resetStateRouting();
  motionInputs = { ...motionInputs, [LOCOMOTION_WALK_BLEND_INPUT]: 0 };
  hint = 'player.run';
  tick(0);
  tick(runNativeDuration);
  near(runtime.diagnostics.timelineTime, 0);

  resetStateRouting();
  motionInputs = { ...motionInputs, [LOCOMOTION_WALK_BLEND_INPUT]: 1 };
  hint = 'player.run';
  tick(0);
  tick(walkNativeDuration / 2);
  near(runtime.diagnostics.timelineTime, runNativeDuration / 2);
  near(hips.position.x, 50.5);
  tick(walkNativeDuration / 2);
  near(runtime.diagnostics.timelineTime, 0);

  resetStateRouting();
  motionInputs = { ...motionInputs, [LOCOMOTION_WALK_BLEND_INPUT]: 0.5 };
  hint = 'player.run';
  tick(0);
  tick(0.2);
  const blendedPhase = runtime.diagnostics.timelineTime / runNativeDuration;
  near(hips.position.x,
    ((allIds.indexOf('player.run') + blendedPhase) + (50 + blendedPhase)) / 2);

  runtime.setDocument(suite);
  resetStateRouting();
  normalizedSpeed = 0.5;
  gaitPhase = 0.25;
  verticalVelocity = -3;
  actionProgress = 0.4;
  motionInputs = { balance: 0.75, charge: 0.2, travelSign: 1 };

  // Authored clip speed, live multiplier, range start, and looping all feed
  // the shared timeline conversion rather than a runtime-specific sampler.
  const timedIdle = {
    ...clips.find((clip) => clip.id === 'player.idle'),
    duration: 2,
    playbackSpeed: 2,
    range: { start: 0.5, end: 1.5 },
    tracks: [{
      id: 'timed-idle:hips',
      kind: 'position',
      target: 'hips',
      keys: [
        { id: 'timed-a', time: 0.5, value: [5, 0, 0], interpolation: 'linear' },
        { id: 'timed-b', time: 1, value: [10, 0, 0], interpolation: 'linear' },
        { id: 'timed-c', time: 1.5, value: [15, 0, 0], interpolation: 'linear' },
      ],
    }],
  };
  const timedSuite = { ...suite, clips: suite.clips.map((clip) => clip.id === timedIdle.id ? timedIdle : clip) };
  runtime.setDocument(timedSuite);
  runtime.setManualClipOverride('player.idle');
  tick(0.016);
  near(runtime.diagnostics.timelineTime, 0.5);
  near(hips.position.x, 5);
  tick(0.25);
  near(runtime.diagnostics.timelineTime, 1);
  near(hips.position.x, 10);
  tick(0.5);
  near(runtime.diagnostics.timelineTime, 1);
  near(hips.position.x, 10);
  runtime.setPlaybackSpeedMultiplier(0.5);
  runtime.restart();
  tick(0.016);
  tick(0.5);
  near(runtime.diagnostics.timelineTime, 1);
  near(hips.position.x, 10);

  // Scalar deformation is passed after transform sampling, and document
  // replacement changes an already-selected clip without rebuilding runtime.
  const liveIdle = {
    ...timedIdle,
    playbackSpeed: 1,
    tracks: [
      { ...timedIdle.tracks[0], keys: [
        { id: 'live-a', time: 0.5, value: [25, 0, 0], interpolation: 'step' },
      ] },
      {
        id: 'live-idle:torso',
        kind: 'scalar',
        target: 'deform.torso.length',
        keys: [{ id: 'live-scalar', time: 0.5, value: 1.3, interpolation: 'step' }],
      },
    ],
    proceduralDrivers: [{
      schema: 'sol-procedural-driver',
      version: 1,
      id: 'live-idle:speed-offset',
      order: 0,
      type: 'response',
      target: { kind: 'position', target: 'hips', component: 'x' },
      blend: 'additive',
      source: 'normalizedSpeed',
      amplitude: 4,
      frequency: 1,
      phase: 0,
      bias: 0,
      seed: 1,
      inputRange: [0, 1],
      curve: 'linear',
    }],
  };
  runtime.setDocument({ ...timedSuite, clips: timedSuite.clips.map((clip) => clip.id === liveIdle.id ? liveIdle : clip) });
  tick(0.016);
  // Explicit default order: procedural base first, then authored keyed
  // corrections. 0.5 normalized speed produces +2, then the +25 key.
  near(hips.position.x, 27);
  near(hipsXWhenDeformed, 27);
  near(deformationValues['deform.torso.length'], 1.3);
  assert.equal(runtime.diagnostics.proceduralOrder, 'procedural-then-keyed');
  assert.equal(runtime.diagnostics.proceduralDriverCount, 1);
  assert.deepEqual(runtime.diagnostics.motionContext, {
    normalizedSpeed: 0.5,
    gaitPhase: 0.25,
    verticalVelocity: -3,
    grounded: true,
    actionProgress: 0.4,
    inputs: { balance: 0.75, charge: 0.2, travelSign: 1 },
  });

  // Re-sampling the same clip time and gameplay context is scrub-safe: no
  // hidden driver state accumulates across restart/seek-equivalent playback.
  runtime.restart();
  tick(0.016);
  near(hips.position.x, 27);

  // The opposite explicit order lets a procedural override own the keyed
  // result, proving runtime delegates composition rather than hard-coding it.
  const overrideIdle = {
    ...liveIdle,
    proceduralOrder: 'keyed-then-procedural',
    proceduralDrivers: [{
      ...liveIdle.proceduralDrivers[0],
      id: 'live-idle:speed-override',
      blend: 'override',
    }],
  };
  runtime.setDocument({ ...timedSuite, clips: timedSuite.clips.map((clip) => clip.id === overrideIdle.id ? overrideIdle : clip) });
  runtime.restart();
  tick(0.016);
  near(hips.position.x, 2);
  near(hipsXWhenDeformed, 2);
  assert.equal(runtime.diagnostics.proceduralOrder, 'keyed-then-procedural');

  // A selected placeholder or missing clip is explicitly a no-op. The legacy
  // pose therefore survives until a real authored track exists.
  const proceduralOnly = {
    ...clips.find((clip) => clip.id === 'player.grind'),
    tracks: [],
    proceduralDrivers: [{
      schema: 'sol-procedural-driver',
      version: 1,
      id: 'grind:balance-control',
      order: 0,
      type: 'response',
      target: { kind: 'scalar', target: 'deform.torso.length', baseValue: 1 },
      blend: 'override',
      source: 'balance',
      amplitude: 1,
      frequency: 1,
      phase: 0,
      bias: 0,
      seed: 2,
      inputRange: [0, 1],
      curve: 'linear',
    }],
  };
  const placeholder = { ...clips.find((clip) => clip.id === 'player.hang'), tracks: [], proceduralDrivers: [] };
  runtime.setDocument({ ...suite, clips: suite.clips.map((clip) => {
    if (clip.id === proceduralOnly.id) return proceduralOnly;
    if (clip.id === placeholder.id) return placeholder;
    return clip;
  }) });
  runtime.setManualClipOverride('player.grind');
  hips.position.x = 123;
  tick(0.016);
  assert.equal(runtime.activeClipId, 'player.grind');
  assert.equal(runtime.diagnostics.authoredPoseApplied, true);
  near(hips.position.x, 123);
  near(deformationValues['deform.torso.length'], 0.75);
  runtime.setManualClipOverride('player.hang');
  tick(0.016);
  assert.equal(runtime.activeClipId, null);
  assert.equal(runtime.diagnostics.authoredPoseApplied, false);
  runtime.setManualClipOverride('not-in-document');
  tick(0.016);
  assert.equal(runtime.activeClipId, null);

  // A take starts over (Player.resetPresentationForTake): the runtime keeps running.
  assert.ok(presentationRestart, 'runtime did not listen for a take restart');
  presentationRestart();
  tick(0.016);
  assert.equal(runtime.diagnostics.disposed, false);

  runtime.dispose();
  assert.equal(overlay, null);
  assert.equal(clipSource, null);
  assert.equal(presentationRestart, null);
  assert.equal(overlayRemoved, 1);
  assert.equal(lowPoseOuterOwnership, null);
  assert.equal(lowPoseOuterOwnershipRemoved, 1);
  assert.equal(runtime.diagnostics.disposed, true);
  runtime.dispose();
  assert.equal(overlayRemoved, 1);
  assert.equal(lowPoseOuterOwnershipRemoved, 1);

  console.log('PASS character animation runtime routing, procedural composition, live context, fallback, and disposal');
} finally {
  await server.close();
}

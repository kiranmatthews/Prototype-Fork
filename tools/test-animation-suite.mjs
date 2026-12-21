import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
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
  const animation = await server.ssrLoadModule('/src/animation/index.ts');
  const {
    RigBinding,
    ANIMATION_SUITE_SCHEMA_VERSION,
    RIG_SCHEMA_VERSION,
    PLAYER_DEFORMATION_CONTROLS,
    FORWARD_ROLL_SQUASH_MULTIPLIER,
    FORWARD_ROLL_TUCK_INPUT,
    PLAYER_STARTER_CATALOG_VERSION,
    UNITY_ROPE_ANIMATION_SOURCE,
    UNITY_ROPE_CLIP_IDS,
    UNITY_ROPE_CLIMB_DURATION,
    UNITY_ROPE_HANG_DURATION,
    UNITY_ROPE_INPUTS,
    UNITY_ROPE_RELEASE_BACKFLIP_DURATION,
    UNITY_ROPE_RELEASE_SWING_DURATION,
    UNITY_CRAWL_DURATION,
    UNITY_CROUCH_CRAWL_ANIMATION_SOURCE,
    UNITY_CROUCH_CRAWL_CLIP_IDS,
    UNITY_CROUCH_CRAWL_TIMING,
    UNITY_CROUCH_IDLE_DURATION,
    LOCOMOTION_WALK_BLEND_INPUT,
    PLAYER_WALK_CLIP_ID,
    QUATERNIUS_WALK_DURATION,
    QUATERNIUS_WALK_SOURCE,
    locomotionWalkBlendWeight,
    UNITY_SLAM_ANTICIPATION_POSE_DEGREES,
    UNITY_SLAM_FALL_POSE_DEGREES,
    UNITY_SLAM_POSE_SOURCE,
    UNITY_SLAM_POSE_TIMING,
    clipTimeAt,
    bakeProceduralClip,
    composeProceduralPose,
    createAnimationClip,
    createAnimationSuiteDocument,
    createAnimationTrack,
    createLocalDraftStore,
    createPlayerStarterAnimationSuite,
    createPlayerStarterClips,
    createProceduralDriver,
    createQuaternionKeyframe,
    createRigMirrorMaps,
    createScalarKeyframe,
    createVectorKeyframe,
    findClip,
    migrateAnimationSuite,
    mirrorClip,
    mirrorPose,
    parseAnimationSuite,
    parseRigDefinition,
    removeClip,
    removeKeyframe,
    reconcilePlayerStarterAnimationSuite,
    sampleClip,
    sampleComposedClip,
    sampleForwardRollPresentation,
    sampleProceduralDriverValue,
    sampleProceduralDrivers,
    sampleQuaternionKeys,
    sampleScalarKeys,
    setActiveClip,
    stringifyAnimationSuite,
    upsertClip,
    upsertKeyframe,
    upsertTrack,
    validateAnimationSuite,
    validateRigDefinition,
    validateProceduralEvaluators,
  } = animation;

  const visual = new THREE.Group();
  visual.name = 'player-visual';
  const nodes = {};
  const addJoint = (id, name, parent = visual) => {
    const node = new THREE.Group();
    node.name = name;
    parent.add(node);
    nodes[id] = node;
    return node;
  };
  const rider = addJoint('root', 'procedural-rider');
  const hips = addJoint('hips', 'hips', rider);
  const torsoRoot = addJoint('torsoRoot', 'upper-body', rider);
  const spine = addJoint('spine', 'spine', torsoRoot);
  const legacyChest = addJoint('chest', 'chest', spine);
  const legacyNeck = addJoint('neck', 'neck', legacyChest);
  const head = addJoint('head', 'head', legacyNeck);
  for (const side of ['Left', 'Right']) {
    const suffix = side.toLowerCase();
    const clavicle = addJoint(`clavicle${side}`, `clavicle-${suffix}`, legacyChest);
    const shoulder = addJoint(`shoulder${side}`, `shoulder-${suffix}`, clavicle);
    const elbow = addJoint(`elbow${side}`, `elbow-${suffix}`, shoulder);
    addJoint(`wrist${side}`, `wrist-${suffix}`, elbow);
    const hip = addJoint(`hip${side}`, `hip-${suffix}`, hips);
    const knee = addJoint(`knee${side}`, `knee-${suffix}`, hip);
    const ankle = addJoint(`ankle${side}`, `ankle-${suffix}`, knee);
    addJoint(`toe${side}`, `toe-${suffix}`, ankle);
    addJoint(`ear${side}`, `ear-${suffix}`, head);
  }
  addJoint('ponytailBase', 'ponytail-base', head);
  addJoint('ponytailTip', 'ponytail-tip', nodes.ponytailBase);
  addJoint('tail', 'tail-root', hips);
  hips.position.set(0, 0.71, 0);
  spine.position.set(0, 0.82, 0);
  nodes.kneeLeft.position.y = -0.26;
  nodes.kneeRight.position.y = -0.26;

  const sockets = {
    look: 'socket-look',
    gripLeft: 'socket-grip-left',
    gripRight: 'socket-grip-right',
    footLeft: 'socket-foot-left',
    heelLeft: 'socket-heel-left',
    toeLeft: 'socket-toe-left',
    footRight: 'socket-foot-right',
    heelRight: 'socket-heel-right',
    toeRight: 'socket-toe-right',
    boardLeft: 'socket-board-left',
    boardRight: 'socket-board-right',
    boardNose: 'socket-board-nose',
    boardTail: 'socket-board-tail',
  };
  for (const name of Object.values(sockets)) {
    const socket = new THREE.Object3D();
    socket.name = name;
    visual.add(socket);
  }
  const jointNames = Object.fromEntries(Object.entries(nodes).map(([id, node]) => [id, node.name]));
  const restPose = Object.fromEntries(Object.entries(nodes).map(([id, node]) => [id, {
    position: node.position.toArray(),
    quaternion: node.quaternion.toArray(),
    scale: node.scale.toArray(),
  }]));
  const controls = Object.fromEntries(Object.values(PLAYER_DEFORMATION_CONTROLS).map((id) => [id, {
    defaultValue: 1,
    min: 0.55,
    max: 1.75,
  }]));
  visual.userData.sculptRuntime = {
    schemaVersion: 2,
    kind: 'procedural-character',
    rigId: 'player-procedural-v1',
    rigName: 'Procedural Rider',
    coordinateSystem: { handedness: 'right', up: 'Y', localForward: '+Z', units: 'rig-units' },
    joints: jointNames,
    sockets,
    restPose,
    controls,
    mirrorPairs: [
      ['hipLeft', 'hipRight'],
      ['kneeLeft', 'kneeRight'],
      ['ankleLeft', 'ankleRight'],
      ['shoulderLeft', 'shoulderRight'],
      ['elbowLeft', 'elbowRight'],
      ['wristLeft', 'wristRight'],
    ],
    deformations: [{
      controlId: PLAYER_DEFORMATION_CONTROLS.legUpperLeft,
      jointId: 'hipLeft',
      downstreamJointIds: ['kneeLeft'],
      lengthAxis: [0, -1, 0],
      min: 0.55,
      max: 1.75,
      volume: 'preserve-cross-section-area',
    }],
  };

  const scalarValues = new Map();
  const binding = RigBinding.fromSculptRuntime(visual, {
    scalarTarget: { set: (id, value) => scalarValues.set(id, value) },
  });
  assert.equal(binding.definition.id, 'player-procedural-v1');
  assert.equal(binding.getJoint('hips'), hips);
  assert.equal(binding.getSocket('footLeft')?.name, 'socket-foot-left');
  assert.equal(binding.definition.joints.find((joint) => joint.id === 'hipLeft').mirrorId, 'hipRight');
  assert.equal(binding.definition.joints.find((joint) => joint.id === 'hipLeft').stretch.controlId,
    PLAYER_DEFORMATION_CONTROLS.legUpperLeft);

  // Rig v2: a conventional pelvis-rooted humanoid can retain legacy clip IDs
  // as aliases while carrying bind and canonical T-pose locals for retargeting.
  const conventionalVisual = new THREE.Group();
  conventionalVisual.name = 'conventional-visual';
  const conventionalNodes = {};
  const addConventionalJoint = (id, parent, offset = [0, 0, 0]) => {
    const node = new THREE.Group();
    node.name = `node-${id}`;
    node.position.fromArray(offset);
    parent.add(node);
    conventionalNodes[id] = node;
    return node;
  };
  const motionRoot = addConventionalJoint('motionRoot', conventionalVisual);
  const pelvis = addConventionalJoint('pelvis', motionRoot, [0, 0.7, 0]);
  const conventionalSpine = addConventionalJoint('spine', pelvis, [0, 0.18, 0]);
  const chest = addConventionalJoint('chest', conventionalSpine, [0, 0.24, 0]);
  const neck = addConventionalJoint('neck', chest, [0, 0.2, 0]);
  addConventionalJoint('head', neck, [0, 0.14, 0]);
  for (const side of ['Left', 'Right']) {
    const sign = side === 'Left' ? 1 : -1;
    const clavicle = addConventionalJoint(`clavicle${side}`, chest, [sign * 0.12, 0.12, 0]);
    const upperArm = addConventionalJoint(`upperArm${side}`, clavicle, [sign * 0.12, 0, 0]);
    const lowerArm = addConventionalJoint(`lowerArm${side}`, upperArm, [sign * 0.34, 0, 0]);
    addConventionalJoint(`hand${side}`, lowerArm, [sign * 0.28, 0, 0]);
    const upperLeg = addConventionalJoint(`upperLeg${side}`, pelvis, [sign * 0.14, -0.08, 0]);
    const lowerLeg = addConventionalJoint(`lowerLeg${side}`, upperLeg, [0, -0.34, 0]);
    const foot = addConventionalJoint(`foot${side}`, lowerLeg, [0, -0.31, 0]);
    addConventionalJoint(`toes${side}`, foot, [0, -0.03, 0.16]);
  }
  const conventionalJointNames = Object.fromEntries(
    Object.entries(conventionalNodes).map(([id, node]) => [id, node.name]),
  );
  const conventionalRest = Object.fromEntries(
    Object.entries(conventionalNodes).map(([id, node]) => [id, {
      position: node.position.toArray(),
      quaternion: node.quaternion.toArray(),
      scale: node.scale.toArray(),
    }]),
  );
  const semanticMap = {
    root: 'motionRoot', hips: 'pelvis', spine: 'spine', chest: 'chest', neck: 'neck', head: 'head',
    clavicleLeft: 'clavicleLeft', upperArmLeft: 'upperArmLeft', lowerArmLeft: 'lowerArmLeft',
    handLeft: 'handLeft', upperLegLeft: 'upperLegLeft', lowerLegLeft: 'lowerLegLeft',
    footLeft: 'footLeft', toesLeft: 'toesLeft',
    clavicleRight: 'clavicleRight', upperArmRight: 'upperArmRight', lowerArmRight: 'lowerArmRight',
    handRight: 'handRight', upperLegRight: 'upperLegRight', lowerLegRight: 'lowerLegRight',
    footRight: 'footRight', toesRight: 'toesRight',
  };
  const legacyAliases = {
    motionRoot: ['root'], pelvis: ['hips'], chest: ['torsoRoot'],
    upperArmLeft: ['shoulderLeft'], lowerArmLeft: ['elbowLeft'], handLeft: ['wristLeft'],
    upperLegLeft: ['hipLeft'], lowerLegLeft: ['kneeLeft'], footLeft: ['ankleLeft'],
    toesLeft: ['toeLeft'],
    upperArmRight: ['shoulderRight'], lowerArmRight: ['elbowRight'], handRight: ['wristRight'],
    upperLegRight: ['hipRight'], lowerLegRight: ['kneeRight'], footRight: ['ankleRight'],
    toesRight: ['toeRight'],
  };
  const tPose = structuredClone(conventionalRest);
  tPose.upperArmLeft.quaternion = [0, 0, Math.sin(Math.PI / 8), Math.cos(Math.PI / 8)];
  tPose.upperArmRight.quaternion = [0, 0, -Math.sin(Math.PI / 8), Math.cos(Math.PI / 8)];
  conventionalVisual.userData.sculptRuntime = {
    schemaVersion: 3,
    kind: 'procedural-character',
    rigId: 'conventional-player-v2',
    rigName: 'Conventional Player',
    coordinateSystem: { handedness: 'right', up: 'Y', localForward: '+Z', units: 'rig-units' },
    joints: conventionalJointNames,
    restPose: conventionalRest,
    controls,
    mirrorPairs: [
      ['shoulderLeft', 'shoulderRight'],
      ['hipLeft', 'hipRight'],
    ],
    deformations: [{
      controlId: PLAYER_DEFORMATION_CONTROLS.legUpperLeft,
      jointId: 'hipLeft',
      downstreamJointIds: ['kneeLeft'],
      lengthAxis: [0, -1, 0],
      min: 0.55,
      max: 1.75,
      volume: 'preserve-cross-section-area',
    }],
    humanoid: {
      roles: Object.fromEntries(Object.entries(semanticMap).map(([role, id]) => [id, role])),
      types: Object.fromEntries(Object.keys(conventionalNodes).map((id) => [id, 'transform'])),
      aliases: legacyAliases,
      bindPose: conventionalRest,
      canonicalTPose: tPose,
      semanticMap,
    },
  };
  const conventionalBinding = RigBinding.fromSculptRuntime(conventionalVisual);
  const conventionalRig = conventionalBinding.definition;
  assert.equal(conventionalRig.version, RIG_SCHEMA_VERSION);
  assert.equal(conventionalRig.rootJointId, 'motionRoot');
  assert.equal(conventionalRig.humanoid.hips, 'pelvis');
  assert.equal(conventionalRig.joints.find((joint) => joint.id === 'spine').parentId, 'pelvis');
  assert.equal(conventionalRig.joints.find((joint) => joint.id === 'chest').parentId, 'spine');
  assert.equal(conventionalRig.joints.find((joint) => joint.id === 'neck').parentId, 'chest');
  assert.equal(conventionalRig.joints.find((joint) => joint.id === 'clavicleLeft').parentId, 'chest');
  assert.equal(conventionalRig.joints.find((joint) => joint.id === 'toesRight').parentId, 'footRight');
  assert.equal(conventionalRig.joints.find((joint) => joint.id === 'upperArmLeft').type, 'transform');
  assert.deepEqual(conventionalRig.joints.find((joint) => joint.id === 'upperArmLeft').aliases, ['shoulderLeft']);
  near(conventionalRig.joints.find((joint) => joint.id === 'upperArmLeft').retarget.quaternion[2],
    Math.sin(Math.PI / 8));
  assert.equal(parseRigDefinition(conventionalRig).version, RIG_SCHEMA_VERSION);
  const brokenConventionalRig = structuredClone(conventionalRig);
  brokenConventionalRig.joints.find((joint) => joint.id === 'toesLeft').parentId = 'pelvis';
  const brokenHierarchy = validateRigDefinition(brokenConventionalRig);
  assert.equal(brokenHierarchy.valid, false);
  assert.ok(brokenHierarchy.issues.some((entry) => entry.code === 'hierarchy.humanoid'));

  const upperLegLeftRest = conventionalNodes.upperLegLeft.position.clone();
  conventionalNodes.toesLeft.scale.setScalar(4);
  conventionalBinding.applyPose({ joints: { hipLeft: { position: [0.1, 0.02, 0] } }, scalars: {} }, { strict: true });
  near(conventionalNodes.upperLegLeft.position.x, upperLegLeftRest.x + 0.1);
  near(conventionalNodes.toesLeft.scale.x, 1);
  assert.equal(conventionalBinding.getJoint('shoulderLeft'), conventionalNodes.upperArmLeft);
  assert.equal(conventionalRig.joints.find((joint) => joint.id === 'upperLegLeft').stretch.controlId,
    PLAYER_DEFORMATION_CONTROLS.legUpperLeft);
  assert.deepEqual(conventionalRig.joints.find((joint) => joint.id === 'upperLegLeft').stretch.childIds,
    ['lowerLegLeft']);
  const conventionalMirror = createRigMirrorMaps(conventionalRig);
  assert.equal(conventionalMirror.joints.get('shoulderLeft'), 'upperArmRight');
  assert.equal(conventionalMirror.joints.get('hips'), 'hips');

  const conventionalStarter = createPlayerStarterAnimationSuite(conventionalRig);
  const conventionalValidation = validateAnimationSuite(conventionalStarter);
  assert.equal(conventionalValidation.valid, true,
    conventionalValidation.issues.map((entry) => `${entry.path}: ${entry.message}`).join('\n'));
  const migratedConventionalStarter = parseAnimationSuite(conventionalStarter);
  assert.ok(migratedConventionalStarter.clips.some((clip) =>
    clip.tracks.some((track) => track.kind !== 'scalar' && track.target === 'upperArmLeft')));
  assert.ok(!migratedConventionalStarter.clips.some((clip) =>
    clip.tracks.some((track) => track.kind !== 'scalar' && track.target === 'shoulderLeft')));
  assert.ok(migratedConventionalStarter.clips.some((clip) =>
    clip.tracks.some((track) => track.kind !== 'scalar' && track.target === 'chest')));
  const conventionalRoundTrip = stringifyAnimationSuite(migratedConventionalStarter);
  const roundTrippedConventional = parseAnimationSuite(conventionalRoundTrip);
  assert.deepEqual(roundTrippedConventional.rigs[0].humanoid, migratedConventionalStarter.rigs[0].humanoid);
  assert.deepEqual(roundTrippedConventional.rigs[0].joints.find((joint) => joint.id === 'upperArmLeft').aliases,
    ['shoulderLeft']);
  near(roundTrippedConventional.rigs[0].joints.find((joint) => joint.id === 'upperArmLeft').retarget.quaternion[2],
    Math.sin(Math.PI / 8));
  assert.deepEqual(
    roundTrippedConventional.clips.flatMap((clip) => clip.tracks.map((track) => [track.id, track.target])),
    migratedConventionalStarter.clips.flatMap((clip) => clip.tracks.map((track) => [track.id, track.target])),
  );

  const starterClips = createPlayerStarterClips();
  assert.equal(PLAYER_STARTER_CATALOG_VERSION, 51);
  // (51 shortened the pit scramble)
  // (50 added the pit fall one-shot)
  // (46 retimed and reauthored both board climbs)
  // (45 added going up a ledge with the board: the board clamber and the board ledge grab)
  // (44 added the clamber onto a box on foot)
  // (43 gave the rail vault its time: a saved copy at its first length is replaced)
  // (42 added the vault over a rail on foot)
  // (41 rebuilt the sticky walk: strain, pop and splat, and a loop with no join)
  // (40 added the ice glide and the sticky walk, and made the ice walk a sliding stride)
  assert.equal(starterClips.length, 52);
  assert.ok(starterClips.some(clip=>clip.id==='player.pit-fall'));
  assert.ok(starterClips.some(clip=>clip.id==='player.launch-slam'));
  for (const id of ['player.rail-vault', 'player.box-clamber', 'player.board-clamber', 'player.board-ledge-grab']) assert.ok(starterClips.some((clip) => clip.id === id), `missing starter clip ${id}`);
  for (const id of ['player.ice-glide', 'player.sticky-walk']) assert.ok(starterClips.some((clip) => clip.id === id), `missing starter clip ${id}`);
  // (39 added the three vert run-up one-shots: docs/VERT_RUN_UP.md)
  for (const id of ['player.vert-climb', 'player.vert-leap', 'player.vert-miss']) assert.ok(starterClips.some((clip) => clip.id === id), `missing starter clip ${id}`);
  for (const id of [
    'player.idle', PLAYER_WALK_CLIP_ID, 'player.run', 'player.jump', 'player.double-jump', 'player.fall', 'player.land', 'player.crouch',
    'player.crawl', 'player.slide', 'player.skate', 'player.grind', 'player.grab', 'player.hang',
    'player.climb', 'player.rope', 'player.rope-climb', 'player.rope-release',
    'player.rope-release-charged', 'player.slam', 'player.bail', 'player.spin',
  ]) assert.ok(starterClips.some((clip) => clip.id === id), `missing starter clip ${id}`);
  const suite = createPlayerStarterAnimationSuite(binding.definition);
  const validation = validateAnimationSuite(suite);
  assert.equal(validation.valid, true, validation.issues.map((entry) => `${entry.path}: ${entry.message}`).join('\n'));
  const parsedSuite = parseAnimationSuite(suite);
  assert.equal(parsedSuite.activeClipId, 'player.idle');
  assert.equal(parsedSuite.metadata.playerStarterCatalogVersion, PLAYER_STARTER_CATALOG_VERSION);
  const priorSuite = { ...parsedSuite, clips: parsedSuite.clips.filter(c => c.id !== 'player.pit-fall'),
    metadata: { ...parsedSuite.metadata, playerStarterCatalogVersion: 49 } };
  const withPitFall = reconcilePlayerStarterAnimationSuite(priorSuite, binding.definition);
  assert.equal(findClip(withPitFall, 'player.pit-fall').metadata.elasticityProfile, 'pit-fall');
  assert.equal(findClip(withPitFall, 'player.death'), findClip(priorSuite, 'player.death'),
    'adding the pit clip replaced the saved ordinary death');
  const shortened = findClip(withPitFall, 'player.pit-fall');
  assert.equal(shortened.duration, 1.13);
  const at50 = { ...priorSuite, metadata: { ...priorSuite.metadata, playerStarterCatalogVersion: 50 } };
  assert.ok(!findClip(reconcilePlayerStarterAnimationSuite(at50, binding.definition), shortened.id),
    'shortening the scramble resurrected a deleted pit fall');
  const edited = { ...shortened, duration: 1.5, name: 'My pit fall' };
  assert.equal(findClip(reconcilePlayerStarterAnimationSuite({ ...at50, clips: [...at50.clips, edited] },
    binding.definition), shortened.id), edited, 'replaced an edited pit fall');

  const jump = findClip(parsedSuite, 'player.jump');
  const fall = findClip(parsedSuite, 'player.fall');
  const land = findClip(parsedSuite, 'player.land');
  // Retained Unity drafts still support their original contact adaptation.
  // The current Quaternius starters are exercised in test-quaternius-crouch.
  const [crouch, crawl] = animation.createLegacyUnityLowPoseClips(binding.definition);
  const idle = findClip(parsedSuite, 'player.idle');
  const walk = findClip(parsedSuite, PLAYER_WALK_CLIP_ID);
  const run = findClip(parsedSuite, 'player.run');
  const doubleJump = findClip(parsedSuite, 'player.double-jump');
  const ropeHang = findClip(parsedSuite, UNITY_ROPE_CLIP_IDS.hang);
  const ropeClimb = findClip(parsedSuite, UNITY_ROPE_CLIP_IDS.climb);
  const ropeRelease = findClip(parsedSuite, UNITY_ROPE_CLIP_IDS.release);
  const ropeReleaseCharged = findClip(parsedSuite, UNITY_ROPE_CLIP_IDS.chargedRelease);
  const slam = findClip(parsedSuite, 'player.slam');
  assert.ok(jump && doubleJump && fall && land && crouch && crawl && idle && walk && run &&
    ropeHang && ropeClimb && ropeRelease && ropeReleaseCharged && slam);
  assert.equal(findClip(parsedSuite, 'player.pace-stop'), undefined,
    'retired Pace Stop remained in a fresh starter suite');
  assert.equal(jump.playbackSpeed, 1);
  assert.equal(jump.duration, 1);
  assert.equal(jump.metadata.progressSource, 'gameplay-actionProgress');
  assert.equal(jump.proceduralOrder, 'keyed-then-procedural');
  assert.ok(jump.tracks.filter((track) => track.kind === 'scalar').length >= 9);
  const deformationControlIds = Object.values(PLAYER_DEFORMATION_CONTROLS);
  const jumpRollDrivers = jump.proceduralDrivers.filter((driver) =>
    driver.source === FORWARD_ROLL_TUCK_INPUT);
  assert.equal(jumpRollDrivers.length, deformationControlIds.length);
  assert.ok(jumpRollDrivers.every((driver) =>
    driver.type === 'response' &&
    driver.blend === 'multiply' &&
    driver.bias === 1 &&
    driver.amplitude === FORWARD_ROLL_SQUASH_MULTIPLIER - 1 &&
    driver.curve === 'smootherstep'));
  const maximumStretchMarker = jump.markers.find((marker) =>
    marker.name === 'Maximum rising stretch');
  assert.ok(maximumStretchMarker);
  assert.ok(maximumStretchMarker.time >= 0.08 && maximumStretchMarker.time <= 0.15);
  const jumpRelease = sampleClip(jump, 0);
  const jumpMaximumStretch = sampleClip(jump, maximumStretchMarker.time);
  const jumpApex = sampleClip(jump, 1);
  assert.ok(jumpRelease.scalars[PLAYER_DEFORMATION_CONTROLS.torso] >= 1.2,
    'jump release did not inherit a long stretched silhouette from the charged crouch');
  assert.ok(jumpMaximumStretch.scalars[PLAYER_DEFORMATION_CONTROLS.torso] >
    jumpRelease.scalars[PLAYER_DEFORMATION_CONTROLS.torso]);
  assert.ok(jumpMaximumStretch.scalars[PLAYER_DEFORMATION_CONTROLS.legLowerLeft] >= 1.6,
    'rising lower legs did not reach the very long takeoff stretch');
  assert.ok(deformationControlIds.every((id) => jumpMaximumStretch.scalars[id] > 1.3),
    'the rising jump did not stretch every independently deformable limb section');
  assert.ok(deformationControlIds.every((id) => jumpApex.scalars[id] < 0.9),
    'the apex did not squash the body and limbs together');

  const rollMotion = (tuck) => ({
    normalizedSpeed: 1,
    gaitPhase: 0,
    verticalVelocity: 0,
    grounded: false,
    actionProgress: 0.5,
    inputs: { [FORWARD_ROLL_TUCK_INPUT]: tuck },
  });
  const untuckedJump = sampleComposedClip(jump, 0.5, rollMotion(0));
  const fullyCurledJump = sampleComposedClip(jump, 0.5, rollMotion(1));
  const keyedJumpMiddle = sampleClip(jump, 0.5);
  for (const id of deformationControlIds) {
    near(untuckedJump.scalars[id], keyedJumpMiddle.scalars[id], 1e-6);
    assert.ok(fullyCurledJump.scalars[id] <= 0.55,
      `${id} did not reach the rig minimum at full forward-roll curl`);
    near(binding.definition.controls.find((control) => control.id === id)?.min, 0.55);
  }
  const fullBall = sampleForwardRollPresentation(0.525, 1);
  near(fullBall.progress, 0.475);
  near(fullBall.rotationPhase, 0.5);
  near(fullBall.tuck, 1);

  assert.equal(fall.duration, 1);
  assert.equal(fall.loop.mode, 'once');
  assert.equal(fall.loop.seamless, false);
  assert.equal(fall.metadata.progressSource, 'gameplay-actionProgress');
  assert.equal(fall.proceduralOrder, 'keyed-then-procedural');
  assert.equal(fall.proceduralDrivers.filter((driver) =>
    driver.source === FORWARD_ROLL_TUCK_INPUT).length, deformationControlIds.length);
  const fallStart = sampleClip(fall, 0);
  const neutralFall = sampleClip(fall, 0.38);
  for (const id of deformationControlIds) {
    near(fallStart.scalars[id], jumpApex.scalars[id], 1e-6);
    near(neutralFall.scalars[id], 1, 1e-6);
  }
  for (const target of [
    'root', 'spine', 'hipLeft', 'kneeLeft', 'hipRight', 'kneeRight',
    'shoulderLeft', 'shoulderRight',
  ]) {
    assert.deepEqual(fallStart.joints[target], jumpApex.joints[target],
      `Jump apex and Fall entry differ on ${target}`);
  }
  const fullyCurledFall = sampleComposedClip(fall, 0, rollMotion(1));
  assert.ok(deformationControlIds.every((id) => fullyCurledFall.scalars[id] <= 0.55),
    'Fall did not preserve maximum curl across the apex route switch');

  assert.equal(land.metadata.progressSource, undefined,
    'landing is a short playback transient, not a gameplay phase-scrubbed state');
  const landImpact = sampleClip(land, 0.075);
  const landRebound = sampleClip(land, 0.18);
  const landSecondaryCushion = sampleClip(land, 0.34);
  const landNeutral = sampleClip(land, 0.45);
  near(landImpact.scalars[PLAYER_DEFORMATION_CONTROLS.torso], 0.72);
  assert.ok(deformationControlIds.every((id) => landImpact.scalars[id] < 0.9),
    'landing impact did not cushion every deformable limb section');
  assert.ok(deformationControlIds.every((id) => landRebound.scalars[id] > 1),
    'landing did not rebound beyond neutral after impact');
  assert.ok(landImpact.joints.root.position[1] < -0.1,
    'landing impact lost its grounded compression drop');
  assert.ok(landRebound.joints.root.position[1] > 0.04,
    'landing transition lost its gentle rebound above the run baseline');
  assert.equal(
    land.metadata.continuedRunTransition.contactPolicy,
    'phase-matched moving run feet; no gameplay or world-space foot lock',
  );
  for (const id of deformationControlIds) {
    near(landSecondaryCushion.scalars[id], 0.98, 1e-6);
    near(landNeutral.scalars[id], 1, 1e-6);
  }

  near(crouch.duration, UNITY_CROUCH_IDLE_DURATION);
  near(crawl.duration, UNITY_CRAWL_DURATION);
  assert.equal(crouch.name, 'Crouch Idle — Unity PunkyFox');
  assert.equal(crawl.name, 'Crawl — Unity PunkyFox');
  assert.equal(crouch.loop.mode, 'loop');
  assert.equal(crawl.loop.mode, 'loop');
  assert.equal(crouch.loop.seamless, true);
  assert.equal(crawl.loop.seamless, true);
  assert.equal(crouch.tracks.length, 23);
  assert.equal(crawl.tracks.length, 27);
  assert.equal(crouch.tracks.filter((track) => track.kind === 'position').length, 1);
  assert.equal(crawl.tracks.filter((track) => track.kind === 'position').length, 1);
  assert.equal(crouch.tracks.some((track) => track.kind === 'scalar'), false);
  assert.equal(crawl.tracks.filter((track) => track.kind === 'scalar').length, 4);
  for (const clip of [crouch, crawl]) {
    for (const track of clip.tracks) {
      assert.deepEqual(track.keys.at(-1).value, track.keys[0].value,
        `${clip.id} loop is not seam-closed on ${track.target}`);
    }
  }
  assert.equal(crouch.metadata.sourceAnimation.sourceAssetSha256,
    UNITY_CROUCH_CRAWL_ANIMATION_SOURCE.clips.crouchIdle.sourceAssetSha256);
  assert.equal(crawl.metadata.sourceAnimation.sourceAssetSha256,
    UNITY_CROUCH_CRAWL_ANIMATION_SOURCE.clips.crawl.sourceAssetSha256);
  near(crouch.metadata.floorLift, UNITY_CROUCH_CRAWL_TIMING.floorLift);
  near(crawl.metadata.floorLift, UNITY_CROUCH_CRAWL_TIMING.floorLift);
  assert.match(crouch.metadata.sourceAnimation.rootYawPolicy, /gameplay visualYaw/);
  const crouchHipsRotationTrack = crouch.tracks.find((track) =>
    track.kind === 'quaternion' && track.target === 'hips');
  const crouchHipsEulers = crouchHipsRotationTrack.keys.map((key) =>
    new THREE.Euler().setFromQuaternion(
      new THREE.Quaternion().fromArray(key.value),
      'YXZ',
    ));
  assert.ok(crouchHipsEulers.every((euler) => Math.abs(euler.y) < 1e-5),
    'Unity Crouch still overrides gameplay cardinal/diagonal facing with hips yaw');
  assert.ok(crouchHipsEulers.some((euler) => Math.abs(euler.x) > 0.25),
    'crouch yaw cleanup accidentally removed the authored pelvis pitch');
  const crawlHipsRotationTrack = crawl.tracks.find((track) =>
    track.kind === 'quaternion' && track.target === 'hips');
  assert.ok(crawlHipsRotationTrack.keys.some((key) =>
    Math.abs(new THREE.Euler().setFromQuaternion(
      new THREE.Quaternion().fromArray(key.value),
      'YXZ',
    ).y) > 0.05), 'crouch yaw cleanup leaked into Crawl');
  const crouchHipsTrack = crouch.tracks.find((track) =>
    track.kind === 'position' && track.target === 'hips');
  const crawlHipsTrack = crawl.tracks.find((track) =>
    track.kind === 'position' && track.target === 'hips');
  assert.ok(crouchHipsTrack.keys[0].value[1] < -0.3,
    'Unity crouch lost its authored low hips translation');
  assert.ok(crawlHipsTrack.keys.every((key) => key.value.every(Number.isFinite)),
    'Unity crawl hips translation contains a non-finite sample');
  assert.equal(crawl.metadata.sourceAnimation.productionSourceWindow.start, 3.65);
  assert.equal(crawl.metadata.sourceAnimation.productionSourceWindow.end, 4.5166667);
  assert.equal(crawl.metadata.sourceAnimation.sourceFrameCount, 61);
  assert.ok(crawl.metadata.sourceAnimation.rawLoopPoseGapDegreesRms > 10,
    'crawl fixture no longer proves why raw endpoint copying was insufficient');
  assert.ok(
    crawl.metadata.sourceAnimation.closedLoopVelocityGapDegreesPerFrameRms < 0.001,
    'crawl angular velocity is discontinuous across the rebuilt seam',
  );
  assert.ok(crawl.metadata.sourceAnimation.closedLoopHipsVelocityGap < 1e-6,
    'crawl hips velocity is discontinuous across the rebuilt seam');
  const crawlFramePose = (frame) => sampleClip(crawl, frame / 60);
  const crawlPose0 = crawlFramePose(0);
  const crawlPose1 = crawlFramePose(1);
  const crawlPose29 = crawlFramePose(29);
  const crawlPose30 = crawlFramePose(30);
  const crawlPose31 = crawlFramePose(31);
  const crawlPose59 = crawlFramePose(59);
  const crawlJointIds = Object.keys(crawlPose0.joints).filter((jointId) =>
    crawlPose0.joints[jointId].quaternion);
  const quaternionStepGapDegreesRms = (before, seam, after) => {
    let squared = 0;
    for (const jointId of crawlJointIds) {
      const qBefore = new THREE.Quaternion().fromArray(before.joints[jointId].quaternion);
      const qSeam = new THREE.Quaternion().fromArray(seam.joints[jointId].quaternion);
      const qAfter = new THREE.Quaternion().fromArray(after.joints[jointId].quaternion);
      const incoming = qBefore.clone().invert().multiply(qSeam).normalize();
      const outgoing = qSeam.clone().invert().multiply(qAfter).normalize();
      squared += incoming.angleTo(outgoing) ** 2;
    }
    return THREE.MathUtils.radToDeg(
      Math.sqrt(squared / Math.max(1, crawlJointIds.length)),
    );
  };
  assert.ok(
    quaternionStepGapDegreesRms(crawlPose59, crawlPose0, crawlPose1) < 0.1,
    'reduced/catalog Crawl reintroduced angular hitching at the outer seam',
  );
  assert.ok(
    quaternionStepGapDegreesRms(crawlPose29, crawlPose30, crawlPose31) < 0.001,
    'reduced/catalog Crawl reintroduced angular hitching at the mirrored handoff',
  );
  const hipsStepIntoSeam = new THREE.Vector3()
    .fromArray(crawlPose0.joints.hips.position)
    .sub(new THREE.Vector3().fromArray(crawlPose59.joints.hips.position));
  const hipsStepOutOfSeam = new THREE.Vector3()
    .fromArray(crawlPose1.joints.hips.position)
    .sub(new THREE.Vector3().fromArray(crawlPose0.joints.hips.position));
  assert.ok(hipsStepIntoSeam.distanceTo(hipsStepOutOfSeam) < 1e-5,
    'reduced/catalog Crawl reintroduced hips hitching at the outer seam');
  assert.equal(crawl.metadata.contactAdaptation,
    'runtime-and-studio palm-down ground socket IK');
  assert.equal(crawl.contacts.some((entry) => entry.mode === 'grip'), false,
    'crawl hand contacts still use rope-style grip semantics');
  assert.equal(crawl.contacts.filter((entry) => entry.effector === 'gripLeft').length, 2,
    'wrapped left-hand plant was not represented on both sides of the seam');
  const crawlStart = sampleClip(crawl, 0);
  const crawlHalf = sampleClip(crawl, crawl.duration * 0.5);
  assert.ok(Math.abs(new THREE.Quaternion().fromArray(crawlStart.joints.shoulderLeft.quaternion)
    .dot(new THREE.Quaternion().fromArray(crawlHalf.joints.shoulderLeft.quaternion))) < 0.995,
  'Unity crawl lost its alternating four-point gait');
  assert.ok(idle.proceduralDrivers.every(driver=>driver.id.includes(':elasticity:')&&driver.target.kind==='scalar'), 'Idle may gain independent length elasticity, not duplicated root breathing');
  assert.equal(idle.metadata.sourceAnimation.sourceClip, 'Idle_Loop');
  assert.ok(run.proceduralDrivers.every(driver=>driver.id.includes(':elasticity:')&&driver.target.kind==='scalar'),
    'Jog_Fwd keeps its joint cadence; only independent length elasticity is added');

  assert.equal(doubleJump.name, 'Double Jump — Second Pop and Tuck');
  assert.equal(doubleJump.duration, 1);
  assert.equal(doubleJump.tracks.length, 24);
  assert.equal(doubleJump.tracks.filter((track) => track.kind === 'scalar').length, 9);
  assert.equal(doubleJump.metadata.progressSource, 'gameplay-actionProgress');
  assert.equal(doubleJump.metadata.poseIntent,
    'second pop reuses trailing arms and broad asymmetric tuck; arms lift during descent');
  assert.equal(doubleJump.proceduralDrivers.some((driver) =>
    driver.source === FORWARD_ROLL_TUCK_INPUT), false);
  const secondReach = sampleClip(doubleJump, 0.12);
  const doubleRoot = new THREE.Quaternion().fromArray(secondReach.joints.root.quaternion);
  near(Math.abs(doubleRoot.dot(new THREE.Quaternion())), 1);
  const leftHipQuaternion = new THREE.Quaternion().fromArray(secondReach.joints.hipLeft.quaternion);
  const rightHipQuaternion = new THREE.Quaternion().fromArray(secondReach.joints.hipRight.quaternion);
  const leftKneeDirection = new THREE.Vector3(0, -1, 0).applyQuaternion(leftHipQuaternion);
  const rightKneeDirection = new THREE.Vector3(0, -1, 0).applyQuaternion(rightHipQuaternion);
  assert.ok(leftKneeDirection.x > .08 && leftKneeDirection.x < .25,
    'left double-jump thigh should reach down with modest clearance');
  assert.ok(rightKneeDirection.x < -.08 && rightKneeDirection.x > -.25,
    'right double-jump thigh should reach down with modest clearance');
  assert.ok(secondReach.joints.kneeLeft && secondReach.joints.kneeRight);

  near(ropeHang.duration, UNITY_ROPE_HANG_DURATION);
  assert.equal(ropeHang.loop.mode, 'loop');
  assert.equal(ropeHang.loop.seamless, true);
  assert.equal(ropeHang.tracks.length, 22);
  assert.ok(ropeHang.tracks.every((track) => track.kind === 'quaternion'));
  for (const track of ropeHang.tracks) {
    assert.deepEqual(track.keys.at(-1).value, track.keys[0].value,
      `Unity rope hang loop is not seam-closed on ${track.target}`);
  }
  assert.equal(ropeHang.contacts.filter((entry) => entry.mode === 'grip').length, 2);
  assert.equal(ropeHang.metadata.sourceAnimation.sourceAssetSha256,
    UNITY_ROPE_ANIMATION_SOURCE.clips.hang.sourceAssetSha256);

  near(ropeClimb.duration, UNITY_ROPE_CLIMB_DURATION);
  assert.equal(ropeClimb.loop.mode, 'loop');
  assert.equal(ropeClimb.metadata.progressSource, 'gameplay-actionProgress');
  assert.equal(ropeClimb.metadata.playbackDirectionSource,
    UNITY_ROPE_INPUTS.climbDirection);
  assert.equal(ropeClimb.tracks.length, 22);
  const climbQuarter = sampleClip(ropeClimb, ropeClimb.duration * 0.25);
  const climbThreeQuarter = sampleClip(ropeClimb, ropeClimb.duration * 0.75);
  const climbLeftQuarter = new THREE.Quaternion().fromArray(
    climbQuarter.joints.shoulderLeft.quaternion,
  );
  const climbLeftThreeQuarter = new THREE.Quaternion().fromArray(
    climbThreeQuarter.joints.shoulderLeft.quaternion,
  );
  assert.ok(Math.abs(climbLeftQuarter.dot(climbLeftThreeQuarter)) < 0.995,
    'Unity rope climb did not retain its alternating hand-over-hand motion');

  near(ropeRelease.duration, UNITY_ROPE_RELEASE_SWING_DURATION);
  near(ropeReleaseCharged.duration, UNITY_ROPE_RELEASE_BACKFLIP_DURATION);
  assert.equal(ropeRelease.loop.mode, 'once');
  assert.equal(ropeRelease.metadata.progressSource, 'gameplay-actionProgress');
  assert.deepEqual(ropeRelease.metadata.variantBlend, {
    clipId: UNITY_ROPE_CLIP_IDS.chargedRelease,
    source: UNITY_ROPE_INPUTS.releaseCharge,
  });
  assert.equal(ropeReleaseCharged.metadata.variantFor, UNITY_ROPE_CLIP_IDS.release);
  assert.ok(ropeRelease.tracks.filter(track=>!track.id.includes(':elasticity:')).every((track) => track.kind === 'quaternion'));
  assert.ok(ropeReleaseCharged.tracks.filter(track=>!track.id.includes(':elasticity:')).every((track) => track.kind === 'quaternion'));
  const swingReleaseMid = sampleClip(ropeRelease, ropeRelease.duration * 0.5);
  const backflipReleaseMid = sampleClip(
    ropeReleaseCharged,
    ropeReleaseCharged.duration * 0.5,
  );
  assert.ok(Math.abs(new THREE.Quaternion()
    .fromArray(swingReleaseMid.joints.hips.quaternion)
    .dot(new THREE.Quaternion().fromArray(backflipReleaseMid.joints.hips.quaternion))) < 0.9,
    'charged Unity rope release lost its distinct backflip rotation');

  assert.equal(slam.name, 'Body Slam — Unity Pose');
  assert.equal(slam.duration, UNITY_SLAM_POSE_TIMING.duration);
  assert.equal(slam.tracks.filter(track=>!track.id.includes(':elasticity:')).length, 8);
  assert.equal(slam.metadata.progressSource, 'gameplay-actionProgress');
  assert.equal(slam.proceduralDrivers.some((driver) =>
    driver.source === FORWARD_ROLL_TUCK_INPUT), false);
  assert.deepEqual(slam.metadata.sourceAnimation, UNITY_SLAM_POSE_SOURCE);
  const assertEulerPose = (pose, target, degrees, label) => {
    assert.ok(pose.joints[target], `${label} did not target ${target}`);
    const actual = new THREE.Quaternion().fromArray(pose.joints[target].quaternion);
    const expected = new THREE.Quaternion().setFromEuler(new THREE.Euler(
      THREE.MathUtils.degToRad(degrees[0]),
      THREE.MathUtils.degToRad(degrees[1]),
      THREE.MathUtils.degToRad(degrees[2]),
      'XYZ',
    ));
    near(Math.abs(actual.dot(expected)), 1, 1e-6);
  };
  const slamAnticipation = sampleClip(slam, 0);
  const slamFall = sampleClip(slam, UNITY_SLAM_POSE_TIMING.fallPoseReached);
  assertEulerPose(
    slamAnticipation,
    'shoulderLeft',
    UNITY_SLAM_ANTICIPATION_POSE_DEGREES.shoulderLeft,
    'Unity slam anticipation',
  );
  assertEulerPose(
    slamAnticipation,
    'shoulderRight',
    UNITY_SLAM_ANTICIPATION_POSE_DEGREES.shoulderRight,
    'Unity slam anticipation',
  );
  assertEulerPose(
    slamAnticipation,
    'hipLeft',
    [UNITY_SLAM_ANTICIPATION_POSE_DEGREES.hipLeft, 0, 0],
    'Unity slam anticipation',
  );
  assertEulerPose(
    slamAnticipation,
    'kneeRight',
    [UNITY_SLAM_ANTICIPATION_POSE_DEGREES.kneeRight, 0, 0],
    'Unity slam anticipation',
  );
  assertEulerPose(
    slamFall,
    'shoulderLeft',
    UNITY_SLAM_FALL_POSE_DEGREES.shoulderLeft,
    'Unity slam fall',
  );
  assertEulerPose(
    slamFall,
    'hipRight',
    [UNITY_SLAM_FALL_POSE_DEGREES.hipRight, 0, 0],
    'Unity slam fall',
  );
  assertEulerPose(slamFall, 'elbowLeft', [0, 0, 0], 'Unity slam fall');

  // Gentle analogue locomotion uses the Walk_Loop shipped on the same
  // Quaternius UAL1 rig as Jog_Fwd, then blends continuously into that run.
  assert.equal(PLAYER_WALK_CLIP_ID, 'player.walk');
  assert.equal(LOCOMOTION_WALK_BLEND_INPUT, 'locomotionWalkBlend');
  assert.equal(walk.name, 'Walk — Quaternius Walk_Loop');
  near(walk.duration, QUATERNIUS_WALK_DURATION);
  near(walk.duration, 1.3333334);
  assert.equal(walk.rootMotion.mode, 'in-place');
  assert.equal(walk.loop.mode, 'loop');
  assert.equal(walk.loop.seamless, true);
  assert.equal(walk.tracks.length, 23);
  assert.equal(walk.tracks.filter((track) => track.kind === 'position').length, 1);
  assert.equal(walk.tracks.filter((track) => track.kind === 'quaternion').length, 22);
  assert.deepEqual(walk.tracks.filter((track) => track.kind === 'scalar'), [],
    'Walk_Loop should not invent deformation tracks absent from the source');
  assert.equal(walk.metadata.sourceAnimation.sourceClip, 'Walk_Loop');
  assert.equal(walk.metadata.sourceAnimation.sourceFile, 'UAL1_Standard.glb');
  assert.equal(walk.metadata.sourceAnimation.sourceSha256,
    '69591853d817488edaa8fd9bf8fc1d821eaeaf789f8627b3cd23b41c4ed67997');
  assert.equal(walk.metadata.sourceAnimation.sourceSha256,
    QUATERNIUS_WALK_SOURCE.sourceSha256);
  assert.equal(walk.metadata.sourceAnimation.sampleRate, 30);
  assert.equal(walk.metadata.sourceAnimation.sourceFrameCount, 41);
  assert.ok(walk.tags.includes('imported-keyframes'));
  assert.ok(walk.tracks.every((track) => track.keys.length === 41));
  assert.ok(walk.tracks.every((track) =>
    track.keys.every((key) => key.interpolation === 'linear')));
  for (const track of walk.tracks) {
    assert.deepEqual(track.keys.at(-1).value, track.keys[0].value,
      `${track.target} did not close the Quaternius Walk_Loop`);
  }
  const walkProvenance = JSON.parse(await readFile(new URL(
    '../public/animations/quaternius-walk/provenance.json',
    import.meta.url,
  ), 'utf8'));
  assert.equal(walkProvenance.asset.id, walk.id);
  assert.equal(walkProvenance.source.sourceClip,
    walk.metadata.sourceAnimation.sourceClip);
  assert.equal(walkProvenance.source.sourceFileSha256,
    walk.metadata.sourceAnimation.sourceSha256);
  assert.equal(walkProvenance.source.sourceFrameCount, 41);
  assert.equal(walkProvenance.conversion.transformSpace, walk.transformSpace);
  assert.equal(walkProvenance.conversion.rootMotion, walk.rootMotion.mode);
  assert.equal(locomotionWalkBlendWeight(0), 1);
  assert.equal(locomotionWalkBlendWeight(1 / 3), 1);
  near(locomotionWalkBlendWeight(2 / 3), 0.5);
  assert.equal(locomotionWalkBlendWeight(1), 0);
  assert.deepEqual(run.metadata.variantBlend, {
    clipId: walk.id,
    source: LOCOMOTION_WALK_BLEND_INPUT,
  });

  // Run is the native 30 FPS Quaternius Jog_Fwd loop, converted to ordinary
  // semantic keyframe tracks so every source sample remains editable.
  assert.equal(run.name, 'Run — Quaternius Jog_Fwd');
  near(run.duration, 28 / 30, 1e-6);
  assert.equal(run.rootMotion.mode, 'in-place');
  assert.equal(run.loop.mode, 'loop');
  assert.equal(run.loop.seamless, true);
  assert.equal(run.metadata.sourceAnimation.sourceClip, 'Jog_Fwd_Loop');
  assert.equal(run.metadata.sourceAnimation.sourceSha256,
    '69591853d817488edaa8fd9bf8fc1d821eaeaf789f8627b3cd23b41c4ed67997');
  assert.equal(run.metadata.sourceAnimation.sourceSha256,
    walk.metadata.sourceAnimation.sourceSha256,
    'Walk and Jog did not come from the same UAL1 source rig');
  assert.equal(run.metadata.sourceAnimation.sampleRate, 30);
  assert.equal(run.metadata.sourceAnimation.sourceFrameCount, 29);
  assert.ok(run.tags.includes('imported-keyframes'));
  const jogProvenance = JSON.parse(await readFile(new URL(
    '../public/animations/quaternius-jog-fwd/provenance.json',
    import.meta.url,
  ), 'utf8'));
  assert.equal(jogProvenance.asset.id, run.id);
  assert.equal(jogProvenance.source.sourceClip, run.metadata.sourceAnimation.sourceClip);
  assert.equal(jogProvenance.source.sourceFileSha256,
    run.metadata.sourceAnimation.sourceSha256);
  assert.equal(jogProvenance.conversion.transformSpace, run.transformSpace);
  assert.equal(jogProvenance.conversion.rootMotion, run.rootMotion.mode);
  const runRootTrack = run.tracks.find((track) => track.kind === 'position' && track.target === 'root');
  const runRotationTracks = run.tracks.filter((track) => track.kind === 'quaternion');
  assert.ok(runRootTrack);
  assert.equal(runRootTrack.keys.length, 29);
  assert.equal(runRotationTracks.length, 22);
  assert.ok(runRotationTracks.every((track) => track.keys.length === 29));
  assert.ok(run.tracks.every((track) => track.keys.every((key) => key.interpolation === 'linear')));
  for (const track of [runRootTrack, ...runRotationTracks]) {
    assert.deepEqual(track.keys.at(-1).value, track.keys[0].value,
      `${track.target} did not close the Jog_Fwd loop`);
  }
  assert.ok(Math.min(...runRootTrack.keys.map((key) => key.value[1])) < -0.2,
    'source pelvis compression was not retained on the visual root');
  assert.ok(Math.max(...runRootTrack.keys.map((key) => key.value[1])) > 0.02,
    'source flight/rebound height was not retained on the visual root');
  assert.deepEqual(run.tracks.filter((track) => track.kind === 'scalar'), [],
    'Jog_Fwd should not invent squash/stretch controls absent from the source');
  for (const track of runRotationTracks) {
    for (const key of track.keys) near(Math.hypot(...key.value), 1, 2e-6);
  }
  assert.deepEqual(run.contacts.map(({ effector }) => effector), ['footLeft', 'footRight']);
  near(run.markers[0].time, 0.067, 1e-6);
  near(run.markers[1].time, 0.533, 1e-6);

  // No raw source positions survive outside the cyclic pelvis/root channel;
  // the procedural character keeps its Character Lab-authored proportions.
  const runScalarTracks = run.tracks.filter((track) => track.kind === 'scalar');
  assert.deepEqual(runScalarTracks, []);
  assert.ok(run.tracks.some((track) => track.kind === 'quaternion' && track.target === 'neck'));
  assert.ok(run.tracks.some((track) => track.kind === 'quaternion' && track.target === 'head'));

  // Catalog upgrades append only clips introduced after the saved revision.
  // Same-ID authored work wins, while a current revision makes deletion an
  // intentional, persistent choice.
  const customizedIdle = { ...idle, name: 'My Hand-Tuned Idle' };
  const versionOneSuite = {
    ...parsedSuite,
    clips: parsedSuite.clips
      .filter((clip) =>
        clip.id !== PLAYER_WALK_CLIP_ID &&
        clip.id !== 'player.run')
      .map((clip) => clip.id === customizedIdle.id ? customizedIdle : clip),
    metadata: { ...parsedSuite.metadata, playerStarterCatalogVersion: 1 },
  };
  const upgradedCatalog = reconcilePlayerStarterAnimationSuite(versionOneSuite, binding.definition);
  assert.equal(upgradedCatalog.metadata.playerStarterCatalogVersion, PLAYER_STARTER_CATALOG_VERSION);
  assert.equal(upgradedCatalog.clips.length, versionOneSuite.clips.length + 1);
  assert.equal(findClip(upgradedCatalog, 'player.idle'), customizedIdle,
    'reconciliation replaced a customized same-ID clip');
  assert.equal(findClip(upgradedCatalog, PLAYER_WALK_CLIP_ID).metadata.sourceAnimation.sourceClip,
    'Walk_Loop', 'Quaternius Walk was not appended');
  assert.equal(findClip(upgradedCatalog, 'player.pace-stop'), undefined,
    'retired Pace Stop was appended');
  assert.equal(findClip(upgradedCatalog, 'player.run'), undefined,
    'a clip from an already-seen revision was resurrected');

  // The board climb clock follows normalized markers. Preserve authored
  // copies and removals when refreshing the two v45 source takes.
  const lowClimb = findClip(parsedSuite, 'player.board-clamber');
  const highClimb = findClip(parsedSuite, 'player.board-ledge-grab');
  assert.ok(lowClimb.duration > .8 && highClimb.duration > 1.2);
  assert.ok(highClimb.markers.some(m => m.name === 'hang'));
  for (const c of [lowClimb, highClimb]) assert.ok(c.markers.some(m => m.name === 'float'));
  const savedClimbs = reconcilePlayerStarterAnimationSuite({ ...parsedSuite,
    clips: parsedSuite.clips.filter(c => c.id !== lowClimb.id).map(c => c.id === highClimb.id
      ? { ...c, name: 'My high catch', duration: .68 } : c),
    metadata: { ...parsedSuite.metadata, playerStarterCatalogVersion: 45 } }, binding.definition);
  assert.equal(findClip(savedClimbs, lowClimb.id), undefined);
  assert.equal(findClip(savedClimbs, highClimb.id).name, 'My high catch');

  // Catalog v43 gave the rail vault its time. Its clock is gameplay's, so a saved copy at its first
  // length is replaced whether or not it was touched; one at the new length is left as it is.
  const railVault = findClip(parsedSuite, 'player.rail-vault');
  assert.ok(railVault.duration > 0.85, `the rail vault has a move's time (${railVault.duration} s)`);
  const savedAt42 = (clip) => ({ ...parsedSuite,
    clips: parsedSuite.clips.map((other) => other.id === railVault.id ? clip : other),
    metadata: { ...parsedSuite.metadata, playerStarterCatalogVersion: 42 } });
  const retimed = reconcilePlayerStarterAnimationSuite(savedAt42({ ...railVault, duration: 0.36, name: 'Rail Vault (first)' }), binding.definition);
  assert.equal(findClip(retimed, 'player.rail-vault').duration, railVault.duration, 'a saved first-length rail vault was kept');
  assert.equal(retimed.metadata.playerStarterCatalogVersion, PLAYER_STARTER_CATALOG_VERSION);
  const kept = reconcilePlayerStarterAnimationSuite(savedAt42({ ...railVault, name: 'Rail Vault (mine)' }), binding.definition);
  assert.equal(findClip(kept, 'player.rail-vault').name, 'Rail Vault (mine)', 'a rail vault at the new length was replaced');

  // Catalog v4 makes Jog_Fwd authoritative at `player.run`. The untouched v2
  // starter is replaced directly; a locally edited old Run is retained under
  // a backup ID so local data cannot hide the requested source animation.
  const legacyRunFixture = JSON.parse(gunzipSync(Buffer.from(
    (await readFile(
      new URL('./fixtures/player-run-catalog-v2.json.gz.b64', import.meta.url),
      'utf8',
    )).replace(/\s/g, ''),
    'base64',
  )).toString('utf8'));
  const legacyRunSuite = {
    ...parsedSuite,
    clips: parsedSuite.clips.map((clip) =>
      clip.id === 'player.run' ? legacyRunFixture : clip),
    metadata: { ...parsedSuite.metadata, playerStarterCatalogVersion: 2 },
  };
  const normalizedLegacyRunSuite = parseAnimationSuite(legacyRunSuite);
  const importedRunUpgrade = reconcilePlayerStarterAnimationSuite(
    normalizedLegacyRunSuite,
    binding.definition,
  );
  assert.equal(findClip(importedRunUpgrade, 'player.run').name, 'Run — Quaternius Jog_Fwd');
  assert.equal(
    findClip(importedRunUpgrade, 'player.run').metadata.sourceAnimation.sourceClip,
    'Jog_Fwd_Loop',
  );
  assert.equal(findClip(importedRunUpgrade, 'player.run.pre-jog-local'), undefined,
    'untouched source starter did not need a local backup');
  const customizedLegacyRun = structuredClone(findClip(normalizedLegacyRunSuite, 'player.run'));
  customizedLegacyRun.tracks[0].keys[1].value[1] += 0.001;
  const customizedRunSuite = {
    ...normalizedLegacyRunSuite,
    clips: normalizedLegacyRunSuite.clips.map((clip) =>
      clip.id === 'player.run' ? customizedLegacyRun : clip),
    metadata: { ...normalizedLegacyRunSuite.metadata, playerStarterCatalogVersion: 3 },
  };
  const replacedCustomizedRun = reconcilePlayerStarterAnimationSuite(
    customizedRunSuite,
    binding.definition,
  );
  assert.equal(findClip(replacedCustomizedRun, 'player.run').name, 'Run — Quaternius Jog_Fwd');
  const localRunBackup = findClip(replacedCustomizedRun, 'player.run.pre-jog-local');
  assert.ok(localRunBackup, 'browser-customized pre-Jog Run was not backed up');
  assert.equal(localRunBackup.tracks[0].keys[1].value[1],
    customizedLegacyRun.tracks[0].keys[1].value[1]);
  assert.ok(localRunBackup.tags.includes('local-backup'));

  // Once a draft already contains Jog_Fwd, ordinary browser edits to that
  // imported clip remain authoritative through the catalog-v4 bump.
  const customizedJogRun = structuredClone(run);
  customizedJogRun.name = 'My Tuned Jog_Fwd';
  customizedJogRun.tracks[0].keys[1].value[1] += 0.002;
  const versionThreeJogSuite = {
    ...parsedSuite,
    clips: parsedSuite.clips.map((clip) =>
      clip.id === 'player.run' ? customizedJogRun : clip),
    metadata: { ...parsedSuite.metadata, playerStarterCatalogVersion: 3 },
  };
  const preservedJogRun = reconcilePlayerStarterAnimationSuite(
    versionThreeJogSuite,
    binding.definition,
  );
  assert.equal(findClip(preservedJogRun, 'player.run'), customizedJogRun,
    'catalog reconciliation replaced an already-imported Jog_Fwd edit');
  assert.equal(findClip(preservedJogRun, 'player.run.pre-jog-local'), undefined);

  // Catalog v5 replaces only the untouched Slam identity placeholder. A user
  // who already authored any slam channel keeps that browser-owned work.
  const slamPlaceholder = {
    ...structuredClone(slam),
    name: 'Slam — Starter Placeholder',
    tracks: [],
    proceduralDrivers: [],
    markers: [],
    tags: ['player', 'starter-placeholder'],
    metadata: {
      starterQuality: 'identity-placeholder',
      note: 'Rest-pose slot ready for browser keyframing.',
    },
  };
  const versionFourPlaceholderSuite = {
    ...parsedSuite,
    clips: parsedSuite.clips.map((clip) =>
      clip.id === 'player.slam' ? slamPlaceholder : clip),
    metadata: { ...parsedSuite.metadata, playerStarterCatalogVersion: 4 },
  };
  const upgradedUnitySlam = reconcilePlayerStarterAnimationSuite(
    versionFourPlaceholderSuite,
    binding.definition,
  );
  assert.equal(findClip(upgradedUnitySlam, 'player.slam').name, 'Body Slam — Unity Pose');
  assert.equal(findClip(upgradedUnitySlam, 'player.slam').tracks.filter(track=>!track.id.includes(':elasticity:')).length, 8);
  const editedSlamPlaceholder = {
    ...slamPlaceholder,
    name: 'My Authored Slam',
    tracks: [structuredClone(slam.tracks.find(track=>track.kind==='quaternion'))],
  };
  const preservedEditedSlam = reconcilePlayerStarterAnimationSuite({
    ...versionFourPlaceholderSuite,
    clips: versionFourPlaceholderSuite.clips.map((clip) =>
      clip.id === 'player.slam' ? editedSlamPlaceholder : clip),
  }, binding.definition);
  const preservedSlam=findClip(preservedEditedSlam, 'player.slam');
  assert.equal(preservedSlam.name,editedSlamPlaceholder.name);
  assert.deepEqual(preservedSlam.tracks.filter(track=>!track.id.includes(':elasticity:')),editedSlamPlaceholder.tracks,
    'catalog v5 replaced an edited local slam pose instead of adding elasticity');

  const versionFiveWithoutDoubleJump = {
    ...parsedSuite,
    clips: parsedSuite.clips.filter((clip) => clip.id !== 'player.double-jump'),
    metadata: { ...parsedSuite.metadata, playerStarterCatalogVersion: 5 },
  };
  const upgradedDoubleJump = reconcilePlayerStarterAnimationSuite(
    versionFiveWithoutDoubleJump,
    binding.definition,
  );
  assert.equal(findClip(upgradedDoubleJump, 'player.double-jump').name,
    'Double Jump — Second Pop and Tuck');

  // The airborne catalog upgrade replaces the exact shipped v6 clips so
  // an untouched browser draft cannot mask the phase-locked stretch arc. A
  // hand-edited same-ID clip remains browser-owned and therefore time-based.
  const legacyAirborneFixtures = JSON.parse(await readFile(new URL(
    './fixtures/player-airborne-catalog-v6.json',
    import.meta.url,
  ), 'utf8'));
  assert.deepEqual(legacyAirborneFixtures.map((clip) => clip.id), [
    'player.jump', 'player.double-jump', 'player.fall', 'player.land',
  ]);
  const legacyAirborneById = new Map(legacyAirborneFixtures.map((clip) => [clip.id, clip]));
  const versionSixAirborneSuite = {
    ...parsedSuite,
    clips: parsedSuite.clips.map((clip) => legacyAirborneById.get(clip.id) ?? clip),
    metadata: { ...parsedSuite.metadata, playerStarterCatalogVersion: 6 },
  };
  const upgradedAirborne = reconcilePlayerStarterAnimationSuite(
    versionSixAirborneSuite,
    binding.definition,
  );
  const upgradedAirborneJump = findClip(upgradedAirborne, 'player.jump');
  const upgradedAirborneDoubleJump = findClip(upgradedAirborne, 'player.double-jump');
  const upgradedAirborneFall = findClip(upgradedAirborne, 'player.fall');
  const upgradedAirborneLand = findClip(upgradedAirborne, 'player.land');
  assert.equal(upgradedAirborneJump.name, 'Jump — Trail, Gather, Float');
  assert.equal(upgradedAirborneJump.metadata.progressSource, 'gameplay-actionProgress');
  assert.equal(upgradedAirborneDoubleJump.duration, 1);
  assert.equal(upgradedAirborneDoubleJump.metadata.progressSource, 'gameplay-actionProgress');
  assert.equal(upgradedAirborneFall.metadata.progressSource, 'gameplay-actionProgress');
  assert.equal(upgradedAirborneFall.loop.mode, 'once');
  near(sampleClip(upgradedAirborneLand, 0.34)
    .scalars[PLAYER_DEFORMATION_CONTROLS.torso], 0.98);

  const normalizedVersionSixAirborne = parseAnimationSuite(versionSixAirborneSuite);
  const upgradedNormalizedAirborne = reconcilePlayerStarterAnimationSuite(
    normalizedVersionSixAirborne,
    binding.definition,
  );
  assert.equal(findClip(upgradedNormalizedAirborne, 'player.jump').metadata.progressSource,
    'gameplay-actionProgress', 'normalized saved Jump did not receive the current catalog');
  assert.equal(findClip(upgradedNormalizedAirborne, 'player.double-jump').metadata.progressSource,
    'gameplay-actionProgress', 'normalized saved Double Jump did not receive the current catalog');
  assert.equal(findClip(upgradedNormalizedAirborne, 'player.fall').metadata.progressSource,
    'gameplay-actionProgress', 'normalized saved Fall did not receive the current catalog');
  near(sampleClip(findClip(upgradedNormalizedAirborne, 'player.land'), 0.34)
    .scalars[PLAYER_DEFORMATION_CONTROLS.torso], 0.98);

  const editedLegacyJump = structuredClone(legacyAirborneById.get('player.jump'));
  editedLegacyJump.tracks[0].keys[0].value[1] += 0.001;
  const versionSixEditedJumpSuite = {
    ...versionSixAirborneSuite,
    clips: versionSixAirborneSuite.clips.map((clip) =>
      clip.id === 'player.jump' ? editedLegacyJump : clip),
  };
  const preservedEditedAirborne = reconcilePlayerStarterAnimationSuite(
    versionSixEditedJumpSuite,
    binding.definition,
  );
  const preservedEditedJump = findClip(preservedEditedAirborne, 'player.jump');
  assert.equal(preservedEditedJump.name, 'Jump — Independent Stretch Starter');
  assert.equal(preservedEditedJump.metadata.progressSource, undefined,
    'an edited v6 jump must not silently opt into gameplay phase scrubbing');
  near(preservedEditedJump.tracks[0].keys[0].value[1],
    editedLegacyJump.tracks[0].keys[0].value[1]);
  assert.equal(findClip(preservedEditedAirborne, 'player.fall').metadata.progressSource,
    'gameplay-actionProgress', 'an edited Jump prevented independent Fall migration');
  near(sampleClip(findClip(preservedEditedAirborne, 'player.land'), 0.34)
    .scalars[PLAYER_DEFORMATION_CONTROLS.torso], 0.98);

  const catalogV8ForwardRollFixtures = JSON.parse(await readFile(new URL(
    './fixtures/player-forward-roll-catalog-v8.json',
    import.meta.url,
  ), 'utf8'));
  assert.deepEqual(catalogV8ForwardRollFixtures.map((clip) => clip.id), [
    'player.jump', 'player.fall',
  ]);
  const catalogV8ForwardRollById = new Map(
    catalogV8ForwardRollFixtures.map((clip) => [clip.id, clip]),
  );
  const versionEightForwardRollSuite = {
    ...parsedSuite,
    clips: parsedSuite.clips.map((clip) =>
      catalogV8ForwardRollById.get(clip.id) ?? clip),
    metadata: { ...parsedSuite.metadata, playerStarterCatalogVersion: 8 },
  };
  const upgradedForwardRollSuite = reconcilePlayerStarterAnimationSuite(
    versionEightForwardRollSuite,
    binding.definition,
  );
  const normalizedForwardRollSuite = reconcilePlayerStarterAnimationSuite(
    parseAnimationSuite(versionEightForwardRollSuite),
    binding.definition,
  );
  for (const candidate of [upgradedForwardRollSuite, normalizedForwardRollSuite]) {
    for (const clipId of ['player.jump', 'player.fall']) {
      const clip = findClip(candidate, clipId);
      assert.equal(clip.proceduralOrder, 'keyed-then-procedural');
      assert.equal(clip.proceduralDrivers.filter((driver) =>
        driver.source === FORWARD_ROLL_TUCK_INPUT).length, 9);
    }
  }
  const editedV8Jump = structuredClone(catalogV8ForwardRollById.get('player.jump'));
  editedV8Jump.tracks[0].keys[0].value[1] += 0.001;
  const preservedEditedV8Jump = reconcilePlayerStarterAnimationSuite({
    ...versionEightForwardRollSuite,
    clips: versionEightForwardRollSuite.clips.map((clip) =>
      clip.id === 'player.jump' ? editedV8Jump : clip),
  }, binding.definition);
  const augmentedEditedV8Jump = findClip(preservedEditedV8Jump, 'player.jump');
  near(augmentedEditedV8Jump.tracks[0].keys[0].value[1],
    editedV8Jump.tracks[0].keys[0].value[1]);
  assert.equal(augmentedEditedV8Jump.name, editedV8Jump.name,
    'a hand-edited catalog-v8 Jump was replaced instead of augmented');
  assert.equal(augmentedEditedV8Jump.proceduralDrivers.filter((driver) =>
    driver.source === FORWARD_ROLL_TUCK_INPUT).length, 9,
    'a hand-edited catalog-v8 Jump did not receive the non-destructive curl layer');

  const legacyRopePlaceholder = {
    ...structuredClone(ropeHang),
    name: 'Rope — Starter Placeholder',
    duration: 1.2,
    range: { start: 0, end: 1.2 },
    tracks: [],
    proceduralDrivers: [],
    markers: [],
    contacts: [],
    events: [],
    tags: ['player', 'starter-placeholder'],
    metadata: {
      starterQuality: 'identity-placeholder',
      note: 'Rest-pose slot ready for browser keyframing.',
    },
  };
  const versionNineRopeSuite = {
    ...parsedSuite,
    clips: parsedSuite.clips
      .filter((clip) => ![
        UNITY_ROPE_CLIP_IDS.climb,
        UNITY_ROPE_CLIP_IDS.release,
        UNITY_ROPE_CLIP_IDS.chargedRelease,
      ].includes(clip.id))
      .map((clip) => clip.id === UNITY_ROPE_CLIP_IDS.hang
        ? legacyRopePlaceholder
        : clip),
    metadata: { ...parsedSuite.metadata, playerStarterCatalogVersion: 9 },
  };
  const upgradedUnityRope = reconcilePlayerStarterAnimationSuite(
    versionNineRopeSuite,
    binding.definition,
  );
  assert.equal(findClip(upgradedUnityRope, UNITY_ROPE_CLIP_IDS.hang).name,
    'Rope Hang — Unity PunkyFox');
  for (const clipId of Object.values(UNITY_ROPE_CLIP_IDS)) {
    assert.ok(findClip(upgradedUnityRope, clipId), `catalog v10 omitted ${clipId}`);
  }
  const editedRopePlaceholder = {
    ...structuredClone(legacyRopePlaceholder),
    name: 'My Rope Pose',
    tracks: [structuredClone(ropeHang.tracks[0])],
  };
  const preservedEditedRope = reconcilePlayerStarterAnimationSuite({
    ...versionNineRopeSuite,
    clips: versionNineRopeSuite.clips.map((clip) =>
      clip.id === UNITY_ROPE_CLIP_IDS.hang ? editedRopePlaceholder : clip),
  }, binding.definition);
  assert.equal(findClip(preservedEditedRope, UNITY_ROPE_CLIP_IDS.hang).name,
    'My Rope Pose', 'an edited Rope placeholder was overwritten');
  const deletedRopeSuite = reconcilePlayerStarterAnimationSuite({
    ...versionNineRopeSuite,
    clips: versionNineRopeSuite.clips.filter((clip) =>
      clip.id !== UNITY_ROPE_CLIP_IDS.hang),
  }, binding.definition);
  assert.equal(findClip(deletedRopeSuite, UNITY_ROPE_CLIP_IDS.hang), undefined,
    'catalog v10 resurrected a deliberately deleted Rope slot');

  const catalogV10LowPoseFixtures = JSON.parse(await readFile(new URL(
    './fixtures/player-crouch-crawl-catalog-v10.json',
    import.meta.url,
  ), 'utf8'));
  assert.deepEqual(catalogV10LowPoseFixtures.map((clip) => clip.id), [
    UNITY_CROUCH_CRAWL_CLIP_IDS.crouch,
    UNITY_CROUCH_CRAWL_CLIP_IDS.crawl,
  ]);
  const catalogV10LowPoseById = new Map(
    catalogV10LowPoseFixtures.map((clip) => [clip.id, clip]),
  );
  const versionTenLowPoseSuite = {
    ...parsedSuite,
    clips: parsedSuite.clips.map((clip) =>
      catalogV10LowPoseById.get(clip.id) ?? clip),
    metadata: { ...parsedSuite.metadata, playerStarterCatalogVersion: 10 },
  };
  for (const candidate of [
    reconcilePlayerStarterAnimationSuite(versionTenLowPoseSuite, binding.definition),
    reconcilePlayerStarterAnimationSuite(
      parseAnimationSuite(versionTenLowPoseSuite),
      binding.definition,
    ),
  ]) {
    assert.equal(findClip(candidate, UNITY_CROUCH_CRAWL_CLIP_IDS.crouch).name,
      'Crouch Idle — Quaternius Crouch_Idle_Loop');
    assert.equal(findClip(candidate, UNITY_CROUCH_CRAWL_CLIP_IDS.crawl).name,
      'Crawl — Quaternius Crawl_Fwd_Loop');
  }
  const persistedRoundTripCrawl = structuredClone(
    catalogV10LowPoseById.get(UNITY_CROUCH_CRAWL_CLIP_IDS.crawl),
  );
  persistedRoundTripCrawl.tracks.sort((a, b) => a.id.localeCompare(b.id));
  persistedRoundTripCrawl.contacts.sort((a, b) =>
    a.start - b.start || a.end - b.end || a.id.localeCompare(b.id));
  const persistedQuaternion = persistedRoundTripCrawl.tracks.find((track) =>
    track.kind === 'quaternion');
  persistedQuaternion.keys[0].value[3] += Number.EPSILON;
  const upgradedPersistedRoundTrip = reconcilePlayerStarterAnimationSuite({
    ...parsedSuite,
    clips: parsedSuite.clips.map((clip) =>
      clip.id === UNITY_CROUCH_CRAWL_CLIP_IDS.crawl
        ? persistedRoundTripCrawl
        : clip),
    metadata: { ...parsedSuite.metadata, playerStarterCatalogVersion: 11 },
  }, binding.definition);
  assert.equal(findClip(upgradedPersistedRoundTrip,
    UNITY_CROUCH_CRAWL_CLIP_IDS.crawl).name, 'Crawl — Quaternius Crawl_Fwd_Loop',
  'catalog v12 did not migrate an untouched browser-round-tripped Crawl');
  const editedV10Crouch = structuredClone(
    catalogV10LowPoseById.get(UNITY_CROUCH_CRAWL_CLIP_IDS.crouch),
  );
  editedV10Crouch.tracks[0].keys[0].value[1] += 0.001;
  const preservedEditedCrouch = reconcilePlayerStarterAnimationSuite({
    ...versionTenLowPoseSuite,
    clips: versionTenLowPoseSuite.clips.map((clip) =>
      clip.id === UNITY_CROUCH_CRAWL_CLIP_IDS.crouch ? editedV10Crouch : clip),
  }, binding.definition);
  assert.ok(findClip(preservedEditedCrouch, 'player.crouch.pre-quaternius').name.startsWith('Crouch — Compression Starter'),
    'an edited v10 Crouch was not backed up');
  const deletedV10Crawl = reconcilePlayerStarterAnimationSuite({
    ...versionTenLowPoseSuite,
    clips: versionTenLowPoseSuite.clips.filter((clip) =>
      clip.id !== UNITY_CROUCH_CRAWL_CLIP_IDS.crawl),
  }, binding.definition);
  assert.equal(findClip(deletedV10Crawl, UNITY_CROUCH_CRAWL_CLIP_IDS.crawl), undefined,
    'catalog v13 resurrected a deliberately deleted Crawl slot');

  const deployedV12Crawl = JSON.parse(await readFile(new URL(
    './fixtures/player-unity-crawl-catalog-v12.json',
    import.meta.url,
  ), 'utf8'));
  assert.equal(deployedV12Crawl.id, UNITY_CROUCH_CRAWL_CLIP_IDS.crawl);
  near(deployedV12Crawl.duration, 52 / 60);
  const versionTwelveCrawlSuite = {
    ...parsedSuite,
    clips: parsedSuite.clips.map((clip) =>
      clip.id === UNITY_CROUCH_CRAWL_CLIP_IDS.crawl ? deployedV12Crawl : clip),
    metadata: { ...parsedSuite.metadata, playerStarterCatalogVersion: 12 },
  };
  for (const candidate of [
    reconcilePlayerStarterAnimationSuite(versionTwelveCrawlSuite, binding.definition),
    reconcilePlayerStarterAnimationSuite(
      parseAnimationSuite(versionTwelveCrawlSuite),
      binding.definition,
    ),
  ]) {
    const upgraded = findClip(candidate, UNITY_CROUCH_CRAWL_CLIP_IDS.crawl);
    near(upgraded.duration, 65 / 30,
      1e-6);
    assert.equal(upgraded.metadata.sourceAnimation.sourceClip, 'Crawl_Fwd_Loop');
  }
  const editedV12Crawl = structuredClone(deployedV12Crawl);
  editedV12Crawl.tracks[0].keys[0].value[0] += 0.001;
  const preservedEditedV12Crawl = reconcilePlayerStarterAnimationSuite({
    ...versionTwelveCrawlSuite,
    clips: versionTwelveCrawlSuite.clips.map((clip) =>
      clip.id === UNITY_CROUCH_CRAWL_CLIP_IDS.crawl ? editedV12Crawl : clip),
  }, binding.definition);
  near(
    findClip(preservedEditedV12Crawl, 'player.crawl.pre-quaternius').duration,
    52 / 60,
    1e-6,
  );
  const deletedV12Crawl = reconcilePlayerStarterAnimationSuite({
    ...versionTwelveCrawlSuite,
    clips: versionTwelveCrawlSuite.clips.filter((clip) =>
      clip.id !== UNITY_CROUCH_CRAWL_CLIP_IDS.crawl),
  }, binding.definition);
  assert.equal(findClip(deletedV12Crawl, UNITY_CROUCH_CRAWL_CLIP_IDS.crawl), undefined,
    'catalog v13 resurrected a deleted deployed Crawl');

  // Catalog v18 retires Pace Stop and replaces only the known-bad Unity
  // Walking Woman import. Unrelated browser-authored Walk clips remain owned
  // by the browser, and deleting Walk after seeing v18 remains intentional.
  const legacyUnityWalk = structuredClone(walk);
  legacyUnityWalk.name = 'Walk — Unity PunkyFox Walking Woman';
  legacyUnityWalk.metadata.sourceAnimation = {
    sourceName: 'Walking Woman',
    sourceAsset: 'Assets/Game/Art/Characters/PunkyFox/Generated/PunkyFox_Walk.anim',
  };
  const upgradedUnityWalk = reconcilePlayerStarterAnimationSuite({
    ...parsedSuite,
    clips: parsedSuite.clips.map((clip) =>
      clip.id === PLAYER_WALK_CLIP_ID ? legacyUnityWalk : clip),
    metadata: { ...parsedSuite.metadata, playerStarterCatalogVersion: 17 },
  }, binding.definition);
  assert.equal(findClip(upgradedUnityWalk, PLAYER_WALK_CLIP_ID).name,
    'Walk — Quaternius Walk_Loop');
  assert.equal(
    findClip(upgradedUnityWalk, PLAYER_WALK_CLIP_ID).metadata.sourceAnimation.sourceClip,
    'Walk_Loop',
    'catalog v18 did not replace the Unity Walking Woman walk',
  );

  const customWalk = structuredClone(walk);
  customWalk.name = 'My Hand-Keyed Walk';
  customWalk.metadata.sourceAnimation = { sourceClip: 'My_Custom_Walk' };
  const preservedCustomWalk = reconcilePlayerStarterAnimationSuite({
    ...parsedSuite,
    clips: parsedSuite.clips.map((clip) =>
      clip.id === PLAYER_WALK_CLIP_ID ? customWalk : clip),
    metadata: { ...parsedSuite.metadata, playerStarterCatalogVersion: 17 },
  }, binding.definition);
  assert.equal(findClip(preservedCustomWalk, PLAYER_WALK_CLIP_ID), customWalk,
    'catalog v18 replaced an unrelated custom Walk');

  const retiredPace = { ...structuredClone(idle), id: 'player.pace-stop' };
  const retiredPaceSuite = reconcilePlayerStarterAnimationSuite({
    ...parsedSuite,
    clips: [...parsedSuite.clips, retiredPace],
    activeClipId: retiredPace.id,
    metadata: { ...parsedSuite.metadata, playerStarterCatalogVersion: 17 },
  }, binding.definition);
  assert.equal(findClip(retiredPaceSuite, retiredPace.id), undefined,
    'catalog v18 retained the retired Pace Stop clip');
  assert.equal(retiredPaceSuite.activeClipId, 'player.idle',
    'catalog v18 did not repair an active retired Pace Stop to Idle');

  const deliberatelyDeletedWalk = {
    ...parsedSuite,
    clips: parsedSuite.clips.filter((clip) => clip.id !== PLAYER_WALK_CLIP_ID),
  };
  const refreshedCurrentCatalog = reconcilePlayerStarterAnimationSuite(
    deliberatelyDeletedWalk,
    binding.definition,
  );
  assert.equal(findClip(refreshedCurrentCatalog, PLAYER_WALK_CLIP_ID), undefined,
    'a current catalog resurrected a deliberately deleted Walk');
  assert.equal(refreshedCurrentCatalog.rigs.find((candidate) => candidate.id === binding.definition.id),
    binding.definition, 'reconciliation did not refresh the embedded live rig');
  const suiteMissingLiveRig = { ...deliberatelyDeletedWalk, rigs: [] };
  const appendedLiveRig = reconcilePlayerStarterAnimationSuite(suiteMissingLiveRig, binding.definition);
  assert.equal(appendedLiveRig.rigs.at(-1), binding.definition,
    'reconciliation did not append a missing live rig');

  // Applying the same pose twice must produce the same absolute scene state.
  const appliedPose = {
    joints: {
      hips: {
        position: [0.2, -0.1, 0.05],
        quaternion: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.4).toArray(),
        scale: [1.2, 0.8, 1.1],
      },
    },
    scalars: { [PLAYER_DEFORMATION_CONTROLS.torso]: 0.7 },
  };
  binding.applyPose(appliedPose);
  const once = {
    position: hips.position.clone(),
    quaternion: hips.quaternion.clone(),
    scale: hips.scale.clone(),
  };
  binding.applyPose(appliedPose);
  assert.ok(hips.position.equals(once.position));
  assert.ok(hips.quaternion.equals(once.quaternion));
  assert.ok(hips.scale.equals(once.scale));
  near(scalarValues.get(PLAYER_DEFORMATION_CONTROLS.torso), 0.7);
  const captured = binding.capturePose(['hips']);
  near(captured.joints.hips.position[0], 0.2);
  binding.resetPose();
  near(hips.position.y, 0.71);
  near(hips.scale.x, 1);

  const mirrored = mirrorPose({
    joints: { hipLeft: { position: [0.25, 0.1, -0.2], quaternion: [0.1, 0.2, 0.3, 0.9] } },
    scalars: {},
  }, binding.definition);
  assert.deepEqual(mirrored.joints.hipRight.position, [-0.25, 0.1, -0.2]);
  assert.deepEqual(mirrored.joints.hipRight.quaternion, [0.1, -0.2, -0.3, 0.9]);

  // q and -q represent the same rotation; interpolation must take the short hemisphere.
  const halfTurn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2).toArray();
  const quaternionSample = sampleQuaternionKeys([
    createQuaternionKeyframe(0, halfTurn, 'linear', 'q0'),
    createQuaternionKeyframe(1, halfTurn.map((value) => -value), 'linear', 'q1'),
  ], 0.5);
  near(Math.abs(quaternionSample.reduce((sum, value, index) => sum + value * halfTurn[index], 0)), 1);
  near(sampleScalarKeys([
    createScalarKeyframe(0, 0, 'cubic', 's0'),
    createScalarKeyframe(1, 1, 'cubic', 's1'),
  ], 0.5), 0.5);

  const speedClip = createAnimationClip({ id: 'speed', name: 'Speed', rigId: binding.definition.id, duration: 1, playbackSpeed: 2 });
  near(clipTimeAt(speedClip, 0.75), 0.5);
  speedClip.loop.mode = 'once';
  near(clipTimeAt(speedClip, 2), 1);
  speedClip.loop.mode = 'ping-pong';
  near(clipTimeAt(speedClip, 0.75), 0.5);

  const motion = {
    normalizedSpeed: 0.6,
    gaitPhase: 0.25,
    verticalVelocity: -2,
    grounded: true,
    actionProgress: 0.25,
    inputs: { lean: 0.5 },
  };
  const proceduralTarget = { kind: 'position', target: 'hips', component: 'y' };
  const sine = createProceduralDriver('oscillator', proceduralTarget, {
    id: 'driver-sine', source: 'gaitPhase', amplitude: 2, frequency: 1, phase: 0, bias: 1,
  });
  near(sampleProceduralDriverValue(sine, 99, motion).value, 3);
  const triangle = createProceduralDriver('oscillator', proceduralTarget, {
    id: 'driver-triangle', source: 'gaitPhase', waveform: 'triangle', frequency: 2,
  });
  near(sampleProceduralDriverValue(triangle, 0, motion).value, 1);
  const saw = createProceduralDriver('oscillator', proceduralTarget, {
    id: 'driver-saw', source: 'gaitPhase', waveform: 'saw', phase: 0.5,
  });
  near(sampleProceduralDriverValue(saw, 0, motion).value, 0.5);
  const pulse = createProceduralDriver('pulse', proceduralTarget, {
    id: 'driver-pulse', source: 'gaitPhase', dutyCycle: 0.5,
  });
  near(sampleProceduralDriverValue(pulse, 0, motion).value, 1);
  const envelope = createProceduralDriver('envelope', proceduralTarget, {
    id: 'driver-envelope', source: 'actionProgress', attack: 0.2, hold: 0.3, release: 0.5, loop: false,
  });
  near(sampleProceduralDriverValue(envelope, 0, motion).value, 1);
  const response = createProceduralDriver('response', proceduralTarget, {
    id: 'driver-response', source: 'lean', inputRange: [0, 1], responseCurve: 'smootherstep',
  });
  near(sampleProceduralDriverValue(response, 0, motion).value, 0.5);
  const noise = createProceduralDriver('noise', proceduralTarget, {
    id: 'driver-noise', source: 'time', seed: 417, frequency: 3.25,
  });
  const noiseBefore = sampleProceduralDriverValue(noise, 1.2345, motion).value;
  sampleProceduralDriverValue(noise, 88.5, motion);
  const noiseAfter = sampleProceduralDriverValue(noise, 1.2345, motion).value;
  assert.equal(noiseBefore, noiseAfter, 'noise sampling depended on evaluation history');

  const orderedDrivers = [
    createProceduralDriver('response', proceduralTarget, {
      id: 'driver-override', order: 0, blend: 'override', source: 'lean', inputRange: [0, 1], amplitude: 4,
    }),
    createProceduralDriver('response', proceduralTarget, {
      id: 'driver-multiply', order: 1, blend: 'multiply', source: 'grounded', inputRange: [0, 1], amplitude: 3,
    }),
    createProceduralDriver('response', proceduralTarget, {
      id: 'driver-add', order: 2, blend: 'additive', source: 'grounded', inputRange: [0, 1], amplitude: 1,
    }),
  ];
  const orderedPose = sampleProceduralDrivers(orderedDrivers, 0, motion);
  near(orderedPose.pose.joints.hips.position[1], 7);
  assert.deepEqual(orderedPose.operations.map((operation) => operation.driverId),
    ['driver-override', 'driver-multiply', 'driver-add']);

  const scalarDriver = createProceduralDriver('oscillator', {
    kind: 'scalar', target: PLAYER_DEFORMATION_CONTROLS.torso, baseValue: 1,
  }, {
    id: 'driver-scalar', source: 'gaitPhase', amplitude: 0.1,
  });
  near(sampleProceduralDrivers([scalarDriver], 0, motion).pose.scalars[PLAYER_DEFORMATION_CONTROLS.torso], 1.1);
  const rotationDriver = createProceduralDriver('response', {
    kind: 'quaternion', target: 'spine', axis: [0, 1, 0],
  }, {
    id: 'driver-rotation', source: 'grounded', inputRange: [0, 1], amplitude: 0.5,
  });
  const rotationPose = sampleProceduralDrivers([rotationDriver], 0, motion).pose.joints.spine.quaternion;
  near(rotationPose[1], Math.sin(0.25));
  near(rotationPose[3], Math.cos(0.25));

  let composedClip = createAnimationClip({ id: 'composed', name: 'Composed', rigId: binding.definition.id, duration: 1 });
  const composedTrack = createAnimationTrack('position', 'hips', 'composed-position');
  composedClip = upsertTrack(composedClip, composedTrack);
  composedClip = upsertKeyframe(composedClip, composedTrack.id,
    createVectorKeyframe(0, [0, 0.1, 0], 'linear', 'composed-key-0'));
  composedClip = upsertKeyframe(composedClip, composedTrack.id,
    createVectorKeyframe(1, [0, 0.1, 0], 'linear', 'composed-key-1'));
  composedClip.proceduralDrivers = [createProceduralDriver('oscillator', proceduralTarget, {
    id: 'composed-driver', blend: 'override', source: 'gaitPhase', amplitude: 0.2,
  })];
  near(sampleComposedClip(composedClip, 0.5, motion).joints.hips.position[1], 0.3);
  near(sampleComposedClip(composedClip, 0.5, motion, { order: 'keyed-then-procedural' }).joints.hips.position[1], 0.2);
  const proceduralSample = sampleProceduralDrivers(composedClip.proceduralDrivers, 0.5, motion);
  near(composeProceduralPose(sampleClip(composedClip, 0.5), proceduralSample).joints.hips.position[1], 0.3);

  const missingCustom = createProceduralDriver('custom', proceduralTarget, {
    id: 'driver-custom', evaluatorId: 'gait.custom', source: 'time', amplitude: 2,
  });
  const missingCustomSample = sampleProceduralDrivers([missingCustom], 0.2, motion);
  assert.equal(missingCustomSample.operations.length, 0);
  assert.equal(missingCustomSample.issues.length, 1);
  const customRegistry = { 'gait.custom': (_driver, context) => context.sourceValue + 0.25 };
  near(sampleProceduralDrivers([missingCustom], 0.25, motion, { evaluators: customRegistry })
    .pose.joints.hips.position[1], 1);
  const customClip = { ...composedClip, proceduralDrivers: [missingCustom] };
  assert.equal(validateProceduralEvaluators(customClip).valid, true);
  assert.equal(validateProceduralEvaluators(customClip).issues.length, 1);
  assert.equal(validateProceduralEvaluators(customClip, customRegistry).issues.length, 0);

  const mirroredClip = mirrorClip({ ...composedClip, proceduralDrivers: [
    createProceduralDriver('oscillator', { kind: 'position', target: 'hipLeft', component: 'x' }, {
      id: 'mirror-position', amplitude: 0.2, bias: 0.1, clamp: [-0.3, 0.4],
    }),
    createProceduralDriver('oscillator', { kind: 'quaternion', target: 'shoulderLeft', axis: [0, 1, 0] }, {
      id: 'mirror-rotation', amplitude: 0.3,
    }),
  ] }, binding.definition);
  const mirroredPositionDriver = mirroredClip.proceduralDrivers.find((driver) => driver.id === 'mirror-position');
  assert.equal(mirroredPositionDriver.target.target, 'hipRight');
  assert.equal(mirroredPositionDriver.amplitude, -0.2);
  assert.deepEqual(mirroredPositionDriver.clamp, [-0.4, 0.3]);
  const mirroredRotationDriver = mirroredClip.proceduralDrivers.find((driver) => driver.id === 'mirror-rotation');
  assert.deepEqual(mirroredRotationDriver.target.axis, [0, -1, 0]);

  const bakeSource = createAnimationClip({ id: 'bake-source', name: 'Bake Source', rigId: binding.definition.id, duration: 1 });
  bakeSource.proceduralDrivers = [createProceduralDriver('oscillator', proceduralTarget, {
    id: 'bake-oscillator', source: 'time', amplitude: 1, frequency: 1,
  })];
  const baked = bakeProceduralClip(bakeSource, { fps: 4 });
  assert.equal(baked.proceduralDrivers.length, 0);
  assert.equal(baked.tracks.length, 1);
  assert.equal(baked.tracks[0].keys.length, 5);
  near(sampleClip(baked, 0.25).joints.hips.position[1], 1);
  const secondBakeDriver = createProceduralDriver('oscillator', {
    kind: 'position', target: 'hips', component: 'x',
  }, { id: 'bake-retained', source: 'time', amplitude: 0.2 });
  const partialBake = bakeProceduralClip({
    ...bakeSource,
    proceduralDrivers: [...bakeSource.proceduralDrivers, secondBakeDriver],
  }, { fps: 4, driverIds: ['bake-oscillator'], id: 'partial-bake' });
  assert.deepEqual(partialBake.proceduralDrivers.map((driver) => driver.id), ['bake-retained']);
  assert.ok(partialBake.tracks.some((track) => track.kind === 'position' && track.target === 'hips'));
  const bakedValidation = validateAnimationSuite(createAnimationSuiteDocument({
    id: 'baked-suite', name: 'Baked Suite', rigs: [binding.definition], clips: [baked], activeClipId: baked.id,
  }));
  assert.equal(bakedValidation.valid, true, JSON.stringify(bakedValidation.issues));

  const invalidDriverClip = createAnimationClip({ id: 'invalid-driver', name: 'Invalid', rigId: binding.definition.id });
  invalidDriverClip.proceduralDrivers = [createProceduralDriver('oscillator', {
    kind: 'quaternion', target: 'spine', axis: [0, 0, 0],
  }, { id: 'invalid-axis' })];
  const invalidDriverResult = validateAnimationSuite(createAnimationSuiteDocument({
    id: 'invalid-suite', name: 'Invalid Suite', rigs: [binding.definition], clips: [invalidDriverClip],
  }));
  assert.equal(invalidDriverResult.valid, false);
  assert.ok(invalidDriverResult.issues.some((entry) => entry.code === 'axis.zero'));

  let editClip = createAnimationClip({ id: 'edit', name: 'Edit', rigId: binding.definition.id, duration: 1 });
  const position = createAnimationTrack('position', 'hips', 'edit-position');
  editClip = upsertTrack(editClip, position);
  editClip = upsertKeyframe(editClip, position.id, createVectorKeyframe(0.5, [1, 2, 3], 'linear', 'edit-key'));
  assert.equal(editClip.tracks[0].keys.length, 1);
  editClip = removeKeyframe(editClip, position.id, 'edit-key');
  assert.equal(editClip.tracks[0].keys.length, 0);
  let editedDocument = createAnimationSuiteDocument({ id: 'crud', name: 'CRUD', rigs: [binding.definition] });
  editedDocument = upsertClip(editedDocument, editClip);
  editedDocument = setActiveClip(editedDocument, editClip.id);
  assert.equal(findClip(editedDocument, editClip.id), editClip);
  editedDocument = removeClip(editedDocument, editClip.id);
  assert.equal(editedDocument.activeClipId, undefined);

  const legacy = migrateAnimationSuite({
    id: 'legacy',
    name: 'Legacy',
    rig: {
      id: 'legacy-rig',
      name: 'Legacy Rig',
      joints: [{ id: 'root', name: 'root-node', parentId: null, restLocal: {
        translation: [0, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1],
      } }],
      rootJointId: 'root',
    },
    animations: [{
      id: 'legacy-clip',
      name: 'Legacy Clip',
      duration: 1,
      speed: 1.25,
      loop: false,
      tracks: [{ id: 'legacy-track', channel: 'translation', jointId: 'root', keyframes: [
        { keyId: 'legacy-key', time: 0, value: [0, 0, 0], interpolation: 'hold' },
      ] }],
      drivers: [{
        id: 'legacy-driver',
        type: 'oscillator',
        target: { kind: 'position', target: 'root', component: 'x' },
        source: 'time',
        amplitude: 0.1,
      }],
    }],
    selectedClipId: 'legacy-clip',
  });
  const parsedLegacy = parseAnimationSuite(legacy);
  assert.equal(parsedLegacy.version, ANIMATION_SUITE_SCHEMA_VERSION);
  assert.equal(parsedLegacy.clips[0].proceduralDrivers.length, 1);
  assert.equal(parsedLegacy.clips[0].proceduralDrivers[0].schema, 'sol-procedural-driver');
  assert.equal(parsedLegacy.clips[0].playbackSpeed, 1.25);
  assert.equal(parsedLegacy.clips[0].tracks[0].keys[0].interpolation, 'step');

  const versionOne = {
    ...structuredClone(parsedSuite),
    version: 1,
    clips: parsedSuite.clips.map(({ proceduralDrivers: _drivers, proceduralOrder: _order, ...clip }) => clip),
  };
  const migratedVersionOne = parseAnimationSuite(versionOne);
  assert.equal(migratedVersionOne.version, ANIMATION_SUITE_SCHEMA_VERSION);
  assert.ok(migratedVersionOne.clips.every((clip) => clip.proceduralDrivers.length === 0));

  // Existing suite-v2 drafts commonly embed rig-v1. Upgrading the nested rig
  // must retain every clip/key and the original deformation policy.
  const versionTwoDraftWithRigOne = structuredClone(parsedSuite);
  versionTwoDraftWithRigOne.rigs[0].version = 1;
  const upgradedRigOneDraft = parseAnimationSuite(versionTwoDraftWithRigOne);
  assert.equal(upgradedRigOneDraft.rigs[0].version, RIG_SCHEMA_VERSION);
  const clipStructure = (document) => document.clips.map((clip) => ({
    id: clip.id,
    playbackSpeed: clip.playbackSpeed,
    tracks: clip.tracks.map((track) => ({
      id: track.id,
      kind: track.kind,
      target: track.target,
      keys: track.keys.map((key) => [key.id, key.time]),
    })),
    drivers: clip.proceduralDrivers.map((driver) => [driver.id, driver.target.kind, driver.target.target]),
  }));
  assert.deepEqual(clipStructure(upgradedRigOneDraft), clipStructure(parsedSuite));
  near(
    sampleClip(findClip(upgradedRigOneDraft, 'player.jump'), 0.32)
      .scalars[PLAYER_DEFORMATION_CONTROLS.legLowerLeft],
    sampleClip(findClip(parsedSuite, 'player.jump'), 0.32)
      .scalars[PLAYER_DEFORMATION_CONTROLS.legLowerLeft],
  );
  assert.equal(upgradedRigOneDraft.rigs[0].joints.find((joint) => joint.id === 'hipLeft').stretch.controlId,
    PLAYER_DEFORMATION_CONTROLS.legUpperLeft);

  const reverseOrder = { ...parsedSuite, clips: [...parsedSuite.clips].reverse(), rigs: [...parsedSuite.rigs].reverse() };
  assert.equal(stringifyAnimationSuite(parsedSuite), stringifyAnimationSuite(reverseOrder));
  const reversedDrivers = structuredClone(parsedSuite);
  for (const clip of reversedDrivers.clips) clip.proceduralDrivers.reverse();
  assert.equal(stringifyAnimationSuite(parsedSuite), stringifyAnimationSuite(reversedDrivers));

  class MemoryStorage {
    data = new Map();
    get length() { return this.data.size; }
    getItem(key) { return this.data.get(key) ?? null; }
    setItem(key, value) { this.data.set(key, value); }
    removeItem(key) { this.data.delete(key); }
    key(index) { return [...this.data.keys()][index] ?? null; }
  }
  const drafts = createLocalDraftStore(new MemoryStorage());
  drafts.save(parsedSuite);
  assert.equal(drafts.has(parsedSuite.id), true);
  assert.deepEqual(drafts.listDocumentIds(), [parsedSuite.id]);
  assert.equal(drafts.load(parsedSuite.id).clips.length, parsedSuite.clips.length);
  drafts.remove(parsedSuite.id);
  assert.equal(drafts.load(parsedSuite.id), null);

  console.log('PASS animation suite core, procedural drivers/bake, rig binding, catalog, and drafts');
} finally {
  await server.close();
}

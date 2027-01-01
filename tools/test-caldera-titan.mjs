import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { withBlockworksRuntime } from './blockworks-runner.mjs';

// Monkey Luke, the Motu Motu boss, side on. A halfpipe stage with a deck either side, and the titan
// behind it who rocks it on its pillar, tears it off and tilts it in one hand, then throws and catches
// it. The whole fight runs on the production Level and Player; the stage never moves in level space,
// the encounter hands the rider the pull its motion would give him.
//
// Part one leaves the controls alone: nothing may be won that way, and the fight must kill a rider who
// stands still with one of his blows (not a fall), then stand him back at the spawn.
// Part two steps the debug stops (K and L): each round, and the finale, at its own checkpoint; and in the
// heave's flight, a jump falls back from its top toward the stage.
// Part three plays the fight by device input alone, on foot and on the board, from the first round to
// his fall: getting on and off the board, dropping in, pumping, popping out, stomping each hand he
// leaves lying flat on a deck, spinning his imps off the stage between rounds, riding out the heave
// (the stage thrown far over his head and caught, which knocks the rider down), in the finale spinning
// his rocks back into his face, and riding the stage down when he drops it onto the rock below.
// Throughout, something holds the stage up: the pillar, a hand on one of its ends, or it is thrown,
// falls, or lies on the rock.
const ID = 'caldera-vert', SLOT = 'crab-chief';
const MOVES = { 1: ['hammer', 'punch'], 2: ['brood', 'flick', 'grab'], 3: ['brood', 'toss', 'sneeze', 'heave', 'fury', 'volley', 'defeat'] };
/** Moves that belong to more than one round. */
const SHARED = new Set(['brood']);

// Run the real fitter entry point outside the browser shims. Cached skins
// otherwise hide accidental window/audio dependencies until a fresh build.
const rest = JSON.parse(execFileSync(process.execPath, ['tools/monkey-luke/bind.mjs'], { encoding: 'utf8' }));

await withBlockworksRuntime(async r => {
  const { p, l } = r, boss = l.boss, dt = r.dt;
  const registry = await r.server.ssrLoadModule('/src/level.ts');
  const campaign = await r.server.ssrLoadModule('/src/campaign.ts');
  const { TITAN_LIP_X: LIP, TITAN_DECK_Y: DECK, TITAN_END_X: END, TITAN_STAGE } = r.sourceModule;
  const { DROP_SLIP, DROP_LETGO } = await r.server.ssrLoadModule('/src/boss/lukeRecoil.ts');

  // The slot keeps its durable progress key; the level in it has an id of its own.
  assert.ok(registry.normalizeCustomLevelData(r.source), 'the source must survive the import rules');
  assert.equal(registry.findLevel(ID)?.data, r.source, 'the registry serves the source itself');
  assert.equal(registry.findLevel(SLOT), null, 'no level answers to the slot key');
  const slot = campaign.campaignLevelByKey(SLOT);
  assert.equal(r.source.name, 'Monkey Luke');
  assert.equal(slot.name, r.source.name);
  assert.equal(slot.levelId, ID); assert.equal(slot.boss, true);
  assert.equal(campaign.campaignLevelById(ID), slot);
  assert.equal(campaign.campaignLevelById(SLOT), null, 'a saved copy of a retired fight cannot open here');
  assert.equal(campaign.isCampaignLevel(ID), true);
  for (const reward of ['campaignHasCourseRewards', 'campaignHasTimeTrial']) assert.equal(campaign[reward](slot), false, reward);
  assert.equal(campaign.levelAllowsCrystal(ID), false); assert.equal(campaign.levelAllowsBonus(ID), false);
  assert.deepEqual(campaign.validateCampaignMapGraph(), []);
  assert.equal(l.isBossLevel, true); assert.equal(l.allowsCrystal, false); assert.equal(l.allowsBonus, false);
  assert.notEqual(l.alwaysSkate, true, 'the rider gets on and off his board');

  // One side-on pipe with its decks, one gate, a checkpoint for each later round, and nothing he moves:
  // the encounter draws him and moves the world round the stage.
  assert.equal(r.source.encounter, 'titan'); assert.ok(boss, 'the level owns its encounter');
  const palms = boss.rig.skin.hands;
  assert.ok(palms.depthTest && palms.depthWrite && !palms.transparent && palms.opacity === 1);
  assert.doesNotMatch(palms.fragmentShader, /\b(?:discard|gl_FragDepth(?:EXT)?)\b/, 'the fingers must draw at their actual depth');
  assert.deepEqual(rest.map(j => j.id), boss.rig.specs.map(j => j.id), 'fit the same joints that play the fight');
  assert.ok(rest.every(j => j.frame.length === 16 && j.frame.every(Number.isFinite)), 'finite bind matrices');
  const kinds = r.source.components.map(c => c.t);
  assert.equal(kinds.filter(k => k === 'gate').length, 1, 'one gate');
  assert.equal(kinds.filter(k => k === 'checkpoint').length, 3, 'a checkpoint for rounds two and three, and the finale');
  assert.equal(l.halfpipes.length, 1); assert.equal(l.halfpipes[0].sideOn, true, 'the pipe is side on');
  assert.ok(r.source.killY < -20, 'killY sits far under the stage');
  assert.equal(l.checkpoints.length, 3);
  assert.ok(l.checkpoints[0].spawnPos.x < -LIP && l.checkpoints[1].spawnPos.x > LIP, 'round two starts on the west deck, three on the east');
  assert.ok(Math.abs(l.checkpoints[2].spawnPos.x) < LIP - 2 && l.checkpoints[2].spawnPos.y < .5, 'the finale starts on the pipe floor');
  assert.ok(p.grounded && !p.freeSkate, 'the rider starts on foot');
  assert.ok(p.pos.x < -LIP && Math.abs(p.pos.y - DECK) < .3, 'on the west deck');
  const spawn = p.pos.clone();

  // A portrait lens backs out far enough to lose the separation of a
  // fingertip and its nail. Keep the extra precision local to this shot.
  const { ColossusCamera } = await r.server.ssrLoadModule('/src/boss/colossusCamera.ts');
  const lens = new ColossusCamera();
  for (const aspect of [16/9, .45]) {
    const camera = new r.THREE.PerspectiveCamera(49, aspect, .17, r.source.atmosphere.drawDistance);
    const original = camera.projectionMatrix.clone();
    lens.apply(camera, boss, spawn, dt, true);
    assert.ok(camera.near >= 4 && camera.near < camera.position.z / 10);
    const shot = camera.projectionMatrix.clone();
    lens.restore(camera);
    assert.ok(original.equals(camera.projectionMatrix));
    lens.hold(camera, boss, dt);
    assert.ok(shot.equals(camera.projectionMatrix));
    lens.restore(camera);
    assert.ok(original.equals(camera.projectionMatrix));
  }

  const tuning = JSON.stringify(r.TUNING), events = [], seen = { 1: new Set(), 2: new Set(), 3: new Set() };
  const round = v => +v.toFixed(2), time = () => round(r.frame * dt);
  let last = { move: '', health: 9, round: 1, state: p.state, vulnerable: false, board: p.freeSkate }, worstRho = 0;
  const feet = { walked: 0, rode: 0, mounts: 0, dismounts: 0 };
  const heave = { caught: null, downAt: null, top: -Infinity }, drop = { landed: null, rest: null }, flicks = [];
  const head = p.pos.clone(), fixedPosition = p.group.position.clone(), fixedTurn = p.group.quaternion.clone();
  const up = p.pos.clone(), wall = p.pos.clone();
  let lowHops = 0, knockdowns = 0;
  // Exercise the drawn pose between simulation steps, including the checkpoint
  // retry. The limbs used for contact are measured before the acting pass.
  let wiped = false, hurtFrame = -100, glares = 0, laughs = 0, snorts = 0;
  const waves = [0, 0], smacks = new Map(), calls = new Set();
  let popped = null;
  // A strike can be harmless to the rider and still pass visibly
  // through him. Check the articulated fingers from board to skull.
  const digit = new r.THREE.Line3(), point = p.pos.clone(), nearest = p.pos.clone();
  function checkFingers() {
    const hand = boss.rig.colliders.hands[boss.move.side];
    p.headM.getWorldPosition(head);
    for (const { a, b, r } of hand.fingers) {
      boss.toLevel(a, digit.start);
      boss.toLevel(b, digit.end);
      for (let n = 0; n <= 5; n++) {
        point.lerpVectors(p.pos, head, n/5);
        digit.closestPointToPoint(point, true, nearest);
        assert.ok(point.distanceTo(nearest) > r + .38, `finger crosses the rider during ${boss.move.kind} at ${time()} s`);
      }
    }
  }
  // A grip can pass from the recoil straight into a cocked flick.
  // Check the pose that was drawn, not just the fixed-step hit volumes.
  const wrist = new r.THREE.Quaternion(), previous = wrist.clone();
  const intoPipe = new r.THREE.Matrix4(), body = new r.THREE.Line3();
  // The fingers can clear the rider yet still line up with his skull.
  // Follow the actual phone shot through the press against the cheek.
  const phone = new r.THREE.PerspectiveCamera(24,428/926,.17,r.source.atmosphere.drawDistance);
  const closeup = new ColossusCamera(), sight = new r.THREE.Ray(), view = new r.THREE.Line3();
  // A narrow browser and a touch screen share the viewport shape.
  // Only touch gets the extra lens shift and width for thumb controls.
  const { CameraPortraitFraming } = await r.server.ssrLoadModule('/src/cameraPortraitFraming.ts');
  const touch = Object.assign(Object.create(boss), { touch: true, consumeCameraCut: () => false });
  const portrait = new CameraPortraitFraming(), mobile = phone.clone(), closer = new ColossusCamera();
  const fingerView = view.clone(), fingerSight = sight.clone();
  function touchShot(first, seconds) {
    portrait.restore(mobile);
    closer.restore(mobile);
    closer.apply(mobile,touch,p.pos,seconds,first);
    portrait.apply(mobile,true);
  }
  // Follow the move across the round boundary, including the idle
  // beat. Snapping to the first wipe would miss a whip at the join.
  const climb = new ColossusCamera(), shot = phone.clone(), lastLook = shot.quaternion.clone();
  const tallScreen = new CameraPortraitFraming();
  let climbing = false, wipeViews = 0;
  function checkClimb(d) {
    const lift = d.move === 'shift' && d.moveT > 1;
    const wave = climbing && (d.move === 'idle' || d.move === 'brood' && d.beat === 0);
    if ((!lift && !wave) || p.state === 'dead') { climbing = false; return; }
    boss.present(.5);
    tallScreen.restore(shot);
    climb.restore(shot);
    climb.apply(shot,touch,p.pos,dt,!climbing);
    tallScreen.apply(shot,true);
    if (climbing) assert.ok(lastLook.angleTo(shot.quaternion) < .021, `phone camera snapped at ${time()} s`);
    lastLook.copy(shot.quaternion);
    climbing = true;
    point.copy(p.pos).project(shot);
    assert.ok(Math.abs(point.x) < .967 && Math.abs(point.y) < .934, `board left the shot at ${time()} s`);
    const { wipe } = boss.rig;
    if (wave && wipe.time > -.71 && wipe.time < -.4) {
      ++wipeViews;
      point.copy(wipe.knuckle).project(shot);
      assert.ok(Math.abs(point.x) < .88 && Math.abs(point.y) < .765, 'frame the fist as it crosses the nose');
    }
  }

  function checkRecoil(side, firstFrame, seconds = dt) {
    const { rig } = boss;
    rig.bone('hand_'+side).getWorldQuaternion(wrist);
    if (!firstFrame) assert.ok(previous.angleTo(wrist) < .5,
      `the wrist turned ${previous.angleTo(wrist)} radians in one frame at ${time()} s`);
    previous.copy(wrist);
    checkClearance(side, firstFrame, seconds, false);
  }

  function checkClearance(side, firstFrame, seconds, wiping) {
    const { rig } = boss;
    intoPipe.copy(rig.object.parent.matrixWorld).invert().premultiply(boss.frameInverse);
    body.start.copy(p.pos);
    p.headM.getWorldPosition(body.end);
    closeup.restore(phone);
    closeup.apply(phone,boss,p.pos,seconds,firstFrame);
    sight.origin.copy(phone.position);
    sight.direction.subVectors(body.end,phone.position).normalize();
    const slap = boss.acting.reaction.slap;
    view.set(phone.position,body.end);
    touchShot(firstFrame,seconds);
    fingerView.set(mobile.position,body.end);
    fingerSight.origin.copy(mobile.position);
    fingerSight.direction.subVectors(body.end,mobile.position).normalize();
    let i = 0;
    for (const finger of rig.handRigs[side].digits) for (const joint of finger.bones) {
      const segment = rig.elasticById.get(joint.name), pad = rig.colliders.hands[side].fingers[i++];
      for (const u of [0, .5, 1]) {
        point.set(0, u*segment.length*segment.shown, 0).applyMatrix4(joint.matrixWorld).applyMatrix4(intoPipe);
        if (wiping) {
          // The fist belongs behind a high jump during the nose wipe.
          view.closestPointToPoint(point,true,nearest);
          assert.ok(nearest.distanceTo(point) > pad.r+.38, `${joint.name} hides a jump at ${time()} s`);
          fingerView.closestPointToPoint(point,true,nearest);
          assert.ok(nearest.distanceTo(point) > pad.r+.38, `${joint.name} hides a jump on touch at ${time()} s`);
        } else if (slap >= 0 && slap < .08) assert.ok(Math.min(sight.distanceToPoint(point),fingerSight.distanceToPoint(point)) > pad.r+.38,
          `${joint.name} crosses the sight line to the rider's head in portrait at ${time()} s`);
        body.closestPointToPoint(point, true, nearest);
        assert.ok(point.distanceTo(nearest) > pad.r+.38, `${joint.name} crosses the rider during ${boss.move.kind} at ${time()} s`);
      }
    }
  }
  // The simulation hits on a disc. The drawn finger has to cross that
  // same mark, including the long reach to the opposite deck. Track the
  // shoulder too, as a folded elbow can flip while the wrist stays put.
  const arm = new r.THREE.Quaternion(), lastArm = arm.clone();
  const fingerMark = new r.THREE.Vector2(), lastFinger = arm.clone();
  let shots = 0;
  function checkFlick(before, d) {
    const { rig } = boss;
    boss.present(1);
    rig.bone('upperarm_l').getWorldQuaternion(arm);
    if (before.move === 'flick') assert.ok(arm.angleTo(lastArm) < .5,
      `shoulder flips while lining up the flick at ${time()} s`);
    lastArm.copy(arm);
    rig.bone('middle_03_l').getWorldQuaternion(arm);
    if (d.moveT > d.windup+.46 && d.moveT < d.windup+.85) assert.ok(arm.angleTo(lastFinger) < .37,
      `middle finger snaps back after flick at ${time()} s`);
    lastFinger.copy(arm);
    if (before.moveT < d.windup+.18 && d.moveT >= d.windup+.18) {
      boss.flickPoint(d.target,fingerMark);
      intoPipe.copy(rig.object.parent.matrixWorld).invert().premultiply(boss.frameInverse);
      rig.bone('middle_03_l').getWorldPosition(point).applyMatrix4(intoPipe);
      assert.ok(point.z > 0 && Math.abs(point.x-fingerMark.x) < .5 && Math.abs(point.y-fingerMark.y) < 2,
        `finger missed the mark at ${time()} s`);
      shots++;
    }
  }

  // Compare the end of one rendered step to the beginning of the next,
  // including the instant the health meter changes and hit-stop begins.
  function performanceAt(alpha) {
    boss.present(alpha);
    const { pitch, yaw, roll, face, recoil } = boss.acting.reaction;
    const hands = ['hand_l','hand_r'].flatMap(name => boss.rig.bone(name).getWorldPosition(point).toArray());
    return [pitch,yaw,roll,...face,...recoil.lids,...recoil.brows,...recoil.tissue,...recoil.neck,...recoil.chest,
      recoil.jawWeight,recoil.bite,recoil.chin,recoil.heel,...hands];
  }

  // Returning to play should pick up both distance and follow speed.
  // A change in the latter alone can brake the lens in a single frame.
  const lensEye = spawn.clone(), lensTarget = spawn.clone();
  function measureExit() {
    boss.present(1);
    const shot = boss.shot(p.pos,lensEye,lensTarget,16/9);
    return { depth: lensEye.z, response: shot.response, fov: shot.fov };
  }

  function shotAt(alpha) {
    boss.present(alpha);
    const { group, rock, halo } = boss.bomb;
    return [...group.position,...rock.scale,halo.scale.x,rock.material.uniforms.returned.value];
  }

  function stance() {
    const hip = p.group.getObjectByName('hips');
    const rest = hip.position.clone();
    p.applyRenderInterpolation(.5);
    const feet = ['left','right'].map(side =>
      p.group.getObjectByName('socket-foot-'+side).getWorldPosition(point.clone()).sub(p.group.position));
    const height = hip.position.y;
    p.restoreRenderPose();
    assert.ok(hip.position.equals(rest), 'drawing the landing must restore the pelvis');
    return { feet, height };
  }

  // There are several displayed frames between fixed steps during a hit.
  // The hand, face and spray should still give under the blow, without
  // moving a collider or committing a second hit.
  function checkHeldFrames() {
    if (boss.impactHold <= 0) return;
    const { rig } = boss, hp = boss.meterHealth;
    const actor = boss.acting.reaction;
    boss.present(.5);
    if (boss.bomb.state === 'back') {
      const { bomb } = boss, rockAt = bomb.pos.clone();
      const ink = bomb.rock.material.uniforms.returned;
      let min = 1;
      while (boss.impactHold > 0) {
        assert.ok(boss.scaleTime(1/120) < 1/120);
        boss.present(.5);
        const { scale } = bomb.bite;
        min = Math.min(min,scale.y);
        assert.ok(Math.abs(scale.x*scale.y*scale.z-1) < .001, 'keep the volume of the molten core');
        assert.ok(rockAt.equals(bomb.pos) && boss.meterHealth === hp, 'no physics or damage in the display hold');
      }
      assert.ok(min < .731 && bomb.bite.scale.y > min && ink.value > .98,
        'compress on the spin, then spring back hot before the pause ends');
      return;
    }
    const hand = 'hand_'+actor.hand;
    const wrist = rig.bone(hand), digit = rig.bone('index_02_'+actor.hand);
    const eye = rig.bone('head').quaternion.clone();
    const at = wrist.getWorldPosition(point).clone(), curl = digit.quaternion.clone();
    const solid = rig.colliders.hands[actor.hand].wrist;
    const fixed = solid.clone(), board = actor.slap < 0, slap = actor.slap < .1;
    const start = board && p.freeSkate && !p.isBailing ? stance() : null;
    let depth = 0, tight = 1;
    const elbow = rig.bone('lowerarm_'+actor.hand), bent = elbow.getWorldPosition(point).clone();
    const prior = eye.clone();
    const delta = 1/120;
    for (let j=0; j<48 && boss.impactHold > 0; ++j) {
      assert.ok(boss.scaleTime(delta) < delta, 'physics pauses during contact');
      boss.present(.5);
      const head = rig.bone('head').quaternion;
      assert.ok(prior.angleTo(head) < .1, 'no pose jump inside the hold');
      prior.copy(head);
      if (slap && !board) checkRecoil(actor.hand,false,delta);
      if (boss.bomb.state === 'fly' && actor.recoil.catchTime >= 0) {
        tight = Math.min(tight,boss.bomb.bite.scale.y);
      }
      if (start) {
        const compressed = stance();
        depth = Math.max(depth,start.height-compressed.height);
        for (const [i,foot] of start.feet.entries()) {
          const slip = foot.distanceTo(compressed.feet[i]);
          assert.ok(slip < .002, `foot ${i} slid ${slip} relative to the deck at ${time()} s`);
        }
      }
      assert.equal(boss.meterHealth,hp);
      assert.ok(fixed.equals(solid));
    }
    assert.equal(boss.impactHold,0);
    if (board) {
      assert.ok(wrist.getWorldPosition(point).distanceTo(at) > .3 && digit.quaternion.angleTo(curl) > .12,
        'the wrist and fingers buckle under the board');
      assert.ok(actor.face.x > .6, 'break the grin before the hand starts its swing');
      if (start) assert.ok(depth > .14, `knee bend only lowered hips by ${depth} at ${time()} s`);
    } else if (slap) {
      assert.ok(prior.angleTo(eye) > .12 && rig.cheekContact[actor.hand] > .98,
        'the palm stays against the cheek as the head turns');
    } else if (boss.bomb.state === 'boom') {
      assert.ok(wrist.getWorldPosition(point).distanceTo(at) < .002, 'keep the pipe in his grip');
      assert.ok(elbow.getWorldPosition(point).distanceTo(bent) > .3, 'take the blast through the elbow');
      assert.ok(actor.impactLead > .03 && boss.bomb.flash.material.opacity < .9,
        'the blast leaves the mouth while the jaw recoils');
    } else {
      assert.ok(tight < .65 && boss.bomb.bite.scale.y > tight,
        'the last shot flattens between the teeth and springs back as he spits it out');
    }
  }

  function checkFollowThrough(pose, age) {
    const { rig } = boss, { recoil, hand } = pose;
    const sign = hand === 'l' ? 1 : -1;
    const lead = sign*(recoil.lids.x-recoil.lids.y);
    if (age === 25 || age === 38) assert.ok(lead > .1, 'the struck eye closes first and opens last');
    if (age === 31) {
      assert.ok(Math.min(recoil.lids.x,recoil.lids.y) > .93, `eyes clenched on contact (${pose.hp} HP, ${pose.slap} s, ${recoil.lids.x}, ${recoil.lids.y})`);
      assert.ok(recoil.chin*sign < 0 && recoil.bite < .16, `clench before the chin follows the skull (${pose.hp} HP, ${pose.slap} s, ${recoil.bite})`);
    }
    if (age !== 43) return;
    assert.ok(sign*(recoil.brows.y-recoil.brows.x) > .25, 'raise the far eyebrow as he reels');
    assert.ok(recoil.bite > .33 && sign*recoil.chin > .32, 'let the jaw swing on the rebound');
    assert.ok(sign*recoil.chest.z > .06 && pose.dizzy.x > .82, 'the weight reaches his shoulders after the palm');
    const support = rig.bone(hand === 'l' ? 'hand_r' : 'hand_l');
    // Flush the interpolated stage transform that the renderer would apply.
    rig.object.updateWorldMatrix(true,true);
    const held = support.matrixWorld.clone();
    const face = rig.bone('head').matrixWorld.clone();
    // The idle hand rolls in sympathy during a hammer slap. Check the
    // roll about the wrist centre, then isolate the clavicle solve.
    const { counter } = pose.gesture, bank = counter.x;
    counter.x = 0;
    rig.present(.5,undefined,0,undefined,pose);
    counter.x = bank;
    const planted = support.matrixWorld.clone();
    const travel = point.setFromMatrixPosition(planted).distanceTo(support.position.clone().setFromMatrixPosition(held));
    assert.ok(travel < 1e-5, 'the counter-rotation stays centred on the wrist');
    rig.present(.5);
    const delta = (a,b) => Math.max(...a.elements.map((v,i) => Math.abs(v-b.elements[i])));
    const movement = delta(planted,support.matrixWorld);
    assert.ok(movement < 1e-5, `the other hand moved ${movement} during the body turn`);
    boss.present(.5);
    rig.object.updateWorldMatrix(true,true);
    assert.ok(delta(held,support.matrixWorld) < 1e-5, 'a held pose does not accumulate hand roll');
    assert.ok(delta(face,rig.bone('head').matrixWorld) < 1e-5, 'a held pose does not accumulate recoil');
  }

  function checkActing(before, d) {
    const m = boss.move;
    if (m.kind === 'hammer' && m.stung && m.t - m.since > .17) checkFingers();
    if (d.health < before.health) {
      hurtFrame = r.frame;
      popped = before.finale ? null : m.side;
      boss.present(.5);
      const { face, hp, hand } = boss.acting.reaction;
      assert.equal(boss.meterHealth, hp, 'portrait and face agree at launch');
      if (popped) {
        assert.equal(hp, before.health, 'the hand is struck before the face');
        assert.equal(hand, popped, 'use the hand that took the hit');
        if (hp <= 3) assert.equal(boss.acting.reaction.damage.y, 1, 'do not heal the bruise during a new swing');
        const target = boss.rig.targets[hand];
        assert.ok(target.visible && target.material.uniforms.pop.value >= 0, 'the sight bursts on contact');
        assert.ok(Math.abs(target.material.uniforms.contact.value.x-p.pos.x) < .15, 'burst beneath the board');
      } else {
        assert.ok(face.x > .9, 'a direct return hits his face immediately');
      }
    }
    const age = r.frame - hurtFrame;
    const recoil = popped && age >= 12 && age <= 75;
    const contact = popped && age === 31;
    const dizzy = popped && (age === 48 || age === 62);
    const reaction = age === (popped ? 77 : 12);
    const release = d.move === 'brood' && d.beat === 0;
    const launch = d.move === 'volley' && !m.extra && before.beat === 0 && d.beat === 1;
    if (!reaction && !recoil && !release && !launch && p.state !== 'dead') return;
    boss.present(.5);
    const pose = boss.acting.reaction;
    if (recoil) {
      checkRecoil(popped,age === 12);
      checkFollowThrough(pose,age);
    }
    assert.ok([...pose.face, ...pose.dizzy, pose.pitch, pose.yaw, pose.roll, pose.gape, pose.snort, pose.shoulders, pose.drawBack].every(Number.isFinite));
    if (launch) {
      const { rig } = boss, jaw = rig.bone('jaw');
      const nose = rig.nostrils[boss.volleyHits % 2];
      assert.ok(jaw.quaternion.angleTo(rig.rest.get('jaw').quaternion) < .17, 'clench the jaw into the sneeze');
      assert.ok(boss.bomb.group.position.distanceTo(nose) < 2.3, 'each shot starts at the animated nostril');
      snorts++;
    }
    if (contact) {
      const { rig } = boss;
      assert.ok(!rig.targets[popped].visible && rig.stars.visible, 'the launch has cleared before the slap');
      assert.equal(pose.hp, d.health, 'the blow registers on his face at contact');
      assert.equal(boss.meterHealth, pose.hp, 'the segment breaks when his palm lands');
      assert.ok(rig.cheekContact[popped] > .98 && pose.face.z > .6, 'wince with the palm on his cheek');
      const knuckle = rig.bone('middle_01_'+popped).getWorldPosition(point);
      rig.bone('head').worldToLocal(knuckle).multiplyScalar(1/rig.size);
      assert.ok(Math.abs(knuckle.x) < 3.81 && knuckle.y > -.4 && knuckle.z > 2, 'hand reached the front of the cheek');
      smacks.set(d.health,knuckle.y);
    }
    if (dizzy) assert.ok(pose.dizzy.x > .94, 'stunned for a beat before the glare');
    if (reaction) {
      assert.ok(pose.face.x > .9, 'a hit brings the brows down into a glare');
      glares++;
    }
    if (p.state === 'dead' && pose.face.y > .9 && pose.gape > .4) {
      laughs++;
      calls.add(boss.acting.call);
    }
    if (!release) return;
    const { rig } = boss, { wipe } = rig;
    if (p.state !== 'dead') checkClearance('l', before.move !== 'brood' || before.beat !== 0, dt, true);
    if (d.moveT === 0) wiped = false;
    if (wipe.time < 0 && wipe.knuckle.distanceTo(wipe.nose) < 1) {
      const finger = rig.bone('index_02_l');
      assert.ok(finger.quaternion.angleTo(rig.rest.get(finger.name).quaternion) > 1.2, 'wipe with a closed fist');
      wiped = true;
    }
    if (wipe.time >= -.178 && wipe.time <= pose.lastDrop+.211) {
      // The fingers are tipping down. The elbow must have moved out of
      // the way or the gold rim will be sticking through the knuckles.
      const turn = rig.bone('hand_l').quaternion;
      assert.ok(1-2*(turn.x**2 + turn.z**2) > -.06, `collapsed wrist over the slime at ${time()} s`);
    }
    const dropping = imp => imp.state === 'drop';
    if (d.imps.some(dropping) && !before.imps.some(dropping)) {
      assert.ok(wiped, 'each wave starts at his nose');
      assert.equal(d.imps.filter(dropping).length, d.round === 2 ? 3 : 4);
      assert.ok(wipe.knuckle.distanceTo(wipe.nose) > 3 && boss.brood.group.visible, 'slime leaves the opening hand');
      waves[d.round-2]++;
      wiped = false;
    }
  }
  // The tight portrait shot still has to work from either lip, the
  // floor and the pilot's moving board through the fall.
  const endings = [16/9, 9/16, 428/926].flatMap(aspect =>
    [p.pos.clone().set(0,0,0), p.pos.clone().set(-13.46,DECK,0), p.pos.clone().set(13.46,DECK,0), p.pos].map(subject => ({
      subject, lens: new ColossusCamera(), camera: new r.THREE.PerspectiveCamera(24,aspect,.17,r.source.atmosphere.drawDistance),
    })));
  const lastTips = ['l','r'].map(() => new r.THREE.Quaternion());
  function checkEnding(t) {
    boss.present(.5);
    // Check the fitted pads. A wrist alone can clear the kerb while the
    // curled fingers still come up through the stone under the rider.
    const pads = boss.rig.palmShadows.fingers;
    for (const [i,side] of ['l','r'].entries()) {
      boss.rig.bone('middle_03_'+side).getWorldQuaternion(wrist);
      if (t > 2 && t < 4.28)
        assert.ok(lastTips[i].angleTo(wrist) < .27, `finger snaps back during the fall at ${round(t)} s`);
      lastTips[i].copy(wrist);
    }
    assert.equal(pads.length,30);
    for (const [i, pad] of pads.entries()) {
      const age = t - DROP_SLIP - (i < 15 ? 0 : DROP_LETGO);
      if (age < .035 || age > .24) continue;
      assert.ok(Math.abs(pad.x) > END || Math.abs(pad.z) > 3 || pad.y < -TITAN_STAGE.keel || pad.y > DECK+1,
        `pad ${i} clips the pipe at ${round(t)} s`);
    }
    for (const { subject, lens, camera } of endings) {
      lens.restore(camera);
      lens.apply(camera, boss, subject, dt);
      for (const lift of [0, 1.9]) {
        point.copy(subject); point.y += lift; point.project(camera);
        assert.ok(Math.abs(point.x) < 1 && Math.abs(point.y) < 1,
          `keep the rider in the shot through the drop at ${round(t)} s`);
      }
      if (t > 6.4) {
        point.copy(boss.rig.nose).project(camera);
        assert.ok(Math.abs(point.x) < .6 && Math.abs(point.y) < .6, 'hold the knockout in view through the victory lap');
      }
    }
  }

  /** One fixed step, with everything the fight did in it written down and its standing rules checked. */
  const step = sample => {
    const before = boss.diagnostics;
    const aim = boss.rig.body.lookWeight;
    const leaving = before.move === 'intro' && before.moveT > 3.4 ||
      before.move === 'brood' && before.beat === 2 && boss.move.x > 0;
    const exit = leaving && p.state !== 'dead' && measureExit();
    const toSlap = boss.acting.slapAt-boss.acting.now;
    const approach = (toSlap > 1e-6 && toSlap <= dt+1e-6) || (before.move === 'volley' && before.beat === 2);
    const incoming = approach && performanceAt(1);
    const ball = before.move === 'volley' && ['held','fly'].includes(before.bomb.state) && shotAt(1);
    p.beginFixedStep();
    r.tick(sample);
    const d = boss.diagnostics, pos = p.pos.toArray().map(round);
    if (exit && d.move !== before.move && p.state !== 'dead') {
      const opening = measureExit();
      assert.ok(Math.abs(opening.depth-exit.depth) < .32 && Math.abs(opening.fov-exit.fov) < .04 &&
        Math.abs(opening.response-exit.response) < .12, `ease the lens from ${before.move} into ${d.move}`);
    }
    if (incoming && (before.move !== 'volley' || d.beat !== 2)) {
      const outgoing = performanceAt(0);
      assert.ok(incoming.every((v,i) => Math.abs(v-outgoing[i]) < .002),
        `no pose jump across the hit during ${before.move} at ${time()} s`);
    }
    if (ball && (d.bomb.state === 'fly' && before.bomb.state === 'held' || d.bomb.state === 'back')) {
      const next = shotAt(0);
      assert.ok(next.every((v,i) => Math.abs(v-ball[i]) < .002),
        `jump in the shot at ${before.bomb.state} to ${d.bomb.state} at ${time()} s`);
    }
    checkActing(before,d);
    checkClimb(d);
    if (p.state !== 'dead' && (before.move === 'idle' || d.move === 'idle'))
      assert.ok(Math.abs(boss.rig.body.lookWeight-aim) < .034, 'no neck snap between the lift and the wipe');
    if (d.move === 'flick') checkFlick(before,d);
    if (d.move === 'punch' && d.moveT > d.windup+.05 && d.moveT < d.windup+.47) {
      // His wrist stops against the pipe. The elbow should keep
      // travelling through contact and then straighten continuously.
      boss.present(1);
      boss.rig.bone('upperarm_'+boss.move.side).getWorldQuaternion(arm);
      if (before.moveT > d.windup+.05) assert.ok(arm.angleTo(lastArm) < .205,
        `elbow jumps at the bottom of the punch at ${time()} s`);
      lastArm.copy(arm);
    }
    checkHeldFrames();
    if (d.move === 'hammer' && before.beat === 0 && d.beat === 0 && d.moveT < .25) {
      const warning = boss.marks.find(mark => mark.group.visible);
      if (warning) {
        boss.present(.5);
        const opacity = warning.band.material.opacity;
        boss.present(1);
        boss.present(.5);
        assert.equal(warning.band.material.opacity,opacity,'redrawing an instant must hold the warning pulse');
      }
    }
    if (d.move === 'defeat') checkEnding(d.moveT);
    if (d.move === 'heave') {
      boss.present(1);
      touchShot(before.move !== 'heave',dt);
      const { grip } = boss.acting.pose.gesture.lifting;
      for (const side of ['l','r']) {
        if (d.moveT > 1.88 && d.moveT < 1.969)
          assert.ok(grip[side] > .5, 'push off the fingertips before opening the hand');
        if (d.moveT > 4.365 && d.moveT < 4.397) {
          const heel = boss.rig.palmShadows[side];
          assert.ok(Math.abs(Math.abs(heel.x)-END-1) < .15 && Math.abs(heel.y+TITAN_STAGE.keel+.9) < .24,
            'meet the returning stage with both palms');
          assert.ok(grip[side] > .75 && grip[side] < .96, 'let the fingers close after the catch');
        }
      }
      if (d.moveT > 2.76 && d.moveT < 3.39) {
        const left = point.set(-END,DECK,0).project(mobile).x;
        const right = point.set(END,DECK,0).project(mobile).x;
        assert.ok(right-left > .66 && left > -.93 && right < .93,
          'the thrown stage fills at least a third of the phone without clipping');
        for (const pad of boss.rig.palmShadows.fingers) {
          point.copy(pad).project(mobile);
          assert.ok(Math.abs(point.x) < 1, `fingers out of shot at the apex at ${time()} s`);
        }
      }
    }
    // A quick hop across the flat can arrive at the other wall before
    // the drawn pipe tilt has settled. The belly of the curve also catches
    // the ragdoll after the toss. Check an in-between frame of each.
    const hopping = p.rideRulesView?.liningUp && !p.isBailing && p.pos.y < 1;
    const fallen = p.isBailing && heave.caught !== null && time()-heave.caught < 3;
    if ((hopping || fallen) && Math.abs(p.pos.x) < LIP) {
      fixedPosition.copy(p.group.position);
      fixedTurn.copy(p.group.quaternion);
      p.applyRenderInterpolation(.5);
      p.headM.getWorldPosition(head);
      if (hopping && p.lieOwn) {
        const { x, y } = p.group.position;
        const run = Math.sign(x) * Math.max(0, Math.abs(x) - TITAN_STAGE.flatHalf);
        wall.set(-run, DECK - y, 0).normalize();
        up.set(0, 1, 0).applyQuaternion(p.group.quaternion);
        assert.ok(up.dot(wall) > Math.cos(8 * Math.PI / 180),
          `the board turns into the opposite wall before landing (${d.move} at ${time()} s)`);
        lowHops++;
      }
      p.restoreRenderPose();
      assert.ok(p.group.position.equals(fixedPosition), 'drawing must restore the simulated position');
      assert.ok(p.group.quaternion.equals(fixedTurn), 'drawing must restore the simulated orientation');
      const x = Math.max(0, Math.abs(head.x) - TITAN_STAGE.flatHalf);
      assert.ok(head.y >= DECK || Math.hypot(x, DECK - head.y) < TITAN_STAGE.wall - .25,
        `the rider clears the pipe (${d.move} at ${time()} s)`);
      if (fallen) knockdowns++;
    }
    assert.ok(pos.every(Number.isFinite), 'the rider is somewhere');
    assert.ok([d.pose.x, d.pose.y, d.pose.rho].every(Number.isFinite), 'the stage is somewhere');
    assert.notEqual(d.support, 'none', `nothing holds the stage up (${d.move} at ${d.moveT} s, beat ${d.beat})`);
    worstRho = Math.max(worstRho, Math.abs(d.pose.rho));
    // The heave: when it is caught, and whether the rider went down for it; how high its flight floated him.
    if (d.move === 'heave' && d.beat >= 3 && before.beat < 3 && before.move === 'heave') heave.caught = time();
    if (heave.caught !== null && heave.downAt === null && p.isBailing && time() - heave.caught < 3) heave.downAt = time();
    if (d.move === 'heave' && d.floating) heave.top = Math.max(heave.top, p.pos.y);
    // The flick's mark where it locked: under the rider, wherever he was, the bowl too.
    if (d.move === 'flick' && before.move === 'flick' && before.moveT < d.windup - .5 && d.moveT >= d.windup - .5) flicks.push(round(d.target));
    // The drop: when the stage landed on the rock and came to rest.
    if (d.move === 'defeat' && d.drop.landed && drop.landed === null) drop.landed = time();
    if (d.move === 'defeat' && d.drop.rest >= 0 && drop.rest === null) drop.rest = time();
    if (d.move !== last.move) {
      events.push({ t: time(), move: d.move, round: d.round, rider: pos });
      seen[d.round].add(d.move);
    }
    if (d.health !== last.health && !(last.state === 'dead' || p.state === 'dead')) {
      // (the hand he left flat, as it lay when the step began: a hit lifts it away within the step)
      const flat = before.solids.find(solid => solid.name.includes('flat hand'));
      events.push({ t: time(), hit: d.health, window: before.window, rider: pos, flat: flat ? [flat.x0, flat.x1, flat.y1].map(round) : null });
      if (d.health < last.health && before.finale) {
        // (the finale: a rock spun back into his face takes a third of his last point)
        assert.ok(Math.abs(last.health - d.health - 1 / 3) < 1e-6, `a rock, a third of a point (${last.health} -> ${d.health})`);
        events[events.length - 1].rock = true;
      } else if (d.health < last.health) {
        assert.equal(d.health, last.health - 1, 'one blow, one point');
        assert.ok(last.vulnerable, 'only an open window can be struck');
      }
    }
    if (d.round !== last.round && d.health === last.health) assert.equal(d.round, last.round + 1, 'rounds follow in order');
    if (p.state !== last.state && (p.state === 'dead' || last.state === 'dead')) events.push({ t: time(), state: p.state, during: d.move, rider: pos });
    if (p.grounded && p.state === 'ride') { if (p.freeSkate) feet.rode++; else feet.walked++; }
    if (p.freeSkate !== last.board && p.state !== 'dead' && last.state !== 'dead') feet[p.freeSkate ? 'mounts' : 'dismounts']++;
    last = { move: d.move, health: d.health, round: d.round, state: p.state, vulnerable: d.vulnerable, board: p.freeSkate };
    return d;
  };

  // Part one. Nobody at the controls.
  let d = boss.diagnostics;
  for (let i = 0; i < 60 * 60 && p.state !== 'dead'; i++) d = step({});
  assert.equal(p.state, 'dead', 'a rider who never moves is killed');
  assert.ok(p.deathPresentationDelay >= 5.3, 'leave time for the laugh on an ordinary death');
  assert.equal(d.health, 9, 'and has not scratched him');
  const killer = d.move;
  assert.ok(MOVES[1].includes(killer), `killed by one of his round one blows (${killer})`);
  assert.ok(p.pos.y > -10, 'by a blow, not a fall');
  let heldLaugh = 0, peep = 0, bursts = 0;
  for (let i = 0; i < 60 * 12 && p.state === 'dead'; i++) {
    if (p.holdingBossDeath) {
      ++heldLaugh;
      if (boss.acting.reaction.peek > .81) ++peep;
      if (boss.crush.visible) {
        assert.ok(heldLaugh < 18, 'the burst covers the palm landing only');
        ++bursts;
      }
      assert.ok(!boss.vulnerable && !boss.rig.glow.back.l && !boss.rig.glow.back.r,
        'the hand stays put without advertising a hit after a death');
      assert.ok(boss.marks.every(mark => !mark.group.visible), 'clear danger signs while he laughs');
    }
    d = step({});
  }
  if (killer === 'hammer') assert.ok(bursts >= 11 && bursts <= 14, 'one short impact at the deck');
  assert.ok(peep >= 8 && peep < 22, 'one sidelong look between laughs');
  assert.ok(heldLaugh*dt >= 5.3 && heldLaugh*dt < 5.42, 'finish laughing before fading the scene');
  assert.notEqual(p.state, 'dead', 'the rider is stood back up');
  assert.ok(p.pos.distanceTo(spawn) < 1.5, 'at the spawn');
  assert.equal(d.round, 1); assert.equal(d.health, 9);
  assert.equal(p.totalDeaths, 1);
  assert.ok(laughs > 0 && calls.has('chuckle') && calls.has('cackle'), 'both laughs play after taking a life');

  // Part two. The debug stops are the rounds, each at its own checkpoint, from wherever he stands.
  const stops = [];
  for (const dir of [1, 1, 1, 1, -1, -1, -1, -1]) {
    const moved = p.warpCheckpoint(l, dir);
    // (a debug stop sets the round's health itself: no blow was struck)
    d = boss.diagnostics; Object.assign(last, { health: d.health, round: d.round, vulnerable: d.vulnerable });
    d = step({});
    stops.push({ dir, moved, round: d.round, health: d.health, x: round(p.pos.x) });
  }
  assert.deepEqual(stops.map(s => [s.moved, s.round, s.health]),
    [[true, 2, 6], [true, 3, 3], [true, 3, 1], [false, 3, 1], [true, 3, 3], [true, 2, 6], [true, 1, 9], [false, 1, 9]], JSON.stringify(stops));
  assert.ok(stops[0].x < -LIP && stops[1].x > LIP && Math.abs(stops[2].x) < LIP && stops[6].x < -LIP, 'each round, and the finale, at its own stop');
  for (let i = 0; i < 30; i++) d = step({});
  assert.equal(p.state === 'dead', false);
  // The heave's flight floats a jump, which falls back toward the stage at what the stage's own fall leaves of the
  // world's pull and never hangs at its top. (Read after his step, his own pull was the fall's on the step that had
  // applied the rise's, and the stage's correction held a jumping rider at his apex till the catch.)
  for (let i = 0; i < 3; i++) p.warpCheckpoint(l, 1);
  d = boss.diagnostics; Object.assign(last, { health: d.health, round: d.round, vulnerable: d.vulnerable });
  for (let i = 0; i < 60 * 6 && !(d.move === 'heave' && d.beat === 2); i++) d = step({});
  assert.ok(d.move === 'heave' && d.beat === 2 && p.grounded, `the finale opens with the heave (${d.move}, beat ${d.beat})`);
  for (let i = 0; i < 18; i++) d = step({});
  d = step({ jumpHeld: true });
  const float = { peak: p.pos.y, kick: -Infinity, airborne: 0, atCatch: null };
  for (let i = 0; i < 60 * 4 && d.move === 'heave' && d.beat === 2; i++) {
    const vy = p.vVel, flying = p.state === 'air';
    d = step({});
    if (flying && p.state === 'air' && d.floating) { float.airborne++; float.kick = Math.max(float.kick, p.vVel - vy); }
    float.peak = Math.max(float.peak, p.pos.y);
  }
  float.atCatch = p.pos.y;
  const floated = JSON.stringify(float, (k, v) => typeof v === 'number' ? round(v) : v);
  assert.ok(float.airborne > 60, `the jump floats (${floated})`);
  assert.ok(float.kick < .2, `no step lifts a floating rider (${floated})`);
  assert.ok(float.atCatch < float.peak - 1.5, `the jump falls back from its top before the catch (${floated})`);
  for (let i = 0; i < 60 * 4 && d.move === 'heave'; i++) d = step({});
  for (let i = 0; i < 3; i++) p.warpCheckpoint(l, -1);
  d = boss.diagnostics; Object.assign(last, { health: d.health, round: d.round, vulnerable: d.vulnerable });
  for (let i = 0; i < 30; i++) d = step({});
  assert.equal(d.round, 1, 'back to the first round');

  // Part three. A rider who reads the blow in hand and plays the stage: the pipe is home; a blow into it
  // sends him out over a coping; a deck is played on foot (braked off the board, run, jumped) and the
  // pipe taken back at a coping, where the board waits and Jump drops in.
  const bot = { px: null, py: null, popped: false, popT: 0, tapT: 0, chargeT: 0, jump: false, spin: false };
  const pilot = () => {
    const d = boss.diagnostics, x = p.pos.x, ax = Math.abs(x), side = x >= 0 ? 1 : -1;
    const board = p.freeSkate, ground = p.grounded && p.state === 'ride', air = p.state === 'air';
    const hang = air && (p.vertAir || p.pipeHang);
    const onDeck = ax > LIP + .05 && p.pos.y > DECK - .2;
    const perched = board && p.lipStallT > 0;
    const vx = (x - (bot.px ?? x)) / dt, vy = (p.pos.y - (bot.py ?? p.pos.y)) / dt;
    bot.px = x; bot.py = p.pos.y;
    const pending = d.moveT < d.windup + .35;
    let want = 'pipe', avoid = 0, target = 0;
    if ((d.move === 'punch' || d.move === 'sneeze') && pending) want = 'deck';
    if ((d.move === 'hammer' || d.move === 'grab') && pending) avoid = d.side;
    if (d.move === 'flick' && pending && Math.abs(d.target - x) < 3) avoid = Math.sign(d.target);
    // (its mark follows him into the bowl: there he keeps moving off it, and hops as it snaps)
    const flickNear = d.move === 'flick' && d.moveT > d.windup - .2 && d.moveT < d.windup + .25 && Math.abs(d.target - x) < 2.6 && ax < LIP;
    if (d.move === 'swat' && pending) avoid = 1;
    if (d.move === 'toss' && d.extra && d.beat <= 1) avoid = 2; // a clap: both deck ends
    if (d.move === 'toss' && d.beat === 3) avoid = d.side; // the slap after the catch
    // The finale is played standing on a deck, on foot: his rocks are aimed where the rider will be.
    if (d.move === 'fury' || d.move === 'volley') want = 'deck';
    const flat = d.solids.find(s => s.name.includes('flat'));
    if (d.vulnerable && d.window === 'back' && flat) { want = 'hand'; target = (flat.x0 + flat.x1) / 2; }
    if (onDeck && (avoid === side || avoid === 2) && want !== 'deck') want = 'pipe';
    const outSide = want === 'hand' ? Math.sign(target) : (avoid && avoid !== 2 ? -avoid : side);
    const out = { moveX: 0, jumpHeld: false, grabHeld: false };
    if (air) bot.chargeT = 0;
    if (perched) {
      // Tail on the coping: Jump drops in; the stick pressed back steps him off onto the deck.
      if (want === 'pipe') out.jumpHeld = (bot.tapT += dt) % .3 < .15;
      else out.moveX = side;
    } else if (onDeck && ground) {
      bot.popped = false; bot.popT = 0;
      if (board) {
        const rollingIn = Math.sign(p.speed) * Math.sign(p.axisF.x) === -side && Math.abs(p.speed) > 1;
        if (!(want === 'pipe' && rollingIn)) out.grabHeld = true; // Circle: brake, and off the board
      } else if (want === 'pipe' || Math.sign(target || side) !== side && want === 'hand') {
        out.moveX = -side; // to the coping: the board is taken there (and across, for the other deck)
      } else if (want === 'hand') {
        const dx = target - x, reach = (flat.x1 - flat.x0) / 2 + 2.2;
        out.moveX = Math.abs(dx) > .4 ? Math.sign(dx) : 0;
        if (Math.abs(dx) < reach) { bot.chargeT += dt; out.jumpHeld = bot.chargeT < .16; }
        else bot.chargeT = 0;
      } else {
        // Out of the pipe for a blow into it: stand a little way in from the lip.
        const home = side * (LIP + 2.6);
        out.moveX = Math.abs(home - x) > .5 ? Math.sign(home - x) : 0;
      }
    } else if (air && !hang && (onDeck || p.pos.y > DECK - .2 && ax > LIP + .3)) {
      // A jump or a pop-out over a deck: steer onto the target, or keep clear of the lip.
      if (want === 'hand') out.moveX = Math.abs(target - x) > .3 ? Math.sign(target - x) : 0;
      else out.moveX = want === 'pipe' ? 0 : outSide;
    } else if (want === 'pipe') {
      bot.popped = false;
      if (!board && ground) out.moveX = side; // on foot in the pipe: the wall is the run-up
      else if (ground && board) {
        out.moveX = Math.abs(vx) > .3 ? Math.sign(vx) : 0;
        out.jumpHeld = p.pos.y > .15 && ax < LIP; // X held on the walls pumps
      }
    } else if (hang && side === outSide) {
      // Out of the pipe: let go, then a fresh tap with the stick held out in the hang (for a flat hand,
      // near the top of the hang: an early press carries past it).
      out.moveX = outSide;
      const early = want === 'hand' && vy > 3;
      if (!bot.popped) { if (bot.jump || early) out.jumpHeld = false; else { out.jumpHeld = true; bot.popped = true; bot.popT = 0; } }
      else out.jumpHeld = (bot.popT += dt) < .05;
    } else if (air) {
      out.moveX = ax > LIP - .5 ? outSide : 0;
    } else if (ground) {
      out.moveX = board ? (Math.abs(vx) > .3 ? Math.sign(vx) : outSide) : side;
      out.jumpHeld = board && ax < LIP; // X held throughout: it pumps every face and drives the flat
      bot.popped = false; bot.popT = 0;
    }
    // Square for an imp within reach, or a rock coming in: a tap (the spin is read as it is pressed).
    const reach = (ix, iy) => Math.abs(ix - x) < 2.4 && iy < p.pos.y + 2 && iy > p.pos.y - 1.6;
    const imp = d.imps.some(i => i.state !== 'flung' && i.state !== 'squash' && i.state !== 'drop' && reach(i.x, i.y));
    const rock = d.bomb.state === 'fly' && Math.hypot(d.bomb.x - x, d.bomb.y - (p.pos.y + .9)) < 2.4;
    out.spinHeld = (imp || rock) && !bot.spin;
    if (flickNear && ground) out.jumpHeld = !bot.jump;
    bot.spin = out.spinHeld;
    bot.jump = out.jumpHeld;
    return out;
  };
  const initialBot = { ...bot };
  const partThree = r.frame, deathsBefore = p.totalDeaths, errors = [];
  // What parts one and two saw (an idle rider on the deck, a blow that tilts the stage, the warps' moves)
  // must not count toward the fight's own record.
  worstRho = 0; flicks.length = 0;
  Object.assign(feet, { walked: 0, rode: 0, mounts: 0, dismounts: 0 });
  Object.assign(heave, { caught: null, downAt: null, top: -Infinity }); Object.assign(drop, { landed: null, rest: null });
  for (const set of Object.values(seen)) set.clear();
  try {
    for (let i = 0; i < 60 * 300 && p.state !== 'finished'; i++) d = step(pilot());
  } catch (e) { errors.push(String(e)); }
  d = boss.diagnostics;
  const report = { frames: r.frame, seconds: time(), fightSeconds: round((r.frame - partThree) * dt), state: p.state,
    deaths: p.totalDeaths - deathsBefore, health: d.health, round: d.round, defeated: d.defeated, killer, stops, feet,
    worstRho: round(worstRho), heave: { ...heave, top: round(heave.top) }, float: JSON.parse(floated), drop: { ...drop, finished: time() }, flicks, moves: Object.fromEntries(Object.entries(seen).map(([n, set]) => [n, [...set]])), errors, events };
  await writeFile(process.env.CALDERA_REPORT ?? join(tmpdir(), 'caldera-titan.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ ...report, events: events.length }, null, 2));

  assert.deepEqual(errors, []);
  assert.equal(p.state, 'finished', 'his fall finishes the level');
  assert.equal(d.defeated, true); assert.equal(d.health, 0); assert.equal(d.round, 3);
  assert.ok(report.deaths <= 2, `a rider who reads his blows survives the fight (${report.deaths} deaths)`);
  assert.ok(report.fightSeconds < 240, `the fight is over in four minutes (${report.fightSeconds} s)`);
  // Eight stomps took him to his last point, and three rocks spun back into his face took that. (A death gives
  // a round's points back and they are struck again, so count the blows that took him to a new low.)
  const hits = events.filter(e => 'hit' in e), stomps = hits.filter(e => !e.rock), rocks = hits.filter(e => e.rock);
  assert.equal(smacks.size, 8, 'every hand hit resulted in a slap');
  assert.ok(smacks.get(7) > smacks.get(8)+.25 && smacks.get(7) > smacks.get(6)+.55,
    'a grazing hit across the brow and a lower blow at the end of the round');
  assert.ok(smacks.get(1) < smacks.get(2)-.33, 'finish the last throw with the heel of the hand under the cheek');
  assert.ok(glares >= 11, 'all eight stomps and three rock hits drew angry reactions');
  assert.ok(snorts >= 3, 'each volley starts with a sneeze');
  assert.ok(wipeViews >= 16, 'carried the touch camera into the last round');
  assert.ok(waves.every(count => count >= 2), 'both waves in both rounds were wiped and dropped');
  assert.ok(lowHops > 0, 'the ride included low board airs');
  assert.ok(knockdowns > 0, 'the rider went down inside the pipe');
  const lows = list => list.filter((e, i) => list.slice(0, i).every(h => h.hit > e.hit)).map(e => round(e.hit));
  assert.deepEqual(lows(stomps), [8, 7, 6, 5, 4, 3, 2, 1], `eight stomps (${JSON.stringify(stomps.map(e => e.hit))})`);
  assert.deepEqual(lows(rocks), [.67, .33, 0], `three rocks (${JSON.stringify(rocks.map(e => e.hit))})`);
  // Every stomp landed on the back of a hand he left lying flat, the rider on it within the hit test's own reach
  // (stood on it, or slammed onto it).
  const onFlat = e => e.window === 'back' && !!e.flat && e.rider[0] + .5 > e.flat[0] && e.rider[0] - .5 < e.flat[1] &&
    e.rider[1] > e.flat[2] - .6 && e.rider[1] < e.flat[2] + 1.2;
  assert.ok(stomps.every(onFlat), `each stomp on the back of a flat hand (${JSON.stringify(stomps)})`);
  // Both broods were beaten, not outwaited.
  assert.deepEqual(d.broodDone, [true, true], 'the brood of rounds two and three beaten');
  assert.equal(d.broodTimeouts, 0, 'no wave ran out its time');
  // Every round threw the blows that belong to it, and none from another round.
  for (const n of [1, 2, 3]) for (const move of MOVES[n]) assert.ok(seen[n].has(move), `round ${n}: ${move}`);
  for (const n of [1, 2, 3]) for (const move of seen[n]) if (!SHARED.has(move))
    assert.ok(!Object.entries(MOVES).some(([m, list]) => +m !== n && list.includes(move)), `round ${n} threw ${move}`);
  // On and off the board: he walked the decks, rode the pipe, and took and left the board by himself.
  assert.ok(feet.walked > 60 && feet.rode > 60, `walked and rode (${JSON.stringify(feet)})`);
  assert.ok(feet.mounts >= 1 && feet.dismounts >= 1, `took and left the board (${JSON.stringify(feet)})`);
  // The stage is thrown about but stays a pipe that can be ridden: it never goes over.
  assert.ok(worstRho > .15 && worstRho < .45, `tilt ${worstRho}`);
  // The heave was caught, and the catch knocked the rider down; its flight floated him, but kept him on the stage.
  assert.ok(heave.caught !== null && heave.downAt !== null && heave.downAt - heave.caught < 2.6, `the catch knocks him down (${JSON.stringify(heave)})`);
  assert.ok(heave.top < 19, `the float keeps him under the stage's end walls (${round(heave.top)} m)`);
  assert.ok(shots >= 2, 'checked a follow-through on successive flicks');
  // The flick's mark followed him into the bowl (a rider who sits in the pipe is not safe from it).
  assert.ok(flicks.length >= 2 && flicks.some(x => Math.abs(x) < LIP), `flicks laid in the bowl (${flicks})`);
  // The stage was dropped onto the rock below, came to rest there, and the results waited a beat after that.
  assert.ok(drop.landed !== null && drop.rest !== null && drop.rest >= drop.landed, `the stage landed and settled (${JSON.stringify(drop)})`);
  assert.ok(report.drop.finished - drop.rest >= 5.68, `a beat before the results (${JSON.stringify(report.drop)})`);
  assert.equal(JSON.stringify(r.TUNING), tuning, 'the pilot is input only');
  // The pilot evades his finger. Play through the second round's waves,
  // restart at that checkpoint and stand still for a real hit. Test the
  // same held projection, crack and interpolation the game draws.
  const { CrackedDisplay } = await r.server.ssrLoadModule('/src/crackedDisplay.ts');
  globalThis.Image.prototype.decode ??= () => Promise.resolve(); // The headless DOM has no image decoder.
  const glass = new CrackedDisplay();
  const camera = new r.THREE.PerspectiveCamera(49, 16/9, .17, r.source.atmosphere.drawDistance);
  p.respawn(l, true);
  p.warpCheckpoint(l, 1);
  for (let i = 0; i < 60 * 90 && !boss.diagnostics.broodDone[0]; i++) r.tick(pilot());
  assert.ok(boss.diagnostics.broodDone[0]);
  p.respawn(l);
  p.cam = camera;
  let flight, onGlass = 0, flash = 0, lockedFov, revealFov = 0;
  const release = ['head', 'lowerarm_l', 'hand_l'].map(id => ({
    joint: boss.rig.bone(id), prior: arm.clone(), limit: id === 'lowerarm_l' ? .166 : .105,
  }));
  let turns = 0;
  const onDeath = p.onDeath;
  p.onDeath = () => {
    assert.equal(boss.diagnostics.move, 'flick');
    lockedFov = camera.fov;
    flight = p.beginLensRun(camera.position, camera.getWorldDirection(head));
    assert.ok(flight);
    assert.ok(flight.watchSeconds >= 5.3, 'the last laugh plays out on the glass');
    p.holdDeathPresentation(flight.watchSeconds);
    glass.begin(flight, camera);
  };
  for (let i = 0; i < 60 * 12; i++) {
    p.beginFixedStep(); r.tick({});
    const alpha = (i % 4) * .25;
    p.applyRenderInterpolation(alpha);
    if (p.state === 'dead') {
      boss.present(alpha);
      lens.hold(camera, boss, dt, p.lensNearLimit);
      if (boss.snap.visible) {
        assert.ok(flight.elapsed < .18, 'only the contact gets a spark');
        flash++;
      }
      if (flight.elapsed < 3) assert.equal(camera.fov, lockedFov, 'no zoom while the skull is on the lens');
      else if (flight.elapsed < flight.watchSeconds) revealFov = camera.fov;
      // The flick ends while the glass covers most of Luke. Track
      // the elbow too. The wrist can hold still while the cuff flips.
      if (flight.elapsed > .81 && flight.elapsed < 1.8) {
        for (const { joint, prior, limit } of release) {
          joint.getWorldQuaternion(arm);
          if (turns) assert.ok(arm.angleTo(prior) < limit, `${joint.name} jolted behind the glass at ${flight.elapsed}s`);
          prior.copy(arm);
        }
        ++turns;
      }
      if (flight.elapsed > 1.87 && flight.elapsed < 3.81) {
        // Bone Man slides down the glass. Both brow arches need to
        // stay on screen through the wink and the first big laugh.
        const { rig } = boss;
        intoPipe.copy(rig.object.parent.matrixWorld).invert().premultiply(boss.frameInverse);
        for (const side of [-1,1]) {
          point.set(side*1.51,3.02,2.42).multiplyScalar(rig.size).applyMatrix4(rig.bone('head').matrixWorld)
            .applyMatrix4(intoPipe).project(camera);
          assert.ok(Math.abs(point.x) < .94 && Math.abs(point.y) < .94, `brow off screen at ${flight.elapsed}s`);
        }
      }
      assert.equal(p.holdingBossDeath, false, 'only the cracked display drives the flick fade');
      glass.frame(camera);
      p.holdLensRunToShot(camera, alpha);
      if (flight.hitAge > .5) assert.equal(boss.diagnostics.move, 'idle', 'no follow-up grab behind the glass');
      if (flight.hit && flight.hitAge < .5) {
        const skull = p.headM.getWorldPosition(head).project(camera);
        assert.ok(Math.abs(skull.z) < 1, `flicked skull clipped at near ${camera.near}`);
        onGlass++;
      }
    } else {
      lens.restore(camera);
      lens.apply(camera, boss, p.pos, dt, i === 0 || !!flight);
    }
    p.restoreRenderPose();
    if (flight && p.state !== 'dead') break;
  }
  assert.ok(turns > 50, 'check the arm through the handover to laughter');
  assert.ok(revealFov > 27, 'return to the laugh after the slide');
  assert.ok(flash > 2, 'show the contact as the flick launches the rider');
  assert.ok(onGlass >= 28, 'skull visible throughout the hold');
  assert.equal(glass.diagnostics.impacts, 1);
  assert.equal(p.lensNearLimit, undefined);
  assert.ok(camera.near >= 4 && boss.diagnostics.round === 2, 'checkpoint restores the stage shot');
  lens.restore(camera);
  assert.equal(camera.near, .17);
  console.log('PASS A real flick reaches the held camera, cracks it once and returns to the stage.');
  // Miss the spin. Luke can finish the burst and laugh without charging
  // another shot while the rider is down.
  p.onDeath = onDeath;
  p.respawn(l, true);
  for (let i = 0; i < 3; ++i) p.warpCheckpoint(l, 1);
  for (let i = 0; i < 60 * 20 && p.state !== 'dead'; ++i) r.tick({});
  assert.equal(p.state, 'dead');
  assert.equal(boss.diagnostics.move, 'volley');
  let afterMiss = 0;
  while (p.holdingBossDeath && afterMiss < 60 * 6) {
    r.tick({});
    ++afterMiss;
    assert.ok(['off', 'boom'].includes(boss.diagnostics.bomb.state), 'no new shot over the laugh');
  }
  assert.ok(afterMiss * dt >= 5.3);
  console.log('PASS Luke holds the reaction after a missed return.');
  // Isolate the attack the pilot evades. Use the existing stops to place
  // the player. Skip the brood and first toss, then play without input.
  for (const stop of [3, 1, 2]) {
    p.respawn(l, true);
    for (let i=0; i<stop; ++i) p.warpCheckpoint(l, 1);
    boss.debugRound(3);
    boss.broodDone[3] = true;
    boss.pattern = 1;
    let high = 0, seen = false, thrown = false;
    const reaction = new Set();
    for (let i=0; i<60*7; ++i) {
      r.tick({});
      if (boss.diagnostics.move !== 'sneeze') {
        if (seen) break;
        continue;
      }
      seen = true;
      high = Math.max(high, p.pos.y);
      if (p.state === 'air' && p.vVel > 14) thrown = true;
      if (p.state === 'air') {
        reaction.add(p.animationClipHint);
        assert.equal(p.launchCameraPresentation, null, 'the gust leaves the camera on the arena');
      }
      assert.notEqual(p.state, 'dead', 'the gust is a shove');
    }
    assert.ok(seen);
    assert.equal(thrown,stop === 3,'the gust lifts only the rider inside the pipe');
    if (stop === 3) {
      assert.ok(high > DECK && Math.abs(p.pos.x) > LIP, 'blown out of the bowl');
      assert.ok(reaction.has('player.launch-rise') && reaction.has('player.launch-gather'), 'wind up, kick and gather');
    } else assert.ok(Math.abs(p.pos.x) >= LIP && p.grounded, 'perched safely on the deck');
    assert.equal(boss.pipePose.gust, null, 'touchdown releases the airborne pose');
  }
  console.log('PASS The sneeze blows a rider out of the bowl and leaves both decks safe.');
  // Drop into the first planted fist early, before the hand has
  // lifted. The knockdown starts on the ramp and must stay on the
  // curved playable surface, never the flat foundation underneath.
  const { titanSurfaceY } = await r.server.ssrLoadModule('/src/boss/titanEncounter.ts');
  Object.assign(bot, initialBot);
  p.respawn(l, true);
  let bounced = 0;
  for (let i = 0; i < 60 * 24; ++i) {
    p.beginFixedStep();
    r.tick(pilot());
    if (boss.diagnostics.move !== 'punch') {
      if (bounced) break;
      continue;
    }
    if (p.isBailing && p.grounded && Math.abs(p.pos.x) < LIP) {
      const floor = titanSurfaceY(p.pos.x);
      assert.ok(p.pos.y >= floor - .15, `the shove leaves the rider on the pipe (${p.pos.y} vs ${floor})`);
      bounced++;
    }
  }
  assert.ok(bounced > 24, 'early drop-in exercised the planted fist and its knockdown');
  console.log('PASS An early drop into the fist stays on the playable face.');
  // Roll up to the west coping and wait through the whole centre punch.
  // The rider must stay in the stall through the impact and the rebound.
  p.respawn(l, true);
  boss.debugRound(1);
  boss.pattern = 2;
  boss.firstHammer = false;
  let perched = 0;
  for (let i = 0; i < 60 * 7; ++i) {
    p.beginFixedStep();
    r.tick({ moveX: !p.freeSkate && p.pos.x < -LIP - .005 ? 1 : 0 });
    const d = boss.diagnostics;
    if (d.move !== 'punch' || d.moveT < d.windup) continue;
    checkFingers();
    assert.ok(p.lipStallT > 0 && Math.abs(p.pos.x + LIP) < .01 && !p.isBailing && p.state === 'ride',
      'the centre strike leaves the rider perched on the left lip');
    ++perched;
  }
  assert.ok(perched > 90, 'waited out the fist on the coping');
  console.log('PASS A rider can wait on the left lip through the centre punch.');
  // The free hand also has a sideways attack if the rider lingers on
  // the outer deck. Reach across the red strip without sweeping the
  // safe lip or folding the fingers through the end stop.
  for (const escape of [false,true]) {
    p.respawn(l,true);
    p.warpCheckpoint(l,1);
    boss.debugRound(2);
    boss.broodDone[2] = true;
    boss.loiter = 1.83;
    p.pos.set(END-1.825,DECK+.01,0);
    let swept = false, down = false, spark = false, gap = Infinity;
    let slide = 0, scuff = false;
    for (let i=0;i<60*6;i++) {
      p.beginFixedStep();
      r.tick({ moveX: escape && i>=112 && i<161 ? -1 : 0 });
      const { kind, t, windup } = boss.move;
      if (kind !== 'swat') {
        if (swept) break;
        continue;
      }
      for (const alpha of [.5,1]) {
        boss.present(alpha);
        const { rig } = boss;
        rig.bone('middle_03_l').getWorldQuaternion(wrist);
        if (swept) assert.ok(previous.angleTo(wrist) < .42, 'unfurl the pad continuously on the side swipe');
        previous.copy(wrist);
        swept = true;
        spark ||= boss.snap.visible;
        down ||= p.state === 'dead';
        scuff ||= boss.gust.visible;
        if (p.state === 'dead') {
          // Only the drawing is thrown off balance. A second draw at
          // the same time must see the same boots and shoulder.
          fixedTurn.copy(p.group.quaternion);
          fixedPosition.copy(p.group.position);
          p.applyRenderInterpolation(alpha);
          p.headM.getWorldPosition(head);
          slide = Math.max(slide,p.pos.x-head.x);
          p.restoreRenderPose();
          p.applyRenderInterpolation(alpha);
          assert.ok(head.distanceTo(p.headM.getWorldPosition(point)) < 1e-5, 'repeated swipe pose drift');
          p.restoreRenderPose();
          assert.ok(fixedPosition.equals(p.group.position) && fixedTurn.equals(p.group.quaternion),
            'drawing the skid must restore the body');
        }
        if (t-windup >= .079 && t-windup <= .12) {
          const middle = rig.palmShadows.fingers[8];
          assert.ok(middle.y > DECK+3.56, 'the middle finger springs clear to reveal the rider');
        }
        for (const pad of rig.palmShadows.fingers.slice(0,15)) {
          const top = DECK+(pad.x > END-.5 ? 1 : 0);
          assert.ok(pad.x > END || pad.y > top || Math.abs(pad.z) > 3,
            'roll over the end stop without clipping it');
          if (t >= windup && t-windup < .14) {
            const x = escape ? LIP : END-4;
            gap = Math.min(gap, point.set(x,DECK+2,0).distanceTo(pad));
          }
        }
      }
    }
    assert.ok(swept && (escape ? gap > 2 : gap < 1.72), 'the swipe reaches the outside of the deck and spares the coping');
    assert.equal(down,!escape);
    assert.equal(spark,!escape, 'only a hit earns a glint');
    assert.equal(scuff,!escape, 'kick up wet moss on landing');
    if (!escape) assert.ok(slide > 1.7, 'the shoulder leads a fall along the deck');
  }
  console.log('PASS The side swipe catches a camper and clears a rider on the lip.');
  console.log('PASS Monkey Luke in the boss slot and its side-on stage, a blow for an idle rider, the round and finale stops, and an input-only win on foot and on the board over all three rounds, both broods and the finale.');
}, { modulePath: '/src/levels/caldera-vert.ts', source: m => m.CALDERA_VERT_LEVEL, levelId: ID, endlessDeaths: true, maxFrames: 40000 });

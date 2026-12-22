import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

const bank = async name => JSON.parse(gunzipSync(await readFile(new URL(`../public/motion-study/${name}/motion.json.gz`, import.meta.url))));
const [skate, jak] = await Promise.all([bank('skate'), bank('jak')]);
const trace = process.argv.includes('--trace');

await withSkateRuntime(async ({server, scene, level, Player, CONST, TUNING, THREE}) => {
  const {PlayableSkateMotion} = await server.ssrLoadModule('/src/skateReferenceLab/playableMotion.ts');
  const {createCharacterAnimationRuntime} = await server.ssrLoadModule('/src/characterAnimationRuntime.ts');
  const {RigBinding, createPlayerStarterAnimationSuite} = await server.ssrLoadModule('/src/animation/index.ts');
  const {createJakDirectSuite, JAK_DIRECT_PHYSICS} = await server.ssrLoadModule('/tools/jak-direct-motion.ts');
  const {evaluateSkateboardSurfaceHeight} = await server.ssrLoadModule('/src/skateboard/model.ts');
  // Same lane and physics for the library overlay, the native rig and a rider who never presses Spin.
  const players = [new Player(scene), new Player(scene), new Player(scene)];
  const [player, native, coasting] = players;
  const rigs = [player, native];
  const runtimes = players.map((p, i) => {
    const rig = RigBinding.fromSculptRuntime(p.animationRig.root).definition;
    const base = createPlayerStarterAnimationSuite(rig);
    return createCharacterAnimationRuntime(p, i === 0 ? createJakDirectSuite(base, rig, jak) : base);
  });
  player.onFootJumpStudy = {...JAK_DIRECT_PHYSICS, flip: true};
  const source = new PlayableSkateMotion(player, skate, {continuousTransitions:true});
  const dt = CONST.fixedStep;
  const spinFrames = Math.round(TUNING.spinDuration / dt);
  const press = {spinPressed: true, spinHeld: true};
  const vector = (...args) => new THREE.Vector3(...args);
  const deg = THREE.MathUtils.radToDeg;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const sides = ['left', 'right'];
  const heading = board => {
    board.updateWorldMatrix(true, false);
    const nose = vector(0,0,1).transformDirection(board.matrixWorld);
    return Math.atan2(nose.x, nose.z);
  };
  const sample = p => {
    const board = p.boardG, s = board.userData.settings, k = s.overallScale;
    p.applyRenderInterpolation(.5);
    const midYaw = heading(board);
    p.restoreRenderPose();
    p.group.updateMatrixWorld(true);
    assert.ok(p.bodyGroup.visible && board.visible, 'spin hid rider or deck');
    // Compare in deck space so a clean rotation doesn't register as a jump in the rider pose.
    const local = name => board.worldToLocal(p.riderG.getObjectByName(name).getWorldPosition(vector()));
    const feet = sides.map(side => local('socket-foot-' + side));
    const gaps = feet.map(f => f.y - (s.boardToGroundDistance + evaluateSkateboardSurfaceHeight(s, f.x/k, f.z/k)) * k);
    // The wrist pivot is well above the glove. Measure the actual vertices against the flat floor.
    const hands = sides.map(side => new THREE.Box3().setFromObject(p.riderG.getObjectByName('wrist-' + side), true).min.y - p.pos.y);
    const wrists = sides.map(side => local('wrist-' + side));
    return {head: local('head'), hips: local('hips'), yaw: heading(board), midYaw, feet, gaps, hands, wrists,
      motion: p.groundSpinMotion, spinning: p.spinning};
  };
  const step = (keys = {}) => {
    for (const p of players) {
      const input = makeInput(p === coasting ? {...keys, spinPressed: false, spinHeld: false} : keys);
      p.rawInput = input;
      p.step(dt, input, level);
      p.commitRenderStep(level);
    }
    level.update(dt);
    assert.ok(player.pos.distanceTo(native.pos) < 1e-8);
    for (const key of ['speed','state','stance','grounded','freeSkate','vVel','spinTimer','spinCd','flipT'])
      assert.equal(player[key], native[key], key);
    if (player.freeSkate && player.grounded) {
      assert.ok(player.pos.distanceTo(coasting.pos) < 1e-8, 'spin changed travel');
      for (const key of ['speed','state','stance','vVel','points','comboPoints','comboMult','trickSpeedBoost'])
        assert.equal(player[key], coasting[key], `spin changed ${key}`);
    }
  };
  const reset = (stance, mounted) => {
    source.setActive(false);
    players.forEach((p, i) => {
      p.enterLevel('ground-spin');
      p.respawn(level,true,true,{position:vector(0,.02,0),heading:vector(0,0,-1)});
      runtimes[i].restart();
      p.freeSkate = p.airFromSkate = mounted;
      p.skateMountT = -1;
      p.sidePose = p.deckPose = p.skatePose = mounted ? 1 : 0;
      p.stance = stance;
      p.grounded = true;
      p.state = 'ride';
      p.speed = mounted ? 12 : 0;
      p.camDir.set(0,0,-1);
    });
    source.setActive(true);
    for (let i = 0; i < (mounted ? 60 : 20); i++) step();
  };
  const travel = (a, b) => Math.max(...a.map((v, i) => v.distanceTo(b[i])));
  const checkSpin = (label, variant, [start, ...frames]) => {
    const low = variant === 1 || variant === 3;
    let prev = start, turn = 0, touches = 0;
    for (const [f, pose] of frames.entries()) {
      const context = `${label} frame ${f}`;
      const {motion, head, hips, wrists, feet, hands, gaps} = pose;
      const delta = deg(wrap(pose.yaw - prev.yaw));
      const halfway = deg(wrap(pose.midYaw - prev.yaw));
      const footStep = travel(feet, prev.feet);
      const wristStep = travel(wrists, prev.wrists);
      const headStep = head.distanceTo(prev.head);
      const boundary = f === 0 || f === spinFrames - 1 || f === spinFrames;
      if (trace) {
        const numbers = [delta, head.y, hips.y, headStep, wristStep, footStep, ...gaps, ...hands, motion?.contact ?? 0];
        console.log(context, numbers.map(n => n.toFixed(3)).join(' '), motion?.dragHand ?? '-');
      }
      assert.equal(pose.spinning, f < spinFrames, `${context} attack window`);
      assert.ok(Math.abs(halfway - delta/2) < 1, `${context} deck jumped between fixed steps`);
      assert.ok(footStep < .06 && gaps.every(g => Math.abs(g) < .05), `${context} lost footing`);
      assert.ok(Math.min(...hands) > -.01, `${context} glove went through floor`);
      if (boundary) assert.ok(headStep < .1 && wristStep < .16 && Math.abs(delta) < 5, `${context} snapped into or out of spin`);
      if (f < spinFrames) {
        assert.equal(motion?.variant, variant, `${context} wrong spin`);
        assert.ok(Math.abs(motion.phase - (f+1)/spinFrames) < 1e-6, `${context} phase drift`);
        assert.ok(delta > (f === 0 ? -.5 : 0) && delta < 33, `${context} irregular deck rotation`);
        turn += delta;
        // Once the source ride has blended out both soles should be planted over the trucks.
        if (motion.phase > .35) assert.ok(footStep < .01 && gaps.every(g => Math.abs(g) < .015),
          `${context} feet slid on deck`);
        if (low && motion.contact >= .9) {
          const drag = sides.indexOf(motion.dragHand);
          assert.ok(hands[drag] < .02 && hands[1-drag] > .5, `${context} missed the floor`);
          assert.ok(Math.abs(wrists[drag].x) > .25 && head.y < 1.5 && hips.y < .9, `${context} expected low reach beside board`);
          touches++;
        }
        if (!low) assert.ok(Math.min(...hands) > .5 && head.y > 1.8, `${context} expected upright spin`);
      } else {
        assert.equal(motion, null, `${context} spin did not release`);
        assert.ok(Math.abs(deg(wrap(pose.yaw - start.yaw))) < 4, `${context} deck overshot its heading`);
      }
      prev = pose;
    }
    assert.ok(Math.abs(turn-360) < 2, `${label} did not complete one turn`);
    if (low) assert.ok(touches >= 3, `${label} expected sustained hand contact`);
    return frames[Math.floor(spinFrames/2)].wrists;
  };

  reset(1, false);
  step(press);
  assert.ok(player.spinning && !player.freeSkate, 'on-foot spin never started');
  for (const p of rigs) assert.equal(p.groundSpinMotion, null, 'on-foot spin used skate pose');

  // Interrupt the running mount seven ticks after commitment, while
  // the trailing foot is still in the air. The attack turns immediately.
  for (const stance of [-1, 1]) {
    reset(stance, false);
    for (let f = 0; f < 50; f++) step({moveY: 1});
    const hold = {moveY: 1, jumpHeld: true};
    for (let f = 0; f < 60 && !player.freeSkate; f++) step({...hold, jumpPressed: f === 0});
    for (let f = 1; f < 7; f++) step(hold);
    assert.equal(source.phase, 'mount');
    assert.equal(player.stance, stance);
    let prev = sample(player);
    for (let f = 0; f < spinFrames; f++) {
      step(f === 0 ? {...hold, ...press} : hold);
      const pose = sample(player), delta = deg(wrap(pose.yaw - prev.yaw));
      assert.ok(pose.spinning && !pose.motion, 'mount attack consumed a ground spin');
      assert.ok(Math.abs(delta - 360/spinFrames) < 2 && Math.abs(deg(wrap(pose.midYaw - prev.yaw)) - delta/2) < 1,
        `mount spin frame ${f} interrupted the turn (${delta} degrees)`);
      assert.ok(pose.head.distanceTo(prev.head) < .16 && travel(pose.wrists, prev.wrists) < .32 &&
        travel(pose.feet, prev.feet) < .2, `mount spin frame ${f} snapped`);
      prev = pose;
    }
    step(hold);
    assert.ok(!player.spinning && source.sourceName, 'mount spin did not release back into skating');
  }

  reset(1, true);
  for (const p of players) {
    p.chargeTimer = .4;
    p.chargedJump(dt);
    p.pos.y += 12;
    p.prevPos.copy(p.pos);
  }
  step(press);
  assert.ok(player.state === 'air' && player.flipT > 0, 'airborne Spin did not start a flip');
  for (const p of rigs) assert.equal(p.groundSpinMotion, null, 'airborne flip used skate spin');

  if (trace) console.log('rig stance variant frame yawStep headY hipsY headStep wristStep footStep gapL gapR gloveL gloveR contact dragHand');
  for (const stance of [1, -1]) {
    reset(stance, true);
    const poses = rigs.map(() => []);
    for (const variant of [0, 1, 2, 3]) {
      const frames = rigs.map(p => [sample(p)]);
      for (let f = 0; f < 36; f++) {
        // Extra presses during the attack and cooldown must not advance the sequence.
        step(f === 0 || f === 9 || f === 22 ? press : {});
        rigs.forEach((p, i) => frames[i].push(sample(p)));
      }
      assert.equal(source.diagnostics.nativeOwner, null);
      assert.ok(source.sourceName, 'skating source did not resume');
      frames.forEach((track, i) => {
        const label = `${i ? 'native' : 'D'} stance ${stance} variant ${variant}`;
        poses[i].push(checkSpin(label, variant, track));
      });
    }
    for (const [windmill, tail, hook, nose] of poses) {
      assert.ok(travel(windmill, hook) > .2, 'upright poses are indistinguishable');
      assert.ok(travel(tail, nose) > .2, 'low poses are indistinguishable');
    }
    step(press);
    for (const p of rigs) assert.equal(p.groundSpinMotion?.variant, 0, 'sequence did not wrap');
  }
  console.log('Ground spins passed on both rigs and stances.');
  source.dispose();
  runtimes.forEach(runtime => runtime.dispose());
}, {levelEntry:{id:'ground-spin',name:'Ground spin',data:{v:1,name:'Ground spin',spawn:[0,.02,0],killY:-30,
  components:[{t:'platform',p:[0,-.5,0],s:[400,1,2000],edgeGrinding:false},{t:'gate',p:[0,0,-900]}]}}});

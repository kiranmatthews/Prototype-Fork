import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'vite';
import * as THREE from 'three';

const harness = await readFile(new URL('./test-crouch-jump-slam.mjs', import.meta.url), 'utf8');
new Function('noop', harness.slice(harness.indexOf('function installHeadlessDom()'), harness.indexOf('\nconst held')) + '\ninstallHeadlessDom();')(() => {});
const server = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true } });
const warn = console.warn, error = console.error;
console.warn = (...args) => { if (!/failed|GLB|procedural skateboard/i.test(String(args[0]))) warn(...args); };
console.error = (...args) => { if (!/failed|GLB|procedural skateboard/i.test(String(args[0]))) error(...args); };
try {
  const { Player } = await server.ssrLoadModule('/src/player.ts');
  const { Level } = await server.ssrLoadModule('/src/level.ts');
  const a = await server.ssrLoadModule('/src/animation/index.ts');
  const { createCharacterAnimationRuntime } = await server.ssrLoadModule('/src/characterAnimationRuntime.ts');
  const { FootstepContacts, FootstepAudio, FOOTSTEP_BANKS, footstepSound, footstepSurface } = await server.ssrLoadModule('/src/footstepAudio.ts');
  const { sfx } = await server.ssrLoadModule('/src/audio.ts');
  const { TUNING } = await server.ssrLoadModule('/src/tuning.ts');
  const originalTuning = JSON.stringify(TUNING);

  const contacts = new FootstepContacts();
  assert.deepEqual(contacts.sample([.006, .006]), [], 'standing must not produce a step');
  for (const height of [.08, .2, .1, .04]) assert.deepEqual(contacts.sample([height, .006]), []);
  assert.deepEqual(contacts.sample([.006, .006]), ['left']);
  for (let i = 0; i < 100; i++) assert.deepEqual(contacts.sample([.006 + (i % 2) * .001, .006]), [], 'planted jitter repeated a step');
  contacts.sample([.006, .25]); contacts.sample([.1, .15]); contacts.sample([.25, .08]);
  assert.deepEqual(contacts.sample([.3, .09]), ['right'], 'floating authored jog must fire at its downstroke minimum');
  // One full-speed stride of the starter suite as it was drawn: left sole, right sole, the body's bounce. The bounce turns upward on the
  // eighth frame, while the right leg is still swinging down. The sole brakes on the tenth, and goes on falling to its low on the twelfth.
  const braked = new FootstepContacts(), calls = [];
  for (const [frame, [left, right, bounce]] of [[.3594, .4577, .0745], [.3666, .4307, .0710], [.3803, .3879, .0641], [.4016, .3338, .0542],
    [.4254, .2742, .0418], [.4410, .2124, .0274], [.4418, .1608, .0118], [.3993, .1134, .0044], [.3293, .0752, .0204], [.2638, .0682, .0355],
    [.2296, .0565, .0488], [.2218, .0514, .0599], [.2409, .0583, .0682]].entries())
    for (const side of braked.sample([left, right], false, true, bounce)) calls.push([frame, side]);
  assert.deepEqual(calls, [[11, 'right']], 'the body bouncing up under a falling leg is not the end of its stroke');
  contacts.reset();
  assert.deepEqual(contacts.sample([.006, .006]), [], 'teleport replayed a pending foot');
  assert.deepEqual(contacts.sample([NaN, .006]), []);
  assert.equal(footstepSurface('snow', 'frost ice'), 'ice');
  assert.equal(footstepSurface('snow', 'snow powder'), 'snow');
  assert.equal(footstepSurface('generic', 'bridge-timber'), 'wood');
  assert.equal(footstepSurface('generic', 'boardwalk'), 'wood');
  assert.equal(footstepSurface('generic', 'nightworks-basalt'), 'stone');
  for (const surface of ['wood', 'stone', 'grass', 'ice', 'metal', 'generic'])
    assert.equal(footstepSound(surface, 'run', 0), (surface==='generic'?'concrete':surface)+'.run0', 'material run bank');
  const originalGrass=FOOTSTEP_BANKS.grass,originalWood=FOOTSTEP_BANKS.wood;
  FOOTSTEP_BANKS.grass = { walk: ['grass-walk-a', 'grass-walk-b'], run: ['grass-run'] };
  assert.equal(footstepSound('grass', 'walk', 3), 'grass-walk-b');
  assert.equal(footstepSound('grass', 'run', 9), 'grass-run');
  FOOTSTEP_BANKS.wood = { walk: [] };
  assert.equal(footstepSound('wood', 'walk', 0), 'concrete.walk0');
  const sounds = [];
  sfx.play = (...args) => sounds.push({ args, channel: sfx.emitterChannel });
  const first = new FootstepAudio(), second = new FootstepAudio();
  first.play('left', 'grass', .2); first.play('right', 'grass', 1); second.play('left', 'grass', .2);
  assert.deepEqual(sounds.map(s => s.args[0]), ['grass-walk-a', 'grass-run', 'grass-walk-a']);
  assert.ok(sounds.every(s => s.args[2] === 1), 'cadence must never pitch-stretch the foley');
  assert.equal(new Set(sounds.map(s => s.channel)).size, 3, 'feet/players share a debounce channel');
  FOOTSTEP_BANKS.grass=originalGrass; FOOTSTEP_BANKS.wood=originalWood;

  const level = new Level(new THREE.Scene(), { id: 'footstep-test', name: 'Footsteps', data: {
    v: 1, name: 'Footsteps', spawn: [0, .02, 0], killY: -30,
    components: [{ t: 'platform', p: [0, -.5, 0], s: [1000, 1, 1000], tex: 'grass' }, { t: 'gate', p: [450, 0, -450] }],
  } });
  const p = new Player(level.scene);
  p.enterLevel('footstep-test'); p.respawn(level, true);
  await p.preparePresentationAssets();
  const binding = a.RigBinding.fromSculptRuntime(p.animationRig.root);
  const suite = a.createPlayerStarterAnimationSuite(binding.definition);
  const runtime = createCharacterAnimationRuntime(p, suite);
  const v = new THREE.Vector3();
  const heights = () => p.proceduralFootwear.map(({ sole }) => {
    sole.updateWorldMatrix(true, false);
    const points = sole.geometry.getAttribute('position'); let height = Infinity;
    for (let i = 0; i < points.count; i++) height = Math.min(height, v.fromBufferAttribute(points, i).applyMatrix4(sole.matrixWorld).sub(p.renderPosition).dot(p.groundHit.normal) / p.groundHit.normal.y);
    return height;
  });
  let frame = 0, events = [], rendered = [];
  const play = p.footstepAudio.play.bind(p.footstepAudio);
  p.footstepAudio.play = (side, surface, speed) => {
    events.push({ frame, side, surface, speed, heights: heights() }); play(side, surface, speed);
  };
  const physics = () => [p.pos.toArray(), p.walkVelocity.toArray(), p.speed, p.vVel, p.state, p.grounded];
  const render = () => {
    const before = physics();
    p.applyRenderInterpolation(1);
    const h = p.groundHit ? heights() : []; rendered.push({ frame, heights: h });
    p.updateFootstepAudio(); p.restoreRenderPose();
    assert.deepEqual(physics(), before, 'footstep sampling mutated movement');
  };
  const tick = input => { p.step(1 / 60, {moveX:0,moveY:0,...input}, level); level.update(1 / 60); p.commitRenderStep(level); frame++; };
  const reset = () => { p.respawn(level, true); runtime.restart(); frame = 0; events = []; rendered = []; };
  const results = [];
  const judge = (name, steady) => {
    for (const event of steady) {
      const index = event.side === 'left' ? 0 : 1, i = rendered.findIndex(r => r.frame === event.frame);
      const previous = rendered[i - 1].heights[index], before = rendered[i - 2].heights[index], now = event.heights[index];
      const next = rendered[i + 1].heights[index];
      // Judge independently against the shoe's observed minimum, including
      // the frame AFTER playback. No rising-foot event beyond one frame.
      const low = now <= previous + .0003 && now <= next + .0003;
      const afterLow = previous <= before + .0003 && previous <= now + .0003;
      assert.ok(now <= .012 || low || afterLow, JSON.stringify({ name, frame: event.frame, before, previous, now, next }));
      assert.ok(now <= event.heights[1 - index] + .006, `${name}: airborne swing foot sounded`);
    }
  };
  for (const [name, x, y, amount, renderEvery] of [
    ['slow forward', 0, 1, .2, 1], ['walk backward', 0, -1, .333, 1],
    ['walk left', -1, 0, .333, 1], ['run left', -1, 0, 1, 1], ['run right', 1, 0, 1, 1],
    ['run forward', 0, 1, 1, 1], ['run backward', 0, -1, 1, 1],
    ['diagonal blend', Math.SQRT1_2, Math.SQRT1_2, .65, 1],
    ['walk 30fps', 1, 0, .333, 2], ['run 30fps', 1, 0, 1, 2],
  ]) {
    reset();
    for (let i = 0; i < 360; i++) { tick({ moveX: x * amount, moveY: y * amount }); if (i % renderEvery === 0) render(); }
    const steady = events.filter(e => e.frame > 120 && e.frame < 350);
    const expectedSteps = (230 / 60) * 2 / (amount <= 1 / 3 ? 1.3333334 : amount === 1 ? .9333333 / 1.6 : 1 / (1 / 1.3333334 + (1.6 / .9333333 - 1 / 1.3333334) * ((amount - 1 / 3) / (2 / 3))));
    assert.ok(Math.abs(steady.length - expectedSteps) < 2, `${name}: ${steady.length} attacks, expected approximately ${expectedSteps}`);
    assert.ok(steady.some(e => e.side === 'left') && steady.some(e => e.side === 'right'), `${name}: silent foot`);
    assert.ok(steady.every(e => e.surface === 'grass'), `${name}: wrong support material`);
    assert.ok(steady.every((e, i) => !i || e.side !== steady[i - 1].side), `${name}: repeated planted foot`);
    judge(name, steady);
    results.push({ name, steps: steady.length, meanInterval: (steady.at(-1).frame - steady[0].frame) / (60 * (steady.length - 1)) });
  }
  // The starter suite's bounce keeps its own time, 13 radians a second at full pace, so every stride meets it somewhere else: 70 bounces and
  // 29 strides, 1,015 frames, before they stand as they began. The runs above hear a few of those meetings. Hear them all.
  for (const [name, x, y] of [['run left, every bounce', -1, 0], ['run right, every bounce', 1, 0], ['run forward, every bounce', 0, 1]]) {
    reset();
    for (let i = 0; i < 1140; i++) { tick({ moveX: x, moveY: y }); render(); }
    const steady = events.filter(e => e.frame > 120 && e.frame <= 1135);
    assert.ok(Math.abs(steady.length - 58) < 2, `${name}: ${steady.length} attacks in 29 strides`);
    assert.ok(steady.every((e, i) => !i || e.side !== steady[i - 1].side), `${name}: repeated planted foot`);
    judge(name, steady);
    results.push({ name, steps: steady.length, meanInterval: (steady.at(-1).frame - steady[0].frame) / (60 * (steady.length - 1)) });
  }
  for (const multiplier of [.5, 2]) {
    reset(); runtime.setPlaybackSpeedMultiplier(multiplier);
    for (let i = 0; i < 360; i++) { tick({ moveX: 1, moveY: 0 }); render(); }
    const steady = events.filter(e => e.frame > 120);
    assert.ok(Math.abs(steady.length - 4 * 2 * multiplier / (.9333333 / 1.6)) < 2, 'edited animation speed lost step cadence');
    results.push({ name: `animation speed ${multiplier}`, steps: steady.length });
  }
  runtime.setPlaybackSpeedMultiplier(0);
  for (let i = 0; i < 180; i++) { tick({ moveX: 1, moveY: 0 }); render(); }
  assert.equal(events.filter(e => e.frame > 420).length, 0, 'frozen feet made timer-driven sounds');
  runtime.setPlaybackSpeedMultiplier(1);
  const floor = level.groundMeshes.find(mesh => mesh.material?.userData.texKind === 'grass');
  assert.ok(floor);
  for (const [material, expected] of [['bridge-timber', 'wood'], ['rock', 'stone'], ['ice', 'ice']]) {
    floor.material.userData.texKind = material;
    floor.userData.slippy = expected === 'ice'; floor.userData.iceGrip = expected === 'ice' ? .08 : undefined;
    reset();
    for (let i = 0; i < 360; i++) { tick({ moveX: 1, moveY: 0 }); render(); }
    const steady = events.filter(e => e.frame > 120);
    assert.ok(steady.length >= 2 && steady.every(e => e.surface === expected), `${material}: material-aware contacts missing`);
    results.push({ name: material, steps: steady.length });
  }
  floor.material.userData.texKind = 'grass'; floor.userData.slippy = false; delete floor.userData.iceGrip;
  reset();
  for (let i = 0; i < 180; i++) { tick({ moveX: 1, moveY: 0 }); render(); }
  for (let i = 0; i < 180; i++) { tick({ moveX: 0, moveY: 0 }); render(); }
  assert.equal(events.filter(e => e.frame > 240).length, 0, 'idle or stop coast manufactured footsteps');
  const saved = events.length;
  p.snapRenderInterpolation(); render(); assert.equal(events.length, saved, 'snap emitted a step');
  for (const setup of [() => { p.grounded = false; p.state = 'air'; }, () => { p.freeSkate = true; }, () => { p.slideTimer = .5; }, () => { p.state = 'dead'; }]) {
    p.respawn(level, true); setup();
    p.footstepAudio.contacts.sample([.2, .006]);
    p.updateFootstepAudio();
    assert.equal(p.footstepAudio.contacts.feet, null, 'ineligible state retained a queued contact');
  }
  const { contactMaterial } = await server.ssrLoadModule('/src/playerSound.ts');
  for (const [label, expected] of [
    ['office', 'concrete'], ['desert-trail', 'dirt'], ['coast-bedrock', 'stone'], ['custard-sandstone','stone'],
    ['tribal-weave', 'wood'], ['kook-branch-metal', 'metal'], ['country-turf', 'grass'], ['asphalt', 'asphalt'],
    ['treehouse-beach', 'sand'], ['waterslide-fiberglass', 'concrete'], ['snow','snow'],
  ]) assert.equal(contactMaterial({ name: label }), expected, label);
  const support = { mesh: floor, surface: 'grass' };
  for (const [flags, expected] of [
    [{iceWalk: true}, 'ice'], [{sticky: true}, 'mud'], [{trampolineBounce: 3}, 'rubber'],
    [{crate: {metal: true}}, 'metal'], [{crate: {}}, 'wood'], [{beachSand: true}, 'sand'],
  ]) assert.equal(contactMaterial({...support, ...flags}), expected);
  floor.userData.cloudRoad = true;
  assert.equal(contactMaterial(support), 'cloud');
  delete floor.userData.cloudRoad;

  // A diagonal river edge must stay dry outside its triangles and on a bridge above.
  const shore = new THREE.BufferGeometry();
  shore.setAttribute('position', new THREE.Float32BufferAttribute([0,.1,0, 0,.1,4, 4,.1,0],3));
  const river = new THREE.Mesh(shore);
  level.foleyWater.push({ mesh: river, bounds: new THREE.Box3().setFromObject(river) });
  assert.equal(level.wetsFeet(1, 0, 1), true);
  assert.equal(level.wetsFeet(3, 0, 3), false);
  assert.equal(level.wetsFeet(1, 1, 1), false);
  assert.equal(level.wetsFeet(1, -2, 1), false);
  p.pos.set(1, 0, 1);
  assert.equal(p.supportSound({...support, y: 0}), 'water');
  assert.equal(p.supportSound({...support, y: 1}), 'grass');
  level.foleyWater.pop();
  shore.dispose(); river.material.dispose();

  const hands=[];
  const palm=p.footstepAudio.palm.bind(p.footstepAudio);
  p.footstepAudio.palm=(side,material,swim)=>{
    hands.push({side,material,swim,frame});
    palm(side,material,swim);
  };
  reset();
  for(let i=0;i<10;i++){tick({});render();}
  for(let i=0;i<240;i++){
    tick({grabHeld:true,grabPressed:i===0,moveY:i>20?1:0});render();
  }
  assert.ok(hands.filter(x => x.frame > 75).every((x, i, a) => !i || x.side !== a[i - 1].side));
  assert.equal(p.crawling,true);
  assert.ok(hands.length>=3 && hands.every(x=>!x.swim&&x.material==='grass'));
  assert.equal(events.length,0,'crawl emitted shoe contacts');
  results.push({name:'crawl',hands:hands.length});
  const water=new THREE.Mesh(new THREE.PlaneGeometry(160,160).rotateX(-Math.PI/2));
  water.position.y=2;
  level.addSwimmingWater(water,5);
  reset();hands.length=0;
  for(let i=0;i<240;i++){tick({moveY:1});render();}
  assert.ok(hands.every((x, i, a) => !i || x.side !== a[i - 1].side));
  assert.equal(p.swimming,true);
  assert.ok(hands.length>=3 && hands.every(x=>x.swim&&x.material==='water'));
  assert.equal(events.length,0,'swimming emitted shoe contacts');
  results.push({name:'swim',strokes:hands.length});
  water.geometry.dispose();water.material.dispose();
  assert.equal(JSON.stringify(TUNING), originalTuning);
  console.log(JSON.stringify({ result: 'PASS', cases: results, tuningAndPhysicsUnchanged: true }, null, 2));
  runtime.dispose(); level.dispose();
} finally { await server.close(); console.warn = warn; console.error = error; }

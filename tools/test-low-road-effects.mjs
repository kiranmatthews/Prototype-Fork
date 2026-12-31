import assert from 'node:assert/strict';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { build } from 'esbuild';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

// The dust, the skid marks and the sound of a ride down a road, without a picture or a speaker: a real rider on the
// real course, a board turned across the road the way his pose turns it, and an audio clock that is only a number.
const FRAME = 1 / 60;
const source = await build({ entryPoints: [new URL('../src/levels/low-road-coast.ts', import.meta.url).pathname], bundle: true, format: 'esm', platform: 'node', write: false });
const course = Object.values(await import('data:text/javascript;base64,' + Buffer.from(source.outputFiles[0].text).toString('base64'))).find(value => value?.v === 1 && value.spawn);
assert.ok(course, 'the coast road has a level source');
setFlagsFromString('--expose_gc');
const collect = runInNewContext('gc');

/** Just enough of an audio context for the sound to be built in, with settings that really glide. */
class Clock {
  currentTime = 0; sampleRate = 48000; state = 'running'; sources = []; destination = {};
  param(value) {
    const ctx = this; let from = value, to = value, at = 0, tau = 0;
    const now = () => tau ? to + (from - to) * Math.exp(-Math.max(0, ctx.currentTime - at) / tau) : from;
    return { get value() { return now(); }, set value(v) { from = to = v; tau = 0; }, cancelScheduledValues() { from = now(); tau = 0; },
      setTargetAtTime(v, when, glide) { assert.ok(Number.isFinite(v) && glide > 0, 'a setting is a number and glides'); from = now(); to = v; at = ctx.currentTime; tau = glide; } };
  }
  node(extra = {}) { return { connect(to) { this.output = to; return to; }, disconnect() { this.output = null; this.gone = true; }, ...extra }; }
  source(extra) { const node = this.node({ start() { this.started = true; }, stop(when) { this.stopped = when; }, ...extra }); this.sources.push(node); return node; }
  createGain() { return this.node({ gain: this.param(1) }); }
  createBiquadFilter() { return this.node({ frequency: this.param(350), Q: this.param(1) }); }
  createWaveShaper() { return this.node(); }
  createOscillator() { return this.source({ frequency: this.param(440) }); }
  createBufferSource() { return this.source({ playbackRate: this.param(1) }); }
  createBuffer(ears, length, sampleRate) { const data = Array.from({ length: ears }, () => new Float32Array(length)); return { length, sampleRate, getChannelData: ear => data[ear] }; }
  get playing() { return this.sources.filter(source => source.started && !(source.stopped <= this.currentTime)).length; }
}

await withSkateRuntime(async ({ THREE, server, scene, Level, level, player, step }) => {
  const [{ DownhillEffects }, { DownhillSound }, { sfx }, { DEFAULT_SKATEBOARD_SETTINGS: trucks }] = await Promise.all(['downhill/effects', 'downhill/sound', 'audio', 'skateboard/settings'].map(name => server.ssrLoadModule(`/src/${name}.ts`)));
  player.competitionMode = false;
  level.root.updateMatrixWorld(true); level.prepareWorldSolids?.();
  const road = level.downhillRoad, camera = new THREE.PerspectiveCamera(60, 16 / 9, .1, 2000), sun = new THREE.DirectionalLight('#ffd2a0', 4.6);
  assert.ok(road, 'the coast road is a downhill road');
  sun.position.set(48, 26, -83);
  const effects = new DownhillEffects(scene), { marks, dust } = effects;

  // His board, across the road by as much as the slide is deep, and a glove down on the road beside him. As in the
  // game, the board rides under a root that has been moved for the picture and whose matrices have not been made yet,
  // and the glove lies where the last step left it.
  const root = new THREE.Object3D(), board = new THREE.Object3D(), basis = new THREE.Matrix4(), right = new THREE.Vector3(), nose = new THREE.Vector3();
  const drawn = { board }, glove = { down: 0, side: 1, at: new THREE.Vector3() };
  root.add(board);
  const pose = () => {
    const up = player.loopPresentationFrame?.normal ?? THREE.Object3D.DEFAULT_UP, ride = player.downhillMotion?.ride, yaw = (ride?.depth ?? 0) * (ride?.side ?? 1) * 1.45;
    nose.copy(player.axisF).applyAxisAngle(up, -yaw).addScaledVector(up, -nose.dot(up)).normalize(); right.crossVectors(up, nose);
    board.quaternion.setFromRotationMatrix(basis.makeBasis(right, up, nose)); root.position.copy(player.renderPosition);
    glove.down = (ride?.depth ?? 0) > .6 ? 1 : 0; glove.side = ride?.side ?? 1;
    glove.at.copy(player.pos).addScaledVector(player.axisF, -.86).addScaledVector(right.crossVectors(player.axisF, up), .78 * glove.side);
    player.roadPose = { glove };
  };
  const place = (s, u, speed) => {
    const at = road.place(s, u, { x: 0, y: 0, z: 0 }), h = road.heading(s), heading = new THREE.Vector3(Math.sin(h), 0, -Math.cos(h));
    player.respawn(level, true, false, { position: new THREE.Vector3(at.x, at.y + .1, at.z), heading });
    for (let i = 0; i < 8; i++) step(makeInput());
    player.axisF.copy(heading); player.axisL.set(heading.z, 0, -heading.x); player.speed = speed; player.freeSkate = true;
  };
  const clock = new Clock(), sound = new DownhillSound();
  // (a sound is let go of long after the test is over: its timer must not keep the test alive)
  globalThis.window ??= {}; window.setTimeout = (work, ms) => { const timer = globalThis.setTimeout(work, ms); timer.unref?.(); return timer; };
  sfx.ctx = clock; sfx.sfxBus = clock.createGain();
  const most = { marks: 0, dust: 0, voices: 0 };
  let held = false;
  const frame = (controls = {}) => {
    const input = makeInput(controls); if (input.grabHeld && !held) input.grabPressed = true; held = !!input.grabHeld;
    step(input); player.applyRenderInterpolation(1); pose();
    clock.currentTime += FRAME; sound.update(player, road);
    effects.update(camera, FRAME, player, drawn, sun, road);
    most.marks = Math.max(most.marks, marks.live); most.dust = Math.max(most.dust, dust.live); most.voices = Math.max(most.voices, clock.playing);
  };
  const ride = (seconds, controls) => { for (let n = Math.round(seconds * 60); n > 0; n--) frame(typeof controls === 'function' ? controls() : controls); };
  const tracked = () => ({ s: player.downhill.spot.s, u: player.downhill.u });

  // The first picture holds both of them with nothing in it to see, so their programs are made behind the loading screen.
  place(300, 0, 20); effects.update(camera, 0, player, drawn, sun, road);
  assert.ok(marks.mesh.visible && dust.mesh.visible, 'the first picture has the marks and the dust in it');
  assert.equal(new Set(Array.from({ length: marks.mesh.geometry.drawRange.count / 2 }, (_, i) => marks.mesh.geometry.getAttribute('position').array.slice(i * 3, i * 3 + 3).join())).size, 1, 'and the mark is no larger than a point');
  assert.equal(dust.live, 0, 'and no mote is alive');
  frame(); assert.ok(!marks.mesh.visible && !dust.mesh.visible, 'and from the second on they are drawn only when there is something to see');

  // Rolling leaves nothing.
  ride(.6, {});
  assert.equal(marks.laid, 0, 'a rolling wheel draws no mark'); assert.equal(dust.live, 0, 'a rolling wheel raises no dust');
  assert.ok(sound.playing && sound.mix.hum > 0 && sound.mix.wind > 0 && sound.mix.hiss === 0, 'the air and the wheels are heard, the slide is not');

  // A tap: a puff and a short mark.
  ride(.1, { grabHeld: true, moveX: .5 }); ride(.8, {});
  const tap = { marks: marks.laid, dust: dust.raised };
  assert.ok(tap.marks > 4 && tap.dust > 8, 'a tap is seen');

  // A long slide: hold it, and roll in again as fast whenever it has burnt its speed.
  place(62, .3, 30); ride(FRAME, {});
  assert.equal(marks.live + dust.live, 0, 'a respawn wipes the road before the next picture');
  const from = { marks: marks.laid, dust: dust.raised };
  let deepest = 0;
  ride(1.6, () => { deepest = Math.max(deepest, player.downhill?.ride.depth ?? 0); return { grabHeld: true, moveX: .4 }; });
  assert.ok(deepest > .95, 'the board goes all the way across');
  assert.ok(marks.laid - from.marks > 3 * tap.marks && dust.raised - from.dust > 3 * tap.dust, 'a long slide leaves far more than a tap');
  assert.ok(sound.mix.growl > .2 && sound.mix.hiss > .1 && sound.mix.hum < .1, 'a long slide growls, and the hum is gone');

  // Every corner that can be seen lies on the asphalt.
  const at = marks.mesh.geometry.getAttribute('position'), ink = marks.mesh.geometry.getAttribute('ink'), ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0), 0, 2);
  const facing = new THREE.Vector3();
  let worst = 0, corners = 0;
  for (let i = 0; i < Math.min(marks.laid, marks.budget) * 4; i++) {
    if (ink.getY(i) < .03) continue;
    ray.ray.origin.set(at.getX(i), at.getY(i) + .5, at.getZ(i));
    const hit = level.raycastGround(ray)[0];
    assert.ok(hit, `a mark hangs over nothing at corner ${i}`);
    const lift = (at.getY(i) - hit.point.y) * Math.abs(facing.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).y);
    worst = Math.max(worst, Math.abs(lift)); corners++;
    assert.ok(lift > 0 && lift < .02, `a mark is ${(lift * 1000).toFixed(1)} mm off the road at corner ${i}`);
  }
  assert.ok(corners > 200, 'there are marks to measure');
  // Four lines, and each of them ends under its own wheel.
  assert.equal(marks.wheels.filter(wheel => wheel.on).length, 4, 'each wheel draws its own line');
  board.updateWorldMatrix(true, false);
  let astray = 0, ends = 0; const end = new THREE.Vector3(), other = new THREE.Vector3(), hub = new THREE.Vector3(), k = trucks.overallScale;
  marks.wheels.forEach((wheel, i) => {
    if (wheel.piece < 0) end.copy(wheel.from); // (a finished piece hands its end on)
    else end.fromArray(at.array, wheel.piece * 12 + 6).add(other.fromArray(at.array, wheel.piece * 12 + 9)).multiplyScalar(.5);
    hub.set((i & 1 ? 1 : -1) * trucks.wheelTrackHalfWidth * k, trucks.wheelRadius * k, (i < 2 ? trucks.frontTruckLocalZ : trucks.rearTruckLocalZ) * k).applyMatrix4(board.matrixWorld);
    astray = Math.max(astray, Math.hypot(end.x - hub.x, end.z - hub.z)); ends++;
  });
  assert.ok(ends > 0 && astray < .05, `a line ends ${(astray * 100).toFixed(1)} cm from its wheel`);

  // The glove raises its own thread of dust, from under its own fingers, whichever hand it is.
  const threads = () => { const { spawn, body } = dust, found = []; for (let i = 0; i < dust.budget; i++) if (Math.abs(body[i * 4 + 3] - .1) < 1e-6 && spawn[i * 4 + 3] > dust.clock - FRAME * 1.5) found.push(new THREE.Vector3().fromArray(spawn, i * 4)); return found; };
  for (const side of [1, -1]) {
    place(300, 0, 26); let seen = 0, far = 0;
    ride(1.2, () => {
      for (const at of threads()) { seen++; far = Math.max(far, Math.min(at.distanceTo(glove.at), at.distanceTo(end.copy(glove.at).addScaledVector(player.axisF, -26 * FRAME)))); }
      return { grabHeld: true, moveX: .5 * side };
    });
    assert.equal(player.downhill.ride.side, side); assert.ok(seen > 8, `the glove on side ${side} raises dust (${seen})`);
    assert.ok(far < .35, `and it rises ${(far * 100).toFixed(0)} cm from the glove`);
  }

  // Slide after slide after slide, faster than anything fades: nothing grows.
  const geometry = [marks.mesh.geometry, dust.mesh.geometry], arrays = geometry.flatMap(g => Object.values(g.attributes).map(a => a.array));
  // (on the straight between two bends: as fast again every second, and back to the top of it without a respawn, with
  // nobody coming up it in the meantime)
  level.roadTraffic = null;
  place(296, 0, 31); ride(FRAME, {});
  const version = player.renderSnapVersion;
  for (let lap = 0; lap < 30; lap++) {
    const { s, u } = tracked();
    if (s > 345 || Math.abs(u) > .8) { const top = road.place(296, 0, { x: 0, y: 0, z: 0 }); player.pos.set(top.x, top.y + .03, top.z); player.downhill.spot.s = 296; }
    const h = road.heading(player.downhill.spot.s); player.axisF.set(Math.sin(h), 0, -Math.cos(h)); player.axisL.set(-Math.cos(h), 0, -Math.sin(h)); player.speed = 31;
    ride(1, { grabHeld: true });
  }
  assert.equal(player.renderSnapVersion, version, 'the long slide was one ride');
  assert.ok(marks.laid > marks.budget, `the marks went round their buffer (${marks.laid} of ${marks.budget})`);
  assert.ok(most.marks <= marks.budget && most.dust <= dust.budget && most.dust > 100, 'budgets hold');
  assert.deepEqual(geometry.flatMap(g => Object.values(g.attributes).map(a => a.array)).map((a, i) => a === arrays[i]).includes(false), false, 'the buffers are the ones made at the start');
  assert.ok(marks.atAttribute.updateRanges.length <= 1 && marks.inkAttribute.updateRanges.length <= 1, 'one range is sent, never a queue');

  // Nothing is left for the collector: the same frame, over and over.
  const still = { renderSnapVersion: version, pos: player.pos, roadPose: { glove }, renderPosition: player.renderPosition.clone(), downhill: player.downhill, grounded: true, loopPresentationFrame: { normal: new THREE.Vector3(0, 1, 0) }, speed: 30, state: 'ride', cameraSkateSpeed: 30, bailTimeLeft: 0 };
  player.downhill.ride.depth = 1; player.downhill.ride.sliding = true;
  const spin = n => { for (let i = 0; i < n; i++) { still.renderPosition.x += .4; board.position.x += .4; board.updateMatrixWorld(true); effects.update(camera, FRAME, still, drawn, sun, road); clock.currentTime += FRAME; sound.update(still, road); } };
  const children = scene.children.length; let perFrame = Infinity, kept = Infinity; spin(1500);
  // (the least of three: the engine puts away its own notes on code that has just grown hot. The one frame first is for
  // the sound: a slow collection looks to it like a page that was away, and it makes itself anew)
  for (let n = 0; n < 3; n++) {
    collect(); spin(1); const before = process.memoryUsage().heapUsed; spin(2000); perFrame = Math.min(perFrame, (process.memoryUsage().heapUsed - before) / 2000);
    collect(); kept = Math.min(kept, (process.memoryUsage().heapUsed - before) / 2000);
  }
  assert.equal(scene.children.length, children, 'nothing is added to the scene');

  // A respawn takes everything with it, in the same frame.
  player.respawn(level, true); player.applyRenderInterpolation(1); effects.update(camera, FRAME, player, drawn, sun, road);
  assert.equal(marks.live + dust.live, 0, 'a respawn leaves nothing'); assert.ok(!marks.mesh.visible && !dust.mesh.visible);
  assert.equal(marks.mesh.geometry.drawRange.count, 0);

  // Off the edge: a burst, silence, and no marks through the grass.
  place(320, 2.6, 22); ride(.2, {}); assert.ok(sound.playing);
  let burst = 0; for (let i = 0; i < 90 && !player.downhill.fall.active; i++) { burst = dust.raised; ride(FRAME, { moveX: .9 }); }
  assert.ok(player.downhill.fall.active, 'he goes over the edge'); assert.ok(dust.raised - burst > 20, 'the wheels catch in a burst');
  const gate = () => sound.voices ? sound.voices.gate.gain.value : 0;
  ride(.1, {}); assert.ok(!sound.playing && gate() < .001, `the sound is gone a tenth of a second into the fall (${gate()})`);
  assert.ok(Object.entries(sound.mix).every(([name, value]) => /Pitch|Pace/.test(name) || value === 0), 'every voice is at nothing');
  // Down for good, or off the board: after a while nothing runs on behind the shut gate.
  const time = performance.now; performance.now = () => time.call(performance) + 5000; sound.update(player, road); clock.currentTime += .5;
  assert.equal(clock.playing, 0, 'silent voices are let go of'); performance.now = time;

  // A pause cuts the bus; what comes back is one new sound and not a second one over the first.
  place(300, 0, 24); ride(.5, {}); const voices = clock.playing; assert.ok(voices > 4 && sound.playing && gate() > .9);
  sfx.stopLoops(); clock.currentTime += .2; ride(1, {}); assert.ok(sound.playing);
  assert.equal(clock.playing, voices, 'one sound plays after a pause'); assert.equal(most.voices <= voices * 2, true);

  // A level without a road like this, whatever he still keeps of the last one: everything is let go.
  ride(.3, { grabHeld: true, moveX: .4 }); assert.ok(marks.live + dust.live > 0 && player.downhill && clock.playing > 0);
  effects.update(camera, FRAME, player, drawn, sun, null); sound.update(player, null); clock.currentTime += .5; sound.update(player, null);
  assert.equal(marks.live + dust.live, 0, 'another level starts clean'); assert.ok(!marks.mesh.visible && !dust.mesh.visible);
  assert.equal(clock.playing, 0, 'no source is left running'); assert.ok(!sound.playing);
  const drew = dust.raised; for (let i = 0; i < 30; i++) effects.update(camera, FRAME, player, drawn, sun, null); assert.equal(dust.raised, drew, 'and nothing stirs there');
  // The same wheel slide on a regular platform leaves marks which fade in place.
  // No phantom gravel, road joints, or wheel hum over the regular wheel audio.
  const flat = new Level(scene, { id: 'free-skate-slide', name: 'Flat', data: { v: 1, name: 'Flat', spawn: [0, .02, 0], killY: -20,
    components: [{ t: 'platform', p: [0, -.5, -60], s: [80, 1, 200] }, { t: 'gate', p: [0, 0, -150] }] } });
  flat.root.updateMatrixWorld(true); flat.prepareWorldSolids?.();
  player.respawn(flat, true, true, { position: new THREE.Vector3(0, .02, 0), heading: new THREE.Vector3(0, 0, -1) });
  for (let i = 0; i < 6; i++) player.step(FRAME, makeInput(), flat);
  player.freeSkate = true; player.speed = 28;
  const free = input => {
    player.step(FRAME, makeInput(input), flat); flat.update(FRAME); player.applyRenderInterpolation(1); pose();
    clock.currentTime += FRAME; sound.update(player, null);
    effects.update(camera, FRAME, player, drawn, sun, null);
  };
  for (let i = 0; i < 32; i++) free({ moveY: 1 });
  assert.ok(!player.downhill && sound.mix.wind > 0 && sound.mix.whistle > 0 && !sound.mix.hum);
  assert.equal(marks.live + dust.live, 0);
  for (let i = 0; i < 34; i++) free({ moveX: 1, brakeHeld: true });
  assert.ok(marks.live && dust.live && sound.mix.scrub > 0 && !sound.mix.gravel);
  assert.equal(sound.laid, -1);
  for (let i = 0; i < 65; i++) free({});
  assert.ok(marks.live && !sound.playing, 'when the slide ends the sound stops and the lines remain');
  for (let i = 0; i < 130; i++) effects.update(camera, .1, player, drawn, sun, null);
  assert.equal(marks.live + dust.live, 0, 'the last lines fade away');
  flat.dispose();
  effects.dispose(); assert.ok(!scene.children.includes(marks.mesh) && !scene.children.includes(dust.mesh));

  assert.ok(kept < 40, `a frame keeps ${kept.toFixed(0)} bytes`);
  console.log(`low road effects: ok. ${corners} corners within ${(worst * 1000).toFixed(1)} mm of the road, ${(astray * 100).toFixed(1)} cm from the wheel at most; at most ${most.marks}/${marks.budget} marks and ${most.dust}/${dust.budget} motes; ${perFrame.toFixed(0)} bytes a frame, ${kept.toFixed(1)} kept; ${voices} sources, silent after 0.1 s.`);
}, { levelEntry: { id: 'low-road-coast', name: 'LOW ROAD: COAST', data: course } });

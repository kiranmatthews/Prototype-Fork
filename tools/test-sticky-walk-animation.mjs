// THE STICKY WALK (src/animation/stickyWalk.ts): strain, pop and splat on a floor of goo.
//
//   · THE LOOP: every track ends where it began; position and length keys go round the join with one slope; and
//     sampled at the clip's own rate, the join is no rougher than the cycle is anywhere else.
//   · IN THE GAME (the production animation scheme, Side Platform Lab's sticky floor): a planted shoe stays where
//     it stuck and on the floor; no part of the upper body jolts (the old walk's head jumped 4 m/s in a step at
//     its join, every cycle); and it is a big walk: the pelvis, the head and the hands travel a long way in a cycle
//     (the old walk's barely did). Strands are still drawn off his soles and let go.
//   · THE SAVED SUITE: a suite saved at catalog 40 holds the first sticky walk. Untouched, it becomes this one;
//     touched, it is left as its author had it.
import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

const started = Date.now();
await withSkateRuntime(async ({ server, scene, player: p, level: stock, CONST, THREE }) => {
  const L = await server.ssrLoadModule('/src/level.ts');
  const lab = await server.ssrLoadModule('/src/levels/side-platform-lab.ts');
  const a = await server.ssrLoadModule('/src/animation/index.ts');
  const { buildStickyWalkClip, buildStickyEnterClip, buildStickyExitClip, STICKY_WALK_CLIP_ID: STICKY, STICKY_WALK_PLANTED,
    STICKY_ENTER_CLIP_ID: ENTER, STICKY_EXIT_CLIP_ID: EXIT } = await server.ssrLoadModule('/src/animation/stickyWalk.ts');
  const { buildLegacyStickyWalkClip } = await server.ssrLoadModule('/src/animation/stickyWalkLegacy.ts');
  const { withCharacterElasticity } = await server.ssrLoadModule('/src/animation/elasticity.ts');
  const { sampleClip } = await server.ssrLoadModule('/src/animation/sampling.ts');
  const DT = CONST.fixedStep;

  // ---- the loop ---------------------------------------------------------------------------------------
  const rig = a.RigBinding.fromSculptRuntime(p.animationRig.root).definition;
  const torso = rig.joints.some(j => j.id === 'torsoRoot');
  const clip = buildStickyWalkClip(rig.id, torso), D = clip.duration;
  const same = (x, y) => Array.isArray(x) ? x.every((v, i) => Math.abs(v - y[i]) < 1e-9) : Math.abs(x - y) < 1e-9;
  for (const track of clip.tracks) {
    const first = track.keys[0], last = track.keys.at(-1);
    assert.ok(first.time === 0 && Math.abs(last.time - D) < 1e-9, `${track.id} spans the clip`);
    // (a turn and its negation are the same turn)
    const ends = track.kind === 'quaternion' ? same(first.value, last.value) || same(first.value, last.value.map(v => -v)) : same(first.value, last.value);
    assert.ok(ends, `${track.id} ends where it began`);
    if (track.kind === 'position' || track.kind === 'scalar')
      assert.ok(first.outTangent !== undefined && same(first.outTangent, last.inTangent), `${track.id} goes round the join with one slope`);
  }
  const P = STICKY_WALK_PLANTED;
  for (const contact of clip.contacts) assert.ok(contact.start < contact.end && contact.end <= D + 1e-9, `${contact.id} does not wrap the clip's end`);
  const plantedFor = side => clip.contacts.filter(c => c.effector === `foot${side}`).reduce((s, c) => s + c.end - c.start, 0) / D;
  assert.ok(Math.abs(plantedFor('Left') - P) < 1e-6 && Math.abs(plantedFor('Right') - P) < 1e-6, 'each shoe is planted for its share of the cycle');
  // How fast each joint turns, sampled at 240 a second: the change of that from one sample to the next is the
  // roughness. At the join (the end of the clip and its start) it is to be no worse than the cycle at its busiest.
  const turnApart = (q, r) => 2 * Math.acos(Math.min(1, Math.abs(q[0] * r[0] + q[1] * r[1] + q[2] * r[2] + q[3] * r[3])));
  const h = 1 / 240, pose = time => sampleClip(clip, ((time % D) + D) % D);
  const speeds = time => { const p0 = pose(time - h / 2), p1 = pose(time + h / 2), out = {};
    for (const [joint, v] of Object.entries(p1.joints)) if (v.quaternion && p0.joints[joint]?.quaternion) out[joint] = turnApart(p0.joints[joint].quaternion, v.quaternion) / h;
    return out; };
  const roughness = time => { const before = speeds(time - h), after = speeds(time + h); let worst = 0; for (const k of Object.keys(after)) worst = Math.max(worst, Math.abs(after[k] - (before[k] ?? 0))); return worst; };
  const through = []; for (let time = 0.02; time < D - 0.02; time += D / 150) through.push(roughness(time));
  through.sort((x, y) => x - y);
  const atJoin = Math.max(roughness(D - 2 * h), roughness(0), roughness(2 * h)), busiest = through.at(-1), median = through[Math.floor(through.length / 2)];
  assert.ok(atJoin < busiest * 0.5, `the join is no rougher than the rest of the cycle (${atJoin.toFixed(2)} rad/s from one sample to the next, against ${median.toFixed(2)} typically and ${busiest.toFixed(2)} at the busiest)`);
  console.log(`  the loop: every track ends where it began; the join ${atJoin.toFixed(2)} (typically ${median.toFixed(2)}, at the busiest ${busiest.toFixed(2)})`);

  // The entry ends mid-swing. Matching the pose alone can hide a one-frame
  // stop, especially on the free arm. Compare velocities on either side too.
  const entry = buildStickyEnterClip(rig.id, torso), exit = buildStickyExitClip(rig.id, torso);
  const before = sampleClip(entry, entry.duration - 1 / 120), end = sampleClip(entry, entry.duration);
  const start = pose(0), after = pose(1 / 120);
  for (const [joint, { quaternion: q }] of Object.entries(start.joints)) {
    if (!q) continue;
    assert.ok(turnApart(end.joints[joint].quaternion, q) < 1e-6, `${joint} joins the walk in pose`);
    const change = turnApart(before.joints[joint].quaternion, q) - turnApart(q, after.joints[joint].quaternion);
    assert.ok(Math.abs(change) * 120 < 2.3, `${joint} changes speed abruptly into the walk`);
  }
  for (const take of [entry, exit]) {
    const torsoKeys = take.tracks.find(t => t.target === 'deform.torso.length').keys.map(k => k.value);
    assert.ok(Math.min(...torsoKeys) < .86 && Math.max(...torsoKeys) > 1.08, `${take.id} carries the squash and rebound`);
  }

  // ---- in the game --------------------------------------------------------------------------------------
  stock.dispose();
  const level = new L.Level(scene, L.findLevel('side-platform-lab'));
  scene.updateMatrixWorld(true);
  p.competitionMode = false; p.endlessDeaths = true;
  const S = lab.STATIONS.find(s => s.id === 'sticky'), G = S.marks;
  const tick = (input, rider = p) => {
    rider.step(DT, input, level); level.update(DT); rider.flushLevelCrateRewards(level); rider.commitRenderStep(level);
  };
  level.reset(true); level.time = 0;
  p.respawn(level, true, false, { position: new THREE.Vector3(G.from + 0.6, S.top + 0.15, 0), heading: new THREE.Vector3(1, 0, 0) });
  for (let i = 0; i < 20; i++) tick(makeInput());
  const names = ['hips', 'chest', 'head', 'wrist-left', 'wrist-right', 'elbow-left', 'elbow-right'];
  const joints = {}, sockets = {};
  p.animationRig.root.traverse(o => { if (names.includes(o.name)) joints[o.name] = o; if (/^socket-(foot|heel)-(left|right)$/.test(o.name)) sockets[o.name] = o; });
  assert.equal(Object.keys(joints).length, names.length, 'the rig has the joints this test watches');
  assert.equal(Object.keys(sockets).length, 4, 'the rig has a ball and a heel socket on each shoe');
  const v = new THREE.Vector3(), frames = [], snapped0 = p.gooDiagnostics.snapped;
  for (let k = 0; k < 600 && p.pos.x < G.to - 0.6; k++) {
    tick(makeInput({ moveX: 1 }));
    scene.updateMatrixWorld(true);
    if (p.animationClipHint !== STICKY || !p.groundHit?.sticky) continue;
    const f = { at: {}, sole: {} };
    for (const [n, o] of Object.entries(joints)) { o.getWorldPosition(v); f.at[n] = [v.x - p.renderPosition.x, v.y - p.renderPosition.y, v.z - p.renderPosition.z]; }
    for (const [n, o] of Object.entries(sockets)) { o.getWorldPosition(v); f.sole[n] = [v.x, v.y - S.top]; }
    frames.push(f);
  }
  const walk = frames.slice(60); // (settled into it)
  assert.ok(walk.length > 240, `he walks the goo in the sticky walk (${walk.length} steps of it, three cycles and more)`);
  // A planted shoe: both of its sockets within 3 cm of the floor, this step and the last.
  for (const side of ['left', 'right']) {
    let slide = 0, plants = 0, lowest = Infinity, was = false;
    for (let i = 1; i < walk.length; i++) {
      const f = walk[i].sole, e = walk[i - 1].sole, ball = `socket-foot-${side}`, heel = `socket-heel-${side}`;
      const down = f[ball][1] < 0.03 && f[heel][1] < 0.03, wasDown = e[ball][1] < 0.03 && e[heel][1] < 0.03;
      lowest = Math.min(lowest, f[ball][1], f[heel][1]);
      if (down && wasDown) slide = Math.max(slide, Math.abs(f[ball][0] - e[ball][0]) / DT, Math.abs(f[heel][0] - e[heel][0]) / DT);
      if (down && !was) plants++;
      was = down;
    }
    assert.ok(plants >= 3, `the ${side} shoe is planted each step (${plants} times)`);
    assert.ok(slide < 0.15, `...and does not slide while it is (${slide.toFixed(3)} m/s at the most)`);
    assert.ok(lowest > -0.01, `...nor go into the floor (${lowest.toFixed(3)} m)`);
  }
  // No jolt anywhere above the legs: the change of each joint's velocity from one step to the next.
  const jolt = {};
  for (const n of names) { let worst = 0; for (let i = 1; i + 1 < walk.length; i++) { const x = walk[i - 1].at[n], y = walk[i].at[n], z = walk[i + 1].at[n];
    worst = Math.max(worst, Math.hypot(z[0] - 2 * y[0] + x[0], z[1] - 2 * y[1] + x[1], z[2] - 2 * y[2] + x[2]) / DT); } jolt[n] = worst; }
  for (const n of names) assert.ok(jolt[n] < 2.2, `the ${n} never jolts (${jolt[n].toFixed(2)} m/s from one step to the next at the most)`);
  // A big walk: how far each part travels about him in a cycle, along his way and up.
  const reach = n => [0, 1].map(axis => { const xs = walk.map(f => f.at[n][axis]); return Math.max(...xs) - Math.min(...xs); });
  const [hipsAlong] = reach('hips'), [headAlong, headUp] = reach('head'), [wristAlong] = reach('wrist-left'), [, wristUp] = reach('wrist-right');
  assert.ok(hipsAlong > 0.12, `the pelvis is held back and let go (${hipsAlong.toFixed(2)} m along his way)`);
  assert.ok(headAlong > 0.25 && headUp > 0.2, `the head is thrown on and dropped (${headAlong.toFixed(2)} m along, ${headUp.toFixed(2)} m up)`);
  assert.ok(wristAlong > 0.55 && wristUp > 0.15, `the arms work (${wristAlong.toFixed(2)} m along, ${wristUp.toFixed(2)} m up)`);
  const snapped = p.gooDiagnostics.snapped - snapped0;
  assert.ok(snapped >= 8, `strands are drawn off his soles and let go (${snapped})`);
  console.log(`  in the game: shoes planted and still, no jolt above the legs (head ${jolt.head.toFixed(2)}), head ${headAlong.toFixed(2)} m and hands ${wristAlong.toFixed(2)} m along his way in a cycle; ${snapped} strands let go`);

  // Cross the actual lab seam with each shoe leading. Inspect what is drawn,
  // including the step immediately before and after each one-shot.
  const { Player } = await server.ssrLoadModule('/src/player.ts');
  const { createCharacterAnimationRuntime } = await server.ssrLoadModule('/src/characterAnimationRuntime.ts');
  const native = new Player(scene);
  native.rawInput = makeInput();
  native.endlessDeaths = true;
  const nativeRuntime = createCharacterAnimationRuntime(native, a.createPlayerStarterAnimationSuite(rig));
  const cross = (rider, entering, direction, runup, interrupt = '') => {
    const runtime = rider === p ? p.animationRuntime : nativeRuntime;
    const socket = id => rider.animationRig.root.getObjectByName(id);
    const head = socket('head');
    const shoes = ['left', 'right'].map(side => [socket('socket-foot-' + side), socket('socket-heel-' + side)]);
    const edge = entering === (direction > 0) ? G.from : G.to;
    const label = `${rider === p ? 'D' : 'native'} ${entering ? 'enter' : 'exit'} ${direction}, run-up ${runup}`;
    level.reset(true); level.time = 0;
    rider.respawn(level, true, false, { position: new THREE.Vector3(edge - direction * runup, S.top + .15, 0),
      heading: new THREE.Vector3(direction, 0, 0) });
    runtime.restart();
    for (let i = 0; i < 20; i++) tick(makeInput(), rider);
    const out = [];
    let seam = -1;
    const world = node => node.getWorldPosition(new THREE.Vector3());
    const point = node => world(node).sub(rider.pos);
    for (let i = 0; i < 160 && (seam < 0 || i <= seam + 40); i++) {
      const age = seam >= 0 ? i - seam : -1;
      const jump = interrupt === 'jump' ? age : -1;
      const moveX = age >= 5 && interrupt === 'reverse' ? -direction : age >= 5 && interrupt === 'stop' ? 0 : direction;
      tick(makeInput({ moveX, jumpPressed: jump === 3, jumpHeld: jump >= 3 && jump < 8, jumpReleased: jump === 8 }), rider);
      if (seam < 0 && !!rider.groundHit?.sticky === entering) seam = i;
      if (jump === 8) {
        assert.ok(!rider.grounded && rider.vVel > 0 && rider.stickySoleFit === null, `${label}: jump release was delayed`);
        assert.ok(![ENTER, EXIT].includes(runtime.activeClipId), `${label}: one-shot held the jump`);
        assert.ok(point(head).distanceTo(out.at(-1).head) < .10, `${label}: floor fit popped off on the jump`);
        return;
      }
      if (interrupt === 'reverse' && age >= 5 && !!rider.groundHit?.sticky !== entering) {
        assert.equal(runtime.activeClipId, entering ? EXIT : ENTER, `${label}: wrong clip on reversal`);
        return;
      }
      const feet = shoes.map(([ball]) => point(ball));
      out.push({ clip: runtime.activeClipId, time: runtime.diagnostics.timelineTime,
        head: point(head), feet, lead: Math.sign((feet[0].x - feet[1].x) * direction),
        marks: shoes.map(pair => pair.map(world)), sole: Math.min(...shoes.flat().map(socket => point(socket).y)) });
    }
    if (interrupt === 'stop') {
      assert.equal(out.at(-1).clip, 'player.idle', `${label}: stop never settled`);
      for (let i = seam + 23; i < out.length; i++)
        assert.ok(out[i].head.distanceTo(out[i - 1].head) < .10, `${label}: floor fit snapped on the stop`);
      return;
    }
    assert.ok(!interrupt && seam > 0, `${label}: missed seam`);
    const action = entering ? ENTER : EXIT;
    assert.equal(out[seam].clip, action, `${label}: missing transition`);
    const finish = out.findIndex((f, i) => i > seam && f.clip !== action);
    assert.ok(finish > seam + 20, `${label}: cut the transition short`);
    assert.equal(out[finish].clip, entering ? STICKY : 'player.run', `${label}: missing next stride`);
    assert.ok(out[seam].feet.some((f, i) => f.distanceTo(out[seam - 1].feet[i]) > .005), `${label}: repeated the boundary pose`);
    assert.equal(out[seam - 1].lead, out[seam + 6].lead, `${label}: swapped feet at the seam`);
    for (let i = seam; i <= finish + 2; i++) {
      const frame = out[i], prev = out[i - 1];
      assert.ok(frame.head.distanceTo(prev.head) < .18, `${label}: head snapped on tick ${i - seam}`);
      for (const j of [0, 1])
        assert.ok(frame.feet[j].distanceTo(prev.feet[j]) < .30, `${label}: shoe snapped on tick ${i - seam}`);
    }
    if (entering) {
      assert.ok(out.slice(seam + 8, finish + 2).every(f => f.sole < .025), `${label}: lost the stuck shoe`);
      assert.equal(out[finish].time > D / 2, out[seam - 1].lead < 0, `${label}: wrong walk phase`);
      const planted = out[seam - 1].lead > 0 ? 0 : 1, first = seam + 9;
      for (let i = first + 1; i <= finish + 1; i++) {
        for (const j of [0, 1]) assert.ok(out[first].marks[planted][j].distanceTo(out[i].marks[planted][j]) < .01,
          `${label}: planted sole drifted through the catch`);
        assert.ok((out[i].marks[1 - planted][0].x - out[i - 1].marks[1 - planted][0].x) * direction > 0,
          `${label}: free foot swung backwards mid-step`);
      }
    } else {
      const strike = out.slice(seam + 10, seam + 17);
      assert.ok(strike.some(f => f.sole < .035), `${label}: missed the first dry footfall`);
      assert.ok(out.slice(seam + 10, seam + 22).some(f => f.lead !== out[seam].lead),
        `${label}: feet waited for the shoulders before running`);
    }
    return out[seam - 1].lead;
  };
  for (const rider of [p, native]) for (const entering of [true, false]) {
    const other = entering ? rider === p ? 3 : 1 : 2;
    const leads = [cross(rider, entering, 1, entering ? 5 : 1.5), cross(rider, entering, 1, other)];
    assert.equal(new Set(leads).size, 2, 'both lead shoes were exercised');
    cross(rider, entering, -1, entering ? 4.4 : 2.3);
    cross(rider, entering, 1, entering ? 3 : 1.5, 'jump');
    cross(rider, entering, 1, entering ? 5 : 2.2, 'reverse');
    cross(rider, entering, 1, entering ? 5 : 2.2, 'stop');
  }
  nativeRuntime.dispose();
  console.log('  D and native: both lead shoes in both directions, planted catch, uninterrupted swing, jump, reversal and stop');

  // ---- the saved suite --------------------------------------------------------------------------------------
  const suite = a.createPlayerStarterAnimationSuite(rig);
  const current = suite.clips.find(c => c.id === STICKY);
  assert.ok(current && current.name.startsWith('Sticky Walk — Strain'), 'the starter suite carries this walk');
  const legacy = withCharacterElasticity(buildLegacyStickyWalkClip(rig.id, torso), rig);
  const saved = (edit = c => c) => { const d = structuredClone(suite); d.clips = d.clips.map(c => c.id === STICKY ? edit(structuredClone(legacy)) : c); d.metadata.playerStarterCatalogVersion = 40; return d; };
  const upgraded = a.reconcilePlayerStarterAnimationSuite(saved(), rig);
  assert.deepEqual(upgraded.clips.find(c => c.id === STICKY), current, 'an untouched saved sticky walk is replaced by this one');
  const edited = saved(c => ({ ...c, playbackSpeed: 1.17 })), kept = a.reconcilePlayerStarterAnimationSuite(edited, rig);
  assert.deepEqual(kept.clips.find(c => c.id === STICKY), edited.clips.find(c => c.id === STICKY), 'an edited saved sticky walk is kept');
  assert.deepEqual(a.reconcilePlayerStarterAnimationSuite(upgraded, rig), upgraded, 'reconciling again changes nothing');
  for (const id of [ENTER, EXIT]) {
    const take = structuredClone(suite.clips.find(c => c.id === id));
    take.metadata.starterCatalogVersion = 49;
    take.name += ' — personal take';
    take.playbackSpeed = .87;
    take.tracks.find(t => t.target === 'hips' && t.kind === 'position').keys[3].value[2] += .02;
    const saved = { ...suite, metadata: { ...suite.metadata, playerStarterCatalogVersion: 50 },
      clips: suite.clips.filter(c => c.id !== ENTER && c.id !== EXIT).concat(take) };
    const actual = a.reconcilePlayerStarterAnimationSuite(saved, rig);
    assert.deepEqual(actual.clips.filter(c => c.id === ENTER || c.id === EXIT), [take],
      `${id}: preserve custom keys, timing, name and deletion of the other transition`);
  }
  console.log('  the saved suite: an untouched copy of the first walk is replaced, an edited one kept');
  level.dispose();
}, { animationScheme: 'D' });
console.log(`PASS sticky walk: a loop with no join, shoes that stay stuck, a walk that works, and the 40→41 upgrade; checked in ${((Date.now() - started) / 1000).toFixed(0)} s`);

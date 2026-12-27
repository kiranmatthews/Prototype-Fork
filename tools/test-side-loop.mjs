// A SIDE LOOP: an upright loop stood across a line read from the side (`loopSide` on its mesh): from the side a
// ring, entered at its foot and left at its foot, its way in a lane behind the line and its way out a lane in
// front of it. What it is checked for here, with the real player on a one-line fixture:
//   · what it is: a floor (its ribbon), a body that reads from the side (shell, striped rims, a frame standing
//     behind both lanes, none of it solid), saved and read back; and a side loop whose feet overlap is refused;
//   · the speeds it asks for at its foot (`loopEntrySpeeds`), the ones the ride itself agrees with;
//   · its lanes: a body near it is held in the lane it needs (the way in short of its feet, the way out past
//     them), whatever the stick says toward or away from the lens, and is back on the line further off;
//   · ridden forward from the way in and backwards from the way out: round, and off in the other lane; a stall
//     short of the upright rolls back out the way it came, and one past it falls inside the ring, and he gets up;
//   · an ollie into it from short of either foot, at any speed: met by its face, never flown under it to the floor
//     beyond, and past it only round it;
//   · on foot, run at from either side or jumped at: the vert run-up's come-up-short, and never through it;
//   · nothing of him is behind its ribbon at any time: not the body that meets the world, and not the drawn
//     body either (the run-up's shoes excepted: they are planted as they are on any vert);
//   · the view of a course's own is held on the loop while he goes round it, and given back after.
// The loops that are not side loops are the business of test-loop-ride.mjs: one here only shows it has no lanes.
import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

const started = Date.now();
await withSkateRuntime(async ({ server, scene, player: p, level: stock, CONST, THREE }) => {
  const { Level, parseCustomLevelJson } = await server.ssrLoadModule('/src/level.ts');
  const { createLoopMeshData, loopEntrySpeeds, stepLoopMotion } = await server.ssrLoadModule('/src/loopRide.ts');
  const { SideLoop, sideLoopsOf, SIDE_LOOP_LANES } = await server.ssrLoadModule('/src/sideLoop.ts');
  const { TUNING } = await server.ssrLoadModule('/src/tuning.ts');
  stock.dispose();
  const DT = CONST.fixedStep;
  const forces = { gravity: TUNING.groundGravity, pump: TUNING.pipePumpGain + TUNING.chargeBoost, friction: TUNING.pipeFriction,
    drag: TUNING.windDrag, braking: TUNING.turnaround };

  // ---- what it asks for ------------------------------------------------------------------------------
  const RADIUS = 4, WIDTH = 2, OFFSET = 3.2, FOOT = 0;
  const rides = (radius, speed, charge, rollBack = false) => {
    let motion = { angle: 0, speed };
    for (let i = 0; i < 3600; i++) {
      const next = stepLoopMotion({ radius, width: WIDTH, offset: OFFSET }, motion, DT, charge, false, forces, false, rollBack);
      if (!next.attached) return 'fell';
      if (next.complete) return next.angle > 1 ? 'round' : 'back';
      motion = next;
    }
    return 'stuck';
  };
  const asked = {};
  for (const radius of [4, 6]) {
    const entry = loopEntrySpeeds({ radius, offset: OFFSET }, forces), root = Math.sqrt(radius);
    asked[radius] = entry;
    assert.ok(entry.coasting / root > 14.9 && entry.coasting / root < 15.6, `r ${radius}: coasting is about 15.2 root r (${(entry.coasting / root).toFixed(2)})`);
    assert.ok(entry.pumped / root > 9.6 && entry.pumped / root < 10.2, `r ${radius}: pumped is about 9.8 root r (${(entry.pumped / root).toFixed(2)})`);
    assert.ok(rides(radius, entry.coasting + 0.3, 0) === 'round' && rides(radius, entry.coasting - 0.3, 0) === 'fell', `r ${radius}: the coasting speed is the one the ride agrees with`);
    assert.ok(rides(radius, entry.pumped + 0.3, 1) === 'round' && rides(radius, entry.pumped - 0.3, 1) === 'fell', `r ${radius}: so is the pumped one`);
    // ridden as a vert: what stalls short of the upright rolls back out; what gets past it and stalls falls
    assert.equal(rides(radius, Math.sqrt(forces.gravity * radius), 0, true), 'back', `r ${radius}: a stall short of the upright rolls back out`);
    assert.equal(rides(radius, entry.coasting - 3, 0, true), 'fell', `r ${radius}: a stall past it falls`);
  }
  assert.ok(asked[4].pumped < TUNING.maxSpeed, `a 4 m loop is within reach of the accelerator alone (${asked[4].pumped.toFixed(1)} against ${TUNING.maxSpeed} m/s)`);

  // ---- the fixture: one line read from the side, a floor, a side loop, the play plane gapped over its lanes ----
  const SPAN = RADIUS + SIDE_LOOP_LANES.margin + SIDE_LOOP_LANES.ease, GAP = SPAN + 1;
  const plane = z => [{ t: 'wall', p: [(-250 - GAP) / 2, 0, z], s: [250 - GAP, 160, 0.6], invisible: true }, { t: 'wall', p: [(250 + GAP) / 2, 0, z], s: [250 - GAP, 160, 0.6], invisible: true }];
  const fixture = ({ pad = null, side = true, offset = OFFSET } = {}) => ({ v: 1, name: 'Side loop fixture', spawn: [-60, 0.12, 0], killY: -30, components: [
    { t: 'platform', p: [0, -2, 0], s: [500, 4, 8], tex: 'stone', nm: 'Fixture floor' },
    { t: 'mesh', p: [FOOT, 0.02, -offset / 2], yaw: -90, ...createLoopMeshData(RADIUS, WIDTH, offset, 128), loopRadius: RADIUS, loopOffset: offset, ...(side ? { loopSide: true } : {}), w: WIDTH,
      tex: 'metal', doubleSided: true, edgeGrinding: false, nm: 'The loop' },
    ...(pad ? [{ t: 'speedpad', p: [FOOT - GAP - 4, 0.06, 0], s: [5, 0.12, 4], yaw: -90, speed: pad, cycle: 0.6, nm: 'Pad' }] : []),
    { t: 'checkpoint', p: [-200, 0, 0] }, { t: 'gate', p: [200, 0, 0], yaw: 90 }, { t: 'clock', p: [-202, 0, 2.2] },
    { t: 'zone', p: [0, 0, 0], s: [500, 1, 30], dir: 'E', sideOn: true },
    ...plane(-0.83), ...plane(0.83),
  ] });
  let level = null, loop = null;
  const build = options => {
    level?.dispose();
    const data = fixture(options);
    level = new Level(scene, { id: 'side-loop-fixture', name: data.name, data });
    level.update(0); scene.updateMatrixWorld(true);
    p.competitionMode = false; p.endlessDeaths = true;
    loop = sideLoopsOf(level.loopMeshes)[0] ?? null;
    return level;
  };
  const tick = input => { p.step(DT, input, level); level.update(DT); p.flushLevelCrateRewards(level); p.commitRenderStep(level); input.consumeEdges(); };
  const watched = [];
  p.animationRig.root.traverse(node => { if (['hips', 'chest', 'head', 'wrist-left', 'wrist-right', 'socket-foot-left', 'socket-foot-right', 'socket-heel-left', 'socket-heel-right'].includes(node.name)) watched.push(node); });
  assert.equal(watched.length, 9, 'the drawn joints watched against the ribbon are all on the rig');
  const at = new THREE.Vector3();
  /** Play from `from` for `seconds`, the controller saying each step what is held: { moveX, moveY, jump, grab }. */
  const play = (controller, { from = -60, heading = 1, seconds = 12, until = null } = {}) => {
    p.respawn(level, true, false, { position: new THREE.Vector3(from, 0.15, 0), heading: new THREE.Vector3(heading, 0, 0) });
    for (let i = 0; i < 20; i++) tick(makeInput());
    const log = { taken: [], off: [], top: 0, bails: 0, runs: [], fellAt: null, held: 0, heldFalling: 0, viewAfter: null, clipped: 0, drawnClipped: 0, runShoes: 0, zAt: [], laneMiss: 0, died: false };
    let jumped = false, active = false, bailing = false, running = false, offK = null;
    for (let k = 0; k < seconds * 60 && p.state !== 'dead'; k++) {
      const want = controller(p, k), input = makeInput({ moveX: want.moveX ?? 0, moveY: want.moveY ?? 0 });
      input.jumpHeld = !!want.jump; input.jumpPressed = !!want.jump && !jumped; input.jumpReleased = !want.jump && jumped; jumped = !!want.jump;
      input.grabHeld = !!want.grab;
      const before = p.loopStatus;
      tick(input);
      const now = p.loopStatus, view = p.sideLoopSubject;
      if (now.active && !active) log.taken.push({ x: p.pos.x, z: p.pos.z, speed: p.speed, reverse: now.reverse });
      if (!now.active && active) {
        const round = now.completed > before.completed;
        log.off.push({ x: p.pos.x, y: p.pos.y, z: p.pos.z, speed: p.speed, round, back: !round && p.grounded && !p.isBailing });
        if (!round && !(p.grounded && !p.isBailing)) log.fellAt = before.progress * 360;
        offK = k;
      }
      if (now.active) { log.top = Math.max(log.top, p.pos.y); log.held++;
        assert.ok(view && Math.abs(view.x - FOOT) < 0.9 + Math.abs(p.speed) * 0.25, 'on the loop, a view of the course is offered the loop to rest on'); }
      else if (view && p.loopFailure && !p.grounded) log.heldFalling++;
      if (offK !== null && log.viewAfter === null && !view) log.viewAfter = (k - offK) * DT;
      if (p.vertRun && !running) log.runs.push({ outcome: p.vertRun.plan.outcome, x: p.pos.x, z: p.pos.z, fromAir: p.vertRun.plan.fromAir });
      running = !!p.vertRun;
      if (p.isBailing && !bailing) log.bails++;
      active = now.active; bailing = p.isBailing;
      // nothing of him behind the ribbon
      log.clipped = Math.max(log.clipped, loop ? loop.behind(p.pos) : 0);
      if (loop) {
        scene.updateMatrixWorld(true);
        for (const node of watched) {
          const behind = loop.behind(node.getWorldPosition(at));
          // (the run-up puts his hands and feet on the wall: those are its contacts, planted as they are on any vert)
          if (p.vertRun && /^(socket-|wrist-)/.test(node.name)) log.runShoes = Math.max(log.runShoes, behind);
          else if (behind > log.drawnClipped) { log.drawnClipped = behind; log.drawnWorst = `${node.name} ${p.state}${p.grounded ? '' : '/air'}${p.vertRun ? '/run-up' : ''} n.y ${p.groundHit?.normal.y.toFixed(2) ?? '-'}`; }
        }
      }
      // where the lanes hold him, and whether he is there
      if (loop && !now.active && !p.vertRun && p.sideLaneZ !== null && Math.abs(p.pos.z - p.sideLaneZ) > 0.02 && p.grounded && !p.isBailing) log.laneMiss++;
      if (k % 6 === 0) log.zAt.push([+p.pos.x.toFixed(2), +p.pos.z.toFixed(3)]);
      if (until?.(p, log, k)) break;
    }
    log.died = p.state === 'dead';
    return log;
  };
  const mounted = q => !q.freeSkate && q.grounded; // (Jump held with a direction puts him on the board)
  const told = log => JSON.stringify({ ...log, zAt: undefined, taken: log.taken.map(t => ({ x: +t.x.toFixed(2), z: +t.z.toFixed(2), v: +t.speed.toFixed(1), reverse: t.reverse })),
    off: log.off.map(o => ({ x: +o.x.toFixed(2), z: +o.z.toFixed(2), v: +o.speed.toFixed(1), round: o.round, back: o.back })) });
  const zNear = (log, x0, x1) => log.zAt.filter(([x]) => x >= x0 && x <= x1).map(([, z]) => z);

  // ---- built: a floor, dressed to be seen from the side, with its two lanes ---------------------------------
  build();
  const mesh = level.loopMeshes[0];
  assert.ok(level.loopMeshes.length === 1 && mesh.userData.sideLoop === true && loop?.mesh === mesh, 'the loop is a loop the level knows of, and a side loop');
  assert.ok(level.groundMeshes.includes(mesh), 'its ribbon is a floor');
  assert.ok(Math.abs(loop.footX - FOOT) < 1e-6 && loop.dir === 1 && Math.abs(loop.entryZ + OFFSET / 2) < 1e-6 && Math.abs(loop.exitZ - OFFSET / 2) < 1e-6 && Math.abs(loop.lineZ) < 1e-6,
    `its feet are side by side at x ${loop.footX}, its way in a lane behind the line (z ${loop.entryZ}) and its way out one in front (z ${loop.exitZ})`);
  const body = mesh.children.find(child => child.name.startsWith('Side loop'));
  assert.ok(body, 'it is given a body to be seen by');
  let triangles = 0, solid = 0, inTheWay = 0;
  mesh.updateMatrixWorld(true);
  body.traverse(object => {
    if (!object.isMesh) return;
    triangles += (object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3;
    if (!object.userData.visualOnly) solid++;
    if (object.name.startsWith('Side loop: shell')) return;
    // (the frame: behind the far lane's ribbon, or over the head of anything on the floor)
    const box = new THREE.Box3().setFromObject(object);
    if (box.max.z > loop.entryZ - WIDTH / 2 + 0.02 && box.min.y < 2.4) inTheWay++;
  });
  assert.ok(triangles > 600 && triangles < 6000 && solid === 0, `...a cheap one and none of it solid (${triangles} triangles)`);
  assert.equal(inTheWay, 0, 'its frame stands behind both lanes: nothing of it is where a body on either lane can be');
  const saved = parseCustomLevelJson(JSON.stringify(fixture()));
  assert.ok(saved && saved.components.some(c => c.loopRadius === RADIUS && c.loopOffset === OFFSET && c.loopSide === true), 'a side loop is saved and read back as one');
  assert.equal(parseCustomLevelJson(JSON.stringify(fixture({ offset: WIDTH - 0.2 }))), null, 'a side loop whose two feet would overlap is refused');
  // (the lanes join the line at the ends of their stretch: no step there)
  assert.ok(Math.abs(loop.laneZ(FOOT - SPAN, 'entry') - loop.lineZ) < 1e-6 && Math.abs(loop.laneZ(FOOT + SPAN, 'exit') - loop.lineZ) < 1e-6 && loop.laneZ(FOOT - SPAN - 0.01, 'entry') === null,
    'its lanes meet the line at the ends of their stretch');

  // The westbound bridge in Tribal Run shares the loop's x, hundreds of metres away in z.
  // A rider there must get neither the lane correction nor the side camera's target.
  for (const z of [-40, 40]) {
    p.respawn(level, true, false, { position: new THREE.Vector3(FOOT - 2, 0.15, z), heading: new THREE.Vector3(1, 0, 0) });
    for (let i = 0; i < 4; i++) tick(makeInput());
    assert.equal(p.sideLaneZ, null, 'the loop cannot drag another corridor onto its line');
    assert.ok(Math.abs(p.pos.z - z) < 0.01 && !p.sideLoopSubject);
  }

  // ---- its lanes ---------------------------------------------------------------------------------------
  const walkIn = play(() => ({ moveX: 1 }), { from: -40, seconds: 6, until: q => q.pos.x > FOOT - 0.6 });
  const farOut = zNear(walkIn, -40, -GAP - 0.5), held = zNear(walkIn, FOOT - RADIUS - 1, FOOT - 0.7);
  assert.ok(farOut.every(z => Math.abs(z) < 0.01) && held.length > 3 && held.every(z => Math.abs(z - loop.entryZ) < 0.005) && walkIn.laneMiss === 0,
    `walking in from the west he is on the line out on the plane, eased into the way in as he comes, and in it to the foot (${JSON.stringify(zNear(walkIn, -16, -3))})`);
  const sidestep = play(() => ({ moveY: 1 }), { from: FOOT - 3, seconds: 1.2 });
  const sidestep2 = play(() => ({ moveY: -1 }), { from: FOOT - 3, seconds: 1.2 });
  assert.ok([sidestep, sidestep2].every(log => log.zAt.slice(-5).every(([, z]) => Math.abs(z - loop.entryZ) < 0.005)), 'toward or away from the lens, the stick does not take him out of his lane');
  const walkBack = play(() => ({ moveX: -1 }), { from: 40, heading: -1, seconds: 6, until: q => q.pos.x < FOOT + 0.6 });
  assert.ok(zNear(walkBack, FOOT + 0.7, FOOT + RADIUS + 1).every(z => Math.abs(z - loop.exitZ) < 0.005) && walkBack.laneMiss === 0,
    `walking in from the east he is held in the way out (${JSON.stringify(zNear(walkBack, 3, 16))})`);
  for (const log of [walkIn, walkBack]) assert.ok(log.clipped === 0 && log.drawnClipped < 0.02, `...and nothing of him is behind the ribbon (${log.clipped}, ${log.drawnClipped})`);

  // ---- ridden forward, with the accelerator: round, and off in the other lane, on down the line ----------------
  const pastEast = q => q.pos.x > FOOT + GAP + 4, pastWest = q => q.pos.x < FOOT - GAP - 4;
  const forward = play(() => ({ moveX: 1, jump: true }), { seconds: 9, until: (q, log) => pastEast(q) && log.viewAfter !== null });
  const [inF] = forward.taken, [outF] = forward.off;
  assert.ok(forward.taken.length === 1 && !inF.reverse && Math.abs(inF.x - FOOT) < 0.9 && Math.abs(inF.z - loop.entryZ) < 0.06 && inF.speed >= asked[RADIUS].pumped,
    `the accelerator held: taken on at its entry foot, in the way in, going fast enough (${told(forward)})`);
  assert.ok(outF?.round && Math.abs(outF.x - FOOT) < 0.4 && Math.abs(outF.z - loop.exitZ) < 0.06 && Math.abs(forward.top - RADIUS * 2) < 0.1,
    `...round, over the top (${forward.top.toFixed(2)} m), and off its other foot in the way out (${told(forward)})`);
  assert.ok(forward.bails === 0 && pastEast(p) && Math.abs(p.pos.z) < 0.02 && forward.laneMiss === 0, `...and on down the line, on it again (x ${p.pos.x.toFixed(1)}, z ${p.pos.z.toFixed(3)})`);
  assert.ok(forward.held > 20 && forward.viewAfter !== null && forward.viewAfter < 1.6, `the view is held on the loop while he goes round it, and given back after (${forward.viewAfter?.toFixed(2)} s)`);
  // ---- and backwards, from the way out ----------------------------------------------------------------------
  const backward = play(() => ({ moveX: -1, jump: true }), { from: 60, heading: -1, seconds: 9, until: pastWest });
  const [inB] = backward.taken, [outB] = backward.off;
  assert.ok(backward.taken.length === 1 && inB.reverse && Math.abs(inB.x - FOOT) < 0.9 && Math.abs(inB.z - loop.exitZ) < 0.06 && outB?.round && Math.abs(outB.z - loop.entryZ) < 0.06,
    `from the east with the accelerator: taken on backwards at its exit foot, round, and off in the way in (${told(backward)})`);
  assert.ok(backward.bails === 0 && pastWest(p) && Math.abs(p.pos.z) < 0.02 && backward.laneMiss === 0 && Math.abs(backward.top - RADIUS * 2) < 0.1, `...and on west along the line (x ${p.pos.x.toFixed(1)})`);
  // ---- a pad that gives the coasting speed: nothing held ---------------------------------------------------
  const pad = Math.ceil(asked[RADIUS].coasting + 5);
  build({ pad });
  const coasted = play(q => ({ moveX: 1, jump: mounted(q) }), { from: -45, seconds: 6, until: pastEast });
  assert.ok(coasted.off[0]?.round && coasted.taken[0].speed >= asked[RADIUS].coasting && coasted.bails === 0, `a pad of ${pad} m/s before it and nothing held: round (${told(coasted)})`);
  build();
  // ---- a stall short of the upright rolls back out; one past it falls --------------------------------------
  const cruise = play(q => ({ moveX: 1, jump: mounted(q) }), { from: -45, seconds: 7, until: (q, log) => log.off.length > 0 && q.pos.x < FOOT - 3 });
  assert.ok(cruise.taken.length === 1 && cruise.off[0] && !cruise.off[0].round && cruise.off[0].back && cruise.bails === 0 && Math.abs(cruise.off[0].z - loop.entryZ) < 0.06 && p.pos.x < FOOT,
    `at the cruise with nothing held: up its quarter and rolled back out of its entry foot, in the way in, on the board (${told(cruise)})`);
  const cruiseBack = play(q => ({ moveX: -1, jump: mounted(q) }), { from: 45, heading: -1, seconds: 7, until: (q, log) => log.off.length > 0 && q.pos.x > FOOT + 3 });
  assert.ok(cruiseBack.taken[0]?.reverse && cruiseBack.off[0]?.back && cruiseBack.bails === 0 && Math.abs(cruiseBack.off[0].z - loop.exitZ) < 0.06,
    `...and the same from the east, out of its exit foot (${told(cruiseBack)})`);
  let onIt = false;
  const letGo = play(q => { onIt ||= q.loopStatus.active; return { moveX: 1, jump: !onIt }; }, { seconds: 10, until: (q, log) => log.off.length > 0 && q.grounded && !q.isBailing && q.state === 'ride' });
  assert.ok(letGo.taken.length === 1 && letGo.fellAt > 90 && letGo.fellAt < 270 && letGo.bails === 1 && !letGo.died,
    `the accelerator let go as it takes him on: he comes off it past the upright and falls (at ${letGo.fellAt?.toFixed(0)} degrees: ${told(letGo)})`);
  assert.ok(p.grounded && !p.isBailing && p.loopStatus.completed === 0 && Math.abs(p.pos.z - (p.sideLaneZ ?? p.pos.z)) < 0.05, `...inside the ring, and he gets up, in a lane (x ${p.pos.x.toFixed(1)}, z ${p.pos.z.toFixed(2)})`);
  assert.ok(letGo.heldFalling > 5, 'the view stays on the loop while he falls inside it');
  for (const log of [forward, backward, coasted, cruise, cruiseBack, letGo])
    assert.ok(log.clipped === 0 && log.drawnClipped < 0.2, `riding it, rolling back or falling, nothing of him goes behind the ribbon (${log.clipped}, drawn ${log.drawnClipped.toFixed(3)})`);

  // ---- an ollie into it from short of a foot: met by its face, never flown under it -------------------------
  // (the flight is swept against the ribbon: a board that meets a lower quarter comes down on it there, judged as
  // any landing is, and rides it from there, round or back down. The stick let go in the air, as by a rider who
  // means to land straight; or held, which spins the board as it does in any air, and the landing is judged so.)
  const ollieAt = (dir, short, { stick = false, charge = Infinity } = {}) => {
    let released = false;
    return q => {
      if (!q.freeSkate) return { moveX: dir, jump: !released && q.grounded }; // (on the board first)
      const left = (FOOT - dir * short - q.pos.x) * dir; // metres to go to where Jump is let go
      if (!released && left <= 0) released = true;
      return { moveX: released && q.state === 'air' && !stick ? 0 : dir, jump: !released && left < charge };
    };
  };
  const ollies = [];
  const ollie = (what, dir, short, options = {}) => ollies.push({ what, dir, short, stick: !!options.stick,
    log: play(ollieAt(dir, short, options), { from: -45 * dir, heading: dir, seconds: 7, until: q => (dir > 0 ? pastEast : pastWest)(q) }) });
  for (const short of [1.5, 2.5, 3.5]) ollie('from the west, the accelerator held', 1, short);
  for (const short of [1.5, 2.5, 3.5]) ollie('from the east, the accelerator held', -1, short);
  ollie('from the west, the stick held through the air', 1, 2.5, { stick: true });
  build({ pad });
  for (const short of [2, 4]) ollie(`off the pad of ${pad} m/s`, 1, short, { charge: 1.6 });
  build();
  for (const { what, dir, short, stick, log } of ollies) {
    const round = log.off.some(o => o.round), beyond = log.zAt.some(([x]) => (x - FOOT) * dir > RADIUS + 0.5);
    if (!stick) assert.ok(log.taken.length >= 1, `an ollie ${short} m short of its foot ${what}: met by its face, and on the loop (${told(log)})`);
    assert.ok(!log.died && (round || !beyond), `an ollie ${short} m short of its foot ${what}: past it only round it (${told(log)})`);
    assert.ok(log.clipped === 0 && log.drawnClipped < 0.2, `...and never under its ribbon or through it (body ${log.clipped}, drawn ${log.drawnClipped.toFixed(3)} (${log.drawnWorst}))`);
  }

  // ---- on foot: a vert he comes up short on, from either side, run at or jumped at ---------------------------
  const runAt = (moveX, from, heading) => play(() => ({ moveX }), { from, heading, seconds: 8 });
  const fromWest = runAt(1, FOOT - 12, 1), fromEast = runAt(-1, FOOT + 12, -1);
  const jumpAt = play(q => ({ moveX: 1, jump: q.pos.x > FOOT - 2.6 && q.pos.x < FOOT - 1.6 }), { from: FOOT - 12, seconds: 8 });
  for (const [what, log, lane, beyond] of [['run at from the west', fromWest, loop.entryZ, x => x > FOOT + RADIUS + 0.1],
    ['run at from the east', fromEast, loop.exitZ, x => x < FOOT - RADIUS - 0.1], ['jumped at', jumpAt, loop.entryZ, x => x > FOOT + RADIUS + 0.1]]) {
    assert.ok(log.runs.length >= 1 && log.runs.every(run => run.outcome === 'miss' && Math.abs(run.z - lane) < 0.01) && log.taken.length === 0 && !log.died && log.bails === 0,
      `on foot, ${what}: the come-up-short, in its lane, and no death (${JSON.stringify(log.runs.map(run => ({ ...run, x: +run.x.toFixed(2), z: +run.z.toFixed(2) })))})`);
    assert.ok(!log.zAt.some(([x]) => beyond(x)) && log.clipped === 0 && log.drawnClipped < 0.05 && log.runShoes < 0.4,
      `...never through it, and nothing of him behind its ribbon (body ${log.clipped}, drawn ${log.drawnClipped.toFixed(3)} (${log.drawnWorst}); his hands and shoes on its face ${log.runShoes.toFixed(2)} m in)`);
  }

  // ---- a loop that is not a side loop has no lanes -----------------------------------------------------------
  build({ side: false });
  assert.ok(sideLoopsOf(level.loopMeshes).length === 0 && SideLoop.of(level.loopMeshes[0]) === null && !level.loopMeshes[0].children.length && level.groundMeshes.includes(level.loopMeshes[0]),
    'without `loopSide` a loop is a floor as it always was, undressed, and keeps no lanes');
  level.dispose();
  console.log(`PASS side loop: asks ${asked[4].pumped.toFixed(1)} m/s pumped and ${asked[4].coasting.toFixed(1)} coasting at 4 m of radius (${asked[6].pumped.toFixed(1)} and ${asked[6].coasting.toFixed(1)} at 6 m); ` +
    `held in its way in and its way out, and on the line beyond; the accelerator carries a rider round it forwards (in at ${inF.speed.toFixed(1)} m/s) and backwards (${inB.speed.toFixed(1)}); ` +
    `a pad of ${pad} m/s does it with nothing held; at the cruise he rolls back out; let go at the foot he falls at ${letGo.fellAt.toFixed(0)} degrees and gets up; ` +
    `an ollie into it from short of either foot is met by its face (${ollies.length} ollies, ${ollies.filter(o => o.log.off.some(off => off.round)).length} of them round); ` +
    `on foot it is come up short on from either side; nothing goes through it; checked in ${((Date.now() - started) / 1000).toFixed(0)} s`);
}, { animationScheme: 'D' });

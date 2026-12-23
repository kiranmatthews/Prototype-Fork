// SIDE PIPE LAB (FORWARD): the same course, met head-on.
//
// The forward copy is the side-scrolling lab's own component list without its
// camera group: no travel zone, no single-plane walls, no long lens. A lane
// owns the frame instead, so the camera follows from behind and FORWARD on the
// stick is down the course, from the deck on top of the wall yard where the
// run starts. This test holds it to that:
//
//   - the data: the same parts (one stopwatch moved aside), every vert marked
//     as crossed (`sideOn`), a lane, no view of its own over the yard, and
//     walls at the edges of the full width;
//   - the build: all sixteen verts ride the analytic side-on profile with no
//     side-on zone round them, and the frame points east everywhere, the yard
//     included;
//   - the course: the route bot of the side-scrolling lab plays it to the gate
//     through an adapter that holds its decisions the way a forward player
//     holds the pad (forward for east, the camera's own heading each step, as
//     the game reads it). On his board at each lip he walks up to, in with
//     Jump, out of each hang with Jump and the stick held forward, over each
//     ridge, down both rails;
//   - the yard: forward from the spawn is down it, and run back up it from its
//     foot (toward the camera) its four walls answer a runner as they do in
//     the side view;
//   - the width: a walker can leave the centre line and is stopped at the edge;
//   - along the pipe: left and right carve him along a pipe he crosses, from the
//     lip on, in the crossing's own time, to its end and never off it; the same
//     stick held into a hang spins nothing; and from the side none of that exists.
//
// Run with: node tools/test-side-pipe-lab-forward.mjs (part of npm run check:side-pipe)
import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';
import { makeCourseBot } from './side-pipe-lab-bot.mjs';

await withSkateRuntime(async ({ server, scene, player: p, level: stock, CONST }) => {
  const lab = await server.ssrLoadModule('/src/levels/side-pipe-lab.ts');
  const { Level, findLevel, normalizeCustomLevelData } = await server.ssrLoadModule('/src/level.ts');
  const { P0, P1, L1, DEEP, VALLEY, SWITCH_PIPE, C1, C2, C3, RAIL_PIPE, RAIL_CATCH, LONG_PIPE, FINISH, BASIN, VALLEY_BRINK,
    YARD_VAULT, YARD_CLIMB, YARD_GRAB, YARD_MISS, SPAWN_X, SPAWN_Y } = lab;
  stock.dispose();
  const dt = CONST.fixedStep, f1 = v => v.toFixed(1);

  // ---- the data contract ----------------------------------------------------
  const sideEntry = findLevel('side-pipe-lab'), entry = findLevel('side-pipe-lab-forward');
  assert.ok(entry?.data && sideEntry?.data, 'both labs are registered, data-built levels');
  assert.ok(normalizeCustomLevelData(JSON.parse(JSON.stringify(entry.data))), 'the forward level passes the import normaliser');
  const parts = entry.data.components, sideParts = sideEntry.data.components;
  const CAMERA = 5, LADDERS = 9;
  const strip = list => list.filter(c => c.grp !== CAMERA && c.grp !== LADDERS).map(c => c.t === 'clock' ? { ...c, p: [c.p[0], c.p[1], 0] } : c);
  assert.deepEqual(strip(parts), strip(sideParts), 'the main course, including the supporting floor, is identical');
  for (const [list, yaw] of [[parts, -90], [sideParts, 0]]) {
    const frames = list.filter(c => ['ladder', 'ropeladder', 'rigging'].includes(c.t));
    assert.deepEqual(frames.map(c => c.t), ['ladder', 'ropeladder', 'rigging']);
    assert.ok(frames.every(c => c.grp === LADDERS && c.yaw === yaw && c.len === 5.6), 'all three face the player');
    assert.ok(list.every(c => c.grp !== LADDERS || c.p[0] < lab.SPAWN_X), 'the bay never alters a main route obstacle');
  }
  assert.equal(parts.filter(c => c.t === 'clock').length, 1);
  assert.ok(Math.abs(parts.find(c => c.t === 'clock').p[2]) > 1.5, 'the stopwatch stands beside the lane, not in it');
  assert.deepEqual(entry.data.spawn, sideEntry.data.spawn, 'the same spawn');
  assert.ok(entry.data.spawn[0] === SPAWN_X && entry.data.spawn[1] === SPAWN_Y && SPAWN_X < YARD_MISS.lipX && SPAWN_X > YARD_MISS.lipX - YARD_MISS.deck &&
    SPAWN_Y > YARD_MISS.lipY, 'it is on the deck on top of the wall yard, behind its highest coping');
  assert.equal(parts.filter(c => c.t === 'gate').length, 1, 'one finish gate');
  assert.equal(parts.filter(c => c.t === 'zone').length, 0, 'no travel zone: the lane owns the frame');
  assert.ok(sideParts.some(c => c.t === 'zone' && c.sideOn === true), '(the side-scrolling lab keeps its side-on zone)');
  const verts = parts.filter(c => c.t === 'vertramp');
  assert.ok(verts.length === 16 && verts.every(c => c.sideOn === true), 'all sixteen verts say the course crosses them');
  const lane = parts.filter(c => c.t === 'camnode' && !c.cameraView);
  assert.ok(lane.length === 2 && lane[0].p[0] < entry.data.spawn[0] && lane[1].p[0] > FINISH.x1 && lane[0].p[2] === 0 && lane[1].p[2] === 0,
    'a two-node lane from west of the yard to east of the finish');
  assert.equal(parts.filter(c => c.t === 'camnode' && c.cameraView).length, 0,
    'no view of its own: the run starts on top of the wall yard and goes down it, so forward is down the course from the first vert');
  const edges = parts.filter(c => c.t === 'wall' && c.invisible && c.s[0] > 100);
  assert.ok(edges.length === 2 && edges.every(c => Math.abs(Math.abs(c.p[2]) - c.s[2] / 2 - 3) < 1e-9 && c.p[1] + c.s[1] / 2 > YARD_MISS.lipY + 10),
    'two edge walls whose inner faces stand at the edges of the 6 m floors, taller than the yard');
  assert.ok(entry.data.cameraRig && entry.data.cameraAirLift === 1, 'its own follow rig, which rises with a hang');
  assert.ok(entry.data.killY < Math.min(...parts.filter(c => c.t === 'platform').map(c => c.p[1] - c.s[1] / 2)), 'killY sits below every floor');
  // `sideOn` on a vert outside a side-on zone: one wall or a straight face is crossed east-west only.
  const withPart = extra => { const data = JSON.parse(JSON.stringify(entry.data)); data.components.push(extra); return normalizeCustomLevelData(data); };
  for (const good of [
    { t: 'vertramp', p: [0, 900, 0], sideOn: true, vkind: 'quarter', yaw: 180, rise: 2.5, lipRise: 2, deck: 3 },
    { t: 'vertramp', p: [0, 900, 0], sideOn: true, vkind: 'quarter', yaw: 0, rise: 2.5 },
    { t: 'vertramp', p: [0, 900, 0], sideOn: true, vkind: 'half', yaw: 0, rise: 3, lipRise: 1 },
    { t: 'vertramp', p: [0, 900, 0], sideOn: true, vkind: 'half', yaw: 90, rise: 3 },
  ]) assert.ok(withPart(good), `the normaliser accepts ${JSON.stringify(good)}`);
  for (const bad of [
    { t: 'vertramp', p: [0, 900, 0], sideOn: true, vkind: 'quarter', yaw: 90, rise: 2.5 }, // one wall, along the course
    { t: 'vertramp', p: [0, 900, 0], sideOn: true, vkind: 'half', yaw: 90, rise: 3, lipRise: 1 }, // a straight face, along the course
    { t: 'vertramp', p: [0, 900, 0], sideOn: true, vkind: 'quarter', yaw: 180, rise: 2.5, arc: 60 }, // not a vertical lip
    { t: 'vertramp', p: [0, 900, 0], sideOn: true, vkind: 'quarter', yaw: 180, rise: 2.5, outerBank: 3 }, // a bank behind it
  ]) assert.equal(withPart(bad), null, `the normaliser rejects ${JSON.stringify(bad)}`);

  // ---- the build ------------------------------------------------------------
  const level = new Level(scene, entry);
  scene.updateMatrixWorld(true);
  assert.equal(level.halfpipes.length, 16);
  assert.ok(level.halfpipes.every(hp => hp.sideOn), 'all sixteen ride the analytic side-on backing, with no side-on zone round them');
  for (const wall of [YARD_VAULT, YARD_CLIMB, YARD_GRAB, YARD_MISS]) {
    const hp = level.halfpipes.find(candidate => Math.abs(candidate.cross - wall.baseX) < 0.01);
    assert.ok(hp && hp.isOpen(1) && !hp.isOpen(-1) && Math.abs(hp.lipYOf(-1) - wall.lipY) < 1e-9 && hp.deckOf(-1) === wall.deck,
      `${wall.name}: the same one wall, straight face and deck as in the side-scrolling lab`);
  }
  assert.equal(level.zoneAt(entry.data.spawn[0], entry.data.spawn[2]), null);
  assert.ok(level.laneActive, 'the lane is live');
  const dirAt = x => level.cameraDirAt(x, 4, 0);
  for (const x of [entry.data.spawn[0], YARD_GRAB.lipX, YARD_VAULT.baseX, P0.cross, BASIN.x0 + 10, VALLEY.cross, FINISH.x0 + 5]) {
    const d = dirAt(x);
    assert.ok(d && d.x > 0.999 && Math.abs(d.z) < 0.01, `the frame points east down the course at x ${f1(x)}`);
  }

  // ---- the frame, as the game supplies it -------------------------------------
  // main.ts eases the authored camera's heading toward the lane's and hands it to the player before each step.
  const cam = { x: 1, z: 0 };
  const resetCamera = () => { const d = level.cameraDirAt(p.pos.x, p.pos.y, p.pos.z) ?? { x: 0, z: -1 }; cam.x = d.x; cam.z = d.z; p.camDir.set(cam.x, 0, cam.z); };
  const aim = () => {
    const want = level.cameraDirAt(p.pos.x, p.pos.y, p.pos.z) ?? { x: 0, z: -1 }, k = Math.min(1, 3.5 * dt);
    cam.x += (want.x - cam.x) * k; cam.z += (want.z - cam.z) * k;
    const length = Math.hypot(cam.x, cam.z);
    if (length < 0.01) { cam.x = want.x; cam.z = want.z; } else { cam.x /= length; cam.z /= length; }
    p.camDir.set(cam.x, 0, cam.z);
  };
  /** A world direction (east, south) held on the stick of a player looking along `cam`. */
  const held = (east, south) => ({ moveX: east * -cam.z + south * cam.x, moveY: east * cam.x + south * cam.z });
  const step = input => { aim(); p.step(dt, input, level); level.update(dt); p.stepDropInPresentation(); input.consumeEdges(); };
  p.competitionMode = false;
  p.endlessDeaths = true;

  // ---- 1 · the whole course, on a stick held forward --------------------------
  const bot = makeCourseBot({ p, level, CONST, lab, makeInput, parts });
  /** The bot decides in the course's terms (east or west, a lean on a rail). This holds that as a forward player does. */
  const forwardPad = pad => p.state === 'grind'
    ? { ...pad, moveY: 0 } // on a rail left and right are the lean, whichever way the camera looks
    : { ...pad, ...held(pad.moveX, -pad.moveY) };
  const play = (opts = {}) => {
    const run = bot.start(opts);
    resetCamera();
    let sideways = 0, forward = 0;
    for (let i = 0; i < run.steps; i++) {
      const pad = forwardPad(run.decide());
      if (p.state !== 'grind') { sideways = Math.max(sideways, Math.abs(pad.moveX)); forward = Math.max(forward, pad.moveY); }
      step(Object.assign(makeInput({ moveX: pad.moveX, moveY: pad.moveY }), pad));
      if (run.observe()) break;
    }
    return Object.assign(run.log, { sideways, forward });
  };
  const run = play();
  assert.ok(run.finished, `the course finishes on a stick held forward (stopped at x ${f1(p.pos.x)}, t ${f1(run.t)}; ${run.trouble.join('; ')})`);
  assert.ok(run.forward > 0.99 && run.sideways < 0.01, 'off the rails the pad was forward and back only: left and right were never needed');
  assert.equal(run.deaths + run.bails, 0, `no death or bail on the intended line (${run.trouble.join('; ')})`);
  assert.ok(run.maxZ < 0.4, `held straight, the run stays on the centre line with no walls holding it there (max |z| ${run.maxZ.toFixed(2)})`);
  assert.ok(Math.abs(run.minY - BASIN.top) < 0.05 && run.maxY > VALLEY_BRINK.top + 5, `basin floor to over the valley brink (y ${f1(run.minY)} to ${f1(run.maxY)})`);
  assert.equal(run.checkpoints, 12, `all twelve checkpoints (not banked: ${level.checkpoints.flatMap((c, k) => c.active ? [] : [`#${k + 1} at x ${f1(c.mesh.position.x)}`]).join(', ') || 'none'})`);
  for (const q of [P0, P1, DEEP, VALLEY, SWITCH_PIPE, C1, RAIL_PIPE, LONG_PIPE]) {
    const perch = run.perches.find(m => m.pipe === q.name);
    assert.ok(perch && perch.fromFoot && Math.abs(perch.x - q.westLip) < 1e-6 && perch.arrived < 2.2,
      `${q.name}: walking forward to the near coping puts him on his board at it, waiting (arrived at ${perch ? perch.arrived.toFixed(2) : '?'} m/s)`);
    const mount = run.mounts.find(m => m.pipe === q.name);
    assert.ok(mount && mount.fromPerch && Math.abs(mount.x - q.westLip) < 0.2 && mount.y < q.westLipY && mount.y > q.westLipY - 0.6 && Math.abs(mount.speed - 4) < 0.01,
      `${q.name}: and Jump drops him in, on the wall just under the lip`);
  }
  for (const q of [P0, L1, DEEP, VALLEY, SWITCH_PIPE, C3, RAIL_CATCH]) {
    const out = run.exits.get(q.name);
    assert.ok(out && out.onBoard, `${q.name}: Jump in the far hang with the stick held forward pops out over the far lip, onto the board`);
    assert.ok(out.onFoot && out.offAfter < 1.5, `${q.name}: and the brake has him off it (${out.onFoot ? out.offAfter.toFixed(2) + ' s' : 'never'})`);
  }
  for (const q of [P1, C1, C2]) assert.ok(run.transfers.has(q.name), `${q.name}: the same input over a shared ridge is the spine transfer`);
  assert.equal(run.grinds.length, 2, 'both rails are caught out of their hangs and ridden');
  assert.ok(run.switchAt !== null, 'the ! over the switch pipe is headed out of the near hang');
  assert.ok(run.maxHeadingZ < 1e-6, 'in a pipe the board stays on the line across it');
  const sideways = run.maxZ;

  // ---- 2 · a hang has no travel stick to the side -----------------------------
  // Seen from the side, left and right are the way in and out of a pipe, so the direction held up a wall
  // spins nothing until it is let go. From behind they are neither: a direction to the side is a fresh one.
  {
    const hp = level.halfpipes.find(candidate => Math.abs(candidate.cross - P0.cross) < 0.01);
    p.rawInput = makeInput({ moveX: 1, moveY: 0 });
    p.camDir.set(1, 0, 0);
    assert.equal(p.sideOnTravelStick(hp), 0, 'camera behind: right on the stick is not the travel stick');
    p.camDir.set(0, 0, -1);
    assert.equal(p.sideOnTravelStick(hp), 1, 'camera to the side: right on the stick is');
    p.rawInput = makeInput({ moveX: -1, moveY: 0 });
    assert.equal(p.sideOnTravelStick(hp), -1);
    p.rawInput = makeInput({ moveX: 0.2, moveY: 1 });
    assert.equal(p.sideOnTravelStick(hp), 0, 'a stick at rest to the side is nothing in either view');
  }

  // ---- 3 · the wall yard, both ways ---------------------------------------------
  // The run starts on top of it, so forward from the spawn is down it: on his board at its highest coping,
  // waiting to be told (the route above drops in there and rides the yard down). Run back up it from its
  // foot instead, the stick pulled back toward the camera, and each wall answers a runner as it does in
  // the side view: out over the first two, a catch and a pull-up on the third, and the fourth is too high.
  {
    const V = p.pos.constructor;
    level.reset(true); p.respawn(level, true); resetCamera();
    assert.ok(cam.x > 0.999, 'at the spawn the camera looks down the course');
    for (let i = 0; i < 180 && !p.dropInPerch; i++) step(makeInput({ moveX: 0, moveY: 1 }));
    assert.ok(p.dropInPerch && p.freeSkate && Math.abs(p.pos.x - YARD_MISS.lipX) < 1e-6 && Math.abs(p.pos.y - YARD_MISS.lipY) < 1e-6,
      `forward from the spawn: on his board at the highest wall's coping, waiting (x ${f1(p.pos.x)}, y ${f1(p.pos.y)})`);
    level.reset(true);
    p.respawn(level, true, false, { position: new V(YARD_VAULT.baseX + 3, YARD_VAULT.floorY + 0.12, 0), heading: new V(-1, 0, 0) });
    resetCamera();
    let hung = false, top = -Infinity, west = Infinity, turned = false;
    const decks = new Set();
    for (let i = 0; i < 1500; i++) {
      step(makeInput({ moveX: 0, moveY: -1 }));
      turned ||= cam.x < 0.999;
      if (p.state === 'hang') hung = true;
      if (p.grounded && p.state === 'ride') {
        for (const wall of [YARD_VAULT, YARD_CLIMB, YARD_GRAB, YARD_MISS]) if (Math.abs(p.pos.y - wall.lipY) < 0.05 && p.pos.x < wall.lipX - 0.3) decks.add(wall.name);
      }
      top = Math.max(top, p.pos.y); west = Math.min(west, p.pos.x);
    }
    assert.ok(!turned, 'the frame goes on looking east: he runs at the walls toward the camera');
    assert.ok(decks.has(YARD_VAULT.name) && decks.has(YARD_CLIMB.name) && decks.has(YARD_GRAB.name), `back at the walls takes the first three (${[...decks].join(', ')})`);
    assert.ok(hung, 'the third is caught by the lip and pulled up over with the stick held back');
    assert.ok(!decks.has(YARD_MISS.name) && top < YARD_MISS.lipY - 0.5 && west > YARD_MISS.lipX - 0.2, `the fourth is too high (reached y ${f1(top)} of ${YARD_MISS.lipY})`);
    assert.equal(p.totalDeaths, 0);
  }

  // ---- 4 · the whole width is play --------------------------------------------
  // (on the arrival floor past the slot steps, a short walk from P0)
  {
    const V = p.pos.constructor, floorY = lab.SLOT_START_TOP + 0.12;
    level.reset(true); p.respawn(level, true, false, { position: new V(-6, floorY, 0), heading: new V(1, 0, 0) }); resetCamera();
    for (let i = 0; i < 150; i++) step(makeInput({ moveX: 1, moveY: 0 })); // right of a camera looking east: south
    assert.ok(p.pos.z > 2.2 && p.pos.z < 3, `a walker leaves the centre line and is stopped at the edge of the floor (z ${p.pos.z.toFixed(2)})`);
    assert.ok(p.grounded && Math.abs(p.pos.y - floorY) < 0.2, 'still on the floor');
    for (let i = 0; i < 300; i++) step(makeInput({ moveX: -1, moveY: 0 }));
    assert.ok(p.pos.z < -2.2 && p.pos.z > -3, `...and at the other (z ${p.pos.z.toFixed(2)})`);
    // down the course along that edge: to P0's lip a long way off the centre line, and it is the same lip there
    for (let i = 0; i < 400 && !p.dropInPerch; i++) step(makeInput({ moveX: 0, moveY: 1 }));
    assert.ok(p.dropInPerch && p.freeSkate && Math.abs(p.pos.x - P0.westLip) < 1e-6 && Math.abs(p.pos.z) > 2,
      `he is on his board at P0's coping wherever along it he comes to it (z ${p.pos.z.toFixed(2)})`);
    // ...forward still held: he waits. Let go and pressed forward again: he drops in.
    for (let i = 0; i < 60; i++) step(makeInput({ moveX: 0, moveY: 1 }));
    assert.ok(p.dropInPerch, 'forward held all the way leaves him waiting there');
    for (let i = 0; i < 8; i++) step(makeInput());
    for (let i = 0; i < 60 && !(p.freeSkate && p.groundHit?.halfpipe); i++) step(makeInput({ moveX: 0, moveY: 1 }));
    assert.ok(p.freeSkate && p.groundHit?.halfpipe && Math.abs(p.pos.z) > 2, `and forward pressed afresh drops him in there (z ${p.pos.z.toFixed(2)})`);
  }

  level.dispose();

  // ---- 5 · along the pipe ------------------------------------------------------
  // Met head-on a pipe has a width: left and right carve him along it, beside the swing and never in its way (PIPE_CARVE in
  // player.ts). One wide pipe, crossed eastward and into the screen, and the first of them again from the side.
  {
    const R = 3.5, F = 4, W = 10.4, DECK = 8, lip = -(F + R), { setLegacyLipRollReplay } = await server.ssrLoadModule('/src/boardRulesPolicy.ts');
    const wide = (east, side) => { const at = (u, y, w) => east ? [u, y, w] : [w, y, -u], box = (u, y, long) => ({ t: 'platform', p: at(u, y, 0), s: east ? [long, 1, 12] : [12, 1, long] });
      return { v: 1, name: 'wide', spawn: at(lip - DECK + 1, R + .12, 0), killY: -30, components: [box(0, -1.5, 120), box(lip - DECK - 20 + .02, R - .5, 40), box(-lip + DECK + 20 - .02, R - .5, 40),
        { t: 'vertramp', vkind: 'half', p: [0, 0, 0], len: W, rise: R, w: F, yaw: east ? 0 : 90, sideOn: true, wallRise: [R, R], wallDeck: [DECK, DECK] },
        ...(side ? [{ t: 'zone', p: [0, 0, 0], s: [140, 1, 30], dir: 'E', sideOn: true }] : []), { t: 'camnode', p: at(-60, 0, 0) }, { t: 'camnode', p: at(60, 0, 0) }, { t: 'gate', p: at(58, R, 0), yaw: east ? 90 : 0 }] }; };
    const told = [];
    for (const [name, east, side] of [['crossed eastward', true, false], ['crossed into the screen', false, false], ['seen from the side', true, true]]) {
      const course = new Level(scene, { id: `__wide-${name}`, name, data: wide(east, side) });
      const along = () => east ? p.pos.x : -p.pos.z, over = () => east ? p.pos.z : p.pos.x; // (on along the line; to the right of it, seen from behind)
      /** Rolls him over the near lip at a cruise, forward held; `pad(t, h)` is the rest of the stick, `t` seconds after the lip, `h` into a hang. */
      const ride = pad => {
        course.reset(true); p.respawn(course, true); const at = lip - 4, V = p.pos.constructor; p.pos.copy(east ? new V(at, R + .02, 0) : new V(0, R + .02, -at)); p.prevPos.copy(p.pos);
        const go = q => { p.camDir.set(side || !east ? 0 : 1, 0, side || !east ? -1 : 0); const { on = 1, right = 0, ...rest } = q; p.step(dt, makeInput({ ...rest, moveX: side ? on : right, moveY: side ? -right : on }), course); course.update(dt); };
        for (let i = 0; i < 3; i++) go({ on: 0 });
        p.freeSkate = true; p.axisF.copy(east ? new V(1, 0, 0) : new V(0, 0, -1)); p.axisL.crossVectors(new V(0, 1, 0), p.axisF).normalize(); p.speed = 12; p.visualYaw = Math.atan2(p.axisF.x, p.axisF.z);
        const log = { down: null, side: 0, mid: null, hang: null, back: null, most: 0, spin: 0, drift: 0, straight: null, fell: false, out: null, jump: 0 }; let from = null, air = 0, hangAt = null, letGo = null, v0 = null, last = 0;
        for (let i = 0; i < 230; i++) {
          const t = from === null ? -1 : (i - from) / 60, h = p.vertAir ? ++air / 60 : (air = 0), q = pad(t, h, log); go(q);
          if (from === null) { if (along() > lip) { from = i; last = over(); } continue; }
          const v = (over() - last) * 60; last = over(); log.jump = Math.max(log.jump, Math.abs(v - (v0 ?? v))); v0 = v;
          if (Math.abs(over()) > Math.abs(log.most)) log.most = over(); if (log.down === null && p.grounded) { log.down = t; log.side = over(); }
          log.spin = Math.max(log.spin, Math.abs(p.grabSpinAngle)); if (log.mid === null && along() > 0) log.mid = t;
          if (q.right) letGo = null; else { letGo ??= t; if (log.straight === null && log.most && Math.abs(v) < .05) log.straight = t - letGo; }
          if (log.hang === null && p.vertAir && along() > 0) { log.hang = t; hangAt = over(); } if (hangAt !== null && log.back === null) log.drift = over() - hangAt;
          if (p.isBailing || p.state === 'dead') { log.fell = true; break; }
          if (log.hang !== null && p.grounded && !p.vertAir) { if (p.pos.y > R - .2 && along() > -lip) { log.out = { on: along() + lip, over: over(), speed: p.speed }; break; } if (p.pos.y < R - .3) { log.back ??= t; if (t > log.back + .4) break; } }
        }
        return log;
      };
      const f2 = v => v === null ? '-' : v.toFixed(2), say = l => `middle ${f2(l.mid)} s, hang ${f2(l.hang)} s, back ${f2(l.back)} s, ${f2(l.most)} m to the right at most`;
      const plain = ride(() => ({}));
      assert.ok(!plain.fell && plain.hang !== null && plain.back !== null && Math.abs(plain.most) < .01, `${name}: only forward held, he crosses on one line (${say(plain)})`);
      for (const way of [1, -1]) {
        const hand = way > 0 ? 'right' : 'left', held = ride(t => ({ right: t > .26 ? way * .8 : 0 })); // (from where his wheels are down in the pipe)
        // (the air off the lip is a quarter of a second, and he is over the pipe in it: the stick does there what it does in the pipe, and turns nobody)
        const nudged = ride(t => ({ right: t > .05 && t < .22 ? way : 0 })), eager = ride(t => ({ right: t >= 0 ? way * .8 : 0 }));
        assert.ok(!nudged.fell && nudged.spin === 0 && nudged.hang !== null, `${name}: ${hand} pressed in the air off the lip turns nobody (${say(nudged)}, ${(nudged.spin * 57.3).toFixed(0)} degrees)`);
        if (side) { assert.ok(!held.fell && [held, nudged, eager].every(run => Math.abs(run.most) < .01), `${name}: up and down on the stick move nobody along the pipe`); continue; }
        assert.ok(nudged.side * way > .35 && eager.side * way > .6, `${name}: ${hand} takes hold in the air off the lip already (${f2(nudged.side)} m and ${f2(eager.side)} m along the pipe when his wheels are down)`);
        assert.ok(!eager.fell && eager.spin === 0 && Math.abs(eager.down - plain.down) < .02 && Math.abs(eager.hang - plain.hang) < .07 && eager.most * way < W / 2 - .19 && eager.jump < 1.25,
          `${name}: ${hand} held from the lip on neither changes the time nor takes him off the end (${say(eager)}, ${eager.jump.toFixed(2)} m/s in one step)`);
        assert.ok(!held.fell && held.spin === 0, `${name}: ${hand} held all the way over neither spins him nor throws him`);
        assert.ok(Math.abs(held.mid - plain.mid) < .06 && Math.abs(held.hang - plain.hang) < .07 && Math.abs(held.back - plain.back) < .12, `${name}: ${hand} held changes nothing about the crossing's time (${say(held)}; straight ${say(plain)})`);
        assert.ok(held.most * way > 4 && held.most * way < W / 2 - .19, `${name}: ${hand} held carries him to that end of the pipe and never off it (${say(held)})`);
        assert.ok(held.jump < 1.25, `${name}: and he comes to rest there, he is not stopped dead (${held.jump.toFixed(2)} m/s in one step)`);
        const steered = ride(() => ({ right: way * .5 })); // held on the deck already: he comes over the lip at an angle
        assert.ok(!steered.fell && steered.hang !== null && steered.back !== null && steered.back - steered.hang > 1 && Math.abs(steered.most) < W / 2 && steered.jump < 1.6,
          `${name}: steered ${hand} from the deck he lands in the pipe, is brought in from its end, and his hang keeps its wall (${say(steered)})`);
        const tap = ride(t => ({ right: t > .35 && t < .75 ? way * .8 : 0 }));
        assert.ok(tap.most * way > 1.2 && tap.most * way < 3 && tap.straight !== null && tap.straight < 1 && tap.spin === 0, `${name}: let go he straightens (${say(tap)}, ${f2(tap.straight)} s)`);
        const fresh = ride((t, h) => h > .15 && h < .5 ? { on: 0, right: way } : {});
        assert.ok(fresh.spin > 2 && Math.abs(fresh.drift) < .05 && Math.abs(fresh.most) < .05, `${name}: ${hand} pressed afresh in a hang is a spin, on the spot (${(fresh.spin * 57.3).toFixed(0)} degrees, ${f2(fresh.drift)} m)`);
        const out = ride((t, h) => ({ right: way * .8, ...(h > .1 && h < .2 ? { jumpHeld: true, jumpPressed: h < .12 } : h >= .2 && h < .217 ? { jumpReleased: true } : {}) }));
        assert.ok(out.out && !out.fell && out.out.over * way > 3.5 && out.out.speed > 3, `${name}: Jump in that hang still takes him out over the far lip, ${hand} of the line (${out.out ? f2(out.out.over) : 'no landing'})`);
        if (way > 0) told.push(`${f2(held.most)} m`);
        setLegacyLipRollReplay(true); try { assert.ok(Math.abs(ride(t => ({ right: t > .34 ? way * .8 : 0 })).most) < .01, `${name}: an old take keeps to its line`); } finally { setLegacyLipRollReplay(false); }
      }
      course.dispose();
    }
    console.log(`PASS along the pipe: right or left held through one 10.4 m wide crossing carries him ${told.join(' and ')} along it in the crossing's own time.`);
  }

  console.log(`PASS Side Pipe Lab (Forward): the same ${parts.filter(c => c.grp !== CAMERA).length} parts met head-on; finished in ${f1(run.t)} s on a stick held forward ` +
    `(max |z| ${sideways.toFixed(2)} with no plane walls), ${run.exits.size} pop-outs, ${run.transfers.size} spine transfers, ${run.grinds.length} rails; ` +
    'the run starts down the wall yard, and its four walls answer a runner from behind.');
});

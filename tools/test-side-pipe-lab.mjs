// Side Pipe Lab: the REAL Player and Level play the course a side-scrolling
// player would — right held from the first step to the gate, a jump at each
// gap, step and falling stair, a spin at each enemy, box and checkpoint, Jump
// in each east hang to pop out or transfer, the brake down the wall yard the
// run starts on top of, a wait for each lift, ferry, timed pad, crusher and
// Whirler, the grind button at the two rails — and every claim the level
// makes is measured rather than assumed.
//
//   node tools/test-side-pipe-lab.mjs        (npm run check:side-pipe)
//
// What is asserted:
//   · THE START, on the deck on top of the wall yard: on his board at its
//     highest coping, in with Jump, and down its walls on the brake, off the
//     board before the boxes riding the conveyor at its foot;
//   · THE SLOT STEPS after it: the plane opens to the floors' whole depth
//     there and funnels back to its line after; a walker by the cliff keeps the
//     going step's last sliver well after one on the centre line loses it; a
//     step's edge is caught like a ledge, and a step going into the wall carries
//     the hang into the cliff, which knocks it off; the course's one flat lens
//     frames the stretch; the route crosses the debut and hops the three across
//     their swaps;
//   · the level data survives the same normaliser an imported level does, and
//     the normaliser refuses the side-on and long-lens fields anywhere they do
//     not belong;
//   · THE LONG LENS: the level's one camera view holds its 52 m distance (the
//     close rig stops at 18 m) through an 18° lens, so the frame is the size
//     it was and the picture is flat;
//   · walking off a deck across a coping mounts the board on the wall (every
//     pipe that is walked into), the ride never leaves the single play plane,
//     and the drop-in is DRAWN as one continuous curve;
//   · popping out takes the spine transfer's input — Jump in the hang with the
//     stick held out over the lip — and lands on the board, like any air: he
//     gets off it by braking (the bot does, the course between pipes being
//     walked) or by rolling to a stop; the stick alone never leaves a pipe;
//   · P1 PUMP: a held direction alone falls short of the 7 m east lip on the
//     first swing, hangs off the WEST lip on the way back, clears the lip on a
//     later swing and transfers over the ridge; holding X clears it at once;
//   · P2 PLUNGE: the 8.5 m drop-in is seated like any other, and its air,
//     ridden instead of popped, hangs higher than the brink it dropped from
//     and heads the box that an early pop-out leaves alone;
//   · the falling stairs are crossed one jump each, the trampoline clears its
//     wall without touching the perch (and reaches the perch with Jump held),
//     a stomp on the Mossback heads the row over it;
//   · both lifts and the ferry are ridden, the three timed pads are stepped
//     on while lit, both crushers are passed while raised — and a run that
//     does not wait for them dies there;
//   · every enemy kind on the course is beaten the way its floor teaches:
//     crab, Bristleback, Watcher (a jump-spin), Spring Frog and Whirler
//     (between its blades) by a spin, the Mossback jumped;
//   · P3 VALLEY: the drop brings smashing speed to the stack on the riding
//     line and the crab beyond it is spun from the board; unspun, it costs;
//   · P4 SWITCH: the rider skips the first exit over the pit,
//     the west hang heads the `!`, and only then does the pop-out land;
//   · P5–P7 CASCADE: two spine transfers in a row, each ridge crossed in the
//     air, and the last pipe popped out of;
//   · P8 RAIL: the hang catches the rail and, on the travel stick alone, the
//     grind rides it into the next pipe; the grind button held too early
//     parks a lip stall instead, which settles back into the pipe;
//   · P10 LONG RAIL: on the travel stick alone the needle runs away and the
//     grind is lost; let go and balanced, it is ridden to the finish floor;
//   · on a rail the stick held at the catch is not a lean (held or let go, the
//     needle ends in the same place), and in the air off a rail's end the
//     stick toward travel never spins the board;
//   · a step lower than the skater's reach is never hung from: rolled into
//     on the board it is BUMPED, and walked into or jumped at on foot it is
//     clambered (the box clamber every level has);
//   · a board thrown away in a hang falls, lands in the pipe and comes to rest;
//   · on the one-line zone the stick against travel brakes the board, and the
//     pipe is ridden back westward the same way;
//   · a jump into a pipe on a diagonal stick still rides its cross axis;
//   · a hang off the straight face of the wall yard's second wall comes back
//     to that face: no step on the deck behind its lip, and no frame of the
//     way back turns the board more than a few degrees or moves it 0.15 m
//     against his hips; and over the curve at the foot of that wall, up into it
//     and down it and out along the deck below, the board is drawn on the ground
//     it is on, turning as that ground turns;
//   · the air out of a pipe begins as slowly as the hang ended: the first
//     frames of a pop-out turn the board a few degrees, not eighteen;
//   · a hang that heads a solid over a bare lip stays on its line;
//   · a death returns to the last banked checkpoint, in front of its pipe.
// Each runtime rule among those, removed, fails this file by name.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';
import { makeCourseBot } from './side-pipe-lab-bot.mjs';

await withSkateRuntime(async ({ server, scene, player: p, level: stock, CONST }) => {
  const lab = await server.ssrLoadModule('/src/levels/side-pipe-lab.ts');
  const { Level, findLevel, normalizeCustomLevelData } = await server.ssrLoadModule('/src/level.ts');
  const { CameraViewFraming } = await server.ssrLoadModule('/src/cameraViews.ts');
  const { P0, P1, L1, SPINE_LANDING, DEEP, BIG_AIR, CRUMBLE_STAIRS, BASIN, TRAMPOLINE, LEDGE_A, PERCH, LIFT1, LEDGE_B, PHASE_DEBUT, PHASE_PAIR,
    LIFT2, LEDGE_C, FERRY, GALLERY, VALLEY_BRINK, VALLEY, VALLEY_STACK, SWITCH_PIPE, SWITCH_SLAB, C1, C2, C3, RAIL_PIPE, RAIL, RAIL_CATCH,
    LONG_PIPE, LONG_RAIL, FINISH, YARD_VAULT, YARD_MISS, CONVEYOR } = lab;
  stock.dispose();

  // ---- the data contract ----------------------------------------------------
  const entry = findLevel('side-pipe-lab');
  assert.ok(entry?.data, 'Side Pipe Lab is a registered, data-built level');
  const normalised = normalizeCustomLevelData(JSON.parse(JSON.stringify(entry.data)));
  assert.ok(normalised, 'the level data passes the import normaliser (side-on pipe and long-lens fields included)');
  const parts = entry.data.components;
  const count = t => parts.filter(c => c.t === t).length;
  assert.equal(count('gate'), 1, 'one finish gate');
  const pipes = parts.filter(c => c.t === 'vertramp' && c.vkind === 'half');
  assert.equal(pipes.length, 12, 'twelve pipes');
  assert.ok(pipes.every(c => c.sideOn === true && c.yaw === 0), 'every pipe is a side-on half');
  // (the only other verts are the wall yard's four quarters behind the start: met on foot, and not on the course)
  const walls = parts.filter(c => c.t === 'vertramp' && c.vkind !== 'half');
  assert.ok(walls.length === 4 && walls.every(c => c.vkind === 'quarter' && c.yaw === 180 && c.p[0] < 0 && /^Wall yard/.test(c.nm)), 'four yard walls, all behind the start');
  const zones = parts.filter(c => c.t === 'zone');
  assert.ok(zones.length === 1 && zones[0].dir === 'E' && zones[0].sideOn === true,
    'the whole course is one east travel zone, played on one line');
  const blocks = parts.filter(c => c.t === 'platform');
  assert.ok(entry.data.killY < Math.min(...blocks.map(c => c.p[1] - c.s[1] / 2)), 'killY sits below every floor');
  assert.deepEqual([count('slotstep'), count('crumble'), count('trampoline'), count('mover'), count('phasepad'), count('crusher'), count('rail'), count('checkpoint')],
    [4, 4, 1, 3, 3, 2, 2, 12], 'the hazard vocabulary: 4 slot steps, 4 falling slabs, a trampoline, 2 lifts and a ferry, 3 timed pads, 2 crushers, 2 rails, 12 checkpoints');
  const foes = parts.filter(c => c.t === 'enemy').map(c => c.foe).sort();
  assert.deepEqual(foes, ['airlane', 'airlane', 'grunt', 'grunt', 'grunt', 'grunt', 'spiker', 'spiker', 'spinner', 'turtle'],
    'six enemy kinds, ten enemies');
  assert.ok(VALLEY_BRINK.top - BASIN.top >= 16 && SPINE_LANDING.top - BASIN.top >= 11 && LONG_RAIL.y0 - LONG_RAIL.y1 >= 16,
    'the height graph: 11 m down to the basin, 16 m back up to the valley brink, 16 m down the last rail');
  const withPart = extra => { const data = JSON.parse(JSON.stringify(entry.data)); data.components.push(extra); return normalizeCustomLevelData(data); };
  for (const bad of [
    { t: 'vertramp', p: [0, 0, 0], sideOn: true, vkind: 'half', pts: [[0, 0], [0, 10]] }, // swept path
    { t: 'vertramp', p: [0, 0, 0], sideOn: true, vkind: 'half', yaw: 30 }, // not axis-aligned
    { t: 'vertramp', p: [0, 0, 0], vkind: 'half', wallRise: [3, 5] }, // per-wall shape without sideOn
    { t: 'vertramp', p: [0, 0, 0], sideOn: true, vkind: 'half', wallRise: [0, 0] }, // no wall at all
    { t: 'platform', p: [0, 0, 0], sideOn: true }, // not a pipe
    { t: 'platform', p: [0, 0, 0], fatalOnFoot: true },
    { t: 'vertramp', p: [0, 0, 0], vkind: 'half', sideOn: true, fatalOnFoot: 'yes' },
    { t: 'platform', p: [0, 0, 0], pickupLift: true },
    { t: 'mover', p: [0, 0, 0], axis: 'z', pickupLift: true },
    { t: 'mover', p: [0, 0, 0], axis: 'y', pickupLift: true, vertices: [0,0,0,0,1,0,1,0,0] },
    { t: 'zone', p: [0, 0, 500], s: [10, 1, 10], dir: 'N', sideOn: true }, // a line zone runs east/west
  ]) assert.equal(withPart(bad), null, `the normaliser rejects ${JSON.stringify(bad)}`);
  // the long lens is a kept distance or it is nothing
  const lens = { t: 'camnode', p: [0, 900, 0], s: [10, 10, 10], cameraView: true, cameraPresentationOnly: true,
    cameraPosition: [0, 905, 40], cameraTarget: [0, 900, 0], cameraFollowDistance: 40, cameraFov: 20, cameraTelephoto: true };
  assert.equal(withPart(lens), null, 'the normaliser rejects a long lens that does not keep its distance');
  assert.ok(withPart({ ...lens, cameraKeepDistance: true }), '...and accepts the same view with cameraKeepDistance');

  const level = new Level(scene, entry);
  scene.updateMatrixWorld(true);
  // Every vert in the side-on stretch rides the one analytic profile: the twelve pipes of the course, and the
  // wall yard's four quarters with their straight faces and decks. None of them is a special kind of part.
  assert.equal(level.halfpipes.length, 16);
  assert.ok(level.halfpipes.every(hp => hp.sideOn), 'all sixteen ride the analytic side-on backing');
  for (const wall of [lab.YARD_VAULT, lab.YARD_CLIMB, lab.YARD_GRAB, lab.YARD_MISS]) {
    const hp = level.halfpipes.find(candidate => Math.abs(candidate.cross - wall.baseX) < 0.01);
    assert.ok(hp && hp.isOpen(1) && !hp.isOpen(-1), `${wall.name}: one wall, to the west, and the flat open to the east`);
    assert.ok(Math.abs(hp.lipYOf(-1) - wall.lipY) < 1e-9 && Math.abs((hp.cross - hp.lipXOf(-1)) - wall.lipX) < 1e-9, `${wall.name}: its coping is where the level puts it`);
    assert.ok(Math.abs(hp.lipRiseOf(-1) - (wall.lipY - wall.floorY - 2.5)) < 1e-9 && hp.deckOf(-1) === wall.deck, `${wall.name}: with its straight face and its deck`);
    // the profile is one line from the flat to the coping: the curve, then the face
    const top = hp.uLipOf(-1), arc = 2.5 * Math.PI / 2;
    assert.ok(Math.abs(hp.surfaceY(-arc) - (wall.floorY + 2.5)) < 1e-9 && Math.abs(hp.surfaceY(-top) - wall.lipY) < 1e-9 && Math.abs(hp.theta(-top) - Math.PI / 2) < 1e-9, `${wall.name}: the face stands straight up from the top of the curve to the lip`);
    const mid = hp.project(wall.lipX + 0.2, wall.lipY - 0.3);
    assert.ok(hp.lipRiseOf(-1) < 0.31 || (mid && Math.abs(mid.cross - wall.lipX) < 1e-9 && Math.abs(mid.y - (wall.lipY - 0.3)) < 1e-9 && Math.abs(mid.pen + 0.2) < 1e-9), `${wall.name}: a body beside the face is beside it, level with itself`);
    assert.equal(hp.project(wall.lipX + 0.2, wall.lipY + 0.2), null, `${wall.name}: and over the lip is air`);
  }
  const second = level.halfpipes.find(hp => Math.abs(hp.cross - L1.cross) < 0.01);
  const pump = level.halfpipes.find(hp => Math.abs(hp.cross - P1.cross) < 0.01);
  assert.equal(pump.lipYOf(-1), P1.westLipY);
  assert.equal(pump.lipYOf(1), P1.eastLipY);
  assert.ok(Math.abs(pump.lipYOf(1) - second.lipYOf(-1)) < 1e-9 &&
    Math.abs((pump.cross + pump.lipXOf(1)) - (second.cross - second.lipXOf(-1))) < 1e-9,
    'the pump pipe and the pipe behind it share one ridge');
  assert.ok(second.lipYOf(1) < second.lipYOf(-1) && second.deckOf(1) > 0, 'the second pipe has a lower, decked east wall: the next landing');

  // ---- the long lens ----------------------------------------------------------
  // One camera view frames the whole course. Through the rig's own widest side
  // view it stood 18 m away at 49°; the long lens stands 52 m away at 18°, which
  // is the same height of frame on the play plane with a third of the depth cue.
  {
    assert.equal(level.cameraPresentationViews.length, 1, 'one camera view frames the whole course, the slot steps at its start included');
    const view = level.cameraPresentationViews[0];
    assert.ok(view.cameraTelephoto && view.cameraKeepDistance && view.cameraFollowDistance === 52 && view.cameraFov === 18,
      'it is the long lens: 52 m, kept, through 18°');
    const shoot = v => {
      const framing = new CameraViewFraming();
      const camera = new THREE.PerspectiveCamera(49, 16 / 9, 0.1, 2000);
      camera.position.set(100, 9, 18); camera.lookAt(100, 4, 0); camera.updateMatrixWorld(true);
      framing.apply(camera, { view: v, weight: 1 }, new THREE.Vector3(100, 4, 0), true);
      return { out: camera.position.z, fov: camera.fov };
    };
    const long = shoot(view), close = shoot({ ...view, cameraTelephoto: false });
    assert.ok(long.out > 50 && long.fov === 18, `the long lens stands ${long.out.toFixed(1)} m out from the play plane`);
    assert.ok(close.out <= 18.01, `without the flag the same view is held to the close rig's 18 m (${close.out.toFixed(1)} m)`);
    const frame = d => 2 * d * Math.tan(THREE.MathUtils.degToRad(long.fov) / 2);
    assert.ok(Math.abs(frame(52) - 2 * 18 * Math.tan(THREE.MathUtils.degToRad(49) / 2)) < 0.2,
      `the frame is the height it was at 18 m through 49° (${frame(52).toFixed(1)} m)`);
    assert.ok((52 + 3) / (52 - 3) < 1.13, 'the 6 m of depth behind the line changes scale by under 13 % (it was 40 %)');
  }

  p.competitionMode = false;
  p.endlessDeaths = true;
  const measured = {};
  const bot = makeCourseBot({ p, level, CONST, lab, makeInput, parts });
  const { play, steps } = bot;
  // The drawn drop-in is advanced where the game advances it: after each step.
  // A walker who comes to a lip is on his board there, waiting to be told. The hand-driven scenarios below
  // hold a direction and mean to go in, so this tells him, with Jump, a tenth of a second after he is on
  // the coping. (`waitAtLips` leaves him waiting, for the scenarios that are about the wait.)
  let waitAtLips = false, lipWait = 0;
  const step = input => {
    lipWait = p.dropInPerch && p.dropInTipT < 0 ? lipWait + 1 : 0;
    if (!waitAtLips && lipWait === 6) input.jumpPressed = true;
    p.step(CONST.fixedStep, input, level); level.update(CONST.fixedStep); p.stepDropInPresentation(); input.consumeEdges();
  };
  assert.ok(steps.length >= 6 && steps.every(s => s.rise <= 1.61), `the on-foot steps are all within a tap jump (${steps.map(s => s.rise.toFixed(2))})`);
  const cratesAt = (x, y) => level.crates.filter(c => Math.abs(c.mesh.position.x - x) < 0.7 && (y === undefined || Math.abs(c.mesh.position.y - y) < 1.5));
  const f1 = v => v.toFixed(1);
  /** The checkpoints the last run left unbanked, by number and place (a count alone does not say which). */
  const unbanked = () => level.checkpoints.flatMap((c, k) => c.active ? [] : [`#${k + 1} at x ${f1(c.mesh.position.x)}`]).join(', ') || 'none';

  // Walk into the first lift pocket. A step down clears the previous
  // riser in collision space. The drawn rider follows it over several frames.
  {
    const x = (LIFT1.x0 + LIFT1.x1) / 2;
    const lift = level.movers.find(m => Math.abs(m.base.x - x) < .01);
    level.reset(true);
    p.respawn(level, true, false, { position: new THREE.Vector3(LIFT1.x0 - 1.5, LIFT1.low, 0), heading: new THREE.Vector3(1, 0, 0) });
    level.time = (Math.PI / 2 - lift.phase) / lift.speed;
    level.update(0);
    let last = p.pos.x, drawn = last, crossed = false, peak = 0;
    for (let i = 0; i < 78; i++) {
      p.beginFixedStep();
      step(makeInput({ moveX: crossed ? 0 : 1 }));
      p.commitRenderStep(level);
      p.applyRenderInterpolation(1);
      peak = Math.max(peak, Math.abs(p.renderPosition.x - drawn));
      drawn = p.renderPosition.x;
      p.restoreRenderPose();
      if (p.pos.x - last > .4) crossed = true;
      last = p.pos.x;
    }
    assert.ok(crossed && Math.abs(p.pos.y - (LIFT1.low - .5)) < .001, 'the walker clears the previous riser and rests in the pocket');
    assert.ok(peak < .25 && Math.abs(drawn - p.pos.x) < .001, `the step down draws continuously and settles, peak ${peak} m`);
    level.reset(true); p.respawn(level, true);
  }

  // Jump through the descending lift's opening from the recess. A solid
  // underside used to cancel this jump on its first rising step.
  {
    const { GEOMETRY_POLICY, setGeometryReplayPolicy } = await server.ssrLoadModule('/src/footMovementPolicy.ts');
    const start = (route, approach = false) => {
      const x = (route.x0 + route.x1) / 2;
      const lift = level.movers.find(m => Math.abs(m.base.x - x) < .01);
      const position = approach ? new THREE.Vector3(route.x0 - 3.2, route.low + .02, 0) : new THREE.Vector3(x, route.low - .48, 0);
      p.respawn(level, true, false, { position, heading: new THREE.Vector3(1, 0, 0) });
      level.time = ((approach ? Math.PI / 2 : Math.PI) - lift.phase) / lift.speed;
      level.update(0);
      return lift.mesh;
    };
    for (const crouch of [false, true]) {
      const deck = start(LIFT1);
      // Wait 0.7 s after mid-height, then charge for 0.15 s under the leaves.
      for (let i = 0; i < 51; i++)
        step(makeInput({ grabHeld: crouch, jumpPressed: i === 42, jumpHeld: i >= 42 }));
      assert.ok(p.grounded && p.groundHit?.mesh !== deck && p.crawling === crouch, 'charge under the descending lift');
      step(makeInput({ jumpReleased: true }));
      let cleared = false;
      for (let i = 0; i < 75 && !p.grounded; i++) {
        step(makeInput());
        if (p.vVel > 0 && p.pos.y > deck.position.y + .25) cleared = true;
      }
      assert.ok(cleared && p.grounded && p.groundHit?.mesh === deck, 'jump through the opening and land on the same lift');
    }
    // Push off from the bank, ollie into the pocket, then brake to a
    // complete stop. The lift should collect the parked board too.
    const receiver = start(LIFT1, true);
    for (let i = 0; i < 5; i++) step(makeInput());
    for (let i = 0; i < 70 && !p.freeSkate; i++) step(makeInput({ moveX: 1, jumpPressed: i === 0, jumpHeld: true }));
    step(makeInput({ moveX: 1, jumpReleased: true }));
    for (let i = 0; i < 70 && p.pos.x < LIFT1.x0 + .8; i++) step(makeInput({ moveX: 1 }));
    for (let i = 0; i < 50 && p.speed > .001; i++) step(makeInput({ moveX: -1 }));
    for (let i = 0; i < 36; i++) step(makeInput());
    assert.ok(p.parkBoardStanding && Math.abs(p.pos.y - (LIFT1.low - .5)) < .001, 'the board is parked on the recess floor');
    let previous = p.pos.y, peak = 0;
    for (let i = 0; i < 145; i++) {
      p.beginFixedStep(); step(makeInput()); p.commitRenderStep(level); p.applyRenderInterpolation(1);
      peak = Math.max(peak, Math.abs(p.renderPosition.y - previous));
      previous = p.renderPosition.y;
      p.restoreRenderPose();
      assert.ok(p.parkBoardStanding, 'the board stays planted through pickup');
    }
    assert.ok(p.groundHit?.mesh === receiver && p.pos.y > LIFT1.low + 1 && peak < .14, `smooth lift under a stopped board, peak ${peak} m`);
    // Place an ascending rider under each closed deck at mid-height.
    try {
      for (const [route, policy] of [[LIFT1, 9], [LIFT2, GEOMETRY_POLICY]]) {
        const deck = start(route);
        p.pos.y = deck.position.y - 1.2; p.prevPos.copy(p.pos);
        p.state = 'air'; p.grounded = false; p.vVel = 12.75;
        setGeometryReplayPolicy(policy);
        step(makeInput());
        assert.ok(p.state === 'air' && p.vVel === 0, route === LIFT1 ? 'old recordings still bonk' : 'the lift over a pit remains solid');
      }
    } finally { setGeometryReplayPolicy(GEOMETRY_POLICY); }
    p.respawn(level, true);
  }

  // ---- 0 · the slot steps: the course in depth, at its start -------------------
  {
    const { SLOT, SLOT_DEBUT, SLOT_RUN, SLOT_VIEW, SPAWN_X } = lab;
    const [debut, ...three] = level.slotSteps;
    assert.equal(level.slotSteps.length, 4, 'four slot steps at the start');
    assert.ok(Math.abs(debut.holder.position.x - (SLOT_DEBUT.x0 + SLOT_DEBUT.x1) / 2) < 1e-9 && SLOT_DEBUT.x1 - SLOT_DEBUT.x0 < 4.9 &&
      debut.cycle === SLOT.debutCycle && debut.slide === 1.5, 'the debut fills a gap a running jump clears anyway, on a slow clock');
    assert.ok(three.every(q => q.cycle === SLOT.cycle && q.clockPhase === 0 && q.beats === 2 && q.slide === 1.2) && three.map(q => q.beat).join() === '0,1,0',
      'the three take turns on one clock: the first and the third out together, the middle one between them');
    assert.ok(level.slotSteps.every(q => q.depth === 6 && Math.abs(q.holder.position.z - SLOT.face) < 1e-9), 'each reaches the whole 6 m from the cliff face');
    const hold = (input, seconds) => { for (let i = 0; i < Math.round(seconds / CONST.fixedStep); i++) step(makeInput(input)); };
    const place = (x, z, heading = 1) => {
      level.reset(true);
      p.respawn(level, true, false, { position: new THREE.Vector3(x, SLOT_START_TOP + 0.02, z), heading: new THREE.Vector3(heading, 0, 0) });
      hold({}, 0.3);
    };
    const SLOT_START_TOP = lab.SLOT_START_TOP;
    // In depth, here and only here: up walks to the cliff, down to the front edge. (On the fixed floor between
    // the debut and the three: the run starts on top of the wall yard, and the belt before the debut carries
    // a walker east while he walks in depth.)
    const between = (SLOT_DEBUT.x1 + SLOT_RUN[0].x0 - 3) / 2;
    place(between, 0); hold({ moveY: 1 }, 2);
    const back = p.pos.z; hold({ moveY: -1 }, 3);
    assert.ok(back < SLOT.face + 0.6 && p.pos.z > -SLOT.face - 0.6, `on the slot stretch the whole depth is play: from z ${f1(back)} by the cliff to ${f1(p.pos.z)} at the front`);
    place(SLOT_VIEW.x1 + 8, 0); hold({ moveY: 1 }, 1.5);
    assert.ok(Math.abs(p.pos.z) < 0.6, `past it the plane holds its one line again (z ${p.pos.z.toFixed(2)})`);
    // Left by the cliff with only right held, the funnel steers him back to the line before the first pipe.
    place(SLOT_VIEW.x1 - 2.5, SLOT.face + 0.6);
    let funnelled = false;
    for (let i = 0; i < 240 && p.pos.x < P0.westLip - 3.5; i++) { step(makeInput({ moveX: 1 })); }
    funnelled = Math.abs(p.pos.z) < 0.6 && p.pos.x >= P0.westLip - 3.6;
    assert.ok(funnelled, `walked out of the stretch along the cliff, he is back on the line by the first pipe's deck (x ${f1(p.pos.x)}, z ${p.pos.z.toFixed(2)})`);
    // THE WALL LINE: on the first of the three as it goes, a walker by the cliff keeps his footing well after one on the centre line.
    const first = three[0], swap = first.cycle / 2; // it starts into the wall half way round its clock
    const footing = z => {
      level.reset(true);
      level.time = swap - 0.4; level.update(0);
      p.respawn(level, true, false, { position: new THREE.Vector3((SLOT_RUN[0].x0 + SLOT_RUN[0].x1) / 2, SLOT_START_TOP + 0.02, z), heading: new THREE.Vector3(1, 0, 0) });
      for (let i = 0; i < 150; i++) {
        p.step(CONST.fixedStep, makeInput({}), level); level.update(CONST.fixedStep);
        if (i > 5 && !(p.grounded && p.surfaceName === 'slot step')) return level.time - swap - CONST.fixedStep;
      }
      return Infinity;
    };
    const centre = footing(0), wall = footing(SLOT.line);
    measured.slotFooting = `${centre.toFixed(2)} s on the centre line, ${wall.toFixed(2)} s by the cliff`;
    assert.ok(centre > 0.3 && centre < 0.75 && wall > centre + 0.25, `the going step holds a walker on the centre line ${centre.toFixed(2)} s into its slide and one by the cliff ${wall.toFixed(2)} s`);
    // THE CAMERA: the course's one flat long lens frames the stretch too.
    const { cameraViewAt } = await server.ssrLoadModule('/src/cameraViews.ts');
    const views = level.cameraPresentationViews, at = x => cameraViewAt(views, x, SLOT_START_TOP + 1, 0)?.view;
    assert.ok(at(SPAWN_X) === views[0] && at(between) === views[0] && at((SLOT_RUN[1].x0 + SLOT_RUN[1].x1) / 2) === views[0] && at(P0.westLip) === views[0],
      'the slot steps are seen through the same flat long lens as the rest of the course, from the spawn on');
    // A LEDGE: the edge of a step is caught like any other; as the step goes into the wall it carries the
    // hands with it, and the cliff under the slot knocks the body off.
    const hang = z => {
      level.reset(true);
      level.time = swap - 1; level.update(0); level.update(CONST.fixedStep);
      p.respawn(level, true, false, { position: new THREE.Vector3(SLOT_RUN[0].x0 - 0.55, SLOT_START_TOP - 1, z), heading: new THREE.Vector3(1, 0, 0) });
      p.pos.set(SLOT_RUN[0].x0 - 0.55, SLOT_START_TOP - 1, z); p.prevPos.copy(p.pos);
      p.state = 'air'; p.grounded = false; p.vVel = -1; p.walkVelocity.set(2, 0, 0); p.lastVelX = 2; p.lastVelZ = 0;
      let caught = null, off = null;
      for (let i = 0; i < 240 && !off; i++) {
        p.step(CONST.fixedStep, makeInput({}), level); level.update(CONST.fixedStep);
        if (p.state === 'hang' && !caught) caught = { z: p.pos.z };
        if (caught && p.state !== 'hang') off = { at: level.time - swap, z: p.pos.z, gap: level.slotStepWallGap(1, p.pos) };
      }
      return { caught, off };
    };
    for (const z of [0, SLOT.line]) {
      const { caught, off } = hang(z);
      assert.ok(caught && Math.abs(caught.z - z) < 0.05, `the first of the three is caught by its edge at z ${z}`);
      assert.ok(off && off.at > 0 && off.z < SLOT.face + 0.6 && off.gap >= 0.5,
        `...carried into the cliff as it goes, and knocked off at its face (${off?.at.toFixed(2)} s into the slide, z ${off?.z.toFixed(2)})`);
    }
  }

  // The scenarios about the first pipes start on the arrival floor past the slot steps.
  const ARRIVAL = [-6, lab.SLOT_START_TOP + 0.12];

  // ---- 1 · the whole course, the way it is meant to be held ------------------
  const run = play();
  assert.ok(run.finished, `the course finishes on held right (stopped at x ${p.pos.x.toFixed(1)}, t ${run.t.toFixed(1)}; ${run.trouble.join('; ')})`);
  assert.equal(run.deaths + run.bails, 0, `no death or bail on the intended line (${run.trouble.join('; ')})`);
  assert.equal(run.grabs, 0, `nothing on the course is climbed by the hands: every step is jumped (${run.trouble.join('; ')})`);
  assert.ok(run.maxZ < 0.4, `the ride never leaves the play plane (max |z| ${run.maxZ.toFixed(2)})`);
  // THE START is on top of the wall yard, and forward is down it: on his board at its highest coping, in with
  // Jump, and down its walls on the brake, so he is on his feet before the boxes riding the conveyor at its foot.
  const [yardPerch] = run.perches, [yardMount] = run.mounts;
  assert.ok(yardPerch && yardPerch.fromFoot && Math.abs(yardPerch.x - YARD_MISS.lipX) < 1e-6 && Math.abs(yardPerch.y - YARD_MISS.lipY) < 1e-6 &&
    yardMount?.fromPerch && Math.abs(yardMount.x - YARD_MISS.lipX) < 0.2,
    `the run starts on top of the wall yard: on his board at its highest coping, and in with Jump (${yardPerch ? `${f1(yardPerch.x)}, ${f1(yardPerch.y)}` : 'never'})`);
  assert.ok(run.yardOff && !run.yardOff.bailed && run.yardOff.x < CONVEYOR.x0 && run.yardOff.x > YARD_VAULT.baseX - 0.5,
    `...and braked down it he is off the board at its foot, before the conveyor (${run.yardOff ? `x ${f1(run.yardOff.x)}, ${f1(run.yardOff.t)} s` : 'never'})`);
  measured.yard = `off the board at x ${f1(run.yardOff.x)} ${f1(run.yardOff.t)} s after the spawn, ${f1(CONVEYOR.x0 - run.yardOff.x)} m short of the conveyor`;
  assert.equal(run.slots.size, 4, `the slot steps: the debut is walked across and each of the three is stood on (${[...run.slots]})`);
  assert.ok(Math.abs(run.minY - BASIN.top) < 0.05 && run.maxY > VALLEY_BRINK.top + 5,
    `the run goes from the basin floor to well over the valley brink (y ${f1(run.minY)} to ${f1(run.maxY)})`);
  // AT EACH LIP HE WALKS UP TO he is on his board, tail on the coping, and waits there to be told. (He used
  // to be put straight on the wall, rolling.) The bot tells him with Jump a tenth of a second on.
  for (const q of [P0, P1, DEEP, VALLEY, SWITCH_PIPE, C1, RAIL_PIPE, LONG_PIPE]) {
    const perch = run.perches.find(m => m.pipe === q.name);
    assert.ok(perch && perch.fromFoot && Math.abs(perch.x - q.westLip) < 1e-6 && Math.abs(perch.y - q.westLipY) < 1e-6,
      `${q.name}: coming to the west coping on foot puts him on his board AT it (${perch ? perch.x.toFixed(2) + ', ' + perch.y.toFixed(2) : 'never'})`);
    assert.ok(perch.arrived < 2.2, `${q.name}: and he arrives at it, slowed over the last of the deck (${perch.arrived.toFixed(2)} m/s as he gets on)`);
    assert.ok(perch.waited > 0.2 && perch.waited < 0.6, `${q.name}: he waits there until Jump (${perch.waited.toFixed(2)} s, the bot's own delay and the lean)`);
    const mount = run.mounts.find(m => m.pipe === q.name);
    assert.ok(mount && mount.fromPerch, `${q.name}: told to go, he drops in`);
    assert.ok(Math.abs(mount.x - q.westLip) < 0.2 && mount.y < q.westLipY && mount.y > q.westLipY - 0.6,
      `${q.name}: the drop-in seats the rider on the wall just under the lip (x ${mount.x.toFixed(2)}, y ${mount.y.toFixed(2)})`);
    assert.ok(Math.abs(mount.speed - 4) < 0.01, `${q.name}: from rest, at the 4 m/s a drop-in off a coping takes into the wall (${mount.speed.toFixed(2)})`);
  }
  // Popping out: Jump in the east hang, right held. It lands on the deck, on the board like any air; the
  // bot gets off it there by braking, because the course between the pipes is walked.
  for (const q of [P0, L1, DEEP, VALLEY, SWITCH_PIPE, C3, RAIL_CATCH]) {
    const out = run.exits.get(q.name);
    assert.ok(out, `${q.name}: Jump in the east hang with right held pops out past the east lip`);
    assert.ok(out.onBoard, `${q.name}: the pop-out lands on the board (touched down at x ${out.x.toFixed(1)}, ${out.speed.toFixed(1)} m/s)`);
    assert.ok(out.onFoot && out.offAfter < 1.5 && out.offAt - out.x < 3,
      `${q.name}: the brake has him off it within a few metres (${out.onFoot ? out.offAfter.toFixed(2) + ' s, ' + (out.offAt - out.x).toFixed(1) + ' m' : 'never'})`);
  }
  // P1: short, back for a west hang, then over the ridge into the second pipe.
  const firstReach = run.firstEastReach.get(P1.name);
  assert.ok(firstReach !== undefined && firstReach < P1.eastLipY - 1,
    `P1: the first swing falls well short of the east lip (reached ${firstReach?.toFixed(2)} of ${P1.eastLipY})`);
  const p1Hangs = run.hangs.filter(h => h.pipe === P1.name);
  assert.equal(p1Hangs[0]?.side, 'west', 'P1: the first hang is off the low WEST lip, on the swing back');
  assert.ok(p1Hangs.some(h => h.side === 'east'), 'P1: a later swing reaches the east lip');
  assert.ok(run.transfers.has(P1.name), 'P1: Jump in the east hang transfers over the ridge into the second pipe');
  assert.ok(run.exits.get(L1.name).t > run.transfers.get(P1.name).t && run.exits.get(L1.name).x < SPINE_LANDING.x1,
    'P1: the second pipe is popped out of onto its far deck, the next landing');
  // P2: the plunge.
  assert.ok(run.topSpeed.get(DEEP.name) > 25, `P2: the 8.5 m drop reaches the flat at ${f1(run.topSpeed.get(DEEP.name))} m/s`);
  assert.ok(cratesAt(BIG_AIR.x, BIG_AIR.y).every(c => c.alive), 'P2: an air popped out at once leaves the big-air box where it hangs');
  // The way down on foot, and the basin.
  assert.equal(run.stairs.size, CRUMBLE_STAIRS.length, `the falling stairs are crossed slab by slab (${[...run.stairs]})`);
  const killed = kind => run.kills.filter(k => k.kind === kind);
  assert.ok(killed('grunt').some(k => !k.onBoard && k.x < BASIN.x1), 'basin: the crab is spun on foot');
  assert.ok(killed('spiker').some(k => k.x < BASIN.x1), 'basin: the Bristleback is spun');
  assert.ok(level.enemies.some(e => e.kind === 'turtle' && e.alive) && run.stomps.length === 0, 'basin: the Mossback is jumped clean over');
  // The climb.
  assert.ok(run.bounces.length === 1 && Math.abs(run.bounces[0].vV - TRAMPOLINE.bounce) < 0.6,
    `trampoline: one bounce at its plain launch speed (${run.bounces.map(b => f1(b.vV))})`);
  assert.ok(killed('airlane').length === 2, 'climb: both aerial crossings fall to a jump-spin');
  const rides = [LIFT1, LIFT2, FERRY].map(m => run.rides.find(r => r.x > m.x0 - 0.5 && r.x < m.x1 + 0.5));
  assert.ok(rides.every(Boolean), `climb: both lifts and the ferry are ridden (${run.rides.map(r => f1(r.x))})`);
  assert.ok(rides[1].y < LIFT2.low + 0.15 && rides[1].y > LIFT2.low - LIFT2.dip - 0.05,
    `climb: the lift over the drop is boarded as its deck passes the bank (deck at ${rides[1].y.toFixed(2)}, bank ${LIFT2.low})`);
  assert.equal(run.pads.size, 3, `climb: all three timed pads are stepped on while lit (${[...run.pads]})`);
  assert.ok(killed('grunt').length === 4 && killed('spiker').some(k => k.x > FERRY.x1 - 4) && killed('grunt').some(k => !k.onBoard && k.x > GALLERY.x0),
    'climb: the walker, the spin-only walker at the ferry landing and the crab behind the crushers are all spun');
  // P3: the valley.
  assert.ok(run.topSpeed.get(VALLEY.name) > 12.5 && cratesAt(VALLEY_STACK.x).every(c => !c.alive),
    `P3: the drop brings smashing speed to the stack on the line (${f1(run.topSpeed.get(VALLEY.name))} m/s)`);
  assert.equal(killed('grunt').filter(k => k.onBoard).length, 1, 'P3: the crab on the flat is spun from the board');
  // P4: the switch.
  assert.ok(run.switchAt?.vert && Math.abs(run.switchAt.x - SWITCH_PIPE.westLip) < 0.5 && run.switchAt.y > SWITCH_PIPE.westLipY + 4.5,
    'P4: the ! is headed out of the WEST hang, well above anything a jump off the deck reaches');
  const switchHangs = run.hangs.filter(h => h.pipe === SWITCH_PIPE.name);
  assert.ok(switchHangs[0]?.side === 'east' && switchHangs[0].t < run.switchAt.t,
    'P4: the rider hangs over the bare east lip BEFORE the switch');
  assert.ok(run.eastmostBeforeSwitch <= SWITCH_PIPE.eastLip + 0.05,
    `P4: holding right without Jump returns to the pipe before the switch (eastmost x ${run.eastmostBeforeSwitch.toFixed(2)}, lip ${SWITCH_PIPE.eastLip})`);
  assert.ok(run.exits.get(SWITCH_PIPE.name).t > run.switchAt.t && run.exits.get(SWITCH_PIPE.name).x < SWITCH_SLAB.x1,
    'P4: only after the switch does the pop-out land, on the slab it made solid');
  assert.equal(killed('spinner').length, 1, 'the Whirler is spun between its blades');
  // P5–P7: the cascade.
  for (const [a, b] of [[C1, C2], [C2, C3]]) {
    const over = run.transfers.get(a.name);
    // (a Jump pressed early in a low hang carries him over at the ridge's own height: he skims it)
    assert.ok(over && over.into === b.name && over.y > a.eastLipY - 0.15, `${a.name}: the ridge is crossed in the air into ${b.name} (${over ? f1(over.y - a.eastLipY) + ' m over it' : 'never'})`);
  }
  assert.ok(run.transfers.get(C2.name).t - run.transfers.get(C1.name).t < 3, 'cascade: the two transfers are one run, under three seconds apart');
  assert.ok(run.peak.get(C2.name) > C2.eastLipY + 5, `cascade: the second ridge is crossed ${f1(run.peak.get(C2.name) - C2.eastLipY)} m above it`);
  // P8 and P10: the rails.
  const [short, long] = run.grinds;
  assert.ok(short && Math.abs(short.x - RAIL_PIPE.eastLip) < 1.5, 'P8: the east hang catches the exit rail');
  assert.ok(!short.bailed && short.endX > RAIL.x1 - 0.5 && short.speed > 15 && short.seconds < 1.1,
    `P8: the rail gathers speed and is over before the needle can run away (${short.seconds?.toFixed(2)} s, ${f1(short.speed ?? 0)} m/s)`);
  assert.ok(long && Math.abs(long.x - LONG_PIPE.eastLip) < 1.5 && !long.bailed && long.endX > LONG_RAIL.x1 - 0.5,
    `P10: balanced, the long rail is ridden to its end (left it at x ${long?.endX?.toFixed(1)}, rail ends ${LONG_RAIL.x1})`);
  assert.ok(long.seconds > 2 && long.lean < 0.5 && long.speed > 25,
    `P10: ${long.seconds.toFixed(2)} s on the needle, never past ${long.lean.toFixed(2)}, leaving at ${f1(long.speed)} m/s`);
  assert.equal(run.checkpoints, level.checkpoints.length, `every checkpoint is on the on-foot line and gets banked (not banked: ${unbanked()})`);

  // ---- 2 · the stick alone never leaves a pipe ---------------------------------
  // Right is held for a quarter of a minute and Jump never touched: the rider
  // swings wall to wall in the first pipe and is still in it.
  {
    const held = play({ from: ARRIVAL, pop: false, seconds: 15 });
    const eastHangs = held.hangs.filter(h => h.pipe === P0.name && h.side === 'east').length;
    assert.ok(eastHangs >= 2, `P0 with no Jump: the rider keeps hanging off the east lip (${eastHangs} times)`);
    assert.ok(!held.exits.has(P0.name) && p.pos.x < P0.eastLip + 0.3 && p.pos.x > P0.westLip - 0.3,
      `P0 with no Jump: direction alone never pops out (ended at x ${p.pos.x.toFixed(2)})`);
    assert.equal(held.bails + held.deaths, 0, 'P0 with no Jump: and it costs nothing');
  }

  // ---- 3 · pumping is the shortcut -------------------------------------------
  const pumped = play({ from: ARRIVAL, pump: true, until: log => log.transfers.has(P1.name), seconds: 30 });
  assert.ok(pumped.transfers.has(P1.name), 'P1 pumped: the transfer happens');
  assert.equal(pumped.hangs.filter(h => h.pipe === P1.name && h.side === 'west').length, 0,
    'P1 pumped: holding X on the walls clears the east lip on the FIRST swing, with no trip back west');

  // ---- 4 · the crab charges for a missed spin ---------------------------------
  const careless = play({ spin: false, from: [VALLEY.westLip - 3, VALLEY.westLipY + 0.15],
    until: log => log.deaths > 0 || log.bails > 0, seconds: 12 });
  assert.ok(careless.deaths + careless.bails > 0,
    'P3: riding the valley without a spin runs into the crab');

  // ---- 4b · at a lip he walked up to, he waits to be told ---------------------------
  // Not told, he stays: right held for eight seconds leaves him on P0's coping, on the board, at rest.
  {
    const waiting = play({ from: ARRIVAL, go: 'wait', seconds: 8 });
    assert.ok(p.dropInPerch && p.freeSkate && p.grounded && Math.abs(p.pos.x - P0.westLip) < 1e-6 && p.speed === 0 && waiting.mounts.length === 0 && waiting.perches.length === 1,
      `the stick he walked up holding asks for nothing: after eight seconds of it he is still on P0's west coping (x ${p.pos.x.toFixed(2)}${p.dropInPerch ? '' : ', not waiting'})`);
    assert.ok(waiting.perches[0].waited > 5, `(${waiting.perches[0].waited.toFixed(1)} s of the eight there: the rest was the walk to it)`);
    // the stick let go and pressed again is the other way to tell him
    const pressed = play({ from: ARRIVAL, go: 'stick', seconds: 20, until: (log, q) => log.exits.has(P0.name) });
    assert.ok(pressed.mounts.some(m => m.pipe === P0.name && m.fromPerch) && pressed.exits.has(P0.name),
      'the stick let go and pressed on again drops him in, and the pipe is ridden and left as before');
  }

  // ---- 5 · a wall lower than the skater's reach is never a ledge ---------------
  // The first step of the course is 1.6 m; the skater stands 2.8 m and reaches
  // 2.55 m. Rolled into on the board it must do nothing but stop: no hang, no
  // climb, no spill. Walked into, it is never hung from either: on foot it is
  // the box clamber, which takes any still top 0.53 to 1.9 m over his feet on
  // every level, up onto it in one movement. A jump takes it too.
  {
    const wall = steps[0];
    const walkInto = (mounted) => {
      level.reset(true); p.respawn(level, true);
      p.pos.set(wall.x - (mounted ? 17 : 6), wall.below + 0.12, 0); p.prevPos.copy(p.pos);
      const input = makeInput();
      const rules = p.rideRulesView, clambers = rules?.clamber.count ?? 0;
      let hung = false, gripped = false, bailed = false, eastmost = -Infinity, hitSpeed = 0, began = null;
      for (let k = 0; k < 60 * 6; k++) {
        // (the stick let go once a clamber is under way, as that clamber's own test does: he stops on the top)
        if (rules?.clamber.active) began ??= k;
        input.moveX = began !== null && k >= began + 8 ? 0 : 1;
        // X + a direction for a moment is the ordinary push-off onto the board
        // (letting go of X pops a small ollie, which lands well short of the step)
        const push = mounted && k < 40;
        input.jumpPressed = push && k === 0; input.jumpReleased = mounted && k === 40; input.jumpHeld = push;
        step(input);
        hung ||= p.state === 'hang'; bailed ||= p.isBailing;
        gripped ||= p.state === 'hang' && p.ledgePhase === 'grip'; // (hanging from the lip by the hands)
        if (p.freeSkate && p.grounded && p.pos.x > wall.x - 4 && p.pos.x < wall.x - 1) hitSpeed = Math.max(hitSpeed, Math.abs(p.speed));
        eastmost = Math.max(eastmost, p.pos.x);
      }
      return { hung, gripped, bailed, eastmost, hitSpeed, clambered: (rules?.clamber.count ?? 0) - clambers };
    };
    const onFoot = walkInto(false);
    assert.ok(!onFoot.gripped && !onFoot.bailed, 'on foot: walking into a 1.6 m step is not a ledge grab: he never hangs from its lip');
    assert.ok(onFoot.clambered === 1 && p.grounded && p.state === 'ride' && Math.abs(p.pos.y - (wall.below + wall.rise)) < 0.1 && p.pos.x > wall.x,
      `on foot: the step is clambered, and he stands on its top (${onFoot.clambered} clamber, x ${p.pos.x.toFixed(2)} y ${p.pos.y.toFixed(2)}, step at ${wall.x}, top ${f1(wall.below + wall.rise)})`);
    const onBoard = walkInto(true);
    assert.ok(onBoard.hitSpeed > 8 && onBoard.hitSpeed < 12.5, `reference: the second approach rolls into it on the board, under wipe-out speed (${onBoard.hitSpeed.toFixed(1)} m/s)`);
    assert.ok(!onBoard.hung, 'on the board: rolling into the step is not a ledge grab either');
    assert.ok(!onBoard.bailed && onBoard.eastmost < wall.x, 'on the board: under wipe-out speed it is a bump, not a spill');
  }
  // The rule itself, on the wall the owner met: 2.1 m, tall enough that the
  // game used to hang him from it and shorter than he is. And its other side:
  // where a level's ledgeAssist lets the hands reach a lip ABOVE his standing
  // reach, walking into that wall is still a catch.
  {
    const bump = (height, ledgeAssist, mounted) => {
      const fixture = new Level(scene, { id: '__side_pipe_wall', name: 'side pipe wall', data: { v: 1, name: 'side pipe wall',
        spawn: [-12, 0.12, 0], killY: -20, ...(ledgeAssist ? { ledgeAssist } : {}), components: [
          { t: 'platform', p: [-5, -0.5, 0], s: [50, 1, 6] },
          { t: 'platform', p: [15, height / 2, 0], s: [20, height, 6] },
          { t: 'zone', p: [0, 0, 0], s: [80, 1, 18], dir: 'E', sideOn: true },
          { t: 'camnode', p: [-40, 0, 0] }, { t: 'camnode', p: [40, 0, 0] },
          { t: 'gate', p: [20, height, 0], yaw: 90 },
          ...[-0.83, 0.83].map(z => ({ t: 'wall', p: [0, -14, z], s: [80, 60, 0.6], invisible: true })),
        ] } });
      scene.updateMatrixWorld(true);
      p.respawn(fixture, true);
      const input = makeInput();
      let hung = false, bailed = false, rolled = 0;
      for (let k = 0; k < 60 * 5; k++) {
        input.moveX = 1;
        const push = mounted && k < 40;
        input.jumpPressed = push && k === 0; input.jumpReleased = mounted && k === 40; input.jumpHeld = push;
        p.step(CONST.fixedStep, input, fixture); fixture.update(CONST.fixedStep); input.consumeEdges();
        hung ||= p.state === 'hang'; bailed ||= p.isBailing;
        if (p.freeSkate && p.grounded && p.pos.x > 1 && p.pos.x < 4) rolled = Math.max(rolled, Math.abs(p.speed));
      }
      const end = { hung, bailed, rolled, x: p.pos.x, y: p.pos.y };
      fixture.dispose();
      return end;
    };
    const low = bump(2.1, 0, false);
    assert.ok(!low.hung && low.y < 0.3 && low.x < 5, `a 2.1 m wall walked into is a bump: no hang, no climb (ended at x ${low.x.toFixed(2)}, y ${low.y.toFixed(2)})`);
    const rolledIn = bump(2.1, 0, true);
    assert.ok(rolledIn.rolled > 8 && !rolledIn.hung && !rolledIn.bailed, `...and rolled into on the board it is a bump too (${rolledIn.rolled.toFixed(1)} m/s)`);
    const tall = bump(3.0, 1, false);
    assert.ok(tall.hung, 'a 3 m wall, above his reach, is still caught from the ground where a level\'s ledgeAssist lets the hands get there');
    // ...AND IN THE AIR. A lip he could reach standing on the ground under it is too low to hang from,
    // however he comes to it: hung there his legs would be in that ground. (The owner's take: an ollie on
    // the board into the course's 1.6 m step came up short and left him hanging from it, feet a hand's
    // breadth off the floor, for six seconds.) A lip above his reach is still caught by a jump that comes
    // up short, as it always was.
    // On foot, a wall whose top he can stand on is clambered now when a jump at it comes up short (the box
    // clamber every level has takes a hop that will not clear a top within 1.9 m of his feet as he meets its
    // face): the tap jump at a 2.4 m wall never comes to its lip, and he is up on the top. That jump's own
    // height is read at a wall nothing takes, a 6 m one: too high to clamber, its lip out of his reach.
    // On the board, a step whose top he can ride away along is gone up WITH the board now (BOARD_LEDGE in
    // src/player.ts, tools/test-board-ledge.mjs), the take's own among them: that ollie is a board clamber
    // and never comes to the hang. So the rule is held on the board where that move stands aside, on a
    // step whose top is too thin to ride away along (0.5 m, as that test's own thin lane): the same face
    // under the same lip, where the same ollie, with the rule taken out, hangs him as the take did.
    // (`depth`: how far the step's top goes on from its lip, along his line.)
    const leap = (height, mounted, depth = 20) => {
      const fixture = new Level(scene, { id: '__side_pipe_leap', name: 'side pipe leap', data: { v: 1, name: 'side pipe leap',
        spawn: [-12, 0.12, 0], killY: -20, components: [
          { t: 'platform', p: [-5, -0.5, 0], s: [50, 1, 6] },
          { t: 'platform', p: [5 + depth / 2, height / 2, 0], s: [depth, height, 6] },
          { t: 'zone', p: [0, 0, 0], s: [80, 1, 18], dir: 'E', sideOn: true },
          { t: 'camnode', p: [-40, 0, 0] }, { t: 'camnode', p: [40, 0, 0] },
          { t: 'gate', p: [20, 5 + depth > 20 ? height : 0, 0], yaw: 90 }, // (on the step's top, or on the floor past a thin one)
          ...[-0.83, 0.83].map(z => ({ t: 'wall', p: [0, -14, z], s: [80, 60, 0.6], invisible: true })),
        ] } });
      scene.updateMatrixWorld(true);
      p.respawn(fixture, true);
      const input = makeInput();
      let hung = 0, grip = 0, clambered = 0, bailed = false, apex = 0, jumped = -1, met = false, was = false, coasting = false, moved = '';
      for (let k = 0; k < 60 * 6; k++) {
        // On the board, as in the take: after the push-off he is coasting at 5.5 m/s with the stick at rest,
        // and Jump is held for ten frames and let go 1.7 m short of the face.
        if (mounted && !coasting && k > 50 && p.freeSkate && p.grounded) { p.pos.x = 1.8; p.prevPos.copy(p.pos); p.speed = 5.5; coasting = true; }
        // On foot: a run with the stick held, a tap of Jump 2.3 m short, and the stick let go once he is
        // against the face (let go sooner, a walker in the air stops short of it).
        input.moveX = hung > 0 || met || coasting ? 0 : 1;
        const push = mounted && k < 40;
        if (jumped < 0 && !push && k > 60 && p.grounded && (mounted ? coasting && p.pos.x > 2.36 : p.pos.x > 5 - 2.3 && p.pos.x < 5 - 1.2)) jumped = k;
        const held = push || (jumped >= 0 && k - jumped < (mounted ? 10 : 4));
        input.jumpPressed = held && !was; input.jumpReleased = !held && was; input.jumpHeld = held; was = held;
        const clambers = p.rideRulesView?.clamber.count ?? 0;
        p.step(CONST.fixedStep, input, fixture); fixture.update(CONST.fixedStep); input.consumeEdges();
        clambered += (p.rideRulesView?.clamber.count ?? 0) - clambers;
        if (p.state === 'hang') hung++;
        if (p.state === 'hang' && p.ledgePhase === 'grip') grip++; // (hung from the lip; the box clamber is a 'hang' too)
        moved ||= p.boardLedge?.kind ?? ''; // (gone up with the board: 'clamber' or 'grab')
        bailed ||= p.isBailing;
        if (jumped >= 0 && !p.grounded) { apex = Math.max(apex, p.pos.y); met ||= p.pos.x > 5 - 0.56; }
      }
      const end = { hung, grip, clambered, bailed, apex, met, moved, jumped: jumped >= 0, x: p.pos.x, y: p.pos.y, grounded: p.grounded, board: p.freeSkate, state: p.state };
      fixture.dispose();
      return end;
    };
    const ollied = leap(1.6, true, 0.5);
    assert.ok(ollied.jumped && ollied.met && !ollied.moved && ollied.apex > 0.7 && ollied.apex < 1.3,
      `reference: an ollie on the board meets the face of a 1.6 m step below its lip, a top too thin to be gone up with the board (rose ${ollied.apex.toFixed(2)} m${ollied.moved ? `, gone up by a board ${ollied.moved}` : ''}; the take's rose 1.03)`);
    assert.ok(ollied.hung === 0 && ollied.grounded && ollied.y < 0.3 && ollied.x < 5,
      `an ollie that comes up short on a 1.6 m step does not hang from it: he is back on the floor (hung ${ollied.hung} steps, ended x ${ollied.x.toFixed(2)} y ${ollied.y.toFixed(2)})`);
    // ...and on the take's own step, a top he can ride away along, that ollie is gone up with the board: never hung from either.
    const ontoTop = leap(1.6, true);
    assert.ok(ontoTop.jumped && ontoTop.met && ontoTop.hung === 0,
      `an ollie on the board into a 1.6 m step he can ride away along does not hang from it either (hung ${ontoTop.hung} steps${ontoTop.moved ? `; gone up by a board ${ontoTop.moved}` : ''})`);
    const jumpedClear = leap(6, false);
    assert.ok(jumpedClear.jumped && jumpedClear.met && jumpedClear.hung === 0 && jumpedClear.clambered === 0 && jumpedClear.apex < 2.4,
      `reference: a tap jump on foot comes up short of 2.4 m (rose ${jumpedClear.apex.toFixed(2)} m at a 6 m wall)`);
    const jumpedLow = leap(2.4, false);
    assert.ok(jumpedLow.jumped && jumpedLow.met && jumpedLow.grip === 0 && !jumpedLow.bailed,
      `...and a 2.4 m wall, still inside his standing reach, is not hung from either (hung from its lip ${jumpedLow.grip} steps)`);
    assert.ok(jumpedLow.clambered === 1 && jumpedLow.grounded && jumpedLow.state === 'ride' && Math.abs(jumpedLow.y - 2.4) < 0.05 && jumpedLow.x > 5,
      `...the same jump at it is clambered, and he stands on its top (clambered ${jumpedLow.clambered}, ended x ${jumpedLow.x.toFixed(2)} y ${jumpedLow.y.toFixed(2)})`);
    const jumpedHigh = leap(3.2, false);
    assert.ok(jumpedHigh.grip > 20 && jumpedHigh.clambered === 0,
      `a 3.2 m wall, over his reach, is caught by the same jump as it always was (hung from its lip ${jumpedHigh.grip} steps)`);
    p.respawn(level, true);
  }

  // A fast return onto P1's short west curve reaches the wall between
  // steps. The air line goes inside the shell just below this landing.
  {
    level.reset(true); p.respawn(level, true);
    p.pos.set(P1.westLip + .078, P1.westLipY - .51, 0); p.prevPos.copy(p.pos);
    p.axisF.set(-1, 0, 0); p.axisL.set(0, 0, 1); p.rideNormal.set(1, 0, 0);
    p.groundHit = null; p.state = 'air'; p.grounded = false;
    p.freeSkate = p.airFromSkate = p.skateOn = true;
    p.vertAir = p.pipeHang = true; p.hangPipe = pump;
    p.vertAnchor.copy(p.pos); p.vertNormal.set(1, 0, 0);
    p.vVel = -28.87; p.speed = 0; p.airGrav = 'board'; p.airMomentum = true;
    for (let i = 0; i < 9; i++) {
      const from = p.pos.clone();
      step(makeInput());
      assert.ok(p.grounded && p.groundHit?.halfpipe === pump && pump.isRideSide(p.pos.x, p.pos.y),
        `fast return stays on P1 instead of catching its footing at step ${i}`);
      assert.ok(from.distanceTo(p.pos) < .6, 'the catch and run-out follow the curve at riding speed');
    }
    assert.ok(p.pos.x > P1.cross - P1.flatHalf && Math.abs(p.pos.y - P1.floorY) < .001, 'rolls onto the flat');
  }

  // Start under the first lift while it descends through mid-height.
  // The recess supports him until the lift is close enough to collect him.
  {
    const x = (LIFT1.x0 + LIFT1.x1) / 2;
    const lift = level.movers.find(m => Math.abs(m.base.x - x) < .01);
    level.reset(true);
    p.respawn(level, true, false, { position: new THREE.Vector3(x, LIFT1.low - .48, 0), heading: new THREE.Vector3(1, 0, 0) });
    level.time = (Math.PI - lift.phase) / lift.speed;
    level.update(0);
    assert.equal(level.pickupLifts.length, 1, 'only the recessed lift opens');
    assert.equal(level.pickupLifts[0].deck, lift.mesh);
    const leaves = lift.mesh.children.filter(c => c.name === 'Pickup lift panel');
    assert.equal(leaves.length, 2);
    let pickup = false, open = 0, closed = 0, peak = 0, previous = p.pos.y;
    for (let i = 0; i < 180; i++) {
      p.beginFixedStep();
      step(makeInput());
      p.commitRenderStep(level);
      for (const alpha of [.5, 1]) {
        p.applyRenderInterpolation(alpha);
        const gap = lift.mesh.position.y + .25 - p.renderPosition.y;
        const opening = 4 - leaves[0].scale.x - leaves[1].scale.x;
        if (gap > .45 && gap < 2.6) {
          assert.ok(opening > 2.6, 'the descending plate clears the head, hands and shoulders');
          open++;
        } else if (gap < .035) {
          assert.ok(opening < .001, 'the two leaves meet under the shoes');
          closed++;
        }
        peak = Math.max(peak, Math.abs(p.renderPosition.y - previous));
        previous = p.renderPosition.y;
        p.restoreRenderPose();
      }
      assert.ok(p.state === 'ride' && p.grounded, `continuous support beneath a descending lift, step ${i}`);
      if (p.groundHit?.moverId !== undefined) pickup = true;
      else assert.ok(!pickup && Math.abs(p.pos.y - (LIFT1.low - .5)) < .001, 'stationary on the recess floor before pickup');
    }
    assert.ok(pickup && p.pos.y > LIFT1.low + 1, 'the lift collects him and carries him up');
    assert.ok(open > 40 && closed > 40 && peak < .12, `smooth pickup over the moving panels, peak half-step ${peak} m`);
  }

  // ---- 6 · a board thrown away in a hang lands and lies still --------------------
  // Jump twice in a hang with the stick neutral: the second release throws the
  // board. It is two metres long on a plane one metre wide. It must fall, meet
  // the pipe and come to rest: never hang in the air, never gather speed there.
  {
    level.reset(true); p.respawn(level, true);
    p.pos.set(P0.westLip - 3, P0.westLipY + 0.15, 0); p.prevPos.copy(p.pos);
    const input = makeInput();
    let taps = 0, phase = 0, board = null, longestHover = 0, topSpeed = 0, restAt = null, thrownAt = null;
    const trail = [];
    for (let k = 0; k < 60 * 12 && restAt === null; k++) {
      const hanging = p.vertAir;
      input.moveX = hanging || board ? 0 : 1;
      let held = false;
      if (hanging && taps < 2) { phase++; held = phase % 10 < 5; if (phase % 10 === 5) taps++; } else phase = 0;
      input.jumpPressed = held && !input.jumpHeld; input.jumpReleased = !held && input.jumpHeld; input.jumpHeld = held;
      step(input);
      board ??= p.looseBoard ?? null;
      if (!board) continue;
      thrownAt ??= k;
      const at = board.root.position;
      topSpeed = Math.max(topSpeed, board.velocity.length());
      // in the air, yet within 5 cm of where it was half a second ago: held up by something
      trail.push(board.supported || board.rest ? null : at.clone());
      const then = trail.at(-31);
      if (trail.length > 30 && trail.slice(-31).every(Boolean) && at.distanceTo(then) < 0.05) longestHover++;
      // (where it lies is its lowest point: come down wheels up, or snapped, its own origin is well off the ground)
      if (board.rest) {
        const q = new THREE.Quaternion().copy(board.root.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(q.clone().invert());
        const centreY = at.y + new THREE.Vector3().copy(board.center).multiply(board.root.scale).applyQuaternion(q).y;
        const reach = Math.abs(up.x) * board.halfSize.x + Math.abs(up.y) * board.halfSize.y + Math.abs(up.z) * board.halfSize.z;
        restAt = { x: at.x, y: centreY - reach, seconds: (k - thrownAt) * CONST.fixedStep };
      }
    }
    assert.ok(board, 'reference: two Jump releases in a hang throw the board away');
    assert.equal(longestHover, 0, `the thrown board never hangs in the air (held in place for ${longestHover} steps beyond half a second)`);
    assert.ok(topSpeed < 40, `...nor gathers speed while it is held there (peaked at ${topSpeed.toFixed(1)} m/s)`);
    assert.ok(restAt && restAt.seconds < 8, 'it comes to rest');
    const p0 = level.halfpipes.find(hp => Math.abs(hp.cross - P0.cross) < 0.01);
    const surface = p0.surfaceY(p0.crossToU(restAt.x));
    assert.ok(restAt.x > P0.westLip && restAt.x < P0.eastLip && restAt.y > surface - 0.12 && restAt.y < surface + 0.3,
      `...inside the pipe it was thrown in, ON its surface, not under it and not over it (x ${restAt.x.toFixed(1)}, lowest point y ${restAt.y.toFixed(2)}, the pipe there is at ${surface.toFixed(2)})`);
  }

  // ---- 7 · the drop-in is drawn as one curve --------------------------------------
  // He walks to the coping, is on his board there, and is told to go. The
  // simulation then seats the rider on the wall in a single step. What is drawn
  // (the body plus its drop-in lead) must not: it leaves the coping from rest,
  // bends over it, and has joined the rider on the transition a quarter of a
  // second later, with no step longer than the motion on either side of it and
  // no corner in the path.
  {
    level.reset(true); p.respawn(level, true);
    p.pos.set(P0.westLip - 3, P0.westLipY + 0.15, 0); p.prevPos.copy(p.pos);
    const input = makeInput();
    const drawn = [];
    let seated = -1, settled = -1;
    let waited = 0;
    for (let k = 0; k < 130; k++) {
      input.moveX = 1; step(input);
      if (p.dropInPerch) waited++;
      if (seated < 0 && p.freeSkate && p.groundHit?.halfpipe) seated = k;
      drawn.push({ x: p.pos.x + p.dropInOffset.x, y: p.pos.y + p.dropInOffset.y, lead: p.dropInOffset.length(), sx: p.pos.x, sy: p.pos.y });
      if (seated >= 0 && settled < 0 && k > seated && p.dropInOffset.lengthSq() === 0) settled = k;
    }
    assert.ok(seated > 2 && waited > 10, `reference: the walker reaches the coping, waits on it on his board (${waited} steps) and, told to go, is seated on the wall`);
    const snap = Math.hypot(drawn[seated].sx - drawn[seated - 1].sx, drawn[seated].sy - drawn[seated - 1].sy);
    assert.ok(snap > 0.3, `reference: the simulated body is moved onto the wall in that one step (${snap.toFixed(2)} m)`);
    assert.ok(settled > seated && (settled - seated) * CONST.fixedStep <= 0.3, `the drawn body has joined the rider within 0.3 s (${((settled - seated) * CONST.fixedStep).toFixed(2)} s)`);
    let longest = 0, sharpest = 0;
    for (let k = seated - 2; k <= settled + 2; k++) {
      const a = drawn[k - 1], b = drawn[k], c = drawn[k + 1];
      const d1 = Math.hypot(b.x - a.x, b.y - a.y), d2 = Math.hypot(c.x - b.x, c.y - b.y);
      longest = Math.max(longest, d1 / Math.max(0.05, Math.min(d1, d2)));
      // (he starts from rest on the coping: a step that does not move has no direction to turn from)
      if (d1 > 0.01 && d2 > 0.01) sharpest = Math.max(sharpest, Math.acos(Math.max(-1, Math.min(1, ((b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y)) / (d1 * d2)))) * 180 / Math.PI);
    }
    const first = Math.hypot(drawn[seated].x - drawn[seated - 1].x, drawn[seated].y - drawn[seated - 1].y);
    assert.ok(first < 0.2, `the drawn body does not jump when the rider is seated (it moved ${first.toFixed(3)} m that step)`);
    assert.ok(Math.abs(drawn[seated].y - drawn[seated - 1].y) < 0.02, 'it is still at deck height on that step');
    assert.ok(longest < 2.2, `no drawn step is more than about twice its neighbour (ratio ${longest.toFixed(2)})`);
    assert.ok(sharpest < 30, `the drawn path has no corner: it turns at most ${sharpest.toFixed(1)}° in one step`);
  }

  // ---- 8 · on one line, the stick against travel is the brake --------------------
  // Out of P0 the rider is on foot. Push off onto the board (X + right), then
  // hold left: on a plane there is no U-turn to carve, so it has to stop the
  // board. Held on through the stop it turns him round where he stands, still on
  // the board, and pushes nothing (the board rules every level has: a stopped
  // board is stood on, and Circle is what takes him off it). Let go and pressed
  // afresh, it pushes him off west: he rolls back over the EAST coping and drops
  // in, heading west, and Jump + left in the west hang pops out onto the west deck.
  {
    play({ from: ARRIVAL, until: (log, q) => log.exits.get(P0.name)?.onFoot === true && q.grounded && q.pos.x > P0.eastLip + 1.5, seconds: 20 });
    assert.ok(p.grounded && !p.freeSkate, 'reference: on foot on the deck past P0');
    // (he got off by braking: a stop by the brake holds him for a moment before he can move again)
    for (let k = 0; k < 80; k++) step(makeInput());
    const input = makeInput();
    for (let k = 0; k < 70 && !p.freeSkate; k++) { input.moveX = 1; input.jumpPressed = k === 0; input.jumpHeld = true; step(input); }
    // letting go of X pops a small ollie; wait for the wheels to come back down
    input.jumpHeld = false; input.jumpReleased = true;
    for (let k = 0; k < 90 && (k < 2 || !p.grounded); k++) { input.moveX = 1; step(input); }
    assert.ok(p.freeSkate && p.grounded && p.speed > 3.5, `reference: X + right pushes off onto the board (${p.speed.toFixed(1)} m/s)`);
    const turnedAt = p.pos.x;
    let eastmost = turnedAt, onFoot = false, stoppedAt = null, roundAt = null;
    for (let k = 0; k < 120; k++) {
      input.moveX = -1; step(input);
      eastmost = Math.max(eastmost, p.pos.x);
      onFoot ||= !p.freeSkate;
      if (stoppedAt === null && Math.abs(p.speed) < 1e-3) stoppedAt = k + 1;
      if (roundAt === null && p.axisF.x < -0.999) roundAt = k + 1;
    }
    assert.ok(eastmost - turnedAt < 6, `held left stops the board within a few metres (rolled ${(eastmost - turnedAt).toFixed(2)} m on)`);
    const stood = p.pos.x;
    for (let k = 0; k < 60; k++) { input.moveX = -1; step(input); onFoot ||= !p.freeSkate; }
    const secs = k => k === null ? 'never' : `${(k * CONST.fixedStep).toFixed(2)} s`;
    assert.ok(!onFoot && p.freeSkate && p.grounded && stoppedAt !== null && roundAt !== null && Math.abs(p.speed) < 1e-3 && Math.abs(p.pos.x - stood) < 1e-3,
      `held on, it turns him round where he stands, still on the board, and pushes nothing (stopped in ${secs(stoppedAt)}, facing west in ${secs(roundAt)}` +
      `${onFoot ? '; stepped off' : ''}, moved ${(p.pos.x - stood).toFixed(3)} m in the second after)`);
    for (let k = 0; k < 6; k++) { input.moveX = 0; step(input); }
    let fromDeck = false, over = false, westDropIn = false, home = false, hangW = 0, heldWas = false;
    for (let k = 0; k < 1100 && !home; k++) {
      input.moveX = -1;
      hangW = p.vertAir && p.pos.x < P0.cross ? hangW + 1 : 0;
      const held = hangW >= 3 && hangW < 7;
      input.jumpHeld = held; input.jumpPressed = held && !heldWas; input.jumpReleased = !held && heldWas; heldWas = held;
      step(input);
      onFoot ||= !p.freeSkate;
      // (from the deck east of P0, over its coping and down in it, heading west: he has rolled the length of that deck,
      // so he leaves the edge in the air)
      if (p.grounded && !p.groundHit?.halfpipe && p.pos.x > P0.eastLip) fromDeck = true;
      over ||= fromDeck && !p.grounded && p.state === 'air' && p.pos.x < P0.eastLip && p.axisF.x < 0;
      if (fromDeck && over && p.freeSkate && p.grounded && p.groundHit?.halfpipe && p.axisF.x < 0) westDropIn = true;
      home = p.grounded && p.pos.x < P0.westLip - 1 && Math.abs(p.pos.y - P0.westLipY) < 0.1;
    }
    assert.ok(westDropIn && !onFoot, `let go and pressed afresh, it pushes him off west, back over the east coping, and he drops in, heading west` +
      ` (${westDropIn ? 'dropped in' : over ? 'over the coping, never on the wall' : 'never over it'}${onFoot ? '; stepped off on the way' : ''})`);
    assert.ok(home && p.freeSkate, 'and Jump + left in the west hang pops out onto the west deck, still on the board: the pipe works in both directions');
  }

  // ---- 9 · the pipe is ridden on its cross axis, whatever the stick says -------
  // Walked in with the stick held up-and-right the whole time: the drop-in
  // mounts the board from a diagonal stick, and the heading must still be the
  // one line the camera sees.
  // (from where the arrival floor has narrowed back to the one line: on the slot stretch up is a walk toward the cliff)
  const diagonal = play({ from: [-1.5, ARRIVAL[1]], depth: 1, seconds: 20,
    until: (log, q) => q.grounded && q.pos.x > P0.eastLip + 3 });
  assert.ok(p.grounded && p.pos.x > P0.eastLip + 3, `P0 with a diagonal stick: still exits east (${diagonal.trouble.join('; ')})`);
  assert.ok(diagonal.mounts.some(m => m.pipe === P0.name), 'P0 with a diagonal stick: the drop-in still mounts the board at the lip');
  assert.equal(diagonal.maxHeadingZ, 0, 'a diagonal stick never turns the board off the cross axis');
  assert.ok(diagonal.maxZ < 0.05 && diagonal.bails === 0, `...nor carries the ride out of the play plane (max |z| ${diagonal.maxZ.toFixed(3)})`);

  // ---- 9b · down in a pipe on foot he is on his feet: its walls are the vert run-up ----
  // Jumped into instead of walked into, nothing puts a board under him: the
  // drop-in belongs to the lip. Running at P0's east wall (a 3.5 m curve: its
  // lip is 1.75 m over the last place a foot holds) climbs him out of it, the
  // same way the wall yard's first wall does. No vert is a special kind.
  const jumped = play({ from: ARRIVAL, jumpInAt: P0.westLip, seconds: 20, pop: false,
    until: (log, q) => q.grounded && q.pos.x > P0.eastLip + 3 });
  assert.ok(!jumped.mounts.some(m => m.pipe === P0.name), 'P0 jumped into: landing in the pipe does not mount the board');
  assert.ok(p.grounded && !p.freeSkate && p.pos.x > P0.eastLip + 3 && Math.abs(p.pos.y - P0.eastLipY) < 0.1,
    `P0 jumped into: he runs up its east wall and climbs out onto the deck on foot (${jumped.trouble.join('; ')})`);

  // ---- 9c · the air out of a pipe lands on the board, whatever the stick is doing -------------
  // It used to end on foot. Now he gets off the board there the way he does anywhere: by braking, or
  // by letting it roll to a stop. Nothing about leaving a pipe takes it from under him.
  {
    const kept = play({ from: ARRIVAL, ride: true, seconds: 20, until: (log, q) => q.grounded && q.pos.x > P0.eastLip + 2.5 });
    assert.ok(p.grounded && p.freeSkate && p.pos.x > P0.eastLip + 2.5 && Math.abs(p.pos.y - P0.eastLipY) < 0.1,
      `P0 popped out of with right still held: he lands on the deck and rides on (${p.freeSkate ? 'board' : 'foot'}; ${kept.trouble.join('; ')})`);
    // the stick let go in that air, and nothing pressed: he lands on the board all the same, and rolls
    {
      const out = play({ from: ARRIVAL, ride: true, seconds: 20, until: (log, q) => q.state === 'air' && !q.vertAir && q.freeSkate && q.pos.x > P0.eastLip + 0.3 });
      assert.ok(p.state === 'air' && p.freeSkate, `reference: in the air out of P0 (${out.trouble.join('; ')})`);
      let landedOn = null, rolled = 0;
      for (let k = 0; k < 240 && rolled < 30; k++) { step(makeInput()); if (p.grounded) { landedOn ??= p.freeSkate ? 'board' : 'foot'; rolled++; } }
      assert.ok(landedOn === 'board' && p.freeSkate && Math.abs(p.speed) > 1, `with the stick at rest he lands on the board and is still on it half a second later (${landedOn}, ${p.speed.toFixed(1)} m/s)`);
      // ...and the brake is how he gets off it
      let off = -1; const brake = makeInput(); brake.grabHeld = true;
      for (let k = 0; k < 180 && off < 0; k++) { step(brake); if (!p.freeSkate && p.grounded) off = k; }
      assert.ok(off >= 0 && off < 120 && p.pos.x < P0.eastLip + 9, `the brake stops the board and steps him off it (${off} steps, ${(p.pos.x - P0.eastLip).toFixed(1)} m past the lip)`);
    }
  }

  // ---- 9d · a deck is held clear of the coping it is AT, and of no other --------------------
  // The rule that keeps a deck on the grip side of a coping remembers that coping for most of a second.
  // In that time a pumped rider is across the pipe: X held down the east wall and over the flat, let go at
  // the foot of the west wall, which pops him into a hang there (as it always did), 10 m from the lip he
  // left. With the deck's normal pointing back at that lip the rule used to carry the deck all the way to
  // it, and him with it, for a quarter of a second.
  {
    const hung = play({ from: ARRIVAL, pop: false, seconds: 20, until: (log, q) => q.vertAir && q.pos.x > P0.cross + P0.flatHalf });
    assert.ok(p.vertAir && p.freeSkate, `reference: in the hang over P0's east wall (${hung.trouble.join('; ')})`);
    const drawnDeck = () => p.boardG.getWorldPosition(new THREE.Vector3()).add(p.dropInOffset);
    let heldWas = false, popped = null, landed = false, worst = 0, hang = 0, since = -1, sinceAtPop = -1;
    for (let k = 0; k < 400 && !landed; k++) {
      const input = makeInput();
      const onPipe = p.freeSkate && p.grounded && !!p.groundHit?.halfpipe;
      // X held from the moment he is back on the east wall, and let go as the west wall begins
      const held = onPipe && !popped && !(p.pos.x < P0.cross - P0.flatHalf && p.rideNormal.y < 0.9);
      if (onPipe && since < 0 && p.pos.y > P0.eastLipY - 1.8) since = 0;
      input.jumpHeld = held; input.jumpPressed = held && !heldWas; input.jumpReleased = !held && heldWas; heldWas = held;
      const wasAir = p.state === 'air';
      step(input);
      if (since >= 0) since++;
      if (!popped && !wasAir && p.vertAir && p.pos.x < P0.cross) { popped = { x: p.pos.x, y: p.pos.y, n: p.rideNormal.y }; sinceAtPop = since; }
      if (popped && p.state === 'air') { hang++; const deck = drawnDeck(); worst = Math.max(worst, Math.hypot(deck.x - p.pos.x, deck.y - p.pos.y)); }
      landed = !!popped && p.grounded;
    }
    assert.ok(popped && popped.x < P0.cross - P0.flatHalf && popped.y < P0.westLipY - 2 && popped.n < 0.9 && hang > 30,
      `reference: X let go at the foot of the west wall pops a hang there, ${popped ? (P0.westLipY - popped.y).toFixed(1) + ' m under its lip' : 'never'} (${hang} steps of it)`);
    assert.ok(sinceAtPop > 0 && sinceAtPop < 48, `reference: ${(sinceAtPop / 60).toFixed(2)} s after he was last at the east coping with X held, so it is still remembered`);
    assert.ok(worst < 1.6, `through that hang the deck is drawn at him, never at the lip he left (${worst.toFixed(2)} m from the controller point at most)`);
  }

  // ---- 9e · a hang off a straight face comes back to that face ---------------------------------
  // The wall yard's second wall, ridden at on the board from the east. Its last 1.35 m stands dead
  // straight, so a hang leaves it from the face and rises and falls on the face's own plane: the lip's
  // line, where the deck behind it begins. A ray down that line finds the deck's edge, and he used to
  // come down on it: stood on the deck for one step (drawn, the board 57° round and 0.93 m from where
  // it had been against his hips) and dropped in again on the next. The face meets him now.
  /** The drawn board: where it is, the line it lies along and the way its grip faces (read off what is drawn). */
  const boardDrawn = () => { const at = p.boardG.getWorldPosition(new THREE.Vector3()).add(p.dropInOffset), drawn = p.boardG.matrixWorld;
    return { at, hips: p.animationRig.jointsById.get('hips').node.getWorldPosition(new THREE.Vector3()).add(p.dropInOffset),
      nose: new THREE.Vector3(0, 0, 1).transformDirection(drawn), grip: new THREE.Vector3(0, 1, 0).transformDirection(drawn) }; };
  /** From one frame to the next: how far the board turned (nose and tail are one line: he comes down a wall
   *  tail first, and it is his stance that changes), and how far it moved against his hips. */
  const frameStep = (a, b) => { const line = a.nose.angleTo(b.nose);
    return { turn: Math.max(a.grip.angleTo(b.grip), Math.min(line, Math.PI - line)) * 180 / Math.PI, slip: b.at.clone().sub(b.hips).sub(a.at.clone().sub(a.hips)).length() }; };
  {
    const wall = lab.YARD_CLIMB, below = lab.YARD_VAULT, straight = wall.lipY - wall.floorY - 2.5;
    const pipe = level.halfpipes.find(hp => Math.abs(hp.cross - wall.baseX) < 0.01);
    level.reset(true);
    p.respawn(level, true, false, { position: new THREE.Vector3(below.lipX - 1, below.lipY + 0.15, 0), heading: new THREE.Vector3(-1, 0, 0) });
    for (let k = 0; k < 20; k++) step(makeInput());
    const rows = [];
    let placed = false, heldWas = false, launch = null, apex = -Infinity, met = null, onItsDeck = 0, droppedIn = false, offBoard = false, down = false, ranOut = 0;
    // (followed for a dozen steps along the deck below once he is down: the curve's run-out is part of what is drawn)
    for (let k = 0; k < 420 && ranOut <= 12; k++) {
      const input = makeInput();
      // (pushed off on the first wall's deck, the stick let go through the mount's own ollie, then held at the wall)
      input.moveX = placed || k <= 40 ? -1 : 0;
      const push = k < 40;
      input.jumpHeld = push; input.jumpPressed = push && !heldWas; input.jumpReleased = !push && heldWas; heldWas = push;
      if (!placed && k > 40 && p.freeSkate && p.grounded && p.state === 'ride') { p.pos.x = below.lipX - 2; p.prevPos.copy(p.pos); p.speed = 16; placed = true; }
      const was = { vert: p.vertAir, y: p.pos.y, vV: p.vVel };
      step(input);
      if (!placed) continue;
      const onWall = p.grounded && p.groundHit?.halfpipe === pipe;
      if (!was.vert && p.vertAir && !launch) launch = { x: p.pos.x, y: p.pos.y };
      if (p.vertAir) apex = Math.max(apex, p.pos.y);
      if (launch && !met && was.vert && p.grounded) met = { step: rows.length, wall: onWall, x: p.pos.x, y: p.pos.y, moved: p.pos.y - was.y, fall: was.vV, speed: p.speed, heading: p.axisF.x };
      if (launch) { if (p.grounded && p.groundHit?.mesh?.userData.pipeDeck?.pipe === pipe) onItsDeck++; droppedIn ||= p.dropInT >= 0; offBoard ||= !p.freeSkate; }
      rows.push({ x: p.pos.x, y: p.pos.y, vV: p.vVel, speed: p.speed, vert: p.vertAir, wall: onWall, ground: p.grounded && p.groundHit ? p.groundHit.normal.clone() : null, ...boardDrawn() });
      down ||= !!met && p.grounded && p.pos.y < wall.floorY + 0.05;
      if (down) ranOut++;
    }
    assert.ok(launch && Math.abs(launch.x - wall.lipX) < 1e-6 && launch.y > wall.lipY - straight && apex > wall.lipY + 0.4,
      `yard wall 2: reference: ridden at at 16 m/s he leaves its straight face in a hang that tops out ${(apex - wall.lipY).toFixed(2)} m over the lip`);
    assert.equal(onItsDeck, 0, 'yard wall 2: the hang comes down without a step on the deck behind the lip');
    assert.ok(!droppedIn && !offBoard, 'yard wall 2: he is not dropped in again: he never left his board, or the wall\'s side of the coping');
    assert.ok(met?.wall && Math.abs(met.x - wall.lipX) < 1e-6 && met.y <= wall.lipY + 1e-9 && met.y > wall.lipY - 0.25,
      `yard wall 2: the face he left meets him just under its lip (${met ? (wall.lipY - met.y).toFixed(2) + ' m under' : 'never'})`);
    assert.ok(met.moved <= 1e-9 && met.moved > -(Math.abs(met.fall) + 1) / 60 - 0.005 && met.heading > 0.99 && met.speed > Math.abs(met.fall) - 0.05 && met.speed < Math.abs(met.fall) + 1.2,
      `yard wall 2: at his own height, his fall turned down the wall (${met.moved.toFixed(3)} m in that step; ${met.speed.toFixed(1)} m/s down it, from ${met.fall.toFixed(1)})`);
    assert.ok(down, 'yard wall 2: and he rides it down to the deck he came from');
    // the way back, as it is drawn: from the top of the hang to the wall, and down the straight of it
    const top = rows.findIndex(row => row.vert && row.vV <= 0);
    let end = met.step + 1; while (end < rows.length && rows[end].wall && rows[end].y >= wall.lipY - straight) end++;
    let turn = 0, slip = 0;
    for (let i = top; i < end; i++) { const moved = frameStep(rows[i - 1], rows[i]); turn = Math.max(turn, moved.turn); slip = Math.max(slip, moved.slip); }
    assert.ok(end - top > 10 && turn < 4 && slip < 0.15,
      `yard wall 2: no frame of the way back turns the board by more than ${turn.toFixed(2)}° or moves it more than ${slip.toFixed(2)} m against his hips (${end - top} frames)`);
    measured.hangBack = `${(wall.lipY - met.y).toFixed(2)} m under the lip, ${turn.toFixed(2)}°, ${slip.toFixed(2)} m`;

    // ...and over the curve at the foot of that face, both ways. The whole of him was laid on a pipe by an eased
    // tilt with a band in it: upright under 40° of slope, flat out on the wall over 44°, and a few frames behind
    // the wall's normal. Up this curve the board was drawn dead level until the wall under it was 36° steep; down
    // it at 20 m/s the board trailed the wall by 10°, was swung 26° in the frame that crossed the band (0.56 m
    // from where it had been against his hips) and from there to the foot was drawn up to 14° flatter than the
    // curve. The drawn rig takes the ground's own turn now, frame by frame.
    /** The board against the ground under it, from each grounded frame to the next: how far off that ground it is
     *  drawn, how much further it turned than the ground did, and how far his pelvis moved over it (in the
     *  board's own frame: going round a curve with his board he moves in the world, and is not thrown by it). */
    const seat = row => { const d = row.hips.clone().sub(row.at), side = new THREE.Vector3().crossVectors(row.grip, row.nose).normalize();
      return new THREE.Vector3(d.dot(side), d.dot(row.grip), d.dot(row.nose)); };
    const lie = (from, to) => { const out = { off: 0, more: 0, seat: 0, bend: 0, steepest: 0, frames: 0 };
      for (let i = Math.max(1, from); i < to; i++) { const a = rows[i - 1], b = rows[i];
        if (!a.ground || !b.ground) continue;
        const bend = a.ground.angleTo(b.ground) * 180 / Math.PI;
        out.off = Math.max(out.off, b.grip.angleTo(b.ground) * 180 / Math.PI); out.more = Math.max(out.more, a.grip.angleTo(b.grip) * 180 / Math.PI - bend);
        out.seat = Math.max(out.seat, seat(b).distanceTo(seat(a))); out.bend = Math.max(out.bend, bend);
        out.steepest = Math.max(out.steepest, Math.acos(Math.min(1, Math.max(-1, b.ground.y))) * 180 / Math.PI); out.frames++; }
      return out; };
    const said = o => `${o.off.toFixed(2)}° off it at most, ${o.more.toFixed(2)}° more in a frame than the ground turned (${o.bend.toFixed(2)}° at most), his pelvis ${o.seat.toFixed(2)} m over it in a frame`;
    // (down: from the top of the curve. The straight face over it is the way back, held just above.)
    const foot = rows.findIndex(row => row.wall), left = rows.findIndex((row, i) => i > foot && !row.ground), curveTop = rows.findIndex((row, i) => i > met.step && row.ground && row.ground.y > 1e-3);
    const up = lie(foot - 3, left), back = lie(curveTop, rows.length), atFoot = rows.findLast(row => row.wall).speed;
    assert.ok(up.frames > 8 && back.frames > 20 && up.steepest > 85 && back.steepest > 80 && up.bend > 4 && back.bend > 6 && atFoot > 18 &&
      rows.slice(-8).every(row => row.ground && row.ground.y > 0.9999 && !row.wall),
      `yard wall 2: reference: its curve is ridden from the deck below to the straight face and back out along that deck (${up.frames} frames up, ${back.frames} down, the ground turning ${back.bend.toFixed(1)}° in a frame, ${atFoot.toFixed(1)} m/s at its foot)`);
    assert.ok(up.off < 3 && up.more < 2 && up.seat < 0.1, `yard wall 2: up into the curve the board is drawn on the ground it is on: ${said(up)}`);
    assert.ok(back.off < 3 && back.more < 2 && back.seat < 0.1, `yard wall 2: and down the curve and out along the deck below: ${said(back)}`);
    measured.curve = `${Math.max(up.off, back.off).toFixed(2)}° off it, ${Math.max(up.more, back.more).toFixed(2)}° more than it turned, ${Math.max(up.seat, back.seat).toFixed(2)} m, at ${atFoot.toFixed(1)} m/s`;
  }

  // ---- 9f · the air out of a pipe begins as slowly as the hang ended --------------------------------
  // In the hang the whole of him lies along the wall; the pop-out is a level air that lands on its wheels.
  // He used to be a fifth of the way upright in its first frame: the board 18° round, and 0.53 m from
  // where it had been against his hips. He comes up off the wall on a curve now, eased in and out.
  {
    level.reset(true); p.respawn(level, true);
    p.pos.set(P0.westLip - 3, P0.westLipY + 0.15, 0); p.prevPos.copy(p.pos);
    const rows = [], UPRIGHT = new THREE.Vector3(0, 1, 0);
    let hang = 0, heldWas = false, popped = -1, landed = -1;
    for (let k = 0; k < 600 && (landed < 0 || rows.length < landed + 12); k++) {
      const input = makeInput(); input.moveX = 1;
      hang = p.vertAir && p.pos.x > P0.cross ? hang + 1 : 0;
      const held = hang >= 3 && hang < 7; // the pop-out's input: Jump in the east hang, right held
      input.jumpHeld = held; input.jumpPressed = held && !heldWas; input.jumpReleased = !held && heldWas; heldWas = held;
      const wasVert = p.vertAir;
      step(input);
      if (popped < 0 && wasVert && !p.vertAir && !p.grounded) popped = rows.length;
      if (popped >= 0 && landed < 0 && p.grounded) landed = rows.length;
      // (how far over he is drawn, from upright, 0, to lying along a wall, 1: his board's tilt off level as a share of a
      // right angle. The engine's alignPose is not that in a board air: the board rules' air attitude takes it over there,
      // at 1 about the flight's own up.)
      const drawn = boardDrawn();
      rows.push({ x: p.pos.x, y: p.pos.y, lying: drawn.grip.angleTo(UPRIGHT) / (Math.PI / 2), board: p.freeSkate, ...drawn });
    }
    assert.ok(popped > 1 && landed > popped + 20 && rows[landed].board && rows[landed].x > P0.eastLip + 1 && Math.abs(rows[landed].y - P0.eastLipY) < 0.05,
      `P0: reference: popped out three frames into the east hang, he lands on its deck on his board (${landed - popped} steps of air)`);
    assert.ok(rows[popped - 1].lying > 0.95, `P0: reference: in the hang he lies along the wall (${rows[popped - 1].lying.toFixed(2)})`);
    const steps = []; for (let i = popped - 1; i < rows.length; i++) steps.push(frameStep(rows[i - 1], rows[i]));
    // (steps[0] is the last of the hang; steps[1] the first of the air out of it)
    const first = steps.slice(1, 4);
    assert.ok(first.every(moved => moved.turn < 5 && moved.slip < 0.15),
      `P0: the first frames of that air turn the board ${first.map(moved => moved.turn.toFixed(1)).join(', ')}° and move it ${first.map(moved => moved.slip.toFixed(2)).join(', ')} m against his hips`);
    let jerk = 0, lurch = 0;
    for (let i = 1; i < steps.length; i++) { jerk = Math.max(jerk, Math.abs(steps[i].turn - steps[i - 1].turn)); lurch = Math.max(lurch, Math.abs(steps[i].slip - steps[i - 1].slip)); }
    assert.ok(jerk < 5 && lurch < 0.1, `P0: and no frame of it is unlike the one before (the turn changes by ${jerk.toFixed(2)}° at most, the board against his hips by ${lurch.toFixed(3)} m)`);
    const up = rows.findIndex((row, i) => i >= popped && row.lying < 0.01) - popped + 1;
    assert.ok(up >= 15 && up <= 18 && rows[landed].lying < 0.01, `P0: he is up off the wall in ${(up / 60).toFixed(2)} s, and on his wheels long before they are down`);
    measured.popOut = `${first[0].turn.toFixed(1)}°, ${first[0].slip.toFixed(2)} m`;
  }

  // ---- 10 · a hang stays on its line when it heads a solid -----------------------
  // The awkward case, in a pipe of its own: a `!` floated over a BARE lip with a
  // drop behind it. The crate's sideways push-out must not walk the rider off
  // the hang line and down the back of the wall.
  {
    const R = 4, F = 3, lip = F + R;
    const fixture = new Level(scene, { id: '__side_pipe_pin', name: 'side pipe pin', data: { v: 1, name: 'side pipe pin',
      spawn: [-lip - 5, R + 0.12, 0], killY: -20, components: [
        { t: 'platform', p: [0, -1.5, 0], s: [90, 1, 6] },
        { t: 'vertramp', vkind: 'half', sideOn: true, p: [0, 0, 0], len: 6, yaw: 0, rise: R, w: F, wallDeck: [8, 0] },
        { t: 'crate', kind: 'bang', p: [lip - 0.1, R + 3, 0] },
        { t: 'zone', p: [0, 0, 0], s: [120, 1, 18], dir: 'E', sideOn: true },
        { t: 'camnode', p: [-50, 0, 0] }, { t: 'camnode', p: [50, 0, 0] },
        { t: 'gate', p: [40, -1, 0], yaw: 90 },
        ...[-0.83, 0.83].map(z => ({ t: 'wall', p: [0, -14, z], s: [120, 60, 0.6], invisible: true })),
      ] } });
    scene.updateMatrixWorld(true);
    p.respawn(fixture, true);
    const input = makeInput();
    let eastmost = -Infinity, headed = false, behind = false, atLip = 0;
    for (let i = 0; i < 60 * 9; i++) {
      input.moveX = 1;
      // (on his board at the west coping he is told to go, as in `step` above)
      atLip = p.dropInPerch && p.dropInTipT < 0 ? atLip + 1 : 0;
      if (atLip === 6) input.jumpPressed = true;
      p.step(CONST.fixedStep, input, fixture); fixture.update(CONST.fixedStep); input.consumeEdges();
      eastmost = Math.max(eastmost, p.pos.x);
      headed ||= fixture.crates.some(c => c.bang && c.bangUsed);
      behind ||= p.pos.x > lip + 0.3;
    }
    fixture.dispose();
    assert.ok(headed, 'fixture: the hang heads the ! over the bare east lip');
    assert.ok(!behind, `fixture: the rider is never pushed out behind the wall (eastmost x ${eastmost.toFixed(2)}, lip ${lip})`);
    p.respawn(level, true);
  }

  // ---- 11 · a death goes back to the checkpoint before its pipe ------------------
  const toRail = play({ until: (log, q) => log.checkpoints === level.checkpoints.length && q.pos.x > LONG_PIPE.westLip - 2 });
  assert.equal(toRail.checkpoints, level.checkpoints.length, `every checkpoint, the last one included, is banked on the way to the long rail (not banked: ${unbanked()})`);
  // Drop the rider into the hole under the rail, as a lost grind would.
  p.respawn(level, false, false, { position: p.pos.clone().set(LONG_PIPE.eastLip + 12, FINISH.top + 4, 0), heading: p.pos.clone().set(1, 0, 0) });
  let back = null;
  const idle = makeInput();
  for (let i = 0, was = p.state; i < 900 && !back; i++) {
    step(idle);
    if (was === 'dead' && p.state !== 'dead') back = { x: p.pos.x, y: p.pos.y };
    was = p.state;
  }
  assert.ok(back && back.x > RAIL_CATCH.eastLip && back.x < LONG_PIPE.westLip,
    `a fall under the long rail returns to the checkpoint before its pipe (respawned at x ${back?.x.toFixed(1)})`);

  // ---- 12 · the grind button held too early is a lip stall, not a trap -----------
  // A player who wants the rail holds the grind button all the way up P8's east
  // wall. That is the game's lip stall: parked on the coping, 3 m under the
  // rail. Right is still held, and on that bare wall right points out the back,
  // over the hole. The stall must settle back INTO the pipe; with the button
  // let go, the next swing east still catches the rail.
  const early = play({ grind: 'early', from: [RAIL_PIPE.westLip - 3, RAIL_PIPE.westLipY + 0.15], seconds: 40,
    until: log => log.exits.get(RAIL_CATCH.name)?.onFoot === true });
  const stall = early.stalls[0];
  assert.ok(stall && stall.pipe === RAIL_PIPE.name && stall.side === 'east',
    'P8: the grind button held up the wall parks a lip stall on the east coping');
  assert.equal(early.bails + early.deaths, 0,
    `P8: with right still held that stall never throws the rider off behind the wall (${early.trouble.join('; ')})`);
  assert.ok(stall.backInPipe, 'P8: the stall settles back into the pipe');
  assert.ok(early.grinds[0] && early.grinds[0].t > stall.t && early.exits.get(RAIL_CATCH.name)?.onFoot,
    `P8: and the next swing still catches the rail and rides it into the next pipe (${early.trouble.join('; ')})`);

  // ---- 13 · the plunge's air, ridden instead of popped ---------------------------
  // Jump is never pressed. The first east hang of the deep pipe climbs past the
  // brink the rider dropped from and heads the box that hangs inside the lip.
  {
    const air = play({ pop: false, from: [DEEP.westLip - 3, DEEP.westLipY + 0.15], seconds: 9,
      until: () => cratesAt(BIG_AIR.x, BIG_AIR.y).every(c => !c.alive) });
    const apex = air.peak.get(DEEP.name);
    assert.ok(apex > DEEP.westLipY + 4 && apex > DEEP.eastLipY + 9,
      `P2: the unpopped air tops out at y ${f1(apex)} — ${f1(apex - DEEP.eastLipY)} m over the east lip, ${f1(apex - DEEP.westLipY)} m over the brink`);
    assert.ok(cratesAt(BIG_AIR.x, BIG_AIR.y).every(c => !c.alive) && air.hangs.filter(h => h.pipe === DEEP.name).length === 1,
      'P2: that first hang heads the big-air box');
    assert.equal(air.bails + air.deaths, 0, 'P2: and the box does not knock the rider off the hang line');
    measured.plungeApex = f1(apex - DEEP.eastLipY);
  }

  // ---- 14 · the trampoline's two bounces, and the Mossback's ---------------------
  {
    const high = play({ heldBounce: true, from: [BASIN.x0 + 1, BASIN.top + 0.12], seconds: 14,
      until: (log, q) => log.bounces.length > 0 && q.grounded });
    assert.ok(high.bounces.length === 1 && Math.abs(high.bounces[0].vV - TRAMPOLINE.bounce * TRAMPOLINE.held) < 0.8,
      `trampoline: Jump held at the landing launches at ${f1(high.bounces[0]?.vV ?? 0)} m/s (${TRAMPOLINE.held} times the plain bounce)`);
    measured.heldBounce = f1(high.bounces[0].vV);
    assert.ok(Math.abs(p.pos.y - PERCH.top) < 0.05 && p.pos.x > PERCH.x0 && p.pos.x < PERCH.x1 && high.grabs === 0,
      `trampoline: that bounce lands on the perch, ${f1(PERCH.top - LEDGE_A.top)} m over the ledge (x ${f1(p.pos.x)}, y ${p.pos.y.toFixed(2)})`);
    const rowAt = BASIN.top + 5.7;
    const row = () => level.crates.filter(c => Math.abs(c.mesh.position.y - rowAt) < 0.8 && c.mesh.position.x > BASIN.x0 + 38 && c.mesh.position.x < BASIN.x0 + 44);
    const stomp = play({ stompTurtle: true, from: [BASIN.x0 + 1, BASIN.top + 0.12], seconds: 14,
      until: (log, q) => log.stomps.length > 0 && q.grounded });
    assert.equal(row().length, 3, 'reference: the row over the Mossback is three boxes');
    assert.ok(stomp.stomps[0]?.kind === 'turtle', `Mossback: the jump lands on its back (${stomp.trouble.join('; ')})`);
    assert.ok(row().some(c => !c.alive) && stomp.deaths + stomp.bails === 0,
      `Mossback: the bounce off its shell heads the row ${rowAt - BASIN.top} m over the floor (rose to y ${f1(stomp.maxY)})`);
  }

  // ---- 15 · the timed stretch is not walked through blind ------------------------
  // The same run from the top of the first lift, with every wait taken out.
  {
    const blind = play({ patient: false, from: [LEDGE_B.x0 + 1, LEDGE_B.top + 0.12], seconds: 40,
      until: (log, q) => log.deaths > 0 || q.pos.x > VALLEY_BRINK.x0 });
    assert.ok(blind.deaths > 0 && p.pos.x < VALLEY_BRINK.x0,
      `a run that waits for nothing dies between the timed pads and the crushers (${blind.trouble.join('; ')})`);
    assert.ok([...run.waits.values()].reduce((a, b) => a + b, 0) > 3,
      `...where the intended line stood and waited ${f1([...run.waits.values()].reduce((a, b) => a + b, 0))} s in all (${[...run.waits].map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ')})`);
  }

  // ---- 16 · the rails on the travel stick alone ----------------------------------
  // Right is held from the catch to the end and nothing else is touched. The
  // short rail is over before the needle has gone anywhere; the long one is
  // not, and the grind is lost over the drop.
  {
    const start = [RAIL_PIPE.westLip - 3, RAIL_PIPE.westLipY + 0.15];
    const held = play({ balance: false, from: start, seconds: 40, until: log => log.deaths > 0 || log.bails > 0 || log.finished });
    const [first, last] = held.grinds;
    assert.ok(first && !first.bailed && first.endX > RAIL.x1 - 0.5 && first.lean < 0.7,
      `P8 on the travel stick: the short rail is ridden whole, the needle at ${first?.lean.toFixed(2)} of 1`);
    assert.ok(held.exits.get(RAIL_CATCH.name)?.onFoot, 'P9: and the pipe it drops into is popped out of, and the brake has him off the board on its deck');
    measured.longRailLost = last?.seconds?.toFixed(2);
    assert.ok(last && last.bailed && last.endX < LONG_RAIL.x1 - 5 && last.seconds > 0.9,
      `P10 on the travel stick: the needle runs away and the grind is lost ${last?.seconds?.toFixed(2)} s in, at x ${f1(last?.endX ?? 0)} of ${LONG_RAIL.x1}`);
    // The stick held at the catch is the TRAVEL stick: it tips nothing. With the
    // stick let go for the whole rail instead, the needle ends exactly where it did.
    const loose = play({ balance: 'neutral', from: start, seconds: 20, until: log => log.exits.get(RAIL_CATCH.name)?.onFoot === true });
    const free = loose.grinds[0];
    assert.ok(free && Math.abs(first.needle) > 0.2 && Math.abs(free.needle - first.needle) < 0.02,
      `a rail caught with right held: the needle ends at ${first.needle.toFixed(3)} with the stick held and ${free?.needle.toFixed(3)} with it let go — the held stick is not a lean`);
    // ...and pressed again in the air off the rail's end, right is still travel:
    // it carries the rider on and does not spin the board into the landing.
    assert.ok(free.exitSpin < 0.05 && loose.bails === 0 && loose.exits.get(RAIL_CATCH.name)?.onFoot,
      `after a rail ridden with the stick let go, right pressed in the air off its end turns the board ${(free.exitSpin * 180 / Math.PI).toFixed(0)}° (${loose.trouble.join('; ')})`);
  }
  // The same on the intended line, where the rail is balanced with left and right.
  {
    const landing = play({ from: [RAIL_PIPE.westLip - 3, RAIL_PIPE.westLipY + 0.15], seconds: 20, until: log => log.exits.has(RAIL_CATCH.name) });
    assert.ok(landing.grinds[0] && !landing.grinds[0].bailed && landing.bails === 0 && landing.grinds[0].exitSpin < 0.05,
      `after a balanced grind, right held in the air off the rail lands the board straight in the next pipe (${landing.trouble.join('; ')})`);
    assert.ok(landing.topSpeed.get(RAIL_CATCH.name) > 12, `...still rolling at ${f1(landing.topSpeed.get(RAIL_CATCH.name) ?? 0)} m/s on its flat`);
  }

  level.dispose();

  // Two otherwise identical bowls in one room. Only one requires the board below its lips.
  {
    const pipe = { t: 'vertramp', vkind: 'half', sideOn: true, w: 5, len: 6, rise: 4, wallRise: [3, 4], wallDeck: [3, 3] };
    const data = normalizeCustomLevelData({ v: 1, name: 'Pipe interiors', spawn: [-10, 3.1, 0], killY: -20, components: [
      { ...pipe, p: [0, 0, 0], fatalOnFoot: true }, { ...pipe, p: [26, 0, 0] },
      { t: 'gate', p: [36, 4, 0], yaw: 90 },
    ] });
    assert.ok(data);
    const fixture = new Level(scene, { id: '__pipe_interiors', name: data.name, data });
    scene.updateMatrixWorld(true);
    const place = (x, y, onFoot = true) => {
      p.respawn(fixture, true);
      p.resetPosition(fixture, new THREE.Vector3(x, y, 0), new THREE.Vector3(1, 0, 0), onFoot);
      p.step(CONST.fixedStep, makeInput(), fixture);
      return p.state;
    };
    assert.equal(place(26, 0), 'ride', 'ordinary pipe still permits walking');
    assert.equal(place(-10, 3), 'ride', 'approach deck stays walkable');
    assert.equal(place(0, 4.5), 'air', 'jumping above the coping is safe');
    assert.equal(place(0, 2), 'dead', 'on-foot fall below the coping');
    assert.equal(place(0, 0), 'dead', 'on-foot standing on the flat');
    assert.equal(place(0, 0, false), 'ride', 'a stopped board is safe');
    for (let i = 0; i < 60 && p.freeSkate; i++) p.step(CONST.fixedStep, makeInput({ grabHeld: true }), fixture);
    assert.equal(p.state, 'dead', 'stepping off the board inside the pipe is fatal');
    fixture.dispose();
  }
  const waited = [...run.waits.values()].reduce((a, b) => a + b, 0);
  // The numbers docs/SIDE_ON_PIPES.md quotes, printed by every run.
  const carry = q => f1(run.exits.get(q.name).x - q.eastLip);
  console.log(`MEASURED down the wall yard ${measured.yard}; flat speeds ${[DEEP, VALLEY, C1, C2, C3, RAIL_CATCH].map(q => `${q.name.slice(0, 3).trim()} ${f1(run.topSpeed.get(q.name))}`).join(', ')} m/s; ` +
    `pop-outs carry ${[P0, L1, DEEP, VALLEY, C3, RAIL_CATCH].map(q => `${q.name.slice(0, 3).trim()} ${carry(q)}`).join(', ')} m past the lip; ` +
    `plunge air ${measured.plungeApex} m over the east lip unpopped; second ridge crossed ${f1(run.peak.get(C2.name) - C2.eastLipY)} m up, ` +
    `${f1(run.transfers.get(C2.name).t - run.transfers.get(C1.name).t)} s after the first; short rail ${short.seconds.toFixed(2)} s to ${f1(short.speed)} m/s; ` +
    `long rail ${long.seconds.toFixed(2)} s to ${f1(long.speed)} m/s, lost after ${measured.longRailLost} s on the travel stick; ` +
    `held bounce ${measured.heldBounce} m/s; a hang back onto yard wall 2's face ${measured.hangBack} in a frame at most; ` +
    `the board against the curve at its foot ${measured.curve}; ` +
    `a pop-out's first frame ${measured.popOut}.`);
  console.log(`PASS Side Pipe Lab: ${(FINISH.x0 + 38 + 15).toFixed(0)} m finished in ${run.t.toFixed(1)} s (${waited.toFixed(1)} s of it waiting) on held right; ` +
    `y ${f1(run.minY)} to ${f1(run.maxY)}; P1 first swing climbed ${(firstReach - P1.floorY).toFixed(2)} m of the ${P1.eastRise} m east wall; ` +
    `${run.mounts.length} drop-ins, ${run.exits.size} pop-outs (landed on the board, braked off it), ${run.transfers.size} spine transfers, ${run.kills.length} enemies beaten, ` +
    `${run.checkpoints} checkpoints banked, no ledge grabs.`);
});

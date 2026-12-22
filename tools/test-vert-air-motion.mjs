// The vert air and the spine transfer are drawn alive, and only drawn.
//
//   node tools/test-vert-air-motion.mjs        (npm run check:vert-air)
//
// What is asserted, first on the samplers and then on the real Player in real
// pipes (Side Pipe Lab), with the same route bot the course test uses:
//   · SPINE TRANSFER: it is drawn the way the Shopify skater makes his. The
//     turn accelerates out of the hang, coasts and eases onto the other wall,
//     never behind the first wall and never past the second, with no step
//     in angular speed at either end; he is in the transfer's own crouch a
//     sixth of a second in and keeps it to the landing (he is never handed
//     back stood straight); the board is taken at once and let go a third of
//     a second before the wall, for as much of a grab as the flight has room
//     for; his legs go out as it is let go and the stretch of that is given
//     up again by the landing; the grabs are the four that fold up small, a
//     take's first the Indy and never the same one twice running;
//   · VERT AIR: with nothing asked of him the rider's head, chest and arms hang
//     back down the wall on the way up and trail up it on the way down, his
//     knees tuck at the top and reach coming down, no quarter second of the
//     air is a held pose, nothing jumps between two steps, it does not depend
//     on the frame rate, a transfer stands it down, one air is not the next,
//     and it has settled to nothing soon after it ends;
//   · ON THE RIG: in a real hang the head really is below the hips' line going
//     up and above it coming down. Both stances look back down at the
//     wall before the summit, gather the knees with both hands clear and
//     send the wheels back out. The bottoms of both shoes clear the curved deck,
//     and drawing the same instant twice gives the same pose;
//   · IN A REAL TRANSFER (the cascade's two, in real pipes) the drawn body is
//     on the turn the simulation eases at every frame; the clock is timed to
//     the real touchdown, a step either way; the grab is drawn to its full
//     weight and is gone again by the landing with no grab ever taken (the
//     trick system is never told, and nothing but "Spine Transfer" is paid);
//     in it his hand is on the board, his hips are down on the deck and his
//     knees folded past two radians, and once he is in the crouch his knees
//     are never straighter than one to the landing; the wall then takes his
//     knees up further before they come back; one instant drawn five times
//     is one pose, in the grab and out of it; the fold into the grab and out
//     of it is as quick as the game's own grabs and no quicker; and the soles
//     stay on the deck: within 3 mm at every frame and at seven instants
//     between each two, with neither sole turning against the deck from one
//     instant to the next;
//   · THE WAY THE GAME DRAWS THEM, through its authored animation runtime, the
//     same two transfers keep both soles within 3 mm on every frame (the frame
//     that was 13.1 mm off, at 0.72 of the first turn, is this one).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';
import { makeCourseBot } from './side-pipe-lab-bot.mjs';

// Read the emitted pose in a fakie return and a park turn so the checks
// include the controller's sight line, deformations and final IK.
async function observeAir(server, THREE, rider) {
  const { skateShoeLift } = await server.ssrLoadModule('/src/skateAnimation.ts');
  const node = name => rider.riderG.getObjectByName(name);
  const point = name => node(name).getWorldPosition(new THREE.Vector3());
  const deck = rider.boardG, frames = [];
  return {
    frame() {
      const hips = point('hips');
      const legs = (rider.stance < 0 ? ['left','right'] : ['right','left']).map(side => {
        const hip = point(`hip-${side}`), knee = point(`knee-${side}`), ankle = point(`ankle-${side}`);
        const wrist = point(`wrist-${side}`), palm = deck.worldToLocal(point(`socket-grip-${side}`));
        const lift = skateShoeLift(node(`sole-${side}`), deck.matrixWorld, deck.userData.settings, .01);
        return { bend: knee.clone().sub(hip).angleTo(ankle.sub(knee)), gap: .01 - lift,
          reach: wrist.distanceTo(knee), hand: wrist.sub(hips), height: palm.y };
      });
      const previous = frames.at(-1), eyes = node('socket-look').getWorldDirection(new THREE.Vector3());
      if (previous) assert.ok(eyes.angleTo(previous.eyes) < .2 &&
        legs.every((l, j) => Math.abs(l.bend - previous.legs[j].bend) < .18),
        `no snap through the look or the knee exchange at frame ${frames.length}`);
      assert.ok(Math.abs(node('head').quaternion.w) > Math.cos(75 * Math.PI / 360),
        'share the turn with the chest so the neck stays below 75 degrees');
      frames.push({ v: rider.vVel, eyes, nose: deck.getWorldDirection(new THREE.Vector3()),
        bank: new THREE.Vector3().setFromMatrixColumn(deck.matrixWorld, 1).normalize().y, legs });
      assert.ok(legs.every(l => l.gap >= -.001 && l.gap < .006),
        `frame ${frames.length} has both soles on the grip (mm ${legs.map(l => (l.gap * 1000).toFixed(2))})`);
      assert.ok(!rider.boardG.userData.skateGrab, 'the open hand never takes a grab');
    },
    check({ turning = false } = {}) {
      assert.ok(frames.length > 40, 'a full hang before both wheels return');
      const top = frames.reduce((a,b) => Math.abs(a.v) < Math.abs(b.v) ? a : b);
      const last = frames.at(-1), [front, back] = top.legs;
      // Measure from the board and the moving hips, including the park
      // half-turn where the hands trade places relative to the wall.
      const crest = frames.filter(f => Math.abs(f.v) < .35 * frames[0].v);
      assert.ok(crest.length > 10 && crest.every(({legs}) => legs[0].hand.distanceTo(legs[1].hand) > 1.15 &&
        legs.every(l => l.reach > .4 && l.height > .68)),
        'both arms float apart and clear of the knees and deck through the gather');
      assert.ok(crest.slice(1).every(({legs}, i) => legs.every((l, j) =>
        l.hand.distanceTo(crest[i].legs[j].hand) < .15)), 'neither wrist jumps as the deck banks');
      if (turning) {
        assert.ok(top.eyes.y < -.15 && last.eyes.y < -.65,
          'the look leads the park turn and stays down as the board catches up');
        return;
      }
      const catchAngle = last.nose.angleTo(deck.getWorldDirection(new THREE.Vector3()));
      assert.ok(rider.grounded && catchAngle < .20,
        `fakie changes travel, not which end was under the high shoe (deck turned ${THREE.MathUtils.radToDeg(catchAngle).toFixed(1)}° at contact)`);
      assert.ok(frames[0].eyes.y > .6 && top.eyes.y < -.4 && last.eyes.y < -.65,
        'the eyes leave looking up, then spot the return while the front foot is still high');
      assert.ok(frames.some(f => f.bank < -.10 && f.legs[0].bend > f.legs[1].bend + .10) &&
        top.bank > .24 && back.bend > front.bend + .20 && front.bend > 1.4,
        'the front knee gathers first, then the rear overtakes as the deck banks');
      assert.ok(Math.abs(last.bank) < .08 && last.legs.every(l => l.bend < 1.1),
        'both legs reach back for the wall with the board square');
    }
  };
}

await withSkateRuntime(async ({ server, scene, player: p, level: stock, CONST, THREE }) => {
  const { sampleSpineTransfer, spineTransferTurn, spineTransferNormal, spineTransferGrab, SPINE_TRANSFER, SPINE_TRANSFER_GRABS, VertAirMotion, VERT_AIR } =
    await server.ssrLoadModule('/src/vertSkateMotion.ts');
  const f2 = v => v.toFixed(2);

  // ---- the spine transfer, as a curve ------------------------------------------
  // (a clock of `flight - settle` seconds, the landing `flight` seconds after the start: as the game times them)
  for (const flight of [0.44, 0.68, 0.9, 1.35, 1.9]) {
    const duration = flight - SPINE_TRANSFER.settle, N = 600, at = t => sampleSpineTransfer(t, duration, flight);
    const samples = Array.from({ length: N + 1 }, (_, k) => at(flight * k / N));
    const first = samples[0], last = samples[N], name = `a ${flight} s transfer`;
    assert.ok(Math.abs(first.turn) < 1e-9 && Math.abs(last.turn - 1) < 1e-9, `${name}: the turn starts on one wall and ends on the other`);
    assert.ok(samples.every((s, k) => s.turn >= -1e-9 && s.turn <= 1 + 1e-9 && (!k || s.turn >= samples[k - 1].turn - 1e-9)),
      `${name}: it never goes back behind the first wall or past the second`);
    // its pace against an even turn's (1), over the clock
    const pace = [], turned = samples.filter(s => s.progress < 1);
    for (let k = 1; k < turned.length; k++) pace.push((turned[k].turn - turned[k - 1].turn) / (turned[k].progress - turned[k - 1].progress));
    assert.ok(pace[0] < .001 && pace.at(-1) < .002 && Math.max(...pace) < 1.26 &&
      pace.filter(speed => speed > 1.24).length > .59 * pace.length &&
      pace.every((v,k) => v > 0 && (!k || Math.abs(v - pace[k-1]) < .02)),
      `${name}: the turn leaves and arrives at rest and reaches a steady cruising speed without a kick`);
    // the crouch: on a sixth of a second in (sooner in a hop), and his to the landing
    const inAt = Math.min(SPINE_TRANSFER.crouchIn, 0.25 * flight);
    assert.ok(first.crouch === 0 && samples.every((s, k) => flight * k / N < inAt || Math.abs(s.crouch - 1) < 1e-9),
      `${name}: he is in the transfer's crouch ${f2(inAt)} s in, and keeps it to the landing`);
    assert.ok(Math.abs(last.hold - 1) < 1e-6 && Math.abs(last.busy - 1) < 1e-6, `${name}: nothing is handed back to the hang's idle before the landing`);
    // the grab: taken at once, let go before the wall, as much of one as the flight has room for
    const size = Math.max(...samples.map(s => s.grab)), held = samples.map((s, k) => s.grab > 0 ? flight * k / N : null).filter(t => t !== null);
    const before = Math.min(SPINE_TRANSFER.release, SPINE_TRANSFER.releaseShare * flight);
    assert.ok(held.length > 0 && held[0] <= SPINE_TRANSFER.grabAfter + flight / N && Math.abs(flight - held.at(-1) - before) <= flight / N + 1e-9,
      `${name}: the board is taken ${f2(held[0])} s in and let go ${f2(flight - held.at(-1))} s before the wall`);
    assert.ok(flight >= SPINE_TRANSFER.full ? Math.abs(size - 1) < 1e-9 : size > 0.3 && size < 1,
      `${name}: ${flight >= SPINE_TRANSFER.full ? 'a whole grab' : `part of a grab (${f2(size)})`}`);
    assert.ok(samples.every(s => s.grab === 0 || s.grab === size), `${name}: the grab is asked for as a step (the rig's own grab pose eases to it)`);
    assert.ok(first.tuck === 0 && Math.abs(last.tuck) < 1e-9 && Math.abs(Math.max(...samples.map(s => s.tuck)) - (0.45 + 0.55 * size)) < 0.02,
      `${name}: he makes himself small with it, and is out of that by the landing`);
    // the legs go out as it is let go; the stretch of that is given up again by the landing
    assert.ok(samples.every((s, k) => (flight - flight * k / N > before + 1e-9 ? s.reach === 0 && s.rebound === 0 : true)) && Math.abs(last.reach - 1) < 1e-9,
      `${name}: his legs go out only once the board is let go, and are out for the wall`);
    assert.ok(Math.max(...samples.map(s => s.rebound)) > 0.99 && Math.abs(last.rebound) < 1e-9, `${name}: the length he comes out to is given up again by the landing`);
    assert.ok(samples.every(s => s.arms[0] >= s.arms[1] && s.head >= 0) && last.arms[0] > 0.5 && last.head > 0.15,
      `${name}: let go, the leading arm stands further off than the trailing one and his head has gone on to the landing`);
    // no jump between two instants
    let jump = 0;
    for (let k = 1; k <= N; k++) for (const key of ['crouch', 'tuck', 'reach', 'rebound', 'head', 'busy', 'hold'])
      jump = Math.max(jump, Math.abs(samples[k][key] - samples[k - 1][key]));
    // The hang follows the fold instead of being switched off on release.
    const rate = jump / (flight / N);
    assert.ok(rate < 16 && first.busy === 0 && first.hold === 0 && at(.05).hold < .5,
      `${name}: hang gives way to the transfer over the crouch (peak rate ${rate.toFixed(1)} a second)`);
  }
  assert.ok(sampleSpineTransfer(0.1, 0.2, 0.2).grab === 0 && sampleSpineTransfer(0.1, 0.2, 0.2).crouch > 0.99, 'a hop with no room for a grab is the crouch alone');
  assert.ok(Math.abs(spineTransferTurn(0.5) - 0.5) < 1e-12 && spineTransferTurn(-1) === 0 && spineTransferTurn(2) === 1, 'the turn is half made at half its clock');
  for (let yaw = 0; yaw < Math.PI * 2; yaw += .07) {
    const wall = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), far = wall.clone().negate();
    const up = spineTransferNormal(wall, far, .5, new THREE.Vector3());
    assert.ok(up.y > .99999, `opposed copings at yaw ${yaw} pass through wheels-down regardless of slerp rounding`);
  }
  {
    const run = Array.from({ length: 240 }, (_, k) => spineTransferGrab(k + 1));
    assert.equal(run[0], 'indy', 'a take\'s first transfer is in the Indy');
    assert.ok(run.every(grab => SPINE_TRANSFER_GRABS.includes(grab)), 'every transfer is in one of the grabs that fold up small');
    assert.ok(run.every((grab, k) => !k || grab !== run[k - 1]), 'and never in the same one twice running');
    assert.ok(SPINE_TRANSFER_GRABS.every(grab => run.filter(g => g === grab).length >= 40), 'each of them comes round about as often as the others');
    assert.deepEqual([...SPINE_TRANSFER_GRABS], ['indy', 'mute', 'nose', 'tail'], 'reference: the four (the stood-up tweaks are not a transfer\'s)');
  }

  // ---- the vert air, as a motion ---------------------------------------------------
  // One hang: 18 m/s off the lip, 33 m/s² up and down, then back on the wall.
  const LAUNCH = 18, G = 33, AIR = 2 * LAUNCH / G;
  const hang = (rate, variant = 1, busy = () => 0) => {
    const motion = new VertAirMotion(), poses = [];
    let vV = LAUNCH;
    for (let k = 0; k < Math.round((AIR + 2.5) * rate); k++) {
      const t = k / rate, active = t < AIR;
      if (active) vV = LAUNCH - G * t;
      const pose = motion.step(1 / rate, { active, verticalVelocity: vV, launchVelocity: LAUNCH, busy: busy(t), variant, time: 10 + t });
      poses.push({ t, active, vV, pose });
    }
    return poses;
  };
  const air = hang(60);
  const flying = air.filter(s => s.active && s.pose), up = flying.filter(s => s.vV > 6 && s.t > 0.12), down = flying.filter(s => s.vV < -6);
  assert.ok(up.every(s => s.pose.lean < -0.05) && Math.min(...up.map(s => s.pose.lean)) < -0.15,
    `going up, the body hangs back down the wall (lean to ${f2(Math.min(...up.map(s => s.pose.lean)))})`);
  assert.ok(down.every(s => s.pose.lean > 0.03) && Math.max(...down.map(s => s.pose.lean)) > 0.12,
    `coming down, it trails up the wall (lean to ${f2(Math.max(...down.map(s => s.pose.lean)))})`);
  assert.ok(up.every(s => s.pose.head > 0) && down.every(s => s.pose.head < 0), 'the head goes the other way: it looks where he is going, up and then down at the lip');
  assert.ok(Math.max(...up.map(s => s.pose.arms[0].trail)) > 0.5 && Math.min(...down.map(s => s.pose.arms[1].trail)) < -0.4,
    'the arms hang back from the motion too: down the wall going up, up it coming down');
  const topOf = flying.reduce((best, s) => Math.abs(s.vV) < Math.abs(best.vV) ? s : best);
  assert.ok(topOf.pose.knee > 0.70 && topOf.pose.crouch > 0.30 && topOf.pose.arms[0].spread > 0.4,
    `at the top he gathers both knees (${f2(topOf.pose.knee)} rad), folds at the waist and spreads his arms`);
  assert.ok(Math.min(...down.map(s => s.pose.knee)) < -0.03, 'coming down his legs reach for the wall');
  const { skateVertAirElasticity } = await server.ssrLoadModule('/src/animation/elasticity.ts');
  const fold = skateVertAirElasticity(topOf.pose), extend = skateVertAirElasticity(flying.at(-1).pose);
  assert.ok(fold['deform.torso.length'] < .97 && extend['deform.torso.length'] > 1 &&
    fold['deform.arm.lower.left.length'] > 1.03 && fold['deform.arm.lower.right.length'] > 1.03,
    'the trunk compresses and rebounds while the free forearms stretch through the sweep');
  assert.ok(topOf.pose.lift > .16 && topOf.pose.boardPitch > .24 &&
    Math.abs(flying.at(-1).pose.lift) < .03 && Math.abs(flying.at(-1).pose.boardPitch) < .06,
    'the deck comes up to him, then unbanks and meets the wall before contact');
  const flat = pose => [pose.lean, pose.bow, pose.twist, pose.crouch, pose.head, pose.look, pose.knee, pose.hipAlong * 4, pose.hipAcross * 4,
    pose.boardPitch, pose.boardRoll, pose.boardYaw, pose.lift, ...pose.arms.flatMap(a => [a.trail, a.spread, a.swing, a.elbow])];
  const apart = (a, b) => Math.hypot(...flat(a).map((v, i) => v - flat(b)[i]));
  let stillest = Infinity, jump = 0;
  for (let k = 0; k < flying.length; k++) {
    if (k + 15 < flying.length && flying[k].t > 0.1) stillest = Math.min(stillest, apart(flying[k].pose, flying[k + 15].pose));
    if (k) jump = Math.max(jump, ...flat(flying[k].pose).map((v, i) => Math.abs(v - flat(flying[k - 1].pose)[i])));
  }
  assert.ok(stillest > 0.08, `no quarter second of the air is a held pose (the stillest moves ${f2(stillest)} rad across its joints)`);
  assert.ok(jump < 0.12, `and nothing jumps between two steps (${f2(jump)} rad at most)`);
  assert.ok(flying.every(s => flat(s.pose).every(v => Math.abs(v) < 2) && s.pose.fling >= 0 && s.pose.fling <= 1 &&
    Math.abs(s.pose.hipAlong) < 0.12 && Math.abs(s.pose.hipAcross) < 0.08), 'every part stays inside what a body can do');
  const ended = air.findIndex(s => !s.active), gone = air.findIndex((s, k) => k > ended && s.pose === null);
  assert.ok(gone > ended && air[gone].t - AIR < 1.2, `it has settled to nothing ${f2(air[gone]?.t - AIR)} s after the air ends`);
  assert.ok(air.slice(gone).every(s => s.pose === null), 'and it stays nothing until the next air');
  {
    const coarse = hang(30), fine = hang(120);
    const a = coarse.find(s => Math.abs(s.t - 0.5) < 1e-6).pose, b = fine.find(s => Math.abs(s.t - 0.5) < 1e-6).pose;
    // (the springs are stepped exactly; what is left is each rate's own sampling of a target that moves)
    assert.ok(apart(a, b) < 0.15, `it is the same motion at 30 and at 120 steps a second (${f2(apart(a, b))} rad apart, over every joint)`);
    const atTop = variant => hang(60, variant)[air.indexOf(topOf)].pose;
    const high = atTop(2), low = atTop(3);
    assert.deepEqual(atTop(1), topOf.pose, 'repeating the same air gives the same pose');
    assert.ok(high.arms[0].spread > topOf.pose.arms[0].spread + .15 &&
      low.arms[1].spread > topOf.pose.arms[1].spread + .15 &&
      high.arms[1].elbow > high.arms[0].elbow + .2 && low.arms[0].elbow > low.arms[1].elbow + .2 &&
      high.knee === topOf.pose.knee && low.knee === topOf.pose.knee,
      'the wider sweep trades arms and the opposite elbow folds, keeping the same knee gather');
    const stood = hang(60, 1, () => 1).filter(s => s.active && s.pose && s.t > 0.4);
    assert.ok(stood.every(s => flat(s.pose).every(v => Math.abs(v) < 0.03)), 'a spine transfer stands the idle down');
    // Rebound, measured on its own: going up at the lip's speed, then all at once coming down at it.
    // Each part swings past where it is going and comes back to it; the arms go further past than the trunk.
    const motion = new VertAirMotion(), turned = [];
    for (let k = 0; k < 4 * 60; k++) {
      const t = k / 60, pose = motion.step(1 / 60, { active: true, verticalVelocity: t < 0.6 ? LAUNCH : -LAUNCH, launchVelocity: LAUNCH, busy: 0, variant: 1, time: 10 + t });
      if (t >= 0.6) turned.push({ t, lean: pose.lean, trail: pose.arms[0].trail });
    }
    // (at the lip's own speed he is braced for the wall: half the trail in his trunk, a tenth of it in his arms)
    const leanRest = VERT_AIR.lean[1] * (1 - VERT_AIR.brace[4]), trailRest = -VERT_AIR.trail[0][1] * 0.1, settled = turned.filter(s => s.t > 3);
    assert.ok(settled.every(s => Math.abs(s.lean - leanRest) < 0.02), `reference: the trunk comes to rest ${f2(leanRest)} rad up the wall`);
    const leanPast = Math.max(...turned.map(s => s.lean)) - leanRest, trailPast = trailRest - Math.min(...turned.map(s => s.trail));
    assert.ok(leanPast > 0.05 && leanPast < 0.2, `the trunk swings ${f2(leanPast)} rad past where it is going, and comes back`);
    assert.ok(trailPast > 0.18 && trailPast > 2 * leanPast, `an arm swings ${f2(trailPast)} rad past: it is looser than the trunk`);
    assert.ok(settled.every(s => Math.abs(s.trail - trailRest) < 0.3), 'and the arm comes back too, to where it keeps working for balance');
  }

  // ---- on the rig, in real pipes ------------------------------------------------------
  const lab = await server.ssrLoadModule('/src/levels/side-pipe-lab.ts');
  const { Level, findLevel } = await server.ssrLoadModule('/src/level.ts');
  stock.dispose();
  const entry = findLevel('side-pipe-lab');
  const level = new Level(scene, entry);
  scene.updateMatrixWorld(true);
  p.competitionMode = false; p.endlessDeaths = true;
  const bot = makeCourseBot({ p, level, CONST, lab, makeInput, parts: entry.data.components });
  const { P0, C1, C2 } = lab;
  const node = name => p.riderG.getObjectByName(name);
  const where = name => node(name).getWorldPosition(new THREE.Vector3());
  const UP = new THREE.Vector3(0, 1, 0);
  /** Step the real simulation as the game does: decide, step (the step draws the pose itself, once), observe.
   * `ready` runs once the run has begun: a new run is a new take, and starts what the take counts over. */
  const drive = (opts, seconds, each, ready = () => {}) => {
    const run = bot.start(opts);
    ready();
    for (let k = 0; k < seconds * 60; k++) {
      const pad = run.decide(), input = Object.assign(makeInput({ moveX: pad.moveX, moveY: pad.moveY }), pad);
      p.step(CONST.fixedStep, input, level); level.update(CONST.fixedStep); p.stepDropInPresentation();
      p.group.updateMatrixWorld(true);
      const over = run.observe();
      if (each(k, input) === false || over) break;
    }
    return run.log;
  };
  // What is drawn is read off the bones' own axes in the world. (Not off a world
  // quaternion: under the rider's cartoon proportions a bone's world matrix is
  // sheared, and has no one rotation to give — least of all in a side-on hang.)
  const upper = ['spine', 'chest', 'neck', 'head', 'shoulder-left', 'shoulder-right', 'elbow-left', 'elbow-right', 'wrist-left', 'wrist-right'];
  const axes = name => { const e = node(name).matrixWorld.elements;
    return [new THREE.Vector3(e[0], e[1], e[2]).normalize(), new THREE.Vector3(e[4], e[5], e[6]).normalize(), new THREE.Vector3(e[8], e[9], e[10]).normalize()]; };
  const local = () => upper.map(name => node(name).quaternion.clone());
  /** The same instant drawn four more times: the most any upper joint has moved for it. */
  const redrawn = input => {
    const before = local();
    for (let again = 0; again < 4; again++) { p.syncVisual(input, 0); p.group.updateMatrixWorld(true); }
    return Math.max(...local().map((q, i) => q.angleTo(before[i])));
  };
  // The arms as they are seen: how far each elbow and wrist is from his chest, his hips and his head
  // (metres). Not the arm joints' own rotations: an arm solved onto the board is free to roll about its
  // own bones from one solve to the next, the glove is squared on the wrist afterwards, and none of that
  // roll is drawn.
  const TRUNK_JOINTS = ['spine', 'chest', 'neck', 'head'], ARM_JOINTS = ['elbow-left', 'wrist-left', 'elbow-right', 'wrist-right'], BODY_SPOTS = ['chest', 'hips', 'head'];
  const armsSeen = () => { const body = BODY_SPOTS.map(where); return ARM_JOINTS.flatMap(name => { const at = where(name); return body.map(spot => at.distanceTo(spot)); }); };
  /** The same instant drawn four more times, as it is seen: how far the trunk and head have turned for it
   * (radians) and how far an elbow or a wrist has moved (metres). */
  const redrawnAsSeen = input => {
    const trunk = TRUNK_JOINTS.map(name => node(name).quaternion.clone()), arms = ARM_JOINTS.map(where);
    for (let again = 0; again < 4; again++) { p.syncVisual(input, 0); p.group.updateMatrixWorld(true); }
    return { turned: Math.max(...TRUNK_JOINTS.map((name, i) => node(name).quaternion.angleTo(trunk[i]))),
      moved: Math.max(...ARM_JOINTS.map((name, i) => where(name).distanceTo(arms[i]))) };
  };
  /** How much each part's pace changes from one frame to the next: a pop is a step unlike the one before
   * it. Trunk, head and arms by their joints' axes (radians a frame, each frame); `reach` by where the
   * elbows and wrists are (metres a frame, each frame). */
  const pace = () => {
    let last = null, lastStep = null, lastSeen = null, lastReach = null; const worst = { trunk: 0, head: 0, arms: 0, reach: 0 };
    const part = name => name === 'head' ? 'head' : /shoulder|elbow|wrist/.test(name) ? 'arms' : 'trunk';
    return { worst,
      skip() { last = lastStep = lastSeen = lastReach = null; },
      frame(count) {
        const now = upper.map(axes), seen = armsSeen();
        if (last) {
          const step = now.map((a, i) => Math.max(...a.map((v, j) => v.angleTo(last[i][j])))), reach = seen.map((v, i) => v - lastSeen[i]);
          if (lastStep && count) {
            upper.forEach((name, i) => { worst[part(name)] = Math.max(worst[part(name)], Math.abs(step[i] - lastStep[i])); });
            worst.reach = Math.max(worst.reach, ...reach.map((v, i) => Math.abs(v - lastReach[i])));
          }
          lastStep = step; lastReach = reach;
        }
        last = now; lastSeen = seen;
      } };
  };
  /** How much each part's pace may change from one frame to the next in a transfer (see `pace`). */
  const POP = { trunk: 0.19, head: 0.16, reach: 0.15 };

  // A hang off P0's east lip, with Jump never pressed.
  {
    const flight = await observeAir(server, THREE, p);
    const rows = [], popped = pace(); let worstSole = 0, repeat = 0, drawn = 0, wasVert = false, done = false, frames = 0;
    drive({ pop: false, from: [P0.westLip - 3, P0.westLipY + 0.15] }, 9, (k, input) => {
      const east = p.vertAir && !p.grounded && p.pos.x > P0.cross;
      if (wasVert && !east) done = true;
      wasVert ||= east;
      if (!east) { popped.skip(); frames = 0; return !done; }
      flight.frame();
      // (the first frames off the lip are the old pose's own throw of the arms: not this test's)
      popped.frame(++frames > 10);
      const motion = p.boardG.userData.vertMotion, contact = p.boardG.userData.skateContact;
      if (motion?.air) drawn++;
      worstSole = Math.max(worstSole, contact.footError);
      const arm = side => where(`wrist-${side}`).sub(where(`shoulder-${side}`)).normalize();
      rows.push({ vV: p.vVel, head: where('head').y - where('hips').y, arms: [arm('left'), arm('right')] });
      if (rows.length === 20 || rows.length === 45) { repeat = Math.max(repeat, redrawn(input)); popped.skip(); frames = 0; }
      return true;
    });
    flight.check();
    const rising = rows.filter(r => r.vV > 6).slice(6), falling = rows.filter(r => r.vV < -6);
    const mean = (list, pick) => list.reduce((sum, r) => sum + pick(r), 0) / list.length;
    // the arm on the up-the-wall side, then the other
    const order = mean(rows, r => r.arms[0].y) > mean(rows, r => r.arms[1].y) ? [0, 1] : [1, 0];
    const armUp = order.map(i => mean(rising, r => r.arms[i].y)), armDown = order.map(i => mean(falling, r => r.arms[i].y));
    const armTurn = order.map(i => falling[0].arms[i].angleTo(falling.at(-1).arms[i]));
    if (process.env.VERT_AIR_TRACE) console.log('TRACE hang', JSON.stringify({ steps: rows.length, drawn, worstSole, repeat, pops: popped.worst,
      headUp: [Math.min(...rising.map(r => r.head)), Math.max(...rising.map(r => r.head))],
      headDown: [Math.min(...falling.map(r => r.head)), Math.max(...falling.map(r => r.head))], armUp, armDown, armTurn }));
    assert.ok(rows.length > 40 && drawn >= rows.length - 2, `reference: a real hang of ${rows.length} steps, with the idle drawn on ${drawn} of them`);
    assert.ok(Math.min(...rising.map(r => r.head)) < -0.15, `on the rig, going up: the head is ${f2(-Math.min(...rising.map(r => r.head)))} m under the hips' line (the old pose: 0.05)`);
    assert.ok(Math.max(...falling.map(r => r.head)) > 0.08, `on the rig, coming down: it is ${f2(Math.max(...falling.map(r => r.head)))} m over it (the old pose: 0.01)`);
    assert.ok(armDown[0] - armUp[0] > 0.08, `on the rig: the arm up the wall hangs lower on it going up than coming down ` +
      `(${f2(armUp[0])} of its length against ${f2(armDown[0])}; the old pose had it the other way about, 0.82 against 0.48)`);
    assert.ok(armTurn.every(turn => turn > 0.25), `on the rig, coming down: neither arm is held where it was — they turn through ${armTurn.map(f2)} rad ` +
      `between the first falling frame and the last (the old pose: 0.15 and 0.15)`);
    // the longest run of frames in which neither arm turns by a hundredth of a radian
    let held = 0, still = 0;
    for (let k = 1; k < rows.length; k++) {
      still = [0, 1].every(i => rows[k].arms[i].angleTo(rows[k - 1].arms[i]) < 0.01) ? still + 1 : 0;
      held = Math.max(held, still);
    }
    assert.ok(held < 4, `on the rig: the arms are never held — the longest they are both still is ${held} frames (the old pose: its last 14)`);
    assert.ok(worstSole < 0.01, `both soles stay on the deck through all of it (worst ${(worstSole * 1000).toFixed(1)} mm)`);
    assert.ok(repeat < 1e-4, `drawing one instant five times gives one pose: nothing accumulates on a joint (${repeat.toExponential(1)} rad)`);
    assert.ok(popped.worst.trunk < 0.03 && popped.worst.head < 0.04 && popped.worst.arms < 0.08,
      `nothing pops in the hang: from one frame to the next no part's pace changes by more than ${f2(popped.worst.trunk)} (trunk), ` +
      `${f2(popped.worst.head)} (head), ${f2(popped.worst.arms)} (arms) rad`);
  }

  // The cascade's two transfers.
  {
    // (as the second and third of a take's with the flight for a flip: neither goes over. That one is test-spine-transfer-flip's.
    // The take is put there once the run has begun, since a new run starts its count over.)
    const frames = [], after = [[], []], popped = [pace(), pace()], paid = [], redraws = [[], []];
    let worstSole = 0, evenStep = 0, wasNormal = null, turns = 0, wasTurning = false, sinceLanding = -1, letGoFor = 0;
    const score = p.score.bind(p);
    p.score = (base, label, held) => { if (label) paid.push(label); return score(base, label, held); };
    const deckUp = new THREE.Vector3(), deckAt = new THREE.Vector3(), deckQ = new THREE.Quaternion();
    drive({ from: [C1.westLip - 3, C1.westLipY + 0.15] }, 12, (k, input) => {
      const turning = p.spinePoseDuration > 0 && p.vertAir && !p.grounded;
      if (turning && !wasTurning) { turns++; letGoFor = 0; }
      if (!turning && wasTurning) sinceLanding = 0;
      wasTurning = turning;
      const knee = p.boardG.userData.vertMotion?.kneeFlex ?? 0;
      if (!turning) {
        wasNormal = null; popped.forEach(turn => turn.skip());
        // the wall has him: his knees for the next half second
        if (sinceLanding >= 0 && sinceLanding < 30) { after[turns - 1].push(knee); sinceLanding++; }
        return !(turns === 2 && sinceLanding >= 30);
      }
      popped[turns - 1].frame(true);
      const d = p.spineTransferDiagnostics;
      const drawnUp = UP.clone().applyQuaternion(p.group.getWorldQuaternion(new THREE.Quaternion()));
      // radians the drawn body is off the turn the simulation eases, about the turn's own axis
      const ahead = Math.atan2(p.alignNormal.clone().cross(drawnUp).dot(p.spinePoseAxis), p.alignNormal.dot(drawnUp));
      p.boardG.getWorldPosition(deckAt); deckUp.copy(UP).applyQuaternion(p.boardG.getWorldQuaternion(deckQ));
      frames.push({ turn: turns, elapsed: d.elapsed, flight: d.flight, flips: d.flips, ahead, grab: d.grabDrawn, phase: p.grabPhase, knee,
        hand: d.grabDrawn > 0 ? p.boardG.userData.skateGrab?.error ?? 1 : 0, hips: where('hips').sub(deckAt).dot(deckUp) });
      if (wasNormal) evenStep = Math.max(evenStep, p.alignNormal.angleTo(wasNormal));
      wasNormal = p.alignNormal.clone();
      worstSole = Math.max(worstSole, p.boardG.userData.skateContact.footError);
      // One instant drawn again, twice in each transfer: with the board in his hand (at the end of that, once the
      // arm that is off the board has come to rest: it is solved from where it was, and takes a few frames to),
      // and a few frames after he has let it go.
      const lastHeld = d.elapsed >= d.flight - Math.min(SPINE_TRANSFER.release, SPINE_TRANSFER.releaseShare * d.flight) - 3.5 * CONST.fixedStep;
      letGoFor = d.grabDrawn === 0 && d.elapsed > 0.5 * d.flight ? letGoFor + 1 : 0;
      if ((lastHeld && !redraws[turns - 1].length) || letGoFor === 4) { redraws[turns - 1].push({ held: d.grabDrawn, ...redrawnAsSeen(input) }); popped[turns - 1].skip(); }
      return true;
    }, () => { p.spineFlipChances = 1; });
    p.score = score;
    const each = [1, 2].map(turn => frames.filter(f => f.turn === turn));
    if (process.env.VERT_AIR_TRACE) console.log('TRACE transfers', JSON.stringify({ turns, worstSole, evenStep, paid, redraws, pops: popped.map(turn => turn.worst),
      each: each.map((mine, i) => ({ n: mine.length, flight: mine[0]?.flight, off: Math.max(...mine.map(f => Math.abs(f.ahead))), grab: Math.max(...mine.map(f => f.grab)),
        grabEnd: mine.at(-1)?.grab, handMm: Math.max(...mine.filter(f => f.grab > 0.95).map(f => 1000 * f.hand)),
        knee: mine.map(f => +f.knee.toFixed(2)), hips: mine.map(f => +f.hips.toFixed(2)), after: after[i].map(v => +v.toFixed(2)) })) }));
    assert.equal(turns, 2, 'reference: the cascade makes its two transfers');
    assert.ok(frames.every(f => f.flips === 0), 'reference: neither of them goes over forwards here');
    assert.ok(evenStep < 0.2, `the simulation's own normal turns evenly (${f2(evenStep)} rad at most in a step)`);
    assert.deepEqual(paid, ['Spine Transfer', 'Spine Transfer'], 'nothing is paid but the two transfers: the grab he is drawn in is no trick');
    assert.ok(frames.every(f => f.phase === 'none'), 'and no grab is ever taken: the trick system is never told of the one he is drawn in');
    for (const [i, mine] of each.entries()) {
      const turn = i + 1, flight = mine[0].flight;
      assert.ok(Math.abs(mine.length - flight * 60) <= 2.5, `transfer ${turn}: it is timed to the real touchdown, to two frames (${mine.length} frames in the air for ${f2(flight)} s)`);
      assert.ok(mine.every(f => Math.abs(f.ahead) < 0.03), `transfer ${turn}, drawn: the body is on the eased turn at every frame (${f2(Math.max(...mine.map(f => Math.abs(f.ahead))))} rad off at most)`);
      assert.ok(Math.max(...mine.map(f => f.grab)) > 0.95 && mine.at(-1).grab < 0.05,
        `transfer ${turn}, drawn: the grab comes to its full weight and is gone by the landing (${f2(mine.at(-1).grab)} left)`);
      const ball = mine.filter(f => f.grab > 0.95);
      assert.ok(ball.length >= 6 && ball.every(f => f.hand < 0.005), `transfer ${turn}, drawn: his hand is on the board for all of it ` +
        `(${(1000 * Math.max(...ball.map(f => f.hand))).toFixed(1)} mm off at most over ${ball.length} frames)`);
      // The hang now stretches less at launch. Keep the ball itself low
      // and require a substantial fold even from that shorter starting pose.
      assert.ok(ball.slice(2).every(f => f.knee > 2 && f.hips < .72 && f.hips < .60 * mine[0].hips),
        `transfer ${turn}, drawn: in it his knees are folded ${f2(Math.min(...ball.slice(2).map(f => f.knee)))} rad and his hips are down to ` +
        `${f2(Math.max(...ball.slice(2).map(f => f.hips)))} m off the deck (${f2(mine[0].hips)} m as he left the lip)`);
      const kept = mine.filter(f => f.elapsed >= Math.min(SPINE_TRANSFER.crouchIn, 0.25 * flight));
      assert.ok(kept.every(f => f.knee > 1), `transfer ${turn}, drawn: once he is in the crouch his knees are never straighter than one to the wall ` +
        `(${f2(Math.min(...kept.map(f => f.knee)))} rad at the least; a stood ride is 0.65)`);
      assert.ok(mine.at(-1).knee > 1.36 && Math.abs(after[i][0] - mine.at(-1).knee) < .045,
        `transfer ${turn}, drawn: land low with no jump in knee bend at contact`);
      assert.ok(Math.max(...after[i].slice(0, 12)) > mine.at(-1).knee + 0.1 && Math.min(...after[i].slice(12)) < 1,
        `transfer ${turn}, drawn: the wall takes his knees up (${f2(mine.at(-1).knee)} to ${f2(Math.max(...after[i].slice(0, 12)))} rad) and they come back out of it`);
      assert.ok(redraws[i].length === 2 && redraws[i][0].held > 0.95 && redraws[i][1].held === 0, `reference: transfer ${turn} is drawn again in the grab and out of it`);
      assert.ok(redraws[i].every(r => r.turned < 1e-4 && r.moved < 0.001), `transfer ${turn}: drawing one instant five times gives one pose, in the grab and out of it ` +
        `(trunk and head ${Math.max(...redraws[i].map(r => r.turned)).toExponential(1)} rad, elbows and wrists ${(1000 * Math.max(...redraws[i].map(r => r.moved))).toFixed(2)} mm)`);
    }
    assert.ok(worstSole < 0.003, `both soles stay on the deck through both transfers (worst ${(worstSole * 1000).toFixed(1)} mm)`);
    // Fold and release are timed to the flight, so this is a quicker thing
    // than the hang, and the limits are its own. A shorter flight is flown
    // harder still: a part's pace changes from frame to frame as the square of how much shorter. The limits
    // are those of a flight of two thirds of a second; a longer one is held to the same.
    for (const [i, mine] of each.entries()) {
      const frames = mine.length, worst = popped[i].worst, quick = Math.max(1, (40 / frames) ** 2);
      assert.ok(frames >= 15 && frames <= 110, `transfer ${i + 1}: ${frames} frames in the air`);
      assert.ok(worst.trunk < POP.trunk * quick && worst.head < POP.head * quick && worst.reach < POP.reach * quick,
        `nothing pops in transfer ${i + 1} (${frames} frames): ${f2(worst.trunk)} (trunk), ${f2(worst.head)} (head) rad a frame, each frame, and ` +
        `${f2(worst.reach)} m a frame, each frame, at an elbow or a wrist; the limits are ${f2(POP.trunk * quick)}, ${f2(POP.head * quick)}, ${f2(POP.reach * quick)}`);
    }
  }

  // The cascade's transfers once more in the same take (back on its deck the way a death puts him back, so
  // they are its fourth and fifth, and the long one goes over), for the soles alone, and between the frames
  // too: each frame of a turn is also drawn at seven instants on the way to the next (the transfer's own
  // clock moved on by an eighth of a step, and nothing else). The feet are planted, so against the deck a sole does not turn,
  // and it stays on it. Under his proportions a knee's world matrix is sheared: an ankle set against a
  // rotation read back out of one sat on either of two attitudes some ten degrees apart, chosen by a
  // branch of the conversion and changing from one instant to the next, and where neither would hold the
  // leg did not settle and the sole was left a centimetre off the deck for a frame.
  {
    const SUB = 8; let turns = 0, wasTurning = false, worstSole = 0, worstTurn = 0, instants = 0, last = null;
    /** Each sole's own axes in the deck's frame, read off the matrices. */
    const soles = () => ['left', 'right'].map(side => {
      const e = new THREE.Matrix4().copy(p.boardG.matrixWorld).invert().multiply(node(`ankle-${side}`).matrixWorld).elements;
      return [0, 4, 8].map(i => new THREE.Vector3(e[i], e[i + 1], e[i + 2]).normalize()); });
    const drawAt = (elapsed, input) => { p.spinePoseElapsed = elapsed; p.updateSurfaceAlignment(0); p.syncVisual(input, 0); p.group.updateMatrixWorld(true); };
    let flips = 0;
    drive({ from: [C1.westLip - 3, C1.westLipY + 0.15], again: true }, 12, (k, input) => {
      const turning = p.spinePoseDuration > 0 && p.vertAir && !p.grounded;
      if (turning && !wasTurning) { turns++; flips += p.spinePoseFlips; }
      if (!turning && wasTurning && turns === 2) return false;
      wasTurning = turning;
      if (!turning) { last = null; return true; }
      const elapsed = p.spinePoseElapsed;
      for (let part = 0; part < SUB; part++) {
        if (part) drawAt(elapsed + CONST.fixedStep * part / SUB, input);
        const now = soles(); instants++;
        worstSole = Math.max(worstSole, p.boardG.userData.skateContact.footError);
        if (last) worstTurn = Math.max(worstTurn, ...now.flatMap((sole, i) => sole.map((axis, j) => axis.angleTo(last[i][j]))));
        last = now;
      }
      drawAt(elapsed, input); // the frame's own instant, before the simulation steps on
      return true;
    });
    if (process.env.VERT_AIR_TRACE) console.log('TRACE soles', JSON.stringify({ turns, instants, worstSole, worstTurn }));
    assert.ok(turns === 2 && instants > 500 && flips === 1, `reference: both transfers again, one of them going over (${flips}), drawn at ${instants} instants`);
    assert.ok(worstSole < 0.003, `at every one of them both soles are on the deck (worst ${(worstSole * 1000).toFixed(1)} mm)`);
    assert.ok(worstTurn < 0.02, `and against the deck neither sole jumps: the most one turns between two instants is ${worstTurn.toFixed(4)} rad ` +
      `(read back out of a sheared knee it flipped by 0.11)`);
  }

  level.dispose();
  console.log('PASS vert air and spine transfer: the hang trails, floats and reaches on springs of its own; the transfer is crouched from the lip, ' +
    'made small in a grab that is only drawn, turned at one pace, let go for the wall and taken up by it; soles stay on the deck and do not turn on it, ' +
    'between frames too; nothing accumulates.');
});

// ---- the same transfers, drawn the way the game draws them ---------------------------------------
// Everything above poses the rider with the native controller alone. The game also runs its authored
// animation runtime, which stands his legs a little differently, and it was there that this was seen: in
// the cascade's first transfer, as the first transfer of a take with Jump on the third step of the hang,
// one sole was 13.1 mm off the deck for a single frame, at 0.72 of the turn, with a millimetre either side.
// The knee's sheared world matrix sat on a branch of the matrix-to-quaternion conversion there; the ankle,
// set against whichever rotation came back out of it, took one of two attitudes on each refinement step,
// and the leg never settled.
await withSkateRuntime(async ({ server, scene, player: p, level: stock, CONST, THREE }) => {
  const lab = await server.ssrLoadModule('/src/levels/side-pipe-lab.ts');
  const { Level, findLevel } = await server.ssrLoadModule('/src/level.ts');
  stock.dispose();
  const entry = findLevel('side-pipe-lab'), level = new Level(scene, entry);
  scene.updateMatrixWorld(true);
  p.competitionMode = false; p.endlessDeaths = true;
  const bot = makeCourseBot({ p, level, CONST, lab, makeInput, parts: entry.data.components });
  const run = bot.start({ from: [lab.C1.westLip - 3, lab.C1.westLipY + 0.15] });
  const frames = []; let turns = 0, wasTurning = false;
  const seen = p.pos.clone(), up = p.alignNormal.clone();
  for (let k = 0; k < 12 * 60; k++) {
    const pad = run.decide(), input = Object.assign(makeInput({ moveX: pad.moveX, moveY: pad.moveY }), pad);
    const snap = p.renderSnapVersion, variant = p.vertAirVariant;
    p.beginFixedStep();
    p.step(CONST.fixedStep, input, level); level.update(CONST.fixedStep); p.commitRenderStep(level);
    const over = run.observe();
    const turning = p.spinePoseDuration > 0 && p.vertAir && !p.grounded;
    if (turning && !wasTurning) {
      turns++;
      assert.ok(p.pos.x - seen.x > .2, 'reference: collision has mirrored onto the far wall');
      assert.equal(p.renderSnapVersion, snap, 'a spine transfer keeps the camera and render history');
      p.applyRenderInterpolation(0);
      assert.ok(p.renderPosition.distanceTo(seen) < .001, 'the first interpolated frame continues from the last hang');
      p.restoreRenderPose();
      p.applyRenderInterpolation(.5);
      assert.ok(Math.abs(p.renderPosition.x - seen.x) < .001, 'no rebound between the fixed frames');
      p.restoreRenderPose();
      assert.ok(up.angleTo(p.alignNormal) < .015, 'no kick in the turn on release');
    }
    p.applyRenderInterpolation(1);
    if (turning) {
      assert.equal(p.vertAirVariant, variant, 'the cosmetic grab and release remain part of the same air');
      const dx = p.renderPosition.x - seen.x;
      assert.ok(dx >= -1e-6 && dx < (wasTurning ? .035 : .002), `continuous forward travel across the lip: ${dx} m`);
      if (p.spinePoseElapsed > .30)
        assert.ok(p.renderPosition.distanceTo(p.pos) < .001, 'the crossing settles before the wheels need to touch the far wall');
    }
    seen.copy(p.renderPosition); up.copy(p.alignNormal);
    p.restoreRenderPose();
    if (!turning && wasTurning && turns === 2) break;
    wasTurning = turning;
    if (turning) frames.push({ turn: turns, variant: p.spinePoseVariant, progress: p.spinePoseElapsed / p.spinePoseDuration, sole: p.boardG.userData.skateContact.footError });
    if (over) break;
  }
  const worst = frames.reduce((a, b) => (b.sole > a.sole ? b : a), { sole: 0 });
  const first = frames.filter(f => f.turn === 1);
  if (process.env.VERT_AIR_TRACE) console.log('TRACE authored', JSON.stringify({ turns, frames: [1, 2].map(t => frames.filter(f => f.turn === t).length), worst,
    firstTransfer: first.map(f => +(f.sole * 1000).toFixed(2)) }));
  assert.ok(turns === 2 && first.length > 20 && first[0].variant === 1, `reference: the cascade's two transfers through the game's own animation runtime, ` +
    `the first of them (${first.length} frames) the first transfer of the take`);
  assert.ok(worst.sole < 0.003, `drawn the way the game draws them, both soles are within 3 mm of the deck on every frame of both transfers ` +
    `(worst ${(worst.sole * 1000).toFixed(2)} mm, on frame ${frames.filter(f => f.turn === worst.turn).indexOf(worst) + 1} of transfer ${worst.turn} at ${(worst.progress ?? 0).toFixed(2)} of the turn; ` +
    `set against a rotation read back out of the sheared knee: 13.13 mm on frame 22 of the first, at 0.72)`);
  // Opposite stance, with the game's animation runtime and interpolation.
  const flight = await observeAir(server, THREE, p);
  const ride = bot.start({ pop: false, from: [lab.P0.westLip - 3, lab.P0.westLipY + .15] });
  for (let k = 0, flying = false; k < 9 * 60; k++) {
    const input = makeInput(ride.decide());
    if (p.freeSkate && !flying) p.stance = 1;
    p.beginFixedStep();
    p.step(CONST.fixedStep, input, level); level.update(CONST.fixedStep); p.commitRenderStep(level);
    const over = ride.observe();
    p.applyRenderInterpolation(1);
    if (p.vertAir && !p.grounded && p.pos.x > lab.P0.cross) {
      p.group.updateMatrixWorld(true);
      flying = true;
      flight.frame();
    }
    p.restoreRenderPose();
    if (over || flying && p.grounded) break;
  }
  flight.check();

  // Release on the far side of the apex. Only part of the reach fits
  // here, but it needs the same time as the knee fold in both directions.
  // Also pop out onto P0's deck, where D takes over an already planted pose.
  const { skateShoeLift } = await server.ssrLoadModule('/src/skateAnimation.ts');
  // Ask for a nosegrab from the open float on P0, before the transfer
  // on C1 and while carrying the cosmetic Indy.
  for (const [pipe, variant, stance, grabAt] of [
    [lab.C1, 0, -1], [lab.C1, 2, 1], [lab.P0, 0, 1], [lab.P0, 0, 1, 29], [lab.C1, 0, -1, 4], [lab.C1, 0, -1, 14],
  ]) {
    const course = bot.start({ pop: !!grabAt && pipe === lab.C1, from: [pipe.westLip - 3, pipe.westLipY + .15] });
    p.spinePoseVariant = variant;
    // Pick the plain crossing so the wrist measurements do not include
    // a whole-body somersault. The flip has its own regression.
    p.spineFlipChances = 1;
    const joint = name => p.riderG.getObjectByName(name);
    const local = node => p.group.worldToLocal(node.getWorldPosition(new THREE.Vector3()));
    const frames = [];
    let recovery = 0;
    for (let i = 0, air = 0; i < 6 * 60; i++) {
      const pad = course.decide();
      if (p.freeSkate && !air) p.stance = stance;
      if (p.vertAir && p.pos.x > pipe.cross) {
        air++;
        if (grabAt) {
          pad.grabPressed = air === grabAt;
          pad.grabHeld = air >= grabAt && air < grabAt + 15;
          pad.grabDirection = { x: 0, y: 1 };
        } else {
          pad.jumpPressed = air === 23;
          pad.jumpHeld = air >= 23 && air < 27;
          pad.jumpReleased = air === 27;
        }
      }
      p.beginFixedStep();
      p.step(CONST.fixedStep, makeInput(pad), level);
      level.update(CONST.fixedStep); p.commitRenderStep(level);
      const over = course.observe();
      // A straight return changes to fakie on the first grounded frame.
      if (pipe === lab.P0 && grabAt && air && p.grounded) break;
      if (air >= (grabAt ? grabAt - 1 : 26)) {
        p.applyRenderInterpolation(1);
        p.group.updateMatrixWorld(true);
        assert.equal(p.stance, stance, 'the original lead foot stays on the same end across the lip');
        const deck = p.boardG, hips = local(p.legs);
        const wrists = ['left','right'].map(side => {
          const lift = skateShoeLift(joint('sole-' + side), deck.matrixWorld, deck.userData.settings, .01);
          assert.ok(lift > .002 && lift < .011, `displayed ${side} sole stays on the board at frame ${air} (${(.01 - lift) * 1000} mm)`);
          return local(joint('wrist-' + side)).sub(hips);
        });
        frames.push({ deck: local(deck), hips, neck: joint('neck').quaternion.clone(), wrists, grip: p.grabPose,
          phase: p.grabPhase, shown: deck.userData.skateGrab?.kind, error: deck.userData.skateGrab?.error });
        p.restoreRenderPose();
      }
      if (over || (air && p.grounded && (pipe !== lab.P0 || ++recovery >= 22))) break;
    }
    assert.ok(frames.length >= 19 && p.grounded && !p.isBailing, 'the release rides out cleanly');
    if (grabAt) {
      assert.equal(frames[0].shown, grabAt === 14 ? 'indy' : undefined);
      assert.deepEqual([0,1,9,15,16,23,24].map(i => frames[i].phase),
        ['none','enter','held','held','exit','exit','none'], 'the player owns the same grab and release clocks');
      assert.ok(frames.slice(10,16).every(f => f.grip === 1 && f.shown === 'nose' && f.error < .003),
        'the actual nosegrab reaches and holds its own contact');
      const reach = Math.max(...frames.slice(1,10).flatMap((f, i) =>
        f.wrists.map((at,j) => at.distanceTo(frames[i].wrists[j]))));
      assert.ok(reach < .34, `both gloves move continuously into the nosegrab at ${grabAt} (largest step ${reach} m)`);
      continue;
    }
    if (pipe === lab.P0) {
      assert.ok(p.pos.x > pipe.eastLip && recovery === 22 && frames.every(f => !f.grip),
        'the pop-out lands on the deck and recovers without taking a transfer grip');
      continue;
    }
    const largest = Math.max(...frames.map(f => f.grip));
    const near = frames.findIndex(f => f.grip === largest), far = frames.findLastIndex(f => f.grip === largest);
    assert.ok(largest > .3 && largest < .5 && near >= 6 && frames.slice(far).findIndex(f => !f.grip) >= 5,
      'a partial grip still travels for a full reach and release');
    assert.ok(frames.slice(-4).every(f => f.wrists[0].distanceTo(f.wrists[1]) > .85),
      'both gloves open past the shoulders to balance on the receiving wall');
    for (const [i, next] of frames.slice(1).entries()) {
      const f = frames[i];
      assert.ok(next.deck.distanceTo(f.deck) < .06 && next.hips.distanceTo(f.hips) < .065 &&
        next.neck.angleTo(f.neck) < .09 && f.wrists.every((at, j) => at.distanceTo(next.wrists[j]) < .30),
        `the board, hips, neck and both gloves continue out of the hang, variant ${variant}, frame ${i}`);
    }
  }
  level.dispose();

  // A slow approach to the plaza pool rolls back and goes up the other
  // wall. Its short transition leaves the ride blend running for four
  // airborne frames. The old blend buried a heel by 51 mm on the first.
  const { PARK_SCALE } = await server.ssrLoadModule('/src/shopifySkate/riderScale.ts');
  const pack = await readFile(new URL('../public/shopify-park/beach.park.gz', import.meta.url));
  const fetch = globalThis.fetch;
  let park;
  try {
    globalThis.fetch = async req => String(req?.url ?? req).endsWith('shopify-park/beach.park.gz')
      ? new Response(pack) : new Response(null, { status: 404 });
    park = new Level(scene, findLevel('shopify-beach'));
    await park.shopifyPark.ready;
    assert.ok(park.shopifyPark.consumeArrival(), 'the plaza pool collision surfaces are ready');
    scene.updateMatrixWorld(true);
  } finally {
    globalThis.fetch = fetch;
  }
  const heading = new THREE.Vector3(.09, 0, -.95).normalize();
  const position = new THREE.Vector3(13.7, 7, 47.39).addScaledVector(heading, -6).multiplyScalar(PARK_SCALE);
  p.respawn(park, true, true, { position, heading });
  p.axisF.copy(heading); p.axisL.set(heading.z, 0, -heading.x);
  p.groundHit = p.queryGround(park, 0, 0, position.y + 1.3 * PARK_SCALE);
  p.pos.y = p.groundHit.y; p.rideNormal.copy(p.groundHit.normal); p.prevPos.copy(p.pos);
  p.resetRenderInterpolation();
  p.skateMountT = -1; p.sidePose = p.deckPose = p.skatePose = 1; p.speed = 12 * PARK_SCALE;
  const turn = await observeAir(server, THREE, p);
  let lead = 0;
  for (let k = 0; k < 240; k++) {
    p.camDir.copy(heading);
    p.beginFixedStep();
    p.step(CONST.fixedStep, makeInput(), park); park.update(CONST.fixedStep); p.commitRenderStep(park);
    p.applyRenderInterpolation(1);
    if (p.vertAir && !p.grounded) {
      p.group.updateMatrixWorld(true);
      lead = Math.max(lead, Math.abs(p.airTurnLead));
      turn.frame();
    }
    p.restoreRenderPose();
    if (lead && p.grounded) break;
  }
  assert.ok(lead > .5 && p.grounded && !p.isBailing, 'the park turn finishes back on the opposite wall');
  turn.check({ turning: true });
  park.dispose();
  console.log(`PASS mirrored hang, plaza pool turn and ${frames.length} transfer frames through the game's animation runtime. Transfer soles within ${(worst.sole * 1000).toFixed(2)} mm.`);
}, { animationScheme: 'D' });

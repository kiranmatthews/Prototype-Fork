import assert from 'node:assert/strict';
import {installShopifyCameraFixture} from './shopify-camera-browser-fixture.mjs';

// The Beach's spines, ridden from the side with a transition: the plaza
// pool's, with coping lines 1.02 m apart, and the spiral bowl's, 0.54 m apart
// with a steep back. Park metres.
const SPINES = {
  long: {x: 13.7, z: 47.39, inward: [-.09, .95], back: 6},
  short: {x: 142.86, z: -39.57, inward: [-.57, .77], back: 6},
};
// Beach lips with no coping behind them: one with a deck at its own height
// behind, and one with the ground 10.7 m below behind it. Ridden from 4 m
// back; `y` is the coping's height, the floor is found under it.
const LIPS = {
  deck: {x: 122.26, z: 65.93, inward: [.62, .78], back: 4, y: 9},
  drop: {x: 186.54, z: -13.11, inward: [-.83, -.55], back: 4, y: 9.04},
};
// The Beach dock corner quarter's fall line, from the plaza.
const QUARTER = {foot: [125.40049, 7, 18.22496], heading: [.553302, 0, .832981]};
// The Beach's short spine ramp, from the spiral bowl: a straight coping 9.87 m
// long and 4 m over the floor, from this end to (150.76, -33.65). `along` runs
// up the coping from that end and `inward` down the fall line. (The dock
// corner above is curved: an approach turned about its foot still meets it
// square, so an air that drifts needs a straight wall.)
const RAMP = {x: 142.86, z: -39.57, along: [.8, .6], inward: [-.6, .8], length: 9.87};

/** A page helper: BoneMan stepped at the park's fixed step with its camera,
 * placed on the board rolling at a given pace. */
function installRig() {
  if (window.__rig) return;
  const {native: n, host, controls} = shopifyBoneMan, p = n.player, R = n.diagnostics.riderScale, K = 1 / R;
  const draw = sim.boneManCamera, level = n.level, V = p.pos.constructor;
  const input = Object.assign(Object.create(controls.input), {moveX: 0, moveY: 0, jumpHeld: false, jumpPressed: false, jumpReleased: false,
    grabHeld: false, grabPressed: false, grindHeld: false, grindPressed: false, transferPressed: false, transferHeld: false, lookX: 0, lookY: 0});
  const tick = () => {
    n.step(input); n.frame(input, 0); window.__presentShopifyCamera(draw, host.fixedStep);
    input.jumpPressed = input.jumpReleased = input.grabPressed = input.grindPressed = input.transferPressed = false;
  };
  const ride = (foot, heading, pace) => {
    const at = new V(foot[0] * K, foot[1] * K, foot[2] * K), h = new V(heading[0], 0, heading[2] ?? heading[1]).normalize();
    sim.teleported({x: foot[0], y: foot[1] + host.bodyOffset, z: foot[2], yawDeg: Math.atan2(-h.x, -h.z) * 180 / Math.PI});
    n.frame(input, 0); window.__presentShopifyCamera(draw, host.fixedStep);
    Object.assign(input, {moveX: 0, moveY: 0, grabHeld: false, grindHeld: false}); for (let i = 0; i < 20; i++) tick();
    p.respawn(level, true, true, {position: at, heading: h}); p.pos.copy(at); p.axisF.copy(h); p.axisL.set(h.z, 0, -h.x);
    p.freeSkate = true; p.grounded = true; p.state = 'ride'; p.speed = pace * K;
    p.groundHit = p.queryGround(level, 0, 0, at.y + 1.3 * K); if (p.groundHit) { p.pos.y = p.groundHit.y; p.rideNormal.copy(p.groundHit.normal); }
    p.prevPos.copy(p.pos); p.resetRenderInterpolation(); p.skateMountT = -1; p.sidePose = p.deckPose = p.skatePose = 1; tick();
  };
  window.__rig = {n, p, R, K, input, tick, ride, level, host};
}

/** The Side Pipe Lab's move over a lip, in Shopify's parks. A fresh Cross
 * press and release in a vert hang with the stick over the lip (as it lies on
 * the screen, or straight up) flies BoneMan across a spine onto the far wall,
 * at the plaza pool and at the spiral bowl, early or late in the air; with no
 * spine behind the lip it flies him out onto a deck at the coping's height, or
 * onto ground 10.7 m below. He travels there: no step moves him more than a
 * fifth of a metre. His heading comes round smoothly to the way he lands
 * riding, down the far wall or out over the lip, and he lands so, his stance
 * kept. Without the combo nothing crosses: an air left alone and a release
 * with the stick at rest come back down the wall they left.
 * He is drawn across the way Shopify's skater makes his: crouched from the
 * lip, folded small in a grab that is only drawn (the next of his four that
 * fold up, never a trick taken), let go for the wall. A transfer with the
 * flight for it sometimes goes over forwards as well (of those, the session's
 * first does, then its fifth and its eighth: one of every three): the drawn
 * body makes a whole turn more than the lie the simulation and the camera
 * keep, about his hips, in that grab, and is round before he lands. It is the
 * transfer drawn another way: no grab is taken, no trick is called, and it
 * scores the transfer's 250 and no more. One with too little flight never
 * goes over, and is not counted towards the next that will. */
export async function checkShopifySpineTransfer(page) {
  await page.evaluate(installShopifyCameraFixture);
  await page.evaluate(installRig);
  const runs = await page.evaluate(([spines, lips]) => {
    const {n, p, R, input, tick, ride} = window.__rig;
    const run = (S, how, when, pace = 16, number = 2, chance = 2) => {
      const l = Math.hypot(S.inward[0], S.inward[1]), ix = S.inward[0] / l, iz = S.inward[1] / l;
      const side = () => (p.pos.x * R - S.x) * ix + (p.pos.z * R - S.z) * iz;
      ride([S.x + ix * S.back, S.y ?? 7, S.z + iz * S.back], [-ix, 0, -iz], pace);
      // Which transfer of the session this one is (what varies between transfers is fixed by their number),
      // and which of those with the flight to go over forwards (which of them do is fixed by that).
      p.spinePoseVariant = number - 1; p.spineFlipChances = chance - 1;
      const lie = new p.pos.constructor(), lieWas = new p.pos.constructor(), body = new p.pos.constructor(), bodyWas = new p.pos.constructor();
      let flips = 0, lieSwept = 0, bodySwept = 0, bodySharpest = 0, flipMost = 0, flipLeft = null, grabbed = 0, tricked = 0, measured = false;
      let drawn = 0, drawnLast = 0, flight = 0, kind = '', knees = 0, kneesLast = 0;
      // A trick's score waits in the running combo until the combo is banked.
      const scored = () => p.points + (p.comboPoints ?? 0), count = n.spine.count, exits = n.spine.exits, points = scored();
      const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
      // His drawn heading against the way he lands riding (down the far wall, or out over the lip), and its
      // turn tick by tick from the tick before the release until ten ticks after he lands.
      let pressed = false, aired = 0, landed = null, most = 0, last = '', stance = null, faced = null, aim = null, yaw = null, after = 0, down = 0;
      const turns = [];
      for (let i = 0; i < 420; i++) {
        const air = p.vertAir && !p.grounded;
        if (air) aired++;
        if (air && aired === 1) stance = p.stance;
        const now = !pressed && how !== 'none' && air && (when === 'lip' ? aired === 3 : when === 'top' ? p.vVel < 1.5 : when === 'late' ? p.vVel < -5 : p.vVel < -2);
        if (now) {
          pressed = true;
          const stick = how === 'up' ? {moveX: 0, moveY: 1} : how === 'rest' ? {moveX: 0, moveY: 0} : (() => {
            // Over the lip, read through the camera the player is looking along.
            const tx = -p.vertNormal.x, tz = -p.vertNormal.z, fl = Math.hypot(p.camDir.x, p.camDir.z), fx = p.camDir.x / fl, fz = p.camDir.z / fl;
            const up = tx * fx + tz * fz, right = tz * fx - tx * fz, m = Math.hypot(up, right);
            return {moveX: right / m, moveY: up / m};
          })();
          Object.assign(input, {jumpPressed: true, jumpReleased: true}, stick);
        } else Object.assign(input, {moveX: 0, moveY: 0});
        const before = p.pos.clone();
        tick();
        if (pressed && !landed) most = Math.max(most, Math.hypot(p.pos.x - before.x, p.pos.z - before.z) * R);
        // What is drawn, from the release to the landing: the lie the rig is laid on, and the body on it.
        p.group.updateMatrixWorld(true);
        lie.set(0, 1, 0).applyQuaternion(p.group.quaternion); body.setFromMatrixColumn(p.bodyGroup.matrixWorld, 1).normalize();
        if (pressed && !landed && !p.grounded) {
          if (measured) {
            const turn = body.angleTo(bodyWas);
            lieSwept += lie.angleTo(lieWas); bodySwept += turn; bodySharpest = Math.max(bodySharpest, turn);
          }
          measured = true;
          flips = Math.max(flips, p.spinePoseFlips); flipMost = Math.max(flipMost, p.spineFlipAngle);
          // (a grab taken as a trick is one thing; the grab a transfer is drawn in is another)
          grabbed = Math.max(grabbed, p.grabPhase !== 'none' || p.grabbing ? 1 : 0); tricked = Math.max(tricked, p.flipT, p.specialFlip ? 1 : 0);
          const d = p.spineTransferDiagnostics;
          if (d.duration > 0) { drawn = Math.max(drawn, d.grabDrawn); drawnLast = d.grabDrawn; flight = Math.max(flight, d.flight); kind = p.spinePoseGrab;
            kneesLast = p.boardG.userData.vertMotion?.kneeFlex ?? 0; knees = Math.max(knees, kneesLast); }
          flipLeft = p.spineFlipAngle % (2 * Math.PI);
        }
        lieWas.copy(lie); bodyWas.copy(body);
        if (n.spine.last) last = n.spine.last;
        const h = n.spine.heading;
        if (pressed && h) aim = Math.atan2(h.x, h.z) - Math.PI;
        if (pressed && after < 10 && yaw !== null) turns.push(wrap(p.visualYaw - yaw));
        yaw = p.visualYaw;
        if (landed) after++;
        if (pressed && aired && !landed && !p.grounded && aim !== null) faced = +Math.abs(wrap(p.visualYaw - aim)).toFixed(2);
        if (aired && p.grounded && !landed) {
          landed = {side: +side().toFixed(2), bail: p.isBailing, ny: +(p.groundHit?.normal.y ?? 1).toFixed(2), stance: p.stance};
          // (the step he lands in is the engine's, which folds a spin into his heading there: it counts toward the settle)
          down = turns.length - 1;
        }
        if (landed && after >= 10) break;
      }
      // Ten ticks after landing: his drawn heading against the way he rides.
      const way = Math.sign(p.speed) || 1, settled = +Math.abs(wrap(p.visualYaw - (Math.atan2(p.axisF.x * way, p.axisF.z * way) - Math.PI))).toFixed(2);
      for (let i = 0; i < 20; i++) tick();
      // (the release can turn him the other way from the half turn he was making: the way round after it, to
      // the landing, is the turn's own and must not go back and forth; after the landing he settles onto the
      // way the board rides, a little)
      const back = turns.slice(1, down), settle = turns.slice(down).reduce((a, t) => a + Math.abs(t), 0);
      return {transfers: n.spine.count - count, exits: n.spine.exits - exits, points: scored() - points, last, most: +most.toFixed(3), settled,
        landed, landErrorDeg: +(n.spine.lastLandingError * 180 / Math.PI).toFixed(1), stanceKept: landed ? landed.stance === stance : null, offBeforeLanding: faced,
        wobble: +(back.reduce((a, t) => a + Math.abs(t), 0) - Math.abs(back.reduce((a, t) => a + t, 0))).toFixed(2),
        sharpest: +Math.max(0, ...turns.map(Math.abs)).toFixed(2), settle: +settle.toFixed(2), out: +side().toFixed(2), bail: p.isBailing, board: n.boarding,
        // (degrees: the whole turn the flip adds, how far the lie and the body went, the body's most in one tick, and what of the flip was left at the landing)
        flips, flipMost: +(flipMost * 180 / Math.PI).toFixed(0), lieSwept: +(lieSwept * 180 / Math.PI).toFixed(0), bodySwept: +(bodySwept * 180 / Math.PI).toFixed(0),
        bodySharpest: +(bodySharpest * 180 / Math.PI).toFixed(1), flipLeft: flipLeft === null ? null : +(Math.min(flipLeft, 2 * Math.PI - flipLeft) * 180 / Math.PI).toFixed(1),
        grabbed: +grabbed.toFixed(2), tricked: +tricked.toFixed(2), chances: p.spineFlipChances,
        // (the transfer as drawn: seconds it was given to the wall, the grab he was drawn in and its most and last weight, his knees at their most folded and at the wall)
        flight: +flight.toFixed(2), kind, drawn: +drawn.toFixed(2), drawnLast: +drawnLast.toFixed(2), knees: +knees.toFixed(2), kneesLast: +kneesLast.toFixed(2)};
    };
    const {long, short} = spines;
    return {
      stay: run(long, 'none', 'never'), rest: run(long, 'rest', 'top'),
      topScreen: run(long, 'screen', 'top'), lipUp: run(long, 'up', 'lip'), downScreen: run(long, 'screen', 'down'), big: run(long, 'screen', 'top', 19),
      shortTop: run(short, 'screen', 'top'), shortUp: run(short, 'up', 'lip'), lateShort: run(short, 'screen', 'late'),
      deck: run(lips.deck, 'screen', 'top'), drop: run(lips.drop, 'screen', 'top'), lateDeck: run(lips.deck, 'screen', 'late'),
      // Of the transfers with the flight for it, the session's first goes over forwards, then its fifth and its eighth.
      flipShort: run(short, 'up', 'lip', 16, 1, 1), flipLong: run(long, 'up', 'lip', 16, 5, 5), flipBig: run(long, 'screen', 'top', 19, 8, 8),
      plainShort: run(short, 'up', 'lip', 16, 3, 3), flipNoRoom: run(long, 'screen', 'down', 16, 1, 1),
    };
  }, [SPINES, LIPS]);
  const text = JSON.stringify(runs);
  for (const name of ['stay', 'rest']) {
    const run = runs[name];
    assert.ok(run.transfers === 0 && run.exits === 0 && run.landed && run.landed.side > 0 && !run.bail,
      `${name}: without the combo he comes back down the wall he left: ${text}`);
  }
  const over = ['flipShort', 'flipLong', 'flipBig'], level = ['topScreen', 'lipUp', 'downScreen', 'big', 'shortTop', 'shortUp', 'lateShort', 'plainShort', 'flipNoRoom'];
  for (const name of [...level, ...over]) {
    const run = runs[name];
    assert.ok(run.transfers === 1 && run.points >= 250, `${name}: the combo takes him over the spine and scores it: ${text}`);
    assert.ok(run.landed && run.landed.side < -.5 && run.out < -1 && !run.landed.bail && !run.bail && run.board,
      `${name}: he lands past the far coping and rides away into the far bowl on his board: ${text}`);
    assert.ok(run.most < .2, `${name}: he flies across, no step a teleport: ${text}`);
    assert.ok(run.stanceKept && run.offBeforeLanding < (name.startsWith('late') ? .3 : .15) && run.settled < .1,
      `${name}: he comes down facing down the far wall, his stance kept, and rides on facing the way he goes: ${text}`);
    assert.ok(run.wobble < .1 && run.sharpest < .5 && run.settle < .3, `${name}: his heading turns onto it smoothly, one way, with no whip: ${text}`);
    assert.ok(run.grabbed === 0 && run.tricked === 0 && run.points === 250, `${name}: no grab is taken, no trick is called, and it scores the transfer alone: ${text}`);
    // (as Shopify's skater crosses: folded small in a grab that is only drawn, and let go of it, still low over bent knees, for the wall)
    assert.ok(run.drawn > .9 && run.drawnLast < .05 && run.knees > 2 && run.kneesLast > 1.15 && run.kneesLast < 1.5,
      `${name}: he crosses folded small in his ${run.kind} grab, drawn and not taken, and has let it go for the wall with his knees still bent: ${text}`);
  }
  for (const name of level) {
    const run = runs[name];
    assert.ok(run.flips === 0 && run.flipMost === 0 && run.bodySwept < run.lieSwept + 60,
      `${name}: a transfer that does not go over is turned as its lie is and no further (${name === 'flipNoRoom' ? 'with too little flight, one whose turn it would be does not go over' : 'the session\'s second with the flight, or one too short'}): ${text}`);
  }
  assert.ok(runs.flipNoRoom.chances === 0 && runs.flipShort.chances === 1 && runs.plainShort.chances === 3,
    `a transfer with the flight for it takes its turn whether it goes over or not, and one too short uses up none: ${text}`);
  for (const name of over) {
    const run = runs[name];
    assert.ok(run.flips === 1 && run.flipMost === 360 && run.bodySwept > run.lieSwept + 300,
      `${name}: with the flight for it (${run.flight} s) he goes over forwards as well, a whole turn more than the lie he is kept on: ${text}`);
    assert.ok(run.flipLeft < .5 && run.bodySharpest < 45, `${name}: the turn is round before he lands, and is not a snap: ${text}`);
  }
  for (const name of ['deck', 'drop', 'lateDeck']) {
    const run = runs[name];
    assert.ok(run.exits === 1 && run.transfers === 0, `${name}: with no spine behind the lip the combo takes him out over it: ${text}`);
    assert.ok(run.landed && run.landed.side < -.3 && !run.landed.bail && !run.bail && run.board, `${name}: he lands beyond the lip on his board: ${text}`);
    assert.ok(run.stanceKept && run.offBeforeLanding < (name.startsWith('late') ? .3 : .15) && run.settled < .1,
      `${name}: he comes down facing out over the lip, his stance kept, and rides on facing the way he goes: ${text}`);
    assert.ok(run.wobble < .1 && run.sharpest < .5 && run.settle < .3, `${name}: his heading turns onto it smoothly, one way, with no whip: ${text}`);
  }
  return runs;
}

/** Through a vert air BoneMan turns half round, as Shopify's skater does, and
 * comes back down the wall facing down it: nothing relabels the landing, he
 * does not swing round on the wall after it, and he lands clean. A grab
 * released in time keeps the turn; a spin of the player's own hands full
 * rotation and landing judgment straight to Player; an air drifting along
 * the coping turns smoothly along its landing parabola. */
export async function checkShopifyAirTurn(page) {
  await page.evaluate(installShopifyCameraFixture);
  await page.evaluate(installRig);
  const runs = await page.evaluate(([Q, S]) => {
    const {n, p, input, tick, ride} = window.__rig;
    const vert = (hold, skew = 0) => {
      if (skew) {
        // Up the plaza pool wall off its fall line: the air drifts along the coping.
        const l = Math.hypot(S.inward[0], S.inward[1]), ix = S.inward[0] / l, iz = S.inward[1] / l;
        const c = Math.cos(skew * Math.PI / 180), s = Math.sin(skew * Math.PI / 180);
        ride([S.x + ix * S.back, 7, S.z + iz * S.back], [-ix * c - iz * s, 0, -iz * c + ix * s], 16);
      } else {
        const foot = [Q.foot[0] - 4 * Q.heading[0], Q.foot[1], Q.foot[2] - 4 * Q.heading[2]];
        ride(foot, Q.heading, 16);
      }
      const count = n.airTurn.count;
      let aired = 0, launchYaw = null, launchStance = null, last = null, landed = null, after = null, grabbing = 0, spin = 0;
      for (let i = 0; i < 400; i++) {
        const air = p.vertAir && !p.grounded;
        if (air && !aired) { launchYaw = p.visualYaw; launchStance = p.stance; if (hold === 'grab') input.grabPressed = true; }
        if (air) aired++;
        if (aired && !landed) {
          // Release grab ~0.25 s before touchdown (> TUNING.grabRelease) so a properly timed grab lands clean.
          input.grabHeld = hold === 'grab' && aired < 36;
          input.moveX = hold === 'spin' && aired > 10 && aired < 32 || hold === 'lateSpin' && aired > 30 && aired < 46 ? 1 : 0;
        }
        tick();
        if (aired && !p.grounded) { if (p.grabbing) grabbing++; spin = Math.max(spin, Math.abs(p.grabSpinAngle)); }
        if (aired && !p.grounded) last = {yaw: p.visualYaw, turned: n.airTurn.angle, active: n.airTurn.active, stance: p.stance,
          // facing down the wall: the drawn heading for travel into the bowl
          off: Math.abs(Math.atan2(Math.sin(p.visualYaw - Math.atan2(p.vertNormal.x, p.vertNormal.z) + Math.PI), Math.cos(p.visualYaw - Math.atan2(p.vertNormal.x, p.vertNormal.z) + Math.PI)))};
        if (aired && p.grounded && !landed) landed = {yaw: p.visualYaw, stance: p.stance, bail: p.isBailing};
        if (landed) break;
      }
      Object.assign(input, {grabHeld: false, moveX: 0});
      const settled = p.visualYaw;
      for (let i = 0; i < 10; i++) tick();
      after = {drift: Math.abs(Math.atan2(Math.sin(p.visualYaw - settled), Math.cos(p.visualYaw - settled)))};
      for (let i = 0; i < 20; i++) tick();
      return {turns: n.airTurn.count - count, turnedBeforeLanding: +(last?.turned ?? 0).toFixed(2), activeAtLand: Boolean(last?.active),
        offDownWall: last ? +last.off.toFixed(2) : null, stanceKept: landed ? landed.stance === launchStance : null,
        settleAfter: +after.drift.toFixed(3), grabbing, spin: +spin.toFixed(2),
        landed, bail: p.isBailing, board: n.boarding};
    };
    return {plain: vert('none'), grab: vert('grab'), spin: vert('spin'), lateSpin: vert('lateSpin'), drift: vert('none', 15)};
  }, [QUARTER, SPINES.long]);
  const text = JSON.stringify(runs);
  for (const name of ['plain', 'grab']) {
    const run = runs[name];
    assert.ok(run.turns === 1 && run.turnedBeforeLanding > 2 && run.offDownWall < .1, `${name}: he turns round through the air to face down the wall: ${text}`);
    assert.ok(run.landed && !run.landed.bail && !run.bail && run.board && run.stanceKept, `${name}: he lands facing down the wall, nothing relabelled, clean: ${text}`);
    assert.ok(run.settleAfter < .1, `${name}: he does not swing round on the wall after landing: ${text}`);
  }
  assert.ok(runs.plain.grabbing === 0, 'plain vert air triggers zero automatic grabs: ' + text);
  assert.ok(runs.grab.grabbing > 10, 'the grab he asks for is his through the turned air: ' + text);
  assert.ok(runs.spin.turns === 1 && runs.spin.spin > 1 && !runs.spin.activeAtLand && runs.spin.landed && !runs.spin.landed.bail && !runs.spin.bail &&
    runs.spin.settleAfter < .1,
    'a manual spin releases AirTurn and lands cleanly as his own rotation: ' + text);
  assert.ok(runs.lateSpin.turns === 1 && runs.lateSpin.spin > .5 && !runs.lateSpin.activeAtLand && runs.lateSpin.landed && !runs.lateSpin.landed.bail && !runs.lateSpin.bail &&
    runs.lateSpin.settleAfter < .1,
    'a late manual spin released in time hands off cleanly without swinging after landing: ' + text);
  assert.ok(runs.drift.turns === 1 && runs.drift.turnedBeforeLanding > .15 && runs.drift.landed && !runs.drift.bail && runs.drift.settleAfter < .15,
    'an angled carve drifting along the coping still turns smoothly along its landing parabola: ' + text);
  return runs;
}

/** A vert air taken at an angle to the wall drifts along the coping, and he
 * comes back down the wall he left, riding on the way he was drifting. The
 * half turn is his through that air too: it starts from the heading he climbed
 * with, and he lands facing the way he rides away, his stance kept, with the
 * drift he had and no more, and nothing turns him on the wall after it.
 * Approaches from square to 35 degrees off the fall line, either way, at the
 * Beach's short spine ramp at 17 m/s; and the one the fault was measured on,
 * 32 degrees off towards the coping's end and 1.3 m from it, which clips the
 * ramp's end on the way up and goes back the other way with 1.5 m/s of drift.
 * (A park wall is ridden in its own frame, and his heading on one was read
 * from the flat run of his travel. On an 80 degree wall that is a sixth of the
 * fall beside all of the drift. A landing read that way rode away along the
 * coping at three times the drift he landed with; wherever that heading lay
 * more than a quarter turn from the one he took off on he was relabelled as
 * landing fakie, his stance flipped and his heading with it, and swung half
 * round on the wall at 28 degrees a tick to face the way he had been facing.
 * His facing, read the same way, drew him turned to the coping on the climb
 * and coming round again all the way down.)
 * Recorded from the last tick of the air to 20 ticks after the landing: his
 * stance, his heading, and the angle the drawn body's forward axis turns in
 * each tick. That axis is judged while he rides the wall he landed on: where
 * the ramp runs out into the floor the riding pose hands a quarter turn from
 * the body group to the skeleton, up to 23 degrees a tick of this axis after
 * a square landing as well (and before this fix), which is no part of the
 * landing and turns nothing he is drawn with. So the drawn skeleton is
 * recorded beside it, by the line through his shoulders, and judged over all
 * 20 ticks, the run out onto the floor included.
 * The take-off is judged over the first five ticks of an air that drifts. (A
 * square launch's first tick is still the hang's own: seating him off the wall
 * reads as travel and turns him 41 degrees, as it did. The measured approach
 * is still coming round from the ramp's end when it leaves the lip.) */
export async function checkShopifyAngledAir(page) {
  await page.evaluate(installShopifyCameraFixture);
  await page.evaluate(installRig);
  const cases = {measured: {skew: -32, from: 1.3}};
  for (const skew of [0, 5, 10, 15, 20, 25, 30, 35]) for (const side of skew ? [1, -1] : [1])
    // (taken off 3 m from the end the drift carries him away from: the whole ride stays on the ramp)
    cases[(side > 0 ? 'up' : 'down') + skew] = {skew: side * skew, from: side > 0 ? 3 : +(RAMP.length - 3).toFixed(2)};
  const runs = await page.evaluate(([W, cases]) => {
    const {n, p, R, host, tick, ride} = window.__rig;
    const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), deg = r => +(r * 180 / Math.PI).toFixed(1);
    const facing = new p.pos.constructor(), was = new p.pos.constructor();
    // (the drawn skeleton's shoulder joints, and the line through them)
    const shoulders = [p.armL, p.armR], across = new p.pos.constructor(), acrossWas = new p.pos.constructor(), joint = new p.pos.constructor();
    if (!shoulders.every(bone => bone?.isBone)) throw new Error('the rider has no shoulder bones to read');
    const fly = ({skew, from}) => {
      // Up the wall is against `inward`; the approach is that turned by the skew, a positive one carrying him up the coping.
      const c = Math.cos(skew * Math.PI / 180), s = Math.sin(skew * Math.PI / 180);
      const h = [-W.inward[0] * c + W.along[0] * s, -W.inward[1] * c + W.along[1] * s];
      const lip = [W.x + W.along[0] * from, W.z + W.along[1] * from];
      ride([lip[0] - h[0] * 6, 7, lip[1] - h[1] * 6], [h[0], 0, h[1]], 17);
      const count = n.airTurn.count, rows = [];
      let aired = 0, launch = null, landed = -1, measured = false;
      for (let i = 0; i < 420 && (landed < 0 || rows.length < landed + 21); i++) {
        tick();
        const air = p.vertAir && !p.grounded;
        // (the hang's drift, as speed up the coping)
        if (air && landed < 0 && !aired++) launch = {stance: p.stance,
          drift: p.vertLatVel * R * (Math.sign(-p.vertNormal.z * W.along[0] + p.vertNormal.x * W.along[1]) || 1)};
        // The drawn body's forward axis, in the world.
        p.group.updateMatrixWorld(true);
        facing.setFromMatrixColumn(p.bodyGroup.matrixWorld, 2).normalize();
        const turn = measured ? facing.angleTo(was) : 0; was.copy(facing);
        shoulders[0].getWorldPosition(across).sub(shoulders[1].getWorldPosition(joint)).normalize();
        const skeleton = measured ? across.angleTo(acrossWas) : 0; measured = true; acrossWas.copy(across);
        if (!aired) continue;
        if (p.grounded && landed < 0) landed = rows.length;
        rows.push({stance: p.stance, yaw: p.visualYaw, turn, skeleton, grounded: p.grounded, bail: p.isBailing,
          wall: p.grounded && (p.groundHit?.normal.y ?? 1) < .97, at: (p.pos.x * R - W.x) * W.along[0] + (p.pos.z * R - W.z) * W.along[1]});
      }
      if (landed < 1 || rows.length < landed + 21) return {skew, from, aired, landed: false};
      const span = rows.slice(landed - 1, landed + 21), after = span.slice(1), onWall = after.filter(r => r.wall);
      return {skew, from, aired, landed: true, turns: n.airTurn.count - count, drift: +launch.drift.toFixed(2),
        // from the last tick of the air to 20 ticks after the landing
        stance: span.map(r => r.stance), yaw: span.map(r => deg(r.yaw)), turn: after.map(r => deg(r.turn)),
        stanceKept: span.every(r => r.stance === launch.stance),
        // (degrees: his heading's change over the tick that lands him)
        jump: deg(Math.abs(wrap(after[0].yaw - span[0].yaw))),
        // (degrees: the most his drawn body turns in a tick on the wall he landed on, the landing's tick included; and the ticks he rides it for)
        sharpest: Math.max(0, ...onWall.map(r => deg(r.turn))), onWall: onWall.length,
        // (degrees: what the line through his drawn shoulders turns in each of those 20 ticks, and the most of them)
        shoulders: after.map(r => deg(r.skeleton)), skeleton: Math.max(...after.map(r => deg(r.skeleton))),
        // (degrees: the most it turns in a tick over the first five ticks of the air, and in any tick of the air)
        takeoff: Math.max(...rows.slice(0, 5).map(r => deg(r.turn))), air: Math.max(...rows.slice(0, landed).map(r => deg(r.turn))),
        // (park m/s up the coping over his first five ticks down the wall: what he lands carrying of the drift)
        carried: +((after[5].at - after[0].at) / (5 * host.fixedStep)).toFixed(2),
        rode: after.every(r => r.grounded && !r.bail), bail: p.isBailing, board: n.boarding};
    };
    return Object.fromEntries(Object.entries(cases).map(([name, how]) => [name, fly(how)]));
  }, [RAMP, cases]);
  for (const [name, run] of Object.entries(runs)) {
    const text = `${name}: ${JSON.stringify(run)}`;
    assert.ok(run.landed && run.aired > 20 && run.turns === 1 && run.onWall >= 8 && (Math.abs(run.skew) < 10 || Math.abs(run.drift) > .9),
      'reference: a vert air with the half turn in it, drifting along the coping where it is taken at an angle, that comes back down the wall it left: ' + text);
    if (name !== 'measured' && Math.abs(run.drift) > .95)
      assert.ok(run.takeoff < 10, 'the turn starts from the heading he climbed with: nothing turns him as he leaves the lip: ' + text);
    assert.ok(run.stanceKept && run.jump < 5, 'nothing relabels the landing: his stance and his heading are kept across touchdown: ' + text);
    assert.ok(run.sharpest < 10, 'nothing turns him on the wall after it: his drawn body turns less than 10 degrees in any tick: ' + text);
    assert.ok(run.skeleton < 10, 'nor on out onto the floor: his drawn skeleton turns less than 10 degrees in any of the 20 ticks: ' + text);
    assert.ok(Math.abs(run.carried - run.drift) < Math.max(.6, Math.abs(run.drift) * .5),
      'he rides away down the wall with the drift he landed with, not along the coping: ' + text);
    assert.ok(run.rode && run.board && !run.bail, 'he lands clean and rides away: ' + text);
  }
  return runs;
}

/** Through a board air off anything but vert, BoneMan's board lines up with
 * its flight as Shopify's does and turns flush with the ground before his
 * wheels meet it. An ollie's air is all inside Shopify's last 0.6 s, so its
 * board stays flush with the plaza throughout. A long launch up off the plaza
 * pitches nose up as he rises; a long fall onto it noses down as he falls.
 * A vert air that is carried past the end of its coping comes down on the flat
 * beside the ramp, not on the wall it left. Its landing is plotted from the
 * take-off, as Shopify's is, and he is brought level in one eased turn fitted
 * to the flight: begun while he still hangs on the wall's plane, unbroken
 * where the hang lets go of him, and done before his wheels meet the ground.
 * (He used to hold the wall's lie until the hang let go, drop a third of the
 * way in two steps, and run the rest out at an even pace.) */
export async function checkShopifyAirAttitude(page) {
  await page.evaluate(installShopifyCameraFixture);
  await page.evaluate(installRig);
  const runs = await page.evaluate(() => {
    const {n, p, K, input, tick, ride} = window.__rig;
    const yaw = 67.5 * Math.PI / 180, heading = [-Math.sin(yaw), 0, -Math.cos(yaw)], plaza = [125.324, 7.05, 14.6];
    const fly = (how) => {
      ride(plaza, heading, how.pace);
      for (let i = 0; i < 6; i++) tick();
      if (how.ollie) { input.jumpHeld = true; input.jumpPressed = true; tick(); input.jumpHeld = false; input.jumpReleased = true; }
      else {
        // Thrown into a board air: up off the plaza, or from high over it.
        p.pos.y += how.height * K; p.vVel = how.up * K;
        p.state = 'air'; p.grounded = false; p.airFromSkate = true; p.airGrav = 'board'; p.floatAir = false;
        p.prevPos.copy(p.pos).addScaledVector(p.axisF, -p.speed * (1 / 60)); p.resetRenderInterpolation();
      }
      const count = n.airAttitude.count;
      let aired = 0, most = 0, least = 0, last = null, landed = null;
      for (let i = 0; i < 240; i++) {
        tick();
        const air = !p.grounded && p.state === 'air';
        if (air) {
          aired++;
          const vx = p.pos.x - p.prevPos.x, vz = p.pos.z - p.prevPos.z, l = Math.hypot(vx, vz) || 1;
          const up = p.alignNormal.clone().normalize();
          // nose up is the up leaning back against his travel
          const pitch = Math.atan2(-(up.x * vx + up.z * vz) / l, up.y) * 180 / Math.PI;
          if (p.vVel > 0) most = Math.max(most, pitch); else least = Math.min(least, pitch);
          last = {up, pose: p.alignPose};
        }
        if (aired && p.grounded && !landed) {
          const ground = (p.groundHit?.normal ?? p.rideNormal).clone().normalize();
          landed = {error: +(last.up.angleTo(ground) * 180 / Math.PI).toFixed(1), pose: last.pose, bail: p.isBailing};
        }
        if (landed) break;
      }
      for (let i = 0; i < 20; i++) tick();
      return {lined: n.airAttitude.count - count, aired, noseUp: +most.toFixed(1), noseDown: +least.toFixed(1), landed, bail: p.isBailing, board: n.boarding};
    };
    // Up the short spine ramp near one end of its coping, and carried along it past that end.
    const offTheEnd = (from, drift) => {
      const end = {x: 142.86, y: 11, z: -39.57}, along = [-.8, 0, -.6], inward = [-.6, 0, .8], lip = [end.x - along[0] * from, 7, end.z - along[2] * from];
      ride([lip[0] + inward[0] * 6, 7, lip[2] + inward[2] * 6], [-inward[0], 0, -inward[2]], 16);
      const levelled = n.airAttitude.levelled, up = new p.pos.constructor(), tilts = [], yaws = [];
      let aired = 0, landed = null, onWall = 0, released = -1;
      for (let i = 0; i < 300; i++) {
        tick();
        const air = !p.grounded && p.state === 'air';
        if (air) aired++;
        // (the hang's own drift along the coping: what a skewed take-off gives it, more of it)
        if (air && aired === 2) p.vertLatVel = drift * K * (Math.sign(-p.vertNormal.z * along[0] + p.vertNormal.x * along[2]) || 1);
        if (!air && !aired) continue;
        up.set(0, 1, 0).applyQuaternion(p.rootSurfaceAlignment);
        if (air) {
          tilts.push(Math.acos(Math.max(-1, Math.min(1, up.y))) * 180 / Math.PI); yaws.push(p.visualYaw);
          if (p.vertAir) onWall++; else if (released < 0) released = tilts.length - 1;
        }
        if (aired && p.grounded && !landed) {
          const ground = (p.groundHit?.normal ?? p.rideNormal).clone().normalize();
          landed = {error: +(up.angleTo(ground) * 180 / Math.PI).toFixed(1), flat: ground.y > .98 && p.pos.y / K < 7.3, bail: p.isBailing,
            // (degrees: his drawn heading against the way he rides away)
            heading: +Math.abs(Math.atan2(Math.sin(p.visualYaw - Math.atan2(p.axisF.x, p.axisF.z) + Math.PI), Math.cos(p.visualYaw - Math.atan2(p.axisF.x, p.axisF.z) + Math.PI)) * 180 / Math.PI).toFixed(1)};
          break;
        }
      }
      for (let i = 0; i < 20; i++) tick();
      const steps = tilts.slice(1).map((t, i) => tilts[i] - t), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
      const level = tilts.findIndex(t => t < 3);
      // (his heading's turn in each tick of the air, from after the drift was put on him: that one tick is the test's own doing)
      const turns = yaws.slice(4).map((y, i) => Math.abs(wrap(y - yaws[i + 3]))), last = turns.findLastIndex(t => t > .009);
      return {levelled: n.airAttitude.levelled - levelled, aired, onWall, released, landed, bail: p.isBailing, board: n.boarding,
        // (degrees: his lie's tilt at take-off and where the hang let go; its most in one tick, the most it ever went back, and its change over that release)
        from: +Math.max(...tilts).toFixed(1), atRelease: released >= 0 ? +tilts[released].toFixed(1) : null,
        sharpest: +Math.max(0, ...steps).toFixed(1), back: +Math.max(0, ...steps.slice(4).map(s => -s)).toFixed(1),
        overRelease: released > 0 ? +(tilts[released - 1] - tilts[released]).toFixed(1) : null,
        levelBefore: level < 0 ? -1 : tilts.length - level,
        // (radians: the most his heading turned in a tick; and the ticks it was round for before he landed)
        yawSharpest: +Math.max(0, ...turns).toFixed(2), roundBefore: turns.length - 1 - last};
    };
    return {ollie: fly({pace: 9, ollie: true}), launch: fly({pace: 8, height: .3, up: 9}), fall: fly({pace: 8, height: 12.5, up: 0}),
      offTheEnd: offTheEnd(2.5, 7), offTheEndLate: offTheEnd(4, 9)};
  });
  const text = JSON.stringify(runs);
  for (const name of ['offTheEnd', 'offTheEndLate']) {
    const run = runs[name];
    assert.ok(run.landed && run.landed.flat && run.released > 0 && run.onWall > 5 && run.from > 80,
      `${name}: reference: from a hang on the wall he is carried past the end of the coping and comes down on the flat: ${text}`);
    assert.ok(run.levelled === 1 && run.atRelease < run.from - 8,
      `${name}: his landing is plotted from the take-off, and he is already turning level while he hangs on the wall's plane: ${text}`);
    assert.ok(run.sharpest < 7 && run.overRelease < 7 && run.back < 1.5,
      `${name}: it is one eased turn, unbroken where the hang lets go of him (two steps of it at most in a tick), and never goes back: ${text}`);
    assert.ok(run.levelBefore >= 2 && run.landed.error < 4 && !run.landed.bail && !run.bail && run.board,
      `${name}: he is level before his wheels meet the ground, lands flush and rides away: ${text}`);
    assert.ok(run.yawSharpest < .2 && run.roundBefore >= 2 && run.roundBefore <= 12 && run.landed.heading < 3,
      `${name}: and his heading comes round with it in the flight he has left: no hurry where the hang lets go, and round just before he lands: ${text}`);
  }
  assert.ok(runs.launch.lined === 1 && runs.launch.noseUp > 3, 'launched up off the plaza, his board noses up with the flight: ' + text);
  assert.ok(runs.fall.lined === 1 && runs.fall.noseDown < -2, 'falling onto the plaza, his board noses down with the fall: ' + text);
  for (const name of ['ollie', 'launch', 'fall']) {
    const run = runs[name];
    assert.ok(run.lined === 1 && run.landed && run.landed.error < 4 && !run.landed.bail && !run.bail && run.board, `${name}: his wheels meet the ground flush, and he rides away: ${text}`);
  }
  return runs;
}

/** Held spins and grabs never auto-release or stop rotating before touchdown on
 * either street ollies or vert airs: landing off-axis or mid-grab bails honestly,
 * releasing in time lands clean, and on foot BoneMan still lands an 18 m drop. */
export async function checkShopifyLandings(page) {
  await page.evaluate(installShopifyCameraFixture);
  await page.evaluate(installRig);
  const runs = await page.evaluate(Q => {
    const {n, p, K, input, tick, ride} = window.__rig;
    const vert = hold => {
      const foot = [Q.foot[0] - 4 * Q.heading[0], Q.foot[1], Q.foot[2] - 4 * Q.heading[2]];
      ride(foot, Q.heading, 15);
      let aired = 0, landed = null, grabbed = false, spun = 0, zeroSpinTicks = 0;
      for (let i = 0; i < 400; i++) {
        const air = p.vertAir && !p.grounded;
        if (air && !aired) { if (hold.includes('grab')) input.grabPressed = true; }
        if (air) aired++;
        // Keep holding through the landing: nothing may cancel the grab or zero moveX before touchdown.
        if (aired && !landed) { input.grabHeld = hold.includes('grab'); input.moveX = hold.includes('spin') ? 1 : 0; }
        const preSpin = p.grabSpinAngle ?? 0;
        tick();
        grabbed ||= p.grabbing;
        if (aired && !p.grounded && !p.isBailing) {
          const cur = p.grabSpinAngle ?? 0;
          spun = Math.max(spun, Math.abs(cur));
          if (hold.includes('spin') && aired > 1 && Math.abs(cur - preSpin) < .05) zeroSpinTicks++;
        }
        if (aired && (p.grounded || p.isBailing) && !landed) landed = {bail: p.isBailing};
        if (landed) break;
      }
      Object.assign(input, {grabHeld: false, moveX: 0}); for (let i = 0; i < 20; i++) tick();
      return {aired: aired > 0, grabbed, spun: Math.round(spun * 180 / Math.PI), zeroSpinTicks, landed, bail: p.isBailing};
    };
    const ollie = ({charge = 12, spinX = 1, grab = false, releaseAt = 999, extraDrop = 0}) => {
      ride([125.324, 7.05, 14.6], [-Math.sin(67.5 * Math.PI / 180), 0, -Math.cos(67.5 * Math.PI / 180)], 9);
      for (let i = 0; i < charge; i++) {
        input.jumpPressed = i === 0; input.jumpHeld = true; input.jumpReleased = false;
        input.moveX = 0; input.moveY = 1; input.grabHeld = false;
        tick();
      }
      input.jumpPressed = false; input.jumpHeld = false; input.jumpReleased = true;
      input.moveX = spinX; input.moveY = 0;
      if (grab) { input.grabPressed = true; input.grabHeld = true; }
      tick();
      if (extraDrop > 0) { p.pos.y += extraDrop * K; p.prevPos.y = p.pos.y; }
      let aired = 0, landed = null, grabbed = false, spun = 0, zeroSpinTicks = 0;
      for (let t = 1; t <= 160; t++) {
        const holding = t < releaseAt;
        input.jumpPressed = input.jumpHeld = input.jumpReleased = false;
        input.moveX = holding ? spinX : 0; input.moveY = 0;
        input.grabHeld = grab && holding;
        const preSpin = p.grabSpinAngle ?? 0;
        tick();
        grabbed ||= p.grabbing;
        if (!p.grounded && !p.isBailing) {
          aired++;
          const cur = p.grabSpinAngle ?? 0;
          spun = Math.max(spun, Math.abs(cur));
          if (holding && Math.abs(spinX) > .3 && Math.abs(cur - preSpin) < .05) zeroSpinTicks++;
        }
        if (aired > 0 && (p.grounded || p.isBailing)) { landed = {bail: p.isBailing}; break; }
      }
      Object.assign(input, {grabHeld: false, moveX: 0, moveY: 0}); for (let i = 0; i < 20; i++) tick();
      return {aired, grabbed, spun: Math.round(spun * 180 / Math.PI), zeroSpinTicks, landed, bail: p.isBailing};
    };
    const result = {
      ollieSpinRight: ollie({charge: 12, spinX: 1}),
      ollieSpinLeft: ollie({charge: 12, spinX: -1}),
      ollieDropSpin: ollie({charge: 24, spinX: 1, extraDrop: 4}),
      ollieGrabSpin: ollie({charge: 24, spinX: 1, grab: true}),
      ollieCleanSpin: ollie({charge: 24, spinX: 1, releaseAt: 14}),
      vertGrab: vert('grab'),
      vertSpin: vert('spin'),
    };
    // On foot, from 18 m above the plaza.
    sim.teleported({x: 125.324, y: 7.05 + window.__rig.host.bodyOffset, z: 14.6, yawDeg: 67.5}); n.frame(input, 0); for (let i = 0; i < 30; i++) tick();
    p.pos.y += 18 * K; p.prevPos.copy(p.pos); p.grounded = false; p.state = 'air'; p.vVel = 0; p.airGrav = 'foot'; p.airFromSkate = false; p.resetRenderInterpolation();
    let landed = null;
    for (let i = 0; i < 300 && !landed; i++) { tick(); if (p.grounded) landed = {bail: p.isBailing}; }
    for (let i = 0; i < 30; i++) tick();
    result.drop = {landed, bail: p.isBailing};
    return result;
  }, QUARTER);
  const text = JSON.stringify(runs);
  for (const name of ['ollieSpinRight', 'ollieSpinLeft']) {
    const r = runs[name];
    assert.ok(r.aired >= 20 && r.zeroSpinTicks === 0 && r.spun >= 230 && r.landed && r.bail,
      `${name}: holding spin through an off-axis flat ollie keeps rotating to touchdown and bails honestly: ${text}`);
  }
  assert.ok(runs.ollieDropSpin.aired >= 35 && runs.ollieDropSpin.zeroSpinTicks === 0 && runs.ollieDropSpin.spun >= 360 && runs.ollieDropSpin.landed && runs.ollieDropSpin.bail,
    'holding spin through an off-axis drop ollie keeps rotating and bails honestly: ' + text);
  assert.ok(runs.ollieGrabSpin.grabbed && runs.ollieGrabSpin.zeroSpinTicks === 0 && runs.ollieGrabSpin.landed && runs.ollieGrabSpin.bail,
    'holding grab+spin into a flat ollie touchdown keeps both active and bails honestly: ' + text);
  assert.ok(runs.ollieCleanSpin.aired >= 20 && runs.ollieCleanSpin.spun >= 140 && runs.ollieCleanSpin.landed && !runs.ollieCleanSpin.bail,
    'releasing a flat ollie spin in time snaps onto 180 and lands clean: ' + text);
  assert.ok(runs.vertGrab.aired && runs.vertGrab.grabbed && runs.vertGrab.landed && runs.vertGrab.bail,
    'a grab held into a vert landing bails honestly without auto-release: ' + text);
  assert.ok(runs.vertSpin.aired && runs.vertSpin.zeroSpinTicks === 0 && runs.vertSpin.spun >= 180 && runs.vertSpin.landed && runs.vertSpin.bail,
    'a spin held off-axis into a vert landing keeps rotating and bails honestly: ' + text);
  assert.ok(runs.drop.landed && !runs.drop.bail, 'on foot he lands a drop of 18 m: ' + text);
  return runs;
}

/** A grind that runs out of speed up a rail slides back down it, backwards. */
export async function checkShopifyGrindSlideBack(page) {
  await page.evaluate(installShopifyCameraFixture);
  await page.evaluate(installRig);
  const run = await page.evaluate(() => {
    const {n, p, R, input, tick} = window.__rig, host = window.__rig.host;
    // The Beach crane boom, a 33 degree climb, from its foot at 6 m/s.
    const rail = n.level.rails.find(r => /crane_boom/.test(r.object?.name ?? ''));
    if (!rail) return null;
    const L = rail.totalLength, start = rail.pointAt(0), end = rail.pointAt(L), up = end.y > start.y;
    const t0 = up ? L * .1 : L * .9, at = rail.pointAt(t0), dir = rail.tangentAt(t0).clone(); if (!up) dir.negate();
    sim.teleported({x: at.x * R, y: (at.y + .18) * R + host.bodyOffset, z: at.z * R, yawDeg: Math.atan2(-dir.x, -dir.z) * 180 / Math.PI});
    n.frame(input, 0); p.mountBoardFromFoot(); p.pos.copy(at); p.pos.y += .18; p.axisF.copy(dir).setY(0).normalize(); p.speed = 6 / R;
    p.grounded = false; p.state = 'air'; p.airFromSkate = true; p.airGrav = 'board'; p.vVel = -1;
    Object.assign(input, {grindHeld: true, grindPressed: true});
    const count = n.slideBack?.count ?? 0;
    let caught = null, peak = -Infinity, slowest = Infinity, back = null, offY = null;
    for (let i = 0; i < 400; i++) {
      tick(); input.grindHeld = p.state === 'grind';
      if (p.state === 'grind') {
        caught ??= p.grindDir; peak = Math.max(peak, p.pos.y * R); slowest = Math.min(slowest, p.grindVel * R);
        if (p.grindDir !== caught && !back) back = {y: +(p.pos.y * R).toFixed(2)};
      } else if (caught !== null) { offY = +(p.pos.y * R).toFixed(2); break; }
    }
    input.grindHeld = false; for (let i = 0; i < 30; i++) tick();
    return {slides: (n.slideBack?.count ?? 0) - count, back, peak: +peak.toFixed(2), slowest: +slowest.toFixed(2), offY, bail: p.isBailing};
  });
  const text = JSON.stringify(run);
  assert.ok(run, 'the Beach has its crane boom rail');
  assert.ok(run.slides === 1 && run.back && run.slowest < 1.5, 'he stalls on the climb and the grind turns back: ' + text);
  assert.ok(run.offY !== null && run.offY < run.peak - 1 && !run.bail, 'he slides back down and leaves the rail at its foot: ' + text);
  return run;
}

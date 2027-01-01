// Device samples for the walked sections. No contacts, switches or pickups
// are injected. The press and the two lifts are observed in their live phase.
import assert from 'node:assert/strict';

export function walker(r) {
  const { p, l, until, stepFor, steerToward, distanceTo } = r;
  const at = (x, z) => ({ x, z });
  const aim = (x, z, pace = 1) => steerToward(at(x, z), { pace });
  const move = (x, z) => aim(x, z, Math.min(1, distanceTo(at(x, z)) / 1.5));
  function go(x, z, spin = false, stop = true) {
    const dest = at(x, z);
    until(
      () => distanceTo(dest) < 0.32,
      (_, i) => ({
        ...(stop ? move(x, z) : aim(x, z)),
        spinHeld: spin && i % 24 < 9,
      }),
      { label: 'Run to ' + x + ', ' + z, maxFrames: 360 },
    );
    if (stop) until(() => p.grounded && p.walkVelocity.length() < 0.35, {}, { label: 'Stop', maxFrames: 160 });
  }
  function spin(times = 1) {
    for (let k = 0; k < times; k++) {
      stepFor(8, { spinHeld: true });
      stepFor(19);
    }
  }
  function jump(x, z, y, { twice = false, spin = false, hold = 18, moving = false } = {}) {
    r.charge(hold);
    r.releaseJump(aim(x, z));
    let second = false;
    until(
      () => p.grounded,
      () => {
        if (twice && !second && p.vVel < 1.8) second = true;
        return {
          ...move(x, z),
          jumpHeld: second && p.vVel > 0,
          spinHeld: spin && p.vVel < 0 && p.pos.y < y + 1.75,
        };
      },
      { label: 'Landing at ' + x + ', ' + z, maxFrames: 240 },
    );
    if (moving) {
      const deck = l.movers[p.groundHit?.moverId];
      assert(deck && Math.abs(deck.base.x - x) < 0.25, 'Missed the moving platform at ' + x);
    } else assert(Math.abs(p.pos.y - y) < 0.72, 'Landing height at ' + x + ', ' + z + ' was ' + p.pos.y);
  }
  function grind(x, z, stop) {
    r.grindUntil(() => p.state === 'grind', { approachInput: () => aim(x, z), maxFrames: 110 });
    assert(l.isCrateRail(p.grindRail), 'Caught a platform edge');
    const boxes = l.crateRunFor(p.grindRail);
    r.grindUntil(() => p.state !== 'grind', { maxFrames: 440 });
    assert(
      boxes.every((c) => !c.alive),
      'Late catch on a freight line',
    );
    if (stop)
      until(
        () => !p.freeSkate && p.grounded,
        () => {
          // Brake back towards the middle of the road before the next nitro gate.
          const run = p.downhill;
          const steer = run && p.grounded && p.speed > 9 ? -run.u * .6 - run.drift * .34 : 0;
          return { grabHeld: p.grounded, moveX: Math.max(-1, Math.min(1, steer)) };
        },
        { label: 'Brake after grinding', maxFrames: 360 },
      );
  }
  function bounce(x, z, far, chargeFrames = 12) {
    r.charge(chargeFrames);
    r.releaseJump(aim(x, z));
    const before = p.cratesBroken;
    until(
      () => p.grounded,
      () => aim(x, z),
      { label: 'Chain the lids', maxFrames: 260 },
    );
    assert(far() && p.cratesBroken >= before + 3, 'Expected three or more lid bounces and a dry landing');
  }
  function takeLife(x, z) {
    const prize = l.crates.find((c) => c.life && Math.hypot(c.mesh.position.x - x, c.mesh.position.z - z) < 0.1);
    r.charge(24);
    r.releaseJump(aim(x, z));
    until(
      () => !prize.alive,
      () => move(x, z),
      { label: 'Take the top box at ' + x + ', ' + z, maxFrames: 70 },
    );
    assert(p.vVel > 0, 'Expected to bounce away from the explosives');
  }
  function lightTnt(x, z, tx, tz) {
    const tnt = l.crates.find((c) => c.tnt && Math.hypot(c.mesh.position.x - x, c.mesh.position.z - z) < 0.1);
    if (p.grounded) {
      r.charge(12);
      r.releaseJump(aim(x, z));
    }
    until(
      () => tnt.fuse !== undefined,
      () => move(x, z),
      { label: 'Stomp TNT at ' + x + ', ' + z, maxFrames: 62 },
    );
    until(
      () => p.grounded,
      () => move(tx, tz),
      { label: 'Clear the blast', maxFrames: 90 },
    );
  }
  function passPress(x, seconds = 0.84) {
    const c = l.crushers.find((q) => Math.abs(q.x - x) < 0.1);
    until(
      () => {
        const t = (l.time + c.phase) % c.cycle;
        return t > 0.9 * c.cycle || t < 0.38 * c.cycle - seconds;
      },
      {},
      { label: 'Lift of press ' + x, maxFrames: 270 },
    );
  }
  // Hold Jump on contact, release on the way up, then spend the second
  // jump near the apex. The landing is above a normal crouch jump.
  function launch(x, z, tx, tz, y) {
    r.charge(12);
    r.releaseJump(aim(x, z));
    let rising = false,
      second = false;
    until(
      () => p.grounded,
      () => {
        if (p.vVel > 17) rising = true;
        if (rising && p.vVel < 3) second = true;
        return { ...(second ? move(tx, tz) : move(x, z)), jumpHeld: !rising || (second && p.vVel > 0) };
      },
      { label: 'Arrow at ' + x + ', ' + z, maxFrames: 210 },
    );
    assert(Math.abs(p.pos.y - y) < 0.1, 'Missed the arrow landing');
  }
  return { aim, move, go, spin, jump, grind, bounce, passPress, launch, takeLife, lightTnt };
}

function siding(r) {
  const { p, until } = r;
  const { aim, move, go, spin } = walker(r);
  // Use the suspended box to cut the corner across the open half.
  go(-3.2, -65.4);
  r.charge(12);
  r.releaseJump(aim(-3.2, -73.6));
  until(
    () => p.grounded,
    () => move(-3.2, -73.6),
    { label: 'Half cut', maxFrames: 115 },
  );
  go(-3.2, -73.6);
  r.charge(12);
  r.releaseJump(aim(-3.2, -76));
  let hit = false;
  until(
    () => p.grounded,
    () => {
      if (p.vVel > 17) hit = true;
      return {
        ...move(-3.2, -76),
        jumpHeld: !hit,
        spinHeld: hit && (p.pos.y > 8.8 || (p.vVel < 0 && p.pos.y < 5)),
      };
    },
    { label: 'Arrow cache and its three supports', maxFrames: 180 },
  );
  spin();
}

export function kindling(r, collect = false) {
  const { p, l, until } = r;
  const { aim, go, spin, jump, bounce, grind, takeLife, lightTnt } = walker(r);
  if (collect) {
    go(-3.66, -6.48);
    spin(3);
  }
  go(0, -19, false, false);
  if (collect) {
    const porter = l.enemies.find((e) => e.kind === 'carrier');
    until(
      () => !porter.cargo || !porter.alive,
      (_, i) => ({
        ...aim(porter.group.position.x, -26),
        spinHeld: i % 20 < 8,
      }),
      { label: 'Intercept the porter', maxFrames: 165 },
    );
    go(1.4, -31.75, true);
    jump(3.15, -40.1, 3.95, { twice: true });
    takeLife(4.32, -43.6);
    lightTnt(3.168, -43.6, -1.95, -48);
  } else {
    go(0, -28, true, false);
    go(-1.45, -31.85);
    jump(-1.65, -37.5, 2.5);
  }
  go(-2, -52, true, false);
  go(2.8, -56.3);
  const roller = l.stones.find((s) => Math.abs(s.mesh.position.z + 60.4) < 1);
  until(
    () => roller.dir < 0 && roller.mesh.position.x < 1.45 && roller.mesh.position.x > -0.2,
    {},
    { label: 'Cross behind the roller' },
  );
  go(3, -66, false, false);
  if (collect) siding(r);
  else go(3, -74.6, false, false);
  go(0, -81.5, true);
  spin();
  go(0, -84.05);
  if (collect) {
    grind(0, -110, true);
    // Draw the fuse from outside its burst radius, then claim the stripes.
    go(0.68, -111.75);
    const fuse = l.enemies.find((e) => e.kind === 'fuse' && e.homeZ > -200);
    until(() => !fuse.alive, {}, { label: 'Pay window fuse', maxFrames: 115 });
    go(3.8, -113, true);
    spin(3);
  } else bounce(0, -110, () => p.pos.z < -105.1);
  go(-2.1, -114.5, false, false);
  go(-2.1, -122.25, false, false);
  go(-1.1, -127.65);
  jump(0.6, -134.4, 5.55);
  go(0.8, -136, true);
  spin();
  if (collect) {
    go(1.6, -139.8);
    lightTnt(4.85, -139.802, 2, -144.5);
  } else go(2.4, -143, false, false);
  go(2.4, -147.6, false, false);
  go(-0.8, -153.35, true);
  jump(-2.3, -159.3, 7.55);
  go(-1.45, -161.35);
  jump(1.1, -166.45, 8.85);
  if (collect) {
    go(4, -169.3, true);
    spin();
  }
  go(1, -170.2, true);
  jump(-1.8, -176, 9.4);
  go(-1.75, -177.45);
  jump(0, -182.6, 10.5);
  if (collect) {
    go(-3, -190);
    spin(2);
  }
  go(0, -196.45, true);
  spin();
  assert(l.checkpoints[2].active);
}

export function tarn(r, collect = false) {
  const { p, l, until } = r;
  const { go, spin, launch, grind } = walker(r);
  if (collect) {
    go(7, -563.25);
    launch(7, -565.5, 7, -571, 0.08);
    grind(7, -599, true);
    go(3.1, -597.4);
    assert(p.hasCrystal, 'Missed the high wire crystal');
    go(-3, -598.5);
  } else {
    go(-5.5, -566, false, false);
    go(-6.45, -581, false, false);
    go(-3, -598.1);
  }
  go(-3, -602.1);
  const lift = l.movers.find((m) => m.base.x === -3);
  until(
    () => lift.mesh.position.y < -7.75 && lift.lastDelta.y < 0,
    {},
    { label: 'Wait at the foot of the hoist', maxFrames: 570 },
  );
  go(-3, -605);
  until(() => p.pos.y > 5.3, {}, { label: 'Ride the hoist', maxFrames: 330 });
  go(3.46, -606, true);
  spin();
  assert(l.checkpoints[5].active);
}

export function stampMill(r, collect = false) {
  const { p, l, until } = r;
  const { go, spin, jump, passPress, lightTnt, grind, bounce } = walker(r);
  const z = -606;
  if (collect) {
    go(8, -605.85, true);
    spin(2);
  }
  go(10.95, z, true);
  passPress(14.65, 0.98);
  if (collect) {
    go(17.45, z);
    lightTnt(19.849, -607.3, 24.3, z);
    go(24, z);
    until(() => l.crates.some((c) => c.bangUsed), {}, { label: 'Fuse reaches switch', maxFrames: 190 });
    grind(54, z, true);
  } else {
    go(19.9, -604.95, false, false);
    go(22.44, -605.75);
    spin();
    bounce(56, z, () => p.pos.x > 45.55);
  }
  go(57.5, z, true);
  jump(63.55, z, 8.25, { twice: true });
  go(64.35, z);
  passPress(67.55, 0.98);
  go(71.65, z, true);
  jump(76.55, z, 9.25);
  jump(82.75, z, 10.2);
  go(88.55, z, true);
  jump(93.6, z, 12.5);
  go(94.6, z);
  jump(99.12, z, 14.45);
  if (collect) {
    go(100.1, z, true);
    spin();
  }
  go(98, z);
  jump(93.6, z, 16.95);
  go(92.3, z);
  jump(88.7, z, 19);
  go(88.6, -610.3, true);
  spin();
  assert(l.checkpoints[6].active);
}

export function gallery(r, collect = false) {
  const { p, l } = r;
  const { move, go, spin, jump, passPress, takeLife } = walker(r);
  const z = -614;
  go(83.7, z);
  go(80.45, z);
  passPress(75.45, 1.18);
  const line = collect ? -614.6 : -613.6;
  go(71, line, false, false);
  go(68, line, collect, false);
  jump(59.2, z, 19.9, { twice: true, spin: true });
  go(57.35, z, true);
  jump(52, z, 20.5);
  jump(45.4, z, 21.25, { twice: true, moving: true });
  jump(39.1, z, 21.8, { twice: true });
  go(37.4, z, true);
  spin();
  assert(l.checkpoints[7].active);
  if (collect) {
    go(33.7, z, true);
    spin();
  }
  go(31.8, -613.4);
  jump(25.5, -613.1, 22.95);
  if (collect) {
    // Take the diagonal from the landing so the rider clears the Nitro
    // before reaching the upper box. Aim the rebound back at the dry lane.
    takeLife(22.75, -615.3);
    r.until(
      () => p.grounded,
      () => move(21.4, -613.1),
      { label: 'Leave the Nitro behind', maxFrames: 92 },
    );
  }
  go(20.8, -613.1);
  jump(15.5, -613.6, 23.65);
  passPress(11.8, 1.18);
  go(4.95, -613.6);
  jump(-1.6, z, 24.6, { twice: true });
  if (collect) {
    go(-3.9, z, true);
    spin(3);
  }
  go(-12.5, z, true, false);
  go(-24, z, true);
  spin();
  if (collect) {
    go(-26.6, -610.6, true);
    spin(2);
    go(-24, z);
  }
  assert(p.grounded && l.checkpoints[8].active);
}

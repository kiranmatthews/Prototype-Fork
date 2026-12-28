// Tap Spin at a box on the intended path, or on approach to a vulnerable
// animal. Leave jumps, board tricks and avoidance of live charges to the route.
// This is just input selection. Work from the player's last step at 60 Hz.
export function respond(p, level, want, memory) {
  const here = p.pos;
  const step = here.clone().sub(memory.position ?? here);
  memory.position = here.clone();
  if (want.spin !== undefined || p.spinning || p.spinCd > .01 || p.swimming) return want;
  const close = c => c.box.distanceToPoint(here) < 4;
  if (level.crates.some(c => c.alive && !c.pending && (c.nitro || c.tnt) && close(c))) return want;
  const chest = here.clone();
  for (const animal of level.enemies) {
    if (!animal.alive || !animal.spinKill || animal.box.distanceToPoint(here) > 12) continue;
    for (let t = 0; t <= 10; t += 2) {
      chest.copy(here).addScaledVector(step, t);
      chest.y += .82;
      if (animal.box.distanceToPoint(chest) < 1.1) return { ...want, spin: true };
    }
  }
  if (!p.grounded || p.freeSkate || want.jump) return want;
  const dx = want.x ?? 0, dz = -(want.y ?? 0);
  const inLine = ({ mesh }) => {
    const offset = mesh.position.clone().sub(here);
    const ahead = offset.x * dx + offset.z * dz;
    return ahead > 0 && ahead < 2.65 && Math.abs(offset.y) < 1.45 &&
      Math.abs(offset.x * dz - offset.z * dx) < 1.05;
  };
  if (level.checkpoints.some(c => !c.active && inLine(c)) ||
    level.crates.some(c => c.alive && !c.metal && !c.metalBounce && !c.bangUsed && !c.pending && close(c) && inLine(c))) {
    return { ...want, spin: true };
  }
  return want;
}

// Inputs for Sunset Safari. The same directions and buttons are used in the game and the headless check.
// There are no changes to the player, the level clock or the camera in this file.
export function* ride(p, level, options = {}) {
  const { all = false, from = 1, to = Infinity, high = all, early = .65, delay = 0 } = options;
  let name, x, z, side;
  const at = () => side ? p.pos.x - x : z - p.pos.z;
  const across = () => side ? p.pos.z - z : p.pos.x - x;
  function reach(startX, startZ, east = false) { x = startX; z = startZ; side = east; }
  const follow = (u, distance = 2.2) => {
    if (side) return { x: 1 };
    const dx = u - across(), len = Math.hypot(dx, distance);
    return { x: dx / len, y: distance / len };
  };
  const where = s => Math.round(s * 100) / 100;
  function* until(test, input, max = 350, what = 'target') {
    for (let i = 0; i < max; i++) {
      if (test(i)) return;
      yield typeof input === 'function' ? input(i) : input;
    }
    throw Error(name + ': missed ' + what + ' at ' + [at(), p.pos.y, across()].map(where).join(' / '));
  }
  function* run(s, u = 0, flags, distance) {
    yield* until(() => at() >= s, () => ({ ...follow(u, distance), ...flags }), 600, s);
  }
  function* jump(edge, u = 0, flags = {}, hold = 3) {
    yield* run(edge - early - hold * .15, u, flags);
    for (let i = 0; i < hold; i++) yield { ...follow(u), ...flags, jump: true };
    yield { ...follow(u), ...flags };
  }
  function* bounce(u = 0, flags = {}, distance) {
    const id = p.trampolineLaunchId;
    yield* until(() => p.trampolineLaunchId !== id, () => ({ ...follow(u, distance), ...flags }), 300, 'spring');
  }
  function* section(n, title, fn) {
    if (from > n || to < n) return;
    name = title;
    options.mark?.(n, title);
    yield* fn();
  }
  if (delay) for (let i = 0; i < delay; i++) yield {};
  reach(0, 0);
  yield* section(1, 'The watering hole', function*() {
    if (all) {
      yield* jump(13);
      yield* jump(24, -1.85);
      yield* run(33, -2.8);
      yield* jump(35, -2.5);
      yield* run(47);
      yield* run(55, 5.9);
      yield* jump(58, 5.9, {}, 9);
      yield* run(74, 5.9);
      yield* jump(74.5, 5.9);
    } else {
      yield* run(12);
      yield* run(25, 6.5);
      yield* run(35, 2.8);
      yield* run(56);
      yield* run(66, -2.2);
      yield* jump(68, -2, { spin: true }, 7);
      yield* run(75, -1);
    }
    yield* run(91, 1.2);
    yield* run(94);
  });
  yield* section(2, 'Flood marks', function*() {
    // Jump before the growing disk reaches the near side, then land
    // during the recovery. The centre stays live until the wave ends.
    yield* jump(107.4);
    yield* run(131);
    yield* bounce();
    yield* run(142);
    yield* run(153.3, 5.5);
    yield* run(166, 3.9);
    yield* jump(176, 3.15);
    yield* run(185, -.2);
    yield* run(195);
  });
  yield* section(3, 'Split millrace', function*() {
    yield* run(207);
    if (high) {
      yield* until(() => !p.grounded, { y: 1 });
      yield* bounce(0, { jump: true });
      yield* run(225, -5.35);
      yield* jump(229, -5.2);
      yield* run(235, -4.6);
      yield* jump(237.8, -4.15);
      yield* run(247, -3.75);
    } else {
      yield* bounce();
      yield* run(226, 3);
      yield* bounce(4.7);
      yield* run(244, 2.7);
    }
    yield* run(253, -2.2);
    yield* run(258, -2.2);
    yield* run(290);
    yield* until(() => p.pos.z < -295.4, follow(0));
    yield* until(() => p.pos.x > 12, { x: 1 });
  });
  reach(0, -296, true);
  const surface = nm => {
    const m = level.movers.find(m => m.mesh.name === nm);
    if (!m) throw Error('Missing mover ' + nm);
    return m;
  };
  function* lift(nm, edge, low, high, near, far, detour = false) {
    const m = surface(nm);
    const top = () => m.mesh.position.y - m.base.y + (low + high) / 2;
    yield* run(edge - 2);
    yield* until(() => top() < low + 1.1 && m.lastDelta.y < 0, {}, 460, 'boarding ' + nm);
    yield* jump(edge);
    yield* run(near + 1.8);
    if (detour) {
      yield* until(() => p.pos.y > 22.35, {}, 300, 'shelf');
      for (let i = 0; i < 4; i++) yield { x: -1, jump: true };
      yield* until(() => at() < 234, { x: -1 }, 135, 'nest');
      yield* run(235.65);
      yield* until(() => top() < 23 && m.lastDelta.y < 0, {}, 460, 'return');
      yield* jump(237.8);
    }
    yield* run(far - 1.4);
    yield* until(() => p.grounded && p.pos.y >= high - 1.33, {}, 460, 'crest of ' + nm);
    yield* jump(far);
  }
  yield* section(4, 'White Falls', function*() {
    const boat = surface('First ferry');
    yield* run(38.7);
    yield* until(() => boat.mesh.position.x < 53.8 && boat.lastDelta.x < 0, {}, 390, 'first ferry');
    yield* jump(44);
    yield* until(() => at() >= boat.mesh.position.x + 4.2, { x: 1 }, 210, 'bow');
    yield* until(() => boat.mesh.position.x > 66.2, {}, 300, 'far dock');
    yield* jump(boat.mesh.position.x + 6.3);
    yield* lift('The first blowhole', 99, .2, 4.5, 101.5, 109.3);
    yield* run(131);
  });
  yield* section(5, 'The drinking line', function*() {
    yield* jump(142.95);
    yield* jump(152, 0, { spin: false });
    yield* run(156.7, 0, { spin: false });
    yield* run(159, 0, { spin: true });
    yield* lift('Kingfisher vent', 164, 3.8, 10.2, 166.6, 175.6);
    yield* run(192);
    yield* bounce();
    yield* run(222);
  });
  yield* section(6, 'The great blowhole', function*() {
    yield* lift('Blowhole · main vent', 238, 10.6, 34, 240.4, 252.2, all);
    yield* run(264);
  });
  yield* section(7, 'Sun crown', function*() {
    yield* run(280);
    if (high) {
      yield* until(() => !p.grounded, { x: 1 });
      yield* bounce(0, { jump: true });
      yield* jump(296);
      yield* jump(302.8);
      yield* jump(309.6);
    } else {
      yield* run(305);
      yield* jump(307.7, 0, { spin: false });
    }
    yield* run(330);
  });
  yield* section(8, 'Behind the veil', function*() {
    if (all) yield* jump(349);
    yield* run(393.6);
    yield* until(() => p.pos.z < -316, { y: 1 });
  });
  reach(394, -316);
  yield* section(9, 'The migration', function*() {
    yield* run(42);
    if (all) {
      yield* jump(54.38);
      yield* run(72);
      yield* jump(78.38);
      yield* run(95);
    } else {
      yield* run(48, -7.2, {}, 3.3);
      yield* run(87, -11);
      yield* run(96, -4);
    }
    yield* run(105);
  });
  yield* section(10, 'Water under the wheels', function*() {
    yield* run(115);
    if (all) {
      yield* run(131, -5, {}, 8);
      yield* jump(134, -5, {}, 8);
      yield* run(149, -5);
    } else {
      yield* run(145, .55, {}, 8);
      yield* jump(147, 1, { spin: true }, 5);
    }
    yield* run(157, 0, {}, 8);
    yield* run(188, 0, {}, 8);
    yield* run(199, 0, { jump: true });
    yield* run(224);
    if (p.paddleboarding) yield { y: 1, grab: true };
    yield* run(248);
    yield* until(() => !p.freeSkate, { grab: true }, 120, 'step off');
    yield* run(253);
  });
  yield* section(11, 'The river falls away', function*() {
    yield* run(270);
    yield* run(284, -2);
    yield* jump(285.6, -2);
    yield* run(303, -3);
    yield* jump(307, -1.9);
    yield* run(323, .6);
    yield* jump(324, .6);
    yield* run(339);
  });
  yield* section(12, 'The dry fork', function*() {
    yield* run(352);
    const line = all ? -5.55 : 5.55;
    yield* run(382, line, {}, 4);
    yield* jump(385, line);
    yield* run(390, Math.sign(line) * 3.55);
    yield* run(433);
    yield* jump(435.4);
    yield* run(446);
    if (options.bonus) {
      yield* run(450, -2.4);
      yield* jump(455.8, -7.7);
      yield* run(459.25, -7.7);
      // Breathe on the pad or on the return landing.
      for (let i = 0; i < 15; i++) yield {};
    }
    yield* run(460);
    yield* run(470.8);
    yield* until(() => p.pos.x > 406, { x: 1 });
  });
  reach(394, -787, true);
  yield* section(13, 'Willowmill', function*() {
    yield* run(41.2);
    const paddles = level.movers.filter(m => Math.abs(m.base.x - 448) < .1);
    yield* until(() => paddles.some(m => m.mesh.position.x < 442.8 &&
      m.mesh.position.y > 6.25 && m.mesh.position.y < 7.4), {}, 175, 'paddle');
    yield* jump(44);
    yield* run(48.2);
    yield* until(() => p.grounded, {}, 110, 'land on wheel');
    yield* until(() => at() >= 55, {}, 300, 'ride up');
    yield* jump(58.6);
    yield* run(83);
    yield* bounce();
    yield* bounce();
    yield* run(118);
  });
  yield* section(14, 'Break the dam', function*() {
    yield* run(128);
    yield* jump(131, 0, { spin: false });
    yield* run(151, 0, { spin: false });
    yield* bounce();
    yield* run(162.7);
    yield* run(164.3, 0, { spin: true });
    for (const edge of [184, 192.3, 200.5, 208.7]) yield* jump(edge);
    yield* run(216);
  });
  yield* section(15, 'The log drive', function*() {
    yield* jump(248.7, 0, {}, 8);
    yield* run(287);
  });
  yield* section(16, 'The flood tide', function*() {
    const jet = surface('The great surge');
    yield* run(300);
    yield* until(() => jet.mesh.position.y - jet.base.y < -12.75 && jet.lastDelta.y < 0, {}, 390, 'tide');
    yield* jump(302);
    yield* until(() => p.pos.x > jet.mesh.position.x + 4.35, { x: 1 }, 200, 'bow of the surge');
    yield* until(() => p.pos.y >= 63.6 && p.grounded, {}, 365, 'surge');
    yield* jump(jet.mesh.position.x - 394 + 5.7);
    yield* run(349.85);
    yield* until(() => p.pos.z < -795, { y: 1 });
  });
  reach(744, -787);
  const fan = (u, flags, distance = 5) => bounce(u, flags, distance);
  yield* section(17, 'The fan', function*() {
    yield* fan(0);
    yield* fan(-6.7);
    yield* run(64, -.6, {}, 5);
    yield* fan(3.2);
    yield* run(97.8, 2.45, {}, 4);
    yield* jump(101, .35);
    yield* run(106.35, .2);
    yield* jump(108.8, -1.9);
    yield* run(114, -3.35);
    yield* jump(117.15, -3.35);
    yield* run(125, -3.1);
    yield* run(130);
  });
  yield* section(18, 'Birds of a feather', function*() {
    yield* run(142);
    if (high) {
      yield* until(() => !p.grounded, { y: 1 });
      yield* fan(0, { jump: true });
      yield* run(164, -7.2, {}, 5);
      yield* jump(168.5, -6.8);
      yield* fan(-6.2);
    } else {
      yield* fan(0);
      yield* fan(6.3);
      yield* fan(5.25);
    }
    yield* fan(-1.6);
    yield* run(209, 0, {}, 5);
    yield* run(227, 0);
  });
  yield* section(19, 'Racing the flock', function*() {
    yield* fan(0);
    yield* fan(6);
    yield* fan(9.8);
    yield* fan(5);
    yield* run(325, 3.45, {}, 5);
    yield* jump(329, 1);
    yield* run(335, .9);
    yield* jump(337.6, -1.45);
    yield* jump(346.1, -2);
    yield* run(356, -1.9);
    yield* run(360, 0);
  });
  yield* section(20, 'Through the sun', function*() {
    yield* fan(0);
    yield* fan(-7.3, {}, 6);
    yield* fan(1.9, {}, 7);
    yield* run(440, 0, {}, 6);
    yield* run(508);
    yield* run(519);
  });
}

// Willowmill Cache has two short crossings and a suspended life on the second.
export function* willowmill(p) {
  function* walk(x) {
    for (let f = 0; p.pos.x < x; f++) {
      if (f >= 300) throw Error('Stopped in Willowmill Cache before x=' + x);
      yield { x: 1 };
    }
  }
  yield* walk(.5);
  for (let i = 0; i < 3; i++) yield { x: 1, jump: true };
  yield* walk(17.3);
  for (let i = 0; i < 12; i++) yield { x: 1, jump: true };
  yield* walk(51);
}

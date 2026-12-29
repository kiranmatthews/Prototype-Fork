const towers = [
  [139, 4.3],
  [276, 12.4],
  [1630, 11.5],
  [1835, 20.2],
];
const lips = [
  46, 83, 176, 215, 368, 464, 488, 624, 724, 880, 1073, 1163, 1268, 1564, 1673, 1715, 1761, 1934, 2051, 2076, 2245,
  2310, 2496, 2538, 2632, 2724, 2817, 2900,
];
const spinAt = [19, 316, 606, 785, 993, 1225, 1343, 1354, 1531, 1786, 2210, 2411, 2600, 2873, 2964];
const clamp = (v, limit) => Math.max(-limit, Math.min(limit, v));
function target(s, prizes) {
  if (prizes) {
    if (s >= 566 && s < 648) return -4.65;
    // Level the board before popping onto the TNT. Continuing to carve
    // right here carries that drift through the rebound and past the
    // stack on the left bank after the next jump.
    if (s >= 663 && s < 711) return s < 686 ? 4 : 3.58;
    if (s >= 741 && s < 765) return -2.4;
    if (s >= 916 && s < 1030) return 2.55;
    if (s >= 1312 && s < 1370) return -2.6;
    if (s >= 2168 && s < 2271) return 4.5;
    // Bank the checkpoint in the middle, then take the kicker a little
    // right of centre to clear the fender and hit its stack.
    if (s >= 2295 && s < 2319) return 0.5;
    if (s >= 2358 && s < 2443) return -2.8;
    if (s >= 2471 && s < 2578) return -3.15;
    if (s >= 2578 && s < 2671) return -4.25;
    if (s >= 2766 && s < 2800) return -2.3;
    if (s >= 2800 && s < 2832) return 2.3;
    if (s >= 2832 && s < 2861) return -2.3;
    if (s >= 2886 && s < 2942) return 3.3;
    if (s >= 2942 && s < 2970) return -1.72;
  }
  if (s >= 570 && s < 644) return 2.5;
  if (s >= 663 && s < 710) return -4;
  if (s >= 800 && s < 849) return 3.3;
  if (s >= 1105 && s < 1153) return 3.35;
  if (s >= 1153 && s < 1220) return -3.35;
  if (s >= 1220 && s < 1268) return 3.35;
  if (s >= 2177 && s < 2262) return -2;
  if (s >= 2319 && s < 2352) return 4;
  if (s >= 2490 && s < 2544) return 1.6;
  if (s >= 2575 && s < 2660) return 1.4;
  return 0;
}

// Keyboard throughout the two promenades. On the road, give the stick a
// small correction for the lateral momentum already on the board.
export function pilot({
  lead = 1.65,
  plant = 0.085,
  delta = 0,
  keys = false,
  skip = -1,
  all = false,
  prizes = all,
  crawl = all,
  slide = false,
  offset = 0,
  bonus = false,
  hop = 1414,
  clock = false,
  late = 0,
  popFrame = 4,
  windup = 17,
  miss = 0,
  charged = false,
  turn = 0,
  diagonal = false,
} = {}) {
  let reset = 0,
    onTower = 0,
    faces = 0,
    pressing = 0,
    onRail = 0,
    till = 0,
    tapped = false,
    opened = 0,
    timer = 0,
    hang = 0,
    leave = 0,
    contact = 0;
  function collect(p, distance) {
    // Try each doorway with just one edge, letting go of Crouch
    // before the slide finishes. A low spin takes any remaining crates.
    const tap = slide && distance < 1 && !tapped;
    tapped ||= tap;
    return { x: -1, grab: !slide || tap, spin: p.crawling && distance < -1 && timer++ % 30 < 5 };
  }
  return function press(p, level, { s, u, h }) {
    if (clock && !p.ttActive && s < 3) {
      return { x: s > -8 ? -1 : 0, jump: timer++ < 6 || (timer >= 24 && timer < 32) };
    }
    if (crawl) {
      if (!till && s < 2) till = 1;
      if (till === 1) {
        if (p.cratesBroken >= 3) till = 2;
        return collect(p, s + 4);
      }
      if (till === 2 && s < -3) return { x: 1 };
      if (till === 2 && s < 27) return { x: 1, jump: s < 7, spin: s >= 16 && s < 23 };
      for (const k of [46, 1564]) {
        if (s < k - 19 || s > k + 9 || till > k + 2) continue;
        if (till < k) till = k;
        if (till === k) {
          if (p.freeSkate) return { grab: true };
          if (s >= k + 2.35 && p.grounded) {
            till++;
            tapped = false;
            opened = p.cratesBroken;
          }
          return { x: 1 };
        }
        if (till === k + 1) {
          if (p.cratesBroken >= opened + 3) till++;
          return collect(p, s - k);
        }
        if (s < k + 0.85) return { x: 1 };
        till++;
      }
    }
    const side = level.zoneAt(p.pos.x, p.pos.z)?.dir === 'E';
    if (s > 275.5 && s < 303 && (p.pos.y > 10 || s > 276.5)) {
      if (p.state === 'grind') {
        onRail++;
        const lean = p.balance + p.balanceVel * 0.12;
        return { x: onRail < 4 || Math.abs(lean) < 0.05 ? 0 : -Math.sign(lean), grind: true };
      }
      return { x: 1, grind: true };
    }
    if ((s >= 412 && s < 450) || (s > 1938 && (s < 2015 || (s < 2030 && p.state === 'grind')))) {
      const hp = p.hangPipe;
      hang = hp && p.vertAir && p.pos.x > hp.cross ? hang + 1 : 0;
      // Take another pass through the last pipe if the trapeze is
      // travelling away. Pop when the bar is drawing in from the right.
      if (s < 1986) leave = 0;
      if (s > 1986 && hang === popFrame) {
        const bar = level.movingRails.find((m) => m.axisV.x);
        if (skip === 1988 || bar.lastDelta.x < 0 || bar.object.position.x < -bar.amp * 0.955) leave = hang;
      }
      const pop = s < 1986 ? hang >= popFrame && hang < popFrame + 4 : leave && hang >= leave && hang < leave + 4;
      if (p.state === 'grind') {
        onRail++;
        const lean = p.balance + p.balanceVel * 0.12;
        return { x: onRail < 4 || Math.abs(lean) < 0.05 ? 0 : -Math.sign(lean), grind: true };
      }
      onRail = 0;
      return { x: 1, jump: !!pop || (p.grounded && !!p.groundHit?.halfpipe), grind: !!leave };
    }
    const theta = (h * Math.PI) / 180;
    const drift = p.speed * (p.axisF.x * Math.cos(theta) + p.axisF.z * Math.sin(theta));
    let aim = s >= 1418 && s < 1440 ? offset : target(s + 6, prizes);
    if (bonus && s > 1368 && s < 1427) aim = Math.min(11.28, (s - 1368) * 0.33);
    let x = clamp((aim - u - 0.2 * drift) * 0.24, 0.75);
    if (keys) x = Math.abs(x) > 0.13 ? Math.sign(x) : 0;
    const go = side ? { x: 1 } : { y: 1, x: p.grounded ? x : 0 };
    if (turn && ((s >= 510 && s < 510 + turn) || (s >= 2120 && s < 2120 + turn) || (s > 1490 - turn && s < 1490))) {
      go.x = 1;
      go.y = diagonal ? 1 : 0;
    }
    go.spin = spinAt.some((k) => s >= k - 3.4 && s < k + 1.3);
    // The bonus returns on foot. Spin the checkpoint if walking to the last till.
    if (!p.freeSkate && s >= 1516.5 && s < 1521) go.spin = true;
    for (const [right, top] of towers)
      if (s >= right - (right === 1630 ? 36 : 22) && s <= right + 0.65) {
        if (onTower !== right) {
          onTower = right;
          faces = pressing = contact = 0;
        }
        // Deliberately miss a kick, let the board drop and back out under
        // the left face before taking a fresh run at the same wall.
        if (miss && p.wallPlantChain + 1 === miss && !p.grounded && p.wallPlantStickT <= 0) {
          miss = 0;
          reset = 1;
        }
        if (reset === 1) {
          if (!p.grounded) return {};
          reset = 2;
        }
        if (reset === 2) {
          if (s > right - (right === 1630 ? 20 : 12))
            return p.parkBoardStanding && p.axisF.x < -0.95 && p.parkStopLatch ? {} : { x: -1 };
          reset = 3;
        }
        if (reset === 3) {
          if (p.axisF.x < 0.95 || p.speed < 0.1)
            return p.parkBoardStanding && p.axisF.x > 0.95 && p.parkStopLatch ? {} : { x: 1 };
          reset = faces = pressing = contact = 0;
        }
        if (right === 1630 && !p.trampolineAir && !p.wallPlantChain && s < 1627)
          return { x: 1, jump: charged || p.charging };
        if (p.grounded && p.pos.y < top - 0.2) {
          go.jump = right === 1630 ? p.charging : s < right - (right === 1835 ? 1.35 : 0) - 3.85 + delta;
          return go;
        }
        if (p.pos.y >= top - 0.1 && p.wallPlantChain % 2 === 0) return go;
        const next = p.wallPlantChain + 1;
        const aimX = right - (right === 1835 && next <= 4 ? 1.35 : 0);
        const distance = (next % 2 ? aimX - s : s - (aimX - 4.8)) - 0.53;
        const inRange = distance < (late ? 0.06 : Math.max(0.15, Math.abs(p.lastVelX) * plant));
        if (faces < next && p.wallPlantStickT <= 0 && (inRange || contact) && ++contact > late) {
          faces = next;
          pressing = 2;
          contact = 0;
        }
        return { jump: pressing-- > 0 };
      }
    go.jump = s < 46 - lead || lips.some((k) => s >= k - windup && s < k - lead);
    if (charged) {
      // Keep charging on the flats, too. Lift the button for each ollie
      // and start a new push on landing. The pipe and wall routines above
      // are left to the skater's normal contact rules.
      go.jump = (p.grounded || p.charging) && !lips.some((k) => s >= k - lead && s < k + 1);
    }
    if (s >= 450 && s < 464 && !p.grounded && p.speed < 8) go.jump = false;
    if (skip > 0 && s >= skip - 15 && s < skip + 26) go.jump = true;
    if (crawl && s >= 58 && s <= 66.5) {
      go.jump = s >= 60;
      go.spin = s >= 62;
    }
    if (crawl && s >= 1576 && s < 1588) go.jump = s >= 1578;
    if (prizes) {
      go.grind = [
        [923, 1029],
        [1317, 1370],
        [2370, 2395],
        [2399, 2442],
        [2605, 2671],
        [2881, 2940],
      ].some(([a, b]) => s >= a && s < b);
      if (s > 2603 && s < 2640) go.jump = false;
      if (s >= 2874) go.jump = charged && s < 2940;
      if (s >= 2368 && s <= 2401) go.jump = s >= 2381 && s <= 2392;
      if (s >= 960 && s < 966) go.spin = true;
      onRail = p.state === 'grind' ? onRail + 1 : 0;
      if (onRail) {
        const lean = p.balance + p.balanceVel * 0.12;
        go.x = onRail < 4 || Math.abs(lean) < 0.05 ? 0 : -Math.sign(lean);
        go.y = 0;
      }
    }
    if (prizes && s >= 669 && s < 707) go.jump = s < 686.8;
    if (prizes && s >= 305 && s < 332) go.jump = true;
    if (prizes && s >= 1852 && s < 1879) go.jump = true;
    if (bonus && s > 1395 && s < 1427) go.jump = s < hop;
    if (bonus && p.bonusCrates) {
      // Returning from the room drops the board. Remount on the queue,
      // then approach the gem on the right edge of the finish pad.
      if (s < 1517) go.jump = s < 1495;
      if (s > 2967) go.x = clamp(((s > 2983 ? 0.5 : 1.3) - u - 0.2 * drift) * 0.28, 0.8);
    }
    return go;
  };
}

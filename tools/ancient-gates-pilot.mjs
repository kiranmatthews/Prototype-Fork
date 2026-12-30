/**
 * One controller for the source tests and the live browser. It reads the
 * lips and the incoming cues, then sends ordinary controls. No placement,
 * velocity writes, forced breakage or scripted rail snaps.
 */
export function* runAncientGates(r, options = {}) {
  const { p, l, source, report } = r;
  const of = type => source.components.filter(c => c.t === type);
  const stops = of('checkpoint'), bonus = source.hudMode === 'bonus';
  const all = options.requireAllMainBoxes || (bonus && !options.shortcut);
  const bars = of('rail').filter(c => !all || !/high road|shortcut/.test(c.nm));
  const bowls = of('vertramp').map(c => ({
    name: c.nm, west: c.p[0] - c.w - c.wallRise[0], westY: c.p[1] + c.wallRise[0],
    east: c.p[0] + c.w + c.wallRise[1],
  }));
  const gate = of('gate')[0], platform = of('bonusplatform')[0];
  const keys = of('crate').filter(c => c.kind === 'bang');
  const start = r.frame;
  let deaths = 0, lastCounter = p.totalDeaths;
  const taken = new Set(), rings = new Set(), ridges = new Set();
  let hang = 0, perch = 0, grinding = 0, previousRail, last = 0, furthest = -Infinity;
  let behind = options.trial || (bonus && all), backToHoard = false, unlock = false;
  const stage = (name) => {
    report.stage = name;
    report.evidence.push({ frame: r.frame, name, position: p.pos.toArray(), crates: p.cratesBroken });
  };
  const fail = reason => { throw Error(`${reason} at step ${r.frame} (${report.stage}), ${p.pos.toArray()}`); };
  for (;;) {
    const t = r.frame - start, x = p.pos.x;
    const section = stops.filter(c => x >= c.p[0] - 1.1).length;
    if (section !== report.section) {
      report.section = section;
      stage(stops[section - 1]?.nm ?? source.name);
    }
    // Modern subtracts a death when the rider earns a life. Classic and
    // trial deaths can leave the counter alone. Observe the actual fall.
    if (p.state === 'dead' || p.state === 'gameover' || p.totalDeaths > lastCounter) {
      ++deaths;
      if (options.expectMiss && p.state === 'dead') break;
      fail('Died');
    }
    lastCounter = p.totalDeaths;
    if (p.isBailing) fail('Bailed');
    if (p.state === 'finished') break;
    if (options.to !== undefined && options.to < stops.length && section > options.to && x > stops[options.to].p[0] + .5) break;
    if (options.stopAtBonus && backToHoard && report.bonusEntries) break;
    if (x > furthest + .8) { furthest = x; last = t; }
    if (t - last > 1600 || t > 35000 || x > gate.p[0] + 2) fail('No progress');
    if (Math.abs(p.pos.z) > 1.7) fail('Left the side lane');

    const lip = bowls.find(b => Math.abs(b.east - x) < .8);
    const bar = bars.find(c => Math.abs(c.p[0] - x) < 1);
    const key = lip && keys.find(k => Math.abs(k.p[0] - lip.west) < 1);
    const locked = key && !l.crates.some(b => b.bangUsed && Math.abs(b.mesh.position.x - key.p[0]) < 1);
    const west = bowls.find(b => Math.abs(b.west - x) < .8);
    const entry = options.stopAtBonus && platform && west?.name === 'Keeper’s bowl' && p.vertAir;
    if (entry) backToHoard = true;
    let stay = (locked && !options.expectMiss) || (options.stopAtBonus && lip?.name === 'Keeper’s bowl');
    if (lip && all && !options.expectMiss) {
      // A second or third swing may be needed to break both suspended boxes.
      stay ||= l.crates.some(b => b.alive && !b.bang && Math.abs(b.mesh.position.x - lip.west) < 1 &&
        b.mesh.position.y > lip.westY + 3);
    }
    if (p.vertAir && lip?.name === 'Tide pool') {
      const first = l.phasePadState(l.phasePads[0], l.time);
      stay ||= !first.on || first.untilFlip < 1.72;
    }
    if (p.loopRide) rings.add(p.loopRide.mesh);
    if (p.spinePoseDuration > 0 && p.vertAir && lip) ridges.add(lip.name);
    if (p.ttActive) unlock = true;
    perch = p.dropInPerch && p.dropInTipT < 0 ? perch + 1 : 0;
    hang = p.vertAir && ((lip && !stay) || entry) ? hang + 1 : 0;
    grinding = p.state === 'grind' ? grinding + 1 : 0;
    if (hang === 1 || (p.vertAir && bar && !grinding)) {
      if (bar) previousRail = bar.nm;
      const name = entry ? 'West to the Hoard' : (bar?.nm ?? lip?.name);
      if (name && report.stage !== name) stage(name);
    }
    const tap = options.tap ?? 4;
    const input = {
      moveX: t < 20 ? 0 : 1,
      jumpHeld: (!bar && hang > tap && hang <= tap + 4) || (perch >= 6 && perch < 10),
      grindHeld: !!(grinding || (p.vertAir && bar)),
      spinHeld: l.enemies.some(e => e.alive && Math.abs(x - e.group.position.x) < 5),
    };
    if (behind && (options.trial ? p.ttActive : x < -8.4)) behind = false;
    if (behind && t >= 20) {
      input.moveX = -1;
      input.spinHeld = x < -3.5 && t % 20 < 12;
    }
    // Holding against the roll brakes and turns. Release and press again
    // after the stop to set off in the direction the board now faces.
    if (!behind && x < -2 && Math.abs(p.speed) < .05 && t % 16 < 7) input.moveX = 0;
    if (backToHoard) input.moveX = -1;
    if (grinding) {
      taken.add(previousRail);
      const lean = p.balance + p.balanceVel * .12;
      input.moveX = grinding < 4 || Math.abs(lean) < .05 ? 0 : -Math.sign(lean);
    }
    yield input;
  }
  if (options.trial && !unlock) fail('Clock was never activated');
  return {
    state: p.state, frames: r.frame - start, deaths, position: p.pos.toArray(),
    checkpoints: l.checkpoints.filter(c => c.active).length, bars: [...taken], loops: rings.size,
    transfers: ridges.size, switches: l.crates.filter(b => b.bangUsed).length,
    cratesBroken: p.cratesBroken, bonusCrates: p.bonusCrates, totalCrates: l.totalCrates, gemEarned: p.gemEarned,
    ...(options.trial ? { trialTime: p.ttTime, medalTimes: source.medalTimes } : {}),
  };
}

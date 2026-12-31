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
    name: c.nm, component: c, west: c.p[0] - c.w - c.wallRise[0], westY: c.p[1] + c.wallRise[0],
    east: c.p[0] + c.w + c.wallRise[1], eastY: c.p[1] + c.wallRise[1],
  }));
  const gate = of('gate')[0], platform = of('bonusplatform')[0];
  const keys = of('crate').filter(c => c.kind === 'bang');
  const turns = bars.filter(c => c.turning);
  const beds = of('trampoline'), swings = of('ropeswing');
  const paths = of('pit').map(c => ({
    takeoff: c.p[0] - c.s[0] / 2,
    swing: swings.find(s => Math.abs(s.p[0] - c.p[0]) < c.s[0] / 2),
  })).filter(path => path.swing);
  const seal = of('crate').find(c => c.kind === 'nitrobang');
  const escapement = bars.find(c => c.nm === 'Escapement');
  const hurdles = [...of('crate').filter(c => c.nm === 'Venom sacs' && c.kind === 'tnt'),
    ...of('enemy').filter(e => e.foe === 'railRider')];
  const phase = c => c.speed * l.time + (c.phase ?? 0);
  const start = r.frame;
  let onRope, ropeAge = 0, hopping, takeoffRail;
  const recatches = [];
  const caught = new Set(), climbed = new Set(), bounced = new Set();
  const wheelAt = x => turns.find(c => Math.abs(c.p[0] - x - Math.hypot(c.pts[0][0], c.pts[0][3]) + .55) < .8);
  let deaths = 0, lastCounter = p.totalDeaths;
  const taken = new Set(), rings = new Set(), ridges = new Set();
  let hang = 0, perch = 0, grinding = 0, last = 0, furthest = -Infinity;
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
    if (options.to !== undefined && options.to < stops.length && section > options.to && x > stops[options.to].p[0] + .5 && p.grounded) break;
    if (options.stopAtBonus && backToHoard && report.bonusEntries) break;
    if (x > furthest + .8) { furthest = x; last = t; }
    if (t - last > 1600 || t > 35000 || x > gate.p[0] + 2) fail('No progress');
    if (Math.abs(p.pos.z) > 1.7) fail('Left the side lane');

    const lip = bowls.find(b => Math.abs(b.east - x) < .8);
    const bar = bars.find(c => !c.turning && Math.abs(c.p[0] - x) < 1) ?? wheelAt(x);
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
    if (p.vertAir && bar?.turning) {
      // The descending spoke passes the lip from above. Either end can
      // be the leading tip, including on odd half turns.
      stay ||= !l.turningRails.some(({ rail }) => {
        if (rail.object.userData.sourceName !== bar.nm) return false;
        const [a, b] = rail.points;
        const slope = (b.y - a.y) / (b.x - a.x);
        return slope > -.57 && slope < .09;
      });
    } else if (p.vertAir && escapement && bar === escapement) {
      // Match the dipping end on the way down. A buffered press on
      // the ascent can catch the same end half a cycle too late.
      stay ||= p.vVel >= 0 || Math.sin(phase(bar) + 1.5 * bar.speed) < .56;
    } else if (p.vertAir && bar?.amp && !/high road|shortcut/.test(bar.nm)) {
      // Read where the tip will be when a grind starting from rest
      // reaches the far end. Catching at the crest strands us below it.
      const span = bar.pts.at(-1)[0];
      const seconds = 1 + span / 32;
      stay ||= Math.sin(phase(bar) + seconds * bar.speed) < .48;
    } else if (p.vertAir && lip?.component.amp && !bar && ['Low hand', 'Inlet', 'Sluice'].includes(lip.name)) {
      // A strong return can clear the moving deck even if it is
      // already falling. A low air needs the lift to do the work.
      const lift = lip.component;
      const receiver = lip.name === 'Inlet'
        ? lip.eastY + .8 - lift.amp * Math.sin(phase(lift) + .72 * lift.speed)
        : lip.eastY + (lip.name === 'Low hand' ? lift.amp + .5 : 1.7);
      stay ||= !hang && (p.vVel < 4 || p.pos.y + p.vVel * .7 - 8.4 < receiver);
    }
    if (p.loopRide) rings.add(p.loopRide.mesh);
    if (p.spinePoseDuration > 0 && p.vertAir && lip) ridges.add(lip.name);
    if (p.ttActive) unlock = true;
    perch = p.dropInPerch && p.dropInTipT < 0 ? perch + 1 : 0;
    hang = p.vertAir && ((lip && !stay) || entry) ? hang + 1 : 0;
    grinding = p.state === 'grind' ? grinding + 1 : 0;
    if (hang === 1 || (p.vertAir && bar && !grinding && !stay)) {
      const name = entry ? 'West to the Hoard' : (bar?.nm ?? lip?.name);
      if (name && report.stage !== name) stage(name);
    }
    const tap = options.tap ?? 4;
    const input = {
      moveX: t < 20 ? 0 : 1,
      jumpHeld: (!bar && hang > tap && hang <= tap + 4) || (perch >= 6 && perch < 10),
      grindHeld: !!(grinding || (p.vertAir && bar && !stay)),
      // Let the wheels touch down first. Spin in the air queues a flip.
      spinHeld: p.grounded && l.enemies.some(e => e.alive && Math.abs(x - e.group.position.x) < 3),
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
    const bed = beds.find(c => Math.abs(x - c.p[0]) < c.s[0] / 2);
    if (bed && !p.trampolineAir && x < bed.p[0] + 2) input.jumpHeld = true;
    if (bed && p.trampolineAir) bounced.add(bed.nm);
    const path = paths.find(c => x > c.takeoff - 10 && x <= c.takeoff);
    if (path && !path.launched) {
      // Brake once, then accelerate as the carrier approaches. Keep the
      // board under the rider until a charged release at the very edge.
      const beat = phase(path.swing);
      if (Math.cos(beat - 2.5) > .9968) path.go = true;
      if (!path.go) {
        if (Math.abs(p.speed) < .36) path.stopped = true;
        input.moveX = path.stopped ? 0 : -1;
      } else {
        path.launched = x > path.takeoff - .65;
        input.jumpHeld = !path.launched && x >= path.takeoff - 6;
      }
    }
    if (p.ladderGrip) {
      const { ladder, across, height } = p.ladderGrip;
      climbed.add(ladder);
      const low = height < 3.15, high = ladder.len > 10;
      const lift = !high && across >= -.2 && height < 6.45;
      input.moveX = low || lift ? 0 : 1;
      input.moveY = low || lift || across >= (high ? 4.9 : -.2) ? 1 : 0;
    } else if (p.ropeObj) {
      const swing = p.ropeObj;
      if (swing !== onRope) { onRope = swing; ropeAge = 0; caught.add(swing); }
      ++ropeAge;
      const up = p.ropeD > 8.05;
      input.moveY = up || ropeAge < 3 ? 1 : 0;
      input.jumpHeld = ropeAge >= 3 && (up || ropeAge <= 26 || swing.theta <= .34 || swing.thetaV <= 0);
    } else if (onRope && !p.freeSkate && p.grounded) input.jumpHeld = true;
    if (grinding) {
      const name = p.grindRail?.object.userData.sourceName;
      if (name) taken.add(name);
      const lean = p.balance + p.balanceVel * .12;
      input.moveX = grinding < 4 || Math.abs(lean) < .05 ? 0 : -Math.sign(lean);
      const obstacle = hurdles.find(c => c.p[0] > x && c.p[0] - x < 13);
      if (escapement && name === escapement.nm) {
        const remaining = escapement.p[0] + escapement.pts.at(-1)[0] - x;
        input.jumpHeld = remaining < 15 && remaining > 4.5;
      } else if (obstacle && obstacle.p[0] - x > 6) {
        hopping = obstacle;
        takeoffRail = p.grindRail;
        input.jumpHeld = true;
      }
    }
    if (hopping && x > hopping.p[0]) {
      if (p.state === 'air') input.grindHeld = true;
      else {
        if (grinding === 1 && p.grindRail === takeoffRail) recatches.push(hopping.nm);
        hopping = takeoffRail = undefined;
      }
    }
    if (seal && x > seal.p[0] - 5 && x < seal.p[0]) input.grindHeld = true;
    yield input;
  }
  if (options.trial && !unlock) fail('Clock was never activated');
  return {
    state: p.state, frames: r.frame - start, deaths, position: p.pos.toArray(),
    checkpoints: l.checkpoints.filter(c => c.active).length, bars: [...taken], recatches, loops: rings.size,
    transfers: ridges.size, switches: l.crates.filter(b => b.bang && b.bangUsed).length,
    swings: caught.size, nets: climbed.size, springs: bounced.size,
    cratesBroken: p.cratesBroken, bonusCrates: p.bonusCrates, totalCrates: l.totalCrates, gemEarned: p.gemEarned,
    ...(options.trial ? { trialTime: p.ttTime, medalTimes: source.medalTimes } : {}),
  };
}

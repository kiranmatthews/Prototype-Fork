import { makePilot } from '../downhill-pilot.mjs';

// Only the stick and buttons. Both lines transfer across the wash spine.
// Hold Grind on the high one to catch the loaded bar above the trough.
export function dustyPilot(level, player, course, high = false) {
  const road = level.downhillRoad, spot = { s: -1, u: 0 };
  const steer = makePilot({ road, player, spot });
  const wash = level.rails.find(r => r.object.userData.sourceName === 'Wash · high grind');
  const descent = level.rails.find(r => r.object.userData.sourceName === 'Needle · spiral grind');
  const bar = wash.points[0].x, lip = descent.points[0].x;
  const station = distance => {
    const [x, y, z] = course.desertPoint(distance);
    return road.locate(x, z, -1, {}, 45, y).s;
  };
  const gaps = course.DESERT_GAPS.map(g => ({
    name: g.name, from: station(g.from), to: station(g.to),
    hold: station(g.chargeFrom), release: station(g.releaseAt),
  }));
  const airborneGaps = new Set();
  let hang = 0, perch = 0, walls = 0, ground = false, freight = false, spiral = 0, tuck = false, slide = false;
  function sample() {
    const p = player, run = p.downhill, { x } = p.pos;
    if (!run) {
      if (p.vertAir && !hang && p.axisF.x > 0) walls++;
      hang = p.vertAir ? hang + 1 : 0;
      perch = p.dropInPerch ? perch + 1 : 0;
      const grinding = p.state === 'grind';
      if (grinding && p.grindRail === wash) freight = true;
      if (grinding && p.grindRail === descent) spiral = Math.max(spiral, p.grindT);
      const balance = Math.max(-1, Math.min(1, -p.balance * 3 - p.balanceVel * .8));
      return {
        moveX: grinding ? balance : x < lip + 12 ? 1 : 0,
        moveY: !grinding && x >= lip + 12 ? 1 : 0,
        jumpHeld: p.axisF.x > 0 && hang >= 3 && hang < 7 || perch >= 8 && perch < 12,
        grindHeld: grinding || high && x > bar - 4 && x < bar + 5 && hang >= 10 || x > lip - 3 && x < lip + 10,
      };
    }
    if (!ground) { spot.s = run.spot.s; ground = true; }
    const { s } = run.spot;
    for (const gap of gaps) if (!p.grounded && s > gap.from && s < gap.to) airborneGaps.add(gap.name);
    tuck ||= run.ride.tuck > .8;
    slide ||= run.ride.depth > .5;
    const [launch, rim] = gaps, input = steer({ grip: 8, tucks: true, target: s > rim.hold - 9 && s < rim.to + 6 ? 1.7 : 0 });
    // The spiral carries the rider farther down the landing. Wait for the
    // wheels before steering into its bend, as lateral input spins in air.
    if (!p.grounded && s >= launch.release && s < launch.to + 45) input.moveX = 0;
    // Aim down the landing, which bends right while the wheels are in the air.
    if (s > rim.hold - 4 && s < rim.release + 1)
      input.moveX = Math.max(-1, Math.min(1, (.36 - p.axisF.x) * 5));
    return { ...input, jumpHeld: gaps.some(g => s >= g.hold && s < g.release) };
  }
  return { sample, airborneGaps, get evidence() {
    return { walls, transfers: player.spineTransferDiagnostics.number, freight, spiral, tuck, slide };
  } };
}

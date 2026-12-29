import { makePilot } from '../downhill-pilot.mjs';

// Only the stick and buttons. The second line ollies over the wash, balances
// the grind and lands inside the trough before pumping back up the east wall.
export function dustyPilot(level, player, course, high = false) {
  const road = level.downhillRoad, spot = { s: -1, u: 0 };
  const steer = makePilot({ road, player, spot });
  const station = distance => {
    const [x, y, z] = course.desertPoint(distance);
    return road.locate(x, z, -1, {}, 45, y).s;
  };
  const gaps = course.DESERT_GAPS.map(g => ({
    name: g.name, from: station(g.from), to: station(g.to),
    hold: station(g.chargeFrom), release: station(g.releaseAt),
  }));
  const airborneGaps = new Set();
  let hang = 0, perch = 0, walls = 0, ground = false, grind = false, tuck = false, slide = false;
  function sample() {
    const p = player, run = p.downhill, { x } = p.pos;
    if (!run) {
      if (p.vertAir && !hang) walls++;
      hang = p.vertAir ? hang + 1 : 0;
      perch = p.dropInPerch ? perch + 1 : 0;
      grind ||= p.state === 'grind';
      const balance = Math.max(-1, Math.min(1, -p.balance * 3 - p.balanceVel * .8));
      return {
        moveX: p.state === 'grind' ? balance : x > -.2 ? 0 : 1,
        moveY: x > -6 ? 1 : 0,
        jumpHeld: hang >= 3 && hang < 7 || perch >= 8 && perch < 12 || high && x > -131 && x < -127,
        grindHeld: high && x > -126 && x < -100,
      };
    }
    if (!ground) { spot.s = run.spot.s; ground = true; }
    const { s } = run.spot;
    for (const gap of gaps) if (!p.grounded && s > gap.from && s < gap.to) airborneGaps.add(gap.name);
    tuck ||= run.ride.tuck > .8;
    slide ||= run.ride.depth > .5;
    const rim = gaps[1], input = steer({ grip: 8, tucks: true, target: s > rim.hold - 9 && s < rim.to + 6 ? 1.7 : 0 });
    // Aim down the landing, which bends right while the wheels are in the air.
    if (s > rim.hold - 4 && s < rim.release + 1)
      input.moveX = Math.max(-1, Math.min(1, (.36 - p.axisF.x) * 5));
    return { ...input, jumpHeld: gaps.some(g => s >= g.hold && s < g.release) };
  }
  return { sample, airborneGaps, get evidence() { return { walls, grind, tuck, slide }; } };
}

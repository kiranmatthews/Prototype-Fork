import { makePilot } from './downhill-pilot.mjs';

// Drive only through the same sticks and held buttons the game polls.
// The quick line takes the stopwatch. The collection line spins the box
// rows, ollies onto the raised timber and balances through the crystal.
export function createContinuousPilot({ l, p, source }, highRoute) {
  const road = l.downhillRoad, spot = { s: -1, u: 0 };
  const steer = makePilot({ road, player: p, spot, traffic: () => l.roadTraffic.rules });
  const boxes = source.components.filter(c => c.t === 'crate')
    .map(({ p: [x, y, z] }) => road.locate(x, z, -1, { s: 0, u: 0 }, 45, y))
    .sort((a, b) => a.s - b.s);
  let next = 0;
  return () => {
    const { s } = p.downhill.spot;
    if (!highRoute) return steer({ grip: 12.5, tucks: true, target: s < 25 ? 3.75 : undefined });
    if (p.state === 'grind') return {
      moveX: Math.max(-1, Math.min(1, -p.balance * 3 - p.balanceVel * .8)), grindHeld: true,
    };

    while (next < boxes.length && boxes[next].s < s - 2.5) next++;
    const gap = (boxes[next]?.s ?? Infinity) - s;
    const near = s > 30 && gap < Math.max(39, p.speed * 2.6);
    const target = s > road.finish - 58 ? 2.6 : s >= 2170 && s < 2250 ? -3.45 : near ? boxes[next].u : undefined;
    return {
      ...steer({ grip: 9.5, tucks: false, target }),
      spinHeld: near && gap < Math.max(3, p.speed * .15),
      jumpHeld: s >= 2220 && s < 2224,
      grindHeld: s >= 2229 && s < 2349,
    };
  };
}

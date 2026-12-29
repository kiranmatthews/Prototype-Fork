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
    if (!highRoute) {
      // Spin the time boxes at the river crossing and after the lower tunnel.
      const row = s < 2000 ? 1138 : 2664;
      const target = s < 25 ? 3.75 : s >= row - 48 && s <= row + 6 ? -3.92 : undefined;
      return {
        ...steer({ grip: 13.4, tucks: true, target }),
        spinHeld: s >= row - 4 && s < row + 6,
      };
    }
    if (p.state === 'grind') return {
      moveX: Math.max(-1, Math.min(1, -p.balance * 3 - p.balanceVel * .8)), grindHeld: true,
    };

    while (next < boxes.length && boxes[next].s < s - 2.5) next++;
    const gap = (boxes[next]?.s ?? Infinity) - s;
    const near = s > 30 && gap < Math.max(39, p.speed * 2.6);
    const target = s > road.finish - 58 ? 2.65 : s >= 1547 && s < 1623 ? -2.45 : near ? boxes[next].u : undefined;
    return {
      ...steer({ grip: 9.5, tucks: false, target }),
      spinHeld: near && gap < Math.max(3, p.speed * .15),
      jumpHeld: s >= 1601 && s < 1604,
      grindHeld: s >= 1606 && s < 1715,
    };
  };
}

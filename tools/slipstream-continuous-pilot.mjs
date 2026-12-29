import { makePilot } from './downhill-pilot.mjs';

// Drive only through the same sticks and held buttons the game polls.
// The quick line takes the stopwatch. The collection line spins the box
// rows, ollies onto the raised timber and balances through the crystal.
export function createContinuousPilot({ l, p, source }, highRoute, jumps) {
  const road = l.downhillRoad, spot = { s: -1, u: 0 };
  const steer = makePilot({ road, player: p, spot, traffic: () => l.roadTraffic.rules });
  const boxes = source.components.filter(c => c.t === 'crate')
    .map(({ p: [x, y, z] }) => road.locate(x, z, -1, { s: 0, u: 0 }, 45, y))
    .sort((a, b) => a.s - b.s);
  let next = 0;
  return () => {
    const { s } = p.downhill.spot;
    if (p.state === 'grind') return {
      moveX: Math.max(-1, Math.min(1, -p.balance * 3 - p.balanceVel * .8)), grindHeld: true,
    };

    // Set the heading on the dirt and leave the sticks centred in the air.
    // A last-second steering correction in flight would spin the board.
    const approach = jumps.find(j => s > j.lip - 55 && s < j.bank + 50);
    if (approach && !p.grounded && s > approach.lip - 8) return {};
    if (approach && s < approach.lip + .5) {
      const { lip, bank } = approach, left = lip - s;
      const fast = bank - lip >= 30;
      // Land the last jump in line with the box gem beside the gate.
      const lane = highRoute && approach === jumps.at(-1) ? 2.6 : 0;
      const ctrl = steer({ grip: 11, tucks: true, target: lane });
      if (left < (fast || lip === 1772 ? 46 : 25)) {
        ctrl.moveY = fast || p.speed < 29 ? 1 : 0;
        ctrl.grabHeld = p.speed > 35 && !fast && left > 12;
        if (left < 24) {
          const aim = road.place(bank + 6, lane, {});
          const h = Math.atan2(aim.x - p.pos.x, p.pos.z - aim.z);
          ctrl.moveX = Math.max(-1, Math.min(1, Math.sin(h - Math.atan2(p.axisF.x, -p.axisF.z)) * p.speed * .42));
        }
      }
      return ctrl;
    }

    // Pass the fallen trunks on the fruit line. Stay left of the rock
    // teeth and the rolling boulder, between the two carts at the fork.
    const dodge = s >= 85 && s < 144 || s >= 553 && s < 611 || s >= 2385 && s < 2439 || s >= 2722 && s < 2786
      ? -2.35 : s >= 1240 && s < 1330 ? 0 : s >= 1900 && s < 1960 ? .75 : undefined;
    if (!highRoute) {
      const row = s < 2000 ? 1208 : 2612;
      const target = s < 25 ? 3.75 : s >= row - 48 && s <= row + 6 ? -3.92 : undefined;
      return {
        ...steer({ grip: 13.4, tucks: true, target: dodge ?? target }),
        spinHeld: s >= row - 4 && s < row + 6,
      };
    }

    while (next < boxes.length && boxes[next].s < s - 2.5) next++;
    const gap = (boxes[next]?.s ?? Infinity) - s;
    const near = s > 30 && gap < Math.max(39, p.speed * 2.6);
    const target = s > road.finish - 58 ? 2.6 : s >= 1547 && s < 1623 ? -2.45 : near ? boxes[next].u : undefined;
    return {
      ...steer({ grip: 9.5, tucks: false, target: dodge ?? target }),
      spinHeld: near && gap < Math.max(3, p.speed * .15),
      jumpHeld: s >= 1601 && s < 1604,
      grindHeld: s >= 1606 && s < 1715,
    };
  };
}

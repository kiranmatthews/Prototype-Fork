import { CRATE_SIZE } from '../crateDimensions';
import { offering } from './ancient-gates-crates';
import { GateRun, type Bowl } from './ancient-gates-kit';
import { spring } from './ancient-gates-puzzles';

// The board checks ceilings one metre below the deck. Keep the visible
// underside and the side walls at that height, including the exit deck.
class Hoard extends GateRun {
  override platform(name: string, a: number, b: number, y: number): void {
    super.platform(name, a, b, y, 1);
  }
}

const run = new Hoard(true);

// Use the parent entrance's rear-supported balcony so a missed pop still
// has a clear route underneath. Leave room to land before the first crate.
function balcony(bowl: Bowl, rise: number): number {
  const top = bowl.eastY + rise;
  run.platform('Reliquary balcony', bowl.east + 4, bowl.east + 13, top);
  for (const [dx, dy] of [[1.2, rise - 2], [2.3, rise], [3.8, rise + 1.25], [5.6, rise + 1.5]])
    run.fruit(bowl.east + dx, bowl.eastY + dy);
  return top;
}

// The sun disc teaches the return above a safe bowl. On the next gate
// the same vertical trail leads to the wooden foot of the lock.
run.section('First offering', 'sun', 9);
run.cache(-8, 0, 'Between the sentinels', 'triangle');
for (const x of [-5, -3]) run.fruit(x, 1);
run.cache(5, 0, 'Procession', 'row');
const sun = run.pipe('Sun disc', 4, 4, 5, [4, 0]);
run.backswing(sun, 5.6, 'Sun disc · split seal');
const sunset = run.pipe('Setting sun', 5, 3.5, 7, [0, 5]);

run.section('The double seal', 'jade', 10, 13);
// Pop on the way up. A late release passes beneath the tribute.
// Roll off the far end to catch the low triangle on the way back down.
const sunTop = balcony(sunset, 6.5);
run.cache(sunset.east + 10, sunTop, 'Sun tribute', 'row');
run.cache(run.x - 7, run.y, 'Tribute at the gate', 'triangle');
const seal = run.pipe('The keyhole', 4.5, 4, 8, [5, 0]);
const circuit = 41, supportY = 5.8;
// Keep the foot outside the switch group so it starts solid. Head it on
// the first backswing. The switch drops one crate onto the same line.
run.add({ t: 'crate', kind: 'wood', p: [seal.west + .08, seal.westY + supportY, 0], nm: 'Jade seal · key' });
const vault = run.pipe('Sunken treasury', 8, 4, 10, [0, 0]);
run.lock(seal, 'Jade seal', circuit, supportY + CRATE_SIZE, 10);

// The second backswing fills the bowl just crossed and opens the bridge.
// Transfer, sweep the coins below and pump back up the tall wall for the
// life over the shared lip. The first low exit only makes the bridge.
for (const c of [
  ...offering(seal.cross, seal.floor, 'Jade seal · teeth', 'crown'),
  ...offering(vault.west + .12, vault.westY + 5.6, 'Jade seal · earrings', 'pair', 'life'),
  ...offering(vault.cross, vault.floor, 'Jade seal · coins', 'fan'),
]) run.add({ ...c, grp: circuit, outline: true });
for (const [dx, dy] of [[.95, 6.5], [1.7, 4.6], [3, 3], [4.7, 1.8]])
  run.fruit(vault.west + dx, vault.floor + dy);
run.fruit(vault.east + .35, vault.eastY + 2.1);
run.fruit(vault.east + .65, vault.eastY + 4.7);

// Grind on the first air to skip the lock. The upturned tip launches
// the board across the moat and ends short of the bridge landing.
const tip = seal.east - .25;
run.add({ t: 'rail', nm: 'The keeper’s shortcut', p: [tip, seal.eastY + 3.1, 0],
  pts: [[0, 0, 0, 0], [3, 0, 0, -2.6], [vault.east - 4 - tip, 0, 0, -2.6], [vault.east + 2 - tip, 0, 0, -1.9]],
  axis: 'y', amp: 1, speed: 1.5, phase: -.8, drive: 24, color: '#ffb42e' });

run.section('The goldsmith', 'ember', 14, 16);
// The lock reveals the cup above the bridge. Take the high return
// off the treasury wall to reach it. The shortcut runs underneath.
const cupTop = balcony(vault, 9.25);
for (const c of offering(vault.east + 10, cupTop, 'Goldsmith’s cup', 'chalice'))
  run.add({ ...c, grp: circuit, outline: true });
for (const [dx, dy] of [[14, 9], [16, 7], [18, 4.5], [20, 1.5]])
  run.fruit(vault.east + dx, vault.eastY + dy);

// A rolling rebound makes the terrace. Hold Jump into the net for the
// higher arc through the four airborne boxes.
spring(run, 'Casting net', 13, 2.5, 22);
run.cache(run.x - .5, run.y + 6.1, 'Molten gold', 'wings', true);

run.section('The rising crown', 'crown', 10, 13);
run.cache(run.x - 10, run.y, 'Steps to the throne', 'stair');
// The jewels stay put as the stone rises beneath them. The receiver
// stays level with the highest point of the east lip.
const liftStart = run.x;
const lift = { amp: 1.25, speed: 1.3, phase: .4 };
run.y -= lift.amp;
const crown = run.pipe('Royal scales', 3, 6.5, 6, [6, 0], lift);
run.backswing(crown, 5.8 + lift.amp, 'The crown jewels', true);
run.y += lift.amp;
run.pit(crown.east + .8, crown.east + 2.5, crown.floor - 3, 'Under the scales');
run.x += 2.5;
run.plume(crown.east, run.y, 3.2, 1);
run.cache(run.x + 12, run.y, 'The last offering', 'crown');

export const ANCIENT_GATES_BONUS = run.finish('Return with the Gatekeeper’s Hoard');

// Keep late pops under the balconies. The pipes need the normal ledge
// checks for running up the wall, catching the lip and falling back.
for (const c of ANCIENT_GATES_BONUS.components) {
  if (c.t === 'platform' && c.nm === 'Reliquary balcony') c.ledgeGrab = false;
}

// Recess the lift shafts inside their gold collars. The kit otherwise
// draws the dark shaft top and the gold cap in the very same plane.
for (const post of ANCIENT_GATES_BONUS.shopifySet?.columns ?? []) {
  const [paint, x] = post;
  if (paint === 'dark' && x > liftStart && x < crown.east) post[5] -= .06;
}

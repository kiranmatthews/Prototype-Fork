import { GateRun } from './ancient-gates-kit';
import { sentry, spring } from './ancient-gates-puzzles';

/** The Gatekeeper's Hoard. Both walls pay out. A direct crossing misses the
 * hanging boxes and the high road skips the treasury. No checkpoint or clock. */
const run = new GateRun(true);
run.section('The Jade Key', 'jade', 9);
run.cache(-8, 0, 'Behind the door', 'crown');
run.cache(5, 0, 'Welcome tribute', 'triangle');
const key = run.pipe('Keyhole', 4, 4, 6, [5, 0]);
run.lock(key, 'Jade seal', 41, 6, 12);
run.cache(run.flat('Jeweller’s bench', 21) + 10, run.y, 'Jade seal · payout', 'arch');

const silver = run.pipe('Silver', 4, 5, 6, [4, 0]);
run.backswing(silver, 6.3, 'Silver earrings', true);
run.pipe('Gold', 7, 6, 7, [0, 6]);
run.cache(run.flat('Goldsmith’s table', 19) + 7, run.y, 'Stack of ingots', 'stair');
// A plain rebound gets through the door. A charged one sweeps the
// second strand of jewellery hanging over the receiver.
spring(run, 'Gold net', 13, 2.5, 22);
run.cache(run.x - .5, run.y + 6.1, 'Golden earrings', 'wings', true);
const quay = run.flat('The harbour', 24);
sentry(run, quay + 11, run.y, 'runner', 'The escaping thief', 5, 4.8);

run.section('The Treasure Boats', 'ember', 8);
const fork = run.pipe('Royal barge', 5, 5, 5, [5, 0]);
run.shortcut(fork, 'The gilded shortcut', 45, { amp: 1.45, speed: 1.65, phase: -.8 });
const first = run.pipe('Lower hold', 9, 6, 11, [0, 0]);
run.cache(first.cross, first.floor, 'Under the shortcut', 'fan');
const second = run.pipe('Strongroom', 8, 4, 10, [0, 6]);
run.cache(second.cross, second.floor, 'Last chance below', 'crown', true);

run.section('The Jade Crown', 'crown', 8);
const vault = run.pipe('Vault', 3, 7.5, 5, [4, 0]);
run.backswing(vault, 6.2, 'The crown jewels', true);
run.pipe('Escape', 8, 4, 10, [0, 6]);
run.cache(run.x + 6, run.y, 'First chest', 'row');
run.cache(run.x + 16, run.y, 'Last chest', 'chalice');

export const ANCIENT_GATES_BONUS = run.finish('Return with the Gatekeeper’s Hoard');

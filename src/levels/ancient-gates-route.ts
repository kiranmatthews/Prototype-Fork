import { GateRun } from './ancient-gates-kit';

/**
 * THE ANCIENT GATES. Four courts from the sunlit entrance to the summit.
 * Every bowl is crossed in profile. A pair of numbers is the height of its
 * west and east walls, the third the flat between them, then the two decks.
 * Broad gold-rimmed receivers, shared ridges and narrow bars each have a
 * different silhouette from the bottom of the previous bowl.
 */
const run = new GateRun();

// I. SUN COURT. The first gate frames an entire drop and exit. The next has
// no deck on its ridge. The same pop carries the rider over and into a bowl.
run.section('First Light', 'sun', 5);
run.add({ t: 'clock', p: [-6.5, 0, 0], nm: 'Turn back to race the sun' });
const dawn = run.pipe('Dawn', 4, 4, 6, [4, 6]);
run.backswing(dawn, 5.2, 'First rays');
run.cache(run.flat('Offering walk', 18) + 7, run.y, 'First roll-out', 'wall');
run.pipe('Twin guardians · launch', 4, 5, 6, [4, 0]);
run.pipe('Twin guardians · catch', 6, 5, 8, [0, 6]);
run.cache(run.x + 4, run.y, 'Twin guardians · landing', 'row');

run.section('Hands of the Sun', 'sun');
// A second swing reaches the tall lip. Waiting for it also brings the life
// on the return wall into play. A good pump can skip the return entirely.
const sun = run.pipe('Low hand', 2.5, 7.5, 4, [4, 6]);
run.backswing(sun, 6.2, 'Sun disc', true);
run.cache(run.flat('Hand to hand', 20) + 9, run.y, 'Between the hands', 'crown');
run.pipe('High hand', 3, 8, 5, [4, 0]);
run.pipe('Sun catcher', 5.5, 5.5, 8, [0, 6]);
run.cache(run.x + 4, run.y, 'Sun catcher · landing', 'triangle');

run.section('The Weaver', 'sun');
// Grind AFTER leaving the wall. The first strand is short enough to learn
// the catch. The second asks for balance and feeds straight into another air.
const first = run.pipe('Needle', 4.5, 4.5, 6, [5, 0]);
run.crossing(first, 'First strand', 14, 4.5, true);
run.pipe('Shuttle', 1, 4, 10, [0, 6]);
run.cache(run.flat('Weaver’s bench', 19) + 8, run.y, 'Loom weights', 'wall');
const second = run.pipe('Spindle', 5, 4.5, 8, [4, 0]);
run.crossing(second, 'Second strand', 26, 6, true);
run.pipe('Thread the eye', 1, 5, 11, [0, 6]);
run.cache(run.x + 4, run.y, 'Weaver’s tribute');

run.section('Echo Door', 'sun');
// The key is where the life used to be. The player can see the ghost bridge
// disappear behind the lip on the way back to open it.
const echo = run.pipe('Echo', 4, 4, 5, [5, 0]);
run.lock(echo, 'Echo door', 41, 6.1, 12);
run.cache(run.flat('The lintel', 21) + 8, run.y, 'Unlocked lintel', 'crown');
run.pipe('Chime', 4, 6, 4, [5, 0]);
run.pipe('Answer', 6, 7, 6, [0, 0]);
run.pipe('Refrain', 7, 5, 8, [0, 6]);
run.cache(run.x + 4, run.y, 'Echoes', 'row');

// II. JADE COURT. From wheel to water. A halo at full speed leads directly
// into a vert with no west wall. It throws the rider up above the aqueduct.
run.section('Sun Wheel', 'jade', 5);
run.ring('Sun wheel', 4);
run.cache(run.x - 13, run.y, 'Spillway seal', 'wall');
run.pipe('Aqueduct spillway', 0, 10, 13, [0, 0]);
run.pipe('Aqueduct crown', 7, 5, 10, [0, 6]);
run.cache(run.x + 4, run.y, 'Aqueduct crown · rest', 'triangle');

run.section('The Hundred Steps', 'jade');
const stair = run.pipe('Stairhead', 3.5, 6, 5, [4, 0]);
run.backswing(stair, 6.5, 'Step back for the jade fruit');
run.pipe('Broad step', 8, 5, 10, [0, 0]);
run.pipe('Heel step', 6, 5, 4, [0, 0]);
run.pipe('Blind step', 9, 5, 7, [0, 0]);
const hollow = run.pipe('The hollow', 9, 5, 19, [0, 6]);
run.cache(hollow.cross, hollow.floor, 'Steps · submerged cargo', 'fan');
run.cache(run.x + 4, run.y, 'Steps · refuge', 'triangle');

run.section('Floodgates', 'jade');
// The pipe, its plinth, both ridges and the launch lip rise together. A low
// launch comes up short of the quay. Ride round again to take it at the top.
{
  const lift = { amp: 2, speed: .9, phase: -.6 };
  run.y -= 2;
  run.pipe('Inlet', 5, 5, 10, [2, 0], lift);
  run.pipe('Sluice', 6, 6, 6, [0, 0], lift);
  const flood = run.pipe('High water', 6, 5, 8, [0, 0], lift);
  run.y += 2;
  run.pit(run.x + .7, run.x + 2.4, flood.floor - 2, 'Under the sluice');
  run.x += 2.4;
  run.plume(flood.east, run.y, 3.2, 1);
  run.cache(run.flat('Upper quay', 21) + 11, run.y, 'Quayside cargo', 'crown');
}
run.pipe('Backwash', 4, 7, 5, [4, 6]);
run.cache(run.x + 4, run.y, 'Dry land');

run.section('River of Glass', 'jade');
const water = run.pipe('Tide pool', 6, 4, 7, [4, 0]);
// The three amber steps light in succession, with an overlap. The rider
// can wait for the wave in the pipe and take all three in one rolling exit.
for (let i = 0; i < 3; i++) {
  run.add({ t: 'phasepad', p: [run.x + 3.5 + i * 7, run.y, 0], s: [7, .65, 6], amp: .65,
    cycle: 6, phase: 1 - (i + 1) * .155, tex: 'pavement', color: '#ffbb48', nm: `Sunstone ${i + 1}` });
  run.fruit(run.x + 3.5 + i * 7, run.y + 1.15);
}
run.pit(water.east + .8, run.x + 21, run.y, 'Under the sunstones');
run.x += 21;
run.cache(run.flat('Far bank', 19) + 10, run.y, 'Across the river', 'wall');
const spring = run.pipe('Water spout', 3, 8, 5, [5, 6]);
run.backswing(spring, 6.2, 'River pearl', true);

// III. FIRE COURT. The Hoard is on a balcony just behind the entry lip.
// Wait for a west hang and pop LEFT. Skate under it to stay on the course.
run.section('The Gatekeeper', 'ember', 15);
const key = run.pipe('Keeper’s bowl', 5, 5, 8, [5, 6]);
run.platform('Reliquary balcony', key.west - 9, key.west - 2.2, key.westY + 4, .7);
run.add({ t: 'bonusplatform', p: [key.west - 5.2, key.westY + 4, 0], to: [key.east + 9, key.eastY + .12, 0],
  nm: 'The Gatekeeper’s Hoard' });
run.plume(key.west, key.westY, 6, -1);
run.flat('Hoard return', 21);
const plunge = run.pipe('Throat of fire', 10, 6, 31, [4, 6]);
run.cache(plunge.cross - 5, plunge.floor, 'Break the seal', 'fan');
run.add({ t: 'enemy', p: [plunge.cross + 8, plunge.floor, 0], foe: 'spiker', axis: 'x', range: 1.2, speed: 1.5,
  nm: 'Spin through the keeper’s guard' });
run.cache(run.x + 4, run.y, 'Escaped the keeper');

run.section('Two Rivers', 'ember');
// A real fork in profile. Take the gold bar over the craters or transfer
// across their spines to smash the cargo below. Both feed the same deck.
{
  const fork = run.pipe('Watershed', 5, 5, 7, [5, 0]);
  run.shortcut(fork, 'The high road', 44);
  const kiln = run.pipe('Kiln', 9, 6, 10, [0, 0]);
  run.cache(kiln.cross, kiln.floor, 'Kiln tribute', 'triangle');
  const forge = run.pipe('Forge', 8, 4, 10, [0, 6]);
  run.cache(forge.cross, forge.floor, 'Forge tribute', 'crown', true);
  run.cache(run.flat('Confluence', 24) + 15, run.y, 'Both rivers', 'row');
}
run.pipe('Steam vent', 3, 8, 6, [4, 6]);

run.section('The Bronze Serpent', 'ember');
// The first long balance ends over a narrow receiver with one low wall.
// A rapid pop there lands in a second pipe with a hanging bar of its own.
const fang = run.pipe('Fang', 5, 5, 6, [5, 0]);
run.crossing(fang, 'Coils', 46, 11, true);
run.pipe('Belly of the serpent', 1, 6, 13, [0, 0]);
const tail = run.pipe('Tail', 6, 5, 6, [0, 0]);
run.crossing(tail, 'Rattle', 22, 5.5);
run.cache(run.flat('Serpent’s resting stone', 18) + 11, run.y, 'Across both coils', 'wall');

run.section('The Bellows', 'ember');
// The second wheel powers a much taller step. Its reward is above the lip
// of the following well. A second lock guards the way out.
run.ring('Fire wheel', 5.5);
run.pipe('Furnace', 0, 12, 12, [0, 6]);
run.cache(run.flat('Brass sill', 18) + 9, run.y, 'Furnace charge', 'row');
const brass = run.pipe('The bell', 4.5, 5, 6, [4, 0]);
run.lock(brass, 'Bellows door', 42, 7.4, 14);
run.cache(run.x + 6, run.y, 'Bell metal', 'crown');

// IV. THE CROWN. Match the moving set to a rail on a different beat,
// outrun a collapsing terrace, then string both skills into a final chain.
run.section('Counterweights', 'crown', 12);
{
  const lift = { amp: 2.5, speed: 1.08, phase: .4 };
  run.y -= lift.amp;
  run.pipe('Counterweight · drop', 6, 5, 11, [2, 0], lift);
  run.pipe('Counterweight · pivot', 6, 6, 6, [0, 0], lift);
  const crown = run.pipe('Counterweight · sweep', 7, 5, 7, [0, 0], lift);
  run.crossing(crown, 'Balance beam', 32, 7, false, { amp: 1.8, speed: .86, phase: -1.7 });
  run.cache(run.flat('Weight house', 34) + 24, run.y, 'The stone weights', 'wall');
}
run.pipe('Counterweight · rise', 3, 8, 5, [4, 6]);

run.section('Avalanche', 'crown');
const avalanche = run.pipe('Snow line', 4.5, 6, 5, [4, 0]);
run.pipe('Shatter', 7, 5.5, 7, [0, 0]);
run.backswing(avalanche, 7, 'Ice flower', true);
const brink = run.x;
for (let i = 0; i < 5; ++i) {
  run.add({ t: 'crumble', p: [run.x + 2.8, run.y, 0], s: [5.6, .7, 6], shake: .76 - i * .07, speed: 32,
    color: '#d7b6ff', tex: 'pavement', nm: `Falling lintel ${i + 1}` });
  run.fruit(run.x + 2.8, run.y + 1.1);
  run.x = Math.round((run.x + 5.6) * 10) / 10;
  run.y -= .4;
}
run.pit(brink + .8, run.x, run.y, 'Under the avalanche');
run.cache(run.flat('Scree', 20) + 11, run.y, 'Buried tribute', 'wall');
run.pipe('Summit well', 3, 8.5, 6, [4, 6]);

run.section('Bridge of Stars', 'crown');
// The last long rail is launched from a spine. Coming off its end, the
// stone halo fills the frame. A high air over the last wall earns the crown.
run.pipe('Evening star', 4, 6, 6, [5, 0]);
const star = run.pipe('Morning star', 7, 5, 6, [0, 0]);
run.crossing(star, 'The constellation', 61, 13);
run.ring('Lunar wheel', 7);
run.pipe('The observatory', 0, 11, 14, [0, 6]);
run.cache(run.x + 6, run.y, 'Astronomer’s reward', 'crown');

// A final, uninterrupted flight. Five ridges, a grind in mid-descent,
// and the deepest catch of the climb before the great doorway.
run.section('The Last Gate', 'crown', 12, 16);
const last = run.pipe('One · sunrise', 3.5, 7, 5, [4, 0]);
run.backswing(last, 6.8, 'Last light', true);
run.pipe('Two · the loom', 7, 6, 6, [0, 0]);
run.pipe('Three · the echo', 8, 7, 7, [0, 0]);
const fourth = run.pipe('Four · the tide', 7, 5, 6, [0, 0]);
run.crossing(fourth, 'The last strand', 28, 6.8, true);
run.pipe('Five · fire', 1, 6, 12, [0, 0]);
run.pipe('Six · the bell', 7, 6, 6, [0, 0]);
const throne = run.pipe('Seven · the throne', 11, 9, 16, [0, 7]);
run.cache(throne.cross, throne.floor, 'Break the final seal', 'fan');
run.cache(run.x + 10, run.y, 'The final offering', 'wall');

export const JUNGLE_GATE_RUN_LEVEL = run.finish('Beyond the Ancient Gates');
export const ANCIENT_GATES_LENGTH = run.x - 12;
export const ANCIENT_GATES_SECTIONS = run.sections;
export const ANCIENT_GATES_CHECKPOINTS = run.checkpoints;
export const ANCIENT_GATES_DECKS = run.decks;

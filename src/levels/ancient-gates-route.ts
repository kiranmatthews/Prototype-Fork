import { CRATE_SIZE } from '../crateDimensions';
import { GateRun } from './ancient-gates-kit';
import { ferry, sentry, spring, weave, wheel } from './ancient-gates-puzzles';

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
const walk = run.flat('Offering walk', 23);
sentry(run, walk + 8, run.y, 'grunt', 'Knock the guard into the arch');
run.cache(walk + 15, run.y, 'First roll-out', 'arch');
run.pipe('Twin guardians · launch', 4, 5, 6, [4, 0]);
run.pipe('Twin guardians · catch', 6, 5, 8, [0, 6]);
run.cache(run.x + 4, run.y, 'Twin guardians · landing', 'row');

run.section('Hands of the Sun', 'sun');
// The first lift. The Sun disc stays over the low wall as the hand
// comes up to meet it. Take the return for the life, or pop out of the
// tall wall as it rises to the stationary ledge.
{
  const lift = { amp: 1.35, speed: 1.24, phase: .4 };
  run.y -= lift.amp;
  const sun = run.pipe('Low hand', 2.5, 7.5, 5.5, [6, 0], lift);
  run.backswing(sun, 5.75 + lift.amp, 'Sun disc', true);
  run.y += lift.amp;
  run.pit(run.x + .8, run.x + 2.5, sun.floor - 3, 'Under the hand');
  run.plume(sun.east, run.y, 3.2, 1);
  run.x += 2.5;
}
run.cache(run.flat('Hand to hand', 18) + 8, run.y, 'Between the hands', 'stair');
spring(run, 'Sun catcher', 13, 2.5, 22);
run.cache(run.x - .5, run.y + 6.1, 'Sun catcher · airborne medallion', 'wings', true);
run.cache(run.flat('Sun terrace', 20) + 12, run.y, 'Sun catcher · landing', 'chalice');

run.section('The Weaver', 'sun');
// Grind AFTER leaving the wall. The short strand feeds straight into
// the next pipe. The long one trades a clean roll-out for a slow save.
const first = run.pipe('Needle', 4.5, 4.5, 6, [5, 0]);
run.crossing(first, 'First strand', 14, 4.5, { intoPipe: true });
run.pipe('Shuttle', 1, 4, 10, [0, 6]);
const bench = run.flat('Weaver’s bench', 25);
sentry(run, bench + 7, run.y, 'spiker', 'Spin the shuttle');
run.cache(bench + 14, run.y, 'Loom weights', 'stair');
const second = run.pipe('Spindle', 5, 4.5, 8, [4, 0]);
// Catch low, leave high. The far end dips below the receiving platform.
run.crossing(second, 'Second strand', 28, 5, { lift: { amp: 2.5, speed: 1.65, phase: -.9 }, landingRise: .7 });
run.cache(run.flat('Thread the eye', 16.2) + 7.2, run.y, 'Weaver’s tribute', 'arch');

run.section('Echo Door', 'sun');
// The key is where the life used to be. The player can see the ghost bridge
// disappear behind the lip on the way back to open it.
const echo = run.pipe('Echo', 4, 4, 5, [5, 0]);
run.lock(echo, 'Echo door', 41, 6.1, 12);
run.cache(run.flat('The lintel', 21) + 8, run.y, 'Unlocked lintel', 'crown');
ferry(run, 'Echo pendulum', 19, 1, [
  { offset: 9.5, height: 9.6, length: 11, phase: -1.4, range: 2, rate: 1.35 },
]);
const bell = run.flat('Chime', 23);
run.cache(bell + 10, run.y, 'Echoes', 'row');
sentry(run, bell + 17, run.y, 'grunt', 'Bell keeper');

// II. JADE COURT. From wheel to water. A halo at full speed leads directly
// into a vert with no west wall. It throws the rider up above the aqueduct.
run.section('Sun Wheel', 'jade', 5);
run.ring('Sun wheel', 4);
run.cache(run.x - 13, run.y, 'Spillway seal', 'arch');
run.pipe('Aqueduct spillway', 0, 10, 13, [0, 0]);
const aqueduct = run.pipe('Aqueduct crown', 7, 5, 10, [0, 0]);
wheel(run, aqueduct, 'Water wheel', 17, 23, -26, 2);
const rest = run.flat('The cistern', 27);
run.cache(rest + 10, run.y, 'Aqueduct crown · rest', 'stair');
sentry(run, rest + 18, run.y, 'grunt', 'Dam guard');

run.section('The Hanging Gardens', 'jade');
const stair = run.pipe('Stairhead', 3.5, 6, 5, [4, 6]);
run.backswing(stair, 6.5, 'Step back for the jade fruit');
run.flat('Step to the web', 10);
weave(run, 'Jade lattice', 51, false);
const hollow = run.flat('Royal garden', 23);
run.cache(hollow + 8, run.y, 'Water lilies', 'chalice', true);
sentry(run, hollow + 15, run.y, 'bounder', 'Under the trellis');

run.section('Floodgates', 'jade', 6);
// The two pistons trade height. Enter low, pump until the inlet
// lifts above the sluice, then transfer. The sluice carries the next lip.
{
  const lift = { amp: 2.35, speed: 1.67, phase: -1.1 };
  run.y -= lift.amp;
  // Catch a full-speed coast even with the intake all the way down.
  // Falling straight to the flat kills the first pump at the far wall.
  const pump = run.pipe('Inlet', 5, 5, 10, [6, 0], lift);
  run.pit(run.x + .5, run.x + 2.5, pump.floor - 3, 'Under the inlet');
  run.plume(pump.east, run.y + 1, 3.2, 1);
  run.x += 2.5;
  run.y += .8;
  const flood = run.pipe('Sluice', 4.5, 5.5, 9, [3.5, 0], { ...lift, phase: lift.phase + Math.PI });
  run.y += 1.7;
  run.pit(run.x + .7, run.x + 2.6, flood.floor - 2, 'Under the sluice');
  run.x += 2.6;
  run.plume(flood.east, run.y, 3.2, 1);
  const quay = run.flat('Upper quay', 24);
  // A high exit can land four metres down the quay. Leave time to
  // finish the landing before the guard reaches the board.
  sentry(run, quay + 10, run.y, 'spiker', 'Hold the flood line');
  run.cache(quay + 18, run.y, 'Quayside cargo', 'arch');
}
spring(run, 'Backwash', 16, 3.7, 22);
run.cache(run.flat('Dry land', 21) + 11, run.y, 'Pearl beds', 'crown');

run.section('River of Glass', 'jade');
const water = run.pipe('Tide pool', 6, 4, 7, [4, 0]);
// A low, late pop can reach the third slab 1.58 s after the first one
// lights. Send the wave at .66 s intervals so even that exit has a
// quarter second of solid floor in hand. A late start still needs a hop.
for (let i = 0; i < 3; i++) {
  run.add({ t: 'phasepad', p: [run.x + 3.5 + i * 7, run.y, 0], s: [7, .65, 6], amp: .65,
    cycle: 6, phase: 1 - .155 - i * .11, tex: 'pavement', color: '#ffbb48', nm: `Sunstone ${i + 1}` });
  run.fruit(run.x + 3.5 + i * 7, run.y + 1.15);
}
run.pit(water.east + .8, run.x + 21, run.y, 'Under the sunstones');
run.x += 21;
run.cache(run.flat('Far bank', 20) + 8, run.y, 'Across the river', 'wall');
// The ropes trade ends above the same eddy. Leave the first as the
// second comes to meet it. Climbing buys height but loses reach.
ferry(run, 'Twin currents', 32, 1.5, [
  { offset: 8.5, height: 9, length: 11, phase: .35, range: 2.6, rate: 1.3 },
  { offset: 22.5, height: 10, length: 11, phase: .35 + Math.PI, range: 2.6, rate: 1.3 },
]);
const pool = run.flat('Driftwood', 25);
// A long release lands a metre inland. Leave a full remount before
// the patrol, then let a clean attack carry through the staircase.
sentry(run, pool + 11.5, run.y, 'grunt', 'River watch');
run.cache(pool + 19, run.y, 'River pearl', 'stair', true);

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
  run.shortcut(fork, 'The high road', 44, { amp: 1.65, speed: 1.4, phase: .1 });
  const kiln = run.pipe('Kiln', 9, 6, 10, [0, 0]);
  run.cache(kiln.cross, kiln.floor, 'Kiln tribute', 'triangle');
  const forge = run.pipe('Forge', 8, 4, 10, [0, 6]);
  run.cache(forge.cross, forge.floor, 'Forge tribute', 'crown', true);
  const merge = run.flat('Confluence', 28);
  // Both approaches ride east. Face west and hold the centre of the play plane.
  run.add({ t: 'enemy', p: [merge + 10, run.y, 0], foe: 'roadblock', yaw: 270, range: 0, speed: 0, nm: 'The ferryman' });
  run.cache(merge + 19, run.y, 'Both rivers', 'arch');
}
run.pipe('Steam vent', 3, 8, 6, [4, 6]);

run.section('The Bronze Serpent', 'ember');
// Jump the charge on the downhill. Recover the grind before the end,
// then climb between two low mines and under the middle overhang.
const fang = run.pipe('Fang', 5, 5, 6, [5, 0]);
const tooth = 21.25;
const coils = run.crossing(fang, 'Coils', 46, 11, { hurdle: tooth });
// Step down one quarter metre per metre with the actual grind line.
// A flat pair would leave the lower charge floating over the rail.
for (const [i, kind] of (['tnt', 'nitro'] as const).entries())
  run.add({ t: 'crate', p: coils(tooth + i * CRATE_SIZE, .16), kind, nm: 'Venom sacs' });
run.cache(run.flat('Serpent’s resting stone', 25) + 12, run.y, 'Shed scales', 'stair');
weave(run, 'Serpent skin', 52, true);
run.flat('Under the tail', 14);
const tail = run.pipe('Tail', 5, 5, 10, [4, 0]);
run.crossing(tail, 'Rattle', 24, 5.5, { lift: { amp: 1.7, speed: 1.7, phase: .5 }, landingRise: -.9 });
// At the crest the last metre of air used to bounce the board off
// the bottom tier. Leave room for the wheels to settle at 22 m/s.
run.cache(run.flat('Bronze landing', 16.2) + 10.5, run.y, 'Bronze teeth', 'wall');

run.section('The Bellows', 'ember');
// The second wheel powers a much taller step. Its reward is above the lip
// of the following well. A second lock guards the way out.
run.ring('Fire wheel', 5.5);
run.pipe('Furnace', 0, 12, 12, [0, 6]);
const sill = run.flat('Brass sill', 27);
sentry(run, sill + 9, run.y, 'spiker', 'Brass guard');
run.cache(sill + 17, run.y, 'Furnace charge', 'chalice');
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
  const crown = run.pipe('Counterweight · sweep', 7, 5, 7, [0, 0], lift);
  // The lift and the three bars run on different beats.
  // Use the height of the lip to intercept the descending tip.
  wheel(run, crown, 'Balance beam', 21, 21, -32, 3);
  run.cache(run.flat('Weight house', 27) + 14, run.y, 'The stone weights', 'arch');
}
const lever = run.pipe('The lever', 4, 5, 10, [4, 0]);
// Take the rail as it dips. A missed catch advances the bar about a
// third of a cycle on a full pump. The last four metres are the launch.
run.crossing(lever, 'Escapement', 31, 8.2, { lift: { amp: 3, speed: 1.68, phase: -.4 }, landingRise: 1.65 });
// At 26 m/s a charged ollie sweeps the higher row while clearing the
// bombs. A missed life is still within the finish switch's chain blast.
const hand = run.x + 4;
for (const [i, kind] of (['tnt', 'nitro'] as const).entries())
  run.add({ t: 'crate', kind, p: [hand + i * CRATE_SIZE, run.y, 0], nm: 'Second hand' });
for (const i of [-1, 0, 1])
  run.add({ t: 'crate', kind: i === 0 ? 'life' : 'wood',
    p: [hand + (i + .5) * CRATE_SIZE, run.y + 2.7, 0], nm: 'Hour hand' });
for (const [dx, dy] of [[-7, 2.6], [-4.5, 3.2], [-2, 3.85], [1, 4.2], [8, 3], [11, 1.2]])
  run.fruit(run.x + dx, run.y + dy);
run.flat('Clock face', 8.2);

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
spring(run, 'Catch the avalanche', 15, 4, 23);
run.cache(run.flat('Scree', 24) + 11, run.y, 'Buried tribute', 'arch');
ferry(run, 'Snow bridge', 20, 2, [
  { offset: 9.5, height: 11, length: 12, phase: 2.4, range: 3, rate: 1.48 },
]);
const shelf = run.flat('Summit shelf', 23);
run.cache(shelf + 11, run.y, 'Snow flowers', 'chalice');

run.section('Bridge of Stars', 'crown');
// The last long rail is launched from a spine. Coming off its end, the
// stone halo fills the frame. A high air over the last wall earns the crown.
run.pipe('Evening star', 4, 6, 6, [5, 0]);
const star = run.pipe('Morning star', 7, 5, 6, [0, 0]);
const trolley = 36.6;
const stars = run.crossing(star, 'The constellation', 61, 13, { hurdle: trolley });
// Its home sits exactly on the bar at the change of grade. The trolley
// winds up only for a rider approaching on this grind, then charges.
const [starX, starY] = stars(trolley);
sentry(run, starX, starY, 'railRider', 'Shooting star', 0, 0);
run.ring('Lunar wheel', 7);
run.pipe('The observatory', 0, 11, 14, [0, 6]);
run.cache(run.x + 6, run.y, 'Astronomer’s reward', 'crown');

// The last run chains the three signs: a high return, a turning bar
// feeding a speed line and one long transfer into the deep catch.
run.section('The Last Gate', 'crown', 12, 16);
const last = run.pipe('One · sunrise', 3.5, 7, 5, [4, 0]);
run.backswing(last, 6.8, 'Last light', true);
const loom = run.pipe('Two · the loom', 7, 6, 6, [0, 0]);
wheel(run, loom, 'Celestial spindle', 23, 23, -31, 3);
const watch = run.flat('Watch tower', 26);
sentry(run, watch + 9, run.y, 'spiker', 'Last watch');
run.cache(watch + 16, run.y, 'Break the line', 'stair');
run.y -= 2;
const ride = { amp: 2, speed: 1.29, phase: -2.1 };
run.pipe('Three · the echo', 8, 7, 7, [2, 0], ride);
const fourth = run.pipe('Four · the tide', 7, 5, 6, [0, 0], ride);
// A strong return through the tide lasts 4.87 s, almost exactly one
// piston cycle. Advance the catch by about a third of a turn each pass.
run.crossing(fourth, 'The last strand', 28, 6.8, {
  intoPipe: true, lift: { amp: 1.9, speed: 1.67, phase: Math.PI - 2.1 }, landingRise: -.7,
});
run.pipe('Five · fire', 1, 6, 12, [0, 0]);
run.pipe('Six · the bell', 7, 6, 6, [0, 0]);
const throne = run.pipe('Seven · the throne', 11, 9, 25, [0, 7]);
sentry(run, throne.cross - 6, throne.floor, 'spiker', 'Keeper of the throne');
run.cache(throne.cross + 3, throne.floor, 'Break the final seal', 'fan');
run.cache(run.x + 10, run.y, 'The final offering', 'wall');
// The automatic finish switch can choose a lateral site. Here the
// rider is confined to z = 0. Grind the three lids to light the seal.
for (const i of [-1, 0, 1])
  run.add({ t: 'crate', p: [run.x + 18 + i * CRATE_SIZE, run.y, 0],
    kind: i === 0 ? 'nitrobang' : 'wood', nm: 'The green seal' });
for (const [dx, dy] of [[14, .85], [15.8, 1.7], [18, 2], [20.2, 1.7], [22, .85]])
  run.fruit(run.x + dx, run.y + dy);

export const JUNGLE_GATE_RUN_LEVEL = run.finish('Beyond the Ancient Gates');
export const ANCIENT_GATES_LENGTH = run.x - 12;
export const ANCIENT_GATES_SECTIONS = run.sections;
export const ANCIENT_GATES_CHECKPOINTS = run.checkpoints;
export const ANCIENT_GATES_DECKS = run.decks;

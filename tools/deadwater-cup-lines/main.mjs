// The named lines through the whole of the Deadwater Cup's grey box, as a scripted rider rides them (tools/park-rider.mjs, `rideLine`). Each is put together from the ways of the districts' own lines
// (the files beside this one), so it goes where they go. A path is the way over the ground, [x, z] or [x, height, z].
import { LINES as below } from './below.mjs';
import { LINES as bite } from './bite.mjs';
import { LINES as castle } from './castle.mjs';
import { LINES as circus } from './circus.mjs';
import { LINES as hill } from './hill.mjs';
import { LINES as midway } from './midway.mjs';
import { LINES as pierhead } from './pierhead.mjs';
import { LINES as serpent } from './serpent.mjs';

const far = (a, b) => Math.hypot(a[0] - b[0], a.at(-1) - b.at(-1)), nearest = (path, to) => path.reduce((best, p, i) => far(p, to) < far(path[best], to) ? i : best, 0);
const called = (set, name) => { const line = set.find(l => l.name === name); if (!line) throw new Error(`no line is called "${name}"`); return line; };
/** One of a district's lines, under a name of its own here. */
const whole = (set, name, as = name) => ({ ...called(set, name), name: as });
/** The way of one of them from the place nearest to `from` to the one nearest to `to`, and what he does along it. (`from` and `to` are looked for in the path's own order.) */
const way = (set, name, from, to) => { const { path, cues = [] } = called(set, name), a = from ? nearest(path, from) : 0, b = to ? a + nearest(path.slice(a), to) : path.length - 1, part = path.slice(a, b + 1); return { path: part, cues: cues.filter(c => part.some(p => far(p, c.at) < 7)) }; };
/** Several ways one after the other, each a path or the way of a line. */
const lap = (name, how, ...ways) => ({ name, ...how, path: ways.flatMap(w => w.path ?? w), cues: [...how.cues ?? [], ...ways.flatMap(w => w.cues ?? [])] });

const START = { y: 24, speed: 6 }, DROP = [[0, 90], [0, 74], [0, 58], [0, 44]];
/** Through the ballroom to the east, and home up the way home to the crest. */
const HALL = [[-14, -85], [0, -84.8], [14, -85], [26, -85.6]], HOME = way(serpent, 'The way home', [37, -86.2]);
export const LINES = [
  whole(pierhead, 'The ninth arm: from the start through the sea and up the bow'),
  whole(serpent, 'The ring in one go', 'The ring: out on the Serpent, through the ballroom, and home'),
  lap('Over the wheel and home', { ...START, seconds: 50, pump: true }, DROP, way(bite, 'Over the wheel, round its west half and under the arm'), HALL, HOME),
  lap('The finals, from the start: over the hump, through the hoop, an air over the wall, and all the way back up', { ...START, speed: 8, seconds: 40, pump: true, calm: true, cues: [{ do: 'brake', at: [-60, 66], for: .9 }] },
    { path: called(serpent, 'The hump into the finals').path.slice(0, -7) }, way(circus, 'The Finals, an air over the wall, and all the way back up', [-62, 29])),
  lap('Down the street, over Mrs Squid, and over the rotten walk to the ballroom', { y: 12.8, speed: 6, seconds: 40, pump: true }, way(midway, 'Straight down the street, flat out, over the house that has just come down', null, [39.6, -13]), way(bite, 'Over Mrs Squid and on to the rotten walk', [44.8, -22])),
  lap('Into the castle, up the Winding, round its walls, and home', { ...START, seconds: 50, cues: [{ do: 'brake', at: [0, 54], for: .5 }, { do: 'pump', at: [9, 19], until: [41, 23.6] }] }, DROP, [[1, 32]], way(castle, 'Down the throat, round the Winding, round the walls, onto the way home', [8, 18]), way(serpent, 'The way home', [84.3, 49.8])),
  lap('The witch: down from the Exit, up her back, and out to the ballroom', { y: 12.85, speed: 6, seconds: 50 }, way(castle, 'The witch falls, and up her back'), way(serpent, 'The way home, backwards', [92.2, -39.1])),
  lap('Low tide: under everything, up the slab, and home', { y: 0, speed: 8, seconds: 60, cues: [{ do: 'pump', at: [22, -86.6], for: 60 }] }, way(below, 'The Undertow all the way: under everything, a brake before the bell, and up the slab to the pier\'s head', null, [15.3, -70]), [[14.9, -76], [14.8, -81], [16.4, -85], [22, -87], [29, -87]], HOME),
  lap('The lift: too fast for the Exit, off the backstop, up in the wheel, and down the first hill', { y: 24, speed: 9, seconds: 60, stands: 16, cues: [{ do: 'brake', at: [19.6, 109], for: 14.4, r: .8 }] }, way(hill, 'The loop: through the sign, off the backstop, and into the wheel'), [[19.2, 105.6], [14, 105.9], [6, 105.9], [0, 102], [0, 90], [0, 74], [0, 58], [0, 40], [0, 22]]),
  lap('Down the trapdoor, away under the pier, and up on to its head', { ...START, seconds: 50, cues: [{ do: 'brake', at: [0, 54], for: .5 }, { do: 'pump', at: [9, 19], until: [41, 23.6] }] }, DROP, [[1, 32]], way(castle, 'The trapdoor', [8, 18], [69.4, 36]), { path: [[69, 42], [64, 45.4]], cues: [{ do: 'brake', at: [68, 36], for: .6 }] }, way(below, 'The road below, from the Well to the stage', [56, 44.6], [22, -24]), [[21, -46], [21, -53.4], [19, -58.6], [16.6, -64], [15.3, -70], [15.6, -79]]),
  lap('The wire to the ship, round her, and home over her mast', { ...START, seconds: 60 }, way(serpent, 'The wire, end to end'), way(pierhead, 'Off the wire on to the hawser, round the ship and home over the mast', [45.6, -147])),
  lap('The west: down the lift hill, over the gangway, and into the finals the way the people came', { y: 24, speed: 6, seconds: 40 }, way(hill, 'Down the lift hill', null, [-93, 97.4]), [[-105, 97], [-109, 95.6], [-105, 92], [-94, 88], [-80, 85], [-66, 85]], way(hill, 'The west gangway'), way(circus, "The people's way in", [-51.4, 56])),
];

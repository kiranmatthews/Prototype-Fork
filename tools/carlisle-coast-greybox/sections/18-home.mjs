// 18 · HOMECOMING CABLE. The biggest throw of the course, on to the top of a mast; the cable that dives from there into the
// harbour; and a home run that plays one of everything without a stop: a pair right, a pair left, a rail, a gate of green
// boxes, a gap, a walker in front of a full rack, a last net with three boxes over it, a bell. The bell clears every green box
// there is on the coast, and the last of them stand in an arch behind the gate and go up before his eyes.
import { Body, C, lerp, rad, range, smooth } from '../course.mjs';
import { flight } from '../flight.mjs';
import { level, next, start } from '../path.mjs';

export const id = 'home';
const MAST = 69, QUAY = 33.5, HARBOUR = 6, WALL = 8, RUN = 170, LOW = 36, STEEP = Math.tan(rad(33)), FLAT = Math.tan(rad(10));
export function build(c) {
  const a = start(id), top = level(id), end = next(id), m = c.section(id, 'Homecoming cable', a, { lip: a + 14, mast: a + 35, land: a + 43.5, lip2: a + 50, quay: a + 95, slide: a + 120, gap: a + 120 + RUN, gap2: a + 122.4 + RUN, end });
  Object.assign(m, { pier: m.gap2 + LOW, lip3: m.gap2 + LOW + 22, wall: m.gap2 + LOW + 35 });
  c.deck('Last rest', a, m.lip, 14, top, { color: C.rest }); c.check(a + 5, top, 'Homecoming cable'); c.lip(m.lip, 14, top);
  // The mast stands straight over his head: until he is half way down the deck the camera looks up at it, and at the cable that comes down from there. (It comes and goes in six metres, and not before he has nearly left the
  // ice: the eye is thirteen metres behind him and only three over his feet, and would be under that.)
  c.part('camnode', 'Look up at the mast', a + 4.5, 0, top + 1, { cameraView: true, cameraPresentationOnly: true, cameraKeepDistance: true, cameraFollowCourse: true, s: [34, 30, 19], yaw: c.yaw(a + 5), radius: 6, cameraPosition: c.p(a - 6, 0, top + 2), cameraTarget: c.p(a + 6, 0, top + 5.2), cameraFollowDistance: 13, cameraFollowTargetHeight: 6.3 });
  m.net = [m.lip + 7, top - 1.7]; c.nets('Up the mast', [m.net], { last: [m.land, MAST], wide: 14, long: 14 });
  // The mast top. The cable begins nine metres over its right-hand side and passes its far edge at the height of his knees: he
  // steps on there, or he has caught it on the way down with Grind held, and has two boxes more. (The deck reaches two and a half metres back past the cable's head: whoever
  // brakes on his board and catches the cable with the stick still held back rides off that end of it, and comes down on his feet instead of in the sea.)
  c.deck('Mast top', m.mast, m.lip2, 12, MAST); c.mark('Run straight off', [[[m.lip2 - .7, -6], [m.lip2 - .7, 1], [m.lip2, 1], [m.lip2, -6]]], C.white, MAST);
  const foot = MAST + .95, long = 88, drop = d => d < 0 ? STEEP * d : STEEP * d - (STEEP - FLAT) * d * d / (2 * long); m.head = [m.lip2 - 12.5, 3]; m.cable = d => [m.lip2 + d, lerp(3, 0, smooth((d - 10) / 60)), foot - drop(d)];
  // Two spans with fourteen metres between them. Three red bars across the end of the first, as on a floor: a press of Jump in the last six metres, and Grind
  // pressed again, and he is on the second. Whoever only rolls off comes down on the harbour head, thirteen metres lower, and has lost two boxes and, mostly, his board.
  m.joint = [42, 56]; const low = m.low = d => { const [s, u, y] = m.cable(d); return [s, u, y + 1 - smooth((d - m.joint[1]) / 30)]; }, hang = d => d > m.joint[0] ? low(d) : m.cable(d);
  c.goldCable('Homecoming cable', range(-12.5, m.joint[0], 3.5).map(m.cable)); c.goldCable('Homecoming cable, lower span', range(m.joint[1], long, 3.5).map(low)); for (const s of [m.lip2 - 5.5, m.lip2 - 2.5]) c.arrow(s, 3, MAST, { color: C.gold });
  { const b = new Body('Jump here'); for (const [back, deep] of [[.3, .7], [2.2, .35], [3.8, .35]]) { const [s, u, y] = m.cable(m.joint[0] - back), [x, , z] = c.p(s, u); b.box([x, y - .3, z], [2.6, .16, deep], 0, C.red); } c.put(b.emit({ castShadow: false, scenerySolid: false, edgeGrinding: false })); }
  for (const [ds, nm] of [[[-7.3, -4.6], 'High on the cable'], [[10, 22, 34, 66, 79], 'On the cable']]) for (const d of ds) c.box(...hang(d), 'wood', nm);
  c.fruitLine([...[3, 6, 14, 18, 26, 30, 38].map(m.cable), ...[[43, 2], [46.5, 3.2], [50, 3.2]].map(([d, h]) => { const [s, u, y] = m.cable(d); return [s, u, y + h - .6]; }), ...[58, 61, 70, 73, 83, 86].map(low)], 'Down the cable');
  // The slow way: off the white lip, two nets, the harbour head. It lies five metres to the left of the cable all the way down.
  m.stops = [[m.lip2 + 6, 53, -3], [m.lip2 + 28, 43.5, -3], [m.quay + 6, QUAY, -2]]; c.nets('Beside the cable', m.stops.slice(0, 2), { last: m.stops[2], wide: 13, long: 13, enter: -.5 });
  c.deck('Harbour head', m.quay, m.slide, 14, QUAY);
  // The home run. He touches the ice about 28 m down it, on his board at thirty metres a second, and from there something comes every second: the pairs, the gate, the gap, the walker. On foot it takes twice as long.
  const y1 = c.slick('Home run', m.slide, m.gap, { from: QUAY, to: 15.5, wide: 14, ease: .06 }), y2 = c.slick('Home run, below the gap', m.gap2, m.pier, { from: 13.4, to: HARBOUR, wide: 14 }), at = m.slide;
  m.right = [at + 50, 2]; m.left = [at + 84, -2]; for (const [q, nm] of [[m.right, 'Right of the home run'], [m.left, 'Left of the home run']]) c.row(...q, y1(q[0]), 2, { nm });
  // On from the left pair a rail with three boxes. It lies a hand's breadth over the ice, so whoever only slides across it notices nothing; and it puts everybody who catches it on his board, at a board's pace: so
  // whoever has lost that on the way down from the mast gets it back here.
  m.rail = [at + 88, at + 111, -2.8]; c.goldCable('Harbour rail', range(m.rail[0], m.rail[1], 3.5).map(s => [s, m.rail[2], y1(s) + .25])); for (const d of [9, 14, 19]) c.box(m.rail[0] + d, m.rail[2], y1(m.rail[0] + d) + .25, 'wood', 'On the harbour rail');
  m.gate = at + 152; for (const e of [-1, 1]) c.row(m.gate, e * 3.1, y1(m.gate), ['nitro', 'nitro'], { nm: 'Last green gate' }); // (just under four metres between them, at thirty metres a second: narrower than any before, with a line of fruit down the middle to aim by)
  c.fruitLine([[26, 0], [34, .5], [42, 1], [56, .9], [64, .1], [72, -.6], [79, -1], [91, -1], [99, -.6], [107, -.2], [115, 0], [124, 0], [132, 0], [142, 0], [152, 0], [162, 0]].map(([s, u]) => [at + s, u, y1(at + s)]), 'Down the home run');
  // Dry floor, somebody in front of a full rack, and the last net.
  c.deck('Fish pier', m.pier, m.lip3, 16, HARBOUR); c.lip(m.lip3, 16, HARBOUR);
  m.skittle = [m.pier + 8.5, -1.9]; c.foe('grunt', ...m.skittle, HARBOUR, 'Last skittle walker', { range: .9, speed: 1.6 }); for (const k of [0, 1, 2]) c.row(m.skittle[0] + 4.6 + k * 1.16, m.skittle[1], HARBOUR, 2, { nm: 'The full rack' });
  // On his board he comes down five metres and a half on to it, and flies at 11.25 m/s: the three hang beside that line, half a beat apart. Whoever is on foot throws shorter and has them behind him: the
  // harbour rail is what gives him his board back.
  m.net3 = [m.lip3 + 6.5, HARBOUR - 1.7]; m.last = m.wall + 10; const [f] = c.nets('Home', [m.net3], { last: [m.last, WALL], wide: 13, long: 13 });
  for (const [i, q] of [.25, .5, .75].map(t => flight(f.bounce, { pace: 11.25 })[Math.round(t * 60)]).entries()) c.box(m.lip3 + 5.5 + q.x, 1.2, m.net3[1] + q.y + .3, 'wood', `High striker ${i + 1}`);
  // The harbour square, far wider than any deck before it, with the gate in the middle of a painted ring.
  c.deck('Harbour square', m.wall, end, 26, WALL, { color: C.rest }); m.goal = end - 11;
  for (const [r0, r1, tint] of [[3.6, 4.3, C.gold], [6.4, 6.8, C.white], [8.8, 9.2, C.gold]]) c.mark('Ring round the gate', range(0, 345, 15).map(k => [[k, r0], [k + 15, r0], [k + 15, r1], [k, r1]].map(([w, r]) => [m.goal + Math.cos(rad(w)) * r, Math.sin(rad(w)) * r])), tint, WALL);
  // The last two boxes stand in front of the gate and the bell in one row with them, close enough together for one Spin from anywhere between: the Spin that opens the way rings it as well; rung it is a steel box, so it stands clear of the way to the gate. It sets off every green box on the coast; six of them stand in an arch behind the gate, right before his eyes.
  m.parcels = [m.goal - 7.5, -.45]; c.stack(...m.parcels, WALL, 2, 'Harbour parcels'); m.bell = [m.goal - 7.5, 1.55]; c.box(...m.bell, WALL, 'nitrobang', 'The harbour bell'); c.part('gate', 'Harbour gate', m.goal, 0, WALL);
  m.arch = [[13.5, 2.5], [10.5, 5], [5.6, 7]].flatMap(([u, up]) => [-1, 1].map(e => [end + 3, e * u, WALL + up])); for (const q of m.arch) c.box(...q, 'nitro', 'Harbour fireworks');
}
/** What carries the cable: a mast beside the deck with a gold boom to the cable's head, a post under each end at the joint; and the posts of the fireworks. */
export function scenery(c) {
  const a = start(id), end = next(id), m = c.marks[id], b = new Body('Mast and cable posts', { group: c.group }), post = (s, u, y, r, colour) => { const [x, , z] = c.p(s, u); b.drum([x, -4, z], r * 1.3, r, y + 4, 8, colour); };
  // (The mast stands clear of the deck, out at the right, and ends where the boom does: whoever catches the cable high up has the whole way home before him, and nothing in front of it.)
  const [hs, hu, hy] = m.cable(-12.5); post(hs - .6, hu + 5.6, hy + .9, .7, C.white); post(hs - .6, hu + 5.6, 40, 1.1, C.rock2); { const [x, , z] = c.p(hs - .6, hu + 2.6); b.box([x, hy - .5, z], [5.8, .5, .6], 0, C.gold); }
  for (const [s, u, y] of [m.cable(m.joint[0] - .4), m.low(m.joint[1] + .4)]) post(s, u, y - .35, .42, C.rock2);
  for (const [s, u, y] of m.arch) post(s, u, y, .6, C.rock2);
  // The harbour fair: a violet wheel beside the gap, for show only, the last of all the wheels he has ridden.
  const hub = c.p(m.gap + 8, 27, 24), w = new Body('Harbour wheel', { group: c.group }), R = 13, n = 8; post(m.gap + 8, 27, 24, 1, C.rock2);
  for (let i = 0; i < n; i++) { const k = i * 360 / n, q = rad(k), at = (r, d = 0) => [hub[0] + Math.sin(q + d) * r, hub[1] + Math.cos(q + d) * r, hub[2]]; w.box(at(R / 2), [.9, R, .9], 0, C.spin2, { roll: -k }); w.box(at(R * Math.cos(Math.PI / n), Math.PI / n), [2 * R * Math.sin(Math.PI / n), .8, .8], 0, C.spin, { roll: -k - 180 / n }); w.box(at(R), [3, 2.6, 2.6], 0, i % 2 ? C.gold : C.white, { roll: -k }); }
  w.drum([hub[0], hub[1] - 1, hub[2]], 1.6, 1.6, 2, 10, C.ink); c.put(w.emit({ castShadow: false, scenerySolid: false, edgeGrinding: false, origin: hub, turning: { axis: [0, 0, 1], speed: -22 } }));
  c.put(b.emit({ castShadow: false, scenerySolid: false, edgeGrinding: false }));
}
const foe = (b, s, u) => { const [x, z] = b.plan.world(s, u); return b.level.enemies.filter(q => q.alive).map(q => [Math.hypot(q.group.position.x - x, q.group.position.z - z), q]).sort((p, q) => p[0] - q[0])[0]?.[1]; };
const side = (b, q, s) => { const p = b.plan.at(s), k = rad(p.h), o = q.group.position; return (o.x - p.x) * Math.cos(k) + (o.z - p.z) * Math.sin(k); };
/** Up behind a walker and a Spin at him. On the board that has to be begun a fifth of a second before he is there, and an ordinary hand knows about how slow it is. */
function* bowl(b, [s, u]) {
  const q = foe(b, s, u), v = () => Math.hypot(b.p.lastVelX ?? 0, b.p.lastVelZ ?? 0), off = b.miss(.04), on = () => q.alive && s - b.s < .8 + v() * (.17 + (b.hand?.late ?? 0) / 60 + off);
  yield* b.go(s - .6, () => q.alive && !b.p.freeSkate ? side(b, q, s) : u, { spin: on });
}
/** Whoever is not on the cable goes down beside it: net, net, harbour head, from wherever he fell. */
function* beside(b, m) {
  let i = Math.max(0, m.stops.findIndex(([s]) => s > b.s)), last = b.p.trampolineLaunchId; if (b.s > m.stops[2][0]) i = 2;
  yield* b.until(() => b.p.grounded && b.p.state === 'ride' && b.s > m.quay, () => { if (b.p.trampolineLaunchId !== last) { last = b.p.trampolineLaunchId; i = Math.min(2, i + 1); } return b.to(...[m.stops[i][0], m.stops[i][2]]); }, 1200, 'the harbour head');
}
/** On to the cable at the edge of the mast top, and down it. */
function* dive(b, m, caught = false) {
  if (!caught) { const on = () => ({ ...b.to(b.s + 3, 3), grind: true }); yield* b.hop(m.lip2 - .4, () => b.to(b.s + 3, 3)); for (let i = 0; i < 50 && b.p.state !== 'grind' && !(i > 5 && b.p.grounded); i++) yield on(); }
  if (b.p.state === 'grind') { // to the red bars; there he lets Grind go, jumps, and presses it again for the second span
    const v = () => Math.hypot(b.p.lastVelX ?? 0, b.p.lastVelZ ?? 0), at = m.lip2 + m.joint[0] - 2.6 + b.miss(2.8); yield* b.balance(() => b.s < at - (4 + (b.hand?.late ?? b.late)) * v() / 60);
    if (b.p.state === 'grind') { yield* b.jump({ y: 1 }); yield* b.until(i => i > 4 && (b.p.state === 'grind' || b.p.grounded), i => ({ y: 1, grind: i > 3 }), 120, 'the second span or the harbour head'); yield* b.balance(); }
  }
  if (b.s < m.quay) yield* beside(b, m); else yield* b.land(() => b.to(b.s + 6, 0));
}
function* home(b, m, all) {
  const at = m.slide;
  yield* b.go(m.right[0] + 1, 1.5); yield* b.go(m.left[0] + 1, -1.5);
  if (all) {
    const u = m.rail[2]; yield* b.go(m.rail[0] - 3, u + 1); yield* b.until(() => b.p.state === 'grind' || b.s > m.rail[0] + 10, () => ({ ...b.to(b.s + 6, u), grind: true }), 120, 'the harbour rail');
    yield* b.balance(); yield* b.land(() => b.to(b.s + 14, 0));
  }
  yield* b.go(m.gate + 3, 0); yield* b.go(m.gap2 + 12, 0); yield* b.go(m.pier + 1, m.skittle[1]);
  yield* bowl(b, m.skittle); yield* b.go(m.lip3 - 4, 0); yield* b.off(m.lip3);
  yield* b.net(() => b.plan.world(m.net3[0], 0)); yield* b.until(i => i > 2 && b.p.grounded, i => b.also({ x: b.to(b.s + 9, 0).x, y: 1 }, i, all ? [.12, .42, .72] : undefined), 420, 'the harbour square');
  yield* b.until(() => b.p.state === 'finished', i => ({ ...b.to(b.s + 5, 0), jump: b.p.freeSkate && b.p.speed < 1 && i % 60 > 20 }), 500, 'the gate'); // (a board that has come to rest starts on a press of Jump)
}
export function* ride(b, m) {
  yield* b.off(m.lip); yield* b.net(() => b.plan.world(m.net[0], 0), { held: b.held });
  // (Jump held throws him a hundred and thirty metres up and right over the mast: he comes down on the first net of the slow way.)
  if (b.held) yield* beside(b, m); else { yield* b.down(() => b.plan.world(m.land, 0)); yield* b.go(m.lip2 - 4.2, 3); yield* dive(b, m); }
  yield* home(b, m);
}
export function* boxes(b, m) {
  yield* b.off(m.lip); yield* b.net(() => b.plan.world(m.net[0], 0));
  // (On the board he would fly right over the mast: he brakes on the way, and has the stick in the middle again before he catches the cable.)
  const [x, z] = b.plan.world(m.head[0] + 5, 3), low = () => b.p.vVel < 0 && b.p.pos.y < MAST + 22;
  yield* b.until(i => i > 20 && (b.p.grounded || b.p.state === 'grind'), () => { const w = b.p.freeSkate ? b.fly(x, z, MAST + 5) : b.to(m.head[0] + 2.4, 3); return { x: w.x, y: b.p.freeSkate && low() ? Math.max(0, w.y) : w.y, grind: low() }; }, 400, 'the cable');
  yield* dive(b, m, b.p.state === 'grind'); yield* home(b, m, true);
}

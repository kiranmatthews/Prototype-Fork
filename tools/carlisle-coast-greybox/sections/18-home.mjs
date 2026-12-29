// 18 · HOMECOMING CABLE. The biggest throw of the course, on to the top of a mast; the cable that dives from there into the
// harbour; and a home run that plays one of everything without a stop: a pair right, a pair left, a rail, a gate of green
// boxes, a gap, a walker in front of a full rack, a last net, a bell. The bell clears every green box there is on the coast.
import { Body, C, lerp, rad, range, smooth } from '../course.mjs';
import { flight } from '../flight.mjs';
import { level, next, start } from '../path.mjs';

export const id = 'home';
const MAST = 69, QUAY = 33.5, HARBOUR = 6, WALL = 8, STEEP = Math.tan(rad(33)), FLAT = Math.tan(rad(10));
export function build(c) {
  const a = start(id), top = level(id), end = next(id), m = c.section(id, 'Homecoming cable', a, { lip: a + 14, mast: a + 39.2, land: a + 43.5, lip2: a + 50, quay: a + 95, slide: a + 120, gap: a + 328, gap2: a + 330.4, pier: a + 380, lip3: a + 404, wall: a + 417, end });
  c.deck('Last rest', a, m.lip, 14, top, { color: C.rest }); c.check(a + 5, top, 'Homecoming cable'); c.lip(m.lip, 14, top);
  // The mast stands straight over his head: for the first ten metres the camera looks up at it, and at the cable that comes down from there.
  c.part('camnode', 'Look up at the mast', a + 5.5, 0, top + 1, { cameraView: true, cameraPresentationOnly: true, cameraKeepDistance: true, cameraFollowCourse: true, s: [18, 12, 17], yaw: c.yaw(a + 5), radius: 4, cameraPosition: c.p(a - 6, 0, top + 2), cameraTarget: c.p(a + 6, 0, top + 6), cameraFollowDistance: 13, cameraFollowTargetHeight: 6 });
  m.net = [m.lip + 7, top - 1.7]; c.nets('Up the mast', [m.net], { last: [m.land, MAST], wide: 14, long: 14 });
  // The mast top. The cable begins nine metres over its right-hand side and passes its far edge at the height of his knees: he
  // steps on there, or he has caught it on the way down with Grind held, and has two boxes more.
  c.deck('Mast top', m.mast, m.lip2, 12, MAST); c.mark('Run straight off', [[[m.lip2 - .7, -6], [m.lip2 - .7, 1], [m.lip2, 1], [m.lip2, -6]]], C.white, MAST);
  const foot = MAST + .95, long = 88, drop = d => d < 0 ? STEEP * d : STEEP * d - (STEEP - FLAT) * d * d / (2 * long); m.head = [m.lip2 - 12.5, 3]; m.cable = d => [m.lip2 + d, lerp(3, 0, smooth((d - 10) / 60)), foot - drop(d)];
  // Two spans with fourteen metres between them. Three red bars across the end of the first, as on a floor: a press of Jump in the last six metres, and Grind
  // pressed again, and he is on the second. Whoever only rolls off comes down on the harbour head, thirteen metres lower, and has lost three boxes and no time.
  m.joint = [42, 56]; const low = m.low = d => { const [s, u, y] = m.cable(d); return [s, u, y + 1 - smooth((d - m.joint[1]) / 30)]; }, hang = d => d > m.joint[0] ? low(d) : m.cable(d);
  c.cable('Homecoming cable', range(-12.5, m.joint[0], 3.5).map(m.cable)); c.cable('Homecoming cable, lower span', range(m.joint[1], long, 3.5).map(low)); for (const s of [m.lip2 - 5.5, m.lip2 - 2.5]) c.arrow(s, 3, MAST, { color: C.gold });
  for (const [f, d0, d1] of [[m.cable, -12.5, m.joint[0]], [low, m.joint[1], long]]) { const P = range(d0, d1, 3.5).map(f), y = s => { const i = Math.max(1, P.findIndex(q => q[0] >= s - .01)), [p, q] = [P[i - 1], P[i]]; return lerp(p[2], q[2], (s - p[0]) / (q[0] - p[0])); }; c.paint('Gold of the cable', P, .5, C.gold, { y, lift: -.14, extra: { castShadow: false, solid: false } }); } // (a rail is drawn as a thin steel line, whatever its colour)
  { const b = new Body('Jump here'); for (const [back, deep] of [[.3, .7], [2.2, .35], [3.8, .35]]) { const [s, u, y] = m.cable(m.joint[0] - back), [x, , z] = c.p(s, u); b.box([x, y - .3, z], [2.6, .16, deep], 0, C.red); } c.put(b.emit({ castShadow: false, scenerySolid: false, edgeGrinding: false })); }
  for (const [ds, nm] of [[[-7.3, -4.6], 'High on the cable'], [[10, 22, 34, 65, 75, 84.5], 'On the cable']]) for (const d of ds) c.box(...hang(d), 'wood', nm);
  c.fruitLine([...[3, 6, 14, 18, 26, 30, 38].map(m.cable), ...[[43, 2], [46.5, 3.2], [50, 3.2]].map(([d, h]) => { const [s, u, y] = m.cable(d); return [s, u, y + h - .6]; }), ...[58, 61, 69, 71.5, 79, 81].map(low)], 'Down the cable');
  // The slow way: off the white lip, two nets, the harbour head. It lies five metres to the left of the cable all the way down.
  m.stops = [[m.lip2 + 6, 53, -3], [m.lip2 + 28, 43.5, -3], [m.quay + 6, QUAY, -2]]; c.nets('Beside the cable', m.stops.slice(0, 2), { last: m.stops[2], wide: 13, long: 13, enter: -.5 });
  c.deck('Harbour head', m.quay, m.slide, 14, QUAY);
  // The home run.
  const y1 = c.slick('Home run', m.slide, m.gap, { from: QUAY, to: 15.5, wide: 14, ease: .06 }), y2 = c.slick('Home run, below the gap', m.gap2, m.pier, { from: 13.4, to: HARBOUR, wide: 14 }), at = m.slide;
  m.right = [at + 60, 3]; m.left = [at + 99, -3]; for (const [q, nm] of [[m.right, 'Right of the home run'], [m.left, 'Left of the home run']]) c.row(...q, y1(q[0]), 2, { nm });
  m.rail = [at + 116, at + 146, -4.9]; c.cable('Harbour rail', range(m.rail[0], m.rail[1], 3.5).map(s => [s, m.rail[2], y1(s) + .3])); for (const d of [7, 12, 17, 22, 27]) c.box(m.rail[0] + d, m.rail[2], y1(m.rail[0] + d) + .3, 'wood', 'On the harbour rail');
  c.decal('Under the harbour rail', range(m.rail[0] - 6, m.rail[1] - 2, 2).map(s => [[s, m.rail[2] - .35], [s, m.rail[2] + .35], [s + 2.02, m.rail[2] + .35], [s + 2.02, m.rail[2] - .35]]), C.gold, { y: y1, lift: .07 });
  m.gate = at + 190; for (const e of [-1, 1]) c.row(m.gate, e * 3.6, y1(m.gate), ['nitro', 'nitro'], { nm: 'Last green gate' });
  c.fruitLine([[24, 0], [32, .2], [40, 1], [50, 1.9], [66, 1.7], [74, .6], [82, -.7], [90, -1.6], [106, -1.7], [116, -1], [126, -.3], [136, 0], [146, 0], [158, 0], [170, 0], [182, 0], [190, 0], [198, 0]].map(([s, u]) => [at + s, u, y1(at + s)]), 'Down the home run');
  m.kerb = [m.gap2 + 32, -3]; c.row(...m.kerb, y2(m.kerb[0]), 2, { nm: 'Under the last kerb' });
  // Dry floor, somebody in front of a full rack, and the last net.
  c.deck('Fish pier', m.pier, m.lip3, 16, HARBOUR); c.lip(m.lip3, 16, HARBOUR);
  m.skittle = [m.pier + 9.5, -1.9]; c.foe('grunt', ...m.skittle, HARBOUR, 'Last skittle walker', { range: .9, speed: 1.6 }); for (const k of [0, 1, 2]) c.row(m.skittle[0] + 4.6 + k * 1.16, m.skittle[1], HARBOUR, 2, { nm: 'The full rack' });
  m.net3 = [m.lip3 + 6.5, HARBOUR - 1.7]; m.last = m.wall + 10; const [f] = c.nets('Home', [m.net3], { last: [m.last, WALL], wide: 13, long: 13 });
  // He comes off the cable on his board, five metres and a half on to the net, and flies at 11.25 m/s: the three hang beside that line, half a beat apart. Whoever came down on foot throws shorter and has them behind him.
  for (const [i, q] of [.25, .5, .75].map(t => flight(f.bounce, { pace: 11.25 })[Math.round(t * 60)]).entries()) c.box(m.lip3 + 5.5 + q.x, 1.2, m.net3[1] + q.y + .3, 'wood', `High striker ${i + 1}`);
  c.deck('Harbour wall', m.wall, end, 16, WALL, { color: C.rest });
  // The last pile stands in front of the gate and the bell in one row with it, so that the Spin that opens the way rings it as well. It sets off every green box on the coast, and he sees the four on their posts go up.
  m.parcels = [end - 15, -.75]; c.pile(...m.parcels, WALL, 2, 'Harbour parcels'); m.bell = [end - 15, 1.3]; c.box(...m.bell, WALL, 'nitrobang', 'The harbour bell'); c.part('gate', 'Harbour gate', end - 8, 0, WALL);
  for (const e of [-1, 1]) { for (const k of [0, 1]) c.box(end - 10 + k * 7, e * 11.5, WALL + 3 + k * 2, 'nitro', 'Harbour fireworks'); }
}
/** What carries the cable: a mast from the sea past the deck to the cable's head, a post under each end at the joint, one more before the harbour; and the posts of the fireworks. */
export function scenery(c) {
  const a = start(id), end = next(id), m = c.marks[id], b = new Body('Mast and cable posts', { group: c.group }), post = (s, u, y, r, colour) => { const [x, , z] = c.p(s, u); b.drum([x, -4, z], r * 1.3, r, y + 4, 8, colour); };
  const [hs, hu, hy] = m.cable(-12.5); post(hs - .6, hu + 1.5, hy + 5, .7, C.white); post(hs - .6, hu + 1.5, 40, 1.1, C.rock2); { const [x, , z] = c.p(hs - .6, hu + .75); b.box([x, hy - .5, z], [2.4, .5, .6], 0, C.gold); b.box([x + .75, hy + 5.4, z], [2.6, 1.6, .25], 0, C.red); }
  for (const [s, u, y] of [m.cable(m.joint[0] - .4), m.low(m.joint[1] + .4)]) post(s, u, y - .35, .42, C.rock2);
  for (const e of [-1, 1]) for (const k of [0, 1]) post(end - 10 + k * 7, e * 11.5, WALL + 3 + k * 2, .6, C.rock2);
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
  yield* b.go(m.right[0] + 1, 2.7); if (all) yield* b.go(m.left[0] + 1, -2.7);
  if (all) {
    const u = m.rail[2]; yield* b.go(m.rail[0] - 6, u); yield* b.until(() => b.p.state === 'grind' || b.s > m.rail[0] + 10, () => ({ ...b.to(b.s + 6, u), grind: true }), 120, 'the harbour rail');
    yield* b.balance(); yield* b.land(() => b.to(b.s + 14, -3));
  }
  yield* b.go(m.gate + 3, 0, { ahead: 12 }); yield* b.go(m.gap2 + 12, 0); if (all) yield* b.go(m.kerb[0] + 1, -2.9); yield* b.go(m.pier + 1, m.skittle[1]);
  yield* bowl(b, m.skittle); yield* b.go(m.lip3 - 4, 0); yield* b.off(m.lip3);
  yield* b.net(() => b.plan.world(m.net3[0], 0)); yield* b.until(i => i > 2 && b.p.grounded, i => b.also({ x: b.to(b.s + 9, 0).x, y: 1 }, i, all ? [.12, .42, .72] : undefined), 420, 'the harbour wall'); 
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
  yield* b.until(i => i > 20 && (b.p.grounded || b.p.state === 'grind'), () => ({ ...b.to(m.head[0] + 2.4, 3), grind: b.p.vVel < 0 && b.p.pos.y < MAST + 22 }), 400, 'the cable');
  yield* dive(b, m, b.p.state === 'grind'); yield* home(b, m, true);
}

// 7 · TIDE DIAL. The dial stands up: a wheel as high as a house, with six gondolas that hang level in it. It turns towards the sea, so one
// comes up in front of the quay every two and a quarter seconds, lifts him over the top and sets him down on the far side. Whichever he hops for takes
// him: too low and he drops into it, too high and he hangs on its edge and climbs up. A gondola is open behind and has a low side in front and to the left and
// right: he can lean on it, and nobody runs or slides off. On the way boxes are held out to him, left, right, left. What he has to choose is the moment to get off:
// from the top the far quay lies below him, and he hops when it looks near.
// Who does not get off goes down behind the quay: more boxes there, then over the side on to a net. It throws him up to the quay, and whoever holds Jump on it up to the perch with the life.
import { BOX, Body, C, Solid, n2, rad, shade } from '../course.mjs';
import { level, next, slideAt, start } from '../path.mjs';

export const id = 'dial';
const N = 6, BEAT = 2.25, R = 13, WIDE = 5.8, LONG = 6.5, REACH = R + LONG / 2 + 1.1; // (the docks stand 1.1 m clear of the sweep)
const EDGE = 2.4, SIDE = 3.78; // how far over he stands when he leans on the side of a gondola, and the middle of a box held out to it: a Spin reaches it from there, and it stands a hand's breadth outside the rim
const TURN = 360 / N / BEAT; // degrees a second: 26.7, and 6 m/s at the rim
const NET = 15.6, PERCH = 46; // the net behind the wheel throws him to 40 (44 with a press of Jump in the air), and to 54 with Jump held
export function build(c) {
  const a = start(id), top = level(id), near = a + 14, hub = near + REACH, far = hub + REACH, axle = top + .4 * R, quay = 30.6, stage = far - 2.1; // measured: a dock .4 r under the axle lets him board whatever comes; off a deck on to a quay .57 r over it the hop is there for more than a second, and his hands on the edge for a little longer
  const slide = slideAt(id), end = next(id), out = level('pinwheel'), m = c.section(id, 'Tide dial', a, { near, hub, far, axle, quay, stage, slide, end, top });
  c.deck('Dial quay', a, near, 12, top, { color: C.rest }); c.check(a + 5, top, 'Tide dial');
  c.lip(near, 7, top, { jump: true });
  m.decks = wheel(c, hub, axle);
  // The wheel stands eighteen metres over the quay: for the first eight the camera looks level, and the whole of it is in the picture. Then it comes up again, to show the decks rising in front of the lip.
  c.put({ t: 'camnode', nm: 'The whole dial', cameraView: true, cameraPresentationOnly: true, cameraKeepDistance: true, cameraFollowCourse: true, p: c.p(a + 2, 0, top + 2), s: [20, 14, 19], yaw: c.yaw(a + 2), radius: 5,
    cameraPosition: c.p(a - 6, 0, top + 4.6), cameraTarget: c.p(a + 4, 0, top + 5.6), cameraFollowDistance: 10, cameraFollowTargetHeight: 5.6 });

  // Whoever stays on goes down behind the quay, and the next gondola comes over the top just where the camera would be, seven metres over him: there it follows low behind him.
  { const y = axle - 3.4, s = hub + 12; c.put({ t: 'camnode', nm: 'Down behind the quay', cameraView: true, cameraPresentationOnly: true, cameraKeepDistance: true, cameraFollowCourse: true, p: c.p(s, 0, y), s: [9, 21, 14], yaw: c.yaw(s), radius: 2.2,
    cameraPosition: c.p(s - 7, 0, y + 5), cameraTarget: c.p(s, 0, y + 2.4), cameraFollowDistance: 7.4, cameraFollowTargetHeight: 2.4 }); }

  // Boxes held out to him, just clear of the wheel: who leans on the side of the gondola there takes them with one Spin, and who stays in the middle is never touched.
  // Left on the way up, right before the top, left after it, a second and three quarters from one to the next; and right again behind the quay.
  held(c, 'On the way up', hub - 12.5, -1, axle + 2.4, 3); held(c, 'Before the top', hub - 5.6, 1, axle + 11.3, 2, 2.2); held(c, 'After the top', hub + 4, -1, axle + 11.9, 2); held(c, 'Behind the quay', hub + 12.2, 1, axle - 6.2, 3, .25);

  // Fruit where he has his chest, half a second apart: from the quay it draws the way over the top, a little to the left, the right and the left again. Three more hang where the gondola goes down behind the quay.
  const chest = (q, u) => c.p(hub - Math.cos(rad(q)) * R, u, axle + Math.sin(rad(q)) * R + 1.4);
  c.fruit(Array.from({ length: 12 }, (_, i) => -15 + 13.33 * i).map(q => chest(q, -1.3 * Math.cos(rad((q - 10) * 3.6)))), 'Over the top'); c.fruit([158, 171, 184].map((q, i) => chest(q, .5 + i * .5)), 'Behind the quay');

  // One net, behind the wheel on the right: for whoever stayed on past the quay, and for whoever dares to hop off over the side at the top (it lies 20.6 m under the gondola there, and with his hop on top of that he
  // falls 23: from 24 on he would lie on the net instead of being thrown). A plain throw puts him on the far quay; with Jump held he comes up to the perch, and that is the only way there.
  m.net = [hub + 6, 9.8]; c.net('Behind the dial', m.net[0], NET, { u: m.net[1], wide: 10.4, long: 13, bounce: 40.5, low: true });
  m.perch = [far + 6.4, 13.2]; perch(c, ...m.perch); c.arc(m.net[0], NET, m.net[1], ...m.perch, 40.5, { held: true, step: 20 });

  // The far quay reaches out to the wheel with a thin stage: up there the gondolas swing by two metres farther in than at the height of the axle, and every metre the edge is nearer is a tenth of a second more to hop in.
  c.deck('Far quay', far, slide, 16, quay); c.deck('Landing stage', stage, far, 8, quay, { thick: .7, color: C.rest });
  shelves(c, m, out);
}

/** The wheel. The gondolas are movers on a circle; rims and spokes are one mesh that turns with them on the level's own clock. */
function wheel(c, s, y) {
  const h = ((Math.round(c.plan.at(s).h / 90) % 4) + 4) % 4, w = n2(rad(TURN) * 1000) / 1000, names = [];
  for (let i = 0; i < N; i++) { // `q`: how far past the top it stands at the start, going forward
    const q = 2 * Math.PI * i / N, nm = `Dial deck ${i + 1}`; names.push(nm);
    const motion = h % 2 ? { axis: 'z', orbit: [R, R], speed: h === 1 ? -w : w, phase: h === 1 ? Math.PI / 2 - q : Math.PI / 2 + q } : { axis: 'x', orbit: [R, R], speed: h === 0 ? -w : w, phase: h === 0 ? -q : q };
    gondola(c, nm, s, y, motion, i % 2 ? shade(C.machine, -.16) : C.machine);
  }
  // Rims just outside the gondolas. Every other piece is white, so that nobody can mistake which way it turns.
  const [x, , z] = c.p(s, 0), g = c.group, a = rad(c.plan.at(s).h), f = [Math.sin(a), -Math.cos(a)], r = [Math.cos(a), Math.sin(a)], b = new Body('Dial · rims and spokes', { group: g }), n = 24, pt = (q, k, u) => [x + f[0] * Math.sin(q) * k + r[0] * u, y + Math.cos(q) * k, z + f[1] * Math.sin(q) * k + r[1] * u];
  const bar = (p, q, wide, deep, u, colour) => { const l = Math.hypot(...p.map((k, i) => k - q[i])), t = p.map((k, i) => (k - q[i]) / l), e = [r[0], 0, r[1]], o = [t[1] * e[2] - t[2] * e[1], t[2] * e[0] - t[0] * e[2], t[0] * e[1] - t[1] * e[0]], v = [];
    for (const end of [p, q]) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) v.push(end.map((k, d) => k + e[d] * i * wide / 2 + o[d] * j * deep / 2)); b.add(v, [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0], colour); };
  for (const u of [-3.1, 3.1]) {
    for (let i = 0; i < n; i++) bar(pt(2 * Math.PI * i / n, R - .3, u), pt(2 * Math.PI * (i + 1) / n, R - .3, u), .14, .55, u, Math.floor(i / 2) % 2 ? C.white : C.spin2);
    for (let i = 0; i < N; i++) { const q = 2 * Math.PI * i / N; bar(pt(q, 1, u), pt(q, R - .4, u), .14, .4, u, C.spin); bar(pt(q, R - 1, u), pt(q, R + .4, u), .18, 1, u, C.gold); }
  }
  bar(pt(0, 0, -4.2), pt(0, 0, 4.2), 1.3, 1.3, 0, C.spin2);
  c.put(b.emit({ castShadow: false, scenerySolid: false, edgeGrinding: false, origin: [x, y, z], turning: { axis: [r[0], 0, r[1]], speed: -TURN } }));
  const legs = new Body('Dial · legs', { group: g });
  for (const u of [-3.7, 3.7]) for (const e of [-1, 1]) { const foot = [x + f[0] * e * 9 + r[0] * u, -6, z + f[1] * e * 9 + r[1] * u], head = pt(0, 0, u), d = [foot[0] - head[0], foot[1] - head[1], foot[2] - head[2]], v = []; for (const [p, k] of [[foot, .55], [head, .35]]) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) v.push([p[0] + f[0] * i * k * 1.3 + r[0] * j * .3, p[1], p[2] + f[1] * i * k * 1.3 + r[1] * j * .3]); legs.add(v, [0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7, 4, 5, 6, 4, 6, 7].flatMap((q, i, l) => i % 3 ? [] : [l[i], l[i + 2], l[i + 1]]), C.rock2); }
  c.put(legs.emit({ castShadow: false, scenerySolid: false, edgeGrinding: false, doubleSided: true }));
  return names;
}
/** One of the six decks: open behind, where he comes in, and a low side in front and to the left and right (.45 m: it holds whoever runs on or steps aside, and he hops over it when he wants to). */
function gondola(c, nm, s, y, motion, colour) {
  const m = new Solid(1), x = WIDE / 2, z = LONG / 2, e = .4, q = (a, b, k, d) => [[a, k], [b, k], [b, d], [a, d]];
  m.plate(q(-x, x, -z, z), colour, undefined, { bands: [[q(-x, x, z - e, z), C.trim], [q(-x, x, -z, z - e), colour]] });
  for (const k of [-1, 1]) m.plate(k < 0 ? q(-x - .02, -x + .3, -z - .02, z + .02) : q(x - .3, x + .02, -z - .02, z + .02), C.trim, C.trim, { rise: .45 }); m.plate(q(-x + .3, x - .3, -z - .02, -z + .3), C.trim, C.trim, { rise: .45 });
  c.machine(nm, s, y, m, motion);
}
/** Boxes on a plate that a mast holds out to the wheel from three metres farther off, so that no post stands in his face (`off`: this near, where there is a net behind it). Only the boxes are there to be touched: mast and plate are dark and small, nobody may take them for a floor. */
function held(c, nm, s, e, foot, count, off = 3) {
  const b = new Body(`${nm} · mast`, { group: c.group }), u = e * SIDE, turn = -c.plan.at(s).h, [x, , z] = c.p(s, u), [X, , Z] = c.p(s, u + e * off), [p, , q] = c.p(s, u + e * off / 2);
  b.drum([X, -6, Z], .42, .26, foot + 5.7, 8, C.rock2); b.box([x, foot - .15, z], [1.1, .3, 1.1], turn, C.ink); if (off > 1) b.box([p, foot - .5, q], [off + .5, .4, .4], turn, C.rock2);
  c.put(b.emit({ castShadow: false, scenerySolid: false, edgeGrinding: false })); c.stack(s, u, foot, count, nm);
}
/** The perch: gold, because it is a reward, on a post of its own out of the sea. The life stands on two boxes, or the floor would hide it from the quay 28 m below, and all three to the side of where he comes down: one Spin takes them. */
function perch(c, s, u) {
  const w = 3, q = (a, b, k, d) => [[a, k], [b, k], [b, d], [a, d]], m = new Solid(.8).plate(q(-w, w, -w, w), C.rest, C.gold, { bands: [[q(-w, w, -w, -w + .5), C.gold], [q(-w, w, w - .5, w), C.gold], [q(-w, -w + .5, -w + .5, w - .5), C.gold], [q(w - .5, w, -w + .5, w - .5), C.gold], [q(-w + .5, w - .5, -w + .5, w - .5), C.rest]] }), [x, , z] = c.p(s, u), b = new Body('Perch over the dial · post', { group: c.group });
  c.put({ t: 'mesh', nm: 'Perch over the dial', p: [x, PERCH - .4, z], yaw: c.yaw(s), ...m.data(), s: undefined, tex: 'solid', color: '#ffffff', flatShading: true, solidSides: true, edgeGrinding: false });
  b.drum([x, -6, z], .8, .45, PERCH + 5.2, 8, C.rock2); c.put(b.emit({ castShadow: false })); c.row(s, u + 1.9, PERCH, 2, { along: true, nm: 'On the perch' }); c.box(s, u + 1.9, PERCH + BOX, 'life', 'On the perch');
}

/** Three shelves. Down a flight of ice, level for half a second with boxes to Spin at, off its edge with a little air, and the next flight. */
function shelves(c, m, out) {
  const F = m.flights = [[0, 20.5, 28, m.quay, 26.1], [28, 48.5, 56, 24.9, 20.8], [56, 77, 86, 19.6, out]], wide = 13, lean = c.lean(m.slide, m.end); m.bank = lean;
  m.ice = F.map(([a, foot, b, hi, lo], i) => { // [begins, foot of the slope, edge of the shelf, height, height of the shelf]
    const A = m.slide + a, B = m.slide + b, l = foot - a, k = .16, g = 1 / (1 - k), fall = t => t < k ? g * t * t / (2 * k) : t > 1 - k ? 1 - g * (1 - t) ** 2 / (2 * k) : g * (t - k / 2), y = s => { const t = (s - A) / l; return t <= 0 ? hi : t >= 1 ? lo : hi + (lo - hi) * fall(t); };
    c.slick(`Shelf ${i + 1}`, A, B, { from: (hi - lo) * (b - a) / l * g, to: 0, y, wide, bank: lean, pace: 20 }); // (`from`, `to`: as steep as the flight itself, for the pull of the ice)
    if (i < 2) c.decal('Edge of the shelf', [[[B - .7, -wide / 2], [B - .7, wide / 2], [B, wide / 2], [B, -wide / 2]]], C.white, { y: (s, u) => y(s) - Math.tan(rad(lean(s))) * u, lift: .05 }); return y;
  });
  // Two at the left on the first shelf, two at the right on the second (the near one of each is on his way, the other for whoever leans out), two in the middle of the third.
  m.rows = [[m.slide + 23, -3.2, 'On the first shelf'], [m.slide + 51, 3.2, 'On the second shelf'], [m.slide + 79, 0, 'On the third shelf']];
  m.rows.forEach(([s, u, nm], i) => c.pack(s, u, m.ice[i], { rows: [2], bank: lean, nm }));
  c.fruitLine([[3, 0], [8, -.3], [13, -1], [18, -1.8], [33, -1.4], [37, 0], [41, 1.2], [45, 1.8], [61, 1.6], [65, .8], [69, .2], [73, 0]].map(([s, u]) => { const i = s < 28 ? 0 : s < 56 ? 1 : 2, S = m.slide + s; return [S, u, m.ice[i](S) - Math.tan(rad(lean(S))) * u]; }), 'Left, right and through the middle');
}

// (Angles in a ride are where he sees the deck stand; a Spin at one is the press at the box that is there.)
/** Where a deck stands, in degrees: 0 level with the axle on the near side, 90 at the top, 180 level again on the far side. `ahead`: seconds from now. */
const angle = (b, m, deck, ahead = 0) => { const q = b.mover(deck), at = b.plan.station(q.mesh.position.x, q.mesh.position.z, m.hub), i = b.plan.at(at), h = rad(i.h), s = at + (q.mesh.position.x - i.x) * Math.sin(h) - (q.mesh.position.z - i.z) * Math.cos(h); return ((Math.atan2(q.mesh.position.y + .5 - m.axle, m.hub - s) * 180 / Math.PI + TURN * ahead + 90) % 360 + 360) % 360 - 90; };
const spot = (b, deck, l, u) => b.spot(b.mover(deck), u, -l, .05); // `l` metres before its middle, `u` to its right
/** Off the quay into whichever gondola is coming up. He goes when one will be a little under him as he comes down, and rides with it. */
function* aboard(b, m) {
  yield* b.go(m.near - 4.4, 0);
  let deck; yield* b.wait(() => deck = m.decks.find(q => { const k = angle(b, m, q, 1); return k > -50 && k < -20; }));
  yield* b.hop(m.near, () => b.to(m.near + 6, 0)); yield* b.land(() => b.toward(...spot(b, deck, 0, 0)));
  return deck;
}
/** Stands at a place of the deck until it has turned that far (`u` beyond `EDGE`: he leans on the side); `spinAt`: a Spin when it comes by that angle. He lets go of the stick in time to stop where he means to. */
function* stay(b, m, deck, l, u, until, spinAt) {
  const x = Math.min(b.miss(.35) * (Math.sign(u) || 1), EDGE - Math.abs(u)) * (Math.sign(u) || 1), z = b.miss(.35), when = [spinAt ?? []].flat(), q = b.mover(deck); let left = 0, air = 0; // (he sees the side)
  yield* b.until(() => angle(b, m, deck) >= until, () => {
    if (when.length && angle(b, m, deck) >= when[0]) { when.shift(); left = 4; } if (b.p.grounded) air = 0; else if (++air > 12) throw FELL;
    const [X, Z] = spot(b, deck, l + z, u + x), k = .16, d = q.lastDelta; return { ...b.toward(X - (b.p.lastVelX - d.x * 60) * k, Z - (b.p.lastVelZ - d.z * 60) * k, { full: .8, dead: .1 }), spin: left-- > 0 };
  }, 500, 'the turn of the dial');
}
const FELL = Error('fell off the dial');
/** Left, right and left again with a Spin at each. */
function* over(b, m, deck) { yield* stay(b, m, deck, 0, -EDGE, 26, 8); yield* stay(b, m, deck, 0, EDGE, 72, 60); yield* stay(b, m, deck, .4, -EDGE, 112, 102); }
/** On to the net behind the wheel, and up to the quay. */
function* thrown(b, m, held) { const net = () => b.plan.world(m.net[0] + 1.5, m.net[1] - 1); yield* b.net(net, { held }); }
/** Down the shelves. (On the board the stick stays still while he is off the ice: held aside it would spin the board, and half a spin is a wipeout.) */
function* down(b, m) {
  for (const [s, u] of [[m.slide + 1, -.6], [m.slide + 24.5, -2.1], [m.slide + 52.5, 2.1], [m.end + 3, 0]]) for (const w of b.go(s, u)) yield b.p.freeSkate && !b.p.grounded ? { y: 1, spin: false } : w;
}
export function* ride(b, m) {
  try {
    const deck = yield* aboard(b, m), board = b.p.freeSkate; if (!board) yield* over(b, m, deck); yield* stay(b, m, deck, 2.2, 0, board ? 130 : 141); // (on the board he keeps still in the middle, and a board that has come to a stand needs a long press to get away)
    yield* b.jump(() => b.to(m.far + 4, 0), board ? 26 : 3); yield* landed(b, m, () => b.to(m.far + 4, 0));
  } catch (e) { if (e !== FELL) throw e; yield* thrown(b, m, b.held); yield* b.down(() => b.plan.world(m.far + 4, 3), { held: b.held }); }
  yield* down(b, m);
}
/** On to the far quay, or not. */
function* landed(b, m, aim) { yield* b.until(i => i > 12 && b.p.grounded && b.p.surfaceName === 'platform', i => { if (b.p.pos.y < m.quay - 5 && b.p.vVel < -20) throw FELL; return aim(); }, 200, 'the far quay'); }
/** Over the top as anybody does, but not off at the quay: down behind it, the stack there, over the side on to the net, up to the perch with Jump held, and off it to the quay. */
export function* boxes(b, m) {
  const deck = yield* aboard(b, m); yield* over(b, m, deck); yield* stay(b, m, deck, 0, EDGE, 208, [188, 202]);
  yield* b.jump(() => b.toward(...b.plan.world(m.net[0] + 1.5, m.net[1] - 1))); yield* thrown(b, m, true);
  const [s, u] = m.perch, near = () => b.to(s, u + .9); yield* b.down(() => b.plan.world(s, u - .5), { held: true }); yield* b.until(() => Math.hypot(b.s - s, b.u - u - .9) < .35, near, 120, 'the boxes on the perch'); yield* b.hold(() => ({ ...near(), spin: true }), 4);
  yield* b.until(() => b.p.pos.y < PERCH - 2, () => b.to(m.perch[0] + .5, 3), 200, 'the edge of the perch'); yield* b.down(() => b.plan.world(m.perch[0], 3));
  yield* b.go(m.slide, -1.5); yield* b.go(m.slide + 24.5, -3.2); yield* b.go(m.slide + 52.5, 3); yield* b.go(m.end + 3, -.3);
}

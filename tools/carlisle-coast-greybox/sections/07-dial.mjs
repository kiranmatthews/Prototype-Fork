// 7 · TIDE DIAL. The dial stands up: a wheel as high as a house, with six decks that hang level in it. It turns towards the sea,
// so a deck comes up in front of the quay every two and a half seconds, lifts him over the top and sets him down on the far side.
// Whichever deck he hops for takes him: too low and he drops on to it, too high and he hangs on its edge and climbs up. What he
// has to choose is the moment to get off: from the top the far quay lies below him, and he hops when it looks near.
// Boxes stand still beside the way of the decks, left, right, left. Who stays on past the quay goes down behind it: more boxes
// there, and a net to the side that throws him back up to the quay. The same nets catch whoever steps off a deck.
import { Body, C, n2, rad, shade } from '../course.mjs';
import { level, next, slideAt, start } from '../path.mjs';

export const id = 'dial';
const N = 6, BEAT = 2.5, R = 13, WIDE = 6, LONG = 6.5, REACH = R + LONG / 2 + 1.1; // (the docks stand 1.1 m clear of the sweep)
const SIDE = 3.78; // the middle of a box beside a deck: a hand's breadth outside the rim
const TURN = 360 / N / BEAT; // degrees a second: 24, and 5.4 m/s at the rim
export function build(c) {
  const a = start(id), top = level(id), near = a + 14, hub = near + REACH, far = hub + REACH, axle = top + .4 * R, quay = 30.6; // measured: a dock .4 r under the axle lets him board whatever comes; off a deck on to a quay .57 r over it the hop is there for nine tenths of a second, and his hands on the edge for a little longer
  const slide = slideAt(id), end = next(id), out = level('pinwheel'), m = c.section(id, 'Tide dial', a, { near, hub, far, axle, quay, slide, end, top });
  c.deck('Dial quay', a, near, 12, top, { color: C.rest }); c.check(a + 5, top, 'Tide dial');
  c.lip(near, 7, top, { jump: true });
  m.decks = wheel(c, hub, axle);
  // The wheel stands eighteen metres over the quay: for the first eight the camera looks level, and the whole of it is in the picture. Then it comes up again, to show the decks rising in front of the lip.
  c.put({ t: 'camnode', nm: 'The whole dial', cameraView: true, cameraPresentationOnly: true, cameraKeepDistance: true, cameraFollowCourse: true, p: c.p(a + 2, 0, top + 2), s: [20, 14, 19], yaw: c.yaw(a + 2), radius: 5,
    cameraPosition: c.p(a - 6, 0, top + 4.6), cameraTarget: c.p(a + 4, 0, top + 5.6), cameraFollowDistance: 10, cameraFollowTargetHeight: 5.6 });

  // Boxes on masts, close beside the way of the decks: from half a metre inside the edge a Spin reaches them, and whoever stays in the middle is never
  // touched. Left on the way up, right before the top, left after it, about two seconds from one to the next; and right again behind the quay.
  const mast = (nm, s, e, foot, kinds, more = 0) => { stand(c, nm, hub + s, e * SIDE, axle + foot, kinds, more); };
  mast('On the way up', -12.5, -1, 2.4, 3); mast('Before the top', -5.6, 1, 11.3, 2); mast('After the top', 4, -1, 11.9, 2, 1); mast('Behind the quay', 12, 1, -7.4, 3);

  // Fruit where a rider in the middle of a deck has his chest, half a second apart: from the quay it draws the way over the top.
  c.fruit(Array.from({ length: 12 }, (_, i) => rad(-12 + 13 * i)).map(q => c.p(hub - Math.cos(q) * R, 0, axle + Math.sin(q) * R + 1.4)), 'Over the top');

  // Nets for whoever steps off, two on each side, so high that no fall on to them is as long as the 24 m that end in a wipeout: one beside the way up,
  // and one behind it that throws him up to the far quay. Together they take as long as the wheel, but there are no boxes on that road.
  m.nets = [];
  for (const u of [-9.7, 9.7]) for (const [i, [s, y, bounce]] of [[hub - 9.5, 12, 48], [hub + 5.5, 13.7, 50]].entries()) { c.net(`${u < 0 ? 'Left' : 'Right'} of the dial · ${i + 1}`, s, y, { u, wide: 10.4, long: 13, bounce, low: true }); m.nets.push([s, u]); }

  c.deck('Far quay', far, slide, 16, quay); c.pile(far + 8, 0, quay, 2, 'Far quay');
  shelves(c, m, out);
}

/** The wheel. The decks are movers on a circle; rims and spokes are one mesh that turns with them on the level's own clock. */
function wheel(c, s, y) {
  const h = ((Math.round(c.plan.at(s).h / 90) % 4) + 4) % 4, w = n2(rad(TURN) * 1000) / 1000, names = [];
  for (let i = 0; i < N; i++) { // `q`: how far past the top it stands at the start, going forward
    const q = 2 * Math.PI * i / N, nm = `Dial deck ${i + 1}`; names.push(nm);
    const motion = h % 2 ? { axis: 'z', orbit: [R, R], speed: h === 1 ? -w : w, phase: h === 1 ? Math.PI / 2 - q : Math.PI / 2 + q } : { axis: 'x', orbit: [R, R], speed: h === 0 ? -w : w, phase: h === 0 ? -q : q };
    c.carriage(nm, s, y, [WIDE, LONG], motion, { colour: i % 2 ? shade(C.machine, -.16) : C.machine });
  }
  // Rims just outside the decks. Every other piece is white, so that nobody can mistake which way it turns.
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
/** A stack on a mast out of the sea, `more` boxes beside it down the way: only the boxes are there to be touched. Mast and plate are dark and small: nobody may take them for a floor. */
function stand(c, nm, s, u, foot, count, more) {
  const b = new Body(`${nm} · mast`, { group: c.group }), e = Math.sign(u), [x, , z] = c.p(s + more * .58, u + e * .25);
  b.drum([x, -6, z], .42, .26, foot + 5.7, 8, C.rock2); b.box([x, foot - .15, z], [1.1, .3, 1.1 + more * 1.15], -c.plan.at(s).h, C.ink);
  c.put(b.emit({ castShadow: false, scenerySolid: false, edgeGrinding: false }));
  c.stack(s, u, foot, count, nm); for (let i = 1; i <= more; i++) c.box(s + i * 1.152, u, foot, 'wood', nm);
}

/** Three shelves. Down a flight of ice, level for half a second with a row to Spin at, off its edge with a little air, and the next flight. */
function shelves(c, m, out) {
  const F = m.flights = [[0, 20.5, 28, m.quay, 26.1], [28, 48.5, 56, 24.9, 20.8], [56, 77, 86, 19.6, out]], wide = 13, lean = c.lean(m.slide, m.end); m.bank = lean;
  m.ice = F.map(([a, foot, b, hi, lo], i) => { // [begins, foot of the slope, edge of the shelf, height, height of the shelf]
    const A = m.slide + a, B = m.slide + b, l = foot - a, k = .16, g = 1 / (1 - k), fall = t => t < k ? g * t * t / (2 * k) : t > 1 - k ? 1 - g * (1 - t) ** 2 / (2 * k) : g * (t - k / 2), y = s => { const t = (s - A) / l; return t <= 0 ? hi : t >= 1 ? lo : hi + (lo - hi) * fall(t); };
    c.slick(`Shelf ${i + 1}`, A, B, { from: (hi - lo) * (b - a) / l * g, to: 0, y, wide, bank: lean, pace: 20 }); // (`from`, `to`: as steep as the flight itself, for the pull of the ice)
    if (i < 2) c.decal('Edge of the shelf', [[[B - .7, -wide / 2], [B - .7, wide / 2], [B, wide / 2], [B, -wide / 2]]], C.white, { y: (s, u) => y(s) - Math.tan(rad(lean(s))) * u, lift: .05 }); return y;
  });
  m.rows = [[m.slide + 24, -3.4, 2, 'On the first shelf'], [m.slide + 52, 3.4, 2, 'On the second shelf'], [m.slide + 81, 0, 3, 'Across the third shelf']];
  c.fruitLine([[11, -.6], [15, -1.6], [19.5, -2.3], [33, -1.4], [37, 0], [41, 1.4], [45, 2.2], [61, 1.6], [65, .8], [69, .2], [73, 0]].map(([s, u]) => { const i = s < 28 ? 0 : s < 56 ? 1 : 2, S = m.slide + s; return [S, u, m.ice[i](S) - Math.tan(rad(lean(S))) * u]; }), 'Left, right and through the middle');
  m.rows.forEach(([s, u, n, nm], i) => { for (let k = 0; k < n; k++) { const w = u + (k - (n - 1) / 2) * 1.152; c.box(s, w, m.ice[i](s) - Math.tan(rad(lean(s))) * w, 'wood', nm); } });
}

// (Angles in a ride are where he sees the deck stand; a Spin at one is the press at the box that is there.)
/** Where a deck stands, in degrees: 0 level with the axle on the near side, 90 at the top, 180 level again on the far side. `ahead`: seconds from now. */
const angle = (b, m, deck, ahead = 0) => { const q = b.mover(deck), at = b.plan.station(q.mesh.position.x, q.mesh.position.z, m.hub), i = b.plan.at(at), h = rad(i.h), s = at + (q.mesh.position.x - i.x) * Math.sin(h) - (q.mesh.position.z - i.z) * Math.cos(h); return ((Math.atan2(b.top(q) - m.axle, m.hub - s) * 180 / Math.PI + TURN * ahead + 90) % 360 + 360) % 360 - 90; };
const spot = (b, deck, l, u) => b.spot(b.mover(deck), u, -l, .05); // `l` metres before its middle, `u` to its right
/** Off the quay on to whichever deck is coming up. He goes when one will be a little under him as he comes down, and rides with it. */
function* aboard(b, m) {
  yield* b.go(m.near - 4.4, 0);
  let deck; yield* b.wait(() => deck = m.decks.find(q => { const k = angle(b, m, q, 1); return k > -50 && k < -20; }));
  yield* b.hop(m.near, () => b.to(m.near + 6, 0)); yield* b.land(() => b.toward(...spot(b, deck, 0, 0)));
  return deck;
}
/** Stands at a place of the deck until it has turned that far; `spinAt`: a Spin when it comes by that angle. He lets go of the stick in time to stop where he means to. */
function* stay(b, m, deck, l, u, until, spinAt) {
  const x = Math.min(b.miss(.35) * (Math.sign(u) || 1), 2.75 - Math.abs(u)) * (Math.sign(u) || 1), z = b.miss(.35), when = [spinAt ?? []].flat(), q = b.mover(deck); let left = 0, air = 0; // (he sees the edge)
  yield* b.until(() => angle(b, m, deck) >= until, () => {
    if (when.length && angle(b, m, deck) >= when[0]) { when.shift(); left = 4; } if (b.p.grounded) air = 0; else if (++air > 12) throw FELL;
    const [X, Z] = spot(b, deck, l + z, u + x), k = .16, d = q.lastDelta; return { ...b.toward(X - (b.p.lastVelX - d.x * 60) * k, Z - (b.p.lastVelZ - d.z * 60) * k, { full: .8, dead: .1 }), spin: left-- > 0 };
  }, 500, 'the turn of the dial');
}
const FELL = Error('fell off the dial');
/** Off a deck: he steers for the net on that side, and goes on from there. */
function* low(b, m) {
  const right = b.u > 0 ? 2 : 0, far = b.s > m.hub - 2 ? 1 : 0, at = i => () => b.plan.world(...m.nets[right + i]); let n = 0;
  for (let i = far; i < 2; i++) { yield* b.net(at(i), { held: b.held }); n++; } yield* b.down(() => b.plan.world(m.far + 5, right ? 3 : -3), { held: b.held }); return n;
}
function* down(b, m) {
  yield* b.go(m.slide + 6, 0); yield* b.go(m.slide + 26, -2.4); yield* b.go(m.slide + 54, 2.4); yield* b.go(m.end + 3, 0);
}
export function* ride(b, m) {
  try {
    const deck = yield* aboard(b, m);
    yield* stay(b, m, deck, 0, 2.6, 70, 61); yield* stay(b, m, deck, .4, -2.65, 114, [103, 111]); yield* stay(b, m, deck, 2.4, 0, 141);
    yield* b.jump(() => b.to(m.far + 4, 0)); yield* landed(b, m, () => b.to(m.far + 4, 0));
  } catch (e) { if (e !== FELL) throw e; yield* low(b, m); }
  yield* down(b, m);
}
/** On to the far quay, or not. */
function* landed(b, m, aim) { yield* b.until(i => i > 12 && b.p.grounded && b.p.surfaceName === 'platform', i => { if (b.p.pos.y < m.quay - 5 && b.p.vVel < -20) throw FELL; return aim(); }, 200, 'the far quay'); }
/** Up beside the stack on the left, over the top with a Spin on each side, and on past the quay: down behind it, the stack there, and off to the net on the right. */
export function* boxes(b, m) {
  const deck = yield* aboard(b, m);
  yield* stay(b, m, deck, 0, -2.6, 28, 10); yield* stay(b, m, deck, 0, 2.6, 70, 61); yield* stay(b, m, deck, .4, -2.65, 114, [103, 111]); yield* stay(b, m, deck, 0, 2.5, 218, [196, 212]);
  const [s, u] = m.nets[3], net = () => b.plan.world(s + 2, u);
  yield* b.jump(() => b.toward(...net())); yield* b.net(net, { held: b.held }); yield* b.down(() => b.plan.world(m.far + 5, 3), { held: b.held });
  yield* b.go(m.slide, -1.5); yield* b.go(m.slide + 25, -3.5); yield* b.go(m.slide + 52.5, 3.6); yield* b.go(m.end + 3, -1);
}

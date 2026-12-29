// 5 · TWIN WINCHES. Ferries that come together in the middle of the water, and he changes from one to the other as they touch.
// Two lanes side by side, half a round apart: while the left pair meets in the middle the right one stands at the quays, so that
// there is always one coming for him. The second time the meeting place itself goes to and fro between the lanes.
// On the islet between the two waters stands a box of TNT among four of wood: whoever hops on it has three seconds to be away on the next ferry.
import { Body, C, shade } from '../course.mjs';
import { level, next, slideAt, start } from '../path.mjs';

export const id = 'winch';
const ROUND = 4, W = 2 * Math.PI / ROUND, LANE = 3.8, WIDE = 5.6, LONG = 6, THIRD = 4; // (his inner edge is a metre from the boxes in the middle: a Spin reaches 1.6)
const LANES = [['Left', -1], ['Right', 1]];

/** A pair of ferries in each lane over the water from `s0` to `s1`. `lead`: how far into its round the left near one is at the start (0: at the quay). */
function ferries(c, nm, s0, s1, top, { long = LONG, gap = .5, meet = 1.4, lead = 0 }) {
  const half = (s1 - s0) / 2, amp = (half - gap - long - meet / 2) / 2, near = s0 + gap + long / 2 + amp, far = s1 - gap - long / 2 - amp, w = Math.round(W * 1000) / 1000;
  for (const [name, e] of LANES) { const q = lead + (e > 0 ? Math.PI : 0);
    c.carriage(`${nm} · ${name} near ferry`, near, top, [WIDE, long], { axis: 'z', amp, speed: w, phase: q + Math.PI / 2 }, { u: e * LANE, colour: e < 0 ? C.machine : shade(C.machine, .14) });
    c.carriage(`${nm} · ${name} far ferry`, far, top, [WIDE, long], { axis: 'z', amp, speed: w, phase: q - Math.PI / 2 }, { u: e * LANE, colour: e < 0 ? C.machine2 : shade(C.machine2, .14) }); }
  ropes(c, nm, s0, s1, LANES.map(([, e]) => e * LANE), top - 1.2);
  return { nm, s0, s1, mid: (s0 + s1) / 2, near, far, amp, long };
}
/** The rope each lane runs on, from a drum under one quay to a drum under the other: it says which way everything goes, and how far. */
function ropes(c, nm, s0, s1, us, y, along = true) {
  const b = new Body(`${nm} · ropes and drums`, { group: c.group }), P = (d, w, h) => along ? c.p(d, w, h) : c.p(w, d, h), box = (d0, d1, w, r, tint) => { const k = []; for (const d of [d0, d1]) for (const [i, j] of [[-r, -r], [r, -r], [r, r], [-r, r]]) k.push(P(d, w + i, y + j)); b.add(k, [3, 2, 6, 3, 6, 7, 0, 5, 1, 0, 4, 5, 0, 3, 7, 0, 7, 4, 1, 6, 2, 1, 5, 6], tint); };
  for (const u of us) { for (const e of [-1, 1]) box(s0, s1, u + e * 1.7, .09, C.trim); for (const d of [s0 + .7, s1 - .7]) { const n = 10, k = [], i = []; for (const w of [-2.3, 2.3]) for (let j = 0; j < n; j++) { const a = j * 2 * Math.PI / n; k.push(P(d + Math.cos(a) * .75, u + w, y - .7 + Math.sin(a) * .75)); } for (let j = 0; j < n; j++) { const m = (j + 1) % n; i.push(j, n + m, m, j, n + j, n + m); } for (let j = 1; j < n - 1; j++) i.push(0, j, j + 1, n, n + j + 1, n + j); b.add(k, i, C.rock); } }
  c.put(b.emit({ castShadow: false, doubleSided: true }));
}
/** Boxes on a post that stands still in the water, as high as the deck that goes by. */
const post = (c, nm, s, u, top, kinds) => { const [x, , z] = c.p(s, u), b = new Body(`${nm} · post`, { group: c.group }); b.drum([x, -6, z], .8, .55, top + 5.6, 8, C.rock2); b.drum([x, top - .4, z], .62, .7, .4, 8, C.deck2); c.put(b.emit({ castShadow: false })); c.stack(s, u, top, kinds, nm); };
/** Where such a post goes down through a net: a dark collar the ropes are tied to. Only to be seen. */
const collar = (c, s, y) => { const [x, , z] = c.p(s, 0), b = new Body('Collar in the net', { group: c.group }); b.drum([x, y - .25, z], 1.25, 1.05, .4, 10, C.low); c.put(b.emit({ castShadow: false, scenerySolid: false, edgeGrinding: false })); };

export function build(c) {
  const a = start(id), top = level(id), m = c.section(id, 'Twin winches', a, { quay: a + 14, islet: a + 41, off: a + 52, far: a + 82, lip: a + 92.5, land: a + 109, slide: slideAt(id), end: next(id), out: level('beacon'), high: 28, top });
  c.deck('Winch quay', a, m.quay, 16, top, { color: C.rest }); c.check(a + 5, top, 'Twin winches'); c.lip(m.quay, 16, top, { jump: true });
  m.first = ferries(c, 'First winch', m.quay, m.islet, top, { lead: 0 });
  const { near, far } = m.first;
  // Between the lanes, where both pass at their fastest: within a Spin of either.
  post(c, 'Between the lanes, going out', near + 1.5, 0, top, 2); post(c, 'Between the lanes, coming in', far + 3, 0, top, 2);
  m.first.boxes = [[near + 1.5, 0], [far + 3, 0]];
  // Whoever misses a ferry is thrown back up, a little over the decks, and has another go: on the first water wherever he falls, for here he learns it; on the second only under the meeting.
  // (It ends short of the islet: nobody is thrown up against the underside of that.)
  c.net('Net under the first water', m.quay + 12.4, 1.8, { wide: 13.4, long: 23.6, bounce: 31, low: true }); for (const [s] of m.first.boxes) collar(c, s, 1.8);
  c.deck('Bollard islet', m.islet, m.off, 14, top, { color: C.rest }); c.lip(m.off, 14, top, { jump: true });
  // The TNT and its four boxes, all lids level, so that a hop that comes down beside it only breaks a box. From there to the lip is more than twice as far as the bang reaches (2.75 m): nobody has to go before
  // his ferry is there. The bounce off a lid carries six metres with forward held, to the red bars and not over them: so no box stands behind the TNT, only beside it and in front.
  m.tnt = [m.islet + 4, 0]; c.box(...m.tnt, top, 'tnt', 'Three seconds'); for (const [s, u] of [[0, -1], [0, 1], [-1, -1], [-1, 1]]) c.box(m.tnt[0] + s * 1.152, u * 1.152, top, 'wood', 'Round the TNT');
  // The second water: a third deck stands in the gap, first in one lane, then in the other, always where the two ferries are coming together.
  m.second = ferries(c, 'Second winch', m.off, m.far, top, { long: 5.6, meet: 1.8 + THIRD, lead: Math.PI });
  c.carriage('Second winch · crossing deck', m.second.mid, top, [WIDE, THIRD], { axis: 'x', amp: LANE, speed: Math.round(W * 1000) / 1000, phase: Math.PI + Math.PI / 2 }, { colour: shade(C.machine, .3) });
  ropes(c, 'Crossing deck', -2 * LANE - 1.2, 2 * LANE + 1.2, [m.second.mid], top - 1.45, false);
  for (const e of [-1, 1]) post(c, e < 0 ? 'Where the crossing deck turns, left' : 'Where the crossing deck turns, right', m.second.mid, e * (LANE + WIDE / 2 + 1), top, 2);
  c.net('Net under the second meeting', m.second.mid, 1.8, { wide: 13.4, long: 11, bounce: 31, low: true });
  c.deck('Far quay', m.far, m.lip, 14, top); c.lip(m.lip, 14, top);
  // One great throw instead of a flight of nets: forty metres up, and from the top he looks down on the whole of the rollers. (With Jump held he comes down where they begin.)
  m.nets = [[m.lip + 5.5, top - 1.7, 0, { wide: 13 }]]; c.nets('Winch net', m.nets, { last: [m.land + 4.5, m.high] });
  c.deck('Winch landing', m.land, m.slide, 14, m.high);
  // ROLLERS: three long waves, never upwards, steep and nearly level by turns. He surges and eases once in 1.4 s, and in the hollows stand boxes.
  const long = m.end - m.slide, waves = 3, deep = .78, N = 720, Y = [0]; for (let i = 0; i < N; i++) { const s = (i + .5) / N * long, e = Math.min(1, s / 4, (long - s) / 4); Y.push(Y[i] + e * (1 - deep * Math.cos(2 * Math.PI * waves * s / long))); }
  const y = s => { const t = Math.max(0, Math.min(N, (s - m.slide) / long * N)), i = Math.min(N - 1, Math.floor(t)); return m.high + (m.out - m.high) * (Y[i] + (Y[i + 1] - Y[i]) * (t - i)) / Y[N]; };
  c.slick('Rollers', m.slide, m.end, { from: m.high, to: m.out, wide: 13, y }); m.wave = long / waves;
  for (const [i, [u, n]] of [[1.6, 2], [-1.6, 2]].entries()) c.row(m.slide + m.wave * (i + 1), u, y(m.slide + m.wave * (i + 1)), n, { nm: 'In the hollow' });
  c.fruitLine([.45, .7, 1.3, 1.55, 1.75, 2.3, 2.55, 2.8].map(k => { const s = m.slide + m.wave * k; return [s, 1.1 * Math.sin(Math.PI * (k - .5)) * (k < .5 ? 0 : 1), y(s)]; }));
}

// ---------------------------------------------------------------------- RIDING --
/** The ferries as he sees them: station of an end now, or as it looks to be in a moment. */
const seen = (b, nm, long, a0 = start(id)) => { const q = b.mover(nm), z0 = b.plan.world(a0)[1]; return { nm, q, long, u: () => q.mesh.position.x - b.plan.world(a0)[0], s: (t = 0) => a0 + z0 - q.mesh.position.z - q.lastDelta.z * 60 * t, spot: (x, s) => b.spot(q, x, -s) }; };
/** Over the water: on to whichever ferry comes, across the deck to the boxes, over to the next as it arrives. Falls on the net below and tries again if he must. */
function* cross(b, x, { lanes = [-1, 1], third, boxes = [], floor, round }) {
  const p = b.p, top = floor, w = { near: {}, far: {} }; for (const [name, e] of LANES) { w.near[e] = seen(b, `${x.nm} · ${name} near ferry`, x.long); w.far[e] = seen(b, `${x.nm} · ${name} far ferry`, x.long); }
  const mid = third && seen(b, third, THIRD), all = [w.near[-1], w.near[1], w.far[-1], w.far[1], ...(mid ? [mid] : [])], on = () => p.grounded ? all.find(f => f.nm === p.surfaceName) : null;
  const leap = .56 + b.late / 60, reach = f => f.s(leap) - f.long / 2 - b.s, fits = f => Math.abs(f.u() + (f.q.lastDelta.x * 60) * leap - b.u) < WIDE / 2 + 2.4;
  const ready = f => reach(f) < 4.2 && reach(f) > -f.long + 1; let pause = 0; const done = new Set(), stands = boxes.map(([s, u]) => { const [bx, bz] = b.plan.world(s, u); return () => b.level.crates.some(q => q.alive && Math.hypot(q.mesh.position.x - bx, q.mesh.position.z - bz) < .9); });
  const spin = () => { if (pause-- > 0) return {}; for (const [i, [s, u]] of boxes.entries()) if (!done.has(i) && Math.abs(u - b.u) < 1.7 && s - b.s < 1.3 && s - b.s > -.6) { pause = 34; return { spin: true }; } return {}; };
  for (let i = 0; i < 1500; i++) {
    if (p.grounded && b.s > x.s1 + .2) return;
    for (const [i, q] of stands.entries()) if (!q()) done.add(i);
    const f = on();
    if (p.state === 'hang') { yield* b.hold({ y: 1, jump: true }, 4); yield* b.hold({ y: 1 }, 40); continue; }
    if (!p.grounded) { yield b.p.pos.y < top - 2 ? b.toward(...b.plan.world(p.vVel > 0 || p.pos.y > 9 ? x.mid + 14 : x.mid, 0)) : { y: 1 }; continue; }
    if (!f) { // on the quay: the lane whose ferry is here, or will be first
      // He looks two metres short of the edge. Off he goes when, run and hop allowed for, the ferry will be within a hop as he comes down.
      const pace = () => Math.hypot(p.lastVelX ?? 0, p.lastVelZ ?? 0), run = Math.max(0, x.s0 - .8 - b.s) / 7, gap = q => q.s(leap + run) - q.long / 2 - x.s0 + .8, best = lanes.map(e => w.near[e]).sort((p, q) => (gap(p) > 3.8) - (gap(q) > 3.8) || Math.abs(gap(p) - 1) - Math.abs(gap(q) - 1))[0], e = best === w.near[-1] ? -1 : 1;
      if (b.s > x.s0 - 3.5 && gap(best) < 3.8 && gap(best) > -4.5 && Math.abs(b.u - e * LANE) < 2.8) { yield* b.until(() => b.s > x.s0 - 1 - (b.late + 4) * pace() / 60, () => b.to(x.s0 + 2, e * LANE), 60, 'the edge'); yield* leapTo(b, best, boxes.length ? -e * 1.9 : 0); continue; }
      yield round && b.s < round[0] + 2.4 && Math.abs(b.u) < 5 ? { ...b.to(b.s + 3, Math.sign(b.u || e) * 3.6), spin: false } : b.to(x.s0 - 1.9, e * LANE, { full: .9 }); continue; // (`round`: past the TNT on the side he is on, and with his hands still)
    }
    if (f === w.far[-1] || f === w.far[1]) { const e = f === w.far[-1] ? -1 : 1, left = x.s1 - b.s, k = boxes.findIndex(([s, u], j) => !done.has(j) && s > x.mid && s > b.s - 1.2 && (Math.sign(u) === e || Math.abs(u) < 1));
      if (k < 0 && left < 4.4 && b.s > f.s() + f.long / 2 - 1.2) { yield* leapTo(b, { spot: () => b.plan.world(x.s1 + 3, e * LANE * .8) }); continue; }
      yield { ...b.toward(...f.spot(side(k, boxes, e), k < 0 ? f.long / 2 - .7 : Math.max(.7 - f.long / 2, Math.min(f.long / 2 - .7, boxes[k][0] - f.s(.15))))), ...spin() }; continue; }
    if (f === w.near[-1] || f === w.near[1]) { const e = f === w.near[-1] ? -1 : 1, to = mid ?? w.far[e], k = boxes.findIndex(([s, u], j) => !done.has(j) && s < x.mid && s > b.s - 1.2 && (Math.sign(u) === e || Math.abs(u) < 1));
      if (k < 0 && ready(to) && fits(to) && (!mid || reach(to) < 3.9) && b.s > f.s() + f.long / 2 - 2.2) { yield* leapTo(b, to, boxes.some(([, u], j) => !done.has(j) && Math.sign(u) === e) ? e * 1.9 : boxes.length ? -e * .8 : 0); continue; }
      yield { ...b.toward(...f.spot(side(k, boxes, e), k < 0 ? f.long / 2 - .7 : Math.max(.7 - f.long / 2, Math.min(f.long / 2 - .7, boxes[k][0] - f.s(.15))))), ...spin() }; continue; }
    // The third deck: straight on if the far ferry is there; or over to the end of its way first, for the boxes that stand there.
    const e = f.u() < 0 ? -1 : 1, to = w.far[e], k = boxes.findIndex(([s, u], j) => !done.has(j) && Math.abs(s - x.mid) < 1);
    if (k >= 0) { yield { ...b.toward(...f.spot(Math.sign(boxes[k][1]) * (WIDE / 2 - .5), 0)), ...spin() }; continue; }
    if (reach(to) < 4.35 && reach(to) > -2 && fits(to)) { yield* leapTo(b, to); continue; }
    yield b.toward(...f.spot(0, f.long / 2 - .7));
  }
  throw Error(`the other side never came: ${b.at()}`);
}
const side = (k, boxes, e) => k < 0 ? 0 : Math.abs(boxes[k][1]) < 1 ? -e * (WIDE / 2 - .55) : e * (WIDE / 2 - .55);
function* leapTo(b, f, x = 0) { const at = () => b.toward(...f.spot(x, 0)); yield* b.jump(at); yield* b.until(i => i > 2 && b.p.grounded || b.p.state === 'hang' || b.p.pos.y < 9, at, 90, 'a landing'); }

export function* ride(b, m) {
  yield* b.go(m.quay - 7, 0); yield* cross(b, m.first, { boxes: m.first.boxes.filter(q => !q[1]), floor: m.top });
  yield* cross(b, m.second, { third: 'Second winch · crossing deck', floor: m.top, round: m.tnt }); yield* out(b, m);
}
/** A hop on to the TNT and on with the bounce to the lip; and on the second water once across with the third deck, for the two stacks at the ends of its way. */
export function* boxes(b, m) {
  yield* b.go(m.quay - 7, 0); yield* cross(b, m.first, { boxes: m.first.boxes, floor: m.top }); yield* light(b, m);
  yield* cross(b, m.second, { third: 'Second winch · crossing deck', boxes: [-1, 1].map(e => [m.second.mid, e * 7.6]), floor: m.top }); yield* out(b, m);
}
/** On to the lid of the TNT with a hop, and off it again as it begins to hiss. */
function* light(b, m) {
  const [s, u] = m.tnt, at = () => ({ ...b.to(s, u), spin: false }); yield* b.until(() => Math.hypot(b.s - s + 2.9, b.u - u) < .5, () => ({ ...b.to(s - 2.9, u), spin: false }), 200, 'the place to hop from');
  yield* b.jump(at); yield* b.until(() => b.p.vVel > 11.5 && b.p.pos.y > m.top + 1 && b.p.pos.y < m.top + 1.9 && Math.hypot(b.s - s, b.u - u) < 1 || b.p.grounded, at, 90, 'the lid of the TNT');
  yield* b.land(() => ({ ...b.to(m.off - 1.6, LANE), spin: false }));
}
function* out(b, m) {
  yield* b.off(m.lip); yield* b.net(() => b.plan.world(m.nets[0][0], 0), { held: b.held }); yield* b.down(() => b.plan.world(m.land + 4.5, 0), { held: b.held });
  const q = m.slide + m.wave; yield* b.go(q - 6, 1.2); yield* b.go(q + m.wave - 2, -1.2); yield* b.go(m.end + 3, 0);
}

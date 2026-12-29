// 15 · PENDULUM PIER. Decks go round on two long flat loops, forward over the top and back again underneath, and carry him
// through a row of weights that swing across the way. He rides, and chooses where on the deck he stands. A deck turns at the quay
// every three and a half seconds and a weight swings once in the same time, so every deck meets every weight in the same place: who
// watches the deck before his own knows what is coming. A weight never hurts: it shoves him about, or off, and a net below throws him up again.
import { Body, C, n2, paint, shade } from '../course.mjs';
import { level, next, slideAt, start } from '../path.mjs';

export const id = 'pier';
const PACE = [.6, .66], DECKS = 3, A = 13, B = 2.2, WIDE = 7, LONG = 7, GAP = .6; // (how far round the two loops go in a second: three decimals, and the weights swing exactly DECKS times as fast, or they drift apart in a few minutes)
const REACH = 2.8, BALL = 1.75, CHAIN = 11, HANG = .35; // the weight swings this far out, is this big, hangs on so much chain, and clears the deck by this

const n3 = v => Math.round(v * 1000) / 1000;
/** One loop about station `s`: decks a third of a round apart, so that one or the other is always within a hop or will be in less than a second. `lead` is where the first one is at the start (0 turning at the near end, 90 on top). */
function loop(c, nm, s, top, lead, pace) {
  const yc = top - .3; for (let i = 0; i < DECKS; i++) { const q = (lead + i * 360 / DECKS) * Math.PI / 180; c.carriage(`${nm} · deck ${i + 1}`, s, yc, [WIDE, LONG], { axis: 'x', orbit: [B, A], speed: -pace, phase: n2(Math.PI / 2 - q) }, { colour: i % 2 ? shade(C.machine, .14) : C.machine }); }
  // The belt they hang on, down both sides: it shows him over the top, down at the far end and back again.
  const belt = new Body(`${nm} · belt`, { group: c.group }), at = i => { const q = i * Math.PI / 24; return [s - A * Math.cos(q), yc - .5 + B * Math.sin(q)]; };
  for (const e of [-1, 1]) for (let i = 0; i < 48; i++) { const [p, r] = [at(i), at(i + 1)], w = [e * (WIDE / 2 + .08), e * (WIDE / 2 + .3)].sort((q, t) => q - t), k = [[p, w[0], -.16], [p, w[1], -.16], [p, w[1], .16], [p, w[0], .16], [r, w[0], -.16], [r, w[1], -.16], [r, w[1], .16], [r, w[0], .16]].map(([[x, y], u, h]) => c.p(x, u, y + h)); belt.add(k, [3, 2, 6, 3, 6, 7, 0, 5, 1, 0, 4, 5, 0, 3, 7, 0, 7, 4, 1, 6, 2, 1, 5, 6], C.machine2); }
  c.put(belt.emit({ castShadow: false, doubleSided: true }));
  return { nm, s, yc, lead, pace, from: s - A - LONG / 2 - GAP, to: s + A + LONG / 2 + GAP, balls: [] };
}
/** A weight on a chain that crosses the loop where a deck is `at` degrees round it (90 is the top). `swing`: how far into its swing it is when the middle of a deck goes by
 * (90 out to the right and turning, 50 on its way there, 130 on its way back; negative for the left). The chain is a string of beads, each swinging a little wider than the one above. */
function weight(c, l, nm, at, swing) {
  const q = at * Math.PI / 180, s = l.s - A * Math.cos(q), floor = l.yc + B * Math.sin(q), phase = swing * Math.PI / 180 - DECKS * (at - l.lead) * Math.PI / 180, motion = k => ({ axis: 'x', amp: Math.max(.01, n2(REACH * k)), speed: n3(DECKS * l.pace), phase });
  // Upright sides, or he would climb it: whatever meets him between knee and head shoves, a slope there lifts him on to itself. [reach, height, colour of the band up to the next]
  const rings = [[.84, 0, C.red], [1, .2, C.red], [1, .95, C.white], [1, 1.75, C.red], [1, 2.4, C.red], [.76, 2.95, C.red], [.4, 3.25, C.ink], [.1, 3.4, C.ink], [.1, 3.9]], ring = [[-1, -.45], [-.45, -1], [.45, -1], [1, -.45], [1, .45], [.45, 1], [-.45, 1], [-1, .45]], n = ring.length, v = [], col = [], idx = [], half = rings.at(-1)[1] / 2;
  const row = ([k, h], tint) => { for (const [x, z] of ring) { v.push(n2(x * BALL * k), n2(h - half), n2(z * BALL * k)); col.push(...paint(tint)); } return v.length / 3 - n; };
  for (let j = 0; j < rings.length - 1; j++) { const p = row(rings[j], rings[j][2]), r = row(rings[j + 1], rings[j][2]); for (let i = 0; i < n; i++) { const m = (i + 1) % n; idx.push(p + i, r + m, p + m, p + i, r + i, r + m); } if (!j) for (let i = 1; i < n - 1; i++) idx.push(p, p + i, p + i + 1); }
  const pivot = floor + HANG + 1.3 + CHAIN, put = (name, y, h, wide, body, k) => c.put({ t: 'mover', nm: name, p: c.p(s, 0, y + h), yaw: c.yaw(s), s: [wide, h, wide], tex: 'solid', color: '#ffffff', edgeGrinding: false, ...body, ...motion(k) });
  put(nm, floor + HANG, 2 * half, 2 * BALL, { vertices: v, indices: idx, colors: col }, 1);
  // Three links to a piece, each piece as far out as its own height asks for: together they hang in one straight slanting line from the pivot.
  const links = { vertices: [], indices: [], colors: [] }; for (const y of [-.52, 0, .52]) { const k = links.vertices.length / 3; links.vertices.push(0, y + .3, 0, .17, y, 0, 0, y, .17, -.17, y, 0, 0, y, -.17, 0, y - .3, 0); links.indices.push(...[0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 1, 4, 5, 1, 2, 5, 2, 3, 5, 3, 4, 5, 4, 1].map(i => i + k)); for (let i = 0; i < 6; i++) links.colors.push(...paint(C.ink)); }
  for (let y = floor + HANG + 2 * half + .7; y < pivot - .2; y += 1.56) put(`${nm} · chain`, y - .82, 1.64, .34, links, (pivot - y) / (pivot - floor - HANG - 1.3));
  const b = new Body(`${nm} · gantry`, { group: c.group }), yaw = c.yaw(s), [x, , z] = c.p(s); for (const u of [-1, 1]) { const [px, , pz] = c.p(s, u * 9.4); b.box([px, (pivot + 1) / 2 - 3, pz], [.8, pivot + 7, .8], yaw, C.rock2); } b.box([x, pivot + .3, z], [19.6, .7, .9], yaw, C.rock); b.box([x, pivot - .1, z], [1.2, .5, 1.2], yaw, C.red); c.put(b.emit({ castShadow: false }));
  l.balls.push({ nm, s, floor }); return { s, floor };
}
/** Boxes on a shelf that reaches in from the leg of a gantry: nothing stands in the net below. */
function shelf(c, nm, s, leg, u, top, kinds) {
  const b = new Body(`${nm} · shelf`, { group: c.group }), e = Math.sign(u), P = (x, w, h) => c.p(x, w, top + h), beam = (p, q, w, h, tint) => { const k = []; for (const [x, v] of [p, q]) for (const [dw, dh] of [[-w, -h], [w, -h], [w, 0], [-w, 0]]) k.push(P(x + dw, v, dh - .02)); b.add(k, [3, 2, 6, 3, 6, 7, 0, 5, 1, 0, 4, 5, 0, 3, 7, 0, 7, 4, 1, 6, 2, 1, 5, 6, 0, 1, 2, 0, 2, 3, 4, 7, 6, 4, 6, 5], tint); };
  beam([s, u - e * .62], [s, u + e * .8], .68, .3, C.deck2); beam([s, u + e * .8], [leg, e * 9.4], .22, .34, C.rock2); c.put(b.emit({ castShadow: false, doubleSided: true })); c.stack(s, u, top, kinds, nm);
}
export function build(c) {
  const a = start(id), top = level(id), quay = a + 14, reach = A + LONG / 2 + GAP, s1 = quay + reach, bollard = s1 + reach, off = bollard + 10, s2 = off + reach, far = s2 + reach, slide = slideAt(id), end = next(id), out = level('rigging');
  const m = c.section(id, 'Pendulum pier', a, { quay, bollard, off, far, slide, end, top, out, lip: slide + 27, foot: slide + 28.5 });
  c.deck('Pier quay', a, quay, 14, top, { color: C.rest }); c.check(a + 5, top, 'Pendulum pier'); c.lip(quay, 14, top, { jump: true });
  m.one = loop(c, 'First loop', s1, top, 0, PACE[0]); m.two = loop(c, 'Second loop', s2, top, 60, PACE[1]);
  // Going to the right a weight leaves two corners of the deck free, front right and back left; going to the left the other two. `swing` says which of them is the big one.
  // So the first two are passed from the back of the deck, left and then right, and the next three nearer the front: right, left, right. No one place is good for a whole ride.
  const E = WIDE / 2 - .55, F = LONG / 2 - .4, w = [weight(c, m.one, 'First weight', 74, 28), weight(c, m.one, 'Second weight', 124, -152), weight(c, m.two, 'Third weight', 56, -28), weight(c, m.two, 'Fourth weight', 98, 152), weight(c, m.two, 'Fifth weight', 140, -28)];
  // Boxes at the end of each swing, just behind the weight or (the third) just before it: beside the first, third and fifth they stand where he does anyway. Beside the other two he does not: there it takes the one free corner on that side, front left and back right.
  m.one.balls[1].bold = [-E, -F]; m.two.balls[1].bold = [E, F]; m.two.balls[2].bold = [E, -F];
  m.posts = [[-1, 2.8], [-1, 2.8, true], [1, -2.8], [1, 2.8, true], [1, 2.8]].map(([e, on, bold], i) => { const u = e * (WIDE / 2 + .8); shelf(c, `Beside the ${['first', 'second', 'third', 'fourth', 'fifth'][i]} weight`, w[i].s + on, w[i].s, u, n2(w[i].floor), 2); return [w[i].s + on, u, bold]; });
  // Whoever is shoved off comes down on a net sixteen metres below and is thrown up past the decks and, with nothing but the stick held forward, on to the next floor:
  // so the net under the first weight is stronger than the one under the second. The second loop has one, half as big: there he has to steer for it, and behind the last weight there is only the sea.
  m.one.nets = [[s1 - 1, 20, 9.5, 53], [s1 + 8.6, 20, 9.3, 42]]; m.two.nets = [[s2 + 3.5, 11, 10, 49]];
  for (const [nm, l] of [['first', m.one], ['second', m.two]]) l.nets.forEach(([s, wide, long, bounce], i) => c.net(`Net under the ${nm} loop${i ? ', far half' : ''}`, s, top - 16, { wide, long, bounce })); c.lane.splice(-3); // (no node of the camera's line down there)
  c.deck('Bollard', bollard, off, 13, top, { color: C.rest }); c.pile(bollard + 5, 0, top, 2, 'On the bollard'); c.lip(off, 13, top, { jump: true });
  c.deck('Far quay', far, slide, 13, top); c.stack(far + 7, 0, top, 3, 'Far quay');
  // THE DROP: steep ice, a white lip, eleven metres of nothing (half a second), and ice again. On foot he comes down seven metres on, on the board eleven.
  const y = c.slick('Upper ice', slide, m.lip, { from: top, to: top - 7, wide: 13 }), low = c.slick('Lower ice', m.foot, end, { from: out + 4.6, to: out, wide: 14, ease: .06 }); c.lip(m.lip - .1, 13, y(m.lip - .5));
  // Beside the fall, its top box standing out above the lip: whoever leaves the lip two metres to the right goes down past all four, and one Spin has them.
  m.column = [m.lip + 3.2, 3.4]; c.stack(...m.column, y(m.lip) - 4.1, 4, 'Beside the drop');
  c.row(m.foot + 15, 2.8, low(m.foot + 15), 2, { nm: 'Below the drop, on the same side' }); c.row(m.foot + 36, -.9, low(m.foot + 36), 2, { nm: 'Last of the ice' });
  c.fruitLine([4, 9, 14, 19, 24].map((d, i) => [slide + d, [0, .5, 1.2, 1.9, 2.2][i], y(slide + d)])); c.fruitLine([14, 19, 24, 29, 34].map((d, i) => [m.foot + d, [0, -.2, -.5, -.8, -.9][i], low(m.foot + d)]));
  m.y = y; m.low = low;
}

// ---------------------------------------------------------------------- RIDING --
/** Round one loop: on to the deck that turns at the quay, to the side each weight leaves free, and off at the far end. Whoever is shoved off falls on the net and is thrown up beside the decks. */
function* over(b, m, l, { greedy = false } = {}) {
  const p = b.p, [x0, z0] = b.plan.world(start(id)), S = z => start(id) + z0 - z, decks = Array.from({ length: DECKS }, (_, i) => b.mover(`${l.nm} · deck ${i + 1}`)), balls = l.balls.map(q => ({ ...q, m: b.mover(q.nm), out: b.miss(.15) }));
  const s = (q, t = 0) => S(q.mesh.position.z + q.lastDelta.z * 60 * t), y = (q, t = 0) => q.mesh.position.y + .5 + q.lastDelta.y * 60 * t, leap = .56 + b.late / 60, beat = DECKS * l.pace;
  // Where a weight will be in a moment: he has watched it swing, and knows its beat.
  const swung = (q, t) => { const u = q.m.mesh.position.x - x0, v = q.m.lastDelta.x * 60; return u * Math.cos(beat * t) + v / beat * Math.sin(beat * t); };
  let falls = 0, met = null, spun = new Set(), stand = 0;
  for (let i = 0; i < 2400; i++) {
    const on = p.grounded ? decks.find(q => q.mesh.name === p.surfaceName) : null;
    if (p.grounded && !on && b.s > l.to - .4) return falls;
    if (p.state === 'hang') { yield* b.hold({ y: 1, jump: true }, 4); yield* b.hold({ y: 1 }, 40); continue; }
    if (!p.grounded) {
      if (p.pos.y < m.top - 3 && p.vVel <= 0) { // off the deck: for the net, thrown, and forward beside the decks
        const id0 = p.trampolineLaunchId, [q0, r] = [l.nets[0], l.nets.at(-1)], in0 = (v, lo, hi) => Math.max(lo, Math.min(hi, v)); falls++;
        yield* b.until(() => p.trampolineLaunchId !== id0 || p.grounded && !p.isBailing, () => b.to(in0(b.s + 2, q0[0] - q0[2] / 2 + 1, r[0] + r[2] / 2 - 1), in0(b.u, 1.5 - q0[1] / 2, q0[1] / 2 - 1.5)), 240, 'the net below'); if (p.trampolineLaunchId === id0) continue; const e = Math.sign(b.u) || 1;
        yield* b.until(() => p.pos.y > m.top + 4 || p.vVel < 0, () => b.to(l.to + 5, e * 6), 120, 'the way up'); yield* b.until(() => p.grounded || p.pos.y < m.top - 3, () => b.to(l.to + 5, e * 1.5), 240, 'the way down'); continue; }
      yield { y: 1 }; continue;
    }
    if (!on && /^Net/.test(p.surfaceName)) { yield* b.jump(() => b.to(l.s + 5, Math.sign(b.u) * 7)); continue; } // (the net throws only who falls on it: a hop is enough)
    if (!on) { // on the quay: a hop on to the deck that is just turning there (the one that has turned already is at the first weight too soon)
      const best = decks.filter(q => { const r = s(q, leap) - LONG / 2 - b.s, h = y(q, leap) - p.pos.y; return r < 4.2 && r > -4.5 && h < .8 && h > -2.6 && s(q) < l.s; }).sort((q, r) => y(r) - y(q))[0];
      if (best && b.s > l.from - 1.6) { const first = m.posts.find(([ps, , bold]) => !bold && ps > l.from && ps < l.from + 11), at = () => { const [x, z] = b.spot(best, first ? Math.sign(first[1]) * 1.9 : 0, 0); return b.toward(x, z); }; yield* b.jump(at); yield* b.until(j => j > 2 && p.grounded || p.state === 'hang' || p.pos.y < m.top - 5, at, 100, 'a deck'); continue; }
      yield b.to(l.from - .7, 0, { full: .8 }); continue;
    }
    const v = Math.max(1, -on.lastDelta.z * 60), q = balls.find(k => k.s > b.s - 1.7), t = q ? (q.s - b.s) / v + q.out : 9; if (q && q !== met) { met = q; q.out = b.miss(.15); } const sign = m.posts.find(([ps, , bold], k) => !spun.has(k) && !bold && ps > b.s && ps - b.s < 9); if (sign && t > .9) stand = Math.sign(sign[1]) * 2.85; let want = [stand, 0]; // (boxes where he can stand draw him over early)
    // He looks where the weight will be while he goes by, and takes the side that keeps clear of it; of two good ones the nearer.
    if (q && t < 1.2 && t > .2) { const clear = x => { let d = 99; for (let k = -.4; k < .41; k += .08) d = Math.min(d, Math.hypot(k * v, swung(q, t + k) - x)); return d; }, side = [-2.85, 2.85].map(x => [x, clear(x) - Math.abs(x - (b.u - 0)) * .05]).sort((e, f) => f[1] - e[1])[0]; stand = side[0]; want = [stand, 0]; }
    if (greedy && q?.bold && t < 1.5) want = q.bold; // (the corner the weight comes to last, or leaves first, on the side of its boxes)
    if (!q && b.s > l.to - 4.35 - LONG / 2 || l.to - b.s < 6) want = [0, -(LONG / 2 - .7)];
    if (l.to - b.s < 4.3 && y(on, leap) > m.top - 2.6) { const at = () => b.to(l.to + 3, 0); yield* b.jump(at); yield* b.until(j => j > 2 && p.grounded || p.state === 'hang' || p.pos.y < m.top - 5, at, 100, 'the far side'); continue; }
    const near = m.posts.findIndex(([ps, pu], k) => !spun.has(k) && Math.abs(ps - b.s - .35) < .9 && Math.abs(pu - b.u) < 1.72), [x, z] = b.spot(on, ...want), w = b.toward(x, z);
    if (near >= 0) { spun.add(near); yield { ...w, spin: true }; } else yield w;
  }
  throw Error(`the far side never came: ${b.at()}`);
}
export function* ride(b, m) {
  yield* b.go(m.quay - 6, 0); yield* over(b, m, m.one); yield* b.go(m.off - 5, 0); yield* over(b, m, m.two);
  yield* b.go(m.lip, 0); yield* b.go(m.foot + 36, -.6); yield* b.go(m.end + 3, 0);
}
export function* boxes(b, m) {
  yield* b.go(m.quay - 6, 0); yield* over(b, m, m.one, { greedy: true }); yield* b.go(m.off - 5, 0); yield* over(b, m, m.two, { greedy: true });
  yield* b.go(m.far + 8, 0); yield* b.go(m.lip + .3, 2.2); yield* b.hold({ y: 1, spin: true }, 4); yield* b.land({ y: 1 }); yield* b.go(m.foot + 15, 2.1); yield* b.go(m.foot + 36, -.7); yield* b.go(m.end + 3, 0);
}

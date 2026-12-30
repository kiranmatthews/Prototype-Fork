// The cliff. Straight up: from a ladder at the bare face, a kick off it, back to the next ladder; five ladders, four kicks. To the left of the topmost
// ladder, over nothing, hangs a perch with the level's crystal on it: a leap to the wrong side, and one back.
export const name = 'The cliff'; export const lava = -4;
// The face, the ladders (3.6 m from it), how much higher each hangs than the last (a leap and a kick take him up 4.8 m; each is 3.5 m long, so he need not
// meet it exactly), and the top.
const FACE = 14.2, LADDER = FACE - 3.6, UP = 4.8, TOP = 23;
export function build(v) {
  v.floor(0, 7, 0, 'The foot of the cliff'); v.checkpoint(2.4, 0, 'the foot of the cliff'); v.lava(7, FACE); v.stack(5.6, 0, 2, 'The foot of the cliff');
  v.wall(FACE, FACE + .5, -5.5, TOP - 1, 'The face'); for (let i = 0; i < 5; i++) v.ladder(LADDER, 5.4 + i * UP, i ? 3.5 : 4.9, `Ladder ${i + 1}`);
  v.floor(LADDER - 9.8, LADDER - 4.6, TOP - 1, 'The perch', { thick: .8, body: false }); v.add({ t: 'crystal', p: [LADDER - 7, TOP - 1 + .1], nm: 'The crystal' });
  // (the ladder's left edge is one ordinary hop from the perch, both ways; the boxes show from two ladders below that something is up there)
  v.stack(LADDER - 9, TOP - 1, 2, 'On the perch');
  // 1.35 m behind the line: he flies past in front of them from the ladder to the face, and one Spin takes them.
  for (const i of [1, 3]) v.crate(LADDER + 1.9, 3.5 + i * UP, 'wood', 'Between ladder and face, for a Spin', { z: -1.35 });
  v.floor(FACE, FACE + 8, TOP, 'Over the cliff', { back: .5 }); v.row(FACE + 4, TOP, 2, 'Over the cliff'); v.mark({ edge: 7, ladder: LADDER, face: FACE, topY: TOP, perch: LADDER - 4.6, crystal: LADDER - 7, perchY: TOP - 1, boxes: FACE + 5.5, leastY: 1.4 }); v.marks.spinsY = [1, 3].map(i => v.Y(3.9 + i * UP)); return v.end(FACE + 8, TOP);
}
export function* ride(b, m, { all }) {
  const { p } = b, R = { x: 1 }; yield* b.jump(m.edge, { hold: 3 }); yield* b.caught(R); if (p.pos.y < m.leastY) yield* b.climb(m.leastY); // (who comes rolling gets hold of it low down)
  // From the ladder to the face, a kick, and back to the next ladder, until he stands on top. He keeps the stick at the face until it has thrown him off,
  // and presses again if the first press came too soon.
  function* up() { for (;;) {
    yield* b.hold({ y: 1 }, 8); yield* b.leap(); const s = b.slip(); yield* b.until(() => p.grounded || p.pos.x > (p.pos.y > m.topY ? 1e9 : m.face - .62 + Math.min(0, s) * .15), R, 160, 'the face'); if (p.grounded) return;
    yield* b.hold(R, Math.max(0, s)); const chain = p.wallPlantChain; for (let n = 0; p.wallPlantChain === chain || p.wallPlantStickT > 0; n++) { if (p.pos.x > m.face + .2) { yield* b.land(); return; } if (n > 40) b.fail('the face did not take the kick'); yield { x: 1, jump: n % 9 < 3 }; } b.mark('kick'); b.left = null; yield* b.caught({ x: -1 });
  } }
  let way = up(); if (all) for (const y of m.spinsY) way = b.spinning(way, () => p.state === 'air' && p.vVel > 0 && p.pos.x > m.ladder + .5 && p.pos.x > p.prevPos.x && Math.abs(p.pos.y - y) < 1.3);
  for (const want of way) { if (all && p.state === 'rope' && p.pos.y > m.perchY - 2) break; yield want; }
  if (!all) { yield* b.to(m.boxes); return; }
  // the crystal: off the topmost ladder to the left, onto the perch; and back to the ladder with one hop
  const L = { x: -1 }; yield* b.climb(m.perchY); yield* b.leap({ aim: L }); yield* b.land(L); yield* b.until(() => p.hasCrystal, L, 90, 'the crystal'); yield* b.to(m.crystal - .6, L); yield* b.stop(m.crystal - .7); yield* b.to(m.crystal);
  yield* b.jump(m.perch, { hold: 3, short: 1 }); yield* b.caught({ x: 1 }); if (p.pos.y < m.perchY) yield* b.climb(m.perchY); yield* b.leap(); yield* b.land(); yield* b.to(m.boxes);
}

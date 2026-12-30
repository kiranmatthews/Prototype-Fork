// Bounce. A rope, and then a stair of boxes over the lava: every box he comes down on throws him on to the next pair. No button, only the stick held to
// the right; the boxes burst behind him, so there is no way but on. A breath between the mirror and the cliff.
export const name = 'Bounce'; export const lava = -5; // (a metre lower than elsewhere: the first boxes then stand before the dark and not before the glow)
const PAIRS = 6, BOX = 1.152; // (BOX: how wide a box stands in a row, parts.mjs)
export function build(v) {
  v.floor(0, 7, 0, 'Before the boxes'); v.checkpoint(2.4, 0, 'before the boxes');
  // The rope takes the board from whoever comes rolling: on it he flies 7.4 m from box to box instead of 5.5 and would miss the second pair. It hangs nearly
  // still (.1), so that he may leap off it at any moment, 3 m from the edge and down to 1.8 m under the floor, so that it also catches who merely rolls off.
  v.rope(10, 9.6, 11.4, .1, 3, 0, 'The rope before the boxes');
  // A box throws him up at 14 m/s: 37 steps later he is .8 m higher and, running, 5.55 m further on. That is the stair. The first step is three boxes wide:
  // he comes down on it up to a metre either side, after where the rope was when he leapt; from there on the distance never changes.
  const step = 5.55, up = .8, first = 15.2, low = 1.2; for (let i = 0; i < PAIRS; i++) { const n = i ? 2 : 3; v.row(first + i * step - n * BOX / 2, low + i * up - BOX, n, `Step ${i + 1}`); v.mark({ [`b${i}`]: first + i * step }); }
  const bank = first + PAIRS * step - 1.8, top = low + PAIRS * up; v.lava(7, bank); v.floor(bank, bank + 7, top, 'After the boxes'); v.mark({ edge: 7, bank, leapY: 1.6 }); return v.end(bank + 7, top);
}
export function* ride(b, m, { all }) {
  const { p } = b, R = { x: 1 }; yield* b.jump(m.edge, { hold: 3 }); yield* b.caught({ x: 1 });
  yield* b.hold({}, 6); if (p.pos.y < m.leapY) yield* b.climb(m.leapY); yield* b.leap();
  // `all`: once more on every step for every box that still stands on it, steering back to it in the air
  const over = x => ({ x: Math.abs(x - p.pos.x) < .12 ? 0 : Math.sign(x - p.pos.x) }), next = i => b.level.crates.filter(c => c.alive && !c.pending && Math.abs(c.mesh.position.x - m[`b${i}`]) < 1.8).sort((a, b) => a.mesh.position.x - b.mesh.position.x)[0]?.mesh.position.x;
  for (let i = 0; i < PAIRS; i++) for (let first = true, x; first || all && (x = next(i)) !== undefined; first = false) { const n = p.cratesBroken; if (all && i) x = next(i); yield* b.until(() => p.cratesBroken > n, () => x === undefined ? R : over(x), 140, `step ${i + 1}`); }
  yield* b.land();
}

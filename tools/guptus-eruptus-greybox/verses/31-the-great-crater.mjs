// The end: the figure of the whole course once more, and bigger than ever. 6.4 m down, 2.8 m of fire, out over the far wall, and into the longest
// flight of the climb; and what catches him is the gate.
export const name = 'The great crater'; export const lava = -8.4;
export function build(v) {
  v.floor(0, 8, 0, 'The brink of the great crater'); v.checkpoint(3, 0, 'on the brink'); v.row(5.6, 0, 2, 'Boxes on the brink');
  // 6.4 m is as deep as it can be with its floor still in the picture for whoever stands at its lip, and the fire begins 13 m out for the same reason: he
  // sees where he goes and what waits there before he drops in. At the bottom he does 26 m/s, and a hop carries him 10 m.
  const c = v.crater('The great crater', 12, 0, { near: 6.4, up: 4.4, half: 9.6, decks: [4, 4], pools: [[13, 15.8]] }), E = c.east, L = c.eastY;
  // The summit lies level with the far lip, 16 m long: however far the flight carries him, he comes down on it. He lands 3 to 8 m past the
  // lip (late on Jump; Jump held up the wall), the gate reaches from 4.6 to 7.8: who comes down short of it rolls onto it.
  // Behind it the rock goes up, so that nobody who does fly past it rolls off the end of the level.
  v.floor(c.end, E + 16, L, 'The summit'); v.wall(E + 16, E + 24, lava - 1.5, L + 10, 'The rock behind the gate', { color: '#4b4f7c' }); v.add({ t: 'gate', p: [E + 6.2, L], yaw: 90, nm: 'The gate' });
  // (No box over the last lip: one was tried, and it took the height out of the flight.)
  v.mark({ lip: c.west, fire: c.pools[0][0], out: E, outY: L, gate: E + 6.2 }); return v.end(E + 16, L);
}
export function* ride(b, m) { yield* b.enter(m.lip); yield* b.hop(m.fire); yield* b.land(); yield* b.out(m.out, m.outY); yield* b.land(); yield* b.to(m.gate + 4); }

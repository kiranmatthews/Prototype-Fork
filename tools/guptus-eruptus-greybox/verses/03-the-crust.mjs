// THE CRUST: planks that fall. The first lie over stone, a step deep: there he sees that they fall, and nothing happens to him. Then three over lava,
// each a step higher, and a stone with a crab on it, where he can stand. (It goes on in 03-the-short-planks, which is a file of its own only because
// the lava stands 4 m higher from the stone on, and a file has one height of lava: it has to stay in the picture under him.)
export const name = 'The crust';
export const lava = -3.6;

/** From plank to plank: a running hop with the run to the next one, two beats. */
const STEP = 8.4;
/** The gap between two of them. A tap carries him 4.6 m when the next one is a metre higher: he may leave the ground up to 1.9 m before the brink. */
const GAP = 3;

export function build(v) {
  v.floor(0, 7.6, 0, 'Before the crust'); v.checkpoint(2.4, 0, 'before the planks that fall');
  v.crumble(7.65, 12.75, 0, 'The first planks, over stone'); v.floor(7.6, 12.8, -1.1, 'Stone under the first planks', { thick: 1.2 }); v.floor(12.8, 16.2, 0, 'The brink');
  const edge = i => 16.2 + i * STEP;
  for (const i of [0, 1, 2]) v.crumble(edge(i) + GAP, edge(i + 1), i + 1, `Planks ${i + 1}`);
  // The crab stands a beat behind the place where he lands, and in front of the boxes of the next file: one Spin sends it through them.
  const stone = edge(3) + GAP; v.lava(16.2, stone); v.floor(stone, stone + 7, 4, 'The stone'); v.foe('grunt', stone + 6.1, 4, 'The crab on the stone', { range: .2, speed: .5, wake: 12 });
  v.mark({ e0: edge(0), e1: edge(1), e2: edge(2), e3: edge(3) }); return v.end(stone + 7, 4);
}

export function* ride(b, m) { for (const e of [m.e0, m.e1, m.e2, m.e3]) { yield* b.jump(e, { short: 1.1 }); yield* b.land(); } }

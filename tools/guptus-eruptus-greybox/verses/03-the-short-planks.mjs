// THE SHORT PLANKS: the second half of the crust, from the stone with the crab on. A pile of boxes for the crab, then three planks half as long as those
// before, and firm ground. No checkpoint: who falls here begins at the first planks again.
export const name = 'The short planks';
export const lava = -3.6;

/** The same hop as before, but only half a beat to run on each: one and a half beats from plank to plank. */
const STEP = 6.3, GAP = 3;

export function build(v) {
  v.floor(0, 6.8, 0, 'The stone, behind the crab'); v.row(.6, 0, 3, 'Boxes behind the crab'); v.row(1.18, .96, 2, 'Boxes behind the crab');
  const edge = i => 6.8 + i * STEP;
  for (const i of [0, 1, 2]) v.crumble(edge(i) + GAP, edge(i + 1), i + 1, `Short planks ${i + 1}`);
  const ground = edge(3) + GAP; v.lava(6.8, ground); v.floor(ground, ground + 5.4, 4, 'Firm ground');
  v.mark({ e0: edge(0), e1: edge(1), e2: edge(2), e3: edge(3) }); return v.end(ground + 5.4, 4);
}

export function* ride(b, m) { for (const e of [m.e0, m.e1, m.e2, m.e3]) { yield* b.jump(e, { short: 1.1 }); yield* b.land(); } }

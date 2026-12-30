// THE THROAT: the crater again, and what catches him this time is a chimney. Two bare faces, and between them a kick a beat, straight up.
export const name = 'The throat';
export const lava = -5.4;

const FIRE = [9.8, 11.9];
/** The chimney is 4.8 m wide: from face to face he flies one beat. Its right face stands 3 m behind the lip, where the hang carries him; it is 12 m high. */
const WIDE = 4.8, BEYOND = 3, HIGH = 12;

export function build(v) {
  v.floor(0, 6, 0, 'Before the throat'); v.checkpoint(2.4, 0, 'under the chimney'); v.row(5.2, 0, 2, 'Boxes on the way in');
  const a = v.crater('The crater under the chimney', 10, 0, { pools: [FIRE] }), right = a.east + BEYOND, left = right - WIDE;
  v.lava(a.east, right); v.wall(right, right + .5, lava - 1.5, HIGH - 1, 'The right face'); v.wall(left - 1, left, 3, HIGH + 3, 'The left face');
  v.crate(a.east + 1.6, a.eastY + 3.9, 'wood', 'Box over the lip');
  // (the floor lies over the face: whoever comes a hand's breadth short of it gets hold of its edge and pulls himself up)
  v.floor(right, right + 8, HIGH, 'Over the chimney', { back: .5 }); v.drum(right + 5, HIGH, 'Boxes over the chimney');
  v.mark({ lip: a.west, fire: a.pools[0][0], out: a.east, outY: a.eastY, left, right, topY: HIGH }); return v.end(right + 8, HIGH);
}

export function* ride(b, m) { yield* b.enter(m.lip); yield* b.hop(m.fire); yield* b.out(m.out, m.outY); yield* b.faces(m.left, m.right, m.topY); }

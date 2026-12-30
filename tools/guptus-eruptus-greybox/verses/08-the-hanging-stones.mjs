// Over a lake of fire, higher with every hold: a rope, planks that fall, a rope, planks that fall, and steel arrows that throw him up on to the far shore.
// On a ledge over the second planks stands the stone of the bonus room: whoever climbs up the second rope and leaps from there is on it. Off its far end
// he drops on the arrows, and is on his way again.
export const name = 'The hanging stones'; export const lava = -4.6;
const BOX = 1.152;
export function build(v) {
  v.floor(0, 11, 0, 'The near shore'); v.checkpoint(3, 0, 'before the hanging stones'); v.row(5.6, 0, 2, 'On the near shore');
  // A rope swings a metre either way, once over in three beats, so that it is in reach whenever he jumps. The second is two beats ahead of the first: whoever
  // comes straight from the one finds the other just swinging his way.
  v.rope(14.6, 10.6, 10, .11, 3, 0, 'First rope'); v.crumble(19.2, 24, 1, 'First planks');
  v.rope(27.6, 12.4, 10.4, .11, 3, 1.9, 'Second rope'); v.crumble(32.2, 37, 3, 'Second planks');
  // Behind the end of either swing a box: it hangs where he lets go, and a Spin has it.
  v.crate(16.9, 2.9, 'wood', 'Behind the end of the swing, a Spin', { z: -1.3 }); v.crate(30, 3.6, 'wood', 'Behind the end of the swing, a Spin', { z: -1.3 });
  // The arrows' tops are as high as the planks before them. They throw him 3.7 m, and 5.8 m with Jump held: that is where two boxes hang, for a Spin.
  v.floor(38.6, 43.6, 3 - BOX, 'What the arrows stand on'); v.row(39.8, 3 - BOX, Array(3).fill('metalbounce'), 'Steel arrows');
  for (const [x, y] of [[45.2, 8.4], [46.4, 9]]) v.crate(x, y, 'wood', 'Over the arrows, Jump held and a Spin', { z: -1.3 });
  v.lava(11, 45.6); v.floor(45.6, 53, 5.8, 'The far shore'); v.row(49.6, 5.8, 2, 'On the far shore');
  v.floor(31.8, 38.8, 8.2, 'The ledge of the bonus stone', { thick: .5, body: false }); v.add({ t: 'bonusplatform', p: [35.4, 8.2, 0], to: [47.6, 5.9, 0], grp: 5, nm: 'The way into the bonus room' });
  // Four fruit show the way up the second rope and over to it.
  v.fruit([27.6, 5], [27.6, 6.6], [29.8, 8.8], [31.7, 9.8]);
  v.mark({ edge: 11, planks: 24, brink: 37, holdY: 1.7, holdTwoY: 2.6 }); return v.end(53, 5.8);
}
/** From the floor (or the planks) that ends at `edge` to the rope beyond it, up it to `y`, and off it at the end of a swing; with a Spin on the way, if he wants the box. */
function* over(b, edge, short, y, spin) { yield* b.jump(edge, { short, hold: 6 }); yield* b.caught({ x: 1 }); yield* b.swing({ y }); if (spin) yield* b.spin(); yield* b.land(); }
export function* ride(b, m, { all }) {
  yield* over(b, m.edge, 1.4, m.holdY, all); yield* over(b, m.planks, 1.2, m.holdTwoY, all); yield* b.jump(m.brink, { short: 1 }); yield* b.spring({ x: 1, jump: !!all });
  if (all) { yield* b.hold({ x: 1, jump: true }, 24); yield* b.spin(); } yield* b.land();
}

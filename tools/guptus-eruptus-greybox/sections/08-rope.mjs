// A tie, a roll and ONE: he hangs on the rope for one beat, kicks four times from wall to wall, a quarter-beat apart, and runs out under the kite. The first peak of the course.
import { columns, keep, slab } from './page.mjs';
import { clamp, shade } from '../kit.mjs';
import { PAINT, painted, rgb, shine } from '../look.mjs';
import { posts as starting } from './flight.mjs';
export const title = 'Rope, roll and up';
export function lay(line) {
  line.go(13).step(13.6).mark('terrace').go(17);
}

export const TOP = 13.6, LIFT = -7.9;        // height of the terrace over the ledge; the middle of the miners' basket
export const NEAR = 5.02;                    // the moment at which the rope is at its near end, if he is in step; a beat later it is at the far one, and he lets go
const ROLL = [.57, .97, 1.37, 1.77];        // his kicks, in seconds after he let go
const NOSE = [3.8, 8.8], KICK = 12.95;       // the rock the rope hangs from, and the wall across the shaft: 4.15 m from face to face
const WORN = 15.15;                          // so far the edge of the terrace is a slope
const SHAFT = [-10.1, -5.7], BAR = 30;       // the shaft the basket runs in; where the kite's bar hangs
const IRON = '#8d93b8';                      // what the miners left behind: posts, ropes, rails
const TURN = 18.5;                           // from here on the picture swings round behind him, and Up means on as well as Right

export function draw(c) {
  const rock = { tex: 'solid', color: c.C.rock }, hidden = { ...rock, invisible: true }, yaw = c.yaw(0), cream = c.C.step;
  // --- the cleft: rope, nose, shaft
  c.rope('Rope', 5.7, { foot: 2.8, len: 6, amp: .5, at: NEAR + 1.6 });
  // (both faces end just in front of him: the lens stands to the right of him, and what reaches farther toward it hides him as he meets the wall)
  c.add('wall', 'Face of the nose', NOSE[1] - .35, -.85, { y: 6, s: [3.3, 7.4, .7], yaw, ...rock });
  c.add('wall', 'Kick face under the terrace', KICK + .5, -.85, { y: -6, s: [3.3, 17.2, 1], yaw, ...rock });
  c.draw('Nose of the rock', B => { // broken columns over his head, under a slab that grows out of the gallery: the rope hangs out of the middle ones
    slab(B, c, [NOSE[0] - .15, NOSE[1] + .05], [-3.7, 2.5], [11.3, TOP - .1], shade(c.C.rock, .1), ['right', 'near', 'far', 'top']);
    for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) { const s = NOSE[0] + .7 + 1.42 * i, u = -2.6 + 1.5 * k, h = (i * 2 + k * 3) % 5; slab(B, c, [s - .71, s + .71], [u - .75, u + .75], [8.4 + .35 * ((i + k) % 3), 11.6 + .4 * h], shade(c.C.rock, .05 * h), ['right', 'near', 'far', 'top']); }
  });
  c.draw('Cream face over the shaft', B => slab(B, c, [NOSE[1] - .03, NOSE[1] + .02], [-2.5, .82], [6, 13.4], cream, ['right', 'far'])); // (cream only where he kicks)
  c.draw('Cream edge of the kick face', B => slab(B, c, [KICK - .02, KICK + .73], [-2.5, .84], [1, 11.4], cream, ['right', 'near']));
  c.voice(20, [NEAR - 1.6, ...ROLL.map(t => NEAR - 1.6 + t)], { u: -6, deep: 24, nm: 'The roll, heard in the rock' }).lip(0, { w: 5.4 });
  // --- the terrace and the bar's lane
  // The edge over the shaft is worn down to a slope. An upright lip has a hand's breadth just under it at which he can neither step on nor take hold.
  c.course.group = c.id;
  c.course.ground('Worn edge of the terrace', c.from + KICK, c.from + WORN, { edge: () => [-2.6, .9], depth: 1, color: cream, ds: .55, y: s => c.y0 + TOP - 1.4 * clamp(1 - (s - c.from - KICK) / 1.65, 0, 1), extra: { edgeGrinding: false } });
  c.floor('Terrace beside the worn edge', KICK, WORN, { u: -3.55, w: 1.9, y: TOP, thick: 1.2, edgeGrinding: false });
  c.floor('Terrace', WORN, BAR - 4, { w: 9, y: TOP, thick: 1.2, edgeGrinding: false }).floor('Tongue under the kite', BAR - 4, BAR + 3, { w: 5, y: TOP, thick: 1.2, edgeGrinding: false }); starting(c, BAR + 2.4, 2, TOP);
  // --- the slow way: basket, gallery, alcove
  c.add('mover', 'Miners\' basket', LIFT, -5.4, { y: TOP / 2, yaw, ...basket(c), axis: 'y', amp: TOP / 2, ...c.pulse.swing(1.6, 6.4) });
  c.floor('Miners\' gallery', SHAFT[1] - .1, 14.1, { u: -5.6, w: 4.4, y: TOP, thick: 1, edgeGrinding: false }).floor('Miners\' alcove', 14.1, 28.1, { u: -7.7, w: 6.4, y: TOP, thick: 1.2, edgeGrinding: false });
  c.floor('Floor of the shaft', SHAFT[0], SHAFT[1], { u: -5.5, w: 4.4, y: -.7, thick: .6, color: c.C.rock, edgeGrinding: false });
  c.add('platform', 'Rock behind the mooring', 29.05, -6.9, { y: TOP + 1.95, s: [8, 3.9, 1.9], yaw, ...rock, edgeGrinding: false }).add('platform', 'Rock beside the mooring', 27.05, -3.7, { y: TOP + .8, s: [1.6, 1.6, 2.1], yaw, ...rock, edgeGrinding: false });
  c.wall('Holds him on the gallery', SHAFT[1], KICK, { u: -3.45, side: 1, h: TOP + 2.5, thick: .4, base: TOP, ...hidden });
  c.draw('Ropes and hoist of the basket', B => { for (const s of [LIFT - 1.7, LIFT + 1.7]) slab(B, c, [s - .06, s + .06], [-7.3, -7.18], [-.7, TOP + 4.6], IRON, ['right', 'near', 'far']); slab(B, c, [SHAFT[0] - .4, SHAFT[1] + .4], [-7.45, -7.05], [TOP + 4.6, TOP + 5], IRON); });
  const posts = [-5.4, -1.9, 1.6, 5.1, 8.6, 12.1];
  c.draw('Rail of the gallery', B => { posts.forEach(s => slab(B, c, [s - .07, s + .07], [-3.6, -3.46], [TOP, TOP + 1.05], IRON)); slab(B, c, [posts[0], posts.at(-1)], [-3.56, -3.5], [TOP + .85, TOP + .93], IRON, ['right', 'top']); });
  c.draw('Lamps of the miners', B => posts.filter((_, i) => i % 2).forEach(s => slab(B, c, [s - .16, s + .16], [-3.69, -3.37], [TOP + 1.05, TOP + 1.4], c.C.safe)), shine(c.C.safe));
  // --- the rock
  columns(c, 'Shaft of the basket', [[SHAFT[0], -3.45], [SHAFT[0], -7.7], [SHAFT[1], -7.7], [SHAFT[1], -3.45]], { foot: -7, head: s => s > SHAFT[1] - .1 ? TOP - 1.2 : TOP + 9, ragged: 0, color: PAINT.shelf });
  columns(c, 'Cliff under the gallery', [[SHAFT[1], -3.5], [KICK + 1.5, -3.5]], { foot: -20, head: TOP - 1, ragged: 0, color: PAINT.rockHigh });
  columns(c, 'Cliff behind the gallery', [[SHAFT[1], -7.85], [14.1, -7.85], [14.1, -10.95], [28.1, -10.95]], { foot: TOP - 1, head: TOP + 9 });
  columns(c, 'Rock under the terrace', [[KICK + .1, -4.4], [KICK + .1, .75], [WORN + .1, .75], [WORN + .1, 4.4], [26, 4.4], [26, 2.4], [BAR + .5, 2.4], [BAR + .5, -10.9]], { foot: -20, head: TOP - 1.15, ragged: 0 });
  // --- what he finds
  c.boxes(20.1, ['ww', 'ww'], { u: -7.4, y: TOP, along: true, nm: 'In the miners\' alcove' });
  c.add('bonusplatform', 'Bonus pad', 24.5, -8, { y: TOP, to: c.p(19.1, -1.6, { y: TOP + .1 }) });
  c.fruit([[11.7, 0, 4.9], [10.1, 0, 7.2], [11.7, 0, 9.4], [10.1, 0, 11.6], [12.6, 0, 14.6]], 'From wall to wall');
  c.checkpoint(18.1, { u: 1.4, y: TOP, nm: 'Checkpoint · terrace' }).lamp(18.1, { u: 1.4, aside: -4 });
  // --- what keeps him on the line, and the turn toward the kite
  const [a, b] = SHAFT, rocks = 'Holds him out of the rock';
  keep(c, [[-14, -3.6], [a - .3, -3.6], [a - .3, -7.9], [b, -7.9]], -1, TOP + 4, rocks); keep(c, [[b + .3, -7.9], [b + .3, -3.6], [0, -3.6]], -1, TOP - .4, rocks); keep(c, [[b, -7.9], [14.3, -7.9], [14.3, -11.1], [28.4, -11.1], [30.2, -9]], TOP - .4, TOP + 12, rocks);
  for (const side of [-1, 1]) keep(c, [[-4.2, 3.05], [-.4, .91], [side < 0 ? KICK + .3 : WORN + .1, .91]].map(([s, u]) => [s, side * u]), -5, TOP + 3);
  const [x, , z] = c.p(0); c.steer('To the kite', [[x + TURN, x + 34.06], , [z - 7.8, z + 7.2]], 'E', 'lane');
}

/** The basket: a deck, and a low side on the two edges nobody crosses. */
function basket(c) {
  const b = painted([4, .6, 4], { side: c.C.moving, top: '#3cc8d0', lip: c.C.edge }), [T, L] = [c.C.moving, '#3cc8d0'].map(rgb);
  // (its own x runs across the course to the right, its own z back down it)
  for (const [x0, x1, z0, z1] of [[-2, -1.85, -2, 2], [-2, 2, 1.85, 2]]) { const y0 = .3, y1 = 1.2, P = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]], quad = (q, k) => { const n = b.vertices.length / 3; for (const v of q) { b.vertices.push(...v); b.colors.push(...k); } b.indices.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    P.forEach(([x, z], i) => { const [u, w] = P[(i + 1) % 4]; quad([[x, y0, z], [u, y0, w], [u, y1, w], [x, y1, z]], T); }); quad(P.map(([x, z]) => [x, y1, z]), L); }
  return b;
}

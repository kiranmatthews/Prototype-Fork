// 12 SEA GATE: the last wall and the last ride. The road falls in big steps to a court beside the sea. One wall bars it.
// He climbs it, and over its lip lie, all at once, the beach he started from, the green gem's island and the finish: the
// gate from the start of the course, but whole. A last rail carries him over the water to it.
import { C, SHOT } from '../kit.mjs';

/** A leg in any direction: `deg` as a component's yaw (0 north, 90 west, 180 south). Its boxes are turned with it. */
function slanted(course, x, y, z, deg) {
  const l = course.leg(x, y, z, 'S'), k = deg * Math.PI / 180, f = [-Math.sin(k), -Math.cos(k)], block = l.block.bind(l);
  l.h = { f, r: [-f[1], f[0]], yaw: deg }; l.block = (f0, f1, r0, r1, top, more) => block(f0, f1, r0, r1, top, { ...more, yaw: deg }); return l;
}
export const GATE = { from: [88, 15, 36.5], deg: 135.5, far: 42 }; // where the last rail starts, its direction (the island lies in line), and how far off the gate stands

export function build(course, a) {
  const deep = { bottom: -14 }, road = { ...deep, nm: 'road' };
  // ---- down to the sea: a rift, then big steps. No grinding on the first block: its edges would end in the rift -----------------------------------------------------------------------------
  a.block(0, 8, -6, 6, 0, { ...road, edgeGrinding: false }); a.block(12.4, 19.6, -6, 6, -2.4, road); a.block(19.6, 25.4, -6, 6, -4.6, { ...road, c: C.floor2, nm: 'great step' }); a.block(25.4, 31, -6, 6, -6.8, { ...road, nm: 'great step' });
  a.arc(8, 12.4, { y1: -2.4, up: 1.2 }); a.trail(14, 18, { y0: -2.4, n: 3 }); a.trail(22, 28, { y0: -4.6, y1: -6.8, n: 3 }); a.crates(17.2, 4.2, 'w/ww', -2.4);
  course.pit(100, 124, -12, -7.6, 2, { nm: 'rift' });
  a.wall(-14, 11.6, 6.1, 28, -27, 8.4, { c: C.jungle, nm: 'west bank' }); a.wall(11.6, 27.6, 6, 28, -27, 7.05, { c: C.jungle2, nm: 'west bank' }); a.wall(-10, 11, 9, 26, 8.4, 13.4, { c: C.jungle2, nm: 'west crown' });
  a.wall(-14, 14, -20, -6, -27, 8.3, { c: C.jungle, nm: 'east bank' }); a.wall(14, 26, -18, -6, -27, 5, { c: C.jungle2, nm: 'east bank' }); a.wall(-8, 10, -19, -9, 8.3, 12.6, { c: C.jungle2, nm: 'east crown' });

  // ---- the court ---------------------------------------------------------------------------------------------------------------
  const b = a.from(46, 0, -8.8, 'right'), W = 11; // heading west, y 4.2; the wall's face is at f 11
  b.block(-11, 7.6, -12, 15.4, 0, { ...deep, nm: 'court' }); b.block(7.6, W, -12, -1.6, 0, { ...deep, nm: 'court' });
  b.block(-10.9, -9.6, -11.9, 11, 2.4, { ...deep, c: C.floor2, nm: 'parapet' }); b.block(-9.6, 4, -11.9, -10.6, 2.4, { ...deep, c: C.floor2, nm: 'parapet' });
  b.checkpoint(-3.6, 5.4, 0, 'sea wall'); b.crates(-7.4, -8.6, 'w/ww/www', 0);
  course.pit(100, 104.4, 8, 14.1, 2, { nm: 'crack' });
  // ---- the last wall: up, up, across the crack, up the net --------------------------------------------------------------------------
  b.block(8, W, -9, -3.8, 2.4, { bottom: 0, c: C.ledge, nm: 'wall block' });
  b.block(W, W + 3.6, -12, -9, 10.8, { ...deep, c: C.temple2, nm: 'sea wall' }); b.block(W, W + 3.6, -9, -1.6, 6, { ...deep, c: C.ledge, nm: 'wall ledge' });
  b.block(W, W + 3.6, 1.6, 8, 7, { ...deep, c: C.ledge, nm: 'wall ledge' }); b.block(W, W + 3.6, 8, 12, 10.8, { ...deep, c: C.temple2, nm: 'sea wall' });
  // only the rail is to be ground up here, so the top's own edges are not
  const top = { ...deep, c: C.temple, edgeGrinding: false, nm: 'sea wall' };
  b.block(W + 3.6, W + 17, -10, -1.6, 10.8, top); b.block(W + 5, W + 17, -1.6, 1.6, 10.8, { ...top, c: C.temple2 }); b.block(W + 3.6, W + 17, 1.6, 12, 10.8, top);
  b.wall(W - .4, W + 13, 12, 18, -18, 18.4, { c: C.wall, nm: 'sea wall tower' }); b.wall(W + 2, W + 10, 12.6, 17, 18.4, 23, { c: C.wall2, nm: 'sea wall tower' });
  b.net(W + 3.6, 4.6, 10.8, { len: 3.8, w: 5, nm: 'last net' });
  b.crates(W + 1.6, -7.6, 'l', 6); b.arc(W + 1.6, W + 1.6, { r0: -1.6, r1: 1.6, y0: 6, y1: 7 }); b.trail(W + 3, W + 3, { r0: 4.6, y0: 7.4, y1: 10, n: 3 });
  b.checkpoint(W + 7.4, 1.6, 10.8, 'last ride'); b.crates(W + 13.6, 4.6, 'ww/ww', 10.8);
  // the picture turns to the wall where the road does, not while he is still on the steps
  b.view(3, W + 9, -20, 20, -4, 14, SHOT.climb); b.view(-14, 9, -20, 4, -4, 14, SHOT.climb);

  // ---- the last ride: a broken causeway, only its piers and a rail are left -----------------------------------------------------------
  const d = slanted(course, ...GATE.from, GATE.deg), G = GATE.far;
  d.block(-6, 3, -2.6, 2.6, .02, { h: 3, c: C.ledge, edgeGrinding: false, nm: 'stub of the causeway' });
  d.rail([[3.4, 0, .2], [12, 0, -.3], [20, 0, -3.3], [25.5, 0, -3.7], [30.5, 0, -2.9], [32.5, 0, -2.8]], { nm: 'last rail' });
  for (const [f, y] of [[11, -5.4], [20, -9]]) d.block(f - 1.4, f + 1.4, -1.6, 1.6, y, { bottom: -29, c: C.wall2, nm: 'causeway pier' });
  d.trail(4, 30, { y0: 0, y1: -3.4, n: 8 });
  // ---- the sea gate ---------------------------------------------------------------------------------------------------------------------
  d.block(G - 14, G + 10, -13, 13, -4.6, { bottom: -29, c: C.jungle2, nm: 'gate rock' }); d.block(G - 11.6, G + 6, -7, 7, -3.4, { bottom: -5, nm: 'gate floor' });
  for (const s of [-1, 1]) {
    const w = (f0, f1, r0, r1, y0, y1, c) => d.wall(f0, f1, Math.min(s * r0, s * r1), Math.max(s * r0, s * r1), y0, y1, { c, nm: 'sea gate pylon' });
    w(G - 4, G + 4, 5, 12, -4.8, 6.4, C.wall); w(G - 2.8, G + 2.8, 6, 11, 6.4, 12.6, C.wall2);
  }
  d.wall(G - 2, G + 2, -6.2, 6.2, 6.4, 9.6, { c: C.ledge, nm: 'lintel' });
  d.block(G + 8.4, G + 10, -13, 13, -3.4, { bottom: -5, c: C.floor2, nm: 'parapet' });
  d.block(G - 14, G - 6.4, 10, 12.9, -2.4, { bottom: -5, c: C.wall, nm: 'broken wall' }); d.block(G + 5.4, G + 8.4, 9.6, 12.9, -1.4, { bottom: -5, c: C.wall, nm: 'broken wall' }); // the edge above the first beach
  { const p = d.at(G, 0, -3.4); course.add({ t: 'gate', p, yaw: GATE.deg }); }
  // ---- what the sea does not carry: the promontory between the first beach and the gate, and slabs that end a fall -----------------
  course.box([56, -14, -34], [84, 7, 14.4], { t: 'wall', c: C.jungle, nm: 'promontory' }); course.box([56.1, -14, 14], [66, 5.4, 52], { t: 'wall', c: C.jungle2, nm: 'promontory' });
  course.pit(56, 84, -34, 14.4, 8.6, { floor: false, nm: 'promontory' }); course.pit(56, 66, 14.4, 48, 7, { floor: false, nm: 'promontory' });

  // ---- camera and the scripted player -------------------------------------------------------------------------------------------------------
  for (const [f, y] of [[-4, 0], [2, 0], [8, -.4], [14, -2.4], [20, -3.6], [26, -6], [33, -8.8], [40, -8.8]]) a.cam(f, 0, y); a.cam(46, 0, -8.8, 6);
  for (const [f, r, y] of [[5, 0, 0], [10, 1, 2], [14, 1.6, 8], [16.6, 1.8, 10.8]]) b.cam(f, r, y); b.cam(20.4, -1.6, 10.8, 3); b.cam(23, -7, 10.8);
  for (const [f, y] of [[1, 0], [6, 0], [12, -.3], [17, -2.2], [22, -3.5], [27, -3.6], [32, -3], [38, -3.4], [G, -3.4], [G + 8, -3.4]]) d.cam(f, 0, y);
  a.run(5, 0).hop(8, 16, { y1: -2.4 }).run(22.6, 0, { y: -4.6 }).run(28.4, 0, { y: -6.8 }).run(36, 1, { y: -8.8 });
  b.run(1, -4).hop(7.8, 9.6, { r: -6.4, y1: 2.4 }).hop(10.8, 12.6, { r: -6.4, r1: -5, y: 2.4, y1: 6, hang: true }).hop(12.8, 12.8, { r: -1.6, r1: 3.8, y: 6, y1: 7 });
  b.act('climb', W + 6, 4.6, 10.8, { at: b.at(W + 3, 4.6, 7) }); b.run(20, -1, { y: 10.8 });
  d.act('grind', G - 3, 0, -3.4, { on: d.at(3.4, 0, .2) }); d.act('gate', G, 0, -3.4);
}

// 6. The house of bones (1042 to 1342). On foot, from the side. Verb: be small.
// He looks for something he has dropped, and each time the search itself is the way on: he takes the lid off, drums on the table, puts four fingers
// through the wall (they are the stair), pulls the floor away, looks in at the window, holds a room to his ear (it is the lift), wipes the roof with
// his hand and at last brings down his fist, which throws him out. x = metres into the house, y = metres over its sill, u + is towards the lens.
import { boardTrip } from '../bones.mjs';
import { kit } from './house-parts.mjs';
import { rooms } from './house-rooms.mjs'; import { search } from './house-search.mjs';
export const A = 1042;
/** Heights of the floors, in the order he meets them. */
export const H = { shelf: 6.4, nave: 17.8, attic: 22.8, ridge: 21, yard: -6 };
export const house = {
  key: 'house', name: 'The house of bones',
  layout({ plan, relief }) {
    plan.go(1342 - plan.length); const to = (x, dy = 0, ease = false) => relief.to(A + x, dy, null, ease);
    to(101); to(125, H.shelf, true); to(159); to(173, H.nave - H.shelf, true); to(178); to(194, H.attic - H.nave, true); to(210); to(249, H.ridge - H.attic); to(268, 6 - H.ridge, true); to(281, H.yard - 6, true); to(300);
  },
  build(ctx) {
    const { c, shots, light, guide } = ctx, K = kit(ctx, A), S = (x, o) => shots.push({ s: A + x, ...o }), L = (x, o) => light.push({ s: A + x, ...o });
    (ctx.onFoot ??= []).push([A, 1342]);
    { const p = c.p((A - 2 + 1736) / 2, 0); c.put({ t: 'zone', p: [p[0], 0, p[2]], s: [1736 - A + 2, 1, 14], dir: 'E', sideOn: true, nm: 'Seen from the side' }); }
    rooms(ctx, K, H); search(ctx, K, H, A);
    // The house is walked: whoever has mounted his board loses it at the door, under the table and before the shaft. (A walker passes and notices nothing.)
    for (const [x, name] of [[14.2, 'House door'], [89.6, 'Under the table'], [158.8, 'Before the shaft']]) boardTrip(c, A + x, name);
    // Unseen walls keep him on the line; they open like a funnel to the hip and to the top of the wall, and to the back before the ladder in the shaft. (Where two of them meet the slanted one runs on past the end of the other: nobody is to stand against an end.)
    for (const e of [-1, 1]) for (const [a, b] of e > 0 ? [[14, 297]] : [[14, 166.2], [175.6, 297]]) c.put({ t: 'wall', p: K.at((a + b) / 2, e * 1.2, -14), s: [b - a, 84, .6], invisible: true, containment: true, nm: 'House line' });
    for (const e of [-1, 1]) c.put({ t: 'wallpath', p: K.at(0, 0, -20), pts: [[-1, e * 5.05], [5, e * 4.2], [12.5, e * 1.2], [15, e * 1.2]], w: .6, rise: 60, invisible: true, containment: true, nm: 'House line' }, { t: 'wallpath', p: K.at(0, 0, -20), pts: [[296, e * 1.2], [300.5, e * 2.6]], w: .6, rise: 60, invisible: true, containment: true, nm: 'House line' });
    c.put({ t: 'wallpath', p: K.at(0, 0, -20), pts: [[165.9, -1.2], [165.9, -5.1], [170.4, -5.1], [174.4, -1.15], [177, -1.15]], w: .5, rise: 60, invisible: true, containment: true, nm: 'House line' });

    // ---- light: amber while there is a roof, blue when it has gone ----
    const IN = { fogColor: '#20162a', fogNear: 70, fogFar: 300, rain: 0, distant: 0, rider: .75, ambientSky: '#c79a78', ambientGround: '#5a3a4a', ambientIntensity: .95, sunIntensity: .55, sunColor: '#ffd9a8', fillColor: '#7a4a80', fillIntensity: .5 }, OUT = { fogColor: '#262544', fogNear: 90, fogFar: 380, rain: .85, distant: .35, rider: .9, ambientSky: '#8797da', ambientGround: '#41355e', ambientIntensity: 1.2, sunColor: '#c6d3ff', sunIntensity: 1.3, fillColor: '#7a6bd0', fillIntensity: .5 };
    L(-2, { ...OUT, rain: .8 }); L(8, { ...OUT, rain: .6 }); L(17, IN); L(46, IN); L(60, OUT); L(296, OUT);

    // ---- lenses ----
    // (it comes out of the hip on his right, over the low wall, and is a little behind him when the gable stands before him)
    S(0, { distance: 23, height: 5.4, fov: 56, orbit: -106, lead: 11, lift: 7.4 }); S(6.5, { distance: 30, height: 6.5, fov: 54, orbit: -111, lead: 15, lift: 8.5 }); S(9.5, { distance: 33, height: 6, fov: 48, orbit: -104, lead: 11, lift: 7 }); S(15, { distance: 37, height: 5.4, fov: 37, orbit: -92, lead: 5, lift: 4.6 }); S(24, { distance: 38, height: 5, fov: 36, orbit: -90, lead: 4, lift: 4.6 }); S(40, { distance: 40, height: 5, fov: 37, orbit: -90, lead: 5, lift: 4.8 });
    S(52, { distance: 54, height: 6, fov: 42, orbit: -90, lead: 4, lift: 10 }); S(68, { distance: 60, height: 6, fov: 43, orbit: -90, lead: 2, lift: 13 }); S(80, { distance: 42, height: 4.6, fov: 38, orbit: -90, lead: 5, lift: 6 }); S(96, { distance: 42, height: 5, fov: 38, orbit: -90, lead: 9, lift: 6 });
    S(110, { distance: 48, height: 6, fov: 38, orbit: -90, lead: 4, lift: 6 }); S(123, { distance: 52, height: 6.5, fov: 40, orbit: -90, lead: -6, lift: 6 }); S(131, { distance: 54, height: 6.5, fov: 40, orbit: -90, lead: -10, lift: 6 }); S(139, { distance: 48, height: 7, fov: 38, orbit: -90, lead: 4, lift: 3 }); S(146, { distance: 44, height: 7, fov: 38, orbit: -90, lead: 7, lift: 2 }); S(156, { distance: 44, height: 7, fov: 38, orbit: -90, lead: 7, lift: 4 });
    S(166, { distance: 44, height: 4, fov: 36, orbit: -90, lead: 1, lift: 2 }); S(171, { distance: 50, height: 5, fov: 38, orbit: -90, lead: 6, lift: 4 }); S(177, { distance: 58, height: 7, fov: 36.5, orbit: -90, lead: 10.5, lift: 7.5 }); S(192, { distance: 58, height: 7, fov: 36.5, orbit: -90, lead: 6, lift: 7.5 }); S(207, { distance: 56, height: 6, fov: 37.5, orbit: -90, lead: 4, lift: 6.5 });
    S(216, { distance: 56, height: 6, fov: 38.5, orbit: -90, lead: 1, lift: 7 }); S(244, { distance: 55, height: 7, fov: 38.5, orbit: -90, lead: 3, lift: 5 }); S(262, { distance: 56, height: 8, fov: 40, orbit: -90, lead: 7, lift: 4.5 }); S(280, { distance: 66, height: 9, fov: 43, orbit: -90, lead: 0, lift: 12 }); S(293, { distance: 66, height: 8, fov: 42, orbit: -90, lead: -3, lift: 10 }); S(299.5, { distance: 67, height: 8, fov: 41, orbit: -90, lead: 0, lift: 9.5 });
    guide([[A, 0], [1342, 0]], { fruit: false });
  },
};

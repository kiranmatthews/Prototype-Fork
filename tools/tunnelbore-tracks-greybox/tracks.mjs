import { c, draw, lens, colours as C, scene, WINCH, CUT, WELL, SPAN, EXIT } from './survey.mjs';
import { lerp, range, smooth } from '../ripcord-river-greybox/kit.mjs';

// Guard stones pinch the outer lanes. A skater can always follow the brass
// line without needing to ollie over the obstruction.
function shoulder(s, side, inner, name) {
  const edges = [[-6, 8], [-3, inner + 1.3], [-1.7, inner], [2.5, inner], [5, 8]];
  const points = [...edges.map(([d, u]) => [s + d, side * u]), [s + 5, side * 9], [s - 6, side * 9]];
  const h = c.y(s);
  draw(name, b => {
    b.prism(c.foot(points), h - 1.1, h + 1.65, C.ink, { top: .91 });
    b.prism(c.foot(points), h + 1.65, h + 1.94, C.gold, { top: .94 });
    // The broken base catches the board. The pursuer smashes it open.
    for (let j = 0; j < 3; j++) {
      const x = s + (j - 1) * 1.42, u = (inner + 2.4 + j * 1.22) * side;
      const height = j === 1 ? 1.87 : .87;
      b.box(c.p(x, u, 0, h + 1.94 + height / 2), [2.1, height, 1.95],
        c.yaw(s) + 17 * (j - 1), s < CUT ? C.stone : s < SPAN ? C.jade : C.rust);
    }
  }, { solid: true, cue: { by: 'boulder', burst: 10, dust: 2, quake: .25 } });
  for (let k = 0; k < 3; k++) {
    const a = s - 24 + 5.3 * k, u = side * (inner + 1.7 - k);
    const arrow = [[a - 1.3, u], [a, u - 1.8 * side], [a + 1.3, u]];
    c.paint('Arrow shadow', arrow, .93, C.ink, { lift: .07 });
    c.paint('Go round', arrow, .58, C.gold, { lift: .09 });
  }
}
function boards(s, w) {
  c.put({ t: 'speedpad', p: c.p(s, 0, .035), s: [w, .16, 5], yaw: c.yaw(s),
    speed: 21, cycle: 1.45, boards: true, nm: 'Board the line' });
}
function arrows(a) {
  for (const s of [a, a + 1.32]) {
    const points = [[s, -1.25], [s + .84, 0], [s, 1.25]];
    c.paint('Track direction', points, .65, C.ink, { lift: .072 });
    c.paint('Track direction', points, .4, C.gold, { lift: .087 });
  }
}
function lip(s) {
  c.decal('White · ride off', [[[s - .8, -8], [s - .08, -8], [s - .08, 8], [s - .8, 8]]], C.light);
}
function rail(a, b, u, name) {
  const points = range(a, b, 2).map(s => c.p(s, u, .9));
  c.rail(name, points, { wobble: .15 });
  draw(name + ' · stanchions', body => {
    for (const s of range(a, b, 4)) c.block(body, s, u, [.23, .88, .23], { color: C.iron });
  });
  c.fruit(range(a + 2, b - 2, 6).map(s => c.p(s, u, 2.6)), name);
}
function guide(keys) {
  for (let j = 1; j < keys.length; j++) {
    const [a, left] = keys[j - 1], [b, right] = keys[j];
    for (const s of range(a, b, 9).slice(1)) {
      const u = lerp(left, right, smooth((s - a) / (b - a)));
      c.fruit([c.p(s, u, 1.05)], 'Downhill line');
    }
  }
}
function kerb(a, b, side, cue) {
  c.wall('Track kerb', a, b, { u: 8 * side, side, thick: 1.1, h: .86,
    color: C.stone, inner: true, extra: { edgeGrinding: true, cue } });
}
function terrace(a, b, nm, color) {
  scene(a);
  c.ground(nm, a, b, { w: 17, depth: 2.4, color, rims: [0, 0] });
  for (const side of [-1, 1]) kerb(a, b, side);
}
function boundary(a, b) {
  c.bound(a, b, { narrow: [[b - 3, b, 0, 5.15]], late: .6 });
}
// The weight of the rider unpins the two outer walks after each crossing.
// The railway stays up to carry the stone, even on a very fast escape.
function lastTruss() {
  const joints = [1340, 1351, 1361, 1370, EXIT + 19];
  for (let i = 1; i < joints.length; i++) {
    const a = joints[i-1], b = joints[i], m = (a + b) / 2;
    scene(a);
    const color = i % 2 ? C.limestone : C.sand;
    const dir = i % 2 ? 1 : -1;
    const cue = {
      by: 'boulder', zone: [...c.p(b - 2, 0, 4), 2, 16, 20], delay: .12, shake: .12,
      to: { move: [0,-38,dir*6], turn: dir * 97, axis: [1,0,0], pivot: c.p(m) },
      seconds: 1.34, gone: true, dust: 1.7, quake: .32,
    };
    c.ground('Shearing span ' + i, a, b, { w: 8.2, depth: 2.4, color, rims: [0,0],
      extra: { cue, solidSides: false } });
    draw('Truss joints', body => {
      for (const k of [-1,1])
        body.box(c.p(m, k * 2.33, .02), [.33, .075, b - a], -90, C.iron);
      for(const s of range(a + .48, b - .48, 2.4))
        body.box(c.p(s, 0, .005), [6.35, .035, .46], -90, C.wood);
      body.box(c.p(a + .2, 0, .03), [8.2, .08, .4], -90, C.rust);
    }, { cue });
    for (const k of [-1,1]) {
      const peel = {
        by: 'runner', zone: [...c.p(b + 3, 0, 4), 3, 18, 20], delay: dir === k ? .14 : .24, shake: .14,
        to: { move: [0,-25,k*4], turn: k * 106, axis: [1,0,0], pivot: c.p(m, k * 4.1) },
        seconds: 1.28, gone: true, dust: 1.4, quake: dir === k ? .21 : 0,
      };
      c.ground('Folding walk ' + i, a, b, { edge: () => k > 0 ? [4.1,8.5] : [-8.5,-4.1],
        depth: 2.4, color, rims: [0,0], extra: { cue: peel, solidSides: false } });
      kerb(a, b, k, peel);
      draw('Parting cables', body => {
        body.box(c.p(a + .2, 6.05 * k, .03), [3.9, .08, .4], -90, C.rust);
        body.box(c.p(m, k * 6.8, -3.1), [1.1, 2.16, b - a], -90, C.wood);
        body.box(c.p(m, k * 6.8, -4.2), [1.3, .5, b - a], -90, C.iron);
        const height = s => 2.25 + .038 * (s - 1359.5) ** 2;
        const y = (height(a) + height(b)) * .5, rise = height(b) - height(a);
        const z = k * 8.43;
        body.box(c.p(m, z, y), [Math.hypot(b-a,rise),.41,.43], 0, C.iron,
          { roll: Math.atan2(rise, b-a) * 180 / Math.PI });
        body.box(c.p(m,z,y / 2), [.26,y,.26], 0, C.wood);
        body.box(c.p(m,z,y), [.69,.71,.69], 0, C.gold);
      }, { cue: peel });
    }
  }
  c.put({t:'pit', p:c.p(1360,0,-15),s:[39,1,22],invisible:true,nm:'The missing viaduct'});
}
// A diagonal, low kicker off one of the two tracks. The centre stays clear.
function jumpRail(a, b, sign) {
  const u = sign * 4;
  c.ground('Ore chute', a, a + 9, { edge: () => [u - 2.7, u + 2.7],
    y: (s, w) => c.y(s, w) + 1.85 * (s - a) / 9, depth: 2.5, color: '#f28236',
    extra: { solidSides: false, sweptLanding: true } });
  c.fruit(range(a + 6, a + 24, 3).map(s => c.p(s, u, 2 + 2.6 * Math.sin(Math.PI * (s - a - 6) / 18))), 'Kicker line');
  rail(a + 25, b, u, 'Upper ore rail');
}

export function tracks() {
  scene(0);
  terrace(20, 74, 'The portal', C.sand);
  c.put({ t: 'clock', p: c.p(43, 3.85), nm: 'Station clock' });
  c.put({ t: 'wall', p: c.p(37, 0, -1), s: [20, 16, 1], tex: 'solid', color: C.stone, invisible: true, containment: true, nm: 'Back of the plug' });
  for (const [s, u, h] of [[43, -3, 0], [43, -4.16, 0], [43, -4.16, 1.152]])
    c.crate(s, u, { lift: h, nm: 'Supplies beside the start' });
  boards(63, 16.3);
  terrace(74, 173, 'The mine throat', C.sand);
  scene(120);
  shoulder(144, -1, 1.2, 'Broken left pier');
  terrace(173, 256, 'Upper track', C.sleeper);
  rail(180, 237, -7.35, 'Inside rail');
  shoulder(226, 1, .96, 'Broken right pier');
  terrace(256, 318, 'The fan', C.sand);
  terrace(318, WINCH, 'Winch station', C.sand);
  lip(173); lip(256);
  guide([[62, 0], [118, 0], [144, 2.5], [166, 1.5], [204, -2.5], [237, -2.6], [270, 1.4], [310, .6], [331, 0]]);
  boundary(20, WINCH);
  lens([42, 8.8, 3.2, 48, .6, 1.6], [66, 11, 3.7, 49, 1, 1.9],
    [85, 18, 5.4, 52, -1, 4.2], [106, 35, 6.6, 34, 2, 4.1],
    [135, 42, 12, 37, 6, 2.5], [170, 35, 11.5, 42, 6, 2.1],
    [211, 39, 12, 39, 5.5, 2, -9], [253, 40, 10, 39, 6, 2.1, -11],
    [292, 35, 9, 42, 4, 2.6], [314, 26, 7, 45, 3, 2]);

  terrace(WINCH + 153, CUT, 'Mine entrance', C.sand);
  arrows(502);
  scene(CUT);
  boards(CUT - 7, 15.8);
  terrace(CUT, CUT + 8, 'Release gate', C.sand);
  terrace(CUT + 8, 603, 'Wheel race', C.sand);
  shoulder(578, 1, .1, 'Broken waterwheel');
  terrace(603, 689, 'The flume', C.limestone);
  jumpRail(618, 678, -1);
  scene(675);
  terrace(689, 750, 'Split track', C.sleeper);
  shoulder(721, -1, -1.1, 'Hinged sluice');
  terrace(753.5, 816, 'Low line', C.sand);
  terrace(816, WELL, 'Drainage floor', C.sand);
  shoulder(788, 1, 0, 'Spilled ore');
  lip(603); lip(750);
  c.put({ t: 'pit', p: c.p(751.75, 0, -6), s: [22, 1, 6], yaw: c.yaw(752), invisible: true, nm: 'Tailrace' });
  guide([[526, 0], [560, -2], [584, -3.2], [617, .3], [671, .7], [710, 3.4],
    [741, 3.5], [760, 1.1], [784, -3.4], [799, -3.1], [828, 0]]);
  boundary(WINCH + 153, WELL);
  lens([526, 22, 5.5, 50, 1, 3.8], [545, 32, 7, 38, 2, 4.7], [579, 39, 11, 41, 6, 2.6, 9],
    [612, 40, 12, 37, 6, 3, 5], [648, 34, 8.5, 44, 3, 2.5, -5],
    [683, 49, 13, 36, 6, 4, -10], [721, 40, 12, 39, 6, 2.1], [752, 39, 12, 40, 6, 1.5, 7],
    [793, 37, 10.5, 42, 6, 2.5], [810, 28, 7, 48, 4, 2.1]);

  terrace(WELL + 186, SPAN, 'Bonus siding', C.sand);
  arrows(1033);
  arrows(1048);
  scene(SPAN);
  boards(SPAN - 8, 15.8);
  terrace(SPAN, SPAN + 8, 'The capstone', C.sand);
  terrace(SPAN + 8, 1140, 'Gold line', C.sleeper);
  terrace(1140, 1216, 'East gallery', C.sand);
  shoulder(1169, 1, -.85, 'Ruptured trestle');
  rail(1146, 1209, -4.65, 'Escapement rail');
  terrace(1216, 1278, 'West gallery', C.sand);
  shoulder(1241, -1, -1.2, 'Fallen abutment');
  terrace(1278, 1340, 'The knife edge', C.sleeper);
  lastTruss();
  lip(1140); lip(1278);
  guide([[1070, 0], [1126, 0], [1166, -3.55], [1197, -2.1],
    [1234, 3.45], [1257, 3.5], [1294, -.5], [1353, 0]]);
  boundary(WELL + 186, EXIT + 19);
  lens([1069, 22, 5, 52, 1, 4.2], [1087, 31, 7, 46, -.5, 7.3],
    [1107, 41, 9, 34, 4, 3.8], [1154, 42, 13, 36, 6, 2, 11],
    [1204, 35, 10, 42, 5, 2.8], [1245, 43, 13, 37, 6, 2.2, -8],
    [1288, 42, 11, 41, 5, 2.6], [1324, 48, 12, 30, 4, 3], [1352, 29, 6, 46, 3, 2.9]);
}

import { c, draw, lens, colours as C, scene } from './survey.mjs';
import { BEND, WINCH_DOOR, WINCH, CUT, WELL_DOOR, WELL, SPAN, TRUSS, BRINK, LAND, BANK, bends, lines } from './route.mjs';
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

// The kerbs, floor and guides all follow the same centreline. The short
// straight ends join a narrow climbing deck on one side and a wide
// railway on the other, with room to carve on the outside of the arc.
function stationTurn({ at, entering }) {
  scene(at);
  const end = at + BEND;
  const width = s => entering
    ? 5.4 + 2.6 * smooth((s - at) / 13) - 1.8 * smooth((s - end + 11) / 11)
    : 2.4 + 5.6 * smooth((s - at) / 14);
  const floor = (nm, a, b, half) => c.ground(nm, a, b, {
    edge: s => [-half(s), half(s)], color: C.limestone, depth: 2.6, rims: [0, 0], ds: 1,
  });
  floor(entering ? 'Station approach' : 'Departure curve', at, end, s => width(s) + .5);
  // Continue the stone and brass into a tapered apron. The coping
  // drops flush with the gallery before the first checkpoint.
  if (entering) floor('Station apron', end, end + 13, s => lerp(width(end) + .5, 2.4, (s - end) / 13));
  const stop = entering ? end + 13 : end;
  const edge = s => s <= end ? width(s) : lerp(width(end), 1.9, (s - end) / 13);
  const height = s => .75 - .71 * smooth((s - end) / 13);
  for (const side of [-1, 1]) {
    c.wall('Turning parapet', at, stop, {
      u: s => side * edge(s), side, thick: .87, h: height, ds: 1, color: C.stone,
      inner: true, extra: { edgeGrinding: true },
    });
    c.paint('Gold rim', range(at, stop, 1).map(s => [s, side * (edge(s) + .36)]), .36, C.gold,
      { y: s => c.y(s) + height(s), lift: .02 });
  }
  c.bound(at, end, { ds: 1 });
  for (const offset of [6, 21, 36]) arrows(at + offset);
  c.fruit(range(at + 4, end - 4, 6).map(s => c.p(s, 0, 1.1)), 'Follow the bend');
}
// The weight of the rider unpins the two outer walks after each crossing.
// The railway stays up to carry the stone, even on a very fast escape.
function lastTruss() {
  const joints = [0, 11, 21, 30, 39].map(x => TRUSS + x);
  for (let i = 1; i < joints.length; i++) {
    const a = joints[i-1], b = joints[i], m = (a + b) / 2;
    scene(a);
    const color = i % 2 ? C.limestone : C.sand;
    const dir = i % 2 ? 1 : -1;
    const cue = {
      by: 'boulder', zone: [...c.p(b - 2, 0, 4), 20, 16, 2], delay: .9, shake: .14,
      to: { move: [-dir*6,-38,0], turn: dir * 97, axis: [0,0,1], pivot: c.p(m) },
      seconds: 1.34, gone: true, dust: 1.7, quake: .32,
    };
    c.ground('Shearing span ' + i, a, b, { w: 8.2, depth: 2.4, color, rims: [0,0],
      extra: { cue, solidSides: false } });
    draw('Truss joints', body => {
      for (const k of [-1,1])
        body.box(c.p(m, k * 2.33, .02), [.33, .075, b - a], -180, C.iron);
      for(const s of range(a + .48, b - .48, 2.4))
        body.box(c.p(s, 0, .005), [6.35, .035, .46], -180, C.wood);
      body.box(c.p(a + .2, 0, .03), [8.2, .08, .4], -180, C.rust);
    }, { cue });
    for (const k of [-1,1]) {
      const peel = {
        by: 'runner', zone: [...c.p(b + 3, 0, 4), 20, 18, 3], delay: dir === k ? .14 : .24, shake: .14,
        to: { move: [-k*4,-25,0], turn: k * 106, axis: [0,0,1], pivot: c.p(m, k * 4.1) },
        seconds: 1.28, gone: true, dust: 1.4, quake: dir === k ? .21 : 0,
      };
      c.ground('Folding walk ' + i, a, b, { edge: () => k > 0 ? [4.1,8.5] : [-8.5,-4.1],
        depth: 2.4, color, rims: [0,0], extra: { cue: peel, solidSides: false } });
      kerb(a, b, k, peel);
      draw('Parting cables', body => {
        body.box(c.p(a + .2, 6.05 * k, .03), [3.9, .08, .4], -180, C.rust);
        body.box(c.p(m, k * 6.8, -3.1), [1.1, 2.16, b - a], -180, C.wood);
        body.box(c.p(m, k * 6.8, -4.2), [1.3, .5, b - a], -180, C.iron);
        const height = s => 2.25 + .038 * (s - (TRUSS + 19.5)) ** 2;
        const y = (height(a) + height(b)) * .5, rise = height(b) - height(a);
        const z = k * 8.43;
        body.box(c.p(m, z, y), [Math.hypot(b-a,rise),.41,.43], -90, C.iron,
          { roll: Math.atan2(rise, b-a) * 180 / Math.PI });
        body.box(c.p(m,z,y / 2), [.26,y,.26], 0, C.wood);
        body.box(c.p(m,z,y), [.69,.71,.69], 0, C.gold);
      }, { cue: peel });
    }
  }
  c.put({t:'pit', p:c.p(TRUSS + 19.5,0,-15),s:[22,1,39],invisible:true,nm:'The missing viaduct'});
}
// A pair of gold rails rides on the iron girders. The girders end over
// the ore sink. Only the two grind lines bend round it to the other side.
function oreSink() {
  const lip = BRINK - 30, start = BRINK - 62;
  terrace(TRUSS + 39, lip, 'Switch bed', C.ink);
  terrace(LAND, BANK, 'Receiving bank', C.sand);
  c.put({ t: 'pit', nm: 'Ore sink', p: c.p((lip + LAND) / 2, 0, -9),
    s: [26, 1, LAND - lip], invisible: true });
  for (const side of [-1,1]) {
    const point = s => {
      const split = smooth((s - (BRINK - 18)) / 21) - smooth((s - BRINK - 32) / 34);
      const lift = .1 + .42 * smooth((s - start) / 16) + .85 * split;
      return c.p(s, side * (1.6 + 6 * split), lift);
    };
    const path = [start, start + 16, BRINK - 18, BRINK + 3, BRINK + 32, LAND - 2, LAND + 6];
    const samples = path.flatMap((s,i) => i ? range(path[i-1], s, 1.65).slice(1) : [s]);
    c.rail(side < 0 ? 'North bypass' : 'South bypass', samples.map(point), { wobble: .06, color: C.gold });
    // Stop the fruit at the approach. A chain on the far side would
    // pass directly in front of the skater during the plunge.
    c.fruit(range(start, start + 16, 5).map(s => {
      const [x,y,z] = point(s); return [x, y + 1.25, z];
    }), 'Take the gold rail');
    // A bright flange under the actual grind surface makes the forks
    // legible against the dark shaft even at the widest camera angle.
    draw('Brass bypass girder', b => {
      const knots = samples.filter(s => path.includes(s) || (s > BRINK - 18 && s < BRINK + 3)
        || (s > BRINK + 32 && s < LAND - 2));
      for (let j = 1; j < knots.length; j++) {
        const a = point(knots[j-1]), p = point(knots[j]);
        const [x,y,z] = p.map((v,k) => v-a[k]), m = p.map((v,k) => (v+a[k])/2);
        const yaw = Math.atan2(x,z) * 180 / Math.PI;
        const tilt = -Math.atan2(y,Math.hypot(x,z)) * 180 / Math.PI;
        const d = Math.hypot(x,y,z) + .04;
        b.box([m[0],m[1]-.2,m[2]], [.54,.26,d], yaw, C.gold, { tilt });
        b.box([m[0],m[1]-.47,m[2]], [.36,.31,d], yaw, C.iron, { tilt });
      }
    });
    for (const s of [start - 8, start - 3, start + 2, start + 7]) {
      const arrow = [[s - 1.6, side*5.9], [s, side*3.3], [s + 1.6, side*5.9]];
      c.paint('Take the rails', arrow, .66, C.gold, { lift: .085 });
    }
    draw('Ore chute · dead end', b => {
      // A matched pair of narrow, exposed beams supports the stone until
      // the exact lip. No cross-member under its flight or under the grind.
      const u = side * 1.6;
      b.box(c.p(BRINK - 15,u,-.48), [.78,1.86,30], -180, C.iron);
      b.box(c.p(BRINK - 9,u,.48), [.28,.15,18], -180, C.rust);
      for (const s of range(lip + 1, BRINK - 1, 4)) {
        b.box(c.p(s,u,-.59), [1.03,1.53,.46], -180, C.sleeper);
        b.box(c.p(s,u,-1.46), [1.14,.42,.55], -180, C.iron);
      }
      for (const s of range(start + 6, lip, 3)) {
        const [x,y,z] = point(s), h = y - c.y(s);
        b.box([x,y-h/2,z],[.36,h,.36],0,C.iron);
      }
      for (const s of [LAND + 1, LAND + 5]) b.box(c.p(s,u,.24), [.4,.52,.4],0,C.iron);
    });
  }
}

// A diagonal, low kicker off one of the two tracks. The centre stays clear.
function jumpRail(a, b, sign) {
  const u = sign * 4;
  c.ground('Ore chute', a, a + 9, { edge: () => [u - 2.7, u + 2.7],
    y: (s, w) => c.y(s, w) + 1.85 * (s - a) / 9, depth: 2.5, color: '#f28236',
    extra: { solidSides: false, sweptLanding: true,
      cue: { by: 'boulder', zone: [...c.p(a + 5, u, 1), 5.4, 2, 4, c.yaw(a + 5)], burst: 9, dust: 2, quake: .23 } } });
  c.fruit(range(a + 6, a + 24, 3).map(s => c.p(s, u, 2 + 2.6 * Math.sin(Math.PI * (s - a - 6) / 18))), 'Kicker line');
  rail(a + 25, b, u, 'Upper ore rail');
}

export function tracks() {
  for (const bend of bends) stationTurn(bend);
  scene(0);
  terrace(20, 74, 'The portal', C.sand);
  c.put({ t: 'clock', p: c.p(43, 3.85), nm: 'Station clock' });
  for (const [s, u, h] of [[43, -3, 0], [43, -4.16, 0], [43, -4.16, 1.152]])
    c.crate(s, u, { lift: h, nm: 'Supplies beside the start' });
  boards(63, 16.3);
  terrace(74, 173, 'The mine throat', C.sand);
  scene(120);
  shoulder(144, -1, 1.2, 'Broken left pier');
  terrace(173, 256, 'Upper track', C.sleeper);
  rail(180, 237, -7.35, 'Inside rail');
  shoulder(226, 1, .96, 'Broken right pier');
  terrace(256, 450, 'The fan', C.sand);
  shoulder(379, -1, 1.1, 'Tumbled buttress');
  terrace(450, WINCH_DOOR, 'Winch station', C.sand);
  lip(173); lip(256);
  guide(lines[0]);
  boundary(20, WINCH_DOOR);
  lens([42, 8.8, 3.2, 48, .6, 1.6], [66, 11, 3.7, 49, 1, 1.9],
    [90, 18, 5.4, 52, -1, 4.2], [109, 35, 6.6, 34, 2, 4.1],
    [135, 42, 11, 38, 5, 4], [170, 37, 10.5, 43, 5, 4.6, 5],
    [211, 39, 10, 40, 5.5, 5, 14], [253, 40, 9, 40, 5, 4.6, 13],
    [292, 35, 9, 42, 4, 3.6, 6], [330, 43, 12, 38, 6, 4.5, 2],
    [375, 39, 11, 41, 5, 3.8, 5], [416, 45, 10, 35, 5, 3.5, -6], [454, 28, 7, 45, 3, 2.5]);

  terrace(WINCH + 153 + BEND, CUT, 'Mine entrance', C.sand);
  arrows(CUT - 18);
  scene(CUT);
  boards(CUT - 7, 15.8);
  terrace(CUT, CUT + 8, 'Release gate', C.sand);
  terrace(CUT + 8, 883, 'Wheel race', C.sand);
  shoulder(855, 1, .1, 'Broken waterwheel');
  terrace(883, 1007, 'The flume', C.limestone);
  jumpRail(900, 966, -1);
  scene(984);
  terrace(1007, 1110, 'Split track', C.sleeper);
  shoulder(1043, -1, -1.1, 'Hinged sluice');
  terrace(1113.5, 1216, 'Low line', C.sand);
  terrace(1216, WELL_DOOR, 'Drainage floor', C.sand);
  shoulder(1144, 1, 0, 'Spilled ore');
  shoulder(1203, -1, .9, 'Sheared pillar');
  lip(883); lip(1110);
  c.put({ t: 'pit', p: c.p(1111.75, 0, -6), s: [22, 1, 6], yaw: c.yaw(1112), invisible: true, nm: 'Tailrace' });
  guide(lines[1]);
  boundary(WINCH + 153 + BEND, WELL_DOOR);
  lens([CUT + 9, 36, 10, 54, 0, 10.8], [CUT + 28, 36, 11.4, 51, 0, 9.5],
    [CUT + 56, 37, 9, 41, 4, 4.7], [856, 39, 11, 41, 6, 4.4, 9],
    [897, 40, 11, 39, 6, 5.1, 5], [943, 34, 8.5, 44, 3, 3.2, -5],
    [988, 49, 13, 36, 6, 4.6, -10], [1044, 40, 12, 39, 6, 4.1], [1104, 39, 11, 42, 6, 4.5, 7],
    [1146, 37, 10.5, 42, 6, 4.1], [1192, 37, 10.5, 40, 5, 3.9, -6], [1217, 28, 7, 48, 4, 2.6]);

  terrace(WELL + 186 + BEND, SPAN, 'Bonus siding', C.sand);
  arrows(SPAN - 33);
  arrows(SPAN - 18);
  scene(SPAN);
  boards(SPAN - 8, 15.8);
  terrace(SPAN, SPAN + 8, 'The capstone', C.sand);
  terrace(SPAN + 8, 1683, 'Gold line', C.sleeper);
  terrace(1683, 1799, 'East gallery', C.sand);
  shoulder(1725, 1, -.85, 'Ruptured trestle');
  rail(1694, 1762, -4.65, 'Escapement rail');
  terrace(1799, 1885, 'West gallery', C.sand);
  shoulder(1842, -1, -1.2, 'Fallen abutment');
  terrace(1885, TRUSS, 'The knife edge', C.sleeper);
  lastTruss();
  oreSink();
  lip(1683); lip(1885);
  guide(lines[2]);
  boundary(WELL + 186 + BEND, BANK);
  lens([SPAN + 8, 43, 12, 55, 0, 12.8], [SPAN + 23, 40, 11, 52, -.5, 11],
    [SPAN + 50, 41, 9, 37, 4, 4.2], [1698, 43, 12, 39, 6, 5.6, 11],
    [1770, 35, 10, 42, 5, 3.5], [1848, 43, 12, 38, 6, 4.6, -8],
    [1896, 42, 11, 41, 5, 4.1], [TRUSS, 47, 12, 37, 5, 4.8],
    [1960, 36, 14, 45, 6, 6, 8], [1987, 36, 17, 49, 8, 6.1, 11],
    [2013, 42, 18, 46, 6, 4.8, 4], [BRINK, 39, 12, 45, 3, 3.5],
    [BRINK + 33, 39, 14, 44, 1, 1.7, -9], [LAND, 33, 12, 45, 1, 1.9, -11]);
}

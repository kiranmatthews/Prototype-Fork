import { Body, C, shade } from './dockyard.mjs';

// Simple timber sections. None of the binding, ironwork or paint adds another contact.
export function stack(d, name, a, b, u, w, y, h) {
  d.wall(name, a, b, y - .06, h + .06, w, u, C.hull);
  const ties = new Body(name + ' · strapping');
  for (const e of [-1, 1]) d.block(ties, a - .04, b + .04, u + e * w * .32, .26, y, y + h + .04, C.brass);
  for (const t of [.16, .78]) d.block(ties, a - .025, b + .025, u, w + .05, y + t * h, y + t * h + .18, C.oak);
  d.body(ties);
}

export function lintel(d, s, y, w, h, name) {
  const frame = new Body(name + ' · tide mark');
  for (const e of [-1, 1]) {
    const u = e * (w / 2 + .75);
    d.block(frame, s - 1, s + 1, u, 1.5, -9, y + h + 2.8, C.hull);
    for (const k of [0, 1, h - .5, h + 1.4])
      d.block(frame, s - 1.12, s + 1.12, u, 1.66, y + k, y + k + .34, C.brass);
  }
  d.block(frame, s - .9, s + .9, 0, w + 5.8, y + h, y + h + 1.2, C.oak);
  d.block(frame, s - .98, s + .98, 0, w + 6, y + h + 1, y + h + 1.3, C.sole);
  d.block(frame, s - 1.2, s + 1.2, 0, 2, y + h - .3, y + h + 1.7, C.brass, 0, { roll: 45 });
  d.body(frame);
}

export function derrick(d, name, s, y, w) {
  const top = y + 13.5;
  lintel(d, s, y, w, 13.5, name);
  const frame = new Body(name + ' · outriggers');
  for (const e of [-1, 1]) {
    const u = e * (w / 2 + .76);
    for (const j of [-1, 1]) {
      d.block(frame, s + j * 3 - .45, s + j * 3 + .45, u, 1, y - 6, top - 3, C.oak, 0, { tilt: j * 22 });
      d.block(frame, s + j * 3 - .17, s + j * 3 + .17, e * 4.2, .34, top - 5, top, C.iron);
    }
    d.block(frame, s - 4.6, s + 4.6, e * 4.2, .65, top - .5, top + .3, C.plank);
    const pivot = d.point(s, u, top + .8);
    const drum = new Body(name + ' · winch');
    for (let i = 0; i < 4; i++) drum.box(pivot, [.27, 3.65, .54], d.yaw, C.oak, { roll: i * 45 });
    drum.box(pivot, [1, 1, 1.14], d.yaw, C.lift);
    d.body(drum, { origin: pivot, turning: { axis: d.yaw ? [-1, 0, 0] : [0, 0, 1], speed: e * 42 } });
  }
  d.body(frame);
}

// A broadside in three beats. The gun on the skiff recoils. Its shot hits the
// mole. The broken boards and the two plumes fall away on either side of the jump.
// Only the actual road owns collision.
export function wreckingShot(d, name, start, impact, y, side, length) {
  const gun = new Body(name + ' · deck gun');
  const [x, h, s] = side < 0 ? [-38, 4.34, 419.6] : [41.8, 4.89, 487.7];
  const span = Math.hypot(x, s - impact), dx = -x / span, dz = (s - impact) / span;
  const yaw = Math.atan2(-dz, dx) * 180 / Math.PI;
  const at = (r, dh) => [x + dx * r, h + dh, -s + dz * r];
  const stock = new Body(name + ' · gun carriage');
  stock.box(at(0, 1.6), [8.5, 4, 5.5], yaw, C.oak);
  stock.box(at(0, 2.4), [8.6, .55, 5.6], yaw, C.brass);
  d.body(stock);
  gun.box(at(2, 4.3), [10.6, 2.9, 2.9], yaw, C.iron, { roll: 26 });
  gun.box(at(6, 6.25), [1.4, 3.6, 3.6], yaw, C.tar, { roll: 26 });
  d.body(gun, { cue: d.cue(start, { delay: .09, seconds: .24, ease: 'launch',
    to: { move: [-dx*2.5, -1.25, -dz*2.5] }, dust: 1 }) });

  const muzzle = at(7, 6.74);
  const flash = new Body(name + ' · flash');
  for (const a of [-45, 0, 45]) flash.box(muzzle, [4.5, 8, 2], yaw, C.lift, { roll: a });
  flash.box(at(8.1, 6.71), [6, 6, 6], yaw, C.light, { roll: 45 });
  d.body(flash, { cue: d.cue(start, { delay: .08, seconds: .16, hidden: true, gone: true,
    to: { move: [dx*2, 0, dz*2] }, dust: 3 }) });

  // A circular arc through muzzle and impact, with a linear height correction.
  // The last quarter of the arc follows the ball through the deck into the sea.
  const ball = new Body(name + ' · round shot');
  ball.blob(muzzle, [2.34, 2.34, 2.34], C.tar, 73, .02);
  const pivot = [muzzle[0]/2, muzzle[1] - (span-7)/2/Math.tan(38*Math.PI/180), (muzzle[2]-impact)/2];
  d.body(ball, { cue: d.cue(start, { delay: .09, seconds: 1.1, ease: 'linear', hidden: true, gone: true,
    to: { turn: 95, pivot, axis: [dz, 0, -dx], move: [0, (y-muzzle[1])*1.25, 0] }, dust: 0 }) });
  const boards = new Body(name + ' · break');
  for (let j = -3; j <= 3; j++) d.block(boards, impact - length / 2 + .03, impact + length / 2 - .03,
    2.2 * j, 2.15, y - .8, y, j % 2 ? C.plank : C.oak);
  d.body(boards, { solid: true, edges: true, cue: d.cue(start, { burst: 14, delay: .97, dust: 5, quake: .22 }) });

  for (const sign of [-1, 1]) {
    const spray = new Body(name + ' · wake');
    for (let i = 0; i < 9; i++) {
      const t = impact + ((i * 5) % 9 - 4) * length / 9;
      const u = sign * (8.6 + .78 * i), top = y + 3 + (7 * i) % 6 - i * .17;
      d.block(spray, t - .72, t + .72, u, 1.66, -9, top, i % 2 ? C.water : '#48bdd4');
      d.block(spray, t - .76, t + .76, u, 1.73, top, top + 1.25, C.foam);
      d.block(spray, t - .37, t + .37, u, .79, top + 2, top + 2.86, C.light, 0, { roll: i * 32 });
    }
    d.body(spray, { cue: d.cue(start, { delay: 1.09, to: { move: [sign * 7, -25, 2],
      turn: -sign*38, axis: [0,0,1], pivot: d.point(impact, sign*10, -3) },
      hidden: true, gone: true, seconds: 1.55, dust: 0 }) });
  }
}

export function wayRail(d, name, path, trail = path) {
  const [o, ...rest] = path.map(k => d.point(...k));
  d.put('rail', name, o, { pts: [[0, 0], ...rest.map(p => [p[0] - o[0], p[2] - o[2], 0, p[1] - o[1]])],
    wobble: .38, tex: 'solid', color: C.rail });
  const pins = new Body(name + ' · anchor plates');
  for (const [s, u, y] of [path[0], path.at(-1)]) {
    d.block(pins, s - .28, s + .28, u, .56, y - .68, y + .04, C.rail);
    d.block(pins, s - .53, s + .53, u, 1.06, y - .68, y - .27, C.brass);
  }
  d.body(pins, { castShadow: false });
  for (const [s, u, y] of trail) d.fruit(s, u, y + 1);
}

export function holdFracture(d) {
  // One hit on the outside, then a tear travelling along the inner skin.
  for (let i = 0; i < 9; i++) {
    const a = 212 + i * 7;
    const bay = new Body('Gun deck · tear ' + (i + 1));
    for (let j = 0; j < 5; j++) d.block(bay, a, a + 6.94, -6.6, 1.22, -5 + 3.85*j, -1.23 + 3.85*j, shade(C.oak, j % 2 ? .08 : 0));
    d.block(bay, a + .45, a + 1.65, -5.64, .85, -5, 15.3, C.hull);
    d.body(bay, { cue: d.cue(a - 8.2, { delay: .58, shake: .52, seconds: 1.4, dust: 2, gone: true,
      to: { move: [2 + i % 3, -15, -8], turn: -113, axis: [1, .17, .12], pivot: d.point(a + 3, -6.6, 1) } }) });
    const surge = new Body('Gun deck · surge ' + (i + 1));
    for (let j = 0; j < 5; j++) {
      const h = (j * 7 + i * 5) % 4, u = -7.25 - .35 * (j % 3);
      d.block(surge, a + j * 1.39, a + (j + 1) * 1.39, u, 3.15, -5, h + 5.1, C.water);
      d.block(surge, a + j * 1.39, a + (j + 1) * 1.39, u, 3.22, h + 5.1, h + 6, C.foam);
    }
    d.body(surge, { cue: d.cue(a - 8.2, { delay: 1.1, seconds: 1.7, hidden: true, gone: true,
      to: { move: [2, -15, 1.8] }, dust: 0 }) });
  }
}

export function crownHoist(d) {
  const frame = new Body('Queenpost · royal hoist');
  for (const s of [286.38, 318.25]) {
    d.block(frame, s - 1.42, s + 1.42, -6, 2.85, -7, 36, C.oak);
    for (const y of [4, 12, 18, 24, 29.5, 34]) d.block(frame, s - 1.6, s + 1.6, -6, 3.15, y, y + .6, C.brass);
  }
  d.block(frame, 282, 325, -6, 1.6, 35.55, 37.35, C.hull);
  for (const [s, y] of [[291.7, 33.8], [314.08, 35.3]]) {
    d.block(frame, s - .58, s + .58, -2.65, 6.25, y, 36.72, C.oak);
    d.block(frame, s - .71, s + .71, 0, .85, y - .16, 36.82, C.brass);
  }
  for (const [s, y] of [[288.9,21.1], [299.95,23.2], [308.32,21.2], [298.5,28.74], [306.68,28.74]]) {
    d.block(frame, s - .29, s + .29, -4.3, .52, y - 1.35, 35.6, C.iron);
    d.block(frame, s - .43, s + .43, -2.1, 4.9, y - 1.45, y - .7, C.brass);
  }
  // The lift runs up against two vertical stays. Keep them behind the play line in the cutaway.
  for (const s of [313.32,321.1]) {
    d.block(frame, s - .14, s + .14, -2.98, .25, -6, 32, C.iron);
    d.block(frame, s - .52, s + .52, -4.22, 4.2, 30.55, 32.2, C.oak);
    const pivot = d.point(s, -2.14, 31);
    const drum = new Body('Crown · purchase');
    for (let i = 0; i < 5; i++) drum.box(pivot, [.3, 3.55, .61], 0, C.brass, { roll: i * 36 });
    drum.box(pivot, [.8, .8, 1], 0, C.iron);
    d.body(drum, { origin: pivot, turning: { axis: [0,0,1], speed: s < 317 ? -42 : 42 } });
  }
  d.body(frame);
}

export function mastFall(d) {
  const pivot = d.point(384, 0, 18.4);
  const fall = d.cue(341.8, { from: { turn: -86, axis: [0,0,1], pivot }, delay: .18, shake: .17, seconds: .88, dust: 4, quake: .38 });
  for (const [a, b] of [[358, 369.45], [372.95, 384]]) {
    const spar = new Body('Mainmast · broken yard');
    d.block(spar, a, b, 0, 4, 16.23, 18.4, C.lift);
    d.body(spar, { solid: true, cue: fall });
    const hoops = new Body('Mainmast · hoops');
    for (const s of [a + 1, b - 2]) d.block(hoops, s, s + .66, 0, 4.1, 16.17, 18.41, C.oak);
    if (a === 358) d.block(hoops, b - .51, b, 0, 4.05, 16.21, 18.43, C.cue);
    d.body(hoops, { cue: { ...fall, dust: 0 } });
  }
  // A loose middle section stays in the socket just long enough to say what broke.
  const middle = new Body('Mainmast · split');
  d.block(middle, 383, 385, 0, 4, 29.6, 33, C.oak);
  d.body(middle, { cue: d.cue(341.8, { delay: .55, shake: .4, burst: 7, dust: 3 }) });
}

// A second mast falls away from the rider. The first was seen broadside, here he aims down its length.
export function launch(d) {
  const pivot = d.point(251, 0, 21);
  const cue = d.cue(201, { from: { turn: 88, axis: [1, 0, 0], pivot }, delay: .29, shake: .25, seconds: 1.31, dust: 7 });
  const spar = new Body('Falling bowsprit · load bearing');
  d.block(spar, 251, 296, 0, 9, 16.6, 21, C.lift);
  d.body(spar, { solid: true, edges: true, cue });
  const bindings = new Body('Bowsprit · banded length');
  for (const s of [252, 261, 271, 281, 294]) d.block(bindings, s, s + .9, 0, 9.07, 16.52, 21.03, C.oak);
  for (const e of [-1, 1]) d.block(bindings, 251, 296, e * 4.02, .26, 19.1, 21.05, C.light);
  d.body(bindings, { cue: { ...cue, dust: 0 } });
  // The stays part at the same instant as the mast starts forward.
  for (const e of [-1, 1]) {
    const rope = new Body('Cut stay');
    d.block(rope, 250, 250.48, e * 11.8, .48, 17, 57, C.hull, 0, { roll: e * 26 });
    d.body(rope, { cue: d.cue(201, { delay: .26, shake: .24, seconds: 1.7, gone: true, dust: 0,
      to: { turn: -e * 152, axis: [0,0,1], pivot: d.point(250, e * 20, 17), move: [e*11, -46, -12] } }) });
  }
}

export function battery(c) {
  // A salvo strikes the high side of the bank, travelling just ahead of the rider, then crosses to the other side.
  for (let i = 0; i < 12; i++) {
    const s = i < 6 ? 334 + i * 11 : 451 + (i - 6) * 12;
    const e = i < 6 ? 1 : -1;
    const zone = [...c.p(s - 29), 14, 42, 49, c.yaw(s - 29) - 90];
    const pier = new Body('Piles · broadside ' + (i + 1));
    for (let r = 0; r < 3; r++) {
      const bottom = r === 0 ? -7 : c.y(s) + (r - 1) * 3.3;
      c.block(pier, s, 12.7 * e, [3.6, c.y(s) + 3.3 * r - bottom, 4.48],
        { y: bottom, sink: 0, color: r === 1 ? C.brass : C.oak });
    }
    c.put(pier.emit({ cue: { by: 'runner', zone, delay: .64, shake: .5, seconds: 1.3, gone: true,
      to: { move: [e * 8, -19, -8], turn: -e * 127, axis: [.35,0,1], pivot: c.p(s, 12.7 * e) }, dust: 2 } }));
    const spout = new Body('Spray · broadside ' + (i + 1));
    for (let j = 0; j < 6; j++) {
      const v = (j * 5 + i * 3) % 7, u = e * (12 + j * .9), t = s + j * 1.1;
      const top = c.y(s) + 2.6 + v;
      c.block(spout, t, u, [2.8, 26, 1.6], { color: C.water, y: top - 26, sink: 0 });
      c.block(spout, t, u, [3, 1.52, 1.85], { color: C.foam, y: top, sink: 0 });
    }
    c.put(spout.emit({ cue: { by: 'runner', zone, delay: .93, seconds: 1.26, hidden: true, gone: true,
      to: { move: [e * 6, -32, 2] }, dust: 0 } }));
  }
}

export function crownDoor(d) {
  for (const e of [-1, 1]) {
    const door = new Body('The vault · unbar');
    d.block(door, 684, 686, e * 3, 5.99, 5.2, 20, C.hull);
    for (const y of [6, 9, 14.5, 18]) d.block(door, 683.84, 686.16, e * 3, 6, y, y + .54, C.brass);
    d.block(door, 683.54, 684, e * .76, 1.46, 9.65, 14.32, C.brass);
    d.body(door, { solid: true, edges: true, cue: d.cue(666, {
      delay: .28, shake: .26, ease: 'slide', seconds: 1.12, dust: 3, to: { move: [e * 7, 0, 0] },
    }) });
    d.wall('Vault cheek', 681, 711, 4, 18, 7, e * 9.4, C.oak);
  }
  lintel(d, 685, 5.2, 12, 14.8, 'Vault lock');
  d.wall('Beyond the crown', 710, 713, -6, 32, 40, 0);
}

// Broad, flat-colour masses hold the route in a single valley. Keep the road brighter
// than the banks and the water, and keep the near bank out of the side camera's way.
import { Body, hash, pick, shade } from '../ripcord-river-greybox/kit.mjs';
import { C } from './course.mjs';

const rock = ['#2f5160', '#3d5f68', '#37515d', '#395968'];
const moss = ['#498979', '#54986f', '#478e85', '#39796e'];
const foam = '#96e0dc';
const water = '#288cad';

export function place(c, s, body, settings = {}) {
  body.group = c.groupAt(s);
  c.put(body.emit({ ...settings }));
}

// Each reach ends at a fall. The uppermost one stops short of the underpass.
// The home deck sits high above the first reach. Its own pool stops
// before the overpass so that no invisible hazard hangs over the start.
function watercourse(c) {
  const sheet = (s, x0, x1, z0, z1, y, across = false) => {
    const b = new Body('River surface');
    b.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], water);
    const n = Math.ceil((z1 - z0) * (x1 - x0) / 480);
    for (let i = 0; i < n; i++) {
      const x = x0 + 2 + hash(s, i, 'x') * (x1 - x0 - 4);
      const z = z0 + 2 + hash(s, i, 'z') * (z1 - z0 - 4);
      const a = .16 + hash(s, i, 'cut') * .52, l = 1 + hash(s, i, 'ld') * 9;
      const w = across ? l : a, d = across ? a : l, h = y + .06;
      const tint = pick(['#57b8c8', '#3597b6', '#41a3be', '#72c2ca'], s, i);
      b.quad([x, h, z], [x + w, h, z], [x + w + .32, h, z - d], [x + .32, h, z - d], tint);
    }
    place(c, s, b, { castShadow: false });
  };
  sheet(0, -110, 88, -320, 46, -9);
  sheet(385, -140, 110, -730, -320, -31);
  for (const [i, x] of [110, 300, 490].entries()) sheet(800 + i * 190, x, x + 190, -735, -570, -31, true);
  sheet(1486, 550, 810, -569.98, -406, -31);
  sheet(1378, 680, 810, -735, -570, -31);
  sheet(1700, 552, 810, -406, -225, -17);
  sheet(1930, 390, 810, -225, -50, -17, true);
  sheet(2220, 70, 390, -225, -50, -4, true);
  // The headrace spills into the same pool the board crossed two minutes ago.
  sheet(2500, 17, 70, -177, -101, 9, true);
  const lip = new Body('Headwater drop');
  lip.box([17, 0, -139], [1.2, 18, 76], 0, '#389bb7');
  lip.box([70, 2.5, -139], [1, 13, 76], 0, '#368da4');
  for (let i = 0; i < 23; i++) {
    const z = -175 + i * 3.25, k = hash(i, 'spill');
    lip.box([16.35, 9 - 9 * k, z], [.3, 18 * k, 1 + k], 0, '#67c3cc');
    lip.box([15.5, -9, z], [2 + 4 * k, k + .3, 4], 0, foam);
  }
  place(c, 2500, lip, { castShadow: false });
  // Downhill at Rainwash and at the return from the vines.
  for (const [s, y, bottom, width] of [[320, -9, -31, 164], [1616, -17, -31, 200], [2180, -4, -17, 172]]) {
    const b = new Body('Spill at the level change');
    const [x, , z] = c.p(s), side = s === 2180, yaw = side ? 90 : 0;
    b.box([x, (y + bottom) / 2, z], [width, y - bottom, .4], yaw, water);
    for (let k = -10; k <= 10; k++) {
      const u = k * (width / 21), w = 1.4 + hash('wf', k) * 2.8;
      b.box([side ? x : x + u, (y + bottom) / 2, side ? z + u : z], [w, y - bottom, .64], yaw, '#58bcd1');
      b.box([side ? x : x + u, bottom, side ? z + u : z], [width / 21, .28, w * 2], yaw, foam);
    }
    place(c, s, b, { castShadow: false });
  }
}

// The high crossings see beyond both banks. Overlap a few broad silhouettes
// at the water's edge to close the horizon without blocking the long lens.
function skyline(c) {
  const ridge = (s, x, z, steps, east, base) => {
    const b = new Body('Far bank');
    for (let i = 0; i < steps; i++) {
      const m = hash(s, i, 0), shift = 9 * (m - .5), high = base + 20 * hash(s, i, 1);
      const cx = x + (east ? i * 33 : shift), cz = z + (east ? shift : i * 33);
      const yaw = (east ? 0 : 90) + 12 * (m - .5);
      const stone = pick(['#416378', '#426d79', '#436676'], s, i);
      b.box([cx, (high - 36) / 2, cz], [53, 36 + high, 31], yaw, stone, { taper: .81 });
      if (m > .35) b.box([cx, high + 2, cz], [36, 5, 21], yaw, '#56877f', { taper: .88 });
      if (m > .78) b.box([cx, high + 9, cz], [19, 22, 15], yaw, stone, { taper: .65 });
    }
    place(c, s, b, { castShadow: false });
  };
  ridge(105, -103, -302, 10, false, 12);
  ridge(447, -120, -699, 12, false, 3);
  ridge(392, 92, -576, 10, false, 5);
  for (let i = 0; i < 4; i++) ridge(715 + i * 180, 198 * i - 22, -734, 7, true, -5);
  ridge(1519, 800, -718, 11, false, 6);
  ridge(1760, 800, -370, 11, false, 19);
  ridge(1594, 559, -550, 10, false, 5);
  for (let i = 0; i < 3; i++) {
    ridge(2030 + i * 225, 535 - i * 220, -47, 8, true, 12 + i * 5);
    ridge(2080 + i * 220, 420 - i * 165, -231, 6, true, 11);
  }
}

// Strata stepping away from the banks. In the side gallery only the far wall is
// present. Breaks between the nearer blocks frame the high piece of road seen on the way out.
function gorge(c) {
  const bank = (start, end, sign, gap, step, height, seed, top = 0) => {
    const b = new Body('Gorge wall');
    for (let s = start; s < end; s += step) {
      const h = c.y(s), u = sign * (gap + 5 * hash(seed, s, 7));
      const crest = h + top + height * (.26 + .74 * hash(seed, s));
      const r = 10 + hash(seed, s, 1) * 5;
      const stone = pick(rock, seed, s), green = pick(moss, seed, s);
      const yaw = c.yaw(s) + (hash(seed, s, 2) - .5) * 24;
      const point = y => c.p(s, u, 0, y);
      b.box(point((crest - 40) / 2), [r * 2, crest + 40, step * 1.35], yaw, stone, { taper: .84 });
      b.box(point(crest - 1.1), [r * 1.76, 2.4, step * 1.2], yaw, green, { taper: 1.04 });
      if (hash(seed, s, 3) > .3) {
        const ledge = crest - 6 - hash(seed, s, 4) * 10;
        b.box(c.p(s, u - sign * 9, 0, (ledge - 39) / 2), [11, ledge + 39, step * .77], yaw, shade(stone, -.15));
        b.box(c.p(s, u - sign * 9, 0, ledge), [11.6, 1.4, step * .8], yaw, shade(green, -.2));
      }
    }
    place(c, start, b);
  };
  for (const sign of [-1, 1]) {
    bank(-10, 92, sign, 32, 15, 17, 'entrance' + sign, -4);
    bank(185, 312, sign, 40, 18, 32, 'response' + sign, -8);
    bank(320, 512, sign, 37, 19, 28, 'chute' + sign);
    bank(514, 648, sign, 43, 19, 36, 'court' + sign, -9);
    bank(1460, 1578, sign, 38, 16, 22, 'roots' + sign, -3);
    bank(1594, 1750, sign, 38, 16, 23, 'upper' + sign, -2);
    bank(1754, 1850, sign, 47, 17, 26, 'stair' + sign, -8);
    bank(1940, 2096, sign, 48, 18, 19, 'keys' + sign, -6);
    bank(2100, 2320, sign, 42, 17, 28, 'spray' + sign, -4);
    bank(2322, 2440, sign, 34, 16, 29, 'finish' + sign);
  }
  for (const [a, b] of [[702, 892], [892, 1100], [1100, 1321]]) bank(a, b, -1, 43, 18, 25, 'gallery' + a, -5);
  for (const a of [665, 1350, 1886]) {
    const b = new Body('The outside of the bend');
    for (let s = a - 25; s <= a + 32; s += 7) {
      const foot = c.p(s, -41, 0, -38), h = 34 + hash('bend', s) * 22;
      b.drum(foot, 17, 12, h, 7, pick(rock, s));
      b.drum([foot[0], -38 + h, foot[2]], 12.6, 12, 2, 7, pick(moss, s));
    }
    place(c, a, b);
  }
}

// Pale vertical strokes behind the road, deliberately much cooler than any take-off.
function falls(c, s, u, y, floor, w) {
  const b = new Body('Waterfall'), yaw = c.yaw(s);
  const box = (dx, dh, du, span, h, d, colour) => b.box(c.p(s + dx, u + du, dh, floor), [d, h, span], yaw, colour);
  const h = y - floor;
  box(0, h / 2, 0, w, h, 1.2, '#3aa0bf');
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * w / 9, t = hash('fall', s, i), a = h * (.28 + .72 * t);
    box(x, h - a / 2, .7, w * .064, a, .46, i % 2 ? '#73c9d3' : foam);
    box(x, .05, 0, w * .16, .5 + t, 3 + 7 * t, foam);
  }
  box(0, h - .75, 0, w + 3, 1.45, 2.5, C.deep);
  box(0, h, 0, w + .6, .65, 2.8, foam);
  place(c, s, b, { castShadow: false });
}

export function valley(c) {
  watercourse(c);
  skyline(c);
  gorge(c);
  for (const [s, u, top, y, width] of [
    [98, -28, 11, -9, 13], [104, 33, 18, -9, 18], [271, -31, 11, -9, 23],
    [367, -28, 4, -31, 16], [458, 28, 3, -31, 15], [584, -32, 9, -31, 24],
    [779, -22, 4, -31, 13], [835, -22, 5, -31, 15], [878, -25, 4, -31, 12],
    [1041, -25, 3, -31, 16], [1126, -21, 1, -31, 12], [1260, -26, 6, -31, 20],
    [1478, -35, -2, -31, 18], [1834, -32, 6, -17, 27], [2029, -38, 12, -17, 16],
    [2116, -33, 15, -17, 13], [2157, 32, 21, -17, 18], [2268, -33, 14, -4, 16],
  ]) falls(c, s, u, top, y, width);
}

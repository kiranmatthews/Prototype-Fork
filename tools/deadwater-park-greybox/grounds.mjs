// The park sits in a series of drained concrete terraces. Keep cooler, quieter
// colours on the far side of the fences. Orange and cream belong to the ride.
import { Body, hash, n2 } from '../ripcord-river-greybox/kit.mjs';
import { lower } from './path.mjs';
import { P } from './course.mjs';
import { dress, frame, stilts } from './structures.mjs';

const old = '#9c9286',
  sand = '#bd9475',
  silt = '#889f98',
  shadow = '#645568',
  band = '#b27858';

function terrace(c, nm, x1, x2, z1, z2, y, col) {
  const b = new Body(nm),
    w = x2 - x1,
    d = z2 - z1,
    x = x1 + w / 2,
    z = z1 + d / 2;
  b.box([x, y - 63, z], [w, 124, d], 0, sand);
  b.box([x, y - 1.5, z], [w + 0.12, 3, d + 0.12], 0, col);
  for (let j = 1; j < d / 32; j++) b.box([x, y + 0.018, z1 + j * 32], [w, 0.045, 0.35], 0, old);
  for (let j = 1; j < w / 32; j++) b.box([x1 + j * 32, y + 0.016, z], [0.35, 0.04, d], 0, old);
  dress(c, b, { castShadow: false });
  c.put({ t: 'pit', p: [x, y, z], s: [w, 1, d], nm: nm + ' · out of bounds', invisible: true });
}

// Broken walls and a high-water mark beneath the platforms. The darker
// middle is always on the *floor* of the basin, never a second riding line.
function catchment(c, x, z, y, w, d, h, { dry = false } = {}) {
  const b = new Body(dry ? 'Empty paddling pool' : 'Off-season waterline');
  b.box([x, y + 0.24, z], [w, 0.54, d], 0, dry ? silt : P.water);
  for (const e of [-1, 1]) {
    for (const [delta, t, col] of [
      [0, h, old],
      [0.56, h * 0.78, P.blue],
      [1, h * 0.5, P.foam],
      [1.16, h * 0.43, silt],
    ]) {
      b.box([x + e * (w * 0.5 - delta), y + t * 0.5, z], [2, t, d], 0, col);
      b.box([x, y + t * 0.5, z + e * (d * 0.5 - delta)], [w, t, 2], 0, col);
    }
    b.box([x + e * w * 0.5, y + h, z], [2.45, 0.54, d + 2.5], 0, P.concrete);
    b.box([x, y + h, z + e * d * 0.5], [w, 0.54, 2.46], 0, P.concrete);
    for (let i = 0; i < 6; i++) {
      const xx = x + e * (w * 0.5 - 3.5 - i * 2.3);
      b.box([xx, y + 0.54, z + e * (d * 0.35 - (i % 4) * 2.2)], [1.4, 0.08, d * 0.1], 0, dry ? old : P.blue);
    }
  }
  for (let i = 1; i < 6; i++)
    b.box([x + w * (i / 6 - 0.5), y + 0.54, z], [0.48, 0.09, d - 8], 0, dry ? P.blue : '#2e8095');
  dress(c, b);
}

// Abandoned viewing tower, with one broken-off diving board. Only these
// straight, fenced viewing decks reach above the basin outside the route.
function diving(c, x, z, y, h, side) {
  const b = new Body('Broken diving stages');
  for (const e of [-1, 1]) {
    b.box([x, y + h * 0.5, z + 4 * e], [4, h, 2], 0, P.deep);
    b.box([x + 2 * side, y + h * 0.5, z + 4 * e], [1, h + 0.1, 1.3], 0, P.rust);
    b.box([x, y + 4, z + 4 * e], [7, 8, 4.7], 0, old);
  }
  for (let i = 0; i < 4; i++) {
    const Y = y + h - 10 * i,
      broken = i === 1;
    b.box([x, Y - 1, z], [15, 1.9, 16], 0, P.concrete);
    b.box([x, Y, z], [15.1, 0.65, 16.1], 0, i % 2 ? P.blue : P.deep);
    for (const e of [-1, 1]) {
      b.box([x, Y + 2, z + 7.8 * e], [15, 0.29, 0.29], 0, P.rust);
      for (const v of [-7.2, 0, 7.2]) b.box([x + v, Y + 1, z + 7.8 * e], [0.3, 2, 0.3], 0, P.metal);
    }
    b.box([x + side * 8, Y + 0.16, z], [7, 0.95, 3.6], 0, P.porcelain);
    b.box([x + side * 15, Y + (broken ? -2.16 : 0.16), z], [9, 0.85, 3.63], 0, i < 2 ? P.orange : P.blue, {
      roll: broken ? -34 * side : 0,
    });
  }
  dress(c, b);
}

function mesa(c, x, z, foot, w, h, seed) {
  const b = new Body('Sandstone retaining wall');
  const sides = 7 + (seed % 3),
    turn = hash(x, z) * 0.5;
  let bottom = 0,
    scale = 1;
  for (const [top, r, color] of [
    [0.35, 0.89, shadow],
    [0.76, 0.77, band],
    [0.83, 0.8, sand],
    [0.98, 0.68, band],
    [1, 0.69, '#d9ac84'],
  ]) {
    b.drum([x, foot + bottom * h, z], w * scale, w * r, (top - bottom) * h, sides, color, { turn });
    bottom = top;
    scale = r;
  }
  dress(c, b, { castShadow: false });
}

export function grounds(c) {
  c.scene('Grounds · admission and pool courts');
  terrace(c, 'Concourse', -320, 235, -62, 390, 38, silt);
  terrace(c, 'Promenade', -320, 457 + lower[0], -435 + lower[2], -62, 19, old);
  terrace(c, 'Behind the arcade', 235, 457 + lower[0], -62, 180, 18, silt);
  catchment(c, 61, 16, 38, 106, 131, 19, { dry: true });
  catchment(c, -81, 129, 38, 96, 133, 15);
  catchment(c, -87, -156, 19, 79, 162, 12, { dry: true });
  catchment(c, 49, -152, 19, 70, 156, 7);
  catchment(c, 29, -321, 19, 128, 53, 7, { dry: true });
  diving(c, 98, -9, 38, 88, -1);
  diving(c, -115, 83, 38, 69, 1);
  diving(c, -106, -124, 19, 73, 1);
  diving(c, 68, -197, 19, 52, -1);
  const tank = new Body('Gallery under the drop');
  tank.box([-18, 20, 155], [58, 62, 177], 0, old);
  tank.box([-18, 47, 97], [30, 20, 122], 0, P.deep);
  tank.box([-18, 112, 201], [42, 28, 27], 0, P.deep);
  tank.box([-18, 95, 201], [42, 6, 27], 0, P.rust);
  // Span the drained pool. The two outer bents stand beyond the
  // coping, clear of a rider carving back under the high dive.
  for (const z of [159, 224]) {
    tank.box([-18, 91, z], [65, 2.2, 4], 0, P.rust);
    for (const e of [-1, 1]) {
      tank.box([-18 + e * 31, 40, z], [2.6, 102, 3.6], 0, P.metal);
      tank.box([-18 + e * 31, -6, z], [4, 10, 5], 0, old);
    }
  }
  for (const e of [-1, 1]) {
    tank.box([-18 + e * 18, 93, 191], [3, 2.3, 69], 0, P.deep);
    tank.box([-18 + e * 7, 126, 196], [2, 3.6, 85], 0, P.metal);
    for (const z of [160, 224]) {
      tank.box([-18 + e * 18, 109, z], [2, 32, 2], 0, P.metal);
      tank.box([-18 + e * 12, 124, z], [16, 2, 3], 0, P.blue);
    }
    for (let i = 0; i < 3; i++)
      tank.box([-18 + e * 20.7, 95 + i * 11, 201], [1.1, 2, 28], 0, P.blue);
  }
  const housing = tank.emit({ scenerySolid: false });
  for (const part of housing) part.p = part.p.map((v, i) => n2(v + c.openingOffset[i]));
  c.put(housing);
  stilts(c, 169, 201, 15, 38, { step: 18 });
  // Both rides use the same structure. Short beams carry the upper
  // span over the lower turn. No posts stand in the tunnel.
  stilts(c, 213, 267, 13, 89, { step: 6 });
  stilts(c, 548, 606, 13, 37, { step: 14 });
  const viaduct = new Body('Lazy river viaduct');
  for (const e of [-1, 1]) {
    for (let s = 212; s < 269; s += 6) {
      const { box } = frame(c, s, e * 6.6, 90);
      box(viaduct, 0, 0, 0, 1.4, 4, 9, P.deep);
      box(viaduct, 0, 2, 0, 1.5, 0.75, 9, P.orange);
    }
  }
  dress(c, viaduct);

  const lowerGrounds = c.out.length;
  c.scene('Grounds · turbine terraces');
  terrace(c, 'Scrubber pit', 457, 905, -714, -111, -54, silt);
  catchment(c, 560, -488, -54, 78, 75, 25);
  catchment(c, 677, -408, -54, 62, 128, 24, { dry: true });
  catchment(c, 564, -631, -54, 80, 123, 13, { dry: true });
  diving(c, 563, -490, -54, 89, 1);
  diving(c, 702, -441, -54, 104, -1);
  diving(c, 536, -656, -54, 55, 1);
  const wall = new Body('Turbine house retaining wall');
  wall.box([529, -19, -319], [136, 70, 97], 0, old);
  wall.box([529, 14, -319], [137, 5, 98], 0, P.deep);
  wall.box([605, -23, -398], [58, 62, 66], 0, P.deep);
  wall.box([605, 5, -398], [59, 6, 65], 0, P.blue);
  dress(c, wall);
  c.scene('Grounds · end of the gorge');
  for (const [z1, z2, h] of [
    [-760, -714, -96],
    [-844, -760, -127],
    [-922, -844, -149],
    [-1066, -922, -159],
    [-1110, -1066, -195],
    [-1330, -1110, -226],
  ]) {
    terrace(c, 'Loop terrace', 385, 920, z1, z2, h, old);
  }
  catchment(c, 689, -1191, -226, 174, 121, 9);

  const translate = from => {
    for (const part of c.out.slice(from)) part.p = part.p.map((v, j) => n2(v + lower[j]));
  };
  translate(lowerGrounds);

  c.scene('Grounds · canyon walls');
  let i = 0;
  const row = (x, z, dx, dz, count, foot, width, maxH) => {
    for (let j = 0; j < count; j++) {
      const y = foot + Math.min(0, dz) * j * 0.12;
      mesa(
        c,
        x + j * dx + 17 * hash(i, 2),
        z + j * dz + 13 * hash(i, 3),
        y,
        width * (0.75 + 0.36 * hash(i, 9)),
        maxH * (0.66 + 0.45 * hash(i, 8)),
        i++
      );
    }
  };
  row(-320, 290, 0, -78, 10, -51, 82, 211);
  row(228, 233, -4, -79, 5, -60, 74, 238);
  row(-218, -433 + lower[2], 82, 0, 8, -64, 88, 183);
  const canyon = c.out.length;
  row(831, -192, -3, -82, 7, -115, 96, 210);
  row(365, -544, 8, -74, 11, -179, 82, 219);
  row(852, -763, -3, -84, 8, -246, 90, 213);
  row(490, -1320, 79, 0, 5, -240, 81, 149);
  translate(canyon);
}

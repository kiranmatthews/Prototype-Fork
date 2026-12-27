import { arc } from './markings.mjs';
import { Body, C, shade, rad } from './kit.mjs';

// Blockout masses only. Surfaces that can take weight are authored in
// banks, bluffs, race, mill and falls. Keep the bank silhouettes out of
// the landing lanes and the profile camera's foreground completely open.
const rock = ['#995055', '#733f52', '#a45248', '#ac6047', '#824651'];
const shadow = '#432f49', straw = '#f3ae53', crown = '#453549';
const fr = n => n - Math.floor(n);
const noise = n => fr(Math.sin(n * 18.51 + 9.2) * 13192.64);

function bluff(body, [x, y, z], width, height, idx, color = rock[idx % rock.length]) {
  const r = width * .5, top = height * .84, sides = 5 + idx % 3, turn = idx * .63;
  body.drum([x, y, z], 1.16 * r, .85 * r, top, sides, color, { turn });
  body.drum([x, y + top, z], .87 * r, .77 * r, height - top, sides, shade(color, .14), { turn });
  body.drum([x, y + height - .32, z], .8 * r, .8 * r, .5, sides, idx % 4 === 1 ? C.leaf : straw, { turn });
}

// A horizon line, a fork and two flat canopies. Their size measures the drop.
function shadeTree(body, [x, y, z], scale, lean = 1, dark = false) {
  const s = scale;
  const bark = dark ? shadow : '#613547', top = dark ? shadow : '#39515a';
  body.box([x + .035 * s * lean, y + .34 * s, z], [.092 * s, .73 * s, .1 * s], 0, bark, { taper: .53, roll: -6 * lean });
  for (const d of [-1, 1]) {
    const a = d * lean;
    body.box([x + a * .176 * s, y + .66 * s + d * .068 * s, z], [.066 * s, .59 * s, .066 * s], 0, bark, { taper: .56, roll: -50 * a });
    const u = x + .363 * a * s, v = y + s * (.85 + d * .07);
    body.drum([u, v, z], s * .45, s * .56, s * .095, 7, top, { turn: d });
    body.drum([u, v + .095 * s, z], s * .56, s * .38, s * .08, 7, dark ? crown : C.leaf, { turn: d });
  }
}

function sunset(body, point, r) {
  // Horizontal colour cuts make the disk and the crown recognisable at a glance.
  const ranges = [[-.91, -.78, '#ff7960'], [-.716, -.59, '#ff954a'], [-.54, -.4, '#ffac42'], [-.36, -.225, '#ffbf4e'],
  [-.19, -.015, '#ffd656'], [.01, .255, '#ffe361'], [.255, .5, '#ffee77'], [.5, .75, '#fff6a6'], [.75, 1, '#fff8c4']];
  const edge = (h, d) => point(Math.sqrt(Math.max(0, 1 - h * h)) * d * r, h * r);
  for (const [a, b, c] of ranges) {
    const n = b === 1 ? 10 : 4;
    for (let i = 0; i < n; i++) {
      const low = a + i * (b - a) / n, high = a + (i + 1) * (b - a) / n;
      body.quad(edge(low, -1), edge(low, 1), edge(high, 1), edge(high, -1), c);
    }
  }
}

// A few long strokes of current. A short face of whitewater at every
// change of height keeps the water continuous on the falling side too.
function rapids(k, a, b, y, span, u, next, seed) {
  const { p } = k;
  const foam = new Body('Current');
  const n = Math.ceil((b - a) * span / 72);
  for (let j = 0; j < n; j++) {
    const way = a + noise(seed + j * 3.6) * (b - a), dx = u + (noise(seed + j + 818) - .5) * span * .96;
    const len = Math.min(1.2 + noise(j * 2 + seed) * 5, b - way), across = .06 + noise(j + 5 * seed) * .32;
    if (len < .25) continue;
    const at = (ds, du) => p(way + ds, y + .01, dx + du);
    foam.quad(at(0, 0), at(len, .14), at(len * .89, across + .13), at(len * .13, across),
      j % 8 === 0 ? '#67c5cc' : j % 2 === 0 ? '#38949f' : '#236b83');
  }
  if (next !== undefined && Math.abs(y - next) > .1) {
    const low = Math.min(y, next), hi = Math.max(y, next);
    const pt = (h, offset, d = 0) => p(b + d, h, u + offset);
    const band = (l, r, base, top, tone, d) => foam.quad(pt(base, l, d), pt(base, r, d), pt(top, r, d), pt(top, l, d), tone);
    band(-span / 2, span / 2, low - .3, hi, C.falls, 0);
    const sign = y > next ? 1 : -1;
    for (let j = -span * .5; j < span * .5; j += 2.85) {
      const end = Math.min(j + 2.85, span * .5);
      const h = hi - low;
      band(j, Math.min(end, j + noise(j + 6) * 2.7), low + h * noise(j) * .33, hi, noise(j + seed) < .5 ? '#348fa6' : '#70cbd0', .045 * sign);
      band(j, end, hi - .17 - noise(j) * .48, hi + .06, C.foam, .07 * sign);
      for (const [level, d] of [[hi, -.45], [low, 1.45]]) {
        const len = d * (.55 + noise(j + seed + 1));
        foam.quad(pt(level + .032, j), pt(level + .032, end), pt(level + .032, end, len * sign), pt(level + .032, j, len * sign), C.foam);
      }
    }
  }
  k.emit(foam, { castShadow: false, doubleSided: true });
}

// Vertical planes of falling water, seen from a side gallery or over a shore.
function curtain(body, face, width, h, seed = 1) {
  const cols = Math.max(4, Math.ceil(width / 2.4));
  const strip = (x0, x1, y0, y1, d, c) => body.quad(face(x0, y0, d), face(x1, y0, d), face(x1, y1, d), face(x0, y1, d), c);
  strip(-width * .5, width * .5, -.6, h, 0, '#258094');
  for (let j = 0; j < cols; j++) {
    const left = width * (j / cols - .5), right = left + width / cols, r = noise(j + seed);
    strip(left, right, h * r * .21, h, .02, j % 3 === 0 ? '#347a93' : '#469bad');
    strip(left + .13, left + (right - left) * .42, h * r * .59, h, .06, j % 3 === 1 ? '#5dc6c8' : C.falls);
    strip(left, right, -.04, .45 + r * .96, .09, C.foam);
    strip(left, right, h - .25 - r * .85, h + .05, .08, '#84d9d4');
  }
}

function channel(k, start, end, spacing, base, width, seed, heights = 0, rightEnd = end) {
  const { p, emit } = k;
  const body = new Body('River bluffs');
  for (let i = 0, s = start; s < end; i++, s += spacing) {
    const water = typeof base === 'function' ? base(s) : base;
    const margin = typeof width === 'function' ? width(s) : width;
    for (const d of [-1, 1]) {
      // A profile camera sits sixty metres south of the next reach.
      // Leave its whole approach open, including the outer line of cliffs.
      if (d > 0 && s > rightEnd) continue;
      const j = i * 11 + seed + d, a = noise(j), b = noise(j * 3), c = noise(j + 51);
      const u = d * (margin + 13 + a * 5);
      const extra = typeof heights === 'function' ? heights(s, d) : heights;
      const high = Math.max(6, 14 + b * 14 + extra);
      const seat = p(s, water - 6, u);
      bluff(body, seat, 25 + a * 8, high, j);
      if (c > .38 && extra > -9) shadeTree(body, p(s, water + high - 6, u), 5.5 + 5 * b, d, true);
      // The first turn is approached from the west. A tall outcrop
      // on that inside corner would stand in front of the side-on rider.
      if (i % 2 === 0 && (i > 0 || d > 0)) {
        bluff(body, p(s - 5, water - 12, d * (margin + 41)), 46 + 12 * b, 30 + c * 22 + extra, j + 7, '#704260');
      }
      const near = s + spacing * .42, foot = margin + 3.1 + c * 3.6;
      const small = extra < -9 ? 5 : 6.1 + a * 4;
      bluff(body, p(near, water - 3, d * foot), 9 + b * 7, small, j + 4);
      if (i % 3 !== 1 && extra > -9) shadeTree(body, p(near, water - 3 + small, d * foot), 5.5 + a * 4.5, d);
    }
    if (i % 5 === 4) { emit(body, { castShadow: false }); body.parts = []; }
  }
  emit(body, { castShadow: false });
}

function river(k) {
  k.scene(63, 'Foam and current');
  k.waterlines.forEach(({ x, z, east, a, b, y, span, u }, i) => {
    k.reach(x, z, east);
    const next = k.waterlines[i + 1];
    const step = next?.x === x && next.z === z && next.a === b ? next.y : undefined;
    rapids(k, a, b, y, span, u, step, 91 + i);
    // The viewer is looking across the river in profile. Keep the front
    // edge of a terrace going down past the bottom of the frame.
    if (east) {
      const lip = new Body('Lip of the pool');
      const v = (s, h) => k.p(s, h, u + span * .5 - .04);
      lip.quad(v(a, y - .1), v(b, y - .1), v(b, y - 65), v(a, y - 65), C.water);
      if (i && y - k.waterlines[i - 1].y > 4) {
        // Let the upper pool spill over its near face, clear of the
        // playable water jet. The sash sits entirely below that pool.
        const width = Math.min(b - a, 17.5);
        curtain(lip, (x, h, d) => k.p(a + width * .5 + x, y - 34 + h, u + span * .5 + d), width, 34, i);
      }
      k.emit(lip, { castShadow: false, doubleSided: true });
    }
  });
}

export function valley(k) {
  river(k);
  const { p, scene, reach, emit } = k;
  reach(0, 0);
  scene(64, 'The sunset valley');
  channel(k, -5, 281, 17, -6, s => s < 95 ? 19 : 17, 51, (s, d) => s < 106 && d === -1 ? -22 : s < 70 && d === 1 ? -8 : s >= 229 ? 7 : 0, 192);
  const dawn = new Body('First sight of the sun');
  function light(point, r) {
    const disc = new Body('Setting sun');
    sunset(disc, point, r);
    emit(disc, { castShadow: false, doubleSided: true, emissive: '#a87916', fog: false });
  }
  light((x, y) => p(121, 10.25 + y, -15.25 + x), 12.4);
  for (const [s, y, x, r, h] of [[6, -7, -11, 11, 7], [11, -7, 12, 10, 6.8], [26, -7, -16, 12, 4], [42, -7, 16.4, 12, 8.6],
  [79, -8, -22, 13, 7], [112, -7, -14, 10, 10], [141, -8, 16, 14, 16], [202, -8, -18, 16, 13]]) {
    bluff(dawn, p(s, y, x), r, h, 5 + s);
    shadeTree(dawn, p(s, y + h, x), s < 23 ? 8 : 10, -Math.sign(x));
  }
  // Keep this inner bank low, below the sightline of the east turn.
  for (const [s, u, w, h] of [[205, 21, 15, 11], [220, 19, 12, 10], [234, 17, 11, 9.5], [253, 20, 16, 8.5], [270, 23, 18, 6]]) {
    bluff(dawn, p(s, -8, u), w, h, s);
  }
  const waterfall = new Body('White Falls');
  curtain(waterfall, (u, y, d) => p(300.92 - d, -5 + y, .5 + u), 19.2, 28, 8);
  for (const d of [-1, 1]) {
    bluff(waterfall, p(311, -7, d * 19), 22, 35, d + 5);
    bluff(waterfall, p(321, -10, d * 24), 39, 50, d + 3);
    shadeTree(waterfall, p(311, 28, d * 19), 8.5, d, true);
  }
  emit(waterfall, { doubleSided: true, castShadow: false });
  emit(dawn, { doubleSided: true, castShadow: false });
  reach(394, -316);
  scene(65, 'The fast water');
  channel(k, 23, 459, 18, s => s < 102 ? 13 : s < 184 ? 11 : s < 275 ? 7 : s < 389 ? 3 : 2, s => s < 176 ? 24 : s < 234 ? 21 : 18, 18,
    s => s < 66 || s > 350 ? 7 : s < 200 ? -1 : 2, 367);
  const bank = new Body('Open bend');
  // A sheltered beach turns into the open flood plain. Keep the far
  // bank beyond the side camera's last sightline.
  bank.box(p(-53, 10.9), [188, 4, 82], 0, C.water);
  for (const [s, u, r, h] of [[-24, 54, 44, 39], [-49, 46, 34, 31], [-83, 20, 39, 29], [-102, -6, 42, 24],
  [-31, 27, 17, 12], [-40, 11, 14, 9], [-41, 31, 12, 11], [-22, 36, 16, 19]]) {
    bluff(bank, p(s, 8, u), r, h, h);
    if (h !== 11) shadeTree(bank, p(s, 8 + h, u), h > 23 ? 11 : 7, -1);
  }
  light((x, y) => p(226, 32 + y, 24 + x), 14);
  // A dry mass behind the bonus pad closes the sightline before
  // entering Willowmill. The water falls clear of the return spot.
  bluff(bank, p(487, -3, -24), 34, 35, 63);
  bluff(bank, p(503, -5, -39), 48, 46, 64);
  curtain(bank, (x, y, d) => p(476 - d, 1.7 + y, x - 19), 15, 24, 60);
  shadeTree(bank, p(487, 32, -24), 9.2, 1);
  for (const [s, u, w, h] of [[5, 17, 21, 19], [132, 24, 13, 24], [185, -24, 13, 11], [334, 19, 16, 17], [401, -16, 14, 18]]) {
    bluff(bank, p(s, 0, u), w, h, s);
    shadeTree(bank, p(s, h, u), 9, -Math.sign(u));
  }
  emit(bank, { doubleSided: true, castShadow: false });
  reach(744, -787);
  scene(66, 'Valley of the falls');
  const floor = s => s < 40 ? 52 : s < 54 ? 46 : s < 66 ? 41 : s < 92 ? 31 : s < 149 ? 29 : s < 164 ? 17 : s < 180 ? 10 : s < 228 ? 0 :
    s < 254 ? -3 : s < 273 ? -11 : s < 292 ? -20 : s < 304 ? -28 : s < 368 ? -39 : s < 389 ? -41 : s < 406 ? -51 : s < 429 ? -63 : s < 446 ? -74 : -99;
  channel(k, 20, 520, 18, floor, s => s >= 399 && s < 491 ? 29 : 21, 82, (s, d) => s < 160 ? 2 : s > 440 ? 5 : 9);
  const pools = new Body('End of the river');
  // Two spillways frame the free dive, leaving the basin open beneath
  // the camera. Their crests are well off the sides of the last rock.
  for (const side of [-1, 1]) {
    for (const s of [428, 445]) {
      bluff(pools, p(s, -103, side * 24), 17.5, 59, s + side);
      shadeTree(pools, p(s, -44, side * 24), 8, -side, true);
    }
    curtain(pools, (x, y, d) => p(451 + d, -98 + y, side * 22 + x), 13, 52, 34 + side);
  }
  for (const d of [-1, 1]) {
    bluff(pools, p(540, -109, d * 31), 47, 42, d + 11);
    bluff(pools, p(526, -101, d * 16), 20, 18, d + 13);
    shadeTree(pools, p(526, -83, d * 16), 10, -d);
    shadeTree(pools, p(541, -67, d * 31), 13, d, true);
  }
  light((x, y) => p(591, -79.5 + y, x), 17);
  pools.box(p(590, -111), [141, 24, 88], 0, C.water);
  emit(pools, { doubleSided: true, castShadow: false });
}

// A cutaway through two different banks of the river. The back wall is
// stepped down along the bends so the first and last live shots see through.
function gallery(k, x, z, waterline, curtains, seed, mill) {
  k.reach(x, z, true);
  const { emit, p } = k;
  const panel = new Body(mill ? 'Inside the mill' : 'The far bank');
  const extent = mill ? 322 : 353;
  for (let s = 24, i = 0; s < extent; s += 11.8, i++) {
    const y = waterline(s), j = i + seed, h = noise(j), low = y - 15;
    const high = s > 226 && !mill ? 26 : mill ? 32 : 22;
    const v = low + high + 18 * h;
    panel.box(p(s, low - 3, -31), [15, 14, 51], 0, '#75455a');
    panel.box(p(s, (low + v) / 2, -29), [13.5, v - low, 18], 0, rock[j % 5], { taper: .92 });
    panel.box(p(s, v + .21, -29), [12.5, .89, 16.7], 0, mill ? C.ledge : C.clay);
    bluff(panel, p(s + 2, low, -65), 37, high + 28 + 23 * noise(seed * i + .5), j + 42, '#583953');
    if (i % 3 === 1) shadeTree(panel, p(s, v + .56, -24), 8 + h * 7, i % 2 ? 1 : -1, true);
    if (i % 5 !== 2) bluff(panel, p(s, y - 5, -15), 10 + h * 9, 6 + noise(j + 5) * 9, j, C.ledge);
  }
  for (const [s, w, h, dist = -9] of curtains) {
    const low = waterline(s);
    const at = (u, y, d) => p(s + u, low + y, dist + d);
    curtain(panel, at, w, h, seed + s);
    for (const d of [-1, 1]) {
      const x = s + d * (w / 2 + 1.7);
      panel.box(p(x, low + h * .5, dist - 1.1), [3.35, h + 2.3, 2.35], 0, C.ledge);
      panel.box(p(x, low + h - .35, dist - .55), [3.9, 1.1, 3.6], 0, C.stone);
    }
  }
  emit(panel, { doubleSided: true, castShadow: false });
}

export function galleries(k) {
  const { scene, p, emit } = k;
  scene(67, 'The eye of the sun');
  gallery(k, 0, -296, s => s < 141 ? -5.8 : s < 221 ? -2.9 : s < 265 ? 3.5 : 23, [
    [48.5, 12, 18], [77.5, 6, 11, -11], [113.4, 28, 13, -10], [153, 18, 19, -14], [169, 8, 20, -17],
    [203, 11, 20, -13], [245.2, 16, 36, -7.5], [282.9, 9, 17, -10],
  ], 9, false);
  const cove = new Body('Overhangs · the cataract and the cove');
  // The front of the shelf spans the two water levels below the crown.
  for (const x of [258, 263]) {
    cove.box(p(x, 12, 0), [5, 25, 4.7], 0, C.clay);
    cove.box(p(x, 19.25, 0), [5.15, 1.5, 5.1], 0, C.stone);
  }
  curtain(cove, (x, y, d) => p(261 + x, 3.5 + y, 2.62 + d), 7.2, 19.3, 43);
  // At the cove the moving sheet withdraws behind a lintel of rock.
  cove.box(p(357, 42.8, -3.5), [19.5, 6.6, 15.6], 0, C.ledge, { taper: 1.18 });
  cove.box(p(357, 45.7, -3.5), [22.6, 1.7, 15.7], 0, C.clay);
  cove.box(p(357, 39.55, 3.6), [14.2, .71, 1], 0, C.foam);
  for (const x of [348, 365]) bluff(cove, p(x, 12, -9), 8, 31, x, C.ledge);
  emit(cove, { doubleSided: true, castShadow: false });
  const halo = new Body('Sun crown · aperture');
  const point = (u, v, d = 0) => p(315.6 + u, 46.75 + v, -4.1 + d);
  // A dark eye inside the sun. It picks out the silhouette of the crystal
  // through the high arc and stays well behind both walking lines.
  sunset(halo, (a, b) => point(a, b, -.65), 9.4);
  arc(halo, (a, b) => point(a, b, -.14), 4.6, 4.6, 0, 360, '#5a3451');
  arc(halo, (a, b) => point(a, b, -.06), 4.65, .62, 0, 360, '#ffcb55');
  for (let j = 0; j < 12; j++) {
    const angle = rad(j * 30);
    halo.box(point(Math.cos(angle) * 5.3, Math.sin(angle) * 5.3), [1.6, .42, .34], 0, C.rim, { roll: j * 30 });
  }
  for (const [x, length, y] of [[292.9, 7.7, 44.5], [300.95, 4.75, 45.6], [307.8, 4.55, 44], [315.6, 6.55, 45.2]]) {
    halo.box(p(x, y - 2.1, -4.05), [length * .7, 2.9, 1.8], 0, C.leaf, { taper: 1.24 });
    halo.box(p(x, 32.2, -4.85), [1.74, (y - 35.1) * 2, 1.6], 0, C.dark);
  }
  emit(halo, { doubleSided: true, castShadow: false });
  scene(68, 'The millrace');
  gallery(k, 394, -787, s => s < 78 ? -.5 : s < 121 ? 2 : s < 180 ? 10 : s < 224 ? 12 : s < 254 ? 15 : s < 292 ? 19 : s < 328 ? 28 : 52, [
    [54, 16, 23, -10.5], [96, 16, 23, -10.5], [161, 10, 20, -10], [194, 11, 9, -10], [204, 10, 12, -12],
    [247, 9, 18, -12], [267, 10, 17, -10], [308.7, 17, 43, -12]
  ], 33, true);
  // Step the lock masonry up to the two wheels. Their moving spokes
  // are between these supports and the live paddles.
  const house = new Body('The wheelhouse');
  for (const [x, y, r, low] of [[54, 8.5, 6, -1], [96, 13, 4.9, 1]]) {
    const top = y + r + 3;
    for (const side of [-1, 1]) {
      const at = x + side * (r + 2.6);
      house.box(p(at, (top + low) / 2, -6.4), [2.5, top - low, 3.1], 0, C.dark, { taper: .9 });
      house.box(p(at, top - .3, -6.4), [3.2, 1.8, 3.45], 0, C.stone);
      for (const v of [y - 2, y + 1]) house.box(p(at, v, -6.4), [2.6, .36, 3.3], 0, C.clay);
    }
    house.box(p(x, y - .4, -7.4), [r * 2 + 7, 1.15, 1.7], 0, C.dark);
    house.box(p(x, y - .4, -6.2), [1.1, 1.1, 6], 0, C.stone);
    house.box(p(x, top + .68, -6.4), [r * 2 + 9, .9, 4.5], 0, C.clay);
    house.box(p(x, top + 1.27, -6.4), [r * 2 + 10, .32, 4.8], 0, C.gold);
  }
  // The spillway is a stepped silhouette under its smooth contact plane.
  for (let i = 0; i < 9; i++) {
    const h = 24 + i * 1.53;
    house.box(p(258.5 + i * 3, (h + 17) / 2 - .12), [3.02, h - 17, 5.7], 0, C.clay);
    house.box(p(258.5 + i * 3, h - .96), [3.12, .55, 5.9], 0, C.stone);
  }
  emit(house, { castShadow: false });
}

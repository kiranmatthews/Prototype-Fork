import { Body, C } from './kit.mjs';

export function markings(k) {
  k.scene(29, 'Tracks and takeoffs');
  const { p, emit } = k;
  // Split the marks by location. A single mesh the length of the level
  // would get culled as one, even in the close camera.
  const paint = name => new Body(name);
  const show = body => emit(body, { doubleSided: true, castShadow: false, depthBias: -1 });
  // Two flashes on orange lead into a jump. Mint points off the lip
  // towards an optional high landing, first at the fig and then the ear.
  function flash(body, s, y, u, w, color, slope = 0, lean = 0) {
    const at = (ds, du) => p(s + ds, y + .044 + ds * slope, u + du + ds * lean);
    for (const d of [-1, 1]) {
      body.quad(at(.35, 0), at(-.53, d * w), at(-1.02, d * w), at(-.16, 0), color);
    }
  }
  const jumps = [
    [197, 5.78, -5.85, .17], [384, 26.6, -.3, 0, 1],
    [978.8, 18.8, .3], [1589.85, 6.85, 0], [1884.85, 39.6, 1],
    [2223.3, 44.85, -3.4, 0, -1],
  ];
  for (const [s, y, u, slope = 0, high] of jumps) {
    const b = paint('Drop onto the spring');
    flash(b, s, y, u, 1.63, C.orange, slope);
    flash(b, s - 1.38, y - slope * 1.38, u, 1.63, C.clay, slope);
    if (high) for (let j = 0; j < 3; j++)
      flash(b, s - 1.26 * j, y, u + high * (3.7 - j * .39), 1.25, C.leaf, 0, high * .36);
    show(b);
  }

  for (const [edge, top, u, slope, w] of [
    [489, 40.2, -1.45, .2, 4.7], [693, 28.3, 10, 0, 3.75],
    [1065.35, 24.25, -1, 0, 2.42], [1109.35, 24.25, -2.75, 0, 2.42],
    [1316, 20.55, 2.1, .2475, 4], [2068, 55.95, -1.6, .175, 4.7],
  ]) {
    const b = paint('Charge on approach');
    for (const [d, color] of [[1.4, C.orange], [2.73, C.clay]])
      flash(b, edge - d, top - slope * d, u, w, color, slope);
    show(b);
  }

  // Keep the curve readable across a speed change. Trace the bank using
  // the actual edge vertices so every tooth follows the cross slope.
  for (const [name, side, color] of [
    ['Outside of the oxbow', 0, C.clay], ['Between their knees', 0, C.clay],
    ['Up the shoulder', 1, C.leaf], ['Falling mane', 1, C.leaf],
    ['Backlit limb', 1, C.clay], ['Across the light', 0, C.clay],
    ['Undercut', 1, C.rim], ['Mud crescent', 1, C.rim],
  ]) {
    const mesh = k.parts.find(c => c.nm === name);
    const strip = paint(name + ' · bank marks');
    const v = mesh.vertices;
    const at = (i, t) => mesh.p.map((n, d) => {
      const a = v[6 * i + 3 * side + d], b = v[6 * i + 3 * (1 - side) + d];
      return n + a + (b - a) * t + (d === 1 ? .046 : 0);
    });
    const n = mesh.grindTopTriangles / 2;
    for (let i = 0; i < n; i += 2)
      strip.quad(at(i, .039), at(i, .13), at(i + 1, .083), at(i + 1, .039), color);
    show(strip);
  }

  // Repeat the ripples from the ford to mark the centre of the dive
  // pool when the view swings overhead.
  for (const [s, y, u, r] of [
    [14.8, -1.45, -2.4, 4.2], [23.6, -1.45, 1.75, 4.5], [33.3, -1.45, 4.3, 4.35],
    [57, -.5, .5, 5.55], [1173, 18.15, 4.8, 6.4], [1194, 18.15, -1.65, 5.4],
    [1224.4, 18.15, 2, 5.15], [2319.6, -.75, 0, 4.8], [2319.6, -.75, 0, 6.75],
  ]) {
    const b = paint('Water ring');
    const [x, , z] = p(s, y, u);
    const at = (j, a) => [x + a * Math.cos(j * .31416), y + .061, z + a * Math.sin(j * .31416)];
    for (let j = 0; j < 20; j++) {
      if (j % 5 === 0) continue;
      b.quad(at(j, r), at(j, r + .22), at(j + 1, r + .22), at(j + 1, r), C.foam);
    }
    show(b);
  }
}

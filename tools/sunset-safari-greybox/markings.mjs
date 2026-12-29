import { Ray, Vector3 } from 'three';
import { Body, C } from './kit.mjs';

export function markings(k) {
  k.scene(29, 'Tracks and takeoffs');
  const { p, emit } = k;
  // Split the marks by location. A single mesh the length of the level
  // would get culled as one, even in the close camera.
  const paint = name => new Body(name);
  const show = body => emit(body, { doubleSided: true, castShadow: false, depthBias: -1 });
  // A tilted plane sinks into the inside of a curved takeoff. Project
  // each point of the stencil onto the actual rideable triangles.
  function surface(name) {
    const faces = [];
    for (const mesh of k.parts.filter(c => c.nm === name)) {
      const origin = new Vector3(...mesh.p);
      const point = i => new Vector3().fromArray(mesh.vertices, mesh.indices[i] * 3).add(origin);
      for (let i = 0; i < mesh.grindTopTriangles * 3; i += 3) faces.push([point(i), point(i+1), point(i+2)]);
    }
    const ray = new Ray(new Vector3(), new Vector3(0, -1, 0)), hit = new Vector3();
    return (s, u, height) => {
      const [x, , z] = p(s, 0, u);
      ray.origin.set(x, 100, z);
      for (const [a, b, c] of faces) {
        if (ray.intersectTriangle(a, b, c, false, hit)) return [x, hit.y + height, z];
      }
      throw Error('Mark off the edge of ' + name + ' at ' + s);
    };
  }
  function chevron(body, at, w, color, tiles = 1) {
    // Short strips hug the changing cross slope on the wider banks.
    for (const d of [-1, 1]) for (let i = 0; i < tiles; i++) {
      const a = i / tiles, b = (i + 1) / tiles;
      body.quad(at(.35 - .88 * a, d * w * a), at(.35 - .88 * b, d * w * b),
        at(-.16 - .86 * b, d * w * b), at(-.16 - .86 * a, d * w * a), color);
    }
  }
  // Two flashes on orange lead into a jump. Mint points off the lip
  // towards an optional high landing, first at the fig and then the ear.
  function flash(body, s, y, u, w, color, slope = 0, lean = 0) {
    chevron(body, (ds, du) => p(s + ds, y + .044 + ds * slope, u + du + ds * lean), w, color);
  }
  // Print the choice directly under the two lines of fruit. Paired
  // soles lead to precision landings, gold decks to the fast banks.
  // Keep the last few metres around a lip clear for the jump marks.
  function tracks(s, name, board, feet) {
    const b = paint('Tracks on the clay'), at = surface(name);
    // Small convex stencils, pitched to sit on the approach.
    function print(u, ds, side, outline, color, layer = 0, lean = 0) {
      const vertices = outline.map(([x, z]) => {
        const d = ds + z;
        return at(s + d, u + side + x + z * lean, .047 + layer * .014);
      });
      const indices = [];
      for (let j = 2; j < vertices.length; j++) indices.push(0, j - 1, j);
      b.add(vertices, indices, color);
    }
    if (board !== null) {
      const deck = [[-.61,-1.28],[-.37,-1.59],[.37,-1.59],[.61,-1.28],
        [.61,1.28],[.36,1.59],[-.36,1.59],[-.61,1.28]];
      for (const i of [-1, 1]) for (const j of [-1, 1])
        print(board, .91 * i, .76 * j, [[-.19,-.3],[.19,-.3],[.19,.3],[-.19,.3]], C.deep);
      print(board, 0, 0, deck, C.deep, 1);
      print(board, 0, 0, deck.map(([a, z]) => [a * .74, z * .892]), C.gold, 2);
      for (const j of [-1, 1]) for (const z of [-.42,.22])
        print(board, z, 0, [[0,.36],[j*.46,0],[j*.46,-.3],[0,.04]], C.deep, 3);
    }
    if (feet !== null) for (const d of [-1, 1]) {
      const sole = (points, color, layer) => print(feet, d * .66, d * .52,
        points.map(([x, z]) => [x * d, z]), color, layer, d * .15);
      sole([[-.3,-.22],[.37,-.22],[.5,.35],[.36,.79],[-.04,1],[-.4,.8],[-.48,.4]], C.deep);
      sole([[-.31,-.37],[.36,-.37],[.34,-.81],[.1,-.99],[-.25,-.87]], C.deep);
      for (const z of [.04,.39]) sole([[-.28,z],[.29,z],[.32,z+.14],[-.29,z+.14]], C.nest, 1);
    }
    show(b);
  }
  tracks(2.7, 'Broken rim', -5.95, null);
  tracks(4.45, 'Broken rim', null, -.75);
  tracks(286.55, 'Overhang', -1.8, 1.6);
  tracks(449, 'Ridge', 0, null);
  tracks(767, 'Willowmill jetty', null, 0);
  // Just beyond the checkpoint so both hints survive a restart.
  tracks(964.8, 'Tailrace', 3.55, -1.85);
  tracks(1157.8, 'The straggler', 5.85, 1.15);
  tracks(1239.25, 'Reedbank', 0, null);
  tracks(1392.5, 'Last mud', -3.9, 2.65);
  tracks(1997.95, 'Backlit limb', 0, null);
  tracks(2150.6, 'Tail brush', null, -1.1);

  // The two paths around the ribs meet well before the spring.
  // Pull both tracks in towards the checkpoint on the crown.
  const merge = paint('Up the ivory');
  for (const d of [-1, 1]) for (let j = 0; j < 3; j++) {
    const along = 1.8 + j * 1.97;
    flash(merge, 1575 + along, 5.7 + along * 1.15 / 8, d * (5.15 - j * 1.45),
      1.06, C.leaf, 1.15 / 8, -d * .7);
  }
  show(merge);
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

  for (const [edge, name, u, w, inward = 0] of [
    [489, 'High water', -1.45, 4.7], [693, 'Up the shoulder', 10, 3.75],
    [1065.35, 'Dried track', -1, 2.42], [1109.35, 'Dried track', -2.75, 2.42],
    [1316, 'Jump bank', 2.1, 4],
    // At speed the skater has to set up the turn before leaving
    // the outer rim. Point into the landing while there's still grip.
    [1438, 'Heel · outside', -11.6, 2.48, .18],
    [1459, 'Rim crest', -8.95, 2.12, .49],
    [2068, 'Top of the cut', -1.6, 4.7],
  ]) {
    const b = paint('Charge on approach'), at = surface(name);
    for (const [d, color] of [[1.4, C.orange], [2.73, C.clay]])
      chevron(b, (ds, du) => at(edge + ds - d, u + du + (ds - d) * inward, .065), w, color, Math.ceil(w));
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
    [57, -3.6, .5, 5.55], [1173, 15.9, 4.8, 6.4], [1194, 15.9, -1.65, 5.4],
    [1224.4, 15.9, 2, 5.15], [2319.6, -.75, 0, 4.8], [2319.6, -.75, 0, 6.75],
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

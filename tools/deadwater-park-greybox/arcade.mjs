import { Body, n2, range } from '../ripcord-river-greybox/kit.mjs';
import { P } from './course.mjs';
import { dress, frame, flood } from './structures.mjs';

// A rider returning from a long grind can be almost 5 m off centre.
// Both lanes converge before the jump to the rope.
function queue(c) {
  c.slab('Staff only', 1067, 1093, 9, 39, P.blue);
  for (const e of [-1, 1]) {
    // The skater's projected width is greater on an angled wall.
    // Approach the final width tangent to the play plane so the two
    // walls can't squeeze the board or push it back into the queue.
    const taper = s => (Math.max(0, 1083 - s) / 16) ** 2;
    c.wall('Queue rail', 1067, 1083, {
      u: s => e * (1.13 + 3.27 * taper(s)),
      side: e,
      h: 1.1,
      color: P.rust,
      ds: 2,
      thick: 0.47,
      inner: true,
      extra: { edgeGrinding: true },
    });
    // Finish 2 cm inside the straight walls before their end caps.
    // A square end hit here turns a fast board around.
    const a = c.p(1067, e * 4.53, 0, 33);
    c.put({
      t: 'wallpath',
      p: a,
      pts: [[-5, 1.9 * e], ...[...range(1067, 1083, 2), 1089].map(s => [s - 1067, n2(e * 3.49 * (taper(s) - 1))])],
      invisible: true,
      containment: true,
      w: 1,
      rise: 24,
      nm: 'Through the turnstile',
    });
    c.thing('wall', 'Arcade · the play plane', 1299.5, e * 0.83, 12, {
      s: [429, 113, 0.6],
      invisible: true,
      containment: true,
    });
  }
  c.jump(1093, 7);
  c.trail('Leap for the lost bell', 1081, 1098, 0, { base: () => 39, lift: s => (s > 1091 ? 2 : 0.95), ds: 4 });
  // One north-facing shot. Feather the lens on the northbound
  // straights, keeping both curved pieces of road fully in frame.
  c.view('The arcade in silhouette', 989, 1592, {
    heading: 0,
    anchor: 55,
    pitch: 9,
    width: 144,
    height: 150,
    feather: 39,
    lift: 3.1,
    distance: 42,
    fov: 30,
    lead: 0.22,
    long: true,
  });
}
function step(c, nm, a, b, y, color = P.concrete) {
  c.slab(nm, a, b, 5.4, y, color, { d: 1.5, feetOnly: true, edgeGrinding: false });
}

export function arcade(c) {
  c.scene('High striker · the lost bell');
  queue(c);
  flood(c, 'Flooded arcade floor', 1170, 29, 29, 177);
  c.thing('ropeswing', 'The bell has fallen off', 1098, 0, 52, { len: 15, amp: 0.22, speed: 2.16 });
  step(c, 'Prize desk', 1103, 1121, 42);
  c.foe('grunt', 'Prize patrol', 1112, 0, { range: 1.25, speed: 1.76, y: 42, wake: 18 });
  c.stack('Cash out the patrol', 1117, 0, 2, { y: 42 });
  c.stack('Cash out the patrol', 1118.152, 0, 2, { y: 42 });
  c.trail('Back to the light', 1107, 1123, 0, { base: () => 42, ds: 3 });
  c.check(1121, 'Prize desk', { y: 42, boards: false });
  // An upturned end on the first canopy helps a board that has only
  // just remounted. The second jump gets the full-speed approach.
  const canopy = s => {
    const t = Math.max(0, s - 1138.5);
    return 42 + 0.112 * (t < 0.5 ? t * t : t - 0.25);
  };
  c.ground('Bent canopy lip', 1121, 1142.5, {
    y: canopy,
    w: 5.4,
    depth: () => 40.5,
    color: P.tile,
    rims: [0, 0],
    ds: 0.5,
    front: false,
  });
  c.slab('Sun canopy', 1155.5, 1172.25, 5.4, 42, P.tile, { d: 1.5, edgeGrinding: false });
  c.slab('Sun canopy', 1185.5, 1190, 5.4, 42, P.tile, { d: 1.5, edgeGrinding: false });
  for (const [edge, span, y] of [
    [1142.5, 13, canopy],
    [1172.25, 13.25, () => 42],
  ]) {
    c.jump(edge, 5.4, { y });
    c.arrow(edge - 6.4, 0, { y });
    c.fruit(
      [1.5, 3.7, 4.28, 4.0, 1.3].map((h, i) => c.p(edge + (span * i) / 4, 0, h, 42)),
      'Clear the sunbreak'
    );
  }
  // The warning stripe and striped hem must shake, fall and return
  // with the canvas. The dynamic mesh is relative to the slab centre.
  const canvas = new Body('Torn canvas');
  canvas.box([-0.28, 0.24, 0], [5.44, 0.88, 5.4], 0, P.orange);
  canvas.box([2.72, 0.24, 0], [0.56, 0.88, 5.4], 0, P.red);
  for (let i = 0; i < 6; i++) canvas.box([i - 2.5, -0.44, 0], [1, 0.48, 5.4], 0, i % 2 ? P.orange : P.porcelain);
  const [{ vertices, indices, colors }] = canvas.emit({ origin: [0, 0, 0] });
  c.thing('crumble', 'Torn canvas · jump before it goes', 1193, 0, 42.3, {
    s: [6, 1.36, 5.4],
    vertices,
    indices,
    colors,
    shake: 1.3,
    // This is acceleration. A slower tumble leaves the canvas in front
    // of a falling rider, who reaches the water in half a second.
    speed: 150,
    tex: 'solid',
    color: '#ffffff',
    edgeGrinding: false,
  });
  // A rubber brake mat before the pinball launcher. A board that
  // cleared both spans needs to slow enough to land on the first spring.
  c.slab('High striker · brake mat', 1199, 1210, 5.4, 43.1, P.deep, {
    d: 1.5,
    feetOnly: true,
    edgeGrinding: false,
    groundSpeedLimit: 9,
  });
  for (const s of [1199.4, 1200, 1200.6, 1208.4, 1209]) c.stripe(s, 5.4, P.gold, { thick: 0.22, y: () => 43.1 });
  c.fruit(
    [
      [1195, 43.4],
      [1197, 45],
      [1199, 44.2],
    ].map(([a, y]) => c.p(a, 0, 0, y)),
    'Rooftop hop'
  );
  striker(c);
}

function striker(c) {
  // The old high striker. The bell cord has been left hanging over the
  // foyer. Spin its reset button to put the prizes back over the springs.
  c.scene('High striker · ring the bell');
  const grp = c.circuit('High striker · prizes');
  c.thing('crate', 'Relight the striker', 1205, -1.21, 43.6, { grp, kind: 'bang' });
  c.trail('Hit the button', 1201, 1208, 0, { base: () => 43.1, ds: 2 });
  const b = new Body('High striker backplanes');
  for (const [a, base, to, top, edge, force] of [
    [1210, 43.1, 1218, 51.3, 1231, 28],
    [1231, 51.3, 1239, 57.3, 1253, 26],
    [1253, 57.3, 1262, 68, 1288, 32],
  ]) {
    c.thing('trampoline', 'Pinball bumper', a + 2.5, 0, base - 1.55, {
      s: [5, 0.38, 5.4],
      bounce: force,
      amp: 1.21,
      color: P.red,
      feetOnly: true,
    });
    c.slab('High striker landing', to, edge, 5.4, top, P.foam, {
      d: 1.5,
      feetOnly: true,
      edgeGrinding: false,
      ...(force === 32 ? {} : { groundSpeedLimit: 9 }),
    });
    c.stripe(a - 0.4, 5.4, P.gold, { y: () => base });
    const f = frame(c, a + 2.5, 0, base);
    f.box(b, 0, -2.42, 0, 5.2, 1, 5, P.metal);
    f.box(b, -3.1, 4.5, 0, 0.75, 18, 5.4, P.deep);
    for (let i = 0; i < 7; i++) f.box(b, -2.62, 1.78 * i, 0, 0.27, 0.45, 4.14, i > 4 ? P.red : P.gold);
    for (const d of [-1, 1]) f.box(b, -2.92, 4.5, d * 2.41, 0.84, 18, 0.56, P.rust);
    for (let i = 0; i < 3; i++) f.box(b, 0, -4, -1.6 + i * 1.6, 4.5, 5, 0.5, P.rust);
    c.fruit(
      [
        [a + 1, 2],
        [a + 3, 5],
        [a + 5, top - base + 1.2],
        [to + 0.5, top - base + 0.94],
      ].map(([s, h]) => c.p(s, 0, h, base)),
      'Ring the bell'
    );
    // The last spring sends you three metres farther over its landing.
    // Let a spin reach both boxes after the feet come down.
    c.stack('Light up the next prize', to + (force === 32 ? 7 : 4), 0, 2, {
      y: top,
      top: force === 32 ? 'life' : 'wood',
      grp,
      outline: true,
    });
  }
  dress(c, b);
  c.check(1279, 'Board hire', { y: 68, boards: false });
  c.trail('Up to the roof', 1276, 1287, 0, { base: () => 68 });
}

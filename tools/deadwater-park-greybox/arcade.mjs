import { Body, range } from '../ripcord-river-greybox/kit.mjs';
import { P } from './course.mjs';
import { dress, frame, flood } from './structures.mjs';

// A handrail returning from a long grind can be almost 5 m off centre.
// Ease both lanes into a single line *before* handing the stick to Right.
function queue(c) {
  c.slab('Staff only', 983, 1009, 9, 39, P.blue);
  for (const e of [-1, 1]) {
    const u = s => 0.92 + 3.48 * Math.max(0, 1 - (s - 983) / 13);
    c.wall('Queue rail', 983, 997, {
      u: s => e * u(s),
      side: e,
      h: 1.1,
      color: P.rust,
      ds: 2,
      thick: 0.47,
      inner: true,
      extra: { edgeGrinding: true },
    });
    // The soft path reaches the centre line *before* the ends of the
    // two straight walls. A square end hit here turns a fast board around.
    const a = c.p(983, e * 4.53, 0, 33);
    c.put({
      t: 'wallpath',
      p: a,
      pts: [[-5, 1.9 * e], ...[...range(983, 996, 3), 1005].map(s => [s - 983, e * (u(s) - 4.4)])],
      invisible: true,
      containment: true,
      w: 1,
      rise: 24,
      nm: 'Through the turnstile',
    });
    c.thing('wall', 'Arcade · the play plane', 1187, e * 0.83, 12, {
      s: [372, 113, 0.6],
      invisible: true,
      containment: true,
    });
  }
  c.jump(1009, 7);
  c.trail('Leap for the lost bell', 997, 1014, 0, { base: () => 39, lift: s => (s > 1007 ? 2 : 0.95), ds: 4 });
  c.view('The arcade in silhouette', 993, 1147, {
    heading: 0,
    anchor: 52,
    pitch: 9,
    width: 40,
    height: 110,
    feather: 22,
    lift: 2.4,
    distance: 35,
    fov: 27,
    lead: 0.12,
    long: true,
  });
  // Look far enough ahead to see the crystal *on the way up* the orange wall.
  c.view('Turn at the prize counter', 1147, 1370, {
    heading: 8.7,
    anchor: 67,
    pitch: 9,
    width: 50,
    height: 119,
    feather: 20,
    lift: 3.7,
    distance: 49,
    fov: 31,
    lead: 0.31,
    long: true,
  });
}
function step(c, nm, a, b, y, color = P.concrete) {
  c.slab(nm, a, b, 5.4, y, color, { d: 1.5, feetOnly: true, edgeGrinding: false });
}

export function arcade(c) {
  c.scene('High striker · the lost bell');
  queue(c);
  flood(c, 'Flooded arcade floor', 1058, 29, 29, 117);
  c.thing('ropeswing', 'The bell has fallen off', 1014, 0, 52, { len: 15, amp: 0.22, speed: 2.16 });
  step(c, 'Prize desk', 1019, 1040, 42);
  c.foe('grunt', 'Prize patrol', 1028, 0, { range: 1.25, speed: 1.76, y: 42, wake: 18 });
  c.stack('Cash out the patrol', 1033, 0, 2, { y: 42 });
  c.stack('Cash out the patrol', 1034.152, 0, 2, { y: 42 });
  c.trail('Back to the light', 1023, 1039, 0, { base: () => 42, ds: 3 });
  c.check(1037, 'Prize desk', { y: 42, boards: false });
  step(c, 'First sun canopy', 1043, 1049, 43.1, P.tile);
  // The warning stripe and striped hem must shake, fall and return
  // with the canvas. The dynamic mesh is relative to the slab centre.
  const canvas = new Body('Torn canvas');
  canvas.box([-0.28, 0.24, 0], [5.44, 0.88, 5.4], 0, P.orange);
  canvas.box([2.72, 0.24, 0], [0.56, 0.88, 5.4], 0, P.red);
  for (let i = 0; i < 6; i++) canvas.box([i - 2.5, -0.44, 0], [1, 0.48, 5.4], 0, i % 2 ? P.orange : P.porcelain);
  const [{ vertices, indices, colors }] = canvas.emit({ origin: [0, 0, 0] });
  c.thing('crumble', 'Torn canvas · jump before it goes', 1055, 0, 44.2, {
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
  step(c, 'On the lift', 1061, 1072, 45.3, P.tile);
  for (const [s, y] of [
    [1040, 42],
    [1049, 43.1],
    [1058, 44.2],
  ]) {
    if (s !== 1058) c.stripe(s - 0.28, 5.4, P.red, { y: () => y });
    c.fruit(
      [
        [s - 1, 1],
        [s + 1.6, 2.7],
        [s + 4.85, 2.15],
      ].map(([a, k]) => c.p(a, 0, k, y)),
      'Rooftop hops'
    );
  }
  striker(c);
}

function striker(c) {
  // The old high striker. The bell cord has been left hanging over the
  // foyer. Spin its reset button to put the prizes back over the springs.
  c.scene('High striker · ring the bell');
  const grp = c.circuit('High striker · prizes');
  c.thing('crate', 'Relight the striker', 1067, -1.21, 45.8, { grp, kind: 'bang' });
  c.trail('Hit the button', 1063, 1070, 0, { base: () => 45.3, ds: 2 });
  const b = new Body('High striker backplanes');
  for (const [a, base, to, top, edge, force] of [
    [1072, 45.3, 1080, 51.3, 1093, 26],
    [1093, 51.3, 1101, 57.3, 1115, 26],
    [1115, 57.3, 1124, 68, 1150, 32],
  ]) {
    c.thing('trampoline', 'Pinball bumper', a + 2.5, 0, base - 1.55, {
      s: [5, 0.38, 5.4],
      bounce: force,
      amp: 1.21,
      color: P.red,
      feetOnly: true,
    });
    step(c, 'High striker landing', to, edge, top, P.foam);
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
  c.check(1141, 'Board hire', { y: 68, boards: false });
  c.trail('Up to the roof', 1138, 1149, 0, { base: () => 68 });
}

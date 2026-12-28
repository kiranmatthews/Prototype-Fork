import { Body, n2, range } from '../ripcord-river-greybox/kit.mjs';
import { P } from './course.mjs';
import { dress, frame, gatehouse, hinge, sign, stilts } from './structures.mjs';

export function tower(c) {
  c.scene('Last summer · the turnstiles');
  c.slab('Giant vert admission deck', -14, 69, 18, 130, P.concrete, { d: 2.5 });
  c.guard('Ticket queue parapet', -14, 69, 17, { h: 1.45 });
  c.thing('wall', 'Closed to the public', -12, 0, 129, { s: [18, 5, 1], tex: 'solid', color: P.deep });
  c.thing('clock', 'Late admission', 7, -4.2, 130);
  for (const e of [-1, 1]) {
    gatehouse(c, 24, e * 14, 130, e === 1 ? P.blue : P.orange);
    sign(c, e === 1 ? 'RENTALS' : 'TICKETS', 19.5, e * 14, 135.6, { width: 8 });
    c.slab('Shuttered wing', 10, 38, 12, 129.9, P.tile, { u: e * 15, d: 3 });
  }
  planters(c);
  shutters(c);
  trim(c);
  sign(c, 'DEADWATER', 33, 0, 139.4, { width: 26, feet: 128 });
  sign(c, 'LAST SUMMER', 62, 14.5, 133, { width: 10, angle: -25, feet: 116, bg: P.rust });
  c.stack('Two at the turnstile', 12, 0, 2);
  c.trail('Follow the queue', 9.5, 28);
  c.foe('grunt', 'Gate patrol · spin into the shutters', 33, 0, { range: 1, speed: 1.7, wake: 18 });
  for (const e of [-1, 1]) c.stack('Break both wings with a spin', 38, e * 0.576, 2);
  c.check(54, 'At the diving board');
  c.pad('Slide start', 62, 17, 22, { cycle: 0.2 });
  for (const e of [-1, 1])
    c.paint(
      'Queue lane',
      [
        [1, e * 2.5],
        [50, e * 2.5],
      ],
      0.16,
      P.porcelain
    );
  for (const s of [18, 44, 47]) c.arrow(s);
  c.stripe(68, 17, P.porcelain);
  c.view('Over the empty kiosks', -12, 41, { pitch: 13, lift: 2.3, distance: 10.4, fov: 61, feather: 8 });
  c.scene('The high dive · giant vert');
  // Keep the actual 60 m drop of the hand-edited park. The wall now
  // crosses the run. Its open side returns a miss straight to the pump.
  const drop = c.parts.find(k => k.nm === 'Giant vert left entry drop');
  c.put({ ...drop, p: c.p(69), grp: c.group, color: P.tile, sweptLanding: true });
  c.pool('Giant vert · over the crest', 116, 70, 0, 38, 8, 18, 0, 8, P.orange, { gravityTrack: true });
  c.pad('Return pump · back up after a miss', 118.3, 18, 62, { len: 4.5, cycle: 0.15, y: 70 });
  c.slab('Return pump · flat runout', 120.7, 124.2, 18, 70.14, P.tile, { d: 0.2, edgeGrinding: false });
  c.pipeEnds('Giant vert end guard', 68, 171, 17.5, 64, 92);
  const base = new Body('Concrete flood chamber');
  for (const e of [-1, 1]) {
    const { box } = frame(c, 120, 0, 70);
    box(base, e * 10, -8, 0, 2, 22, 112, P.deep);
    box(base, e * 10, 3.5, 0, 2.4, 0.85, 112, P.foam);
    for (const s of [86, 106, 134, 154]) {
      const { box } = frame(c, s, 0, 70);
      box(base, e * 12, 8, 0, 2, 62, 2, P.rust);
      box(base, e * 12, 36, 0, 4, 1, 4, P.gold);
    }
    const path = range(69, 116, 1.5).map(s => [s, e * 8.45]);
    c.paint('Drop outside stripe', path, 0.56, P.porcelain, { lift: 0.13 });
    const curve = h => 124 + Math.sqrt(38 * 38 - (38 - h) ** 2);
    for (const h of [10, 18, 25, 30, 37.65]) {
      const { box } = frame(c, curve(h), 0, 70 + h);
      box(base, e * 8.41, 0, 0.1, 1.1, 1.05, 0.5, h > 24 ? P.red : P.porcelain);
    }
  }
  dress(c, base);
  sign(c, 'GIANT VERT', 159, -18, 106, { width: 14, feet: 67, angle: 12 });
  stilts(c, -8, 66, 14, 51, { step: 14 });
  c.trail('Into the plunge', 69, 108, 0, { ds: 7, lift: 1.35 });
  c.trail('Keep pumping', 122, 160, 0, { base: s => 108 - Math.sqrt(38 ** 2 - Math.max(s - 124, 0) ** 2), ds: 5 });
  // The upper chevrons sit slightly behind the lip. Read their climb
  // against the sky without hiding the board on the way back down.
  const lip = new Body('Photo finish height gauge');
  for (const e of [-1, 1]) {
    const { box } = frame(c, 163, 0, 108);
    const post = e === 1 ? 9.7 : -13.7;
    box(lip, post, 9, 0, 0.7, 25, 0.9, P.deep);
    for (let i = 0; i <= 10; i++)
      box(lip, post - e * 0.42, 2 * i, 0, i % 5 === 0 ? 2 : 1, 0.46, 1.2, i % 5 === 0 ? P.red : P.porcelain);
    for (let i = 0; i < 3; i++)
      for (const k of [-1, 1]) box(lip, e * 5 + k * 0.61, 1.65 + i * 1.5, 0, 1.74, 0.59, 0.38, P.red, { roll: -k * 32 });
  }
  dress(c, lip);
  c.fruit(
    [2, 4.4, 7, 10, 12.2, 13.9].map((h, i) => c.p(162 + Math.max(0, i - 1) * 0.57, 0, h, 108)),
    'Tap Jump over the red lip'
  );
  c.stack('Top of the gauge · charge the drop', 164.6, 0, 2, { y: 122.3, top: 'life' });
  c.slab('Photo booth runout', 170, 183, 18, 108, P.foam);
  hinge(c, 'The photo bridge falls into place', 183, 196, 18, 108, 154, { fold: 71, time: 1.05 });
  c.slab('Lifeguard bridge', 196, 214, 18, 108, P.foam);
  c.guard('Bridge balustrade', 170, 214, 17);
  c.stripe(180.5, 17, P.gold);
  c.trail('Follow the falling bridge', 172, 201);
  c.check(205, 'Lazy river intake');
  c.view('From the side of the high dive', 116, 189, {
    heading: 42,
    pitch: 22,
    lift: 2.5,
    anchor: 101,
    height: 104,
    distance: 17.9,
    lead: 0.1,
    fov: 58,
    feather: 16,
  });
}

// The owner’s original pair of palms and their planters, relocated to
// the wings of the admission deck with their full leaf geometry.
function planters(c) {
  const trunk = 'Palm trunk rooted in concrete planter';
  const feet = c.parts.filter(k => k.nm === trunk);
  if (feet.length !== 2) throw Error('Both planters belong at the turnstiles');
  for (let i = 0; i < 2; i++) {
    const home = feet[i].p;
    const dest = c.p(13, (i === 0 ? -1 : 1) * 17.4, 0, 129.9);
    for (const k of c.parts) {
      if (![trunk, 'Palm frond', 'Palm planter footing'].includes(k.nm) || Math.abs(k.p[0] - home[0]) > 3) continue;
      const color = k.nm === trunk ? P.rust : k.nm === 'Palm frond' ? (i ? '#8e9958' : '#50867e') : P.deep;
      c.put({ ...k, p: k.p.map((x, j) => n2(dest[j] + x - home[j])), color, grp: c.group, scenerySolid: false });
    }
  }
}

function shutters(c) {
  const supports = new Body('Admission gantry');
  const f = frame(c, 42);
  for (const e of [-1, 1]) {
    f.box(supports, 14 * e, -1.5, 0, 10, 3, 11, P.metal);
    f.box(supports, 9.11 * e, 4, 0, 1, 10, 2, P.rust);
    f.box(supports, 18.6 * e, 4, 0, 1, 10, 2, P.deep);
    f.box(supports, 9.11 * e, 8, 0, 2, 1.2, 2.3, P.gold);
    const panel = new Body('Admission · the shutters scrape open');
    const u = 13.91 * e;
    f.box(panel, u, 3.4, 0, 8.56, 6.84, 0.47, P.deep);
    for (let i = 0; i < 7; i++) f.box(panel, u, 0.57 + i * 0.91, -0.23, 8.37, 0.82, 0.2, P.blue);
    for (const k of [-1, 1]) f.box(panel, u + k * 3.93, 3.5, -0.55, 0.42, 7.1, 0.36, P.porcelain);
    for (const k of [-1, 1]) f.box(panel, u, 3.5, -0.86 - k * 0.08, 0.86, 9, 0.14, P.orange, { roll: k * 55 });
    c.put(
      panel.emit({
        solid: true,
        cue: { ...c.cue(17), from: { move: [-9.6 * e, 0, 0] }, seconds: e === 1 ? 0.84 : 0.64, dust: 1 },
      })
    );
    for (let j = 0; j <= 6; j++) {
      const h = j === 4 ? 3.3 : 4.8;
      frame(c, 54 + 2 * j, 11.9 * e).box(supports, 0, 0.25, 0, 0.27, h, 1.92, P.blue, { roll: j === 4 ? e * 32 : 0 });
    }
  }
  f.box(supports, 0, 9, 0, 39, 0.9, 1.2, P.deep);
  f.box(supports, 0, 9.58, 0, 39, 0.35, 1.26, P.rust);
  dress(c, supports);
}

// The moving bridges and the red launch marks share a white and orange
// edge. Repeat it on the old measuring board and the face of the drop.
function trim(c) {
  const b = new Body('Admission deck · faded tile and expansion joints');
  for (const e of [-1, 1]) {
    const { box } = frame(c, 27.5, 0, 130);
    box(b, e * 8.84, 1.51, 0, 0.84, 0.14, 83, P.porcelain);
    for (let i = 0; i < 14; i++) {
      const s = 6 * i - 39;
      box(b, e * 8.43, 0.65, s, 0.24, 1.43, 0.65, P.blue);
      box(b, e * 8.42, 1.32, s, 0.27, 0.21, 0.75, P.gold);
      box(b, e * 6.1, 0.027, s, 4.7, 0.044, 0.11, '#ab906f');
    }
    for (let i = 0; i < 5; i++) box(b, e * 6, 0.048, 20 + i * 0.38, 3.1, 0.042, 0.21, P.metal);
    box(b, e * 14.75, 0, 28, 10.6, 2, 25, P.deep);
    for (const d of [-10, 7.5]) box(b, e * 14.75, -39, d + 28, 3, 77, 3, P.metal);
    for (let row = 0; row < 5; row++) {
      box(b, e * 14.83, 1.12, 19 + row * 3.8, 9.2, 0.08, 0.92, P.concrete);
    }
  }
  dress(c, b);
}

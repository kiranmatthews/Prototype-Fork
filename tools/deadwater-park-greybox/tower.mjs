import { Body, Plan, n2, rad, range } from '../ripcord-river-greybox/kit.mjs';
import { dropSurface } from './track.mjs';
import { Park, P } from './course.mjs';
import { dress, frame, gatehouse, hinge, sign, stilts } from './structures.mjs';

function admission(c) {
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
  c.pad('Slide start', 62, 17, 36, { cycle: 0.2 });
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
  const drop = c.parts.find(k => k.nm === 'Giant vert left entry drop');
  c.put({ ...dropSurface(drop), p: c.p(69), grp: c.group, color: P.tile });
  runout(c);
  c.trackView('Diving board tracking', 45.5, 162.5, { anchor: 102, width: 39, height: 137, feather: 15 });
  c.put({
    t: 'vertramp',
    nm: 'Giant shared vert wall — left entry, right exit',
    p: [0, 70, 100],
    yaw: 90,
    len: 88,
    rise: 32,
    w: 0,
    vkind: 'quarter',
    arc: 90,
    arcSteps: 48,
    deck: 0,
    gravityTrack: true,
    skateCamera: true,
    vert: true,
    rails: false,
    edgeGrinding: false,
    tex: 'solid',
    color: P.orange,
  });
  c.pipeEnds('Drop guards', 68, 110, 17.5, 64, 92);
  for (const e of [-1, 1]) {
    c.put({
      t: 'wallpath',
      p: [44.7 * e, 64, 108],
      pts: [
        [0, 0],
        [0, -44],
      ],
      w: 1.2,
      rise: 102,
      containment: true,
      invisible: true,
      nm: 'Vert end guard',
    });
    const path = range(69, 116, 1).map(s => [s, e * 8.45]);
    c.paint('Drop outside stripe', path, 0.56, P.porcelain, { lift: 0.13 });
  }
  c.trail('Into the plunge', 69, 108, 0, { ds: 7, lift: 1.35 });
  c.fruit(
    [10, 20, 30, 40, 50, 60, 70, 80].map(d => {
      const a = (d * Math.PI) / 180;
      return [-18 + 2.69 * a, 102 - 30.8 * Math.cos(a), 100 - 30.8 * Math.sin(a)];
    }),
    'Left wall takeoff'
  );
  const back = new Body('High water mark');
  back.box([0, 63, 86], [88, 13.6, 43], 0, P.deep);
  for (const e of [-1, 1]) {
    const x = e * 43.45;
    back.box([x, 83, 66], [1.1, 74, 1.6], 0, P.deep);
    for (let i = 0; i < 13; i++)
      back.box(
        [x - e * 0.58, 88 + 2.5 * i, 66.5],
        [i % 4 === 0 ? 3 : 1.8, 0.55, 1.4],
        0,
        i % 4 === 0 ? P.red : P.porcelain
      );
    for (const depth of [74, 87, 100]) back.box([x, 53, depth], [1, 32, 1], 0, P.rust);
  }
  for (const x of [-7, -1, 5, 11])
    for (const e of [-1, 1]) back.box([x, 106.3 + e * 1.22, 65.8], [4.6, 1.12, 0.75], 0, P.gold, { roll: -e * 34 });
  dress(c, back);
  sign(c, 'GIANT VERT', 162, -11, 106, { width: 16, feet: 67 });
  stilts(c, -8, 66, 14, -10, { step: 14 });
}

// Cover the full area that can still steer back up the drop, including
// landings aimed straight at the divider. The pad points a little right
// so each retry moves the board closer to the exit.
const split = 1.5;
function runout(c) {
  const width = 44 + split,
    p = [-44 + width / 2, 70, 104],
    yaw = -8,
    angle = rad(yaw),
    w = width - 0.35,
    d = 1.5;
  // Enough for an uncharged crest. A harder shove here can make an
  // early pop on the lower curve count as a heavy landing.
  c.put({ t: 'speedpad', nm: 'Giant vert left runout', p, s: [w, 0.18, d], yaw, speed: 67.25, cycle: 0.1, boards: true });
  const points = [
    [-1, 1],
    [1, 1],
    [1, -1],
    [-1, -1],
  ];
  const vertices = [],
    indices = [];
  for (const [a, b] of points) {
    const x = (a * w) / 2,
      z = (b * d) / 2;
    vertices.push(
      (a * width) / 2,
      0,
      b * 4,
      x * Math.cos(angle) + z * Math.sin(angle),
      0,
      z * Math.cos(angle) - x * Math.sin(angle)
    );
  }
  for (let i = 0; i < 8; i += 2) {
    const next = (i + 2) % 8;
    indices.push(i, next, i + 1, next, next + 1, i + 1);
  }
  c.put({
    t: 'mesh',
    nm: 'Flush apron',
    p,
    vertices,
    indices,
    tex: 'solid',
    color: P.tile,
    doubleSided: true,
    edgeGrinding: false,
    gravityTrack: true,
  });
}

// Work in the original wall's coordinates. Turn back on the right-hand
// chute and align its final tangent with the existing photo bridge.
export function tower(c) {
  const entry = new Park(c.parts);
  admission(entry);
  const track = new Plan({ x: 17.5, z: 100, heading: 180 });
  track.go(25).go(118, -180).go(47).go(53, -66).go(26).go(53, 66).go(24);
  const end = track.length;
  const ease = t => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t)));
  // Gather both returns before opening back out onto the bridge.
  const width = s => 53 - 33 * ease((s - 8) / 61) - 10 * ease((s - 267) / 60) + 8 * ease((s - 327) / 19);
  const chute = new Park(c.parts, track, s => 70 - 10 * ease((s - 24) / 274));
  chute.group = entry.group;
  chute.ground('Giant vert right exit chute', 0, 8, {
    edge: () => [-26.5, 17.5 - split],
    y: () => 70,
    depth: 3.2,
    color: P.tile,
    sideColor: P.blue,
    caps: false,
    rims: [0, 0],
    extra: { skateCamera: true },
  });
  chute.road('Giant vert right exit chute', 8, end, width, P.tile, { skateCamera: true, ds: 1.5 });
  // Leave the whole apron open across the join. The divider starts
  // where the drop and the chute have separated, clear of the landing.
  chute.guard('Chute coping', 0, end, s => width(s) - 1, { ds: 1.5, ends: [-1] });
  chute.guard('Chute coping', 17, end, s => width(s) - 1, { ds: 1.5, ends: [1] });
  for (const e of [-1, 1]) {
    const path = range(e === 1 ? 17 : 1, end - 1, 1.5).map(s => [s, e * (width(s) / 2 - 1.25)]);
    chute.paint('Return stripe', path, 0.39, P.porcelain, { lift: 0.07 });
  }
  chute.trail('Down the return chute', 3, end - 4, 0, { ds: 7 });
  for (const s of [18, 24, 30, 54, 81, 106, 134, 185, 214, 246, 281, 315]) chute.arrow(s);
  stilts(chute, 12, end - 2, 16, -10, { step: 18 });
  const [x, , z] = chute.p(end);
  const delta = [-18 - x, 48, 54 - z];
  const move = p => p.map((v, i) => (i < 3 ? n2(v + delta[i]) : v));
  c.openingSpawn = move(entry.p(0, 0, 0.14));
  c.openingOffset = delta;
  // Up on approach should aim into the wall, not chase the return lane.
  // The small right bias carries air across the face even without steering.
  const lane = [
    ...range(-12, 69, 4).map(s => entry.p(s)),
    ...range(69, 116, 4)
      .slice(1)
      .map(s => entry.p(s)),
    [-18, 70, 100],
  ];
  for (let i = 1; i <= 18; i++) {
    const a = (i * Math.PI) / 36;
    lane.push([-18 + 32 * 0.084 * a, 102 - 32 * Math.cos(a), 100 - 32 * Math.sin(a)]);
  }
  lane.push([-13.7, 115, 67.9], [19, 115, 68], [24, 102, 68], [24, 74, 86]);
  for (const s of range(0, end, 3.5).slice(0, -1)) lane.push(chute.p(s));
  c.openingLane = lane.map(move);
  c.group = entry.group;
  c.groups.push(...entry.groups);
  for (const part of [entry, chute]) {
    part.finish();
    for (const k of [...part.out, ...part.shots]) {
      k.p = move(k.p);
      if (k.cue?.zone) k.cue.zone = move(k.cue.zone);
      if (k.cameraPosition) k.cameraPosition = move(k.cameraPosition);
      if (k.cameraTarget) k.cameraTarget = move(k.cameraTarget);
    }
    c.put(part.out);
    c.shots.push(...part.shots);
  }
  c.stack('Photo finish', 178, 0, 2, { top: 'life' });
  // Match the chase camera as the wheels leave the chute. Ease back to
  // the longer follow distance while the hinged bridge unfolds.
  c.trackView('Across the photo bridge', 150, 202, { anchor: 108, width: 48, height: 38, feather: 15 });
  c.slab('Photo booth runout', 170, 183, 18, 108, P.foam);
  hinge(c, 'The photo bridge falls into place', 183, 196, 18, 108, 154, { fold: 71, time: 0.7 });
  c.slab('Lifeguard bridge', 196, 214, 18, 108, P.foam);
  c.guard('Bridge balustrade', 170, 214, 17);
  c.stripe(180.5, 17, P.gold);
  c.trail('Follow the falling bridge', 172, 201);
  c.check(205, 'Lazy river intake');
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

// Ceramic coping and expansion joints along the admission deck.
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

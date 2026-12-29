import { Body, n2, range } from '../ripcord-river-greybox/kit.mjs';
import { diveProfile, dropSurface, quarterWall } from './track.mjs';
import { runout, troughFloor } from './raceway.mjs';
import { elevation, plan, raceway } from './path.mjs';
import { Park, P } from './course.mjs';
import { dress, frame, gatehouse, hinge, sign } from './structures.mjs';

function admission(c) {
  c.scene('Last summer · the turnstiles');
  c.slab('Giant vert admission deck', -14, 69, 18, 130, P.concrete, { d: 2.5 });
  c.guard('Ticket queue parapet', -14, 69, 17, { h: 1.45 });
  // Keep the rear parapet below the lens when backing up to the watch.
  c.thing('wall', 'Closed to the public', -12, 0, 129, {
    s: [18, 1.86, 1], collisionHeight: 5, tex: 'solid', color: P.deep,
  });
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
  // Supply the launch at the top. A returning rider never meets an
  // arrow pointing back up the wall.
  c.thing('speedpad', 'Slide start', 62, 0, 130.05, { s: [17, 0.12, 4], speed: 62, cycle: 0.24 });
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
  // The entry flume pivots up once the board reaches the wall. Its
  // running surface, painted edge and side cheeks all leave together.
  const cue = {
    ...c.cue(140, { w: 94, d: 35, y: 102, h: 114 }),
    to: { turn: 18, axis: [1, 0, 0], pivot: c.p(69) },
    seconds: 0.95,
    ease: 'slide',
    dust: 0,
  };
  c.put({ ...dropSurface(drop), p: c.p(69), grp: c.group, color: P.tile, cue });
  c.trackView('Diving board tracking', 45.5, 137, { anchor: 116, width: 39, height: 92, feather: 9 });
  c.trackView('Under the lip', 98, 137, { anchor: 69, width: 32, height: 39, feather: 6 });
  // Paint both halves of one quarter circle in orange. Save vertical
  // hang for the steep half. An early ollie can then ride up to the
  // lip instead of falling straight back onto the shallow transition.
  for (const vert of [false, true]) {
    c.put({
      t: 'mesh',
      nm: vert ? 'Giant shared vert wall · full-width return' : 'Foot of the vert',
      p: [-18, 70, 100],
      ...quarterWall(44, 32, vert ? 45 : 0, vert ? 90 : 45),
      gravityTrack: true,
      skateCamera: true,
      vert,
      edgeGrinding: false,
      tex: 'solid',
      color: P.orange,
    });
  }
  c.pipeEnds('Drop guards', 68, 102, 17.5, 81, 75);
  for (const e of [-1, 1]) {
    c.put({
      t: 'wallpath',
      p: [-18 + 44.7 * e, 64, 100],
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
    c.wall('Hinged slide rim', 69, 116, {
      side: e, u: e * 8.72, h: 0.87, thick: 0.64, ds: 0.5, color: P.deep,
      y: s => c.y(s), base: s => c.y(s) - 0.8, inner: true, extra: { cue, edgeGrinding: true },
    });
    const path = range(69, 116, 0.5).map(s => [s, e * 8.25]);
    c.paint('Drop outside stripe', path, 0.56, P.porcelain, { lift: 0.13, extra: { cue } });
  }
  c.trail('Into the plunge', 69, 108, 0, { ds: 7, lift: 1.35 });
  c.fruit(
    [10, 20, 30, 40, 50, 60, 70, 80].map(d => {
      const a = (d * Math.PI) / 180;
      return [-18, 102 - 30.8 * Math.cos(a), 100 - 30.8 * Math.sin(a)];
    }),
    'Over the lip'
  );
  const back = new Body('High water mark');
  back.box([-18, 63, 86], [88, 13.6, 43], 0, P.deep);
  for (const e of [-1, 1]) {
    const x = -18 + e * 43.45;
    back.box([x, 55, 66], [1.1, 130, 1.6], 0, P.deep);
    for (let i = 0; i < 13; i++)
      back.box(
        [x - e * 0.58, 88 + 2.5 * i, 66.5],
        [i % 4 === 0 ? 3 : 1.8, 0.55, 1.4],
        0,
        i % 4 === 0 ? P.red : P.porcelain
      );
    for (const depth of [74, 87, 100]) back.box([x, 27, depth], [1, 74, 1], 0, P.rust);
  }
  dress(c, back);
  sign(c, 'GIANT VERT', 162, 23, 106, { width: 16, feet: 67 });
}

// The tower and the lower road share a footprint. The end of the
// raceway meets the existing photo bridge on its original tangent.
export function tower(c) {
  const entry = new Park(c.parts, plan, s => (s >= 69 && s <= 116 ? 130 + diveProfile(s - 69).y : elevation(s)));
  admission(entry);
  const chute = new Park(c.parts, raceway, troughFloor);
  chute.group = entry.group;
  const end = raceway.length;
  runout(chute);
  c.wiring.push(...chute.wiring);
  const [x, , z] = chute.p(end);
  const delta = [-18 - x, 48, 54 - z];
  const move = p => p.map((v, i) => (i < 3 ? n2(v + delta[i]) : v));
  c.openingSpawn = move(entry.p(0, 0, 0.14));
  c.openingOffset = delta;
  // Keep the two legs within one cursor step where the track doubles
  // back. The wall camera takes us above this turn. At the bottom the
  // course camera is already looking out, under the lifted slide.
  const lane = [...range(-12, 69, 4), ...range(69, 116, 4).slice(1)].map(s => entry.p(s));
  lane.push([-18, 70, 100], [-18, 72, 92], [-18, 72, 87], [-18, 64, 91], [-18, 66, 101]);
  for (const s of range(12, end, 3.5).slice(0, -1)) lane.push(chute.p(s));
  c.openingLane = lane.map(move);
  c.group = entry.group;
  c.groups.push(...entry.groups);
  for (const part of [entry, chute]) {
    part.finish();
    for (const k of [...part.out, ...part.shots]) {
      k.p = move(k.p);
      if (k.cue?.zone) {
        // Several pieces can share the same hinge in authoring space.
        const { zone, to } = k.cue;
        k.cue = { ...k.cue, zone: move(zone) };
        if (to?.pivot) k.cue.to = { ...to, pivot: move(to.pivot) };
      }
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
    for (let row = 0; row < 5; row++) {
      box(b, e * 14.83, 1.12, 19 + row * 3.8, 9.2, 0.08, 0.92, P.concrete);
    }
  }
  dress(c, b);
}

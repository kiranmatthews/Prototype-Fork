// All the framing here is built from the same few flat-colour beams and
// blocks. Nothing in a background layer can catch a rider or a grind.
import { c, scene, draw, colours as C, WINCH, CUT, WELL, SPAN } from './survey.mjs';
import { range, shade, hash, rad } from '../ripcord-river-greybox/kit.mjs';

const sides = [-1, 1];
const zone = (s, h = 4) => [...c.p(s, 0, h), 22, 24, 3, c.yaw(s)];
const block = (b, s, u, y, w, h, d, color, roll = 0) =>
  b.box(c.p(s, u, y), [w, h, d], c.yaw(s), color, { roll });

// A stepped sun appears on the rock plug, in the hoist and at the exit.
// Lay it in a plane across the track here. In a gallery it faces the lens.
export function sun(body, centre, radius, yaw = 0, lit = false) {
  const [x,y,z] = centre, a = rad(yaw);
  function bar(u, v, w, h, offset, color, turn = 0) {
    body.box([x + radius * (Math.cos(a) * u + Math.sin(a) * offset), y + v * radius,
      z + radius * (Math.cos(a) * offset - Math.sin(a) * u)],
      [radius * w, radius * h, radius * .09], yaw, color, { roll: turn });
  }
  const face = lit ? C.gold : C.sleeper;
  for (let i = 0; i < 16; i++) {
    const angle = i * 22.5, dx = Math.cos(rad(angle)), dy = Math.sin(rad(angle));
    bar(dx * .7, dy * .7, .115, .282, 0, i % 2 ? C.sand : face, angle);
    if (i % 2 === 0) bar(dx * .91, dy * .91, .24, .104, .012, face, angle);
  }
  bar(0, 0, .84, .84, .01, C.ink, 45);
  bar(0, 0, .69, .69, .064, face, 45);
  bar(0, 0, .47, .47, .114, C.jade, 45);
  bar(0, 0, .25, .25, .171, lit ? C.light : C.gold, 45);
}

function sleepers(a, b) {
  // Paint the two inset tracks flush. Only raised gold bars take a grind.
  for (let s = a; s < b; s += 36) {
    const stop = Math.min(s + 36, b);
    scene(s);
    for (const side of sides) {
      const edge = distance => range(s, stop, 1.85).map(k => [k, side * distance]);
      const y = (x, u) => c.y(x, u, x === b);
      c.paint('Iron track', edge(2.33), .31, C.iron, { y, lift: .047 });
      c.paint('Polished line', edge(2.33), .089, C.sand, { y, lift: .059 });
      c.paint('Curb stripe', edge(7.76), .27, C.limestone, { y });
    }
    const ties = range(s, stop, 2.35).slice(0,-1).map(k => {
      const w = 3.13 + .2 * hash('wood',k);
      return [[k+.1,-w],[k+.1,w],[k+.57,w],[k+.57,-w]];
    });
    c.decal('Sleepers', ties, C.wood, { lift: .025 });
  }
}
function viaduct(a, b, waterY, pitch = 18) {
  const cross = range(a, b, pitch);
  for (const [i, s] of cross.entries()) {
    scene(s);
    const base = c.y(s) - waterY, height = base - 2.7;
    draw('Trestle ' + i, body => {
      for (const k of sides) {
        const u = k * 5.65;
        block(body, s, u, -height / 2 - 2.7, 1.8, height + 1, 2.1, C.wood);
        block(body, s, u, -base + 1.6, 4, 6.4, 4, C.stone);
        block(body, s, u, -5.7, 1.98, 1.2, 2.25, C.iron);
        block(body, s, u * .52, -7.4, .76, 11.8, 1.2, C.sleeper, k * 39);
      }
      block(body, s, 0, -2.8, 19, 1.2, 2.35, C.sleeper);
      block(body, s, 0, -13, 15, .65, 1.8, C.wood);
    });
  }
  draw('Deep water beneath the railway', body => {
    for (const s of cross) {
      body.box(c.p(s, 0, 0, waterY - 2), [110, 4, pitch * 2.8], c.yaw(s), C.water);
    }
  }, { castShadow: false });
}
// Broken strata leave a slot of sky beside the road. Let the cliffs at the
// edge of a gallery stand only on its far bank, behind the climbing plane.
function gorge(a, b, end, tone) {
  for (const s of range(a, b, 32)) {
    scene(s);
    for (const side of sides) {
      if (side === 1 && (s < a + 33 || s > b - 38)) continue;
      // Sightlines across the bend to the steps on the far bank.
      const opening = side > 0 ? Math.abs(s-217)<44 || Math.abs(s-1290)<39 : Math.abs(s-1118)<39;
      draw('Faulted basalt', body => {
        for (let r = 0; r < 3; r++) {
          const u = side * (30 + 17 * r + hash('wall', s, side, r) * 11);
          const h = opening && r < 2 ? 16 + hash('sky', s, r)*8 : 24 + 16 * r + hash('sky', s, r) * 33;
          const color = shade(tone, .2 * hash('gorge',s,side,r) - .15);
          const bottom = end - 5;
          body.box(c.p(s, u, 0, bottom + h * .5), [22, h, 43], c.yaw(s) + hash(s, r) * 24, color, { taper: .86 });
          body.box(c.p(s, u, 0, bottom + h), [19, 2.4, 33], c.yaw(s), shade(C.jade, -.36), { taper: .9 });
        }
      });
    }
  }
}
function tunnel(a, b, h) {
  scene(a);
  const ribs = range(a,b,8);
  for (const [i,s] of ribs.entries()) {
    const roof = C.iron;
    if (i < ribs.length - 1) {
      const d = ribs[i+1] - s;
      draw('Octagonal bore', body => {
        const m = s + d / 2;
        for (const side of sides) {
          block(body, m, 9.55 * side, 3, 2.2, 11, d + 1, C.stone);
          block(body, m, 7.5 * side, h - 2.15, 2.5, 9, d + 1, roof, side * 44);
          block(body, m, 8.4 * side, 2.3, .25, .25, d + 1, C.gold);
        }
        if (i % 3) block(body, m, 0, h + .42, 15, 1.4, d + 1, roof);
      });
    }
    draw('Splintering roof rib', body => {
      for (const side of sides) {
        block(body, s, side * 8.34, h * .36, 1.11, h * .76, 1.65, C.wood);
        block(body, s, side * 6.42, h - 3.1, 1.32, 7.5, 1.3, C.sleeper, side * 43);
        block(body, s, side * 8, 5.17, .97, 1.26, 1.89, C.gold);
        block(body, s, side * 7.84, 5.17, 1.12, .76, 1.98, C.light);
      }
      block(body, s, 0, h - .85, 13, 1.19, 1.44, C.wood);
      block(body, s, 0, h - .85, 1.22, 1.38, 1.62, C.gold);
    }, { cue: { by: 'boulder', zone: zone(s), burst: 7.8, dust: 2.1, quake: .17 } });
  }
}

function plug() {
  scene(0);
  draw('The buried sun · stone plug', b => {
    for (let row = 0; row < 6; row++) for (let i = 0; i < 6; i++) {
      block(b, 37.5, (i - 2.5) * 3, 1 + row * 2, 2.98, 1.98, 1.05, shade(C.ink,.12*hash(row,i)));
    }
    sun(b, c.p(38.52, 0, 4.1), 4.3, 180, true);
  }, { cue: { by: 'boulder', zone: zone(36), burst: 19, dust: 6, quake: .8 } });
  tunnel(40, 106, 12.8);
}

function arch(s, name, entry) {
  scene(s);
  // Clear the moving lens as it travels under the lintel.
  const half = entry ? 5.8 : 8.6, top = entry ? 10.4 : 16;
  // A low aperture for a refuge. An open-topped frame where the boulder
  // breaks through behind the player. Keep the front of a side view clear.
  draw(name, b => {
    for (const sign of sides) {
      const u = sign * (half + 2.25);
      block(b, s, u, top/2 - 7, 4.5, top + 15, 3, C.stone);
      block(b, s, u, top - .35, 5.3, 1, 3.8, C.sand);
      block(b, s, u, 1.7, 4.86, 3.2, 3.42, C.ink);
      block(b, s, u, 3.44, 4.92, .4, 3.54, C.gold);
      for (const d of [-1,1]) block(b, s + d * 1.57, u, top/2 + 1.47, 1, top - 4.3, .24, C.jade);
    }
    block(b, s, 0, top + 1.9, 2 * half + 11, 4, 3.5, C.ink);
    block(b, s, 0, top + 4.1, 2 * half + 13, .66, 4.1, C.sand);
    block(b, s, 0, top + 3.46, 2 * half + 12, .55, 3.86, C.jade);
    for (const d of [-1,1]) sun(b, c.p(s + d * 2.03, 0, top + 2), 2.55, c.yaw(s) + (d > 0 ? 180 : 0), true);
  });
  if (entry) {
    // The jambs close after the rider. They take the blow on the other side.
    for (const side of sides) draw('Stone iris', b => {
      block(b, s + .2, side * 8.9, top/2, 6.6, top, 1.7, C.stone);
      block(b, s + 1.1, side * 6.1, top/2, .8, top, .22, C.gold);
    }, { cue: { by: 'runner', zone: zone(s + 7), seconds: .51, ease: 'slide', quake: .32, dust: 3,
      to: { move: [0,0,-5.65 * side] } } });
  }
}

function spillway() {
  scene(CUT);
  const sluice = CUT + 8;
  arch(sluice, 'Sluice house', false);
  // The sluice slams down first, then the next ball bursts through it.
  draw('Sluice shutters', b => {
    for (let j = -4; j <= 4; j++) {
      block(b, sluice, j * 1.83, 6.8, 1.8, 14, 1, C.wood);
      for (const h of [2, 10.8]) block(b, sluice + .58, j * 1.83, h, 1.83, 1.1, .23, C.iron);
    }
    sun(b, c.p(sluice + .95,0,6), 4.2, 90, true);
  }, { cue: { by: 'runner', zone: zone(sluice + 5), from: { move: [0,19,0] },
    seconds: .82, burst: 15, dust: 5, quake: .45 } });
}

export function bore() {
  const ties = [[37,74],[74,173],[173,256],[256,WINCH],[WINCH+153,603],[603,750],[753.5,WELL],
    [WELL+186,1140],[1140,1278],[1278,1340]];
  for (const [a,b] of ties) sleepers(a,b);
  plug();
  viaduct(103, 333, -1);
  gorge(93, 321, -3, C.cliff);
  arch(106, 'Mouth of the mine', false);
  arch(WINCH, 'Winch doors', true);
  spillway();
  viaduct(526, 831, 15);
  gorge(530, 830, 13, '#2f5a67');
  arch(WELL, 'The well doors', true);
  viaduct(SPAN + 7, 1338, 2);
  gorge(1094, 1328, 1, '#675652');
}

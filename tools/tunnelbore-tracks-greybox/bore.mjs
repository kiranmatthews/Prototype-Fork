// All the framing here is built from the same few flat-colour beams and
// blocks. Nothing in a background layer can catch a rider or a grind.
import { c, scene, draw, colours as C } from './survey.mjs';
import { WINCH_DOOR, WINCH, CUT, WELL_DOOR, WELL, SPAN, TRUSS, BRINK, LAND, BANK, BEND, bends, runs } from './route.mjs';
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
function viaduct(a, b, waterY, pitch = 18, flood = true) {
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
  if (flood) draw('Deep water beneath the railway', body => {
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
      const opening = side > 0 ? Math.abs(s-217)<44 || Math.abs(s-1894)<39 : Math.abs(s-1651)<39;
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
  // The first shot sees a banded stone in a short blind bore, through
  // the slots in the seal. The stone rolls from rest into the masonry.
  draw('Head of the bore', b => {
    block(b, 19.5, 0, 6, 19, 18, 1.8, C.ink);
    block(b, 29, 0, 15.3, 21, 2.7, 20, C.stone);
    for (const side of sides) {
      block(b, 29, side * 9.3, 7, 2.4, 15, 20, C.stone);
      block(b, 29, side * 7.7, 3, 1.4, 7, 19, C.iron);
    }
  }, { solid: true });
  draw('The buried sun · stone plug', b => {
    for (let row = 0; row < 7; row++) for (let i = 0; i < 6; i++) {
      const slot = row > 0 && row < 6 && (i === 1 || i === 4);
      if (!slot) block(b, 37.5, (i - 2.5) * 3, 1 + row * 2, 2.98, 1.98, 1.05, shade(C.ink,.12*hash(row,i)));
    }
    for (const side of sides) block(b, 37.5, side * 4.5, 7, .5, 10, 1.12, C.sleeper);
    sun(b, c.p(38.52, 0, 4.1), 4.3, 90, true);
  }, { solid: true, cue: { by: 'boulder', zone: zone(38.5), burst: 19, dust: 6, quake: .8 } });
  tunnel(40, 106, 15.6);
  // The exposed end of the bore is cut into a daylight face above the
  // first trestle. Keep the mouth clear of the roof timbers and the lens.
  scene(0);
  draw('Rock around the portal', b => {
    b.box(c.p(60,0,0,19), [37,58,87], -90, C.cliff);
    for (const side of sides) {
      for (const [u,d,top] of [[16,102,73],[27,96,79],[38,87,69],[49,72,62]]) {
        const y = top + (side > 0 ? 4 : 0);
        b.box(c.p(d-38,u*side,0,y/2-5), [12,y+10,76], -90, u%2 ? C.stone : C.cliff);
        b.box(c.p(d-38,u*side,0,y), [12.3,1.3,76.4], -90, shade(C.jade,-.38));
      }
    }
  });
}

function arch(s, name, entry) {
  scene(s);
  // Clear the moving lens as it travels under the lintel.
  const half = entry ? 5.8 : 8.6, top = entry ? 11.8 : 16;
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
    // The engine parks the stone with its nose 75 cm short of this
    // threshold. The back of each closed door meets that exact plane.
    for (const side of sides) draw('Stone iris', b => {
      block(b, s + .1, side * 3.25, top/2, 6.5, top, 1.7, C.stone);
      block(b, s + 1, side * .44, top/2, .8, top, .22, C.gold);
      for (const h of [1.3,8.9]) block(b, s + 1, side * 3.5, h, 5.1, .6, .23, C.ink);
      block(b, s + 1, side * 2.3, top/2, 2, 2, .28, C.jade, 45);
    }, { solid: true, cue: { by: 'runner', zone: zone(s + 5), seconds: .36, ease: 'slide', quake: .32, dust: 1,
      from: { move: [-5.65 * side,0,0] } } });
  }
}

// Twin trapdoors open down the side walls, outside the falling stone.
// The cue only sees a moving boulder, so nothing moves on a visit to the
// landing above the track or when waiting for a checkpoint restart.
function hopper({ from: s, drop }, name, tint) {
  scene(s);
  const h = drop + 15.5;
  // Each tower stands on the last buttress of the gallery. Recess the
  // lockwork into stepped banks, leaving a slot of sky behind the drop.
  draw(name + ' · footing', b => {
    const floor = c.y(s);
    b.box(c.p(s - 13,0,0,floor/2-3), [22,floor+1,39],-180,C.cliff);
    for (const side of sides) {
      const back = side < 0 ? 8 : 0;
      for (let j = 0; j < 4; j++) {
        const u = side * (17 + j * 10);
        const y = [6,15,11,22][j] + back;
        const x = s + 3 + 4 * j;
        const height = floor + y + 6;
        b.box(c.p(x,u,0,height/2-6),[11,height,26+5*j],-180,j%2 ? C.stone : C.cliff);
        block(b,x,u,y,11.4,1.3,26.4+5*j,j%2 ? C.ink : tint);
      }
      for (let i = 0; i < 3; i++) {
        const y = 5 + i * 8, u = side * (16 - i*2);
        block(b,s,u,y,9-i*2,8,11.2,tint);
        block(b,s,u,y+3.3,9.3-i*2,1,11.6,C.ink);
        block(b,s,u,y+3.8,9.4-i*2,.41,11.7,C.sand);
      }
    }
  });
  draw(name, b => {
    for (const side of sides) {
      const u = side * 9.7;
      block(b,s,u,h/2-6,3.4,h+12,12.6,tint);
      for (const d of [-6,6]) {
        block(b,s+d,u,h/2,4.2,h,1.1,C.ink);
        block(b,s+d,u,h-.7,4.8,2.2,1.8,C.sand);
      }
      for (const y of [3,drop-.35,drop+7.2,h-2]) {
        block(b,s,u,y,4.44,1.1,14,C.iron);
        block(b,s,u,y+.27,4.54,.29,14.2,C.gold);
      }
      block(b,s,u,drop-.48,5,1.6,3.4,C.sleeper);
    }
    block(b,s,0,h,25,2.3,14,C.ink);
    block(b,s,0,h+1.4,26,.8,14.5,C.sand);
    block(b,s,0,h+2.3,21,1.1,13.6,tint);
    sun(b,c.p(s+7.37,0,h+.6),2.4,0,true);
  });
  for (const side of sides) draw(name + ' · hinged bed', b => {
    block(b,s,side*3.86,drop-.39,7.68,.78,8,C.wood);
    for (const d of [-3.7,0,3.7]) block(b,s+d,side*3.86,drop-.91,7.68,.45,.62,C.iron);
    block(b,s,side*3.86,drop-.34,7.68,.44,8.17,C.gold);
  }, { cue: { by: 'boulder', zone: [...c.p(s,0,drop+6.6),2,2,2], seconds: .28, ease: 'launch',
    to: { turn: -90*side, axis: [0,0,1], pivot: c.p(s,side*7.7,drop-.39) } } });
}

function spillway() {
  scene(CUT);
  const sluice = CUT + 71;
  arch(sluice, 'Sluice house', false);
  // The sluice slams down first, then the next ball bursts through it.
  draw('Sluice shutters', b => {
    for (let j = -4; j <= 4; j++) {
      block(b, sluice, j * 1.83, 6.8, 1.8, 14, 1, C.wood);
      for (const h of [2, 10.8]) block(b, sluice + .58, j * 1.83, h, 1.83, 1.1, .23, C.iron);
    }
    sun(b, c.p(sluice + .95,0,6), 4.2, c.yaw(sluice) + 180, true);
  }, { cue: { by: 'runner', zone: zone(sluice + 5), from: { move: [0,19,0] },
    seconds: .82, burst: 15, dust: 5, quake: .45 } });
}

export function bore() {
  for (const { at, entering } of bends) {
    // Carry the pair of inset tracks cleanly around the piers, with the
    // exposed trestles underneath the outside of each curve.
    scene(at);
    const stop = at + BEND + (entering ? 9 : 0);
    for (const sign of sides) {
      const path = range(at, stop, 1).map(s => [s, sign * 2.33]);
      c.paint('Turning rail', path, .31, C.iron, { lift: .047 });
      c.paint('Rail head', path, .089, C.sand, { lift: .059 });
    }
    draw('Bend sleepers', b => {
      for (const s of range(at + 1, stop - 1, 2.4))
        block(b, s, 0, .01, 6.05, .025, .47, C.sleeper);
      if (entering) {
        block(b, stop, 0, .02, 5.75, .055, .52, C.iron);
        block(b, stop + .5, 0, .01, 5.52, .047, .32, C.gold);
      }
    });
    // The trestles stand in the same pool as the climbing decks.
    const pool = entering ? at + BEND : at < CUT ? WINCH : WELL;
    viaduct(at, at + BEND, c.y(pool) - 12.6, 14, false);
  }
  const ties = [[37,74],[74,173],[173,256],[256,WINCH_DOOR],[WINCH+153+BEND,883],[883,1110],[1113.5,WELL_DOOR],
    [WELL+186+BEND,1683],[1683,1885],[1885,TRUSS],[TRUSS+39,BRINK-30],[LAND,BANK]];
  for (const [a,b] of ties) sleepers(a,b);
  plug();
  viaduct(103, WINCH_DOOR - 7, -1);
  gorge(93, WINCH_DOOR - 19, -3, C.cliff);
  arch(106, 'Mouth of the mine', false);
  arch(WINCH_DOOR, 'Winch doors', true);
  hopper(runs[1], 'Sluice hopper', C.jade);
  spillway();
  viaduct(CUT + 6, WELL_DOOR - 7, 15);
  gorge(CUT + 10, WELL_DOOR - 8, 13, '#2f5a67');
  arch(WELL_DOOR, 'The well doors', true);
  hopper(runs[2], 'Counterweight tower', C.rust);
  viaduct(SPAN + 7, TRUSS - 2, 2);
  gorge(SPAN + 28, TRUSS - 12, 1, '#675652');
}

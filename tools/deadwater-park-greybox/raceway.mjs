// Metres from the foot of the vert, looking back under the starting deck.
import { Body, lerp, range, smooth } from '../ripcord-river-greybox/kit.mjs';
import { P } from './course.mjs';
import { raceway } from './path.mjs';
import { dress, frame, ribs, stilts } from './structures.mjs';

const ease = t => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t)));
const wave = (s, a, b) => Math.sin(Math.PI * Math.max(0, Math.min(1, (s - a) / (b - a)))) ** 2;
// Match the visible coping to the containment all the way in. A steeper
// taper would put an unseen corner across a wide return from the wall.
function half(s) {
  if (s <= 46) return 44 - 0.4 * s;
  if (s < 54) return 23.8 + 1.6 * ((54 - s) / 8) ** 2;
  if (s < 66) return 23.8 + 1.2 * ease((s - 54) / 12);
  if (s < 72) return 25 - 1.2 * ((s - 66) / 6) ** 2;
  if (s < 100) return 23.8 - 0.4 * (s - 72);
  return 10 + 2.6 * (Math.max(0, 113 - s) / 13) ** 2 + 6.5 * wave(s, 171, 231) - ease((s - 184) / 36);
}
export const troughFloor = s => 70 - 10 * ease((s - 8) / 76) + 3.4 * wave(s, 102, 184);
function pool(s, u) {
  const edge = Math.max(0, (Math.abs(u) - half(s) * 0.62) / (half(s) * 0.38));
  // Flare the pool again as the bar runs out. A high carve sheds
  // speed on the wall while the centre feeds the skittle lane.
  const shoulder = Math.max(0, (Math.abs(u) - 5) / (half(s) - 5));
  return troughFloor(s) + 9 * shoulder ** 2 * wave(s, 153, 227) + 7 * edge ** 2 * ease(s / 22) * ease((109 - s) / 56) +
    (0.22 * u + 0.021 * u ** 2) * wave(s, 80, 181);
}

// Paint across the outermost strip of tiles. On the high shoulders a
// horizontal ribbon would disappear halfway through the concrete.
const cols = 19, ds = 1.25, chunk = 56;
function copingStripe(c, a, b) {
  const quads = [], cuts = range(a, b, chunk);
  for (let i = 1; i < cuts.length; i++) {
    const rows = range(cuts[i - 1], cuts[i], ds);
    for (const side of [-1, 1]) {
      const point = (s, inset) => [s, side * (half(s) - inset)];
      for (let j = 1; j < rows.length; j++) {
        const p = rows[j - 1], q = rows[j];
        quads.push([point(p, 0.6), point(p, 0.98), point(q, 0.98), point(q, 0.6)]);
      }
    }
  }
  c.decal('Return stripe', quads, P.porcelain, {
    lift: 0.05,
    y: (s, u) => {
      const edge = Math.sign(u) * half(s), step = 2 * edge / (cols - 1);
      return lerp(pool(s, edge), pool(s, edge - step), (edge - u) / step);
    },
  });
}

export function runout(c) {
  const end = raceway.length;
  c.trackView('Into the raceway', 17, 75, {
    heading: 180, anchor: 65, width: 98, height: 50, feather: 15,
    distance: 12.8, pitch: 25, lift: 2.5,
  });
  for (const [a, b, extra, nm] of [
    [0, 34, { skateCamera: true, gravityTrack: true }, 'Beneath the high dive'],
    [34, 108, {}, 'Splashdown · the wave pool'],
    [108, end, {}, 'Splashdown · raceway'],
  ]) {
    c.ground(nm, a, b, {
      edge: s => [-half(s), half(s)], y: pool, ds, cols, chunk, depth: 3.2, color: P.tile, sideColor: P.blue,
      caps: false, rims: [0, 0], extra,
    });
    copingStripe(c, a, b);
  }
  c.guard('Chute coping', 0, end, s => 2 * half(s) - 1, { ds: 1.25, height: pool });
  for (const s of [14, 20, 26]) c.arrow(s, 0, { color: P.porcelain, size: 1.4 });
  for (const e of [-1, 1]) c.stack('Splashdown · break the tape', 38, e * 0.576, 1);
  c.trail('Between the timing flags', 14, 43, 0, { ds: 5 });
  timing(c);
  laneRope(c);
  c.foe('spiker', 'Drained pool · guard the fork', 115, 1.9, {
    y: pool(115, 1.9), range: 0.48, speed: 1.35, wake: 38,
  });
  // A low line through the wash, with room to cut either side of the patrol.
  const low = s => 2.9 * smooth((s - 41) / 33) - 3.65 * smooth((s - 76) / 30) + 0.75 * smooth((s - 137) / 44);
  c.trail('Turn below the wire', 47, 180, low, { base: s => pool(s, low(s)), ds: 5.5 });
  for (const s of [59, 64, 89, 102, 139, 165]) c.arrow(s, low(s), { color: P.porcelain, y: pool, size: 0.73 });
  // The line comes off the last roller looking straight down the deck.
  c.trail('Line up the pins', 180, 200, s => 2.45 * smooth((s - 178) / 18));
  c.foe('grunt', 'Spin the lifeguard down the lane', 203, 2.45, { range: 0.6, speed: 1.6, wake: 30 });
  c.pack('Splashdown · skittles', 210, 2.45, [1, 2]);
  c.arrow(225);
  c.trail('Back to the photo bridge', 217, end - 1, s => 2.45 * smooth((end - 1 - s) / 21));
  ribs(c, 183, 219, 26.5, { step: 36, h: 12 });
  stilts(c, 12, end - 2, 16, -10, { step: 18 });
}

// A lifted lane rope cuts inside the wave. A deliberate spin from the
// grind brings the three floats to life well before the top of the rise.
function laneRope(c) {
  const u = -3.6;
  const high = s => pool(s, u) + 0.86 + 4.25 * ease((s - 77) / 35) * ease((176 - s) / 42);
  const grp = c.circuit('Timing switch · light the inside lane');
  c.bar('Splashdown · the lane rope', 71, 177, u, high, { wobble: 0.2 });
  const posts = new Body('Pool divider · anchors');
  for (const s of range(72, 176, 8)) {
    const h = high(s) - pool(s, u);
    const f = frame(c, s, u, high(s));
    f.box(posts, 0, -h / 2 - 0.1, 0, 0.22, h, 0.22, P.rust);
    f.box(posts, 0, -0.19, 0, 0.57, 0.24, 0.63, P.orange);
  }
  dress(c, posts);
  for (const s of [55, 60, 65]) c.arrow(s, u, { y: pool, size: 0.83 });
  const lead = s => u * smooth((s - 43) / 22);
  c.trail('Set up the inside lane', 47, 69, lead, { base: s => pool(s, lead(s)), ds: 4.5 });
  c.trail('Above the wave', 73, 173, u, { base: high });
  c.railSwitch('Timing switch', 103, u, high(103), grp, pool);
  c.pack('Splashdown · three floats', 129, u, [1, 1, 1], { base: high, outline: true, grp });
}

function timing(c) {
  const b = new Body('Starting lines · faded lane flags');
  for (const s of [36, 73]) {
    const f = frame(c, s);
    const w = half(s) + 0.68;
    for (const e of [-1, 1]) {
      f.box(b, e * w, 4.4, 0, 0.67, 20, 0.7, P.blue);
      f.box(b, e * w, 14.4, 0, 1.25, 0.5, 1.25, P.gold);
    }
    f.box(b, 0, 13.53, 0, 2 * w, 0.18, 0.24, P.metal);
    for (let i = -Math.floor(w / 2) + 1; i < Math.floor(w / 2); i++) {
      f.box(b, 2 * i, 12.8, 0, 0.06, 1.48, 0.13, i % 2 ? P.orange : P.porcelain, { taper: 27 });
    }
  }
  dress(c, b);
}

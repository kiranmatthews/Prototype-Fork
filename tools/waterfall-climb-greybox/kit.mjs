import { mossShape, leaf, sheets, round } from './shapes.mjs';
import { place, cuts, heading, frame } from './course.mjs';

const TAU = 2 * Math.PI;
const stone = '#e7d5ac', basalt = '#435468', iron = '#234558';
const wood = '#ee994c';
export const grid = 1.152;

/** The drawing calls everything in river coordinates (distance, height, right).
 * A turn changes the position and orientation of every cross section, including
 * its water contact, background, wakes, crates and moving surfaces. */
export function reach(level, origin, side = false) {
  let grp;
  const point = (s, y, u = 0) => place(origin + s, y, u);
  const section = (a, b, step) => cuts(origin + a, origin + b, step).map(d => d - origin);
  const size = (l, h, w) => side ? [l, h, w] : [w, h, l];
  const yaw = s => (side ? 90 : 0) - heading(origin + s);
  const shift = (distance, inProfile = side) => { origin += distance; side = inProfile; };
  const add = (t, nm, args) => level.components.push({ t, nm, grp, ...args });
  function scene(id, name) {
    grp = id;
    level.groups.push({ id, nm: id < 100 ? id + '. ' + name : name, editorOnly: true });
  }
  const mesh = (nm, shape, extra) => add('mesh', nm, { ...shape, color: '#ffffff', tex: 'solid', ...extra });
  const panels = (nm, faces, extra) => mesh(nm, sheets(faces.flatMap(f => f.strips ?? [f])), extra);
  const strips = (a, b, draw) => {
    const stations = section(a, b);
    return { strips: stations.slice(1).map((end, i) => draw(stations[i], end)) };
  };
  const flat = (rgb, a, b, y, l, r) => strips(a, b, (x, z) => [rgb, point(x, y, l), point(x, y, r), point(z, y, r), point(z, y, l)]);
  const front = (rgb, s, bot, top, l, r) => [rgb, point(s, bot, l), point(s, bot, r), point(s, top, r), point(s, top, l)];
  const flank = (rgb, a, b, bot, top, u) => strips(a, b, (x, z) => [rgb, point(x, bot, u), point(z, bot, u), point(z, top, u), point(x, top, u)]);

  function slab(a, b, y, w, u, h) {
    const p = point((a + b) / 2, y, u), s = size(b - a, h, w);
    const stations = section(a, b);
    if (stations.length === 2 && !yaw(a)) return { p, s };
    const edge = (d, offset) => {
      const q = point(d, y, u + offset);
      return [q[0] - p[0], q[2] - p[2]];
    };
    return { p, s, pts: [...stations.map(d => edge(d, -w / 2)), ...stations.reverse().map(d => edge(d, w / 2))] };
  }
  function block(nm, a, b, y, w, u = 0, h = 2, color = stone) {
    const shape = slab(a, b, y - h / 2, w, u, h);
    if (!shape.pts) return add('platform', nm, { ...shape, tex: 'solid', color });
    // A drawn platform has only a ride surface. Use the same outline as
    // a solid block so the entire curved face can stop a fall or take a
    // wallplant. Match the quarter-metre lip of a rectangular platform.
    shape.p[1] = y - h;
    add('wall', nm, { ...shape, collisionHeight: h - .25, tex: 'solid', color });
  }
  // A single collision volume down to the water. Paint the sides below the cap
  // without adding a second grindable rim or a lip to catch a hanging player.
  function rock(nm, a, b, y, w = 7, u = 0, bottom = y - 2.4, color = stone) {
    block(nm, a, b, y, w, u, y - bottom, color);
    const l = u - w / 2, r = u + w / 2;
    panels(nm + ' · basalt', [
      flank(0x465c6a, a, b, bottom, y - .66, l - .012),
      flank(0x435468, a, b, bottom, y - .66, r + .012),
      front(0x32475d, a - .012, bottom, y - .66, l, r),
      front(0x32475d, b + .012, bottom, y - .66, l, r),
    ]);
  }
  function post(nm, a, b, y, w, u, h) {
    const stations = section(a, b);
    if (stations.length <= 2) {
      add('wall', nm, { p: point((a + b) / 2, y, u), s: size(b - a, h, w), yaw: yaw(a), tex: 'solid', color: iron });
      return;
    }
    const p = point(a, y, u);
    const pts = stations.map(s => {
      const q = point(s, y, u);
      return [q[0] - p[0], q[2] - p[2]];
    });
    add('wallpath', nm, { p, w, rise: h, pts, curve: 'corner', tex: 'solid', color: iron });
  }
  function moss(nm, rows, gravity = .65, grip = .18) {
    const dense = [rows[0]];
    for (let i = 1; i < rows.length; i++) {
      const a = rows[i - 1], b = rows[i];
      for (const s of section(a[0], b[0], 1.6).slice(1)) {
        const t = (s - a[0]) / (b[0] - a[0]);
        dense.push([s, ...[1, 2, 3, 4].map(j => (a[j] ?? 0) * (1 - t) + (b[j] ?? 0) * t)]);
      }
    }
    mesh('Moss · ' + nm, mossShape(dense, point), { slip: true, iceGrip: grip, slipGravity: gravity });
  }
  // The skirt of a pink pad identifies a spring even when seen edge-on.
  function lily(nm, s, y, u, length, w, { along = 0, across = 0, period = 4, phase = 0, bounce, spin } = {}) {
    const [width, , depth] = size(length, .68, w);
    const f = frame(s + origin);
    let motion;
    if (along && across) {
      // The eddies are broad, still camera beats. Turn their whole clock
      // with the river, including the phase at which a pad meets the bank.
      if (f.angle % 90) throw Error('Eddy must have cardinal axes');
      const swap = f.angle % 180;
      motion = { axis: 'y', amp: 0, orbit: swap ? [along, across] : [across, along],
        phase: phase * TAU + f.angle * TAU / 360 };
    } else {
      // KineticPose adds the sine component of an orbit to the main
      // translation. Sharing the phase makes a single diagonal ferry.
      const longitudinal = side ? along : -along;
      const x = -across * f.tz + longitudinal * f.tx, z = across * f.tx + longitudinal * f.tz;
      const linear = Math.abs(z) < .0001 || Math.abs(x) < .0001;
      const sign = v => v < 0 ? -1 : 1;
      motion = linear
        ? { axis: Math.abs(x) > Math.abs(z) ? 'x' : 'z', amp: Math.hypot(x, z), travelSign: sign(x + z), phase: phase * TAU }
        : { axis: 'x', amp: Math.abs(x), travelSign: sign(x * z), orbit: [0, Math.abs(z)], phase: phase * TAU + (z < 0 ? Math.PI : 0) };
    }
    add('mover', (bounce ? 'Bloom' : 'Lily') + ' · ' + nm, {
      p: point(s, y, u), s: [width, .68, depth], tex: 'solid', color: '#ffffff',
      ...motion, speed: TAU / period, yaw: yaw(s), spin, bounce, ...leaf(width, depth, !!bounce, side),
    });
  }
  // In the lower pool the stream runs across the shot. In profile the
  // same current runs towards the rider. Each stagger is one more log.
  function stream(name, s, water, len, count, pitch, speed, lag = 0) {
    const travel = count * pitch;
    for (let i = 0; i < count; i++) {
      add('rail', name + ' · ' + (i + 1), {
        p: point(s, water + 1), len, yaw: side ? 90 : 0, floating: true, dkind: 'carvedlog', wobble: side ? .6 : .42,
        axis: 'x', travelSign: -1, amp: travel / 2, speed: TAU * speed / travel,
        phase: TAU * (i / count - lag / travel),
      });
    }
  }
  // Map a pool in metres along the river and fractions of its width.
  // A vertical sheet takes metres across it and height above its foot.
  function water(nm, faces, uv = [], extra) {
    const quads = faces.flatMap(f => f.strips ?? [f]);
    for (const [, a, b] of quads.slice(uv.length / 8)) {
      const u = Math.abs(b[0] - a[0]) > Math.abs(b[2] - a[2]) ? 0 : 2;
      uv.push(a[u], 0, b[u], 0, b[u], 1, a[u], 1);
    }
    mesh(nm, sheets(quads), { materialStyle: 'lime-water', uvs: uv, ...extra });
  }
  function pool(nm, a, b, y, width = side ? 22 : 45, spillTo) {
    // The rendered sheet and the polygonal pit use identical cross-sections.
    add('pit', nm + ' · water contact', { ...slab(a, b, y - .25, width, 0, 1), invisible: true });
    const left = -width / 2, right = width / 2;
    const uv = [], stations = section(a, b);
    for (const [i, end] of stations.slice(1).entries()) {
      const start = stations[i];
      // The lower crossing runs bank to bank, from the right.
      for (const [s, edge] of [[start, -1], [start, 1], [end, 1], [end, -1]]) {
        if (nm === 'Kingfisher pool') uv.push(edge * width / 2, (s - a) / (b - a) * 2 - 1);
        else uv.push(s, edge);
      }
    }
    const quads = [flat(0x55ce25, a, b, y, left, right), front(0x148047, a, y - 28, y, left, right)];
    for (const sign of [-1, 1]) {
      const edge = sign * (width / 2 - .22);
      quads.push(flat(0xbdff51, a, b, y + .025, edge - .21, edge + .21));
    }
    // The camera can see the cross-section of the previous pool as it
    // swings round into profile. Carry the dark cut around both bends.
    quads.push(flank(0x148047, a, b, y - 28, y, right),
      flank(0x148047, a, b, y - 28, y, left),
      front(0x148047, b - .014, y - 28, y, left, right));
    if (side) quads.push(flank(0x87df19, a, b, y - .35, y, right + .018));
    // Show the exact edge of the higher pool when one spring throws to another.
    if (spillTo !== undefined) {
      quads.push(front(0x63c436, a - .028, spillTo, y, left, right),
        flat(0xe5ffb0, a, a + .42, y + .04, left, right),
        flat(0xbcff64, a - .68, a, spillTo + .05, left, right));
      for (let i = 0; i < 16; i++) {
        const start = left + width * (i + .25) / 16;
        quads.push(front(i % 2 ? 0xacf658 : 0x2faa39, a - .06, spillTo + (i * 3 % 5) * .35,
          y - (i * 5 % 3) * .48, start, start + (i % 3 ? .45 : .82)));
      }
    }
    water(nm + ' · pool', quads, uv);
  }
  // Tidal lines keep the full sweep visible even when the leaf is at the other end.
  function wake(s, y, a, b, u = 0) {
    const marks = [];
    for (const sign of [-1, 1]) for (let i = -4; i <= 4; i++) {
      const v = (i - .35) / 4.2, t = (i + .35) / 4.2;
      const line = (f, d) => point(s + f * a + (b ? d : 0), y + .04, u + f * b + (a ? d : 0));
      const k = sign * 1.25;
      marks.push([0xe5ffad, line(v, k), line(v, k + .15), line(t, k + .15), line(t, k)]);
    }
    panels('Ferry wake', marks);
  }
  function eddy(s, y, radius, dir) {
    const marks = [];
    const at = (t, off) => point(s - (7.6 + off) * Math.sin(t * dir), y + .045, (radius + off) * Math.cos(t * dir));
    for (let i = 0; i < 8; i++) {
      const t = i * TAU / 8;
      for (const [r, w, color] of [[-2.55, .2, 0xa2ee48], [2.5, .28, 0xe4ffab], [3.35, .1, 0x91ea3a]]) {
        for (let j = 0; j < 6; j++) {
          const a = t + j * .09, b = a + .09;
          marks.push([color, at(a, r), at(b, r), at(b, r + w), at(a, r + w)]);
        }
      }
      // Point the outer strokes in the same direction as the moving leaves.
      for (const k of [-1, 1]) marks.push([0xf2ffbc, at(t + .65, 2.64), at(t + .51, 2.64 + k * .78),
        at(t + .46, 2.64 + k * .78), at(t + .60, 2.64)]);
    }
    panels('Eddy · direction of flow', marks);
  }
  // A curtain is a bank of long, flat strips. Use narrower streams between the playable ledges,
  // and broad falls to show the room that the next spring climbs.
  function falls(nm, a, b, bot, top, u, cue) {
    const face = (rgb, l, r, y, h, offset) => side ? flank(rgb, l, r, y, h, u - Math.sign(u) * offset) : front(rgb, u - offset, y, h, l, r);
    const quads = [face(0x33a262, a, b, bot, top, 0)];
    for (let i = 0; i < 8; i++) {
      const w = (b - a) / 9, start = a + (i + .35) * w;
      const t = (i * 7 % 5) / 5;
      quads.push(face([0x8bdf64, 0x258769, 0x61c75c, 0xb7f975][i % 4], start, start + w * (.3 + t * .54),
        bot + (top - bot) * t * .38, top - (top - bot) * ((i * 5) % 7) * .056, .08));
    }
    quads.push(face(0xe0ffab, a, b, bot, bot + .34, .13), face(0xc9fb80, a, b, top - .18, top, .16));
    water(nm, quads, [], cue ? { cue } : {});
  }
  // A distant, stepped bank outside the water. Leave an opening around each bend. These
  // are silhouettes. Only the dark teeth in the channel have a collision surface.
  function bank(a, b, bed, top, edge) {
    const side = Math.sign(edge), faces = [];
    const step = (b - a) / 6;
    for (let i = 0; i < 6; i++) {
      const x = a + i * step, y = top + [1, 4, -3, 2, 7, -1][(i + (side > 0 ? 2 : 0)) % 6];
      const wall = edge + side * (i % 3 + 1);
      faces.push(flank(0x538394, x, x + step, bed - 6, y + 6, edge + 8 * side),
        flank(0x375d73, x, x + step, bed - 6, y, wall),
        front(0x42687a, x, bed - 6, y, wall, edge + 8 * side),
        flank(0x719f9b, x, x + step, y - .65, y, wall - side * .04),
        flat(0x8db5a2, x, x + step, y, wall, edge + 8 * side));
    }
    panels('Far bank', faces);
  }
  function arch(nm, s, y, width, h) {
    for (const u of [-1, 1]) post(nm, s - 1, s + 1, y - 2, 2, u * (width / 2 + 1), h + 2);
    block(nm + ' · lintel', s - 1, s + 1, y + h + 1, width + 4, 0, 1, basalt);
  }
  // Small route arrows on a floor, never over the unsupported part of a crossing.
  function chevron(s, y, u = 0, angle = 0, gold = false) {
    const t = angle * Math.PI / 180;
    const v = (a, b) => point(s + a * Math.cos(t) - b * Math.sin(t), y + .026, u + a * Math.sin(t) + b * Math.cos(t));
    panels('Direction', [-1, 1].map(d => [gold ? 0xffc04e : 0xfff7d4, v(.42, 0), v(-.25, d), v(-.7, d), v(-.03, 0)]));
  }
  const fruit = (...line) => line.forEach(pos => add('wumpa', 'Line', { p: point(...pos) }));
  const cp = (s, y, u = 0) => add('checkpoint', 'Bank · ' + level.groups.find(g => g.id === grp).nm, { p: point(s, y, u) });
  // Rows are across a river lane, along the line in profile. Revision 1 writes actual 1.152 m boxes.
  function boxes(nm, s, y, u, columns, options = {}) {
    columns.forEach((col, i) => {
      // Crates stay world-aligned. Make the touching faces meet on
      // the dominant axis, even halfway around a diagonal bend.
      const { tx, tz } = frame(origin + s);
      const delta = grid * (i - (columns.length - 1) / 2) / Math.max(Math.abs(tx), Math.abs(tz));
      for (const [j, letter] of [...col].entries()) {
        if (letter === ' ') continue; // open cell inside a frame
        const kind = ({ w: 'wood', L: 'life', '!': 'bang', T: 'tnt', N: 'nitro', G: 'nitrobang' })[letter];
        if (!kind) throw Error('Unknown box ' + letter);
        const p = point(s, y + j * grid, u);
        p[0] += delta * (side ? tx : -tz);
        p[2] += delta * (side ? tz : tx);
        add('crate', nm, { kind, p, ...options });
      }
    });
  }
  const shove = (nm, s, y, u = 0) => add('enemy', nm, { p: point(s, y, u), foe: 'shover', range: 0, speed: 0, windup: .7, recovery: 1.5, wake: 18 });
  const sluice = (nm, s, y, u, l, w, hold) => add('spinbridge', nm, { p: point(s, y, u), s: [l, .4, w], yaw: 90 - heading(origin + s), cycle: .35, hold, tex: 'solid', color: wood });
  return { add, scene, point, rock, block, post, moss, lily, pool, stream, wake, eddy, falls, bank, arch, chevron, fruit, cp, boxes, shove, sluice, shift };
}

export function json(level) {
  const { components, ...head } = level;
  const trim = (_, value) => typeof value === 'number' ? round(value) : value;
  return JSON.stringify(head, trim, 2).slice(0, -2) + ',\n  "components": [\n' +
    components.map(c => '    ' + JSON.stringify(c, trim)).join(',\n') + '\n  ]\n}\n';
}

import { mossShape, leaf, sheets, round } from './shapes.mjs';

const TAU = 2 * Math.PI;
const stone = '#e7d5ac', basalt = '#435468', iron = '#234558';
const wood = '#ee994c';
const grid = 1.152;

/** A reach goes upstream (-Z) or across the falls (+X). Its coordinates are metres
 * along, absolute height, metres right. In profile the third coordinate is towards the viewer. */
export function reach(level, x, z, side = false) {
  let grp;
  const point = (s, y, u = 0) => side ? [x + s, y, z + u] : [x + u, y, z - s];
  const size = (l, h, w) => side ? [l, h, w] : [w, h, l];
  const add = (t, nm, args) => level.components.push({ t, nm, grp, ...args });
  function scene(id, name) {
    grp = id;
    level.groups.push({ id, nm: id < 100 ? id + '. ' + name : name, editorOnly: true });
  }
  const mesh = (nm, shape, extra) => add('mesh', nm, { ...shape, color: '#ffffff', tex: 'solid', ...extra });
  const panels = (nm, faces, extra) => mesh(nm, sheets(faces), extra);
  const flat = (rgb, a, b, y, l, r) => [rgb, point(a, y, l), point(a, y, r), point(b, y, r), point(b, y, l)];
  const front = (rgb, s, bot, top, l, r) => [rgb, point(s, bot, l), point(s, bot, r), point(s, top, r), point(s, top, l)];
  const flank = (rgb, a, b, bot, top, u) => [rgb, point(a, bot, u), point(b, bot, u), point(b, top, u), point(a, top, u)];
  const block = (nm, a, b, y, w, u = 0, h = 2, color = stone) =>
    add('platform', nm, { p: point((a + b) / 2, y - h / 2, u), s: size(b - a, h, w), tex: 'solid', color });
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
  const post = (nm, a, b, y, w, u, h) =>
    add('wall', nm, { p: point((a + b) / 2, y, u), s: size(b - a, h, w), tex: 'solid', color: iron });
  function moss(nm, rows, gravity = .65, grip = .18) {
    mesh('Moss · ' + nm, mossShape(rows, point), { slip: true, iceGrip: grip, slipGravity: gravity });
  }
  // The skirt of a pink pad identifies a spring even when seen edge-on.
  function lily(nm, s, y, u, length, w, { along = 0, across = 0, period = 4, phase = 0, bounce, spin } = {}) {
    const orbit = !!along && !!across;
    const [width, , depth] = size(length, .68, w);
    add('mover', (bounce ? 'Bloom' : 'Lily') + ' · ' + nm, {
      p: point(s, y, u), s: [width, .68, depth], tex: 'solid', color: '#ffffff',
      axis: orbit ? 'y' : (side === !!along ? 'x' : 'z'),
      amp: orbit ? 0 : along || across, speed: TAU / period, phase: phase * TAU,
      ...(orbit ? { orbit: side ? [along, across] : [across, along] } : {}),
      spin, bounce, ...leaf(width, depth, !!bounce, side),
    });
  }
  function pool(nm, a, b, y, width = side ? 22 : 45, spillTo) {
    // The top of a pit's hit box is .25 above p. The blue sheet meets it exactly.
    add('pit', nm + ' · water contact', { p: point((a + b) / 2, y - .25), s: size(b - a, 1, width), invisible: true });
    const left = -width / 2, right = width / 2;
    const quads = [flat(0x238ed0, a, b, y, left, right), front(0x196aab, a, y - 28, y, left, right)];
    for (const sign of [-1, 1]) {
      const edge = sign * (width / 2 - .22);
      quads.push(flat(0x7fdcec, a, b, y + .025, edge - .21, edge + .21));
    }
    for (let i = 0; i < (b - a) / 2.7; i++) {
      const m = a + .6 + i * 2.7, v = left + 2 + (i * 7.3 + grp * 2.47) % (width - 4);
      if (m + 1 > b) continue;
      quads.push(flat(i % 3 ? 0x56bbdf : 0x97deee, m, m + .15, y + .036, v - 1.6, v + .4),
        flat(0x5cbfdf, m + .37, m + .48, y + .036, v - .4, v + 1.15));
    }
    if (side) quads.push(flank(0x196aab, a, b, y - 28, y, right),
      flank(0x399ccd, a, b, y - .35, y, right + .018));
    // Show the exact edge of the higher pool when one spring throws to another.
    if (spillTo !== undefined) {
      quads.push(front(0x56c4e8, a - .028, spillTo, y, left, right),
        flat(0xcbf5ee, a, a + .42, y + .04, left, right),
        flat(0x97dfed, a - .68, a, spillTo + .05, left, right));
      for (let i = 0; i < 16; i++) {
        const start = left + width * (i + .25) / 16;
        quads.push(front(i % 2 ? 0xa4ebf1 : 0x259bd8, a - .06, spillTo + (i * 3 % 5) * .35,
          y - (i * 5 % 3) * .48, start, start + (i % 3 ? .45 : .82)));
      }
    }
    panels(nm + ' · pool', quads);
  }
  // Tidal lines keep the full sweep visible even when the leaf is at the other end.
  function wake(s, y, a, b, u = 0) {
    const marks = [];
    for (const sign of [-1, 1]) for (let i = -4; i <= 4; i++) {
      const v = (i - .35) / 4.2, t = (i + .35) / 4.2;
      const line = (f, d) => point(s + f * a + (b ? d : 0), y + .04, u + f * b + (a ? d : 0));
      const k = sign * 1.25;
      marks.push([0x83dce5, line(v, k), line(v, k + .15), line(t, k + .15), line(t, k)]);
    }
    panels('Ferry wake', marks);
  }
  function eddy(s, y, radius, dir) {
    const marks = [];
    const at = (t, off) => point(s - (7.6 + off) * Math.sin(t * dir), y + .045, (radius + off) * Math.cos(t * dir));
    for (let i = 0; i < 8; i++) {
      const t = i * TAU / 8;
      for (const [r, w, color] of [[-2.55, .2, 0x56b4dc], [2.5, .28, 0x86dce9], [3.35, .1, 0x52b4db]]) {
        for (let j = 0; j < 6; j++) {
          const a = t + j * .09, b = a + .09;
          marks.push([color, at(a, r), at(b, r), at(b, r + w), at(a, r + w)]);
        }
      }
      // Point the outer strokes in the same direction as the moving leaves.
      for (const k of [-1, 1]) marks.push([0xb2eff2, at(t + .65, 2.64), at(t + .51, 2.64 + k * .78),
        at(t + .46, 2.64 + k * .78), at(t + .60, 2.64)]);
    }
    panels('Eddy · direction of flow', marks);
  }
  // A curtain is a bank of long, flat strips. Use narrower streams between the playable ledges,
  // and broad falls to show the room that the next spring climbs.
  function falls(nm, a, b, bot, top, u, cue) {
    const face = (rgb, l, r, y, h, offset) => side ? flank(rgb, l, r, y, h, u + offset) : front(rgb, u - offset, y, h, l, r);
    const quads = [face(0x77cde6, a, b, bot, top, 0)];
    for (let i = 0; i < 8; i++) {
      const w = (b - a) / 9, start = a + (i + .35) * w;
      const t = (i * 7 % 5) / 5;
      quads.push(face([0xbceef1, 0x59b4d9, 0x96dbe8, 0xe1faf4][i % 4], start, start + w * (.3 + t * .54),
        bot + (top - bot) * t * .38, top - (top - bot) * ((i * 5) % 7) * .056, .08));
    }
    quads.push(face(0xe3fff9, a, b, bot, bot + .34, .13), face(0xd1f4f2, a, b, top - .18, top, .16));
    panels(nm, quads, cue ? { cue } : {});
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
      const delta = grid * (i - (columns.length - 1) / 2);
      for (const [j, letter] of [...col].entries()) {
        const kind = ({ w: 'wood', L: 'life', '!': 'bang' })[letter];
        if (!kind) throw Error('Unknown box ' + letter);
        add('crate', nm, { kind, p: point(s + (side ? delta : 0), y + j * grid, u + (side ? 0 : delta)), ...options });
      }
    });
  }
  const fish = (nm, s, water, u, leap, range, phase, wake = 20, cycle = 3.4) =>
    add('enemy', nm, { p: point(s, water + leap, u), foe: 'leaper', range, amp: leap, cycle, phase, wake, yaw: side ? 90 : 0, aloft: true });
  const shove = (nm, s, y, u = 0) => add('enemy', nm, { p: point(s, y, u), foe: 'shover', range: 0, speed: 0, windup: .7, recovery: 1.5, wake: 18 });
  const sluice = (nm, s, y, u, l, w, hold) => add('spinbridge', nm, { p: point(s, y, u), s: [l, .4, w], yaw: side ? 0 : 90, cycle: .35, hold, tex: 'solid', color: wood });
  function profile(start, end, low, high, lip) {
    const mid = (start + end) / 2, span = end - start;
    // The court is wide enough for the turn to be made early or late. Its two low
    // kerbs converge onto the play plane before the side-view controls take over.
    for (const sign of [-1, 1]) {
      add('wallpath', 'Ledge guide', {
        p: point(6.4, lip - .35), w: .5, rise: .75, collisionHeight: 14, tex: 'solid', color: '#cb9140',
        pts: [[0, sign * 6.8], [start - 6.4, sign * .99], [start - 4.2, sign * .99]],
        curve: 'corner', containment: true,
      });
    }
    add('zone', 'East along the face', { p: point(mid, low), s: [span, 1, 12], dir: 'E', sideOn: true });
    for (const u of [-1.25, 1.25]) add('wall', 'Play plane', { p: point(mid + .8, low - 30, u), s: [span - 1.6, high - low + 80, .6], invisible: true, containment: true });
    add('camnode', 'Across the face', { p: point(mid, (low + high) / 2), s: [span + 8, high - low + 90, 50],
      cameraView: true, cameraPresentationOnly: true, cameraKeepDistance: true, cameraTelephoto: true,
      cameraPosition: point(mid, low + 10, 28), cameraTarget: point(mid, low + 2), cameraFollowDistance: 36.5,
      cameraFov: 38, cameraAspect: 16 / 9, cameraFollowLead: .32, cameraFollowTargetHeight: 4, radius: 13 });
  }
  return { add, scene, point, rock, block, post, moss, lily, pool, wake, eddy, falls, bank, arch, chevron, fruit, cp, boxes, fish, shove, sluice, profile };
}

export function json(level) {
  const { components, ...head } = level;
  const trim = (_, value) => typeof value === 'number' ? round(value) : value;
  return JSON.stringify(head, trim, 2).slice(0, -2) + ',\n  "components": [\n' +
    components.map(c => '    ' + JSON.stringify(c, trim)).join(',\n') + '\n  ]\n}\n';
}

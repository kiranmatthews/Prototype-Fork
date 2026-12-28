import { Body, Course, Relief, n2, range, rad, lerp, smooth } from '../ripcord-river-greybox/kit.mjs';
import { plan, profiles, inProfile, corner } from './route.mjs';

export const C = {
  ivory: '#ffedbd',
  road: '#c1b3cc',
  tread: '#79c1be',
  ink: '#211632',
  wall: '#50345d',
  violet: '#683685',
  wood: '#714151',
  red: '#ff4849',
  pink: '#ef4386',
  orange: '#ff8935',
  gold: '#ffd34d',
  blue: '#326690',
  pool: '#127573',
  foam: '#72ffe2',
  mint: '#4ce1b9',
};
export const BOX = 1.152;
export const at = (s, y, u = 0) => {
  const [x, z] = plan.world(s, u);
  return [n2(x), Math.round(y * 10000) / 10000, n2(z)];
};
export const yaw = (s) => n2(-plan.at(s).h);
const sample = (v, s) => (typeof v === 'function' ? v(s) : v);

export class Midway extends Course {
  constructor() {
    super(plan, new Relief(0).start(-28).to(plan.length));
    this.groups = [];
    this.sections = [];
    this.decks = [];
    this.towers = [];
    this.rails = [];
  }
  scene(s, nm) {
    this.group = this.sections.length + 1;
    this.groups.push({ id: this.group, nm: String(this.group).padStart(2, '0') + ' · ' + nm, editorOnly: true });
    this.sections.push({ s, nm, id: this.group });
  }
  item(t, nm, s, y, u = 0, extra = {}) {
    this.put({ t, nm, p: at(s, y, u), ...extra });
  }
  check(s, y, nm) {
    this.item('checkpoint', nm, s, y, 0, { boards: true });
  }
  fruit(s, y, u = 0, nm = 'Follow the lights') {
    this.item('wumpa', nm, s, y, u);
  }
  line(a, b, y, u = 0, step = 4.5, nm) {
    for (const s of range(a, b, step)) this.fruit(s, sample(y, s), sample(u, s), nm);
  }
  box(s, y, u, nm, kind = 'wood', props = {}) {
    this.item('crate', nm, s, y, u, { kind, ...props });
  }
  stack(s, y, u, n, nm, kind = 'wood', props) {
    for (let i = 0; i < n; i++) this.box(s, y + i * BOX, u, nm, i === 0 ? kind : 'wood', props);
  }
  // Find the next touching face even on a diagonal. Crate hulls stay world-aligned.
  row(s, y, u, n, nm, props) {
    for (let i = 0; i < n; ++i) {
      this.box(s, sample(y, s), sample(u, s), nm, 'wood', props);
      const [x, z] = plan.world(s, sample(u, s));
      let lo = s,
        hi = s + 2;
      for (let j = 0; j < 16; j++) {
        const m = (lo + hi) / 2;
        const [a, b] = plan.world(m, sample(u, m));
        if (Math.max(Math.abs(x - a), Math.abs(z - b)) < BOX) lo = m;
        else hi = m;
      }
      s = hi;
    }
  }
  foe(foe, nm, s, y, u = 0, extra = {}) {
    this.item('enemy', nm, s, y, u, { foe, yaw: inProfile(s) ? 0 : yaw(s), range: 0, speed: 0, wake: 21, ...extra });
  }
  // Side-view paths are on the centreline. Their depth edges lie outside
  // both lane walls. Only the authored bars down the line can take a grind.
  deck(a, b, y, nm, color = C.ivory, opts = {}) {
    const { thick = 1.1, w = 5, u = 0, ...props } = opts;
    this.item('platform', nm, (a + b) / 2, y - thick / 2, u, {
      s: [b - a, thick, w],
      color,
      tex: 'solid',
      edgeGrinding: false,
      ...props,
    });
    this.decks.push({ a, b, y, w, u, thick, grp: this.group });
  }
  road(a, b, y, width, nm, opt = {}) {
    const { u = 0, color = C.ivory, thick = 1.45, step = 2, bank = 0, extra = {}, ...rest } = opt;
    const edge = (s) => [sample(u, s) - sample(width, s) / 2, sample(u, s) + sample(width, s) / 2];
    const top = (s, d) => sample(y, s) + sample(bank, s) * (d - sample(u, s));
    this.ground(nm, a, b, {
      edge,
      y: top,
      ds: step,
      chunk: 60,
      sideColor: C.wall,
      band: 6,
      color,
      depth: thick,
      cols: 3,
      extra,
      ...rest,
    });
    this.decks.push({ a, b, y, w: width, u, thick, grp: this.group, bank, road: true, ice: extra.slip });
  }
  // The receiving end of a long jump tips down toward the approaching
  // board. A short charge can roll up this edge and carry on to the flat.
  landing(a, b, y, w, nm, color = C.ivory) {
    this.road(a - 1.56, b, ease(a - 1.56, a + 5.5, y - 1, y), w, nm, { color, step: 1.25 });
  }
  // Bands lie on the tread, carry over the front edge in profile and never
  // own a collision surface. The last wide band is the release mark.
  bars(s, y, w, color, nm, u = 0, series = [0], front = false, cue) {
    const b = new Body(nm);
    for (const offset of series) {
      const k = s - offset,
        d = offset ? 0.23 : 0.76;
      b.box(at(k, sample(y, k) + 0.013, u), [w, 0.024, d + 0.29], yaw(k), C.ink);
      b.box(at(k, sample(y, k) + 0.032, u), [w, 0.02, d], yaw(k), color);
      if (front) b.box(at(k, sample(y, k) - 0.26, u + w / 2 + 0.035), [0.07, 0.57, d + 0.29], yaw(k), C.ink);
      if (front) b.box(at(k, sample(y, k) - 0.26, u + w / 2 + 0.08), [0.055, 0.57, d], yaw(k), color);
    }
    this.put(b.emit({ castShadow: false, cue }));
  }
  jump(s, end, y, { to = y, w = 5, u = 0, lead = 1.65, peak = 2.5, fruit = true, cue, nm = 'Ollie' } = {}) {
    const takeoff = sample(y, s),
      landing = sample(to, end);
    this.bars(s - lead, y, inProfile(s) ? w : w - 1, C.red, nm + ' · release', u, [6, 3, 0], inProfile(s), cue);
    if (fruit) {
      for (const t of [0.12, 0.5, 0.88])
        this.fruit(lerp(s, end, t), lerp(takeoff, landing, t) + 1 + 4 * t * (1 - t) * (peak - 1), u, nm);
    }
  }
  rail(a, b, y, u, nm, options = {}) {
    if (!options.amp) this.rails.push({ a, b, y, u, nm, grp: this.group });
    const q = range(a, b, 2.5).map((s) => at(s, sample(y, s), sample(u, s))),
      [x, y0, z] = q[0];
    this.put({
      t: 'rail',
      p: q[0],
      pts: q.map(([px, py, pz]) => [n2(px - x), n2(pz - z), 0, n2(py - y0)]),
      color: C.gold,
      tex: 'solid',
      wobble: 0.45,
      nm,
      ...options,
    });
  }
  pad(s, y, speed, nm, width = 4.8, u = 0, cycle = 0.5) {
    this.item('speedpad', nm, s, y + 0.055, u, {
      s: [width, 0.11, 4],
      yaw: yaw(s),
      speed,
      cycle,
      edgeGrinding: false,
      boards: true,
    });
  }
  // The lip above the strike plate is a thin tread. A second thick box
  // immediately behind that face would offer a handhold through the plate
  // and take over a rising wall kick if the jump button arrived a tick late.
  shelf(s, b, top, nm) {
    this.deck(s + 0.56, s + 2.8, top, nm + ' · rim', C.ivory, { thick: 0.2 });
    this.deck(s + 2.8, b, top, nm);
  }
  // Hang the return face above a board-height entrance. The spring
  // skips a pair of contacts. The tall wheel offsets its upper jaws.
  tower(s, y, height, nm, { spring = false, offset = 0 } = {}) {
    const right = s - offset,
      near = right - 4.8,
      top = y + height;
    const first = spring ? 5.6 : 1.8,
      count = spring ? 2 : Math.round(height / 2.1);
    const open = spring ? 6.4 : 2.55;
    const marks = Array.from({ length: count }, (_, i) => ({
      x: (i % 2 ? near : right) + (i >= 4 ? offset : 0),
      e: i % 2 ? -1 : 1,
      h: y + first + 2.22 * i,
    }));
    this.towers.push({ s, y, top, nm, grp: this.group, marks, open, offset });
    this.deck(spring ? s - 37 : s - 21, spring ? s - 10.25 : right, y, nm + ' · rubber mat', C.tread, {
      groundSpeedLimit: 12,
    });
    if (spring) {
      this.item('trampoline', nm + ' · sprung bowsprit', s - 5.125, y - 1.85, 0, {
        s: [10.25, 0.36, 5],
        bounce: 21,
        amp: 1,
        tex: 'solid',
        color: C.orange,
        edgeGrinding: false,
      });
      this.line(s - 8, s - 3, (q) => y + 0.9 + 3.6 * ((q - s + 8) / 5) ** 2, 0, 1.6, 'Run onto the net');
    } else this.bars(right - 3.85, y, 5, C.red, 'Pop between the uprights', 0, [0], true);

    // Recess the face on the camera side. The board still meets
    // exactly the same vertical plane, visible all the way up.
    const plate = (name, x, lo, hi, w) =>
      this.item('wall', nm + ' · ' + name, x, lo, -0.85, {
        s: [w, hi - lo, 3.3],
        tex: 'solid',
        color: C.violet,
      });
    plate('Backboard', near - 0.5, y + open, offset ? y + 10.2 : top + 4, 1);
    plate('Strike plate', right + 0.28 + offset / 2, y, offset ? y + 8.1 : top, 0.56 + offset);
    if (offset) {
      plate('Overhanging return', s - 5.3, y + 10.85, top + 4, 1);
      plate('Offset plate', s + 0.28, y + 8.1, top, 0.56);
    }
    for (const { x, e, h } of marks) this.fruit(x - e, h + 0.4, 0, 'Strike the lit face');
    this.fruit(s + 0.17, top + 2.67, 0, 'Over the lip');
  }
  cornerGuide(seam, sign, y) {
    const path = range(-2, corner + 7, 1.25).map((d) => seam + sign * d);
    const [x, , z] = at(seam, 0);
    // The view stays fixed, so allow a held Right, Up or diagonal
    // throughout the part of the bend that plays on a single track.
    this.put({
      t: 'zone',
      dir: 'E',
      laneTurn: true,
      nm: 'Round the corner',
      p: [x + sign * 18, 0, z - sign * 12],
      s: [36, 1, 36],
    });
    const edge = ease(0, corner + 7, 0.53, 6.45);
    for (const e of [-1, 1]) {
      const offset = (s) => e * (edge((s - seam) * sign) + 0.36);
      const p = at(path[0], -8, offset(path[0]));
      const pts = path.map((s) => {
        const [x, , z] = at(s, -8, offset(s));
        return [n2(x - p[0]), n2(z - p[2]), 0, 0];
      });
      this.put({
        t: 'wallpath',
        nm: 'Turn along the kerb',
        p,
        w: 0.72,
        rise: 38,
        containment: true,
        invisible: true,
        pts,
      });
      this.paint(
        'Turning track',
        path.map((s) => [s, offset(s)]),
        0.38,
        e < 0 ? C.pink : C.mint,
        { y: () => y },
      );
    }
  }
  cameras() {
    this.group = 80;
    this.groups.push({ id: 80, nm: 'Truck and two profile views', editorOnly: true });
    for (const s of range(-28, 3000, 4)) this.item('camnode', 'Track centre', s, 0, 0, { radius: 0 });
    for (const [a, b] of profiles) {
      const mid = (a + b) / 2,
        line = at(mid, 0);
      this.item('zone', 'Right along the promenade', mid, 0, 0, { dir: 'E', sideOn: true, s: [b - a, 1, 16] });
      // On the two promenades only depth is constrained. Turn both
      // guide faces WITH the deck at each end, widening into the road.
      for (const u of [-0.83, 0.83])
        this.item('wall', 'Profile boundary', mid, -26, u, {
          s: [b - a, 110, 0.6],
          invisible: true,
          containment: true,
        });
      if (a > 0) this.cornerGuide(a, -1, 3.4);
      this.cornerGuide(b, 1, b === 510 ? 3.4 : 7);

      // The same south-facing shot spans BOTH physical quarter turns.
      // Only blend distance/pitch after the chase road is pointing north.
      const feather = 36,
        reach = 8 + feather;
      const left = plan.at(a - corner).x - reach,
        right = plan.at(b + corner).x + reach;
      const south = a < 0 ? line[2] + reach : plan.at(a - corner).z + reach;
      const north = plan.at(b + corner).z - reach;
      const x = (left + right) / 2,
        z = (south + north) / 2;
      this.put({
        t: 'camnode',
        nm: 'The promenade · look ahead',
        p: [x, 9, z],
        s: [right - left, 160, south - north],
        cameraView: true,
        cameraPresentationOnly: true,
        cameraTelephoto: true,
        cameraKeepDistance: true,
        cameraPosition: [x, 9, z + 40],
        cameraTarget: [x, 3, z],
        cameraFollowDistance: 22.6,
        cameraFollowTargetHeight: 3.2,
        cameraFollowLead: 0.255,
        cameraAspect: 16 / 9,
        cameraFov: 48.6,
        radius: feather,
      });
    }
  }
}
export const ease = (a, b, from, to) => (s) => lerp(from, to, smooth((s - a) / (b - a)));
export { Body, rad, range, lerp, smooth };

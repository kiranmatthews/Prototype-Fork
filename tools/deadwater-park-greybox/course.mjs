// The water park is laid out in metres down the centre of the flume (s), right
// of it (u) and height above datum (y). The editor gets ordinary components.
import { Course, Relief, n2, rad, range, slim } from '../ripcord-river-greybox/kit.mjs';
import { SWITCH_OFFSET, switchPedestal } from '../../src/levels/rail-switch.ts';
import { loopPoint } from './track.mjs';
import { plan, elevation, side, summit, hoops, gate } from './path.mjs';

export const P = {
  tile: '#73c9c4',
  foam: '#c5ebde',
  porcelain: '#fff0ce',
  concrete: '#dcc5a4',
  blue: '#3b8da3',
  water: '#256685',
  deep: '#174158',
  rust: '#99524a',
  metal: '#433e55',
  black: '#252c44',
  mint: '#6ec096',
  red: '#ed4739',
  orange: '#ff8b34',
  gold: '#ffc539',
};
const BOX = 1.152;
const value = (fn, s) => (typeof fn === 'function' ? fn(s) : fn);
export class Park extends Course {
  constructor(parts, track = plan, height = elevation) {
    super(track, new Relief(130).start(-16));
    this.height = height;
    this.parts = parts;
    // Match the park camera at the foot of the giant vert. The speed
    // effect has already added six degrees by the end of the drop.
    this.rig = { camDist: 9.6, camHeight: 5.85, camPitch: 21, camFov: 60.67 };
    this.groups = [];
    this.wiring = [];
    this.poolStations = [];
    this.shots = [];
  }
  scene(name) {
    const id = (this.group = this.groups.length + 1);
    this.groups.push({ id, nm: String(id).padStart(2, '0') + ' · ' + name, editorOnly: true });
  }
  circuit(nm) {
    const id = 100 + this.wiring.length;
    this.wiring.push({ id, nm, parent: this.group });
    return id;
  }
  yaw(s) {
    return n2(((((180 - this.plan.at(s).h) % 360) + 360) % 360) - 180);
  }
  y(s) {
    return this.height(s);
  }
  thing(t, nm, s, u = 0, y = this.y(s), properties = {}) {
    this.put({ t, nm, p: this.p(s, u, 0, y), ...properties });
  }
  slab(nm, a, b, w, y, color = P.porcelain, { u = 0, d = 1.4, ...props } = {}) {
    const s = (a + b) / 2;
    this.thing('platform', nm, s, u, y - d / 2, { s: [w, d, b - a], yaw: this.yaw(s), tex: 'solid', color, ...props });
  }
  road(
    nm,
    a,
    b,
    width,
    color = P.tile,
    { height = (s, u) => this.y(s, u), closed = true, ds = 2, cols = 3, ...extra } = {}
  ) {
    // A hidden grind behind a pool parapet throws the rider outside at the end of the parapet.
    return this.ground(nm, a, b, {
      edge: s => [-1, 1].map(k => (k * value(width, s)) / 2),
      y: height,
      ds,
      cols,
      depth: 3.2,
      color,
      sideColor: P.blue,
      rims: closed ? [0, 0] : [1, 1],
      extra,
    });
  }
  guard(
    nm,
    a,
    b,
    width,
    { height = (s, u) => this.y(s, u), h = 1.1, base, color = P.deep, ends = [-1, 1], ds = 3 } = {}
  ) {
    for (const e of ends) {
      const u = s => (e * value(width, s)) / 2;
      this.wall(nm, a, b, {
        side: e,
        u,
        h,
        base,
        y: s => height(s, u(s)),
        color,
        ds,
        extra: { edgeGrinding: true },
        inner: true,
        thick: 0.67,
      });
    }
    this.bound(a, b, { sides: ends, below: 7, above: 18 });
  }
  pipeEnds(nm, a, b, width, l, h) {
    // Flat, tall containment around an open-ended pipe, out of reach
    // of the grindable coping. The same pair of lines runs over each join.
    for (const e of [-1, 1]) {
      const p = this.p(a, e * (width / 2 + 0.74), 0, l),
        q = this.p(b, e * (width / 2 + 0.74), 0, l);
      this.put({
        t: 'wallpath',
        p,
        pts: [
          [0, 0],
          [n2(q[0] - p[0]), n2(q[2] - p[2])],
        ],
        w: 1.2,
        rise: h,
        containment: true,
        invisible: true,
        nm,
      });
    }
  }
  check(s, nm, { u = 0, y, boards = true } = {}) {
    this.thing('checkpoint', nm, s, u, y, { boards });
  }
  foe(foe, nm, s, u = 0, { y, ...o } = {}) {
    this.thing('enemy', nm, s, u, y, { foe, wake: 27, range: 0.6, speed: 1.65, yaw: this.yaw(s), ...o });
  }
  stack(nm, s, u, n, { y = this.y(s), top = 'wood', ...opts } = {}) {
    for (let i = 0; i < n; i++)
      this.thing('crate', nm, s, u, y + i * BOX, { kind: i === n - 1 ? top : 'wood', ...opts });
  }
  row(nm, s, u, n, y, opts = {}) {
    for (let i = 0; i < n; i++) this.stack(nm, s + BOX * i, u, 1, { y, ...opts });
  }
  // Crates are axis-aligned even on a tight turn. March a row along
  // the inside or outside curve until the next *face* touches.
  pack(nm, s, u, columns, { base = s => this.y(s), ...opts } = {}) {
    for (const h of columns) {
      this.stack(nm, s, u, h, { y: base(s), ...opts });
      const [x, z] = this.plan.world(s, u);
      let a = s,
        b = s + 2;
      for (let i = 0; i < 12; i++) {
        const m = (a + b) / 2,
          [X, Z] = this.plan.world(m, u);
        if (Math.max(Math.abs(x - X), Math.abs(z - Z)) < BOX) a = m;
        else b = m;
      }
      s = b;
    }
  }
  trail(nm, a, b, u = 0, { base = s => this.y(s), lift = 0.95, ds = 5 } = {}) {
    this.fruit(
      range(a, b, ds).map(s => this.p(s, value(u, s), value(lift, s), value(base, s))),
      nm
    );
  }
  bar(nm, a, b, u, y, opts = {}) {
    this.rail(
      nm,
      range(a, b, 2).map(s => this.p(s, value(u, s), 0, value(y, s))),
      { color: P.gold, wobble: 0.32, ...opts }
    );
  }
  railSwitch(nm, s, bar, y, grp, floor = s => this.y(s)) {
    const u = bar - SWITCH_OFFSET.diagonal;
    this.put(switchPedestal(nm, this.p(s, u, 0, y), floor(s, u) - 0.1, this.yaw(s), P.gold, P.rust));
    this.thing('crate', nm, s, u, y, { grp, kind: 'bang' });
  }
  cue(s, { y = this.y(s), u = 0, w = 32, h = 35, d = 6 } = {}) {
    return { by: 'runner', zone: [...this.p(s, u, 0, y), w, h, d, this.yaw(s)] };
  }
  pad(nm, s, w, speed, { y = this.y(s), len = 4, u = 0, cycle = 0.25 } = {}) {
    this.thing('speedpad', nm, s, u, y + 0.05, { s: [w, 0.12, len], speed, cycle, boards: true, yaw: this.yaw(s) });
  }
  // Mark the direction at a decision. White is a roll-off, red a release,
  // amber a grind or a moving part. Paint never owns a contact surface.
  arrow(s, u = 0, { color = P.gold, size = 1, y } = {}) {
    const tips = [
      [-1.65, -1.85],
      [-0.66, -1.85],
      [0.69, 0],
      [-0.66, 1.85],
      [-1.65, 1.85],
      [-0.31, 0],
    ].map(([d, v]) => [s + d * size, u + v * size]);
    this.decal(
      'Flume chevron',
      [
        [tips[0], tips[1], tips[2], tips[5]],
        [tips[5], tips[2], tips[3], tips[4]],
      ],
      color,
      { y }
    );
  }
  stripe(s, w, color = P.red, { u = 0, y, thick = 0.54, lift = 0.05 } = {}) {
    this.decal(
      color === P.red ? 'Release stripe' : 'Pool edge',
      [
        [
          [s - thick / 2, u - w / 2],
          [s + thick / 2, u - w / 2],
          [s + thick / 2, u + w / 2],
          [s - thick / 2, u + w / 2],
        ],
      ],
      color,
      { y, lift }
    );
  }
  jump(s, w, { y, ...opts } = {}) {
    for (const d of [8, 4.7, 2, 0.36]) this.stripe(s - d, w, P.red, { y, thick: d < 1 ? 0.69 : 0.25, ...opts });
  }
  // A pool entered over its near deck and left over its far deck. Choose
  // which way the negative cross-axis points before specifying the radii.
  pool(nm, start, y, near, far, flat, width, inDeck, outDeck, color = P.tile, opts = {}) {
    const cross = start + near + flat / 2,
      end = start + near + flat + far;
    const east = this.yaw(cross) === -90;
    const pair = (a, b) => (east ? [a, b] : [b, a]);
    this.thing('vertramp', nm, cross, 0, y, {
      vkind: 'half',
      yaw: east ? 0 : 90,
      w: flat / 2,
      len: width,
      rise: Math.max(near, far),
      sideOn: true,
      wallRise: pair(near, far),
      wallDeck: pair(inDeck, outDeck),
      rails: false,
      tex: 'solid',
      color,
      ...opts,
    });
    this.slab(nm + ' · concrete base', start - inDeck, end + outDeck, width + 0.4, y - 0.08, P.deep, {
      d: 2,
      edgeGrinding: false,
    });
    this.poolStations.push({ start, y, near, far, flat, end, width, grp: this.group });
    return end;
  }
  // Match the gravity track rig on both sides of brief interruptions
  // in its contact, such as a speed pad or the ravine flight.
  trackView(nm, a, b, options) {
    const { camPitch: pitch, camDist: distance, camHeight: height } = this.rig;
    const slope = rad(pitch);
    this.view(nm, a, b, {
      heading: 0,
      pitch,
      distance: distance / Math.cos(slope),
      lift: height - distance * Math.tan(slope),
      fov: 75,
      ...options,
    });
  }
  // Still camera angles only affect the composition. The ordered spine
  // continues to own steering, including the crossing below the first bridge.
  view(
    nm,
    a,
    b,
    {
      heading = -this.yaw((a + b) / 2),
      pitch = 18,
      distance = 13,
      fov = 53,
      lift = 2,
      lead = 0,
      feather = 12,
      width = 65,
      height = 86,
      anchor = this.y((a + b) / 2),
      long = false,
    } = {}
  ) {
    const s = (a + b) / 2,
      [x, y, z] = this.p(s, 0, 0, anchor),
      t = rad(heading),
      tilt = rad(pitch),
      flat = distance * Math.cos(tilt);
    this.shots.push({
      t: 'camnode',
      nm,
      p: [x, y, z],
      s: [width, height, b - a],
      yaw: this.yaw(s),
      radius: feather,
      cameraPresentationOnly: true,
      cameraView: true,
      cameraKeepDistance: true,
      ...(long ? { cameraTelephoto: true } : {}),
      cameraFollowDistance: distance,
      cameraFollowTargetHeight: lift,
      cameraFollowLead: lead,
      cameraFov: fov,
      cameraAspect: 1.778,
      cameraTarget: [x, y, z],
      cameraPosition: [x - flat * Math.sin(t), y + distance * Math.sin(tilt), z + flat * Math.cos(t)].map(n2),
      grp: this.group,
    });
  }
  axis() {
    this.groups.push({ id: 90, nm: 'Camera spine and framing', editorOnly: true });
    this.group = 90;
    for (const p of this.openingLane) this.put({ t: 'camnode', nm: 'Vert and return chute', p, radius: 0 });
    for (const s of range(170, summit, 3.5).slice(0, -1)) {
      let y = this.y(s);
      for (const p of this.poolStations) {
        if (s < p.start || s > p.end) continue;
        const d = s < p.start + p.near ? p.start + p.near - s : Math.max(0, s - p.end + p.far);
        const r = s < p.start + p.near ? p.near : p.far;
        y = p.y + r - Math.sqrt(Math.max(0, r * r - d * d));
      }
      this.thing('camnode', 'Down the slide', s, 0, y + 0.7, { radius: 0 });
    }
    // The road is straight through all three loops. The loop frames
    // handle inversion. Do not also ask the planar camera to turn back
    // underneath each ring while the skater passes over the top.
    const entry = summit - 23,
      exit = gate + 31;
    this.thing('zone', 'Forward through the three rings', (entry + exit) / 2, 30, 0, {
      s: [104, 1, exit - entry],
      dir: 'S',
    });
    let last = summit;
    for (let i = 0; i <= 3; i++) {
      const end = hoops[i] ?? plan.length;
      for (const s of range(last, end, 4)) this.thing('camnode', 'Coaster centre', s, 20 * i, this.y(s), { radius: 0 });
      if (i < 3) {
        for (let j = 1; j < 32; j++) {
          const [x, h, z] = loopPoint(j / 32);
          this.thing('camnode', 'Inside ring ' + (i + 1), end - z, 20 * i + x, this.y(end) + h, { radius: 0 });
        }
        last = end - loopPoint(1)[2];
      }
    }
    this.put(this.shots);
    this.thing('zone', 'Across the arcade', (side[0] + side[1]) / 2, 0, 0, {
      s: [side[1] - side[0], 1, 20],
      dir: 'E',
      sideOn: true,
    });
  }
  data() {
    this.finish();
    this.axis();
    const busy = this.out
      .filter(k => ['crate', 'enemy', 'bonusplatform', 'checkpoint'].includes(k.t))
      .map(k => [k.p[0], k.p[1] + 0.8, k.p[2]]);
    const components = this.out.filter(q => {
      if (q.t !== 'wumpa') return true;
      const [x, y, z] = q.p;
      if (busy.some(([a, b, c]) => Math.hypot(a - x, b - y, c - z) < 1.42)) return false;
      busy.push(q.p);
      return true;
    });
    return {
      v: 1,
      name: 'Deadwater Park (Grey Box)',
      spawn: this.openingSpawn,
      killY: -250,
      startWarpPad: false,
      fallRecoveryDrop: 30,
      crateLayoutRevision: 1,
      sky: 'day',
      jungleStyle: 'greybox',
      greyboxColours: true,
      batchedBlocks: true,
      keepPlayFog: true,
      jungleDepthFade: false,
      cameraAirLift: 1,
      cameraLookAhead: 11,
      cameraRig: this.rig,
      trampolineCamera: { weight: 0.55, sideTilt: 15 },
      atmosphere: {
        backdrop: 'fog',
        fallbackRidges: false,
        fallbackTop: '#70b9d0',
        fallbackBottom: '#ffddb1',
        fallbackFog: '#ffdeb2',
        fogEnabled: true,
        fogNear: 82,
        fogFar: 369,
        fogColor: '#b5d6d8',
        ambientSky: '#ffefd9',
        ambientGround: '#baa1ad',
        ambientIntensity: 1.3,
        sunColor: '#ffdfb6',
        sunIntensity: 2.27,
        sunDirection: [0.5, 0.79, 0.36],
        fillColor: '#cce7ef',
        fillIntensity: 0.6,
        drawDistance: 435,
        shadowStrength: 0.66,
      },
      medalTimes: { gold: 120, silver: 155, bronze: 195 },
      groups: [...this.groups, ...this.wiring],
      // Keep the analytical contact normals through steep transitions.
      components: components.map(k => {
        const saved = slim(k);
        if (k.normals && (k.gravityTrack || k.loopRadius)) saved.normals = k.normals;
        return saved;
      }),
    };
  }
}

// Authoring coordinates for The Drumline. The game and the editor only read the JSON.
// s is metres down the river, u to the rider's right. The road passes under its own finish.
import { Relief, Course, Body, slim, range, smooth, lerp, n2 } from '../ripcord-river-greybox/kit.mjs';

import { INLET, OUTLET, plan, SIDE, straight } from './path.mjs';
import { switchPedestal, SWITCH_OFFSET } from '../../src/levels/rail-switch.ts';
export { plan, SIDE };
export const BOX = 1.152;
export const C = {
  stone: '#e7d7b5',
  side: '#936150',
  dark: '#473543',
  ink: '#302938',
  teal: '#49a69c',
  deep: '#225b67',
  river: '#348eaa',
  ice: '#83cfcb',
  gold: '#ffbd18',
  red: '#eb4533',
  spring: '#ff7339',
  bone: '#fff4cd',
};

export const sample = (keys, s) => {
  if (s <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [b, y] = keys[i],
      [a, x] = keys[i - 1];
    if (s <= b) return lerp(x, y, smooth((s - a) / (b - a)));
  }
  return keys.at(-1)[1];
};

export class River extends Course {
  constructor() {
    super(plan, new Relief(14).start(-20));
    this.groups = [];
    this.scenes = [];
    this.wires = [];
    this.notes = [];
  }
  yaw(s) {
    return n2(((((180 - plan.at(s).h) % 360) + 360) % 360) - 180);
  }
  scene(s, name) {
    this.group = this.scenes.length + 1;
    name = String(this.group).padStart(2, '0') + '  ' + name;
    this.scenes.push({ s, name, id: this.group });
    this.groups.push({ id: this.group, nm: name, editorOnly: true });
  }
  groupAt(s) {
    return this.scenes.findLast(q => q.s <= s)?.id ?? 1;
  }
  switchFor(nm) {
    const id = 100 + this.wires.length;
    this.wires.push({ id, nm });
    return id;
  }
  railSwitch(s, u, side, y, foot, nm, grp) {
    const offset = u + side * SWITCH_OFFSET.diagonal;
    this.put(switchPedestal(nm, this.p(s, offset, 0, y), foot, this.yaw(s), C.gold, C.ink));
    this.crate(s, offset, { nm, y, kind: grp ? 'bang' : 'nitrobang', grp });
  }
  // A floor can span several grades. Sloped ribbons own both the collision and its shading.
  road(nm, a, b, width, options = {}) {
    this.ground(nm, a, b, {
      y: (s, u) => this.y(s, u),
      w: width,
      depth: 3,
      sideColor: C.side,
      color: C.stone,
      ds: 1.5,
      band: 6,
      ...options,
    });
  }
  slab(nm, a, b, width, top, u = 0, color = C.stone, h = 2, extra = {}) {
    if (!straight(a, b)) {
      this.road(nm, a, b, width, {
        y: () => top,
        edge: () => [u - width / 2, u + width / 2],
        color,
        depth: h,
        extra,
        ds: 1.18,
      });
      return;
    }
    this.notes.push({ kind: 'deck', a, b, top, width, u, color, h });
    const mid = (a + b) / 2;
    this.put({
      t: 'platform',
      nm,
      p: this.p(mid, u, -h / 2, top),
      s: [width, h, n2(b - a)],
      yaw: this.yaw(mid),
      color,
      tex: 'solid',
      ...extra,
    });
  }
  object(t, nm, s, u = 0, y, extra = {}) {
    this.put({ t, nm, p: this.p(s, u, 0, y), ...extra });
  }
  check(s, nm, y) {
    this.object('checkpoint', nm, s, 0, y, { boards: true });
  }
  stack(s, u, n, nm, y, extra = {}) {
    for (let i = 0; i < n; i++) this.crate(s, u, { nm, y, lift: n2(BOX * i), ...extra });
  }
  // Crates stay square to the world. Space them by their actual touching
  // faces, even when the rail runs on a diagonal or bends sharply.
  // An array gives the stack height at each position along the row.
  row(s, u, count, nm, y, extra = {}) {
    const columns = Array.isArray(count) ? count : Array(count).fill(1);
    const across = d => (typeof u === 'function' ? u(d) : u);
    const height = d => (typeof y === 'function' ? y(d) : y);
    for (const [i, heightInBoxes] of columns.entries()) {
      this.stack(s, across(s), heightInBoxes, nm, height(s), extra);
      if (i + 1 === columns.length) break;
      const [x, z] = plan.world(s, across(s));
      let lo = s,
        hi = s + 3;
      for (let j = 0; j < 12; ++j) {
        const mid = (lo + hi) / 2,
          [a, b] = plan.world(mid, across(mid));
        if (Math.max(Math.abs(x - a), Math.abs(z - b)) < BOX) lo = mid;
        else hi = mid;
      }
      s = hi;
    }
  }
  foe(foe, nm, s, u = 0, settings = {}) {
    this.object('enemy', nm, s, u, undefined, { foe, wake: 24, range: 0.4, speed: 1, yaw: this.yaw(s), ...settings });
  }
  // A round, spring-loaded drumhead. Its actual landing surface travels with the coloured rings.
  drum(nm, s, y, radius, bounce, { u = 0, axis = 'y', amp = 0.28, phase = 0, speed = Math.PI / 2 } = {}) {
    this.notes.push({ kind: 'drum', s, y, radius, u });
    const n = 24,
      h = 2,
      m = new Body(nm);
    const ring = (r, z) =>
      Array.from({ length: n }, (_, i) => [
        radius * r * Math.cos((i * Math.PI * 2) / n),
        z,
        radius * r * Math.sin((i * Math.PI * 2) / n),
      ]);
    const band = (r0, r1, top, base, color) => {
      const inner = ring(r0, top),
        outer = ring(r1, base),
        idx = [];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        idx.push(i, j, i + n, i + n, j, j + n);
      }
      m.add([...inner, ...outer], idx, color);
    };
    const disk = [];
    for (let i = 0; i < n; i++) disk.push(0, ((i + 1) % n) + 1, i + 1);
    m.add([[0, 1, 0], ...ring(0.32, 1)], disk, C.bone);
    band(0.32, 0.69, 1, 1, C.spring);
    band(0.69, 0.74, 1, 1, C.bone);
    band(0.74, 0.92, 1, 1, C.spring);
    band(0.92, 1, 1, 1, C.red);
    const grindTopTriangles = n * 9;
    band(1, 1, 1, 0.55, C.gold);
    band(1, 0.86, 0.55, -0.65, C.red);
    band(0.86, 0.86, -0.65, -1, C.dark);
    const [{ vertices, indices, colors }] = m.emit({ origin: [0, 0, 0] });
    this.object('mover', nm, s, u, y, {
      s: [2 * radius, h, 2 * radius],
      axis,
      amp,
      speed,
      phase,
      bounce,
      vertices,
      indices,
      colors,
      grindTopTriangles,
      tex: 'solid',
      color: '#ffffff',
    });
  }
  // The coloured bar is the actual line. There is a short straight at each end for a predictable exit tangent.
  bar(nm, a, b, y, u = 0, { rimHalfWidth, ...extra } = {}) {
    const at = s => this.p(s, typeof u === 'function' ? u(s) : u, 0, typeof y === 'function' ? y(s) : y);
    this.rail(nm, range(a, b, 1.5).map(at), { color: C.gold, ...extra });
    this.notes.push({ kind: 'rail', a, b, at, rimHalfWidth });
    return at;
  }
  fruitAt(nm, a, b, step, u = 0, up = 1, y) {
    this.fruit(
      range(a, b, step).map(s =>
        this.p(
          s,
          typeof u === 'function' ? u(s) : u,
          typeof up === 'function' ? up(s) : up,
          typeof y === 'function' ? y(s) : y,
        ),
      ),
      nm,
    );
  }
  pop(s, y, u = 0) {
    this.notes.push({ kind: 'pop', s, y, u });
  }
  // Broad bands stay legible from behind as well as in profile.
  edge(s, w, y = this.y(s), jump = true, u = 0, marks = [0, 2.5, 5]) {
    this.notes.push({ kind: 'edge', s, w, y, jump, u });
    const bars = (jump ? marks : [0]).map((back, i) => {
      const b = s - back,
        a = b - (i ? 0.28 : 0.72),
        l = u - w / 2,
        r = u + w / 2;
      return [
        [a, l],
        [a, r],
        [b, r],
        [b, l],
      ];
    });
    this.decal(jump ? 'Charge and release' : 'Roll off', bars, jump ? C.red : C.bone, { y: () => y });
  }
  arrow(s, y, u = 0, color = C.gold) {
    this.decal(
      'Line up',
      [-1, 1].map(sign => [
        [s, u],
        [s - 1.7, u + 2.1 * sign],
        [s - 2.6, u + 2.1 * sign],
        [s - 0.9, u],
      ]),
      color,
      { y: () => y },
    );
  }
  lens() {
    // Keep the same 3.5 m phase on the approach even when a later turn grows.
    for (let s = -12; s < plan.length + 3.5; s += 3.5) {
      const grp = this.groupAt(s);
      this.object('camnode', 'River axis', s, 0, this.y(s) + 1, { radius: 0, grp });
    }
    const [a, b] = SIDE,
      middle = (a + b) / 2,
      span = b - a,
      [x, , z] = this.p(middle);
    this.group = this.groupAt(middle);
    this.put({ t: 'zone', p: [x, 0, z], s: [span, 1, 18], dir: 'E', sideOn: true, nm: 'Across the gorge' });
    // The two bends are still 3D. Accept Up, Right and their diagonal
    // on either arc, with ordinary lane steering and no change of axis.
    // The profile zone takes over only after the wheels face east.
    const corner = (nm, a, b) => {
      const { x: l, z: bottom } = plan.at(a);
      const { x: r, z: top } = plan.at(b);
      this.put({
        t: 'zone', nm, dir: 'E', laneTurn: true,
        p: [n2((l + r) / 2), 0, n2((top + bottom) / 2)],
        s: [n2(r - l + 16), 1, n2(bottom - top + 16)],
        grp: this.groupAt(a),
      });
    };
    corner('Round the pedal', ...INLET);
    corner('Round the answering drum', ...OUTLET);
    // One bearing from the wet landing until the rider has turned back
    // into depth. Fade only over the two approaches facing into the lens.
    // In this shot +X is always screen right, even on the way back.
    const { x: left, z: landing } = plan.at(INLET[0]);
    const { x: right, z: runway } = plan.at(OUTLET[1]);
    // End this volume before the anvils, even on the outside line.
    // Overlapping feathers can swap the winning view mid-carve.
    const south = landing + 31, north = runway - 23;
    this.put({
      t: 'camnode',
      nm: 'Around the drumworks',
      p: [n2((left + right) / 2), 0, n2((north + south) / 2)],
      s: [n2(right - left + 70), 154, n2(south - north)],
      cameraView: true,
      cameraPresentationOnly: true,
      cameraKeepDistance: true,
      cameraTelephoto: true,
      cameraPosition: [x, 11.6, z + 26.4],
      cameraTarget: [x, 3, z],
      cameraFollowDistance: 18.8,
      cameraFollowTargetHeight: 1.58,
      cameraFollowLead: 0.18,
      cameraFov: 49,
      cameraAspect: 1.778,
      radius: 22,
    });
    // The first shot holds the brow and the two closed eyes above the
    // rider. The normal chase tilt returns before the bottom of the roof.
    this.put({
      t: 'camnode',
      nm: 'The sleeping sun',
      grp: this.groupAt(0),
      p: [0, 12, -7],
      s: [76, 100, 92],
      cameraView: true,
      cameraPresentationOnly: true,
      cameraPosition: [0, 7.55, 10.2],
      cameraTarget: [0, 4.8, 0],
      cameraFollowDistance: 12.8,
      cameraFollowTargetHeight: 3.45,
      cameraFov: 57,
      cameraKeepDistance: true,
      radius: 17,
    });
    this.put({
      t: 'camnode',
      nm: 'Look up at the waking sun',
      grp: this.groupAt(0),
      p: [0, 0, -86],
      s: [72, 80, 66],
      cameraView: true,
      cameraPresentationOnly: true,
      cameraPosition: [0.76, 5.87, 12],
      cameraTarget: [0, 4.13, 0],
      cameraFollowDistance: 12.8,
      cameraFollowTargetHeight: 3.4,
      cameraFov: 59,
      cameraKeepDistance: true,
      radius: 20,
    });
    // Three-quarter views over the brass. The controls stay on the lane
    // and the high and low routes through the well have separate ceilings.
    const shot = (nm, s, y, w, h, d, azimuth, pitch, distance, lift, lead, view, feather) => {
      const [x, , z] = this.p(s),
        a = (azimuth * Math.PI) / 180,
        r = (pitch * Math.PI) / 180;
      const eye = distance * Math.cos(r);
      this.object('camnode', nm, s, 0, y, {
        s: [w, h, d],
        yaw: this.yaw(s),
        grp: this.groupAt(s),
        radius: feather,
        cameraView: true,
        cameraPresentationOnly: true,
        cameraKeepDistance: true,
        cameraFollowDistance: distance,
        cameraPosition: [n2(x - eye * Math.sin(a)), n2(y + distance * Math.sin(r)), n2(z + eye * Math.cos(a))],
        cameraTarget: [x, y, z],
        cameraFov: view,
        cameraFollowTargetHeight: lift,
        cameraFollowLead: lead,
      });
    };
    // Glance into the mill race from the high return. The dark arch seen
    // underneath is the later turn, with the vault in its right pier.
    shot('A look down the well', 298, 7, 49, 36, 72, 43, 26, 16.9, 1.63, 0, 53, 14);
    // Open the sightline to the far bank as the brass wraps across it.
    shot('The curl of the shell', 652, -14, 60, 50, 61, 74, 27, 16.4, 1.7, 0.16, 52, 24);
    // Look across both anvils from the bisector of the bend. Approach
    // the hammer on one diagonal and the Nitro on the opposite one.
    shot('Across the anvils', 1292, -13, 56, 62, 87, 89, 23.5, 14.8, 1.9, 0, 53, 17);
    // Sweep out to the side of the suspended vine so the red mark and
    // the three lids float free of one another before the pop.
    shot('Across the vine', 1805, -4, 64, 74, 52, 152, 14, 16.25, 3.05, 0.22, 49, 21);
    // See past the balance needle to the target as the board banks
    // right and the batted glider leaves the line on a tangent.
    shot('A shot across the bend', 1972, -1, 76, 72, 60, 231, 13, 14.9, 1.85, 0.14, 49, 24);
    // Separate the two bars under the balance meter. Ease back behind
    // the rider once the wheels have reached the right string.
    shot('Across the switch', 2349, 11, 64, 50, 77, 181, 24, 15.1, 1.74, 0.05, 51, 24);
    // The next skin sits ten metres up. See the next pair of tusks lift
    // from the flat tongue, before taking the throw.
    shot('The staircase', 2479, 18, 65, 68, 91, 310, 10, 15.6, 3.34, 0.16, 55, 24);
    // At the crown look a little across the line. The fan and rim part in
    // the picture and the balance meter leaves the crystal in view. Stop the
    // volume above the first drum, which is on a different path below.
    const [cx, , cz] = this.p(2600);
    this.group = this.groupAt(2600);
    this.put({
      t: 'camnode',
      p: [cx, 39, cz],
      s: [117, 48, 70],
      cameraView: true,
      cameraPresentationOnly: true,
      cameraKeepDistance: true,
      cameraFollowDistance: 14,
      cameraPosition: [cx + 13, 37.9, cz - 4.5],
      cameraTarget: [cx, 34.9, cz],
      cameraFollowTargetHeight: 2.4,
      cameraFov: 53,
      cameraAspect: 1.778,
      radius: 22,
      nm: 'The rising crescent',
    });
  }
  data() {
    // A row of fruit points to a stack or a switch. Give the object itself
    // the last space, and keep the two paths down to one line as they merge.
    const occupied = this.out
      .filter(q => ['crate', 'checkpoint', 'enemy', 'bonusplatform'].includes(q.t))
      .map(({ p: [x, y, z], t }) => [x, y + (t === 'crate' ? BOX / 2 : 0.92), z]);
    const components = this.out.filter(({ t, p }) => {
      if (t !== 'wumpa') return true;
      if (occupied.some(([x, y, z]) => Math.hypot(x - p[0], y - p[1], z - p[2]) < 1.5)) return false;
      occupied.push(p);
      return true;
    });
    return {
      v: 1,
      crateLayoutRevision: 1,
      name: 'Tribal Run (Grey Box)',
      spawn: this.p(0, 0, 0.12),
      startWarpPad: false,
      alwaysSkate: true,
      killY: -48,
      fallRecoveryDrop: 19,
      sky: 'day',
      jungleStyle: 'greybox',
      greyboxColours: true,
      jungleDepthFade: false,
      batchedBlocks: true,
      keepPlayFog: true,
      cameraAirLift: 0.42,
      cameraLookAhead: 12,
      cameraRig: { camDist: 10.2, camHeight: 6.6, camPitch: 21, camFov: 56 },
      trampolineCamera: { weight: 0.4, sideTilt: 17 },
      atmosphere: {
        backdrop: 'fog',
        fallbackRidges: false,
        fallbackTop: '#8dc8d8',
        fallbackBottom: '#ffe8be',
        fallbackFog: '#e6eff4',
        fogEnabled: true,
        fogNear: 72,
        fogFar: 345,
        fogColor: '#cce6e5',
        ambientSky: '#fff6e8',
        ambientGround: '#bb99ac',
        ambientIntensity: 1.25,
        sunColor: '#ffe6bf',
        sunIntensity: 2.22,
        sunDirection: [0.61, 0.76, 0.43],
        fillColor: '#b4d7ea',
        fillIntensity: 0.59,
        drawDistance: 390,
        shadowStrength: 0.65,
      },
      medalTimes: { gold: 98, silver: 125, bronze: 165 },
      groups: [...this.groups, ...this.wires],
      components: components.map(slim),
    };
  }
}

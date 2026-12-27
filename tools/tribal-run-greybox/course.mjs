// Authoring coordinates for The Drumline. The game and the editor only read the JSON.
// s is metres down the river, u to the rider's right. The road passes under its own finish.
import { Plan, Relief, Course, Body, slim, range, smooth, lerp, n2 } from '../ripcord-river-greybox/kit.mjs';

export const plan = new Plan().go(320).go(60, -25).go(94, 50).go(60, -25).go(110)
  .go(56, 90).go(622).go(56, 90)
  .go(120).go(80, 35).go(80, -70).go(80, 35).go(120)
  .go(56, 90).go(706);
export const SIDE = [685, 1337];
export const BOX = 1.152;
export const C = {
  stone: '#e7d7b5', side: '#936150', dark: '#473543', ink: '#302938',
  teal: '#49a69c', deep: '#225b67', river: '#348eaa', ice: '#83cfcb',
  gold: '#ffbd18', red: '#eb4533', spring: '#ff7339', bone: '#fff4cd',
};

export const sample = (keys, s) => {
  if (s <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [b, y] = keys[i], [a, x] = keys[i - 1];
    if (s <= b) return lerp(x, y, smooth((s - a) / (b - a)));
  }
  return keys.at(-1)[1];
};

export class River extends Course {
  constructor() {
    super(plan, new Relief(0).start(-20));
    this.groups = [];
    this.scenes = [];
    this.wires = [];
    this.notes = [];
  }
  scene(s, name) {
    this.group = this.scenes.length + 1;
    this.scenes.push({ s, name, id: this.group });
    this.groups.push({ id: this.group, nm: name, editorOnly: true });
  }
  groupAt(s) { return this.scenes.findLast(q => q.s <= s)?.id ?? 1; }
  switchFor(nm) {
    const id = 100 + this.wires.length;
    this.wires.push({ id, nm });
    return id;
  }
  // A floor can span several grades. Sloped ribbons own both the collision and its shading.
  road(nm, a, b, width, options = {}) {
    this.ground(nm, a, b, { y: (s, u) => this.y(s, u), w: width, depth: 3, sideColor: C.side,
      color: C.stone, ds: 1.5, band: 6, ...options });
  }
  slab(nm, a, b, width, top, u = 0, color = C.stone, h = 2, extra = {}) {
    this.notes.push({ kind: "deck", a, b, top, width, u, color, h });
    const mid = (a + b) / 2;
    this.put({ t: 'platform', nm, p: this.p(mid, u, -h / 2, top), s: [width, h, n2(b - a)],
      yaw: this.yaw(mid), color, tex: 'solid', ...extra });
  }
  object(t, nm, s, u = 0, y, extra = {}) {
    this.put({ t, nm, p: this.p(s, u, 0, y), ...extra });
  }
  check(s, nm, y) { this.object('checkpoint', nm, s, 0, y, { boards: true }); }
  stack(s, u, n, nm, y, extra = {}) {
    for (let i = 0; i < n; i++) this.crate(s, u, { nm, y, lift: n2(BOX * i), ...extra });
  }
  row(s, u, n, nm, y, extra = {}) {
    for (let i = 0; i < n; i++) this.crate(s + BOX * i, u, { nm, y, ...extra });
  }
  foe(foe, nm, s, u = 0, settings = {}) {
    this.object('enemy', nm, s, u, undefined, { foe, wake: 24, range: .4, speed: 1, yaw: this.yaw(s), ...settings });
  }
  // The spout starts on approach, so stopping long before a gap never consumes the tell.
  breach(s, y, water, wake) {
    this.object('enemy', 'Breach in the gap', s, 0, y, { foe: 'leaper', range: .35,
      amp: n2(y - water), wake, yaw: this.yaw(s) });
  }
  // A round, spring-loaded drumhead. Its actual landing surface travels with the coloured rings.
  drum(nm, s, y, radius, bounce, { u = 0, axis = 'y', amp = .28, phase = 0, speed = Math.PI / 2 } = {}) {
    this.notes.push({ kind: "drum", s, y, radius });
    const n = 24, h = 2, m = new Body(nm);
    const ring = (r, z) => Array.from({ length: n }, (_, i) =>
      [radius * r * Math.cos(i * Math.PI * 2 / n), z, radius * r * Math.sin(i * Math.PI * 2 / n)]);
    const band = (r0, r1, top, base, color) => {
      const inner = ring(r0, top), outer = ring(r1, base), idx = [];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        idx.push(i, j, i + n, i + n, j, j + n);
      }
      m.add([...inner, ...outer], idx, color);
    };
    const disk = [];
    for (let i = 0; i < n; i++) disk.push(0, (i + 1) % n + 1, i + 1);
    m.add([[0, 1, 0], ...ring(.32, 1)], disk, C.bone);
    band(.32, .69, 1, 1, C.spring);
    band(.69, .74, 1, 1, C.bone);
    band(.74, .92, 1, 1, C.spring);
    band(.92, 1, 1, 1, C.red);
    const grindTopTriangles = n * 9;
    band(1, 1, 1, .55, C.gold);
    band(1, .86, .55, -.65, C.red);
    band(.86, .86, -.65, -1, C.dark);
    const [{ vertices, indices, colors }] = m.emit({ origin: [0, 0, 0] });
    this.object('mover', nm, s, u, y, { s: [2 * radius, h, 2 * radius], axis, amp, speed, phase, bounce,
      vertices, indices, colors, grindTopTriangles, tex: 'solid', color: '#ffffff' });
  }
  // The coloured bar is the actual line. There is a short straight at each end for a predictable exit tangent.
  bar(nm, a, b, y, u = 0, extra = {}) {
    const at = s => this.p(s, typeof u === 'function' ? u(s) : u, 0, typeof y === 'function' ? y(s) : y);
    this.rail(nm, range(a, b, 1.5).map(at), { color: C.gold, ...extra });
    this.notes.push({ kind: "rail", a, b, at });
    return at;
  }
  fruitAt(nm, a, b, step, u = 0, up = 1, y) {
    this.fruit(range(a, b, step).map(s => this.p(s, typeof u === 'function' ? u(s) : u,
      typeof up === 'function' ? up(s) : up, typeof y === 'function' ? y(s) : y)), nm);
  }
  pop(s, y) {
    this.notes.push({ kind: 'pop', s, y });
  }
  // Broad bands stay legible from behind as well as in profile.
  edge(s, w, y = this.y(s), jump = true, u = 0) {
    this.notes.push({ kind: "edge", s, w, y, jump, u });
    const bars = (jump ? [0, 2.5, 5] : [0]).map((back, i) => {
      const b = s - back, a = b - (i ? .28 : .72), l = u - w / 2, r = u + w / 2;
      return [[a, l], [a, r], [b, r], [b, l]];
    });
    this.decal(jump ? 'Charge and release' : 'Roll off', bars, jump ? C.red : C.bone, { y: () => y });
  }
  arrow(s, y, u = 0, color = C.gold) {
    this.decal('Line up', [-1, 1].map(sign => [[s, u], [s - 1.7, u + 2.1 * sign],
      [s - 2.6, u + 2.1 * sign], [s - .9, u]]), color, { y: () => y });
  }
  river(a, b, y) {
    // The visible sheet and the pit are at the same height.
    for (let i = 0, cuts = range(a, b, 45); i < cuts.length - 1; i++) {
      const lo = cuts[i], hi = cuts[i + 1], mid = (lo + hi) / 2;
      this.object('pit', 'River contact', mid, 0, y, { s: [75, 1, n2(hi - lo + 3)], yaw: this.yaw(mid), invisible: true, grp: this.groupAt(mid) });
    }
  }
  lens() {
    for (const s of range(-12, plan.length, 5)) {
      const grp = this.groupAt(s);
      this.object('camnode', 'River axis', s, 0, this.y(s) + 1, { radius: 0, grp });
    }
    const [a, b] = SIDE, middle = (a + b) / 2, span = b - a, [x, , z] = this.p(middle);
    this.group = this.groupAt(middle);
    this.put({ t: 'zone', p: [x, 0, z], s: [span, 1, 12], dir: 'E', sideOn: true, nm: 'Across the gorge' });
    this.put({ t: 'camnode', p: [x, 0, z], s: [span, 165, 68], cameraView: true,
      cameraPresentationOnly: true, cameraKeepDistance: true, cameraTelephoto: true,
      cameraPosition: [x, 14, z + 51], cameraTarget: [x, 3, z], cameraFollowDistance: 52,
      cameraFov: 22, cameraAspect: 1.778, radius: 24, nm: 'Drumworks in profile' });
    // At the crown look a little across the line. The two rims separate in
    // the picture and the balance meter leaves the crystal in view. Stop the
    // volume above the first drum, which is on a different path below.
    const [cx, , cz] = this.p(2492);
    this.group = this.groupAt(2492);
    this.put({ t: 'camnode', p: [cx, 26, cz], s: [150, 39, 44], cameraView: true,
      cameraPresentationOnly: true, cameraKeepDistance: true, cameraFollowDistance: 14,
      cameraPosition: [cx + 13, 25.5, cz - 4.5], cameraTarget: [cx, 22.5, cz], cameraFollowTargetHeight: 2.4,
      cameraFov: 53, cameraAspect: 1.778, radius: 12, nm: 'Two rims under the crystal' });
  }
  data() {
    // A row of fruit points to a stack or a switch. Give the object itself
    // the last space, and keep the two paths down to one line as they merge.
    const occupied = this.out.filter(q => ['crate', 'checkpoint', 'enemy', 'bonusplatform'].includes(q.t))
      .map(({ p: [x, y, z], t }) => [x, y + (t === 'crate' ? BOX / 2 : .92), z]);
    const components = this.out.filter(({ t, p }) => {
      if (t !== 'wumpa') return true;
      if (occupied.some(([x, y, z]) => Math.hypot(x - p[0], y - p[1], z - p[2]) < 1.5)) return false;
      occupied.push(p);
      return true;
    });
    return {
      v: 1, crateLayoutRevision: 1, name: 'Tribal Run (Grey Box)', spawn: this.p(0, 0, .12),
      startWarpPad: false, alwaysSkate: true, killY: -48, fallRecoveryDrop: 19,
      sky: 'day', jungleStyle: 'greybox', greyboxColours: true, jungleDepthFade: false, batchedBlocks: true,
      keepPlayFog: true, cameraAirLift: .42, cameraLookAhead: 8,
      cameraRig: { camDist: 10.2, camHeight: 6.6, camPitch: 21, camFov: 56 },
      trampolineCamera: { weight: .74, sideTilt: 18 },
      atmosphere: { backdrop: 'fog', fallbackRidges: false, fallbackTop: '#8dc8d8', fallbackBottom: '#ffe8be',
        fallbackFog: '#eaebd2', fogEnabled: true, fogNear: 72, fogFar: 315, fogColor: '#c9e1d8',
        ambientSky: '#fff7e8', ambientGround: '#b4a0a1', ambientIntensity: 1.22, sunColor: '#ffe6bf',
        sunIntensity: 2.22, sunDirection: [.55, .78, -.45], fillColor: '#b4d7ea', fillIntensity: .59,
        drawDistance: 340, shadowStrength: .65 },
      medalTimes: { gold: 98, silver: 125, bronze: 165 },
      groups: [...this.groups, ...this.wires], components: components.map(slim),
    };
  }
}

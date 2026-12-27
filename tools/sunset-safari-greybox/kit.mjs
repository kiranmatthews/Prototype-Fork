// Metres along a reach, height of the feet, offset to the right.
// The only things shared with Ripcord are the offline mesh primitives and colour packing.
import { Body, slim, shade, rad } from '../ripcord-river-greybox/kit.mjs';
export { Body, shade, rad };

export const C = {
  ground: '#f2cb8e', stone: '#d98c59', rim: '#ffe1a3', dark: '#583d51', clay: '#a45546',
  leaf: '#528976', nest: '#86dcc1', gold: '#ffbf38', orange: '#ff782f', red: '#dc4142',
  water: '#237f96', foam: '#91ebe5', falls: '#459faf', ledge: '#815060', deep: '#3c324c',
};
const grid = .96;
const round = n => Math.round(n * 1000) / 1000;

export function layout() {
  const components = [], groups = [], waterlines = [];
  let group, section, startX, startZ, east, number = 0;
  const reach = (x, z, side = false) => { startX = x; startZ = z; east = side; };
  const scene = (id, name) => {
    section = name;
    group = id;
    groups.push({ id, nm: String(id).padStart(2, '0') + ' · ' + name, editorOnly: true });
  };
  const wire = (id, nm) => { groups.push({ id, nm }); return id; };
  const p = (s, y, u = 0) => east ? [startX + s, y, startZ + u] : [startX + u, y, startZ - s];
  const size = (w, h, len) => east ? [len, h, w] : [w, h, len];
  function put(part) {
    const c = { grp: group, ...part };
    components.push(c);
    return c;
  }
  function add(t, nm, s, y, u = 0, extra) { return put({ t, nm, p: p(s, y, u), ...extra }); }
  function emit(body, props) { for (const part of body.emit(props)) put(slim(part)); }
  function deck(nm, a, b, y, u = 0, w = 6, options = {}) {
    const { thick = 1.6, color = C.ground, ...props } = options;
    if (b <= a || w <= 0 || thick <= 0) throw new Error(nm);
    // Only the floors seen in profile sit behind line walls. A grind on their long edges
    // would take him through the wall and off the line. Ordinary banks retain their edges.
    return add('platform', nm, (a + b) / 2, y - thick / 2, u, {
      s: size(w, thick, b - a), tex: 'solid', color, ...(east && { edgeGrinding: false }), ...props,
    });
  }
  function wall(nm, a, b, y0, y, u, w, color = C.dark, props) {
    return add('wall', nm, (a + b) / 2, y0, u, { s: size(w, y - y0, b - a), color, tex: 'solid', ...props });
  }
  function ledge(nm, a, b, y, u = 0, w = 6, options = {}) {
    return deck(nm, a, b, y, u, w, { color: C.nest, thick: .85, ...options });
  }
  function spring(nm, s, y, u, w, len, bounce, movement) {
    return add(movement ? 'mover' : 'trampoline', nm, s, y, u, {
      s: size(w, .36, len), color: C.orange, tex: 'solid', bounce, amp: 1.25, ...movement,
    });
  }
  function crumble(nm, s, y, u = 0, w = 5, len = 5, shake = .85) {
    return add('crumble', nm, s, y, u, { s: size(w, .8, len), shake, speed: 36, color: C.red, tex: 'solid' });
  }
  function box(nm, s, y, u = 0, kind = 'wood', extra) { return add('crate', nm, s, y, u, { kind, ...extra }); }
  // A stack makes one target in plan. A file can be run through or ground along.
  function stack(nm, s, y, u = 0, height = 2, kind = 'wood', extra) {
    for (let i = 0; i < height; i++) box(nm, s, y + i * grid, u, i === height - 1 ? kind : 'wood', extra);
  }
  function row(nm, s, y, u = 0, n = 3, extra) {
    for (let i = 0; i < n; i++) box(nm, s + (i - (n - 1) * .5) * grid, y, u, 'wood', extra);
  }
  function cache(nm, s, y, u = 0, extra) {
    row(nm, s, y, u, 2, extra); box(nm, s, y + grid, u, 'wood', extra);
  }
  function fruit(s, y, u = 0, nm = 'Trail') { return add('wumpa', nm, s, y, u); }
  function trail(...points) { for (const point of points) fruit(...point); }
  function cp(s, y, u = 0, extra) { return add('checkpoint', 'Checkpoint ' + ++number + ' · ' + section, s, y, u, extra); }
  function foe(nm, foe, s, y, u, range, speed, options) { return add('enemy', nm, s, y, u, { foe, range, speed, ...options }); }
  function breach(nm, s, height, waterY, u, range, options) {
    return foe(nm, 'leaper', s, height, u, range, 0, { amp: height - waterY, cycle: 2.8, wake: 14, ...options });
  }
  function water(a, b, y, span = 78, u = 0) {
    waterlines.push({ x: startX, z: startZ, east, a, b, y, span, u });
    // The pit and its solid waterline travel together. A fallen skater can be briefly invulnerable.
    add('pit', 'River · reset', (a + b) / 2, y, u, { s: size(span, 1, b - a), invisible: true });
    const surface = new Body('River · surface');
    surface.box(p((a + b) / 2, y - .22, u), size(span, .4, b - a), 0, C.water);
    emit(surface, { solid: true, lethal: true, castShadow: false });
  }
  // A thin stripe on the ground is read at speed. No collision even on the very edge.
  function stripe(s, y, u, w, color = C.rim, d = .45) {
    const at = (a, b) => p(s + a * d, y + .018, u + b * w / 2);
    emit(new Body('Edge').add([at(0, -1), at(0, 1), at(-1, 1), at(-1, -1)], [0, 2, 1, 0, 3, 2], color),
      { castShadow: false, doubleSided: true, depthBias: -1 });
  }
  function lane(s, y, u = 0, radius = 0) { add('camnode', 'Travel', s, y, u, { radius }); }
  function profile(a, b, low, high, feather = 12, fov = 21, distance = 50) {
    const mid = (a + b) / 2, y = (high + low) / 2;
    add('zone', 'East along the cliff', mid, y, 0, { s: [b - a, 1, 10], dir: 'E', sideOn: true });
    for (const u of [-1.08, 1.08]) wall('Line wall', a + 1.6, b, low - 12, high + 46, u, .6, C.dark, { invisible: true, containment: true });
    frame(a, b, low, high, feather, fov, distance);
  }
  function frame(a, b, low, high, feather = 12, fov = 21, distance = 50, lead = .32, height = 2.1) {
    const mid = (a + b) / 2, y = (high + low) / 2;
    const pitch = rad(8);
    add('camnode', 'Long lens', mid, y, 0, {
      s: [b - a, high - low + 120, 2 * feather + 14], cameraView: true, cameraPresentationOnly: true,
      cameraKeepDistance: true, cameraTelephoto: true, cameraFov: fov, cameraAspect: 16 / 9,
      cameraTarget: p(mid, y), cameraPosition: p(mid, y + distance * Math.sin(pitch), distance * Math.cos(pitch)),
      cameraFollowTargetHeight: height, cameraFollowLead: lead, cameraFollowDistance: distance, radius: feather,
    });
  }
  // Show the split or the plunge while there is still ground to stop on.
  // The heading and controls stay with the river.
  function forkShot(a, b, y, height, distance, tilt, name = 'Look up to the nest') {
    const s = (a + b) * .5, turn = rad(tilt);
    add('camnode', name, s, y, 0, {
      cameraView: true, cameraPresentationOnly: true, cameraKeepDistance: true,
      cameraFollowDistance: distance, cameraFollowTargetHeight: height, cameraFov: 59, cameraAspect: 16 / 9,
      cameraPosition: p(s - distance * Math.cos(turn), y + height + distance * Math.sin(turn)),
      cameraTarget: p(s, y + height), s: [50, 85, b - a], radius: 11,
    });
  }
  function finish() {
    const data = {
      v: 1, name: 'Sunset Safari (Grey Box)', spawn: [0, .12, 0], killY: -160, startWarpPad: false,
      hugeDropBail: false, sky: 'sunset', jungleStyle: 'greybox', jungleDepthFade: false,
      greyboxColours: true, batchedBlocks: true, keepPlayFog: true,
      cameraRig: { camDist: 9.6, camHeight: 6.5, camPitch: 22, camFov: 59 }, cameraAirLift: 1, cameraLookAhead: 4,
      trampolineCamera: { weight: .6, sideTilt: 14 },
      atmosphere: {
        backdrop: 'fog', fallbackRidges: false, fallbackTop: '#9c7191', fallbackBottom: '#ffcc83',
        fallbackFog: '#f8b782', fogEnabled: true, fogColor: '#f9ad80', fogNear: 43, fogFar: 220,
        ambientSky: '#f5efff', ambientGround: '#bb9293', ambientIntensity: 1.3,
        sunDirection: [-.48, .72, .45], sunColor: '#ffdfb8', sunIntensity: 2.05, fillColor: '#dbe9ff',
        fillIntensity: .57, shadowStrength: .72, drawDistance: 295,
      },
      medalTimes: { gold: 260, silver: 310, bronze: 390 }, groups, components,
    };
    return JSON.parse(JSON.stringify(data, (_key, v) => typeof v === 'number' ? round(v) : v));
  }
  return {
    parts: components, waterlines, reach, scene, wire, p, size, add, emit, deck, wall, ledge, spring, crumble, box, stack, row,
    cache, fruit, trail, cp, foe, breach, water, stripe, lane, frame, forkShot, profile, finish
  };
}

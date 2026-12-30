// Puts the verses one after the other and round them what the whole course has once: the view, the line, the lava, the mountain, the level's head.
//
// `scenes` are the files of verses/ in the order of their names: 01 to 19 climb the first line (z = 0), 20 to 29 hang under the kite, 30 and on lie
// on the second line, where the kite lets go. A verse exports `name`, `build(v)`, which returns `v.end(x, y)`, and `ride(b, m, how)`, what the
// scripted hands do in it; a flight exports `name`, `build(k)` and `ride(b, m, how)` (see kite.mjs).
import { GR, GROUPS, Verse, r } from './parts.mjs';
import { ATMOSPHERE, deep, glow, mountain, night, pillars, seams, terraces } from './night.mjs';
import { Flight, KitePath, kiteRoute } from './kite.mjs';

export const LEVEL_ID = 'guptus-eruptus-greybox';
/** The side view: a lens of 18 degrees from 52 m away, looking down on him by six. It shows 29 m by 16.4. He stands a little left of its middle, always by the same: so 19 m of it lie ahead of him, and from the near lip of a crater he sees the fire in it and the far lip as well. */
const LENS = { fov: 18, distance: 52, pitch: 6, lead: .3 }, UP = r(LENS.distance * Math.sin(LENS.pitch * Math.PI / 180)), OUT = r(LENS.distance * Math.cos(LENS.pitch * Math.PI / 180));

/** A side view over a line from x0 to x1: one zone, one view that comes in over its first and last `feather` metres, and from w0 to w1 two walls nobody sees, which only keep him on the line. */
function sideView(add, { x0, x1, y, z, tall, feather, nm, walls }) {
  const mid = r((x0 + x1) / 2), span = r(x1 - x0);
  add({ t: 'zone', p: [mid, 0, z], s: [span, 1, 12], dir: 'E', sideOn: true, grp: GR.camera, nm: `${nm}: the line` });
  for (const [side, w0, w1] of walls) add({ t: 'wall', p: [r((w0 + w1) / 2), r(y - 40), r(z + side * .83)], s: [r(w1 - w0), r(tall + 80), .6], invisible: true, containment: true, grp: GR.camera, nm: `${nm}: keeps him on the line` });
  add({ t: 'camnode', p: [mid, r(y + 6), z], s: [span, r(2 * tall + 160), 2 * feather + 16], cameraView: true, cameraPresentationOnly: true, cameraKeepDistance: true, cameraTelephoto: true,
    cameraPosition: [mid, r(y + 3.4 + UP), r(z + OUT)], cameraTarget: [mid, r(y + 3.4), z], cameraFollowDistance: LENS.distance, cameraFollowLead: LENS.lead, cameraFov: LENS.fov, cameraAspect: r(16 / 9), radius: feather, grp: GR.camera, nm: `${nm}: the long lens` });
}

/** Seconds on the stopwatch. The scripted ride shows 94 of its 163, because every numbered box stops the watch for a while. */
const MEDALS = { gold: 110, silver: 135, bronze: 170 };

/** `scenes`: [{ key: '01-name', module }]. `only`: keys to build, each where it stands in the whole course (what is left out is still measured). */
export function assemble(scenes, { only, name = 'Guptus Eruptus (Grey Box)', medals = MEDALS } = {}) {
  const parts = [], groups = GROUPS.map((nm, i) => ({ id: i + 1, nm, editorOnly: true })), add = c => parts.push(c), group = nm => { const id = groups.length + 1; groups.push({ id, nm }); return id; };
  const wants = key => !only || only.some(k => key.startsWith(k)), number = key => Number(key.slice(0, 2)), climb = scenes.filter(s => number(s.key) < 20), flights = scenes.filter(s => number(s.key) >= 20 && number(s.key) < 30), last = scenes.filter(s => number(s.key) >= 30);
  const plan = { scenes: [], cps: 0, path: null }, pools = [[], []];
  const lay = (list, from, z, row) => { let { x, y } = from; for (const { key, module, fruit } of list) {
    const v = new Verse(key, { x, y, z, lava: module.lava ?? -4, group }), end = module.build(v), put = wants(key); if (fruit) v.fruit(...fruit); if (put) for (const c of v.parts) add(c);
    plan.scenes.push({ key, name: module.name ?? key, x0: x, y0: y, z0: z, x1: end.x, y1: end.y, marks: v.marks, cps: put ? v.cp : 0, first: plan.cps + 1, built: put, ride: module.ride }); if (put) plan.cps += v.cp;
    pools[row].push({ x0: x, x1: end.x, y: v.Y(v.lavaY) }); ({ x, y } = end); } return { x, y }; };
  const top = lay(climb, { x: 0, y: 0 }, 0, 0); plan.top = top;
  // --- the kite, from the end of the climb into the picture
  let far = null;
  if (flights.length) {
    const path = new KitePath(); let from = { x: top.x, y: top.y, z: 0, s: 0 };
    for (const { key, module, fruit } of flights) { const k = new Flight(key, path, from, { group }), end = module.build(k), put = wants(key); if (fruit) k.fruit(...fruit); if (put) for (const c of k.parts) add(c); plan.scenes.push({ key, name: module.name ?? key, kite: true, s0: from.s, s1: end.s, x0: from.x, y0: from.y, z0: from.z, x1: end.x, y1: end.y, marks: k.marks, cps: put ? k.cp : 0, first: plan.cps + 1, built: put, ride: module.ride }); if (put) plan.cps += k.cp; from = end; }
    plan.path = path; plan.route = kiteRoute(path); far = from;
  }
  const start = far ? { x: far.x, y: far.y } : top, z = far ? far.z : 0; plan.far = { ...start, z }; const end = last.length ? lay(last, start, z, far ? 1 : 0) : start; plan.finish = { ...end, z };
  // --- the whole course once
  const alone = far ? top.x : end.x;
  sideView(add, { x0: -44, x1: r(alone + (far ? 34 : 40)), y: 0, z: 0, tall: r(Math.max(top.y, end.y) + 30), feather: 26, nm: 'The climb', walls: [[-1, -20, r(alone + (far ? -2.6 : 30))], [1, -20, r(alone + (far ? -2.6 : 30))]] });
  if (far && last.length) sideView(add, { x0: r(start.x - 40), x1: r(end.x + 40), y: r(Math.min(start.y, end.y)), z, tall: r(Math.abs(end.y - start.y) + 40), feather: 26, nm: 'The rim', walls: [[-1, r(start.x - 24), r(end.x + 30)], [1, r(start.x + 10.6), r(end.x + 30)]] });
  // (the lane of the rest: always north, into the picture, whatever he does)
  for (const q of [40, -40, (far?.z ?? -200) - 80]) add({ t: 'camnode', p: [r(top.x), r(top.y), r(q)], radius: 0, grp: GR.camera });
  // Past either end of a line its lava goes on for as far as the picture reaches, and kills there as well: nobody ever goes through lava that is only drawn.
  const goesOn = (row, west, east, at) => { const [first, last] = [row[0], row.at(-1)]; for (const [a, b, y] of [[first.x0 - west, first.x0, first.y], [last.x1, last.x1 + east, last.y]]) add({ t: 'pit', p: [r((a + b) / 2), r(y - .25), at], s: [r(b - a), 1, 6.4], invisible: true, grp: GR.lava, nm: 'Lava, past the end of the line' }); first.x0 -= west; last.x1 += east; };
  const floors = pools[0]; if (floors.length) { goesOn(floors, 60, 40, 0); for (const c of terraces(floors)) add(c); }
  if (pools[1].length) { goesOn(pools[1], 40, 60, z); for (const c of terraces(pools[1], { z, faded: true, under: 118 })) add(c); } // (from the kite its lava would hang in the night as thin red lines)
  const height = x => { const k = plan.scenes.find(k => !k.kite && k.z0 === 0 && x <= k.x1) ?? plan.scenes.findLast(k => !k.kite && k.z0 === 0); return k ? k.y0 + (k.y1 - k.y0) * Math.max(0, Math.min(1, (x - k.x0) / (k.x1 - k.x0 || 1))) : 0; };
  for (const c of pillars({ x0: -40, x1: r(far ? top.x - 330 : top.x), height })) add(c); // (none where he flies)
  if (far) for (const c of deep({ x0: r(top.x - 1500), x1: r(top.x + 1700), z0: -52, z1: r(z - 419), y: r(top.y - 70) })) add(c);
  if (far) for (const c of seams({ x: r(top.x), y: r(top.y - 69.6), z0: -110, z1: r(z - 90) })) add(c);
  const mouth = [r((far ?? top).x + 30), r((far ?? top).y + 74), r(z - 420)];
  // Another volcano, far off behind the climb: it stands in the upper part of the picture from the first step to the last crater, and says where he is.
  if (far) for (const c of mountain({ at: [r(top.x / 2 + 10), 62, z - 817], size: .42, nm: 'The far volcano' })) add(c);
  // Behind the last crater the fire of the mountain itself lights up the night: he has come to where it burns.
  if (far && last.length) { const k = plan.scenes.at(-1); for (const c of glow({ at: [r((k.x0 + k.x1) / 2), r(k.y1 - 9), r(z - 70)], size: .17, step: 1.5, fog: true, nm: 'Glow behind the last crater' })) add(c); }
  for (const c of [...mountain({ at: mouth }), ...night({ centre: [r(top.x * .8), r(top.y / 2), r(z * .6)] })]) add(c);
  const level = {
    v: 1, crateLayoutRevision: 1, name, spawn: [0, .1, 0], startWarpPad: false, killY: r(-46), sky: 'night', keepPlayFog: true, jungleStyle: 'greybox', greyboxColours: true, batchedBlocks: true, jungleDepthFade: false, atmosphere: ATMOSPHERE,
    cameraRig: { camDist: 10.6, camHeight: 5, camPitch: 14, camFov: 64 }, cameraAirLift: 1, cameraLookAhead: 6, trampolineCamera: { weight: .85, sideTilt: 26 }, medalTimes: medals,
    ...(plan.route ? { kiteTow: true, kiteRoute: plan.route } : {}), groups, components: parts,
  };
  if (!parts.some(c => c.t === 'gate')) add({ t: 'gate', p: [r(end.x + 6), end.y, z], yaw: 90, grp: GR.finish, nm: 'The gate' });
  return { level, plan };
}

/** One part to a line, so that a change to the course is a change to its lines. */
export function print(level) {
  const { components, ...head } = level, lines = Object.entries(head).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`);
  return `{\n${lines.join(',\n')},\n  "components": [\n${components.map(c => `    ${JSON.stringify(c)}`).join(',\n')}\n  ]\n}\n`;
}

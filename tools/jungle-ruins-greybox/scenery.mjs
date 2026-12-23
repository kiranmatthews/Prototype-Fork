// The jungle under and between the places: one dark floor far below, and square tree crowns scattered over it. It is built last
// and reads the finished course, so no crown ever stands in the road, in the lens behind the player or in another block.
// The crowns are merged into one mesh per tile of land and shade, so a thousand of them cost a few dozen draws.
// Nothing here can be stood on or walked into: whoever falls this far is lost (the catch-all pit just above the floor).
import { C, r3 } from './kit.mjs';
const LAND = { x: [-250, 420], z: [-1130, -34], y: -14 }, TILE = 150;
const FAR = { x: [-1000, 1200], z: [-1900, -34] }; // what he only sees from the Rampart and the temple: coarser, hills in the east and the west, nothing behind the temple

export function scenery(course) {
  const [x0, x1] = LAND.x, [z0, z1] = LAND.z;
  course.box([FAR.x[0], LAND.y - 2, FAR.z[0]], [FAR.x[1], LAND.y, 14], { t: 'wall', c: C.deep, nm: 'jungle floor', solid: false }); // as far as the sea
  course.add({ t: 'pit', p: [r3((x0 + x1) / 2), LAND.y + 2, r3((z0 + z1) / 2)], s: [x1 - x0, 2, z1 - z0], invisible: true, nm: 'the end of every fall' });
  const lane = course.lane.map(c => c.p), taken = course.components.filter(c => c.s && /^(platform|wall|pit)$/.test(c.t) && !c.invisible && !(c.solid === false)).map(c => {
    const t = Math.abs(((c.yaw ?? 0) % 180)) === 90, w = t ? c.s[2] : c.s[0], d = t ? c.s[0] : c.s[2]; return [c.p[0] - w / 2, c.p[0] + w / 2, c.p[2] - d / 2, c.p[2] + d / 2];
  });
  /** How near the road comes to (x, z), and the lowest height it has there. */
  const road = (x, z) => {
    let near = Infinity, low = Infinity;
    for (let i = 1; i < lane.length; i++) {
      const [ax, ay, az] = lane[i - 1], [bx, by, bz] = lane[i], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(x - ax - dx * t, z - az - dz * t);
      near = Math.min(near, d); if (d < 34) low = Math.min(low, ay + (by - ay) * t);
    }
    return { near, low };
  };
  const tiles = new Map();
  /** One upright box, without its bottom, into the mesh of its tile. */
  const crown = (ax, ay, az, bx, by, bz, c) => {
    const i = Math.floor((ax - x0) / TILE), j = Math.floor((az - z0) / TILE), key = `${i} ${j} ${c}`; let t = tiles.get(key); if (!t) tiles.set(key, t = { x: x0 + (i + .5) * TILE, z: z0 + (j + .5) * TILE, c, v: [], ix: [] });
    const n = t.v.length / 3; for (const y of [ay, by]) for (const [x, z] of [[ax, az], [bx, az], [bx, bz], [ax, bz]]) t.v.push(r3(x - t.x), r3(y - LAND.y), r3(z - t.z));
    for (const [p, q, r, s] of [[7, 6, 5, 4], [3, 2, 6, 7], [1, 0, 4, 5], [2, 1, 5, 6], [0, 3, 7, 4]]) t.ix.push(n + p, n + q, n + r, n + p, n + r, n + s);
  };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let z = z0 + 14; z < z1 - 10; z += 25) for (let x = x0 + 14; x < x1 - 10; x += 27) {
    const w = 13 + rnd() * 12, d = 12 + rnd() * 12, cx = x + (rnd() - .5) * 12, cz = z + (rnd() - .5) * 12, { near, low } = road(cx, cz), edge = Math.max(w, d) / 2;
    const free = near - edge, top = free > 60 ? -4 + rnd() * 11 : free > 22 ? -6 + rnd() * 7 : -9 + rnd() * 3; // lower towards the road
    if (free < 7 && low < top + 12) continue;
    if (low < Infinity && top > low - 5 && free < 22) continue;
    if (taken.some(([a, b, e, f]) => cx + w / 2 + 1 > a && cx - w / 2 - 1 < b && cz + d / 2 + 1 > e && cz - d / 2 - 1 < f)) continue;
    crown(cx - w / 2, LAND.y - 1, cz - d / 2, cx + w / 2, top, cz + d / 2, rnd() < .5 ? C.jungle : C.jungle2);
    if (rnd() < .45) crown(cx - w * .3, top - .5, cz - d * .32, cx + w * .22, top + 2 + rnd() * 2.4, cz + d * .28, C.jungle);
  }
  const far = new Map(), STEP = 64; // every other column half a step on, so that no lane between them lets the sky through
  for (let z = FAR.z[0]; z < FAR.z[1] - 8; z += STEP) for (let x = FAR.x[0]; x < FAR.x[1] - 8; x += STEP) {
    const out = Math.max(x0 - x - STEP, x - x1, z0 - z - STEP); if (out < -STEP * .7) continue; // the near jungle stands there
    const w = 40 + rnd() * 26, d = 38 + rnd() * 26, odd = Math.round((x - FAR.x[0]) / STEP) % 2, cx = x + STEP / 2 + (rnd() - .5) * 10 + (Math.round((z - FAR.z[0]) / STEP) % 3 - 1) * 18, cz = Math.min(z + STEP * (odd ? 1 : .5) + (rnd() - .5) * 10, FAR.z[1] - d / 2), side = Math.max(0, (Math.abs(cx - 80) - 420) / 500), ridge = Math.min(1.25, side) ** 1.5 * (64 + 26 * Math.sin(cz / 170 + (cx > 80 ? 1.2 : 4)) + 20 * Math.sin(cz / 71 + cx / 160)), top = -4 + rnd() * 9 + ridge * (.82 + rnd() * .3), c = ridge > 34 && rnd() < .7 ? C.jungle2 : rnd() < .5 ? C.jungle : C.jungle2;
    const ax = out < 0 && cx < x0 ? Math.min(cx + w / 2, x0) - w : out < 0 && cx > x1 ? Math.max(cx - w / 2, x1) : cx - w / 2;
    const key = `${Math.floor((cx - FAR.x[0]) / 550)} ${Math.floor((cz - FAR.z[0]) / 550)} ${c}`; let t = far.get(key); if (!t) far.set(key, t = { x: cx, z: cz, c, v: [], ix: [] });
    const box = (a, b, e, f, y0, y1) => { const n = t.v.length / 3; for (const y of [y0, y1]) for (const [px, pz] of [[a, e], [b, e], [b, f], [a, f]]) t.v.push(r3(px - t.x), r3(y - LAND.y), r3(pz - t.z)); for (const [p, q, r, o] of [[7, 6, 5, 4], [3, 2, 6, 7], [1, 0, 4, 5], [2, 1, 5, 6], [0, 3, 7, 4]]) t.ix.push(n + p, n + q, n + r, n + p, n + r, n + o); };
    box(ax, ax + w, cz - d / 2, cz + d / 2, LAND.y - 1, top); if (rnd() < .5) box(ax + w * .2, ax + w * .75, cz - d * .3, cz + d * .24, top - .5, top + 2 + rnd() * 3);
  }
  for (const t of [...tiles.values(), ...far.values()]) course.add({ t: 'mesh', p: [r3(t.x), LAND.y, r3(t.z)], vertices: t.v, indices: t.ix, flatShading: true, solid: false, tex: 'solid', color: t.c, edgeGrinding: false, nm: 'tree crowns' });
}

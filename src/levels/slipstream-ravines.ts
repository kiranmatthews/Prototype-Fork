import { clamp, mix, smooth, type Point3 } from '../downhill/course';
import { blend, dice, noise, round, shade, tint, type RoadKit } from './low-road-kit';
import type { RoadScenery } from './low-road-scenery';
import { SLIPSTREAM_JUMPS as jumps, SLIPSTREAM_ROAD as road } from './slipstream-route';

const basalt = tint('#49535a'), shale = tint('#847b69'), clay = tint('#825236');
const deep = tint('#165960'), shallows = tint('#429798'), white = tint('#dbf3ef');

// A cross-cut in the mountainside. Lower the wide grid behind both faces,
// too, so no triangles span the jump underneath the riding surface.
export function cutRavine(s: number, distance: number, y: number) {
  if (distance >= 50) return y;
  for (const { lip, bank } of jumps) {
    const rim = Math.max(lip - s, s - bank);
    if (rim > 16) continue;
    const floor = road.at(bank).y - 23;
    return mix(y, Math.min(y, floor), smooth(16, 2, rim) * smooth(50, 24, distance));
  }
  return y;
}

// The side of the river can rise much higher than the launch. Use a
// separate curtain pouring over broken rock, right down to the pool.
function falls(scenery: RoadScenery, s: number, side: number, high: number, low: number, width: number) {
  const random = dice(s * 21), { x, z, heading: h } = road.at(s);
  const at = (u: number, y: number, dz: number): Point3 =>
    [x + Math.cos(h) * side * u + Math.sin(h) * dz, y, z + Math.sin(h) * side * u - Math.cos(h) * dz];
  for (let i = -3; i <= 3; i++) {
    const height = high + Math.abs(i) * 1.15 + random() * 1.8 - low;
    const f = scenery.facing(at(22 + random() * 3, low, i * width * .42), h);
    scenery.lump(scenery.facets(s, 42, 80), f, [0, 0, 0], [10, height, 7], 1, .19, s + i, up => shade(shale, .68 + up * .55));
  }
  for (let i = 0; i < 2; i++) {
    const vertices: number[] = [], indices: number[] = [], uvs: number[] = [], origin = road.place(s);
    const cols = i ? 5 : 10, rows = 16, shift = (i ? .43 : -.12) * width;
    for (let j = 0; j <= rows; j++) for (let k = 0; k <= cols; k++) {
      const t = j / rows, f = k / cols - .5, edge = Math.abs(f) * 2;
      const ripple = noise(k, j + s);
      const p = at(21 - i * 1.7 - 11 * t + ripple * .46, mix(high, low - 1, t * t) + .42 * ripple,
        shift + f * width * (i ? .42 : 1) * (1 + t * .44) + ripple * .34);
      uvs.push(round(f * width / (i ? 16 : 8) + ripple * .03), round((high - p[1]) / 13 + edge * .14));
      vertices.push(...p.map((v, a) => round(v - origin[a])));
      const n = j * (cols + 1) + k;
      if (j < rows && k < cols) indices.push(n, n + 1, n + 1 + cols, n + 1, n + 2 + cols, n + 1 + cols);
    }
    scenery.kit.add({ t: 'mesh', nm: 'Cascade', p: origin, vertices, uvs, indices, doubleSided: true,
      tex: 'waterfall-cascade', color: i ? '#cef2ed' : '#e4fffa', solid: false, castShadow: false, grp: 5 });
  }
  for (let i = 0; i < 24; i++) {
    const f = scenery.facing(at(7 + 5 * random(), low, (random() - .5) * 1.8 * width), h);
    const r = 1 + 1.9 * random();
    scenery.lump(scenery.facets(s, 12, 20), f, [0, 0, 0], [r, r * .68, r], 0, .28, i, up => shade(white, .66 + up * .26));
  }
}

// Read the actual end rings after the verges meet the coarse hillside.
// Even a small mismatch between those two grids shows sky under a bank.
function rim(kit: RoadKit, s: number) {
  const { x, z, heading } = road.at(s), sin = Math.sin(heading), cos = Math.cos(heading);
  const edge: { u: number; y: number }[] = [];
  for (const c of kit.components) {
    if (!c.smoothCollision || c.grp !== 1 && c.grp !== 3) continue;
    const v = c.vertices!;
    for (let i = 0; i < v.length; i += 3) {
      const dx = c.p[0] + v[i] - x, dz = c.p[2] + v[i + 2] - z;
      if (Math.abs(dx * sin - dz * cos) > .002) continue;
      const u = dx * cos + dz * sin;
      if (Math.abs(u) < 32) edge.push({ u, y: c.p[1] + v[i + 1] });
    }
  }
  edge.sort((a, b) => a.u - b.u);
  return edge.filter((p, i) => !i || p.u - edge[i - 1].u > .01);
}

export function buildRavines(kit: RoadKit, scenery: RoadScenery) {
  for (const { lip, bank, name, falls: cascade } of jumps) {
    const mid = (lip + bank) / 2, origin = road.place(mid), low = road.at(bank).y - 17;
    kit.add({ t: 'pit', p: [origin[0], low + 12, origin[2]], s: [40, 1, bank - lip + 18],
      yaw: kit.yaw(mid), invisible: true, grp: 4, nm: name });

    // Join the broken cliff edge to the finished road and both sewn verges.
    for (const s of [lip, bank]) {
      const vertices: number[] = [], colors: number[] = [], indices: number[] = [];
      const edge = rim(kit, s), width = edge.length;
      const tiers = [0, .045, .19, .38, .46, .77, 1];
      for (const [row, t] of tiers.entries()) for (const [j, { u, y }] of edge.entries()) {
        const n = noise(u * .56, row + s);
        const offset = (s === lip ? 1 : -1) * (t * 4 + (row ? .85 * n : 0));
        const p = road.place(s + offset, u);
        p[1] = mix(y, low - 12, t) + (row ? n * .85 : 0);
        const c = row === 0 ? clay : blend(basalt, shale, clamp(.73 - .6 * t + .48 * n));
        vertices.push(...p.map((v, a) => round(v - origin[a])));
        colors.push(...c.map(round));
        const k = row * width + j, a = k - width;
        if (row && j) indices.push(a - 1, a, k - 1, a, k, k - 1);
      }
      kit.add({ t: 'mesh', p: origin, vertices, colors, indices, tex: 'solid',
        doubleSided: true, flatShading: true, solid: false, grp: 4, nm: 'Exposed strata' });
    }

    // Fissured outcrops break up the cliff faces. Leave the view of the
    // far bank open over the water, with the falls on the opposite side.
    const random = dice(lip);
    for (const side of [-1, 1]) {
      if (cascade?.side !== side) {
        for (let s = lip - 3; s < bank + 4; s += 5) {
          const f = scenery.facing(road.place(s, side * (23 + random() * 7)), road.at(s).heading);
          f.at[1] = low - 3;
          const height = 9 + 15 * random();
          scenery.lump(scenery.facets(s, 42, 80), f, [0, 0, 0], [10, height, 7], 1, .32, s,
            (up, out) => shade(shale, .86 + .42 * up + .32 * out));
        }
      }
      for (const u of [6, 10, 14, 18, 22]) {
        const f = scenery.facing(road.place(bank - 1.1, side * u), road.at(bank).heading);
        f.at[1] = kit.bankHeight(bank, side * u) - 5.6 - random() * 5;
        scenery.lump(scenery.facets(bank, 12, 20), f, [0, 0, 0], [3, 6, 4], 0, .25, u + bank,
          up => shade(shale, .67 + .33 * up));
      }
    }

    // Cross-current, with shallows against the broken rock on each side.
    const vertices: number[] = [], colors: number[] = [], indices: number[] = [];
    for (let i = 0; i <= 12; i++) for (let j = 0; j <= 32; j++) {
      const t = i / 12, s = mix(lip - 6, bank + 6, t);
      const p = road.place(s, (j - 16) * 2.5), n = noise(i * 1.7, mid + j * .41);
      p[1] = low + n * .35;
      vertices.push(...p.map((v, a) => round(v - origin[a])));
      colors.push(...blend(deep, shallows, clamp(.34 + .77 * n + .7 * Math.abs(2 * t - 1))).map(round));
      const k = i * 33 + j;
      if (i && j) indices.push(k - 34, k - 33, k - 1, k - 33, k, k - 1);
    }
    kit.add({ t: 'mesh', p: origin, vertices, colors, indices, tex: 'solid', materialStyle: 'water',
      color: '#f6fffd', emissive: '#08252b', solid: false, doubleSided: true, castShadow: false, grp: 5, nm: 'Plunge pool' });
    if (cascade) falls(scenery, mid, cascade.side, origin[1] + cascade.high, low, cascade.width);
  }
}

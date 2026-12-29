import { mix, type Point3 } from '../downhill/course';
import { blend, noise, round, shade, tint, type RoadKit } from './low-road-kit';
import { SLIPSTREAM_FINISH as finish, SLIPSTREAM_ROAD as road, SLIPSTREAM_TUNNELS as tunnels } from './slipstream-route';

// Sections across a fracture in the rock. Leave the full width of the dirt
// and both grinding edges clear under the lowest part of the overhang.
const opening = [[-8, -4], [-7.6, 3], [-7.3, 7.8], [-4.8, 10.5], [-1, 11.8],
  [3.8, 11], [6.9, 8.6], [8.1, 4], [7.6, -4]];
const hillside = [[-23, -13], [-22, 5], [-17, 12], [-11, 17], [-3, 18.5],
  [7, 17], [16, 14], [21, 7], [23, -13]];
const slate = tint('#54595f'), shale = tint('#928879'), moss = tint('#71806b');

export function buildTunnels(kit: RoadKit) {
  // The finish is framed by a short freestanding rock arch.
  for (const { from, to } of [...tunnels, { from: finish, to: finish + 6 }]) {
    const count = Math.ceil((to - from) / 3.5), origin = kit.point(from);
    const inside: Point3[][] = [], outside: Point3[][] = [];
    for (let i = 0; i <= count; i++) {
      const s = mix(from, to, i / count);
      inside.push(opening.map(([u, y], j) => road.place(s,
        u + .94 * noise(s * .16, j), y + 1.24 * noise(s * .13, j + 8))));
      outside.push(hillside.map(([u, y], j) => road.place(s,
        u + 1.8 * noise(s * .06, j), y + 2.6 * noise(s * .09, j + 6))));
    }

    // The collision surface faces into the cave. This keeps the ceiling
    // out of ground probes on the upper pass of the loop.
    function surface(rows: Point3[][], inner: boolean) {
      const vertices: number[] = [], colors: number[] = [], indices: number[] = [];
      const width = opening.length;
      rows.forEach((row, i) => row.forEach((p, j) => {
        vertices.push(...p.map((v, k) => round(v - origin[k])));
        const high = p[1] - road.at(mix(from, to, i / (rows.length - 1))).y;
        const rock = inner ? blend(slate, shale, .35 + .32 * noise(i * .22, j * 1.3)) : high > 13 ? moss : shale;
        colors.push(...shade(rock, .98 + .44 * noise(p[0] * .3, p[2] * .26 + j)).map(round));
        if (i + 1 === rows.length || j + 1 === width) return;
        const a = i * width + j, b = a + width;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }));
      kit.add({ t: 'mesh', p: origin, vertices, colors, indices, tex: 'solid', flatShading: true,
        ...(inner ? { solidSides: true, edgeGrinding: false } : { solid: false, doubleSided: true }), grp: 10,
        nm: inner ? 'Rock ceiling and walls' : 'Rock face' });
    }
    surface(inside, true);

    // Stagger the broken slabs around the mouth, projecting over the dirt.
    function lip(i: number, way: number) {
      return opening.map(([u, y], j) => {
        const s = i ? to : from, t = .21 + .12 * noise(s, j);
        return road.place(s + way * (2.4 + 2 * noise(s * .05, j * 1.3)),
          mix(u, hillside[j][0], t), mix(y, hillside[j][1], t));
      });
    }
    surface([inside[0], lip(0, -1), ...outside, lip(count, 1), inside[count]], false);
  }
}

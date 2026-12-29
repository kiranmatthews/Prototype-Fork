import { mix, type Point3 } from '../downhill/course';
import { ROAD_HALF, noise, round, shade, tint, type RoadKit, type Tint } from './low-road-kit';
import { inStand, RoadScenery } from './low-road-scenery';
import { SLIPSTREAM_ROAD as road, SLIPSTREAM_TUNNELS as tunnels } from './slipstream-route';

// A horseshoe cut into each lower leg. Every ring is normal to the centre
// line at its own station, including the shoulders, lining and vault above it.
const arch = [[-7, -3], [-7, 6.8], [-5.9, 9.5], [-3.4, 11.6], [0, 12.3],
  [3.4, 11.6], [5.9, 9.5], [7, 6.8], [7, -3]];
const hill = [[-27, -14], [-24, 7], [-17, 13], [-9, 17], [0, 19],
  [9, 17], [17, 12], [24, 8], [27, -14]];
const concrete = tint('#8d9392'), slate = tint('#565e63'), basalt = tint('#464c50');
const ring = (s: number, lip = 0) => arch.map(([u, y]) =>
  road.place(s, u * (1 + lip / 7), y + lip * Math.max(0, (y - 6) / 6)));
const ridge = (s: number) => hill.map(([u, y], i) => road.place(s, u, y + 2.3 * noise(s * .07, i * 1.7)));

export function buildTunnels(kit: RoadKit, sun: Point3) {
  const rock = new RoadScenery(kit, { grp: 10, sun, stretch: 80 });
  function band(s: number, a: Point3[], b: Point3[], colour: Tint) {
    const pile = rock.sheet(s, (a.length - 1) * 4, (a.length - 1) * 2);
    for (let j = 1; j < a.length; j++) {
      rock.face(pile, [a[j - 1], b[j - 1], b[j], a[j]], shade(colour, 1 + noise(j * 3, s) * .14));
    }
  }
  for (const [, start, end] of tunnels) {
    // The playable inside is one inward-facing surface. In particular,
    // a ray for the deck upstairs never finds the ceiling of the tunnel.
    const origin = kit.point(start), vertices: number[] = [], colors: number[] = [], indices: number[] = [];
    const count = Math.ceil((end - start) / 3), across = arch.length;
    for (let i = 0; i <= count; i++) {
      const s = mix(start, end, i / count);
      ring(s).forEach((p, j) => {
        vertices.push(...p.map((v, k) => round(v - origin[k])));
        colors.push(...shade(j === 0 || j === across - 1 ? concrete : slate, .93 + .09 * noise(s * .12, j)).map(round));
        if (i === count || j === across - 1) return;
        const a = i * across + j, b = a + across;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      });
      if (i < count) {
        const next = mix(start, end, (i + 1) / count);
        band(s, ridge(next), ridge(s), concrete);
      }
    }
    kit.add({ t: 'mesh', p: origin, vertices, colors, indices, tex: 'solid', flatShading: true, solidSides: true,
      edgeGrinding: false, grp: 10, nm: 'Tunnel lining' });
    for (const [s, way] of [[start, -1], [end, 1]]) {
      band(s, ring(s, 1.35), ridge(s), slate);
      band(s, ring(s, 1.35), ring(s + way * 1.6, 1.35), basalt);
      band(s, ring(s + way * 1.6, 1.35), ring(s + way * 1.6), tint('#b8b5a8'));
      band(s, ring(s), ring(s + way * 1.6), basalt);
      // Line up the hazard stripes across the arch, even on a side slope.
      const lip = s + way * 1.85;
      for (const side of [-1, 1]) {
        const f = rock.facing(road.place(lip, side * 7.62), road.at(lip).heading);
        for (let k = -2; k < 6; k++) rock.box(rock.facets(s, 8, 10), f, [0, k * .68 - .14, 0],
          [1.12, .68, .42], k % 2 ? tint('#ffc14d') : tint('#303233'));
      }
    }

    // Ribs and pairs of warm markers pick out the curve through the dark.
    for (let s = start + 4; s < end - 1; s += 10) {
      band(s, ring(s), ring(s, -.28), concrete);
      band(s, ring(s, -.28), ring(s + .78, -.28), basalt);
      band(s, ring(s + .78, -.28), ring(s + .78), concrete);
      for (const side of [-1, 1]) {
        const p = road.place(s + 1.3, side * 6.78, 3.55);
        const f = rock.facing(p, road.at(s + 1.3).heading);
        rock.box(rock.facets(s, 8, 10), f, [0, 0, 0], [.55, .58, 2.8], basalt);
        const lamp = (d: number, y: number) => inStand(f, -side * .29, y, d);
        const corners = [lamp(-1.2, -.16), lamp(1.2, -.16), lamp(1.2, .16), lamp(-1.2, .16)];
        kit.add({ t: 'mesh', p, vertices: corners.flatMap(q => q.map((v, k) => round(v - p[k]))),
          indices: [0, 1, 2, 0, 2, 3], tex: 'solid', color: '#ffd790', emissive: '#ffb242',
          solid: false, doubleSided: true, castShadow: false, grp: 10, nm: 'Amber tunnel light' });
      }
      rock.chevrons(s + 3, s + 3, (road.at(s).bend > 0 ? -1 : 1) * (ROAD_HALF + .85), 1, road.at(s).bend > 0);
    }
  }
  rock.flush();
}

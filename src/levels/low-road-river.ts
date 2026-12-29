import { mix, smooth, type Point3 } from '../downhill/course';
import { blend, noise, round, tint, type RoadKit } from './low-road-kit';

/** Canyon's river. Deep in the middle and pale over the shallows, with long
 * streaks of sky and here and there one of sun. The course owns both banks. */
export function riverMesh(kit: RoadKit, from: number, to: number,
    middle: (s: number) => number, level: (s: number) => number): void {
  const DEEP = tint('#17646c'), SAND = tint('#6fa391'), SKY = tint('#8fb0d8'), GLOW = tint('#ffbf84'), FOAM = tint('#ecd9b8');
  const { course } = kit.land, rows = Math.round((to - from) / 2.5), cols = 6, piece = 100;
  for (let first = 0; first < rows; first += piece) {
    const last = Math.min(rows, first + piece), p0 = course.place(mix(from, to, first / rows)), vertices: number[] = [], normals: number[] = [], colors: number[] = [], indices: number[] = [];
    for (let i = first; i <= last; i++) for (let j = 0; j <= cols; j++) {
      const s = mix(from, to, i / rows), t = j / cols * 2 - 1, p = course.place(s, middle(s) + t * (4.2 + noise(s * .05, 3))), n: Point3 = [.16 * noise(s * .5, j * 2.1), 1, .16 * noise(s * .6 + 5, j * 1.7)], l = Math.hypot(...n);
      let c = blend(DEEP, SAND, smooth(.3, 1, Math.abs(t)));
      c = blend(c, SKY, .7 * smooth(.05, .55, noise(s * .19, j * 1.9 + 2))); c = blend(c, GLOW, .7 * smooth(.42, .75, noise(s * .33 + 9, j * 2.7)));
      if (j === 0 || j === cols) c = blend(c, FOAM, .55 + .35 * noise(s * .4, j));
      vertices.push(round(p[0] - p0[0]), round(level(s) - p0[1]), round(p[2] - p0[2])); normals.push(...n.map(v => round(v / l))); colors.push(...c.map(round));
      if (i < last && j < cols) { const a = (i - first) * (cols + 1) + j; indices.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1); }
    }
    kit.add({ t: 'mesh', p: p0.map(round) as Point3, vertices, normals, colors, indices, tex: 'solid', materialStyle: 'water', color: '#ffffff', emissive: '#0a1c22', solid: false, castShadow: false, grp: 5, nm: 'The river' });
  }
}

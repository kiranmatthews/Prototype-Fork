import { Color } from 'three';
import type { CustomComponent } from '../level';

type Point = [number, number, number];

/** The finish is a line across the whole road. Draw it in one non-contact
 * mesh, with two rows of checks and a gold border on either side. */
export function finishChequers(origin: Point, group: number, columns: number,
  point: (across: number, row: number) => Point): CustomComponent {
  const vertices: number[] = [], indices: number[] = [], colors: number[] = [];
  const inks = ['#18273b', '#fff6df', '#f8af37'].map(c => new Color(c).toArray());
  const edges = [-1.12, -1, 0, 1, 1.12];
  for (let i = 0; i < columns; i++) for (let j = 0; j < edges.length - 1; j++) {
    const k = vertices.length / 3;
    const ink = inks[j === 0 || j === 3 ? 2 : (i + j) % 2];
    for (const row of [edges[j], edges[j + 1]]) for (const col of [i, i + 1]) {
      vertices.push(...point(col * 2 / columns - 1, row));
      colors.push(...ink);
    }
    indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  return { t: 'mesh', p: origin, vertices, indices, colors, tex: 'solid', doubleSided: true,
    solid: false, castShadow: false, grp: group, nm: 'Finish chequers' };
}

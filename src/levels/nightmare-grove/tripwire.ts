import type { BufferGeometry } from 'three';
import type { CustomComponent, CustomLevelData } from '../../level';
import { GROVE_PAINTED } from '../../nightmareGrove/ground';
import { beam, Faces, railSkin, rod, rotten, rusted, v } from '../../nightmareGrove/mine';
import { join, lerp, noise3 } from '../../nightmareGrove/model';
import layout from './tripwire.json?raw';

// The board travels east. The near side of the mine is open to the lens.
// The JSON owns the four fields, rideable surfaces, boxes, signs, crosscuts
// and lights. Fit the timber bays and ironwork to them as ordinary editor meshes.
export const TRIPWIRE_CROSSING: CustomLevelData = JSON.parse(layout);
const course = TRIPWIRE_CROSSING.components;
const trim = { t: 'mesh', tex: GROVE_PAINTED, solid: false, castShadow: false } as const;
for (const c of course.filter(c => c.t === 'rail')) {
  const [x, y, z] = c.p;
  const line = c.pts!.map(([dx, dz, , dy]): [number, number, number] => [x + dx, y + (dy ?? 0), z + dz]);
  course.push({ ...trim, ...railSkin(line, { look: 'rail', soft: false, thick: .21, tone: 2, seed: x }),
    grp: 13, nm: c.nm + ' · iron' });
}

function panel(nm: string, parts: BufferGeometry[], grp = 10): void {
  const g = join(parts);
  const [x, y, z] = g.boundingBox!.getCenter(v(0, 0)).toArray();
  const rounded = (n: number) => Math.round(n * 1000) / 1000;
  const p: CustomComponent['p'] = [rounded(x), rounded(y), rounded(z)];
  g.translate(-p[0], -p[1], -p[2]);
  course.push({ ...trim, grp, nm, p, vertices: Array.from(g.getAttribute('position').array, rounded),
    colors: Array.from(g.getAttribute('color').array, n => rounded(Math.min(1, Math.max(0, n)))) });
  g.dispose();
}

// Keep the map faces free of hardware. Two battens hold each sheet just
// behind its ink, with a rusted pin through each corner.
for (const c of course.filter(c => c.grp === 8 && c.tex === 'cardboard')) {
  const [x, y, z] = c.p;
  const extent = (axis: number) => Math.max(...c.vertices!.filter((_, i) => i % 3 === axis));
  const half = extent(0), height = extent(1);
  const frame: BufferGeometry[] = [];
  for (const sign of [-1, 1]) {
    const h = y + height * sign;
    frame.push(beam(v(x - half - .13, h, z), v(x + half + .13, h, z), '#965127',
      { wide: .21, deep: .19, cut: .022, steps: 5, seed: x, paint: rotten(x) }));
    for (const end of [-1, 1]) {
      const u = x + end * (half - .22);
      frame.push(rod([v(u, h, z + .06), v(u, h, z + .13)], .075, '#352727', 6));
    }
  }
  panel('Survey · frame', frame, 8);
}

// Bay ends [x, height of soffit]. The roof rises over the clue sheets,
// opens into two storeys for the rebound and closes again over the exit.
const bays = [
  [-28, 9], [-17, 9], [-6, 9.8], [4.1, 9.6], [13, 9.8], [26, 11], [37.8, 12.5],
  [52, 11.5], [61, 14], [72.2, 14.2], [79.4, 15.8], [93, 16.7], [100.4, 16.3],
  [112, 11.6], [122.5, 9.6], [134, 9.2], [150, 10.2], [162, 10], [175, 9],
];
for (let i = 1; i < bays.length; i++) {
  const [x, h] = bays[i - 1], [end, next] = bays[i], mid = (x + end) / 2;
  const oak = (a: ReturnType<typeof v>, b: ReturnType<typeof v>, wide: number) =>
    beam(a, b, '#91603f', { wide, cut: wide * .09, steps: 3, seed: i, paint: rotten(i, .26) });
  const roof = new Faces();
  // The broken lip downstage, the overhead rock, and the unlit strata
  // beyond the side tunnels. None of the background crosses the riding lane.
  for (let k = 0; k < 8; k++) {
    const lip = (u: number, z: number) => v(lerp(x, end, u), lerp(h, next, u) + .4 * noise3(lerp(x, end, u), z), z);
    const a = k / 8, b = (k + 1) / 8;
    const l = lip(a, 3.4), r = lip(b, 3.4);
    roof.face([l, r, lip(b, -8), lip(a, -8)], '#494441', [.3, .4, 1, .9], v(0, -1));
    const crag = (p: typeof l) => v(p.x, p.y + 1.4 + noise3(p.x, 5), 4.2 + .45 * noise3(p.x, 2));
    const left = crag(l), right = crag(r);
    roof.face([l, r, right, left], '#484953', [.58, .7, .38, .25]);
    roof.face([left, right, v(r.x, 27, 3.4), v(l.x, 27, 3.4)], '#262635', [.55, .47, .04, .04]);
  }
  roof.face([v(x, -8, -34), v(end, -8, -34), v(end, 30, -34), v(x, 30, -34)], '#171a20');
  roof.face([v(x, -.06, -34), v(end, -.06, -34), v(end, -.06, -4), v(x, -.06, -4)], '#564433', 1, v(0, 1));
  // The lintels end inside their posts. Lap each pair of angled braces
  // on opposite faces so the ends cannot share a surface on a slope.
  const lintel = (u: number, front = false) =>
    v(lerp(x, end, u), lerp(h, next, u) - (front ? .25 : .55), front ? 3.17 : -4.77);
  const inset = .16 / (end - x);
  const parts = [roof.build(), oak(v(x, -.18, -4.8), v(x, h, -4.8), .59),
    oak(v(x, h - .24, -5.2), v(x, h - .24, 3.6), .56),
    oak(lintel(inset), lintel(1 - inset), .47),
    oak(lintel(inset, true), lintel(1 - inset, true), .41)];
  for (const sign of [-1, 1]) {
    const other = bays[i - 1 + sign], z = -4.73 + sign * .07;
    if (other) parts.push(oak(v(x, h - 2.8, z), v(x + 2.6 * sign, h - .6 + (other[1] - h) * 2.6 / Math.abs(other[0] - x), z), .35));
  }
  for (const y of [.36, h - 2.8, h - .98]) {
    parts.push(beam(v(x, y - .11, -4.8), v(x, y + .11, -4.8), '#727783', { wide: .68, cut: .045, paint: rusted(i) }));
  }
  // A hanging cable joins the lamp hooks. The bright, straight bars below
  // it are the only rails that can be ridden.
  for (const sag of [.54, .94]) parts.push(rod(Array.from({ length: 11 }, (_, j) => {
    const u = lerp(.06, end - x - .06, j / 10) / (end - x);
    return v(lerp(x, end, u), lerp(h, next, u) - 1.05 - sag * 4 * u * (1 - u), -4.27 - sag * .16);
  }), .042, '#241f21'));
  panel('Haulage · roof and props', parts);
  course.push({ t: 'decor', dkind: 'grovelantern', vr: 3, w: 1.45, p: [mid, (h + next) / 2 - 1.99, -4.42],
    grp: 11, scenerySolid: false, nm: 'Caged lamp' });
}

// Close the two ends of the cutaway behind the fallen columns. The floor
// stops at the physical edge of each platform.
for (const [left, right] of [[-28, -6.5], [148, 175]]) {
  const end = new Faces();
  end.face([v(left, -12, 4), v(right, -12, 4), v(right, 0, 4), v(left, 0, 4)], '#252734');
  end.face([v(left, 0, 4), v(right, 0, 4), v(right, 0, -4), v(left, 0, -4)], '#403631');
  end.face([v(left, -6, -4), v(right, -6, -4), v(right, 14, -4), v(left, 14, -4)], '#292930');
  panel('Gallery end', [end.build()]);
}

// A separate, recessed tramway behind the player makes the high and
// low passages distinct. The lower rail remains open from end to end.
for (let x = 62; x < 110; x += 6) {
  course.push({ t: 'decor', dkind: 'grovetrack', p: [x + 3, 4.24, -5.68], yaw: 90,
    grp: 9, scenerySolid: false, nm: 'Upper tramway' });
  panel('Upper tramway · trestles', [
    beam(v(x, 0, -4.44), v(x, 4.1, -4.44), '#a16e42', { wide: .37, cut: .03, paint: rotten(x) }),
    beam(v(x - .1, .58, -4.51), v(x + 3.1, 4.05, -4.51), '#976341', { wide: .24, paint: rotten(x) }),
    beam(v(x + 6.1, .58, -4.39), v(x + 2.9, 4.05, -4.39), '#976341', { wide: .24, paint: rotten(x) }),
    beam(v(x, 4, -4.46), v(x + 6, 4, -4.46), '#725741', { wide: .45, cut: .045, paint: rotten(x) }),
  ], 9);
}
// The upper siding projects out from the face of the double arch.
const pier = (x: number, u: number, z = x === u ? -4.63 : -4.49) => beam(v(x, 4, z), v(u, 7.61, z),
  '#795235', { wide: .36, cut: .04, paint: rotten(x) });
panel('Upper haulage · loading dock', [
  beam(v(80.5, 7.62, -6.25), v(91.5, 7.62, -6.25), '#806046', { wide: 4.2, deep: .5, cut: .05, paint: rotten(86) }),
  pier(82, 82), pier(82, 84.7), pier(90, 90), pier(90, 87.3),
], 9);

// The projecting upper wire has its own brackets. Keep each upright
// behind the board lane so a missed jump can roll through underneath.
for (const [x, top] of [[56, 5.55], [60, 5.55], [64.8, 6.3]]) {
  const shelf = top - .29;
  panel('Upper wire · bracket', [
    beam(v(x, -.12, -1.6), v(x, shelf, -1.6), '#805339', { wide: .27, cut: .025, paint: rotten(x) }),
    beam(v(x, shelf, -1.84), v(x, shelf, .18), '#626269', { wide: .24, deep: .18, cut: .02, paint: rusted(x) }),
    beam(v(x, shelf - 1.3, -1.6), v(x, shelf, -.18), '#805339', { wide: .19, paint: rotten(x) }),
  ], 13);
}

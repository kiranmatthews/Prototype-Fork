import type { CustomComponent } from '../level';
import { desertPlantSize, isDesertCactus, type DesertPlantKind } from '../desertPlants';
import { desertRockFooting } from '../desertGrounding';

type Point = [number, number, number];
const Z = 730, ROAD_Z = 722, DEPTH = 7, BASE = 332, TURN = -32;
export const DUSTY_START: Point = [-273, 364.12, Z];
export const DUSTY_ROAD_ENTRY = 676;

// Leave the original trail and the walls immediately around it alone. Beyond
// them, the ridge used to stand above the side camera and fill its entire view.
export function vertShelf(x: number, z: number, ground: number, trailDistance: number): number {
  if (z <= 310 || x <= -300 || x > 150) return ground;
  const ease = (t: number) => (t = Math.max(0, Math.min(1, t))) * t * (3 - 2 * t);
  const crossing = ease((z - 652) / 47) * ease((150 - x) / 139);
  const valley = ease((z - 310) / 155) * ease((-x - 14) / 32) * ease((trailDistance - 25) / 25);
  const bank = ease((z - 750) / 96) * (63 + 14 * Math.cos(x / 28) + 8 * Math.sin(z / 19 + x / 13));
  const shelf = 335 + bank + 2 * Math.cos(x / 15) + 1.4 * Math.sin(z / 8) + Math.max(0, -x - 36) * .07;
  const ridge = 294 + 12 * Math.cos(x / 29 + z / 37) + 8 * Math.sin(z / 16 - x / 39);
  const lower = ridge + (shelf - ridge) * ease((z - 631) / 68);
  const backdrop = ground + valley * Math.min(0, lower - ground);
  // Match the fixed west rim at x = -300. Widen the slope behind the
  // park, then tuck it in so the start deck and its clock stay clear.
  const width = 40 - 24 * ease((z - 610) / 90);
  const cut = backdrop + crossing * Math.min(0, shelf - backdrop);
  return ground + ease((x + 300) / width) * (cut - ground);
}

type Profile = (depth: number) => [number, number][];

// Painted timber facing on the exposed south edge. Bands follow the radius
// of the actual transition. Mitre them into the deck or stop at a shared
// spine, so neighbouring walls never draw on top of one another.
function facing(add: (c: CustomComponent) => void, name: string, profile: Profile): void {
  const front = Z + DEPTH / 2 + .03;
  const strip = (top: number, bottom: number | null, color: string, emissive: string) => {
    const a = profile(top), b = bottom === null ? a.map(([x]) => [x, BASE]) : profile(bottom);
    const vertices: number[] = [], indices: number[] = [], uvs: number[] = [];
    for (let k = 0; k < a.length; k++) {
      const i = 2 * k;
      for (const [x, y] of [a[k], b[k]]) {
        vertices.push(x, y, 0);
        uvs.push(x / 3, y / 3);
      }
      if (i) indices.push(i - 2, i - 1, i, i, i - 1, i + 1);
    }
    add({ t: 'mesh', p: [0, 0, front], vertices, indices, uvs, solid: false, castShadow: false,
      tex: bottom === null ? 'plank' : 'solid', color, emissive, nm: name + ' · fascia' });
  };
  strip(.01, .12, '#fee6aa', '#c28249');
  strip(.12, .59, '#1eacb1', '#0a5559');
  strip(.59, .72, '#fff2b5', '#ebb36b');
  strip(.72, .96, '#e4592e', '#932712');
  strip(.96, 1.12, '#613329', '#2a1215');
  strip(1.12, null, '#dc9f6c', '#492319');

  const points = profile(.35), vertices: number[] = [], indices: number[] = [];
  let next = 1;
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1], dx = points[i][0] - x, dy = points[i][1] - y, length = Math.hypot(dx, dy);
    for (; next < length; next += 2) {
      const j = vertices.length / 3;
      for (let k = 0; k < 6; k++) {
        const a = k * Math.PI / 3;
        vertices.push(x + dx * next / length + .071 * Math.cos(a), y + dy * next / length + .071 * Math.sin(a), 0);
        if (k > 1) indices.push(j, j + k - 1, j + k);
      }
    }
    next -= length;
  }
  add({ t: 'mesh', p: [0, 0, front + .018], vertices, indices, solid: false, castShadow: false,
    tex: 'solid', color: '#ffc977', emissive: '#cc8b47', nm: name + ' · brass studs' });
}

// The thin steel grind line needs to read against both rock and sky. Run a
// painted beam under it, with the same offsets at every rail node.
function stringer(points: Point[]): CustomComponent {
  const vertices: number[] = [], indices: number[] = [];
  points.forEach(([x, y, z], i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
    const yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
    const dx = .14 * Math.cos(yaw), dz = -.14 * Math.sin(yaw);
    for (const depth of [.09, .49]) vertices.push(x + dx, y - depth, z + dz, x - dx, y - depth, z - dz);
    if (!i) return;
    for (const [l, r] of [[0, 1], [1, 3], [3, 2], [2, 0]]) {
      const u = 4 * i + l, v = 4 * i + r;
      indices.push(u - 4, v - 4, u, v - 4, v, u);
    }
  });
  return { t: 'mesh', p: [0, 0, 0], vertices, indices, solid: false, doubleSided: true,
    tex: 'solid', color: '#12838a', emissive: '#063b45', nm: 'Spiral · painted stringer' };
}

/** Copings are specified by their west lip. A bare lip shares its exact
 * position with the next pipe, so a transfer always has a receiving wall. */
export function dustyVert(ground: (x: number, z: number) => number,
  box: (centre: Point, size: Point, color: string, name: string, yaw?: number) => void): CustomComponent[] {
  const parts: CustomComponent[] = [];
  const add = (c: CustomComponent) => parts.push({ grp: 3, ...c });
  const fruit = (x: number, y: number, z = Z) => add({ t: 'wumpa', p: [x, y, z] });
  const deck = (from: number, to: number, y: number, nm: string, footing = false) => {
    add({ t: 'platform', p: [(from + to) / 2, (BASE + y) / 2, Z], s: [to - from, y - BASE, DEPTH],
      tex: 'desert-sandstone', color: '#efba8c', nm });
    if (!footing) facing(add, nm, d => [[from, y - d], [to, y - d]]);
  };
  const pipe = (nm: string, west: number, top: number, flat: number, down: number, up: number,
    apron: [number, number], neighbours: [number, number]) => {
    const floor = top - down, centre = west + down + flat, east = centre + flat + up;
    deck(west - apron[0], east + apron[1], floor - .06, nm + ' · sandstone footing', true);
    add({ t: 'vertramp', p: [centre, floor, Z], len: DEPTH, vkind: 'half', sideOn: true,
      w: flat, rise: Math.max(down, up), wallRise: [down, up], wallDeck: apron,
      tex: 'pavement', color: '#ffdca5', nm });

    facing(add, nm, d => {
      const edge: [number, number][] = [];
      if (apron[0]) edge.push([west - apron[0], top - d]);
      for (const side of [-1, 1]) {
        const radius = side < 0 ? down : up, decked = side < 0 ? apron[0] : apron[1];
        // Intersection of the two offset circles at an asymmetric spine.
        const adjoiningRadius = neighbours[side < 0 ? 0 : 1];
        const join = d * (radius - adjoiningRadius) / (radius + adjoiningRadius);
        const outer = radius + d, end = decked ? Math.acos(d / outer) : Math.asin((radius + join) / outer);
        for (let i = 0; i <= 22; i++) {
          const a = end * (side < 0 ? 22 - i : i) / 22;
          edge.push([centre + side * (flat + outer * Math.sin(a)), floor + radius - outer * Math.cos(a)]);
        }
      }
      if (apron[1]) edge.push([east + apron[1], floor + up - d]);
      return edge;
    });

    // A low string follows the wheels. The pair hanging over the exit
    // marks the moment to press Jump with Right still held.
    for (const side of [-1, 1]) {
      const radius = side < 0 ? down : up;
      for (let j = 1; j <= Math.floor(radius / 1.5); j++) {
        const a = j * 1.5 / radius;
        fruit(centre + side * (flat + (radius - .85) * Math.sin(a)), floor + radius - (radius - .85) * Math.cos(a));
      }
    }
    fruit(east, floor + up + 1.5);
    fruit(east + .75, floor + up + 3.2);
    return { x: east, y: floor + up };
  };

  // Three runs up the rim. Both the copings and the bowls climb. The two
  // short roll-outs let the board settle before the next drop-in.
  deck(-281, -268, 364, 'High mesa · start');
  add({ t: 'clock', p: [-278, 364, Z], nm: 'Time trial · back of the start deck' });
  const cup = pipe('Sun cup · first spine', -264, 364, 1.75, 3.5, 4.5, [4, 0], [0, 4]);
  const perch = pipe('Sun cup · high step', cup.x, cup.y, 3.25, 4, 5.5, [0, 4], [4.5, 0]);
  deck(perch.x + 4, perch.x + 7.5, perch.y, 'First rollout');

  const split = pipe('Dry wash · fork', perch.x + 11.5, perch.y, 1.75, 4.5, 6.5, [4, 0], [0, 5]);
  const wash = pipe('Dry wash · long trough', split.x, split.y, 12.5, 5, 7.5, [0, 4], [6.5, 0]);
  for (let x = 6; x < 30; x += 3) fruit(split.x + x, split.y - 4);

  // Transfer down the receiving wall, or catch the high line from the
  // same hang. The first pitch gets it moving before the freight.
  const bar: Point = [split.x + 1.2, split.y + 2.8, Z];
  add({ t: 'rail', p: bar, pts: [[0, 0, 0, 0], [3, 0, 0, -2.6], [18, 0, 0, -4.1], [22, 0, 0, -7]],
    color: '#e49728', wobble: .55, nm: 'Wash · high grind' });
  for (const dx of [6, 8, 13, 15, 17]) {
    add({ t: 'crate', p: [bar[0] + dx, bar[1] - 2.6 - (dx - 3) / 10, Z], kind: 'wood', nm: 'Wash · rail freight' });
  }
  for (const dx of [4, 10, 11.5, 18.5]) fruit(bar[0] + dx, bar[1] - 1.6 - (dx - 3) / 10);
  const iron = '#3c424e', brass = '#e6a64a';
  const post = (x: number, top: number, z: number, base: number) => {
    const height = top - base;
    box([x, base + .06, z], [.58, .14, .54], brass, 'Base plate');
    box([x, base + height / 2, z], [.26, height, .26], iron, 'Upright');
    box([x, top, z], [.38, .18, .38], brass, 'Post collar');
  };
  post(bar[0], bar[1] - 1.2, Z - 1.5, split.y - 5);
  box([bar[0], bar[1] - 1.2, Z - .75], [.21, .2, 1.71], iron, 'Wash · crosspiece');
  box([bar[0] + 22, split.y - 4.94, Z], [.58, .14, .54], brass, 'Wash · landing plate');

  deck(wash.x + 4, wash.x + 7.5, wash.y, 'Launch into the three fins');
  const fin = pipe('Three fins · saddle', wash.x + 11.5, wash.y, 2, 5.75, 8.5, [4, 0], [0, 6.25]);
  const needle = pipe('Three fins · needle', fin.x, fin.y, 1.5, 6.25, 10, [0, 0], [8.5, 7]);
  const summit = pipe('Three fins · crown', needle.x, needle.y, 3.75, 7, 12, [0, 5], [10, 0]);
  // A missed first swing up the needle sends him back above the saddle.
  for (const h of [4.7, 6.2, 7.7]) fruit(fin.x + .15, fin.y + h);
  for (const h of [4.7, 6.2]) fruit(needle.x, needle.y + h);

  // Only the shared copings get the painted rising chevrons.
  const vertices: number[] = [], indices: number[] = [];
  for (const [{ x, y }, rise] of [[cup, 4.5], [split, 6.5], [fin, 8.5], [needle, 10]] as const) {
    for (const lift of [0, .95]) {
      const top = y - Math.sqrt(2.24 * rise + 1.26) - .55 - lift;
      const k = vertices.length / 3;
      for (const dx of [-1.65, 0, 1.65]) {
        const h = top - Math.abs(dx) * 1.12;
        vertices.push(x + dx, h, 0, x + dx, h - .44, 0);
      }
      for (const j of [k, k + 2]) indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3);
    }
  }
  add({ t: 'mesh', p: [0, 0, Z + DEPTH / 2 + .056], vertices, indices, solid: false, castShadow: false,
    tex: 'solid', color: '#ffde79', emissive: '#ec9236', nm: 'Spine · transfer marks' });
  const trestle = {
    t: 'woodpath', curve: 'corner', structureStyle: 'beach', scaffold: true, supports: true, rails: true,
    terrainSupports: false, supportDepth: 54, baySpacing: 5, spacing: .66, tex: 'plank', color: '#b99565',
    plankPalette: 'sunny-oak', polePalette: 'rustic-timber-rope', seed: 1827,
  } as const;
  add({ ...trestle, p: [summit.x + 5, summit.y, Z], pts: [[0, 0], [-71 - summit.x - 5, 0]],
    w: DEPTH, nm: 'Summit · spiral approach' });
  add({ t: 'checkpoint', p: [summit.x + 10, summit.y, Z], nm: 'Summit · spiral retry' });

  // Leave the play plane only once the board is on the descent.
  add({ t: 'zone', p: [-175, 370, Z], s: [216, 1, 6], dir: 'E', sideOn: true, nm: 'Ride east' });
  for (const side of [-1, 1]) add({ t: 'wall', p: [-176, BASE, Z + side * .83], s: [210, 90, .6],
    invisible: true, containment: true, nm: 'Vert play plane' });
  add({ t: 'wall', p: [-281.3, BASE, Z], s: [.6, 90, DEPTH], invisible: true, containment: true, nm: 'Mesa edge' });
  add({ t: 'camnode', p: [-182, 381, Z], s: [228, 62, 20], cameraView: true, cameraPresentationOnly: true,
    cameraPosition: [-182, 384.4, Z + 31], cameraTarget: [-182, 381, Z], cameraFollowDistance: 32,
    cameraKeepDistance: true, cameraTelephoto: true, cameraFov: 33.5, cameraFollowLead: .32, radius: 10,
    nm: 'Rim profile · view from the south' });
  add({ t: 'camnode', p: [-281, 364, Z], nm: 'Rim lane' });

  // Two complete turns, winding inwards as they fall. The smaller second
  // orbit brings the tangent back in line with the original timber bend.
  const towerX = -55, towerZ = ROAD_Z - 9;
  const start: Point = [-77, summit.y + .6, Z];
  const turns: Point[] = [start, [-71, start[1], Z]];
  const bottom = 356;
  for (let i = 0; i <= 96; i++) {
    const t = i / 96, a = t * Math.PI * 4, radius = 17 - 8 * t * t * (3 - 2 * t);
    turns.push([towerX + radius * Math.sin(a), start[1] - 4 - (start[1] - bottom - 5.6) * t, towerZ + radius * Math.cos(a)]);
  }
  turns.push([-43, bottom + .5, ROAD_Z]);
  add({ t: 'rail', p: start, pts: turns.map(([x, y, z]) => [x - start[0], z - Z, 0, y - start[1]]),
    curve: 'corner', color: '#e49728', wobble: .38, nm: 'Needle · spiral grind' });
  // Look down into the turns, then come back under the upper lap. The
  // volume is to the east of the side view at the approach height.
  add({ t: 'camnode', p: [-44, 392, 714], s: [58, 54, 54], yaw: 20, radius: 8,
    cameraView: true, cameraPresentationOnly: true, cameraFollowCourse: true,
    cameraPosition: [0, 9, 11], cameraTarget: [0, 0, 0], cameraFov: 61,
    cameraFollowDistance: 14, cameraKeepDistance: true, cameraFollowTargetHeight: .65,
    nm: 'Needle · over the spiral' });
  add(stringer(turns));
  for (const [i, p] of turns.entries()) {
    add({ t: 'camnode', p, nm: 'Spiral descent' });
    if (i % 3 === 1) fruit(p[0], p[1] + .96, p[2]);
    if (i < 2 || (i - 2) % 6 !== 0) continue;
    const [x, y, z] = p, dx = x - towerX, dz = z - towerZ;
    const yaw = Math.atan2(dx, dz) * 180 / Math.PI;
    box([towerX + dx / 2, y - .69, towerZ + dz / 2], [.44, .44, Math.hypot(dx, dz) + 1.6], '#824331', 'Spiral · radial beam', yaw);
    box([x, y - .47, z], [.58, .18, .78], brass, 'Spiral · saddle plate', yaw);
    box([x, y - .7, z], [.5, .5, .24], iron, 'Spiral · iron band', yaw);
  }
  add({ t: 'pit', p: [towerX, 349, towerZ], s: [79, 3, 70], invisible: true, nm: 'Below the spiral' });

  // Right and Up both follow the curving trestle. The camera swings behind
  // in the bend, with a straight run before the first boardwalk checkpoint.
  add({ t: 'zone', p: [-17, 354, 702], s: [56, 1, 58], dir: 'E', laneTurn: true, nm: 'Rim to road' });
  const turn: Point[] = [[towerX, bottom, ROAD_Z]];
  for (let i = 0; i <= 24; i++) {
    const a = i * Math.PI / 48;
    turn.push([TURN + 32 * Math.sin(a), bottom - (1 - Math.cos(a)) * 2, ROAD_Z - 32 * (1 - Math.cos(a))]);
  }
  turn.push([0, 353, 682], [0, 351, 670], [0, 350, 660]);
  const [x, y, z] = turn[0];
  add({ ...trestle, p: turn[0], pts: turn.map(q => [q[0] - x, q[2] - z, 0, q[1] - y]),
    w: 10, widths: turn.map((_, i) => i >= 25 ? 9 : 10), supportDepth: 24,
    nm: 'High trestle · out of the pipes' });
  for (const [i, p] of turn.slice(1, -1).entries()) {
    add({ t: 'camnode', p, w: i >= 24 ? 9 : 10, nm: 'Timber bend' });
    if (i % 3 === 0) fruit(p[0], p[1] + 1, p[2]);
  }

  // Reuse the canyon's own formations and planting, entirely behind play.
  for (const [x, z, h, w, yaw] of [
    [-282,708,30,12,49], [-265,699,24,10,13], [-231,706,33,14,80],
    [-216,704,25,12,35], [-178,704,25,10,61], [-156,704,32,13,20], [-149,704,25,7,35],
    [-114,704,25,8,100], [-91,704,40,15,80], [-82,698,25,8,12], [towerX,towerZ,51,11,35],
    [-188,681,45,13,50], [-196,676,38,7,12], [-156,655,60,19,86],
    [-104,679,41,12,12], [-99,678,33,6,100], [-61,672,50,12,31],
    [-219,609,86,28,71], [-133,593,72,23,122], [-83,623,75,22,45],
    [-17,766,39,17,78], [-9,771,25,8,36], [-55,797,48,19,21], [-79,784,42,12,36],
    [-95,810,54,24,93], [-30,829,52,18,74], [48,775,46,22,55], [51,713,44,20,15],
  ]) {
    const y = desertRockFooting(ground, x, z, w, w * .82, yaw);
    add({ t: 'decor', dkind: w > 18 ? 'deserthoodootwins' : w > 10 ? 'deserthoodoofluted' : 'deserthoodoocap',
      p: [x, y, z], s: [w, h, w * .82], yaw, scenerySolid: true, nm: 'Rim skyline' });
  }
  const garden = (kind: DesertPlantKind, x: number, y: number, height: number, yaw: number) =>
    add({ t: 'decor', dkind: kind, p: [x, y - .26, Z - 3], s: desertPlantSize(kind, height),
      yaw, scenerySolid: isDesertCactus(kind), nm: 'Mesa planting' });
  for (const [x, y, h] of [[-280, 364, 6], [perch.x + 4, perch.y, 4.6], [wash.x + 4, wash.y, 6.1], [summit.x + 5, summit.y, 5.1]]) {
    garden('canyonsaguaro', x, y, h, 18);
    garden('canyonpricklypear', x + 1.5, y, 2.1, 80);
    garden('canyondrygrass', x + 2.6, y, 1.2, 20);
  }
  return parts;
}

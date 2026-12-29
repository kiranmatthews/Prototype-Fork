import type { CustomComponent } from '../level';
import { desertPlantSize, isDesertCactus, type DesertPlantKind } from '../desertPlants';
import { desertRockFooting } from '../desertGrounding';

type Point = [number, number, number];
const Z = 722, DEPTH = 7, BASE = 332, TURN = -32;
export const DUSTY_START: Point = [-204, 364.12, Z];
export const DUSTY_ROAD_ENTRY = 676;

// Leave the original trail and the walls immediately around it alone. Beyond
// them, the ridge used to stand above the side camera and fill its entire view.
export function vertShelf(x: number, z: number, ground: number, trailDistance: number): number {
  if (z <= 310 || x < -300 || x > 58) return ground;
  const ease = (t: number) => (t = Math.max(0, Math.min(1, t))) * t * (3 - 2 * t);
  const crossing = ease((z - 652) / 47) * ease((x + 260) / 40) * ease((58 - x) / 43);
  const valley = ease((z - 310) / 155) * ease((x + 300) / 38) * ease((-x - 14) / 32) * ease((trailDistance - 25) / 25);
  const shelf = 335 + 2 * Math.cos(x / 15) + 1.4 * Math.sin(z / 8) + Math.max(0, -x - 36) * .07;
  const ridge = 294 + 12 * Math.cos(x / 29 + z / 37) + 8 * Math.sin(z / 16 - x / 39);
  const lower = ridge + (shelf - ridge) * ease((z - 631) / 68);
  const backdrop = ground + valley * Math.min(0, lower - ground);
  return backdrop + crossing * Math.min(0, shelf - backdrop);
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

/** Copings are specified by their west lip. A bare lip shares its exact
 * position with the next pipe, so a transfer always has a receiving wall. */
export function dustyVert(ground: (x: number, z: number) => number,
  box: (centre: Point, size: Point, color: string, name: string) => void): CustomComponent[] {
  const parts: CustomComponent[] = [];
  const add = (c: CustomComponent) => parts.push({ grp: 3, ...c });
  const fruit = (x: number, y: number, z = Z) => add({ t: 'wumpa', p: [x, y, z] });
  const deck = (from: number, to: number, y: number, nm: string, footing = false) => {
    add({ t: 'platform', p: [(from + to) / 2, (BASE + y) / 2, Z], s: [to - from, y - BASE, DEPTH],
      tex: 'desert-sandstone', color: '#efba8c', nm });
    if (!footing) facing(add, nm, d => [[from, y - d], [to, y - d]]);
  };
  const pipe = (nm: string, west: number, top: number, flat: number, down: number, up: number,
    apron: [number, number], adjoiningRadius = 0) => {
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

  deck(-212, -199, 364, 'High mesa · start');
  add({ t: 'clock', p: [-209, 364, Z], nm: 'Time trial · back of the start deck' });
  const lip = pipe('Sun cup · first drop', -195, 364, 2.5, 3.5, 3.5, [4, 5]);
  deck(lip.x + 5, -172, lip.y, 'First rollout');
  const spine = pipe('Saddle · pump up', -168, lip.y, 2, 3.5, 5.5, [4, 0], 7);
  const plunge = pipe('Saddle · deep transfer', spine.x, spine.y, 3.25, 7, 3.5, [0, 5], 5.5);
  deck(plunge.x + 5, -128, plunge.y, 'Ridge before the wash');
  const wash = pipe('Dry wash · long trough', -124, plunge.y, 11, 7, 4, [4, 5]);
  for (let x = -116; x < -95; x += 3) fruit(x, plunge.y - 6);

  // Ollie from the ridge for the high line. It falls into the same trough
  // as the roll-in, leaving room to swing up the far wall from either route.
  add({ t: 'rail', p: [-123, plunge.y + 2.4, Z], pts: [[0, 0, 0, 0], [6, 0, 0, -2.6], [20, 0, 0, -7.6]],
    color: '#e49728', wobble: .55, nm: 'Wash · high grind' });
  // The rail's own posts stop 1.2 m below the bar. Bolt them to the
  // back of the deck and trough so the inside of the pipe stays clear.
  const iron = '#3c424e', brass = '#e6a64a', rear = Z - 1.5;
  for (const [x, foot, base, height] of [[-123, -124.85, plunge.y, 1.2], [-103, -103, plunge.y - 7, .6]]) {
    const y = base + height;
    box([foot, base + .05, rear], [.58, .14, .54], brass, 'Wash · base plate');
    box([foot, base + height / 2, rear], [.23, height, .23], iron, 'Wash · rear upright');
    if (x !== foot) box([(foot + x) / 2, y, rear], [x - foot + .23, .2, .22], iron, 'Wash · rim bracket');
    box([x, y, (rear + Z) / 2], [.21, .2, Z - rear + .21], iron, 'Wash · crosspiece');
    box([x, y + .09, Z], [.26, .16, .26], brass, 'Wash · post collar');
  }
  for (let i = 0; i <= 4; i++) fruit(-117 + i * 3, plunge.y + .65 - i * 15 / 14);

  deck(wash.x + 5, -82, wash.y, 'Last launch deck');
  const ridge = pipe('Twin fins · first wall', -78, wash.y, 2.5, 4, 5, [4, 0], 8);
  const exit = pipe('Twin fins · eight metre drop', ridge.x, ridge.y, 2.75, 8, 3.5, [0, 6], 5);
  deck(exit.x + 6, TURN, exit.y, 'Runout to the timber bend');

  // Keep the entire crossing on one plane, including its high grind.
  add({ t: 'zone', p: [-126, 360, Z], s: [188, 1, 16], dir: 'E', sideOn: true, nm: 'Ride east' });
  for (const side of [-1, 1]) add({ t: 'wall', p: [-122.5, BASE, Z + side * .83], s: [181, 80, .6],
    invisible: true, containment: true, nm: 'Vert play plane' });
  add({ t: 'wall', p: [-212.3, BASE, Z], s: [.6, 80, DEPTH], invisible: true, containment: true, nm: 'Mesa edge' });
  add({ t: 'camnode', p: [-126, 363, Z], s: [222, 114, 31], cameraView: true, cameraPresentationOnly: true,
    cameraPosition: [-126, 366.4, Z + 31], cameraTarget: [-126, 363, Z], cameraFollowDistance: 32,
    cameraKeepDistance: true, cameraTelephoto: true, cameraFov: 33.5, cameraFollowLead: .32, radius: 12,
    nm: 'Rim profile · view from the south' });

  // Right and Up both follow the curving trestle. The camera swings behind
  // in the bend, with a straight run before the first boardwalk checkpoint.
  add({ t: 'zone', p: [-15, 354, 702], s: [52, 1, 58], dir: 'E', laneTurn: true, nm: 'Rim to road' });
  const turn: Point[] = [];
  for (let i = 0; i <= 24; i++) {
    const a = i * Math.PI / 48;
    turn.push([TURN + 32 * Math.sin(a), exit.y - (1 - Math.cos(a)) * 2, Z - 32 * (1 - Math.cos(a))]);
  }
  turn.push([0, 353, 682], [0, 351, 670], [0, 350, 660]);
  const [x, y, z] = turn[0];
  add({ t: 'woodpath', p: turn[0], pts: turn.map(q => [q[0] - x, q[2] - z, 0, q[1] - y]),
    w: 10, widths: turn.map((_, i) => i >= 24 ? 9 : 10), curve: 'corner', structureStyle: 'beach',
    scaffold: true, supports: true, terrainSupports: false, supportDepth: 24, rails: true, baySpacing: 5, spacing: .66,
    tex: 'plank', color: '#b99565', plankPalette: 'sunny-oak', polePalette: 'rustic-timber-rope', seed: 1827,
    nm: 'High trestle · out of the pipes' });
  add({ t: 'camnode', p: [-212, 364, Z], nm: 'Rim lane' });
  for (const [i, p] of turn.slice(0, -1).entries()) {
    add({ t: 'camnode', p, w: i >= 24 ? 9 : 10, nm: 'Timber bend' });
    if (i % 3 === 0) fruit(p[0], p[1] + 1, p[2]);
  }

  // Reuse the canyon's own formations and planting, entirely behind play.
  for (const [x, z, h, w, yaw] of [
    [-215,704,32,14,35], [-178,704,28,10,61], [-146,704,35,14,20], [-139,704,25,7,35],
    [-120,704,23,8,100], [-84,704,38,15,80], [-75,704,24,8,12], [-50,704,26,8,35],
    [-188,681,45,13,50], [-196,676,38,7,12], [-156,655,60,19,86],
    [-104,679,41,12,12], [-99,678,33,6,100], [-61,672,50,12,31],
    [-219,609,86,28,71], [-133,593,72,23,122], [-83,623,75,22,45],
  ]) {
    const y = desertRockFooting(ground, x, z, w, w * .82, yaw);
    add({ t: 'decor', dkind: w > 18 ? 'deserthoodootwins' : w > 10 ? 'deserthoodoofluted' : 'deserthoodoocap',
      p: [x, y, z], s: [w, h, w * .82], yaw, scenerySolid: true, nm: 'Rim skyline' });
  }
  const garden = (kind: DesertPlantKind, x: number, y: number, height: number, yaw: number) =>
    add({ t: 'decor', dkind: kind, p: [x, y - .26, Z - 3], s: desertPlantSize(kind, height),
      yaw, scenerySolid: isDesertCactus(kind), nm: 'Mesa planting' });
  for (const [x, y, h] of [[-211, 364, 6], [-176, lip.y, 4.6], [-131, plunge.y, 6.1], [-85, wash.y, 4.8], [-39, exit.y, 6.6]]) {
    garden('canyonsaguaro', x, y, h, 18);
    garden('canyonpricklypear', x + 1.5, y, 2.1, 80);
    garden('canyondrygrass', x + 2.6, y, 1.2, 20);
  }
  return parts;
}

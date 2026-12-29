import type { CustomComponent } from '../level';
import { desertPlantSize, isDesertCactus, type DesertPlantKind } from '../desertPlants';

type Point = [number, number, number];
const Z = 722, DEPTH = 7, BASE = 332, TURN = -32;
export const DUSTY_START: Point = [-204, 364.12, Z];
export const DUSTY_ROAD_ENTRY = 676;

// A shelf across the head of the canyon. The trestle curves out over the same
// excavation as the old launch. Leave the far ridge standing behind the pipes.
export function vertShelf(x: number, z: number, ground: number): number {
  if (z <= 652 || x < -260 || x > 58) return ground;
  const ease = (t: number) => (t = Math.max(0, Math.min(1, t))) * t * (3 - 2 * t);
  const cut = ease((z - 652) / 47) * ease((x + 260) / 40) * ease((58 - x) / 43);
  const shelf = 335 + 2 * Math.cos(x / 15) + 1.4 * Math.sin(z / 8) + Math.max(0, -x - 36) * .07;
  return ground + cut * (Math.min(shelf, ground) - ground);
}

/** Copings are specified by their west lip. A bare lip shares its exact
 * position with the next pipe, so a transfer always has a receiving wall. */
export function dustyVert(ground: (x: number, z: number) => number): CustomComponent[] {
  const parts: CustomComponent[] = [];
  const add = (c: CustomComponent) => parts.push({ grp: 3, ...c });
  const fruit = (x: number, y: number, z = Z) => add({ t: 'wumpa', p: [x, y, z] });
  const deck = (from: number, to: number, y: number, nm: string) => {
    add({ t: 'platform', p: [(from + to) / 2, (BASE + y) / 2, Z], s: [to - from, y - BASE, DEPTH],
      tex: 'desert-sandstone', color: '#efba8c', nm });
  };
  const pipe = (nm: string, west: number, top: number, flat: number, down: number, up: number,
    apron: [number, number]) => {
    const floor = top - down, centre = west + down + flat, east = centre + flat + up;
    deck(west - apron[0], east + apron[1], floor - .06, nm + ' · sandstone footing');
    add({ t: 'vertramp', p: [centre, floor, Z], len: DEPTH, vkind: 'half', sideOn: true,
      w: flat, rise: Math.max(down, up), wallRise: [down, up], wallDeck: apron,
      tex: 'pavement', color: '#ffdca5', nm });

    // Glazed bands on the exposed section trace the riding surface, including
    // its straight landings. Keep both the contact and the lip wholly analytic.
    const edge: [number, number, number, number][] = [];
    if (apron[0]) edge.push([west - apron[0], top, 0, 1]);
    for (const side of [-1, 1]) {
      const radius = side < 0 ? down : up;
      for (let j = 0; j <= 20; j++) {
        const a = (side < 0 ? 20 - j : j) * Math.PI / 40, s = Math.sin(a), c = Math.cos(a);
        edge.push([centre + side * (flat + radius * s), floor + radius * (1 - c), -side * s, c]);
      }
    }
    if (apron[1]) edge.push([east + apron[1], floor + up, 0, 1]);
    for (const [start, end, color] of [[.06, .52, '#166269'], [.52, .66, '#ffe8a0'], [.66, .84, '#ca4d28']] as const) {
      const vertices: number[] = [], indices: number[] = [];
      for (const [x, y, nx, ny] of edge) {
        const i = vertices.length / 3;
        for (const d of [start, end]) vertices.push(x - nx * d, y - ny * d, 0);
        if (i) indices.push(i - 2, i - 1, i, i, i - 1, i + 1);
      }
      add({ t: 'mesh', p: [0, 0, Z + DEPTH / 2 + .025], vertices, indices, solid: false, doubleSided: true,
        castShadow: false, tex: 'solid', color, nm: nm + ' · painted rim' });
    }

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
  const spine = pipe('Saddle · pump up', -168, lip.y, 2, 3.5, 5.5, [4, 0]);
  const plunge = pipe('Saddle · deep transfer', spine.x, spine.y, 3.25, 7, 3.5, [0, 5]);
  deck(plunge.x + 5, -128, plunge.y, 'Ridge before the wash');
  const wash = pipe('Dry wash · long trough', -124, plunge.y, 11, 7, 4, [4, 5]);
  for (let x = -116; x < -95; x += 3) fruit(x, plunge.y - 6);

  // Ollie from the ridge for the high line. It falls into the same trough
  // as the roll-in, leaving room to swing up the far wall from either route.
  add({ t: 'rail', p: [-123, plunge.y + 2.4, Z], pts: [[0, 0, 0, 0], [6, 0, 0, -2.6], [20, 0, 0, -7.6]],
    color: '#e49728', wobble: .55, nm: 'Wash · high grind' });
  for (let i = 0; i <= 4; i++) fruit(-117 + i * 3, plunge.y + .65 - i * 15 / 14);

  deck(wash.x + 5, -82, wash.y, 'Last launch deck');
  const ridge = pipe('Twin fins · first wall', -78, wash.y, 2.5, 4, 5, [4, 0]);
  const exit = pipe('Twin fins · eight metre drop', ridge.x, ridge.y, 2.75, 8, 3.5, [0, 6]);
  deck(exit.x + 6, TURN, exit.y, 'Runout to the timber bend');

  // Keep the entire crossing on one plane, including its high grind.
  add({ t: 'zone', p: [-126, 360, Z], s: [188, 1, 16], dir: 'E', sideOn: true, nm: 'Ride east' });
  for (const side of [-1, 1]) add({ t: 'wall', p: [-122.5, BASE, Z + side * .83], s: [181, 80, .6],
    invisible: true, containment: true, nm: 'Vert play plane' });
  add({ t: 'wall', p: [-212.3, BASE, Z], s: [.6, 80, DEPTH], invisible: true, containment: true, nm: 'Mesa edge' });
  add({ t: 'camnode', p: [-126, 363, Z], s: [222, 114, 31], cameraView: true, cameraPresentationOnly: true,
    cameraPosition: [-126, 367, Z + 31], cameraTarget: [-126, 363, Z], cameraFollowDistance: 32,
    cameraKeepDistance: true, cameraTelephoto: true, cameraFov: 29, cameraFollowLead: .21, radius: 12,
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
  for (const [x, h, width, yaw] of [[-215, 32, 14, 35], [-178, 28, 10, 61], [-146, 35, 14, 20],
    [-139, 25, 7, 35], [-120, 23, 8, 100], [-84, 38, 15, 80], [-75, 24, 8, 12], [-50, 26, 8, 35]]) {
    const z = Z - 18;
    add({ t: 'decor', dkind: width > 10 ? 'deserthoodoofluted' : 'deserthoodoocap',
      p: [x, ground(x, z) - 5, z], s: [width, h, width * .82], yaw, scenerySolid: true, nm: 'Rim skyline' });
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

import { addActionBays, SOUND_ACTIONS } from './sound-actions';
import type { CustomComponent, CustomLevelData } from '../level';
import type { ContactMaterial } from '../playerSound';

export const SOUND_CHECK_ID = 'sound-check';
export const BAY_LENGTH = 40;

// A regular test fixture. Keep approach, landing and obstacle dimensions
// constant across material changes. The centre line has no pickups or gaps.
export const SOUND_BAYS: readonly {
  material: ContactMaterial;
  label: string;
  tex: string;
  color: string;
}[] = [
  { material: 'concrete', label: 'Concrete', tex: 'pavement', color: '#d9e0e2' },
  { material: 'asphalt', label: 'Asphalt', tex: 'asphalt', color: '#9ba9b8' },
  { material: 'wood', label: 'Wood boards', tex: 'plank', color: '#ffdea5' },
  { material: 'metal', label: 'Metal', tex: 'metal', color: '#aed1ea' },
  { material: 'stone', label: 'Rock', tex: 'stone', color: '#c5b4b1' },
  { material: 'dirt', label: 'Dirt path', tex: 'dirt', color: '#edb67c' },
  { material: 'grass', label: 'Grass', tex: 'grass', color: '#b8ef80' },
  { material: 'mud', label: 'Mud', tex: 'rally-mud', color: '#9c6650' },
  { material: 'sand', label: 'Sand', tex: 'sand', color: '#ffe5a3' },
  { material: 'water', label: 'Shallow water', tex: 'pavement', color: '#90d3db' },
  { material: 'snow', label: 'Snow', tex: 'snow', color: '#f8fcff' },
  { material: 'ice', label: 'Ice', tex: 'ice', color: '#8ddfff' },
  { material: 'rubber', label: 'Rubber', tex: 'rubber', color: '#dc5844' },
  { material: 'cloud', label: 'Clouds', tex: 'solid', color: '#faf3ff' },
];

export const SOUND_STOPS = [...SOUND_BAYS, ...SOUND_ACTIONS];

export function soundBayIndex(z: number): number {
  return Math.max(0, Math.min(SOUND_STOPS.length, Math.floor(-z / BAY_LENGTH)));
}

// Paint only. A single mesh per section keeps the arrows and the bail
// warning clear of collision, even on ice and in the shallow pool.
function laneMarks(z: number, y: number): CustomComponent {
  const vertices: number[] = [], colors: number[] = [], indices: number[] = [];
  function stripe(x: number, depth: number, dx: number, dz: number, rgb: number[]) {
    for (const border of [true, false]) {
      const i = vertices.length / 3;
      const width = border ? .38 : .23;
      const h = border ? 0 : .012;
      for (const [u, v] of [[0, -width], [1, -width], [1, width], [0, width]]) {
        vertices.push(x + dx * u, h, -depth + dz * u + v);
        colors.push(...(border ? [.008, .018, .04] : rgb));
      }
      indices.push(i, i+1, i+2, i, i+2, i+3);
    }
  }
  for (const side of [-1, 1]) {
    for (const depth of [8.4, 10]) {
      stripe(-4.5, depth, side * 1.03, .86, [.04, .90, 1]);
      stripe(4.8, depth, side * 1.22, .86, [1, .73, .035]);
    }
    stripe(-8.2 - side * .95, 9.2, side * 1.9, -1.9, [1, .07, .035]);
  }
  return { t: 'mesh', p: [0, y, z], tex: 'solid', color: '#ffffff', castShadow: false,
    solid: false, doubleSided: true, vertices, colors, indices };
}

const components: CustomComponent[] = [];
for (const [i, { material, label, tex, color }] of SOUND_BAYS.entries()) {
  const z = -i * BAY_LENGTH;
  const finish = { tex, color, ...(material === 'ice' ? { slip: true } : {}) };
  const cloud = material === 'cloud' ? { cloudRoad: true } : {};
  const add = (name: string, part: CustomComponent) => components.push({
    ...part, grp: i + 1, nm: label + ' · ' + name,
  });

  // Use a regular floor between the transitions so the board can mount
  // obstacles. A swept vert tracks its own mesh even across the flat.
  const mid = z - BAY_LENGTH / 2;
  const wall = {
    t: 'vertramp', len: BAY_LENGTH, rise: 4.5, arc: 90, arcSteps: 24,
    deck: 1.25, rails: true, hangLock: true, ...finish,
  } as const;
  if (material === 'cloud') {
    // The cloud renderer sweeps both walls together. Keep its central
    // contact independent, just above the shell and below the ramp.
    add('halfpipe', { ...wall, p: [0, 0, mid], w: 10.5, vkind: 'half', ...cloud });
    add('floor', {
      t: 'mesh', p: [0, .01, mid], invisible: true, vert: false, tex: 'solid', edgeGrinding: false,
      vertices: [-10,0,20, 10,0,20, 10,0,-20, -10,0,-20], indices: [0,1,2, 0,2,3],
    });
  } else {
    add('floor', { t: 'platform', p: [0, -.5, mid], s: [20, 1, BAY_LENGTH], edgeGrinding: false, ...finish });
    add('left wall', { ...wall, p: [-10, 0, mid], w: .5, vkind: 'quarter', yaw: 180 });
    add('right wall', { ...wall, p: [10, 0, mid], w: .5, vkind: 'quarter' });
  }
  add('lane markers', laneMarks(z, material === 'water' || material === 'cloud' ? .16 : .025));
  if (i) add('reset', { t: 'checkpoint', p: [2, 0, z - 3] });
  add('grind rail', { t: 'rail', p: [-4.5, .72, z - 20], len: 16 });
  add('trip bar', { t: 'rail', p: [-8.2, .64, z - 18], len: 2.6, yaw: 90, trip: true });
  // The cloud renderer takes a paired ribbon, with the same profile as the ramp.
  add('kicker', material === 'cloud' ? {
    t: 'mesh', p: [4.8, 0, z - 14], cloudRoad: true, ...finish,
    vertices: [-1.7,0,3, 1.7,0,3, -1.7,1.25,-3, 1.7,1.25,-3], indices: [0,1,3, 0,3,2],
  } : { t: 'ramp', p: [4.8, 0, z - 14], w: 3.4, len: 6, rise: 1.25, ...finish });
  add('manual pad', {
    t: 'platform', p: [4.8, .625, z - 21], s: [3.4, 1.25, 8], edgeGrinding: true,
    ...finish, ...cloud,
  });

  // Keep a normal-speed run through mud, and a sticky wheel-spin strip on its right.
  if (material === 'mud') add('sticky strip', {
    t: 'platform', p: [8.45, -.44, z - 19], s: [2.8, .92, 21],
    tex: 'goo', color: '#876238', groundSpeedLimit: 4,
  });
  if (material === 'water') add('wading pool', {
    t: 'mesh', p: [0, .12, z - BAY_LENGTH / 2], solid: false, materialStyle: 'water',
    tex: 'waterslide-shallows', doubleSided: true, castShadow: false,
    vertices: [-12,0,20, 12,0,20, 12,0,-20, -12,0,-20], indices: [0,1,2, 0,2,3],
    uvs: [0,0, 1,0, 1,1, 0,1],
  });
  if (material === 'rubber') add('bounce test', {
    t: 'trampoline', p: [8.4, .12, z - 20], s: [3.2, .28, 6], bounce: 22, legacyBounce: 15, amp: 1.2,
  });
}

addActionBays(components, SOUND_BAYS.length, BAY_LENGTH);
const end = -BAY_LENGTH * SOUND_STOPS.length;
components.push(
  // Keep the optional trial pickup behind the start, out of every approach.
  { t: 'clock', p: [8.5, 0, -1.5] },
  { t: 'platform', p: [0, -.5, end - 12], s: [32.5, 1, 24], tex: 'pavement', nm: 'Finish apron' },
  { t: 'gate', p: [0, 0, end - 14], nm: 'Sound Check finish' },
  { t: 'camnode', p: [0, 0, 0] },
  { t: 'camnode', p: [0, 0, end - 24] },
);

export const SOUND_CHECK_LEVEL: CustomLevelData = {
  v: 1, name: 'Sound Check', sky: 'day', spawn: [0, .08, -3], startWarpPad: false,
  groups: SOUND_STOPS.map((bay, i) => ({ id: i + 1, nm: bay.label, editorOnly: !('id' in bay && bay.id === 'blast') })),
  edgeGrindingRevision: 1, crateLayoutRevision: 1, killY: -12, components,
};

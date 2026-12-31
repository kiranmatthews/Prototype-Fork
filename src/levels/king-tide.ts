import type { CustomComponent, CustomGroup, CustomLevelData } from '../level';

/**
 * KING TIDE — a boss fight on foot, from stool to stool, on a sandbar the tide comes in over.
 *
 * Seven cut logs stand in the sand like stools round a fire. The king of whatever the tide washes up stands among them,
 * and thinks the sea comes in because he slaps his belly. It does. The same seven stools stand planted, then float, then
 * run past in rows, while he comes down on one after the other; and the last three are his throne, which is knocked out from
 * under him. See docs/KING_TIDE.md.
 *
 * Everything here that is stood on is a `mover` that never moves by itself (`amp: 0`): the encounter
 * (src/boss/tideEncounter.ts) floats it, sinks it, kicks it and lets it drift. They stand here as the first round has
 * them. The sand is one of them, so that it can be taken away once it lies under the sea: a landing mark, a ledge catch
 * and a fall all look for ground, and there is none in deep water.
 *
 * Each round starts at its own stop: the spawn for the first, then the checkpoints in order, and the finale at the
 * last. The encounter owns those checkpoints (no box is drawn or broken): a death goes back to the start of the round,
 * and K / L step between them.
 */

const r = (v: number): number => Math.round(v * 1000) / 1000;

export const KING = {
  /** A stool's radius, how long a log it is, and how much of it stands out of the sand, and later out of the water. */
  stool: { r: 2.4, tall: 3.6, out: 1.6 },
  /** The stools' places: a ring squashed so that a diagonal on eight-way keys comes down on the next one. In the order of `STOOL_NAMES`.
   * (The fight reads them off the level, by name: a stool that is moved in the editor is moved in the fight.) */
  ring: [[0, 0], [-8.4, 0], [8.4, 0], [-4.2, -5.8], [4.2, -5.8], [-4.2, 5.8], [4.2, 5.8]] as readonly (readonly [number, number])[],
  /** Where he stands in the sand: as far from the one as from the other of these three stools (by their place in the ring). */
  hollows: { N: [0, 3, 4], S: [0, 5, 6], NW: [0, 1, 3], NE: [0, 2, 4], SW: [0, 1, 5], SE: [0, 2, 6] } as Readonly<Record<'N' | 'S' | 'NW' | 'NE' | 'SW' | 'SE', readonly [number, number, number]>>,
  /** The sea: at its lowest, over the sand, and as high as it gets. The stools' tops are `stool.out` above it once they float. */
  sea: { low: -.8, flood: 1.8, race: 3 },
  /** The rock at the far end: its middle, its radius, its top, and how deep a ledge it leaves in front of the throne. (From the front of the moored log to
   * its edge it is 17.2 m, and a jump, a second one and a glide come to 16.2: whoever is good at it catches the lip of it with his hands and has saved himself the first
   * crossing. Not the two after it: there is foam on the rock then until he has had to leave that log. From row to row, and on to the rock, a tap from the middle of a
   * stool gets there or as good as; the long one, 3 m from rim to rim, is the first, off the only log that stands still.) */
  rock: { x: 0, z: -16.4, r: 4.6, top: 4.8, ledge: 2.4 },
  /** The three logs he sits on. */
  throne: { r: 2.2, tall: 1.6, count: 3 },
  /** The race: two rows of logs, this far apart in each, that come round again after `wrap`; and the moored one he starts from. */
  race: { near: 0, far: -6.5, gap: 7.2, wrap: 28.8, awash: 12, moored: [0, 7.8] as readonly [number, number] },
  /** Alternating fishing nets on the moving rows. Launch speeds in m/s before the usual held-Jump or slam boost. */
  nets: { near: 20, far: 23, finaleExtra: 2 },
  /** For the finale the near row is pushed down to here, close to the moored one, and the king floats in the lane between the two rows. */
  lane: { near: 2.3, z: -2.1 },
  /** The sandbar: half its width and depth. And the one far out that the tide leaves him on: the middle of its top. */
  bar: { x: 18, z: 13 }, bank: [17, -.35, -46] as readonly [number, number, number],
} as const;
const K = KING;

export const STOOL_NAMES = ['C', 'W', 'E', 'NW', 'NE', 'SW', 'SE', 'spare 1', 'spare 2'] as const;
/** Two more lie out in the shallows until the race brings them in. */
const SPARES: readonly (readonly [number, number])[] = [[-22, -8], [22, -9]];

const GR = { stools: 1, throne: 2, ground: 3, rounds: 4, frame: 5 } as const;

/** A log stood on end, as metre-space triangles round its middle: straight sides (they are solid) and a flat top. */
function log(radius: number, tall: number, sides = 24): Pick<CustomComponent, 'vertices' | 'normals' | 'uvs'> {
  const vertices: number[] = [], normals: number[] = [], uvs: number[] = [], h = tall / 2;
  const at = (i: number): [number, number] => { const a = i / sides * Math.PI * 2; return [Math.sin(a), Math.cos(a)]; };
  const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number): void => { vertices.push(r(x), r(y), r(z)); normals.push(r(nx), r(ny), r(nz)); uvs.push(r(u), r(v)); };
  // (its deck first)
  for (const s of [1, -1]) for (let i = 0; i < sides; i++) {
    const [ax, az] = at(s > 0 ? i : i + 1), [bx, bz] = at(s > 0 ? i + 1 : i);
    put(0, s * h, 0, 0, s, 0, .5, .5); put(ax * radius, s * h, az * radius, 0, s, 0, .5 + ax / 2, .5 + az / 2); put(bx * radius, s * h, bz * radius, 0, s, 0, .5 + bx / 2, .5 + bz / 2);
  }
  for (let i = 0; i < sides; i++) {
    const [ax, az] = at(i), [bx, bz] = at(i + 1), a = i / sides, b = (i + 1) / sides;
    for (const [x, y, z, u] of [[ax, -h, az, a], [bx, -h, bz, b], [bx, h, bz, b], [ax, -h, az, a], [bx, h, bz, b], [ax, h, az, a]] as const) put(x * radius, y, z * radius, x, 0, z, u, y > 0 ? 1 : 0);
  }
  return { vertices, normals, uvs };
}

/** A place in the ring as far from each of three stools as from the others. */
export function hollow(a: readonly number[], b: readonly number[], c: readonly number[]): [number, number] {
  const [bx, bz, cx, cz] = [b[0] - a[0], b[1] - a[1], c[0] - a[0], c[1] - a[1]], d = 2 * (bx * cz - bz * cx), p = bx * bx + bz * bz, q = cx * cx + cz * cz;
  return [a[0] + (cz * p - bz * q) / d, a[1] + (bx * q - cx * p) / d];
}

const stool = (nm: string, x: number, z: number, top: number): CustomComponent => ({ t: 'mover', p: [x, top, z], s: [K.stool.r * 2, K.stool.tall, K.stool.r * 2], axis: 'y', amp: 0, speed: 0,
  ...log(K.stool.r, K.stool.tall), tex: 'solid', color: '#a99a84', edgeGrinding: false, grp: GR.stools, nm: `Stool ${nm}` });

// (`lk`: locked in the editor, and clicked through. The fight itself says where those stand: moving them would do nothing.)
const components: CustomComponent[] = [
  { t: 'mover', p: [0, 0, 0], s: [K.bar.x * 2, 2, K.bar.z * 2], axis: 'y', amp: 0, speed: 0, tex: 'solid', color: '#b9a57e', edgeGrinding: false, grp: GR.ground, lk: true, nm: 'The sandbar' },
  ...K.ring.map(([x, z], i) => stool(STOOL_NAMES[i], x, z, K.stool.out)),
  ...SPARES.map(([x, z], i) => stool(STOOL_NAMES[7 + i], x, z, K.sea.low + .25)),
  ...Array.from({ length: K.throne.count }, (_, i): CustomComponent => ({ t: 'mover', p: [K.rock.x, r(K.rock.top + K.throne.tall * (i + 1)), K.rock.z], s: [K.throne.r * 2, K.throne.tall, K.throne.r * 2],
    axis: 'y', amp: 0, speed: 0, ...log(K.throne.r, K.throne.tall), tex: 'solid', color: '#a08f78', edgeGrinding: false, grp: GR.throne, lk: true, nm: `Throne ${i + 1}` })),
  // (its foot stands on the seabed: whatever the water does, he can see what holds it up)
  { t: 'mesh', p: [K.rock.x, r(K.rock.top / 2 - 3), K.rock.z], ...log(K.rock.r, K.rock.top + 6, 16), solidSides: true, vert: false, tex: 'solid', color: '#77777f', edgeGrinding: false, grp: GR.ground, lk: true, nm: 'The rock' },
  { t: 'checkpoint', p: [0, r(K.sea.flood + K.stool.out), 0], grp: GR.rounds, nm: 'Round 2: the flood' },
  { t: 'checkpoint', p: [K.race.moored[0], r(K.sea.race + K.stool.out), K.race.moored[1]], grp: GR.rounds, nm: 'Round 3: the race' },
  { t: 'checkpoint', p: [K.rock.x, K.rock.top, r(K.rock.z + K.rock.r - K.rock.ledge / 2)], grp: GR.rounds, nm: 'Finale: belly up' },
  // Victory completes when the sea has taken him, not here: the gate only says where the results stand the rider.
  { t: 'gate', p: [0, 0, 3.2], yaw: 0, invisible: true, grp: GR.rounds, nm: 'Logical exit · the fight ends when the tide goes out' },
  // Nobody flies out of the picture. (Round the sandbar itself, in the first round, the encounter stands a fence of its own.)
  { t: 'wall', p: [-20.5, -40, -4], s: [1, 100, 44], invisible: true, grp: GR.frame, lk: true, nm: 'Edge of the picture (west)' },
  { t: 'wall', p: [20.5, -40, -4], s: [1, 100, 44], invisible: true, grp: GR.frame, lk: true, nm: 'Edge of the picture (east)' },
  { t: 'wall', p: [0, -40, 15], s: [42, 100, 1], invisible: true, grp: GR.frame, lk: true, nm: 'Edge of the picture (near)' },
  { t: 'wall', p: [0, -40, -24], s: [42, 100, 1], invisible: true, grp: GR.frame, lk: true, nm: 'Edge of the picture (far)' },
];

const groups: CustomGroup[] = [
  { id: GR.stools, nm: 'The stools', editorOnly: true },
  { id: GR.throne, nm: 'His throne', editorOnly: true },
  { id: GR.ground, nm: 'Sandbar and rock', editorOnly: true },
  { id: GR.rounds, nm: 'Round starts and the logical exit', editorOnly: true },
  { id: GR.frame, nm: 'Edges of the picture', editorOnly: true },
];

export const KING_TIDE_LEVEL: CustomLevelData = {
  v: 1, name: 'King Tide', encounter: 'king-tide',
  spawn: [0, K.stool.out + .12, .9], startWarpPad: false, killY: -40, hugeDropBail: false, keepPlayFog: true,
  // On foot from beginning to end: his board lies where nobody will find it.
  lostBoard: [0, -300, 0],
  trampolineCamera: { weight: .45 },
  atmosphere: { backdrop: 'fog', fogEnabled: true, fogColor: '#c3d6da', fogNear: 95, fogFar: 430, drawDistance: 900,
    ambientSky: '#dbe8ee', ambientGround: '#8f8a78', ambientIntensity: 1.25,
    sunColor: '#fff3dc', sunIntensity: 2.1, sunDirection: [-.22, .94, .26],
    fillColor: '#a9cbe0', fillIntensity: .5, shadowStrength: .62 },
  components,
  groups,
};

import * as THREE from 'three';
import { KING } from '../levels/king-tide';
import type { V3 } from './tideBones';
import { greyPiece, type SetId } from './tidePropRock';
import { FOOT, HAND, LOW, RIM, SEAT, SET, TRIANGLES, WALKED, type SetPiece } from './tideSet';

// WHAT WHOEVER MODELS THE BEACH HAS TO KNOW of each piece of it, and the grey ones as files to model over. For the review page and the guide:
// none of this is in the game. What a model may not do is checked when it is loaded (tideSet.ts), by the same numbers as are said here.

interface Told { /** Triangles to ask a generator for. */ readonly budget: number; readonly what: string; readonly seen: string; readonly rules: readonly string[]; }
const m = (v: number): string => `${Math.abs(v).toFixed(2)} m`, cm = (v: number): string => `${Math.round(v * 100)} cm`;
const ON_SAND = [`It lies on the sand, sunk in a little. The sand slopes away outside of the logs, so take the heights of the grey one.`,
  `Nothing of it higher than ${m(LOW)} over the flat sand: when the sea comes in all of this has to be gone.`,
  `Nothing of it nearer to the middle of the beach than ${m(WALKED[0])} to the sides and ${m(WALKED[1])} up and down: there the player walks, and he would go through it.`];
const { rock: ROCK, sea: SEA } = KING;
const NOTES: Readonly<Record<SetId, Told>> = {
  rock: { budget: 15000, what: 'A stump of layered rock with a clean round table on it, three taller stacks close behind that and a low one on either side. His throne of three logs stands in the middle of the table. In the last round the player lands on it, and the finale begins there.',
    seen: 'From the front and above, in every round. As the sea rises less of it is left: 4.8 m of it stand out at first, 3 m in the flood and 1.8 m in the race. Never from behind.',
    rules: [`The table: level at ${m(ROCK.top)} over the origin, to within ${cm(HAND)}, out to ${m(RIM.stood)} from the middle on every side, and bare. That is what is stood on, and the solid it stands for is ${m(ROCK.r)} in radius. Its edge is what the player jumps at: make it plain.`,
      `In front (+Z) nothing higher than ${m(RIM.low)} stands out more than ${cm(RIM.out)} past that edge: it would hide it, or catch whoever falls.`,
      `Its foot goes down to ${m(FOOT)} under the origin on every side: into the sand in front, and under the lowest sea at the sides.`,
      `The three pale lines are where the sea has stood, at 0.6, ${SEA.flood} and ${SEA.race} m. The sea comes back to the upper two: keep them there, or leave them out.`] },
  boulders: { budget: 3000, what: 'Six blocks that have broken off the rock and lie at its foot, to the left and to the right of it.', seen: 'In the opening, the first round and the ending, half in the water.', rules: ON_SAND },
  trunk_left: { budget: 3000, what: 'A bleached dead tree as the sea throws it up, with three stubs of branches.', seen: 'At the left edge of the picture, in the opening, the first round and the ending.', rules: ON_SAND },
  trunk_right: { budget: 2000, what: 'A smaller one, with one branch.', seen: 'At the right edge of the picture, seldom.', rules: ON_SAND },
  planks: { budget: 800, what: 'Three planks and two branches, each by itself, all over the beach. Easily made by hand.', seen: 'Small, in the opening, the first round and the ending.', rules: [...ON_SAND, 'All five are one file, each where the grey one lies.'] },
  net: { budget: 3000, what: 'A torn fishing net over a stake, with six corks on the line where it ends.', seen: 'At the right edge of the picture, in the opening, the first round and the ending.', rules: [...ON_SAND, 'A net on a flat card with a cut-out picture will do. Give that material two sides.'] },
  bank: { budget: 2000, what: 'A bare hump of sand, far out. The sea takes him there, and he sits on it and slaps his belly to no purpose.', seen: 'Small, behind the rock, in the opening and the ending. The last picture of him is there.',
    rules: [`Its origin is where he sits, the middle of its top: level at 0 to within ${cm(HAND)}, out to ${m(SEAT)}, and bare.`, `Its edge goes down to ${m(FOOT - KING.bank[1])} under the origin on every side: that is under the lowest sea.`, 'The colour of the wet and the dry sand, as on the beach.'] },
  buoy: { budget: 1500, what: 'A fat buoy with a pole and a lamp on it. It lies on its side in the sand until the water comes. Then it gets up and swims, nodding, through all the rest of the fight.', seen: 'At the left edge of the picture, all through the fight, from every side.',
    rules: ['Model it upright, its axis on the origin and the origin where it swims: 1.32 m wide, from 0.55 m under the origin to 1.72 m over it.', 'Its lamp is as thick as ours, 0.4 m or so: it rests on that when it lies.', 'No orange on it, and no cyan.'] },
};

export interface PieceInfo extends Told { readonly piece: SetPiece; readonly id: SetId; readonly name: string; readonly at: V3; readonly size: V3; readonly triangles: number; readonly box: { readonly min: V3; readonly max: V3 }; }
/** The grey one by itself, round its own origin. (Whoever asks for it disposes of it.) */
export function greyMesh(piece: SetPiece): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {
  const g = greyPiece(piece.id, piece.at), o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ name: `${piece.id}_grey`, vertexColors: true, roughness: .85, metalness: 0 })); g.computeBoundingBox(); o.name = `${piece.id}_grey`; o.castShadow = o.receiveShadow = true; return o;
}
/** All the pieces there are, and what is to be said of each. */
export function setPieces(): PieceInfo[] {
  const to = (v: THREE.Vector3): V3 => v.toArray().map(n => Math.round(n * 100) / 100) as unknown as V3;
  return SET.map(piece => {
    const g = greyPiece(piece.id, piece.at); g.computeBoundingBox(); g.dispose(); const { min, max } = g.boundingBox!;
    return { ...NOTES[piece.id], piece, id: piece.id, name: piece.name, at: piece.at, size: to(max.clone().sub(min)), triangles: g.getAttribute('position').count / 3, box: { min: to(min), max: to(max) } };
  });
}
/** The grey one as a GLB to model over: metres, Y up, the player on the side of +Z; and everything that is said of it here, which a modelling program shows with it. */
export async function exportPiece(id: SetId): Promise<ArrayBuffer> {
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js'), info = setPieces().find(p => p.id === id)!, mesh = greyMesh(info.piece), root = new THREE.Group(); root.name = `${id}_piece`; root.add(mesh);
  root.userData = { piece: id, name: info.name, units: 'metres', up: '+Y', front: '+Z', standsAt: info.at, size: info.size, box: info.box, budget: info.budget, most: TRIANGLES, bones: 'none', what: info.what, seen: info.seen, rules: info.rules };
  try { return await new GLTFExporter().parseAsync(root, { binary: true }) as ArrayBuffer; } finally { mesh.geometry.dispose(); mesh.material.dispose(); }
}

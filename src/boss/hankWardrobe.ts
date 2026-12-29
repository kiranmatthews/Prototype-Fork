import type * as THREE from 'three';
import { SkinRig } from './skinRig';

// WHAT THEY WEAR. The one place where a finished model is put on anything in this fight:
//
//   1  node tools/hank/export-rigs.mjs      writes every rig there is as a .glb, bones, sockets and grey box, and rigs.json, which says the rest
//   2  model over the grey box, on the bones it came with (a thing on one bone needs none: a hat is a hat)
//   3  put the file in public/enemies/hank-haywire/, and its name against the rig here
//
// It is looked over before it is put on, and if something about it is wrong the grey box stays and the console says what. All six
// crows wear the one crow, and both strings the one string.

const FOLDER = 'enemies/hank-haywire/';
/** The model of each rig, by the name of its plan. */
export const WARDROBE: Readonly<Record<string, string | null>> = {
  'hank': null,
  // what is his
  'hank hat': null,
  'hank scythe': null,
  'hank plank': null,
  'hank reel': null,
  'hank tyre': null,
  'hank cap': null,
  'hank kite': null,
  // who is with him
  'crow': null,
  // what he throws, and what lies in the road
  'hank pumpkins': null,
  'hank green one': null,
  'hank bales': null,
  'hank ramp': null,
  'hank lantern': null,
};

/** Everything under there that has a model, in it. */
export async function dressed(root: THREE.Object3D, wardrobe = WARDROBE): Promise<void> {
  const rigs = new Map<string, SkinRig[]>();
  root.traverse(o => { const rig = SkinRig.of(o); if (rig) rigs.set(rig.plan.id, [...rigs.get(rig.plan.id) ?? [], rig]); });
  await Promise.all([...rigs].map(([id, [one, ...alike]]) => wardrobe[id] ? one.dress(import.meta.env.BASE_URL + FOLDER + wardrobe[id], alike) : false));
}

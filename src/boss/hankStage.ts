import type * as THREE from 'three';
import type { HankFight, Note } from './hankFight';
import type { Spray } from './kiteFx';

// WHERE THE FIGHT WITH HANK IS PLAYED, and what everything on it has in common. The rules (hankFight) say what happens; the parts
// say what that looks and sounds like. Each of them knows the rules, and is told nothing by the others: only his kite, his crows and
// what he throws are given Hank himself, for they hang from him, sit on him, or leave his hand. (And the green ring finds the middle of
// him by the name of his rig.)

/** The stage, as every part has it. */
export interface Stage {
  /** Goes along the road with the rider: x across, y up, z along, just as the rules measure it. Whatever they give a place for hangs in here. */
  readonly carriage: THREE.Group;
  /** Stands still, and is gone by. The road runs down -z with its middle at x = 0 and its top at y = 0. */
  readonly field: THREE.Group;
  /** The rider's z in the world as of this step, how far on he is as it is drawn, and how fast he goes (m/s). */
  z: number; drawnZ: number; pace: number;
  /** The rider's feet, as the rules measure (x across, y over the road), and whether he is under the kite, on the road, or dead. */
  readonly rider: { x: number; y: number; flying: boolean; ground: boolean; alive: boolean };
  /** Hank's pole, in the world. It keeps its distance until he is on his way to it. */
  readonly pole: THREE.Vector3;
  /** How wide his mouth is open for what he is saying (0..1): whoever speaks for him says so, and whoever moves his face goes by it. */
  mouth: number;
  /** The lens, as it was last (world), and how wide the picture is to its height. */
  readonly lens: THREE.Vector3; aspect: number;
  /** Straw, and what is thrown up off the ground: beads that hang in the field and are left behind (`along`: how much of the pace they keep). World places. */
  readonly straw: Spray; readonly dust: Spray;
}

/** One thing on it. */
export interface Part {
  /** A stop begins: as it is at the start of that, with nothing on its way there. */
  reset(fight: HankFight): void;
  /** Once a step, after the rules; `notes` are what they had to say in it. */
  step(dt: number, fight: HankFight, notes: readonly Note[]): void;
  /** Once a frame, `alpha` of the way from the last step to this one. */
  present(alpha: number): void;
  dispose(): void;
}

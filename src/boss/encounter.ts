import type * as THREE from 'three';
import type { WipeoutCause } from '../character/wipeoutPolicy';
import type { Checkpoint } from '../level';
import type { Rail } from '../rails';
import type { BossPlate } from './plate';
import type { TitanPipePose } from './titanPipePose';

// What the game asks of a boss encounter, and what an encounter may see and do to the rider.
//
// An encounter lives in a level whose collision never moves: the level's own space is its stage's
// frame. When the stage tilts, heaves or is carried, the encounter moves the WORLD (the boss, the
// backdrop, the lens) round it instead, and hands the rider the accelerations that motion would
// have given him (`EncounterRider.frame`). The rider therefore always runs the ordinary walk, ride,
// pipe and air code on static ground.

/** The rider as the encounter may see and move it. Implemented by Player. */
export interface EncounterRider {
  /** Live position in the level's (the stage's) own space. Read only. */
  readonly position: THREE.Vector3;
  /** On the ground (walking, standing or rolling). */
  readonly supported: boolean;
  /** On the board, rolling or in a board air. */
  readonly onBoard: boolean;
  /** In a vert air: glued to the line of a pipe's face above its coping. */
  readonly vertAir: boolean;
  /** Grinding, stalled on a lip, wall-riding, or hanging from a ledge or a rope. */
  readonly holding: boolean;
  /** The surface underfoot and its normal (level space), while supported. */
  readonly groundMesh: THREE.Object3D | null;
  readonly groundNormal: THREE.Vector3;
  /** The ground mesh whose lip he hangs from by his hands, or null: his weight is on it as much as a stander's. (Null too
   * where the ledge is level geometry that no encounter could move.) */
  readonly grip: THREE.Object3D | null;
  /** A body slam is falling, or a spin attack is out. */
  readonly slamming: boolean;
  readonly spinning: boolean;
  /** The top of the body over the feet (m), as it is drawn: what a bar hung across the stage has to clear. A crouch
   * counts from its press; the crawl's lower back comes down as it gets moving and rises again once it stops. */
  readonly height: number;
  /** The jump button is down this step. */
  readonly jumpHeld: boolean;
  /** The rail he is grinding, and how far along it (m from its first point); null and 0 off the rails. */
  readonly rail: Rail | null;
  readonly railDistance: number;
  /** The rail he is walking like a tightrope, having run on to it off the end of the ground (`Rail.runOn`); null
   * otherwise. He is then neither `supported` nor `holding`: what lies under a man on a wire is asked of the wire. */
  readonly walking: Rail | null;
  /** Speed along his heading (m/s; along the rail in a grind), and up. */
  readonly speed: number;
  readonly verticalSpeed: number;
  /** How many tricks he has landed from a rail onto a rail, ever: an encounter watches it go up. */
  readonly trickLandings: number;
  readonly alive: boolean;
  /** Nothing can touch this rider. */
  readonly immune: boolean;
  /** Still shaken from a wipeout (or immune): blows pass this rider by; a fall does not. */
  readonly guarded: boolean;
  /** The pull the rider's own flight took off his vertical speed this step (m/s²: a board's rise, its fall, a vert
   * air's, a walk jump's; none on a step that applied none, such as a jump's own), so a stage that falls can give
   * back exactly that; on the ground, the ground's. */
  readonly airGravity: number;
  /** Accelerate the rider for one step by (ax, ay), in level space. Grounded, the part along the
   * ground acts (it rolls the board, and slides a walker on slick ground); in the air all of it; in a
   * vert air only its part along the face. */
  frame(ax: number, ay: number, dt: number): void;
  /** Throw a grounded rider (on foot or on the board) into the air at this upward speed. One already
   * flying is lifted to at least that speed. */
  launch(speed: number): void;
  /** Thrown up at exactly `up` m/s off something that gives: from the ground, out of the air, or out of a body slam, which
   * ends there. A fresh air every time: the double jump is his again. Nothing for one who hangs, grinds or is down. */
  bounce(up: number): void;
  /** Off the rail he is grinding, into the air at `up` m/s and on along it at `forward` m/s: the ordinary
   * grind exit. Launches a rider who is not on one. */
  throwOff(up: number, forward: number): void;
  /** Carry the grind he is in straight on to a rail that lies along the one he is riding, rising to it as he would to
   * any catch: the same grind, its speed and needle kept. One who is walking his rail is caught by it, on his board.
   * False if he is on none, or it is out of reach. */
  carryOnto(rail: Rail): boolean;
  /** Knock the needle of the grind he is in this much further over (the whole arc is 1), the way it already leans: it is
   * flung there in about a fifth of a second, to .94 of the arc at the most, and is the thumb's to stop: one that was half
   * over already throws him if he lets it. Nothing off the rails. */
  unsettle(push: number): void;
  /** Lean on a rider who is on the ground: `dx` metres aside (level space). */
  shove(dx: number): void;
  /** Let a rider who is on the ground go `by` metres across it, toward +x or away, up or down whatever slope is there: rolling,
   * not pushed. A board points where that and its own speed take it between them, and has the height it gives up as speed. */
  slide(by: number): void;
  /** Bring the board he is rolling or flying on round toward (x, z), by no more than `most` radians: as the stick turns it, its speed kept. */
  turn(x: number, z: number, most: number): void;
  /** Take the way off a rider who is on the ground: the share of his speed he keeps this step, 0 to stand him still. */
  slow(keep: number): void;
  /** Turn an air round against something hard: it leaves with this velocity (level space; `vz` on foot only). A man on
   * his feet keeps his own steering on top of it, and what is left of it when he lands is his to run off: call `frame`
   * every step, or it waits for his next jump. */
  rebound(vx: number, vy: number, vz?: number): void;
  /** Knocked down where he is, not killed: a grind or a lip stall he is on is let go of, the board is thrown and he
   * tumbles, turning about the play plane's normal at `spin` rad/s (its sign picks the way; about level X instead for one
   * who is knocked toward the lens or away from it), the ordinary wipeout's get-up and grace after it; true if he went down. Nothing while he is already down, dead or immune, or held by a
   * hang, a rope or a wall ride (try again once he is off it). */
  tumble(spin: number, axis?: 'x' | 'z'): boolean;
  /** Turn a rider who is standing still on his feet to look this way (level space), by no more than `most` radians in
   * this step. */
  face(x: number, z: number, most?: number): void;
  /** For this step, a line in both the fists of a rider on his feet: where they are on it, the way it goes from there
   * (level space), and how hard it pulls, 0..1. Only how he is drawn: it moves nobody. */
  hold(grip: THREE.Vector3, along: THREE.Vector3, strain: number): void;
  /** An enemy of the encounter stomped from above: the ordinary stomp's bounce, as off any enemy (none
   * while a slam punches through, or on a pipe's vert air). */
  stomped(): void;
  /** An enemy of the encounter beaten: the ordinary points for it (a stomp's or a spin's). */
  takedown(stomp: boolean): void;
  /** `'water'` drowns him, splash and all, when there is a sea under him (`BossEncounter.seaAt`). */
  kill(cause: WipeoutCause, origin?: THREE.Vector3): void;
  /** Make this checkpoint (or, with null, the level's spawn) where a death returns the rider, with the
   * rider's own counters banked as reaching it would bank them. Silent: no box is broken. */
  bank(checkpoint: Checkpoint | null): void;
}

/** One frame of the camera, solved in the world. `anchor` is a point the shot travels with: the lens eases about it
 * instead of trailing it, for a chase whose rider never stops. */
export interface EncounterShot { fov: number; response: number; anchor?: THREE.Vector3; near?: number; }

/** The light an encounter wants this frame, in place of the level's own: hemisphere, key and fill (with where each comes
 * from, level space) and the fog, which is also what lies behind everything. */
export interface EncounterMood {
  readonly sky: THREE.Color; readonly ground: THREE.Color; readonly key: THREE.Color; readonly fill: THREE.Color; readonly fog: THREE.Color;
  ambient: number; keyed: number; filled: number; near: number; far: number;
  readonly keyFrom: THREE.Vector3; readonly fillFrom: THREE.Vector3;
}

/** What main, level and player call on an encounter. */
export interface BossEncounter {
  /** Include the cast and scenery in the level reveal. */
  readonly ready?: Promise<void>;
  /** Draw-only support on the moving halfpipe. */
  readonly pipePose?: TitanPipePose;
  /** Let a victory reaction finish before the rider's death fade. */
  readonly deathWatch?: number;
  /** Portrait art and live cues for the shared health bar. */
  readonly plate: BossPlate;
  /** The fight is a chase: the lens goes on with him through every hop, and only stops for a bail or a death. */
  readonly chase?: boolean;
  readonly maxHealth: number;
  readonly health: number;
  /** A delayed blow can land after the rider has earned it. */
  readonly meterHealth?: number;
  /** 1-based round, for the HUD. */
  readonly phase: number;
  readonly defeated: boolean;
  /** The results screen may run. */
  readonly canFinish: boolean;
  /** Lens trauma, 0..1. */
  readonly shake: number;
  /** It has not come yet: its meter waits for it, and fills when it does. */
  readonly arriving?: boolean;
  /** Its own light, when it changes with the fight. */
  readonly lighting?: EncounterMood;
  /** World from level, level from world, and the world-from-level rotation, for the frame being drawn. */
  readonly frameMatrix: THREE.Matrix4;
  readonly frameInverse: THREE.Matrix4;
  readonly frameQuaternion: THREE.Quaternion;
  /** Index of the checkpoint stop (0 = the spawn) the fight is at: K and L step from here. */
  readonly checkpointStop: number;
  /** Its own sea: the surface at (x, z), level space, or null where there is none (yet). Deadly to the feet: whoever is a hand
   * under it drowns, no landing mark is drawn on what lies below it, and a slow walker stops at the brink of it. One who
   * hangs from a ledge is the encounter's to drown. */
  seaAt?(x: number, z: number): number | null;
  update(dt: number): void;
  interact(dt: number, rider: EncounterRider): void;
  /** Hit-stop: how much of this frame's time the simulation gets. */
  scaleTime(dt: number): number;
  present(alpha: number): void;
  /** The loading screen is up: show whatever is kept hidden until the fight wants it (and then put it away again), so that
   * none of it has to be made ready in the middle of play. */
  warm?(on: boolean): void;
  /** Its level is drawn straight to the screen, and is made ready for that: the usual warm-up draws into a target, and programs made
   * for one are not the ones the screen needs. (Where the picture is worked on afterwards, for the look of a tube, it is made ready as any other.) */
  readonly straight?: boolean;
  setViewport(height: number): void;
  consumeCameraCut(): boolean;
  shot(rider: THREE.Vector3, eye: THREE.Vector3, target: THREE.Vector3, aspect: number): EncounterShot;
  worldDirectionToLevel(direction: THREE.Vector3, out: THREE.Vector3): THREE.Vector3;
  /** The displacement of a point riding this collider since the last step, or null if it is not the encounter's. */
  carryDelta(mesh: THREE.Object3D, at: THREE.Vector3): THREE.Vector3 | null;
  /** A death or a run restart: back to the start of the round (hard: of the fight). */
  reset(hard: boolean): void;
  /** Start round n (1-based) from its checkpoint, as a debug skip does. */
  debugRound(round: number): void;
  dispose(): void;
  readonly diagnostics: Record<string, unknown>;
}

import * as THREE from 'three';
import type { HandPose, KingPose, KingRig } from './tideKingRig';
import type { KingAct, KingState, TideScene } from './tideTypes';

// WHAT EVERY ACT OF THE KING'S IS WRITTEN WITH (tideActing.ts says how they are played).

export const { clamp, lerp } = THREE.MathUtils;
/** 0 up to `a`, 1 from `b` on, easing between. */
export const ease = (a: number, b: number, t: number): number => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
/** Up and down again between `a` and `b`. */
export const hump = (a: number, b: number, t: number): number => Math.sin(Math.PI * clamp((t - a) / (b - a), 0, 1));
/** From 0 at `a` to 1 at `b`, faster and faster: how a blow comes down. */
export const drive = (a: number, b: number, t: number, power = 2.4): number => clamp((t - a) / (b - a), 0, 1) ** power;
/** From 0 at `a` to 1 at `b`, slower and slower: how something runs out. */
export const settle = (a: number, b: number, t: number, power = 2.4): number => 1 - (1 - clamp((t - a) / (b - a), 0, 1)) ** power;

/** What an act has to go by. */
export interface Stage {
  k: KingState; scene: TideScene; readonly rig: KingRig; readonly p: KingPose;
  /** Seconds into the act, how many are left of it, and the share that is over. */
  t: number; left: number; u: number; dt: number;
  /** This is its first step; which act came before this one; and whether that was the swing that leads up to it. */
  began: boolean; prev: KingAct; blow: boolean;
  /** Runs on from act to act. */
  clock: number;
  /** He has his staff in his hand. */
  armed: boolean;
  /** Which end of him is down, in an act that may be any: he laughs standing, sitting and afloat. */
  rests: 'feet' | 'seat' | 'back';
  /** How fast he is turning (rad/s). */
  turning: number;
  /** How much of the water he still has to shake off (1 .. 0); and how much of the bouncing he has had (0 .. 1). */
  wetness: number; beaten: number;
  /** Which way his staff points where it is stuck (level space), once that is settled; and how long it has been adrift (s). */
  stands: number | undefined; adrift: number;
  /** How his staff lay as this act began (his own space): its butt, and which way it pointed. */
  readonly lay: { readonly butt: THREE.Vector3; pitch: number; yaw: number };
  /** A place in the level, as he has it: his own space. And the other way about. */
  here(at: THREE.Vector3, out: THREE.Vector3): THREE.Vector3;
  there(own: THREE.Vector3, out: THREE.Vector3): THREE.Vector3;
}
export type Act = (a: Stage) => void;

export const put = (h: HandPose, on: HandPose['on'], x: number, y: number, z: number): HandPose => { h.on = on; h.at.set(x, y, z); return h; };

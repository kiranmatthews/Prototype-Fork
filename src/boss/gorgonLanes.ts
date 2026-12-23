import { clamp } from './gorgonKit';

// The three lanes of the line, as x about its middle.
export const LANES = 3;
/** Metres between lanes: a rail hop with a direction held carries across one, not two. */
export const LANE_GAP = 3.2;
export const laneX = (lane: number): number => (lane - 1) * LANE_GAP;
export const laneOf = (x: number): number => clamp(Math.round(x / LANE_GAP) + 1, 0, LANES - 1);

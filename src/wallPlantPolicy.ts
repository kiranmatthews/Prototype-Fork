/**
 * Takes recorded before the wall plant existed replay without it. An X pressed
 * in the air beside a wall was a double jump, a board eject or nothing at all
 * then, and it has to stay exactly that for the take to reproduce.
 */
let legacyReplay = false;
export function setLegacyWallPlantReplay(value: boolean): void { legacyReplay = value; }
export function legacyWallPlantReplay(): boolean { return legacyReplay; }

/**
 * Takes recorded with the first plant (policy 1) replay with it: its drawing
 * and its late press. His drawn silhouette takes fruit and breaks crates, and
 * that drawing was part of it: a hand on the wall could pick up what an
 * ordinary jump passes by. A kick pressed late started from where he had slid
 * to with no more push than one in time, and a board the wall had turned away
 * was soon out of its reach.
 */
let legacyPose = false;
export function setLegacyWallPlantPose(value: boolean): void { legacyPose = value; }
export function legacyWallPlantPose(): boolean { return legacyPose; }

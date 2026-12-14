/**
 * On the board, the second X of an ollie's air is a double jump that keeps the
 * board under him, and Abandon Ship is a rapid double tap of X.
 *
 * Takes recorded before that replay with the gesture they were played with: one
 * press and release in an ollie's air threw the board, and the board had no
 * double jump.
 */
// 1 timed ordinary double taps, 2 timed vert taps and allowed rail exits,
// 3 lets a deliberate exit go over an empty drop.
export const BOARD_EJECT_POLICY = 3;
export type BoardEjectPolicy = 1 | 2 | 3;
let policy: 0 | BoardEjectPolicy = BOARD_EJECT_POLICY;
export function setBoardEjectReplayPolicy(value: 0 | BoardEjectPolicy): void { policy = value; }
export function legacyBoardEjectReplay(): boolean { return policy === 0; }
export function legacyVertReleaseReplay(): boolean { return policy < 2; }
export function legacyVertLandingReplay(): boolean { return policy < 3; }

/**
 * On the board, the second X of an ollie's air is a double jump that keeps the
 * board under him, and Abandon Ship is a rapid double tap of X.
 *
 * Takes recorded before that replay with the gesture they were played with: one
 * press and release in an ollie's air threw the board, and the board had no
 * double jump.
 */
// Version 1 added double taps to ordinary airs. Vert still counted releases
// regardless of timing and a side-on pipe needed a solid deck to pop out.
export const BOARD_EJECT_POLICY = 2;
let policy: 0 | 1 | 2 = BOARD_EJECT_POLICY;
export function setBoardEjectReplayPolicy(value: 0 | 1 | 2): void { policy = value; }
export function legacyBoardEjectReplay(): boolean { return policy === 0; }
export function legacyVertReleaseReplay(): boolean { return policy < 2; }

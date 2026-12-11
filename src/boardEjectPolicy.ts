/**
 * On the board, the second X of an ollie's air is a double jump that keeps the
 * board under him, and Abandon Ship is a rapid double tap of X.
 *
 * Takes recorded before that replay with the gesture they were played with: one
 * press and release in an ollie's air threw the board, and the board had no
 * double jump.
 */
let legacyReplay = false;
export function setLegacyBoardEjectReplay(value: boolean): void { legacyReplay = value; }
export function legacyBoardEjectReplay(): boolean { return legacyReplay; }

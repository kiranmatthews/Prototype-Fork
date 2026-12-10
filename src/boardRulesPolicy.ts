/**
 * The main game rides by the board rules BoneMan learned in the Shopify skate
 * park: a board that stops stays under him, he stands on it with a foot down,
 * turns it on the spot and pushes off again; Circle held at rest puts it away;
 * L2 brakes without stepping off; walls glance him along instead of stopping
 * him dead; and parks let him off the board.
 *
 * Takes recorded before these rules replay without them. Their stops stepped
 * him off the board, and every frame after that depends on it.
 */
let legacyReplay = false;
export function setLegacyBoardRulesReplay(value: boolean): void { legacyReplay = value; }
export function legacyBoardRulesReplay(): boolean { return legacyReplay; }

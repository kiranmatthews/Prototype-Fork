// Older takes depend on the old diagonal air speed, steep step-up and
// single-wall response. Changing any one of them changes later contacts.
let legacyReplay = false;
export function setLegacyFootMovementReplay(value: boolean): void { legacyReplay = value; }
export function legacyFootMovementReplay(): boolean { return legacyReplay; }

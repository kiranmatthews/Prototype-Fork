// Older takes depend on the old diagonal air speed, steep step-up and
// single-wall response. Changing any one of them changes later contacts.
let legacyReplay = false;
export function setLegacyFootMovementReplay(value: boolean): void { legacyReplay = value; }
export function legacyFootMovementReplay(): boolean { return legacyReplay; }

// Earlier runs used the gait ramp itself as the fraction of top speed.
let linearStride = false;
export function setLinearStrideReplay(value: boolean): void { linearStride = value; }
export function linearStrideReplay(): boolean { return linearStride; }

// Earlier rail walks changed speed instantly and could fold across very low bars.
let legacyTightrope = false;
export function setLegacyTightropeReplay(value: boolean): void { legacyTightrope = value; }
export function legacyTightropeReplay(): boolean { return legacyTightrope; }

// Preserve the contact decisions of recordings made before rounded wall
// slides, stair following and passive roll-off steering.
// Version 1 also treated the hedge guide meshes as solid park geometry.
let geometry: 1 | 2 | undefined = 2;
export function setGeometryReplayPolicy(value: 1 | 2 | undefined): void { geometry = value; }
export function legacyGeometryReplay(): boolean { return geometry === undefined; }
export function solidHedgeReplay(): boolean { return geometry === 1; }
export function legacyGrabReleaseReplay(): boolean { return geometry !== 2; }

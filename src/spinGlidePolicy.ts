/**
 * Takes recorded before the mid-air spin glide existed replay with the legacy
 * spinAirCorrection nudge only so historical recordings reproduce identically.
 */
let legacyReplay = false;
export function setLegacySpinGlideReplay(value: boolean): void { legacyReplay = value; }
export function legacySpinGlideReplay(): boolean { return legacyReplay; }

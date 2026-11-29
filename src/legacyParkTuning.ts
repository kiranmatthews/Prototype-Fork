// Before v31 a park could save a second copy of four board controls.
const oldDriveKeys = {
  parkCruiseSpeed: 'cruiseSpeed',
  parkChargeSpeed: 'maxSpeed',
  parkCruiseAcceleration: 'chargeDecay',
  parkChargeAcceleration: 'chargeBoost',
} as const;
type SharedDriveKey = typeof oldDriveKeys[keyof typeof oldDriveKeys];

export function sharedDriveKey(key: string): SharedDriveKey | undefined {
  return Object.prototype.hasOwnProperty.call(oldDriveKeys, key)
    ? oldDriveKeys[key as keyof typeof oldDriveKeys] : undefined;
}

/** A deliberate shared edit wins. A park-only edit becomes the shared value. */
export function migrateParkDrive(values: Record<string, number>, defaults: Readonly<Partial<Record<string, number>>>): Partial<Record<SharedDriveKey, number>> {
  const migrated: Partial<Record<SharedDriveKey, number>> = {};
  for (const [oldKey, key] of Object.entries(oldDriveKeys)) {
    const old = values[oldKey], shared = values[key];
    if (Number.isFinite(old) && old !== defaults[oldKey] &&
        (!Number.isFinite(shared) || shared === defaults[key])) migrated[key] = old;
  }
  return migrated;
}

// v30 recordings have no default snapshot. These were the four factory pairs.
export const LEGACY_DRIVE_DEFAULTS = {
  parkCruiseSpeed: 12, cruiseSpeed: 12, parkChargeSpeed: 23, maxSpeed: 23,
  parkCruiseAcceleration: 10, chargeDecay: 10, parkChargeAcceleration: 9, chargeBoost: 9,
};

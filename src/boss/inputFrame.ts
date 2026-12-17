export interface BossInputDirection { readonly x: number; readonly z: number; }
export interface BossDeviceInput { readonly moveX: number; readonly moveY: number; readonly needsNeutral: boolean; }

const normalized = (direction: BossInputDirection): BossInputDirection => {
  const length = Math.hypot(direction.x, direction.z);
  return length > 1e-6 && Number.isFinite(length) ? { x: direction.x / length, z: direction.z / length } : { x: 0, z: -1 };
};

/** In a boss arena the stick is read against the picture: up is into the screen, wherever the lens stands. */
export class BossInputFrame {
  private forward: BossInputDirection = { x: 0, z: -1 };
  reset(): void { this.forward = { x: 0, z: -1 }; }
  sample(camera: BossInputDirection): BossInputDirection {
    this.forward = normalized(camera);
    return { ...this.forward };
  }
  get basis(): BossInputDirection { return { ...this.forward }; }
  /** The stick deflection that asks for a direction given in the level's own space (playtest pilots). */
  inputForWorld(x: number, z: number, camera: BossInputDirection): BossDeviceInput {
    const length = Math.hypot(x, z), scale = 1 / Math.max(1, length);
    if (!Number.isFinite(length) || length <= 1e-6) return { moveX: 0, moveY: 0, needsNeutral: false };
    const worldX = x * scale, worldZ = z * scale, direction = normalized(camera);
    return { moveX: -direction.z * worldX + direction.x * worldZ,
      moveY: direction.x * worldX + direction.z * worldZ, needsNeutral: false };
  }
}

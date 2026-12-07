import { Matrix4, Vector3, type Object3D } from 'three';

interface Point { x: number; y: number; z: number }

/** Detect a loaded body held in place by scenery. Constraint velocities can
 * stay high on a pin even though the torso and the swept player never advance.
 * Measure travel over time in the supporting surface's frame, including lifts. */
export class BailObstruction {
  private seconds = 0;
  private support: Object3D | null = null;
  private readonly initialRoot = new Vector3();
  private readonly initialCentre = new Vector3();
  private readonly inverse = new Matrix4();
  private readonly at = new Vector3();
  private initialUpright = 1;

  reset(): void {
    this.seconds = 0;
    this.support = null;
  }

  private moved(local: Vector3, point: Point, tolerance: number): boolean {
    this.at.copy(local);
    if (this.support) this.at.applyMatrix4(this.support.matrixWorld);
    return this.at.distanceToSquared(point) > tolerance * tolerance;
  }

  stalled(dt: number, root: Point, centre: Point, upright: number, support: Object3D | undefined,
    loaded: boolean, extent: number, askingToRise: boolean): boolean {
    if (!loaded) {
      this.reset();
      return false;
    }
    const carrier = support ?? null;
    if (!this.seconds || carrier !== this.support ||
        this.moved(this.initialRoot, root, .11 * extent) ||
        this.moved(this.initialCentre, centre, .19 * extent) ||
        Math.abs(this.initialUpright - upright) > .38) {
      this.initialRoot.copy(root);
      this.initialCentre.copy(centre);
      if (carrier) {
        this.inverse.copy(carrier.matrixWorld).invert();
        this.initialRoot.applyMatrix4(this.inverse);
        this.initialCentre.applyMatrix4(this.inverse);
      }
      this.support = carrier;
      this.initialUpright = upright;
      this.seconds = 0;
    }
    this.seconds += dt;
    return this.seconds >= (askingToRise ? .65 : .95);
  }
}

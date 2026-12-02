import { MathUtils, Vector3 } from 'three';
import { bailSurfaceHeight, type BailSurface } from './bailSurface';

export const BAIL_STAGGER_SECONDS = .42;

/** Two short steps after a walking-speed manual slips out. Each foot must
 * find its own landing on the live surface before control returns on foot. */
export class BailStagger {
  active = false;
  age = 0;
  plants = 0;
  side = 1;
  positiveSideHip = 0;
  pitch = 1;
  readonly direction = new Vector3();
  readonly plant = new Vector3();
  private plantAge = 0;
  duration = BAIL_STAGGER_SECONDS;
  private responsive = false;

  reset(): void {
    this.active = false;
    this.age = this.plants = this.plantAge = 0;
    this.positiveSideHip = 0;
  }

  begin(directionX: number, directionZ: number, pitch: number, entrySpeed?: number): void {
    this.reset();
    this.active = true;
    this.responsive = entrySpeed !== undefined;
    this.duration = this.responsive ? .28 + Math.min(7,entrySpeed!) * .012 : BAIL_STAGGER_SECONDS;
    this.pitch = pitch;
    this.side = pitch > 0 ? 1 : -1;
    this.direction.set(directionX, 0, directionZ).normalize();
  }

  get plantWeight(): number {
    // (a foot is put down over four frames, not two: put down in two it was thrown there. Classic's is left as it
    // was: it is what the new falls are compared with.)
    return this.plants ? MathUtils.smoothstep(this.plantAge, 0, this.responsive ? .07 : .035) *
      (1 - MathUtils.smoothstep(this.plantAge, .09, .15)) : 0;
  }

  step(dt: number, pos: Vector3, speed: number, floor: BailSurface | null, supported: boolean): 'stepping' | 'caught' | 'fall' {
    this.age += dt;
    this.plantAge += dt;
    if (!supported || !floor || floor.normal.y < .78 || floor.slippy || floor.lethal || floor.outOfBounds) {
      this.active = false;
      return 'fall';
    }
    // The second foot swings through when the hips approach the first foot.
    // Speed and actual distance travelled change the cadence on a moving deck.
    const ahead = (this.plant.x-pos.x)*this.direction.x+(this.plant.z-pos.z)*this.direction.z;
    const swing = this.responsive ? this.plantAge>=.10 && (ahead<.10 || this.plantAge>.16) : this.age>=.235;
    const stepping = (!this.plants && this.age >= (this.responsive?.035:.055)) || (this.plants===1 && swing);
    if (stepping) {
      this.side *= -1;
      const stride = this.responsive ? Math.min(.55,.12 + Math.abs(speed) * .11) :
        .10 + Math.min(4, Math.abs(speed)) * .085;
      this.plant.copy(pos).addScaledVector(this.direction, stride);
      this.plant.x += this.direction.z * this.side * .16;
      this.plant.z -= this.direction.x * this.side * .16;
      this.plantAge = 0;
    }
    if (stepping || (this.plants && this.plantAge < .15)) {
      const n = floor.normal;
      const y = floor.y - ((this.plant.x - pos.x) * n.x + (this.plant.z - pos.z) * n.z) / n.y;
      const top = bailSurfaceHeight(floor, this.plant.x, y, this.plant.z);
      if (!Number.isFinite(top)) {
        this.active = false;
        return 'fall';
      }
      this.plant.y = top + .035;
      if (stepping) this.plants++;
    }
    if (this.age < this.duration || this.plants < 2 || (this.responsive && this.plantAge < .09)) return 'stepping';
    this.active = false;
    return 'caught';
  }
}

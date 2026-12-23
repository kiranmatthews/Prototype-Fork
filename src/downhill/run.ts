import { smooth } from './course';
import { RoadFall } from './fall';
import { DOWNHILL, DownhillRide, type DownhillControls, type DownhillPlace } from './ride';
import type { DownhillRoad, RoadSpot } from './road';

/** Everything the player keeps of a downhill road: where he is on it, how he is riding it, and a fall off its
 * edge. What the pose, the camera, the smoke and the sound know of the ride they read here. */
export class DownhillRun implements DownhillPlace {
  readonly ride = new DownhillRide();
  readonly fall = new RoadFall();
  readonly spot: RoadSpot = { s: -1, u: 0 };
  readonly controls: DownhillControls = { steer: 0, tuck: 0, brake: false };
  /** 0 the ordinary board .. 1 wholly by the road's rules. Kept through an air, dropped by any other footing. */
  weight = 0;
  speed = 0;
  drift = 0;
  slope = 0;
  /** Seconds since this slide last paid. */
  paid = 0;
  /** This slide has been named in the combo. */
  scored = false;
  /** When he last went close by somebody, on the run's clock. */
  shaved = -9;
  /** He has been well on the asphalt since he last got on. Getting back on out in the dirt there is no edge to catch
   * his wheels: only riding off the road throws him. */
  onceOnRoad = false;
  private ridden = false;

  constructor(readonly road: DownhillRoad) {}

  get u(): number { return this.spot.u; }
  get halfWidth(): number { return this.road.halfWidth; }
  get forgiven(): number { return this.road.forgiven(this.spot.s); }
  bend(ahead: number): number { return this.road.bend(this.spot.s + ahead); }

  reset(): void {
    this.ride.reset(); this.fall.end();
    this.spot.s = -1; this.spot.u = 0;
    this.weight = this.speed = this.drift = this.slope = this.paid = 0;
    this.ridden = this.scored = this.onceOnRoad = false;
    this.shaved = -9;
  }

  locate(x: number, z: number): RoadSpot { return this.road.locate(x, z, this.spot.s, this.spot); }

  /** Thrown sideways or folded down: what keeps a line of tricks alive on a hill, as two wheels do on the flat. */
  get lineHeld(): boolean { return this.weight > 0 && (this.ride.sliding || this.ride.tuck > .45); }

  /** On the asphalt or a wheel's width off it, between its two ends. */
  get onRoad(): boolean {
    return this.spot.s > 0 && this.spot.s < this.road.length && Math.abs(this.spot.u) < this.road.halfWidth + 1.2;
  }

  /** Read this moment of the ride: speed along the heading (fx, fz), over ground with that normal. */
  read(speed: number, fx: number, fz: number, nx: number, ny: number, nz: number): void {
    const h = this.road.heading(this.spot.s);
    this.speed = speed;
    this.drift = speed * (fx * Math.cos(h) + fz * Math.sin(h));
    this.slope = (nx * fx + nz * fz) / Math.max(.2, ny);
    this.weight = smooth(DOWNHILL.blend[0], DOWNHILL.blend[1], speed);
    this.ridden = true;
  }

  /** Once a step: a step that was not ridden by the road's rules lets the tuck and the slide go. */
  settle(dt: number): void {
    if (!this.ridden) this.ride.release(dt);
    this.ridden = false;
  }
}

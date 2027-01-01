import { smooth } from './course';
import { RoadFall } from './fall';
import { DOWNHILL, DownhillRide, type DownhillControls, type DownhillPlace } from './ride';
import type { DownhillRoad, RoadSpot } from './road';

interface StandingBox { readonly box: { readonly min: { x: number; y?: number; z: number }; readonly max: { x: number; z: number } } }

/** Everything the player keeps of a downhill road: where he is on it, how he is riding it, and a fall off its
 * edge. What the pose, the camera, the smoke and the sound know of the ride they read here. */
export class DownhillRun implements DownhillPlace {
  readonly ride = new DownhillRide();
  readonly fall = new RoadFall();
  readonly spot: RoadSpot = { s: -1, u: 0 };
  readonly controls: DownhillControls = { steer: 0, tuck: 0, brake: false };
  /** 0 the ordinary board .. 1 wholly by the road's rules. Kept through an air, a grind and a fall, dropped by any other footing. */
  weight = 0;
  speed = 0;
  /** 1 he faces straight down the road .. -1 straight up it. */
  heading = 1;
  drift = 0;
  slope = 0;
  /** The last time he and a cart met: how often that has been, where, how hard, and the pace of the cart down the road,
   * m/s. */
  readonly blow = { count: 0, at: { x: 0, y: 0, z: 0 }, hard: 0, pace: 0 };
  /** Seconds for which the blow of a cart still carries him, whatever he holds. */
  thrown = 0;
  /** He has been well on the asphalt since he last got on. Getting back on out in the dirt there is no edge to catch
   * his wheels: only riding off the road throws him. */
  onceOnRoad = false;
  /** An intentional flight off the side toward a lower branch, still awaiting its landing. */
  cutting = false;
  /** He has crossed the line and the clock stands. A jump still lands and a fall still gets up before the run is over. */
  over = false;
  /** Seconds he has stood behind the line. Below zero nobody is waiting for that. */
  stood = -1;
  private ridden = false;
  /** Furthest uphill visited on this leg, including a rider who doubled back. */
  private first = Infinity;
  private readonly marks = new Map<StandingBox, number>();

  constructor(private route: DownhillRoad) {}
  get road(): DownhillRoad { return this.route; }

  /** Keep the current tuck, slide or fall. Cached crate positions belong
   * to the retired world and will be located again on first use. */
  rebind(road: DownhillRoad): void {
    this.route=road;
    this.marks.clear();
  }

  get u(): number { return this.spot.u; }
  get halfWidth(): number { return this.road.halfWidthAt(this.spot.s); }
  get forgiven(): number { return this.road.forgiven(this.spot.s); }
  bend(ahead: number): number { return this.road.bend(this.spot.s + ahead); }

  reset(): void {
    this.ride.reset(); this.fall.end();
    this.spot.s = -1; this.spot.u = 0; this.first = Infinity;
    this.weight = this.speed = this.drift = this.slope = this.thrown = 0;
    this.ridden = this.onceOnRoad = this.cutting = this.over = false;
    this.heading = 1; this.stood = -1;
  }

  locate(x: number, z: number, y?: number): RoadSpot {
    this.road.locate(x, z, this.spot.s, this.spot, 45, y);
    this.first = Math.min(this.first, this.spot.s);
    return this.spot;
  }

  /** On the asphalt or a wheel's width off it, between its two ends. */
  get onRoad(): boolean {
    return !this.cutting && this.spot.s > 0 && this.spot.s < this.road.length && Math.abs(this.spot.u) < this.halfWidth + 1.2;
  }

  /** How far down the road a thing stands. */
  private metre(thing: StandingBox): number {
    let s = this.marks.get(thing);
    if (s === undefined) {
      const { min, max } = thing.box;
      s = this.road.locate((min.x + max.x) / 2, (min.z + max.z) / 2, -1, { s: 0, u: 0 }, 45, min.y).s;
      this.marks.set(thing, s);
    }
    return s;
  }
  /** He is on the road and has come by it, and it stands farther down than the `last` one he came by. */
  passed(thing: StandingBox, last: StandingBox | undefined): boolean {
    // A road can start after a climb or resume after a walking section.
    // Its pass-by rule must never award a missed box on foot.
    if (!this.onRoad) return false;
    const s = this.metre(thing);
    return s >= this.first && this.spot.s > s - .4 && (!last || s > this.metre(last));
  }

  /** He is over the line, on the road or on the twenty metres of ground on either side of it. */
  finished(x: number, z: number): boolean {
    const { s, u } = this.locate(x, z);
    if (this.road.data.fatalEdges) return s >= this.road.finish && Math.abs(u) <= this.halfWidth + .4 && !this.fall.active;
    return s >= this.road.finish && Math.abs(u) < this.halfWidth + 20 && !this.fall.lost;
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

  /** Over the line: thrown sideways until he stands, whatever is held. */
  halt(dt: number): void {
    this.controls.steer = this.controls.tuck = 0; this.controls.brake = true;
    this.ride.step(dt, this.controls, this);
  }

  /** Once a step: a step that was not ridden by the road's rules lets the tuck and the slide go. */
  settle(dt: number): void {
    if (!this.ridden) this.ride.release(dt);
    this.ridden = false;
    this.thrown = Math.max(0, this.thrown - dt);
  }
}
